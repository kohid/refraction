#!/usr/bin/env node
/**
 * Google and Facebook sign-in of Login And Registration (0.205.0), against a pretend Google and Facebook on this
 * machine: who gets in, who is asked for a password first, who is refused, the screen with the keys, the buttons on the
 * site (desktop and phone) and in Edit Mode.
 *
 * Usage: node scripts/check-social-login.mjs --site /tmp/s --port 8777 [--part server|browser|editor] [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-login-site' );
const PORT = arg( 'port', '8962' );
const FAKE = Number( PORT ) + 20000;
const BASE = `http://127.0.0.1:${ PORT }`;
const PART = arg( 'part', 'all' );
const SHOTS = arg( 'shots', '/tmp/social-login-shots' );
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );
const MAIL = join( SITE, 'social-mail.log' );
const MU = join( WPDIR, 'wp-content/mu-plugins/rf-social-check.php' );
const TYPE = 'refraction-login-register';
const KEYS = { google: { id: 'g-id.apps.example', secret: 'g-SECRET-g' }, facebook: { id: '123456', secret: 'f-SECRET-f' } };
const stamp = Date.now().toString( 36 );

let failures = 0;
const check = ( name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 500 ) }` }` );
};
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', '/tmp/rsite-dl/wpcli.phar', `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const php = ( code ) => wp( 'eval', code );
const mails = ( to ) => ( existsSync( MAIL ) ? readFileSync( MAIL, 'utf8' ).trim().split( '\n' ).filter( Boolean ).map( ( l ) => JSON.parse( l ) ).filter( ( m ) => m.to === to ) : [] );
const keys = ( value ) => php( value ? `update_option( 'refraction_social_login', json_decode( '${ JSON.stringify( value ) }', true ) );` : 'delete_option( "refraction_social_login" );' );

/* ---------- the pretend Google and Facebook ---------- */

let person = {};
let trouble = '';
let asked = [];
const codes = {};
const b64 = ( v ) => Buffer.from( JSON.stringify( v ) ).toString( 'base64url' );
const fake = createServer( ( req, res ) => {
	const url = new URL( req.url, `http://127.0.0.1:${ FAKE }` );
	const json = ( body, status = 200 ) => {
		res.writeHead( status, { 'Content-Type': 'application/json' } );
		res.end( JSON.stringify( body ) );
	};
	let body = '';
	req.on( 'data', ( d ) => {
		body += d;
	} );
	req.on( 'end', () => {
		const q = Object.fromEntries( new URLSearchParams( body || url.search ) );
		asked.push( { path: url.pathname, q, agent: req.headers[ 'user-agent' ] } );
		const back = ( more ) => {
			const to = new URL( q.redirect_uri );
			Object.entries( { ...more, state: q.state } ).forEach( ( [ k, v ] ) => to.searchParams.set( k, v ) );
			res.writeHead( 302, { Location: to.href } );
			res.end();
		};
		if ( url.pathname.endsWith( '/auth' ) ) {
			if ( 'cancel' === trouble ) {
				back( { error: 'access_denied' } );
				return;
			}
			const code = `c${ Object.keys( codes ).length }${ stamp }`;
			codes[ code ] = { q, person };
			back( { code } );
		} else if ( url.pathname.endsWith( '/token' ) ) {
			const was = codes[ q.code ];
			const kind = url.pathname.split( '/' )[ 1 ];
			delete codes[ q.code ];
			const pkce = ! was?.q.code_challenge || was.q.code_challenge === createHash( 'sha256' ).update( q.code_verifier || '' ).digest( 'base64url' );
			if ( 'down' === trouble || ! was || ! pkce || q.client_secret !== KEYS[ kind ].secret || q.redirect_uri !== was.q.redirect_uri ) {
				json( { error: 'invalid_grant' }, 400 );
				return;
			}
			const now = Math.floor( Date.now() / 1000 );
			json( 'google' === kind ? { access_token: 'gt', id_token: `${ b64( { alg: 'RS256' } ) }.${ b64( { iss: 'https://accounts.google.com', aud: q.client_id, exp: now + 3600, nonce: was.q.nonce, ...was.person } ) }.sig` } : { access_token: `ft.${ b64( was.person ) }`, token_type: 'bearer' } );
		} else if ( url.pathname.endsWith( '/me' ) ) {
			json( q.appsecret_proof ? JSON.parse( Buffer.from( q.access_token.split( '.' )[ 1 ], 'base64url' ) ) : {} );
		} else {
			json( {}, 404 );
		}
	} );
} );

/* ---------- the site ---------- */

const FIELDS = [
	{ _id: 'r1', type: 'first_name', label: 'First name', required: 'yes' },
	{ _id: 'r3', type: 'email', label: 'Email' },
	{ _id: 'r7', type: 'password', label: 'Password' },
];
const MORE = [ ...FIELDS, { _id: 'r4', type: 'phone', label: 'Phone', required: 'yes' }, { _id: 'r5', type: 'company', label: 'Company' }, { _id: 'r8', type: 'terms', label: 'Terms', agree: 'I agree to the terms', required: 'yes' } ];
const widget = ( id, settings = {} ) => ( { id, elType: 'widget', widgetType: TYPE, settings: { fields: FIELDS, social: 'google_facebook', ...settings }, elements: [] } );
const pageOf = ( title, widgets ) => {
	const id = wp( 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' );
	const data = widgets.map( ( w, i ) => ( { id: `c${ w.id }${ i }`.slice( 0, 7 ), elType: 'container', isInner: false, settings: {}, elements: [ w ] } ) );
	php( `foreach ( [ '_refraction_edit_mode' => 'builder', '_refraction_template_type' => 'wp-page', '_refraction_data' => base64_decode( '${ Buffer.from( JSON.stringify( data ) ).toString( 'base64' ) }' ) ] as $k => $v ) { update_post_meta( ${ id }, $k, wp_slash( $v ) ); }` );
	return id;
};
const url = ( id ) => `${ BASE }/?page_id=${ id }`;
const mail = ( n ) => `${ n }${ stamp }@gmail.com`;
const user = ( email ) => JSON.parse( php( `$u = get_user_by( 'email', '${ email }' ); echo wp_json_encode( $u ? [ 'id' => $u->ID, 'roles' => $u->roles, 'name' => $u->display_name, 'google' => get_user_meta( $u->ID, '_rf_social_google', true ), 'facebook' => get_user_meta( $u->ID, '_rf_social_facebook', true ), 'phone' => get_user_meta( $u->ID, 'rfb_phone', true ), 'company' => get_user_meta( $u->ID, '_rfp_company', true ), 'terms' => get_user_meta( $u->ID, '_rf_terms_agreed', true ) ] : null );` ) );
const make = ( email, role = 'subscriber', pass = 'a long password' ) => php( `echo wp_insert_user( [ 'user_login' => '${ email.split( '@' )[ 0 ] }', 'user_email' => '${ email }', 'user_pass' => '${ pass }', 'role' => '${ role }' ] );` );
const google = ( n, more = {} ) => ( { sub: `g-${ n }${ stamp }`, email: mail( n ), email_verified: true, given_name: 'Ana', family_name: 'Reyes', ...more } );
const facebook = ( n, more = {} ) => ( { id: `f-${ n }${ stamp }`, email: mail( n ), first_name: 'Ben', last_name: 'Cole', ...more } );

class Visitor {
	cookies = {};
	head() {
		return { cookie: Object.entries( this.cookies ).map( ( [ k, v ] ) => `${ k }=${ v }` ).join( '; ' ) };
	}
	async keep( r ) {
		r.headers.getSetCookie().forEach( ( c ) => {
			const [ pair, ...flags ] = c.split( ';' );
			const name = pair.slice( 0, pair.indexOf( '=' ) );
			this.cookies[ name ] = pair.slice( pair.indexOf( '=' ) + 1 );
			if ( name.startsWith( 'refraction_signin' ) ) {
				this.flags = flags.join( ';' ).toLowerCase();
			}
		} );
		return { status: r.status, go: r.headers.get( 'location' ), headers: r.headers, text: await r.text() };
	}
	async get( address ) {
		return this.keep( await fetch( address, { redirect: 'manual', headers: this.head() } ) );
	}
	/** Presses the button of `kind` on the page, as the browser would, up to the answer of the site. */
	async press( address, kind, { headers = {}, stop = false } = {} ) {
		const page = await this.get( address );
		const form = page.text.match( /<form[^>]*rf-la__social[\s\S]*?<\/form>/ )?.[ 0 ] || '';
		const body = new URLSearchParams( { rfla_social: kind } );
		for ( const [ , tag ] of form.matchAll( /<input([^>]*type="hidden"[^>]*)>/g ) ) {
			body.append( tag.match( / name="([^"]*)"/ )[ 1 ], ( tag.match( / value="([^"]*)"/ )?.[ 1 ] || '' ).replace( /&amp;/g, '&' ) );
		}
		const start = await this.keep( await fetch( address, { method: 'POST', redirect: 'manual', body, headers: { ...this.head(), ...headers } } ) );
		if ( stop || ! start.go?.includes( `:${ FAKE }` ) ) {
			return start;
		}
		const there = await fetch( start.go, { redirect: 'manual' } );
		this.callback = there.headers.get( 'location' );
		return this.get( this.callback );
	}
	/** And looks at the page they end on. */
	async signIn( address, kind ) {
		const r = await this.press( address, kind );
		return { ...r, page: r.go ? ( await this.get( r.go ) ).text : r.text };
	}
	async send( address, op, values, script = true ) {
		const page = await this.get( address );
		const form = page.text.match( new RegExp( `<form[^>]*data-op="${ op }"[\\s\\S]*?</form>` ) )?.[ 0 ] || '';
		const body = new URLSearchParams();
		for ( const [ , tag ] of form.matchAll( /<input([^>]*type="hidden"[^>]*)>/g ) ) {
			body.append( tag.match( / name="([^"]*)"/ )[ 1 ], ( tag.match( / value="([^"]*)"/ )?.[ 1 ] || '' ).replace( /&amp;/g, '&' ) );
		}
		Object.entries( values ).forEach( ( [ k, v ] ) => body.set( k, v ) );
		const r = await this.keep( await fetch( address, { method: 'POST', redirect: 'manual', body, headers: { ...this.head(), ...( script ? { 'X-Refraction-Account': '1' } : {} ) } } ) );
		try {
			r.json = JSON.parse( r.text );
		} catch ( e ) {
			r.json = {};
		}
		return { ...r, form };
	}
	signedIn() {
		return Object.entries( this.cookies ).some( ( [ k, v ] ) => k.startsWith( 'wordpress_logged_in' ) && v && 'deleted' !== v && ! v.startsWith( '%20' ) );
	}
}

async function server() {
	const open = pageOf( 'Social', [ widget( 'aaa0001', { after_login: 'page', login_url: { url: '/?page_id=1' } } ) ] );
	const back = pageOf( 'Social back', [ widget( 'aaa0002', { after_login: 'back', role: 'administrator' } ) ] );
	const more = pageOf( 'Social more', [ widget( 'aaa0003', { fields: MORE } ) ] );
	const confirm = pageOf( 'Social confirm', [ widget( 'aaa0004', { after_register: 'confirm' } ) ] );
	const off = pageOf( 'Social off', [ widget( 'aaa0005', { social: '' } ) ] );
	const shut = pageOf( 'Social shut', [ widget( 'aaa0006', { show_register: '' } ) ] );
	let v = new Visitor();
	let r;

	// ---------- the keys
	keys( null );
	r = await v.get( url( open ) );
	check( 'keys: without them visitors see no button', ! /rf-la__provider/.test( r.text ) && /data-op="login"/.test( r.text ) );
	r = await v.press( url( open ), 'google' );
	check( 'keys: and nobody is sent anywhere', ! r.go?.includes( FAKE ), r.go );
	const admin = new Visitor();
	await admin.keep( await fetch( `${ BASE }/wp-login.php`, { method: 'POST', redirect: 'manual', headers: { cookie: 'wordpress_test_cookie=WP%20Cookie%20check' }, body: new URLSearchParams( { log: 'admin', pwd: 'admin' } ) } ) );
	const SCREEN = `${ BASE }/wp-admin/admin.php?page=refraction-social-login`;
	r = await admin.get( SCREEN );
	const address = ( kind ) => r.text.match( new RegExp( `value="([^"]*refraction_signin=${ kind }[^"]*)"` ) )?.[ 1 ];
	check( 'keys: the screen names the address to give each of them', 200 === r.status && !! address( 'google' ) && !! address( 'facebook' ), `${ r.status } ${ r.go }` );
	const redirect = address( 'google' );
	const nonce = r.text.match( /name="_wpnonce" value="(\w+)"/ )?.[ 1 ] || '';
	const save = async ( who, fields, key = nonce ) => who.keep( await fetch( `${ BASE }/wp-admin/admin-post.php`, { method: 'POST', redirect: 'manual', headers: who.head(), body: new URLSearchParams( { action: 'refraction_social_login', _wpnonce: key, ...fields } ) } ) );
	const all = { 'keys[google][id]': ` ${ KEYS.google.id } `, 'keys[google][secret]': KEYS.google.secret, 'keys[facebook][id]': KEYS.facebook.id, 'keys[facebook][secret]': KEYS.facebook.secret };
	const kept = () => JSON.parse( php( 'echo wp_json_encode( get_option( "refraction_social_login" ) );' ) || 'false' );
	await save( new Visitor(), all );
	await save( admin, all, 'wrong' );
	check( 'keys: only who runs the site can save them', ! kept(), JSON.stringify( kept() ) );
	await save( admin, all );
	check( 'keys: are saved without the spaces around them', JSON.stringify( kept() ) === JSON.stringify( KEYS ), JSON.stringify( kept() ) );
	r = await admin.get( SCREEN );
	check( 'keys: a saved secret is never shown again', r.text.includes( KEYS.google.id ) && ! r.text.includes( KEYS.google.secret ) && ! r.text.includes( KEYS.facebook.secret ) );
	await save( admin, { ...all, 'keys[google][secret]': '', 'keys[facebook][id]': '', 'keys[facebook][secret]': '' } );
	check( 'keys: an empty secret keeps the saved one, an empty ID removes both', kept().google.secret === KEYS.google.secret && ! kept().facebook?.id && ! kept().facebook?.secret, JSON.stringify( kept() ) );
	r = await new Visitor().get( url( open ) );
	check( 'keys: only the one that has keys is offered', /value="google"/.test( r.text ) && ! /value="facebook"/.test( r.text ) );
	keys( KEYS );

	// ---------- the button
	asked = [];
	v = new Visitor();
	r = await v.get( url( open ) );
	check( 'page: shows both, asks neither for anything, and carries no secret', /value="google"/.test( r.text ) && /value="facebook"/.test( r.text ) && ! asked.length && ! /SECRET/.test( r.text ) && ! r.text.includes( KEYS.google.id ) );
	check( 'page: none where they are not chosen', ! /rf-la__provider/.test( ( await v.get( url( off ) ) ).text ) );
	r = await v.press( url( open ), 'google', { stop: true } );
	const to = new URL( r.go || 'http://x/' );
	check( 'press: goes to Google with this site\'s ID, address, a state and a key of its own', to.searchParams.get( 'client_id' ) === KEYS.google.id && to.searchParams.get( 'redirect_uri' ) === redirect?.replace( /&amp;/g, '&' ) && to.searchParams.get( 'state' )?.length > 20 && 'S256' === to.searchParams.get( 'code_challenge_method' ) && ! /SECRET/.test( r.go ), r.go );
	check( 'press: the reminder kept in the browser is closed to scripts, and nothing is cached', /httponly/.test( v.flags || '' ) && /samesite=lax/.test( v.flags || '' ) && /no-cache|no-store/.test( r.headers.get( 'cache-control' ) || '' ), v.flags );
	r = await new Visitor().press( url( open ), 'google', { headers: { origin: 'https://evil.example' }, stop: true } );
	check( 'press: not from a form on another site', ! r.go?.includes( FAKE ), r.go );
	r = await new Visitor().press( url( off ), 'google', { stop: true } );
	check( 'press: not for a widget without the buttons', ! r.go?.includes( FAKE ), r.go );

	// ---------- new people
	person = google( 'new' );
	v = new Visitor();
	r = await v.signIn( url( open ), 'google' );
	let u = user( mail( 'new' ) );
	check( 'new: gets an account with the name and address from Google', u && 'Ana Reyes' === u.name && 'subscriber' === u.roles[ 0 ] && u.google === person.sub, JSON.stringify( u ) );
	check( 'new: is signed in and goes where the widget says', v.signedIn() && /page_id=1$/.test( r.go || '' ), r.go );
	check( 'new: the site did not tell Google who it is in its name', asked.filter( ( a ) => a.path.endsWith( '/token' ) ).every( ( a ) => ! a.agent.includes( '127.0.0.1' ) ), asked.pop()?.agent );
	r = await v.get( v.callback );
	check( 'new: the answer of Google works once', ! /page_id=1$/.test( r.go || '' ) || ! r.go );
	person = google( 'new', { email: mail( 'moved' ) } );
	v = new Visitor();
	await v.signIn( url( open ), 'google' );
	check( 'again: the same person, also with another address at Google', v.signedIn() && ! user( mail( 'moved' ) ) );
	person = google( 'boss' );
	v = new Visitor();
	r = await v.press( `${ url( back ) }&redirect_to=${ encodeURIComponent( `${ BASE }/?page_id=77` ) }`, 'google' );
	check( 'new: a staff role set in the widget is never given', 'subscriber' === user( mail( 'boss' ) )?.roles[ 0 ], JSON.stringify( user( mail( 'boss' ) ) ) );
	check( 'new: goes back to where they came from', /page_id=77$/.test( r.go || '' ), r.go );
	person = facebook( 'fay' );
	v = new Visitor();
	r = await v.signIn( url( open ), 'facebook' );
	check( 'new: with Facebook too', v.signedIn() && 'Ben Cole' === user( mail( 'fay' ) )?.name && !! user( mail( 'fay' ) )?.facebook, JSON.stringify( user( mail( 'fay' ) ) ) );

	// ---------- what is not trusted
	person = google( 'state' );
	v = new Visitor();
	await v.press( url( open ), 'google', { stop: true } );
	const other = new Visitor();
	const theirs = await other.press( url( open ), 'google', { stop: true } );
	const answer = ( await fetch( theirs.go, { redirect: 'manual' } ) ).headers.get( 'location' );
	await v.get( answer );
	check( 'refuses: an answer meant for another browser', ! v.signedIn() && ! user( mail( 'state' ) ) );
	r = await new Visitor().get( answer );
	check( 'refuses: an answer nobody asked for, and says what to do', ! user( mail( 'state' ) ) && /again/i.test( r.text ), r.text.slice( -300 ) );
	for ( const [ what, wrong ] of [ [ 'for another site', { aud: 'someone-else' } ], [ 'from someone else than Google', { iss: 'https://evil.example' } ], [ 'that is too old', { exp: 1000 } ], [ 'for another try', { nonce: 'other' } ], [ 'without a person', { sub: '' } ] ] ) {
		person = google( 'forged', wrong );
		v = new Visitor();
		r = await v.signIn( url( open ), 'google' );
		check( `refuses: an answer ${ what }`, ! v.signedIn() && ! user( mail( 'forged' ) ) && /did not answer as expected/.test( r.page ), r.go );
	}
	for ( const [ what, words ] of [ [ 'cancel', /cancelled/i ], [ 'down', /did not answer as expected/i ] ] ) {
		trouble = what;
		v = new Visitor();
		r = await v.signIn( url( open ), 'google' );
		check( `${ what }: they are back on the page, which says so`, ! v.signedIn() && ( r.go || '' ).includes( `page_id=${ open }` ) && words.test( r.page ), r.go );
	}
	trouble = '';

	// ---------- people who have an account
	const auto = make( mail( 'known' ) );
	person = google( 'known' );
	v = new Visitor();
	await v.signIn( url( open ), 'google' );
	check( 'known: an account with the address Google vouches for is theirs', v.signedIn() && user( mail( 'known' ) )?.google === person.sub && String( user( mail( 'known' ) ).id ) === auto );
	check( 'known: and they get an email about it', /Google/.test( mails( mail( 'known' ) ).pop()?.text || '' ) );
	const ask = async ( label, name, who, kind, role = 'subscriber', email = mail( name ) ) => {
		make( email, role );
		person = who;
		v = new Visitor();
		r = await v.signIn( url( open ), kind );
		check( `known: ${ label } is asked for the password first`, ! v.signedIn() && ! user( email )[ kind ] && /password once/.test( r.page ) && r.page.includes( `value="${ email }"` ), r.go );
		r = await v.send( url( open ), 'login', { user: email, pass: 'a long password' } );
		check( `known: ${ label } is connected after it`, v.signedIn() && !! user( email )[ kind ], JSON.stringify( r.json ) );
		v = new Visitor();
		await v.signIn( url( open ), kind );
		check( `known: ${ label } needs it only once`, v.signedIn() );
	};
	await ask( 'someone whose address Google does not vouch for', 'yahoo', google( 'yahoo', { email: `yahoo${ stamp }@example.test` } ), 'google', 'subscriber', `yahoo${ stamp }@example.test` );
	await ask( 'someone who came with Facebook', 'fbold', facebook( 'fbold' ), 'facebook' );
	await ask( 'staff', 'editor', google( 'editor' ), 'google', 'editor' );
	make( mail( 'victim' ) );
	make( mail( 'someone' ) );
	person = facebook( 'victim' );
	v = new Visitor();
	await v.signIn( url( open ), 'facebook' );
	await v.send( url( open ), 'login', { user: mail( 'someone' ), pass: 'a long password' } );
	check( 'known: signing in to another account connects nothing to it', ! user( mail( 'someone' ) ).facebook && ! user( mail( 'victim' ) ).facebook );
	person = google( 'unsure', { email_verified: false } );
	make( mail( 'unsure' ) );
	v = new Visitor();
	await v.signIn( url( open ), 'google' );
	check( 'known: an address Google never checked opens no account', ! v.signedIn() && ! user( mail( 'unsure' ) ).google );

	// ---------- closed, and held back
	person = google( 'late' );
	v = new Visitor();
	r = await v.signIn( url( shut ), 'google' );
	check( 'closed: no new account where the widget makes none', ! v.signedIn() && ! user( mail( 'late' ) ) && /new accounts are closed/i.test( r.page ), r.go );
	wp( 'option', 'update', 'users_can_register', '0' );
	v = new Visitor();
	r = await v.signIn( url( open ), 'google' );
	check( 'closed: nor where WordPress has them turned off', ! v.signedIn() && ! user( mail( 'late' ) ) && /new accounts are closed/i.test( r.page ), r.go );
	person = google( 'known' );
	v = new Visitor();
	await v.signIn( url( open ), 'google' );
	check( 'closed: who has an account still gets in', v.signedIn() );
	wp( 'option', 'update', 'users_can_register', '1' );
	wp( 'option', 'update', 'rf_check_block', mail( 'known' ) );
	v = new Visitor();
	r = await v.signIn( url( open ), 'google' );
	check( 'blocked: an account another plugin holds back stays out', ! v.signedIn() && /can not sign in/i.test( r.page ), r.go );
	wp( 'option', 'delete', 'rf_check_block' );

	// ---------- what is still missing
	person = google( 'part' );
	v = new Visitor();
	r = await v.signIn( url( more ), 'google' );
	const finish = r.page.match( /<form[^>]*data-op="finish"[\s\S]*?<\/form>/ )?.[ 0 ] || '';
	check( 'missing: they are asked only for what the site needs and Google does not know', ! v.signedIn() && ! user( mail( 'part' ) ) && /f\[phone\]/.test( finish ) && /f\[terms\]/.test( finish ) && ! /f\[(first_name|email|company)\]|name="pass"/.test( finish ), r.go );
	check( 'missing: and that page is not cached', /no-cache|no-store/.test( ( await v.get( r.go ) ).headers.get( 'cache-control' ) || '' ) );
	let f = await v.send( r.go, 'finish', { 'f[phone]': '', 'f[terms]': '' } );
	check( 'missing: each empty answer is named', !! f.json.errors?.phone && !! f.json.errors?.terms && ! user( mail( 'part' ) ), JSON.stringify( f.json ) );
	f = await v.send( r.go, 'finish', { 'f[phone]': '+1 555 0100', 'f[terms]': '1', 'f[email]': mail( 'known' ), 'f[first_name]': 'Zed' } );
	u = user( mail( 'part' ) );
	check( 'missing: then the account is made, with Google\'s name and address whatever is sent', true === f.json.ok && !! f.json.go && v.signedIn() && 'Ana Reyes' === u?.name && '+1 555 0100' === u.phone && !! u.terms && !! u.google, JSON.stringify( [ f.json, u ] ) );
	f = await new Visitor().send( r.go, 'login', { rfla_op: 'finish', 'f[phone]': '+1 555 0100', 'f[terms]': '1' } );
	check( 'missing: nobody else can finish it', ! f.json.ok, JSON.stringify( f.json ) );
	person = facebook( 'bare', { email: undefined } );
	v = new Visitor();
	r = await v.signIn( url( open ), 'facebook' );
	check( 'missing: Facebook without an address asks for one', /f\[email\]/.test( r.page.match( /<form[^>]*data-op="finish"[\s\S]*?<\/form>/ )?.[ 0 ] || '' ), r.go );
	f = await v.send( r.go, 'finish', { 'f[email]': mail( 'someone' ) }, false );
	check( 'missing: an address that has an account leads to its password, also without a script', ! v.signedIn() && ! user( mail( 'someone' ) ).facebook && /password once/.test( f.text ), f.status );
	await v.send( url( open ), 'login', { user: mail( 'someone' ), pass: 'a long password' } );
	check( 'missing: and is connected after it', v.signedIn() && !! user( mail( 'someone' ) ).facebook );

	// ---------- confirm by email first
	person = google( 'sure' );
	v = new Visitor();
	await v.signIn( url( confirm ), 'google' );
	check( 'confirm: not needed for an address Google checked', v.signedIn() );
	person = facebook( 'wait' );
	v = new Visitor();
	r = await v.signIn( url( confirm ), 'facebook' );
	const link = mails( mail( 'wait' ) ).pop()?.text.match( /https?:\/\/\S+rfla_confirm=\S+/ )?.[ 0 ];
	check( 'confirm: needed with Facebook, which does not say it checked', ! v.signedIn() && !! user( mail( 'wait' ) ) && !! link && link.includes( `page_id=${ confirm }` ) && /link we sent/.test( r.page ), `${ r.go } ${ link }` );
	r = await v.signIn( url( confirm ), 'facebook' );
	check( 'confirm: until then it says why it waits', ! v.signedIn() && /confirm/i.test( r.page ) );
	await v.get( link || url( confirm ) );
	await v.signIn( url( confirm ), 'facebook' );
	check( 'confirm: and then they get in', v.signedIn() );
	const planted = make( mail( 'planted' ), 'subscriber', 'the attackers word' );
	person = facebook( 'trap', { email: mail( 'owner' ) } );
	await new Visitor().signIn( url( open ), 'facebook' );
	person = google( 'owner' );
	v = new Visitor();
	r = await v.signIn( url( open ), 'google' );
	check( 'strangers: an account made with somebody\'s address through Facebook is not handed to its owner as it is', ! v.signedIn() && /password once/.test( r.page ), r.go );
	await v.send( url( open ), 'lost', { user: mail( 'owner' ) } );
	const fresh = mails( mail( 'owner' ) ).pop()?.text.match( /https?:\/\/\S+rfla_key=\S+/ )?.[ 0 ];
	await v.send( fresh || url( open ), 'reset', { pass: 'the owner chose this' } );
	check( 'strangers: a new password from the email throws the stranger out', ! user( mail( 'owner' ) ).facebook );
	await v.send( url( open ), 'login', { user: mail( 'owner' ), pass: 'the owner chose this' } );
	check( 'strangers: and the owner gets in and is connected', v.signedIn() && !! user( mail( 'owner' ) ).google );
	php( `update_user_meta( ${ planted }, '_rf_account_confirm', [ 'hash' => 'x', 'sent' => time(), 'until' => time() + 9999, 'page' => home_url( '/' ) ] );` );
	person = google( 'planted' );
	v = new Visitor();
	await v.signIn( url( confirm ), 'google' );
	const gone = 'no' === php( `echo wp_check_password( 'the attackers word', get_userdata( ${ planted } )->user_pass, ${ planted } ) ? 'yes' : 'no';` );
	check( 'confirm: an account someone else began with their address becomes theirs, its password void', v.signedIn() && gone );
}

const visit = async ( browser, address, size = { width: 1280, height: 900 }, more = {} ) => {
	const page = await ( await browser.newContext( { viewport: size, ...more } ) ).newPage();
	page.errors = [];
	page.on( 'pageerror', ( e ) => page.errors.push( e.message ) );
	await page.goto( address );
	await page.waitForTimeout( 900 );
	return page;
};
const box = ( page, id, kind ) => page.locator( `[data-id="${ id }"] .rf-la__provider[value="${ kind }"]:visible` ).first().boundingBox();
const ratio = ( page, selector ) => page.locator( `${ selector }:visible` ).first().evaluate( ( el ) => {
	const c = document.createElement( 'canvas' ).getContext( '2d' );
	const rgb = ( v ) => {
		c.fillStyle = v; c.fillRect( 0, 0, 1, 1 ); return [ ...c.getImageData( 0, 0, 1, 1 ).data ].slice( 0, 3 ).map( ( n ) => ( n / 255 <= 0.03928 ? n / 255 / 12.92 : ( ( ( n / 255 ) + 0.055 ) / 1.055 ) ** 2.4 ) );
	};
	const l = ( v ) => ( ( a ) => ( 0.2126 * a[ 0 ] ) + ( 0.7152 * a[ 1 ] ) + ( 0.0722 * a[ 2 ] ) )( rgb( v ) );
	const s = getComputedStyle( el );
	const [ a, b ] = [ l( s.color ), l( s.backgroundColor ) ].sort( ( x, y ) => y - x );
	return ( a + 0.05 ) / ( b + 0.05 );
} );

async function browserPart( browser ) {
	keys( KEYS );
	const layouts = [ 'card', 'tabs', 'split', 'sliding', 'sides', 'fold', 'steps', 'cover' ];
	const one = pageOf( 'Social layouts', layouts.map( ( layout, i ) => widget( `bbb000${ i }`, { layout } ) ) );
	const two = pageOf( 'Social looks', [ widget( 'ccc0001', { social_layout: 'row' } ), widget( 'ccc0002', { social_layout: 'icons', social_place: 'above' } ), widget( 'ccc0003', { social_look: 'light' } ), widget( 'ccc0004', { social_look: 'dark' } ), widget( 'ccc0005', { social_look: 'soft', social_screens: 'register' } ), widget( 'ccc0006', { soc_background_color: '#123456', soc_background_background: 'classic', social: 'facebook' } ) ] );
	const pop = pageOf( 'Social popup', [ widget( 'ddd0001', { display: 'popup', fields: MORE } ) ] );
	const p = await visit( browser, url( one ) );
	const phone = await visit( browser, url( one ), { width: 390, height: 844 }, { hasTouch: true, isMobile: true } );
	for ( const [ i, layout ] of layouts.entries() ) {
		const [ a, b ] = [ await box( p, `bbb000${ i }`, 'google' ), await box( phone, `bbb000${ i }`, 'google' ) ];
		check( `layout ${ layout }: shows them on the computer and the phone, tall enough to tap`, a?.height >= 40 && b?.height >= 44 && b.x >= 0 && b.x + b.width <= 390, JSON.stringify( [ a, b ] ) );
	}
	const wide = ( page ) => page.evaluate( () => document.documentElement.scrollWidth - innerWidth );
	check( 'phone: nothing is wider than the screen', await wide( phone ) <= 0, await wide( phone ) );
	await p.screenshot( { path: join( SHOTS, 'layouts.png' ), fullPage: true } );
	await phone.screenshot( { path: join( SHOTS, 'layouts-phone.png' ), fullPage: true } );
	const looks = await visit( browser, url( two ) );
	const small = await visit( browser, url( two ), { width: 390, height: 844 }, { hasTouch: true, isMobile: true } );
	const same = async ( page, id ) => {
		const [ a, b ] = [ await box( page, id, 'google' ), await box( page, id, 'facebook' ) ]; return Math.abs( a.y - b.y ) < 2;
	};
	check( 'side by side: in one line on the computer, under each other on the phone', await same( looks, 'ccc0001' ) && ! await same( small, 'ccc0001' ) );
	const icon = await box( small, 'ccc0002', 'google' );
	check( 'logos only: in one line on the phone, big enough, with a name for who cannot see them', await same( small, 'ccc0002' ) && icon.width >= 44 && icon.height >= 44 && icon.width < 90 && /Google/.test( await small.locator( '[data-id="ccc0002"] [value="google"]' ).first().getAttribute( 'aria-label' ) ), JSON.stringify( icon ) );
	check( 'above the form: is above it', ( await box( looks, 'ccc0002', 'google' ) ).y < ( await looks.locator( '[data-id="ccc0002"] [data-op="login"]' ).boundingBox() ).y );
	check( 'only with Create account: not at Sign in', ! await box( looks, 'ccc0005', 'google' ).catch( () => null ) || 0 === await looks.locator( '[data-id="ccc0005"] [data-screen="login"] .rf-la__provider' ).count() );
	for ( const id of [ 'ccc0001', 'ccc0003', 'ccc0004' ] ) {
		for ( const kind of [ 'google', 'facebook' ] ) {
			const c = await ratio( looks, `[data-id="${ id }"] .rf-la__provider[value="${ kind }"]` );
			check( `look ${ id } ${ kind }: the words can be read`, c >= 4.5, c );
			const button = looks.locator( `[data-id="${ id }"] .rf-la__provider[value="${ kind }"]:visible` ).first();
			await button.hover();
			await looks.waitForTimeout( 400 );
			const over = await ratio( looks, `[data-id="${ id }"] .rf-la__provider[value="${ kind }"]` );
			await looks.mouse.move( 0, 0 );
			await button.focus();
			await looks.waitForTimeout( 400 );
			const held = await ratio( looks, `[data-id="${ id }"] .rf-la__provider[value="${ kind }"]` );
			check( `look ${ id } ${ kind }: also under the mouse and with the keyboard on it`, over >= 4.5 && held >= 4.5, `${ over } ${ held }` );
		}
	}
	check( 'logos: are drawn as Google and Facebook give them, with no outline', await looks.evaluate( () => [ ...document.querySelectorAll( '.rf-la__logo, .rf-la__logo path' ) ].every( ( e ) => 'none' === getComputedStyle( e ).stroke && ( 'path' !== e.tagName || 'none' !== getComputedStyle( e ).fill ) ) ) );
	check( 'style: a color of the Button settings wins', 'rgb(18, 52, 86)' === await looks.locator( '[data-id="ccc0006"] .rf-la__provider' ).first().evaluate( ( e ) => getComputedStyle( e ).backgroundColor ) );
	await looks.screenshot( { path: join( SHOTS, 'looks.png' ), fullPage: true } );
	await small.screenshot( { path: join( SHOTS, 'looks-phone.png' ), fullPage: true } );

	person = google( `web${ PART }` );
	const w = await visit( browser, url( pop ), { width: 390, height: 844 }, { hasTouch: true, isMobile: true } );
	await w.locator( '.rf-la__opener' ).tap();
	await w.waitForTimeout( 500 );
	await w.locator( '.rf-la__provider[value="google"]:visible' ).tap();
	await w.waitForSelector( '[data-screen="finish"]:not([hidden])', { timeout: 15000 } ).catch( () => {} );
	await w.waitForTimeout( 700 );
	check( 'popup: opens again to ask for what is missing', await w.locator( '[data-screen="finish"]' ).isVisible(), w.url() );
	check( 'popup: the address bar is clean again', ! /rfla/.test( w.url() ), w.url() );
	await w.screenshot( { path: join( SHOTS, 'finish-phone.png' ) } );
	await w.locator( '[name="f[phone]"]:visible' ).fill( '+1 555 0100' );
	await w.locator( '[data-op="finish"] .rf-la__submit' ).tap();
	check( 'popup: an unticked box is named', /Tick/.test( await w.locator( '[data-op="finish"] [data-name="terms"] .rf-la__error' ).textContent() ) );
	await w.locator( '[data-op="finish"] [name="f[terms]"]' ).check();
	await Promise.all( [ w.waitForNavigation( { timeout: 15000 } ).catch( () => {} ), w.locator( '[data-op="finish"] .rf-la__submit' ).tap() ] );
	await w.waitForTimeout( 600 );
	check( 'popup: and then they are signed in', ( await w.context().cookies() ).some( ( c ) => c.name.startsWith( 'wordpress_logged_in' ) ) );
	trouble = 'cancel';
	const plain = await visit( browser, url( pop ), undefined, { javaScriptEnabled: false } );
	check( 'without a script the buttons are there too', await plain.locator( '.rf-la__provider' ).count() > 0 );
	const c = await visit( browser, url( pop ) );
	await c.locator( '.rf-la__opener' ).click();
	await c.waitForTimeout( 500 );
	await c.locator( '.rf-la__provider[value="google"]:visible' ).click();
	await c.waitForTimeout( 1800 );
	check( 'cancelled: the popup opens with the words', await c.locator( '.rf-la__status:visible' ).textContent().then( ( t ) => /cancelled/.test( t ) ), c.url() );
	trouble = '';
	const errors = [ p, phone, looks, small, w, c ].flatMap( ( x ) => x.errors );
	check( 'no script errors', ! errors.length, errors.join( ' | ' ) );
}

async function editorPart( browser ) {
	keys( null );
	const id = pageOf( 'Social editing', [ widget( 'eee0001', { social: '', fields: MORE } ) ] );
	const a = await visit( browser, `${ BASE }/wp-login.php`, { width: 1500, height: 950 } );
	await a.fill( '#user_login', 'admin' );
	await a.fill( '#user_pass', 'admin' );
	await Promise.all( [ a.waitForURL( /wp-admin/, { waitUntil: 'commit' } ), a.click( '#wp-submit' ) ] );
	await a.goto( `${ BASE }/wp-admin/admin.php?page=refraction-social-login` );
	await a.fill( '[name="keys[google][id]"]', KEYS.google.id );
	await a.fill( '[name="keys[google][secret]"]', KEYS.google.secret );
	await Promise.all( [ a.waitForNavigation(), a.locator( '#submit' ).click() ] );
	check( 'keys screen: says Google is ready, Facebook not yet', /Ready/.test( await a.locator( '[data-provider="google"]' ).textContent() ) && ! /Ready/.test( await a.locator( '[data-provider="facebook"]' ).textContent() ) );
	await a.screenshot( { path: join( SHOTS, 'keys.png' ), fullPage: true } );
	await a.setViewportSize( { width: 390, height: 844 } );
	check( 'keys screen: fits a phone', await a.evaluate( () => document.documentElement.scrollWidth - innerWidth ) <= 0 );
	await a.screenshot( { path: join( SHOTS, 'keys-phone.png' ), fullPage: true } );
	await a.setViewportSize( { width: 1500, height: 950 } );
	await a.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction`, { waitUntil: 'domcontentloaded' } );
	await a.waitForFunction( () => document.querySelector( '#refraction-preview-iframe' )?.contentDocument?.querySelector( '.rf-la__screen' ), null, { timeout: 90000 } );
	await a.waitForFunction( () => {
		const l = document.querySelector( '#refraction-loading' ); return ! l || ! l.offsetHeight;
	}, null, { timeout: 30000 } );
	await a.waitForTimeout( 1200 );
	const f = a.frame( { name: 'refraction-preview-iframe' } );
	const set = async ( settings, ready ) => {
		await a.evaluate( ( s ) => window.$e.run( 'document/elements/settings', { container: window.refraction.getContainer( 'eee0001' ), settings: s, options: { external: true } } ), settings );
		await f.waitForFunction( ready, null, { timeout: 12000 } ).catch( () => {} );
		await a.waitForTimeout( 250 );
		return f.evaluate( ready );
	};
	const seen = ( s ) => `[ ...document.querySelectorAll( '${ s }' ) ].some( ( e ) => e.offsetParent )`;
	check( 'edit: none until chosen', ! await f.evaluate( seen( '.rf-la__provider' ) ) );
	check( 'edit: choosing both shows both at once', await set( { social: 'google_facebook' }, `${ seen( '[value="google"]' ) } && ${ seen( '[value="facebook"]' ) }` ) );
	check( 'edit: says whose keys are missing', await f.evaluate( () => [ ...document.querySelectorAll( '.rf-la__note' ) ].some( ( e ) => e.offsetParent && /Facebook/.test( e.textContent ) && ! /Google/.test( e.textContent.replace( 'Google and Facebook', '' ) ) ) ) );
	for ( const [ key, value, mark ] of [ [ 'social_layout', 'row', '.is-social-row' ], [ 'social_layout', 'icons', '.is-social-icons' ], [ 'social_layout', 'stack', '.is-social-stack' ], [ 'social_look', 'dark', '.is-social-dark' ], [ 'social_look', 'light', '.is-social-light' ], [ 'social_look', 'soft', '.is-social-soft' ], [ 'social_look', 'brand', '.is-social-brand' ] ] ) {
		check( `edit: ${ key } ${ value } shows at once`, await set( { [ key ]: value }, seen( `${ mark } .rf-la__provider` ) ) );
	}
	check( 'edit: above the form shows at once', await set( { social_place: 'above' }, '!! document.querySelector( \'[data-screen="login"] .rf-la__social ~ .rf-la__form\' )' ) );
	await set( { social_place: 'below' }, '!! document.querySelector( \'[data-screen="login"] .rf-la__form ~ .rf-la__social\' )' );
	check( 'edit: the Button settings show at once', await set( { soc_background_background: 'classic', soc_background_color: '#123456' }, 'getComputedStyle( document.querySelector( \'.rf-la__provider\' ) ).backgroundColor === \'rgb(18, 52, 86)\'' ) );
	await set( { soc_background_background: '', soc_background_color: '' }, 'getComputedStyle( document.querySelector( \'.rf-la__provider\' ) ).backgroundColor !== \'rgb(18, 52, 86)\'' );
	check( 'edit: typing the words changes them in place', await ( async () => {
		await f.evaluate( () => {
			document.querySelector( '.rf-la' ).kept = true;
		} );
		return set( { social_google_text: 'Sign in with Google' }, 'document.querySelector( \'[value="google"]\' ).textContent.trim() === \'Sign in with Google\' && !! document.querySelector( \'.rf-la\' ).kept' );
	} )() );
	await f.locator( '.rf-la__provider:visible' ).first().click();
	await a.waitForTimeout( 800 );
	check( 'edit: pressing one leaves nothing', a.url().includes( 'action=refraction' ) && await f.evaluate( seen( '.rf-la__provider' ) ) );
	await a.screenshot( { path: join( SHOTS, 'editor.png' ) } );
	check( 'edit: the screen for what is missing can be seen', await set( { preview: 'finish' }, seen( '[data-screen="finish"] [name="f[phone]"]' ) ) );
	await a.screenshot( { path: join( SHOTS, 'editor-finish.png' ) } );
	const bad = a.errors.filter( ( e ) => ! /Transition was/.test( e ) );
	check( 'edit: no script errors', ! bad.length, bad.join( ' | ' ) );
}

async function main() {
	mkdirSync( SHOTS, { recursive: true } );
	mkdirSync( join( WPDIR, 'wp-content/mu-plugins' ), { recursive: true } );
	await new Promise( ( done ) => fake.listen( FAKE, '127.0.0.1', done ) );
	writeFileSync( MU, `<?php
add_filter( 'pre_wp_mail', function( $r, $m ) { file_put_contents( '${ MAIL }', wp_json_encode( [ 'to' => $m['to'], 'text' => $m['message'] ] ) . "\\n", FILE_APPEND ); return true; }, 10, 2 );
add_filter( 'authenticate', function( $u ) { return $u instanceof WP_User && get_option( 'rf_check_block' ) === $u->user_email ? new WP_Error( 'held', 'Held by a plugin' ) : $u; }, 90 );
add_filter( 'refraction/social_login/providers', function( $all ) { foreach ( [ 'google', 'facebook' ] as $p ) { foreach ( [ 'auth', 'token', 'me' ] as $k ) { if ( isset( $all[ $p ][ $k ] ) ) { $all[ $p ][ $k ] = 'http://127.0.0.1:${ FAKE }/' . $p . '/' . $k; } } } return $all; } );
add_filter( 'refraction/social_login/limit', function() { return 1000; } );` );
	rmSync( MAIL, { force: true } );
	const before = wp( 'option', 'get', 'users_can_register' );
	wp( 'option', 'update', 'users_can_register', '1' );
	php( 'global $wpdb; $wpdb->query( "DELETE FROM {$wpdb->options} WHERE option_name LIKE \'%transient%rf%\'" ); wp_cache_flush();' );
	const logStart = existsSync( LOG ) ? statSync( LOG ).size : 0;
	const browser = 'server' === PART ? null : await chromium.launch( { executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );

	try {
		for ( const [ name, run ] of Object.entries( { server, browser: () => browserPart( browser ), editor: () => editorPart( browser ) } ) ) {
			if ( [ 'all', name ].includes( PART ) ) {
				await run();
			}
		}
		const log = existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( logStart ).split( '\n' ).filter( ( l ) => /PHP (Fatal|Warning|Notice|Parse|Deprecated)/.test( l ) && ! /WordPress\.org|wp_(update|version)/.test( l ) ) : [];
		check( 'a clean PHP log', ! log.length, log.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser?.close();
		fake.close();
		rmSync( MU, { force: true } );
		keys( null );
		wp( 'option', 'update', 'users_can_register', before );
	}

	console.log( failures ? `\n${ failures } failed` : '\nall social-login checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

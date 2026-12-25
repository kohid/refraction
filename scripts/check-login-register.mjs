#!/usr/bin/env node
/**
 * Login And Registration (0.204.0): what the site does (sign in, create an account, confirm by email, a lost and a new
 * password) and what it refuses (staff roles, a closed registration, robots, too many tries, other sites' addresses),
 * every layout and transition as a visitor uses them, the popup and the drawer, the phone, and Edit Mode.
 *
 * Usage: node scripts/check-login-register.mjs --site /tmp/s --port 8777 [--part server|browser|editor] [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-login-site' );
const PORT = arg( 'port', '8962' );
const BASE = `http://127.0.0.1:${ PORT }`;
const PART = arg( 'part', 'all' );
const SHOTS = arg( 'shots', '/tmp/login-register-shots' );
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );
const MAIL = join( SITE, `login-mail-${ PART }.log` );
const MU = join( WPDIR, 'wp-content/mu-plugins/rf-login-check.php' );
const TYPE = 'refraction-login-register';
const LAYOUTS = [ 'card', 'tabs', 'split', 'sliding', 'sides', 'fold', 'steps', 'cover' ];
const MOVES = [ 'slide', 'rise', 'fade', 'zoom', 'flip', 'blur', 'deck', 'wipe', 'circle', 'none' ];

let failures = 0;
const check = ( name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 500 ) }` }` );
};
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', '/tmp/rsite-dl/wpcli.phar', `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const php = ( code ) => wp( 'eval', code );
const mails = () => ( existsSync( MAIL ) ? readFileSync( MAIL, 'utf8' ).trim().split( '\n' ).filter( Boolean ).map( ( l ) => JSON.parse( l ) ) : [] );

const FIELDS = [
	{ _id: 'r1', type: 'first_name', label: 'First name', required: 'yes', half: 'yes' },
	{ _id: 'r2', type: 'last_name', label: 'Last name', half: 'yes' },
	{ _id: 'r3', type: 'email', label: 'Email', required: 'yes' },
	{ _id: 'r4', type: 'phone', label: 'Phone' },
	{ _id: 'r5', type: 'select', label: 'Main goal', key: 'goal', options: 'Get stronger\nMove better' },
	{ _id: 'r6', type: 'text', label: 'Tricky', key: 'wp_capabilities' },
	{ _id: 'r7', type: 'password', label: 'Password', required: 'yes' },
	{ _id: 'r8', type: 'terms', label: 'I agree to the terms', required: 'yes' },
];
const widget = ( id, settings = {} ) => ( { id, elType: 'widget', widgetType: TYPE, settings: { fields: FIELDS, ...settings }, elements: [] } );
const pageOf = ( title, widgets, status = 'publish' ) => {
	const id = wp( 'post', 'create', '--post_type=page', `--post_status=${ status }`, `--post_title=${ title }`, '--porcelain' );
	const data = widgets.map( ( w, i ) => ( { id: `c${ w.id }${ i }`.slice( 0, 7 ), elType: 'container', isInner: false, settings: {}, elements: [ w ] } ) );
	wp( 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' );
	wp( 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' );
	wp( 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( data ) );
	return id;
};
const url = ( id ) => `${ BASE }/?page_id=${ id }`;
const reset = () => php( 'global $wpdb; $wpdb->query( "DELETE FROM {$wpdb->options} WHERE option_name LIKE \'%transient%rf%\'" ); wp_cache_flush();' );

/** A visitor without a browser: their cookies, the form's hidden boxes, and its answer. */
class Visitor {
	cookies = {};
	async get( address, headers = {} ) {
		const r = await fetch( address, { redirect: 'manual', headers: { cookie: Object.entries( this.cookies ).map( ( [ k, v ] ) => `${ k }=${ v }` ).join( '; ' ), ...headers } } );
		return this.keep( r );
	}
	async keep( r ) {
		r.headers.getSetCookie().forEach( ( c ) => {
			const [ pair ] = c.split( ';' );
			this.cookies[ pair.slice( 0, pair.indexOf( '=' ) ) ] = pair.slice( pair.indexOf( '=' ) + 1 );
		} );
		return { status: r.status, go: r.headers.get( 'location' ), headers: r.headers, text: await r.text() };
	}
	async send( address, op, values, { script = true, more = {} } = {} ) {
		const page = await this.get( address );
		const form = page.text.match( new RegExp( `<form[^>]*data-op="${ op }"[\\s\\S]*?</form>` ) )?.[ 0 ] || '';
		const body = new URLSearchParams();
		for ( const [ , tag ] of form.matchAll( /<input([^>]*type="hidden"[^>]*)>/g ) ) {
			body.append( tag.match( / name="([^"]*)"/ )[ 1 ], ( tag.match( / value="([^"]*)"/ )?.[ 1 ] || '' ).replace( /&amp;/g, '&' ) );
		}
		Object.entries( { ...values, ...more } ).forEach( ( [ k, v ] ) => body.set( k, v ) );
		const r = await fetch( address, { method: 'POST', redirect: 'manual', body, headers: { cookie: Object.entries( this.cookies ).map( ( [ k, v ] ) => `${ k }=${ v }` ).join( '; ' ), ...( script ? { 'X-Refraction-Account': '1' } : {} ) } } );
		const answer = await this.keep( r );
		try {
			answer.json = JSON.parse( answer.text );
		} catch ( e ) {
			answer.json = {};
		}
		answer.found = !! form;
		return answer;
	}
	signedIn() {
		return Object.entries( this.cookies ).some( ( [ k, v ] ) => k.startsWith( 'wordpress_logged_in' ) && v && 'deleted' !== v && ! v.startsWith( '%20' ) );
	}
}

async function server() {
	const stamp = Date.now().toString( 36 );
	const mail = ( n ) => `${ n }${ stamp }@example.test`;
	const user = ( email ) => JSON.parse( php( `$u = get_user_by( 'email', '${ email }' ); echo wp_json_encode( $u ? [ 'id' => $u->ID, 'roles' => $u->roles, 'login' => $u->user_login, 'first' => $u->first_name, 'name' => $u->display_name, 'phone' => get_user_meta( $u->ID, 'rfb_phone', true ), 'goal' => get_user_meta( $u->ID, '_rfp_goal', true ), 'trick' => get_user_meta( $u->ID, '_rfp_wp_capabilities', true ), 'admin' => user_can( $u, 'manage_options' ) ] : null );` ) );
	const good = ( email, more = {} ) => ( { 'f[first_name]': 'Ana', 'f[last_name]': 'Reyes', 'f[email]': email, 'f[phone]': '+1 555 0100', 'f[goal]': 'Move better', 'f[wp_capabilities]': 'administrator', pass: 'It\'s a "long" one', 'f[terms]': '1', ...more } );
	const plain = pageOf( 'Sign in', [ widget( 'aaa0001', { after_login: 'page', login_url: { url: '/?page_id=1' }, role_rules: [ { _id: 'x1', role: 'administrator', url: { url: '/?page_id=2' } } ] } ) ] );
	const confirm = pageOf( 'Confirm', [ widget( 'aaa0002', { after_register: 'confirm' } ) ] );
	const staff = pageOf( 'Staff', [ widget( 'aaa0003', { role: 'administrator', after_login: 'page', login_url: { url: 'https://evil.example/x' } } ) ] );
	const back = pageOf( 'Back', [ widget( 'aaa0004', { after_login: 'back' } ) ] );
	const draft = pageOf( 'Draft', [ widget( 'aaa0005' ) ], 'draft' );

	// ---------- creating an account
	let v = new Visitor();
	let r = await v.send( url( plain ), 'register', good( mail( 'ana' ) ) );
	check( 'create: the form is on the page and answers', r.found && true === r.json.ok, JSON.stringify( r.json ) || r.status );
	const ana = user( mail( 'ana' ) );
	check( 'create: the account has its name, phone and own field', ana && 'Ana' === ana.first && 'Ana Reyes' === ana.name && '+1 555 0100' === ana.phone && 'Move better' === ana.goal, JSON.stringify( ana ) );
	check( 'create: a field named after a WordPress setting stays a field', ana && ! ana.admin && 'administrator' === ana.trick && 'subscriber' === ana.roles[ 0 ], JSON.stringify( ana ) );
	check( 'create: they are signed in, and sent where the page says', v.signedIn() && /page_id=1$/.test( r.json.go || '' ), r.json.go );
	r = await v.get( url( plain ) );
	check( 'signed in: the page greets them and offers to sign out', /Ana Reyes/.test( r.text ) && /action=logout/.test( r.text ) && ! /data-op="login"/.test( r.text ) );

	v = new Visitor();
	r = await v.send( url( plain ), 'register', good( mail( 'ana' ) ) );
	check( 'create: a used email is refused next to its box', false === r.json.ok && /already/i.test( r.json.errors?.email || '' ), JSON.stringify( r.json ) );
	r = await v.send( url( plain ), 'register', good( 'nope', { pass: 'short', 'f[terms]': '', 'f[first_name]': '', 'f[goal]': 'Hack' } ) );
	check( 'create: each wrong answer is named', [ 'email', 'pass', 'terms', 'first_name', 'goal' ].every( ( k ) => r.json.errors?.[ k ] ), JSON.stringify( r.json ) );
	r = await v.send( url( plain ), 'register', good( mail( 'bot' ) ), { more: { rfla_more: 'http://spam' } } );
	check( 'create: a robot that fills the hidden box makes no account', ! user( mail( 'bot' ) ), JSON.stringify( r.json ) );
	r = await new Visitor().send( url( staff ), 'register', good( mail( 'boss' ) ) );
	check( 'create: a staff role set in the widget is never given', 'subscriber' === user( mail( 'boss' ) )?.roles[ 0 ], JSON.stringify( user( mail( 'boss' ) ) ) );
	r = await new Visitor().send( url( plain ), 'register', good( mail( 'draft' ) ), { more: { rfla_post: draft, rfla_id: 'aaa0005' } } );
	check( 'create: a widget on a draft page makes no account', ! user( mail( 'draft' ) ) );
	wp( 'option', 'update', 'users_can_register', '0' );
	v = new Visitor();
	const closed = await v.get( url( plain ) );
	check( 'closed: with registration off in WordPress the form is not offered', ! /data-op="register"/.test( closed.text ) && /data-op="login"/.test( closed.text ) );
	r = await v.send( url( plain ), 'login', good( mail( 'late' ) ), { more: { rfla_op: 'register' } } );
	check( 'closed: and asking for it anyway makes no account', ! user( mail( 'late' ) ), JSON.stringify( r.json ) );
	wp( 'option', 'update', 'users_can_register', '1' );

	// ---------- signing in
	reset();
	v = new Visitor();
	r = await v.send( url( plain ), 'login', { user: mail( 'ana' ), pass: 'It\'s a "long" one' } );
	check( 'sign in: with the email, and a password with quotes', true === r.json.ok && v.signedIn(), JSON.stringify( r.json ) );
	v = new Visitor();
	const wpLogin = await fetch( `${ BASE }/wp-login.php`, { method: 'POST', redirect: 'manual', headers: { cookie: 'wordpress_test_cookie=WP%20Cookie%20check' }, body: new URLSearchParams( { log: mail( 'ana' ), pwd: 'It\'s a "long" one' } ) } );
	check( 'sign in: the same password works on WordPress\'s own screen', 302 === wpLogin.status, wpLogin.status );
	r = await v.send( url( plain ), 'login', { user: 'admin', pass: 'admin' } );
	check( 'sign in: a role with a page of its own goes there', /page_id=2$/.test( r.json.go || '' ), r.json.go );
	v = new Visitor();
	const wrong = await v.send( url( plain ), 'login', { user: mail( 'ana' ), pass: 'wrong' } );
	const nobody = await v.send( url( plain ), 'login', { user: mail( 'nobody' ), pass: 'wrong' } );
	check( 'sign in: a wrong password and an unknown person get the same words', false === wrong.json.ok && wrong.json.message === nobody.json.message && !! wrong.json.message && ! v.signedIn(), `${ wrong.json.message } / ${ nobody.json.message }` );
	r = await v.send( url( plain ), 'login', { user: mail( 'ana' ), pass: 'It\'s a "long" one' }, { script: false } );
	check( 'sign in: works without a script', 302 === r.status && /page_id=1$/.test( r.go ) && v.signedIn(), `${ r.status } ${ r.go }` );
	v = new Visitor();
	r = await v.send( url( plain ), 'login', { user: mail( 'ana' ), pass: '<b>wrong' }, { script: false } );
	check( 'sign in: without a script the page says what was wrong, keeps the name, never the password', 200 === r.status && r.text.includes( wrong.json.message ) && r.text.includes( `value="${ mail( 'ana' ) }"` ) && ! r.text.includes( 'wrong"' ) );
	v = new Visitor();
	r = await v.send( url( staff ), 'login', { user: mail( 'ana' ), pass: 'It\'s a "long" one' } );
	check( 'sign in: never sent to another site', true === r.json.ok && ! /evil/.test( r.json.go ), r.json.go );
	r = await new Visitor().send( `${ url( back ) }&redirect_to=${ encodeURIComponent( `${ BASE }/?page_id=77` ) }`, 'login', { user: mail( 'ana' ), pass: 'It\'s a "long" one' } );
	check( 'sign in: goes back to where they came from', /page_id=77$/.test( r.json.go || '' ), r.json.go );
	r = await new Visitor().send( `${ url( back ) }&redirect_to=${ encodeURIComponent( 'https://evil.example/' ) }`, 'login', { user: mail( 'ana' ), pass: 'It\'s a "long" one' } );
	check( 'sign in: but not to another site', true === r.json.ok && ! /evil/.test( r.json.go || '' ), r.json.go );
	v = new Visitor();
	r = await v.send( url( plain ), 'login', { user: mail( 'ana' ), pass: 'It\'s a "long" one' }, { more: { rfla_nonce: 'old' } } );
	check( 'sign in: a page kept too long gets a new key to try again with', ! r.json.ok && /^[0-9a-f]{10}$/.test( r.json.nonce || '' ) && ! v.signedIn(), JSON.stringify( r.json ) );

	// ---------- confirming the email address
	reset();
	v = new Visitor();
	r = await v.send( url( confirm ), 'register', good( mail( 'eva' ) ) );
	check( 'confirm: they are asked to open the email, and not signed in', true === r.json.ok && ! v.signedIn() && ! r.json.go && r.json.message.includes( mail( 'eva' ) ), JSON.stringify( r.json ) );
	const letter = mails().filter( ( m ) => m.to === mail( 'eva' ) ).pop();
	const link = letter?.text.match( /https?:\/\/\S+rfla_confirm=\S+/ )?.[ 0 ];
	check( 'confirm: the link leads to the same page', !! link && link.includes( `page_id=${ confirm }` ), letter?.text );
	r = await v.send( url( confirm ), 'login', { user: mail( 'eva' ), pass: 'It\'s a "long" one' } );
	check( 'confirm: until then signing in says why it waits', false === r.json.ok && ! v.signedIn() && /confirm/i.test( r.json.message ), JSON.stringify( r.json ) );
	r = await v.send( url( confirm ), 'login', { user: mail( 'eva' ), pass: 'wrong' } );
	check( 'confirm: only to who knows the password', r.json.message === wrong.json.message, r.json.message );
	r = await v.get( ( link || url( confirm ) ).replace( /rfla_confirm=\w{6}/, 'rfla_confirm=aaaaaa' ) );
	r = await v.send( url( confirm ), 'login', { user: mail( 'eva' ), pass: 'It\'s a "long" one' } );
	check( 'confirm: a changed link confirms nothing', false === r.json.ok );
	r = await v.get( link || url( confirm ) );
	r = await v.get( r.go || url( confirm ) );
	check( 'confirm: opening it says the address is confirmed', /confirmed/i.test( r.text ) );
	r = await v.send( url( confirm ), 'login', { user: mail( 'eva' ), pass: 'It\'s a "long" one' } );
	check( 'confirm: and now they can sign in', true === r.json.ok && v.signedIn(), JSON.stringify( r.json ) );

	// ---------- a lost password
	v = new Visitor();
	r = await v.send( url( plain ), 'lost', { user: mail( 'ana' ) } );
	const no = await v.send( url( plain ), 'lost', { user: mail( 'nobody' ) } );
	check( 'lost: known and unknown people get the same answer', true === r.json.ok && r.json.message === no.json.message, `${ JSON.stringify( r.json ) } ${ JSON.stringify( no.json ) }` );
	const lost = mails().filter( ( m ) => m.to === mail( 'ana' ) ).pop();
	const key = lost?.text.match( /https?:\/\/\S+rfla_key=\S+/ )?.[ 0 ];
	check( 'lost: the email\'s link leads to this page, not to WordPress\'s screen', !! key && key.includes( `page_id=${ plain }` ) && ! /wp-login/.test( lost.text ), lost?.text );
	v = new Visitor();
	const open = await v.get( key || url( plain ) );
	check( 'new password: the page shows its form, and keeps the link to itself', /data-op="reset"/.test( open.text ) && /no-referrer/.test( open.headers.get( 'referrer-policy' ) || '' ) );
	r = await v.send( key || url( plain ), 'reset', { pass: 'tiny' } );
	check( 'new password: a short one is refused', false === r.json.ok && !! r.json.errors?.pass, JSON.stringify( r.json ) );
	r = await v.send( key || url( plain ), 'reset', { pass: 'brand new words here' } );
	check( 'new password: is saved', true === r.json.ok, JSON.stringify( r.json ) );
	r = await v.send( url( plain ), 'login', { user: mail( 'ana' ), pass: 'brand new words here' } );
	check( 'new password: signs them in', v.signedIn() );
	r = await new Visitor().get( key || url( plain ) );
	check( 'new password: the link works once', ! /data-op="reset"/.test( r.text ) && /no longer works/i.test( r.text ) );

	// ---------- too many tries
	reset();
	v = new Visitor();
	for ( let i = 0; i < 11; i++ ) {
		r = await v.send( url( plain ), 'login', { user: mail( 'ana' ), pass: `no${ i }` } );
	}
	check( 'limits: guessing is stopped', /too many/i.test( r.json.message ), r.json.message );
	reset();
}

const visit = async ( browser, address, size = { width: 1280, height: 900 }, more = {} ) => {
	const page = await ( await browser.newContext( { viewport: size, ...more } ) ).newPage();
	page.errors = [];
	page.on( 'pageerror', ( e ) => page.errors.push( e.message ) );
	await page.goto( address );
	await page.waitForTimeout( 900 );
	return page;
};
const shown = ( page, id ) => page.evaluate( ( i ) => [ ...document.querySelectorAll( `[data-id="${ i }"] .rf-la__screen` ) ].filter( ( e ) => e.offsetParent && 'hidden' !== getComputedStyle( e ).visibility ).map( ( e ) => e.dataset.screen ).join(), id );
const wide = ( page ) => page.evaluate( () => document.documentElement.scrollWidth - innerWidth );
const at = ( id ) => `[data-id="${ id }"]`;

async function browserPart( browser ) {
	reset();
	wp( 'option', 'update', 'users_can_register', '1' );
	const stamp = Date.now().toString( 36 );
	const page1 = pageOf( 'Layouts', LAYOUTS.map( ( layout, i ) => widget( `bbb000${ i }`, { layout } ) ) );
	const page2 = pageOf( 'Moves', MOVES.map( ( transition, i ) => widget( `ccc000${ i }`, { transition } ) ) );
	const page3 = pageOf( 'Popups', [ widget( 'ddd0001', { display: 'popup' } ), widget( 'ddd0002', { display: 'drawer', layout: 'tabs' } ), widget( 'ddd0003', { layout: 'steps', first: 'register' } ) ] );

	// ---------- layouts, desktop and phone
	const desk = await visit( browser, url( page1 ) );
	const phone = await visit( browser, url( page1 ), { width: 390, height: 844 }, { hasTouch: true, isMobile: true } );
	for ( const [ i, layout ] of LAYOUTS.entries() ) {
		const id = `bbb000${ i }`;
		const both = 'sides' === layout;
		check( `${ layout }: starts at Sign in`, ( both ? 'login,register' : 'login' ) === await shown( desk, id ), await shown( desk, id ) );
		for ( const [ name, page ] of [ [ 'desk', desk ], [ 'phone', phone ] ] ) {
			await page.locator( at( id ) ).screenshot( { path: join( SHOTS, `${ layout }-${ name }-login.png` ) } );
			if ( ! both ) {
				await page.locator( `${ at( id ) } [data-go="register"]:visible` ).first().click();
				await page.waitForTimeout( 1100 );
			}
			check( `${ layout }: Create account opens (${ name })`, /register/.test( await shown( page, id ) ), await shown( page, id ) );
			await page.locator( at( id ) ).screenshot( { path: join( SHOTS, `${ layout }-${ name }-register.png` ) } );
		}
		if ( ! both ) {
			check( `${ layout }: the first box has the focus`, await desk.evaluate( ( i2 ) => !! document.activeElement?.closest( `[data-id="${ i2 }"] [data-screen="register"]` ), id ) );
			await desk.locator( `${ at( id ) } [data-go="login"]:visible` ).first().click();
			await desk.waitForTimeout( 1100 );
		}
		await desk.locator( `${ at( id ) } [data-go="lost"]:visible, ${ at( id ) } .rf-la__next:visible` ).first().click();
		await desk.waitForTimeout( 1000 );
		if ( 'steps' !== layout ) {
			check( `${ layout }: Forgotten password opens and leads back`, /lost/.test( await shown( desk, id ) ), await shown( desk, id ) );
		}
	}
	check( 'phone: nothing is wider than the screen', 0 >= await wide( phone ), await wide( phone ) );
	check( 'phone: boxes are big enough to touch and do not zoom', await phone.evaluate( () => [ ...document.querySelectorAll( '.rf-la__input:not([type="checkbox"])' ) ].filter( ( e ) => e.offsetParent ).every( ( e ) => e.closest( '.rf-la__box' ).getBoundingClientRect().height >= 44 && parseFloat( getComputedStyle( e ).fontSize ) >= 16 ) ) );
	const sliding = await desk.evaluate( ( i ) => {
		const w = document.querySelector( `[data-id="bbb000${ i }"]` ); return [ w.querySelector( '.rf-la__panel' ), w.querySelector( '.rf-la__main' ) ].map( ( e ) => Math.round( e.getBoundingClientRect().width ) );
	}, LAYOUTS.indexOf( 'sliding' ) );
	check( 'sliding: panel and form share the card', Math.abs( sliding[ 0 ] - sliding[ 1 ] ) < 4, sliding.join() );
	const touch = await chromium.launch( { executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
	// On its own: a desktop page in the same browser hides that this one is touched.
	const hand = await visit( touch, url( page1 ), { width: 390, height: 844 }, { hasTouch: true, isMobile: true } );
	await hand.locator( `${ at( 'bbb0000' ) } [data-go="register"]` ).tap();
	await hand.waitForTimeout( 700 );
	check( 'phone: opening a form does not bring up the keyboard', 'rf-la__screen' === await hand.evaluate( () => document.activeElement?.className ) );
	await touch.close();
	check( 'split: the way to the other form is said once', await desk.evaluate( ( i ) => 1 === [ ...document.querySelectorAll( `[data-id="bbb000${ i }"] [data-go="register"], [data-id="bbb000${ i }"] [data-go="login"]` ) ].filter( ( e ) => e.offsetParent ).length || ! document.querySelector( `[data-id="bbb000${ i }"] [data-screen="lost"][hidden]` ), LAYOUTS.indexOf( 'split' ) ) );
	check( 'names, labels and autofill are what password managers expect', await desk.evaluate( () => [ ...document.querySelectorAll( '.rf-la__input' ) ].every( ( e ) => e.labels?.length && ( 'password' !== e.type || /^(current|new)-password$/.test( e.autocomplete ) ) ) && ! document.querySelector( '[data-op="login"] [name="user"]:not([autocomplete="username"])' ) ) );
	const ids = await desk.evaluate( () => [ ...document.querySelectorAll( '[id]' ) ].map( ( e ) => e.id ).filter( ( x, i, a ) => a.indexOf( x ) !== i ) );
	check( 'no id is used twice', ! ids.length, ids.join() );
	check( 'no script errors', ! desk.errors.length && ! phone.errors.length, [ ...desk.errors, ...phone.errors ].join( ' | ' ) );
	await desk.context().close();
	await phone.context().close();

	// ---------- transitions
	const moves = await visit( browser, url( page2 ) );
	const calm = await visit( browser, url( page2 ), undefined, { reducedMotion: 'reduce' } );
	for ( const [ i, move ] of MOVES.entries() ) {
		const id = `ccc000${ i }`;
		await moves.locator( `${ at( id ) } [data-go="register"]` ).first().scrollIntoViewIfNeeded();
		// Watches the change frame by frame: how many different looks the two screens had.
		const frames = await moves.evaluate( async ( i2 ) => {
			const w = document.querySelector( `[data-id="${ i2 }"]` );
			const looks = new Set();
			const read = () => [ ...w.querySelectorAll( '.rf-la__screen, .rf-la__card' ) ].map( ( e ) => {
				const c = getComputedStyle( e ); return [ c.opacity, c.transform, c.filter, c.clipPath ].join();
			} ).join( '/' );
			w.querySelector( '[data-go="register"]' ).click();
			const until = performance.now() + 900;
			while ( performance.now() < until ) {
				await new Promise( ( r ) => requestAnimationFrame( r ) );
				looks.add( read() );
			}
			const left = [ ...w.querySelectorAll( '.rf-la__screen, .rf-la__card, .rf-la__stage, .rf-la__row' ) ].filter( ( e ) => /opacity|transform|filter|clip|height|position/.test( e.getAttribute( 'style' ) || '' ) ).length;
			return { looks: looks.size, left };
		}, id );
		check( `move ${ move }: ${ 'none' === move ? 'changes at once' : 'moves' }, and leaves nothing behind`, ( 'none' === move ? frames.looks <= 3 : frames.looks > 6 ) && ! frames.left && 'register' === await shown( moves, id ), JSON.stringify( frames ) );
		await calm.locator( `${ at( id ) } [data-go="register"]` ).first().click();
		check( `move ${ move }: at once for who asked for less motion`, 'register' === await shown( calm, id ) );
	}
	// Pressed twice in a row, the last one counts.
	await moves.evaluate( () => {
		const w = document.querySelector( '[data-id="ccc0000"]' ); w.querySelector( '[data-screen="register"] [data-go="login"]' ).click(); w.querySelector( '[data-go="register"]' ).click(); w.querySelector( '[data-screen="register"] [data-go="login"]' ).click();
	} );
	await moves.waitForTimeout( 1200 );
	check( 'pressed again while it moves, the last one counts', 'login' === await shown( moves, 'ccc0000' ), await shown( moves, 'ccc0000' ) );
	check( 'transitions: no script errors', ! moves.errors.length, moves.errors.join( ' | ' ) );
	await moves.context().close();
	await calm.context().close();

	// ---------- popup, drawer, steps
	const pop = await visit( browser, url( page3 ) );
	check( 'popup: only its button is on the page', '' === await shown( pop, 'ddd0001' ) );
	await pop.locator( `${ at( 'ddd0001' ) } .rf-la__open` ).click();
	await pop.waitForTimeout( 700 );
	check( 'popup: opens at Sign in with the first box ready', 'login' === await shown( pop, 'ddd0001' ) && await pop.evaluate( () => 'user' === document.activeElement?.name ) );
	await pop.screenshot( { path: join( SHOTS, 'popup.png' ) } );
	await pop.keyboard.press( 'Escape' );
	await pop.waitForTimeout( 600 );
	check( 'popup: Escape closes it and goes back to the button', '' === await shown( pop, 'ddd0001' ) && await pop.evaluate( () => !! document.activeElement?.closest( '.rf-la__open' ) ) );
	await pop.evaluate( () => {
		const a = document.createElement( 'a' ); a.href = '#rf-register'; a.id = 'fromMenu'; a.textContent = 'Join'; document.body.prepend( a );
	} );
	await pop.click( '#fromMenu' );
	await pop.waitForTimeout( 700 );
	check( 'popup: a link to #rf-register anywhere opens it at Create account', 'register' === await shown( pop, 'ddd0001' ), await shown( pop, 'ddd0001' ) );
	await pop.locator( `${ at( 'ddd0001' ) } .rf-la__close` ).click();
	await pop.waitForTimeout( 600 );
	await pop.locator( `${ at( 'ddd0002' ) } .rf-la__open` ).click();
	await pop.waitForTimeout( 700 );
	const edge = await pop.evaluate( () => {
		const r = document.querySelector( '[data-id="ddd0002"] .rf-la__shell' ).getBoundingClientRect(); return [ Math.round( innerWidth - r.right ), Math.round( r.height - innerHeight ) ].join();
	} );
	check( 'drawer: stands at the edge, full height', '0,0' === edge, edge );
	await pop.screenshot( { path: join( SHOTS, 'drawer.png' ) } );
	await pop.keyboard.press( 'Escape' );
	await pop.waitForTimeout( 600 );
	const steps = `${ at( 'ddd0003' ) } [data-screen="register"]`;
	const boxes = () => pop.locator( `${ steps } .rf-la__field:visible` ).count();
	check( 'steps: shows a few boxes at a time', 2 === await boxes(), await boxes() );
	await pop.locator( `${ steps } .rf-la__next` ).click();
	check( 'steps: Continue waits for what is needed', await pop.locator( `${ steps } [name="f[first_name]"]` ).isVisible() && await pop.locator( `${ steps } [data-name="first_name"] .rf-la__error` ).isVisible() );
	await pop.fill( `${ steps } [name="f[first_name]"]`, 'Bea' );
	await pop.locator( `${ steps } .rf-la__next` ).click();
	await pop.waitForTimeout( 700 );
	check( 'steps: then goes on', await pop.locator( `${ steps } [name="f[email]"]` ).isVisible() && ! await pop.locator( `${ steps } [name="f[first_name]"]` ).isVisible() );
	await pop.locator( at( 'ddd0003' ) ).screenshot( { path: join( SHOTS, 'steps-second.png' ) } );
	check( 'popup and steps: no script errors', ! pop.errors.length, pop.errors.join( ' | ' ) );
	await pop.context().close();

	const small = await visit( browser, url( page3 ), { width: 390, height: 844 }, { hasTouch: true, isMobile: true } );
	await small.locator( `${ at( 'ddd0001' ) } .rf-la__open` ).tap();
	await small.waitForTimeout( 700 );
	await small.screenshot( { path: join( SHOTS, 'popup-phone.png' ) } );
	check( 'phone popup: fits the screen', await small.evaluate( () => {
		const r = document.querySelector( '[data-id="ddd0001"] .rf-la__card' ).getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.width > 330;
	} ) && 0 >= await wide( small ) );
	await small.context().close();

	// ---------- using it
	const use = await visit( browser, url( page1 ) );
	const card = at( 'bbb0000' );
	await use.fill( `${ card } [name="user"]`, 'admin' );
	await use.fill( `${ card } [data-op="login"] [name="pass"]`, 'nope' );
	await use.locator( `${ card } [data-op="login"] .rf-la__show` ).click();
	check( 'use: Show shows the password', 'text' === await use.getAttribute( `${ card } [data-op="login"] [name="pass"]`, 'type' ) );
	await use.locator( `${ card } [data-op="login"] [type="submit"]` ).click();
	await use.waitForFunction( ( c ) => document.querySelector( `${ c } [data-screen="login"] .rf-la__status` )?.textContent.trim(), card );
	check( 'use: a wrong password is said on the page', await use.locator( `${ card } [data-screen="login"] .rf-la__status.is-bad` ).isVisible() );
	await use.locator( card ).screenshot( { path: join( SHOTS, 'wrong.png' ) } );
	await use.locator( `${ card } [data-screen="login"] [data-go="register"]` ).click();
	await use.waitForTimeout( 900 );
	const meter = () => use.getAttribute( `${ card } .rf-la__meter`, 'data-level' );
	await use.fill( `${ card } [data-op="register"] [name="pass"]`, 'aaaaaaaa' );
	const weak = await meter();
	await use.fill( `${ card } [data-op="register"] [name="pass"]`, 'seven green boats 42' );
	check( 'use: the strength line follows what they type', '1' === weak && '4' === await meter(), `${ weak } ${ await meter() }` );
	await use.fill( `${ card } [name="f[first_name]"]`, 'Cleo' );
	await use.fill( `${ card } [name="f[email]"]`, 'admin@' );
	await use.locator( `${ card } [data-op="register"] [type="submit"]` ).click();
	check( 'use: wrong boxes are marked before asking the site', await use.locator( `${ card } [data-name="email"] .rf-la__error` ).isVisible() && 'true' === await use.getAttribute( `${ card } [name="f[email]"]`, 'aria-invalid' ) );
	await use.locator( card ).screenshot( { path: join( SHOTS, 'errors.png' ) } );
	await use.fill( `${ card } [name="f[email]"]`, `cleo${ stamp }@example.test` );
	await use.check( `${ card } [name="f[terms]"]` );
	// The page's key went old while it was open: the script gets a new one and goes on.
	await use.evaluate( ( c ) => {
		document.querySelector( `${ c } [data-op="register"] [name="rfla_nonce"]` ).value = 'old';
	}, card );
	await Promise.all( [ use.waitForNavigation( { timeout: 15000 } ), use.locator( `${ card } [data-op="register"] [type="submit"]` ).click() ] );
	check( 'use: the account is made and the page shows who is signed in', /Cleo/.test( await use.locator( card ).innerText() ), await use.locator( card ).innerText() );
	await use.locator( card ).screenshot( { path: join( SHOTS, 'signed-in.png' ) } );
	check( 'use: no script errors', ! use.errors.length, use.errors.join( ' | ' ) );
}

async function editorPart( browser ) {
	wp( 'option', 'update', 'users_can_register', '1' );
	const id = pageOf( 'Editing', [ widget( 'eee0001', { login_text: 'Words' } ) ] );
	const a = await visit( browser, `${ BASE }/wp-login.php`, { width: 1500, height: 950 } );
	await a.fill( '#user_login', 'admin' );
	await a.fill( '#user_pass', 'admin' );
	await Promise.all( [ a.waitForURL( /wp-admin/, { waitUntil: 'commit' } ), a.click( '#wp-submit' ) ] );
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
	check( 'edit: shows Sign in to who builds the page, though they are signed in', 'login' === await shown( f, 'eee0001' ) );
	for ( const screen of [ 'register', 'lost', 'reset', 'signed' ] ) {
		check( `edit: "Show in Edit Mode" shows ${ screen }`, await set( { preview: screen }, `[ ...document.querySelectorAll( '.rf-la__screen' ) ].filter( ( e ) => e.offsetParent ).map( ( e ) => e.dataset.screen ).join() === '${ screen }'` ) );
	}
	await set( { preview: 'login' }, '!! document.querySelector( \'[data-screen="login"]\' )?.offsetParent' );
	for ( const layout of [ ...LAYOUTS ].reverse() ) {
		check( `edit: layout ${ layout } shows at once`, await set( { layout }, `!! document.querySelector( '.rf-la.is-${ layout } .rf-la__screen' )` ) );
	}
	for ( const [ key, values ] of Object.entries( { field_look: [ 'filled', 'line' ], label_look: [ 'float', 'hidden' ], tabs_look: [ 'pill', 'line' ], field_icons: [ 'yes' ] } ) ) {
		for ( const value of values ) {
			const mark = 'field_icons' === key ? '!! document.querySelector( \'.rf-la__box svg\' )' : `!! document.querySelector( '.rf-la.has-${ key.replace( '_look', '' ) }-${ value }' )`;
			check( `edit: ${ key } ${ value } shows at once`, await set( { layout: 'tabs', [ key ]: value }, mark ) );
		}
	}
	check( 'edit: the popup\'s box shows on the page while it is designed', await set( { display: 'popup' }, '!! document.querySelector( \'.rf-la.is-popup .rf-la__open\' ) && !! document.querySelector( \'.rf-la.is-popup .rf-la__screen\' )?.offsetParent' ) );
	await set( { display: 'page', layout: 'card', label_look: 'above' }, '!! document.querySelector( \'.rf-la.is-page.is-card\' )' );

	// Typing a text changes it in place: the widget is not drawn again.
	let asked = 0;
	a.on( 'request', ( r ) => {
		asked += /render_widget/.test( r.postData() || '' ) ? 1 : 0;
	} );
	await f.evaluate( () => {
		document.querySelector( '.rf-la' ).kept = true;
	} );
	for ( const [ key, find ] of [ [ 'ttl_title', '[data-screen="login"] .refraction-heading-title' ], [ 'login_text', '[data-screen="login"] .rf-la__text' ], [ 'login_button', '[data-op="login"] .refraction-button-text' ], [ 'user_label', '[data-op="login"] .rf-la__label' ] ] ) {
		await a.evaluate( ( k ) => window.$e.run( 'document/elements/settings', { container: window.refraction.getContainer( 'eee0001' ), settings: { [ k ]: `New ${ k }` }, options: { external: true } } ), key );
		await a.waitForTimeout( 500 );
		check( `edit: typing ${ key } changes the text in place`, await f.evaluate( ( [ s, t ] ) => document.querySelector( s )?.textContent.trim() === t && document.querySelector( '.rf-la' ).kept, [ find, `New ${ key }` ] ), await f.evaluate( ( s ) => document.querySelector( s )?.textContent, find ) );
	}
	check( 'edit: without asking the site', 0 === asked, asked );
	await f.locator( '[data-screen="login"] [data-go="register"]' ).first().click();
	await a.waitForTimeout( 1000 );
	check( 'edit: the screens can be opened by clicking', 'register' === await shown( f, 'eee0001' ) );
	await a.screenshot( { path: join( SHOTS, 'editor.png' ) } );
	wp( 'option', 'update', 'users_can_register', '0' );
	await a.reload( { waitUntil: 'domcontentloaded' } );
	await a.waitForFunction( () => document.querySelector( '#refraction-preview-iframe' )?.contentDocument?.querySelector( '.rf-la__screen' ), null, { timeout: 90000 } );
	check( 'edit: says so when WordPress has registration off', await a.frame( { name: 'refraction-preview-iframe' } ).evaluate( () => /Anyone can register/.test( document.querySelector( '.rf-la__note' )?.textContent || '' ) ) );
	wp( 'option', 'update', 'users_can_register', '1' );
	const bad = a.errors.filter( ( e ) => ! /Transition was/.test( e ) );
	check( 'edit: no script errors', ! bad.length, bad.join( ' | ' ) );
}

async function main() {
	mkdirSync( SHOTS, { recursive: true } );
	mkdirSync( join( WPDIR, 'wp-content/mu-plugins' ), { recursive: true } );
	writeFileSync( MU, `<?php add_filter( 'pre_wp_mail', function( $r, $m ) { file_put_contents( '${ MAIL }', wp_json_encode( [ 'to' => $m['to'], 'text' => $m['message'] ] ) . "\\n", FILE_APPEND ); return true; }, 10, 2 );` );
	rmSync( MAIL, { force: true } );
	const before = wp( 'option', 'get', 'users_can_register' );
	wp( 'option', 'update', 'users_can_register', '1' );
	const logStart = existsSync( LOG ) ? statSync( LOG ).size : 0;
	const browser = 'server' === PART ? null : await chromium.launch( { executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );

	try {
		if ( [ 'all', 'server' ].includes( PART ) ) {
			await server();
		}
		if ( [ 'all', 'browser' ].includes( PART ) ) {
			await browserPart( browser );
		}
		if ( [ 'all', 'editor' ].includes( PART ) ) {
			await editorPart( browser );
		}
		const log = existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( logStart ).split( '\n' ).filter( ( l ) => /PHP (Fatal|Warning|Notice|Parse|Deprecated)/.test( l ) && ! /WordPress\.org|wp_(update|version)/.test( l ) ) : [];
		check( 'a clean PHP log', ! log.length, log.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser?.close();
		rmSync( MU, { force: true } );
		wp( 'option', 'update', 'users_can_register', before );
	}

	console.log( failures ? `\n${ failures } failed` : '\nall login-register checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

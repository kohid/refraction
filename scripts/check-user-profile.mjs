#!/usr/bin/env node
/**
 * User Profile widgets (0.204.0): a page of all seven, as a customer sees and uses it at desktop and phone width, what
 * the site refuses (another person's data, a changed field list, a staff field, a file that is no picture), what a
 * visitor who is not signed in gets, the team's screen in WordPress, the privacy tools, and Edit Mode.
 *
 * Usage: node scripts/check-user-profile.mjs --site /tmp/s --port 8777 [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-profile-site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8961' ) }`;
const SHOTS = arg( 'shots', '/tmp/user-profile-shots' );
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );
const MAIL = join( SITE, 'mail.log' );
const MU = join( WPDIR, 'wp-content/mu-plugins/rf-profile-check.php' );

let failures = 0;
const check = ( name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 500 ) }` }` );
};
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', '/tmp/rsite-dl/wpcli.phar', `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const php = ( code ) => wp( 'eval', code );

const w = ( id, name, settings = {} ) => ( { id, elType: 'widget', widgetType: `refraction-profile-${ name }`, settings, elements: [] } );
const box = ( id, elements ) => ( { id, elType: 'container', isInner: false, settings: { padding: { unit: 'px', top: '24', right: '24', bottom: '24', left: '24', isLinked: true } }, elements } );
const FIELDS = [
	{ _id: 'f1', field: 'first_name', label: '', required: 'yes' }, { _id: 'f2', field: 'last_name', label: '' }, { _id: 'f3', field: 'email', label: '' }, { _id: 'f4', field: 'phone', label: '' },
	{ _id: 'f5', field: 'custom', key: 'goal', label: 'Main goal', type: 'select', options: 'Get stronger\nMove better' },
	{ _id: 'f6', field: 'custom', key: 'plan', label: 'Membership', type: 'text', who: 'staff' },
	{ _id: 'f7', field: 'custom', key: 'contact_by', label: 'Contact me by', type: 'choices', options: 'Email\nPhone' },
	{ _id: 'f8', field: 'custom', key: 'offers', label: 'Offers', type: 'toggle' },
	{ _id: 'f9', field: 'custom', key: 'photo', label: 'Notes', type: 'textarea', wide: 'yes' },
	{ _id: 'f10', field: 'custom', key: '', label: 'Site', type: 'url' },
];
const STEPS = [ 'photo', 'first_name', 'phone', 'goal' ].map( ( field, i ) => ( { _id: `s${ i }`, field, label: '' } ) );
const PAGE = [
	box( 'ppp0001', [ w( 'ppp0011', 'menu' ) ] ),
	box( 'ppp0002', [ w( 'ppp0012', 'header', { layout: 'cover', show_btn: 'yes', ttl_title: '{greeting}, {first_name}' } ) ] ),
	box( 'ppp0003', [ w( 'ppp0013', 'completion', { steps: STEPS } ) ] ),
	box( 'ppp0004', [ w( 'ppp0014', 'details', { fields: FIELDS } ) ] ),
	box( 'ppp0005', [ w( 'ppp0015', 'activity' ) ] ),
	box( 'ppp0006', [ w( 'ppp0016', 'card', { plan: 'plan', show_photo: 'yes' } ) ] ),
	box( 'ppp0007', [ w( 'ppp0017', 'security' ) ] ),
];
const el = ( id ) => `.refraction-element-${ id }`;

async function main() {
	mkdirSync( SHOTS, { recursive: true } );
	mkdirSync( join( WPDIR, 'wp-content/mu-plugins' ), { recursive: true } );
	writeFileSync( MU, `<?php add_filter( 'pre_wp_mail', function( $r, $m ) { file_put_contents( '${ MAIL }', wp_json_encode( [ 'to' => $m['to'], 'text' => $m['message'] ] ) . "\\n", FILE_APPEND ); return true; }, 10, 2 );` );
	rmSync( MAIL, { force: true } );
	const mails = () => ( existsSync( MAIL ) ? readFileSync( MAIL, 'utf8' ).trim().split( '\n' ).filter( Boolean ).map( ( l ) => JSON.parse( l ) ) : [] );
	const logStart = existsSync( LOG ) ? statSync( LOG ).size : 0;

	// ---------- a customer, somebody else, and what each did
	const [ ana, ben ] = php( `
		require_once ABSPATH . 'wp-admin/includes/user.php';
		foreach ( [ 'rfana', 'rfben' ] as $l ) { $u = get_user_by( 'login', $l ); if ( $u ) { foreach ( get_posts( [ 'post_type' => [ 'refraction_booking', 'refraction_fb_record' ], 'post_status' => 'any', 'author' => $u->ID, 'numberposts' => -1 ] ) as $p ) { wp_delete_post( $p->ID, true ); } wp_delete_user( $u->ID ); } }
		foreach ( get_posts( [ 'post_type' => 'user_request', 'post_status' => 'any', 'numberposts' => -1 ] ) as $p ) { wp_delete_post( $p->ID, true ); }
		$a = wp_insert_user( [ 'user_login' => 'rfana', 'user_pass' => 'first pass 1', 'user_email' => 'ana@example.org', 'display_name' => 'rfana', 'role' => 'subscriber' ] );
		$b = wp_insert_user( [ 'user_login' => 'rfben', 'user_pass' => 'ben pass 12', 'user_email' => 'ben@example.org', 'display_name' => 'Ben Secret', 'role' => 'subscriber' ] );
		$c = new Refraction\\Modules\\FormBuilder\\Classes\\Collections();
		$c->save( [ 'label' => 'Haircut booking', 'slug' => 'rfprofile', 'statuses' => [ [ 'key' => 'pending', 'label' => 'Pending', 'color' => 'warning' ] ], 'default_status' => 'pending', 'fields' => [ [ 'type' => 'text', 'label' => 'Name', 'key' => 'who' ], [ 'type' => 'email', 'label' => 'Email', 'key' => 'mail' ] ] ], $c->get( 'rfprofile' ) ? 'rfprofile' : '' );
		$r = new Refraction\\Modules\\FormBuilder\\Classes\\Records();
		$event = wp_insert_post( [ 'post_type' => 'refraction_event', 'post_status' => 'publish', 'post_title' => 'Jazz evening' ] );
		foreach ( [ $a => 'Jazz evening', $b => '' ] as $u => $x ) {
			wp_set_current_user( $u );
			// Ben writes Ana's address in the form: it stays Ben's.
			$r->insert( $c->get( 'rfprofile' ), [ 'who' => 'x', 'mail' => 'ana@example.org' ], 'pending' );
		}
		$k = wp_insert_post( [ 'post_type' => 'refraction_booking', 'post_status' => 'private', 'post_title' => 'b', 'post_author' => $a ] );
		foreach ( [ 'event' => $event, 'status' => 'paid', 'tickets' => 2 ] as $key => $v ) { update_post_meta( $k, '_rfe_booking_' . $key, $v ); }
		echo $a . ',' . $b;` ).split( ',' );
	const make = ( title, elements ) => {
		const id = wp( 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' );
		wp( 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' );
		wp( 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' );
		wp( 'post', 'meta', 'update', id, '_wp_page_template', 'refraction_header_footer' );
		wp( 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) );
		return id;
	};
	const id = make( 'My account', PAGE );
	const URL = `${ BASE }/?page_id=${ id }`;
	const browser = await chromium.launch( { executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
	const errors = [];
	const open = async ( user, pass, size = { width: 1280, height: 900 }, more = {} ) => {
		const page = await ( await browser.newContext( { viewport: size, ...more } ) ).newPage();
		page.on( 'pageerror', ( e ) => errors.push( e.message ) );

		if ( user ) {
			await page.goto( `${ BASE }/wp-login.php` );
			await page.fill( '#user_login', user );
			await page.fill( '#user_pass', pass );
			await Promise.all( [ page.waitForURL( /wp-admin/, { waitUntil: 'commit' } ), page.click( '#wp-submit' ) ] );
		}

		return page;
	};
	const text = ( page, selector ) => page.locator( selector ).first().innerText();
	const said = async ( page, area, action ) => {
		const done = page.waitForResponse( /admin-ajax\.php/ );
		await action();
		await done;
		await page.waitForTimeout( 350 );
		return text( page, `${ el( area ) } .rf-pf-status:visible` ).catch( () => '' );
	};
	const wide = ( page ) => page.evaluate( () => document.documentElement.scrollWidth - document.documentElement.clientWidth );
	const admin = await open( 'admin', 'admin', { width: 1360, height: 900 } );

	try {
		// ---------- Edit Mode: saving from the editor is what tells the team's screen about the fields
		await admin.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction`, { waitUntil: 'domcontentloaded' } );
		await admin.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container && document.querySelector( '#refraction-preview-iframe' )?.contentDocument?.querySelector( '.refraction-element-ppp0017 .rf-pf' ), null, { timeout: 90000 } );
		await admin.waitForFunction( () => {
			const l = document.querySelector( '#refraction-loading' ); return ! l || ! l.offsetHeight;
		}, null, { timeout: 30000 } );
		await admin.waitForTimeout( 1500 );
		const inEditor = ( fn, a ) => admin.evaluate( ( [ f, x ] ) => new Function( 'doc', 'x', `return (${ f })( doc, x )` )( document.querySelector( '#refraction-preview-iframe' ).contentDocument, x ), [ fn.toString(), a ] ); // eslint-disable-line no-new-func
		const seen = await inEditor( ( doc ) => [ ...doc.querySelectorAll( '.rf-pf' ) ].map( ( r ) => `${ r.className }:${ Math.round( r.getBoundingClientRect().height ) }` ) );
		check( 'Edit Mode shows all seven widgets', 7 === seen.length && seen.every( ( s ) => Number( s.split( ':' ).pop() ) > 20 ), seen.join( ' | ' ) );
		check( 'the seven are in a User Profile group of the Elements panel', 7 === await admin.evaluate( () => Object.values( refraction.widgetsCache ).filter( ( x ) => ( x.categories || [] ).includes( 'refraction-user-profile' ) ).length ) );
		check( 'My Activity shows examples while the person building the page has none', await inEditor( ( doc ) => doc.querySelectorAll( '.rf-pf-act__row' ).length ) >= 3 );
		await admin.screenshot( { path: join( SHOTS, 'editor.png' ) } );
		const set = async ( widget, settings, wait = 1600 ) => {
			await admin.evaluate( ( [ a, s ] ) => window.$e.run( 'document/elements/settings', { container: refraction.getContainer( a ), settings: s } ), [ widget, settings ] );
			await admin.waitForTimeout( wait );
		};
		await set( 'ppp0014', { preview_form: 'yes', look: 'cards' } );
		check( 'Show the form in Edit Mode opens the form', await inEditor( ( doc ) => ! doc.querySelector( '.refraction-element-ppp0014 form' ).hidden && doc.querySelector( '.refraction-element-ppp0014 [data-rf-pf-view]' ).hidden ) );
		await set( 'ppp0011', { preview_open: 'yes' } );
		check( 'Open in Edit Mode opens the account menu', await inEditor( ( doc ) => ! doc.querySelector( '.refraction-element-ppp0011 .rf-pf-menu__list' ).hidden ) );
		await set( 'ppp0013', { look: 'ring' } );
		check( 'a progress look shows as soon as it is chosen', await inEditor( ( doc ) => !! doc.querySelector( '.refraction-element-ppp0013 .rf-pf-ring' ) ) );
		await set( 'ppp0015', { empty_preview: 'yes' } );
		check( 'My Activity can show its empty text', await inEditor( ( doc ) => !! doc.querySelector( '.refraction-element-ppp0015 .rf-pf-empty' ) ) );
		await set( 'ppp0012', { out_preview: 'yes' } );
		check( 'what a visitor who is not signed in gets can be shown', /Sign in/.test( await inEditor( ( doc ) => doc.querySelector( '.refraction-element-ppp0012' ).textContent ) ) );
		await set( 'ppp0016', { accent: '#7a1f3d' }, 400 );
		check( 'the accent color shows at once, with no loading', 'rgb(122, 31, 61)' === await inEditor( ( doc ) => doc.defaultView.getComputedStyle( doc.querySelector( '.refraction-element-ppp0016 .rf-pf-card' ) ).backgroundColor ) );
		await admin.screenshot( { path: join( SHOTS, 'editor-settings.png' ) } );
		await set( 'ppp0014', { preview_form: '', look: 'grid' }, 0 );
		await set( 'ppp0011', { preview_open: '' }, 0 );
		await set( 'ppp0013', { look: 'pieces' }, 0 );
		await set( 'ppp0015', { empty_preview: '' }, 0 );
		await set( 'ppp0012', { out_preview: '' } );

		// ---------- the lists for each kind of business
		const businesses = await admin.evaluate( () => Object.keys( window.refractionProfilePresets ) );
		check( 'there is a list for more than ten kinds of business', businesses.length > 10, businesses.join() );
		await admin.evaluate( () => {
			const container = refraction.getContainer( 'ppp0014' );
			window.$e.run( 'panel/editor/open', { model: container.model, view: container.view } );
			window.$e.run( 'document/elements/settings', { container, settings: { business: 'fitness' } } );
		} );
		await admin.waitForTimeout( 900 );
		await admin.screenshot( { path: join( SHOTS, 'editor-panel.png' ) } );
		await admin.locator( '.refraction-control-fill button' ).click();
		await admin.waitForTimeout( 2200 );
		const labels = () => inEditor( ( doc ) => [ ...doc.querySelectorAll( '.refraction-element-ppp0014 dt' ) ].map( ( d ) => d.textContent ).join( '|' ) );
		const filled = await labels();
		check( '"Use these fields" puts the gym\'s fields in the widget', /First name\|Last name\|Email\|Phone\|Membership\|Renews on\|Main goal\|Emergency contact/.test( filled ), filled );
		await admin.evaluate( () => window.$e.run( 'document/history/undo' ) );
		await admin.waitForTimeout( 2200 );
		check( 'one undo brings the old fields back', /Contact me by/.test( await labels() ), await labels() );
		await admin.evaluate( async () => {
			await window.$e.run( 'document/save/update', { force: true } );
		} );
		await admin.waitForTimeout( 800 );
		const rows = await admin.locator( '.refraction-repeater-row-item-title' ).allInnerTexts();
		check( 'the field rows are named in plain words', rows.length > 3 && rows.every( ( r ) => /^[A-Z]/.test( r.trim() ) ), rows.join() );
		check( 'after saving nothing is left unsaved', ! await admin.evaluate( () => refraction.documents.getCurrent().editor.isChanged ) );
		admin.on( 'dialog', ( d ) => d.accept().catch( () => {} ) );
		const known = JSON.parse( php( 'echo wp_json_encode( Refraction\\Modules\\UserProfile\\Classes\\Fields::known() );' ) );
		check( 'saving the page tells the site its own fields', 'Main goal' === known.goal?.label && true === known.plan?.staff && ! known.first_name, JSON.stringify( known ) );

		// ---------- the team's screen
		await admin.goto( `${ BASE }/wp-admin/user-edit.php?user_id=${ ana }` );
		await admin.fill( '#rf_profile-plan', 'Gold' );
		check( 'the team sees the fields on the person\'s screen in WordPress', await admin.locator( '#rf_profile-goal' ).isVisible() );
		await admin.locator( '#refraction-profile' ).scrollIntoViewIfNeeded();
		await admin.screenshot( { path: join( SHOTS, 'staff.png' ) } );
		await Promise.all( [ admin.waitForNavigation(), admin.click( '#submit' ) ] );
		check( 'and sets the one only they can change', 'Gold' === wp( 'user', 'meta', 'get', ana, '_rfp_plan' ) );

		// ---------- the customer
		const page = await open( 'rfana', 'first pass 1' );
		await page.goto( URL );
		await page.waitForTimeout( 1200 );
		check( 'the profile shows the person signed in', /Good (morning|afternoon|evening), rfana/.test( await text( page, el( 'ppp0012' ) ) ), await text( page, el( 'ppp0012' ) ) );
		check( 'without a photo, their initials', 'R' === await text( page, `${ el( 'ppp0012' ) } .rf-pf-photo__initials` ) );
		const act = await text( page, el( 'ppp0015' ) );
		check( 'My Activity lists their booking, tickets and status', /Haircut booking/.test( act ) && /Jazz evening/.test( act ) && /2 tickets/.test( act ) && /Paid/.test( act ) && /Pending/.test( act ), act );
		check( 'never what someone else sent with their email address', 1 === ( act.match( /Haircut booking/g ) || [] ).length, act );
		check( 'the card has their number, plan and barcode', /M-0*\d+/.test( await text( page, el( 'ppp0016' ) ) ) && /Gold/.test( await text( page, el( 'ppp0016' ) ) ) && await page.locator( '.rf-pf-card__code' ).isVisible() );
		check( 'the progress starts at 0 of 4', /0 of 4 done/.test( await text( page, el( 'ppp0013' ) ) ), await text( page, el( 'ppp0013' ) ) );
		check( 'nothing is wider than the page', 0 >= await wide( page ), await wide( page ) );
		await page.screenshot( { path: join( SHOTS, 'desktop.png' ), fullPage: true } );

		const clear = await page.evaluate( () => [ ...document.querySelectorAll( '.rf-pf-quiet .refraction-button' ) ].map( ( b ) => getComputedStyle( b ).backgroundColor ) );
		check( 'the second-place buttons are outlines', clear.length >= 4 && clear.every( ( c ) => 'rgba(0, 0, 0, 0)' === c ), clear.join() );

		// Edit, wrong, cancel, save.
		await page.click( `${ el( 'ppp0014' ) } [data-rf-pf-edit]` );
		await page.waitForTimeout( 400 );
		check( 'Edit opens the form with the first box ready to type in', await page.evaluate( () => 'values[first_name]' === document.activeElement.name ) );
		const form = `${ el( 'ppp0014' ) } form`;
		check( 'the staff field is only read there', 0 === await page.locator( `${ form } [name="values[plan]"]` ).count() && /Set by our team/.test( await text( page, form ) ) );
		await page.fill( `${ form } [name="values[phone]"]`, 'call me' );
		let status = await said( page, 'ppp0014', () => page.click( `${ form } [type="submit"]` ) );
		check( 'wrong answers are named, each at its box, and the first is ready to change', /Check 2 answers/.test( status ) && 2 === await page.locator( `${ form } .rf-pf-error:visible` ).count() && await page.evaluate( () => 'values[first_name]' === document.activeElement.name && 'true' === document.activeElement.getAttribute( 'aria-invalid' ) ), status );
		check( 'and nothing was saved', '' === php( `echo get_user_meta( ${ ana }, 'rfb_phone', true );` ) );
		await page.screenshot( { path: join( SHOTS, 'errors.png' ), fullPage: true } );
		await page.click( `${ form } [data-rf-pf-cancel]` );
		await page.waitForTimeout( 400 );
		check( 'Cancel goes back, with the old answers and the focus on Edit', '' === await page.inputValue( `${ form } [name="values[phone]"]` ) && ! await page.locator( form ).isVisible() && await page.evaluate( () => document.activeElement.hasAttribute( 'data-rf-pf-edit' ) ) );
		await page.keyboard.press( 'Enter' );
		await page.fill( `${ form } [name="values[first_name]"]`, 'Ana <b>' );
		await page.fill( `${ form } [name="values[last_name]"]`, "O'Neil" );
		await page.fill( `${ form } [name="values[phone]"]`, '+44 7700 900123' );
		await page.selectOption( `${ form } [name="values[goal]"]`, 'Move better' );
		await page.check( `${ form } [value="Phone"]` );
		await page.check( `${ form } [name="values[offers]"][type="checkbox"]` );
		await page.fill( `${ form } [name="values[photo]"]`, 'Line one\nLine "two" \\ <script>alert(1)</script>' );
		await page.fill( `${ form } [name="values[f_f10]"]`, 'example.org/me' );
		await page.fill( `${ form } [name="values[email]"]`, 'ana.new@example.org' );
		status = await said( page, 'ppp0014', () => page.click( `${ form } [type="submit"]` ) );
		check( 'saving says so and where the link for the new email went', /Saved\. Open the link we sent to ana\.new@example\.org/.test( status ), status );
		const view = await text( page, `${ el( 'ppp0014' ) } [data-rf-pf-view]` );
		check( 'the answers show without loading the page again', /O'Neil/.test( view ) && /Move better/.test( view ) && /Line one\nLine "two" \\/.test( view ) && /example\.org\/me/.test( view ) && /Offers\s+Yes/.test( view ), view );
		check( 'markup in an answer is not run', ! /alert/.test( view ) && ! /<b>/.test( php( `echo get_userdata( ${ ana } )->first_name;` ) ) );
		check( 'the greeting and the initials follow', /, Ana$/m.test( await text( page, `${ el( 'ppp0012' ) } .refraction-heading-title` ) ) && 'AO' === await page.locator( `${ el( 'ppp0012' ) } .rf-pf-photo__initials` ).textContent(), await text( page, el( 'ppp0012' ) ) );
		check( 'the card follows', /Ana O'Neil/.test( await text( page, el( 'ppp0016' ) ) ), await text( page, el( 'ppp0016' ) ) );
		await page.waitForTimeout( 700 );
		check( 'so does the progress', /3 of 4 done/.test( await text( page, el( 'ppp0013' ) ) ), await text( page, el( 'ppp0013' ) ) );
		check( 'a field named "photo" does not touch the real photo', '' === php( `echo get_user_meta( ${ ana }, '_rfpx_photo', true );` ) );

		// The email waits for its link.
		check( 'the email is unchanged until the link is opened', 'ana@example.org' === wp( 'user', 'get', ana, '--field=user_email' ) && 'ana.new@example.org' === [].concat( mails().at( -1 ).to )[ 0 ] );
		const link = mails().at( -1 ).text.match( /http\S+rf_profile_email=\S+/ )[ 0 ];
		await page.goto( link.replace( /(rf_profile_email=)\w+/, '$1wrong' ) );
		check( 'a wrong link changes nothing', 'ana@example.org' === wp( 'user', 'get', ana, '--field=user_email' ) );
		await page.goto( link );
		check( 'the right one does, and brings them back to the page', 'ana.new@example.org' === wp( 'user', 'get', ana, '--field=user_email' ) && ! /rf_profile_email/.test( page.url() ) && /page_id/.test( page.url() ), page.url() );

		// ---------- what the site refuses
		const post = ( p, op, values = {}, change = ( x ) => x ) => p.evaluate( async ( [ o, v ] ) => {
			const root = document.querySelector( '.refraction-element-ppp0014 .rf-pf' );
			const f = root.querySelector( 'form' );
			const body = new FormData();
			Object.entries( { action: 'refraction_profile', nonce: root.dataset.nonce, op: o, config: f.dataset.config, sig: f.dataset.sig, ...v } ).forEach( ( [ k, x ] ) => body.append( k, x ) );
			const r = await fetch( root.dataset.ajax, { method: 'POST', body, credentials: 'same-origin' } );
			return { status: r.status, text: await r.text() };
		}, [ op, change( values ) ] );
		const good = { 'values[first_name]': 'Ana', 'values[last_name]': "O'Neil", 'values[email]': 'ana.new@example.org', 'values[phone]': '+44 7700 900123', 'values[goal]': 'Move better' };
		await post( page, 'save', { ...good, 'values[plan]': 'Platinum', 'values[role]': 'administrator', 'values[wp_capabilities]': 'administrator' } );
		check( 'a staff field sent by hand stays as the team set it', 'Gold' === wp( 'user', 'meta', 'get', ana, '_rfp_plan' ) && 'subscriber' === wp( 'user', 'get', ana, '--field=roles' ) );
		const config = await page.getAttribute( form, 'data-config' );
		let r = await post( page, 'save', { ...good, config: config.replace( '"staff":true', '"staff":false' ), 'values[plan]': 'Platinum' } );
		check( 'a changed field list is refused', 403 === r.status && config !== config.replace( '"staff":true', '"staff":false' ) && 'Gold' === wp( 'user', 'meta', 'get', ana, '_rfp_plan' ), r.text );
		r = await post( page, 'save', { ...good, nonce: 'x' } );
		check( 'so is a request without the page\'s own key', 403 === r.status, r.text );
		r = await post( page, 'save', { ...good, 'values[goal]': 'World peace' } );
		check( 'and an answer that is not in the list', /Choose one of the list/.test( r.text ), r.text );
		r = await post( page, 'save', { ...good, 'values[email]': 'ben@example.org' } );
		check( 'and the email of another account', /Another account uses/.test( r.text ), r.text );
		const before = wp( 'user', 'get', ben, '--field=display_name' );
		await post( page, 'save', { ...good, user_id: ben, ID: ben } );
		check( 'another person\'s account can not be named', before === wp( 'user', 'get', ben, '--field=display_name' ) );

		// ---------- the photo
		await page.goto( URL );
		await page.waitForTimeout( 900 );
		const fake = join( SITE, 'fake.png' );
		writeFileSync( fake, '<?php echo "x";' );
		status = await said( page, 'ppp0012', () => page.setInputFiles( `${ el( 'ppp0012' ) } input[type="file"]`, fake ) );
		check( 'a file that is no picture is refused, whatever its name', /JPG, PNG or WebP/.test( status ) && '' === php( `echo get_user_meta( ${ ana }, '_rfpx_photo', true );` ), status );
		const real = join( SITE, 'real.jpg' );
		php( `$i = imagecreatetruecolor( 900, 1300 ); imagefill( $i, 0, 0, imagecolorallocate( $i, 190, 140, 110 ) ); imagefilledellipse( $i, 450, 480, 420, 520, imagecolorallocate( $i, 80, 50, 40 ) ); imagejpeg( $i, '${ real }' ); file_put_contents( '${ real }', '<?php echo "hidden"; ?>', FILE_APPEND );` );
		status = await said( page, 'ppp0012', () => page.setInputFiles( `${ el( 'ppp0012' ) } input[type="file"]`, real ) );
		await page.waitForTimeout( 900 );
		check( 'a picture is saved and shows at once, on the menu and the card too', /Photo saved/.test( status ) && 3 === await page.locator( '.rf-pf-photo img:visible' ).count(), status );
		const file = php( `echo wp_upload_dir()['basedir'] . '/refraction-profile/' . get_user_meta( ${ ana }, '_rfpx_photo', true );` );
		check( 'it is a square, written again without what was hidden in the file', '512x512' === php( `$s = getimagesize( '${ file }' ); echo $s[0] . 'x' . $s[1];` ) && ! readFileSync( file, 'latin1' ).includes( 'hidden' ) );
		check( 'WordPress shows it as their avatar', php( `echo get_avatar_url( ${ ana } );` ).includes( 'refraction-profile/' ) );
		check( 'every step is done and the widget stays until the next visit', /4 of 4 done/.test( await text( page, el( 'ppp0013' ) ) ) );
		await page.screenshot( { path: join( SHOTS, 'filled.png' ), fullPage: true } );
		await page.reload();
		check( 'then it is gone', ! await page.locator( `${ el( 'ppp0013' ) } .rf-pf-complete` ).isVisible() );
		await page.waitForTimeout( 900 );
		status = await said( page, 'ppp0012', () => page.click( '[data-rf-pf-unpick]' ) );
		check( 'removing the photo deletes its file and shows the initials', ! existsSync( file ) && 0 === await page.locator( '.rf-pf-photo img:visible' ).count(), status );

		// ---------- the menu, by keyboard and by pointer
		const menu = `${ el( 'ppp0011' ) } .rf-pf-menu__button`;
		await page.focus( menu );
		await page.keyboard.press( 'Enter' );
		await page.keyboard.press( 'ArrowDown' );
		check( 'the account menu opens and moves with the keyboard', 'My profile' === await page.evaluate( () => document.activeElement.innerText.trim() ) && 'true' === await page.getAttribute( menu, 'aria-expanded' ) );
		await page.waitForTimeout( 250 );
		await page.screenshot( { path: join( SHOTS, 'menu.png' ), clip: { x: 0, y: 0, width: 700, height: 400 } } );
		await page.keyboard.press( 'Escape' );
		check( 'Escape closes it and goes back to the button', 'false' === await page.getAttribute( menu, 'aria-expanded' ) && await page.evaluate( () => document.activeElement.classList.contains( 'rf-pf-menu__button' ) ) );
		await page.click( menu );
		await page.mouse.click( 900, 600 );
		check( 'so does a click elsewhere', 'false' === await page.getAttribute( menu, 'aria-expanded' ) );

		// ---------- security
		const other = await open( 'rfana', 'first pass 1' );
		const secure = `${ el( 'ppp0017' ) } .is-password`;
		await page.fill( `${ secure } [name="current"]`, 'nope' );
		await page.fill( `${ secure } [name="new"]`, `it's "long" enough` );
		status = await said( page, 'ppp0017', () => page.click( `${ secure } [type="submit"]` ) );
		check( 'a wrong current password is refused at its box', /not your current password/.test( await text( page, secure ) ), status );
		await page.click( `${ secure } .rf-pf-field[data-key="new"] .rf-pf-secret__show` );
		check( 'Show shows what is typed', 'text' === await page.getAttribute( `${ secure } [name="new"]`, 'type' ) );
		await page.fill( `${ secure } [name="current"]`, 'first pass 1' );
		status = await said( page, 'ppp0017', () => page.click( `${ secure } [type="submit"]` ) );
		check( 'the right one changes it', /Password changed/.test( status ), status );
		await other.goto( URL );
		check( 'and signs the other browser out', /Sign in to see your profile/.test( await other.locator( 'body' ).innerText() ) );
		status = await said( page, 'ppp0017', () => page.click( '[data-rf-pf-do="sessions"]' ) );
		check( 'this one stays signed in and goes on without loading again', /Signed out everywhere else/.test( status ), status );
		const again = await open( 'rfana', `it's "long" enough` );
		check( 'the new password signs in, quotes and all', /wp-admin/.test( again.url() ) );
		status = await said( page, 'ppp0017', () => page.click( '[data-rf-pf-do="data_export"]' ) );
		check( 'asking for the data is WordPress\'s own privacy request', /Open the link we sent to ana\.new@example\.org/.test( status ) && '1' === php( `echo count( get_posts( [ 'post_type' => 'user_request', 'post_status' => 'request-pending', 'numberposts' => 5 ] ) );` ), status );
		page.once( 'dialog', ( d ) => d.dismiss() );
		await page.click( '[data-rf-pf-do="data_erase"]' );
		await page.waitForTimeout( 500 );
		check( 'erasing asks first', '1' === php( `echo count( get_posts( [ 'post_type' => 'user_request', 'post_status' => 'request-pending', 'numberposts' => 5 ] ) );` ) );
		const exported = php( `echo wp_json_encode( Refraction\\Modules\\UserProfile\\Classes\\Privacy::export( 'ana.new@example.org' ) );` );
		check( 'the data export holds their answers in words', /Main goal/.test( exported ) && /Move better/.test( exported ) && /7700/.test( exported ), exported );

		// ---------- a phone
		const phone = await open( 'rfana', `it's "long" enough`, { width: 390, height: 844 }, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } );
		await phone.goto( URL );
		await phone.waitForTimeout( 1000 );
		check( 'a phone: nothing wider than the screen', 0 >= await wide( phone ), await wide( phone ) );
		await phone.screenshot( { path: join( SHOTS, 'phone.png' ), fullPage: true } );
		const tall = await phone.evaluate( () => [ ...document.querySelectorAll( '.rf-pf' ) ].filter( ( x ) => x.parentElement.offsetHeight > x.offsetHeight + 4 ).map( ( x ) => `${ x.className } ${ x.parentElement.offsetHeight } > ${ x.offsetHeight }` ) );
		check( 'no widget leaves an empty space under itself', ! tall.length, tall.join() );
		await phone.tap( menu );
		await phone.waitForTimeout( 300 );
		const drop = await phone.locator( `${ el( 'ppp0011' ) } .rf-pf-menu__list` ).boundingBox();
		check( 'the menu opens inside the screen', drop.x >= 0 && drop.x + drop.width <= 390, JSON.stringify( drop ) );
		await phone.tap( menu );
		await phone.tap( `${ el( 'ppp0014' ) } [data-rf-pf-edit]` );
		await phone.waitForTimeout( 400 );
		const boxes = await phone.evaluate( () => [ ...document.querySelectorAll( '.rf-pf-form:not([hidden]) .rf-pf-input' ) ].map( ( x ) => [ Math.round( x.getBoundingClientRect().x ), x.offsetHeight, parseFloat( getComputedStyle( x ).fontSize ) ] ) );
		check( 'the form is one column of boxes big enough to tap, without zooming in', 1 === new Set( boxes.map( ( b ) => b[ 0 ] ) ).size && boxes.every( ( b ) => b[ 1 ] >= 44 && b[ 2 ] >= 16 ), JSON.stringify( boxes ) );
		await phone.screenshot( { path: join( SHOTS, 'phone-form.png' ), fullPage: true } );

		// ---------- somebody else, and nobody
		const second = await open( 'rfben', 'ben pass 12' );
		await second.goto( URL );
		const theirs = await second.locator( 'body' ).innerText();
		check( 'the next person sees only their own', /Ben Secret/.test( theirs ) && ! /Ana|Gold|Jazz/.test( theirs ), theirs );
		const nobody = await open();
		await nobody.goto( URL );
		const none = await nobody.locator( 'body' ).innerText();
		check( 'a visitor who is not signed in gets a way to, and no one\'s details', /Sign in to see your profile/.test( none ) && ! /Ana|Ben|M-0/.test( none ) && 0 === await nobody.locator( '[data-nonce]' ).count(), none );
		check( 'the link brings them back here', ( await nobody.locator( '.rf-pf-out a' ).first().getAttribute( 'href' ) ).includes( encodeURIComponent( `page_id=${ id }` ) ) );
		check( 'the account menu shows a sign-in button', await nobody.locator( `${ el( 'ppp0011' ) } .refraction-button` ).isVisible() );
		await nobody.screenshot( { path: join( SHOTS, 'signed-out.png' ), fullPage: true } );
		r = await nobody.evaluate( async ( base ) => ( await fetch( `${ base }/wp-admin/admin-ajax.php`, { method: 'POST', body: new URLSearchParams( { action: 'refraction_profile', op: 'save' } ) } ) ).status, BASE );
		check( 'and can ask the site for nothing', 400 === r, r );

		check( 'no script error', ! errors.length, errors.join( ' | ' ) );
		const log = existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( logStart ) : '';
		check( 'the PHP log is clean', ! /Refraction|refraction/.test( log.replace( /\[.*?\] PHP Deprecated.*wp-content\/themes.*\n/g, '' ) ), log );
	} finally {
		await browser.close();
		rmSync( MU, { force: true } );
	}

	console.log( failures ? `${ failures } failed` : 'all passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	rmSync( MU, { force: true } );
	console.error( e );
	process.exit( 1 );
} );

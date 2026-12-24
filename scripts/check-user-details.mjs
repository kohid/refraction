#!/usr/bin/env node
/**
 * User Details widgets (0.204.0): one widget for each piece of a person's information. The same person on two pages of
 * different designs, every layout, changing one detail with its pencil and all of them with one Edit Profile button,
 * the photo and the cover, what is refused, a phone, a visitor who is not signed in, and Edit Mode.
 *
 * Usage: node scripts/check-user-details.mjs --site /tmp/s --port 8777 [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-profile-site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8961' ) }`;
const SHOTS = arg( 'shots', '/tmp/user-details-shots' );
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

let failures = 0;
const check = ( name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 500 ) }` }` );
};
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', '/tmp/rsite-dl/wpcli.phar', `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const php = ( code ) => wp( 'eval', code );

const NAMES = [ 'photo', 'cover', 'name', 'first-name', 'last-name', 'username', 'email', 'phone', 'address', 'city', 'state', 'zip', 'website', 'about', 'birthday', 'company', 'job-title', 'since', 'role', 'number', 'stat', 'field', 'edit', 'logout' ];
const LOOKS = [ 'plain', 'stack', 'under', 'line', 'icon', 'card', 'pill', 'tab', 'bar', 'frame' ];
const w = ( id, name, settings = {} ) => ( { id, elType: 'widget', widgetType: `refraction-user-${ name }`, settings, elements: [] } );
const px = ( n ) => ( { unit: 'px', size: n, sizes: [] } );
const pad = ( n ) => ( { unit: 'px', top: String( n ), right: String( n ), bottom: String( n ), left: String( n ), isLinked: true } );
const box = ( id, elements, settings = {} ) => ( { id, elType: 'container', isInner: false, settings: { padding: pad( 24 ), ...settings }, elements } );
const inner = ( id, elements, settings = {} ) => ( { ...box( id, elements, { padding: pad( 0 ), content_width: 'full', ...settings } ), isInner: true } );
const row = { flex_direction: 'row', flex_direction_mobile: 'column', flex_gap: { unit: 'px', size: 20, column: '20', row: '20', isLinked: true } };
const pct = ( n ) => ( { width: { unit: '%', size: n }, width_mobile: { unit: '%', size: 100 } } );

// One person, twice: a clean page with lines, and a colorful one with tiles.
const CLEAN = [
	box( 'uda0001', [ w( 'uda0010', 'cover', { cover_height: px( 180 ) } ) ] ),
	box( 'uda0002', [
		inner( 'uda0020', [ w( 'uda0021', 'photo', { shape: 'arch', photo_size: px( 150 ), ring: px( 4 ) } ) ], pct( 24 ) ),
		inner( 'uda0022', [ w( 'uda0023', 'name', { tag: 'h1', editing: 'never' } ), w( 'uda0024', 'job-title', { look: 'plain' } ), w( 'uda0025', 'since', { look: 'plain', before: 'Member since', show: 'month' } ), w( 'uda0026', 'edit' ) ], pct( 70 ) ),
	], row ),
	box( 'uda0003', [
		w( 'uda0031', 'first-name', { look: 'line', required: 'yes' } ), w( 'uda0032', 'last-name', { look: 'line' } ), w( 'uda0033', 'email', { look: 'line', copy: 'yes' } ), w( 'uda0034', 'phone', { look: 'line', link: 'act', editing: 'both' } ),
		w( 'uda0035', 'address', { look: 'line' } ), w( 'uda0036', 'field', { label: 'Main goal', type: 'select', options: 'Get stronger\nMove better', key: 'goal', look: 'line' } ),
		w( 'uda0037', 'field', { label: 'Plan', key: 'plan', who: 'staff', look: 'line' } ), w( 'uda0038', 'website', { look: 'line', empty: 'hide' } ), w( 'uda0039', 'about', { look: 'line' } ),
	] ),
	box( 'uda0004', [ w( 'uda0041', 'logout' ), w( 'uda0042', 'email', { look: 'pill' } ) ] ),
];
const BOLD = [
	box( 'udb0001', [ w( 'udb0011', 'photo', { shape: 'blob', change: 'under' } ), w( 'udb0012', 'name', { look: 'plain', tag: 'h1', show: 'greeting', align: 'center' } ), w( 'udb0013', 'role', { look: 'pill', tone: 'solid' } ) ], { flex_align_items: 'center' } ),
	box( 'udb0002', [ w( 'udb0021', 'stat', { look: 'card', tone: 'solid' } ), w( 'udb0022', 'number', { look: 'card', copy: 'yes' } ), w( 'udb0023', 'since', { look: 'card', show: 'length', tone: 'outline' } ) ].map( ( x, i ) => inner( `udb002${ i + 5 }`, [ x ], pct( 31 ) ) ), row ),
	box( 'udb0003', [ w( 'udb0031', 'email', { look: 'icon', tone: 'solid' } ), w( 'udb0032', 'phone', { look: 'tab', editing: 'pencil' } ), w( 'udb0033', 'city', { look: 'frame' } ), w( 'udb0034', 'birthday', { look: 'bar' } ), w( 'udb0035', 'company', { look: 'under' } ), w( 'udb0036', 'username', { look: 'stack' } ), w( 'udb0037', 'field', { use: 'goal', look: 'pill' } ) ] ),
];
const el = ( id ) => `.refraction-element-${ id }`;

async function main() {
	mkdirSync( SHOTS, { recursive: true } );
	const logStart = existsSync( LOG ) ? statSync( LOG ).size : 0;
	const [ cat, dan ] = php( `
		require_once ABSPATH . 'wp-admin/includes/user.php';
		foreach ( [ 'rfcat', 'rfdan' ] as $l ) { $u = get_user_by( 'login', $l ); if ( $u ) { wp_delete_user( $u->ID ); } }
		$a = wp_insert_user( [ 'user_login' => 'rfcat', 'user_pass' => 'cat pass 1', 'user_email' => 'cat@example.org', 'first_name' => 'Cat', 'last_name' => 'Moss', 'display_name' => 'Cat Moss', 'role' => 'subscriber' ] );
		$b = wp_insert_user( [ 'user_login' => 'rfdan', 'user_pass' => 'dan pass 1', 'user_email' => 'dan@example.org', 'display_name' => 'Dan Secret', 'role' => 'subscriber' ] );
		update_user_meta( $a, '_rfp_plan', 'Gold' ); update_user_meta( $a, '_rfp_job_title', 'Architect' ); update_user_meta( $a, 'rfb_city', 'Leeds' );
		echo $a . ',' . $b;` ).split( ',' );
	const make = ( title, elements ) => {
		const id = wp( 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' );
		Object.entries( { _refraction_edit_mode: 'builder', _refraction_template_type: 'wp-page', _wp_page_template: 'refraction_canvas', _refraction_data: JSON.stringify( elements ) } ).forEach( ( [ k, v ] ) => wp( 'post', 'meta', 'update', id, k, v ) );
		return id;
	};
	const clean = make( 'User details, clean', CLEAN );
	const bold = make( 'User details, bold', BOLD );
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
	const url = ( id ) => `${ BASE }/?page_id=${ id }`;
	const text = ( page, selector ) => page.locator( selector ).first().innerText();
	const sent = async ( page, action ) => {
		const done = page.waitForResponse( /admin-ajax\.php/ );
		await action();
		const answer = await ( await done ).json();
		await page.waitForTimeout( 450 );
		return answer;
	};
	const wide = ( page ) => page.evaluate( () => document.documentElement.scrollWidth - document.documentElement.clientWidth );
	const admin = await open( 'admin', 'admin', { width: 1360, height: 900 } );

	try {
		// ---------- Edit Mode
		await admin.goto( `${ BASE }/wp-admin/post.php?post=${ clean }&action=refraction`, { waitUntil: 'domcontentloaded' } );
		await admin.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container && document.querySelector( '#refraction-preview-iframe' )?.contentDocument?.querySelector( '.refraction-element-uda0041 .rf-pf' ), null, { timeout: 45000 } );
		await admin.waitForTimeout( 1500 );
		const inEditor = ( fn, a ) => admin.evaluate( ( [ f, x ] ) => new Function( 'doc', 'x', `return (${ f })( doc, x )` )( document.querySelector( '#refraction-preview-iframe' ).contentDocument, x ), [ fn.toString(), a ] ); // eslint-disable-line no-new-func
		const inPanel = await admin.evaluate( () => Object.values( refraction.widgetsCache ).filter( ( x ) => ( x.categories || [] ).includes( 'refraction-user-details' ) ).map( ( x ) => x.widget_type.replace( 'refraction-user-', '' ) ) );
		check( 'a widget for each piece of information, in a User Details group', NAMES.length === inPanel.length && NAMES.every( ( n ) => inPanel.includes( n ) ), inPanel.join() );
		check( 'Edit Mode shows an example for a detail the person building the page has not filled in', /\d{4}/.test( await inEditor( ( doc ) => doc.querySelector( '.refraction-element-uda0034 .rf-uf__value' ).innerText ) ) );
		const set = async ( id, settings, wait = 1300 ) => {
			await admin.evaluate( ( [ a, s ] ) => window.$e.run( 'document/elements/settings', { container: refraction.getContainer( a ), settings: s } ), [ id, settings ] );
			await admin.waitForTimeout( wait );
		};
		const shapes = new Set();

		for ( const look of LOOKS ) {
			await set( 'uda0033', { look }, 0 );
			await admin.waitForFunction( ( l ) => document.querySelector( '#refraction-preview-iframe' ).contentDocument.querySelector( `.refraction-element-uda0033 .rf-uf.is-${ l }` ), look, { timeout: 8000 } ).catch( () => {} );
			shapes.add( await inEditor( ( doc ) => {
				const u = doc.querySelector( '.refraction-element-uda0033 .rf-uf' );
				const s = doc.defaultView.getComputedStyle( u );
				const at = ( q ) => {
					const e = u.querySelector( q );
					const r = e?.getBoundingClientRect();
					const o = u.getBoundingClientRect();
					return r && r.width ? `${ Math.round( r.x - o.x ) },${ Math.round( r.y - o.y ) }` : '-';
				};
				return [ at( '.rf-uf__icon' ), at( '.rf-uf__label' ), at( '.rf-uf__value' ), s.backgroundColor, s.borderTopWidth, s.borderInlineStartWidth ].join( ' ' );
			} ) );
		}

		check( 'ten layouts, each of its own, shown as soon as it is chosen', 10 === shapes.size, [ ...shapes ].join( ' | ' ) );
		await set( 'uda0033', { look: 'icon', tone: 'solid' } );
		const solid = await inEditor( ( doc ) => doc.defaultView.getComputedStyle( doc.querySelector( '.refraction-element-uda0033 .rf-uf__icon' ) ).backgroundColor );
		await set( 'uda0033', { tone: 'soft' } );
		check( 'the color style too', solid !== await inEditor( ( doc ) => doc.defaultView.getComputedStyle( doc.querySelector( '.refraction-element-uda0033 .rf-uf__icon' ) ).backgroundColor ), solid );
		await set( 'uda0033', { preview_form: 'yes' } );
		check( 'the box to type in can be shown to style it', await inEditor( ( doc ) => !! doc.querySelector( '.refraction-element-uda0033 .rf-pf-input' ).offsetHeight ) );
		await set( 'uda0026', { preview_form: 'yes' } );
		check( 'so can Save and Cancel', await inEditor( ( doc ) => 2 === [ ...doc.querySelectorAll( '.refraction-element-uda0026 .rf-uf-do__bar .refraction-button' ) ].filter( ( b ) => b.offsetHeight ).length ) );
		await set( 'uda0021', { shape: 'hexagon' } );
		check( 'a photo shape shows at once', /polygon/.test( await inEditor( ( doc ) => doc.defaultView.getComputedStyle( doc.querySelector( '.refraction-element-uda0021 .rf-up__frame' ) ).clipPath ) ) );
		await admin.screenshot( { path: join( SHOTS, 'editor.png' ) } );
		await set( 'uda0033', { look: 'line', preview_form: '' }, 0 );
		await set( 'uda0026', { preview_form: '' }, 0 );
		await set( 'uda0021', { shape: 'arch' } );
		await admin.evaluate( () => {
			const container = refraction.getContainer( 'uda0033' );
			window.$e.run( 'panel/editor/open', { model: container.model, view: container.view } );
			window.$e.route( 'panel/editor/style', { model: container.model, view: container.view } );
		} );
		await admin.waitForTimeout( 900 );
		await admin.screenshot( { path: join( SHOTS, 'editor-panel.png' ) } );
		await admin.evaluate( () => window.$e.run( 'document/save/update', { force: true } ) );
		const known = JSON.parse( php( 'echo wp_json_encode( Refraction\\Modules\\UserProfile\\Classes\\Fields::known() );' ) );
		check( 'saving tells the site the fields its widgets add', 'Main goal' === known.goal?.label && true === known.plan?.staff && 'Job title' === known.job_title?.label, JSON.stringify( known ) );

		// ---------- the person, on the first design
		const page = await open( 'rfcat', 'cat pass 1' );
		await page.goto( url( clean ) );
		await page.waitForTimeout( 900 );
		check( 'the details are the person\'s own', /Cat Moss/.test( await text( page, el( 'uda0023' ) ) ) && /Architect/.test( await text( page, el( 'uda0024' ) ) ) && /cat@example\.org/.test( await text( page, el( 'uda0033' ) ) ) && /Gold/.test( await text( page, el( 'uda0037' ) ) ) && /Leeds/.test( await text( page, el( 'uda0035' ) ) ), await text( page, 'body' ) );
		check( 'the cover\'s button has a color of its own behind its words', 'rgb(38, 41, 46)' === await page.evaluate( () => getComputedStyle( document.querySelector( '.rf-uc__button' ) ).backgroundColor ) );
		check( 'the name is a heading of the chosen level', 1 === await page.locator( 'h1' ).count() );
		check( 'a detail set to hide when empty leaves nothing', ! await page.locator( `${ el( 'uda0038' ) } .rf-uf` ).isVisible() );
		check( 'nothing is wider than the page', 0 >= await wide( page ), await wide( page ) );
		await page.screenshot( { path: join( SHOTS, 'clean.png' ), fullPage: true } );

		// One detail with its pencil.
		const phoneBox = `${ el( 'uda0034' ) } .rf-pf-input`;
		await page.click( `${ el( 'uda0034' ) } [data-rf-pf-edit]` );
		await page.waitForTimeout( 350 );
		check( 'a pencil opens its own box, ready to type in, and no other', await page.evaluate( () => document.querySelector( '[name="values[phone]"]' ).matches( ':focus' ) ) && 1 === await page.locator( '.rf-pf-form:visible' ).count() );
		await page.fill( phoneBox, 'nope' );
		await page.keyboard.press( 'Escape' );
		check( 'Escape goes back without a change', ! await page.locator( phoneBox ).isVisible() && '' === await page.inputValue( phoneBox ) );
		await page.click( `${ el( 'uda0034' ) } [data-rf-pf-edit]` );
		await page.fill( phoneBox, 'nope' );
		await sent( page, () => page.keyboard.press( 'Enter' ) );
		check( 'a wrong answer is named at its box', /phone number/.test( await text( page, `${ el( 'uda0034' ) } .rf-pf-error` ) ) );
		await page.fill( phoneBox, '+44 113 496 0000' );
		await sent( page, () => page.click( `${ el( 'uda0034' ) } [type="submit"]` ) );
		check( 'a right one is saved and shown, as a link to call', '+44 113 496 0000' === php( `echo get_user_meta( ${ cat }, 'rfb_phone', true );` ) && 'tel:+441134960000' === await page.getAttribute( `${ el( 'uda0034' ) } .rf-uf__value a`, 'href' ) );

		// All of them with one button.
		await page.click( `${ el( 'uda0026' ) } [data-rf-pf-edit-all]` );
		await page.waitForTimeout( 450 );
		const opened = await page.locator( '.rf-pf-form:visible' ).count();
		check( 'Edit profile opens every detail that can be changed', 9 === opened, opened );
		check( 'the team\'s field stays closed', 0 === await page.locator( `${ el( 'uda0037' ) } form` ).count() );
		check( 'a field two widgets have is asked once', 1 === await page.locator( '[name="values[email]"]:visible' ).count() );
		const bar = await page.locator( `${ el( 'uda0026' ) } .rf-uf-do__bar` ).boundingBox();
		check( 'Save stays in view', bar && bar.y > 0 && bar.y + bar.height <= 900, JSON.stringify( bar ) );
		await page.screenshot( { path: join( SHOTS, 'editing.png' ) } );
		const visible = ( name ) => `[name="values[${ name }]"]:visible`;
		await page.fill( visible( 'last_name' ), 'Moss-Reed' );
		await page.fill( visible( 'first_name' ), '' );
		await page.fill( visible( 'zip_code' ), 'LS1 4AP' );
		await sent( page, () => page.click( `${ el( 'uda0026' ) } [data-rf-pf-save-all]` ) );
		check( 'one wrong answer: named, in focus, and nothing is saved', await page.evaluate( () => document.querySelector( '[name="values[first_name]"]' ).matches( ':focus' ) ) && '' === php( `echo get_user_meta( ${ cat }, 'rfb_zip_code', true );` ) && 'Moss' === php( `echo get_userdata( ${ cat } )->last_name;` ) );
		await page.fill( visible( 'first_name' ), 'Catherine' );
		await page.fill( visible( 'website' ), 'example.org/cat' );
		await page.fill( visible( 'bio' ), 'I draw <b>houses</b>.' );
		await page.selectOption( visible( 'goal' ), 'Move better' );
		await sent( page, () => page.click( `${ el( 'uda0026' ) } [data-rf-pf-save-all]` ) );
		check( 'then all are saved together', 'Catherine|Moss-Reed|LS1 4AP|Move better|Architect' === php( `$u = get_userdata( ${ cat } ); echo implode( '|', [ $u->first_name, $u->last_name, get_user_meta( $u->ID, 'rfb_zip_code', true ), get_user_meta( $u->ID, '_rfp_goal', true ), get_user_meta( $u->ID, '_rfp_job_title', true ) ] );` ) );
		check( 'the boxes close and every widget shows the new answers', 0 === await page.locator( '.rf-pf-form:visible' ).count() && /Catherine Moss-Reed/.test( await text( page, el( 'uda0023' ) ) ) && /Leeds/.test( await text( page, el( 'uda0035' ) ) ) && /LS1 4AP/.test( await text( page, el( 'uda0035' ) ) ) );
		check( 'the hidden one appears now that it has an answer', /example\.org\/cat/.test( await text( page, el( 'uda0038' ) ) ) );
		check( 'markup in an answer is not run', 0 === await page.locator( `${ el( 'uda0039' ) } .rf-uf__value b` ).count() );
		await page.click( `${ el( 'uda0026' ) } [data-rf-pf-edit-all]` );
		await page.fill( visible( 'last_name' ), 'X' );
		await page.click( `${ el( 'uda0026' ) } [data-rf-pf-cancel-all]` );
		await page.waitForTimeout( 350 );
		check( 'Cancel closes all of them and keeps the old answers', 0 === await page.locator( '.rf-pf-form:visible' ).count() && 'Moss-Reed' === await page.inputValue( `${ el( 'uda0032' ) } input` ) );
		await page.context().grantPermissions( [ 'clipboard-read', 'clipboard-write' ] );
		await page.click( `${ el( 'uda0033' ) } [data-rf-pf-copy]` );
		check( 'Copy copies the answer', 'cat@example.org' === await page.evaluate( () => navigator.clipboard.readText() ) );

		// ---------- what is refused
		const forged = await page.evaluate( async () => {
			const root = document.querySelector( '.refraction-element-uda0032 .rf-pf' );
			const f = root.querySelector( 'form' );
			const say = async ( more ) => {
				const body = new FormData();
				Object.entries( { action: 'refraction_profile', nonce: root.dataset.nonce, op: 'save', ...more } ).forEach( ( [ k, x ] ) => body.append( k, x ) );
				const r = await fetch( root.dataset.ajax, { method: 'POST', body, credentials: 'same-origin' } );
				return `${ r.status } ${ await r.text() }`;
			};
			return [
				await say( { 'forms[0][config]': f.dataset.config.replace( 'last_name', 'plan' ), 'forms[0][sig]': f.dataset.sig, 'values[plan]': 'Platinum' } ),
				await say( { 'forms[0][config]': f.dataset.config, 'forms[0][sig]': f.dataset.sig, 'values[last_name]': 'Moss-Reed', 'values[plan]': 'Platinum', 'views[0][config]': '{"kind":"field"}', 'views[0][sig]': 'x' } ),
			];
		} );
		check( 'a changed field list is refused, and so is a changed view', /^403/.test( forged[ 0 ] ) && /^200/.test( forged[ 1 ] ) && /"views":(\[\]|\{\})/.test( forged[ 1 ] ), forged.join( ' || ' ) );
		check( 'the team\'s field stays as it was', 'Gold' === wp( 'user', 'meta', 'get', cat, '_rfp_plan' ) );

		// ---------- photo and cover
		const real = join( SITE, 'wide.jpg' );
		php( `$i = imagecreatetruecolor( 1800, 1000 ); for ( $x = 0; $x < 1800; $x += 60 ) { imagefilledrectangle( $i, $x, 0, $x + 60, 1000, imagecolorallocate( $i, 40 + $x / 12, 110, 120 ) ); } imagejpeg( $i, '${ real }' );` );
		await sent( page, () => page.setInputFiles( `${ el( 'uda0010' ) } input[type="file"]`, real ) );
		check( 'a cover picture is saved and shown', await page.locator( `${ el( 'uda0010' ) } img` ).isVisible() && '1600x' === php( `$s = getimagesize( Refraction\\Modules\\UserProfile\\Classes\\Photo::path( ${ cat }, 'cover' ) ); echo $s[0] . 'x';` ) );
		check( 'it is not taken for the photo', '' === php( `echo get_user_meta( ${ cat }, '_rfpx_photo', true );` ) && ! await page.locator( `${ el( 'uda0021' ) } img` ).isVisible() );
		await sent( page, () => page.setInputFiles( `${ el( 'uda0021' ) } input[type="file"]`, real ) );
		check( 'the photo too, in its shape', await page.locator( `${ el( 'uda0021' ) } img` ).isVisible() );
		await page.screenshot( { path: join( SHOTS, 'clean-filled.png' ), fullPage: true } );

		// ---------- the second design
		await page.goto( url( bold ) );
		await page.waitForTimeout( 900 );
		check( 'another page shows the same person in another design', /Good (morning|afternoon|evening), Catherine/.test( await text( page, el( 'udb0012' ) ) ) && /Subscriber/.test( await text( page, el( 'udb0013' ) ) ) && /M-0*\d+/.test( await text( page, el( 'udb0022' ) ) ) && /Move better/.test( await text( page, el( 'udb0037' ) ) ), await text( page, 'body' ) );
		check( 'a count is a number', /^\d+$/m.test( await text( page, el( 'udb0021' ) ) ), await text( page, el( 'udb0021' ) ) );
		await page.screenshot( { path: join( SHOTS, 'bold.png' ), fullPage: true } );
		const middle = await page.evaluate( () => [ '.rf-up__frame', '.rf-up__links' ].map( ( q ) => document.querySelector( q ).getBoundingClientRect() ).map( ( r ) => r.x + ( r.width / 2 ) ) );
		check( 'the photo is over the middle of the words under it', 1 > Math.abs( middle[ 0 ] - middle[ 1 ] ), middle.join() );
		const contrast = await page.evaluate( () => {
			const pen = Object.assign( document.createElement( 'canvas' ), { width: 1, height: 1 } ).getContext( '2d' );
			const lum = ( c ) => {
				pen.fillStyle = c;
				pen.fillRect( 0, 0, 1, 1 );
				const [ r, g, b ] = [ ...pen.getImageData( 0, 0, 1, 1 ).data ].slice( 0, 3 ).map( ( v ) => v / 255 ).map( ( v ) => ( v <= 0.03928 ? v / 12.92 : ( ( v + 0.055 ) / 1.055 ) ** 2.4 ) );
				return ( 0.2126 * r ) + ( 0.7152 * g ) + ( 0.0722 * b );
			};
			const u = document.querySelector( '.refraction-element-udb0021 .rf-uf' );
			const [ a, b ] = [ lum( getComputedStyle( u ).backgroundColor ), lum( getComputedStyle( u.querySelector( '.rf-uf__label' ) ).color ) ].sort( ( x, y ) => y - x );
			return ( a + 0.05 ) / ( b + 0.05 );
		} );
		check( 'words on the solid color can be read', contrast >= 4.5, contrast );

		// ---------- a phone
		const phone = await open( 'rfcat', 'cat pass 1', { width: 390, height: 844 }, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } );

		for ( const [ name, id ] of [ [ 'bold', bold ], [ 'clean', clean ] ] ) {
			await phone.goto( url( id ) );
			await phone.waitForTimeout( 700 );
			check( `a phone, ${ name }: nothing wider than the screen`, 0 >= await wide( phone ), await wide( phone ) );
			const tall = await phone.evaluate( () => [ ...document.querySelectorAll( '.rf-uf' ) ].filter( ( u ) => u.closest( '.refraction-widget' ).offsetHeight > u.closest( '.rf-pf' ).offsetHeight + 1 ).map( ( u ) => u.className ) );
			check( `a phone, ${ name }: no empty space under a detail`, ! tall.length, tall.join() );
			await phone.screenshot( { path: join( SHOTS, `phone-${ name }.png` ), fullPage: true } );
		}

		const lines = await phone.evaluate( () => document.querySelector( '.refraction-element-uda0033 .rf-uf__answer' ).getClientRects().length );
		check( 'an email address beside its label stays on one line', 1 === lines, lines );
		const small = await phone.evaluate( () => [ ...document.querySelectorAll( '.rf-pf button' ) ].filter( ( b ) => b.offsetHeight && ( b.offsetHeight < 32 || b.offsetWidth < 32 ) ).map( ( b ) => b.className ) );
		check( 'everything pressed is big enough for a finger', ! small.length, small.join() );
		await phone.tap( `${ el( 'uda0026' ) } [data-rf-pf-edit-all]` );
		await phone.waitForTimeout( 450 );
		await phone.screenshot( { path: join( SHOTS, 'phone-editing.png' ) } );
		const held = await phone.locator( `${ el( 'uda0026' ) } .rf-uf-do__bar` ).boundingBox();
		check( 'Save is in view on a phone', held && held.x >= 0 && held.x + held.width <= 390 && held.y + held.height <= 844, JSON.stringify( held ) );

		// ---------- somebody else, and nobody
		const other = await open( 'rfdan', 'dan pass 1' );
		await other.goto( url( clean ) );
		check( 'the next person sees only their own', /Dan Secret/.test( await text( other, 'body' ) ) && ! /Cat|Moss|Gold|Leeds/.test( await text( other, 'body' ) ), await text( other, 'body' ) );
		const nobody = await open();
		await nobody.goto( url( clean ) );
		check( 'a visitor who is not signed in gets no one\'s details', '' === ( await text( nobody, 'body' ) ).trim() && 0 === await nobody.locator( '[data-nonce]' ).count(), await text( nobody, 'body' ) );
		await page.goto( url( clean ) );
		await Promise.all( [ page.waitForNavigation(), page.click( `${ el( 'uda0041' ) } a` ) ] );
		await page.goto( url( clean ) );
		check( 'Log out logs out', 0 === await page.locator( '[data-nonce]' ).count() );
		php( `Refraction\\Modules\\UserProfile\\Classes\\Privacy::erase( 'cat@example.org' );` );
		check( 'erasing a person\'s data takes the cover too', '' === php( `echo get_user_meta( ${ cat }, '_rfpx_cover', true );` ) );
		check( 'and leaves the next person alone', 'Dan Secret' === wp( 'user', 'get', dan, '--field=display_name' ) );

		check( 'no script error', ! errors.length, errors.join( ' | ' ) );
		const log = existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( logStart ) : '';
		check( 'the PHP log is clean', ! /refraction/i.test( log.replace( /\[.*?\] PHP Deprecated.*wp-content\/themes.*\n/g, '' ) ), log );
	} finally {
		await browser.close();
	}

	console.log( failures ? `${ failures } failed` : 'all passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

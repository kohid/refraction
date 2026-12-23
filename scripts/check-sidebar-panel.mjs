#!/usr/bin/env node
/**
 * Sidebar Panel (0.169.0, SQLite test site, Chromium): the Popup placement, Show and hide, Header / Footer.
 *
 * On the site, signed in (a Bookings collection with 6 records):
 * - Popup: hidden at first; a click on a ".open-it" button (Triggers > On click) opens it in the middle of the screen
 *   over the overlay, the page does not scroll (Behavior), focus moves into it; the close button, Escape and a click on
 *   the overlay close it. Header and Footer containers sit above and below the body, and only the body scrolls.
 *   Triggers > On page load opens it by itself. A Records Table row opens it ("Open when a record is chosen").
 * - Docked, "Can be hidden and shown", hidden at first, with the button: the page is not moved; a Records Table row
 *   shows it (and moves the page); the close button hides it and the button brings it back.
 * - Phone (390 px): the popup fits the screen, nothing wider than the screen, tap opens and closes.
 * In Edit Mode (a Dashboard template): a new panel holds body, header and footer containers; Placement: Popup shows
 * the popup at once; "Show it as a popup in Edit Mode" off draws it in its place; the Header switch shows the header
 * slot at once; an older panel with only a body container gets its header and footer containers when switched on.
 *
 * Usage: node scripts/check-sidebar-panel.mjs [--site /tmp/rf-rec-site] [--port 8982] [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-rec-site' );
const PORT = arg( 'port', '8982' );
const SHOTS = arg( 'shots', '/tmp/sidebar-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 700 ) }` }` );
};
const wp = ( args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8' } );
const php = ( code ) => wp( [ 'eval', code ] ).trim();
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

let uid = 0;
const id = () => 'sp' + ( ++uid ).toString( 16 ).padStart( 5, '0' );

function page( title, elements ) {
	const pid = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] ).trim();
	wp( [ 'post', 'meta', 'update', pid, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', pid, '--page_template=refraction_canvas' ] );
	return { id: pid, url: `${ BASE }/?page_id=${ pid }` };
}

function seed() {
	php( `
		$c = new Refraction\\Modules\\FormBuilder\\Classes\\Collections();
		if ( ! $c->get( 'sbpbookings' ) ) {
			$c->save( [
				'label' => 'Sidebar bookings', 'slug' => 'sbpbookings',
				'statuses' => [ [ 'key' => 'pending', 'label' => 'Pending', 'color' => 'warning' ] ],
				'default_status' => 'pending',
				'fields' => [ [ 'type' => 'text', 'label' => 'Customer', 'key' => 'customer' ] ],
			] );
			$d = $c->get( 'sbpbookings' );
			$r = new Refraction\\Modules\\FormBuilder\\Classes\\Records();
			foreach ( [ 'Aileen', 'Jamie', 'Morag', 'Calum', 'Isla', 'Ewan' ] as $i => $n ) {
				$r->insert( $d, [ 'customer' => $n ], 'pending' );
			}
		}
	` );
}

const text = ( html ) => ( { id: id(), elType: 'widget', widgetType: 'text-editor', settings: { editor: html }, elements: [] } );
const box = ( title, inner ) => ( { id: id(), elType: 'container', isInner: true, settings: { _title: title, content_width: 'full' }, elements: inner } );
const LONG = Array.from( { length: 40 }, ( _, i ) => `<p>Menu line ${ i + 1 }</p>` ).join( '' );

const panel = ( settings, parts = true ) => ( {
	id: id(), elType: 'widget', widgetType: 'refraction-sidebar-panel',
	settings: { panel_label: 'Booking panel', toggle_text: 'Panel', use_header: parts ? 'yes' : '', use_footer: parts ? 'yes' : '', ...settings },
	elements: [
		box( 'Sidebar content', [ text( `<div class="sbp-body-mark">${ LONG }</div>` ) ] ),
		box( 'Header', [ text( '<p class="sbp-head-mark">Panel header</p>' ) ] ),
		box( 'Footer', [ text( '<p class="sbp-foot-mark">Panel footer</p>' ) ] ),
	],
} );

const table = () => ( {
	id: id(), elType: 'widget', widgetType: 'refraction-records-table',
	settings: { collection: 'sbpbookings', access: 'admins', per_page: 10, columns: [ { _id: 'c1', col_label: 'Customer', col_type: 'text', col_field: 'customer' } ] },
	elements: [],
} );

const wrap = ( ...elements ) => [ { id: id(), elType: 'container', settings: { content_width: 'full' }, elements: [
	text( '<p><button type="button" class="open-it">Open the panel</button></p>' + Array.from( { length: 30 }, ( _, i ) => `<p>Page text ${ i }</p>` ).join( '' ) ),
	...elements,
] } ];

const state = ( p ) => p.evaluate( () => {
	const root = document.querySelector( '.rf-sbp' );
	const panelEl = root.querySelector( '.rf-sbp__panel' );
	const r = panelEl.getBoundingClientRect();
	const rect = ( sel ) => {
		const el = root.querySelector( sel );
		if ( ! el || 'none' === getComputedStyle( el ).display ) {
			return null;
		}
		const b = el.getBoundingClientRect();
		return { top: Math.round( b.top ), bottom: Math.round( b.bottom ), height: Math.round( b.height ) };
	};
	const bodySlot = root.querySelector( '.rf-sbp__body' );
	const overlay = root.querySelector( '.rf-sbp__overlay' );
	const toggle = root.querySelector( '.rf-sbp__toggle' );
	const close = root.querySelector( '.rf-sbp__close' );
	return {
		shown: 'none' !== getComputedStyle( panelEl ).display && r.width > 0 && ( ! root.querySelector( '.rf-sbp__layer' ) || 'none' !== getComputedStyle( root.querySelector( '.rf-sbp__layer' ) ).display ),
		classes: root.className,
		left: Math.round( r.left ), right: Math.round( window.innerWidth - r.right ), top: Math.round( r.top ), bottom: Math.round( window.innerHeight - r.bottom ),
		width: Math.round( r.width ), height: Math.round( r.height ), vw: window.innerWidth, vh: window.innerHeight,
		overlay: ! overlay.hidden && 'none' !== getComputedStyle( overlay ).display,
		toggle: 'none' !== getComputedStyle( toggle ).display,
		close: 'none' !== getComputedStyle( close ).display,
		lock: document.documentElement.classList.contains( 'rf-sbp-lock' ),
		padLeft: getComputedStyle( document.body ).paddingLeft,
		head: rect( '.rf-sbp__head' ), body: rect( '.rf-sbp__body' ), foot: rect( '.rf-sbp__foot' ),
		bodyScrolls: bodySlot.scrollHeight > bodySlot.clientHeight + 5 && 'auto' === getComputedStyle( bodySlot ).overflowY,
		panelScroll: panelEl.scrollHeight - panelEl.clientHeight,
		focusInside: panelEl.contains( panelEl.ownerDocument.activeElement ),
		overflow: document.documentElement.scrollWidth - window.innerWidth,
		closeColor: getComputedStyle( close ).color, panelColor: getComputedStyle( panelEl ).color,
	};
} );

async function login( ctx ) {
	const p = await ctx.newPage();
	await p.goto( `${ BASE }/wp-login.php` );
	await p.fill( '#user_login', 'admin' );
	await p.fill( '#user_pass', 'admin' );
	await Promise.all( [ p.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), p.click( '#wp-submit' ) ] );
	return p;
}

async function main() {
	mkdirSync( SHOTS, { recursive: true } );
	seed();

	const modal = page( 'Sidebar popup', wrap( panel( { look: 'modal', width: { unit: 'px', size: 420 }, rp_height_mode: 'custom', rp_height: { unit: 'vh', size: 60 }, rp_trigger_click: 'yes', rp_click_selector: '.open-it', rp_anim_in: 'zoom', rp_anim_out: 'fade', rp_close_color: '#e01e5a', rp_close_bg: '#ffe600' } ) ) );
	// A global color for the close icon (0.172.0).
	const onLoad = page( 'Sidebar popup on load', wrap( panel( { look: 'modal', rp_trigger_load: 'yes', rp_load_delay: 0, __globals__: { rp_close_color: 'globals/colors?id=primary' } }, false ) ) );
	const onRecord = page( 'Sidebar popup on record', wrap( table(), panel( { look: 'modal', open_on_record: 'yes' }, false ) ) );
	const docked = page( 'Sidebar docked hideable', wrap( table(), panel( { look: 'docked', push: 'yes', hideable: 'yes', start_hidden: 'yes', open_on_record: 'yes', show_toggle: 'yes' } ) ) );

	const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
	const errors = [];
	try {
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 800 } } );
		const p = await login( ctx );
		p.on( 'pageerror', ( e ) => errors.push( e.message ) );

		// ------------------------------------------------------------ popup
		await p.goto( modal.url );
		await sleep( 800 );
		let s = await state( p );
		check( 'popup', 'hidden until it is opened', ! s.shown && ! s.overlay && ! s.lock, JSON.stringify( s ) );
		await p.click( '.open-it' );
		await sleep( 900 );
		s = await state( p );
		check( 'popup', 'On click opens it in the middle of the screen over the overlay', s.shown && s.overlay && 420 === s.width && Math.abs( s.left - s.right ) <= 2 && Math.abs( s.top - 32 - s.bottom ) <= 2, JSON.stringify( s ) );
		check( 'popup', 'Layout height 60vh', Math.abs( s.height - 480 ) <= 2, JSON.stringify( s ) );
		check( 'popup', 'the page does not scroll and focus moves into it', s.lock && s.focusInside, JSON.stringify( s ) );
		check( 'popup', 'header above the body, footer below', s.head && s.foot && s.head.bottom <= s.body.top + 1 && s.foot.top >= s.body.bottom - 1, JSON.stringify( s ) );
		check( 'popup', 'only the body scrolls', s.bodyScrolls && s.panelScroll <= 1, JSON.stringify( s ) );
		await p.screenshot( { path: join( SHOTS, 'popup.png' ) } );
		const closeLook = () => p.evaluate( () => {
			const x = document.querySelector( '.rf-sbp__close' );
			const svg = x.querySelector( 'svg' );
			return { color: getComputedStyle( x ).color, bg: getComputedStyle( x ).backgroundColor, fill: getComputedStyle( svg ).fill, path: svg.querySelector( 'path' ) ? getComputedStyle( svg.querySelector( 'path' ) ).fill : '', primary: getComputedStyle( document.documentElement ).getPropertyValue( '--e-global-color-primary' ).trim() };
		} );
		const look1 = await closeLook();
		check( 'popup', 'Close button: its icon color and background are the ones set', 'rgb(224, 30, 90)' === look1.color && 'rgb(224, 30, 90)' === ( look1.path || look1.fill ) && 'rgb(255, 230, 0)' === look1.bg, JSON.stringify( look1 ) );
		await p.click( '.rf-sbp__close' );
		await sleep( 900 );
		s = await state( p );
		check( 'popup', 'the close button closes it (and the page scrolls again)', ! s.shown && ! s.overlay && ! s.lock, JSON.stringify( s ) );

		await p.click( '.open-it' );
		await sleep( 900 );
		await p.keyboard.press( 'Escape' );
		await sleep( 900 );
		s = await state( p );
		check( 'popup', 'Escape closes it', ! s.shown, JSON.stringify( s ) );

		await p.click( '.open-it' );
		await sleep( 900 );
		await p.mouse.click( 40, 400 );
		await sleep( 900 );
		s = await state( p );
		check( 'popup', 'a click on the overlay closes it', ! s.shown && ! s.overlay, JSON.stringify( s ) );

		await p.goto( onLoad.url );
		await sleep( 1200 );
		s = await state( p );
		check( 'popup', 'On page load opens it by itself', s.shown && s.overlay, JSON.stringify( s ) );
		const look2 = await p.evaluate( () => {
			const x = document.querySelector( '.rf-sbp__close' );
			const hex = getComputedStyle( x ).getPropertyValue( '--e-global-color-primary' ).trim();
			const probe = document.createElement( 'i' );
			probe.style.color = hex;
			document.body.append( probe );
			const want = getComputedStyle( probe ).color;
			probe.remove();
			return { color: getComputedStyle( x ).color, want, hex };
		} );
		check( 'popup', 'Close button: a global color works too', '' !== look2.hex && look2.color === look2.want, JSON.stringify( look2 ) );
		check( 'popup', 'with the switches off, no header or footer', ! s.head && ! s.foot, JSON.stringify( s ) );

		await p.goto( onRecord.url );
		await p.waitForSelector( '.rf-rt tbody tr.rf-rec-row', { timeout: 20000 } );
		await sleep( 400 );
		s = await state( p );
		const before = s.shown;
		await p.click( '.rf-rt tbody tr.rf-rec-row >> nth=1' );
		await sleep( 900 );
		s = await state( p );
		check( 'popup', 'a Records Table row opens it', ! before && s.shown, JSON.stringify( s ) );

		// ----------------------------------------------------------- docked
		await p.goto( docked.url );
		await p.waitForSelector( '.rf-rt tbody tr.rf-rec-row', { timeout: 20000 } );
		await sleep( 400 );
		s = await state( p );
		check( 'docked', 'hidden at first: the page is not moved, the button shows', ! s.shown && '0px' === s.padLeft && s.toggle, JSON.stringify( s ) );
		await p.click( '.rf-rt tbody tr.rf-rec-row >> nth=0' );
		await sleep( 900 );
		s = await state( p );
		check( 'docked', 'a Records Table row shows it at the left and moves the page', s.shown && 0 === s.left && '260px' === s.padLeft && ! s.toggle && s.close, JSON.stringify( s ) );
		check( 'docked', 'header, body, footer; only the body scrolls', s.head && s.foot && s.bodyScrolls && s.panelScroll <= 1, JSON.stringify( s ) );
		await p.screenshot( { path: join( SHOTS, 'docked.png' ) } );
		await p.click( '.rf-sbp__close' );
		await sleep( 900 );
		s = await state( p );
		check( 'docked', 'the close button hides it and the page moves back', ! s.shown && '0px' === s.padLeft && s.toggle, JSON.stringify( s ) );
		await p.click( '.rf-sbp__toggle' );
		await sleep( 900 );
		s = await state( p );
		check( 'docked', 'the button brings it back', s.shown && '260px' === s.padLeft, JSON.stringify( s ) );

		// ------------------------------------------------------------ phone
		const phone = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } );
		const m = await phone.newPage();
		m.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await m.goto( modal.url );
		await sleep( 800 );
		await m.tap( '.open-it' );
		await sleep( 900 );
		s = await state( m );
		check( 'phone', 'tap opens the popup and it fits the screen', s.shown && s.width <= 390 - 32 && s.left >= 16 && s.overflow <= 0, JSON.stringify( s ) );
		await m.screenshot( { path: join( SHOTS, 'phone-popup.png' ) } );
		await m.tap( '.rf-sbp__close' );
		await sleep( 900 );
		s = await state( m );
		check( 'phone', 'tap on the close button closes it', ! s.shown, JSON.stringify( s ) );
		await phone.close();

		// ----------------------------------------------------------- editor
		const tpl = wp( [ 'post', 'create', '--post_type=refraction_library', '--post_status=publish', '--post_title=Sidebar editor', '--porcelain' ] ).trim();
		wp( [ 'post', 'meta', 'update', tpl, '_refraction_edit_mode', 'builder' ] );
		wp( [ 'post', 'meta', 'update', tpl, '_refraction_template_type', 'dashboard' ] );
		wp( [ 'post', 'meta', 'update', tpl, '_refraction_data', JSON.stringify( [ { id: id(), elType: 'container', settings: {}, elements: [] } ] ) ] );
		await p.goto( `${ BASE }/wp-admin/post.php?post=${ tpl }&action=refraction`, { timeout: 120000 } );
		await p.waitForFunction( () => window.refraction && window.$e && refraction.documents?.getCurrent() && document.querySelector( '.refraction-panel-category' ), null, { timeout: 120000 } );
		await sleep( 2500 );
		const frame = p.frame( { name: 'refraction-preview-iframe' } ) || p.frames().find( ( f ) => f.url().includes( 'refraction-preview' ) );

		const made = await p.evaluate( async () => {
			const root = refraction.getPreviewContainer().children[ 0 ];
			const el = $e.run( 'document/elements/create', { container: root, model: { elType: 'widget', widgetType: 'refraction-sidebar-panel' } } );
			await new Promise( ( r ) => setTimeout( r, 1500 ) );
			window.__sbp = el.id;
			return el.children.map( ( c ) => c.model.get( 'settings' ).get( '_title' ) );
		} );
		check( 'editor', 'a new panel holds body, header and footer containers', 'Sidebar content/Header/Footer' === made.join( '/' ), JSON.stringify( made ) );

		const setSb = ( settings, key = '__sbp' ) => p.evaluate( async ( [ v, k ] ) => {
			$e.run( 'document/elements/settings', { container: refraction.getContainer( window[ k ] ), settings: v } );
			await new Promise( ( r ) => setTimeout( r, 1500 ) );
		}, [ settings, key ] );

		await setSb( { look: 'modal' } );
		s = await state( frame );
		check( 'editor', 'Placement: Popup shows the popup at once', s.shown && s.overlay && /is-shown/.test( s.classes ), JSON.stringify( s ) );
		check( 'editor', 'the close icon takes the panel text color (not the Popup\'s dark default)', s.close && s.closeColor === s.panelColor, JSON.stringify( s ) );

		// Popup Behavior works in Edit Mode too (0.171.0): it closes as on the site, and a button brings it back.
		const reopen = () => frame.evaluate( () => {
			const b = document.querySelector( '.rf-sbp__reopen' );
			return !! b && ! b.hidden && 'none' !== getComputedStyle( b ).display;
		} );
		check( 'editor', 'Behavior: "Prevent page scroll" locks the preview while the popup is open', s.lock, JSON.stringify( s ) );
		await frame.click( '.rf-sbp__close' );
		await sleep( 900 );
		s = await state( frame );
		check( 'editor', 'Behavior: the close button closes it in Edit Mode, and the page scrolls again', ! s.shown && ! s.overlay && ! s.lock, JSON.stringify( s ) );
		check( 'editor', 'a "Show the popup again" button appears to keep editing', await reopen() );
		const spot = await frame.evaluate( () => {
			const r = document.querySelector( '.rf-sbp__reopen' ).getBoundingClientRect();
			return { mid: Math.round( r.left + ( r.width / 2 ) - ( innerWidth / 2 ) ), bottom: Math.round( innerHeight - r.bottom ) };
		} );
		check( 'editor', 'the "Show again" button sits at the bottom middle of the preview, above the size label and breadcrumb', Math.abs( spot.mid ) <= 2 && spot.bottom >= 50 && spot.bottom <= 90, JSON.stringify( spot ) );
		await frame.click( '.rf-sbp__reopen' );
		await sleep( 900 );
		s = await state( frame );
		check( 'editor', 'the button shows the popup again', s.shown && s.overlay && ! await reopen(), JSON.stringify( s ) );
		await frame.locator( 'body' ).press( 'Escape' );
		await sleep( 900 );
		s = await state( frame );
		check( 'editor', 'Behavior: Escape closes it in Edit Mode', ! s.shown, JSON.stringify( s ) );
		await frame.click( '.rf-sbp__reopen' );
		await sleep( 900 );
		await frame.evaluate( () => document.querySelector( '.rf-sbp__overlay' ).click() );
		await sleep( 900 );
		s = await state( frame );
		check( 'editor', 'Behavior: a click on the overlay closes it in Edit Mode', ! s.shown, JSON.stringify( s ) );
		await setSb( { rp_close_esc: '', rp_close_overlay: '', rp_prevent_scroll: '' } );
		s = await state( frame );
		check( 'editor', 'after a setting changes the popup shows again', s.shown, JSON.stringify( s ) );
		check( 'editor', 'Behavior: "Prevent page scroll" off leaves the preview scrolling', ! s.lock, JSON.stringify( s ) );
		await frame.locator( 'body' ).press( 'Escape' );
		await frame.evaluate( () => document.querySelector( '.rf-sbp__overlay' ).click() );
		await sleep( 900 );
		s = await state( frame );
		check( 'editor', 'Behavior: with Escape and the overlay switched off, neither closes it', s.shown, JSON.stringify( s ) );
		await setSb( { rp_autoclose: 2 } );
		await sleep( 2600 );
		s = await state( frame );
		check( 'editor', 'Behavior: "Close automatically after 2 seconds" closes it in Edit Mode', ! s.shown && await reopen(), JSON.stringify( s ) );
		await setSb( { rp_autoclose: 0, rp_close_esc: 'yes', rp_close_overlay: 'yes', rp_prevent_scroll: 'yes' } );
		await p.screenshot( { path: join( SHOTS, 'editor-popup.png' ) } );
		await setSb( { modal_preview: '' } );
		s = await state( frame );
		check( 'editor', '"Show it as a popup in Edit Mode" off draws it in its place', s.shown && ! s.overlay && /is-edit-inline/.test( s.classes ), JSON.stringify( s ) );
		await setSb( { use_header: 'yes' } );
		s = await state( frame );
		check( 'editor', 'the Header switch shows the header slot at once', !! s.head && ! s.foot, JSON.stringify( s ) );
		await setSb( { look: 'docked', hideable: 'yes', start_hidden: 'yes' } );
		s = await state( frame );
		check( 'editor', 'a hidden-at-first docked panel stays shown to edit, with its close button', s.shown && s.close, JSON.stringify( s ) );

		const old = await p.evaluate( async () => {
			const root = refraction.getPreviewContainer().children[ 0 ];
			const el = $e.run( 'document/elements/create', { container: root, model: { elType: 'widget', widgetType: 'refraction-sidebar-panel', elements: [ { elType: 'container', isLocked: true, settings: { _title: 'Sidebar content', content_width: 'full' }, elements: [] } ] } } );
			await new Promise( ( r ) => setTimeout( r, 1200 ) );
			window.__old = el.id;
			const count = el.children.length;
			return count;
		} );
		await setSb( { use_footer: 'yes' }, '__old' );
		const after = await p.evaluate( () => refraction.getContainer( window.__old ).children.map( ( c ) => c.model.get( 'settings' ).get( '_title' ) ) );
		check( 'editor', 'an older panel with only a body gets its header and footer containers', 1 === old && 3 === after.length && 'Footer' === after[ 2 ], JSON.stringify( { old, after } ) );

		check( 'errors', 'no script errors', 0 === errors.length, errors.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall sidebar panel checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

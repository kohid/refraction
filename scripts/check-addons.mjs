#!/usr/bin/env node
/**
 * Add-ons (0.204.0): the screen under "This site", its switches (Event Builder needs Form Builder), what turning one
 * off takes away and what it keeps, and pages that use an add-on's widgets while it is off: the editor shows a
 * "needs Form Builder" box, and saving keeps those widgets exactly as they were.
 *
 * Usage: node scripts/check-addons.mjs --site /tmp/s --port 8777 [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-addons-site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8960' ) }`;
const SHOTS = arg( 'shots', '/tmp/addons-shots' );
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );
const MU = join( WPDIR, 'wp-content/mu-plugins/rf-addons-check.php' );
const CHROME = process.env.CHROMIUM || '/opt/pw-browsers/chromium';

let failures = 0;
const check = ( name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 600 ) }` }` );
};
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', '/tmp/rsite-dl/wpcli.phar', `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const data = ( id ) => JSON.parse( wp( 'post', 'meta', 'get', id, '_refraction_data' ) );
const find = ( elements, id ) => elements.reduce( ( hit, e ) => hit || ( e.id === id ? e : find( e.elements || [], id ) ), null );
// PHP writes empty settings as [], as it does for every widget.
const canon = ( v ) => JSON.stringify( v, ( k, x ) => ( Array.isArray( x ) && ! x.length ) ? {} : ( x && 'object' === typeof x && ! Array.isArray( x ) ? Object.fromEntries( Object.entries( x ).sort() ) : x ) );

const FORM = { id: 'fff0001', elType: 'widget', widgetType: 'rfb-form-canvas', settings: { note: 'Ünï "quoted" <b>bold</b> \\ back' }, elements: [] };
const STEPS = { id: 'fff0002', elType: 'widget', widgetType: 'rfb-field-group', settings: { label: 'Group' }, elements: [ { id: 'fff0003', elType: 'container', settings: {}, elements: [ { id: 'fff0004', elType: 'widget', widgetType: 'heading', settings: { title: 'Inside' }, elements: [] } ], isInner: true } ] };
const CAL = { id: 'fff0005', elType: 'widget', widgetType: 'refraction-event-calendar', settings: {}, elements: [] };
const PAGE = [ { id: 'fff0010', elType: 'container', settings: { content_width: 'full' }, elements: [
	{ id: 'fff0011', elType: 'widget', widgetType: 'heading', settings: { title: 'Kept page' }, elements: [] }, FORM, STEPS, CAL,
], isInner: false } ];

async function main() {
	mkdirSync( SHOTS, { recursive: true } );
	mkdirSync( join( WPDIR, 'wp-content/mu-plugins' ), { recursive: true } );
	wp( 'option', 'delete', 'refraction_addons_off' );
	const logStart = existsSync( LOG ) ? statSync( LOG ).size : 0;
	const make = ( title, type, elements, postType = 'page' ) => {
		const id = wp( 'post', 'create', `--post_type=${ postType }`, '--post_status=publish', `--post_title=${ title }`, '--porcelain' );
		wp( 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' );
		wp( 'post', 'meta', 'update', id, '_refraction_template_type', type );
		wp( 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) );
		return id;
	};
	const id = make( 'Add-ons check', 'wp-page', PAGE );
	const account = make( 'Account page', 'wp-page', [ { id: 'aaa0010', elType: 'container', settings: {}, isInner: false, elements: [ 'refraction-chart', 'refraction-profile-header', 'refraction-user-name' ].map( ( type, i ) => ( { id: `aaa002${ i }`, elType: 'widget', widgetType: type, settings: {}, elements: [] } ) ) } ] );
	const event = wp( 'post', 'create', '--post_type=refraction_event', '--post_status=publish', '--post_title=Kept event', '--porcelain' );

	const browser = await chromium.launch( { executablePath: CHROME, args: [ '--no-sandbox' ] } );
	const page = await ( await browser.newContext( { viewport: { width: 1360, height: 850 } } ) ).newPage();
	const errors = [];
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	const login = async ( p, user ) => {
		await p.goto( `${ BASE }/wp-login.php` );
		await p.fill( '#user_login', user );
		await p.fill( '#user_pass', 'admin' );
		await Promise.all( [ p.waitForURL( /wp-admin/, { waitUntil: 'commit' } ), p.click( '#wp-submit' ) ] );
	};
	const ADDONS = `${ BASE }/wp-admin/admin.php?page=refraction-addons`;
	const states = () => page.evaluate( () => Object.fromEntries( [ ...document.querySelectorAll( '.rf-addon' ) ].map( ( r ) => [ r.dataset.addon, r.querySelector( '[role="switch"]' )?.getAttribute( 'aria-checked' ) ?? 'none' ] ) ) );
	const flip = async ( addon ) => {
		await Promise.all( [ page.waitForNavigation(), page.click( `.rf-addon[data-addon="${ addon }"] [role="switch"]` ) ] );
	};
	const menu = () => page.evaluate( () => [ ...document.querySelectorAll( '.rfws-nav a' ) ].map( ( a ) => a.textContent.trim() ) );

	try {
		await login( page, 'admin' );

		// ---------- the screen
		await page.goto( ADDONS );
		let s = await states();
		check( 'the Add-ons screen lists all three add-ons, on', 'true' === s[ 'form-builder' ] && 'true' === s.events && 'true' === s.accounts, JSON.stringify( s ) );
		check( 'it is in the menu and marked as the current screen', 'Add-ons' === await page.locator( '.rfws-nav [aria-current="page"]' ).textContent().then( ( t ) => t.trim() ) );
		check( 'the Event Builder row says what it needs and what the site has', await page.locator( '.rf-addon[data-addon="events"]' ).textContent().then( ( t ) => /Needs Form Builder/.test( t ) && /\d+ events?\b/.test( t ) ) );
		check( 'every row says it is Refraction Pro', 3 === await page.locator( '.rf-addon .rf-addon__pro' ).count() );
		await page.screenshot( { path: join( SHOTS, 'on.png' ) } );

		// ---------- Dashboard And User Profile (its page types are also Form Builder's)
		const types = () => wp( 'eval', `
			$w = array_keys( \\Refraction\\Plugin::$instance->widgets_manager->get_widget_types() );
			$d = array_keys( \\Refraction\\Plugin::$instance->documents->get_document_types() );
			echo wp_json_encode( [ 'chart' => in_array( 'refraction-chart', $w, true ), 'profile' => in_array( 'refraction-profile-header', $w, true ), 'name' => in_array( 'refraction-user-name', $w, true ), 'records' => in_array( 'refraction-records-table', $w, true ), 'page' => in_array( 'user-profile', $d, true ) ] );` );
		const all = JSON.parse( types() );
		check( 'on: its widgets and page types are there', Object.values( all ).every( Boolean ), JSON.stringify( all ) );
		await flip( 'accounts' );
		let have = JSON.parse( types() );
		check( 'off: Chart, User Profile and User Details widgets leave, Records and the page types stay with Form Builder', ! have.chart && ! have.profile && ! have.name && have.records && have.page, JSON.stringify( have ) );
		await page.goto( `${ BASE }/wp-admin/post.php?post=${ account }&action=refraction`, { waitUntil: 'domcontentloaded' } );
		await page.waitForFunction( () => 3 === document.querySelector( '#refraction-preview-iframe' )?.contentDocument?.querySelectorAll( '.rf-missing' ).length, null, { timeout: 90000 } ).catch( () => {} );
		const named = await page.evaluate( () => [ ...document.querySelector( '#refraction-preview-iframe' ).contentDocument.querySelectorAll( '.rf-missing' ) ].map( ( b ) => b.textContent ) );
		check( 'the editor names the add-on in place of its widgets', 3 === named.length && named.every( ( t ) => /Dashboard And User Profile/.test( t ) ), named.join( ' | ' ) );
		await page.goto( ADDONS );
		await flip( 'form-builder' );
		have = JSON.parse( types() );
		check( 'the page types leave when both are off', ! have.page, JSON.stringify( have ) );
		await flip( 'accounts' );
		have = JSON.parse( types() );
		check( 'and come back with either', have.page && have.profile && ! have.records, JSON.stringify( have ) );
		check( 'the row counts the pages that use it', await page.locator( '.rf-addon[data-addon="accounts"]' ).textContent().then( ( t ) => /On this site: \d+ pages?/.test( t ) ) );
		await flip( 'events' );

		// ---------- the switches
		await flip( 'events' );
		s = await states();
		check( 'Event Builder turns off alone', 'true' === s[ 'form-builder' ] && 'false' === s.events, JSON.stringify( s ) );
		let m = await menu();
		check( 'its screens leave the menu, Form Builder\'s stay', ! m.includes( 'Events' ) && ! m.includes( 'Event types' ) && m.includes( 'Builder' ), m.join() );
		check( 'a notice says it is off and offers to turn it on again', await page.locator( '.rf-addons-note' ).textContent().then( ( t ) => /Event Builder is off/.test( t ) && /Turn on again/.test( t ) ) );
		await flip( 'events' );
		await flip( 'form-builder' );
		s = await states();
		check( 'turning Form Builder off takes Event Builder with it', 'false' === s[ 'form-builder' ] && 'false' === s.events, JSON.stringify( s ) );
		m = await menu();
		check( 'Submissions stays with both off', m.includes( 'Submissions' ) && ! m.includes( 'Builder' ), m.join() );
		check( 'the event is still there', 'Kept event' === wp( 'post', 'get', event, '--field=post_title' ) );
		await page.screenshot( { path: join( SHOTS, 'off.png' ) } );
		for ( const screen of [ 'refraction', 'refraction-theme-builder', 'refraction-settings', 'refraction-element-manager' ] ) {
			const r = await page.goto( `${ BASE }/wp-admin/admin.php?page=${ screen }` );
			check( `${ screen } opens with both off`, 200 === r.status() && ! /critical error|Fatal error/.test( await page.content() ) );
		}
		check( 'Element Manager does not list the stand-in widget', ! /Missing widget/.test( await page.content() ) );

		// ---------- a page that uses them
		const site = await page.goto( `${ BASE }/?page_id=${ id }` );
		check( 'the site shows the rest of the page', 200 === site.status() && /Kept page/.test( await page.content() ) && ! /Missing widget|needs Form Builder/i.test( await page.locator( 'body' ).innerText() ) );
		await page.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction`, { waitUntil: 'domcontentloaded' } );
		await page.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container && document.querySelector( '#refraction-preview-iframe' )?.contentDocument?.querySelector( '.refraction-element-fff0010' ), null, { timeout: 90000 } );
		await page.waitForTimeout( 1500 );
		const boxes = () => page.evaluate( () => [ ...document.querySelector( '#refraction-preview-iframe' ).contentDocument.querySelectorAll( '.rf-missing' ) ].map( ( b ) => b.textContent.replace( /\s+/g, ' ' ).trim() ) );
		const b = await boxes();
		check( 'the editor shows a box for each widget it has no code for', 3 === b.length && /Form Builder/.test( b[ 0 ] ) && /Event Builder/.test( b[ 2 ] ), b.join( ' | ' ) );
		check( 'the stand-in is not offered in the Elements panel', ! await page.evaluate( () => Object.values( refraction.widgetsCache ).some( ( w ) => 'refraction-missing-widget' === w.widget_type && w.show_in_panel ) ) );
		await page.waitForFunction( () => { const l = document.querySelector( '#refraction-loading' ); return ! l || ! l.offsetHeight; }, null, { timeout: 30000 } );
		await page.screenshot( { path: join( SHOTS, 'editor-off.png' ) } );
		await page.evaluate( async () => {
			const heading = refraction.getContainer( 'fff0011' );
			window.$e.run( 'document/elements/settings', { container: heading, settings: { title: 'Changed title' } } );
			window.$e.run( 'document/elements/duplicate', { container: refraction.getContainer( 'fff0002' ) } );
			await window.$e.run( 'document/save/update', { force: true } );
		} );
		const after = data( id );
		check( 'the edit was saved', 'Changed title' === find( after, 'fff0011' )?.settings.title );
		for ( const was of [ FORM, STEPS, CAL ] ) {
			const now = find( after, was.id );
			check( `saving kept ${ was.widgetType } as it was`, now && canon( { ...now, isInner: undefined } ) === canon( was ), JSON.stringify( now ) );
		}
		const copies = after[ 0 ].elements.filter( ( e ) => 'rfb-field-group' === e.widgetType );
		check( 'a copy of one is a widget of its own, with ids of its own', 2 === copies.length && copies[ 0 ].id !== copies[ 1 ].id && copies[ 0 ].elements[ 0 ].id !== copies[ 1 ].elements[ 0 ].id && 'Inside' === copies[ 1 ].elements[ 0 ].elements[ 0 ].settings.title, JSON.stringify( copies ) );

		// ---------- what a person without the right may not smuggle in
		const evil = JSON.stringify( [ { ...PAGE[ 0 ], elements: [ { ...FORM, settings: { note: 'x<script>alert(1)</script>' } } ] } ] );
		writeFileSync( join( SITE, 'evil.json' ), evil );
		const out = wp( 'eval', `
			$u = get_user_by( 'login', 'rfauthor' ); $u = $u ? $u->ID : wp_insert_user( [ 'user_login' => 'rfauthor', 'user_pass' => 'admin', 'role' => 'author' ] );
			$post = wp_insert_post( [ 'post_type' => 'post', 'post_status' => 'draft', 'post_title' => 'A', 'post_author' => $u ] );
			wp_set_current_user( $u );
			$els = json_decode( file_get_contents( '${ join( SITE, 'evil.json' ) }' ), true );
			$wrapped = \\Refraction\\Modules\\Addons\\Classes\\Missing_Widgets::wrap( $els );
			\\Refraction\\Plugin::$instance->documents->get( $post, false )->save( [ 'elements' => $wrapped ] );
			echo get_post_meta( $post, '_refraction_data', true );` );
		check( 'an author cannot save a script inside a stand-in', /rfb-form-canvas/.test( out ) && ! /<script|<\\\/script/.test( out ), out );

		// ---------- a form page saved while its type is unknown keeps its type
		const kept = wp( 'eval', `
			$post = wp_insert_post( [ 'post_type' => 'refraction_library', 'post_status' => 'publish', 'post_title' => 'A form' ] );
			update_post_meta( $post, '_refraction_template_type', 'rfb-form' );
			wp_set_current_user( 1 );
			\\Refraction\\Plugin::$instance->documents->get( $post, false )->save( [ 'elements' => [] ] );
			echo get_post_meta( $post, '_refraction_template_type', true );` );
		check( 'a form page saved while Form Builder is off is still a form', 'rfb-form' === kept, kept );

		// ---------- on again
		await page.goto( ADDONS );
		await flip( 'events' );
		s = await states();
		check( 'turning Event Builder on turns Form Builder on too', 'true' === s[ 'form-builder' ] && 'true' === s.events, JSON.stringify( s ) );
		const again = await page.goto( `${ BASE }/?page_id=${ id }` );
		check( 'the calendar is back on the site', 200 === again.status() && await page.locator( '.refraction-widget-refraction-event-calendar, [data-widget_type^="refraction-event-calendar"]' ).count() > 0 );

		// ---------- no code for them at all: what a site sees once they are in Refraction Pro
		writeFileSync( MU, `<?php add_filter( 'refraction/addons', function ( $a ) { foreach ( $a as $k => $v ) { $a[ $k ]['available'] = false; } return $a; } );` );
		await page.goto( ADDONS );
		check( 'without their code the rows have no switch and name Refraction Pro', await page.evaluate( () => ! document.querySelector( '.rf-addon [role="switch"]' ) && /Refraction Pro/.test( document.querySelector( '.rf-addon' ).textContent ) ) );
		await page.goto( `${ BASE }/wp-admin/admin.php?page=refraction` );
		check( 'a site that has events is told they are kept', await page.locator( '.rf-addons-missing' ).textContent( { timeout: 5000 } ).then( ( t ) => /Refraction Pro/.test( t ) && /kept/.test( t ), () => false ) );
		await page.screenshot( { path: join( SHOTS, 'missing.png' ) } );
		rmSync( MU );

		// ---------- who may, and the phone
		const bad = await page.request.post( `${ BASE }/wp-admin/admin-post.php`, { form: { action: 'refraction_addon', addon: 'events', on: '0', _wpnonce: 'nope' } } );
		check( 'a wrong nonce changes nothing', 403 === bad.status() );
		wp( 'eval', `if ( ! get_user_by( 'login', 'rfeditor' ) ) { wp_insert_user( [ 'user_login' => 'rfeditor', 'user_pass' => 'admin', 'role' => 'editor' ] ); }` );
		const other = await ( await browser.newContext() ).newPage();
		await login( other, 'rfeditor' );
		check( 'an editor cannot open the screen', 403 === ( await other.goto( ADDONS ) ).status() );
		await page.setViewportSize( { width: 390, height: 844 } );
		await page.goto( ADDONS );
		check( 'the screen fits a phone', await page.evaluate( () => document.documentElement.scrollWidth <= innerWidth && [ ...document.querySelectorAll( '.rf-addon [role="switch"]' ) ].every( ( e ) => e.getBoundingClientRect().right <= innerWidth && e.getBoundingClientRect().height >= 24 ) ) );
		await page.screenshot( { path: join( SHOTS, 'phone.png' ), fullPage: true } );

		check( 'no console errors', ! errors.length, errors.join( ' | ' ) );
		const log = existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( logStart ).split( '\n' ).filter( ( l ) => /PHP (Fatal|Warning|Notice|Parse|Deprecated)/.test( l ) && ! /WordPress\.org|wp_(update|version)/.test( l ) ) : [];
		check( 'a clean PHP log', ! log.length, log.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		if ( existsSync( MU ) ) { rmSync( MU ); }
		await browser.close();
	}

	console.log( failures ? `\n${ failures } failed` : '\nall checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => { console.error( e ); process.exit( 1 ); } );

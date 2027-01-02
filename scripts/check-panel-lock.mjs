#!/usr/bin/env node
/**
 * Elements and Structure as tabs, each with a lock (SQLite test site, Chromium, in the editor):
 * - one row of tabs over Elements, Structure and an element's settings; the one showing is marked; the × hides all;
 * - not locked: choosing an element opens its settings, as before;
 * - Structure locked: choosing an element in Structure or on the page selects it and Structure stays; "Edit Heading"
 *   at the foot, or in the right-click menu, opens its settings; the tab goes back;
 * - Elements locked: the same, also when a widget is added;
 * - a lock is remembered after a reload; the keyboard can press it; no tabs on Site Settings.
 *
 * Usage: node scripts/check-panel-lock.mjs --site DIR --port N [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-tl-site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8981' ) }`;
const SHOTS = arg( 'shots', '/tmp/panel-lock-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass ? '' : ` -- ${ JSON.stringify( evidence ).slice( 0, 500 ) }` }` );
};
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

mkdirSync( SHOTS, { recursive: true } );
const w = ( id, widgetType, settings ) => ( { id, elType: 'widget', widgetType, settings, elements: [] } );
const id = wp( 'post', 'create', '--post_type=page', '--post_status=publish', '--post_title=Panel lock', '--porcelain' );
wp( 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' );
wp( 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' );
wp( 'post', 'update', id, '--page_template=refraction_canvas' );
wp( 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( [ { id: 'plbox01', elType: 'container', settings: { _title: 'Hero' }, elements: [
	w( 'plhead1', 'heading', { title: 'Cabins above the loch' } ),
	w( 'pltext1', 'text-editor', { editor: '<p>Four timber cabins.</p>' } ),
	w( 'plbutt1', 'button', { text: 'Book a cabin' } ),
] } ] ) );

const build = readdirSync( '/opt/pw-browsers' ).filter( ( d ) => /^chromium-\d+$/.test( d ) ).sort().pop();
const bin = [ 'chrome-linux64', 'chrome-linux' ].map( ( d ) => `/opt/pw-browsers/${ build }/${ d }/chrome` ).find( existsSync );
const browser = await chromium.launch( { executablePath: bin, args: [ '--no-sandbox' ] } );
const errors = [];

try {
	const p = await ( await browser.newContext( { viewport: { width: 1440, height: 900 } } ) ).newPage();
	p.setDefaultTimeout( 8000 );
	p.on( 'pageerror', ( e ) => errors.push( e.message ) );
	await p.goto( `${ BASE }/wp-login.php` );
	await p.fill( '#user_login', 'admin' );
	await p.fill( '#user_pass', 'admin' );
	await Promise.all( [ p.waitForURL( /wp-admin/, { waitUntil: 'commit' } ), p.click( '#wp-submit' ) ] );

	const open = async () => {
		await p.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction`, { timeout: 90000 } );
		await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 90000 } );
		await p.waitForSelector( '.rf-er-rail', { timeout: 20000 } );
		await sleep( 1500 );
	};
	// What is on the screen: the panel's page or Structure, the marked tab, the selected element.
	const now = () => p.evaluate( () => {
		const seen = ( q ) => !! document.querySelector( q )?.getClientRects().length;

		return {
			shows: seen( '#refraction-navigator__elements' ) ? 'structure' : ( seen( '#refraction-panel' ) ? ( $e.routes.getCurrent( 'panel' ) || '' ).split( '/' )[ 1 ] : 'nothing' ),
			tab: [ ...document.querySelectorAll( '.rf-er-tab.is-on' ) ].filter( ( t ) => t.getClientRects().length ).map( ( t ) => t.dataset.tab ).join(),
			tabs: [ ...document.querySelectorAll( '.rf-er-tab' ) ].filter( ( t ) => t.getClientRects().length ).length,
			locked: [ ...document.querySelectorAll( '.rf-er-tab__lock[aria-pressed="true"]' ) ].map( ( b ) => b.closest( '.rf-er-tab' ).dataset.tab ).join(),
			selected: refraction.selection.getElements().map( ( c ) => c.id ).join(),
			edit: seen( '.rf-er-edit' ) ? document.querySelector( '.rf-er-edit' ).textContent.trim() : '',
		};
	} );
	const tab = async ( name ) => {
		await p.click( `.rf-er-tab[data-tab="${ name }"] .rf-er-tab__name` );
		await sleep( 500 );
	};
	const lock = async ( name ) => {
		await p.click( `.rf-er-tab[data-tab="${ name }"] .rf-er-tab__lock` );
		await sleep( 250 );
	};
	const inStructure = async ( n ) => {
		await p.click( `#refraction-navigator .refraction-navigator__element[data-id="${ n }"] > .refraction-navigator__item` );
		await sleep( 900 );
	};
	const onPage = async ( n ) => {
		await p.frameLocator( '#refraction-preview-iframe' ).locator( `.refraction-element-${ n }` ).click( { position: { x: 12, y: 10 } } );
		await sleep( 900 );
	};
	const shot = ( name ) => p.screenshot( { path: join( SHOTS, `${ name }.png` ) } );

	await open();
	await p.evaluate( () => localStorage.removeItem( 'refraction-panel-locks' ) );
	await p.evaluate( () => refraction.navigator.isOpen() && $e.run( 'navigator/close' ) );
	await open();
	await p.evaluate( () => refraction.navigator.isOpen() && $e.run( 'navigator/close' ) );
	await p.click( '[data-rail="add"]' ).catch( () => {} );
	await sleep( 400 );
	if ( 'nothing' === ( await now() ).shows ) {
		await p.click( '[data-rail="add"]' );
		await sleep( 400 );
	}

	let s = await now();
	check( 'tabs', 'Elements shows with two tabs over it, Elements marked', 'elements' === s.shows && 2 === s.tabs && 'elements' === s.tab && ! s.locked, s );
	await shot( '1-elements' );
	await tab( 'structure' );
	s = await now();
	check( 'tabs', 'the Structure tab shows Structure in the same place, marked', 'structure' === s.shows && 2 === s.tabs && 'structure' === s.tab, s );
	// The whole page list is open for the next clicks.
	await p.click( '#refraction-navigator__toggle-all' );
	await sleep( 300 );
	await shot( '2-structure' );
	const covered = await p.evaluate( () => {
		const first = document.querySelector( '#refraction-navigator .refraction-navigator__item' ).getBoundingClientRect();
		const row = document.querySelector( '.rf-er-tabs' ).getBoundingClientRect();
		const nav = document.querySelector( '#refraction-navigator' ).getBoundingClientRect();

		return { below: first.top >= row.bottom, same: Math.abs( row.left - nav.left ) <= 1 && Math.abs( row.right - nav.right ) <= 1, fits: [ ...document.querySelectorAll( '.rf-er-tab__name' ) ].every( ( b ) => b.scrollWidth <= b.clientWidth + 1 ) };
	} );
	check( 'tabs', 'the tabs cover nothing, are as wide as the panel and their names are not cut', covered.below && covered.same && covered.fits, covered );

	// The page keeps its width while the two change places: its right edge at every frame.
	const edges = await p.evaluate( async () => {
		const seen = new Set();

		for ( const name of [ 'elements', 'structure' ] ) {
			document.querySelector( `.rf-er-tab[data-tab="${ name }"] .rf-er-tab__name` ).click();
			for ( let i = 0; i < 20; i++ ) {
				await new Promise( requestAnimationFrame );
				seen.add( Math.round( document.querySelector( '#refraction-preview' ).getBoundingClientRect().right ) );
			}
		}

		return [ ...seen ];
	} );
	check( 'tabs', 'the page does not move while the tabs change', 1 === edges.length, edges );

	await inStructure( 'plhead1' );
	s = await now();
	check( 'open', 'not locked: choosing in Structure opens the settings, as before, with the tabs still there', 'editor' === s.shows && 2 === s.tabs && ! s.tab && 'plhead1' === s.selected, s );
	await shot( '3-settings' );

	// ---------- Structure locked
	await tab( 'structure' );
	await lock( 'structure' );
	s = await now();
	check( 'structure', 'its lock is pressed; the other is not', 'structure' === s.locked, s );
	await inStructure( 'pltext1' );
	s = await now();
	check( 'structure', 'locked: choosing in Structure selects the element and Structure stays', 'structure' === s.shows && 'pltext1' === s.selected, s );
	check( 'structure', 'the foot offers its settings by name', 'Edit Text Editor' === s.edit, s );
	await inStructure( 'plbox01' );
	s = await now();
	check( 'structure', 'the next one too, and the offer follows it', 'structure' === s.shows && 'plbox01' === s.selected && 'Edit Container' === s.edit, s );
	await onPage( 'plhead1' );
	s = await now();
	check( 'structure', 'locked: choosing on the page also leaves Structure open, with the element marked in it', 'structure' === s.shows && 'plhead1' === s.selected && await p.evaluate( () => !! document.querySelector( '#refraction-navigator [data-id="plhead1"] > .refraction-navigator__item.refraction-editing' ) ), s );
	await shot( '4-structure-locked' );
	await p.click( '.rf-er-edit' );
	await sleep( 600 );
	s = await now();
	check( 'structure', '"Edit Heading" opens the settings of the heading', 'editor' === s.shows && 'plhead1' === s.selected && await p.evaluate( () => 'plhead1' === refraction.getPanelView().getCurrentPageView().model.id ), s );
	await onPage( 'plbutt1' );
	s = await now();
	check( 'structure', 'with the settings showing, another element shows its own settings', 'editor' === s.shows && 'plbutt1' === s.selected, s );
	await tab( 'structure' );
	s = await now();
	check( 'structure', 'the tab goes back, still locked', 'structure' === s.shows && 'structure' === s.locked, s );
	await p.frameLocator( '#refraction-preview-iframe' ).locator( '.refraction-element-plhead1' ).click( { button: 'right', position: { x: 12, y: 10 } } );
	await p.locator( '.refraction-context-menu-list__item-edit:visible' ).first().click();
	await sleep( 900 );
	s = await now();
	check( 'structure', 'locked: "Edit Heading" in the right-click menu still opens the settings', 'editor' === s.shows && 'plhead1' === s.selected, s );
	await tab( 'structure' );

	// ---------- remembered
	await open();
	s = await now();
	check( 'reload', 'after a reload Structure is still there and locked', 'structure' === s.shows && 'structure' === s.locked, s );
	await onPage( 'plhead1' );
	s = await now();
	check( 'reload', 'and it still stays', 'structure' === s.shows && 'plhead1' === s.selected, s );
	await p.focus( '.rf-er-tab[data-tab="structure"] .rf-er-tab__lock' );
	await p.keyboard.press( 'Enter' );
	await sleep( 300 );
	await onPage( 'pltext1' );
	s = await now();
	check( 'keyboard', 'Enter on the lock opens it; choosing shows the settings again', 'editor' === s.shows && ! s.locked && 'pltext1' === s.selected, s );

	// ---------- Elements locked
	await tab( 'elements' );
	await lock( 'elements' );
	await onPage( 'plhead1' );
	s = await now();
	check( 'elements', 'locked: choosing on the page leaves Elements open', 'elements' === s.shows && 'elements' === s.locked && 'plhead1' === s.selected && 'Edit Heading' === s.edit, s );
	await shot( '5-elements-locked' );
	await p.evaluate( () => {
		$e.run( 'document/elements/create', { container: refraction.getContainer( 'plbox01' ), model: { elType: 'widget', widgetType: 'divider' }, options: { edit: true } } );
	} );
	await sleep( 1200 );
	s = await now();
	check( 'elements', 'locked: a widget added leaves Elements open for the next one', 'elements' === s.shows, s );
	await p.click( '.rf-er-edit' );
	await sleep( 600 );
	s = await now();
	check( 'elements', 'its settings open from the foot', 'editor' === s.shows, s );
	await tab( 'elements' );
	await lock( 'elements' );
	await onPage( 'plhead1' );
	s = await now();
	check( 'elements', 'not locked: the settings open', 'editor' === s.shows && ! s.edit, s );

	// ---------- a dark theme
	await p.evaluate( () => refraction.settings.editorPreferences.model.set( 'ui_theme', 'dark' ) );
	await sleep( 600 );
	await tab( 'structure' );
	await lock( 'structure' );
	await inStructure( 'pltext1' );
	await shot( '6-dark' );
	await lock( 'structure' );
	await p.evaluate( () => refraction.settings.editorPreferences.model.set( 'ui_theme', 'auto' ) );

	// ---------- the × and the other panels
	await p.click( '.rf-er-tabs__close' );
	await sleep( 400 );
	s = await now();
	check( 'close', 'the × hides the panel and the tabs, the page gets the room', 'nothing' === s.shows && 0 === s.tabs && 1440 === await p.evaluate( () => Math.round( document.querySelector( '#refraction-preview' ).getBoundingClientRect().right ) ), s );
	await p.click( '[data-rail="page"]' );
	await sleep( 700 );
	s = await now();
	check( 'others', 'Page settings keeps its own head, without the tabs', 'page-settings' === s.shows && 0 === s.tabs && await p.evaluate( () => !! document.querySelector( '#refraction-panel-header .rf-panel-hide' ).getClientRects().length ), s );
	await p.click( '[data-rail="structure"]' );
	await sleep( 500 );
	s = await now();
	check( 'others', 'the rail still opens Structure, with its tab marked', 'structure' === s.shows && 'structure' === s.tab, s );
} catch ( e ) {
	check( 'script', 'ran to the end', false, e.message );
} finally {
	check( 'console', 'no script errors', ! errors.length, errors );
	await browser.close();
	wp( 'post', 'delete', id, '--force' );
}

console.log( failures ? `\n${ failures } FAILED` : '\nAll passed' );
process.exit( failures ? 1 : 0 );

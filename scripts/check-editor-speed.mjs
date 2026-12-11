#!/usr/bin/env node
/**
 * Edit Mode loading speed, SQLite test site (server already running), Chromium:
 * - a page of 40 sections, each a container holding two inner containers with a heading and a text: the page shows
 *   in the editor and the loading screen is gone within the time limits (twice, the second with a warm cache);
 * - a container's settings definition is not copied on every call (getElementData), and elements of one type share
 *   one merged copy of each control (mergeControlsSettings), which made a page of many elements take tens of seconds;
 * - what those savings must not break: a heading's resize handle appears when the pointer enters it (handles are
 *   built on first hover), a setting changed in the panel shows in that heading only, and a container's template can
 *   still read its children;
 * - no JavaScript errors.
 *
 * Usage: node scripts/check-editor-speed.mjs --site DIR --port N [--max-document 12000] [--max-ready 16000] (before 0.177.3: 33 s / 40 s)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-speed-site' );
const PORT = arg( 'port', '8791' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const MAX_DOC = Number( arg( 'max-document', '12000' ) );
const MAX_READY = Number( arg( 'max-ready', '16000' ) );
const BASE = `http://127.0.0.1:${ PORT }`;

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ evidence ? ` -- ${ String( evidence ).slice( 0, 500 ) }` : '' }` );
};

function findChromium() {
	const root = '/opt/pw-browsers';
	if ( ! existsSync( root ) ) {
		return undefined;
	}
	for ( const d of readdirSync( root ).filter( ( x ) => /^chromium-\d+$/.test( x ) ).sort().reverse() ) {
		for ( const sub of [ 'chrome-linux64/chrome', 'chrome-linux/chrome' ] ) {
			if ( existsSync( join( root, d, sub ) ) ) {
				return join( root, d, sub );
			}
		}
	}
	return undefined;
}

const wp = ( args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', ...args ], { encoding: 'utf8' } ).trim();

let n = 0;
const id = () => `sp${ ( n++ ).toString( 36 ).padStart( 5, '0' ) }`;
const inner = ( i ) => ( {
	id: id(), elType: 'container', isInner: true, settings: { padding: { unit: 'px', top: '20', right: '20', bottom: '20', left: '20', isLinked: true } },
	elements: [
		{ id: id(), elType: 'widget', widgetType: 'heading', settings: { title: `Heading ${ i }` }, elements: [] },
		{ id: id(), elType: 'widget', widgetType: 'text-editor', settings: { editor: `<p>Text ${ i }</p>` }, elements: [] },
	],
} );
const elements = Array.from( { length: 40 }, ( _, i ) => ( {
	id: id(), elType: 'container', isInner: false, settings: { flex_direction: 'row' }, elements: [ inner( `${ i }a` ), inner( `${ i }b` ) ],
} ) );

const file = join( tmpdir(), 'rf-editor-speed.json' );
writeFileSync( file, JSON.stringify( elements ) );
const pageId = wp( [ 'eval', `$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Editor speed' ] ); update_post_meta( $id, '_refraction_edit_mode', 'builder' ); update_post_meta( $id, '_refraction_data', wp_slash( file_get_contents( '${ file }' ) ) ); echo $id;` ] );

const browser = await chromium.launch( { executablePath: findChromium() } );
const page = await browser.newPage( { viewport: { width: 1440, height: 900 } } );
const errors = [];
page.on( 'pageerror', ( e ) => errors.push( e.message ) );
await page.goto( `${ BASE }/wp-login.php` );
await page.fill( '#user_login', 'admin' );
await page.fill( '#user_pass', 'admin' );
await Promise.all( [ page.waitForURL( /wp-admin/ ), page.click( '#wp-submit' ) ] );

for ( const run of [ 'first', 'second' ] ) {
	const t0 = Date.now();
	await page.goto( `${ BASE }/wp-admin/post.php?post=${ pageId }&action=refraction`, { waitUntil: 'domcontentloaded' } );
	await page.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 120000, polling: 100 } );
	const tDoc = Date.now() - t0;
	await page.waitForFunction( () => {
		const l = document.querySelector( '#refraction-loading' );
		return ! l || null === l.offsetParent;
	}, null, { timeout: 120000, polling: 100 } );
	const tReady = Date.now() - t0;
	const shown = await page.frame( { name: 'refraction-preview-iframe' } ).evaluate( () => document.querySelectorAll( '.refraction-widget-heading' ).length );
	check( 'speed', `${ run } open: the page (80 headings) shows in ${ MAX_DOC } ms and the loading screen is gone in ${ MAX_READY } ms`, tDoc <= MAX_DOC && tReady <= MAX_READY && 80 === shown, `document ${ tDoc } ms, ready ${ tReady } ms, headings ${ shown }` );
}

const same = await page.evaluate( () => {
	const c = window.refraction.documents.getCurrent().container.children[ 0 ];
	return window.refraction.getElementData( c.model ) === window.refraction.getElementData( c.model );
} );
check( 'speed', "a container's settings definition is kept, not copied on every call", same );
const shared = await page.evaluate( () => {
	const heads = [];
	const walk = ( c ) => c.children?.forEach( ( k ) => ( 'heading' === k.model.get( 'widgetType' ) ? heads.push( k ) : walk( k ) ) );
	walk( window.refraction.documents.getCurrent().container );
	return heads[ 0 ].settings.controls.title === heads[ 1 ].settings.controls.title;
} );
check( 'speed', 'two headings share one merged copy of a control', shared );

const preview = page.frame( { name: 'refraction-preview-iframe' } );
const firstHeading = preview.locator( '.refraction-widget-heading' ).first();
await firstHeading.scrollIntoViewIfNeeded();
const handlesBefore = await firstHeading.locator( '> .ui-resizable-handle' ).count();
await firstHeading.hover();
await page.waitForTimeout( 300 );
const handlesAfter = await firstHeading.locator( '> .ui-resizable-handle' ).count();
check( 'resize', "a heading's resize handle is built when the pointer enters it", handlesAfter > 0, `before hover ${ handlesBefore }, after ${ handlesAfter }` );

// Not a click: a click starts inline text editing, which holds re-rendering back until it ends.
await page.evaluate( () => {
	const c = window.refraction.documents.getCurrent().container;
	const heads = [];
	const walk = ( k ) => k.children?.forEach( ( x ) => ( 'heading' === x.model.get( 'widgetType' ) ? heads.push( x ) : walk( x ) ) );
	walk( c );
	window.$e.run( 'document/elements/settings', { container: heads[ 0 ], settings: { title: 'Changed heading', title_color: '#ff0000' } } );
} );
await page.waitForTimeout( 1500 );
const after = await preview.evaluate( () => {
	const h = [ ...document.querySelectorAll( '.refraction-widget-heading .refraction-heading-title' ) ];
	return { first: h[ 0 ]?.textContent.trim(), firstColor: getComputedStyle( h[ 0 ] ).color, second: h[ 1 ]?.textContent.trim(), secondColor: getComputedStyle( h[ 1 ] ).color };
} );
check( 'edit', 'a changed title and colour show in that heading only', 'Changed heading' === after.first && 'rgb(255, 0, 0)' === after.firstColor && 'Heading 0b' === after.second && 'rgb(255, 0, 0)' !== after.secondColor, JSON.stringify( after ) );

const childrenRead = await page.evaluate( () => {
	const view = window.refraction.documents.getCurrent().container.children[ 0 ].view;
	return view.serializeData().elements?.length;
} );
check( 'edit', "a container's template can still read its children", 2 === childrenRead, `children ${ childrenRead }` );

check( 'console', 'no JavaScript errors', ! errors.length, errors.slice( 0, 3 ).join( ' | ' ) );

await browser.close();
wp( [ 'post', 'delete', pageId, '--force' ] );
console.log( failures ? `\n${ failures } check(s) failed` : '\nall editor speed checks passed' );
process.exit( failures ? 1 : 0 );

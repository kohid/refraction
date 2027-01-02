#!/usr/bin/env node
/**
 * Presses that come early, and a Copy button over a control (0.228.2). SQLite test site, Chromium.
 * - A widget's script is fetched after the page loaded. Here those files are held back for 2 seconds, like on a slow
 *   host: a press made meanwhile must happen once the script is there, one time, and the last press of a widget wins.
 * - A design's Copy button leaves the corner where it would cover a button of the design.
 *
 * Usage: node scripts/check-early-press.mjs [--site /tmp/rf-ep-site] [--port 8998]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-ep-site' );
const PORT = arg( 'port', '8998' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 500 ) }` }` );
};
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

function findChromium() {
	if ( process.env.CHROMIUM ) {
		return process.env.CHROMIUM;
	}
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

function wp( args ) {
	try {
		return execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } );
	} catch ( e ) {
		throw new Error( `wp ${ args.join( ' ' ).slice( 0, 120 ) } failed: ${ String( e.stderr || e.message ).slice( 0, 600 ) }` );
	}
}
const logSize = () => ( existsSync( LOG ) ? statSync( LOG ).size : 0 );
const logTail = ( from ) => ( existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( from ) : '' );
const up = async () => {
	try {
		await fetch( `${ BASE }/wp-login.php` );
		return true;
	} catch {
		return false;
	}
};

function page( title, elements ) {
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] ).trim();
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
	return { id, url: wp( [ 'post', 'list', '--post_type=page', `--post__in=${ id }`, '--field=url' ] ).trim() };
}

const widget = ( id, widgetType, settings ) => ( { id, elType: 'widget', widgetType, settings, elements: [] } );
const box = ( id, elements, settings = {} ) => ( { id, elType: 'container', isInner: false, settings: { content_width: 'full', ...settings }, elements } );
const tabs = ( key ) => [ 1, 2, 3 ].map( ( n ) => ( { _id: `${ key }${ n }`, tab_title: `Tab ${ n }`, tab_content: `Words ${ n }` } ) );

let server = null;
const from = logSize();

try {
	if ( ! await up() ) {
		server = spawn( 'php', [ '-S', `127.0.0.1:${ PORT }`, '-t', WPDIR ], { stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } } );
		for ( let i = 0; i < 40 && ! await up(); i++ ) {
			await sleep( 250 );
		}
	}

	const { url } = page( 'Early press', [
		box( 'ep1', [ widget( 'eptabs', 'tabs', { tabs: tabs( 'a' ) } ) ] ),
		box( 'ep2', [ widget( 'eptog', 'toggle', { tabs: tabs( 'b' ) } ) ] ),
		box( 'ep3', [ widget( 'epbtn', 'button', { text: 'Send', link: { url: '#sent' } } ) ] ),
		// The code's own Copy button stands in the corner the design's Copy button wants.
		box( 'ep4', [ widget( 'epcode', 'refraction-code-highlight', { code: 'let a = 1;', copy_to_clipboard: 'yes' } ) ], { rf_copy: 'yes', rf_copy_show: 'always', padding: { unit: 'px', top: '0', right: '0', bottom: '40', left: '0', isLinked: false } } ),
		box( 'ep5', [ widget( 'eptext', 'heading', { title: 'Nothing in the way' } ) ], { rf_copy: 'yes', rf_copy_show: 'always', min_height: { unit: 'px', size: 160 } } ),
	] );
	const browser = await chromium.launch( { executablePath: findChromium() } );

	for ( const width of [ 1280, 390 ] ) {
		const ctx = await browser.newContext( { viewport: { width, height: 900 } } );
		const p = await ctx.newPage();
		const errors = [];
		p.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await p.route( /chunks\/(tabs|toggle)[^/]*\.js/, async ( route ) => {
			await sleep( 2000 );
			await route.continue();
		} );
		await p.goto( url, { waitUntil: 'domcontentloaded' } );
		await p.waitForFunction( () => window.refractionFrontend?.elementsHandler );
		await sleep( 150 );

		const title = ( id, n ) => `[data-id="${ id }"] .refraction-tab-title[data-tab="${ n }"]:visible`;
		const open = ( id, n ) => p.locator( title( id, n ) ).first().evaluate( ( e ) => e.classList.contains( 'refraction-active' ) );
		await p.locator( title( 'eptabs', 2 ) ).first().click();
		await p.locator( title( 'eptabs', 3 ) ).first().click();
		await p.locator( title( 'eptog', 2 ) ).first().click();
		check( `${ width }`, 'the scripts are not there yet when it is pressed', ! await open( 'eptabs', 3 ) && ! await open( 'eptog', 2 ) );
		await sleep( 2600 );
		check( `${ width }`, 'tabs: the last early press happens when the script arrives', await open( 'eptabs', 3 ) && ! await open( 'eptabs', 2 ) );
		check( `${ width }`, 'toggle: it opens once, not open and closed again', await open( 'eptog', 2 ) );
		await p.locator( title( 'eptog', 2 ) ).first().click();
		await sleep( 500 );
		check( `${ width }`, 'after that a press is one press', ! await open( 'eptog', 2 ) );

		const over = await p.evaluate( () => [ ...document.querySelectorAll( '.rf-dcopy' ) ].map( ( copy ) => {
			const a = copy.getBoundingClientRect();
			const own = copy.parentElement.querySelector( '.refraction-code__copy' )?.getBoundingClientRect();
			return { place: copy.dataset.place, at: [ a.left, a.top, a.right, a.bottom ].map( Math.round ), own: own && [ own.left, own.top, own.right, own.bottom ].map( Math.round ), covers: !! own && a.left < own.right && a.right > own.left && a.top < own.bottom && a.bottom > own.top };
		} ) );
		check( `${ width }`, 'the Copy button leaves the code\'s own Copy button free', 2 === over.length && ! over[ 0 ].covers && over[ 0 ].own, JSON.stringify( over ) );
		check( `${ width }`, '...and stays in its corner when nothing is there', 'top-end' === over[ 1 ]?.place, JSON.stringify( over ) );
		check( `${ width }`, 'no script errors', 0 === errors.length, errors.join() );
		await ctx.close();
	}

	await browser.close();
	const log = logTail( from ).split( '\n' ).filter( ( line ) => /refraction/i.test( line ) && /PHP/.test( line ) );
	check( 'php', 'nothing in the PHP error log', 0 === log.length, log.join( ' | ' ) );
} finally {
	server?.kill();
}

console.log( failures ? `\n${ failures } check(s) failed` : '\nall early press checks passed' );
process.exit( failures ? 1 : 0 );

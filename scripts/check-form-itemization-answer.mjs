#!/usr/bin/env node
/**
 * Itemization answer check (0.161.0, SQLite test site, Chromium): a line can show the field's answer beside its text,
 * "Sq ft (3000 - 3499 sq ft)" for a dropdown, "Duration (3 hours)" or "Duration (25/hour) × 3" for a number. Panel,
 * Edit Mode (shows at once, and its color), the site, and a 390 px touch phone.
 *
 * Usage: node scripts/check-form-itemization-answer.mjs [--site /tmp/rf-ia-site] [--port 8968] [--shots /tmp/form-itemization-answer-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = dirname( fileURLToPath( import.meta.url ) );
const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-ia-site' );
const PORT = arg( 'port', '8968' );
const SHOTS = arg( 'shots', '/tmp/form-itemization-answer-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );
const SEED = join( HERE, 'fixtures/form-builder-seed.php' );
const BUILDER = `${ BASE }/wp-admin/admin.php?page=refraction-builder`;

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) { failures++; }
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 500 ) }` }` );
};
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

function findChromium() {
	if ( process.env.CHROMIUM ) { return process.env.CHROMIUM; }
	const root = '/opt/pw-browsers';
	if ( ! existsSync( root ) ) { return undefined; }
	for ( const d of readdirSync( root ).filter( ( x ) => /^chromium-\d+$/.test( x ) ).sort().reverse() ) {
		for ( const sub of [ 'chrome-linux64/chrome', 'chrome-linux/chrome' ] ) {
			if ( existsSync( join( root, d, sub ) ) ) { return join( root, d, sub ); }
		}
	}
	return undefined;
}

function wp( args, env = {} ) {
	try {
		return execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', env: { ...process.env, ...env }, stdio: [ 'ignore', 'pipe', 'pipe' ] } );
	} catch ( e ) {
		throw new Error( `wp ${ args.join( ' ' ).slice( 0, 120 ) } failed: ${ String( e.stderr || e.message ).slice( 0, 600 ) }` );
	}
}
const seed = ( action, spec = {} ) => {
	const out = wp( [ 'eval-file', SEED ], { FB_ACTION: action, FB_SPEC: JSON.stringify( spec ) } );
	return JSON.parse( out.slice( out.indexOf( '{' ) ) );
};
const logSize = () => ( existsSync( LOG ) ? statSync( LOG ).size : 0 );
const logTail = ( from ) => ( existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( from ) : '' );
const up = async () => { try { await fetch( `${ BASE }/wp-login.php` ); return true; } catch { return false; } };

async function login( browser ) {
	const ctx = await browser.newContext( { viewport: { width: 1500, height: 1000 } } );
	const page = await ctx.newPage();
	await page.goto( `${ BASE }/wp-login.php` );
	await page.fill( '#user_login', 'admin' );
	await page.fill( '#user_pass', 'admin' );
	await Promise.all( [ page.waitForURL( /wp-admin/, { timeout: 120000 } ), page.click( '#wp-submit' ) ] );
	return page;
}

// Each row: its classes, its text and amount.
const rowsOf = ( loc ) => loc.locator( '.rfb-it-row' ).evaluateAll( ( els ) => els.map( ( r ) => ( r.querySelector( 'dt' ).textContent + ' ' + r.querySelector( 'dd' ).textContent ).replace( /\s+/g, ' ' ).trim() ) );

async function main() {
	if ( ! existsSync( join( WPDIR, 'wp-config.php' ) ) ) { throw new Error( `no WordPress at ${ WPDIR }; run scripts/setup-menu-test-site.sh` ); }
	mkdirSync( SHOTS, { recursive: true } );

	let server;
	if ( ! ( await up() ) ) {
		server = spawn( 'php', [ '-S', `127.0.0.1:${ PORT }`, '-t', WPDIR ], { stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } } );
		for ( let i = 0; i < 50 && ! ( await up() ); i++ ) { await sleep( 200 ); }
	}

	const logStart = logSize();
	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];
	const watch = ( p, label ) => p.on( 'pageerror', ( e ) => errors.push( `[${ label }] ${ e.message }` ) );
	const RED = 'rgb(200, 0, 0)';
	const LONG = '4000 - 4499 sq ft with a finished basement and a loft over the garage';

	try {
		wp( [ 'rewrite', 'structure', '/%postname%/', '--hard' ] );
		wp( [ 'transient', 'delete', '--all' ] );
		const page = await login( browser );
		watch( page, 'editor' );
		await page.goto( BUILDER );
		const newHref = await page.locator( 'a:has-text("New form")' ).first().getAttribute( 'href' );
		await page.goto( newHref, { timeout: 120000 } );
		await page.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '.refraction-panel-category' ) && Object.keys( refraction.widgetsCache.heading?.controls || {} ).length, null, { timeout: 120000 } );
		await page.waitForTimeout( 2000 );

		await page.evaluate( ( long ) => {
			const add = ( container, model ) => $e.run( 'document/elements/create', { container, model, options: { edit: false } } );
			const root = refraction.getPreviewContainer();
			const box = add( root, { elType: 'container', settings: { flex_direction: 'column' } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-select', settings: { field_label: 'Sq Ft', field_key: 'sqft', field_options: 'a|2000 - 2499 sq ft\nb|3000 - 3499 sq ft\nc|' + long, option_extras: [ { _id: 'p1', choice: 'a', price: 35 }, { _id: 'p2', choice: 'b', price: 45 }, { _id: 'p3', choice: 'c', price: 60 } ] } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-number', settings: { field_label: 'Duration', field_key: 'hours', field_min: 0, stepper: 'yes', affix_text: 'Hour' } } );
			add( box, { elType: 'widget', widgetType: 'rfb-itemization', settings: { title: 'Your quote', show_subtotal: '', show_total: '', answer_color: '#c80000', lines: [
				{ _id: 'a1', source: 'choices', field: 'sqft', split: 'one', label: 'Sq ft', answer: 'answer' },
				{ _id: 'a2', source: 'number', field: 'hours', rate: 25, label: 'Duration', answer: 'answer', answer_words: 'hours' },
				{ _id: 'a3', source: 'number', field: 'hours', rate: 25, label: 'Duration (25/hour)', answer: 'times' },
				{ _id: 'a4', source: 'number', field: 'hours', rate: 25, label: 'Time', answer: 'answer' },
				{ _id: 'a5', source: 'choices', field: 'sqft', split: 'one', label: 'Size' },
			] } } );
		}, LONG );
		await page.waitForTimeout( 3000 );
		await page.evaluate( () => $e.run( 'navigator/close' ) ).catch( () => {} );

		const preview = page.frameLocator( '#refraction-preview-iframe' );
		const pf = ( key ) => preview.locator( `[data-rfb-key="${ key }"]` );
		const items = preview.locator( '.rfb-itemization' );
		const visible = ( id ) => page.locator( `.refraction-control-lines .refraction-repeater-row-controls.editable .refraction-control-${ id }:visible` ).count().then( ( n ) => n >= 1 );
		const setLine = ( i, changes ) => page.evaluate( ( [ n, c ] ) => {
			const el = refraction.getPreviewContainer().children[ 0 ].children[ 2 ];
			const lines = el.settings.get( 'lines' ).toJSON();
			Object.assign( lines[ n ], c );
			$e.run( 'document/elements/settings', { container: el, settings: { lines } } );
		}, [ i, changes ] );

		// ------------------------------------------------------------ the panel
		await page.evaluate( () => {
			const c = refraction.getPreviewContainer().children[ 0 ].children[ 2 ];
			$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
		} );
		await page.waitForTimeout( 900 );
		const row = ( n ) => page.locator( '.refraction-control-lines .refraction-repeater-row-item-title' ).nth( n );
		await row( 0 ).click();
		await page.waitForTimeout( 500 );
		check( 'panel', 'a dropdown\'s line (one line for the field): Answer beside the text', await visible( 'answer' ) );
		const sel = ( id ) => page.locator( `.refraction-control-lines .refraction-repeater-row-controls.editable select[data-setting="${ id }"]` );
		await sel( 'answer' ).selectOption( '' );
		await page.waitForTimeout( 400 );
		check( 'panel', 'Words after the number only while the answer is In brackets', ! await visible( 'answer_words' ) );
		await sel( 'answer' ).selectOption( 'answer' );
		await page.waitForTimeout( 400 );
		await page.screenshot( { path: join( SHOTS, 'panel-choices.png' ) } );
		await row( 1 ).click();
		await page.waitForTimeout( 500 );
		check( 'panel', 'a number line: Answer beside the text and the words after the number', await visible( 'answer' ) && await visible( 'answer_words' ) );
		await page.screenshot( { path: join( SHOTS, 'panel-number.png' ) } );
		await row( 4 ).click();
		await page.waitForTimeout( 500 );
		await sel( 'split' ).selectOption( 'each' );
		await page.waitForTimeout( 400 );
		check( 'panel', 'a line for each picked choice has no Answer (each pick is its answer)', ! await visible( 'answer' ) );
		await sel( 'split' ).selectOption( 'one' );
		await page.waitForTimeout( 400 );
		await sel( 'source' ).selectOption( 'fee' );
		await page.waitForTimeout( 400 );
		check( 'panel', 'a fixed fee has no Answer', ! await visible( 'answer' ) );
		await sel( 'source' ).selectOption( 'choices' );
		await page.waitForTimeout( 400 );
		await sel( 'field' ).selectOption( 'sqft' ).catch( () => {} );
		await page.waitForTimeout( 600 );

		// ------------------------------------------------------------ Edit Mode
		await pf( 'sqft' ).locator( 'select' ).selectOption( 'b' );
		// From empty the first + gives the lowest number (0).
		const plus = pf( 'hours' ).locator( '[data-rfb-step="1"]' );
		for ( let i = 0; i < 4; i++ ) { await plus.click(); await page.waitForTimeout( 150 ); }
		await page.waitForTimeout( 700 );
		const eRows = await rowsOf( items );
		check( 'edit mode', 'Sq ft (3000 - 3499 sq ft) $45.00', eRows.includes( 'Sq ft (3000 - 3499 sq ft) $45.00' ), eRows.join( ' / ' ) );
		check( 'edit mode', 'Duration (3 hours) $75.00', eRows.includes( 'Duration (3 hours) $75.00' ), eRows.join( ' / ' ) );
		check( 'edit mode', 'Duration (25/hour) × 3 $75.00', eRows.includes( 'Duration (25/hour) × 3 $75.00' ), eRows.join( ' / ' ) );
		check( 'edit mode', 'no words given: the field\'s own (Time (3 Hour))', eRows.includes( 'Time (3 Hour) $75.00' ), eRows.join( ' / ' ) );
		check( 'edit mode', 'a line with no answer is as before (Size $45.00)', eRows.includes( 'Size $45.00' ), eRows.join( ' / ' ) );
		const color = await items.locator( '.rfb-it-answer' ).first().evaluate( ( s ) => getComputedStyle( s ).color );
		check( 'edit mode', 'the answer\'s color shows', RED === color, color );
		await items.screenshot( { path: join( SHOTS, 'editor-itemization.png' ) } );
		await setLine( 4, { answer: 'answer' } );
		await page.waitForTimeout( 1200 );
		check( 'edit mode', 'choosing an answer shows at once (Size (3000 - 3499 sq ft))', ( await rowsOf( items ) ).includes( 'Size (3000 - 3499 sq ft) $45.00' ), ( await rowsOf( items ) ).join( ' / ' ) );
		await setLine( 4, { show_text: '' } );
		await page.waitForTimeout( 1200 );
		check( 'edit mode', 'text hidden: the answer alone, no brackets', ( await rowsOf( items ) ).includes( '3000 - 3499 sq ft $45.00' ), ( await rowsOf( items ) ).join( ' / ' ) );

		await page.evaluate( async () => {
			const container = refraction.settings.page.getEditedView().getContainer();
			await $e.run( 'document/elements/settings', { container, settings: { post_title: 'Answer quote', rfb_min_seconds: 0, rfb_hourly_limit: 0 } } );
		} );
		await page.evaluate( () => $e.run( 'document/save/publish' ) );
		await page.waitForTimeout( 3500 );
		const docId = await page.evaluate( () => refraction.config.document.id );
		const map = JSON.parse( wp( [ 'eval', 'echo wp_json_encode( get_option( "refraction_fb_editor_forms" ) );' ] ) || '{}' );
		const slug = Object.keys( map ).find( ( k ) => map[ k ] === docId );

		// ------------------------------------------------------------ the site, desktop
		const formPage = seed( 'page', { title: 'Answer quote', slug: 'answer-quote', content: `[refraction_form collection="${ slug }"]` } );
		const vctx = await browser.newContext( { viewport: { width: 1100, height: 1200 }, reducedMotion: 'reduce' } );
		const v = await vctx.newPage();
		watch( v, 'visitor' );
		await v.goto( formPage.url );
		await v.waitForSelector( 'form[data-rfb-form]' );
		const f = ( key ) => v.locator( `form [data-rfb-key="${ key }"]` );
		const it = v.locator( 'form .rfb-itemization' );
		await f( 'sqft' ).locator( 'select' ).selectOption( 'a' );
		await f( 'hours' ).locator( 'input' ).first().fill( '2' );
		await v.waitForTimeout( 400 );
		const rows = await rowsOf( it );
		check( 'site', 'Sq ft (2000 - 2499 sq ft) $35.00', rows.includes( 'Sq ft (2000 - 2499 sq ft) $35.00' ), rows.join( ' / ' ) );
		check( 'site', 'Duration (2 hours) $50.00 and Duration (25/hour) × 2 $50.00', rows.includes( 'Duration (2 hours) $50.00' ) && rows.includes( 'Duration (25/hour) × 2 $50.00' ), rows.join( ' / ' ) );
		await f( 'sqft' ).locator( 'select' ).selectOption( 'b' );
		await v.waitForTimeout( 300 );
		check( 'site', 'another choice: the answer follows', ( await rowsOf( it ) ).includes( 'Sq ft (3000 - 3499 sq ft) $45.00' ), ( await rowsOf( it ) ).join( ' / ' ) );
		const sc = await it.locator( '.rfb-it-answer' ).first().evaluate( ( s ) => getComputedStyle( s ).color );
		check( 'site', 'the answer\'s color on the site', RED === sc, sc );
		await it.screenshot( { path: join( SHOTS, 'site-itemization.png' ) } );
		await vctx.close();

		// ------------------------------------------------------------ phone (touch)
		const pctx = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } );
		const ph = await pctx.newPage();
		watch( ph, 'phone' );
		await ph.goto( formPage.url );
		await ph.waitForSelector( 'form[data-rfb-form]' );
		await ph.locator( 'form [data-rfb-key="sqft"] select' ).selectOption( 'c' );
		await ph.locator( 'form [data-rfb-key="hours"] input' ).first().fill( '1' );
		await ph.locator( 'form [data-rfb-key="hours"] [data-rfb-step="1"]' ).tap();
		await ph.waitForTimeout( 400 );
		const pit = ph.locator( 'form .rfb-itemization' );
		const prow = await rowsOf( pit );
		check( 'phone', '1 and a tap on plus: Duration (25/hour) × 2 $50.00; the long answer is there', prow.includes( 'Duration (25/hour) × 2 $50.00' ) && prow.some( ( r ) => r.includes( long( LONG ) ) ), prow.join( ' / ' ) );
		check( 'phone', 'the long answer wraps inside the box; the price stays on screen; nothing wider than the screen', await ph.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ) && await pit.evaluate( ( box ) => {
			const b = box.getBoundingClientRect();
			return Array.from( box.querySelectorAll( '.rfb-it-row' ) ).every( ( r ) => r.querySelector( 'dd' ).getBoundingClientRect().right <= b.right + 1 && r.querySelector( 'dt' ).getBoundingClientRect().right <= b.right + 1 );
		} ) );
		await pit.scrollIntoViewIfNeeded();
		await ph.screenshot( { path: join( SHOTS, 'phone.png' ), fullPage: true } );
		await pctx.close();
	} catch ( e ) {
		failures++;
		console.log( 'FAIL  script / ' + ( e.stack || e.message ).slice( 0, 900 ) );
	} finally {
		check( 'console', 'no JavaScript errors in the browser', errors.length === 0, errors.join( ' || ' ) );
		const log = logTail( logStart );
		check( 'php', 'nothing in the PHP error log', ! /(Fatal error|Parse error|Warning|Notice|Deprecated)/.test( log ), log.slice( 0, 800 ) );
		await browser.close();
		if ( server ) { server.kill(); }
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall itemization answer checks passed' );
	process.exit( failures ? 1 : 0 );
}

const long = ( s ) => s.slice( 0, 20 );

main();

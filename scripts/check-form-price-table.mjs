#!/usr/bin/env node
/**
 * Price table and Itemization text lines check (0.155.0, SQLite test site, Chromium): a Number field with a price for
 * each number (1 Full Bath 0, 2 Full Bath 30 ... 5 Full Bath 90, then on by the last step), the price beside the label
 * following the number; the Itemization with its title or total hidden, and lines of words alone or a field's answer
 * (email, phone, date) with no price.
 *
 * Panel, Edit Mode, the site (desktop) with the Total amount and the server's total, and a 390 px touch phone.
 *
 * Usage: node scripts/check-form-price-table.mjs [--site /tmp/rf-pt-site] [--port 8966] [--shots /tmp/form-price-table-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { openGroup } from './lib/panel-groups.mjs';

const HERE = dirname( fileURLToPath( import.meta.url ) );
const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-pt-site' );
const PORT = arg( 'port', '8966' );
const SHOTS = arg( 'shots', '/tmp/form-price-table-shots' );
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

const tag = ( name ) => `[refraction-tag id="t${ Math.random().toString( 16 ).slice( 2, 9 ) }" name="${ name }" settings="%7B%7D"]`;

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
	const TABLE = '1|0\n2|30\n3|50\n4|70\n5|90';
	const LONG = 'a.very.long.address.for.testing@example-company.co.uk';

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

		await page.evaluate( () => {
			const add = ( container, model ) => $e.run( 'document/elements/create', { container, model, options: { edit: false } } );
			const root = refraction.getPreviewContainer();
			const box = add( root, { elType: 'container', settings: { flex_direction: 'column' } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-number', settings: { field_label: 'Full Bath', field_key: 'baths', field_min: 1, default_value: '1', stepper: 'yes', stepper_look: 'boxed', affix_text: 'Full Bath', unit_price_shown: 'yes' } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-email', settings: { field_label: 'Email', field_key: 'email' } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-phone', settings: { field_label: 'Phone', field_key: 'phone' } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-date', settings: { field_label: 'Date', field_key: 'day' } } );
			add( box, { elType: 'widget', widgetType: 'rfb-itemization', settings: { show_title: '', title: 'Itemization', show_subtotal: '', lines: [
				{ _id: 'l1', source: 'choices', field: 'baths', split: 'each' },
				{ _id: 'l2', source: 'info', label: 'Your details', bold: 'yes' },
				{ _id: 'l3', source: 'info', field: 'email' },
				{ _id: 'l4', source: 'info', field: 'phone', label: 'Mobile' },
				{ _id: 'l5', source: 'info', field: 'day', show_empty: 'yes' },
			] } } );
			add( box, { elType: 'widget', widgetType: 'rfb-itemization', settings: { title: 'Contact', show_total: '', show_subtotal: '', lines: [ { _id: 'm1', source: 'info', field: 'email' } ] } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-total', settings: { field_label: 'Total amount', field_key: 'total', total_source: 'prices' } } );
			add( root, { elType: 'widget', widgetType: 'rfb-submit', settings: { text: 'Book' } } );
		} );
		await page.waitForTimeout( 2500 );

		const preview = page.frameLocator( '#refraction-preview-iframe' );
		const pf = ( key ) => preview.locator( `[data-rfb-key="${ key }"]` );
		const visible = ( id ) => page.locator( `.refraction-control-${ id }:visible` ).count().then( ( n ) => n === 1 );

		// ------------------------------------------------------------ the panel
		await pf( 'baths' ).locator( 'label' ).first().click();
		await page.waitForTimeout( 800 );
		await openGroup( page, 'Words and price' );
		await page.waitForTimeout( 400 );
		check( 'panel', 'Number: Price offers the same price for each, or a price for each number', await visible( 'price_by' ) && await visible( 'unit_price' ) && ! ( await visible( 'price_table' ) ), String( await page.locator( '.refraction-control-price_by select option' ).allTextContents() ) );
		await page.evaluate( ( t ) => {
			const el = refraction.getPreviewContainer().children[ 0 ].children[ 0 ];
			$e.run( 'document/elements/settings', { container: el, settings: { price_by: 'table', price_table: t } } );
		}, TABLE );
		await page.waitForTimeout( 1500 );
		check( 'panel', 'a price for each number: the table and Past the last row show, Price for each hides; Show the price and Currency stay', await visible( 'price_table' ) && await visible( 'price_after' ) && ! ( await visible( 'unit_price' ) ) && await visible( 'unit_price_shown' ) && await visible( 'currency_choice' ) );
		await page.screenshot( { path: join( SHOTS, 'panel-price-table.png' ) } );

		// ------------------------------------------------------------ Edit Mode
		const label = () => pf( 'baths' ).locator( 'label .rfb-unit-price' ).textContent().then( ( t ) => t.trim() );
		check( 'edit mode', 'the price of the number in the box (1 Full Bath: $0.00) beside the label', '$0.00' === await label(), await label() );
		// The Navigator lies over the right edge of the preview, where the plus button is: close it first.
		await page.evaluate( () => $e.run( 'navigator/close' ) ).catch( () => {} );
		await page.waitForTimeout( 400 );
		await pf( 'baths' ).locator( '[data-rfb-step="1"]' ).click();
		await pf( 'baths' ).locator( '[data-rfb-step="1"]' ).click();
		await page.waitForTimeout( 600 );
		check( 'edit mode', 'plus twice: 3 Full Bath shows $50.00', '$50.00' === await label(), await label() );
		const items = preview.locator( '.rfb-itemization' );
		const editRows = await rowsOf( items.nth( 0 ) );
		check( 'edit mode', 'the Itemization: 3 Full Bath $50.00, the words alone, the answers with a dash while empty', editRows.includes( '3 Full Bath $50.00' ) && editRows.includes( 'Your details' ) && editRows.includes( 'Email —' ) && editRows.includes( 'Mobile —' ) && editRows.includes( 'Date —' ) && editRows.includes( 'Total $50.00' ), editRows.join( ' / ' ) );
		check( 'edit mode', 'title hidden on the first; the second has its title and no total line', 0 === await items.nth( 0 ).locator( '.rfb-it-title' ).count() && 'Contact' === await items.nth( 1 ).locator( '.rfb-it-title' ).textContent() && 0 === await items.nth( 1 ).locator( '.rfb-it-total' ).count() );
		await page.evaluate( () => {
			const el = refraction.getPreviewContainer().children[ 0 ].children[ 4 ];
			$e.run( 'document/elements/settings', { container: el, settings: { show_title: 'yes', title: 'Your quote' } } );
		} );
		await page.waitForTimeout( 1500 );
		check( 'edit mode', 'switching the title on shows it at once', 'Your quote' === await items.nth( 0 ).locator( '.rfb-it-title' ).textContent().catch( () => '' ) );
		await page.evaluate( () => {
			const el = refraction.getPreviewContainer().children[ 0 ].children[ 4 ];
			$e.run( 'document/elements/settings', { container: el, settings: { show_title: '' } } );
		} );
		await page.waitForTimeout( 1200 );
		await preview.locator( '.rfb-itemization' ).nth( 0 ).screenshot( { path: join( SHOTS, 'editor-itemization.png' ) } );
		await pf( 'baths' ).screenshot( { path: join( SHOTS, 'editor-number.png' ) } );
		await page.evaluate( async () => {
			const container = refraction.settings.page.getEditedView().getContainer();
			await $e.run( 'document/elements/settings', { container, settings: { post_title: 'Bath quote', rfb_min_seconds: 0, rfb_hourly_limit: 0 } } );
		} );
		await page.evaluate( () => $e.run( 'document/save/publish' ) );
		await page.waitForTimeout( 3500 );
		const docId = await page.evaluate( () => refraction.config.document.id );
		const map = JSON.parse( wp( [ 'eval', 'echo wp_json_encode( get_option( "refraction_fb_editor_forms" ) );' ] ) || '{}' );
		const slug = Object.keys( map ).find( ( k ) => map[ k ] === docId );
		const def = seed( 'definition', { collection: slug } );
		const bf = def.fields.find( ( x ) => 'baths' === x.key ) || {};
		check( 'save', 'the collection keeps the price table (number, price) and Past the last row', JSON.stringify( bf.unit_prices ) === '[[1,0],[2,30],[3,50],[4,70],[5,90]]' && 'step' === bf.unit_prices_after && true === bf.priced && null === bf.unit_price, JSON.stringify( [ bf.unit_prices, bf.unit_prices_after, bf.unit_price ] ) );

		// ------------------------------------------------------------ the public form, desktop
		const formPage = seed( 'page', { title: 'Bath quote', slug: 'bath-quote', content: `[refraction_form collection="${ slug }"]` } );
		const vctx = await browser.newContext( { viewport: { width: 1100, height: 1400 }, reducedMotion: 'reduce' } );
		const v = await vctx.newPage();
		watch( v, 'visitor' );
		await v.goto( formPage.url );
		await v.waitForSelector( 'form[data-rfb-form]' );
		const f = ( key ) => v.locator( `form [data-rfb-key="${ key }"]` );
		const it = v.locator( 'form .rfb-itemization' );
		await f( 'baths' ).locator( '[data-rfb-step="1"]' ).click();
		await v.waitForTimeout( 300 );
		check( 'site', '2 Full Bath: $30.00 beside the label and in the Itemization', '$30.00' === ( await f( 'baths' ).locator( '.rfb-unit-price' ).textContent() ).trim() && ( await rowsOf( it.nth( 0 ) ) ).includes( '2 Full Bath $30.00' ), ( await rowsOf( it.nth( 0 ) ) ).join( ' / ' ) );
		check( 'site', 'answers not given yet: no line, except the one shown before it is answered', ! ( await rowsOf( it.nth( 0 ) ) ).some( ( r ) => r.startsWith( 'Email' ) ) && ( await rowsOf( it.nth( 0 ) ) ).includes( 'Date —' ) );
		await f( 'baths' ).locator( 'input.rfb-num-input' ).fill( '7' );
		await f( 'email' ).locator( 'input' ).fill( 'ann@example.com' );
		await f( 'phone' ).locator( 'input:not([type=hidden])' ).first().fill( '07700 900123' );
		// The date opens the form's own calendar: set the day through it, as a pick would.
		await f( 'day' ).locator( 'input[data-rfb-picker]' ).evaluate( ( el ) => el._flatpickr ? el._flatpickr.setDate( '2027-03-14', true ) : ( ( el.value = '2027-03-14' ), el.dispatchEvent( new Event( 'change', { bubbles: true } ) ) ) );
		await v.waitForTimeout( 300 );
		const rows = await rowsOf( it.nth( 0 ) );
		// 7 is two past the last row: 90 + 2 × 20 = 130.
		check( 'site', 'past the last row it keeps adding the last step: 7 Full Bath $130.00', rows.includes( '7 Full Bath $130.00' ) && rows.includes( 'Total $130.00' ), rows.join( ' / ' ) );
		check( 'site', 'the answers show as text lines with no price, and are not counted', rows.includes( 'Email ann@example.com' ) && rows.some( ( r ) => r.startsWith( 'Mobile' ) && r.includes( '900123' ) ) && rows.includes( 'Date 14 March 2027' ) && rows.includes( 'Your details' ), rows.join( ' / ' ) );
		check( 'site', 'the second Itemization: its title, the email, no total', 'Contact' === await it.nth( 1 ).locator( '.rfb-it-title' ).textContent() && ( await rowsOf( it.nth( 1 ) ) ).join( '|' ) === 'Email ann@example.com', ( await rowsOf( it.nth( 1 ) ) ).join( ' / ' ) );
		check( 'site', 'the Total amount agrees', '$130.00' === ( await f( 'total' ).locator( '.rfb-total-amount' ).textContent() ).trim(), await f( 'total' ).locator( '.rfb-total-amount' ).textContent() );
		await v.screenshot( { path: join( SHOTS, 'site.png' ), fullPage: true } );
		await Promise.all( [ v.waitForLoadState( 'load' ), v.click( 'button.rfb-submit' ) ] );
		await sleep( 800 );
		const rec = seed( 'latest', { collection: slug } ).record;
		const vals = rec && rec.values;
		check( 'submit', 'the server works out the same total (130.00)', vals && vals.total === '130.00' && String( vals.baths ) === '7', JSON.stringify( vals ) );
		await vctx.close();

		// ------------------------------------------------------------ phone (touch)
		const pctx = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } );
		const ph = await pctx.newPage();
		watch( ph, 'phone' );
		await ph.goto( formPage.url );
		await ph.waitForSelector( 'form[data-rfb-form]' );
		const pfield = ( key ) => ph.locator( `form [data-rfb-key="${ key }"]` );
		await pfield( 'baths' ).locator( '[data-rfb-step="1"]' ).tap();
		await pfield( 'baths' ).locator( '[data-rfb-step="1"]' ).tap();
		await pfield( 'email' ).locator( 'input' ).fill( LONG );
		await ph.waitForTimeout( 300 );
		const prow = await rowsOf( ph.locator( 'form .rfb-itemization' ).nth( 0 ) );
		check( 'phone', 'taps on plus: 3 Full Bath $50.00', prow.includes( '3 Full Bath $50.00' ), prow.join( ' / ' ) );
		check( 'phone', 'a long email wraps inside the box; nothing is wider than the screen', await ph.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ) && await ph.locator( 'form .rfb-itemization' ).nth( 0 ).evaluate( ( box ) => Array.from( box.querySelectorAll( 'dd' ) ).every( ( dd ) => dd.getBoundingClientRect().right <= box.getBoundingClientRect().right + 1 ) ) );
		check( 'phone', 'the answer wraps, never the field\'s name (Email stays on one line)', await ph.locator( 'form .rfb-itemization' ).nth( 0 ).locator( '.rfb-it-row.is-info dt', { hasText: 'Email' } ).evaluate( ( dt ) => dt.getClientRects().length === 1 && dt.getBoundingClientRect().height < 30 ) );
		await ph.locator( 'form .rfb-itemization' ).nth( 0 ).scrollIntoViewIfNeeded();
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

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall price table checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

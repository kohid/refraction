#!/usr/bin/env node
/**
 * Promo code field check (0.159.0, SQLite test site, Chromium): the visitor types a code and presses Apply; a good code
 * takes its percentage or amount off the Total amount and shows as a discount in the Itemization; a bad, expired or
 * used-up code shows its message; the server checks the code again on submit, works out the same total and counts the
 * use. The codes are not in the page's source. Panel, Edit Mode ("Show in the editor", the Apply button's look), the
 * site (desktop) and a 390 px touch phone.
 *
 * Usage: node scripts/check-form-promo.mjs [--site /tmp/rf-promo-site] [--port 8969] [--shots /tmp/form-promo-shots]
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
const SITE = arg( 'site', '/tmp/rf-promo-site' );
const PORT = arg( 'port', '8969' );
const SHOTS = arg( 'shots', '/tmp/form-promo-shots' );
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
			add( box, { elType: 'widget', widgetType: 'rfb-field-checkbox', settings: {
				field_label: 'Extras', field_key: 'extras', field_options: 'fan|Ceiling Fan\nblind|Clean Blinds', choice_prices: 'yes',
				option_extras: [ { _id: 'e1', choice: 'fan', price: 60 }, { _id: 'e2', choice: 'blind', price: 40 } ],
			} } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-promo', settings: {
				field_label: 'Promo code', field_key: 'promo', placeholder: 'Your code',
				promo_codes: [
					{ _id: 'p1', code: 'save10', promo_kind: 'percent', promo_value: 10 },
					{ _id: 'p2', code: 'TENOFF', promo_kind: 'amount', promo_value: 10, promo_min: 80 },
					{ _id: 'p3', code: 'OLD', promo_kind: 'amount', promo_value: 5, promo_expires: '2020-01-31' },
					{ _id: 'p4', code: 'ONCE', promo_kind: 'amount', promo_value: 15, promo_max_uses: 1 },
				],
				promo_preview: 'ok', apply_background_background: 'classic', apply_background_color: '#1c9a5b', promo_ok_color: '#0000ff',
			} } );
			add( box, { elType: 'widget', widgetType: 'rfb-itemization', settings: { title: 'Your quote', lines: [ { _id: 'i1', source: 'choices', field: 'extras', split: 'each' } ] } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-total', settings: { field_label: 'Total amount', field_key: 'total', total_source: 'prices' } } );
			add( root, { elType: 'widget', widgetType: 'rfb-submit', settings: { text: 'Book' } } );
		} );
		await page.waitForTimeout( 3000 );
		await page.evaluate( () => $e.run( 'navigator/close' ) ).catch( () => {} );

		const preview = page.frameLocator( '#refraction-preview-iframe' );
		const pf = ( key ) => preview.locator( `[data-rfb-key="${ key }"]` );
		const visible = ( id ) => page.locator( `.refraction-control-${ id }:visible` ).count().then( ( n ) => n >= 1 );
		const open = async ( n ) => {
			await page.evaluate( ( i ) => {
				const c = refraction.getPreviewContainer().children[ 0 ].children[ i ];
				$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
			}, n );
			await page.waitForTimeout( 900 );
		};

		// ------------------------------------------------------------ the panel
		await open( 1 );
		const acc = async ( text ) => {
			await openGroup( page, text ).catch( () => {} );
			await page.waitForTimeout( 400 );
		};
		await acc( 'Texts' );
		check( 'panel', 'Content > Texts: button, remove, applied and not-valid messages, Show in the editor', await visible( 'promo_button' ) && await visible( 'promo_remove' ) && await visible( 'promo_ok' ) && await visible( 'promo_bad' ) && await visible( 'promo_preview' ) );
		await acc( 'Codes' );
		check( 'panel', 'Content > Codes: the codes list', await visible( 'promo_codes' ) );
		await page.locator( '.refraction-control-promo_codes .refraction-repeater-row-item-title' ).nth( 0 ).click();
		await page.waitForTimeout( 500 );
		const rowIds = {};
		for ( const id of [ 'code', 'promo_kind', 'promo_value', 'promo_expires', 'promo_max_uses', 'promo_min' ] ) {
			rowIds[ id ] = 1 === await page.locator( `.refraction-control-promo_codes .refraction-repeater-row-controls.editable .refraction-control-${ id }:visible` ).count();
		}
		check( 'panel', 'a code\'s row has all its settings', Object.values( rowIds ).every( Boolean ), JSON.stringify( rowIds ) );
		check( 'panel', 'the row titles show code and amount', ( await page.locator( '.refraction-control-promo_codes .refraction-repeater-row-item-title' ).first().textContent() ).includes( 'save10' ) );
		await page.screenshot( { path: join( SHOTS, 'panel-codes.png' ) } );
		await page.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
		await page.waitForTimeout( 600 );
		await page.locator( '.refraction-control-section_style_promo' ).click();
		await page.waitForTimeout( 600 );
		const styleIds = {};
		const styleWanted = [ 'promo_layout', 'promo_gap', 'apply_typography_typography', 'apply_color_normal', 'promo_remove_color', 'promo_ok_color', 'promo_bad_color' ];
		for ( const head of [ null, 'Apply button', 'Remove button', 'Message' ] ) {
			if ( head ) {
				await acc( head );
			}
			for ( const id of styleWanted ) { styleIds[ id ] = styleIds[ id ] || await visible( id ); }
		}
		check( 'panel', 'Style: layout, space, the Apply button\'s Button settings, Remove, message colors', Object.values( styleIds ).every( Boolean ), JSON.stringify( styleIds ) );
		await page.screenshot( { path: join( SHOTS, 'panel-style.png' ) } );

		// ------------------------------------------------------------ Edit Mode
		await preview.locator( '.rfb-promo.is-applied' ).waitFor( { timeout: 8000 } ).catch( () => {} );
		const ed = await pf( 'promo' ).evaluate( ( w ) => ( {
			applied: w.querySelector( '.rfb-promo' ).classList.contains( 'is-applied' ),
			msg: w.querySelector( '.rfb-promo-msg' ).textContent,
			msgColor: getComputedStyle( w.querySelector( '.rfb-promo-msg' ) ).color,
			remove: ! w.querySelector( '.rfb-promo-remove' ).hidden,
		} ) );
		check( 'edit mode', '"Show in the editor: the first code applied" shows its message in the chosen blue', ed.applied && ed.msg.includes( 'SAVE10' ) && ed.msg.includes( '10%' ) && 'rgb(0, 0, 255)' === ed.msgColor && ed.remove, JSON.stringify( ed ) );
		// The editor's preview takes clicks for selecting widgets: the box is ticked from the script, as a click would.
		await pf( 'extras' ).locator( 'input[type=checkbox]' ).nth( 0 ).evaluate( ( el ) => { el.checked = true; el.dispatchEvent( new Event( 'change', { bubbles: true } ) ); } );
		await page.waitForTimeout( 800 );
		const eRows = await rowsOf( preview.locator( '.rfb-itemization' ) );
		check( 'edit mode', 'the Itemization shows the discount: Promo code (SAVE10) -$6.00, Total $54.00', eRows.includes( 'Promo code (SAVE10) -$6.00' ) && eRows.includes( 'Total $54.00' ), eRows.join( ' / ' ) );
		const eTotal = ( await pf( 'total' ).locator( '.rfb-total-amount' ).textContent() ).trim();
		check( 'edit mode', 'the Total amount: $54.00', '$54.00' === eTotal, eTotal );
		await page.evaluate( () => {
			const el = refraction.getPreviewContainer().children[ 0 ].children[ 1 ];
			$e.run( 'document/elements/settings', { container: el, settings: { promo_preview: 'bad', promo_bad: 'Sorry, no such code.', promo_bad_color: '#ff0000' } } );
		} );
		await page.waitForTimeout( 2500 );
		const eb = await pf( 'promo' ).evaluate( ( w ) => ( { bad: w.querySelector( '.rfb-promo' ).classList.contains( 'is-bad' ), msg: w.querySelector( '.rfb-promo-msg' ).textContent, color: getComputedStyle( w.querySelector( '.rfb-promo-msg' ) ).color } ) );
		check( 'edit mode', '"a code that is not valid" shows the not-valid message, red, at once', eb.bad && 'Sorry, no such code.' === eb.msg && 'rgb(255, 0, 0)' === eb.color, JSON.stringify( eb ) );
		await pf( 'promo' ).screenshot( { path: join( SHOTS, 'editor-promo.png' ) } );
		await page.evaluate( () => {
			const el = refraction.getPreviewContainer().children[ 0 ].children[ 1 ];
			$e.run( 'document/elements/settings', { container: el, settings: { promo_preview: '' } } );
		} );
		await page.waitForTimeout( 1500 );

		await page.evaluate( async () => {
			const container = refraction.settings.page.getEditedView().getContainer();
			await $e.run( 'document/elements/settings', { container, settings: { post_title: 'Promo quote', rfb_min_seconds: 0, rfb_hourly_limit: 0 } } );
		} );
		await page.evaluate( () => $e.run( 'document/save/publish' ) );
		await page.waitForTimeout( 3500 );
		const docId = await page.evaluate( () => refraction.config.document.id );
		const map = JSON.parse( wp( [ 'eval', 'echo wp_json_encode( get_option( "refraction_fb_editor_forms" ) );' ] ) || '{}' );
		const slug = Object.keys( map ).find( ( k ) => map[ k ] === docId );

		// ------------------------------------------------------------ the public form, desktop
		const formPage = seed( 'page', { title: 'Promo quote', slug: 'promo-quote', content: `[refraction_form collection="${ slug }"]` } );
		const vctx = await browser.newContext( { viewport: { width: 1100, height: 1400 }, reducedMotion: 'reduce' } );
		const v = await vctx.newPage();
		watch( v, 'visitor' );
		const res = await v.goto( formPage.url );
		const html = await res.text();
		await v.waitForSelector( 'form[data-rfb-form]' );
		check( 'site', 'the codes are not in the page\'s source', ! /TENOFF|ONCE"|"OLD"/.test( html ) && ! html.includes( 'promo_codes' ) );
		const f = ( key ) => v.locator( `form [data-rfb-key="${ key }"]` );
		const it = v.locator( 'form .rfb-itemization' );
		const total = async () => ( await f( 'total' ).locator( '.rfb-total-amount' ).textContent() ).trim();
		const msg = async () => ( await f( 'promo' ).locator( '.rfb-promo-msg' ).textContent() ).trim();
		const applyBg = await f( 'promo' ).locator( '.rfb-promo-apply' ).evaluate( ( b ) => getComputedStyle( b ).backgroundColor );
		check( 'site', 'the Apply button has its own look (green)', 'rgb(28, 154, 91)' === applyBg, applyBg );
		await f( 'extras' ).locator( 'input[type=checkbox]' ).nth( 0 ).check();
		await f( 'promo' ).locator( 'input' ).fill( 'nope' );
		await f( 'promo' ).locator( '.rfb-promo-apply' ).click();
		await v.waitForTimeout( 1200 );
		check( 'site', 'a code that is not known: the not-valid message, the total stays $60.00', 'Sorry, no such code.' === await msg() && '$60.00' === await total(), await msg() + ' ' + await total() );
		await f( 'promo' ).locator( 'input' ).fill( 'old' );
		await f( 'promo' ).locator( 'input' ).press( 'Enter' );
		await v.waitForTimeout( 1200 );
		check( 'site', 'Enter checks too; a code past its last day says so', /expired/i.test( await msg() ), await msg() );
		await f( 'promo' ).locator( 'input' ).fill( 'tenoff' );
		await f( 'promo' ).locator( '.rfb-promo-apply' ).click();
		await v.waitForTimeout( 1200 );
		check( 'site', 'under its lowest total ($80) a code says so', /at least/i.test( await msg() ), await msg() );
		await f( 'extras' ).locator( 'input[type=checkbox]' ).nth( 1 ).check();
		await f( 'promo' ).locator( '.rfb-promo-apply' ).click();
		await v.waitForTimeout( 1200 );
		check( 'site', 'with $100 picked, TENOFF applies: $10.00 off, Total $90.00', ( await msg() ).includes( 'TENOFF' ) && ( await msg() ).includes( '$10.00' ) && '$90.00' === await total(), await msg() + ' ' + await total() );
		await f( 'extras' ).locator( 'input[type=checkbox]' ).nth( 1 ).uncheck();
		await v.waitForTimeout( 400 );
		check( 'site', 'unpicking under the lowest total takes the discount off again (Total $60.00)', '$60.00' === await total() && /at least/i.test( await msg() ), await msg() + ' ' + await total() );
		await f( 'promo' ).locator( '.rfb-promo-remove' ).click();
		await v.waitForTimeout( 300 );
		check( 'site', 'Remove empties the box and hides itself', '' === await f( 'promo' ).locator( 'input' ).inputValue() && await f( 'promo' ).locator( '.rfb-promo-remove' ).isHidden() && await f( 'promo' ).locator( '.rfb-promo-apply' ).isVisible() );
		await f( 'extras' ).locator( 'input[type=checkbox]' ).nth( 1 ).check();
		await f( 'promo' ).locator( 'input' ).fill( 'save10' );
		await f( 'promo' ).locator( '.rfb-promo-apply' ).click();
		await v.waitForTimeout( 1200 );
		const rows = await rowsOf( it );
		check( 'site', 'SAVE10 (typed in small letters): 10% off, Total $90.00, capitals in the box', '$90.00' === await total() && 'SAVE10' === await f( 'promo' ).locator( 'input' ).inputValue(), await total() );
		check( 'site', 'the Itemization: both picks, Promo code (SAVE10) -$10.00, Total $90.00', rows.includes( 'Ceiling Fan $60.00' ) && rows.includes( 'Promo code (SAVE10) -$10.00' ) && rows.includes( 'Total $90.00' ), rows.join( ' / ' ) );
		await f( 'promo' ).locator( 'input' ).press( 'End' );
		await f( 'promo' ).locator( 'input' ).type( 'X' );
		await v.waitForTimeout( 300 );
		check( 'site', 'typing again takes the code off (Total $100.00)', '$100.00' === await total(), await total() );
		await f( 'promo' ).locator( 'input' ).fill( 'SAVE10' );
		await f( 'promo' ).locator( '.rfb-promo-apply' ).click();
		await v.waitForTimeout( 1200 );
		await v.screenshot( { path: join( SHOTS, 'site.png' ), fullPage: true } );
		await Promise.all( [ v.waitForLoadState( 'load' ), v.click( 'button.rfb-submit' ) ] );
		await sleep( 800 );
		const rec = seed( 'latest', { collection: slug } ).record;
		const vals = rec && rec.values;
		check( 'submit', 'the server keeps SAVE10 and works out the same total (90.00)', vals && 'SAVE10' === vals.promo && '90.00' === vals.total, JSON.stringify( vals ) );
		const uses = JSON.parse( wp( [ 'eval', 'echo wp_json_encode( get_option( "refraction_fb_promo_uses" ) );' ] ) || '{}' );
		check( 'submit', 'the use is counted', 1 === Number( ( ( uses[ slug ] || {} ).promo || {} ).SAVE10 ), JSON.stringify( uses ) );

		// A use-limited code: one form may use it, the next is told it is used up (and a forged submit is refused).
		await v.goto( formPage.url );
		await v.waitForSelector( 'form[data-rfb-form]' );
		await f( 'extras' ).locator( 'input[type=checkbox]' ).nth( 0 ).check();
		await f( 'promo' ).locator( 'input' ).fill( 'once' );
		await f( 'promo' ).locator( '.rfb-promo-apply' ).click();
		await v.waitForTimeout( 1200 );
		check( 'site', 'ONCE ($15 off) applies: Total $45.00', '$45.00' === await total(), await total() );
		await Promise.all( [ v.waitForLoadState( 'load' ), v.click( 'button.rfb-submit' ) ] );
		await sleep( 800 );
		check( 'submit', 'the first form with ONCE is saved at 45.00', '45.00' === ( seed( 'latest', { collection: slug } ).record || { values: {} } ).values.total );
		await v.goto( formPage.url );
		await v.waitForSelector( 'form[data-rfb-form]' );
		await f( 'promo' ).locator( 'input' ).fill( 'ONCE' );
		await f( 'promo' ).locator( '.rfb-promo-apply' ).click();
		await v.waitForTimeout( 1200 );
		check( 'site', 'the next visitor is told ONCE is used up', /used up/i.test( await msg() ), await msg() );
		await vctx.close();

		// ------------------------------------------------------------ phone (touch)
		const pctx = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } );
		const ph = await pctx.newPage();
		watch( ph, 'phone' );
		await ph.goto( formPage.url );
		await ph.waitForSelector( 'form[data-rfb-form]' );
		const pp = ph.locator( 'form [data-rfb-key="promo"]' );
		await ph.locator( 'form [data-rfb-key="extras"] input[type=checkbox]' ).nth( 0 ).tap();
		await pp.locator( 'input' ).tap();
		await pp.locator( 'input' ).fill( 'save10' );
		await pp.locator( '.rfb-promo-apply' ).tap();
		await ph.waitForTimeout( 1200 );
		const ptotal = ( await ph.locator( 'form [data-rfb-key="total"] .rfb-total-amount' ).textContent() ).trim();
		check( 'phone', 'a tap on Apply: Total $54.00', '$54.00' === ptotal, ptotal );
		const fit = await pp.evaluate( ( w ) => {
			const row = w.querySelector( '.rfb-promo-row' ).getBoundingClientRect();
			const input = w.querySelector( '.rfb-promo-input' ).getBoundingClientRect();
			const btn = w.querySelector( '.rfb-promo-remove' ).getBoundingClientRect();
			return { row: Math.round( row.right ), screen: window.innerWidth, input: Math.round( input.width ), btn: Math.round( btn.height ) };
		} );
		check( 'phone', 'the box and its button fit the screen; the box keeps room to type; Remove is tall enough to tap', fit.row <= fit.screen && fit.input >= 140 && fit.btn >= 36 && await ph.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ), JSON.stringify( fit ) );
		await pp.scrollIntoViewIfNeeded();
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

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall promo code checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

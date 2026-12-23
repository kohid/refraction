#!/usr/bin/env node
/**
 * Form arrange check (0.154.0, SQLite test site, Chromium): Place the parts yourself on Choice tiles and image cards
 * (name, picture or icon, price, line of text, badge, number field on a grid of nine places), Hide the checkbox or
 * radio circle, a Number field's price for each and words beside the number ("2 Full Bath"), and the Tool Tip's
 * Opens from (the whole box) and Opens on (hover, or click or tap).
 *
 * Panel, Edit Mode (the places, and a place changed in the panel), the site (desktop) with the Itemization, Total
 * amount and the server's total, and a 390 px touch phone.
 *
 * Usage: node scripts/check-form-arrange.mjs [--site /tmp/rf-ar-site] [--port 8965] [--shots /tmp/form-arrange-shots]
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
const SITE = arg( 'site', '/tmp/rf-ar-site' );
const PORT = arg( 'port', '8965' );
const SHOTS = arg( 'shots', '/tmp/form-arrange-shots' );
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
const after = ( loc ) => loc.evaluate( ( el ) => getComputedStyle( el, '::after' ).content );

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
	// Where a part sits in its choice: distances from each edge and from the middle.
	const where = ( tile, part ) => Promise.all( [ tile.boundingBox(), tile.locator( part ).first().boundingBox() ] ).then( ( [ t, p ] ) => p && t ? {
		left: p.x - t.x, right: t.x + t.width - ( p.x + p.width ), top: p.y - t.y, bottom: t.y + t.height - ( p.y + p.height ),
		mid: Math.abs( ( p.x + p.width / 2 ) - ( t.x + t.width / 2 ) ),
	} : null );
	const tipShown = ( loc ) => loc.locator( '.rfb-tip-bubble' ).first().evaluate( ( el ) => getComputedStyle( el ).visibility === 'visible' );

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
			const box = add( root, { elType: 'container', settings: { flex_direction: 'column', flex_gap: { unit: 'px', size: 24, column: '24', row: '24' } } } );
			const icon = ( value ) => ( { value, library: 'fa-solid' } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-radio', settings: { field_label: 'Cleaning', field_key: 'package', field_options: 'std|Standard\ndeep|Deep Cleaning\nmove|Move In / Out', choice_look: 'tiles', choice_columns: 3, choice_arrange: 'yes', tip_on: 'box', option_extras: [
				{ _id: 'p1', choice: 'std', price: 25, icon: icon( 'fas fa-broom' ), tip: 'Kitchen, bathrooms and floors.' },
				{ _id: 'p2', choice: 'deep', price: 60, icon: icon( 'fas fa-soap' ), text: 'Every corner', badge: 'Popular' },
				{ _id: 'p3', choice: 'move', price: 90, icon: icon( 'fas fa-truck' ) },
			] } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-checkbox', settings: { field_label: 'Extras', field_key: 'extras', field_options: 'today|I need this cleaning today!\nsun|Sunday Service', choice_look: 'images', choice_columns: 2, ch_name_radio_hide: 'yes', choice_arrange: 'yes', arrange_name: 'top-left', arrange_price: 'top-right', arrange_media: 'middle-center', arrange_qty: 'bottom-center', tip_on: 'box', tip_open: 'click', option_extras: [
				{ _id: 'e1', choice: 'today', price: 25, qty: 'yes', qty_max: 3, icon: icon( 'fas fa-calendar-check' ), tip: 'Add $25' },
				{ _id: 'e2', choice: 'sun', price: 15, icon: icon( 'fas fa-sun' ) },
			] } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-radio', settings: { field_label: 'How often', field_key: 'often', field_options: 'once|Once\nweekly|Weekly', ch_name_radio_hide: 'yes' } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-number', settings: { field_label: 'Bathrooms', field_key: 'baths', field_min: 0, stepper: 'yes', stepper_look: 'boxed', affix_text: 'Full Bath', unit_price: 25, unit_price_shown: 'yes' } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-number', settings: { field_label: 'Rooms', field_key: 'rooms', field_min: 0, affix_text: 'Room', affix_side: 'left', unit_price: 10, unit_price_shown: '' } } );
			add( box, { elType: 'widget', widgetType: 'rfb-itemization', settings: { title: 'Itemization', lines: [ { _id: 'l1', source: 'choices', split: 'each' } ] } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-total', settings: { field_label: 'Total amount', field_key: 'total', total_source: 'prices' } } );
			add( root, { elType: 'widget', widgetType: 'rfb-submit', settings: { text: 'Book' } } );
		} );
		await page.waitForTimeout( 2500 );

		const preview = page.frameLocator( '#refraction-preview-iframe' );
		const pf = ( key ) => preview.locator( `[data-rfb-key="${ key }"]` );
		const visible = ( id ) => page.locator( `.refraction-control-${ id }:visible` ).count().then( ( n ) => n === 1 );

		// ------------------------------------------------------------ the panel
		await pf( 'package' ).locator( '.rfb-check' ).nth( 2 ).locator( '.rfb-opt-label' ).click();
		await page.waitForTimeout( 800 );
		check( 'panel', 'Choice (one) tiles: Place the parts yourself, a place for each part', await visible( 'choice_arrange' ) && await visible( 'arrange_media' ) && await visible( 'arrange_name' ) && await visible( 'arrange_price' ) && await visible( 'arrange_text' ) && await visible( 'arrange_badge' ) && ! ( await visible( 'arrange_qty' ) ) );
		const places = await page.locator( '.refraction-control-arrange_price select option' ).allTextContents();
		check( 'panel', 'nine places and Hidden', places.length === 10 && places[ 0 ] === 'Top left' && places[ 9 ] === 'Hidden', places.join( '|' ) );
		check( 'panel', 'Hide the checkbox or radio circle is not offered for tiles (they show a dot)', ! ( await visible( 'ch_name_radio_hide' ) ) );
		await page.screenshot( { path: join( SHOTS, 'panel-arrange.png' ) } );
		// Choices keep their Tool Tip settings in Choice details (0.157.0).
		await page.locator( '.refraction-control-section_choice_details' ).click();
		await page.waitForTimeout( 400 );
		check( 'panel', 'Tool Tip: Opens from and Opens on', await visible( 'tip_on' ) && await visible( 'tip_open' ) );
		await page.screenshot( { path: join( SHOTS, 'panel-tooltip.png' ) } );
		await pf( 'often' ).click();
		await page.waitForTimeout( 800 );
		check( 'panel', 'a list offers Hide the checkbox or radio circle on the Content tab', await visible( 'ch_name_radio_hide' ) );
		await pf( 'baths' ).locator( 'label' ).first().click();
		await page.waitForTimeout( 800 );
		// The Number's Content groups its settings; open "Words and price".
		await openGroup( page, 'Words and price' );
		await page.waitForTimeout( 400 );
		const numberControls = {};
		for ( const id of [ 'affix_text', 'affix_side', 'unit_price', 'unit_price_shown', 'currency_choice' ] ) { numberControls[ id ] = await visible( id ); }
		check( 'panel', 'Number: words beside the number, its side, price for each, show the price, currency', Object.values( numberControls ).every( Boolean ), JSON.stringify( numberControls ) );
		await page.screenshot( { path: join( SHOTS, 'panel-number.png' ) } );

		// ------------------------------------------------------------ Edit Mode
		await pf( 'package' ).evaluate( ( el ) => el.querySelectorAll( 'input:checked' ).forEach( ( i ) => { i.checked = false; } ) );
		const tile = pf( 'package' ).locator( '.rfb-check' ).nth( 0 );
		const nm = await where( tile, '.rfb-opt-label' );
		const pr = await where( tile, '.rfb-opt-price' );
		const ic = await where( tile, '.rfb-opt-icon' );
		check( 'edit mode', 'the name sits at the top in the middle', nm && nm.mid < 4 && nm.top < 30, JSON.stringify( nm ) );
		check( 'edit mode', 'the price sits at the bottom left', pr && pr.left < 24 && pr.bottom < 24, JSON.stringify( pr ) );
		check( 'edit mode', 'the icon sits at the bottom right', ic && ic.right < 24 && ic.bottom < 24, JSON.stringify( ic ) );
		const tx = await where( pf( 'package' ).locator( '.rfb-check' ).nth( 1 ), '.rfb-opt-text' );
		check( 'edit mode', 'the line of text sits in the middle', tx && tx.mid < 4 && tx.top > 20 && tx.bottom > 20, JSON.stringify( tx ) );
		await pf( 'package' ).screenshot( { path: join( SHOTS, 'editor-tiles.png' ) } );
		const card = pf( 'extras' ).locator( '.rfb-check' ).nth( 0 );
		check( 'edit mode', 'image cards: no checkbox square beside the name', 'none' === await card.locator( '.rfb-opt-label' ).evaluate( ( el ) => getComputedStyle( el, '::before' ).display ) );
		const cn = await where( card, '.rfb-opt-label' );
		const cp = await where( card, '.rfb-opt-price' );
		const cq = await where( card, '.rfb-opt-qty' );
		check( 'edit mode', 'image cards: name top left, price top right, number field at the bottom in the middle', cn && cn.left < 36 && cn.top < 24 && cp && cp.right < 36 && cp.top < 24 && cq && cq.mid < 4 && cq.bottom < 24, JSON.stringify( [ cn, cp, cq ] ) );
		await pf( 'extras' ).screenshot( { path: join( SHOTS, 'editor-image-cards.png' ) } );
		check( 'edit mode', 'a list without the radio circles', 0 === await pf( 'often' ).locator( 'input[type=radio]' ).first().evaluate( ( el ) => Number( getComputedStyle( el ).opacity ) ) );
		const bathText = await pf( 'baths' ).locator( '.rfb-num-text' ).boundingBox();
		const bathNum = await pf( 'baths' ).locator( '.rfb-num-input' ).boundingBox();
		check( 'edit mode', 'Full Bath sits right of the number, inside the box between minus and plus', bathText && bathNum && bathText.x >= bathNum.x + bathNum.width - 1 && ( await pf( 'baths' ).locator( '.rfb-count .rfb-num-affix .rfb-num-text' ).textContent() ) === 'Full Bath' );
		check( 'edit mode', 'the price each beside the label; hidden when switched off', ( await pf( 'baths' ).locator( 'label .rfb-unit-price' ).textContent() ).trim() === '$25.00 each' && 0 === await pf( 'rooms' ).locator( '.rfb-unit-price' ).count() );
		const roomText = await pf( 'rooms' ).locator( '.rfb-num-text' ).boundingBox();
		const roomNum = await pf( 'rooms' ).locator( '.rfb-num-input' ).boundingBox();
		check( 'edit mode', 'Room sits left of the number', roomText && roomNum && roomText.x + roomText.width <= roomNum.x + 1 );
		await pf( 'baths' ).screenshot( { path: join( SHOTS, 'editor-number.png' ) } );
		// A place changed in the panel shows at once.
		await page.evaluate( () => {
			const el = refraction.getPreviewContainer().children[ 0 ].children[ 0 ];
			$e.run( 'document/elements/settings', { container: el, settings: { arrange_name: 'bottom-right', arrange_media: 'top-left' } } );
		} );
		await page.waitForTimeout( 1500 );
		const nm2 = await where( pf( 'package' ).locator( '.rfb-check' ).nth( 0 ), '.rfb-opt-label' );
		const ic2 = await where( pf( 'package' ).locator( '.rfb-check' ).nth( 0 ), '.rfb-opt-icon' );
		check( 'edit mode', 'moving the name to the bottom right and the icon to the top left shows at once', nm2 && nm2.right < 24 && nm2.bottom < 24 && ic2 && ic2.left < 36 && ic2.top < 24, JSON.stringify( [ nm2, ic2 ] ) );
		await pf( 'package' ).screenshot( { path: join( SHOTS, 'editor-tiles-moved.png' ) } );
		await page.evaluate( () => {
			const el = refraction.getPreviewContainer().children[ 0 ].children[ 0 ];
			$e.run( 'document/elements/settings', { container: el, settings: { arrange_name: 'top-center', arrange_media: 'bottom-right' } } );
		} );
		await page.waitForTimeout( 1200 );
		await page.evaluate( async () => {
			const container = refraction.settings.page.getEditedView().getContainer();
			await $e.run( 'document/elements/settings', { container, settings: { post_title: 'Arrange quote', rfb_min_seconds: 0, rfb_hourly_limit: 0 } } );
		} );
		await page.evaluate( () => $e.run( 'document/save/publish' ) );
		await page.waitForTimeout( 3500 );
		const docId = await page.evaluate( () => refraction.config.document.id );
		const map = JSON.parse( wp( [ 'eval', 'echo wp_json_encode( get_option( "refraction_fb_editor_forms" ) );' ] ) || '{}' );
		const slug = Object.keys( map ).find( ( k ) => map[ k ] === docId );
		const def = seed( 'definition', { collection: slug } );
		const field = ( key ) => def.fields.find( ( f ) => f.key === key ) || {};
		check( 'save', 'the collection keeps the places, the number price and words, the tooltip modes', field( 'package' ).arrange && field( 'package' ).arrange.price === 'bottom-left' && field( 'extras' ).arrange.qty === 'bottom-center' && field( 'baths' ).unit_price === 25 && field( 'baths' ).priced === true && field( 'rooms' ).affix_side === 'left' && field( 'extras' ).tip_open === 'click' && field( 'package' ).tip_on === 'box', JSON.stringify( [ field( 'package' ).arrange, field( 'baths' ).unit_price, field( 'extras' ).tip_open ] ) );

		// ------------------------------------------------------------ the public form, desktop
		const formPage = seed( 'page', { title: 'Arrange quote', slug: 'arrange-quote', content: `[refraction_form collection="${ slug }"]` } );
		const vctx = await browser.newContext( { viewport: { width: 1100, height: 1400 }, reducedMotion: 'reduce' } );
		const v = await vctx.newPage();
		watch( v, 'visitor' );
		await v.goto( formPage.url );
		await v.waitForSelector( 'form[data-rfb-form]' );
		const f = ( key ) => v.locator( `form [data-rfb-key="${ key }"]` );
		const std = f( 'package' ).locator( '.rfb-check' ).nth( 0 );
		await std.hover( { position: { x: 20, y: 60 } } );
		await v.waitForTimeout( 250 );
		check( 'site', 'whole box, hover: pointing anywhere on the choice shows its tooltip', await tipShown( std ) );
		await v.mouse.move( 5, 5 );
		await v.waitForTimeout( 250 );
		check( 'site', 'and moving away hides it', ! ( await tipShown( std ) ) );
		const today = f( 'extras' ).locator( '.rfb-check' ).nth( 0 );
		await today.hover( { position: { x: 30, y: 80 } } );
		await v.waitForTimeout( 250 );
		check( 'site', 'click mode: pointing does not show it', ! ( await tipShown( today ) ) );
		await today.locator( '.rfb-opt-label' ).click();
		await v.waitForTimeout( 250 );
		check( 'site', 'a click on the box shows it and still picks the choice', await tipShown( today ) && await today.locator( 'input[type=checkbox]' ).isChecked() );
		await v.locator( 'body' ).click( { position: { x: 5, y: 5 } } );
		await v.waitForTimeout( 250 );
		check( 'site', 'a click elsewhere closes it', ! ( await tipShown( today ) ) );
		await std.locator( '.rfb-opt-label' ).click();
		await f( 'often' ).locator( 'label' ).filter( { hasText: 'Weekly' } ).click();
		check( 'site', 'the picked list choice without its circle is bold', '700' === await f( 'often' ).locator( '.rfb-check' ).nth( 1 ).evaluate( ( el ) => getComputedStyle( el ).fontWeight ) );
		const plus = f( 'baths' ).locator( '[data-rfb-step="1"]' );
		// The first press gives the lowest number (0), then one more each.
		await plus.click();
		await plus.click();
		await plus.click();
		await f( 'rooms' ).locator( '.rfb-num-text' ).click();
		check( 'site', 'a click on the words types in the number', await v.evaluate( () => document.activeElement.classList.contains( 'rfb-num-input' ) ) );
		await v.keyboard.type( '3' );
		await v.waitForTimeout( 300 );
		const rows = await rowsOf( v.locator( 'form .rfb-itemization' ) );
		// 25 (Standard) + 25 (today) + 2 × 25 + 3 × 10 = 130
		check( 'site', 'the Itemization lists 2 Full Bath and Room 3 with their prices', rows.includes( '2 Full Bath $50.00' ) && rows.includes( 'Room 3 $30.00' ) && rows.includes( 'Total $130.00' ), rows.join( ' / ' ) );
		check( 'site', 'the Total amount agrees', ( await f( 'total' ).locator( '.rfb-total-amount' ).textContent() ) === '$130.00', await f( 'total' ).locator( '.rfb-total-amount' ).textContent() );
		await v.screenshot( { path: join( SHOTS, 'site.png' ), fullPage: true } );
		await Promise.all( [ v.waitForLoadState( 'load' ), v.click( 'button.rfb-submit' ) ] );
		await sleep( 800 );
		const rec = seed( 'latest', { collection: slug } ).record;
		const vals = rec && rec.values;
		check( 'submit', 'the server works out the same total (130.00)', vals && vals.total === '130.00' && String( vals.baths ) === '2', JSON.stringify( vals ) );
		await vctx.close();

		// ------------------------------------------------------------ phone (touch)
		const pctx = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } );
		const ph = await pctx.newPage();
		watch( ph, 'phone' );
		await ph.goto( formPage.url );
		await ph.waitForSelector( 'form[data-rfb-form]' );
		const pfield = ( key ) => ph.locator( `form [data-rfb-key="${ key}"]` );
		check( 'phone', 'nothing is wider than the screen', await ph.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ) );
		const ptile = pfield( 'package' ).locator( '.rfb-check' ).nth( 0 );
		// On a narrow tile a part that does not fit beside another moves under it: none overlap, none leave the choice.
		const clashes = await ph.locator( 'form .rfb-check.is-arranged' ).evaluateAll( ( labels ) => labels.flatMap( ( label, n ) => {
			const t = label.getBoundingClientRect();
			const parts = Array.from( label.querySelectorAll( '.rfb-arr-cell > *, :scope > .rfb-opt-tip .rfb-tip-trigger' ) ).map( ( el ) => [ el.className, el.getBoundingClientRect() ] ).filter( ( [ , r ] ) => r.width && r.height );
			const out = [];
			parts.forEach( ( [ a, r ], i ) => {
				if ( r.left < t.left - 1 || r.right > t.right + 1 ) { out.push( `${ n }: ${ a } leaves the choice` ); }
				parts.slice( i + 1 ).forEach( ( [ b, q ] ) => {
					if ( r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1 ) { out.push( `${ n }: ${ a } over ${ b }` ); }
				} );
			} );
			return out;
		} ) );
		check( 'phone', 'on narrow choices no part covers another or leaves the choice', ! clashes.length, clashes.join( '; ' ) );
		await ptile.scrollIntoViewIfNeeded();
		await ptile.locator( '.rfb-opt-label' ).tap();
		await ph.waitForTimeout( 300 );
		const bubble = await ptile.locator( '.rfb-tip-bubble' ).boundingBox();
		check( 'phone', 'a tap on the choice opens its tooltip inside the screen', await tipShown( ptile ) && bubble && bubble.x >= 0 && bubble.x + bubble.width <= 390, JSON.stringify( bubble ) );
		await pfield( 'baths' ).locator( '[data-rfb-step="1"]' ).tap();
		await pfield( 'baths' ).locator( '[data-rfb-step="1"]' ).tap();
		const nb = await pfield( 'baths' ).locator( '.rfb-num-affix' ).boundingBox();
		check( 'phone', 'the number box with its words fits', nb && nb.x >= 0 && nb.x + nb.width <= 390 && ( await pfield( 'baths' ).locator( '.rfb-num-input' ).inputValue() ) === '1', JSON.stringify( nb ) );
		await pfield( 'package' ).scrollIntoViewIfNeeded();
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

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall form arrange checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

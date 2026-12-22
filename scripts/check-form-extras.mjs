#!/usr/bin/env node
/**
 * Form extras check (0.153.0, SQLite test site, Chromium): Dropdown prices (shown, or counted but hidden), a number
 * field on a choice (Choices (many) tiles), the Tool Tip section of every field and a choice's own tooltip, and the
 * Itemization widget (choice lines, a number times a rate, a fee, a promo, subtotal and total).
 *
 * Panel: the new settings are where they belong (Dropdown > Choice prices / Show the prices; Tool Tip with one empty
 * paragraph; Choice details > Number field and Tooltip; Itemization only in a Form page's panel).
 * Edit Mode: the prices, the tooltip trigger and bubble, the steppers and the Itemization lines show and follow picks.
 * Site (desktop and a 390 px phone with touch): tooltips open by hover, tap and keyboard and stay on the screen; the
 * number field picks and counts the choice; the Itemization and the Total agree; the server stores the choice once
 * per count and works out the same total.
 *
 * Usage: node scripts/check-form-extras.mjs [--site /tmp/rf-fx-site] [--port 8961] [--shots /tmp/form-extras-shots]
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
const SITE = arg( 'site', '/tmp/rf-fx-site' );
const PORT = arg( 'port', '8961' );
const SHOTS = arg( 'shots', '/tmp/form-extras-shots' );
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
	const TIP = 'Add $30. Does NOT include other extras like the oven.';

	try {
		wp( [ 'rewrite', 'structure', '/%postname%/', '--hard' ] );
		wp( [ 'transient', 'delete', '--all' ] );
		const page = await login( browser );
		watch( page, 'editor' );

		// An ordinary page's panel does not offer the Itemization.
		const plain = seed( 'page', { title: 'Plain page', slug: 'plain-page', content: '' } );
		await page.goto( `${ BASE }/wp-admin/post.php?post=${ plain.id }&action=refraction`, { timeout: 120000 } );
		await page.waitForFunction( () => window.refraction && refraction.widgetsCache, null, { timeout: 120000 } );
		const offered = await page.evaluate( () => ( refraction.widgetsCache[ 'rfb-itemization' ] || {} ).show_in_panel );
		check( 'panel', 'Itemization is not offered on an ordinary page', ! offered, String( offered ) );

		await page.goto( BUILDER );
		const newHref = await page.locator( 'a:has-text("New form")' ).first().getAttribute( 'href' );
		await page.goto( newHref, { timeout: 120000 } );
		await page.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '.refraction-panel-category' ) && Object.keys( refraction.widgetsCache.heading?.controls || {} ).length, null, { timeout: 120000 } );
		await page.waitForTimeout( 2000 );
		check( 'panel', 'Itemization is offered on a Form page', await page.evaluate( () => !! ( refraction.widgetsCache[ 'rfb-itemization' ] || {} ).show_in_panel ) );

		await page.evaluate( ( TIP ) => {
			const add = ( container, model ) => $e.run( 'document/elements/create', { container, model, options: { edit: false } } );
			const root = refraction.getPreviewContainer();
			const box = add( root, { elType: 'container', settings: { flex_direction: 'column', flex_gap: { unit: 'px', size: 24, column: '24', row: '24' } } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-text', settings: { field_label: 'Your name', field_key: 'who', tip_paras: [ { _id: 'p1', text: 'As on your booking.' }, { _id: 'p2', text: 'We use it on the invoice.' } ] } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-select', settings: { field_label: 'Bedrooms', field_key: 'bedrooms', field_options: 'four|Four Bedroom\nfive|Five Bedroom', option_extras: [ { _id: 'b1', choice: 'four', price: 220 }, { _id: 'b2', choice: 'five', price: 264 } ] } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-select', settings: { field_label: 'Size', field_key: 'size', field_options: 'small|1000 - 1499 sq ft\nmid|1500 - 1999 sq ft', choice_prices: '', option_extras: [ { _id: 's1', choice: 'small', price: 10 }, { _id: 's2', choice: 'mid', price: 20 } ], tip_paras: [ { _id: 't1', text: 'Living area only.' } ], tip_trigger: 'Which size?', tip_icon: 'none' } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-number', settings: { field_label: 'Hours', field_key: 'hours', field_min: 0 } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-checkbox', settings: { field_label: 'Extras', field_key: 'extras', field_options: 'fridge|Inside the fridge\noven|Inside the oven\nblinds|Blinds', choice_look: 'tiles', choice_columns: 3, option_extras: [
				{ _id: 'x1', choice: 'fridge', price: 30, qty: 'yes', qty_max: 5, tip: TIP, icon: { value: 'fas fa-snowflake', library: 'fa-solid' } },
				{ _id: 'x2', choice: 'oven', price: 25, icon: { value: 'fas fa-fire', library: 'fa-solid' } },
				{ _id: 'x3', choice: 'blinds', price: 12, qty: 'yes', qty_max: 9 },
			] } } );
			add( box, { elType: 'widget', widgetType: 'rfb-itemization', settings: { title: 'Itemization', lines: [
				{ _id: 'l1', source: 'choices', field: 'bedrooms', split: 'each' },
				{ _id: 'l2', source: 'choices', field: 'size', split: 'each' },
				{ _id: 'l3', source: 'number', field: 'hours', rate: 25, label: '{n} Hour @ ({rate}/hour)' },
				{ _id: 'l4', source: 'choices', field: 'extras', split: 'one', label: 'Extras', bold: 'yes' },
				{ _id: 'l5', source: 'fee', label: 'Supply Fee', note: 'Included', amount: 5 },
				{ _id: 'l6', source: 'discount', label: 'Promo', amount: 0 },
			] } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-total', settings: { field_label: 'Total amount', field_key: 'total', total_formula: '{bedrooms} + {size} + {hours} * 25 + {extras} + 5' } } );
			add( root, { elType: 'widget', widgetType: 'rfb-submit', settings: { text: 'Book' } } );
		}, TIP );
		await page.waitForTimeout( 2500 );

		const preview = page.frameLocator( '#refraction-preview-iframe' );
		const pf = ( key ) => preview.locator( `[data-rfb-key="${ key }"]` );
		const it = preview.locator( '.rfb-itemization' );

		// ------------------------------------------------------------ the panel
		await pf( 'bedrooms' ).click();
		await page.waitForTimeout( 800 );
		check( 'panel', 'Dropdown: Choice prices, Show the prices and Currency', ( await page.locator( '.refraction-control-option_extras:visible' ).count() ) === 1 && ( await page.locator( '.refraction-control-choice_prices:visible' ).count() ) === 1 && ( await page.locator( '.refraction-control-currency_choice:visible' ).count() ) === 1 );
		const dropTitles = await page.$$eval( '.refraction-control-option_extras .refraction-repeater-row-item-title', ( els ) => els.map( ( e ) => e.textContent.trim() ) );
		check( 'panel', 'Dropdown price rows name the choice and price', dropTitles.join( '|' ) === 'four (220)|five (264)', dropTitles.join( '|' ) );
		await page.locator( '.refraction-component-tab.refraction-panel-navigation-tab[data-tab="content"]' ).click().catch( () => {} );
		await page.locator( '.refraction-control-section_tooltip' ).click();
		await page.waitForTimeout( 500 );
		const paras = await page.locator( '.refraction-control-tip_paras .refraction-repeater-fields' ).count();
		check( 'panel', 'Tool Tip: one paragraph to start, Add Paragraph, trigger text, trigger icon, position', paras === 1 && ( await page.locator( '.refraction-control-tip_paras .refraction-repeater-add' ).textContent() ).includes( 'Add Paragraph' ) && ( await page.locator( '.refraction-control-tip_trigger:visible' ).count() ) === 1 && ( await page.locator( '.refraction-control-tip_icon:visible' ).count() ) === 1 && ( await page.locator( '.refraction-control-tip_position:visible select' ).count() ) === 1, `paragraphs ${ paras }` );
		await page.screenshot( { path: join( SHOTS, 'panel-tooltip.png' ) } );
		await pf( 'extras' ).click();
		await page.waitForTimeout( 800 );
		// Selecting the widget in the preview ticked the tile under the pointer: untick it again.
		await pf( 'extras' ).evaluate( ( el ) => el.querySelectorAll( 'input[type=checkbox]:checked' ).forEach( ( box ) => box.click() ) );
		// Choice details is its own section (0.157.0).
		await page.locator( '.refraction-control-section_choice_details' ).click();
		await page.waitForTimeout( 500 );
		await page.locator( '.refraction-control-option_extras .refraction-repeater-row-item-title' ).first().click();
		await page.waitForTimeout( 400 );
		check( 'panel', 'Choices (many) > Choice details: Number field, Highest number and Tooltip', ( await page.locator( '.refraction-control-option_extras .refraction-control-qty:visible' ).count() ) === 1 && ( await page.locator( '.refraction-control-option_extras .refraction-control-qty_max:visible' ).count() ) === 1 && ( await page.locator( '.refraction-control-option_extras .refraction-control-tip:visible textarea' ).count() ) === 1 );
		await page.screenshot( { path: join( SHOTS, 'panel-choice-details.png' ) } );

		// ------------------------------------------------------------ Edit Mode
		const options = await pf( 'bedrooms' ).locator( 'option' ).allTextContents();
		check( 'edit mode', 'Dropdown choices show their prices', options.slice( 1 ).join( '|' ) === 'Four Bedroom — $220.00|Five Bedroom — $264.00', options.join( '|' ) );
		const hidden = await pf( 'size' ).locator( 'option' ).allTextContents();
		check( 'edit mode', 'Show the prices off: only the names, the price still counts (data-rfb-n)', hidden.slice( 1 ).join( '|' ) === '1000 - 1499 sq ft|1500 - 1999 sq ft' && ( await pf( 'size' ).locator( 'option[data-rfb-n="20"]' ).count() ) === 1, hidden.join( '|' ) );
		check( 'edit mode', 'the label shows the info trigger; the words trigger replaces the icon', ( await pf( 'who' ).locator( 'label .rfb-tip-trigger svg' ).count() ) === 1 && ( await pf( 'size' ).locator( '.rfb-tip-words' ).textContent() ) === 'Which size?' && ( await pf( 'size' ).locator( '.rfb-tip-trigger svg' ).count() ) === 0 );
		check( 'edit mode', 'the tooltip has its two paragraphs', ( await pf( 'who' ).locator( '.rfb-tip-p' ).allTextContents() ).join( '|' ) === 'As on your booking.|We use it on the invoice.' );
		// The editor's floating panel covers the preview's left edge, where the label is: focus shows the bubble as hover does.
		await pf( 'who' ).locator( '.rfb-tip-trigger' ).focus();
		await page.waitForTimeout( 400 );
		const shownTip = await pf( 'who' ).locator( '.rfb-tip-bubble' ).evaluate( ( el ) => getComputedStyle( el ).visibility );
		check( 'edit mode', 'reaching the trigger shows the bubble', 'visible' === shownTip, shownTip );
		await preview.locator( '[data-rfb-key="who"]' ).screenshot( { path: join( SHOTS, 'editor-tooltip.png' ) } );
		await pf( 'who' ).locator( '.rfb-tip-trigger' ).blur();
		check( 'edit mode', 'the tiles show the number field and the choice tooltip', ( await pf( 'extras' ).locator( '.rfb-opt-qty' ).count() ) === 2 && ( await pf( 'extras' ).locator( '.rfb-opt-tip' ).count() ) === 1 );
		const rowsOf = ( loc ) => loc.locator( '.rfb-it-row' ).evaluateAll( ( els ) => els.map( ( r ) => ( r.querySelector( 'dt' ).textContent + ' ' + r.querySelector( 'dd' ).textContent ).replace( /\s+/g, ' ' ).trim() ) );
		const itRows = await rowsOf( it );
		check( 'edit mode', 'the Itemization shows its lines (dashes while nothing is picked), subtotal and total', itRows.length === 8 && /Bedrooms\s*—/.test( itRows[ 0 ] ) && /Supply Fee Included\s*\$5\.00/.test( itRows[ 4 ] ) && /Subtotal/.test( itRows[ 5 ] ) && /Promo\s*-\$0\.00/.test( itRows[ 6 ] ) && /Total\s*\$5\.00/.test( itRows[ 7 ] ), itRows.join( ' / ' ) );
		await pf( 'bedrooms' ).locator( 'select' ).selectOption( 'five' );
		await pf( 'extras' ).locator( '.rfb-opt-qty [data-rfb-step="1"]' ).first().click();
		await pf( 'extras' ).locator( '.rfb-opt-qty [data-rfb-step="1"]' ).first().click();
		await page.waitForTimeout( 500 );
		const itNow = ( await rowsOf( it ) ).join( ' / ' );
		check( 'edit mode', 'picking in the preview updates the Itemization (264 + fridge × 2 = 60 + 5)', /Five Bedroom\s*\$264\.00/.test( itNow ) && /Extras\s*\$60\.00/.test( itNow ) && /Total\s*\$329\.00/.test( itNow ), itNow );
		check( 'edit mode', 'the plus button ticked the tile', await pf( 'extras' ).locator( 'input[value="fridge"]' ).isChecked() );
		await page.screenshot( { path: join( SHOTS, 'editor.png' ) } );
		await preview.locator( '.rfb-itemization' ).screenshot( { path: join( SHOTS, 'editor-itemization.png' ) } );

		await page.evaluate( async () => {
			const container = refraction.settings.page.getEditedView().getContainer();
			await $e.run( 'document/elements/settings', { container, settings: { post_title: 'Cleaning quote', rfb_min_seconds: 0, rfb_hourly_limit: 0 } } );
		} );
		await page.evaluate( () => $e.run( 'document/save/publish' ) );
		await page.waitForTimeout( 3500 );
		const docId = await page.evaluate( () => refraction.config.document.id );
		const map = JSON.parse( wp( [ 'eval', 'echo wp_json_encode( get_option( "refraction_fb_editor_forms" ) );' ] ) || '{}' );
		const slug = Object.keys( map ).find( ( k ) => map[ k ] === docId );
		const def = seed( 'definition', { collection: slug } );
		const field = ( key ) => def.fields.find( ( f ) => f.key === key ) || {};
		check( 'save', 'the collection keeps the Dropdown prices, the number fields, the tooltips', field( 'bedrooms' ).priced === true && field( 'bedrooms' ).options.map( ( o ) => o.number ).join() === '220,264' && field( 'size' ).choice_prices === false && field( 'extras' ).option_extras.fridge.qty === 5 && field( 'extras' ).option_extras.fridge.tip === TIP && field( 'who' ).tip.paras.length === 2 && field( 'size' ).tip.trigger === 'Which size?', JSON.stringify( [ field( 'extras' ).option_extras, field( 'who' ).tip ] ).slice( 0, 400 ) );

		// ------------------------------------------------------------ the public form, desktop
		const formPage = seed( 'page', { title: 'Cleaning quote', slug: 'cleaning-quote', content: `[refraction_form collection="${ slug }"]` } );
		const vctx = await browser.newContext( { viewport: { width: 1100, height: 1400 }, reducedMotion: 'reduce' } );
		const v = await vctx.newPage();
		watch( v, 'visitor' );
		await v.goto( formPage.url );
		await v.waitForSelector( 'form[data-rfb-form]' );
		const f = ( key ) => v.locator( `form [data-rfb-key="${ key }"]` );
		const vit = v.locator( 'form .rfb-itemization' );
		check( 'site', 'the Itemization asks for a pick first', ( await vit.locator( '.rfb-it-empty' ).textContent() ).trim().length > 0 );
		await f( 'who' ).locator( '.rfb-tip-trigger' ).hover();
		await v.waitForTimeout( 300 );
		check( 'site', 'hover shows the field tooltip', ( await f( 'who' ).locator( '.rfb-tip-bubble' ).evaluate( ( el ) => getComputedStyle( el ).visibility ) ) === 'visible' );
		await v.mouse.move( 5, 5 );
		await f( 'who' ).locator( 'input' ).focus();
		await v.keyboard.press( 'Shift+Tab' );
		const focusedTip = await v.evaluate( () => document.activeElement.classList.contains( 'rfb-tip-trigger' ) );
		await v.keyboard.press( 'Enter' );
		check( 'site', 'the trigger is reached with the keyboard; Enter opens it, Escape closes it', focusedTip && ( await f( 'who' ).locator( '.rfb-tip.is-open' ).count() ) === 1 && ( await v.keyboard.press( 'Escape' ), ( await f( 'who' ).locator( '.rfb-tip.is-open' ).count() ) === 0 ) );
		await f( 'who' ).locator( '.rfb-tip-trigger' ).click();
		check( 'site', 'clicking the trigger in the label does not move focus to the box', await v.evaluate( () => ! document.activeElement.matches( 'input[type=text]' ) ) );
		await f( 'extras' ).locator( '.rfb-opt-tip .rfb-tip-trigger' ).click();
		await v.waitForTimeout( 200 );
		check( 'site', 'the choice tooltip opens without ticking the tile', ( await f( 'extras' ).locator( '.rfb-opt-tip .rfb-tip-bubble' ).textContent() ) === TIP && ! ( await f( 'extras' ).locator( 'input[value="fridge"]' ).isChecked() ) );
		await f( 'who' ).locator( 'input' ).fill( 'Sam' );
		await f( 'bedrooms' ).locator( 'select' ).selectOption( 'five' );
		await f( 'size' ).locator( 'select' ).selectOption( 'mid' );
		await f( 'hours' ).locator( 'input' ).fill( '6' );
		const plus = f( 'extras' ).locator( '.rfb-check' ).nth( 0 ).locator( '[data-rfb-step="1"]' );
		await plus.click();
		await plus.click();
		await plus.click();
		await f( 'extras' ).locator( '.rfb-check' ).nth( 1 ).locator( '.rfb-opt-label' ).click();
		await f( 'extras' ).locator( '.rfb-check' ).nth( 2 ).locator( '.rfb-opt-label' ).click();
		await v.waitForTimeout( 300 );
		check( 'site', 'ticking a tile with a number field makes it 1', ( await f( 'extras' ).locator( '.rfb-check' ).nth( 2 ).locator( '.rfb-qty-input' ).inputValue() ) === '1' );
		const rows = await rowsOf( vit );
		// 264 + 20 + 6×25 + (3×30 + 25 + 12) + 5 = 566
		check( 'site', 'the Itemization lists every line', rows.join( ' / ' ) === 'Five Bedroom $264.00 / 1500 - 1999 sq ft $20.00 / 6 Hour @ ($25.00/hour) $150.00 / Extras $127.00 / Supply Fee Included $5.00 / Subtotal $566.00 / Promo -$0.00 / Total $566.00', rows.join( ' / ' ) );
		check( 'site', 'the Total amount agrees', ( await f( 'total' ).locator( '.rfb-total-amount' ).textContent() ) === '$566.00', await f( 'total' ).locator( '.rfb-total-amount' ).textContent() );
		const minus = f( 'extras' ).locator( '.rfb-check' ).nth( 2 ).locator( '[data-rfb-step="-1"]' );
		await minus.click();
		await v.waitForTimeout( 200 );
		check( 'site', 'minus to 0 unticks the choice', ! ( await f( 'extras' ).locator( 'input[value="blinds"]' ).isChecked() ) );
		await v.screenshot( { path: join( SHOTS, 'site.png' ), fullPage: true } );
		await vit.screenshot( { path: join( SHOTS, 'site-itemization.png' ) } );
		await f( 'extras' ).screenshot( { path: join( SHOTS, 'site-extras.png' ) } );
		await Promise.all( [ v.waitForLoadState( 'load' ), v.click( 'button.rfb-submit' ) ] );
		await sleep( 800 );
		const rec = seed( 'latest', { collection: slug } ).record;
		const vals = rec && rec.values;
		check( 'submit', 'the server stores the fridge three times and works out 554.00', vals && JSON.stringify( vals.extras ) === '["fridge","fridge","fridge","oven"]' && vals.total === '554.00' && vals.bedrooms === 'five', JSON.stringify( vals ) );
		await vctx.close();

		// ------------------------------------------------------------ phone (touch)
		const pctx = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } );
		const ph = await pctx.newPage();
		watch( ph, 'phone' );
		await ph.goto( formPage.url );
		await ph.waitForSelector( 'form[data-rfb-form]' );
		const pfield = ( key ) => ph.locator( `form [data-rfb-key="${ key }"]` );
		check( 'phone', 'nothing is wider than the screen', await ph.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ) );
		const tile = pfield( 'extras' ).locator( '.rfb-check' ).nth( 0 );
		await tile.scrollIntoViewIfNeeded();
		await tile.locator( '.rfb-opt-tip .rfb-tip-trigger' ).tap();
		await ph.waitForTimeout( 300 );
		const box = await tile.locator( '.rfb-tip-bubble' ).boundingBox();
		check( 'phone', 'a tap opens the choice tooltip, inside the screen', ( await tile.locator( '.rfb-tip.is-open' ).count() ) === 1 && box && box.x >= 0 && box.x + box.width <= 390, JSON.stringify( box ) );
		await ph.screenshot( { path: join( SHOTS, 'phone-tooltip.png' ) } );
		await pfield( 'who' ).locator( 'input' ).tap();
		check( 'phone', 'a tap elsewhere closes it', ( await tile.locator( '.rfb-tip.is-open' ).count() ) === 0 );
		await tile.locator( '[data-rfb-step="1"]' ).tap();
		await ph.waitForTimeout( 200 );
		const plusBox = await tile.locator( '[data-rfb-step="1"]' ).boundingBox();
		const numberBox = await tile.locator( '.rfb-qty-input' ).boundingBox();
		check( 'phone', 'the number shows between minus and plus on a narrow tile', numberBox && numberBox.width >= 20 && ( await tile.locator( '.rfb-qty-input' ).inputValue() ) === '1', JSON.stringify( numberBox ) );
		check( 'phone', 'the plus button is a finger-sized target and picks the choice', plusBox && plusBox.height >= 34 && plusBox.width >= 28 && ( await tile.locator( 'input[type=checkbox]' ).isChecked() ), JSON.stringify( plusBox ) );
		await pfield( 'bedrooms' ).locator( 'select' ).selectOption( 'four' );
		await ph.waitForTimeout( 200 );
		const prow = ( await rowsOf( ph.locator( 'form .rfb-itemization' ) ) ).join( ' / ' );
		check( 'phone', 'the Itemization follows on the phone', /Four Bedroom \$220\.00/.test( prow ) && /Total \$255\.00/.test( prow ), prow );
		const itBox = await ph.locator( 'form .rfb-itemization' ).boundingBox();
		check( 'phone', 'the Itemization fits the screen', itBox && itBox.x >= 0 && itBox.x + itBox.width <= 390, JSON.stringify( itBox ) );
		await ph.locator( 'form .rfb-itemization' ).scrollIntoViewIfNeeded();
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

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall form extras checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

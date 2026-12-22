#!/usr/bin/env node
/**
 * Choice details and Itemization lines check (0.157.0, SQLite test site, Chromium): a Choices field has its own Choice
 * details section with the Tool Tip settings in it (no Tool Tip section), a price for each number on a choice, and
 * Style > Number field (buttons, number box, height, corners, font); the Itemization picks its fields from a list,
 * shows or hides each line's text, sets a choice field's picks in under its heading with their own fonts, and draws a
 * divider on top of a line.
 *
 * Panel, Edit Mode, the site (desktop) with the server's total, and a 390 px touch phone.
 *
 * Usage: node scripts/check-form-choice-extras.mjs [--site /tmp/rf-cx-site] [--port 8967] [--shots /tmp/form-choice-extras-shots]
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
const SITE = arg( 'site', '/tmp/rf-cx-site' );
const PORT = arg( 'port', '8967' );
const SHOTS = arg( 'shots', '/tmp/form-choice-extras-shots' );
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
const rowStyle = ( loc, cls ) => loc.locator( '.rfb-it-row.' + cls ).first().evaluate( ( r ) => {
	const cs = getComputedStyle( r );
	const dt = getComputedStyle( r.querySelector( 'dt' ) );
	return { size: cs.fontSize, indent: dt.paddingInlineStart, rule: cs.borderTopStyle + ' ' + cs.borderTopColor, dtShown: 'none' !== dt.display, text: r.textContent.replace( /\s+/g, ' ' ).trim() };
} );
const qtyStyle = ( field ) => field.locator( '.rfb-opt-qty' ).first().evaluate( ( q ) => {
	const btn = getComputedStyle( q.querySelector( '.rfb-count-btn' ) );
	const input = getComputedStyle( q.querySelector( '.rfb-qty-input' ) );
	return { btnBg: btn.backgroundColor, btnColor: btn.color, radius: btn.borderTopLeftRadius, inputBg: input.backgroundColor, size: input.fontSize, h: Math.round( q.getBoundingClientRect().height ) };
} );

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
	const GREEN = 'rgb(28, 154, 91)';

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
				field_label: 'Extras', field_key: 'extras', field_options: 'org|30 Minutes of Organizing\nfan|Ceiling Fan\nblind|Clean Blinds', choice_look: 'tiles', choice_columns: 3, choice_prices: 'yes',
				qty_btn_bg: '#1c9a5b', qty_btn_color: '#ffffff', qty_bg: '#fff3c4', qty_radius: { unit: 'px', size: 12 }, qty_height: { unit: 'px', size: 44 }, qty_typography_typography: 'custom', qty_typography_font_size: { unit: 'px', size: 18 },
				option_extras: [
					{ _id: 'e1', choice: 'org', price: 25, qty: 'yes', qty_max: 4, tip: 'We sort two shelves.', opt_tip_on: 'box' },
					{ _id: 'e2', choice: 'fan', price: 10, qty: 'yes', qty_max: 6, qty_price_by: 'table', qty_prices: '1|10\n2|18\n3|25', qty_after: 'step' },
					{ _id: 'e3', choice: 'blind', price: 10, qty: 'yes', qty_max: 4, tip: 'Washed by hand.', opt_tip_trigger: 'Info', opt_tip_icon: 'none', opt_tip_position: 'left', opt_tip_open: 'click' },
				],
			} } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-email', settings: { field_label: 'Email', field_key: 'email' } } );
			add( box, { elType: 'widget', widgetType: 'rfb-itemization', settings: { title: 'Your quote', show_subtotal: '', lines: [
				{ _id: 'i1', source: 'choices', field: 'extras', split: 'each', label: 'Extras', line_above: 'yes', line_above_color: '#ff0000', pick_indent: { unit: 'px', size: 24 }, pick_typography_typography: 'custom', pick_typography_font_size: { unit: 'px', size: 12 }, head_typography_typography: 'custom', head_typography_font_size: { unit: 'px', size: 20 } },
				{ _id: 'i2', source: 'fee', label: 'Service fee', amount: 5, show_text: '' },
				{ _id: 'i3', source: 'info', field: 'email', show_text: '' },
			] } } );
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

		// ------------------------------------------------------------ the panel: Choices
		await open( 0 );
		check( 'panel', 'Content: Choice details is its own section; no Tool Tip section', 1 === await page.locator( '.refraction-control-section_choice_details' ).count() && 0 === await page.locator( '.refraction-control-section_tooltip' ).count() );
		await page.locator( '.refraction-control-section_choice_details' ).click();
		await page.waitForTimeout( 700 );
		check( 'panel', 'Choice details holds the choices list', await visible( 'option_extras' ) );
		await page.locator( '.refraction-control-option_extras .refraction-repeater-row-item-title' ).nth( 1 ).click();
		await page.waitForTimeout( 500 );
		check( 'panel', 'a choice with a Number field: a price for each number (table, past the last row)', await visible( 'qty_price_by' ) && await visible( 'qty_prices' ) && await visible( 'qty_after' ) );
		await page.screenshot( { path: join( SHOTS, 'panel-choice-details.png' ) } );
		// A choice's own tooltip settings sit in its row, under its Tooltip text (0.158.0).
		await page.locator( '.refraction-control-option_extras .refraction-repeater-row-item-title' ).nth( 2 ).click();
		await page.waitForTimeout( 500 );
		const rowTip = {};
		for ( const id of [ 'tip', 'opt_tip_trigger', 'opt_tip_icon', 'opt_tip_position', 'opt_tip_on', 'opt_tip_open' ] ) {
			rowTip[ id ] = 1 === await page.locator( `.refraction-control-option_extras .refraction-repeater-row-controls.editable .refraction-control-${ id }:visible` ).count();
		}
		check( 'panel', 'a choice\'s row: Tooltip, trigger text, trigger icon, position, opens from, opens on', Object.values( rowTip ).every( Boolean ), JSON.stringify( rowTip ) );
		await page.locator( '.refraction-control-option_extras .refraction-repeater-row-controls.editable .refraction-control-opt_tip_open' ).scrollIntoViewIfNeeded();
		await page.screenshot( { path: join( SHOTS, 'panel-choice-tooltip.png' ) } );
		check( 'panel', 'the field\'s own Tool Tip is named as beside the field\'s name', ( await page.locator( '.refraction-control-tip_heading' ).textContent() ).includes( 'beside the field' ) );
		await page.locator( '.rf-acc__head', { hasText: 'Tool Tip' } ).first().click( { timeout: 2000 } ).catch( () => {} );
		await page.waitForTimeout( 500 );
		check( 'panel', 'the Tool Tip settings are in Choice details', await visible( 'tip_heading' ) && await visible( 'tip_paras' ), String( await page.locator( '.refraction-control-section_choice_details ~ * .rf-acc__head' ).allTextContents().catch( () => [] ) ) );
		await page.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
		await page.waitForTimeout( 600 );
		await page.locator( '.refraction-control-section_style_choice_qty' ).click();
		await page.waitForTimeout( 600 );
		const qtyIds = [ 'qty_btn_bg', 'qty_btn_color', 'qty_btn_width', 'qty_bg', 'qty_color', 'qty_typography_typography', 'qty_border', 'qty_radius', 'qty_height', 'qty_widest' ];
		const seen = {};
		for ( const head of [ 'Minus and plus buttons', 'Number box', 'Size and border' ] ) {
			await page.locator( '.rf-acc__head', { hasText: head } ).first().click().catch( () => {} );
			await page.waitForTimeout( 400 );
			for ( const id of qtyIds ) { seen[ id ] = seen[ id ] || await visible( id ); }
		}
		check( 'panel', 'Style > Number field: buttons, number box, font, border, corners, height, widest', Object.values( seen ).every( Boolean ), JSON.stringify( seen ) );
		await page.screenshot( { path: join( SHOTS, 'panel-number-style.png' ) } );

		// ------------------------------------------------------------ the panel: Itemization
		await open( 2 );
		await page.locator( '.refraction-control-lines .refraction-repeater-row-item-title' ).nth( 0 ).click();
		await page.waitForTimeout( 600 );
		const options = await page.locator( '.refraction-control-lines .refraction-repeater-row-controls.editable select[data-setting="field"] option' ).allTextContents();
		check( 'panel', 'Itemization > Field: a list of this form\'s fields, no key to type', options.includes( 'Extras (extras)' ) && options.includes( 'Email (email)' ) && 'extras' === await page.locator( '.refraction-control-lines .refraction-repeater-row-controls.editable select[data-setting="field"]' ).inputValue(), options.join( ' | ' ) );
		check( 'panel', 'a line: Text show or hide, Line on top, and for picked choices Text indent and fonts', await visible( 'show_text' ) && await visible( 'line_above' ) && await visible( 'pick_indent' ) && await visible( 'pick_typography_typography' ) && await visible( 'head_typography_typography' ) );
		await page.screenshot( { path: join( SHOTS, 'panel-itemization.png' ) } );

		// ------------------------------------------------------------ Edit Mode
		const q = await qtyStyle( pf( 'extras' ) );
		check( 'edit mode', 'Number field style shows: green buttons, white sign, yellow box, 12px corners, 44px high, 18px number', q.btnBg === GREEN && 'rgb(255, 255, 255)' === q.btnColor && 'rgb(255, 243, 196)' === q.inputBg && '12px' === q.radius && 44 === q.h && '18px' === q.size, JSON.stringify( q ) );
		const tipOf = ( field ) => field.locator( '.rfb-check' ).nth( 2 ).locator( '.rfb-opt-tip' ).evaluate( ( t ) => ( { pos: t.dataset.rfbTipPos, open: t.dataset.rfbTipOpen || '', words: ( t.querySelector( '.rfb-tip-words' ) || {} ).textContent || '', icon: !! t.querySelector( '.rfb-tip-icon' ) } ) );
		const et = await tipOf( pf( 'extras' ) );
		check( 'edit mode', 'the choice\'s tooltip: words Info, no icon, on the left, opens on click', 'left' === et.pos && 'click' === et.open && 'Info' === et.words && ! et.icon, JSON.stringify( et ) );
		const fanPlus = pf( 'extras' ).locator( '.rfb-check' ).nth( 1 ).locator( '[data-rfb-step="1"]' );
		for ( let i = 0; i < 3; i++ ) { await fanPlus.click(); await page.waitForTimeout( 200 ); }
		await page.waitForTimeout( 600 );
		const items = preview.locator( '.rfb-itemization' );
		const eRows = await rowsOf( items );
		check( 'edit mode', 'the price for each number: Ceiling Fan × 3 is $25.00 (not 3 × 10)', eRows.some( ( r ) => r.startsWith( 'Ceiling Fan × 3' ) && r.endsWith( '$25.00' ) ), eRows.join( ' / ' ) );
		const head = await rowStyle( items, 'is-head' );
		const pick = await rowStyle( items, 'is-pick' );
		check( 'edit mode', 'the heading Extras over its picks, 20px, with the red divider on top', 'Extras' === head.text && '20px' === head.size && 'solid rgb(255, 0, 0)' === head.rule, JSON.stringify( head ) );
		check( 'edit mode', 'the picks set in 24px, 12px font', '24px' === pick.indent && '12px' === pick.size, JSON.stringify( pick ) );
		check( 'edit mode', 'Text hidden: the fee shows its amount alone', eRows.includes( '$5.00' ), eRows.join( ' / ' ) );
		await items.screenshot( { path: join( SHOTS, 'editor-itemization.png' ) } );
		await pf( 'extras' ).screenshot( { path: join( SHOTS, 'editor-choices.png' ) } );
		await page.evaluate( () => {
			const el = refraction.getPreviewContainer().children[ 0 ].children[ 2 ];
			const lines = el.settings.get( 'lines' ).toJSON();
			lines[ 0 ].pick_indent = { unit: 'px', size: 40 };
			$e.run( 'document/elements/settings', { container: el, settings: { lines } } );
		} );
		await page.waitForTimeout( 1500 );
		check( 'edit mode', 'changing the indent shows at once (40px)', '40px' === ( await rowStyle( items, 'is-pick' ) ).indent, JSON.stringify( await rowStyle( items, 'is-pick' ) ) );

		await page.evaluate( async () => {
			const container = refraction.settings.page.getEditedView().getContainer();
			await $e.run( 'document/elements/settings', { container, settings: { post_title: 'Extras quote', rfb_min_seconds: 0, rfb_hourly_limit: 0 } } );
		} );
		await page.evaluate( () => $e.run( 'document/save/publish' ) );
		await page.waitForTimeout( 3500 );
		const docId = await page.evaluate( () => refraction.config.document.id );
		const map = JSON.parse( wp( [ 'eval', 'echo wp_json_encode( get_option( "refraction_fb_editor_forms" ) );' ] ) || '{}' );
		const slug = Object.keys( map ).find( ( k ) => map[ k ] === docId );

		// ------------------------------------------------------------ the public form, desktop
		const formPage = seed( 'page', { title: 'Extras quote', slug: 'extras-quote', content: `[refraction_form collection="${ slug }"]` } );
		const vctx = await browser.newContext( { viewport: { width: 1100, height: 1400 }, reducedMotion: 'reduce' } );
		const v = await vctx.newPage();
		watch( v, 'visitor' );
		await v.goto( formPage.url );
		await v.waitForSelector( 'form[data-rfb-form]' );
		const f = ( key ) => v.locator( `form [data-rfb-key="${ key }"]` );
		const it = v.locator( 'form .rfb-itemization' );
		const sq = await qtyStyle( f( 'extras' ) );
		check( 'site', 'Number field style on the site', sq.btnBg === GREEN && 44 === sq.h && '18px' === sq.size, JSON.stringify( sq ) );
		// Opens from the whole choice: pointing anywhere on the tile shows its tooltip.
		check( 'site', 'a choice whose tooltip opens from the whole choice is marked so', 'box' === await f( 'extras' ).locator( '.rfb-check' ).nth( 0 ).locator( '.rfb-opt-tip' ).getAttribute( 'data-rfb-tip-on' ) );
		await f( 'extras' ).locator( '.rfb-check' ).nth( 0 ).locator( '.rfb-opt-label' ).hover();
		await v.waitForTimeout( 300 );
		const boxTip = await f( 'extras' ).locator( '.rfb-check' ).nth( 0 ).locator( '.rfb-opt-tip' ).evaluate( ( t ) => ( { hover: t.classList.contains( 'is-hover' ), shown: '0' !== getComputedStyle( t.querySelector( '.rfb-tip-bubble' ) ).opacity && 'hidden' !== getComputedStyle( t.querySelector( '.rfb-tip-bubble' ) ).visibility } ) );
		check( 'site', 'pointing at the choice\'s name (not its i) shows its tooltip', boxTip.hover && boxTip.shown, JSON.stringify( boxTip ) );
		await v.mouse.move( 0, 0 );
		const st = await tipOf( f( 'extras' ) );
		check( 'site', 'the choice\'s tooltip settings on the site', 'left' === st.pos && 'click' === st.open && 'Info' === st.words && ! st.icon, JSON.stringify( st ) );
		await f( 'extras' ).locator( '.rfb-check' ).nth( 2 ).locator( '.rfb-tip-trigger' ).click();
		await v.waitForTimeout( 300 );
		check( 'site', 'a click on Info opens the bubble', 'true' === await f( 'extras' ).locator( '.rfb-check' ).nth( 2 ).locator( '.rfb-tip-trigger' ).getAttribute( 'aria-expanded' ) );
		await v.keyboard.press( 'Escape' );
		await f( 'extras' ).locator( '.rfb-check' ).nth( 2 ).locator( 'input[type=checkbox]' ).evaluate( ( el ) => { if ( el.checked ) { el.click(); } } );
		const plus = ( n ) => f( 'extras' ).locator( '.rfb-check' ).nth( n ).locator( '[data-rfb-step="1"]' );
		for ( let i = 0; i < 4; i++ ) { await plus( 1 ).click(); }
		await plus( 0 ).click();
		await f( 'email' ).locator( 'input' ).fill( 'ann@example.com' );
		await v.waitForTimeout( 400 );
		const rows = await rowsOf( it );
		// Fan × 4: 25 + (25 − 18) past the last row = 32; Organizing × 1: 25.
		check( 'site', 'Ceiling Fan × 4 past the last row: $32.00; 30 Minutes of Organizing $25.00', rows.some( ( r ) => r.startsWith( 'Ceiling Fan × 4' ) && r.endsWith( '$32.00' ) ) && rows.includes( '30 Minutes of Organizing $25.00' ), rows.join( ' / ' ) );
		check( 'site', 'the heading, then the picks; the email alone with its text hidden', 'Extras' === rows[ 0 ] && rows.includes( 'ann@example.com' ) && rows.includes( '$5.00' ), rows.join( ' / ' ) );
		const sp = await rowStyle( it, 'is-pick' );
		const sh = await rowStyle( it, 'is-head' );
		check( 'site', 'indent, fonts and divider on the site', '40px' === sp.indent && '12px' === sp.size && '20px' === sh.size && 'solid rgb(255, 0, 0)' === sh.rule, JSON.stringify( [ sp, sh ] ) );
		const totalText = ( await f( 'total' ).locator( '.rfb-total-amount' ).textContent() ).trim();
		check( 'site', 'the Total amount: $57.00', '$57.00' === totalText, totalText );
		await v.screenshot( { path: join( SHOTS, 'site.png' ), fullPage: true } );
		await Promise.all( [ v.waitForLoadState( 'load' ), v.click( 'button.rfb-submit' ) ] );
		await sleep( 800 );
		const rec = seed( 'latest', { collection: slug } ).record;
		const vals = rec && rec.values;
		check( 'submit', 'the server works out the same total (57.00) with the price for each number', vals && vals.total === '57.00', JSON.stringify( vals ) );
		await vctx.close();

		// ------------------------------------------------------------ phone (touch)
		const pctx = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } );
		const ph = await pctx.newPage();
		watch( ph, 'phone' );
		await ph.goto( formPage.url );
		await ph.waitForSelector( 'form[data-rfb-form]' );
		const pplus = ph.locator( 'form [data-rfb-key="extras"] .rfb-check' ).nth( 1 ).locator( '[data-rfb-step="1"]' );
		await pplus.tap();
		await pplus.tap();
		await ph.waitForTimeout( 300 );
		await ph.locator( 'form [data-rfb-key="extras"] .rfb-check' ).nth( 2 ).locator( '.rfb-tip-trigger' ).tap();
		await ph.waitForTimeout( 300 );
		const bubble = await ph.locator( 'form [data-rfb-key="extras"] .rfb-check' ).nth( 2 ).locator( '.rfb-tip-bubble' ).evaluate( ( b ) => { const r = b.getBoundingClientRect(); return { open: 'true' === b.previousElementSibling.getAttribute( 'aria-expanded' ), inside: r.left >= 0 && r.right <= window.innerWidth }; } );
		check( 'phone', 'a tap on Info opens the choice\'s tooltip, inside the screen', bubble.open && bubble.inside, JSON.stringify( bubble ) );
		await ph.screenshot( { path: join( SHOTS, 'phone-tooltip.png' ) } );
		await ph.locator( 'body' ).tap( { position: { x: 5, y: 5 } } );
		await ph.locator( 'form [data-rfb-key="extras"] .rfb-check' ).nth( 0 ).locator( '.rfb-opt-label' ).tap();
		await ph.waitForTimeout( 300 );
		const clear = await ph.locator( 'form [data-rfb-key="extras"] .rfb-check' ).nth( 0 ).evaluate( ( c ) => {
			const name = c.querySelector( '.rfb-opt-label' ).getBoundingClientRect();
			const i = c.querySelector( '.rfb-tip-trigger' ).getBoundingClientRect();
			return { nameTop: Math.round( name.top ), iBottom: Math.round( i.bottom ) };
		} );
		check( 'phone', 'on a narrow tile the name starts under the tooltip\'s i', clear.nameTop >= clear.iBottom - 1, JSON.stringify( clear ) );
		check( 'phone', 'a tap anywhere on the choice opens its whole-choice tooltip', await ph.locator( 'form [data-rfb-key="extras"] .rfb-check' ).nth( 0 ).locator( '.rfb-opt-tip' ).evaluate( ( t ) => t.classList.contains( 'is-open' ) ) );
		await ph.screenshot( { path: join( SHOTS, 'phone-box-tooltip.png' ) } );
		await ph.locator( 'body' ).tap( { position: { x: 5, y: 5 } } );
		const prow = await rowsOf( ph.locator( 'form .rfb-itemization' ) );
		check( 'phone', 'taps on plus: Ceiling Fan × 2 $18.00 under the heading', 'Extras' === prow[ 0 ] && prow.some( ( r ) => r.startsWith( 'Ceiling Fan × 2' ) && r.endsWith( '$18.00' ) ), prow.join( ' / ' ) );
		check( 'phone', 'nothing wider than the screen; the stepper fits its tile', await ph.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ) && await ph.locator( 'form [data-rfb-key="extras"] .rfb-check' ).nth( 1 ).evaluate( ( c ) => c.querySelector( '.rfb-opt-qty' ).getBoundingClientRect().right <= c.getBoundingClientRect().right + 1 ) );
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

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall choice extras checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

#!/usr/bin/env node
/**
 * Choice style check (0.156.0, SQLite test site, Chromium): a Choices (many) field's Number field outside the box, a
 * placed picture that reaches its side (bottom right: the right edge), Picture background, Choice height and the
 * Selection mark's color, background, corners, icon, icon padding and icon color.
 *
 * Panel, Edit Mode (every setting shows there, one changed live), the site (desktop) with the stored count, and a
 * 390 px touch phone.
 *
 * Usage: node scripts/check-form-choice-style.mjs [--site /tmp/rf-cs-site] [--port 8967] [--shots /tmp/form-choice-style-shots]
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
const SITE = arg( 'site', '/tmp/rf-cs-site' );
const PORT = arg( 'port', '8967' );
const SHOTS = arg( 'shots', '/tmp/form-choice-style-shots' );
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
	// Where a part is in its choice, against the choice's inner (padding) edges.
	const inner = ( label, part ) => label.evaluate( ( el, sel ) => {
		const box = el.getBoundingClientRect();
		const cs = getComputedStyle( el );
		const p = el.querySelector( sel ).getBoundingClientRect();
		return {
			right: Math.round( ( box.right - parseFloat( cs.borderRightWidth ) - parseFloat( cs.paddingRight ) ) - p.right ),
			left: Math.round( p.left - ( box.left + parseFloat( cs.borderLeftWidth ) + parseFloat( cs.paddingLeft ) ) ),
			bottom: Math.round( ( box.bottom - parseFloat( cs.borderBottomWidth ) - parseFloat( cs.paddingBottom ) ) - p.bottom ),
		};
	}, part );
	// The number fields sit under their choices, inside their width, and clear of the next row.
	const outside = ( field ) => field.evaluate( ( f ) => Array.from( f.querySelectorAll( '.rfb-check.has-qty' ) ).map( ( label ) => {
		const b = label.getBoundingClientRect();
		const q = label.querySelector( '.rfb-opt-qty' ).getBoundingClientRect();
		const below = Array.from( f.querySelectorAll( '.rfb-check' ) ).filter( ( o ) => o.getBoundingClientRect().top > b.bottom + 1 ).map( ( o ) => o.getBoundingClientRect().top );
		return { under: q.top >= b.bottom, inside: q.left >= b.left - 1 && q.right <= b.right + 1, clear: ! below.length || q.bottom <= Math.min( ...below ) + 1, h: Math.round( q.height ) };
	} ) );
	// The mark on its corner and not over the choice's name.
	const clearOfName = ( el ) => {
		const m = el.querySelector( '.rfb-mark' ).getBoundingClientRect();
		const b = el.getBoundingClientRect();
		const n = el.querySelector( '.rfb-opt-label' ).getBoundingClientRect();
		return m.left - b.left < 16 && m.top - b.top < 16 && ( m.bottom <= n.top + 1 || m.right <= n.left + 1 || m.left >= n.right - 1 );
	};
	const markStyle = ( label ) => label.locator( '.rfb-mark' ).evaluate( ( el ) => {
		const cs = getComputedStyle( el );
		return { opacity: cs.opacity, bg: cs.backgroundColor, color: cs.color, radius: cs.borderTopLeftRadius, pad: cs.paddingTop, w: el.offsetWidth, icon: !! el.querySelector( 'i, svg' ) };
	} );

	try {
		wp( [ 'rewrite', 'structure', '/%postname%/', '--hard' ] );
		wp( [ 'transient', 'delete', '--all' ] );
		const pic = seed( 'attachment' );
		const page = await login( browser );
		watch( page, 'editor' );
		await page.goto( BUILDER );
		const newHref = await page.locator( 'a:has-text("New form")' ).first().getAttribute( 'href' );
		await page.goto( newHref, { timeout: 120000 } );
		await page.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '.refraction-panel-category' ) && Object.keys( refraction.widgetsCache.heading?.controls || {} ).length, null, { timeout: 120000 } );
		await page.waitForTimeout( 2000 );

		await page.evaluate( ( img ) => {
			const add = ( container, model ) => $e.run( 'document/elements/create', { container, model, options: { edit: false } } );
			const root = refraction.getPreviewContainer();
			const box = add( root, { elType: 'container', settings: { flex_direction: 'column' } } );
			const image = { id: img.id, url: img.url };
			add( box, { elType: 'widget', widgetType: 'rfb-field-checkbox', settings: { field_label: 'Rooms', field_key: 'rooms', field_options: 'cab|Inside Cabinets\nwin|Windows\ngar|Sweep Garage', choice_look: 'images', choice_columns: 3, choice_arrange: 'yes', ch_pic_height: { unit: 'px', size: 50 }, ch_pic_fit: 'contain', ch_pic_bg: '#ffe7a3', ch_min_height: { unit: 'px', size: 150 }, option_extras: [
				{ _id: 'r1', choice: 'cab', price: 15, image },
				{ _id: 'r2', choice: 'win', price: 20, image, qty: 'yes', qty_max: 5 },
				{ _id: 'r3', choice: 'gar', price: 32, image },
			] } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-checkbox', settings: { field_label: 'Extras', field_key: 'extras', field_options: 'org|30 Minutes of Organizing\nfan|Ceiling Fan\nblind|Clean Blinds', choice_look: 'tiles', choice_columns: 3, qty_outside: 'yes', ch_mark_icon: { value: 'fas fa-check', library: 'fa-solid' }, ch_mark_size: { unit: 'px', size: 26 }, ch_mark_bg: '#1c9a5b', ch_mark_icon_color: '#ffff00', ch_mark_radius: { unit: 'px', size: 4 }, ch_mark_pad: { unit: 'px', size: 5 }, option_extras: [
				{ _id: 'e1', choice: 'org', price: 25, qty: 'yes', qty_max: 4 },
				{ _id: 'e2', choice: 'fan', price: 10, qty: 'yes', qty_max: 4 },
				{ _id: 'e3', choice: 'blind', price: 10, qty: 'yes', qty_max: 4 },
			] } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-radio', settings: { field_label: 'Size', field_key: 'size', field_options: 's|Small\nl|Large', choice_look: 'cards', ch_mark_icon: { value: 'fas fa-check', library: 'fa-solid' }, ch_mark_on: '#d43f3a' } } );
			add( root, { elType: 'widget', widgetType: 'rfb-submit', settings: { text: 'Book' } } );
		}, pic );
		await page.waitForTimeout( 3000 );
		await page.evaluate( () => $e.run( 'navigator/close' ) ).catch( () => {} );

		const preview = page.frameLocator( '#refraction-preview-iframe' );
		const pf = ( key ) => preview.locator( `[data-rfb-key="${ key }"]` );
		const visible = ( id ) => page.locator( `.refraction-control-${ id }:visible` ).count().then( ( n ) => n === 1 );
		// Opens a field's settings: n is its place in the box (0 Rooms, 1 Extras, 2 Size).
		const open = async ( n ) => {
			await page.evaluate( ( i ) => {
				const c = refraction.getPreviewContainer().children[ 0 ].children[ i ];
				$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
			}, n );
			await page.waitForTimeout( 900 );
		};

		// ------------------------------------------------------------ the panel
		await open( 1 );
		check( 'panel', 'Content: Number field outside the box', await visible( 'qty_outside' ) );
		await page.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
		await page.waitForTimeout( 600 );
		await page.locator( '.refraction-control-section_style_choices' ).click().catch( () => {} );
		await page.waitForTimeout( 600 );
		// The section's settings are in groups, one open at a time: Choice height is in Options.
		await page.locator( '.rf-acc__head', { hasText: 'Options' } ).first().click();
		await page.waitForTimeout( 400 );
		check( 'panel', 'Style > Choices > Options: Choice height', await visible( 'ch_min_height' ) );
		await page.locator( '.rf-acc__head', { hasText: 'Selection mark' } ).first().click();
		await page.waitForTimeout( 400 );
		const styleIds = [ 'ch_mark_on', 'ch_mark_bg', 'ch_mark_radius', 'ch_mark_icon', 'ch_mark_pad', 'ch_mark_icon_color' ];
		const seen = {};
		for ( const id of styleIds ) { seen[ id ] = await visible( id ); }
		check( 'panel', 'Style > Choices > Selection mark: Color, Background color, Rounded corners, Icon, Icon padding, Icon color', Object.values( seen ).every( Boolean ), JSON.stringify( seen ) );
		await page.locator( '.refraction-control-ch_mark_heading' ).scrollIntoViewIfNeeded().catch( () => {} );
		await page.screenshot( { path: join( SHOTS, 'panel-mark.png' ) } );
		await open( 0 );
		await page.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
		await page.waitForTimeout( 600 );
		await page.locator( '.refraction-control-section_style_choices' ).click().catch( () => {} );
		await page.waitForTimeout( 600 );
		await page.locator( '.rf-acc__head', { hasText: 'Picture and card size' } ).first().click().catch( () => {} );
		await page.waitForTimeout( 400 );
		check( 'panel', 'image cards: Picture background', await visible( 'ch_pic_bg' ) );

		// ------------------------------------------------------------ Edit Mode
		const card = pf( 'rooms' ).locator( '.rfb-check' ).nth( 0 );
		const media = await inner( card, '.rfb-opt-media' );
		check( 'edit mode', 'the picture set to bottom right reaches the right edge and the bottom', media.right <= 1 && media.bottom <= 1, JSON.stringify( media ) );
		check( 'edit mode', 'the picture is as wide as it is drawn (100 x 50 at 50 px high), not its whole place', 100 === Math.round( ( await card.locator( '.rfb-opt-media' ).boundingBox() ).width ), JSON.stringify( await card.locator( '.rfb-opt-media' ).boundingBox() ) );
		check( 'edit mode', 'Picture background', 'rgb(255, 231, 163)' === await card.locator( '.rfb-opt-media' ).evaluate( ( el ) => getComputedStyle( el ).backgroundColor ) );
		check( 'edit mode', 'Choice height: every image card at least 150 px', ( await pf( 'rooms' ).locator( '.rfb-check' ).evaluateAll( ( els ) => els.every( ( e ) => e.getBoundingClientRect().height >= 149.5 ) ) ) );
		const outEdit = await outside( pf( 'extras' ) );
		check( 'edit mode', 'the number fields sit under their tiles, inside their width, clear of the next row', outEdit.length === 3 && outEdit.every( ( o ) => o.under && o.inside && o.clear ), JSON.stringify( outEdit ) );
		check( 'edit mode', 'the image card number field stays inside (its field has it off)', ( await outside( pf( 'rooms' ) ) ).every( ( o ) => ! o.under ) );
		const markEdit = await markStyle( pf( 'extras' ).locator( '.rfb-check' ).nth( 0 ) );
		check( 'edit mode', 'the mark icon is drawn: 26 px, its background, icon color, 4 px corners, 5 px padding; hidden until picked', markEdit.icon && 26 === markEdit.w && 'rgb(28, 154, 91)' === markEdit.bg && 'rgb(255, 255, 0)' === markEdit.color && '4px' === markEdit.radius && '5px' === markEdit.pad && '0' === markEdit.opacity, JSON.stringify( markEdit ) );
		// A change in the panel shows at once.
		await page.evaluate( () => {
			const el = refraction.getPreviewContainer().children[ 0 ].children[ 1 ];
			$e.run( 'document/elements/settings', { container: el, settings: { ch_mark_bg: '#2255cc', qty_outside: '' } } );
		} );
		await page.waitForTimeout( 1500 );
		check( 'edit mode', 'changing the mark background and switching the number field back inside show at once', 'rgb(34, 85, 204)' === ( await markStyle( pf( 'extras' ).locator( '.rfb-check' ).nth( 0 ) ) ).bg && ( await outside( pf( 'extras' ) ) ).every( ( o ) => ! o.under ) );
		await page.evaluate( () => {
			const el = refraction.getPreviewContainer().children[ 0 ].children[ 1 ];
			$e.run( 'document/elements/settings', { container: el, settings: { ch_mark_bg: '#1c9a5b', qty_outside: 'yes' } } );
		} );
		await page.waitForTimeout( 1500 );
		await pf( 'rooms' ).screenshot( { path: join( SHOTS, 'editor-image-cards.png' ) } );
		await pf( 'extras' ).screenshot( { path: join( SHOTS, 'editor-tiles.png' ) } );
		await page.evaluate( async () => {
			const container = refraction.settings.page.getEditedView().getContainer();
			await $e.run( 'document/elements/settings', { container, settings: { post_title: 'Choice style', rfb_min_seconds: 0, rfb_hourly_limit: 0 } } );
		} );
		await page.evaluate( () => $e.run( 'document/save/publish' ) );
		await page.waitForTimeout( 3500 );
		const docId = await page.evaluate( () => refraction.config.document.id );
		const map = JSON.parse( wp( [ 'eval', 'echo wp_json_encode( get_option( "refraction_fb_editor_forms" ) );' ] ) || '{}' );
		const slug = Object.keys( map ).find( ( k ) => map[ k ] === docId );
		const def = seed( 'definition', { collection: slug } );
		const fx = def.fields.find( ( x ) => 'extras' === x.key ) || {};
		check( 'save', 'the collection keeps the mark icon', fx.mark_icon && 'fas fa-check' === fx.mark_icon.value, JSON.stringify( fx.mark_icon ) );

		// ------------------------------------------------------------ the public form, desktop
		const formPage = seed( 'page', { title: 'Choice style', slug: 'choice-style', content: `[refraction_form collection="${ slug }"]` } );
		const vctx = await browser.newContext( { viewport: { width: 1100, height: 1400 }, reducedMotion: 'reduce' } );
		const v = await vctx.newPage();
		watch( v, 'visitor' );
		await v.goto( formPage.url );
		await v.waitForSelector( 'form[data-rfb-form]' );
		const f = ( key ) => v.locator( `form [data-rfb-key="${ key }"]` );
		const vcard = f( 'rooms' ).locator( '.rfb-check' ).nth( 0 );
		const vm = await inner( vcard, '.rfb-opt-media' );
		check( 'site', 'the picture reaches the bottom right corner', vm.right <= 1 && vm.bottom <= 1, JSON.stringify( vm ) );
		check( 'site', 'the number fields sit under their tiles', ( await outside( f( 'extras' ) ) ).every( ( o ) => o.under && o.inside && o.clear ) );
		const fan = f( 'extras' ).locator( '.rfb-check' ).nth( 1 );
		await fan.locator( '[data-rfb-step="1"]' ).click();
		await fan.locator( '[data-rfb-step="1"]' ).click();
		await v.waitForTimeout( 300 );
		check( 'site', 'plus under the tile counts and picks it', await fan.locator( 'input[type=checkbox]' ).isChecked() && '2' === await fan.locator( '.rfb-qty-input' ).inputValue() );
		const vmark = await markStyle( fan );
		check( 'site', 'the picked tile shows its mark icon in its colors', '1' === vmark.opacity && 'rgb(28, 154, 91)' === vmark.bg && 'rgb(255, 255, 0)' === vmark.color && '4px' === vmark.radius, JSON.stringify( vmark ) );
		check( 'site', 'the mark sits on the top left corner, clear of the name', await fan.evaluate( clearOfName ) );
		await f( 'size' ).locator( '.rfb-check' ).nth( 1 ).click();
		const cmark = await markStyle( f( 'size' ).locator( '.rfb-check' ).nth( 1 ) );
		const cmarkOff = await markStyle( f( 'size' ).locator( '.rfb-check' ).nth( 0 ) );
		check( 'site', 'cards: an empty ring until picked, then filled in the mark Color (moved here from Selected) with the icon', 'rgb(212, 63, 58)' === cmark.bg && 'rgb(255, 255, 255)' === cmark.color && 'rgba(0, 0, 0, 0)' === cmarkOff.bg && 'rgba(0, 0, 0, 0)' === cmarkOff.color, JSON.stringify( [ cmark, cmarkOff ] ) );
		check( 'site', 'the Summary-read name is not changed by the mark', 'Ceiling Fan' === await fan.locator( 'input[type=checkbox]' ).evaluate( ( el ) => el.nextElementSibling.textContent.trim().replace( /\$.*/, '' ).trim() ) );
		await v.screenshot( { path: join( SHOTS, 'site.png' ), fullPage: true } );
		await Promise.all( [ v.waitForLoadState( 'load' ), v.click( 'button.rfb-submit' ) ] );
		await sleep( 800 );
		const rec = seed( 'latest', { collection: slug } ).record;
		const vals = rec && rec.values;
		check( 'submit', 'the count under the tile is stored (Ceiling Fan twice)', vals && Array.isArray( vals.extras ) && 2 === vals.extras.filter( ( x ) => 'fan' === x ).length, JSON.stringify( vals ) );
		await vctx.close();

		// ------------------------------------------------------------ phone (touch)
		const pctx = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } );
		const ph = await pctx.newPage();
		watch( ph, 'phone' );
		await ph.goto( formPage.url );
		await ph.waitForSelector( 'form[data-rfb-form]' );
		const pfield = ( key ) => ph.locator( `form [data-rfb-key="${ key }"]` );
		check( 'phone', 'nothing is wider than the screen', await ph.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ) );
		const pout = await outside( pfield( 'extras' ) );
		check( 'phone', 'the number fields sit under their tiles, inside their width, clear of the next row', pout.every( ( o ) => o.under && o.inside && o.clear ), JSON.stringify( pout ) );
		const pm = await inner( pfield( 'rooms' ).locator( '.rfb-check' ).nth( 0 ), '.rfb-opt-media' );
		check( 'phone', 'the picture still reaches the bottom right', pm.right <= 1 && pm.bottom <= 1, JSON.stringify( pm ) );
		const org = pfield( 'extras' ).locator( '.rfb-check' ).nth( 0 );
		await org.locator( '[data-rfb-step="1"]' ).scrollIntoViewIfNeeded();
		await org.locator( '[data-rfb-step="1"]' ).tap();
		await ph.waitForTimeout( 300 );
		check( 'phone', 'on a narrow tile the mark does not cover the name (long names too)', ( await pfield( 'extras' ).locator( '.rfb-check' ).evaluateAll( ( els, fn ) => els.map( ( el ) => new Function( 'return ' + fn )()( el ) ), clearOfName.toString() ) ).every( Boolean ) );
		check( 'phone', 'a tap on plus under the tile picks it and shows the mark', await org.locator( 'input[type=checkbox]' ).isChecked() && '1' === ( await markStyle( org ) ).opacity );
		await pfield( 'rooms' ).scrollIntoViewIfNeeded();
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

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall choice style checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

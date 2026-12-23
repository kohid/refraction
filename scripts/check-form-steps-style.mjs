#!/usr/bin/env node
/**
 * Steps and Number field style check (0.159.0, SQLite test site, Chromium): the Steps widget hides the title above each
 * step's fields; Style > Progress on top places Numbered steps left, center, right or justified (per device), shows all
 * step names, only the current one or none, and styles the numbers, the names and a box around them. Choices (many):
 * Style > Number field's Button height, and Widest with the number field outside the choice box. Panel, Edit Mode
 * (each setting shows at once), the site and a 390 px touch phone.
 *
 * Usage: node scripts/check-form-steps-style.mjs [--site /tmp/rf-ss-site] [--port 8971] [--shots /tmp/form-steps-style-shots]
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
const SITE = arg( 'site', '/tmp/rf-ss-site' );
const PORT = arg( 'port', '8971' );
const SHOTS = arg( 'shots', '/tmp/form-steps-style-shots' );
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

		await page.evaluate( async () => {
			const add = ( container, model ) => $e.run( 'document/elements/create', { container, model, options: { edit: false } } );
			const tick = () => new Promise( ( r ) => setTimeout( r, 400 ) );
			const box = add( refraction.getPreviewContainer(), { elType: 'container', settings: {} } );
			const steps = add( box, { elType: 'widget', widgetType: 'rfb-steps', settings: {
				step_layout: 'top', step_progress: 'steps', step_head_show: 'hide',
				pg_align: 'flex-end', pg_align_mobile: 'center', pg_titles_mobile: 'current',
				pg_num_size: { unit: 'px', size: 36 }, pg_num_bg_cur: '#1c9a5b', pg_num_color_cur: '#ffffff', pg_title_color_cur: '#1c9a5b',
				pg_box_bg: '#fff3c4', pg_box_padding: { unit: 'px', top: 12, right: 12, bottom: 12, left: 12, isLinked: true },
			} } );
			$e.run( 'document/repeater/insert', { container: steps, name: 'steps', model: { step_title: 'Confirm' } } );
			await tick();
			[ 'Your details', 'Extra Services', 'Confirm' ].forEach( ( title, index ) => $e.run( 'document/elements/settings', { container: steps.repeaters.steps.children[ index ], settings: { step_title: title }, options: { external: true } } ) );
			await tick();
			const kids = refraction.getContainer( steps.id ).children;
			add( kids[ 0 ], { elType: 'widget', widgetType: 'rfb-field-checkbox', settings: {
				field_label: 'Extras', field_key: 'extras', field_options: 'fan|Ceiling Fan\nblind|Clean Blinds', choice_look: 'tiles', choice_columns: 2, qty_outside: 'yes',
				qty_btn_height: { unit: 'px', size: 24 }, qty_height: { unit: 'px', size: 40 }, qty_widest: { unit: 'px', size: 120 },
				option_extras: [ { _id: 'e1', choice: 'fan', price: 10, qty: 'yes', qty_max: 5 }, { _id: 'e2', choice: 'blind', price: 10, qty: 'yes', qty_max: 5 } ],
			} } );
			add( kids[ 1 ], { elType: 'widget', widgetType: 'rfb-field-text', settings: { field_label: 'Car model', field_key: 'car' } } );
			add( kids[ 2 ], { elType: 'widget', widgetType: 'rfb-field-email', settings: { field_label: 'Email', field_key: 'email' } } );
			add( kids[ 2 ], { elType: 'widget', widgetType: 'rfb-submit', settings: { text: 'Send' } } );
			await tick();
		} );
		await page.waitForTimeout( 3000 );
		await page.evaluate( () => $e.run( 'navigator/close' ) ).catch( () => {} );

		const preview = page.frameLocator( '#refraction-preview-iframe' );
		const visible = ( id ) => page.locator( `.refraction-control-${ id }:visible` ).count().then( ( n ) => n >= 1 );
		const stepsC = () => page.evaluate( () => {
			const find = ( c ) => c.children.flatMap( ( x ) => [ x, ...find( x ) ] );
			return find( refraction.getPreviewContainer() ).find( ( c ) => c.model.get( 'widgetType' ) === 'rfb-steps' ).id;
		} );
		const sid = await stepsC();
		const setSteps = async ( settings ) => {
			await page.evaluate( ( [ id, s ] ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( id ), settings: s } ), [ sid, settings ] );
			await page.waitForTimeout( 1500 );
		};
		const acc = async ( text ) => {
			await openGroup( page, text ).catch( () => {} );
			await page.waitForTimeout( 400 );
		};
		// The progress row as drawn: where its first and last steps sit in the row, the names shown, the current number.
		const progress = ( root ) => root.locator( '.rfb-stepper' ).first().evaluate( ( ul ) => {
			const box = ul.closest( '.rfb-progress' ) || ul;
			const r = ul.getBoundingClientRect();
			const lis = Array.from( ul.children );
			const first = lis[ 0 ].getBoundingClientRect();
			const last = lis[ lis.length - 1 ].getBoundingClientRect();
			const cur = ul.querySelector( '.is-current .rfb-stepper-num' );
			return {
				leftGap: Math.round( first.left - r.left ), rightGap: Math.round( r.right - last.right ),
				names: lis.filter( ( li ) => 'none' !== getComputedStyle( li.querySelector( '.rfb-stepper-title' ) ).display ).map( ( li ) => li.querySelector( '.rfb-stepper-title' ).textContent ),
				num: cur ? { size: Math.round( cur.getBoundingClientRect().width ), bg: getComputedStyle( cur ).backgroundColor } : null,
				boxBg: getComputedStyle( box ).backgroundColor, oneLine: lis.every( ( li ) => Math.abs( li.getBoundingClientRect().top - first.top ) < 4 ),
			};
		} );
		const heads = ( root ) => root.locator( '.rfb-step .rfb-step-head, .rfb-step-slot .rfb-step-head' ).evaluateAll( ( els ) => els.filter( ( e ) => 'none' !== getComputedStyle( e ).display && e.offsetParent ).length );
		const qty = ( root ) => root.locator( '[data-rfb-key="extras"] .rfb-check.has-qty' ).first().evaluate( ( c ) => {
			const q = c.querySelector( '.rfb-opt-qty' ).getBoundingClientRect();
			const b = c.querySelector( '.rfb-count-btn' ).getBoundingClientRect();
			const r = c.getBoundingClientRect();
			return { w: Math.round( q.width ), h: Math.round( q.height ), btnH: Math.round( b.height ), centred: Math.abs( ( q.left - r.left ) - ( r.right - q.right ) ) <= 2, below: q.top >= r.bottom - 1 };
		} );

		// ------------------------------------------------------------ the panel
		await page.evaluate( ( id ) => { const c = refraction.getContainer( id ); $e.run( 'panel/editor/open', { model: c.model, view: c.view } ); }, sid );
		await page.waitForTimeout( 1000 );
		await page.locator( '.refraction-control-section_step_layout' ).click();
		await page.waitForTimeout( 500 );
		check( 'panel', 'Layout and progress: Step title above the fields (Show / Hide)', await visible( 'step_head_show' ) );
		await page.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
		await page.waitForTimeout( 600 );
		await page.locator( '.refraction-control-section_style_pg_top' ).click();
		await page.waitForTimeout( 600 );
		const want = [ 'pg_align', 'pg_titles', 'pg_gap', 'pg_space', 'pg_num_size', 'pg_num_font', 'pg_num_radius', 'pg_num_gap', 'pg_num_bg_todo', 'pg_title_typography_typography', 'pg_box_bg', 'pg_box_padding' ];
		const seen = {};
		for ( const head of [ null, 'Numbers', 'Step names', 'Box' ] ) {
			if ( head ) { await acc( head ); }
			for ( const id of want ) { seen[ id ] = seen[ id ] || await visible( id ); }
		}
		check( 'panel', 'Style > Progress on top: position, names, spaces, numbers, colors, names font, box', Object.values( seen ).every( Boolean ), JSON.stringify( seen ) );
		const aligns = await page.locator( '.refraction-control-pg_align input[type=radio]' ).evaluateAll( ( els ) => els.map( ( e ) => e.value ) );
		check( 'panel', 'Position offers left, center, right and justify', 'flex-start,center,flex-end,space-between' === aligns.join( ',' ), aligns.join( ',' ) );
		await page.screenshot( { path: join( SHOTS, 'panel-progress.png' ) } );

		// ------------------------------------------------------------ Edit Mode
		await preview.locator( '.rfb-stepper li' ).first().waitFor( { timeout: 10000 } );
		let ep = await progress( preview );
		check( 'edit mode', 'the progress sits on the right, 36px green current number, yellow box', ep.leftGap > 100 && ep.rightGap <= 14 && ep.num && 36 === ep.num.size && 'rgb(28, 154, 91)' === ep.num.bg && 'rgb(255, 243, 196)' === ep.boxBg, JSON.stringify( ep ) );
		check( 'edit mode', 'the step titles above the fields are hidden', 0 === await heads( preview ), String( await heads( preview ) ) );
		await setSteps( { pg_align: 'center' } );
		ep = await progress( preview );
		check( 'edit mode', 'Position: Center shows at once', Math.abs( ep.leftGap - ep.rightGap ) <= 14, JSON.stringify( ep ) );
		await setSteps( { pg_align: 'space-between' } );
		ep = await progress( preview );
		check( 'edit mode', 'Position: Justify spreads the steps over the width', ep.leftGap <= 14 && ep.rightGap <= 14, JSON.stringify( ep ) );
		await setSteps( { pg_titles: 'current' } );
		ep = await progress( preview );
		check( 'edit mode', 'Step names: only the current one', 1 === ep.names.length, JSON.stringify( ep.names ) );
		await setSteps( { pg_titles: '', step_head_show: 'show' } );
		check( 'edit mode', 'Step title: Show brings the title back', ( await heads( preview ) ) >= 1 );
		await setSteps( { step_head_show: 'hide' } );
		const eq = await qty( preview );
		check( 'edit mode', 'Number field outside: Widest 120px, centred under the choice, 40px high, 24px buttons', 120 === eq.w && eq.centred && eq.below && 40 === eq.h && 24 === eq.btnH, JSON.stringify( eq ) );
		await preview.locator( '.rfb-progress' ).first().screenshot( { path: join( SHOTS, 'editor-progress.png' ) } );
		await preview.locator( '[data-rfb-key="extras"]' ).screenshot( { path: join( SHOTS, 'editor-number.png' ) } );

		await page.evaluate( async () => {
			await $e.run( 'document/elements/settings', { container: refraction.settings.page.getEditedView().getContainer(), settings: { post_title: 'Steps style', rfb_min_seconds: 0, rfb_hourly_limit: 0 } } );
		} );
		await page.evaluate( () => $e.run( 'document/save/publish' ) );
		await page.waitForTimeout( 3500 );
		const docId = await page.evaluate( () => refraction.config.document.id );
		const map = JSON.parse( wp( [ 'eval', 'echo wp_json_encode( get_option( "refraction_fb_editor_forms" ) );' ] ) || '{}' );
		const slug = Object.keys( map ).find( ( k ) => map[ k ] === docId );
		const formPage = seed( 'page', { title: 'Steps style', slug: 'steps-style', content: `[refraction_form collection="${ slug }"]` } );

		// ------------------------------------------------------------ the site, desktop
		const vctx = await browser.newContext( { viewport: { width: 1100, height: 1200 }, reducedMotion: 'reduce' } );
		const v = await vctx.newPage();
		watch( v, 'visitor' );
		await v.goto( formPage.url );
		await v.waitForSelector( 'form[data-rfb-form] .rfb-stepper li' );
		const sp = await progress( v.locator( 'form' ) );
		check( 'site', 'Justify, all names, 36px green number, yellow box', sp.leftGap <= 14 && sp.rightGap <= 14 && 3 === sp.names.length && 36 === sp.num.size && 'rgb(28, 154, 91)' === sp.num.bg && 'rgb(255, 243, 196)' === sp.boxBg, JSON.stringify( sp ) );
		check( 'site', 'no step title above the fields', 0 === await heads( v.locator( 'form' ) ) );
		const sq = await qty( v.locator( 'form' ) );
		check( 'site', 'Number field outside: 120px wide, centred, 40px, 24px buttons', 120 === sq.w && sq.centred && sq.below && 40 === sq.h && 24 === sq.btnH, JSON.stringify( sq ) );
		await v.locator( 'form[data-rfb-form]' ).screenshot( { path: join( SHOTS, 'site.png' ) } );
		await vctx.close();

		// ------------------------------------------------------------ phone (touch)
		const pctx = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } );
		const ph = await pctx.newPage();
		watch( ph, 'phone' );
		await ph.goto( formPage.url );
		await ph.waitForSelector( 'form[data-rfb-form] .rfb-stepper li' );
		const pp = await progress( ph.locator( 'form' ) );
		check( 'phone', 'phone settings: centred, only the current name, on one line', Math.abs( pp.leftGap - pp.rightGap ) <= 14 && 1 === pp.names.length && pp.oneLine, JSON.stringify( pp ) );
		const plus = ph.locator( 'form [data-rfb-key="extras"] .rfb-check' ).nth( 0 ).locator( '[data-rfb-step="1"]' );
		await plus.tap();
		await plus.tap();
		await ph.waitForTimeout( 300 );
		check( 'phone', 'a tap on + counts (2)', '2' === await ph.locator( 'form [data-rfb-key="extras"] .rfb-check' ).nth( 0 ).locator( '.rfb-qty-input' ).inputValue() );
		check( 'phone', 'nothing wider than the screen', await ph.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ) );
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

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall steps style checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

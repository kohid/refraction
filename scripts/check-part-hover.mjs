#!/usr/bin/env node
/**
 * One hover choice per part (0.152.0-foundation.7), SQLite test site, Chromium.
 * - Phone Showcase's two buttons can each have their own hover: the first an animejs one (Pop, smooth), the second a
 *   classic CSS one (Grow);
 * - a Button with a smooth effect (Lift) moves on hover, and on a tap on a phone;
 * - the panel: Style > Hover animation lists "First button" and "Second button" under "Each part", the list holds the
 *   CSS effects and the smooth ones, and the element's own animation is under "Whole element".
 *
 * Usage: node scripts/check-part-hover.mjs [--site /tmp/rf-ph-site] [--port 8981] [--shots /tmp/part-hover-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-ph-site' );
const PORT = arg( 'port', '8981' );
const SHOTS = arg( 'shots', '/tmp/part-hover-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 700 ) }` }` );
};
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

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

const wp = ( args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const up = async () => {
	try {
		await fetch( `${ BASE }/wp-login.php` );
		return true;
	} catch {
		return false;
	}
};

function page( title, elements ) {
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
	return { id, url: `${ BASE }/?page_id=${ id }` };
}

const box = ( id, elements, settings = {} ) => ( { id, elType: 'container', settings: { content_width: 'boxed', boxed_width: { unit: 'px', size: 1100 }, padding: { unit: 'px', top: '30', right: '0', bottom: '30', left: '0', isLinked: false }, ...settings }, elements } );

const w = ( id, type, settings ) => ( { id, elType: 'widget', widgetType: type, settings, elements: [] } );

async function main() {
	if ( ! existsSync( join( WPDIR, 'wp-config.php' ) ) ) {
		throw new Error( `no WordPress at ${ WPDIR }; run scripts/setup-menu-test-site.sh` );
	}
	mkdirSync( SHOTS, { recursive: true } );
	let server;
	if ( ! ( await up() ) ) {
		server = spawn( 'php', [ '-S', `127.0.0.1:${ PORT }`, '-t', WPDIR ], { stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } } );
		for ( let i = 0; i < 50 && ! ( await up() ); i++ ) {
			await sleep( 200 );
		}
	}

	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];

	try {
		const demo = page( 'Part hover', [
			box( 'phbx001', [
				w( 'phps001', 'refraction-phone-showcase', { button_text: 'First', button_link: { url: '#a' }, button2_text: 'Second', button2_link: { url: '#b' }, button_hover_animation: 'rf-pop', button2_hover_animation: 'grow' } ),
				w( 'phbt001', 'button', { text: 'Lift me', hover_animation: 'rf-lift' } ),
			], { flex_direction: 'column' } ),
		] );

		const ctx = await browser.newContext( { viewport: { width: 1300, height: 900 } } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
		await p.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 1000 );
		const motion = async ( sel ) => {
			const el = p.locator( sel ).first();
			await el.scrollIntoViewIfNeeded();
			await p.mouse.move( 5, 5 );
			await sleep( 300 );
			const rect = await el.boundingBox();
			await p.mouse.move( rect.x + ( rect.width / 2 ), rect.y + ( rect.height / 2 ), { steps: 4 } );
			await sleep( 450 );
			return el.evaluate( ( n ) => getComputedStyle( n ).transform );
		};
		const classes = await p.evaluate( () => [ ...document.querySelectorAll( '.refraction-element-phps001 [class*="refraction-animation-"]' ) ].map( ( n ) => n.className.match( /refraction-animation-[a-z-]+/ )[ 0 ] ) );
		check( 'site', 'Phone Showcase: each button has its own hover (smooth Pop on the first, CSS Grow on the second)', classes.includes( 'refraction-animation-rf-pop' ) && classes.includes( 'refraction-animation-grow' ), classes.join( ' ' ) );
		const first = await motion( '.refraction-element-phps001 .refraction-animation-rf-pop' );
		check( 'site', 'the first button moves on hover (animejs)', first && 'none' !== first && 'matrix(1, 0, 0, 1, 0, 0)' !== first, first );
		const lifted = await motion( '.refraction-element-phbt001 .refraction-button' );
		check( 'site', 'a Button with Lift (smooth) rises on hover', /matrix\(.*, -\d/.test( lifted ), lifted );
		const vendors = await p.evaluate( () => [ ...document.querySelectorAll( 'script[src]' ) ].filter( ( x ) => /hover-motion/.test( x.src ) ).length );
		check( 'site', 'the hover script is loaded for parts that use a smooth effect', vendors >= 1, String( vendors ) );
		await ctx.close();

		const phone = await browser.newContext( { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } );
		const ph = await phone.newPage();
		await ph.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 1000 );
		const btn = ph.locator( '.refraction-element-phbt001 .refraction-button' );
		await btn.scrollIntoViewIfNeeded();
		await btn.evaluate( ( n ) => n.addEventListener( 'click', ( e ) => e.preventDefault() ) );
		await btn.tap();
		await sleep( 250 );
		const tapped = await btn.evaluate( ( n ) => getComputedStyle( n ).transform );
		const overflow = await ph.evaluate( () => document.documentElement.scrollWidth - document.documentElement.clientWidth );
		check( 'phone', 'a tap plays the smooth effect; nothing wider than the screen', 'none' !== tapped && 'matrix(1, 0, 0, 1, 0, 0)' !== tapped && overflow <= 1, `${ tapped } ${ overflow }` );
		await phone.close();

		// ---------------------------------------------------------------- the panel
		const ed = await ( await browser.newContext( { viewport: { width: 1600, height: 1000 } } ) ).newPage();
		ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'editor: ' + e.message ) );
		await ed.goto( `${ BASE }/wp-login.php` );
		await ed.fill( '#user_login', 'admin' );
		await ed.fill( '#user_pass', 'admin' );
		await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ demo.id }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
		await sleep( 3000 );
		await ed.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'phps001' ) } ) );
		await sleep( 900 );
		await ed.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
		await sleep( 500 );
		await ed.click( '.refraction-control-section_rf_hover_motion' );
		await sleep( 700 );
		const panel = await ed.evaluate( () => {
			const visible = ( sel ) => [ ...document.querySelectorAll( sel ) ].filter( ( x ) => x.offsetParent );
			const titles = visible( '#refraction-controls .refraction-control-type-hover_animation .refraction-control-title' ).map( ( x ) => x.textContent.trim() );
			const options = [ ...( document.querySelector( '.refraction-control-button_hover_animation select' )?.options || [] ) ].map( ( o ) => o.value );
			const headings = visible( '.refraction-control-rf_quick_hover_heading .refraction-control-title, .refraction-control-rf_whole_hover_heading .refraction-control-title' ).map( ( x ) => x.textContent.trim() );
			return { titles, options, headings };
		} );
		check( 'panel', 'Style > Hover animation: "First button" and "Second button" under "Each part", the element\'s own animation under "Whole element"', [ 'First button', 'Second button' ].every( ( name ) => panel.titles.includes( name ) ) && 'Each part,Whole element' === panel.headings.join(), JSON.stringify( panel.titles.concat( panel.headings ) ) );
		check( 'panel', 'one list per part with the CSS effects and the smooth ones', panel.options.includes( 'grow' ) && panel.options.includes( 'rf-pop' ) && panel.options.includes( 'rf-lift' ), panel.options.slice( 0, 6 ).join( ' ' ) );
		await ed.screenshot( { path: join( SHOTS, 'panel.png' ) } );

		check( 'errors', 'no script errors on the site or in the editor', 0 === errors.length, errors.join( ' || ' ) );
	} finally {
		await browser.close();
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

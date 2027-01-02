#!/usr/bin/env node
/**
 * The Refraction logo and the loading screen (0.207.0, SQLite test site, Chromium):
 * - every logo file and every copy of its paths in the code is the owner's line mark; the old logo is nowhere;
 * - in the light, dark and every Refraction look the logo stands out from what is behind it (3 to 1 or more): the
 *   loading screen, the editor's rail, the dashboard, the admin menu;
 * - the loading screen draws the mark and the name, then light runs through it; still with reduced motion; fits a phone;
 * - the "View details" window and the update list show the logo from the plugin's own files;
 * - the editor finishes loading in a background tab: the page is run with a background tab's rules (hidden, no
 *   animation frames, timers at most once a second); before 0.117.0 the preview finished first, the panel failed on the
 *   missing document settings and the loading screen stayed until the tab was shown again.
 *
 * Usage: node scripts/check-logo-loader.mjs [--site /tmp/rf-logo-site] [--port 8961] [--shots /tmp/logo-shots]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-logo-site' );
const PORT = arg( 'port', '8961' );
const SHOTS = arg( 'shots', '/tmp/logo-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const PLUGIN = join( WPDIR, 'wp-content/plugins/refraction' );


// The two sides of Automatic, and Refraction's own looks. --looks a,b runs some of them.
const LOOKS = arg( 'looks', 'auto-light,auto-dark,daylight,graphite,ember,blueprint,contrast' ).split( ',' ).filter( Boolean );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 500 ) }` }` );
};
const read = ( f ) => ( existsSync( f ) ? readFileSync( f, 'utf8' ) : '' );
const wp = ( args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8' } );

/** A background tab's rules, in the page and its preview frame, until window.__wake(). */
function background() {
	const top = window.top === window;
	const state = top ? ( window.__bg = { on: true, raf: [] } ) : window.top.__bg;

	if ( state && state.on ) {
		Object.defineProperty( document, 'hidden', { get: () => window.top.__bg.on, configurable: true } );
		Object.defineProperty( document, 'visibilityState', { get: () => ( window.top.__bg.on ? 'hidden' : 'visible' ), configurable: true } );
		const raf = window.requestAnimationFrame.bind( window );
		window.requestAnimationFrame = ( cb ) => {
			if ( window.top.__bg.on ) {
				window.top.__bg.raf.push( () => raf( cb ) );
				return 0;
			}
			return raf( cb );
		};
		const timeout = window.setTimeout.bind( window );
		window.setTimeout = ( fn, ms, ...rest ) => timeout( fn, window.top.__bg.on ? Math.max( 1000, ms || 0 ) : ms, ...rest );
	}

	if ( top ) {
		window.__wake = () => {
			state.on = false;
			state.raf.splice( 0 ).forEach( ( f ) => f() );
		};
	}
}

/** Refraction's look for the signed-in person; none is Automatic. */
const setLook = ( look ) => wp( [ 'eval', `$u = get_user_by( 'login', 'admin' )->ID; '${ look }' ? update_user_meta( $u, 'refraction_ui_theme', '${ look }' ) : delete_user_meta( $u, 'refraction_ui_theme' );` ] );

/** What of the loading screen is drawn, and how much of it moves. Runs in the page. */
const MOVING = () => {
	const n = ( q ) => document.querySelectorAll( `#refraction-loading ${ q } path` ).length;
	const svg = [ ...document.querySelectorAll( '#refraction-loading svg' ) ];
	return { lines: n( '.refraction-loader__lines' ), letters: n( '.refraction-loader__word' ), light: n( '.refraction-loader__light' ), running: svg.flatMap( ( e ) => e.getAnimations( { subtree: true } ) ).filter( ( a ) => 'running' === a.playState ).length };
};

/** The contrast of each selector's ink with the first solid color behind it. Runs in the page. */
const CONTRAST = ( selectors ) => {
	const ctx = document.createElement( 'canvas' ).getContext( '2d', { willReadFrequently: true } );
	const rgba = ( color ) => {
		ctx.clearRect( 0, 0, 1, 1 );
		ctx.fillStyle = color;
		ctx.fillRect( 0, 0, 1, 1 );
		return [ ...ctx.getImageData( 0, 0, 1, 1 ).data ];
	};
	const light = ( c ) => c.slice( 0, 3 ).map( ( v ) => v / 255 ).map( ( v ) => ( v <= 0.03928 ? v / 12.92 : ( ( v + 0.055 ) / 1.055 ) ** 2.4 ) ).reduce( ( s, v, i ) => s + v * [ 0.2126, 0.7152, 0.0722 ][ i ], 0 );
	return selectors.map( ( q ) => {
		const el = document.querySelector( q );
		if ( ! el ) {
			return 0;
		}
		const c = getComputedStyle( el );
		const ink = el instanceof SVGElement ? ( 'none' === c.stroke ? c.fill : c.stroke ) : c.color;
		let back = [ 255, 255, 255, 255 ];
		for ( let up = el; up; up = up.parentElement ) {
			const b = rgba( getComputedStyle( up ).backgroundColor );
			if ( 255 === b[ 3 ] ) {
				back = b;
				break;
			}
		}
		const [ x, y ] = [ light( rgba( ink ) ), light( back ) ].sort( ( m, n ) => n - m );
		return Math.round( ( ( x + 0.05 ) / ( y + 0.05 ) ) * 10 ) / 10;
	} );
};

async function login( page ) {
	await page.goto( `${ BASE }/wp-login.php` );
	await page.fill( '#user_login', 'admin' );
	await page.fill( '#user_pass', 'admin' );
	await Promise.all( [ page.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), page.click( '#wp-submit' ) ] );
}

async function main() {
	if ( ! existsSync( join( WPDIR, 'wp-config.php' ) ) ) {
		throw new Error( `no WordPress at ${ WPDIR }; run scripts/setup-menu-test-site.sh` );
	}
	mkdirSync( SHOTS, { recursive: true } );

	// ------------------------------------------------------------ the files
	const file = ( f ) => read( join( PLUGIN, 'assets/images', f ) );
	const logo = file( 'refraction-logo.svg' );
	const OLD = /M173\.6 500|173\.636,500/;
	check( 'files', 'the logo is the owner\'s eleven lines in their ink, with a light twin for dark backgrounds', 11 === ( logo.match( /<path/g ) || [] ).length && logo.includes( 'M128 8.5L246.4 78.3L246.4 223.3L128 291.5L9.6 223.3L9.6 78.3Z' ) && /stroke="#454a4b"/.test( logo ) && file( 'refraction-logo-light.svg' ) === logo.replace( '#454a4b', '#f3f5f5' ), logo.slice( 0, 200 ) );
	const small = ( file( 'refraction-mark.svg' ).match( / d="([^"]+)"/ ) || [] )[ 1 ] || 'none';
	const brand = read( join( PLUGIN, 'core/utils/brand.php' ) );
	check( 'files', 'the paths in the PHP are the ones in the files', brand.includes( `SMALL_MARK = '${ small }'` ) && ( logo.match( / d="([^"]+)"/g ) || [ 'none' ] ).every( ( d ) => brand.includes( `'${ d.slice( 4, -1 ) }'` ) ) );
	const wordmarks = [ 'logo-panel.svg', 'logo-platform.svg' ].map( file );
	check( 'files', 'the name is drawn in its own round lettering, not in a font of the computer', wordmarks.every( ( w ) => w && ! /<text/.test( w ) && 12 === ( w.match( /<path/g ) || [] ).length && /stroke-linecap="round"/.test( w ) && 6 === ( w.match( /A52 52/g ) || [] ).length ) );
	let old = '';
	try {
		old = execFileSync( 'grep', [ '-rlE', OLD.source, PLUGIN, '--include=*.js', '--include=*.svg', '--include=*.php', '--include=*.css' ], { encoding: 'utf8' } );
	} catch ( e ) {} // grep ends with 1 when it finds nothing.
	check( 'files', 'the old logo is nowhere in the plugin', ! old, old );
	const theme = [ 'themes/just-refraction/style.css', 'themes/just-refraction/readme.txt' ].map( ( f ) => read( join( process.cwd(), f ) ) );
	check( 'theme', 'Just Refraction is by Refraction', /^Author: Refraction$/m.test( theme[ 0 ] ) && ! /contributors,/.test( theme[ 1 ] ) );

	const pid = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', '--post_title=Logo check', '--porcelain' ] ).trim().split( '\n' ).pop();
	wp( [ 'post', 'meta', 'update', pid, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_data', JSON.stringify( [ { id: 'lc00001', elType: 'container', settings: {}, elements: [ { id: 'lc00002', elType: 'widget', widgetType: 'heading', settings: { title: 'Hello' }, elements: [] } ] } ] ) ] );

	const browser = await chromium.launch( { executablePath: arg( 'chromium', '/opt/pw-browsers/chromium' ) } );

	try {
		const ctx = await browser.newContext( { viewport: { width: 1400, height: 900 } } );
		const p = await ctx.newPage();
		await login( p );

		// ------------------------------------------------------------ admin menu icon
		await p.goto( `${ BASE }/wp-admin/` );
		const icon = await p.evaluate( () => {
			const el = document.querySelector( '#toplevel_page_refraction-home .wp-menu-image' );
			const bg = el ? getComputedStyle( el ).backgroundImage : '';
			const m = bg.match( /base64,([^")]+)/ );
			return m ? atob( m[ 1 ] ) : bg;
		} );
		check( 'admin', 'the Refraction menu icon is the small mark', icon.includes( small ), icon.slice( 0, 160 ) );
		await p.locator( '#toplevel_page_refraction-home' ).screenshot( { path: join( SHOTS, 'menu-icon.png' ) } );

		// ------------------------------------------------------------ the loading screen, held while the preview is slow
		let release;
		const held = new Promise( ( r ) => ( release = r ) );
		await p.route( /refraction-preview=/, async ( route ) => {
			await held;
			await route.continue().catch( () => {} );
		} );
		await p.goto( `${ BASE }/wp-admin/post.php?post=${ pid }&action=refraction`, { waitUntil: 'domcontentloaded', timeout: 120000 } );
		await p.waitForSelector( '#refraction-loading .refraction-loader__mark' );
		const loading = p.locator( '#refraction-loading' );
		const early = await p.evaluate( MOVING );
		check( 'loader', 'the loading screen draws the logo and the name, and light runs through them', early.lines === 11 && early.letters === 10 && early.light === 6 && early.running >= 6, JSON.stringify( early ) );
		await loading.screenshot( { path: join( SHOTS, 'editor-loading-1.png' ) } );
		await p.waitForTimeout( 2600 );
		const one = await loading.screenshot( { path: join( SHOTS, 'editor-loading-2.png' ) } );
		await p.waitForTimeout( 350 );
		const two = await loading.screenshot();
		check( 'loader', 'it keeps moving while the editor loads', ! one.equals( two ) );
		check( 'loader', 'its text is a plain word, not spaced capitals', await p.evaluate( () => {
			const c = getComputedStyle( document.querySelector( '#refraction-loading .refraction-loading-title' ) );
			return 'none' === c.textTransform && 13 <= parseFloat( c.fontSize );
		} ) );
		await p.emulateMedia( { reducedMotion: 'reduce' } );
		await p.waitForTimeout( 200 );
		const still = await p.evaluate( MOVING );
		await loading.screenshot( { path: join( SHOTS, 'editor-loading-still.png' ) } );
		check( 'loader', 'with reduced motion the whole logo stands still', 0 === still.running && 11 === still.lines, JSON.stringify( still ) );
		await p.emulateMedia( { reducedMotion: 'no-preference' } );
		await p.setViewportSize( { width: 390, height: 844 } );
		const phone = await p.evaluate( () => [ ...document.querySelectorAll( '#refraction-loading svg' ) ].map( ( e ) => e.getBoundingClientRect() ).every( ( r ) => r.width > 90 && r.left >= 0 && r.right <= 390 ) );
		await loading.screenshot( { path: join( SHOTS, 'editor-loading-phone.png' ) } );
		check( 'loader', 'it fits a phone', phone );
		await p.setViewportSize( { width: 1400, height: 900 } );
		release();
		await p.waitForFunction( () => 'none' === getComputedStyle( document.getElementById( 'refraction-loading' ) ).display, null, { timeout: 60000 } );

		// ------------------------------------------------------------ in the editor
		const glyph = await p.evaluate( () => {
			const i = document.createElement( 'i' );
			i.className = 'rficon-refraction-circle';
			i.style.color = 'rgb(1, 2, 3)';
			document.body.appendChild( i );
			const c = getComputedStyle( i, '::before' );
			const out = `${ c.maskImage || c.webkitMaskImage } ${ c.backgroundColor }`;
			i.remove();
			return out;
		} );
		check( 'editor', 'the logo icon (rficon-refraction-*) is the small mark in the color of the text', /refraction-mark\.svg/.test( glyph ) && glyph.includes( 'rgb(1, 2, 3)' ), glyph );

		// ------------------------------------------------------------ every look
		for ( const look of LOOKS ) {
			const auto = look.startsWith( 'auto' );
			setLook( auto ? '' : look );
			await p.emulateMedia( { colorScheme: 'auto-dark' === look ? 'dark' : 'light' } );
			await p.unroute( /refraction-preview=/ );
			let go;
			const wait = new Promise( ( r ) => ( go = r ) );
			await p.route( /refraction-preview=/, async ( route ) => {
				await wait;
				await route.continue().catch( () => {} );
			} );
			await p.goto( `${ BASE }/wp-admin/post.php?post=${ pid }&action=refraction`, { waitUntil: 'domcontentloaded', timeout: 120000 } );
			await p.waitForSelector( '#refraction-loading .refraction-loader__mark' );
			await p.waitForTimeout( 1900 );
			const screen = await p.evaluate( CONTRAST, [ '#refraction-loading .refraction-loader__lines', '#refraction-loading .refraction-loader__word', '#refraction-loading .refraction-loading-title' ] );
			await loading.screenshot( { path: join( SHOTS, `look-${ look }-loading.png` ) } );
			go();
			await p.waitForSelector( '.rf-er-rail__logo svg', { state: 'attached', timeout: 60000 } );
			await p.focus( '.rf-er-edge[data-side="left"]' );
			await p.keyboard.press( 'Enter' );
			await p.waitForTimeout( 500 );
			await p.waitForFunction( () => 'none' === getComputedStyle( document.getElementById( 'refraction-loading' ) ).display, null, { timeout: 60000 } );
			const rail = await p.evaluate( CONTRAST, [ '.rf-er-rail__logo svg path' ] );
			const mark = await p.evaluate( ( d ) => !! document.querySelector( `.rf-er-rail__logo svg path[d="${ d }"]` ), small );
			await p.screenshot( { path: join( SHOTS, `look-${ look }-rail.png` ), clip: { x: 0, y: 0, width: 420, height: 260 } } );
			await p.goto( `${ BASE }/wp-admin/admin.php?page=refraction-home` );
			const home = await p.evaluate( CONTRAST, [ '.rfws-brand__mark path', '.rfws-brand__word path' ] );
			await p.screenshot( { path: join( SHOTS, `look-${ look }-home.png` ), clip: { x: 0, y: 0, width: 700, height: 260 } } );
			const all = [ ...screen, ...rail, ...home ];
			check( `look ${ look }`, 'the logo and the name read on the loading screen, the rail and the dashboard', mark && all.every( ( c ) => c >= 3 ) && screen[ 2 ] >= 4.5, JSON.stringify( { mark, screen, rail, home } ) );
		}
		setLook( '' );
		await p.emulateMedia( { colorScheme: 'light' } );

		// ------------------------------------------------------------ WordPress's own plugin screens
		const plugin = 'refraction/refraction.php';
		const php = `$u = (object) [ 'response' => [], 'no_update' => [] ]; set_site_transient( 'refraction_update_release', [ 'version' => '99.0.0', 'url' => 'https://example.com', 'package' => 'https://example.com/a.zip', 'published' => '2026-01-01', 'changelog' => '<p>x</p>' ], 600 ); $u = apply_filters( 'pre_set_site_transient_update_plugins', $u ); echo wp_json_encode( $u->response[ '${ plugin }' ] ?? null );`;
		const offer = JSON.parse( wp( [ 'eval', php ] ).split( '\n' ).filter( ( l ) => l.startsWith( '{' ) || 'null' === l ).pop() || 'null' );
		check( 'WordPress', 'the update list gets the logo from the plugin\'s own files', !! offer && !! offer.icons && Object.values( offer.icons ).every( ( u ) => u.startsWith( BASE ) && existsSync( join( PLUGIN, u.split( '/plugins/refraction/' )[ 1 ] ) ) ), JSON.stringify( offer ) );
		await p.setViewportSize( { width: 772, height: 700 } );
		await p.goto( `${ BASE }/wp-admin/plugin-install.php?tab=plugin-information&plugin=refraction` );
		const banner = await p.evaluate( async () => {
			const el = document.getElementById( 'plugin-information-title' );
			const src = ( getComputedStyle( el ).backgroundImage.match( /url\("([^"]+)"/ ) || [] )[ 1 ] || '';
			const img = new Image();
			await new Promise( ( r ) => {
				img.onload = img.onerror = r;
				img.src = src;
			} );
			return { src, width: img.naturalWidth, points: document.querySelectorAll( '#section-description li' ).length };
		} );
		check( 'WordPress', '"View details" opens with the logo and says what Refraction does', banner.src.startsWith( BASE ) && 772 === banner.width && 4 === banner.points, JSON.stringify( banner ) );
		await p.screenshot( { path: join( SHOTS, 'details.png' ) } );
		wp( [ 'transient', 'delete', 'refraction_update_release', '--network' ] );

		// ------------------------------------------------------------ a background tab
		const bgCtx = await browser.newContext( { viewport: { width: 1400, height: 900 } } );
		const b = await bgCtx.newPage();
		const errors = [];
		b.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await login( b );
		await b.addInitScript( background );
		const start = Date.now();
		await b.goto( `${ BASE }/wp-admin/post.php?post=${ pid }&action=refraction`, { waitUntil: 'commit', timeout: 120000 } );
		const done = await b.waitForFunction( () => {
			const l = document.getElementById( 'refraction-loading' );
			return l && 'none' === getComputedStyle( l ).display && 'hidden' === document.visibilityState;
			// Polled on a timer: Playwright's default polling uses animation frames, which a background tab does not run.
		}, null, { timeout: 60000, polling: 300 } ).then( () => true ).catch( () => false );
		const took = Date.now() - start;
		const state = await b.evaluate( () => ( { hidden: document.visibilityState, panel: !! document.querySelector( '#refraction-panel .refraction-panel-category, #refraction-panel-elements-categories' ), preview: !! ( window.refraction && window.refraction.loaded ) } ) );
		check( 'background tab', 'with a background tab\'s rules (hidden, no animation frames, slow timers) the editor finishes loading without coming back to the tab', done && state.preview && 0 === errors.length, JSON.stringify( { done, took, state, errors: errors.slice( 0, 3 ) } ) );
		await b.evaluate( () => window.__wake() );
		await b.waitForTimeout( 800 );
		check( 'background tab', 'and once shown the panel and the preview are there', await b.evaluate( () => !! document.querySelector( '.refraction-panel-category' ) && !! document.getElementById( 'refraction-preview-iframe' ).contentDocument.querySelector( '.refraction-widget-heading' ) ) );
		await b.screenshot( { path: join( SHOTS, 'editor-after-background.png' ) } );
		await bgCtx.close();
	} finally {
		await browser.close();
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall logo and loader checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

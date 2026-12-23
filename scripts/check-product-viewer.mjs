#!/usr/bin/env node
/**
 * 3D Product Viewer (0.204.0-foundation.5), SQLite test site, Chromium with software WebGL. The site: the 3D library is
 * fetched only near the screen, turning, zooming, points and their cards, keys, buttons, the full window; plain, Draco
 * and Meshopt models, a file that is gone; phones (swipe, sheet); less motion and no WebGL; and the editor: a point put
 * by clicking the product, dragged, undone, "Use The View I See Now", settings that keep the running 3D, typing that
 * does not draw the widget again, and the published page.
 *
 * Usage: node scripts/check-product-viewer.mjs [--site DIR] [--port N] [--shots DIR] [--only library,site,files,phone,still,editor]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-cur-site' );
const PORT = arg( 'port', '8982' );
const SHOTS = arg( 'shots', '/tmp/product-viewer-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 500 ) }` }` );
};
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

function findChromium() {
	if ( process.env.CHROMIUM ) {
		return process.env.CHROMIUM;
	}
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

function wp( args, { allowFail = false } = {} ) {
	try {
		return execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } );
	} catch ( e ) {
		if ( allowFail ) {
			return null;
		}
		throw new Error( `wp ${ args.join( ' ' ).slice( 0, 120 ) } failed: ${ String( e.stderr || e.message ).slice( 0, 600 ) }` );
	}
}
const logSize = () => ( existsSync( LOG ) ? statSync( LOG ).size : 0 );
const logTail = ( from ) => ( existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( from ) : '' );
const up = async () => {
	try {
		await fetch( `${ BASE }/wp-login.php` ); return true;
	} catch {
		return false;
	}
};

const made = [];
function page( title, elements, settings = {} ) {
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] ).trim();
	made.push( id );
	for ( const [ k, v ] of [ [ '_refraction_edit_mode', 'builder' ], [ '_refraction_template_type', 'wp-page' ], [ '_refraction_data', JSON.stringify( elements ) ], [ '_wp_page_template', 'refraction_canvas' ] ] ) {
		wp( [ 'post', 'meta', 'update', id, k, v ] );
	}
	wp( [ 'post', 'meta', 'update', id, '_refraction_page_settings', JSON.stringify( settings ), '--format=json' ] );
	return { id, url: `${ BASE }/?page_id=${ id }` };
}
const GL = [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist' ];
const near = ( a, b, by = 2 ) => Math.abs( a - b ) <= by;
const viewer = ( id, settings = {} ) => ( { id: `c${ id }`, elType: 'container', isInner: false, settings: {}, elements: [ { id, elType: 'widget', widgetType: 'product-viewer', settings, elements: [] } ] } );
const space = ( id, vh ) => ( { id, elType: 'container', isInner: false, settings: { min_height: { unit: 'vh', size: vh } }, elements: [] } );
const point = ( n, extra = {} ) => ( { _id: `pt${ n }`, point_title: `Point ${ n }`, point_text: `Text ${ n }`, ...extra } );
// The running viewer in a page or the editor's preview.
const state = ( f, id = '' ) => f.evaluate( ( wid ) => {
	const root = document.querySelector( wid ? `[data-id="${ wid }"] .rfpv` : '.rfpv' );
	const v = root.rfProductViewer;
	return { cls: root.className, yaw: v?.view.yaw, pitch: v?.view.pitch, zoom: v?.view.zoom, open: v?.open?.id || '', frames: v?.frames, places: v?.points.map( ( p ) => p.item.dataset.place ), card: root.querySelector( '.rfpv-card:not([hidden]) .rfpv-title' )?.textContent || '', status: root.querySelector( '.rfpv-status' ).textContent };
}, id );
const ready = ( f, id = '' ) => f.waitForSelector( `${ id ? `[data-id="${ id }"] ` : '' }.rfpv.is-ready`, { timeout: 30000 } );
const settle = ( f, id = '' ) => f.waitForFunction( ( wid ) => {
	const v = document.querySelector( wid ? `[data-id="${ wid }"] .rfpv` : '.rfpv' )?.rfProductViewer;
	return v && ! v.moving;
}, id, { timeout: 15000 } );
// Whether the canvas shows more than its background: how many of its pixels are the product's.
const drawn = ( f, id = '' ) => f.evaluate( ( wid ) => {
	const v = document.querySelector( wid ? `[data-id="${ wid }"] .rfpv` : '.rfpv' ).rfProductViewer;
	v.aim();
	v.renderer.render( v.scene, v.camera );
	const c = document.createElement( 'canvas' );
	c.width = c.height = 80;
	const g = c.getContext( '2d' );
	g.drawImage( v.canvas, 0, 0, 80, 80 );
	const d = g.getImageData( 0, 0, 80, 80 ).data;
	let n = 0;
	for ( let i = 3; i < d.length; i += 4 ) {
		n += d[ i ] > 200 ? 1 : 0;
	}
	return Math.round( n / 64 );
}, id );

async function main() {
	mkdirSync( SHOTS, { recursive: true } );
	let server;
	if ( ! ( await up() ) ) {
		server = spawn( 'php', [ '-S', `127.0.0.1:${ PORT }`, '-t', WPDIR ], { stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } } );
		for ( let i = 0; i < 50 && ! ( await up() ); i++ ) {
			await sleep( 200 );
		}
	}

	const logStart = logSize();
	const errors = [];
	const browser = await chromium.launch( { executablePath: findChromium(), args: GL } );
	const open = async ( url, options = {}, from = browser ) => {
		const p = await ( await from.newContext( { viewport: { width: 1280, height: 800 }, ...options } ) ).newPage();
		p.on( 'pageerror', ( e ) => errors.push( `${ e.message } @ ${ p.url() } ${ String( e.stack ).split( '\n' ).slice( 1, 5 ).join( ' < ' ) }` ) );
		p.asked = [];
		p.on( 'request', ( r ) => p.asked.push( r.url() ) );
		await p.goto( url, { waitUntil: 'load' } );
		return p;
	};
	const files = {};
	for ( const kind of [ 'plain', 'draco', 'meshopt' ] ) {
		const id = wp( [ 'media', 'import', fileURLToPath( new URL( `./fixtures/vase-${ kind }.glb`, import.meta.url ) ), '--porcelain', '--user=1' ] ).trim();
		made.push( id );
		files[ kind ] = { id: Number( id ), url: wp( [ 'post', 'get', id, '--field=guid' ] ).trim().replace( /^https?:\/\/[^/]+/, BASE ) };
	}

	const parts = {
		async library() {
			const pg = page( 'PV library', [ space( 'sp1', 260 ), viewer( 'pvlib' ), space( 'sp2', 100 ), viewer( 'pvclick', { load: 'click', load_text: 'Show it in 3D' } ) ] );
			const p = await open( pg.url );
			const heavy = () => p.asked.filter( ( u ) => /build-scene-frontend/.test( u ) ).length;
			await sleep( 600 );
			check( 'library', 'far from the screen: the 3D library is not fetched', 0 === heavy() && p.asked.some( ( u ) => /product-viewer-frontend/.test( u ) ), p.asked.filter( ( u ) => /\.js/.test( u ) ).slice( -4 ).join() );
			await p.evaluate( () => document.querySelector( '[data-id="pvlib"]' ).scrollIntoView() );
			await ready( p, 'pvlib' );
			check( 'library', 'near the screen: fetched once, the product shows', 1 === heavy() && await drawn( p, 'pvlib' ) > 4, `${ heavy() } ${ await drawn( p, 'pvlib' ) }` );
			await p.evaluate( () => document.querySelector( '[data-id="pvclick"]' ).scrollIntoView() );
			await sleep( 700 );
			const wait = await p.evaluate( () => document.querySelector( '[data-id="pvclick"] .rfpv' ).className );
			const before = await p.evaluate( () => document.querySelector( '[data-id="pvlib"] .rfpv' ).rfProductViewer.frames );
			await p.click( '[data-id="pvclick"] .rfpv-start' );
			await ready( p, 'pvclick' );
			check( 'library', 'with a button: starts only when it is pressed, the library is not fetched again', ! /is-(ready|loading)/.test( wait ) && 1 === heavy(), wait );
			await sleep( 500 );
			const after = await p.evaluate( () => document.querySelector( '[data-id="pvlib"] .rfpv' ).rfProductViewer.frames );
			check( 'library', 'off the screen it draws nothing', after - before <= 1, `${ before } ${ after }` );
			const others = p.asked.filter( ( u ) => ! u.startsWith( BASE ) && ! /^(blob|data):/.test( u ) && /three|draco|glb|wasm|unpkg|jsdelivr|gstatic/.test( u ) );
			check( 'library', 'nothing 3D comes from another server', 0 === others.length, others.join() );
			await p.context().close();
		},
		async site() {
			const link = { url: '#more', is_external: '', nofollow: '' };
			const pg = page( 'PV site', [ viewer( 'pvsite', { spin_speed: { size: 40 }, tools: [ 'zoom', 'spin', 'reset', 'full' ], points: [ point( 1, { place: '0.13 0.306 -0.252 0 0.294 0.956', link, link_text: 'See the wool' } ), point( 2, { place: '0.466 0.178 0.326 0 0.999 -0.035', turn: '' } ), point( 3, { place: 'javascript:alert(1)', point_title: '<b>Bold</b>' } ) ] } ), space( 'sp3', 120 ) ] );
			const p = await open( pg.url );
			await ready( p );
			const box = await p.locator( '.rfpv-stage' ).boundingBox();
			const mid = [ box.x + ( box.width / 2 ), box.y + 60 ];
			let a = await state( p );
			await sleep( 1000 );
			let b = await state( p );
			check( 'site', 'it turns slowly by itself, and starts at the set angle', a.yaw >= 30 && b.yaw > a.yaw + 3, `${ a.yaw } ${ b.yaw }` );
			check( 'site', 'a place that is no place is dropped, a title is text', '' === ( await p.getAttribute( '[data-row="pt3"]', 'data-place' ) ) && 0 === await p.locator( '.rfpv-title b' ).count() );
			await p.mouse.move( ...mid );
			await p.mouse.down();
			await p.mouse.move( mid[ 0 ] + 150, mid[ 1 ] + 40, { steps: 6 } );
			await sleep( 120 );
			b = await state( p );
			await p.mouse.move( mid[ 0 ] - 150, mid[ 1 ] + 40, { steps: 6 } );
			await sleep( 150 );
			a = await state( p );
			await p.mouse.up();
			check( 'site', 'dragging turns it to both sides and lifts the view', a.yaw > b.yaw + 30 && b.pitch > 20, `${ b.yaw } ${ a.yaw } ${ b.pitch }` );
			await sleep( 700 );
			b = await state( p );
			check( 'site', 'after a touch it rests, and the hint is gone', near( b.yaw, a.yaw, 1 ) && '0' === await p.evaluate( () => getComputedStyle( document.querySelector( '.rfpv-hint' ) ).opacity ), `${ a.yaw } ${ b.yaw }` );
			await p.mouse.wheel( 0, 300 );
			await sleep( 400 );
			check( 'site', 'the wheel scrolls the page and does not zoom', await p.evaluate( () => window.scrollY ) > 100 && 1 === ( await state( p ) ).zoom );
			await p.evaluate( () => window.scrollTo( 0, 0 ) );
			await p.mouse.move( ...mid );
			await p.keyboard.down( 'Control' );
			await p.mouse.wheel( 0, -60 );
			await p.keyboard.up( 'Control' );
			await sleep( 200 );
			check( 'site', 'Ctrl and the wheel zooms', ( await state( p ) ).zoom > 1.3 );
			for ( let i = 0; i < 6; i++ ) {
				await p.click( '[data-tool="in"]' );
			}
			await settle( p );
			check( 'site', 'the button comes closer, up to the closest zoom', near( ( await state( p ) ).zoom, 3, 0.01 ), ( await state( p ) ).zoom );
			await p.click( '[data-tool="reset"]' );
			await settle( p );
			a = await state( p );
			check( 'site', 'back to the start', near( a.zoom, 1, 0.01 ) && near( ( ( a.yaw % 360 ) + 360 ) % 360, 30, 1 ) && near( a.pitch, 14, 1 ), JSON.stringify( a ) );
			await p.click( '[data-tool="spin"]' );
			a = await state( p );
			await sleep( 500 );
			check( 'site', 'the turning is stopped by its button, whose name changes', near( a.yaw, ( await state( p ) ).yaw, 0.01 ) && 'Start turning' === await p.getAttribute( '[data-tool="spin"]', 'aria-label' ) );
			await p.locator( '[data-row="pt1"] .rfpv-point' ).click();
			await settle( p );
			await sleep( 350 );
			a = await state( p );
			const fits = await p.evaluate( () => {
				const s = document.querySelector( '.rfpv-stage' ).getBoundingClientRect();
				const c = document.querySelector( '.rfpv-card:not([hidden])' ).getBoundingClientRect();
				const m = document.querySelector( '.rfpv-item.is-open .rfpv-point' ).getBoundingClientRect();
				return c.left >= s.left && c.right <= s.right && c.top >= s.top && c.bottom <= s.bottom && ( c.left >= m.right || c.right <= m.left );
			} );
			check( 'site', 'a point opens its card beside it and turns the product to it', 'Point 1' === a.card && fits && a.zoom > 1.3 && near( ( ( a.yaw % 360 ) + 540 ) % 360, 180, 2 ), JSON.stringify( a ) );
			check( 'site', 'the card has the Button with its own words and link', 'See the wool' === ( await p.textContent( '[data-row="pt1"] .refraction-button-text' ) ).trim() && '#more' === await p.getAttribute( '[data-row="pt1"] a.refraction-button', 'href' ) );
			await p.screenshot( { path: join( SHOTS, 'site-card.png' ) } );
			await p.locator( '[data-row="pt2"] .rfpv-point' ).click();
			await settle( p );
			b = await state( p );
			check( 'site', 'one card at a time; a point that does not turn the product leaves the angle', 'Point 2' === b.card && 1 === await p.locator( '.rfpv-card:not([hidden])' ).count() && near( a.yaw, b.yaw, 0.1 ) );
			await p.keyboard.press( 'Escape' );
			await settle( p );
			check( 'site', 'Esc closes it and the keyboard is on its point', '' === ( await state( p ) ).card && await p.evaluate( () => !! document.querySelector( '[data-row="pt2"] :focus' ) ) );
			await p.keyboard.press( 'Enter' );
			await sleep( 300 );
			check( 'site', 'Enter opens it and goes into the card', await p.evaluate( () => !! document.querySelector( '.rfpv-card:focus' ) ) );
			await p.click( '[data-row="pt2"] .rfpv-close' );
			await settle( p );
			await p.focus( '.rfpv-canvas' );
			a = await state( p );
			await p.keyboard.press( 'ArrowRight' );
			await p.waitForTimeout( 60 );
			await settle( p );
			await p.keyboard.press( '+' );
			await p.waitForTimeout( 60 );
			await settle( p );
			b = await state( p );
			check( 'site', 'arrow keys turn it, plus comes closer', near( b.yaw, a.yaw + 15, 0.5 ) && b.zoom > a.zoom + 0.2, `${ a.yaw } ${ b.yaw } ${ b.zoom }` );
			await p.click( '[data-tool="full"]' );
			await sleep( 400 );
			const full = await p.evaluate( () => {
				const r = document.querySelector( '.rfpv-stage' ).getBoundingClientRect();
				return [ r.width, r.height, r.top, document.querySelector( '.rfpv-canvas' ).width, document.documentElement.style.overflow ];
			} );
			check( 'site', 'the full window: over everything, the page behind stands still', near( full[ 0 ], 1280 ) && near( full[ 1 ], 800 ) && near( full[ 2 ], 0 ) && near( full[ 3 ], 1280 ) && 'hidden' === full[ 4 ], full.join() );
			await p.screenshot( { path: join( SHOTS, 'site-full.png' ) } );
			a = await state( p );
			await p.mouse.move( 640, 200 );
			await p.mouse.wheel( 0, 200 );
			await sleep( 200 );
			check( 'site', 'in the full window the wheel zooms', ( await state( p ) ).zoom < a.zoom - 0.1 );
			await p.keyboard.press( 'Escape' );
			await sleep( 300 );
			check( 'site', 'Esc closes the full window and the page is as before', near( ( await p.locator( '.rfpv-stage' ).boundingBox() ).height, box.height ) && '' === await p.evaluate( () => document.documentElement.style.overflow ) );
			a = await state( p );
			await sleep( 600 );
			check( 'site', 'standing still, nothing is drawn', ( await state( p ) ).frames - a.frames <= 1 );
			await p.context().close();
		},
		async files() {
			const gone = { id: 0, url: `${ BASE }/wp-content/uploads/not-there.glb` };
			const kinds = { ...files, gone, page: { id: 0, url: `${ BASE }/index.php` }, none: { id: '', url: '' } };
			const ids = Object.keys( kinds );
			const pg = page( 'PV files', ids.map( ( k ) => viewer( `pv${ k }`, { source: 'media', model: kinds[ k ], spin: '', height: { unit: 'px', size: 300 }, points: [ point( 1 ) ] } ) ) );
			const p = await open( pg.url, { viewport: { width: 900, height: 2300 } } );
			for ( const k of [ 'plain', 'draco', 'meshopt' ] ) {
				const okay = await ready( p, `pv${ k }` ).then( () => true, () => false );
				const share = okay ? await drawn( p, `pv${ k }` ) : 0;
				check( 'files', `a ${ k } .glb shows, in the middle and whole`, share > 4 && share < 60, `${ share } ${ okay ? '' : await p.evaluate( ( n ) => document.querySelector( `[data-id="pv${ n }"] .rfpv` ).className, k ) }` );
			}
			check( 'files', 'the Draco decoder comes from the plugin, only for the file that needs it', 1 === p.asked.filter( ( u ) => /lib\/draco\/draco_decoder\.wasm/.test( u ) ).length );
			const at = await p.evaluate( () => document.querySelector( '[data-id="pvplain"] .rfpv' ).rfProductViewer.points[ 0 ].place );
			check( 'files', 'a point without a place is on the front of the product', at.at[ 2 ] > 0.1 && at.out[ 2 ] > 0.5, JSON.stringify( at ) );
			await p.waitForSelector( '[data-id="pvgone"] .rfpv.is-failed' );
			const lost = await state( p, 'pvgone' );
			check( 'files', 'a file that is gone: said so, and the points are a list', /could not be loaded/.test( lost.status ) && await p.locator( '[data-id="pvgone"] .rfpv-title' ).isVisible(), JSON.stringify( lost ) );
			const other = await p.evaluate( () => [ 'pvpage', 'pvnone' ].map( ( n ) => [ document.querySelector( `[data-id="${ n }"] .rfpv` ).className, JSON.parse( document.querySelector( `[data-id="${ n }"] .rfpv` ).dataset.rfpv ).model ].join() ) );
			check( 'files', 'an address that is no model is not fetched', other.every( ( o ) => /is-empty,$/.test( o ) ), other.join( ' ' ) );
			await p.screenshot( { path: join( SHOTS, 'files.png' ) } );
			await p.context().close();
		},
		async phone() {
			const pg = page( 'PV phone', [ viewer( 'pvphone', { spin: '' } ), space( 'sp4', 150 ) ] );
			const p = await open( pg.url, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } );
			await ready( p );
			const box = await p.locator( '.rfpv-stage' ).boundingBox();
			const cdp = await p.context().newCDPSession( p );
			const touch = ( type, ...pts ) => cdp.send( 'Input.dispatchTouchEvent', { type, touchPoints: pts.map( ( [ x, y ], id ) => ( { x, y, id } ) ) } );
			const swipe = async ( from, to ) => {
				await touch( 'touchStart', from );
				for ( let i = 1; i <= 8; i++ ) {
					await touch( 'touchMove', [ from[ 0 ] + ( ( to[ 0 ] - from[ 0 ] ) * i / 8 ), from[ 1 ] + ( ( to[ 1 ] - from[ 1 ] ) * i / 8 ) ] );
					await sleep( 25 );
				}
				await touch( 'touchEnd' );
				await sleep( 500 );
			};
			await p.screenshot( { path: join( SHOTS, 'phone.png' ) } );
			const a = await state( p );
			await swipe( [ 300, box.y + 60 ], [ 120, box.y + 64 ] );
			let b = await state( p );
			check( 'phone', 'a swipe to the side turns it', b.yaw > a.yaw + 25 && 0 === await p.evaluate( () => window.scrollY ), `${ a.yaw } ${ b.yaw }` );
			await swipe( [ 200, box.y + 400 ], [ 200, box.y + 100 ] );
			check( 'phone', 'a swipe up scrolls the page', await p.evaluate( () => window.scrollY ) > 100 && near( ( await state( p ) ).pitch, b.pitch, 0.5 ) );
			await p.evaluate( () => window.scrollTo( 0, 0 ) );
			await sleep( 200 );
			await touch( 'touchStart', [ 170, box.y + 60 ], [ 220, box.y + 60 ] );
			for ( let i = 1; i <= 6; i++ ) {
				await touch( 'touchMove', [ 170 - ( i * 12 ), box.y + 60 ], [ 220 + ( i * 12 ), box.y + 60 ] );
				await sleep( 25 );
			}
			await touch( 'touchEnd' );
			await sleep( 300 );
			b = await state( p );
			check( 'phone', 'two fingers zoom', b.zoom > 1.8, b.zoom );
			await p.evaluate( () => document.querySelector( '.rfpv' ).rfProductViewer.goHome( 0 ) );
			await sleep( 200 );
			await p.locator( '.rfpv-item:not(.is-behind) .rfpv-point' ).first().tap();
			await settle( p );
			await sleep( 300 );
			const sheet = await p.evaluate( () => {
				const s = document.querySelector( '.rfpv-stage' ).getBoundingClientRect();
				const card = document.querySelector( '.rfpv-card:not([hidden])' );
				const c = card.getBoundingClientRect();
				const m = document.querySelector( '.rfpv-item.is-open .rfpv-point' ).getBoundingClientRect();
				return { mode: card.dataset.mode, inside: c.left >= s.left + 10 && c.right <= s.right - 10 && c.bottom <= s.bottom, marker: m.bottom < c.top && m.top > s.top, wide: document.documentElement.scrollWidth, close: document.querySelector( '.rfpv-close' ).offsetWidth };
			} );
			check( 'phone', 'the card lies along the bottom, its point stays in sight, nothing is wider than the screen', 'sheet' === sheet.mode && sheet.inside && sheet.marker && 390 === sheet.wide, JSON.stringify( sheet ) );
			const small = await p.evaluate( () => [ ...document.querySelectorAll( '.rfpv-tool:not([hidden])' ), document.querySelector( '.rfpv-close' ) ].filter( ( b2 ) => b2.offsetWidth && b2.offsetWidth < 40 ).length );
			check( 'phone', 'every button is large enough for a finger', 0 === small, small );
			await p.screenshot( { path: join( SHOTS, 'phone-card.png' ) } );
			await p.tap( '.rfpv-card:not([hidden]) .rfpv-close' );
			await settle( p );
			await p.tap( '[data-tool="full"]' );
			await sleep( 400 );
			await swipe( [ 200, 200 ], [ 200, 330 ] );
			b = await state( p );
			check( 'phone', 'in the full window a swipe down looks from above', b.pitch > a.pitch + 25 && near( ( await p.locator( '.rfpv-stage' ).boundingBox() ).height, 844 ), `${ a.pitch } ${ b.pitch }` );
			await p.screenshot( { path: join( SHOTS, 'phone-full.png' ) } );
			await p.context().close();
		},
		async still() {
			const poster = `${ BASE }/wp-includes/images/w-logo-blue.png`;
			const pg = page( 'PV still', [ viewer( 'pvstill', { poster: { id: 0, url: poster } } ) ] );
			const calm = await open( pg.url, { reducedMotion: 'reduce' } );
			await ready( calm );
			const a = await state( calm );
			await sleep( 700 );
			const b = await state( calm );
			await calm.locator( '.rfpv-item:not(.is-behind) .rfpv-point' ).first().click();
			await sleep( 60 );
			const c = await state( calm );
			check( 'still', 'less motion: it does not turn by itself (no button for it), and a point is there at once', a.yaw === b.yaw && c.zoom > 1.3 && '' !== c.card && ! await calm.locator( '[data-tool="spin"]' ).isVisible(), JSON.stringify( [ a.yaw, b.yaw, c ] ) );
			check( 'still', 'the picture is gone once the 3D is there', 0 === Number( await calm.evaluate( () => getComputedStyle( document.querySelector( '.rfpv-poster' ) ).opacity ) ) );
			await calm.context().close();
			const flat = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox', '--disable-webgl', '--disable-3d-apis' ] } );
			const p = await open( pg.url, {}, flat );
			await p.waitForSelector( '.rfpv.is-failed', { timeout: 20000 } );
			check( 'still', 'without 3D: the picture, the reason, and what the points say', await p.locator( '.rfpv-poster' ).isVisible() && /cannot show 3D/.test( await p.textContent( '.rfpv-status' ) ) && 3 === await p.locator( '.rfpv-text:visible' ).count() );
			await p.screenshot( { path: join( SHOTS, 'no-webgl.png' ), fullPage: true } );
			await flat.close();
		},
		async editor() {
			const ed = page( 'PV editor', [ viewer( 'pved', { spin: '' } ) ] );
			const e = await open( `${ BASE }/wp-login.php`, { viewport: { width: 1500, height: 900 } } );
			await e.fill( '#user_login', 'admin' );
			await e.fill( '#user_pass', 'admin' );
			await Promise.all( [ e.waitForNavigation(), e.click( '#wp-submit' ) ] );
			await e.goto( `${ BASE }/wp-admin/post.php?post=${ ed.id }&action=refraction`, { timeout: 60000 } );
			await e.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container && window.refraction.$previewContents?.find( '[data-id="pved"] .rfpv' ).length, null, { timeout: 60000 } );
			const f = e.frame( 'refraction-preview-iframe' ) || e.frames().find( ( x ) => /refraction-preview/.test( x.url() ) );
			await ready( f, 'pved' );
			await f.evaluate( () => ( window.keep = document.querySelector( '.rfpv' ).rfProductViewer ) );
			const same = () => f.evaluate( () => window.keep === document.querySelector( '.rfpv' ).rfProductViewer && window.keep.canvas.isConnected && ! window.keep.renderer.getContext().isContextLost() );
			const rows = () => e.evaluate( () => refraction.getContainer( 'pved' ).settings.get( 'points' ).map( ( r ) => ( { id: r.get( '_id' ), title: r.get( 'point_title' ), place: r.get( 'place' ) } ) ) );
			const set = ( settings ) => e.evaluate( ( s ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'pved' ), settings: s, options: { external: true } } ), settings );
			await e.evaluate( () => {
				const c = refraction.getContainer( 'pved' );
				$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
			} );
			await e.waitForSelector( '.refraction-control-source', { state: 'attached' } );
			check( 'editor', 'the sample chair is there at once, with three points that each have their own row', 3 === ( await rows() ).length && 3 === new Set( ( await rows() ).map( ( r ) => r.id ) ).size && 3 === new Set( await f.evaluate( () => [ ...document.querySelectorAll( '.rfpv-item' ) ].map( ( i ) => i.dataset.row ) ) ).size, JSON.stringify( await rows() ) );
			const marks = await e.evaluate( () => [ ...document.querySelectorAll( '#refraction-panel .refraction-control-type-section.rf-er-changed, #refraction-panel .refraction-control.rf-er-changed' ) ].map( ( n ) => n.className.match( /refraction-control-(?!type)[\w-]+/ )?.[ 0 ] ) );
			check( 'editor', 'a new widget has no "changed" marks but for what was set (Turn Slowly off)', marks.every( ( m ) => /section_view|spin/.test( m ) ), marks.join() );
			await e.screenshot( { path: join( SHOTS, 'editor.png' ) } );

			const frame = await e.locator( '#refraction-preview-iframe' ).boundingBox();
			const stage = await f.evaluate( () => document.querySelector( '.rfpv-stage' ).getBoundingClientRect().toJSON() );
			const scale = frame.width / await f.evaluate( () => window.innerWidth );
			const spot = ( x, y ) => [ frame.x + ( ( stage.x + ( stage.width * x ) ) * scale ), frame.y + ( ( stage.y + ( stage.height * y ) ) * scale ) ];

			// Settings of the view, live.
			await set( { start_angle: { unit: 'px', size: -60, sizes: [] }, light: 'dusk' } );
			let s = await state( f );
			for ( let i = 0; i < 40 && ! near( s.yaw, -60, 1 ); i++ ) { // It turns there, slowly on a busy machine
				await sleep( 200 );
				s = await state( f );
			}
			check( 'editor', 'the starting angle and the light show at once, on the running 3D', near( s.yaw, -60, 1 ) && 'dusk' === await f.evaluate( () => window.keep.cfg.light ) && await same(), JSON.stringify( s ) );
			await set( { start_angle: { unit: 'px', size: 20, sizes: [] }, light: 'studio' } );
			await sleep( 400 );

			// A point put on the product.
			await e.evaluate( () => refraction.getPanelView().getCurrentPageView().activateSection( 'section_points' )._renderChildren?.() );
			await e.locator( '.refraction-control-add_point button' ).click();
			await f.waitForSelector( '.rfpv.is-picking' );
			await e.screenshot( { path: join( SHOTS, 'editor-pick.png' ) } );
			await e.mouse.click( ...spot( 0.03, 0.05 ) );
			await sleep( 200 );
			check( 'editor', 'a click beside the product says so and goes on asking', 3 === ( await rows() ).length && /beside the product/.test( ( await state( f ) ).status ) );
			await e.mouse.click( ...spot( 0.47, 0.6 ) );
			await e.waitForFunction( () => 4 === refraction.getContainer( 'pved' ).settings.get( 'points' ).length );
			await f.waitForFunction( () => 'New point' === document.querySelector( '.rfpv-card:not([hidden]) .rfpv-title' )?.textContent, null, { timeout: 15000 } ).catch( () => {} );
			await sleep( 600 );
			const list = await rows();
			s = await state( f );
			check( 'editor', 'a click on the product makes a point there, with its card open, on the same 3D', /^-?[\d.]+( -?[\d.]+){5}$/.test( list[ 3 ].place ) && s.open === list[ 3 ].id && 'New point' === s.card && ! /has-sheet/.test( s.cls ) && await same(), JSON.stringify( [ list[ 3 ], s ] ) );
			const row = await e.evaluate( () => [ ...document.querySelectorAll( '.refraction-control-points .refraction-repeater-fields' ) ].findIndex( ( r ) => r.querySelector( '.refraction-repeater-row-controls.editable' ) ) );
			check( 'editor', 'its settings are open in the panel', 3 === row, row );

			// Typing.
			const title = e.locator( '.refraction-repeater-row-controls.editable .refraction-control-point_title input' );
			await f.evaluate( () => ( window.mark = document.querySelector( '.rfpv' ) ) );
			await title.fill( '' );
			await sleep( 900 );
			await title.pressSequentially( 'Seat <b>', { delay: 30 } );
			// The emptied title made the server draw the widget: wait until no new markup has come for a while.
			await f.evaluate( () => new Promise( ( done ) => {
				let last = document.querySelector( '.rfpv' );
				let since = performance.now();
				const timer = setInterval( () => {
					const now = document.querySelector( '.rfpv' );
					if ( now !== last ) {
						last = now;
						since = performance.now();
					} else if ( performance.now() - since > 2000 ) {
						clearInterval( timer );
						window.mark = now;
						done();
					}
				}, 50 );
			} ) );
			await title.pressSequentially( ' of wool', { delay: 30 } );
			await sleep( 700 );
			s = await state( f );
			check( 'editor', 'typing changes the open card without drawing the widget again', 'Seat <b> of wool' === s.card && await f.evaluate( () => window.mark === document.querySelector( '.rfpv' ) ) && await same(), JSON.stringify( s ) );
			await e.screenshot( { path: join( SHOTS, 'editor-point.png' ) } );

			// Moving a point.
			await f.evaluate( () => window.keep.close() );
			await settle( f );
			await sleep( 200 );
			const from = await f.evaluate( () => document.querySelector( '.rfpv-item:nth-child(4) .rfpv-point' ).getBoundingClientRect().toJSON() );
			const grab = [ frame.x + ( ( from.x + ( from.width / 2 ) ) * scale ), frame.y + ( ( from.y + ( from.height / 2 ) ) * scale ) ];
			await e.mouse.move( ...grab );
			await e.mouse.down();
			await e.mouse.move( grab[ 0 ] + 45, grab[ 1 ] - 110, { steps: 8 } );
			await sleep( 150 );
			await e.mouse.up();
			await sleep( 900 );
			let moved = await rows();
			const now = await f.evaluate( () => document.querySelector( '.rfpv-item:nth-child(4) .rfpv-point' ).getBoundingClientRect().toJSON() );
			check( 'editor', 'dragging a point moves it on the product and keeps it there', moved[ 3 ].place !== list[ 3 ].place && near( now.y, from.y - ( 110 / scale ), 14 ) && 4 === moved.length && await same(), JSON.stringify( [ from.y, now.y, moved[ 3 ] ] ) );
			check( 'editor', 'the drag did not move the widget or open the card', 1 === await f.locator( '.rfpv' ).count() && '' === ( await state( f ) ).card );
			await e.evaluate( () => $e.run( 'document/history/undo' ) );
			await sleep( 900 );
			moved = await rows();
			s = await state( f );
			check( 'editor', 'undo puts it back, in the preview too', moved[ 3 ].place === list[ 3 ].place && s.places[ 3 ] === list[ 3 ].place && await same(), JSON.stringify( [ moved[ 3 ], s.places ] ) );

			// A click on a point in the preview opens its row.
			await f.evaluate( () => document.querySelector( '.rfpv-item:nth-child(1) .rfpv-point' ).click() );
			await e.waitForFunction( () => document.querySelectorAll( '.refraction-control-points .refraction-repeater-fields' )[ 0 ]?.querySelector( '.refraction-repeater-row-controls.editable' ), null, { timeout: 5000 } ).then( () => check( 'editor', 'a click on a point opens its settings', true ), () => check( 'editor', 'a click on a point opens its settings', false ) );
			await e.locator( '.refraction-control-points .refraction-repeater-row-item-title' ).nth( 1 ).click();
			await sleep( 400 );
			check( 'editor', 'opening a row shows its card', 'Wide armrests' === ( await state( f ) ).card, ( await state( f ) ).card );
			await f.evaluate( () => window.keep.close() );

			// The view found by hand.
			await settle( f );
			await e.mouse.move( ...spot( 0.8, 0.12 ) );
			await e.mouse.down();
			await e.mouse.move( ...spot( 0.6, 0.2 ), { steps: 6 } );
			await sleep( 200 );
			await e.mouse.up();
			await settle( f );
			s = await state( f );
			await e.evaluate( () => refraction.getPanelView().getCurrentPageView().activateSection( 'section_view' )._renderChildren?.() );
			await e.locator( '.refraction-control-use_view button' ).click();
			await sleep( 600 );
			const kept = await e.evaluate( () => [ 'start_angle', 'start_tilt', 'start_size' ].map( ( k ) => refraction.getContainer( 'pved' ).settings.get( k ).size ) );
			const after = await state( f );
			check( 'editor', 'Use The View I See Now keeps the angle found by hand, and nothing jumps', near( ( ( ( s.yaw - kept[ 0 ] ) % 360 ) + 540 ) % 360, 180, 1 ) && near( s.pitch, kept[ 1 ], 1 ) && near( after.pitch, s.pitch, 1 ) && ! near( kept[ 0 ], 20, 3 ), JSON.stringify( [ s.yaw, s.pitch, kept, after.yaw ] ) );
			await e.screenshot( { path: join( SHOTS, 'editor-view.png' ) } );

			// Looks: the widget is drawn again, the 3D runs on.
			await set( { point_look: 'number', tools_place: 'top-end', tool_background: '#C96F4A', point_background: '#F2C14E', card_background: '#102030', stage_background_background: 'classic', stage_background_color: '#EADBC8', height: { unit: 'px', size: 500, sizes: [] } } );
			await sleep( 1300 );
			const looks = await f.evaluate( () => {
				const css = ( q, k ) => getComputedStyle( document.querySelector( q ) )[ k ];
				return [ document.querySelector( '.rfpv-sign' )?.textContent, css( '.rfpv-tool', 'backgroundColor' ), css( '.rfpv-point', 'backgroundColor' ), css( '.rfpv-card', 'backgroundColor' ), css( '.rfpv-stage', 'backgroundColor' ), css( '.rfpv-stage', 'height' ), window.keep.canvas.clientHeight, css( '.rfpv-tools', 'top' ) ].join( '|' );
			} );
			check( 'editor', 'signs, colors, height and button place show at once; the 3D is not loaded again', '1|rgb(201, 111, 74)|rgb(242, 193, 78)|rgb(16, 32, 48)|rgb(234, 219, 200)|500px|500|16px' === looks && await same(), looks );
			await set( { source: 'media' } );
			await f.waitForSelector( '.rfpv.is-empty' );
			check( 'editor', 'my own model, none chosen yet: the preview says what to do', /Choose a 3D model/.test( ( await f.textContent( '.rfpv-status' ) ) ) );
			await set( { model: files.draco } );
			await ready( f, 'pved' );
			check( 'editor', 'a chosen model shows, the old 3D is put away', await drawn( f ) > 4 && await f.evaluate( () => window.keep.disposed && 1 === document.querySelectorAll( '.rfpv-canvas' ).length ) );
			await set( { source: 'sample' } );
			await ready( f, 'pved' );
			await e.evaluate( () => $e.run( 'document/save/publish' ) );
			await sleep( 800 );
			const p = await open( ed.url );
			await ready( p );
			s = await state( p );
			check( 'editor', 'published: the same view, points and looks', near( s.yaw, kept[ 0 ], 1 ) && 4 === s.places.length && s.places[ 3 ] === list[ 3 ].place && '1' === await p.textContent( '.rfpv-sign' ), JSON.stringify( [ kept, s ] ) );
			await p.screenshot( { path: join( SHOTS, 'published.png' ) } );
			await p.context().close();
			await e.context().close();
		},
	};
	const only = arg( 'only', '' ).split( ',' ).filter( Boolean );

	try {
		// Side by side: each has its own pages and browser windows.
		await Promise.all( Object.keys( parts ).filter( ( n ) => ! only.length || only.includes( n ) ).map( ( n ) => parts[ n ]().catch( ( e ) => check( n, 'runs to its end', false, e.message ) ) ) );
		check( 'console', 'no JavaScript errors', 0 === errors.length, errors.slice( 0, 5 ).join( ' | ' ) );
		const log = logTail( logStart ).trim();
		check( 'php', 'nothing in the PHP error log', ! /(Fatal|Parse error|Warning|Notice|Deprecated)/.test( log ), log.slice( 0, 600 ) );
	} finally {
		await browser.close();
		if ( made.length ) {
			wp( [ 'post', 'delete', ...made, '--force' ], { allowFail: true } );
		}
		server?.kill();
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall product viewer checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

#!/usr/bin/env node
/**
 * Live Background on containers (0.204.0-foundation.6), SQLite test site, Chromium with software WebGL.
 * The site: every look draws (falling petals and snow in their own colors), moves and lies between the background and the content; pages without one load nothing; 20 on
 * a page; it rests out of view; pointer, colors (global ones too), video, slideshow, Shape Mask, inner containers.
 * Phone: settings per screen size, a finger, no wider than the screen. Still: less motion, no WebGL, a lost connection.
 * Page: Page Settings > Style: Live Background, Floating Shapes and Floating Text behind the whole page or over it.
 * Editor: chosen in the panel and shown at once, every setting live, undo, inner containers, screen sizes, published.
 *
 * Usage: node scripts/check-live-background.mjs [--site DIR] [--port N] [--shots DIR] [--only site,over,phone,still,editor,page,sections,pageeditor]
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
const SHOTS = arg( 'shots', '/tmp/live-background-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 1500 ) }` }` );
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
const LOOKS = [ 'soft', 'silk', 'fog', 'waves', 'particles', 'petals', 'snow', 'lines', 'lights', 'drops',
	'fluted', 'riso', 'shimmer', 'dots', 'smoke', 'rays', 'holo', 'halftone', 'caustics', 'aurora', 'folds', 'metal', 'heatmap', 'glass', 'mesh', 'stars', 'bokeh', 'orbs', 'ascii', 'pixels', 'topo' ];
const DARK = [ 'stars', 'bokeh', 'pixels' ]; // Few colors, or small things on one color.
const px = ( size ) => ( { unit: 'px', size } );
const heading = ( id, title, extra = {} ) => ( { id, elType: 'widget', widgetType: 'heading', settings: { title, ...extra }, elements: [] } );
const box = ( id, settings = {}, elements = [], isInner = false ) => ( { id, elType: 'container', isInner, settings: { min_height: px( 200 ), ...settings }, elements } );
const sel = ( id ) => `[data-id="${ id }"] > .rf-live-layer, [data-id="${ id }"] > .rf-ofx-fill > .rf-live-layer`;
const there = ( f, id, frames = 1 ) => f.waitForFunction( ( [ s, n ] ) => document.querySelector( s )?.rfLive?.frames >= n, [ sel( id ), frames ], { timeout: 20000 } );
const state = ( f, id ) => f.evaluate( ( s ) => {
	const n = document.querySelector( s );
	const l = n?.rfLive;
	return l ? { look: l.look, frames: l.frames, time: l.time, moves: l.moves, power: l.pointer.power, goal: l.goal, now: l.now, size: [ l.canvas.width, l.canvas.height ], box: l.box, plain: n.className, z: getComputedStyle( n ).zIndex, opacity: getComputedStyle( n ).opacity, mask: getComputedStyle( n ).maskImage, hidden: n.hidden } : null;
}, sel( id ) );
// What the canvas shows, small: how much of it is painted, how many different colors, and a copy to compare with.
const seen = ( f, id ) => f.evaluate( ( s ) => {
	const c = document.createElement( 'canvas' );
	c.width = 60;
	c.height = 40;
	const g = c.getContext( '2d' );
	g.drawImage( document.querySelector( s ).rfLive.canvas, 0, 0, 60, 40 );
	const d = [ ...g.getImageData( 0, 0, 60, 40 ).data ];
	const kinds = new Set();
	let on = 0;
	for ( let i = 0; i < d.length; i += 4 ) {
		on += d[ i + 3 ] > 12 ? 1 : 0;
		kinds.add( [ 0, 1, 2, 3 ].map( ( k ) => Math.floor( d[ i + k ] / 16 ) ).join() );
	}
	return { on: on / 2400, kinds: kinds.size, d };
}, sel( id ) );
const apart = ( a, b ) => a.d.reduce( ( n, v, i ) => n + Math.abs( v - b.d[ i ] ), 0 ) / a.d.length;
const until = async ( fn, ok, ms = 8000 ) => {
	const end = Date.now() + ms;
	let v = await fn();
	while ( ! ok( v ) && Date.now() < end ) {
		await sleep( 120 );
		v = await fn();
	}
	return v;
};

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
	const parts = {
		async site() {
			const none = page( 'LB none', [ box( 'lbnone', {}, [ heading( 'lbh0', 'Plain' ) ] ) ] );
			let p = await open( none.url );
			check( 'site', 'a page without one loads none of it', ! p.asked.some( ( u ) => /live-background/.test( u ) ) && 0 === await p.locator( '.rf-live-layer' ).count() );
			await p.context().close();

			const all = page( 'LB looks', LOOKS.map( ( look ) => box( `lb${ look }`, { rf_live: look, background_background: 'classic', background_color: '#0C1420', min_height: px( 220 ) }, [ heading( `lbh${ look }`, look, { title_color: '#FFFFFF', link: { url: `#${ look }` } } ) ] ) ) );
			p = await open( all.url, { viewport: { width: 700, height: 460 } } );
			check( 'site', 'its script and styles are there', p.asked.some( ( u ) => /live-background-frontend/.test( u ) ) && p.asked.some( ( u ) => /live-background\/frontend/.test( u ) ) );
			for ( const look of LOOKS ) {
				const id = `lb${ look }`;
				await p.evaluate( ( i ) => document.querySelector( `[data-id="${ i }"]` ).scrollIntoView( { block: 'center' } ), id );
				await there( p, id );
				const one = await seen( p, id );
				const s = await state( p, id );
				check( 'site', `${ look }: draws with several colors`, one.on > ( [ 'petals', 'snow' ].includes( look ) ? 0.015 : 0.04 ) && one.kinds > ( DARK.includes( look ) ? 3 : 8 ), `${ one.on } ${ one.kinds }` );
				await there( p, id, s.frames + 6 );
				check( 'site', `${ look }: moves`, apart( one, await seen( p, id ) ) > 0.02, String( apart( one, await seen( p, id ) ) ) );
				const hit = await p.evaluate( ( i ) => {
					const a = document.querySelector( `[data-id="lbh${ i }"] a` );
					const r = a.getBoundingClientRect();
					return document.elementFromPoint( r.x + 5, r.top + 8 ) === a;
				}, look );
				check( 'site', `${ look }: under the content, over the background, the link works`, hit && '-2' === s.z && near( s.box.h, 220, 1 ), JSON.stringify( [ hit, s.z, s.box ] ) );
			}
			await p.screenshot( { path: join( SHOTS, 'looks.png' ), fullPage: true } );
			const top = await state( p, 'lbsoft' );
			await sleep( 500 );
			check( 'site', 'out of view it rests', ( await state( p, 'lbsoft' ) ).frames === top.frames );
			await p.context().close();

			const many = page( 'LB many', Array.from( { length: 20 }, ( x, i ) => box( `lbm${ i }`, { rf_live: LOOKS[ i % LOOKS.length ], min_height: px( 60 ) } ) ) );
			p = await open( many.url, { viewport: { width: 500, height: 1500 } } );
			const drawn = await until( () => p.evaluate( () => [ ...document.querySelectorAll( '.rf-live-layer' ) ].filter( ( n ) => n.rfLive.frames > 0 && ! n.classList.contains( 'is-plain' ) ).length ), ( n ) => 20 === n, 20000 );
			check( 'site', '20 on one page all draw (browsers allow about 16 WebGL canvases)', 20 === drawn, drawn );
			await p.context().close();
		},
		async over() {
			const cut = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='20'%3E%3Crect width='40' height='20' fill='%23ff0000'/%3E%3C/svg%3E";
			const pg = page( 'LB over', [
				box( 'lbptr', { rf_live: 'lines', rf_live_pointer: px( 100 ) } ),
				box( 'lbnoptr', { rf_live: 'lines', rf_live_pointer: px( 0 ), min_height: px( 120 ) } ),
				box( 'lbcol', { rf_live: 'soft', rf_live_palette: 'custom', rf_live_c1: '#FF0000', rf_live_c2: '#FF0000', rf_live_c3: '#FF0000', __globals__: { rf_live_c4: 'globals/colors?id=primary' } } ),
				box( 'lbsite', { rf_live: 'waves', rf_live_palette: 'site' } ),
				box( 'lbslides', { rf_live: 'particles', background_background: 'slideshow', background_slideshow_gallery: [ { id: 1, url: cut }, { id: 2, url: cut } ] }, [ heading( 'lbhs', 'Over slides' ) ] ),
				box( 'lbvideo', { rf_live: 'particles', background_background: 'video', background_video_link: `${ BASE }/wp-content/none.mp4` }, [ heading( 'lbhv', 'Over a video' ) ] ),
				box( 'lbmask', { rf_live: 'silk', rf_mask: 'blob-2', rf_mask_mode: 'bg', background_background: 'classic', background_color: '#EEEEEE' }, [ heading( 'lbhm', 'In a shape' ) ] ),
				box( 'lbout', { rf_live: 'silk', rf_live_opacity: px( 40 ), rf_live_where: 'bottom', rf_live_reach: px( 50 ), border_radius: { unit: 'px', top: '30', right: '30', bottom: '30', left: '30', isLinked: true }, border_border: 'solid', border_width: { unit: 'px', top: '8', right: '8', bottom: '8', left: '8', isLinked: true } }, [ box( 'lbin', { rf_live: 'drops', min_height: px( 90 ) }, [ heading( 'lbhi', 'Inside' ) ], true ), box( 'lbin2', { min_height: px( 30 ) }, [], true ) ] ),
				box( 'lbpetals', { rf_live: 'petals', rf_live_amount: px( 100 ) } ),
				box( 'lbsnow', { rf_live: 'snow', rf_live_amount: px( 100 ), rf_live_fall: '-90' } ),
				box( 'lbsnow2', { rf_live: 'snow', rf_live_palette: 'ember' } ),
				box( 'lbin3', { rf_live: 'petals' }, [ box( 'lbin4', { rf_live: 'waves' }, [], true ) ] ),
				box( 'lbthru', { rf_live: 'dots', rf_live_ground: '0' } ),
				box( 'lbfull', { rf_live: 'dots', rf_live_ground: '1' } ),
				box( 'lbrays', { rf_live: 'rays', rf_live_from: '0' } ),
				box( 'lbfx', { rf_live: 'mesh', rf_fs: 'yes', rf_ft: 'yes' } ),
				box( 'lbdoor', { rf_live: 'fog', rf_live_angle: '180', rf_live_speed: px( 0 ) } ),
			] );
			const p = await open( pg.url, { viewport: { width: 700, height: 500 } } );
			const show = async ( id ) => {
				await p.evaluate( ( i ) => document.querySelector( `[data-id="${ i }"]` ).scrollIntoView( { block: 'center' } ), id );
				await there( p, id );
			};
			await show( 'lbptr' );
			const r = await p.locator( '[data-id="lbptr"]' ).boundingBox();
			await p.mouse.move( r.x + 150, r.y + 60 );
			await p.mouse.move( r.x + 200, r.y + 80 );
			let s = await until( () => state( p, 'lbptr' ), ( v ) => v.power > 1 );
			check( 'over', 'it answers the pointer', s.power > 1, s.power );
			const q = await p.locator( '[data-id="lbnoptr"]' ).boundingBox();
			await p.mouse.move( q.x + 200, q.y + 40 );
			s = await until( () => state( p, 'lbptr' ), ( v ) => v.power < 0.1 );
			check( 'over', 'and lets go when it leaves; at 0 there is no answer', s.power < 0.1 && ( await state( p, 'lbnoptr' ) ).power < 0.01, JSON.stringify( [ s.power, ( await state( p, 'lbnoptr' ) ).power ] ) );
			await show( 'lbcol' );
			s = await state( p, 'lbcol' );
			const kit = await p.evaluate( () => getComputedStyle( document.querySelector( '[data-id="lbcol"]' ) ).getPropertyValue( '--e-global-color-primary' ).trim() );
			const hex = ( c ) => '#' + c.map( ( v ) => Math.round( v * 255 ).toString( 16 ).padStart( 2, '0' ) ).join( '' );
			check( 'over', 'own colors, one of them global', '#ff0000' === hex( s.goal.colors[ 0 ] ) && kit.toLowerCase() === hex( s.goal.colors[ 3 ] ), JSON.stringify( [ kit, s.goal.colors ] ) );
			await show( 'lbsite' );
			s = await state( p, 'lbsite' );
			check( 'over', 'Your site\'s global colors are the kit\'s', kit.toLowerCase() === hex( s.goal.colors[ 0 ] ), JSON.stringify( [ kit, s.goal.colors[ 0 ] ] ) );
			for ( const [ id, what ] of [ [ 'lbslides', '.refraction-background-slideshow' ], [ 'lbvideo', '.refraction-background-video-container' ] ] ) {
				await show( id );
				const z = await until( () => p.evaluate( ( [ i, c ] ) => [ ...document.querySelectorAll( `[data-id="${ i }"] ${ c }` ) ].map( ( n ) => getComputedStyle( n ).zIndex ).join(), [ id, what ] ), ( v ) => v );
				check( 'over', `${ id.slice( 2 ) }: it lies over it`, '-3' === z && '-2' === ( await state( p, id ) ).z, z );
			}
			await show( 'lbmask' );
			await until( () => p.locator( '[data-id="lbmask"] > .rf-ofx-fill > .rf-live-layer' ).count(), ( n ) => n > 0 );
			check( 'over', 'Shape Mask, Clip background only: it is cut to the shape too', 1 === await p.locator( '[data-id="lbmask"] > .rf-ofx-fill > .rf-live-layer' ).count() && ( await seen( p, 'lbmask' ) ).on > 0.9 );
			await p.locator( '[data-id="lbmask"]' ).screenshot( { path: join( SHOTS, 'mask.png' ) } );
			await show( 'lbout' );
			s = await state( p, 'lbout' );
			const inn = await state( p, 'lbin' );
			const geo = await p.evaluate( () => {
				const a = document.querySelector( '[data-id="lbout"]' ).getBoundingClientRect();
				const n = document.querySelector( '[data-id="lbout"] > .rf-live-layer' );
				const b = n.getBoundingClientRect();
				return { same: Math.abs( a.width - b.width ) < 1.5 && Math.abs( a.height - b.height ) < 1.5 && Math.abs( a.x - b.x ) < 1.5, round: getComputedStyle( n ).borderTopLeftRadius };
			} );
			check( 'over', 'opacity, where it shows, corners and border', near( Number( s.opacity ), 0.4, 0.01 ) && /to top/.test( s.mask ) && /50%/.test( s.mask ) && geo.same && '30px' === geo.round, JSON.stringify( [ s.opacity, s.mask, geo ] ) );
			check( 'over', 'an inner container has its own, with none of its parent\'s settings', 'drops' === inn.look && '1' === inn.opacity && 'none' === inn.mask && null === await state( p, 'lbin2' ), JSON.stringify( [ inn.opacity, inn.mask ] ) );
			await p.locator( '[data-id="lbout"]' ).screenshot( { path: join( SHOTS, 'inner.png' ) } );
			const starts = {};
			for ( const id of [ 'lbpetals', 'lbsnow', 'lbsnow2', 'lbin4' ] ) {
				await show( id );
				starts[ id ] = await state( p, id );
			}
			const first = ( id ) => hex( starts[ id ].goal.colors[ 0 ] );
			check( 'over', 'petals start pink, snow ice blue, and both take other colors', '#d24f7e' === first( 'lbpetals' ) && '#8db8de' === first( 'lbsnow' ) && '#3b0a1e' === first( 'lbsnow2' ), Object.keys( starts ).map( first ).join() );
			check( 'over', 'waves inside petals keep the colors they always had', '#0b3c5d' === first( 'lbin4' ), first( 'lbin4' ) );
			check( 'over', 'Wind: a little to the right, or none', near( starts.lbpetals.goal.angle, -72 * Math.PI / 180, 0.01 ) && near( starts.lbsnow.goal.angle, -Math.PI / 2, 0.01 ), `${ starts.lbpetals.goal.angle } ${ starts.lbsnow.goal.angle }` );
			await show( 'lbthru' );
			const thru = ( await seen( p, 'lbthru' ) ).on;
			await show( 'lbfull' );
			const full = ( await seen( p, 'lbfull' ) ).on;
			check( 'over', 'Ground: filled, or only the dots', full > 0.99 && thru < 0.8, `${ thru } ${ full }` );
			await show( 'lbrays' );
			const rays = await p.evaluate( ( q2 ) => {
				const l = document.querySelector( q2 ).rfLive;
				const light = ( x ) => {
					const d = l.context.getImageData( x, Math.floor( l.canvas.height / 2 ), 1, 1 ).data;
					return d[ 0 ] + d[ 1 ] + d[ 2 ];
				};
				return [ light( 4 ), light( l.canvas.width - 5 ) ];
			}, sel( 'lbrays' ) );
			check( 'over', 'Light Comes From the left', rays[ 0 ] > rays[ 1 ] + 100, rays.join() );
			await show( 'lbfx' );
			const order = await p.evaluate( () => [ '.rf-live-layer', '.rf-ofx-shapes', '.rf-ofx-text' ].map( ( c ) => getComputedStyle( document.querySelector( `[data-id="lbfx"] > ${ c }` ) ).zIndex ).join() );
			check( 'over', 'Floating Shapes and Text lie over a look that fills the container', '-2,-1,-1' === order, order );
			await show( 'lbdoor' );
			await p.mouse.move( 2, 2 ); // Off it: the fog would part around the pointer.
			await until( () => state( p, 'lbdoor' ), ( v ) => v.power < 0.001 );
			const a = await seen( p, 'lbdoor' );
			const at = ( await state( p, 'lbdoor' ) ).time;
			await sleep( 500 );
			// A slow device draws it with fewer pixels meanwhile: nearly the same picture, not the very same.
			check( 'over', 'Speed 0 stands still', at === ( await state( p, 'lbdoor' ) ).time && apart( a, await seen( p, 'lbdoor' ) ) < 2.5, String( apart( a, await seen( p, 'lbdoor' ) ) ) );
			await p.context().close();
		},
		async phone() {
			const pg = page( 'LB phone', [
				box( 'lbp1', { rf_live: 'waves', rf_live_size: px( 100 ), rf_live_size_mobile: px( 60 ), rf_live_opacity_mobile: px( 50 ), min_height: px( 380 ) }, [ heading( 'lbhp', 'On a phone' ) ] ),
				box( 'lbp2', { rf_live: 'particles', rf_live_move_mobile: '0' } ),
				box( 'lbp3', { rf_live: 'fog', rf_live_move_mobile: '-1' } ),
			] );
			const p = await open( pg.url, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } );
			await there( p, 'lbp1', 3 );
			let s = await state( p, 'lbp1' );
			check( 'phone', 'the phone\'s own size and opacity', near( s.goal.size, 0.6, 0.01 ) && near( Number( s.opacity ), 0.5, 0.01 ), JSON.stringify( [ s.goal, s.opacity ] ) );
			check( 'phone', 'not more pixels than needed on a dense screen', s.size[ 0 ] <= ( s.box.w * 1.5 ) + 1, JSON.stringify( s.size ) );
			check( 'phone', 'nothing wider than the screen', await p.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ) );
			await there( p, 'lbp2' );
			s = await state( p, 'lbp2' );
			await sleep( 400 );
			check( 'phone', 'Stands still on phones: drawn, not moving', ( await seen( p, 'lbp2' ) ).on > 0.01 && ! s.moves && ( await state( p, 'lbp2' ) ).time === s.time, JSON.stringify( s ) );
			check( 'phone', 'Hidden on phones', ( await state( p, 'lbp3' ) ).hidden );
			const cdp = await p.context().newCDPSession( p );
			await cdp.send( 'Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [ { x: 200, y: 200 } ] } );
			s = await until( () => state( p, 'lbp1' ), ( v ) => v.power > 0.3 );
			await cdp.send( 'Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] } );
			const after = await until( () => state( p, 'lbp1' ), ( v ) => v.power < 0.05 );
			check( 'phone', 'answers a finger and lets go', s.power > 0.3 && after.power < 0.05, `${ s.power } ${ after.power }` );
			await p.screenshot( { path: join( SHOTS, 'phone.png' ) } );
			await p.setViewportSize( { width: 900, height: 844 } );
			s = await until( () => state( p, 'lbp3' ), ( v ) => ! v.hidden && v.frames > 0 );
			check( 'phone', 'a wider screen: shown and moving again', ! s.hidden && ( await state( p, 'lbp2' ) ).moves );
			await p.context().close();
		},
		async still() {
			const pg = page( 'LB still', [ box( 'lbs1', { rf_live: 'soft' }, [ heading( 'lbhst', 'Calm' ) ] ), box( 'lbs2', { rf_live: 'waves' } ) ] );
			let p = await open( pg.url, { reducedMotion: 'reduce' } );
			await there( p, 'lbs1' );
			await sleep( 300 );
			let s = await state( p, 'lbs1' );
			await p.mouse.move( 300, 100 );
			await sleep( 600 );
			const t = await state( p, 'lbs1' );
			check( 'still', 'less motion: a picture that does not move, nor answer the pointer', ( await seen( p, 'lbs1' ) ).on > 0.9 && s.time === t.time && t.frames === s.frames && 0 === t.power, JSON.stringify( [ s.frames, t.frames ] ) );
			await p.setViewportSize( { width: 800, height: 700 } );
			await sleep( 400 );
			s = await state( p, 'lbs1' );
			check( 'still', 'and it fits after the window changed', near( s.box.w, await p.evaluate( () => document.querySelector( '[data-id="lbs1"]' ).offsetWidth ), 1 ) && ( await seen( p, 'lbs1' ) ).on > 0.9, JSON.stringify( s.box ) );
			await p.context().close();

			p = await open( pg.url );
			await there( p, 'lbs2', 3 );
			await p.evaluate( ( q ) => {
				window.cut = document.querySelector( q ).rfLive.painter.gl.getExtension( 'WEBGL_lose_context' );
				window.cut.loseContext();
			}, sel( 'lbs2' ) );
			await sleep( 300 );
			s = await state( p, 'lbs2' );
			await p.evaluate( () => window.cut.restoreContext() );
			const back = await until( () => state( p, 'lbs2' ), ( v ) => v.frames > s.frames + 3 );
			check( 'still', 'the browser takes the drawing away and gives it back: it goes on', back.frames > s.frames + 3 && ! /plain/.test( s.plain + back.plain ), JSON.stringify( [ s.frames, back.frames, back.plain ] ) );
			await p.context().close();

			const flat = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox', '--disable-webgl', '--disable-3d-apis' ] } );
			p = await open( pg.url, {}, flat );
			await p.waitForSelector( '.rf-live-layer.is-plain' );
			check( 'still', 'without WebGL: the same colors as a plain gradient', /gradient/.test( await p.evaluate( ( q ) => getComputedStyle( document.querySelector( q ) ).backgroundImage, sel( 'lbs1' ) ) ) && await p.locator( 'text=Calm' ).isVisible() );
			await p.screenshot( { path: join( SHOTS, 'no-webgl.png' ) } );
			await flat.close();
		},
		async page() {
			const bare = page( 'LB page none', [ box( 'lbpn', {}, [ heading( 'lbhpn', 'Plain' ) ] ) ] );
			let p = await open( bare.url );
			await sleep( 300 );
			check( 'page', 'a page without them has no layer and no script for it', 0 === await p.locator( '.rf-page-back' ).count() && ! p.asked.some( ( u ) => /live-background/.test( u ) ) );
			await p.context().close();

			const settings = {
				rf_live: 'dots', rf_live_palette: 'custom', rf_live_c1: '#102030', rf_live_opacity_mobile: px( 50 ),
				rf_fs: 'yes', rf_fs_layer: 'behind', rf_fs_count: 9, rf_fs_count_mobile: 4, rf_fs_shapes: [ 'ring', 'star' ],
				rf_ft: 'yes', rf_ft_words: 'Calm\nCraft\nFlow', rf_ft_layer: 'over', rf_ft_typography_typography: 'custom', rf_ft_typography_font_size: px( 41 ), rf_ft_opacity: { size: 0.9 },
				__globals__: { rf_fs_color_1: 'globals/colors?id=primary', rf_fs_color_2: 'globals/colors?id=primary', rf_fs_color_3: 'globals/colors?id=primary' },
			};
			const pg = page( 'LB page', [
				box( 'lbpa', { min_height: px( 900 ) }, [ heading( 'lbhpa', 'Over the page', { title_color: '#FFFFFF', link: { url: '#a' } } ) ] ),
				box( 'lbpb', { min_height: px( 900 ), background_background: 'classic', background_color: '#FFFFFF' }, [ heading( 'lbhpb', 'Own background' ) ] ),
				box( 'lbpc', { min_height: px( 300 ), rf_live: 'waves' } ),
			], settings );
			const pixel = async ( q, x, y ) => {
				const shot = ( await q.screenshot( { clip: { x, y, width: 24, height: 24 } } ) ).toString( 'base64' );
				return q.evaluate( async ( d ) => {
					const c = document.createElement( 'canvas' );
					const i = new Image();
					i.src = `data:image/png;base64,${ d }`;
					await i.decode();
					c.getContext( '2d' ).drawImage( i, 0, 0 );
					const all = [ ...c.getContext( '2d' ).getImageData( 0, 0, 24, 24 ).data ].filter( ( v, k ) => 3 !== k % 4 );
					return Math.min( ...all );
				}, shot );
			};
			const back = ( f ) => f.evaluate( () => {
				const n = document.querySelector( 'body > .rf-page-back:not(.is-over)' );
				const l = n?.querySelector( ':scope > .rf-live-layer' )?.rfLive;
				const o = document.querySelector( 'body > .rf-page-back.is-over' );
				const r = n?.getBoundingClientRect();
				return n ? { look: l?.look, frames: l?.frames, color: l?.goal.colors[ 0 ], moves: l?.moves, opacity: l && getComputedStyle( l.node ).opacity, box: [ r.x, r.y, r.width, r.height ], view: [ document.documentElement.clientWidth, window.innerHeight ], shapes: n.querySelectorAll( '.rf-ofx-fs' ).length, words: o?.querySelectorAll( '.rf-ofx-word' ).length, over: o && getComputedStyle( o ).zIndex, position: getComputedStyle( n ).position + getComputedStyle( n ).zIndex } : null;
			} );
			p = await open( pg.url );
			let s = await until( () => back( p ), ( v ) => v?.frames > 3 && v.words > 0 );
			check( 'page', 'the look fills the screen behind the page and moves', 'dots' === s?.look && s.moves && 'fixed-1' === s.position && near( s.box[ 2 ], s.view[ 0 ] ) && near( s.box[ 3 ], s.view[ 1 ] ) && 0 === s.box[ 0 ] && 0 === s.box[ 1 ], JSON.stringify( s ) );
			check( 'page', 'with the page\'s own colors', near( s.color?.[ 0 ] * 255, 16, 1 ) && near( s.color?.[ 2 ] * 255, 48, 1 ), JSON.stringify( s.color ) );
			check( 'page', 'nine shapes behind, words over the content', 9 === s.shapes && s.words > 0 && '90' === s.over, JSON.stringify( s ) );
			const more = await p.evaluate( () => ( {
				ink: [ ...document.querySelectorAll( '.rf-page-back .rf-ofx-fs path' ) ].map( ( n ) => ( 'none' === n.getAttribute( 'fill' ) ? n.getAttribute( 'stroke' ) : n.getAttribute( 'fill' ) ) ),
				kit: getComputedStyle( document.body ).getPropertyValue( '--e-global-color-primary' ).trim(),
				font: getComputedStyle( document.querySelector( '.rf-ofx-word' ) ).fontSize,
				link: document.querySelector( '[data-id="lbhpa"] a' ),
			} ) );
			check( 'page', 'a global color and the words\' own font size', more.ink.length && more.ink.every( ( c ) => c === more.kit ) && '41px' === more.font, JSON.stringify( more ) );
			check( 'page', 'links stay clickable under and over them', await p.evaluate( () => {
				const a = document.querySelector( '[data-id="lbhpa"] a' );
				const r = a.getBoundingClientRect();
				return document.elementFromPoint( r.x + 6, r.top + 8 ) === a;
			} ) );
			await p.screenshot( { path: join( SHOTS, 'page.png' ) } );
			// What a visitor sees: the look around, a container's own background over it.
			check( 'page', 'it is really seen behind the first container', await pixel( p, 1240, 500 ) < 60, String( await pixel( p, 1240, 500 ) ) );
			await p.evaluate( () => window.scrollTo( { top: 1000, behavior: 'instant' } ) );
			await sleep( 300 );
			s = await back( p );
			check( 'page', 'it stays while the page scrolls, and shows over a section\'s own background', 0 === s.box[ 1 ] && await pixel( p, 1240, 500 ) < 150, `${ s.box } ${ await pixel( p, 1240, 500 ) }` );
			await p.evaluate( () => window.scrollTo( { top: 9999, behavior: 'instant' } ) );
			await there( p, 'lbpc', 2 );
			const inner = await state( p, 'lbpc' );
			check( 'page', 'a container\'s own Live Background is its own', 'waves' === inner.look && near( inner.goal.colors[ 0 ][ 0 ] * 255, 0x0B, 1 ), JSON.stringify( inner.goal ) );
			// A look taken off while the clock runs: it may read the container before the layer is gone.
			const before = errors.length;
			await p.evaluate( ( q ) => document.querySelector( q ).parentNode.classList.remove( 'rf-live--waves' ), sel( 'lbpc' ) );
			await sleep( 700 );
			check( 'page', 'a look that is taken off while it moves gives no error', before === errors.length, errors.slice( before, before + 1 ).join() );
			await p.context().close();

			// The theme's own page around it, with its header.
			const themed = page( 'LB page theme', [ box( 'lbpt', { min_height: px( 700 ) }, [ heading( 'lbhpt', 'In the theme' ) ] ) ], { rf_live: 'mesh', rf_live_palette: 'ember' } );
			wp( [ 'post', 'meta', 'update', themed.id, '_wp_page_template', 'default' ] );
			p = await open( themed.url );
			await until( () => back( p ), ( v ) => v?.frames > 3 );
			await sleep( 1000 );
			await p.screenshot( { path: join( SHOTS, 'page-theme.png' ) } );
			const seenThere = await pixel( p, 4, 560 );
			check( 'page', 'on the theme\'s own page template too', seenThere < 200 && 'mesh' === ( await back( p ) ).look, String( seenThere ) );
			await p.context().close();

			p = await open( pg.url, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } );
			s = await until( () => back( p ), ( v ) => v?.frames > 2 );
			check( 'page', 'phone: its own opacity and number of shapes, nothing wider than the screen', near( Number( s.opacity ), 0.5, 0.01 ) && 4 === s.shapes && await p.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ), JSON.stringify( s ) );
			await p.screenshot( { path: join( SHOTS, 'page-phone.png' ) } );
			await p.context().close();

			p = await open( pg.url, { reducedMotion: 'reduce' } );
			await until( () => back( p ), ( v ) => v?.frames > 0 );
			await sleep( 400 );
			s = await back( p );
			await sleep( 500 );
			check( 'page', 'less motion: it stands still', ! s.moves && ( await back( p ) ).frames === s.frames );
			await p.context().close();
		},
		// A page as people build them: every section has a background of its own (the owner's home page, foundation.8).
		async sections() {
			const PIC = `${ BASE }/wp-content/plugins/refraction/assets/images/live-background/mesh.webp`;
			const white = { background_background: 'classic', background_color: '#FFFFFF' };
			const photo = { background_background: 'classic', background_image: { url: PIC, id: '' }, background_size: 'cover' };
			const parts2 = () => [
				box( 'lsa', { min_height: px( 700 ), ...photo }, [ heading( 'lsha', 'Photo' ) ] ),
				box( 'lsb', { min_height: px( 1500 ), ...white, border_radius: { unit: 'px', top: '40', right: '40', bottom: '40', left: '40', isLinked: true } }, [ heading( 'lshb', 'White', { title_color: '#000000' } ), box( 'lsbi', { min_height: px( 200 ), background_background: 'classic', background_color: '#FFEE00' }, [], true ) ] ),
				box( 'lsc', { min_height: px( 700 ), ...white, css_classes: 'lb-moved' }, [ heading( 'lshc', 'Moved' ) ] ),
				box( 'lsd', { min_height: px( 700 ), ...white, rf_live: 'waves' } ),
				box( 'lse', { min_height: px( 300 ) } ),
				box( 'lsf', { min_height: px( 900 ), background_background: 'slideshow', background_slideshow_gallery: [ { id: '', url: PIC } ] }, [ heading( 'lshf', 'Slideshow' ) ] ),
			];
			const snow = page( 'LB sections snow', parts2(), { rf_live: 'snow', rf_live_amount: px( 100 ), rf_live_size: px( 200 ) } );
			const mesh = page( 'LB sections mesh', parts2(), { rf_live: 'mesh' } );
			const under = page( 'LB sections behind', parts2(), { rf_live: 'snow', rf_live_sections: '0' } );
			const wins = ( p ) => p.evaluate( () => [ ...document.querySelectorAll( '.rf-live-section' ) ].map( ( n ) => n.closest( '.e-con' ).dataset.id ).join() );
			// How much of the section's part of the screen differs with the windows hidden.
			const shows = async ( p, clip ) => {
				const shot = async () => ( await p.screenshot( { clip } ) ).toString( 'base64' );
				const style = ( css ) => p.evaluate( ( c ) => {
					let n = document.getElementById( 'lbx' );
					if ( ! n ) {
						n = document.createElement( 'style' );
						n.id = 'lbx';
						document.head.append( n );
					}
					n.textContent = c;
				}, css );
				await style( '' );
				const a = await shot();
				await style( '.rf-live-section, .rf-page-back { display: none !important }' );
				const b = await shot();
				await style( '' );
				return p.evaluate( async ( two ) => {
					const [ x, y ] = await Promise.all( two.map( async ( d ) => {
						const i = new Image();
						i.src = `data:image/png;base64,${ d }`;
						await i.decode();
						const c = Object.assign( document.createElement( 'canvas' ), { width: i.width, height: i.height } );
						c.getContext( '2d' ).drawImage( i, 0, 0 );
						return c.getContext( '2d' ).getImageData( 0, 0, i.width, i.height ).data;
					} ) );
					let n = 0;
					for ( let i = 0; i < x.length; i += 4 ) {
						n += Math.abs( x[ i ] - y[ i ] ) + Math.abs( x[ i + 1 ] - y[ i + 1 ] ) > 8 ? 1 : 0;
					}
					return n / ( x.length / 4 );
				}, [ a, b ] );
			};
			const to = async ( p, id, more = 0 ) => {
				await p.evaluate( ( [ i, m ] ) => window.scrollTo( { top: document.querySelector( `[data-id="${ i }"]` ).getBoundingClientRect().top + window.scrollY + m, behavior: 'instant' } ), [ id, more ] );
				await sleep( 1300 );
			};
			const ALL = { x: 0, y: 100, width: 1200, height: 500 };
			// Still pictures: the two screenshots differ only by the look.
			let p = await open( snow.url, { reducedMotion: 'reduce' } );
			await until( () => wins( p ), ( v ) => v );
			await sleep( 1300 );
			check( 'sections', 'a window in each section with a background, none where there is none or a look of its own', 'lsa,lsb,lsc,lsf' === await wins( p ), await wins( p ) );
			const onPhoto = await shows( p, ALL );
			await p.screenshot( { path: join( SHOTS, 'sections-photo.png' ) } );
			await to( p, 'lsb', 600 );
			const onWhite = await shows( p, ALL );
			await p.screenshot( { path: join( SHOTS, 'sections-white.png' ) } );
			check( 'sections', 'snow is seen over a photo and over white', onPhoto > 0.01 && onWhite > 0.01, `${ onPhoto } ${ onWhite }` );
			await to( p, 'lsf' );
			const onSlides = await shows( p, ALL );
			check( 'sections', 'and over a slideshow, which comes later', onSlides > 0.01 && await p.evaluate( () => !! document.querySelector( '[data-id="lsf"] .refraction-background-slideshow' ) ), String( onSlides ) );
			await to( p, 'lsb', 600 );
			check( 'sections', 'the window is fixed to the screen', await p.evaluate( () => 0 === document.querySelector( '[data-id="lsb"] > .rf-live-section canvas, [data-id="lsb"] .rf-live-section canvas' ).getBoundingClientRect().top ) );
			await p.context().close();

			p = await open( mesh.url, { reducedMotion: 'reduce' } );
			await until( () => wins( p ), ( v ) => v );
			await sleep( 1300 );
			check( 'sections', 'a look that fills the screen leaves the photo alone', 'lsb,lsc' === await wins( p ), await wins( p ) );
			await to( p, 'lsb' );
			const text = await p.evaluate( () => {
				const h = document.querySelector( '[data-id="lshb"] h2' );
				const card = document.querySelector( '[data-id="lsbi"]' );
				const at = ( el ) => {
					const r = el.getBoundingClientRect();
					return { x: Math.max( 0, r.x ), y: Math.max( 0, r.y ), width: Math.min( r.width, 180 ), height: Math.min( r.height, 60 ) };
				};
				return [ at( h ), at( card ) ];
			} );
			const card = await shows( p, text[ 1 ] );
			const filled = await shows( p, ALL );
			check( 'sections', 'it takes the place of the white, a colored box inside keeps its color', filled > 0.6 && 0 === card, `${ filled } ${ card }` );
			await p.screenshot( { path: join( SHOTS, 'sections-mesh.png' ), clip: { x: 0, y: 0, width: 1280, height: 800 } } );
			const ink = await p.evaluate( () => {
				const h = document.querySelector( '[data-id="lshb"] h2' ).getBoundingClientRect();
				const w = document.querySelector( '.rf-live-section' );
				w.style.pointerEvents = 'auto';
				w.firstElementChild.style.pointerEvents = 'auto';
				const top = document.elementFromPoint( h.x + 10, h.y + ( h.height / 2 ) );
				w.style.pointerEvents = '';
				w.firstElementChild.style.pointerEvents = '';
				return top.tagName;
			} );
			check( 'sections', 'the text lies over it', 'H2' === ink, ink );
			const corner = await shows( p, { x: 0, y: 0, width: 5, height: 5 } );
			check( 'sections', 'the section\'s round corners stay', corner < 0.99 || 'rounded' === await p.evaluate( () => ( /round 40px/.test( getComputedStyle( document.querySelector( '[data-id="lsb"] .rf-live-section' ) ).clipPath ) ? 'rounded' : '' ) ) );
			await p.addStyleTag( { content: '.lb-moved{transform:translateX(30px)}' } );
			await to( p, 'lsc', 200 );
			await p.evaluate( () => window.dispatchEvent( new Event( 'resize' ) ) );
			await sleep( 300 );
			const moved = await shows( p, { x: 100, y: 50, width: 1000, height: 400 } );
			check( 'sections', 'a section that moves by a transform is filled too', moved > 0.9 && await p.evaluate( () => !! document.querySelector( '.is-moved' ) ), String( moved ) );
			await p.context().close();

			p = await open( under.url );
			await until( () => p.evaluate( () => document.querySelector( '.rf-live-layer' )?.rfLive?.frames ), ( n ) => n > 2 );
			await sleep( 500 );
			check( 'sections', 'Layer: behind the sections leaves them as they are', '' === await wins( p ) );
			await p.context().close();

			p = await open( snow.url, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } );
			await until( () => wins( p ), ( v ) => v );
			await to( p, 'lsb', 400 );
			const tick2 = () => p.evaluate( () => {
				const c = document.querySelector( '[data-id="lsb"] .rf-live-section canvas' );
				const d = c.getContext( '2d' ).getImageData( 0, 0, c.width, c.height ).data;
				let n = 0;
				for ( let i = 3; i < d.length; i += 4 ) {
					n = ( ( n * 31 ) + d[ i ] ) % 1e9;
				}
				return n;
			} );
			const one = await tick2();
			await sleep( 700 );
			check( 'sections', 'phone: it moves, nothing wider than the screen', one !== await tick2() && await p.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ) );
			await p.screenshot( { path: join( SHOTS, 'sections-phone.png' ) } );
			await p.context().close();
		},
		async pageeditor() {
			const ed = page( 'LB page editor', [ box( 'lbqa', { min_height: px( 500 ), background_background: 'classic', background_color: '#FFFFFF' }, [ heading( 'lbhqa', 'Hello' ) ] ) ] );
			const e = await open( `${ BASE }/wp-login.php`, { viewport: { width: 1400, height: 850 } } );
			await e.fill( '#user_login', 'admin' );
			await e.fill( '#user_pass', 'admin' );
			await Promise.all( [ e.waitForNavigation(), e.click( '#wp-submit' ) ] );
			await e.goto( `${ BASE }/wp-admin/post.php?post=${ ed.id }&action=refraction`, { timeout: 60000 } );
			await e.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container && window.refraction.$previewContents?.find( '[data-id="lbqa"]' ).length, null, { timeout: 60000 } );
			await e.waitForSelector( '#refraction-loading', { state: 'hidden', timeout: 60000 } );
			await e.waitForSelector( 'body:not( .refraction-panel-loading )', { timeout: 60000 } ); // The list of widgets is still on its way.
			const f = e.frames().find( ( x ) => /refraction-preview/.test( x.url() ) );
			const look = () => f.evaluate( () => {
				const n = document.querySelector( 'body > .rf-page-back:not(.is-over)' );
				const o = document.querySelector( 'body > .rf-page-back.is-over' );
				const l = n?.querySelector( ':scope > .rf-live-layer' )?.rfLive;
				return { look: l?.look, frames: l?.frames || 0, speed: l?.goal.speed, color: l?.goal.colors[ 1 ][ 0 ], shapes: n?.querySelectorAll( '.rf-ofx-fs' ).length || 0, words: document.querySelectorAll( '.rf-page-back .rf-ofx-word' ).length, overShapes: o?.querySelectorAll( '.rf-ofx-fs' ).length || 0 };
			} );
			const section = async ( id, control ) => {
				if ( ! await e.locator( `.refraction-control-${ control }` ).first().isVisible().catch( () => false ) ) {
					await e.click( `#refraction-panel .refraction-control-${ id }` );
				}
				await e.waitForSelector( `.refraction-control-${ control }` );
			};
			e.setDefaultTimeout( 10000 );
			const set = ( s ) => e.evaluate( ( v ) => {
				$e.run( 'document/elements/settings', { container: refraction.settings.page.getEditedView().getContainer(), settings: v, options: { external: true } } ); // Not returned, see below.
			}, s );
			await e.evaluate( () => {
				$e.route( 'panel/page-settings/style' );
			} );
			await e.waitForSelector( '#refraction-panel .refraction-control-section_page_style' );
			const titles = await e.evaluate( () => [ 'section_page_style', 'section_rf_live', 'section_rf_fs', 'section_rf_ft' ].map( ( c ) => document.querySelector( `#refraction-panel .refraction-control-${ c }` )?.textContent.trim() ).join() );
			check( 'page editor', 'Page Settings > Style has the three', 'Body Style,Live Background,Floating Shapes,Floating Text' === titles, titles );
			await section( 'section_rf_live', 'rf_live' );
			check( 'page editor', 'every look, in groups, with names', LOOKS.length === await e.locator( '.refraction-control-rf_live img' ).count() && 4 === await e.locator( '.refraction-control-rf_live .refraction-visual-choice-group' ).count() && LOOKS.length === await e.locator( '.refraction-control-rf_live .refraction-visual-choice-name' ).count() );
			await e.click( '.refraction-control-rf_live input[value="caustics"] + label' );
			let s = await until( look, ( v ) => 'caustics' === v.look && v.frames > 2 );
			check( 'page editor', 'a click on Caustics shows it behind the page at once', 'caustics' === s.look && s.frames > 2, JSON.stringify( s ) );
			const win = () => f.evaluate( () => {
				const c = document.querySelector( '[data-id="lbqa"] .rf-live-section canvas' );
				return c ? [ ...c.getContext( '2d' ).getImageData( c.width / 2, c.height / 2, 1, 1 ).data ][ 3 ] : -1;
			} );
			check( 'page editor', 'also in a section with a white background', 255 === await until( win, ( v ) => 255 === v ) );
			await e.screenshot( { path: join( SHOTS, 'page-editor.png' ) } );
			await set( { rf_live_sections: '0' } );
			check( 'page editor', 'Layer: behind the sections, at once', -1 === await until( win, ( v ) => -1 === v ) );
			await set( { rf_live_sections: '1' } );
			check( 'page editor', 'and over their backgrounds again', 255 === await until( win, ( v ) => 255 === v ) );
			await e.selectOption( '.refraction-control-rf_live_palette select', 'ember' );
			await set( { rf_live_speed: px( 200 ) } );
			s = await until( look, ( v ) => 2 === v.speed && v.color > 0.7 );
			check( 'page editor', 'its colors and speed live', 2 === s.speed && near( s.color, 0xC8 / 255, 0.01 ), JSON.stringify( s ) );
			await sleep( 1200 );
			await e.click( '.refraction-control-rf_live input[value="stars"] + label' );
			s = await until( look, ( v ) => 'stars' === v.look );
			await sleep( 1200 );
			await e.evaluate( () => $e.run( 'document/history/undo' ) );
			s = await until( look, ( v ) => 'caustics' === v.look );
			check( 'page editor', 'undo brings Caustics back', 'caustics' === s.look, JSON.stringify( s ) );
			await section( 'section_rf_fs', 'rf_fs' );
			await e.click( '.refraction-control-rf_fs .refraction-switch-handle' );
			s = await until( look, ( v ) => 14 === v.overShapes );
			check( 'page editor', 'Floating Shapes at once, over the sections', 14 === s.overShapes, JSON.stringify( s ) );
			await set( { rf_fs_count: 5, rf_fs_layer: 'behind' } );
			s = await until( look, ( v ) => 5 === v.shapes );
			check( 'page editor', 'fewer, and behind the sections', 5 === s.shapes && 0 === s.overShapes, JSON.stringify( s ) );
			await section( 'section_rf_ft', 'rf_ft' );
			await e.click( '.refraction-control-rf_ft .refraction-switch-handle' );
			s = await until( look, ( v ) => v.words > 0 );
			check( 'page editor', 'Floating Text at once', s.words > 0, JSON.stringify( s ) );
			await e.screenshot( { path: join( SHOTS, 'page-editor-fx.png' ) } );
			await e.evaluate( () => $e.run( 'document/save/publish' ) );
			const p = await open( ed.url );
			s = await until( () => p.evaluate( () => ( { look: document.querySelector( 'body > .rf-page-back .rf-live-layer' )?.dataset.look, over: document.querySelectorAll( '.rf-page-back:not( .is-over ) .rf-ofx-fs' ).length, words: document.querySelectorAll( '.rf-page-back .rf-ofx-word' ).length } ) ), ( v ) => v.look && v.over && v.words );
			check( 'page editor', 'published: the same on the site', 'caustics' === s.look && 5 === s.over && s.words > 0, JSON.stringify( s ) );
			await p.context().close();
			await section( 'section_rf_live', 'rf_live' );
			await e.click( '.refraction-control-rf_live input[value="caustics"] + label' );
			await set( { rf_fs: '', rf_ft: '' } );
			s = await until( look, ( v ) => ! v.look && ! v.overShapes && ! v.shapes && ! v.words );
			check( 'page editor', 'all off again: nothing left', ! s.look && ! s.overShapes && ! s.shapes && ! s.words, JSON.stringify( s ) );
			await e.context().close();
		},
		async editor() {
			const ed = page( 'LB editor', [ box( 'lbed', { min_height: px( 260 ) }, [ heading( 'lbhe', 'Hello' ), box( 'lbei', { min_height: px( 80 ) }, [], true ) ] ) ] );
			const e = await open( `${ BASE }/wp-login.php`, { viewport: { width: 1400, height: 850 } } );
			await e.fill( '#user_login', 'admin' );
			await e.fill( '#user_pass', 'admin' );
			await Promise.all( [ e.waitForNavigation(), e.click( '#wp-submit' ) ] );
			await e.goto( `${ BASE }/wp-admin/post.php?post=${ ed.id }&action=refraction`, { timeout: 60000 } );
			await e.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container && window.refraction.$previewContents?.find( '[data-id="lbed"]' ).length, null, { timeout: 60000 } );
			await e.waitForSelector( '#refraction-loading', { state: 'hidden', timeout: 60000 } );
			await e.waitForSelector( 'body:not( .refraction-panel-loading )', { timeout: 60000 } ); // The list of widgets is still on its way.
			const f = e.frames().find( ( x ) => /refraction-preview/.test( x.url() ) );
			const openPanel = async ( id ) => {
				await e.evaluate( ( i ) => {
					const c = refraction.getContainer( i );
					$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
					$e.route( 'panel/editor/style', { model: c.model, view: c.view } );
				}, id );
				const title = e.locator( '#refraction-panel .refraction-control-section_rf_live' );
				await title.waitFor( { state: 'attached' } );
				await e.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'lbhe' ), settings: {}, options: { external: true } } ) );
				if ( ! await e.locator( '.refraction-control-rf_live' ).isVisible().catch( () => false ) ) {
					await title.click();
				}
				await e.waitForSelector( '.refraction-control-rf_live', { timeout: 10000 } );
			};
			const set = ( id, settings ) => e.evaluate( ( [ i, s ] ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( i ), settings: s, options: { external: true } } ), [ id, settings ] );
			await openPanel( 'lbed' );
			check( 'editor', 'Style > Live Background offers every look as a picture', LOOKS.length === await e.locator( '.refraction-control-rf_live img, .refraction-control-rf_live [style*="live-background"]' ).count(), await e.locator( '.refraction-control-rf_live' ).innerHTML().catch( () => '' ) );
			check( 'editor', 'and nothing else until one is chosen', ! await e.locator( '.refraction-control-rf_live_palette' ).isVisible() );
			await e.click( '.refraction-control-rf_live input[value="waves"] + label' );
			await there( f, 'lbed', 2 );
			let s = await state( f, 'lbed' );
			check( 'editor', 'a click on Waves shows it at once, moving', 'waves' === s.look && s.moves && ( await seen( f, 'lbed' ) ).on > 0.2, JSON.stringify( s ) );
			await e.waitForSelector( '.refraction-control-rf_live_palette' );
			await e.screenshot( { path: join( SHOTS, 'editor.png' ) } );

			await e.selectOption( '.refraction-control-rf_live_palette select', 'ember' );
			s = await until( () => state( f, 'lbed' ), ( v ) => v.goal.colors[ 1 ][ 0 ] > 0.7 );
			check( 'editor', 'Colors: Ember at once', near( s.goal.colors[ 1 ][ 0 ], 0xC8 / 255, 0.01 ), JSON.stringify( s.goal.colors ) );
			await e.selectOption( '.refraction-control-rf_live_palette select', 'custom' );
			await e.waitForSelector( '.refraction-control-rf_live_c4' );
			await set( 'lbed', { rf_live_c1: '#00FF00' } );
			s = await until( () => state( f, 'lbed' ), ( v ) => 1 === v.goal.colors[ 0 ][ 1 ] );
			check( 'editor', 'My own colors: four pickers, shown at once', 1 === s.goal.colors[ 0 ][ 1 ] && 0 === s.goal.colors[ 0 ][ 0 ], JSON.stringify( s.goal.colors ) );
			await set( 'lbed', { rf_live_speed: px( 250 ), rf_live_size: px( 60 ), rf_live_amount: px( 90 ), rf_live_opacity: px( 55 ), rf_live_where: 'edges', rf_live_pointer: px( 0 ) } );
			s = await until( () => state( f, 'lbed' ), ( v ) => 2.5 === v.goal.speed && v.now.size < 0.65 );
			check( 'editor', 'Speed, Size, How Much, Opacity, Where It Shows, Pointer: all live', 2.5 === s.goal.speed && 0.6 === s.goal.size && 0.9 === s.goal.amount && 0 === s.goal.pointer && near( Number( s.opacity ), 0.55, 0.01 ) && /radial/.test( s.mask ), JSON.stringify( s ) );
			await sleep( 1200 ); // The editor makes one undo step of what changes within a second.
			await e.click( '.refraction-control-rf_live input[value="particles"] + label' );
			s = await until( () => state( f, 'lbed' ), ( v ) => 'particles' === v.look && v.frames > 2 );
			check( 'editor', 'another look takes its place, with its Direction', 'particles' === s.look && 1 === await f.locator( '[data-id="lbed"] > .rf-live-layer' ).count() && await e.locator( '.refraction-control-rf_live_angle' ).isVisible() );
			await sleep( 1200 );
			await e.click( '.refraction-control-rf_live input[value="petals"] + label' );
			s = await until( () => state( f, 'lbed' ), ( v ) => 'petals' === v.look && v.frames > 2 );
			check( 'editor', 'Cherry Blossom at once, with Wind in place of Direction', 'petals' === s.look && await e.locator( '.refraction-control-rf_live_fall' ).isVisible() && ! await e.locator( '.refraction-control-rf_live_angle' ).isVisible() );
			await sleep( 1200 );
			await e.evaluate( () => $e.run( 'document/history/undo' ) );
			await until( () => state( f, 'lbed' ), ( v ) => 'particles' === v?.look );
			await e.evaluate( () => $e.run( 'document/history/undo' ) );
			s = await until( () => state( f, 'lbed' ), ( v ) => 'waves' === v?.look );
			check( 'editor', 'undo brings Waves back', 'waves' === s?.look, JSON.stringify( s?.look ) );
			await set( 'lbed', { rf_live_move_mobile: '0', rf_live_size_mobile: px( 30 ) } );
			await e.evaluate( () => $e.run( 'panel/change-device-mode', { device: 'mobile' } ).catch?.( () => {} ) ).catch( () => {} );
			await e.evaluate( () => refraction.changeDeviceMode( 'mobile' ) );
			s = await until( () => state( f, 'lbed' ), ( v ) => v.goal.size < 0.31 );
			check( 'editor', 'the phone view shows the phone\'s settings', near( s.goal.size, 0.3, 0.01 ) && ! s.moves, JSON.stringify( s.goal ) );
			await e.screenshot( { path: join( SHOTS, 'editor-phone.png' ) } );
			await e.evaluate( () => refraction.changeDeviceMode( 'desktop' ) );
			s = await until( () => state( f, 'lbed' ), ( v ) => v.moves );
			await openPanel( 'lbei' );
			await set( 'lbei', { rf_live: 'drops' } );
			await there( f, 'lbei', 2 );
			check( 'editor', 'an inner container can have its own', 'drops' === ( await state( f, 'lbei' ) ).look && 'waves' === ( await state( f, 'lbed' ) ).look );
			await e.evaluate( () => {
				$e.run( 'document/elements/duplicate', { container: refraction.getContainer( 'lbei' ) } ); // Not returned: the whole editor hangs on it.
			} );
			const two = await until( () => f.locator( '[data-id="lbed"] .rf-live-layer[data-look="drops"]' ).count(), ( n ) => 2 === n );
			check( 'editor', 'a copy has one too', 2 === two, two );
			const key = await f.evaluate( ( q ) => {
				const n = document.querySelector( q );
				return n.parentNode.firstElementChild === n;
			}, sel( 'lbed' ) );
			await set( 'lbed', { content_width: 'full', html_tag: 'section' } );
			await there( f, 'lbed', 2 );
			check( 'editor', 'it stays when the container is drawn again', key && 1 === await f.locator( '[data-id="lbed"] > .rf-live-layer' ).count() );
			await set( 'lbei', { rf_live: '' } );
			await until( () => f.locator( sel( 'lbei' ) ).count(), ( n ) => 0 === n );
			check( 'editor', 'none again: gone', 0 === await f.locator( sel( 'lbei' ) ).count() );
			await e.evaluate( () => $e.run( 'document/save/publish' ) );
			await sleep( 800 );
			const p = await open( ed.url );
			await there( p, 'lbed', 2 );
			s = await state( p, 'lbed' );
			check( 'editor', 'published: the same on the site', 'waves' === s.look && 2.5 === s.goal.speed && 1 === s.goal.colors[ 0 ][ 1 ] && near( Number( s.opacity ), 0.55, 0.01 ), JSON.stringify( s ) );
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

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall live background checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

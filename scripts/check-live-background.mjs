#!/usr/bin/env node
/**
 * Live Background on containers (0.204.0-foundation.6), SQLite test site, Chromium with software WebGL.
 * The site: every look draws (falling petals and snow in their own colors), moves and lies between the background and the content; pages without one load nothing; 20 on
 * a page; it rests out of view; pointer, colors (global ones too), video, slideshow, Shape Mask, inner containers.
 * Phone: settings per screen size, a finger, no wider than the screen. Still: less motion, no WebGL, a lost connection.
 * Editor: chosen in the panel and shown at once, every setting live, undo, inner containers, screen sizes, published.
 *
 * Usage: node scripts/check-live-background.mjs [--site DIR] [--port N] [--shots DIR] [--only site,over,phone,still,editor]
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
const LOOKS = [ 'soft', 'silk', 'fog', 'waves', 'particles', 'petals', 'snow', 'lines', 'lights', 'drops' ];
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
				check( 'site', `${ look }: draws with several colors`, one.on > ( [ 'petals', 'snow' ].includes( look ) ? 0.015 : 0.04 ) && one.kinds > 8, `${ one.on } ${ one.kinds }` );
				await there( p, id, s.frames + 6 );
				check( 'site', `${ look }: moves`, apart( one, await seen( p, id ) ) > 0.02, String( apart( one, await seen( p, id ) ) ) );
				const hit = await p.evaluate( ( i ) => {
					const a = document.querySelector( `[data-id="lbh${ i }"] a` );
					const r = a.getBoundingClientRect();
					return document.elementFromPoint( r.x + 5, r.top + 8 ) === a;
				}, look );
				check( 'site', `${ look }: under the content, over the background, the link works`, hit && '-1' === s.z && near( s.box.h, 220, 1 ), JSON.stringify( [ hit, s.z, s.box ] ) );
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
				check( 'over', `${ id.slice( 2 ) }: it lies over it`, '-2' === z && '-1' === ( await state( p, id ) ).z, z );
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
		async editor() {
			const ed = page( 'LB editor', [ box( 'lbed', { min_height: px( 260 ) }, [ heading( 'lbhe', 'Hello' ), box( 'lbei', { min_height: px( 80 ) }, [], true ) ] ) ] );
			const e = await open( `${ BASE }/wp-login.php`, { viewport: { width: 1400, height: 850 } } );
			await e.fill( '#user_login', 'admin' );
			await e.fill( '#user_pass', 'admin' );
			await Promise.all( [ e.waitForNavigation(), e.click( '#wp-submit' ) ] );
			await e.goto( `${ BASE }/wp-admin/post.php?post=${ ed.id }&action=refraction`, { timeout: 60000 } );
			await e.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container && window.refraction.$previewContents?.find( '[data-id="lbed"]' ).length, null, { timeout: 60000 } );
			await e.waitForSelector( '#refraction-loading', { state: 'hidden', timeout: 60000 } );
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

#!/usr/bin/env node
/**
 * Container > Style > Reveal animation > Grows with the scroll (0.227.0), SQLite test site, Chromium. What is seen of
 * the container is measured on the screen (hit testing), at the start, half way and at the end: "To the edges" and
 * "Fills the screen" (held in place while it grows), the text, the corners, a parent that hides what overflows, a
 * narrow parent, phones and tablets, reduced motion, no script, "Play on", with Page Settings > Scrolling and with the
 * Scrolling Effects of the containers around it, and the editor: preview, Play, every setting at once, saved and seen.
 *
 * Usage: node scripts/check-grow.mjs [--site DIR] [--port N] [--shots DIR] [--picture FILE] [--only part,part]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-grow-site' );
const PORT = arg( 'port', '8996' );
const SHOTS = arg( 'shots', '/tmp/grow-shots' );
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

const PIC = arg( 'picture', '' );
const words = ( id, title ) => [ { id: `h${ id }`, elType: 'widget', widgetType: 'heading', settings: { title, header_size: 'h2', title_color: '#ffffff', align: 'center' }, elements: [] }, { id: `b${ id }`, elType: 'widget', widgetType: 'button', settings: { text: 'See the place', link: { url: '#' }, align: 'center' }, elements: [] } ];
const plain = ( id, color = '#E8EEF4', vh = 100, extra = {} ) => ( { id, elType: 'container', isInner: false, settings: { content_width: 'full', min_height: { unit: 'vh', size: vh }, flex_justify_content: 'center', background_background: 'classic', background_color: color, ...extra }, elements: [ { id: `h${ id }`, elType: 'widget', widgetType: 'heading', settings: { title: `Part ${ id }`, align: 'center' }, elements: [] } ] } );
const grow = ( id, settings = {}, elements = null ) => ( { id, elType: 'container', isInner: false, settings: { min_height: { unit: 'vh', size: 80 }, flex_justify_content: 'center', background_background: 'classic', background_color: '#1E5B4F', background_position: 'center center', background_size: 'cover', ...settings }, elements: elements || words( id, 'Rooms above the bay' ) } );
const near = ( a, b, by = 6 ) => Math.abs( a - b ) <= by;
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };

async function main() {
	mkdirSync( SHOTS, { recursive: true } );
	let server;
	if ( ! ( await up() ) ) {
		server = spawn( 'php', [ '-S', `127.0.0.1:${ PORT }`, '-t', WPDIR ], { stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } } );
		for ( let i = 0; i < 50 && ! ( await up() ); i++ ) {
			await sleep( 200 );
		}
	}

	let picture = {};
	if ( PIC ) {
		const id = wp( [ 'media', 'import', PIC, '--porcelain' ] ).trim();
		made.push( id );
		picture = { background_image: { id: Number( id ), url: wp( [ 'post', 'get', id, '--field=guid' ] ).trim() } };
	}

	const logStart = logSize();
	const errors = [];
	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const open = async ( url, options = {} ) => {
		const p = await ( await browser.newContext( { viewport: { width: 1280, height: 800 }, ...options } ) ).newPage();
		p.on( 'pageerror', ( e ) => errors.push( `${ e.message } @ ${ p.url() }` ) );
		await p.goto( url, { waitUntil: 'load' } );
		await sleep( 400 );
		return p;
	};
	const to = async ( p, y ) => {
		await p.evaluate( ( v ) => window.scrollTo( { top: v, behavior: 'instant' } ), y );
		await sleep( 200 );
	};
	// The part of the container that is on the screen: [ left, top, right, bottom ] found by hit testing.
	const SEEN = ( id ) => {
		const el = document.querySelector( `[data-id="${ id }"]` );
		const hit = ( x, y ) => el.contains( document.elementFromPoint( x, y ) );
		const [ w, h ] = [ document.documentElement.clientWidth, window.innerHeight ];
		const box = [ w, h, 0, 0 ];
		for ( let y = 0; y < h; y += 4 ) {
			for ( const x of [ w / 2, w * 0.3 ] ) {
				if ( hit( x, y ) ) {
					box[ 1 ] = Math.min( box[ 1 ], y ); box[ 3 ] = Math.max( box[ 3 ], y + 4 );
				}
			}
		}
		const mid = ( Math.max( 0, box[ 1 ] ) + Math.min( h, box[ 3 ] ) ) / 2;
		for ( let x = 0; x < w; x += 2 ) {
			if ( hit( x, mid ) ) {
				box[ 0 ] = Math.min( box[ 0 ], x ); box[ 2 ] = Math.max( box[ 2 ], x + 2 );
			}
		}
		const track = el.closest( '.rf-grow-track' );
		const text = el.querySelector( '.refraction-widget-heading' );
		let opacity = 1;
		for ( let n = text; n && n !== el; n = n.parentElement ) {
			opacity *= Number( getComputedStyle( n ).opacity );
		}
		return { box, w: box[ 2 ] - box[ 0 ], h: box[ 3 ] - box[ 1 ], vw: w, vh: h, top: Math.round( ( track || el ).getBoundingClientRect().top + window.scrollY ), tall: ( track || el ).offsetHeight, opacity: Math.round( opacity * 100 ) / 100, sideways: document.documentElement.scrollWidth > w, clip: getComputedStyle( el ).clipPath, scale: getComputedStyle( el ).scale, top0: Math.round( el.getBoundingClientRect().top ), cls: el.className };
	};
	const seen = ( p, id ) => p.evaluate( SEEN, id );
	const say = ( s ) => JSON.stringify( s );

	const parts = {
		async edges() {
			const pg = page( 'Grow edges', [ plain( 'a1' ), grow( 'g1', { rf_grow: 'edges', ...picture } ), plain( 'a2' ) ] );
			for ( const [ name, options, start ] of [ [ 'desktop', {}, 0.6 ], [ 'tablet', { viewport: { width: 820, height: 1180 } }, 0.7 ], [ 'phone', PHONE, 0.8 ] ] ) {
				const p = await open( pg.url, options );
				const { width, height } = p.viewportSize();
				let s = await seen( p, 'g1' );
				await to( p, s.top - height + 40 );
				s = await seen( p, 'g1' );
				check( name, 'To the edges: comes in at its starting width, in the middle', near( s.w, width * start, width * 0.05 ) && near( s.box[ 0 ], width - s.box[ 2 ], 4 ) && ! s.sideways, say( s ) );
				await to( p, s.top - ( height * 0.65 ) );
				const half = await seen( p, 'g1' );
				check( name, 'To the edges: half way it is half way there, its text not yet', near( half.w, width * ( ( 1 + start ) / 2 ), width * 0.03 ) && 0 === half.opacity, say( half ) );
				await p.screenshot( { path: join( SHOTS, `edges-${ name }-half.png` ) } );
				await to( p, s.top - ( height * 0.25 ) );
				s = await seen( p, 'g1' );
				check( name, 'To the edges: ends at both edges with its text, nothing cut, nothing sideways', s.w >= width - 2 && 1 === s.opacity && 'none' === s.clip && ! s.sideways, say( s ) );
				await p.screenshot( { path: join( SHOTS, `edges-${ name }-end.png` ) } );
				await to( p, half.top - ( height * 0.65 ) );
				s = await seen( p, 'g1' );
				check( name, 'To the edges: scrolling back takes it back', near( s.w, half.w, 3 ), say( s ) );
				await p.context().close();
			}
		},

		async fill() {
			const pg = page( 'Grow fill', [ plain( 'a1' ), grow( 'f1', { rf_grow: 'fill', ...picture } ), plain( 'a2' ), plain( 'a3' ) ] );
			for ( const [ name, options, w0, h0 ] of [ [ 'desktop', {}, 0.6, 0.55 ], [ 'tablet', { viewport: { width: 820, height: 1180 } }, 0.7, 0.5 ], [ 'phone', PHONE, 0.8, 0.45 ] ] ) {
				const p = await open( pg.url, options );
				const { width, height } = p.viewportSize();
				let s = await seen( p, 'f1' );
				const { top, tall } = s;
				await to( p, top );
				s = await seen( p, 'f1' );
				check( name, 'Fills the screen: starts as a box in the middle', near( s.w, width * w0, 8 ) && near( s.h, height * h0, 8 ) && near( s.box[ 1 ], height - s.box[ 3 ], 8 ) && 0 === s.opacity, say( s ) );
				await p.screenshot( { path: join( SHOTS, `fill-${ name }-start.png` ) } );
				await to( p, top + ( height * ( 'desktop' === name ? 0.5 : 0.4 ) ) );
				s = await seen( p, 'f1' );
				check( name, 'Fills the screen: the page holds it while it grows', 0 <= s.box[ 1 ] && near( s.w, width * ( ( 1 + w0 ) / 2 ), width * 0.03 ) && near( s.h, height * ( ( 1 + h0 ) / 2 ), height * 0.03 ) && near( ( s.box[ 1 ] + s.box[ 3 ] ) / 2, height / 2, 8 ), say( s ) );
				await p.screenshot( { path: join( SHOTS, `fill-${ name }-half.png` ) } );
				await to( p, top + tall - height - 20 );
				s = await seen( p, 'f1' );
				check( name, 'Fills the screen: full, with its text, still held', s.w >= width - 2 && s.h >= height - 4 && 1 === s.opacity && 0 === s.top0 && 'none' === s.clip && 'none' === s.scale && ! s.sideways, say( s ) );
				await p.screenshot( { path: join( SHOTS, `fill-${ name }-end.png` ) } );
				await to( p, top + tall - ( height / 2 ) );
				const next = await p.evaluate( () => Math.round( document.querySelector( '[data-id="a2"]' ).getBoundingClientRect().top ) );
				s = await seen( p, 'f1' );
				check( name, 'then the page goes on: it leaves and the next one follows with no gap', near( s.top0, -height / 2, 3 ) && near( next, height / 2, 3 ), `${ s.top0 } ${ next }` );
				await p.context().close();
			}
		},

		async settings() {
			const pg = page( 'Grow settings', [
				plain( 'a1' ),
				grow( 's1', { rf_grow: 'fill', rf_grow_width: { unit: '%', size: 30 }, rf_grow_height: { unit: '%', size: 40 }, rf_grow_corners: { unit: 'px', size: 60 }, rf_grow_length: { unit: 'vh', size: 200 }, rf_grow_hold: { unit: 'vh', size: 0 }, rf_grow_look: 'window', rf_grow_text: 'always' } ),
				plain( 'a2' ),
				grow( 's2', { rf_grow: 'edges', rf_grow_width: { unit: '%', size: 40 }, rf_grow_text: 'start' } ),
				plain( 'a3', '#E8EEF4' ),
				grow( 's5', { rf_grow: 'edges', rf_grow_around: '#FFD166', rf_door: 'push' } ),
				plain( 'a5' ),
				grow( 's3', { rf_grow: 'fill', rf_grow_devices: [ 'desktop' ] } ),
				grow( 's4', { rf_grow: 'fill', hide_mobile: 'hidden-mobile' } ),
				plain( 'a4' ),
			] );
			const p = await open( pg.url );
			let s = await seen( p, 's1' );
			check( 'settings', 'Scroll it takes 200%, no pause: three screens tall', near( s.tall, 2400, 2 ), say( s ) );
			await to( p, s.top );
			s = await seen( p, 's1' );
			check( 'settings', 'Starting width 30, height 40, corners 60, more of it shows (no scaling), text inside from the start', near( s.w, 384 ) && near( s.h, 320 ) && /round 60px/.test( s.clip ) && 'none' === s.scale && 1 === s.opacity, say( s ) );
			const inBox = await p.evaluate( () => {
				const r = document.querySelector( '[data-id="hs1"] .refraction-heading-title' ).getBoundingClientRect();
				return r.left >= ( 1280 * 0.35 ) - 1 && r.right <= ( 1280 * 0.65 ) + 1;
			} );
			check( 'settings', 'text that is there all the time stays inside the starting box', inBox );
			await p.screenshot( { path: join( SHOTS, 'settings-window.png' ) } );
			s = await seen( p, 's2' );
			await to( p, s.top - 800 + 30 );
			const first = await seen( p, 's2' );
			await to( p, s.top - 200 );
			s = await seen( p, 's2' );
			check( 'settings', 'text only at the start: there first, gone when it is full', first.opacity > 0.8 && 0 === s.opacity, `${ first.opacity } ${ s.opacity }` );
			await p.keyboard.press( 'Tab' );
			await p.evaluate( () => document.querySelector( '[data-id="bs2"] a' ).focus( { preventScroll: true } ) );
			await sleep( 200 );
			s = await seen( p, 's2' );
			check( 'settings', 'a link reached with the keyboard is never invisible', 1 === s.opacity, s.opacity );
			s = await seen( p, 's5' );
			await to( p, s.top - 440 );
			s = await seen( p, 's5' );
			const beside = await p.evaluate( ( y ) => {
				const n = document.elementFromPoint( 30, y ); return `${ n.className.includes( 'rf-grow-track' ) } ${ getComputedStyle( n ).backgroundColor }`;
			}, s.box[ 1 ] + 60 );
			check( 'settings', 'Color around it: from side to side behind the starting box', 'true rgb(255, 209, 102)' === beside && s.w < 1100, `${ beside } ${ say( s ) }` );
			await p.screenshot( { path: join( SHOTS, 'settings-around.png' ) } );
			check( 'settings', 'To the edges keeps its own Scrolling Effect, also with a color around it', await p.evaluate( () => document.querySelector( '[data-id="s5"]' ).parentElement.classList.contains( 'rf-door--push' ) ) );
			await p.context().close();
			const ph = await open( pg.url, PHONE );
			s = await seen( ph, 's3' );
			check( 'settings', 'Play on desktop only: a full, still section on a phone, no empty room', near( s.tall, 844, 3 ) && 'none' === s.clip && 1 === s.opacity, say( s ) );
			const gone = await ph.evaluate( () => document.querySelector( '[data-id="s4"]' ).closest( '.rf-grow-track' ).offsetHeight );
			check( 'settings', 'hidden on phones: no empty room is left', 0 === gone, gone );
			await ph.context().close();
		},

		async places() {
			const box = ( id, settings, inner ) => ( { id, elType: 'container', isInner: false, settings: { content_width: 'full', ...settings }, elements: inner } );
			const pg = page( 'Grow places', [
				grow( 'p0', { rf_grow: 'edges', rf_grow_width: { unit: '%', size: 50 } } ),
				box( 'o1', { overflow: 'hidden' }, [ { ...grow( 'p1', { rf_grow: 'fill' } ), isInner: true } ] ),
				box( 'o2', { width: { unit: 'px', size: 700 }, margin: { unit: 'px', top: '0', right: '0', bottom: '0', left: '90', isLinked: false }, flex_align_items: 'center' }, [ { ...grow( 'p2', { rf_grow: 'edges' } ), isInner: true } ] ),
				plain( 'a1' ),
				grow( 'p3', { rf_grow: 'fill', background_background: '', padding: { unit: 'px', top: '0', right: '0', bottom: '0', left: '0', isLinked: true } }, [ { id: 'im1', elType: 'widget', widgetType: 'image', settings: { image: picture.background_image || { id: '', url: `${ BASE }/wp-content/plugins/refraction/assets/images/placeholder.png` }, image_size: 'full' }, elements: [] } ] ),
				grow( 'p4', { rf_grow: 'edges', min_height: { unit: 'vh', size: 30 } } ),
			] );
			const p = await open( pg.url );
			let s = await seen( p, 'p0' );
			check( 'places', 'at the top of the page it still starts small', near( s.w, 640, 12 ), say( s ) );
			await to( p, 560 );
			s = await seen( p, 'p0' );
			check( 'places', 'and reaches the edges', 1280 === s.w, say( s ) );
			s = await seen( p, 'p1' );
			await to( p, s.top + 400 );
			s = await seen( p, 'p1' );
			check( 'places', 'inside a container with Overflow Hidden the page still holds it', near( ( s.box[ 1 ] + s.box[ 3 ] ) / 2, 400, 8 ) && near( s.w, 1024, 40 ), say( s ) );
			s = await seen( p, 'p2' );
			await to( p, s.top - 200 );
			s = await seen( p, 'p2' );
			check( 'places', 'inside a narrow container off the middle it still reaches both edges of the screen', s.w >= 1278 && ! s.sideways, say( s ) );
			s = await seen( p, 'p3' );
			await to( p, s.top );
			const first = await seen( p, 'p3' );
			await p.screenshot( { path: join( SHOTS, 'places-image.png' ) } );
			await to( p, first.top + first.tall - 810 );
			s = await seen( p, 'p3' );
			const img = await p.evaluate( () => {
				const r = document.querySelector( '[data-id="im1"] img' ).getBoundingClientRect(); return [ r.width, r.height ].map( Math.round ).join();
			} );
			check( 'places', 'an Image widget and no background: the picture is what grows, seen from the start, over the whole screen', near( first.w, 768, 8 ) && near( first.h, 440, 8 ) && '1280,800' === img, `${ say( first ) } ${ img }` );
			await to( p, 99999 );
			s = await seen( p, 'p4' );
			check( 'places', 'the last one on the page finishes when the page ends', 1280 === s.w && 1 === s.opacity, say( s ) );
			await p.context().close();

			const calm = await open( pg.url, { reducedMotion: 'reduce' } );
			s = await seen( calm, 'p0' );
			const held = await seen( calm, 'p1' );
			check( 'reduced motion', 'everything is full and still, no extra scrolling', 1280 === s.w && 1 === s.opacity && near( held.tall, 800, 2 ), `${ say( s ) } ${ held.tall }` );
			await calm.context().close();
			const off = await open( pg.url, { javaScriptEnabled: false } ).catch( ( e ) => e );
			await sleep( 3200 );
			await off.screenshot( { path: join( SHOTS, 'no-script.png' ) } );
			const size = readFileSync( join( SHOTS, 'no-script.png' ) );
			const reader = await ( await browser.newContext() ).newPage();
			const corner = await reader.evaluate( async ( data ) => {
				const i = new Image(); i.src = `data:image/png;base64,${ data }`; await i.decode();
				const c = document.createElement( 'canvas' ); c.width = i.width; c.height = i.height;
				const x = c.getContext( '2d' ); x.drawImage( i, 0, 0 ); return [ ...x.getImageData( 20, 300, 1, 1 ).data ].slice( 0, 3 ).join();
			}, size.toString( 'base64' ) );
			check( 'no script', 'without the script it shows full after a moment', '30,91,79' === corner, corner );
			await off.context().close();
		},

		async together() {
			const els = [ plain( 'a1', '#1B3A2F', 100, { rf_door: 'slide' } ), grow( 'w1', { rf_grow: 'fill', rf_door: 'cube' } ), plain( 'a2', '#C96F4A', 100, { rf_door: 'push' } ), plain( 'a3', '#2F5D8C' ) ];
			const pg = page( 'Grow together', els );
			const p = await open( pg.url );
			let s = await seen( p, 'w1' );
			const top = await p.evaluate( () => Number( document.querySelector( '.rf-grow-track' ).dataset.rfDoorTop ) );
			await to( p, top - 400 );
			const x = await p.evaluate( () => [ 'a1', 'w1' ].map( ( id ) => Math.round( ( document.querySelector( `[data-id="${ id }"]` ).closest( '.rf-grow-track' ) || document.querySelector( `[data-id="${ id }"]` ) ).getBoundingClientRect().left ) ) );
			check( 'together', 'the container before it slides away as it comes in', near( x[ 0 ], -640 ) && near( x[ 1 ], 640 ), x.join() );
			await to( p, top + 400 );
			s = await seen( p, 'w1' );
			check( 'together', 'it is held and grows; its own Scrolling Effect is left out', near( s.w, 1024, 40 ) && near( ( s.box[ 1 ] + s.box[ 3 ] ) / 2, 400, 8 ) && ! /rf-door--cube/.test( s.cls ), say( s ) );
			await p.context().close();

			const one = page( 'Grow one by one', [ plain( 'a1' ), grow( 'w2', { rf_grow: 'fill' } ), plain( 'a2' ), plain( 'a3' ) ], { rf_page_scroll: 'sections', rf_page_scroll_speed: 400, rf_page_scroll_dots: 'yes' } );
			const q = await open( one.url );
			check( 'together', 'One section per scroll: it has its dot', 4 === await q.evaluate( () => document.querySelectorAll( '.rf-page-dots button' ).length ) );
			await q.mouse.move( 640, 400 );
			const settle = () => q.waitForFunction( () => ! document.documentElement.dataset.rfPageScrolling, null, { timeout: 5000 } ).then( () => sleep( 300 ) );
			await q.mouse.wheel( 0, 120 );
			await sleep( 100 );
			await settle();
			s = await seen( q, 'w2' );
			check( 'together', 'One section per scroll: one turn arrives at its start', near( s.w, 768, 12 ) && near( await q.evaluate( () => window.scrollY ), s.top, 3 ), say( s ) );
			await sleep( 900 );
			for ( let i = 0; i < 5; i++ ) {
				await q.mouse.wheel( 0, 90 );
				await sleep( 120 );
			}
			const mid = await seen( q, 'w2' );
			check( 'together', 'One section per scroll: turning on makes it grow, not jump past it', mid.w > s.w + 60 && mid.w <= 1280 && near( ( mid.box[ 1 ] + mid.box[ 3 ] ) / 2, 400, 8 ), say( mid ) );
			for ( let i = 0; i < 14; i++ ) {
				await q.mouse.wheel( 0, 120 );
				await sleep( 120 );
			}
			await settle();
			check( 'together', 'One section per scroll: after it is full the next one comes', near( await q.evaluate( () => Math.round( document.querySelector( '[data-id="a2"]' ).getBoundingClientRect().top ) ), 0, 3 ) || near( await q.evaluate( () => Math.round( document.querySelector( '[data-id="a3"]' ).getBoundingClientRect().top ) ), 0, 3 ) );
			await q.context().close();

			const sm = await open( page( 'Grow smooth', [ plain( 'a1' ), grow( 'w3', { rf_grow: 'fill' } ), plain( 'a2' ) ], { rf_page_scroll: 'smooth' } ).url );
			await sm.mouse.move( 640, 400 );
			for ( let i = 0; i < 12; i++ ) {
				await sm.mouse.wheel( 0, 100 );
				await sleep( 60 );
			}
			await sleep( 1200 );
			s = await seen( sm, 'w3' );
			check( 'together', 'Smooth scrolling: held and growing', near( ( s.box[ 1 ] + s.box[ 3 ] ) / 2, 400, 8 ) && s.w > 900, say( s ) );
			await sm.context().close();
		},

		async editor() {
			const ed = page( 'Grow editor', [ plain( 'a1', '#E8EEF4', 30 ), grow( 'x1', picture ), plain( 'a2' ) ] );
			const e = await ( await browser.newContext( { viewport: { width: 1500, height: 950 } } ) ).newPage();
			e.on( 'pageerror', ( err ) => errors.push( `${ err.message } @ editor` ) );
			await e.goto( `${ BASE }/wp-login.php` );
			await e.fill( '#user_login', 'admin' );
			await e.fill( '#user_pass', 'admin' );
			await Promise.all( [ e.waitForURL( /wp-admin/, { timeout: 60000 } ), e.click( '#wp-submit' ) ] );
			await e.goto( `${ BASE }/wp-admin/post.php?post=${ ed.id }&action=refraction`, { waitUntil: 'domcontentloaded', timeout: 60000 } );
			await e.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 2 && document.querySelector( '#refraction-preview-iframe' )?.contentWindow?.refractionGrow, null, { timeout: 60000 } );
			await e.waitForFunction( () => ! document.querySelector( '#refraction-loading' )?.offsetParent && ! document.querySelector( '#refraction-panel-state-loading' )?.offsetParent, null, { timeout: 60000 } );
			await sleep( 1500 );
			const f = e.frame( { name: 'refraction-preview-iframe' } );
			await e.evaluate( () => {
				const c = refraction.documents.getCurrent().container.children[ 1 ]; $e.run( 'panel/editor/open', { model: c.model, view: c.view } );
			} );
			await sleep( 700 );
			await e.locator( '.refraction-tab-control-style' ).first().click();
			await sleep( 500 );
			if ( ! await e.locator( '.refraction-control-rf_grow select' ).isVisible().catch( () => false ) ) {
				await e.locator( '.refraction-control-section_effects' ).click();
			}
			await e.locator( '.refraction-control-rf_grow select' ).selectOption( 'fill' );
			const moved = await f.evaluate( () => new Promise( ( done ) => {
				const el = document.querySelector( '[data-id="x1"]' ); const ps = new Set(); const end = Date.now() + 3200;
				const look = () => {
					ps.add( getComputedStyle( el ).clipPath ); return Date.now() < end ? requestAnimationFrame( look ) : done( { frames: ps.size, last: getComputedStyle( el ).clipPath, h: el.offsetHeight, vh: window.innerHeight } );
				};
				look();
			} ) );
			check( 'editor', 'choosing it plays the move at once, then the container is full again for editing', moved.frames > 15 && 'none' === moved.last && near( moved.h, moved.vh, 3 ), say( moved ) );
			const set = ( settings ) => e.evaluate( ( s ) => $e.run( 'document/elements/settings', { container: refraction.documents.getCurrent().container.children[ 1 ], settings: s } ), settings );
			const at = ( id = 'x1' ) => f.evaluate( ( i ) => {
				const el = document.querySelector( `[data-id="${ i }"]` ); const c = getComputedStyle( el ); const t = el.querySelector( '.refraction-widget-heading' );
				let o = 1; for ( let n = t; n && n !== el; n = n.parentElement ) {
					o *= Number( getComputedStyle( n ).opacity );
				}
				return { clip: c.clipPath, scale: c.scale, o: Math.round( o * 100 ) / 100, w: el.getBoundingClientRect().width, vw: document.documentElement.clientWidth, cls: el.className, side: document.documentElement.scrollWidth > document.documentElement.clientWidth };
			}, id );
			const slider = e.locator( '.refraction-control-rf_grow_preview input[type="number"]' );
			await slider.fill( '0' );
			await sleep( 700 );
			let s = await at();
			check( 'editor', 'Show at 0%: the starting box, without its text', near( Number( s.scale ), 0.6, 0.01 ) && /inset/.test( s.clip ) && 0 === s.o, say( s ) );
			await set( { rf_grow_around: '#FFD166' } );
			await sleep( 2600 );
			const back = await f.evaluate( () => {
				const el = document.querySelector( '[data-id="x1"]' ); const r = el.getBoundingClientRect(); const b = el.previousElementSibling; const q = b.getBoundingClientRect();
				return [ getComputedStyle( b ).backgroundColor, Math.abs( q.height - el.offsetHeight ) < 2, Math.abs( q.width - el.offsetWidth ) < 2, r.width < q.width ].join();
			} );
			check( 'editor', 'Color around it shows behind the starting box', 'rgb(255, 209, 102),true,true,true' === back, back );
			await e.screenshot( { path: join( SHOTS, 'editor-start.png' ) } );
			await set( { rf_grow_width: { unit: '%', size: 35 }, rf_grow_height: { unit: '%', size: 35 }, rf_grow_corners: { unit: 'px', size: 80 } } );
			await sleep( 2600 );
			s = await at();
			check( 'editor', 'starting size and corners show at once while it is held at the start', near( Number( s.scale ), 0.35, 0.01 ), say( s ) );
			await set( { rf_grow_look: 'window', rf_grow_text: 'always' } );
			await sleep( 2600 );
			s = await at();
			check( 'editor', 'the look and the text show at once', 'none' === s.scale && /round 80px/.test( s.clip ) && 1 === s.o, say( s ) );
			await set( { rf_grow_preview: { unit: '%', size: 50 } } );
			await sleep( 500 );
			s = await at();
			check( 'editor', 'Show at 50%: half way', /round 40px/.test( s.clip ), say( s ) );
			await set( { rf_grow: 'edges', rf_grow_preview: { unit: '%', size: '' } } );
			await sleep( 2600 );
			s = await at();
			check( 'editor', 'To the edges: across the whole canvas, nothing sideways', near( s.w, s.vw, 1 ) && 'none' === s.clip && ! s.side, say( s ) );
			await e.locator( '.refraction-control-rf_grow_play button' ).click();
			await sleep( 300 );
			s = await at();
			check( 'editor', 'Play plays it', /inset/.test( s.clip ), say( s ) );
			await sleep( 2400 );
			await set( { rf_grow: 'fill', rf_door: 'slide' } );
			await sleep( 400 );
			check( 'editor', 'with a Scrolling Effect as well: the panel says which one is used', await e.locator( '.refraction-control-rf_grow_door_notice' ).isVisible() );
			await e.evaluate( () => $e.run( 'document/ui/undo' ) ).catch( () => {} );
			await set( { rf_grow: '', rf_door: '' } );
			await sleep( 400 );
			s = await at();
			check( 'editor', 'None: a usual container again', ! /rf-grow/.test( s.cls ) && 'none' === s.clip, say( s ) );
			await set( { rf_grow: 'fill', rf_grow_look: 'scale', rf_grow_text: 'end', rf_grow_preview: { unit: '%', size: 0 } } );
			await e.evaluate( () => $e.run( 'document/save/publish' ) );
			await sleep( 600 );
			const p = await open( ed.url );
			s = await seen( p, 'x1' );
			await to( p, s.top );
			s = await seen( p, 'x1' );
			const full = await ( async () => {
				await to( p, s.top + s.tall - 820 ); return seen( p, 'x1' );
			} )();
			check( 'editor', 'published: starts at the chosen size and fills the screen (the preview place is not used)', near( s.w, 448, 8 ) && near( s.h, 280, 8 ) && 1280 === full.w, `${ say( s ) } ${ say( full ) }` );
			await p.context().close();
			await e.reload( { waitUntil: 'domcontentloaded' } );
			await e.waitForFunction( () => document.querySelector( '#refraction-preview-iframe' )?.contentWindow?.document?.querySelector( '[data-id="x1"].rf-grow' ), null, { timeout: 60000 } );
			await sleep( 1500 );
			const again = await e.frame( { name: 'refraction-preview-iframe' } ).evaluate( () => getComputedStyle( document.querySelector( '[data-id="x1"]' ) ).scale );
			check( 'editor', 'opened again: as it was left', near( Number( again ), 0.35, 0.01 ), again );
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

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall grow checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

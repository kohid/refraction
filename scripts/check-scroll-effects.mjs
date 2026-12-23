#!/usr/bin/env node
/**
 * Scrolling Effect of containers and Page Settings > Scrolling together (0.204.0-foundation.4), SQLite test site,
 * Chromium. Every effect half way (where the container and the next one are, what is on top), the switches turned off,
 * standing still first and a longer effect; "one section per scroll" and "snap" on containers with effects; the
 * progress line, the dots' looks, links and keys that glide; phones; and the editor: an effect plays when it is chosen,
 * dots and line show at once, "Try It Here" scrolls as on the site and leaves nothing behind.
 * (check-scroll-doors.mjs has the older effects in detail, check-page-scroll.mjs plain pages.)
 *
 * Usage: node scripts/check-scroll-effects.mjs [--site DIR] [--port N] [--shots DIR]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-pagescroll-site' );
const PORT = arg( 'port', '8995' );
const SHOTS = arg( 'shots', '/tmp/scroll-effects-shots' );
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
const COLORS = [ '#1B3A2F', '#C96F4A', '#F2C14E', '#2F5D8C', '#EADBC8', '#7A3E65', '#4C8577', '#D9D2E9', '#264653' ];
const section = ( id, i, extra = {}, vh = 100 ) => ( { id, elType: 'container', isInner: false, settings: { content_width: 'full', min_height: { unit: 'vh', size: vh }, flex_justify_content: 'center', flex_align_items: 'center', background_background: 'classic', background_color: COLORS[ i % COLORS.length ], ...extra }, elements: [ { id: `h${ id }`, elType: 'widget', widgetType: 'heading', settings: { title: `Part ${ id }`, header_size: 'h2', _element_id: `at-${ id }` }, elements: [] }, { id: `t${ id }`, elType: 'widget', widgetType: 'heading', settings: { title: 'with a second line', header_size: 'p' }, elements: [] } ] } );
const near = ( a, b, by = 4 ) => Math.abs( a - b ) <= by;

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
	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const open = async ( url, options = {} ) => {
		const p = await ( await browser.newContext( { viewport: { width: 1280, height: 800 }, ...options } ) ).newPage();
		p.on( 'pageerror', ( e ) => ! /^Transition was (skipped|aborted)/.test( e.message ) && errors.push( `${ e.message } @ ${ p.url() }` ) );
		await p.goto( url, { waitUntil: 'load' } );
		await sleep( 400 );
		return p;
	};
	const to = async ( p, y ) => {
		await p.evaluate( ( v ) => window.scrollTo( { top: v, behavior: 'instant' } ), y );
		await sleep( 200 );
	};
	const y = ( p ) => p.evaluate( () => Math.round( window.scrollY ) );
	const settle = ( p ) => p.waitForFunction( () => ! document.documentElement.dataset.rfPageScrolling, null, { timeout: 5000 } ).then( () => sleep( 250 ) );
	/** Two containers half way: their boxes, and what is on top at the left, in the middle and at the right. */
	const look = ( p, a, b ) => p.evaluate( ( [ one, two ] ) => {
		const q = ( id ) => document.querySelector( `[data-id="${ id }"]` );
		const box = ( id ) => {
			const r = q( id ).getBoundingClientRect(); return [ r.left, r.top, r.width ].map( Math.round );
		};
		const w = window.innerWidth;
		const on = ( x, at ) => document.elementFromPoint( x, at )?.closest( '.rf-door' )?.getAttribute( 'data-id' );
		return { a: box( one ), b: box( two ), start: Number( q( one ).dataset.rfDoorStart ), next: Number( q( two ).dataset.rfDoorTop ), p: Number( q( one ).style.getPropertyValue( '--rf-door-p' ) ), left: on( w * 0.06, 300 ), middle: on( w / 2, 300 ), right: on( w * 0.94, 300 ), corner: on( 6, 6 ), all: [ ...new Set( [ 0.03, 0.3, 0.5, 0.7, 0.97 ].flatMap( ( x ) => [ 0.02, 0.3, 0.6, 0.98 ].map( ( h ) => on( w * x, window.innerHeight * h ) ) ) ) ].filter( Boolean ), opacity: Number( getComputedStyle( q( one ) ).opacity ), sideways: document.documentElement.scrollWidth > w, bright: getComputedStyle( q( one ) ).filter, radius: getComputedStyle( q( one ) ).borderTopLeftRadius };
	}, [ a, b ] );

	const NEW = [ 'slide-right', 'lift', 'cover-left', 'cover-right', 'split', 'cube', 'fade', 'circle' ];
	const HALF = {
		'slide-right': ( s, w ) => near( s.a[ 0 ], w / 2 ) && near( s.b[ 0 ], -w / 2 ) && near( s.b[ 1 ], 0 ) && s.left === s.two && s.right === s.one,
		lift: ( s, w, h ) => near( s.a[ 1 ], -h / 2 ) && near( s.b[ 1 ], 0 ),
		'cover-left': ( s, w ) => near( s.a[ 0 ], 0 ) && near( s.b[ 0 ], w / 2 ) && near( s.b[ 1 ], 0 ) && s.left === s.one && s.right === s.two,
		'cover-right': ( s, w ) => near( s.a[ 0 ], 0 ) && near( s.b[ 0 ], -w / 2 ) && near( s.b[ 1 ], 0 ) && s.left === s.two && s.right === s.one,
		split: ( s ) => s.left === s.one && s.middle === s.two && s.right === s.one && near( s.b[ 1 ], 0 ),
		cube: ( s, w ) => near( s.a[ 0 ] + s.a[ 2 ], s.b[ 0 ], 8 ) && near( s.b[ 0 ], w / 2, 8 ) && s.a[ 0 ] >= -2 && s.b[ 0 ] + s.b[ 2 ] <= w + 2,
		fade: ( s ) => near( s.opacity, 0.5, 0.03 ) && near( s.b[ 1 ], 0 ),
		circle: ( s ) => s.middle === s.one && s.corner === s.two && near( s.b[ 1 ], 0 ),
	};

	const parts = {
		async effects() {
			const all = page( 'Effects', [ ...NEW.map( ( fx, i ) => section( `e${ i }`, i, { rf_door: fx } ) ), section( 'last', 8 ) ] );
			for ( const [ name, options ] of [ [ 'desktop', {} ], [ 'phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } ] ] ) {
				const p = await open( all.url, options );
				const { width, height } = p.viewportSize();
				for ( const [ i, fx ] of NEW.entries() ) {
					const [ one, two ] = [ `e${ i }`, i + 1 < NEW.length ? `e${ i + 1 }` : 'last' ];
					const { start } = await look( p, one, two );
					await to( p, start + ( height / 2 ) );
					const s = { ...await look( p, one, two ), one, two };
					check( name, `${ fx }: half way, both are where they should be, no other container shows, nothing sideways`, near( s.p, 0.5, 0.01 ) && HALF[ fx ]( s, width, height ) && ! s.sideways && s.all.every( ( id ) => [ one, two ].includes( id ) ), JSON.stringify( s ) );
					await p.screenshot( { path: join( SHOTS, `${ name }-${ fx }.png` ) } );
					await to( p, start + height );
					const done = await p.evaluate( ( id ) => {
						const el = document.querySelector( `[data-id="${ id }"]` ); const r = el.getBoundingClientRect(); return [ r.left, r.top, r.width ].map( Math.round ).join() + document.elementFromPoint( window.innerWidth / 2, 300 )?.closest( '.rf-door' )?.dataset.id;
					}, two );
					check( name, `${ fx }: then the next one fills the screen`, `0,0,${ width }${ two }` === done, done );
				}
				await p.context().close();
			}
		},

		async settings() {
			const set = page( 'Settings', [
				section( 's0', 0, { rf_door: 'push', rf_door_shade: '', rf_door_corners: { unit: 'px', size: 60 } } ),
				section( 's1', 1, { rf_door: 'slide-right', rf_door_hold: { unit: 'px', size: 0.5 }, rf_door_length: { unit: 'px', size: 2 }, rf_door_shade_strength: { unit: 'px', size: 80 } } ),
				section( 's2', 2, { rf_door: 'left', rf_door_ease: 'gentle' }, 150 ),
				section( 's3', 3 ),
			] );
			const p = await open( set.url );
			let s = await look( p, 's0', 's1' );
			await to( p, s.start + 400 );
			s = await look( p, 's0', 's1' );
			check( 'settings', 'Shade off: it stays as bright; Corners 60: rounded', /brightness\(1\)/.test( s.bright ) && '60px' === s.radius, JSON.stringify( s ) );
			s = await look( p, 's1', 's2' );
			const top = await p.evaluate( () => Number( document.querySelector( '[data-id="s1"]' ).dataset.rfDoorTop ) );
			check( 'settings', 'Stays First half a screen, Takes two: the next one comes 2.5 screens after', near( s.start, top + 400 ) && near( s.next, top + 2000 ), JSON.stringify( [ top, s ] ) );
			await to( p, top + 300 );
			s = await look( p, 's1', 's2' );
			check( 'settings', 'while it stays it does not move', 0 === s.p && 0 === s.a[ 0 ] && 0 === s.a[ 1 ] && 's1' === s.middle, JSON.stringify( s ) );
			await to( p, top + 1200 );
			s = await look( p, 's1', 's2' );
			check( 'settings', 'half of a two screen effect is one screen; the next is level with it; Shade 80%', near( s.p, 0.5, 0.01 ) && near( s.a[ 0 ], 640 ) && near( s.b[ 0 ], -640 ) && 0 === s.b[ 1 ] && /brightness\(0\.6\)/.test( s.bright ), JSON.stringify( s ) );
			s = await look( p, 's2', 's3' );
			await to( p, s.start + 200 );
			s = await look( p, 's2', 's3' );
			check( 'settings', 'a gentle start: a quarter of the way is 16% of the movement', near( s.p, 0.1563, 0.01 ), JSON.stringify( s ) );
			await p.context().close();
			const off = page( 'Not on phones', [ section( 'n0', 0, { rf_door: 'slide-right', rf_door_phones: '' } ), section( 'n1', 1 ) ] );
			const ph = await open( off.url, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } );
			check( 'settings', 'Also On Phones turned off: a plain page on a phone', ! await ph.evaluate( () => document.documentElement.classList.contains( 'rf-doors' ) ) );
			await ph.context().close();
		},

		async together() {
			const els = [ section( 'a', 0, { rf_door: 'slide-right' } ), section( 'b', 1, { rf_door: 'cube', rf_door_length: { unit: 'px', size: 1.5 } }, 180 ), section( 'c', 2, { rf_door: 'push' } ), section( 'd', 3 ) ];
			const one = page( 'One by one with effects', els, { rf_page_scroll: 'sections', rf_page_scroll_speed: 400, rf_page_scroll_dots: 'yes', rf_page_scroll_dots_look: 'names', rf_page_scroll_dots_side: 'left', rf_page_scroll_line: 'top', rf_page_scroll_line_color: '#ff3355' } );
			const p = await open( one.url );
			const tops = await p.evaluate( () => [ ...document.querySelectorAll( '.rf-door' ) ].map( ( el ) => Number( el.dataset.rfDoorTop ) ) );
			await p.mouse.move( 640, 400 );
			const turn = async ( dy ) => {
				await p.mouse.wheel( 0, dy );
				await sleep( 60 );
				await settle( p );
				await sleep( 450 );
				return y( p );
			};
			const seen = [ await turn( 120 ) ];
			await to( p, tops[ 1 ] + 640 );
			seen.push( await turn( 120 ), await turn( 120 ), await turn( -120 ), await turn( -120 ), await turn( 0 ) );
			await to( p, tops[ 1 ] );
			seen.push( await turn( -120 ) );
			check( 'one by one', 'each turn lands on the next container and back, also a tall one with a longer effect', near( seen[ 0 ], tops[ 1 ] ) && near( seen[ 1 ], tops[ 2 ] ) && near( seen[ 2 ], tops[ 3 ] ) && near( seen[ 3 ], tops[ 2 ] ) && near( seen[ 4 ], tops[ 1 ] + 640 ) && near( seen[ 6 ], 0 ), JSON.stringify( { tops, seen } ) );
			await p.click( '.rf-page-dots button >> nth=2' );
			await settle( p );
			await p.mouse.move( 640, 400 );
			await sleep( 350 );
			const dots = await p.evaluate( () => {
				const nav = document.querySelector( '.rf-page-dots' ); const b = nav.querySelector( '[aria-current="true"]' ); return { at: window.scrollY, left: nav.getBoundingClientRect().left, name: b.textContent, shown: getComputedStyle( b.firstChild ).opacity, line: Number( document.querySelector( '.rf-page-line' ).style.getPropertyValue( '--rf-line-p' ) ), full: document.documentElement.scrollHeight - window.innerHeight, color: getComputedStyle( document.querySelector( '.rf-page-line i' ) ).backgroundColor };
			} );
			check( 'one by one', 'a dot goes to its container; on the left, the current one shows its name', near( dots.at, tops[ 2 ] ) && dots.left < 40 && 'Part c' === dots.name && '1' === dots.shown, JSON.stringify( dots ) );
			check( 'line', 'the line shows how far the page is read, in its color', near( dots.line, dots.at / dots.full, 0.01 ) && 'rgb(255, 51, 85)' === dots.color, JSON.stringify( dots ) );
			await p.screenshot( { path: join( SHOTS, 'dots-names.png' ) } );
			await p.context().close();

			const snap = page( 'Snap with effects', els, { rf_page_scroll: 'snap', rf_page_scroll_snap: 'mandatory', rf_page_scroll_snap_dots: 'yes', rf_page_scroll_dots_look: 'numbers', rf_page_scroll_touch: 'yes' } );
			const q = await open( snap.url );
			await q.mouse.move( 640, 400 );
			await q.mouse.wheel( 0, 640 );
			await sleep( 1200 );
			const at = await y( q );
			const marks = await q.evaluate( () => [ ...document.querySelectorAll( '.rf-page-marks i' ) ].map( ( m ) => Math.round( m.getBoundingClientRect().top + window.scrollY ) ) );
			check( 'snap', 'it stops at the container\'s place in the page, not half way through an effect', near( at, tops[ 1 ] ) && marks.join() === tops.join(), JSON.stringify( { at, tops, marks } ) );
			await q.screenshot( { path: join( SHOTS, 'dots-numbers.png' ) } );
			await q.context().close();
			const ph = await open( snap.url, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } );
			const phone = await ph.evaluate( () => ( { n: document.querySelectorAll( '.rf-page-dots button' ).length, w: document.querySelector( '.rf-page-dots button' ).getBoundingClientRect().width, right: window.innerWidth - document.querySelector( '.rf-page-dots' ).getBoundingClientRect().right, sideways: document.documentElement.scrollWidth > window.innerWidth } ) );
			check( 'phone', 'the dots are there on a phone, inside the screen, large enough to tap', 4 === phone.n && phone.w >= 24 && phone.right >= 0 && ! phone.sideways, JSON.stringify( phone ) );
			await ph.tap( '.rf-page-dots button >> nth=2' );
			await sleep( 1300 );
			check( 'phone', 'a tap goes to its container', near( await y( ph ), await ph.evaluate( () => Number( document.querySelector( '[data-id="c"]' ).dataset.rfDoorTop ) ), 6 ), await y( ph ) );
			await ph.screenshot( { path: join( SHOTS, 'phone-dots.png' ) } );
			await ph.context().close();
		},

		async smooth() {
			const link = { id: 'lk', elType: 'widget', widgetType: 'button', settings: { text: 'Go', link: { url: '#at-w3' } }, elements: [] };
			const els = [ section( 'w0', 0 ), section( 'w1', 1, { rf_door: 'lift' } ), section( 'w2', 2 ), section( 'w3', 3 ), section( 'w4', 4 ) ];
			els[ 0 ].elements.push( link );
			const sm = page( 'Smooth', els, { rf_page_scroll: 'smooth', rf_page_scroll_reach: { unit: 'px', size: 200 }, rf_page_scroll_line: 'bottom' } );
			const p = await open( sm.url );
			await p.mouse.move( 640, 200 );
			await p.mouse.wheel( 0, 200 );
			await sleep( 1000 );
			check( 'smooth', 'How far one turn goes 200%: twice as far', near( await y( p ), 400 ), await y( p ) );
			await to( p, 0 );
			await p.evaluate( () => {
				window.rfYs = [];
				window.addEventListener( 'scroll', () => window.rfYs.push( Math.round( window.scrollY ) ) );
			} );
			await p.click( '[data-id="lk"] a' );
			await sleep( 2200 );
			const steps = await p.evaluate( () => new Set( window.rfYs ).size );
			const at = await p.evaluate( () => ( { top: Math.round( document.getElementById( 'at-w3' ).getBoundingClientRect().top ), hash: window.location.hash, focus: document.querySelector( ':focus' )?.id } ) );
			check( 'smooth', 'a link on the page glides to its place, the address and the keyboard follow', steps > 15 && near( at.top, 0, 3 ) && '#at-w3' === at.hash && 'at-w3' === at.focus, JSON.stringify( { steps, at } ) );
			await p.keyboard.press( 'Home' );
			await sleep( 2200 );
			const home = await y( p );
			await p.keyboard.press( 'PageDown' );
			await sleep( 1000 );
			check( 'smooth', 'Home and Page Down glide too', 0 === home && near( await y( p ), 720 ), `${ home } ${ await y( p ) }` );
			await p.evaluate( () => document.body.style.overflow = 'hidden' );
			const before = await y( p );
			await p.mouse.wheel( 0, 300 );
			await sleep( 500 );
			check( 'smooth', 'the page behind an open popup (locked) stays', before === await y( p ), await y( p ) );
			await p.context().close();
			const r = await open( sm.url, { reducedMotion: 'reduce' } );
			const calm = await r.evaluate( () => ( { on: document.documentElement.dataset.rfPageScroll || '', line: !! document.querySelector( '.rf-page-line--bottom' ), doors: document.documentElement.classList.contains( 'rf-doors' ) } ) );
			check( 'reduced motion', 'usual scrolling, no effects; the line stays', '' === calm.on && calm.line && ! calm.doors, JSON.stringify( calm ) );
			await r.context().close();
			const only = await open( page( 'Only a line', [ section( 'l0', 0 ), section( 'l1', 1 ) ], { rf_page_scroll_line: 'top' } ).url );
			await to( only, 400 );
			check( 'line', 'the line works with normal scrolling', '0.5000' === await only.evaluate( () => document.querySelector( '.rf-page-line' ).style.getPropertyValue( '--rf-line-p' ) ) );
			await only.context().close();
		},

		async editor() {
			const ed = page( 'Editor effects', [ section( 'x0', 0 ), section( 'x1', 1 ), section( 'x2', 2, { rf_door: 'cube' } ), section( 'x3', 3 ) ] );
			const e = await ( await browser.newContext( { viewport: { width: 1500, height: 950 } } ) ).newPage();
			e.on( 'pageerror', ( err ) => ! /^Transition was (skipped|aborted)/.test( err.message ) && errors.push( `${ err.message } @ editor` ) );
			await e.goto( `${ BASE }/wp-login.php` );
			await e.fill( '#user_login', 'admin' );
			await e.fill( '#user_pass', 'admin' );
			await Promise.all( [ e.waitForURL( /wp-admin/, { timeout: 60000 } ), e.click( '#wp-submit' ) ] );
			await e.goto( `${ BASE }/wp-admin/post.php?post=${ ed.id }&action=refraction`, { waitUntil: 'domcontentloaded', timeout: 60000 } );
			await e.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 3 && document.querySelector( '#refraction-preview-iframe' )?.contentWindow?.refractionPageScroller, null, { timeout: 60000 } );
			await e.waitForFunction( () => ! document.querySelector( '#refraction-loading' )?.offsetParent && ! document.querySelector( '#refraction-panel-state-loading' )?.offsetParent, null, { timeout: 60000 } );
			await sleep( 1500 );
			const f = e.frame( { name: 'refraction-preview-iframe' } );
			const inside = ( fn, a ) => f.evaluate( fn, a );
			const openLayout = async ( i ) => {
				await e.evaluate( ( n ) => $e.run( 'panel/editor/open', { model: refraction.documents.getCurrent().container.children[ n ].model, view: refraction.documents.getCurrent().container.children[ n ].view } ), i );
				await sleep( 700 );
				const head = e.locator( '.refraction-control-section_rf_scroll_effect' );
				await head.waitFor( { timeout: 10000 } );
				if ( ! await e.locator( '.refraction-control-rf_door select' ).isVisible().catch( () => false ) ) {
					await head.click();
				}
				await e.locator( '.refraction-control-rf_door select' ).waitFor( { timeout: 5000 } );
			};
			const record = () => inside( () => {
				window.rfSeen = [];
				window.clearInterval( window.rfTimer );
				window.rfTimer = window.setInterval( () => {
					const el = document.querySelector( '.rf-door--moves' ); window.rfSeen.push( el ? [ el.dataset.id, el.className.match( /rf-door--(?!moves|shade|room|corners|incoming)([\w-]+)/ )[ 1 ], Number( el.style.getPropertyValue( '--rf-door-p' ) ), Math.round( el.getBoundingClientRect().left ) ] : null );
				}, 40 );
			} );
			const seen = () => inside( () => window.rfSeen.filter( Boolean ) );
			const clean = () => inside( () => ( { cls: document.documentElement.className.includes( 'rf-doors' ), left: document.querySelectorAll( '.rf-door, [data-rf-door-top], .rf-page-marks, .rf-page-trial' ).length, style: [ ...document.querySelectorAll( '.refraction-section-wrap > .refraction-element' ) ].map( ( el ) => el.getAttribute( 'style' ) || '' ).join( '' ) } ) );

			await openLayout( 0 );
			check( 'editor', 'on a computer the whole choice can be read in its field', await e.evaluate( () => {
				const s = document.querySelector( '.refraction-control-rf_door select' ); return s.getBoundingClientRect().width > 230 && [ ...s.options ].some( ( o ) => 'Slides to the right as the next comes in' === o.text );
			} ) );
			await record();
			await e.locator( '.refraction-control-rf_door select' ).selectOption( 'slide-right' );
			await sleep( 1250 );
			await e.screenshot( { path: join( SHOTS, 'editor-play.png' ) } );
			await sleep( 4000 );
			const s = await seen();
			check( 'editor', 'choosing "Slides to the right" plays it at once on that container, all the way, to the right', s.length > 10 && s.every( ( x ) => 'x0' === x[ 0 ] && 'slide-right' === x[ 1 ] ) && s.some( ( x ) => 1 === x[ 2 ] ) && s.some( ( x ) => x[ 3 ] > 300 ), JSON.stringify( s.slice( 0, 60 ) ) );
			let c = await clean();
			check( 'editor', 'then the canvas is back as it was, nothing left behind', ! c.cls && 0 === c.left && '' === c.style.trim() && 0 === await inside( () => window.scrollY ), JSON.stringify( c ) );
			await record();
			await e.locator( '.refraction-control-rf_door_play button' ).click();
			await sleep( 1500 );
			await inside( () => window.dispatchEvent( new WheelEvent( 'wheel', { deltaY: 10 } ) ) );
			await sleep( 150 );
			c = await clean();
			check( 'editor', 'Play shows it again; a turn of the wheel stops it', ( await seen() ).length > 3 && ! c.cls && 0 === c.left, JSON.stringify( c ) );
			await openLayout( 3 );
			await e.locator( '.refraction-control-rf_door select' ).selectOption( 'fade' );
			await sleep( 600 );
			await e.locator( '.refraction-control-rf_door_play button' ).click();
			await e.locator( '.dialog-message', { hasText: 'last container' } ).first().waitFor( { timeout: 4000 } ).then( () => check( 'editor', 'the last container: Play says why nothing moves', true ), ( err ) => check( 'editor', 'the last container: Play says why nothing moves', false, err.message ) );

			// Page Settings > Scrolling.
			await e.evaluate( () => $e.run( 'panel/page-settings/settings' ) ).catch( () => e.evaluate( () => $e.route( 'panel/page-settings/settings' ) ) );
			await sleep( 900 );
			const head = e.locator( '.refraction-control-section_rf_page_scroll' );
			if ( ! await e.locator( '.refraction-control-rf_page_scroll select' ).isVisible().catch( () => false ) ) {
				await head.click();
			}
			const pick = async ( name, value ) => {
				await e.locator( `.refraction-control-${ name } select` ).selectOption( value );
				await sleep( 500 );
			};
			await pick( 'rf_page_scroll', 'sections' );
			await pick( 'rf_page_scroll_dots_look', 'names' );
			await pick( 'rf_page_scroll_line', 'top' );
			const shown = await inside( () => ( { dots: document.querySelectorAll( '.rf-page-dots--names button' ).length, line: document.querySelectorAll( '.rf-page-line--top' ).length, wheel: document.documentElement.dataset.rfPageScroll || '' } ) );
			check( 'editor', 'the dots with names and the line show at once; the canvas still scrolls as usual', 4 === shown.dots && 1 === shown.line && '' === shown.wheel, JSON.stringify( shown ) );
			await e.screenshot( { path: join( SHOTS, 'editor-page-settings.png' ) } );
			await e.locator( '.refraction-control-rf_page_scroll_try button' ).click();
			await sleep( 500 );
			const frame = await e.locator( '#refraction-preview-iframe' ).boundingBox();
			await e.mouse.move( frame.x + ( frame.width / 2 ), frame.y + 300 );
			await e.mouse.wheel( 0, 120 );
			await sleep( 450 );
			await e.screenshot( { path: join( SHOTS, 'editor-try.png' ) } );
			await sleep( 1200 );
			const tried = await inside( () => ( { at: Math.round( window.scrollY ), next: Number( document.querySelector( '[data-id="x1"]' ).dataset.rfDoorTop ), doors: document.querySelectorAll( '.rf-door--moves' ).length, chip: document.querySelector( '.rf-page-trial' )?.textContent } ) );
			check( 'editor', 'Try It Here: one turn goes to the next container, with the effects; a chip says so', near( tried.at, tried.next ) && tried.next > 300 && 2 === tried.doors && /Trying.*Stop/.test( tried.chip ), JSON.stringify( tried ) );
			await f.locator( '.rf-page-trial button' ).click();
			await sleep( 400 );
			c = await clean();
			check( 'editor', 'Stop: the canvas is for editing again, the dots stay', ! c.cls && 0 === c.left && 4 === await inside( () => document.querySelectorAll( '.rf-page-dots button' ).length ), JSON.stringify( c ) );
			await e.evaluate( () => $e.run( 'document/save/publish' ) );
			await sleep( 500 );
			const p = await open( ed.url );
			const site = await p.evaluate( () => [ document.documentElement.dataset.rfPageScroll, document.querySelectorAll( '.rf-page-dots--names button' ).length, document.querySelector( '[data-id="x0"]' ).className.includes( 'rf-door--slide-right' ) ].join() );
			check( 'editor', 'published: the site has the same', 'sections,4,true' === site, site );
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

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall scroll effects checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

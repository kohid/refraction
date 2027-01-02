#!/usr/bin/env node
/**
 * Scroll Gallery (0.228.0), SQLite test site, Chromium. The five movements at the start, on the way and at the end, on
 * a desktop, a tablet and a phone: held on the screen, nothing on the text, nothing sideways, back again with the
 * scroll; the settings; a narrow parent that hides what overflows; links, the lightbox and the keyboard; less motion,
 * no script and the simple grid; with One section per scroll; and Edit Mode: every setting shows, Play, undo, saved.
 *
 * Usage: node scripts/check-scroll-gallery.mjs [--site DIR] [--port N] [--shots DIR] [--pictures DIR] [--only part,part]
 * Sums without a site: node scripts/test-scroll-gallery.mjs
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-sg-site' );
const PORT = arg( 'port', '8997' );
const SHOTS = arg( 'shots', '/tmp/scroll-gallery-shots' );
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

const PICTURES = arg( 'pictures', '' );
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
const TABLET = { viewport: { width: 820, height: 1180 } };
const MOVES = [ 'gather', 'grid', 'orbit', 'diagonal', 'trio' ];
const near = ( a, b, by = 4 ) => Math.abs( a - b ) <= by;
const say = ( s ) => JSON.stringify( s );
const px = ( size, unit = 'px' ) => ( { unit, size } );
const plain = ( id, vh = 100 ) => ( { id, elType: 'container', isInner: false, settings: { content_width: 'full', min_height: px( vh, 'vh' ), flex_justify_content: 'center', background_background: 'classic', background_color: '#E8EEF4' }, elements: [ { id: `h${ id }`, elType: 'widget', widgetType: 'heading', settings: { title: `Part ${ id }`, align: 'center' }, elements: [] } ] } );
const around = ( id, elements, settings = {} ) => ( { id, elType: 'container', isInner: false, settings: { content_width: 'full', padding: { unit: 'px', top: '0', right: '0', bottom: '0', left: '0', isLinked: true }, ...settings }, elements } );

async function main() {
	mkdirSync( SHOTS, { recursive: true } );
	let server;
	if ( ! ( await up() ) ) {
		server = spawn( 'php', [ '-S', `127.0.0.1:${ PORT }`, '-t', WPDIR ], { stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } } );
		for ( let i = 0; i < 50 && ! ( await up() ); i++ ) {
			await sleep( 200 );
		}
	}

	let images = Array.from( { length: 7 }, () => ( { url: `${ BASE }/wp-includes/images/w-logo-blue.png` } ) );
	if ( PICTURES ) {
		const files = readdirSync( PICTURES ).filter( ( f ) => /\.jpe?g$/.test( f ) ).sort().slice( 0, 7 ).map( ( f ) => join( PICTURES, f ) );
		const ids = wp( [ 'media', 'import', ...files, '--porcelain' ] ).trim().split( '\n' );
		made.push( ...ids );
		images = ids.map( ( id ) => ( { id: Number( id ), url: wp( [ 'post', 'get', id, '--field=guid' ] ).trim() } ) );
	}

	const gallery = ( id, move, settings = {}, light = 'grid' === move ) => ( {
		id, elType: 'widget', widgetType: 'refraction-scroll-gallery',
		settings: { move, items: images.map( ( image, i ) => ( { _id: `${ id }i${ i }`, image, image_alt: `View ${ i + 1 }`, ...( 2 === i ? { link: { url: '#view' } } : {} ) } ) ), ...settings },
		elements: [ { id: `${ id }c`, elType: 'container', isInner: true, settings: { content_width: 'full' }, elements: [
			{ id: `${ id }h`, elType: 'widget', widgetType: 'heading', settings: { title: 'Seven views from the same road', header_size: 'h2', align: 'center', typography_typography: 'custom', typography_font_size: px( 44 ), typography_font_size_mobile: px( 30 ), ...( light ? { title_color: '#ffffff' } : {} ) }, elements: [] },
			{ id: `${ id }b`, elType: 'widget', widgetType: 'button', settings: { text: 'Plan the drive', link: { url: '#plan' }, align: 'center' }, elements: [] },
		] } ],
	} );

	// One item is a video, with its picture shown until it plays.
	const clip = join( tmpdir(), `rf-sg-${ PORT }.webm` );
	execFileSync( 'ffmpeg', [ '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x400:rate=12', '-t', '2', '-c:v', 'libvpx', clip ] );
	const clipId = wp( [ 'media', 'import', clip, '--user=admin', '--porcelain' ] ).trim();
	made.push( clipId );
	const video = { id: Number( clipId ), url: wp( [ 'post', 'get', clipId, '--field=guid' ] ).trim() };

	const logStart = logSize();
	const errors = [];
	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const open = async ( url, options = {} ) => {
		const p = await ( await browser.newContext( { viewport: { width: 1280, height: 800 }, ...options } ) ).newPage();
		p.on( 'pageerror', ( e ) => errors.push( `${ e.message } @ ${ p.url() }` ) );
		await p.goto( url, { waitUntil: 'load' } );
		await p.waitForFunction( () => [ ...document.querySelectorAll( '.rf-sg' ) ].every( ( el ) => el.classList.contains( 'is-ready' ) || 'none' === getComputedStyle( el ).display ), null, { timeout: 8000 } ).catch( () => {} );
		await sleep( 300 );
		return p;
	};
	// Scrolls to a point of a gallery's movement (0 to 1; more: into the part where it stays done).
	const at = async ( p, id, part ) => {
		await p.evaluate( ( [ key, t ] ) => {
			const el = document.querySelector( `[data-id="${ key }"] .rf-sg` );
			const own = getComputedStyle( el );
			const [ length, hold ] = [ '--rf-sg-length', '--rf-sg-hold' ].map( ( n ) => parseFloat( own.getPropertyValue( n ) ) );
			const moved = el.closest( '[data-rf-door-top]' );
			const top = moved ? Number( moved.dataset.rfDoorTop ) + el.getBoundingClientRect().top - moved.getBoundingClientRect().top : el.getBoundingClientRect().top + scrollY;
			window.scrollTo( { top: top + ( ( el.offsetHeight - innerHeight ) * ( length / ( length + hold ) ) * t ), behavior: 'instant' } );
		}, [ id, part ] );
		// The pictures glide after the scroll: until they rest.
		let before = '';
		for ( let i = 0; i < 20; i++ ) {
			await sleep( 150 );
			const now = await p.evaluate( ( key ) => [ ...document.querySelectorAll( `[data-id="${ key }"] .rf-sg__item` ) ].map( ( el ) => el.style.transform + el.style.width ).join(), id );
			if ( i && now === before ) {
				break;
			}
			before = now;
		}
	};
	const look = ( target, id ) => target.evaluate( ( key ) => {
		const root = document.querySelector( `[data-id="${ key }"] .rf-sg` );
		const rect = ( el ) => {
			const r = el.getBoundingClientRect();
			return [ r.left, r.top, r.right, r.bottom ].map( Math.round );
		};
		const text = root.querySelector( '.rf-sg__center' );
		const [ W, H ] = [ document.documentElement.clientWidth, innerHeight ];
		const t = rect( text );
		const pics = [ ...root.querySelectorAll( '.rf-sg__item' ) ].filter( ( el ) => 'none' !== getComputedStyle( el ).display ).map( ( el ) => ( { r: rect( el ), o: Number( getComputedStyle( el ).opacity ), img: rect( el.querySelector( '.rf-sg__img' ) ) } ) );
		const on = ( p ) => p.o > 0.05 && p.r[ 0 ] < W && p.r[ 2 ] > 0 && p.r[ 1 ] < H && p.r[ 3 ] > 0;
		return {
			stage: rect( root.querySelector( '.rf-sg__stage' ) ), W, H, n: pics.length, on: pics.filter( on ).length,
			covered: pics.filter( ( p ) => on( p ) && p.r[ 0 ] < t[ 2 ] - 1 && p.r[ 2 ] > t[ 0 ] + 1 && p.r[ 1 ] < t[ 3 ] - 1 && p.r[ 3 ] > t[ 1 ] + 1 ).length,
			text: Number( getComputedStyle( text ).opacity ), t, pics: pics.map( ( p ) => [ ...p.r, p.o ] ), inner: pics.map( ( p ) => ( p.img[ 2 ] - p.img[ 0 ] ) / Math.max( 1, p.r[ 2 ] - p.r[ 0 ] ) ),
			filled: pics.every( ( p ) => p.img[ 0 ] <= p.r[ 0 ] + 1 && p.img[ 1 ] <= p.r[ 1 ] + 1 && p.img[ 2 ] >= p.r[ 2 ] - 1 && p.img[ 3 ] >= p.r[ 3 ] - 1 ), still: root.classList.contains( 'is-still' ), tall: root.offsetHeight, sideways: document.documentElement.scrollWidth > W, cls: root.className, place: root.dataset.place,
		};
	}, id );
	const wide = ( b ) => b[ 2 ] - b[ 0 ];

	const parts = {
		async moves() {
			const pg = page( 'Scroll galleries', MOVES.flatMap( ( move ) => [ plain( `p${ move }`, 60 ), around( `c${ move }`, [ gallery( move, move ) ] ) ] ).concat( [ plain( 'last' ) ] ) );
			await Promise.all( [ [ 'desktop', {} ], [ 'tablet', TABLET ], [ 'phone', PHONE ] ].map( async ( [ name, options ] ) => {
				const p = await open( pg.url, options );
				const shown = 'phone' === name ? 6 : 7;
				for ( const move of MOVES ) {
					const s = {};
					for ( const t of [ 0, 0.5, 1 ] ) {
						await at( p, move, t );
						s[ t ] = await look( p, move );
						await p.screenshot( { path: join( SHOTS, `${ move }-${ name }-${ t * 100 }.png` ) } );
					}
					await at( p, move, 1.1 );
					const held = await look( p, move );
					const label = ( words ) => `${ move }: ${ words }`;
					check( name, label( 'held on the screen all the way, side to side' ), [ s[ 0 ], s[ 0.5 ], s[ 1 ], held ].every( ( x ) => near( x.stage[ 1 ], 0, 1 ) && near( x.stage[ 3 ], x.H, 1 ) && near( x.stage[ 0 ], 0, 1 ) && near( x.stage[ 2 ], x.W, 1 ) ), say( [ s[ 0 ].stage, s[ 1 ].stage, held.stage ] ) );
					check( name, label( `${ shown } pictures, each filling its frame, nothing sideways` ), s[ 0 ].n === shown && Object.values( s ).every( ( x ) => x.filled ) && ! s[ 1 ].sideways, say( s[ 0 ] ) );
					if ( 'grid' !== move ) {
						check( name, label( 'the text shows and no picture is on it' ), Object.values( s ).every( ( x ) => 1 === x.text && 0 === x.covered && x.t[ 0 ] >= 0 && x.t[ 2 ] <= x.W && x.t[ 1 ] >= 0 && x.t[ 3 ] <= x.H ), say( Object.values( s ).map( ( x ) => [ x.text, x.covered, x.t ] ) ) );
					}
					if ( 'gather' === move ) {
						check( name, label( 'all round the text at the end' ), s[ 1 ].on === shown && s[ 1 ].pics.every( ( x ) => x[ 0 ] >= -1 && x[ 2 ] <= s[ 1 ].W + 1 ) && s[ 0.5 ].on < shown + 1 && say( s[ 0.5 ].pics ) !== say( s[ 1 ].pics ), say( s[ 1 ].pics ) );
					} else if ( 'grid' === move ) {
						const [ a, b ] = [ s[ 0 ].pics[ 0 ], s[ 1 ].pics[ 0 ] ];
						check( name, label( 'a grid first, then one picture fills the screen and the others are gone' ), s[ 0 ].on >= 5 && wide( a ) < s[ 0 ].W * 0.45 && near( b[ 0 ], 0, 1 ) && near( b[ 2 ], s[ 1 ].W, 1 ) && near( b[ 1 ], 0, 1 ) && near( b[ 3 ], s[ 1 ].H, 1 ) && 1 === s[ 1 ].on, say( [ a, b, s[ 1 ].on ] ) );
						check( name, label( 'the text comes at the end' ), 0 === s[ 0 ].text && 0 === s[ 0.5 ].text && 1 === s[ 1 ].text, say( [ s[ 0 ].text, s[ 1 ].text ] ) );
					} else if ( 'orbit' === move ) {
						check( name, label( 'all there, fewer half way, none at the end' ), s[ 0 ].on === shown && s[ 0.5 ].on < shown && s[ 0.5 ].on > 1 && 0 === s[ 1 ].on, say( [ s[ 0 ].on, s[ 0.5 ].on, s[ 1 ].on ] ) );
					} else if ( 'diagonal' === move ) {
						const first = s[ 0 ].pics[ 0 ];
						const last = s[ 1 ].pics[ shown - 1 ];
						check( name, label( 'the first whole at the start, the last whole at the end, never alone' ), first[ 0 ] >= 0 && last[ 2 ] <= s[ 1 ].W && s[ 0 ].on >= 2 && s[ 1 ].on >= 2 && s[ 0 ].pics[ 1 ][ 1 ] > first[ 1 ], say( [ first, last, s[ 0 ].on, s[ 1 ].on ] ) );
					} else {
						const m = Math.floor( ( shown - 1 ) / 2 );
						check( name, label( 'frames grow while the pictures in them shrink, never leaving a gap' ), wide( s[ 1 ].pics[ m ] ) >= wide( s[ 0 ].pics[ m ] ) && s[ 1 ].inner.every( ( n ) => n > 0.97 ) && s[ 0 ].inner[ m ] > s[ 1 ].inner[ m ], say( [ s[ 0 ].inner, s[ 1 ].inner ] ) );
					}
					await at( p, move, 0.5 );
					check( name, label( 'scrolling back takes it back' ), ( await look( p, move ) ).pics.every( ( x, i ) => near( x[ 0 ], s[ 0.5 ].pics[ i ][ 0 ], 2 ) && near( x[ 1 ], s[ 0.5 ].pics[ i ][ 1 ], 2 ) ) );
				}
				await p.context().close();
			} ) );
		},

		async settings() {
			const pg = page( 'Scroll gallery settings', [
				plain( 's0', 60 ),
				around( 'cs1', [ gallery( 'sone', 'gather', { direction: 'left', turn: px( 300, 'deg' ), length: px( 120, '%' ), hold: px( 60, '%' ), size: px( 180 ), ratio: '1', gap: px( 40 ), round: px( 0 ), show: 5, text_width: px( 340 ), tilt: px( 6, 'deg' ), shadow_box_shadow_type: 'yes' } ) ] ),
				around( 'cs2', [ gallery( 'stwo', 'orbit', { leave: 'stay', soft: '', text_show: 'start', open_large: 'yes' } ) ] ),
				around( 'cs3', [ gallery( 'sthree', 'diagonal', { diagonal: 'up', text_place: 'top-left' } ) ] ),
				// Narrow, and its parent hides what goes past it.
				around( 'cs4', [ gallery( 'sfour', 'grid', { text_show: 'always' } ) ], { content_width: 'boxed', boxed_width: px( 700 ), overflow: 'hidden' } ),
				around( 'cs5', [ gallery( 'sfive', 'gather', { full_width: '' } ) ], { content_width: 'boxed', boxed_width: px( 700 ), overflow: 'hidden' } ),
				around( 'cs6', [ gallery( 'ssix', 'trio', { show: 3, text_place: 'bottom', zoom: px( 110, '%' ), items: images.slice( 0, 3 ).map( ( image, i ) => ( { _id: `ssixi${ i }`, image, image_alt: `View ${ i + 1 }`, ...( 1 === i ? { video } : {} ) } ) ) } ) ] ),
				plain( 's9' ),
			] );
			const p = await open( pg.url );
			await at( p, 'sone', 0 );
			const first = await look( p, 'sone' );
			await at( p, 'sone', 1 );
			let s = await look( p, 'sone' );
			await p.screenshot( { path: join( SHOTS, 'settings-gather.png' ) } );
			check( 'settings', 'how many, how long, how big, which shape', 5 === s.n && near( s.tall, s.H * 2.8, 3 ) && near( wide( s.pics[ 0 ] ), 180 * ( Math.cos( 0.105 ) + Math.sin( 0.105 ) ), 3 ) && near( wide( s.pics[ 0 ] ), s.pics[ 0 ][ 3 ] - s.pics[ 0 ][ 1 ], 2 ) && ! s.covered && say( first.pics ) !== say( s.pics ), say( [ s.n, s.tall, s.pics[ 0 ] ] ) );
			await at( p, 'stwo', 0 );
			const o0 = await look( p, 'stwo' );
			await at( p, 'stwo', 1 );
			s = await look( p, 'stwo' );
			check( 'settings', 'an orbit whose pictures stay, with the text only at the start', 7 === s.on && 1 === o0.text && 0 === s.text, say( [ s.on, o0.text, s.text ] ) );
			await p.locator( '[data-id="stwo"] .rf-sg__item' ).nth( 0 ).click();
			await sleep( 900 );
			check( 'settings', 'a pressed picture opens large', await p.locator( '.refraction-lightbox .refraction-lightbox-image' ).first().isVisible().catch( () => false ) );
			await p.keyboard.press( 'Escape' );
			await sleep( 600 );
			check( 'settings', 'a picture with a link keeps its link', '#view' === await p.locator( '[data-id="stwo"] .rf-sg__item' ).nth( 2 ).getAttribute( 'href' ) );
			await at( p, 'sthree', 0.5 );
			s = await look( p, 'sthree' );
			await p.screenshot( { path: join( SHOTS, 'settings-diagonal-up.png' ) } );
			check( 'settings', 'a diagonal that rises, the text at the top left', s.pics[ 4 ][ 1 ] < s.pics[ 3 ][ 1 ] && s.t[ 0 ] < 80 && s.t[ 1 ] < 80 && 0 === s.covered, say( [ s.pics, s.t ] ) );
			await at( p, 'sfour', 1 );
			s = await look( p, 'sfour' );
			check( 'settings', 'in a narrow container that hides what overflows: still held, still as wide as the screen', near( s.stage[ 1 ], 0, 1 ) && near( s.stage[ 0 ], 0, 1 ) && near( s.stage[ 2 ], s.W, 1 ) && near( s.pics[ 0 ][ 2 ], s.W, 1 ) && 1 === s.text && ! s.sideways, say( [ s.stage, s.pics[ 0 ] ] ) );
			const clear = await p.evaluate( () => document.elementFromPoint( 30, 400 )?.closest( '.rf-sg' ) !== null );
			check( 'settings', 'and it is seen there, not cut off', clear );
			await at( p, 'sfive', 1 );
			s = await look( p, 'sfive' );
			check( 'settings', 'as wide as its container when asked', s.stage[ 2 ] - s.stage[ 0 ] <= 700 && near( s.stage[ 1 ], 0, 1 ), say( s.stage ) );
			await at( p, 'ssix', 1 );
			s = await look( p, 'ssix' );
			await p.screenshot( { path: join( SHOTS, 'settings-trio.png' ) } );
			check( 'settings', 'three pictures with the text under them', 3 === s.on && 0 === s.covered && s.t[ 1 ] > s.pics[ 1 ][ 3 ] && s.pics[ 1 ][ 1 ] >= 0, say( [ s.pics, s.t ] ) );

			const playing = () => p.evaluate( () => {
				const el = document.querySelector( '[data-id="ssix"] video' );
				return { paused: el.paused, time: el.currentTime, muted: el.muted };
			} );
			const now = await playing();
			await at( p, 'sone', 0 );
			check( 'settings', 'a video plays without sound while it is on the screen, and stops after', ! now.paused && now.time > 0 && now.muted && ( await playing() ).paused, say( now ) );
			await at( p, 'ssix', 1 );
			await p.mouse.move( ( s.pics[ 0 ][ 0 ] + s.pics[ 0 ][ 2 ] ) / 2, ( s.pics[ 0 ][ 1 ] + s.pics[ 0 ][ 3 ] ) / 2 );
			await sleep( 700 );
			check( 'settings', 'a picture grows in its frame under the pointer', '1.1' === await p.locator( '[data-id="ssix"] .rf-sg__img' ).first().evaluate( ( el ) => getComputedStyle( el ).scale ) );

			// Keyboard: a link that is off the screen brings the page to where it shows.
			await at( p, 'sfour', 0 );
			await p.evaluate( () => document.querySelector( '[data-id="stwob"] a' ).focus() );
			await p.keyboard.press( 'Tab' );
			for ( let i = 0; i < 12 && ! await p.evaluate( () => !! document.querySelector( ':focus' )?.closest( '[data-id="sthree"] .rf-sg__item' ) ); i++ ) {
				await p.keyboard.press( 'Tab' );
			}
			await sleep( 1200 );
			const focus = await p.evaluate( () => {
				const el = document.querySelector( ':focus' );
				const r = el.getBoundingClientRect();
				return [ Math.round( ( r.left + r.right ) / 2 ), Math.round( r.top ), innerWidth, innerHeight, getComputedStyle( el ).outlineStyle ];
			} );
			check( 'keyboard', 'a linked picture reached with Tab comes to the middle, with a ring', near( focus[ 0 ], focus[ 2 ] / 2, 30 ) && focus[ 1 ] > 0 && focus[ 1 ] < focus[ 3 ] && 'none' !== focus[ 4 ], say( focus ) );
			await p.context().close();
		},

		async quiet() {
			const pg = page( 'Scroll gallery still', [ plain( 'q0', 50 ), around( 'cq1', [ gallery( 'qone', 'grid', {}, false ) ] ), around( 'cq2', [ gallery( 'qtwo', 'gather', { still_on: [ 'mobile' ] } ) ] ), plain( 'q9' ) ] );
			const grid = ( s ) => s.filled && s.pics.every( ( r, i ) => 1 === r[ 4 ] && s.pics.every( ( q, k ) => k <= i || r[ 2 ] <= q[ 0 ] + 1 || q[ 2 ] <= r[ 0 ] + 1 || r[ 3 ] <= q[ 1 ] + 1 || q[ 3 ] <= r[ 1 ] + 1 ) ) && s.pics.every( ( r ) => r[ 1 ] >= s.t[ 3 ] - 1 && r[ 0 ] >= 0 && r[ 2 ] <= s.W ) && 1 === s.text && ! s.sideways;
			for ( const [ name, options, ids ] of [ [ 'less motion', { reducedMotion: 'reduce' }, [ 'qone', 'qtwo' ] ], [ 'no script', { javaScriptEnabled: false }, [ 'qone', 'qtwo' ] ], [ 'phone, simple grid', PHONE, [ 'qtwo' ] ] ] ) {
				const p = await open( pg.url, options );
				for ( const id of ids ) {
					const s = await look( p, id );
					check( name, `${ id }: the text, then every picture in rows, no extra scrolling`, grid( s ) && s.tall < s.H * ( 'qtwo' === id && s.W < 500 ? 2 : 1.9 ), say( s ) );
				}
				await p.locator( `[data-id="${ ids[ 0 ] }"]` ).screenshot( { path: join( SHOTS, `still-${ name.replace( /\W+/g, '-' ) }.png` ) } );
				await p.context().close();
			}
		},

		async low() {
			const long = gallery( 'llong', 'gather' );
			long.elements[ 0 ].elements.push( { id: 'llongt', elType: 'widget', widgetType: 'text-editor', settings: { editor: `<p>${ 'The road goes round the bay, over the pass and down to the next village. '.repeat( 40 ) }</p>` }, elements: [] } );
			const pg = page( 'Scroll gallery low screens', [ plain( 'l0', 50 ), around( 'cl1', [ gallery( 'lone', 'gather' ) ] ), around( 'cl2', [ gallery( 'ltwo', 'orbit' ) ] ), around( 'cl3', [ long ] ), plain( 'l9' ) ] );
			const p = await open( pg.url, { ...PHONE, viewport: { width: 844, height: 390 } } );
			for ( const [ id, t ] of [ [ 'lone', 1 ], [ 'ltwo', 0 ] ] ) {
				await at( p, id, t );
				const s = await look( p, id );
				check( 'phone on its side', `${ id }: the pictures are clear of the text and mostly on the screen`, ! s.covered && s.pics.every( ( r ) => r[ 1 ] > -0.35 * ( r[ 3 ] - r[ 1 ] ) && r[ 3 ] < s.H + ( 0.35 * ( r[ 3 ] - r[ 1 ] ) ) ), say( [ s.covered, s.t, s.pics ] ) );
				await p.screenshot( { path: join( SHOTS, `low-${ id }.png` ) } );
			}
			const s = await look( p, 'llong' );
			check( 'phone on its side', 'a text taller than the screen: the simple grid, so that it can be read', s.still && s.t[ 3 ] - s.t[ 1 ] > s.H && ! s.sideways, say( [ s.cls, s.t ] ) );
			await p.context().close();
		},

		async together() {
			const pg = page( 'Scroll gallery with section scroll', [ plain( 't0' ), around( 'ct1', [ gallery( 'tone', 'grid' ) ] ), plain( 't9' ) ], { rf_scroll_mode: 'section' } );
			const p = await open( pg.url );
			const stops = [];
			await p.mouse.move( 600, 400 );
			for ( let i = 0; i < 14; i++ ) {
				await p.mouse.wheel( 0, 240 );
				await sleep( 900 );
				const s = await look( p, 'tone' );
				stops.push( [ await p.evaluate( () => Math.round( scrollY ) ), s.stage[ 1 ], s.pics[ 0 ][ 2 ] - s.pics[ 0 ][ 0 ] ] );
			}
			check( 'one section per scroll', 'the wheel goes through the whole movement and on to the next section', stops.some( ( x ) => near( x[ 1 ], 0, 1 ) && x[ 2 ] > 400 && x[ 2 ] < 1200 ) && stops.some( ( x ) => near( x[ 1 ], 0, 1 ) && near( x[ 2 ], 1280, 2 ) ) && stops.at( -1 )[ 1 ] < -700, say( stops ) );
			await p.context().close();

			const doors = page( 'Scroll gallery next to a scrolling effect', [ { ...plain( 'd0' ), settings: { ...plain( 'd0' ).settings, rf_door: 'zoom' } }, around( 'cd1', [ gallery( 'done', 'gather' ) ] ), { ...plain( 'd9' ), settings: { ...plain( 'd9' ).settings, rf_door: 'fade' } } ] );
			const q = await open( doors.url );
			await at( q, 'done', 1 );
			const s = await look( q, 'done' );
			check( 'scrolling effect', 'after a container with one it is held and complete', near( s.stage[ 1 ], 0, 1 ) && 7 === s.on, say( [ s.stage, s.on ] ) );
			await q.context().close();
		},

		async editor() {
			const pg = page( 'Scroll gallery editor', [ plain( 'e0', 40 ), around( 'ce1', [ gallery( 'eone', 'gather' ) ] ), around( 'ce2', [] ) ] );
			const ed = await ( await browser.newContext( { viewport: { width: 1600, height: 1000 } } ) ).newPage();
			ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted)/.test( e.message ) && errors.push( `editor: ${ e.message }` ) );
			await ed.goto( `${ BASE }/wp-login.php` );
			await ed.fill( '#user_login', 'admin' );
			await ed.fill( '#user_pass', 'admin' );
			await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 60000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
			await ed.goto( `${ BASE }/wp-admin/post.php?post=${ pg.id }&action=refraction`, { timeout: 120000 } );
			await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents?.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
			await sleep( 3500 );
			const frame = ed.frame( { url: /refraction-preview/ } );
			const set = async ( values, wait = 500 ) => {
				await ed.evaluate( ( v ) => {
					$e.run( 'document/elements/settings', { container: refraction.getContainer( 'eone' ), settings: v } );
				}, values );
				await sleep( wait );
			};
			const DONE = 3600;
			await frame.evaluate( () => document.querySelector( '[data-id="eone"]' ).scrollIntoView() );
			await sleep( 400 );
			let s = await look( frame, 'eone' );
			check( 'edit mode', 'the saved gallery: one screen tall, all pictures round the text, the text in its place', near( s.tall, s.H, 2 ) && 7 === s.on && 0 === s.covered && 1 === s.text && await frame.evaluate( () => !! document.querySelector( '[data-id="eone"] .rf-sg__center > [data-id="eonec"]' ) ), say( s ) );
			await ed.screenshot( { path: join( SHOTS, 'editor.png' ) } );

			await set( { preview: px( 30, '%' ) } );
			const part = await look( frame, 'eone' );
			check( 'edit mode', 'Show It Here At shows that part of the movement', say( part.pics ) !== say( s.pics ), say( part.pics ) );
			await set( { preview: px( '', '%' ) } );

			for ( const [ name, values, test, wait ] of [
				[ 'Ring Width', { ring: px( 110, '%' ) }, ( a, b ) => say( a.pics ) !== say( b.pics ), DONE ],
				[ 'Width', { size: px( 120 ) }, ( a, b ) => near( wide( b.pics[ 0 ] ), 120, 2 ) ],
				[ 'Shape', { ratio: '1.5' }, ( a, b ) => near( wide( b.pics[ 0 ] ) / ( b.pics[ 0 ][ 3 ] - b.pics[ 0 ][ 1 ] ), 1.5, 0.05 ) ],
				[ 'Space Between', { gap: px( 120 ) }, ( a, b ) => say( a.pics ) !== say( b.pics ) ],
				[ 'Pictures Shown', { show: 4 }, ( a, b ) => 4 === b.n ],
				[ 'Tilt', { tilt: px( 10, 'deg' ) }, ( a, b ) => wide( b.pics[ 0 ] ) > wide( a.pics[ 0 ] ) + 5, DONE ],
				[ 'the text\'s Width', { text_width: px( 300 ) }, ( a, b ) => near( wide( b.t ), 300, 2 ) ],
				[ 'the text\'s Place', { text_place: 'bottom' }, ( a, b ) => b.t[ 1 ] > a.t[ 1 ] + 100 ],
				[ 'As Wide As The Screen', { full_width: '' }, ( a, b ) => wide( b.stage ) <= wide( a.stage ) ],
				[ 'the simple grid', { still_on: [ 'desktop' ] }, () => true ],
			] ) {
				const a = await look( frame, 'eone' );
				await set( values, wait || 500 );
				const b = await look( frame, 'eone' );
				check( 'edit mode', `${ name } shows at once`, test( a, b ), say( [ a.pics[ 0 ], b.pics[ 0 ], a.t, b.t ] ) );
			}
			await set( { still_on: [], full_width: 'yes', text_place: '', tilt: px( 0, 'deg' ), gap: px( 24 ), ratio: '0.8', size: px( '', '%' ), show: '', ring: px( 80, '%' ) }, DONE );

			for ( const move of [ 'grid', 'orbit', 'diagonal', 'trio' ] ) {
				await set( { move }, 900 );
				const early = await look( frame, 'eone' );
				await sleep( DONE - 900 );
				s = await look( frame, 'eone' );
				check( 'edit mode', `${ move }: plays once when chosen, then rests with its text`, s.cls.includes( `rf-sg--${ move }` ) && say( early.pics ) !== say( s.pics ) && 1 === s.text && s.on > 0, say( [ early.on, s.on, s.text, s.cls ] ) );
				await ed.screenshot( { path: join( SHOTS, `editor-${ move }.png` ) } );
			}
			await ed.evaluate( () => $e.run( 'document/history/undo' ) );
			await sleep( DONE );
			check( 'edit mode', 'undo brings the last movement back', ( await look( frame, 'eone' ) ).cls.includes( 'rf-sg--diagonal' ) );

			await ed.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'eone' ) } ) );
			await sleep( 900 );
			await ed.locator( '.refraction-control-section_movement' ).click();
			await sleep( 500 );
			await ed.screenshot( { path: join( SHOTS, 'editor-panel.png' ) } );
			await ed.locator( '.refraction-control-play button' ).click();
			await sleep( 1100 );
			const playing = await look( frame, 'eone' );
			await sleep( DONE );
			check( 'edit mode', 'Play plays it', say( playing.pics ) !== say( ( await look( frame, 'eone' ) ).pics ) );

			const fresh = await ed.evaluate( () => {
				const made2 = $e.run( 'document/elements/create', { container: refraction.getContainer( 'ce2' ), model: { elType: 'widget', widgetType: 'refraction-scroll-gallery' } } );
				return made2.id;
			} );
			await sleep( 2000 );
			await frame.evaluate( ( id ) => document.querySelector( `[data-id="${ id }"]` ).scrollIntoView(), fresh );
			await sleep( 500 );
			s = await look( frame, fresh );
			check( 'edit mode', 'a new gallery: seven pictures round one empty container', 7 === s.on && await frame.evaluate( ( id ) => 1 === document.querySelectorAll( `[data-id="${ id }"] .rf-sg__center > .e-con` ).length, fresh ), say( [ s.on, s.cls ] ) );
			await frame.evaluate( ( id ) => document.querySelector( `[data-id="${ id }"]` ).scrollIntoView(), fresh );
			await sleep( 400 );
			await ed.screenshot( { path: join( SHOTS, 'editor-new.png' ) } );
			await ed.evaluate( ( id ) => {
				const g = refraction.getContainer( id );
				$e.run( 'document/repeater/insert', { container: g, name: 'items', model: { image: { url: '/wp-includes/images/w-logo-blue.png' } } } );
			}, fresh );
			await sleep( 1200 );
			check( 'edit mode', 'Add Picture adds one', 8 === ( await look( frame, fresh ) ).n );

			const list = await ed.evaluate( async () => {
				const g = refraction.getContainer( 'eone' );
				const seen = () => [ g.settings.get( 'items' ).length, g.children.map( ( child ) => child.id ).join() ];
				const out = [];
				for ( const [ command, args ] of [ [ 'duplicate', { index: 1 } ], [ 'move', { sourceIndex: 0, targetIndex: 2 } ], [ 'remove', { index: 0 } ], [ 'remove', { index: 1 } ], [ 'insert', { model: { image: { url: '/wp-includes/images/w-logo-blue.png' } } } ] ] ) {
					$e.run( `document/repeater/${ command }`, { container: g, name: 'items', ...args } );
					await new Promise( ( r ) => setTimeout( r, 300 ) );
					out.push( seen() );
				}
				return out;
			} );
			check( 'edit mode', 'copying, moving, removing and adding pictures never touches the container with the text', '8,8,7,6,7' === list.map( ( x ) => x[ 0 ] ).join() && list.every( ( x ) => 'eonec' === x[ 1 ] ), say( list ) );

			await ed.evaluate( () => refraction.changeDeviceMode( 'mobile' ) );
			await sleep( 1800 );
			s = await look( frame, 'eone' );
			check( 'edit mode', 'the phone view: six pictures, nothing sideways', 6 === s.n && ! s.sideways, say( s ) );
			await ed.screenshot( { path: join( SHOTS, 'editor-phone.png' ) } );
			await ed.evaluate( () => $e.run( 'document/save/update', { force: true } ) );
			await sleep( 2500 );
			const p = await open( pg.url );
			await at( p, 'eone', 0.5 );
			check( 'edit mode', 'saved, and the same on the site', ( await look( p, 'eone' ) ).cls.includes( 'rf-sg--diagonal' ) && near( ( await look( p, 'eone' ) ).stage[ 1 ], 0, 1 ) );
			await p.context().close();
			await ed.context().close();
		},
	};

	const only = arg( 'only', '' ).split( ',' ).filter( Boolean );
	for ( const [ name, run ] of Object.entries( parts ) ) {
		if ( ! only.length || only.includes( name ) ) {
			try {
				await run();
			} catch ( e ) {
				check( name, 'ran to its end', false, e.stack );
			}
		}
	}

	check( 'errors', 'no script errors', ! errors.length, errors.join( ' | ' ) );
	const log = logTail( logStart ).split( '\n' ).filter( ( l ) => /scroll-gallery|Scroll_Gallery|Fatal/.test( l ) );
	check( 'errors', 'nothing in the PHP error log', ! log.length, log.slice( 0, 3 ).join( ' | ' ) );
	await browser.close();
	wp( [ 'post', 'delete', ...made, '--force' ], { allowFail: true } );
	server?.kill();
	console.log( failures ? `\n${ failures } check(s) failed` : '\nall scroll gallery checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

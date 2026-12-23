#!/usr/bin/env node
/**
 * Floating (0.178.0), SQLite test site, Chromium: Style > Floating on every widget and container.
 * - the script loads only on pages that use it;
 * - Always: a heading floats up and down; two neighbours float out of step;
 * - While the pointer is on it: still until hovered, floats while hovered, eases back after;
 * - Once clicked or tapped: a click starts it (Breathe: it grows and shrinks), a second click stops it;
 * - While it is active: floats while the item it sits in is marked open / current, stops after;
 * - with Scrolling Effects on the same element, both add up (the float's variables are in its `translate`);
 * - phone (390 px): a tap starts a hover float, a tap elsewhere stops it; nothing wider than the screen;
 * - nothing floats with reduced motion;
 * - Edit Mode: Style > Floating comes after Hover animation; a float chosen in the panel shows at once, None stops it;
 *   the widgets' own entrances (Image Stack, Ring Diagram, Chart, Stat Card) are off until chosen.
 * 0.180.0: every widget has Style > Floating; an Always float holds still under the mouse and floats again after; the
 * main container's Edge (20px each side unless changed, per screen size: site, phone and data-rf-fl-edge only when
 * changed) keeps the float that far inside it; in Edit Mode the Edge shows on main containers only and a change to it
 * applies at once.
 * 0.181.0: the Edge also keeps Absolute widgets inside (site, phone, reduced motion), "Limit On" one side only, and a
 * widget dragged in Edit Mode stops at the Edge (its saved offsets inside too).
 * 0.184.0: "Limit On" starts at None (nothing kept inside) and is set per screen size (All sides on desktop, None on
 * phones keeps a widget inside on desktop only), on the site and in Edit Mode.
 *
 * Usage: node scripts/check-floating-motion.mjs [--site /tmp/rf-fl-site] [--port 8966] [--shots /tmp/floating-motion-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-fl-site' );
const PORT = arg( 'port', '8966' );
const SHOTS = arg( 'shots', '/tmp/floating-motion-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 600 ) }` }` );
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
const logSize = () => ( existsSync( LOG ) ? statSync( LOG ).size : 0 );
const logTail = ( from ) => ( existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( from ) : '' );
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

/** The float as drawn: the element's own variables and its computed translate / rotate / scale. */
const fl = ( locator ) => locator.evaluate( ( n ) => {
	const cs = getComputedStyle( n );
	const v = ( k ) => parseFloat( n.style.getPropertyValue( k ) ) || 0;
	return { on: n.classList.contains( 'rf-fl-on' ), cls: n.classList.contains( 'rf-fl' ), x: v( '--rf-fl-x' ), y: v( '--rf-fl-y' ), r: v( '--rf-fl-r' ), s: parseFloat( n.style.getPropertyValue( '--rf-fl-s' ) ) || 1, translate: cs.translate, scale: cs.scale };
} );
/** Several samples over a time. */
const samples = async ( locator, n = 6, gap = 150 ) => {
	const out = [];
	for ( let i = 0; i < n; i++ ) {
		out.push( await fl( locator ) );
		await sleep( gap );
	}
	return out;
};
const spread = ( list, key ) => Math.max( ...list.map( ( x ) => x[ key ] ) ) - Math.min( ...list.map( ( x ) => x[ key ] ) );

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

	const logStart = logSize();
	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];

	try {
		const box = ( id, settings, elements ) => ( { id, elType: 'container', settings: { flex_align_items: 'center', padding: { unit: 'px', top: '40', right: '30', bottom: '40', left: '30', isLinked: false }, ...settings }, elements } );
		const w = ( id, widgetType, settings ) => ( { id, elType: 'widget', widgetType, settings, elements: [] } );
		const demo = page( 'Floating', [
			box( 'flb0001', { flex_direction: 'row', flex_justify_content: 'center' }, [
				w( 'flalw01', 'heading', { title: 'Always floats', rf_float: 'bob', rf_float_distance: { unit: 'px', size: 12 }, rf_float_duration: { unit: 'px', size: 2 } } ),
				w( 'flalw02', 'heading', { title: 'Its neighbour', rf_float: 'bob', rf_float_distance: { unit: 'px', size: 12 }, rf_float_duration: { unit: 'px', size: 2 } } ),
			] ),
			box( 'flb0002', {}, [ w( 'flhov01', 'button', { text: 'Hover me', rf_float: 'sway', rf_float_when: 'hover', rf_float_distance: { unit: 'px', size: 14 }, rf_float_duration: { unit: 'px', size: 1.5 } } ) ] ),
			box( 'flb0003', {}, [ w( 'flsel01', 'heading', { title: 'Click me', rf_float: 'breathe', rf_float_when: 'selected', rf_float_grow: { unit: 'px', size: 10 }, rf_float_duration: { unit: 'px', size: 1.5 } } ) ] ),
			box( 'flact00', {}, [ w( 'flact01', 'heading', { title: 'Floats while active', rf_float: 'rock', rf_float_when: 'active', rf_float_duration: { unit: 'px', size: 1.5 } } ) ] ),
			box( 'flb0005', { min_height: { unit: 'px', size: 500 } }, [ w( 'flscr01', 'heading', { title: 'Scrolls and floats', rf_float: 'bob', rf_float_duration: { unit: 'px', size: 2 }, rf_scroll_ty: 'yes', rf_scroll_devices: [ 'desktop', 'mobile' ] } ) ] ),
			box( 'flb0006', { min_height: { unit: 'px', size: 900 } }, [ w( 'flplain', 'heading', { title: 'Still' } ) ] ),
		] );
		const plain = page( 'Not floating', [ box( 'flp0001', {}, [ w( 'flp0002', 'heading', { title: 'Plain' } ) ] ) ] );
		const flatTop = { flex_align_items: 'flex-start', min_height: { unit: 'px', size: 300 }, padding: { unit: 'px', top: '10', right: '10', bottom: '10', left: '10', isLinked: true } };
		const bob30 = { rf_float: 'bob', rf_float_distance: { unit: 'px', size: 30 }, rf_float_duration: { unit: 'px', size: 1.5 }, rf_float_own_speed: '', rf_float_tilt: { unit: 'px', size: 0 } };
		const edges = page( 'Floating edges', [
			box( 'fledg00', flatTop, [ w( 'fledg01', 'heading', { title: 'Default edge', ...bob30 } ) ] ),
			box( 'fledg10', { ...flatTop, rf_float_edge_sides: 'all', rf_float_edge: { unit: 'px', top: '0', right: '0', bottom: '0', left: '0', isLinked: true }, rf_float_edge_mobile: { unit: 'px', top: '5', right: '5', bottom: '5', left: '5', isLinked: true } }, [ w( 'fledg11', 'heading', { title: 'Edge 0 (phone 5)', ...bob30 } ) ] ),
			box( 'fledg30', { min_height: { unit: 'px', size: 260 }, rf_float_edge_sides: 'all' }, [
				w( 'flabs01', 'heading', { title: 'Absolute, offset out', _position: 'absolute', _offset_x: { unit: 'px', size: -80 }, _offset_y: { unit: 'px', size: -40 } } ),
				{ id: 'flabsc1', elType: 'container', isInner: true, settings: { content_width: 'full', position: 'absolute', _offset_orientation_h: 'end', _offset_x_end: { unit: 'px', size: -120 }, _offset_y: { unit: 'px', size: 40 }, width: { unit: 'px', size: 200 } }, elements: [ w( 'flabsc2', 'heading', { title: 'Container out' } ) ] },
			] ),
			box( 'fledg40', { min_height: { unit: 'px', size: 260 }, rf_float_edge_sides: 'right' }, [
				w( 'flabs02', 'heading', { title: 'Out on the left', _position: 'absolute', _offset_x: { unit: 'px', size: -80 } } ),
				w( 'flabs03', 'heading', { title: 'Out on the right', _position: 'absolute', _offset_orientation_h: 'end', _offset_x_end: { unit: 'px', size: -80 }, _offset_y: { unit: 'px', size: 120 } } ),
			] ),
			// 0.184.0: All sides on desktop, None on phones.
			box( 'fledg50', { min_height: { unit: 'px', size: 200 }, rf_float_edge_sides: 'all', rf_float_edge_sides_mobile: 'none' }, [
				w( 'flabs05', 'heading', { title: 'Kept on desktop only', _position: 'absolute', _offset_x: { unit: 'px', size: -60 }, _offset_y: { unit: 'px', size: 40 } } ),
			] ),
			box( 'fledg20', {}, [ { id: 'fledgin', elType: 'container', isInner: true, settings: {}, elements: [ w( 'fledg21', 'heading', { title: 'Inside an inner container' } ) ] } ] ),
		] );
		const entrances = page( 'Entrances off', [ box( 'fle0001', {}, [ w( 'fle0002', 'heading', { title: 'Entrances' } ) ] ) ] );

		const ctx = await browser.newContext( { viewport: { width: 1200, height: 900 } } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
		const loaded = async ( url ) => {
			await p.goto( url, { waitUntil: 'load' } );
			return p.evaluate( () => !! document.querySelector( 'script[src*="floating-motion-frontend"]' ) );
		};
		check( 'loading', 'the script loads on a page that uses it, not on one that does not', ( await loaded( demo.url ) ) && ! ( await loaded( plain.url ) ) );
		await p.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 900 );

		// Always.
		const a1 = p.locator( '.refraction-element-flalw01' );
		const a2 = p.locator( '.refraction-element-flalw02' );
		const s1 = await samples( a1 );
		check( 'always', 'a heading set to float always moves up and down (and only up and down)', s1[ 0 ].cls && s1[ 0 ].on && spread( s1, 'y' ) > 6 && spread( s1, 'x' ) < 0.01 && /px/.test( s1[ 0 ].translate ), JSON.stringify( s1.map( ( x ) => [ x.y, x.translate ] ) ) );
		const both = await Promise.all( [ fl( a1 ), fl( a2 ) ] );
		check( 'always', 'two neighbours float out of step', Math.abs( both[ 0 ].y - both[ 1 ].y ) > 1, JSON.stringify( both.map( ( x ) => x.y ) ) );

		// 0.180.0: an Always float holds still under the mouse, and floats again after.
		await a1.hover( { force: true } );
		await sleep( 300 );
		const held = await samples( a1, 4, 150 );
		await p.mouse.move( 5, 5 );
		await sleep( 500 );
		const freed = await samples( a1, 5, 150 );
		check( 'under the mouse', 'an Always float holds still while pointed at, and floats again after', spread( held, 'y' ) < 0.01 && spread( freed, 'y' ) > 4, JSON.stringify( { held: held.map( ( x ) => x.y ), freed: freed.map( ( x ) => x.y ) } ) );

		// Hover.
		const hov = p.locator( '.refraction-element-flhov01' );
		const before = await samples( hov, 3, 120 );
		await hov.hover();
		await sleep( 500 );
		const during = await samples( hov, 6, 120 );
		await p.mouse.move( 5, 5 );
		await sleep( 1100 );
		const after = await fl( hov );
		check( 'hover', 'still until the pointer comes; floats side to side while it stays; eases back to rest after', spread( before, 'x' ) < 0.01 && spread( during, 'x' ) > 6 && during[ 0 ].on && ! after.on && Math.abs( after.x ) < 0.5, JSON.stringify( { before: before.map( ( x ) => x.x ), during: during.map( ( x ) => x.x ), after: after.x } ) );

		// Selected.
		const sel = p.locator( '.refraction-element-flsel01' );
		await sel.click( { force: true } );
		await sleep( 400 );
		const selOn = await samples( sel, 6, 130 );
		await sel.click( { force: true } );
		await sleep( 1100 );
		const selOff = await fl( sel );
		check( 'selected', 'a click starts it (Breathe: it grows and shrinks), a second click stops it', selOn[ 0 ].on && spread( selOn, 's' ) > 0.03 && ! selOff.on && Math.abs( selOff.s - 1 ) < 0.005, JSON.stringify( { on: selOn.map( ( x ) => x.s ), off: selOff.s } ) );

		// Active.
		const act = p.locator( '.refraction-element-flact01' );
		const idle = await fl( act );
		await p.evaluate( () => document.querySelector( '.refraction-element-flact00' ).classList.add( 'is-active' ) );
		await sleep( 500 );
		const actOn = await samples( act, 6, 130 );
		await p.evaluate( () => document.querySelector( '.refraction-element-flact00' ).classList.remove( 'is-active' ) );
		await sleep( 1100 );
		const actOff = await fl( act );
		check( 'active', 'still; rocks while the container it sits in is the active one; stops after', ! idle.on && actOn[ 0 ].on && spread( actOn, 'r' ) > 2 && ! actOff.on && Math.abs( actOff.r ) < 0.1, JSON.stringify( { idle: idle.on, on: actOn.map( ( x ) => x.r ), off: actOff.r } ) );

		// With Scrolling Effects.
		const scr = p.locator( '.refraction-element-flscr01' );
		await scr.evaluate( ( el ) => el.scrollIntoView( { block: 'center' } ) );
		await p.mouse.wheel( 0, 200 );
		await sleep( 900 );
		const inline = await scr.evaluate( ( n ) => n.style.translate );
		const scrS = await samples( scr, 5, 150 );
		check( 'scrolling effects', 'an element that also moves with the scroll keeps floating: both add up in its translate', /var\(--rf-fl-y/.test( inline ) && spread( scrS, 'y' ) > 4, JSON.stringify( { inline, y: scrS.map( ( x ) => x.y ) } ) );

		// 0.180.0: the main container's Edge.
		await p.goto( edges.url, { waitUntil: 'load' } );
		await sleep( 700 );
		const eDef = await samples( p.locator( '.refraction-element-fledg01' ), 12, 130 );
		const eZero = await samples( p.locator( '.refraction-element-fledg11' ), 12, 130 );
		const attrs = await p.evaluate( () => [ 'fledg00', 'fledg10' ].map( ( id ) => document.querySelector( `.refraction-element-${ id }` ).getAttribute( 'data-rf-fl-edge' ) ) );
		check( 'edge', 'Limit On None (the default): nothing keeps the float inside, it floats its 30px up past the 10px padding', Math.min( ...eDef.map( ( x ) => x.y ) ) < -20, JSON.stringify( eDef.map( ( x ) => x.y ) ) );
		check( 'edge', 'Edge 0: it floats up to the container\'s edge (10px), no further', Math.min( ...eZero.map( ( x ) => x.y ) ) < -7 && Math.min( ...eZero.map( ( x ) => x.y ) ) > -10.5, JSON.stringify( eZero.map( ( x ) => x.y ) ) );
		check( 'edge', 'a container with Limit On None writes nothing on the page; a limited one its Edge and Limit On (data-rf-fl-edge)', null === attrs[ 0 ] && /"":\[0,0,0,0\]/.test( attrs[ 1 ] || '' ) && /_mobile/.test( attrs[ 1 ] || '' ) && /"sides":\{"":"all"\}/.test( attrs[ 1 ] || '' ), JSON.stringify( attrs ) );
		// 0.181.0: Absolute widgets.
		const absBoxes = ( pg ) => pg.evaluate( () => {
			const r = ( id ) => document.querySelector( `.refraction-element-${ id }` ).getBoundingClientRect();
			return { b3: r( 'fledg30' ), a1: r( 'flabs01' ), c1: r( 'flabsc1' ), b4: r( 'fledg40' ), a2: r( 'flabs02' ), a3: r( 'flabs03' ), b5: r( 'fledg50' ), a5: r( 'flabs05' ) };
		} );
		const insideAll = ( b ) => b.a1.left >= b.b3.left + 19 && b.a1.top >= b.b3.top + 19;
		const sideOnly = ( b ) => b.a2.left < b.b4.left - 40 && b.a3.right <= b.b4.right - 19;
		let ab = await absBoxes( p );
		check( 'absolute', 'an Absolute widget offset outside its main container is shown 20px inside it (left and top)', insideAll( ab ), JSON.stringify( ab ) );
		check( 'absolute', 'a container set to Absolute, offset out on the right, is shown 20px inside too', ab.c1.right <= ab.b3.right - 19 && ab.c1.right > ab.b3.right - 30, JSON.stringify( ab ) );
		check( 'absolute', 'Limit On: Right only: the one out on the right comes back inside, the one out on the left stays out', sideOnly( ab ), JSON.stringify( ab ) );
		check( 'absolute', 'Limit On per screen size: All sides on desktop keeps the widget 20px inside', ab.a5.left >= ab.b5.left + 19, JSON.stringify( [ ab.a5.left, ab.b5.left ] ) );
		await p.screenshot( { path: join( SHOTS, 'edges.png' ), fullPage: true } );
		await p.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 600 );

		check( 'plain', 'an element without a float does not move', ! ( await fl( p.locator( '.refraction-element-flplain' ) ) ).cls );
		await p.evaluate( () => window.scrollTo( 0, 0 ) );
		await sleep( 300 );
		await p.screenshot( { path: join( SHOTS, 'desktop.png' ) } );
		await ctx.close();

		// Phone.
		const touch = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } );
		const t = await touch.newPage();
		t.on( 'pageerror', ( e ) => errors.push( 'phone: ' + e.message ) );
		await t.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 800 );
		const th = t.locator( '.refraction-element-flhov01' );
		await th.evaluate( ( el ) => el.scrollIntoView( { block: 'center' } ) );
		await th.locator( '.refraction-button' ).tap();
		await sleep( 500 );
		const tapOn = await samples( th, 5, 120 );
		await t.locator( '.refraction-element-flplain' ).tap();
		await sleep( 1100 );
		const tapOff = await fl( th );
		check( 'phone', 'a tap starts a hover float, a tap elsewhere stops it', tapOn[ 0 ].on && spread( tapOn, 'x' ) > 6 && ! tapOff.on, JSON.stringify( { on: tapOn.map( ( x ) => x.x ), off: tapOff } ) );
		await t.goto( edges.url, { waitUntil: 'load' } );
		await sleep( 700 );
		const ePhone = await samples( t.locator( '.refraction-element-fledg11' ), 12, 130 );
		ab = await absBoxes( t );
		check( 'phone', 'Absolute widgets are kept inside on a phone too', insideAll( ab ) && ab.a3.right <= ab.b4.right - 19, JSON.stringify( ab ) );
		check( 'phone', 'Limit On None for phones: the widget kept inside on desktop is out past the left edge on a phone', ab.a5.left < ab.b5.left - 40, JSON.stringify( [ ab.a5.left, ab.b5.left ] ) );
		check( 'phone', 'the phone\'s own Edge (5px) applies: it floats up 5px, no further', Math.min( ...ePhone.map( ( x ) => x.y ) ) < -3 && Math.min( ...ePhone.map( ( x ) => x.y ) ) > -5.5, JSON.stringify( ePhone.map( ( x ) => x.y ) ) );
		const overflow = await t.evaluate( () => document.documentElement.scrollWidth - window.innerWidth );
		check( 'phone', 'nothing is wider than the screen', overflow <= 0, overflow );
		await t.evaluate( () => window.scrollTo( 0, 0 ) );
		await sleep( 300 );
		await t.screenshot( { path: join( SHOTS, 'phone.png' ) } );
		await touch.close();

		// Reduced motion.
		const calm = await browser.newContext( { viewport: { width: 1200, height: 900 }, reducedMotion: 'reduce' } );
		const q = await calm.newPage();
		await q.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 700 );
		const still = await samples( q.locator( '.refraction-element-flalw01' ), 3, 150 );
		check( 'reduced motion', 'nothing floats for visitors who ask for less motion', ! still[ 0 ].cls && 0 === spread( still, 'y' ), JSON.stringify( still ) );
		await q.goto( edges.url, { waitUntil: 'load' } );
		await sleep( 600 );
		ab = await absBoxes( q );
		check( 'reduced motion', 'Absolute widgets are still kept inside', insideAll( ab ), JSON.stringify( ab ) );
		await calm.close();

		// ---------------------------------------------------------------- Edit Mode
		const ed = await ( await browser.newContext( { viewport: { width: 1500, height: 1000 } } ) ).newPage();
		ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'editor: ' + e.message ) );
		await ed.goto( `${ BASE }/wp-login.php` );
		await ed.fill( '#user_login', 'admin' );
		await ed.fill( '#user_pass', 'admin' );
		await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ demo.id }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
		await sleep( 3000 );
		const pv = ed.frameLocator( '#refraction-preview-iframe' );
		const pvFrame0 = () => ed.frame( { name: 'refraction-preview-iframe' } ) || ed.frames().find( ( fr ) => fr.url().includes( 'refraction-preview' ) );

		const edAlways = await samples( pv.locator( '.refraction-element-flalw01' ), 5, 150 );
		check( 'edit mode', 'a saved float plays in the preview', spread( edAlways, 'y' ) > 6, JSON.stringify( edAlways.map( ( x ) => x.y ) ) );

		// The panel: Style > Floating, after Hover animation.
		await ed.evaluate( () => {
			const c = refraction.getContainer( 'flplain' );
			$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
		} );
		await sleep( 1200 );
		await ed.locator( '.refraction-tab-control-style a, .refraction-tab-control-style' ).first().click();
		await sleep( 800 );
		const sections = await ed.evaluate( () => [ ...document.querySelectorAll( '#refraction-controls .refraction-control-type-section' ) ].map( ( s ) => s.textContent.trim().split( '\n' )[ 0 ].trim() ) ); // The first line: the panel adds what is set under it.
		const hi = sections.indexOf( 'Hover animation' );
		check( 'panel', 'Style tab: a Floating section right after Hover animation', hi > -1 && 'Floating' === sections[ hi + 1 ], sections.join( ' | ' ) );
		await ed.locator( '.refraction-control-section_rf_float' ).click();
		await sleep( 600 );
		await ed.screenshot( { path: join( SHOTS, 'editor-panel.png' ) } );

		// Chosen in the panel: shows at once; None stops it.
		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'flplain' ), settings: { rf_float: 'orbit', rf_float_distance: { unit: 'px', size: 14 }, rf_float_duration: { unit: 'px', size: 2 } } } ) );
		await sleep( 700 );
		// Off screen a float pauses (by design): bring it into view first.
		await pv.locator( '.refraction-element-flplain' ).evaluate( ( el ) => el.scrollIntoView( { block: 'center' } ) );
		await sleep( 500 );
		const chosen = await samples( pv.locator( '.refraction-element-flplain' ), 6, 140 );
		check( 'edit mode', 'a float chosen in the panel shows in the preview at once', chosen[ 0 ].cls && spread( chosen, 'x' ) > 6 && spread( chosen, 'y' ) > 6, JSON.stringify( chosen.map( ( x ) => [ x.x, x.y ] ) ) );
		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'flplain' ), settings: { rf_float_when: 'hover' } } ) );
		await sleep( 1200 );
		const hoverOnly = await samples( pv.locator( '.refraction-element-flplain' ), 3, 150 );
		check( 'edit mode', 'changing "Floats" to the pointer stops it until hovered', spread( hoverOnly, 'x' ) < 0.5 && ! hoverOnly[ 0 ].on, JSON.stringify( hoverOnly ) );
		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'flplain' ), settings: { rf_float: '' } } ) );
		await sleep( 700 );
		check( 'edit mode', 'None stops it', ! ( await fl( pv.locator( '.refraction-element-flplain' ) ) ).cls );
		// A settings change reaches the Undo history 800 ms after it is made.
		await sleep( 1200 );
		await ed.evaluate( () => $e.run( 'document/history/undo' ) );
		await sleep( 900 );
		check( 'edit mode', 'Undo brings the float back', ( await fl( pv.locator( '.refraction-element-flplain' ) ) ).cls );

		// 0.180.0: the Edge in the panel, on main containers only, and applied at once.
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ edges.id }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0 && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
		await sleep( 2500 );
		const edgeShown = async ( id ) => {
			await ed.evaluate( ( cid ) => {
				const c = refraction.getContainer( cid );
				$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
			}, id );
			await sleep( 1000 );
			await ed.locator( '.refraction-tab-control-style a, .refraction-tab-control-style' ).first().click();
			await sleep( 600 );
			await ed.locator( '.refraction-control-section_rf_float' ).click();
			await sleep( 600 );
			return ed.evaluate( () => {
				const c = document.querySelector( '.refraction-control-rf_float_edge_sides' );
				return !! c && null !== c.offsetParent;
			} );
		};
		const onMain = await edgeShown( 'fledg00' );
		await ed.locator( '.refraction-control-rf_float_edge_sides' ).first().scrollIntoViewIfNeeded();
		await sleep( 300 );
		await ed.screenshot( { path: join( SHOTS, 'editor-edge.png' ) } );
		const onInner = await edgeShown( 'fledgin' );
		check( 'edit mode', 'the Edge shows in a main container\'s Floating section, not in an inner container\'s', onMain && ! onInner, JSON.stringify( { onMain, onInner } ) );
		const edBefore = await samples( pv.locator( '.refraction-element-fledg01' ), 12, 130 );
		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'fledg00' ), settings: { rf_float_edge_sides: 'all' } } ) );
		await sleep( 500 );
		const edAll = await samples( pv.locator( '.refraction-element-fledg01' ), 12, 130 );
		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'fledg00' ), settings: { rf_float_edge: { unit: 'px', top: '0', right: '0', bottom: '0', left: '0', isLinked: true } } } ) );
		await sleep( 500 );
		const edAfter = await samples( pv.locator( '.refraction-element-fledg01' ), 12, 130 );
		check( 'edit mode', 'Limit On None in the preview lets it float out; All sides keeps it 20px inside at once; a new Edge (0) applies at once', Math.min( ...edBefore.map( ( x ) => x.y ) ) < -20 && Math.min( ...edAll.map( ( x ) => x.y ) ) > -0.5 && Math.min( ...edAfter.map( ( x ) => x.y ) ) < -7 && Math.min( ...edAfter.map( ( x ) => x.y ) ) > -10.5, JSON.stringify( { before: edBefore.map( ( x ) => x.y ), all: edAll.map( ( x ) => x.y ), after: edAfter.map( ( x ) => x.y ) } ) );
		const sidesCtl = await ed.evaluate( () => {
			const c = refraction.getContainer( 'fledg00' ).controls || {};
			return { devices: [ 'rf_float_edge_sides', 'rf_float_edge_sides_tablet', 'rf_float_edge_sides_mobile' ].filter( ( k ) => c[ k ] ).length, options: Object.keys( c.rf_float_edge_sides?.options || {} ).join(), def: c.rf_float_edge_sides?.default };
		} );
		check( 'edit mode', 'Limit On has a setting for each screen size, None first and the default', 3 === sidesCtl.devices && /^none,all,/.test( sidesCtl.options ) && 'none' === sidesCtl.def, JSON.stringify( sidesCtl ) );
		await ed.evaluate( () => $e.run( 'panel/change-device-mode', { device: 'mobile' } ) );
		await sleep( 2000 );
		const phoneBoxes = async () => pvFrame0().evaluate( () => {
			const r = ( id ) => document.querySelector( `.refraction-element-${ id }` ).getBoundingClientRect();
			return { b5: r( 'fledg50' ).left, a5: r( 'flabs05' ).left };
		} );
		const pb1 = await phoneBoxes();
		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'fledg50' ), settings: { rf_float_edge_sides_mobile: 'left' } } ) );
		await sleep( 1200 );
		const pb2 = await phoneBoxes();
		check( 'edit mode', 'phone view: Limit On None for phones shows the widget out; changing the phone\'s Limit On to Left only brings it inside at once', pb1.a5 < pb1.b5 - 40 && pb2.a5 >= pb2.b5 + 19, JSON.stringify( { pb1, pb2 } ) );
		await ed.screenshot( { path: join( SHOTS, 'editor-limit-phone.png' ) } );
		await ed.evaluate( () => $e.run( 'panel/change-device-mode', { device: 'desktop' } ) );
		await sleep( 1500 );

		// 0.181.0: dragging an Absolute widget stops at the Edge, and its saved offsets are inside. It starts in view
		// (the panel lies over the preview's left side) and is dragged up and out past the top right corner.
		await ed.evaluate( () => {
			const c = refraction.getContainer( 'flabs01' );
			$e.run( 'document/elements/settings', { container: c, settings: { _offset_x: { unit: 'px', size: 600 }, _offset_y: { unit: 'px', size: 60 } } } );
			$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
		} );
		await sleep( 1000 );
		const pvFrame = ed.frame( { name: 'refraction-preview-iframe' } ) || ed.frames().find( ( fr ) => fr.url().includes( 'refraction-preview' ) );
		await pvFrame.evaluate( () => document.querySelector( '.refraction-element-fledg30' ).scrollIntoView( { block: 'center' } ) );
		await sleep( 600 );
		const target = await pv.locator( '.refraction-element-flabs01' ).boundingBox();
		const startLeft = await pvFrame.evaluate( () => document.querySelector( '.refraction-element-flabs01' ).getBoundingClientRect().left );
		await ed.mouse.move( target.x + 40, target.y + 12 );
		await ed.mouse.down();
		for ( let i = 1; i <= 20; i++ ) {
			await ed.mouse.move( target.x + 40 + ( i * 40 ), target.y + 12 - ( i * 8 ) );
			await sleep( 30 );
		}
		await ed.mouse.up();
		await sleep( 1500 );
		const dropped = await pvFrame.evaluate( ( from ) => {
			const host = document.querySelector( '.refraction-element-fledg30' ).getBoundingClientRect();
			const el = document.querySelector( '.refraction-element-flabs01' ).getBoundingClientRect();
			return { dt: Math.round( el.top - host.top ), dr: Math.round( host.right - el.right ), moved: el.left > from + 40 };
		}, startLeft );
		const saved = await ed.evaluate( () => {
			const st = refraction.getContainer( 'flabs01' ).settings;
			return { x: st.get( '_offset_x' ).size, y: st.get( '_offset_y' ).size };
		} );
		check( 'edit mode', 'an Absolute widget dragged out past the top right stops 20px inside, and the offsets saved are inside', dropped.moved && dropped.dt >= 19 && dropped.dt <= 22 && dropped.dr >= 19 && dropped.dr <= 22 && saved.y >= 0 && saved.x > 600, JSON.stringify( { dropped, saved } ) );
		await ed.screenshot( { path: join( SHOTS, 'editor-drag.png' ) } );

		// Every widget has Style > Floating.
		const all = JSON.parse( wp( [ 'eval', '$w = \\Refraction\\Plugin::$instance->widgets_manager->get_widget_types(); $miss = []; foreach ( $w as $n => $o ) { if ( 0 !== strpos( $n, "common" ) && ! isset( $o->get_controls()["rf_float"], $o->get_controls()["rf_float_pause_hover"] ) ) { $miss[] = $n; } } echo wp_json_encode( [ "n" => count( $w ), "miss" => $miss ] );' ] ) );
		check( 'all widgets', 'every widget has Style > Floating with the full set', all.n > 100 && ! all.miss.length, JSON.stringify( all ) );

		// Entrances are off until chosen.
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ entrances.id }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 120000 } );
		const defaults = await ed.evaluate( async () => {
			const want = [ 'refraction-image-stack', 'refraction-ring-diagram', 'refraction-dash-chart', 'refraction-dash-stat' ];
			const types = Object.keys( refraction.widgetsCache ).filter( ( k ) => /image-stack|ring-diagram|chart|stat/.test( k ) );
			for ( let i = 0; i < 60 && types.some( ( k ) => ! Object.keys( refraction.widgetsCache[ k ].controls || {} ).length ); i++ ) {
				await new Promise( ( r ) => setTimeout( r, 250 ) );
			}
			const out = {};
			types.forEach( ( k ) => {
				const c = refraction.widgetsCache[ k ].controls || {};
				[ 'intro', 'animate', 'count_up' ].forEach( ( n ) => {
					if ( c[ n ] ) {
						out[ k + '.' + n ] = c[ n ].default;
					}
				} );
			} );
			return { out, want };
		} );
		const vals = Object.values( defaults.out );
		check( 'entrances', 'Image Stack and Ring Diagram (and Chart and Stat Card, where the page offers them) start with their entrance off', defaults.out[ 'refraction-image-stack.intro' ] && defaults.out[ 'refraction-ring-diagram.intro' ] && vals.every( ( v ) => 'none' === v || '' === v ), JSON.stringify( defaults.out ) );

		check( 'site', 'no JavaScript errors', ! errors.length, errors.slice( 0, 4 ).join( ' | ' ) );
		const php = logTail( logStart ).split( '\n' ).filter( ( l ) => /PHP (Fatal|Warning|Parse|Deprecated)/.test( l ) );
		check( 'site', 'no PHP errors', ! php.length, php.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( err ) => {
	console.error( err );
	process.exit( 1 );
} );

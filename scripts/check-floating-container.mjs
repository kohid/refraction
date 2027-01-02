#!/usr/bin/env node
/**
 * Floating Container (0.175.0, SQLite test site, Chromium). On the site:
 * - desktop: the items sit where their Advanced > Position offsets put them (in % of the canvas), the canvas is its
 *   height, an item can sit past the canvas's edge (shown, or cut off with Past The Edges);
 * - the floating: each item moves (animejs writes --rf-fc-x/y/r), out of step with the others; Side to side moves
 *   across only; None and reduced motion keep them still;
 * - hover: nothing moves until Style > Hover asks (0.183.0); then the item lifts and grows; it holds still under the
 *   mouse and comes to the front; the others fade when asked;
 * - an item with no Width or Min Height (as new items start, 0.183.0) is the size of what it holds;
 * - tablet: still free; phone (390 px): one under another, the canvas's full width, in order, still floating, nothing
 *   wider than the screen.
 * In Edit Mode: a new widget starts with three placed containers (Floating #1 to #3) floating in the preview; each
 * has a grip; dragging it writes the item's offsets for the screen size shown (desktop, then tablet) and the item
 * stays there; the grip's arrow keys nudge it; Add Item gives a fourth placed like them; a Motion change shows at
 * once; on the phone view the items stack and the grips hide.
 *
 * Usage: node scripts/check-floating-container.mjs [--site /tmp/rf-dc-site] [--port 8964] [--shots /tmp/fc-shots]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-dc-site' );
const PORT = arg( 'port', '8964' );
const SHOTS = arg( 'shots', '/tmp/fc-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 600 ) }` }` );
};
const wp = ( args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8' } );

let uid = 0;
const id = () => 'fc' + ( ++uid ).toString( 16 ).padStart( 5, '0' );
const PLACES = [ [ 4, 8, 34 ], [ 60, 4, 34 ], [ 30, 56, 36 ] ];
const item = ( n, extra = {} ) => {
	const [ x, y, w ] = PLACES[ ( n - 1 ) % 3 ];
	return { id: id(), elType: 'container', isInner: true, settings: {
		_title: `Floating #${ n }`, content_width: 'full', width: { unit: '%', size: w }, min_height: { unit: 'px', size: 140 },
		padding: { unit: 'px', top: '24', right: '24', bottom: '24', left: '24', isLinked: true },
		background_background: 'classic', background_color: '#FFFFFF', border_radius: { unit: 'px', top: '18', right: '18', bottom: '18', left: '18', isLinked: true },
		box_shadow_box_shadow_type: 'yes', box_shadow_box_shadow: { horizontal: 0, vertical: 20, blur: 44, spread: -14, color: 'rgba(15,23,42,0.22)' },
		position: 'absolute', _offset_x: { unit: '%', size: x }, _offset_y: { unit: '%', size: y }, ...extra,
	}, elements: [ { id: id(), elType: 'widget', widgetType: 'heading', settings: { title: `Card ${ n }`, header_size: 'h3' }, elements: [] } ] };
};
const canvas = ( settings, items = [ 1, 2, 3 ].map( ( n ) => item( n ) ) ) => [ { id: id(), elType: 'container', settings: { content_width: 'boxed', background_background: 'classic', background_color: '#EEF1F6', padding: { unit: 'px', top: '60', right: '20', bottom: '60', left: '20', isLinked: false } }, elements: [ {
	id: id(), elType: 'widget', widgetType: 'refraction-floating-container',
	settings: { items: items.map( ( _, i ) => ( { _id: id(), item_title: `Floating #${ i + 1 }` } ) ), ...settings },
	elements: items,
} ] } ];

function page( title, elements ) {
	const pid = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] ).trim();
	wp( [ 'post', 'meta', 'update', pid, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', pid, '--page_template=refraction_canvas' ] );
	return { id: pid, url: wp( [ 'post', 'list', '--post_type=page', `--post__in=${ pid }`, '--field=url' ] ).trim() };
}

/** The canvas and its items: layout boxes (no float), the float values, the page's width. */
const state = ( p ) => p.evaluate( () => {
	const c = document.querySelector( '.rf-fc' );
	const cr = c.getBoundingClientRect();
	const items = [ ...c.children ].filter( ( el ) => el.classList.contains( 'e-con' ) );
	return {
		canvas: { w: Math.round( c.offsetWidth ), h: Math.round( c.offsetHeight ), overflow: getComputedStyle( c ).overflow },
		items: items.map( ( el ) => {
			const cs = getComputedStyle( el );
			const r = el.getBoundingClientRect();
			return {
				pos: cs.position, left: el.offsetLeft, top: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight,
				x: el.style.getPropertyValue( '--rf-fc-x' ), y: el.style.getPropertyValue( '--rf-fc-y' ), r: el.style.getPropertyValue( '--rf-fc-r' ),
				translate: cs.translate, scale: cs.scale, opacity: cs.opacity, z: cs.zIndex,
				vLeft: Math.round( r.left - cr.left ), vTop: Math.round( r.top - cr.top ),
			};
		} ),
		pageW: document.documentElement.scrollWidth,
		winW: window.innerWidth,
	};
} );

async function main() {
	if ( ! existsSync( join( WPDIR, 'wp-config.php' ) ) ) {
		throw new Error( `no WordPress at ${ WPDIR }; run scripts/setup-menu-test-site.sh` );
	}
	mkdirSync( SHOTS, { recursive: true } );

	const base = page( 'Floating container', canvas( {} ) );
	const outside = page( 'Floating container outside', canvas( {}, [ item( 1, { _offset_x: { unit: '%', size: -12 } } ), item( 2 ), item( 3 ) ] ) );
	const clipped = page( 'Floating container clipped', canvas( { overflow: 'clip' }, [ item( 1, { _offset_x: { unit: '%', size: -12 } } ), item( 2 ), item( 3 ) ] ) );
	const sway = page( 'Floating container sway', canvas( { float: 'sway', float_tilt: { unit: 'px', size: 0 } } ) );
	const still = page( 'Floating container still', canvas( { float: '' } ) );
	const dim = page( 'Floating container dim', canvas( { hover_dim: { unit: 'px', size: 40 }, float_pause_hover: 'yes', hover_lift: { unit: 'px', size: 8 }, hover_grow: { unit: 'px', size: 103 } } ) );
	// 0.228.3: 6 meant as "6% bigger". As a size it is 6%: the item shrank away from the mouse and came back, for ever.
	const tiny = page( 'Floating container tiny grow', canvas( { float: '', hover_lift: { unit: 'px', size: 16 }, hover_grow: { unit: 'px', size: 6 } } ) );
	// As a new item starts (0.183.0): no Width, no Min Height.
	const unsized = ( n ) => {
		const it = item( n );
		delete it.settings.width;
		delete it.settings.min_height;
		return it;
	};
	const bare = page( 'Floating container sized by content', canvas( {}, [ unsized( 1 ), unsized( 2 ), unsized( 3 ) ] ) );

	const browser = await chromium.launch( existsSync( '/opt/pw-browsers/chromium' ) ? { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } : {} );
	const errors = [];

	try {
		const at = async ( url, width, opts = {} ) => {
			const ctx = await browser.newContext( { viewport: { width, height: 900 }, ...opts } );
			const pg = await ctx.newPage();
			pg.on( 'pageerror', ( e ) => errors.push( e.message ) );
			await pg.goto( url, { waitUntil: 'load' } );
			await pg.waitForTimeout( 500 );
			return { pg, ctx };
		};

		// ------------------------------------------------------------ desktop
		let { pg, ctx } = await at( base.url, 1280 );
		let s = await state( pg );
		const near = ( a, b, d = 3 ) => Math.abs( a - b ) <= d;
		check( 'desktop', 'three items, placed absolutely in a 520px canvas', 3 === s.items.length && s.items.every( ( i ) => 'absolute' === i.pos ) && 520 === s.canvas.h, JSON.stringify( s.canvas ) );
		check( 'desktop', 'each where its offsets put it (% of the canvas)', s.items.every( ( it, i ) => near( it.left, s.canvas.w * PLACES[ i ][ 0 ] / 100 ) && near( it.top, s.canvas.h * PLACES[ i ][ 1 ] / 100 ) && near( it.w, s.canvas.w * PLACES[ i ][ 2 ] / 100 ) ), JSON.stringify( s.items.map( ( i ) => [ i.left, i.top, i.w ] ) ) );
		await pg.locator( '.rf-fc' ).screenshot( { path: join( SHOTS, 'desktop.png' ) } );
		await pg.waitForTimeout( 700 );
		const s2 = await state( pg );
		check( 'float', 'the items float (their offsets change over time)', s.items.every( ( it, i ) => it.y && it.y !== s2.items[ i ].y ), JSON.stringify( [ s.items.map( ( i ) => i.y ), s2.items.map( ( i ) => i.y ) ] ) );
		check( 'float', 'out of step: not all at the same point', new Set( s2.items.map( ( i ) => i.y ) ).size > 1, JSON.stringify( s2.items.map( ( i ) => i.y ) ) );
		check( 'float', 'they rock a little (Rock 1.5deg)', s2.items.some( ( i ) => '0.000deg' !== i.r && Math.abs( parseFloat( i.r ) ) <= 1.5 ), JSON.stringify( s2.items.map( ( i ) => i.r ) ) );

		// Hover the first item: lifted, grown, still, in front.
		const box = await pg.locator( '.rf-fc > .e-con' ).first().boundingBox();
		await pg.mouse.move( box.x + ( box.width / 2 ), box.y + ( box.height / 2 ) );
		await pg.waitForTimeout( 600 );
		const h1 = await state( pg );
		await pg.waitForTimeout( 500 );
		const h2 = await state( pg );
		const lift = parseFloat( h1.items[ 0 ].translate.split( ' ' )[ 1 ] ) - parseFloat( h1.items[ 0 ].y );
		check( 'hover', 'with no Hover settings the item under the mouse neither lifts nor grows (set it in Style > Hover or the item\'s Advanced)', near( lift, 0, 0.6 ) && '1' === h1.items[ 0 ].scale.split( ' ' )[ 0 ], JSON.stringify( h1.items[ 0 ] ) );
		check( 'hover', 'and holds still while pointed at, in front of the others', h1.items[ 0 ].y === h2.items[ 0 ].y && '20' === h1.items[ 0 ].z && h1.items[ 1 ].y !== h2.items[ 1 ].y, JSON.stringify( [ h1.items[ 0 ], h2.items[ 0 ].y ] ) );
		check( 'hover', 'the others stay as they are (fade 100%)', '1' === h1.items[ 1 ].opacity, h1.items[ 1 ].opacity );
		await pg.locator( '.rf-fc' ).screenshot( { path: join( SHOTS, 'hover.png' ) } );
		await pg.mouse.move( 5, 5 );
		await pg.waitForTimeout( 700 );
		const h3 = await state( pg );
		check( 'hover', 'let go, it floats again', h3.items[ 0 ].y !== h2.items[ 0 ].y && '1' === h3.items[ 0 ].scale.split( ' ' )[ 0 ], JSON.stringify( h3.items[ 0 ] ) );
		await ctx.close();

		// ------------------------------------------------------------ tablet, phone
		( { pg, ctx } = await at( base.url, 900 ) );
		s = await state( pg );
		check( 'tablet', 'still free (absolute) in a 460px canvas', s.items.every( ( i ) => 'absolute' === i.pos ) && 460 === s.canvas.h, JSON.stringify( s.canvas ) );
		await ctx.close();

		( { pg, ctx } = await at( base.url, 390, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } ) );
		s = await state( pg );
		const tops = s.items.map( ( i ) => i.top );
		check( 'phone', 'one under another, in order, the canvas\'s full width', s.items.every( ( i ) => 'static' === i.pos && i.w === s.canvas.w ) && tops[ 0 ] < tops[ 1 ] && tops[ 1 ] < tops[ 2 ] && tops[ 1 ] - tops[ 0 ] >= 140 + 32, JSON.stringify( s.items.map( ( i ) => [ i.pos, i.top, i.w ] ) ) );
		check( 'phone', 'nothing wider than the screen', s.pageW <= s.winW, `${ s.pageW } > ${ s.winW }` );
		await pg.waitForTimeout( 600 );
		const p2 = await state( pg );
		check( 'phone', 'and they keep floating', p2.items[ 0 ].y && p2.items[ 0 ].y !== s.items[ 0 ].y, JSON.stringify( [ s.items[ 0 ].y, p2.items[ 0 ].y ] ) );
		await pg.locator( '.rf-fc' ).tap( { position: { x: 100, y: 40 } } );
		await pg.waitForTimeout( 500 );
		const p3 = await state( pg );
		check( 'phone', 'a tap leaves no hover lift behind', '1' === p3.items[ 0 ].scale.split( ' ' )[ 0 ], p3.items[ 0 ].scale );
		await pg.screenshot( { path: join( SHOTS, 'phone.png' ), fullPage: true } );
		await ctx.close();

		// ------------------------------------------------------------ past the edges, motions, reduced motion
		( { pg, ctx } = await at( outside.url, 1280 ) );
		s = await state( pg );
		check( 'outside', 'an item placed at -12% sits past the canvas\'s left edge, shown whole', s.items[ 0 ].left < 0 && near( s.items[ 0 ].left, -0.12 * s.canvas.w ) && 'visible' === s.canvas.overflow, JSON.stringify( [ s.items[ 0 ].left, s.canvas ] ) );
		await pg.locator( '.rf-fc' ).screenshot( { path: join( SHOTS, 'outside.png' ) } );
		await ctx.close();
		( { pg, ctx } = await at( clipped.url, 1280 ) );
		s = await state( pg );
		check( 'outside', 'Past The Edges: cut it off at the canvas edge', 'clip' === s.canvas.overflow, s.canvas.overflow );
		await ctx.close();

		( { pg, ctx } = await at( sway.url, 1280 ) );
		await pg.waitForTimeout( 400 );
		s = await state( pg );
		check( 'motion', 'Side to side moves across only, with no rock', s.items.every( ( i ) => '0.00px' === i.y && i.x && '0.00px' !== i.x && '0.000deg' === i.r.replace( '-', '' ) ), JSON.stringify( s.items.map( ( i ) => [ i.x, i.y, i.r ] ) ) );
		await ctx.close();

		( { pg, ctx } = await at( still.url, 1280 ) );
		s = await state( pg );
		check( 'motion', 'Motion None: the items stay still', s.items.every( ( i ) => ! i.y && ! i.x ), JSON.stringify( s.items.map( ( i ) => [ i.x, i.y ] ) ) );
		await ctx.close();

		( { pg, ctx } = await at( base.url, 1280, { reducedMotion: 'reduce' } ) );
		await pg.waitForTimeout( 400 );
		s = await state( pg );
		check( 'motion', 'visitors who ask for less motion see the items still', s.items.every( ( i ) => ! i.y && ! i.x ), JSON.stringify( s.items.map( ( i ) => [ i.x, i.y ] ) ) );
		await ctx.close();

		( { pg, ctx } = await at( dim.url, 1280 ) );
		const dbox = await pg.locator( '.rf-fc > .e-con' ).nth( 1 ).boundingBox();
		await pg.mouse.move( dbox.x + 30, dbox.y + 30 );
		await pg.waitForTimeout( 700 );
		s = await state( pg );
		check( 'hover', 'The Others Fade To 40%: the other items fade', near( parseFloat( s.items[ 0 ].opacity ), 0.4, 0.02 ) && '1' === s.items[ 1 ].opacity, JSON.stringify( s.items.map( ( i ) => i.opacity ) ) );
		const dlift = parseFloat( s.items[ 1 ].translate.split( ' ' )[ 1 ] ) - parseFloat( s.items[ 1 ].y || '0' );
		check( 'hover', 'Lift 8px and Grow 103% set: the item under the mouse lifts 8px and grows to 103%', near( dlift, -8, 0.6 ) && near( parseFloat( s.items[ 1 ].scale ), 1.03, 0.005 ), JSON.stringify( s.items[ 1 ] ) );
		await ctx.close();

		( { pg, ctx } = await at( tiny.url, 1280 ) );
		const edge = await pg.locator( '.rf-fc > .e-con' ).nth( 1 ).boundingBox();
		const flicker = async ( x, y ) => {
			await pg.mouse.move( 2, 2 );
			await pg.waitForTimeout( 500 );
			await pg.evaluate( () => {
				window.rfIn = 0;
				window.rfMin = 1;
				document.querySelectorAll( '.rf-fc > .e-con' )[ 1 ].onpointerenter = () => window.rfIn++;
			} );
			await pg.mouse.move( x, y );
			for ( let i = 0; i < 20; i++ ) {
				await pg.waitForTimeout( 60 );
				// A hand is never quite still.
				await pg.mouse.move( x + ( i % 2 ), y );
				await pg.evaluate( () => ( window.rfMin = Math.min( window.rfMin, parseFloat( getComputedStyle( document.querySelectorAll( '.rf-fc > .e-con' )[ 1 ] ).scale ) ) ) );
			}
			return pg.evaluate( () => [ window.rfIn, window.rfMin ] );
		};
		const inside = await flicker( edge.x + 20, edge.y + 20 );
		check( 'hover', 'a Grow far under 100% shrinks the item to 90% at most, and it does not come and go under the mouse', 1 === inside[ 0 ] && inside[ 1 ] >= 0.9, JSON.stringify( inside ) );
		const low = await flicker( edge.x + ( edge.width / 2 ), edge.y + edge.height - 3 );
		check( 'hover', 'pointed at on its lower edge, a lifted item does not come and go either', 1 === low[ 0 ], JSON.stringify( low ) );
		await ctx.close();

		( { pg, ctx } = await at( bare.url, 1280 ) );
		s = await state( pg );
		check( 'size', 'items with no Width or Min Height are the size of what they hold (narrower than a third, shorter than 140px)', s.items.every( ( i ) => i.w > 60 && i.w < s.canvas.w * 0.3 && i.h < 140 && i.h > 48 ), JSON.stringify( s.items.map( ( i ) => [ i.w, i.h ] ) ) );
		await pg.locator( '.rf-fc' ).screenshot( { path: join( SHOTS, 'sized-by-content.png' ) } );
		await ctx.close();

		// ------------------------------------------------------------ Edit Mode
		// Room on the left: the editor's panel lies over the left of the preview.
		const blank = page( 'Floating container editor', [ { id: id(), elType: 'container', settings: { padding: { unit: 'px', top: '60', right: '60', bottom: '60', left: '420', isLinked: false } }, elements: [] } ] );
		const ectx = await browser.newContext( { viewport: { width: 1500, height: 1000 } } );
		const p = await ectx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await p.goto( `${ BASE }/wp-login.php` );
		await p.fill( '#user_login', 'admin' );
		await p.fill( '#user_pass', 'admin' );
		await Promise.all( [ p.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), p.click( '#wp-submit' ) ] );
		await p.goto( `${ BASE }/wp-admin/post.php?post=${ blank.id }&action=refraction`, { timeout: 120000 } );
		await p.waitForFunction( () => window.refraction && window.$e && refraction.documents?.getCurrent() && document.querySelector( '.refraction-panel-category' ), null, { timeout: 120000 } );
		await p.waitForTimeout( 2500 );
		const frame = p.frame( { name: 'refraction-preview-iframe' } ) || p.frames().find( ( f ) => f.url().includes( 'refraction-preview' ) );

		const made = await p.evaluate( async () => {
			const holder = refraction.getPreviewContainer().children[ 0 ];
			const el = $e.run( 'document/elements/create', { container: holder, model: { elType: 'widget', widgetType: 'refraction-floating-container' } } );
			await new Promise( ( r ) => setTimeout( r, 1500 ) );
			window.__fc = el.id;
			const preset = el.children.filter( ( c ) => c.model.get( 'settings' ).get( 'width' )?.size || c.model.get( 'settings' ).get( 'min_height' )?.size || c.model.get( 'settings' ).get( 'box_shadow_hover_box_shadow_type' ) ).length;
			return { count: el.children.length, preset, titles: el.children.map( ( c ) => c.model.get( 'settings' ).get( '_title' ) ).join( '/' ), pos: el.children.map( ( c ) => c.model.get( 'settings' ).get( 'position' ) ).join( '/' ) };
		} );
		check( 'editor', 'its containers start with no Width, no Min Height and no hover shadow (0.183.0)', 0 === made.preset, JSON.stringify( made ) );
		check( 'editor', 'a new Floating Container starts with three placed containers (Floating #1 to #3)', 3 === made.count && 'absolute/absolute/absolute' === made.pos && /Floating #1/.test( made.titles ), JSON.stringify( made ) );
		await p.waitForTimeout( 800 );
		const ed = () => frame.evaluate( () => {
			const c = document.querySelector( '.rf-fc' );
			const items = [ ...c.children ].filter( ( el ) => el.classList.contains( 'e-con' ) );
			const grips = [ ...document.querySelectorAll( '.rf-fc-grip' ) ];
			return {
				pos: items.map( ( el ) => getComputedStyle( el ).position ),
				left: items.map( ( el ) => el.offsetLeft ), top: items.map( ( el ) => el.offsetTop ), w: c.offsetWidth, h: c.offsetHeight,
				iw: items.map( ( el ) => el.offsetWidth ), ih: items.map( ( el ) => el.offsetHeight ),
				y: items.map( ( el ) => el.style.getPropertyValue( '--rf-fc-y' ) ), x: items.map( ( el ) => el.style.getPropertyValue( '--rf-fc-x' ) ),
				grips: grips.length, gripsShown: grips.filter( ( g ) => ! g.hidden ).length,
			};
		} );
		const e1 = await ed();
		await p.waitForTimeout( 500 );
		let e2 = await ed();
		check( 'editor', 'the preview shows them placed and floating, each with a grip', e1.pos.every( ( v ) => 'absolute' === v ) && e1.y[ 0 ] && e1.y[ 0 ] !== e2.y[ 0 ] && 3 === e2.gripsShown, JSON.stringify( { e1, e2 } ) );
		check( 'editor', 'the empty new items are still big enough to see and drop widgets on (Edit Mode only)', e1.iw.every( ( w ) => w >= 150 ) && e1.ih.every( ( h ) => h >= 80 ), JSON.stringify( [ e1.iw, e1.ih ] ) );
		await frame.locator( '.rf-fc' ).screenshot( { path: join( SHOTS, 'editor.png' ) } );

		// Drag the first item's grip 120px right and 80px down.
		const grip = frame.locator( '.rf-fc-grip' ).first();
		const g = await grip.boundingBox();
		await p.mouse.move( g.x + ( g.width / 2 ), g.y + ( g.height / 2 ) );
		await p.mouse.down();
		for ( let k = 1; k <= 8; k++ ) {
			await p.mouse.move( g.x + ( g.width / 2 ) + ( 15 * k ), g.y + ( g.height / 2 ) + ( 10 * k ) );
			await p.waitForTimeout( 30 );
		}
		await p.mouse.up();
		await p.waitForTimeout( 800 );
		const dragged = await p.evaluate( () => {
			const el = refraction.getContainer( window.__fc ).children[ 0 ];
			return { x: el.settings.get( '_offset_x' ), y: el.settings.get( '_offset_y' ) };
		} );
		e2 = await ed();
		const wantX = Math.round( ( e1.left[ 0 ] + 120 ) / e1.w * 1000 ) / 10;
		const wantY = Math.round( ( e1.top[ 0 ] + 80 ) / e1.h * 1000 ) / 10;
		check( 'editor', 'dragging the grip writes the item\'s offsets in % of the canvas', '%' === dragged.x?.unit && near( dragged.x.size, wantX, 1 ) && near( dragged.y.size, wantY, 1.5 ), JSON.stringify( { dragged, wantX, wantY } ) );
		check( 'editor', 'and the item stays where it was dropped', near( e2.left[ 0 ], e1.left[ 0 ] + 120, 4 ) && near( e2.top[ 0 ], e1.top[ 0 ] + 80, 4 ), JSON.stringify( { before: [ e1.left[ 0 ], e1.top[ 0 ] ], after: [ e2.left[ 0 ], e2.top[ 0 ] ] } ) );
		const undone = await p.evaluate( async () => {
			$e.run( 'document/history/undo' );
			await new Promise( ( r ) => setTimeout( r, 400 ) );
			const x = refraction.getContainer( window.__fc ).children[ 0 ].settings.get( '_offset_x' ).size;
			$e.run( 'document/history/redo' );
			await new Promise( ( r ) => setTimeout( r, 400 ) );
			return x;
		} );
		check( 'editor', 'a drag can be undone', near( undone, 4, 0.2 ), undone );

		// Past the edge: drag the second item's grip far right, out of the canvas.
		const g2 = await frame.locator( '.rf-fc-grip' ).nth( 1 ).boundingBox();
		await p.mouse.move( g2.x + 14, g2.y + 14 );
		await p.mouse.down();
		for ( let k = 1; k <= 6; k++ ) {
			await p.mouse.move( g2.x + 14 + ( 50 * k ), g2.y + 14 );
			await p.waitForTimeout( 30 );
		}
		await p.mouse.up();
		await p.waitForTimeout( 700 );
		const out = await p.evaluate( () => refraction.getContainer( window.__fc ).children[ 1 ].settings.get( '_offset_x' ) );
		e2 = await ed();
		check( 'editor', 'an item dragged past the canvas\'s edge stays there (offset over 100% minus its width)', out.size > 70 && e2.left[ 1 ] + 50 > e2.w * 0.7, JSON.stringify( { out, left: e2.left[ 1 ], w: e2.w } ) );

		// Arrow keys on a grip.
		await frame.locator( '.rf-fc-grip' ).nth( 2 ).focus();
		const before = await p.evaluate( () => refraction.getContainer( window.__fc ).children[ 2 ].settings.get( '_offset_x' ).size );
		await p.keyboard.press( 'Shift+ArrowRight' );
		await p.waitForTimeout( 400 );
		const after = await p.evaluate( () => refraction.getContainer( window.__fc ).children[ 2 ].settings.get( '_offset_x' ).size );
		check( 'editor', 'Shift + arrow on a grip nudges the item 10px', near( ( after - before ) / 100 * e1.w, 10, 1.5 ), JSON.stringify( { before, after } ) );

		const added = await p.evaluate( async () => {
			const el = refraction.getContainer( window.__fc );
			$e.run( 'document/repeater/insert', { container: el, name: 'items', model: { item_title: 'Floating #4' } } );
			await new Promise( ( r ) => setTimeout( r, 1500 ) );
			const last = el.children[ el.children.length - 1 ];
			return { count: el.children.length, pos: last.settings.get( 'position' ), bg: last.settings.get( 'background_color' ), shadow: last.settings.get( 'box_shadow_box_shadow_type' ), radius: ( last.settings.get( 'border_radius' ) || {} ).top || '', title: last.settings.get( '_title' ) };
		} );
		await p.waitForTimeout( 400 );
		e2 = await ed();
		check( 'editor', 'Add Item gives a fourth placed, plain container (no background, shadow or corners, 0.192.3), floating with a grip', 4 === added.count && 'absolute' === added.pos && ! added.bg && ! added.shadow && ! added.radius && 4 === e2.gripsShown && e2.y[ 3 ], JSON.stringify( { added, e2 } ) );

		await p.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( window.__fc ), settings: { float: 'sway', float_tilt: { unit: 'px', size: 0 } } } ) );
		await p.waitForTimeout( 500 );
		e2 = await ed();
		check( 'editor', 'Motion Side to side shows at once in the preview', e2.y.every( ( v ) => '0.00px' === v ) && e2.x.some( ( v ) => v && '0.00px' !== v ), JSON.stringify( e2 ) );

		await p.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( window.__fc ), settings: { canvas_height: { unit: 'px', size: 600 }, overflow: 'clip' } } ) );
		await p.waitForTimeout( 600 );
		const tall = await frame.evaluate( () => [ document.querySelector( '.rf-fc' ).offsetHeight, getComputedStyle( document.querySelector( '.rf-fc' ) ).overflow ] );
		check( 'editor', 'Canvas Height 600 and Past The Edges: cut off show at once', 600 === tall[ 0 ] && 'clip' === tall[ 1 ], JSON.stringify( tall ) );

		// Tablet: a drag writes the tablet's own offsets.
		await p.evaluate( () => refraction.changeDeviceMode( 'tablet' ) );
		await p.waitForTimeout( 1500 );
		const tg = await frame.locator( '.rf-fc-grip' ).first().boundingBox();
		await p.mouse.move( tg.x + 14, tg.y + 14 );
		await p.mouse.down();
		for ( let k = 1; k <= 5; k++ ) {
			await p.mouse.move( tg.x + 14 - ( 8 * k ), tg.y + 14 + ( 8 * k ) );
			await p.waitForTimeout( 30 );
		}
		await p.mouse.up();
		await p.waitForTimeout( 700 );
		const tab = await p.evaluate( () => {
			const el = refraction.getContainer( window.__fc ).children[ 0 ];
			return { desktop: el.settings.get( '_offset_x' ).size, tablet: el.settings.get( '_offset_x_tablet' ) };
		} );
		check( 'editor', 'on the tablet view a drag writes the tablet offsets, the desktop ones kept', tab.tablet && '' !== tab.tablet.size && near( tab.desktop, dragged.x.size, 0.05 ), JSON.stringify( tab ) );

		await p.evaluate( () => refraction.changeDeviceMode( 'mobile' ) );
		await p.waitForTimeout( 1500 );
		e2 = await ed();
		check( 'editor', 'the phone view stacks the items and hides the grips', e2.pos.every( ( v ) => 'static' === v ) && 0 === e2.gripsShown, JSON.stringify( e2 ) );
		await frame.locator( '.rf-fc' ).screenshot( { path: join( SHOTS, 'editor-phone.png' ) } );
		await p.evaluate( () => refraction.changeDeviceMode( 'desktop' ) );
		await ectx.close();

		check( 'errors', 'no script errors', 0 === errors.length, errors.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall floating container checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

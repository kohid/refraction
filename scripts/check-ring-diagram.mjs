#!/usr/bin/env node
/**
 * Ring Carousel (widget refraction-ring-diagram; Ring Diagram in 0.152.0-foundation.4, a carousel since .10),
 * SQLite test site, Chromium.
 * - the hub shows the current point's container (Point 1 first); a click on a point, the arrows and the arrow keys
 *   change it; the current point and its arc are marked, the arc thicker (Current point's arc thickness);
 * - each point shows its number, icon or picture, and its name (names can be hidden);
 * - Carousel: start point, playing by itself (and pausing while pointed at), turning the ring to the top;
 * - an older widget with a hub row: that row is not shown, the points still work;
 * - Markers: a marker on the ring per point, the name outside facing away from the hub;
 * - the entrance; tablet: around the ring, nothing wider than the screen;
 * - phone: the hub a card on top, the points chips under it, a tap and a swipe change the point;
 * - Edit Mode: the same drawing; the row chosen in the panel shows in the hub; arc thickness, layout and arrows show
 *   at once; a new point is a point; a widget dropped into a point's container shows in the hub; a newly chosen
 *   entrance plays; a new widget has five points; the panel has Carousel and the Style sections.
 *
 * Usage: node scripts/check-ring-diagram.mjs [--site /tmp/rf-rd-site] [--port 8977] [--shots /tmp/ring-diagram-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-rd-site' );
const PORT = arg( 'port', '8977' );
const SHOTS = arg( 'shots', '/tmp/ring-diagram-shots' );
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

let uid = 0;
const nextId = ( prefix ) => `${ prefix }${ String( ++uid ).padStart( 7 - prefix.length, '0' ) }`;
const heading = ( title ) => ( { id: nextId( 'h' ), elType: 'widget', widgetType: 'heading', settings: { title, header_size: 'h3' }, elements: [] } );
const box = ( id, elements, settings = {} ) => ( { id, elType: 'container', settings: { content_width: 'boxed', boxed_width: { unit: 'px', size: 1100 }, padding: { unit: 'px', top: '30', right: '0', bottom: '30', left: '0', isLinked: false }, ...settings }, elements } );

const point = ( id, i, boxes = {} ) => ( { id: nextId( 'c' ), elType: 'container', settings: { content_width: 'full', flex_direction: 'column', ...boxes }, elements: [ heading( `Point ${ i } (${ id })` ) ] } );
const PIC = '/wp-includes/images/w-logo-blue.png';
const PIC2 = '/wp-includes/images/w-logo-gray-white-bg.png';
const diagram = ( id, settings = {}, count = 5, { oldHub = false, media = [], rows = [], boxes = {} } = {} ) => ( {
	id,
	elType: 'widget',
	widgetType: 'refraction-ring-diagram',
	settings: {
		items: ( oldHub ? [ { _id: `${ id.slice( 0, 4 ) }hub`, item_title: 'Hub', role: 'hub' } ] : [] ).concat( Array.from( { length: count }, ( _, i ) => ( {
			_id: `${ id.slice( 0, 4 ) }p${ i }`,
			item_title: `Point ${ i + 1 }`,
			media: media[ i ] || 'icon',
			icon: { value: 'fas fa-star', library: 'fa-solid' },
			image: { url: PIC, id: '' },
			...( rows[ i ] || {} ),
		} ) ) ),
		...settings,
	},
	elements: ( oldHub ? [ { id: nextId( 'c' ), elType: 'container', settings: { content_width: 'full' }, elements: [ heading( `Hub (${ id })` ) ] } ] : [] ).concat( Array.from( { length: count }, ( _, i ) => point( id, i + 1, boxes ) ) ),
} );

/** The carousel's parts, measured in the page. */
const measure = ( pageOrFrame, id ) => pageOrFrame.locator( `.refraction-element-${ id } .rf-rd` ).evaluate( ( root ) => {
	const own = ( sel ) => [ ...root.querySelectorAll( sel ) ].filter( ( el ) => el.closest( '.rf-rd' ) === root );
	const r = ( el ) => el.getBoundingClientRect();
	const shown = ( el ) => el && 'none' !== getComputedStyle( el ).display && 'hidden' !== getComputedStyle( el ).visibility;
	const hub = own( '.rf-rd__hub' )[ 0 ];
	const hb = r( hub );
	const cx = hb.left + ( hb.width / 2 );
	const cy = hb.top + ( hb.height / 2 );
	const ring = own( '.rf-rd__ring' )[ 0 ];
	const panels = own( '.rf-rd__panel' );
	const arrows = own( '.rf-rd__arrows' )[ 0 ];
	return {
		list: '1' === getComputedStyle( root ).getPropertyValue( '--rf-rd-list' ).trim(),
		hub: hb.toJSON(),
		ringW: Math.round( r( ring ).width ),
		ringShown: 'none' !== getComputedStyle( ring ).display,
		arcs: own( '.rf-rd__arc' ).map( ( a ) => getComputedStyle( a ).stroke ),
		arcW: own( '.rf-rd__arc' ).map( ( a ) => Math.round( parseFloat( getComputedStyle( a ).strokeWidth ) ) ),
		activeArc: own( '.rf-rd__arc' ).findIndex( ( a ) => a.classList.contains( 'is-active' ) ),
		current: own( '.rf-rd__point' ).findIndex( ( a ) => a.classList.contains( 'is-active' ) ),
		pressed: own( '.rf-rd__point' ).map( ( a ) => a.getAttribute( 'aria-pressed' ) ),
		shownPanels: panels.filter( ( x ) => shown( x ) ).length,
		panelW: Math.round( Math.max( 0, ...panels.filter( ( x ) => shown( x ) ).map( ( x ) => r( x ).width ) ) ),
		retired: panels.filter( ( x ) => x.classList.contains( 'rf-rd__panel--retired' ) && shown( x ) ).length,
		arrows: shown( arrows ) ? r( arrows ).toJSON() : null,
		points: own( '.rf-rd__point' ).map( ( p ) => {
			const pb = r( p );
			const bodyEl = p.querySelector( ':scope > .rf-rd__body' );
			const body = r( bodyEl );
			const node = p.querySelector( ':scope > .rf-rd__node' );
			const nb = shown( node ) ? r( node ) : null;
			const thumb = p.querySelector( '.rf-rd__thumb' );
			const name = p.querySelector( '.rf-rd__name' );
			const mark = shown( node ) ? node : thumb;
			return {
				dist: Math.round( Math.hypot( pb.left - cx, pb.top - cy ) ),
				angle: Math.round( Math.atan2( pb.top - cy, pb.left - cx ) * 180 / Math.PI ),
				nodeDist: nb ? Math.round( Math.hypot( nb.left + ( nb.width / 2 ) - cx, nb.top + ( nb.height / 2 ) - cy ) ) : null,
				body: body.toJSON(),
				node: nb ? nb.toJSON() : null,
				thumb: shown( thumb ) ? r( thumb ).toJSON() : null,
				mark: ( mark.querySelector( 'img' ) && 'image' ) || ( mark.querySelector( '.rf-rd__num' ) && 'number:' + mark.innerText.trim() ) || ( mark.querySelector( 'svg, i' ) && 'icon' ) || '?',
				name: shown( name ) ? name.innerText.trim() : '',
				align: getComputedStyle( bodyEl ).textAlign,
				side: [ ...p.classList ].find( ( c ) => /--/.test( c ) ),
				opacity: Number( getComputedStyle( p ).opacity ),
			};
		} ),
		hubText: panels.filter( ( x ) => shown( x ) ).map( ( x ) => x.innerText.trim() ).join( ' | ' ),
		overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
} );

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
		const demo = page( 'Ring carousel', [
			box( 'rdbx001', [ diagram( 'rdca001', { intro: 'none', arrows: 'yes' }, 5, { media: [ 'icon', 'number', 'image' ] } ) ] ),
			box( 'rdbx002', [ diagram( 'rdma001', { intro: 'none', layout: 'markers' }, 5, { media: [ 'image', 'number' ] } ) ] ),
			box( 'rdbx004', [ diagram( 'rdol001', { intro: 'none', start_at: 2 }, 5, { oldHub: true } ) ] ),
			box( 'rdbx005', [ diagram( 'rdau001', { intro: 'none', autoplay: 'yes', interval: 1500, speed: 300 } ) ] ),
			box( 'rdbx006', [ diagram( 'rdtu001', { intro: 'none', turn: 'top', layout: 'markers', show_names: '' } ) ] ),
			// Hub pictures: Point 1 its number on the ring and its own hub picture; Point 2 a picture on the ring, shown
			// in the hub too; Point 3 an icon and no hub picture. An overlay, and a card border from the Container's settings.
			box( 'rdbx007', [ diagram( 'rdhp001', { intro: 'none', hub_overlay_background: 'classic', hub_overlay_color: '#000000', hub_overlay_opacity: { size: 0.4 }, card_frame_border: 'solid', card_frame_width: { unit: 'px', top: '3', right: '3', bottom: '3', left: '3', isLinked: true }, card_frame_color: '#FF0000', hub_pic_speed: 300 }, 3, { media: [ 'number', 'image', 'icon' ], rows: [ { hub_show: 'yes', hub_pic: { url: PIC2, id: '' } }, { hub_show: 'yes' }, {} ] } ) ] ),
			// Saved before 0.152.2: hub colors and a card color are carried over.
			box( 'rdbx008', [ diagram( 'rdmg001', { intro: 'none', hub_color: '#123456', hub_color_2: '#654321', card_bg: '#FFEEDD' }, 3 ) ] ),
			// Content at the bottom of the hub; on phones the circle with the points under it.
			box( 'rdbx009', [ diagram( 'rdbl001', { intro: 'none', arrange_mobile: 'below', arrows: 'yes' }, 4, { boxes: { flex_justify_content: 'flex-end' } } ) ] ),
			{ id: 'rdspace', elType: 'container', settings: { min_height: { unit: 'px', size: 1400 } }, elements: [] },
			box( 'rdbx003', [ diagram( 'rdin001', { intro: 'draw' } ) ] ),
		] );
		const click = async ( pg, id, i ) => {
			await pg.locator( `.refraction-element-${ id } .rf-rd__point` ).nth( i ).locator( '.rf-rd__node:visible, .rf-rd__body' ).first().click();
			await sleep( 900 );
		};

		// ---------------------------------------------------------------- desktop
		const ctx = await browser.newContext( { viewport: { width: 1300, height: 900 } } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
		await p.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 1200 );

		let m = await measure( p, 'rdca001' );
		check( 'cards', 'the hub shows Point 1\'s container (only it) and five points sit around the ring', ! m.list && /^Point 1 \(rdca001\)$/.test( m.hubText ) && 1 === m.shownPanels && 5 === m.points.length && m.points.every( ( x ) => Math.abs( x.dist - ( m.ringW / 2 ) ) <= 4 ), JSON.stringify( { hub: m.hubText, d: m.points.map( ( x ) => x.dist ), ring: m.ringW } ) );
		check( 'cards', 'the hub\'s content is wide enough to read (over 60% of the hub)', m.panelW > m.hub.width * 0.6 && m.panelW < m.hub.width, `${ m.panelW } of ${ Math.round( m.hub.width ) }` );
		check( 'cards', 'one arc per point, each in its own color; the current one (16 px) thicker than the others (9 px)', 5 === new Set( m.arcs ).size && 0 === m.activeArc && 16 === m.arcW[ 0 ] && m.arcW.slice( 1 ).every( ( w ) => 9 === w ), JSON.stringify( m.arcW ) );
		check( 'cards', 'every card has its width (190 px) and the point\'s name', m.points.every( ( x, i ) => Math.abs( x.body.width - 190 ) <= 2 && `Point ${ i + 1 }` === x.name ), JSON.stringify( m.points.map( ( x ) => [ Math.round( x.body.width ), x.name ] ) ) );
		check( 'cards', 'each point shows its icon, its number or its picture', 'icon' === m.points[ 0 ].mark && 'number:2' === m.points[ 1 ].mark && 'image' === m.points[ 2 ].mark, m.points.map( ( x ) => x.mark ).join( ' ' ) );
		check( 'cards', 'nothing is wider than the screen', m.overflow <= 1, String( m.overflow ) );
		await p.locator( '.refraction-element-rdca001' ).screenshot( { path: join( SHOTS, 'cards.png' ) } );

		await click( p, 'rdca001', 2 );
		m = await measure( p, 'rdca001' );
		check( 'cards', 'a click on Point 3 shows its container in the hub, marks it and thickens its arc', /^Point 3 \(rdca001\)$/.test( m.hubText ) && 2 === m.current && 2 === m.activeArc && 16 === m.arcW[ 2 ] && 9 === m.arcW[ 0 ] && 'true' === m.pressed[ 2 ] && 'false' === m.pressed[ 0 ], JSON.stringify( { hub: m.hubText, w: m.arcW, p: m.pressed } ) );
		await p.locator( '.refraction-element-rdca001' ).screenshot( { path: join( SHOTS, 'cards-point-3.png' ) } );

		check( 'cards', 'the arrows are shown under the ring', !! m.arrows && m.arrows.top >= m.hub.bottom, JSON.stringify( m.arrows ) );
		await p.locator( '.refraction-element-rdca001 .rf-rd__next' ).click();
		await sleep( 900 );
		const afterNext = ( await measure( p, 'rdca001' ) ).current;
		await p.locator( '.refraction-element-rdca001 .rf-rd__prev' ).click();
		await p.locator( '.refraction-element-rdca001 .rf-rd__prev' ).click();
		await sleep( 900 );
		const afterPrev = ( await measure( p, 'rdca001' ) ).current;
		check( 'cards', 'next and previous arrows', 3 === afterNext && 1 === afterPrev, `${ afterNext } ${ afterPrev }` );

		await p.locator( '.refraction-element-rdca001 .rf-rd__point' ).nth( 1 ).focus();
		await p.keyboard.press( 'ArrowRight' );
		await sleep( 900 );
		const keyed = await p.evaluate( () => ( { current: [ ...document.querySelectorAll( '.refraction-element-rdca001 .rf-rd__point' ) ].findIndex( ( x ) => x.classList.contains( 'is-active' ) ), focus: document.querySelector( ':focus' )?.dataset.index } ) );
		check( 'cards', 'the right arrow key goes to the next point and takes the focus there', 2 === keyed.current && '2' === keyed.focus, JSON.stringify( keyed ) );
		await p.mouse.move( 5, 5 );

		m = await measure( p, 'rdma001' );
		const left = m.points.find( ( x ) => 'rf-rd__point--left' === x.side );
		const right = m.points.find( ( x ) => 'rf-rd__point--right' === x.side );
		check( 'markers', 'every marker sits on the ring, with its picture, number or icon', m.points.every( ( x ) => Math.abs( x.nodeDist - ( m.ringW / 2 ) ) <= 4 ) && 'image' === m.points[ 0 ].mark && 'number:2' === m.points[ 1 ].mark && 'icon' === m.points[ 2 ].mark, JSON.stringify( m.points.map( ( x ) => [ x.nodeDist, x.mark ] ) ) + ' ring ' + m.ringW );
		check( 'markers', 'the name is outside and faces away from the hub', !! left && !! right && 'right' === left.align && 'left' === right.align && left.body.right <= left.node.left + 2 && right.body.left >= right.node.right - 2, JSON.stringify( { left, right } ) );
		await p.locator( '.refraction-element-rdma001' ).scrollIntoViewIfNeeded();
		await sleep( 300 );
		await p.locator( '.refraction-element-rdma001' ).screenshot( { path: join( SHOTS, 'markers.png' ) } );

		m = await measure( p, 'rdol001' );
		check( 'older widget', 'a hub row made before foundation.10 is not shown; five points; Start at point 2 shows Point 2', 0 === m.retired && 5 === m.points.length && /^Point 2 \(rdol001\)$/.test( m.hubText ) && 1 === m.current, JSON.stringify( { hub: m.hubText, n: m.points.length, cur: m.current } ) );

		// Playing by itself, and pausing while pointed at.
		await p.locator( '.refraction-element-rdau001' ).scrollIntoViewIfNeeded();
		await p.mouse.move( 5, 5 );
		const played = [];
		for ( let i = 0; i < 4; i++ ) {
			await sleep( 900 );
			played.push( ( await measure( p, 'rdau001' ) ).current );
		}
		check( 'carousel', 'Play by itself: the points take turns (every 1.5 s)', new Set( played ).size >= 2, played.join( ' ' ) );
		await p.locator( '.refraction-element-rdau001 .rf-rd__hub' ).hover();
		await sleep( 400 );
		const held = ( await measure( p, 'rdau001' ) ).current;
		await sleep( 2600 );
		const stillHeld = ( await measure( p, 'rdau001' ) ).current;
		check( 'carousel', 'it waits while pointed at', held === stillHeld, `${ held } ${ stillHeld }` );
		await p.mouse.move( 5, 5 );

		// Turning the ring so the current point is at the top; names off.
		await p.locator( '.refraction-element-rdtu001' ).scrollIntoViewIfNeeded();
		await sleep( 300 );
		m = await measure( p, 'rdtu001' );
		const topFirst = m.points[ 0 ].angle;
		await click( p, 'rdtu001', 2 );
		await sleep( 700 );
		m = await measure( p, 'rdtu001' );
		check( 'carousel', 'Turn the ring to the top: the current point comes to the top (first Point 1, then Point 3)', Math.abs( topFirst + 90 ) <= 3 && Math.abs( m.points[ 2 ].angle + 90 ) <= 3, `${ topFirst } ${ m.points[ 2 ].angle }` );
		check( 'carousel', 'Names by the points off: no names', m.points.every( ( x ) => '' === x.name ) );
		await p.locator( '.refraction-element-rdtu001' ).screenshot( { path: join( SHOTS, 'turned.png' ) } );

		// Pictures in the hub, the hub's background and overlay, the cards' Container settings.
		const hubState = ( id ) => p.locator( `.refraction-element-${ id } .rf-rd` ).evaluate( ( root ) => {
			const fill = root.querySelector( '.rf-rd__hub-fill' );
			const pic = [ ...root.querySelectorAll( '.rf-rd__hub-pic' ) ].find( ( x ) => '1' === getComputedStyle( x ).opacity );
			const ov = getComputedStyle( root.querySelector( '.rf-rd__hub-overlay' ) );
			const body = getComputedStyle( root.querySelector( '.rf-rd__body' ) );
			const loaded = pic && pic.complete && pic.naturalWidth > 0;
			return { pic: ( loaded && new URL( pic.src ).pathname ) || ( pic && 'not loaded: ' + pic.src ) || '', fill: getComputedStyle( fill ).backgroundImage + ' / ' + getComputedStyle( fill ).backgroundColor, overlay: [ ov.backgroundColor, ov.opacity ], border: [ body.borderTopWidth, body.borderTopColor ], card: body.backgroundColor };
		} );
		await p.locator( '.refraction-element-rdhp001' ).scrollIntoViewIfNeeded();
		await sleep( 400 );
		let hs = await hubState( 'rdhp001' );
		check( 'hub', 'Point 1 (its number on the ring) shows its own picture in the hub', PIC2 === hs.pic, JSON.stringify( hs ) );
		check( 'hub', 'the hub\'s background is the default gradient; the overlay (black, 0.4) lies over the picture', /linear-gradient/.test( hs.fill ) && 'rgb(0, 0, 0)' === hs.overlay[ 0 ] && '0.4' === hs.overlay[ 1 ], JSON.stringify( hs ) );
		check( 'cards', 'a card takes the Container\'s Border settings (3 px red)', '3px' === hs.border[ 0 ] && 'rgb(255, 0, 0)' === hs.border[ 1 ], JSON.stringify( hs.border ) );
		await p.locator( '.refraction-element-rdhp001' ).screenshot( { path: join( SHOTS, 'hub-picture.png' ) } );
		await click( p, 'rdhp001', 1 );
		hs = await hubState( 'rdhp001' );
		check( 'hub', 'Point 2 (a picture on the ring) shows that picture in the hub', PIC === hs.pic, JSON.stringify( hs ) );
		await click( p, 'rdhp001', 2 );
		hs = await hubState( 'rdhp001' );
		check( 'hub', 'Point 3 (no hub picture) shows the hub\'s own background', '' === hs.pic, JSON.stringify( hs ) );
		const mg = await hubState( 'rdmg001' );
		check( 'older widget', 'hub colors and a card color saved before 0.152.2 are carried over', /rgb\(18, 52, 86\)/.test( mg.fill ) && /rgb\(101, 67, 33\)/.test( mg.fill ) && 'rgb(255, 238, 221)' === mg.card, JSON.stringify( mg ) );

		// Content position: Bottom.
		await p.locator( '.refraction-element-rdbl001' ).scrollIntoViewIfNeeded();
		const bottomed = await p.locator( '.refraction-element-rdbl001 .rf-rd' ).evaluate( ( root ) => {
			const hub = root.querySelector( '.rf-rd__hub' ).getBoundingClientRect();
			const holder = root.querySelector( '.rf-rd__panel.is-active > .e-con' ).getBoundingClientRect();
			const panel = root.querySelector( '.rf-rd__panel.is-active .refraction-heading-title' ).getBoundingClientRect();
			const pad = parseFloat( getComputedStyle( root.querySelector( '.rf-rd__hub' ) ).paddingTop );
			return { hubMid: hub.top + ( hub.height / 2 ), hubBottom: hub.bottom, top: panel.top, bottom: panel.bottom, fills: Math.abs( holder.height - ( hub.height - ( 2 * pad ) ) ) <= 2 };
		} );
		check( 'hub', 'the point\'s container fills the hub: its Justify Content End puts the content in the lower part of the hub', bottomed.fills && bottomed.top > bottomed.hubMid && bottomed.bottom <= bottomed.hubBottom, JSON.stringify( bottomed ) );
		await p.locator( '.refraction-element-rdbl001' ).screenshot( { path: join( SHOTS, 'content-bottom.png' ) } );

		// The entrance.
		m = await measure( p, 'rdin001' );
		const hidden = m.points.every( ( x ) => x.opacity < 0.05 );
		await p.locator( '.refraction-element-rdin001' ).scrollIntoViewIfNeeded();
		await sleep( 2600 );
		m = await measure( p, 'rdin001' );
		check( 'entrance', 'the points are hidden until the carousel comes into view, then come in', hidden && m.points.every( ( x ) => x.opacity > 0.95 ), m.points.map( ( x ) => x.opacity ).join( ' ' ) );
		const vendors = await p.evaluate( () => [ ...document.querySelectorAll( 'script[src]' ) ].filter( ( x ) => /vendors-anime/.test( x.src ) ).length );
		check( 'site', 'it runs on the one shared animejs file', 1 === vendors, String( vendors ) );
		await ctx.close();

		// ---------------------------------------------------------------- tablet (phones are up to 768 px here)
		for ( const width of [ 1024, 820 ] ) {
			const tab = await ( await browser.newContext( { viewport: { width, height: 1100 } } ) ).newPage();
			tab.on( 'pageerror', ( err ) => errors.push( `tablet ${ width }: ` + err.message ) );
			await tab.goto( demo.url, { waitUntil: 'load' } );
			await sleep( 1200 );
			for ( const id of [ 'rdca001', 'rdma001' ] ) {
				const t = await measure( tab, id );
				const inside = t.points.every( ( x ) => x.body.left >= -1 && x.body.right <= width + 1 );
				check( 'tablet', `${ width } px, ${ id }: still around the ring, every point on the screen, nothing wider than it`, ! t.list && inside && t.overflow <= 1, JSON.stringify( t.points.map( ( x ) => [ Math.round( x.body.left ), Math.round( x.body.right ) ] ) ) );
			}
			await tab.locator( '.refraction-element-rdca001' ).screenshot( { path: join( SHOTS, `tablet-${ width }-cards.png` ) } );
			await tab.close();
		}

		// ---------------------------------------------------------------- phone
		const phone = await browser.newContext( { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } );
		const ph = await phone.newPage();
		ph.on( 'pageerror', ( e ) => errors.push( 'phone: ' + e.message ) );
		await ph.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 1400 );
		m = await measure( ph, 'rdca001' );
		check( 'phone', 'cards: the hub a card on top (nearly the whole width), no ring, the points as chips under it', m.list && ! m.ringShown && m.hub.width >= 330 && m.points.every( ( x ) => x.body.top >= m.hub.bottom - 1 && x.body.height <= 60 && !! x.thumb ), JSON.stringify( { hub: [ m.hub.width, m.hub.bottom ], pts: m.points.map( ( x ) => [ Math.round( x.body.top ), Math.round( x.body.width ), Math.round( x.body.height ) ] ) } ) );
		check( 'phone', 'every chip is on the screen and big enough to tap (40 px or more high)', m.points.every( ( x ) => x.body.left >= 0 && x.body.right <= 390 && x.body.height >= 40 ), JSON.stringify( m.points.map( ( x ) => [ Math.round( x.body.left ), Math.round( x.body.right ), Math.round( x.body.height ) ] ) ) );
		check( 'phone', 'the hub card\'s content takes its width', m.panelW > m.hub.width * 0.8, `${ m.panelW } of ${ Math.round( m.hub.width ) }` );
		check( 'phone', 'the hub shows Point 1\'s container', /^Point 1 \(rdca001\)$/.test( m.hubText ), m.hubText );
		check( 'phone', 'nothing is wider than a phone screen', m.overflow <= 1, String( m.overflow ) );
		await ph.locator( '.refraction-element-rdca001' ).screenshot( { path: join( SHOTS, 'phone-cards.png' ) } );
		await ph.locator( '.refraction-element-rdca001 .rf-rd__point' ).nth( 3 ).tap();
		await sleep( 900 );
		m = await measure( ph, 'rdca001' );
		check( 'phone', 'a tap on Point 4 shows it in the hub', /^Point 4 \(rdca001\)$/.test( m.hubText ) && 3 === m.current, m.hubText );
		await ph.locator( '.refraction-element-rdca001 .rf-rd__hub' ).evaluate( ( hub ) => {
			const b = hub.getBoundingClientRect();
			const y = b.top + ( b.height / 2 );
			const ev = ( type, x ) => hub.dispatchEvent( new PointerEvent( type, { bubbles: true, pointerType: 'touch', clientX: x, clientY: y } ) );
			ev( 'pointerdown', b.right - 30 );
			ev( 'pointerup', b.left + 30 );
		} );
		await sleep( 900 );
		m = await measure( ph, 'rdca001' );
		check( 'phone', 'a swipe to the left on the hub goes to the next point', /^Point 5 \(rdca001\)$/.test( m.hubText ), m.hubText );
		m = await measure( ph, 'rdma001' );
		check( 'phone', 'markers: chips under the hub with their picture, number or icon, nothing wider than the screen', m.list && m.points.every( ( x ) => x.body.top >= m.hub.bottom - 1 && !! x.thumb && ! x.node ) && 'image' === m.points[ 0 ].mark && m.overflow <= 1, JSON.stringify( m.points.map( ( x ) => [ x.mark, !! x.thumb, !! x.node ] ) ) );
		await ph.locator( '.refraction-element-rdma001' ).scrollIntoViewIfNeeded();
		await ph.locator( '.refraction-element-rdma001' ).screenshot( { path: join( SHOTS, 'phone-markers.png' ) } );
		// The circle with the points under it.
		await ph.locator( '.refraction-element-rdbl001' ).scrollIntoViewIfNeeded();
		await sleep( 400 );
		m = await measure( ph, 'rdbl001' );
		const ringBox = await ph.locator( '.refraction-element-rdbl001 .rf-rd__ring' ).evaluate( ( el ) => el.getBoundingClientRect().toJSON() );
		check( 'phone', 'the circle with the points under it: the ring and the round hub are shown, the points are chips under the ring', m.ringShown && Math.abs( m.hub.width - m.hub.height ) <= 2 && m.hub.top >= ringBox.top - 1 && m.hub.bottom <= ringBox.bottom + 1 && m.points.every( ( x ) => x.body.top >= ringBox.bottom - 1 && !! x.thumb && x.body.left >= 0 && x.body.right <= 390 ) && m.overflow <= 1, JSON.stringify( { hub: m.hub, ring: ringBox, pts: m.points.map( ( x ) => [ Math.round( x.body.top ), Math.round( x.body.left ), Math.round( x.body.right ) ] ), o: m.overflow } ) );
		await ph.locator( '.refraction-element-rdbl001 .rf-rd__point' ).nth( 2 ).tap();
		await sleep( 900 );
		m = await measure( ph, 'rdbl001' );
		check( 'phone', 'a tap on a chip under the circle shows that point in the hub (its arc thicker)', /^Point 3 \(rdbl001\)$/.test( m.hubText ) && 2 === m.activeArc && m.arcW[ 2 ] > m.arcW[ 0 ], JSON.stringify( { hub: m.hubText, w: m.arcW } ) );
		await ph.locator( '.refraction-element-rdbl001' ).screenshot( { path: join( SHOTS, 'phone-below.png' ) } );
		await phone.close();

		// ---------------------------------------------------------------- Edit Mode
		const ed = await ( await browser.newContext( { viewport: { width: 1600, height: 1000 } } ) ).newPage();
		ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'editor: ' + e.message ) );
		await ed.goto( `${ BASE }/wp-login.php` );
		await ed.fill( '#user_login', 'admin' );
		await ed.fill( '#user_pass', 'admin' );
		await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ demo.id }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
		await sleep( 3000 );
		const pv = ed.frameLocator( '#refraction-preview-iframe' );
		const set = async ( id, settings ) => {
			await ed.evaluate( ( [ el, s ] ) => {
				$e.run( 'document/elements/settings', { container: refraction.getContainer( el ), settings: s } );
			}, [ id, settings ] );
			await sleep( 1400 );
		};

		const edHub = await pv.locator( '.refraction-element-rdhp001 .rf-rd' ).evaluate( ( root ) => [ ...root.querySelectorAll( '.rf-rd__hub-pic' ) ].map( ( x ) => new URL( x.src ).pathname + ( x.classList.contains( 'is-active' ) ? '*' : '' ) ) );
		check( 'edit mode', 'the preview has the points\' hub pictures, Point 1\'s shown', 2 === edHub.length && edHub[ 0 ] === PIC2 + '*', JSON.stringify( edHub ) );
		await set( 'rdhp001', { hub_background_background: 'classic', hub_background_color: '#AA0000', hub_overlay_opacity: { size: 0.8 } } );
		const edFill = await pv.locator( '.refraction-element-rdhp001 .rf-rd' ).evaluate( ( root ) => [ getComputedStyle( root.querySelector( '.rf-rd__hub-fill' ) ).backgroundColor, getComputedStyle( root.querySelector( '.rf-rd__hub-overlay' ) ).opacity ] );
		check( 'edit mode', 'the hub\'s Background (a color) and the overlay\'s opacity show at once', 'rgb(170, 0, 0)' === edFill[ 0 ] && '0.8' === edFill[ 1 ], JSON.stringify( edFill ) );

		const boxId = await ed.evaluate( () => refraction.getContainer( 'rdbl001' ).children[ 0 ].id );
		await set( boxId, { flex_justify_content: 'flex-start' } );
		const topped = await pv.locator( '.refraction-element-rdbl001 .rf-rd' ).evaluate( ( root ) => {
			const hub = root.querySelector( '.rf-rd__hub' ).getBoundingClientRect();
			return root.querySelector( '.rf-rd__panel.is-active .refraction-heading-title' ).getBoundingClientRect().bottom < hub.top + ( hub.height / 2 );
		} );
		check( 'edit mode', 'the container in the hub set to Justify Content Start puts its content at the top at once', topped );
		await set( 'rdbl001', { arrange: 'below' } );
		const edBelow = await measure( pv, 'rdbl001' );
		check( 'edit mode', 'Arrangement "The circle, the points under it" shows at once', edBelow.ringShown && edBelow.points.every( ( x ) => x.body.top >= edBelow.hub.bottom - 1 ), JSON.stringify( edBelow.points.map( ( x ) => x.body.top ) ) + ' ' + edBelow.hub.bottom );
		await set( 'rdbl001', { arrange: 'ring' } );

		// The panel can show its loading cover again just after it went: wait for it, try, and try again.
		const clickRow = async ( index ) => {
			for ( let attempt = 0; attempt < 6; attempt++ ) {
				await ed.waitForSelector( '#refraction-panel-state-loading', { state: 'hidden', timeout: 30000 } ).catch( () => {} );
				try {
					await ed.locator( '.refraction-control-items .refraction-repeater-row-item-title' ).nth( index ).click( { timeout: 5000 } );
					return;
				} catch ( err ) {
					await sleep( 1000 );
				}
			}
			throw new Error( `could not click row ${ index } of the panel` );
		};
		let e = await measure( pv, 'rdca001' );
		check( 'edit mode', 'the preview draws Point 1 in the hub and the five points around the ring, with their marks', /^Point 1 \(rdca001\)/.test( e.hubText ) && 5 === e.points.length && e.points.every( ( x ) => Math.abs( x.dist - ( e.ringW / 2 ) ) <= 4 ) && 'number:2' === e.points[ 1 ].mark && 'image' === e.points[ 2 ].mark, JSON.stringify( { hub: e.hubText, p: e.points.map( ( x ) => [ x.dist, x.mark ] ) } ) );

		await ed.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'rdca001' ) } ) );
		await sleep( 900 );
		await clickRow( 3 );
		await sleep( 1200 );
		e = await measure( pv, 'rdca001' );
		check( 'edit mode', 'the row chosen in the panel (Point 4) shows in the hub', /^Point 4 \(rdca001\)/.test( e.hubText ) && 3 === e.current, e.hubText );

		await set( 'rdca001', { active_width: { unit: 'px', size: 30 }, ring_width: { unit: 'px', size: 4 } } );
		e = await measure( pv, 'rdca001' );
		check( 'edit mode', 'Arc thickness and Current point\'s arc thickness show at once', 30 === e.arcW[ e.activeArc ] && e.arcW.filter( ( w, i ) => i !== e.activeArc ).every( ( w ) => 4 === w ), JSON.stringify( e.arcW ) );
		await set( 'rdca001', { arrows: '' } );
		e = await measure( pv, 'rdca001' );
		const noArrows = null === e.arrows;
		await set( 'rdca001', { arrows: 'yes' } );
		e = await measure( pv, 'rdca001' );
		check( 'edit mode', 'the arrows switch shows and hides them at once', noArrows && !! e.arrows );

		await set( 'rdca001', { layout: 'markers' } );
		e = await measure( pv, 'rdca001' );
		check( 'edit mode', 'Markers shows at once: a marker on the ring for each point', e.points.every( ( x ) => x.node && Math.abs( x.nodeDist - ( e.ringW / 2 ) ) <= 4 ), JSON.stringify( e.points.map( ( x ) => x.nodeDist ) ) );

		await set( 'rdca001', { arrange: 'list' } );
		e = await measure( pv, 'rdca001' );
		check( 'edit mode', 'Arrangement: a list shows at once (the hub on top, chips under it)', e.list && ! e.ringShown && e.points.every( ( x ) => x.body.top >= e.hub.bottom - 1 ) );
		await set( 'rdca001', { arrange: 'ring', layout: 'cards', active_width: { unit: 'px', size: 16 }, ring_width: { unit: 'px', size: '' } } );

		// A new point is a point.
		await ed.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'rdca001' ) } ) );
		await sleep( 900 );
		await ed.locator( '.refraction-control-items .refraction-repeater-add' ).click();
		await sleep( 2200 );
		e = await measure( pv, 'rdca001' );
		check( 'edit mode', 'Add point: a sixth point around the ring, its container shown in the hub', 6 === e.points.length && 5 === e.current && /Point|Drop any widget|Drag widget here/.test( e.hubText ), JSON.stringify( { n: e.points.length, cur: e.current, hub: e.hubText } ) );
		const addedTitle = await ed.evaluate( () => refraction.getContainer( 'rdca001' ).settings.get( 'items' ).at( 5 ).get( 'item_title' ) );
		check( 'edit mode', 'the new point is named "Point 6"', 'Point 6' === addedTitle, addedTitle );

		const firstId = await ed.evaluate( () => refraction.getContainer( 'rdca001' ).children[ 0 ].id );
		await ed.evaluate( ( id ) => {
			$e.run( 'document/elements/create', { container: refraction.getContainer( id ), model: { elType: 'widget', widgetType: 'button', settings: { text: 'In the hub' } } } );
		}, firstId );
		await sleep( 1500 );
		await ed.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'rdca001' ) } ) );
		await sleep( 900 );
		await clickRow( 0 );
		await sleep( 1200 );
		e = await measure( pv, 'rdca001' );
		check( 'edit mode', 'a widget dropped into Point 1\'s container shows in the hub', /In the hub/.test( e.hubText ), e.hubText );
		await pv.locator( '.refraction-element-rdca001' ).screenshot( { path: join( SHOTS, 'editor-cards.png' ) } );

		// A newly chosen entrance plays.
		await ed.evaluate( () => {
			$e.run( 'document/elements/settings', { container: refraction.getContainer( 'rdma001' ), settings: { intro: 'grow' } } );
		} );
		const samples = [];
		for ( let i = 0; i < 10; i++ ) {
			await sleep( 140 );
			samples.push( ( await measure( pv, 'rdma001' ) ).points[ 0 ].opacity );
		}
		check( 'edit mode', 'a newly chosen entrance (grow) plays in the preview', samples.some( ( x ) => x < 0.6 ) && samples[ samples.length - 1 ] > 0.95, samples.join( ' ' ) );

		// A new Ring Carousel: five points.
		const created = await ed.evaluate( () => $e.run( 'document/elements/create', { container: refraction.getContainer( 'rdbx001' ), model: { elType: 'widget', widgetType: 'refraction-ring-diagram' } } ).id );
		await sleep( 2500 );
		const fresh = await ed.evaluate( ( id ) => {
			const c = refraction.getContainer( id );
			return { rows: c.settings.get( 'items' ).map( ( r ) => r.get( 'role' ) || 'point' ), children: c.children.length, title: refraction.widgetsCache[ 'refraction-ring-diagram' ].title };
		}, created );
		check( 'edit mode', 'a new Ring Carousel starts with five points, each with its container', 5 === fresh.children && 5 === fresh.rows.filter( ( r ) => 'point' === r ).length && 'Ring Carousel' === fresh.title, JSON.stringify( fresh ) );
		e = await measure( pv, created );
		check( 'edit mode', 'its hub shows the first point\'s (empty) container, ready for widgets', /Drag widget here/.test( e.hubText ), e.hubText );
		await pv.locator( `.refraction-element-${ created }` ).screenshot( { path: join( SHOTS, 'editor-new.png' ) } );

		await ed.evaluate( ( id ) => $e.run( 'document/elements/select', { container: refraction.getContainer( id ) } ), created );
		await sleep( 900 );
		const contentTitles = await ed.$$eval( '.refraction-control-type-section .refraction-section-title', ( els ) => els.filter( ( x ) => x.offsetParent ).map( ( x ) => x.textContent.trim() ) );
		await ed.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
		await sleep( 500 );
		const titles = await ed.$$eval( '.refraction-control-type-section .refraction-section-title', ( els ) => els.filter( ( x ) => x.offsetParent ).map( ( x ) => x.textContent.trim() ) );
		await ed.click( '.refraction-control-section_effects' );
		await sleep( 600 );
		const first = await ed.evaluate( () => [ ...document.querySelectorAll( '#refraction-controls .refraction-control' ) ].filter( ( x ) => x.offsetParent && ! x.classList.contains( 'refraction-control-type-section' ) ).slice( 0, 2 ).map( ( x ) => x.className.match( /refraction-control-(rf_own_reveal_heading|intro)\b/ )?.[ 1 ] || '?' ) );
		check( 'edit mode', 'Content: Points, Carousel and Layout; Style: Ring, Hub, Points, Reveal animation (its entrance first) and Hover animation', [ 'Points', 'Carousel', 'Layout' ].every( ( t ) => contentTitles.includes( t ) ) && [ 'Ring', 'Hub', 'Points', 'Reveal animation', 'Hover animation' ].every( ( t ) => titles.includes( t ) ) && 'rf_own_reveal_heading,intro' === first.join(), `${ contentTitles.join( '|' ) } / ${ titles.join( '|' ) } / ${ first }` );
		await ed.screenshot( { path: join( SHOTS, 'editor-panel.png' ) } );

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

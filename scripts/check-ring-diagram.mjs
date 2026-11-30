#!/usr/bin/env node
/**
 * Ring Diagram (0.152.0-foundation.4), SQLite test site, Chromium.
 * - Cards: the hub in the middle, five cards around the ring (each on its angle), one arc per point in its color;
 * - Markers: an icon marker on the ring for each point, the text outside and facing away from the hub;
 * - pointing at a point lights its arc and dims the others;
 * - the entrance: the points come in when the diagram comes into view;
 * - tablet: still around the ring, nothing wider than the screen;
 * - phone: a list under the hub, the points the whole width, markers beside their text, nothing wider than the
 *   screen; a tap lights a point;
 * - Edit Mode: the preview draws the same; a new layout, start angle or arrangement shows at once; a new point is a
 *   point (not a copy of the hub); a widget dropped in the hub shows there; a newly chosen entrance plays; the panel's
 *   Style tab has Ring, Hub, Points and Reveal animation (its entrance first).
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

const point = ( id, i ) => ( { id: nextId( 'c' ), elType: 'container', settings: { content_width: 'full' }, elements: [ heading( `Point ${ i } (${ id })` ) ] } );
const diagram = ( id, settings = {}, count = 5 ) => ( {
	id,
	elType: 'widget',
	widgetType: 'refraction-ring-diagram',
	settings: {
		items: [ { _id: `${ id.slice( 0, 4 ) }hub`, item_title: 'Hub', role: 'hub' } ].concat( Array.from( { length: count }, ( _, i ) => ( { _id: `${ id.slice( 0, 4 ) }p${ i }`, item_title: `Point ${ i + 1 }`, icon: { value: 'fas fa-star', library: 'fa-solid' } } ) ) ),
		...settings,
	},
	elements: [ { id: nextId( 'c' ), elType: 'container', settings: { content_width: 'full' }, elements: [ heading( `Hub (${ id })` ) ] } ].concat( Array.from( { length: count }, ( _, i ) => point( id, i + 1 ) ) ),
} );

/** The diagram's parts, measured in the page. */
const measure = ( pageOrFrame, id ) => pageOrFrame.locator( `.refraction-element-${ id } .rf-rd` ).evaluate( ( root ) => {
	const own = ( sel ) => [ ...root.querySelectorAll( sel ) ].filter( ( el ) => el.closest( '.rf-rd' ) === root );
	const r = ( el ) => el.getBoundingClientRect();
	const hub = own( '.rf-rd__hub' )[ 0 ];
	const hb = r( hub );
	const cx = hb.left + ( hb.width / 2 );
	const cy = hb.top + ( hb.height / 2 );
	const ring = own( '.rf-rd__ring' )[ 0 ];
	return {
		list: '1' === getComputedStyle( root ).getPropertyValue( '--rf-rd-list' ).trim(),
		hub: hb.toJSON(),
		ringW: Math.round( r( ring ).width ),
		ringShown: 'none' !== getComputedStyle( ring ).display,
		arcs: own( '.rf-rd__arc' ).map( ( a ) => getComputedStyle( a ).stroke ),
		points: own( '.rf-rd__point' ).map( ( p ) => {
			const pb = r( p );
			const body = r( p.querySelector( ':scope > .rf-rd__body' ) );
			const node = p.querySelector( ':scope > .rf-rd__node' );
			const nb = node ? r( node ) : null;
			return {
				dist: Math.round( Math.hypot( pb.left - cx, pb.top - cy ) ),
				nodeDist: nb ? Math.round( Math.hypot( nb.left + ( nb.width / 2 ) - cx, nb.top + ( nb.height / 2 ) - cy ) ) : null,
				body: body.toJSON(),
				node: nb ? nb.toJSON() : null,
				align: getComputedStyle( p.querySelector( ':scope > .rf-rd__body' ) ).textAlign,
				side: [ ...p.classList ].find( ( c ) => /--/.test( c ) ),
				opacity: Number( getComputedStyle( p ).opacity ),
				text: p.innerText.trim(),
			};
		} ),
		hubText: hub.innerText.trim(),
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
		const demo = page( 'Ring diagram', [
			box( 'rdbx001', [ diagram( 'rdca001', { intro: 'none' } ) ] ),
			box( 'rdbx002', [ diagram( 'rdma001', { intro: 'none', layout: 'markers' } ) ] ),
			{ id: 'rdspace', elType: 'container', settings: { min_height: { unit: 'px', size: 1400 } }, elements: [] },
			box( 'rdbx003', [ diagram( 'rdin001', { intro: 'draw' } ) ] ),
		] );

		// ---------------------------------------------------------------- desktop
		const ctx = await browser.newContext( { viewport: { width: 1300, height: 900 } } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
		await p.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 1200 );

		let m = await measure( p, 'rdca001' );
		check( 'cards', 'the hub has its container and five points sit around the ring (each about the ring\'s radius from the hub)', ! m.list && /Hub \(rdca001\)/.test( m.hubText ) && 5 === m.points.length && m.points.every( ( x ) => Math.abs( x.dist - ( m.ringW / 2 ) ) <= 4 ), JSON.stringify( m.points.map( ( x ) => x.dist ) ) + ' ring ' + m.ringW );
		check( 'cards', 'one arc per point, each in its own color', 5 === m.arcs.length && 5 === new Set( m.arcs ).size, m.arcs.join( ' ' ) );
		check( 'cards', 'every card has its width (270 px) around the ring', m.points.every( ( x ) => Math.abs( x.body.width - 270 ) <= 2 ), m.points.map( ( x ) => Math.round( x.body.width ) ).join( ' ' ) );
		check( 'cards', 'every point shows its own container', m.points.every( ( x, i ) => x.text.includes( `Point ${ i + 1 } (rdca001)` ) ) );
		check( 'cards', 'nothing is wider than the screen', m.overflow <= 1, String( m.overflow ) );
		await p.locator( '.refraction-element-rdca001' ).screenshot( { path: join( SHOTS, 'cards.png' ) } );

		// Pointing at a point lights its arc.
		await p.locator( '.refraction-element-rdca001 .rf-rd__point' ).nth( 1 ).locator( '.rf-rd__body' ).hover();
		await sleep( 600 );
		const lit = await p.evaluate( () => {
			const arcs = [ ...document.querySelectorAll( '.refraction-element-rdca001 .rf-rd__arc' ) ];
			return { op: arcs.map( ( a ) => Number( getComputedStyle( a ).opacity ) ), w: arcs.map( ( a ) => parseFloat( getComputedStyle( a ).strokeWidth ) ) };
		} );
		check( 'cards', 'pointing at a card lights its arc (wider) and dims the others', lit.w[ 1 ] > lit.w[ 0 ] && lit.op[ 1 ] > 0.9 && lit.op[ 0 ] < 0.6, JSON.stringify( lit ) );
		await p.mouse.move( 5, 5 );

		m = await measure( p, 'rdma001' );
		const left = m.points.find( ( x ) => 'rf-rd__point--left' === x.side );
		const right = m.points.find( ( x ) => 'rf-rd__point--right' === x.side );
		check( 'markers', 'every text has its width (270 px) beside its marker', m.points.every( ( x ) => Math.abs( x.body.width - 270 ) <= 2 ), m.points.map( ( x ) => Math.round( x.body.width ) ).join( ' ' ) );
		check( 'markers', 'every marker sits on the ring', m.points.every( ( x ) => Math.abs( x.nodeDist - ( m.ringW / 2 ) ) <= 4 ), JSON.stringify( m.points.map( ( x ) => x.nodeDist ) ) + ' ring ' + m.ringW );
		check( 'markers', 'the text is outside and faces away from the hub (right-aligned on the left, left-aligned on the right)', !! left && !! right && 'right' === left.align && 'left' === right.align && left.body.right <= left.node.left + 2 && right.body.left >= right.node.right - 2, JSON.stringify( { left, right } ) );
		await p.locator( '.refraction-element-rdma001' ).scrollIntoViewIfNeeded();
		await sleep( 300 );
		await p.locator( '.refraction-element-rdma001' ).screenshot( { path: join( SHOTS, 'markers.png' ) } );

		// The entrance.
		m = await measure( p, 'rdin001' );
		const hidden = m.points.every( ( x ) => x.opacity < 0.05 );
		await p.locator( '.refraction-element-rdin001' ).scrollIntoViewIfNeeded();
		await sleep( 2600 );
		m = await measure( p, 'rdin001' );
		check( 'entrance', 'the points are hidden until the diagram comes into view, then come in', hidden && m.points.every( ( x ) => x.opacity > 0.95 ), m.points.map( ( x ) => x.opacity ).join( ' ' ) );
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
		check( 'phone', 'cards: a list under the hub, no ring, every card nearly the whole width', m.list && ! m.ringShown && m.points.every( ( x ) => x.body.top >= m.hub.bottom - 1 && x.body.width >= 300 ), JSON.stringify( { hub: m.hub.bottom, pts: m.points.map( ( x ) => [ Math.round( x.body.top ), Math.round( x.body.width ) ] ) } ) );
		check( 'phone', 'cards: the list is in order, one under the other', m.points.every( ( x, i, all ) => 0 === i || x.body.top >= all[ i - 1 ].body.bottom - 1 ) );
		check( 'phone', 'nothing is wider than a phone screen', m.overflow <= 1, String( m.overflow ) );
		await ph.locator( '.refraction-element-rdca001' ).screenshot( { path: join( SHOTS, 'phone-cards.png' ) } );
		m = await measure( ph, 'rdma001' );
		check( 'phone', 'markers: each marker beside its text, down the list, the text left-aligned', m.list && m.points.every( ( x ) => x.node && x.node.right <= x.body.left + 1 && 'left' === x.align && x.body.top >= m.hub.bottom - 1 ), JSON.stringify( m.points.map( ( x ) => [ x.node && Math.round( x.node.right ), Math.round( x.body.left ), x.align ] ) ) );
		await ph.locator( '.refraction-element-rdma001' ).scrollIntoViewIfNeeded();
		await ph.locator( '.refraction-element-rdma001' ).screenshot( { path: join( SHOTS, 'phone-markers.png' ) } );
		await ph.locator( '.refraction-element-rdca001 .rf-rd__point' ).nth( 2 ).locator( '.rf-rd__body' ).tap();
		await sleep( 400 );
		check( 'phone', 'a tap lights the point', 1 === await ph.locator( '.refraction-element-rdca001 .rf-rd__point.is-lit' ).count() );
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

		let e = await measure( pv, 'rdca001' );
		check( 'edit mode', 'the preview draws the hub, its container and the five cards around the ring', /Hub \(rdca001\)/.test( e.hubText ) && 5 === e.points.length && e.points.every( ( x ) => Math.abs( x.dist - ( e.ringW / 2 ) ) <= 4 ) && e.points.every( ( x, i ) => x.text.includes( `Point ${ i + 1 }` ) ), JSON.stringify( e.points.map( ( x ) => [ x.dist, x.text ] ) ) );

		await set( 'rdca001', { layout: 'markers' } );
		e = await measure( pv, 'rdca001' );
		check( 'edit mode', 'Markers shows at once: a marker on the ring for each point', e.points.every( ( x ) => x.node && Math.abs( x.nodeDist - ( e.ringW / 2 ) ) <= 4 ), JSON.stringify( e.points.map( ( x ) => x.nodeDist ) ) );

		const before = e.points[ 0 ].node;
		await set( 'rdca001', { start: 0 } );
		e = await measure( pv, 'rdca001' );
		check( 'edit mode', 'a new start angle (0, on the right) moves the first point at once', e.points[ 0 ].node.top > before.top + 40 && /right/.test( e.points[ 0 ].side ), JSON.stringify( [ before, e.points[ 0 ].node, e.points[ 0 ].side ] ) );

		await set( 'rdca001', { arrange: 'list' } );
		e = await measure( pv, 'rdca001' );
		check( 'edit mode', 'Arrangement: a list shows at once', e.list && ! e.ringShown && e.points.every( ( x ) => x.body.top >= e.hub.bottom - 1 ) );
		await set( 'rdca001', { arrange: 'ring', layout: 'cards', start: '' } );

		// A new point is a point, not a copy of the hub.
		await ed.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'rdca001' ) } ) );
		await sleep( 900 );
		await ed.locator( '.refraction-control-items .refraction-repeater-add' ).click();
		await sleep( 2200 );
		e = await measure( pv, 'rdca001' );
		const added = e.points[ e.points.length - 1 ];
		check( 'edit mode', 'Add point: a sixth point around the ring, with a point\'s content (not the hub\'s)', 6 === e.points.length && /Point|Drop any widget/.test( added.text ) && ! /^5\b/.test( added.text ), JSON.stringify( added.text ) );

		const hubId = await ed.evaluate( () => refraction.getContainer( 'rdca001' ).children[ 0 ].id );
		await ed.evaluate( ( id ) => {
			$e.run( 'document/elements/create', { container: refraction.getContainer( id ), model: { elType: 'widget', widgetType: 'button', settings: { text: 'In the hub' } } } );
		}, hubId );
		await sleep( 1500 );
		e = await measure( pv, 'rdca001' );
		check( 'edit mode', 'a widget dropped into the hub\'s container shows in the hub', /In the hub/.test( e.hubText ), e.hubText );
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

		// A new Ring Diagram: the hub and five points.
		const created = await ed.evaluate( () => $e.run( 'document/elements/create', { container: refraction.getContainer( 'rdbx001' ), model: { elType: 'widget', widgetType: 'refraction-ring-diagram' } } ).id );
		await sleep( 2500 );
		const fresh = await ed.evaluate( ( id ) => {
			const c = refraction.getContainer( id );
			return { rows: c.settings.get( 'items' ).map( ( r ) => r.get( 'role' ) || 'point' ), children: c.children.length };
		}, created );
		check( 'edit mode', 'a new Ring Diagram starts with the hub and five points, each with its container', 6 === fresh.children && 'hub' === fresh.rows[ 0 ] && 5 === fresh.rows.filter( ( r ) => 'point' === r ).length, JSON.stringify( fresh ) );

		await ed.evaluate( ( id ) => $e.run( 'document/elements/select', { container: refraction.getContainer( id ) } ), created );
		await sleep( 900 );
		await ed.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
		await sleep( 500 );
		const titles = await ed.$$eval( '.refraction-control-type-section .refraction-section-title', ( els ) => els.filter( ( x ) => x.offsetParent ).map( ( x ) => x.textContent.trim() ) );
		await ed.click( '.refraction-control-section_effects' );
		await sleep( 600 );
		const first = await ed.evaluate( () => [ ...document.querySelectorAll( '#refraction-controls .refraction-control' ) ].filter( ( x ) => x.offsetParent && ! x.classList.contains( 'refraction-control-type-section' ) ).slice( 0, 2 ).map( ( x ) => x.className.match( /refraction-control-(rf_own_reveal_heading|intro)\b/ )?.[ 1 ] || '?' ) );
		check( 'edit mode', 'Style: Ring, Hub, Points, Reveal animation (its entrance first) and Hover animation', [ 'Ring', 'Hub', 'Points', 'Reveal animation', 'Hover animation' ].every( ( t ) => titles.includes( t ) ) && 'rf_own_reveal_heading,intro' === first.join(), `${ titles.join( '|' ) } / ${ first }` );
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

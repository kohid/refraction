#!/usr/bin/env node
/**
 * Hotspot containers and drag, Google Maps markers (0.182.0, SQLite test site, Chromium).
 *
 * On the site:
 * - a Hotspot saved before 0.182.0 (no containers) still shows its text tooltips, a click opens one;
 * - an item with "Container Instead Of Text" shows its own container (a heading in it) in the tooltip; the text item
 *   beside it still shows its text; a text tooltip has no container shown;
 * - Google Maps with three markers in Inverness: the map is pointed at them (ll / z, no Google pin), each marker sits
 *   where the Web Mercator sums put its point (checked against an independent sum), all inside the box; a click opens
 *   the name and address; a marker with no point is not shown; phone (390 px): still all inside, nothing wider than
 *   the screen.
 * In Edit Mode:
 * - the old Hotspot gets a container for each item; dragging a marker saves Horizontal / Vertical Position (desktop,
 *   then the phone's own); turning on "Container Instead Of Text" shows the container in the preview, editable;
 * - a new Hotspot starts with two containers;
 * - a marker's typed address is looked up and its Map Point filled (needs nominatim.openstreetmap.org or
 *   photon.komoot.io; reported as skipped when neither answers); dragging a marker saves the point under it.
 *
 * Usage: node scripts/check-hotspot-map.mjs [--site /tmp/rf-hs-site] [--port 8973] [--shots /tmp/hs-shots]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-hs-site' );
const PORT = arg( 'port', '8973' );
const SHOTS = arg( 'shots', '/tmp/hs-shots' );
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
const wp = ( args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8' } );
const near = ( a, b, d ) => Math.abs( a - b ) <= d;

let uid = 0;
const id = () => 'hs' + ( ++uid ).toString( 16 ).padStart( 5, '0' );
const IMAGE = `${ BASE }/wp-content/plugins/refraction/assets/images/placeholder.png`;
const spot = ( label, x, y, extra = {} ) => ( { _id: id(), label, marker_text: label.slice( -1 ), tooltip: `${ label } text`, side: 'top', x: { unit: '%', size: x }, y: { unit: '%', size: y }, ...extra } );
const section = ( elements, pad = '20' ) => ( { id: id(), elType: 'container', settings: { padding: { unit: 'px', top: '40', right: '20', bottom: '40', left: pad, isLinked: false } }, elements } );

function page( title, elements ) {
	const pid = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] ).trim();
	wp( [ 'post', 'meta', 'update', pid, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', pid, '--page_template=refraction_canvas' ] );
	return { id: pid, url: wp( [ 'post', 'list', '--post_type=page', `--post__in=${ pid }`, '--field=url' ] ).trim() };
}

// A Hotspot as saved before 0.182.0: items, no containers.
const OLD = { id: id(), elType: 'widget', widgetType: 'refraction-hotspot', settings: { image: { url: IMAGE, id: '' }, hotspots: [ spot( 'Point 1', 30, 40 ), spot( 'Point 2', 65, 60 ) ] }, elements: [] };
// One text item, one container item.
const BOXED_ITEMS = [ spot( 'Text 1', 25, 40 ), spot( 'Box 2', 60, 55, { tip_container: 'yes' } ) ];
const BOXED = { id: id(), elType: 'widget', widgetType: 'refraction-hotspot', settings: { image: { url: IMAGE, id: '' }, hotspots: BOXED_ITEMS }, elements: [
	{ id: id(), elType: 'container', settings: { _title: 'Hotspot #1', content_width: 'full' }, elements: [] },
	{ id: id(), elType: 'container', settings: { _title: 'Hotspot #2', content_width: 'full', padding: { unit: 'px', top: '16', right: '16', bottom: '16', left: '16', isLinked: true }, background_background: 'classic', background_color: '#FFFFFF' }, elements: [
		{ id: id(), elType: 'widget', widgetType: 'heading', settings: { title: 'Inside the container', header_size: 'h4' }, elements: [] },
	] },
] };
// Inverness: Café 1668 (86 Church Street), Raigmore Community Centre, Murray Road (Smithton); and one not found.
const MARKERS = [
	{ _id: id(), label: 'Café 1668', address: '86 Church Street', geo: '57.4799672, -4.2278145', geo_for: '86 Church Street' },
	{ _id: id(), label: 'Inverness Vineyard', address: 'Raigmore Community Centre, 125 Ashton Road', geo: '57.4777548, -4.1915655', geo_for: 'Raigmore Community Centre, 125 Ashton Road' },
	{ _id: id(), label: 'Smithton Free Church', address: 'Murray Road, Smithton', geo: '57.4792355, -4.1473871', geo_for: 'Murray Road, Smithton' },
	{ _id: id(), label: 'Nowhere', address: 'Behind the bottle greenhouse', geo: '', geo_for: 'Behind the bottle greenhouse' },
];
const MAP = { id: id(), elType: 'widget', widgetType: 'google_maps', settings: { address: 'Inverness', zoom: { size: 13 }, height: { unit: 'px', size: 460 }, markers: MARKERS }, elements: [] };

/** Where a point lands in a W × H box showing view (an independent sum: tiles of 256 px at zoom 0). */
const expected = ( lat, lng, view, W, H ) => {
	const merc = ( la, ln ) => {
		const s = Math.sin( la * Math.PI / 180 );
		return [ ( ln + 180 ) / 360 * 256, ( 0.5 - Math.log( ( 1 + s ) / ( 1 - s ) ) / ( 4 * Math.PI ) ) * 256 ];
	};
	const [ x, y ] = merc( lat, lng );
	const [ cx, cy ] = merc( view.lat, view.lng );
	const k = 2 ** view.zoom;
	return [ W / 2 + ( x - cx ) * k, H / 2 + ( y - cy ) * k ];
};

const mapState = ( p ) => p.evaluate( () => {
	const map = document.querySelector( '.rf-gmap' );
	const r = map.getBoundingClientRect();
	const src = map.querySelector( 'iframe' ).getAttribute( 'src' );
	const m = /ll=(-?[\d.]+),(-?[\d.]+)&z=(\d+)/.exec( src ) || [];
	return {
		W: map.clientWidth, H: map.clientHeight, src,
		view: { lat: +m[ 1 ], lng: +m[ 2 ], zoom: +m[ 3 ] },
		layerCovers: ( () => {
			const l = map.querySelector( '.rf-gmap__layer' ).getBoundingClientRect();
			return Math.round( l.width ) === Math.round( r.width ) && Math.round( l.height ) === Math.round( r.height );
		} )(),
		points: [ ...map.querySelectorAll( '.refraction-hotspot__point' ) ].map( ( pt ) => {
			const b = pt.querySelector( '.refraction-hotspot__marker' ).getBoundingClientRect();
			return { shown: getComputedStyle( pt ).display !== 'none', lat: +pt.dataset.lat, lng: +pt.dataset.lng, x: b.left + b.width / 2 - r.left, y: b.top + b.height / 2 - r.top };
		} ),
		overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
	};
} );

( async () => {
	mkdirSync( SHOTS, { recursive: true } );
	const pOld = page( 'Hotspot old', [ section( [ OLD ] ) ] );
	const pBoxed = page( 'Hotspot boxed', [ section( [ BOXED ] ) ] );
	const pMap = page( 'Map markers', [ section( [ MAP ] ) ] );
	const browser = await chromium.launch( existsSync( '/opt/pw-browsers/chromium' ) ? { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } : {} );

	try {
		// ---------------------------------------------------------------- site
		const p = await browser.newPage( { viewport: { width: 1280, height: 900 } } );
		await p.goto( pOld.url );
		await p.click( '.refraction-hotspot__point >> nth=0 >> .refraction-hotspot__marker' );
		const old = await p.evaluate( () => {
			const tip = document.querySelector( '.refraction-hotspot__point .refraction-hotspot__tip' );
			return { open: ! tip.hidden, text: tip.textContent.trim(), slots: document.querySelectorAll( '.refraction-hotspot__slot' ).length };
		} );
		check( 'site', 'a Hotspot saved before 0.182.0 shows its text tooltip on click', old.open && /Point 1 text/.test( old.text ) && 0 === old.slots, JSON.stringify( old ) );

		await p.goto( pBoxed.url );
		await p.click( '.refraction-hotspot__point >> nth=1 >> .refraction-hotspot__marker' );
		await p.waitForTimeout( 200 );
		const boxed = await p.evaluate( () => {
			const pts = document.querySelectorAll( '.refraction-hotspot__point' );
			const tip = pts[ 1 ].querySelector( '.refraction-hotspot__tip' );
			const head = tip.querySelector( '.e-con .refraction-heading-title, .e-con h4' );
			return { open: ! tip.hidden, box: tip.classList.contains( 'refraction-hotspot__tip--box' ), heading: head ? head.textContent.trim() : '', headShown: head ? head.getBoundingClientRect().height > 0 : false, bg: getComputedStyle( tip ).backgroundColor, textTip: pts[ 0 ].querySelector( '.refraction-hotspot__tip' ).textContent.trim(), textSlot: !! pts[ 0 ].querySelector( '.refraction-hotspot__slot' ) };
		} );
		check( 'site', 'a "Container Instead Of Text" item shows its own container in the tooltip', boxed.open && boxed.box && 'Inside the container' === boxed.heading && boxed.headShown && 'rgba(0, 0, 0, 0)' === boxed.bg, JSON.stringify( boxed ) );
		check( 'site', 'the text item beside it keeps its text and no container', /Text 1 text/.test( boxed.textTip ) && ! boxed.textSlot, JSON.stringify( boxed ) );
		await p.locator( '.refraction-hotspot' ).screenshot( { path: join( SHOTS, 'hotspot-container-desktop.png' ) } );

		await p.goto( pMap.url );
		await p.waitForTimeout( 2500 );
		const m1 = await mapState( p );
		const shown = m1.points.filter( ( pt ) => pt.shown );
		const offBy = shown.map( ( pt ) => {
			const [ ex, ey ] = expected( pt.lat, pt.lng, m1.view, m1.W, m1.H );
			return Math.hypot( ex - pt.x, ey - pt.y );
		} );
		check( 'site', 'the map is pointed at the markers (centre and zoom, no Google pin)', /maps\.google\.com\/maps\?ll=/.test( m1.src ) && ! /[?&]q=/.test( m1.src ) && m1.view.zoom >= 11 && m1.view.zoom <= 16, m1.src );
		check( 'site', 'each marker sits on its point (Web Mercator, within 1.5 px)', 3 === shown.length && offBy.every( ( d ) => d < 1.5 ), JSON.stringify( { offBy, view: m1.view } ) );
		check( 'site', 'every marker is inside the map, the layer covers the map', shown.every( ( pt ) => pt.x > 10 && pt.y > 10 && pt.x < m1.W - 10 && pt.y < m1.H - 10 ) && m1.layerCovers, JSON.stringify( m1.points ) );
		check( 'site', 'a marker with no point is not shown', ! m1.points[ 3 ].shown, JSON.stringify( m1.points[ 3 ] ) );
		const hits = await p.evaluate( () => {
			const r = document.querySelector( '.rf-gmap' ).getBoundingClientRect();
			const at = ( x, y ) => document.elementFromPoint( r.left + x, r.top + y )?.tagName;
			return { corner: at( 40, 25 ), middle: at( r.width / 2, r.height - 30 ) };
		} );
		check( 'site', 'the map cannot be moved, but Google\'s "Open in Maps" corner stays clickable', 'IFRAME' === hits.corner && 'DIV' === hits.middle, JSON.stringify( hits ) );
		await p.click( '.rf-gmap .refraction-hotspot__point >> nth=0 >> .refraction-hotspot__marker' );
		const tip = await p.evaluate( () => {
			const t = document.querySelector( '.rf-gmap .refraction-hotspot__tip' );
			return { open: ! t.hidden, name: t.querySelector( '.rf-gmap__name' )?.textContent, address: t.querySelector( '.rf-gmap__address' )?.textContent };
		} );
		check( 'site', 'a click opens the marker\'s name and address', tip.open && 'Café 1668' === tip.name && '86 Church Street' === tip.address, JSON.stringify( tip ) );
		await p.waitForTimeout( 1500 );
		await p.locator( '.rf-gmap' ).screenshot( { path: join( SHOTS, 'map-desktop.png' ) } );

		const phone = await browser.newPage( { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } );
		await phone.goto( pMap.url );
		await phone.waitForTimeout( 2500 );
		const m2 = await mapState( phone );
		const shown2 = m2.points.filter( ( pt ) => pt.shown );
		const off2 = shown2.map( ( pt ) => {
			const [ ex, ey ] = expected( pt.lat, pt.lng, m2.view, m2.W, m2.H );
			return Math.hypot( ex - pt.x, ey - pt.y );
		} );
		check( 'phone', 'the map fits the markers again for the narrow box (all inside, on their points)', 3 === shown2.length && off2.every( ( d ) => d < 1.5 ) && shown2.every( ( pt ) => pt.x > 0 && pt.x < m2.W ) && m2.view.zoom <= m1.view.zoom, JSON.stringify( { off2, v: m2.view, W: m2.W } ) );
		await phone.tap( '.rf-gmap .refraction-hotspot__point >> nth=1 >> .refraction-hotspot__marker' );
		await phone.waitForTimeout( 300 );
		const ptip = await phone.evaluate( () => {
			const t = document.querySelectorAll( '.rf-gmap .refraction-hotspot__tip' )[ 1 ];
			const r = t.getBoundingClientRect();
			return { open: ! t.hidden, left: r.left, right: r.right, vw: window.innerWidth };
		} );
		check( 'phone', 'a tap opens the tooltip, inside the screen; nothing wider than the screen', ptip.open && ptip.left >= -1 && ptip.right <= ptip.vw + 1 && ! m2.overflow, JSON.stringify( { ptip, overflow: m2.overflow } ) );
		await phone.waitForTimeout( 1500 );
		await phone.screenshot( { path: join( SHOTS, 'map-phone.png' ) } );

		// Always visible: every tooltip kept inside the map once the markers are placed.
		const pAlways = page( 'Map markers always', [ section( [ { ...MAP, id: id(), settings: { ...MAP.settings, markers_trigger: 'always' } } ] ) ] );
		await phone.goto( pAlways.url );
		await phone.waitForTimeout( 2000 );
		const always = await phone.evaluate( () => {
			const r = document.querySelector( '.rf-gmap' ).getBoundingClientRect();
			return [ ...document.querySelectorAll( '.rf-gmap .refraction-hotspot__point:not(.is-unplaced) .refraction-hotspot__tip' ) ].map( ( t ) => {
				const b = t.getBoundingClientRect();
				return [ Math.round( b.left - r.left ), Math.round( r.right - b.right ) ];
			} );
		} );
		check( 'phone', 'always-visible tooltips stay inside the map', 3 === always.length && always.every( ( [ l, rr ] ) => l >= -1 && rr >= -1 ), JSON.stringify( always ) );

		await phone.goto( pBoxed.url );
		await phone.tap( '.refraction-hotspot__point >> nth=1 >> .refraction-hotspot__marker' );
		await phone.waitForTimeout( 300 );
		const pbox = await phone.evaluate( () => ( { overflow: document.documentElement.scrollWidth > window.innerWidth + 1, open: ! document.querySelectorAll( '.refraction-hotspot__tip' )[ 1 ].hidden } ) );
		check( 'phone', 'Hotspot container tooltip opens on tap, nothing wider than the screen', pbox.open && ! pbox.overflow, JSON.stringify( pbox ) );
		await phone.screenshot( { path: join( SHOTS, 'hotspot-phone.png' ) } );

		// ---------------------------------------------------------------- editor
		const e = await browser.newPage( { viewport: { width: 1500, height: 1000 } } );
		await e.goto( `${ BASE }/wp-login.php` );
		await e.fill( '#user_login', 'admin' );
		await e.fill( '#user_pass', 'admin' );
		await Promise.all( [ e.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), e.click( '#wp-submit' ) ] );

		const openEditor = async ( pid ) => {
			await e.goto( `${ BASE }/wp-admin/post.php?post=${ pid }&action=refraction`, { timeout: 120000 } );
			await e.waitForFunction( () => window.refraction && window.$e && refraction.documents?.getCurrent() && document.querySelector( '.refraction-panel-category, #refraction-panel-elements' ), null, { timeout: 120000 } );
			await e.waitForTimeout( 2500 );
			return e.frameLocator( '#refraction-preview-iframe' );
		};

		let frame = await openEditor( pOld.id );
		const padded = await e.evaluate( ( wid ) => {
			const c = refraction.getContainer( wid );
			return { items: c.repeaters.hotspots.children.length, children: c.children.length, types: c.children.map( ( ch ) => ch.model.get( 'elType' ) ).join( ',' ) };
		}, OLD.id );
		check( 'editor', 'a Hotspot saved without containers gets one for each item', 2 === padded.items && 2 === padded.children && 'container,container' === padded.types, JSON.stringify( padded ) );

		// Drag the first marker 120 px right and 60 px down.
		const marker = frame.locator( `.refraction-element-${ OLD.id } .refraction-hotspot__marker` ).first();
		const box = await marker.boundingBox();
		const imgBox = await frame.locator( `.refraction-element-${ OLD.id } .refraction-hotspot` ).boundingBox();
		await e.mouse.move( box.x + box.width / 2, box.y + box.height / 2 );
		await e.mouse.down();
		for ( let i = 1; i <= 12; i++ ) {
			await e.mouse.move( box.x + box.width / 2 + i * 10, box.y + box.height / 2 + i * 5 );
			await e.waitForTimeout( 20 );
		}
		await e.mouse.up();
		await e.waitForTimeout( 800 );
		const moved = await e.evaluate( ( wid ) => {
			const row = refraction.getContainer( wid ).repeaters.hotspots.children[ 0 ];
			return { x: row.settings.get( 'x' ), y: row.settings.get( 'y' ) };
		}, OLD.id );
		const wantX = 30 + 120 / imgBox.width * 100;
		const wantY = 40 + 60 / imgBox.height * 100;
		check( 'editor', 'dragging a marker saves its Horizontal / Vertical Position (%)', '%' === moved.x.unit && near( moved.x.size, wantX, 1 ) && near( moved.y.size, wantY, 1.5 ), JSON.stringify( { moved, wantX, wantY } ) );
		const placedAt = await frame.locator( `.refraction-element-${ OLD.id } .refraction-hotspot__point` ).first().evaluate( ( el ) => [ el.offsetLeft, el.offsetTop, el.closest( '.refraction-hotspot' ).clientWidth ] );
		check( 'editor', 'and the marker stays where it was dropped', near( placedAt[ 0 ], placedAt[ 2 ] * wantX / 100, 4 ), JSON.stringify( placedAt ) );

		await e.evaluate( () => refraction.changeDeviceMode( 'mobile' ) );
		await e.waitForTimeout( 1500 );
		const mBox = await frame.locator( `.refraction-element-${ OLD.id } .refraction-hotspot__marker` ).nth( 1 ).boundingBox();
		await e.mouse.move( mBox.x + mBox.width / 2, mBox.y + mBox.height / 2 );
		await e.mouse.down();
		for ( let i = 1; i <= 8; i++ ) {
			await e.mouse.move( mBox.x + mBox.width / 2 - i * 5, mBox.y + mBox.height / 2 );
			await e.waitForTimeout( 20 );
		}
		await e.mouse.up();
		await e.waitForTimeout( 800 );
		const mob = await e.evaluate( ( wid ) => {
			const row = refraction.getContainer( wid ).repeaters.hotspots.children[ 1 ];
			return { x: row.settings.get( 'x' ), xm: row.settings.get( 'x_mobile' ) };
		}, OLD.id );
		check( 'editor', 'on the phone view a drag saves the phone\'s own position', 65 === mob.x.size && mob.xm && mob.xm.size < 65, JSON.stringify( mob ) );
		await e.evaluate( () => refraction.changeDeviceMode( 'desktop' ) );
		await e.waitForTimeout( 1200 );

		// Turn the second item into a container tooltip.
		await e.evaluate( ( wid ) => {
			const row = refraction.getContainer( wid ).repeaters.hotspots.children[ 1 ];
			$e.run( 'document/elements/settings', { container: row, settings: { tip_container: 'yes' } } );
		}, OLD.id );
		await e.waitForTimeout( 1200 );
		await frame.locator( `.refraction-element-${ OLD.id } .refraction-hotspot__marker` ).nth( 1 ).click();
		await e.waitForTimeout( 500 );
		const edBox = await frame.locator( `.refraction-element-${ OLD.id }` ).evaluate( ( el ) => {
			const tip = el.querySelectorAll( '.refraction-hotspot__tip' )[ 1 ];
			const con = tip.querySelector( '.refraction-hotspot__slot > .e-con' );
			const r = con ? con.getBoundingClientRect() : { width: 0, height: 0 };
			return { open: ! tip.hidden, box: tip.classList.contains( 'refraction-hotspot__tip--box' ), container: !! con, editable: !! con?.classList.contains( 'refraction-element' ), w: r.width, h: r.height, firstSlotHidden: getComputedStyle( el.querySelector( '.refraction-hotspot__slot' ) ).display };
		} );
		check( 'editor', '"Container Instead Of Text" shows the marker\'s container in the preview tooltip, editable', edBox.open && edBox.box && edBox.container && edBox.editable && edBox.w > 50 && edBox.h > 20, JSON.stringify( edBox ) );
		check( 'editor', 'a text tooltip keeps its container hidden', 'none' === edBox.firstSlotHidden, JSON.stringify( edBox ) );
		await e.evaluate( ( wid ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( wid ), settings: { trigger: 'click' } } ), OLD.id );
		await e.waitForTimeout( 900 );
		const stillOpen = await frame.locator( `.refraction-element-${ OLD.id }` ).evaluate( ( el ) => ! el.querySelectorAll( '.refraction-hotspot__tip' )[ 1 ].hidden );
		check( 'editor', 'the open tooltip stays open when the widget is drawn again', stillOpen );
		await frame.locator( `.refraction-element-${ OLD.id }` ).screenshot( { path: join( SHOTS, 'editor-hotspot.png' ) } );

		const made = await e.evaluate( ( sid ) => {
			const holder = refraction.getContainer( sid );
			const el = $e.run( 'document/elements/create', { container: holder, model: { elType: 'widget', widgetType: 'refraction-hotspot' } } );
			return { items: el.repeaters.hotspots.children.length, children: el.children.length };
		}, ( await e.evaluate( () => refraction.documents.getCurrent().container.children[ 0 ].id ) ) );
		check( 'editor', 'a new Hotspot starts with two markers, each with its container', 2 === made.items && 2 === made.children, JSON.stringify( made ) );
		await e.evaluate( () => $e.run( 'document/save/update', { force: true } ) );
		await e.waitForTimeout( 2500 );

		// The saved page: the container tooltip on the site.
		const after = await browser.newPage( { viewport: { width: 1280, height: 900 } } );
		await after.goto( pOld.url );
		await after.click( '.refraction-hotspot__point >> nth=1 >> .refraction-hotspot__marker' );
		const savedBox = await after.evaluate( () => ( { box: !! document.querySelector( '.refraction-hotspot__tip--box .e-con' ), left: document.querySelector( '.refraction-hotspot__point' ).style.left } ) );
		check( 'site', 'after saving: the converted item shows its container on the site', savedBox.box, JSON.stringify( savedBox ) );

		// Map markers in Edit Mode.
		frame = await openEditor( pMap.id );
		// The map's Location is looked up first ("Finding 1 address"), then the marker not found is named.
		await frame.locator( '.rf-gmap__status' ).filter( { hasText: 'Nowhere' } ).waitFor( { timeout: 30000 } ).catch( () => {} );
		const mapEd = await frame.locator( '.rf-gmap' ).evaluate( ( el ) => ( { editing: el.querySelector( '.rf-gmap__layer' ).classList.contains( 'refraction-hotspot--editing' ), unplacedShown: getComputedStyle( el.querySelectorAll( '.refraction-hotspot__point' )[ 3 ] ).display !== 'none' && Math.abs( el.querySelectorAll( '.refraction-hotspot__point' )[ 3 ].offsetLeft - el.clientWidth / 2 ) < 30, status: el.querySelector( '.rf-gmap__status' )?.textContent || '' } ) );
		check( 'editor', 'the map shows a marker not found at the bottom middle, and names it', mapEd.editing && mapEd.unplacedShown && /Nowhere/.test( mapEd.status ), JSON.stringify( mapEd ) );

		await e.evaluate( ( wid ) => {
			const c = refraction.getContainer( wid );
			$e.run( 'document/repeater/insert', { container: c, name: 'markers', model: { label: 'Free North Church', address: '7 Bank Street' } } );
		}, MAP.id );
		let geo = '';
		for ( let i = 0; i < 25 && ! geo; i++ ) {
			await e.waitForTimeout( 1000 );
			geo = await e.evaluate( ( wid ) => {
				const rows = refraction.getContainer( wid ).repeaters.markers.children;
				const row = rows[ rows.length - 1 ];
				return row.settings.get( 'geo_for' ) === '7 Bank Street' ? ( row.settings.get( 'geo' ) || 'not found' ) : '';
			}, MAP.id );
		}
		if ( 'not found' === geo || ! geo ) {
			console.log( `skip  editor / a typed address is found on the map (lookup answered: ${ geo || 'nothing' }; needs nominatim.openstreetmap.org or photon.komoot.io)` );
		} else {
			const [ lat, lng ] = geo.split( ',' ).map( Number );
			check( 'editor', 'a typed address is looked up and its Map Point filled (7 Bank Street, Inverness)', near( lat, 57.48, 0.03 ) && near( lng, -4.226, 0.03 ), geo );
		}

		await e.waitForTimeout( 1500 );
		// The middle marker: the editor's panel lies over the left of the preview, where the first one is.
		const mk = frame.locator( '.rf-gmap .refraction-hotspot__marker' ).nth( 1 );
		const mb = await mk.boundingBox();
		const beforeGeo = await e.evaluate( ( wid ) => refraction.getContainer( wid ).repeaters.markers.children[ 1 ].settings.get( 'geo' ), MAP.id );
		await e.mouse.move( mb.x + mb.width / 2, mb.y + mb.height / 2 );
		await e.mouse.down();
		for ( let i = 1; i <= 10; i++ ) {
			await e.mouse.move( mb.x + mb.width / 2 + i * 6, mb.y + mb.height / 2 + i * 3 );
			await e.waitForTimeout( 20 );
		}
		await e.mouse.up();
		await e.waitForTimeout( 900 );
		const afterGeo = await e.evaluate( ( wid ) => {
			const row = refraction.getContainer( wid ).repeaters.markers.children[ 1 ];
			return { geo: row.settings.get( 'geo' ), geoFor: row.settings.get( 'geo_for' ) };
		}, MAP.id );
		const [ la0, ln0 ] = beforeGeo.split( ',' ).map( Number );
		const [ la1, ln1 ] = String( afterGeo.geo ).split( ',' ).map( Number );
		check( 'editor', 'dragging a map marker saves the point under it (east and south of where it was)', ln1 > ln0 && la1 < la0 && MARKERS[ 1 ].address === afterGeo.geoFor, JSON.stringify( { beforeGeo, afterGeo } ) );
		await e.waitForTimeout( 1500 );
		await frame.locator( '.rf-gmap' ).screenshot( { path: join( SHOTS, 'editor-map.png' ) } );
	} finally {
		await browser.close();
	}

	console.log( failures ? `\n${ failures } failed` : '\nall passed' );
	process.exit( failures ? 1 : 0 );
} )();

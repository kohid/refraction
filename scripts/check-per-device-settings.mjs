#!/usr/bin/env node
/**
 * Settings per screen size (0.215.0), SQLite test site, Chromium.
 * - Typography (and every popover group) of a part opens with its settings on phones and tablets, in every widget; a
 *   size typed there shows in the preview at that size only.
 * - Pin Board > Space Between Notes: Rows and Columns, per screen size; a page saved with one number keeps its look.
 * - Device Showcase and Floating Container: Card Motion, Floating and Slideshow per screen size, on the site, on a
 *   resize and in Edit Mode; Size At The Front; a motion or a switch turned off on phones only.
 *
 * Usage: node scripts/check-per-device-settings.mjs --site DIR --port N [--shots DIR]   (the server must be running)
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-pd-site' );
const PORT = arg( 'port', '8990' );
const SHOTS = arg( 'shots', '/tmp/per-device-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass ? '' : ` -- ${ JSON.stringify( evidence )?.slice( 0, 700 ) }` }` );
};
const wp = ( args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', ...args ], { encoding: 'utf8' } ).trim();
const near = ( a, b, d = 2 ) => Math.abs( a - b ) <= d;
const px = ( size ) => ( { unit: 'px', size, sizes: [] } );

let uid = 0;
const id = () => 'pd' + ( ++uid ).toString( 16 ).padStart( 5, '0' );
const widget = ( wid, type, settings = {}, elements = [] ) => ( { id: wid, elType: 'widget', widgetType: type, settings, elements } );
const box = ( settings, elements ) => ( { id: id(), elType: 'container', settings, elements } );
const item = ( title, settings = {} ) => ( { ...box( { _title: title, content_width: 'full', ...settings }, [ widget( id(), 'heading', { title, header_size: 'h4' } ) ] ), isInner: true } );
function page( title, elements ) {
	const pid = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--page_template=refraction_canvas', '--porcelain' ] );
	wp( [ 'eval', `foreach ( json_decode( base64_decode( '${ Buffer.from( JSON.stringify( { _refraction_edit_mode: 'builder', _refraction_template_type: 'wp-page', _refraction_data: JSON.stringify( elements ) } ) ).toString( 'base64' ) }' ), true ) as $k => $v ) { update_post_meta( ${ pid }, $k, wp_slash( $v ) ); }` ] );
	return { id: pid, url: `${ BASE }/?page_id=${ pid }` };
}

const rows = ( n ) => Array.from( { length: n }, ( x, i ) => ( { _id: id(), item_title: `Item ${ i + 1 }` } ) );
const cards = () => [ [ -22, 12 ], [ 72, 38 ], [ -14, 70 ] ].map( ( [ x, y ], i ) => item( `Card ${ i + 1 }`, { position: 'absolute', width: px( 130 ), _offset_x: { unit: '%', size: x }, _offset_y: { unit: '%', size: y }, background_background: 'classic', background_color: '#ffffff' } ) );
const slides = [ 1, 2, 3 ].map( ( n ) => ( { _id: id(), slide_title: `Slide ${ n }` } ) );
const showcase = ( wid, settings ) => widget( wid, 'refraction-device-showcase', { items: rows( 3 ), slides, ...settings }, cards() );
const board = ( wid, settings ) => widget( wid, 'refraction-pin-board', { items: rows( 6 ), hover: '', tilt_strength: px( 0 ), tilt_strength_mobile: px( 0 ), ...settings }, Array.from( { length: 6 }, ( x, i ) => item( `Note ${ i + 1 }` ) ) );
const wrap = ( ...elements ) => box( { padding: { unit: 'px', top: '60', right: '16', bottom: '60', left: '16', isLinked: false } }, elements );

/** The space between the notes: across (first two in a row) and down (first two in a column). */
const gaps = ( root, wid ) => root.evaluate( ( w ) => {
	const notes = [ ...document.querySelectorAll( `[data-id="${ w }"] .rf-pb__note` ) ].map( ( n ) => ( { l: n.offsetLeft, t: n.offsetTop, r: n.offsetLeft + n.offsetWidth, h: n.offsetHeight } ) );
	const down = notes.find( ( n ) => n.l === notes[ 0 ].l && n.t > notes[ 0 ].t );
	const across = notes.find( ( n ) => n.t === notes[ 0 ].t && n.l > notes[ 0 ].l );
	// Rows are as tall as their tallest note: all notes here are the same.
	return { row: down ? Math.round( down.t - notes[ 0 ].t - notes[ 0 ].h ) : null, col: across ? Math.round( across.l - notes[ 0 ].r ) : null };
}, wid );

/** What the cards do over a while: the scales seen, how far they move, how far from the device's middle. */
const watch = ( root, wid, ms = 1500 ) => root.evaluate( async ( [ w, time ] ) => {
	const el = document.querySelector( `[data-id="${ w }"]` );
	const items = [ ...el.querySelector( '.rf-fc' ).children ].filter( ( c ) => c.classList.contains( 'e-con' ) );
	const v = ( c, name ) => parseFloat( c.style.getPropertyValue( name ) );
	const out = { min: 9, max: 0, x: [], fy: [], cls: el.querySelector( '.rf-ds' )?.className || '' };
	const end = performance.now() + time;
	while ( performance.now() < end ) {
		for ( const c of items ) {
			const s = v( c, '--rf-ds-ms' );
			if ( s ) {
				out.min = Math.min( out.min, s );
				out.max = Math.max( out.max, s );
			}
		}
		out.x.push( v( items[ 0 ], '--rf-ds-mx' ) );
		out.fy.push( v( items[ 0 ], '--rf-fc-y' ) );
		await new Promise( ( r ) => setTimeout( r, 30 ) );
	}
	const span = ( list ) => ( list.some( Number.isFinite ) ? Math.max( ...list.filter( Number.isFinite ) ) - Math.min( ...list.filter( Number.isFinite ) ) : 0 );
	const device = el.querySelector( '.rf-ds__device' );
	return { min: out.min, max: out.max, moves: span( out.x ), floats: span( out.fy ), cls: out.cls, w: device?.offsetWidth };
}, [ wid, ms ] );

async function main() {
	mkdirSync( SHOTS, { recursive: true } );

	// The motion of a live page (its own values), then settings of its own for phones.
	const orbit = { card_motion: 'orbit', motion_ring_size: px( 190 ), motion_tilt: px( 60 ), motion_back_size: px( 40 ), motion_pause_hover: '', motion_turn: px( 4 ), layout: 'free', layout_tablet: 'free', layout_mobile: 'free', float_distance: px( 6 ), float_duration: px( 1 ) };
	const site = page( 'Per device: site', [
		wrap( widget( 'pdtype1', 'content-text', { hd_typography_typography: 'custom', hd_typography_font_size: px( 40 ), hd_typography_font_size_mobile: px( 21 ) } ) ),
		wrap( board( 'pdnew01', { layout: 'grid', layout_mobile: 'grid', columns: 3, columns_mobile: 2, gap: { unit: 'px', column: '50', row: '20', isLinked: false }, gap_mobile: { unit: 'px', column: '10', row: '34', isLinked: false } } ) ),
		wrap( board( 'pdold01', { layout: 'grid', columns: 3, columns_mobile: 2, gap: px( 60 ) } ) ),
		wrap( board( 'pdold02', { layout: 'grid', columns: 3, columns_mobile: 2, gap_mobile: px( 14 ) } ) ),
		wrap( showcase( 'pdorb01', orbit ) ),
		wrap( showcase( 'pdorb02', { ...orbit, motion_front_size: px( 120 ), motion_ring_size_mobile: px( 90 ), motion_back_size_mobile: px( 30 ), motion_front_size_mobile: px( 60 ), float_mobile: 'none', dots_mobile: 'no', arrows_mobile: 'yes', change_mobile: 'fade', device_float: 'yes', device_float_mobile: 'no' } ) ),
		wrap( showcase( 'pdorb03', { ...orbit, card_motion_mobile: 'none', autoplay: '', dots: '', dots_mobile: 'yes' } ) ),
		wrap( widget( 'pdfloat', 'refraction-floating-container', { items: rows( 3 ), layout_mobile: 'free', float_distance: px( 20 ), float_duration: px( 1 ), float_distance_mobile: px( 4 ) }, cards() ) ),
	] );
	const edit = page( 'Per device: editor', [
		wrap( widget( 'pdtext1', 'content-text', {} ) ),
		wrap( board( 'pdedpb1', { layout: 'grid', layout_mobile: 'grid', columns_mobile: 2, gap: px( 60 ) } ) ),
		wrap( showcase( 'pdedds1', { ...orbit, autoplay: '' } ) ),
	] );

	const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
	const errors = [];

	const onSite = async () => {
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 900 } } );
		const pg = await ctx.newPage();
		pg.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await pg.goto( site.url, { waitUntil: 'load' } );
		await pg.waitForTimeout( 600 );
		const seen = async ( wid, ms ) => {
			await pg.evaluate( ( w ) => document.querySelector( `[data-id="${ w }"]` ).scrollIntoView( { block: 'center', behavior: 'instant' } ), wid );
			await pg.waitForTimeout( 350 );
			return watch( pg, wid, ms );
		};
		const nav = ( wid ) => pg.evaluate( ( w ) => {
			const shown = ( sel ) => [ ...document.querySelectorAll( `[data-id="${ w }"] ${ sel }` ) ].filter( ( n ) => n.offsetParent && n.offsetHeight ).length;
			return { dots: shown( '.rf-ds__dot' ), arrows: shown( '.rf-ds__arrow' ), room: parseFloat( getComputedStyle( document.querySelector( `[data-id="${ w }"] .rf-fc` ) ).bottom ), bob: getComputedStyle( document.querySelector( `[data-id="${ w }"] .rf-ds__device` ) ).animationName };
		}, wid );

		const type = () => pg.evaluate( () => getComputedStyle( document.querySelector( '[data-id="pdtype1"] .refraction-heading-title' ) ).fontSize );
		const typeWide = await type();

		let g = await gaps( pg, 'pdnew01' );
		check( 'pin board', 'desktop: Rows 20, Columns 50', 20 === g.row && 50 === g.col, g );
		g = await gaps( pg, 'pdold01' );
		check( 'pin board', 'saved with one number (60): both ways 60, as before', 60 === g.row && 60 === g.col, g );
		g = await gaps( pg, 'pdold02' );
		check( 'pin board', 'never set on desktop: both ways 36, as before', 36 === g.row && 36 === g.col, g );

		let m = await seen( 'pdorb01', 4300 );
		check( 'card motion', 'desktop: a saved orbit goes from 40% at the back to 100% in front', near( m.min, 0.4, 0.03 ) && near( m.max, 1, 0.02 ), m );
		const wide = m.moves;
		m = await seen( 'pdorb02', 4300 );
		check( 'card motion', 'Size At The Front 120%', near( m.max, 1.2, 0.03 ) && near( m.min, 0.4, 0.03 ), m );
		check( 'floating', 'the cards float on desktop', m.floats > 8, m );
		let n = await nav( 'pdorb02' );
		check( 'slideshow', 'desktop: dots, no arrows, the slide change, the device floats', 3 === n.dots && 0 === n.arrows && /rf-ds--change-slide/.test( m.cls ) && 'rf-ds-bob' === n.bob, { n, m } );
		n = await nav( 'pdorb03' );
		check( 'slideshow', 'desktop: Dots off leaves no dots and no room for them', 0 === n.dots && 0 === n.room, n );
		m = await seen( 'pdfloat', 1200 );
		check( 'floating', 'Floating Container: 20px each way on desktop', near( m.floats, 40, 6 ), m );

		// The same page made narrower, without loading it again (a phone turned, a window resized).
		await pg.setViewportSize( { width: 390, height: 844 } );
		await pg.waitForTimeout( 900 );
		check( 'typography', 'the site: a heading 40px on desktop, 21px on phones', '40px' === typeWide && '21px' === await type(), [ typeWide, await type() ] );
		g = await gaps( pg, 'pdnew01' );
		check( 'pin board', 'phone: Rows 34, Columns 10', 34 === g.row && 10 === g.col, g );
		g = await gaps( pg, 'pdold01' );
		check( 'pin board', 'phone, saved with one number on desktop: the phone\'s 28 both ways, as before', 28 === g.row && 28 === g.col, g );
		g = await gaps( pg, 'pdold02' );
		check( 'pin board', 'phone, saved with one number for phones (14): both ways 14', 14 === g.row && 14 === g.col, g );
		m = await seen( 'pdorb01', 4300 );
		check( 'card motion', 'phone: a page with no phone settings keeps the desktop\'s', near( m.min, 0.4, 0.03 ) && near( m.max, 1, 0.02 ) && near( m.moves / m.w, wide / m.w, 0.4 ), m );
		const phoneWide = m.moves;
		m = await seen( 'pdorb02', 4300 );
		check( 'card motion', 'phone: its own Ring Size, Size At The Back 30% and Size At The Front 60%', near( m.min, 0.3, 0.03 ) && near( m.max, 0.6, 0.03 ) && m.moves < phoneWide * 0.6, { m, phoneWide } );
		check( 'floating', 'phone: Floating off there only', m.floats < 0.5, m );
		n = await nav( 'pdorb02' );
		check( 'slideshow', 'phone: no dots, two arrows, a fade, the device still', 0 === n.dots && 2 === n.arrows && /rf-ds--change-fade/.test( m.cls ) && 'none' === n.bob, { n, m } );
		await pg.locator( '[data-id="pdorb02"]' ).screenshot( { path: join( SHOTS, 'site-phone-orbit.png' ) } );
		m = await seen( 'pdorb03', 900 );
		check( 'card motion', 'phone: Movement None there only', 0 === m.moves && 0 === m.max && ! /rf-ds--motion/.test( m.cls ), m );
		n = await nav( 'pdorb03' );
		check( 'slideshow', 'phone: Dots on there only, with their room', 3 === n.dots && n.room > 10, n );
		m = await seen( 'pdfloat', 1200 );
		check( 'floating', 'Floating Container: 4px each way on phones', near( m.floats, 8, 2 ), m );
		check( 'phone', 'nothing wider than the screen', await pg.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ), '' );
		await pg.locator( '[data-id="pdnew01"]' ).screenshot( { path: join( SHOTS, 'site-phone-board.png' ) } );
		await pg.setViewportSize( { width: 1280, height: 900 } );
		await pg.waitForTimeout( 900 );
		m = await seen( 'pdorb03', 900 );
		check( 'card motion', 'back on desktop it moves again', m.moves > 5, m );
		await ctx.close();
	};

	const inEditor = async () => {
		const ctx = await browser.newContext( { viewport: { width: 1600, height: 1000 } } );
		const e = await ctx.newPage();
		await e.goto( `${ BASE }/wp-login.php` );
		await e.fill( '#user_login', 'admin' );
		await e.fill( '#user_pass', 'admin' );
		await Promise.all( [ e.waitForURL( /wp-admin/, { waitUntil: 'commit' } ), e.click( '#wp-submit' ) ] );
		await e.goto( `${ BASE }/wp-admin/post.php?post=${ edit.id }&action=refraction`, { timeout: 120000 } );
		await e.waitForFunction( () => window.refraction?.getContainer?.( 'pdedds1' )?.view?.el, null, { timeout: 120000 } );
		await e.waitForTimeout( 2000 );
		const frame = e.frames().find( ( f ) => /refraction-preview/.test( f.url() ) );
		const device = async ( d ) => {
			await e.evaluate( ( x ) => {
				refraction.changeDeviceMode( x );
			}, d );
			await e.waitForTimeout( 900 );
		};
		const open = async ( wid, tab, section ) => {
			await e.evaluate( ( w ) => {
				$e.run( 'document/elements/select', { container: refraction.getContainer( w ) } );
			}, wid );
			await e.waitForTimeout( 500 );
			await e.click( `.refraction-tab-control-${ tab }` );
			await e.waitForTimeout( 300 );
			await e.evaluate( ( s ) => {
				const v = refraction.getPanelView().getCurrentPageView();
				v.activateSection( s );
				v._renderChildren();
			}, section );
			await e.waitForTimeout( 500 );
		};
		const visible = ( pattern ) => e.evaluate( ( p ) => {
			const out = [];
			refraction.getPanelView().getCurrentPageView().children.each( ( v ) => {
				if ( v.el.offsetParent && new RegExp( p ).test( v.model.get( 'name' ) ) ) {
					out.push( v.model.get( 'name' ) );
				}
			} );
			return out;
		}, pattern );
		const set = async ( wid, settings ) => {
			await e.evaluate( ( [ w, s ] ) => {
				$e.run( 'document/elements/settings', { container: refraction.getContainer( w ), settings: s } );
			}, [ wid, settings ] );
			await e.waitForTimeout( 900 );
		};

		// Every popover group of every widget: with the group on, its copies for a phone and a tablet apply.
		const dead = await e.evaluate( () => {
			const out = [];
			let n = 0;
			for ( const [ name, w ] of Object.entries( refraction.widgetsCache ) ) {
				const controls = w.controls || {};
				for ( const c of Object.values( controls ) ) {
					const keys = Object.keys( c.condition || {} );
					const toggle = 1 === keys.length && keys[ 0 ].replace( /!$/, '' );
					if ( ! toggle || 'popover_toggle' !== controls[ toggle ]?.type || ! [ 'mobile', 'tablet' ].includes( c.responsive?.max ) ) {
						continue;
					}
					n++;
					const want = c.condition[ keys[ 0 ] ];
					const on = keys[ 0 ].endsWith( '!' ) ? 'custom' : [].concat( want )[ 0 ];
					// The group's own rule only: some groups also wait for another setting (words to highlight).
					if ( ! refraction.helpers.isActiveControl( { ...c, conditions: undefined }, { [ toggle ]: on }, controls ) ) {
						out.push( `${ name }: ${ c.name }` );
					}
				}
			}
			return { n, dead: out.length, widgets: [ ...new Set( out.map( ( x ) => x.split( ':' )[ 0 ] ) ) ] };
		} );
		check( 'typography', `every popover group of every widget has its phone and tablet settings (${ dead.n })`, dead.n > 1000 && 0 === dead.dead, dead );

		const size = () => frame.evaluate( () => getComputedStyle( document.querySelector( '[data-id="pdtext1"] .refraction-heading-title' ) ).fontSize );
		await open( 'pdtext1', 'style', 'section_hd_style' );
		const desk = await size();
		for ( const d of [ 'tablet', 'mobile' ] ) {
			await device( d );
			await open( 'pdtext1', 'style', 'section_hd_style' );
			await e.locator( '.refraction-control-hd_typography_typography .refraction-control-popover-toggle-toggle-label' ).click();
			await e.waitForTimeout( 600 );
			const names = await visible( `^hd_typography_.*_${ d }$` );
			check( 'typography', `Content Text > Heading > Typography on ${ d }: family, size, weight, line height...`, names.length >= 8 && names.includes( `hd_typography_font_size_${ d }` ), names );
			await e.screenshot( { path: join( SHOTS, `editor-typography-${ d }.png` ) } );
			const input = e.locator( `.refraction-control-hd_typography_font_size_${ d } input[type="number"]` );
			if ( await input.count() ) {
				await input.fill( 'tablet' === d ? '31' : '23' );
				await e.waitForTimeout( 700 );
			}
			check( 'typography', `a size typed on ${ d } shows in the preview`, ( 'tablet' === d ? '31px' : '23px' ) === await size(), await size() );
		}

		// Pin Board, on the phone: the control and the preview.
		await open( 'pdedpb1', 'content', 'section_layout' );
		let names = await visible( '^gap_mobile$' );
		const fields = await e.locator( '.refraction-control-gap_mobile input:visible' ).evaluateAll( ( list ) => list.map( ( i ) => i.getAttribute( 'data-setting' ) ) );
		check( 'pin board', 'Edit Mode, phone: Space Between Notes has Row and Column', names.length && fields.includes( 'row' ) && fields.includes( 'column' ), { names, fields } );
		await set( 'pdedpb1', { gap_mobile: { unit: 'px', column: '8', row: '44', isLinked: false } } );
		let g = await gaps( frame, 'pdedpb1' );
		check( 'pin board', 'Edit Mode, phone: Rows 44 and Columns 8 show at once', 44 === g.row && 8 === g.col, g );
		await e.screenshot( { path: join( SHOTS, 'editor-pin-board-mobile.png' ) } );

		// Device Showcase, on the phone.
		await open( 'pdedds1', 'content', 'section_card_motion' );
		names = await visible( '^(card_motion|motion_).*_mobile$' );
		check( 'card motion', 'Edit Mode, phone: every orbit setting is per screen size', [ 'card_motion', 'motion_ring', 'motion_ring_size', 'motion_tilt', 'motion_back_size', 'motion_front_size', 'motion_turn', 'motion_direction', 'motion_pause_hover' ].every( ( k ) => names.includes( `${ k }_mobile` ) ), names );
		await e.screenshot( { path: join( SHOTS, 'editor-card-motion-mobile.png' ) } );
		await frame.evaluate( () => document.querySelector( '[data-id="pdedds1"]' ).scrollIntoView( { block: 'center', behavior: 'instant' } ) );
		await set( 'pdedds1', { motion_ring_size_mobile: px( 80 ), motion_front_size_mobile: px( 70 ), motion_back_size_mobile: px( 20 ), float_mobile: 'none', dots_mobile: 'no', arrows_mobile: 'yes' } );
		let m = await watch( frame, 'pdedds1', 4300 );
		const nav = () => frame.evaluate( () => [ '.rf-ds__dot', '.rf-ds__arrow' ].map( ( s ) => [ ...document.querySelectorAll( `[data-id="pdedds1"] ${ s }` ) ].filter( ( x ) => x.offsetParent && x.offsetHeight ).length ) );
		check( 'card motion', 'Edit Mode, phone: 20% at the back, 70% in front, still otherwise', near( m.min, 0.2, 0.03 ) && near( m.max, 0.7, 0.03 ) && m.floats < 0.5, m );
		check( 'slideshow', 'Edit Mode, phone: no dots, two arrows', '0,2' === String( await nav() ), await nav() );
		await e.screenshot( { path: join( SHOTS, 'editor-orbit-mobile.png' ) } );
		await device( 'desktop' );
		await frame.evaluate( () => document.querySelector( '[data-id="pdedds1"]' ).scrollIntoView( { block: 'center', behavior: 'instant' } ) );
		await e.waitForTimeout( 400 );
		m = await watch( frame, 'pdedds1', 4300 );
		check( 'card motion', 'Edit Mode, back on desktop: 40% to 100%, floating', near( m.min, 0.4, 0.03 ) && near( m.max, 1, 0.02 ) && m.floats > 5, m );
		check( 'slideshow', 'Edit Mode, desktop: three dots, no arrows', '3,0' === String( await nav() ), await nav() );
		check( 'typography', 'the desktop heading kept its size', desk === await size(), [ desk, await size() ] );
		g = await gaps( frame, 'pdedpb1' );
		check( 'pin board', 'Edit Mode: a board saved with one number (60) opens with 60 both ways', 60 === g.row && 60 === g.col, g );
		await ctx.close();
	};

	try {
		for ( const r of await Promise.allSettled( [ onSite(), inEditor() ] ) ) {
			if ( 'rejected' === r.status ) {
				check( 'run', 'the check ran to its end', false, String( r.reason?.stack || r.reason ).slice( 0, 600 ) );
			}
		}
		check( 'site', 'no script errors', 0 === errors.length, errors );
	} finally {
		await browser.close();
	}

	console.log( failures ? `\n${ failures } failed` : '\nAll per-device settings checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

#!/usr/bin/env node
/**
 * Device Showcase (0.187.0, SQLite test site, Chromium). On the site:
 * - a phone in the Center, a laptop on the Left and a sideways tablet on the Right (desktop, 1280 px): the device is
 *   drawn (Phone Showcase's phone and tablet frames, the laptop's lid and base), the stage is where the layout says;
 * - the floating cards are containers placed in % of the device (partly past its edges) and floating;
 * - phone (390 px): the device fits, the cards stack under it, nothing wider than the screen.
 * In Edit Mode: a new widget is a phone with three empty containers (Floating Card #1 to #3), each with a grip; every
 * Device setting shows in the preview at once (Laptop and its models, Tablet sideways, Color, Status Bar, Screenshot
 * fit), Device On The Left / Center / Right moves it; a drag writes a card's offsets; the phone view stacks the cards.
 *
 * Usage: node scripts/check-device-showcase.mjs [--site /tmp/rf-ds-site] [--port 8985] [--shots /tmp/ds-shots]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-ds-site' );
const PORT = arg( 'port', '8985' );
const SHOTS = arg( 'shots', '/tmp/ds-shots' );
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
const near = ( a, b, d = 3 ) => Math.abs( a - b ) <= d;

let uid = 0;
const id = () => 'ds' + ( ++uid ).toString( 16 ).padStart( 5, '0' );
const PLACES = [ [ -22, 12 ], [ 72, 38 ], [ -14, 70 ] ];
const card = ( n ) => ( { id: id(), elType: 'container', isInner: true, settings: {
	_title: `Floating Card #${ n }`, content_width: 'full',
	padding: { unit: 'px', top: '18', right: '18', bottom: '18', left: '18', isLinked: true },
	background_background: 'classic', background_color: '#FFFFFF', border_radius: { unit: 'px', top: '16', right: '16', bottom: '16', left: '16', isLinked: true },
	position: 'absolute', _offset_x: { unit: '%', size: PLACES[ n - 1 ][ 0 ] }, _offset_y: { unit: '%', size: PLACES[ n - 1 ][ 1 ] },
}, elements: [ { id: id(), elType: 'widget', widgetType: 'heading', settings: { title: `Card ${ n }`, header_size: 'h4' }, elements: [] } ] } );
const showcase = ( settings ) => [ { id: id(), elType: 'container', settings: { content_width: 'boxed', background_background: 'classic', background_color: '#EEF1F6', padding: { unit: 'px', top: '80', right: '20', bottom: '80', left: '20', isLinked: false } }, elements: [ {
	id: id(), elType: 'widget', widgetType: 'refraction-device-showcase',
	settings: { items: [ 1, 2, 3 ].map( ( n ) => ( { _id: id(), item_title: `Floating Card #${ n }` } ) ), ...settings },
	elements: [ card( 1 ), card( 2 ), card( 3 ) ],
} ] } ];

function page( title, elements ) {
	const pid = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] ).trim();
	wp( [ 'post', 'meta', 'update', pid, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', pid, '--page_template=refraction_canvas' ] );
	return { id: pid, url: wp( [ 'post', 'list', '--post_type=page', `--post__in=${ pid }`, '--field=url' ] ).trim() };
}

/** The widget's boxes: its own, the stage (as wide as the device), the device's parts, the cards. */
const state = ( p ) => p.evaluate( () => {
	const box = ( el ) => {
		if ( ! el ) {
			return null;
		}
		const r = el.getBoundingClientRect();
		return { l: Math.round( r.left ), r: Math.round( r.right ), t: Math.round( r.top + window.scrollY ), b: Math.round( r.bottom + window.scrollY ), w: Math.round( r.width ), h: Math.round( r.height ) };
	};
	const root = document.querySelector( '.rf-ds' );
	const stage = root.querySelector( '.rf-ds__stage' );
	const fc = root.querySelector( '.rf-fc' );
	const cards = [ ...fc.children ].filter( ( el ) => el.classList.contains( 'e-con' ) );
	return {
		root: box( root ), widget: box( root.parentElement ), stage: box( stage ), device: box( root.querySelector( '.rf-ds__device' ) ),
		cls: root.className, phone: root.querySelector( '.rf-phone' )?.className || '', laptop: root.querySelector( '.rf-laptop' )?.className || '',
		lid: box( root.querySelector( '.rf-laptop__lid' ) ), base: box( root.querySelector( '.rf-laptop__base' ) ), screen: box( root.querySelector( '.rf-ds__screen' ) ),
		color: getComputedStyle( root.querySelector( '.rf-phone, .rf-laptop' ) ).getPropertyValue( '--rf-phone-color' ).trim(),
		status: root.querySelector( '.rf-phone__status' )?.className || '',
		cards: cards.map( ( el ) => ( { pos: getComputedStyle( el ).position, left: el.offsetLeft, top: el.offsetTop, y: el.style.getPropertyValue( '--rf-fc-y' ), box: box( el ),
			// Where the card sits in the layout, without the float's translate.
			layoutB: Math.round( fc.getBoundingClientRect().top + window.scrollY + el.offsetTop + el.offsetHeight ) } ) ),
		pageW: document.documentElement.scrollWidth, winW: window.innerWidth,
	};
} );

async function main() {
	if ( ! existsSync( join( WPDIR, 'wp-config.php' ) ) ) {
		throw new Error( `no WordPress at ${ WPDIR }; run scripts/setup-menu-test-site.sh` );
	}
	mkdirSync( SHOTS, { recursive: true } );

	const phone = page( 'Device showcase phone', showcase( {} ) );
	const laptop = page( 'Device showcase laptop', showcase( { device_type: 'laptop', laptop_model: 'notch', device_side: 'left', color: 'graphite' } ) );
	const tablet = page( 'Device showcase tablet', showcase( { device_type: 'tablet', tablet_model: 'tablet-wide', device_side: 'right' } ) );

	const browser = await chromium.launch( existsSync( '/opt/pw-browsers/chromium' ) ? { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } : {} );
	const errors = [];

	try {
		const at = async ( url, width, opts = {} ) => {
			const ctx = await browser.newContext( { viewport: { width, height: 900 }, ...opts } );
			const pg = await ctx.newPage();
			pg.on( 'pageerror', ( e ) => errors.push( e.message ) );
			await pg.goto( url, { waitUntil: 'load' } );
			await pg.waitForTimeout( 600 );
			return { pg, ctx };
		};
		const shot = ( pg, name ) => pg.screenshot( { path: join( SHOTS, name ), fullPage: true } );

		// ------------------------------------------------------------ the site, desktop
		let { pg, ctx } = await at( phone.url, 1280 );
		let s = await state( pg );
		check( 'site', 'the phone is drawn (a phone with a camera island, 300px wide, in the Center)', /rf-phone--island/.test( s.phone ) && 300 === s.stage.w && near( s.stage.l - s.root.l, s.root.r - s.stage.r, 2 ), JSON.stringify( { phone: s.phone, stage: s.stage, root: s.root } ) );
		check( 'site', 'three cards, each a container placed in % of the device, partly past its edges', 3 === s.cards.length && s.cards.every( ( c, i ) => 'absolute' === c.pos && near( c.left, s.stage.w * PLACES[ i ][ 0 ] / 100 ) && near( c.top, s.device.h * PLACES[ i ][ 1 ] / 100 ) ) && s.cards[ 0 ].box.l < s.stage.l, JSON.stringify( s.cards.map( ( c ) => [ c.left, c.top ] ) ) );
		await pg.waitForTimeout( 600 );
		const s2 = await state( pg );
		check( 'site', 'the cards float', s.cards.every( ( c, i ) => c.y && c.y !== s2.cards[ i ].y ), JSON.stringify( [ s.cards.map( ( c ) => c.y ), s2.cards.map( ( c ) => c.y ) ] ) );
		check( 'site', 'the phone frame is black (the usual colour)', '#17181b' === s.color, s.color );
		await shot( pg, 'site-phone-desktop.png' );
		await ctx.close();

		( { pg, ctx } = await at( laptop.url, 1280 ) );
		s = await state( pg );
		check( 'site', 'Laptop: lid and base drawn, 680px wide, on the Left, graphite', /rf-laptop--notch/.test( s.laptop ) && s.lid && s.base && s.base.t >= s.lid.b - 2 && s.lid.w < s.base.w && 680 === s.stage.w && near( s.stage.l, s.root.l, 1 ) && '#3b3d42' === s.color, JSON.stringify( { laptop: s.laptop, lid: s.lid, base: s.base, stage: s.stage, root: s.root, color: s.color } ) );
		check( 'site', 'the laptop screen is wider than tall (16:10)', s.screen.w > s.screen.h * 1.4, JSON.stringify( s.screen ) );
		await shot( pg, 'site-laptop-desktop.png' );
		await ctx.close();

		( { pg, ctx } = await at( tablet.url, 1280 ) );
		s = await state( pg );
		check( 'site', 'Tablet sideways: 600px wide, on the Right', /rf-phone--tablet-wide/.test( s.phone ) && /rf-ds--wide/.test( s.cls ) && 600 === s.stage.w && near( s.stage.r, s.root.r, 1 ) && s.device.w > s.device.h, JSON.stringify( { phone: s.phone, stage: s.stage, root: s.root } ) );
		await shot( pg, 'site-tablet-desktop.png' );
		await ctx.close();

		// ------------------------------------------------------------ the site, phone
		for ( const [ name, url ] of [ [ 'phone', phone.url ], [ 'laptop', laptop.url ] ] ) {
			( { pg, ctx } = await at( url, 390, { hasTouch: true, isMobile: true } ) );
			s = await state( pg );
			check( 'phone', `${ name }: the device fits the screen, the cards stack under it, nothing wider than the screen`, s.stage.r <= 390 && s.stage.l >= 0 && s.cards.every( ( c ) => 'static' === c.pos && c.box.t >= s.device.b ) && s.pageW <= s.winW, JSON.stringify( { stage: s.stage, device: s.device, cards: s.cards.map( ( c ) => [ c.pos, c.box.t ] ), pageW: s.pageW } ) );
			// The section must grow with the stacked cards (a min( size, 100% ) stage width made it too short).
			check( 'phone', `${ name }: the widget box holds the device and the stacked cards`, s.widget.b >= s.root.b - 1 && s.widget.b >= Math.max( ...s.cards.map( ( c ) => c.layoutB ) ) - 1, JSON.stringify( { widget: s.widget, root: s.root, cards: s.cards.map( ( c ) => c.layoutB ) } ) );
			await shot( pg, `site-${ name }-phone.png` );
			await ctx.close();
		}

		// ------------------------------------------------------------ Edit Mode
		const blank = page( 'Device showcase editor', [ { id: id(), elType: 'container', settings: { padding: { unit: 'px', top: '80', right: '60', bottom: '80', left: '420', isLinked: false } }, elements: [] } ] );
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
			const el = $e.run( 'document/elements/create', { container: holder, model: { elType: 'widget', widgetType: 'refraction-device-showcase' } } );
			await new Promise( ( r ) => setTimeout( r, 1500 ) );
			window.__ds = el.id;
			return {
				count: el.children.length,
				titles: el.children.map( ( c ) => c.model.get( 'settings' ).get( '_title' ) ).join( '/' ),
				pos: el.children.map( ( c ) => c.model.get( 'settings' ).get( 'position' ) ).join( '/' ),
				widgets: el.children.reduce( ( n, c ) => n + c.children.length, 0 ),
			};
		} );
		check( 'editor', 'a new Device Showcase has three empty, placed containers (Floating Card #1 to #3)', 3 === made.count && 0 === made.widgets && 'absolute/absolute/absolute' === made.pos && 'Floating Card #1/Floating Card #2/Floating Card #3' === made.titles, JSON.stringify( made ) );
		await p.waitForTimeout( 800 );
		const ed = () => frame.evaluate( () => {
			const root = document.querySelector( '.rf-ds' );
			const r = ( el ) => el && el.getBoundingClientRect();
			const fc = root.querySelector( '.rf-fc' );
			const cards = [ ...fc.children ].filter( ( el ) => el.classList.contains( 'e-con' ) );
			return {
				cls: root.className, phone: root.querySelector( '.rf-phone' )?.className || '', laptop: root.querySelector( '.rf-laptop' )?.className || '',
				color: root.querySelector( '.rf-phone, .rf-laptop' )?.style.getPropertyValue( '--rf-phone-color' ),
				status: root.querySelector( '.rf-phone__status' )?.className || '',
				stageL: Math.round( r( root.querySelector( '.rf-ds__stage' ) ).left - r( root ).left ), stageR: Math.round( r( root ).right - r( root.querySelector( '.rf-ds__stage' ) ).right ),
				stageW: root.querySelector( '.rf-ds__stage' ).offsetWidth,
				cards: cards.length, pos: cards.map( ( el ) => getComputedStyle( el ).position ), left: cards.map( ( el ) => el.offsetLeft ), top: cards.map( ( el ) => el.offsetTop ),
				deviceFirst: root.querySelector( '.rf-ds__stage' ).firstElementChild.classList.contains( 'rf-ds__device' ),
				grips: [ ...document.querySelectorAll( '.rf-fc-grip' ) ].filter( ( g ) => ! g.hidden ).length,
			};
		} );
		let e = await ed();
		check( 'editor', 'the preview draws the phone with the three cards in its canvas, each with a grip', /rf-phone--island/.test( e.phone ) && 3 === e.cards && e.deviceFirst && 3 === e.grips, JSON.stringify( e ) );
		await frame.locator( '.rf-ds' ).screenshot( { path: join( SHOTS, 'editor-phone.png' ) } );

		const set = async ( settings ) => {
			await p.evaluate( ( st ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( window.__ds ), settings: st } ), settings );
			await p.waitForTimeout( 900 );
			return ed();
		};

		e = await set( { device_type: 'laptop' } );
		check( 'editor', 'Device: Laptop shows a laptop at once (camera notch), silver, the cards kept', /rf-laptop--notch/.test( e.laptop ) && /rf-ds--laptop/.test( e.cls ) && '#d9dbdf' === e.color && 3 === e.cards, JSON.stringify( e ) );
		e = await set( { laptop_model: 'classic', color: 'gold' } );
		check( 'editor', 'Laptop with wide bezels, Gold: shown at once', /rf-laptop--classic/.test( e.laptop ) && '#e8d6b8' === e.color, JSON.stringify( e ) );
		await frame.locator( '.rf-ds' ).screenshot( { path: join( SHOTS, 'editor-laptop.png' ) } );
		// The editor's page is about 670px wide here: a 360px laptop leaves room to move.
		e = await set( { device_side: 'left', device_width: { unit: 'px', size: 360 } } );
		check( 'editor', 'Device On The Left moves it to the left', e.stageL <= 1 && e.stageR > 50, JSON.stringify( e ) );
		e = await set( { device_side: 'right' } );
		check( 'editor', 'Device On The Right moves it to the right', e.stageR <= 1 && e.stageL > 50, JSON.stringify( e ) );
		e = await set( { device_side: 'center', device_width: { unit: 'px', size: '' } } );
		check( 'editor', 'Center puts it in the middle', near( e.stageL, e.stageR, 2 ), JSON.stringify( e ) );
		e = await set( { device_type: 'tablet', tablet_model: 'tablet-wide', color: '' } );
		check( 'editor', 'Tablet, sideways: shown at once, wide', /rf-phone--tablet-wide/.test( e.phone ) && /rf-ds--wide/.test( e.cls ) && 600 === e.stageW, JSON.stringify( e ) );
		e = await set( { device_type: 'phone', phone_model: 'notch', status_bar: 'light', screen_fit: 'contain' } );
		check( 'editor', 'Phone with a notch, light status bar, whole screenshot: shown at once', /rf-phone--notch/.test( e.phone ) && /status--light/.test( e.status ) && /rf-ds--fit-contain/.test( e.cls ), JSON.stringify( e ) );

		// Drag the first card's grip 60px right and 40px down.
		const before = await ed();
		const g = await frame.locator( '.rf-fc-grip' ).first().boundingBox();
		await p.mouse.move( g.x + ( g.width / 2 ), g.y + ( g.height / 2 ) );
		await p.mouse.down();
		for ( let k = 1; k <= 6; k++ ) {
			await p.mouse.move( g.x + ( g.width / 2 ) + ( 10 * k ), g.y + ( g.height / 2 ) + ( 20 / 3 * k ) );
			await p.waitForTimeout( 30 );
		}
		await p.mouse.up();
		await p.waitForTimeout( 800 );
		const dragged = await p.evaluate( () => refraction.getContainer( window.__ds ).children[ 0 ].settings.get( '_offset_x' ) );
		e = await ed();
		check( 'editor', 'dragging a card\'s grip writes its offset in % of the device, and it stays there', '%' === dragged?.unit && near( e.left[ 0 ], before.left[ 0 ] + 60, 4 ) && near( dragged.size, Math.round( ( before.left[ 0 ] + 60 ) / e.stageW * 1000 ) / 10, 1.5 ), JSON.stringify( { dragged, before: before.left[ 0 ], after: e.left[ 0 ] } ) );

		await p.evaluate( () => refraction.changeDeviceMode( 'mobile' ) );
		await p.waitForTimeout( 1500 );
		e = await ed();
		check( 'editor', 'the phone view stacks the cards under the device and hides the grips', e.pos.every( ( v ) => 'static' === v ) && 0 === e.grips, JSON.stringify( e ) );
		const held = await frame.evaluate( () => {
			const root = document.querySelector( '.rf-ds' );
			const fc = root.querySelector( '.rf-fc' );
			const bottom = Math.max( ...[ ...fc.children ].filter( ( el ) => el.classList.contains( 'e-con' ) ).map( ( el ) => fc.offsetTop + el.offsetTop + el.offsetHeight ) );
			return { widget: root.parentElement.offsetHeight, cards: bottom };
		} );
		check( 'editor', 'the phone view\'s widget box holds the stacked cards', held.widget >= held.cards - 1, JSON.stringify( held ) );
		// An element screenshot stops at the editor frame's visible area: scroll the cards into view and shoot the page.
		await frame.evaluate( () => document.querySelector( '.rf-ds .rf-fc' ).scrollIntoView( { block: 'center' } ) );
		await p.waitForTimeout( 400 );
		await p.screenshot( { path: join( SHOTS, 'editor-mobile.png' ) } );
		await p.evaluate( () => refraction.changeDeviceMode( 'desktop' ) );
		await ectx.close();

		check( 'errors', 'no script errors', 0 === errors.length, errors.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall device showcase checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( err ) => {
	console.error( err );
	process.exit( 1 );
} );

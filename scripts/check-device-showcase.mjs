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

	// 0.188.0: a slideshow. A real picture (a screenshot made here, imported to the Media Library) for slide 1, so
	// Image Resolution can be checked; slide 2 a picture by URL with Screen > Position / Repeat / Display Size set.
	const picFile = join( SHOTS, 'ds-picture.png' );
	{
		const b = await chromium.launch( existsSync( '/opt/pw-browsers/chromium' ) ? { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } : {} );
		const pg = await b.newPage( { viewport: { width: 600, height: 1200 } } );
		await pg.setContent( '<body style="margin:0;background:linear-gradient(#5b6cff,#ff7ab6)"><h1 style="font:700 64px sans-serif;color:#fff;padding:40px">Slide one</h1></body>' );
		await pg.screenshot( { path: picFile } );
		await b.close();
	}
	const picId = wp( [ 'media', 'import', picFile, '--porcelain' ] ).trim().split( /\s+/ ).pop();
	const picUrl = wp( [ 'eval', `echo wp_get_attachment_url( ${ picId } );` ] ).trim();
	const slideRows = [
		{ _id: 'sl00001', slide_title: 'Welcome', slide_screen: { id: Number( picId ), url: picUrl } },
		{ _id: 'sl00002', slide_title: 'Dashboard', slide_screen: { url: picUrl }, slide_bg: '#FDE68A' },
		{ _id: 'sl00003', slide_title: 'Settings', slide_bg: '#BFDBFE' },
	];
	const slideshowSettings = { slides: slideRows, arrows: 'yes', autoplay: '', screen_image_size: 'thumbnail', screen_position: 'bottom right', screen_repeat: 'repeat-x', screen_size: 'contain' };
	const slideshowEls = showcase( slideshowSettings );
	slideshowEls[ 0 ].elements[ 0 ].settings.items = [ 0, 2, 3 ].map( ( n, i ) => ( { _id: id(), item_title: `Floating Card #${ i + 1 }`, item_slide: n } ) );
	const slideshow = page( 'Device showcase slides', slideshowEls );
	const playing = page( 'Device showcase playing', showcase( { slides: slideRows, interval: { size: 1 } } ) );
	const tall = page( 'Device showcase tall', showcase( { ds_height: { unit: 'px', size: 900 }, dots: '' } ) );
	const low = page( 'Device showcase low', showcase( { ds_height: { unit: 'px', size: 900 }, ds_valign: 'end', dots: '' } ) );

	// 0.189.0: Card Motion. No Floating, so a card's place is the motion's alone.
	const still = { device_type: 'laptop', device_side: 'center', float: '', dots: '' };
	const circle = page( 'Device showcase circle', showcase( { ...still, card_motion: 'circle', motion_turn: { size: 12 } } ) );
	const orbit = page( 'Device showcase orbit', showcase( { ...still, card_motion: 'orbit', motion_turn: { size: 12 } } ) );
	const parallax = page( 'Device showcase parallax', showcase( { ...still, card_motion: 'parallax' } ) );
	const wave = page( 'Device showcase wave', showcase( { ...still, card_motion: 'wave', motion_beat: { size: 2 } } ) );
	const breathe = page( 'Device showcase breathe', showcase( { ...still, card_motion: 'breathe', motion_beat: { size: 2 } } ) );
	const flyEls = showcase( { ...still, card_motion: 'flyin', motion_fly_time: { size: 0.6 } } );
	flyEls.unshift( { id: id(), elType: 'container', settings: { min_height: { unit: 'px', size: 1400 } }, elements: [] } );
	const flyin = page( 'Device showcase fly in', flyEls );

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

		// ------------------------------------------------------------ the site, the slideshow (0.188.0)
		const slideState = ( tab ) => tab.evaluate( () => {
			const root = document.querySelector( '.rf-ds' );
			const cards = [ ...root.querySelector( '.rf-fc' ).children ].filter( ( el ) => el.classList.contains( 'e-con' ) );
			return {
				shots: [ ...root.querySelectorAll( '.rf-ds__shot' ) ].map( ( el ) => ( el.classList.contains( 'is-active' ) ? 'A' : '' ) + ( el.classList.contains( 'is-past' ) ? 'P' : '' ) || '-' ).join( ' ' ),
				dots: [ ...root.querySelectorAll( '.rf-ds__dot' ) ].map( ( el ) => ( el.classList.contains( 'is-active' ) ? 'A' : '-' ) ).join( '' ),
				cards: cards.map( ( el ) => ( el.classList.contains( 'rf-ds-off' ) ? 'off' : 'on' ) ).join( ' ' ),
				opacity: cards.map( ( el ) => Number( getComputedStyle( el ).opacity ).toFixed( 1 ) ).join( ' ' ),
				arrows: root.querySelectorAll( '.rf-ds__arrow' ).length,
				bg: [ ...root.querySelectorAll( '.rf-ds__shot' ) ].map( ( el ) => {
					const c = getComputedStyle( el );
					return { img: c.backgroundImage, pos: c.backgroundPosition, rep: c.backgroundRepeat, size: c.backgroundSize, color: c.backgroundColor };
				} ),
			};
		} );

		( { pg, ctx } = await at( slideshow.url, 1280 ) );
		await pg.waitForTimeout( 500 );
		let sl = await slideState( pg );
		check( 'slides', 'three slides: the first shown, three dots, two arrows', 'A - -' === sl.shots && 'A--' === sl.dots && 2 === sl.arrows, JSON.stringify( sl ) );
		check( 'slides', 'a card for every slide shows; the cards of slides 2 and 3 wait, unseen', 'on off off' === sl.cards && '1.0 0.0 0.0' === sl.opacity, JSON.stringify( sl ) );
		check( 'slides', 'Image Resolution: slide 1 shows the chosen size (Thumbnail) of its picture', /-150x150\./.test( sl.bg[ 0 ].img ), sl.bg[ 0 ].img );
		check( 'slides', 'Screen > Position, Repeat, Display Size reach the picture', '100% 100%' === sl.bg[ 1 ].pos && 'repeat-x' === sl.bg[ 1 ].rep && 'contain' === sl.bg[ 1 ].size, JSON.stringify( sl.bg[ 1 ] ) );
		check( 'slides', 'a slide\'s own Screen Background', 'rgb(191, 219, 254)' === sl.bg[ 2 ].color, sl.bg[ 2 ].color );
		await pg.click( '.rf-ds__dot >> nth=1' );
		await pg.waitForTimeout( 700 );
		sl = await slideState( pg );
		check( 'slides', 'a dot shows its slide (the one before slides out), and that slide\'s card pops in', 'P A -' === sl.shots && '-A-' === sl.dots && 'on on off' === sl.cards && '1.0 1.0 0.0' === sl.opacity, JSON.stringify( sl ) );
		await shot( pg, 'site-slides-2.png' );
		await pg.click( '.rf-ds__arrow--next' );
		await pg.waitForTimeout( 300 );
		sl = await slideState( pg );
		check( 'slides', 'the next arrow shows slide 3', 'P P A' === sl.shots && 'on off on' === sl.cards, JSON.stringify( sl ) );
		await pg.click( '.rf-ds__screen' );
		await pg.waitForTimeout( 300 );
		sl = await slideState( pg );
		check( 'slides', 'a tap on the screen shows the next slide, after the last the first', 'A - -' === sl.shots, JSON.stringify( sl ) );
		await pg.click( '.rf-ds__arrow--prev' );
		await pg.waitForTimeout( 300 );
		sl = await slideState( pg );
		check( 'slides', 'the previous arrow from the first goes to the last', 'P P A' === sl.shots, JSON.stringify( sl ) );
		await ctx.close();

		( { pg, ctx } = await at( playing.url, 1280 ) );
		await pg.mouse.move( 1, 1 );
		await pg.waitForTimeout( 1700 );
		sl = await slideState( pg );
		check( 'slides', 'Play By Itself moves on (1s per slide)', 'A - -' !== sl.shots, JSON.stringify( sl ) );
		// 0.192.2: a dot clicked keeps its focus; playing goes on all the same (it only waits for keyboard focus).
		{
			const over = async () => {
				const seen = new Set();
				for ( let t = 0; t < 2600; t += 250 ) {
					seen.add( ( await slideState( pg ) ).shots );
					await pg.waitForTimeout( 250 );
				}
				return [ ...seen ];
			};
			await pg.click( '.rf-ds__dot >> nth=0' );
			await pg.mouse.move( 1, 1 );
			let seen = await over();
			check( 'slides', 'after a dot is clicked it keeps playing', seen.length >= 2, JSON.stringify( seen ) );
			await pg.focus( '.rf-ds__dot >> nth=1' );
			await pg.keyboard.press( 'ArrowLeft' );
			await pg.waitForTimeout( 200 );
			seen = await over();
			check( 'slides', 'while a dot has keyboard focus it waits', 1 === seen.length, JSON.stringify( seen ) );
		}
		await ctx.close();

		( { pg, ctx } = await at( slideshow.url, 390, { hasTouch: true, isMobile: true } ) );
		const sb = await pg.locator( '.rf-ds__screen' ).boundingBox();
		const swipe = async ( from, to ) => {
			const y = sb.y + ( sb.height / 2 );
			await pg.evaluate( ( [ a, b, yy ] ) => {
				const el = document.querySelector( '.rf-ds__screen' );
				const ev = ( type, x ) => el.dispatchEvent( new PointerEvent( type, { clientX: x, clientY: yy, bubbles: true, pointerType: 'touch', isPrimary: true } ) );
				ev( 'pointerdown', a );
				ev( 'pointerup', b );
				el.dispatchEvent( new MouseEvent( 'click', { clientX: b, clientY: yy, bubbles: true } ) );
			}, [ from, to, y ] );
			await pg.waitForTimeout( 300 );
			return slideState( pg );
		};
		sl = await swipe( sb.x + sb.width - 20, sb.x + 20 );
		check( 'phone', 'swiping left across the screen shows the next slide (and the tap after it does not skip one)', '-A-' === sl.dots, JSON.stringify( sl ) );
		sl = await swipe( sb.x + 20, sb.x + sb.width - 20 );
		check( 'phone', 'swiping right goes back', 'A--' === sl.dots, JSON.stringify( sl ) );
		const dotBox = await pg.locator( '.rf-ds__dot >> nth=2' ).boundingBox();
		await pg.touchscreen.tap( dotBox.x + ( dotBox.width / 2 ), dotBox.y + ( dotBox.height / 2 ) );
		await pg.waitForTimeout( 300 );
		sl = await slideState( pg );
		check( 'phone', 'tapping a dot works on a touch screen', '--A' === sl.dots, JSON.stringify( sl ) );
		const gaps = await pg.evaluate( () => {
			const cards = [ ...document.querySelectorAll( '.rf-ds .rf-fc > .e-con' ) ].filter( ( el ) => ! el.classList.contains( 'rf-ds-off' ) );
			return cards.map( ( el ) => el.offsetTop );
		} );
		check( 'phone', 'stacked under the device, the shown cards close up (no gap where a hidden card would be)', 2 === gaps.length && gaps[ 1 ] - gaps[ 0 ] < 120, JSON.stringify( gaps ) );
		await shot( pg, 'site-slides-phone.png' );
		await ctx.close();

		// Layout > Main Container Height, the device in the middle (default) or at the bottom.
		for ( const [ name, url, where ] of [ [ 'middle', tall.url, 'center' ], [ 'bottom', low.url, 'end' ] ] ) {
			( { pg, ctx } = await at( url, 1280 ) );
			s = await state( pg );
			const fits = 'center' === where ? near( s.stage.t - s.root.t, s.root.b - s.stage.b, 2 ) : near( s.stage.b, s.root.b, 2 );
			check( 'site', `Main Container Height 900px, the device at the ${ name }`, near( s.root.h, 900, 1 ) && fits, JSON.stringify( { root: s.root, stage: s.stage } ) );
			if ( 'middle' === name ) {
				await shot( pg, 'site-tall-desktop.png' );
			}
			await ctx.close();
		}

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

		// ------------------------------------------------------------ the site, Card Motion (0.189.0)
		/** Each card's centre from the device's, in parts of the device's half size, its angle, and its motion. */
		const motion = ( tab ) => tab.evaluate( () => {
			const root = document.querySelector( '.rf-ds' );
			const d = root.querySelector( '.rf-ds__device' ).getBoundingClientRect();
			const cx = d.left + ( d.width / 2 );
			const cy = d.top + ( d.height / 2 );
			return { cls: root.className, cards: [ ...root.querySelectorAll( '.rf-fc > .e-con' ) ].map( ( el ) => {
				const r = el.getBoundingClientRect();
				const u = ( r.left + ( r.width / 2 ) - cx ) / ( d.width / 2 );
				const v = ( r.top + ( r.height / 2 ) - cy ) / ( d.height / 2 );
				const hit = document.elementFromPoint( r.left + ( r.width / 2 ), r.top + ( r.height / 2 ) );
				return { r: Math.hypot( u, v ), a: ( ( Math.atan2( v, u ) * 180 / Math.PI ) + 360 ) % 360, mx: el.style.getPropertyValue( '--rf-ds-mx' ), my: el.style.getPropertyValue( '--rf-ds-my' ), ms: Number( el.style.getPropertyValue( '--rf-ds-ms' ) || 1 ), z: el.style.zIndex, onTop: el.contains( hit ), behind: !! hit?.closest( '.rf-ds__device' ), pos: getComputedStyle( el ).position };
			} ) };
		} );
		const gap = ( a, b ) => Math.abs( ( ( b - a + 540 ) % 360 ) - 180 );

		( { pg, ctx } = await at( circle.url, 1280 ) );
		let m1 = await motion( pg );
		const spaced = m1.cards.map( ( c, i ) => gap( c.a, m1.cards[ ( i + 1 ) % 3 ].a ) );
		check( 'motion', 'Circle: the cards sit on a ring round the device (125% of its size), evenly spaced', m1.cards.every( ( c ) => near( c.r, 1.25, 0.06 ) ) && spaced.every( ( g ) => near( g, 120, 4 ) ) && /rf-ds--motion-circle/.test( m1.cls ), JSON.stringify( { m1, spaced } ) );
		await shot( pg, 'motion-circle.png' );
		await pg.waitForTimeout( 1000 );
		let m2 = await motion( pg );
		const moved = m1.cards.map( ( c, i ) => ( ( m2.cards[ i ].a - c.a + 360 ) % 360 ) );
		check( 'motion', 'Circle: they travel round, clockwise, about 30 degrees a second for a 12 s turn', moved.every( ( a ) => a > 15 && a < 50 ), JSON.stringify( moved ) );
		// The mouse on a card stops the ring.
		await pg.mouse.move( ...( await pg.evaluate( () => {
			const r = document.querySelector( '.rf-fc > .e-con' ).getBoundingClientRect();
			return [ r.left + ( r.width / 2 ), r.top + ( r.height / 2 ) ];
		} ) ) );
		await pg.waitForTimeout( 200 );
		m1 = await motion( pg );
		await pg.waitForTimeout( 700 );
		m2 = await motion( pg );
		check( 'motion', 'Circle: it stops while a card is pointed at', m1.cards.every( ( c, i ) => gap( c.a, m2.cards[ i ].a ) < 2 ), JSON.stringify( [ m1.cards.map( ( c ) => c.a ), m2.cards.map( ( c ) => c.a ) ] ) );
		await ctx.close();

		( { pg, ctx } = await at( orbit.url, 1280 ) );
		m1 = await motion( pg );
		const back = m1.cards.filter( ( c ) => '0' === c.z );
		const front = m1.cards.filter( ( c ) => '2' === c.z );
		check( 'motion', 'Orbit: cards at the back are smaller and behind the device, those in front full size and over it', back.length >= 1 && front.length >= 1 && back.every( ( c ) => c.ms < 0.9 && ( c.behind || ! c.onTop ) ) && front.every( ( c ) => c.ms > 0.8 && c.onTop ), JSON.stringify( m1.cards ) );
		await shot( pg, 'motion-orbit.png' );
		await ctx.close();

		( { pg, ctx } = await at( parallax.url, 1280 ) );
		await pg.mouse.move( 1270, 450 );
		await pg.waitForTimeout( 900 );
		m1 = await motion( pg );
		const mxs = m1.cards.map( ( c ) => parseFloat( c.mx ) );
		check( 'motion', 'Follow the mouse: with the mouse at the right, the cards move left, each by its own amount', mxs.every( ( x ) => x < -3 ) && new Set( mxs.map( ( x ) => Math.round( x ) ) ).size > 1, JSON.stringify( mxs ) );
		await ctx.close();

		for ( const [ name, url, read ] of [ [ 'Wave', wave.url, ( c ) => parseFloat( c.my ) ], [ 'Breathe', breathe.url, ( c ) => c.ms ] ] ) {
			( { pg, ctx } = await at( url, 1280 ) );
			const a = ( await motion( pg ) ).cards.map( read );
			await pg.waitForTimeout( 500 );
			const b = ( await motion( pg ) ).cards.map( read );
			// Two cards pass each other now and then, alike for a moment: a pair moves together only when alike both times.
			const apart = [ [ 0, 1 ], [ 0, 2 ], [ 1, 2 ] ].every( ( [ i, j ] ) => Math.abs( a[ i ] - a[ j ] ) > 0.005 || Math.abs( b[ i ] - b[ j ] ) > 0.005 );
			check( 'motion', `${ name }: the cards move one after another (not together) and keep moving`, apart && a.some( ( x, i ) => Math.abs( x - b[ i ] ) > 0.005 ), JSON.stringify( { a, b } ) );
			await ctx.close();
		}

		( { pg, ctx } = await at( flyin.url, 1280 ) );
		m1 = await motion( pg );
		check( 'motion', 'Fly out: before it is seen, the cards wait small behind the device', m1.cards.every( ( c ) => near( c.ms, 0.2, 0.01 ) && '0' === c.z && c.r < 0.1 ), JSON.stringify( m1.cards ) );
		await pg.evaluate( () => document.querySelector( '.rf-ds' ).scrollIntoView( { block: 'center' } ) );
		await pg.waitForTimeout( 1600 );
		m2 = await motion( pg );
		check( 'motion', 'Fly out: once seen, they fly to their own places and the device goes back under them', m2.cards.every( ( c ) => '' === c.mx && '' === c.z && c.r > 0.5 ) && ! /rf-ds--motion-flyin/.test( m2.cls ), JSON.stringify( m2 ) );
		await ctx.close();

		( { pg, ctx } = await at( circle.url, 390, { hasTouch: true, isMobile: true } ) );
		m1 = await motion( pg );
		check( 'motion', 'phone: cards one under another do not move (no motion, static)', m1.cards.every( ( c ) => '' === c.mx && 'static' === c.pos ) && ! /rf-ds--motion/.test( m1.cls ), JSON.stringify( m1 ) );
		await shot( pg, 'motion-circle-phone.png' );
		await ctx.close();

		( { pg, ctx } = await at( circle.url, 1280, { reducedMotion: 'reduce' } ) );
		m1 = await motion( pg );
		check( 'motion', 'less motion asked for: the cards stay in their own places', m1.cards.every( ( c ) => '' === c.mx ), JSON.stringify( m1.cards ) );
		await ctx.close();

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

		// 0.188.0: the slideshow in the editor.
		const edSlides = () => frame.evaluate( () => {
			const root = document.querySelector( '.rf-ds' );
			const cards = [ ...root.querySelector( '.rf-fc' ).children ].filter( ( el ) => el.classList.contains( 'e-con' ) );
			return {
				cls: root.className,
				shots: [ ...root.querySelectorAll( '.rf-ds__shot' ) ].map( ( el ) => ( el.classList.contains( 'is-active' ) ? 'A' : '-' ) ).join( '' ),
				dots: root.querySelectorAll( '.rf-ds__dot' ).length,
				arrows: root.querySelectorAll( '.rf-ds__arrow' ).length,
				numbers: [ ...root.querySelectorAll( '.rf-ds__blank-n' ) ].map( ( el ) => el.textContent ).join( '' ),
				cards: cards.map( ( el ) => ( el.classList.contains( 'rf-ds-off' ) ? 'off' : 'on' ) ).join( ' ' ),
				grips: [ ...document.querySelectorAll( '.rf-fc-grip' ) ].filter( ( gr ) => ! gr.hidden ).length,
				height: Math.round( root.getBoundingClientRect().height ),
				pos: getComputedStyle( root.querySelector( '.rf-ds__shot' ) ).backgroundPosition,
			};
		} );
		let es = await edSlides();
		check( 'editor', 'a new Device Showcase is a slideshow: three numbered plain screens and three dots', 3 === es.dots && 3 === es.shots.length && '123' === es.numbers, JSON.stringify( es ) );
		await set( { autoplay: '', arrows: 'yes', change: 'fade' } );
		es = await edSlides();
		check( 'editor', 'Arrows and Screen Change show at once', 2 === es.arrows && /rf-ds--change-fade/.test( es.cls ), JSON.stringify( es ) );
		await p.evaluate( () => {
			const items = refraction.getContainer( window.__ds ).repeaters.items.children;
			$e.run( 'document/elements/settings', { container: items[ 1 ], settings: { item_slide: 2 } } );
		} );
		await p.waitForTimeout( 1200 );
		es = await edSlides();
		check( 'editor', 'a card set to Shown On Slide 2 hides on slide 1, and its grip with it', 'on off on' === es.cards && 2 === es.grips && 'A--' === es.shots, JSON.stringify( es ) );
		await frame.click( '.rf-ds__dot >> nth=1' );
		await p.waitForTimeout( 600 );
		es = await edSlides();
		check( 'editor', 'a dot in the editor shows slide 2 and its card', '-A-' === es.shots && 'on on on' === es.cards && 3 === es.grips, JSON.stringify( es ) );
		await frame.click( '.rf-ds__dot >> nth=0' );
		await p.waitForTimeout( 400 );
		// Opening a slide's row in the panel shows that slide.
		await p.evaluate( () => {
			const view = refraction.getPanelView().getCurrentPageView();
			view.activateSection( 'section_slides' );
			view._renderChildren();
		} );
		await p.waitForTimeout( 500 );
		await p.click( '.refraction-control-slides .refraction-repeater-row-item-title >> nth=2' );
		await p.waitForTimeout( 700 );
		es = await edSlides();
		check( 'editor', 'opening slide 3\'s row in the panel shows slide 3', '--A' === es.shots, JSON.stringify( es ) );
		// Choosing card 2 (Shown On Slide 2) in the Navigator shows slide 2.
		await p.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( window.__ds ).children[ 1 ] } ) );
		await p.waitForTimeout( 800 );
		es = await edSlides();
		check( 'editor', 'choosing card 2 shows its slide', '-A-' === es.shots && 'on on on' === es.cards, JSON.stringify( es ) );
		await p.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( window.__ds ) } ) );
		await p.waitForTimeout( 500 );

		// 0.192.2: Play By Itself in Edit Mode plays like the site: a dot picks a slide and it goes on from there; a
		// slide's row open in the panel holds that slide, and playing goes on once the row is closed.
		const shotsOver = async ( ms ) => {
			const seen = new Set();
			for ( let t = 0; t < ms; t += 250 ) {
				seen.add( ( await edSlides() ).shots );
				await p.waitForTimeout( 250 );
			}
			return [ ...seen ];
		};
		await p.mouse.move( 2, 995 );
		await set( { autoplay: 'yes', interval: { unit: 'px', size: 1 } } );
		let seenShots = await shotsOver( 2600 );
		check( 'editor', 'Play By Itself plays in the preview', seenShots.length >= 2, JSON.stringify( seenShots ) );
		await frame.click( '.rf-ds__dot >> nth=0' );
		await p.mouse.move( 2, 995 );
		seenShots = await shotsOver( 2600 );
		check( 'editor', 'after a dot is clicked it keeps playing (it used to stop for good)', seenShots.length >= 2, JSON.stringify( seenShots ) );
		await p.evaluate( () => {
			const view = refraction.getPanelView().getCurrentPageView();
			view.activateSection( 'section_slides' );
			view._renderChildren();
		} );
		await p.waitForTimeout( 500 );
		await p.click( '.refraction-control-slides .refraction-repeater-row-item-title >> nth=2' );
		await p.mouse.move( 2, 995 );
		await p.waitForTimeout( 400 );
		seenShots = await shotsOver( 2600 );
		check( 'editor', 'a slide\'s row open in the panel holds that slide', 1 === seenShots.length && '--A' === seenShots[ 0 ], JSON.stringify( seenShots ) );
		await p.click( '.refraction-control-slides .refraction-repeater-row-item-title >> nth=2' );
		await p.mouse.move( 2, 995 );
		seenShots = await shotsOver( 3000 );
		check( 'editor', 'closing the row lets it play again', seenShots.length >= 2, JSON.stringify( seenShots ) );
		await set( { autoplay: '' } );
		// Back on slide 2, where every card shows (the steps below expect them all).
		await frame.click( '.rf-ds__dot >> nth=1' );
		await p.waitForTimeout( 400 );

		await set( { ds_height: { unit: 'px', size: 1100 }, screen_position: 'center left' } );
		es = await edSlides();
		check( 'editor', 'Main Container Height and Screen > Position show at once', near( es.height, 1100, 2 ) && '0% 50%' === es.pos, JSON.stringify( es ) );
		await frame.locator( '.rf-ds' ).screenshot( { path: join( SHOTS, 'editor-slides.png' ) } );
		await set( { ds_height: { unit: 'px', size: '' } } );

		// Card Motion shows in the editor's preview at once, and stops when set back to None.
		const edMotion = () => frame.evaluate( () => [ ...document.querySelectorAll( '.rf-ds .rf-fc > .e-con' ) ].map( ( el ) => el.style.getPropertyValue( '--rf-ds-mx' ) ) );
		await set( { card_motion: 'circle' } );
		const em1 = await edMotion();
		await p.waitForTimeout( 600 );
		const em2 = await edMotion();
		check( 'editor', 'Card Motion: Circle moves the cards at once in the preview', em1.length > 0 && em1.every( ( v ) => '' !== v ) && em1.some( ( v, i ) => v !== em2[ i ] ), JSON.stringify( { em1, em2 } ) );
		await frame.locator( '.rf-ds' ).screenshot( { path: join( SHOTS, 'editor-motion.png' ) } );
		await set( { card_motion: '' } );
		check( 'editor', 'Card Motion: None puts the cards back', ( await edMotion() ).every( ( v ) => '' === v ) );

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

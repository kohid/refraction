#!/usr/bin/env node
/**
 * Phone Showcase widget (modules/interactions/widgets/phone-showcase.php), SQLite test site, Chromium: steps beside a
 * phone; a step (click, keys) or a tap inside the phone shows its screen; the number replaces the icon of the current
 * step; floating cards (one tied to a step); at most 20 steps; every device of the library and an own frame image;
 * playing by itself (paused while hovered; not for reduced motion); stacked on a phone; the editor.
 *
 * Usage: node scripts/check-phone-showcase.mjs [--site /tmp/rf-ps-site] [--port 9250] [--shots /tmp/phone-showcase-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-ps-site' );
const PORT = arg( 'port', '9250' );
const SHOTS = arg( 'shots', '/tmp/phone-showcase-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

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

function wp( args ) {
	try {
		return execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } );
	} catch ( e ) {
		throw new Error( `wp ${ args.join( ' ' ).slice( 0, 120 ) } failed: ${ String( e.stderr || e.message ).slice( 0, 600 ) }` );
	}
}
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

function page( title, sections, pageSettings ) {
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] ).trim();
	for ( const [ k, v ] of [ [ '_refraction_edit_mode', 'builder' ], [ '_refraction_template_type', 'wp-page' ], [ '_refraction_data', JSON.stringify( sections ) ] ] ) {
		wp( [ 'post', 'meta', 'update', id, k, v ] );
	}
	// Page settings are stored as an array.
	wp( [ 'post', 'meta', 'update', id, '_refraction_page_settings', JSON.stringify( pageSettings ), '--format=json' ] );
	// Full width with the site's header and footer (a theme's narrow content column would hold the sections in).
	wp( [ 'post', 'meta', 'update', id, '_wp_page_template', 'refraction_header_footer' ] );
	return { id: Number( id ), url: `${ BASE }/?page_id=${ id }` };
}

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
	const watch = ( p ) => p.on( 'pageerror', ( e ) => ! /^Transition was (skipped|aborted)/.test( e.message ) && errors.push( `${ e.message } @ ${ p.url() }` ) );
	const at = async ( url, width, height = 800 ) => {
		const p = await ( await browser.newContext( { viewport: { width, height } } ) ).newPage();
		watch( p );
		await p.goto( url );
		return p;
	};

	const img = ( name ) => `${ BASE }/wp-includes/images/${ name }`;
	const w = ( id, settings ) => ( { id, elType: 'widget', widgetType: 'refraction-phone-showcase', settings, elements: [] } );
	const step = ( n, screen ) => ( { _id: `st${ n }`, title: `Step ${ n }`, text: `What happens at step ${ n }.`, icon: { value: 'fas fa-star', library: 'fa-solid' }, ...( screen ? { screen: { url: img( screen ) } } : {} ) } );
	const box = ( elements, extra = {} ) => [ { id: `c${ Math.random().toString( 36 ).slice( 2, 7 ) }`, elType: 'container', isInner: false, settings: { background_background: 'classic', background_color: '#0E4A3A', ...extra }, elements } ];
	const cards = [
		{ _id: 'cd1', title: '4.9', stars: 5, icon: { value: '', library: '' }, x: { size: 100 }, y: { size: 8 } },
		{ _id: 'cd2', title: 'Booked!', text: 'Full grooming, 10:00 AM', step: 2, x: { size: -12 }, y: { size: 24 } },
	];

	try {
		const showcase = page( 'Showcase', box( [ w( 'ps01', { steps: [ step( 1, 'w-logo-blue.png' ), step( 2, 'wordpress-logo.png' ), step( 3 ), step( 4 ) ], cards, button_text: 'Open full demo', button_link: { url: '#demo' }, heading: 'Book your ride\nin four taps', heading_tag: 'h2', description: 'Download the app or call us, day or night.', button2_text: 'Call us', button2_link: { url: 'tel:+441463222222' } } ) ] ), {} );
		const flipped = page( 'Icon positions', box( [ w( 'ps07', { steps: [ step( 1 ) ], cards: [], button_text: 'Call us', button_icon: { value: 'fas fa-phone', library: 'fa-solid' }, button_icon_position: 'after', button_link: { url: '#call' }, button2_text: 'Back', button2_icon_position: 'before', button2_link: { url: '#back' } } ) ] ), {} );
		const badges = page( 'Badges', box( [ w( 'ps06', { steps: [ step( 1 ) ], cards: [], button_text: 'Google Play', button_small: 'Android app on', button_icon: { value: 'fab fa-google-play', library: 'fa-brands' }, button_link: { url: '#play' }, button_bg: '#000000', button_color: '#FFFFFF', button2_text: 'Download on the App Store', button2_look: 'image', button2_image: { url: img( 'w-logo-blue.png' ) }, button2_link: { url: '#store' }, button2_image_height: { unit: 'px', size: 52 } } ) ] ), {} );
		const many = page( 'Many steps', box( [ w( 'ps02', { steps: Array.from( { length: 25 }, ( x, i ) => step( i + 1 ) ), cards: [] } ) ] ), {} );
		const devices = [ 'island', 'notch', 'hole', 'hole-left', 'edge', 'rounded', 'compact', 'classic', 'fold', 'clay', 'outline', 'tablet', 'tablet-wide' ];
		const ratios = { island: 0.488, notch: 0.488, hole: 0.46, 'hole-left': 0.46, edge: 0.47, rounded: 0.47, compact: 0.52, classic: 0.49, fold: 0.87, clay: 0.48, outline: 0.48, tablet: 0.72, 'tablet-wide': 1.39 };
		const library = page( 'Devices', box( [ ...devices.map( ( d, i ) => w( `dv${ i }`, { device: d, color: [ 'black', 'silver', 'gold', 'blue', 'green', 'rose', 'purple', 'white', 'graphite' ][ i % 9 ], steps: [ step( 1 ) ], cards: [], label: '', phone_width: { unit: 'px', size: d.startsWith( 'tablet' ) || 'fold' === d ? 420 : 220 } } ) ), w( 'dvx', { device: 'custom', frame_image: { url: img( 'w-logo-blue.png' ) }, frame_top: { size: 10 }, frame_right: { size: 20 }, frame_bottom: { size: 10 }, frame_left: { size: 20 }, steps: [ step( 1 ) ], cards: [], label: '', phone_width: { unit: 'px', size: 200 } } ) ], { flex_wrap: 'wrap', flex_direction: 'row' } ), {} );
		const auto = page( 'Autoplay', box( [ w( 'ps04', { steps: [ step( 1 ), step( 2 ), step( 3 ) ], cards: [], autoplay: 'yes', interval: { size: 2 } } ) ] ), {} );
		const manyCards = Array.from( { length: 12 }, ( x, i ) => ( { _id: `mc${ i }`, title: `Card ${ i + 1 }`, icon: { value: 'fas fa-check', library: 'fa-solid' }, x: { size: ( i % 2 ) ? 110 : -10 }, y: { size: 5 + ( i * 7 ) } } ) );
		manyCards[ 1 ] = { ...manyCards[ 1 ], __globals__: { card_icon_bg: 'globals/colors?id=primary' } };
		manyCards[ 0 ] = { ...manyCards[ 0 ], card_bg: '#222222', card_title_color: '#FFFFFF', card_icon_bg: '#E20A17', card_icon_color: '#FFFFFF', card_icon_size: { unit: 'px', size: 30 }, card_icon_padding: { unit: 'px', size: 4 }, card_radius: { unit: 'px', size: 2 } };
		const styled = page( 'Card styles', box( [ w( 'ps08', { steps: [ step( 1 ), step( 2 ) ], cards: manyCards, card_icon_size: { unit: 'px', size: 22 }, card_icon_padding: { unit: 'px', size: 6 }, autoplay: 'yes', interval: { size: 3 }, progress_color: '#E20A17', progress_height: { unit: 'px', size: 6 }, progress_radius: { unit: 'px', size: 3 }, progress_inset: { unit: 'px', size: 12 }, progress_position: 'top', step_icon_box_size: { unit: 'px', size: 20 }, step_icon_box_padding: { unit: 'px', size: 5 }, step_icon_box_radius: { unit: 'px', size: 15 }, button_text: 'Google Play', button_icon: { value: 'fab fa-google-play', library: 'fa-brands' }, button_icon_box_padding: { unit: 'px', size: 6 }, button_icon_box_bg: '#FFFFFF', button_icon_box_color: '#E20A17', label: 'Download for free', label_pill: 'yes', label_icon: { value: 'fas fa-taxi', library: 'fa-solid' }, label_pill_icon_size: { unit: 'px', size: 14 }, label_pill_icon_padding: { unit: 'px', size: 7 }, label_pill_typography_typography: 'custom', label_pill_typography_font_size: { unit: 'px', size: 13 } } ), w( 'ps09', { steps: [ step( 1 ), step( 2 ) ], cards: [], autoplay: 'yes', interval: { size: 3 }, progress_show: '' } ) ] ), {} );
		const perScreen = page( 'Per screen size', box( [ w( 'ps10', {
			steps: [ step( 1 ), step( 2 ) ],
			cards: [
				{ _id: 'pc1', title: 'Kept left', x: { size: -20 }, y: { size: 20 }, x_mobile: { size: 10 }, card_scale_mobile: { size: 70 } },
				{ _id: 'pc2', title: 'Gone on phones', x: { size: 110 }, y: { size: 60 }, card_show_mobile: 'none' },
				{ _id: 'pc3', title: 'Clamped', x: { size: 130 }, y: { size: 80 } },
			],
			phone_scale_mobile: { size: 80 },
			phone_offset_y_mobile: { unit: 'px', size: 30 },
			phone_rotate: { size: 6 },
			phone_rotate_mobile: { size: 0 },
			card_padding_mobile: { unit: 'px', top: '4', right: '6', bottom: '4', left: '6', isLinked: false },
			card_radius_mobile: { unit: 'px', size: 4 },
		} ) ] ), {} );
		const placed = page( 'Card placing', box( [ w( 'ps11', {
			steps: [ step( 1 ) ],
			cards: [
				{ _id: 'pl1', title: 'From the right and bottom', card_h: 'end', card_offset_x_end: { unit: 'px', size: 10 }, card_v: 'end', card_offset_y_end: { unit: 'px', size: 20 } },
				{ _id: 'pl2', title: 'From the left and top', card_offset_x: { unit: '%', size: 5 }, card_offset_y: { unit: 'px', size: 40 } },
				{ _id: 'pl3', title: 'Old place', x: { size: 100 }, y: { size: 50 } },
				{ _id: 'pl4', title: 'Drag me', card_offset_x: { unit: '%', size: 10 }, card_offset_y: { unit: '%', size: 10 } },
			],
			phone_width: { unit: 'px', size: 320 },
		} ) ] ), {} );
		// 0.128.0: on phones, the phone first, then the text above, with the steps hidden.
		const reordered = page( 'Phone layout reordered', box( [ w( 'ps12', { steps: [ step( 1 ), step( 2 ) ], cards: [], label: 'Taxi app', heading: 'Book in four taps', description: 'Day or night.', parts_order_mobile: 'phone-text-steps', steps_display_mobile: 'hide' } ) ] ), {} );
		// 0.134.0: Phone On The, On Small Screens and the Progress Bar position per screen size.
		const perView = page( 'Phone showcase per view', box( [ w( 'ps20', { steps: [ step( 1 ), step( 2 ) ], cards: [], autoplay: 'yes', interval: { size: 3 }, phone_side: 'left', phone_side_tablet: 'right', stack_order_phone_sm: 'phone', progress_position_phone_md: 'top' } ) ] ), {} );
		const phoneOnly = page( 'Phone layout', box( [ w( 'ps05', { steps: [ step( 1 ), step( 2 ) ], cards, cards_phone: '', stack_order: 'phone' } ) ] ), {} );

		const state = ( p, id ) => p.evaluate( ( wid ) => {
			const root = document.querySelector( `[data-id="${ wid }"] .rf-showcase` );
			const steps = [ ...root.querySelectorAll( '.rf-showcase__step' ) ];
			const shots = [ ...root.querySelectorAll( '.rf-phone__shot' ) ];
			const current = steps.findIndex( ( s ) => s.classList.contains( 'is-active' ) );
			const badge = steps[ current ].querySelector( '.rf-showcase__badge' );
			return {
				at: current,
				n: steps.length,
				selected: steps.map( ( s ) => s.getAttribute( 'aria-selected' ) ).join(),
				shot: shots.findIndex( ( s ) => s.classList.contains( 'is-active' ) ),
				past: shots.map( ( s ) => s.classList.contains( 'is-past' ) ).join(),
				number: getComputedStyle( badge.querySelector( '.rf-showcase__number' ) ).display !== 'none' ? badge.querySelector( '.rf-showcase__number' ).textContent : '',
				icon: getComputedStyle( badge.querySelector( '.rf-showcase__icon' ) ).display,
				cards: [ ...root.querySelectorAll( '.rf-showcase__card' ) ].map( ( c ) => c.classList.contains( 'is-hidden' ) ? 'hidden' : 'shown' ).join(),
				focus: root.ownerDocument.activeElement === steps[ current ],
			};
		}, id );

		// ------------------------------------------------------------ the steps and the phone
		const d = await at( showcase.url, 1280, 900 );
		await sleep( 800 );
		const intro = await d.evaluate( () => {
			const root = document.querySelector( '[data-id="ps01"] .rf-showcase__side' );
			const order = [ ...root.querySelectorAll( '.rf-showcase__label, .rf-showcase__heading, .rf-showcase__description, .rf-showcase__steps, .rf-showcase__buttons' ) ].map( ( e ) => e.className.replace( 'rf-showcase__', '' ).split( ' ' )[ 0 ] );
			const h = root.querySelector( '.rf-showcase__heading' );
			const b = [ ...root.querySelectorAll( '.rf-showcase__button' ) ];
			const r = b.map( ( x ) => x.getBoundingClientRect() );
			return { order: order.join( ',' ), tag: h?.tagName, lines: h?.querySelectorAll( 'br' ).length, size: parseFloat( getComputedStyle( h ).fontSize ), desc: root.querySelector( '.rf-showcase__description' )?.textContent, buttons: b.map( ( x ) => [ x.className.replace( /.*--/, '' ), x.getAttribute( 'href' ), x.textContent.trim() ] ), sameRow: 2 === r.length && Math.abs( r[ 0 ].top - r[ 1 ].top ) < 2 && r[ 1 ].left > r[ 0 ].right, outline: b[ 1 ] ? getComputedStyle( b[ 1 ] ).backgroundColor : '' };
		} );
		check( 'intro', 'the text above the steps, then the heading (h2, its line break kept) and the description, then the steps and the buttons', 'label,heading,description,steps,buttons' === intro.order && 'H2' === intro.tag && 1 === intro.lines && intro.size > 24 && 'Download the app or call us, day or night.' === intro.desc, JSON.stringify( intro ) );
		check( 'buttons', 'two buttons side by side: the first filled, the second an outline with its own link', 2 === intro.buttons.length && 'primary' === intro.buttons[ 0 ][ 0 ] && 'secondary' === intro.buttons[ 1 ][ 0 ] && 'tel:+441463222222' === intro.buttons[ 1 ][ 1 ] && intro.sameRow && 'rgba(0, 0, 0, 0)' === intro.outline, JSON.stringify( intro ) );
		await d.locator( '[data-id="ps01"]' ).screenshot( { path: join( SHOTS, 'heading-two-buttons.png' ) } );

		const bd = await at( badges.url, 1280, 900 );
		await sleep( 600 );
		const badge = await bd.evaluate( () => {
			const [ a, b ] = document.querySelectorAll( '[data-id="ps06"] .rf-showcase__button' );
			const icon = a.querySelector( '.rf-showcase__button-icon' ),
				words = a.querySelector( '.rf-showcase__button-words' );
			const pic = b.querySelector( 'img' );
			return {
				order: [ ...a.children ].map( ( c ) => c.className.replace( 'rf-showcase__button-', '' ) ).join(), small: a.querySelector( '.rf-showcase__button-small' )?.textContent, text: a.querySelector( '.rf-showcase__button-text' )?.textContent, arrow: !! a.querySelector( ':scope > svg' ), iconSvg: !! icon?.querySelector( 'svg, i' ),
				smallAbove: a.querySelector( '.rf-showcase__button-small' ).getBoundingClientRect().bottom <= a.querySelector( '.rf-showcase__button-text' ).getBoundingClientRect().top + 1, iconLeft: icon.getBoundingClientRect().right <= words.getBoundingClientRect().left,
				img: { alt: pic?.alt, h: Math.round( pic?.getBoundingClientRect().height || 0 ), loaded: pic?.naturalWidth > 0, bg: getComputedStyle( b ).backgroundColor, pad: getComputedStyle( b ).paddingLeft, text: b.textContent.trim(), href: b.getAttribute( 'href' ) },
			};
		} );
		check( 'buttons', 'text and icon: the icon before, a small line above the text (a store badge), no arrow', 'icon,words' === badge.order && 'Android app on' === badge.small && 'Google Play' === badge.text && ! badge.arrow && badge.iconSvg && badge.smallAbove && badge.iconLeft, JSON.stringify( badge ) );
		check( 'buttons', 'image only: just the image (52px high), the text as its alt text, no background or padding', 'Download on the App Store' === badge.img.alt && 52 === badge.img.h && badge.img.loaded && 'rgba(0, 0, 0, 0)' === badge.img.bg && '0px' === badge.img.pad && '' === badge.img.text && '#store' === badge.img.href, JSON.stringify( badge.img ) );
		await bd.locator( '[data-id="ps06"] .rf-showcase__buttons' ).screenshot( { path: join( SHOTS, 'badge-buttons.png' ) } );
		const fl = await bd.context().newPage();
		await fl.goto( flipped.url );
		await sleep( 600 );
		const flip = await fl.evaluate( () => [ ...document.querySelectorAll( '[data-id="ps07"] .rf-showcase__button' ) ].map( ( a ) => [ ...a.children ].map( ( c ) => ( 'svg' === c.tagName.toLowerCase() ? 'arrow' : c.className.replace( 'rf-showcase__button-', '' ) || 'text' ) ).join() ) );
		check( 'buttons', 'Icon Position: a chosen icon after the text, and the default arrow before it', 'text,icon' === flip[ 0 ] && 'arrow,text' === flip[ 1 ], JSON.stringify( flip ) );
		await fl.close();
		await bd.context().close();
		const phone = await d.evaluate( () => {
			const body = document.querySelector( '[data-id="ps01"] .rf-phone__body' ).getBoundingClientRect();
			const cut = document.querySelector( '[data-id="ps01"] .rf-phone__cutout' ).getBoundingClientRect();
			const side = document.querySelector( '[data-id="ps01"] .rf-showcase__side' ).getBoundingClientRect();
			return { ratio: body.width / body.height, cut: cut.width / body.width, time: document.querySelector( '[data-id="ps01"] .rf-phone__time' )?.textContent, right: body.left > side.right, img: document.querySelector( '[data-id="ps01"] .rf-phone__shot.is-active img' )?.naturalWidth > 0, button: document.querySelector( '[data-id="ps01"] .rf-showcase__button' )?.getAttribute( 'href' ) };
		} );
		check( 'phone', 'a phone with a camera island and a status bar (9:41) to the right of the steps, showing the first screen', Math.abs( phone.ratio - 0.488 ) < 0.01 && Math.abs( phone.cut - 0.29 ) < 0.02 && '9:41' === phone.time && phone.right && phone.img && '#demo' === phone.button, JSON.stringify( phone ) );
		let s = await state( d, 'ps01' );
		check( 'steps', 'the first step is current, shows its number in place of its icon; a card tied to step 2 waits hidden', 0 === s.at && 0 === s.shot && '1' === s.number && 'none' === s.icon && 'true,false,false,false' === s.selected && 'shown,hidden' === s.cards, JSON.stringify( s ) );
		await d.locator( '[data-id="ps01"]' ).screenshot( { path: join( SHOTS, 'showcase-1.png' ) } );
		await d.click( '[data-id="ps01"] .rf-showcase__step >> nth=1' );
		await sleep( 600 );
		s = await state( d, 'ps01' );
		check( 'steps', 'clicking step 2 shows its screen (the first slides out); its card pops in', 1 === s.at && 1 === s.shot && 'true,false,false,false' === s.past && '2' === s.number && 'shown,shown' === s.cards, JSON.stringify( s ) );
		await d.locator( '[data-id="ps01"]' ).screenshot( { path: join( SHOTS, 'showcase-2.png' ) } );
		const sbox = await d.locator( '[data-id="ps01"] .rf-phone__screen' ).boundingBox();
		await d.mouse.click( sbox.x + ( sbox.width / 2 ), sbox.y + ( sbox.height / 2 ) );
		await sleep( 600 );
		s = await state( d, 'ps01' );
		check( 'steps', 'a tap inside the phone shows the next step (a placeholder screen when it has no image)', 2 === s.at && 2 === s.shot && 'Step 3' === ( await d.evaluate( () => document.querySelector( '[data-id="ps01"] .rf-phone__shot.is-active .rf-phone__placeholder' )?.textContent.replace( /^\d+/, '' ) ) ), JSON.stringify( s ) );
		await d.mouse.click( sbox.x + ( sbox.width / 2 ), sbox.y + ( sbox.height / 2 ) );
		await sleep( 300 );
		await d.mouse.click( sbox.x + ( sbox.width / 2 ), sbox.y + ( sbox.height / 2 ) );
		await sleep( 600 );
		check( 'steps', 'after the last step a tap starts again at the first', 0 === ( await state( d, 'ps01' ) ).at );
		await d.focus( '[data-id="ps01"] .rf-showcase__step.is-active' );
		await d.keyboard.press( 'ArrowDown' );
		await sleep( 300 );
		s = await state( d, 'ps01' );
		check( 'keyboard', 'the steps are tabs: the down arrow shows and focuses the next one', 1 === s.at && s.focus && 'false,true,false,false' === s.selected, JSON.stringify( s ) );
		await d.keyboard.press( 'End' );
		await sleep( 300 );
		check( 'keyboard', 'End: the last step', 3 === ( await state( d, 'ps01' ) ).at );
		const tabs = await d.evaluate( () => {
			const list = document.querySelector( '[data-id="ps01"] [role="tablist"]' ); const panel = document.querySelector( '[data-id="ps01"] [role="tabpanel"]' ); const active = list.querySelector( '[aria-selected="true"]' ); return list && panel && active.getAttribute( 'aria-controls' ) === panel.id && panel.getAttribute( 'aria-labelledby' ) === active.id;
		} );
		check( 'keyboard', 'tab list, tabs and the screen as their panel are named for screen readers', tabs );
		await d.context().close();

		// ------------------------------------------------------------ at most 20
		const m = await at( many.url, 1280, 900 );
		await sleep( 500 );
		check( 'steps', 'at most 20 steps (25 given)', 20 === ( await state( m, 'ps02' ) ).n );
		await m.context().close();

		// ------------------------------------------------------------ the device library and an own frame
		const lib = await at( library.url, 1400, 1000 );
		await sleep( 1000 );
		const shapes = await lib.evaluate( ( list ) => list.map( ( dev, i ) => {
			const b = document.querySelector( `[data-id="dv${ i }"] .rf-phone__body` ).getBoundingClientRect(); const cut = document.querySelector( `[data-id="dv${ i }"] .rf-phone__cutout` ); return [ dev, Math.round( ( b.width / b.height ) * 100 ) / 100, getComputedStyle( cut ).display, getComputedStyle( document.querySelector( `[data-id="dv${ i }"] .rf-phone__body` ) ).backgroundColor ];
		} ), devices );
		const wrong = shapes.filter( ( [ dev, ratio ] ) => Math.abs( ratio - ratios[ dev ] ) > 0.02 );
		check( 'devices', 'all 13 devices of the library draw at their own shape', 13 === shapes.length && 0 === wrong.length, JSON.stringify( wrong.length ? wrong : shapes ) );
		const cuts = Object.fromEntries( shapes.map( ( [ dev, , cut ] ) => [ dev, cut ] ) );
		check( 'devices', 'each with its own cutout (island, notch, camera hole; none on the edge-to-edge and the tablets)', 'block' === cuts.island && 'block' === cuts.notch && 'block' === cuts.hole && 'none' === cuts.edge && 'none' === cuts.tablet, JSON.stringify( cuts ) );
		const colorsSeen = new Set( shapes.filter( ( x ) => ! [ 'outline', 'clay' ].includes( x[ 0 ] ) ).map( ( x ) => x[ 3 ] ) );
		check( 'devices', 'and the chosen colors', colorsSeen.size >= 6, [ ...colorsSeen ].join( ' ' ) );
		const own = await lib.evaluate( () => {
			const b = document.querySelector( '[data-id="dvx"] .rf-phone__body' ).getBoundingClientRect(); const sc = document.querySelector( '[data-id="dvx"] .rf-phone__screen' ).getBoundingClientRect(); const fr = document.querySelector( '[data-id="dvx"] .rf-phone__frame' ); return { frame: !! fr && fr.naturalWidth > 0, top: Math.round( ( ( sc.top - b.top ) / b.height ) * 100 ), left: Math.round( ( ( sc.left - b.left ) / b.width ) * 100 ), z: getComputedStyle( fr ).zIndex };
		} );
		check( 'devices', 'my own frame image: the screen sits where it is set (10% down, 20% in), under the picture', own.frame && 10 === own.top && 20 === own.left && '1' === own.z, JSON.stringify( own ) );
		await lib.screenshot( { path: join( SHOTS, 'devices.png' ), fullPage: true } );
		await lib.context().close();

		// ------------------------------------------------------------ playing by itself
		const a = await at( auto.url, 1280, 900 );
		await a.mouse.move( 5, 5 );
		await sleep( 2600 );
		check( 'autoplay', 'it moves on by itself after the time per step (2 s), with the timing line', 1 === ( await state( a, 'ps04' ) ).at && ( await a.evaluate( () => document.querySelector( '[data-id="ps04"] .rf-showcase' ).classList.contains( 'is-playing' ) ) ) );
		await a.hover( '[data-id="ps04"] .rf-phone__screen' );
		await sleep( 2600 );
		check( 'autoplay', 'and waits while hovered', 1 === ( await state( a, 'ps04' ) ).at );
		await a.context().close();
		const rctx = await browser.newContext( { viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' } );
		const r = await rctx.newPage();
		watch( r );
		await r.goto( auto.url );
		await sleep( 2600 );
		check( 'autoplay', 'not for visitors who ask for reduced motion', 0 === ( await state( r, 'ps04' ) ).at );
		await rctx.close();

		// ------------------------------------------------------------ card styles, icon size, progress bar
		const cs = await at( styled.url, 1280, 900 );
		await cs.mouse.move( 5, 5 );
		await sleep( 1200 );
		const look = await cs.evaluate( () => {
			const cardsEls = [ ...document.querySelectorAll( '[data-id="ps08"] .rf-showcase__card' ) ];
			const icon = ( el ) => {
				const i = el.querySelector( '.rf-showcase__card-icon' );
				const st = getComputedStyle( i );
				return { box: Math.round( i.getBoundingClientRect().width ), pad: st.paddingLeft, bg: st.backgroundColor };
			};
			const t = document.querySelector( '[data-id="ps08"] .rf-showcase__step.is-active .rf-showcase__timer' );
			const step1 = t.parentElement.getBoundingClientRect();
			const tr = t.getBoundingClientRect();
			const ts = getComputedStyle( t );
			const off = document.querySelector( '[data-id="ps09"] .rf-showcase__timer' );
			return {
				count: cardsEls.length,
				first: { ...icon( cardsEls[ 0 ] ), cardBg: getComputedStyle( cardsEls[ 0 ] ).backgroundColor, title: getComputedStyle( cardsEls[ 0 ].querySelector( '.rf-showcase__card-title' ) ).color },
				second: { ...icon( cardsEls[ 1 ] ), cardBg: getComputedStyle( cardsEls[ 1 ] ).backgroundColor },
				timer: { color: ts.backgroundColor, h: Math.round( tr.height ), top: Math.round( tr.top - step1.top ), left: Math.round( tr.left - step1.left ), radius: ts.borderRadius },
				off: getComputedStyle( off ).display,
			};
		} );
		const icons = await cs.evaluate( () => {
			const root = document.querySelector( '[data-id="ps08"]' );
			const stepBadge = root.querySelector( '.rf-showcase__step:not(.is-active) .rf-showcase__badge' );
			const bicon = root.querySelector( '.rf-showcase__button-icon' );
			const lb = root.querySelector( '.rf-showcase__label-badge' );
			const width = ( el ) => Math.round( el.getBoundingClientRect().width );
			return {
				step: { box: width( stepBadge ), radius: getComputedStyle( stepBadge ).borderRadius, icon: Math.round( stepBadge.querySelector( 'svg, i' ).getBoundingClientRect().height ) },
				button: { pad: getComputedStyle( bicon ).paddingTop, bg: getComputedStyle( bicon ).backgroundColor, color: getComputedStyle( bicon ).color },
				label: { pad: getComputedStyle( lb ).paddingTop, icon: Math.round( lb.querySelector( 'svg, i' ).getBoundingClientRect().height ), font: getComputedStyle( root.querySelector( '.rf-showcase__label' ) ).fontSize },
				globalCard: getComputedStyle( root.querySelectorAll( '.rf-showcase__card-icon' )[ 1 ] ).backgroundColor,
			};
		} );
		check( 'icons', 'every icon has its own settings: step icons 20px in 5px padding with round corners; button icons with padding, background and colour; the pill label\'s icon 14px in 7px padding and the pill\'s own 13px font', 30 === icons.step.box && 20 === icons.step.icon && '15px' === icons.step.radius && '6px' === icons.button.pad && 'rgb(255, 255, 255)' === icons.button.bg && 'rgb(226, 10, 23)' === icons.button.color && '7px' === icons.label.pad && 14 === icons.label.icon && '13px' === icons.label.font, JSON.stringify( icons ) );
		check( 'globals', 'a Global Color picked on one floating card\'s icon background shows on the page', 'rgb(110, 193, 228)' === icons.globalCard, icons.globalCard );
		check( 'cards', 'more than 8 floating cards (12 given, up to 100)', 12 === look.count, look.count );
		check( 'cards', 'each card has its own Style tab: the first is dark with a red 30px icon in 4px padding; the others keep the shared style (22px icons, 6px padding)', 'rgb(34, 34, 34)' === look.first.cardBg && 'rgb(255, 255, 255)' === look.first.title && 'rgb(226, 10, 23)' === look.first.bg && 38 === look.first.box && '4px' === look.first.pad && 34 === look.second.box && '6px' === look.second.pad && 'rgb(34, 34, 34)' !== look.second.cardBg, JSON.stringify( look ) );
		check( 'progress bar', 'its own style: red, 6px high, rounded, 12px in from the sides (inside the 1px step border), at the top of the step; switched off it does not show', 'rgb(226, 10, 23)' === look.timer.color && 6 === look.timer.h && look.timer.top <= 1 && Math.abs( look.timer.left - 12 ) <= 1 && '3px' === look.timer.radius && 'none' === look.off, JSON.stringify( look ) );
		await cs.locator( '[data-id="ps08"]' ).screenshot( { path: join( SHOTS, 'card-styles.png' ) } );
		await cs.context().close();

		// ------------------------------------------------------------ a phone screen
		const pctx = await browser.newContext( { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } );
		const p = await pctx.newPage();
		watch( p );
		await p.goto( phoneOnly.url );
		await sleep( 800 );
		const small = await p.evaluate( () => {
			const dev = document.querySelector( '[data-id="ps05"] .rf-showcase__device' ).getBoundingClientRect(); const side = document.querySelector( '[data-id="ps05"] .rf-showcase__side' ).getBoundingClientRect(); return { stacked: dev.bottom <= side.top + 1, sideways: document.documentElement.scrollWidth > window.innerWidth, cards: [ ...document.querySelectorAll( '[data-id="ps05"] .rf-showcase__card' ) ].map( ( c ) => getComputedStyle( c ).display ).join() };
		} );
		check( 'phone screen', 'on a phone: the phone first (as set), then the steps; no sideways scroll; cards hidden (as set)', small.stacked && ! small.sideways && 'none,none' === small.cards, JSON.stringify( small ) );
		await p.screenshot( { path: join( SHOTS, 'small.png' ), fullPage: true } );
		await p.goto( reordered.url );
		await sleep( 800 );
		const order = await p.evaluate( () => {
			const root = document.querySelector( '[data-id="ps12"]' );
			const top = ( sel ) => Math.round( root.querySelector( sel ).getBoundingClientRect().top );
			return { device: top( '.rf-showcase__device' ), intro: top( '.rf-showcase__intro' ), steps: getComputedStyle( root.querySelector( '.rf-showcase__steps' ) ).display, sideways: document.documentElement.scrollWidth > window.innerWidth };
		} );
		const views = {};
		for ( const width of [ 1280, 1024, 430, 393 ] ) {
			const vp = await at( perView.url, width, 900 );
			await sleep( 900 );
			views[ width ] = await vp.evaluate( () => {
				const root = document.querySelector( '[data-id="ps20"]' );
				const dev = root.querySelector( '.rf-showcase__device' ).getBoundingClientRect();
				const side = root.querySelector( '.rf-showcase__side' ).getBoundingClientRect();
				const timer = root.querySelector( '.rf-showcase__timer' );
				// A positioned element's top / bottom read back as pixels: the side that is set reads the gap (0px).
				return { phoneLeft: dev.right <= side.left + 1, phoneRight: dev.left >= side.right - 1, phoneFirst: dev.bottom <= side.top + 1, stepsFirst: side.bottom <= dev.top + 1, timerTop: timer ? getComputedStyle( timer ).top : 'none', timerBottom: timer ? getComputedStyle( timer ).bottom : 'none' };
			} );
			await vp.context().close();
		}
		check( 'per view', 'Phone On The: left on desktop, right from 1024 (its own setting)', views[ 1280 ].phoneLeft && views[ 1024 ].phoneRight, JSON.stringify( views ) );
		check( 'per view', 'On Small Screens: steps first at 430, the phone first at 393 (its own setting)', views[ 430 ].stepsFirst && views[ 393 ].phoneFirst, JSON.stringify( views ) );
		check( 'per view', 'Progress Bar at the bottom on desktop, at the top from 430', '0px' === views[ 1280 ].timerBottom && '0px' !== views[ 1280 ].timerTop && '0px' === views[ 430 ].timerTop && '0px' === views[ 393 ].timerTop, JSON.stringify( views ) );
		check( 'phone screen', 'Order Of The Parts on phones: the phone, then the text above; Steps hidden on phones', order.device < order.intro && 'none' === order.steps && ! order.sideways, JSON.stringify( order ) );
		await p.screenshot( { path: join( SHOTS, 'small-reordered.png' ), fullPage: true } );
		const wide = await browser.newContext( { viewport: { width: 1280, height: 900 } } );
		const wp2 = await wide.newPage();
		await wp2.goto( reordered.url );
		await sleep( 600 );
		const big = await wp2.evaluate( () => {
			const root = document.querySelector( '[data-id="ps12"]' );
			const r = ( sel ) => root.querySelector( sel ).getBoundingClientRect();
			return { steps: getComputedStyle( root.querySelector( '.rf-showcase__steps' ) ).display, beside: r( '.rf-showcase__side' ).right <= r( '.rf-showcase__device' ).left + 1 };
		} );
		check( 'phone screen', 'a bigger screen keeps the steps, beside the phone', 'none' !== big.steps && big.beside, JSON.stringify( big ) );
		await wide.close();

		// Per screen size: the phone's scale, place and tilt, each card's place, size and showing, card padding/corners.
		const perScreenLook = async ( pg ) => pg.evaluate( () => {
			const root = document.querySelector( '[data-id="ps10"]' );
			const dev = root.querySelector( '.rf-showcase__device' );
			const ds = getComputedStyle( dev );
			const cards = [ ...root.querySelectorAll( '.rf-showcase__card' ) ].map( ( c ) => {
				const cs = getComputedStyle( c );
				// Layout boxes (offsetLeft: where its middle is, before its own -50% shift), so the phone's tilt does not count.
				return { display: cs.display, scale: cs.scale, across: Math.round( c.offsetLeft / dev.offsetWidth * 100 ), pad: cs.paddingTop, radius: cs.borderTopLeftRadius };
			} );
			return { scale: ds.scale, rotate: ds.rotate, translate: ds.translate, cards };
		} );
		await p.goto( perScreen.url );
		await sleep( 800 );
		const ph = await perScreenLook( p );
		check( 'per screen', 'on a phone: the phone at 80%, 30px lower, not tilted (tilted 6° on desktop)', '0.8' === ph.scale && /30px/.test( ph.translate ) && ( 'none' === ph.rotate || '0deg' === ph.rotate ), JSON.stringify( ph ) );
		check( 'per screen', 'on a phone: a card with a phone place keeps it (10%) at 70% size; one set to hide is hidden; one without stays inside the phone', Math.abs( ph.cards[ 0 ].across - 10 ) <= 6 && '0.7' === ph.cards[ 0 ].scale && 'none' === ph.cards[ 1 ].display && ph.cards[ 2 ].across <= 66 && '4px' === ph.cards[ 0 ].pad && '4px' === ph.cards[ 0 ].radius, JSON.stringify( ph.cards ) );
		await p.screenshot( { path: join( SHOTS, 'per-screen-phone.png' ), fullPage: true } );
		await pctx.close();
		const dk = await browser.newPage( { viewport: { width: 1280, height: 900 } } );
		watch( dk );
		await dk.goto( perScreen.url );
		await sleep( 800 );
		const dt = await perScreenLook( dk );
		check( 'per screen', 'on desktop: the phone at full size and tilted 6°; all three cards shown where set (-20%, 110%, 130%)', ( 'none' === dt.scale || '1' === dt.scale ) && '6deg' === dt.rotate && dt.cards.every( ( c ) => 'none' !== c.display ) && Math.abs( dt.cards[ 0 ].across + 20 ) <= 6 && Math.abs( dt.cards[ 2 ].across - 130 ) <= 6, JSON.stringify( dt ) );
		await dk.close();

		// ------------------------------------------------------------ the editor
		const ectx = await browser.newContext( { viewport: { width: 1500, height: 950 } } );
		const e = await ectx.newPage();
		watch( e );
		await e.goto( `${ BASE }/wp-login.php` );
		await e.fill( '#user_login', 'admin' );
		await e.fill( '#user_pass', 'admin' );
		await Promise.all( [ e.waitForURL( /wp-admin/, { timeout: 120000 } ), e.click( '#wp-submit' ) ] );
		await e.goto( `${ BASE }/wp-admin/post.php?post=${ showcase.id }&action=refraction`, { waitUntil: 'domcontentloaded', timeout: 120000 } );
		await e.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 120000 } );
		await sleep( 3500 );
		const frame = e.frame( { name: 'refraction-preview-iframe' } );
		const stepBox = await frame.locator( '[data-id="ps01"] .rf-showcase__step >> nth=2' ).boundingBox();
		await frame.click( '[data-id="ps01"] .rf-showcase__step >> nth=2', { position: { x: stepBox.width - 30, y: stepBox.height / 2 } } );
		await sleep( 800 );
		const ed = await frame.evaluate( () => ( { phone: !! document.querySelector( '[data-id="ps01"] .rf-phone__body' ), at: [ ...document.querySelectorAll( '[data-id="ps01"] .rf-showcase__step' ) ].findIndex( ( x ) => x.classList.contains( 'is-active' ) ) } ) );
		const panel = await e.evaluate( () => {
			const c = window.refraction.widgetsCache[ 'refraction-phone-showcase' ]?.controls || {}; return { max: c.steps?.max_items, devices: Object.keys( c.device?.options || {} ).length, cards: c.cards?.max_items };
		} );
		check( 'editor', 'the preview draws it and a click on a step works there; up to 20 steps, 14 device choices (13 and my own frame), up to 100 cards', ed.phone && 2 === ed.at && 20 === panel.max && 14 === panel.devices && 100 === panel.cards, JSON.stringify( [ ed, panel ] ) );

		// 0.197.0: typing in a text setting changes only that text: no server render, the widget is not drawn again,
		// the step being looked at stays; HTML is shown as typed and new lines break. An emptied text or a style change
		// in the same edit still draws the widget again.
		let serverRenders = 0;
		e.on( 'request', ( req ) => {
			if ( /admin-ajax\.php/.test( req.url() ) && /render_widget/.test( req.postData() || '' ) ) {
				serverRenders++;
			}
		} );
		const textState = () => frame.evaluate( () => {
			const root = document.querySelector( '[data-id="ps01"]' );
			const q = ( sel ) => root.querySelector( sel );
			return { kept: !! q( '.rf-showcase' )?.rfMark, at: [ ...root.querySelectorAll( '.rf-showcase__step' ) ].findIndex( ( x ) => x.classList.contains( 'is-active' ) ), heading: q( '.rf-showcase__heading' )?.innerHTML, description: q( '.rf-showcase__description' )?.innerHTML, step2: q( '.rf-showcase__step[data-step="1"] .rf-showcase__title' )?.textContent, step2text: q( '.rf-showcase__step[data-step="1"] .rf-showcase__text' )?.textContent, step3: q( '.rf-showcase__step[data-step="2"] .rf-showcase__title' )?.textContent, shot3: q( '.rf-phone__shot[data-step="2"] .rf-phone__placeholder' )?.textContent, card: q( '.rf-showcase__card.refraction-repeater-item-cd2 .rf-showcase__card-text' )?.textContent, button: q( '.rf-showcase__button--primary' )?.textContent.trim(), label: !! q( '.rf-showcase__label' ) };
		} );
		const typeText = async ( fn ) => {
			await frame.evaluate( () => {
				document.querySelector( '[data-id="ps01"] .rf-showcase' ).rfMark = 1;
			} );
			const before = serverRenders;
			await e.evaluate( fn );
			await sleep( 1500 );
			return { renders: serverRenders - before, ...( await textState() ) };
		};
		const tHeading = await typeText( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'ps01' ), settings: { heading: 'Ride <b>now</b>\nor later' } } ) );
		check( 'editor', 'typing the Heading changes only the heading: no server render, the widget stays, step 3 stays shown, HTML shown as typed, a new line breaks', 0 === tHeading.renders && tHeading.kept && 2 === tHeading.at && /^Ride &lt;b&gt;now&lt;\/b&gt;<br>\s*or later$/.test( tHeading.heading || '' ), JSON.stringify( tHeading ) );
		const tDesc = await typeText( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'ps01' ), settings: { description: 'Any time, day or night.' } } ) );
		check( 'editor', 'typing the Description changes it in place too', 0 === tDesc.renders && tDesc.kept && 2 === tDesc.at && 'Any time, day or night.' === tDesc.description, JSON.stringify( tDesc ) );
		const tStep = await typeText( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'ps01' ).repeaters.steps.children[ 2 ], settings: { title: 'Pick a car' } } ) );
		check( 'editor', 'typing a step\'s Title (a repeater row) changes its title and the phone\'s placeholder screen in place, step 3 stays shown', 0 === tStep.renders && tStep.kept && 2 === tStep.at && 'Pick a car' === tStep.step3 && /Pick a car/.test( tStep.shot3 || '' ) && 'Step 2' === tStep.step2, JSON.stringify( tStep ) );
		const tStepText = await typeText( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'ps01' ).repeaters.steps.children[ 1 ], settings: { text: 'Choose the size.' } } ) );
		check( 'editor', 'typing a step\'s Description changes it in place (the second text of the same row)', 0 === tStepText.renders && tStepText.kept && 'Choose the size.' === tStepText.step2text, JSON.stringify( tStepText ) );
		const tCard = await typeText( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'ps01' ).repeaters.cards.children[ 1 ], settings: { text: 'Grooming, 11:00 AM' } } ) );
		check( 'editor', 'typing a floating card\'s text changes it in place', 0 === tCard.renders && tCard.kept && 'Grooming, 11:00 AM' === tCard.card, JSON.stringify( tCard ) );
		const tButton = await typeText( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'ps01' ), settings: { button_text: 'Open the demo' } } ) );
		check( 'editor', 'typing a button\'s text changes it in place', 0 === tButton.renders && tButton.kept && 'Open the demo' === tButton.button, JSON.stringify( tButton ) );
		const tEmpty = await typeText( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'ps01' ), settings: { description: '' } } ) );
		check( 'editor', 'emptying a text draws the widget again, so the empty part goes away as on the site', tEmpty.renders > 0 && ! tEmpty.kept && undefined === tEmpty.description, JSON.stringify( tEmpty ) );
		const tMixed = await typeText( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'ps01' ), settings: { heading: 'Mixed edit', heading_tag: 'h3' } } ) );
		const mixedTag = await frame.evaluate( () => document.querySelector( '[data-id="ps01"] .rf-showcase__heading' )?.tagName );
		check( 'editor', 'a text and another setting changed together still draw the widget again (the heading tag takes effect)', tMixed.renders > 0 && 'H3' === mixedTag && 'Mixed edit' === tMixed.heading, JSON.stringify( { tMixed, mixedTag } ) );

		// 0.134.0: Phone On The chosen at 1024 shows at once in the 1024 preview only.
		const side = () => frame.evaluate( () => {
			const root = document.querySelector( '[data-id="ps01"]' );
			const dev = root.querySelector( '.rf-showcase__device' ).getBoundingClientRect();
			const sd = root.querySelector( '.rf-showcase__side' ).getBoundingClientRect();
			if ( dev.right <= sd.left + 1 ) {
				return 'left';
			}

			return dev.left >= sd.right - 1 ? 'right' : 'stacked';
		} );
		await e.evaluate( () => refraction.changeDeviceMode( 'tablet' ) );
		await sleep( 1500 );
		const tabletBefore = await side();
		await e.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'ps01' ), settings: { phone_side_tablet: 'left' } } ) );
		await sleep( 1200 );
		const tabletAfter = await side();
		await e.evaluate( () => refraction.changeDeviceMode( 'desktop' ) );
		await sleep( 1500 );
		const desktopAfter = await side();
		check( 'editor', 'Phone On The set to Left at 1024 shows at once in the 1024 preview; desktop keeps the right', 'right' === tabletBefore && 'left' === tabletAfter && 'right' === desktopAfter, JSON.stringify( { tabletBefore, tabletAfter, desktopAfter } ) );

		// Placing cards: from the phone's edges, the old middle-based place kept; dragging one in the editor.
		const pv = await browser.newPage( { viewport: { width: 1280, height: 900 } } );
		watch( pv );
		await pv.goto( placed.url );
		await sleep( 900 );
		const edges = await pv.evaluate( () => {
			const root = document.querySelector( '[data-id="ps11"]' );
			const cards = [ ...root.querySelectorAll( '.rf-showcase__card' ) ];
			const box = cards[ 0 ].offsetParent;
			const W = box.offsetWidth;
			const H = box.offsetHeight;
			const c = ( i ) => ( { l: cards[ i ].offsetLeft, t: cards[ i ].offsetTop, w: cards[ i ].offsetWidth, h: cards[ i ].offsetHeight } );
			const a = c( 0 );
			const b = c( 1 );
			const old = c( 2 );
			return { right: W - ( a.l + a.w ), bottom: H - ( a.t + a.h ), left: Math.round( b.l / W * 100 ), top: b.t, oldMiddle: Math.round( old.l / W * 100 ), oldShift: getComputedStyle( cards[ 2 ] ).translate };
		} );
		check( 'placing', 'Horizontal / Vertical Orientation with Offset: 10px from the right, 20px from the bottom; 5% from the left, 40px from the top', 10 === edges.right && 20 === edges.bottom && 5 === edges.left && 40 === edges.top, JSON.stringify( edges ) );
		check( 'placing', 'a card placed the old way (its middle at Across 100%) stays where it was', 100 === edges.oldMiddle && /-50%/.test( edges.oldShift ), JSON.stringify( edges ) );
		await pv.close();

		await e.goto( `${ BASE }/wp-admin/post.php?post=${ placed.id }&action=refraction` );
		await e.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 120000 } );
		await sleep( 3500 );
		const dframe = e.frame( { name: 'refraction-preview-iframe' } );
		const dragged = dframe.locator( '[data-id="ps11"] .refraction-repeater-item-pl4' );
		const before = await dragged.boundingBox();
		await e.mouse.move( before.x + 20, before.y + ( before.height / 2 ) );
		await e.mouse.down();
		for ( let i = 1; i <= 10; i++ ) {
			await e.mouse.move( before.x + 20 + ( 64 * i / 10 ), before.y + ( before.height / 2 ) + ( 50 * i / 10 ) );
			await sleep( 30 );
		}
		await e.mouse.up();
		await sleep( 1200 );
		const after = await dragged.boundingBox();
		const saved = await e.evaluate( () => {
			const item = window.refraction.getContainer( 'ps11' ).repeaters.cards.children.find( ( c ) => 'pl4' === c.id );
			return { x: item.settings.get( 'card_offset_x' ), y: item.settings.get( 'card_offset_y' ) };
		} );
		// The phone is 320px wide: 64px right is 20% more (10 -> 30); 50px down in % of its height. Down is measured within
		// the cards' bob (up to 8px).
		check( 'drag', 'in the editor a card dragged 64px right and 50px down lands there, and its Offsets are saved in % (10% -> 30% across)', Math.abs( after.x - before.x - 64 ) <= 3 && Math.abs( after.y - before.y - 50 ) <= 10 && '%' === saved.x.unit && Math.abs( saved.x.size - 30 ) <= 0.6 && saved.y.size > 10, JSON.stringify( { before, after, saved } ) );
		const undone = await e.evaluate( () => { window.$e.run( 'document/history/undo' ); return window.refraction.getContainer( 'ps11' ).repeaters.cards.children.find( ( c ) => 'pl4' === c.id ).settings.get( 'card_offset_x' ).size; } );
		check( 'drag', 'the move can be undone like any change (Ctrl+Z)', 10 === undone, String( undone ) );
		await e.evaluate( () => $e.run( 'panel/editor/open', { model: refraction.getContainer( 'ps11' ).model, view: refraction.getContainer( 'ps11' ).view } ) );
		await sleep( 800 );
		await e.click( '.refraction-control-section_cards' ).catch( () => {} );
		await sleep( 400 );
		await e.locator( '.refraction-control-cards .refraction-repeater-row-item-title' ).first().click();
		await sleep( 600 );
		const fields = await e.evaluate( () => {
			const row = document.querySelector( '.refraction-control-cards .refraction-repeater-fields:not([style*="none"])' ) || document;
			const shown = ( n ) => { const el = row.querySelector( `.refraction-control-${ n }` ); return !! el && null !== el.offsetParent; };
			return { h: shown( 'card_h' ), offset: shown( 'card_offset_x_end' ) && ! shown( 'card_offset_x' ), v: shown( 'card_v' ), across: shown( 'x' ), down: shown( 'y' ) };
		} );
		await e.screenshot( { path: join( SHOTS, 'card-position-panel.png' ) } );
		check( 'panel', 'a card shows Horizontal / Vertical Orientation with the Offset of its side (from the right here); the old Across and Down are hidden', fields.h && fields.offset && fields.v && ! fields.across && ! fields.down, JSON.stringify( fields ) );

		// Global colours inside a card (a repeater item) in the editor's preview: the saved one, and one picked now.
		await e.goto( `${ BASE }/wp-admin/post.php?post=${ styled.id }&action=refraction` );
		await e.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 120000 } );
		await sleep( 3500 );
		const gframe = e.frame( { name: 'refraction-preview-iframe' } );
		const iconBg = ( n ) => gframe.evaluate( ( i ) => getComputedStyle( document.querySelectorAll( '[data-id="ps08"] .rf-showcase__card-icon' )[ i ] ).backgroundColor, n );
		const savedGlobal = await iconBg( 1 );
		const picked = await e.evaluate( () => {
			const c = window.refraction.getContainer( 'ps08' );
			const item = c.repeaters?.cards?.children?.[ 2 ];
			if ( ! item ) {
				return 'no item container';
			}
			window.$e.run( 'document/globals/enable', { container: item, settings: { card_icon_bg: 'globals/colors?id=secondary' } } );
			return 'ok';
		} ).catch( ( x ) => x.message );
		await sleep( 1500 );
		const pickedGlobal = await iconBg( 2 );
		check( 'globals', 'in the editor a card\'s Global Color shows too: the saved one (primary) and one picked now (secondary)', 'rgb(110, 193, 228)' === savedGlobal && 'ok' === picked && 'rgb(84, 89, 95)' === pickedGlobal, JSON.stringify( [ savedGlobal, picked, pickedGlobal ] ) );

		// 0.128.0 in Edit Mode: on the phone screen size, the order of the parts and hidden steps show at once.
		await e.goto( `${ BASE }/wp-admin/post.php?post=${ reordered.id }&action=refraction` );
		await e.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 120000 } );
		await sleep( 2500 );
		await e.evaluate( () => window.$e.run( 'document/elements/settings', { container: window.refraction.getContainer( 'ps12' ), settings: { parts_order_mobile: 'text-steps-phone', steps_display_mobile: 'show' } } ) );
		await e.evaluate( () => window.$e.run( 'panel/change-device-mode', { device: 'mobile' } ) );
		await sleep( 2500 );
		const eframe = e.frame( { name: 'refraction-preview-iframe' } );
		const edOrder = await eframe.evaluate( () => {
			const root = document.querySelector( '[data-id="ps12"]' );
			const top = ( sel ) => Math.round( root.querySelector( sel ).getBoundingClientRect().top );
			return { width: innerWidth, intro: top( '.rf-showcase__intro' ), steps: top( '.rf-showcase__steps' ), device: top( '.rf-showcase__device' ), shown: getComputedStyle( root.querySelector( '.rf-showcase__steps' ) ).display };
		} );
		check( 'editor', 'on the phone screen size in Edit Mode: text above, steps, then the phone, steps shown again, at once', edOrder.intro < edOrder.steps && edOrder.steps < edOrder.device && 'none' !== edOrder.shown, JSON.stringify( edOrder ) );
		await e.screenshot( { path: join( SHOTS, 'editor-phone-order.png' ) } );
		await ectx.close();

		check( 'console', 'no JavaScript errors', 0 === errors.length, errors.slice( 0, 5 ).join( ' | ' ) );
		const phpLog = logTail( logStart ).trim();
		check( 'php', 'nothing in the PHP error log', '' === phpLog, phpLog.slice( 0, 700 ) );
	} catch ( err ) {
		check( 'script', err.message.split( '\n' )[ 0 ], false );
		console.error( err );
	} finally {
		await browser.close();
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall phone showcase checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

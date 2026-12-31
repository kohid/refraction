#!/usr/bin/env node
/**
 * Image Stack (0.152.0-foundation.2), SQLite test site, Chromium. Four plain pictures in four colours.
 * - Classic fan: the first picture in front and in the middle, the others fanned out at both sides (smaller, turned
 *   away); only the front picture's container shows, beside the pictures; pressing the front picture brings the next
 *   (with a ripple), pressing one behind brings it forward, the arrow keys move;
 * - Cover: the content lies over the front picture, in the cover's text color;
 * - Deck: the front card goes to the back;
 * - entrance: the cards are piled until the stack comes into view, then spread out;
 * - phone: the content goes below the pictures, nothing is wider than the screen;
 * - a Card Width in % keeps its room: the cards never cover the widget below (phone and computer);
 * - Image: no Card stack for a new Image; an Image that already had one still shows it;
 * - Edit Mode: the picture picked in the panel comes to the front, a new stack, layout or card width shows at once, a
 *   widget dropped into a picture's container shows, and the panel's Style > Reveal animation starts with its entrance.
 *
 * Usage: node scripts/check-image-stack.mjs [--site /tmp/rf-is-site] [--port 8975] [--shots /tmp/image-stack-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-is-site' );
const PORT = arg( 'port', '8975' );
const SHOTS = arg( 'shots', '/tmp/image-stack-shots' );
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

/** A plain picture of one colour, 800 x 800, added to the media library. */
const picture = ( name, r, g, b ) => Number( wp( [ 'eval', `
	$im = imagecreatetruecolor( 800, 800 );
	imagefill( $im, 0, 0, imagecolorallocate( $im, ${ r }, ${ g }, ${ b } ) );
	$file = sys_get_temp_dir() . '/${ name }.png';
	imagepng( $im, $file );
	require_once ABSPATH . 'wp-admin/includes/image.php';
	require_once ABSPATH . 'wp-admin/includes/file.php';
	require_once ABSPATH . 'wp-admin/includes/media.php';
	$id = media_handle_sideload( [ 'name' => '${ name }.png', 'tmp_name' => $file ], 0 );
	echo is_wp_error( $id ) ? 0 : $id;
` ] ) );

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
		const colours = [ [ 200, 60, 60 ], [ 60, 160, 90 ], [ 60, 90, 200 ], [ 220, 170, 40 ] ];
		const ids = colours.map( ( c, i ) => picture( `rf-is-${ i }`, ...c ) );
		check( 'setup', 'four test pictures are in the media library', ids.every( ( id ) => id > 0 ), ids.join( ' ' ) );
		const img = ( id ) => ( { id, url: wp( [ 'eval', `echo wp_get_attachment_url( ${ id } );` ] ) } );
		const pictures = ids.map( img );

		const stack = ( id, settings = {} ) => ( {
			id,
			elType: 'widget',
			widgetType: 'refraction-image-stack',
			settings: {
				items: pictures.map( ( p, i ) => ( { _id: `${ id.slice( 0, 4 ) }i${ i }`, item_title: `Person ${ i + 1 }`, image: p } ) ),
				...settings,
			},
			elements: pictures.map( ( p, i ) => ( { id: nextId( 'c' ), elType: 'container', settings: { content_width: 'full' }, elements: [ heading( `Person ${ i + 1 } (${ id })` ) ] } ) ),
		} );

		const demo = page( 'Image stack', [
			box( 'isbx001', [ stack( 'isfa001', { intro: 'none' } ) ] ),
			box( 'isbx002', [ stack( 'isco001', { layout: 'cover', intro: 'none', stack: 'carousel' } ) ] ),
			box( 'isbx003', [ stack( 'isde001', { stack: 'deck', intro: 'none' } ) ] ),
			{ id: 'isspace', elType: 'container', settings: { min_height: { unit: 'px', size: 1500 } }, elements: [] },
			box( 'isbx004', [ stack( 'isin001', { intro: 'spread' } ) ] ),
			box( 'isbx005', [ stack( 'ispc001', { layout: 'cover', intro: 'none', ratio: '2/3', card_width: { unit: '%', size: 66 }, card_width_mobile: { unit: '%', size: 56 } } ), { ...heading( 'Below the stack' ), id: 'isbelow' } ] ),
		] );

		// ---------------------------------------------------------------- site, desktop
		const ctx = await browser.newContext( { viewport: { width: 1300, height: 900 } } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
		await p.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 1400 );

		const state = ( id ) => p.evaluate( ( el ) => {
			const root = document.querySelector( `.refraction-element-${ el } .rf-is` );
			const cards = [ ...root.querySelectorAll( '.rf-is__card' ) ].filter( ( c ) => c.closest( '.rf-is' ) === root );
			const m = ( c ) => new DOMMatrix( getComputedStyle( c ).transform );
			const shown = [ ...root.querySelector( '.rf-is__content' ).children ].filter( ( c ) => 'none' !== getComputedStyle( c ).display );
			const rect = ( n ) => n.getBoundingClientRect();
			return {
				front: cards.findIndex( ( c ) => c.classList.contains( 'is-front' ) ),
				x: cards.map( ( c ) => Math.round( m( c ).m41 ) ),
				width: cards.map( ( c ) => Math.round( rect( c ).width ) ),
				opacity: cards.map( ( c ) => Number( getComputedStyle( c ).opacity ) ),
				z: cards.map( ( c ) => Number( getComputedStyle( c ).zIndex ) ),
				shown: shown.map( ( c ) => c.innerText.trim() ),
				stage: rect( root.querySelector( '.rf-is__cards' ) ).toJSON(),
				content: rect( root.querySelector( '.rf-is__content' ) ).toJSON(),
				text: shown[ 0 ] ? getComputedStyle( shown[ 0 ].querySelector( '.refraction-heading-title' ) ).color : '',
			};
		}, id );

		let s = await state( 'isfa001' );
		check( 'fan', 'the first picture is in front and in the middle; its neighbours fan out to the right and left', 0 === s.front && Math.abs( s.x[ 0 ] ) <= 1 && s.x[ 1 ] > 40 && s.x[ 3 ] < -40, JSON.stringify( s.x ) );
		check( 'fan', 'the cards behind are smaller than the front one', s.width[ 1 ] < s.width[ 0 ] && s.width[ 3 ] < s.width[ 0 ], s.width.join( ' ' ) );
		check( 'fan', 'only the front picture\'s container shows', 1 === s.shown.length && /Person 1 \(isfa001\)/.test( s.shown[ 0 ] ), s.shown.join( '|' ) );
		check( 'classic', 'the content is beside the pictures (on the right)', s.content.left >= s.stage.right - 2, `${ s.content.left } ${ s.stage.right }` );
		await p.locator( '.refraction-element-isfa001' ).screenshot( { path: join( SHOTS, 'fan-classic.png' ) } );

		// Press the front picture: the next one comes forward, with a ripple.
		const front = p.locator( '.refraction-element-isfa001 .rf-is__card.is-front' );
		await front.click();
		const rippled = await p.locator( '.refraction-element-isfa001 .rf-is__ripple' ).count();
		await sleep( 1100 );
		s = await state( 'isfa001' );
		check( 'fan', 'pressing the front picture brings the next one, with a ripple, and its container', 1 === s.front && Math.abs( s.x[ 1 ] ) <= 1 && rippled > 0 && /Person 2/.test( s.shown[ 0 ] || '' ), `${ s.front } ${ s.x.join( ' ' ) } ${ rippled } ${ s.shown }` );

		// Press the card on the left (the first picture again).
		await p.evaluate( () => document.querySelector( '.refraction-element-isfa001 .rf-is__card[data-index="0"]' ).click() );
		await sleep( 1100 );
		s = await state( 'isfa001' );
		check( 'fan', 'pressing a card behind brings it forward', 0 === s.front && /Person 1/.test( s.shown[ 0 ] || '' ), `${ s.front } ${ s.shown }` );

		await p.locator( '.refraction-element-isfa001 .rf-is__stage' ).focus();
		await p.keyboard.press( 'ArrowLeft' );
		await sleep( 1100 );
		s = await state( 'isfa001' );
		check( 'fan', 'the left arrow key goes back (round to the last picture)', 3 === s.front && /Person 4/.test( s.shown[ 0 ] || '' ), `${ s.front } ${ s.shown }` );

		// Cover.
		await p.locator( '.refraction-element-isco001' ).scrollIntoViewIfNeeded();
		await sleep( 600 );
		s = await state( 'isco001' );
		const over = Math.abs( s.content.left - s.stage.left ) <= 2 && Math.abs( s.content.width - s.stage.width ) <= 2 && Math.abs( s.content.top - s.stage.top ) <= 2;
		check( 'cover', 'the content lies over the front picture, same size', over, JSON.stringify( { c: s.content, s: s.stage } ) );
		check( 'cover', 'its heading takes the cover\'s white text', 'rgb(255, 255, 255)' === s.text, s.text );
		await p.locator( '.refraction-element-isco001' ).screenshot( { path: join( SHOTS, 'carousel-cover.png' ) } );
		await p.locator( '.refraction-element-isco001 .rf-is__card.is-front' ).click( { position: { x: 30, y: 30 } } );
		await sleep( 1100 );
		s = await state( 'isco001' );
		check( 'cover', 'a press on the picture goes through the content to the card (next picture)', 1 === s.front, String( s.front ) );

		// Deck.
		await p.locator( '.refraction-element-isde001' ).scrollIntoViewIfNeeded();
		await sleep( 400 );
		s = await state( 'isde001' );
		const deckBefore = s.z.slice();
		await p.locator( '.refraction-element-isde001 .rf-is__card.is-front' ).click();
		await sleep( 1200 );
		s = await state( 'isde001' );
		check( 'deck', 'the top card goes to the back and the next is on top', 1 === s.front && s.z[ 0 ] < s.z[ 1 ] && deckBefore[ 0 ] > deckBefore[ 1 ], `${ deckBefore } -> ${ s.z }` );
		await p.locator( '.refraction-element-isde001' ).screenshot( { path: join( SHOTS, 'deck.png' ) } );

		// Entrance: piled until in view.
		s = await state( 'isin001' );
		const piled = s.x.every( ( x ) => Math.abs( x ) <= 1 );
		await p.locator( '.refraction-element-isin001' ).scrollIntoViewIfNeeded();
		await sleep( 1800 );
		s = await state( 'isin001' );
		check( 'entrance', 'the cards are piled until the stack comes into view, then spread out', piled && s.x[ 1 ] > 40 && s.x[ 3 ] < -40, s.x.join( ' ' ) );

		const vendors = await p.evaluate( () => [ ...document.querySelectorAll( 'script[src]' ) ].filter( ( x ) => /vendors-anime/.test( x.src ) ).length );
		check( 'site', 'the stack runs on the one shared animejs file', 1 === vendors, String( vendors ) );
		const percent = ( pg ) => pg.evaluate( () => {
			const r = ( q ) => document.querySelector( q ).getBoundingClientRect();
			return { wrap: r( '.refraction-element-ispc001' ).height, stack: r( '.refraction-element-ispc001 .rf-is' ).height, cards: r( '.refraction-element-ispc001 .rf-is__cards' ).toJSON(), below: r( '.refraction-element-isbelow' ).top };
		} );
		let pct = await percent( p );
		check( 'percent', 'a card width in % keeps its room on a computer', pct.wrap >= pct.stack - 1 && pct.below >= pct.cards.bottom && Math.abs( ( pct.cards.height / pct.cards.width ) - 1.5 ) < 0.02, JSON.stringify( pct ) );
		await ctx.close();

		// ---------------------------------------------------------------- phone
		const phone = await browser.newContext( { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } );
		const m = await phone.newPage();
		m.on( 'pageerror', ( e ) => errors.push( 'phone: ' + e.message ) );
		await m.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 1400 );
		const ph = await m.evaluate( () => {
			const root = document.querySelector( '.refraction-element-isfa001 .rf-is' );
			return {
				stage: root.querySelector( '.rf-is__stage' ).getBoundingClientRect().toJSON(),
				content: root.querySelector( '.rf-is__content' ).getBoundingClientRect().toJSON(),
				overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
			};
		} );
		check( 'phone', 'the content goes below the pictures', ph.content.top >= ph.stage.bottom - 2, `${ ph.content.top } ${ ph.stage.bottom }` );
		check( 'phone', 'nothing is wider than a phone screen', ph.overflow <= 1, String( ph.overflow ) );
		await m.locator( '.refraction-element-isfa001' ).screenshot( { path: join( SHOTS, 'phone-fan.png' ) } );
		pct = await percent( m );
		check( 'percent', 'and on a phone: the cards do not cover the widget below', pct.wrap >= pct.stack - 1 && pct.below >= pct.cards.bottom && Math.abs( ( pct.cards.height / pct.cards.width ) - 1.5 ) < 0.02, JSON.stringify( pct ) );
		await m.locator( '.refraction-element-isbx005' ).screenshot( { path: join( SHOTS, 'phone-percent.png' ) } );
		await phone.close();

		// ---------------------------------------------------------------- Image: Card stack moved
		const oldStack = page( 'Old card stack', [ box( 'isbx010', [ { id: 'isim001', elType: 'widget', widgetType: 'image', settings: { image: pictures[ 0 ], rf_stack: 'fan', rf_stack_images: pictures.slice( 1 ) }, elements: [] } ] ) ] );
		const o = await ( await browser.newContext() ).newPage();
		await o.goto( oldStack.url, { waitUntil: 'load' } );
		check( 'image', 'an Image that already had a Card stack still shows it on the site', 1 === ( await o.locator( '.refraction-element-isim001[data-rf-stack]' ).count() ) );
		await o.close();

		// ---------------------------------------------------------------- Edit Mode
		const ed = await ( await browser.newContext( { viewport: { width: 1600, height: 1000 } } ) ).newPage();
		ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'editor: ' + e.message ) );
		await ed.goto( `${ BASE }/wp-login.php` );
		await ed.fill( '#user_login', 'admin' );
		await ed.fill( '#user_pass', 'admin' );
		await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ oldStack.id }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
		await sleep( 2500 );
		const sectionShown = async () => ed.evaluate( () => [ ...document.querySelectorAll( '.refraction-control-section_rf_stack' ) ].some( ( e ) => e.offsetParent ) );
		await ed.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'isim001' ) } ) );
		await sleep( 800 );
		const oldShown = await sectionShown();
		const newImage = await ed.evaluate( () => $e.run( 'document/elements/create', { container: refraction.getContainer( 'isbx010' ), model: { elType: 'widget', widgetType: 'image' } } ).id );
		await ed.evaluate( ( id ) => $e.run( 'document/elements/select', { container: refraction.getContainer( id ) } ), newImage );
		await sleep( 800 );
		const newShown = await sectionShown();
		check( 'image', 'a new Image has no Card stack; the one that had a stack still shows its settings', ! newShown && oldShown, `${ newShown } ${ oldShown }` );

		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ demo.id }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
		await sleep( 3000 );
		const pv = ed.frameLocator( '#refraction-preview-iframe' );
		const edState = ( id ) => pv.locator( `.refraction-element-${ id } .rf-is` ).evaluate( ( root ) => {
			const cards = [ ...root.querySelectorAll( '.rf-is__card' ) ].filter( ( c ) => c.closest( '.rf-is' ) === root );
			const shown = [ ...root.querySelector( '.rf-is__content' ).children ].filter( ( c ) => 'none' !== getComputedStyle( c ).display );
			return {
				front: cards.findIndex( ( c ) => c.classList.contains( 'is-front' ) ),
				x: cards.map( ( c ) => Math.round( new DOMMatrix( getComputedStyle( c ).transform ).m41 ) ),
				width: Math.round( root.querySelector( '.rf-is__cards' ).getBoundingClientRect().width ),
				shown: shown.map( ( c ) => c.innerText.trim() ),
				content: root.querySelector( '.rf-is__content' ).getBoundingClientRect().toJSON(),
				stage: root.querySelector( '.rf-is__cards' ).getBoundingClientRect().toJSON(),
			};
		} );

		await ed.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'isfa001' ) } ) );
		await sleep( 1200 );
		let e = await edState( 'isfa001' );
		check( 'edit mode', 'the preview draws the fan with the first picture\'s container', 0 === e.front && e.x[ 1 ] > 40 && 1 === e.shown.length, JSON.stringify( e ) );

		// Pick the third picture in the panel.
		await ed.evaluate( () => {
			const view = refraction.getPanelView().getCurrentPageView();
			view.activateTab( 'content' );
		} );
		await sleep( 500 );
		await ed.locator( '.refraction-control-items .refraction-repeater-row-item-title' ).nth( 2 ).click();
		await sleep( 1300 );
		e = await edState( 'isfa001' );
		check( 'edit mode', 'the picture picked in the panel comes to the front, with its container', 2 === e.front && /Person 3/.test( e.shown[ 0 ] || '' ), JSON.stringify( e ) );

		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'isfa001' ), settings: { stack: 'deck' } } ) );
		await sleep( 1200 );
		e = await edState( 'isfa001' );
		check( 'edit mode', 'a new stack (Deck) is drawn at once', e.x.every( ( x ) => Math.abs( x ) < 60 ), e.x.join( ' ' ) );

		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'isfa001' ), settings: { layout: 'cover', card_width: { unit: 'px', size: 380 } } } ) );
		await sleep( 1400 );
		e = await edState( 'isfa001' );
		check( 'edit mode', 'Cover and a new card width (380 px) show at once', 380 === e.width && Math.abs( e.content.left - e.stage.left ) <= 2 && Math.abs( e.content.width - e.stage.width ) <= 2, JSON.stringify( e ) );
		await pv.locator( '.refraction-element-isfa001' ).screenshot( { path: join( SHOTS, 'editor-cover.png' ) } );

		// Drop a widget into the picture's container.
		const child = await ed.evaluate( () => refraction.getContainer( 'isfa001' ).children[ 2 ].id );
		await ed.evaluate( ( id ) => {
			$e.run( 'document/elements/create', { container: refraction.getContainer( id ), model: { elType: 'widget', widgetType: 'button', settings: { text: 'Dropped in' } } } );
		}, child );
		await sleep( 1500 );
		e = await edState( 'isfa001' );
		check( 'edit mode', 'a widget dropped into the front picture\'s container shows there', /Dropped in/.test( e.shown[ 0 ] || '' ), JSON.stringify( e.shown ) );

		// A new Image Stack starts with four pictures and four containers.
		const created = await ed.evaluate( () => $e.run( 'document/elements/create', { container: refraction.getContainer( 'isbx001' ), model: { elType: 'widget', widgetType: 'refraction-image-stack' } } ).id );
		await sleep( 2500 );
		const fresh = await ed.evaluate( ( id ) => ( { items: refraction.getContainer( id ).settings.get( 'items' ).length, children: refraction.getContainer( id ).children.length } ), created );
		check( 'edit mode', 'a new Image Stack starts with four pictures, each with its container', 4 === fresh.items && 4 === fresh.children, JSON.stringify( fresh ) );

		// The panel: Style > Reveal animation starts with its entrance.
		await ed.evaluate( ( id ) => $e.run( 'document/elements/select', { container: refraction.getContainer( id ) } ), created );
		await sleep( 900 );
		await ed.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
		await sleep( 500 );
		const titles = await ed.$$eval( '.refraction-control-type-section .refraction-section-title', ( els ) => els.filter( ( x ) => x.offsetParent ).map( ( x ) => x.textContent.trim() ) );
		await ed.click( '.refraction-control-section_effects' );
		await sleep( 600 );
		// Small groups are open at once since 0.204.0-foundation.2, so the two are looked for in their order, not as the first rows.
		const first = await ed.evaluate( () => [ ...document.querySelectorAll( '#refraction-controls .refraction-control' ) ].filter( ( x ) => x.offsetParent ).map( ( x ) => x.className.match( /refraction-control-(section_intro|rf_own_reveal_heading|intro)(?=\s|$)/ )?.[ 1 ] ).filter( ( x ) => x && 'section_intro' !== x ) );
		check( 'edit mode', 'Style: Cards, Content, Reveal animation (its entrance first) and Hover animation', [ 'Cards', 'Content', 'Reveal animation', 'Hover animation' ].every( ( t ) => titles.includes( t ) ) && 'rf_own_reveal_heading,intro' === first.join(), `${ titles.join( '|' ) } / ${ first }` );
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

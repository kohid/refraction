#!/usr/bin/env node
/**
 * Flip Book (0.212.0): the three looks, every way to turn a page, widgets that work on the pages, links, playing by
 * itself, full screen, the phone, and Edit Mode.
 *
 * Usage: node scripts/check-flip-book.mjs --site DIR --port N [--part site|look|phone|editor] [--shots DIR]
 * The parts do not depend on each other: run them side by side. What is made here is deleted again.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const { chromium } = createRequire( import.meta.url )( 'playwright' );
const arg = ( name, or ) => ( process.argv.includes( `--${ name }` ) ? process.argv[ process.argv.indexOf( `--${ name }` ) + 1 ] : or );
const SITE = arg( 'site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8777' ) }`;
const PART = arg( 'part', 'all' );
const SHOTS = arg( 'shots', '/tmp/flip-book' );
const LOG = join( SITE, 'php-error.log' );
mkdirSync( SHOTS, { recursive: true } );

let failures = 0;
const check = ( name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass || '' === evidence ? '' : ` -- ${ JSON.stringify( evidence ).slice( 0, 500 ) }` }` );
};
const php = ( code ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', '/tmp/rsite-dl/wpcli.phar', `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', 'eval', `wp_set_current_user( 1 ); echo '<<<'; ${ code }` ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).split( '<<<' ).pop().trim();
const b64 = ( value ) => Buffer.from( JSON.stringify( value ) ).toString( 'base64' );
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );
const px = ( size ) => ( { unit: 'px', size, sizes: [] } );
const near = ( a, b, by = 2 ) => Math.abs( a - b ) <= by;
const same = ( a, b ) => JSON.stringify( a ) === JSON.stringify( b );

const made = [];
const page = ( title, elements ) => {
	const [ id, link ] = php( `
		$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'FB ${ PART } ${ title }' ] );
		update_post_meta( $id, '_refraction_edit_mode', 'builder' );
		update_post_meta( $id, '_refraction_template_type', 'wp-page' );
		update_post_meta( $id, '_wp_page_template', 'refraction_canvas' );
		update_post_meta( $id, '_refraction_data', wp_slash( base64_decode( '${ b64( elements ) }' ) ) );
		echo $id . '|' . get_permalink( $id );` ).split( '|' );
	made.push( id );
	return { id, link };
};
let uid = 0;
const id = () => `fb${ PART[ 0 ] }${ ( ++uid ).toString( 16 ).padStart( 4, '0' ) }`;
const con = ( elements, settings = {}, more = {} ) => ( { id: id(), elType: 'container', isInner: false, settings, elements, ...more } );
const widget = ( widgetType, settings = {} ) => ( { id: id(), elType: 'widget', widgetType, settings, elements: [] } );
const heading = ( title ) => widget( 'heading', { title } );
/** A book `book` of `count` pages; `on( n )` gives more widgets for page n, `style( n )` settings of its container. */
const flip = ( book, count, settings = {}, on = () => [], style = () => ( {} ) ) => ( {
	id: book, elType: 'widget', widgetType: 'refraction-flip-book',
	settings: { pages: Array.from( { length: count }, ( _, i ) => ( { _id: `p${ i }`, page_title: `Sheet ${ i + 1 }` } ) ), speed: { unit: 's', size: 0.3 }, hint: '', ...settings },
	elements: Array.from( { length: count }, ( _, i ) => con( [ heading( `Words ${ i + 1 }` ), ...on( i + 1 ) ], { content_width: 'full', _title: `Sheet ${ i + 1 }`, ...style( i + 1 ) }, { isInner: true } ) ),
} );

const logStart = existsSync( LOG ) ? statSync( LOG ).size : 0;
const errors = [];
const browser = await chromium.launch( existsSync( '/opt/pw-browsers/chromium' ) ? { executablePath: '/opt/pw-browsers/chromium' } : {} );
const open = async ( options = {} ) => {
	const p = await ( await browser.newContext( { viewport: { width: 1280, height: 900 }, ...options } ) ).newPage();
	p.setDefaultTimeout( 20000 );
	p.on( 'pageerror', ( e ) => errors.push( `${ e.message } @ ${ p.url() }` ) );
	return p;
};
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const root = ( book ) => `[data-id="${ book }"] .rf-bk`;
const ready = ( p, book ) => p.waitForSelector( `${ root( book ) }.is-ready`, { state: 'attached' } );
/** What is seen of a book: the pages a finger can really touch, where they are, and what is said. */
const look = ( p, book ) => p.evaluate( ( sel ) => {
	const el = document.querySelector( sel );
	const pages = [ ...el.querySelectorAll( ':scope .rf-bk__pages > .rf-bk__page' ) ];
	const box = ( n ) => {
		const r = n.getBoundingClientRect();
		return { x: r.left, y: r.top, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
	};
	const open = pages.map( ( one, i ) => [ one, i ] ).filter( ( [ one ] ) => one.classList.contains( 'is-on' ) && ! one.inert );
	return {
		open: open.map( ( [ , i ] ) => i + 1 ),
		boxes: open.map( ( [ one ] ) => box( one ) ),
		count: pages.length,
		turning: !! el.querySelector( '.is-turning' ),
		say: el.querySelector( '.rf-bk__say' ).textContent,
		number: el.querySelector( '.rf-bk__number' )?.textContent,
		steps: el.querySelectorAll( '.rf-bk__step' ).length,
		now: [ ...el.querySelectorAll( '.rf-bk__step' ) ].findIndex( ( s ) => s.hasAttribute( 'aria-current' ) ),
		root: box( el ),
		stage: box( el.querySelector( '.rf-bk__stage' ) ),
		size: box( el.querySelector( '.rf-bk__size' ) ),
	};
}, root( book ) );
/** Waits until the book lies still, open at these pages. */
const at = async ( p, book, pages, name ) => {
	let seen;
	for ( let i = 0; i < 40; i++ ) {
		seen = await look( p, book );
		if ( ! seen.turning && same( seen.open, pages ) ) {
			break;
		}
		await sleep( 100 );
	}
	if ( name ) {
		check( name, ! seen.turning && same( seen.open, pages ), seen );
	}
	return seen;
};
const press = ( p, book, what ) => p.click( `${ root( book ) } > .rf-bk__${ what }` );

async function site() {
	const link = ( n ) => ( { url: `#page-${ n }` } );
	const one = page( 'site', [
		con( [ widget( 'button', { text: 'Open page five', link: { url: '#menu-5' }, _element_id: 'outside' } ) ] ),
		con( [ flip( 'fbbook1', 6, { link_name: 'menu', full: 'yes' }, ( n ) => ( {
			2: [ widget( 'button', { text: 'To the end', link: link( 6 ), _element_id: 'inside' } ) ],
			3: [ widget( 'html', { html: '<button id="count" onclick="this.textContent = Number( this.textContent ) + 1">0</button><input id="typed">' } ) ],
			5: [ widget( 'text-editor', { editor: '<p id="deep">Deep</p>' } ) ],
		}[ n ] || [] ) ) ] ),
		con( [ flip( 'fbbook2', 5, { number: 'short', bar: 'slider' } ) ] ),
	] );
	const p = await open();
	await p.goto( one.link );
	await ready( p, 'fbbook1' );
	let v = await at( p, 'fbbook1', [ 1 ], 'it starts closed, at the front cover' );
	check( 'the closed book lies in the middle', near( v.boxes[ 0 ].x + ( v.boxes[ 0 ].w / 2 ), v.root.x + ( v.root.w / 2 ) ), v );
	check( 'the front cover is named', 'Front cover' === v.say && 'Front cover' === v.number, v );
	check( 'a step for each place', 4 === v.steps && 0 === v.now, v );
	check( 'the pages are in the document once', await p.evaluate( ( s ) => [ 1, 2, 3, 4, 5, 6 ].every( ( n ) => 1 === [ ...document.querySelectorAll( `${ s } h2` ) ].filter( ( h ) => h.textContent === `Words ${ n }` ).length ), root( 'fbbook1' ) ) );
	check( 'nothing the book draws is inside a page', 0 === await p.locator( `${ root( 'fbbook1' ) } .rf-bk__page [class^="rf-bk__"]` ).count() );

	await press( p, 'fbbook1', 'next' );
	v = await at( p, 'fbbook1', [ 2, 3 ], 'Next opens it on two pages' );
	check( 'the two pages meet at the binding', near( v.boxes[ 0 ].right, v.boxes[ 1 ].x ) && near( v.boxes[ 0 ].right, v.root.x + ( v.root.w / 2 ) ), v );
	check( 'both are named', 'Pages 2 and 3 of 6' === v.number && 1 === v.now, v );
	await p.click( '#count' );
	check( 'a button on a page works', '1' === await p.textContent( '#count' ) );
	await p.click( '#typed' );
	await p.keyboard.type( 'ab' );
	await p.keyboard.press( 'ArrowLeft' );
	await p.keyboard.type( 'c' );
	check( 'the arrow keys stay with a field on a page', 'acb' === await p.inputValue( '#typed' ) && same( ( await look( p, 'fbbook1' ) ).open, [ 2, 3 ] ) );
	await press( p, 'fbbook1', 'next' );
	await at( p, 'fbbook1', [ 4, 5 ] );
	await press( p, 'fbbook1', 'prev' );
	await at( p, 'fbbook1', [ 2, 3 ], 'Previous goes back' );
	check( 'the page is as they left it', '1' === await p.textContent( '#count' ) && 'acb' === await p.inputValue( '#typed' ) );
	await p.click( '#inside a' );
	v = await at( p, 'fbbook1', [ 6 ], 'a link on a page turns to #page-6' );
	check( 'the closed back lies in the middle', near( v.boxes[ 0 ].x + ( v.boxes[ 0 ].w / 2 ), v.root.x + ( v.root.w / 2 ) ), v );
	check( 'the back cover is named, and Next is off', 'Back cover' === v.say && 'true' === await p.getAttribute( `${ root( 'fbbook1' ) } > .rf-bk__next`, 'aria-disabled' ), v );
	await p.focus( `${ root( 'fbbook1' ) } > .rf-bk__next` );
	await p.keyboard.press( 'Enter' );
	await sleep( 200 );
	check( 'there is nothing after the back cover', same( ( await look( p, 'fbbook1' ) ).open, [ 6 ] ) );
	await p.click( '#outside a' );
	await at( p, 'fbbook1', [ 4, 5 ], 'a button elsewhere opens it at #menu-5' );
	await p.focus( `${ root( 'fbbook1' ) } .rf-bk__stage` );
	await p.keyboard.press( 'ArrowRight' );
	await at( p, 'fbbook1', [ 6 ], 'the arrow keys turn pages' );
	await p.keyboard.press( 'Home' );
	await at( p, 'fbbook1', [ 1 ], 'Home closes it' );
	await p.keyboard.press( 'ArrowRight' );
	await p.keyboard.press( 'ArrowRight' );
	await at( p, 'fbbook1', [ 4, 5 ], 'pressing twice turns two pages' );
	await p.click( `${ root( 'fbbook1' ) } .rf-bk__step >> nth=1` );
	await at( p, 'fbbook1', [ 2, 3 ], 'the page bar goes to a page' );

	// With the mouse.
	const edge = ( await look( p, 'fbbook1' ) ).boxes[ 1 ];
	const middle = edge.y + ( edge.h * 0.7 );
	await p.mouse.move( edge.right - 40, middle );
	await p.mouse.down();
	await p.mouse.move( edge.right - 200, middle - 20, { steps: 6 } );
	v = await look( p, 'fbbook1' );
	const during = await p.evaluate( ( s ) => [ ...document.querySelectorAll( `${ s } .rf-bk__page.is-on` ) ].filter( ( one ) => one.style.clipPath ).length, root( 'fbbook1' ) );
	check( 'a dragged page folds with the mouse', v.turning && 2 === during, { v, during } );
	await p.screenshot( { path: join( SHOTS, 'drag.png' ) } );
	await sleep( 500 );
	await p.mouse.up();
	await at( p, 'fbbook1', [ 2, 3 ], 'let go too early, it falls back' );
	await p.mouse.move( edge.right - 40, middle );
	await p.mouse.down();
	await p.mouse.move( edge.x - 200, middle, { steps: 8 } );
	await p.mouse.up();
	await at( p, 'fbbook1', [ 4, 5 ], 'dragged over, it turns' );
	await p.mouse.move( edge.right - 12, edge.bottom - 12 );
	await sleep( 450 );
	check( 'no corner lifts on a stiff cover', ! ( await look( p, 'fbbook1' ) ).turning );
	await p.mouse.click( edge.right - 14, middle );
	await at( p, 'fbbook1', [ 6 ], 'a press on the outer edge turns it' );
	await press( p, 'fbbook1', 'prev' );
	await press( p, 'fbbook1', 'prev' );
	await at( p, 'fbbook1', [ 2, 3 ] );
	await p.mouse.move( edge.right - 12, edge.bottom - 12 );
	await sleep( 450 );
	const lifted = await look( p, 'fbbook1' );
	await p.mouse.move( edge.x + 60, edge.y + 200 );
	await sleep( 450 );
	check( 'the corner lifts under the mouse, and lies down again', lifted.turning && ! ( await look( p, 'fbbook1' ) ).turning );
	await p.click( `${ root( 'fbbook1' ) } .rf-bk__step >> nth=3` );
	await at( p, 'fbbook1', [ 6 ] );
	check( 'nothing is left behind once it lies still', 0 === await p.evaluate( ( s ) => [ ...document.querySelectorAll( `${ s } .rf-bk__page` ) ].filter( ( one ) => one.style.clipPath ).length, root( 'fbbook1' ) ) );
	const hidden = await p.evaluate( ( s ) => [ ...document.querySelectorAll( `${ s } .rf-bk__page:not(.is-on)` ) ].every( ( one ) => one.inert && 'hidden' === getComputedStyle( one ).visibility && one.clientWidth > 100 ), root( 'fbbook1' ) );
	check( 'pages not shown cannot be reached, but have their size', hidden );

	// An address with the book's name, or of something on a page.
	const q = await open();
	await q.goto( `${ one.link }#menu-3` );
	await ready( q, 'fbbook1' );
	await at( q, 'fbbook1', [ 2, 3 ], 'an address with #menu-3 opens there' );
	await q.goto( `${ one.link }#deep` );
	await at( q, 'fbbook1', [ 4, 5 ], 'an address of something on a page opens that page' );

	// Full screen.
	await q.click( `${ root( 'fbbook1' ) } .rf-bk__full` );
	await q.waitForSelector( `${ root( 'fbbook1' ) }.is-full` );
	await sleep( 300 );
	v = await look( q, 'fbbook1' );
	check( 'full screen fills the screen and keeps the page', v.root.w >= 1279 && v.root.h >= 899 && same( v.open, [ 4, 5 ] ) && v.size.h > 600 && v.root.bottom <= 901, v );
	await q.screenshot( { path: join( SHOTS, 'full.png' ) } );
	await q.click( `${ root( 'fbbook1' ) } .rf-bk__full` );
	await q.waitForSelector( `${ root( 'fbbook1' ) }:not(.is-full)` );

	// An odd number of pages, the slider, the short number.
	await q.fill( `${ root( 'fbbook2' ) } .rf-bk__slider`, '3' );
	v = await at( q, 'fbbook2', [ 5 ], 'the slider goes to the back cover of an odd book' );
	check( 'the short number', '5 / 5' === v.number, v );
	await press( q, 'fbbook2', 'prev' );
	v = await at( q, 'fbbook2', [ 4 ], 'before it: page 4 and a blank page' );
	check( 'the books do not move each other', same( ( await look( q, 'fbbook1' ) ).open, [ 4, 5 ] ) );

	// Less motion.
	const r = await open( { reducedMotion: 'reduce' } );
	await r.goto( one.link );
	await ready( r, 'fbbook1' );
	await press( r, 'fbbook1', 'next' );
	v = await look( r, 'fbbook1' );
	check( 'less motion: the page changes at once', ! v.turning && same( v.open, [ 2, 3 ] ), v );
}

async function looks() {
	const cover = ( n ) => ( 1 === n ? { background_background: 'classic', background_color: '#7A1F3D', padding: { unit: 'px', top: '5', right: '6', bottom: '7', left: '8', isLinked: false } } : {} );
	const books = page( 'looks', [
		con( [ flip( 'fblook1', 8, { start_page: 4, cover_color: '#224488', paper_color: '#EEFFEE', corners: px( 12 ) }, undefined, cover ) ] ),
		con( [ flip( 'fblook2', 8, { look: 'soft', start_page: 4 } ) ] ),
		con( [ flip( 'fblook3', 8, { look: 'ring', start_page: 4, ring_color: '#CC3300' } ) ] ),
		con( [ flip( 'fblook4', 6, { page_shape: '1', page_width: px( 260 ), arrows_place: 'beside', arrow_size: px( 40 ), arrow_background: '#112233', tools_place: 'top', tools_align: 'end', number_color: '#AA0011', bar_current: '#00AA55' } ) ] ),
		con( [ flip( 'fblook5', 6, { autoplay: 'yes', interval: 1, loop: 'yes' } ) ] ),
		con( [ flip( 'fblook6', 6, { hint: 'yes', speed: { unit: 's', size: 0.6 } } ) ] ),
		con( [ flip( 'fblook7', 90, { bar_width: px( 300 ) } ) ] ),
		con( [ flip( 'fblook8', 1, {} ), flip( 'fblook9', 2, {} ) ] ),
	] );
	const p = await open();
	await p.goto( books.link );
	await ready( p, 'fblook9' );
	const style = ( sel, prop, pseudo = null ) => p.evaluate( ( [ s, k, ps ] ) => getComputedStyle( document.querySelector( s ), ps )[ k ], [ sel, prop, pseudo ] );
	const nth = ( book, n ) => `${ root( book ) } .rf-bk__pages > .rf-bk__page:nth-child(${ n })`;

	for ( const [ book, name ] of [ [ 'fblook1', 'hardcover' ], [ 'fblook2', 'magazine' ], [ 'fblook3', 'ring-bound' ] ] ) {
		await p.locator( root( book ) ).scrollIntoViewIfNeeded();
		await at( p, book, [ 4, 5 ], `${ name }: it opens at page 4` );
		await p.locator( root( book ) ).screenshot( { path: join( SHOTS, `${ name }.png` ) } );
		// Half way through a turn.
		const box = ( await look( p, book ) ).boxes[ 1 ];
		await p.mouse.move( box.right - 30, box.y + ( box.h * 0.8 ) );
		await p.mouse.down();
		await p.mouse.move( box.x + 60, box.y + ( box.h * 0.7 ), { steps: 5 } );
		const transforms = await p.evaluate( ( s ) => [ ...document.querySelectorAll( `${ s } .rf-bk__page.is-on` ) ].map( ( one ) => one.style.transform + ( one.style.clipPath ? ' cut' : '' ) ), root( book ) );
		check( `${ name }: ${ 'ring-bound' === name ? 'a stiff sheet swings' : 'the paper folds' }`, 'ring-bound' === name ? transforms.some( ( t ) => t.includes( 'rotateY' ) ) : transforms.some( ( t ) => t.includes( 'matrix' ) && t.includes( 'cut' ) ), transforms );
		await p.locator( root( book ) ).screenshot( { path: join( SHOTS, `${ name }-turning.png` ) } );
		await p.mouse.up();
		await sleep( 500 );
	}
	const v1 = await look( p, 'fblook1' );
	check( 'the cover shows around the pages of a hardcover', near( v1.size.h - v1.boxes[ 0 ].h, 18 ), v1 );
	await press( p, 'fblook1', 'prev' );
	await at( p, 'fblook1', [ 2, 3 ], 'hardcover: back to the inside of the cover' );
	await sleep( 200 );
	const tops = await p.evaluate( ( s ) => [ ...document.querySelectorAll( `${ s } .rf-bk__page.is-on h2` ) ].map( ( one ) => Math.round( one.getBoundingClientRect().top ) ), root( 'fblook1' ) );
	check( 'the words on two pages side by side start level', 2 === tops.length && near( tops[ 0 ], tops[ 1 ] ), tops );
	await p.locator( root( 'fblook1' ) ).screenshot( { path: join( SHOTS, 'hardcover-first.png' ) } );
	check( 'cover and paper colors', 'rgb(34, 68, 136)' === await style( nth( 'fblook1', 8 ), 'backgroundColor' ) && 'rgb(238, 255, 238)' === await style( nth( 'fblook1', 4 ), 'backgroundColor' ) );
	check( 'a page with its own background and padding keeps them', 'rgb(122, 31, 61)' === await style( nth( 'fblook1', 1 ), 'backgroundColor' ) && '5px' === await style( nth( 'fblook1', 1 ), 'paddingTop' ), await style( nth( 'fblook1', 1 ), 'paddingTop' ) );
	check( 'the space inside a page', '32px' === await style( nth( 'fblook1', 4 ), 'paddingTop' ), await style( nth( 'fblook1', 4 ), 'paddingTop' ) );
	check( 'rounded outer corners', '12px' === await style( nth( 'fblook1', 4 ), 'borderTopLeftRadius' ) && '0px' === await style( nth( 'fblook1', 4 ), 'borderTopRightRadius' ) );
	check( 'rings only on the ring-bound book', 'flex' === await style( `${ root( 'fblook3' ) } .rf-bk__rings`, 'display' ) && 'none' === await style( `${ root( 'fblook1' ) } .rf-bk__rings`, 'display' ) && 'rgb(204, 51, 0)' === await style( `${ root( 'fblook3' ) } .rf-bk__rings b`, 'backgroundColor' ) );

	const v4 = await look( p, 'fblook4' );
	const spots = await p.evaluate( ( s ) => Object.fromEntries( [ 'prev', 'next', 'tools', 'bar', 'number' ].map( ( n ) => {
		const r = document.querySelector( `${ s } .rf-bk__${ n }` ).getBoundingClientRect();
		return [ n, { x: r.left, y: r.top, w: r.width, right: r.right, bottom: r.bottom } ];
	} ) ), root( 'fblook4' ) );
	check( 'square pages, as wide as set', near( v4.size.w, 520 ) && near( v4.size.h, 260 ), v4.size );
	check( 'arrows beside the book', spots.prev.right <= v4.stage.x + 1 && spots.next.x >= v4.stage.right - 1 && spots.prev.y > v4.stage.y && spots.prev.bottom < v4.stage.bottom && near( spots.prev.w, 40 ), { spots, v4 } );
	check( 'the number above the book, at the end', spots.tools.bottom <= v4.stage.y + 1 && near( spots.number.right, v4.root.right ), spots );
	check( 'their colors', 'rgb(17, 34, 51)' === await style( `${ root( 'fblook4' ) } .rf-bk__prev`, 'backgroundColor' ) && 'rgb(170, 0, 17)' === await style( `${ root( 'fblook4' ) } .rf-bk__number`, 'color' ) && 'rgb(0, 170, 85)' === await style( `${ root( 'fblook4' ) } .rf-bk__step[aria-current]`, 'backgroundColor', '::before' ) );

	// By itself.
	await p.mouse.move( 2, 2 );
	await p.locator( `${ root( 'fblook5' ) } .rf-bk__play` ).scrollIntoViewIfNeeded();
	await p.evaluate( ( s ) => document.querySelector( s ).scrollIntoView( { block: 'center' } ), `${ root( 'fblook5' ) } .rf-bk__stage` );
	await at( p, 'fblook5', [ 2, 3 ], 'it plays by itself' );
	await p.evaluate( ( s ) => document.querySelector( s ).click(), `${ root( 'fblook5' ) } .rf-bk__play` );
	await sleep( 500 );
	const held = ( await look( p, 'fblook5' ) ).open;
	await sleep( 1700 );
	check( 'the button pauses it', same( held, ( await look( p, 'fblook5' ) ).open ) && 'Play' === await p.getAttribute( `${ root( 'fblook5' ) } .rf-bk__play`, 'aria-label' ), held );

	// The hint, on a page of its own: it plays the first time the book is seen.
	const h = await open();
	await h.goto( books.link );
	await ready( h, 'fblook6' );
	await h.evaluate( ( s ) => document.querySelector( s ).scrollIntoView( { block: 'center' } ), `${ root( 'fblook6' ) } .rf-bk__stage` );
	let hinted = false;
	for ( let i = 0; i < 30 && ! hinted; i++ ) {
		await sleep( 100 );
		hinted = ( await look( h, 'fblook6' ) ).turning;
	}
	check( 'a page lifts once to show that it turns', hinted );
	await at( h, 'fblook6', [ 1 ], 'and lies down again' );

	const v7 = await look( p, 'fblook7' );
	check( 'too many pages for steps: a slider', 0 === v7.steps && 1 === await p.locator( `${ root( 'fblook7' ) } .rf-bk__slider` ).count(), v7.steps );
	await p.fill( `${ root( 'fblook7' ) } .rf-bk__slider`, '45' );
	await at( p, 'fblook7', [ 90 ], 'a long way is not turned page by page' );
	await at( p, 'fblook8', [ 1 ], 'a book of one page' );
	await press( p, 'fblook9', 'next' );
	await at( p, 'fblook9', [ 2 ], 'a book of two pages turns over' );
	check( 'nothing is wider than the screen', await p.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ) );
}

async function phone() {
	const one = page( 'phone', [
		con( [ flip( 'fbphon1', 6, { full: 'yes' }, ( n ) => ( 2 === n ? [ widget( 'button', { text: 'Somewhere', link: { url: '#page-5' }, _element_id: 'inside' } ) ] : [] ) ) ] ),
		con( [ flip( 'fbphon2', 6, { pages_shown_mobile: 'two' } ) ] ),
	] );
	const p = await open( PHONE );
	await p.goto( one.link );
	await ready( p, 'fbphon2' );
	const touch = await p.context().newCDPSession( p );
	const finger = ( type, x, y ) => touch.send( 'Input.dispatchTouchEvent', { type, touchPoints: 'touchEnd' === type ? [] : [ { x, y } ] } );
	const swipe = async ( from, to, y, y2 = y, pace = 16 ) => {
		await finger( 'touchStart', from, y );
		for ( let i = 1; i <= 8; i++ ) {
			await finger( 'touchMove', from + ( ( to - from ) * i / 8 ), y + ( ( y2 - y ) * i / 8 ) );
			await sleep( pace );
		}
		await finger( 'touchEnd' );
	};
	let v = await at( p, 'fbphon1', [ 1 ], 'a phone shows one page' );
	check( 'it fits the phone', v.boxes[ 0 ].x >= 0 && v.boxes[ 0 ].right <= 390 && v.boxes[ 0 ].w > 300, v.boxes );
	check( 'nothing is wider than the phone', await p.evaluate( () => document.documentElement.scrollWidth <= 390 ) );
	check( 'a step for each page', 6 === v.steps, v.steps );
	const y = v.boxes[ 0 ].y + ( v.boxes[ 0 ].h * 0.7 );
	await p.screenshot( { path: join( SHOTS, 'phone.png' ) } );
	await swipe( 330, 90, y );
	v = await at( p, 'fbphon1', [ 2 ], 'a swipe turns the page' );
	check( 'the number', 'Page 2 of 6' === v.number, v.number );
	const button = await p.locator( '#inside a, a#inside' ).first().boundingBox();
	await swipe( button.x + ( button.width / 2 ) + 20, 40, button.y + ( button.height / 2 ) );
	await at( p, 'fbphon1', [ 3 ], 'a swipe that starts on a button turns the page, and does not press it' );
	await swipe( 60, 320, y );
	await at( p, 'fbphon1', [ 2 ], 'a swipe back' );
	await swipe( 250, 170, y, y, 90 );
	await at( p, 'fbphon1', [ 3 ], 'a slow, short swipe turns it too' );
	await swipe( 170, 250, y, y, 90 );
	await at( p, 'fbphon1', [ 2 ], 'and back' );
	await swipe( 250, 215, y, y, 90 );
	await at( p, 'fbphon1', [ 2 ], 'a finger that hardly moves leaves the page' );
	// The browser takes a tap right after a swipe for stopping it.
	await sleep( 300 );
	await p.tap( '#inside a, a#inside' );
	await at( p, 'fbphon1', [ 5 ], 'a tap on the button follows it' );
	v = await look( p, 'fbphon1' );
	await p.touchscreen.tap( v.boxes[ 0 ].right - 12, y );
	await at( p, 'fbphon1', [ 6 ], 'a tap on the edge turns the page' );
	await p.touchscreen.tap( v.boxes[ 0 ].x + 12, y );
	await at( p, 'fbphon1', [ 5 ], 'and on the other edge back' );
	const before = await p.evaluate( () => window.scrollY );
	await swipe( 200, 205, y, y - 250 );
	await sleep( 400 );
	check( 'a finger up the book scrolls the page', await p.evaluate( () => window.scrollY ) > before + 60 && same( ( await look( p, 'fbphon1' ) ).open, [ 5 ] ), await p.evaluate( () => window.scrollY ) );
	const small = await p.evaluate( ( s ) => [ ...document.querySelectorAll( `${ s } > button, ${ s } .rf-bk__tool` ) ].map( ( b ) => b.getBoundingClientRect() ).filter( ( r ) => r.width < 44 || r.height < 44 ).length, root( 'fbphon1' ) );
	check( 'buttons large enough for a thumb', 0 === small, small );
	await press( p, 'fbphon2', 'next' );
	v = await at( p, 'fbphon2', [ 2, 3 ], 'two pages on a phone where chosen' );
	check( 'they fit too', v.boxes[ 0 ].x >= 0 && v.boxes[ 1 ].right <= 390, v.boxes );
	await p.screenshot( { path: join( SHOTS, 'phone-two.png' ) } );

	const t = await open( { viewport: { width: 820, height: 1100 }, hasTouch: true } );
	await t.goto( one.link );
	await ready( t, 'fbphon1' );
	await press( t, 'fbphon1', 'next' );
	v = await at( t, 'fbphon1', [ 2, 3 ], 'a tablet shows two pages' );
	check( 'nothing is wider than the tablet', await t.evaluate( () => document.documentElement.scrollWidth <= 820 ) );
	await t.screenshot( { path: join( SHOTS, 'tablet.png' ) } );
	// Turned on its side, the page stays.
	await p.setViewportSize( { width: 844, height: 390 } );
	await sleep( 500 );
	v = await look( p, 'fbphon1' );
	check( 'a phone on its side keeps the page and fits the screen', v.open.includes( 5 ) && v.size.h <= 390, v );
}

async function editor() {
	const one = page( 'editor', [ con( [ flip( 'fbedit1', 6, {}, undefined, ( n ) => ( { _title: `Sheet ${ n }` } ) ) ] ), con( [] ) ] );
	const p = await open( { viewport: { width: 1600, height: 1000 } } );
	await p.goto( `${ BASE }/wp-login.php` );
	await p.fill( '#user_login', 'admin' );
	await p.fill( '#user_pass', 'admin' );
	await Promise.all( [ p.waitForURL( /wp-admin/, { waitUntil: 'commit' } ), p.click( '#wp-submit' ) ] );
	await p.goto( `${ BASE }/wp-admin/post.php?post=${ one.id }&action=refraction`, { waitUntil: 'domcontentloaded', timeout: 120000 } );
	await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 1, null, { timeout: 120000 } );
	const frame = await ( await p.waitForSelector( '#refraction-preview-iframe' ) ).contentFrame();
	await ready( frame, 'fbedit1' );
	await sleep( 1500 );
	const openOn = ( book ) => frame.evaluate( ( s ) => [ ...document.querySelectorAll( `${ s } .rf-bk__pages > .rf-bk__page` ) ].map( ( one, i ) => ( one.classList.contains( 'is-on' ) && 'hidden' !== getComputedStyle( one ).visibility ? i + 1 : 0 ) ).filter( Boolean ), root( book ) );
	const shows = async ( book, n, name ) => {
		let seen;
		for ( let i = 0; i < 40; i++ ) {
			// A page of the book itself, not the board under it: the middle of it can be touched.
			seen = await frame.evaluate( ( [ s, k ] ) => {
				const el = document.querySelector( `${ s } .rf-bk__pages > .rf-bk__page:nth-child(${ k })` );
				if ( ! el || document.querySelector( `${ s } .is-turning` ) ) {
					return 'turning';
				}
				const r = el.getBoundingClientRect();
				return el.contains( document.elementFromPoint( r.left + ( r.width / 2 ), r.top + ( r.height / 2 ) ) );
			}, [ root( book ), n ] );
			if ( true === seen ) {
				break;
			}
			await sleep( 100 );
		}
		check( name, true === seen, { seen, open: await openOn( book ) } );
	};
	const set = ( book, settings ) => p.evaluate( ( [ b, s ] ) => {
		window.$e.run( 'document/elements/settings', { container: window.refraction.getContainer( b ), settings: s, options: { external: true } } );
	}, [ book, settings ] );
	const pick = ( book, index ) => p.evaluate( ( [ b, i ] ) => {
		const c = window.refraction.getContainer( b );
		window.$e.run( 'panel/editor/open', { model: c.model, view: c.view, container: c } );
		return new Promise( ( r ) => setTimeout( r, 700 ) ).then( () => document.querySelectorAll( '.refraction-control-pages .refraction-repeater-row-item-title' )[ i - 1 ].click() );
	}, [ book, index ] );

	await shows( 'fbedit1', 1, 'Edit Mode: the front cover' );
	await pick( 'fbedit1', 5 );
	await shows( 'fbedit1', 5, 'choosing page 5 in the list opens the book there' );
	await p.screenshot( { path: join( SHOTS, 'editor.png' ) } );
	await pick( 'fbedit1', 2 );
	await shows( 'fbedit1', 2, 'and page 2' );

	// A setting that draws the widget again keeps the page.
	await set( 'fbedit1', { full: 'yes' } );
	await frame.waitForSelector( `${ root( 'fbedit1' ) }.is-ready .rf-bk__full` );
	await shows( 'fbedit1', 2, 'a new button, and the same page' );

	const css = ( sel, prop ) => frame.evaluate( ( [ s, k ] ) => getComputedStyle( document.querySelector( s ) )[ k ], [ sel, prop ] );
	const soon = async ( name, test ) => {
		let pass = false;
		for ( let i = 0; i < 40 && ! pass; i++ ) {
			pass = await test();
			if ( ! pass ) {
				await sleep( 100 );
			}
		}
		check( `Edit Mode shows: ${ name }`, pass );
	};
	const r = root( 'fbedit1' );
	const size = () => frame.evaluate( ( s ) => {
		const b = document.querySelector( `${ s } .rf-bk__size` ).getBoundingClientRect();
		const f = document.querySelector( `${ s } .rf-bk__page:nth-child(3)` );
		return { w: b.width, h: b.height, page: f.offsetWidth, pageH: f.offsetHeight };
	}, r );
	const start = await size();
	await set( 'fbedit1', { look: 'ring' } );
	await soon( 'the look', async () => 'flex' === await css( `${ r } .rf-bk__rings`, 'display' ) && near( ( await size() ).pageH, ( await size() ).h ) );
	await soon( 'a turn, to try it', () => frame.evaluate( ( s ) => !! document.querySelector( `${ s } .is-turning` ), r ) );
	await sleep( 1500 );
	await shows( 'fbedit1', 2, 'and back to the same page' );
	await set( 'fbedit1', { look: 'hard' } );
	await sleep( 1800 );
	await set( 'fbedit1', { cover_rim: px( 20 ) } );
	await soon( 'the cover edge', async () => near( ( await size() ).h - ( await size() ).pageH, 40 ) );
	await set( 'fbedit1', { page_shape: '1' } );
	await soon( 'the page shape', async () => near( ( await size() ).w, ( await size() ).h * 2 ) );
	await set( 'fbedit1', { page_width: px( 250 ) } );
	await soon( 'the page width', async () => near( ( await size() ).w, 500 ) && start.w > 500 );
	await set( 'fbedit1', { pages_shown: 'one' } );
	await soon( 'one page', async () => near( ( await size() ).w, 250 ) && near( ( await size() ).page, 250 ) );
	await shows( 'fbedit1', 2, 'one page: still page 2' );
	await set( 'fbedit1', { pages_shown: 'two' } );
	await soon( 'two pages', async () => near( ( await size() ).w, 500 ) );
	await set( 'fbedit1', { paper_color: '#FFDDDD', bar: 'slider', number: 'short' } );
	await soon( 'the paper color', async () => 'rgb(255, 221, 221)' === await css( `${ r } .rf-bk__page:nth-child(3)`, 'backgroundColor' ) );
	await soon( 'the slider and the short number', () => frame.evaluate( ( s ) => !! document.querySelector( `${ s } .rf-bk__slider` ) && '2-3 / 6' === document.querySelector( `${ s } .rf-bk__number` ).textContent, r ) );
	await set( 'fbedit1', { autoplay: 'yes' } );
	await soon( 'the pause button', () => frame.evaluate( ( s ) => !! document.querySelector( `${ s }.is-ready .rf-bk__play` ), r ) );
	await set( 'fbedit1', { start_page: 4 } );
	await shows( 'fbedit1', 4, 'the page it opens at' );

	// The buttons under the book, and the panel follows.
	await frame.click( `${ r } > .rf-bk__next` );
	await shows( 'fbedit1', 6, 'the arrows work in Edit Mode' );

	// A widget on a page not shown: picking it (as the Navigator does) opens its page.
	await p.evaluate( () => {
		const w = window.refraction.getContainer( 'fbedit1' ).children[ 2 ].children[ 0 ];
		window.$e.run( 'document/elements/select', { container: w } );
		window.$e.run( 'panel/editor/open', { model: w.model, view: w.view, container: w } );
	} );
	await shows( 'fbedit1', 3, 'picking a widget opens its page' );

	// Pages come and go.
	await p.evaluate( () => {
		window.$e.run( 'document/elements/deselect-all' );
	} );
	const count = () => frame.evaluate( ( s ) => document.querySelectorAll( `${ s } .rf-bk__pages > .rf-bk__page` ).length, r );
	await p.evaluate( () => {
		window.$e.run( 'document/repeater/insert', { container: window.refraction.getContainer( 'fbedit1' ), name: 'pages', model: { page_title: 'Page 7' } } );
	} );
	await soon( 'a page added', async () => 7 === await count() );
	await p.evaluate( () => {
		window.$e.run( 'document/repeater/duplicate', { container: window.refraction.getContainer( 'fbedit1' ), name: 'pages', index: 2 } );
	} );
	await soon( 'a page copied', () => frame.evaluate( ( s ) => 2 === [ ...document.querySelectorAll( `${ s } h2` ) ].filter( ( h ) => 'Words 3' === h.textContent ).length, r ) );
	await p.evaluate( () => {
		window.$e.run( 'document/repeater/move', { container: window.refraction.getContainer( 'fbedit1' ), name: 'pages', sourceIndex: 1, targetIndex: 4 } );
	} );
	await soon( 'a page moved', () => frame.evaluate( ( s ) => [ ...document.querySelectorAll( `${ s } .rf-bk__pages > .rf-bk__page` ) ].findIndex( ( one ) => 'Words 2' === one.querySelector( 'h2' )?.textContent ) === 4, r ) );
	await p.evaluate( () => {
		window.$e.run( 'document/repeater/remove', { container: window.refraction.getContainer( 'fbedit1' ), name: 'pages', index: 0 } );
	} );
	await soon( 'a page removed', async () => 7 === await count() );
	await sleep( 300 );
	check( 'the covers are the first and last page', same( await frame.evaluate( ( s ) => [ ...document.querySelectorAll( `${ s } .rf-bk__pages > .rf-bk__page` ) ].map( ( one, i ) => ( one.classList.contains( 'is-cover' ) ? i : '' ) ).filter( ( i ) => '' !== i ), r ), [ 0, 6 ] ) );

	// A new book: plain empty pages.
	const fresh = await p.evaluate( async () => {
		const doc = window.refraction.documents.getCurrent().container;
		const c = await window.$e.run( 'document/elements/create', { container: doc.children[ 1 ], model: { elType: 'widget', widgetType: 'refraction-flip-book' } } );
		return { id: c.id, pages: c.children.length, titles: c.children.map( ( one ) => one.settings.get( '_title' ) ), inside: c.children.map( ( one ) => one.children.length ) };
	} );
	check( 'a new book: six empty pages', 6 === fresh.pages && 'Page 1' === fresh.titles[ 0 ] && 'Page 6' === fresh.titles[ 5 ] && fresh.inside.every( ( n ) => 0 === n ), fresh );
	await ready( frame, fresh.id );
	await pick( fresh.id, 2 );
	await sleep( 1500 );
	await frame.evaluate( ( s ) => document.querySelector( s ).scrollIntoView( { block: 'center' } ), root( fresh.id ) );
	await sleep( 300 );
	await p.screenshot( { path: join( SHOTS, 'editor-new.png' ) } );
	await p.evaluate( ( b ) => {
		window.$e.run( 'document/elements/create', { container: window.refraction.getContainer( b ).children[ 1 ], model: { elType: 'widget', widgetType: 'heading', settings: { title: 'Dropped' } } } );
	}, fresh.id );
	await soon( 'a widget put on the open page', () => frame.evaluate( ( s ) => [ ...document.querySelectorAll( `${ s } .rf-bk__page.is-on h2` ) ].some( ( h ) => 'Dropped' === h.textContent && h.checkVisibility( { visibilityProperty: true } ) ), root( fresh.id ) ) );

	// Phone size.
	await p.evaluate( () => {
		window.refraction.changeDeviceMode( 'mobile' );
	} );
	await sleep( 1500 );
	check( 'the phone preview shows one page', await frame.evaluate( ( s ) => Math.abs( document.querySelector( `${ s } .rf-bk__size` ).offsetWidth - document.querySelector( `${ s } .rf-bk__page` ).offsetWidth ) < 2, root( fresh.id ) ) );
	await p.screenshot( { path: join( SHOTS, 'editor-phone.png' ) } );
}

try {
	for ( const [ part, run ] of Object.entries( { site, look: looks, phone, editor } ) ) {
		if ( 'all' === PART || part === PART ) {
			await run();
		}
	}
} catch ( e ) {
	check( 'the check ran to its end', false, e.message );
} finally {
	await browser.close();
	if ( made.length ) {
		php( `foreach ( [ ${ made.join( ', ' ) } ] as $id ) { wp_delete_post( $id, true ); }` );
	}
}
check( 'no script errors', 0 === errors.length, errors.slice( 0, 4 ) );
const notes = existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( logStart ).split( '\n' ).filter( ( l ) => /flip-book|FlipBook/i.test( l ) ) : [];
check( 'no PHP problems', 0 === notes.length, notes.slice( 0, 3 ) );
console.log( failures ? `${ failures } failed` : 'all passed' );
process.exit( failures ? 1 : 0 );

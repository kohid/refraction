#!/usr/bin/env node
/**
 * Flip Book (0.212.0): the three looks, every way to turn a page, widgets that work on the pages, links, playing by
 * itself, full screen, the phone, and Edit Mode. 0.213.0: pages from a PDF (pdf), and settings chosen in the panel of a
 * book that was copied, pasted, put in tabs or brought back by Undo (choose).
 *
 * Usage: node scripts/check-flip-book.mjs --site DIR --port N [--part site|look|phone|editor|pdf|choose] [--shots DIR]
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
	const pages = [ ...el.querySelectorAll( ':is(.rf-bk--pdf .rf-bk__sheets, .rf-bk:not(.rf-bk--pdf) .rf-bk__pages) > .rf-bk__page' ) ];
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

	// 0.217.0: with the arrows beside it the widget was less tall than the book, which ran over what follows.
	const beside = page( 'phone-beside', [ con( [ flip( 'fbphon3', 4, { look: 'ring', arrows_place: 'beside', page_shape: '0.75', bar: 'steps', number: 'words', hint: 'yes', peek: 'yes' } ) ] ) ] );
	const b = await open( PHONE );
	await b.goto( beside.link );
	const wide = ( await at( b, 'fbphon3', [ 1 ], 'arrows beside the book on a phone' ) ).boxes[ 0 ];
	const tall = await b.evaluate( () => document.querySelector( '[data-id="fbphon3"]' ).offsetHeight );
	check( 'the book keeps the room between the arrows, and the widget is as tall as the book', wide.w > 180 && tall >= wide.h + 40, { wide, tall } );
	check( 'nothing is wider than the phone with the arrows beside', await b.evaluate( () => document.documentElement.scrollWidth <= 390 ) );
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

// Edit Mode on a page: the editor's window and the page in it.
async function editing( one ) {
	const p = await open( { viewport: { width: 1600, height: 1000 } } );
	await p.goto( `${ BASE }/wp-login.php` );
	await p.fill( '#user_login', 'admin' );
	await p.fill( '#user_pass', 'admin' );
	await Promise.all( [ p.waitForURL( /wp-admin/, { waitUntil: 'commit' } ), p.click( '#wp-submit' ) ] );
	await p.goto( `${ BASE }/wp-admin/post.php?post=${ one.id }&action=refraction`, { waitUntil: 'domcontentloaded', timeout: 120000 } );
	await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 1, null, { timeout: 120000 } );
	const frame = await ( await p.waitForSelector( '#refraction-preview-iframe' ) ).contentFrame();
	// Until its first book is there.
	await frame.waitForSelector( '.rf-bk.is-ready', { state: 'attached', timeout: 60000 } );
	await sleep( 1500 );

	/** A setting chosen in the panel, as a person does: its section opened, its dropdown changed. */
	const choose = async ( book, section, name, value ) => {
		await p.evaluate( ( b ) => {
			const c = window.refraction.getContainer( b );
			window.$e.run( 'document/elements/select', { container: c } );
			window.$e.run( 'panel/editor/open', { model: c.model, view: c.view, container: c } );
		}, book );
		await p.waitForSelector( `.refraction-control-${ section }`, { state: 'attached' } );
		const field = `.refraction-control-${ name } select[data-setting="${ name }"]`;
		if ( ! await p.locator( field ).count() ) {
			await p.click( `.refraction-control-${ section }` );
		}
		await p.selectOption( field, value );
	};

	return { p, frame, choose };
}

async function choose() {
	const doc = page( 'choose', [
		con( [ flip( 'fbchoo1', 4 ) ] ),
		// An id that is all digits (one widget in 27 has one): jQuery's data( 'id' ) made a number of it.
		con( [ flip( '1253058', 4 ) ] ),
		con( [] ),
		con( [ { id: 'fbchoot', elType: 'widget', widgetType: 'refraction-dynamic-tabs', settings: { items: [ { _id: 't1', item_title: 'One' } ] }, elements: [ con( [], {}, { isInner: true } ) ] } ] ),
	] );
	const { p, frame, choose: chosen } = await editing( doc );
	const run = ( code, ...args ) => p.evaluate( code, args );
	const shown = ( book ) => frame.evaluate( ( s ) => {
		const el = document.querySelector( s );
		return [ 'hard', 'soft', 'ring' ].filter( ( look ) => el?.classList.contains( `rf-bk--${ look }` ) ).join() + ( el && 'flex' === getComputedStyle( el.querySelector( '.rf-bk__rings' ) ).display ? ' with rings' : '' );
	}, root( book ) );
	const looks3 = async ( book, name ) => {
		await ready( frame, book );
		await sleep( 400 );
		for ( const [ look, want ] of [ [ 'ring', 'ring with rings' ], [ 'soft', 'soft' ], [ 'hard', 'hard' ] ] ) {
			await chosen( book, 'section_book', 'look', look );
			let seen;
			for ( let i = 0; i < 20 && seen !== want; i++ ) {
				await sleep( 100 );
				seen = await shown( book );
			}
			check( `${ name }: Look ${ look } shows at once`, seen === want, seen );
		}
	};
	await looks3( 'fbchoo1', 'a saved book' );
	await looks3( '1253058', 'a book whose id is a number' );
	const copy = await run( () => window.$e.run( 'document/elements/duplicate', { container: window.refraction.getContainer( 'fbchoo1' ) } ).id );
	await looks3( copy, 'a copied book' );
	const paste = ( into ) => run( ( [ way ] ) => {
		const get = window.refraction.getContainer;
		const box = way ? get( way ).children[ 0 ] : window.refraction.documents.getCurrent().container.children[ 2 ];
		window.$e.run( 'document/elements/copy', { containers: [ get( 'fbchoo1' ) ] } );
		window.$e.run( 'document/ui/paste', { container: box } );
		return box.children[ 0 ].id;
	}, into );
	const pasted = await paste( '' );
	await looks3( pasted, 'a pasted book' );
	const tabbed = await paste( 'fbchoot' );
	await looks3( tabbed, 'a book in a tab' );
	await run( ( [ id ] ) => {
		window.$e.run( 'document/elements/delete', { container: window.refraction.getContainer( id ) } );
	}, copy );
	await sleep( 500 );
	await run( () => window.$e.run( 'document/history/undo' ) );
	await looks3( copy, 'a book brought back by Undo' );
}

/** A small PDF: `sizes` are its pages, page 1 links out, page 2 links to the last page. Every page has a colored foot. */
function pdf( sizes ) {
	const parts = [];
	const n = sizes.length;
	const pageId = ( i ) => 4 + ( i * 2 );
	const last = 4 + ( n * 2 );
	parts[ 1 ] = '<< /Type /Catalog /Pages 2 0 R >>';
	parts[ 2 ] = `<< /Type /Pages /Count ${ n } /Kids [ ${ sizes.map( ( _, i ) => `${ pageId( i ) } 0 R` ).join( ' ' ) } ] >>`;
	parts[ 3 ] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';
	sizes.forEach( ( [ w, h ], i ) => {
		const notes = 0 === i ? `/Annots [ ${ last } 0 R ]` : ( 1 === i ? `/Annots [ ${ last + 1 } 0 R ]` : '' );
		const text = `${ ( i % 3 ) / 3 } 0.4 0.6 rg 0 0 ${ w } ${ h / 5 } re f 0 0 0 rg BT /F1 40 Tf 40 ${ h - 90 } Td (Printed ${ i + 1 }) Tj ET`;
		parts[ pageId( i ) ] = `<< /Type /Page /Parent 2 0 R /MediaBox [ 0 0 ${ w } ${ h } ] /Resources << /Font << /F1 3 0 R >> >> /Contents ${ pageId( i ) + 1 } 0 R ${ notes } >>`;
		parts[ pageId( i ) + 1 ] = `<< /Length ${ text.length } >>\nstream\n${ text }\nendstream`;
	} );
	parts[ last ] = '<< /Type /Annot /Subtype /Link /Rect [ 40 300 240 360 ] /Border [ 0 0 0 ] /A << /S /URI /URI (https://example.com/shop) >> >>';
	parts[ last + 1 ] = `<< /Type /Annot /Subtype /Link /Rect [ 40 300 240 360 ] /Border [ 0 0 0 ] /Dest [ ${ pageId( n - 1 ) } 0 R /Fit ] >>`;
	let out = '%PDF-1.4\n';
	const at2 = [];
	parts.forEach( ( part, i ) => {
		at2[ i ] = out.length;
		out += `${ i } 0 obj\n${ part }\nendobj\n`;
	} );
	const start = out.length;
	out += `xref\n0 ${ parts.length }\n0000000000 65535 f \n${ at2.slice( 1 ).map( ( o ) => `${ String( o ).padStart( 10, '0' ) } 00000 n \n` ).join( '' ) }trailer\n<< /Size ${ parts.length } /Root 1 0 R >>\nstartxref\n${ start }\n%%EOF`;
	return out;
}
const upload = ( name, text ) => {
	const [ fileId, url ] = php( `
		$up = wp_upload_bits( '${ name }', null, base64_decode( '${ Buffer.from( text, 'latin1' ).toString( 'base64' ) }' ) );
		$id = wp_insert_attachment( [ 'post_title' => '${ name }', 'post_mime_type' => 'application/pdf', 'post_status' => 'inherit' ], $up['file'] );
		echo $id . '|' . $up['url'];` ).split( '|' );
	made.push( fileId );
	return { id: Number( fileId ), url };
};

async function fromPdf() {
	const five = upload( 'fb-five.pdf', pdf( [ [ 400, 600 ], [ 400, 600 ], [ 600, 400 ], [ 400, 600 ], [ 400, 600 ] ] ) );
	const long = upload( 'fb-long.pdf', pdf( Array.from( { length: 40 }, () => [ 400, 600 ] ) ) );
	const broken = upload( 'fb-broken.pdf', 'This is not a PDF' );
	// Asks for a password to be opened.
	const locked = upload( 'fb-locked.pdf', Buffer.from( 'JVBERi0xLjMKJZOMi54gUmVwb3J0TGFiIEdlbmVyYXRlZCBQREYgZG9jdW1lbnQgKG9wZW5zb3VyY2UpCjEgMCBvYmoKPDwKL0YxIDIgMCBSCj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9CYXNlRm9udCAvSGVsdmV0aWNhIC9FbmNvZGluZyAvV2luQW5zaUVuY29kaW5nIC9OYW1lIC9GMSAvU3VidHlwZSAvVHlwZTEgL1R5cGUgL0ZvbnQKPj4KZW5kb2JqCjMgMCBvYmoKPDwKL0NvbnRlbnRzIDggMCBSIC9NZWRpYUJveCBbIDAgMCA1OTUuMjc1NiA4NDEuODg5OCBdIC9QYXJlbnQgNyAwIFIgL1Jlc291cmNlcyA8PAovRm9udCAxIDAgUiAvUHJvY1NldCBbIC9QREYgL1RleHQgL0ltYWdlQiAvSW1hZ2VDIC9JbWFnZUkgXQo+PiAvUm90YXRlIDAgL1RyYW5zIDw8Cgo+PiAKICAvVHlwZSAvUGFnZQo+PgplbmRvYmoKNCAwIG9iago8PAovUGFnZU1vZGUgL1VzZU5vbmUgL1BhZ2VzIDcgMCBSIC9UeXBlIC9DYXRhbG9nCj4+CmVuZG9iago1IDAgb2JqCjw8Ci9BdXRob3IgKFwwMzFcMDIwXDAxM1wyMjJdXDMxNFwyNjVcMjQ2UCkgL0NyZWF0aW9uRGF0ZSAoPERWXDMxNFwwMjZcMjI3XDM1M1wzNDFcMDIxXDMyN1wyMzU1UFwzNTZcMzA3KlwwMTVcMDA2PFwzNzdcMDA1YFMpIC9DcmVhdG9yIChcMDMxXDAyMFwwMTNcMjIyXVwzMTRcMjY1XDI0NlApIC9LZXl3b3JkcyAoKSAvTW9kRGF0ZSAoPERWXDMxNFwwMjZcMjI3XDM1M1wzNDFcMDIxXDMyN1wyMzU1UFwzNTZcMzA3KlwwMTVcMDA2PFwzNzdcMDA1YFMpIC9Qcm9kdWNlciAoKlwwMzNcMDI0XDIyM1ZcMzI1XDIyNlwyNjJBXDMxN1wzNzVIJVwzNzJcMjcxdEREbVwyNTJMcFlpXDMzMHdcMzE0XDMwN11kXDI3NnlIXDIyMnZcMjUzKSAKICAvU3ViamVjdCAoXDAxNVwwMjBcMDI3XDIxNEFcMzAyXDI2M1wyNjVKXDIxMlwzMTEpIC9UaXRsZSAoXDAxNVwwMjBcMDIwXDIyNVBcMzE1XDI3N1wyNjcpIC9UcmFwcGVkIC9GYWxzZQo+PgplbmRvYmoKNiAwIG9iago8PAovRmlsdGVyIC9TdGFuZGFyZCAvTyA8RTVBOEQyNjg3QkQ5RDBDRkY5NDZCN0FDNTVGNTEwODFEQ0YwRDExNjU1NEM0QkZDQjBBNUU0NDZGNjlFQTQ4QT4gL1AgLTggL1IgMiAvVSA8NUU1NDAyQjRGQUUzNTk3MzU5ODI3MzFBMTNEODI4NDE5NUU4MjAyMzMyRUQxNTFFQTIxQzQ5RjNBMTlEQTdEND4gL1YgMQo+PgplbmRvYmoKNyAwIG9iago8PAovQ291bnQgMSAvS2lkcyBbIDMgMCBSIF0gL1R5cGUgL1BhZ2VzCj4+CmVuZG9iago4IDAgb2JqCjw8Ci9GaWx0ZXIgWyAvQVNDSUk4NURlY29kZSAvRmxhdGVEZWNvZGUgXSAvTGVuZ3RoIDg5Cj4+CnN0cmVhbQoA3AHvZQBaZGcuctfKUHP0/pfOM1S1yEVCy2Vb4yD3UOwJpNZy1nYpXLBhxRDGC1syk/dGu3ssRoFBbZothb3adfYhx6p4CWfLdMZKPr+hM04BkpOqSGtylWVuZHN0cmVhbQplbmRvYmoKeHJlZgowIDkKMDAwMDAwMDAwMCA2NTUzNSBmIAowMDAwMDAwMDYxIDAwMDAwIG4gCjAwMDAwMDAwOTIgMDAwMDAgbiAKMDAwMDAwMDE5OSAwMDAwMCBuIAowMDAwMDAwNDAyIDAwMDAwIG4gCjAwMDAwMDA0NzAgMDAwMDAgbiAKMDAwMDAwMDk1NCAwMDAwMCBuIAowMDAwMDAxMTQ5IDAwMDAwIG4gCjAwMDAwMDEyMDggMDAwMDAgbiAKdHJhaWxlcgo8PAovRW5jcnlwdCA2IDAgUgovSUQgCls8Njk0ZTZlNzhkNzNmODc0OGJjNGQ3ZDIzNWEzMDMxNTI+PDY5NGU2ZTc4ZDczZjg3NDhiYzRkN2QyMzVhMzAzMTUyPl0KJSBSZXBvcnRMYWIgZ2VuZXJhdGVkIFBERiBkb2N1bWVudCAtLSBkaWdlc3QgKG9wZW5zb3VyY2UpCgovSW5mbyA1IDAgUgovUm9vdCA0IDAgUgovU2l6ZSA5Cj4+CnN0YXJ0eHJlZgoxMzg2CiUlRU9GCg==', 'base64' ).toString( 'latin1' ) );
	const book = ( name, file, settings = {}, count = 2 ) => flip( name, count, { source: 'pdf', pdf_file: file, ...settings } );
	const doc = page( 'pdf', [
		con( [ book( 'fbpdf01', five, { save: 'yes', link_name: 'five', pdf_ratio: '0.6667' } ) ] ),
		con( [ book( 'fbpdf02', broken ) ] ),
		con( [ book( 'fbpdf03', { id: '', url: '' } ) ] ),
		con( [ book( 'fbpdf05', locked ) ] ),
		con( [], { min_height: px( 3000 ) } ),
		con( [ book( 'fbpdf04', long, { look: 'soft', link_name: 'long' } ) ] ),
	] );
	const p = await open();
	const asked = [];
	p.on( 'request', ( r ) => asked.push( r.url() ) );
	/** The printed page n: how much of it is ink, how many dots for each of its px, and what is on it. */
	const print = ( where, name, n ) => where.evaluate( ( [ s, k ] ) => {
		const sheet = document.querySelectorAll( `${ s } .rf-bk__sheet` )[ k - 1 ];
		const canvas = sheet?.querySelector( 'canvas' );
		if ( ! canvas ) {
			return null;
		}
		const box = canvas.getBoundingClientRect();
		const paper = sheet.getBoundingClientRect();
		const dots = canvas.getContext( '2d' ).getImageData( 0, canvas.height - 6, canvas.width, 1 ).data;
		return { sharp: canvas.width / box.width, w: box.width / paper.width, h: box.height / paper.height, foot: dots[ ( Math.floor( canvas.width / 2 ) * 4 ) + 2 ], text: sheet.textContent.trim(), links: [ ...sheet.querySelectorAll( 'a' ) ].map( ( a ) => a.getAttribute( 'href' ) ) };
	}, [ root( name ), n ] );
	const printed = async ( where, name, n, title ) => {
		let seen;
		for ( let i = 0; i < 60 && ! ( seen?.text ); i++ ) {
			await sleep( 100 );
			seen = await print( where, name, n );
		}
		check( title, !! seen && `Printed ${ n }` === seen.text && near( seen.foot, 153, 3 ) && seen.sharp >= 0.99, seen );
		return seen;
	};

	await p.goto( doc.link );
	await ready( p, 'fbpdf01' );
	let v = await at( p, 'fbpdf01', [ 1 ], 'a PDF book opens at its cover' );
	check( 'as many pages as the PDF', 5 === v.count && 'Front cover' === v.number, v );
	check( 'the pages have the shape of the PDF', near( v.boxes[ 0 ].w / v.boxes[ 0 ].h, 2 / 3, 0.01 ), v.boxes );
	await printed( p, 'fbpdf01', 1, 'the first page is drawn' );
	await sleep( 300 );
	const cover = await print( p, 'fbpdf01', 1 );
	check( 'a link of the PDF', same( cover.links, [ 'https://example.com/shop' ] ) && '_blank' === await p.getAttribute( `${ root( 'fbpdf01' ) } .rf-bk__link`, 'target' ), cover );
	await p.screenshot( { path: join( SHOTS, 'pdf.png' ) } );
	await press( p, 'fbpdf01', 'next' );
	v = await at( p, 'fbpdf01', [ 2, 3 ], 'it turns like any book' );
	await printed( p, 'fbpdf01', 2, 'page 2 is drawn' );
	const wide = await printed( p, 'fbpdf01', 3, 'and page 3' );
	check( 'a page of another shape is shown whole', near( wide.w, 1, 0.01 ) && near( wide.h, 4 / 9, 0.02 ), wide );
	await p.screenshot( { path: join( SHOTS, 'pdf-open.png' ) } );
	await p.click( `${ root( 'fbpdf01' ) } .rf-bk__sheet:nth-child(2) .rf-bk__link` );
	await at( p, 'fbpdf01', [ 5 ], 'a link inside the PDF turns to its page' );
	check( 'the download button', five.url === await p.getAttribute( `${ root( 'fbpdf01' ) } .rf-bk__save`, 'href' ) );
	check( 'a broken file says so and links to it', await p.waitForSelector( `${ root( 'fbpdf02' ) }.is-failed` ).then( () => p.isVisible( `${ root( 'fbpdf02' ) } .rf-bk__note-link` ) ) );
	await p.waitForSelector( `${ root( 'fbpdf05' ) }.is-failed` );
	check( 'a PDF with a password says why', /password/.test( await p.textContent( `${ root( 'fbpdf05' ) } .rf-bk__note` ) ) );
	check( 'no file chosen: nothing for visitors', 0 === await p.locator( root( 'fbpdf03' ) ).count() );
	check( 'a book far down is not fetched yet', ! asked.some( ( u ) => u.includes( 'fb-long' ) ) );
	await p.evaluate( () => {
		window.location.hash = 'long-31';
	} );
	await at( p, 'fbpdf04', [ 30, 31 ], 'a link to page 31 fetches the book and opens it there' );
	await printed( p, 'fbpdf04', 31, 'and that page is drawn' );
	for ( let i = 0; i < 5; i++ ) {
		await press( p, 'fbpdf04', 'prev' );
	}
	await at( p, 'fbpdf04', [ 20, 21 ], 'back some pages' );
	await printed( p, 'fbpdf04', 21, 'they are drawn too' );
	check( 'far pages are let go of', await p.locator( `${ root( 'fbpdf04' ) } canvas` ).count() <= 10, await p.locator( `${ root( 'fbpdf04' ) } canvas` ).count() );
	// The test site's own Google Fonts aside.
	const away = asked.filter( ( u ) => ! u.startsWith( BASE ) && ! /^(data|blob):|^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test( u ) );
	check( 'nothing comes from another site', 0 === away.length, away.slice( 0, 4 ) );

	const m = await open( PHONE );
	await m.goto( doc.link );
	await ready( m, 'fbpdf01' );
	v = await at( m, 'fbpdf01', [ 1 ], 'a phone shows one page' );
	check( 'it fits the phone', v.boxes[ 0 ].x >= 0 && v.boxes[ 0 ].right <= 390 && await m.evaluate( () => document.documentElement.scrollWidth <= 390 ), v.boxes );
	const small = await printed( m, 'fbpdf01', 1, 'drawn on the phone' );
	check( 'sharp on a phone screen', small.sharp >= 0.99 );
	await m.screenshot( { path: join( SHOTS, 'pdf-phone.png' ) } );

	// Edit Mode: a book of containers becomes the PDF, and back.
	const made2 = page( 'pdf editor', [ con( [ flip( 'fbpdfe1', 4 ) ] ), con( [] ) ] );
	const { p: ed, frame, choose: chosen } = await editing( made2 );
	const sel = root( 'fbpdfe1' );
	await chosen( 'fbpdfe1', 'section_pages', 'source', 'pdf' );
	await frame.waitForSelector( `${ sel } .rf-bk__note.is-empty`, { state: 'visible' } );
	check( 'Edit Mode: asks for a PDF', true );
	check( 'the list of containers is hidden, the file field shows', 0 === await ed.locator( '.refraction-control-pages:visible' ).count() && 1 === await ed.locator( '.refraction-control-pdf_file:visible' ).count() );
	await ed.screenshot( { path: join( SHOTS, 'pdf-editor-empty.png' ) } );
	await ed.evaluate( ( file ) => {
		window.$e.run( 'document/elements/settings', { container: window.refraction.getContainer( 'fbpdfe1' ), settings: { pdf_file: file }, options: { external: true } } );
	}, five );
	await printed( frame, 'fbpdfe1', 1, 'Edit Mode: the PDF shows as soon as it is chosen' );
	const kept = () => ed.evaluate( () => window.refraction.getContainer( 'fbpdfe1' ).settings.get( 'pdf_ratio' ) );
	check( 'its shape is kept for the site', '0.6667' === await kept(), await kept() );
	await sleep( 500 );
	await ed.screenshot( { path: join( SHOTS, 'pdf-editor.png' ) } );
	const copy = await ed.evaluate( () => window.$e.run( 'document/elements/duplicate', { container: window.refraction.getContainer( 'fbpdfe1' ) } ).id );
	await printed( frame, copy, 1, 'a copy of it shows the PDF' );
	await chosen( copy, 'section_book', 'look', 'ring' );
	await frame.waitForSelector( `${ root( copy ) }.rf-bk--ring` );
	check( 'and its Look changes at once', true );
	await chosen( 'fbpdfe1', 'section_pages', 'source', 'containers' );
	await frame.waitForSelector( `${ sel }.is-ready:not(.rf-bk--pdf) .rf-bk__pages .is-on h2` );
	check( 'back to containers: they are all still there', 4 === await frame.locator( `${ sel } .rf-bk__pages h2` ).count() );
	await chosen( 'fbpdfe1', 'section_pages', 'source', 'pdf' );
	await printed( frame, 'fbpdfe1', 1, 'and to the PDF again' );
	await ed.evaluate( () => window.$e.run( 'document/save/publish' ) );
	const live = await open();
	await live.goto( made2.link );
	await ready( live, 'fbpdfe1' );
	await printed( live, 'fbpdfe1', 1, 'saved, the site shows it' );
	const first = await ( await live.request.get( made2.link ) ).text();
	check( 'the containers are not in the page a visitor gets', ! first.includes( 'Words 1' ) );
}

async function editor() {
	const { p, frame } = await editing( page( 'editor', [ con( [ flip( 'fbedit1', 6, {}, undefined, ( n ) => ( { _title: `Sheet ${ n }` } ) ) ] ), con( [] ) ] ) );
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
	await soon( 'a page moved', () => frame.evaluate( ( s ) => 4 === [ ...document.querySelectorAll( `${ s } .rf-bk__pages > .rf-bk__page` ) ].findIndex( ( one ) => 'Words 2' === one.querySelector( 'h2' )?.textContent ), r ) );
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
	for ( const [ part, run ] of Object.entries( { site, look: looks, phone, editor, choose, pdf: fromPdf } ) ) {
		if ( 'all' === PART || part === PART ) {
			await run();
		}
	}
} catch ( e ) {
	check( 'the check ran to its end', false, e.message );
} finally {
	await browser.close();
	if ( made.length ) {
		php( `foreach ( [ ${ made.join( ', ' ) } ] as $id ) { 'attachment' === get_post_type( $id ) ? wp_delete_attachment( $id, true ) : wp_delete_post( $id, true ); }` );
	}
}
check( 'no script errors', 0 === errors.length, errors.slice( 0, 4 ) );
const notes = existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( logStart ).split( '\n' ).filter( ( l ) => /flip-book|FlipBook/i.test( l ) ) : [];
check( 'no PHP problems', 0 === notes.length, notes.slice( 0, 3 ) );
console.log( failures ? `${ failures } failed` : 'all passed' );
process.exit( failures ? 1 : 0 );

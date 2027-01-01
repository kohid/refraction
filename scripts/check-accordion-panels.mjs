#!/usr/bin/env node
/**
 * Accordion Panels (0.225.0, SQLite test site, Chromium): five designs of an accordion (Pictures, Cards, Chapters,
 * Quotes, Rows), each panel with its own container.
 * - On the site (1300 px): what is open and what is said to screen readers, side by side without a jump in height,
 *   press, pointer, keyboard, more than one open, closing, links to a panel, playing by itself, less motion.
 * - On a 390 px phone: one below the other, opened with a tap, nothing wider than the screen.
 * - Edit Mode: the saved page, the panel picked in the settings, a new design, color and panel, containers in their places.
 *
 * Usage: node scripts/check-accordion-panels.mjs [--site /tmp/rf-ap-site] [--port 8958] [--shots DIR]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-ap-site' );
const PORT = arg( 'port', '8958' );
const SHOTS = arg( 'shots', '/tmp/accordion-panels-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 500 ) }` }` );
};
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

function findChromium() {
	if ( process.env.CHROMIUM ) {
		return process.env.CHROMIUM;
	}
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

function wp( args, { allowFail = false } = {} ) {
	try {
		return execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } );
	} catch ( e ) {
		if ( allowFail ) {
			return null;
		}
		throw new Error( `wp ${ args.join( ' ' ).slice( 0, 120 ) } failed: ${ String( e.stderr || e.message ).slice( 0, 600 ) }` );
	}
}
const logSize = () => ( existsSync( LOG ) ? statSync( LOG ).size : 0 );
const logTail = ( from ) => ( existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( from ) : '' );
const up = async () => {
	try {
		await fetch( `${ BASE }/wp-login.php` ); return true;
	} catch {
		return false;
	}
};

/** A published page whose editor data is the given elements; returns its id and address. */
function page( title, elements ) {
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] ).trim();
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
	return { id, url: wp( [ 'post', 'list', '--post_type=page', `--post__in=${ id }`, '--field=url' ] ).trim() };
}
const box = ( id, settings, elements, isInner = false ) => ( { id, elType: 'container', settings: { content_width: 'full', ...settings }, elements, isInner } );

const px = ( size, unit = 'px' ) => ( { unit, size } );
const PIC = `${ BASE }/wp-includes/images/w-logo-blue.png`;
const LONG = 'Every panel keeps its own words, and they stay whole while the panel opens, closes and opens again on any screen.';
const text = ( id, words ) => ( { id, elType: 'widget', widgetType: 'text-editor', settings: { editor: `<p>${ words }</p>` }, elements: [] } );
/** The widget with `n` panels; panel 2 has a widget in its container. */
const panels = ( id, look, n, settings = {}, item = {} ) => ( {
	id, elType: 'widget', widgetType: 'refraction-accordion-panels',
	settings: { look, items: Array.from( { length: n }, ( x, i ) => ( { _id: `${ id }i${ i }`, item_title: `Panel ${ i + 1 }`, subtitle: `Line ${ i + 1 }`, text: LONG, image: { url: PIC }, ...item } ) ), ...settings },
	elements: Array.from( { length: n }, ( x, i ) => ( { id: `${ id }c${ i }`, elType: 'container', isInner: true, settings: { content_width: 'full' }, elements: 1 === i ? [ text( `${ id }t`, `Inside ${ id }` ) ] : [] } ) ),
} );
const SIDE = [ 'pictures', 'features', 'chapters', 'quotes' ];
const LOOKS = [ ...SIDE, 'rows' ];

/** What one widget shows now. */
const state = ( target, id ) => target.evaluate( ( key ) => {
	const root = document.querySelector( `[data-id="${ key }"] .rf-ap` );
	const list = [ ...root.querySelectorAll( '.rf-ap__panel' ) ].filter( ( p ) => p.closest( '.rf-ap' ) === root );
	const rect = ( el ) => el.getBoundingClientRect();
	return {
		side: 'row' === getComputedStyle( root.querySelector( '.rf-ap__list' ) ).flexDirection,
		height: Math.round( rect( root ).height ),
		width: Math.round( rect( root ).width ),
		open: list.map( ( p ) => p.classList.contains( 'is-open' ) ),
		said: list.map( ( p ) => 'true' === p.querySelector( '.rf-ap__btn' ).getAttribute( 'aria-expanded' ) ),
		shown: list.map( ( p ) => p.querySelector( '.rf-ap__body' ).checkVisibility( { visibilityProperty: true, opacityProperty: true } ) ),
		w: list.map( ( p ) => Math.round( rect( p ).width ) ),
		h: list.map( ( p ) => Math.round( rect( p ).height ) ),
		x: list.map( ( p ) => Math.round( rect( p ).left ) ),
		cut: list.filter( ( p ) => p.classList.contains( 'is-open' ) && ( rect( p.querySelector( '.rf-ap__text' ) ).bottom > rect( p ).bottom + 1 || rect( p.querySelector( '.rf-ap__text' ) ).right > rect( p ).right + 1 ) ).length,
		slots: list.map( ( p ) => [ ...p.querySelectorAll( '.rf-ap__slot > .e-con' ) ].map( ( c ) => c.dataset.id ).join() ),
		inside: ! ! [ ...root.querySelectorAll( '.refraction-widget-text-editor' ) ].find( ( e ) => e.checkVisibility( { visibilityProperty: true, opacityProperty: true } ) ),
	};
}, id );
const only = ( s, i ) => s.open.every( ( o, n ) => o === ( n === i ) ) && s.said.every( ( o, n ) => o === ( n === i ) ) && s.shown.every( ( o, n ) => o === ( n === i ) );
const say = ( s ) => JSON.stringify( s );
const wide = ( target ) => target.evaluate( () => {
	const width = Math.min( document.documentElement.clientWidth, window.screen.width );
	return [ document.documentElement.scrollWidth - width, [ ...document.querySelectorAll( '.rf-ap' ) ].filter( ( el ) => el.getBoundingClientRect().right > width + 1 ).length ];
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

	const from = logSize();
	const errors = [];
	const listen = ( p, where ) => p.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted)/.test( e.message ) && errors.push( `${ where }: ${ e.message }` ) );
	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const demo = page( 'Accordion panels', [
		...LOOKS.map( ( look ) => box( `bx${ look.slice( 0, 4 ) }`, { padding: { unit: 'px', top: '30', right: '20', bottom: '30', left: '20', isLinked: false } }, [ panels( look.slice( 0, 4 ), look, 'pictures' === look ? 4 : 3 ) ] ) ),
		box( 'bxmore', {}, [ panels( 'more', 'rows', 3, { several: 'yes', first_open: 0, faq_schema: 'yes' }, { element_css_id: '' } ) ] ),
		box( 'bxrow', { flex_direction: 'row', flex_wrap: 'nowrap' }, [ text( 'rowt', 'Beside it' ), panels( 'narr', 'quotes', 3, { stack_at: 'always', closing: 'yes' } ) ] ),
		box( 'bxauto', {}, [ panels( 'auto', 'chapters', 3, { autoplay: 'yes', interval: 1500, height: px( 400 ) } ) ] ),
		box( 'bxlink', {}, [ { ...panels( 'link', 'rows', 3 ), settings: { ...panels( 'link', 'rows', 3 ).settings, items: panels( 'link', 'rows', 3 ).settings.items.map( ( it, i ) => ( { ...it, element_css_id: `answer-${ i + 1 }` } ) ) } } ] ),
	] );

	const site = async () => {
		const p = await ( await browser.newContext( { viewport: { width: 1300, height: 900 } } ) ).newPage();
		listen( p, 'site' );
		await p.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 1500 );
		const el = ( id ) => p.locator( `[data-id="${ id }"]` );
		const panel = ( id, i ) => el( id ).locator( '.rf-ap__panel' ).nth( i );
		const button = ( id, i ) => el( id ).locator( '.rf-ap__btn' ).nth( i );

		for ( const look of LOOKS ) {
			const id = look.slice( 0, 4 );
			await el( id ).scrollIntoViewIfNeeded();
			const s = await state( p, id );
			check( 'site', `${ look }: the first panel is open, the others closed, and screen readers hear the same`, only( s, 0 ), say( s ) );
			check( 'site', `${ look }: ${ SIDE.includes( look ) ? 'side by side, the open one wider' : 'one below the other' }, its text whole`, s.side === SIDE.includes( look ) && ( s.side ? s.w[ 0 ] > s.w[ 1 ] * 1.5 : s.h[ 0 ] > s.h[ 1 ] ) && ! s.cut, say( s ) );
			await el( id ).screenshot( { path: join( SHOTS, `${ look }.png` ) } );
		}

		const strips = await p.evaluate( () => [ ...document.querySelectorAll( '[data-id="chap"] .rf-ap__panel:not(.is-open)' ) ].map( ( e ) => e.getBoundingClientRect().bottom - e.querySelector( '.rf-ap__strip' ).getBoundingClientRect().bottom ) );
		check( 'site', 'chapters: standing titles are at the foot', strips.every( ( n ) => n > 0 && n < 40 ), strips.join() );

		// Press.
		const before = await state( p, 'chap' );
		await el( 'chap' ).scrollIntoViewIfNeeded();
		await panel( 'chap', 1 ).click();
		await sleep( 180 );
		const mid = await state( p, 'chap' );
		await sleep( 1100 );
		const after = await state( p, 'chap' );
		check( 'press', 'a press anywhere on a closed panel opens it and closes the other', only( after, 1 ), say( after ) );
		check( 'press', 'it moves there instead of jumping', mid.w[ 1 ] > before.w[ 1 ] + 5 && mid.w[ 1 ] < after.w[ 1 ] - 5, `${ before.w } > ${ mid.w } > ${ after.w }` );
		check( 'press', 'the row keeps its height, so nothing below jumps', Math.abs( before.height - after.height ) <= 1 && Math.abs( before.height - mid.height ) <= 1, `${ before.height } ${ mid.height } ${ after.height }` );
		check( 'press', 'widgets in the panel\'s container show', after.inside );
		await button( 'chap', 1 ).click();
		await sleep( 900 );
		check( 'press', 'side by side the open one stays open when pressed again', only( await state( p, 'chap' ), 1 ) );

		await panel( 'quot', 2 ).scrollIntoViewIfNeeded();
		await panel( 'quot', 2 ).click();
		await sleep( 1100 );
		check( 'press', 'quotes: the last one opens, its text whole', only( await state( p, 'quot' ), 2 ) && ! ( await state( p, 'quot' ) ).cut );

		await button( 'rows', 0 ).scrollIntoViewIfNeeded();
		const tall = await state( p, 'rows' );
		await button( 'rows', 0 ).click();
		await sleep( 1000 );
		const shut = await state( p, 'rows' );
		check( 'rows', 'a press on the open row closes it', shut.open.every( ( o ) => ! o ) && shut.height < tall.height - 40, say( shut ) );
		await button( 'rows', 1 ).click();
		await sleep( 150 );
		const growing = await state( p, 'rows' );
		await sleep( 1000 );
		const opened = await state( p, 'rows' );
		check( 'rows', 'a row grows open, smoothly', only( opened, 1 ) && growing.h[ 1 ] > shut.h[ 1 ] && growing.h[ 1 ] < opened.h[ 1 ] - 3 && ! opened.cut, `${ shut.h } > ${ growing.h } > ${ opened.h }` );

		// More than one.
		await button( 'more', 0 ).click();
		await sleep( 800 );
		await button( 'more', 2 ).click();
		await sleep( 900 );
		const more = await state( p, 'more' );
		check( 'several', 'none open at first; then two stay open together', 'true,false,true' === more.open.join(), say( more.open ) );
		const faq = await el( 'more' ).locator( 'script[type="application/ld+json"]' ).textContent().catch( () => '' );
		check( 'faq', 'the questions and answers are there for search engines', /FAQPage/.test( faq ) && 3 === JSON.parse( faq || '{"mainEntity":[]}' ).mainEntity.length && faq.includes( 'Every panel keeps' ) && faq.includes( 'Inside more' ), faq.slice( -500 ) );
		const narrow = await state( p, 'narr' );
		check( 'narrow', 'next to another widget in a row it keeps its width, one below the other when asked', narrow.width > 300 && ! narrow.side, say( narrow ) );

		// Pointer.
		await el( 'pict' ).scrollIntoViewIfNeeded();
		await panel( 'pict', 2 ).hover();
		await sleep( 1100 );
		check( 'pointer', 'pictures open under the pointer', only( await state( p, 'pict' ), 2 ), say( await state( p, 'pict' ) ) );
		await p.mouse.move( 2, 2 );
		await sleep( 700 );
		check( 'pointer', 'and the last one stays open', only( await state( p, 'pict' ), 2 ) );
		await panel( 'chap', 2 ).scrollIntoViewIfNeeded();
		await panel( 'chap', 2 ).hover();
		await sleep( 900 );
		check( 'pointer', 'chapters wait for a press', only( await state( p, 'chap' ), 1 ) );
		await p.mouse.move( 2, 2 );

		// Keyboard.
		await button( 'feat', 0 ).focus();
		await p.keyboard.press( 'ArrowRight' );
		const focused = await p.evaluate( () => document.querySelector( ':focus' ).textContent.trim() );
		await p.keyboard.press( 'Enter' );
		await sleep( 1000 );
		check( 'keyboard', 'the arrows walk the panels and Enter opens', /Panel 2/.test( focused ) && only( await state( p, 'feat' ), 1 ), focused );
		const ring = await button( 'feat', 1 ).evaluate( ( e ) => [ getComputedStyle( e ), getComputedStyle( e, '::after' ) ].some( ( c ) => 'none' !== c.outlineStyle && parseFloat( c.outlineWidth ) >= 2 ) );
		check( 'keyboard', 'the focused panel shows a ring', ring );
		check( 'site', 'nothing is wider than the screen', ( await wide( p ) ).every( ( n ) => n <= 0 ), say( await wide( p ) ) );

		// By itself.
		await el( 'auto' ).scrollIntoViewIfNeeded();
		const seen = new Set();
		for ( let i = 0; i < 28; i++ ) {
			seen.add( ( await state( p, 'auto' ) ).open.indexOf( true ) );
			await sleep( 180 );
		}
		await button( 'auto', 0 ).click();
		await p.mouse.move( 2, 2 );
		await p.evaluate( () => document.querySelector( ':focus' )?.blur() );
		await sleep( 3600 );
		check( 'autoplay', 'it opens the next one by itself, until somebody picks one', seen.size >= 3 && only( await state( p, 'auto' ), 0 ), [ ...seen ].join() );
		await p.close();
	};

	const quiet = async () => {
		const p = await ( await browser.newContext( { viewport: { width: 1300, height: 900 }, reducedMotion: 'reduce' } ) ).newPage();
		listen( p, 'less motion' );
		await p.goto( `${ demo.url }#answer-3`, { waitUntil: 'load' } );
		await sleep( 1500 );
		check( 'link', 'a link to a panel opens it', only( await state( p, 'link' ), 2 ), say( await state( p, 'link' ) ) );
		await p.evaluate( () => {
			window.location.hash = '#answer-2';
		} );
		await sleep( 500 );
		check( 'link', 'and so does a link pressed on the page', only( await state( p, 'link' ), 1 ) );
		await p.locator( '[data-id="chap"] .rf-ap__panel' ).nth( 1 ).click();
		await sleep( 60 );
		const s = await state( p, 'chap' );
		await sleep( 500 );
		check( 'less motion', 'a panel is simply open, and nothing plays by itself', only( s, 1 ) && s.w.join() === ( await state( p, 'chap' ) ).w.join() && only( await state( p, 'auto' ), 0 ), say( s ) );
		await p.close();
	};

	const phone = async () => {
		const p = await ( await browser.newContext( { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } ) ).newPage();
		listen( p, 'phone' );
		await p.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 1500 );
		for ( const look of LOOKS ) {
			const id = look.slice( 0, 4 );
			const second = p.locator( `[data-id="${ id }"] .rf-ap__btn` ).nth( 1 );
			await p.evaluate( ( key ) => document.querySelector( `[data-id="${ key }"]` ).scrollIntoView(), id );
			await sleep( 250 );
			const s = await state( p, id );
			await p.locator( `[data-id="${ id }"]` ).screenshot( { path: join( SHOTS, `phone-${ look }.png` ) } );
			await second.tap();
			await sleep( 1100 );
			const t = await state( p, id );
			check( 'phone', `${ look }: one below the other, a tap opens the next, its text whole`, ! s.side && only( s, 0 ) && only( t, 1 ) && ! s.cut && ! t.cut && t.h[ 1 ] > s.h[ 1 ] + 40, `${ say( s ) } ${ say( t ) }` );
			const small = await p.locator( `[data-id="${ id }"] .rf-ap__panel:not(.is-open)` ).first().evaluate( ( e ) => e.getBoundingClientRect().height );
			await second.tap();
			await sleep( 900 );
			check( 'phone', `${ look }: another tap closes it, and a closed one is big enough to tap`, ( await state( p, id ) ).open.every( ( o ) => ! o ) && small >= 44, `${ small }` );
		}
		const full = await p.evaluate( () => [ ...document.querySelectorAll( '[data-id="pict"] .rf-ap__panel' ) ].every( ( e ) => Math.abs( e.getBoundingClientRect().width - e.querySelector( '.rf-ap__media' ).getBoundingClientRect().width ) < 1 ) );
		check( 'phone', 'a picture that fills its panel reaches the sides', full );
		check( 'phone', 'nothing is wider than the screen', ( await wide( p ) ).every( ( n ) => n <= 0 ), say( await wide( p ) ) );
		await p.close();
	};

	const editor = async () => {
		const ed = await ( await browser.newContext( { viewport: { width: 1600, height: 1000 } } ) ).newPage();
		listen( ed, 'editor' );
		await ed.goto( `${ BASE }/wp-login.php` );
		await ed.fill( '#user_login', 'admin' );
		await ed.fill( '#user_pass', 'admin' );
		await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 60000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ demo.id }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents?.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
		await sleep( 3500 );
		const frame = ed.frame( { url: /refraction-preview/ } );
		const set = async ( id, settings ) => {
			await ed.evaluate( ( [ key, values ] ) => {
				$e.run( 'document/elements/settings', { container: refraction.getContainer( key ), settings: values } );
			}, [ id, settings ] );
			await sleep( 1300 );
		};
		const first = await Promise.all( LOOKS.map( ( look ) => state( frame, look.slice( 0, 4 ) ) ) );
		check( 'edit mode', 'the saved page shows every design with its first panel open and its containers in place', first.every( ( s, i ) => only( s, 0 ) && s.slots.every( ( c, n ) => c === `${ LOOKS[ i ].slice( 0, 4 ) }c${ n }` ) ), say( first ) );

		await ed.evaluate( () => {
			$e.run( 'document/elements/select', { container: refraction.getContainer( 'chap' ) } );
		} );
		await sleep( 900 );
		await ed.locator( '.refraction-control-items .refraction-repeater-row-item-title' ).nth( 1 ).click();
		await sleep( 1300 );
		check( 'edit mode', 'the panel picked in the settings opens', only( await state( frame, 'chap' ), 1 ), say( await state( frame, 'chap' ) ) );
		await ed.screenshot( { path: join( SHOTS, 'editor.png' ) } );

		await set( 'chap', { look: 'rows' } );
		const rows = await state( frame, 'chap' );
		check( 'edit mode', 'another design shows at once, the containers still in place', ! rows.side && 'chapc0,chapc1,chapc2' === rows.slots.join() && only( rows, 1 ), say( rows ) );
		await set( 'chap', { look: 'quotes', height: px( 560 ), gap: px( 30 ), item_color: '#112233', first_open: 3 } );
		const quotes = await state( frame, 'chap' );
		const color = await frame.evaluate( () => getComputedStyle( document.querySelector( '[data-id="chap"] .rf-ap__panel:not(.is-open) .rf-ap__title' ) ).color );
		check( 'edit mode', 'height, space, color and the first open panel show at once', quotes.side && 560 <= quotes.height && 30 === quotes.x[ 1 ] - quotes.x[ 0 ] - quotes.w[ 0 ] && 'rgb(17, 34, 51)' === color && only( quotes, 2 ), `${ color } ${ say( quotes ) }` );
		await set( 'chap', { closed_title: 'vertical', picture_place: 'cover', numbers: '01', mark: 'plus' } );
		const parts = await frame.evaluate( () => [ '.rf-ap__strip', '.rf-ap__num', '.rf-ap__mark' ].map( ( q ) => [ ...document.querySelectorAll( `[data-id="chap"] ${ q }` ) ].filter( ( e ) => e.checkVisibility( { opacityProperty: true } ) ).length ) );
		check( 'edit mode', 'standing titles, numbers and the plus show at once', parts.every( ( n ) => n >= 2 ), parts.join() );

		await ed.evaluate( () => {
			$e.run( 'document/repeater/insert', { container: refraction.getContainer( 'rows' ), name: 'items', model: { item_title: 'A new one' } } );
		} );
		await sleep( 1800 );
		const added = await state( frame, 'rows' );
		check( 'edit mode', 'a new panel comes with its own container, in its own place', 4 === added.slots.length && added.slots.every( ( c ) => c && ! c.includes( ',' ) ), say( added.slots ) );
		await ed.evaluate( () => {
			$e.run( 'document/repeater/move', { container: refraction.getContainer( 'rows' ), name: 'items', sourceIndex: 0, targetIndex: 2 } );
		} );
		await sleep( 1600 );
		const moved = await frame.evaluate( () => [ ...document.querySelectorAll( '[data-id="rows"] .rf-ap__panel' ) ].map( ( p ) => `${ p.querySelector( '.rf-ap__title' ).textContent.trim() }:${ p.querySelector( '.rf-ap__slot > .e-con' )?.dataset.id }` ) );
		check( 'edit mode', 'a moved panel takes its container with it', 'Panel 2:rowsc1' === moved[ 0 ] && 'Panel 1:rowsc0' === moved[ 2 ], moved.join( ' ' ) );

		const created = await ed.evaluate( () => $e.run( 'document/elements/create', { container: refraction.getContainer( 'bxpict' ), model: { elType: 'widget', widgetType: 'refraction-accordion-panels' } } ).id );
		await sleep( 2200 );
		const fresh = await state( frame, created );
		await frame.locator( `[data-id="${ created }"]` ).screenshot( { path: join( SHOTS, 'editor-new.png' ) } );
		const child = await ed.evaluate( ( id ) => refraction.getContainer( id ).children[ 0 ].id, created );
		await ed.evaluate( ( id ) => {
			$e.run( 'document/elements/create', { container: refraction.getContainer( id ), model: { elType: 'widget', widgetType: 'button', settings: { text: 'Dropped in' } } } );
		}, child );
		await sleep( 1500 );
		const dropped = await frame.locator( `[data-id="${ created }"] .refraction-button` ).isVisible();
		check( 'edit mode', 'a new one starts with four panels and takes a widget', only( fresh, 0 ) && 4 === fresh.slots.filter( Boolean ).length && dropped, say( fresh ) );
		await ed.close();
	};

	try {
		await Promise.all( [ site(), quiet().then( phone ) ] );
		await editor();
		check( 'errors', 'no script errors, nothing in the PHP log', ! errors.length && ! /(Fatal|Warning|Notice|Deprecated)[^\n]*refraction/i.test( logTail( from ) ), `${ errors.join( ' || ' ) } ${ logTail( from ).slice( 0, 300 ) }` );
	} finally {
		await browser.close();
		server?.kill();
	}
	console.log( failures ? `\n${ failures } check(s) failed` : '\nall checks passed' );
	process.exitCode = failures ? 1 : 0;
}

main().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );

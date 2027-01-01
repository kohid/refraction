#!/usr/bin/env node
/**
 * Text Effects (0.224.0, SQLite test site, Chromium): all 36 effects on one page.
 * - On the site (1280 px and a 390 px phone): each moves by itself or with the scroll, nothing is wider than the screen,
 *   the whole heading is there for screen readers, and with reduced motion the words stand still, readable.
 * - The pointer, a press, the copy button, Once and When pointed at.
 * - Edit Mode: the saved page plays, and effect, words, colors and speed show as soon as they are changed.
 *
 * Usage: node scripts/check-text-effects.mjs [--site /tmp/rf-tfx-site] [--port 8957] [--shots DIR]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-tfx-site' );
const PORT = arg( 'port', '8957' );
const SHOTS = arg( 'shots', '/tmp/text-effects-shots' );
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
const EFFECTS = [ ...readFileSync( new URL( '../modules/text-effects/classes/effects.php', import.meta.url ), 'utf8' ).matchAll( /^\t{5}'([a-z-]+)' => esc_html__/gm ) ].map( ( m ) => m[ 1 ] );
// A word that suits each effect; the others say "design".
const TEXT = { autocorrect: 'receive', 'word-wheel': 'faster', 'tab-slide': 'Day', focus: 'sharp eye', reflow: 'any width fits', edits: 'simple', 'to-tag': 'design', copied: 'SAVE20', find: 'searching', 'hover-fill': 'Read more', expand: 'design', 'scroll-fill': 'keep on reading' };
const WORDS = { 'word-wheel': 'calmer\nclearer', 'tab-slide': 'Week\nYear', edits: 'clear' };
const id = ( name ) => `t${ name.replace( /-/g, '' ) }`.slice( 0, 12 );
const widget = ( name, settings = {} ) => ( { id: id( name ), elType: 'widget', widgetType: 'refraction-text-effects', settings: { effect: name, hd_title: '', text: TEXT[ name ] || 'design', words: WORDS[ name ] || '', accent: '#E8552D', pause: 0.3, hd_title_color: '#1D2433', hd_align: 'center', hd_typography_typography: 'custom', hd_typography_font_size: px( 40 ), hd_typography_font_weight: '700', hd_typography_line_height: px( 1.15, 'em' ), ...settings }, elements: [] } );

/** What moves, as one string per widget. */
const states = ( target ) => target.evaluate( () => Object.fromEntries( [ ...document.querySelectorAll( '.refraction-widget-refraction-text-effects' ) ].map( ( w ) => {
	const stage = w.querySelector( '.rf-tfx__stage' );
	return [ w.dataset.id, stage ? [ stage, ...stage.querySelectorAll( '*' ) ].map( ( el ) => el.getAttribute( 'style' ) || '' ).join( ';' ) + stage.textContent : 'none' ];
} ) ) );

/** The states seen over some time, and how far anything reached past the screen. */
async function watch( target, ms, step = 120 ) {
	const seen = {};
	let over = null;
	const end = Date.now() + ms;
	while ( Date.now() < end ) {
		for ( const [ key, value ] of Object.entries( await states( target ) ) ) {
			( seen[ key ] ||= new Set() ).add( value );
		}
		const wide = await target.evaluate( () => {
			const width = document.documentElement.clientWidth,
				by = document.documentElement.scrollWidth - width;
			return by > 0 ? [ by, [ ...document.querySelectorAll( '.rf-tfx *' ) ].filter( ( el ) => el.getBoundingClientRect().right > width + 1 ).map( ( el ) => `${ el.closest( '[data-id]' ).dataset.id } ${ el.className.baseVal ?? el.className }` ).slice( 0, 3 ) ] : null;
		} );
		over = over || wide;
		await sleep( step );
	}
	return { seen, over };
}
const still = ( seen, least, list = EFFECTS ) => list.filter( ( e ) => ( seen[ id( e ) ]?.size || 0 ) < least );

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
	const made = [];
	const open = async ( url, options ) => {
		const context = await browser.newContext( options );
		await context.grantPermissions( [ 'clipboard-read', 'clipboard-write' ], { origin: BASE } );
		const p = await context.newPage();
		p.on( 'pageerror', ( e ) => errors.push( e.stack || e.message ) );
		await p.goto( url, { waitUntil: 'load' } );
		await p.waitForTimeout( 900 );
		return p;
	};

	try {
		const grid = page( 'Text effects grid', [ box( 'grid', { container_type: 'grid', grid_columns_grid: px( 4, 'fr' ), grid_columns_grid_tablet: px( 2, 'fr' ), grid_columns_grid_mobile: px( 1, 'fr' ), grid_rows_grid: px( 9, 'fr' ), grid_align_items: 'center', padding: { unit: 'px', top: '20', right: '20', bottom: '20', left: '20' } },
			EFFECTS.map( ( e ) => box( `c${ id( e ) }`.slice( 0, 12 ), { min_height: px( 150 ), flex_justify_content: 'center', border_border: 'solid', border_width: { unit: 'px', top: '1', right: '1', bottom: '1', left: '1' }, border_color: '#E3E5EA' }, [ widget( e ) ], true ) ) ), box( 'tail', { min_height: px( 420 ) }, [] ) ] );
		const one = page( 'Text effects one', [ box( 'one', { min_height: px( 700 ), flex_justify_content: 'center' }, [
			{ ...widget( 'circle-it', { hd_title: 'Say it in a way people', text: 'remember', text_after: '.', hd_header_size: 'h1' } ), id: 'sentence' },
			{ ...widget( 'dock', { auto_pointer: '' } ), id: 'quiet' },
			{ ...widget( 'underline', { play: 'view' } ), id: 'once' },
			{ ...widget( 'lean', { play: 'hover' } ), id: 'hover' },
			{ ...widget( 'copied', { copy_text: 'PROMO-2027' } ), id: 'copy' },
			{ ...widget( 'copied', { hd_link: { url: 'https://example.com' } } ), id: 'copylink' },
			{ ...widget( 'unmask', { text: 'مرحبا بكم' } ), id: 'arabic' },
			{ ...widget( 'underline', { hd_title: 'Book the boat,', text: 'skip the very long queue at the old harbour gate this summer and go straight to the island', text_after: ', eat by the sea.' } ), id: 'wrapped' },
			{ ...widget( 'magnetic', { text: '<b>5 < 6</b> & more' } ), id: 'signs' },
		] ) ] );
		made.push( grid.id, one.id );

		// ------------------------------------------------------------ the site, side by side
		const [ d, ph, calm, p ] = await Promise.all( [
			open( grid.url, { viewport: { width: 1280, height: 2100 } } ),
			open( grid.url, { viewport: { width: 390, height: 7000 }, hasTouch: true, isMobile: true } ),
			open( grid.url, { viewport: { width: 1280, height: 2100 }, reducedMotion: 'reduce' } ),
			open( one.url, { viewport: { width: 1280, height: 1000 } } ),
		] );
		// Copied waits for a press; Scroll fill for the scroll.
		const moving = EFFECTS.filter( ( e ) => ! [ 'copied', 'scroll-fill' ].includes( e ) );
		const wide = await watch( d, 6500 );
		const shown = await d.evaluate( () => [ ...document.querySelectorAll( '.refraction-widget-refraction-text-effects' ) ].length );
		check( 'site', `36 effects on the page (${ shown })`, 36 === shown );
		check( 'site', 'each one moves by itself', 0 === still( wide.seen, 4, moving ).length, still( wide.seen, 4, moving ).join( ', ' ) );
		check( 'site', 'the copy button waits for a press', 1 === wide.seen[ id( 'copied' ) ]?.size, wide.seen[ id( 'copied' ) ]?.size );
		check( 'site', 'nothing wider than the screen while they play', ! wide.over, wide.over );
		await d.screenshot( { path: join( SHOTS, 'desktop.png' ), fullPage: true } );

		const pill = await ph.evaluate( () => {
			const mid = ( el ) => {
				const q = el.getBoundingClientRect(); return q.top + ( q.height / 2 );
			};
			const t = document.querySelector( '.rf-tfx--tab-slide' );
			return Math.abs( mid( t.querySelector( '.rf-tfx__text .rf-tfx__tab' ) ) - mid( t.querySelector( '.rf-tfx__over .rf-tfx__tab' ) ) );
		} );
		check( 'site', 'Tab slide: both layers of the words lie on each other', pill < 1, pill );
		const read = await d.evaluate( () => [ ...document.querySelectorAll( '.refraction-widget-refraction-text-effects' ) ].map( ( w ) => [ w.querySelector( '.rf-tfx__sr' )?.textContent, w.querySelector( '.rf-tfx__stage' )?.getAttribute( 'aria-hidden' ) ] ) );
		check( 'site', 'screen readers get the words once, not the moving copies', 36 === read.length && read.every( ( [ t, h ] ) => t && 'true' === h ), JSON.stringify( read ).slice( 0, 300 ) );
		const source = await ( await fetch( grid.url ) ).text();
		check( 'site', 'without scripts the words are in the page', EFFECTS.every( ( e ) => new RegExp( `rf-tfx--${ e }"[^>]*>${ TEXT[ e ] || 'design' }<` ).test( source ) ) );

		const small = await watch( ph, 4500 );
		check( 'phone', 'each one moves by itself, without a pointer', 0 === still( small.seen, 4, moving ).length, still( small.seen, 4, moving ).join( ', ' ) );
		check( 'phone', 'nothing wider than the screen while they play', ! small.over, small.over );
		await ph.screenshot( { path: join( SHOTS, 'phone.png' ), fullPage: true } );

		const quiet = await watch( calm, 1500, 300 );
		check( 'reduced motion', 'nothing moves', 0 === EFFECTS.filter( ( e ) => 1 !== quiet.seen[ id( e ) ]?.size ).length, EFFECTS.filter( ( e ) => 1 !== quiet.seen[ id( e ) ]?.size ).join( ', ' ) );
		const faint = await calm.evaluate( () => [ ...document.querySelectorAll( '.rf-tfx__stage' ) ].filter( ( s ) => [ ...s.querySelectorAll( '.rf-tfx__text > .rf-tfx__w > .rf-tfx__l' ) ].some( ( l ) => Number( getComputedStyle( l ).opacity ) < 0.24 ) ).map( ( s ) => s.parentNode.className ) );
		check( 'reduced motion', 'all letters can be read', 0 === faint.length, faint.join( ', ' ) );
		await calm.screenshot( { path: join( SHOTS, 'still.png' ), fullPage: true } );

		// ------------------------------------------------------------ one by one
		const at = ( wid, sel = '.rf-tfx__stage' ) => p.evaluate( ( [ i, q ] ) => {
			const r = document.querySelector( `[data-id="${ i }"] ${ q }` ).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height };
		}, [ wid, sel ] );
		const heading = await p.evaluate( () => {
			const h = document.querySelector( '[data-id="sentence"] h1' ); return h && [ h.childNodes[ 0 ].textContent, h.querySelector( '.rf-tfx__sr' )?.textContent, h.lastChild.textContent ].join( '' );
		} );
		check( 'site', 'the heading reads as one sentence', 'Say it in a way people remember.' === heading, heading );
		const safe = await p.evaluate( () => [ document.querySelectorAll( '[data-id="signs"] b' ).length, document.querySelector( '[data-id="signs"] .rf-tfx__sr' )?.textContent ] );
		check( 'site', 'signs like < and & are text', 0 === safe[ 0 ] && /5 < 6 & more|& more/.test( safe[ 1 ] || '' ), safe );
		const arabic = await p.evaluate( () => [ ...document.querySelectorAll( '[data-id="arabic"] .rf-tfx__l' ) ].map( ( l ) => l.getBoundingClientRect().left ) );
		check( 'site', 'Arabic words stay whole and stand from right to left', 2 === arabic.length && arabic[ 0 ] > arabic[ 1 ], arabic );
		const comma = await p.evaluate( () => {
			const h = document.querySelector( '[data-id="wrapped"] .refraction-heading-title' ); return [ h.querySelectorAll( '.rf-tfx__line' ).length, h.lastChild.textContent, h.querySelector( '.rf-tfx__sr' ).textContent.slice( -7 ), h.textContent.split( ', eat' ).length ];
		} );
		check( 'site', 'words that wrap: a line under each, and the comma stays with them', 1 < comma[ 0 ] && ' eat by the sea.' === comma[ 1 ] && 'island,' === comma[ 2 ], comma );

		const calmDock = ( await states( p ) ).quiet;
		await sleep( 500 );
		check( 'pointer', 'Moves By Itself off: still without a pointer', calmDock === ( await states( p ) ).quiet );
		const q = await at( 'quiet' );
		await p.mouse.move( q.x + ( q.w / 2 ), q.y + ( q.h / 2 ), { steps: 4 } );
		await sleep( 700 );
		const grown = await p.evaluate( () => [ ...document.querySelectorAll( '[data-id="quiet"] .rf-tfx__l' ) ].map( ( l ) => l.getBoundingClientRect().height / l.offsetHeight ) );
		check( 'pointer', 'Dock: the letters under the pointer grow, the far ones less', Math.max( ...grown.slice( 2, 4 ) ) > 1.3 && grown[ 0 ] < Math.max( ...grown.slice( 2, 4 ) ), grown.map( ( g ) => g.toFixed( 2 ) ) );
		await p.screenshot( { path: join( SHOTS, 'pointer.png' ) } );
		await p.mouse.move( 5, 5 );
		await sleep( 1400 );
		check( 'pointer', 'and go back when it leaves', ( await p.evaluate( () => [ ...document.querySelectorAll( '[data-id="quiet"] .rf-tfx__l' ) ].every( ( l ) => Math.abs( ( l.getBoundingClientRect().height / l.offsetHeight ) - 1 ) < 0.03 ) ) ) );

		const end = ( await states( p ) ).once;
		await sleep( 900 );
		check( 'playing', 'Once: drawn, then stays', end === ( await states( p ) ).once && /inset\(-50% 0%/.test( end ), end.slice( 0, 200 ) );
		const before = ( await states( p ) ).hover;
		await sleep( 400 );
		const waited = before === ( await states( p ) ).hover;
		const hv = await at( 'hover' );
		await p.mouse.move( hv.x + 10, hv.y + 10 );
		await sleep( 500 );
		check( 'playing', 'When pointed at: waits, then plays', waited && before !== ( await states( p ) ).hover );

		const button = p.locator( '[data-id="copy"] button.rf-tfx' );
		check( 'copy', 'a real button with its words as its name', 1 === await button.count() && 'SAVE20' === await p.evaluate( () => document.querySelector( '[data-id="copy"] button .rf-tfx__sr' ).textContent ) );
		await button.focus();
		await p.keyboard.press( 'Enter' );
		await sleep( 500 );
		check( 'copy', 'a press (keyboard too) copies the text set', 'PROMO-2027' === await p.evaluate( () => navigator.clipboard.readText() ) );
		check( 'copy', 'and says so, also to screen readers', 'Copied' === await p.evaluate( () => document.querySelector( '[data-id="copy"] [role="status"]' )?.textContent ) );
		await p.screenshot( { path: join( SHOTS, 'copied.png' ) } );
		check( 'copy', 'never a button inside a link', 0 === await p.locator( '[data-id="copylink"] a button' ).count() );

		// A closed tab: hidden while the page loads, shown later.
		await d.context().addInitScript( () => document.addEventListener( 'DOMContentLoaded', () => {
			const hidden = document.querySelector( '[data-id="grid"]' );
			hidden.style.display = 'none';
			window.setTimeout( () => hidden.style.removeProperty( 'display' ), 1800 );
		} ) );
		await d.reload( { waitUntil: 'load' } );
		await d.waitForTimeout( 2200 );
		const late = await watch( d, 4200 );
		check( 'site', 'hidden at first (a closed tab): all play once shown', 0 === still( late.seen, 4, moving ).length, still( late.seen, 4, moving ).join( ', ' ) );

		// Scroll fill: a page long enough to scroll.
		await ph.setViewportSize( { width: 390, height: 700 } );
		await ph.waitForTimeout( 300 );
		const fill = () => ph.evaluate( () => {
			const l = [ ...document.querySelectorAll( '.rf-tfx--scroll-fill .rf-tfx__text .rf-tfx__l' ) ]; return l.reduce( ( sum, x ) => sum + Number( getComputedStyle( x ).opacity ), 0 ) / l.length;
		} );
		const to = ( share ) => ph.evaluate( ( n ) => window.scrollTo( 0, document.querySelector( '.rf-tfx--scroll-fill' ).getBoundingClientRect().top + window.scrollY - ( window.innerHeight * n ) ), share );
		const fills = [];
		for ( const share of [ 0.95, 0.68, 0 ] ) {
			await to( share );
			await ph.waitForTimeout( 350 );
			fills.push( await fill() );
		}
		check( 'scroll', 'Scroll fill: dim, half, full (also at the end of the page)', fills[ 0 ] < 0.35 && fills[ 1 ] > fills[ 0 ] + 0.1 && fills[ 2 ] > 0.95, fills.map( ( f ) => f.toFixed( 2 ) ) );
		await Promise.all( [ d, ph, calm ].map( ( x ) => x.context().close() ) );

		// ------------------------------------------------------------ Edit Mode
		const a = await p.context().newPage();
		await a.setViewportSize( { width: 1500, height: 1000 } );
		a.on( 'pageerror', ( e ) => errors.push( e.stack || e.message ) );
		await a.goto( `${ BASE }/wp-login.php` );
		await a.fill( '#user_login', 'admin' );
		await a.fill( '#user_pass', 'admin' );
		await Promise.all( [ a.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), a.click( '#wp-submit' ) ] );
		await a.goto( `${ BASE }/wp-admin/post.php?post=${ one.id }&action=refraction`, { timeout: 120000 } );
		await a.waitForFunction( () => window.refraction && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '.refraction-panel-category' ), null, { timeout: 120000 } );
		await a.waitForTimeout( 2500 );
		const frame = a.frames().find( ( f ) => f !== a.mainFrame() && f.url().includes( 'refraction-preview' ) ) || a.frames()[ 1 ];
		await frame.evaluate( () => document.querySelector( '[data-id="sentence"]' ).scrollIntoView() );
		const e1 = await watch( frame, 2500 );
		check( 'edit mode', 'the saved page plays', e1.seen.sentence?.size > 4, e1.seen.sentence?.size );
		await a.evaluate( () => $e.run( 'panel/editor/open', { model: refraction.getContainer( 'sentence' ).model, view: refraction.getContainer( 'sentence' ).view } ) );
		await a.waitForTimeout( 900 );
		await a.screenshot( { path: join( SHOTS, 'editor.png' ) } );

		const groups = await a.evaluate( () => [ ...document.querySelectorAll( '.refraction-control-effect optgroup' ) ].map( ( g ) => `${ g.label } ${ g.children.length }` ) );
		check( 'panel', 'the effects are listed in groups', 5 === groups.length, groups );
		const set = ( settings ) => a.evaluate( ( s ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'sentence' ), settings: s, options: { external: true } } ), settings );
		const bad = [];
		for ( const e of EFFECTS ) {
			await set( { effect: e, text: TEXT[ e ] || 'design', words: WORDS[ e ] || 'calmer' } );
			let fine = false;
			for ( let i = 0; i < 25 && ! fine; i++ ) {
				await a.waitForTimeout( 120 );
				fine = await frame.evaluate( ( name ) => !! document.querySelector( `[data-id="sentence"] .rf-tfx--${ name } .rf-tfx__stage` ), e );
			}
			const s = await states( frame );
			let moved = 'scroll-fill' === e;
			for ( let i = 0; i < 12 && ! moved; i++ ) {
				await a.waitForTimeout( 150 );
				moved = s.sentence !== ( await states( frame ) ).sentence;
			}
			if ( ! fine || ! moved ) {
				bad.push( e );
			}
		}
		check( 'edit mode', 'each effect shows and plays as soon as it is chosen', 0 === bad.length, bad.join( ', ' ) );

		await set( { effect: 'hover-fill', text: 'Read more', accent: '#FFE14D' } );
		await a.waitForTimeout( 1500 );
		const ink = () => frame.evaluate( () => getComputedStyle( document.querySelector( '[data-id="sentence"] .rf-tfx__fill .rf-tfx__l' ) ).color );
		const onYellow = await ink();
		await set( { accent: '#1F3A8A' } );
		await a.waitForTimeout( 500 );
		const onBlue = await ink();
		check( 'edit mode', 'text on the effect color turns black or white by itself', 'rgb(17, 17, 17)' === onYellow && 'rgb(255, 255, 255)' === onBlue, [ onYellow, onBlue ] );
		await set( { on_accent: '#FF0000', line_width: px( 6 ), live_color: '#00AA00' } );
		await a.waitForTimeout( 900 );
		const styled = await frame.evaluate( () => [ getComputedStyle( document.querySelector( '[data-id="sentence"] .rf-tfx__fill .rf-tfx__l' ) ).color, getComputedStyle( document.querySelector( '[data-id="sentence"] .rf-tfx__stage' ) ).boxShadow, getComputedStyle( document.querySelector( '[data-id="sentence"] .rf-tfx' ) ).color ] );
		check( 'edit mode', 'text on the color, line and text color show at once', 'rgb(255, 0, 0)' === styled[ 0 ] && /6px/.test( styled[ 1 ] ) && 'rgb(0, 170, 0)' === styled[ 2 ], styled );
		await set( { text_after: 'today' } );
		await a.waitForTimeout( 1500 );
		check( 'edit mode', 'Text After joins with a space', / today$/.test( await frame.evaluate( () => document.querySelector( '[data-id="sentence"] h1' ).textContent ) ) );

		check( 'errors', 'no script errors', 0 === errors.length, errors.join( ' | ' ) );
		const php = logTail( logStart ).split( '\n' ).filter( ( l ) => /PHP (Fatal|Warning|Parse|Deprecated)/.test( l ) );
		check( 'errors', 'no PHP warnings or errors', 0 === php.length, php.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
		made.forEach( ( x ) => wp( [ 'post', 'delete', String( x ), '--force' ], { allowFail: true } ) );
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e ); process.exit( 1 );
} );

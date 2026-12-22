#!/usr/bin/env node
/**
 * Animated Button (0.162.0), SQLite test site, Chromium.
 * - site, desktop: all 22 designs draw, each with its text; pointing at each one changes its look (its hover look);
 *   Paper plane: a click sends the plane and shows the text after a click, then the text comes back; Icon cycle: a
 *   click shows the check; a link is a link, no link is a button; colors from the Style tab reach the design;
 *   reduced motion stops what turns and runs;
 * - phone (390, touch): nothing wider than the screen, every button inside it, a tap plays the hover look;
 * - Edit Mode: the panel (22 designs, the icon and "text after a click" only where they apply), a design chosen in
 *   the panel shows at once, a color shows at once, "Show the hover look" shows it.
 * - 0.163.0, each design's own settings and the settings for all: on the site, the fill's colors and side, the
 *   border (normal and hover), the button color on hover, the icon (size, color, position, motion), the easing, the
 *   button's hover move and attention, and a setting of each kind from the designs' own (marks, stars, a band that
 *   runs all the time, an edge); in the panel, the chosen design's own section only, the border left out where the
 *   design draws its edge; in Edit Mode a design's setting and the hover border show at once.
 * - 0.164.0: every one of the 22 designs draws a chosen icon; the gradient border (a real element, a masked ring,
 *   colors, turning, hover colors) on any design; Growing pill's button color on hover and its pill color on hover;
 *   the panel offers the icon and the gradient border for a design without an icon of its own.
 *
 * Usage: node scripts/check-animated-button.mjs [--site /tmp/dt-site] [--port 8791] [--shots /tmp/animated-button-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/dt-site' );
const PORT = arg( 'port', '8791' );
const SHOTS = arg( 'shots', '/tmp/animated-button-shots' );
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

function page( title, elements, type = 'page', template = 'wp-page' ) {
	const id = wp( [ 'post', 'create', `--post_type=${ type }`, '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', template ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	if ( 'page' === type ) {
		wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
	}
	return { id, url: `${ BASE }/?page_id=${ id }` };
}

const DESIGNS = [ 'soft-fill', 'angled', 'icon-cycle', 'bloom', 'invert-sweep', 'nebula', 'arrow-reveal', 'slide-fill', 'pill-grow', 'glow-orb', 'gradient-border', 'circle-arrow', 'rainbow', 'gradient-glow', 'plane', 'shine', 'gradient-ring', 'stack-shadow', 'space', 'gold', 'outline-wipe', 'underline-wipe' ];
const widget = ( id, settings ) => ( { id, elType: 'widget', widgetType: 'refraction-animated-button', settings, elements: [] } );

// Everything that can make a hover look, for the button and every part and pseudo element, one line each.
const lookOf = ( el ) => {
	const out = [];
	for ( const part of [ el, ...el.querySelectorAll( '*' ) ] ) {
		for ( const pseudo of [ null, '::before', '::after' ] ) {
			const cs = getComputedStyle( part, pseudo );
			out.push( [ cs.clipPath, cs.transform, cs.translate, cs.width, cs.opacity, cs.backgroundImage, cs.backgroundColor, cs.backgroundPosition, cs.color, cs.boxShadow, cs.animationName, cs.animationPlayState, cs.borderTopColor, cs.paddingRight, cs.right, cs.left, cs.filter, cs.visibility, cs.inset ].join( '|' ) );
		}
	}
	return out;
};

async function main() {
	if ( ! existsSync( join( WPDIR, 'wp-config.php' ) ) ) {
		throw new Error( `no WordPress at ${ WPDIR }` );
	}
	mkdirSync( SHOTS, { recursive: true } );
	let server;
	if ( ! ( await up() ) ) {
		server = spawn( 'php', [ '-S', `127.0.0.1:${ PORT }`, '-t', WPDIR ], { stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } } );
		for ( let i = 0; i < 50 && ! ( await up() ); i++ ) {
			await sleep( 200 );
		}
	}

	const buttons = DESIGNS.map( ( design, i ) => widget( `ab${ String( i + 1 ).padStart( 5, '0' ) }`, Object.assign( { design, text: 'Get started' }, 'plane' === design ? { text: 'Send message', text_done: 'Sent', back_after: 2 } : {} ) ) );
	buttons.push( widget( 'abl0001', { design: 'shine', text: 'Read the guide', link: { url: '#guide' } } ) );
	buttons.push( widget( 'abc0001', { design: 'soft-fill', text: 'Red fill', c1: '#ff0000', c2: '#ff0000' } ) );
	// 0.163.0: each design's own settings, and the settings for all designs.
	buttons.push( widget( 'abs0001', { design: 'soft-fill', text: 'From the bottom', soft_fill_c1: '#0000ff', soft_fill_c2: '#0000ff', soft_fill_from: 'bottom', soft_fill_raised: 'flat', easing: 'back', hover_move: 'lift' } ) );
	buttons.push( widget( 'abs0002', { design: 'angled', text: 'Dashed', border_type: 'dashed', border_width: { unit: 'px', top: '3', right: '3', bottom: '3', left: '3', isLinked: true }, border_color: '#0000ff', border_color_hover: '#00ff00', bg_hover: '#123456' } ) );
	buttons.push( widget( 'abs0003', { design: 'shine', text: 'Icon first', icon_size: { unit: 'em', size: 2 }, icon_color: '#ff0000', icon_position: 'before', icon_motion: 'up', icon_distance: { unit: 'em', size: 0.5 }, attention: 'pulse', attention_every: 2, shine_always: 'always' } ) );
	buttons.push( widget( 'abs0004', { design: 'nebula', text: 'No stars', nebula_stars: 'hide', nebula_edge: { unit: 'px', size: 5 } } ) );
	buttons.push( widget( 'abs0005', { design: 'arrow-reveal', text: 'Arrow', arrow_reveal_mark: 'arrow', arrow_reveal_mark_color: '#ff0000' } ) );
	buttons.push( widget( 'abs0006', { design: 'gradient-border', text: 'Always', gradient_border_always: 'always' } ) );
	buttons.push( widget( 'abs0007', { design: 'space', text: 'Thin', space_edge: { unit: 'px', size: 2 } } ) );
	// 0.164.0: a chosen icon on every design; the gradient border; Growing pill on hover.
	DESIGNS.forEach( ( design, i ) => buttons.push( widget( `abi${ String( i + 1 ).padStart( 4, '0' ) }`, { design, text: 'Icon', icon_mode: 'custom', icon: { value: 'fas fa-star', library: 'fa-solid' } } ) ) );
	buttons.push( widget( 'abg0001', { design: 'angled', text: 'Gradient edge', gb: 'yes', gb_width: { unit: 'px', size: 3 }, gb_c1: '#ff0000', gb_c1_hover: '#00ff00', gb_motion: 'turn' } ) );
	buttons.push( widget( 'abp0001', { design: 'pill-grow', text: 'Next', bg: '#ffeeaa', bg_hover: '#111111', hover_text: '#ffffff', pill_grow_c1_hover: '#ff0000' } ) );
	const demo = page( 'Animated buttons', [ { id: 'abbox01', elType: 'container', settings: { flex_direction: 'column', flex_gap: { unit: 'px', size: 28, column: '28', row: '28' }, padding: { unit: 'px', top: '30', right: '20', bottom: '30', left: '20', isLinked: false } }, elements: buttons } ] );

	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];

	try {
		// ---------------------------------------------------------------- site, desktop
		const p = await ( await browser.newContext( { viewport: { width: 1280, height: 900 } } ) ).newPage();
		p.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
		await p.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 800 );
		const btn = ( id ) => p.locator( `.refraction-element-${ id } .rf-ab__btn` );
		const drawn = await p.$$eval( '.rf-ab__btn', ( els ) => els.map( ( b ) => ( { cls: b.className, w: b.offsetWidth, h: b.offsetHeight, text: b.textContent.replace( /\s+/g, ' ' ).trim() } ) ) );
		const missing = DESIGNS.filter( ( d ) => ! drawn.some( ( b ) => b.cls.includes( 'rf-ab--' + d ) && b.w > 20 && b.h > 15 && /Get started|Send message/.test( b.text ) ) );
		check( 'site', 'all 22 designs draw, each with its text', 0 === missing.length, missing.join( ', ' ) + ' ' + JSON.stringify( drawn.slice( 0, 3 ) ) );
		check( 'site', 'a link is an a with its href; no link is a type=button', 'A' === await btn( 'abl0001' ).evaluate( ( b ) => b.tagName ) && '#guide' === await btn( 'abl0001' ).getAttribute( 'href' ) && 'button' === await btn( 'ab00001' ).getAttribute( 'type' ) );
		check( 'site', 'one shared animejs is loaded for the buttons', await p.evaluate( () => !! ( window.refractionVendors && window.refractionVendors.anime ) ) );

		const still = [];
		for ( let i = 0; i < DESIGNS.length; i++ ) {
			const b = btn( `ab${ String( i + 1 ).padStart( 5, '0' ) }` );
			await b.scrollIntoViewIfNeeded();
			await p.mouse.move( 2, 2 );
			await sleep( 300 );
			const a = await b.evaluate( lookOf );
			await sleep( 250 );
			const a2 = await b.evaluate( lookOf );
			await b.hover();
			await sleep( 1700 );
			const h = await b.evaluate( lookOf );
			// Lines that change by themselves (something that always turns) do not count.
			const changed = h.some( ( line, n ) => a[ n ] === a2[ n ] && line !== a[ n ] );
			if ( ! changed ) {
				still.push( DESIGNS[ i ] );
			}
			if ( [ 'soft-fill', 'nebula', 'bloom', 'plane', 'outline-wipe', 'gold' ].includes( DESIGNS[ i ] ) ) {
				await b.screenshot( { path: join( SHOTS, `hover-${ DESIGNS[ i ] }.png` ) } );
			}
		}
		check( 'site', 'pointing at each of the 22 designs changes its look', 0 === still.length, still.join( ', ' ) );
		await p.mouse.move( 2, 2 );
		await sleep( 800 );
		await p.screenshot( { path: join( SHOTS, 'site.png' ), fullPage: true } );

		const fill = await p.locator( '.refraction-element-abc0001 .rf-ab__fill' ).evaluate( ( f ) => getComputedStyle( f ).backgroundImage );
		check( 'site', 'Effect colors from the Style tab reach the design (a red fill)', fill.includes( 'rgb(255, 0, 0)' ), fill );

		// ---------------------------------------------------------------- 0.163.0 settings, on the site
		const css = ( id, part, fn ) => p.locator( `.refraction-element-${ id } ${ part }` ).first().evaluate( fn );
		await p.mouse.move( 2, 2 );
		await sleep( 400 );
		const fillOwn = await css( 'abs0001', '.rf-ab__fill', ( f ) => ( { clip: getComputedStyle( f ).clipPath, bg: getComputedStyle( f ).backgroundImage, ease: getComputedStyle( f ).transitionTimingFunction, shadow: getComputedStyle( f.parentElement ).boxShadow } ) );
		check( 'site', 'Soft fill\'s own: blue, from the bottom (gradient to the top), flat', fillOwn.clip.startsWith( 'inset(100%' ) && fillOwn.bg.includes( 'rgb(0, 0, 255)' ) && 'none' === fillOwn.shadow, JSON.stringify( fillOwn ) );
		check( 'site', 'Easing: Overshoots and settles reaches the design\'s transitions', fillOwn.ease.includes( 'cubic-bezier(0.34, 1.56, 0.64, 1)' ), fillOwn.ease );
		await btn( 'abs0001' ).hover();
		await sleep( 900 );
		const lifted = await css( 'abs0001', '.rf-ab__wrap', ( w ) => getComputedStyle( w ).translate );
		check( 'site', 'Button on hover: Lifts (the box round the button moves up)', /-\d/.test( lifted ), lifted );
		await p.mouse.move( 2, 2 );
		await sleep( 400 );
		const border = await css( 'abs0002', '.rf-ab__btn', ( b ) => ( { style: getComputedStyle( b ).borderTopStyle, width: getComputedStyle( b ).borderTopWidth, color: getComputedStyle( b ).borderTopColor } ) );
		check( 'site', 'Border: dashed, 3px, blue', 'dashed' === border.style && '3px' === border.width && 'rgb(0, 0, 255)' === border.color, JSON.stringify( border ) );
		await btn( 'abs0002' ).hover();
		await sleep( 700 );
		const borderH = await css( 'abs0002', '.rf-ab__btn', ( b ) => ( { color: getComputedStyle( b ).borderTopColor, bg: getComputedStyle( b ).backgroundColor } ) );
		check( 'site', 'on hover: the hover border color and the hover button color', 'rgb(0, 255, 0)' === borderH.color && 'rgb(18, 52, 86)' === borderH.bg, JSON.stringify( borderH ) );
		await p.mouse.move( 2, 2 );
		await sleep( 400 );
		const icon = await css( 'abs0003', '.rf-ab__btn', ( b ) => {
			const i = b.querySelector( '.rf-ab__icon' );
			return { w: parseFloat( getComputedStyle( i ).width ), size: parseFloat( getComputedStyle( b ).fontSize ), color: getComputedStyle( i ).color, before: i.getBoundingClientRect().left < b.querySelector( '.rf-ab__text' ).getBoundingClientRect().left, attn: getComputedStyle( b.parentElement ).animationName, shine: getComputedStyle( b, '::before' ).animationName };
		} );
		check( 'site', 'Icon: twice the text size, red, before the text', Math.abs( icon.w - ( 2 * icon.size ) ) < 2 && 'rgb(255, 0, 0)' === icon.color && icon.before, JSON.stringify( icon ) );
		check( 'site', 'Asks for attention: pulses; Shine "all the time" runs without hover', 'rf-ab-attn-pulse' === icon.attn && 'rf-ab-shine' === icon.shine, JSON.stringify( icon ) );
		// This button never stands still (it pulses) and themes scroll smoothly: the pointer goes there once the page rests.
		await p.evaluate( () => document.querySelector( '.refraction-element-abs0003' ).scrollIntoView( { block: 'center', behavior: 'instant' } ) );
		await sleep( 300 );
		const pulsing = await btn( 'abs0003' ).boundingBox();
		await p.mouse.move( pulsing.x + ( pulsing.width / 2 ), pulsing.y + ( pulsing.height / 2 ) );
		await sleep( 1300 );
		const rise = await css( 'abs0003', '.rf-ab__icon', ( i ) => ( { y: new DOMMatrix( getComputedStyle( i ).transform ).m42, tr: getComputedStyle( i ).transform, hover: i.closest( '.rf-ab__btn' ).matches( ':hover' ), on: i.closest( '.rf-ab__btn' ).className, wrap: i.closest( '.refraction-element' ).className, transition: getComputedStyle( i ).transition } ) );
		check( 'site', 'Icon motion: moves up on hover (by the distance set)', rise.y < -5, JSON.stringify( rise ) );
		await p.mouse.move( 2, 2 );
		const own2 = await p.evaluate( () => {
			const q = ( id, sel ) => document.querySelector( `.refraction-element-${ id } ${ sel }` );
			return {
				stars: getComputedStyle( q( 'abs0004', '.rf-ab__stars' ) ).opacity,
				edge: getComputedStyle( q( 'abs0004', '.rf-ab__btn' ), '::after' ).top,
				mark: getComputedStyle( q( 'abs0005', '.rf-ab__text' ), '::after' ).content,
				markColor: getComputedStyle( q( 'abs0005', '.rf-ab__text' ), '::after' ).color,
				band: getComputedStyle( q( 'abs0006', '.rf-ab__btn' ), '::before' ).animationPlayState,
				space: getComputedStyle( q( 'abs0007', '.rf-ab__btn' ) ).borderTopWidth,
			};
		} );
		check( 'site', 'designs\' own: Nebula without stars and a 5px edge; Arrow reveal\'s red →; a band that runs all the time; Space\'s 2px edge', '0' === own2.stars && '5px' === own2.edge && '"→"' === own2.mark && 'rgb(255, 0, 0)' === own2.markColor && 'running' === own2.band && '2px' === own2.space, JSON.stringify( own2 ) );

		// ---------------------------------------------------------------- 0.164.0, on the site
		const iconsDrawn = await p.evaluate( ( designs ) => designs.filter( ( d, i ) => {
			const b = document.querySelector( `.refraction-element-abi${ String( i + 1 ).padStart( 4, '0' ) } .rf-ab__btn` );
			const own = b && b.querySelector( '.rf-ab__icon--own' );
			const r = own && own.getBoundingClientRect();
			return ! ( r && r.width > 4 && r.height > 4 );
		} ), DESIGNS );
		check( 'site', 'a chosen icon shows on every one of the 22 designs', 0 === iconsDrawn.length, iconsDrawn.join( ', ' ) );
		await p.mouse.move( 2, 2 );
		await sleep( 300 );
		const frame = await css( 'abg0001', '.rf-ab__frame', ( f ) => ( { bg: getComputedStyle( f ).backgroundImage, anim: getComputedStyle( f ).animationName, mask: getComputedStyle( f ).maskImage || getComputedStyle( f ).webkitMaskImage, pad: getComputedStyle( f ).paddingTop, pseudo: getComputedStyle( f.parentElement, '::before' ).content } ) );
		check( 'site', 'gradient border: a real element, a masked ring 3px wide, red, turning', frame.bg.includes( 'conic-gradient' ) && frame.bg.includes( 'rgb(255, 0, 0)' ) && 'rf-ab-gb-turn' === frame.anim && frame.mask.includes( 'gradient' ) && '3px' === frame.pad, JSON.stringify( frame ) );
		await btn( 'abg0001' ).hover();
		await sleep( 500 );
		const frameH = await css( 'abg0001', '.rf-ab__frame', ( f ) => getComputedStyle( f ).backgroundImage );
		check( 'site', 'gradient border: its hover color on hover', frameH.includes( 'rgb(0, 255, 0)' ), frameH );
		await p.mouse.move( 2, 2 );
		await sleep( 400 );
		const pillRest = await css( 'abp0001', '.rf-ab__btn', ( b ) => getComputedStyle( b ).backgroundColor );
		await btn( 'abp0001' ).hover();
		await sleep( 700 );
		const pillOn = await css( 'abp0001', '.rf-ab__btn', ( b ) => ( { bg: getComputedStyle( b ).backgroundColor, text: getComputedStyle( b ).color, pill: getComputedStyle( b, '::before' ).backgroundColor } ) );
		check( 'site', 'Growing pill: button color, and on hover the hover button color, text color and pill color', 'rgb(255, 238, 170)' === pillRest && 'rgb(17, 17, 17)' === pillOn.bg && 'rgb(255, 255, 255)' === pillOn.text && 'rgb(255, 0, 0)' === pillOn.pill, JSON.stringify( { pillRest, pillOn } ) );
		await btn( 'abp0001' ).screenshot( { path: join( SHOTS, 'pill-hover.png' ) } );
		await p.mouse.move( 2, 2 );
		await p.locator( '.refraction-element-abi0001' ).screenshot( { path: join( SHOTS, 'icon-soft-fill.png' ) } );
		await p.locator( '.refraction-element-abg0001' ).screenshot( { path: join( SHOTS, 'gradient-border.png' ) } );

		// Paper plane: a click sends it.
		const plane = btn( 'ab00015' );
		await plane.scrollIntoViewIfNeeded();
		await plane.click();
		await sleep( 2400 );
		const sent = await plane.evaluate( ( b ) => ( {
			sending: b.classList.contains( 'is-sending' ),
			sent: getComputedStyle( b.querySelector( '.is-sent' ) ).display,
			word: Array.from( b.querySelectorAll( '.is-sent .rf-ab__letter' ) ).map( ( l ) => l.textContent ).join( '' ),
			shown: Array.from( b.querySelectorAll( '.is-sent .rf-ab__letter' ) ).every( ( l ) => Number( getComputedStyle( l ).opacity ) > 0.9 ),
			planeGone: Number( getComputedStyle( b.querySelector( '.is-default .rf-ab__plane svg' ) ).opacity ) < 0.1,
			live: b.querySelector( '.rf-ab__live' ).textContent,
		} ) );
		check( 'site', 'Paper plane: a click flies the plane off and shows "Sent" (read out too)', sent.sending && 'flex' === sent.sent && 'Sent' === sent.word && sent.shown && sent.planeGone && 'Sent' === sent.live, JSON.stringify( sent ) );
		await plane.screenshot( { path: join( SHOTS, 'plane-sent.png' ) } );
		await p.mouse.move( 2, 2 );
		await sleep( 3200 );
		const back = await plane.evaluate( ( b ) => ( { sending: b.classList.contains( 'is-sending' ), letters: Array.from( b.querySelectorAll( '.is-default .rf-ab__letter' ) ).every( ( l ) => Number( getComputedStyle( l ).opacity ) > 0.9 ), plane: Number( getComputedStyle( b.querySelector( '.is-default .rf-ab__plane svg' ) ).opacity ) } ) );
		check( 'site', 'Paper plane: after the time set, the text and the plane come back', ! back.sending && back.letters && back.plane > 0.9, JSON.stringify( back ) );

		const cycle = btn( 'ab00003' );
		await cycle.click();
		await sleep( 700 );
		const done = await cycle.evaluate( ( b ) => ( { done: b.classList.contains( 'is-done' ), check: Number( getComputedStyle( b.querySelector( '.rf-ab__check' ) ).opacity ) } ) );
		check( 'site', 'Icon cycle: a click shows the check', done.done && done.check > 0.9, JSON.stringify( done ) );

		// Reduced motion: nothing turns by itself.
		const rp = await ( await browser.newContext( { viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' } ) ).newPage();
		await rp.goto( demo.url, { waitUntil: 'load' } );
		const rm = await rp.locator( '.refraction-element-ab00006 .rf-ab__btn' ).evaluate( ( b ) => getComputedStyle( b, '::before' ).animationName );
		check( 'site', 'reduced motion: the Nebula glow does not turn', 'none' === rm, rm );
		await rp.close();

		// ---------------------------------------------------------------- phone
		const ph = await ( await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } ) ).newPage();
		ph.on( 'pageerror', ( e ) => errors.push( 'phone: ' + e.message ) );
		await ph.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 800 );
		const fit = await ph.evaluate( () => ( {
			overflow: document.documentElement.scrollWidth - window.innerWidth,
			outside: Array.from( document.querySelectorAll( '.rf-ab__btn' ) ).filter( ( b ) => {
				const r = b.getBoundingClientRect();
				return r.left < -1 || r.right > window.innerWidth + 1;
			} ).map( ( b ) => b.className ),
		} ) );
		check( 'phone', 'nothing wider than the screen; every button inside it', fit.overflow <= 0 && 0 === fit.outside.length, JSON.stringify( fit ) );
		const tap = ph.locator( '.refraction-element-ab00001 .rf-ab__btn' );
		await tap.tap();
		await sleep( 400 );
		const tapped = await tap.evaluate( ( b ) => ( { on: b.classList.contains( 'is-on' ), fill: getComputedStyle( b.querySelector( '.rf-ab__fill' ) ).clipPath } ) );
		check( 'phone', 'a tap plays the hover look (the fill comes in)', tapped.on && ! tapped.fill.includes( '100%' ), JSON.stringify( tapped ) );
		await sleep( 1500 );
		check( 'phone', 'and it goes back after the tap', ! await tap.evaluate( ( b ) => b.classList.contains( 'is-on' ) ) );
		await ph.screenshot( { path: join( SHOTS, 'phone.png' ), fullPage: true } );

		// ---------------------------------------------------------------- Edit Mode
		const ed = await ( await browser.newContext( { viewport: { width: 1600, height: 1000 } } ) ).newPage();
		ed.on( 'pageerror', ( e ) => errors.push( 'editor: ' + e.message ) );
		await ed.goto( `${ BASE }/wp-login.php` );
		await ed.fill( '#user_login', 'admin' );
		await ed.fill( '#user_pass', 'admin' );
		await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ demo.id }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
		await sleep( 3500 );
		const pv = ed.frameLocator( '#refraction-preview-iframe' );
		check( 'edit mode', 'the preview draws all the buttons', 55 === await pv.locator( '.rf-ab__btn' ).count() );
		const set = ( id, settings ) => ed.evaluate( ( [ i, v ] ) => {
			$e.run( 'document/elements/settings', { container: refraction.getContainer( i ), settings: v } );
		}, [ id, settings ] );
		await ed.evaluate( () => {
			$e.run( 'document/elements/select', { container: refraction.getContainer( 'ab00001' ) } );
		} );
		await sleep( 1200 );
		const vis = ( id ) => ed.locator( `.refraction-control-${ id }:visible` ).count().then( ( n ) => n > 0 );
		const options = await ed.locator( '.refraction-control-design input[type="radio"]' ).count();
		check( 'panel', 'Design: 22 designs', 22 === options, String( options ) );
		check( 'panel', 'Soft fill: an icon can be chosen (0.164.0), no text after a click', await vis( 'icon_mode' ) && ! await vis( 'text_done' ) );
		await ed.locator( '.refraction-control-design input[value="plane"] + label' ).click();
		await sleep( 2500 );
		check( 'panel', 'Paper plane: the icon, the text after a click and when it comes back', await vis( 'icon_mode' ) && await vis( 'text_done' ) && await vis( 'back_after' ) );
		check( 'edit mode', 'a design chosen in the panel shows at once', 1 === await pv.locator( '.refraction-element-ab00001 .rf-ab--plane' ).count() );
		await ed.screenshot( { path: join( SHOTS, 'editor-panel.png' ) } );
		await set( 'ab00002', { c1: '#00aa00' } );
		await sleep( 1200 );
		const green = await pv.locator( '.refraction-element-ab00002 .rf-ab__shape' ).evaluate( ( s ) => getComputedStyle( s, '::before' ).backgroundColor );
		check( 'edit mode', 'an effect color shows at once', 'rgb(0, 170, 0)' === green, green );
		await set( 'abc0001', { preview_hover: 'yes' } );
		await sleep( 1800 );
		await sleep( 800 );
		const pf = await pv.locator( '.refraction-element-abc0001 .rf-ab__fill' ).evaluate( ( f ) => getComputedStyle( f ).clipPath );
		check( 'edit mode', '"Show the hover look" shows it in Edit Mode', 'inset(0px)' === pf, pf );
		await pv.locator( '.refraction-element-abc0001' ).screenshot( { path: join( SHOTS, 'editor-hover.png' ) } );
		const onSite = await p.locator( '.refraction-element-abc0001 .rf-ab__fill' ).evaluate( ( f ) => getComputedStyle( f ).clipPath );
		check( 'site', 'without pointing, the site shows the resting look', onSite.includes( '100%' ), onSite );

		// 0.163.0: the panel shows the chosen design's own settings, and leaves the border out where the design draws its edge.
		await ed.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'abs0001' ) } ) );
		await sleep( 1000 );
		await ed.locator( '.refraction-tab-control-style a, .refraction-tab-control-style' ).first().click();
		await sleep( 800 );
		const sections = await ed.evaluate( () => Array.from( document.querySelectorAll( '.refraction-control-type-section' ) ).filter( ( s ) => s.offsetParent ).map( ( s ) => ( s.querySelector( '.refraction-panel-heading-title' ) || s ).firstChild.textContent.trim() ) );
		check( 'panel', 'Style: Button, Border and corners, Gradient border, Effect and motion and "Design: Soft fill" only (no Icon until one is chosen)', sections.includes( 'Design: Soft fill' ) && sections.includes( 'Border and corners' ) && sections.includes( 'Gradient border' ) && sections.includes( 'Effect and motion' ) && ! sections.some( ( t ) => /^Design: (?!Soft fill)/.test( t ) ) && ! sections.includes( 'Icon' ), sections.join( ' | ' ) );
		await ed.locator( '.refraction-control-section_design_soft_fill' ).click();
		await sleep( 600 );
		check( 'panel', 'Design: Soft fill: its fill colors, the side it comes from and its look', await vis( 'soft_fill_c1' ) && await vis( 'soft_fill_c2' ) && await vis( 'soft_fill_from' ) && await vis( 'soft_fill_raised' ) );
		await ed.screenshot( { path: join( SHOTS, 'editor-design-section.png' ), clip: { x: 0, y: 0, width: 420, height: 1000 } } );
		await set( 'abs0001', { soft_fill_c1: '#00aa00', soft_fill_c2: '#00aa00' } );
		await sleep( 1200 );
		const own = await pv.locator( '.refraction-element-abs0001 .rf-ab__fill' ).evaluate( ( f ) => getComputedStyle( f ).backgroundImage );
		check( 'edit mode', 'a design\'s own setting shows at once', own.includes( 'rgb(0, 170, 0)' ), own );
		await set( 'abs0002', { preview_hover: 'yes' } );
		await sleep( 1500 );
		const hb = await pv.locator( '.refraction-element-abs0002 .rf-ab__btn' ).evaluate( ( b ) => getComputedStyle( b ).borderTopColor );
		check( 'edit mode', 'the hover border color shows with "Show the hover look"', 'rgb(0, 255, 0)' === hb, hb );
		await ed.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'ab00011' ) } ) );
		await sleep( 1000 );
		await ed.locator( '.refraction-tab-control-style a, .refraction-tab-control-style' ).first().click();
		await sleep( 600 );
		await ed.locator( '.refraction-control-section_style_border' ).click();
		await sleep( 500 );
		check( 'panel', 'Running border: no Border settings, a note sends to the design\'s own edge', ! await vis( 'border_type' ) && await vis( 'edge_note' ) );
		await ed.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'ab00016' ) } ) );
		await sleep( 1000 );
		await ed.locator( '.refraction-tab-control-content a, .refraction-tab-control-content' ).first().click();
		await sleep( 500 );
		await set( 'ab00016', { step_role: 'next' } );
		await sleep( 1200 );
		check( 'panel', 'Acts as Steps: Next: the link is not offered', ! await vis( 'link' ) && await vis( 'step_role' ) );
		check( 'edit mode', 'acting as Next, it is a button with its role', 'next' === await pv.locator( '.refraction-element-ab00016 .rf-ab__btn' ).getAttribute( 'data-rf-step-role' ) );

		check( 'errors', 'no script errors on the site or in the editor', 0 === errors.length, errors.join( ' || ' ) );
	} finally {
		await browser.close();
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall animated button checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

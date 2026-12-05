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
			out.push( [ cs.transform, cs.translate, cs.width, cs.opacity, cs.backgroundImage, cs.backgroundColor, cs.backgroundPosition, cs.color, cs.boxShadow, cs.animationName, cs.animationPlayState, cs.borderTopColor, cs.paddingRight, cs.right, cs.left, cs.filter, cs.visibility, cs.inset ].join( '|' ) );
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
		const tapped = await tap.evaluate( ( b ) => ( { on: b.classList.contains( 'is-on' ), fill: b.querySelector( '.rf-ab__fill' ).getBoundingClientRect().width / b.getBoundingClientRect().width } ) );
		check( 'phone', 'a tap plays the hover look (the fill grows)', tapped.on && tapped.fill > 0.3, JSON.stringify( tapped ) );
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
		check( 'edit mode', 'the preview draws all the buttons', 24 === await pv.locator( '.rf-ab__btn' ).count() );
		const set = ( id, settings ) => ed.evaluate( ( [ i, v ] ) => {
			$e.run( 'document/elements/settings', { container: refraction.getContainer( i ), settings: v } );
		}, [ id, settings ] );
		await ed.evaluate( () => {
			$e.run( 'document/elements/select', { container: refraction.getContainer( 'ab00001' ) } );
		} );
		await sleep( 1200 );
		const vis = ( id ) => ed.locator( `.refraction-control-${ id }:visible` ).count().then( ( n ) => n > 0 );
		const options = await ed.locator( '.refraction-control-design select option' ).count();
		check( 'panel', 'Design: 22 designs', 22 === options, String( options ) );
		check( 'panel', 'Soft fill: no icon and no text after a click', ! await vis( 'icon_mode' ) && ! await vis( 'text_done' ) );
		await ed.locator( '.refraction-control-design select' ).selectOption( 'plane' );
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
		const pf = await pv.locator( '.refraction-element-abc0001 .rf-ab__btn' ).evaluate( ( b ) => b.querySelector( '.rf-ab__fill' ).getBoundingClientRect().width / b.getBoundingClientRect().width );
		check( 'edit mode', '"Show the hover look" shows it in Edit Mode', pf > 0.95, String( pf ) );
		await pv.locator( '.refraction-element-abc0001' ).screenshot( { path: join( SHOTS, 'editor-hover.png' ) } );
		const onSite = await p.locator( '.refraction-element-abc0001 .rf-ab__fill' ).evaluate( ( f ) => f.getBoundingClientRect().width );
		check( 'site', 'without pointing, the site shows the resting look', onSite < 2, String( onSite ) );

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

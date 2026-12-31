#!/usr/bin/env node
/**
 * Glass (Style > Glass, every container): the page behind shows through, blurred, under a tint that keeps words readable.
 * - off: nothing changes; on: tint, blur, vividness and the light edge on a layer under the content, corners followed;
 * - a fixed panel inside (a phone menu) still measures the screen, not the glass box;
 * - visitors who ask for less transparency, and browsers without the effect, get the solid color;
 * - a link in the glass can be pressed; phone: nothing wider than the screen;
 * - Edit Mode: shows as soon as it is switched on, and lets go when switched off.
 *
 * Usage: node scripts/check-glass.mjs --site DIR --port N [--shots DIR]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-site' );
const PORT = arg( 'port', '9190' );
const SHOTS = arg( 'shots', '/tmp/glass-shots' );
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

function page( title, elements ) {
	const id = wp( [ 'eval', `
		$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => '${ title }' ] );
		foreach ( [ '_refraction_edit_mode' => 'builder', '_refraction_template_type' => 'wp-page', '_wp_page_template' => 'refraction_canvas' ] as $k => $v ) { update_post_meta( $id, $k, $v ); }
		update_post_meta( $id, '_refraction_data', wp_slash( base64_decode( '${ Buffer.from( JSON.stringify( elements ) ).toString( 'base64' ) }' ) ) );
		echo $id;
	` ] );
	return { id, url: `${ BASE }/?page_id=${ id }` };
}
const px = ( size, unit = 'px' ) => ( { unit, size } );
const dim = ( t, r = t, b = t, l = r ) => ( { unit: 'px', top: String( t ), right: String( r ), bottom: String( b ), left: String( l ), isLinked: false } );

async function openEditor( browser, id, errors ) {
	const ed = await ( await browser.newContext( { viewport: { width: 1600, height: 1000 } } ) ).newPage();
	ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'editor: ' + e.message ) );
	await ed.goto( `${ BASE }/wp-login.php` );
	await ed.fill( '#user_login', 'admin' );
	await ed.fill( '#user_pass', 'admin' );
	await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
	await ed.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction`, { timeout: 120000 } );
	await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
	await sleep( 2500 );
	return ed;
}
const set = ( ed, id, settings ) => ed.evaluate( ( [ i, s ] ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( i ), settings: s } ), [ id, settings ] );

async function run( body ) {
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
		await body( browser, errors );
		check( 'errors', 'no script errors', 0 === errors.length, errors.join( ' | ' ) );
	} finally {
		await browser.close();
		server?.kill();
	}
	console.log( failures ? `\n${ failures } FAILED` : '\nAll passed' );
	process.exit( failures ? 1 : 0 );
}

const box = ( id, settings, elements = [] ) => ( { id, elType: 'container', settings: { padding: dim( 30, 20 ), ...settings }, elements } );
const text = ( id, title ) => ( { id, elType: 'widget', widgetType: 'heading', settings: { title, link: { url: '#pressed' } }, elements: [] } );
const GLASS = { rf_glass: 'yes', rf_glass_tint: 'rgba(255,255,255,0.7)', rf_glass_blur: px( 12 ), rf_glass_vivid: px( 160, '%' ), rf_glass_edge: '#FFFFFF', rf_glass_solid: '#F4F5FA', border_radius: dim( 24 ) };

const look = ( n ) => {
	const own = getComputedStyle( n );
	const l = getComputedStyle( n, '::after' );
	return { own: own.backgroundColor, content: l.content, tint: l.backgroundColor, blur: l.backdropFilter, edge: l.boxShadow, radius: l.borderTopLeftRadius, z: l.zIndex, side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
};

run( async ( browser, errors ) => {
	const stripes = { background_background: 'gradient', background_color: '#FF3D00', background_color_b: '#1A2BFF', min_height: px( 900 ) };
	const demo = page( 'Glass', [ box( 'glsbg01', stripes, [
		box( 'glsof01', { background_background: 'classic', background_color: '#FFCC00' }, [ text( 'glstx01', 'Plain' ) ] ),
		box( 'glson01', { ...GLASS, background_background: 'classic', background_color: '#FFCC00' }, [ text( 'glstx02', 'Behind glass' ) ] ),
		box( 'glsde01', { rf_glass: 'yes' }, [ text( 'glstx03', 'Only switched on' ) ] ),
	] ) ] );
	const at = ( pg, id ) => pg.locator( `.refraction-element-${ id }` ).first().evaluate( look );
	const p = await ( await browser.newContext( { viewport: { width: 1200, height: 900 } } ) ).newPage();
	p.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
	await p.goto( demo.url, { waitUntil: 'load' } );
	await sleep( 500 );

	let s = await at( p, 'glsof01' );
	check( 'off', 'a container without it keeps its background and gets no layer', 'rgb(255, 204, 0)' === s.own && 'none' === s.content, JSON.stringify( s ) );
	s = await at( p, 'glson01' );
	check( 'on', 'tint, blur and vividness', 'rgba(255, 255, 255, 0.7)' === s.tint && 'blur(12px) saturate(1.6)' === s.blur && 'rgba(0, 0, 0, 0)' === s.own, JSON.stringify( s ) );
	check( 'on', 'the light edge, the container corners, under the content', /inset/.test( s.edge ) && '24px' === s.radius && '-1' === s.z, JSON.stringify( s ) );
	s = await at( p, 'glsde01' );
	check( 'on', 'switched on with nothing else set it is glass already, with a tint words can be read on', /blur/.test( s.blur ) && parseFloat( ( s.tint.match( /, ([\d.]+)\)$/ ) || [ 0, 0 ] )[ 1 ] ) >= 0.6, JSON.stringify( s ) );
	const fixed = await p.evaluate( () => {
		const d = document.createElement( 'div' );
		d.style.cssText = 'position:fixed;inset:0';
		document.querySelector( '.refraction-element-glson01' ).append( d );
		const r = d.getBoundingClientRect();
		d.remove();
		return [ r.width, r.height, innerHeight ];
	} );
	check( 'inside', 'a fixed panel in it covers the screen, not the box', fixed[ 1 ] === fixed[ 2 ], fixed.join( ' ' ) );
	await p.click( '.refraction-element-glstx02 a' );
	check( 'inside', 'a link in it can be pressed', p.url().endsWith( '#pressed' ), p.url() );
	await p.screenshot( { path: join( SHOTS, 'desktop.png' ) } );

	const cdp = await p.context().newCDPSession( p );
	await cdp.send( 'Emulation.setEmulatedMedia', { features: [ { name: 'prefers-reduced-transparency', value: 'reduce' } ] } );
	s = await at( p, 'glson01' );
	check( 'calm', 'less transparency asked for: the solid color, no blur', 'rgb(244, 245, 250)' === s.tint && 'none' === s.blur, JSON.stringify( s ) );

	const m = await ( await browser.newContext( { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } ) ).newPage();
	await m.goto( demo.url, { waitUntil: 'load' } );
	s = await at( m, 'glson01' );
	check( 'phone', 'glass there too, nothing wider than the screen', /blur/.test( s.blur ) && s.side <= 1, JSON.stringify( s ) );
	await m.screenshot( { path: join( SHOTS, 'phone.png' ) } );

	const ed = await openEditor( browser, demo.id, errors );
	const pv = ed.frameLocator( '#refraction-preview-iframe' );
	const edLook = ( id ) => pv.locator( `.refraction-element-${ id }` ).first().evaluate( look );
	s = await edLook( 'glson01' );
	check( 'edit mode', 'saved glass shows', 'rgba(255, 255, 255, 0.7)' === s.tint && /blur\(12px\)/.test( s.blur ), JSON.stringify( s ) );
	await set( ed, 'glsof01', { ...GLASS, rf_glass_blur: px( 20 ) } );
	await sleep( 900 );
	s = await edLook( 'glsof01' );
	check( 'edit mode', 'shows as soon as it is switched on', /blur\(20px\)/.test( s.blur ) && 'rgba(0, 0, 0, 0)' === s.own, JSON.stringify( s ) );
	await set( ed, 'glsof01', { rf_glass: '' } );
	await sleep( 900 );
	s = await edLook( 'glsof01' );
	check( 'edit mode', 'and lets go when switched off', 'none' === s.blur && 'rgb(255, 204, 0)' === s.own, JSON.stringify( s ) );
	await ed.evaluate( () => void $e.run( 'document/elements/select', { container: refraction.getContainer( 'glson01' ) } ) );
	await sleep( 700 );
	await ed.evaluate( () => void refraction.getPanelView().getCurrentPageView().activateTab( 'style' ) );
	await sleep( 700 );
	const sec = ed.locator( '.refraction-control-section_rf_glass' );
	check( 'edit mode', 'the Glass section is in the Style tab', await sec.count() > 0 );
	if ( await sec.count() ) {
		await sec.first().click();
		await sleep( 600 );
	}
	await ed.screenshot( { path: join( SHOTS, 'editor.png' ) } );
} );

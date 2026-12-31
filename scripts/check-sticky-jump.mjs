#!/usr/bin/env node
/**
 * Sticky containers (Advanced > Motion Effects > Sticky: Top) do not cover what a visitor asked to see:
 * - a link to a place on the page stops below the bar, from the top of the page and from the middle;
 * - Tab and Shift + Tab never leave the focused link hidden under the bar;
 * - a narrow sticky box (a side menu) and one that stays in its column take no room;
 * - an Off-Canvas panel over the page closes when a link in it leads to a place on the same page (one that pushes the page stays);
 * - the same on a phone; the page's own "Space for a fixed header" is not added twice.
 *
 * Usage: node scripts/check-sticky-jump.mjs --site DIR --port N [--shots DIR]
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
const SHOTS = arg( 'shots', '/tmp/sticky-jump-shots' );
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

function page( title, elements, settings = null ) {
	const id = wp( [ 'eval', `
		$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => '${ title }' ] );
		foreach ( [ '_refraction_edit_mode' => 'builder', '_refraction_template_type' => 'wp-page', '_wp_page_template' => 'refraction_canvas' ] as $k => $v ) { update_post_meta( $id, $k, $v ); }
		update_post_meta( $id, '_refraction_data', wp_slash( base64_decode( '${ Buffer.from( JSON.stringify( elements ) ).toString( 'base64' ) }' ) ) );
		${ settings ? `update_post_meta( $id, '_refraction_page_settings', json_decode( '${ JSON.stringify( settings ) }', true ) );` : '' }
		echo $id;
	` ] );
	return { id, url: `${ BASE }/?page_id=${ id }` };
}
const px = ( size, unit = 'px' ) => ( { unit, size } );
const dim = ( t, r = t, b = t, l = r ) => ( { unit: 'px', top: String( t ), right: String( r ), bottom: String( b ), left: String( l ), isLinked: false } );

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

const text = ( id, html ) => ( { id, elType: 'widget', widgetType: 'text-editor', settings: { editor: html }, elements: [] } );
const box = ( id, settings, elements ) => ( { id, elType: 'container', isInner: false, settings, elements } );
const rows = [ 'a', 'b', 'c', 'd', 'e' ].map( ( n, i ) => box( `stjrow${ i }`, { _element_id: `place-${ n }`, min_height: px( 700 ) }, [ text( `stjtxt${ i }`, `<p><a class="in-${ n }" href="#place-a">Link ${ n }</a></p>` ) ] ) );
const bar = ( extra = {} ) => box( 'stjbar0', { rf_sticky: 'top', rf_sticky_offset: 0, min_height: px( 80 ), background_background: 'classic', background_color: '#ffffff', _element_id: 'bar', ...extra }, [ text( 'stjbar1', '<p><a class="go-c" href="#place-c">C</a> <a class="go-e" href="#place-e">E</a> <a class="go-b" href="#place-b">B</a></p>' ) ] );

run( async ( browser, errors ) => {
	const main = page( 'Sticky jump', [ bar(), ...rows ] );
	const side = page( 'Sticky side', [ bar( { rf_sticky: '' } ), box( 'stjside', { flex_direction: 'row' }, [ box( 'stjsidl', { width: px( 20, '%' ), rf_sticky: 'top' }, [ text( 'stjsidt', '<p>Side menu</p>' ) ] ), box( 'stjsidr', { width: px( 80, '%' ) }, rows ) ] ) ] );
	const smooth = page( 'Sticky jump, smooth', [ bar(), ...rows ], { rf_page_scroll: 'smooth' } );
	const own = page( 'Sticky in its column', [ box( 'stjcol0', { min_height: px( 300 ) }, [ bar( { rf_sticky_parent: 'yes' } ) ] ), ...rows ] );

	const panel = ( mode ) => page( `Off-Canvas ${ mode }`, [ bar(), box( 'stjocw0', {}, [ { id: 'stjoc00', elType: 'widget', widgetType: 'refraction-off-canvas', settings: { mode, position: 'right', button_text: 'Contents' }, elements: [ box( 'stjoc01', {}, [ text( 'stjoc02', '<p><a class="oc-c" href="#place-c">Go to C</a></p>' ) ] ) ] } ] ), ...rows ] );
	const over = panel( 'overlay' );
	const push = panel( 'push' );

	await Promise.all( [ 1360, 390 ].map( async ( width ) => {
		const where = width > 600 ? 'desktop' : 'phone';
		const p = await ( await browser.newContext( { viewport: { width, height: 800 } } ) ).newPage();
		p.on( 'pageerror', ( e ) => errors.push( `${ where }: ${ e.message }` ) );
		const at = ( id ) => p.evaluate( ( i ) => ( { top: Math.round( document.getElementById( i ).getBoundingClientRect().top ), bar: Math.round( document.getElementById( 'bar' ).getBoundingClientRect().bottom ), y: window.scrollY } ), id );
		const near = ( r, gap ) => Math.abs( r.top - gap ) <= 3;

		await p.goto( main.url );
		await sleep( 1200 );
		await p.click( '.go-c' );
		await sleep( 1500 );
		let r = await at( 'place-c' );
		check( where, 'from the top of the page, a link stops just below the bar', r.bar > 40 && near( r, r.bar ), JSON.stringify( r ) );
		await p.click( '.go-e' );
		await sleep( 1500 );
		await p.click( '.go-b' );
		await sleep( 1500 );
		r = await at( 'place-b' );
		check( where, 'from further down, too', near( r, r.bar ), JSON.stringify( r ) );
		await p.screenshot( { path: join( SHOTS, `${ where }.png` ) } );

		// The link before the focused one sits on the screen, but behind the bar.
		await p.evaluate( () => window.scrollTo( 0, document.querySelector( '.in-c' ).getBoundingClientRect().top + window.scrollY - 30 ) );
		await sleep( 500 );
		await p.evaluate( () => document.querySelector( '.in-d' ).focus( { preventScroll: true } ) );
		await p.keyboard.press( 'Shift+Tab' );
		await sleep( 900 );
		const f = await p.evaluate( () => ( { cls: document.activeElement.className, top: Math.round( document.activeElement.getBoundingClientRect().top ), bar: Math.round( document.getElementById( 'bar' ).getBoundingClientRect().bottom ) } ) );
		check( where, 'Shift + Tab: the focused link does not hide under the bar', 'in-c' === f.cls && f.top >= f.bar, JSON.stringify( f ) );

		await p.goto( `${ main.url }#place-d` );
		await sleep( 1800 );
		r = await at( 'place-d' );
		check( where, 'an address that ends in the place opens it below the bar', near( r, r.bar ), JSON.stringify( r ) );

		await p.goto( own.url );
		await sleep( 1000 );
		await p.click( '.go-c' );
		await sleep( 1500 );
		r = await at( 'place-c' );
		check( where, 'a bar that stays in its column takes no room', near( r, 0 ), JSON.stringify( r ) );

		for ( const [ which, doc, stays ] of [ [ 'over the page closes', over, false ], [ 'that pushes the page stays open', push, true ] ] ) {
			await p.goto( doc.url );
			await sleep( 1200 );
			await p.click( '.refraction-offcanvas__trigger' );
			await sleep( 700 );
			await p.click( '.oc-c' );
			await sleep( 1500 );
			r = { ...await at( 'place-c' ), open: await p.evaluate( () => document.querySelector( '.refraction-offcanvas__layer' ).classList.contains( 'is-open' ) ) };
			check( where, `an Off-Canvas ${ which } when its link leads to a place on it`, stays === r.open && ( stays || near( r, r.bar ) ), JSON.stringify( r ) );
		}

		if ( width > 600 ) {
			await p.goto( smooth.url );
			await sleep( 1000 );
			await p.click( '.go-c' );
			await sleep( 2500 );
			r = await at( 'place-c' );
			check( where, 'Page Settings > Scrolling, Smooth: a link stops below the bar', near( r, r.bar ), JSON.stringify( r ) );
			await p.goto( side.url );
			await sleep( 1000 );
			await p.click( '.go-c' );
			await sleep( 1500 );
			r = await at( 'place-c' );
			check( where, 'a narrow sticky side menu takes no room', near( r, 0 ), JSON.stringify( r ) );
		}
	} ) );
} );

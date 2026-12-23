#!/usr/bin/env node
/**
 * DOM size guard (0.178.1): what Refraction's widgets add to a page.
 *
 * Saves a page with every registered widget at its defaults (one per container) and checks, on the site:
 * - no widget from a module draws the extra `.refraction-widget-container` div (optimized markup);
 * - no widget at its defaults draws more than the budget (a few that list the site's own content are left out);
 * - the Country field builds its list of countries (about 750 nodes with the flags) only when it is first opened, and
 *   picking from it still fills the real select; on a phone the open list fits the screen;
 * - a Phosphor icon is drawn without the <g> wrapper (its fill is on the <svg>);
 * - Advanced > Padding on a module widget still applies, now on the element itself;
 * - no JavaScript or PHP errors.
 *
 * Usage: node scripts/check-dom-size.mjs [--site DIR] [--port N] [--wpcli PATH]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-dom-site' );
const PORT = arg( 'port', '8967' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

// Nodes a widget may draw at its defaults. Widgets that list the site's own pages and posts are left out, and the Country
// field (its real select holds about 250 options; its own check below keeps it under 400 nodes).
const BUDGET = 260;
const LISTS_SITE_CONTENT = [ 'theme-sitemap', 'wp-widget-pages', 'wp-widget-categories', 'wp-widget-archives', 'wp-widget-recent-posts', 'wp-widget-recent-comments', 'wp-widget-meta', 'wp-widget-calendar', 'archive-posts', 'posts', 'blog-posts', 'blog-archive', 'portfolio', 'refraction-nav-menu', 'nav-menu', 'rfb-field-country' ];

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

const wp = ( args ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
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

function page( title, elements ) {
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
	return `${ BASE }/?page_id=${ id }`;
}

async function main() {
	if ( ! existsSync( join( WPDIR, 'wp-config.php' ) ) ) {
		throw new Error( `no WordPress at ${ WPDIR }; run scripts/setup-menu-test-site.sh` );
	}
	let server;
	if ( ! ( await up() ) ) {
		server = spawn( 'php', [ '-S', `127.0.0.1:${ PORT }`, '-t', WPDIR ], { stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } } );
		for ( let i = 0; i < 50 && ! ( await up() ); i++ ) {
			await sleep( 200 );
		}
	}

	// Every widget, and whether it comes from a module (Refraction's own) or the core.
	const types = JSON.parse( wp( [ 'eval', `$o = []; foreach ( \\Refraction\\Plugin::$instance->widgets_manager->get_widget_types() as $n => $w ) { $o[ $n ] = 0 === strpos( get_class( $w ), 'Refraction\\\\Modules\\\\' ); } echo wp_json_encode( $o );` ] ) );
	const skip = [ 'common', 'common-base', 'common-optimized', 'inner-section' ];
	const names = Object.keys( types ).filter( ( n ) => ! skip.includes( n ) );
	const all = names.map( ( n, i ) => ( { id: 'dc' + String( i ).padStart( 5, '0' ), elType: 'container', settings: {}, elements: [ { id: 'dw' + String( i ).padStart( 5, '0' ), elType: 'widget', widgetType: n, settings: {}, elements: [] } ] } ) );
	const allUrl = page( 'DOM size: every widget', all );
	const partsUrl = page( 'DOM size: parts', [ { id: 'dp00001', elType: 'container', settings: {}, elements: [
		{ id: 'dpicon1', elType: 'widget', widgetType: 'icon', settings: { selected_icon: { value: 'rf-ph rf-ph-car', library: 'phosphor-regular' } }, elements: [] },
		{ id: 'dpbtn01', elType: 'widget', widgetType: 'refraction-animated-button', settings: { _padding: { unit: 'px', top: '17', right: '17', bottom: '17', left: '17', isLinked: true } }, elements: [] },
		{ id: 'dpcty01', elType: 'widget', widgetType: 'rfb-field-country', settings: {}, elements: [] },
	] } ] );

	const logStart = logSize();
	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];

	try {
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 900 } } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await p.goto( allUrl, { waitUntil: 'load', timeout: 120000 } );
		await sleep( 2500 );
		const rows = await p.evaluate( () => [ ...document.querySelectorAll( '.refraction-element[data-widget_type]' ) ].map( ( el ) => ( {
			type: el.dataset.widget_type.replace( /\.default$/, '' ),
			nodes: el.querySelectorAll( '*' ).length,
			wrapper: !! el.querySelector( ':scope > .refraction-widget-container' ),
		} ) ) );
		const total = await p.evaluate( () => document.querySelectorAll( '*' ).length );
		console.log( `      ${ rows.length } widgets drawn, ${ rows.reduce( ( a, r ) => a + r.nodes, 0 ) } nodes in widgets, ${ total } on the page` );

		const wrapped = rows.filter( ( r ) => types[ r.type ] && r.wrapper ).map( ( r ) => r.type );
		check( 'wrapper', 'no widget from a module draws the extra .refraction-widget-container div', ! wrapped.length, wrapped.join( ', ' ) );
		const heavy = rows.filter( ( r ) => ! LISTS_SITE_CONTENT.includes( r.type ) && r.nodes > BUDGET ).map( ( r ) => `${ r.type } ${ r.nodes }` );
		check( 'budget', `no widget draws more than ${ BUDGET } nodes at its defaults`, ! heavy.length, heavy.join( ', ' ) );

		// The parts page.
		await p.goto( partsUrl, { waitUntil: 'load' } );
		await sleep( 1200 );
		const icon = await p.evaluate( () => {
			const svg = document.querySelector( '.refraction-element-dpicon1 svg' );
			return svg ? { fill: svg.getAttribute( 'fill' ), g: !! svg.querySelector( ':scope > g' ), paths: svg.querySelectorAll( 'path' ).length, color: getComputedStyle( svg.querySelector( 'path' ) ).fill } : null;
		} );
		check( 'icons', 'a Phosphor icon has its fill on the <svg> and no <g> wrapper, and still takes the text color', icon && 'currentColor' === icon.fill && ! icon.g && icon.paths > 0 && /^rgb/.test( icon.color ), JSON.stringify( icon ) );
		const pad = await p.evaluate( () => getComputedStyle( document.querySelector( '.refraction-element-dpbtn01' ) ).paddingTop );
		check( 'advanced', 'Advanced > Padding on a module widget applies to the element itself', '17px' === pad, pad );

		const country = () => p.evaluate( () => {
			const el = document.querySelector( '.refraction-element-dpcty01' );
			return { nodes: el.querySelectorAll( '*' ).length, items: el.querySelectorAll( '.rfb-cp-option' ).length, value: el.querySelector( 'select' ).value, text: el.querySelector( '.rfb-cp-text' )?.textContent };
		} );
		const closed = await country();
		check( 'country', 'the Country field starts without its list of countries (built on first open)', 0 === closed.items && closed.nodes < 400, JSON.stringify( closed ) );
		await p.click( '.refraction-element-dpcty01 .rfb-cp-button' );
		await p.keyboard.type( 'Fran' );
		const opened = await country();
		check( 'country', 'opening it builds the list, and typing filters it', opened.items > 200 && await p.locator( '.refraction-element-dpcty01 .rfb-cp-option:not([hidden])' ).count() < 6, JSON.stringify( opened ) );
		await p.keyboard.press( 'Enter' );
		const picked = await country();
		check( 'country', 'picking a country fills the real select and the box', 'FR' === picked.value && /France/.test( picked.text || '' ), JSON.stringify( picked ) );

		// Phone.
		const ph = await browser.newContext( { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } );
		const t = await ph.newPage();
		t.on( 'pageerror', ( e ) => errors.push( 'phone: ' + e.message ) );
		await t.goto( partsUrl, { waitUntil: 'load' } );
		await sleep( 1000 );
		await t.tap( '.refraction-element-dpcty01 .rfb-cp-button' );
		await sleep( 300 );
		const fits = await t.evaluate( () => {
			const r = document.querySelector( '.refraction-element-dpcty01 .rfb-cp-pop' ).getBoundingClientRect();
			return { left: r.left, right: r.right, width: innerWidth, wide: document.documentElement.scrollWidth > innerWidth, items: document.querySelectorAll( '.rfb-cp-option' ).length };
		} );
		check( 'phone', 'a tap opens the country list, which fits the screen', fits.items > 200 && fits.left >= 0 && fits.right <= fits.width + 1 && ! fits.wide, JSON.stringify( fits ) );
		await ph.close();

		check( 'site', 'no JavaScript errors', ! errors.length, errors.slice( 0, 4 ).join( ' | ' ) );
		const php = logTail( logStart ).split( '\n' ).filter( ( l ) => /PHP (Fatal|Warning|Parse)/.test( l ) );
		check( 'site', 'no PHP errors', ! php.length, php.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( err ) => {
	console.error( err );
	process.exit( 1 );
} );

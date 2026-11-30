#!/usr/bin/env node
/**
 * Settings on the right tab (0.152.0-foundation.1), SQLite test site, Chromium.
 * - Every element has one Style > Reveal animation section (the Reveal effects and the classic entrance) and
 *   Style > Hover animation; the Advanced tab no longer has Reveal, Motion Effects or Hover animation.
 * - A widget's own entrance (Before and After, Pin Board, Chart, Dynamic Container) opens that section, under the
 *   widget's name, and is no longer on its Content tab.
 * - Edit Mode: choosing them in the panel plays them in the preview at once.
 * - animejs is one shared file (vendors-anime), loaded only on pages that animate.
 *
 * Usage: node scripts/check-settings-tabs.mjs [--site /tmp/rf-tabs-site] [--port 8971] [--shots /tmp/settings-tabs-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-tabs-site' );
const PORT = arg( 'port', '8971' );
const SHOTS = arg( 'shots', '/tmp/settings-tabs-shots' );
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
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
	return { id, url: `${ BASE }/?page_id=${ id }` };
}

const box = ( id, elements, settings = {} ) => ( { id, elType: 'container', settings: { content_width: 'boxed', boxed_width: { unit: 'px', size: 700 }, ...settings }, elements } );
const widget = ( id, widgetType, settings = {} ) => ( { id, elType: 'widget', widgetType, settings, elements: [] } );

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
		const plain = page( 'Plain text', [ box( 'stbx000', [ widget( 'sthd000', 'heading', { title: 'Nothing moves here' } ) ] ) ] );
		const demo = page( 'Settings tabs', [
			box( 'stbx001', [
				widget( 'sthd001', 'heading', { title: 'A heading' } ),
				widget( 'stbt001', 'button', { text: 'A button' } ),
				widget( 'stib001', 'icon-box', { title_text: 'An icon box' } ),
			], { flex_direction: 'column', flex_align_items: 'center' } ),
			box( 'stbx002', [ widget( 'stba001', 'refraction-before-after', { ratio: '3 / 2' } ) ] ),
			box( 'stbx003', [ widget( 'stpb001', 'refraction-pin-board' ) ] ),
			box( 'stbx004', [ widget( 'stch001', 'refraction-chart' ) ] ),
		] );

		// ---------------------------------------------------------------- the site: one shared animejs
		const site = await ( await browser.newContext( { viewport: { width: 1200, height: 900 } } ) ).newPage();
		site.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
		await site.goto( plain.url, { waitUntil: 'load' } );
		const plainScripts = await site.$$eval( 'script[src]', ( s ) => s.map( ( x ) => x.src ).filter( ( u ) => /vendors-anime|hover-motion/.test( u ) ) );
		check( 'site', 'a page where nothing animates does not load animejs', 0 === plainScripts.length, plainScripts.join( ' ' ) );
		await site.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 800 );
		const shared = await site.evaluate( () => ( {
			files: [ ...document.querySelectorAll( 'script[src]' ) ].map( ( x ) => x.src ).filter( ( u ) => /vendors-anime/.test( u ) ).length,
			animate: typeof window.refractionVendors?.anime?.animate,
		} ) );
		check( 'site', 'a page with Before and After loads the one shared animejs file', 1 === shared.files && 'function' === shared.animate, JSON.stringify( shared ) );

		// ---------------------------------------------------------------- the panel
		const ed = await ( await browser.newContext( { viewport: { width: 1500, height: 1000 } } ) ).newPage();
		ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'editor: ' + e.message ) );
		await ed.goto( `${ BASE }/wp-login.php` );
		await ed.fill( '#user_login', 'admin' );
		await ed.fill( '#user_pass', 'admin' );
		await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ demo.id }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
		await sleep( 3000 );
		const pv = ed.frameLocator( '#refraction-preview-iframe' );

		const select = async ( id ) => {
			await ed.evaluate( ( el ) => $e.run( 'document/elements/select', { container: refraction.getContainer( el ) } ), id );
			await sleep( 700 );
		};
		const tab = async ( name ) => {
			await ed.click( `.refraction-panel-navigation-tab.refraction-tab-control-${ name }` );
			await sleep( 500 );
		};
		const titles = () => ed.$$eval( '.refraction-control-type-section .refraction-section-title', ( els ) => els.filter( ( e ) => e.offsetParent ).map( ( e ) => e.textContent.trim() ) );
		const openSection = async ( id ) => {
			// Open when the section's own settings show (the panel keeps the last opened section open).
			const open = await ed.evaluate( ( s ) => {
				const section = document.querySelector( `.refraction-control-${ s }` );
				let next = section && section.nextElementSibling;
				while ( next && next.classList.contains( 'refraction-hidden-control' ) ) {
					next = next.nextElementSibling;
				}
				return !! ( next && ! next.classList.contains( 'refraction-control-type-section' ) && next.offsetParent );
			}, id );
			if ( ! open ) {
				await ed.click( `.refraction-control-${ id }` );
				await sleep( 500 );
			}
		};
		// The ids of the visible controls of the open section, in panel order.
		const visibleControls = () => ed.$$eval( '#refraction-controls .refraction-control', ( els ) => els.filter( ( e ) => e.offsetParent && ! e.classList.contains( 'refraction-control-type-section' ) ).map( ( e ) => ( [ ...e.classList ].find( ( c ) => /^refraction-control-(?!type-|separator|responsive|label|dynamic|alert)/.test( c ) && ! /refraction-control-(field|content|title|input|tag|label-block)/.test( c ) ) || '' ).replace( 'refraction-control-', '' ) ) );

		const elements = [
			[ 'heading', 'sthd001' ],
			[ 'button', 'stbt001' ],
			[ 'container', 'stbx001' ],
			[ 'Before and After', 'stba001' ],
			[ 'Pin Board', 'stpb001' ],
			[ 'Chart', 'stch001' ],
		];

		for ( const [ name, id ] of elements ) {
			await select( id );
			await tab( 'style' );
			const style = await titles();
			await tab( 'advanced' );
			const advanced = await titles();
			check( name, 'Style has one Reveal animation section and a Hover animation section', 1 === style.filter( ( t ) => 'Reveal animation' === t ).length && style.includes( 'Hover animation' ), style.join( '|' ) );
			check( name, 'Advanced has no Reveal, Motion Effects or Hover animation (and keeps Scrolling Effects)', ! advanced.some( ( t ) => [ 'Reveal', 'Reveal animation', 'Motion Effects', 'Hover animation' ].includes( t ) ) && advanced.includes( 'Scrolling Effects' ), advanced.join( '|' ) );
		}

		// The widget's own entrance opens the shared section.
		const own = [
			[ 'Before and After', 'stba001', 'intro' ],
			[ 'Pin Board', 'stpb001', 'reveal' ],
			[ 'Chart', 'stch001', 'animate' ],
		];

		for ( const [ name, id, control ] of own ) {
			await select( id );
			await tab( 'content' );
			const content = await ed.evaluate( ( c ) => !! [ ...document.querySelectorAll( `.refraction-control-${ c }` ) ].find( ( e ) => e.offsetParent ), control );
			await tab( 'style' );
			await openSection( 'section_effects' );
			const order = await visibleControls();
			const at = ( c ) => order.indexOf( c );
			const heading = await ed.evaluate( () => document.querySelector( '.refraction-control-rf_own_reveal_heading .refraction-control-title' )?.textContent.trim() );
			check( name, `its own entrance (${ control }) is off the Content tab`, ! content );
			check( name, 'Reveal animation: the widget\'s own entrance under its name, then Reveal, then the classic entrance', 0 === at( 'rf_own_reveal_heading' ) && at( control ) > 0 && at( control ) < at( 'rf_reveal_heading' ) && at( 'rf_reveal_heading' ) < at( 'rf_reveal' ) && at( 'rf_reveal' ) < at( 'rf_entrance_heading' ) && at( 'rf_entrance_heading' ) < at( '_animation' ) && name === heading, `${ heading } / ${ order.join( ' ' ) }` );
			if ( 'stba001' === id ) {
				await ed.screenshot( { path: join( SHOTS, 'before-after-reveal-section.png' ) } );
			}
		}

		// A heading has no entrance of its own: the section starts with Reveal.
		await select( 'sthd001' );
		await tab( 'style' );
		await openSection( 'section_effects' );
		const plainOrder = await visibleControls();
		check( 'heading', 'Reveal animation starts with Reveal, the classic entrance below it', 0 === plainOrder.indexOf( 'rf_reveal_heading' ) && plainOrder.indexOf( 'rf_reveal' ) < plainOrder.indexOf( '_animation' ) && ! plainOrder.includes( 'rf_own_reveal_heading' ), plainOrder.join( ' ' ) );
		await ed.screenshot( { path: join( SHOTS, 'heading-style-tab.png' ) } );

		// ---------------------------------------------------------------- Edit Mode: chosen in the panel, played at once
		await select( 'stba001' );
		await tab( 'style' );
		await openSection( 'section_effects' );
		await pv.locator( '.refraction-element-stba001' ).evaluate( ( n ) => n.scrollIntoView( { block: 'center' } ) );
		await ed.selectOption( '.refraction-control-intro select', 'reveal' );
		const samples = [];
		for ( let i = 0; i < 12; i++ ) {
			await sleep( 150 );
			samples.push( Number( await pv.locator( '.refraction-element-stba001 .rf-ba__handle' ).getAttribute( 'aria-valuenow' ).catch( () => -1 ) ) );
		}
		check( 'edit mode', 'Before and After: "Reveal" chosen on the Style tab plays in the preview (from Before back to its start)', samples.some( ( v ) => v > 60 ) && 50 === samples[ samples.length - 1 ], samples.join( ' ' ) );

		await select( 'stbt001' );
		await tab( 'style' );
		await openSection( 'section_rf_hover_motion' );
		const target = pv.locator( '.refraction-element-stbt001 .refraction-button' );
		await ed.selectOption( '.refraction-control-rf_hover_fx select', 'pop' );
		const moved = [];
		for ( let i = 0; i < 8; i++ ) {
			await sleep( 60 );
			moved.push( await target.evaluate( ( n ) => getComputedStyle( n ).transform ) );
		}
		check( 'edit mode', 'Button: Hover animation chosen on the Style tab plays once in the preview', moved.some( ( t ) => 'none' !== t && 'matrix(1, 0, 0, 1, 0, 0)' !== t ), moved.join( ' | ' ) );
		await ed.screenshot( { path: join( SHOTS, 'button-hover-animation.png' ) } );

		// One Hover animation section: the classic CSS effect (Grow, Float...) is shown in it, not in the widget's own style.
		const hoverPlaces = async ( id ) => {
			await select( id );
			await tab( 'style' );
			const outside = await ed.evaluate( () => [ ...document.querySelectorAll( '#refraction-controls .refraction-control-type-hover_animation' ) ].length );
			await openSection( 'section_rf_hover_motion' );
			const order = await visibleControls();
			const labels = await ed.evaluate( () => [ ...document.querySelectorAll( '#refraction-controls .refraction-control-type-hover_animation' ) ].filter( ( x ) => x.offsetParent ).map( ( x ) => x.querySelector( '.refraction-control-title' )?.textContent.trim() ) );
			return { outside, order, labels };
		};
		let hp = await hoverPlaces( 'stbt001' );
		check( 'hover', 'Button: one Hover animation section, the classic effect at its top (Quick effect), then the animejs animations', 0 === hp.order.indexOf( 'rf_quick_hover_heading' ) && 1 === hp.order.indexOf( 'hover_animation' ) && hp.order.indexOf( 'rf_hover_fx' ) > 1 && 1 === hp.labels.length, JSON.stringify( hp ) );
		await ed.selectOption( '.refraction-control-hover_animation select', 'grow' );
		await sleep( 1200 );
		const grown = await pv.locator( '.refraction-element-stbt001 .refraction-button' ).evaluate( ( n ) => n.classList.contains( 'refraction-animation-grow' ) );
		check( 'hover', 'Button: the classic effect chosen there shows in the preview at once', grown );
		await ed.screenshot( { path: join( SHOTS, 'button-hover-section.png' ) } );
		await select( 'stbt001' );
		await tab( 'style' );
		await openSection( 'section_style' );
		const inStyle = await ed.evaluate( () => [ ...document.querySelectorAll( '.refraction-control-hover_animation' ) ].some( ( x ) => x.offsetParent ) );
		check( 'hover', 'Button: Style > Button no longer has its own Hover Animation', ! inStyle );
		hp = await hoverPlaces( 'stib001' );
		check( 'hover', 'Icon Box: both classic effects (icon and box) are in Hover animation, named by their part', 2 === hp.labels.length && 2 === new Set( hp.labels ).size, JSON.stringify( hp.labels ) );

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

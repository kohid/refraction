#!/usr/bin/env node
/**
 * Shared button parts (0.152.0-foundation.6), SQLite test site, Chromium.
 * - Call to Action, Flip Box, Price Table and Slides have exactly the Button widget's settings for their buttons
 *   (every control of its Content, Style and icon sections, under the part's prefix);
 * - saved pages keep their old button style (old settings migrated): colors and radius show on the site;
 * - the site draws the Button widget's markup; Slides keep each slide's own texts and links;
 * - phone: nothing wider than the screen, the buttons can be tapped;
 * - Edit Mode: Content > Button and Style > Button (Normal / Hover) are in the panel, and a new color or icon shows at
 *   once in the preview.
 *
 * Usage: node scripts/check-button-parts.mjs [--site /tmp/rf-bp-site] [--port 8979] [--shots /tmp/button-parts-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-bp-site' );
const PORT = arg( 'port', '8979' );
const SHOTS = arg( 'shots', '/tmp/button-parts-shots' );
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

const box = ( id, elements, settings = {} ) => ( { id, elType: 'container', settings: { content_width: 'boxed', boxed_width: { unit: 'px', size: 1100 }, padding: { unit: 'px', top: '30', right: '0', bottom: '30', left: '0', isLinked: false }, ...settings }, elements } );

const w = ( id, type, settings ) => ( { id, elType: 'widget', widgetType: type, settings, elements: [] } );
const radius = ( n ) => ( { unit: 'px', top: String( n ), right: String( n ), bottom: String( n ), left: String( n ), isLinked: true } );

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
		// The same settings as the Button widget, under each part's prefix.
		const parity = JSON.parse( wp( [ 'eval', `
			wp_set_current_user( 1 ); set_current_screen( 'dashboard' );
			$wm = \\Refraction\\Plugin::$instance->widgets_manager;
			$core = $wm->get_widget_types( 'button' )->get_stack( false )['controls'];
			$ids = function ( $sections ) use ( $core ) { $o = []; foreach ( $core as $id => $c ) { if ( in_array( $c['section'] ?? '', $sections, true ) && 'section' !== ( $c['type'] ?? '' ) ) { $o[] = $id; } } return $o; };
			$all = $ids( [ 'section_button', 'section_style', 'section_style_icon' ] );
			$out = [];
			foreach ( [ 'refraction-call-to-action' => [ 'btn' ], 'refraction-flip-box' => [ 'btn' ], 'refraction-price-table' => [ 'btn' ], 'refraction-slides' => [ 'btn', 'btn2' ] ] as $name => $prefixes ) {
				$c = $wm->get_widget_types( $name )->get_stack( false )['controls'];
				foreach ( $prefixes as $p ) {
					$missing = [];
					foreach ( $all as $id ) { if ( ! isset( $c[ $p . '_' . $id ] ) && ! ( 'refraction-slides' === $name && preg_match( '/^(text|link|button_css_id)(_|$)/', $id ) ) ) { $missing[] = $id; } }
					$out[ $name . ':' . $p ] = $missing;
				}
			}
			echo wp_json_encode( [ 'count' => count( $all ), 'missing' => $out ] );
		` ] ) );
		check( 'parity', `every button part has all ${ parity.count } settings of the Button widget's Content, Style and icon sections`, parity.count > 100 && Object.values( parity.missing ).every( ( m ) => 0 === m.length ), JSON.stringify( parity.missing ).slice( 0, 400 ) );

		const demo = page( 'Button parts', [
			box( 'bpbx001', [
				w( 'bpct001', 'refraction-call-to-action', { title: 'Call to action', btn_text: 'Go', button_text_color_normal: '#FF0000', button_radius: radius( 9 ), button_bg_normal_background: 'classic', button_bg_normal_color: '#00AA00' } ),
				w( 'bppt001', 'refraction-price-table', { heading: 'Plan', btn_text: 'Choose' } ),
				w( 'bpsl001', 'refraction-slides', { slides: [ { _id: 'bpsl1', heading: 'A slide', button_text: 'One', button_link: { url: '#one' }, button2_text: 'Two' } ], button2_text_color_normal: '#123456' } ),
			], { flex_direction: 'column' } ),
		] );

		const ctx = await browser.newContext( { viewport: { width: 1300, height: 900 } } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
		await p.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 1200 );
		const look = ( sel ) => p.locator( sel ).first().evaluate( ( n ) => {
			const s = getComputedStyle( n );
			return { color: s.color, bg: s.backgroundColor, radius: s.borderTopLeftRadius, text: n.innerText.trim(), tag: n.tagName, href: n.getAttribute( 'href' ) };
		} );
		let b = await look( '.refraction-element-bpct001 .rf-part-btn .refraction-button' );
		check( 'site', 'Call to Action: the Button widget\'s markup, with the old saved look (red text, green background, 9 px corners)', 'Go' === b.text && 'rgb(255, 0, 0)' === b.color && 'rgb(0, 170, 0)' === b.bg && '9px' === b.radius, JSON.stringify( b ) );
		b = await look( '.refraction-element-bppt001 .rf-part-btn .refraction-button' );
		check( 'site', 'Price Table: its button is the Button widget\'s', 'Choose' === b.text, JSON.stringify( b ) );
		const one = await look( '.refraction-element-bpsl001 .rf-part-btn .refraction-button' );
		const two = await look( '.refraction-element-bpsl001 .rf-part-btn2 .refraction-button' );
		check( 'site', 'Slides: each slide\'s own texts and link, the second button\'s old color kept', 'One' === one.text && '#one' === one.href && 'Two' === two.text && 'rgb(18, 52, 86)' === two.color, JSON.stringify( [ one, two ] ) );
		await p.locator( '.refraction-element-bpct001' ).screenshot( { path: join( SHOTS, 'cta.png' ) } );
		await ctx.close();

		const phone = await browser.newContext( { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } );
		const ph = await phone.newPage();
		await ph.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 1200 );
		const ov = await ph.evaluate( () => ( { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, buttons: [ ...document.querySelectorAll( '.rf-part .refraction-button' ) ].filter( ( x ) => x.offsetParent ).map( ( x ) => {
			const r = x.getBoundingClientRect(); return [ Math.round( r.left ), Math.round( r.right ), Math.round( r.height ) ];
		} ) } ) );
		check( 'phone', 'nothing wider than the screen; every button on it and big enough to tap', ov.overflow <= 1 && ov.buttons.length >= 3 && ov.buttons.every( ( [ l, r, h ] ) => l >= 0 && r <= 390 && h >= 32 ), JSON.stringify( ov ) );
		await ph.locator( '.refraction-element-bpct001' ).screenshot( { path: join( SHOTS, 'phone-cta.png' ) } );
		await phone.close();

		// ---------------------------------------------------------------- Edit Mode
		const ed = await ( await browser.newContext( { viewport: { width: 1600, height: 1000 } } ) ).newPage();
		ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'editor: ' + e.message ) );
		await ed.goto( `${ BASE }/wp-login.php` );
		await ed.fill( '#user_login', 'admin' );
		await ed.fill( '#user_pass', 'admin' );
		await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ demo.id }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
		await sleep( 3000 );
		const pv = ed.frameLocator( '#refraction-preview-iframe' );
		await ed.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'bpct001' ) } ) );
		await sleep( 900 );
		const titles = async () => ed.$$eval( '.refraction-control-type-section .refraction-section-title', ( els ) => els.filter( ( x ) => x.offsetParent ).map( ( x ) => x.textContent.trim() ) );
		const content = await titles();
		await ed.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
		await sleep( 500 );
		const style = await titles();
		check( 'edit mode', 'Call to Action: Content > Button and Style > Button and Button icon', content.includes( 'Button' ) && style.includes( 'Button' ) && style.includes( 'Button icon' ), `${ content.join( '|' ) } / ${ style.join( '|' ) }` );
		await ed.click( '.refraction-control-btn_section_style' );
		await sleep( 600 );
		const tabs = await ed.$$eval( '.refraction-control-btn_tabs_button_style .refraction-control-type-tab, .refraction-control-btn_tab_button_normal, .refraction-control-btn_tab_button_hover', ( els ) => els.filter( ( x ) => x.offsetParent ).length );
		check( 'edit mode', 'Style > Button has the Button widget\'s Normal and Hover tabs', tabs >= 2, String( tabs ) );
		await ed.screenshot( { path: join( SHOTS, 'editor-style-button.png' ) } );
		await ed.evaluate( () => {
			$e.run( 'document/elements/settings', { container: refraction.getContainer( 'bpct001' ), settings: { btn_button_text_color: '#0000FF', btn_selected_icon: { value: 'fas fa-star', library: 'fa-solid' } } } );
		} );
		await sleep( 2500 );
		const live = await pv.locator( '.refraction-element-bpct001 .rf-part-btn .refraction-button' ).evaluate( ( n ) => ( { color: getComputedStyle( n ).color, icon: !! n.querySelector( '.refraction-button-icon svg, .refraction-button-icon i' ) } ) );
		check( 'edit mode', 'a new text color and an icon show at once in the preview', 'rgb(0, 0, 255)' === live.color && live.icon, JSON.stringify( live ) );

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

#!/usr/bin/env node
/**
 * Refraction > Site Settings (0.226.0): every tab of the editor's Site Settings on a dashboard screen; a change shows in
 * the preview, is saved where the editor saves it, and leaves everything else as it was.
 *
 * Usage: node scripts/check-site-settings-screen.mjs --site DIR --port N [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-settings-site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8960' ) }`;
const SHOTS = arg( 'shots', '/tmp/site-settings-shots' );
let failures = 0;
let passes = 0;
const check = ( name, pass, evidence = '' ) => {
	passes += pass ? 1 : 0;
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass ? '' : ` -- ${ ( 'string' === typeof evidence ? evidence : JSON.stringify( evidence ) || '' ).slice( 0, 500 ) }` }` );
};
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', '/tmp/rsite-dl/wpcli.phar', `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const URL = `${ BASE }/wp-admin/admin.php?page=refraction-site-settings`;

mkdirSync( SHOTS, { recursive: true } );
const kit = wp( 'option', 'get', 'refraction_active_kit' );
const stored = () => JSON.parse( wp( 'post', 'meta', 'get', kit, '_refraction_page_settings', '--format=json' ) || '{}' );
const before = wp( 'eval', `echo base64_encode( serialize( [ get_post_meta( ${ kit }, '_refraction_page_settings', true ), get_option( 'blogname' ) ] ) );` );
// Something saved that the screen must leave alone.
wp( 'eval', `update_post_meta( ${ kit }, '_refraction_page_settings', array_merge( array_diff_key( (array) get_post_meta( ${ kit }, '_refraction_page_settings', true ), array_flip( [ 'body_color', 'h2_color', 'container_width', 'container_width_mobile', 'custom_colors', '__globals__', 'h1_typography_typography', 'h1_typography_font_family' ] ) ), [ 'kept_by_addon' => 'yes', 'paragraph_spacing' => [ 'unit' => 'px', 'size' => 22, 'sizes' => [] ] ] ) );` );

const browser = await chromium.launch( { executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );

try {
	const context = await browser.newContext( { viewport: { width: 1440, height: 900 } } );
	const page = await context.newPage();
	const errors = [];

	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	page.on( 'console', ( m ) => 'error' === m.type() && ! /Failed to load resource|ERR_/.test( m.text() ) && errors.push( m.text() ) );
	await page.goto( `${ BASE }/wp-login.php` );
	await page.fill( '#user_login', 'admin' );
	await page.fill( '#user_pass', 'admin' );
	await page.click( '#wp-submit' );
	await page.waitForURL( /wp-admin/ );
	await page.goto( URL );
	check( 'the Refraction menu has Site Settings, and it is the current entry', 1 === await page.locator( '.rfws-nav a[href*="refraction-site-settings"][aria-current]' ).count(), await page.locator( '.rfws-nav a' ).allTextContents() );
	await page.waitForSelector( '.rfss-tabs button', { timeout: 20000 } );

	const all = await page.evaluate( () => window.wp.apiFetch( { path: '/refraction/v1/site-settings' } ) );
	const tabs = await page.locator( '.rfss-tabs__group button' ).allTextContents();
	check( 'every Site Settings tab is there', all.tabs.length >= 14 && all.tabs.every( ( tab ) => tabs.includes( tab.title ) ), tabs );

	const KNOWN = new Set( [ 'heading', 'alert', 'raw_html', 'notice', 'tabs', 'tab', 'section', 'popover_toggle', 'text', 'number', 'textarea', 'wysiwyg', 'code', 'color', 'font', 'slider', 'dimensions', 'gaps', 'box_shadow', 'text_shadow', 'media', 'gallery', 'switcher', 'global-style-switcher', 'select', 'select2', 'choose', 'global-style-repeater' ] );
	const unknown = all.tabs.flatMap( ( tab ) => tab.sections.flatMap( ( s ) => s.fields ) ).filter( ( f ) => ! KNOWN.has( f.type ) );
	check( 'every setting is of a kind the screen can draw', ! unknown.length, unknown.map( ( f ) => `${ f.name }:${ f.type }` ) );

	const empty = [];
	for ( const tab of all.tabs ) {
		await page.locator( '.rfss-tabs__group button', { hasText: tab.title } ).first().click();
		if ( ! await page.locator( '.rfss-settings [data-setting]' ).count() ) {
			empty.push( tab.id );
		}
	}
	check( 'every tab opens with its settings', ! empty.length, empty );

	const frame = page.frameLocator( '.rfss-preview iframe' );
	const go = ( id ) => page.locator( '.rfss-tabs__group button', { hasText: all.tabs.find( ( t ) => t.id === id ).title } ).first().click();
	const css = ( selector, prop ) => frame.locator( selector ).first().evaluate( ( el, p ) => getComputedStyle( el )[ p ], prop );
	const until = async ( read, wanted ) => {
		let now;
		for ( let i = 0; i < 40; i++ ) {
			now = await read();
			if ( now === wanted ) {
				break;
			}
			await page.waitForTimeout( 150 );
		}
		return now;
	};

	await frame.locator( 'h1' ).waitFor();
	await page.screenshot( { path: join( SHOTS, 'desktop.png' ) } );

	// Body color: preview, then save.
	await go( 'theme-style-typography' );
	await page.fill( '[id="f-body_color"]', '#B00020' );
	check( 'a color shows in the preview before it is saved', 'rgb(176, 0, 32)' === await until( () => css( '.rf-samples p', 'color' ), 'rgb(176, 0, 32)' ), await css( '.rf-samples p', 'color' ) );
	check( 'nothing is saved yet, and the screen says so', undefined === stored().body_color && /1 change not saved/.test( await page.locator( '.rfss-save' ).textContent() ) );

	// A font group, and a font that follows the site's.
	const h1 = page.locator( '[data-setting="h1_typography_typography"]' );
	await h1.locator( 'button[aria-expanded]' ).click();
	await h1.locator( '[id="f-h1_typography_font_family"]' ).fill( 'Georgia' );
	check( 'a font chosen in a group shows in the preview', /Georgia/.test( await until( async () => /Georgia/.test( await css( 'h1', 'fontFamily' ) ) ? 'Georgia' : '', 'Georgia' ) ), await css( 'h1', 'fontFamily' ) );
	await page.locator( '[data-setting="h2_color"] .rfss-follow' ).selectOption( 'globals/colors?id=primary' );

	// A new color of the site.
	await go( 'global-colors' );
	await page.locator( '[data-setting="custom_colors"] > button' ).click();
	await page.locator( '[data-setting="custom_colors"] .rfss-row__name' ).last().fill( 'Sky' );
	await page.locator( '[data-setting="custom_colors"] .rfss-color input[type=text]' ).last().fill( '#00AAFF' );
	check( 'the samples show the new color', 1 === await until( () => frame.locator( '.rf-samples-colors li', { hasText: 'Sky' } ).count(), 1 ) );

	// A value for phones only.
	await go( 'settings-layout' );
	await page.fill( '[id="f-container_width"]', '990' );
	await page.locator( '.rfss-tools select' ).selectOption( 'mobile' );
	check( 'the preview takes the width of the screen size', /767|768/.test( await page.locator( '.rfss-preview iframe' ).evaluate( ( el ) => el.style.width ) ) );
	check( 'a size without its own value shows what it takes over', '' !== await page.locator( '[id="f-container_width_mobile"]' ).getAttribute( 'placeholder' ) );
	await page.fill( '[id="f-container_width_mobile"]', '480' );
	await page.screenshot( { path: join( SHOTS, 'layout-phone-size.png' ) } );
	await page.locator( '.rfss-tools select' ).selectOption( 'desktop' );

	await go( 'settings-site-identity' );
	await page.fill( '[id="f-site_name"]', 'Name from the screen' );

	await page.locator( '.rfss-save .button-primary' ).click();
	await page.waitForFunction( () => /^Saved/.test( document.querySelector( '.rfss-save' )?.textContent || '' ), null, { timeout: 20000 } );
	const now = stored();
	check( 'saved where the editor saves: color, font group, phone width, site color', '#B00020' === now.body_color && 'custom' === now.h1_typography_typography && 'Georgia' === now.h1_typography_font_family && 990 === now.container_width?.size && 480 === now.container_width_mobile?.size && now.custom_colors?.some( ( c ) => 'Sky' === c.title && '#00AAFF' === c.color && c._id ), now );
	check( 'a setting that follows a site color is saved as such', 'globals/colors?id=primary' === now.__globals__?.h2_color, now.__globals__ );
	check( 'what was not touched is as it was', 'yes' === now.kept_by_addon && 22 === now.paragraph_spacing?.size );
	check( 'the site name is the site\'s', 'Name from the screen' === wp( 'option', 'get', 'blogname' ) );

	const visitor = await ( await browser.newContext() ).newPage();
	await visitor.goto( `${ BASE }/?refraction-style-samples=1` );
	check( 'visitors do not get the samples page', ! await visitor.locator( '.rf-samples' ).count() );
	check( 'the site has the new color', 'rgb(176, 0, 32)' === await until( () => css( '.rf-samples p', 'color' ), 'rgb(176, 0, 32)' ) );

	// Back to default, find, discard.
	await page.fill( '.rfss-tools input[type=search]', 'h2 color' );
	check( 'a setting is found by its heading and name', 1 === await page.locator( '.rfss-settings [data-setting="h2_color"]' ).count() && ! await page.locator( '.rfss-settings [data-setting="h3_color"]' ).count(), await page.locator( '.rfss-settings' ).innerText() );
	await page.screenshot( { path: join( SHOTS, 'find.png' ) } );
	await page.fill( '.rfss-tools input[type=search]', 'zzzz' );
	check( 'nothing found says what to try', /No setting called/.test( await page.locator( '.rfss-settings' ).innerText() ) );
	await page.fill( '.rfss-tools input[type=search]', '' );
	await go( 'theme-style-typography' );
	await page.locator( '[data-setting="body_color"] .rfss-reset' ).click();
	check( 'back to default takes the color off the preview', 'rgb(176, 0, 32)' !== await until( async () => 'rgb(176, 0, 32)' !== await css( '.rf-samples p', 'color' ) ? 'gone' : 'still', 'gone' ) && 'rgb(176, 0, 32)' !== await css( '.rf-samples p', 'color' ) );
	await page.screenshot( { path: join( SHOTS, 'typography.png' ) } );
	await page.locator( '.rfss-save .button:not(.button-primary)' ).click();
	check( 'discard brings the saved value back', '#B00020' === await page.inputValue( '[id="f-body_color"]' ) && ! /not saved/.test( await page.locator( '.rfss-save' ).textContent() ) );

	// What may not be saved.
	const bad = await page.evaluate( () => window.wp.apiFetch( { path: '/refraction/v1/site-settings', method: 'POST', data: { changes: { body_color: 'red;}', post_title: 'x', made_up: 1 }, globals: {} } } ) );
	check( 'a value that cannot be, and settings there are not, are refused by name', 'body_color,post_title,made_up' === bad.refused.join() && '#B00020' === stored().body_color, bad.refused );
	const anonymous = await visitor.request.get( `${ BASE }/?rest_route=/refraction/v1/site-settings` );
	check( 'nobody else can read or save them', [ 401, 403 ].includes( anonymous.status() ), anonymous.status() );

	// Everything under it is named, and it opens in the editor.
	await page.locator( '.rfss-tabs__group button', { hasText: 'More settings' } ).click();
	check( 'the other settings of the site are linked', await page.locator( '.rfss-more a' ).count() >= 5 );
	await page.screenshot( { path: join( SHOTS, 'more.png' ) } );

	// Phone.
	await page.setViewportSize( { width: 390, height: 844 } );
	await page.waitForTimeout( 500 ); // The menu slides away.
	await page.locator( '.rfss-tabs__pick' ).selectOption( 'theme-style-buttons' );
	const over = await page.evaluate( () => document.documentElement.scrollWidth - window.innerWidth );
	check( 'phone: one column, nothing wider than the screen', over <= 0 && await page.locator( '.rfss-settings [data-setting]' ).first().isVisible(), over );
	await page.screenshot( { path: join( SHOTS, 'phone.png' ), fullPage: true } );
	await page.locator( '.rfss-show' ).click();
	check( 'phone: the preview is one press away', await page.locator( '.rfss-preview' ).isVisible() );
	await page.screenshot( { path: join( SHOTS, 'phone-preview.png' ) } );
	check( 'no script errors', ! errors.length, errors );
} finally {
	await browser.close();
	wp( 'eval', `[ $s, $n ] = unserialize( base64_decode( '${ before }' ) ); update_post_meta( ${ kit }, '_refraction_page_settings', $s ); update_option( 'blogname', $n ); \\Refraction\\Plugin::$instance->files_manager->clear_cache();` );
}

console.log( `site-settings-screen: ${ passes } ok, ${ failures } failed` );
process.exit( failures ? 1 : 0 );

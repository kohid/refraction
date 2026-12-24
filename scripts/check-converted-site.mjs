#!/usr/bin/env node
/**
 * Site Settings and uploads on a site moved from Elementor (0.178.2), SQLite test site, Chromium:
 * - Site Settings > Global Colors and Global Fonts: every row shows its colour (or font) and its name, not only its
 *   move and delete buttons (rows are built on demand since 0.76.0; these rows have no title to open).
 * - The globe list on a widget colour lists every global colour.
 * - Site Settings > Typography "Use as the default" on: the Body Text Color reaches a Text Editor widget, in Edit Mode
 *   and on the site (the default Global Colors step aside, as the Global Fonts already did).
 * - With unfiltered uploads on (what Elementor's "Enable Unfiltered File Uploads" becomes), an SVG goes into the
 *   Media Library from Media > Add New, and its script is taken out.
 * - Shape Mask > Uploaded > "Upload or manage" opens the shapes window, also when the editor script runs after the
 *   editor started (late-loading scripts).
 * Also: php wpcli.phar ... eval-file scripts/test-converted-site.php (the options brought over from Elementor).
 *
 * Usage: node scripts/check-converted-site.mjs --site DIR --port N [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-conv-site' );
const PORT = arg( 'port', '8971' );
const SHOTS = arg( 'shots', '/tmp/converted-site-shots' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	console.log( `${ pass ? 'ok   ' : 'FAIL ' } ${ area } / ${ name }${ pass ? '' : ' -- ' + evidence }` );
	failures += pass ? 0 : 1;
};
const wp = ( a ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', '/tmp/rsite-dl/wpcli.phar', `--path=${ WPDIR }`, '--allow-root', ...a ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const php = ( code ) => wp( [ 'eval', code ] );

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

function page( title, elements ) {
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	return id;
}

async function main() {
	mkdirSync( SHOTS, { recursive: true } );

	// A kit like a converted one: system colours, many custom colours, Typography as the default, a Body Text Color.
	// The kit as it was, put back at the end (other checks share the site).
	const kitBefore = php( "echo wp_json_encode( get_post_meta( \\Refraction\\Plugin::$instance->kits_manager->get_active_id(), '_refraction_page_settings', true ) ?: [] );" );
	writeFileSync( join( SHOTS, 'kit-before.json' ), kitBefore );
	const colors = [ 'Elephant:#101047', 'Elephant Light:#546977', 'Blue Chill:#0E7490', 'Fuel Yellow:#F0A62F', 'Curious Blue:#29ABE1', 'Cinnabar:#CA2B92', 'Cinnabar Light:#EF8083', 'Cream:#F3F3F3', 'Transparent Yellow:#F4C06D52' ];
	php( `$k = \\Refraction\\Plugin::$instance->kits_manager->get_active_id(); $s = get_post_meta( $k, '_refraction_page_settings', true ) ?: [];
		$s['custom_colors'] = json_decode( '${ JSON.stringify( colors.map( ( c, i ) => ( { _id: 'cc' + i, title: c.split( ':' )[ 0 ], color: c.split( ':' )[ 1 ] } ) ) ) }', true );
		$s['theme_typography_default'] = 'yes'; $s['body_color'] = '#123456';
		update_post_meta( $k, '_refraction_page_settings', $s ); delete_option( 'refraction_disable_color_schemes' ); \\Refraction\\Plugin::$instance->files_manager->clear_cache();` );
	const pid = page( 'Converted site check', [ { id: 'cv00001', elType: 'container', settings: {}, elements: [ { id: 'cv00002', elType: 'widget', widgetType: 'text-editor', settings: { editor: '<p>Body text here</p>' }, elements: [] } ] } ] );
	php( "update_option( 'refraction_unfiltered_files_upload', '1' );" );

	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];
	try {
		const ctx = await browser.newContext( { viewport: { width: 1400, height: 950 } } );
		const e = await ctx.newPage();
		e.on( 'pageerror', ( x ) => ! /Transition was (skipped|aborted)/.test( x.message ) && errors.push( x.message ) );
		await e.goto( `${ BASE }/wp-login.php` );
		await e.fill( '#user_login', 'admin' );
		await e.fill( '#user_pass', 'admin' );
		await Promise.all( [ e.waitForURL( /wp-admin/ ), e.click( '#wp-submit' ) ] );

		// ---------------------------------------------------------------- the site: Body Text Color applies
		const site = await ctx.newPage();
		await site.goto( `${ BASE }/?page_id=${ pid }` );
		const siteColor = await site.$eval( '.refraction-widget-text-editor p', ( p ) => getComputedStyle( p ).color );
		check( 'theme style', 'Body Text Color reaches a Text Editor on the site ("Use as the default" on)', 'rgb(18, 52, 86)' === siteColor, siteColor );
		await site.setViewportSize( { width: 390, height: 844 } );
		await site.screenshot( { path: join( SHOTS, 'site-phone.png' ) } );
		await site.close();

		// ---------------------------------------------------------------- the editor
		await e.goto( `${ BASE }/wp-admin/post.php?post=${ pid }&action=refraction`, { waitUntil: 'domcontentloaded' } );
		await e.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 120000 } );
		await sleep( 2500 );
		const frame = e.frame( { name: 'refraction-preview-iframe' } );
		const editorColor = await frame.$eval( '.refraction-widget-text-editor p', ( p ) => getComputedStyle( p ).color );
		check( 'theme style', 'Body Text Color reaches the Text Editor in Edit Mode', 'rgb(18, 52, 86)' === editorColor, editorColor );

		// Late-loading script: the Organic FX listeners are attached although the script runs after refraction/init.
		const lateOk = await e.evaluate( async () => {
			let fired = false;
			const src = [ ...document.scripts ].find( ( s ) => /organic-fx-editor/.test( s.src ) )?.src;
			window.refraction.channels.editor.off( 'refraction:organicLibrary:rf_mask_mine' );
			if ( ! src ) {
				return 'no script';
			}
			const s = document.createElement( 'script' );
			s.src = src + '&late=1';
			await new Promise( ( ok ) => {
				s.onload = ok;
				document.head.appendChild( s );
			} );
			window.refraction.channels.editor.trigger( 'refraction:organicLibrary:rf_mask_mine', null );
			fired = !! document.querySelector( '[aria-labelledby=rf-lib-title]' );
			document.dispatchEvent( new KeyboardEvent( 'keydown', { key: 'Escape', bubbles: true } ) );
			return fired;
		} );
		check( 'organic fx', 'a late-loaded editor script still opens the shapes window', true === lateOk, String( lateOk ) );

		// Shape Mask > Uploaded > Upload or manage, from the panel.
		await e.evaluate( () => {
			const c = window.refraction.documents.getCurrent().container.children[ 0 ];
			$e.run( 'document/elements/settings', { container: c, settings: { rf_mask_source: 'mine' } } );
			$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
		} );
		await sleep( 1200 );
		await e.locator( '.refraction-tab-control-style' ).first().click();
		await sleep( 800 );
		await e.locator( '.refraction-control-type-section', { hasText: 'Shape Mask' } ).first().locator( '.refraction-panel-heading' ).first().click();
		await sleep( 800 );
		await e.locator( '.refraction-control-rf_mask_mine_upload button' ).click();
		await sleep( 800 );
		check( 'organic fx', 'Shape Mask "Upload or manage" opens the shapes window', 1 === await e.locator( '[aria-labelledby=rf-lib-title]' ).count() );
		await e.keyboard.press( 'Escape' );

		// The globe list on a widget colour: every global colour.
		await e.evaluate( () => {
			const w = window.refraction.documents.getCurrent().container.children[ 0 ].children[ 0 ];
			$e.run( 'panel/editor/open', { model: w.model, view: w.view } );
		} );
		await sleep( 1200 );
		await e.locator( '.refraction-tab-control-style' ).first().click();
		await sleep( 800 );
		await e.locator( '.refraction-control-text_color .e-global__popover-toggle' ).click();
		await sleep( 1500 );
		const listed = await e.$$eval( '.e-global__preview-items-container .e-global__color-title', ( a ) => a.map( ( x ) => x.textContent ) );
		check( 'globals', 'the globe list shows every global colour (4 system + 9 custom)', 13 === listed.length && listed.includes( 'Transparent Yellow' ), listed.join( ', ' ) );

		// Site Settings > Global Colors and Global Fonts: rows show their fields.
		await e.evaluate( async () => {
			await $e.run( 'panel/global/open' );
		} );
		await sleep( 2500 );
		// The widget's list closes when its control goes (it stayed over Site Settings, with the colours it had then).
		const leftOpen = await e.$$eval( '.e-global__popover', ( p ) => p.filter( ( x ) => x.offsetParent || 'none' !== getComputedStyle( x ).display ).length );
		check( 'globals', 'the globe list closes when its panel is left', 0 === leftOpen, `${ leftOpen } still open` );
		await e.evaluate( () => $e.route( 'panel/global/global-colors' ) );
		await sleep( 2500 );
		const colorRows = await e.$$eval( '#refraction-panel .refraction-repeater-fields', ( rows ) => rows.map( ( r ) => ( { picker: !! r.querySelector( '.refraction-control-type-color' ), name: !! r.querySelector( 'input[data-setting="title"]' ) } ) ) );
		check( 'site settings', 'every Global Colors row shows its colour and its name', colorRows.length >= 13 && colorRows.every( ( r ) => r.picker && r.name ), JSON.stringify( colorRows.slice( 0, 3 ) ) + ` (${ colorRows.length } rows)` );
		await e.locator( '#refraction-panel' ).screenshot( { path: join( SHOTS, 'global-colors.png' ) } );
		await e.evaluate( () => $e.route( 'panel/global/global-typography' ) );
		await sleep( 2500 );
		const fontRows = await e.$$eval( '#refraction-panel .refraction-repeater-fields', ( rows ) => rows.map( ( r ) => !! r.querySelector( '.refraction-control-type-popover_toggle' ) && !! r.querySelector( 'input[data-setting="title"]' ) ) );
		check( 'site settings', 'every Global Fonts row shows its font and its name', fontRows.length >= 4 && fontRows.every( Boolean ), JSON.stringify( fontRows ) );
		await e.locator( '#refraction-panel' ).screenshot( { path: join( SHOTS, 'global-fonts.png' ) } );

		// ---------------------------------------------------------------- an SVG from Media > Add New
		const svgPath = join( SHOTS, 'badge.svg' );
		writeFileSync( svgPath, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><script>alert(1)</script><circle cx="5" cy="5" r="4" fill="#CA2B92"/></svg>' );
		await e.goto( `${ BASE }/wp-admin/media-new.php?browser-uploader` );
		await e.setInputFiles( '#async-upload', svgPath );
		await Promise.all( [ e.waitForLoadState( 'load' ), e.click( '#html-upload' ) ] );
		await sleep( 1000 );
		const att = php( "$a = get_posts( [ 'post_type' => 'attachment', 'post_mime_type' => 'image/svg+xml', 'numberposts' => 1 ] ); echo $a ? wp_json_encode( [ 'id' => $a[0]->ID, 'body' => file_get_contents( get_attached_file( $a[0]->ID ) ) ] ) : '';" );
		const svg = att ? JSON.parse( att ) : null;
		check( 'svg', 'an SVG goes into the Media Library from Media > Add New', !! svg, ( await e.locator( '.error, .notice-error' ).allTextContents() ).join( ' ' ) );
		check( 'svg', 'its script is taken out (sanitised)', !! svg && ! /<script/i.test( svg.body ) && /circle/.test( svg.body ), svg ? svg.body.slice( 0, 200 ) : '' );
		php( "update_option( 'refraction_unfiltered_files_upload', '' );" );
		await e.goto( `${ BASE }/wp-admin/media-new.php?browser-uploader` );
		await e.setInputFiles( '#async-upload', svgPath );
		await Promise.all( [ e.waitForLoadState( 'load' ), e.click( '#html-upload' ) ] );
		const refused = await e.content();
		check( 'svg', 'with unfiltered uploads off an SVG is refused', /not allowed|Sorry/i.test( refused ) );
		if ( svg ) {
			php( `wp_delete_attachment( ${ svg.id }, true );` );
		}

		check( 'errors', 'no page errors', 0 === errors.length, errors.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
		php( `$k = \\Refraction\\Plugin::$instance->kits_manager->get_active_id(); update_post_meta( $k, '_refraction_page_settings', json_decode( file_get_contents( '${ join( SHOTS, 'kit-before.json' ) }' ), true ) ); \\Refraction\\Plugin::$instance->files_manager->clear_cache();` );
		php( "update_option( 'refraction_unfiltered_files_upload', '' );" );
	}

	console.log( failures ? `\n${ failures } failed` : '\nall passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( x ) => {
	console.error( x );
	process.exit( 1 );
} );

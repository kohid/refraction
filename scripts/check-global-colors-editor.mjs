#!/usr/bin/env node
/**
 * Global Colors and Fonts in Edit Mode, and Site Settings' fields (SQLite test site with a running server, Chromium):
 * - Site Settings says what is set: a font in words, a colour by its hex or its global name, nested rows too;
 * - a Global Color or Font added in Site Settings is offered in the globe list and can be used at once, before saving;
 * - leaving without saving forgets it; a colour bound after saving still draws; so does one bound while another tab opens the editor;
 * - opening the editor asks for no list of Global Colors, and the widgets' settings do not wait for a timer;
 * - a server error on the way in is tried again;
 * - the "Can't Edit?" notice does not count time spent in a background tab;
 * - the site shows the bound colours, desktop and phone.
 * The site's own Site Settings are put back at the end.
 *
 * Usage: node scripts/check-global-colors-editor.mjs --site DIR --port N [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-fresh3-site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8986' ) }`;
const SHOTS = arg( 'shots', '/tmp/global-colors-editor-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );

mkdirSync( SHOTS, { recursive: true } );

const browser = await chromium.launch( { executablePath: arg( 'chromium', '/opt/pw-browsers/chromium' ) } );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || '' === evidence ? '' : ` -- ${ String( 'string' === typeof evidence ? evidence : JSON.stringify( evidence ) ).slice( 0, 500 ) }` }` );
};
const php = ( code ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', WPCLI, `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', '--user=1', 'eval', code ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();

const elements = [ { id: 'gce0001', elType: 'container', settings: {}, elements: [
	{ id: 'gce0002', elType: 'widget', widgetType: 'heading', settings: { title: 'Bound heading' }, elements: [] },
	{ id: 'gce0003', elType: 'widget', widgetType: 'text-editor', settings: { editor: '<p>Words with <a href="#x">a link</a>.</p>' }, elements: [] },
] } ];
const pageId = php( `$kit = get_option( 'refraction_active_kit' ); update_option( 'rf_gce_backup', get_post_meta( $kit, '_refraction_page_settings', true ), false );
$s = (array) get_post_meta( $kit, '_refraction_page_settings', true );
$s['custom_colors'] = [ [ '_id' => 'gceaaaa', 'title' => 'Ocean', 'color' => '#0E7490' ] ];
$s['body_typography_typography'] = 'custom'; $s['body_typography_font_family'] = 'Montserrat'; $s['body_typography_font_size'] = [ 'unit' => 'px', 'size' => 18, 'sizes' => [] ]; $s['body_typography_font_weight'] = '600';
$s['body_color'] = '#334455'; $s['link_normal_color'] = ''; $s['__globals__'] = [ 'link_normal_color' => 'globals/colors?id=gceaaaa' ];
update_post_meta( $kit, '_refraction_page_settings', $s );
$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Global colors editor' ] ); update_post_meta( $id, '_refraction_edit_mode', 'builder' );
update_post_meta( $id, '_refraction_data', wp_slash( base64_decode( '${ Buffer.from( JSON.stringify( elements ) ).toString( 'base64' ) }' ) ) );
Refraction\\Plugin::$instance->files_manager->clear_cache(); echo $id;` );

try {
	const context = await browser.newContext( { viewport: { width: 1440, height: 900 } } );
	const page = await context.newPage();
	const errors = [];
	const T = ( ms ) => page.waitForTimeout( ms );
	const requests = [];

	page.on( 'pageerror', ( e ) => errors.push( e.stack ) );
	page.on( 'request', ( r ) => requests.push( decodeURIComponent( r.url() + ' ' + ( r.postData() || '' ) ) ) );
	await page.goto( `${ BASE }/wp-login.php` );
	await page.fill( '#user_login', 'admin' );
	await page.fill( '#user_pass', 'admin' );
	await page.click( '#wp-submit' );
	await page.waitForLoadState();

	// The two requests the opening waits for meet a server error once.
	const failed = new Set();

	await page.route( '**/admin-ajax.php', ( route ) => {
		const name = decodeURIComponent( route.request().postData() || '' ).match( /"action":"(get_widgets_config|get_document_config)"/ )?.[ 1 ];

		if ( ! name || failed.has( name ) ) {
			return route.continue();
		}

		failed.add( name );

		return route.fulfill( { status: 500, body: 'Internal Server Error' } );
	} );

	const editorUrl = `${ BASE }/wp-admin/post.php?post=${ pageId }&action=refraction`;

	await page.goto( editorUrl );
	await page.waitForFunction( () => window.refraction?.loaded && ! document.body.classList.contains( 'refraction-panel-loading' ) && ! jQuery( '#refraction-loading' ).is( ':visible' ), null, { timeout: 30000 } );
	check( 'opening', 'gets past a server error', failed.has( 'get_widgets_config' ) );
	check( 'opening', 'no request for the Global Colors and Fonts', ! requests.some( ( r ) => /refraction\/v1\/globals(\?|&| |$)/.test( r ) ), requests.filter( ( r ) => /v1\/globals/.test( r ) ) );
	check( 'opening', 'the widgets\' settings go in a request of their own', requests.some( ( r ) => 1 === ( r.match( /"action":"/g ) || [] ).length && /"action":"get_widgets_config"/.test( r ) ) );

	const color = ( selector, target = page ) => target.evaluate( ( s ) => {
		const doc = window.refraction?.$previewContents?.[ 0 ] || document;

		return doc.defaultView.getComputedStyle( doc.querySelector( s ) ).color;
	}, selector );
	const HEADING = '[data-id="gce0002"] .refraction-heading-title';
	const LINK = '[data-id="gce0003"] a';
	const bindHeading = ( colorId ) => page.evaluate( ( i ) => $e.run( 'document/globals/' + ( refraction.getContainer( 'gce0002' ).settings.get( '__globals__' )?.title_color ? 'settings' : 'enable' ), { container: refraction.getContainer( 'gce0002' ), settings: { title_color: `globals/colors?id=${ i }` } } ), colorId ).then( () => T( 500 ) );
	const siteSettings = async ( open ) => {
		await page.evaluate( ( o ) => $e.run( o ? 'panel/global/open' : 'panel/global/close' ).catch( () => {} ), open );
		await page.waitForFunction( ( o ) => ( 'kit' === refraction.documents.getCurrent()?.config.type ) === o, open, { timeout: 30000 } );
		await page.waitForFunction( () => ! document.body.classList.contains( 'refraction-panel-loading' ), null, { timeout: 30000 } );
		await T( 900 );
	};
	const tab = ( name ) => page.evaluate( ( n ) => $e.route( `panel/global/${ n }` ), name ).then( () => T( 900 ) );
	const word = ( control ) => page.evaluate( ( c ) => {
		const node = document.querySelector( `.refraction-control-${ c } [data-rf-val]` );

		return node ? node.dataset.rfVal : null;
	}, control );
	const add = async ( list, values ) => {
		await page.evaluate( ( name ) => $e.run( 'document/repeater/insert', { container: refraction.documents.getCurrent().container, name, model: { _id: 'custom_colors' === name ? 'gcebbbb' : 'gcecccc' } } ) && undefined, list );
		await T( 300 );
		await page.evaluate( ( [ name, v ] ) => {
			const kit = refraction.documents.getCurrent().container;
			const row = kit.repeaters[ name ].children[ kit.repeaters[ name ].children.length - 1 ];

			$e.run( 'document/elements/settings', { container: row, settings: v } );
		}, [ list, values ] );
		await T( 300 );
	};

	// ----- What Site Settings shows -----
	await siteSettings( true );
	check( 'opening', 'and so does Site Settings', failed.has( 'get_document_config' ) );
	await tab( 'theme-style-typography' );
	const bodyFont = await word( 'body_typography_typography' );
	check( 'fields', 'Typography says the font, size and weight', /Montserrat/.test( bodyFont ) && /18/.test( bodyFont ) && /600/.test( bodyFont ), bodyFont );
	check( 'fields', 'a colour says its hex', '#334455' === await word( 'body_color' ), await word( 'body_color' ) );
	check( 'fields', 'a bound colour says its global name', 'Ocean' === await word( 'link_normal_color' ), await word( 'link_normal_color' ) );
	await page.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.documents.getCurrent().container, settings: { body_typography_font_size: { unit: 'px', size: 21, sizes: [] } }, options: { external: true } } ) );
	await T( 500 );
	check( 'fields', 'the words follow a change at once', /21/.test( await word( 'body_typography_typography' ) ), await word( 'body_typography_typography' ) );
	await page.screenshot( { path: join( SHOTS, 'site-settings-typography.png' ) } );

	// ----- A colour and a font made in this visit -----
	await tab( 'global-colors' );
	await add( 'custom_colors', { title: 'Berry', color: '#7711AA' } );
	await page.screenshot( { path: join( SHOTS, 'site-settings-colors.png' ) } );
	await tab( 'global-typography' );
	await add( 'custom_typography', { title: 'Poster', typography_typography: 'custom', typography_font_size: { unit: 'px', size: 31, sizes: [] } } );
	const row = await page.evaluate( () => [ ...document.querySelectorAll( '.refraction-control-type-global-style-repeater [data-rf-val]' ) ].map( ( node ) => node.dataset.rfVal ).pop() );
	check( 'fields', 'a Global Fonts row says its font', /31/.test( row ), row );
	await page.screenshot( { path: join( SHOTS, 'site-settings-fonts.png' ) } );
	await tab( 'theme-style-typography' );
	await page.click( '.refraction-control-link_normal_color .e-global__popover-toggle' );
	await T( 700 );
	const berry = page.locator( '.e-global__preview-item[data-global-id="gcebbbb"]:visible' );
	const offered = await berry.count();
	check( 'new colour', 'is in the globe list before saving', 1 === offered && /Berry/.test( await berry.innerText().catch( () => '' ) ), offered );

	if ( offered ) {
		await berry.click();
		await T( 700 );
	}
	check( 'new colour', 'Link takes it at once in Edit Mode', 'rgb(119, 17, 170)' === await color( LINK ), await color( LINK ) );
	check( 'new colour', 'and the field says its name', 'Berry' === await word( 'link_normal_color' ), await word( 'link_normal_color' ) );
	await page.evaluate( () => $e.run( 'document/globals/settings', { container: refraction.documents.getCurrent().container, settings: { link_normal_color: 'globals/colors?id=gceaaaa' } } ) );
	await T( 500 );
	check( 'known colour', 'Link follows another choice', 'rgb(14, 116, 144)' === await color( LINK ), await color( LINK ) );
	const font = await page.evaluate( () => $e.data.getCache( $e.components.get( 'globals' ), 'globals/typography', { id: 'gcecccc' } ) );
	check( 'new font', 'can be used before saving', 'Poster' === font?.title && 31 === font?.value?.typography_font_size?.size, font );

	// ----- Leaving without saving -----
	const known = ( i ) => page.evaluate( ( x ) => !! $e.data.getCache( $e.components.get( 'globals' ), 'globals/colors', { id: x } ), i );
	await page.evaluate( () => $e.internal( 'document/save/set-is-modified', { status: false } ) );
	await siteSettings( false );
	check( 'left without saving', 'the colour is forgotten, the old one is not', ! await known( 'gcebbbb' ) && await known( 'gceaaaa' ) );

	// ----- Saved, then used on the page -----
	await siteSettings( true );
	await tab( 'global-colors' );
	await add( 'custom_colors', { title: 'Berry', color: '#7711AA' } );
	await page.evaluate( () => $e.run( 'document/globals/settings', { container: refraction.documents.getCurrent().container, settings: { link_normal_color: 'globals/colors?id=gcebbbb' } } ) );
	await page.evaluate( () => $e.run( 'document/save/update', { force: true } ).then( () => {} ) );
	check( 'saved', 'the colours are still known right after saving', await known( 'gcebbbb' ) && await known( 'gceaaaa' ) );
	await page.waitForFunction( () => ! refraction.documents.getCurrent().editor.isSaving, null, { timeout: 30000 } );
	await siteSettings( false );
	await bindHeading( 'gcebbbb' );
	check( 'saved', 'a heading takes the new colour in Edit Mode', 'rgb(119, 17, 170)' === await color( HEADING ), await color( HEADING ) );

	// ----- Another editor tab opens: it starts the shared list over -----
	const other = await context.newPage();
	await other.goto( `${ BASE }/wp-login.php?rf-gce=1` );
	await other.evaluate( () => [ 'e_globals', 'globals' ].forEach( ( k ) => localStorage.removeItem( k ) ) );
	await bindHeading( 'gceaaaa' );
	check( 'another tab', 'a bound colour still draws here', 'rgb(14, 116, 144)' === await color( HEADING ), await color( HEADING ) );
	await other.close();
	await bindHeading( 'gcebbbb' );
	await page.evaluate( () => $e.run( 'document/save/update', { force: true } ).then( () => {} ) );
	await T( 800 );
	await page.screenshot( { path: join( SHOTS, 'editor.png' ) } );

	// ----- The site -----
	for ( const [ name, width ] of [ [ 'desktop', 1280 ], [ 'phone', 390 ] ] ) {
		const site = await browser.newPage( { viewport: { width, height: 800 } } );

		await site.goto( `${ BASE }/?page_id=${ pageId }` );
		check( 'site', `${ name }: heading and link show the bound colour`, 'rgb(119, 17, 170)' === await color( HEADING, site ) && 'rgb(119, 17, 170)' === await color( LINK, site ), [ await color( HEADING, site ), await color( LINK, site ) ] );
		check( 'site', `${ name }: nothing wider than the screen`, await site.evaluate( () => document.documentElement.scrollWidth <= innerWidth ) );
		await site.screenshot( { path: join( SHOTS, `site-${ name }.png` ) } );
		await site.close();
	}

	// ----- The "Can't Edit?" notice in a background tab: the clock is moved on instead of waiting -----
	const notice = async ( hidden ) => {
		const tabPage = await context.newPage();

		await tabPage.clock.install();
		await tabPage.addInitScript( ( h ) => {
			window.rfHidden = h;
			Object.defineProperty( document, 'hidden', { get: () => window.rfHidden } );
			Object.defineProperty( document, 'visibilityState', { get: () => ( window.rfHidden ? 'hidden' : 'visible' ) } );
		}, hidden );
		// The page never arrives, so the loading screen stays.
		await tabPage.route( ( u ) => u.search.includes( 'refraction-preview' ), () => {} );
		await tabPage.goto( editorUrl, { waitUntil: 'domcontentloaded' } );
		await tabPage.clock.runFor( 40000 );
		const away = await tabPage.locator( '#refraction-try-safe-mode' ).isVisible();
		await tabPage.evaluate( () => {
			window.rfHidden = false;
			document.dispatchEvent( new Event( 'visibilitychange' ) );
		} );
		await tabPage.clock.runFor( 40000 );
		const back = await tabPage.locator( '#refraction-try-safe-mode' ).isVisible();
		await tabPage.close();

		return { away, back };
	};
	const [ inBackground, inFront ] = await Promise.all( [ notice( true ), notice( false ) ] );
	check( 'notice', 'not shown for time spent in another tab', ! inBackground.away, inBackground );
	check( 'notice', 'shown once 30 seconds were really waited', inBackground.back && inFront.away, [ inBackground, inFront ] );

	check( 'editor', 'no JavaScript errors', ! errors.length, errors );
} catch ( e ) {
	check( 'run', 'finished', false, e.stack );
	const open = browser.contexts()[ 0 ]?.pages()[ 0 ];
	await open?.screenshot( { path: join( SHOTS, 'stopped-here.png' ) } );
	console.log( await open?.evaluate( () => [ window.refraction?.loaded, document.body.className ].join( ' ' ) ).catch( () => '' ) );
} finally {
	await browser.close();
	php( `$kit = get_option( 'refraction_active_kit' ); update_post_meta( $kit, '_refraction_page_settings', get_option( 'rf_gce_backup' ) ); delete_option( 'rf_gce_backup' ); wp_delete_post( ${ pageId }, true ); Refraction\\Plugin::$instance->files_manager->clear_cache();` );
}

console.log( failures ? `\n${ failures } failed` : '\nAll passed' );
process.exit( failures ? 1 : 0 );

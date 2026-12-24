#!/usr/bin/env node
/**
 * Site Settings scope and the editor's panel (SQLite test site, Chromium):
 * - Buttons styles the Button widget only (not other buttons, such as a menu toggle); Images the Image widget only.
 * - Typography > "Use as the default": off, a Heading widget uses the Global Font; on, it follows Typography's H2.
 * - In the editor the panel sits at the right edge beside the page, once something is chosen; preview mode hides it.
 *
 * Usage: node scripts/check-site-settings.mjs [--site /tmp/rf-ss-site] [--port 8930] [--shots /tmp/site-settings-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-ss-site' );
const PORT = arg( 'port', '8930' );
const SHOTS = arg( 'shots', '/tmp/site-settings-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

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

function wp( args ) {
	try {
		return execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } );
	} catch ( e ) {
		throw new Error( `wp ${ args.join( ' ' ).slice( 0, 120 ) } failed: ${ String( e.stderr || e.message ).slice( 0, 600 ) }` );
	}
}
const php = ( code ) => wp( [ 'eval', code ] ).trim();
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

	const logStart = logSize();
	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];
	const watch = ( p ) => p.on( 'pageerror', ( e ) => ! /^Transition was (skipped|aborted)/.test( e.message ) && errors.push( `${ e.message } @ ${ p.url() }` ) );

	try {
		const kit = php( 'echo Refraction\\Plugin::$instance->kits_manager->get_active_id();' );
		const setKit = ( extra ) => {
			const file = join( SITE, 'kit-extra.php' );
			writeFileSync( file, `<?php $s = get_post_meta( ${ kit }, '_refraction_page_settings', true ); $s = is_array( $s ) ? $s : []; ${ extra } update_post_meta( ${ kit }, '_refraction_page_settings', $s ); Refraction\\Plugin::$instance->files_manager->clear_cache();` );
			wp( [ 'eval-file', file ] );
		};
		setKit( `$s['button_background_background'] = 'classic'; $s['button_background_color'] = '#E00000'; $s['button_border_radius'] = [ 'unit' => 'px', 'top' => '17', 'right' => '17', 'bottom' => '17', 'left' => '17', 'isLinked' => true ]; $s['image_border_radius'] = [ 'unit' => 'px', 'top' => '24', 'right' => '24', 'bottom' => '24', 'left' => '24', 'isLinked' => true ]; $s['h2_typography_typography'] = 'custom'; $s['h2_typography_font_family'] = 'Merriweather'; $s['system_typography'] = [ [ '_id' => 'primary', 'title' => 'Primary', 'typography_typography' => 'custom', 'typography_font_family' => 'Oswald' ] ];` );

		const image = Number( php( "$f = wp_tempnam( 'x.png' ); file_put_contents( $f, base64_decode( 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' ) ); $id = media_handle_sideload( [ 'name' => 'dot.png', 'tmp_name' => $f ], 0 ); echo (int) $id;" ) );
		const imageUrl = php( `echo wp_get_attachment_url( ${ image } );` );
		const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', '--post_title=Scope', '--porcelain' ] ).trim();
		const data = [ { id: 'c001', elType: 'container', isInner: false, settings: {}, elements: [
			{ id: 'b001', elType: 'widget', widgetType: 'button', settings: { text: 'Book now' }, elements: [] },
			{ id: 'x001', elType: 'widget', widgetType: 'html', settings: { html: `<button class="menu-toggle" type="button">Menu</button><input type="submit" value="Go"><img class="plain" src="${ imageUrl }" width="40" height="40" alt="">` }, elements: [] },
			{ id: 'i001', elType: 'widget', widgetType: 'image', settings: { image: { id: image, url: imageUrl }, image_size: 'full' }, elements: [] },
			{ id: 'h001', elType: 'widget', widgetType: 'heading', settings: { title: 'A heading', header_size: 'h2' }, elements: [] },
		] } ];
		for ( const [ k, v ] of [ [ '_refraction_edit_mode', 'builder' ], [ '_refraction_template_type', 'wp-page' ], [ '_refraction_data', JSON.stringify( data ) ] ] ) {
			wp( [ 'post', 'meta', 'update', id, k, v ] );
		}
		const url = `${ BASE }/?page_id=${ id }`;
		const look = async () => {
			const p = await ( await browser.newContext( { viewport: { width: 1200, height: 900 } } ) ).newPage();
			watch( p );
			await p.goto( url );
			const out = await p.evaluate( () => {
				const cs = ( sel ) => getComputedStyle( document.querySelector( sel ) );
				return {
					widgetButton: cs( '[data-id="b001"] .refraction-button' ).borderTopLeftRadius,
					widgetButtonBg: cs( '[data-id="b001"] .refraction-button' ).backgroundColor,
					menuToggle: cs( '.menu-toggle' ).backgroundColor + ' ' + cs( '.menu-toggle' ).borderTopLeftRadius,
					submit: cs( '[data-id="x001"] input[type="submit"]' ).backgroundColor + ' ' + cs( '[data-id="x001"] input[type="submit"]' ).borderTopLeftRadius,
					widgetImage: cs( '[data-id="i001"] img' ).borderTopLeftRadius,
					plainImage: cs( 'img.plain' ).borderTopLeftRadius,
					heading: cs( '[data-id="h001"] .refraction-heading-title' ).fontFamily.split( ',' )[ 0 ].replace( /"/g, '' ),
				};
			} );
			await p.screenshot( { path: join( SHOTS, 'scope.png' ), fullPage: true } );
			await p.context().close();
			return out;
		};
		const off = await look();
		check( 'buttons', 'Site Settings > Buttons styles the Button widget (its corners)', '17px' === off.widgetButton, off.widgetButton );
		check( 'buttons', 'and not other buttons (a menu toggle, a submit button)', ! /224, 0, 0|17px/.test( off.menuToggle + off.submit ), JSON.stringify( off ) );
		check( 'buttons', 'and its background, as before', 'rgb(224, 0, 0)' === off.widgetButtonBg, off.widgetButtonBg );
		check( 'images', 'Site Settings > Images styles the Image widget only', '24px' === off.widgetImage && '0px' === off.plainImage, JSON.stringify( off ) );
		check( 'typography', 'switch off: a Heading widget uses the Global Font (Primary)', 'Oswald' === off.heading, off.heading );

		setKit( "$s['theme_typography_default'] = 'yes';" );
		const on = await look();
		check( 'typography', 'switch on: the Heading widget follows Typography\'s H2', 'Merriweather' === on.heading, on.heading );
		const given = JSON.parse( JSON.stringify( data ) );
		given[ 0 ].elements[ 3 ].settings = { title: 'A heading', header_size: 'h2', typography_typography: 'custom', typography_font_family: 'Lora' };
		wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( given ) ] );
		php( 'Refraction\\Plugin::$instance->files_manager->clear_cache();' );
		const own = await look();
		check( 'typography', 'a widget given its own font keeps it', 'Lora' === own.heading, own.heading );
		wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( data ) ] );

		// ------------------------------------------------------------ Buttons > Use as the default
		// The stylesheets' order differs between themes and in the editor, so both orders are measured.
		const buttons = structuredClone( data );
		buttons[ 0 ].elements = [
			{ id: 'b001', elType: 'widget', widgetType: 'button', settings: { text: 'Plain' }, elements: [] },
			{ id: 'b002', elType: 'widget', widgetType: 'button', settings: { text: 'Own', background_color: '#0000FF', button_text_color: '#FFFF00', typography_typography: 'custom', typography_font_family: 'Lora' }, elements: [] },
			{ id: 'b003', elType: 'widget', widgetType: 'button', settings: { text: 'Global', __globals__: { background_color: 'globals/colors?id=primary' } }, elements: [] },
			{ id: 'b004', elType: 'widget', widgetType: 'button', settings: { text: 'Success', button_type: 'success' }, elements: [] },
			{ id: 'l001', elType: 'widget', widgetType: 'text-editor', settings: { editor: '<p><a href="#x">A link</a></p>' }, elements: [] },
		];
		wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( buttons ) ] );
		const readButtons = () => {
			const at = ( el ) => {
				const cs = getComputedStyle( el );
				return [ cs.backgroundColor, cs.color, cs.fontFamily.split( ',' )[ 0 ].replace( /"/g, '' ) ].join( ' ' );
			};
			const out = Object.fromEntries( [ 'b001', 'b002', 'b003', 'b004' ].map( ( b ) => [ b, at( document.querySelector( `[data-id="${ b }"] .refraction-button` ) ) ] ) );
			out.link = getComputedStyle( document.querySelector( '[data-id="l001"] a' ) ).color;
			return out;
		};
		const onSite = async ( last ) => {
			const p = await ( await browser.newContext( { viewport: { width: 390, height: 800 } } ) ).newPage();
			watch( p );
			await p.goto( url );
			await p.evaluate( ( [ which ] ) => {
				const sheet = document.querySelector( `#refraction-post-${ which }-css` );
				return new Promise( ( done ) => {
					sheet.addEventListener( 'load', done, { once: true } );
					document.body.append( sheet );
					setTimeout( done, 1500 );
				} );
			}, [ last ] );
			await p.waitForTimeout( 600 ); // Moving the stylesheet fades the colors.
			const out = await p.evaluate( readButtons );
			await p.hover( '[data-id="b001"] .refraction-button' );
			await p.waitForTimeout( 600 );
			out.hover = await p.evaluate( () => getComputedStyle( document.querySelector( '[data-id="b001"] .refraction-button' ) ).backgroundColor );
			await p.hover( '[data-id="b002"] .refraction-button' );
			await p.waitForTimeout( 600 );
			await p.context().close();
			return out;
		};
		setKit( "$s['theme_typography_default'] = ''; $s['button_typography_typography'] = 'custom'; $s['button_typography_font_family'] = 'Merriweather'; $s['link_normal_color'] = '#00AA00'; $s['button_hover_background_background'] = 'classic'; $s['button_hover_background_color'] = '#800080'; $s['system_colors'] = [ [ '_id' => 'primary', 'title' => 'Primary', 'color' => '#102030' ], [ '_id' => 'accent', 'title' => 'Accent', 'color' => '#405060' ] ]; $s['theme_buttons_default'] = '';" );
		const before = await onSite( id );
		check( 'buttons default', 'off: as before, a Button\'s Accent wins when its page\'s stylesheet loads last', before.b001.startsWith( 'rgb(64, 80, 96) rgb(0, 170, 0)' ), JSON.stringify( before ) );
		setKit( "$s['theme_buttons_default'] = 'yes';" );
		for ( const [ name, last ] of [ [ 'page', id ], [ 'site settings', kit ] ] ) {
			const got = await onSite( last );
			check( 'buttons default', `on, ${ name } stylesheet last: a plain Button takes the color and font of Buttons, not the Link color`, 'rgb(224, 0, 0) rgb(255, 255, 255) Merriweather' === got.b001, JSON.stringify( got ) );
			check( 'buttons default', `on, ${ name } stylesheet last: the Hover color too`, 'rgb(128, 0, 128)' === got.hover, got.hover );
			check( 'buttons default', `on, ${ name } stylesheet last: a Button keeps its own color, text color and font`, 'rgb(0, 0, 255) rgb(255, 255, 0) Lora' === got.b002, got.b002 );
			check( 'buttons default', `on, ${ name } stylesheet last: a Button keeps a Global Color picked for it`, got.b003.startsWith( 'rgb(16, 32, 48)' ), got.b003 );
			check( 'buttons default', `on, ${ name } stylesheet last: a Button of the Type Success keeps its green`, got.b004.startsWith( 'rgb(92, 184, 92)' ), got.b004 );
			check( 'buttons default', `on, ${ name } stylesheet last: links in text keep the Link color`, 'rgb(0, 170, 0)' === got.link, got.link );
		}

		// ------------------------------------------------------------ the panel
		const ctx = await browser.newContext( { viewport: { width: 1400, height: 900 } } );
		const p = await ctx.newPage();
		watch( p );
		await p.goto( `${ BASE }/wp-login.php` );
		await p.fill( '#user_login', 'admin' );
		await p.fill( '#user_pass', 'admin' );
		await Promise.all( [ p.waitForURL( /wp-admin/, { timeout: 120000 } ), p.click( '#wp-submit' ) ] );
		await p.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction` );
		await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 120000 } );
		await sleep( 2500 );
		const layout = await p.evaluate( () => {
			const r = ( sel ) => document.querySelector( sel ).getBoundingClientRect();
			const panel = document.querySelector( '#refraction-panel' );
			return { panel: [ Math.round( r( '#refraction-panel' ).left ), Math.round( r( '#refraction-panel' ).width ) ], preview: [ Math.round( r( '#refraction-preview' ).left ), Math.round( r( '#refraction-preview' ).width ) ], position: getComputedStyle( panel ).position, shadow: getComputedStyle( panel ).boxShadow, window: window.innerWidth, navigatorDocked: document.body.classList.contains( 'refraction-navigator-docked' ) };
		} );
		check( 'panel', 'the settings panel waits out of sight until something is chosen, the page takes the room', 0 === layout.panel[ 1 ] && layout.preview[ 1 ] > 1000, JSON.stringify( layout ) );

		await p.screenshot( { path: join( SHOTS, 'editor-floating-panel.png' ) } );
		await p.evaluate( () => refraction.changeEditMode( 'preview' ) );
		await sleep( 900 );
		const hidden = await p.evaluate( () => {
			const r = document.querySelector( '#refraction-panel' ).getBoundingClientRect();
			return 0 === Math.round( r.width ) || r.right <= 0 || r.left >= window.innerWidth;
		} );
		check( 'panel', 'nothing of the panel shows in preview mode', hidden );
		await p.evaluate( () => refraction.changeEditMode( 'edit' ) );
		await sleep( 900 );

		// Choosing an element shows the panel beside the page, at the right edge, the default.
		await p.evaluate( () => $e.run( 'document/elements/select', { container: refraction.documents.getCurrent().container.children[ 0 ] } ) );
		await sleep( 800 );
		const beside = await p.evaluate( () => {
			const panel = document.querySelector( '#refraction-panel' ).getBoundingClientRect();
			const preview = document.querySelector( '#refraction-preview' ).getBoundingClientRect();
			return { left: Math.round( panel.left ), right: Math.round( panel.right ), previewRight: Math.round( preview.right ), window: window.innerWidth };
		} );
		check( 'panel', 'an element\'s settings open at the right edge, beside the page', beside.right === beside.window && Math.abs( beside.left - beside.previewRight ) <= 1, JSON.stringify( beside ) );
		// Editor Preferences > Panel > Position: float over the page.
		wp( [ 'eval', "$u = get_user_by( 'login', 'admin' ); update_user_meta( $u->ID, 'refraction_preferences', [ 'panel_position' => 'float' ] );" ] );
		await p.reload();
		await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 120000 } );
		await sleep( 2500 );
		await p.evaluate( () => $e.run( 'document/elements/select', { container: refraction.documents.getCurrent().container.children[ 0 ] } ) );
		await sleep( 800 );
		const float = await p.evaluate( () => {
			const panel = document.querySelector( '#refraction-panel' ).getBoundingClientRect();
			const preview = document.querySelector( '#refraction-preview' ).getBoundingClientRect();
			return { panelRight: Math.round( panel.right ), panelWidth: Math.round( panel.width ), previewRight: Math.round( preview.right ), window: window.innerWidth };
		} );
		check( 'panel', 'set to float in Editor Preferences, the page keeps the full width under it', float.panelWidth > 250 && float.panelRight === float.window && float.previewRight === float.window, JSON.stringify( float ) );
		wp( [ 'eval', "$u = get_user_by( 'login', 'admin' ); delete_user_meta( $u->ID, 'refraction_preferences' );" ] );

		// Buttons > Use as the default, in Edit Mode: as on the site, and switched in the preview at once.
		const preview = () => p.frameLocator( '#refraction-preview-iframe' ).locator( 'body' );
		const inEditor = () => preview().evaluate( readButtons );
		const edit = await inEditor();
		check( 'buttons default', 'Edit Mode shows the same as the site', 'rgb(224, 0, 0) rgb(255, 255, 255) Merriweather' === edit.b001 && 'rgb(0, 0, 255) rgb(255, 255, 0) Lora' === edit.b002, JSON.stringify( edit ) );
		await p.evaluate( () => $e.run( 'panel/global/open' ) );
		await p.waitForFunction( () => 'kit' === refraction.documents.getCurrent()?.config?.type && refraction.documents.getCurrent().container?.settings, null, { timeout: 60000 } );
		await p.evaluate( () => $e.route( 'panel/global/theme-style-buttons' ) );
		await sleep( 1200 );
		const row = p.locator( '#refraction-panel .refraction-control-theme_buttons_default' );
		check( 'buttons default', 'the switch is in Site Settings > Buttons, on', await row.locator( 'input[type="checkbox"]' ).isChecked() );
		check( 'buttons default', 'no warning beside it sends people to another page for the same thing', 0 === await p.locator( '#refraction-panel .refraction-control-type-alert:visible' ).count() );
		await p.screenshot( { path: join( SHOTS, 'buttons-default.png' ) } );
		await row.locator( '.refraction-switch-handle' ).click();
		await sleep( 700 );
		const off2 = await inEditor();
		check( 'buttons default', 'switched off, the preview changes at once (its own Accent)', off2.b001.startsWith( 'rgb(64, 80, 96)' ), off2.b001 );
		await row.locator( '.refraction-switch-handle' ).click();
		await sleep( 700 );
		const on2 = await inEditor();
		check( 'buttons default', 'and on again', on2.b001.startsWith( 'rgb(224, 0, 0) rgb(255, 255, 255)' ), on2.b001 );
		await ctx.close();

		check( 'console', 'no JavaScript errors', 0 === errors.length, errors.slice( 0, 5 ).join( ' | ' ) );
		const phpLog = logTail( logStart ).trim();
		check( 'php', 'nothing in the PHP error log', '' === phpLog, phpLog.slice( 0, 700 ) );
	} catch ( err ) {
		check( 'script', err.message.split( '\n' )[ 0 ], false );
		console.error( err );
	} finally {
		await browser.close();
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall site settings checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

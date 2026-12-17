#!/usr/bin/env node
/**
 * Icon and Icon List (SQLite test site, Chromium): the Icon widget is exactly its icon's height; Icon List's Icon View
 * (Default, Stacked, Framed) and Shape; Icon Animation on Icon and Icon List (all the time, while hovered, once in
 * view, with a delay between icons), Icon Box's still playing; the same in the editor's preview, and the phone view.
 *
 * Usage: node scripts/check-icon-widgets.mjs [--site /tmp/rf-icon-site] [--port 9381] [--shots /tmp/icon-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-icon-site' );
const PORT = arg( 'port', '9381' );
const SHOTS = arg( 'shots', '/tmp/icon-shots' );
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

function page( title, widgets ) {
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] ).trim();
	const data = [ { id: 'icpage1', elType: 'container', isInner: false, settings: { flex_gap: { unit: 'px', column: '24', row: '24', isLinked: true } }, elements: widgets } ];
	for ( const [ k, v ] of [ [ '_refraction_edit_mode', 'builder' ], [ '_refraction_template_type', 'wp-page' ], [ '_refraction_data', JSON.stringify( data ) ], [ '_wp_page_template', 'refraction_header_footer' ] ] ) {
		wp( [ 'post', 'meta', 'update', id, k, v ] );
	}
	return { id: Number( id ), url: `${ BASE }/?page_id=${ id }` };
}

// Measures in a document (the site or the editor's preview).
const MEASURE = () => {
	const q = ( s ) => document.querySelector( s );
	const cs = ( e ) => ( e ? getComputedStyle( e ) : {} );
	const h = ( e ) => ( e ? Math.round( e.getBoundingClientRect().height * 10 ) / 10 : null );
	const sym = ( id, n = 0 ) => document.querySelectorAll( `[data-id="${ id }"] .refraction-icon-list-icon > :is(svg, i)` )[ n ];
	const look = ( id ) => {
		const s = cs( sym( id ) );
		return { cls: q( `[data-id="${ id }"]` )?.className, bg: s.backgroundColor, fill: s.fill, color: s.color, pad: s.paddingTop, radius: s.borderTopLeftRadius, border: `${ s.borderTopWidth } ${ s.borderTopStyle } ${ s.borderTopColor }` };
	};
	return {
		icon: { widget: h( q( '[data-id="ic00001"]' ) ), wrapper: h( q( '[data-id="ic00001"] .refraction-icon-wrapper' ) ), icon: h( q( '[data-id="ic00001"] .refraction-icon' ) ) },
		plain: look( 'il00001' ), stacked: look( 'il00002' ), framed: look( 'il00003' ),
		iconAnim: cs( q( '[data-id="ic00002"] .refraction-icon' ) ).animationName,
		boxAnim: cs( q( '[data-id="ib00001"] .refraction-icon-box-icon .refraction-icon' ) ).animationName,
		listAnim: [ ...document.querySelectorAll( '[data-id="il00005"] .refraction-icon-list-icon' ) ].map( ( e ) => `${ cs( e ).animationName } ${ cs( e ).animationDelay }` ),
		primary: getComputedStyle( q( '[data-id="il00002"]' ) ).getPropertyValue( '--e-global-color-primary' ).trim(),
	};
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
	const watch = ( p ) => p.on( 'pageerror', ( e ) => errors.push( `${ e.message } @ ${ p.url() }` ) );
	const w = ( id, type, settings ) => ( { id, elType: 'widget', widgetType: type, settings, elements: [] } );
	const items = [ 'Licensed drivers', 'Fixed fares to the airport', 'Open every hour' ].map( ( text, i ) => ( { _id: `it${ i }`, text, selected_icon: { value: [ 'fas fa-check', 'fas fa-plane', 'fas fa-clock' ][ i ], library: 'fa-solid' } } ) );

	try {
		const p1 = page( 'Icons', [
			w( 'ic00001', 'icon', {} ),
			w( 'ic00002', 'icon', { icons_animation: 'pulse' } ),
			w( 'il00001', 'icon-list', { icon_list: items } ),
			w( 'il00002', 'icon-list', { icon_list: items, icon_view: 'stacked' } ),
			w( 'il00003', 'icon-list', { icon_list: items, icon_view: 'framed', icon_shape: 'square', icon_frame_color: '#E20A17', icon_frame_width: { unit: 'px', size: 3 } } ),
			w( 'il00004', 'icon-list', { icon_list: items, icons_animation: 'bounce', icons_animation_trigger: 'hover' } ),
			w( 'il00005', 'icon-list', { icon_list: items, icons_animation: 'pulse', icons_animation_stagger: { unit: 'px', size: 200 } } ),
			w( 'ib00001', 'icon-box', { title_text: 'Safe', icons_animation: 'pulse' } ),
			w( 'sp00001', 'spacer', { space: { unit: 'px', size: 1600 } } ),
			w( 'il00006', 'icon-list', { icon_list: items, icon_view: 'stacked', icons_animation: 'fade-in', icons_animation_trigger: 'view' } ),
		] );

		const d = await ( await browser.newContext( { viewport: { width: 1280, height: 900 } } ) ).newPage();
		watch( d );
		await d.goto( p1.url );
		await sleep( 1500 );
		const m = await d.evaluate( MEASURE );
		check( 'icon', 'the Icon widget is exactly its icon\'s height (no space under it)', m.icon.wrapper === m.icon.icon && m.icon.widget === m.icon.icon, JSON.stringify( m.icon ) );
		check( 'icon list view', 'Default looks as before: no shape behind the icons', 'rgba(0, 0, 0, 0)' === m.plain.bg && '0px' === m.plain.pad && /view-default/.test( m.plain.cls ), JSON.stringify( m.plain ) );
		check( 'icon list view', 'Stacked: each icon white on a circle in the primary color, with space around it', /view-stacked/.test( m.stacked.cls ) && 'rgba(0, 0, 0, 0)' !== m.stacked.bg && /255, 255, 255/.test( m.stacked.fill + m.stacked.color ) && '50%' === m.stacked.radius && parseFloat( m.stacked.pad ) > 0, JSON.stringify( [ m.stacked, m.primary ] ) );
		check( 'icon list view', 'Framed, Square, Frame Color and Frame Width: a 3px red square outline', /view-framed/.test( m.framed.cls ) && '3px solid rgb(226, 10, 23)' === m.framed.border && '0px' === m.framed.radius, JSON.stringify( m.framed ) );
		check( 'animation', 'Icon: Pulse plays all the time', 'rf-ib-pulse' === m.iconAnim, m.iconAnim );
		check( 'animation', 'Icon List: Pulse plays on each icon, each Delay Between Icons (200ms) after the one before', 'rf-ib-pulse 0s,rf-ib-pulse 0.2s,rf-ib-pulse 0.4s' === m.listAnim.join(), m.listAnim.join() );
		check( 'animation', 'Icon Box: its Icon Animation still plays', 'rf-ib-pulse' === m.boxAnim, m.boxAnim );

		const anim = ( n ) => d.evaluate( ( i ) => getComputedStyle( document.querySelectorAll( '[data-id="il00004"] .refraction-icon-list-icon' )[ i ] ).animationName, n );
		const before = await anim( 0 );
		await d.hover( '[data-id="il00004"] .refraction-icon-list-item:nth-child(1)' );
		await sleep( 200 );
		const during = [ await anim( 0 ), await anim( 1 ) ];
		check( 'animation', 'Icon List "While its item is hovered": only the hovered item\'s icon bounces', 'none' === before && 'rf-ib-bounce' === during[ 0 ] && 'none' === during[ 1 ], JSON.stringify( [ before, during ] ) );

		const view = () => d.evaluate( () => {
			const el = document.querySelector( '[data-id="il00006"]' );
			const ic = el.querySelector( '.refraction-icon-list-icon' );
			return { visible: el.classList.contains( 'is-visible' ), opacity: getComputedStyle( ic ).opacity, name: getComputedStyle( ic ).animationName };
		} );
		const away = await view();
		await d.locator( '[data-id="il00006"]' ).scrollIntoViewIfNeeded();
		await sleep( 1800 );
		const seen = await view();
		check( 'animation', 'Icon List "Once, when it comes into view": hidden until scrolled to, then fades in', ! away.visible && '0' === away.opacity && seen.visible && 'rf-ib-fade-in' === seen.name && '1' === seen.opacity, JSON.stringify( [ away, seen ] ) );
		await d.evaluate( () => window.scrollTo( 0, 0 ) );
		await d.locator( '[data-id="il00002"]' ).screenshot( { path: join( SHOTS, 'stacked.png' ) } );
		await d.locator( '[data-id="il00003"]' ).screenshot( { path: join( SHOTS, 'framed.png' ) } );
		await d.locator( '[data-id="ic00001"]' ).screenshot( { path: join( SHOTS, 'icon.png' ) } );
		await d.context().close();

		// Phone.
		const ph = await ( await browser.newContext( { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } ) ).newPage();
		watch( ph );
		await ph.goto( p1.url );
		await sleep( 1500 );
		const phone = await ph.evaluate( () => ( { over: document.documentElement.scrollWidth - window.innerWidth, m: null } ) );
		const pm = await ph.evaluate( MEASURE );
		check( 'phone', 'nothing wider than the screen; Stacked and Framed keep their shapes; the Icon has no space under it', phone.over <= 0 && /view-stacked/.test( pm.stacked.cls ) && '50%' === pm.stacked.radius && '3px solid rgb(226, 10, 23)' === pm.framed.border && pm.icon.wrapper === pm.icon.icon, JSON.stringify( [ phone, pm.icon ] ) );
		await ph.locator( '[data-id="ic00001"]' ).tap();
		await ph.screenshot( { path: join( SHOTS, 'phone.png' ), fullPage: false } );
		await ph.context().close();

		// The editor's preview.
		const ctx = await browser.newContext( { viewport: { width: 1500, height: 950 } } );
		const e = await ctx.newPage();
		watch( e );
		await e.goto( `${ BASE }/wp-login.php` );
		await e.fill( '#user_login', 'admin' );
		await e.fill( '#user_pass', 'admin' );
		await Promise.all( [ e.waitForURL( /wp-admin/, { timeout: 120000 } ), e.click( '#wp-submit' ) ] );
		await e.goto( `${ BASE }/wp-admin/post.php?post=${ p1.id }&action=refraction` );
		await e.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 120000 } );
		await sleep( 3500 );
		const frame = e.frame( { name: 'refraction-preview-iframe' } );
		const em = await frame.evaluate( MEASURE );
		check( 'editor', 'the preview shows the Icon without space under it, Stacked and Framed lists and the animations', em.icon.wrapper === em.icon.icon && /view-stacked/.test( em.stacked.cls ) && 'rgba(0, 0, 0, 0)' !== em.stacked.bg && '3px solid rgb(226, 10, 23)' === em.framed.border && 'rf-ib-pulse' === em.iconAnim && 'rf-ib-pulse' === em.boxAnim, JSON.stringify( em ) );

		const panel = await e.evaluate( async () => {
			const c = window.refraction.getContainer( 'il00001' );
			window.$e.run( 'document/elements/select', { container: c } );
			await new Promise( ( r ) => setTimeout( r, 1500 ) );
			const has = ( n ) => !! document.querySelector( `.refraction-control-${ n }` );
			const content = { view: has( 'icon_view' ), shapeHidden: ! has( 'icon_shape' ) || 'none' === getComputedStyle( document.querySelector( '.refraction-control-icon_shape' ) ).display };
			window.$e.run( 'document/elements/settings', { container: c, settings: { icon_view: 'framed', icon_shape: 'rounded', icons_animation: 'spin' } } );
			window.$e.run( 'document/elements/settings', { container: window.refraction.getContainer( 'ic00001' ), settings: { icons_animation: 'swing' } } );
			return content;
		} );
		await sleep( 1500 );
		const live = await frame.evaluate( () => {
			const el = document.querySelector( '[data-id="il00001"]' );
			const sym = el.querySelector( '.refraction-icon-list-icon > :is(svg, i)' );
			return { cls: el.className, border: getComputedStyle( sym ).borderTopStyle, radius: getComputedStyle( sym ).borderTopLeftRadius, listAnim: getComputedStyle( el.querySelector( '.refraction-icon-list-icon' ) ).animationName, iconAnim: getComputedStyle( document.querySelector( '[data-id="ic00001"] .refraction-icon' ) ).animationName };
		} );
		check( 'editor', 'Icon View is in Content > Icon List (Shape hidden for Default); choosing Framed, Rounded and Spin shows at once, and Swing on the Icon', panel.view && panel.shapeHidden && /view-framed/.test( live.cls ) && /shape-rounded/.test( live.cls ) && 'solid' === live.border && '10%' === live.radius && 'rf-ib-spin' === live.listAnim && 'rf-ib-swing' === live.iconAnim, JSON.stringify( [ panel, live ] ) );
		await e.locator( '#refraction-panel' ).screenshot( { path: join( SHOTS, 'panel.png' ) } ).catch( () => {} );
		await ctx.close();

		check( 'console', 'no JavaScript errors', 0 === errors.length, errors.slice( 0, 5 ).join( ' | ' ) );
		const phpLog = logTail( logStart ).trim();
		check( 'php', 'nothing in the PHP error log', '' === phpLog, phpLog.slice( 0, 900 ) );
	} catch ( err ) {
		check( 'script', err.message.split( '\n' )[ 0 ], false );
		console.error( err );
	} finally {
		await browser.close();
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall icon checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

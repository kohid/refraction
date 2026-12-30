#!/usr/bin/env node
/**
 * Header Settings > Position, On Scroll and Header Style, and Site Logo > When Scrolled (0.208.0), on a test site.
 *
 * Usage: node scripts/check-header-scroll.mjs --site DIR --port N [--part site|menu|editor|rows|rowsedit|own|ownedit] [--shots DIR]
 * The parts do not depend on each other: run them side by side, each on a site of its own. Headers made here are deleted again.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const { chromium } = createRequire( import.meta.url )( 'playwright' );
const arg = ( name, or ) => ( process.argv.includes( `--${ name }` ) ? process.argv[ process.argv.indexOf( `--${ name }` ) + 1 ] : or );
const SITE = arg( 'site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8777' ) }`;
const SHOTS = arg( 'shots', '/tmp/header-scroll' );
const LOG = join( SITE, 'php-error.log' );
mkdirSync( SHOTS, { recursive: true } );

let failures = 0;
const check = ( name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass || '' === evidence ? '' : ` -- ${ JSON.stringify( evidence ).slice( 0, 400 ) }` }` );
};
const php = ( code ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' ), `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', 'eval', `wp_set_current_user( 1 ); echo '<<<'; ${ code }` ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).split( '<<<' ).pop();
const b64 = ( value ) => Buffer.from( JSON.stringify( value ) ).toString( 'base64' );
const px = ( size, unit = 'px' ) => ( { unit, size, sizes: [] } );
const near = ( a, b, by = 2 ) => Math.abs( a - b ) <= by;

const LOGO = `${ BASE }/wp-content/uploads/hs-logo.svg`;
writeFileSync( join( SITE, 'wordpress/wp-content/uploads/hs-logo.svg' ), '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="80" viewBox="0 0 200 80"><rect width="200" height="80" rx="12" fill="#e4572e"/></svg>' );
const logo = ( settings = {} ) => ( { id: 'hslogo1', elType: 'widget', widgetType: 'theme-site-logo', settings: { source: 'custom', image: { url: LOGO, id: '' }, width: px( 160 ), ...settings }, elements: [] } );
const row = ( elements, settings = {} ) => ( { id: 'hsrow01', elType: 'container', settings: { flex_direction: 'row', flex_justify_content: 'space-between', flex_align_items: 'center', padding: { unit: 'px', top: '24', right: '20', bottom: '24', left: '20', isLinked: false }, ...settings }, elements } );
const words = { id: 'hsword1', elType: 'widget', widgetType: 'heading', settings: { title: 'Call us', title_color: '#ffffff', size: 'small' }, elements: [] };
const LOOK = {
	rf_header_top_background: 'classic', rf_header_top_color: '#00000000',
	rf_header_scrolled_background: 'classic', rf_header_scrolled_color: '#123456',
	rf_header_scrolled_border_border: 'solid', rf_header_scrolled_border_width: { unit: 'px', top: '0', right: '0', bottom: '3', left: '0', isLinked: false }, rf_header_scrolled_border_color: '#ff0000',
	rf_header_scrolled_shadow_box_shadow_type: 'yes', rf_header_scrolled_shadow_box_shadow: { horizontal: 0, vertical: 6, blur: 20, spread: 0, color: 'rgba(0,0,0,0.4)' },
	rf_header_scrolled_ink: '#ffee00',
};

const clear = () => php( "foreach ( get_posts( [ 'post_type' => 'refraction_library', 'post_status' => 'any', 'numberposts' => -1, 'fields' => 'ids', 's' => 'HS header' ] ) as $id ) { wp_delete_post( $id, true ); }" );
const make = ( settings, elements = [ row( [ logo( { rf_scrolled_width: px( 80 ) } ), words ] ) ] ) => Number( php( `
	$doc = Refraction\\Plugin::$instance->documents->create( 'header', [ 'post_title' => 'HS header', 'post_status' => 'publish' ] );
	$doc->save( [ 'elements' => json_decode( base64_decode( '${ b64( elements ) }' ), true ), 'settings' => json_decode( base64_decode( '${ b64( { refraction_display_conditions: [ 'include/general' ], ...settings } ) }' ), true ) + [ 'post_status' => 'publish' ] ] );
	echo $doc->get_main_id();` ) );

clear();
const pageUrl = php( `
	$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'HS page', 'post_content' => '<p id="first" style="margin-top:30px">First words</p>' . str_repeat( '<p style="height:300px;background:linear-gradient(#cde,#9bd)">Text</p>', 14 ) ] );
	echo get_permalink( $id );` ).trim();

const logStart = existsSync( LOG ) ? statSync( LOG ).size : 0;
const errors = [];
const browser = await chromium.launch( existsSync( '/opt/pw-browsers/chromium' ) ? { executablePath: '/opt/pw-browsers/chromium' } : {} );
const open = async ( options = {} ) => {
	const p = await ( await browser.newContext( { viewport: { width: 1280, height: 800 }, ...options } ) ).newPage();
	p.setDefaultTimeout( 20000 );
	p.on( 'pageerror', ( e ) => errors.push( `${ e.message } @ ${ p.url() }` ) );
	return p;
};
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const look = ( p ) => p.evaluate( () => {
	const header = document.querySelector( '.refraction-location-header' );
	const inner = header.querySelector( ':scope > .refraction' );
	const h = getComputedStyle( header );
	const s = getComputedStyle( inner );
	const box = inner.getBoundingClientRect();
	const img = header.querySelector( '.refraction-theme-logo img' )?.getBoundingClientRect();
	return { position: h.position, opacity: Number( h.opacity ), transform: h.transform, top: box.top, bottom: box.bottom, height: box.height, width: box.width, bg: s.backgroundColor, border: s.borderBottomWidth, shadow: s.boxShadow, ink: getComputedStyle( header.querySelector( '.refraction-heading-title' ) || header ).color, logo: img && [ img.width, img.height ], first: ( document.getElementById( 'first' )?.getBoundingClientRect().top || 0 ) + scrollY, scrolled: header.classList.contains( 'rf-scrolled' ), y: scrollY, wide: document.documentElement.scrollWidth - document.documentElement.clientWidth };
} );
const to = async ( p, y, wait = 650 ) => {
	await p.evaluate( ( n ) => window.scrollTo( { top: n, behavior: 'instant' } ), y );
	await p.waitForTimeout( wait );
	return look( p );
};
const visit = async ( p ) => {
	await p.goto( pageUrl );
	await p.waitForTimeout( 500 );
	return look( p );
};

async function site() {
	const p = await open();
	const fresh = async ( settings, elements ) => {
		clear();
		make( settings, elements );
		return visit( p );
	};

	let a = await fresh( {} );
	const start = a.first - a.height; // Where the content starts without a header.
	let b = await to( p, 600 );
	check( 'default: scrolls away as before', 'static' === a.position && b.bottom < 0 && ! b.scrolled, [ a.position, b.bottom ] );
	check( 'default: nothing extra is loaded', ! await p.locator( 'script[src*="header-scroll"], link[href*="theme-builder/header"]' ).count() );

	a = await fresh( { rf_header_position: 'absolute', rf_header_offset: px( 12 ) } );
	b = await to( p, 600 );
	check( 'absolute: over the content, scrolls away', 'absolute' === a.position && near( a.top, 12 ) && near( a.width, 1280 ) && b.bottom < 0, [ a, b.bottom ] );

	a = await fresh( { rf_header_position: 'sticky', rf_header_scroll_at: 100, rf_header_scrolled_row_padding: px( 8 ), rf_header_scrolled_blur: px( 12 ), ...LOOK } );
	check( 'sticky: keeps its own space', 'sticky' === a.position && a.first >= a.bottom, [ a.position, a.first, a.bottom ] );
	check( 'at the top: no background, no border, no shadow', 'rgba(0, 0, 0, 0)' === a.bg && '0px' === a.border && 'none' === a.shadow && ! a.scrolled, a );
	b = await to( p, 60 );
	check( 'before the effects offset nothing changes', ! b.scrolled && 'rgba(0, 0, 0, 0)' === b.bg && near( b.logo[ 0 ], 160 ), b );
	b = await to( p, 400 );
	check( 'past it: background, border, shadow and text color', 'rgb(18, 52, 86)' === b.bg && '3px' === b.border && 'none' !== b.shadow && 'rgb(255, 238, 0)' === b.ink, b );
	check( 'past it: less space in the containers, blur behind', near( b.height, 51 ) && near( a.height, 112 ) && 'blur(12px)' === await p.locator( '.refraction-location-header > .refraction' ).evaluate( ( n ) => getComputedStyle( n, '::before' ).backdropFilter ), [ a.height, b.height ] );
	check( 'past it: pinned to the top', near( b.top, 0 ), b.top );
	check( 'the logo shrinks and keeps its proportions', near( b.logo[ 0 ], 80 ) && near( b.logo[ 1 ], 32 ), b.logo );
	check( 'the page does not move when the header gets smaller', near( b.first, a.first, 1 ) && near( b.y, 400, 1 ), [ a.first, b.first, b.y ] );
	await p.screenshot( { path: join( SHOTS, 'sticky-scrolled.png' ) } );
	await p.evaluate( () => window.scrollTo( { top: 101, behavior: 'instant' } ) );
	const seen = [];
	for ( let i = 0; i < 10; i++ ) {
		await p.waitForTimeout( 80 );
		seen.push( ( await look( p ) ).scrolled );
	}
	check( 'no flicker just past the offset', seen.every( Boolean ), seen );
	await p.evaluate( () => window.scrollTo( { top: 0, behavior: 'instant' } ) );
	await p.waitForTimeout( 120 );
	const mid = await look( p );
	check( 'the logo size is animated', mid.logo[ 0 ] > 82 && mid.logo[ 0 ] < 158, mid.logo );
	await p.waitForTimeout( 700 );
	b = await look( p );
	check( 'back at the top: as it was', near( b.logo[ 0 ], 160 ) && 'rgba(0, 0, 0, 0)' === b.bg && near( b.height, a.height ) && near( b.first, a.first, 1 ), [ a, b ] );
	await to( p, 900 );
	await p.reload();
	await p.waitForTimeout( 700 );
	b = await look( p );
	check( 'opened halfway down: scrolled look at once, page in place', b.scrolled && near( b.first, a.first, 1 ), [ b.scrolled, a.first, b.first ] );

	a = await fresh( { rf_header_position: 'fixed', rf_header_scroll_at: 0, ...LOOK }, [ row( [ logo( { width: px( '' ), rf_scrolled_height: px( 40 ) } ) ] ) ] );
	check( 'fixed: the content starts under it', 'fixed' === a.position && near( a.top, 0 ) && near( a.first, start ) && near( a.width, 1280 ), [ a, start ] );
	b = await to( p, 5 );
	check( 'offset 0: changes with the first scroll', b.scrolled && 'rgb(18, 52, 86)' === b.bg, b );
	check( 'logo with only a height when scrolled', near( b.logo[ 1 ], 40 ) && near( b.logo[ 0 ], 100 ), b.logo );

	for ( const hide of [ 'slide', 'fade', 'scale', 'flip', 'blur' ] ) {
		await fresh( { rf_header_position: 'fixed', rf_header_hide: hide, rf_header_hide_at: 200, ...LOOK } );
		const early = await to( p, 150 );
		const gone = await to( p, 700 );
		const back = await to( p, 640 );
		const away = ( s ) => s.bottom <= 0 || s.opacity < 0.05;
		check( `${ hide }: stays before its offset, leaves going down, returns going up`, ! away( early ) && away( gone ) && ! away( back ) && 'none' === back.transform && 1 === back.opacity, [ early.bottom, gone.bottom, gone.opacity, back.bottom, back.transform, back.opacity ] );
	}

	await fresh( { rf_header_position: 'sticky', rf_header_hide: 'slide', rf_header_back: 'top', ...LOOK } );
	await to( p, 700 );
	b = await to( p, 500 );
	const home = await to( p, 0 );
	check( 'returns only at the top', b.bottom <= 0 && near( home.top, 0 ), [ b.bottom, home.top ] );
	await to( p, 700 );
	await p.keyboard.press( 'Tab' );
	await p.evaluate( () => document.querySelector( '.refraction-location-header a' ).focus() );
	await p.waitForTimeout( 600 );
	b = await look( p );
	check( 'a link reached with the keyboard brings it back', near( b.top, 0 ), b.top );

	await fresh( { rf_header_position: 'fixed', rf_header_hide: 'slide', rf_header_back: 'drop', rf_header_scroll_at: 100, ...LOOK } );
	await p.evaluate( () => window.scrollTo( { top: 500, behavior: 'instant' } ) );
	const tops = [];
	for ( let i = 0; i < 22; i++ ) {
		await p.waitForTimeout( 40 );
		tops.push( ( await look( p ) ).top );
	}
	b = await to( p, 600 );
	check( 'drop in: leaves, then comes in with the scrolled look', Math.min( ...tops ) < -40 && near( b.top, 0 ) && b.scrolled, [ tops, b.top ] );

	// A phone: its own position.
	const phone = await open( PHONE );
	clear();
	make( { rf_header_position: 'fixed', rf_header_position_mobile: 'default', ...LOOK } );
	await visit( phone );
	b = await to( phone, 600 );
	check( 'phone: Default there although fixed on a computer', 'static' === b.position && ! b.scrolled && b.bottom < 0, b );
	clear();
	make( { rf_header_position: 'default', rf_header_position_mobile: 'sticky', rf_header_top_side: px( 12 ), rf_header_offset: px( 10 ), ...LOOK }, [ row( [ logo( { rf_scrolled_width_mobile: px( 60 ) } ), words ], { flex_direction_mobile: 'row' } ) ] );
	a = await visit( phone );
	b = await to( phone, 600 );
	check( 'phone: sticky only there, its logo size and offset', 'sticky' === b.position && near( b.top, 10 ) && b.scrolled && near( b.logo[ 0 ], 60 ), b );
	check( 'phone: space at the sides, nothing wider than the screen', near( b.width, 366 ) && 0 === b.wide && 0 === a.wide, [ b.width, b.wide ] );
	await phone.screenshot( { path: join( SHOTS, 'phone.png' ) } );
	await visit( p );
	b = await to( p, 600 );
	check( 'and Default on a computer', 'static' === b.position && b.bottom < 0, b );

	// Less motion.
	clear();
	make( { rf_header_position: 'fixed', rf_header_hide: 'slide', ...LOOK } );
	const calm = await open( { reducedMotion: 'reduce' } );
	await visit( calm );
	b = await to( calm, 700, 120 );
	const calmBack = await to( calm, 600, 120 );
	check( 'less motion: the look and the hiding still work, at once', b.scrolled && b.bottom <= 0 && near( calmBack.top, 0 ) && near( calmBack.logo[ 0 ], 80 ), [ b, calmBack.top ] );

	// The logo in a container with its own Sticky settings (Advanced).
	a = await fresh( {}, [ row( [ logo( { rf_scrolled_width: px( 70 ) } ), words ], { rf_sticky: 'top', rf_sticky_effects_offset: 50 } ) ] );
	b = await to( p, 600 );
	check( 'the logo also changes in a container that is Sticky', near( a.logo[ 0 ], 160 ) && near( b.logo[ 0 ], 70 ), [ a.logo, b.logo ] );

	// Signed in: under the admin bar.
	clear();
	make( { rf_header_position: 'fixed', ...LOOK } );
	await login( p );
	a = await visit( p );
	check( 'signed in: under the admin bar', near( a.top, 32 ), a.top );
}

// A phone menu in a header that hides, and a page edited under a header that lies over it.
async function menu() {
	const id = Number( php( `
		wp_delete_nav_menu( 'HS menu' );
		$menu = wp_create_nav_menu( 'HS menu' );
		$add = fn( $title, $parent = 0 ) => wp_update_nav_menu_item( $menu, 0, [ 'menu-item-title' => $title, 'menu-item-url' => home_url( '/#' . $title ), 'menu-item-status' => 'publish', 'menu-item-parent-id' => $parent ] );
		$add( 'Home' ); $about = $add( 'About' ); $add( 'Team', $about );
		echo $menu;` ) );
	const nav = { id: 'hsnav01', elType: 'widget', widgetType: 'refraction-nav-menu', settings: { menu: String( id ) }, elements: [] };

	make( { rf_header_position: 'fixed', rf_header_hide: 'slide', ...LOOK }, [ row( [ logo( { width_mobile: px( 100 ), rf_scrolled_width: px( 80 ) } ), nav ], { flex_direction_mobile: 'row' } ) ] );

	const p = await open();
	await visit( p );
	await to( p, 300 );
	await to( p, 200 );
	const color = ( page, selector ) => page.locator( selector ).first().evaluate( ( n ) => getComputedStyle( n ).color );
	check( 'the menu takes the scrolled text color', 'rgb(255, 238, 0)' === await color( p, '.refraction-nav-menu__list > li > a' ) );
	const team = p.getByText( 'Team', { exact: true } ).first();
	check( 'a submenu keeps its own color', 'rgb(255, 238, 0)' !== await team.evaluate( ( n ) => getComputedStyle( n ).color ) );
	await p.locator( '.refraction-nav-menu__list > li' ).nth( 1 ).hover();
	await p.waitForTimeout( 500 );
	check( 'a menu item keeps that color when pointed at', 'rgb(255, 238, 0)' === await p.locator( '.refraction-nav-menu__list > li > a' ).nth( 1 ).evaluate( ( n ) => getComputedStyle( n ).color ) );
	const drop = await team.boundingBox();
	check( 'the submenu opens over the page', await p.evaluate( ( b ) => !! document.elementFromPoint( b.x + 4, b.y + ( b.height / 2 ) )?.closest( '.refraction-nav-menu' ), drop ), drop );
	await p.screenshot( { path: join( SHOTS, 'menu-desktop.png' ) } );

	const phone = await open( PHONE );
	await visit( phone );
	await to( phone, 500 );
	await to( phone, 400 );
	await phone.locator( '.refraction-nav-menu__toggle' ).tap();
	await phone.waitForTimeout( 500 );
	const link = phone.locator( '.refraction-nav-menu__list > li > a' ).first();
	const seen = await link.evaluate( ( n ) => {
		const r = n.getBoundingClientRect();
		return { hit: n.contains( document.elementFromPoint( r.left + 20, r.top + ( r.height / 2 ) ) ), color: getComputedStyle( n ).color };
	} );
	check( 'phone: the menu button keeps the scrolled color after a tap', 'rgb(255, 238, 0)' === await color( phone, '.refraction-nav-menu__toggle' ) );
	check( 'phone: the menu opens in the scrolled header and can be tapped', seen.hit && 'rgb(255, 238, 0)' !== seen.color, seen );
	const s = await to( phone, 900 );
	check( 'phone: the header does not leave while its menu is open', near( s.top, 0 ), s.top );
	await phone.screenshot( { path: join( SHOTS, 'menu-phone.png' ) } );
	await phone.locator( '.refraction-nav-menu__toggle' ).tap();
	await phone.waitForTimeout( 300 );
	const gone = await to( phone, 1400 );
	check( 'phone: closed, it leaves again', gone.bottom <= 0, gone.bottom );

	const page = Number( php( `
		$doc = Refraction\\Plugin::$instance->documents->create( 'wp-page', [ 'post_title' => 'HS page built', 'post_type' => 'page', 'post_status' => 'publish' ] );
		$doc->save( [ 'elements' => json_decode( base64_decode( '${ b64( [ { ...row( [ { ...words, id: 'hspage2' } ], { background_background: 'classic', background_color: '#444444' } ), id: 'hspage1' } ] ) }' ), true ), 'settings' => [ 'post_status' => 'publish' ] ] );
		echo $doc->get_main_id();` ) );
	await login( p );
	await p.goto( `${ BASE }/wp-admin/post.php?post=${ page }&action=refraction` );
	const f = p.frameLocator( '#refraction-preview-iframe' );
	await f.locator( '[data-id="hspage1"]' ).waitFor( { timeout: 90000 } );
	await p.waitForTimeout( 1500 );
	const under = await f.locator( '[data-id="hspage1"]' ).evaluate( ( n ) => {
		const r = n.getBoundingClientRect();
		const head = document.querySelector( '.refraction-location-header' );
		return { position: head && getComputedStyle( head ).position, hit: n.contains( document.elementFromPoint( r.left + ( r.width / 2 ), r.top + 8 ) ), top: r.top };
	} );
	check( 'editing a page: a fixed header does not cover the first container', under.hit && [ 'fixed', null ].includes( under.position ), under );
	await p.screenshot( { path: join( SHOTS, 'editor-page.png' ) } );
	php( "wp_delete_nav_menu( 'HS menu' );" );
}

async function login( p ) {
	await p.goto( `${ BASE }/wp-login.php` );
	await p.fill( '#user_login', 'admin' );
	await p.fill( '#user_pass', 'admin' );
	await Promise.all( [ p.waitForURL( /wp-admin/ ), p.click( '#wp-submit' ) ] );
}

async function editor() {
	const id = make( { rf_header_position: 'sticky', rf_header_hide: 'slide', rf_header_hide_at: 300, ...LOOK } );
	const p = await open( { viewport: { width: 1500, height: 950 } } );
	await login( p );
	await p.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction` );
	await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container && ! document.body.classList.contains( 'refraction-panel-loading' ), null, { timeout: 90000 } );
	const f = p.frameLocator( '#refraction-preview-iframe' );
	await f.locator( '.refraction-theme-logo img' ).waitFor();
	await p.waitForTimeout( 1200 );
	const state = () => f.locator( 'body' ).evaluate( ( body ) => {
		const root = body.querySelector( '.refraction-edit-area, .refraction[data-refraction-type="header"]' );
		const s = getComputedStyle( root );
		return { scrolled: body.classList.contains( 'rf-scrolled' ), bg: s.backgroundColor, position: s.position, border: s.borderBottomWidth, radius: s.borderTopLeftRadius, logo: body.querySelector( '.refraction-theme-logo img' ).getBoundingClientRect().width, top: root.getBoundingClientRect().top, y: scrollY, sample: !! body.querySelector( '.rf-header-sample' ) };
	} );
	const set = ( key, value ) => p.evaluate( ( [ k, v ] ) => window.$e.run( 'document/elements/settings', { container: window.refraction.documents.getCurrent().container, settings: { [ k ]: v } } ), [ key, value ] );

	await p.evaluate( () => window.$e.route( 'panel/page-settings/settings' ) );
	await p.waitForTimeout( 800 );
	const sections = await p.locator( '.refraction-control-type-section' ).allInnerTexts();
	const order = [ 'General Settings', 'Position', 'On Scroll', 'Header Style', 'Display Conditions' ].map( ( t ) => sections.findIndex( ( s ) => s.trim() === t ) );
	check( 'panel: the new sections, before Display Conditions', order.every( ( n, i ) => n >= 0 && ( ! i || n > order[ i - 1 ] ) ), sections );
	await p.locator( '.refraction-control-section_rf_header_position' ).click();
	await p.waitForTimeout( 400 );
	await p.locator( '.refraction-control-rf_header_position .rf-er-dots' ).click( { timeout: 3000 } ).catch( () => {} );
	const rows = await p.locator( '.rf-er-sizes__row' ).count();
	check( 'panel: Position shows its screen size and lists them all', rows >= 3, rows );
	await p.screenshot( { path: join( SHOTS, 'panel-position.png' ) } );
	await p.evaluate( () => window.refraction.changeDeviceMode( 'mobile' ) );
	await p.waitForTimeout( 900 );
	await p.locator( '.refraction-control-rf_header_position_mobile select' ).selectOption( 'fixed' );
	check( 'panel: a position for phones only', 'sticky,fixed' === await p.evaluate( () => [ 'rf_header_position', 'rf_header_position_mobile' ].map( ( k ) => window.refraction.settings.page.model.get( k ) ).join() ) );
	await set( 'rf_header_position_mobile', '' );
	await p.evaluate( () => window.refraction.changeDeviceMode( 'desktop' ) );
	await p.waitForTimeout( 900 );
	await p.locator( '.refraction-control-section_rf_header_style' ).click();
	await p.waitForTimeout( 500 );
	await p.screenshot( { path: join( SHOTS, 'panel-style.png' ) } );
	let s = await state();
	check( 'Edit Mode: starts with the look at the top', ! s.scrolled && 'rgba(0, 0, 0, 0)' === s.bg && near( s.logo, 160 ), s );
	await p.locator( '.refraction-control-rf_header_tab_scrolled' ).click();
	await p.waitForTimeout( 700 );
	s = await state();
	const adds = await f.locator( '#refraction-add-new-section' ).evaluate( ( add ) => add.getBoundingClientRect().top >= document.querySelector( '.refraction-edit-area' ).getBoundingClientRect().bottom - 1 );
	check( 'the place for a new container is under the header, not on its background', adds );
	check( 'the When Scrolled tab shows that look', s.scrolled && 'rgb(18, 52, 86)' === s.bg && near( s.logo, 80 ), s );
	await p.screenshot( { path: join( SHOTS, 'editor-scrolled.png' ) } );
	await set( 'rf_header_scrolled_color', '#aa0000' );
	await p.waitForTimeout( 700 );
	s = await state();
	check( 'a new color shows at once', 'rgb(170, 0, 0)' === s.bg, s );
	await p.locator( '.refraction-control-rf_header_tab_top' ).click();
	await p.waitForTimeout( 700 );
	s = await state();
	check( 'the At The Top tab goes back', ! s.scrolled && 'rgba(0, 0, 0, 0)' === s.bg, s );

	await p.locator( '.refraction-control-section_rf_header_scroll' ).click();
	await p.waitForTimeout( 500 );
	await p.screenshot( { path: join( SHOTS, 'panel-scroll.png' ) } );
	await p.locator( '.refraction-control-rf_header_try button' ).click();
	await p.waitForTimeout( 500 );
	const roll = async ( y ) => {
		await f.locator( 'body' ).evaluate( ( b, n ) => window.scrollTo( { top: n, behavior: 'instant' } ), y );
		await p.waitForTimeout( 650 );
		return state();
	};
	s = await state();
	check( 'Try It Here: a page to scroll, the header in its position', s.sample && 'sticky' === s.position, s );
	s = await roll( 200 );
	check( 'Try It Here: the scrolled look', s.scrolled && near( s.top, 0 ) && near( s.logo, 80 ), s );
	await p.screenshot( { path: join( SHOTS, 'editor-try.png' ) } );
	s = await roll( 900 );
	check( 'Try It Here: slides away', s.top < -40, s );
	s = await roll( 800 );
	check( 'Try It Here: and returns', near( s.top, 0 ), s );
	await f.locator( '.rf-page-trial button, .rf-header-trial button' ).first().click();
	await p.waitForTimeout( 500 );
	s = await state();
	check( 'Stop: the editor as it was', ! s.sample && ! s.scrolled && 0 === s.y && 'sticky' !== s.position, s );

	// The logo's own tabs.
	await f.locator( '.refraction-widget-theme-site-logo' ).click();
	await p.waitForTimeout( 700 );
	await p.locator( '.refraction-tab-control-style' ).first().click();
	await p.waitForTimeout( 500 );
	if ( ! await p.locator( '.refraction-control-rf_logo_tab_scrolled' ).isVisible().catch( () => false ) ) {
		await p.locator( '.refraction-control-section_style' ).click();
	}
	await p.locator( '.refraction-control-rf_logo_tab_scrolled' ).click();
	await p.waitForTimeout( 700 );
	s = await state();
	check( 'Site Logo: its When Scrolled tab shows the smaller logo', s.scrolled && near( s.logo, 80 ), s );
	await p.screenshot( { path: join( SHOTS, 'panel-logo.png' ) } );
	await p.evaluate( () => window.$e.run( 'document/elements/settings', { container: window.refraction.getContainer( 'hslogo1' ), settings: { rf_scrolled_width: { unit: 'px', size: 50, sizes: [] } } } ) );
	await p.waitForTimeout( 700 );
	s = await state();
	check( 'Site Logo: a new size shows at once', near( s.logo, 50 ), s );
	await p.evaluate( () => window.$e.run( 'panel/editor/open', { model: window.refraction.getContainer( 'hsword1' ).model, view: window.refraction.getContainer( 'hsword1' ).view } ) );
	await p.waitForTimeout( 700 );
	s = await state();
	check( 'another element: back to the look at the top', ! s.scrolled && near( s.logo, 160 ), s );
}

// Containers in the header: their own look at the top and when scrolled, and an older Sticky of their own.
const BOX = {
	rf_onscroll_top_background: 'classic', rf_onscroll_top_color: '#00aa00', rf_onscroll_top_ink: '#111111',
	rf_onscroll_scrolled_background: 'classic', rf_onscroll_scrolled_color: '#aa00aa', rf_onscroll_scrolled_ink: '#ffee00',
	rf_onscroll_scrolled_padding: { unit: 'px', top: '6', right: '30', bottom: '6', left: '30', isLinked: false }, rf_onscroll_scrolled_corners: { unit: 'px', top: '0', right: '0', bottom: '18', left: '18', isLinked: false },
	rf_onscroll_scrolled_blur: px( 9 ),
};
const box = ( p, id = 'hsrow01' ) => p.evaluate( ( i ) => {
	const n = document.querySelector( `.refraction-element-${ i }` );
	const s = getComputedStyle( n );
	const r = n.getBoundingClientRect();
	const word = n.querySelector( '.refraction-heading-title' );
	return { bg: s.backgroundColor, top: r.top, bottom: r.bottom, height: r.height, width: r.width, position: s.position, radius: s.borderBottomLeftRadius, padding: s.paddingTop, blur: getComputedStyle( n, '::after' ).backdropFilter, shown: r.height > 0 && 'none' !== s.display, ink: word && getComputedStyle( word ).color, classes: n.className, opacity: s.opacity };
}, id );

async function containers() {
	const p = await open();
	const second = { ...row( [ { ...words, id: 'hsword2', settings: { ...words.settings, title: 'Second row' } } ], { rf_onscroll_show: 'top' } ), id: 'hsrow02' };
	const third = { ...row( [ { ...words, id: 'hsword3', settings: { ...words.settings, title: 'Third row' } } ], { rf_onscroll_show: 'scrolled' } ), id: 'hsrow03' };
	const small = logo( { rf_scrolled_width: px( 60 ) } );

	// As on a site moved from Elementor: the header is Fixed, and its container still has its own Sticky.
	clear();
	make( { rf_header_position: 'fixed', rf_header_scroll_at: 100, rf_header_hide: 'slide', rf_header_scrolled_background: 'classic', rf_header_scrolled_color: '#123456' }, [ row( [ small, words ], { rf_sticky: 'top', rf_sticky_solid: '#00ff00' } ) ] );
	await visit( p );
	const seen = [];
	for ( const y of [ 0, 40, 90, 140, 700, 640, 300, 140, 90, 40, 0 ] ) {
		const s = await to( p, y );
		const b = await box( p );
		seen.push( { y, header: s.scrolled, bg: s.bg, logo: Math.round( s.logo[ 0 ] ), row: b.bg, position: b.position, off: Math.round( b.top - s.top ) } );
	}
	check( 'a container with its own Sticky: logo, background and container change together', seen.every( ( s ) => s.header === ( s.y > 100 ) && ( s.logo === ( s.header ? 60 : 160 ) ) && ( 'rgb(0, 255, 0)' === s.row ) === s.header ), seen );
	check( 'and it stays in its place in the header', seen.every( ( s ) => 'fixed' !== s.position && 0 === s.off ), seen );

	clear();
	make( {}, [ row( [ small, words ], { rf_sticky: 'top', rf_sticky_effects_offset: 50, ...BOX } ) ] );
	await visit( p );
	let a = await box( p );
	await to( p, 600 );
	let b = await box( p );
	check( 'a header that only has a Sticky container: that container has both looks too', 'rgb(0, 170, 0)' === a.bg && 'rgb(170, 0, 170)' === b.bg && 'fixed' === b.position, [ a, b ] );
	await to( p, 0 );
	b = await box( p );
	check( 'and its look at the top returns', 'rgb(0, 170, 0)' === b.bg && 'fixed' !== b.position, b );

	// The Mega Menu's own words follow the text color, like the Nav Menu's; its hover color stays the widget's.
	clear();
	const mega = { id: 'hsmega1', elType: 'widget', widgetType: 'refraction-mega-menu', settings: { items: [ { _id: 'hsm1', item_title: 'More', item_type: 'dropdown' }, { _id: 'hsm2', item_title: 'Home', item_type: 'link', item_link: { url: '#' } } ], item_color_normal: '#ffffff', item_color_hover: '#00ffff', toggle_color: '#ffffff', _element_width: 'auto' }, elements: [ 1, 2 ].map( ( n ) => ( { id: `hsmeg${ n }p`, elType: 'container', isInner: true, settings: {}, elements: [] } ) ) };
	make( {}, [ row( [ words, mega ], { rf_sticky: 'top', rf_sticky_effects_offset: 50, ...BOX } ) ] );
	await visit( p );
	const inks = ( page ) => page.evaluate( () => [ ...document.querySelectorAll( '.refraction-location-header :is(.refraction-mm__link, .refraction-mm__toggle)' ) ].map( ( n ) => getComputedStyle( n ).color ) );
	const all = ( list, color ) => list.length > 2 && list.every( ( c ) => c === color );
	const topInks = await inks( p );
	await to( p, 600 );
	const lowInks = await inks( p );
	check( 'a Mega Menu takes the text color of both looks', all( topInks, 'rgb(17, 17, 17)' ) && all( lowInks, 'rgb(255, 238, 0)' ), [ topInks, lowInks ] );
	await p.locator( '.refraction-mm__link' ).last().hover();
	await p.waitForTimeout( 400 );
	check( 'and keeps its own hover color', ( await inks( p ) ).includes( 'rgb(0, 255, 255)' ), await inks( p ) );
	// The header's own text color, instead of a row's.
	clear();
	make( { rf_header_position: 'fixed', rf_header_scroll_at: 100, ...LOOK }, [ row( [ words, mega ] ) ] );
	await visit( p );
	await to( p, 600 );
	const headerInks = await inks( p );
	await p.locator( '.refraction-mm__link' ).last().hover();
	await p.waitForTimeout( 400 );
	check( 'the same with the header\'s own text color', all( headerInks, 'rgb(255, 238, 0)' ) && ( await inks( p ) ).includes( 'rgb(0, 255, 255)' ), [ headerInks, await inks( p ) ] );
	await p.mouse.move( 5, 700 );

	clear();
	make( { rf_header_position: 'fixed', rf_header_scroll_at: 100 }, [ row( [ small, words ], BOX ), second, third ] );
	await visit( p );
	a = await box( p );
	const top2 = await box( p, 'hsrow02' );
	const top3 = await box( p, 'hsrow03' );
	check( 'container, at the top: its color and text color', 'rgb(0, 170, 0)' === a.bg && 'rgb(17, 17, 17)' === a.ink, a );
	check( 'Show: only the rows for the top', top2.shown && ! top3.shown, [ top2, top3 ] );
	await p.screenshot( { path: join( SHOTS, 'rows-top.png' ) } );
	await to( p, 500 );
	b = await box( p );
	const down2 = await box( p, 'hsrow02' );
	const down3 = await box( p, 'hsrow03' );
	check( 'container, scrolled: color, text, corners, padding and blur', 'rgb(170, 0, 170)' === b.bg && 'rgb(255, 238, 0)' === b.ink && '18px' === b.radius && 'blur(9px)' === b.blur && b.height < a.height - 30, [ a, b ] );
	check( 'Show: only the rows for when scrolled', ! down2.shown && down3.shown, [ down2, down3 ] );
	await p.screenshot( { path: join( SHOTS, 'rows-scrolled.png' ) } );
	await to( p, 0 );
	b = await box( p );
	check( 'back at the top: as it was', 'rgb(0, 170, 0)' === b.bg && near( b.height, a.height ) && ( await box( p, 'hsrow02' ) ).shown, b );

	// Coming back near the top, and its own place to return to the look at the top.
	const back = async ( settings ) => {
		clear();
		make( { rf_header_position: 'fixed', rf_header_scroll_at: 200, ...LOOK, ...settings } );
		await visit( p );
		const out = {};
		for ( const [ k, y ] of [ [ 'down', 120 ], [ 'deep', 800 ], [ 'mid', 500 ], [ 'near', 150 ], [ 'low', 40 ], [ 'top', 0 ] ] ) {
			out[ k ] = await to( p, y );
		}
		return out;
	};
	let r = await back( { rf_header_hide: 'slide', rf_header_back: 'top' } );
	check( 'Only near the top: away in the middle, back before the very top', r.down.bottom <= 0 && r.mid.bottom <= 0 && near( r.near.top, 0 ) && near( r.top.top, 0 ), r );
	r = await back( { rf_header_scroll_back: 0 } );
	check( 'Returns to the look at the top only there', ! r.down.scrolled && r.mid.scrolled && r.near.scrolled && r.low.scrolled && ! r.top.scrolled, r );
	r = await back( {} );
	check( 'left empty: at the Effects Offset, both ways', ! r.down.scrolled && r.mid.scrolled && ! r.near.scrolled, r );

	// A page kept by a cache since before 0.209.0: its header has no `until`.
	await p.route( pageUrl, async ( route ) => {
		const response = await route.fetch();
		route.fulfill( { response, body: ( await response.text() ).replace( /&quot;until&quot;:\d+,/, '' ) } );
	} );
	r = await back( {} );
	const again = [ ( await to( p, 600 ) ).scrolled, ( await to( p, 700 ) ).scrolled, ( await to( p, 800 ) ).scrolled ];
	check( 'an older page from a cache: scrolled stays scrolled', r.deep.scrolled && r.mid.scrolled && ! r.near.scrolled && again.every( Boolean ), again );
	await p.unroute( pageUrl );

	const phone = await open( PHONE );
	clear();
	make( { rf_header_position: 'sticky', rf_header_scroll_at: 60 }, [ row( [ small, words ], { ...BOX, flex_direction_mobile: 'row', rf_onscroll_scrolled_padding_mobile: { unit: 'px', top: '3', right: '12', bottom: '3', left: '12', isLinked: false } } ), third ] );
	const first = await visit( phone );
	const s = await to( phone, 500 );
	b = await box( phone );
	check( 'phone: the scrolled look, its own padding, nothing wider than the screen', 'rgb(170, 0, 170)' === b.bg && ( await box( phone, 'hsrow03' ) ).shown && 0 === s.wide && near( s.first, first.first, 1 ), [ b, s, first ] );
	await phone.screenshot( { path: join( SHOTS, 'rows-phone.png' ) } );

	const page = Number( php( `$doc = Refraction\\Plugin::$instance->documents->create( 'wp-page', [ 'post_title' => 'HS page two', 'post_status' => 'publish', 'post_type' => 'page' ] ); $doc->save( [ 'elements' => json_decode( base64_decode( '${ b64( [ row( [ words ], BOX ) ] ) }' ), true ), 'settings' => [ 'post_status' => 'publish' ] ] ); echo $doc->get_main_id();` ) );
	await p.goto( `${ BASE }/?p=${ page }` );
	check( 'pasted into a page, the settings do nothing', 'rgb(0, 170, 0)' !== ( await p.locator( 'main .refraction-element-hsrow01, .refraction-page .refraction-element-hsrow01, .refraction-element-hsrow01' ).last().evaluate( ( n ) => getComputedStyle( n ).backgroundColor ) ) );
}

async function containersEditor() {
	const third = { ...row( [ { ...words, id: 'hsword3' } ], { rf_onscroll_show: 'scrolled' } ), id: 'hsrow03' };
	const id = make( { rf_header_position: 'sticky' }, [ row( [ logo( { rf_scrolled_width: px( 80 ) } ), words ] ), third ] );
	const p = await open( { viewport: { width: 1500, height: 950 } } );
	const edit = async ( post ) => {
		await p.goto( `${ BASE }/wp-admin/post.php?post=${ post }&action=refraction` );
		await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container && ! document.body.classList.contains( 'refraction-panel-loading' ), null, { timeout: 90000 } );
		await p.waitForTimeout( 1500 );
	};
	const pick = async ( element ) => {
		await p.evaluate( ( e ) => {
			const c = window.refraction.getContainer( e );
			window.$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
		}, element );
		await p.waitForTimeout( 600 );
		await p.evaluate( () => window.$e.route( 'panel/editor/style', { model: window.refraction.getPanelView().getCurrentPageView().model, view: window.refraction.getPanelView().getCurrentPageView().options.editedElementView } ) );
		await p.waitForTimeout( 700 );
	};
	await login( p );
	await edit( id );
	const frame = p.frame( { url: /refraction-preview/ } );
	const set = async ( settings ) => {
		await p.evaluate( ( v ) => window.$e.run( 'document/elements/settings', { container: window.refraction.getContainer( 'hsrow01' ), settings: v } ), settings );
		await p.waitForTimeout( 700 );
		return { ...await box( frame ), scrolled: await frame.evaluate( () => document.body.classList.contains( 'rf-scrolled' ) ) };
	};
	await pick( 'hsrow01' );
	const section = p.locator( '.refraction-control-section_rf_onscroll' );
	check( 'panel: a container in a header has "On Scroll" and "On Scroll Look"', await section.isVisible() && 'On Scroll' === ( await p.locator( '.refraction-control-section_rf_onscroll_behavior .refraction-panel-heading-title' ).innerText() ).trim() );
	await section.click();
	await p.waitForTimeout( 500 );
	await p.screenshot( { path: join( SHOTS, 'panel-container.png' ) } );
	let s = await set( { rf_onscroll_top_background: 'classic', rf_onscroll_top_color: '#00aa00' } );
	check( 'At The Top: the color shows at once', ! s.scrolled && 'rgb(0, 170, 0)' === s.bg, s );
	await p.locator( '.refraction-control-rf_onscroll_tab_scrolled' ).click();
	await p.waitForTimeout( 600 );
	s = { scrolled: await frame.evaluate( () => document.body.classList.contains( 'rf-scrolled' ) ), logo: await frame.evaluate( () => document.querySelector( '.refraction-theme-logo img' ).offsetWidth ) };
	check( 'the When Scrolled tab shows the scrolled header, logo included', s.scrolled && near( s.logo, 80 ), s );
	s = await set( { rf_onscroll_scrolled_background: 'classic', rf_onscroll_scrolled_color: '#aa00aa', rf_onscroll_scrolled_corners: { unit: 'px', top: '20', right: '20', bottom: '20', left: '20', isLinked: true }, rf_onscroll_scrolled_ink: '#ffee00' } );
	check( 'When Scrolled: color, corners and text show at once', 'rgb(170, 0, 170)' === s.bg && '20px' === s.radius && 'rgb(255, 238, 0)' === s.ink, s );
	await p.screenshot( { path: join( SHOTS, 'editor-container-scrolled.png' ) } );
	await p.locator( '.refraction-control-rf_onscroll_tab_top' ).click();
	await p.waitForTimeout( 600 );
	const faint = await box( frame, 'hsrow03' );
	check( 'the At The Top tab goes back; a row only for scrolled is faint, still selectable', 'rgb(0, 170, 0)' === ( await box( frame ) ).bg && faint.shown && Number( faint.opacity ) < 0.6, faint );

	const page = Number( php( `$doc = Refraction\\Plugin::$instance->documents->create( 'wp-page', [ 'post_title' => 'HS page two', 'post_status' => 'publish', 'post_type' => 'page' ] ); $doc->save( [ 'elements' => json_decode( base64_decode( '${ b64( [ row( [ words ] ) ] ) }' ), true ), 'settings' => [ 'post_status' => 'publish' ] ] ); echo $doc->get_main_id();` ) );
	await edit( page );
	await pick( 'hsrow01' );
	check( 'panel: a container on a page has no such section', await p.locator( '.refraction-control-section_background' ).isVisible() && ! await section.isVisible() );
}

// 0.211.0: a container's own On Scroll: where it changes, and leaving and coming back by itself.
async function own() {
	const p = await open();
	const bar = ( settings = {}, more = [] ) => ( { ...row( [ { ...words, id: 'hsword2', settings: { ...words.settings, title: 'Top bar' } }, ...more ], { padding: { unit: 'px', top: '10', right: '20', bottom: '10', left: '20', isLinked: false }, background_background: 'classic', background_color: '#334455', ...settings } ), id: 'hsbar01' } );
	const main = row( [ logo(), words ], BOX );
	const fresh = async ( page, settings, elements ) => {
		clear();
		make( { rf_header_position: 'fixed', rf_header_scroll_at: 200, rf_header_top_background: 'classic', rf_header_top_color: '#123456', ...settings }, elements );
		const a = await visit( page );
		return { a, bar: await box( page, 'hsbar01' ), main: await box( page ) };
	};
	const both = async ( page, y, wait ) => {
		const h = await to( page, y, wait );
		return { h, bar: await box( page, 'hsbar01' ), main: await box( page ) };
	};
	const away = ( s ) => near( s.main.top, s.h.top ) && near( s.h.height, s.main.height );
	const styles = () => p.evaluate( () => document.querySelector( '.refraction-element-hsbar01' ).getAttribute( 'style' ) || '' );

	for ( const hide of [ 'slide', 'fade', 'scale', 'flip', 'blur' ] ) {
		const start = await fresh( p, {}, [ bar( { rf_onscroll_hide: hide } ), main ] );
		const down = await both( p, 150 );
		const up = await both( p, 100 );
		check( `${ hide }: the bar leaves, the row under it moves up, and it returns when scrolling up`, near( start.main.top, start.bar.bottom ) && away( down ) && near( up.main.top, start.main.top ) && '' === await styles(), [ start, down, up, await styles() ] );
	}

	let s = await fresh( p, {}, [ main, bar( { rf_onscroll_hide: 'slide', rf_onscroll_back: 'top', rf_onscroll_hide_at: 80 } ) ] );
	const before = await both( p, 60 );
	const gone = await both( p, 600 );
	const still = await both( p, 400 );
	const home = await both( p, 40 );
	check( 'the last row: starts after its own place, the header gets smaller, stays away until near the top', near( before.h.height, s.a.height ) && near( gone.h.height, gone.main.height ) && near( still.h.height, still.main.height ) && near( home.h.height, s.a.height ), [ s.a.height, before.h.height, gone, still.h.height, home.h.height ] );

	// The header leaves too, and returns without the bar.
	await fresh( p, { rf_header_hide: 'slide' }, [ bar( { rf_onscroll_hide: 'fade', rf_onscroll_back: 'top' } ), main ] );
	const deep = await both( p, 900 );
	const back = await both( p, 800 );
	check( 'a header that slides up comes back without its bar', deep.h.bottom <= 0 && near( back.h.top, 0 ) && away( back ), [ deep, back ] );
	await p.screenshot( { path: join( SHOTS, 'own-back.png' ) } );

	// Its own place for the scrolled look.
	await fresh( p, {}, [ bar(), row( [ logo(), words ], { ...BOX, rf_onscroll_at: 50, rf_onscroll_until: 0 } ) ] );
	const looks = [];
	for ( const y of [ 0, 40, 80, 300, 80, 20, 0 ] ) {
		const now = await both( p, y );
		looks.push( [ y, now.main.bg, now.h.scrolled ] );
	}
	check( 'its own Effects Offset and way back, apart from the header', 'top,top,own,both,own,own,top' === looks.map( ( [ , bg, on ] ) => ( 'rgb(170, 0, 170)' === bg && ( on ? 'both' : 'own' ) ) || 'top' ).join(), looks );
	await fresh( p, {}, [ bar( { rf_onscroll_show: 'top', rf_onscroll_at: 30 } ), main ] );
	const shows = [ ( await both( p, 0 ) ).bar.shown, ( await both( p, 60 ) ).bar.shown, ( await both( p, 0 ) ).bar.shown ];
	check( 'Show: only at the top, by its own offset', 'true,false,true' === shows.join(), shows );

	// Moved from Elementor: the container still has its own Sticky, and now leaves by itself too.
	const led = { rf_sticky: 'top', rf_sticky_solid: '#00ff00' };
	await fresh( p, { rf_header_hide: 'slide' }, [ bar( { ...led, rf_onscroll_hide: 'slide', rf_onscroll_back: 'top' } ), row( [ logo(), words ], { ...led, rf_onscroll_at: 50 } ) ] );
	const soon = await both( p, 100 );
	await both( p, 900 );
	const risen = await both( p, 780 );
	check( 'containers with a Sticky of their own: their own offset, and the bar stays away', 'rgb(0, 255, 0)' === soon.main.bg && ! soon.h.scrolled && near( risen.h.top, 0 ) && away( risen ) && 'fixed' !== risen.main.position, [ soon, risen ] );

	// A sticky header keeps its room: the page does not move.
	s = await fresh( p, { rf_header_position: 'sticky' }, [ bar( { rf_onscroll_hide: 'slide' } ), main ] );
	const lower = await both( p, 700 );
	const again = await both( p, 0 );
	check( 'sticky: the page under it does not move', near( lower.h.first, s.a.first ) && near( again.h.first, s.a.first ) && away( lower ), [ s.a.first, lower.h.first, again.h.first, lower ] );

	// Quick turns, then the keyboard.
	for ( const y of [ 200, 150, 400, 300, 700 ] ) {
		await to( p, y, 60 );
	}
	const quick = await both( p, 705 );
	check( 'quick turns end in the right state', away( quick ), quick );
	const link = { id: 'hslink1', elType: 'widget', widgetType: 'button', settings: { text: 'Book', link: { url: '#book' } }, elements: [] };
	s = await fresh( p, {}, [ bar( { rf_onscroll_hide: 'slide' }, [ link ] ), main ] );
	await both( p, 600 );
	await p.evaluate( () => document.querySelector( '.refraction-location-header' ).previousElementSibling?.focus?.() );
	for ( let i = 0; i < 12 && ! await p.evaluate( () => document.querySelector( ':focus' )?.innerText.includes( 'Book' ) ); i++ ) {
		await p.keyboard.press( 'Tab' );
	}
	await p.waitForTimeout( 600 );
	const reached = await box( p );
	check( 'it comes back for somebody who reaches it with the keyboard', near( reached.top, s.main.top ), [ reached.top, s.main.top ] );

	// A header that scrolls away with the page: nothing to do.
	s = await fresh( p, { rf_header_position: 'default' }, [ bar( { rf_onscroll_hide: 'slide' } ), main ] );
	const plain = await both( p, 60 );
	check( 'a header that is not Fixed or Sticky: the bar stays with it', near( plain.main.top - plain.h.top, s.main.top - s.a.top ), plain );

	const phone = await open( PHONE );
	s = await fresh( phone, { rf_header_position: 'sticky' }, [ bar( { rf_onscroll_hide: 'slide', rf_onscroll_back: 'top' } ), main ] );
	await phone.screenshot( { path: join( SHOTS, 'own-phone-top.png' ) } );
	const small = await both( phone, 600 );
	check( 'phone: the bar leaves, nothing wider than the screen, the page stays', away( small ) && small.h.wide <= 0 && near( small.h.first, s.a.first ), small );
	await phone.screenshot( { path: join( SHOTS, 'own-phone.png' ) } );
	const calm = await open( { reducedMotion: 'reduce' } );
	await fresh( calm, {}, [ bar( { rf_onscroll_hide: 'slide' } ), main ] );
	check( 'less motion: at once', away( await both( calm, 600, 120 ) ) );
}

async function ownEditor() {
	const bar = { ...row( [ { ...words, id: 'hsword2' } ], { padding: { unit: 'px', top: '10', right: '20', bottom: '10', left: '20', isLinked: false }, background_background: 'classic', background_color: '#334455' } ), id: 'hsbar01' };
	const id = make( { rf_header_position: 'fixed', rf_header_scroll_at: 100 }, [ bar, row( [ logo(), words ], BOX ) ] );
	const e = await open( { viewport: { width: 1500, height: 950 } } );
	await login( e );
	await e.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction` );
	await e.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 90000 } );
	await e.waitForTimeout( 1500 );
	const frame = e.frame( { url: /refraction-preview/ } );
	await e.evaluate( () => {
		const c = window.refraction.getContainer( 'hsbar01' );
		window.$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
	} );
	await e.waitForTimeout( 600 );
	await e.evaluate( () => window.$e.route( 'panel/editor/style', { model: window.refraction.getPanelView().getCurrentPageView().model, view: window.refraction.getPanelView().getCurrentPageView().options.editedElementView } ) );
	await e.waitForTimeout( 600 );
	await e.locator( '.refraction-control-section_rf_onscroll_behavior' ).click();
	await e.waitForTimeout( 500 );
	await e.screenshot( { path: join( SHOTS, 'own-panel-open.png' ) } );
	const seen = async ( name ) => e.locator( `.refraction-control-${ name }` ).isVisible();
	check( 'panel: Try It Here, offsets, speed and When Scrolling Down are in the container', await seen( 'rf_onscroll_try' ) && await seen( 'rf_onscroll_at' ) && await seen( 'rf_onscroll_until' ) && await seen( 'rf_onscroll_speed' ) && await seen( 'rf_onscroll_hide' ) && ! await seen( 'rf_onscroll_back' ) );
	const least = frame.evaluate( () => new Promise( ( done ) => {
		const n = document.querySelector( '.refraction-element-hsrow01' );
		const first = n.getBoundingClientRect().top;
		let most = 0;
		const end = Date.now() + 2600;
		( function look2() {
			most = Math.max( most, first - n.getBoundingClientRect().top );
			return Date.now() < end ? requestAnimationFrame( look2 ) : done( [ most, first - n.getBoundingClientRect().top ] );
		}() );
	} ) );
	await e.locator( '.refraction-control-rf_onscroll_hide select' ).selectOption( 'slide' );
	const shown = await least;
	check( 'Edit Mode: choosing how it leaves shows it once, then it is back', shown[ 0 ] > 25 && near( shown[ 1 ], 0 ), shown );
	check( 'panel: Starts After and Comes Back follow', await seen( 'rf_onscroll_hide_at' ) && await seen( 'rf_onscroll_back' ) );
	await e.screenshot( { path: join( SHOTS, 'own-panel.png' ) } );
	await e.locator( '.refraction-control-rf_onscroll_try button' ).click();
	await e.waitForTimeout( 600 );
	const move = async ( y ) => {
		await frame.evaluate( ( n ) => window.scrollTo( { top: n, behavior: 'instant' } ), y );
		await e.waitForTimeout( 700 );
		return [ ( await box( frame ) ).top, ( await box( frame, 'hsbar01' ) ).height ];
	};
	const t0 = await move( 0 );
	const t1 = await move( 500 );
	await e.screenshot( { path: join( SHOTS, 'own-try.png' ) } );
	check( 'Try It Here from the container: the bar leaves as on the site', near( t0[ 0 ], t0[ 1 ], 3 ) && near( t1[ 0 ], 0, 3 ), [ t0, t1 ] );
	await e.locator( '.refraction-control-rf_onscroll_try button' ).click();
	await e.waitForTimeout( 400 );
	const left = await frame.evaluate( () => document.querySelector( '.refraction-element-hsbar01' ).getAttribute( 'style' ) || '' );
	check( 'stopped: nothing stays behind', '' === left && ! /rf-row/.test( ( await box( frame, 'hsbar01' ) ).classes ), left );
	await e.evaluate( () => window.$e.run( 'document/elements/settings', { container: window.refraction.documents.getCurrent().container, settings: { rf_header_position: 'default' }, options: { external: true } } ) );
	await e.waitForTimeout( 700 );
	await e.locator( '.refraction-control-rf_onscroll_try button' ).click();
	await e.waitForTimeout( 500 );
	check( 'a header that scrolls away: Try It Here says what to choose first', await frame.getByText( 'choose Fixed or Sticky' ).isVisible() );
	await e.screenshot( { path: join( SHOTS, 'own-note.png' ) } );
}

try {
	for ( const [ name, run ] of Object.entries( { site, menu, editor, rows: containers, rowsedit: containersEditor, own, ownedit: ownEditor } ) ) {
		if ( [ name, 'all' ].includes( arg( 'part', 'all' ) ) ) {
			await run();

			// An editor left open would save a template the next part has deleted.
			await Promise.all( browser.contexts().map( ( c ) => c.close() ) );
		}
	}
} catch ( error ) {
	check( 'the check ran to its end', false, error.stack );
} finally {
	await browser.close();
	rmSync( join( SITE, 'wordpress/wp-content/uploads/hs-logo.svg' ), { force: true } );
	clear();
	php( "foreach ( get_posts( [ 'post_type' => 'page', 'numberposts' => -1, 'fields' => 'ids', 's' => 'HS page' ] ) as $id ) { wp_delete_post( $id, true ); }" );
}

check( 'no script errors', ! errors.length, errors );
const log = existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( logStart ).split( '\n' ).filter( ( l ) => /PHP (Warning|Notice|Fatal|Deprecated)/.test( l ) ) : [];
check( 'no PHP problems', ! log.length, log.slice( 0, 5 ) );
console.log( failures ? `\n${ failures } failed` : '\nAll passed' );
process.exit( failures ? 1 : 0 );

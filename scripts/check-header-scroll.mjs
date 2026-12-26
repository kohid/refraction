#!/usr/bin/env node
/**
 * Header Settings > Position, On Scroll and Header Style, and Site Logo > When Scrolled (0.208.0), on a test site.
 *
 * Usage: node scripts/check-header-scroll.mjs --site DIR --port N [--part site|menu|editor] [--shots DIR]
 * The three parts do not depend on each other: run them side by side, each on a site of its own. Headers made here are deleted again.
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

try {
	for ( const [ name, run ] of Object.entries( { site, menu, editor } ) ) {
		if ( [ name, 'all' ].includes( arg( 'part', 'all' ) ) ) {
			await run();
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

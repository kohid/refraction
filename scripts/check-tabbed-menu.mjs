#!/usr/bin/env node
/**
 * Tabbed Menu (0.210.0): opening and closing, tabs, submenus beside the panel and under their link, the page somebody
 * is on, the keyboard, the phone, a header on every page, and Edit Mode.
 *
 * Usage: node scripts/check-tabbed-menu.mjs --site DIR --port N [--part site|phone|header|editor] [--shots DIR]
 * The parts do not depend on each other: run them side by side. What is made here is deleted again.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const { chromium } = createRequire( import.meta.url )( 'playwright' );
const arg = ( name, or ) => ( process.argv.includes( `--${ name }` ) ? process.argv[ process.argv.indexOf( `--${ name }` ) + 1 ] : or );
const SITE = arg( 'site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8777' ) }`;
const PART = arg( 'part', 'all' );
const SHOTS = arg( 'shots', '/tmp/tabbed-menu' );
const LOG = join( SITE, 'php-error.log' );
const runs = ( part ) => 'all' === PART || part === PART;
mkdirSync( SHOTS, { recursive: true } );

let failures = 0;
const check = ( name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass || '' === evidence ? '' : ` -- ${ JSON.stringify( evidence ).slice( 0, 500 ) }` }` );
};
const php = ( code ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', '/tmp/rsite-dl/wpcli.phar', `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', 'eval', `wp_set_current_user( 1 ); echo '<<<'; ${ code }` ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).split( '<<<' ).pop().trim();
const b64 = ( value ) => Buffer.from( JSON.stringify( value ) ).toString( 'base64' );
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );
const px = ( size ) => ( { unit: 'px', size, sizes: [] } );
const near = ( a, b, by = 2 ) => Math.abs( a - b ) <= by;
const TAG = `TM ${ PART }`;

const row = ( kind, label, url, more = {} ) => ( { _id: `r${ label.toLowerCase().replace( /\W/g, '' ).slice( 0, 6 ) }`, kind, label, ...( 'tab' === kind ? {} : { link: { url } } ), ...more } );
const made = [];
const page = ( title, elements ) => {
	const [ id, link ] = php( `
		$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => '${ TAG } ${ title }' ] );
		update_post_meta( $id, '_refraction_edit_mode', 'builder' );
		update_post_meta( $id, '_refraction_template_type', 'wp-page' );
		update_post_meta( $id, '_refraction_data', wp_slash( base64_decode( '${ b64( elements ) }' ) ) );
		echo $id . '|' . get_permalink( $id );` ).split( '|' );
	made.push( id );
	return { id, link };
};
const con = ( id, elements, settings = {} ) => ( { id, elType: 'container', isInner: false, settings, elements } );
const menu = ( id, settings = {} ) => ( { id, elType: 'widget', widgetType: 'refraction-tabbed-menu', settings, elements: [] } );
const text = ( id, title ) => ( { id, elType: 'widget', widgetType: 'heading', settings: { title }, elements: [] } );
const parking = page( 'Parking', [ con( 'tmcp001', [ text( 'tmhp001', 'Parking' ) ] ) ] );
const items = [
	row( 'tab', 'Visitors' ), row( 'link', 'Events', `${ BASE }/?s=events` ), row( 'link', 'The city', `${ BASE }/?s=city` ),
	row( 'sub', 'About it', `${ BASE }/?s=about` ), row( 'sub', 'Parking in the city', parking.link ), row( 'link', 'Gallery', `${ BASE }/?s=gallery` ),
	row( 'tab', 'Business' ), row( 'link', 'Gift card', '#gift' ), row( 'link', 'Safe city', '' ), row( 'sub', 'Campaign', `${ BASE }/?s=campaign` ),
	row( 'link', 'About us', `${ BASE }/?s=us` ), ...[ 'Staff', 'Board', 'Plan', 'Ballot', 'Area' ].map( ( n ) => row( 'sub', n, `${ BASE }/?s=${ n }` ) ),
];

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
/** What a visitor sees of the menu `id`. */
const look = ( p, id ) => p.evaluate( ( i ) => {
	const root = document.querySelector( `[data-id="${ i }"] .rf-tm` );
	const box = ( el ) => {
		if ( ! el || ! el.checkVisibility( { visibilityProperty: true } ) ) {
			return null;
		}
		const r = el.getBoundingClientRect();
		return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
	};
	return {
		panel: box( root.querySelector( '.rf-tm__panel' ) ), button: box( root.querySelector( '.rf-tm__button' ) ), expanded: root.querySelector( '.rf-tm__button' )?.getAttribute( 'aria-expanded' ),
		name: root.querySelector( '.rf-tm__button' )?.getAttribute( 'aria-label' ), sub: root.dataset.sub,
		tab: root.querySelector( '.rf-tm__tab[aria-selected="true"]' )?.innerText, links: [ ...root.querySelectorAll( '.rf-tm__list > li > div > .rf-tm__link' ) ].filter( ( a ) => a.checkVisibility() ).map( ( a ) => a.innerText ),
		subs: [ ...root.querySelectorAll( '.rf-tm__sub' ) ].filter( ( s ) => s.checkVisibility() ).map( ( s ) => ( { ...box( s ), words: [ ...s.querySelectorAll( '.rf-tm__link' ) ].map( ( a ) => a.innerText ) } ) ),
		current: [ ...root.querySelectorAll( '.is-current' ) ].map( ( a ) => a.innerText ), page: root.querySelector( '[aria-current="page"]' )?.innerText,
		left: [ ...root.querySelectorAll( '[style]' ) ].filter( ( e ) => e.style.transform || e.style.opacity || e.style.height || e.style.clipPath ).length,
		over: document.documentElement.scrollWidth - document.documentElement.clientWidth, wide: document.documentElement.clientWidth, tall: innerHeight,
	};
}, id );
const at = ( p, id, words, what = '.rf-tm__link' ) => p.locator( `[data-id="${ id }"] ${ what }` ).filter( { hasText: words } ).first();
const press = ( p, id ) => p.locator( `[data-id="${ id }"] .rf-tm__button` ).click();

const right = con( 'tmc0001', [ menu( 'tmright', { items, button_place: 'flex-end' } ) ], { min_height: px( 760 ) } );
const left = con( 'tmc0002', [ menu( 'tmleft1', { items, panel_side: 'start', opens: 'unfold', changes: 'fade', mark: 'uneven', arrow_place: 'before' } ) ], { min_height: px( 760 ) } );

async function site() {
	const wpMenu = php( `$m = wp_create_nav_menu( '${ TAG } menu' ); $a = wp_update_nav_menu_item( $m, 0, [ 'menu-item-title' => 'From WordPress', 'menu-item-url' => home_url( '/?s=wp' ), 'menu-item-status' => 'publish' ] ); $b = wp_update_nav_menu_item( $m, 0, [ 'menu-item-title' => 'Level two', 'menu-item-url' => home_url( '/?s=two' ), 'menu-item-parent-id' => $a, 'menu-item-status' => 'publish' ] ); wp_update_nav_menu_item( $m, 0, [ 'menu-item-title' => 'Level three', 'menu-item-url' => home_url( '/?s=three' ), 'menu-item-parent-id' => $b, 'menu-item-status' => 'publish' ] ); echo wp_get_nav_menu_object( $m )->slug;` );
	const one = page( 'Site', [ right, left,
		con( 'tmc0003', [ menu( 'tmpage1', { items: [ row( 'tab', 'Only', '', { from: 'menu', menu: wpMenu } ) ], display: 'page', panel_width: px( 300 ) } ) ], { min_height: px( 500 ) } ),
		con( 'tmc0004', [ menu( 'tmicon1', { items, mark: 'icon', opn_text: 'Menu', opens: 'drop', sub_open: 'under', press: 'go' } ) ], { min_height: px( 760 ) } ) ] );
	const p = await open();
	await p.goto( one.link, { waitUntil: 'networkidle' } );
	await sleep( 600 );
	let v = await look( p, 'tmright' );
	check( 'closed at first: only the button, named for screen readers', ! v.panel && v.button.w >= 40 && 'false' === v.expanded && 'Open menu' === v.name, v );
	await press( p, 'tmright' );
	await sleep( 700 );
	v = await look( p, 'tmright' );
	check( 'the button opens the panel under it, lined up at the right, in the screen', v.panel && near( v.panel.r, v.button.r ) && near( v.panel.t, v.button.b + 10 ) && 'true' === v.expanded && 'Close menu' === v.name, v );
	check( 'the first tab with its links', 'Visitors' === v.tab && 'Events,The city,Gallery' === v.links.join(), v );
	check( 'no styles of the movement stay behind', 0 === v.left, v.left );
	await p.screenshot( { path: join( SHOTS, 'site-open.png' ) } );

	await at( p, 'tmright', 'The city' ).hover();
	await sleep( 600 );
	v = await look( p, 'tmright' );
	check( 'pointing at a link shows its submenu beside the panel, on the side with room', 1 === v.subs.length && 'left' === v.sub && v.subs[ 0 ].r <= v.panel.l + 14 && v.subs[ 0 ].l >= 0 && 'About it,Parking in the city' === v.subs[ 0 ].words.join(), v );
	const link = await at( p, 'tmright', 'The city' ).boundingBox();
	check( 'level with its link', near( v.subs[ 0 ].t + ( v.subs[ 0 ].h / 2 ), link.y + ( link.height / 2 ), 3 ), [ v.subs[ 0 ], link ] );
	await p.screenshot( { path: join( SHOTS, 'site-submenu.png' ) } );
	await p.mouse.move( v.subs[ 0 ].l + 60, v.subs[ 0 ].t + 20, { steps: 12 } );
	await sleep( 500 );
	check( 'it stays while the pointer moves into it', 1 === ( await look( p, 'tmright' ) ).subs.length );
	await p.mouse.move( 300, 700 );
	await sleep( 700 );
	v = await look( p, 'tmright' );
	check( 'and goes when the pointer leaves; the panel stays', 0 === v.subs.length && v.panel, v );

	await at( p, 'tmright', 'Business', '.rf-tm__tab' ).click();
	await sleep( 600 );
	v = await look( p, 'tmright' );
	check( 'another tab shows its links', 'Business' === v.tab && 'Gift card,Safe city,About us' === v.links.join() && 0 === v.left, v );
	await at( p, 'tmright', 'About us' ).hover();
	await sleep( 500 );
	await at( p, 'tmright', 'Safe city' ).hover();
	await sleep( 500 );
	v = await look( p, 'tmright' );
	check( 'only one submenu at a time', 1 === v.subs.length && 'Campaign' === v.subs[ 0 ].words.join(), v.subs );
	await p.keyboard.press( 'Escape' );
	await sleep( 300 );
	await p.mouse.click( 300, 700 );
	await sleep( 500 );
	check( 'a press elsewhere closes it', ! ( await look( p, 'tmright' ) ).panel );
	await press( p, 'tmright' );
	await sleep( 500 );
	await press( p, 'tmright' );
	await sleep( 500 );
	check( 'its button closes it again', ! ( await look( p, 'tmright' ) ).panel );
	for ( let i = 0; i < 5; i++ ) {
		await press( p, 'tmright' );
	}
	await sleep( 700 );
	v = await look( p, 'tmright' );
	check( 'five quick presses end open, with nothing left over', v.panel && 'true' === v.expanded && 0 === v.left, v );
	await at( p, 'tmright', 'Business', '.rf-tm__tab' ).click();
	await at( p, 'tmright', 'Gift card' ).click();
	await sleep( 500 );
	check( 'a link to a place on this page closes it', ! ( await look( p, 'tmright' ) ).panel && p.url().endsWith( '#gift' ) );

	// The keyboard.
	await p.evaluate( () => scrollTo( 0, 0 ) );
	await p.locator( '[data-id="tmright"] .rf-tm__button' ).focus();
	await p.keyboard.press( 'Enter' );
	await sleep( 500 );
	await p.keyboard.press( 'Tab' );
	await p.keyboard.press( 'ArrowLeft' );
	await sleep( 500 );
	v = await look( p, 'tmright' );
	check( 'keyboard: Enter opens it, the arrow keys change the tab', v.panel && 'Visitors' === v.tab, v );
	for ( let i = 0; i < 3; i++ ) {
		await p.keyboard.press( 'Tab' );
	}
	await p.keyboard.press( 'Enter' );
	await sleep( 400 );
	await p.keyboard.press( 'Tab' );
	v = await look( p, 'tmright' );
	const focused = () => p.evaluate( () => [ document.querySelector( ':focus' ) ].map( ( el ) => el?.innerText || el?.getAttribute( 'aria-label' ) )[ 0 ] );
	check( 'keyboard: the arrow opens the submenu, Tab goes into it', 1 === v.subs.length && 'About it' === await focused(), [ v.subs, await focused() ] );
	await p.keyboard.press( 'Escape' );
	const inside = [ await focused(), ( await look( p, 'tmright' ) ).subs.length ];
	await p.keyboard.press( 'Escape' );
	await sleep( 500 );
	v = await look( p, 'tmright' );
	check( 'keyboard: Escape closes the submenu, then the panel, and goes back to what opened it', 'Links under The city' === inside[ 0 ] && 0 === inside[ 1 ] && ! v.panel && 'Open menu' === await focused(), [ inside, await focused() ] );

	// At the left of the page.
	await p.locator( '[data-id="tmleft1"]' ).scrollIntoViewIfNeeded();
	await press( p, 'tmleft1' );
	await sleep( 600 );
	await at( p, 'tmleft1', 'The city' ).hover();
	await sleep( 500 );
	v = await look( p, 'tmleft1' );
	check( 'at the left of the page the submenu opens at the right', 'right' === v.sub && 1 === v.subs.length && v.subs[ 0 ].l >= v.panel.r - 14 && near( v.panel.l, v.button.l ), v );
	const order = await p.evaluate( () => {
		const r = [ ...document.querySelectorAll( '[data-id="tmleft1"] .has-sub .rf-tm__row' ) ][ 0 ];
		return [ r.querySelector( '.rf-tm__more' ).getBoundingClientRect().left, r.querySelector( '.rf-tm__link' ).getBoundingClientRect().left ];
	} );
	check( 'the arrow can stand before the text', order[ 0 ] < order[ 1 ], order );
	await p.screenshot( { path: join( SHOTS, 'site-left.png' ) } );
	await at( p, 'tmleft1', 'The city' ).click();
	await p.waitForURL( /s=city/ );
	check( 'a click with the mouse goes to the page of a link with a submenu', true );

	// Always on the page, filled by a WordPress menu, one tab.
	await p.goto( one.link, { waitUntil: 'networkidle' } );
	await p.locator( '[data-id="tmpage1"]' ).scrollIntoViewIfNeeded();
	await sleep( 400 );
	v = await look( p, 'tmpage1' );
	check( 'always on the page, from a WordPress menu, and no tabs for one tab', v.panel && near( v.panel.w, 300 ) && ! v.button && ! v.tab && 'From WordPress' === v.links.join(), v );
	await at( p, 'tmpage1', 'From WordPress' ).hover();
	await sleep( 500 );
	v = await look( p, 'tmpage1' );
	check( 'all levels of the WordPress menu are there', 'Level two,Level three' === v.subs[ 0 ]?.words.join(), v.subs );

	await p.locator( '[data-id="tmicon1"]' ).scrollIntoViewIfNeeded();
	await press( p, 'tmicon1' );
	await sleep( 500 );
	await at( p, 'tmicon1', 'The city' ).hover();
	await sleep( 400 );
	const still = ( await look( p, 'tmicon1' ) ).subs.length;
	await p.locator( '[data-id="tmicon1"] .rf-tm__more' ).first().click();
	await sleep( 500 );
	v = await look( p, 'tmicon1' );
	check( 'Under their link: the arrow opens the submenu inside the panel, pointing does not', 0 === still && 'under' === v.sub && 1 === v.subs.length && v.subs[ 0 ].l >= v.panel.l && v.subs[ 0 ].r <= v.panel.r, v );
	const icons = await p.evaluate( () => [ ...document.querySelectorAll( '[data-id="tmicon1"] .rf-tm__button .rf-tm__icon' ) ].map( ( i ) => i.checkVisibility() ) );
	check( 'icons of your own change when it opens; words beside them', 'false,true' === icons.join() && null === v.name && 'Menu' === await p.locator( '[data-id="tmicon1"] .rf-tm__label' ).innerText(), [ icons, v.name ] );
	await p.screenshot( { path: join( SHOTS, 'site-under.png' ) } );

	// A low window: no room for the whole panel.
	await p.setViewportSize( { width: 1280, height: 330 } );
	await p.goto( one.link, { waitUntil: 'networkidle' } );
	await press( p, 'tmright' );
	await sleep( 600 );
	v = await look( p, 'tmright' );
	check( 'in a low window the panel ends on the screen', v.panel.b <= 330, v );
	php( `wp_delete_nav_menu( '${ wpMenu }' );` );
}

async function phone() {
	const one = page( 'Phone', [ right ] );
	const p = await open( PHONE );
	await p.goto( one.link, { waitUntil: 'networkidle' } );
	await sleep( 500 );
	await p.locator( '[data-id="tmright"] .rf-tm__button' ).tap();
	await sleep( 700 );
	let v = await look( p, 'tmright' );
	check( 'phone: the panel fits the screen, with both tabs beside each other', v.panel.l >= 8 && v.panel.r <= 382 && v.over <= 0 && 'under' === v.sub, v );
	await p.screenshot( { path: join( SHOTS, 'phone-open.png' ) } );
	await at( p, 'tmright', 'The city' ).tap();
	await sleep( 600 );
	v = await look( p, 'tmright' );
	check( 'phone: a tap on a link with a submenu opens it under the link, and stays on the page', p.url() === one.link && 1 === v.subs.length && v.subs[ 0 ].r <= v.panel.r && v.subs[ 0 ].b <= v.panel.b, [ p.url(), v ] );
	await p.screenshot( { path: join( SHOTS, 'phone-submenu.png' ) } );
	const small = await p.evaluate( () => [ ...document.querySelectorAll( '.rf-tm__link, .rf-tm__tab, .rf-tm__button' ) ].filter( ( e ) => e.checkVisibility() && e.getBoundingClientRect().height < 40 ).length );
	check( 'phone: everything to tap is at least 40 px high', 0 === small, small );
	await p.locator( '[data-id="tmright"] .rf-tm__more' ).first().tap();
	await sleep( 400 );
	check( 'phone: the arrow closes it again', 0 === ( await look( p, 'tmright' ) ).subs.length );
	await at( p, 'tmright', 'Business', '.rf-tm__tab' ).tap();
	await sleep( 500 );
	await at( p, 'tmright', 'Safe city' ).tap();
	await sleep( 500 );
	v = await look( p, 'tmright' );
	check( 'phone: a link without an address only opens its submenu', 1 === v.subs.length && 'Campaign' === v.subs[ 0 ].words.join(), v );
	await p.setViewportSize( { width: 390, height: 360 } );
	await sleep( 400 );
	await at( p, 'tmright', 'About us' ).tap();
	await sleep( 500 );
	const rolls = await p.evaluate( () => {
		const e = document.querySelector( '.rf-tm__panel' );
		return [ e.scrollHeight > e.clientHeight, e.getBoundingClientRect().bottom <= innerHeight + 1 ];
	} );
	check( 'phone: a menu taller than the screen scrolls inside its panel', rolls[ 0 ] && rolls[ 1 ], rolls );
	await p.setViewportSize( { width: 390, height: 844 } );
	await at( p, 'tmright', 'Visitors', '.rf-tm__tab' ).tap();
	await at( p, 'tmright', 'The city' ).tap();
	await sleep( 400 );
	await at( p, 'tmright', 'The city' ).tap();
	await p.waitForURL( /s=city/ );
	check( 'phone: the second tap goes to its page', true );

	const t = await open( { viewport: { width: 820, height: 1180 }, hasTouch: true } );
	await t.goto( one.link, { waitUntil: 'networkidle' } );
	await t.locator( '[data-id="tmright"] .rf-tm__button' ).tap();
	await sleep( 600 );
	await at( t, 'tmright', 'The city' ).tap();
	await sleep( 500 );
	v = await look( t, 'tmright' );
	check( 'tablet: there is room, so a tap opens it beside the panel', 'left' === v.sub && 1 === v.subs.length && v.subs[ 0 ].l >= 0 && v.over <= 0, v );
	await t.screenshot( { path: join( SHOTS, 'tablet.png' ) } );

	const calm = await open( { reducedMotion: 'reduce' } );
	await calm.goto( one.link, { waitUntil: 'networkidle' } );
	await sleep( 300 );
	await press( calm, 'tmright' );
	v = await look( calm, 'tmright' );
	check( 'reduced motion: open at once', v.panel && 0 === v.left, v );
}

async function header() {
	const id = php( `
		$doc = Refraction\\Plugin::$instance->documents->create( 'header', [ 'post_title' => '${ TAG } header', 'post_status' => 'publish' ] );
		$doc->save( [ 'elements' => json_decode( base64_decode( '${ b64( [ con( 'tmch001', [ menu( 'tmhead1', { items, button_place: 'flex-end' } ) ], { padding: { unit: 'px', top: '16', right: '20', bottom: '16', left: '20', isLinked: false } } ) ] ) }' ), true ), 'settings' => [ 'refraction_display_conditions' => [ 'include/general' ], 'rf_header_position' => 'fixed', 'rf_header_hide' => 'slide', 'post_status' => 'publish' ] ] );
		echo $doc->get_main_id();` );
	made.push( id );
	const long = page( 'Long', [ con( 'tmcl001', [ text( 'tmhl001', 'Long page' ) ], { min_height: px( 3000 ) } ) ] );
	const p = await open();
	await p.goto( parking.link, { waitUntil: 'networkidle' } );
	await sleep( 500 );
	await press( p, 'tmhead1' );
	await sleep( 600 );
	let v = await look( p, 'tmhead1' );
	check( 'header: on a page of a submenu that link is marked, and the one above it', 'Parking in the city' === v.page && 2 === v.current.length && 'Visitors' === v.tab, v );
	await p.goto( `${ BASE }/?s=Board`, { waitUntil: 'networkidle' } );
	await sleep( 500 );
	await press( p, 'tmhead1' );
	await sleep( 600 );
	v = await look( p, 'tmhead1' );
	check( 'header: it opens with the tab of the page they are on', 'Business' === v.tab && 'Board' === v.page, v );
	await p.goto( long.link, { waitUntil: 'networkidle' } );
	await sleep( 500 );
	await p.mouse.move( 600, 500 );
	await p.mouse.wheel( 0, 500 );
	await sleep( 700 );
	await p.mouse.wheel( 0, -120 );
	await sleep( 900 );
	await press( p, 'tmhead1' );
	await sleep( 600 );
	await at( p, 'tmhead1', 'The city' ).hover();
	await sleep( 500 );
	v = await look( p, 'tmhead1' );
	check( 'header: halfway down the page the open menu lies over the page', v.panel && v.panel.t > 0 && 1 === v.subs.length && await p.evaluate( ( [ x, y ] ) => !! document.elementFromPoint( x, y )?.closest( '.rf-tm' ), [ v.subs[ 0 ].l + 20, v.subs[ 0 ].t + 20 ] ), v );
	await p.screenshot( { path: join( SHOTS, 'header.png' ) } );
	await p.mouse.wheel( 0, 300 );
	await sleep( 900 );
	check( 'header: it does not hide while its menu is open', ( await look( p, 'tmhead1' ) ).button.t >= 0 );

	// A page being edited shows its header around it: closed.
	const e = await editor( long.id );
	const shut = await e.frame.evaluate( () => document.querySelector( '[data-id="tmhead1"] .rf-tm__panel' )?.hidden );
	check( 'header: closed around another page in Edit Mode', true === shut, shut );
}

async function editor( id ) {
	const p = await open( { viewport: { width: 1500, height: 900 } } );
	await p.goto( `${ BASE }/wp-login.php` );
	await p.fill( '#user_login', 'admin' );
	await p.fill( '#user_pass', 'admin' );
	await Promise.all( [ p.waitForURL( /wp-admin/, { timeout: 60000 } ), p.click( '#wp-submit' ) ] );
	await p.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction`, { waitUntil: 'domcontentloaded', timeout: 60000 } );
	await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 60000 } );
	await sleep( 3000 );
	return { p, frame: p.frame( { name: 'refraction-preview-iframe' } ) };
}

async function edit() {
	const one = page( 'Edit', [ con( 'tmc0001', [ menu( 'tmedit1', { items, button_place: 'center' } ) ], { min_height: px( 700 ) } ) ] );
	const { p, frame } = await editor( one.id );
	const set = async ( settings, wait = 1600 ) => {
		await p.evaluate( ( s ) => window.$e.run( 'document/elements/settings', { container: window.refraction.getContainer( 'tmedit1' ), settings: s } ), settings );
		await sleep( wait );
	};
	const css = ( selector, key ) => frame.evaluate( ( [ q, k ] ) => getComputedStyle( document.querySelector( `[data-id="tmedit1"] ${ q }` ) )[ k ], [ selector, key ] );
	let v = await look( frame, 'tmedit1' );
	check( 'Edit Mode: open, so it can be designed', v.panel && 'Visitors' === v.tab, v );
	await p.evaluate( () => window.$e.run( 'document/elements/select', { container: window.refraction.getContainer( 'tmedit1' ) } ) );
	await sleep( 1200 );
	await p.screenshot( { path: join( SHOTS, 'editor.png' ) } );

	let asked = 0;
	p.on( 'request', ( r ) => {
		asked += /render_widget/.test( r.postData() || '' ) ? 1 : 0;
	} );
	await frame.locator( '[data-id="tmedit1"] .rf-tm__tab' ).nth( 1 ).click();
	await sleep( 500 );
	check( 'Edit Mode: a tab opens with a press', 'Business' === ( await look( frame, 'tmedit1' ) ).tab );
	await p.evaluate( () => {
		const c = window.refraction.getContainer( 'tmedit1' ).repeaters.items.children[ 7 ];
		window.$e.run( 'document/elements/settings', { container: c, settings: { label: 'Gift <b>cards</b>' }, options: { external: true } } );
	} );
	await sleep( 900 );
	v = await look( frame, 'tmedit1' );
	check( 'Edit Mode: typing changes the words in place, without drawing it again', 'Gift <b>cards</b>' === v.links[ 0 ] && 'Business' === v.tab && 0 === asked, [ v.links, asked ] );
	await set( { mark: 'uneven', arrow_place: 'before' } );
	v = await look( frame, 'tmedit1' );
	check( 'Edit Mode: a setting that draws it again keeps the open tab', asked > 0 && 'Business' === v.tab && v.panel && await frame.locator( '[data-id="tmedit1"] .rf-tm__mark--uneven' ).count(), [ asked, v ] );
	await set( { preview: 'sub' } );
	v = await look( frame, 'tmedit1' );
	check( 'Edit Mode: Show In Edit Mode > with a submenu', 1 === v.subs.length, v );
	await p.screenshot( { path: join( SHOTS, 'editor-submenu.png' ) } );
	await set( { sub_open: 'under' } );
	v = await look( frame, 'tmedit1' );
	check( 'Edit Mode: Submenus open under their link', 'under' === v.sub && 1 === v.subs.length, v );
	await set( { sub_open: 'beside', panel_width: px( 420 ), panel_background_background: 'classic', panel_background_color: '#112233', sheet_background: '#fefae0', tab_look_background: '#334455', tab_look_color: '#ffffff', tab_open_color: '#aa0000', link_look_color: '#005500', link_padding: { unit: 'px', top: '9', right: '4', bottom: '9', left: '4', isLinked: false }, sub_background_background: 'classic', sub_background_color: '#ffeedd', button_size: px( 60 ), mark_line: px( 4 ), mark_color: '#00ff00', open_background: '#cc2288', arrow_size: px( 20 ), arrow_color: '#ff8800', sub_link_look_color: '#0000ff', panel_box_corners: { unit: 'px', top: '3', right: '3', bottom: '3', left: '3', isLinked: true } } );
	const got = {
		width: await css( '.rf-tm__panel', 'width' ), panel: await css( '.rf-tm__panel', 'backgroundColor' ), corner: await css( '.rf-tm__panel', 'borderTopLeftRadius' ), sheet: await css( '.rf-tm__sheets', 'backgroundColor' ), closed: await css( '.rf-tm__tab[aria-selected="false"]', 'backgroundColor' ), closedInk: await css( '.rf-tm__tab[aria-selected="false"]', 'color' ), open: await css( '.rf-tm__tab[aria-selected="true"]', 'color' ), link: await css( '.rf-tm__list > li:first-child .rf-tm__link', 'color' ), pad: await css( '.rf-tm__link', 'paddingTop' ), sub: await css( '.rf-tm__sub', 'backgroundColor' ), size: await css( '.rf-tm__button', 'width' ), line: await css( '.rf-tm__mark i', 'height' ), mark: await css( '.rf-tm__mark', 'color' ), pressed: await css( '.rf-tm__button', 'backgroundColor' ), arrow: await css( '.rf-tm__more', 'fontSize' ), subLink: await css( '.rf-tm__sub .rf-tm__link', 'color' ),
	};
	const want = { width: '420px', panel: 'rgb(17, 34, 51)', corner: '3px', sheet: 'rgb(254, 250, 224)', closed: 'rgb(51, 68, 85)', closedInk: 'rgb(255, 255, 255)', open: 'rgb(170, 0, 0)', link: 'rgb(0, 85, 0)', pad: '9px', sub: 'rgb(255, 238, 221)', size: '60px', line: '4px', mark: 'rgb(0, 255, 0)', pressed: 'rgb(204, 34, 136)', arrow: '20px', subLink: 'rgb(0, 0, 255)' };
	const wrong = Object.keys( want ).filter( ( k ) => got[ k ] !== want[ k ] ).map( ( k ) => `${ k }: ${ got[ k ] }` );
	check( 'Edit Mode: every style setting shows at once', 0 === wrong.length, wrong );
	await p.screenshot( { path: join( SHOTS, 'editor-styled.png' ) } );
	await set( { preview: 'closed' } );
	check( 'Edit Mode: Show In Edit Mode > Closed', ! ( await look( frame, 'tmedit1' ) ).panel );

	// The row pressed in the panel.
	await p.evaluate( () => window.$e.run( 'panel/editor/open', { model: window.refraction.getContainer( 'tmedit1' ).model, view: window.refraction.getContainer( 'tmedit1' ).view } ) );
	await sleep( 1200 );
	const rows = p.locator( '.refraction-control-items .refraction-repeater-row-item-title' );
	const steps = await rows.evaluateAll( ( all ) => all.slice( 0, 4 ).map( ( r ) => r.querySelector( 'span' )?.style.paddingInlineStart ) );
	check( 'panel: rows step in by what they belong to', '0px,14px,14px,28px' === steps.join(), steps );
	await rows.nth( 3 ).click();
	await sleep( 900 );
	v = await look( frame, 'tmedit1' );
	check( 'panel: a row pressed shows its tab and submenu', v.panel && 'Visitors' === v.tab && 1 === v.subs.length, v );
	await p.screenshot( { path: join( SHOTS, 'editor-row.png' ) } );
	// A new one, as dropped from the panel.
	const fresh = await p.evaluate( () => window.$e.run( 'document/elements/create', { container: window.refraction.getContainer( 'tmc0001' ), model: { elType: 'widget', widgetType: 'refraction-tabbed-menu' } } ).id );
	await sleep( 2200 );
	v = await look( frame, fresh );
	check( 'a new one starts with two tabs', v.panel && 'Tab 1' === v.tab && 'Link 1,Link 2,Link 3' === v.links.join(), v );
}

try {
	for ( const [ part, run ] of Object.entries( { site, phone, header, editor: edit } ) ) {
		if ( runs( part ) ) {
			await run();
		}
	}
} catch ( e ) {
	check( 'the check ran to its end', false, e.message );
} finally {
	await browser.close();
	php( `foreach ( [ ${ made.join( ',' ) } ] as $id ) { wp_delete_post( $id, true ); }` );
}

const said = existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( logStart ).split( '\n' ).filter( ( l ) => /PHP (Warning|Fatal|Notice|Deprecated)/.test( l ) ) : [];
check( 'no PHP warnings', 0 === said.length, said.slice( 0, 3 ) );
check( 'no script errors', 0 === errors.length, errors.slice( 0, 3 ) );
console.log( failures ? `${ failures } failed` : 'all passed' );
process.exit( failures ? 1 : 0 );

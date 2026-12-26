#!/usr/bin/env node
/**
 * The Refraction workspace (0.204.0): the frame, menu, finder, Home and settings layout of the Refraction area in the
 * WordPress dashboard. See docs/refraction/workspace.md.
 *
 * Usage: node scripts/check-workspace.mjs --site DIR --port N [--shots DIR]
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const { chromium } = createRequire( import.meta.url )( 'playwright' );
const arg = ( name, fallback ) => {
	const i = process.argv.indexOf( `--${ name }` );
	return i >= 0 ? process.argv[ i + 1 ] : fallback;
};
const SITE = arg( 'site', '/tmp/refraction-site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8766' ) }`;
const SHOTS = arg( 'shots', '/tmp/workspace-shots' );
mkdirSync( SHOTS, { recursive: true } );

let passed = 0;
const failures = [];
const check = ( name, good, detail = '' ) => {
	if ( good ) {
		passed++;
		console.log( `ok    ${ name }` );
	} else {
		failures.push( name );
		console.error( `FAIL  ${ name }${ detail ? ` (${ detail })` : '' }` );
	}
};
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', '/tmp/rsite-dl/wpcli.phar', '--allow-root', `--path=${ join( SITE, 'wordpress' ) }`, ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ).trim();

const PAGES = [
	[ 'home', 'admin.php?page=refraction', 'Home' ],
	[ 'theme-builder', 'admin.php?page=refraction-theme-builder', 'Theme Builder' ],
	[ 'templates', 'edit.php?post_type=refraction_library', 'Saved Templates' ],
	[ 'floating', 'edit.php?post_type=e-floating-buttons', 'Floating Elements' ],
	[ 'builder', 'admin.php?page=refraction-builder', 'Builder' ],
	[ 'submissions', 'admin.php?page=refraction-submissions', 'Submissions' ],
	[ 'events', 'edit.php?post_type=refraction_event', 'Events' ],
	[ 'bookings', 'edit.php?post_type=refraction_booking', 'Events' ],
	[ 'event-categories', 'edit-tags.php?taxonomy=refraction_event_cat&post_type=refraction_event', 'Events' ],
	[ 'event-types', 'admin.php?page=refraction-event-types', 'Event types' ],
	[ 'custom-fonts', 'admin.php?page=refraction-custom-fonts', 'Custom Fonts' ],
	[ 'custom-icons', 'admin.php?page=refraction-custom-icons', 'Custom Icons' ],
	[ 'custom-code', 'admin.php?page=refraction-custom-code', 'Custom Code' ],
	[ 'settings', 'admin.php?page=refraction-settings', 'Settings' ],
	[ 'addons', 'admin.php?page=refraction-addons', 'Add-ons' ],
	[ 'element-manager', 'admin.php?page=refraction-element-manager', 'Element Manager' ],
	[ 'role-manager', 'admin.php?page=refraction-role-manager', 'Role Manager' ],
	[ 'tools', 'admin.php?page=refraction-tools', 'Tools' ],
	[ 'system-info', 'admin.php?page=refraction-system-info', 'System Info' ],
];

const lum = ( c ) => c.map( ( v ) => ( ( v /= 255 ) <= 0.03928 ? v / 12.92 : ( ( v + 0.055 ) / 1.055 ) ** 2.4 ) ).reduce( ( s, v, i ) => s + ( v * [ 0.2126, 0.7152, 0.0722 ][ i ] ), 0 );
const rgb = ( s ) => ( String( s ).match( /[\d.]+/g ) || [] ).slice( 0, 3 ).map( ( n ) => Number( n ) * ( String( s ).startsWith( 'color(srgb' ) ? 255 : 1 ) );
const contrast = ( a, b ) => {
	const [ x, y ] = [ lum( rgb( a ) ), lum( rgb( b ) ) ].sort( ( m, n ) => n - m );
	return ( x + 0.05 ) / ( y + 0.05 );
};

// A page to come back to, a header that is in use, and an editor account.
const DATA = JSON.stringify( [ { id: 'aa11bb1', elType: 'container', isInner: false, settings: { background_background: 'classic', background_color: '#092351' }, elements: [ { id: 'aa11bb2', elType: 'widget', widgetType: 'heading', settings: { title: 'Hello' }, elements: [] }, { id: 'aa11bb3', elType: 'widget', widgetType: 'button', settings: {}, elements: [] } ] }, { id: 'aa11bb4', elType: 'container', isInner: false, settings: { flex_direction: 'row' }, elements: [ { id: 'aa11bb5', elType: 'widget', widgetType: 'image', settings: {}, elements: [] }, { id: 'aa11bb6', elType: 'widget', widgetType: 'text-editor', settings: {}, elements: [] } ] } ] );
const make = ( type, title, meta ) => {
	const id = wp( 'post', 'create', `--post_type=${ type }`, '--post_status=publish', `--post_title=${ title }`, '--porcelain' );
	wp( 'eval', `foreach ( json_decode( base64_decode( '${ Buffer.from( JSON.stringify( meta ) ).toString( 'base64' ) }' ), true ) as $k => $v ) { update_post_meta( ${ id }, $k, wp_slash( $v ) ); }` );
	return id;
};
const pageId = make( 'page', 'Workspace check page', { _refraction_edit_mode: 'builder', _refraction_template_type: 'wp-page', _refraction_data: DATA } );
const headerId = make( 'refraction_library', 'Workspace check header', { _refraction_edit_mode: 'builder', _refraction_template_type: 'header', _refraction_conditions: [ 'include/general' ], _refraction_data: DATA } );

const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium' } );

async function login( user, viewport, extra = {} ) {
	const ctx = await browser.newContext( { viewport, ...extra } );
	const page = await ctx.newPage();
	const errors = [];
	page.on( 'console', ( m ) => 'error' === m.type() && ! /favicon|Failed to load resource/.test( m.text() ) && errors.push( m.text() ) );
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	await page.goto( `${ BASE }/wp-login.php` );
	await page.fill( '#user_login', user );
	await page.fill( '#user_pass', user );
	await Promise.all( [ page.waitForURL( /wp-admin/ ), page.click( '#wp-submit' ) ] );
	return { ctx, page, errors };
}
const open = ( page, path ) => page.goto( `${ BASE }/wp-admin/${ path }`, { waitUntil: 'load' } );

try {
	const { page, errors } = await login( 'admin', { width: 1360, height: 850 } );

	// ---------- the frame, on every screen
	for ( const [ name, path, current ] of PAGES ) {
		errors.length = 0;
		await open( page, path );
		await page.waitForTimeout( 'element-manager' === name ? 1500 : 250 );
		const got = await page.evaluate( () => {
			const box = ( s ) => document.querySelector( s )?.getBoundingClientRect();
			const nav = box( '.rfws-nav' );
			const h1 = [ ...document.querySelectorAll( '#wpbody-content h1' ) ].find( ( e ) => e.getBoundingClientRect().height > 2 )?.getBoundingClientRect();
			scrollTo( 0, 1e6 );
			const last = [ ...document.querySelectorAll( '#wpbody-content .wrap' ) ].pop()?.getBoundingClientRect();
			const out = {
				nav: nav && { x: nav.x, w: nav.width, h: nav.height },
				h1: h1 && { x: h1.x },
				top: box( '.rfws-top' )?.right,
				font: [ ...new Set( [ ...document.querySelectorAll( '#wpbody-content :is(h1, h2, p, th, td, label, button, .button)' ) ].filter( ( e ) => e.offsetWidth && ! e.closest( '[class*=specimen], .CodeMirror, [class*=Mui]' ) ).map( ( e ) => getComputedStyle( e ).fontFamily ) ) ],
				covered: [ ...document.querySelectorAll( '#wpbody-content label > input[type=checkbox]' ) ].filter( ( i ) => {
					const range = document.createRange();
					range.selectNodeContents( i.parentElement );
					range.setStartAfter( i );
					const text = [ ...range.getClientRects() ].find( ( q ) => q.width > 1 );
					const me = i.getBoundingClientRect();
					return text && me.width && text.top < me.bottom - 4 && text.left < me.right && text.right > me.left;
				} ).length,
				groups: document.querySelectorAll( '.rfws-nav__group' ).length,
				current: [ ...document.querySelectorAll( '.rfws-nav [aria-current="page"]' ) ].map( ( e ) => e.textContent.trim() ),
				folded: document.body.classList.contains( 'folded' ),
				old: !! document.querySelector( '#editor-one-top-bar' ),
				overflow: document.documentElement.scrollWidth - innerWidth,
				footer: document.querySelector( '#wpfooter' )?.getBoundingClientRect().height || 0,
				end: last ? last.bottom - innerHeight : 0,
			};
			scrollTo( 0, 0 );
			return out;
		} );
		const bad = [];
		if ( ! got.nav || got.nav.w < 180 || got.nav.h < 500 ) { bad.push( `menu ${ JSON.stringify( got.nav ) }` ); }
		if ( ! got.h1 || ! got.nav || got.h1.x < got.nav.x + got.nav.w + 16 ) { bad.push( `title ${ JSON.stringify( got.h1 ) } beside the menu` ); }
		if ( got.top < 1360 ) { bad.push( `the frame ends at ${ got.top }px` ); }
		if ( got.font.length > 1 ) { bad.push( `${ got.font.length } typefaces: ${ got.font.join( ' + ' ).slice( 0, 160 ) }` ); }
		if ( got.covered ) { bad.push( `${ got.covered } switches lie over their text` ); }
		if ( got.groups < 4 ) { bad.push( `${ got.groups } groups` ); }
		// Refraction Pro 0.8.0 has one entry for the four event screens.
		const lit = [ current, ...( /^Event/.test( current ) ? [ 'Events and bookings' ] : [] ) ];
		if ( 1 !== got.current.length || ! lit.includes( got.current[ 0 ] ) ) { bad.push( `current is "${ got.current }"` ); }
		if ( ! got.folded ) { bad.push( 'WordPress menu not folded' ); }
		if ( got.old ) { bad.push( 'old top bar' ); }
		if ( got.overflow > 0 ) { bad.push( `${ got.overflow }px too wide` ); }
		if ( got.footer ) { bad.push( 'WordPress footer lies over the page' ); }
		if ( got.end > 1 ) { bad.push( `the end is ${ got.end }px out of reach` ); }
		if ( errors.length ) { bad.push( `console: ${ errors[ 0 ] }` ); }
		check( `${ name }: framed, "${ current }" is current, nothing cut off`, ! bad.length, bad.join( '; ' ) );
		await page.screenshot( { path: join( SHOTS, `desktop-${ name }.png` ) } );
	}

	// ---------- WordPress's own menu
	const unfold = () => page.evaluate( () => document.body.classList.contains( 'folded' ) && document.querySelector( '#collapse-button' ).click() );
	await open( page, 'index.php' );
	await unfold();
	await open( page, 'index.php' );
	check( 'the Dashboard keeps the wide WordPress menu and no frame', await page.evaluate( () => ! document.body.classList.contains( 'folded' ) && ! document.querySelector( '.rfws-top' ) ) );
	await open( page, 'admin.php?page=refraction' );
	await page.click( '#collapse-button' );
	await open( page, 'admin.php?page=refraction-tools' );
	check( 'opening the WordPress menu on a Refraction screen is remembered', await page.evaluate( () => ! document.body.classList.contains( 'folded' ) ) );
	check( 'both menus fit side by side', await page.evaluate( () => document.documentElement.scrollWidth <= innerWidth && document.querySelector( '.rfws-nav' ).getBoundingClientRect().x >= 160 ) );
	await page.click( '#collapse-button' );
	await open( page, 'index.php' );
	check( 'folding it there leaves the rest of the dashboard as it was', await page.evaluate( () => ! document.body.classList.contains( 'folded' ) ) );
	await unfold();

	// ---------- a notice, as WordPress places it
	await open( page, 'admin.php?page=refraction' );
	check( 'Home gives notices a place above its title', await page.evaluate( () => {
		const end = document.querySelector( '.rfws-home .wp-header-end' );
		return !! end && !! ( end.compareDocumentPosition( document.querySelector( '.rfws-home h1' ) ) & Node.DOCUMENT_POSITION_FOLLOWING );
	} ) );

	// ---------- finder
	await open( page, 'admin.php?page=refraction' );
	await page.keyboard.press( '/' );
	check( '"/" puts the cursor in the finder', await page.evaluate( () => 'rfws-find' === document.activeElement.id ) );
	await page.keyboard.type( 'disable default col' );
	await page.waitForSelector( '#rfws-find-list [role=option]' );
	const first = await page.evaluate( () => document.querySelector( '#rfws-find-list [aria-selected="true"]' )?.textContent );
	check( 'the finder finds a setting by its name', /Disable Default Colors/.test( first ) && /Settings/.test( first ), first );
	await page.screenshot( { path: join( SHOTS, 'finder.png' ) } );
	await Promise.all( [ page.waitForURL( /refraction-settings/ ), page.keyboard.press( 'Enter' ) ] );
	check( 'Enter opens the setting\'s tab', /page=refraction-settings#tab-general/.test( page.url() ), page.url() );
	await page.waitForTimeout( 500 );
	await page.fill( '#rfws-find', 'replace url' );
	await page.waitForSelector( '#rfws-find-list [role=option]' );
	await Promise.all( [ page.waitForURL( /refraction-tools/ ), page.keyboard.press( 'Enter' ) ] );
	check( 'the finder opens a Tools tab', /#tab-replace_url/.test( page.url() ), page.url() );
	await page.fill( '#rfws-find', 'workspace check' );
	await page.waitForSelector( '#rfws-find-list [role=option]' );
	check( 'the finder finds a page by its title', /Workspace check/.test( await page.textContent( '#rfws-find-list' ) ) );
	await page.fill( '#rfws-find', 'zzzzqq' );
	await page.waitForTimeout( 200 );
	check( 'nothing found says so', /Nothing/.test( await page.textContent( '#rfws-find-list' ) ) );
	await page.keyboard.press( 'Escape' );
	check( 'Escape closes the finder', ! await page.isVisible( '#rfws-find-list' ) );
	await page.fill( '#rfws-find', 'performance' );
	await page.waitForSelector( '#rfws-find-list [role=option]' );
	await open( page, 'admin.php?page=refraction-settings' );
	await page.fill( '#rfws-find', 'performance' );
	await page.waitForSelector( '#rfws-find-list [role=option]' );
	await page.click( '#rfws-find-list [role=option] >> nth=0' );
	await page.waitForTimeout( 400 );
	check( 'a tab of the same screen opens without a reload', await page.isVisible( '#tab-performance' ) );

	// ---------- New
	await page.click( '.rfws-new__button' );
	const items = await page.evaluate( () => [ ...document.querySelectorAll( '.rfws-new__menu a' ) ].filter( ( a ) => a.offsetHeight ).map( ( a ) => a.textContent.trim() ) );
	check( 'New lists what can be made', [ 'Page', 'Header', 'Footer', 'Popup', 'Form', 'Event' ].every( ( t ) => items.includes( t ) ), items.join() );
	await page.keyboard.press( 'Escape' );
	check( 'Escape closes New and gives the focus back', await page.evaluate( () => ! document.querySelector( '.rfws-new__menu' ).offsetHeight && document.activeElement.matches( '.rfws-new__button' ) ) );
	await page.click( '.rfws-new__button' );
	await page.click( '.rfws-new__menu a:text-is("Form")' );
	await page.waitForSelector( '#rf-wizard-form .rf-wizard__dialog', { state: 'visible', timeout: 15000 } ).catch( () => {} );
	check( 'New > Form opens the form wizard', await page.isVisible( '#rf-wizard-form .rf-wizard__dialog' ), page.url() );
	await open( page, 'admin.php?page=refraction' );
	await page.click( '.rfws-new__button' );
	await page.click( '.rfws-new__menu a:text-is("Header")' );
	await page.waitForFunction( () => 'header' === document.querySelector( '#refraction-new-template__form select' )?.value, null, { timeout: 15000 } ).catch( () => {} );
	check( 'New > Header opens the template dialog on Header', 'header' === await page.evaluate( () => document.querySelector( '#refraction-new-template__form select' )?.value ), page.url() );

	// ---------- Home
	await open( page, 'admin.php?page=refraction' );
	const home = await page.evaluate( ( id ) => ( {
		maps: document.querySelectorAll( '.rfws-home .rfws-map svg' ).length,
		mine: !! document.querySelector( `.rfws-home a[href*="post=${ id }&action=refraction"]` ),
		navy: !! document.querySelector( '.rfws-home .rfws-map svg [fill="#092351"]' ),
		parts: [ ...document.querySelectorAll( '.rfws-parts__row' ) ].map( ( r ) => r.textContent.replace( /\s+/g, ' ' ).trim() ),
	} ), pageId );
	check( 'Home shows recent pages as maps, with their own colours', home.maps > 0 && home.mine && home.navy, JSON.stringify( home ) );
	check( 'Home lists the site parts and says which are used', home.parts.length >= 6 && /Workspace check header/.test( home.parts[ 0 ] ) && home.parts.some( ( t ) => /theme/i.test( t ) ), home.parts.join( ' | ' ) );
	wp( 'option', 'update', 'refraction_maintenance_mode_mode', 'coming_soon' );
	await open( page, 'admin.php?page=refraction' );
	check( 'Home warns that visitors cannot see the site', /Coming Soon/i.test( await page.textContent( '.rfws-home' ) ) );
	wp( 'option', 'delete', 'refraction_maintenance_mode_mode' );

	// ---------- settings
	await open( page, 'admin.php?page=refraction-settings' );
	const set = await page.evaluate( () => {
		const tabs = [ ...document.querySelectorAll( '#refraction-settings-tabs-wrapper a' ) ].map( ( a ) => a.getBoundingClientRect() );
		const save = document.querySelector( '#submit' ).getBoundingClientRect();
		return { column: tabs.every( ( t ) => Math.abs( t.x - tabs[ 0 ].x ) < 2 ) && tabs[ 1 ].y > tabs[ 0 ].y, beside: document.querySelector( '#refraction-settings-form' ).getBoundingClientRect().x > tabs[ 0 ].right, save: save.bottom <= innerHeight, title: document.querySelector( '.wrap h1' ).textContent.trim() };
	} );
	check( 'Settings: its parts are a column beside the settings, Save Changes in view', set.column && set.beside && set.save && 'Settings' === set.title, JSON.stringify( set ) );
	await page.click( '#refraction-settings-tab-advanced' );
	await page.evaluate( () => scrollTo( 0, 0 ) );
	check( 'Save Changes stays in view on a long tab', await page.evaluate( () => document.querySelector( '#submit' ).getBoundingClientRect().bottom <= innerHeight ) );

	// ---------- every theme
	for ( const theme of [ 'daylight', 'graphite', 'ember', 'blueprint', 'contrast', '' ] ) {
		wp( 'user', 'meta', 'update', '1', 'refraction_ui_theme', theme || 'auto' );
		await open( page, 'admin.php?page=refraction' );
		const c = await page.evaluate( () => {
			const bg = ( e ) => {
				for ( ; e; e = e.parentElement ) {
					const v = getComputedStyle( e ).backgroundColor;
					if ( 'rgba(0, 0, 0, 0)' !== v && ! /, 0\.\d+\)$|\/ 0\.\d+\)$/.test( v ) ) { return v; }
				}
				return 'rgb(255, 255, 255)';
			};
			return [ '.rfws-nav__link', '.rfws-nav [aria-current="page"]', '.rfws-nav__title', '.rfws-brand', '.rfws-find input', '.rfws-new__button', '.rfws-view', '.rfws-home h1', '.rfws-home h2', '.rfws-page__meta', '.rfws-parts__row', '.rfws-home .button-primary' ].map( ( s ) => {
				const e = document.querySelector( s );
				return e ? [ s, getComputedStyle( e ).color, bg( e ) ] : [ s, 'missing', '' ];
			} );
		} );
		const low = c.filter( ( [ , ink, bg ] ) => 'missing' === ink || contrast( ink, bg ) < 4.5 ).map( ( [ s, a, b ] ) => `${ s } ${ a } on ${ b }` );
		check( `${ theme || 'automatic' }: text on the frame and Home is AA`, ! low.length, low.join( '; ' ) );
		await page.screenshot( { path: join( SHOTS, `theme-${ theme || 'automatic' }.png` ) } );
	}
	wp( 'user', 'meta', 'delete', '1', 'refraction_ui_theme' );

	// ---------- phone
	const phone = await login( 'admin', { width: 390, height: 844 }, { hasTouch: true, isMobile: true } );
	for ( const [ name, path ] of PAGES ) {
		await open( phone.page, path );
		await phone.page.waitForTimeout( 'element-manager' === name ? 1500 : 200 );
		const m = await phone.page.evaluate( () => ( { over: document.documentElement.scrollWidth - document.documentElement.clientWidth, nav: document.querySelector( '.rfws-nav' )?.getBoundingClientRect().right > 0, h1: [ ...document.querySelectorAll( '#wpbody-content h1' ) ].find( ( e ) => e.offsetHeight > 2 )?.getBoundingClientRect().x } ) );
		check( `phone, ${ name }: fits, the menu is put away`, m.over <= 0 && ! m.nav && m.h1 >= 12, JSON.stringify( m ) );
		await phone.page.screenshot( { path: join( SHOTS, `phone-${ name }.png` ) } );
	}
	await open( phone.page, 'admin.php?page=refraction' );
	await phone.page.tap( '.rfws-menu' );
	await phone.page.waitForTimeout( 400 );
	const drawer = await phone.page.evaluate( () => ( { x: document.querySelector( '.rfws-nav' ).getBoundingClientRect().x, gap: document.querySelector( '.rfws-nav' ).getBoundingClientRect().y - document.querySelector( '.rfws-top' ).getBoundingClientRect().bottom, inside: document.querySelector( '.rfws-nav' ).contains( document.activeElement ), expanded: document.querySelector( '.rfws-menu' ).getAttribute( 'aria-expanded' ), small: [ ...document.querySelectorAll( '.rfws-nav__link' ) ].filter( ( a ) => a.offsetHeight < 40 ).length } ) );
	check( 'phone: the menu opens over the page, takes the focus, fingers can hit it', drawer.x >= 0 && Math.abs( drawer.gap ) < 1 && drawer.inside && 'true' === drawer.expanded && ! drawer.small, JSON.stringify( drawer ) );
	await phone.page.screenshot( { path: join( SHOTS, 'phone-menu.png' ) } );
	await phone.page.keyboard.press( 'Escape' );
	await phone.page.waitForTimeout( 400 );
	check( 'phone: Escape puts the menu away', await phone.page.evaluate( () => document.querySelector( '.rfws-nav' ).getBoundingClientRect().right <= 0 && document.activeElement.matches( '.rfws-menu' ) ) );
	await phone.page.tap( '.rfws-menu' );
	await phone.page.waitForTimeout( 400 );
	await Promise.all( [ phone.page.waitForURL( /refraction-tools/ ), phone.page.tap( '.rfws-nav__link:text-is("Tools")' ) ] );
	check( 'phone: a menu entry opens its screen', /refraction-tools/.test( phone.page.url() ) );
	await phone.ctx.close();

	// ---------- an editor's account sees only what it may open
	const ed = await login( 'editor', { width: 1360, height: 850 } );
	await open( ed.page, 'admin.php?page=refraction' );
	const mine = await ed.page.evaluate( () => ( { nav: [ ...document.querySelectorAll( '.rfws-nav__link' ) ].map( ( a ) => a.textContent.trim() ), text: document.querySelector( '.rfws-home' )?.textContent || '' } ) );
	check( 'an editor sees no settings', mine.nav.includes( 'Home' ) && ! [ 'Settings', 'Tools', 'Role Manager', 'Submissions' ].some( ( t ) => mine.nav.includes( t ) ), mine.nav.join() );
	await ed.page.fill( '#rfws-find', 'disable default' );
	await ed.page.waitForTimeout( 900 );
	check( 'an editor\'s finder does not list settings', ! /Disable Default/.test( await ed.page.textContent( '#rfws-find-list' ) ) );
	await ed.page.screenshot( { path: join( SHOTS, 'editor-home.png' ) } );
	await ed.ctx.close();
} finally {
	await browser.close();
	wp( 'post', 'delete', pageId, headerId, '--force' );
}

console.log( `\n${ passed } passed, ${ failures.length } failed` );
process.exit( failures.length ? 1 : 0 );

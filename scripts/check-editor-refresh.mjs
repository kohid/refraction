#!/usr/bin/env node
/**
 * Edit Mode refresh (branch claude/editor-ui-refresh), SQLite test site, Chromium, in the editor:
 * - the black top bar gone, its tools on the rail (logo menu, a size button opening every size in a row, Preview,
 *   Publish, save options); the
 *   panel at the right edge beside the page; the page frame wearing the size's colour, no padding around it, and
 *   a label with the width the page is laid out at, live while it changes;
 * - with a Heading selected: the breadcrumb, tab counts, Find a setting (jumps and flashes), section summaries, the
 *   changed mark, per-screen dots, the sizes popover (bold own values, "from" for inherited ones, a size switch, reset);
 * - on a smaller size: the frame label, the rail's size and the tinted setting follow it;
 * - Advanced: the effects in use first, the rest as chips under "Add an effect";
 * - Ctrl K: grouped results with the match marked, Enter adds the widget under the selection, Esc closes;
 * - one panel at a time: Structure takes the panel's place at the right edge; the panel's × only hides it;
 *   Site Settings shows the colours on its menu;
 * - no script errors; screenshots of each.
 *
 * Usage: node scripts/check-editor-refresh.mjs [--site /tmp/rf-tl-site] [--port 8981] [--shots /tmp/editor-refresh-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-tl-site' );
const PORT = arg( 'port', '8981' );
const SHOTS = arg( 'shots', '/tmp/editor-refresh-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 600 ) }` }` );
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
	return id;
}

async function main() {
	if ( ! existsSync( join( WPDIR, 'wp-config.php' ) ) ) {
		throw new Error( `no WordPress at ${ WPDIR }; run scripts/setup-menu-test-site.sh` );
	}
	mkdirSync( SHOTS, { recursive: true } );
	if ( ! ( await up() ) ) {
		spawn( 'php', [ '-S', `127.0.0.1:${ PORT }`, '-t', WPDIR ], { stdio: 'ignore', detached: true, env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } } ).unref();
		for ( let i = 0; i < 50 && ! ( await up() ); i++ ) {
			await sleep( 200 );
		}
	}

	const w = ( id, widgetType, settings ) => ( { id, elType: 'widget', widgetType, settings, elements: [] } );
	const id = page( 'Editor refresh', [ {
		id: 'erbox01',
		elType: 'container',
		settings: { _title: 'Hero' },
		elements: [
			w( 'erhead1', 'heading', {
				title: 'Cabins above the loch',
				align: 'start',
				align_mobile: 'center',
				typography_typography: 'custom',
				typography_font_size: { unit: 'px', size: 46, sizes: [] },
				typography_font_size_mobile: { unit: 'px', size: 30, sizes: [] },
				_margin: { unit: 'px', top: '0', right: '0', bottom: '24', left: '0', isLinked: false },
			} ),
			w( 'ertext1', 'text-editor', { editor: '<p>Four timber cabins on the hill above Dores.</p>' } ),
		],
	} ] );

	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];

	try {
		const ctx = await browser.newContext( { viewport: { width: 1440, height: 900 } } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await p.goto( `${ BASE }/wp-login.php` );
		await p.fill( '#user_login', 'admin' );
		await p.fill( '#user_pass', 'admin' );
		await Promise.all( [ p.waitForURL( /wp-admin/, { waitUntil: 'commit' } ), p.click( '#wp-submit' ) ] );
		await p.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction`, { timeout: 120000 } );
		await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 120000 } );
		await p.waitForSelector( '.rf-er-rail', { timeout: 20000 } );
		await sleep( 1500 );

		// Structure keeps its last state between visits; the first checks are about the panel.
		const structureAtStart = await p.evaluate( () => ( refraction.navigator.isOpen() ? document.body.classList.contains( 'rf-er-structure' ) && ! document.querySelector( '#refraction-panel' ).offsetParent : null ) );
		await p.evaluate( () => refraction.navigator.isOpen() && $e.run( 'navigator/close' ) );
		await sleep( 500 );
		// The label follows the width after the panel settles; on a cold start that takes longer than half a second.
		await p.waitForFunction( () => {
			const label = document.querySelector( '.rf-er-frame-label' )?.textContent || '';
			const wrap = document.querySelector( '#refraction-preview-responsive-wrapper' );

			return wrap && label.includes( `· ${ wrap.offsetWidth } px` );
		}, null, { timeout: 5000 } ).catch( () => {} );

		// ---------------------------------------------------------------- chrome
		const chrome = await p.evaluate( () => {
			const rect = ( q ) => document.querySelector( q )?.getBoundingClientRect();
			const panel = rect( '#refraction-panel' );
			const frame = rect( '#refraction-preview-responsive-wrapper' );
			const wrap = document.querySelector( '#refraction-preview-responsive-wrapper' );
			return {
				on: document.body.classList.contains( 'rf-er' ),
				rail: [ ...document.querySelectorAll( '.rf-er-rail [data-rail]:not([hidden])' ) ].map( ( b ) => b.dataset.rail ),
				topBar: !! document.querySelector( '#refraction-editor-wrapper-v2' )?.offsetParent,
				railTop: Math.round( rect( '.rf-er-rail' ).top ),
				logo: !! document.querySelector( '.rf-er-rail__logo svg' ),
				publish: document.querySelector( '.rf-er-publish' )?.textContent.trim(),
				publishDisabled: document.querySelector( '.rf-er-publish' )?.disabled,
				panelLeft: Math.round( panel.left ),
				panelRight: Math.round( panel.right ),
				frameLeft: Math.round( frame.left ),
				frameRight: Math.round( frame.right ),
				frameTop: Math.round( frame.top ),
				previewTop: Math.round( rect( '#refraction-preview' ).top ),
				previewLeft: Math.round( rect( '#refraction-preview' ).left ),
				padding: getComputedStyle( document.querySelector( '#refraction-preview' ) ).padding,
				width: window.innerWidth,
				frameWidth: wrap.offsetWidth,
				header: [ ...document.querySelectorAll( '#refraction-panel-header button' ) ].filter( ( b ) => b.offsetParent ).map( ( b ) => b.id || b.className ),
				switcher: !! document.querySelector( '#refraction-mode-switcher' )?.offsetParent,
				label: document.querySelector( '.rf-er-frame-label' )?.textContent,
				outline: getComputedStyle( wrap ).outlineColor,
				desktopColour: getComputedStyle( document.documentElement ).getPropertyValue( '--rf-er-c-desktop' ).trim(),
				sizes: [ ...document.querySelectorAll( '.rf-er-size' ) ].map( ( t ) => ( { id: t.dataset.device, text: t.textContent.trim(), on: t.classList.contains( 'is-on' ) } ) ),
				strip: !! document.querySelector( '.rf-device-strip' )?.offsetParent,
			};
		} );
		check( 'chrome', 'the refresh is on, with the rail (Add, Structure, Site Settings, Page settings, Templates, History, Search)', chrome.on && [ 'add', 'structure', 'site', 'page', 'templates', 'history', 'search' ].every( ( r ) => chrome.rail.includes( r ) ), JSON.stringify( chrome.rail ) );
		check( 'chrome', 'the black top bar is gone; the rail starts at the top with the logo, and ends with Preview, Publish and the save options', ! chrome.topBar && 0 === chrome.railTop && chrome.logo && [ 'menu', 'preview', 'publish', 'save-options' ].every( ( r ) => chrome.rail.includes( r ) ), JSON.stringify( chrome ) );
		check( 'chrome', 'Publish copies the hidden top bar\'s button: nothing to save on a fresh page', 'Publish' === chrome.publish && true === chrome.publishDisabled, JSON.stringify( chrome ) );
		check( 'chrome', 'the panel sits at the right edge, beside the page (the frame ends before it)', chrome.panelRight === chrome.width && chrome.frameRight <= chrome.panelLeft + 1, JSON.stringify( chrome ) );
		check( 'chrome', 'no padding around the page: the frame fills its area', '0px' === chrome.padding && chrome.frameTop === chrome.previewTop && chrome.frameLeft === chrome.previewLeft, JSON.stringify( chrome ) );
		check( 'chrome', 'the panel header has no dock buttons, no second close, no sliding arrow', ! chrome.switcher && ! chrome.header.some( ( h ) => /rf-panel-dock|kit-close/.test( h ) ), JSON.stringify( chrome.header ) );
		check( 'chrome', 'the frame label says Desktop and the width the page is laid out at', chrome.label?.startsWith( `Desktop · ${ chrome.frameWidth } px` ) && /1025 px and wider/.test( chrome.label ), chrome.label );
		check( 'chrome', 'the frame wears the Desktop colour', 'rgb(109, 91, 245)' === chrome.outline && '#6D5BF5' === chrome.desktopColour, chrome.outline + ' ' + chrome.desktopColour );
		const active = chrome.sizes.find( ( t ) => t.on );
		check( 'chrome', 'the rail shows one size button: Desktop, the size being edited, with its icon', 'desktop' === active?.id && 1 === chrome.sizes.length && !! ( await p.$( '.rf-er-size.is-on i.rficon-device-desktop' ) ), JSON.stringify( chrome.sizes ) );

		// 0.186.0-ui.4: the size button opens every size in a row beside the rail, each with its icon.
		await p.click( '.rf-er-size' );
		await sleep( 250 );
		const row = await p.evaluate( () => {
			const bar = document.querySelector( '.rf-er-sizebar' );
			const items = bar ? [ ...bar.querySelectorAll( '.rf-er-sizebar__item' ) ] : [];
			const rail = document.querySelector( '.rf-er-rail' ).getBoundingClientRect();
			const tops = items.map( ( i ) => Math.round( i.getBoundingClientRect().top ) );
			return {
				ids: items.map( ( i ) => i.dataset.device ),
				icons: items.filter( ( i ) => i.querySelector( 'i[class*="rficon-device"]' ) ).length,
				oneLine: tops.length > 1 && tops.every( ( t ) => t === tops[ 0 ] ),
				beside: bar ? bar.getBoundingClientRect().left >= rail.right : false,
				on: items.find( ( i ) => i.classList.contains( 'is-on' ) )?.dataset.device,
				focus: document.querySelector( ':focus' )?.dataset?.device,
				expanded: document.querySelector( '.rf-er-size' ).getAttribute( 'aria-expanded' ),
			};
		} );
		check( 'chrome', 'the size button opens every size in one row beside the rail, each with its icon, Desktop marked', row.ids.length >= 4 && row.icons === row.ids.length && row.oneLine && row.beside && 'desktop' === row.on && 'true' === row.expanded, JSON.stringify( row ) );
		await p.screenshot( { path: join( SHOTS, '0-sizebar.png' ), clip: { x: 0, y: 300, width: 700, height: 360 } } );
		await p.keyboard.press( 'ArrowRight' );
		const moved = await p.evaluate( () => document.querySelector( ':focus' )?.dataset?.device );
		check( 'chrome', 'arrow keys move along the row', moved && moved !== row.focus, JSON.stringify( { from: row.focus, moved } ) );
		await p.keyboard.press( 'Escape' );
		await sleep( 150 );
		check( 'chrome', 'Esc closes the row', ! ( await p.$( '.rf-er-sizebar' ) ) );
		await p.click( '.rf-er-size' );
		await sleep( 200 );
		await p.click( '.rf-er-sizebar__item[data-device="tablet"]' );
		await sleep( 900 );
		const picked = await p.evaluate( () => ( { mode: refraction.channels.deviceMode.request( 'currentMode' ), rail: document.querySelector( '.rf-er-size' )?.dataset.device, bar: !! document.querySelector( '.rf-er-sizebar' ) } ) );
		check( 'chrome', 'choosing Tablet in the row switches to Tablet, closes the row, and the rail button shows Tablet', 'tablet' === picked.mode && 'tablet' === picked.rail && ! picked.bar, JSON.stringify( picked ) );
		await p.evaluate( () => refraction.changeDeviceMode( 'desktop' ) );
		await sleep( 900 );

		// The label follows the width live (a smaller window).
		await p.setViewportSize( { width: 1300, height: 900 } );
		await sleep( 600 );
		const live = await p.evaluate( () => ( { label: document.querySelector( '.rf-er-frame-label' ).textContent, width: document.querySelector( '#refraction-preview-responsive-wrapper' ).offsetWidth } ) );
		check( 'chrome', 'the label\'s width follows a resize', live.label.startsWith( `Desktop · ${ live.width } px` ) && live.width !== chrome.frameWidth, JSON.stringify( live ) );
		await p.setViewportSize( { width: 1440, height: 900 } );
		await sleep( 600 );

		// The logo menu.
		await p.click( '[data-rail="menu"]' );
		await sleep( 200 );
		const menu = await p.$$eval( '.rf-er-menu__item', ( n ) => n.map( ( x ) => x.textContent.trim() ) );
		check( 'chrome', 'the logo opens the top bar\'s menu without Site Settings (a rail button): Theme Builder, User Preferences, Keyboard Shortcuts, Help Center, Exit to WordPress', 'Theme Builder|User Preferences|Keyboard Shortcuts|Help Center|Exit to WordPress' === menu.join( '|' ), JSON.stringify( menu ) );
		await p.click( '.rf-er-menu__item:has-text("Keyboard Shortcuts")' );
		await sleep( 700 );
		check( 'chrome', 'Keyboard Shortcuts opens the shortcuts window', await p.evaluate( () => !! document.querySelector( '#refraction-hotkeys__modal' )?.getClientRects().length ) );
		await p.keyboard.press( 'Escape' );
		await sleep( 300 );
		await p.click( '[data-rail="menu"]' );
		await sleep( 200 );
		await p.click( '.rf-er-menu__item:has-text("User Preferences")' );
		await sleep( 900 );
		check( 'chrome', 'User Preferences opens the preferences panel', await p.evaluate( () => $e.routes.isPartOf( 'panel/editor-preferences' ) ) );
		await p.evaluate( () => $e.route( 'panel/elements/categories' ) );
		await sleep( 500 );
		await p.click( '[data-rail="menu"]' );
		await sleep( 200 );
		await p.keyboard.press( 'Escape' );
		await sleep( 150 );
		check( 'chrome', 'Esc closes the menu', ! ( await p.$( '.rf-er-menu' ) ) );
		await p.click( '[data-rail="save-options"]' );
		await sleep( 200 );
		const save = await p.$$eval( '.rf-er-menu__item', ( n ) => n.map( ( x ) => x.textContent.trim() ) );
		check( 'chrome', 'the save options: Save draft, Save as template, View page', [ 'Save draft', 'Save as template', 'View page' ].every( ( t ) => save.includes( t ) ), JSON.stringify( save ) );
		await p.keyboard.press( 'Escape' );
		await sleep( 150 );
		check( 'chrome', 'the old device strip is gone', ! chrome.strip );

		// ---------------------------------------------------------------- the Heading selected
		await p.evaluate( () => {
			const c = refraction.getContainer( 'erhead1' );
			$e.run( 'document/elements/select', { container: c } );
			$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
		} );
		await sleep( 900 );
		const crumbs = await p.$$eval( '.rf-er-crumbs__item', ( n ) => n.map( ( x ) => x.textContent.trim() ) );
		check( 'breadcrumb', 'the page title, Hero, Heading under the page', 'Editor refresh' === crumbs[ 0 ] && crumbs.includes( 'Hero' ) && /Heading/.test( crumbs[ crumbs.length - 1 ] ), JSON.stringify( crumbs ) );

		const counts = await p.$$eval( '.refraction-panel-navigation-tab', ( n ) => Object.fromEntries( n.map( ( t ) => [ t.dataset.tab, t.querySelector( '.rf-er-count' )?.textContent || '0' ] ) ) );
		check( 'tabs', 'Style counts the changed settings (alignment, size), Advanced the margin', Number( counts.style ) >= 2 && Number( counts.advanced ) >= 1, JSON.stringify( counts ) );
		await p.screenshot( { path: join( SHOTS, '1-content.png' ) } );

		// Find a setting.
		await p.click( '.rf-er-find__input' );
		await p.keyboard.type( 'alignment' );
		await sleep( 300 );
		const found = await p.$$eval( '.rf-er-find__item', ( n ) => n.map( ( x ) => x.textContent ) );
		check( 'find', 'Find a setting lists Alignment with where it is', found.some( ( t ) => /Alignment/.test( t ) && /Style/.test( t ) ), JSON.stringify( found ) );
		await p.screenshot( { path: join( SHOTS, '2-find.png' ) } );
		await p.keyboard.press( 'Enter' );
		await sleep( 700 );
		const jumped = await p.evaluate( () => ( {
			tab: document.querySelector( '.refraction-panel-navigation-tab.refraction-active' )?.dataset.tab,
			flash: !! document.querySelector( '.refraction-control-align.rf-er-flash' ),
		} ) );
		check( 'find', 'Enter opens Style and flashes Alignment', 'style' === jumped.tab && jumped.flash, JSON.stringify( jumped ) );

		// Sections, marks, dots.
		const style = await p.evaluate( () => {
			const align = document.querySelector( '.refraction-control-align' );
			return {
				changed: align?.classList.contains( 'rf-er-changed' ),
				dots: align?.querySelectorAll( '.rf-er-dots .rf-er-dot' ).length || 0,
				icon: [ ...( align?.querySelector( '.rf-er-dots i' )?.classList || [] ) ].join( ' ' ),
				own: align?.querySelector( '.rf-er-dots' )?.classList.contains( 'is-own' ),
				switchers: align?.querySelector( '.refraction-control-responsive-switchers' )?.offsetParent ? 'shown' : 'hidden',
				sums: [ ...document.querySelectorAll( '.refraction-control-type-section:not(.e-open) .rf-er-sum' ) ].map( ( s ) => s.textContent ),
			};
		} );
		check( 'panel', 'a changed setting carries the mark', style.changed, JSON.stringify( style ) );
		check( 'panel', 'Alignment shows the Desktop device icon (no coloured dots), marked as its own value; the core device buttons are gone', 0 === style.dots && /rficon-device-desktop/.test( style.icon ) && style.own && 'hidden' === style.switchers, JSON.stringify( style ) );
		check( 'panel', 'closed sections say what is set in them', style.sums.length > 0 && style.sums.every( ( s ) => s.length > 0 ), JSON.stringify( style.sums ) );

		await p.click( '.refraction-control-align .rf-er-dots' );
		await sleep( 300 );
		const sizes = await p.evaluate( () => [ ...document.querySelectorAll( '.rf-er-sizes__row' ) ].map( ( r ) => ( {
			name: r.querySelector( '.rf-er-sizes__name' ).textContent,
			from: r.querySelector( '.rf-er-sizes__from' )?.textContent || '',
			value: r.querySelector( '.rf-er-sizes__value' ).textContent,
			own: r.classList.contains( 'is-own' ),
			reset: !! r.querySelector( 'button.rf-er-sizes__reset' ),
			icon: [ ...( r.querySelector( '.rf-er-dev-icon' )?.classList || [] ) ].find( ( c ) => c.startsWith( 'rficon-device-' ) ) || '',
			dot: !! r.querySelector( '.rf-er-dot' ),
		} ) ) );
		const mobile = sizes.find( ( s ) => '768 px' === s.name );
		const tablet = sizes.find( ( s ) => '1024 px' === s.name );
		check( 'sizes', 'the popover lists every size, Desktop and 768 own, the rest "from"', sizes.length >= 4 && sizes[ 0 ].own && 'Start' === sizes[ 0 ].value && mobile?.own && 'Center' === mobile.value && mobile.reset && ! tablet?.own && /from desktop/.test( tablet?.from ) && 'Start' === tablet?.value, JSON.stringify( sizes ) );
		check( 'sizes', 'every row shows its device icon (Desktop, Tablet, Phone), no coloured dots', 'rficon-device-desktop' === sizes[ 0 ].icon && 'rficon-device-tablet' === tablet?.icon && 'rficon-device-mobile' === mobile?.icon && sizes.every( ( z ) => z.icon && ! z.dot ), JSON.stringify( sizes.map( ( z ) => [ z.name, z.icon ] ) ) );
		await p.screenshot( { path: join( SHOTS, '3-sizes.png' ) } );

		// Pick 768 px: the editor switches, the frame and label follow.
		await p.click( '.rf-er-sizes__row:has-text("768 px")' );
		await sleep( 1500 );
		const small = await p.evaluate( () => ( {
			mode: refraction.channels.deviceMode.request( 'currentMode' ),
			label: document.querySelector( '.rf-er-frame-label' )?.textContent,
			outline: getComputedStyle( document.querySelector( '#refraction-preview-responsive-wrapper' ) ).outlineColor,
			colour: getComputedStyle( document.documentElement ).getPropertyValue( '--rf-er-c-mobile' ).trim(),
			title: getComputedStyle( document.querySelector( '.refraction-control-align_mobile .refraction-control-title' ) || document.body ).color,
			tab: document.querySelector( '.rf-er-size.is-on' )?.textContent.trim(),
			railColour: getComputedStyle( document.querySelector( '.rf-er-size.is-on' ), '::before' ).backgroundColor,
			plain: getComputedStyle( document.querySelector( '.refraction-control-html_tag .refraction-control-title, .refraction-control-header_size .refraction-control-title' ) || document.body ).color,
			labelIcon: !! document.querySelector( '.rf-er-frame-label i.rficon-device-mobile' ),
			settingIcon: !! document.querySelector( '.refraction-control-align_mobile .rf-er-dots i.rficon-device-mobile' ),
		} ) );
		check( 'sizes', 'on 768 px the frame label and the setting show the phone icon', small.labelIcon && small.settingIcon, JSON.stringify( small ) );
		check( 'sizes', 'picking 768 px edits Mobile; the frame label says 481 to 768 px', 'mobile' === small.mode && /481 to 768 px/.test( small.label || '' ), JSON.stringify( small ) );
		check( 'sizes', 'the frame and the rail\'s size wear Mobile\'s colour, and the setting being changed is tinted with it', small.title !== small.plain && small.outline === small.railColour && '768' === small.tab && '' !== small.colour, JSON.stringify( small ) );
		check( 'sizes', 'the label gives Mobile\'s width', /· 768 px/.test( small.label || '' ), small.label );
		await p.screenshot( { path: join( SHOTS, '4-mobile.png' ) } );

		// Reset Mobile's alignment from the popover.
		await p.click( '.refraction-control-align_mobile .rf-er-dots' );
		await sleep( 300 );
		await p.click( '.rf-er-sizes__row:has-text("768 px") button.rf-er-sizes__reset' );
		await sleep( 500 );
		const after = await p.evaluate( () => refraction.getContainer( 'erhead1' ).settings.get( 'align_mobile' ) );
		check( 'sizes', 'reset on a size clears its own value', '' === after || undefined === after, JSON.stringify( after ) );
		await p.evaluate( () => document.querySelector( '.rf-er-sizes' )?.remove() );
		await p.evaluate( () => refraction.changeDeviceMode( 'desktop' ) );
		await sleep( 1200 );

		// Advanced: effects in use first.
		await p.click( '.refraction-panel-navigation-tab[data-tab="advanced"]' );
		await sleep( 700 );
		const adv = await p.evaluate( () => {
			const grid = document.querySelector( '#refraction-controls.rf-er-fx-grid' );
			const idle = [ ...document.querySelectorAll( '.rf-er-fx-idle' ) ].filter( ( n ) => n.offsetParent );
			const head = document.querySelector( '.rf-er-fx-head' );
			const first = document.querySelector( '.refraction-control-type-section' );
			return {
				grid: !! grid,
				idle: idle.length,
				head: head?.textContent.trim(),
				headTop: head?.getBoundingClientRect().top,
				idleTop: Math.min( ...idle.map( ( n ) => n.getBoundingClientRect().top ) ),
				firstIdle: first?.classList.contains( 'rf-er-fx-idle' ),
				twoAcross: idle.length > 1 && Math.abs( idle[ 0 ].getBoundingClientRect().top - idle[ 1 ].getBoundingClientRect().top ) < 2,
			};
		} );
		check( 'advanced', 'unused effects wait under "Add an effect", two across, below the ones in use', adv.grid && adv.idle >= 3 && 'Add an effect' === adv.head && adv.idleTop > adv.headTop && ! adv.firstIdle && adv.twoAcross, JSON.stringify( adv ) );
		await p.screenshot( { path: join( SHOTS, '5-advanced.png' ) } );

		// Ctrl K.
		const before = await p.evaluate( () => refraction.getContainer( 'erbox01' ).children.length );
		await p.keyboard.press( 'Control+k' );
		await sleep( 300 );
		await p.keyboard.type( 'timeline' );
		await sleep( 300 );
		const pal = await p.evaluate( () => ( {
			open: !! document.querySelector( '.rf-er-pal' ),
			groups: [ ...document.querySelectorAll( '.rf-er-pal__group' ) ].map( ( g ) => g.textContent ),
			first: document.querySelector( '.rf-er-pal__item.is-active .rf-er-pal__title' )?.innerHTML,
		} ) );
		check( 'palette', 'Ctrl K opens one search; Timeline is first under "Add to the page" with the match marked', pal.open && 'Add to the page' === pal.groups[ 0 ] && /<mark>Timeline<\/mark>/.test( pal.first || '' ), JSON.stringify( pal ) );
		await p.screenshot( { path: join( SHOTS, '6-palette.png' ) } );
		await p.keyboard.press( 'Enter' );
		await sleep( 1500 );
		const added = await p.evaluate( () => {
			const box = refraction.getContainer( 'erbox01' );
			return { count: box.children.length, types: box.children.map( ( c ) => c.model.get( 'widgetType' ) ), open: !! document.querySelector( '.rf-er-pal' ) };
		} );
		check( 'palette', 'Enter adds the Timeline right under the selected Heading and closes', added.count === before + 1 && /timeline/.test( added.types[ 1 ] ) && ! added.open, JSON.stringify( added ) );
		await p.keyboard.press( 'Control+k' );
		await sleep( 200 );
		await p.keyboard.press( 'Escape' );
		await sleep( 200 );
		check( 'palette', 'Esc closes it', ! ( await p.$( '.rf-er-pal' ) ) );

		// One panel at a time: Structure takes the panel's place at the right edge.
		if ( null !== structureAtStart ) {
			check( 'structure', 'Structure open from the last visit takes the panel\'s place', structureAtStart );
		}
		// Structure keeps its last state between visits: start from closed.
		if ( await p.evaluate( () => refraction.navigator.isOpen() ) ) {
			await p.click( '[data-rail="structure"]' );
			await sleep( 500 );
		}
		await p.click( '[data-rail="structure"]' );
		await sleep( 800 );
		const nav = await p.evaluate( () => {
			const r = document.querySelector( '#refraction-navigator' ).getBoundingClientRect();
			const frame = document.querySelector( '#refraction-preview-responsive-wrapper' ).getBoundingClientRect();
			return { open: refraction.navigator.isOpen(), top: Math.round( r.top ), right: Math.round( r.right ), left: Math.round( r.left ), width: window.innerWidth, frameRight: Math.round( frame.right ), panel: !! document.querySelector( '#refraction-panel' ).offsetParent, on: document.querySelector( '[data-rail="structure"]' ).classList.contains( 'is-on' ) };
		} );
		check( 'structure', 'Structure opens at the right edge, from the top, in the panel\'s place; the panel is hidden', nav.open && nav.on && nav.right === nav.width && 0 === nav.top && ! nav.panel && nav.frameRight <= nav.left + 1, JSON.stringify( nav ) );
		await p.screenshot( { path: join( SHOTS, '7-structure.png' ) } );
		// Clicking an element in Structure shows its settings, in place of Structure.
		await p.click( '#refraction-navigator .refraction-navigator__element-widget .refraction-navigator__item >> nth=0' );
		await sleep( 700 );
		check( 'structure', 'clicking an element in Structure opens its settings; Structure closes', await p.evaluate( () => 'editor' === refraction.getPanelView().getCurrentPageName() && !! document.querySelector( '#refraction-panel-page-editor' )?.offsetParent && ! refraction.navigator.isOpen() ) );

		// Double-clicking a name renames it: the first click must not close Structure before the second.
		await p.click( '[data-rail="structure"]' );
		await sleep( 500 );
		const name = await p.locator( '#refraction-navigator .refraction-navigator__element-container .refraction-navigator__element__title__text >> nth=0' ).boundingBox();
		await p.mouse.dblclick( name.x + 8, name.y + ( name.height / 2 ), { delay: 40 } );
		await sleep( 700 );
		await p.keyboard.type( 'Renamed here' );
		await p.keyboard.press( 'Enter' );
		await sleep( 300 );
		check( 'structure', 'double-clicking a name in Structure renames it, Structure stays open', await p.evaluate( () => refraction.navigator.isOpen() && [ ...document.querySelectorAll( '#refraction-navigator .refraction-navigator__element__title__text' ) ].some( ( x ) => 'Renamed here' === x.textContent.trim() ) ) );
		await p.keyboard.press( 'Control+z' ); // back to its name; undo also shows the element's settings, in Structure's place
		await sleep( 500 );
		await p.click( '[data-rail="structure"]' );
		await sleep( 500 );
		await p.click( '[data-rail="structure"]' );
		await sleep( 500 );
		check( 'structure', 'a second click closes it and the panel comes back', await p.evaluate( () => ! refraction.navigator.isOpen() && !! document.querySelector( '#refraction-panel' ).offsetParent ) );

		// The panel's × hides it only (no preview mode); a rail button brings it back.
		await p.click( '#refraction-panel-header .rf-panel-hide' );
		await sleep( 500 );
		const hidden = await p.evaluate( () => ( { panel: !! document.querySelector( '#refraction-panel' ).offsetParent, preview: document.body.classList.contains( 'refraction-editor-preview' ), frameRight: Math.round( document.querySelector( '#refraction-preview-responsive-wrapper' ).getBoundingClientRect().right ), width: window.innerWidth } ) );
		check( 'panel', 'the panel\'s × hides the panel only, the page takes the room, editing stays on', ! hidden.panel && ! hidden.preview && hidden.frameRight === hidden.width, JSON.stringify( hidden ) );
		await p.screenshot( { path: join( SHOTS, '7b-hidden.png' ) } );
		await p.click( '[data-rail="add"]' );
		await sleep( 600 );
		check( 'panel', 'a rail button brings it back', await p.evaluate( () => !! document.querySelector( '#refraction-panel' ).offsetParent ) );
		await p.click( '[data-rail="add"]' );
		await sleep( 400 );
		check( 'panel', 'pressing the lit rail button again hides it', await p.evaluate( () => ! document.querySelector( '#refraction-panel' ).offsetParent ) );

		// Site Settings.
		await p.click( '[data-rail="site"]' );
		await sleep( 2500 );
		const site = await p.evaluate( () => ( {
			swatches: document.querySelectorAll( '.rf-er-swatches i' ).length,
			fonts: document.querySelectorAll( '.rf-er-fonts__sample' ).length,
			on: document.querySelector( '[data-rail="site"]' ).classList.contains( 'is-on' ),
			caps: [ ...document.querySelectorAll( '.refraction-panel-menu-group-title' ) ].map( ( t ) => getComputedStyle( t ).textTransform ),
		} ) );
		check( 'site settings', 'the menu shows the colours and fonts, group titles in sentence case', site.swatches > 0 && site.fonts > 0 && site.on && site.caps.every( ( c ) => 'none' === c ), JSON.stringify( site ) );
		await p.screenshot( { path: join( SHOTS, '8-site.png' ) } );

		// Add panel.
		await p.click( '[data-rail="add"]' );
		await sleep( 2000 );
		const tiles = await p.evaluate( () => {
			const items = [ ...document.querySelectorAll( '#refraction-panel-category-basic .refraction-element-wrapper' ) ].slice( 0, 3 ).map( ( n ) => n.getBoundingClientRect().top );
			return { across: items.length, sameRow: items.every( ( t ) => Math.abs( t - items[ 0 ] ) < 2 ) };
		} );
		check( 'add', 'widget tiles three across', 3 === tiles.across && tiles.sameRow, JSON.stringify( tiles ) );
		check( 'add', 'leaving Site Settings from the rail closes it (the page is edited again, no back arrow)', await p.evaluate( () => 'kit' !== refraction.documents.getCurrent().config.type && ! document.querySelector( '#refraction-panel-header-kit-back' )?.offsetParent ) );
		await p.screenshot( { path: join( SHOTS, '9-add.png' ) } );

		// 0.198.0: Publish shows that it is working, then that it is done (or not), beside and on the button.
		const pub = () => p.evaluate( () => {
			const b = document.querySelector( '.rf-er-publish' );
			const note = document.querySelector( '.rf-er-publish-note' );
			const arrow = b.querySelector( '.rf-er-publish__arrow' );
			return {
				state: b.dataset.state || '',
				busy: b.getAttribute( 'aria-busy' ),
				label: b.querySelector( '.rf-er-publish__label' ).textContent,
				bg: getComputedStyle( b ).backgroundColor,
				note: note?.textContent || '',
				role: note?.getAttribute( 'role' ),
				noteShown: !! note && Number( getComputedStyle( note ).opacity ) > 0.9 && note.getBoundingClientRect().left >= b.getBoundingClientRect().right,
				ring: b.querySelector( '.rf-er-publish__ring rect' )?.style.strokeDashoffset || '',
				arrow: arrow ? getComputedStyle( arrow ).transform : '',
				iconOnTop: b.querySelector( '.rf-er-publish__art' )?.getBoundingClientRect().bottom <= b.querySelector( '.rf-er-publish__label' ).getBoundingClientRect().top + 1,
				height: b.offsetHeight,
				fits: b.querySelector( '.rf-er-publish__label' ).scrollWidth <= b.querySelector( '.rf-er-publish__label' ).clientWidth,
			};
		} );
		// Every save waits until it is let go, or is refused.
		let letGo = [];
		let refuse = false;
		await p.route( /admin-ajax\.php/, async ( route ) => {
			if ( ! /save_builder/.test( route.request().postData() || '' ) ) {
				return route.continue();
			}
			await new Promise( ( done ) => letGo.push( done ) );
			return refuse ? route.fulfill( { status: 500, body: 'no' } ) : route.continue();
		} );
		const release = async () => {
			// The editor sends its requests in batches, a moment after the save starts.
			for ( let i = 0; i < 50 && ! letGo.length; i++ ) {
				await sleep( 100 );
			}
			letGo.forEach( ( done ) => done() );
			letGo = [];
		};
		const edit = ( title ) => p.evaluate( ( t ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'erhead1' ), settings: { title: t } } ), title );
		const PUB = { x: 0, y: 740, width: 300, height: 160 };
		const until = ( state ) => p.waitForFunction( ( want ) => want === ( document.querySelector( '.rf-er-publish' ).dataset.state || '' ), state, { timeout: 15000 } ).catch( () => {} );

		await edit( 'Published once' );
		await sleep( 600 );
		await p.click( '.rf-er-publish' );
		await until( 'saving' );
		await sleep( 500 );
		const busy1 = await pub();
		await p.screenshot( { path: join( SHOTS, '11-publishing.png' ), clip: PUB } );
		await sleep( 230 );
		const busy2 = await pub();
		check( 'publish', 'while it saves the button is busy and a note beside it says so', 'saving' === busy1.state && 'true' === busy1.busy && busy1.noteShown && 'status' === busy1.role && /^Publishing/.test( busy1.note ) && busy1.fits && busy1.iconOnTop, JSON.stringify( busy1 ) );
		check( 'publish', 'the line around the button and its arrow keep moving', '' !== busy1.ring && busy1.ring !== busy2.ring && busy1.arrow !== busy2.arrow, JSON.stringify( [ busy1, busy2 ] ) );
		await release();
		await until( 'done' );
		await sleep( 500 );
		const done = await pub();
		await p.screenshot( { path: join( SHOTS, '12-published.png' ), clip: PUB } );
		check( 'publish', 'then it turns green with a tick and says Published', 'done' === done.state && 'false' === done.busy && 'Published' === done.note && done.bg !== busy1.bg, JSON.stringify( done ) );
		await until( '' );
		await sleep( 400 );
		const rest = await pub();
		check( 'publish', 'and goes back to its usual look by itself', '' === rest.state && ! rest.noteShown && 'Publish' === rest.label && Math.abs( rest.height - busy1.height ) <= 1, JSON.stringify( rest ) );

		await edit( 'Refused' );
		await sleep( 600 );
		refuse = true;
		await p.click( '.rf-er-publish' );
		await until( 'saving' );
		await sleep( 200 );
		await release();
		await until( 'failed' );
		await sleep( 500 );
		// The refusal itself is reported by the browser as a rejected request ("Object"): expected here, only once.
		if ( errors.includes( 'Object' ) ) {
			errors.splice( errors.indexOf( 'Object' ), 1 );
		}
		const failed = await pub();
		await p.screenshot( { path: join( SHOTS, '13-failed.png' ), clip: PUB } );
		check( 'publish', 'a save the site refuses never shows as done: it says it was not saved', 'failed' === failed.state && /not saved/i.test( failed.note ) && failed.bg !== done.bg, JSON.stringify( failed ) );
		refuse = false;

		// The timed autosave stays quiet; Save draft, asked for, says so.
		await until( '' );
		await edit( 'Autosaved' );
		p.evaluate( () => {
			$e.run( 'document/save/auto' );
		} );
		await sleep( 700 );
		const auto = await pub();
		await release();
		await sleep( 1500 );
		check( 'publish', 'the timed autosave does not touch the button', '' === auto.state && ! auto.noteShown, JSON.stringify( auto ) );
		await edit( 'A draft' );
		p.evaluate( () => {
			$e.run( 'document/save/draft' );
		} );
		await until( 'saving' );
		await sleep( 400 );
		const draft = await pub();
		await release();
		await until( 'done' );
		await sleep( 300 );
		const drafted = await pub();
		check( 'publish', 'Save draft says Saving draft, then Draft saved', /^Saving draft/.test( draft.note ) && 'Draft saved' === drafted.note, JSON.stringify( [ draft, drafted ] ) );
		await until( '' );

		await p.emulateMedia( { reducedMotion: 'reduce' } );
		await edit( 'Calm' );
		await sleep( 500 );
		await p.click( '.rf-er-publish' );
		await until( 'saving' );
		await sleep( 400 );
		const calm1 = await pub();
		await sleep( 250 );
		const calm2 = await pub();
		await release();
		await until( 'done' );
		check( 'publish', 'with reduced motion nothing moves, the note still tells', calm1.noteShown && calm1.ring === calm2.ring && calm1.arrow === calm2.arrow, JSON.stringify( [ calm1, calm2 ] ) );
		await p.emulateMedia( { reducedMotion: 'no-preference' } );
		await p.unroute( /admin-ajax\.php/ );

		// A smaller window still fits (no sideways scroll).
		await p.setViewportSize( { width: 1100, height: 760 } );
		await sleep( 800 );
		const fit = await p.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth + 1 && document.querySelector( '#refraction-preview-responsive-wrapper' ).getBoundingClientRect().right <= document.querySelector( '#refraction-preview' ).getBoundingClientRect().right + 1 );
		check( 'chrome', 'at 1100 px wide nothing runs off the window and the page is not cut off', fit );
		await p.screenshot( { path: join( SHOTS, '10-narrow.png' ) } );

		check( 'errors', 'no script errors', ! errors.length, errors.join( ' | ' ) );
	} finally {
		await browser.close();
		try {
			wp( [ 'post', 'delete', id, '--force' ] );
		} catch {}
	}

	console.log( failures ? `\n${ failures } FAILED` : '\nall ok' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

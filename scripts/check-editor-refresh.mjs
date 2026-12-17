#!/usr/bin/env node
/**
 * Edit Mode refresh (branch claude/editor-ui-refresh), SQLite test site, Chromium, in the editor:
 * - the rail, the panel beside the page, the page frame wearing the size's colour with its label, the top bar's
 *   switcher (the size by name, the others as dots);
 * - with a Heading selected: the breadcrumb, tab counts, Find a setting (jumps and flashes), section summaries, the
 *   changed mark, per-screen dots, the sizes popover (bold own values, "from" for inherited ones, a size switch, reset);
 * - on a smaller size: the frame label, the switcher and the tinted setting follow it;
 * - Advanced: the effects in use first, the rest as chips under "Add an effect";
 * - Ctrl K: grouped results with the match marked, Enter adds the widget under the selection, Esc closes;
 * - Structure docked in a column beside the panel; Site Settings shows the colours on its menu;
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

		// ---------------------------------------------------------------- chrome
		const chrome = await p.evaluate( () => {
			const rect = ( q ) => document.querySelector( q )?.getBoundingClientRect();
			const panel = rect( '#refraction-panel' );
			const frame = rect( '#refraction-preview-responsive-wrapper' );
			const wrap = document.querySelector( '#refraction-preview-responsive-wrapper' );
			return {
				on: document.body.classList.contains( 'rf-er' ),
				rail: [ ...document.querySelectorAll( '.rf-er-rail__btn:not([hidden])' ) ].map( ( b ) => b.dataset.rail ),
				beside: document.body.classList.contains( 'refraction-panel--beside' ),
				panelRight: Math.round( panel.right ),
				frameLeft: Math.round( frame.left ),
				label: document.querySelector( '.rf-er-frame-label' )?.textContent,
				outline: getComputedStyle( wrap ).outlineColor,
				desktopColour: getComputedStyle( document.documentElement ).getPropertyValue( '--rf-er-c-desktop' ).trim(),
				tabs: [ ...document.querySelectorAll( '[data-testid^="switch-device-to-"]' ) ].map( ( t ) => ( { id: t.dataset.testid.replace( 'switch-device-to-', '' ), text: t.textContent.trim(), selected: t.getAttribute( 'aria-selected' ) } ) ),
				strip: !! document.querySelector( '.rf-device-strip' )?.offsetParent,
			};
		} );
		check( 'chrome', 'the refresh is on, with the rail (Add, Structure, Site Settings, Templates, History, Search)', chrome.on && [ 'add', 'structure', 'site', 'templates', 'history', 'search' ].every( ( r ) => chrome.rail.includes( r ) ), JSON.stringify( chrome.rail ) );
		check( 'chrome', 'the panel sits beside the page (the frame starts after it)', chrome.beside && chrome.frameLeft >= chrome.panelRight, JSON.stringify( chrome ) );
		check( 'chrome', 'the frame label says which widths Desktop reaches', /^Desktop, \d+ px and wider$/.test( chrome.label || '' ), chrome.label );
		check( 'chrome', 'the frame wears the Desktop colour', 'rgb(109, 91, 245)' === chrome.outline && '#6D5BF5' === chrome.desktopColour, chrome.outline + ' ' + chrome.desktopColour );
		const active = chrome.tabs.find( ( t ) => 'true' === t.selected );
		check( 'chrome', 'the switcher names the size being edited; the others are dots without text', 'desktop' === active?.id && /Desktop/.test( active.text ) && chrome.tabs.filter( ( t ) => 'true' !== t.selected ).every( ( t ) => '' === t.text ) && chrome.tabs.length >= 4, JSON.stringify( chrome.tabs ) );
		check( 'chrome', 'the old device strip is gone', ! chrome.strip );

		// ---------------------------------------------------------------- the Heading selected
		await p.evaluate( () => {
			const c = refraction.getContainer( 'erhead1' );
			$e.run( 'document/elements/select', { container: c } );
			$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
		} );
		await sleep( 900 );
		const crumbs = await p.$$eval( '.rf-er-crumbs__item', ( n ) => n.map( ( x ) => x.textContent.trim() ) );
		check( 'breadcrumb', 'Page, Hero, Heading under the page', 'Page' === crumbs[ 0 ] && crumbs.includes( 'Hero' ) && /Heading/.test( crumbs[ crumbs.length - 1 ] ), JSON.stringify( crumbs ) );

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
				dots: [ ...( align?.querySelectorAll( '.rf-er-dots .rf-er-dot' ) || [] ) ].map( ( d ) => getComputedStyle( d ).backgroundColor ),
				switchers: align?.querySelector( '.refraction-control-responsive-switchers' )?.offsetParent ? 'shown' : 'hidden',
				sums: [ ...document.querySelectorAll( '.refraction-control-type-section:not(.e-open) .rf-er-sum' ) ].map( ( s ) => s.textContent ),
			};
		} );
		check( 'panel', 'a changed setting carries the mark', style.changed, JSON.stringify( style ) );
		check( 'panel', 'Alignment shows two dots (Desktop and Mobile have their own value), the device buttons are gone', 2 === style.dots.length && 'hidden' === style.switchers, JSON.stringify( style ) );
		check( 'panel', 'closed sections say what is set in them', style.sums.length > 0 && style.sums.every( ( s ) => s.length > 0 ), JSON.stringify( style.sums ) );

		await p.click( '.refraction-control-align .rf-er-dots' );
		await sleep( 300 );
		const sizes = await p.evaluate( () => [ ...document.querySelectorAll( '.rf-er-sizes__row' ) ].map( ( r ) => ( {
			name: r.querySelector( '.rf-er-sizes__name' ).textContent,
			from: r.querySelector( '.rf-er-sizes__from' )?.textContent || '',
			value: r.querySelector( '.rf-er-sizes__value' ).textContent,
			own: r.classList.contains( 'is-own' ),
			reset: !! r.querySelector( 'button.rf-er-sizes__reset' ),
		} ) ) );
		const mobile = sizes.find( ( s ) => '768 px' === s.name );
		const tablet = sizes.find( ( s ) => '1024 px' === s.name );
		check( 'sizes', 'the popover lists every size, Desktop and 768 own, the rest "from"', sizes.length >= 4 && sizes[ 0 ].own && 'Start' === sizes[ 0 ].value && mobile?.own && 'Center' === mobile.value && mobile.reset && ! tablet?.own && /from desktop/.test( tablet?.from ) && 'Start' === tablet?.value, JSON.stringify( sizes ) );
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
			tab: document.querySelector( '[data-testid="switch-device-to-mobile"]' )?.textContent.trim(),
		} ) );
		check( 'sizes', 'picking 768 px edits Mobile; the frame label says 481 to 768 px', 'mobile' === small.mode && /481 to 768 px/.test( small.label || '' ), JSON.stringify( small ) );
		check( 'sizes', 'the frame, the switcher and the setting being changed wear Mobile\'s colour', small.outline === small.title && '768' === small.tab && '' !== small.colour, JSON.stringify( small ) );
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

		// Structure docked.
		// Structure keeps its last state between visits: start from closed.
		if ( await p.evaluate( () => refraction.navigator.isOpen() ) ) {
			check( 'structure', 'Structure open from its last visit is docked in its column', await p.evaluate( () => document.body.classList.contains( 'rf-er-structure' ) ) );
			await p.click( '[data-rail="structure"]' );
			await sleep( 500 );
		}
		await p.click( '[data-rail="structure"]' );
		await sleep( 800 );
		const nav = await p.evaluate( () => {
			const r = document.querySelector( '#refraction-navigator' ).getBoundingClientRect();
			const panel = document.querySelector( '#refraction-panel' ).getBoundingClientRect();
			const frame = document.querySelector( '#refraction-preview-responsive-wrapper' ).getBoundingClientRect();
			const top = document.querySelector( '#refraction-editor-wrapper' ).getBoundingClientRect().top;
			const preview = document.querySelector( '#refraction-preview' ).getBoundingClientRect();
			return { open: refraction.navigator.isOpen(), top: Math.round( r.top ), editorTop: Math.round( top ), frameRight: Math.round( frame.right ), previewRight: Math.round( preview.right ), left: Math.round( r.left ), right: Math.round( r.right ), panelLeft: Math.round( panel.left ), panelRight: Math.round( panel.right ), frameLeft: Math.round( frame.left ), on: document.querySelector( '[data-rail="structure"]' ).classList.contains( 'is-on' ) };
		} );
		check( 'structure', 'Structure docks in a column after the rail; the panel and the page move over, nothing covered', nav.open && nav.on && 48 === nav.left && Math.abs( nav.right - nav.panelLeft ) <= 2 && nav.frameLeft >= nav.panelRight, JSON.stringify( nav ) );
		check( 'structure', 'Structure starts under the top bar, its header visible', nav.top === nav.editorTop && nav.editorTop > 0, JSON.stringify( nav ) );
		check( 'structure', 'the Desktop page is drawn smaller to fit the narrower space, not cut off on the right', nav.frameRight <= nav.previewRight && await p.evaluate( () => document.body.classList.contains( 'rf-er-fit' ) ), JSON.stringify( nav ) );
		// Clicking an element in Structure shows its settings beside it.
		await p.click( '#refraction-navigator .refraction-navigator__element-widget .refraction-navigator__item >> nth=0' );
		await sleep( 700 );
		check( 'structure', 'clicking an element in Structure opens its settings in the panel beside it', await p.evaluate( () => 'editor' === refraction.getPanelView().getCurrentPageName() && !! document.querySelector( '#refraction-panel-page-editor' )?.offsetParent ) );
		await p.screenshot( { path: join( SHOTS, '7-structure.png' ) } );
		await p.click( '[data-rail="structure"]' );
		await sleep( 500 );
		check( 'structure', 'a second click closes it', ! ( await p.evaluate( () => refraction.navigator.isOpen() ) ) );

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
		await sleep( 800 );
		const tiles = await p.evaluate( () => {
			const items = [ ...document.querySelectorAll( '#refraction-panel-category-basic .refraction-element-wrapper' ) ].slice( 0, 3 ).map( ( n ) => n.getBoundingClientRect().top );
			return { across: items.length, sameRow: items.every( ( t ) => Math.abs( t - items[ 0 ] ) < 2 ) };
		} );
		check( 'add', 'widget tiles three across', 3 === tiles.across && tiles.sameRow, JSON.stringify( tiles ) );
		await p.screenshot( { path: join( SHOTS, '9-add.png' ) } );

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

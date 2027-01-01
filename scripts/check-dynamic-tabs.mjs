#!/usr/bin/env node
/**
 * Dynamic Tabs (0.160.0), SQLite test site, Chromium.
 * - site, desktop: the first tab opens; a click plays the change (both panels on screen while it moves) and leaves
 *   one panel; the indicator follows; arrow keys and Home; a link to #name opens its tab; autoplay moves on by itself;
 *   Posts (a Loop Item per post) and Categories (each category's posts in a grid); tabs in a column beside the
 *   content; the accordion puts each panel under its tab; the dropdown opens the chosen tab; one shared animejs file;
 * - phone (390): a strip that scrolls sideways (the open tab comes into view), a swipe on the content opens the next
 *   tab, the accordion and the dropdown, nothing wider than the screen, screenshots; tablet keeps the tabs;
 * - Edit Mode: the tab picked in the panel opens; every transition plays and ends clean; the indicator look shows at
 *   once; a layout per device; a new tab gets its container; Posts draw in the preview; a new widget has 3 tabs; the
 *   panel's sections.
 *
 * Usage: node scripts/check-dynamic-tabs.mjs [--site /tmp/dt-site] [--port 8791] [--shots /tmp/dynamic-tabs-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/dt-site' );
const PORT = arg( 'port', '8791' );
const SHOTS = arg( 'shots', '/tmp/dynamic-tabs-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );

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

const wp = ( args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const up = async () => {
	try {
		await fetch( `${ BASE }/wp-login.php` );
		return true;
	} catch {
		return false;
	}
};

function page( title, elements, type = 'page', template = 'wp-page' ) {
	const id = wp( [ 'post', 'create', `--post_type=${ type }`, '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', template ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	if ( 'page' === type ) {
		wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
	}
	return { id, url: `${ BASE }/?page_id=${ id }` };
}

let uid = 0;
const nextId = ( prefix ) => `${ prefix }${ String( ++uid ).padStart( 7 - prefix.length, '0' ) }`;
const heading = ( title, more = {} ) => ( { id: nextId( 'h' ), elType: 'widget', widgetType: 'heading', settings: { title, header_size: 'h3', ...more }, elements: [] } );
const text = ( t ) => ( { id: nextId( 't' ), elType: 'widget', widgetType: 'text-editor', settings: { editor: `<p>${ t }</p>` }, elements: [] } );
const box = ( id, elements ) => ( { id, elType: 'container', settings: { content_width: 'boxed', boxed_width: { unit: 'px', size: 1000 }, padding: { unit: 'px', top: '30', right: '0', bottom: '30', left: '0', isLinked: false } }, elements } );

/** A Dynamic Tabs with hand-made tabs: one container per tab, the second one taller. */
const tabs = ( id, titles, settings = {} ) => ( {
	id,
	elType: 'widget',
	widgetType: 'refraction-dynamic-tabs',
	settings: {
		tabs: titles.map( ( t, i ) => ( { _id: `${ id.slice( 0, 4 ) }t${ i }`, tab_title: t, ...( 1 === i ? { tab_subtitle: 'Second line' } : {} ), ...( 2 === i ? { tab_badge: 'New', tab_anchor: 'pricing' } : {} ) } ) ),
		...settings,
	},
	elements: titles.map( ( t, i ) => ( { id: nextId( 'c' ), elType: 'container', settings: { content_width: 'full' }, elements: [ heading( `Panel ${ i + 1 } (${ id })`, { _element_id: `inside-${ id }-${ i + 1 }` } ), ...( 1 === i ? [ text( 'A longer panel. '.repeat( 40 ) ) ] : [] ) ] } ) ),
} );

/** The panels of one widget: which show, which tab is open, where the indicator is. */
const stateOf = ( root ) => {
	const own = ( sel ) => [ ...root.querySelectorAll( sel ) ].filter( ( x ) => x.closest( '.rf-dt' ) === root );
	const panels = [ ...root.querySelector( '.rf-dt__panels' ).children ].filter( ( x ) => x.classList.contains( 'rf-dt__panel' ) );
	const tabsEls = own( '.rf-dt__tab' );
	const ind = own( '.rf-dt__indicator' )[ 0 ];
	const r = ( el ) => {
		const b = el.getBoundingClientRect();
		return { l: Math.round( b.left ), r: Math.round( b.right ), t: Math.round( b.top ), b: Math.round( b.bottom ), w: Math.round( b.width ), h: Math.round( b.height ) };
	};
	return {
		mode: [ ...root.classList ].find( ( c ) => /^rf-dt--(tabs|strip|accordion|dropdown)$/.test( c ) ) || '',
		active: tabsEls.findIndex( ( t ) => 'true' === t.getAttribute( 'aria-selected' ) ),
		shown: panels.map( ( p, i ) => ( 'none' !== getComputedStyle( p ).display ? i : -1 ) ).filter( ( i ) => i > -1 ),
		titles: tabsEls.map( ( t ) => t.querySelector( '.rf-dt__title' ).textContent.trim() ),
		texts: panels.map( ( p ) => p.innerText.trim().slice( 0, 80 ) ),
		inline: panels.filter( ( p ) => /transform|position|opacity|height|clip/.test( p.getAttribute( 'style' ) || '' ) ).length,
		tabs: tabsEls.map( r ),
		panels: panels.map( r ),
		ind: ind && 'none' !== getComputedStyle( ind ).display && '0' !== getComputedStyle( ind ).opacity ? r( ind ) : null,
		nav: r( own( '.rf-dt__nav' )[ 0 ] ),
		box: r( root.querySelector( '.rf-dt__panels' ) ),
		ids: panels.map( ( p ) => p.id ),
		controls: tabsEls.map( ( t ) => t.getAttribute( 'aria-controls' ) ),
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

	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];

	try {
		// ---------------------------------------------------------------- content: three categories, two posts each
		for ( const old of wp( [ 'post', 'list', '--post_type=post', '--format=ids' ] ).split( ' ' ).filter( Boolean ) ) {
			wp( [ 'post', 'delete', old, '--force' ] );
		}
		for ( const [ i, name ] of [ 'Alpha', 'Beta', 'Gamma' ].entries() ) {
			let term = wp( [ 'term', 'list', 'category', `--slug=${ name.toLowerCase() }`, '--field=term_id' ] );
			if ( ! term ) {
				term = wp( [ 'term', 'create', 'category', name, `--slug=${ name.toLowerCase() }`, '--porcelain' ] );
			}
			for ( const n of [ 1, 2 ] ) {
				wp( [ 'post', 'create', '--post_type=post', '--post_status=publish', `--post_title=${ name } post ${ n }`, `--post_category=${ term }`, `--post_date=2026-0${ i + 1 }-0${ n } 10:00:00` ] );
			}
		}
		const tag = ( name ) => `[refraction-tag id="${ Math.random().toString( 16 ).slice( 2, 9 ) }" name="${ name }" settings="${ encodeURIComponent( '{}' ) }"]`;
		const loopItem = page( 'Tab item', [ { id: 'liboxa1', elType: 'container', settings: {}, elements: [ { id: 'liheada', elType: 'widget', widgetType: 'heading', settings: { title: 'Post', header_size: 'h4', __dynamic__: { title: tag( 'post-title' ) } }, elements: [] } ] } ], 'refraction_library', 'loop-item' );

		const demo = page( 'Dynamic tabs', [
			box( 'dtbx001', [ tabs( 'dtma001', [ 'Overview', 'Features', 'Pricing' ], { hash: 'yes', transition: 'slide' } ) ] ),
			box( 'dtbx002', [ tabs( 'dtau001', [ 'One', 'Two', 'Three' ], { autoplay: 'yes', autoplay_time: 1500 } ) ] ),
			box( 'dtbx003', [ { id: 'dtpo001', elType: 'widget', widgetType: 'refraction-dynamic-tabs', settings: { source: 'posts', query_post_type: 'post', query_posts_per_page: 4, template_id: String( loopItem.id ) }, elements: [] } ] ),
			box( 'dtbx004', [ { id: 'dtte001', elType: 'widget', widgetType: 'refraction-dynamic-tabs', settings: { source: 'terms', taxonomy: 'category', terms_include: 'alpha,beta,gamma', template_id: String( loopItem.id ) }, elements: [] } ] ),
			box( 'dtbx005', [ tabs( 'dtsi001', [ 'Left one', 'Left two', 'Left three' ], { position: 'left', position_mobile: 'top' } ) ] ),
			box( 'dtbx006', [ tabs( 'dtac001', [ 'Question one', 'Question two', 'Question three' ], { layout: 'accordion', layout_tablet: 'accordion', layout_mobile: 'accordion' } ) ] ),
			box( 'dtbx007', [ tabs( 'dtdr001', [ 'Choice one', 'Choice two', 'Choice three' ], { layout: 'dropdown', layout_tablet: 'dropdown', layout_mobile: 'dropdown' } ) ] ),
			box( 'dtbx008', [ tabs( 'dtmy001', [ 'Breakfast menu', 'Lunch specials', 'Dinner courses', 'Desserts and sweets', 'Wine list', 'Kids menu' ] ) ] ),
			box( 'dtbx009', [ tabs( 'dtin001', [ 'Kitchen', 'Bathroom', 'Bedroom' ], { indicator: 'pill', indicator_radius: { unit: 'px', size: 6 }, autoplay: 'yes', autoplay_time: 3000, autoplay_timer: 'fill', autoplay_keep: 'yes', timer_color: '#3FA34D', transition: 'slide-up', transition_easing: 'bounce', transition_inner: 'yes' } ) ] ),
		] );

		// ---------------------------------------------------------------- site, desktop
		const ctx = await browser.newContext( { viewport: { width: 1300, height: 900 } } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
		await p.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 900 );
		const st = ( id, pg = p ) => pg.locator( `.refraction-element-${ id } .rf-dt` ).first().evaluate( stateOf );

		let s = await st( 'dtma001' );
		check( 'site', 'the first tab is open, only its panel shows, in Tabs', 0 === s.active && '0' === s.shown.join() && 'rf-dt--tabs' === s.mode, JSON.stringify( s ) );
		check( 'site', 'the line indicator sits under the open tab', s.ind && Math.abs( s.ind.b - s.tabs[ 0 ].b ) <= 2 && s.ind.l >= s.tabs[ 0 ].l - 1 && s.ind.r <= s.tabs[ 0 ].r + 1 && s.ind.w > 10, JSON.stringify( [ s.ind, s.tabs[ 0 ] ] ) );
		check( 'site', 'each tab names its panel (aria-controls = panel id)', s.controls.every( ( c, i ) => c === s.ids[ i ] ), JSON.stringify( [ s.controls, s.ids ] ) );

		const indTrack = ( id, pg = p ) => pg.locator( `.refraction-element-${ id } .rf-dt` ).first().evaluate( ( root ) => {
			window.__ind = [];
			const ind = [ ...root.querySelectorAll( '.rf-dt__indicator' ) ].find( ( x ) => x.closest( '.rf-dt' ) === root );
			const box = root.querySelector( '.rf-dt__panels' );
			const t0 = performance.now();
			const loop = () => {
				const r = ind.getBoundingClientRect();
				window.__ind.push( { t: performance.now() - t0, l: Math.round( r.left ), w: Math.round( r.width ), o: Number( getComputedStyle( ind ).opacity ), h: box.getBoundingClientRect().height } );
				if ( performance.now() - t0 < 1400 ) {
					requestAnimationFrame( loop );
				}
			};
			requestAnimationFrame( loop );
		} );
		// Frames between the first one and the end where the indicator is neither where it was nor where it goes.
		const between = ( rows, from, to ) => rows.filter( ( r ) => ( Math.abs( r.l - from.l ) > 3 || Math.abs( r.w - from.w ) > 3 ) && ( Math.abs( r.l - to.l ) > 3 || Math.abs( r.w - to.w ) > 3 ) );
		await indTrack( 'dtma001' );
		await p.locator( '.refraction-element-dtma001 .rf-dt__tab' ).nth( 1 ).click();
		await sleep( 120 );
		const mid = await st( 'dtma001' );
		await sleep( 900 );
		s = await st( 'dtma001' );
		check( 'site', 'a click plays the change: both panels show while it moves, each as wide as the content', 2 === mid.shown.length && mid.inline >= 1 && mid.shown.every( ( i ) => Math.abs( mid.panels[ i ].w - mid.box.w ) <= 2 ), JSON.stringify( mid ) );
		check( 'site', 'after it: the second tab is open, one panel, no motion styles left', 1 === s.active && '1' === s.shown.join() && 0 === s.inline, JSON.stringify( s ) );
		const moved = await p.evaluate( () => window.__ind );
		const inBetween = between( moved, { l: moved[ 0 ].l, w: moved[ 0 ].w }, { l: s.ind.l, w: s.ind.w } );
		const lastBetween = inBetween.length ? inBetween[ inBetween.length - 1 ].t - inBetween[ 0 ].t : 0;
		check( 'site', 'the indicator plays its whole move (450 ms) while the content\'s height changes, not a snap', lastBetween > 250, `${ inBetween.length } frames over ${ Math.round( lastBetween ) } ms` );
		check( 'site', 'the indicator moved under the second tab', s.ind && Math.abs( s.ind.l + ( s.ind.w / 2 ) - ( s.tabs[ 1 ].l + ( s.tabs[ 1 ].w / 2 ) ) ) <= 3, JSON.stringify( [ s.ind, s.tabs[ 1 ] ] ) );
		check( 'site', 'the subtitle and the badge show in their tabs', 1 === ( await p.locator( '.refraction-element-dtma001 .rf-dt__tab' ).nth( 1 ).locator( '.rf-dt__sub' ).count() ) && 'New' === ( await p.locator( '.refraction-element-dtma001 .rf-dt__badge' ).first().innerText() ).trim() );

		await p.locator( '.refraction-element-dtma001 .rf-dt__tab' ).nth( 1 ).focus();
		await p.keyboard.press( 'ArrowRight' );
		await sleep( 800 );
		const afterRight = ( await st( 'dtma001' ) ).active;
		await p.keyboard.press( 'Home' );
		await sleep( 800 );
		s = await st( 'dtma001' );
		check( 'site', 'arrow keys move to the next tab, Home to the first (focus follows)', 2 === afterRight && 0 === s.active && 0 === await p.evaluate( () => Number( document.activeElement.dataset.index ) ), `${ afterRight } ${ s.active }` );

		const hashPage = await ctx.newPage();
		await hashPage.goto( demo.url + '#pricing', { waitUntil: 'load' } );
		await sleep( 700 );
		s = await st( 'dtma001', hashPage );
		check( 'site', 'a link to #pricing opens the Pricing tab', 2 === s.active && '2' === s.shown.join(), JSON.stringify( s.active ) );
		// Something inside a closed tab (0.217.2): a form's page comes back to #its-form, whatever the Link setting says.
		await hashPage.goto( 'about:blank' );
		await hashPage.goto( demo.url + '#inside-dtsi001-3', { waitUntil: 'load' } );
		await sleep( 700 );
		const inView = () => hashPage.locator( '#inside-dtsi001-3' ).evaluate( ( el ) => el.getBoundingClientRect().height > 0 && el.getBoundingClientRect().top > -2 && el.getBoundingClientRect().bottom <= innerHeight );
		check( 'site', 'a link to something inside a closed tab opens that tab and goes to it', 2 === ( await st( 'dtsi001', hashPage ) ).active && await inView(), JSON.stringify( ( await st( 'dtsi001', hashPage ) ).active ) );
		await hashPage.evaluate( () => ( location.hash = '#inside-dtsi001-2' ) );
		await sleep( 900 );
		check( 'site', 'also from a link on the page itself', 1 === ( await st( 'dtsi001', hashPage ) ).active && 0 === ( await st( 'dtma001', hashPage ) ).active, JSON.stringify( [ ( await st( 'dtsi001', hashPage ) ).active, ( await st( 'dtma001', hashPage ) ).active ] ) );
		await hashPage.close();

		await p.mouse.move( 5, 5 );
		await p.locator( '.refraction-element-dtau001' ).scrollIntoViewIfNeeded();
		await p.mouse.move( 5, 5 );
		// From the start of a tab's turn: anywhere in it, the turn could end while this measures.
		const was = ( await st( 'dtau001' ) ).active;
		for ( let i = 0; i < 80 && was === ( await st( 'dtau001' ) ).active; i++ ) {
			await sleep( 50 );
		}
		const t0 = ( await st( 'dtau001' ) ).active;
		await sleep( 700 );
		const timer = await p.locator( '.refraction-element-dtau001 .rf-dt__tab.is-active .rf-dt__timer' ).evaluate( ( el ) => {
			const m = /inset\(\s*0(?:px|%)?\s+([\d.]+)%/.exec( getComputedStyle( el ).clipPath );
			return m ? 1 - ( Number( m[ 1 ] ) / 100 ) : -1;
		} );
		await sleep( 1600 );
		const t1 = ( await st( 'dtau001' ) ).active;
		check( 'site', 'autoplay: the timer line grows on the open tab, then the next tab opens', timer > 0.1 && timer < 1 && t1 === ( t0 + 1 ) % 3, `${ t0 } -> ${ t1 }, timer ${ timer }` );

		s = await st( 'dtpo001' );
		check( 'posts', 'Posts: a tab per post (4), titled by the post, its Loop Item in the panel', 4 === s.titles.length && 'Gamma post 2' === s.titles[ 0 ] && s.texts[ 0 ].includes( 'Gamma post 2' ), JSON.stringify( [ s.titles, s.texts ] ) );

		s = await st( 'dtte001' );
		await p.locator( '.refraction-element-dtte001 .rf-dt__tab' ).nth( 1 ).click();
		await sleep( 900 );
		const terms = await st( 'dtte001' );
		const gridItems = await p.locator( '.refraction-element-dtte001 .rf-dt__panel.is-active .rf-dt__grid .refraction-loop-item' ).count();
		check( 'categories', 'Categories: a tab per category, in the order typed', 'Alpha,Beta,Gamma' === s.titles.join(), s.titles.join() );
		check( 'categories', 'the Beta tab shows the Beta posts in a grid', 1 === terms.active && 2 === gridItems && terms.texts[ 1 ].includes( 'Beta post' ) && ! terms.texts[ 1 ].includes( 'Alpha' ), `${ gridItems } ${ terms.texts[ 1 ] }` );

		s = await st( 'dtsi001' );
		check( 'layout', 'tabs on the left: a column beside the content, the line on its content side', s.nav.r <= s.box.l + 1 && s.tabs[ 1 ].t >= s.tabs[ 0 ].b - 1 && s.ind && s.ind.h > s.ind.w && Math.abs( s.ind.r - s.tabs[ 0 ].r ) <= 2, JSON.stringify( [ s.nav, s.box, s.ind ] ) );

		s = await st( 'dtac001' );
		const accFirst = s.panels[ 0 ].t >= s.tabs[ 0 ].b - 1 && s.panels[ 0 ].b <= s.tabs[ 1 ].t + 1;
		await p.locator( '.refraction-element-dtac001 .rf-dt__tab' ).nth( 1 ).click();
		await sleep( 900 );
		s = await st( 'dtac001' );
		check( 'layout', 'the accordion: each panel opens right under its own title', 'rf-dt--accordion' === s.mode && accFirst && '1' === s.shown.join() && s.panels[ 1 ].t >= s.tabs[ 1 ].b - 1 && s.panels[ 1 ].b <= s.tabs[ 2 ].t + 1 && 0 === s.inline, JSON.stringify( s ) );
		await p.locator( '.refraction-element-dtac001 .rf-dt__tab' ).nth( 1 ).click();
		await sleep( 900 );
		s = await st( 'dtac001' );
		check( 'layout', 'the accordion: tapping the open title closes it', 0 === s.shown.length && -1 === s.active, JSON.stringify( s.shown ) );

		const dropShown = await p.locator( '.refraction-element-dtdr001 .rf-dt__select' ).isVisible();
		const trackShown = await p.locator( '.refraction-element-dtdr001 .rf-dt__track' ).isVisible();
		await p.locator( '.refraction-element-dtdr001 .rf-dt__select' ).selectOption( '2' );
		await sleep( 900 );
		s = await st( 'dtdr001' );
		check( 'layout', 'the dropdown shows a select instead of the tabs, and opens the chosen tab', dropShown && ! trackShown && '2' === s.shown.join(), `${ dropShown } ${ trackShown } ${ s.shown }` );

		await p.locator( '.refraction-element-dtin001' ).scrollIntoViewIfNeeded();
		await p.mouse.move( 5, 5 );
		await sleep( 1500 );
		const fill = await p.locator( '.refraction-element-dtin001 .rf-dt' ).evaluate( ( root ) => {
			const t = root.querySelector( '.rf-dt__tab.is-active .rf-dt__timer' );
			const ind = root.querySelector( '.rf-dt__indicator' );
			const cs = getComputedStyle( t );
			const m = /inset\(\s*0(?:px|%)?\s+([\d.]+)%/.exec( cs.clipPath );
			return { shown: m ? 100 - Number( m[ 1 ] ) : -1, color: cs.backgroundColor, alpha: Number( cs.opacity ), radius: cs.borderTopRightRadius, indRadius: getComputedStyle( ind ).borderTopRightRadius, h: t.offsetHeight, tabH: t.parentElement.offsetHeight };
		} );
		check( 'timer', 'a filling timer grows across the open tab in the timer color, with the pill\'s round corners', fill.shown > 20 && fill.shown < 90 && 'rgb(63, 163, 77)' === fill.color && fill.alpha >= 0.2 && fill.alpha <= 0.5 && fill.radius === fill.indRadius && '6px' === fill.radius && fill.h >= fill.tabH - 1, JSON.stringify( fill ) );
		await p.locator( '.refraction-element-dtin001' ).screenshot( { path: join( SHOTS, 'desktop-timer-fill.png' ) } );
		await indTrack( 'dtin001' );
		await p.locator( '.refraction-element-dtin001 .rf-dt__tab' ).nth( 1 ).click();
		await sleep( 1500 );
		const bounce = await p.evaluate( () => window.__ind );
		const finalH = bounce[ bounce.length - 1 ].h;
		const dips = bounce.filter( ( r, i ) => i && r.h < bounce[ i - 1 ].h - 1 ).length;
		const tallest = Math.max( ...bounce.map( ( r ) => r.h ) );
		check( 'changing tabs', 'with a bouncing easing the content bounces, the height only grows to the taller tab (the page below does not bounce)', 0 === dips && tallest <= finalH + 1 && finalH > bounce[ 0 ].h + 20, `start ${ Math.round( bounce[ 0 ].h ) }, ${ dips } dips, tallest ${ Math.round( tallest ) }, end ${ Math.round( finalH ) }` );
		await p.mouse.move( 5, 5 );

		const vendors = await p.evaluate( () => [ ...document.querySelectorAll( 'script[src]' ) ].filter( ( x ) => /vendors-anime/.test( x.src ) ).length );
		check( 'site', 'the tabs run on the one shared animejs file', 1 === vendors, String( vendors ) );
		await p.locator( '.refraction-element-dtma001' ).screenshot( { path: join( SHOTS, 'desktop-tabs.png' ) } );
		await p.locator( '.refraction-element-dtte001' ).screenshot( { path: join( SHOTS, 'desktop-categories.png' ) } );
		await p.locator( '.refraction-element-dtsi001' ).screenshot( { path: join( SHOTS, 'desktop-side.png' ) } );
		await ctx.close();

		// ---------------------------------------------------------------- reduced motion
		const calm = await browser.newContext( { viewport: { width: 1300, height: 900 }, reducedMotion: 'reduce' } );
		const c = await calm.newPage();
		c.on( 'pageerror', ( e ) => errors.push( 'reduced: ' + e.message ) );
		await c.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 700 );
		const calmAuto0 = ( await st( 'dtau001', c ) ).active;
		await c.locator( '.refraction-element-dtma001 .rf-dt__tab' ).nth( 2 ).click();
		await sleep( 60 );
		const calmMid = await c.locator( '.refraction-element-dtma001 .rf-dt__panel.is-active' ).last().evaluate( ( el ) => getComputedStyle( el ).transform );
		await sleep( 2200 );
		s = await st( 'dtma001', c );
		check( 'reduced motion', 'no sliding (a short fade only), no autoplay', 'none' === calmMid && '2' === s.shown.join() && calmAuto0 === ( await st( 'dtau001', c ) ).active, `${ calmMid } ${ s.shown }` );
		await calm.close();

		// ---------------------------------------------------------------- phone
		const phone = await browser.newContext( { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } );
		const m = await phone.newPage();
		m.on( 'pageerror', ( e ) => errors.push( 'phone: ' + e.message ) );
		await m.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 1000 );
		s = await st( 'dtmy001', m );
		const strip = await m.locator( '.refraction-element-dtmy001 .rf-dt__track' ).evaluate( ( t ) => ( { sw: t.scrollWidth, cw: t.clientWidth, x: t.scrollLeft } ) );
		check( 'phone', 'Tabs show as a strip on phones by default, wider than the screen and scrolling sideways', 'rf-dt--strip' === s.mode && strip.sw > strip.cw + 50, JSON.stringify( strip ) );
		await m.locator( '.refraction-element-dtmy001 .rf-dt__tab' ).nth( 4 ).tap();
		await sleep( 1000 );
		const strip2 = await m.locator( '.refraction-element-dtmy001 .rf-dt__track' ).evaluate( ( t ) => ( { x: t.scrollLeft, start: t.classList.contains( 'has-more-start' ) } ) );
		s = await st( 'dtmy001', m );
		check( 'phone', 'a tap opens the tab and scrolls the strip to bring it into view', 4 === s.active && strip2.x > 40 && strip2.start && s.tabs[ 4 ].l >= 0 && s.tabs[ 4 ].r <= 390, JSON.stringify( [ strip2, s.tabs[ 4 ] ] ) );

		// A swipe to the left on the content opens the next tab.
		await m.locator( '.refraction-element-dtma001' ).scrollIntoViewIfNeeded();
		await sleep( 300 );
		const before = ( await st( 'dtma001', m ) ).active;
		const pb = await m.locator( '.refraction-element-dtma001 .rf-dt__panels' ).boundingBox();
		const cdp = await phone.newCDPSession( m );
		const y = pb.y + Math.min( 40, pb.height / 2 );
		await cdp.send( 'Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [ { x: 320, y } ] } );
		for ( let i = 1; i <= 8; i++ ) {
			await cdp.send( 'Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [ { x: 320 - ( 30 * i ), y } ] } );
			await sleep( 16 );
		}
		await cdp.send( 'Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] } );
		await sleep( 1000 );
		s = await st( 'dtma001', m );
		check( 'phone', 'a swipe to the left on the content opens the next tab', s.active === before + 1 && 0 === s.inline, `${ before } -> ${ s.active }` );

		const accPhone = await st( 'dtac001', m );
		const dropPhone = await m.locator( '.refraction-element-dtdr001 .rf-dt__select' ).boundingBox();
		check( 'phone', 'the accordion and the dropdown fit the screen; touch targets are 44 px tall', 'rf-dt--accordion' === accPhone.mode && accPhone.tabs.every( ( t ) => t.r <= 390 && t.h >= 44 ) && dropPhone.x + dropPhone.width <= 390 && dropPhone.height >= 44, JSON.stringify( [ accPhone.tabs[ 0 ], dropPhone ] ) );
		s = await st( 'dtsi001', m );
		check( 'phone', 'tabs on the left come back on top on a phone', s.nav.b <= s.box.t + 1, JSON.stringify( [ s.nav, s.box ] ) );
		const overflow = await m.evaluate( () => document.documentElement.scrollWidth - document.documentElement.clientWidth );
		check( 'phone', 'nothing is wider than a phone screen', overflow <= 1, String( overflow ) );
		for ( const [ id, name ] of [ [ 'dtmy001', 'strip' ], [ 'dtac001', 'accordion' ], [ 'dtdr001', 'dropdown' ], [ 'dtte001', 'categories' ] ] ) {
			await m.locator( `.refraction-element-${ id }` ).screenshot( { path: join( SHOTS, `phone-${ name }.png` ) } );
		}
		await phone.close();

		const tablet = await browser.newContext( { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true } );
		const tb = await tablet.newPage();
		await tb.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 800 );
		s = await st( 'dtma001', tb );
		const tbOverflow = await tb.evaluate( () => document.documentElement.scrollWidth - document.documentElement.clientWidth );
		check( 'tablet', 'tablets keep the tabs, nothing wider than the screen', 'rf-dt--tabs' === s.mode && tbOverflow <= 1, `${ s.mode } ${ tbOverflow }` );
		await tablet.close();

		// The page does not jump when the script takes over: every layout is in its place before it (0.221.2).
		for ( const width of [ 390, 820, 1280 ] ) {
			const calm = await browser.newPage( { viewport: { width, height: 844 } } );
			await calm.addInitScript( () => {
				window.rfShift = [];
				new PerformanceObserver( ( list ) => list.getEntries().forEach( ( e ) => window.rfShift.push( { v: e.value, what: e.sources.map( ( x ) => `${ x.node?.className } ${ Math.round( x.previousRect.y ) }>${ Math.round( x.currentRect.y ) }` ).slice( 0, 2 ) } ) ) ).observe( { type: 'layout-shift', buffered: true } );
			} );
			await calm.goto( demo.url, { waitUntil: 'load' } );
			await sleep( 900 );
			const jumps = await calm.evaluate( () => window.rfShift );
			const total = jumps.reduce( ( n, j ) => n + j.v, 0 );
			check( 'loading', `nothing jumps while the page loads, at ${ width } px`, total < 0.02, `${ total.toFixed( 3 ) } ${ JSON.stringify( jumps ) }` );
			await calm.close();
		}

		// ---------------------------------------------------------------- Edit Mode
		const ed = await ( await browser.newContext( { viewport: { width: 1600, height: 1000 } } ) ).newPage();
		ed.on( 'crash', () => console.log( 'editor page crashed' ) );
		ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'editor: ' + e.message ) );
		await ed.goto( `${ BASE }/wp-login.php` );
		await ed.fill( '#user_login', 'admin' );
		await ed.fill( '#user_pass', 'admin' );
		await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ demo.id }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
		await sleep( 3500 );
		const pv = ed.frameLocator( '#refraction-preview-iframe' );
		const est = ( id ) => pv.locator( `.refraction-element-${ id } .rf-dt` ).first().evaluate( stateOf );
		const set = ( id, settings ) => ed.evaluate( ( [ i, v ] ) => {
			$e.run( 'document/elements/settings', { container: refraction.getContainer( i ), settings: v } );
		}, [ id, settings ] );

		s = await est( 'dtma001' );
		check( 'edit mode', 'the preview draws the tabs with the first panel and the indicator', 0 === s.active && '0' === s.shown.join() && !! s.ind && 3 === s.titles.length, JSON.stringify( s ) );

		await ed.evaluate( () => {
			$e.run( 'document/elements/select', { container: refraction.getContainer( 'dtma001' ) } );
		} );
		await sleep( 900 );
		await ed.evaluate( () => {
			refraction.getPanelView().getCurrentPageView().activateTab( 'content' );
		} );
		await sleep( 400 );
		await ed.locator( '.refraction-control-tabs .refraction-repeater-row-item-title' ).nth( 2 ).click();
		await sleep( 1000 );
		s = await est( 'dtma001' );
		check( 'edit mode', 'the tab picked in the panel opens in the preview', 2 === s.active && '2' === s.shown.join(), JSON.stringify( s.shown ) );

		// Every transition: chosen in the panel, it plays at once; a click plays it; each ends with one panel, clean.
		const kinds = [ 'fade', 'slide', 'slide-up', 'push', 'zoom-in', 'zoom-out', 'blur', 'soft-zoom', 'flip', 'cube', 'stack', 'wipe', 'circle', 'none' ];
		const bad = [];
		let replayed = 0;
		for ( const [ i, kind ] of kinds.entries() ) {
			await set( 'dtma001', { transition: kind, transition_duration: 400 } );
			await sleep( 150 );
			if ( 'none' !== kind && ( await pv.locator( '.refraction-element-dtma001 .rf-dt__panels' ).evaluate( ( b ) => b.classList.contains( 'is-moving' ) ) ) ) {
				replayed++;
			}
			await sleep( 600 );
			await pv.locator( '.refraction-element-dtma001 .rf-dt__tab' ).nth( i % 3 === 0 ? 1 : 0 ).click();
			await sleep( 650 );
			const k = await est( 'dtma001' );
			if ( 1 !== k.shown.length || k.shown[ 0 ] !== k.active || k.inline ) {
				bad.push( `${ kind }: ${ JSON.stringify( [ k.active, k.shown, k.inline ] ) }` );
			}
		}
		check( 'edit mode', 'each of the 14 transitions plays when chosen (13 with motion)', 13 === replayed, String( replayed ) );
		check( 'edit mode', 'each transition ends with the clicked tab\'s panel alone and no motion styles left', 0 === bad.length, bad.join( ' | ' ) );

		await set( 'dtma001', { transition: 'cube', transition_duration: 1200 } );
		await sleep( 1600 );
		await pv.locator( '.refraction-element-dtma001 .rf-dt__tab' ).nth( 2 ).click();
		await sleep( 300 );
		const cube = await pv.locator( '.refraction-element-dtma001 .rf-dt__panels' ).evaluate( ( b ) => ( { d3: b.classList.contains( 'is-3d' ), persp: getComputedStyle( b ).perspective } ) );
		await pv.locator( '.refraction-element-dtma001' ).screenshot( { path: join( SHOTS, 'editor-cube-midway.png' ) } );
		check( 'edit mode', 'Cube turns the panels in 3D (perspective on the content box)', cube.d3 && 'none' !== cube.persp, JSON.stringify( cube ) );
		await sleep( 1400 );

		const edTrack = () => pv.locator( '.refraction-element-dtma001 .rf-dt' ).evaluate( ( root ) => {
			window.__ind = [];
			const ind = [ ...root.querySelectorAll( '.rf-dt__indicator' ) ].find( ( x ) => x.closest( '.rf-dt' ) === root );
			const t0 = performance.now();
			const loop = () => {
				const r = ind.getBoundingClientRect();
				window.__ind.push( { t: performance.now() - t0, l: Math.round( r.left ), w: Math.round( r.width ), o: Number( getComputedStyle( ind ).opacity ) } );
				if ( performance.now() - t0 < 1200 ) {
					requestAnimationFrame( loop );
				}
			};
			requestAnimationFrame( loop );
		} );
		const frame = ed.frames().find( ( f ) => /refraction-preview/.test( f.url() ) );
		const snaps = [];
		for ( const [ i, motion ] of [ 'stretch', 'slide', 'spring', 'fade', 'fade' ].entries() ) {
			await set( 'dtma001', { indicator_motion: motion, transition: 'slide-up', transition_easing: 'bounce' } );
			await sleep( 1300 );
			const from = await est( 'dtma001' );
			await edTrack();
			await pv.locator( '.refraction-element-dtma001 .rf-dt__tab' ).nth( i % 2 ? 0 : 1 ).click();
			await sleep( 1300 );
			const rows = await frame.evaluate( () => window.__ind );
			const to = await est( 'dtma001' );
			const last = rows[ rows.length - 1 ];
			const moving = 'fade' === motion ? rows.filter( ( r ) => r.o < 0.9 ) : between( rows, from.ind, to.ind );
			const spread = moving.length ? moving[ moving.length - 1 ].t - moving[ 0 ].t : 0;
			if ( spread < 200 || last.o < 0.99 ) {
				snaps.push( `${ motion }: ${ moving.length } frames over ${ Math.round( spread ) } ms, ends at opacity ${ last.o }` );
			}
		}
		check( 'edit mode', 'every way the indicator moves plays for its whole duration (with content of different heights) and ends fully shown', 0 === snaps.length, snaps.join( ' | ' ) );

		const edTimer = async () => pv.locator( '.refraction-element-dtau001 .rf-dt__tab.is-active .rf-dt__timer' ).evaluate( ( el ) => {
			const m = /inset\(\s*0(?:px|%)?\s+([\d.]+)%/.exec( getComputedStyle( el ).clipPath );
			return { shown: m ? 100 - Number( m[ 1 ] ) : -1, display: getComputedStyle( el ).display, top: el.offsetTop };
		} );
		const lineTimer = await edTimer();
		await set( 'dtau001', { autoplay_timer: 'fill' } );
		await sleep( 900 );
		const fillTimer = await edTimer();
		check( 'edit mode', 'the autoplay timer shows on the open tab in Edit Mode (a line, then a fill as soon as it is chosen)', lineTimer.shown > 20 && lineTimer.shown < 100 && lineTimer.top > 10 && fillTimer.shown > 20 && 0 === fillTimer.top, JSON.stringify( [ lineTimer, fillTimer ] ) );

		await set( 'dtma001', { indicator: 'pill' } );
		await sleep( 1200 );
		s = await est( 'dtma001' );
		const pill = await pv.locator( '.refraction-element-dtma001' ).evaluate( ( el ) => el.classList.contains( 'rf-dt-ind-pill' ) );
		const at = s.tabs[ s.active ];
		check( 'edit mode', 'a Pill indicator shows at once, the size of the open tab', pill && s.ind && Math.abs( s.ind.h - at.h ) <= 2 && Math.abs( s.ind.w - at.w ) <= 2, JSON.stringify( [ s.ind, at ] ) );

		await set( 'dtma001', { layout: 'accordion' } );
		await sleep( 1200 );
		const deskMode = ( await est( 'dtma001' ) ).mode;
		await ed.evaluate( () => {
			$e.run( 'panel/change-device-mode', { device: 'mobile' } );
		} );
		await sleep( 2200 );
		const phoneMode = ( await est( 'dtma001' ) ).mode;
		await pv.locator( '.refraction-element-dtma001' ).screenshot( { path: join( SHOTS, 'editor-phone-strip.png' ) } );
		await ed.evaluate( () => {
			$e.run( 'panel/change-device-mode', { device: 'desktop' } );
		} );
		await sleep( 1500 );
		check( 'edit mode', 'a layout per device: Accordion on desktop shows at once; the phone preview keeps the strip', 'rf-dt--accordion' === deskMode && 'rf-dt--strip' === phoneMode, `${ deskMode } ${ phoneMode }` );

		// Editing a tab's content in the accordion: picking a widget inside the open tab keeps that tab open (it used
		// to close: the editor's "show this tab" for the open tab acted as a second tap on its title).
		if ( 1 !== ( await est( 'dtma001' ) ).active ) {
			await pv.locator( '.refraction-element-dtma001 .rf-dt__tab' ).nth( 1 ).click();
			await sleep( 1200 );
		}
		const accBefore = await est( 'dtma001' );
		await pv.locator( '.refraction-element-dtma001 .rf-dt__panels > .rf-dt__panel' ).nth( 1 ).locator( '.refraction-widget-heading' ).first().click();
		await sleep( 1500 );
		const accEdit = await est( 'dtma001' );
		const accTitle = await ed.evaluate( () => document.querySelector( '#refraction-panel-header-title' )?.textContent?.trim() );
		await pv.locator( '.refraction-element-dtma001' ).screenshot( { path: join( SHOTS, 'editor-accordion-editing.png' ) } );
		check( 'edit mode', 'the accordion: a widget inside the open tab can be picked to edit, and its tab stays open', 1 === accEdit.active && '1' === accEdit.shown.join() && /Heading/.test( accTitle || '' ), JSON.stringify( { before: accBefore.active, active: accEdit.active, shown: accEdit.shown, accTitle } ) );
		// 0.197.1: typing a tab's title, subtitle or badge changes only that text; the widget is not drawn again, so
		// the open tab (here the accordion's second) stays open. Emptying a text still draws it again.
		const typeInTab = async ( settings ) => {
			await pv.locator( '.refraction-element-dtma001 .rf-dt' ).first().evaluate( ( root ) => {
				root.rfMark = 1;
			} );
			for ( const [ key, value ] of Object.entries( settings ) ) {
				for ( let n = 1; n <= value.length; n++ ) {
					await ed.evaluate( ( [ k, v ] ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'dtma001' ).repeaters.tabs.children[ 1 ], settings: { [ k ]: v } } ), [ key, value.slice( 0, n ) ] );
					await sleep( 40 );
				}
			}
			await sleep( 900 );
			return {
				...( await est( 'dtma001' ) ),
				kept: await pv.locator( '.refraction-element-dtma001 .rf-dt' ).first().evaluate( ( root ) => !! root.rfMark ),
				texts: await pv.locator( '.refraction-element-dtma001 .rf-dt__tab' ).nth( 1 ).evaluate( ( t ) => ( { sub: t.querySelector( '.rf-dt__sub' )?.textContent, badge: t.querySelector( '.rf-dt__badge' )?.textContent } ) ),
				option: await pv.locator( '.refraction-element-dtma001 .rf-dt__select option' ).nth( 1 ).textContent(),
			};
		};
		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'dtma001' ).repeaters.tabs.children[ 1 ], settings: { tab_subtitle: 'Sub', tab_badge: 'New' } } ) );
		await sleep( 1200 );
		if ( 1 !== ( await est( 'dtma001' ) ).active ) {
			await pv.locator( '.refraction-element-dtma001 .rf-dt__tab' ).nth( 1 ).click();
			await sleep( 1200 );
		}
		let typed = await typeInTab( { tab_title: 'Second <b>tab</b>' } );
		check( 'edit mode', 'the accordion: typing a tab\'s title changes only that title (and its dropdown option); the widget stays and the open tab stays open', typed.kept && 1 === typed.active && '1' === typed.shown.join() && 'Second <b>tab</b>' === typed.titles[ 1 ] && 'Second <b>tab</b>' === typed.option, JSON.stringify( typed ) );
		typed = await typeInTab( { tab_subtitle: 'Opens below', tab_badge: 'Hot' } );
		check( 'edit mode', 'the accordion: typing its subtitle and badge changes them in place too', typed.kept && 1 === typed.active && 'Opens below' === typed.texts.sub && 'Hot' === typed.texts.badge, JSON.stringify( typed ) );
		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'dtma001' ).repeaters.tabs.children[ 1 ], settings: { tab_subtitle: '' } } ) );
		await sleep( 1200 );
		typed = { ...( await est( 'dtma001' ) ), sub: await pv.locator( '.refraction-element-dtma001 .rf-dt__tab' ).nth( 1 ).evaluate( ( t ) => !! t.querySelector( '.rf-dt__sub' ) ) };
		check( 'edit mode', 'emptying the subtitle draws the tab again without it', ! typed.sub, JSON.stringify( typed ) );

		await set( 'dtma001', { layout: 'tabs' } );
		await sleep( 800 );
		await pv.locator( '.refraction-element-dtma001 .rf-dt__tab' ).nth( 1 ).click();
		await sleep( 1200 );
		typed = await typeInTab( { tab_title: 'Tab two' } );
		check( 'edit mode', 'tabs: typing a tab\'s title changes it in place; the open tab stays open and the indicator fits its new width', typed.kept && 1 === typed.active && 'Tab two' === typed.titles[ 1 ] && typed.ind && Math.abs( typed.ind.w - typed.tabs[ 1 ].w ) <= 2 && Math.abs( typed.ind.l - typed.tabs[ 1 ].l ) <= 2, JSON.stringify( typed ) );

		await ed.evaluate( () => {
			$e.run( 'document/repeater/insert', { container: refraction.getContainer( 'dtma001' ), name: 'tabs', model: { tab_title: 'Added tab' } } );
		} );
		await sleep( 1800 );
		s = await est( 'dtma001' );
		const kids = await ed.evaluate( () => refraction.getContainer( 'dtma001' ).children.length );
		check( 'edit mode', 'a new tab gets its own container in the preview', 4 === s.titles.length && 'Added tab' === s.titles[ 3 ] && 4 === kids && 4 === s.ids.length && s.controls[ 3 ] === s.ids[ 3 ], JSON.stringify( [ s.titles, kids, s.ids ] ) );
		await pv.locator( '.refraction-element-dtma001 .rf-dt__tab' ).nth( 3 ).click();
		await sleep( 1700 );
		s = await est( 'dtma001' );
		check( 'edit mode', 'the new tab opens its empty container', 3 === s.active && '3' === s.shown.join(), JSON.stringify( s.shown ) );

		await pv.locator( '.refraction-element-dtpo001 .rf-dt:not([data-remote]) .rf-dt__tab' ).first().waitFor( { timeout: 20000 } ).catch( () => {} );
		await sleep( 600 );
		s = await est( 'dtpo001' );
		check( 'edit mode', 'Posts draw in the preview with their Loop Items', 4 === s.titles.length && s.texts[ 0 ].includes( 'Gamma post 2' ), JSON.stringify( [ s.titles, s.texts[ 0 ] ] ) );
		await set( 'dtpo001', { query_posts_per_page: 2 } );
		await sleep( 2500 );
		s = await est( 'dtpo001' );
		check( 'edit mode', 'a changed query draws again at once (2 posts)', 2 === s.titles.length, JSON.stringify( s.titles ) );

		const created = await ed.evaluate( () => $e.run( 'document/elements/create', { container: refraction.getContainer( 'dtbx001' ), model: { elType: 'widget', widgetType: 'refraction-dynamic-tabs' } } ).id );
		await sleep( 2500 );
		const fresh = await ed.evaluate( ( id ) => ( { items: refraction.getContainer( id ).settings.get( 'tabs' ).length, children: refraction.getContainer( id ).children.length } ), created );
		s = await est( created );
		check( 'edit mode', 'a new Dynamic Tabs starts with three tabs, each with its container, the first open', 3 === fresh.items && 3 === fresh.children && '0' === s.shown.join(), JSON.stringify( [ fresh, s.shown ] ) );

		// 0.197.1: a setting that draws the tabs again (here a first subtitle) keeps the tab opened in the preview.
		await pv.locator( `.refraction-element-${ created } .rf-dt__tab` ).nth( 1 ).click();
		await sleep( 1200 );
		await ed.evaluate( ( id ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( id ).repeaters.tabs.children[ 1 ], settings: { tab_subtitle: 'Now with a subtitle' } } ), created );
		await sleep( 1500 );
		s = await est( created );
		check( 'edit mode', 'a change that draws the tabs again keeps the tab opened in the preview open (not back to the first)', 1 === s.active && '1' === s.shown.join(), JSON.stringify( s.shown ) );

		await ed.evaluate( ( id ) => {
			$e.run( 'document/elements/select', { container: refraction.getContainer( id ) } );
		}, created );
		await sleep( 900 );
		const contentTitles = await ed.$$eval( '.refraction-control-type-section .refraction-section-title', ( els ) => els.filter( ( x ) => x.offsetParent ).map( ( x ) => x.textContent.trim() ) );
		await ed.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
		await sleep( 500 );
		const styleTitles = await ed.$$eval( '.refraction-control-type-section .refraction-section-title', ( els ) => els.filter( ( x ) => x.offsetParent ).map( ( x ) => x.textContent.trim() ) );
		check( 'panel', 'Content and Style sections', contentTitles.length >= 3 && [ 'Indicator', 'Reveal animation' ].every( ( t ) => styleTitles.includes( t ) ), `${ contentTitles.join( '|' ) } / ${ styleTitles.join( '|' ) }` );
		await ed.screenshot( { path: join( SHOTS, 'editor-panel.png' ) } );

		check( 'errors', 'no script errors on the site or in the editor', 0 === errors.length, errors.join( ' || ' ) );
	} finally {
		await browser.close();
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

#!/usr/bin/env node
/**
 * Content Text: Add Content, Icon List items and the core settings (0.192.0, SQLite test site, Chromium).
 * - In the panel, the list's own Add Content button (under the elements) opens Heading, Sub Heading, Paragraph, Text
 *   Editor and Icon List; the chosen element is added at the end and the preview shows it at once.
 * - Each Icon List row is one item with the core item's Text, Icon and Link; rows next to each other make one list.
 * - Styles are the core widgets' (Heading, Text Editor, Icon List) with Normal and Hover; the old Icon List style's
 *   settings carry over; Paragraph has the core Columns.
 * - On a saved page: the elements are the widget's own children (h2, p, ul), few elements in all, and at 390 px nothing
 *   is wider than the screen.
 *
 * Usage: node scripts/check-content-text-parts.mjs [--site /tmp/rf-ct-site] [--port 8953] [--shots /tmp/content-text-parts-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-ct-site' );
const PORT = arg( 'port', '8953' );
const SHOTS = arg( 'shots', '/tmp/content-text-parts-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 500 ) }` }` );
};
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

function findChromium() {
	if ( process.env.CHROMIUM ) {
		return process.env.CHROMIUM;
	}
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

function wp( args, { allowFail = false } = {} ) {
	try {
		return execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } );
	} catch ( e ) {
		if ( allowFail ) {
			return null;
		}
		throw new Error( `wp ${ args.join( ' ' ).slice( 0, 120 ) } failed: ${ String( e.stderr || e.message ).slice( 0, 600 ) }` );
	}
}
const logSize = () => ( existsSync( LOG ) ? statSync( LOG ).size : 0 );
const logTail = ( from ) => ( existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( from ) : '' );
const up = async () => {
	try {
		await fetch( `${ BASE }/wp-login.php` ); return true;
	} catch {
		return false;
	}
};

/** A published page whose editor data is the given elements; returns its id and address. */
function page( title, elements ) {
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] ).trim();
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
	return { id, url: wp( [ 'post', 'list', '--post_type=page', `--post__in=${ id }`, '--field=url' ] ).trim() };
}
const box = ( id, settings, elements, isInner = false ) => ( { id, elType: 'container', settings: { content_width: 'full', ...settings }, elements, isInner } );

const widget = ( id, settings ) => ( { id, elType: 'widget', widgetType: 'content-text', settings, elements: [] } );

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
	const created = [];

	try {
		const full = widget( 'cb', {
			blocks: [
				{ _id: 'b1', type: 'heading', title: 'Airport transfers across the Highlands', link: { url: 'https://example.com/transfers' } },
				{ _id: 'b2', type: 'description', text: 'Fixed prices, local drivers, and a car waiting when you land.' },
				{ _id: 'b3', type: 'list', lines: 'Meet and greet at arrivals', icon: { value: 'fas fa-check', library: 'fa-solid' } },
				{ _id: 'b5', type: 'list', lines: '0800 083 1887', icon: { value: 'fas fa-phone', library: 'fa-solid' }, link: { url: 'tel:08000831887' } },
				{ _id: 'b6', type: 'list', lines: 'Child seats on request', icon: { value: 'fas fa-check', library: 'fa-solid' } },
				{ _id: 'b4', type: 'description', text: 'Book online in a minute.' },
			],
			hd_title_color: '#0a7a5a',
			hd_title_hover_color: '#ff6600',
			ds_text_color: '#7a3b00',
			li_icon_color: '#c2185b',
			li_text_color: '#123456',
			li_text_color_hover: '#ff0000',
			li_text_color_hover_transition: { unit: 's', size: 0 },
		} );
		// Saved before 0.192.0: a list row with three lines and the old Icon List style settings.
		const legacy = widget( 'old', { blocks: [ { _id: 'o1', type: 'list', lines: 'One\nTwo\nThree', icon: { value: 'fas fa-check', library: 'fa-solid' } } ], list_icon_color: '#00aa00', list_text_color: '#0000aa', list_space: { unit: 'px', size: 20 } } );
		const cols = widget( 'cols', { blocks: [ { _id: 'p1', type: 'description', text: 'Columns. '.repeat( 40 ) } ], ds_text_columns: '2' } );
		// Icon View and Icon Animation (the core Icon List's, 0.179.0): stacked + rounded + pulse; framed + once in view.
		const stacked = widget( 'stk', { blocks: [ { _id: 'v1', type: 'list', lines: 'One', icon: { value: 'fas fa-check', library: 'fa-solid' } }, { _id: 'v2', type: 'list', lines: 'Two', icon: { value: 'fas fa-check', library: 'fa-solid' } } ], li_icon_view: 'stacked', li_icon_shape: 'rounded', li_icon_bg_color: '#222222', li_icons_animation: 'pulse', li_icons_animation_trigger: 'loop' } );
		const framed = widget( 'frm', { blocks: [ { _id: 'f1', type: 'list', lines: 'One', icon: { value: 'fas fa-check', library: 'fa-solid' } }, { _id: 'f2', type: 'list', lines: 'Two', icon: { value: 'fas fa-check', library: 'fa-solid' } } ], li_icon_view: 'framed', li_icons_animation: 'zoom-in', li_icons_animation_trigger: 'view' } );
		const doc = page( 'Content check', [ box( 'c1', { padding: { unit: 'px', top: '24', right: '24', bottom: '24', left: '24', isLinked: false } }, [ full ] ), box( 'c2', {}, [ widget( 'fresh', {} ) ] ), box( 'c3', {}, [ legacy, cols ] ), box( 'c4', {}, [ stacked, framed ] ) ] );
		created.push( doc.id );

		const look = ( target ) => target.evaluate( () => {
			const own = ( el ) => ( el ? [ ...el.children ].filter( ( k ) => ! k.classList.contains( 'refraction-element-overlay' ) ) : [] );
			const w = document.querySelector( '[data-id="cb"]' );
			const fresh = document.querySelector( '[data-id="fresh"]' );
			const by = ( s ) => w?.querySelector( s );
			return {
				tags: own( w ).map( ( k ) => k.tagName.toLowerCase() ).join( ',' ),
				allBlocks: own( w ).length > 0 && own( w ).every( ( k ) => k.classList.contains( 'rf-ctx-b' ) ),
				elements: w ? w.querySelectorAll( '*' ).length : 0,
				h2Color: by( 'h2.rf-ctx-heading' ) ? getComputedStyle( by( 'h2.rf-ctx-heading' ) ).color : '',
				pColor: by( 'p.rf-ctx-description' ) ? getComputedStyle( by( 'p.rf-ctx-description' ) ).color : '',
				gap: by( 'p.rf-ctx-description' ) ? Math.round( by( 'p.rf-ctx-description' ).getBoundingClientRect().top - by( 'h2' ).getBoundingClientRect().bottom ) : -1,
				items: w ? w.querySelectorAll( '.rf-ctx-list li .refraction-icon-list-icon :is(svg, i)' ).length : 0,
				lists: w ? w.querySelectorAll( 'ul' ).length : 0,
				tel: w?.querySelector( '.rf-ctx-list li:nth-child(2) > a' )?.getAttribute( 'href' ) || '',
				iconColor: ( () => {
					const svg = by( '.refraction-icon-list-icon svg' );
					if ( svg ) {
						return getComputedStyle( svg ).fill;
					}
					const i = by( '.refraction-icon-list-icon i' );
					return i ? getComputedStyle( i ).color : '';
				} )(),
				textColor: by( '.refraction-icon-list-text' ) ? getComputedStyle( by( '.refraction-icon-list-text' ) ).color : '',
				fresh: fresh ? own( fresh ).map( ( k ) => k.tagName.toLowerCase() + '.' + k.className ).join( ',' ) : 'missing',
				freshText: fresh ? fresh.textContent.trim() : '',
				overflow: document.documentElement.scrollWidth - window.innerWidth,
			};
		} );

		// ------------------------------------------------------------ on the site, desktop and phone
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await p.goto( doc.url, { waitUntil: 'load', timeout: 120000 } );
		await p.waitForTimeout( 800 );
		const site = await look( p );
		check( 'site', 'elements are the widget\'s own children, one each, in order (h2, p, ul, p)', 'h2,p,ul,p' === site.tags && site.allBlocks, JSON.stringify( site ) );
		check( 'site', 'Heading and Paragraph colours (shared parts) apply; the gap between elements holds', 'rgb(10, 122, 90)' === site.h2Color && 'rgb(122, 59, 0)' === site.pColor && site.gap >= 10 && site.gap <= 18, JSON.stringify( site ) );
		check( 'site', 'Icon List: three rows next to each other are one list of three items, each with its icon', 3 === site.items && 1 === site.lists, JSON.stringify( site ) );
		check( 'site', 'an Icon List item\'s own Link: the phone number is a tel: link', 'tel:08000831887' === site.tel, site.tel );
		check( 'site', 'Icon List Icon and Text colours (core Icon List settings) apply', 'rgb(194, 24, 91)' === site.iconColor && 'rgb(18, 52, 86)' === site.textColor, JSON.stringify( site ) );
		await p.hover( '[data-id="cb"] .rf-ctx-list li:nth-child(1)' );
		await p.waitForTimeout( 400 );
		const hoverText = await p.evaluate( () => getComputedStyle( document.querySelector( '[data-id="cb"] .rf-ctx-list li:nth-child(1) .refraction-icon-list-text' ) ).color );
		check( 'site', 'Icon List Text Hover colour shows on hover', 'rgb(255, 0, 0)' === hoverText, hoverText );
		await p.hover( '[data-id="cb"] h2 a' );
		await p.waitForTimeout( 900 );
		const hoverHead = await p.evaluate( () => getComputedStyle( document.querySelector( '[data-id="cb"] h2 a' ) ).color );
		check( 'site', 'Heading Hover colour (core Heading) shows on its link', 'rgb(255, 102, 0)' === hoverHead, hoverHead );
		await p.mouse.move( 5, 5 );
		const old = await p.evaluate( () => {
			const w = document.querySelector( '[data-id="old"]' );
			const li = [ ...w.querySelectorAll( 'li' ) ];
			const icon = w.querySelector( '.refraction-icon-list-icon svg, .refraction-icon-list-icon i' );
			// Space Between (core): half after an item, half before the next.
			return { items: li.length, icon: icon ? getComputedStyle( icon ).fill : '', iconI: icon ? getComputedStyle( icon ).color : '', text: getComputedStyle( w.querySelector( '.refraction-icon-list-text' ) ).color, before: getComputedStyle( li[ 1 ] ).marginBlockStart, after: getComputedStyle( li[ 0 ] ).paddingBlockEnd };
		} );
		check( 'site', 'saved before 0.192.0: a three-line row is three items; its old icon, text colour and spacing (20px) carry over', 3 === old.items && ( 'rgb(0, 170, 0)' === old.icon || 'rgb(0, 170, 0)' === old.iconI ) && 'rgb(0, 0, 170)' === old.text && '10px' === old.before && '10px' === old.after, JSON.stringify( old ) );
		const colCount = await p.evaluate( () => getComputedStyle( document.querySelector( '[data-id="cols"] p' ) ).columnCount );
		check( 'site', 'Paragraph Columns (core Text Editor): 2 columns', '2' === colCount, colCount );
		check( 'site', 'four elements in under 24 elements in all', site.elements < 24, site.elements );
		check( 'site', 'a new Content Text starts with a heading and a paragraph', /^h2\./.test( site.fresh ) && /,p\./.test( site.fresh ), JSON.stringify( site.fresh ) );
		await p.locator( '[data-id="c1"]' ).screenshot( { path: join( SHOTS, 'site-desktop.png' ) } );
		await p.locator( '[data-id="c4"]' ).scrollIntoViewIfNeeded();
		await p.waitForTimeout( 1500 );
		const views = await p.evaluate( () => {
			const one = ( id ) => {
				const ul = document.querySelector( `[data-id="${ id }"] ul.rf-ctx-list` );
				const icons = ul ? [ ...ul.querySelectorAll( '.refraction-icon-list-icon > :is(svg, i)' ) ] : [];
				const cs = icons[ 0 ] ? getComputedStyle( icons[ 0 ] ) : {};
				return { cls: [ ul, ul?.querySelector( 'li' ) ].map( ( n ) => n?.className || '' ).join( ' ' ), pad: cs.paddingTop, radius: cs.borderTopLeftRadius, bg: cs.backgroundColor, border: cs.borderTopStyle, anim: icons[ 0 ] ? getComputedStyle( icons[ 0 ].parentElement ).animationName : '', delay2: icons[ 1 ] ? getComputedStyle( icons[ 1 ].parentElement ).animationDelay : '' };
			};
			return { stk: one( 'stk' ), frm: one( 'frm' ) };
		} );
		check( 'site', 'Icon View Stacked + Shape Rounded (core Icon List): each icon on a filled rounded shape', /refraction-icon-list--view-stacked/.test( views.stk.cls ) && parseFloat( views.stk.pad ) > 0 && '10%' === views.stk.radius && 'rgb(34, 34, 34)' === views.stk.bg, JSON.stringify( views.stk ) );
		check( 'site', 'Icon View Framed: each icon inside an outline', /refraction-icon-list--view-framed/.test( views.frm.cls ) && 'solid' === views.frm.border, JSON.stringify( views.frm ) );
		check( 'site', 'Icon Animation Pulse, All the time: the icons pulse, the second one later (Delay Between Icons)', 'rf-ib-pulse' === views.stk.anim && '0.15s' === views.stk.delay2, JSON.stringify( views.stk ) );
		check( 'site', 'Icon Animation Zoom in, Once in view: plays when the list comes into view', /is-visible/.test( views.frm.cls ) && 'rf-ib-zoom-in' === views.frm.anim, JSON.stringify( views.frm ) );
		await p.locator( '[data-id="c4"]' ).screenshot( { path: join( SHOTS, 'site-icon-view.png' ) } );

		const phone = await browser.newContext( { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } );
		const m = await phone.newPage();
		m.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await m.goto( doc.url, { waitUntil: 'load', timeout: 120000 } );
		await m.waitForTimeout( 800 );
		const mob = await look( m );
		check( 'phone', 'at 390 px nothing is wider than the screen and every element shows', mob.overflow <= 0 && 'h2,p,ul,p' === mob.tags, JSON.stringify( mob ) );
		await m.screenshot( { path: join( SHOTS, 'site-phone.png' ), fullPage: true } );

		// ------------------------------------------------------------ in the editor
		const a = await ctx.newPage();
		a.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await a.goto( `${ BASE }/wp-login.php` );
		await a.fill( '#user_login', 'admin' );
		await a.fill( '#user_pass', 'admin' );
		await Promise.all( [ a.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), a.click( '#wp-submit' ) ] );
		await a.goto( `${ BASE }/wp-admin/post.php?post=${ doc.id }&action=refraction`, { timeout: 120000 } );
		await a.waitForFunction( () => window.refraction && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '.refraction-panel-category' ), null, { timeout: 120000 } );
		await a.waitForTimeout( 2500 );
		const frame = a.frames().find( ( f ) => f !== a.mainFrame() && f.url().includes( 'refraction-preview' ) ) || a.frames()[ 1 ];
		const ed = await look( frame );
		check( 'edit mode', 'the saved page shows the same elements and colours in Edit Mode', 'h2,p,ul,p' === ed.tags && 'rgb(10, 122, 90)' === ed.h2Color && 3 === ed.items, JSON.stringify( ed ) );

		await a.evaluate( () => $e.run( 'panel/editor/open', { model: refraction.getContainer( 'fresh' ).model, view: refraction.getContainer( 'fresh' ).view } ) );
		await a.waitForTimeout( 1000 );
		const bar = await a.evaluate( () => {
			const add = document.querySelector( '.rf-ctx-blocks .refraction-repeater-add' );
			const list = document.querySelector( '.rf-ctx-blocks .refraction-repeater-fields-wrapper' );
			return {
				add: !! add?.offsetParent, addText: add?.textContent.trim(),
				below: add && list ? add.getBoundingClientRect().top >= list.getBoundingClientRect().bottom - 1 : false,
			};
		} );
		check( 'panel', 'the list\'s own button reads Add Content and sits under the elements', bar.add && 'Add Content' === bar.addText && bar.below, JSON.stringify( bar ) );

		const count = () => a.evaluate( () => refraction.getContainer( 'fresh' ).settings.get( 'blocks' ).length );
		const freshTags = () => frame.evaluate( () => [ ...document.querySelector( '[data-id="fresh"]' ).children ].filter( ( k ) => ! k.classList.contains( 'refraction-element-overlay' ) ).map( ( k ) => k.tagName.toLowerCase() ).join( ',' ) );
		const addKind = async ( kind ) => {
			await a.click( '.rf-ctx-blocks .refraction-repeater-add' );
			await a.waitForTimeout( 300 );
			await a.click( `.rf-ctx-add__item[data-type="${ kind }"]` );
			await a.waitForTimeout( 1800 );
		};

		await a.click( '.rf-ctx-blocks .refraction-repeater-add' );
		await a.waitForTimeout( 400 );
		const menu = await a.evaluate( () => [ ...document.querySelectorAll( '.rf-ctx-add__item' ) ].map( ( b ) => b.textContent.trim() ).join( '|' ) );
		check( 'panel', 'Add Content opens the choice: Heading, Sub Heading, Paragraph, Text Editor, Icon List, Image, Icon (and adds nothing yet)', 'Heading|Sub Heading|Paragraph|Text Editor|Icon List|Image|Icon' === menu && 2 === ( await count() ), menu );
		await a.locator( '.refraction-control-blocks' ).screenshot( { path: join( SHOTS, 'panel-add-menu.png' ) } ).catch( () => {} );
		await a.keyboard.press( 'Escape' );
		await a.waitForTimeout( 300 );

		await addKind( 'heading' );
		check( 'edit mode', 'Heading: the preview shows a heading at once, after the starting heading and paragraph', 'h2,p,h2' === ( await freshTags() ) && 3 === ( await count() ), await freshTags() );
		await addKind( 'description' );
		await addKind( 'description' );
		check( 'edit mode', 'Paragraph twice: two paragraphs', 'h2,p,h2,p,p' === ( await freshTags() ), await freshTags() );
		await addKind( 'list' );
		await addKind( 'list' );
		const items = await frame.evaluate( () => document.querySelectorAll( '[data-id="fresh"] .rf-ctx-list li' ).length );
		check( 'edit mode', 'Icon List twice: one list of two items at the end', 'h2,p,h2,p,p,ul' === ( await freshTags() ) && 2 === items, JSON.stringify( { tags: await freshTags(), items } ) );
		const rows = await a.evaluate( () => [ ...document.querySelectorAll( '.rf-ctx-blocks .refraction-repeater-row-item-title' ) ].map( ( t ) => t.textContent.replace( /\s+/g, ' ' ).trim() ) );
		check( 'panel', 'the rows name their element: Heading, Paragraph, Heading, Paragraph, Paragraph, Icon List, Icon List', 7 === rows.length && /^Heading/.test( rows[ 0 ] ) && /^Paragraph/.test( rows[ 1 ] ) && /^Icon List/.test( rows[ 5 ] ) && /^Icon List/.test( rows[ 6 ] ), JSON.stringify( rows ) );
		await a.locator( '.rf-ctx-blocks .refraction-repeater-row-item-title' ).nth( 6 ).click();
		await a.waitForTimeout( 700 );
		const rowControls = await a.evaluate( () => {
			const row = [ ...document.querySelectorAll( '.rf-ctx-blocks .refraction-repeater-fields' ) ].pop();
			const shown = ( n ) => !! row?.querySelector( `.refraction-control-${ n }` )?.offsetParent;
			return { text: shown( 'lines' ), icon: shown( 'icon' ), link: shown( 'link' ), linkInput: !! row?.querySelector( '.refraction-control-link input' )?.offsetParent };
		} );
		check( 'panel', 'an Icon List row has the core item\'s Text, Icon and Link (a URL field)', rowControls.text && rowControls.icon && rowControls.link && rowControls.linkInput, JSON.stringify( rowControls ) );
		await a.locator( '.rf-ctx-blocks .refraction-repeater-fields' ).last().screenshot( { path: join( SHOTS, 'panel-list-row.png' ) } ).catch( () => {} );
		await a.evaluate( () => {
			const row = refraction.getContainer( 'fresh' ).repeaters.blocks.children[ 6 ];
			$e.run( 'document/elements/settings', { container: row, settings: { lines: '0800 083 1887', link: { url: 'tel:08000831887', is_external: '', nofollow: '' } } } );
		} );
		await a.waitForTimeout( 1800 );
		const edTel = await frame.evaluate( () => document.querySelector( '[data-id="fresh"] .rf-ctx-list li:nth-child(2) a' )?.getAttribute( 'href' ) || '' );
		check( 'edit mode', 'an Icon List item\'s Link shows in the preview at once', 'tel:08000831887' === edTel, edTel );
		await a.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'fresh' ), settings: { li_icon_color: '#c2185b' } } ) );
		await a.waitForTimeout( 1200 );
		const edIcon = await frame.evaluate( () => {
			const el = document.querySelector( '[data-id="fresh"] .refraction-icon-list-icon svg, [data-id="fresh"] .refraction-icon-list-icon i' );
			return el ? [ getComputedStyle( el ).fill, getComputedStyle( el ).color ] : [];
		} );
		check( 'edit mode', 'Style > Icon List Icon colour shows at once', edIcon.includes( 'rgb(194, 24, 91)' ), JSON.stringify( edIcon ) );
		await a.evaluate( () => {
			const c = refraction.getContainer( 'fresh' );
			$e.run( 'document/elements/settings', { container: c, settings: { li_icons_animation: 'spin' } } );
			c.repeaters.blocks.children.filter( ( row ) => 'list' === row.settings.get( 'type' ) ).forEach( ( row ) => $e.run( 'document/elements/settings', { container: row, settings: { list_icon_view: 'stacked' } } ) );
		} );
		await a.waitForTimeout( 1800 );
		const edView = await frame.evaluate( () => {
			const ul = document.querySelector( '[data-id="fresh"] ul.rf-ctx-list' );
			const icon = ul?.querySelector( '.refraction-icon-list-icon' );
			return { cls: [ ul, ul?.querySelector( 'li' ) ].map( ( n ) => n?.className || '' ).join( ' ' ), pad: icon?.firstElementChild ? getComputedStyle( icon.firstElementChild ).paddingTop : '', anim: icon ? getComputedStyle( icon ).animationName : '' };
		} );
		check( 'edit mode', 'Icon View Stacked and Icon Animation Spin show in the preview at once', /refraction-icon-list--view-stacked/.test( edView.cls ) && parseFloat( edView.pad ) > 0 && 'rf-ib-spin' === edView.anim, JSON.stringify( edView ) );
		const has = await a.evaluate( () => {
			const c = refraction.widgetsCache[ 'content-text' ].controls;
			return [ 'hd_title_color', 'hd_title_hover_color', 'hd_typography_typography', 'ds_text_color', 'ds_link_color', 'ds_link_hover_color', 'ds_text_columns', 'li_space_between', 'li_divider', 'li_icon_color', 'li_icon_color_hover', 'li_icon_size', 'li_text_indent', 'li_text_color', 'li_text_color_hover', 'li_icon_typography_typography', 'li_text_shadow_text_shadow_type', 'li_icon_stacked_color', 'li_icon_bg_color', 'li_icon_frame_color', 'li_icon_frame_bg_color', 'li_icon_view_padding', 'li_icon_frame_width', 'li_icon_view_radius', 'li_icons_animation', 'li_icons_animation_trigger', 'li_icons_animation_duration', 'li_icons_animation_stagger' ].filter( ( n ) => ! c[ n ] );
		} );
		check( 'panel', 'the core settings with Normal and Hover: Heading, Text Editor (Paragraph, Columns) and Icon List (Layout, Link, Icon View, Shape, List, Icon with its view colours and Icon Animation, Text)', 0 === has.length, 'missing: ' + has.join( ',' ) );
		await a.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'fresh' ), settings: { ds_text_color: '#3355ff' } } ) );
		await a.waitForTimeout( 1200 );
		const pc = await frame.evaluate( () => getComputedStyle( document.querySelector( '[data-id="fresh"] p' ) ).color );
		check( 'edit mode', 'Style > Paragraph colour shows at once', 'rgb(51, 85, 255)' === pc, pc );
		await a.screenshot( { path: join( SHOTS, 'editor.png' ) } );
		await frame.locator( '[data-id="fresh"]' ).screenshot( { path: join( SHOTS, 'editor-fresh.png' ) } );

		await a.locator( '.refraction-panel-navigation-tab:has-text("Style")' ).first().click();
		await a.waitForTimeout( 700 );
		const sections = await a.evaluate( () => [ ...document.querySelectorAll( '.refraction-control-type-section' ) ].filter( ( s ) => s.offsetParent ).map( ( s ) => s.textContent.trim() ) );
		check( 'panel', 'Style: Heading, Sub Heading, Paragraph, Text Editor, Icon List, Icon List Icon, Icon List Text', [ 'Heading', 'Sub Heading', 'Paragraph', 'Text Editor', 'Icon List', 'Icon List Icon', 'Icon List Text' ].every( ( n ) => sections.some( ( s ) => s.startsWith( n ) ) ), JSON.stringify( sections ) );
		await a.evaluate( () => {
			const pg = refraction.getPanelView().getCurrentPageView();
			pg.activateSection( 'section_li_text_style' );
			pg._renderChildren();
		} );
		await a.waitForTimeout( 600 );
		const tabs = await a.evaluate( () => [ ...document.querySelectorAll( '.refraction-control-type-tab' ) ].filter( ( t ) => t.offsetParent ).map( ( t ) => t.textContent.trim() ).join( '|' ) );
		check( 'panel', 'Icon List Text has Normal and Hover tabs', /Normal/.test( tabs ) && /Hover/.test( tabs ), tabs );
		await a.locator( '#refraction-panel-content-wrapper, .refraction-panel' ).first().screenshot( { path: join( SHOTS, 'panel-list-text-style.png' ) } ).catch( () => {} );

		check( 'errors', 'no script errors', 0 === errors.length, errors.join( ' | ' ) );
		const php = logTail( logStart ).split( '\n' ).filter( ( l ) => /PHP (Fatal|Warning|Parse)/.test( l ) );
		check( 'errors', 'no PHP warnings or errors', 0 === php.length, php.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
		created.forEach( ( id ) => wp( [ 'post', 'delete', id, '--force' ], { allowFail: true } ) );
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e ); process.exit( 1 );
} );

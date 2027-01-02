#!/usr/bin/env node
/**
 * The page fills the editor and the panels wait behind the edges of the screen (SQLite test site, Chromium):
 * - hovering, clicking or pressing Enter on an edge opens its side: left = the editor's buttons and Structure,
 *   right = Elements and the chosen element's settings, bottom = screen sizes, top = where the selection is + width;
 * - going back to the page closes it; an open list, typing or a held mouse button keeps it;
 * - choosing an element keeps the page clear, its settings wait at the right; asking for them by name opens them;
 * - Page Settings, History and Site Settings open at the left, and hovering right goes back to the element;
 * - a pin keeps a side open beside the page and is remembered; the lock keeps Elements when something is chosen;
 * - dragging a widget out of Elements clears the page and drops it; a 1024 px wide screen works too.
 *
 * Usage: node scripts/check-panel-sides.mjs --site DIR --port N [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-tl-site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8981' ) }`;
const SHOTS = arg( 'shots', '/tmp/panel-sides-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass ? '' : ` -- ${ JSON.stringify( evidence ).slice( 0, 500 ) }` }` );
};
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

mkdirSync( SHOTS, { recursive: true } );
const w = ( id, widgetType, settings ) => ( { id, elType: 'widget', widgetType, settings, elements: [] } );
const id = wp( 'post', 'create', '--post_type=page', '--post_status=publish', '--post_title=Panel sides', '--porcelain' );
wp( 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' );
wp( 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' );
wp( 'post', 'update', id, '--page_template=refraction_canvas' );
wp( 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( [ { id: 'plbox01', elType: 'container', settings: { _title: 'Hero' }, elements: [
	w( 'plhead1', 'heading', { title: 'Cabins above the loch' } ),
	w( 'pltext1', 'text-editor', { editor: '<p>Four timber cabins.</p>' } ),
	w( 'plbutt1', 'button', { text: 'Book a cabin' } ),
] } ] ) );

const build = readdirSync( '/opt/pw-browsers' ).filter( ( d ) => /^chromium-\d+$/.test( d ) ).sort().pop();
const bin = [ 'chrome-linux64', 'chrome-linux' ].map( ( d ) => `/opt/pw-browsers/${ build }/${ d }/chrome` ).find( existsSync );
const browser = await chromium.launch( { executablePath: bin, args: [ '--no-sandbox' ] } );
const errors = [];

try {
	const p = await ( await browser.newContext( { viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number( arg( 'scale', 1 ) ) } ) ).newPage();
	p.setDefaultTimeout( 8000 );
	p.on( 'pageerror', ( e ) => errors.push( e.message ) );
	await p.goto( `${ BASE }/wp-login.php` );
	await p.fill( '#user_login', 'admin' );
	await p.fill( '#user_pass', 'admin' );
	await Promise.all( [ p.waitForURL( /wp-admin/, { waitUntil: 'commit' } ), p.click( '#wp-submit' ) ] );

	// The test sites pin the right side for the other checks (setup-menu-test-site.sh); here people's own start.
	await p.addInitScript( () => {
		if ( null === localStorage.getItem( 'sides-check' ) ) {
			localStorage.setItem( 'sides-check', '1' );
			localStorage.setItem( 'refraction-sides', '{}' );
			localStorage.setItem( 'refraction-sides-seen', '1' );
			localStorage.removeItem( 'refraction-panel-locks' );
		}
	} );

	const open = async () => {
		await p.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction`, { timeout: 90000 } );
		await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 90000 } );
		await p.waitForSelector( '.rf-er-rail', { timeout: 20000, state: 'attached' } );
		await sleep( 1500 );
	};
	// What is on the screen (inside it and not hidden), and the page's place.
	const now = () => p.evaluate( () => {
		const seen = ( q ) => [ ...document.querySelectorAll( q ) ].some( ( n ) => {
			const r = n.getBoundingClientRect();

			return n.checkVisibility( { visibilityProperty: true } ) && r.width > 0 && r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
		} );
		const rect = ( q ) => {
			const r = document.querySelector( q )?.getBoundingClientRect();

			return r ? [ r.left, r.top, r.right, r.bottom ].map( Math.round ) : null;
		};
		const panel = rect( '#refraction-panel' );

		return {
			left: seen( '.rf-er-rail [data-rail="structure"]' ),
			structure: seen( '#refraction-navigator' ),
			panel: seen( '#refraction-panel' ) ? ( panel[ 0 ] < innerWidth / 2 ? 'left' : 'right' ) : '',
			shows: ( $e.routes.getCurrent( 'panel' ) || '' ).split( '/' )[ 1 ],
			tab: seen( '.rf-er-tabs' ) ? document.querySelector( '.rf-er-tab.is-on' )?.dataset.tab : '',
			top: seen( '.rf-er-bar' ),
			bottom: seen( '.rf-er-sizebar' ),
			ready: document.querySelector( '.rf-er-edge[data-side="right"]' )?.classList.contains( 'is-ready' ),
			page: rect( '#refraction-preview' ),
			selected: refraction.selection.getElements().map( ( c ) => c.id ).join(),
		};
	} );
	const clear = ( s ) => ! s.left && ! s.structure && ! s.panel && ! s.top && ! s.bottom;
	const V = p.viewportSize();
	const EDGE = { left: [ 3, 420 ], right: [ V.width - 3, 420 ], top: [ 720, 2 ], bottom: [ 720, V.height - 3 ] };
	const away = async () => {
		await p.mouse.move( 700, 620, { steps: 6 } );
		await sleep( 900 );
	};
	const hover = async ( side ) => {
		await p.mouse.move( ...EDGE[ side ], { steps: 8 } );
		await sleep( 800 );
	};
	const onPage = async ( n, options = {} ) => {
		await p.frameLocator( '#refraction-preview-iframe' ).locator( `.refraction-element-${ n }` ).click( { position: { x: 300, y: 10 }, ...options } );
		await sleep( 900 );
	};
	const shot = ( name ) => p.screenshot( { path: join( SHOTS, `${ name }.png` ) } );

	await open();
	await away();
	let s = await now();
	check( 'page', 'at the start the page fills the screen and no panel covers it', clear( s ) && 0 === s.page[ 0 ] && 0 === s.page[ 1 ] && s.page[ 2 ] === V.width && s.page[ 3 ] === V.height, s );
	const edges = await p.evaluate( () => [ ...document.querySelectorAll( 'button.rf-er-edge' ) ].map( ( b ) => `${ b.dataset.side }:${ !! b.getAttribute( 'aria-label' ) }:${ b.getAttribute( 'aria-expanded' ) }` ).sort().join() );
	check( 'page', 'four edges, each a named button', 'bottom:true:false,left:true:false,right:true:false,top:true:false' === edges, edges );
	await shot( '1-page' );

	// ---------- each edge
	await hover( 'left' );
	s = await now();
	check( 'left', 'hovering the left edge shows the buttons and Structure, over the page', s.left && s.structure && ! s.panel && 0 === s.page[ 0 ], s );
	const rows = await p.evaluate( () => {
		const nav = document.querySelector( '#refraction-navigator' ).getBoundingClientRect();
		const at = ( id ) => document.querySelector( `.rf-er-rail [data-rail="${ id }"]` )?.getBoundingClientRect();
		const top = [ 'menu', 'structure', 'site', 'page', 'history' ].map( at );
		const foot = [ 'templates', 'search', 'preview', 'publish', 'save-options' ].map( at );
		const line = ( r ) => r.every( ( b, i ) => b && b.left >= 0 && b.right <= nav.right + 1 && ( ! i || b.left >= r[ i - 1 ].right ) );

		return { top: line( top ) && top.every( ( b ) => b.bottom <= nav.top ), foot: line( foot ) && foot.every( ( b ) => b.top >= nav.bottom ), title: document.querySelector( '#refraction-navigator__header__title' ).textContent.trim() };
	} );
	check( 'left', 'logo, Structure, Site Settings, Page settings, History above; Templates, Search, Preview, Publish, more below', rows.top && rows.foot, rows );
	await shot( '2-left' );
	await p.hover( '.rf-er-rail [data-rail="structure"]' );
	await p.mouse.move( 200, 500, { steps: 4 } );
	await sleep( 800 );
	check( 'left', 'it stays while the pointer is inside', ( await now() ).structure );
	await away();
	check( 'left', 'going back to the page closes it', clear( await now() ), await now() );

	await hover( 'right' );
	s = await now();
	check( 'right', 'hovering the right edge shows Elements, over the page', 'right' === s.panel && 'elements' === s.shows && 'elements' === s.tab && ! s.structure && s.page[ 2 ] === V.width, s );
	await shot( '3-right' );
	await away();
	check( 'right', 'going back to the page closes it', clear( await now() ), await now() );

	await hover( 'bottom' );
	s = await now();
	const sizes = await p.evaluate( () => {
		const r = document.querySelector( '.rf-er-sizebar' ).getBoundingClientRect();

		return { n: document.querySelectorAll( '.rf-er-sizebar__item' ).length, on: document.querySelector( '.rf-er-sizebar__item.is-on' )?.dataset.device, centred: Math.abs( ( r.left + r.right - innerWidth ) / 2 ) <= 8, low: innerHeight - r.bottom < 24 };
	} );
	check( 'bottom', 'hovering the bottom edge shows every screen size, centred, the one in use marked', s.bottom && sizes.n >= 4 && 'desktop' === sizes.on && sizes.centred && sizes.low, { s, sizes } );
	await shot( '4-bottom' );
	await p.click( '.rf-er-sizebar__item[data-device="mobile"]' );
	await sleep( 700 );
	const mobile = await p.evaluate( () => {
		const r = document.querySelector( '#refraction-preview-responsive-wrapper' ).getBoundingClientRect();

		return { mode: refraction.channels.deviceMode.request( 'currentMode' ), off: Math.abs( ( r.left + r.right - innerWidth ) / 2 ) };
	} );
	check( 'bottom', 'choosing Mobile shows the page at that size in the middle of the screen', 'mobile' === mobile.mode && mobile.off <= 12, mobile );
	await shot( '5-mobile' );
	await p.click( '.rf-er-sizebar__item[data-device="desktop"]' );
	await away();
	check( 'bottom', 'going back to the page closes it', clear( await now() ), await now() );

	// ---------- the page's name
	// Everything the top edge says, as it is read.
	const top = () => p.evaluate( () => {
		const bar = document.querySelector( '.rf-er-bar' );
		return bar?.checkVisibility( { visibilityProperty: true } ) ? bar.innerText.replace( /\s+/g, ' ' ).trim() : '';
	} );
	const rename = ( title ) => p.evaluate( ( post_title ) => {
		$e.run( 'document/elements/settings', { container: refraction.documents.getCurrent().container, settings: { post_title }, options: { external: true } } );
	}, title );
	await hover( 'top' );
	check( 'top', 'hovering the top edge shows the type and the page\'s name, nothing else', 'Page Panel sides' === await top(), await top() );
	await shot( '5b-page-name' );
	await rename( 'A page with a very long name that says everything there is to know about the cabins above the loch and the sea beside it' );
	await sleep( 400 );
	const long = await p.evaluate( () => {
		const r = document.querySelector( '.rf-er-bar' ).getBoundingClientRect();
		const name = document.querySelector( '.rf-er-page__name' );
		return { left: r.left, right: r.right, cut: name.scrollWidth > name.clientWidth, whole: document.querySelector( '.rf-er-page' ).title.length };
	} );
	check( 'top', 'a new name shows at once; a long one is cut, and whole in the tooltip', /^Page A page with/.test( await top() ) && long.left > 300 && long.right < 1140 && long.cut && long.whole > 100, long );
	await rename( 'Panel sides' );
	await p.click( '.rf-er-page' );
	await sleep( 700 );
	s = await now();
	check( 'top', 'pressing the name opens Page Settings, where it is changed', 'left' === s.panel && /page.?settings/i.test( s.shows ), s );
	await p.click( '[data-rail="structure"]' );
	await away();

	// ---------- choosing
	await onPage( 'plhead1' );
	s = await now();
	check( 'choose', 'choosing an element leaves the page clear; the right edge shows its settings are ready', clear( s ) && 'plhead1' === s.selected && 'editor' === s.shows && s.ready, s );
	await shot( '6-chosen' );
	await p.keyboard.press( 'Control+z' );
	await p.keyboard.press( 'Control+Shift+z' );
	await sleep( 500 );
	check( 'choose', 'undo and redo leave the page clear', clear( await now() ), await now() );
	await hover( 'top' );
	s = await now();
	check( 'top', 'with an element chosen it still shows only the type and the name', s.top && 'Page Panel sides' === await top(), await top() );
	await shot( '7-top' );
	await away();
	await hover( 'right' );
	s = await now();
	check( 'choose', 'hovering right shows the settings of the chosen element', 'right' === s.panel && 'editor' === s.shows && 'settings' === s.tab, s );
	await shot( '8-settings' );
	await p.click( '.rf-er-tab[data-tab="elements"] .rf-er-tab__name' );
	await sleep( 400 );
	check( 'choose', 'the Elements tab shows the widgets', 'elements' === ( await now() ).shows );
	await p.click( '.rf-er-tab[data-tab="settings"] .rf-er-tab__name' );
	await sleep( 500 );
	s = await now();
	check( 'choose', 'the Settings tab goes back to the element', 'editor' === s.shows && 'plhead1' === s.selected, s );

	// ---------- staying open while in use
	await p.locator( '#refraction-panel textarea[data-setting="title"]' ).fill( 'Cabins above the sea' );
	await p.locator( '#refraction-panel textarea[data-setting="title"]' ).press( 'End' );
	await p.keyboard.type( '!' );
	await p.mouse.move( 700, 620, { steps: 6 } );
	await sleep( 900 );
	check( 'stay', 'a pointer that drifts off while typing does not close it', 'right' === ( await now() ).panel );
	await sleep( 1900 );
	check( 'stay', 'it closes once the typing has stopped', clear( await now() ), await now() );
	check( 'stay', 'what was typed is on the page', await p.frameLocator( '#refraction-preview-iframe' ).locator( '.refraction-element-plhead1' ).innerText().then( ( t ) => t.includes( 'sea!' ) ) );
	const edge = await p.evaluate( () => parseFloat( getComputedStyle( document.body ).getPropertyValue( '--e-editor-panel-width' ) ) );
	await hover( 'right' );
	await p.mouse.move( V.width - edge, 500, { steps: 4 } );
	await p.mouse.down();
	await p.mouse.move( V.width - edge - 80, 500, { steps: 8 } );
	await sleep( 700 );
	const wider = await p.evaluate( () => parseFloat( getComputedStyle( document.body ).getPropertyValue( '--e-editor-panel-width' ) ) );
	s = await now();
	check( 'stay', 'dragging its edge makes it wider, and it stays while the button is held', wider > edge + 50 && 'right' === s.panel, { edge, wider, s } );
	await p.mouse.move( V.width - edge, 500, { steps: 8 } );
	await p.mouse.up();
	await away();

	// ---------- asked for by name
	await p.frameLocator( '#refraction-preview-iframe' ).locator( '.refraction-element-plbutt1' ).click( { button: 'right', position: { x: 12, y: 10 } } );
	await p.locator( '.refraction-context-menu-list__item-edit:visible' ).first().click();
	await sleep( 900 );
	s = await now();
	check( 'ask', '"Edit Button" in the right-click menu opens its settings', 'right' === s.panel && 'editor' === s.shows && 'plbutt1' === s.selected, s );
	await onPage( 'pltext1' );
	check( 'ask', 'pressing the page closes them', clear( await now() ), await now() );

	// ---------- Structure
	await hover( 'left' );
	await p.click( '#refraction-navigator__toggle-all' );
	await sleep( 300 );
	await p.click( '#refraction-navigator .refraction-navigator__element[data-id="plhead1"] > .refraction-navigator__item' );
	await sleep( 800 );
	s = await now();
	check( 'structure', 'choosing in Structure selects the element and Structure stays', s.structure && ! s.panel && 'plhead1' === s.selected && s.ready, s );
	await shot( '9-structure' );
	await p.dblclick( '#refraction-navigator .refraction-navigator__element[data-id="plhead1"] .refraction-navigator__element__title__text' );
	await sleep( 300 );
	check( 'structure', 'double-clicking a name renames it', await p.evaluate( () => !! document.querySelector( '#refraction-navigator [contenteditable="true"]' ) ) );
	await p.keyboard.press( 'Enter' );
	await sleep( 300 );
	const from = await p.locator( '#refraction-navigator .refraction-navigator__element[data-id="plhead1"] > .refraction-navigator__item' ).boundingBox();
	const to = await p.locator( '#refraction-navigator .refraction-navigator__element[data-id="plbutt1"] > .refraction-navigator__item' ).boundingBox();
	await p.mouse.move( from.x + 90, from.y + 12 );
	await p.mouse.down();
	await p.mouse.move( from.x + 92, from.y + 30, { steps: 5 } );
	await p.mouse.move( to.x + 92, to.y + to.height + 4, { steps: 12 } );
	await sleep( 200 );
	await p.mouse.up();
	await sleep( 700 );
	const order = await p.evaluate( () => refraction.documents.getCurrent().container.children[ 0 ].children.map( ( c ) => c.id ).join() );
	check( 'structure', 'dragging a row in Structure moves the element', 'pltext1,plbutt1,plhead1' === order, order );

	// ---------- pages of the left side
	await p.click( '[data-rail="page"]' );
	await sleep( 700 );
	s = await now();
	check( 'left pages', 'Page settings open at the left, in the place of Structure, with the buttons still there', 'left' === s.panel && 'page-settings' === s.shows && s.left && ! s.structure, s );
	await shot( '10-page-settings' );
	await p.click( '[data-rail="structure"]' );
	await sleep( 500 );
	s = await now();
	check( 'left pages', 'the Structure button brings Structure back', s.structure && ! s.panel, s );
	await p.click( '[data-rail="history"]' );
	await sleep( 500 );
	check( 'left pages', 'History opens there too', 'left' === ( await now() ).panel );
	await away();
	check( 'left pages', 'going back to the page closes it', clear( await now() ), await now() );
	await onPage( 'plbutt1' );
	await hover( 'left' );
	check( 'left pages', 'after choosing an element the left edge shows Structure again', ( await now() ).structure );
	await p.click( '[data-rail="history"]' );
	await sleep( 400 );
	await away();
	await hover( 'right' );
	s = await now();
	check( 'left pages', 'hovering right after History shows the chosen element again', 'right' === s.panel && 'editor' === s.shows && 'plbutt1' === s.selected, s );
	await away();
	await hover( 'left' );
	await p.click( '[data-rail="site"]' );
	await p.waitForFunction( () => 'kit' === refraction.documents.getCurrent()?.config.type && $e.routes.isPartOf( 'panel/global' ), null, { timeout: 30000 } );
	await sleep( 2500 );
	await p.mouse.move( 150, 400 );
	await sleep( 500 );
	s = await now();
	check( 'site', 'Site Settings open at the left; the right edge is off', 'left' === s.panel && s.left && await p.evaluate( () => ! document.querySelector( '.rf-er-edge[data-side="right"]' ).checkVisibility() ), s );
	check( 'site', 'the top edge still names the page, not the site\'s kit', 'PagePanel sides' === await p.evaluate( () => document.querySelector( '.rf-er-page' ).textContent ) );
	await shot( '11-site-settings' );
	await p.click( '[data-rail="structure"]' );
	await p.waitForFunction( () => 'kit' !== refraction.documents.getCurrent()?.config.type && refraction.navigator.isOpen(), null, { timeout: 30000 } );
	await sleep( 1200 );
	s = await now();
	check( 'site', 'the Structure button leaves Site Settings and shows Structure', s.structure && ! s.panel, s );
	await away();

	// ---------- keyboard
	s = await now();
	check( 'site', 'nothing opens by itself afterwards', clear( s ) && 'elements' === s.shows, s );
	await p.focus( '.rf-er-edge[data-side="left"]' );
	await p.keyboard.press( 'Enter' );
	await sleep( 500 );
	s = await now();
	check( 'keyboard', 'Enter on an edge opens its side and moves into it', s.structure && await p.evaluate( () => !! document.activeElement.closest( '.rf-er-rail, #refraction-navigator' ) ), s );
	await p.keyboard.press( 'Escape' );
	await sleep( 500 );
	s = await now();
	check( 'keyboard', 'Esc closes it and goes back to the edge', clear( s ) && await p.evaluate( () => 'left' === document.activeElement.dataset.side ), s );
	await p.keyboard.press( 'Control+i' );
	await sleep( 600 );
	check( 'keyboard', 'Ctrl I opens Structure', ( await now() ).structure );
	await p.keyboard.press( 'Control+i' );
	await sleep( 600 );
	check( 'keyboard', 'Ctrl I again closes it', clear( await now() ), await now() );

	// ---------- a widget dragged out of Elements
	await p.evaluate( () => $e.run( 'document/elements/deselect-all' ) );
	await hover( 'right' );
	await p.click( '.rf-er-tab[data-tab="elements"] .rf-er-tab__name' );
	await sleep( 400 );
	const widget = await p.locator( '#refraction-panel .refraction-element-wrapper:has(.refraction-element .title:text-is("Divider"))' ).first().boundingBox();
	const target = await p.frameLocator( '#refraction-preview-iframe' ).locator( '.refraction-element-pltext1' ).boundingBox();
	await p.mouse.move( widget.x + 30, widget.y + 20 );
	await p.mouse.down();
	await p.mouse.move( widget.x - 40, widget.y + 30, { steps: 4 } );
	await p.mouse.move( target.x + 500, target.y + 6, { steps: 10 } );
	await sleep( 500 );
	s = await now();
	check( 'drag', 'the panel slides away while a widget is dragged onto the page', ! s.panel, s );
	await p.mouse.move( target.x + 504, target.y + 4, { steps: 3 } );
	await p.mouse.up();
	await sleep( 1200 );
	const added = await p.evaluate( () => refraction.documents.getCurrent().container.children[ 0 ].children.map( ( c ) => c.model.get( 'widgetType' ) ).join() );
	check( 'drag', 'and it is dropped where it was let go', added.includes( 'divider' ), added );
	check( 'drag', 'the page stays clear after the drop', clear( await now() ), await now() );

	// ---------- lock and pins
	await hover( 'right' );
	await p.click( '.rf-er-tab[data-tab="elements"] .rf-er-tab__name' );
	await p.click( '.rf-er-tab__lock' );
	await away();
	await onPage( 'plhead1' );
	await hover( 'right' );
	s = await now();
	check( 'lock', 'locked: Elements stays when an element is chosen', 'elements' === s.shows && 'plhead1' === s.selected, s );
	await p.click( '.rf-er-tab__lock' );
	await p.click( '.rf-er-tab[data-tab="settings"] .rf-er-tab__name' );
	await p.click( '.rf-er-pin[data-side="right"]' );
	await away();
	s = await now();
	const width = await p.evaluate( () => document.querySelector( '#refraction-panel' ).getBoundingClientRect().left );
	check( 'pin', 'pinned: the right side stays and the page makes room', 'right' === s.panel && Math.abs( s.page[ 2 ] - width ) <= 1, { s, width } );
	await hover( 'left' );
	await p.click( '.rf-er-pin[data-side="left"]' );
	await away();
	s = await now();
	check( 'pin', 'both can be pinned', s.structure && 'right' === s.panel && s.page[ 0 ] > 200, s );
	await shot( '12-pinned' );
	await open();
	s = await now();
	check( 'pin', 'the pins are remembered after a reload', s.structure && 'right' === s.panel && s.page[ 0 ] > 200, s );
	await p.click( '[data-rail="page"]' );
	await sleep( 600 );
	s = await now();
	check( 'pin', 'pinned: Page settings take the left, the right gives its room to the page', 'left' === s.panel && s.page[ 2 ] === V.width, s );
	await p.click( '[data-rail="page"]' );
	await sleep( 600 );
	s = await now();
	check( 'pin', 'pressing it again brings Structure and the right side back', s.structure && 'right' === s.panel, s );
	await p.click( '.rf-er-pin[data-side="left"]' );
	await p.click( '.rf-er-pin[data-side="right"]' );
	await away();
	check( 'pin', 'unpinned: the page is clear again', clear( await now() ), await now() );

	// ---------- Ctrl P, first visit, a small screen
	await p.keyboard.press( 'Control+p' );
	await sleep( 600 );
	check( 'preview', 'preview mode shows the page alone, without the edges', await p.evaluate( () => ! [ ...document.querySelectorAll( '.rf-er-edge, .rf-er-rail, .rf-er-tabs' ) ].some( ( n ) => n.checkVisibility( { visibilityProperty: true } ) ) ) );
	await p.keyboard.press( 'Control+p' );
	await sleep( 600 );
	await hover( 'left' );
	check( 'preview', 'and back: the edges work', ( await now() ).structure );
	await away();
	await p.evaluate( () => localStorage.removeItem( 'refraction-sides-seen' ) );
	await p.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction`, { timeout: 90000 } );
	await p.waitForSelector( 'body.rf-er-open-left.rf-er-open-right', { timeout: 60000, state: 'attached' } );
	check( 'first time', 'both panels show for a moment', true );
	await p.waitForFunction( () => ! document.body.matches( '.rf-er-open-left, .rf-er-open-right' ), null, { timeout: 8000 } ).then( () => check( 'first time', 'then slide behind their edges', true ), () => check( 'first time', 'then slide behind their edges', false ) );

	await p.setViewportSize( { width: 1024, height: 768 } );
	await sleep( 500 );
	await p.click( '.rf-er-edge[data-side="right"]' );
	await sleep( 500 );
	s = await now();
	check( 'tablet', 'pressing an edge opens it on a touch screen', 'right' === s.panel, s );
	await p.frameLocator( '#refraction-preview-iframe' ).locator( '.refraction-element-plhead1' ).click( { position: { x: 200, y: 10 } } );
	await sleep( 900 );
	check( 'tablet', 'pressing the page closes it', clear( await now() ), await now() );
	check( 'all', 'no script errors', ! errors.length, errors );
} finally {
	await browser.close();
	wp( 'post', 'delete', id, '--force' );
}

console.log( failures ? `\n${ failures } failed` : '\nall passed' );
process.exit( failures ? 1 : 0 );

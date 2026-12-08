#!/usr/bin/env node
/**
 * Dynamic Container (0.120.0, SQLite test site, Chromium). On the site:
 * - desktop: a grid of 3 columns (the 4th item starts a second row); tablet: 2 columns;
 * - phone: one row scrolling sideways, no scrollbar shown, each item 1/1.15 of the row so the next one peeks in, and a
 *   swipe stops at an item (scroll snap);
 * - settings: 4 columns on desktop; the scrolling row on desktop with 2.5 items in view; gaps.
 * In Edit Mode: a new Dynamic Container starts with three containers (Item #1 to #3) in a row of three; a changed
 * Columns setting shows at once; Add Item gives a fourth container like the others; the phone preview scrolls sideways.
 * 0.121.0: the Entrance (items in sync, then the widgets inside), Padding on phones, a Container's Link (default tag)
 * and Hover Animation.
 * 0.173.0: the scrolling row is dragged with the mouse on a computer (both ways, settling on an item, a drag does not
 * follow a link; off with Drag with the mouse off); Row width "Out to the screen's edges" starts the row where the box
 * starts and scrolls it out to the window's edges (site and Edit Mode, desktop and phone, no page overflow); in Edit
 * Mode an item can be copied (menu and Ctrl+C), pasted on an item as a new item after it, and its style pasted.
 *
 * Usage: node scripts/check-dynamic-container.mjs [--site /tmp/rf-dc-site] [--port 8964] [--shots /tmp/dc-shots]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-dc-site' );
const PORT = arg( 'port', '8964' );
const SHOTS = arg( 'shots', '/tmp/dc-shots' );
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
const wp = ( args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8' } );

let uid = 0;
const id = () => 'dc' + ( ++uid ).toString( 16 ).padStart( 5, '0' );
const item = ( n ) => ( { id: id(), elType: 'container', isInner: true, settings: { _title: `Item #${ n }`, content_width: 'full', min_height: { unit: 'px', size: 200 }, border_border: 'solid', border_width: { unit: 'px', top: '1', right: '1', bottom: '1', left: '1', isLinked: true }, border_color: '#D5D8DC' }, elements: [ { id: id(), elType: 'widget', widgetType: 'heading', settings: { title: `Card ${ n }`, header_size: 'h3' }, elements: [] } ] } );
const grid = ( settings, n = 5 ) => [ { id: id(), elType: 'container', settings: { content_width: 'boxed' }, elements: [ {
	id: id(), elType: 'widget', widgetType: 'refraction-dynamic-container',
	settings: { items: Array.from( { length: n }, ( _, i ) => ( { _id: id(), item_title: `Item #${ i + 1 }` } ) ), ...settings },
	elements: Array.from( { length: n }, ( _, i ) => item( i + 1 ) ),
} ] } ];

function page( title, elements ) {
	const pid = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] ).trim();
	wp( [ 'post', 'meta', 'update', pid, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', pid, '--page_template=refraction_canvas' ] );
	return { id: pid, url: wp( [ 'post', 'list', '--post_type=page', `--post__in=${ pid }`, '--field=url' ] ).trim() };
}

/** Where the items are: rows (distinct tops), items per first row, the list's scroll state. */
const layout = ( p ) => p.evaluate( () => {
	const list = document.querySelector( '.rf-dc' );
	const items = [ ...list.children ].filter( ( el ) => el.classList.contains( 'e-con' ) );
	const rects = items.map( ( el ) => el.getBoundingClientRect() );
	const tops = [ ...new Set( rects.map( ( r ) => Math.round( r.top ) ) ) ];
	const cs = getComputedStyle( list );
	return {
		items: items.length,
		rows: tops.length,
		perRow: rects.filter( ( r ) => Math.round( r.top ) === tops[ 0 ] ).length,
		width: Math.round( list.clientWidth ),
		itemWidth: Math.round( rects[ 0 ].width ),
		secondLeft: Math.round( rects[ 1 ].left - list.getBoundingClientRect().left ),
		scrolls: list.scrollWidth > list.clientWidth + 2,
		overflowX: cs.overflowX,
		scrollbar: list.offsetHeight - list.clientHeight - parseFloat( cs.borderTopWidth ) - parseFloat( cs.borderBottomWidth ),
		snap: cs.scrollSnapType,
		gap: cs.columnGap,
	};
} );

async function main() {
	if ( ! existsSync( join( WPDIR, 'wp-config.php' ) ) ) {
		throw new Error( `no WordPress at ${ WPDIR }; run scripts/setup-menu-test-site.sh` );
	}
	mkdirSync( SHOTS, { recursive: true } );

	const base = page( 'Dynamic container', grid( {} ) );
	const four = page( 'Dynamic container four', grid( { columns: 4 }, 8 ) );
	// 0.121.0: the Entrance, Padding, and a container's Link and Hover Animation.
	const animated = grid( { entrance: 'fade-up', entrance_parts: 'cascade', entrance_item_gap: 150, entrance_inner_gap: 100, entrance_duration: 500, list_padding_mobile: { unit: 'px', top: '0', right: '12', bottom: '0', left: '12', isLinked: false } }, 4 );
	animated[ 0 ].elements[ 0 ].elements[ 0 ].elements.push( { id: id(), elType: 'widget', widgetType: 'text-editor', settings: { editor: '<p>Second widget</p>' }, elements: [] } );
	Object.assign( animated[ 0 ].elements[ 0 ].elements[ 1 ].settings, { link: { url: 'https://example.com/fleet', is_external: '', nofollow: '' }, hover_animation: 'grow' } );
	const anim = page( 'Dynamic container entrance', animated );
	// 0.128.0: a linked card that holds its own link (a button) must stay whole: links can not sit inside links.
	const cards = grid( {}, 3 );
	cards[ 0 ].elements[ 0 ].elements.forEach( ( item, i ) => {
		item.settings.link = { url: `https://example.com/card-${ i + 1 }`, is_external: '', nofollow: '' };
		item.elements.push(
			{ id: id(), elType: 'widget', widgetType: 'text-editor', settings: { editor: `<p>Card text ${ i + 1 }</p>` }, elements: [] },
			{ id: id(), elType: 'widget', widgetType: 'button', settings: { text: 'Read more', link: { url: `https://example.com/more-${ i + 1 }` } }, elements: [] }
		);
	} );
	const linkedCards = page( 'Linked cards', cards );
	const plainLink = page( 'Container link', [ { id: id(), elType: 'container', settings: { link: { url: 'https://example.com/plain' } }, elements: [ { id: id(), elType: 'widget', widgetType: 'heading', settings: { title: 'Linked box' }, elements: [] } ] } ] );
	const row = page( 'Dynamic container row', grid( { layout: 'scroll', show: 2.5, column_gap: { unit: 'px', size: 24 } }, 6 ) );
	// 0.173.0: out to the screen's edges, linked cards (a drag must not open them); and one with dragging off.
	const edgesData = grid( { layout: 'scroll', show: 3.2, bleed: 'edges', bleed_mobile: 'edges' }, 7 );
	edgesData[ 0 ].elements[ 0 ].elements.forEach( ( it, i ) => {
		it.settings.link = { url: `https://example.com/edge-${ i + 1 }`, is_external: '', nofollow: '' };
	} );
	const edges = page( 'Dynamic container edges', edgesData );
	const noDrag = page( 'Dynamic container no drag', grid( { layout: 'scroll', show: 2.5, drag: '' }, 6 ) );

	const browser = await chromium.launch( existsSync( '/opt/pw-browsers/chromium' ) ? { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } : {} );
	const errors = [];

	try {
		const at = async ( url, width ) => {
			const ctx = await browser.newContext( { viewport: { width, height: 900 } } );
			const pg = await ctx.newPage();
			pg.on( 'pageerror', ( e ) => errors.push( e.message ) );
			await pg.goto( url, { waitUntil: 'load' } );
			await pg.waitForTimeout( 300 );
			return { pg, ctx };
		};

		// ------------------------------------------------------------ desktop, tablet, phone
		let { pg, ctx } = await at( base.url, 1280 );
		let l = await layout( pg );
		check( 'desktop', 'a grid of 3 columns: 5 items in 2 rows, 3 in the first, 16px apart', 5 === l.items && 2 === l.rows && 3 === l.perRow && '16px' === l.gap && ! l.scrolls, JSON.stringify( l ) );
		await pg.locator( '.rf-dc' ).screenshot( { path: join( SHOTS, 'desktop.png' ) } );
		await ctx.close();

		( { pg, ctx } = await at( base.url, 900 ) );
		l = await layout( pg );
		check( 'tablet', '2 columns on a tablet', 2 === l.perRow && 3 === l.rows && ! l.scrolls, JSON.stringify( l ) );
		await ctx.close();

		( { pg, ctx } = await at( base.url, 390 ) );
		l = await layout( pg );
		const expected = Math.round( ( l.width - ( 0.15 * 16 ) ) / 1.15 );
		check( 'phone', 'one row scrolling sideways, no scrollbar shown, stopping at each item', 1 === l.rows && l.scrolls && 'auto' === l.overflowX && 0 === l.scrollbar && /x mandatory/.test( l.snap ), JSON.stringify( l ) );
		check( 'phone', 'each item 1/1.15 of the row, so the next one peeks in', Math.abs( l.itemWidth - expected ) <= 2 && l.secondLeft < l.width, JSON.stringify( { l, expected } ) );
		await pg.screenshot( { path: join( SHOTS, 'phone.png' ) } );
		await pg.evaluate( () => document.querySelector( '.rf-dc' ).scrollBy( { left: 140, behavior: 'instant' } ) );
		await pg.waitForTimeout( 600 );
		const snapped = await pg.evaluate( () => {
			const list = document.querySelector( '.rf-dc' );
			const second = list.children[ 1 ].getBoundingClientRect().left - list.getBoundingClientRect().left;
			return { scrollLeft: Math.round( list.scrollLeft ), second: Math.round( second ) };
		} );
		check( 'phone', 'scrolled part way, the row settles with an item lined up at the start', 0 === snapped.second || 0 === snapped.scrollLeft, JSON.stringify( snapped ) );
		await ctx.close();

		// ------------------------------------------------------------ settings
		( { pg, ctx } = await at( four.url, 1280 ) );
		l = await layout( pg );
		check( 'settings', 'Columns 4: 8 items in 2 rows of 4', 4 === l.perRow && 2 === l.rows, JSON.stringify( l ) );
		await ctx.close();

		( { pg, ctx } = await at( row.url, 1280 ) );
		l = await layout( pg );
		check( 'settings', 'the scrolling row on desktop with 2.5 items in view and 24px gaps', 1 === l.rows && l.scrolls && '24px' === l.gap && Math.abs( l.itemWidth - Math.round( ( l.width - ( 1.5 * 24 ) ) / 2.5 ) ) <= 2, JSON.stringify( l ) );
		await pg.locator( '.rf-dc' ).screenshot( { path: join( SHOTS, 'desktop-row.png' ) } );
		await ctx.close();

		// ------------------------------------------------------------ 0.173.0: out to the screen's edges, dragging
		const edgeState = ( pg ) => pg.evaluate( () => {
			const list = document.querySelector( '.rf-dc' );
			const host = list.closest( '.refraction-widget-dynamic-container' ).getBoundingClientRect();
			const lr = list.getBoundingClientRect();
			const items = [ ...list.children ].map( ( el ) => el.getBoundingClientRect() );
			const pad = parseFloat( getComputedStyle( list ).scrollPaddingLeft );
			return {
				hostLeft: Math.round( host.left ), hostRight: Math.round( host.right ), listLeft: Math.round( lr.left ), listRight: Math.round( lr.right ),
				firstLeft: Math.round( items[ 0 ].left ), lastRight: Math.round( items[ items.length - 1 ].right ), width: document.documentElement.clientWidth,
				pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, scrollLeft: Math.round( list.scrollLeft ),
				lined: items.some( ( r ) => Math.abs( r.left - ( lr.left + pad ) ) <= 2 ) || 0 === Math.round( list.scrollLeft ) || Math.abs( list.scrollLeft - ( list.scrollWidth - list.clientWidth ) ) <= 2,
				grab: list.classList.contains( 'is-draggable' ) && 'grab' === getComputedStyle( list ).cursor,
			};
		} );
		( { pg, ctx } = await at( edges.url, 1280 ) );
		let e = await edgeState( pg );
		check( 'edges', 'in a boxed page the row runs to the window\'s edges, the first item starting where the box starts, no page overflow', e.hostLeft > 40 && 0 === e.listLeft && e.width === e.listRight && Math.abs( e.firstLeft - e.hostLeft ) <= 1 && e.lastRight > e.width && e.pageOverflow <= 0, JSON.stringify( e ) );
		await pg.screenshot( { path: join( SHOTS, 'edges-start.png' ) } );
		check( 'drag', 'on a computer the row shows a grab hand', e.grab, JSON.stringify( e ) );
		const drag = async ( dx ) => {
			const box = await pg.locator( '.rf-dc' ).boundingBox();
			const y = box.y + ( box.height / 2 );
			const x = box.x + ( box.width / 2 );
			await pg.mouse.move( x, y );
			await pg.mouse.down();
			await pg.mouse.move( x + dx, y, { steps: 12 } );
			await pg.mouse.up();
			await pg.waitForTimeout( 1000 );
		};
		const before = pg.url();
		await drag( -420 );
		e = await edgeState( pg );
		check( 'drag', 'dragging left with the mouse scrolls the row on and it settles with an item lined up; the card under it is not opened', e.scrollLeft > 250 && e.lined && pg.url() === before, JSON.stringify( { e, url: pg.url() } ) );
		check( 'edges', 'scrolled, the items reach the window\'s left edge (past the box)', e.firstLeft < e.hostLeft - 40, JSON.stringify( e ) );
		await pg.screenshot( { path: join( SHOTS, 'edges-dragged.png' ) } );
		const mid2 = e.scrollLeft;
		await drag( 260 );
		e = await edgeState( pg );
		check( 'drag', 'dragging right scrolls it back', e.scrollLeft < mid2 && e.lined, JSON.stringify( { e, mid2 } ) );
		await pg.mouse.click( 400, ( await pg.locator( '.rf-dc' ).boundingBox() ).y + 60 );
		await pg.waitForTimeout( 800 );
		check( 'drag', 'a plain click on a card still opens its link', /example\.com\/edge-/.test( pg.url() ), pg.url() );
		await ctx.close();

		( { pg, ctx } = await at( edges.url, 390 ) );
		e = await edgeState( pg );
		check( 'edges', 'phone: the row spans the screen, no page overflow', 0 === e.listLeft && e.width === e.listRight && e.pageOverflow <= 0, JSON.stringify( e ) );
		await pg.screenshot( { path: join( SHOTS, 'edges-phone.png' ) } );
		await ctx.close();

		( { pg, ctx } = await at( noDrag.url, 1280 ) );
		e = await edgeState( pg );
		{
			const box = await pg.locator( '.rf-dc' ).boundingBox();
			await pg.mouse.move( box.x + 600, box.y + 100 );
			await pg.mouse.down();
			await pg.mouse.move( box.x + 200, box.y + 100, { steps: 10 } );
			await pg.mouse.up();
			await pg.waitForTimeout( 600 );
		}
		const still = await edgeState( pg );
		check( 'drag', 'with Drag with the mouse off: no grab hand and a drag does not scroll', ! e.grab && 0 === still.scrollLeft && e.hostLeft === e.listLeft, JSON.stringify( still ) );
		await ctx.close();

		// ------------------------------------------------------------ the Entrance
		// Settings > Performance > Animations On The First Screen (on by default, 0.146.0): a list on screen when the page
		// opens shows at once.
		( { pg, ctx } = await at( anim.url, 1280 ) );
		const first = await pg.evaluate( () => {
			const list = document.querySelector( '.rf-dc' );
			return { armed: list.classList.contains( 'is-armed' ), parts: list.querySelectorAll( '.rf-dc-a' ).length, opacity: [ ...list.children ].map( ( el ) => getComputedStyle( el ).opacity ).join() };
		} );
		check( 'entrance', 'on the first screen (the default) the list shows at once, without its entrance', ! first.armed && 0 === first.parts && '1,1,1,1' === first.opacity, JSON.stringify( first ) );
		await ctx.close();
		wp( [ 'option', 'update', 'refraction_first_screen_animations', '0' ] );
		( { pg, ctx } = await at( anim.url, 1280 ) );
		const during = await pg.evaluate( () => {
			const list = document.querySelector( '.rf-dc' );
			const items = [ ...list.children ];
			const d = ( el ) => el.style.getPropertyValue( '--rf-dc-d' );
			const widgets = [ ...items[ 0 ].querySelectorAll( '.refraction-widget' ) ];
			return { armed: list.classList.contains( 'is-armed' ), delays: items.map( d ), inner: widgets.map( d ), parts: list.querySelectorAll( '.rf-dc-a' ).length };
		} );
		check( 'entrance', 'fade in up, item by item (0, 150, 300, 450 ms), each item\'s widgets after it (100, 200 ms)', during.armed && '0ms,150ms,300ms,450ms' === during.delays.join() && '100ms,200ms' === during.inner.join() && during.parts >= 6, JSON.stringify( during ) );
		const mid = await pg.evaluate( () => [ ...document.querySelector( '.rf-dc' ).children ].map( ( el ) => Math.round( Number( getComputedStyle( el ).opacity ) * 100 ) / 100 ) );
		check( 'entrance', 'part way through, the items are coming in one after another (the first furthest, the last not yet all there)', mid[ 0 ] >= mid[ 1 ] && mid[ 1 ] >= mid[ 2 ] && mid[ 2 ] >= mid[ 3 ] && mid[ 3 ] < 1 && mid[ 0 ] > mid[ 3 ], JSON.stringify( mid ) );
		await pg.waitForTimeout( 1600 );
		const after = await pg.evaluate( () => {
			const list = document.querySelector( '.rf-dc' );
			return { left: list.querySelectorAll( '.rf-dc-a' ).length, armed: list.classList.contains( 'is-armed' ), opacity: [ ...list.children ].map( ( el ) => getComputedStyle( el ).opacity ).join(), transform: getComputedStyle( list.children[ 1 ] ).transform };
		} );
		check( 'entrance', 'then everything is in place and the entrance classes are gone (hover animations work as before)', 0 === after.left && ! after.armed && '1,1,1,1' === after.opacity && 'none' === after.transform, JSON.stringify( after ) );
		wp( [ 'option', 'delete', 'refraction_first_screen_animations' ] );
		const linked = await pg.evaluate( () => {
			const el = document.querySelector( '.rf-dc' ).children[ 1 ];
			const cover = el.querySelector( ':scope > .refraction-container-link' );
			return { tag: el.tagName, href: cover && cover.getAttribute( 'href' ), grow: el.classList.contains( 'refraction-animation-grow' ), css: !! document.querySelector( 'link[id^="e-animation-grow"]' ) };
		} );
		check( 'container', 'an item with a Link (default tag) keeps its box and carries the link over it; its Hover Animation (grow) applies with its CSS', 'DIV' === linked.tag && 'https://example.com/fleet' === linked.href && linked.grow && linked.css, JSON.stringify( linked ) );
		await pg.hover( '.rf-dc > :nth-child(2)' );
		await pg.waitForTimeout( 500 );
		const grown = await pg.evaluate( () => getComputedStyle( document.querySelector( '.rf-dc' ).children[ 1 ] ).transform );
		check( 'container', 'hovering it grows it', /^matrix\(1\.[01]/.test( grown ), grown );
		await ctx.close();

		( { pg, ctx } = await at( linkedCards.url, 1280 ) );
		const whole = await pg.evaluate( () => {
			const list = document.querySelector( '.rf-dc' );
			return {
				items: list.children.length,
				inside: [ ...list.children ].map( ( item ) => !! item.querySelector( '.refraction-widget-button' ) && /Card text/.test( item.textContent ) ),
				nested: document.querySelectorAll( 'a a' ).length,
			};
		} );
		check( 'link', 'linked cards that hold a Read more button stay whole: 3 items, each with its text and button, no link inside a link', whole.items === 3 && whole.inside.every( Boolean ) && whole.nested === 0, JSON.stringify( whole ) );
		const hit = await pg.evaluate( () => {
			const item = document.querySelector( '.rf-dc' ).children[ 1 ];
			const r = item.getBoundingClientRect();
			const card = document.elementFromPoint( r.left + r.width / 2, r.top + 8 );
			const button = item.querySelector( '.refraction-widget-button a' ).getBoundingClientRect();
			const onButton = document.elementFromPoint( button.left + button.width / 2, button.top + button.height / 2 );
			return { card: card && card.closest( 'a' ) && card.closest( 'a' ).getAttribute( 'href' ), button: onButton && onButton.closest( 'a' ) && onButton.closest( 'a' ).getAttribute( 'href' ) };
		} );
		check( 'link', 'clicking the card opens its link; its own button still opens the button\'s link', hit.card === 'https://example.com/card-2' && hit.button === 'https://example.com/more-2', JSON.stringify( hit ) );
		await pg.screenshot( { path: join( SHOTS, 'linked-cards.png' ) } );
		await ctx.close();

		( { pg, ctx } = await at( plainLink.url, 1280 ) );
		const plain = await pg.evaluate( () => {
			const el = [ ...document.querySelectorAll( '.e-con' ) ].find( ( c ) => /Linked box/.test( c.textContent ) );
			const cover = el && el.querySelector( ':scope > .refraction-container-link' );
			return el ? el.tagName + ' ' + ( cover && cover.getAttribute( 'href' ) ) + ' ' + ( cover && cover.getAttribute( 'aria-label' ) ) : '';
		} );
		check( 'container', 'any Container with a Link and the default tag opens the link from anywhere on it (a link over the box, named for screen readers)', 'DIV https://example.com/plain Open' === plain, plain );
		await ctx.close();

		( { pg, ctx } = await at( anim.url, 390 ) );
		const pad = await pg.evaluate( () => {
			const cs = getComputedStyle( document.querySelector( '.rf-dc' ) );
			return cs.paddingLeft + ' ' + cs.paddingRight + ' ' + cs.paddingTop;
		} );
		check( 'padding', 'Padding on phones (12px left and right, 0 top) applies to the row', '12px 12px 0px' === pad, pad );
		await ctx.close();

		// ------------------------------------------------------------ Edit Mode
		const blank = page( 'Dynamic container editor', [ { id: id(), elType: 'container', settings: {}, elements: [] } ] );
		const ectx = await browser.newContext( { viewport: { width: 1500, height: 1000 } } );
		const p = await ectx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await p.goto( `${ BASE }/wp-login.php` );
		await p.fill( '#user_login', 'admin' );
		await p.fill( '#user_pass', 'admin' );
		await Promise.all( [ p.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), p.click( '#wp-submit' ) ] );
		await p.goto( `${ BASE }/wp-admin/post.php?post=${ blank.id }&action=refraction`, { timeout: 120000 } );
		await p.waitForFunction( () => window.refraction && window.$e && refraction.documents?.getCurrent() && document.querySelector( '.refraction-panel-category' ), null, { timeout: 120000 } );
		await p.waitForTimeout( 2500 );
		const frame = p.frame( { name: 'refraction-preview-iframe' } ) || p.frames().find( ( f ) => f.url().includes( 'refraction-preview' ) );

		const made = await p.evaluate( async () => {
			const box = refraction.getPreviewContainer().children[ 0 ];
			const el = $e.run( 'document/elements/create', { container: box, model: { elType: 'widget', widgetType: 'refraction-dynamic-container' } } );
			await new Promise( ( r ) => setTimeout( r, 1500 ) );
			window.__dc = el.id;
			return { count: el.children.length, titles: el.children.map( ( c ) => c.model.get( 'settings' ).get( '_title' ) ).join( '/' ), types: el.children.map( ( c ) => c.model.get( 'elType' ) ).join( '/' ) };
		} );
		check( 'editor', 'a new Dynamic Container starts with three containers (Item #1 to #3)', 3 === made.count && 'container/container/container' === made.types && /Item #1/.test( made.titles ), JSON.stringify( made ) );
		const edLayout = () => frame.evaluate( () => {
			const list = document.querySelector( '.rf-dc' );
			const items = [ ...list.children ].filter( ( el ) => el.classList.contains( 'e-con' ) );
			const tops = [ ...new Set( items.map( ( el ) => Math.round( el.getBoundingClientRect().top ) ) ) ];
			return { items: items.length, rows: tops.length, scrolls: list.scrollWidth > list.clientWidth + 2, outline: getComputedStyle( items[ items.length - 1 ] ).borderTopStyle };
		} );
		let ed = await edLayout();
		check( 'editor', 'and the preview shows them in a row of three, outlined', 3 === ed.items && 1 === ed.rows && 'solid' === ed.outline, JSON.stringify( ed ) );
		await frame.locator( '.rf-dc' ).screenshot( { path: join( SHOTS, 'editor.png' ) } );

		await p.evaluate( () => {
			const find = ( c ) => c.children.flatMap( ( x ) => [ x, ...find( x ) ] );
			const el = find( refraction.getPreviewContainer() ).find( ( c ) => c.id === window.__dc );
			$e.run( 'document/elements/settings', { container: el, settings: { columns: 2 } } );
		} );
		await p.waitForTimeout( 800 );
		ed = await edLayout();
		check( 'editor', 'Columns 2 in the panel shows at once: 2 rows', 2 === ed.rows, JSON.stringify( ed ) );

		const added = await p.evaluate( async () => {
			const find = ( c ) => c.children.flatMap( ( x ) => [ x, ...find( x ) ] );
			const el = find( refraction.getPreviewContainer() ).find( ( c ) => c.id === window.__dc );
			$e.run( 'document/repeater/insert', { container: el, name: 'items', model: { item_title: 'Item #4' } } );
			await new Promise( ( r ) => setTimeout( r, 1500 ) );
			const last = el.children[ el.children.length - 1 ];
			return { count: el.children.length, border: last.model.get( 'settings' ).get( 'border_border' ), minHeight: ( last.model.get( 'settings' ).get( 'min_height' ) || {} ).size };
		} );
		ed = await edLayout();
		check( 'editor', 'Add Item gives a fourth container like the others (outline, height) and the preview shows it', 4 === added.count && 'solid' === added.border && 240 === added.minHeight && 4 === ed.items, JSON.stringify( { added, ed } ) );

		// As a person would: the widget's panel open on Entrance, a choice in its Animation list.
		await p.evaluate( async () => {
			const find = ( c ) => c.children.flatMap( ( x ) => [ x, ...find( x ) ] );
			const el = find( refraction.getPreviewContainer() ).find( ( c ) => c.id === window.__dc );
			$e.run( 'panel/editor/open', { model: el.model, view: el.view } );
			await new Promise( ( r ) => setTimeout( r, 600 ) );
			const page = refraction.getPanelView().getCurrentPageView();
			// In the element's one Reveal animation section, on the Style tab (0.152.0).
			page.activateTab( 'style' );
			page.activateSection( 'section_effects' );
			page._renderChildren();
			await new Promise( ( r ) => setTimeout( r, 400 ) );
		} );
		await frame.evaluate( () => {
			window.__dcSeen = 0;
			const list = document.querySelector( '.rf-dc' );
			new MutationObserver( () => {
				window.__dcSeen = Math.max( window.__dcSeen, list.querySelectorAll( '.rf-dc-a' ).length );
			} ).observe( list, { attributes: true, subtree: true, attributeFilter: [ 'class' ] } );
		} );
		await p.selectOption( '.refraction-control-entrance select', 'zoom-in' );
		await p.waitForTimeout( 2000 );
		const replay = await frame.evaluate( () => ( { first: window.__dcSeen, after: document.querySelectorAll( '.rf-dc .rf-dc-a' ).length } ) );
		check( 'editor', 'choosing an Entrance in the panel plays it in the preview', replay.first >= 3 && 0 === replay.after, JSON.stringify( replay ) );

		// 0.173.0: an item copied (its own Copy in the menu, Ctrl+C) and pasted on an item: a new item after it; Paste style.
		const clip = await p.evaluate( async () => {
			const find = ( c ) => c.children.flatMap( ( x ) => [ x, ...find( x ) ] );
			const el = find( refraction.getPreviewContainer() ).find( ( c ) => c.id === window.__dc );
			const first = el.children[ 0 ];
			$e.run( 'document/elements/settings', { container: first, settings: { background_background: 'classic', background_color: '#E6F7E9', border_color: '#2E7D32' } } );
			$e.run( 'document/elements/create', { container: first, model: { elType: 'widget', widgetType: 'heading', settings: { title: 'Copied card' } } } );
			await new Promise( ( r ) => setTimeout( r, 600 ) );
			const groups = first.view.getContextMenuGroups();
			const copy = groups.flatMap( ( g ) => g.actions || [] ).find( ( a ) => 'copy' === a.name );
			$e.run( 'document/elements/select', { container: first } );
			const enabled = copy.isEnabled();
			copy.callback();
			const stored = refractionCommon.storage.get( 'clipboard' );
			const target = el.children[ 1 ];
			$e.run( 'document/elements/select', { container: target } );
			$e.run( 'document/ui/paste', { container: target } );
			await new Promise( ( r ) => setTimeout( r, 1200 ) );
			const pasted = el.children[ 2 ];
			// Ctrl+C on an item copies the item itself.
			$e.run( 'document/elements/select', { container: el.children[ 3 ] } );
			$e.run( 'document/ui/copy' );
			const viaKeys = refractionCommon.storage.get( 'clipboard' );
			// Paste style: the first item's look onto the last one.
			$e.run( 'document/elements/copy', { containers: [ el.children[ 0 ] ] } );
			const last = el.children[ el.children.length - 1 ];
			$e.run( 'document/elements/paste-style', { containers: [ last ] } );
			await new Promise( ( r ) => setTimeout( r, 600 ) );
			return {
				enabled,
				storedType: stored?.elements?.[ 0 ]?.elType,
				storedLocked: !! stored?.elements?.[ 0 ]?.isLocked,
				count: el.children.length,
				rows: el.settings.get( 'items' ).length,
				pastedLocked: pasted.model.get( 'isLocked' ),
				pastedBg: pasted.settings.get( 'background_color' ),
				pastedText: pasted.children.map( ( c ) => c.settings.get( 'title' ) ).join( '/' ),
				pastedTitle: pasted.settings.get( '_title' ),
				rowTitle: el.settings.get( 'items' ).at( 2 ).get( 'item_title' ),
				keysType: viaKeys?.elements?.[ 0 ]?.elType,
				keysId: viaKeys?.elements?.[ 0 ]?.id === el.children[ 3 ].id,
				styled: last.settings.get( 'background_color' ) + ' ' + last.settings.get( 'border_color' ),
				lastId: last.id,
			};
		} );
		check( 'copy', 'an item\'s own Copy is enabled and copies the item (a free container in the clipboard)', clip.enabled && 'container' === clip.storedType && ! clip.storedLocked, JSON.stringify( clip ) );
		check( 'copy', 'pasted on another item it becomes a new item after it, with the copied look and widgets, in the widget\'s list', 5 === clip.count && 5 === clip.rows && clip.pastedLocked && '#E6F7E9' === clip.pastedBg && /Copied card/.test( clip.pastedText ) && 'Item #3' === clip.pastedTitle && 'Item #3' === clip.rowTitle, JSON.stringify( clip ) );
		check( 'copy', 'Ctrl+C on an item copies the item itself', 'container' === clip.keysType && clip.keysId, JSON.stringify( clip ) );
		check( 'copy', 'Paste style puts the copied item\'s look on another item', '#E6F7E9 #2E7D32' === clip.styled, JSON.stringify( clip ) );
		const styledInPreview = await frame.evaluate( ( lastId ) => getComputedStyle( document.querySelector( `.refraction-element-${ lastId }` ) ).backgroundColor, clip.lastId );
		check( 'copy', 'and the preview shows it', 'rgb(230, 247, 233)' === styledInPreview, styledInPreview );

		// 0.173.0: the row out to the screen's edges in the preview, and dragged with the mouse there.
		await p.evaluate( () => {
			const find = ( c ) => c.children.flatMap( ( x ) => [ x, ...find( x ) ] );
			const el = find( refraction.getPreviewContainer() ).find( ( c ) => c.id === window.__dc );
			$e.run( 'document/elements/settings', { container: el, settings: { layout: 'scroll', show: 2.2, bleed: 'edges', entrance: '' } } );
		} );
		await p.waitForTimeout( 1200 );
		const edEdges = await frame.evaluate( () => {
			const list = document.querySelector( '.rf-dc' );
			const host = list.closest( '.refraction-widget-dynamic-container' ).getBoundingClientRect();
			const lr = list.getBoundingClientRect();
			return { hostLeft: Math.round( host.left ), listLeft: Math.round( lr.left ), listRight: Math.round( lr.right ), firstLeft: Math.round( list.children[ 0 ].getBoundingClientRect().left ), width: document.documentElement.clientWidth };
		} );
		check( 'editor', 'Row width "Out to the screen\'s edges" shows at once in the preview', edEdges.hostLeft > 20 && 0 === edEdges.listLeft && edEdges.width === edEdges.listRight && Math.abs( edEdges.firstLeft - edEdges.hostLeft ) <= 1, JSON.stringify( edEdges ) );
		await frame.locator( 'body' ).screenshot( { path: join( SHOTS, 'editor-edges.png' ) } );
		{
			const listEl = frame.locator( '.rf-dc' );
			const box = await listEl.boundingBox();
			// On an item's own padding (not on a widget inside: the editor drags widgets).
			const firstItem = await frame.locator( '.rf-dc > .e-con' ).first().boundingBox();
			const x = firstItem.x + firstItem.width - 8;
			const y = firstItem.y + firstItem.height - 8;
			await p.mouse.move( x, y );
			await p.mouse.down();
			await p.mouse.move( x - 350, y, { steps: 12 } );
			await p.mouse.up();
			await p.waitForTimeout( 1000 );
			const sl = await frame.evaluate( () => Math.round( document.querySelector( '.rf-dc' ).scrollLeft ) );
			check( 'editor', 'in the preview the row is dragged with the mouse too', sl > 150, JSON.stringify( { sl, box } ) );
		}

		await p.evaluate( () => refraction.changeDeviceMode( 'mobile' ) );
		await p.waitForTimeout( 1500 );
		ed = await edLayout();
		check( 'editor', 'in the phone preview the items are one row scrolling sideways', 1 === ed.rows && ed.scrolls, JSON.stringify( ed ) );
		await frame.locator( '.rf-dc' ).screenshot( { path: join( SHOTS, 'editor-phone.png' ) } );

		check( 'errors', 'no script errors', 0 === errors.length, errors.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall dynamic container checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

#!/usr/bin/env node
/**
 * Content Text: each Icon List row has its own Space Above, Layout, Apply Link On, Icon View and Shape (0.232.0), and
 * Image Or Icon comes before the Elements.
 * - rows next to each other stay one list, each item with its own view, shape and link; another Layout starts a list;
 * - a page saved with the widget-wide settings (0.192.0 to 0.231.1) looks as it did;
 * - a new Icon List row starts like the one before it; everything shows in Edit Mode at once.
 *
 * Usage: node scripts/check-content-text-rows.mjs --site DIR --port N [--shots DIR]
 */
import { kit, px, box, widget, sleep } from './lib/page-check.mjs';

const t = kit( 'content-text-rows' );
const icon = { value: 'fas fa-check', library: 'fa-solid' };
const row = ( id, more = {} ) => ( { _id: id, type: 'list', lines: 'Item ' + id, icon, ...more } );
const text = ( id, blocks, more = {} ) => widget( id, 'content-text', { blocks, ...more } );

const look = ( target ) => target.evaluate( () => Object.fromEntries( [ ...document.querySelectorAll( '.refraction-widget-content-text' ) ].map( ( w ) => [ w.dataset.id, {
	lists: w.querySelectorAll( 'ul.rf-ctx-list' ).length,
	items: [ ...w.querySelectorAll( 'li.refraction-icon-list-item' ) ].map( ( li ) => {
		const mark = getComputedStyle( li.querySelector( '.refraction-icon-list-icon > :is(svg, i)' ) );
		const prev = li.previousElementSibling || li.parentElement.previousElementSibling;
		const link = li.querySelector( 'a' );
		return {
			above: prev ? Math.round( li.getBoundingClientRect().top - prev.getBoundingClientRect().bottom ) : null,
			fill: mark.backgroundColor,
			line: mark.borderTopWidth,
			round: mark.borderTopLeftRadius,
			inline: 'inline-flex' === getComputedStyle( li.parentElement ).display || li.parentElement.classList.contains( 'refraction-inline-items' ),
			link: link ? Math.round( link.getBoundingClientRect().width / li.getBoundingClientRect().width * 100 ) : null,
		};
	} ),
	wide: document.documentElement.scrollWidth - innerWidth,
} ] ) ) );

await t.run( async () => {
	const id = t.page( [ box( 'wrapbox', [
		text( 'rowsone', [
			{ _id: 'h1', type: 'heading', title: 'What is included' },
			row( 'r1', { space_above: px( 40 ), list_icon_view: 'stacked', list_icon_shape: 'rounded', link: { url: '#a' } } ),
			row( 'r2', { space_above: px( 30 ), list_icon_view: 'framed', list_icon_shape: 'square', link: { url: '#b' }, list_link_click: 'inline' } ),
			row( 'r3' ),
			row( 'r4', { list_layout: 'inline' } ),
			row( 'r5', { list_layout: 'inline' } ),
		], { li_icon_bg_color: '#222222', li_icon_bg_color_hover: '#ff0000' } ),
		text( 'oldpage', [ { _id: 'h2', type: 'heading', title: 'Saved before' }, row( 'o1', { link: { url: '#c' } } ), row( 'o2' ) ], { li_view: 'inline', li_link_click: 'inline', li_icon_view: 'stacked', li_icon_shape: 'square', li_icon_bg_color: '#222222' } ),
		text( 'spaced1', [ { _id: 'h3', type: 'heading', title: 'Plain list' }, row( 'p1' ), row( 'p2' ), row( 'p3', { space_above: px( 50 ) } ) ], { li_space_between: px( 20 ) } ),
	] ) ] );
	const none = 'rgba(0, 0, 0, 0)';
	const dark = 'rgb(34, 34, 34)';

	const judge = ( area, got ) => {
		const [ r1, r2, r3, r4 ] = got.rowsone.items;
		t.check( area, 'rows with one Layout are one list; another Layout starts its own', 2 === got.rowsone.lists && ! r3.inline && r4.inline, got.rowsone );
		t.check( area, 'Space Above: the first row moves the list, a later row its item', 40 === r1.above && 30 === r2.above, [ r1.above, r2.above ] );
		t.check( area, 'Icon View for each row: stacked, framed, default', r1.fill === dark && '0px' === r1.line && r2.fill === none && '2px' === r2.line && r3.fill === none && '0px' === r3.line, [ r1, r2, r3 ] );
		t.check( area, 'Shape for each row: rounded, square', '10%' === r1.round && '0px' === r2.round, [ r1.round, r2.round ] );
		t.check( area, 'Apply Link On for each row: the whole row, the words', r1.link > 95 && r2.link < 90, [ r1.link, r2.link ] );
		const [ o1, o2 ] = got.oldpage.items;
		t.check( area, 'a page saved before looks the same: inline, stacked, square, link on the words', 1 === got.oldpage.lists && o1.inline && o1.fill === dark && o2.fill === dark && '0px' === o2.round, got.oldpage );
		const [ , p2, p3 ] = got.spaced1.items;
		t.check( area, 'Space Between stays; Space Above wins on its row', p2.above < 25 && p3.above >= 50, got.spaced1.items );
		t.check( area, 'nothing wider than the screen', got.rowsone.wide <= 0, got.rowsone.wide );
	};

	const site = await t.site( id );
	judge( 'site', await look( site ) );
	await site.hover( '[data-id="rowsone"] li:nth-child(3)' );
	await sleep( 500 );
	t.check( 'site', 'a hovered Default icon gets no background from the Stacked settings', none === ( await look( site ) ).rowsone.items[ 2 ].fill );
	await t.shot( site, 'site' );
	const phone = await t.site( id, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } );
	judge( 'phone', await look( phone ) );
	await t.shot( phone, 'phone' );

	const ed = await t.editor( id );
	judge( 'edit mode', await look( ed.frame ) );
	await ed.open( 'rowsone' );
	const heads = await ed.p.evaluate( () => [ ...document.querySelectorAll( '#refraction-panel .refraction-control' ) ].filter( ( c ) => c.offsetHeight ).map( ( c ) => ( /refraction-control-([\w-]+) /.exec( c.className ) || [] )[ 1 ] ) );
	t.check( 'panel', 'Image Or Icon comes before the Elements', heads.includes( 'section_media' ) && heads.indexOf( 'section_media' ) < heads.indexOf( 'section_blocks' ), heads );
	t.check( 'panel', 'no Icon List settings for the whole widget on the Content tab', ! heads.includes( 'section_li_content' ), heads );

	// The second element: an Icon List row with its settings open.
	await ed.p.locator( '.refraction-control-blocks .refraction-repeater-row-item-title' ).nth( 1 ).click();
	await sleep( 700 );
	const fields = await ed.p.evaluate( () => [ ...document.querySelectorAll( '.refraction-control-blocks .refraction-repeater-row-controls.editable .refraction-control' ) ].filter( ( c ) => c.offsetHeight ).map( ( c ) => ( /refraction-control-([\w-]+) /.exec( c.className ) || [] )[ 1 ] ) );
	t.check( 'panel', 'an Icon List row has Space Above, Layout, Apply Link On, Icon View and Shape', [ 'space_above', 'list_layout', 'list_link_click', 'list_icon_view', 'list_icon_shape' ].every( ( f ) => fields.includes( f ) ), fields );
	await t.shot( ed.p, 'panel-row' );

	await ed.p.evaluate( () => {
		const c = refraction.getContainer( 'spaced1' );
		$e.run( 'document/elements/settings', { container: c.repeaters.blocks.children[ 1 ], settings: { list_icon_view: 'framed', space_above: { unit: 'px', size: 60 } } } );
	} );
	await sleep( 1500 );
	const p1 = ( await look( ed.frame ) ).spaced1.items[ 0 ];
	t.check( 'edit mode', 'a row\'s Icon View and Space Above show as soon as they are chosen', '2px' === p1.line && 60 === p1.above, p1 );

	await ed.open( 'oldpage' );
	await ed.p.locator( '.rf-ctx-blocks .refraction-repeater-add' ).click();
	await ed.p.locator( '.rf-ctx-add__item[data-type="list"]' ).click();
	await sleep( 1500 );
	const old = ( await look( ed.frame ) ).oldpage;
	t.check( 'edit mode', 'a new Icon List row starts like the one before it', 1 === old.lists && 3 === old.items.length && old.items[ 2 ].fill === dark, old );

	await ed.p.locator( '.rf-ctx-blocks .refraction-repeater-add' ).click();
	await ed.p.locator( '.rf-ctx-add__item[data-type="icon"]' ).click();
	await sleep( 1500 );
	t.check( 'panel', 'Add Content > Icon opens the icon\'s settings', await ed.p.locator( '.refraction-control-ic_selected_icon' ).isVisible() );
	await t.shot( ed.p, 'panel-icon' );
} );

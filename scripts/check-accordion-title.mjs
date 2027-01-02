#!/usr/bin/env node
/**
 * Accordion: a title that is a heading (Title HTML Tag), and Content Padding, while Site Settings has its own H3.
 * - nothing chosen in the widget: the site's H3 color, size and weight;
 * - chosen in the widget (by hand or a global font or color): the widget's win, in every state;
 * - Content Padding shows; an item's own Padding keeps, the panel says so and one press gives all items the same.
 *
 * Usage: node scripts/check-accordion-title.mjs --site DIR --port N [--shots DIR]
 */
import { kit, px, dim, box, widget, sleep } from './lib/page-check.mjs';

const t = kit( 'accordion-title' );
const acc = ( id, settings, own = {} ) => widget( id, 'nested-accordion', { items: [ 0, 1 ].map( ( i ) => ( { _id: id + i, item_title: 'Question ' + ( i + 1 ) } ) ), ...settings },
	[ 0, 1 ].map( ( i ) => box( id + 'c' + i, [ widget( id + 't' + i, 'text-editor', { editor: '<p>An answer.</p>' } ) ], { content_width: 'full', ...own } ) ) );
const own = { title_typography_typography: 'custom', title_typography_font_size: px( 33 ), title_typography_font_weight: '300', title_typography_font_family: 'Georgia' };

const look = ( target ) => target.evaluate( () => Object.fromEntries( [ ...document.querySelectorAll( '.refraction-widget-n-accordion' ) ].map( ( w ) => {
	const titles = [ ...w.querySelectorAll( '.e-n-accordion-item-title-text' ) ].map( ( x ) => {
		const s = getComputedStyle( x );
		return [ s.color, s.fontSize, s.fontWeight, s.fontFamily.split( ',' )[ 0 ].replace( /"/g, '' ) ].join( ' ' );
	} );
	return [ w.dataset.id, { open: titles[ 0 ], shut: titles[ 1 ], pad: getComputedStyle( w.querySelector( 'details[open] > .e-con' ) ).padding, wide: w.scrollWidth - w.clientWidth } ];
} ) ) );

await t.run( async () => {
	t.siteSettings( `$s['h3_color'] = '#0000FF'; $s['h3_typography_typography'] = 'custom'; $s['h3_typography_font_family'] = 'Verdana'; $s['h3_typography_font_size'] = [ 'unit' => 'px', 'size' => 50 ]; $s['h3_typography_font_weight'] = '800'; unset( $s['h4_typography_typography'], $s['h4_typography_font_size'] );
		$s['system_typography'][0] = [ '_id' => 'primary', 'title' => 'Primary', 'typography_typography' => 'custom', 'typography_font_family' => 'Georgia', 'typography_font_size' => [ 'unit' => 'px', 'size' => 24 ], 'typography_font_weight' => '400' ];
		$s['system_colors'][0] = [ '_id' => 'primary', 'title' => 'Primary', 'color' => '#008080' ];` );

	const id = t.page( [ box( 'wrapbox', [
		acc( 'plainh3', { title_tag: 'h3' } ),
		acc( 'ownlook', { title_tag: 'h3', normal_title_color: '#FF0000', active_title_color: '#00AA00', hover_title_color: '#AA00AA', ...own, content_padding: dim( 40 ) } ),
		acc( 'normal1', { title_tag: 'h3', normal_title_color: '#FF0000' } ),
		acc( 'globals', { title_tag: 'h3', __globals__: { title_typography_typography: 'globals/typography?id=primary', normal_title_color: 'globals/colors?id=primary' } } ),
		acc( 'plainh4', { title_tag: 'h4' } ),
		acc( 'plaindv', { normal_title_color: '#FF0000' } ),
		acc( 'cardpad', { item_look: 'card', content_padding: dim( 40 ) } ),
		acc( 'itempad', { content_padding: dim( 40 ) }, { padding: dim( 5 ) } ),
	] ) ] );

	const judge = ( area, got ) => {
		const site = 'rgb(0, 0, 255) 50px 800 Verdana';
		t.check( area, 'H3 with nothing chosen wears the site\'s H3: color, size, weight, font', got.plainh3.open === site && got.plainh3.shut === site, got.plainh3 );
		t.check( area, 'H3 wears the widget\'s own font and its Normal and Active colors', 'rgb(0, 170, 0) 33px 300 Georgia' === got.ownlook.open && 'rgb(255, 0, 0) 33px 300 Georgia' === got.ownlook.shut, got.ownlook );
		t.check( area, 'H3 with only a Normal color wears it open too', got.normal1.open.startsWith( 'rgb(255, 0, 0) 50px' ) && got.normal1.shut.startsWith( 'rgb(255, 0, 0) 50px' ), got.normal1 );
		t.check( area, 'H3 wears a global font (with its size) and a global color', 'rgb(0, 128, 128) 24px 400 Georgia' === got.globals.shut, got.globals );
		t.check( area, 'H4 with no size on the site keeps the widget\'s 1.5rem', / 24px /.test( got.plainh4.shut ), got.plainh4 );
		t.check( area, 'a plain title is as before: 1rem, Normal shut, dark open', got.plaindv.shut.startsWith( 'rgb(255, 0, 0) 16px' ) && got.plaindv.open.startsWith( 'rgb(31, 33, 36) 16px' ), got.plaindv );
		t.check( area, 'Content Padding shows, also in a card', '40px' === got.ownlook.pad && '40px' === got.cardpad.pad, [ got.ownlook.pad, got.cardpad.pad ] );
		t.check( area, 'an item\'s own padding keeps', '5px' === got.itempad.pad, got.itempad.pad );
		t.check( area, 'nothing is wider than its widget', Object.values( got ).every( ( g ) => g.wide <= 0 ), got );
	};

	const site = await t.site( id );
	judge( 'site', await look( site ) );
	await site.hover( '[data-id="ownlook"] details:not([open]) > summary' );
	await sleep( 400 );
	const hovered = ( await look( site ) ).ownlook.shut;
	t.check( 'site', 'H3 wears the Hover color', hovered.startsWith( 'rgb(170, 0, 170)' ), hovered );
	await t.shot( site, 'site' );

	judge( 'phone', await look( await t.site( id, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } ) ) );

	const ed = await t.editor( id );
	judge( 'edit mode', await look( ed.frame ) );
	await ed.set( 'plainh3', { normal_title_color: '#FF0000', ...own, content_padding: dim( 30 ) } );
	const now = ( await look( ed.frame ) ).plainh3;
	t.check( 'edit mode', 'color, font and padding show as soon as they are chosen', 'rgb(255, 0, 0) 33px 300 Georgia' === now.shut && '30px' === now.pad, now );

	const notice = ed.p.locator( '.refraction-control-content_padding_same' );
	await ed.open( 'ownlook', 'style' );
	await ed.p.evaluate( () => {
		const page = refraction.getPanelView().getCurrentPageView();
		page.activateSection( 'section_content_style' );
		page._renderChildren();
	} );
	t.check( 'panel', 'no note when no item has its own padding', ! await notice.isVisible() );
	await ed.open( 'itempad', 'style' );
	await ed.p.evaluate( () => {
		const page = refraction.getPanelView().getCurrentPageView();
		page.activateSection( 'section_content_style' );
		page._renderChildren();
	} );
	await sleep( 500 );
	const seen = await notice.isVisible();
	t.check( 'panel', 'a note under Padding when items have their own', seen );
	await t.shot( ed.p, 'panel-note' );

	if ( seen ) {
		await notice.locator( 'button' ).click();
		await sleep( 1000 );
		const after = ( await look( ed.frame ) ).itempad.pad;
		t.check( 'panel', 'one press: all items wear Content Padding, and the note goes', '40px' === after && ! await notice.isVisible(), after );
		await ed.p.evaluate( () => {
			$e.run( 'document/history/undo' );
		} );
		await sleep( 800 );
		const undone = ( await look( ed.frame ) ).itempad.pad;
		t.check( 'panel', 'one undo brings the items\' own padding back', '5px' === undone, undone );
	}
} );

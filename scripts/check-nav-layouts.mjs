#!/usr/bin/env node
/**
 * Nav Menu layouts and hover effects of 0.202.0 (SQLite test site, Chromium): Menu Box, items that fill the row, marks
 * between items, the More menu, one line to swipe, columns, submenus at the side, submenu columns, descriptions; the
 * gliding, filling and wavy effects, words and the other items on hover, the effect on the current page; submenu speed,
 * openings and items one by one; submenus kept on the screen; phones, reduced motion, and every setting in Edit Mode.
 *
 * Usage: node scripts/check-nav-layouts.mjs [--site /tmp/rf-cur-site] [--port 8982] [--shots DIR] [--only a,b]
 */

import { execFile } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-cur-site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8982' ) }`;
const SHOTS = arg( 'shots', '/tmp/nav-layouts-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const ONLY = arg( 'only', '' ).split( ',' ).filter( Boolean );
mkdirSync( SHOTS, { recursive: true } );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || '' === evidence ? '' : ` -- ${ JSON.stringify( evidence )?.slice( 0, 500 ) }` }` );
};

const run = promisify( execFile );
const PHP = `<?php
$pages = json_decode( file_get_contents( getenv( 'NAV_SPEC' ) ), true );
$menu = wp_create_nav_menu( 'Layouts ' . uniqid() );
$add = function ( $title, $parent = 0, $page = 0, $desc = '' ) use ( $menu ) {
	return wp_update_nav_menu_item( $menu, 0, [ 'menu-item-title' => $title, 'menu-item-url' => '#' . sanitize_title( $title ), 'menu-item-parent-id' => $parent, 'menu-item-description' => $desc, 'menu-item-status' => 'publish' ] + ( $page ? [ 'menu-item-type' => 'post_type', 'menu-item-object' => 'page', 'menu-item-object-id' => $page ] : [ 'menu-item-type' => 'custom' ] ) );
};
$out = [];
foreach ( $pages as $key => $widgets ) { $out[ $key ] = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => "Nav $key" ] ); }
$home = $add( 'Home' );
$tours = $add( 'Tours', 0, 0, 'All our trips' );
foreach ( [ 'Loch Ness', 'Isle of Skye', 'Glencoe', 'Cairngorms' ] as $t ) { $ids[ $t ] = $add( $t, $tours, 0, 'A day out by minibus' ); }
$add( 'North side', $ids['Isle of Skye'] ); $add( 'South side', $ids['Isle of Skye'] );
$first = reset( $out );
foreach ( $out as $key => $id ) { $here = $add( 'Now ' . $key, $key === 'inside' ? $tours : 0, $id ); if ( $id !== $first && $key !== 'inside' ) { $kill[] = $here; } }
$about = $add( 'About us' ); $add( 'Our team', $about ); $add( 'Our story', $about );
foreach ( $kill as $k ) { wp_delete_post( $k, true ); }
$prices = $add( 'Prices' );
$contact = $add( 'Contact' ); $add( 'Find the office', $contact ); $w = $add( 'Write to us', $contact ); $add( 'By email', $w );
foreach ( $pages as $key => $widgets ) {
	$els = [];
	foreach ( $widgets as $id => $w ) {
		$els[] = [ 'id' => $id, 'elType' => 'container', 'settings' => ( $w['box'] ?? [] ) + [ 'content_width' => 'full' ], 'elements' => [ [ 'id' => 'w' . $id, 'elType' => 'widget', 'widgetType' => 'refraction-nav-menu', 'settings' => [ 'menu' => (string) $menu ] + $w['set'], 'elements' => [] ] ] ];
	}
	update_post_meta( $out[ $key ], '_refraction_edit_mode', 'builder' ); update_post_meta( $out[ $key ], '_refraction_template_type', 'wp-page' );
	update_post_meta( $out[ $key ], '_wp_page_template', 'refraction_canvas' );
	update_post_meta( $out[ $key ], '_refraction_data', wp_slash( wp_json_encode( $els ) ) );
}
echo wp_json_encode( $out );`;

const px = ( size, unit = 'px' ) => ( { size, unit } );
const w = ( set, box ) => ( { set, box } );
const none = { breakpoint: 'none' };
const pages = {
	layouts: {
		fit: w( { fit: 'more', more_label: 'Extra', item_gap: px( 10 ), hover_effect: 'glide-line' }, { width: px( 420 ), content_width: 'full' } ),
		boxy: w( { menu_box: 'yes', align_items: 'center', menu_box_bg_background: 'classic', menu_box_bg_color: '#eef2ff', menu_box_padding: { unit: 'px', top: '6', right: '6', bottom: '6', left: '6' }, menu_box_radius: { unit: 'px', top: '99', right: '99', bottom: '99', left: '99' }, hover_effect: 'glide-box', pointer_color: '#3730a3', item_radius: { unit: 'px', top: '99', right: '99', bottom: '99', left: '99' } } ),
		equal: w( { items_fill: 'equal', separator: 'line', separator_color: '#d1d5db', item_gap: px( 12 ), hover_effect: 'fill-up', pointer_color: '#065f46' } ),
		dots: w( { separator: 'diamond', separator_color: '#dc2626', item_gap: px( 30 ), sub_columns: '2', hover_effect: 'wavy' } ),
		plain: w( {} ),
		right: w( { align_items: 'flex-end' } ),
		cols: w( { layout: 'columns', menu_columns: '3', item_desc: 'all', ...none } ),
		sideb: w( { layout: 'vertical', vertical_sub: 'right', separator: 'line', align_vertical: 'end', sub_offset: px( 10 ), ...none }, { width: px( 260 ), content_width: 'full' } ),
		stack: w( { layout: 'vertical', ...none } ),
		depth: w( { depth: '1' } ),
	},
	hovers: {
		glid: w( { hover_effect: 'glide-line', pointer_color: '#dc2626' } ),
		pill: w( { hover_effect: 'pill' } ),
		pilc: w( { hover_effect: 'pill', effect_current: 'yes', pointer_color: '#1d4ed8' } ),
		unno: w( { hover_effect: 'underline', effect_current: 'no' } ),
		side: w( { hover_effect: 'fill-side', pointer_color: '#065f46', pointer_color_b: '#22c55e' } ),
		roll: w( { hover_effect: 'none', words_hover: 'roll' } ),
		wave: w( { hover_effect: 'none', words_hover: 'wave' } ),
		fade: w( { others_hover: 'fade', hover_effect: 'none', words_hover: 'grow' } ),
		pops: w( { sub_animation: 'pop', sub_items_in: 'up', sub_speed: px( 600 ), sub_hold: px( 500 ) } ),
	},
	phone: {
		swip: w( { fit: 'swipe', hover_effect: 'glide-box', pointer_color: '#111827', align_items: 'center', ...none } ),
		burg: w( { panel_items_in: 'side', sub_items_in: 'fade', hover_effect: 'glide-box', separator: 'line', menu_box: 'yes', menu_box_bg_background: 'classic', menu_box_bg_color: '#ff0000', items_fill: 'equal', fit: 'more', words_hover: 'roll', others_hover: 'blur' } ),
		pcol: w( { layout: 'columns', ...none } ),
		pmor: w( { fit: 'more', ...none } ),
	},
	inside: { insd: w( { hover_effect: 'glide-line' } ), insp: w( { hover_effect: 'pill', effect_current: 'yes', pointer_color: '#1d4ed8' } ) },
	editor: { edit: w( {} ) },
};
const spec = join( SHOTS, 'spec.json' ),
	php = join( SHOTS, 'seed.php' );
writeFileSync( spec, JSON.stringify( pages ) );
writeFileSync( php, PHP );
const { stdout } = await run( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', 'eval-file', php ], { env: { ...process.env, NAV_SPEC: spec } } );
const ids = JSON.parse( stdout.slice( stdout.indexOf( '{' ) ) );

const errors = [];
const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
const visit = async ( key, options = {} ) => {
	const p = await ( await browser.newContext( { viewport: { width: 1280, height: 900 }, ...options } ) ).newPage();
	p.setDefaultTimeout( 8000 );
	p.on( 'pageerror', ( e ) => ! /^Transition was (skipped|aborted)/.test( e.message ) && errors.push( `${ key }: ${ e.message }` ) );
	await p.goto( /^http/.test( key ) ? key : `${ BASE }/?page_id=${ ids[ key ] }`, { timeout: 60000 } );
	await p.waitForTimeout( 700 );
	return p;
};
const phone = { viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true };
const root = ( id ) => `[data-id="w${ id }"]`;
const item = ( id, name ) => `${ root( id ) } li:has(> a > .refraction-nav-menu__text:text-is("${ name }"), > a > .refraction-nav-menu__text > .refraction-nav-menu__roll:text-is("${ name }"))`;
const top = ( id ) => `${ root( id ) } .refraction-nav-menu__list > .refraction-nav-menu__item`;
const link = ( id, name ) => `${ item( id, name ) } > a`;
const wide = ( p ) => p.evaluate( () => document.documentElement.scrollWidth - document.documentElement.clientWidth );
const css = ( p, sel, ...props ) => p.locator( sel ).first().evaluate( ( el, names ) => names.map( ( n ) => getComputedStyle( el )[ n ] ), props );
const box = ( p, sel ) => p.locator( sel ).first().boundingBox();
const near = ( a, b, by = 1.5 ) => Math.abs( a - b ) <= by;
const away = ( p ) => p.mouse.move( 1270, 890 );
const shot = ( p, id, name ) => p.locator( root( id ) ).screenshot( { path: join( SHOTS, `${ name || id }.png` ) } );

const parts = {
	async layouts() {
		const p = await visit( 'layouts' );
		const names = ( id ) => p.locator( `${ top( id ) } > a > .refraction-nav-menu__text` ).allInnerTexts();

		let row = await names( 'fit' );
		check( 'layouts', 'More: what does not fit is in the named menu at the end, on one line', 'Extra' === row.at( -1 ) && row.length < 6 && ( await box( p, top( 'fit' ) + ' >> nth=0' ) ).y === ( await box( p, top( 'fit' ) + ' >> nth=-1' ) ).y, row );
		const last = await box( p, `${ top( 'fit' ) } >> nth=-1` ),
			around = await box( p, root( 'fit' ) );
		check( 'layouts', 'More: the row stays inside its container', last.x + last.width <= around.x + around.width + 1, [ last, around ] );
		await p.hover( link( 'fit', 'Extra' ) );
		await p.waitForTimeout( 400 );
		const inMore = await p.locator( `${ root( 'fit' ) } .refraction-nav-menu__item--more > ul > li > a:visible` ).allInnerTexts();
		check( 'layouts', 'More: hovering shows the rest; none is lost', inMore.length + row.length - 1 === ( await names( 'plain' ) ).length && inMore.includes( 'Contact' ), inMore );
		await shot( p, 'fit', 'more-open' );
		await away( p );
		await p.locator( `${ link( 'fit', 'Extra' ) }` ).click();
		check( 'layouts', 'More: a click opens it and the address stays', ! p.url().includes( '#' ) && 1 === await p.locator( `${ root( 'fit' ) } .refraction-nav-menu__item--more.is-open` ).count(), p.url() );
		await p.mouse.click( 1270, 890 );
		await p.evaluate( () => {
			document.querySelector( '[data-id=fit]' ).style.setProperty( '--width', '1200px' );
		} );
		await p.waitForTimeout( 300 );
		row = await names( 'fit' );
		check( 'layouts', 'More: with room again every item is back in its order', JSON.stringify( row ) === JSON.stringify( await names( 'plain' ) ), row );

		const list = await box( p, `${ root( 'boxy' ) } .refraction-nav-menu__list` ),
			w1 = await box( p, root( 'boxy' ) );
		check( 'layouts', 'Menu Box: as wide as its items, in the middle, with its color', list.width < w1.width - 200 && near( list.x + ( list.width / 2 ), w1.x + ( w1.width / 2 ), 2 ) && 'rgb(238, 242, 255)' === ( await css( p, `${ root( 'boxy' ) } .refraction-nav-menu__list`, 'backgroundColor' ) )[ 0 ], [ list, w1 ] );

		const widths = await p.locator( top( 'equal' ) ).evaluateAll( ( els ) => els.map( ( e ) => Math.round( e.getBoundingClientRect().width ) ) );
		check( 'layouts', 'Fill the row: all items the same width', widths.length >= 5 && Math.max( ...widths ) - Math.min( ...widths ) <= 1, widths );
		const lines = await p.locator( top( 'equal' ) ).evaluateAll( ( els ) => els.map( ( e ) => getComputedStyle( e, '::before' ) ).map( ( c ) => [ c.content, c.width, c.height, c.left, c.backgroundColor ].join( ' ' ) ) );
		check( 'layouts', 'Between items: a line in the gap before each item but the first', lines[ 0 ].startsWith( 'none' ) && lines.slice( 1 ).every( ( l ) => l.startsWith( '"" 1px' ) && l.includes( '-6px rgb(209, 213, 219)' ) ), lines );

		await p.hover( link( 'dots', 'Tours' ) );
		await p.waitForTimeout( 400 );
		const xs = await p.locator( `${ item( 'dots', 'Tours' ) } > ul > li` ).evaluateAll( ( els ) => els.map( ( e ) => Math.round( e.getBoundingClientRect().x ) ) );
		check( 'layouts', 'Submenu Columns: two columns', 2 === new Set( xs ).size, xs );
		await shot( p, 'dots', 'columns-sub' );
		await away( p );

		await p.hover( link( 'right', 'Contact' ) );
		await p.waitForTimeout( 500 );
		const sub = await box( p, `${ item( 'right', 'Contact' ) } > ul` );
		check( 'layouts', 'a submenu at the right edge stays on the screen', sub.x + sub.width <= 1280 - 7, sub );
		await p.hover( link( 'right', 'Write to us' ) );
		await p.waitForTimeout( 500 );
		const deep = await box( p, `${ item( 'right', 'Write to us' ) } > ul` );
		check( 'layouts', 'its own submenu opens on the other side', deep.x >= 0 && deep.x + deep.width <= sub.x + 2, [ deep, sub ] );
		check( 'layouts', 'no menu makes the page wider than the screen', 0 === await wide( p ), await wide( p ) );
		await away( p );

		const cols = await p.locator( top( 'cols' ) ).evaluateAll( ( els ) => els.map( ( e ) => e.getBoundingClientRect() ).map( ( r ) => Math.round( r.x ) ) );
		check( 'layouts', 'Columns: three side by side, submenus open under their item', 3 === new Set( cols ).size && await p.locator( `${ link( 'cols', 'North side' ) }` ).isVisible() && ! await p.locator( `${ root( 'cols' ) } .refraction-nav-menu__subtoggle:visible` ).count(), cols );
		const under = await p.locator( `${ root( 'cols' ) } .current-menu-item > a` ).first().evaluate( ( e ) => e.getBoundingClientRect().width );
		check( 'layouts', 'Columns: the line is as wide as the words', under < 200, under );
		check( 'layouts', 'a theme’s button style does not reach the arrows', 'rgba(0, 0, 0, 0)' === ( await css( p, `${ root( 'plain' ) } .refraction-nav-menu__subtoggle`, 'backgroundColor' ) )[ 0 ] );
		check( 'layouts', 'Descriptions: shown, and not for a menu without the setting', 5 === await p.locator( `${ root( 'cols' ) } .refraction-nav-menu__desc:visible` ).count() && ! await p.locator( `${ root( 'plain' ) } .refraction-nav-menu__desc` ).count() );
		await shot( p, 'cols' );

		await p.hover( link( 'sideb', 'Tours' ) );
		await p.waitForTimeout( 500 );
		const li = await box( p, item( 'sideb', 'Tours' ) ),
			fly = await box( p, `${ item( 'sideb', 'Tours' ) } > ul` );
		check( 'layouts', 'Vertical, submenus to the right: beside the item, at its distance', near( fly.x, li.x + li.width + 10 ) && near( fly.y, li.y ), [ li, fly ] );
		await p.mouse.move( li.x + li.width + 5, li.y + 10 );
		await p.waitForTimeout( 400 );
		check( 'layouts', '... and it stays open while the pointer crosses the gap', '1' === ( await css( p, `${ item( 'sideb', 'Tours' ) } > ul`, 'opacity' ) )[ 0 ] );
		check( 'layouts', 'Vertical: words at the end', 'end' === ( await css( p, link( 'sideb', 'Tours' ), 'textAlign' ) )[ 0 ] );
		await p.locator( root( 'sideb' ) ).scrollIntoViewIfNeeded();
		await p.screenshot( { path: join( SHOTS, 'vertical-side.png' ) } );
		await away( p );
		check( 'layouts', 'Vertical without the setting still opens in the list', ! await p.locator( `${ link( 'stack', 'Loch Ness' ) }` ).isVisible() );
		await p.locator( `${ item( 'stack', 'Tours' ) } > button` ).click();
		check( 'layouts', '... with its button', await p.locator( `${ link( 'stack', 'Loch Ness' ) }` ).isVisible() );
		check( 'layouts', 'Top level only: no arrow that opens nothing', 0 === await p.locator( `${ root( 'depth' ) } .refraction-nav-menu__subtoggle` ).count() );
		await p.screenshot( { path: join( SHOTS, 'layouts.png' ), fullPage: true } );
		// A picture of the whole page makes the window 1 px wide for a moment: the hamburger, and back.
		await p.waitForTimeout( 500 );
		check( 'layouts', 'gliding background: the words on it keep their color', 'rgb(255, 255, 255)' === ( await css( p, link( 'boxy', 'Now layouts' ), 'color' ) )[ 0 ], await css( p, link( 'boxy', 'Now layouts' ), 'color' ) );
	},

	async hovers() {
		const p = await visit( 'hovers' );
		const now = 'Now layouts';
		const mark = ( id ) => p.locator( `${ root( id ) } .refraction-nav-menu__glide` ).evaluate( ( e ) => {
			const r = e.getBoundingClientRect();
			return { x: r.x, w: r.width, y: r.y, h: r.height, o: getComputedStyle( e ).opacity };
		} );
		const words = ( id, name ) => box( p, `${ link( id, name ) } > .refraction-nav-menu__text` );

		check( 'hovers', 'gliding line: away while no item is the current page', '0' === ( await mark( 'glid' ) ).o, await mark( 'glid' ) );
		await p.hover( link( 'glid', 'Home' ) );
		await p.waitForTimeout( 600 );
		const m = await mark( 'glid' ),
			t = await words( 'glid', 'Home' );
		check( 'hovers', 'gliding line: under the words', near( m.x, t.x ) && near( m.w, t.width ) && '1' === m.o && near( m.h, 2 ), [ m, t ] );
		await p.hover( link( 'glid', 'Prices' ) );
		await p.waitForTimeout( 60 );
		const mid = await mark( 'glid' );
		await p.waitForTimeout( 600 );
		const to = await words( 'glid', 'Prices' );
		check( 'hovers', 'gliding line: it travels to the next item', mid.x > m.x + 2 && mid.x < to.x - 0.5 && near( ( await mark( 'glid' ) ).x, to.x ), [ m, mid, to ] );
		await away( p );
		await p.waitForTimeout( 600 );
		check( 'hovers', 'gliding line: gone when the pointer leaves', '0' === ( await mark( 'glid' ) ).o );
		await p.focus( link( 'glid', 'Home' ) );
		await p.waitForTimeout( 600 );
		check( 'hovers', 'gliding line: follows the keyboard', near( ( await mark( 'glid' ) ).x, m.x ) );
		await p.evaluate( () => document.querySelector( ':focus' ).blur() );

		await p.hover( link( 'pill', 'Home' ) );
		await p.waitForTimeout( 400 );
		const [ color, back ] = await css( p, link( 'pill', 'Home' ), 'color', 'backgroundColor' );
		check( 'hovers', 'pill with no color chosen: the words can be read', color !== back && 'rgb(255, 255, 255)' === color, [ color, back ] );
		await p.hover( link( 'pill', 'Tours' ) );
		await p.waitForTimeout( 300 );
		await p.hover( link( 'pill', 'Glencoe' ) );
		await p.waitForTimeout( 400 );
		check( 'hovers', 'the effect stays on the item while the pointer is in its submenu', back === ( await css( p, link( 'pill', 'Tours' ), 'backgroundColor' ) )[ 0 ] );

		await p.hover( link( 'side', 'Home' ) );
		await p.waitForTimeout( 600 );
		check( 'hovers', 'fill: grown over the item, two colors', 'matrix(1, 0, 0, 1, 0, 0)' === await p.locator( link( 'side', 'Home' ) ).evaluate( ( e ) => getComputedStyle( e, '::before' ).transform.replace( 'none', 'matrix(1, 0, 0, 1, 0, 0)' ) ) && await p.locator( link( 'side', 'Home' ) ).evaluate( ( e ) => getComputedStyle( e, '::before' ).backgroundImage.includes( 'gradient' ) ) );
		await shot( p, 'side' );

		const height = ( await box( p, root( 'roll' ) ) ).height;
		const [ still, rolls ] = [ await words( 'unno', 'Prices' ), await words( 'roll', 'Prices' ) ];
		const [ stillAt, rollsAt ] = [ await box( p, root( 'unno' ) ), await box( p, root( 'roll' ) ) ];
		check( 'hovers', 'words that roll stand on the same line as any other menu', near( still.y + ( still.height / 2 ) - stillAt.y, rolls.y + ( rolls.height / 2 ) - rollsAt.y, 1.2 ), [ still, rolls ] );
		await p.hover( link( 'roll', 'Home' ) );
		await p.waitForTimeout( 180 );
		await shot( p, 'roll', 'roll-mid' );
		await p.waitForTimeout( 500 );
		const [ moved ] = await css( p, `${ link( 'roll', 'Home' ) } .refraction-nav-menu__roll`, 'transform' );
		check( 'hovers', 'words roll up, the menu keeps its height', /-\d/.test( moved ) && height === ( await box( p, root( 'roll' ) ) ).height, moved );
		await shot( p, 'roll', 'roll-end' );

		const before = await words( 'wave', 'About us' );
		await p.hover( link( 'wave', 'About us' ) );
		await p.waitForTimeout( 120 );
		const letters = await p.locator( `${ root( 'wave' ) } .refraction-nav-menu__letter` ).count();
		await shot( p, 'wave' );
		await p.waitForTimeout( 1100 );
		check( 'hovers', 'letters jump, then the words are whole again', 8 === letters && 0 === await p.locator( `${ root( 'wave' ) } .refraction-nav-menu__letter` ).count() && near( before.width, ( await words( 'wave', 'About us' ) ).width ), letters );

		await p.hover( link( 'fade', 'Home' ) );
		await p.waitForTimeout( 500 );
		check( 'hovers', 'the other items fade, this one does not and its words grow', '0.4' === ( await css( p, link( 'fade', 'Prices' ), 'opacity' ) )[ 0 ] && '1' === ( await css( p, link( 'fade', 'Home' ), 'opacity' ) )[ 0 ] && /1\.1/.test( ( await css( p, `${ link( 'fade', 'Home' ) } > span`, 'transform' ) )[ 0 ] ) );
		await shot( p, 'fade' );

		await p.hover( link( 'pops', 'Tours' ) );
		await p.waitForTimeout( 150 );
		const [ first, fourth ] = await p.locator( `${ item( 'pops', 'Tours' ) } > ul > li` ).evaluateAll( ( els ) => [ els[ 0 ], els[ 3 ] ].map( ( e ) => Number( getComputedStyle( e ).opacity ) ) );
		check( 'hovers', 'submenu items come in one by one', first > fourth && fourth < 0.5, [ first, fourth ] );
		await p.waitForTimeout( 1000 );
		check( 'hovers', '... and end as the look says, nothing left on them', await p.locator( `${ item( 'pops', 'Tours' ) } > ul > li` ).evaluateAll( ( els ) => els.every( ( e ) => ! e.style.opacity && ! e.style.transform ) ) );
		await away( p );
		await p.waitForTimeout( 250 );
		const held = ( await css( p, `${ item( 'pops', 'Tours' ) } > ul`, 'opacity' ) )[ 0 ];
		await p.waitForTimeout( 1200 );
		check( 'hovers', 'the submenu stays open for its time, then goes', '1' === held && '0' === ( await css( p, `${ item( 'pops', 'Tours' ) } > ul`, 'opacity' ) )[ 0 ], held );
		await p.screenshot( { path: join( SHOTS, 'hovers.png' ), fullPage: true } );

		// The page that is in the menu.
		const l = await visit( 'layouts' );
		const rest = await l.locator( `${ root( 'boxy' ) } .refraction-nav-menu__glide` ).evaluate( ( e ) => [ e.getBoundingClientRect().x, getComputedStyle( e ).opacity ] );
		const here = await box( l, item( 'boxy', now ) );
		check( 'hovers', 'gliding background: rests on the current page, its words in the text color', near( rest[ 0 ], here.x ) && '1' === rest[ 1 ] && 'rgb(255, 255, 255)' === ( await css( l, link( 'boxy', now ), 'color' ) )[ 0 ], [ rest, here ] );
		await shot( l, 'boxy' );
		await l.hover( link( 'boxy', 'Tours' ) );
		await l.waitForTimeout( 700 );
		await l.screenshot( { path: join( SHOTS, 'boxy-hover.png' ), clip: { x: 0, y: Math.max( 0, here.y - 30 ), width: 1280, height: 300 } } );

		const i = await visit( 'inside' );
		const line = await i.locator( `${ root( 'insd' ) } .refraction-nav-menu__glide` ).evaluate( ( e ) => [ e.getBoundingClientRect().x, getComputedStyle( e ).opacity ] );
		const parent = await box( i, `${ link( 'insd', 'Tours' ) } > span` );
		check( 'hovers', 'a page in a submenu: its parent has the mark and the shown effect', '1' === line[ 1 ] && near( line[ 0 ], parent.x ) && 'rgb(29, 78, 216)' === ( await css( i, link( 'insp', 'Tours' ), 'backgroundColor' ) )[ 0 ], [ line, parent ] );

		const calm = await visit( 'hovers', { reducedMotion: 'reduce' } );
		await calm.hover( link( 'glid', 'Prices' ) );
		await calm.waitForTimeout( 50 );
		const at = await calm.locator( `${ root( 'glid' ) } .refraction-nav-menu__glide` ).evaluate( ( e ) => [ e.getBoundingClientRect().x, getComputedStyle( e ).opacity ] );
		await calm.hover( link( 'wave', 'Home' ) );
		check( 'hovers', 'less motion: the mark is there at once, letters stay still', '1' === at[ 1 ] && near( at[ 0 ], ( await box( calm, `${ link( 'glid', 'Prices' ) } > span` ) ).x ) && 0 === await calm.locator( '.refraction-nav-menu__letter' ).count(), at );
	},

	async phone() {
		const p = await visit( 'phone', phone );
		check( 'phone', 'nothing wider than the screen', 0 === await wide( p ), await wide( p ) );
		const list = `${ root( 'swip' ) } .refraction-nav-menu__list`;
		const s = await p.locator( list ).evaluate( ( e ) => ( { over: e.scrollWidth > e.clientWidth, h: e.offsetHeight, item: e.children[ 0 ].offsetHeight, start: e.children[ 0 ].offsetLeft } ) );
		check( 'phone', 'swipe: one line that scrolls, its first item can be reached', s.over && near( s.h, s.item, 3 ) && s.start >= 0, s );
		await shot( p, 'swip' );
		check( 'phone', 'Columns: one under the other', 1 === await p.locator( top( 'pcol' ) ).evaluateAll( ( els ) => new Set( els.map( ( e ) => Math.round( e.getBoundingClientRect().x ) ) ).size ) );
		await p.locator( `${ root( 'pmor' ) } .refraction-nav-menu__item--more > button` ).tap();
		await p.waitForTimeout( 500 );
		const more = await box( p, `${ root( 'pmor' ) } .refraction-nav-menu__item--more > ul` );
		check( 'phone', 'More: a tap opens it, on the screen', more && more.x >= 0 && more.x + more.width <= 390 && await p.locator( link( 'pmor', 'Contact' ) ).isVisible(), more );
		await p.screenshot( { path: join( SHOTS, 'phone-more.png' ) } );
		await p.locator( `${ root( 'pmor' ) } .refraction-nav-menu__item--more > button` ).tap();

		await p.locator( `${ root( 'burg' ) } .refraction-nav-menu__toggle` ).tap();
		await p.waitForTimeout( 60 );
		const early = await p.locator( top( 'burg' ) ).evaluateAll( ( els ) => els.map( ( e ) => Number( getComputedStyle( e ).opacity ) ) );
		await p.waitForTimeout( 1000 );
		check( 'phone', 'hamburger: its items come in one by one and end whole', early.at( -1 ) < 0.3 && await p.locator( top( 'burg' ) ).evaluateAll( ( els ) => els.every( ( e ) => ! e.style.opacity ) ), early );
		const ys = await p.locator( top( 'burg' ) ).evaluateAll( ( els ) => els.map( ( e ) => Math.round( e.getBoundingClientRect().y ) ) );
		check( 'phone', 'hamburger: the full menu’s box, marks, More and gliding mark are not in it', new Set( ys ).size === ys.length && 0 === await p.locator( `${ root( 'burg' ) } .refraction-nav-menu__item--more, ${ root( 'burg' ) } .refraction-nav-menu__glide` ).count() && 'rgba(0, 0, 0, 0)' === ( await css( p, `${ root( 'burg' ) } .refraction-nav-menu__list`, 'backgroundColor' ) )[ 0 ] && await p.locator( top( 'burg' ) ).nth( 1 ).evaluate( ( e ) => 'none' === getComputedStyle( e, '::before' ).content ), ys );
		await p.locator( `${ item( 'burg', 'Tours' ) } > button` ).tap();
		await p.waitForTimeout( 900 );
		check( 'phone', 'hamburger: a submenu opens in the list', await p.locator( link( 'burg', 'Glencoe' ) ).isVisible() && 0 === await wide( p ) );
		await p.screenshot( { path: join( SHOTS, 'phone-hamburger.png' ) } );

		const l = await visit( 'layouts', { viewport: { width: 820, height: 1100 } } );
		check( 'phone', 'tablet: nothing wider than the screen', 0 === await wide( l ), await wide( l ) );
		await l.screenshot( { path: join( SHOTS, 'tablet.png' ), fullPage: true } );
	},

	async editor() {
		const p = await visit( `${ BASE }/wp-login.php`, { viewport: { width: 1500, height: 1000 } } );
		await p.fill( '#user_login', 'admin' );
		await p.fill( '#user_pass', 'admin' );
		await Promise.all( [ p.waitForURL( /wp-admin/, { timeout: 60000 } ), p.click( '#wp-submit' ) ] );
		await p.goto( `${ BASE }/wp-admin/post.php?post=${ ids.editor }&action=refraction`, { timeout: 90000 } );
		await p.waitForFunction( () => window.refraction && window.$e && refraction.documents?.getCurrent() && document.querySelector( '.refraction-panel-category' ) && Object.keys( refraction.widgetsCache.heading?.controls || {} ).length, null, { timeout: 60000 } );
		const frame = p.frames().find( ( x ) => x !== p.mainFrame() && x.url().includes( 'refraction-preview' ) );
		await frame.waitForSelector( `${ root( 'edit' ) } .refraction-nav-menu__list`, { timeout: 30000 } );
		await p.waitForTimeout( 1500 );
		const set = async ( settings ) => {
			await p.evaluate( ( s ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'wedit' ), settings: s, options: { external: true } } ), settings );
			await p.waitForTimeout( 1200 );
		};
		const see = ( fn, ...args ) => frame.locator( root( 'edit' ) ).evaluate( fn, ...args );
		const nav = '.refraction-nav-menu__list';
		// The window is wide, the canvas is not always: the full menu shows from 1025.
		check( 'editor', 'the full menu shows', await see( ( e ) => 'none' === getComputedStyle( e.querySelector( '.refraction-nav-menu__toggle-wrap' ) ).display ), await frame.evaluate( () => innerWidth ) );

		await set( { hover_effect: 'glide-box', pointer_color: '#3730a3' } );
		await frame.hover( link( 'edit', 'Prices' ) );
		await p.waitForTimeout( 700 );
		check( 'editor', 'gliding background moves in Edit Mode as soon as it is chosen', await see( ( e ) => {
			const m = e.querySelector( '.refraction-nav-menu__glide' )?.getBoundingClientRect(),
				on = e.querySelector( '.is-glided' )?.getBoundingClientRect();
			return !! m && !! on && Math.abs( m.x - on.x ) < 2 && Math.abs( m.width - on.width ) < 2;
		} ) );
		await set( { menu_box: 'yes', menu_box_bg_background: 'classic', menu_box_bg_color: '#eef2ff', separator: 'dot', item_gap: px( 20 ) } );
		check( 'editor', 'Menu Box and Between Items show', await see( ( e, n ) => 'rgb(238, 242, 255)' === getComputedStyle( e.querySelector( n ) ).backgroundColor && '5px' === getComputedStyle( e.querySelectorAll( n + ' > li' )[ 1 ], '::before' ).width, nav ) );
		await p.screenshot( { path: join( SHOTS, 'editor-box.png' ) } );
		await set( { menu_box: '', hover_effect: 'none', words_hover: 'roll', item_desc: 'all' } );
		check( 'editor', 'words roll and descriptions show', await see( ( e ) => !! e.querySelector( '.refraction-nav-menu__roll' ) && !! e.querySelector( '.refraction-nav-menu__desc' ) && ! e.querySelector( '.refraction-nav-menu__glide' ) ) );
		await set( { words_hover: '', item_desc: '', fit: 'more', item_typography_typography: 'custom', item_typography_font_size: px( 44 ) } );
		check( 'editor', 'When It Does Not Fit: More', await see( ( e ) => 1 === e.querySelectorAll( '.refraction-nav-menu__item--more' ).length ) );
		await p.screenshot( { path: join( SHOTS, 'editor-more.png' ) } );
		await set( { item_typography_font_size: px( 16 ) } );
		check( 'editor', '... and smaller words fit again', await see( ( e ) => 0 === e.querySelectorAll( '.refraction-nav-menu__item--more' ).length ) );
		await set( { fit: '', layout: 'columns', menu_columns: '2' } );
		check( 'editor', 'Columns', await see( ( e, n ) => 2 === getComputedStyle( e.querySelector( n ) ).gridTemplateColumns.split( ' ' ).length && 'visible' === getComputedStyle( e.querySelector( '.refraction-nav-menu__sub' ) ).visibility, nav ) );
		await set( { layout: 'vertical', vertical_sub: 'right' } );
		await frame.hover( link( 'edit', 'Tours' ) );
		await p.waitForTimeout( 500 );
		check( 'editor', 'Vertical with submenus at the side', await see( ( e ) => {
			const s = e.querySelector( '.refraction-nav-menu__sub' );
			const r = s.getBoundingClientRect();
			return '1' === getComputedStyle( s ).opacity && r.left > 200 && r.right <= innerWidth;
		} ), await see( ( e ) => [ e.className, innerWidth, e.querySelector( '.refraction-nav-menu__sub' ).className, getComputedStyle( e.querySelector( '.refraction-nav-menu__sub' ) ).opacity, JSON.stringify( e.querySelector( '.refraction-nav-menu__sub' ).getBoundingClientRect() ) ] ) );
		await p.screenshot( { path: join( SHOTS, 'editor-vertical.png' ) } );
		const sections = await p.evaluate( () => Object.values( refraction.widgetsCache[ 'refraction-nav-menu' ].controls ).filter( ( c ) => 'section' === c.type ).map( ( c ) => c.name ) );
		check( 'editor', 'Layout comes after Menu, Menu Box before Menu Items', sections.indexOf( 'section_layout' ) === sections.indexOf( 'section_menu' ) + 1 && sections.indexOf( 'style_box' ) === sections.indexOf( 'style_items' ) - 1, sections );
	},
};

const names = Object.keys( parts ).filter( ( n ) => ! ONLY.length || ONLY.includes( n ) );
await Promise.all( names.map( ( n ) => parts[ n ]().catch( ( e ) => check( n, 'ran to its end', false, e.message ) ) ) );
check( 'all', 'no script errors', ! errors.length, errors );
await browser.close();
console.log( failures ? `\n${ failures } FAILED` : '\nAll checks passed' );
process.exit( failures ? 1 : 0 );

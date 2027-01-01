#!/usr/bin/env node
/**
 * Read More and Icon Animation On Hover (0.203.0; SQLite test site, Chromium). Content Text cut to lines, a height or
 * its first elements, the heading always in view; the wording, the fade (any background, or a gradient color), the
 * button (the Button widget's settings, five looks, five places), how it opens, the keyboard, links in the hidden
 * part, print, phones, reduced motion; the same on Text Editor and Icon Box. Icon, Icon List, Icon Box and Content
 * Text's Icon List with one icon animation at rest and another on hover. Everything in Edit Mode as well.
 *
 * Usage: node scripts/check-read-more.mjs [--site /tmp/rf-cur-site] [--port 8982] [--shots DIR] [--only cut,look,...]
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
const SHOTS = arg( 'shots', '/tmp/read-more-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const ONLY = arg( 'only', '' ).split( ',' ).filter( Boolean );
mkdirSync( SHOTS, { recursive: true } );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || '' === evidence ? '' : ` -- ${ JSON.stringify( evidence )?.slice( 0, 500 ) }` }` );
};

const PHP = `<?php
$out = [];
foreach ( json_decode( file_get_contents( getenv( 'RM_SPEC' ) ), true ) as $key => $widgets ) {
	$els = [];
	foreach ( $widgets as $id => $w ) {
		$els[] = [ 'id' => 'c' . $id, 'elType' => 'container', 'settings' => ( $w['box'] ?? [] ) + [ 'content_width' => 'full' ], 'elements' => [ [ 'id' => $id, 'elType' => 'widget', 'widgetType' => $w['type'], 'settings' => $w['set'], 'elements' => [] ] ] ];
	}
	$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => "Read more $key" ] );
	update_post_meta( $id, '_refraction_edit_mode', 'builder' ); update_post_meta( $id, '_refraction_template_type', 'wp-page' );
	update_post_meta( $id, '_wp_page_template', 'refraction_canvas' );
	update_post_meta( $id, '_refraction_data', wp_slash( wp_json_encode( $els ) ) );
	$out[ $key ] = $id;
}
echo wp_json_encode( $out );`;

const px = ( size, unit = 'px' ) => ( { size, unit } );
const icon = ( value ) => ( { value: `fas fa-${ value }`, library: 'fa-solid' } );
const one = 'Inverness Taxis has served the Highlands for over 60 years, with corporate transport shaped around each business, large or small. Our drivers know every road from the city centre to the most remote glens, and every journey is planned around you.';
const two = 'Airport transfers, meetings, events and tours: tell us where and when, and a checked, insured driver is there.';
const rich = `<p>${ one }</p><p>${ two }</p><p>Read <a href="#terms">our terms</a> before you book.</p>`;
const blocks = [
	{ _id: 'b1', type: 'heading', title: 'Taxis for work' },
	{ _id: 'b2', type: 'text', editor: rich },
	{ _id: 'b3', type: 'subheading', title: 'What you get' },
	{ _id: 'b4', type: 'list', lines: 'Airport runs', icon: icon( 'plane' ) },
	{ _id: 'b5', type: 'list', lines: 'Fixed prices', icon: icon( 'check' ) },
	{ _id: 'b6', type: 'description', text: two },
];
const listFirst = [ blocks[ 0 ], ...[ 'One', 'Two', 'Three', 'Four', 'Five' ].map( ( lines, i ) => ( { _id: `l${ i }`, type: 'list', lines, icon: icon( 'check' ) } ) ), blocks[ 5 ] ];
const ct = ( set, box ) => ( { type: 'content-text', set: { blocks, box_description_display: 'clamp', box_read_more: 'yes', ...set }, box } );
const narrow = { width: px( 520 ), content_width: 'full' };
const items = [ { _id: 'x1', text: 'Airport', selected_icon: icon( 'plane' ), link: { url: '#1' } }, { _id: 'x2', text: 'Rail', selected_icon: icon( 'train' ) } ];

const pages = {
	cut: {
		line: ct( { box_description_lines: 2 }, narrow ),
		high: ct( { box_clamp_by: 'height', box_clamp_height: px( 120 ), box_read_more_words: 'learn' }, narrow ),
		elem: ct( { box_clamp_by: 'elements', box_clamp_elements: 1, box_read_more_words: 'view' }, narrow ),
		list: ct( { blocks: listFirst, box_description_lines: 3 }, narrow ),
		shrt: ct( { blocks: [ blocks[ 0 ], { _id: 'b9', type: 'description', text: 'Short.' } ] }, narrow ),
		ownw: ct( { box_read_more_words: '', box_read_more_text: 'Tell me more', box_read_less_text: '' }, narrow ),
		full: { type: 'content-text', set: { blocks }, box: narrow },
		only: ct( { box_read_more: '' }, narrow ),
	},
	look: {
		mask: ct( { box_fade: 'fade', box_fade_size: px( 60 ), box_read_more_look: 'link' }, narrow ),
		tint: ct( { box_fade: 'color', box_fade_color: '#1d4ed8', box_fade_color_b: '#93c5fd', box_fade_size: px( 80 ), box_description_lines: 4, box_read_more_place: 'overlay', box_read_more_look: 'fill' }, narrow ),
		inli: ct( { box_read_more_place: 'inline', box_read_more_look: 'underline' }, narrow ),
		rule: ct( { box_read_more_place: 'lines', box_read_more_line_color: '#dc2626', box_read_more_look: 'outline', box_read_more_turn: 'cross', rm_selected_icon: icon( 'plus' ) }, narrow ),
		circ: ct( { box_read_more_place: 'round', box_fade: 'fade', box_read_more_look: 'fill', box_read_more_cue: 'bob' }, narrow ),
		styl: ct( { box_read_more_look: 'soft', rm_button_text_color: '#ffffff', rm_background_background: 'gradient', rm_background_color: '#7c3aed', rm_background_color_b: '#db2777', rm_border_radius: { unit: 'px', top: '30', right: '30', bottom: '30', left: '30' }, rm_hover_color: '#fde047', rm_hover_animation: 'grow', rm_align: 'right', rm_align_mobile: 'justify', rm_typography_typography: 'custom', rm_typography_font_size: px( 20 ) }, narrow ),
		cent: ct( { align: 'center', box_read_more_look: 'outline' }, narrow ),
	},
	open: {
		slid: ct( { box_read_more_motion: 'slide', box_read_more_speed: px( 600 ), box_read_more_back: 'yes' }, narrow ),
		soft: ct( { box_read_more_motion: 'soft', box_read_more_speed: px( 600 ), box_fade: 'fade' }, narrow ),
		casc: ct( { box_read_more_motion: 'cascade', box_read_more_speed: px( 600 ) }, narrow ),
		spri: ct( { box_read_more_motion: 'spring', box_read_more_speed: px( 600 ) }, narrow ),
		once: ct( { box_read_more_motion: '' }, narrow ),
	},
	core: {
		tedi: { type: 'text-editor', set: { editor: rich, box_description_display: 'clamp', box_description_lines: 2, box_read_more: 'yes', box_read_more_words: 'see', box_fade: 'fade', box_read_more_place: 'overlay', box_read_more_motion: 'slide', box_read_more_speed: px( 500 ) }, box: narrow },
		ibox: { type: 'icon-box', set: { title_text: 'Work', description_text: one + two, box_description_display: 'clamp', box_description_lines: 2, box_read_more: 'yes', box_read_more_place: 'lines', box_read_more_style: 'text' }, box: narrow },
	},
	icons: {
		ctli: { type: 'content-text', set: { blocks: listFirst, li_icons_animation: 'float', li_icons_animation_trigger: 'loop', li_icons_hover_anim: 'spin', li_icons_hover_duration: px( 700 ), li_text_hover_effect: 'underline' } },
		ilis: { type: 'icon-list', set: { icon_list: items, icons_animation: 'none', icons_hover_anim: 'grow', text_hover_effect: 'nudge' } },
		ilon: { type: 'icon-list', set: { icon_list: items, icons_animation: 'fade-in', icons_animation_trigger: 'view', icons_hover_anim: 'jelly', icons_hover_play: 'once' } },
		ilsa: { type: 'icon-list', set: { icon_list: items, icons_animation: 'pulse', icons_animation_trigger: 'loop' } },
		icon: { type: 'icon', set: { selected_icon: icon( 'star' ), icons_animation: 'pulse', icons_animation_trigger: 'loop', icons_hover_anim: 'tilt' } },
		icbx: { type: 'icon-box', set: { title_text: 'Box', description_text: 'Hover me', selected_icon: icon( 'star' ), icons_animation: 'float', icons_animation_trigger: 'loop', icons_hover_anim: 'shake' } },
		stil: { type: 'icon-list', set: { icon_list: items, icons_animation: 'spin', icons_animation_trigger: 'loop', icons_hover_anim: 'still' } },
	},
	editor: { edit: { type: 'content-text', set: { blocks }, box: narrow }, eico: { type: 'icon-list', set: { icon_list: items } }, etxt: { type: 'text-editor', set: { editor: rich }, box: narrow } },
};
const spec = join( SHOTS, 'spec.json' ),
	php = join( SHOTS, 'seed.php' );
writeFileSync( spec, JSON.stringify( pages ) );
writeFileSync( php, PHP );
const { stdout } = await promisify( execFile )( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', 'eval-file', php ], { env: { ...process.env, RM_SPEC: spec } } );
const ids = JSON.parse( stdout.slice( stdout.indexOf( '{' ) ) );

const errors = [];
const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
const visit = async ( key, options = {} ) => {
	const p = await ( await browser.newContext( { viewport: { width: 1280, height: 900 }, ...options } ) ).newPage();
	p.setDefaultTimeout( 8000 );
	p.on( 'pageerror', ( e ) => ! /^Transition was (skipped|aborted)/.test( e.message ) && errors.push( `${ key }: ${ e.message }` ) );
	await p.goto( `${ BASE }/?page_id=${ ids[ key ] }`, { timeout: 60000 } );
	await p.waitForTimeout( 700 );
	return p;
};
const phone = { viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true };
const root = ( id ) => `[data-id="${ id }"]`;
const BTN = '.refraction-read-more-wrap [aria-expanded]';
const btn = ( id ) => `${ root( id ) } ${ BTN }`;
const shot = ( p, id, name ) => p.locator( root( id ) ).screenshot( { path: join( SHOTS, `${ name || id }.png` ) } );
const wide = ( p ) => p.evaluate( () => document.documentElement.scrollWidth - document.documentElement.clientWidth );
const css = ( p, sel, ...props ) => p.locator( sel ).first().evaluate( ( el, names ) => names.map( ( n ) => getComputedStyle( el )[ n ] ), props );
// The words a visitor can read: the text whose lines are inside every box that clips them.
const seen = ( p, id ) => p.locator( root( id ) ).evaluate( ( el ) => {
	const words = [];
	const walker = document.createTreeWalker( el, NodeFilter.SHOW_TEXT );
	while ( walker.nextNode() ) {
		const node = walker.currentNode;
		const range = document.createRange();
		range.selectNodeContents( node );
		const rects = [ ...range.getClientRects() ];
		let clip = Infinity;
		for ( let up = node.parentElement; up && up !== el.parentElement; up = up.parentElement ) {
			clip = 'visible' !== getComputedStyle( up ).overflowY ? Math.min( clip, up.getBoundingClientRect().bottom ) : clip;
		}
		if ( node.textContent.trim() && rects.length && rects[ 0 ].top + ( rects[ 0 ].height / 2 ) < clip ) {
			words.push( node.textContent.trim() );
		}
	}
	return words.join( ' | ' );
} );
const height = ( p, id ) => p.locator( `${ root( id ) } .refraction-box-description` ).evaluate( ( el ) => el.getBoundingClientRect().height );
const label = ( p, id ) => p.locator( btn( id ) ).innerText().then( ( t ) => t.trim() );
// Presses the button and follows the text frame by frame: how many heights it had, a moving mask, paragraphs coming in.
const between = ( p, id, ms = 1400 ) => p.locator( root( id ) ).evaluate( async ( el, [ sel, time ] ) => {
	const text = el.querySelector( '.refraction-box-description' );
	const seenAt = new Set();
	const out = { mask: false, faint: 0 };
	el.querySelector( sel ).click();
	const end = performance.now() + time;
	while ( performance.now() < end ) {
		seenAt.add( Math.round( text.getBoundingClientRect().height ) );
		out.mask = out.mask || ( el.classList.contains( 'is-text-moving' ) && /gradient/.test( getComputedStyle( text ).maskImage ) );
		out.faint = Math.max( out.faint, [ ...text.querySelectorAll( 'p, li' ) ].filter( ( x ) => parseFloat( getComputedStyle( x ).opacity ) < 1 ).length );
		await new Promise( ( r ) => requestAnimationFrame( r ) );
	}
	return { ...out, steps: seenAt.size - 1 };
}, [ BTN, ms ] );
const settle = ( p, ms = 900 ) => p.waitForTimeout( ms );

const parts = {
	async cut() {
		const p = await visit( 'cut' );
		let text = await seen( p, 'line' );
		const line = await p.locator( `${ root( 'line' ) } .rf-ctx-text p` ).first().evaluate( ( el ) => {
			// From one line to the next, as drawn (a theme may set no line height).
			const range = document.createRange();
			range.selectNodeContents( el );
			const tops = [ ...new Set( [ ...range.getClientRects() ].map( ( r ) => r.top ) ) ];
			return tops[ 1 ] - tops[ 0 ];
		} );
		const cutTo = await p.locator( `${ root( 'line' ) }` ).evaluate( ( el ) => el.querySelector( '.refraction-box-description' ).getBoundingClientRect().bottom - el.querySelector( '.rf-ctx-text p' ).getBoundingClientRect().top );
		check( 'cut', 'two lines: the heading and two lines of the text show, no more', text.includes( 'Taxis for work' ) && text.includes( 'Inverness Taxis' ) && ! text.includes( 'What you get' ) && Math.abs( cutTo - ( 2 * line ) ) < 3, [ text, cutTo, line ] );
		check( 'cut', 'the button reads Read more', 'Read more' === await label( p, 'line' ), await label( p, 'line' ) );
		await shot( p, 'line' );
		await p.click( btn( 'line' ) );
		await settle( p );
		text = await seen( p, 'line' );
		check( 'cut', 'open: everything shows and it reads Read less', text.includes( 'What you get' ) && text.includes( 'Fixed prices' ) && text.includes( 'driver is there' ) && 'Read less' === await label( p, 'line' ) && 'true' === await p.getAttribute( btn( 'line' ), 'aria-expanded' ), text );
		await shot( p, 'line', 'line-open' );
		await p.click( btn( 'line' ) );
		await settle( p );
		check( 'cut', 'closed again', ! ( await seen( p, 'line' ) ).includes( 'What you get' ) && 'Read more' === await label( p, 'line' ) );
		check( 'cut', 'a height: 120px of it', 120 === Math.round( await height( p, 'high' ) ) && 'Learn more' === await label( p, 'high' ), [ await height( p, 'high' ), await label( p, 'high' ) ] );
		text = await seen( p, 'elem' );
		check( 'cut', 'the first element: the whole Text Editor, not the Sub Heading after it', text.includes( 'our terms' ) && ! text.includes( 'What you get' ) && 'View more' === await label( p, 'elem' ), text );
		await p.click( btn( 'elem' ) );
		await settle( p );
		check( 'cut', '... and the rest when opened', ( await seen( p, 'elem' ) ).includes( 'Fixed prices' ) && 'View less' === await label( p, 'elem' ) );
		text = await seen( p, 'list' );
		check( 'cut', 'lines count Icon List items too', text.includes( 'Three' ) && ! text.includes( 'Four' ), text );
		check( 'cut', 'short text: no button on the site', ! await p.locator( btn( 'shrt' ) ).isVisible() );
		check( 'cut', 'own words', 'Tell me more' === await label( p, 'ownw' ) );
		await p.click( btn( 'ownw' ) );
		await settle( p );
		check( 'cut', '... with no closing words the button goes once open', ! await p.locator( btn( 'ownw' ) ).isVisible() && ( await seen( p, 'ownw' ) ).includes( 'Fixed prices' ) );
		check( 'cut', 'not used: the same elements as before, straight in the widget', 0 === await p.locator( `${ root( 'full' ) } .refraction-box-description` ).count() && 5 === await p.locator( `${ root( 'full' ) } > .rf-ctx-b` ).count() );
		check( 'cut', 'cut with no button', 0 === await p.locator( btn( 'only' ) ).count() && ! ( await seen( p, 'only' ) ).includes( 'What you get' ) );
		// The space between the heading and the text is the same cut or not.
		const gap = ( id ) => p.locator( root( id ) ).evaluate( ( el ) => el.querySelector( '.rf-ctx-text p' ).getBoundingClientRect().top - el.querySelector( 'h2' ).getBoundingClientRect().bottom );
		check( 'cut', 'the space under the heading does not change', Math.abs( await gap( 'line' ) - await gap( 'full' ) ) < 1, [ await gap( 'line' ), await gap( 'full' ) ] );

		// Keyboard: the button with Enter and Space; a link in the hidden part opens the text instead of hiding there.
		await p.focus( btn( 'high' ) );
		await p.keyboard.press( 'Enter' );
		await settle( p );
		const opened = await p.getAttribute( btn( 'high' ), 'aria-expanded' );
		await p.keyboard.press( 'Space' );
		await settle( p );
		check( 'cut', 'Enter opens, Space closes', 'true' === opened && 'false' === await p.getAttribute( btn( 'high' ), 'aria-expanded' ), opened );
		await p.locator( `${ root( 'line' ) } a[href="#terms"]` ).focus();
		await settle( p );
		check( 'cut', 'a link in the hidden part, reached with the keyboard, opens the text', 'true' === await p.getAttribute( btn( 'line' ), 'aria-expanded' ) );
		await p.emulateMedia( { media: 'print' } );
		check( 'cut', 'printed whole, without the button', ( await seen( p, 'list' ) ).includes( 'driver is there' ) && ! await p.locator( btn( 'list' ) ).isVisible() );
	},

	async look() {
		const p = await visit( 'look' );
		const mask = await css( p, `${ root( 'mask' ) } .refraction-box-description`, 'maskImage' );
		check( 'look', 'Fade out: the last lines go clear', /linear-gradient/.test( mask[ 0 ] ), mask );
		const tint = await p.locator( `${ root( 'tint' ) } .refraction-box-description` ).evaluate( ( el ) => {
			const s = getComputedStyle( el, '::after' );
			return [ s.backgroundImage, s.height, s.bottom ];
		} );
		check( 'look', 'Gradient color: both colors over the last 80px', /29, 78, 216/.test( tint[ 0 ] ) && /147, 197, 253/.test( tint[ 0 ] ) && '80px' === tint[ 1 ], tint );
		let b = await p.locator( btn( 'tint' ) ).boundingBox(),
			t = await p.locator( `${ root( 'tint' ) } .refraction-box-description` ).boundingBox();
		check( 'look', 'Over the text: the button is on the faded part', b.y > t.y && b.y + b.height <= t.y + t.height + 1, [ b, t ] );
		await shot( p, 'mask' );
		await shot( p, 'tint' );
		await p.click( btn( 'tint' ) );
		await settle( p );
		b = await p.locator( btn( 'tint' ) ).boundingBox();
		t = await p.locator( `${ root( 'tint' ) } .refraction-box-description` ).boundingBox();
		check( 'look', '... open: no color left, the button under the text', b.y >= t.y + t.height - 1 && 'none' === ( await p.locator( `${ root( 'tint' ) } .refraction-box-description` ).evaluate( ( el ) => getComputedStyle( el, '::after' ).content ) ), [ b, t ] );
		await shot( p, 'tint', 'tint-open' );

		b = await p.locator( btn( 'inli' ) ).boundingBox();
		t = await p.locator( `${ root( 'inli' ) } .refraction-box-description` ).boundingBox();
		check( 'look', 'At the end of the last line', Math.abs( ( b.y + b.height ) - ( t.y + t.height ) ) < 4 && Math.abs( ( b.x + b.width ) - ( t.x + t.width ) ) < 2, [ b, t ] );
		await shot( p, 'inli' );

		const rule = await p.locator( `${ root( 'rule' ) } .refraction-read-more-wrap` ).evaluate( ( el ) => [ '::before', '::after' ].map( ( s ) => [ getComputedStyle( el, s ).backgroundColor, parseFloat( getComputedStyle( el, s ).width ) ] ) );
		check( 'look', 'Between two lines, in their color', rule.every( ( [ c, w ] ) => 'rgb(220, 38, 38)' === c && w > 60 ), rule );
		await shot( p, 'rule' );
		await p.click( btn( 'rule' ) );
		await settle( p );
		check( 'look', 'the plus turns into a cross', '45deg' === ( await css( p, `${ root( 'rule' ) } .refraction-button-icon`, 'rotate' ) )[ 0 ] );

		b = await p.locator( btn( 'circ' ) ).boundingBox();
		check( 'look', 'Round, icon only: as wide as high, its words still read out', Math.abs( b.width - b.height ) < 2 && b.width >= 36 && 'Read more' === await p.locator( btn( 'circ' ) ).evaluate( ( el ) => el.querySelector( '.refraction-read-more__more' ).textContent ), b );
		check( 'look', '... its icon moves to invite a press', 'none' !== ( await css( p, `${ root( 'circ' ) } .refraction-button-icon`, 'animationName' ) )[ 0 ] );
		await shot( p, 'circ' );

		await p.locator( root( 'styl' ) ).scrollIntoViewIfNeeded();
		const styl = await css( p, btn( 'styl' ), 'backgroundImage', 'borderTopLeftRadius', 'color', 'fontSize' );
		check( 'look', 'the Button widget\'s style settings: gradient, corners, color, size', /124, 58, 237/.test( styl[ 0 ] ) && '30px' === styl[ 1 ] && 'rgb(255, 255, 255)' === styl[ 2 ] && '20px' === styl[ 3 ], styl );
		b = await p.locator( btn( 'styl' ) ).boundingBox();
		t = await p.locator( root( 'styl' ) ).boundingBox();
		check( 'look', '... Position: right', Math.abs( ( b.x + b.width ) - ( t.x + t.width ) ) < 2, [ b, t ] );
		await p.hover( btn( 'styl' ) );
		await settle( p, 500 );
		const hov = await css( p, btn( 'styl' ), 'color', 'transform' );
		check( 'look', '... Hover: its color and its animation', 'rgb(253, 224, 71)' === hov[ 0 ] && 'none' !== hov[ 1 ], hov );
		await shot( p, 'styl' );
		b = await p.locator( btn( 'cent' ) ).boundingBox();
		t = await p.locator( root( 'cent' ) ).boundingBox();
		check( 'look', 'the button follows the widget\'s Alignment', Math.abs( ( b.x + ( b.width / 2 ) ) - ( t.x + ( t.width / 2 ) ) ) < 2, [ b, t ] );
		await shot( p, 'cent' );
	},

	async open() {
		const p = await visit( 'open' );
		const shut = {};
		for ( const id of [ 'slid', 'soft', 'casc', 'spri', 'once' ] ) {
			shut[ id ] = await height( p, id );
			if ( 'soft' === id ) {
				await shot( p, id, 'soft-closed' );
			}
			const during = await between( p, id );
			const after = await height( p, id ),
				left = await p.locator( `${ root( id ) } .refraction-box-description` ).evaluate( ( el ) => [ el.getAttribute( 'style' ) || '', [ ...el.querySelectorAll( '[style*="opacity"], [style*="translate"], [style*="transform"]' ) ].length ] );
			check( 'open', `${ id }: ${ 'once' === id ? 'opens at once' : 'opens in steps' }`, after > shut[ id ] && ( 'once' === id ? during.steps < 2 : during.steps > 1 ), [ shut[ id ], during, after ] );
			check( 'open', `${ id }: nothing left behind once open`, ! /height|mask|overflow/.test( left[ 0 ] ) && 0 === left[ 1 ], left );
			if ( 'soft' === id ) {
				check( 'open', 'soft: the new words fade in from the top down', during.mask, during );
			}
			if ( 'casc' === id ) {
				check( 'open', 'cascade: the new lines come one after another', during.faint > 0, during );
			}
		}
		const closing = await between( p, 'soft' );
		check( 'open', 'closing moves too, back to where it was', closing.steps > 1 && Math.abs( await height( p, 'soft' ) - shut.soft ) < 1, [ closing, await height( p, 'soft' ), shut.soft ] );
		// Pressed again while it moves.
		await p.click( btn( 'soft' ) );
		await settle( p, 100 );
		await p.click( btn( 'soft' ) );
		await settle( p, 1500 );
		check( 'open', 'pressed twice quickly: closed, as it was', Math.abs( await height( p, 'soft' ) - shut.soft ) < 1 && 'false' === await p.getAttribute( btn( 'soft' ), 'aria-expanded' ) );
		// Back to the start of the text when closed.
		await p.setViewportSize( { width: 1280, height: 300 } );
		await p.locator( btn( 'slid' ) ).scrollIntoViewIfNeeded();
		await p.click( btn( 'slid' ) );
		await settle( p, 1800 );
		const top = await p.locator( root( 'slid' ) ).evaluate( ( el ) => el.getBoundingClientRect().top );
		check( 'open', 'closing a long text brings its start back into view', top >= -1 && top < 250, top );

		const calm = await visit( 'open', { reducedMotion: 'reduce' } );
		await calm.click( btn( 'slid' ) );
		await settle( calm, 60 );
		const first = await height( calm, 'slid' );
		await settle( calm );
		check( 'open', 'reduced motion: opens at once', first === await height( calm, 'slid' ) && first > shut.slid );
	},

	async core() {
		const p = await visit( 'core' );
		check( 'core', 'Text Editor: See more over a fade', 'See more' === await label( p, 'tedi' ) && /gradient/.test( ( await css( p, `${ root( 'tedi' ) } .refraction-box-description`, 'maskImage' ) )[ 0 ] ) );
		await shot( p, 'tedi' );
		const steps = await between( p, 'tedi' );
		check( 'core', 'Text Editor: slides open', steps.steps > 1 && ( await seen( p, 'tedi' ) ).includes( 'before you book' ), steps );
		check( 'core', 'Icon Box: the link between two lines, in its old wording', 'Show more' === await label( p, 'ibox' ) && 2 === ( await p.locator( `${ root( 'ibox' ) } .refraction-read-more-wrap` ).evaluate( ( el ) => [ '::before', '::after' ].filter( ( s ) => parseFloat( getComputedStyle( el, s ).width ) > 40 ).length ) ) );
		await shot( p, 'ibox' );
	},

	async icons() {
		const p = await visit( 'icons' );
		const name = ( sel ) => css( p, sel, 'animationName', 'animationDuration', 'animationIterationCount', 'scale', 'rotate', 'animationPlayState' );
		const li = ( id ) => `${ root( id ) } .refraction-icon-list-item >> nth=0`;
		const ico = ( id ) => `${ root( id ) } .refraction-icon-list-icon >> nth=0`;
		const last = ( v ) => v.split( ', ' ).at( -1 );
		let rest = await name( ico( 'ctli' ) );
		await p.hover( li( 'ctli' ) );
		await settle( p, 400 );
		let over = await name( ico( 'ctli' ) );
		check( 'icons', 'Content Text: floats at rest, spins while its row is hovered', /^rf-ib-float$/.test( rest[ 0 ] ) && 'rf-ib-spin' === last( over[ 0 ] ) && '0.7s' === last( over[ 1 ] ), [ rest, over ] );
		check( 'icons', '... only that row', 'rf-ib-float' === ( await name( `${ root( 'ctli' ) } .refraction-icon-list-icon >> nth=1` ) )[ 0 ] );
		const line = await css( p, `${ root( 'ctli' ) } .refraction-icon-list-text >> nth=0`, 'backgroundSize' );
		check( 'icons', '... and a line is drawn under its words', /^100% /.test( line[ 0 ] ), line );
		await shot( p, 'ctli' );
		await p.mouse.move( 1270, 5 );
		await settle( p, 400 );
		check( 'icons', '... and goes back to its own', 'rf-ib-float' === ( await name( ico( 'ctli' ) ) )[ 0 ] );

		await p.hover( li( 'ilis' ) );
		await settle( p, 500 );
		over = await name( ico( 'ilis' ) );
		check( 'icons', 'Icon List: still at rest, grows and stays grown on hover; the words move along', parseFloat( over[ 3 ] ) > 1.1 && 'none' !== ( await css( p, `${ root( 'ilis' ) } .refraction-icon-list-text >> nth=0`, 'translate' ) )[ 0 ], over );
		await p.focus( `${ root( 'ilis' ) } a` );
		await p.mouse.move( 1270, 5 );
		await p.keyboard.press( 'Shift+Tab' );
		await p.keyboard.press( 'Tab' );
		await settle( p, 500 );
		check( 'icons', '... with the keyboard on its link too', parseFloat( ( await name( ico( 'ilis' ) ) )[ 3 ] ) > 1.1, await name( ico( 'ilis' ) ) );

		await p.locator( root( 'ilon' ) ).scrollIntoViewIfNeeded();
		await settle( p, 1500 );
		await p.hover( li( 'ilon' ) );
		await settle( p, 100 );
		over = await name( ico( 'ilon' ) );
		check( 'icons', 'played once on hover, over a one-time entrance', 'rf-ib-jelly' === last( over[ 0 ] ) && '1' === last( over[ 2 ] ), over );
		await p.mouse.move( 1270, 5 );
		await settle( p, 120 );
		check( 'icons', '... which does not play again when the pointer leaves', '1' === ( await css( p, ico( 'ilon' ), 'opacity' ) )[ 0 ], await css( p, ico( 'ilon' ), 'opacity' ) );

		rest = await name( ico( 'ilsa' ) );
		await p.hover( li( 'ilsa' ) );
		check( 'icons', 'nothing chosen for hover: the same as before', JSON.stringify( rest ) === JSON.stringify( await name( ico( 'ilsa' ) ) ), rest );
		await p.hover( li( 'stil' ) );
		check( 'icons', 'Stands still: the animation holds while hovered', /paused/.test( ( await name( ico( 'stil' ) ) )[ 5 ] ) );
		await p.locator( `${ root( 'icon' ) } .refraction-icon` ).hover( { force: true } ); // It never stands still.
		await settle( p, 500 );
		check( 'icons', 'Icon: tilts', 'none' !== ( await name( `${ root( 'icon' ) } .refraction-icon` ) )[ 4 ] );
		await p.hover( root( 'icbx' ) );
		await settle( p, 200 );
		check( 'icons', 'Icon Box: shakes while the box is hovered', 'rf-ib-shake' === last( ( await name( `${ root( 'icbx' ) } .refraction-icon` ) )[ 0 ] ) );

		const calm = await visit( 'icons', { reducedMotion: 'reduce' } );
		await calm.hover( li( 'ctli' ) );
		check( 'icons', 'reduced motion: no icon moves', 'none' === ( await css( calm, ico( 'ctli' ), 'animationName' ) )[ 0 ] );
	},

	async phone() {
		await Promise.all( [ 'cut', 'look', 'core', 'icons' ].map( async ( key ) => {
			const p = await visit( key, phone );
			check( 'phone', `${ key }: nothing wider than the screen`, await wide( p ) <= 0, await wide( p ) );
			if ( 'look' === key ) {
				const b = await p.locator( btn( 'styl' ) ).boundingBox(),
					t = await p.locator( root( 'styl' ) ).boundingBox();
				check( 'phone', 'Position per device: full width on the phone', Math.abs( b.width - t.width ) < 2, [ b, t ] );
				for ( const id of [ 'tint', 'inli', 'rule', 'circ' ] ) {
					await p.tap( btn( id ) );
					await settle( p );
					check( 'phone', `${ id }: a tap opens it`, 'true' === await p.getAttribute( btn( id ), 'aria-expanded' ) && ( await seen( p, id ) ).includes( 'Fixed prices' ) );
				}
				check( 'phone', 'still nothing wider than the screen', await wide( p ) <= 0 );
			}
			await p.screenshot( { path: join( SHOTS, `phone-${ key }.png` ), fullPage: true } );
		} ) );
	},

	async editor() {
		const p = await ( await browser.newContext( { viewport: { width: 1500, height: 950 } } ) ).newPage();
		p.on( 'pageerror', ( e ) => ! /^Transition was (skipped|aborted)/.test( e.message ) && errors.push( `editor: ${ e.message }` ) );
		await p.goto( `${ BASE }/wp-login.php`, { timeout: 60000 } );
		await p.fill( '#user_login', 'admin' );
		await p.fill( '#user_pass', 'admin' );
		await Promise.all( [ p.waitForURL( /wp-admin/, { timeout: 90000 } ), p.click( '#wp-submit' ) ] );
		await p.goto( `${ BASE }/wp-admin/post.php?post=${ ids.editor }&action=refraction`, { timeout: 90000 } );
		await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 90000 } );
		await p.waitForTimeout( 2500 );
		const frame = p.frame( { name: 'refraction-preview-iframe' } );
		const set = async ( id, settings, ms = 1500 ) => {
			await p.evaluate( ( [ w, s ] ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( w ), settings: s, options: { external: true } } ), [ id, settings ] );
			await p.waitForTimeout( ms );
		};
		await set( 'edit', { box_description_display: 'clamp' }, 2500 );
		check( 'editor', 'cut with a Read more button as soon as it is chosen', 'Read more' === await label( frame, 'edit' ) && ! ( await seen( frame, 'edit' ) ).includes( 'What you get' ), await seen( frame, 'edit' ) );
		await set( 'edit', { box_fade: 'color', box_fade_color: '#1d4ed8' } );
		check( 'editor', 'the gradient color shows', /29, 78, 216/.test( await frame.locator( `${ root( 'edit' ) } .refraction-box-description` ).evaluate( ( el ) => getComputedStyle( el, '::after' ).backgroundImage ) ) );
		await set( 'edit', { box_read_more_place: 'lines', box_read_more_look: 'fill', rm_button_text_color: '#fde047' } );
		check( 'editor', 'the place and the button\'s style show', 'rgb(253, 224, 71)' === ( await css( frame, btn( 'edit' ), 'color' ) )[ 0 ] && 60 < await frame.locator( `${ root( 'edit' ) } .refraction-read-more-wrap` ).evaluate( ( el ) => parseFloat( getComputedStyle( el, '::before' ).width ) ) );
		await p.screenshot( { path: join( SHOTS, 'editor.png' ) } );
		await set( 'edit', { box_read_more_words: 'learn', box_read_more_motion: 'slide', box_read_more_speed: px( 700 ) } );
		const steps = await between( frame, 'edit' );
		check( 'editor', 'it opens there, moving', 'Show less' === await label( frame, 'edit' ) && steps.steps > 1, [ await label( frame, 'edit' ), steps ] );
		await frame.locator( btn( 'edit' ) ).evaluate( ( el ) => el.click() );
		await p.waitForTimeout( 1200 );
		await set( 'edit', { box_description_lines: 30 } );
		const hint = await frame.locator( `${ root( 'edit' ) } .refraction-read-more-wrap` ).evaluate( ( el ) => [ el.offsetHeight, getComputedStyle( el ).opacity, el.title ] );
		check( 'editor', 'text that fits: the button stays, faint, and says why it is not on the site', hint[ 0 ] > 0 && hint[ 1 ] < 1 && /fits/.test( hint[ 2 ] ), hint );
		await set( 'edit', { box_description_display: 'text' }, 2500 );
		check( 'editor', 'and back to the whole text', ( await seen( frame, 'edit' ) ).includes( 'Fixed prices' ) && 0 === await frame.locator( btn( 'edit' ) ).count() );

		await set( 'etxt', { box_description_display: 'clamp', box_read_more: 'yes', box_read_more_words: 'details', box_fade: 'fade', box_description_lines: 2 } );
		check( 'editor', 'Text Editor: the same', 'View details' === await label( frame, 'etxt' ) && /gradient/.test( ( await css( frame, `${ root( 'etxt' ) } .refraction-box-description`, 'maskImage' ) )[ 0 ] ) );
		await set( 'eico', { icons_animation: 'float', icons_hover_anim: 'spin' } );
		await frame.locator( `${ root( 'eico' ) } .refraction-icon-list-item >> nth=0` ).hover( { force: true } );
		await p.waitForTimeout( 300 );
		const over = await css( frame, `${ root( 'eico' ) } .refraction-icon-list-icon >> nth=0`, 'animationName' );
		check( 'editor', 'Icon List: another animation on hover', /rf-ib-float, rf-ib-spin/.test( over[ 0 ] ), over );

		// The panel: Read More in Content, the button's own sections in Content and Style, the animation in two tabs.
		await p.evaluate( () => $e.run( 'panel/editor/open', { model: refraction.getContainer( 'edit' ).model, view: refraction.getContainer( 'edit' ).view } ) );
		await p.waitForTimeout( 800 );
		const panel = await p.evaluate( () => {
			const c = refraction.widgetsCache[ 'content-text' ].controls;
			const sections = Object.values( c ).filter( ( x ) => 'section' === x.type ).map( ( x ) => x.name );
			return { sections, tabs: [ c.li_icons_animation?.inner_tab, c.li_icons_hover_anim?.inner_tab ], rm: [ 'rm_selected_icon', 'rm_icon_align', 'rm_typography_typography', 'rm_button_text_color', 'rm_hover_color', 'rm_background_background', 'rm_hover_animation', 'rm_border_border', 'rm_border_radius', 'rm_button_box_shadow_box_shadow_type', 'rm_text_padding' ].filter( ( k ) => ! c[ k ] ) };
		} );
		check( 'editor', 'Read More after Content and Image Or Icon; every Button style setting', 4 === panel.sections.indexOf( 'section_read_more' ) && ! panel.rm.length, panel );
		check( 'editor', 'Icon Animation: Normal and Hover tabs', !! panel.tabs[ 0 ] && !! panel.tabs[ 1 ] && panel.tabs[ 0 ] !== panel.tabs[ 1 ], panel.tabs );
	},
};

const names = Object.keys( parts ).filter( ( n ) => ! ONLY.length || ONLY.includes( n ) );
await Promise.all( names.map( ( n ) => parts[ n ]().catch( ( e ) => check( n, 'ran to its end', false, e.message ) ) ) );
check( 'all', 'no script errors', ! errors.length, errors );
await browser.close();
console.log( failures ? `\n${ failures } FAILED` : '\nAll checks passed' );
process.exit( failures ? 1 : 0 );

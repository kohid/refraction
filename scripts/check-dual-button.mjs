#!/usr/bin/env node
/**
 * Dual Button (0.233.0, SQLite test site, Chromium): two whole Button widgets that look and move as a pair.
 * - Site: all looks draw two links, both readable at rest and pointed at, and answer the pointer; joined looks touch.
 * - Settings: layout per screen size, widths, order, space, Between, colors, both buttons, one button over the look.
 * - Phone (390 px): nothing wider than the screen, 44 px to tap. Right-to-left, keyboard focus, reduced motion.
 * - Edit Mode: looks, words (typed without drawing again), colors, layout and hover show as soon as they are set.
 *
 * Usage: node scripts/check-dual-button.mjs [--site /tmp/rf-site] [--port 9190] [--shots DIR]
 */
import { readFileSync } from 'node:fs';
import { kit, px, dim, box, widget, sleep } from './lib/page-check.mjs';

const t = kit( 'dual-button' );
const php = ( () => {
	try {
		return readFileSync( new URL( '../modules/dual-button/classes/looks.php', import.meta.url ), 'utf8' );
	} catch ( e ) {
		return '';
	}
} )();
const SHOTS = process.argv.includes( '--shots' ) ? process.argv[ process.argv.indexOf( '--shots' ) + 1 ] : '/tmp/dual-button-shots';
const LOOKS = [ ...php.matchAll( /^\t\t\t'([a-z-]+)' => \[/gm ) ].map( ( m ) => m[ 1 ] );
const JOINED = [ 'joined', 'framed', 'slant', 'arrow', 'overlap', 'ticket', 'rules', 'open' ];
const TYPE = 'refraction-dual-button';
const db = ( id, settings = {} ) => widget( id, TYPE, { btn_text: 'Book a table', btn2_text: 'See the menu', ...settings } );
const sel = ( id, rest = '' ) => `.refraction-element-${ id } ${ rest }`;
const A = '.is-1 .refraction-button';
const B = '.is-2 .refraction-button';
const num = ( v ) => parseFloat( v ) || 0;

/** The best contrast between the most common color of a button's picture and any color in it (its words). */
async function contrast( p, id, which ) {
	const shot = ( await p.locator( sel( id, which ) ).screenshot( { animations: 'allow' } ) ).toString( 'base64' );

	return p.evaluate( async ( data ) => {
		const img = new Image();
		img.src = 'data:image/png;base64,' + data;
		await img.decode();
		const c = Object.assign( document.createElement( 'canvas' ), { width: img.width, height: img.height } ).getContext( '2d' );
		c.drawImage( img, 0, 0 );
		// The middle of the button: its words, not its edge.
		const y = Math.round( img.height * 0.25 );
		const x = Math.round( img.width * 0.2 );
		const d = c.getImageData( x, y, Math.round( img.width * 0.6 ), Math.round( img.height * 0.5 ) ).data;
		const lum = ( r, g, b ) => [ r, g, b ].map( ( v ) => v / 255 ).map( ( v ) => ( v <= 0.03928 ? v / 12.92 : ( ( v + 0.055 ) / 1.055 ) ** 2.4 ) ).reduce( ( s, v, i ) => s + ( v * [ 0.2126, 0.7152, 0.0722 ][ i ] ), 0 );
		const seen = {};
		for ( let i = 0; i < d.length; i += 4 ) {
			const k = [ Math.floor( d[ i ] / 8 ), Math.floor( d[ i + 1 ] / 8 ), Math.floor( d[ i + 2 ] / 8 ) ].join();
			seen[ k ] = ( seen[ k ] || 0 ) + 1;
		}
		const at = ( k ) => lum( ...k.split( ',' ).map( ( v ) => ( v * 8 ) + 4 ) );
		const [ top ] = Object.entries( seen ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] );
		return Math.max( ...Object.keys( seen ).map( ( k ) => {
			const [ hi, lo ] = [ at( top[ 0 ] ), at( k ) ].sort( ( a, b ) => b - a );
			return ( hi + 0.05 ) / ( lo + 0.05 );
		} ) );
	}, shot );
}
const rect = ( p, id, which ) => p.locator( sel( id, which ) ).evaluate( ( e ) => ( ( { x, y, width, height } ) => ( { x, y, width, height, right: x + width, bottom: y + height } ) )( e.getBoundingClientRect() ) );
const css = ( p, id, which, prop, pseudo = null ) => p.locator( sel( id, which ) ).evaluate( ( e, [ n, s ] ) => getComputedStyle( e, s )[ n ], [ prop, pseudo ] );
const near = ( a, b, by = 1.5 ) => Math.abs( a - b ) <= by;

await t.run( async () => {
	t.check( 'widget', 'is registered', '1' === t.php( `echo \\Refraction\\Plugin::$instance->widgets_manager->get_widget_types( '${ TYPE }' ) ? 1 : 0;` ) );
	t.check( 'widget', 'has many looks', LOOKS.length >= 24, LOOKS );

	const own = {
		btn_background_background: 'classic', btn_background_color: '#123456', btn_button_text_color: '#FFEE00', btn_border_radius: dim( 3 ), btn_text_padding: dim( 21 ),
		btn2_border_border: 'solid', btn2_border_width: dim( 3 ), btn2_border_color: '#FF0000', btn2_button_background_hover_background: 'classic', btn2_button_background_hover_color: '#00FF00', btn2_hover_color: '#000000',
	};
	const looks = t.page( [ box( 'dbbox01', LOOKS.map( ( look, i ) => db( `look${ String( i ).padStart( 3, '0' ) }`, { look } ) ), { padding: dim( 20 ), flex_gap: { unit: 'px', size: 30, column: '30', row: '30' } } ) ] );
	const other = t.page( [ box( 'dbbox02', [
		db( 'dbstack', { direction: 'row', direction_mobile: 'column', widths_mobile: 'fill', order_mobile: 'second' } ),
		db( 'dbequal', { widths: 'equal', btn_text: 'Yes', btn2_text: 'A much longer answer', gap: px( 30 ) } ),
		db( 'dbfill1', { widths: 'fill', look: 'joined', corners: px( 10 ) } ),
		db( 'dbright', { align: 'flex-end' } ),
		db( 'dbwordx', { between: 'text', between_text: 'or', between_line: 'yes' } ),
		db( 'dbline1', { between: 'line', between_line_color: '#FF00FF', between_line_width: px( 3 ) } ),
		db( 'dbseam1', { look: 'joined', between: 'text', between_text: 'or', between_badge_background: '#00FFFF' } ),
		db( 'dbicon1', { between: 'icon', between_icon: { value: 'fas fa-star', library: 'fa-solid' }, between_icon_size: px( 30 ) } ),
		db( 'dbownst', { look: 'two-tone', ...own } ),
		db( 'dbowngr', { look: 'gradient', ...own } ),
		db( 'dbboth1', { look: 'two-tone', main_color: '#AA0000', on_main: '#FFFFFF', second_color: '#0000AA', both_typography_typography: 'custom', both_typography_font_size: px( 27 ), both_padding: dim( 8 ), corners: px( 4 ), min_height: px( 90 ) } ),
		db( 'dbnote1', { look: 'store', btn_note: 'Open until', btn2_note: 'New this week', btn2_note_place: 'below', btn_link: { url: '/table', is_external: 'on' } } ),
		db( 'dbgrow1', { hover_pair: 'grow' } ),
		db( 'dbdim01', { hover_pair: 'dim' } ),
		db( 'dbpart1', { hover_pair: 'part' } ),
		db( 'dbswap1', { hover_pair: 'swap', look: 'two-tone', main_color: '#AA0000', second_color: '#0000AA' } ),
		db( 'dbslide', { look: 'slide' } ),
		db( 'dblight', { look: 'light' } ),
		db( 'dbslant', { look: 'slant' } ),
		db( 'dbslanv', { look: 'slant', direction: 'column' } ),
		db( 'dbboxed', { box_background_background: 'classic', box_background_color: '#EEEEEE', box_padding: dim( 11 ), box_radius: dim( 9 ) } ),
		db( 'dbempty', { btn2_text: '' } ),
		db( 'dbhover', { btn_hover_animation: 'grow' } ),
	], { padding: dim( 20 ), flex_gap: { unit: 'px', size: 30, column: '30', row: '30' } } ) ] );

	// ------------------------------------------------------------------ every look
	let p = await t.site( looks );
	await sleep( 800 );
	await p.screenshot( { path: `${ SHOTS }/looks-full.png`, fullPage: true } );

	for ( const [ i, look ] of LOOKS.entries() ) {
		const id = `look${ String( i ).padStart( 3, '0' ) }`;
		const [ a, b ] = [ await rect( p, id, A ), await rect( p, id, B ) ];
		const rest = [ await contrast( p, id, A ), 'round' === look ? 9 : await contrast( p, id, B ) ];
		const before = ( await p.locator( sel( id, '.rf-db' ) ).screenshot() ).toString( 'base64' );
		const over = [];
		let moved = true;

		for ( const which of [ A, B ] ) {
			await p.locator( sel( id, which ) ).hover();
			await sleep( 450 );
			over.push( 'round' === look && which === B ? 9 : await contrast( p, id, which ) );
			moved = moved && before !== ( await p.locator( sel( id, '.rf-db' ) ).screenshot() ).toString( 'base64' );
		}

		await p.mouse.move( 1, 1 );
		t.check( look, 'two buttons, level and as tall as each other', a.width > 30 && b.width > 30 && near( a.y + ( a.height / 2 ), b.y + ( b.height / 2 ) ) && near( a.height, b.height, 2.5 ), [ a, b ] );
		t.check( look, 'words are readable', Math.min( ...rest ) >= 4.4, rest );
		t.check( look, 'words are readable when pointed at', Math.min( ...over ) >= 4.4, over );
		t.check( look, 'answers the pointer on both', moved );

		if ( JOINED.includes( look ) ) {
			t.check( look, 'the two touch', b.x - a.right < 8, [ a.right, b.x ] );
		}
	}

	// ------------------------------------------------------------------ settings on the site
	p = await t.site( other );
	await sleep( 800 );
	await p.screenshot( { path: `${ SHOTS }/settings-full.png`, fullPage: true } );
	const pair = async ( id, page = p ) => [ await rect( page, id, A ), await rect( page, id, B ) ];
	let [ a, b ] = await pair( 'dbequal' );
	t.check( 'layout', 'Same width, 30 px between', near( a.width, b.width ) && near( b.x - a.right, 30 ), [ a, b ] );
	[ a, b ] = await pair( 'dbfill1' );
	const row = await rect( p, 'dbfill1', '.rf-db' );
	t.check( 'layout', 'Full width shares the row', near( a.width, b.width ) && near( a.width + b.width, row.width, 2 ) && row.width > 1000, [ a, b, row ] );
	t.check( 'layout', 'joined corners: outer 10, inner 0', '10px' === await css( p, 'dbfill1', A, 'borderTopLeftRadius' ) && '0px' === await css( p, 'dbfill1', A, 'borderTopRightRadius' ) && '10px' === await css( p, 'dbfill1', B, 'borderBottomRightRadius' ) );
	[ a, b ] = await pair( 'dbright' );
	t.check( 'layout', 'Alignment to the end', near( b.right, ( await rect( p, 'dbright', '.rf-db' ) ).right ) && a.x > 700, b );
	[ a, b ] = await pair( 'dbstack' );
	t.check( 'layout', 'side by side on a computer', near( a.y, b.y ) && b.x > a.right, [ a, b ] );

	const word = await rect( p, 'dbwordx', '.rf-db__badge' );
	[ a, b ] = await pair( 'dbwordx' );
	t.check( 'between', 'a word between, with a line', word.x >= a.right && word.right <= b.x && num( await css( p, 'dbwordx', '.rf-db__mid', 'borderInlineStartWidth', '::before' ) ) > 0 && 'or' === await p.locator( sel( 'dbwordx', '.rf-db__badge' ) ).innerText(), [ a, word, b ] );
	t.check( 'between', 'a line of 3 px in its color', '3px' === await css( p, 'dbline1', '.rf-db__mid', 'borderInlineStartWidth', '::before' ) && 'rgb(255, 0, 255)' === await css( p, 'dbline1', '.rf-db__mid', 'borderInlineStartColor', '::before' ) );
	const seam = await rect( p, 'dbseam1', '.rf-db__badge' );
	[ a, b ] = await pair( 'dbseam1' );
	t.check( 'between', 'on joined buttons it sits on the seam', near( a.right, b.x ) && near( seam.x + ( seam.width / 2 ), a.right ) && near( seam.y + ( seam.height / 2 ), a.y + ( a.height / 2 ) ) && 'rgb(0, 255, 255)' === await css( p, 'dbseam1', '.rf-db__badge', 'backgroundColor' ), [ a, seam, b ] );
	t.check( 'between', 'it does not cover the words', await p.locator( sel( 'dbseam1', '.is-1 .rf-db__label' ) ).evaluate( ( e ) => e.getBoundingClientRect().right ) <= seam.x );
	t.check( 'between', 'an icon at its size', near( ( await rect( p, 'dbicon1', '.rf-db__badge svg, .refraction-element-dbicon1 .rf-db__badge i' ) ).height, 30, 4 ) );

	for ( const id of [ 'dbownst', 'dbowngr' ] ) {
		t.check( id, 'the button\'s own style wins over the look', 'rgb(18, 52, 86)' === await css( p, id, A, 'backgroundColor' ) && 'none' === await css( p, id, A, 'backgroundImage' ) && 'rgb(255, 238, 0)' === await css( p, id, A, 'color' ) && '3px' === await css( p, id, A, 'borderTopLeftRadius' ) && '21px' === await css( p, id, A, 'paddingLeft' ) && '3px' === await css( p, id, B, 'borderTopWidth' ) && 'rgb(255, 0, 0)' === await css( p, id, B, 'borderTopColor' ), await p.locator( sel( id, A ) ).evaluate( ( e ) => [ 'backgroundColor', 'backgroundImage', 'color', 'borderTopLeftRadius', 'paddingLeft' ].map( ( n ) => getComputedStyle( e )[ n ] ) ) );
		await p.locator( sel( id, A ) ).hover();
		await sleep( 500 );
		t.check( id, 'its own color stays when only Normal is set', 'rgb(18, 52, 86)' === await css( p, id, A, 'backgroundColor' ), await css( p, id, A, 'backgroundColor' ) );
		await p.locator( sel( id, B ) ).hover();
		await sleep( 500 );
		t.check( id, 'its own hover color', 'rgb(0, 255, 0)' === await css( p, id, B, 'backgroundColor' ) && 'rgb(0, 0, 0)' === await css( p, id, B, 'color' ) );
	}

	t.check( 'both', 'colors, text, padding, corners, height', 'rgb(170, 0, 0)' === await css( p, 'dbboth1', A, 'backgroundColor' ) && 'rgb(0, 0, 170)' === await css( p, 'dbboth1', B, 'backgroundColor' ) && '27px' === await css( p, 'dbboth1', A, 'fontSize' ) && '27px' === await css( p, 'dbboth1', B, 'fontSize' ) && '8px' === await css( p, 'dbboth1', B, 'paddingLeft' ) && '4px' === await css( p, 'dbboth1', A, 'borderTopLeftRadius' ) && near( ( await rect( p, 'dbboth1', A ) ).height, 90 ), await p.locator( sel( 'dbboth1', A ) ).evaluate( ( e ) => [ 'backgroundColor', 'fontSize', 'paddingLeft', 'borderTopLeftRadius', 'height' ].map( ( n ) => getComputedStyle( e )[ n ] ) ) );

	const notes = await p.locator( sel( 'dbnote1', '.rf-db' ) ).evaluate( ( e ) => [ ...e.querySelectorAll( '.rf-db__note, .rf-db__label' ) ].map( ( n ) => [ n.textContent, Math.round( n.getBoundingClientRect().y ) ] ) );
	t.check( 'small text', 'above one and below the other', 4 === notes.length && 'Open until' === notes[ 0 ][ 0 ] && notes[ 0 ][ 1 ] < notes[ 1 ][ 1 ] && 'See the menu' === notes[ 2 ][ 0 ] && notes[ 2 ][ 1 ] < notes[ 3 ][ 1 ], notes );
	t.check( 'link', 'address and new tab', '_blank /table noopener' === await p.locator( sel( 'dbnote1', A ) ).evaluate( ( e ) => [ e.target, e.getAttribute( 'href' ), e.rel ].join( ' ' ) ) );
	t.check( 'empty', 'one button alone keeps no gap and no line', 1 === await p.locator( sel( 'dbempty', '.refraction-button' ) ).count() && ! await p.locator( sel( 'dbempty', '.rf-db__mid' ) ).count() );
	t.check( 'box', 'background, padding, corners', 'rgb(238, 238, 238)' === await css( p, 'dbboxed', '.rf-db__row', 'backgroundColor' ) && '11px' === await css( p, 'dbboxed', '.rf-db__row', 'paddingTop' ) && '9px' === await css( p, 'dbboxed', '.rf-db__row', 'borderTopLeftRadius' ) );

	// Hovers of the pair.
	const over = async ( id, which = B ) => {
		await p.locator( sel( id, which ) ).hover();
		await sleep( 600 );
	};
	await over( 'dbgrow1' );
	t.check( 'hover together', 'one grows, the other gives way', num( await css( p, 'dbgrow1', '.is-2', 'scale' ) ) > 1 && num( await css( p, 'dbgrow1', '.is-1', 'scale' ) ) < 1 );
	await over( 'dbdim01' );
	t.check( 'hover together', 'the other fades', num( await css( p, 'dbdim01', '.is-1', 'opacity' ) ) < 0.8 && '1' === await css( p, 'dbdim01', '.is-2', 'opacity' ) );
	await over( 'dbpart1' );
	t.check( 'hover together', 'they move apart', num( await css( p, 'dbpart1', '.is-1', 'translate' ) ) < 0 && num( await css( p, 'dbpart1', '.is-2', 'translate' ) ) > 0 );
	await over( 'dbswap1' );
	t.check( 'hover together', 'colors trade places', 'rgb(0, 0, 170)' === await css( p, 'dbswap1', A, 'backgroundColor' ), await css( p, 'dbswap1', A, 'backgroundColor' ) );
	await over( 'dbslide' );
	const thumb = await rect( p, 'dbslide', '.rf-db__thumb' );
	[ a, b ] = await pair( 'dbslide' );
	t.check( 'slide', 'the highlight goes to the button pointed at', near( thumb.x, b.x, 2 ) && near( thumb.width, b.width, 2 ), [ thumb, b ] );
	await p.mouse.move( 1, 1 );
	await sleep( 700 );
	t.check( 'slide', 'and back to where it rests', near( ( await rect( p, 'dbslide', '.rf-db__thumb' ) ).x, a.x, 2 ) );
	await over( 'dblight', A );
	t.check( 'light', 'knows where the pointer is', /px/.test( await p.locator( sel( 'dblight', A ) ).evaluate( ( e ) => e.style.getPropertyValue( '--rf-db-x' ) ) ) );
	t.check( 'button', 'Hover Animation of the Button widget', await p.locator( sel( 'dbhover', A ) ).evaluate( ( e ) => e.classList.contains( 'refraction-animation-grow' ) ) );

	// The keyboard.
	await p.locator( sel( 'dbslant', A ) ).focus();
	await p.keyboard.press( 'Shift+Tab' );
	await p.keyboard.press( 'Tab' );
	t.check( 'keyboard', 'focus shows inside a cut button', 'solid' === await css( p, 'dbslant', A, 'outlineStyle' ) && num( await css( p, 'dbslant', A, 'outlineOffset' ) ) < 0 );

	// Right to left: the slanted side of the first button changes.
	const ltr = await css( p, 'dbslant', A, 'clipPath' );
	await p.evaluate( () => {
		document.documentElement.dir = 'rtl';
	} );
	await sleep( 200 );
	[ a, b ] = await pair( 'dbslant' );
	t.check( 'right to left', 'the first is on the right and its cut on the left', a.x > b.x && ltr !== await css( p, 'dbslant', A, 'clipPath' ), [ a, b ] );
	await p.locator( sel( 'dbslant' ) ).screenshot( { path: `${ SHOTS }/rtl.png` } );
	[ a, b ] = await pair( 'dbslanv' );
	t.check( 'stacked', 'one above the other, as wide as each other', b.y > a.y && b.y - a.bottom < 8 && near( a.width, b.width ), [ a, b ] );

	// ------------------------------------------------------------------ phone and tablet
	for ( const [ name, page, width ] of [ [ 'looks', looks, 390 ], [ 'settings', other, 390 ], [ 'looks', looks, 820 ] ] ) {
		p = await t.site( page, { viewport: { width, height: 844 }, hasTouch: true, isMobile: true } );
		await sleep( 700 );
		const facts = await p.evaluate( () => ( {
			wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
			out: [ ...document.querySelectorAll( '.rf-db .refraction-button' ) ].filter( ( e ) => e.getBoundingClientRect().right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2 ).map( ( e ) => e.closest( '.refraction-element' ).dataset.id ),
			low: [ ...document.querySelectorAll( '.rf-db .refraction-button' ) ].filter( ( e ) => e.getBoundingClientRect().height < 43.5 ).map( ( e ) => e.closest( '.refraction-element' ).dataset.id + e.getBoundingClientRect().height ),
		} ) );
		// After measuring: a full-page picture turns the phone's touch screen off.
		await p.screenshot( { path: `${ SHOTS }/${ name }-${ width }.png`, fullPage: true } );
		t.check( `${ width } px`, `${ name }: fits, 44 px to tap`, facts.wide <= 0 && ! facts.out.length && ! facts.low.length, facts );

		if ( 'settings' === name ) {
			[ a, b ] = await pair( 'dbstack', p );
			t.check( 'phone', 'stacked, full width, the second first', b.y < a.y && near( a.width, 350, 2 ) && near( b.width, 350, 2 ), [ a, b ] );
		}
	}

	// ------------------------------------------------------------------ less motion
	p = await t.site( other, { reducedMotion: 'reduce' } );
	await sleep( 600 );
	await over.call( null, 'dbgrow1' ).catch( () => {} );
	await p.locator( sel( 'dbgrow1', B ) ).hover();
	t.check( 'less motion', 'nothing grows or glides', 'none' === await css( p, 'dbgrow1', '.is-2', 'scale' ) && '0s' === ( await css( p, 'dbgrow1', B, 'transitionDuration' ) ).split( ',' )[ 0 ] );

	// ------------------------------------------------------------------ Edit Mode
	const plain = t.page( [ box( 'dbbox03', [ widget( 'dbedit1', TYPE ) ], { padding: dim( 60 ) } ) ] );
	const e = await t.editor( plain );
	const f = e.frame;
	t.check( 'Edit Mode', 'a new one shows two buttons', 2 === await f.locator( sel( 'dbedit1', '.refraction-button' ) ).count() );

	for ( const look of [ 'slant', 'slide', 'gradient', 'round' ] ) {
		await e.set( 'dbedit1', { look } );
		t.check( 'Edit Mode', `look ${ look } shows at once`, 1 === await f.locator( sel( 'dbedit1', `.rf-db--${ look }` ) ).count() );
	}

	await e.set( 'dbedit1', { look: 'slide' } );
	t.check( 'Edit Mode', 'the highlight stands under its button', near( ( await rect( f, 'dbedit1', '.rf-db__thumb' ) ).width, ( await rect( f, 'dbedit1', A ) ).width, 2 ) );
	await e.set( 'dbedit1', { look: 'joined' } );
	await e.open( 'dbedit1' );
	await f.evaluate( () => {
		document.querySelector( '.refraction-element-dbedit1 .rf-db' ).dataset.same = '1';
	} );
	const field = e.p.locator( '.refraction-control-btn_text input' );

	if ( ! await field.isVisible() ) {
		await e.p.locator( '.refraction-control-section_button, .refraction-control-btn_section_button' ).first().click();
		await sleep( 400 );
	}

	await field.fill( 'Typed live' );
	await sleep( 900 );
	t.check( 'Edit Mode', 'typed words show without drawing the widget again', /Typed live/.test( await f.locator( sel( 'dbedit1', A ) ).innerText() ) && '1' === await f.locator( sel( 'dbedit1', '.rf-db' ) ).getAttribute( 'data-same' ) );
	await e.set( 'dbedit1', { main_color: '#AA0000', direction: 'column', between: 'text', between_text: 'or else', hover_pair: 'dim' } );
	[ a, b ] = [ await rect( f, 'dbedit1', A ), await rect( f, 'dbedit1', B ) ];
	t.check( 'Edit Mode', 'color, stacked, a word between', 'rgb(170, 0, 0)' === await css( f, 'dbedit1', A, 'backgroundColor' ) && b.y > a.y && 'or else' === await f.locator( sel( 'dbedit1', '.rf-db__badge' ) ).innerText(), [ a, b ] );
	await f.locator( sel( 'dbedit1', A ) ).hover();
	await sleep( 600 );
	t.check( 'Edit Mode', 'hover together plays', num( await css( f, 'dbedit1', '.is-2', 'opacity' ) ) < 0.8 );
	await e.open( 'dbedit1', 'style' );
	await t.shot( e.p, 'edit-mode' );
} );

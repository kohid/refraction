#!/usr/bin/env node
/**
 * Floating Container and Device Showcase: an item's own Floating (0.236.0). SQLite test site, Chromium.
 * On the site: item 1 follows the widget (bob), item 2 is still, item 3 goes side to side on its own distance; on a
 * phone item 3 has its own choice; a still widget can have one item that floats; less motion keeps all still.
 * In Edit Mode: changed in the item's row, it shows at once, and a widget without own motions prints nothing extra.
 *
 * Usage: node scripts/check-item-float.mjs --site DIR --port N [--shots DIR]
 */
import { kit, box, widget, px, dim, sleep } from './lib/page-check.mjs';

const t = kit( 'item-float' );
const card = ( n ) => box( `ifcard${ n }`, [ widget( `ifhead${ n }`, 'heading', { title: `Card ${ n }` } ) ], { content_width: 'full', width: px( 220 ), padding: dim( 20 ), position: 'absolute', _offset_x: { unit: '%', size: 5 + ( 30 * ( n - 1 ) ) }, _offset_y: { unit: '%', size: 20 }, background_background: 'classic', background_color: '#eef1f6' } );
const floats = ( id, settings, rows ) => widget( id, 'refraction-floating-container', { float: 'bob', float_tilt: px( 0 ), ...settings, items: rows.map( ( row, i ) => ( { _id: `${ id }${ i }`, item_title: `Item ${ i + 1 }`, ...row } ) ) }, rows.map( ( _, i ) => card( i + 1 ) ) );
const OWN = [ {}, { item_float: 'none' }, { item_float: 'sway', item_float_distance: px( 40 ), item_float_tilt: px( 0 ), item_float_duration: px( 2 ), item_float_mobile: 'none' } ];

/** How far each item went on each axis in a while. */
const moved = ( frame, ms = 1800 ) => frame.evaluate( async ( wait ) => {
	const items = [ ...document.querySelectorAll( '.rf-fc > .e-con' ) ];
	const seen = items.map( () => ( { x: [], y: [] } ) );
	const end = performance.now() + wait;
	while ( performance.now() < end ) {
		items.forEach( ( el, i ) => [ 'x', 'y' ].forEach( ( a ) => seen[ i ][ a ].push( parseFloat( el.style.getPropertyValue( '--rf-fc-' + a ) ) || 0 ) ) );
		await new Promise( ( r ) => setTimeout( r, 40 ) );
	}
	const far = ( list ) => Math.round( Math.max( ...list ) - Math.min( ...list ) );
	return seen.map( ( s ) => ( { x: far( s.x ), y: far( s.y ) } ) );
}, ms );

await t.run( async () => {
	const mixed = t.page( [ box( 'iftop', [ floats( 'ifmix', {}, OWN ) ] ) ] );
	const still = t.page( [ box( 'iftop', [ floats( 'ifstl', { float: '' }, [ {}, { item_float: 'bob' }, {} ] ) ] ) ] );
	const plain = t.page( [ box( 'iftop', [ floats( 'ifpln', {}, [ {}, {}, {} ] ) ] ) ] );

	const [ desk, phone, calm, one, none ] = await Promise.all( [
		t.site( mixed ), t.site( mixed, { viewport: { width: 390, height: 844 } } ), t.site( mixed, { reducedMotion: 'reduce' } ), t.site( still ), t.site( plain ),
	] );
	await sleep( 800 );
	const [ d, m, c, o ] = await Promise.all( [ desk, phone, calm, one ].map( ( p ) => moved( p ) ) );

	t.check( 'site', 'an item without its own follows the widget (up and down)', d[ 0 ].y > 2 && 0 === d[ 0 ].x, d );
	t.check( 'site', 'None (still) keeps one item still', 0 === d[ 1 ].x && 0 === d[ 1 ].y, d );
	t.check( 'site', 'its own motion, distance and time', d[ 2 ].x > 50 && 0 === d[ 2 ].y, d );
	t.check( 'phone', 'an item has its own choice for the phone', 0 === m[ 2 ].x && 0 === m[ 2 ].y && m[ 0 ].y > 2, m );
	t.check( 'site', 'less motion: all still', c.every( ( i ) => ! i.x && ! i.y ), c );
	t.check( 'site', 'a still widget can have one item that floats', o[ 1 ].y > 2 && ! o[ 0 ].y && ! o[ 2 ].y, o );
	t.check( 'site', 'no own motions: nothing extra in the page', await none.evaluate( () => ! document.querySelector( '.rf-fc' ).hasAttribute( 'data-own-floats' ) ) );
	await t.shot( desk, 'desktop' );

	const e = await t.editor( plain );
	const row = ( index, settings ) => e.p.evaluate( ( [ i, s ] ) => {
		$e.run( 'document/elements/settings', { container: refraction.getContainer( 'ifpln' ).repeaters.items.children[ i ], settings: s } );
	}, [ index, settings ] );
	await row( 1, { item_float: 'none' } );
	await row( 2, { item_float: 'sway', item_float_distance: px( 40 ), item_float_tilt: px( 0 ), item_float_duration: px( 2 ) } );
	await sleep( 900 );
	const live = await moved( e.frame );
	t.check( 'editor', 'an own motion shows at once', live[ 0 ].y > 2 && ! live[ 1 ].y && live[ 2 ].x > 50 && ! live[ 2 ].y, live );
	await row( 2, { item_float: '' } );
	await sleep( 900 );
	const back = await moved( e.frame );
	t.check( 'editor', 'As the other items takes it back', back[ 2 ].y > 2 && ! back[ 2 ].x, back );

	await e.open( 'ifpln' );
	await e.p.evaluate( () => [ ...document.querySelectorAll( '.refraction-control-items .refraction-repeater-row-item-title' ) ][ 1 ].click() );
	await sleep( 800 );
	const shown = await e.p.evaluate( () => [ ...document.querySelectorAll( '.refraction-repeater-row-controls.editable .refraction-control' ) ].filter( ( el ) => el.offsetHeight ).map( ( el ) => ( el.className.match( /refraction-control-(item_float\w*)/ ) || [] )[ 1 ] ).filter( Boolean ) );
	t.check( 'editor', 'the settings are in the item\'s row; sizes only for a motion of its own', shown.includes( 'item_float' ) && ! shown.includes( 'item_float_distance' ), shown );
	await t.shot( e.p, 'editor' );
} );

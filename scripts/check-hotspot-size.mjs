#!/usr/bin/env node
/**
 * Hotspot: Style > Image, the picture's width and height (0.236.0). SQLite test site, Chromium.
 * Untouched, it is as wide as its place. Width, Height, Object Fit and Alignment per screen size; the markers stay at
 * their share of the picture; a width wider than the phone does not pass its edge; the same in Edit Mode at once.
 *
 * Usage: node scripts/check-hotspot-size.mjs --site DIR --port N [--shots DIR]
 */
import { kit, box, widget, px, sleep } from './lib/page-check.mjs';

const t = kit( 'hotspot-size' );
const spot = ( id, x, y ) => ( { _id: id, label: id, marker_text: '1', tooltip: 'Text', side: 'top', x: { unit: '%', size: x }, y: { unit: '%', size: y } } );
const hotspot = ( id, settings = {} ) => widget( id, 'refraction-hotspot', { image: { url: `${ t.base }/wp-content/plugins/refraction/assets/images/placeholder.png`, id: '' }, hotspots: [ spot( 'hzone', 25, 50 ), spot( 'hztwo', 80, 20 ) ], ...settings } );

const read = ( frame, id ) => frame.evaluate( ( i ) => {
	const root = document.querySelector( `.refraction-element-${ i }` );
	const img = root.querySelector( '.refraction-hotspot__image img' );
	const r = img.getBoundingClientRect();
	const w = root.getBoundingClientRect();
	return {
		w: Math.round( r.width ), h: Math.round( r.height ), fit: getComputedStyle( img ).objectFit,
		left: Math.round( r.left - w.left ), right: Math.round( w.right - r.right ), wide: document.documentElement.scrollWidth - innerWidth,
		marks: [ ...root.querySelectorAll( '.refraction-hotspot__marker' ) ].map( ( m ) => {
			const b = m.getBoundingClientRect();
			return [ Math.round( 100 * ( b.left + ( b.width / 2 ) - r.left ) / r.width ), Math.round( 100 * ( b.top + ( b.height / 2 ) - r.top ) / r.height ) ];
		} ),
	};
}, id );
const placed = ( s ) => 2 === s.marks.length && [ [ 25, 50 ], [ 80, 20 ] ].every( ( [ x, y ], i ) => Math.abs( s.marks[ i ][ 0 ] - x ) <= 1 && Math.abs( s.marks[ i ][ 1 ] - y ) <= 1 );

await t.run( async () => {
	const sized = { image_width: px( 600 ), image_height: px( 260 ), image_align: 'center', image_height_mobile: px( 180 ), image_align_mobile: 'left', image_width_mobile: { unit: '%', size: 80 } };
	const id = t.page( [ box( 'hztop', [ hotspot( 'hzold' ), hotspot( 'hznew', sized ), hotspot( 'hzbig', { image_width: px( 900 ) } ) ] ) ] );
	const [ desk, phone ] = await Promise.all( [ t.site( id ), t.site( id, { viewport: { width: 390, height: 844 } } ) ] );
	const [ old, now, mNow, mBig ] = await Promise.all( [ read( desk, 'hzold' ), read( desk, 'hznew' ), read( phone, 'hznew' ), read( phone, 'hzbig' ) ] );

	t.check( 'site', 'untouched: as wide as its place, its own shape', 0 === old.left && 0 === old.right && placed( old ), old );
	t.check( 'site', 'its own width and height', 600 === now.w && 260 === now.h, now );
	t.check( 'site', 'never stretched: cover', 'cover' === now.fit, now );
	t.check( 'site', 'in the middle', Math.abs( now.left - now.right ) <= 1 && now.left > 50, now );
	t.check( 'site', 'the markers keep their share of the picture', placed( now ), now );
	t.check( 'phone', 'its own size and place', 180 === mNow.h && 0 === mNow.left && mNow.right > 50 && placed( mNow ), mNow );
	t.check( 'phone', 'a wide one stays on the screen', mBig.w <= 390 && mBig.wide <= 0, mBig );
	await Promise.all( [ t.shot( desk, 'desktop' ), t.shot( phone, 'phone' ) ] );

	const e = await t.editor( id );
	await e.set( 'hzold', { image_width: px( 500 ), image_height: px( 300 ), image_fit: 'contain', image_align: 'right' } );
	await sleep( 500 );
	const live = await read( e.frame, 'hzold' );
	t.check( 'editor', 'shows at once', 500 === live.w && 300 === live.h && 'contain' === live.fit && 0 === live.right && live.left > 50 && placed( live ), live );
	await e.open( 'hzold', 'style' );
	t.check( 'editor', 'the settings are in Style > Image', await e.p.evaluate( () => !! document.querySelector( '.refraction-control-section_picture_style' ) ) );
	await t.shot( e.p, 'editor' );
} );

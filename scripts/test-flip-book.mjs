#!/usr/bin/env node
/** The sums behind the Flip Book (modules/flip-book/assets/js/frontend/book-sums.js). Usage: node scripts/test-flip-book.mjs */
import { BLANK, facesOf, stopsOf, stopOf, seenAt, isStiff, isBoard, foldOf, askedPage, dragShare } from '../modules/flip-book/assets/js/frontend/book-sums.js';

let pass = 0;
let fail = 0;
const is = ( name, got, want ) => {
	const ok = JSON.stringify( got ) === JSON.stringify( want );
	if ( ok ) {
		pass++;
	} else {
		fail++;
		console.log( `FAIL ${ name }: ${ JSON.stringify( got ) } is not ${ JSON.stringify( want ) }` );
	}
};
const near = ( a, b ) => Math.abs( a - b ) < 0.01;

// Which page is on which side of which leaf.
is( 'even pages are printed as they are', facesOf( 6, false ), [ 0, 1, 2, 3, 4, 5 ] );
is( 'odd pages: a blank one before the back cover', facesOf( 5, false ), [ 0, 1, 2, 3, BLANK, 4 ] );
is( 'one page: a blank back', facesOf( 1, false ), [ 0, BLANK ] );
is( 'no pages', [ facesOf( 0, false ), stopsOf( [], false ) ], [ [], 0 ] );
is( 'one page at a time never needs a blank', facesOf( 5, true ), [ 0, 1, 2, 3, 4 ] );
is( 'places to stop', [ stopsOf( facesOf( 6, false ), false ), stopsOf( facesOf( 5, false ), false ), stopsOf( facesOf( 6, true ), true ) ], [ 4, 4, 6 ] );
is( 'where each page is seen', [ 0, 1, 2, 3, 4, 5 ].map( ( i ) => stopOf( facesOf( 6, false ), i, false ) ), [ 0, 1, 1, 2, 2, 3 ] );
is( 'the back cover of an odd book', stopOf( facesOf( 5, false ), 4, false ), 3 );
is( 'a page that is not there', [ stopOf( facesOf( 6, false ), 99, false ), stopOf( facesOf( 6, false ), -4, false ) ], [ 3, 0 ] );
is( 'what is seen at each place', [ 0, 1, 2, 3 ].map( ( at ) => seenAt( facesOf( 6, false ), at, false ) ), [ [ 0 ], [ 1, 2 ], [ 3, 4 ], [ 5 ] ] );
is( 'a blank page is not counted as seen', seenAt( facesOf( 5, false ), 2, false ), [ 3 ] );
is( 'one at a time', seenAt( facesOf( 6, true ), 4, true ), [ 4 ] );

// Stiff and soft.
is( 'hardcover: the first and last leaf are boards', [ 0, 1, 2 ].map( ( l ) => isStiff( 'hard', l, 4, false ) ), [ true, false, true ] );
is( 'hardcover, one at a time: to and from the covers', [ 0, 1, 2, 3, 4 ].map( ( l ) => isStiff( 'hard', l, 6, true ) ), [ true, false, false, false, true ] );
is( 'magazine is all soft, rings all stiff', [ isStiff( 'soft', 0, 4, false ), isStiff( 'ring', 1, 4, false ) ], [ false, true ] );
is( 'pages glued on the boards', [ 0, 1, 2, 3, 4, 5 ].map( ( f ) => isBoard( 'hard', f, 6, false ) ), [ true, true, false, false, true, true ] );
is( 'no boards for a magazine or one page', [ isBoard( 'soft', 0, 6, false ), isBoard( 'hard', 0, 6, true ) ], [ false, false ] );

// The fold: the paper mirrored in the line halfway between the corner and the finger.
is( 'not lifted: no fold', foldOf( { w: 300, h: 400, x: 300, y: 400, corner: 1 } ), null );
const flat = foldOf( { w: 300, h: 400, x: -300, y: 400, corner: 1 } );
is( 'turned over: nothing of the front is left', flat.front.length < 3 || flat.front.every( ( p ) => p[ 0 ] < 0.01 ), true );
is( 'turned over: the back lies on the left page', [ near( flat.matrix[ 0 ], 1 ), near( flat.matrix[ 3 ], 1 ), near( flat.matrix[ 4 ], -300 ), near( flat.matrix[ 5 ], 0 ) ], [ true, true, true, true ] );
const lift = foldOf( { w: 300, h: 400, x: 180, y: 340, corner: 1 } );
const at = ( [ a, b, c, d, e, f ], x, y ) => [ ( a * x ) + ( c * y ) + e, ( b * x ) + ( d * y ) + f ];
// The corner of the back page (its lower left, seen from behind) is where the finger is.
is( 'the corner follows the finger', at( lift.matrix, 0, 400 ).map( Math.round ), [ 180, 340 ] );
is( 'the back is not stretched', near( ( lift.matrix[ 0 ] * lift.matrix[ 3 ] ) - ( lift.matrix[ 1 ] * lift.matrix[ 2 ] ), 1 ), true );
const area = ( q ) => Math.abs( q.reduce( ( sum, p, i ) => sum + ( p[ 0 ] * q[ ( i + 1 ) % q.length ][ 1 ] ) - ( q[ ( i + 1 ) % q.length ][ 0 ] * p[ 1 ] ), 0 ) / 2 );
is( 'front and flap together are one page', Math.round( area( lift.front ) + area( lift.flap ) ), 120000 );
const far = foldOf( { w: 300, h: 400, x: 0, y: -900, corner: 1 } );
is( 'paper does not tear from the spine', Math.hypot( far.point[ 0 ], far.point[ 1 ] - 400 ) <= 300.01, true );

// Addresses that open the book: #page-3 inside it, #menu-3 from anywhere on the page.
is( 'inside the book', askedPage( '#page-3', '', true ), 2 );
is( 'from outside only by its name', [ askedPage( '#page-3', 'menu', false ), askedPage( '#menu-3', 'menu', false ), askedPage( '#menu', 'menu', false ) ], [ -1, 2, 0 ] );
is( 'other addresses', [ '#', '#contact', '#page-0', '#menux-2', 'page-3' ].map( ( h ) => askedPage( h, 'menu', true ) ), [ -1, -1, -1, -1, -1 ] );
is( 'a name with odd letters', askedPage( '#my.menu-2', 'my.menu', false ), 1 );

// How far a finger has turned the page: 1 not at all, -1 all the way.
is( 'forward', [ dragShare( 1, 0, 400 ), dragShare( 1, -200, 400 ), dragShare( 1, -900, 400 ) ], [ 1, 0, -1 ] );
is( 'back', [ dragShare( -1, 0, 400 ), dragShare( -1, 400, 400 ) ], [ -1, 1 ] );

console.log( `${ pass } passed, ${ fail } failed` );
process.exit( fail ? 1 : 0 );

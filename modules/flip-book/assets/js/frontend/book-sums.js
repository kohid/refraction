/**
 * The sums behind the Flip Book, without the page: which page is on which side of which leaf, what is seen where, and
 * the shape of a folded sheet. Tested by scripts/test-flip-book.mjs.
 *
 * Words used here: a page is one of the widget's containers; a face is one side of a leaf (a page, or BLANK); a stop is
 * a place the book can lie open at.
 */

// A side of a leaf with nothing printed on it.
export const BLANK = -1;

/**
 * The faces in order. Two pages side by side need both sides of every leaf, so a book with an odd number of pages gets
 * a blank one before its back cover.
 *
 * @param {number}  count Pages.
 * @param {boolean} one   One page at a time.
 */
export function facesOf( count, one ) {
	const faces = Array.from( { length: count }, ( _, i ) => i );

	if ( ! one && count % 2 ) {
		faces.splice( Math.max( 1, count - 1 ), 0, BLANK );
	}

	return faces;
}

export function stopsOf( faces, one ) {
	if ( ! faces.length ) {
		return 0;
	}

	return one ? faces.length : ( faces.length / 2 ) + 1;
}

export function stopOf( faces, page, one ) {
	const last = stopsOf( faces, one ) - 1;

	if ( page <= 0 ) {
		return 0;
	}

	const face = faces.indexOf( page );

	return face < 0 ? last : Math.min( last, one ? face : Math.ceil( face / 2 ) );
}

// The pages seen at a stop (blank ones left out).
export function seenAt( faces, at, one ) {
	const sides = one ? [ at ] : [ ( 2 * at ) - 1, 2 * at ];

	return sides.map( ( side ) => faces[ side ] ).filter( ( page ) => page >= 0 );
}

// Whether a leaf turns as a stiff board instead of folding.
export function isStiff( look, leaf, stops, one ) {
	if ( 'ring' === look ) {
		return true;
	}

	return 'hard' === look && ( 0 === leaf || leaf === stops - 2 ) && ( one || stops > 1 );
}

// Whether a face is glued on a cover board, so it is as large as the board.
export function isBoard( look, face, faces, one ) {
	return 'hard' === look && ! one && ( face < 2 || face > faces - 3 );
}

// The part of a polygon on one side of a line through `through` across `normal`.
function cut( shape, through, normal, side ) {
	const out = [];
	const height = ( p ) => side * ( ( ( p[ 0 ] - through[ 0 ] ) * normal[ 0 ] ) + ( ( p[ 1 ] - through[ 1 ] ) * normal[ 1 ] ) );

	shape.forEach( ( a, i ) => {
		const b = shape[ ( i + 1 ) % shape.length ];
		const x = height( a );
		const y = height( b );

		if ( x >= 0 ) {
			out.push( a );
		}

		if ( ( x >= 0 ) !== ( y >= 0 ) ) {
			const t = x / ( x - y );
			out.push( [ a[ 0 ] + ( ( b[ 0 ] - a[ 0 ] ) * t ), a[ 1 ] + ( ( b[ 1 ] - a[ 1 ] ) * t ) ] );
		}
	} );

	return out;
}

// `p` held within `reach` of a point the paper is bound to.
function hold( p, x, y, reach ) {
	const d = Math.hypot( p[ 0 ] - x, p[ 1 ] - y );

	return d > reach ? [ x + ( ( p[ 0 ] - x ) * reach / d ), y + ( ( p[ 1 ] - y ) * reach / d ) ] : p;
}

/**
 * A sheet lifted by its outer corner to a point. The fold is the line halfway between the two; the lifted part is the
 * back page mirrored in it.
 *
 * @param {Object} o        The sheet.
 * @param {number} o.w      Its width; the spine is at 0.
 * @param {number} o.h      Its height.
 * @param {number} o.x      Where the corner is now.
 * @param {number} o.y
 * @param {number} o.corner 0 the top corner, 1 the bottom one.
 * @return {Object|null} Null while it lies flat. `front`: what is left of the front (polygon). `flap`: the part of the
 *                       back that shows, in the back page's own space. `matrix`: where the back page is drawn.
 */
export function foldOf( { w, h, x, y, corner } ) {
	const from = [ w, corner * h ];
	const point = hold( hold( [ x, y ], 0, from[ 1 ], w ), 0, h - from[ 1 ], Math.hypot( w, h ) );
	const pull = [ from[ 0 ] - point[ 0 ], from[ 1 ] - point[ 1 ] ];
	const length = Math.hypot( pull[ 0 ], pull[ 1 ] );

	if ( length <= 1 ) {
		return null;
	}

	const n = [ pull[ 0 ] / length, pull[ 1 ] / length ];
	const middle = [ ( from[ 0 ] + point[ 0 ] ) / 2, ( from[ 1 ] + point[ 1 ] ) / 2 ];
	const sheet = [ [ 0, 0 ], [ w, 0 ], [ w, h ], [ 0, h ] ];
	const k = ( ( middle[ 0 ] - w ) * n[ 0 ] ) + ( middle[ 1 ] * n[ 1 ] );

	return {
		point,
		length,
		normal: n,
		middle,
		front: cut( sheet, middle, n, -1 ),
		flap: cut( sheet, middle, n, 1 ).map( ( p ) => [ w - p[ 0 ], p[ 1 ] ] ),
		matrix: [ ( 2 * n[ 0 ] * n[ 0 ] ) - 1, 2 * n[ 0 ] * n[ 1 ], -2 * n[ 0 ] * n[ 1 ], 1 - ( 2 * n[ 1 ] * n[ 1 ] ), w + ( 2 * k * n[ 0 ] ), 2 * k * n[ 1 ] ],
	};
}

/**
 * The page (from 0) an address asks for, or -1: #page-3 inside the book, #name-3 or #name from anywhere.
 *
 * @param {string}  hash
 * @param {string}  name   The book's Name For Links.
 * @param {boolean} inside The link is on one of the book's pages.
 */
export function askedPage( hash, name, inside ) {
	if ( ! hash || '#' !== hash[ 0 ] ) {
		return -1;
	}

	const word = hash.slice( 1 );

	if ( name && word === name ) {
		return 0;
	}

	const [ , who, number ] = /^(.+)-(\d{1,4})$/.exec( word ) || [];

	return who && Number( number ) > 0 && ( ( name && who === name ) || ( inside && 'page' === who ) ) ? Number( number ) - 1 : -1;
}

/**
 * How far a page is turned by a finger moved `moved` px, where `room` px turn it all the way: 1 not turned, -1 turned.
 *
 * @param {number} way   1 forward, -1 back.
 * @param {number} moved
 * @param {number} room
 */
export function dragShare( way, moved, room ) {
	return Math.max( -1, Math.min( 1, way + ( 2 * moved / room ) ) );
}

// Scroll Gallery, the sums: where every picture is at a point of the scroll (no page needed, so they can be tested:
// scripts/test-scroll-gallery.mjs).
// place( move, o ) gives for each picture { x, y, s, o } from the middle of the screen: its middle (px), its size
// (1 = as set) and how much it shows. The grid's first picture also has w and h; the trio's have `inner`, the size of
// the picture inside its frame.
// o: p (0 to 1), n pictures, W and H of the screen, w and h of a picture, gap, ring (1 = as wide as the screen), turn
// (degrees, empty = as the movement has it), dir (1 or -1), leave (orbit), box (the text: w, h and its middle, x and y).
const clamp = ( v, min = 0, max = 1 ) => Math.min( max, Math.max( min, v ) );
const ease = ( t ) => t * t * ( 3 - ( 2 * t ) );
const mix = ( a, b, t ) => a + ( ( b - a ) * t );
const rad = ( deg ) => deg * Math.PI / 180;

/**
 * What each movement brings: how far the pictures turn, how much of a screen before the gallery is in place it begins,
 * where it is shown while somebody works on it, and when the text shows.
 */
export const MOVES = {
	gather: { turn: 150, lead: 0.5, rest: 1, text: 'always' },
	grid: { turn: 0, lead: 0, rest: 1, text: 'end' },
	orbit: { turn: 270, lead: 0, rest: 0.15, text: 'always' },
	diagonal: { turn: 0, lead: 0, rest: 0.5, text: 'always' },
	trio: { turn: 0, lead: 0.7, rest: 1, text: 'always' },
};

// How far from the middle the ring is at an angle: an oval as wide as set, that goes round the text.
function ring( o, angle ) {
	const cos = Math.max( 1e-6, Math.abs( Math.cos( angle ) ) );
	const sin = Math.max( 1e-6, Math.abs( Math.sin( angle ) ) );
	// Up to the screen's own size every picture stays whole on it; a wider ring is cut by its edges.
	const far = ( screen, picture ) => Math.min( o.ring * screen / 2, Math.max( 1, ( screen - picture - o.gap ) / 2 ) * Math.max( 1, o.ring ) );
	const oval = 1 / Math.hypot( cos / far( o.W, o.w ), sin / far( o.H, o.h ) );
	const text = Math.min( sideOf( o ) / cos, ( ( ( o.box.h + o.h ) / 2 ) + o.gap ) / sin );

	// Close to the bigger of the two, without a corner.
	return Math.pow( Math.pow( oval, 16 ) + Math.pow( text, 16 ), 1 / 16 );
}

const sideOf = ( o ) => ( ( o.box.w + o.w ) / 2 ) + o.gap;

// Just outside the screen, at an angle.
const outside = ( o, angle ) => Math.min(
	( ( o.W + o.w ) / 2 ) / Math.max( 1e-6, Math.abs( Math.cos( angle ) ) ),
	( ( o.H + o.h ) / 2 ) / Math.max( 1e-6, Math.abs( Math.sin( angle ) ) ),
);

// Points at the same distance from each other along the ring, between two angles.
function along( o, from, to, count, closed ) {
	const steps = 240;
	const marks = [ 0 ];
	const at = ( i ) => mix( from, to, i / steps );
	const spot = ( a ) => [ ring( o, a ) * Math.cos( a ), ring( o, a ) * Math.sin( a ) ];

	for ( let i = 1; i <= steps; i++ ) {
		const [ a, b ] = [ spot( at( i - 1 ) ), spot( at( i ) ) ];
		marks.push( marks[ i - 1 ] + Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ) );
	}

	return Array.from( { length: count }, ( unused, k ) => {
		const open = 1 === count ? 0.5 : k / ( count - 1 );
		const share = closed ? k / count : open;
		const want = share * marks[ steps ];

		return at( marks.findIndex( ( mark ) => mark >= want - 1e-6 ) );
	} );
}

// Where the pictures end round the text. Where the text is as wide as the screen: above and below it.
function seats( o ) {
	if ( sideOf( o ) <= o.W / 2 ) {
		return along( o, -Math.PI / 2, Math.PI * 1.5, o.n, true );
	}

	const reach = Math.max( 0, ( o.W - o.w ) / 2 );
	let open = 0;

	// How far from straight up a picture can go and still be whole on the screen.
	while ( open < 1.5 && ring( o, ( Math.PI / 2 ) + open ) * Math.sin( open ) < reach ) {
		open += 0.01;
	}

	const top = Math.ceil( o.n / 2 );

	return [
		...along( o, ( -Math.PI / 2 ) - open, ( -Math.PI / 2 ) + open, top ),
		...along( o, ( Math.PI / 2 ) - open, ( Math.PI / 2 ) + open, o.n - top ),
	];
}

const polar = ( o, angle, r ) => ( { x: r * Math.cos( angle ), y: o.box.y + ( r * Math.sin( angle ) ) } );

function gather( o ) {
	return seats( o ).map( ( seat, i ) => {
		const q = ease( clamp( ( o.p - ( 0.3 * i / o.n ) ) / 0.7 ) );
		const first = seat - ( o.dir * rad( o.turn ) );
		const angle = mix( first, seat, q );
		const r = ring( o, angle ) + ( Math.max( 0, outside( o, first ) + Math.abs( o.box.y ) - ring( o, first ) ) * ( 1 - q ) );

		return { ...polar( o, angle, r ), s: mix( 0.7, 1, q ), o: 1 };
	} );
}

function orbit( o ) {
	return Array.from( { length: o.n }, ( unused, i ) => {
		const angle = ( -Math.PI / 2 ) + ( Math.PI * 2 * i / o.n ) + ( o.dir * rad( o.turn ) * o.p );
		const gone = o.leave ? ease( clamp( ( o.p - 0.3 - ( 0.55 * i / Math.max( 1, o.n - 1 ) ) ) / 0.15 ) ) : 0;

		return { ...polar( o, angle, ring( o, angle ) ), s: mix( 1, 0.4, gone ), o: 1 - gone };
	} );
}

// The places round the middle one, the nearest first.
function cells( count ) {
	const list = [];

	for ( let size = 1; list.length < count; size++ ) {
		list.length = 0;
		for ( let row = -size; row <= size; row++ ) {
			for ( let col = -size - 1; col <= size + 1; col++ ) {
				if ( row || col ) {
					list.push( [ col, row ] );
				}
			}
		}
	}

	const far = ( [ col, row ] ) => Math.hypot( col, row * 1.2 );

	return list.sort( ( a, b ) => far( a ) - far( b ) ).slice( 0, count );
}

function grid( o ) {
	const q = ease( o.p );
	const big = { w: mix( o.w, o.W, q ), h: mix( o.h, o.H, q ) };
	const push = ( n, size, side ) => Math.sign( n ) * ( ( big[ side ] / 2 ) + o.gap + ( size / 2 ) + ( ( Math.abs( n ) - 1 ) * ( size + o.gap ) ) );

	return [
		{ x: 0, y: 0, s: 1, o: 1, e: q, ...big },
		...cells( o.n - 1 ).map( ( [ col, row ] ) => ( { x: push( col, o.w, 'w' ), y: push( row, o.h, 'h' ), s: 1, o: 1 } ) ),
	];
}

// How many pictures of the row are past the middle when it begins, and still to come when it ends.
const insetOf = ( o ) => clamp( ( ( o.W - o.w - o.gap ) / 2 ) / ( o.w + o.gap ), 0, Math.min( 1, Math.max( 0, ( o.n - 2 ) / 2 ) ) );

// Where in the movement a picture of the row is in the middle.
export const middleOf = ( i, o ) => clamp( ( i - insetOf( o ) ) / Math.max( 0.01, o.n - 1 - ( 2 * insetOf( o ) ) ) );

function diagonal( o ) {
	const slope = o.dir * Math.tan( Math.atan( o.H / o.W ) * ( o.H > o.W ? 0.6 : 0.8 ) );
	const step = o.w + o.gap;
	const size = ( x ) => mix( 1, 0.78, Math.min( 1, Math.abs( x ) / step ) );
	const side = Math.sign( o.box.y );
	let over = 0;

	// The line moves away from a text above or below the middle, as far as a picture would be on it.
	if ( side ) {
		const edge = Math.abs( o.box.y ) - ( o.box.h / 2 ) - o.gap;
		const reach = ( o.box.w + o.w ) / 2;

		for ( let x = o.box.x - reach; x <= o.box.x + reach; x += reach / 40 ) {
			if ( Math.abs( x - o.box.x ) < ( o.box.w + ( o.w * size( x ) ) ) / 2 ) {
				over = Math.max( over, ( side * x * slope ) + ( o.h * size( x ) / 2 ) - edge );
			}
		}
	}

	const shift = -side * Math.min( over, o.H * 0.3 );

	// Begins with the first picture at the side it comes from, whole, and the next ones after it: never an empty screen.
	const inset = insetOf( o );

	return Array.from( { length: o.n }, ( unused, i ) => {
		const x = ( i - mix( inset, o.n - 1 - inset, o.p ) ) * step;

		return { x, y: shift + ( x * slope ), s: size( x ), o: 1 };
	} );
}

function trio( o ) {
	const q = ease( o.p );
	// One is always in the middle; only two share it.
	const middle = 2 === o.n ? 0.5 : Math.floor( ( o.n - 1 ) / 2 );
	const side = 0.84;
	// The part of the screen the text leaves free.
	const edge = Math.abs( o.box.y ) > 1 ? o.box.y - ( Math.sign( o.box.y ) * ( ( o.box.h / 2 ) + o.gap ) ) : 0;
	const [ from, to ] = [ edge < 0 || o.box.y < -1 ? edge : -o.H / 2, o.box.y > 1 ? edge : o.H / 2 ];
	const room = Math.max( o.h * 0.3, to - from - o.gap );
	const fit = Math.min( 1, room / o.h );

	return Array.from( { length: o.n }, ( unused, i ) => {
		const c = i - middle;
		const far = Math.abs( c );
		const main = far < 0.5;
		const x = 2 !== o.n ? Math.sign( c ) * ( ( o.w * ( 1 + side ) / 2 ) + o.gap + ( Math.max( 0, far - 1 ) * ( ( o.w * side ) + o.gap ) ) ) : c * ( o.w + o.gap );

		return {
			x: x * fit,
			y: ( ( from + to ) / 2 ) + ( main ? 0 : mix( 0.08, 0, q ) * o.h * fit ),
			s: fit * ( main ? mix( 0.6, 1, q ) : mix( 0.7, side, q ) ),
			inner: main ? mix( 1.6, 1, q ) : mix( 1.35, 1.06, q ),
			o: 1,
		};
	} );
}

const DRAW = { gather, grid, orbit, diagonal, trio };

export function place( move, options ) {
	const name = DRAW[ move ] ? move : 'gather';
	const turn = Number.isFinite( options.turn ) ? options.turn : MOVES[ name ].turn;

	return DRAW[ name ]( { ...options, turn } );
}

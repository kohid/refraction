// Scroll Gallery, the sums: where every picture is at a point of the scroll (no page needed, so they can be tested:
// scripts/test-scroll-gallery.mjs).
// place( move, o ) gives for each picture { x, y, s, o } from the middle of the screen: its middle (px), its size
// (1 = as set) and how much it shows. The grid's first picture also has w and h; the trio's have `inner`, the size of
// the picture inside its frame.
// With `all` (Scroll Container) every one holds something to read: the grid begins whole on the screen, the trio goes on
// past each of them, and fitting() says how much smaller they must be, or that they do not fit (they move all the same then).
// o: p (0 to 1), n pictures, W and H of the screen, w and h of a picture, gap, ring (1 = as wide as the screen), turn
// (degrees, empty = as the movement has it), dir (1 or -1), leave (orbit), box (the text: w, h and its middle, x and y),
// own (the height of each, when they do not fit: one long one must not send the others away), full (the grid of containers: how tall the one that fills the screen is).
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

// The options with one's own height.
const alone = ( o, i ) => ( o.own ? { ...o, h: o.own[ i ] ?? o.h } : o );

const polar = ( o, angle, r ) => ( { x: r * Math.cos( angle ), y: o.box.y + ( r * Math.sin( angle ) ) } );

function gather( o ) {
	return seats( o ).map( ( seat, i ) => {
		const q = ease( clamp( ( o.p - ( 0.3 * i / o.n ) ) / 0.7 ) );
		const first = seat - ( o.dir * rad( o.turn ) );
		const angle = mix( first, seat, q );
		const me = alone( o, i );
		const r = ring( me, angle ) + ( Math.max( 0, outside( me, first ) + Math.abs( o.box.y ) - ring( me, first ) ) * ( 1 - q ) );

		return { ...polar( o, angle, r ), s: mix( 0.7, 1, q ), o: 1 };
	} );
}

function orbit( o ) {
	// Containers wait longer before they leave: each has been above or below the text by then, whole on a phone too.
	const [ from, spread ] = o.all ? [ 0.45, 0.4 ] : [ 0.3, 0.55 ];

	return Array.from( { length: o.n }, ( unused, i ) => {
		const angle = ( -Math.PI / 2 ) + ( Math.PI * 2 * i / o.n ) + ( o.dir * rad( o.turn ) * o.p );
		const gone = o.leave ? ease( clamp( ( o.p - from - ( spread * i / Math.max( 1, o.n - 1 ) ) ) / 0.15 ) ) : 0;

		return { ...polar( o, angle, ring( alone( o, i ), angle ) ), s: mix( 1, 0.4, gone ), o: 1 - gone };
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
	if ( o.all ) {
		return rows( o );
	}

	const q = ease( o.p );
	const big = { w: mix( o.w, o.W, q ), h: mix( o.h, o.H, q ) };
	const push = ( n, size, side ) => Math.sign( n ) * ( ( big[ side ] / 2 ) + o.gap + ( size / 2 ) + ( ( Math.abs( n ) - 1 ) * ( size + o.gap ) ) );

	return [
		{ x: 0, y: 0, s: 1, o: 1, e: q, ...big },
		...cells( o.n - 1 ).map( ( [ col, row ] ) => ( { x: push( col, o.w, 'w' ), y: push( row, o.h, 'h' ), s: 1, o: 1 } ) ),
	];
}

// The grid of containers: full rows, whole on the screen when it begins, in as many columns as draw them biggest.
function rows( o ) {
	const q = ease( o.p );
	const [ stepX, stepY ] = [ o.w + o.gap, o.h + o.gap ];
	const plan = Array.from( { length: Math.min( 6, o.n ) }, ( unused, i ) => {
		const cols = i + 1;
		const down = Math.ceil( o.n / cols );

		return { cols, down, fit: Math.min( 1, o.W / ( ( cols * stepX ) + o.gap ), o.H / ( ( down * stepY ) + o.gap ) ) };
	} ).reduce( ( best, next ) => ( next.fit > best.fit + 0.001 || ( next.fit > best.fit - 0.001 && next.cols <= 3 ) ? next : best ) );
	const { cols, down } = plan;
	const home = { col: Math.floor( ( cols - 1 ) / 2 ), row: Math.floor( ( down - 1 ) / 2 ) };
	// The first one's own row is always full, or the only one.
	const places = Array.from( { length: o.n }, ( unused, i ) => {
		const row = Math.floor( i / cols );
		const short = row === down - 1 ? ( ( cols * down ) - o.n ) / 2 : 0;

		return { col: ( i % cols ) + short, row };
	} );
	const mine = places.findIndex( ( { col, row } ) => row === home.row && Math.floor( col ) === home.col );
	const from = places[ mine ];
	// One taller than the screen ends with its top at the top of the screen, where reading begins.
	const full = Math.max( o.H, o.full || 0 );
	const big = { w: mix( o.w, o.W, q ), h: mix( o.h, full, q ) };
	const low = q * ( full - o.H ) / 2;
	const f = mix( plan.fit, 1, q );
	// The middle of the grid in the middle of the screen, until the first one fills it.
	const shift = { x: ( from.col - ( ( cols - 1 ) / 2 ) ) * stepX * ( 1 - q ), y: ( from.row - ( ( down - 1 ) / 2 ) ) * stepY * ( 1 - q ) };
	const others = places.filter( ( unused, i ) => i !== mine ).map( ( { col, row } ) => {
		const [ right, below ] = [ col - from.col, row - from.row ];

		return {
			x: below ? right * stepX * mix( 1, 1.5, q ) : ( right * stepX ) + ( Math.sign( right ) * ( big.w - o.w ) / 2 ),
			y: ( below * stepY ) + ( Math.sign( below ) * ( big.h - o.h ) / 2 ),
		};
	} );

	return [
		{ x: shift.x * f, y: ( shift.y * f ) + low, s: f, o: 1, e: q, ...big },
		...others.map( ( { x, y } ) => ( { x: ( x + shift.x ) * f, y: ( ( y + shift.y ) * f ) + low, s: f, o: 1 } ) ),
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

const SIDE = 0.84;
// How much of the movement the trio grows in, before it goes on to the others.
const GROWN = 0.35;

// The part of the screen the trio's text leaves free, and how much smaller they are to fit in it.
function roomOf( o ) {
	const edge = Math.abs( o.box.y ) > 1 ? o.box.y - ( Math.sign( o.box.y ) * ( ( o.box.h / 2 ) + o.gap ) ) : 0;
	const [ from, to ] = [ edge < 0 || o.box.y < -1 ? edge : -o.H / 2, o.box.y > 1 ? edge : o.H / 2 ];

	// Containers stay big enough to read; what is taller than the room then begins at its top.
	const fit = Math.min( 1, Math.max( o.h * ( o.all ? 0.7 : 0.3 ), to - from - o.gap ) / o.h );

	return { from, to, fit, low: ( i ) => ( o.all ? Math.max( 0, ( alone( o, i ).h * fit ) + o.gap - ( to - from ) ) / 2 : 0 ) };
}

// The first that is in the middle when the trio goes past all of them, or -1 when they are all on the screen anyway.
function firstOf( o ) {
	const whole = ( count ) => ( ( count > 2 ? o.w * ( 1 + ( 2 * SIDE ) ) : o.w * count ) + ( ( count - 1 ) * o.gap ) ) * roomOf( o ).fit <= o.W;

	if ( ! o.all || ( o.n <= 3 && whole( o.n ) ) ) {
		return -1;
	}

	return o.n > 3 && whole( 3 ) ? 1 : 0;
}

function trio( o ) {
	const first = firstOf( o );
	const on = first < 0 ? 0 : ease( clamp( ( o.p - GROWN ) / ( 1 - GROWN ) ) );
	const q = ease( first < 0 ? o.p : clamp( o.p / GROWN ) );
	const { from, to, fit, low } = roomOf( o );
	// One is always in the middle; only two share it.
	const still = 2 === o.n ? 0.5 : Math.floor( ( o.n - 1 ) / 2 );
	const middle = first < 0 ? still : mix( first, o.n - 1 - first, on );
	const pair = 2 === o.n && first < 0;

	return Array.from( { length: o.n }, ( unused, i ) => {
		const c = i - middle;
		// 0 in the middle, 1 beside it.
		const aside = pair ? 1 : Math.min( 1, Math.abs( c ) );
		const beyond = Math.max( 0, Math.abs( c ) - 1 );
		const x = pair ? c * ( o.w + o.gap ) : Math.sign( c ) * ( ( aside * ( ( o.w * ( 1 + SIDE ) / 2 ) + o.gap ) ) + ( beyond * ( ( o.w * SIDE ) + o.gap ) ) );

		return {
			x: x * fit,
			y: ( ( from + to ) / 2 ) + low( i ) + ( aside * mix( 0.08, 0, q ) * o.h * fit ),
			s: fit * mix( mix( 0.6, 1, q ), mix( 0.7, SIDE, q ), aside ),
			inner: mix( mix( 1.6, 1, q ), mix( 1.35, 1.06, q ), aside ),
			o: 1,
		};
	} );
}

/**
 * Where in the movement one of them is best seen.
 *
 * @param {string} move
 * @param {number} i
 * @param {Object} o    The options place() takes.
 */
export function whereOf( move, i, o ) {
	if ( 'diagonal' === move ) {
		return middleOf( i, o );
	}

	if ( 'orbit' === move && o.all ) {
		const whole = ( at ) => at.o > 0.99 && Math.abs( at.x ) + ( o.w / 2 ) <= ( o.W / 2 ) + 1 && Math.abs( at.y ) + ( o.h / 2 ) <= ( o.H / 2 ) + 1;

		// The start when it is whole there; on a narrow screen the first moment it has come above or below the text.
		return Array.from( { length: 51 }, ( unused, k ) => k / 50 ).find( ( p ) => whole( place( move, { ...o, p } )[ i ] ) ) ?? 0;
	}

	const first = 'trio' === move ? firstOf( o ) : -1;

	if ( first >= 0 ) {
		const want = clamp( ( i - first ) / Math.max( 0.01, o.n - 1 - ( 2 * first ) ) );
		let on = 0;

		// The other way round of ease().
		while ( on < 1 && ease( on ) < want ) {
			on += 0.005;
		}

		return GROWN + ( ( 1 - GROWN ) * Math.min( 1, on ) );
	}

	return { gather: 1, trio: 1, orbit: 0, grid: o.all && 0 === i ? 1 : 0 }[ move ] ?? 1;
}

/**
 * How much smaller they must be drawn for each to have a moment whole on the screen, off the text and off each other:
 * 1 (as set) to 0.8, or 0 when they do not fit. Pictures (without `all`) always do.
 *
 * @param {string} move
 * @param {Object} o    The options place() takes.
 */
export function fitting( move, o ) {
	if ( ! o.all ) {
		return 1;
	}

	const apart = ( a, b, w, h ) => Math.abs( a.x - b.x ) >= w - 1 || Math.abs( a.y - b.y ) >= h - 1;

	for ( let scale = 1; scale > 0.79; scale -= 0.05 ) {
		const own = { ...o, w: o.w * scale, h: o.h * scale };
		const fits = Array.from( { length: o.n }, ( unused, i ) => i ).every( ( i ) => {
			const now = place( move, { ...own, p: whereOf( move, i, own ) } );
			const at = now[ i ];
			const [ w, h ] = [ ( at.w ?? own.w ) * at.s, ( at.h ?? own.h ) * at.s ];
			const whole = at.s * scale >= 0.7 && Math.abs( at.x ) + ( w / 2 ) <= ( o.W / 2 ) + 1 && Math.abs( at.y ) + ( h / 2 ) <= ( o.H / 2 ) + 1;
			const clear = 'grid' === move || ! o.box.w || apart( at, o.box, ( w + o.box.w ) / 2, ( h + o.box.h ) / 2 );

			return whole && clear && ( ! [ 'gather', 'orbit' ].includes( move ) || now.every( ( other, k ) => k === i || apart( at, other, w, h ) ) );
		} );

		if ( fits ) {
			return scale;
		}
	}

	return 0;
}

const DRAW = { gather, grid, orbit, diagonal, trio };

export function place( move, options ) {
	const name = DRAW[ move ] ? move : 'gather';
	const turn = Number.isFinite( options.turn ) ? options.turn : MOVES[ name ].turn;

	return DRAW[ name ]( { ...options, turn } );
}

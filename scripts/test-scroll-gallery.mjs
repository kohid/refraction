#!/usr/bin/env node
/** The sums of Scroll Gallery's five movements (modules/scroll-gallery/assets/js/frontend/poses.js): where every picture is at a point of the scroll. */
import { place, fitting, whereOf, MOVES } from '../modules/scroll-gallery/assets/js/frontend/poses.js';

let passed = 0;
let failed = 0;
const check = ( name, ok, seen = '' ) => {
	if ( ok ) {
		passed++;
	} else {
		failed++;
		console.log( `FAIL  ${ name } -- ${ JSON.stringify( seen ).slice( 0, 500 ) }` );
	}
};

const DESK = { W: 1280, H: 800, w: 210, h: 262, gap: 24, n: 7, ring: 0.8, box: { w: 480, h: 240, x: 0, y: 0 } };
const PHONE = { W: 390, H: 844, w: 125, h: 156, gap: 14, n: 6, ring: 0.84, box: { w: 300, h: 250, x: 0, y: 0 } };
const all = ( move, p, o ) => place( move, { turn: undefined, dir: 1, leave: true, ...o, p } );
const half = ( o, a ) => [ ( a.w ?? o.w ) * a.s / 2, ( a.h ?? o.h ) * a.s / 2 ];
const out = ( o, a ) => Math.abs( a.x ) - half( o, a )[ 0 ] >= ( o.W / 2 ) - 0.5 || Math.abs( a.y ) - half( o, a )[ 1 ] >= ( o.H / 2 ) - 0.5;
const over = ( o, a, b ) => Math.abs( a.x - b.x ) < half( o, a )[ 0 ] + half( o, b )[ 0 ] - 0.5 && Math.abs( a.y - b.y ) < half( o, a )[ 1 ] + half( o, b )[ 1 ] - 0.5;
const onText = ( o, a ) => a.o > 0.05 && Math.abs( a.x - o.box.x ) < half( o, a )[ 0 ] + ( o.box.w / 2 ) - 0.5 && Math.abs( a.y - o.box.y ) < half( o, a )[ 1 ] + ( o.box.h / 2 ) - 0.5;
const angle = ( a ) => Math.atan2( a.y, a.x );

check( 'five movements', 'gather,grid,orbit,diagonal,trio' === Object.keys( MOVES ).join(), Object.keys( MOVES ) );

for ( const [ name, o ] of [ [ 'desktop', DESK ], [ 'phone', PHONE ] ] ) {
	for ( const move of Object.keys( MOVES ) ) {
		for ( const n of [ 1, 2, 3, 6, 12 ] ) {
			let last;
			for ( let p = 0; p <= 1.0001; p += 0.02 ) {
				const now = all( move, Math.min( 1, p ), { ...o, n } );
				check( `${ name } ${ move } ${ n } at ${ p.toFixed( 2 ) }: a place for every picture, in numbers`, now.length === n && now.every( ( a ) => [ a.x, a.y, a.s, a.o ].every( Number.isFinite ) && a.s > 0 && a.o >= 0 && a.o <= 1 ), now );
				if ( last && 3 <= n ) {
					const jump = Math.max( ...now.map( ( a, i ) => ( a.o > 0.05 && ! out( o, a ) ? Math.hypot( a.x - last[ i ].x, a.y - last[ i ].y ) : 0 ) ) );
					check( `${ name } ${ move } ${ n } at ${ p.toFixed( 2 ) }: no jump`, jump < o.W * 0.35, jump );
				}
				last = now;
			}
		}
	}

	// Gather around: from outside the screen, round the text, never on it.
	const g0 = all( 'gather', 0, o );
	const g1 = all( 'gather', 1, o );
	check( `${ name } gather: they start outside the screen`, g0.every( ( a ) => out( o, a ) ), g0 );
	check( `${ name } gather: they end round the text, whole and not on it`, g1.every( ( a ) => 1 === a.s && 1 === a.o && ! onText( o, a ) ), g1 );
	check( `${ name } gather: none on the text on the way`, [ 0.2, 0.4, 0.6, 0.8 ].every( ( p ) => all( 'gather', p, o ).every( ( a ) => ! onText( o, a ) ) ) );
	check( `${ name } gather: they turn on the way`, Math.abs( angle( g0[ 2 ] ) - angle( g1[ 2 ] ) ) > 0.5, [ angle( g0[ 2 ] ), angle( g1[ 2 ] ) ] );
	check( `${ name } gather: most of every picture is on the screen at the end`, g1.every( ( a ) => Math.abs( a.x ) < ( o.W / 2 ) + 1 && Math.abs( a.y ) < ( o.H / 2 ) + 1 ), g1 );
	check( `${ name } gather: no picture on another at the end`, g1.every( ( a, i ) => g1.every( ( b, k ) => k <= i || ! over( o, a, b ) ) ), g1 );

	// Exploding grid.
	const e0 = all( 'grid', 0, { ...o, n: 9 } );
	const e1 = all( 'grid', 1, { ...o, n: 9 } );
	check( `${ name } grid: a grid to start, nothing on top of each other, all the time`, [ 0, 0.25, 0.5, 0.75, 1 ].every( ( p ) => {
		const now = all( 'grid', p, { ...o, n: 9 } );
		return now.every( ( a, i ) => now.every( ( b, k ) => k <= i || ! over( o, a, b ) ) );
	} ), e0 );
	check( `${ name } grid: the first is in the middle and ends as big as the screen`, 0 === e0[ 0 ].x && 0 === e0[ 0 ].y && e0[ 0 ].w === o.w && e1[ 0 ].w === o.W && e1[ 0 ].h === o.H, [ e0[ 0 ], e1[ 0 ] ] );
	check( `${ name } grid: the others are off the screen at the end`, e1.slice( 1 ).every( ( a ) => out( o, a ) ), e1 );

	// Photo orbit.
	const o0 = all( 'orbit', 0, o );
	const o5 = all( 'orbit', 0.55, o );
	check( `${ name } orbit: all there at the start, all gone at the end, one after another`, o0.every( ( a ) => 1 === a.o ) && all( 'orbit', 1, o ).every( ( a ) => 0 === a.o ) && 0 === o5[ 0 ].o && 1 === o5[ o.n - 1 ].o, o5 );
	check( `${ name } orbit: they can stay`, all( 'orbit', 1, { ...o, leave: false } ).every( ( a ) => 1 === a.o ) );
	check( `${ name } orbit: never on the text`, [ 0, 0.1, 0.2, 0.3, 0.5, 0.7 ].every( ( p ) => all( 'orbit', p, o ).every( ( a ) => ! onText( o, a ) ) ) );
	check( `${ name } orbit: the other way round`, angle( all( 'orbit', 0.1, o )[ 0 ] ) > angle( o0[ 0 ] ) && angle( all( 'orbit', 0.1, { ...o, dir: -1 } )[ 0 ] ) < angle( o0[ 0 ] ) );
	check( `${ name } orbit: how far is a setting`, Math.abs( all( 'orbit', 1, { ...o, turn: 360, leave: false } )[ 0 ].x - o0[ 0 ].x ) < 1 );

	// Diagonal.
	const d0 = all( 'diagonal', 0, o );
	const d1 = all( 'diagonal', 1, o );
	const whole = ( a ) => Math.abs( a.x ) + half( o, a )[ 0 ] <= ( o.W / 2 ) + 1;
	check( `${ name } diagonal: begins with the first at the side it comes from and ends with the last at the other, both whole`, whole( d0[ 0 ] ) && whole( d1[ o.n - 1 ] ) && d0[ 0 ].x <= 1 && d1[ o.n - 1 ].x >= -1 && d0[ 1 ].x > d0[ 0 ].x && d0[ 1 ].y > d0[ 0 ].y, [ d0, d1 ] );
	check( `${ name } diagonal: the one nearest the middle is the biggest`, [ 0, 0.4, 1 ].every( ( p ) => {
		const now = all( 'diagonal', p, o ).sort( ( a, b2 ) => Math.abs( a.x ) - Math.abs( b2.x ) );
		return now[ 0 ].s >= now[ 1 ].s && now[ 1 ].s >= now[ 2 ].s;
	} ) );
	check( `${ name } gather: whole on the screen at the end where the text leaves room`, all( 'gather', 1, { ...o, n: 6, box: { ...o.box, h: 150 } } ).every( ( a ) => Math.abs( a.x ) + half( o, a )[ 0 ] <= ( o.W / 2 ) + 1 && Math.abs( a.y ) + half( o, a )[ 1 ] <= ( o.H / 2 ) + 1 ), all( 'gather', 1, { ...o, n: 6, box: { ...o.box, h: 150 } } ) );
	check( `${ name } diagonal: none on another`, [ 0, 0.3, 0.5, 1 ].every( ( p ) => {
		const now = all( 'diagonal', p, o );
		return now.every( ( a, i ) => now.every( ( b, k ) => k <= i || ! over( o, a, b ) ) );
	} ) );
	check( `${ name } diagonal: rising instead`, all( 'diagonal', 0, { ...o, dir: -1 } )[ 1 ].y < all( 'diagonal', 0, { ...o, dir: -1 } )[ 0 ].y );

	for ( const [ corner, sx, sy, dir ] of [ [ 'bottom left', -1, 1, 1 ], [ 'top right', 1, -1, 1 ], [ 'top left', -1, -1, -1 ], [ 'bottom right', 1, 1, -1 ] ] ) {
		const big = { ...o, w: Math.round( o.w * 1.8 ), h: Math.round( o.h * 1.8 ), dir, box: { w: o.box.w, h: 170, x: sx * ( ( ( o.W - o.box.w ) / 2 ) - 30 ), y: sy * ( ( ( o.H - 170 ) / 2 ) - 50 ) } };
		const hit = Array.from( { length: 51 }, ( unused, i ) => i / 50 ).filter( ( p ) => all( 'diagonal', p, big ).some( ( a ) => onText( big, a ) ) );
		check( `${ name } diagonal: never on a text at the ${ corner }`, ! hit.length, hit );
	}

	check( `${ name } trio: one in the middle, also of an even number`, [ 3, 4, 6, 7 ].every( ( n ) => all( 'trio', 1, { ...o, n } ).some( ( a ) => Math.abs( a.x ) < 1 && 1 === a.inner ) ) );

	// Trio, text above.
	const top = { ...o, n: 3, w: o.w * 1.3, h: o.h * 1.3, box: { ...o.box, y: ( -o.H / 2 ) + ( o.box.h / 2 ) + 40 } };
	const t0 = all( 'trio', 0, top );
	const t1 = all( 'trio', 1, top );
	check( `${ name } trio: frames and pictures change size, each at its own speed`, t0[ 1 ].s < t1[ 1 ].s && t0[ 1 ].inner > t1[ 1 ].inner && t0[ 0 ].s !== t0[ 1 ].s && t0[ 0 ].inner !== t0[ 1 ].inner && t1.every( ( a ) => a.inner >= 1 ), [ t0, t1 ] );
	check( `${ name } trio: side by side, none on another or on the text`, [ 0, 0.5, 1 ].every( ( p ) => {
		const now = all( 'trio', p, top );
		return now.every( ( a, i ) => ! onText( top, a ) && now.every( ( b, k ) => k <= i || ! over( top, a, b ) ) );
	} ), t1 );
	check( `${ name } trio: the middle one is the biggest at the end and fits`, t1[ 1 ].s > t1[ 0 ].s && t1[ 1 ].y + ( top.h * t1[ 1 ].s / 2 ) <= top.H / 2, t1 );
}

// Scroll Container (0.234.0): `all` = every one holds something to read, so each has a moment whole on the screen.
for ( const [ name, o ] of [ [ 'desktop', { ...DESK, w: 217, h: 272, all: true } ], [ 'phone', { ...PHONE, all: true } ] ] ) {
	for ( const move of Object.keys( MOVES ) ) {
		for ( const n of [ 1, 2, 3, 4, 6 ] ) {
			const boxes = { trio: { ...o.box, h: 120, y: ( -o.H / 2 ) + 100 }, diagonal: { w: 200, h: 120, x: ( -o.W / 2 ) + 130, y: ( o.H / 2 ) - 90 } };
			const own = { ...o, n, dir: 1, leave: true, box: boxes[ move ] || o.box };
			const scale = fitting( move, own );
			const drawn = { ...own, w: own.w * scale, h: own.h * scale };
			check( `${ name } all, ${ move } ${ n }: they fit`, scale >= 0.8 && scale <= 1, scale );
			check( `${ name } all, ${ move } ${ n }: each has its moment, whole on the screen`, Array.from( { length: n }, ( unused, i ) => place( move, { ...drawn, p: whereOf( move, i, drawn ) } )[ i ] ).every( ( a ) => 1 === a.o && a.s >= 0.5 && Math.abs( a.x ) + half( drawn, a )[ 0 ] <= ( o.W / 2 ) + 1 && Math.abs( a.y ) + half( drawn, a )[ 1 ] <= ( o.H / 2 ) + 1 ) );
			let last;
			for ( let p = 0; p <= 1.0001; p += 0.02 ) {
				const now = place( move, { ...drawn, p: Math.min( 1, p ) } );
				check( `${ name } all, ${ move } ${ n } at ${ p.toFixed( 2 ) }: no jump, none on another`, now.every( ( a, i ) => [ a.x, a.y, a.s ].every( Number.isFinite ) && ( ! last || a.o < 0.05 || out( drawn, a ) || Math.hypot( a.x - last[ i ].x, a.y - last[ i ].y ) < o.W * 0.35 ) ) && ( [ 'gather', 'orbit' ].includes( move ) || now.every( ( a, i ) => now.every( ( b, k ) => k <= i || ! over( drawn, a, b ) ) ) ), [ last, now ] );
				last = now;
			}
		}
	}

	check( `${ name } all: too tall for the screen does not fit`, Object.keys( MOVES ).every( ( move ) => 0 === fitting( move, { ...o, dir: 1, leave: true, n: 5, h: o.H * 1.6 } ) ), Object.keys( MOVES ).map( ( move ) => fitting( move, { ...o, dir: 1, leave: true, n: 5, h: o.H * 1.6 } ) ) );
	check( `${ name } all, trio: goes past every one, the first at the start of the row and the last at its end`, place( 'trio', { ...o, n: 6, p: 1 } )[ 5 ].x < o.W / 2 && whereOf( 'trio', 1, { ...o, n: 6 } ) < whereOf( 'trio', 4, { ...o, n: 6 } ) );
	const high = { ...o, n: 5, h: o.H * 2, box: { ...o.box, h: 120, y: ( -o.H / 2 ) + 100 } };
	check( `${ name } all, trio: one taller than the screen stays big enough to read and begins under the words`, [ 0.35, 0.7, 1 ].every( ( p ) => {
		const mid = place( 'trio', { ...high, p } ).reduce( ( a, b ) => ( Math.abs( b.x ) < Math.abs( a.x ) ? b : a ) );
		return mid.s > 0.55 && mid.y - ( high.h * mid.s / 2 ) >= high.box.y + ( high.box.h / 2 );
	} ), place( 'trio', { ...high, p: 1 } ) );
	// One of them is long: the others stay where they can be seen.
	const mixed = { ...o, n: 5, dir: 1, own: [ o.H * 2, o.h, o.h, o.h, o.h ] };
	for ( const move of [ 'gather', 'orbit' ] ) {
		const [ now, usual ] = [ mixed, { ...mixed, own: undefined } ].map( ( m ) => place( move, { ...m, p: 0.9 } ).slice( 1 ) );
		check( `${ name } all, ${ move }: one long one changes nothing for the others`, now.every( ( a, i ) => a.x === usual[ i ].x && a.y === usual[ i ].y ), now );
	}
	const row = place( 'trio', { ...mixed, h: o.H * 2, box: high.box, p: 1 } ).slice( 1 );
	check( `${ name } all, trio: one long one does not push the others off the screen`, row.every( ( a ) => Math.abs( a.y ) + ( o.h * a.s / 2 ) <= ( o.H / 2 ) + 1 ), row );
	const long = place( 'grid', { ...o, n: 5, p: 1, full: o.H * 2 } );
	check( `${ name } all, grid: one taller than the screen ends from its top down, the others off the screen`, long[ 0 ].h === o.H * 2 && Math.abs( long[ 0 ].y - ( long[ 0 ].h / 2 ) + ( o.H / 2 ) ) < 1 && long.slice( 1 ).every( ( a ) => out( o, a ) ), long );
	check( `${ name }: pictures are not changed by it`, 1 === fitting( 'gather', { ...o, all: false, h: 5000 } ) );
}

console.log( `${ passed } passed, ${ failed } failed` );
process.exit( failed ? 1 : 0 );

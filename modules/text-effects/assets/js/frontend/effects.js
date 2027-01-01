import { clamp, foundIn, hill, missing, otherCase, part, slipAt, spread, steps, turn } from './sums';

/**
 * Text Effects: how each effect looks at a moment of its run.
 *
 * ms       one run, in milliseconds (a number, or from the context).
 * rest     the moment (0 to 1) the text stands readable: where a single run ends, where a repeated one waits, and what
 *          people who asked for less motion see.
 * whole    the text is not cut into letters.
 * around   drawn around the words: the punctuation after them goes inside.
 * build    adds what the effect needs, once. `size` gives the stage its width, `layout` places things, again after a resize.
 * draw     the picture at `t` (0 to 1). Effects with `path` follow the pointer `p` ({ x, y, on, past }) instead; `path` is
 *          where a pointer goes by itself.
 * press    a press starts a run from there.
 *
 * The context `c`: stage, letters ([ { el, x, y, w, h, i } ]), words (pieces), lines, w, h, em, room (the width there is),
 * list (More Words), option( name ), power (Strength), add( class, parent ), svg(), measure( el ).
 */

// Moves one piece ({ el }): x, y (px), r, sk (deg), s, sx, sy, o (opacity), a (share of the effect color), b (blur, em).
const put = ( l, { x = 0, y = 0, r = 0, sk = 0, s = 1, sx = s, sy = s, o = 1, a = 0, b = 0 } = {} ) => {
	const style = l.el.style,
		still = ! x && ! y && ! r && ! sk && 1 === sx && 1 === sy;

	style.transform = still ? '' : `translate(${ x.toFixed( 2 ) }px,${ y.toFixed( 2 ) }px) rotate(${ r.toFixed( 2 ) }deg) skewX(${ sk.toFixed( 2 ) }deg) scale(${ sx.toFixed( 3 ) },${ sy.toFixed( 3 ) })`;
	style.opacity = 1 === o ? '' : o.toFixed( 3 );
	style.filter = b > 0.004 ? `blur(${ b.toFixed( 3 ) }em)` : '';
	style.setProperty( '--rf-tfx-a', a.toFixed( 3 ) );
};

const each = ( c, draw ) => c.letters.forEach( ( l, i ) => put( l, draw( l, i, c.letters.length ) ) );

/**
 * Letters with new widths, line by line, still side by side.
 * @param {Object}   c
 * @param {number[]} scales
 * @param {Function} look   What else each letter gets.
 */
const widen = ( c, scales, look ) => c.lines.forEach( ( line ) => {
	const { x, scales: used } = spread( line.letters.map( ( l ) => l.w ), line.letters.map( ( l ) => scales[ l.i ] ), c.room );

	line.letters.forEach( ( l, k ) => put( l, { x: x[ k ], sx: used[ k ], ...look( l, used[ k ] ) } ) );
} );

const box = ( el, { x, y, w, h } ) => Object.assign( el.style, { left: `${ x }px`, top: `${ y }px`, width: `${ w }px`, height: `${ h }px` } );
const clip = ( el, top, right, bottom, left, round = '' ) => {
	el.style.clipPath = `inset(${ top } ${ right } ${ bottom } ${ left }${ round ? ` round ${ round }` : '' })`;
};
const text = ( c ) => c.letters.map( ( l ) => l.el.textContent );

/**
 * Lines drawn from one side and taken away at the other, one line of text after the other.
 * @param {Object} c
 * @param {number} from 0 to 1
 * @param {number} to   0 to 1
 */
const wipe = ( c, from, to ) => c.marks.forEach( ( el, i ) => {
	const n = c.marks.length;

	clip( el, '-50%', `${ 100 * ( 1 - clamp( ( to * n ) - i ) ) }%`, '-50%', `${ 100 * clamp( ( from * n ) - i ) }%` );
} );

const marksOn = ( c, name ) => {
	c.marks?.forEach( ( el ) => el.remove() );
	c.marks = c.lines.map( ( line ) => {
		const el = c.add( name );

		Object.assign( el.style, { left: `${ line.x }px`, top: `${ line.y + line.h }px`, width: `${ line.w }px` } );

		return el;
	} );
};

const wordsList = ( c ) => [ c.text, ...c.list ];

/**
 * A word after the others in the same place: a span with a text.
 * @param {Object}  c
 * @param {string}  name
 * @param {string}  words
 * @param {Element} parent
 */
const word = ( c, name, words, parent ) => {
	const el = c.add( name, parent );
	el.textContent = words;

	return el;
};

export default {
	/* ---------------------------------------------------------------- appear */

	'ai-stream': {
		ms: 3600,
		rest: 0.8,
		build( c ) {
			c.dot = c.add( 'dot' );
		},
		draw( c, t ) {
			const n = c.letters.length,
				at = clamp( ( t - 0.06 ) / 0.54 ) * n,
				gone = part( t, 0.88, 1 ),
				last = c.letters[ clamp( Math.ceil( at ) - 1, 0, n - 1 ) ],
				size = c.em * 0.22,
				writing = part( t, 0, 0.05 ) * ( 1 - part( t, 0.62, 0.7 ) );

			each( c, ( l, i ) => ( { o: clamp( at - i ) * ( 1 - gone ), a: 1 - clamp( ( ( at - i - 1 ) / 3 ) + ( t > 0.6 ? 1 : 0 ) ) } ) );
			put( { el: c.dot }, { x: at > 0 ? last.x + last.w + ( size * 0.4 ) : last.x, y: last.y + ( last.h / 2 ) - ( size / 2 ), s: writing * ( 0.85 + ( 0.15 * Math.sin( t * 90 ) ) ), o: writing } );
		},
	},

	'soft-reveal': {
		ms: 3200,
		rest: 0.6,
		draw( c, t ) {
			each( c, ( l, i, n ) => {
				const into = turn( t, 0, 0.5, i, n, 0.5 ),
					out = turn( t, 0.78, 1, i, n, 0.5 );

				return { o: into * ( 1 - out ), a: Math.max( 1 - into, out ), b: 0.14 * ( 1 - into + out ), x: ( 1 - into ) * -0.12 * c.em };
			} );
		},
	},

	unmask: {
		ms: 3600,
		rest: 0.65,
		build( c ) {
			c.dots = c.letters.map( ( l ) => c.add( 'mask', l.el.parentNode.insertBefore( document.createElement( 'span' ), l.el ) ) );
			c.dots.forEach( ( dot ) => {
				dot.parentNode.className = 'rf-tfx__spot';
			} );
		},
		layout( c ) {
			c.dots.forEach( ( dot, i ) => {
				dot.style.left = `${ c.letters[ i ].w / 2 }px`;
			} );
		},
		draw( c, t ) {
			each( c, ( l, i, n ) => {
				const open = turn( t, 0.1, 0.55, i, n, 0.3 ) * ( 1 - turn( t, 0.78, 1, i, n, 0.3 ) );

				put( { el: c.dots[ i ] }, { s: 1 - part( open, 0, 0.45 ) } );

				return { o: part( open, 0.35, 0.6 ), a: 1 - part( open, 0.6, 1 ), y: ( 1 - open ) * 0.12 * c.em };
			} );
		},
	},

	'typing-dots': {
		ms: 3600,
		rest: 0.75,
		build( c ) {
			c.dots = [ 0, 1, 2 ].map( () => c.add( 'dot' ) );
		},
		draw( c, t ) {
			const size = c.em * 0.22,
				shown = part( t, 0, 0.06 ) * ( 1 - part( t, 0.42, 0.5 ) ),
				open = part( t, 0.42, 0.64 ),
				gone = part( t, 0.9, 1 );

			c.dots.forEach( ( el, i ) => put( { el }, {
				x: ( c.w / 2 ) + ( ( i - 1 ) * size * 1.7 * ( 1 + open ) ) - ( size / 2 ),
				y: ( c.h / 2 ) - ( size / 2 ) - ( Math.max( 0, Math.sin( ( t * 26 ) - ( i * 0.9 ) ) ) * 0.22 * c.em ),
				s: shown,
				o: shown,
			} ) );
			each( c, ( l ) => ( { x: ( ( c.w / 2 ) - l.x - ( l.w / 2 ) ) * ( 1 - open ) * 0.75, o: part( t, 0.44, 0.52 ) * ( 1 - gone ), a: 1 - part( t, 0.58, 0.7 ), s: 0.8 + ( 0.2 * open ) } ) );
		},
	},

	'open-up': {
		ms: 3000,
		rest: 0.6,
		build( c ) {
			c.bars = [ c.add( 'bar' ), c.add( 'bar' ) ];
		},
		draw( c, t ) {
			const open = part( t, 0.12, 0.45 ) * ( 1 - part( t, 0.78, 0.95 ) ),
				side = ( 1 - open ) * c.w / 2,
				tall = part( t, 0, 0.1 ) * ( 1 - part( t, 0.95, 1 ) );

			clip( c.text_el, '-20%', `${ side }px`, '-20%', `${ side }px` );
			c.bars.forEach( ( el, i ) => put( { el }, { x: i ? c.w - side : side, sx: 1, sy: tall } ) );
		},
	},

	skeleton: {
		ms: 3800,
		rest: 0.82,
		build( c ) {
			c.bone = c.add( 'bone' );
			c.caret = c.add( 'caret' );
		},
		draw( c, t ) {
			const at = part( t, 0.38, 0.68 ) * c.letters.length,
				back = part( t, 0.92, 1 ),
				last = c.letters[ clamp( Math.floor( at ), 0, c.letters.length - 1 ) ],
				edge = at >= c.letters.length ? last.x + last.w : last.x;

			c.bone.style.setProperty( '--rf-tfx-shine', `${ ( ( t * 5 ) % 1 ) * 200 }%` );
			c.bone.style.opacity = 1 === c.lines.length ? ( back || ( t < 0.69 ? 1 : 0 ) ) : Math.max( back, 1 - part( t, 0.38, 0.5 ) );
			clip( c.bone, '0%', '0%', '0%', `${ t < 0.9 && 1 === c.lines.length ? edge : 0 }px` );
			each( c, ( l, i ) => ( { o: ( at > i ? 1 : 0 ) * ( 1 - back ) } ) );
			put( { el: c.caret }, { x: edge, y: last.y, o: t > 0.37 && t < 0.72 ? 1 : 0 } );
		},
	},

	expand: {
		ms: 3400,
		rest: 0.6,
		build( c ) {
			c.gone = missing( c.words );
		},
		draw( c, t ) {
			const open = c.letters.map( ( l, i ) => ( c.gone[ i ] ? turn( t, 0.12, 0.45, i, c.letters.length ) * ( 1 - turn( t, 0.8, 1, i, c.letters.length ) ) : 1 ) );

			widen( c, open.map( ( o ) => Math.max( o, 0.001 ) ), ( l ) => ( c.gone[ l.i ] ? { o: part( open[ l.i ], 0.1, 0.6 ), a: 1 - part( t, 0.48, 0.58 ) + part( t, 0.78, 0.82 ) } : {} ) );
		},
	},

	'to-tag': {
		ms: 4200,
		rest: 0.68,
		build( c ) {
			c.pill = c.add( 'pill', c.stage, true );
			c.caret = c.add( 'caret' );
			c.cross = word( c, 'cross', '×' );
		},
		draw( c, t ) {
			const typed = clamp( ( t - 0.05 ) / 0.33 ) * c.letters.length,
				tag = part( t, 0.44, 0.52 ),
				shut = part( t, 0.86, 0.96 ),
				last = c.letters[ clamp( Math.ceil( typed ) - 1, 0, c.letters.length - 1 ) ];

			c.stage.style.setProperty( '--rf-tfx-in', tag > 0.5 && shut < 0.5 ? 1 : 0 );
			put( { el: c.pill }, { sx: ( 0.9 + ( 0.1 * tag ) ) * ( 1 - ( 0.96 * shut ) ), sy: ( 0.8 + ( 0.2 * tag ) ) * ( 1 - ( 0.85 * shut ) ), o: tag * ( 1 - part( t, 0.96, 1 ) ) } );
			each( c, ( l, i ) => ( { o: ( typed > i ? 1 : 0 ) * ( 1 - part( t, 0.84, 0.89 ) ) } ) );
			put( { el: c.cross }, { s: tag, o: tag * ( 1 - part( t, 0.84, 0.89 ) ) } );
			put( { el: c.caret }, { x: typed > 0 ? last.x + last.w : last.x, y: last.y, o: t < 0.43 && Math.sin( t * 60 ) > -0.6 ? 1 : 0 } );
		},
	},

	/* ---------------------------------------------------------------- mark */

	underline: {
		ms: 2600,
		rest: 0.55,
		layout: ( c ) => marksOn( c, 'line' ),
		draw: ( c, t ) => wipe( c, part( t, 0.72, 1 ), part( t, 0, 0.4 ) ),
	},

	'circle-it': {
		around: true,
		ms: 3000,
		rest: 0.6,
		build( c ) {
			c.ring = c.svg();
		},
		layout( c ) {
			// An ellipse a hand would draw: from the top round and past its own beginning, a little further out each time.
			const rx = ( c.w / 2 ) + ( c.em * 0.3 ),
				ry = ( c.h / 2 ) + ( c.em * 0.04 ),
				points = [];

			for ( let i = 0; i <= 60; i++ ) {
				const turned = -2.1 + ( ( i / 60 ) * 7.2 ),
					out = c.em * 0.17 * ( i / 60 ),
					x = Math.cos( turned ) * ( rx + out + ( c.em * 0.03 * Math.sin( i / 6 ) ) ),
					y = Math.sin( turned ) * ( ry + out );

				points.push( `${ ( ( c.w / 2 ) + x ).toFixed( 1 ) } ${ ( ( c.h / 2 ) + y - ( x * 0.035 ) ).toFixed( 1 ) }` );
			}

			c.ring.setAttribute( 'd', `M${ points.join( 'L' ) }` );
			c.long = c.ring.getTotalLength();
		},
		draw( c, t ) {
			const drawn = part( t, 0.04, 0.48 ),
				gone = part( t, 0.76, 1 );

			c.ring.style.strokeDasharray = `${ c.long * ( drawn - gone ) } ${ c.long * 2 }`;
			c.ring.style.strokeDashoffset = -c.long * gone;
			c.ring.style.opacity = drawn - gone > 0.002 ? 1 : 0;
		},
	},

	brackets: {
		ms: 2800,
		rest: 0.55,
		build( c ) {
			c.pair = [ c.add( 'bracket' ), c.add( 'bracket' ) ];
			c.pair[ 1 ].classList.add( 'is-end' );
		},
		draw( c, t ) {
			const near = part( t, 0, 0.35 ) - part( t, 0.78, 1 );

			c.pair.forEach( ( el, i ) => put( { el }, { x: ( i ? 1 : -1 ) * ( 1 - near ) * 0.7 * c.em, o: near } ) );
		},
	},

	find: {
		ms: 3200,
		rest: 0.6,
		build( c ) {
			c.found = foundIn( text( c ), c.option( 'find_text' ) );
			c.found_el = c.letters.slice( c.found[ 0 ], c.found[ 1 ] + 1 );
			c.found_el.forEach( ( l ) => l.el.classList.add( 'is-found' ) );
			c.found_el[ 0 ]?.el.classList.add( 'is-first' );
			c.found_el[ c.found_el.length - 1 ]?.el.classList.add( 'is-last' );
		},
		draw( c, t ) {
			const shown = part( t, 0.06, 0.16 ) * ( 1 - part( t, 0.85, 1 ) ),
				to = clamp( ( t - 0.06 ) / 0.3 ) * c.found_el.length;

			each( c, ( l, i ) => {
				const mine = i >= c.found[ 0 ] && i <= c.found[ 1 ],
					on = mine && to > i - c.found[ 0 ] ? shown : 0;

				l.el.style.setProperty( '--rf-tfx-in', on.toFixed( 3 ) );

				return { o: mine ? 1 : 1 - ( shown * ( 1 - c.dim ) ) };
			} );
		},
	},

	focus: {
		ms: ( c ) => ( 1300 * Math.max( 2, c.words.length ) ),
		rest: 1,
		build( c ) {
			c.frame = c.add( 'frame' );
			c.frame.append( ...[ 1, 2, 3, 4 ].map( () => document.createElement( 'i' ) ) );
		},
		draw( c, t ) {
			const n = c.spots.length,
				on = part( t, 0, 0.08 ) * ( 1 - part( t, 0.92, 1 ) ),
				at = Math.min( n - 1, steps( t, n ) ),
				a = c.spots[ Math.floor( at ) ],
				b = c.spots[ Math.ceil( at ) ],
				mix = ( key ) => a[ key ] + ( ( b[ key ] - a[ key ] ) * ( at - Math.floor( at ) ) ),
				room = c.em * 0.12;

			box( c.frame, { x: mix( 'x' ) - room, y: mix( 'y' ) - ( room / 2 ), w: mix( 'w' ) + ( room * 2 ), h: mix( 'h' ) + room } );
			c.frame.style.opacity = on;
			c.spots.forEach( ( spot, i ) => {
				const away = clamp( Math.abs( i - at ) ) * on;

				put( spot, { b: 0.09 * away, o: 1 - ( away * ( 1 - Math.max( c.dim, 0.35 ) ) ) } );
			} );
		},
	},

	resize: {
		around: true,
		ms: 3200,
		rest: 1,
		build( c ) {
			c.frame = c.add( 'select' );
			c.frame.append( ...[ 1, 2, 3, 4 ].map( () => document.createElement( 'i' ) ) );
		},
		draw( c, t ) {
			// Smaller first, then bigger: a selection pulled by its corner.
			c.stage.style.transform = 0 === t || 1 === t ? '' : `scale(${ ( 1 - ( 0.14 * Math.min( 1.6, c.power ) * Math.sin( t * Math.PI * 2 ) ) ).toFixed( 4 ) })`;
		},
	},

	repeat: {
		ms: 3200,
		rest: 0.6,
		build( c ) {
			c.copies = [ -2, -1, 1, 2 ].map( ( at ) => {
				const el = c.add( 'copy', c.stage, true );

				el.append( c.text_el.cloneNode( true ) );

				return { el, at };
			} );
		},
		draw( c, t ) {
			const out = part( t, 0.04, 0.4 ) - part( t, 0.78, 1 );

			c.copies.forEach( ( copy ) => put( copy, { y: copy.at * out * c.em * 0.78 * c.lines.length, o: out * ( 1 === Math.abs( copy.at ) ? 0.9 : 0.5 ) } ) );
		},
	},

	/* ---------------------------------------------------------------- change */

	'word-wheel': {
		ms: ( c ) => 1500 * c.faces.length,
		rest: 1,
		whole: true,
		build( c ) {
			const list = wordsList( c );

			// At least four faces, so one is never above and below at once.
			while ( list.length < 4 ) {
				list.push( ...list );
			}

			c.faces = list.map( ( words ) => word( c, 'face', words, c.text_el ) );
		},
		draw( c, t ) {
			const n = c.faces.length,
				at = steps( t, n );

			c.faces.forEach( ( el, i ) => {
				const d = ( ( ( ( i - at + ( n / 2 ) ) % n ) + n ) % n ) - ( n / 2 ),
					near = clamp( 1 - Math.abs( d ) );

				put( { el }, { y: d * c.em * 1.1, s: 0.86 + ( 0.14 * near ), o: ( c.dim + ( ( 1 - c.dim ) * near ) ) * clamp( ( 1.5 - Math.abs( d ) ) * 2 ), a: near } );
			} );
		},
	},

	'tab-slide': {
		ms: ( c ) => 1600 * c.tabs.length,
		rest: 1,
		whole: true,
		build( c ) {
			c.tabs = wordsList( c ).map( ( words ) => word( c, 'tab', words, c.text_el ) );
			// The same words again in the other color, seen only through the pill.
			c.over = c.add( 'over' );
			c.over.append( ...c.tabs.map( ( el ) => el.cloneNode( true ) ) );
		},
		layout( c ) {
			c.spots = c.tabs.map( ( el ) => c.measure( el ) );
		},
		draw( c, t ) {
			const n = c.spots.length,
				at = steps( t, n ),
				a = c.spots[ Math.floor( at ) % n ],
				b = c.spots[ Math.ceil( at ) % n ],
				part_ = at - Math.floor( at ),
				mix = ( key ) => a[ key ] + ( ( b[ key ] - a[ key ] ) * part_ );

			clip( c.over, `${ mix( 'y' ) }px`, `${ c.w - mix( 'x' ) - mix( 'w' ) }px`, `${ c.h - mix( 'y' ) - mix( 'h' ) }px`, `${ mix( 'x' ) }px`, 'var(--rf-tfx-round)' );
		},
	},

	edits: {
		ms: 4200,
		rest: 0.75,
		whole: true,
		build( c ) {
			c.old = word( c, 'old', c.text, c.text_el );
			c.strike = c.add( 'line', c.old );
			c.fresh = c.add( 'new', c.text_el );
			c.news = c.cut( c.list[ 0 ] || c.text, c.fresh );
		},
		draw( c, t ) {
			const gone = part( t, 0.92, 1 ),
				up = part( t, 0.26, 0.4 );

			clip( c.strike, '-50%', `${ 100 * ( 1 - part( t, 0.1, 0.24 ) ) }%`, '-50%', '0%' );
			put( { el: c.old }, { y: -up * 0.72 * c.em, s: 1 - ( 0.42 * up ), o: part( t, 0, 0.06 ) * ( 1 - gone ) * ( 1 - ( up * ( 1 - Math.max( c.dim, 0.4 ) ) ) ) } );
			c.news.forEach( ( el, i ) => {
				const into = turn( t, 0.38, 0.62, i, c.news.length, 0.3 );

				put( { el }, { o: into * ( 1 - gone ), a: 1 - part( t, 0.62, 0.72 ), y: ( 1 - into ) * 0.25 * c.em } );
			} );
		},
	},

	autocorrect: {
		ms: 3600,
		rest: 0.72,
		build( c ) {
			c.slip = slipAt( c.words );
		},
		layout( c ) {
			const a = c.letters[ Math.max( 0, c.slip ) ],
				spot = c.spots.find( ( s ) => a.i >= s.first && a.i <= s.last );

			c.wave = c.wave || c.add( 'wave' );
			Object.assign( c.wave.style, { left: `${ spot.x }px`, top: `${ spot.y + spot.h }px`, width: `${ spot.w }px` } );
		},
		draw( c, t ) {
			const right = part( t, 0.36, 0.58 ),
				lift = Math.sin( right * Math.PI ) * 0.55 * c.em,
				shown = part( t, 0, 0.07 ) * ( 1 - part( t, 0.93, 1 ) ),
				moving = right > 0 && right < 1 ? 1 : 0;

			clip( c.wave, '-50%', `${ 100 * ( 1 - part( t, 0.1, 0.28 ) ) }%`, '-50%', `${ 100 * part( t, 0.5, 0.66 ) }%` );
			each( c, ( l, i ) => {
				if ( c.slip >= 0 && i === c.slip ) {
					return { x: ( 1 - right ) * c.letters[ i + 1 ].w, y: -lift, a: moving, o: shown };
				}

				return c.slip >= 0 && i === c.slip + 1 ? { x: -( 1 - right ) * c.letters[ i - 1 ].w, y: lift, a: moving, o: shown } : { o: shown };
			} );
		},
	},

	'case-shift': {
		ms: 3400,
		rest: 0.62,
		build( c ) {
			const all = text( c ),
				capitals = all.join( '' ) === all.join( '' ).toLocaleUpperCase();

			c.written = all;
			c.other = all.map( ( l ) => otherCase( l, capitals ) );
		},
		draw( c, t ) {
			each( c, ( l, i, n ) => {
				const there = turn( t, 0.08, 0.45, i, n, 0.3 ) * ( 1 - turn( t, 0.78, 1, i, n, 0.3 ) ),
					shown = there >= 0.5 ? c.written[ i ] : c.other[ i ];

				if ( l.el.textContent !== shown ) {
					l.el.textContent = shown;
				}

				return { sy: Math.max( 0.05, Math.abs( ( there * 2 ) - 1 ) ), a: 1 - Math.abs( ( there * 2 ) - 1 ) };
			} );
		},
	},

	copied: {
		ms: 2200,
		rest: 1,
		whole: true,
		build( c ) {
			c.first = word( c, 'say', c.text, c.text_el );
			c.fill = c.add( 'fill' );
			c.done = word( c, 'say', c.option( 'copied_text' ) || c.text, c.fill );
			// The button is as wide as the longer of the two.
			word( c, 'say is-room', c.done.textContent, c.text_el );
		},
		draw( c, t ) {
			const on = part( t, 0.02, 0.14 ) * ( 1 - part( t, 0.86, 1 ) );

			put( { el: c.first }, { y: -0.3 * c.em * on, o: 1 - on } );
			put( { el: c.fill }, { o: on } );
			put( { el: c.done }, { y: 0.3 * c.em * ( 1 - on ) } );
		},
	},

	/* ---------------------------------------------------------------- move */

	'roll-over': {
		ms: 3000,
		rest: 1,
		build( c ) {
			c.letters.forEach( ( l ) => {
				const say = l.el.textContent,
					roll = document.createElement( 'span' );

				roll.className = 'rf-tfx__roll';
				roll.append( ...[ 0, 1, 2 ].map( () => Object.assign( document.createElement( 'span' ), { textContent: say } ) ) );
				l.el.textContent = '';
				l.el.classList.add( 'is-rolling' );
				l.el.append( roll );
				l.roll = roll;
			} );
		},
		draw( c, t ) {
			c.letters.forEach( ( l, i ) => {
				const up = turn( t, 0, 0.4, i, c.letters.length ) + turn( t, 0.6, 1, i, c.letters.length );

				l.roll.style.transform = up % 2 ? `translateY(${ ( -up * 120 ).toFixed( 2 ) }%)` : '';
			} );
		},
	},

	'width-wave': {
		ms: 3200,
		rest: 1,
		draw( c, t ) {
			const on = part( t, 0, 0.12 ) * ( 1 - part( t, 0.88, 1 ) ),
				at = -0.2 + ( 1.4 * t ),
				n = c.letters.length,
				high = c.letters.map( ( l, i ) => hill( ( ( i + 0.5 ) / n ) - at, 0.55 ) );

			c.lines.forEach( ( line ) => {
				const raw = line.letters.map( ( l ) => 1 + ( on * ( ( high[ l.i ] * 1.3 * c.power ) - 0.3 ) ) ),
					wide = line.letters.reduce( ( sum, l, k ) => sum + ( l.w * raw[ k ] ), 0 ),
					{ x, scales } = spread( line.letters.map( ( l ) => l.w ), raw.map( ( s ) => s * ( ( line.w / wide * on ) + 1 - on ) ), c.room );

				line.letters.forEach( ( l, k ) => put( l, { x: x[ k ], sx: scales[ k ], sy: 1, a: on * high[ l.i ] } ) );
			} );
		},
	},

	voice: {
		ms: 3400,
		rest: 1,
		draw( c, t ) {
			const on = part( t, 0, 0.15 ) * ( 1 - part( t, 0.8, 1 ) );

			each( c, ( l, i ) => {
				const loud = on * clamp( ( Math.sin( ( t * 41 ) + ( i * 1.9 ) ) * 0.5 ) + ( Math.sin( ( t * 67 ) + ( i * 3.1 ) ) * 0.5 ) + 0.25 );

				return { sx: 1, sy: 1 + ( loud * 0.55 * c.power ), a: loud };
			} );
		},
	},

	lean: {
		ms: 3200,
		rest: 1,
		draw( c, t ) {
			each( c, ( l, i, n ) => {
				const over = turn( t, 0, 0.4, i, n ),
					back = turn( t, 0.6, 1, i, n ),
					moving = Math.max( Math.sin( over * Math.PI ), Math.sin( back * Math.PI ) );

				return { sk: -16 * Math.min( 2, c.power ) * ( over - back ), a: moving };
			} );
		},
	},

	slices: {
		ms: 2600,
		rest: 1,
		build( c ) {
			c.cuts = [ 0, 1, 2, 3, 4 ].map( ( i ) => {
				const el = c.add( 'copy', c.stage, true );

				el.classList.add( 'is-cut' );
				el.append( c.text_el.cloneNode( true ) );
				clip( el, `${ 0 === i ? -20 : i * 20 }%`, '-50%', `${ 4 === i ? -20 : 80 - ( i * 20 ) }%`, '-50%' );

				return { el, i };
			} );
		},
		draw( c, t ) {
			// Two cuts, a hard one and a soft one.
			const off = ( Math.sin( part( t, 0.1, 0.5 ) * Math.PI ) ) + ( 0.35 * Math.sin( part( t, 0.55, 0.85 ) * Math.PI ) ),
				on = off > 0.001;

			c.text_el.style.visibility = on ? 'hidden' : '';
			c.cuts.forEach( ( cut ) => put( cut, { x: [ 0.2, -0.28, 0.38, -0.18, 0.26 ][ cut.i ] * off * c.em * c.power, o: on ? 1 : 0, a: 2 === cut.i ? clamp( off * 2 ) : 0 } ) );
		},
	},

	'on-path': {
		ms: 5200,
		rest: 0.5,
		build( c ) {
			c.road = c.svg();
		},
		size( c ) {
			const row = c.letters.reduce( ( sum, l ) => sum + l.el.offsetWidth, 0 );

			c.stage.style.width = `${ Math.min( c.room, Math.max( row * 1.7, c.room * 0.3 ) ) }px`;
		},
		layout( c ) {
			const points = [];

			c.road_at = ( x ) => ( c.h * 0.62 ) + ( Math.sin( ( x / c.w ) * Math.PI * 2 ) * c.h * 0.22 );

			for ( let i = 0; i <= 40; i++ ) {
				const x = c.w * i / 40;

				points.push( `${ x.toFixed( 1 ) } ${ c.road_at( x ).toFixed( 1 ) }` );
			}

			c.road.setAttribute( 'd', `M${ points.join( 'L' ) }` );
		},
		draw( c, t ) {
			// All letters in one row, whatever line they stand on.
			let at = ( ( c.w + ( c.row * 1.1 ) ) * t ) - ( c.row * 1.05 );

			c.letters.forEach( ( l, i ) => {
				const x = at + ( l.w / 2 ),
					slope = ( c.road_at( x + 2 ) - c.road_at( x - 2 ) ) / 4,
					inside = clamp( x / ( c.em * 0.8 ) ) * clamp( ( c.w - x ) / ( c.em * 0.8 ) );

				put( l, { x: x - l.x - ( l.w / 2 ), y: c.road_at( x ) - l.y - ( l.h * 0.94 ), r: Math.atan( slope ) * 57.3, o: inside } );
				at += l.w + ( c.ends[ i ] ? c.em * 0.28 : 0 );
			} );
		},
	},

	reflow: {
		ms: 3600,
		rest: 1,
		whole: true,
		build( c ) {
			c.sheet = c.add( 'sheet', c.text_el );
			c.sheet.textContent = c.text;
			c.grip = c.add( 'grip', c.sheet );
		},
		layout( c ) {
			const sheet = c.sheet.style;

			c.text_el.style.width = '';
			c.text_el.style.height = '';
			sheet.width = 'max-content';
			c.full = Math.min( c.sheet.offsetWidth + 1, c.room );
			sheet.width = 'min-content';
			c.narrow = Math.min( c.sheet.offsetWidth + 1, c.full );
			c.text_el.style.height = `${ c.sheet.offsetHeight }px`;
			c.text_el.style.width = `${ c.full }px`;
		},
		draw( c, t ) {
			const shut = part( t, 0.06, 0.42 ) - part( t, 0.58, 0.94 );

			c.sheet.style.width = `${ c.full - ( ( c.full - c.narrow ) * shut ) }px`;
		},
	},

	/* ---------------------------------------------------------------- answer the pointer or the scroll */

	dock: {
		ms: 4200,
		rest: 0,
		path: ( t, c ) => ( { x: c.w * ( 0.5 - ( 0.6 * Math.cos( t * Math.PI * 2 ) ) ), y: c.h * 0.6, on: part( t, 0, 0.1 ) * ( 1 - part( t, 0.9, 1 ) ) } ),
		draw( c, t, p ) {
			const near = c.letters.map( ( l ) => p.on * hill( l.x + ( l.w / 2 ) - p.x, c.em * 1.7 ) * hill( Math.max( 0, Math.abs( l.y + ( l.h / 2 ) - p.y ) - ( l.h / 2 ) ), l.h ) );

			widen( c, near.map( ( n ) => 1 + ( n * 0.7 * c.power ) ), ( l, s ) => ( { sy: s, y: -( s - 1 ) * l.h * 0.28, a: near[ l.i ] } ) );
		},
	},

	magnetic: {
		ms: 4600,
		rest: 0,
		path: ( t, c ) => ( { x: ( c.w / 2 ) + ( Math.cos( t * Math.PI * 2 ) * c.w * 0.45 ), y: ( c.h / 2 ) + ( Math.sin( t * Math.PI * 4 ) * c.h * 0.7 ), on: part( t, 0, 0.12 ) * ( 1 - part( t, 0.82, 1 ) ) } ),
		draw( c, t, p ) {
			const pull = p.on * 0.35 * c.power,
				most = c.em * 0.8,
				x = clamp( ( p.x - ( c.w / 2 ) ) * pull, -most, most ),
				y = clamp( ( p.y - ( c.h / 2 ) ) * pull, -most, most );

			put( { el: c.text_el }, { x, y, r: x / c.em * 2.5 } );
		},
	},

	repel: {
		ms: 4600,
		rest: 0,
		path: ( t, c ) => ( { x: c.w * ( -0.15 + ( 1.3 * t ) ), y: c.h * ( 0.5 + ( 0.25 * Math.sin( t * 9 ) ) ), on: part( t, 0, 0.1 ) * ( 1 - part( t, 0.9, 1 ) ) } ),
		draw( c, t, p ) {
			each( c, ( l ) => {
				const dx = l.x + ( l.w / 2 ) - p.x,
					dy = l.y + ( l.h / 2 ) - p.y,
					far = Math.hypot( dx, dy ) || 1,
					push = p.on * hill( far, c.em * 1.15 ),
					by = push * 0.6 * c.em * c.power;

				return { x: clamp( ( dx / far ) * by, -l.x - ( c.em * 0.2 ), c.room - l.x - l.w ), y: ( dy / far ) * by * 1.3, r: push * 45 * ( dx < 0 ? -1 : 1 ), a: push };
			} );
		},
	},

	'cursor-trail': {
		ms: 5200,
		rest: 0,
		path: ( t, c ) => ( { x: ( c.w / 2 ) + ( Math.cos( ( t * Math.PI * 4 ) + Math.PI ) * c.w * 0.42 ), y: ( c.h / 2 ) + ( Math.sin( t * Math.PI * 6 ) * c.h * 0.42 ), on: part( t, 0.02, 0.18 ) * ( 1 - part( t, 0.78, 0.98 ) ) } ),
		draw( c, t, p ) {
			each( c, ( l, i, n ) => {
				// The last letter is at the pointer, the others were there a moment ago.
				const at = p.past( ( n - i ) * 65 );

				return { x: ( clamp( at.x, l.w / 2, Math.max( c.w, l.w ) - ( l.w / 2 ) ) - l.x - ( l.w / 2 ) ) * p.on, y: ( at.y - l.y - ( l.h / 2 ) ) * p.on };
			} );
		},
	},

	compare: {
		ms: 4600,
		rest: 0,
		build( c ) {
			c.ghost = c.add( 'copy', c.stage, true );
			c.ghost.classList.add( 'is-outline' );
			c.ghost.append( c.text_el.cloneNode( true ) );
			c.slider = c.add( 'slider' );
		},
		path: ( t, c ) => ( { x: c.w * ( 0.5 + ( 0.5 * Math.cos( t * Math.PI * 2 ) ) ), y: c.h / 2, on: 1 } ),
		draw( c, t, p ) {
			// Nobody there: all solid, the slider at the end.
			const x = c.w - ( ( c.w - clamp( p.x, 0, c.w ) ) * p.on );

			clip( c.text_el, '-20%', `${ c.w - x }px`, '-20%', '-10%' );
			clip( c.ghost, '-20%', '-10%', '-20%', `${ x }px` );
			put( { el: c.slider }, { x } );
		},
	},

	'hover-fill': {
		ms: 4200,
		rest: 0,
		build( c ) {
			c.fill = c.add( 'fill' );
			c.fill.append( c.text_el.cloneNode( true ) );
		},
		path: ( t, c ) => ( { x: c.w * ( 0.12 + ( 0.7 * part( t, 0.1, 0.7 ) ) ), y: c.h * 0.6, on: part( t, 0.1, 0.36 ) * ( 1 - part( t, 0.72, 0.95 ) ), from: { x: c.w * ( t < 0.5 ? 0.12 : 0.82 ), y: c.h * 0.6 } } ),
		draw( c, t, p ) {
			const from = p.from || p;

			c.fill.style.clipPath = `circle(${ ( p.on * Math.hypot( c.w, c.h ) * 1.05 ).toFixed( 1 ) }px at ${ from.x.toFixed( 1 ) }px ${ from.y.toFixed( 1 ) }px)`;
		},
	},

	ripple: {
		ms: 2400,
		rest: 1,
		press: true,
		build( c ) {
			c.ring = c.add( 'ripple' );
		},
		draw( c, t ) {
			const from = c.from || { x: c.w * 0.3, y: c.h * 0.6 },
				far = part( t, 0.02, 0.8 ) * ( c.w + c.em ) * 1.05,
				on = part( t, 0, 0.05 ) * ( 1 - part( t, 0.6, 0.95 ) ),
				size = Math.min( far, c.em * 1.3 );

			box( c.ring, { x: from.x - size, y: from.y - size, w: size * 2, h: size * 2 } );
			c.ring.style.opacity = on * ( 1 - part( t, 0.3, 0.6 ) );
			each( c, ( l ) => {
				const hit = on * hill( Math.hypot( l.x + ( l.w / 2 ) - from.x, l.y + ( l.h / 2 ) - from.y ) - far, c.em * 0.8 );

				return { y: -hit * 0.34 * c.em * c.power, r: hit * 12, a: hit };
			} );
		},
	},

	'scroll-fill': {
		ms: 1000,
		rest: 1,
		scroll: true,
		draw( c, t ) {
			each( c, ( l, i, n ) => ( { o: c.dim + ( ( 1 - c.dim ) * clamp( ( t * ( n + 2 ) ) - i ) ) } ) );
		},
	},
};

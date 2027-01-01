/** Text Effects: the sums behind the drawings, with no page needed (scripts/test-text-effects.mjs). */

export const clamp = ( n, min = 0, max = 1 ) => Math.max( min, Math.min( max, n ) );

const smooth = ( n ) => n * n * ( 3 - ( 2 * n ) );

/**
 * How far a part of the run is: 0 before `from`, 1 after `to`, eased between.
 * @param {number} t
 * @param {number} from
 * @param {number} to
 */
export const part = ( t, from, to ) => smooth( clamp( ( t - from ) / ( to - from ) ) );

/**
 * The same for one of many pieces that start one after another; `each` is a piece's share of the time.
 * @param {number} t
 * @param {number} from
 * @param {number} to
 * @param {number} i
 * @param {number} count
 * @param {number} each
 */
export const turn = ( t, from, to, i, count, each = 0.4 ) => {
	const start = count > 1 ? ( i / ( count - 1 ) ) * ( 1 - each ) : 0;

	return smooth( clamp( ( ( ( t - from ) / ( to - from ) ) - start ) / ( count > 1 ? each : 1 ) ) );
};

/**
 * A hill: 1 at distance 0, near 0 from `wide` on.
 * @param {number} distance
 * @param {number} wide
 */
export const hill = ( distance, wide ) => Math.exp( -4 * ( ( distance / wide ) ** 2 ) );

// Joined or stacked scripts (Arabic, Hebrew marks, Indic, Thai, Khmer) break when cut into letters: moved word by word.
const JOINED = /[\u0590-\u08FF\u0900-\u0DFF\u0E00-\u0EFF\u1000-\u109F\u1780-\u17FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;

/**
 * The words of a text, each as the pieces that move.
 * @param {string} text
 * @return {string[][]} Words of pieces.
 */
export const pieces = ( text ) => text.trim().split( /\s+/ ).filter( Boolean ).map( ( word ) => {
	if ( JOINED.test( word ) ) {
		return [ word ];
	}

	return 'undefined' !== typeof Intl && Intl.Segmenter ? Array.from( new Intl.Segmenter( undefined, { granularity: 'grapheme' } ).segment( word ), ( s ) => s.segment ) : Array.from( word );
} );

/**
 * Letters of one line given new widths: how far each moves so that they still stand side by side around the same
 * middle, never wider together than `max`.
 * @param {number[]} widths
 * @param {number[]} scales
 * @param {number}   max
 * @return {{x: number[], scales: number[]}} The moves and the scales used.
 */
export const spread = ( widths, scales, max = Infinity ) => {
	const sum = ( list ) => list.reduce( ( a, b ) => a + b, 0 ),
		total = sum( widths ),
		wanted = sum( widths.map( ( w, i ) => w * scales[ i ] ) ),
		fit = wanted > Math.max( max, total ) ? Math.max( max, total ) / wanted : 1,
		used = scales.map( ( s ) => s * fit );
	let at = ( total - ( wanted * fit ) ) / 2,
		was = 0;

	const x = widths.map( ( w, i ) => {
		const move = at + ( w * used[ i ] / 2 ) - ( was + ( w / 2 ) );

		at += w * used[ i ];
		was += w;

		return move;
	} );

	return { x, scales: used };
};

/**
 * A letter in the other case; the whole text is small letters when it is written in capitals.
 * @param {string}  letter
 * @param {boolean} capitals
 */
export const otherCase = ( letter, capitals ) => ( capitals ? letter.toLocaleLowerCase() : letter.toLocaleUpperCase() );

/**
 * Where a typing slip looks real: two different letters side by side in the longest word, past its middle.
 * @param {string[][]} words
 * @return {number} The first one's place among all pieces, or -1.
 */
export const slipAt = ( words ) => {
	let best = -1,
		size = 1,
		before = 0;

	words.forEach( ( word ) => {
		if ( word.length > size ) {
			for ( let k = 0; k < word.length - 1; k++ ) {
				const i = ( Math.floor( ( word.length - 1 ) / 2 ) + k ) % ( word.length - 1 );

				if ( word[ i ] !== word[ i + 1 ] ) {
					best = before + i;
					size = word.length;
					break;
				}
			}
		}

		before += word.length;
	} );

	return best;
};

/**
 * The pieces a searched text covers; the second half when it is not there.
 * @param {string[]} letters
 * @param {string}   wanted
 * @return {number[]} First and last place.
 */
export const foundIn = ( letters, wanted ) => {
	const plain = ( s ) => s.toLocaleLowerCase().replace( /\s+/g, '' ),
		search = plain( wanted || '' ),
		ends = [];
	let text = '';

	letters.forEach( ( l ) => {
		text += plain( l );
		ends.push( text.length );
	} );

	const at = search ? text.indexOf( search ) : -1;

	return at < 0 ? [ Math.floor( letters.length / 2 ), letters.length - 1 ] : [ ends.findIndex( ( e ) => e > at ), ends.findIndex( ( e ) => e >= at + search.length ) ];
};

/**
 * Which letters go missing for "Expand": the vowels, but never a word's first letter; without any, every second one.
 * @param {string[][]} words
 * @return {boolean[]} Per piece.
 */
export const missing = ( words ) => {
	const vowel = ( l ) => /^[aeiouàáâãäåèéêëìíîïòóôõöùúûüаеёиоуыэюяαεηιουω]$/i.test( l ),
		found = words.flatMap( ( word ) => word.map( ( l, i ) => i > 0 && vowel( l ) ) );

	return found.some( Boolean ) ? found : words.flatMap( ( word ) => word.map( ( l, i ) => 1 === i % 2 ) );
};

/**
 * A turning wheel's place: stands on each word, then moves on.
 * @param {number} t
 * @param {number} count
 */
export const steps = ( t, count ) => {
	const at = t * count,
		step = Math.min( count - 1, Math.floor( at ) );

	return step + part( at - step, 0.55, 1 );
};

/**
 * Black or white, whichever reads better on a color.
 * @param {number[]} rgb
 */
export const readable = ( rgb ) => {
	const [ r, g, b ] = rgb.map( ( v ) => {
			const c = v / 255;

			return c <= 0.04045 ? c / 12.92 : ( ( c + 0.055 ) / 1.055 ) ** 2.4;
		} ),
		light = ( 0.2126 * r ) + ( 0.7152 * g ) + ( 0.0722 * b );

	return 1.05 / ( light + 0.05 ) >= ( light + 0.05 ) / 0.05 ? '#ffffff' : '#111111';
};

#!/usr/bin/env node
/** Text Effects, the sums (no site needed): node scripts/test-text-effects.mjs */
import { readFileSync } from 'node:fs';
import { clamp, foundIn, missing, otherCase, part, pieces, readable, slipAt, spread, steps, turn } from '../modules/text-effects/assets/js/frontend/sums.js';

let failures = 0;
const is = ( name, got, want ) => {
	const pass = JSON.stringify( got ) === JSON.stringify( want );
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass ? '' : ` -- ${ JSON.stringify( got ) } instead of ${ JSON.stringify( want ) }` }` );
};
const sum = ( list ) => list.reduce( ( a, b ) => a + b, 0 );

is( 'clamp', [ clamp( -1 ), clamp( 2 ), clamp( 5, 1, 9 ) ], [ 0, 1, 5 ] );
is( 'part: before, half way, after', [ part( 0.1, 0.2, 0.4 ), part( 0.3, 0.2, 0.4 ).toFixed( 2 ), part( 0.5, 0.2, 0.4 ) ], [ 0, '0.50', 1 ] );
is( 'turn: the first starts first, all are done at the end', [ turn( 0.2, 0, 1, 0, 5 ) > 0, turn( 0.2, 0, 1, 4, 5 ), turn( 1, 0, 1, 4, 5 ), turn( 1, 0, 1, 0, 1 ) ], [ true, 0, 1, 1 ] );
is( 'pieces: words of letters', pieces( ' Go  now ' ), [ [ 'G', 'o' ], [ 'n', 'o', 'w' ] ] );
is( 'pieces: an emoji family and an accent stay whole', pieces( '👨‍👩‍👧e\u0301' ), [ [ '👨‍👩‍👧', 'e\u0301' ] ] );
is( 'pieces: Arabic is not cut into letters', pieces( 'مرحبا بك' ), [ [ 'مرحبا' ], [ 'بك' ] ] );
is( 'pieces: nothing', pieces( '  ' ), [] );
const s = spread( [ 10, 20, 10 ], [ 1, 2, 1 ] );
is( 'spread: neighbours make room, the middle stays', s.x, [ -10, 0, 10 ] );
const f = spread( [ 10, 20, 10 ], [ 2, 2, 2 ], 50 );
is( 'spread: never wider than the room', Math.round( sum( f.scales.map( ( v, i ) => v * [ 10, 20, 10 ][ i ] ) ) ), 50 );
is( 'other case', [ otherCase( 'a', false ), otherCase( 'A', true ) ], [ 'A', 'a' ] );
is( 'slip: inside the longest word', slipAt( pieces( 'a design' ) ), 3 );
is( 'slip: none in one letter or the same letters', [ slipAt( pieces( 'a' ) ), slipAt( pieces( 'ooo' ) ) ], [ -1, -1 ] );
is( 'found: the part asked for, over a space too', [ foundIn( [ ...'design' ], 'SIG' ), foundIn( [ ...'goodday' ], 'od d' ) ], [ [ 2, 4 ], [ 2, 4 ] ] );
is( 'found: not there, or empty: the second half', [ foundIn( [ ...'design' ], 'xyz' ), foundIn( [ ...'design' ], '' ) ], [ [ 3, 5 ], [ 3, 5 ] ] );
is( 'missing: vowels, not the first letter', missing( pieces( 'area' ) ), [ false, false, true, true ] );
is( 'missing: without vowels every second letter', missing( pieces( 'xyz' ) ), [ false, true, false ] );
is( 'wheel: stands, then is on the next word at the end', [ steps( 0.1, 3 ), steps( 1, 3 ) ], [ 0, 3 ] );
is( 'readable: on black, yellow, orange-red', [ readable( [ 0, 0, 0 ] ), readable( [ 255, 235, 59 ] ), readable( [ 54, 116, 181 ] ) ], [ '#ffffff', '#111111', '#ffffff' ] );

const php = readFileSync( new URL( '../modules/text-effects/classes/effects.php', import.meta.url ), 'utf8' );
const offered = [ ...php.matchAll( /^\t{5}'([a-z-]+)' => esc_html__/gm ) ].map( ( m ) => m[ 1 ] ).sort();
const js = readFileSync( new URL( '../modules/text-effects/assets/js/frontend/effects.js', import.meta.url ), 'utf8' );
const drawn = [ ...js.matchAll( /^\t(?:'([a-z-]+)'|([a-z]+)): \{$/gm ) ].map( ( m ) => m[ 1 ] || m[ 2 ] ).sort();
is( '36 effects offered', offered.length, 36 );
is( 'each one offered is drawn, and the other way round', drawn, offered );

process.exit( failures ? 1 : 0 );

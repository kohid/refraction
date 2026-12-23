#!/usr/bin/env node
/** The sums behind the Live Background (modules/live-background/assets/js/sums.js). Usage: node scripts/test-live-background.mjs */
import { readValues, canvasSize, seedOf, eased, overSection, Pace, MOVES, STILL, HIDDEN } from '../modules/live-background/assets/js/sums.js';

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
const css = ( o ) => ( name ) => o[ name ] ?? '';

// Reading the settings from CSS.
is( 'nothing set: the defaults', readValues( css( {} ) ), { speed: 1, size: 1, amount: 0.5, angle: 0, pointer: 0.5, ground: 1, sections: 1, move: MOVES } );
is( 'percent to share', readValues( css( { '--rf-live-speed': ' 200', '--rf-live-size': '50', '--rf-live-amount': '100', '--rf-live-pointer': '0' } ) ), { speed: 2, size: 0.5, amount: 1, angle: 0, pointer: 0, ground: 1, sections: 1, move: MOVES } );
is( 'degrees to radians', readValues( css( { '--rf-live-angle': '180' } ) ).angle.toFixed( 4 ), '3.1416' );
is( 'nonsense and out of range are held', readValues( css( { '--rf-live-speed': 'abc', '--rf-live-size': '0', '--rf-live-amount': '900' } ) ), { speed: 1, size: 0.25, amount: 1, angle: 0, pointer: 0.5, ground: 1, sections: 1, move: MOVES } );
is( 'still', readValues( css( { '--rf-live-move': ' 0' } ) ).move, STILL );
is( 'see-through', readValues( css( { '--rf-live-ground': '0' } ) ).ground, 0 );
is( 'hidden', readValues( css( { '--rf-live-move': '-1' } ) ).move, HIDDEN );

// The page's look over a section's own background.
is( 'snow over a color and over a picture', [ 'snow', 'snow' ].map( ( look, i ) => overSection( { look, ground: 1, picture: 1 === i, color: true } ) ), [ true, true ] );
is( 'a filled look over a color, not over a picture', [ false, true ].map( ( picture ) => overSection( { look: 'mesh', ground: 1, picture, color: true } ) ), [ true, false ] );
is( 'see-through dots over a picture', overSection( { look: 'dots', ground: 0, picture: true, color: true } ), true );
is( 'a section with nothing of its own needs none', overSection( { look: 'snow', ground: 1, picture: false, color: false } ), false );

// How many pixels are drawn.
is( 'a sharp look on a normal screen', canvasSize( 800, 400, 1, 1, 1 ), { width: 800, height: 400, ratio: 1 } );
is( 'a soft look is drawn small', canvasSize( 800, 400, 1, 0.5, 1 ), { width: 400, height: 200, ratio: 0.5 } );
is( 'dense screens are held at 1.5', canvasSize( 400, 200, 3, 1, 1 ), { width: 600, height: 300, ratio: 1.5 } );
const big = canvasSize( 2560, 6000, 2, 1, 1 );
is( 'a very tall container is held under the limit', big.width * big.height <= 1.21e6, true );
is( 'and keeps its shape', Math.abs( ( big.width / big.height ) - ( 2560 / 6000 ) ) < 0.01, true );
is( 'never zero', canvasSize( 3, 0.4, 1, 0.3, 0.4 ).height, 1 );

// Each container has its own start, the same on every visit.
is( 'same id, same seed', seedOf( 'abc123' ), seedOf( 'abc123' ) );
is( 'other id, other seed', seedOf( 'abc123' ) === seedOf( 'abc124' ), false );
is( 'seed is small', seedOf( 'abc123' ) >= 0 && seedOf( 'abc123' ) < 100, true );

// Easing does not depend on the frame rate.
is( 'two half steps are one step', eased( eased( 0, 1, 50, 200 ), 1, 50, 200 ).toFixed( 6 ), eased( 0, 1, 100, 200 ).toFixed( 6 ) );

// Fast and slow devices.
const run = ( pace, ms, frames ) => {
	for ( let i = 0; i < frames; i++ ) {
		pace.frame( ms );
	}
	return [ pace.quality, pace.still ];
};
is( 'a fast device keeps full quality', run( new Pace(), 16.7, 1000 ), [ 1, false ] );
is( '120 Hz too', run( new Pace(), 8.3, 1000 ), [ 1, false ] );
is( 'a slow start of the page is forgiven', run( new Pace(), 80, 10 ), [ 1, false ] );
is( 'a slowish device: fewer pixels, still moving', run( new Pace(), 33, 1000 ), [ 0.5, false ] );
is( 'a very slow device: a still picture', run( new Pace(), 120, 600 ), [ 0.5, true ] );
is( 'in the editor it never stops', run( new Pace( true ), 120, 600 ), [ 0.5, false ] );
const pause = new Pace();
for ( let i = 0; i < 300; i++ ) {
	pause.frame( i % 50 ? 16 : 3000 );
}
is( 'coming back to the tab is not slowness', [ pause.quality, pause.still ], [ 1, false ] );

console.log( `live background: ${ pass } passed, ${ fail } failed` );
process.exit( fail ? 1 : 0 );

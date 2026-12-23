#!/usr/bin/env node
// Pure logic of the 3D Product Viewer (view.js): node scripts/test-product-viewer.mjs
import { cardPlace, facing, fitDistance, formatPlace, nearestTurn, parsePlace, readSettings } from '../modules/build-scene/assets/js/product/view.js';

let pass = 0;
let fail = 0;
const is = ( name, got, want ) => {
	const ok = JSON.stringify( got ) === JSON.stringify( want );
	if ( ok ) {
		pass++;
	} else {
		fail++;
	}
	if ( ! ok ) {
		console.log( `FAIL ${ name }\n  got  ${ JSON.stringify( got ) }\n  want ${ JSON.stringify( want ) }` );
	}
};
const ok = ( name, value ) => is( name, !! value, true );

// A place on the product: six numbers, written and read back the same; anything else is no place.
is( 'place written', formatPlace( [ 0.12345, -0.5, 0 ], [ 0, 1, 0 ] ), '0.123 -0.5 0 0 1 0' );
is( 'place read', parsePlace( '0.123 -0.5 0 0 1 0' ), { at: [ 0.123, -0.5, 0 ], out: [ 0, 1, 0 ] } );
for ( const bad of [ '', null, undefined, '1 2 3', 'a b c d e f', '1 2 3 4 5 6 7', '9 0 0 0 1 0', '0 0 0 NaN 1 0' ] ) {
	is( `no place: ${ bad }`, parsePlace( bad ), null );
}

// The view that shows a place from the front.
is( 'front', facing( [ 0, 0, 1 ], [ 0, 0, 0.5 ] ), { yaw: 0, pitch: 8 } );
is( 'right side', facing( [ 1, 0, 0 ], [ 0.5, 0, 0 ] ).yaw, 90 );
is( 'behind', Math.abs( facing( [ 0, 0, -1 ], [ 0, 0, -0.5 ] ).yaw ), 180 );
is( 'on top, a little to the left: from the left, higher up', facing( [ 0, 1, 0 ], [ -0.4, 0.3, 0 ] ), { yaw: -90, pitch: 55 } );
ok( 'under it: never from below the floor', facing( [ 0, -1, 0 ], [ 0, -0.5, 0.1 ] ).pitch >= 0 );

// The shortest way round.
is( 'over the back', nearestTurn( 170, -170 ), 190 );
is( 'after two turns', nearestTurn( 725, 10 ), 730 );
is( 'the same', nearestTurn( 30, 30 ), 30 );

// The camera is far enough for the whole product at any turn, on wide and narrow screens.
const seen = ( size, fov, aspect ) => {
	const d = fitDistance( size, fov, aspect );
	const half = Math.tan( ( fov / 2 ) * Math.PI / 180 );
	for ( let a = 0; a < 360; a += 5 ) {
		const r = a * Math.PI / 180;
		for ( const [ x, y, z ] of [ [ 1, 1, 1 ], [ 1, 1, -1 ], [ -1, 1, 1 ], [ 1, -1, 1 ] ].map( ( c ) => c.map( ( v, i ) => v * size[ i ] / 2 ) ) ) {
			const px = ( x * Math.cos( r ) ) + ( z * Math.sin( r ) );
			const depth = d - ( ( -x * Math.sin( r ) ) + ( z * Math.cos( r ) ) );
			if ( Math.abs( y ) > depth * half || Math.abs( px ) > depth * half * aspect ) {
				return false;
			}
		}
	}
	return true;
};
ok( 'tall on a phone', seen( [ 1, 3, 1 ], 30, 0.6 ) );
ok( 'wide on a phone', seen( [ 4, 0.5, 1 ], 30, 0.6 ) );
ok( 'wide on a screen', seen( [ 4, 0.5, 1 ], 30, 2.2 ) );
ok( 'flat', seen( [ 1, 0, 1 ], 30, 1 ) );

// The card: beside the marker where there is room, always inside the stage; a sheet at the bottom on narrow stages.
is( 'right of it', cardPlace( [ 300, 300 ], [ 240, 160 ], [ 1000, 600 ] ), { mode: 'right', x: 328, y: 220 } );
is( 'left near the right edge', cardPlace( [ 850, 300 ], [ 240, 160 ], [ 1000, 600 ] ), { mode: 'left', x: 582, y: 220 } );
is( 'not over the top', cardPlace( [ 300, 20 ], [ 240, 160 ], [ 1000, 600 ] ).y, 12 );
is( 'not under the bottom', cardPlace( [ 300, 590 ], [ 240, 160 ], [ 1000, 600 ] ).y, 428 );
is( 'narrow: a sheet', cardPlace( [ 100, 100 ], [ 240, 160 ], [ 390, 420 ] ).mode, 'sheet' );
is( 'no room on either side: a sheet', cardPlace( [ 300, 300 ], [ 300, 160 ], [ 600, 600 ] ).mode, 'sheet' );

// Settings as the panel has them -> what the viewer uses: clamped, with defaults, switches off only when turned off.
is( 'nothing set', readSettings( {} ), { angle: 30, tilt: 14, size: 100, spin: true, speed: 14, light: 'studio', strength: 100, shadow: true, tiltable: true, zoomable: true, maxZoom: 3 } );
is( 'switched off', [ 'spin', 'shadow', 'tiltable', 'zoomable' ].map( ( k ) => readSettings( { spin: '', shadow: '', can_tilt: '', can_zoom: '' } )[ k ] ), [ false, false, false, false ] );
is( 'out of range', readSettings( { start_angle: { size: 999 }, start_tilt: { size: -50 }, start_size: { size: 1 }, spin_speed: { size: 'x' }, light: 'disco', max_zoom: { size: 99 } } ), { angle: 180, tilt: 0, size: 50, spin: true, speed: 14, light: 'studio', strength: 100, shadow: true, tiltable: true, zoomable: true, maxZoom: 6 } );
is( 'an emptied slider is the default', readSettings( { start_angle: { size: '' }, start_size: { size: null } } ).angle, 30 );

console.log( `product viewer: ${ pass } passed, ${ fail } failed` );
process.exit( fail ? 1 : 0 );

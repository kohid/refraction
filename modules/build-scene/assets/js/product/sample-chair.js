import { CanvasTexture, Color, CylinderGeometry, Group, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/**
 * The sample product: an oak lounge chair with wool cushions, made in code (nothing to download). Metres.
 */

function drawn( size, paint, repeat ) {
	if ( 'undefined' === typeof document ) {
		return null;
	}

	const canvas = document.createElement( 'canvas' );
	canvas.width = size;
	canvas.height = size;
	let seed = 11;
	paint( canvas.getContext( '2d' ), size, () => ( ( seed = ( seed * 16807 ) % 2147483647 ) / 2147483647 ) );
	const texture = new CanvasTexture( canvas );
	texture.wrapS = RepeatWrapping;
	texture.wrapT = RepeatWrapping;
	texture.repeat.set( ...repeat );
	texture.anisotropy = 4;

	return texture;
}

const oakGrain = () => {
	const texture = drawn( 256, ( g, size, rand ) => {
		g.fillStyle = '#c69a68';
		g.fillRect( 0, 0, size, size );

		for ( let i = 0; i < 90; i++ ) {
			const x = rand() * size;
			g.strokeStyle = `rgba(${ 110 + ( rand() * 30 ) }, 72, 38, ${ 0.08 + ( rand() * 0.2 ) })`;
			g.lineWidth = 0.6 + ( rand() * 1.8 );
			g.beginPath();
			g.moveTo( x, 0 );
			g.bezierCurveTo( x + ( rand() * 14 ) - 7, size / 3, x + ( rand() * 14 ) - 7, size / 1.5, x, size );
			g.stroke();
		}
	}, [ 1, 1 ] );

	if ( texture ) {
		texture.colorSpace = SRGBColorSpace;
	}

	return texture;
};

const weave = () => drawn( 128, ( g, size, rand ) => {
	for ( let y = 0; y < size; y += 4 ) {
		for ( let x = 0; x < size; x += 4 ) {
			const up = ( ( x + y ) / 4 ) % 2 ? 150 : 95;
			const v = Math.round( up + ( rand() * 60 ) );
			g.fillStyle = `rgb(${ v },${ v },${ v })`;
			g.fillRect( x, y, 4, 4 );
		}
	}
}, [ 5, 5 ] );

export function sampleChair() {
	const oak = new MeshStandardMaterial( { name: 'Oak', color: new Color( '#ffffff' ), map: oakGrain(), roughness: 0.55 } );

	if ( ! oak.map ) {
		oak.color.set( '#c69a68' );
	}

	const bump = weave();
	const wool = new MeshStandardMaterial( { name: 'Wool', color: new Color( '#3d5a50' ), roughness: 0.96, bumpMap: bump, bumpScale: 1.4 } );
	const chair = new Group();
	chair.name = 'sample-chair';

	const add = ( name, geometry, material, at, turn = [ 0, 0, 0 ] ) => {
		const mesh = new Mesh( geometry, material );
		mesh.name = name;
		mesh.position.set( ...at );
		mesh.rotation.set( ...turn );
		chair.add( mesh );

		return mesh;
	};
	const box = ( w, h, d, r ) => new RoundedBoxGeometry( w, h, d, 5, r );
	// A round post from one point to another, thinner at its foot.
	const post = ( name, from, to, thin, thick ) => {
		const a = new Vector3( ...from );
		const b = new Vector3( ...to );
		const mesh = add( name, new CylinderGeometry( thick, thin, a.distanceTo( b ), 24 ), oak, a.clone().add( b ).multiplyScalar( 0.5 ).toArray() );
		mesh.quaternion.setFromUnitVectors( new Vector3( 0, 1, 0 ), b.sub( a ).normalize() );
	};

	for ( const side of [ -1, 1 ] ) {
		const word = side < 0 ? 'left' : 'right';
		const x = side * 0.36;
		post( `leg-front-${ word }`, [ x * 1.08, 0, 0.36 ], [ x, 0.585, 0.29 ], 0.013, 0.022 );
		post( `leg-back-${ word }`, [ x * 1.08, 0, -0.4 ], [ x, 0.575, -0.27 ], 0.013, 0.022 );
		add( `arm-${ word }`, box( 0.068, 0.032, 0.74, 0.014 ), oak, [ x, 0.598, 0.01 ], [ -0.035, 0, 0 ] );
		add( `rail-${ word }`, box( 0.026, 0.055, 0.6, 0.01 ), oak, [ x * 0.95, 0.31, 0 ], [ 0.07, 0, 0 ] );
		post( `back-post-${ word }`, [ side * 0.3, 0.29, -0.27 ], [ side * 0.29, 0.94, -0.47 ], 0.016, 0.014 );
	}

	add( 'rail-front', box( 0.7, 0.055, 0.026, 0.01 ), oak, [ 0, 0.33, 0.29 ] );
	add( 'rail-back', box( 0.7, 0.055, 0.026, 0.01 ), oak, [ 0, 0.29, -0.28 ] );
	[ 0.5, 0.66, 0.82, 0.93 ].forEach( ( y, i ) => add( `back-slat-${ i + 1 }`, box( 0.6, 0.045, 0.018, 0.008 ), oak, [ 0, y, -0.27 - ( ( y - 0.29 ) * 0.3077 ) ], [ -0.298, 0, 0 ] ) );
	add( 'seat-cushion', box( 0.63, 0.14, 0.62, 0.055 ), wool, [ 0, 0.405, 0.02 ], [ 0.07, 0, 0 ] );
	add( 'back-cushion', box( 0.61, 0.52, 0.13, 0.055 ), wool, [ 0, 0.705, -0.31 ], [ -0.298, 0, 0 ] );

	return chair;
}

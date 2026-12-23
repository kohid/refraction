/**
 * The pure sums of the 3D Product Viewer: settings, places on the product, the camera and the card beside a point.
 * Tested in scripts/test-product-viewer.mjs.
 */

const RAD = Math.PI / 180;

export const FOV = 30;

export const clamp = ( value, min, max ) => Math.max( min, Math.min( max, value ) );

/**
 * What the viewer uses, from the settings as the panel (and the page) has them. A switch saves '' when it is turned
 * off, so a missing one is on.
 *
 * @param {Object} s Settings by their panel names.
 * @return {Object} Clean values.
 */
export function readSettings( s ) {
	const number = ( name, min, max, fallback ) => {
		const raw = s[ name ] && 'object' === typeof s[ name ] ? s[ name ].size : s[ name ];
		const value = '' === raw || null === raw || undefined === raw ? NaN : Number( raw );

		return Number.isFinite( value ) ? clamp( value, min, max ) : fallback;
	};
	const on = ( name ) => 'yes' === ( s[ name ] ?? 'yes' );

	return {
		angle: number( 'start_angle', -180, 180, 30 ),
		tilt: number( 'start_tilt', 0, 80, 14 ),
		size: number( 'start_size', 50, 250, 100 ),
		spin: on( 'spin' ),
		speed: number( 'spin_speed', 2, 60, 14 ),
		light: [ 'daylight', 'studio', 'dusk' ].includes( s.light ) ? s.light : 'studio',
		strength: number( 'light_strength', 30, 200, 100 ),
		shadow: on( 'shadow' ),
		tiltable: on( 'can_tilt' ),
		zoomable: on( 'can_zoom' ),
		maxZoom: number( 'max_zoom', 1.5, 6, 3 ),
	};
}

/**
 * A place on the product: where it is from the middle of the model, as a share of the model's radius, and which way
 * the surface looks there. Kept as six numbers, so it stays on the same spot when the model is saved in another size.
 *
 * @param {string} text "x y z ox oy oz".
 * @return {{at: number[], out: number[]}|null} The place, or null when there is none.
 */
export function parsePlace( text ) {
	const n = String( text ?? '' ).trim().split( /\s+/ ).map( Number );

	return 6 === n.length && n.every( ( v ) => Number.isFinite( v ) && Math.abs( v ) <= 2 ) ? { at: n.slice( 0, 3 ), out: n.slice( 3 ) } : null;
}

export const formatPlace = ( at, out ) => [ ...at, ...out ].map( ( v ) => Number( v.toFixed( 3 ) ) + 0 ).join( ' ' );

/**
 * The view that shows a place well: from the side its surface looks to, a little from above.
 *
 * @param {number[]} out Which way the surface looks.
 * @param {number[]} at  Where it is.
 * @return {{yaw: number, pitch: number}} Degrees.
 */
export function facing( out, at ) {
	const flat = Math.hypot( out[ 0 ], out[ 2 ] ) > 0.25 ? out : at;
	const yaw = Math.hypot( flat[ 0 ], flat[ 2 ] ) > 0.01 ? Math.atan2( flat[ 0 ], flat[ 2 ] ) / RAD : 0;
	const up = Math.asin( clamp( out[ 1 ], -1, 1 ) ) / RAD;

	return { yaw: ( Math.round( yaw * 10 ) / 10 ) + 0, pitch: Math.round( clamp( 8 + ( up * 0.6 ), 2, 55 ) * 10 ) / 10 };
}

/**
 * The angle to turn to, the short way round, from any number of turns.
 *
 * @param {number} from Where the view is.
 * @param {number} to   Where it goes.
 * @return {number} `to`, whole turns added.
 */
export const nearestTurn = ( from, to ) => to + ( Math.round( ( from - to ) / 360 ) * 360 );

/**
 * How far the camera stands so that the whole product fits at every turn.
 *
 * @param {number[]} size   The model's width, height and depth.
 * @param {number}   fov    The camera's angle up and down, in degrees.
 * @param {number}   aspect The stage's width over its height.
 * @return {number} Distance from the middle.
 */
export function fitDistance( size, fov, aspect ) {
	const half = Math.tan( ( fov / 2 ) * RAD );
	const round = Math.hypot( size[ 0 ], size[ 2 ] ) / 2;
	// Seen a little from above, the depth adds to the height.
	const tall = ( size[ 1 ] / 2 ) + ( round * 0.25 );

	return ( Math.max( tall / half, round / ( half * aspect ) ) + round ) * 1.06;
}

/**
 * Where the card of a point goes: beside its marker, inside the stage; as a sheet along the bottom when there is no room.
 *
 * @param {number[]} marker Its middle.
 * @param {number[]} card   The card's width and height.
 * @param {number[]} stage  The stage's width and height.
 * @return {{mode: string, x: number, y: number}} right, left or sheet, and the card's corner.
 */
export function cardPlace( marker, card, stage ) {
	const gap = 28;
	const edge = 12;
	const y = Math.max( edge, Math.min( stage[ 1 ] - card[ 1 ] - edge, marker[ 1 ] - ( card[ 1 ] / 2 ) ) );

	if ( stage[ 0 ] >= 560 ) {
		if ( marker[ 0 ] + gap + card[ 0 ] + edge <= stage[ 0 ] ) {
			return { mode: 'right', x: Math.max( edge, marker[ 0 ] + gap ), y };
		}

		if ( marker[ 0 ] - gap - card[ 0 ] >= edge ) {
			return { mode: 'left', x: Math.min( stage[ 0 ] - card[ 0 ] - edge, marker[ 0 ] - gap - card[ 0 ] ), y };
		}
	}

	return { mode: 'sheet', x: edge, y: stage[ 1 ] - card[ 1 ] - edge };
}

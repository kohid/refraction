/**
 * Live Background: the looks, written for Refraction. Each is a small GLSL program that says the color of one point.
 *
 * What a look can use: `P` the point in CSS pixels from the bottom left, `R` the box in CSS pixels, `T` its time in seconds,
 * `S` size, `A` amount (0 to 1), `D` direction as a vector, `M` the pointer in CSS pixels, `Q` how much the pointer does now
 * (0 to 1), `K` the container's own start, `U` canvas pixels per CSS pixel, `C1` to `C4` the colors, `G` see effects.js.
 * It gives `vec4( color, opacity )`, the color not multiplied by the opacity.
 *
 * `detail` is how sharp it must be drawn (1 = every pixel), `moment` a good time for the still picture.
 */

import { EFFECTS } from './effects';

const HEAD = `
precision highp float;
uniform vec2 R, M, D;
uniform float T, S, A, Q, K, U, G;
uniform vec3 C1, C2, C3, C4;

float rnd( vec2 p ) {
	vec3 q = fract( vec3( p.xyx ) * 0.1031 );
	q += dot( q, q.yzx + 33.33 );
	return fract( ( q.x + q.y ) * q.z );
}

vec2 rnd2( vec2 p ) {
	return vec2( rnd( p ), rnd( p + 71.7 ) );
}

vec3 turn( vec3 p ) {
	p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
	p += dot( p, p.yxz + 33.33 );
	return fract( ( p.xxy + p.yxx ) * p.zyx ) * 2.0 - 1.0;
}

// Smooth noise in three dimensions (the third is time), about -1 to 1.
float noise( vec3 p ) {
	vec3 i = floor( p ), f = p - i, u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
	vec2 o = vec2( 0.0, 1.0 );
	return 1.4 * mix(
		mix( mix( dot( turn( i ), f ), dot( turn( i + o.yxx ), f - o.yxx ), u.x ),
			mix( dot( turn( i + o.xyx ), f - o.xyx ), dot( turn( i + o.yyx ), f - o.yyx ), u.x ), u.y ),
		mix( mix( dot( turn( i + o.xxy ), f - o.xxy ), dot( turn( i + o.yxy ), f - o.yxy ), u.x ),
			mix( dot( turn( i + o.xyy ), f - o.xyy ), dot( turn( i + 1.0 ), f - 1.0 ), u.x ), u.y ), u.z );
}

// Mixed as light, so that two colors do not turn grey between them.
vec3 blend( vec3 a, vec3 b, float k ) {
	return sqrt( mix( a * a, b * b, clamp( k, 0.0, 1.0 ) ) );
}

vec3 ramp( float k ) {
	k = clamp( k, 0.0, 1.0 ) * 3.0;
	return k < 1.0 ? blend( C1, C2, k ) : k < 2.0 ? blend( C2, C3, k - 1.0 ) : blend( C3, C4, k - 2.0 );
}

vec3 inks( float k ) {
	k = clamp( k, 0.0, 1.0 ) * 2.0;
	return k < 1.0 ? blend( C2, C3, k ) : blend( C3, C4, k - 1.0 );
}

// Ink on the look's own ground, or on nothing (G is 0).
vec4 over( vec3 ground, float o, vec3 ink ) {
	o = clamp( o, 0.0, 1.0 );
	float all = o + G * ( 1.0 - o );
	return all > 0.0 ? vec4( ( ink * o + ground * ( all - o ) ) / all, all ) : vec4( 0.0 );
}

// 1 at the pointer, 0 far from it.
float near( vec2 p, float reach ) {
	vec2 d = ( p - M ) / reach;
	return Q * exp( -dot( d, d ) );
}
`;

const FOOT = `
void main() {
	vec4 c = look( gl_FragCoord.xy / U );
	c.a = clamp( c.a, 0.0, 1.0 );
	// A trace of grain: no steps in a long soft gradient.
	c.rgb = clamp( c.rgb + ( rnd( gl_FragCoord.xy + 0.5 ) - 0.5 ) / 128.0, 0.0, 1.0 );
	gl_FragColor = vec4( c.rgb * c.a, c.a );
}`;

// Things that fall: the piece in this square of the grid, where it is and how the pointer pushes it. `z` is the layer: 0 far,
// 2 near. Each look says what one piece looks like with `piece( from its middle in px, its radius, its own numbers, layer )`.
const falling = ( speed, near, piece ) => `
${ piece }
vec4 look( vec2 P ) {
	vec4 all = vec4( 0.0 );
	for ( int l = 0; l < 3; l++ ) {
		float z = float( l ), cell = mix( 62.0, ${ near }, z / 2.0 ) * mix( 1.0, S, 0.6 );
		vec2 drift = K + z * 19.3 - D * T * mix( 0.45, 1.0, z / 2.0 ) * ${ speed } / cell;
		vec2 p = P / cell + drift, id = floor( p );
		for ( int y = -1; y <= 1; y++ ) {
			for ( int x = -1; x <= 1; x++ ) {
				vec2 c = id + vec2( float( x ), float( y ) );
				if ( rnd( c + z * 7.0 ) > 0.1 + A * 0.85 ) { continue; }
				vec2 own = rnd2( c + z * 3.0 + 5.0 );
				vec2 at = c + 0.5 + 0.3 * sin( T * ( 0.35 + 0.5 * rnd2( c + 3.0 ) ) + 6.28 * rnd2( c + 9.0 ) );
				vec2 away = at - M / cell - drift;
				at += away / ( length( away ) + 0.01 ) * near( ( at - drift ) * cell, 130.0 ) * 0.6;
				vec4 one = piece( ( p - at ) * cell, own, c, z );
				all = vec4( mix( all.rgb, one.rgb, one.a ), one.a + all.a * ( 1.0 - one.a ) );
			}
		}
	}
	return all.a > 0.0 ? vec4( all.rgb / all.a, all.a ) : all;
}`;

export const LOOKS = {
	soft: {
		detail: 0.4,
		moment: 9,
		code: `
vec4 look( vec2 P ) {
	float unit = 560.0 * S;
	vec2 p = P / unit + K;
	p += ( M - P ) / unit * near( P, 260.0 ) * 0.7;
	float t = T * 0.09;
	p += 0.5 * vec2( noise( vec3( p * 0.9, t ) ), noise( vec3( p * 0.9 + 9.0, t ) ) );
	p += 0.22 * vec2( noise( vec3( p * 1.9 + 3.0, t * 1.3 ) ), noise( vec3( p * 1.9 + 17.0, t * 1.3 ) ) );
	// Along the colors in their order: neighbours mix clean, far ones never meet in grey.
	float k = 0.5 + 0.85 * noise( vec3( p * 0.95 + 21.0, t ) ) + 0.35 * noise( vec3( p * 0.6 + 47.0, t * 0.8 ) );
	vec3 c = ramp( smoothstep( 0.02, 0.98, k ) );
	// Light lying on it.
	float lit = noise( vec3( p * 1.25 + 63.0, t * 1.2 ) );
	return vec4( blend( c, ramp( smoothstep( 0.02, 0.98, k ) + 0.3 ), smoothstep( 0.05, 0.6, lit ) ), 1.0 );
}`,
	},
	silk: {
		detail: 0.6,
		moment: 6,
		code: `
float fold( vec2 p, float t ) {
	p += 0.5 * vec2( noise( vec3( p * 0.6, t ) ), noise( vec3( p * 0.6 + 13.0, t ) ) );
	float w = p.x * 1.5 + p.y * 0.9;
	return sin( w * 2.1 + 1.8 * noise( vec3( p * 0.55 + 5.0, t * 0.8 ) ) + t )
		+ 0.45 * sin( w * 4.7 - 2.4 * noise( vec3( p * 0.8 + 31.0, t ) ) - t * 1.4 );
}
vec4 look( vec2 P ) {
	float unit = 420.0 * S;
	vec2 p = P / unit + K;
	float t = T * 0.16;
	vec2 away = ( P - M ) / unit;
	p += away * near( P, 220.0 ) * 0.5 * sin( length( away ) * 9.0 - T * 2.2 );
	float h = fold( p, t );
	vec2 slope = vec2( fold( p + vec2( 0.02, 0.0 ), t ) - h, fold( p + vec2( 0.0, 0.02 ), t ) - h ) / 0.02;
	vec3 n = normalize( vec3( -slope * 0.32, 1.0 ) );
	float lit = dot( n, normalize( vec3( -0.45, 0.6, 0.75 ) ) );
	vec3 c = ramp( 0.12 + 0.62 * smoothstep( -1.45, 1.45, h ) );
	c *= 0.62 + 0.5 * lit;
	c += pow( max( lit, 0.0 ), 14.0 ) * 0.3 * C4;
	return vec4( c, 1.0 );
}`,
	},
	fog: {
		detail: 0.35,
		moment: 12,
		angle: true,
		code: `
vec4 look( vec2 P ) {
	float unit = 380.0 * S;
	vec2 p = P / unit + K - D * T * 0.07;
	float t = T * 0.06;
	p += 0.6 * vec2( noise( vec3( p * 0.8, t ) ), noise( vec3( p * 0.8 + 11.0, t ) ) );
	float d = 0.0, k = 0.55;
	vec2 q = p;
	for ( int i = 0; i < 4; i++ ) {
		d += k * noise( vec3( q, t * 1.5 + float( i ) ) );
		q = q * 2.03 + 7.1 - D * T * 0.02;
		k *= 0.5;
	}
	d = smoothstep( -0.42 - 0.35 * A, 0.75 - 0.5 * A, d );
	d *= 1.0 - 0.95 * near( P, 190.0 );
	return vec4( blend( C2, C4, 0.5 + 0.8 * noise( vec3( p * 0.5 + 40.0, t ) ) ), d );
}`,
	},
	waves: {
		detail: 1,
		moment: 4,
		amount: 'waves',
		code: `
vec4 look( vec2 P ) {
	float count = floor( 2.0 + A * 5.0 + 0.5 ), unit = 520.0 * S, t = T * 0.5;
	vec3 col = C1;
	float all = 0.0;
	for ( int i = 0; i < 7; i++ ) {
		float n = float( i );
		if ( n >= count ) { break; }
		float k = n / max( 1.0, count - 1.0 );
		float x = P.x / unit + K + n * 1.7, dir = mod( n, 2.0 ) * 2.0 - 1.0;
		float swing = min( R.y * 0.16, 90.0 * S );
		float h = R.y * mix( 0.68, 0.2, k )
			+ swing * ( 0.6 * sin( x * 2.3 + t * ( 0.55 + 0.13 * n ) * dir ) + 0.4 * noise( vec3( x * 1.3, t * 0.22, n * 5.0 ) ) );
		h += near( vec2( P.x, M.y ), 170.0 * S + 40.0 ) * swing * 0.9 * ( 1.0 - 0.6 * k );
		float inside = smoothstep( -0.75, 0.75, ( h - P.y ) * U );
		float o = inside * mix( 0.5, 0.92, k ) * mix( 1.0, 0.72, smoothstep( 0.0, R.y * 0.5, h - P.y ) );
		vec3 c = ramp( 1.0 - k );
		float next = o + all * ( 1.0 - o );
		col = next > 0.0 ? ( c * o + col * all * ( 1.0 - o ) ) / next : c;
		all = next;
	}
	return vec4( col, all );
}`,
	},
	particles: {
		detail: 1,
		moment: 3,
		amount: 'how-many',
		angle: true,
		code: `
vec4 look( vec2 P ) {
	vec3 col = vec3( 0.0 );
	float all = 0.0;
	for ( int l = 0; l < 3; l++ ) {
		float z = float( l ), cell = mix( 58.0, 128.0, z / 2.0 ) * mix( 1.0, S, 0.5 );
		vec2 drift = K + z * 19.3 - D * T * mix( 9.0, 26.0, z / 2.0 ) / cell;
		vec2 p = P / cell + drift;
		vec2 id = floor( p );
		for ( int y = -1; y <= 1; y++ ) {
			for ( int x = -1; x <= 1; x++ ) {
				vec2 c = id + vec2( float( x ), float( y ) );
				float who = rnd( c + z * 7.0 );
				if ( who > 0.12 + A * 0.85 ) { continue; }
				vec2 at = c + 0.5 + 0.34 * sin( T * ( 0.25 + 0.4 * rnd2( c + 3.0 ) ) + 6.28 * rnd2( c + 9.0 ) );
				// The pointer pushes it aside, no further than its neighbours are looked for.
				vec2 away = at - M / cell - drift;
				at += away / ( length( away ) + 0.01 ) * near( ( at - drift ) * cell, 120.0 ) * 0.62;
				float r = mix( 1.7, 6.2, z / 2.0 ) * ( 0.55 + 0.9 * rnd( c + 5.0 ) ) * S;
				float d = length( p - at ) * cell;
				float soft = 0.7 + z * 1.1;
				float o = smoothstep( r + soft, r - soft, d ) * mix( 0.95, 0.5, z / 2.0 );
				o += 0.22 * exp( -d * d / ( r * r * 7.0 ) );
				o *= 0.75 + 0.25 * sin( T * ( 0.5 + who * 1.4 ) + who * 90.0 );
				vec3 ink = ramp( rnd( c + 13.0 ) );
				col += ink * o;
				all += o;
			}
		}
	}
	return all > 0.0 ? vec4( col / all, all ) : vec4( 0.0 );
}`,
	},
	petals: {
		detail: 1,
		moment: 6,
		amount: 'how-many',
		angle: true,
		code: falling( '58.0', '165.0', `
// A cherry petal from its foot (0, 0) to its notched tip (0, 1): below 0 is inside.
float petal( vec2 q ) {
	float u = q.y / ( 1.0 - 0.13 * smoothstep( 0.24, 0.0, abs( q.x ) ) );
	if ( u <= 0.0 || u >= 1.0 ) { return 0.3; }
	return abs( q.x ) - 0.43 * pow( sin( 3.1416 * pow( u, 1.3 ) ), 0.62 );
}
vec4 piece( vec2 d, vec2 own, vec2 c, float z ) {
	float r = mix( 9.0, 27.0, z / 2.0 ) * ( 0.7 + 0.5 * own.x ) * S;
	if ( dot( d, d ) > r * r * 1.5 ) { return vec4( 0.0 ); }
	float a = 6.28 * own.y + T * ( own.x - 0.5 ) * 0.9 + 0.5 * sin( T * 0.7 + own.x * 40.0 );
	vec2 q = mat2( cos( a ), sin( a ), -sin( a ), cos( a ) ) * d / r;
	float soft = ( 0.6 + 0.9 * abs( z - 1.0 ) ) / r, out1, u, flip = 1.0;
	vec3 ink = ramp( 0.42 + 0.5 * rnd( c + 21.0 ) );
	if ( rnd( c + 33.0 ) > 0.86 ) {
		// A whole flower: the same petal five times around the middle.
		q *= 1.05;
		float s = mod( atan( q.x, q.y ) + 0.6283, 1.2566 ) - 0.6283;
		u = length( q );
		out1 = petal( u * vec2( sin( s ), cos( s ) ) * vec2( 1.12, 1.0 ) );
		// Each petal a little darker towards its neighbour, the middle darkest.
		ink = blend( ink, C1, smoothstep( 0.42, 0.05, u ) * 0.85 + 0.3 * smoothstep( 0.35, 0.62, abs( s ) ) );
		float dots = length( vec2( u - 0.3, s * 0.3 ) ) - 0.035;
		ink = blend( ink, C1, smoothstep( soft, -soft, dots ) );
	} else {
		// It turns over while it falls: narrower, and its paler back shows.
		flip = cos( T * ( 0.6 + own.x ) + own.y * 6.28 );
		q.x /= 0.3 + 0.7 * abs( flip );
		q = q * 0.85 + vec2( 0.09 * q.y * q.y, 0.5 );
		u = q.y;
		out1 = petal( q );
		ink = blend( ink, C1, smoothstep( 0.55, 0.0, u ) * 0.55 );
		ink = blend( ink, C4, flip < 0.0 ? 0.45 : 0.12 * flip );
	}
	return vec4( ink, smoothstep( soft, -soft, out1 ) * mix( 0.75, 0.95, z / 2.0 ) );
}` ),
	},
	snow: {
		detail: 1,
		moment: 5,
		amount: 'how-many',
		angle: true,
		code: falling( '44.0', '150.0', `
float line( vec2 p, vec2 a, vec2 b ) {
	vec2 q = p - a, e = b - a;
	return length( q - e * clamp( dot( q, e ) / dot( e, e ), 0.0, 1.0 ) );
}
vec4 piece( vec2 d, vec2 own, vec2 c, float z ) {
	float far = length( d );
	vec3 ink = ramp( 0.08 + 0.92 * rnd( c + 21.0 ) );
	if ( z < 0.5 || own.x < 0.3 ) {
		// Far off, and between the large ones: only a soft dot.
		float r = mix( 1.5, 4.2, z / 2.0 ) * ( 0.7 + 0.6 * own.y ) * S;
		return vec4( ink, smoothstep( r + 1.0 + z, r - 1.0 - z, far ) * 0.8 );
	}
	float r = mix( 5.0, 19.0, z / 2.0 ) * ( 0.65 + 0.6 * own.y ) * S;
	if ( far > r * 1.15 ) { return vec4( 0.0 ); }
	// One arm with its branches, six times and mirrored. Where the branches sit differs from flake to flake.
	float a = atan( d.y, d.x ) + own.y * 6.28 + T * ( own.x - 0.65 ) * 0.8;
	a = abs( mod( a + 0.5236, 1.0472 ) - 0.5236 );
	vec2 q = far / r * vec2( cos( a ), sin( a ) ), way = vec2( 0.5, 0.866 );
	vec2 how = rnd2( c + 41.0 );
	float one = 0.3 + 0.14 * how.x, two = 0.62 + 0.1 * how.y;
	float w = line( q, vec2( 0.0 ), vec2( 1.0, 0.0 ) );
	w = min( w, line( q, vec2( one, 0.0 ), vec2( one, 0.0 ) + way * ( 0.2 + 0.12 * how.y ) ) );
	w = min( w, line( q, vec2( two, 0.0 ), vec2( two, 0.0 ) + way * ( 0.16 + 0.12 * how.x ) ) );
	if ( how.x > 0.5 ) { w = min( w, abs( dot( q, vec2( 0.866, 0.5 ) ) - 0.2 ) ); }
	float thick = max( 0.045 * r, 0.55 );
	return vec4( ink, smoothstep( thick + 0.6, thick - 0.6, w * r ) * 0.95 );
}` ),
	},
	lines: {
		detail: 1,
		moment: 5,
		amount: 'lines',
		code: `
float land( vec2 P ) {
	vec2 p = P / ( 430.0 * S ) + K;
	float t = T * 0.045;
	return 0.62 * noise( vec3( p, t ) ) + 0.2 * noise( vec3( p * 2.1 + 8.0, t * 1.4 ) ) + 0.42 * near( P, 150.0 );
}
vec4 look( vec2 P ) {
	float steps = 6.0 + A * 22.0, e = 1.0;
	float h = land( P );
	vec2 g = vec2( land( P + vec2( e, 0.0 ) ) - h, land( P + vec2( 0.0, e ) ) - h ) / e;
	float v = h * steps, i = floor( v + 0.5 );
	float d = abs( v - i ) / max( length( g ) * steps, 0.0006 );
	float main = step( abs( mod( i, 5.0 ) ), 0.5 );
	float w = mix( 0.55, 1.15, main );
	float o = smoothstep( w + 0.55 / U + 0.25, w - 0.35, d ) * mix( 0.6, 1.0, main );
	return vec4( ramp( 0.5 + h * 0.75 ), o );
}`,
	},
	lights: {
		detail: 0.5,
		moment: 8,
		amount: 'curtains',
		code: `
vec4 look( vec2 P ) {
	float count = floor( 1.0 + A * 4.0 + 0.5 ), unit = 700.0 * S, t = T * 0.12;
	vec3 col = vec3( 0.0 );
	float all = 0.0;
	for ( int i = 0; i < 5; i++ ) {
		float n = float( i );
		if ( n >= count ) { break; }
		float x = P.x / unit + K + n * 4.3;
		x += 0.35 * noise( vec3( x * 0.9, P.y / unit * 0.5, t + n ) );
		float foot = R.y * ( 0.2 + 0.34 * n / max( 1.0, count ) + 0.17 * noise( vec3( x * 1.1, t * 1.2, n * 3.0 ) ) );
		foot -= near( vec2( P.x, M.y ), 190.0 ) * R.y * 0.1;
		float y = ( P.y - foot ) / ( R.y * 0.42 );
		float fall = y > 0.0 ? exp( -y * 2.1 ) * smoothstep( 0.0, 0.05, y ) : 0.0;
		fall += 0.35 * exp( -abs( y ) * 9.0 );
		float rays = 0.62 + 0.38 * noise( vec3( x * 13.0, y * 0.35, t * 2.6 ) ) + 0.22 * noise( vec3( x * 34.0, 0.0, t * 3.0 ) );
		float wide = 0.45 + 0.75 * smoothstep( -0.5, 0.45, noise( vec3( x * 0.8 + 20.0, t * 0.8, n ) ) );
		float o = fall * rays * wide * ( 1.0 + 0.5 * near( P, 210.0 ) );
		vec3 c = y < 0.45 ? blend( C3, C2, y / 0.45 ) : blend( C2, C1, ( y - 0.45 ) / 0.9 );
		col += c * o;
		all += o;
	}
	return all > 0.0 ? vec4( col / all, 1.0 - exp( -all * 1.5 ) ) : vec4( 0.0 );
}`,
	},
	drops: {
		detail: 0.8,
		moment: 7,
		amount: 'drops',
		code: `
vec4 look( vec2 P ) {
	float count = floor( 3.0 + A * 9.0 + 0.5 ), t = T * 0.16;
	float base = clamp( min( R.x, R.y ) * 0.17, 34.0, 130.0 ) * S;
	float f = 0.0, k = 0.0;
	vec2 g = vec2( 0.0 );
	vec3 c = vec3( 0.0 );
	for ( int i = 0; i < 13; i++ ) {
		float n = float( i ), r = base * 0.8 * Q;
		vec2 at = M;
		if ( n < count ) {
			vec2 a = rnd2( vec2( n + 1.0, K ) ), b = rnd2( vec2( n + 31.0, K ) );
			at = R * ( 0.5 + 0.5 * vec2( sin( t * ( 0.5 + a.x ) + a.y * 6.28 ), sin( t * ( 0.45 + b.x ) + b.y * 6.28 ) ) );
			r = base * ( 0.55 + 0.75 * rnd( vec2( n, 5.0 ) ) );
		} else if ( n < 11.5 ) { continue; }
		vec2 d = P - at;
		float w = r * r / ( dot( d, d ) + 1.0 ), w2 = w * w;
		f += w;
		k += w2;
		g += d / ( length( d ) + 0.001 ) * w2;
		c += ramp( n < count ? n / ( count - 1.0 ) : 0.66 ) * w2;
	}
	float o = smoothstep( 1.0 - 0.02 / U, 1.0 + 0.035 / U, f );
	c /= max( k, 0.0001 );
	// Round like a ball: how steep it is there follows from the pull.
	vec2 side = g / max( k, 0.0001 ) / sqrt( max( f, 1.0 ) );
	vec3 n = vec3( side, sqrt( max( 0.0, 1.0 - dot( side, side ) ) ) );
	float lit = dot( n, normalize( vec3( -0.5, 0.7, 0.8 ) ) );
	c = c * ( 0.7 + 0.42 * lit ) + pow( max( lit, 0.0 ), 26.0 ) * 0.35;
	return vec4( c, o );
}`,
	},
	...EFFECTS,
};

export const source = ( look ) => HEAD + LOOKS[ look ].code + FOOT;

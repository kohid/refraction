/**
 * Live Background: 21 more looks (0.204.0-foundation.8), written for Refraction. What a look can use is at the top of looks.js.
 * Besides: `G` says whether the look brings its own ground (1) or lets the container's background through (0): give
 * `over( ground, how much ink, ink )`. `inks( k )` runs through C2, C3 and C4, for looks whose ground is C1.
 */

// Little stars in the squares of a grid, twinkling. Their glow ends inside their own square.
const STARS = `
float stars( vec2 p, float cell, float few, float r ) {
	vec2 q = p / cell, id = floor( q );
	float who = rnd( id );
	if ( who > few ) { return 0.0; }
	vec2 own = rnd2( id + 5.0 );
	float d = length( q - id - 0.25 - 0.5 * own ) * cell;
	r *= 0.45 + 0.9 * own.y * own.y;
	float lit = smoothstep( r + 0.7, r - 0.5, d ) + 0.5 * exp( -d * d / ( r * r * 5.0 ) ) * smoothstep( cell * 0.25, 0.0, d );
	return lit * ( 0.62 + 0.38 * sin( T * ( 0.6 + own.x * 1.8 ) + who * 99.0 ) );
}`;

// Pools of color without a hard edge.
const POOLS = `
vec3 pools( vec2 P, float t ) {
	vec2 p = P / 560.0 + K;
	p += 0.45 * vec2( noise( vec3( p * 0.8, t ) ), noise( vec3( p * 0.8 + 9.0, t ) ) );
	return ramp( smoothstep( 0.0, 1.0, 0.42 + 0.95 * noise( vec3( p, t ) ) + 0.3 * noise( vec3( p * 0.55 + 31.0, t ) ) ) );
}`;

export const EFFECTS = {
	fluted: {
		detail: 1,
		moment: 5,
		code: `${ POOLS }
vec4 look( vec2 P ) {
	float rib = 34.0 * S, x = P.x / rib, f = fract( x ) - 0.5;
	// Every rib is a lens: it shows a wide piece of what lies behind it, squeezed.
	vec2 q = vec2( ( floor( x ) + 0.5 + f * ( 1.5 + 11.0 * A ) ) * rib, P.y + 26.0 * f * f * rib * A );
	q += ( M - q ) * near( q, 260.0 ) * 0.22;
	vec3 c = pools( q, T * 0.1 );
	float side = abs( f ) * 2.0;
	c *= 1.0 - 0.38 * smoothstep( 0.62, 1.0, side );
	c = blend( c, C4, 0.4 * smoothstep( 0.1, 0.0, abs( f + 0.4 ) ) * ( 0.3 + 0.7 * A ) );
	return vec4( c, 1.0 );
}`,
	},
	riso: {
		detail: 1,
		moment: 5,
		amount: true,
		ground: true,
		code: `
// The order in which the dots of a 4 by 4 square fill up.
float order( vec2 c ) {
	vec2 a = mod( c, 2.0 ), b = floor( mod( c, 4.0 ) / 2.0 );
	return ( ( 3.0 * a.y + 2.0 * a.x - 4.0 * a.x * a.y ) * 4.0 + 3.0 * b.y + 2.0 * b.x - 4.0 * b.x * b.y + 0.5 ) / 16.0;
}
vec4 look( vec2 P ) {
	float cell = max( 1.5, 4.0 * S );
	vec2 id = floor( P / cell ), p = ( id + 0.5 ) * cell / 470.0 + K;
	float t = T * 0.14;
	p += 0.42 * vec2( noise( vec3( p, t ) ), noise( vec3( p + 7.0, t ) ) );
	float k = 0.5 + 0.5 * sin( ( p.x * 0.55 + p.y ) * 4.4 + 2.2 * noise( vec3( p * 0.8, t ) ) + T * 0.22 );
	k = k * ( 0.5 + A ) + 0.45 * near( ( id + 0.5 ) * cell, 150.0 );
	float v = clamp( k, 0.0, 0.999 ) * 3.0 + order( id ) - 0.02;
	float n = floor( v );
	vec2 d = abs( fract( P / cell ) - 0.5 );
	float dot1 = smoothstep( 0.5, 0.5 - 0.8 / ( cell * U ), max( d.x, d.y ) - 0.06 );
	// Ink that did not take everywhere.
	float worn = 0.86 + 0.14 * rnd( floor( P * 0.8 ) + 3.0 );
	return over( C1, step( 0.5, n ) * dot1 * worn, n < 1.5 ? C2 : n < 2.5 ? C3 : C4 );
}`,
	},
	shimmer: {
		detail: 1,
		moment: 4,
		amount: true,
		ground: true,
		code: `
vec4 look( vec2 P ) {
	float unit = 620.0 * S, t = T * 0.16;
	vec2 p = P / unit + K;
	float w = p.x * 0.8 + p.y + 0.5 * noise( vec3( p * 0.9, t * 0.6 ) );
	float sheen = pow( 0.5 + 0.5 * sin( w * 3.6 - T * 0.32 + 1.4 * noise( vec3( p * 1.3 + 4.0, t ) ) ), 2.2 );
	sheen = min( 1.0, sheen + 0.75 * near( P, 210.0 ) );
	// Two sheets of grain that take turns.
	vec2 g = floor( P * 0.85 );
	float s = T * 5.0, n = floor( s );
	float grain = mix( rnd( g + mod( n, 61.0 ) * 3.1 ), rnd( g + mod( n + 1.0, 61.0 ) * 3.1 ), s - n );
	// Satin first; the grain only roughens it, with a bright fleck here and there.
	float o = sheen * ( 0.34 + ( grain - 0.5 ) * ( 0.12 + 0.36 * A ) ) + ( 0.05 + 0.9 * sheen ) * A * pow( grain, 22.0 ) + 0.05 * A * grain;
	return over( C1, o, inks( sheen * 0.62 + 0.38 * pow( grain, 8.0 ) ) );
}`,
	},
	dots: {
		detail: 1,
		moment: 3,
		amount: true,
		angle: true,
		ground: true,
		code: `
vec4 look( vec2 P ) {
	float cell = 24.0 * S;
	vec2 at = ( floor( P / cell ) + 0.5 ) * cell;
	float k = 0.5 + 0.5 * sin( dot( at, D ) / ( 105.0 * mix( 1.0, S, 0.5 ) ) - T * 1.15 + 2.1 * noise( vec3( at * 0.0032 + K, T * 0.1 ) ) );
	k = min( 1.0, k * k + near( at, 130.0 ) );
	float r = cell * ( 0.06 + ( 0.06 + 0.26 * A ) * k ), soft = 0.7 / U;
	float o = smoothstep( r + soft, r - soft, length( P - at ) ) * ( 0.42 + 0.58 * k );
	return over( C1, o, inks( k ) );
}`,
	},
	smoke: {
		detail: 0.45,
		moment: 10,
		amount: true,
		ground: true,
		code: `
vec4 look( vec2 P ) {
	float unit = 430.0 * S, t = T * 0.075;
	vec2 p = P / unit + K, away = ( P - M ) / unit;
	// The pointer stirs it.
	p += vec2( -away.y, away.x ) * near( P, 190.0 ) * 1.5;
	p.y -= t * 0.7;
	vec2 a = vec2( noise( vec3( p, t ) ), noise( vec3( p + 5.2, t ) ) );
	vec2 b = p + 1.15 * a;
	vec2 c = vec2( noise( vec3( b * 1.7 + 1.7, t * 1.4 ) ), noise( vec3( b * 1.7 + 9.2, t * 1.4 ) ) );
	vec2 q = b + 0.62 * c;
	float d = 0.55 * noise( vec3( q * 1.5, t ) ) + 0.26 * noise( vec3( q * 3.3 + 3.0, t * 1.6 ) ) + 0.13 * noise( vec3( q * 6.7, t * 2.0 ) );
	d = smoothstep( -0.2 - 0.35 * A, 0.62 - 0.32 * A, d + 0.22 * length( c ) );
	return over( C1, d * d * ( 3.0 - 2.0 * d ) * 0.95, inks( 0.5 + 0.9 * a.x + 0.7 * c.y ) );
}`,
	},
	rays: {
		detail: 0.5,
		moment: 6,
		amount: true,
		ground: true,
		code: `
vec4 look( vec2 P ) {
	// D is where the light goes, so it comes from the edge behind it.
	vec2 from = R * 0.5 - D / max( abs( D.x ), abs( D.y ) ) * R * 0.56, d;
	from += ( M - R * 0.5 ) * Q * 0.12;
	d = P - from;
	float far = length( d ), reach = length( R * D ) + 0.35 * length( R );
	float a = atan( D.x * d.y - D.y * d.x, dot( D, d ) ) / S, t = T * 0.13;
	float w = 0.5 + 0.75 * noise( vec3( a * 4.2, t, K ) ) + 0.45 * noise( vec3( a * 10.5, t * 1.5, K + 8.0 ) );
	w += 0.2 * noise( vec3( a * 27.0, t * 2.0, K + 3.0 ) );
	w = smoothstep( 0.75 - 0.7 * A, 1.4 - 0.45 * A, w );
	float k = far / reach;
	float o = w * 1.25 * exp( -k * 1.25 ) * ( 1.0 - 0.7 * smoothstep( 0.5, 1.2, k ) );
	float core = exp( -k * k * 26.0 );
	o += core * 0.8 + 0.25 * near( P, 230.0 ) * w;
	// Dust in the light.
	o *= 0.92 + 0.16 * noise( vec3( P / 90.0, T * 0.3 ) );
	return over( C1, o, inks( 1.05 * core + 0.55 * ( 1.0 - k ) * w ) );
}`,
	},
	holo: {
		detail: 1,
		moment: 5,
		amount: true,
		ground: true,
		code: `
vec3 circle4( float k ) {
	k = fract( k ) * 4.0;
	return k < 1.0 ? blend( C1, C2, k ) : k < 2.0 ? blend( C2, C3, k - 1.0 ) : k < 3.0 ? blend( C3, C4, k - 2.0 ) : blend( C4, C1, k - 3.0 );
}
vec4 look( vec2 P ) {
	float unit = 330.0 * S;
	vec2 p = P / unit + K, tilt = ( M - R * 0.5 ) / max( R.x, R.y ) * Q;
	float w = noise( vec3( p * 0.75, T * 0.07 ) ), x = p.x * 0.8 + p.y + 0.55 * w;
	float shift = T * 0.07 + dot( tilt, vec2( 0.9, 0.7 ) );
	vec3 c = circle4( x * 0.42 + shift );
	float fold = 0.5 + 0.5 * sin( x * 21.0 + 3.0 * w + shift * 9.0 );
	float fine = 0.5 + 0.5 * sin( x * 74.0 - T * 0.3 );
	float lit = 0.18 + 0.66 * pow( fold, 1.6 ) + 0.16 * fine * fold;
	c = blend( c, vec3( 1.0 ), 0.55 * pow( fold, 7.0 ) );
	// Glitter: each grain flashes when the light passes it.
	float cell = 7.0;
	vec2 id = floor( P / cell );
	float who = rnd( id + 2.0 ), d = length( P - ( id + 0.5 ) * cell );
	float flash = step( 1.0 - 0.32 * A, who ) * pow( 0.5 + 0.5 * sin( who * 700.0 + ( x + shift * 5.0 ) * 6.0 + T * 0.8 ), 10.0 );
	lit += flash * smoothstep( 1.7, 0.5, d );
	c = blend( c, vec3( 1.0 ), flash );
	return over( c * 0.3, lit, c );
}`,
	},
	halftone: {
		detail: 1,
		moment: 5,
		amount: true,
		ground: true,
		code: `
float tone( vec2 P, float n ) {
	vec2 p = P / 480.0 + K + n * 0.13;
	float t = T * 0.11;
	p += 0.35 * vec2( noise( vec3( p * 1.1, t ) ), noise( vec3( p * 1.1 + 6.0, t ) ) );
	return clamp( -0.2 + 0.7 * A + 1.25 * noise( vec3( p * 0.95, t + n * 2.3 ) ) + 0.35 * near( P, 150.0 ), 0.0, 0.9 );
}
// One printing plate: dots on a turned grid, as large as the tone at their middle.
float plate( vec2 P, float angle, float n ) {
	float cell = 11.0 * S;
	mat2 to = mat2( cos( angle ), sin( angle ), -sin( angle ), cos( angle ) );
	vec2 q = to * P / cell, id = floor( q ) + 0.5;
	float r = 0.74 * sqrt( tone( ( id * cell ) * to, n ) ), soft = 0.75 / ( cell * U );
	return smoothstep( r + soft, r - soft, length( q - id ) ) * step( 0.1, r );
}
vec4 look( vec2 P ) {
	float a = plate( P, 0.26, 0.0 ), b = plate( P, 1.31, 1.0 ), c = plate( P, 0.79, 2.0 ) * 0.8;
	// Inks lie over one another as on paper: they darken.
	vec3 ink = mix( vec3( 1.0 ), C2, a ) * mix( vec3( 1.0 ), C3, b ) * mix( vec3( 1.0 ), C4, c );
	float all = max( a, max( b, c ) );
	return vec4( mix( ink, ink * C1, G ), mix( all, 1.0, G ) );
}`,
	},
	caustics: {
		detail: 0.8,
		moment: 6,
		amount: true,
		ground: true,
		code: `
// The light between the cells of a moving net: bright where two are equally near.
float net( vec2 p, float t ) {
	vec2 id = floor( p ), f = p - id;
	float a = 9.0, b = 9.0;
	for ( int y = -1; y <= 1; y++ ) {
		for ( int x = -1; x <= 1; x++ ) {
			vec2 c = vec2( float( x ), float( y ) ), own = rnd2( id + c );
			vec2 d = c + 0.5 + 0.42 * sin( t + 6.28 * own ) - f;
			float k = dot( d, d );
			if ( k < a ) { b = a; a = k; } else if ( k < b ) { b = k; }
		}
	}
	return exp( -( sqrt( b ) - sqrt( a ) ) * 8.5 );
}
vec4 look( vec2 P ) {
	float unit = 135.0 * S;
	vec2 p = P / unit + K, away = P - M;
	p += 0.34 * vec2( noise( vec3( p * 0.7, T * 0.16 ) ), noise( vec3( p * 0.7 + 8.0, T * 0.16 ) ) );
	p += away / unit * near( P, 170.0 ) * 0.3 * sin( length( away ) * 0.06 - T * 3.0 );
	float a = net( p, T * 0.62 ), b = net( p * 0.63 + 17.0, T * 0.5 );
	float o = pow( a, 2.2 ) * 0.62 + pow( b, 2.6 ) * 0.42 + a * b * 1.1;
	float deep = 0.5 + 0.45 * noise( vec3( p * 0.22, T * 0.05 ) ) + 0.25 * ( P.y / R.y - 0.5 );
	return over( blend( C1, C2, deep ), o * ( 0.35 + 0.95 * A ), blend( C3, C4, o ) );
}`,
	},
	aurora: {
		detail: 0.7,
		moment: 9,
		amount: true,
		ground: true,
		code: `${ STARS }
vec4 look( vec2 P ) {
	float unit = 760.0 * S, t = T * 0.1, all = 0.0;
	vec3 col = vec3( 0.0 );
	for ( int i = 0; i < 3; i++ ) {
		float n = float( i ), x = P.x / unit + K + n * 6.1;
		// A curtain folds back on itself, so its foot is a wandering line and its rays lean with it.
		float bend = noise( vec3( x * 1.2, t, n ) ) + 0.4 * noise( vec3( x * 2.9, t * 1.5, n + 4.0 ) );
		float foot = R.y * ( 0.34 + 0.17 * n + 0.2 * bend ) - 30.0 * near( vec2( P.x, M.y ), 200.0 );
		float y = ( P.y - foot ) / ( R.y * ( 0.42 + 0.1 * n ) );
		float ray = x + 0.03 * y + 0.05 * bend;
		float streak = 0.85 + 0.6 * noise( vec3( ray * 8.0, y * 0.25, t * 2.0 ) ) + 0.4 * noise( vec3( ray * 25.0, y * 0.2, t * 3.2 ) );
		float o = ( y > 0.0 ? exp( -y * 2.3 ) : exp( y * 16.0 ) ) * max( 0.0, streak );
		o *= smoothstep( -0.55, 0.4, noise( vec3( x * 0.9 + 9.0, t * 0.8, n ) ) + 0.6 * A - 0.2 );
		col += ( y < 0.22 ? blend( C4, C3, max( y, 0.0 ) / 0.22 ) : blend( C3, C2, ( y - 0.22 ) / 0.7 ) ) * o;
		all += o;
	}
	col = all > 0.0 ? col / all : C3;
	float o = 1.0 - exp( -all * ( 1.2 + 1.3 * A ) );
	float s = stars( P, 34.0, 0.34, 0.9 ) * smoothstep( 0.05, 0.6, P.y / R.y ) * ( 1.0 - o );
	return over( blend( C1 * 0.55, C1, 1.0 - P.y / R.y ), o + s, blend( col, vec3( 1.0 ), s / ( s + o + 0.001 ) ) );
}`,
	},
	folds: {
		detail: 0.6,
		moment: 4,
		amount: true,
		ground: true,
		code: `
vec4 look( vec2 P ) {
	float count = floor( 2.0 + A * 4.0 + 0.5 ), unit = 560.0 * S, all = 0.0;
	vec3 col = vec3( 0.0 );
	for ( int i = 0; i < 6; i++ ) {
		float n = float( i );
		if ( n >= count ) { break; }
		float x = P.x / unit + K + n * 0.83, high = min( R.y, 620.0 );
		float y = R.y * ( ( n + 0.6 ) / count ) + high * ( 0.13 * sin( x * 3.1 + T * ( 0.24 + 0.04 * n ) ) + 0.09 * noise( vec3( x * 1.5, T * 0.13, n * 4.0 ) ) );
		y += ( M.y - y ) * near( vec2( P.x, y ), 200.0 ) * 0.35;
		// Cloth in side light: a crisp edge above, a long soft fall below.
		float d = ( y - P.y ) / ( high * 0.36 );
		float o = d < 0.0 ? smoothstep( -0.09, 0.0, d ) : exp( -d * 3.4 );
		o *= 0.72 + 0.28 * sin( x * 2.0 - T * 0.3 + n );
		col += inks( n / max( 1.0, count - 1.0 ) * 0.65 + 0.35 * exp( -abs( d ) * 9.0 ) ) * o;
		all += o;
	}
	return over( C1, 1.0 - exp( -all * 1.9 ), col / max( all, 0.0001 ) );
}`,
	},
	metal: {
		detail: 0.8,
		moment: 5,
		amount: true,
		code: `
float skin( vec2 p, float t ) {
	vec2 q = p + 0.55 * vec2( noise( vec3( p * 0.8, t ) ), noise( vec3( p * 0.8 + 6.0, t ) ) );
	return noise( vec3( q * vec2( 0.85, 1.25 ), t * 1.2 ) ) + 0.3 * noise( vec3( q * 2.3 + 4.0, t * 1.6 ) );
}
vec4 look( vec2 P ) {
	float unit = 300.0 * S, t = T * 0.11, e = 0.015;
	vec2 p = P / unit + K, away = ( P - M ) / unit;
	p += away * near( P, 170.0 ) * 0.55 * sin( length( away ) * 7.0 - T * 2.4 );
	float h = skin( p, t );
	vec2 g = vec2( skin( p + vec2( e, 0.0 ), t ) - h, skin( p + vec2( 0.0, e ), t ) - h ) / e;
	vec3 n = normalize( vec3( -g * ( 0.5 + 1.1 * A ), 1.0 ) );
	// What a studio with a dark floor, a bright wall and a strip of light looks like in it.
	float up = n.y * 1.25 + n.x * 0.55 + 0.3 * h;
	float k = 0.14 + 0.5 * smoothstep( -0.05, 0.12, up ) - 0.38 * smoothstep( 0.34, 0.46, up ) + 0.62 * smoothstep( 0.6, 0.72, up ) - 0.42 * smoothstep( 0.78, 1.05, up );
	k += 0.3 * smoothstep( -0.42, -0.55, up ) * smoothstep( -0.95, -0.6, up ) + 0.1 * h;
	vec3 c = ramp( k );
	c += pow( max( 0.0, dot( n, normalize( vec3( -0.4, 0.65, 0.7 ) ) ) ), 60.0 ) * 0.6;
	return vec4( c, 1.0 );
}`,
	},
	heatmap: {
		detail: 1,
		moment: 5,
		amount: true,
		code: `
vec4 look( vec2 P ) {
	vec2 p = P / ( 400.0 * S ) + K;
	float t = T * 0.09, h = 0.16 + 0.34 * noise( vec3( p * 0.9, t ) ) + 0.1 * noise( vec3( p * 2.4 + 5.0, t * 1.6 ) );
	for ( int i = 0; i < 4; i++ ) {
		vec2 own = rnd2( vec2( float( i ) + 1.0, K ) );
		vec2 at = R * ( 0.5 + 0.44 * sin( T * ( 0.09 + 0.08 * own ) + 6.28 * own.yx ) );
		vec2 d = ( P - at ) / ( clamp( min( R.x, R.y ) * 0.34, 70.0, 260.0 ) * S );
		h += 0.52 * exp( -dot( d, d ) );
	}
	h += 0.4 * near( P, 120.0 );
	h = h < 0.6 ? h : 0.6 + 0.4 * ( 1.0 - exp( ( 0.6 - h ) * 2.0 ) );
	float steps = 5.0 + floor( A * 14.0 ), v = h * steps, i = floor( v ), f = v - i;
	vec3 c = ramp( mix( h, ( i + 0.5 ) / steps, 0.7 ) );
	float line = smoothstep( 0.0, 0.1, f ) * smoothstep( 0.0, 0.1, 1.0 - f );
	return vec4( c * ( 0.86 + 0.14 * line ), 1.0 );
}`,
	},
	glass: {
		detail: 1,
		moment: 5,
		amount: true,
		code: `${ POOLS }
float pane( vec2 d, vec2 b, float r ) {
	vec2 q = abs( d ) - b + r;
	return length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - r;
}
vec4 look( vec2 P ) {
	float base = clamp( min( R.x, R.y ) * 0.24, 46.0, 150.0 ) * S, t = T * 0.13;
	vec2 at = P;
	float shade = 0.0, rim = 0.0, veil = 0.0;
	for ( int i = 0; i < 5; i++ ) {
		float n = float( i );
		vec2 own = rnd2( vec2( n + 2.0, K ) ), b = base * vec2( 0.75 + 0.9 * own.x, 0.7 + 0.45 * own.y );
		vec2 mid = R * vec2( 0.1 + 0.2 * n, 0.5 ) + R * vec2( 0.09, 0.36 ) * sin( t * ( 0.7 + 0.6 * own ) + 6.28 * own.yx + n );
		mid += ( M - mid ) * near( mid, 320.0 ) * 0.16;
		vec2 d = P - mid;
		float r = min( b.x, b.y ) * 0.55, s = pane( d, b, r );
		shade = max( shade, 0.2 * exp( -max( s, 0.0 ) / 16.0 ) * step( 0.0, s ) );
		if ( s > 0.7 ) { continue; }
		vec2 g = vec2( pane( d + vec2( 1.0, 0.0 ), b, r ) - s, pane( d + vec2( 0.0, 1.0 ), b, r ) - s );
		// Flat in the middle, bent towards the rim like a thick drop.
		float edge = pow( clamp( 1.0 + s / ( r * 0.85 ), 0.0, 1.0 ), 2.2 );
		at = mid + d * ( 0.86 - 0.12 * A ) - g * edge * r * ( 0.7 + 3.2 * A );
		shade = 0.0;
		veil = 1.0;
		rim = smoothstep( 1.5, 0.3, abs( s + 1.2 ) ) * ( 0.12 + 0.6 * pow( abs( dot( g, vec2( -0.6, 0.8 ) ) ), 2.0 ) );
		rim += 0.22 * edge * max( 0.0, dot( g, vec2( -0.6, 0.8 ) ) );
	}
	// Something with lines in it lies underneath, or nothing would show the bending.
	vec3 c = pools( at, T * 0.08 );
	float w = sin( ( at.x * 0.7 + at.y ) / 34.0 + 3.0 * noise( vec3( at / 330.0 + K, t ) ) );
	c = blend( c, C3, smoothstep( 0.2, 1.0, w ) * 0.3 );
	c = blend( c, vec3( 1.0 ), 0.07 * veil );
	return vec4( c * ( 1.0 - shade ) + rim * 0.85, 1.0 );
}`,
	},
	mesh: {
		detail: 0.4,
		moment: 7,
		code: `
vec4 look( vec2 P ) {
	float all = 0.0, wide = length( R ) * 0.23 * S;
	vec3 col = vec3( 0.0 );
	vec2 p = P + 70.0 * vec2( noise( vec3( P / 420.0 + K, T * 0.1 ) ), noise( vec3( P / 420.0 + K + 6.0, T * 0.1 ) ) );
	for ( int i = 0; i < 7; i++ ) {
		float n = float( i );
		vec2 own = rnd2( vec2( n + 3.0, K ) );
		vec2 at = R * ( 0.5 + 0.6 * sin( T * ( 0.1 + 0.12 * own ) + 6.28 * own.yx + n * 2.4 ) );
		vec2 d = ( p - at ) / ( wide * ( 0.75 + 0.6 * own.x ) );
		float w = exp( -dot( d, d ) * 1.9 ) * ( 1.0 + own.y ) + 0.00002;
		float m = mod( n, 4.0 );
		vec3 c = m < 0.5 ? C1 : m < 1.5 ? C2 : m < 2.5 ? C3 : C4;
		col += c * c * w;
		all += w;
	}
	float w = near( P, 240.0 ) * 1.2;
	return vec4( sqrt( ( col + C4 * C4 * w ) / ( all + w ) ), 1.0 );
}`,
	},
	stars: {
		detail: 1,
		moment: 4,
		amount: true,
		angle: true,
		ground: true,
		code: `${ STARS }
vec4 look( vec2 P ) {
	float o = 0.0;
	vec3 col = vec3( 0.0 );
	for ( int i = 0; i < 4; i++ ) {
		float n = float( i ), k = n / 3.0;
		vec2 p = P - D * T * mix( 2.0, 17.0, k * k ) - ( M - R * 0.5 ) * Q * 0.05 * ( n + 1.0 ) + ( K + n ) * 137.0;
		float s = stars( p, mix( 21.0, 92.0, k ) * mix( 1.0, S, 0.5 ), ( 0.12 + 0.75 * A ) * mix( 1.0, 0.7, k ), mix( 0.6, 2.3, k ) * S );
		vec2 id = floor( p / ( mix( 21.0, 92.0, k ) * mix( 1.0, S, 0.5 ) ) );
		col += blend( C3, C4, rnd( id + 9.0 ) ) * s;
		o += s;
	}
	// A faint cloud of stars too far to see one by one.
	vec2 q = P / 620.0 + K - D * T * 0.004;
	float mist = smoothstep( 0.0, 0.8, noise( vec3( q, 1.0 ) ) + 0.45 * noise( vec3( q * 2.6, T * 0.02 ) ) ) * 0.42;
	col += C2 * mist;
	o += mist;
	return over( C1, o, col / max( o, 0.0001 ) );
}`,
	},
	bokeh: {
		detail: 0.8,
		moment: 5,
		amount: true,
		angle: true,
		ground: true,
		code: `${ STARS }
vec4 look( vec2 P ) {
	float o = 0.0;
	vec3 col = vec3( 0.0 );
	for ( int l = 0; l < 2; l++ ) {
		float z = float( l ), cell = mix( 120.0, 230.0, z ) * mix( 1.0, S, 0.7 );
		vec2 drift = K + z * 17.0 - D * T * mix( 5.0, 12.0, z ) / cell, p = P / cell + drift, id = floor( p );
		for ( int y = -1; y <= 1; y++ ) {
			for ( int x = -1; x <= 1; x++ ) {
				vec2 c = id + vec2( float( x ), float( y ) );
				if ( rnd( c + z * 7.0 ) > 0.2 + 0.75 * A ) { continue; }
				vec2 own = rnd2( c + 5.0 ), at = c + 0.5 + 0.24 * sin( T * ( 0.15 + 0.2 * own ) + 6.28 * own.yx );
				float r = mix( 0.13, 0.25, z ) * ( 0.5 + own.x ), d = length( p - at ), soft = mix( 0.012, 0.09, own.y );
				// Out of focus: an even disc, a little brighter at its rim.
				float disc = smoothstep( r + soft, r - soft, d ) * ( 0.62 + 0.38 * smoothstep( r * 0.5, r, d ) );
				disc *= ( 0.26 + 0.36 * own.y ) * ( 0.7 + 0.3 * sin( T * 0.5 + own.x * 60.0 ) ) * ( 1.0 + 1.2 * near( ( at - drift ) * cell, 190.0 ) );
				col += inks( rnd( c + 13.0 ) ) * disc;
				o += disc;
			}
		}
	}
	float dust = stars( P - D * T * 9.0 + K * 50.0, 38.0, 0.2 + 0.6 * A, 1.5 * mix( 1.0, S, 0.5 ) );
	col += C4 * dust;
	o += dust;
	return over( C1, o, col / max( o, 0.0001 ) );
}`,
	},
	orbs: {
		detail: 0.35,
		moment: 6,
		amount: true,
		ground: true,
		code: `
vec4 look( vec2 P ) {
	float count = floor( 2.0 + A * 5.0 + 0.5 ), wide = clamp( length( R ) * 0.2, 90.0, 420.0 ) * S;
	vec3 dark = vec3( 1.0 );
	for ( int i = 0; i < 8; i++ ) {
		float n = float( i ), r = wide * 0.8, power = 0.75 * Q;
		vec2 at = M;
		if ( n < count ) {
			vec2 own = rnd2( vec2( n + 1.0, K ) );
			at = R * ( 0.5 + 0.42 * sin( T * ( 0.13 + 0.14 * own ) + 6.28 * own.yx + n * 1.9 ) );
			r = wide * ( 0.75 + 0.6 * own.x );
			power = 0.92;
		} else if ( n < 6.5 ) { continue; }
		vec2 d = ( P - at ) / r;
		float m = mod( n, 3.0 );
		// Light on light: where two meet a new color comes out.
		dark *= 1.0 - ( m < 0.5 ? C2 : m < 1.5 ? C3 : C4 ) * power * exp( -dot( d, d ) * 1.5 );
	}
	vec3 lit = 1.0 - dark;
	float o = max( lit.r, max( lit.g, lit.b ) );
	return vec4( mix( lit / max( o, 0.0001 ), 1.0 - ( 1.0 - C1 ) * dark, G ), mix( o, 1.0, G ) );
}`,
	},
	ascii: {
		detail: 1,
		moment: 4,
		amount: true,
		ground: true,
		code: `
float bar( vec2 p, vec2 b ) {
	vec2 d = abs( p ) - b;
	return max( d.x, d.y );
}
// Eight signs from light to heavy: . : - = + * # @
float sign8( vec2 p, float n ) {
	vec2 a = abs( p );
	if ( n < 1.0 ) { return bar( p + vec2( 0.0, 0.55 ), vec2( 0.13 ) ); }
	if ( n < 2.0 ) { return bar( vec2( p.x, a.y - 0.38 ), vec2( 0.13 ) ); }
	if ( n < 3.0 ) { return bar( p, vec2( 0.42, 0.09 ) ); }
	if ( n < 4.0 ) { return bar( vec2( p.x, a.y - 0.24 ), vec2( 0.48, 0.09 ) ); }
	float plus = min( bar( p, vec2( 0.52, 0.09 ) ), bar( p, vec2( 0.09, 0.52 ) ) );
	if ( n < 5.0 ) { return plus; }
	vec2 q = vec2( p.x + p.y, p.y - p.x ) * 0.707;
	if ( n < 6.0 ) { return min( plus, min( bar( q, vec2( 0.55, 0.08 ) ), bar( q, vec2( 0.08, 0.55 ) ) ) ); }
	if ( n < 7.0 ) { return min( bar( vec2( a.x - 0.25, p.y ), vec2( 0.09, 0.66 ) ), bar( vec2( p.x, a.y - 0.24 ), vec2( 0.58, 0.09 ) ) ); }
	return min( abs( length( p * vec2( 1.0, 0.82 ) ) - 0.52 ) - 0.09, length( p ) - 0.22 );
}
vec4 look( vec2 P ) {
	vec2 cell = vec2( 11.0, 15.0 ) * S, id = floor( P / cell ), at = ( id + 0.5 ) * cell, p = at / ( 330.0 * mix( 1.0, S, 0.5 ) ) + K;
	float t = T * 0.3;
	float v = sin( p.x * 2.6 + t ) + sin( ( p.x * 0.6 + p.y ) * 3.1 - t * 1.2 ) + sin( length( p - K - 0.9 ) * 4.2 - t * 1.6 );
	v = 0.5 + 0.24 * v + 0.35 * noise( vec3( p * 1.3, t * 0.4 ) ) + ( A - 0.5 ) * 0.7 + 0.55 * near( at, 120.0 );
	v = clamp( v, 0.0, 0.999 );
	if ( v < 0.1 ) { return over( C1, 0.0, C2 ); }
	vec2 q = ( P - at ) / cell.x * 1.7;
	float soft = 1.0 / ( cell.x * U ) + 0.02;
	float o = smoothstep( soft, -soft, sign8( q, floor( ( v - 0.1 ) / 0.9 * 8.0 ) ) );
	// A little light of the screen around the signs.
	return over( blend( C1, C2, 0.3 * v * v ), o * ( 0.35 + 0.65 * v ) + 0.1 * v * v * ( 1.0 - G ), inks( v ) );
}`,
	},
	pixels: {
		detail: 1,
		moment: 5,
		amount: true,
		code: `
vec4 look( vec2 P ) {
	float cell = 46.0 * S;
	vec2 id = floor( P / cell ), at = ( id + 0.5 ) * cell, p = at / 620.0 + K;
	float t = T * 0.16, steps = floor( 4.0 + A * 9.0 + 0.5 );
	float k = 0.5 + 0.8 * noise( vec3( p, t ) ) + 0.28 * sin( ( p.x + p.y * 0.7 ) * 2.4 - T * 0.2 ) + 0.4 * near( at, 170.0 );
	// Not all of them change at the same moment.
	k += ( rnd( id ) - 0.5 ) * 0.55 / steps;
	return vec4( ramp( floor( clamp( k, 0.0, 0.999 ) * steps ) / ( steps - 1.0 ) ), 1.0 );
}`,
	},
	topo: {
		detail: 1,
		moment: 5,
		amount: true,
		ground: true,
		code: `
float land( vec2 P ) {
	vec2 p = P / ( 470.0 * S ) + K;
	float t = T * 0.035;
	p += 0.3 * vec2( noise( vec3( p * 1.3, t ) ), noise( vec3( p * 1.3 + 4.0, t ) ) );
	return 0.6 * noise( vec3( p, t ) ) + 0.16 * noise( vec3( p * 2.7 + 8.0, t * 1.3 ) ) + 0.5 * near( P, 140.0 );
}
vec4 look( vec2 P ) {
	float steps = 8.0 + A * 22.0, h = land( P );
	vec2 g = vec2( land( P + vec2( 1.0, 0.0 ) ) - h, land( P + vec2( 0.0, 1.0 ) ) - h );
	float v = h * steps, i = floor( v + 0.5 ), d = abs( v - i ) / max( length( g ) * steps, 0.0006 );
	float main = step( abs( mod( i, 5.0 ) ), 0.5 ), w = mix( 0.45, 1.0, main );
	float o = smoothstep( w + 0.8, w - 0.3, d ) * mix( 0.6, 0.95, main );
	// Paper, tinted by height in flat steps, with the shade of a low sun.
	vec3 paper = blend( C1, C2, 0.45 + ( floor( v / 2.5 ) * 2.5 ) / steps * 0.9 );
	paper *= 1.0 + clamp( dot( g, vec2( 0.7, -0.7 ) ) * 45.0, -0.12, 0.08 );
	return over( paper, o, main > 0.5 ? C4 : C3 );
}`,
	},
};

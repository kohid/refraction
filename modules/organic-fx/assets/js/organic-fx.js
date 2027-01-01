/**
 * Organic FX layers (modules/organic-fx): Deco Blob, Grain, Floating Shapes and Floating Text, built from an element's
 * settings. On the site the settings come from data-settings; in the editor's preview from the element's model, and
 * the element is drawn again (render_type template) when one of them changes. Shape Mask needs no script (CSS only).
 */
import { SHAPES } from './shapes-data';
import { PAGE_BACK, pageBack } from '../../../live-background/assets/js/page-back';

( function() {
	const NS = 'http://www.w3.org/2000/svg';
	const editing = /[?&]refraction-preview=/.test( window.location.search );
	const reduced = window.matchMedia ? window.matchMedia( '(prefers-reduced-motion: reduce)' ) : { matches: false };

	/** The small shapes of Floating Shapes, in a 24 x 24 box. `line`: drawn with a stroke even when solid. */
	const SMALL = {
		circle: { d: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z' },
		ring: { d: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z', line: true },
		triangle: { d: 'M12 3L21.5 20H2.5Z' },
		square: { d: 'M4 4H20V20H4Z' },
		plus: { d: 'M9.5 3H14.5V9.5H21V14.5H14.5V21H9.5V14.5H3V9.5H9.5Z' },
		cross: { d: 'M5.6 3.5L12 9.9L18.4 3.5L20.5 5.6L14.1 12L20.5 18.4L18.4 20.5L12 14.1L5.6 20.5L3.5 18.4L9.9 12L3.5 5.6Z' },
		squiggle: { d: 'M2 12C4.5 7 7 7 9.5 12S14.5 17 17 12S21.5 7 23 10', line: true },
		star: { d: 'M12 2.5L14.8 8.6L21.5 9.3L16.5 13.8L17.9 20.5L12 17.1L6.1 20.5L7.5 13.8L2.5 9.3L9.2 8.6Z' },
		hexagon: { d: 'M12 2.5L20.5 7.25V16.75L12 21.5L3.5 16.75V7.25Z' },
		half: { d: 'M3 15a9 9 0 0 1 18 0Z' },
		blob: { d: 'M19.2 6.4C21.6 9.3 21.2 14.2 18.6 17.4S11.3 22.1 7.9 20.3S2.1 14.1 3.2 10.2S8.1 3 12 2.8S16.8 3.5 19.2 6.4Z' },
		heart: { d: 'M12 20.5C5 15.6 2.5 12.4 2.5 8.6C2.5 5.6 4.8 3.5 7.5 3.5C9.4 3.5 11 4.6 12 6.2C13 4.6 14.6 3.5 16.5 3.5C19.2 3.5 21.5 5.6 21.5 8.6C21.5 12.4 19 15.6 12 20.5Z' },
	};

	const mine = () => window.refractionMyShapes || {};

	/**
	 * A big shape: [ path data, viewBox, fill rule ], from the built-in shapes or My Shapes.
	 * @param {string} id Shape id.
	 */
	function bigShape( id ) {
		if ( SHAPES[ id ] ) {
			return [ SHAPES[ id ], '0 0 100 100', 'nonzero' ];
		}

		const m = mine()[ id ];

		return m ? [ m.d, m.vb, m.rule || 'nonzero' ] : null;
	}

	// ----------------------------------------------------------------- settings

	const frontend = () => window.refractionFrontend;

	// The Image widget, and the picture of a widget that has the Image as a part (its settings are in data-settings).
	const PICTURES = '.refraction-widget-image, .rf-part--image';
	const isPicture = ( el ) => el.matches( PICTURES );

	function model( el ) {
		const fe = frontend();
		const cid = el.getAttribute( 'data-model-cid' );

		return fe && cid && fe.config && fe.config.elements && fe.config.elements.data ? fe.config.elements.data[ cid ] : null;
	}

	/**
	 * Colours linked to a global colour (0.104.0): the link is saved, not the value, so the value comes from the kit's
	 * CSS variable. links: { setting: id } (data-rf-globals on the page) or { setting: 'globals/colors?id=x' } (editor).
	 *
	 * @param {HTMLElement} el    The element.
	 * @param {Object}      s     Its settings, completed in place.
	 * @param {Object}      links The global links.
	 */
	function withGlobalColours( el, s, links ) {
		Object.keys( links || {} ).forEach( ( key ) => {
			const id = String( links[ key ] || '' ).replace( /^globals\/colors\?id=/, '' );
			const value = id && 0 === key.indexOf( 'rf_' ) ? getComputedStyle( el ).getPropertyValue( '--e-global-color-' + id ).trim() : '';

			if ( value ) {
				s[ key ] = value;
			}
		} );

		return s;
	}

	function settings( el ) {
		const m = model( el );

		if ( m && m.attributes ) {
			const s = {};

			Object.keys( m.attributes ).forEach( ( k ) => {
				if ( 0 === k.indexOf( 'rf_' ) ) {
					const v = m.attributes[ k ];
					s[ k ] = v && v.toJSON ? v.toJSON() : v;
				}
			} );

			const globals = m.attributes.__globals__;

			return withGlobalColours( el, s, globals && globals.toJSON ? globals.toJSON() : globals );
		}

		try {
			const s = JSON.parse( el.getAttribute( 'data-settings' ) || '{}' ) || {};

			return withGlobalColours( el, s, JSON.parse( el.getAttribute( 'data-rf-globals' ) || '{}' ) );
		} catch ( e ) {
			return {};
		}
	}

	const on = ( v ) => 'yes' === v;
	const size = ( v, d ) => {
		const n = parseFloat( v && 'object' === typeof v ? v.size : v );

		return Number.isFinite( n ) ? n : d;
	};
	const int = ( v, d ) => {
		const n = parseInt( v, 10 );

		return Number.isFinite( n ) ? n : d;
	};

	// ----------------------------------------------------------------- randomness (stable per element)

	/* eslint-disable no-bitwise -- a small seeded hash and random sequence */
	function hash( str ) {
		let h = 2166136261;

		for ( let i = 0; i < str.length; i++ ) {
			h ^= str.charCodeAt( i );
			h = Math.imul( h, 16777619 );
		}

		return h >>> 0;
	}

	function rng( seed ) {
		let a = seed || 1;

		return () => {
			a = ( a + 0x6d2b79f5 ) | 0;
			let t = Math.imul( a ^ ( a >>> 15 ), 1 | a );
			t = ( t + Math.imul( t ^ ( t >>> 7 ), 61 | t ) ) ^ t;

			return ( ( t ^ ( t >>> 14 ) ) >>> 0 ) / 4294967296;
		};
	}
	/* eslint-enable no-bitwise */

	const pick = ( r, list ) => list[ Math.floor( r() * list.length ) % list.length ];

	// ----------------------------------------------------------------- dom helpers

	function svgEl( tag, attrs ) {
		const n = document.createElementNS( NS, tag );

		Object.keys( attrs ).forEach( ( k ) => n.setAttribute( k, attrs[ k ] ) );

		return n;
	}

	function layer( cls, over ) {
		const d = document.createElement( 'div' );

		d.className = cls + ( over ? ' rf-ofx-over' : '' );
		d.setAttribute( 'aria-hidden', 'true' );
		d.setAttribute( 'data-rf-ofx', '' );

		return d;
	}

	// ----------------------------------------------------------------- grain textures

	/**
	 * A colour setting as [ r, g, b ] (0-1), or null. Accepts #rgb, #rrggbb, #rrggbbaa and rgb()/rgba().
	 *
	 * @param {string} c Colour.
	 */
	function rgb( c ) {
		const v = String( c || '' ).trim();
		let m = /^#([0-9a-f]{3})$/i.exec( v );

		if ( m ) {
			return m[ 1 ].split( '' ).map( ( h ) => parseInt( h + h, 16 ) / 255 );
		}

		m = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec( v );

		if ( m ) {
			return [ 0, 2, 4 ].map( ( i ) => parseInt( m[ 1 ].slice( i, i + 2 ), 16 ) / 255 );
		}

		m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec( v );

		return m ? [ m[ 1 ], m[ 2 ], m[ 3 ] ].map( ( n ) => Math.min( 255, Number( n ) ) / 255 ) : null;
	}

	const fx = ( n ) => Number( n.toFixed( 4 ) );

	/**
	 * The filter pieces of one texture. Every texture ends in a result painted in the ink colour whose alpha comes
	 * from noise: alpha = a x noise + b, so a steep a with a negative b keeps only the peaks (specks, streaks).
	 *
	 * @param {string} t    Texture.
	 * @param {number} k    Frequency multiplier from Grain Size.
	 * @param {number} seed Pattern.
	 * @param {Array}  ink  [ r, g, b ].
	 */
	function textureFilter( t, k, seed, ink ) {
		const noise = ( id, fxy, oct, type = 'fractalNoise' ) => `<feTurbulence type="${ type }" baseFrequency="${ fxy.map( ( f ) => fx( f * k ) ).join( ' ' ) }" numOctaves="${ oct }" seed="${ seed }" stitchTiles="stitch" result="${ id }"/>`;
		const paint = ( from, id, a, b ) => `<feColorMatrix in="${ from }" type="matrix" values="0 0 0 0 ${ fx( ink[ 0 ] ) } 0 0 0 0 ${ fx( ink[ 1 ] ) } 0 0 0 0 ${ fx( ink[ 2 ] ) } ${ a } 0 0 0 ${ b }" result="${ id }"/>`;
		const merge = ( ...ids ) => `<feMerge>${ ids.map( ( id ) => `<feMergeNode in="${ id }"/>` ).join( '' ) }</feMerge>`;

		switch ( t ) {
			case 'speckle':
				return noise( 'n', [ 0.65, 0.65 ], 2 ) + paint( 'n', 'o', 10, -6.1 );
			case 'dispersion':
				return noise( 'n', [ 0.9, 0.9 ], 2 ) + paint( 'n', 'o', 12, -7.4 );
			case 'chalk':
				return noise( 'p', [ 0.03, 0.03 ], 5 ) + paint( 'p', 'pa', 7, -3.3 ) + noise( 'q', [ 0.8, 0.8 ], 2 ) + paint( 'q', 'qa', 4, -1.6 ) + '<feComposite in="pa" in2="qa" operator="in"/>';
			case 'brush':
				return noise( 'n', [ 0.004, 0.18 ], 3 ) + paint( 'n', 'o', 8, -4.1 );
			case 'fibre':
				return noise( 'a', [ 0.6, 0.012 ], 2 ) + paint( 'a', 'aa', 9, -5.3 ) + noise( 'b', [ 0.012, 0.6 ], 2 ) + paint( 'b', 'ba', 9, -5.3 ) + merge( 'aa', 'ba' );
			case 'strokes':
				return noise( 'n', [ 0.012, 0.09 ], 2 ) + paint( 'n', 'o', 14, -7.6 );
			case 'splatter':
				return noise( 'a', [ 0.025, 0.025 ], 3 ) + paint( 'a', 'aa', 16, -10.4 ) + noise( 'b', [ 0.5, 0.5 ], 2 ) + paint( 'b', 'ba', 14, -10.2 ) + merge( 'aa', 'ba' );
			case 'scratches':
				return noise( 'a', [ 0.002, 0.9 ], 1 ) + paint( 'a', 'aa', 22, -14.6 ) + noise( 'b', [ 0.9, 0.002 ], 1 ) + paint( 'b', 'ba', 22, -14.6 ) + merge( 'aa', 'ba' );
			default: // Film grain in a colour.
				return noise( 'n', [ 0.9, 0.9 ], 3 ) + paint( 'n', 'o', 1.6, -0.4 );
		}
	}

	/**
	 * A seamless tile of a built-in texture, as a CSS url().
	 *
	 * @param {string} t Texture.
	 * @param {Object} o { seed, scale (1-100, 50 = the classic size), color }.
	 */
	function textureUrl( t, o ) {
		const k = Math.pow( 2, ( 50 - o.scale ) / 25 );
		const seed = o.seed % 1000;
		const ink = rgb( o.color );
		let svg;

		if ( 'film' === t && ! ink ) {
			// The 0.68 grain: grey noise, darkening through its blend mode.
			svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="${ fx( 0.9 * k ) }" numOctaves="3" seed="${ seed }" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`;
		} else if ( 'halftone' === t ) {
			const d = Math.max( 4, Math.round( 9 / k ) );
			const tile = d * 24;
			const c = ink || [ 0.12, 0.12, 0.12 ];
			const fill = `rgb(${ c.map( ( v ) => Math.round( v * 255 ) ).join( ',' ) })`;
			svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ tile }" height="${ tile }"><defs><pattern id="p" width="${ d }" height="${ d }" patternUnits="userSpaceOnUse"><circle cx="${ d / 2 }" cy="${ d / 2 }" r="${ fx( d * 0.34 ) }" fill="${ fill }"/></pattern><filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${ fx( 0.02 * k ) }" numOctaves="3" seed="${ seed }" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 4 0 0 0 -1.6"/></filter><mask id="m"><rect width="100%" height="100%" filter="url(#n)"/></mask></defs><rect width="100%" height="100%" fill="url(#p)" mask="url(#m)"/></svg>`;
		} else {
			svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><filter id="n" x="0" y="0" width="100%" height="100%">${ textureFilter( t, k, seed, ink || [ 0.12, 0.12, 0.12 ] ) }</filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`;
		}

		return `url("data:image/svg+xml,${ encodeURIComponent( svg ) }")`;
	}

	const FADES = {
		left: ( r ) => `linear-gradient(to right, #000 0%, transparent ${ r }%)`,
		right: ( r ) => `linear-gradient(to left, #000 0%, transparent ${ r }%)`,
		top: ( r ) => `linear-gradient(to bottom, #000 0%, transparent ${ r }%)`,
		bottom: ( r ) => `linear-gradient(to top, #000 0%, transparent ${ r }%)`,
		center: ( r ) => `radial-gradient(closest-side, #000 0%, transparent ${ r }%)`,
	};

	/**
	 * A grain layer: the texture, its colour and size, the fade, and inside a blob the blob's shape. The masks are
	 * stacked (intersected), so an uploaded texture can fade and stay inside a blob too.
	 *
	 * @param {Element} el     The element.
	 * @param {Object}  s      Settings.
	 * @param {boolean} inBlob A blob's grain.
	 */
	function grainLayer( el, s, inBlob ) {
		const g = layer( 'rf-ofx-grain', false );
		const pattern = int( s.rf_grain_pattern, 0 );
		const seed = inBlob || ! pattern ? hash( el.getAttribute( 'data-id' ) || 'rf' ) : pattern;
		const texture = s.rf_grain_texture || 'film';
		let scale = Math.max( 1, Math.min( 100, size( s.rf_grain_scale, 50 ) ) );

		// A 0.68 page saved with Medium or Coarse, never given a Grain Size.
		if ( 50 === scale && ( { medium: 64, coarse: 80 } )[ s.rf_grain_size ] ) {
			scale = ( { medium: 64, coarse: 80 } )[ s.rf_grain_size ];
		}

		if ( inBlob && ! s.rf_grain_texture && ! s.rf_grain_size ) {
			scale = 64; // The blob's grain was a little coarser in 0.68.
		}

		const masks = [];
		const uploaded = ( window.refractionGrainTextures || {} )[ texture ];

		if ( 0 === texture.indexOf( 'tex-' ) && uploaded ) {
			g.style.backgroundColor = s.rf_grain_color || '#1E1E1E';
			masks.push( [ `url("${ encodeURI( uploaded.url ) }")`, `${ Math.round( ( uploaded.w || 400 ) * scale / 50 ) }px auto`, 'repeat' ] );
		} else {
			g.style.backgroundImage = textureUrl( TEXTURES.includes( texture ) ? texture : 'film', { seed, scale, color: s.rf_grain_color } );
		}

		const fade = s.rf_grain_fade || ( 'dispersion' === texture ? 'left' : '' );

		if ( FADES[ fade ] ) {
			masks.push( [ FADES[ fade ]( Math.max( 5, Math.min( 100, size( s.rf_grain_reach, 70 ) ) ) ), '100% 100%', 'no-repeat' ] );
		}

		if ( inBlob ) {
			masks.push( [ 'var(--rf-shape)', '100% 100%', 'no-repeat' ] );
		}

		if ( masks.length ) {
			[ 'mask', '-webkit-mask' ].forEach( ( p ) => {
				g.style.setProperty( p + '-image', masks.map( ( m ) => m[ 0 ] ).join( ', ' ) );
				g.style.setProperty( p + '-size', masks.map( ( m ) => m[ 1 ] ).join( ', ' ) );
				g.style.setProperty( p + '-repeat', masks.map( ( m ) => m[ 2 ] ).join( ', ' ) );
				g.style.setProperty( p + '-position', masks.map( () => '0 0' ).join( ', ' ) );
			} );
			g.style.setProperty( 'mask-composite', masks.map( () => 'intersect' ).join( ', ' ) );
			g.style.setProperty( '-webkit-mask-composite', masks.map( () => 'source-in' ).join( ', ' ) );
		}

		return g;
	}

	const TEXTURES = [ 'film', 'speckle', 'chalk', 'brush', 'fibre', 'halftone', 'dispersion', 'strokes', 'splatter', 'scratches' ];

	// ----------------------------------------------------------------- deco blob

	function outline( id, offset ) {
		const shape = bigShape( id );

		if ( ! shape ) {
			return null;
		}

		const svg = svgEl( 'svg', { viewBox: shape[ 1 ], preserveAspectRatio: 'none', class: offset ? 'rf-ofx-blob__line rf-ofx-blob__line--offset' : 'rf-ofx-blob__line' } );
		svg.appendChild( svgEl( 'path', { d: shape[ 0 ], 'fill-rule': shape[ 2 ] } ) );

		return svg;
	}

	// The shape a picker pair chose: the Uploaded tab's, else the Built-in one (which may hold an older my- id).
	const chosen = ( s, source, builtin, uploaded ) => ( 'mine' === s[ source ] ? s[ uploaded ] : s[ builtin ] ) || '';

	function blob( el, host, s ) {
		const id = chosen( s, 'rf_blob_source', 'rf_blob_shape', 'rf_blob_mine' ) || 'blob-1';

		if ( ! bigShape( id ) ) {
			return;
		}

		const style = s.rf_blob_style || 'solid';
		const b = layer( 'rf-ofx-blob rf-shape--' + id, false );

		// Morph On Hover (0.136.0): the fill is drawn as a path, so it can turn into the other shape.
		const into = on( s.rf_blob_morph ) ? bigShape( chosen( s, 'rf_blob_morph_source', 'rf_blob_morph_shape', 'rf_blob_morph_mine' ) ) : null;
		let fillPath = null;

		if ( 'outline' !== style ) {
			if ( into ) {
				const shape = bigShape( id );
				const svg = svgEl( 'svg', { viewBox: shape[ 1 ], preserveAspectRatio: 'none', class: 'rf-ofx-blob__shape' } );
				fillPath = svgEl( 'path', { d: shape[ 0 ], 'fill-rule': shape[ 2 ] } );
				svg.appendChild( fillPath );
				b.appendChild( svg );
			} else {
				const fill = document.createElement( 'div' );
				fill.className = 'rf-ofx-blob__fill';
				b.appendChild( fill );
			}

			if ( on( s.rf_blob_grain ) ) {
				b.appendChild( grainLayer( el, s, true ) );
			}
		}

		let line = null;

		if ( 'outline' === style ) {
			line = outline( id, false );
		} else if ( 'both' === style ) {
			line = outline( s.rf_blob_line_shape || 'blob-2', true );
		}

		if ( line ) {
			b.appendChild( line );
		}

		if ( into && ( fillPath || line ) ) {
			const shape = bigShape( id );

			attachMorph( {
				paths: [ fillPath, 'outline' === style && line ? line.querySelector( 'path' ) : null ].filter( Boolean ),
				from: shape,
				into,
				host: el,
				ms: int( s.rf_blob_morph_ms, 700 ),
				// The grain inside the blob is cut by --rf-shape: it follows.
				onShape: ( d, vb, rule ) => b.style.setProperty( '--rf-shape', maskOf( d, vb, rule ) ),
			} );
		}

		// Flat edge (containers): held in a layer the container's size that cuts it straight at that side.
		if ( s.rf_blob_edge && host === el && ! isPicture( el ) ) {
			const clip = layer( 'rf-ofx-bclip', false );
			clip.appendChild( b );
			host.insertBefore( clip, host.firstChild );
			return;
		}

		host.insertBefore( b, host.firstChild );
	}

	// ----------------------------------------------------------------- shape mask: placement, flips, motion, fill

	const css = ( el, name, fallback ) => {
		const v = parseFloat( window.getComputedStyle( el ).getPropertyValue( name ) );

		return Number.isFinite( v ) ? v : fallback;
	};

	/**
	 * The mask image of a shape, flipped as asked (an SVG in a data URI; path data from the built-in list or My
	 * Shapes, both only numbers and path letters).
	 *
	 * @param {Array}   shape [ path data, viewBox, fill rule ].
	 * @param {boolean} fh    Flip horizontally.
	 * @param {boolean} fv    Flip vertically.
	 */
	function maskImage( shape, fh, fv ) {
		const [ vx, vy, vw, vh ] = shape[ 1 ].split( ' ' ).map( Number );
		const turn = fh || fv ? ` transform="translate(${ fh ? ( 2 * vx ) + vw : 0 } ${ fv ? ( 2 * vy ) + vh : 0 }) scale(${ fh ? -1 : 1 } ${ fv ? -1 : 1 })"` : '';
		const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${ shape[ 1 ] }" preserveAspectRatio="none"><path fill-rule="${ shape[ 2 ] }" d="${ shape[ 0 ] }"${ turn }/></svg>`;

		return `url("data:image/svg+xml,${ encodeURIComponent( svg ) }")`;
	}

	/**
	 * Flat Edge value -> how each axis is placed: 'start' / 'end' (flat on that side), 'center' (centred), or ''
	 * (Placement decides). 'left' is Center Left, 'top' Top Center, 'top-left' Top Left, 'center' Center Center.
	 *
	 * @param {string} edge The Flat Edge setting.
	 * @return {string[]} [ horizontal, vertical ].
	 */
	function edgeAxes( edge ) {
		if ( ! edge ) {
			return [ '', '' ];
		}

		const parts = edge.split( '-' );
		const h = parts.find( ( p ) => 'left' === p || 'right' === p );
		const v = parts.find( ( p ) => 'top' === p || 'bottom' === p );

		return [
			( { left: 'start', right: 'end' } )[ h ] || 'center',
			( { top: 'start', bottom: 'end' } )[ v ] || 'center',
		];
	}

	/**
	 * Where the shape sits inside a box of W x H px: Placement (custom properties on the element), Fit, Flat edge, and
	 * the motion pose { k: scale, dx, dy: shift as fractions of the box }.
	 *
	 * @param {Element} el   The element holding the Placement properties.
	 * @param {number}  W    Box width.
	 * @param {number}  H    Box height.
	 * @param {Object}  o    { keep, aspect, edge }.
	 * @param {Object}  pose Motion pose.
	 */
	function maskBox( el, W, H, o, pose ) {
		let w = W * css( el, '--rf-mask-w', 100 ) / 100;
		let h = H * css( el, '--rf-mask-h', 100 ) / 100;

		if ( o.keep && o.aspect ) {
			if ( w / h > o.aspect ) {
				w = h * o.aspect;
			} else {
				h = w / o.aspect;
			}
		}

		const [ ex, ey ] = edgeAxes( o.edge );
		const ox = W * css( el, '--rf-mask-ox', 0 ) / 100;
		const oy = H * css( el, '--rf-mask-oy', 0 ) / 100;

		// Flat Edge: on a named side 30% of the shape runs past it, so the element's edge cuts it straight (offsets
		// ignored); on a "Center" axis the shape is centred (offsets still nudge it); otherwise Position decides.
		const place = ( e, room, len, align, off, max ) => {
			if ( 'start' === e ) {
				return -0.3 * len;
			}
			if ( 'end' === e ) {
				return max - ( 0.7 * len );
			}
			return ( room * ( 'center' === e ? 0.5 : align ) ) + off;
		};
		const x = place( ex, W - w, w, css( el, '--rf-mask-ax', 0.5 ), ox, W );
		const y = place( ey, H - h, h, css( el, '--rf-mask-ay', 0.5 ), oy, H );

		const cx = x + ( w / 2 ) + ( pose.dx * W );
		const cy = y + ( h / 2 ) + ( pose.dy * H );
		w *= pose.k;
		h *= pose.k;

		return { w, h, x: cx - ( w / 2 ), y: cy - ( h / 2 ) };
	}

	const BG = [ 'background-color', 'background-image', 'background-size', 'background-position', 'background-repeat', 'background-attachment', 'background-origin', 'background-clip', 'background-blend-mode' ];

	/**
	 * Shape Mask driven by the script: size and position from Placement, flips, flat edge, motion, and for "Clip
	 * background only" a fill layer that takes the container's background. Without the script the mask still shows
	 * from its CSS class, stretched to the element.
	 *
	 * @param {Element} el    The container or Image widget.
	 * @param {Object}  s     Settings.
	 * @param {Object}  state The element's layer state.
	 */
	function shapeMask( el, s, state ) {
		const id = chosen( s, 'rf_mask_source', 'rf_mask', 'rf_mask_mine' );
		const shape = bigShape( id );

		if ( ! shape ) {
			return;
		}

		const isImage = isPicture( el );
		const bgOnly = ! isImage && 'bg' === s.rf_mask_mode;
		const vb = shape[ 1 ].split( ' ' ).map( Number );
		const o = { keep: 'keep' === s.rf_mask_fit, aspect: vb[ 2 ] / vb[ 3 ], edge: s.rf_mask_edge || '' };
		const url = maskImage( shape, on( s.rf_mask_flip_h ), on( s.rf_mask_flip_v ) );
		const m = { pose: { k: 1, dx: 0, dy: 0 }, target: null, fill: null, styleAttr: null, raf: 0, frame: null };

		state.mask = m;

		function target() {
			return isImage ? el.querySelector( 'img' ) : ( m.fill || el );
		}

		// Copied with the container's transition off: a background-color transition would otherwise hand over a
		// colour caught mid-way from 'none' (half transparent on load, fully transparent after an editor change).
		function takeBackground() {
			const transition = el.style.getPropertyValue( 'transition' );
			const priority = el.style.getPropertyPriority( 'transition' );

			el.style.setProperty( 'transition', 'none', 'important' );

			const cs = window.getComputedStyle( el );

			BG.forEach( ( p ) => m.fill.style.setProperty( p, cs.getPropertyValue( p ) ) );
			m.fill.style.borderRadius = cs.borderRadius;

			// With the shape's own Background Color (rf_mask_bg_color marks the fill), the container keeps its colour
			// around the shape and only the picture moves; without it the whole background moves into the shape.
			if ( window.getComputedStyle( m.fill ).getPropertyValue( '--rf-mask-own-bg' ).trim() ) {
				el.style.setProperty( 'background-image', 'none', 'important' );
			} else {
				el.style.setProperty( 'background', 'none', 'important' );
			}
			void el.offsetWidth; // Settle 'none' while the transition is off, so nothing animates out.

			if ( transition ) {
				el.style.setProperty( 'transition', transition, priority );
			} else {
				el.style.removeProperty( 'transition' );
			}
		}

		if ( bgOnly ) {
			m.styleAttr = el.getAttribute( 'style' );
			m.fill = layer( 'rf-ofx-fill rf-shape--' + id, false );
			el.insertBefore( m.fill, el.firstChild ); // In place first: takeBackground reads the fill's own styles.
			takeBackground();
		}

		m.apply = () => {
			const t = target();

			if ( ! t || ! t.offsetWidth ) {
				return;
			}

			const b = maskBox( el, t.offsetWidth, t.offsetHeight, o, m.pose );

			[ 'mask', '-webkit-mask' ].forEach( ( p ) => {
				t.style.setProperty( p + '-image', url );
				t.style.setProperty( p + '-size', `${ b.w.toFixed( 1 ) }px ${ b.h.toFixed( 1 ) }px` );
				t.style.setProperty( p + '-position', `${ b.x.toFixed( 1 ) }px ${ b.y.toFixed( 1 ) }px` );
				t.style.setProperty( p + '-repeat', 'no-repeat' );
			} );
			m.target = t;
		};

		/** The background again (it changed in the editor, or a lazy-loaded image arrived). */
		m.refill = () => {
			if ( m.fill ) {
				el.style.removeProperty( 'background' );
				el.style.removeProperty( 'background-image' );
				takeBackground();
			}

			m.apply();
		};

		m.destroy = () => {
			window.cancelAnimationFrame( m.raf );

			if ( m.target ) {
				[ 'mask', '-webkit-mask' ].forEach( ( p ) => [ '-image', '-size', '-position', '-repeat' ].forEach( ( q ) => m.target.style.removeProperty( p + q ) ) );
			}

			if ( m.fill ) {
				if ( null === m.styleAttr ) {
					el.removeAttribute( 'style' );
				} else {
					el.setAttribute( 'style', m.styleAttr );
				}
			}

			if ( m.lazy ) {
				m.lazy.disconnect();
			}
		};

		// Lazy-loaded background images are held back until the outer section (.e-con.e-parent, the container itself
		// or the one it sits in) gets e-lazyloaded; inner containers never get the class. Copy the background again then.
		const section = el.closest( '.e-con.e-parent' ) || el;

		if ( bgOnly && ! section.classList.contains( 'e-lazyloaded' ) && 'MutationObserver' in window ) {
			m.lazy = new MutationObserver( () => {
				if ( section.classList.contains( 'e-lazyloaded' ) ) {
					m.lazy.disconnect();
					m.refill();
				}
			} );
			m.lazy.observe( section, { attributes: true, attributeFilter: [ 'class' ] } );
		}

		m.apply();

		if ( isImage ) {
			const img = el.querySelector( 'img' );

			if ( img ) {
				img.addEventListener( 'load', m.apply );
			}
		}

		maskMotion( el, s, state, m );
	}

	const easeOut = ( t ) => 1 - Math.pow( 1 - t, 3 );

	/**
	 * Mask motion: Continuous gentle loop (breathes and sways), On hover (grows a little and lifts), Once when
	 * scrolled into view (grows from smaller). Only size and position change, so nothing is redrawn.
	 *
	 * @param {Element} el    The element.
	 * @param {Object}  s     Settings.
	 * @param {Object}  state The element's layer state.
	 * @param {Object}  m     The mask.
	 */
	function maskMotion( el, s, state, m ) {
		const trigger = s.rf_mask_trigger || '';

		if ( ! trigger || reduced.matches ) {
			return;
		}

		const dur = Math.max( 400, size( s.rf_mask_duration, 5000 ) );
		const frame = ( fn ) => {
			m.raf = window.requestAnimationFrame( ( now ) => {
				if ( ! state.stopped ) {
					fn( now );
				}
			} );
		};

		if ( 'loop' === trigger ) {
			const tick = ( now ) => {
				const a = ( now % dur ) / dur * 2 * Math.PI;

				if ( state.visible ) {
					m.pose = { k: 1 + ( 0.035 * Math.sin( a ) ), dx: 0.012 * Math.sin( a + 1 ), dy: 0.012 * Math.sin( 2 * a ) };
					m.apply();
				}

				frame( tick );
			};

			frame( tick );
		} else if ( 'hover' === trigger ) {
			let v = 0;
			let goal = 0;
			let last = 0;
			const tick = ( now ) => {
				const step = last ? ( now - last ) / dur : 0;
				last = now;
				v = goal > v ? Math.min( goal, v + step ) : Math.max( goal, v - step );
				const e = easeOut( v );
				m.pose = { k: 1 + ( 0.06 * e ), dx: 0, dy: -0.015 * e };
				m.apply();

				if ( v !== goal ) {
					frame( tick );
				}
			};
			const go = ( g ) => {
				goal = g;
				last = 0;
				window.cancelAnimationFrame( m.raf );
				frame( tick );
			};

			el.addEventListener( 'mouseenter', () => go( 1 ) );
			el.addEventListener( 'mouseleave', () => go( 0 ) );
		} else if ( 'inview' === trigger && 'IntersectionObserver' in window ) {
			m.pose = { k: 0.8, dx: 0, dy: 0.03 };
			m.apply();

			const seen = new IntersectionObserver( ( entries ) => {
				if ( ! entries.some( ( en ) => en.isIntersecting ) ) {
					return;
				}

				seen.disconnect();
				let start = 0;
				const tick = ( now ) => {
					start = start || now;
					const e = easeOut( Math.min( 1, ( now - start ) / dur ) );
					m.pose = { k: 0.8 + ( 0.2 * e ), dx: 0, dy: 0.03 * ( 1 - e ) };
					m.apply();

					if ( e < 1 ) {
						frame( tick );
					}
				};

				frame( tick );
			}, { threshold: 0.25 } );

			seen.observe( el );
			state.seen = seen;
		}
	}

	// ----------------------------------------------------------------- floating shapes and text: where they may go

	/**
	 * The horizontal ranges (in 0..1) a layer may use.
	 * @param {Object} s Settings.
	 * @param {string} p Setting prefix.
	 */
	function ranges( s, p ) {
		const band = Math.min( 0.5, Math.max( 0.1, size( s[ p + 'band' ], 30 ) / 100 ) );

		switch ( s[ p + 'area' ] ) {
			case 'left':
				return [ [ 0, band ] ];
			case 'right':
				return [ [ 1 - band, 1 ] ];
			case 'edges':
				return [ [ 0, band ], [ 1 - band, 1 ] ];
			default:
				return [ [ 0, 1 ] ];
		}
	}

	const phone = () => window.innerWidth < 768;

	function palette( s, p, fallback ) {
		const list = [ 1, 2, 3, 4 ].map( ( i ) => s[ p + 'color_' + i ] ).filter( ( c ) => c && 'string' === typeof c );

		return list.length ? list : [ fallback ];
	}

	// ----------------------------------------------------------------- floating shapes

	function smallShape( id ) {
		if ( SMALL[ id ] ) {
			return [ SMALL[ id ].d, '0 0 24 24', 'nonzero', !! SMALL[ id ].line ];
		}

		const m = mine()[ id ];

		return m ? [ m.d, m.vb, m.rule || 'nonzero', false ] : null;
	}

	function floatingShapes( el, s ) {
		const p = 'rf_fs_';
		const count = Math.max( 0, Math.min( 60, int( phone() ? s[ p + 'count_mobile' ] : s[ p + 'count' ], phone() ? 8 : 14 ) ) );
		const ids = ( Array.isArray( s[ p + 'shapes' ] ) && s[ p + 'shapes' ].length ? s[ p + 'shapes' ] : [ 'circle', 'ring', 'triangle', 'plus' ] ).filter( smallShape );

		if ( ! count || ! ids.length ) {
			return;
		}

		const box = layer( 'rf-ofx-shapes', 'over' === s[ p + 'layer' ] );
		el.insertBefore( box, el.firstChild );

		const w = el.clientWidth || 1;
		const h = el.clientHeight || 1;
		const r = rng( hash( ( el.getAttribute( 'data-id' ) || '' ) + 'fs' ) );
		const colors = palette( s, p, '#F69216' );
		const big = Math.max( 6, size( s[ p + 'size' ], 34 ) );
		const time = Math.max( 4, size( s[ p + 'speed' ], 22 ) );
		const style = s[ p + 'style' ] || 'mix';
		const dir = s[ p + 'direction' ] || 'up';
		const spin = on( s[ p + 'spin' ] );
		const opacity = size( s[ p + 'opacity' ], 0.7 );
		const lanes = ranges( s, p );

		for ( let i = 0; i < count; i++ ) {
			const shape = smallShape( pick( r, ids ) );
			const px = Math.round( big * ( 0.45 + ( r() * 0.55 ) ) );
			const lane = pick( r, lanes );
			const x = ( ( lane[ 0 ] + ( r() * ( lane[ 1 ] - lane[ 0 ] ) ) ) * w ) - ( px / 2 );
			const y = ( r() * h ) - ( px / 2 );
			const way = 'random' === dir ? pick( r, [ 'up', 'down', 'left', 'right' ] ) : dir;
			const mixed = 'mix' === style ? r() < 0.5 : 'solid' === style;
			const solid = ! shape[ 3 ] && mixed;
			const color = pick( r, colors );
			const item = document.createElement( 'div' );
			const inner = document.createElement( 'span' );
			const svg = svgEl( 'svg', { viewBox: shape[ 1 ], preserveAspectRatio: 'xMidYMid meet' } );
			const path = svgEl( 'path', { d: shape[ 0 ], 'fill-rule': shape[ 2 ] } );

			path.setAttribute( 'fill', solid ? color : 'none' );

			if ( ! solid ) {
				path.setAttribute( 'stroke', color );
				path.setAttribute( 'stroke-width', '2' );
				path.setAttribute( 'stroke-linecap', 'round' );
				path.setAttribute( 'stroke-linejoin', 'round' );
				path.setAttribute( 'vector-effect', 'non-scaling-stroke' );
			}

			svg.appendChild( path );
			inner.appendChild( svg );
			item.appendChild( inner );
			item.className = 'rf-ofx-fs' + ( spin ? ' is-spin' : '' ) + ( 'stay' === way ? ' is-stay' : '' );

			let x0 = x;
			let y0 = y;
			let x1 = x;
			let y1 = y;

			if ( 'up' === way ) {
				y0 = h + px;
				y1 = -px * 2;
			} else if ( 'down' === way ) {
				y0 = -px * 2;
				y1 = h + px;
			} else if ( 'left' === way ) {
				x0 = w + px;
				x1 = -px * 2;
			} else if ( 'right' === way ) {
				x0 = -px * 2;
				x1 = w + px;
			}

			const t = time * ( 0.75 + ( r() * 0.5 ) );
			const vars = {
				'--fs-size': px + 'px',
				'--fs-x0': x0.toFixed( 1 ) + 'px',
				'--fs-y0': y0.toFixed( 1 ) + 'px',
				'--fs-x1': x1.toFixed( 1 ) + 'px',
				'--fs-y1': y1.toFixed( 1 ) + 'px',
				'--fs-time': t.toFixed( 2 ) + 's',
				'--fs-delay': ( -r() * t ).toFixed( 2 ) + 's',
				'--fs-opacity': String( opacity ),
				'--fs-sway': Math.round( 6 + ( r() * 16 ) ) + 'px',
				'--fs-turn': r() < 0.5 ? 'normal' : 'reverse',
			};

			Object.keys( vars ).forEach( ( k ) => item.style.setProperty( k, vars[ k ] ) );

			// Seen at once where motion is reduced (or with no drift): in place, not off the edge.
			if ( reduced.matches || 'stay' === way ) {
				item.style.setProperty( '--fs-x0', x.toFixed( 1 ) + 'px' );
				item.style.setProperty( '--fs-y0', y.toFixed( 1 ) + 'px' );
				item.style.transform = `translate(${ x.toFixed( 1 ) }px, ${ y.toFixed( 1 ) }px)`;
			}

			box.appendChild( item );
		}
	}

	// ----------------------------------------------------------------- floating text

	function floatingText( el, s, state ) {
		const p = 'rf_ft_';
		const words = [ ...new Set( String( s[ p + 'words' ] || '' ).split( /[\r\n]+/ ).map( ( w ) => w.trim() ).filter( Boolean ) ) ].slice( 0, 40 );
		const atOnce = Math.min( words.length, Math.max( 0, Math.min( 10, int( phone() ? s[ p + 'count_mobile' ] : s[ p + 'count' ], phone() ? 2 : 4 ) ) ) );

		if ( ! atOnce ) {
			return;
		}

		const box = layer( 'rf-ofx-text', 'over' === s[ p + 'layer' ] );
		el.insertBefore( box, el.firstChild );

		const r = rng( hash( ( el.getAttribute( 'data-id' ) || '' ) + 'ft' ) );
		const colors = palette( s, p, '#1E1E1E' );
		const effect = s[ p + 'effect' ] || 'rise';
		const hold = Math.max( 0.5, size( s[ p + 'hold' ], 2.5 ) ) * 1000;
		const opacity = size( s[ p + 'opacity' ], 0.35 );
		const tilt = s[ p + 'tilt' ] || 'none';
		const outlined = on( s[ p + 'outline' ] );
		const lanes = ranges( s, p );
		const isPage = el.classList.contains( PAGE_BACK );
		const showing = new Map(); // Word -> rect { x, y, w, h }

		function makeWord( text ) {
			const n = document.createElement( 'p' );
			n.className = 'rf-ofx-word' + ( outlined ? ' is-outline' : '' );
			n.style.setProperty( '--ft-color', pick( r, colors ) );

			if ( 'letters' === effect || 'type' === effect ) {
				Array.from( text ).forEach( ( ch ) => {
					const l = document.createElement( 'span' );
					l.className = 'rf-ofx-letter';
					l.textContent = ch;
					n.appendChild( l );
				} );
			} else if ( 'rise' === effect ) {
				const mask = document.createElement( 'span' );
				const inner = document.createElement( 'span' );
				mask.className = 'rf-ofx-word__mask';
				inner.textContent = text;
				mask.appendChild( inner );
				n.appendChild( mask );
			} else {
				n.textContent = text;
			}

			return n;
		}

		const overlaps = ( a, b ) => a.x < b.x + b.w + 16 && b.x < a.x + a.w + 16 && a.y < b.y + b.h + 12 && b.y < a.y + a.h + 12;

		/** The boxes of the element's own content (its widgets), which words keep clear of. */
		function content() {
			const b = box.getBoundingClientRect();

			return [ ...( isPage ? document : el ).querySelectorAll( '.refraction-widget' ) ].map( ( n ) => n.getBoundingClientRect() ).filter( ( c ) => c.width && c.height ).map( ( c ) => ( { x: c.left - b.left, y: c.top - b.top, w: c.width, h: c.height } ) );
		}

		/**
		 * A free spot for a node of this size, or null after a few tries.
		 * @param {number} nw Width.
		 * @param {number} nh Height.
		 */
		function place( nw, nh ) {
			const w = box.clientWidth;
			const h = box.clientHeight;
			const taken = [ ...showing.values(), ...( 'over' === s[ p + 'layer' ] ? [] : content() ) ];

			let best = null;

			for ( let tries = 0; tries < 40; tries++ ) {
				const lane = pick( r, lanes );
				const from = lane[ 0 ] * w;
				const room = ( ( lane[ 1 ] - lane[ 0 ] ) * w ) - nw;
				const rect = { x: from + ( Math.max( 0, room ) * r() ), y: Math.max( 0, h - nh ) * r(), w: nw, h: nh };

				if ( ! taken.some( ( o ) => overlaps( rect, o ) ) ) {
					return rect;
				}

				// A page is often full from edge to edge: there a word may lie behind the content, but never on another word.
				if ( isPage && ! [ ...showing.values() ].some( ( o ) => overlaps( rect, o ) ) ) {
					const covered = taken.reduce( ( sum, o ) => sum + ( Math.max( 0, Math.min( rect.x + rect.w, o.x + o.w ) - Math.max( rect.x, o.x ) ) * Math.max( 0, Math.min( rect.y + rect.h, o.y + o.h ) - Math.max( rect.y, o.y ) ) ), 0 );

					if ( ! best || covered < best.covered ) {
						best = { ...rect, covered };
					}
				}
			}

			return best;
		}

		function animateIn( n ) {
			const ease = 'cubic-bezier(0.22, 1, 0.36, 1)';

			if ( reduced.matches ) {
				return n.animate( [ { opacity: 0 }, { opacity } ], { duration: 600, fill: 'forwards' } );
			}

			switch ( effect ) {
				case 'rise':
					n.style.opacity = opacity;
					return n.querySelector( '.rf-ofx-word__mask > span' ).animate( [ { transform: 'translateY(105%)' }, { transform: 'translateY(0)' } ], { duration: 900, easing: ease, fill: 'forwards' } );
				case 'blur':
					return n.animate( [ { opacity: 0, filter: 'blur(14px)' }, { opacity, filter: 'blur(0)' } ], { duration: 1100, easing: ease, fill: 'forwards' } );
				case 'letters':
				case 'type': {
					n.style.opacity = opacity;
					const letters = n.querySelectorAll( '.rf-ofx-letter' );
					let last = null;

					letters.forEach( ( l, i ) => {
						last = 'type' === effect
							? l.animate( [ { opacity: 0 }, { opacity: 0, offset: 0.99 }, { opacity: 1 } ], { duration: 70 * ( i + 1 ), fill: 'both' } )
							: l.animate( [ { opacity: 0, transform: 'translateY(40%)' }, { opacity: 1, transform: 'translateY(0)' } ], { duration: 500, delay: 45 * i, easing: ease, fill: 'both' } );
					} );

					return last;
				}
				case 'drift':
					return n.animate( [ { opacity: 0, translate: '0 18px' }, { opacity, translate: '0 0' } ], { duration: 1200, easing: ease, fill: 'forwards' } );
				default:
					return n.animate( [ { opacity: 0 }, { opacity } ], { duration: 900, easing: 'ease-out', fill: 'forwards' } );
			}
		}

		function animateOut( n ) {
			if ( ! reduced.matches && 'drift' === effect ) {
				return n.animate( [ { opacity, translate: '0 0' }, { opacity: 0, translate: '0 -18px' } ], { duration: 1200, easing: 'ease-in', fill: 'forwards' } );
			}

			if ( ! reduced.matches && 'rise' === effect ) {
				return n.querySelector( '.rf-ofx-word__mask > span' ).animate( [ { transform: 'translateY(0)' }, { transform: 'translateY(-105%)' } ], { duration: 700, easing: 'ease-in', fill: 'forwards' } );
			}

			return n.animate( [ { opacity: n.style.opacity || opacity }, { opacity: 0 } ], { duration: 700, easing: 'ease-in', fill: 'forwards' } );
		}

		const done = ( a ) => ( a && a.finished ? a.finished.catch( () => {} ) : Promise.resolve() );
		const wait = ( ms ) => new Promise( ( res ) => state.timers.push( window.setTimeout( res, ms ) ) );

		/**
		 * One slot: a word appears in a free spot, holds, leaves, and the slot starts again.
		 * @param {number} first Delay before the first word (ms).
		 */
		async function slot( first ) {
			await wait( first );

			while ( ! state.stopped ) {
				if ( ! state.visible ) {
					await wait( 500 );
					continue;
				}

				const free = words.filter( ( w ) => ! showing.has( w ) );
				const text = free.length ? pick( r, free ) : null;

				if ( ! text ) {
					await wait( 800 );
					continue;
				}

				const n = makeWord( text );
				let turn = 0;

				if ( 'slight' === tilt ) {
					turn = ( r() * 12 ) - 6;
				} else if ( 'vertical' === tilt && r() < 0.3 ) {
					turn = 90;
				}
				n.style.visibility = 'hidden';
				box.appendChild( n );

				const vertical = 90 === turn;
				const nw = vertical ? n.offsetHeight : n.offsetWidth;
				const nh = vertical ? n.offsetWidth : n.offsetHeight;
				const rect = place( nw, nh );

				if ( ! rect || state.stopped ) {
					n.remove();
					await wait( 900 );
					continue;
				}

				showing.set( text, rect );
				const tx = vertical ? rect.x + ( ( nw - n.offsetWidth ) / 2 ) : rect.x;
				const ty = vertical ? rect.y + ( ( nh - n.offsetHeight ) / 2 ) : rect.y;
				n.style.transform = `translate(${ tx.toFixed( 1 ) }px, ${ ty.toFixed( 1 ) }px)` + ( turn ? ` rotate(${ turn.toFixed( 1 ) }deg)` : '' );
				n.style.visibility = '';

				await done( animateIn( n ) );

				if ( reduced.matches ) {
					return; // Where motion is reduced the words stay.
				}

				await wait( hold );
				await done( animateOut( n ) );
				n.remove();
				showing.delete( text );
				await wait( 300 + ( r() * 1400 ) );
			}
		}

		for ( let i = 0; i < atOnce; i++ ) {
			slot( i * ( 700 + ( r() * 600 ) ) );
		}
	}

	/**
	 * Fits an image's blob to the picture: its box inside the widget, kept up to date as the picture loads or resizes.
	 *
	 * @param {Element} host  The element holding the blob.
	 * @param {Object}  state The element's layer state.
	 */
	function frameToPicture( host, state ) {
		const img = host.querySelector( 'img' );
		const b = host.querySelector( ':scope > .rf-ofx-blob' );

		if ( ! img || ! b ) {
			return;
		}

		const fit = () => {
			const h = host.getBoundingClientRect();
			const i = img.getBoundingClientRect();

			if ( i.width && i.height ) {
				b.style.setProperty( '--rf-frame-l', ( i.left - h.left ).toFixed( 1 ) + 'px' );
				b.style.setProperty( '--rf-frame-t', ( i.top - h.top ).toFixed( 1 ) + 'px' );
				b.style.setProperty( '--rf-frame-w', i.width.toFixed( 1 ) + 'px' );
				b.style.setProperty( '--rf-frame-h', i.height.toFixed( 1 ) + 'px' );
			}
		};

		fit();
		img.addEventListener( 'load', fit );

		if ( 'ResizeObserver' in window ) {
			state.resize = new ResizeObserver( fit );
			state.resize.observe( img );
		}
	}

	// ----------------------------------------------------------------- build

	function clear( el ) {
		if ( el.__rfOfx ) {
			el.__rfOfx.stopped = true;
			el.__rfOfx.timers.forEach( ( t ) => window.clearTimeout( t ) );

			if ( el.__rfOfx.observer ) {
				el.__rfOfx.observer.disconnect();
			}

			if ( el.__rfOfx.resize ) {
				el.__rfOfx.resize.disconnect();
			}

			[ 'seen', 'blobSeen' ].forEach( ( k ) => el.__rfOfx[ k ] && el.__rfOfx[ k ].disconnect() );

			if ( el.__rfOfx.mask ) {
				el.__rfOfx.mask.destroy();
			}

			el.__rfOfx = null;
		}

		el.querySelectorAll( ':scope > [data-rf-ofx], :scope > .refraction-widget-container > [data-rf-ofx]' ).forEach( ( n ) => n.remove() );
		el.classList.remove( 'rf-ofx-host' );
	}

	function build( el ) {
		clear( el );

		const s = settings( el );
		const blobOn = on( s.rf_blob );
		const grainOn = on( s.rf_grain );
		const fsOn = on( s.rf_fs );
		const ftOn = on( s.rf_ft );
		const maskOn = !! chosen( s, 'rf_mask_source', 'rf_mask', 'rf_mask_mine' );

		if ( ! blobOn && ! grainOn && ! fsOn && ! ftOn && ! maskOn ) {
			return;
		}

		const isImage = isPicture( el );
		const host = isImage ? ( el.querySelector( ':scope > .refraction-widget-container' ) || el ) : el;
		const state = { stopped: false, timers: [], visible: true, observer: null, resize: null, width: el.clientWidth };

		el.__rfOfx = state;
		el.classList.add( 'rf-ofx-host' );

		if ( isImage ) {
			if ( blobOn ) {
				blob( el, host, s );
				frameToPicture( host, state );
				blobInView( el, s, state );
			}

			if ( maskOn ) {
				shapeMask( el, s, state );
			}

			return;
		}

		if ( ftOn ) {
			floatingText( el, s, state );
		}

		if ( fsOn ) {
			floatingShapes( el, s );
		}

		if ( grainOn ) {
			el.insertBefore( grainLayer( el, s, false ), el.firstChild );
		}

		if ( blobOn ) {
			blob( el, el, s );
			blobInView( el, s, state );
		}

		if ( maskOn ) {
			shapeMask( el, s, state );

			// Clip background only: grain belongs to the background, so it is cut to the shape with it.
			const grain = el.querySelector( ':scope > .rf-ofx-grain' );

			if ( state.mask && state.mask.fill && grain ) {
				state.mask.fill.appendChild( grain );
			}
		}

		if ( ( fsOn || ftOn || 'loop' === s.rf_mask_trigger ) && 'IntersectionObserver' in window ) {
			state.observer = new IntersectionObserver( ( entries ) => {
				state.visible = entries[ entries.length - 1 ].isIntersecting;
				el.classList.toggle( 'rf-ofx-paused', ! state.visible );
			} );
			state.observer.observe( el );
		}
	}

	// ----------------------------------------------------------------- the whole page (Page Settings > Style)

	const pageKey = ( key ) => /^rf_f[st](_|$)/.test( key );

	/** The page's own settings: from the page (window.refractionPageFx), in the editor from Page Settings. Null: not known now. */
	function pageSettings() {
		if ( ! editing ) {
			const given = window.refractionPageFx;

			return given ? withGlobalColours( document.body, { ...given.settings }, given.globals ) : {};
		}

		const editor = window.parent.refraction;
		const all = editor?.settings?.page?.model?.attributes;
		const id = editor?.documents?.getCurrent?.()?.id;

		// A header or popup being edited on this page has Page Settings of its own.
		if ( ! all || ! document.body.classList.contains( 'refraction-page-' + id ) ) {
			return null;
		}

		const s = {};

		Object.keys( all ).filter( pageKey ).forEach( ( key ) => ( s[ key ] = all[ key ] ) );

		const globals = all.__globals__ || {};

		return withGlobalColours( document.body, s, Object.fromEntries( Object.keys( globals ).filter( pageKey ).map( ( key ) => [ key, globals[ key ] ] ) ) );
	}

	let pageMark = '{}';

	function buildPage( again ) {
		const s = pageSettings();
		const mark = JSON.stringify( s );

		if ( ! s || ( mark === pageMark && ! again ) ) {
			return;
		}

		pageMark = mark;

		[ false, true ].forEach( ( over ) => {
			const here = ( name ) => on( s[ name ] ) && over === ( 'over' === s[ name + '_layer' ] );
			const el = pageBack( over, here( 'rf_fs' ) || here( 'rf_ft' ) );

			if ( ! el ) {
				return;
			}

			clear( el );

			if ( ! here( 'rf_fs' ) && ! here( 'rf_ft' ) ) {
				return;
			}

			const state = { stopped: false, timers: [], visible: true, width: el.clientWidth, height: el.clientHeight };

			el.__rfOfx = state;

			if ( here( 'rf_ft' ) ) {
				floatingText( el, s, state );
			}

			if ( here( 'rf_fs' ) ) {
				floatingShapes( el, s );
			}
		} );
	}

	/**
	 * Deco Blob "Once, when scrolled into view": the CSS keeps its motion paused until the element has this class.
	 *
	 * @param {Element} el    The element.
	 * @param {Object}  s     Settings.
	 * @param {Object}  state The element's layer state.
	 */
	function blobInView( el, s, state ) {
		if ( 'inview' !== s.rf_blob_trigger || ! ( 'IntersectionObserver' in window ) ) {
			return;
		}

		const seen = new IntersectionObserver( ( entries ) => {
			if ( entries.some( ( en ) => en.isIntersecting ) ) {
				el.classList.add( 'rf-ofx-inview' );
				seen.disconnect();
			}
		}, { threshold: 0.25 } );

		seen.observe( el );
		state.blobSeen = seen;
	}

	// ----------------------------------------------------------------- shape morph (0.136.0)

	const MORPH_POINTS = 120;
	let scratchPath = null;

	/**
	 * Points along a shape's outline, in a 0-100 box (its viewBox stretched, as the shape is drawn).
	 *
	 * @param {string} d  Path data.
	 * @param {string} vb viewBox.
	 */
	function samplePath( d, vb ) {
		if ( ! scratchPath ) {
			const svg = svgEl( 'svg', { width: '0', height: '0', 'aria-hidden': 'true', style: 'position:absolute;width:0;height:0;overflow:hidden' } );
			scratchPath = svgEl( 'path', {} );
			svg.appendChild( scratchPath );
			document.body.appendChild( svg );
		}

		const box = String( vb || '0 0 100 100' ).trim().split( /[\s,]+/ ).map( Number );
		const [ x, y, w, h ] = 4 === box.length && box[ 2 ] > 0 && box[ 3 ] > 0 ? box : [ 0, 0, 100, 100 ];

		scratchPath.setAttribute( 'd', d );
		const total = scratchPath.getTotalLength();
		const pts = [];

		for ( let i = 0; i < MORPH_POINTS; i++ ) {
			const pt = scratchPath.getPointAtLength( ( total * i ) / MORPH_POINTS );
			pts.push( [ ( ( pt.x - x ) / w ) * 100, ( ( pt.y - y ) / h ) * 100 ] );
		}

		return pts;
	}

	/**
	 * The second list of points turned (and, if closer, reversed) so that its points meet the first's with the least
	 * travel.
	 *
	 * @param {Array} a Points.
	 * @param {Array} b Points of the other shape.
	 */
	function alignPoints( a, b ) {
		const n = a.length;
		let best = null;
		let bestCost = Infinity;

		[ b, b.slice().reverse() ].forEach( ( list ) => {
			for ( let shift = 0; shift < n; shift += 2 ) {
				let cost = 0;

				for ( let i = 0; i < n; i += 4 ) {
					const q = list[ ( i + shift ) % n ];
					cost += ( ( a[ i ][ 0 ] - q[ 0 ] ) ** 2 ) + ( ( a[ i ][ 1 ] - q[ 1 ] ) ** 2 );
				}

				if ( cost < bestCost ) {
					bestCost = cost;
					best = list.slice( shift ).concat( list.slice( 0, shift ) );
				}
			}
		} );

		return best;
	}

	/**
	 * A closed, smooth path through the points (Catmull-Rom as cubic curves).
	 *
	 * @param {Array} pts Points.
	 */
	function smoothPoints( pts ) {
		const n = pts.length;
		const f = ( v ) => v.toFixed( 2 );
		let d = `M${ f( pts[ 0 ][ 0 ] ) } ${ f( pts[ 0 ][ 1 ] ) }`;

		for ( let i = 0; i < n; i++ ) {
			const p0 = pts[ ( i - 1 + n ) % n ];
			const p1 = pts[ i ];
			const p2 = pts[ ( i + 1 ) % n ];
			const p3 = pts[ ( i + 2 ) % n ];
			d += `C${ f( p1[ 0 ] + ( ( p2[ 0 ] - p0[ 0 ] ) / 6 ) ) } ${ f( p1[ 1 ] + ( ( p2[ 1 ] - p0[ 1 ] ) / 6 ) ) } ${ f( p2[ 0 ] - ( ( p3[ 0 ] - p1[ 0 ] ) / 6 ) ) } ${ f( p2[ 1 ] - ( ( p3[ 1 ] - p1[ 1 ] ) / 6 ) ) } ${ f( p2[ 0 ] ) } ${ f( p2[ 1 ] ) }`;
		}

		return d + 'Z';
	}

	const maskOf = ( d, vb, rule ) => `url("data:image/svg+xml,${ encodeURIComponent( `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${ vb }" preserveAspectRatio="none"><path fill="#000" fill-rule="${ rule || 'nonzero' }" d="${ d }"/></svg>` ) }")`;

	/**
	 * Turns shape A into shape B while the pointer is over the host, and back when it leaves. Every path given is
	 * drawn as the shape (the fill and an outline of the same shape); onShape( d, viewBox, rule ) lets the caller
	 * follow it (the grain's clip). The start and end are the exact shapes; between them, matched points.
	 *
	 * @param {Object} o { paths: SVGPathElement[], from: [ d, vb, rule ], into: [ d, vb, rule ], host, ms, onShape }.
	 */
	function attachMorph( o ) {
		if ( ! o.paths.length || ! o.into || ! o.host ) {
			return;
		}

		// Drawn again (the editor, a new width): the host keeps its listeners and takes the new shapes.
		if ( o.host.__rfMorph ) {
			o.host.__rfMorph( o );
			return;
		}

		let a = null;
		let b = null;
		let t = 0;
		let goal = 0;
		let frame = 0;
		let last = 0;
		const ease = ( x ) => ( x < 0.5 ? 4 * x * x * x : 1 - ( Math.pow( ( -2 * x ) + 2, 3 ) / 2 ) );
		const draw = ( d, vb, rule ) => {
			o.paths.forEach( ( path ) => {
				path.setAttribute( 'd', d );
				path.setAttribute( 'fill-rule', rule || 'nonzero' );
				path.ownerSVGElement.setAttribute( 'viewBox', vb );
			} );

			if ( o.onShape ) {
				o.onShape( d, vb, rule );
			}
		};
		const show = () => {
			if ( t <= 0 ) {
				draw( o.from[ 0 ], o.from[ 1 ], o.from[ 2 ] );
			} else if ( t >= 1 ) {
				draw( o.into[ 0 ], o.into[ 1 ], o.into[ 2 ] );
			} else {
				const k = ease( t );
				draw( smoothPoints( a.map( ( p, i ) => [ p[ 0 ] + ( ( b[ i ][ 0 ] - p[ 0 ] ) * k ), p[ 1 ] + ( ( b[ i ][ 1 ] - p[ 1 ] ) * k ) ] ) ), '0 0 100 100', 'nonzero' );
			}
		};
		const step = ( now ) => {
			const dt = last ? now - last : 16;
			last = now;
			const ms = Math.max( 100, Number( o.ms ) || 700 );
			t = goal > t ? Math.min( goal, t + ( dt / ms ) ) : Math.max( goal, t - ( dt / ms ) );
			show();
			frame = t === goal ? 0 : window.requestAnimationFrame( step );
		};
		const go = ( to ) => {
			goal = to;

			if ( reduced.matches ) {
				t = to;
				show();
				return;
			}

			if ( ! a ) {
				a = samplePath( o.from[ 0 ], o.from[ 1 ] );
				b = alignPoints( a, samplePath( o.into[ 0 ], o.into[ 1 ] ) );
			}

			if ( ! frame ) {
				last = 0;
				frame = window.requestAnimationFrame( step );
			}
		};

		o.host.__rfMorph = ( next ) => {
			window.cancelAnimationFrame( frame );
			frame = 0;
			o = next;
			a = null;
			b = null;
			t = goal = 0;
		};
		o.host.addEventListener( 'pointerenter', () => go( 1 ) );
		o.host.addEventListener( 'pointerleave', () => go( 0 ) );
		o.host.addEventListener( 'focusin', () => go( 1 ) );
		o.host.addEventListener( 'focusout', () => go( 0 ) );
	}

	// ----------------------------------------------------------------- widget blobs and grain (0.136.0)

	/**
	 * Paints a grain texture on an element: a built-in one as its background, an uploaded one as a coloured mask.
	 * extraMask: a mask to keep it inside too (a blob's shape), as a CSS value.
	 *
	 * @param {HTMLElement} g         The grain element.
	 * @param {Object}      cfg       { t: texture, c: colour, s: size 1-100, p: pattern }.
	 * @param {string}      seedText  What the random speckle comes from when the pattern is 0.
	 * @param {string}      extraMask A CSS mask image, or ''.
	 */
	function paintGrain( g, cfg, seedText, extraMask ) {
		const texture = cfg.t || 'film';
		const scale = Math.max( 1, Math.min( 100, Number( cfg.s ) || 50 ) );
		const seed = int( cfg.p, 0 ) || hash( seedText || 'rf' );
		const uploaded = ( window.refractionGrainTextures || {} )[ texture ];

		if ( 0 === texture.indexOf( 'tex-' ) && uploaded ) {
			const masks = [ [ `url("${ encodeURI( uploaded.url ) }")`, `${ Math.round( ( ( uploaded.w || 400 ) * scale ) / 50 ) }px auto`, 'repeat' ] ];

			if ( extraMask ) {
				masks.push( [ extraMask, '100% 100%', 'no-repeat' ] );
			}

			g.style.backgroundColor = cfg.c || '#1E1E1E';
			[ 'mask', '-webkit-mask' ].forEach( ( p ) => {
				g.style.setProperty( p + '-image', masks.map( ( m ) => m[ 0 ] ).join( ', ' ) );
				g.style.setProperty( p + '-size', masks.map( ( m ) => m[ 1 ] ).join( ', ' ) );
				g.style.setProperty( p + '-repeat', masks.map( ( m ) => m[ 2 ] ).join( ', ' ) );
			} );
			g.style.setProperty( 'mask-composite', masks.map( () => 'intersect' ).join( ', ' ) );
			g.style.setProperty( '-webkit-mask-composite', masks.map( () => 'source-in' ).join( ', ' ) );
			return;
		}

		g.style.backgroundImage = textureUrl( TEXTURES.includes( texture ) ? texture : 'film', { seed, scale, color: cfg.c } );
	}

	const readJSON = ( v ) => {
		try {
			return JSON.parse( v || '' ) || null;
		} catch ( e ) {
			return null;
		}
	};

	/**
	 * Our widgets' blobs (.rf-wblob) and fill grain (.rf-wgrain) inside root: the grain painted, the morph attached.
	 *
	 * @param {Element|Document} root Where to look.
	 */
	function widgetFx( root ) {
		if ( ! root || ! root.querySelectorAll ) {
			return;
		}

		const seedOf = ( el ) => ( el.closest( '[data-id]' ) || el ).getAttribute( 'data-id' ) || 'rf';

		root.querySelectorAll( '.rf-wgrain[data-rf-wgrain]' ).forEach( ( g ) => {
			const cfg = readJSON( g.getAttribute( 'data-rf-wgrain' ) );

			if ( cfg ) {
				paintGrain( g, cfg, seedOf( g ), '' );
			}
		} );

		root.querySelectorAll( '.rf-wblob[data-rf-wblob]' ).forEach( ( blobEl ) => {
			const data = readJSON( blobEl.getAttribute( 'data-rf-wblob' ) ) || {};
			const grain = blobEl.querySelector( '.rf-wblob__grain' );
			const fill = blobEl.querySelector( '.rf-wblob__fill path' );
			const sameLine = blobEl.classList.contains( 'rf-wblob--outline' ) ? blobEl.querySelector( '.rf-wblob__line path' ) : null;
			const main = fill || sameLine;

			if ( grain && data.grain ) {
				// The editor's templates print no mask: it is made from the shape here.
				if ( main && ! grain.style.getPropertyValue( '--rf-wblob-mask' ) ) {
					grain.style.setProperty( '--rf-wblob-mask', maskOf( main.getAttribute( 'd' ), main.ownerSVGElement.getAttribute( 'viewBox' ), main.getAttribute( 'fill-rule' ) ) );
				}

				paintGrain( grain, data.grain, seedOf( blobEl ), 'var(--rf-wblob-mask)' );
			}

			if ( data.morph && main ) {
				const host = blobEl.closest( '[data-rf-wblob-hover]' ) || blobEl.closest( '.refraction-element' ) || blobEl.parentElement;

				attachMorph( {
					paths: [ fill, sameLine ].filter( Boolean ),
					from: [ main.getAttribute( 'd' ), main.ownerSVGElement.getAttribute( 'viewBox' ), main.getAttribute( 'fill-rule' ) ],
					into: [ data.morph.d, data.morph.vb, data.morph.rule ],
					host,
					ms: data.ms,
					onShape: grain ? ( d, vb, rule ) => grain.style.setProperty( '--rf-wblob-mask', maskOf( d, vb, rule ) ) : null,
				} );
			}
		} );
	}

	window.refractionWidgetFx = widgetFx;

	const SELECTOR = '.e-con, ' + PICTURES;

	function wanted( el ) {
		const s = settings( el );

		return on( s.rf_blob ) || on( s.rf_grain ) || on( s.rf_fs ) || on( s.rf_ft ) || !! chosen( s, 'rf_mask_source', 'rf_mask', 'rf_mask_mine' ) || !! el.__rfOfx;
	}

	function buildAll() {
		document.querySelectorAll( SELECTOR ).forEach( ( el ) => {
			if ( wanted( el ) ) {
				build( el );
			}
		} );
	}

	// Floating shapes and words are placed for the element's size: placed again when the width changes.
	let resizeTimer = 0;

	function onResize() {
		window.clearTimeout( resizeTimer );
		resizeTimer = window.setTimeout( () => {
			document.querySelectorAll( '.rf-ofx-host' ).forEach( ( el ) => {
				if ( el.__rfOfx && Math.abs( el.__rfOfx.width - el.clientWidth ) > 40 ) {
					build( el );
				} else if ( el.__rfOfx && el.__rfOfx.mask ) {
					el.__rfOfx.mask.apply(); // A breakpoint may hold other Placement values.
				}
			} );

			if ( [ false, true ].map( ( over ) => pageBack( over ) ).some( ( el ) => el && el.__rfOfx && ( Math.abs( el.__rfOfx.width - el.clientWidth ) > 40 || Math.abs( el.__rfOfx.height - el.clientHeight ) > 120 ) ) ) {
				buildPage( true );
			}
		}, 250 );
	}

	/**
	 * Editor: Placement, background and overlay settings change only CSS (no redraw), so the mask is placed again,
	 * and the background copied again, a moment after the new CSS is in.
	 *
	 * @param {Element} el    The element.
	 * @param {string}  parts Its parts that hold the mask, when it is not the element's own (their settings have a prefix).
	 */
	function watchModel( el, parts = '' ) {
		const m = model( el );

		if ( ! m || ! m.on || m.__rfOfxWatch ) {
			return;
		}

		m.__rfOfxWatch = true;
		let timer = 0;
		m.on( 'change', () => {
			const keys = Object.keys( m.changed || {} );

			if ( ! keys.some( ( k ) => ( parts ? k.includes( '_rf_mask' ) : 0 === k.indexOf( 'rf_mask' ) || 0 === k.indexOf( 'background' ) ) ) ) {
				return;
			}

			window.clearTimeout( timer );
			timer = window.setTimeout( () => {
				const now = document.querySelector( `[data-model-cid="${ el.getAttribute( 'data-model-cid' ) }"]` );

				( now && parts ? [ ...now.querySelectorAll( parts ) ] : [ now ] ).forEach( ( at ) => {
					if ( at && at.__rfOfx && at.__rfOfx.mask ) {
						at.__rfOfx.mask.refill();
					}
				} );
			}, 150 );
		} );
	}

	function hookIntoEditor( tries ) {
		const fe = frontend();

		if ( fe && fe.hooks && fe.config && fe.config.elements && fe.isEditMode && fe.isEditMode() ) {
			const ready = ( $scope ) => {
				if ( $scope && $scope[ 0 ] && wanted( $scope[ 0 ] ) ) {
					build( $scope[ 0 ] );
					watchModel( $scope[ 0 ] );
				}
			};

			fe.hooks.addAction( 'frontend/element_ready/container', ready );
			fe.hooks.addAction( 'frontend/element_ready/image.default', ready );
			// Our widgets' blobs and grain, drawn again with the widget.
			fe.hooks.addAction( 'frontend/element_ready/global', ( $scope ) => {
				const el = $scope && $scope[ 0 ];

				widgetFx( el );

				// A picture that is a part of this widget (not of one inside it).
				if ( el && el.classList.contains( 'refraction-widget' ) ) {
					const parts = [ ...el.querySelectorAll( '.rf-part--image' ) ].filter( ( part ) => part.closest( '.refraction-element' ) === el && wanted( part ) );

					parts.forEach( build );

					if ( parts.length ) {
						watchModel( el, '.rf-part--image' );
					}
				}
			} );
			buildAll();
			return;
		}

		if ( tries < 300 ) {
			window.setTimeout( () => hookIntoEditor( tries + 1 ), 100 );
		}
	}

	function boot() {
		buildAll();
		widgetFx( document );
		buildPage();
		window.addEventListener( 'resize', onResize );

		if ( editing ) {
			hookIntoEditor( 0 );
			// Every way Page Settings change (a setting, undo, a restored version) without a hook for each.
			window.setInterval( buildPage, 250 );
		}
	}

	window.refractionOrganicFx = { build };

	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', () => window.setTimeout( boot, 0 ) );
	} else {
		window.setTimeout( boot, 0 );
	}
}() );

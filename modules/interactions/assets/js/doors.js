/**
 * Scrolling effects of containers (Container > Layout > Scrolling Effect). A top-level container with an effect stays
 * on the screen while the next one comes, then leaves over one screen of scrolling (or more: "length"):
 *   slide / slide-right:      slides out to that side as the next comes in from the other (what is on them moves as layers);
 *   lift:                     moves up and away, the next waits behind it;
 *   push:                     sinks back, smaller and darker, as the next slides up over it;
 *   cover-left / cover-right: stays as the next slides over it, moving to the left (from the right) or to the right;
 *   left / right:             opens like a door on that hinge (the next waits in place behind it);
 *   split:                    parts in the middle like curtains;
 *   book:                     turns over like a book page, towards the viewer and over to the left;
 *   cube:                     the two are sides of a cube that turns to the left;
 *   zoom / zoom-out:          the camera moves through it (its titles grow past the viewer), or it falls away into the
 *                             distance; the next one comes into focus;
 *   fade / circle:            fades, or closes to a circle, showing the next behind it.
 * Each has its own settings in data-rf-door (Pure_Interaction_Settings::scroll_effect()). The page's last container
 * stays. Each gets --rf-door-p, its progress from 0 to 1; the CSS draws it. A container taller than the screen scrolls
 * through first. Off for reduced motion, on a page shown as Pages Side By Side, and on phones for containers that say so.
 *
 * `window.refractionDoors.mount( stage, items )` runs it on any list of containers and returns a function that takes it
 * all away again: the editor uses it to play an effect (doors-editor.js, page-scroll-editor.js).
 */
( function() {
	const reduce = window.matchMedia( '(prefers-reduced-motion: reduce)' );
	const phone = window.matchMedia( '(max-width: 767px)' );
	const root = document.documentElement;
	const clamp = ( n, min, max ) => Math.max( min, Math.min( max, n ) );

	// Automatic layers trail behind their container (less than 0): they stay longer as it leaves and arrive early.
	const AUTO_DEPTHS = [ -0.5, -1, -0.25, -0.75 ];
	const EFFECTS = [ 'slide', 'slide-right', 'lift', 'push', 'cover-left', 'cover-right', 'left', 'right', 'split', 'book', 'cube', 'zoom', 'zoom-out', 'fade', 'circle' ];
	const EASE = {
		even: ( t ) => t,
		gentle: ( t ) => t * t * ( 3 - ( 2 * t ) ),
		quick: ( t ) => 1 - ( ( 1 - t ) * ( 1 - t ) ),
	};
	// How the next container arrives. Not listed: it waits in place behind.
	const OVER = [ 'push', 'cover-left', 'cover-right' ]; // It lies above this one.
	const SIDE = { slide: 1, 'slide-right': -1, 'cover-left': 1, 'cover-right': -1 }; // From the right (1) or the left.
	const FOCUS = [ 'zoom', 'zoom-out', 'cube' ]; // It has a movement of its own (--rf-door-in from 1 to 0).

	const isSlide = ( fx ) => 'slide' === fx || 'slide-right' === fx;
	const isZoom = ( fx ) => 'zoom' === fx || 'zoom-out' === fx;

	/**
	 * The same limits as Pure_Interaction_Settings::scroll_effect(), for the editor (there is no attribute there).
	 *
	 * @param {Object} settings The container's settings.
	 * @return {Object|null} The effect, or null for none.
	 */
	function fromSettings( settings ) {
		const s = settings || {};
		const size = ( key ) => {
			const raw = s[ key ] && 'object' === typeof s[ key ] ? s[ key ].size : s[ key ];

			return '' === raw || null === raw || undefined === raw || isNaN( Number( raw ) ) ? null : Number( raw );
		};
		const number = ( key, min, max, fallback ) => clamp( null === size( key ) ? fallback : size( key ), min, max );
		const on = ( key ) => undefined === s[ key ] || 'yes' === s[ key ];

		if ( ! EFFECTS.includes( s.rf_door ) || 'fill' === s.rf_grow ) {
			return null;
		}

		return {
			fx: s.rf_door,
			angle: number( 'rf_door_angle', 30, 120, 100 ),
			shade: on( 'rf_door_shade' ) ? number( 'rf_door_shade_strength', 0, 100, 45 ) : 0,
			phones: on( 'rf_door_phones' ),
			depth: number( 'rf_door_depth', 0, 100, 30 ),
			hold: number( 'rf_door_hold', 0, 2, 0 ),
			length: number( 'rf_door_length', 1, 3, 1 ),
			ease: EASE[ s.rf_door_ease ] ? s.rf_door_ease : 'even',
			corners: null === size( 'rf_door_corners' ) ? null : number( 'rf_door_corners', 0, 120, 0 ),
		};
	}

	// A container that grows with the scroll may be in a box of its own: that one moves.
	const boxOf = ( el ) => ( el.parentElement?.classList.contains( 'rf-grow-track' ) ? el.parentElement : el );

	function fromAttribute( el ) {
		try {
			return JSON.parse( ( el.classList.contains( 'rf-grow-track' ) ? el.firstElementChild : el ).getAttribute( 'data-rf-door' ) || 'null' );
		} catch ( e ) {
			return null;
		}
	}

	/**
	 * A container's own elements (or its only child's).
	 * @param {Element} section
	 */
	function pieces( section ) {
		const inside = ( el ) => el.querySelector( ':scope > .e-con-inner' ) || el;
		const elements = ( el ) => Array.from( el.children ).filter( ( child ) => child.classList.contains( 'refraction-element' ) );
		const own = elements( inside( section ) );

		return 1 === own.length && own[ 0 ].classList.contains( 'e-con' ) ? elements( inside( own[ 0 ] ) ) : own;
	}

	/**
	 * Runs the effects on a list of containers that follow each other.
	 *
	 * @param {Element} stage The element they are in.
	 * @param {Array}   list  Each { el, cfg } in the page's order; cfg null: no effect. The last one never has one.
	 * @return {Function} Takes everything away again.
	 */
	function mount( stage, list ) {
		const undo = [];
		const items = list.map( ( { el, cfg }, i ) => ( {
			el,
			cfg: i < list.length - 1 && cfg && cfg.fx && ( cfg.phones || ! phone.matches ) ? cfg : null,
			top: 0, start: 0, end: 0, width: 0, height: 0,
		} ) );
		let ticking = false;

		if ( ! items.some( ( item ) => item.cfg ) ) {
			return () => {};
		}

		const addClass = ( el, ...names ) => {
			el.classList.add( ...names );
			undo.push( () => el.classList.remove( ...names ) );
		};
		const setAttr = ( el, name, value ) => {
			el.setAttribute( name, value );
			undo.push( () => el.removeAttribute( name ) );
		};
		const setVar = ( el, name, value ) => {
			el.style.setProperty( name, value );
			undo.push( () => el.style.removeProperty( name ) );
		};

		// Layers of a sliding container: elements with their own depth, or its direct children.
		function layers( section ) {
			const own = section.querySelectorAll( '[data-rf-hp-depth]' );

			( own.length ? Array.from( own ) : pieces( section ) ).forEach( ( el, k ) => {
				setAttr( el, 'data-rf-door-layer', '' );
				setVar( el, '--rf-hp-d', own.length ? el.getAttribute( 'data-rf-hp-depth' ) : String( AUTO_DEPTHS[ k % AUTO_DEPTHS.length ] ) );
			} );
		}

		// What a zooming container's camera moves through: its titles (headings) most, the rest less.
		function zoomLayers( section ) {
			pieces( section ).forEach( ( el ) => {
				const title = el.classList.contains( 'refraction-widget-heading' ) || el.classList.contains( 'refraction-widget-animated-headline' );

				setAttr( el, 'data-rf-zoom-layer', '' );
				setVar( el, '--rf-zd', title ? '3' : '1.2' );
			} );
		}

		// A door, a page or a slide lies above the next container; a sinking or covered one under it.
		let z = 1000;

		addClass( root, 'rf-doors' );
		addClass( stage, 'rf-doors-stage' );
		items.forEach( ( { el, cfg }, i ) => {
			const next = items[ i + 1 ] && items[ i + 1 ].el;
			const fx = cfg ? cfg.fx : 'none';

			addClass( el, 'rf-door', 'rf-door--' + fx );
			undo.push( () => {
				el.classList.remove( 'is-opening', 'is-open', 'is-arriving', 'is-later' );
				[ 'z-index', 'translate', '--rf-door-p', '--rf-door-x', '--rf-door-in', '--rf-door-top', '--rf-door-room', '--rf-door-oy', '--rf-door-w', '--rf-door-r' ].forEach( ( name ) => el.style.removeProperty( name ) );
				[ 'data-rf-door-start', 'data-rf-door-top' ].forEach( ( name ) => el.removeAttribute( name ) );
			} );
			el.style.zIndex = String( z );
			z += OVER.includes( fx ) ? 1 : -1;

			if ( ! cfg ) {
				return;
			}

			addClass( el, 'rf-door--moves' );
			setVar( el, '--rf-door-angle', `${ cfg.angle }deg` );

			if ( cfg.shade ) {
				addClass( el, 'rf-door--shade' );
				setVar( el, '--rf-door-shade', String( cfg.shade / 100 ) );
			}

			if ( null !== cfg.corners && undefined !== cfg.corners ) {
				addClass( el, 'rf-door--corners' );
				setVar( el, '--rf-door-corners', `${ cfg.corners }px` );
			}

			if ( cfg.hold > 0 || cfg.length > 1 ) {
				addClass( el, 'rf-door--room' );
			}

			if ( FOCUS.includes( fx ) ) {
				addClass( next, 'rf-door--incoming' );
				setAttr( next, 'data-rf-door-in', fx );
			}

			if ( isZoom( fx ) ) {
				zoomLayers( el );
			}

			if ( isSlide( fx ) && cfg.depth ) {
				[ el, next ].forEach( ( side ) => {
					setVar( side, '--rf-door-depth', `${ cfg.depth }vw` );
					layers( side );
				} );
			}
		} );

		const bodyBg = window.getComputedStyle( document.body ).backgroundColor;

		if ( bodyBg && ! /rgba\(0, 0, 0, 0\)|transparent/.test( bodyBg ) ) {
			setVar( root, '--rf-doors-body-bg', bodyBg );
		}

		/** Where each container sits in the page's flow (not sticking, turned or shifted), and where it leaves. */
		function measure() {
			const vh = window.innerHeight;
			const scroll = window.scrollY;

			items.forEach( ( { el, cfg } ) => {
				if ( cfg ) {
					// The room for standing still and for a longer effect: the next one comes that much later.
					el.style.setProperty( '--rf-door-room', `${ Math.round( ( ( cfg.hold || 0 ) + ( cfg.length || 1 ) - 1 ) * vh ) }px` );
				}
			} );
			root.classList.add( 'rf-doors-measure' );
			items.forEach( ( item ) => {
				const box = item.el.getBoundingClientRect();

				item.top = Math.round( box.top + scroll );
				item.height = box.height;
				item.width = box.width;
			} );
			root.classList.remove( 'rf-doors-measure' );
			items.forEach( ( item, i ) => {
				const tall = Math.max( 0, item.height - vh );
				const next = items[ i + 1 ];

				item.stick = Math.round( item.top + tall );
				item.end = next ? Math.max( item.stick + 1, next.top ) : item.stick + vh;
				item.start = Math.max( item.stick, item.end - ( ( item.cfg ? item.cfg.length || 1 : 1 ) * vh ) );
				item.el.style.setProperty( '--rf-door-top', `${ -Math.round( tall ) }px` );
				item.el.style.setProperty( '--rf-door-w', `${ item.width.toFixed( 1 ) }px` );
				item.el.style.setProperty( '--rf-door-r', `${ Math.ceil( Math.hypot( item.width, Math.min( vh, item.height ) ) / 2 ) }px` );
				item.el.setAttribute( 'data-rf-door-top', String( item.top ) );
				item.el.setAttribute( 'data-rf-door-start', String( Math.round( item.start ) ) );
			} );
			frame();
			document.dispatchEvent( new CustomEvent( 'refraction:doors:measured' ) );
		}

		function frame() {
			ticking = false;

			const vh = window.innerHeight;
			const y = window.scrollY;
			const xs = items.map( () => 0 );
			const ins = items.map( () => 0 );
			const shifts = items.map( () => null );
			let turning = -1; // A cube that turns: only its two sides are seen.

			items.forEach( ( item, i ) => {
				if ( ! item.cfg ) {
					return;
				}

				const fx = item.cfg.fx;
				const t = clamp( ( y - item.start ) / ( item.end - item.start ), 0, 1 );
				const p = EASE[ item.cfg.ease ] ? EASE[ item.cfg.ease ]( t ) : t;

				item.el.style.setProperty( '--rf-door-p', p.toFixed( 4 ) );
				item.el.classList.toggle( 'is-opening', t > 0 && t < 1 );
				item.el.classList.toggle( 'is-open', t >= 1 );

				if ( t >= 1 ) {
					return;
				}

				// The next one would still be rising from the bottom of the screen: it is held in place (behind, or beside
				// for a slide), or let up at the effect's own pace when it comes over this one.
				const next = items[ i + 1 ];
				const side = SIDE[ fx ] || 0;
				const away = next.top - clamp( y, item.stick, item.end );
				const rise = 'push' === fx ? ( 1 - p ) * vh : 0;

				// While this one is itself on its way in, the one waiting behind it goes along (one that will come from the
				// side waits off the screen).
				const [ x, up ] = shifts[ i ] || [ 0, 0 ];

				shifts[ i + 1 ] = [ side ? side * ( 1 - p ) * item.width : x, up + rise - away ];

				if ( 'cube' === fx && t > 0 ) {
					turning = i;
				}

				if ( isSlide( fx ) ) {
					xs[ i ] -= side * p;
					xs[ i + 1 ] += side * ( 1 - p );
				}

				if ( FOCUS.includes( fx ) ) {
					ins[ i + 1 ] = 1 - p;
				}
			} );

			items.forEach( ( item, i ) => {
				const { el } = item;
				const seen = Math.min( vh, item.height ) / 2;

				const shift = shifts[ i ] ? `${ shifts[ i ][ 0 ].toFixed( 1 ) }px ${ shifts[ i ][ 1 ].toFixed( 1 ) }px` : '';

				if ( el.style.translate !== shift ) {
					el.style.translate = shift;
				}

				el.classList.toggle( 'is-later', turning > -1 && i > turning + 1 );

				el.classList.toggle( 'is-arriving', ins[ i ] > 0 );
				el.style.setProperty( '--rf-door-x', xs[ i ].toFixed( 4 ) );
				el.style.setProperty( '--rf-door-in', ins[ i ].toFixed( 4 ) );
				// The middle of what is on the screen: its first screen as it comes, its last one as it leaves.
				el.style.setProperty( '--rf-door-oy', `${ ( ins[ i ] > 0 ? seen : item.height - seen ).toFixed( 1 ) }px` );
			} );
		}

		const onScroll = () => {
			if ( ! ticking ) {
				ticking = true;
				window.requestAnimationFrame( () => ticking && frame() );
			}
		};
		const listen = ( target, type, fn, options ) => {
			target.addEventListener( type, fn, options );
			undo.push( () => target.removeEventListener( type, fn, options ) );
		};

		undo.push( () => {
			ticking = false;
		} );
		measure();
		listen( window, 'scroll', onScroll, { passive: true } );
		listen( window, 'resize', measure );
		listen( window, 'load', measure );

		if ( 'ResizeObserver' in window ) {
			let alive = true;
			const watch = new ResizeObserver( () => window.requestAnimationFrame( () => alive && measure() ) );

			watch.observe( stage );
			undo.push( () => {
				alive = false;
				watch.disconnect();
			} );
		}

		return () => undo.splice( 0 ).reverse().forEach( ( fn ) => fn() );
	}

	window.refractionDoors = { mount, fromSettings };

	function init() {
		const pages = window.refractionPages;
		const found = new Set();

		document.querySelectorAll( '[data-rf-door]' ).forEach( ( el ) => {
			const stage = boxOf( el ).parentElement;

			// Top-level containers only, and not on a page shown as Pages Side By Side.
			if ( stage && stage.hasAttribute( 'data-refraction-type' ) && ! ( pages && stage.classList.contains( 'refraction-' + pages.id ) ) ) {
				found.add( stage );
			}
		} );

		const stops = Array.from( found ).map( ( stage ) => mount( stage, Array.from( stage.children ).filter( ( el ) => el.matches( '.refraction-element, .rf-grow-track' ) ).map( ( el ) => ( { el, cfg: fromAttribute( el ) } ) ) ) );

		// Turning reduced motion on: back to a plain page.
		reduce.addEventListener?.( 'change', () => reduce.matches && stops.splice( 0 ).forEach( ( stop ) => stop() ) );
	}

	// In the editor's preview nothing runs by itself.
	if ( reduce.matches || /[?&]refraction-preview=/.test( window.location.search ) ) {
		return;
	}

	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
}() );

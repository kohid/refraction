/**
 * Hover Motion (0.151.0): Advanced > Hover animation, played with animejs when the pointer comes onto an element (a
 * tap on touch screens). Elements are found by delegation, so it works for elements added later and in the editor's
 * preview, where the settings are read from the element's live settings (a newly chosen animation also plays once at
 * once). On the site they come from the element's data-settings. Nothing plays for visitors who ask for less motion.
 */
import { animate } from 'animejs/animation';
import { spring } from 'animejs/easings/spring';
import { stagger } from 'animejs/utils';

( function() {
	const reduced = window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' );

	if ( reduced && reduced.matches ) {
		return;
	}

	const editing = /[?&]refraction-preview=/.test( window.location.search );
	const PARTS = {
		button: '.refraction-button, .rfb-button, button',
		icon: '.refraction-icon, .refraction-icon-box-icon, .refraction-icon-list-icon, .refraction-social-icon, .rf-icon',
		image: 'img',
		title: '.refraction-heading-title, .refraction-icon-box-title, .refraction-image-box-title, h1, h2, h3, h4, h5, h6',
	};
	// "Auto": the first of these the element has, else the whole element.
	const AUTO = [ 'button', 'icon', 'image' ];
	const HOME = { translateX: 0, translateY: 0, scale: 1, scaleX: 1, scaleY: 1, rotate: 0, rotateX: 0, rotateY: 0 };

	/**
	 * The element's settings: live in the editor, from data-settings on the site.
	 * @param {HTMLElement} el The element.
	 */
	function settingsOf( el ) {
		if ( editing ) {
			try {
				const ed = window.parent.refraction;
				const container = ed.getContainer( el.getAttribute( 'data-id' ) );

				return container ? container.settings.toJSON() : {};
			} catch ( e ) {
				return {};
			}
		}

		try {
			return JSON.parse( el.getAttribute( 'data-settings' ) || '{}' ) || {};
		} catch ( e ) {
			return {};
		}
	}

	/**
	 * A part's own animation (0.152.0-foundation.7): its hover setting holds an animejs one, rendered as the class
	 * refraction-animation-rf-<effect> on the part (a button, an icon...). It plays on the part, with the usual feel.
	 * @param {HTMLElement} el The part.
	 */
	function partEffect( el ) {
		const found = ( el && el.className && el.className.toString().match( /(?:^|\s)refraction-animation-rf-([a-z]+)/ ) ) || null;

		return found ? found[ 1 ] : '';
	}

	function config( el ) {
		const own = partEffect( el );

		if ( own ) {
			return { effect: own, target: 'part', strength: 1, feel: 'spring', duration: 700, stagger: 0 };
		}

		const s = settingsOf( el );
		const effect = s.rf_hover_fx || '';

		if ( ! effect ) {
			return null;
		}

		const size = ( v, d ) => ( v && '' !== v.size && undefined !== v.size ? Number( v.size ) : d );

		return {
			effect,
			target: s.rf_hover_target || 'auto',
			strength: Math.max( 0.25, Math.min( 2, size( s.rf_hover_strength, 1 ) ) ),
			feel: s.rf_hover_feel || 'spring',
			duration: Math.max( 150, Math.min( 4000, Number( s.rf_hover_duration ) || 700 ) ),
			stagger: Math.max( 0, Math.min( 600, undefined === s.rf_hover_stagger || '' === s.rf_hover_stagger ? 60 : Number( s.rf_hover_stagger ) ) ),
		};
	}

	/**
	 * What moves: the chosen part (all of them, so an icon list's icons go one after another) or the element.
	 * @param {HTMLElement} el     The element.
	 * @param {string}      target Which part moves.
	 */
	function targets( el, target ) {
		// A part's own animation moves the part itself ("self" is the element's whole content, below).
		if ( 'part' === target ) {
			return [ el ];
		}

		// Only this element's own parts, not those of elements inside it with their own animation.
		const own = ( selector ) => Array.from( el.querySelectorAll( selector ) ).filter( ( node ) => {
			const owner = node.closest( '.refraction-element' );

			return owner === el || ! ( owner && owner.hasAttribute( 'data-rf-hover-own' ) );
		} );

		if ( PARTS[ target ] ) {
			const found = own( PARTS[ target ] );

			if ( found.length ) {
				return found;
			}
		}

		if ( 'auto' === target ) {
			for ( const name of AUTO ) {
				const found = own( PARTS[ name ] );

				if ( found.length ) {
					return found;
				}
			}
		}

		// The whole element: a widget's content, so its own position and transforms stay its own.
		return [ el.querySelector( ':scope > .refraction-widget-container' ) || ( el.classList.contains( 'refraction-widget' ) && el.firstElementChild ) || el ];
	}

	function ease( feel, duration ) {
		return {
			spring: spring( { bounce: 0.45, duration } ),
			smooth: 'outQuart',
			snappy: 'outExpo',
			elastic: 'outElastic(1, .45)',
		}[ feel ] || 'outQuart';
	}

	const running = new WeakMap();

	function stop( nodes ) {
		nodes.forEach( ( node ) => {
			const anim = running.get( node );

			if ( anim ) {
				anim.pause();
				running.delete( node );
			}
		} );
	}

	// Themes and widgets often ease every change of an element (transition: all, or transform): that would smooth each
	// frame animejs writes into a slow, late one. Transforms are taken out of the element's transitions; its colours,
	// backgrounds and shadows keep theirs.
	const MOVES = [ 'all', 'transform', 'translate', 'scale', 'rotate' ];
	const FADES = 'color, background-color, border-color, box-shadow, opacity, fill, stroke, filter, outline-color, text-decoration-color';

	function freeTransforms( nodes ) {
		nodes.forEach( ( node ) => {
			if ( node.rfHoverFree ) {
				return;
			}

			node.rfHoverFree = true;

			const props = getComputedStyle( node ).transitionProperty.split( ',' ).map( ( prop ) => prop.trim() );

			if ( props.some( ( prop ) => MOVES.includes( prop ) ) ) {
				const kept = props.includes( 'all' ) ? FADES : props.filter( ( prop ) => ! MOVES.includes( prop ) ).join( ', ' );

				node.style.transitionProperty = kept || 'none';
			}
		} );
	}

	function play( nodes, props, options ) {
		stop( nodes );
		freeTransforms( nodes );

		const anim = animate( nodes, { ...props, ...options } );

		nodes.forEach( ( node ) => running.set( node, anim ) );

		return anim;
	}

	/**
	 * Back to rest, with the element's feel.
	 * @param {HTMLElement[]} nodes What moves.
	 * @param {Object}        cfg   The element's settings.
	 */
	function home( nodes, cfg ) {
		play( nodes, HOME, { duration: cfg.duration, ease: ease( cfg.feel, cfg.duration ), delay: 0 } );
	}

	/**
	 * The animation when the pointer comes onto the element. k scales the amounts (Strength).
	 *
	 * @param {HTMLElement[]} nodes What moves.
	 * @param {Object}        cfg   The element's settings.
	 */
	function enter( nodes, cfg ) {
		const k = cfg.strength;
		const d = cfg.duration;
		const delay = nodes.length > 1 && cfg.stagger ? stagger( cfg.stagger ) : 0;
		const once = { duration: d, delay, ease: 'inOutSine' };
		const toward = { duration: d, delay, ease: ease( cfg.feel, d ) };

		switch ( cfg.effect ) {
			case 'lift':
				return play( nodes, { translateY: -8 * k, scale: 1 + ( 0.02 * k ) }, toward );
			case 'pop':
				return play( nodes, { scale: 1 + ( 0.08 * k ) }, toward );
			case 'press':
				return play( nodes, { scale: 1 - ( 0.06 * k ), translateY: 2 * k }, toward );
			case 'wobble':
				return play( nodes, { rotate: [ 0, -6 * k, 5 * k, -3 * k, 2 * k, 0 ] }, once );
			case 'jelly':
				return play( nodes, { scaleX: [ 1, 1 + ( 0.22 * k ), 1 - ( 0.12 * k ), 1 + ( 0.08 * k ), 1 - ( 0.04 * k ), 1 ], scaleY: [ 1, 1 - ( 0.18 * k ), 1 + ( 0.1 * k ), 1 - ( 0.06 * k ), 1 + ( 0.02 * k ), 1 ] }, once );
			case 'shake':
				return play( nodes, { translateX: [ 0, -6 * k, 6 * k, -4 * k, 4 * k, -2 * k, 0 ] }, once );
			case 'swing':
				nodes.forEach( ( node ) => {
					node.style.transformOrigin = 'top center';
				} );

				return play( nodes, { rotate: [ 0, 12 * k, -8 * k, 4 * k, -2 * k, 0 ] }, once );
			case 'tada':
				return play( nodes, { scale: [ 1, 1 - ( 0.08 * k ), 1 + ( 0.08 * k ), 1 + ( 0.08 * k ), 1 ], rotate: [ 0, -3 * k, 3 * k, -3 * k, 0 ] }, once );
			case 'heartbeat':
				return play( nodes, { scale: [ 1, 1 + ( 0.12 * k ), 1, 1 + ( 0.12 * k ), 1 ] }, once );
			case 'spin':
				return play( nodes, { rotate: [ 0, 360 ] }, { ...once, ease: 'inOutCubic' } );
			case 'flip':
				return play( nodes, { rotateY: [ 0, 360 ] }, { ...once, ease: 'inOutCubic' } );
			case 'pulse':
				return play( nodes, { scale: [ 1, 1 + ( 0.06 * k ) ] }, { duration: d / 2, delay, ease: 'inOutSine', loop: true, alternate: true } );
			case 'float':
				return play( nodes, { translateY: [ 0, -8 * k ] }, { duration: d, delay, ease: 'inOutSine', loop: true, alternate: true } );
		}

		return null;
	}

	/**
	 * Tilt: follows the pointer over the element.
	 * @param {HTMLElement}   el    The element.
	 * @param {HTMLElement[]} nodes What moves.
	 * @param {Object}        cfg   The element's settings.
	 * @param {PointerEvent}  event The pointer event.
	 */
	function tilt( el, nodes, cfg, event ) {
		const box = el.getBoundingClientRect();
		const x = ( ( event.clientX - box.left ) / box.width ) - 0.5;
		const y = ( ( event.clientY - box.top ) / box.height ) - 0.5;
		const max = 10 * cfg.strength;

		play( nodes, { rotateY: x * max * 2, rotateX: -y * max * 2, scale: 1 + ( 0.02 * cfg.strength ) }, { duration: 400, ease: 'outQuad' } );
	}

	const KEEP = [ 'lift', 'pop', 'press', 'tilt', 'pulse', 'float' ];
	const active = new Map();

	function start( el ) {
		if ( active.has( el ) ) {
			return;
		}

		const cfg = config( el );

		if ( ! cfg ) {
			return;
		}

		const nodes = targets( el, cfg.target );

		if ( 'tilt' === cfg.effect ) {
			nodes.forEach( ( node ) => {
				node.style.transformStyle = 'preserve-3d';
				node.parentElement.style.perspective = node.parentElement.style.perspective || '800px';
			} );
		}

		active.set( el, { cfg, nodes } );
		enter( nodes, cfg );
	}

	function end( el ) {
		const state = active.get( el );

		if ( ! state ) {
			return;
		}

		active.delete( el );

		// Effects that hold while the pointer stays go back; the others finish on their own.
		if ( KEEP.includes( state.cfg.effect ) ) {
			home( state.nodes, state.cfg );
		}
	}

	/**
	 * The elements with an animation that the pointer is over, innermost first.
	 * @param {Node} node Where the pointer is.
	 */
	function animated( node ) {
		const found = [];
		const part = node && node.closest ? node.closest( '[class*="refraction-animation-rf-"]' ) : null;

		if ( part && partEffect( part ) ) {
			found.push( part );
		}

		let el = node && node.closest ? node.closest( '.refraction-element' ) : null;

		while ( el ) {
			if ( editing ? config( el ) : el.hasAttribute( 'data-rf-hover-own' ) ) {
				found.push( el );
			}

			el = el.parentElement ? el.parentElement.closest( '.refraction-element' ) : null;
		}

		return found;
	}

	/**
	 * Marks the site's elements with an animation, so the pointer handlers find them quickly.
	 * @param {ParentNode} root Where to look (the page by default).
	 */
	function mark( root ) {
		( root || document ).querySelectorAll( '.refraction-element[data-settings*="rf_hover_fx"]' ).forEach( ( el ) => {
			if ( config( el ) ) {
				el.setAttribute( 'data-rf-hover-own', '' );
			}
		} );
	}

	document.addEventListener( 'pointerover', ( event ) => {
		if ( 'touch' === event.pointerType ) {
			return;
		}

		animated( event.target ).forEach( ( el ) => {
			if ( ! event.relatedTarget || ! el.contains( event.relatedTarget ) ) {
				start( el );
			}
		} );
	} );

	document.addEventListener( 'pointerout', ( event ) => {
		if ( 'touch' === event.pointerType ) {
			return;
		}

		animated( event.target ).forEach( ( el ) => {
			if ( ! event.relatedTarget || ! el.contains( event.relatedTarget ) ) {
				end( el );
			}
		} );
	} );

	document.addEventListener( 'pointermove', ( event ) => {
		active.forEach( ( state, el ) => {
			if ( 'tilt' === state.cfg.effect ) {
				tilt( el, state.nodes, state.cfg, event );
			}
		} );
	} );

	// A tap plays it, then it settles back.
	document.addEventListener( 'pointerdown', ( event ) => {
		if ( 'touch' !== event.pointerType ) {
			return;
		}

		animated( event.target ).forEach( ( el ) => {
			start( el );
			window.setTimeout( () => end( el ), 650 );
		} );
	}, { passive: true } );

	/** Editor: a newly chosen animation (or a change to it) plays once on the element at once. */
	function watchEditor() {
		const fe = window.refractionFrontend;

		if ( ! fe || ! fe.hooks ) {
			window.setTimeout( watchEditor, 150 );
			return;
		}

		const watch = ( el ) => {
			try {
				const container = window.parent.refraction.getContainer( el.getAttribute( 'data-id' ) );

				if ( ! container || container.settings.rfHoverWatched ) {
					return;
				}

				container.settings.rfHoverWatched = true;
				container.settings.on( 'change', ( model ) => {
					const changed = Object.keys( model.changed || {} );

					// A part's hover setting: the element is drawn again, then its parts with an animejs one play once.
					if ( changed.some( ( key ) => -1 !== key.indexOf( 'hover_animation' ) && 0 === String( model.changed[ key ] || '' ).indexOf( 'rf-' ) ) ) {
						window.setTimeout( () => {
							const drawn = document.querySelector( `.refraction-element[data-id="${ el.getAttribute( 'data-id' ) }"]` );

							( drawn ? drawn.querySelectorAll( '[class*="refraction-animation-rf-"]' ) : [] ).forEach( ( part ) => {
								active.delete( part );
								start( part );
								window.setTimeout( () => end( part ), 900 );
							} );
						}, 700 );
					}

					if ( ! changed.some( ( key ) => 0 === key.indexOf( 'rf_hover_' ) ) ) {
						return;
					}

					const now = document.querySelector( `.refraction-element[data-id="${ el.getAttribute( 'data-id' ) }"]` );

					if ( now ) {
						active.delete( now );
						start( now );
						window.setTimeout( () => end( now ), 900 );
					}
				} );
			} catch ( e ) {}
		};

		// The elements already drawn (their "ready" has passed), and those drawn from now on.
		document.querySelectorAll( '.refraction-element[data-id]' ).forEach( watch );
		fe.hooks.addAction( 'frontend/element_ready/global', ( $scope ) => $scope && $scope[ 0 ] && watch( $scope[ 0 ] ) );
	}

	if ( editing ) {
		watchEditor();
	} else if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', () => mark() );
	} else {
		mark();
	}

	window.refractionHoverMotion = { mark };
}() );

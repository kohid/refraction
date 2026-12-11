/**
 * Floating (0.178.0): Style > Floating on every widget and container.
 *
 * Each floating element runs an endless animejs loop of one turn (t from 0 to 1), drawn as a path (up and down, side
 * to side, a figure of eight, small circles), a breath (its size) or a rock (its turn), and written to --rf-fl-x,
 * --rf-fl-y, --rf-fl-r and --rf-fl-s, which the class rf-fl puts into `translate`, `rotate` and `scale`. So the
 * element's own Transform and a reveal (both `transform`) still apply, and Scrolling Effects add their values to these.
 *
 * It floats always, while the pointer is on it (a tap starts it on touch screens; a tap elsewhere stops it), while it
 * is active (it or the item it sits in is the open tab, the current slide or page, a chosen option) or once clicked or
 * tapped (again to stop). Starting and stopping ease the float in and out. Off screen it holds still. Nothing floats
 * for visitors who ask for less motion.
 *
 * On the site the settings come from the element's data-settings; in the editor's preview from its live settings, and
 * a change starts it again at once.
 */
import { animate } from 'animejs/animation';

( function() {
	const reduced = window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' );

	if ( reduced && reduced.matches ) {
		return;
	}

	const editing = /[?&]refraction-preview=/.test( window.location.search );

	const PATHS = {
		bob: ( a ) => [ 0, Math.sin( a ) ],
		sway: ( a ) => [ Math.sin( a ), 0 ],
		drift: ( a ) => [ Math.sin( a ), Math.sin( 2 * a ) * 0.5 ],
		orbit: ( a ) => [ Math.cos( a ) * 0.8, Math.sin( a ) * 0.8 ],
		breathe: () => [ 0, 0 ],
		rock: () => [ 0, 0 ],
	};
	const STATES = [ 'always', 'hover', 'active', 'selected' ];

	// What "active" means: the element, or something it sits in, marked as the open, current or chosen one.
	const ACTIVE = [
		'.is-active', '.e-active', '.is-current', '.is-selected', '.is-open', '.current-menu-item',
		'.swiper-slide-active', '[aria-selected="true"]', '[aria-expanded="true"]', '[aria-pressed="true"]',
		'[aria-current]:not([aria-current="false"])',
	].join( ', ' );

	const floats = new Map();

	// A fixed spread from 0 to 1 for the element at index i: the same on every load and in the editor.
	const spread = ( i, k ) => ( ( i + 1 ) * k ) % 1;

	function injectStyle() {
		if ( document.getElementById( 'rf-fl-style' ) ) {
			return;
		}

		const style = document.createElement( 'style' );
		style.id = 'rf-fl-style';
		style.textContent = '.rf-fl{translate:var(--rf-fl-x,0px) var(--rf-fl-y,0px);rotate:var(--rf-fl-r,0deg);scale:var(--rf-fl-s,1)}';
		document.head.appendChild( style );
	}

	/**
	 * The element's settings: live in the editor, from data-settings on the site.
	 * @param {HTMLElement} el The element.
	 */
	function settingsOf( el ) {
		if ( editing ) {
			try {
				const container = window.parent.refraction.getContainer( el.getAttribute( 'data-id' ) );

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

	function config( el ) {
		const s = settingsOf( el );

		if ( ! s.rf_float || ! PATHS[ s.rf_float ] ) {
			return null;
		}

		const num = ( v, d, lo, hi ) => {
			const n = Number( v && 'object' === typeof v ? v.size : v );

			return Math.max( lo, Math.min( hi, Number.isFinite( n ) && '' !== v?.size && '' !== v && null !== v ? n : d ) );
		};
		const tilt = num( s.rf_float_tilt, 0, 0, 45 );

		return {
			motion: s.rf_float,
			when: STATES.includes( s.rf_float_when ) ? s.rf_float_when : 'always',
			distance: num( s.rf_float_distance, 10, 0, 200 ),
			grow: num( s.rf_float_grow, 4, 0, 50 ) / 100,
			tilt: 'rock' === s.rf_float && ! tilt ? 4 : tilt,
			duration: num( s.rf_float_duration, 4, 0.5, 60 ) * 1000,
			outOfStep: 'yes' === ( s.rf_float_out_of_step ?? 'yes' ),
		};
	}

	function draw( f ) {
		const { cfg, el } = f;
		const a = 2 * Math.PI * ( f.state.t + f.phase );
		const [ x, y ] = PATHS[ cfg.motion ]( a );
		const k = f.amp.k;
		const turn = 'rock' === cfg.motion ? Math.sin( a ) : Math.cos( a );

		el.style.setProperty( '--rf-fl-x', ( x * cfg.distance * k ).toFixed( 2 ) + 'px' );
		el.style.setProperty( '--rf-fl-y', ( y * cfg.distance * k ).toFixed( 2 ) + 'px' );
		el.style.setProperty( '--rf-fl-r', ( turn * cfg.tilt * k ).toFixed( 3 ) + 'deg' );
		el.style.setProperty( '--rf-fl-s', 'breathe' === cfg.motion ? ( 1 + ( ( 0.5 - ( 0.5 * Math.cos( a ) ) ) * cfg.grow * k ) ).toFixed( 4 ) : '1' );
	}

	/**
	 * Eases the float in (on) or out (off); the loop runs only while it shows.
	 * @param {Object}  f  The floating element.
	 * @param {boolean} on Whether it floats now.
	 */
	function setOn( f, on ) {
		if ( f.on === on ) {
			return;
		}

		f.on = on;
		f.el.classList.toggle( 'rf-fl-on', on );

		if ( f.ease ) {
			f.ease.pause();
		}

		if ( on && ! f.offScreen ) {
			f.loop.play();
		}

		f.ease = animate( f.amp, {
			k: on ? 1 : 0,
			duration: on ? 600 : 700,
			ease: on ? 'inOutSine' : 'outSine',
			onUpdate: () => draw( f ),
			onComplete: () => {
				if ( ! f.on ) {
					f.loop.pause();
				}
			},
		} );
	}

	function isActive( el ) {
		try {
			return !! ( el.closest( ACTIVE ) || el.querySelector( 'input:checked, [aria-current="page"]' ) );
		} catch ( e ) {
			return false;
		}
	}

	function stop( el ) {
		const f = floats.get( el );

		if ( ! f ) {
			return;
		}

		f.loop.pause();

		if ( f.ease ) {
			f.ease.pause();
		}

		[ '--rf-fl-x', '--rf-fl-y', '--rf-fl-r', '--rf-fl-s' ].forEach( ( p ) => el.style.removeProperty( p ) );
		el.classList.remove( 'rf-fl', 'rf-fl-on', 'rf-fl-selected' );
		viewport.unobserve( el );
		floats.delete( el );
	}

	const viewport = 'IntersectionObserver' in window
		? new window.IntersectionObserver( ( entries ) => entries.forEach( ( entry ) => {
			const f = floats.get( entry.target );

			if ( f ) {
				f.offScreen = ! entry.isIntersecting;

				if ( f.offScreen ) {
					f.loop.pause();
				} else if ( f.on ) {
					f.loop.play();
				}
			}
		} ), { rootMargin: '80px' } )
		: { observe() {}, unobserve() {} };

	/**
	 * Starts (or starts again, after a change) the element's floating, or stops it when it has none.
	 * @param {HTMLElement} el The element.
	 */
	function setup( el ) {
		if ( ! el || ! el.classList || ! el.classList.contains( 'refraction-element' ) ) {
			return;
		}

		stop( el );

		const cfg = config( el );

		if ( ! cfg ) {
			return;
		}

		injectStyle();

		const index = Array.from( document.querySelectorAll( '.rf-fl' ) ).length;
		const state = { t: 0 };
		const f = { el, cfg, state, amp: { k: 0 }, on: false, offScreen: false, phase: cfg.outOfStep ? spread( index, 0.381966 ) : 0 };

		f.loop = animate( state, { t: 1, duration: cfg.duration, ease: 'linear', loop: true, autoplay: false, onUpdate: () => draw( f ) } );
		floats.set( el, f );
		el.classList.add( 'rf-fl' );
		draw( f );
		viewport.observe( el );
		refresh( f );

		if ( 'active' === cfg.when ) {
			watchActive();
		}
	}

	/**
	 * Whether the element should float now, for its "Floats" choice.
	 * @param {Object} f The floating element.
	 */
	function refresh( f ) {
		switch ( f.cfg.when ) {
			case 'always':
				setOn( f, true );
				break;
			case 'active':
				setOn( f, isActive( f.el ) );
				break;
			case 'selected':
				setOn( f, f.el.classList.contains( 'rf-fl-selected' ) );
				break;
			default:
				setOn( f, !! f.hovered );
		}
	}

	// ---------------------------------------------------------------- the states

	/**
	 * The floating elements the event happened in (an element inside another floats with it).
	 * @param {EventTarget} target Where the event happened.
	 */
	function floatingAround( target ) {
		const found = [];
		let el = target && target.closest ? target.closest( '.rf-fl' ) : null;

		while ( el ) {
			if ( floats.has( el ) ) {
				found.push( floats.get( el ) );
			}

			el = el.parentElement ? el.parentElement.closest( '.rf-fl' ) : null;
		}

		return found;
	}

	document.addEventListener( 'pointerover', ( event ) => {
		if ( 'touch' === event.pointerType ) {
			return;
		}

		floatingAround( event.target ).forEach( ( f ) => {
			if ( 'hover' === f.cfg.when && ( ! event.relatedTarget || ! f.el.contains( event.relatedTarget ) ) ) {
				f.hovered = true;
				refresh( f );
			}
		} );
	} );

	document.addEventListener( 'pointerout', ( event ) => {
		if ( 'touch' === event.pointerType ) {
			return;
		}

		floatingAround( event.target ).forEach( ( f ) => {
			if ( 'hover' === f.cfg.when && ( ! event.relatedTarget || ! f.el.contains( event.relatedTarget ) ) ) {
				f.hovered = false;
				refresh( f );
			}
		} );
	} );

	// Touch: a tap on an element that floats while hovered starts it; a tap anywhere else stops it.
	document.addEventListener( 'pointerdown', ( event ) => {
		if ( 'touch' !== event.pointerType ) {
			return;
		}

		const tapped = floatingAround( event.target );

		floats.forEach( ( f ) => {
			if ( 'hover' === f.cfg.when ) {
				f.hovered = tapped.includes( f );
				refresh( f );
			}
		} );
	}, { passive: true } );

	document.addEventListener( 'click', ( event ) => {
		floatingAround( event.target ).forEach( ( f ) => {
			if ( 'selected' === f.cfg.when ) {
				f.el.classList.toggle( 'rf-fl-selected' );
				refresh( f );
			}
		} );
	} );

	let activeWatch = null;
	let activeFrame = 0;

	/** "While it is active": looked at again whenever something on the page becomes open, current or chosen. */
	function watchActive() {
		if ( activeWatch || ! window.MutationObserver ) {
			return;
		}

		const again = () => {
			if ( activeFrame ) {
				return;
			}

			activeFrame = window.requestAnimationFrame( () => {
				activeFrame = 0;
				floats.forEach( ( f ) => 'active' === f.cfg.when && refresh( f ) );
			} );
		};

		activeWatch = new window.MutationObserver( again );
		activeWatch.observe( document.body, { attributes: true, subtree: true, attributeFilter: [ 'class', 'aria-selected', 'aria-current', 'aria-expanded', 'aria-pressed' ] } );
		document.addEventListener( 'change', again, true );
	}

	// ---------------------------------------------------------------- start

	function scan( root ) {
		( root || document ).querySelectorAll( '.refraction-element[data-settings*="rf_float"]' ).forEach( setup );
	}

	/** Elements drawn later (a popup, the editor): their floating starts when they are ready. */
	function onReady() {
		const fe = window.refractionFrontend;

		if ( ! fe || ! fe.hooks ) {
			window.setTimeout( onReady, 150 );
			return;
		}

		fe.hooks.addAction( 'frontend/element_ready/global', ( $scope ) => {
			const el = $scope && $scope[ 0 ];

			if ( ! el ) {
				return;
			}

			// Elements removed from the page stop.
			floats.forEach( ( f, node ) => ! node.isConnected && stop( node ) );

			if ( editing ) {
				watchEditor( el );
				setup( el );
			} else if ( ( el.getAttribute( 'data-settings' ) || '' ).indexOf( 'rf_float' ) > -1 ) {
				setup( el );
			}
		} );
	}

	/**
	 * Editor: a change to a Floating setting (the panel, undo, redo) starts the float again at once.
	 * @param {HTMLElement} el The element.
	 */
	function watchEditor( el ) {
		try {
			const container = window.parent.refraction.getContainer( el.getAttribute( 'data-id' ) );

			if ( ! container || container.settings.rfFloatWatched ) {
				return;
			}

			container.settings.rfFloatWatched = true;
			container.settings.on( 'change', ( model ) => {
				if ( ! Object.keys( model.changed || {} ).some( ( key ) => 0 === key.indexOf( 'rf_float' ) ) ) {
					return;
				}

				const now = document.querySelector( `.refraction-element[data-id="${ el.getAttribute( 'data-id' ) }"]` );

				if ( now ) {
					setup( now );
				}
			} );
		} catch ( e ) {}
	}

	const start = () => {
		if ( editing ) {
			document.querySelectorAll( '.refraction-element[data-id]' ).forEach( ( el ) => {
				watchEditor( el );
				setup( el );
			} );
		} else {
			scan();
		}

		onReady();
	};

	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', start );
	} else {
		start();
	}

	window.refractionFloating = { setup, scan };
}() );

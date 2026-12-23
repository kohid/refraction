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
 *
 * 0.180.0: Each At Its Own Speed (each float takes 0.82x to 1.18x the time), Stop Floating Under The Mouse (it holds
 * still while pointed at), and the main container's Edge: an element never floats nearer the edges of the outermost
 * container it sits in than its Edge (20px on each side unless changed, per screen size). The float's reach towards an
 * edge is scaled down to the room left there, so it stays smooth.
 */
import { animate } from 'animejs/animation';

( function() {
	const reduced = window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' );
	// Nothing floats for visitors who ask for less motion; the Edge still keeps positioned elements inside.
	const still = !! ( reduced && reduced.matches );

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
		style.textContent = '.rf-edge{translate:var(--rf-edge-x,0px) var(--rf-edge-y,0px)}' +
			'.rf-fl{translate:calc(var(--rf-fl-x,0px) + var(--rf-edge-x,0px)) calc(var(--rf-fl-y,0px) + var(--rf-edge-y,0px));rotate:var(--rf-fl-r,0deg);scale:var(--rf-fl-s,1)}';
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

	// Most elements do not float. Editor: asked first, so their settings are not all copied to find that out.
	function mayFloat( el ) {
		if ( ! editing ) {
			return true;
		}

		try {
			return !! window.parent.refraction.getContainer( el.getAttribute( 'data-id' ) )?.settings.get( 'rf_float' );
		} catch ( e ) {
			return false;
		}
	}

	function config( el ) {
		const s = mayFloat( el ) ? settingsOf( el ) : {};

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
			ownSpeed: 'yes' === ( s.rf_float_own_speed ?? 'yes' ),
			// Not for "while the pointer is on it" or "once clicked": those start under the mouse.
			pauseHover: [ 'always', 'active' ].includes( s.rf_float_when || 'always' ) && 'yes' === ( s.rf_float_pause_hover ?? 'yes' ),
		};
	}

	// ---------------------------------------------------------------- the main container's Edge

	const SIDES = [ 'top', 'right', 'bottom', 'left' ];
	const EDGE = 'rf_float_edge';

	/**
	 * The outermost container the element sits in (none for a main container itself).
	 * @param {HTMLElement} el The element.
	 */
	function mainOf( el ) {
		let main = null;
		let node = el.parentElement;

		while ( node ) {
			node = node.closest( '.e-con, .refraction-section' );

			if ( node ) {
				main = node;
				node = node.parentElement;
			}
		}

		return main;
	}

	/**
	 * The main container's Edge for the screen size shown, in px: [ top, right, bottom, left ], 20 each unless changed.
	 * @param {HTMLElement} main The main container.
	 */
	function edgeOf( main ) {
		let settings = {};

		if ( editing ) {
			settings = settingsOf( main );
		} else {
			try {
				const saved = JSON.parse( main.getAttribute( 'data-rf-fl-edge' ) || '{}' ) || {};

				// Limit On per screen size: { '': 'all', _mobile: 'none', ... }.
				Object.keys( saved.sides || {} ).forEach( ( suffix ) => settings[ EDGE + '_sides' + suffix ] = saved.sides[ suffix ] );
				delete saved.sides;

				Object.keys( saved ).forEach( ( suffix ) => {
					settings[ EDGE + suffix ] = {};
					SIDES.forEach( ( side, i ) => settings[ EDGE + suffix ][ side ] = null === saved[ suffix ][ i ] ? '' : saved[ suffix ][ i ] );
				} );
			} catch ( e ) {}

			if ( ! settings[ EDGE ] ) {
				settings[ EDGE ] = { top: 20, right: 20, bottom: 20, left: 20 };
			}
		}

		// "Limit On" for the screen size shown (0.184.0; a size left empty takes the next larger one's): None (the
		// default: no limit on any side, null), all sides, or one of them (the others have no limit).
		let limit;

		try {
			limit = window.refractionFrontend.utils.controls.getResponsiveControlValue( settings, EDGE + '_sides' );
		} catch ( e ) {
			limit = settings[ EDGE + '_sides' ];
		}

		if ( 'all' !== limit && ! SIDES.includes( limit ) ) {
			return [ null, null, null, null ];
		}

		return SIDES.map( ( side ) => {
			let v;

			if ( 'all' !== limit && limit !== side ) {
				return null;
			}

			try {
				v = window.refractionFrontend.utils.controls.getResponsiveControlValue( settings, EDGE, side );
			} catch ( e ) {
				v = settings[ EDGE ] ? settings[ EDGE ][ side ] : '';
			}

			const n = parseFloat( v );

			return Number.isFinite( n ) ? Math.max( 0, n ) : 20;
		} );
	}

	/**
	 * The room the element has to float towards each edge: the main container's box less its Edge, around where the
	 * element rests (its box less the float drawn now).
	 * @param {Object} f The floating element.
	 */
	function measure( f ) {
		const main = mainOf( f.el );

		if ( ! main ) {
			f.room = null;
			return;
		}

		const r = f.el.getBoundingClientRect();

		// Hidden for now (a closed tab, a popup): measured again when it comes into view.
		if ( ! r.width && ! r.height ) {
			f.room = null;
			return;
		}

		const [ top, right, bottom, left ] = edgeOf( main );
		const box = main.getBoundingClientRect();
		const x = f.cur ? f.cur.x : 0;
		const y = f.cur ? f.cur.y : 0;
		const room = ( edge, gap ) => ( null === edge ? Infinity : Math.max( 0, gap - edge ) );

		f.room = {
			left: room( left, r.left - x - box.left ),
			right: room( right, box.right - ( r.right - x ) ),
			top: room( top, r.top - y - box.top ),
			bottom: room( bottom, box.bottom - ( r.bottom - y ) ),
		};
	}

	// ---------------------------------------------------------------- positioned elements (0.181.0)

	/**
	 * How far a box must move to sit inside its main container's Edge, on the limited sides: { dx, dy }. A box wider
	 * (or taller) than the room keeps its left (top) edge inside.
	 * @param {HTMLElement} main The main container.
	 * @param {Object}      r    The box (left, top, right, bottom) where it would be.
	 */
	function correction( main, r ) {
		const [ top, right, bottom, left ] = edgeOf( main );
		const box = main.getBoundingClientRect();
		const axis = ( lo, hi, min, max ) => {
			if ( null !== min && lo < min ) {
				return min - lo;
			}

			if ( null !== max && hi > max ) {
				const d = max - hi;

				return null !== min ? Math.max( d, min - lo ) : d;
			}

			return 0;
		};

		return {
			dx: axis( r.left, r.right, null === left ? null : box.left + left, null === right ? null : box.right - right ),
			dy: axis( r.top, r.bottom, null === top ? null : box.top + top, null === bottom ? null : box.bottom - bottom ),
		};
	}

	const held = new Set();

	/**
	 * Keeps every Absolute element inside its main container's Edge: an offset typed in, saved before, or one that a
	 * smaller screen pushes out. The move is a `translate` (--rf-edge-x / -y), so its own offsets stay as saved.
	 */
	function keepInside() {
		// Widgets carry the class; a container set to Absolute only its `position` (through --position).
		const inner = Array.from( document.querySelectorAll( '.e-con.e-child' ) ).filter( ( el ) => 'absolute' === getComputedStyle( el ).position );

		Array.from( document.querySelectorAll( '.refraction-element.refraction-absolute' ) ).concat( inner ).forEach( ( el ) => {
			// Floating Container items have their own canvas and "Past The Edges".
			const own = el.parentElement && el.parentElement.classList.contains( 'rf-fc' );
			const main = held.has( el ) || own ? null : mainOf( el );
			const old = { x: parseFloat( el.style.getPropertyValue( '--rf-edge-x' ) ) || 0, y: parseFloat( el.style.getPropertyValue( '--rf-edge-y' ) ) || 0 };
			let move = { dx: 0, dy: 0 };

			if ( main ) {
				const r = el.getBoundingClientRect();
				const f = floats.get( el );
				const fx = ( f && f.cur ? f.cur.x : 0 ) + old.x;
				const fy = ( f && f.cur ? f.cur.y : 0 ) + old.y;

				if ( r.width || r.height ) {
					move = correction( main, { left: r.left - fx, right: r.right - fx, top: r.top - fy, bottom: r.bottom - fy } );
				}
			}

			if ( Math.abs( move.dx - old.x ) < 0.5 && Math.abs( move.dy - old.y ) < 0.5 ) {
				return;
			}

			if ( move.dx || move.dy ) {
				injectStyle();
				el.style.setProperty( '--rf-edge-x', move.dx.toFixed( 1 ) + 'px' );
				el.style.setProperty( '--rf-edge-y', move.dy.toFixed( 1 ) + 'px' );
				el.classList.add( 'rf-edge' );
			} else {
				el.style.removeProperty( '--rf-edge-x' );
				el.style.removeProperty( '--rf-edge-y' );
				el.classList.remove( 'rf-edge' );
			}

			if ( floats.has( el ) ) {
				measure( floats.get( el ) );
			}
		} );
	}

	/**
	 * Editor: a dragged Absolute element stops at its main container's Edge (the position jQuery UI is about to set
	 * is moved back inside), so the offsets saved at the drop are inside too.
	 * @param {HTMLElement} el       The dragged element.
	 * @param {Object}      position { left, top }, changed in place.
	 */
	function limitDrag( el, position ) {
		const main = mainOf( el );

		if ( ! main ) {
			return;
		}

		const cs = getComputedStyle( el );
		const r = el.getBoundingClientRect();
		const dx = position.left - ( parseFloat( el.style.left || cs.left ) || 0 );
		const dy = position.top - ( parseFloat( el.style.top || cs.top ) || 0 );
		const f = floats.get( el );
		const fx = f && f.cur ? f.cur.x : 0;
		const fy = f && f.cur ? f.cur.y : 0;
		const move = correction( main, { left: r.left - fx + dx, right: r.right - fx + dx, top: r.top - fy + dy, bottom: r.bottom - fy + dy } );

		position.left += move.dx;
		position.top += move.dy;
	}

	/**
	 * While dragged, the element shows where the pointer puts it (no correction of its own).
	 * @param {HTMLElement} el The element.
	 * @param {boolean}     on Dragged now.
	 */
	function dragging( el, on ) {
		if ( on ) {
			held.add( el );
		} else {
			held.delete( el );
		}

		keepInside();
	}

	/**
	 * The float's reach on one axis, scaled down on the side where there is less room than the distance.
	 * @param {number} v    The offset, from -distance to distance.
	 * @param {number} d    The distance.
	 * @param {number} less The room on the negative side.
	 * @param {number} more The room on the positive side.
	 */
	const reach = ( v, d, less, more ) => v * Math.min( 1, ( v > 0 ? more : less ) / ( d || 1 ) );

	function draw( f ) {
		const { cfg, el } = f;
		const a = 2 * Math.PI * ( f.state.t + f.phase );
		const [ x, y ] = PATHS[ cfg.motion ]( a );
		const k = f.amp.k;
		const turn = 'rock' === cfg.motion ? Math.sin( a ) : Math.cos( a );
		let dx = x * cfg.distance * k;
		let dy = y * cfg.distance * k;

		if ( f.room ) {
			dx = reach( dx, cfg.distance, f.room.left, f.room.right );
			dy = reach( dy, cfg.distance, f.room.top, f.room.bottom );
		}

		f.cur = { x: dx, y: dy };
		el.style.setProperty( '--rf-fl-x', dx.toFixed( 2 ) + 'px' );
		el.style.setProperty( '--rf-fl-y', dy.toFixed( 2 ) + 'px' );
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

		if ( on && canRun( f ) ) {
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

	// Off screen or held under the mouse, the loop waits.
	const canRun = ( f ) => ! f.offScreen && ! f.paused;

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
					return;
				}

				measure( f );

				if ( f.on && canRun( f ) ) {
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

		const cfg = still ? null : config( el );

		if ( ! cfg ) {
			return;
		}

		injectStyle();

		const index = Array.from( document.querySelectorAll( '.rf-fl' ) ).length;
		const state = { t: 0 };
		const f = { el, cfg, state, amp: { k: 0 }, on: false, offScreen: false, phase: cfg.outOfStep ? spread( index, 0.381966 ) : 0 };

		const duration = cfg.ownSpeed ? cfg.duration * ( 0.82 + ( 0.36 * spread( index, 0.618034 ) ) ) : cfg.duration;

		f.loop = animate( state, { t: 1, duration, ease: 'linear', loop: true, autoplay: false, onUpdate: () => draw( f ) } );
		floats.set( el, f );
		el.classList.add( 'rf-fl' );
		measure( f );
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
			if ( event.relatedTarget && f.el.contains( event.relatedTarget ) ) {
				return;
			}

			if ( 'hover' === f.cfg.when ) {
				f.hovered = true;
				refresh( f );
			} else if ( f.cfg.pauseHover && 'mouse' === event.pointerType ) {
				f.paused = true;
				f.loop.pause();
			}
		} );
	} );

	document.addEventListener( 'pointerout', ( event ) => {
		if ( 'touch' === event.pointerType ) {
			return;
		}

		floatingAround( event.target ).forEach( ( f ) => {
			if ( event.relatedTarget && f.el.contains( event.relatedTarget ) ) {
				return;
			}

			if ( 'hover' === f.cfg.when ) {
				f.hovered = false;
				refresh( f );
			} else if ( f.paused ) {
				f.paused = false;

				if ( f.on && canRun( f ) ) {
					f.loop.play();
				}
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
			soon();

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
				const keys = Object.keys( model.changed || {} );

				if ( ! keys.some( ( key ) => 0 === key.indexOf( 'rf_float' ) ) ) {
					return;
				}

				if ( keys.some( ( key ) => 0 === key.indexOf( EDGE ) ) ) {
					remeasure();
				}

				if ( ! keys.some( ( key ) => 0 === key.indexOf( 'rf_float' ) && 0 !== key.indexOf( EDGE ) ) ) {
					return;
				}

				const now = document.querySelector( `.refraction-element[data-id="${ el.getAttribute( 'data-id' ) }"]` );

				if ( now ) {
					setup( now );
				}
			} );
		} catch ( e ) {}
	}

	/** The room again, after the layout changed (a resize, a phone view, pictures loaded, an Edge changed). */
	function remeasure() {
		keepInside();
		floats.forEach( ( f ) => {
			measure( f );
			draw( f );
		} );
	}

	let resizeTimer = 0;
	let keepFrame = 0;

	/** Runs keepInside() once, after the elements drawn in this frame. */
	function soon() {
		if ( ! keepFrame ) {
			keepFrame = window.requestAnimationFrame( () => {
				keepFrame = 0;
				keepInside();
			} );
		}
	}

	window.addEventListener( 'resize', () => {
		window.clearTimeout( resizeTimer );
		resizeTimer = window.setTimeout( remeasure, 150 );
	} );
	window.addEventListener( 'load', remeasure );

	if ( document.fonts && document.fonts.ready ) {
		document.fonts.ready.then( remeasure );
	}

	// Edit Mode: offsets, sizes and the Edge change without a new render; looked at again a few times a second.
	if ( editing ) {
		window.setInterval( () => {
			// Not while the page is still being built behind the loading screen: every look lays the whole page out again.
			if ( window.parent.refraction?.loaded ) {
				keepInside();
			}
		}, 400 );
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

		keepInside();
		onReady();
	};

	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', start );
	} else {
		start();
	}

	window.refractionFloating = { setup, scan, remeasure, keepInside, limitDrag, dragging };
}() );

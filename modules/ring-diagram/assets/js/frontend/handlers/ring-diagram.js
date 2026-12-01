import Base from 'refraction-frontend/handlers/base';
// The shared animejs (window.refractionVendors.anime, the `refraction-anime` script the widget depends on).
import { animate, svg, utils, stagger } from 'animejs';

const TURN_TO = { top: -90, right: 0, bottom: 90, left: 180 };

/**
 * Ring Carousel: the hub shows the current point's container, and the points around the ring (buttons) choose it.
 * Carousel settings: the point to start at, playing by itself (paused while pointed at, focused, off screen or in a
 * hidden tab; never in the editor or for visitors who ask for less motion), how the content changes, turning the ring
 * so the current point comes to one side, arrows, keys and swipes. Also the entrance (Style > Reveal animation) and
 * the light on a point's arc while it is pointed at. The places come from CSS, so nothing here is needed to see the
 * widget. In the editor the point chosen in the panel is shown.
 */
export default class RingDiagram extends Base {
	getDefaultSettings() {
		return { selectors: { root: '.rf-rd' } };
	}

	getDefaultElements() {
		return { root: this.$element[ 0 ].querySelector( this.getSettings( 'selectors.root' ) ) };
	}

	/**
	 * This widget's own parts (never those of a Ring Carousel inside one of its containers).
	 * @param {string} selector A selector.
	 */
	own( selector ) {
		const root = this.elements.root;

		return root ? Array.from( root.querySelectorAll( selector ) ).filter( ( el ) => el.closest( '.rf-rd' ) === root ) : [];
	}

	reduced() {
		return !! ( window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches );
	}

	/** True when this screen size shows the points as a list (Arrangement). */
	isList() {
		return '1' === getComputedStyle( this.elements.root ).getPropertyValue( '--rf-rd-list' ).trim();
	}

	options() {
		const s = this.getElementSettings();
		const num = ( value, fallback, min, max ) => Math.max( min, Math.min( max, Number( value ) || fallback ) );

		return {
			intro: [ 'draw', 'grow' ].includes( s.intro ) ? s.intro : 'none',
			repeat: 'every' === s.intro_repeat,
			duration: num( s.intro_duration, 1400, 400, 5000 ),
			light: 'yes' === ( s.hover_light ?? 'yes' ),
			start: Math.max( 0, ( parseInt( s.start_at, 10 ) || 1 ) - 1 ),
			autoplay: 'yes' === s.autoplay,
			interval: num( s.interval, 4000, 1500, 20000 ),
			pauseHover: 'yes' === ( s.pause_hover ?? 'yes' ),
			effect: [ 'fade', 'slide', 'zoom', 'none' ].includes( s.effect ) ? s.effect : 'fade',
			speed: num( s.speed, 600, 100, 3000 ),
			turn: Object.prototype.hasOwnProperty.call( TURN_TO, s.turn ) ? s.turn : '',
			picEffect: [ 'fade', 'zoom', 'slide', 'blur', 'none' ].includes( s.hub_pic_effect ) ? s.hub_pic_effect : 'fade',
			picSpeed: num( s.hub_pic_speed, 700, 100, 3000 ),
		};
	}

	onInit() {
		super.onInit();

		if ( ! this.elements.root ) {
			return;
		}

		this.collect();
		this.turnNow = 0;

		const first = this.isEdit ? this.editIndex() : this.options().start;

		this.current = -1;
		this.activate( first, { instant: true } );
		this.bind();

		if ( this.isEdit ) {
			this.watchEditor();
		} else {
			this.armIntro();
			this.armAutoplay();
		}
	}

	collect() {
		this.ringPaths = this.own( '.rf-rd__track, .rf-rd__arc' );
		this.arcs = this.own( '.rf-rd__arc' );
		this.hub = this.own( '.rf-rd__hub' )[ 0 ];
		this.inner = this.own( '.rf-rd__inner' )[ 0 ];
		this.points = this.own( '.rf-rd__point' );
		// Every row's slot in the hub, in row order (a retired hub row of an older widget has data-index -1).
		this.slots = this.own( '.rf-rd__panel' );
		this.panels = this.slots.filter( ( panel ) => Number( panel.dataset.index ) >= 0 );
		// The points' hub pictures (Picture in the hub), by point.
		this.pics = this.own( '.rf-rd__hub-pic' );
		this.angles = this.points.map( ( point ) => parseFloat( point.style.getPropertyValue( '--a' ) ) || 0 );
	}

	// ------------------------------------------------------------------ the current point

	/**
	 * Shows a point's container in the hub and marks the point and its arc.
	 * @param {number}  index         The point (wraps around).
	 * @param {Object}  [how]         Options.
	 * @param {boolean} [how.instant] No motion.
	 * @param {number}  [how.dir]     1 forward, -1 back (the slide's direction).
	 */
	activate( index, how = {} ) {
		const count = this.panels.length;

		if ( ! count ) {
			return;
		}

		const next = ( ( index % count ) + count ) % count;
		const prev = this.current;

		if ( next === prev && ! how.instant ) {
			return;
		}

		const o = this.options();
		const still = how.instant || this.reduced() || 'none' === o.effect || prev < 0;
		const dir = how.dir || ( next >= prev ? 1 : -1 );
		const widths = this.arcs.map( ( arc ) => getComputedStyle( arc ).strokeWidth );

		this.current = next;

		this.points.forEach( ( point, i ) => {
			point.classList.toggle( 'is-active', i === next );
			point.setAttribute( 'aria-pressed', i === next ? 'true' : 'false' );
		} );
		this.arcs.forEach( ( arc, i ) => arc.classList.toggle( 'is-active', i === next ) );

		this.changeContent( this.panels[ prev ], this.panels[ next ], still ? 0 : o.speed, o.effect, dir );

		// The current arc grows to its own thickness (Style > Ring), then the stylesheet keeps it.
		if ( ! still ) {
			this.arcs.forEach( ( arc, i ) => {
				const to = getComputedStyle( arc ).strokeWidth;

				if ( to !== widths[ i ] ) {
					arc.style.strokeWidth = widths[ i ];
					animate( arc, { strokeWidth: to, duration: Math.min( 600, o.speed ), ease: 'outCubic', onComplete: () => arc.style.removeProperty( 'stroke-width' ) } );
				}
			} );

			const point = this.points[ next ];
			const node = point && point.querySelector( ':scope > .rf-rd__node' );
			// The marker when it is shown (Markers around the ring), else the card or chip.
			const lift = node && 'none' !== getComputedStyle( node ).display ? node : point && point.querySelector( ':scope > .rf-rd__body' );

			if ( lift ) {
				animate( lift, { scale: [ 0.9, 1 ], duration: 520, ease: 'outBack(2)', onComplete: () => lift.style.removeProperty( 'transform' ) } );
			}
		}

		this.changePicture( next, still, dir );
		this.turnTo( next, still );
	}

	/**
	 * The hub's content changes: the old container leaves as the new one comes in.
	 * @param {Element|undefined} from   The container shown until now.
	 * @param {Element|undefined} to     The new one.
	 * @param {number}            speed  Ms (0: at once).
	 * @param {string}            effect fade, slide or zoom.
	 * @param {number}            dir    1 or -1.
	 */
	changeContent( from, to, speed, effect, dir ) {
		( this.contentMotion || [] ).forEach( ( a ) => a && a.pause && a.pause() );
		this.contentMotion = [];

		this.panels.forEach( ( panel ) => {
			panel.classList.remove( 'is-leaving' );
			panel.classList.toggle( 'is-active', panel === to );
			panel.setAttribute( 'aria-hidden', panel === to ? 'false' : 'true' );
			panel.style.removeProperty( 'opacity' );
			panel.style.removeProperty( 'transform' );
		} );

		if ( ! speed || ! to || from === to ) {
			return;
		}

		const away = { fade: {}, slide: { y: -24 * dir }, zoom: { scale: 1.06 } }[ effect ] || {};
		const enter = { fade: {}, slide: { y: [ 24 * dir, 0 ] }, zoom: { scale: [ 0.9, 1 ] } }[ effect ] || {};
		const clear = ( el ) => {
			el.style.removeProperty( 'opacity' );
			el.style.removeProperty( 'transform' );
		};

		if ( from ) {
			from.classList.add( 'is-leaving' );
			this.contentMotion.push( animate( from, { opacity: [ 1, 0 ], ...away, duration: speed * 0.6, ease: 'inQuad', onComplete: () => {
				from.classList.remove( 'is-leaving' );
				clear( from );
			} } ) );
		}

		this.contentMotion.push( animate( to, { opacity: [ 0, 1 ], ...enter, duration: speed, delay: from ? speed * 0.25 : 0, ease: 'outCubic', onComplete: () => clear( to ) } ) );
	}

	/**
	 * The hub picture of the new point comes in (Style > Hub > Hub picture changes with) and the old one goes; a
	 * point without one shows the hub's own background.
	 * @param {number}  index The new point.
	 * @param {boolean} still No motion.
	 * @param {number}  dir   1 or -1.
	 */
	changePicture( index, still, dir ) {
		if ( ! this.pics.length ) {
			return;
		}

		const o = this.options();
		const to = this.pics.find( ( pic ) => Number( pic.dataset.index ) === index );
		const from = this.pics.find( ( pic ) => pic.classList.contains( 'is-active' ) && pic !== to );
		const quiet = still || 'none' === o.picEffect || this.reduced();
		const clear = ( el ) => [ 'opacity', 'transform', 'filter' ].forEach( ( prop ) => el.style.removeProperty( prop ) );

		( this.picMotion || [] ).forEach( ( a ) => a && a.pause && a.pause() );
		this.picMotion = [];
		this.pics.forEach( ( pic ) => {
			clear( pic );
			pic.classList.toggle( 'is-active', pic === to );
		} );

		if ( quiet || from === to ) {
			return;
		}

		const d = o.picSpeed;
		const enter = { fade: {}, zoom: { scale: [ 1.12, 1 ] }, slide: { x: [ `${ 30 * dir }%`, '0%' ] }, blur: { filter: [ 'blur(14px)', 'blur(0px)' ] } }[ o.picEffect ] || {};
		const away = { fade: {}, zoom: { scale: [ 1, 0.96 ] }, slide: { x: [ '0%', `${ -30 * dir }%` ] }, blur: { filter: [ 'blur(0px)', 'blur(14px)' ] } }[ o.picEffect ] || {};

		// The old picture stays seen while it goes (it is no longer is-active).
		if ( from ) {
			from.style.opacity = '1';
			this.picMotion.push( animate( from, { opacity: [ 1, 0 ], ...away, duration: d, ease: 'inOutQuad', onComplete: () => clear( from ) } ) );
		}

		if ( to ) {
			this.picMotion.push( animate( to, { opacity: [ 0, 1 ], ...enter, duration: d, ease: 'outCubic', onComplete: () => clear( to ) } ) );
		}
	}

	/**
	 * Turns the ring so the current point comes to the chosen side (Carousel > Turn the ring), the shorter way.
	 * @param {number}  index The current point.
	 * @param {boolean} still No motion.
	 */
	turnTo( index, still ) {
		const side = this.options().turn;
		const root = this.elements.root;
		let target = 0;

		if ( side && ! this.isList() && undefined !== this.angles[ index ] ) {
			target = TURN_TO[ side ] - this.angles[ index ];
			// The shorter way from where the ring is now.
			target = this.turnNow + ( ( ( ( target - this.turnNow ) % 360 ) + 540 ) % 360 ) - 180;
		}

		if ( this.turnMotion ) {
			this.turnMotion.pause();
		}

		const set = ( deg ) => {
			this.turnNow = deg;
			root.style.setProperty( '--rf-rd-turn', `${ Math.round( deg * 100 ) / 100 }deg` );
			this.sides();
		};

		if ( still || Math.abs( target - this.turnNow ) < 0.01 ) {
			set( target );
			return;
		}

		const state = { deg: this.turnNow };

		this.turnMotion = animate( state, { deg: target, duration: Math.max( 500, this.options().speed * 1.2 ), ease: 'inOutCubic', onUpdate: () => set( state.deg ) } );
	}

	/** Which way each point's name faces, from its angle and the ring's turn (as the server does at no turn). */
	sides() {
		this.points.forEach( ( point, i ) => {
			const r = ( this.angles[ i ] + this.turnNow ) * Math.PI / 180;
			let side = 'top';

			if ( Math.cos( r ) > 0.34 ) {
				side = 'right';
			} else if ( Math.cos( r ) < -0.34 ) {
				side = 'left';
			} else if ( Math.sin( r ) > 0 ) {
				side = 'bottom';
			}

			[ 'left', 'right', 'top', 'bottom' ].forEach( ( s ) => point.classList.toggle( `rf-rd__point--${ s }`, s === side ) );
		} );
	}

	go( step ) {
		this.activate( this.current + step, { dir: step < 0 ? -1 : 1 } );
		this.restartAutoplay();
	}

	// ------------------------------------------------------------------ input

	bind() {
		const root = this.elements.root;

		this.onClick = ( event ) => {
			const point = event.target.closest( '.rf-rd__point' );
			const arrow = event.target.closest( '.rf-rd__arrow' );

			if ( point && point.closest( '.rf-rd' ) === root ) {
				const index = Number( point.dataset.index );

				this.activate( index, { dir: index < this.current ? -1 : 1 } );
				this.restartAutoplay();
			} else if ( arrow && arrow.closest( '.rf-rd' ) === root ) {
				this.go( arrow.classList.contains( 'rf-rd__prev' ) ? -1 : 1 );
			}
		};

		// Arrow keys on a point move to the next or previous one, and the focus with it.
		this.onKey = ( event ) => {
			const point = event.target.closest( '.rf-rd__point' );

			if ( ! point || point.closest( '.rf-rd' ) !== root ) {
				return;
			}

			const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ event.key ];
			const last = { Home: 0, End: this.points.length - 1 }[ event.key ];

			if ( ! step && undefined === last ) {
				return;
			}

			event.preventDefault();

			if ( undefined !== last ) {
				this.activate( last, { dir: last < this.current ? -1 : 1 } );
				this.restartAutoplay();
			} else {
				this.go( step );
			}

			const now = this.points[ this.current ];

			if ( now ) {
				now.focus();
			}
		};

		// A sideways swipe on the hub changes the point (touch only; the page still scrolls up and down).
		this.onSwipeStart = ( event ) => {
			this.swipe = 'touch' === event.pointerType ? { x: event.clientX, y: event.clientY } : null;
		};
		this.onSwipeEnd = ( event ) => {
			if ( ! this.swipe ) {
				return;
			}

			const dx = event.clientX - this.swipe.x;
			const dy = event.clientY - this.swipe.y;

			this.swipe = null;

			if ( Math.abs( dx ) > 40 && Math.abs( dx ) > Math.abs( dy ) * 1.4 ) {
				this.go( dx < 0 ? 1 : -1 );
			}
		};

		root.addEventListener( 'click', this.onClick );
		root.addEventListener( 'keydown', this.onKey );

		if ( this.hub && ! this.isEdit ) {
			this.hub.addEventListener( 'pointerdown', this.onSwipeStart );
			this.hub.addEventListener( 'pointerup', this.onSwipeEnd );
		}

		this.bindLight();
	}

	// ------------------------------------------------------------------ playing by itself

	armAutoplay() {
		const o = this.options();

		if ( ! o.autoplay || this.reduced() || this.panels.length < 2 ) {
			return;
		}

		const root = this.elements.root;

		this.holds = new Set();
		this.hold = ( why, on ) => {
			if ( on ) {
				this.holds.add( why );
			} else {
				this.holds.delete( why );
			}

			this.restartAutoplay();
		};

		if ( o.pauseHover ) {
			this.onEnter = ( event ) => 'touch' !== event.pointerType && this.hold( 'hover', true );
			this.onLeave = ( event ) => 'touch' !== event.pointerType && this.hold( 'hover', false );
			root.addEventListener( 'pointerenter', this.onEnter );
			root.addEventListener( 'pointerleave', this.onLeave );
		}

		this.onFocusIn = () => this.hold( 'focus', true );
		this.onFocusOut = ( event ) => ! root.contains( event.relatedTarget ) && this.hold( 'focus', false );
		this.onVisibility = () => this.hold( 'tab', document.hidden );
		root.addEventListener( 'focusin', this.onFocusIn );
		root.addEventListener( 'focusout', this.onFocusOut );
		document.addEventListener( 'visibilitychange', this.onVisibility );

		if ( 'IntersectionObserver' in window ) {
			this.holds.add( 'away' );
			this.inView = new IntersectionObserver( ( entries ) => this.hold( 'away', ! entries[ entries.length - 1 ].isIntersecting ), { threshold: 0.25 } );
			this.inView.observe( root );
		}

		this.playing = true;
		this.restartAutoplay();
	}

	restartAutoplay() {
		window.clearTimeout( this.timer );

		if ( ! this.playing || ( this.holds && this.holds.size ) ) {
			return;
		}

		this.timer = window.setTimeout( () => {
			this.activate( this.current + 1, { dir: 1 } );
			this.restartAutoplay();
		}, this.options().interval );
	}

	// ------------------------------------------------------------------ entrance

	/**
	 * Where the entrance starts: nothing drawn yet.
	 * @param {string} kind The entrance.
	 */
	introStart( kind ) {
		this.stop();

		const parts = [ this.hub, this.inner ].filter( Boolean );

		if ( this.isList() ) {
			utils.set( parts, { opacity: 0, scale: 0.85 } );
			utils.set( this.points, { opacity: 0, y: 18 } );
			return;
		}

		if ( 'grow' === kind ) {
			utils.set( parts, { opacity: 0, scale: 0.4 } );
			utils.set( this.ringPaths, { opacity: 0 } );
			this.points.forEach( ( point ) => {
				const { dx, dy } = this.toHub( point );

				utils.set( point, { x: dx, y: dy, scale: 0.3, opacity: 0 } );
			} );
			return;
		}

		this.drawables = svg.createDrawable( this.ringPaths );
		utils.set( this.drawables, { draw: '0 0' } );
		utils.set( parts, { opacity: 0, scale: 0.7 } );
		utils.set( this.points, { opacity: 0, scale: 0.8 } );
	}

	/**
	 * From a point to the hub, in px (to grow the points out of it).
	 * @param {Element|null} point A point.
	 */
	toHub( point ) {
		const stage = this.hub ? this.hub.getBoundingClientRect() : this.elements.root.getBoundingClientRect();
		const box = point.getBoundingClientRect();

		return { dx: ( stage.left + ( stage.width / 2 ) ) - box.left, dy: ( stage.top + ( stage.height / 2 ) ) - box.top };
	}

	introPlay( kind ) {
		const d = this.options().duration;
		const parts = [ this.hub, this.inner ].filter( Boolean );

		this.stop();
		this.motion = [];

		if ( this.isList() ) {
			this.motion.push( animate( parts, { opacity: 1, scale: 1, duration: d * 0.5, ease: 'outBack(1.4)' } ) );
			this.motion.push( animate( this.points, { opacity: 1, y: 0, duration: d * 0.45, delay: stagger( d * 0.07, { start: d * 0.25 } ), ease: 'outCubic' } ) );
			return;
		}

		if ( 'grow' === kind ) {
			this.motion.push( animate( parts, { opacity: 1, scale: 1, duration: d * 0.5, ease: 'outBack(1.5)' } ) );
			this.motion.push( animate( this.ringPaths, { opacity: 1, duration: d * 0.5, delay: d * 0.2 } ) );
			this.motion.push( animate( this.points, { x: 0, y: 0, scale: 1, opacity: 1, duration: d * 0.6, delay: stagger( d * 0.06, { start: d * 0.25 } ), ease: 'outBack(1.2)' } ) );
			return;
		}

		this.drawables = this.drawables || svg.createDrawable( this.ringPaths );
		this.motion.push( animate( parts, { opacity: 1, scale: 1, duration: d * 0.45, ease: 'outBack(1.5)' } ) );
		this.motion.push( animate( this.drawables, { draw: [ '0 0', '0 1' ], duration: d * 0.6, delay: stagger( d * 0.05, { start: d * 0.15 } ), ease: 'inOutQuad' } ) );
		this.motion.push( animate( this.points, { opacity: 1, scale: 1, duration: d * 0.4, delay: stagger( d * 0.08, { start: d * 0.45 } ), ease: 'outBack(1.6)' } ) );
	}

	/** Puts everything as drawn (no motion), clearing what the entrance set. */
	settle() {
		this.stop();
		[ this.hub, this.inner, ...this.points, ...this.ringPaths ].filter( Boolean ).forEach( ( el ) => {
			el.style.removeProperty( 'opacity' );
			el.style.removeProperty( 'transform' );
			el.style.removeProperty( 'stroke-dasharray' );
			el.style.removeProperty( 'stroke-dashoffset' );
		} );
		this.ringPaths.forEach( ( path ) => path.removeAttribute( 'pathLength' ) );
		this.drawables = null;
	}

	stop() {
		( this.motion || [] ).forEach( ( a ) => a && a.pause && a.pause() );
		this.motion = [];
	}

	armIntro() {
		const o = this.options();

		if ( 'none' === o.intro || this.reduced() || ! ( 'IntersectionObserver' in window ) ) {
			return;
		}

		let armed = true;

		this.introStart( o.intro );
		this.seen = new IntersectionObserver( ( entries ) => {
			const entry = entries[ entries.length - 1 ];

			if ( entry.isIntersecting && entry.intersectionRatio >= 0.3 && armed ) {
				armed = false;
				this.introPlay( o.intro );

				if ( ! o.repeat ) {
					this.seen.disconnect();
				}
			} else if ( ! entry.isIntersecting && ! armed && o.repeat ) {
				armed = true;
				this.introStart( o.intro );
			}
		}, { threshold: [ 0, 0.3 ] } );
		this.seen.observe( this.elements.root );
	}

	// ------------------------------------------------------------------ light

	bindLight() {
		const root = this.elements.root;

		this.onOver = ( event ) => {
			const point = event.target.closest( '.rf-rd__point' );

			if ( point && point.closest( '.rf-rd' ) === root && point !== this.lit ) {
				this.light( point );
			}
		};
		this.onOut = ( event ) => {
			// A touch "leaves" as soon as the finger lifts; the tap made that point the current one anyway.
			if ( 'touch' === event.pointerType ) {
				return;
			}

			const point = event.target.closest( '.rf-rd__point' );

			if ( point && point === this.lit && ! point.contains( event.relatedTarget ) ) {
				this.light( null );
			}
		};

		root.addEventListener( 'pointerover', this.onOver );
		root.addEventListener( 'pointerout', this.onOut );
	}

	/**
	 * While a point is pointed at, the other arcs dim; null puts them all back.
	 * @param {Element|null} point A point.
	 */
	light( point ) {
		if ( ! this.options().light || this.reduced() ) {
			return;
		}

		const index = point ? Number( point.dataset.index ) : -1;

		if ( this.lit ) {
			this.lit.classList.remove( 'is-lit' );
		}

		this.lit = point;

		if ( point ) {
			point.classList.add( 'is-lit' );
		}

		this.arcs.forEach( ( arc, i ) => {
			animate( arc, { opacity: index < 0 || i === index || i === this.current ? 1 : 0.35, duration: 320, ease: 'outCubic' } );
		} );
	}

	// ------------------------------------------------------------------ editor

	/** The point of the row chosen in the panel (rows count the retired hub row of older widgets). */
	editIndex() {
		const row = ( this.getEditSettings( 'activeItemIndex' ) || 0 ) - 1;
		const slot = this.slots[ row ];

		return slot && Number( slot.dataset.index ) >= 0 ? Number( slot.dataset.index ) : this.options().start;
	}

	onEditSettingsChange( propertyName ) {
		if ( 'activeItemIndex' === propertyName && this.panels ) {
			this.activate( this.editIndex() );
		}
	}

	onElementChange( propertyName ) {
		if ( ! this.panels ) {
			return;
		}

		if ( 'start_at' === propertyName ) {
			this.activate( this.options().start );
		} else if ( 'turn' === propertyName ) {
			this.turnTo( this.current, false );
		} else if ( [ 'effect', 'speed', 'hub_pic_effect', 'hub_pic_speed' ].includes( propertyName ) ) {
			// Shows the change it makes, to the next point and back.
			this.activate( this.current + 1, { dir: 1 } );
		}
	}

	/** Edit Mode: a newly chosen entrance plays once, from the start; the widget is otherwise shown as drawn. */
	watchEditor() {
		try {
			const ed = ( window.parent && window.parent.refraction ) || window.refraction;

			this.settingsModel = ed.getContainer( this.getID() ).settings;
			this.onSettings = ( model ) => {
				const changed = Object.keys( model.changed || {} );

				if ( changed.some( ( key ) => [ 'intro', 'intro_duration', 'intro_repeat' ].includes( key ) ) ) {
					const kind = this.options().intro;

					this.settle();

					if ( 'none' !== kind && ! this.reduced() ) {
						this.introStart( kind );
						window.setTimeout( () => this.introPlay( kind ), 200 );
					}
				}
			};
			this.settingsModel.on( 'change', this.onSettings );
		} catch ( e ) {}
	}

	onDestroy() {
		this.stop();
		window.clearTimeout( this.timer );
		this.playing = false;

		const root = this.elements.root;

		if ( root && this.onClick ) {
			root.removeEventListener( 'click', this.onClick );
			root.removeEventListener( 'keydown', this.onKey );
			root.removeEventListener( 'pointerover', this.onOver );
			root.removeEventListener( 'pointerout', this.onOut );
		}

		if ( this.hub && this.onSwipeStart ) {
			this.hub.removeEventListener( 'pointerdown', this.onSwipeStart );
			this.hub.removeEventListener( 'pointerup', this.onSwipeEnd );
		}

		if ( root && this.onEnter ) {
			root.removeEventListener( 'pointerenter', this.onEnter );
			root.removeEventListener( 'pointerleave', this.onLeave );
		}

		if ( root && this.onFocusIn ) {
			root.removeEventListener( 'focusin', this.onFocusIn );
			root.removeEventListener( 'focusout', this.onFocusOut );
			document.removeEventListener( 'visibilitychange', this.onVisibility );
		}

		[ this.seen, this.inView ].forEach( ( observer ) => observer && observer.disconnect() );

		if ( this.turnMotion ) {
			this.turnMotion.pause();
		}

		if ( this.settingsModel && this.onSettings ) {
			this.settingsModel.off( 'change', this.onSettings );
		}

		super.onDestroy();
	}
}

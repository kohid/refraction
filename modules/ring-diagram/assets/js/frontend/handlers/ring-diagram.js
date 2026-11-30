import Base from 'refraction-frontend/handlers/base';
// The shared animejs (window.refractionVendors.anime, the `refraction-anime` script the widget depends on).
import { animate, svg, utils, stagger } from 'animejs';

/**
 * Ring Diagram: the entrance (the ring draws itself and the points come in one by one, or everything grows out of
 * the hub; in a list the points rise in) and the light on a point's arc while it is pointed at or touched. The places
 * come from CSS, so nothing here is needed to see the diagram. In the editor the entrance plays only when it is
 * chosen, not every time the widget is drawn again.
 */
export default class RingDiagram extends Base {
	getDefaultSettings() {
		return { selectors: { root: '.rf-rd' } };
	}

	getDefaultElements() {
		return { root: this.$element[ 0 ].querySelector( this.getSettings( 'selectors.root' ) ) };
	}

	/**
	 * This widget's own parts (never those of a Ring Diagram inside one of its containers).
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

		return {
			intro: [ 'draw', 'grow' ].includes( s.intro ) ? s.intro : 'none',
			repeat: 'every' === s.intro_repeat,
			duration: Math.max( 400, Math.min( 5000, Number( s.intro_duration ) || 1400 ) ),
			light: 'yes' === ( s.hover_light ?? 'yes' ),
		};
	}

	onInit() {
		super.onInit();

		if ( ! this.elements.root ) {
			return;
		}

		this.collect();
		this.bindLight();

		if ( this.isEdit ) {
			this.watchEditor();
		} else {
			this.armIntro();
		}
	}

	collect() {
		this.ringPaths = this.own( '.rf-rd__track, .rf-rd__arc' );
		this.arcs = this.own( '.rf-rd__arc' );
		this.hub = this.own( '.rf-rd__hub' )[ 0 ];
		this.inner = this.own( '.rf-rd__inner' )[ 0 ];
		this.points = this.own( '.rf-rd__point' );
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
			this.motion.push( animate( this.points, { opacity: 1, y: 0, duration: d * 0.45, delay: stagger( d * 0.09, { start: d * 0.25 } ), ease: 'outCubic' } ) );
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
			// A touch "leaves" as soon as the finger lifts: a tapped point stays lit until the next tap.
			if ( 'touch' === event.pointerType ) {
				return;
			}

			const point = event.target.closest( '.rf-rd__point' );

			if ( point && point === this.lit && ! point.contains( event.relatedTarget ) ) {
				this.light( null );
			}
		};

		// A tap outside the points puts the light out.
		this.onDown = ( event ) => {
			if ( 'touch' === event.pointerType && this.lit && ! event.target.closest( '.rf-rd__point' ) ) {
				this.light( null );
			}
		};

		root.addEventListener( 'pointerdown', this.onDown );
		root.addEventListener( 'pointerover', this.onOver );
		root.addEventListener( 'pointerout', this.onOut );
		root.addEventListener( 'focusin', this.onOver );
		root.addEventListener( 'focusout', this.onOut );
	}

	/**
	 * Lights a point's arc (the others dim) and lifts its card or marker; null puts them all back.
	 * @param {Element|null} point A point.
	 */
	light( point ) {
		if ( ! this.options().light || this.reduced() ) {
			return;
		}

		const index = point ? Number( point.dataset.index ) : -1;
		const width = parseFloat( getComputedStyle( this.arcs[ 0 ] || this.elements.root ).strokeWidth ) || 9;

		if ( this.lit ) {
			this.lit.classList.remove( 'is-lit' );
		}

		this.lit = point;

		if ( point ) {
			point.classList.add( 'is-lit' );
		}

		this.arcs.forEach( ( arc, i ) => {
			animate( arc, {
				opacity: index < 0 || i === index ? 1 : 0.35,
				strokeWidth: i === index ? width * 1.7 : width,
				duration: 320,
				ease: 'outCubic',
			} );
		} );

		this.points.forEach( ( p ) => {
			const on = p === point;
			const body = p.querySelector( ':scope > .rf-rd__body' );
			const node = p.querySelector( ':scope > .rf-rd__node' );

			if ( body ) {
				animate( body, { y: on && ! this.isList() ? -5 : 0, duration: 320, ease: 'outCubic' } );
			}

			if ( node ) {
				animate( node, { scale: on ? 1.12 : 1, duration: 360, ease: 'outBack(2)' } );
			}
		} );
	}

	// ------------------------------------------------------------------ editor

	/** Edit Mode: a newly chosen entrance plays once, from the start; the diagram is otherwise shown as drawn. */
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

		const root = this.elements.root;

		if ( root && this.onOver ) {
			root.removeEventListener( 'pointerdown', this.onDown );
			root.removeEventListener( 'pointerover', this.onOver );
			root.removeEventListener( 'pointerout', this.onOut );
			root.removeEventListener( 'focusin', this.onOver );
			root.removeEventListener( 'focusout', this.onOut );
		}

		if ( this.seen ) {
			this.seen.disconnect();
		}

		if ( this.settingsModel && this.onSettings ) {
			this.settingsModel.off( 'change', this.onSettings );
		}

		super.onDestroy();
	}
}

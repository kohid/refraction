import Base from 'refraction-frontend/handlers/base';
// Only the animation part of animejs, not the whole library (layout, text, SVG...).
import { animate } from 'animejs/animation';

/**
 * Before and After (0.150.0): moves the divider (--rf-ba-pos on the widget's frame) as the visitor drags, points or
 * clicks, or with the keyboard on the handle (a slider: arrows, Page Up / Down, Home, End). Which way a drag goes is
 * read from the frame's --rf-ba-h flag, set per screen size by the Direction setting, so a split that turns from side
 * by side to top and bottom on phones is dragged the right way on each. The entrance (a sweep, a nudge or a reveal)
 * is played once with animejs when the widget comes into view, and never for visitors who ask for less motion.
 */
export default class BeforeAfter extends Base {
	getDefaultSettings() {
		return { selectors: { frame: '.rf-ba', handle: '.rf-ba__handle' } };
	}

	getDefaultElements() {
		const { selectors } = this.getSettings();
		const frame = this.$element[ 0 ].querySelector( selectors.frame );

		return { frame, handle: frame ? frame.querySelector( selectors.handle ) : null };
	}

	onInit() {
		super.onInit();

		const { frame, handle } = this.elements;

		if ( ! frame || ! handle ) {
			return;
		}

		try {
			this.config = JSON.parse( frame.dataset.rfBa || '{}' );
		} catch ( e ) {
			this.config = {};
		}

		this.labels = {
			before: frame.querySelector( '.rf-ba__label--before' ),
			after: frame.querySelector( '.rf-ba__label--after' ),
		};
		this.set( this.start() );
		this.bind();
		this.intro();

		if ( this.isEdit ) {
			this.watchSettings();
		}
	}

	/** True when the frame is split top and bottom on this screen size. */
	vertical() {
		return '0' === getComputedStyle( this.elements.frame ).getPropertyValue( '--rf-ba-h' ).trim();
	}

	/** The starting place for this screen size (the Starting position setting, 0 to 100). */
	start() {
		const value = parseFloat( getComputedStyle( this.elements.frame ).getPropertyValue( '--rf-ba-start' ) );

		return Number.isFinite( value ) ? value : 50;
	}

	set( value ) {
		const pos = Math.max( 0, Math.min( 100, value ) );
		const { frame, handle } = this.elements;

		this.pos = pos;
		frame.style.setProperty( '--rf-ba-pos', pos + '%' );
		handle.setAttribute( 'aria-valuenow', String( Math.round( pos ) ) );
		handle.setAttribute( 'aria-orientation', this.vertical() ? 'vertical' : 'horizontal' );

		// A label fades once the divider covers its side.
		if ( this.labels.before ) {
			this.labels.before.classList.toggle( 'is-covered', pos < 12 );
		}

		if ( this.labels.after ) {
			this.labels.after.classList.toggle( 'is-covered', pos > 88 );
		}
	}

	/**
	 * The place (0 to 100) of a pointer event over the frame.
	 *
	 * @param {PointerEvent} event The pointer event.
	 * @return {number} The place, not yet kept within 0 to 100.
	 */
	at( event ) {
		const box = this.elements.frame.getBoundingClientRect();

		return this.vertical()
			? ( ( event.clientY - box.top ) / box.height ) * 100
			: ( ( event.clientX - box.left ) / box.width ) * 100;
	}

	touched() {
		this.stopIntro();
		this.elements.frame.classList.add( 'is-touched' );
	}

	bind() {
		const { frame, handle } = this.elements;
		const move = this.config.move || 'drag';
		let dragging = false;

		const begin = ( event ) => {
			if ( 0 !== event.button ) {
				return;
			}

			const onHandle = handle.contains( event.target );

			if ( 'handle' === move && ! onHandle ) {
				return;
			}

			dragging = true;
			this.touched();
			frame.classList.add( 'is-dragging' );
			frame.setPointerCapture( event.pointerId );

			if ( ! onHandle && 'handle' !== move ) {
				this.set( this.at( event ) );
			}

			event.preventDefault();
		};

		const drag = ( event ) => {
			if ( dragging ) {
				this.set( this.at( event ) );
			} else if ( 'hover' === move && 'mouse' === event.pointerType ) {
				this.touched();
				this.set( this.at( event ) );
			}
		};

		const end = ( event ) => {
			if ( ! dragging ) {
				return;
			}

			dragging = false;
			frame.classList.remove( 'is-dragging' );

			if ( frame.hasPointerCapture( event.pointerId ) ) {
				frame.releasePointerCapture( event.pointerId );
			}
		};

		frame.addEventListener( 'pointerdown', begin );
		frame.addEventListener( 'pointermove', drag );
		frame.addEventListener( 'pointerup', end );
		frame.addEventListener( 'pointercancel', end );

		handle.addEventListener( 'keydown', ( event ) => {
			const steps = { ArrowLeft: -2, ArrowDown: this.vertical() ? 2 : -2, ArrowRight: 2, ArrowUp: this.vertical() ? -2 : 2, PageDown: -10, PageUp: 10 };
			let next = null;

			if ( event.key in steps ) {
				next = this.pos + steps[ event.key ];
			} else if ( 'Home' === event.key ) {
				next = 0;
			} else if ( 'End' === event.key ) {
				next = 100;
			}

			if ( null !== next ) {
				event.preventDefault();
				this.touched();
				this.set( next );
			}
		} );

		// A change of screen size can turn the split, and each size has its own starting place.
		this.onResize = () => {
			if ( ! frame.classList.contains( 'is-touched' ) ) {
				this.set( this.start() );
			} else {
				this.set( this.pos );
			}
		};
		window.addEventListener( 'resize', this.onResize );
	}

	intro() {
		const kind = this.config.intro || 'none';
		const reduced = window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

		if ( ! [ 'sweep', 'nudge', 'reveal' ].includes( kind ) || reduced || ! ( 'IntersectionObserver' in window ) ) {
			return;
		}

		// Every time it comes into view (0.151.0), unless set to play only the first time.
		const repeat = false !== this.config.repeat;
		const duration = Math.max( 300, Number( this.config.duration ) || 1600 );
		const keyframes = () => {
			const start = this.start();

			return {
				sweep: [ start, 92, 8, start ],
				nudge: [ start, Math.min( 100, start + 14 ), Math.max( 0, start - 14 ), start ],
				reveal: [ 100, start ],
			}[ kind ];
		};
		let armed = true;

		const ready = () => {
			const frames = keyframes();

			this.set( frames[ 0 ] );
			armed = true;
		};

		const play = () => {
			const frames = keyframes();
			const state = { pos: frames[ 0 ] };

			armed = false;
			this.animation = animate( state, {
				pos: frames.slice( 1 ),
				duration,
				ease: 'inOutQuad',
				onUpdate: () => this.set( state.pos ),
			} );
		};

		ready();

		this.seen = new IntersectionObserver( ( entries ) => {
			const entry = entries[ entries.length - 1 ];

			if ( entry.isIntersecting && entry.intersectionRatio >= 0.45 ) {
				if ( armed ) {
					play();

					if ( ! repeat ) {
						this.seen.disconnect();
					}
				}
			} else if ( ! entry.isIntersecting && repeat && ! armed ) {
				// Out of view: back to the first frame, ready to play again when it comes back.
				this.stopAnimation();
				ready();
			}
		}, { threshold: [ 0, 0.45 ] } );

		this.seen.observe( this.elements.frame );
	}

	stopAnimation() {
		if ( this.animation ) {
			this.animation.pause();
			this.animation = null;
		}
	}

	/** The visitor took over: the entrance stops (and, when it plays only once, will not play again). */
	stopIntro() {
		this.stopAnimation();

		if ( this.seen && false === this.config.repeat ) {
			this.seen.disconnect();
		}
	}

	onDestroy() {
		this.stopAnimation();

		if ( this.seen ) {
			this.seen.disconnect();
		}

		if ( this.onResize ) {
			window.removeEventListener( 'resize', this.onResize );
		}

		if ( this.settingsModel ) {
			this.settingsModel.off( 'change', this.onSettings );
		}

		super.onDestroy();
	}

	/**
	 * Edit Mode: a new Starting position or Direction is only a style change (the widget is not drawn again), so the
	 * place is read again whenever a setting changes, from the panel or from a command.
	 */
	watchSettings() {
		try {
			const ed = ( window.parent && window.parent.refraction ) || window.refraction;

			this.settingsModel = ed.getContainer( this.getID() ).settings;
			this.onSettings = () => window.setTimeout( () => {
				if ( this.elements.frame && ! this.elements.frame.classList.contains( 'is-touched' ) ) {
					this.set( this.start() );
				}
			}, 80 );
			this.settingsModel.on( 'change', this.onSettings );
		} catch ( e ) {}
	}
}

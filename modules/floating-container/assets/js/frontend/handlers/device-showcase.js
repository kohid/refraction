import FloatingContainer from './floating-container';
import CardMotion from './card-motion';

/**
 * Device Showcase (0.188.0): Floating Container's cards and floating, plus a slideshow.
 *
 * Each slide is a screen (.rf-ds__shot) in the device; the current one is-active, those before it is-past (they slide
 * out to the left, like an app). A card shows on every slide, or only with its own (config.cards[ i ] is the slide's
 * number, 0 for every slide): it pops in with that slide (.rf-ds-off while hidden). The dots, the arrows, a tap on the
 * screen or a swipe across it change the slide; the arrow keys too, on a dot. Play By Itself moves on every few
 * seconds, paused while pointed at or used, off screen or in a hidden tab, never for reduced motion.
 *
 * Card Motion (0.189.0, card-motion.js): the cards move together round the device, with the mouse, in a wave or out
 * from behind the device; it starts again when a Card Motion setting changes, and when the size changes (the cards
 * may go one under another).
 *
 * The editor's preview plays like the site (0.192.2: picking a slide no longer stops it for good); opening a slide's
 * row in the panel shows that slide, and so does opening a card's row or choosing the card (in the Navigator): the
 * card's slide, held while that row is open or that card is chosen.
 */
export default class DeviceShowcase extends FloatingContainer {
	root() {
		return this.$element[ 0 ]?.querySelector( ':scope > .rf-ds, .rf-ds' ) || null;
	}

	config() {
		try {
			return JSON.parse( this.root()?.getAttribute( 'data-rf-ds' ) || '{}' );
		} catch ( e ) {
			return {};
		}
	}

	shots() {
		return Array.from( this.root()?.querySelectorAll( '.rf-ds__shot' ) || [] );
	}

	dots() {
		return Array.from( this.root()?.querySelectorAll( '.rf-ds__dot' ) || [] );
	}

	/**
	 * The slide a card belongs to (0-based), or -1 for every slide.
	 *
	 * @param {number} index The card's place among the cards.
	 */
	slideOf( index ) {
		const n = Number( ( this.cfg.cards || [] )[ index ] ) || 0;

		return n > 0 ? n - 1 : -1;
	}

	isOff( el ) {
		return el.classList.contains( 'rf-ds-off' );
	}

	// ---------------------------------------------------------------- showing a slide

	show( index ) {
		const n = this.count();

		if ( ! n ) {
			return;
		}

		this.at = ( ( index % n ) + n ) % n;

		this.shots().forEach( ( shot, i ) => {
			shot.classList.toggle( 'is-active', i === this.at );
			shot.classList.toggle( 'is-past', i < this.at );
			shot.toggleAttribute( 'aria-hidden', i !== this.at );
		} );

		this.dots().forEach( ( dot, i ) => {
			dot.classList.toggle( 'is-active', i === this.at );
			dot.toggleAttribute( 'aria-current', i === this.at );
		} );

		this.applyCards();
		this.restartPlay();
	}

	/** Cards of other slides hide; a card of a slide past the last never shows (it would be lost). */
	applyCards() {
		this.items().forEach( ( el, i ) => {
			const slide = this.slideOf( i );
			const off = slide >= 0 && slide !== this.at;

			el.classList.toggle( 'rf-ds-off', off );
			el.toggleAttribute( 'aria-hidden', off );
		} );
	}

	count() {
		return Math.max( this.shots().length, 1 );
	}

	/**
	 * The visitor (or the editor's user) chose a slide: playing goes on from there (the timer starts again).
	 *
	 * @param {number}  index The slide (0-based; past either end it wraps round).
	 * @param {boolean} hold  Chosen from the editor's panel (a slide's or a card's row, a card picked): the slide
	 *                        stays while that row is open or that card is chosen, then playing goes on.
	 */
	pick( index, hold = false ) {
		if ( hold && this.isEdit ) {
			this.hold();
		}

		this.show( index );
	}

	/** Holds the slide shown while the editor's user works on it (checked every 0.6 s: the editor says nothing when a row closes). */
	hold() {
		this.held = true;
		window.clearInterval( this.holdTimer );
		this.holdTimer = window.setInterval( () => {
			if ( ! this.stillHeld() ) {
				window.clearInterval( this.holdTimer );
				this.held = false;
				this.restartPlay();
			}
		}, 600 );
	}

	stillHeld() {
		const panel = this.editor()?.document;
		const rowOpen = !! panel?.querySelector( '.refraction-control-slides .editable, .refraction-control-items .editable' );

		return rowOpen || this.items().some( ( el ) => el.classList.contains( 'refraction-element-editable' ) );
	}

	// ---------------------------------------------------------------- playing by itself

	/** The slideshow's settings for the screen size shown (Dots and Arrows show by CSS). */
	readPlay() {
		const s = this.deviceSettings( [ 'autoplay', 'interval', 'tap', 'change' ] );
		const root = this.root();
		const tap = 'yes' === s.tap && this.count() > 1;
		const change = [ 'slide', 'fade', 'zoom', 'none' ].includes( s.change ) ? s.change : 'slide';

		this.play = { on: 'yes' === s.autoplay, time: Math.max( 1, Math.min( 20, parseFloat( s.interval ) || 4 ) ), tap };

		if ( root ) {
			root.className = root.className.replace( /rf-ds--change-\w+/, 'rf-ds--change-' + change );
			root.classList.toggle( 'is-tappable', tap );
		}
	}

	onDevice() {
		super.onDevice();

		if ( this.play ) {
			this.readPlay();
			this.restartPlay();
			this.restartMotion( false );
		}
	}

	canPlay() {
		return this.play.on && ! this.held && this.count() > 1 && ! this.reduced() && this.visible && ! document.hidden && ! this.hovered && ! this.focused;
	}

	reduced() {
		return !! ( window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches );
	}

	restartPlay() {
		window.clearTimeout( this.playTimer );

		if ( this.canPlay() ) {
			this.playTimer = window.setTimeout( () => this.show( this.at + 1 ), this.play.time * 1000 );
		}
	}

	// ---------------------------------------------------------------- input

	bindSlideshow() {
		const root = this.root();

		if ( ! root ) {
			return;
		}

		this.cfg = this.config();
		this.readPlay();
		this.at = 0;
		this.visible = true;
		this.hovered = false;
		this.focused = false;

		const on = ( el, type, fn, opts ) => {
			if ( el ) {
				el.addEventListener( type, fn, opts );
				this.unbinds.push( () => el.removeEventListener( type, fn, opts ) );
			}
		};

		this.unbinds = [];

		root.querySelectorAll( '.rf-ds__dot' ).forEach( ( dot ) => on( dot, 'click', ( e ) => {
			e.preventDefault();
			this.pick( Number( dot.dataset.slide ) || 0 );
		} ) );

		on( root.querySelector( '.rf-ds__dots' ), 'keydown', ( e ) => {
			const keys = { ArrowRight: this.at + 1, ArrowLeft: this.at - 1, Home: 0, End: this.count() - 1 };

			if ( e.key in keys ) {
				e.preventDefault();
				this.pick( keys[ e.key ] );
				this.dots()[ this.at ]?.focus();
			}
		} );

		on( root.querySelector( '.rf-ds__arrow--prev' ), 'click', ( e ) => {
			e.preventDefault();
			this.pick( this.at - 1 );
		} );
		on( root.querySelector( '.rf-ds__arrow--next' ), 'click', ( e ) => {
			e.preventDefault();
			this.pick( this.at + 1 );
		} );

		// Tap the screen for the next slide; swipe across it for the next or the one before.
		const screen = root.querySelector( '.rf-ds__screen' );
		let start = null;
		let swiped = false;

		if ( this.count() > 1 ) {
			on( screen, 'pointerdown', ( e ) => {
				start = { x: e.clientX, y: e.clientY };
				swiped = false;
			} );
			on( screen, 'pointerup', ( e ) => {
				if ( ! start ) {
					return;
				}

				const dx = e.clientX - start.x;
				const dy = e.clientY - start.y;

				start = null;

				if ( Math.abs( dx ) > 40 && Math.abs( dx ) > Math.abs( dy ) * 1.2 ) {
					swiped = true;
					this.pick( this.at + ( dx < 0 ? 1 : -1 ) );
				}
			} );
			on( screen, 'pointercancel', () => {
				start = null;
			} );
			on( screen, 'click', ( e ) => {
				if ( swiped ) {
					swiped = false;
					return;
				}

				if ( this.play.tap && ! e.target.closest( 'a' ) ) {
					this.pick( this.at + 1 );
				}
			} );
		}

		const pause = () => this.restartPlay();

		on( root, 'pointerenter', () => {
			this.hovered = true;
			window.clearTimeout( this.playTimer );
		} );
		on( root, 'pointerleave', () => {
			this.hovered = false;
			pause();
		} );
		// Waits while used with the keyboard; a dot or arrow clicked or tapped keeps focus too, and must not stop it.
		on( root, 'focusin', ( e ) => {
			if ( ! e.target.matches?.( ':focus-visible' ) ) {
				return;
			}

			this.focused = true;
			window.clearTimeout( this.playTimer );
		} );
		on( root, 'focusout', ( e ) => {
			this.focused = root.contains( e.relatedTarget );
			pause();
		} );
		on( document, 'visibilitychange', pause );

		if ( 'IntersectionObserver' in window ) {
			this.slideIo = new IntersectionObserver( ( entries ) => {
				this.visible = entries.some( ( entry ) => entry.isIntersecting );
				pause();
			}, { threshold: 0.25 } );
			this.slideIo.observe( root );
		}

		this.show( 0 );
		this.watchCards();
	}

	/**
	 * The editor draws the cards after the widget and adds, moves and selects them without drawing it again: keep
	 * their slide classes, and show the slide of a card being edited.
	 */
	watchCards() {
		const canvas = this.canvas();

		if ( ! this.isEdit || ! canvas || ! window.MutationObserver ) {
			return;
		}

		this.cardsMo = new MutationObserver( ( records ) => {
			const chosen = records.find( ( r ) => 'attributes' === r.type && r.target.parentElement === canvas && r.target.classList.contains( 'refraction-element-editable' ) && ! ( r.oldValue || '' ).includes( 'refraction-element-editable' ) );

			if ( chosen ) {
				const slide = this.slideOf( this.items().indexOf( chosen.target ) );

				if ( slide >= 0 && slide !== this.at ) {
					this.pick( slide, true );
					return;
				}
			}

			if ( records.some( ( r ) => 'childList' === r.type ) ) {
				this.applyCards();
			}
		} );
		this.cardsMo.observe( canvas, { childList: true, subtree: true, attributes: true, attributeFilter: [ 'class' ], attributeOldValue: true } );
	}

	/**
	 * A row opened in the panel: a slide's shows that slide; a card's shows the card's slide.
	 *
	 * @param {string} propertyName The edit setting that changed.
	 * @param {*}      value        Its value (activeItemIndex counts from 1).
	 */
	onEditSettingsChange( propertyName, value ) {
		if ( 'activeItemIndex' !== propertyName || ! value ) {
			return;
		}

		const panel = this.editor()?.document;
		const index = Number( value ) - 1;

		if ( panel?.querySelector( '.refraction-control-slides .editable' ) ) {
			this.pick( index, true );
		} else if ( panel?.querySelector( '.refraction-control-items .editable' ) ) {
			const slide = this.slideOf( index );

			if ( slide >= 0 ) {
				this.pick( slide, true );
			}
		}
	}

	// ---------------------------------------------------------------- card motion

	isMotionKey( key ) {
		return 'card_motion' === key || 0 === key.indexOf( 'motion_' );
	}

	/**
	 * Start the Card Motion again, once however many changes arrive together.
	 *
	 * @param {boolean} fresh A setting changed (the fly-in plays again), not only the size.
	 */
	restartMotion( fresh ) {
		this.motionFresh = this.motionFresh || fresh;
		window.clearTimeout( this.motionTimer );
		this.motionTimer = window.setTimeout( () => {
			this.motion?.start( this.motionFresh );
			this.motionFresh = false;
		}, fresh ? 30 : 150 );
	}

	startMotion() {
		this.motion = new CardMotion( this );
		this.motion.start();

		const root = this.root();
		let width = root?.offsetWidth;

		if ( root && window.ResizeObserver ) {
			this.motionRo = new ResizeObserver( () => {
				if ( root.offsetWidth !== width ) {
					width = root.offsetWidth;
					this.restartMotion( false );
				}
			} );
			this.motionRo.observe( root );
		}

		// Undo, redo and scripts change settings without the panel (onElementChange hears only the panel).
		const settings = this.isEdit && this.editor()?.refraction.getContainer( this.getID() )?.settings;

		if ( settings ) {
			this.motionSettings = settings;
			this.onMotionSettings = ( model ) => {
				if ( Object.keys( model.changed || {} ).some( ( key ) => this.isMotionKey( key ) ) ) {
					this.restartMotion( true );
				}
			};
			settings.on( 'change', this.onMotionSettings );
		}
	}

	onElementChange( propertyName ) {
		super.onElementChange( propertyName );

		if ( this.isMotionKey( propertyName ) ) {
			this.restartMotion( true );
		}
	}

	// ---------------------------------------------------------------- life

	onInit( ...args ) {
		super.onInit( ...args );
		// In Edit Mode the cards are drawn just after the widget.
		this.slideTimer = window.setTimeout( () => {
			this.bindSlideshow();
			this.startMotion();
		}, this.isEdit ? 300 : 0 );
	}

	onDestroy() {
		window.clearTimeout( this.slideTimer );
		window.clearTimeout( this.motionTimer );
		this.motion?.stop();
		this.motionRo?.disconnect();
		this.motionSettings?.off( 'change', this.onMotionSettings );
		window.clearTimeout( this.playTimer );
		window.clearInterval( this.holdTimer );
		( this.unbinds || [] ).forEach( ( fn ) => fn() );
		this.slideIo?.disconnect();
		this.cardsMo?.disconnect();
		super.onDestroy();
	}
}

import Base from 'refraction-frontend/handlers/base';
// The shared animejs (window.refractionVendors.anime, the `refraction-anime` script the widget depends on).
import { animate, stagger, utils } from 'animejs';

/**
 * Animated Button (0.162.0). The hover looks are CSS; this script
 * - plays them on a touch screen: a tap puts .is-on on the button for a moment (there is no pointer to hover with),
 * - plays what a click does: Paper plane (the letters fall away, the plane takes off, the text after a click comes
 *   in with a check, then the text comes back) and Icon cycle (a check pops in), with animejs.
 * With reduced motion the click shows its end at once. In Edit Mode a click plays it too, so it can be seen.
 *
 * What animejs leaves on elements, taken off so the CSS look is back.
 *
 * @param {Element|NodeList|null} targets The elements.
 */
const clear = ( targets ) => Array.from( targets && targets.length !== undefined ? targets : [ targets ] ).forEach( ( el ) => {
	if ( el && el.style ) {
		[ 'opacity', 'transform', 'filter', 'width' ].forEach( ( prop ) => el.style.removeProperty( prop ) );
	}
} );

export default class AnimatedButton extends Base {
	getDefaultSettings() {
		return { selectors: { button: '.rf-ab__btn' } };
	}

	getDefaultElements() {
		return { button: this.$element[ 0 ].querySelector( this.getSettings( 'selectors.button' ) ) };
	}

	reduced() {
		return !! ( window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches );
	}

	onInit( ...args ) {
		super.onInit( ...args );

		// Acting as a Steps widget's Back, Next or Submit (0.163.0), the form's script shows it on its steps. Drawn
		// again in the editor (a role chosen or taken away), it says so, so the Steps widget hides or shows it at once.
		document.dispatchEvent( new CustomEvent( 'refraction:step-role' ) );
	}

	bindEvents() {
		const button = this.elements.button;

		if ( ! button ) {
			return;
		}

		this.onDown = ( event ) => {
			if ( 'mouse' !== event.pointerType ) {
				clearTimeout( this.offTimer );
				button.classList.add( 'is-on' );
			}
		};
		this.onUp = ( event ) => {
			if ( 'mouse' !== event.pointerType ) {
				clearTimeout( this.offTimer );
				this.offTimer = setTimeout( () => button.classList.remove( 'is-on' ), 900 );
			}
		};
		this.onClick = () => this.play();

		button.addEventListener( 'pointerdown', this.onDown );
		button.addEventListener( 'pointerup', this.onUp );
		button.addEventListener( 'pointercancel', this.onUp );
		button.addEventListener( 'click', this.onClick );
	}

	unbindEvents() {
		const button = this.elements.button;

		if ( button && this.onDown ) {
			button.removeEventListener( 'pointerdown', this.onDown );
			button.removeEventListener( 'pointerup', this.onUp );
			button.removeEventListener( 'pointercancel', this.onUp );
			button.removeEventListener( 'click', this.onClick );
		}
	}

	play() {
		const button = this.elements.button;

		if ( button.classList.contains( 'rf-ab--plane' ) ) {
			this.send();
		} else if ( button.classList.contains( 'rf-ab--icon-cycle' ) ) {
			this.check();
		}
	}

	/** Icon cycle: a check pops in, then the icons come back. */
	check() {
		const button = this.elements.button;
		const mark = button.querySelector( '.rf-ab__check' );

		clearTimeout( this.backTimer );
		button.classList.add( 'is-done' );

		if ( mark && ! this.reduced() ) {
			animate( mark, { opacity: [ 0, 1 ], scale: [ 0.5, 1.2, 1 ], rotate: [ -45, 0 ], duration: 600, ease: 'out(3)' } );
		}

		this.backTimer = setTimeout( () => {
			button.classList.remove( 'is-done' );

			if ( mark ) {
				clear( mark );
			}
		}, 1600 );
	}

	/** Paper plane: the letters fall away, the plane takes off; the text after a click comes in; then back. */
	send() {
		const button = this.elements.button;

		if ( this.sending ) {
			return;
		}

		const parts = ( state ) => ( {
			letters: button.querySelectorAll( `.rf-ab__state.${ state } .rf-ab__letter` ),
			icon: button.querySelector( `.rf-ab__state.${ state } .rf-ab__plane svg` ),
			trail: button.querySelector( `.rf-ab__state.${ state } .rf-ab__trail` ),
		} );
		const from = parts( 'is-default' );
		const to = parts( 'is-sent' );
		const live = button.querySelector( '.rf-ab__live' );
		const back = Number( this.getElementSettings( 'back_after' ) );
		const reduced = this.reduced();

		this.sending = true;
		this.anims = [];

		const run = ( targets, props ) => {
			if ( targets ) {
				this.anims.push( animate( targets, reduced ? Object.assign( {}, props, { duration: 0, delay: 0 } ) : props ) );
			}
		};

		run( from.letters, { opacity: 0, x: 5, y: 20, filter: 'blur(5px)', duration: 600, delay: stagger( 30 ), ease: 'out(2)' } );

		if ( from.icon ) {
			run( from.icon, { x: [ 0, 70, 160 ], rotate: 45, scale: [ 1, 2, 0 ], opacity: [ 1, 1, 0 ], duration: 800, ease: 'linear' } );
		}

		if ( from.trail ) {
			run( from.trail, { width: [ 0, '1em', '5em', '10em' ], opacity: [ 1, 1, 0.7, 0 ], duration: 800, ease: 'linear' } );
		}

		utils.set( to.letters, { opacity: 0 } );

		if ( to.icon ) {
			utils.set( to.icon, { opacity: 0 } );
		}

		button.classList.add( 'is-sending' );

		run( to.letters, { opacity: [ 0, 1 ], y: [ -20, 4, -3, 0 ], x: [ 5, 0 ], rotate: [ -90, 0 ], filter: [ 'blur(5px)', 'blur(0px)' ], duration: 800, delay: stagger( 120, { start: 300 } ), ease: 'out(2)' } );

		if ( to.icon ) {
			run( to.icon, { opacity: [ 0, 1 ], scale: [ 4, 0.6, 1.2, 1 ], rotate: [ -40, 0 ], filter: [ 'blur(4px)', 'blur(0px)' ], duration: 1200, delay: 800, ease: 'out(2)' } );
		}

		if ( live ) {
			live.textContent = Array.from( to.letters ).map( ( l ) => l.textContent ).join( '' );
		}

		if ( back > 0 ) {
			this.backTimer = setTimeout( () => this.unsend( from, to, reduced ), ( back * 1000 ) + 1200 );
		}
	}

	/**
	 * Back to the text, the plane landing.
	 * @param {Object}  from    The text's letters, plane and trail.
	 * @param {Object}  to      The text after a click: its letters and check.
	 * @param {boolean} reduced Reduced motion: no motion.
	 */
	unsend( from, to, reduced ) {
		const button = this.elements.button;
		const d = ( ms ) => ( reduced ? 0 : ms );

		button.classList.remove( 'is-sending' );
		clear( to.letters );
		clear( to.icon );
		clear( from.trail );

		animate( from.letters, { opacity: [ 0, 1 ], y: [ -20, 4, 0 ], x: [ 5, 0 ], rotate: [ -90, 0 ], filter: [ 'blur(5px)', 'blur(0px)' ], duration: d( 800 ), delay: reduced ? 0 : stagger( 30 ), ease: 'out(2)' } );

		if ( from.icon ) {
			animate( from.icon, { x: [ -60, 0 ], y: [ 30, 0 ], rotate: [ -50, 0 ], scale: [ 2, 1 ], opacity: [ 0, 1 ], filter: [ 'blur(3px)', 'blur(0px)' ], duration: d( 600 ), ease: 'out(2)' } );
		}

		const live = button.querySelector( '.rf-ab__live' );

		if ( live ) {
			live.textContent = '';
		}

		setTimeout( () => {
			clear( from.letters );
			clear( from.icon );
			this.sending = false;
		}, d( 1200 ) );
	}

	onElementChange() {
		// The widget is drawn again on the server for every setting that changes its markup.
	}

	onDestroy() {
		clearTimeout( this.offTimer );
		clearTimeout( this.backTimer );
		( this.anims || [] ).forEach( ( a ) => a && a.pause && a.pause() );
		super.onDestroy();
	}
}

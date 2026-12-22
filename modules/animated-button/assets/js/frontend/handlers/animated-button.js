import Base from 'refraction-frontend/handlers/base';
// The shared animejs (window.refractionVendors.anime, the `refraction-anime` script the widget depends on).
import { animate, createAnimatable, stagger, utils } from 'animejs';

/**
 * Animated Button (0.162.0). The hover looks are CSS; this script
 * - plays them on a touch screen: a tap puts .is-on on the button for a moment (there is no pointer to hover with),
 * - plays what a click does: Paper plane (the letters fall away, the plane takes off, the text after a click comes
 *   in with a check, then the text comes back) and Icon cycle (a check pops in), with animejs.
 * With reduced motion the click shows its end at once. In Edit Mode a click plays it too, so it can be seen.
 *
 * Since 0.199.0 also:
 * - a link of those two opens when its click has been seen (less than a second; Play the click, then open the link),
 * - a button that sends a form says so only when the form is really being sent: Paper plane and Icon cycle play then,
 *   the others show a turning ring; a form that refuses (a required field) changes nothing,
 * - Click effect (a ripple, sparks) and Button on hover: Follows the pointer.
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

// How long a design's click is, before its link opens (ms).
const CLICK_TIME = { plane: 900, 'icon-cycle': 650 };

// A sent form that does not leave the page (a download, an answer without a page) gives the button back after this.
const BUSY_MAX = 20000;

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
		this.onClick = ( event ) => this.click( event );

		button.addEventListener( 'pointerdown', this.onDown );
		button.addEventListener( 'pointerup', this.onUp );
		button.addEventListener( 'pointercancel', this.onUp );
		button.addEventListener( 'click', this.onClick );
		this.bindSending();
		this.bindMagnet();
	}

	unbindEvents() {
		const button = this.elements.button;

		if ( button && this.onDown ) {
			button.removeEventListener( 'pointerdown', this.onDown );
			button.removeEventListener( 'pointerup', this.onUp );
			button.removeEventListener( 'pointercancel', this.onUp );
			button.removeEventListener( 'click', this.onClick );
		}

		document.removeEventListener( 'submit', this.onSubmit );
		window.removeEventListener( 'pageshow', this.onShow );
		this.unbindMagnet();
	}

	click( event ) {
		const button = this.elements.button;

		this.effect( event );

		// A Submit plays when its form is sent (bindSending()), not when it is only asked to.
		if ( 'submit' === button.dataset.rfStepRole && button.form && ! this.isEdit ) {
			return;
		}

		this.play();

		if ( this.waits( event ) ) {
			event.preventDefault();
			clearTimeout( this.goTimer );
			this.goTimer = setTimeout( () => window.location.assign( button.href ), CLICK_TIME[ this.getElementSettings( 'design' ) ] );
		}
	}

	/**
	 * Whether this click's link waits for the click to be seen: a plain click that leads to another page in this tab.
	 *
	 * @param {Event} event The click.
	 * @return {boolean} It waits.
	 */
	waits( event ) {
		const a = this.elements.button;

		return 'A' === a.tagName && 'yes' === this.getElementSettings( 'link_wait' ) && !! CLICK_TIME[ this.getElementSettings( 'design' ) ] &&
			! this.isEdit && ! this.reduced() && ! event.defaultPrevented &&
			0 === event.button && ! event.ctrlKey && ! event.metaKey && ! event.shiftKey && ! event.altKey &&
			( ! a.target || '_self' === a.target ) && ! a.hasAttribute( 'download' ) && /^https?:$/.test( a.protocol ) &&
			// A place on this page is only scrolled to.
			! ( a.hash && a.pathname === window.location.pathname && a.search === window.location.search );
	}

	/** A Submit: what it shows while its form is being sent. */
	bindSending() {
		const button = this.elements.button;

		if ( 'submit' !== button.dataset.rfStepRole || this.isEdit ) {
			return;
		}

		// On the document, so after the form's own checks: a form they stopped is not being sent.
		this.onSubmit = ( event ) => {
			const form = button.form;

			if ( ! form || form !== event.target || event.defaultPrevented || ( event.submitter && event.submitter !== button ) ) {
				return;
			}

			if ( 'true' === button.getAttribute( 'aria-busy' ) ) {
				// Pressed twice: sent once.
				event.preventDefault();
				return;
			}

			if ( ! form.target || '_self' === form.target ) {
				this.busy( true );
			}
		};
		// Back to the page with the browser's Back button: ready again.
		this.onShow = ( event ) => event.persisted && this.busy( false );

		document.addEventListener( 'submit', this.onSubmit );
		window.addEventListener( 'pageshow', this.onShow );
	}

	busy( on ) {
		const button = this.elements.button;
		const plays = [ 'plane', 'icon-cycle' ].includes( this.getElementSettings( 'design' ) );

		clearTimeout( this.busyTimer );
		button.querySelector( '.rf-ab__spinner' )?.remove();
		button.classList.toggle( 'is-busy', on && ! plays );

		if ( ! on ) {
			button.removeAttribute( 'aria-busy' );
			return;
		}

		button.setAttribute( 'aria-busy', 'true' );
		this.busyTimer = setTimeout( () => this.busy( false ), BUSY_MAX );

		if ( plays ) {
			this.play();
			return;
		}

		const ring = document.createElement( 'span' );

		ring.className = 'rf-ab__spinner';
		ring.setAttribute( 'aria-hidden', 'true' );
		button.append( ring );
	}

	/** Button on hover: Follows the pointer. The box round the button moves, so the design's own move stays. */
	bindMagnet() {
		const wrap = this.elements.button.parentElement;

		if ( 'magnet' !== this.getElementSettings( 'hover_move' ) || this.reduced() ) {
			return;
		}

		const pull = createAnimatable( wrap, { x: 350, y: 350, ease: 'out(3)' } );

		this.onPull = ( event ) => {
			if ( 'mouse' !== event.pointerType ) {
				return;
			}

			const box = wrap.getBoundingClientRect();
			const left = box.left - pull.x();
			const top = box.top - pull.y();

			pull.x( ( event.clientX - left - ( box.width / 2 ) ) * 0.25 );
			pull.y( ( event.clientY - top - ( box.height / 2 ) ) * 0.35 );
		};
		this.onLetGo = () => {
			pull.x( 0 );
			pull.y( 0 );
		};
		wrap.addEventListener( 'pointermove', this.onPull );
		wrap.addEventListener( 'pointerleave', this.onLetGo );
		this.magnet = pull;
	}

	unbindMagnet() {
		const wrap = this.elements.button?.parentElement;

		if ( this.magnet ) {
			wrap?.removeEventListener( 'pointermove', this.onPull );
			wrap?.removeEventListener( 'pointerleave', this.onLetGo );
			this.magnet.revert();
			this.magnet = null;
		}
	}

	/**
	 * Click effect: a ripple or sparks from where it was clicked (its middle, with the keyboard).
	 *
	 * @param {Event} event The click.
	 */
	effect( event ) {
		const kind = this.getElementSettings( 'click_fx' );
		const button = this.elements.button;

		if ( ! kind || this.reduced() ) {
			return;
		}

		const box = button.getBoundingClientRect();
		const byKey = 0 === event.detail;
		const x = byKey ? box.width / 2 : event.clientX - box.left;
		const y = byKey ? box.height / 2 : event.clientY - box.top;

		if ( 'ripple' === kind ) {
			const layer = document.createElement( 'span' );
			const wave = document.createElement( 'span' );
			// From the click to the farthest corner.
			const size = 2 * Math.hypot( Math.max( x, box.width - x ), Math.max( y, box.height - y ) );

			layer.className = 'rf-ab__ripple';
			layer.setAttribute( 'aria-hidden', 'true' );
			Object.assign( wave.style, { left: `${ x }px`, top: `${ y }px`, width: `${ size }px`, height: `${ size }px`, margin: `${ -size / 2 }px 0 0 ${ -size / 2 }px` } );
			layer.append( wave );
			button.append( layer );
			animate( wave, { scale: [ 0, 1 ], opacity: [ 0.7, 0 ], duration: 650, ease: 'out(2)', onComplete: () => layer.remove() } );
			return;
		}

		const style = getComputedStyle( button );
		const chosen = style.getPropertyValue( '--ab-fx' ).trim();
		const colors = chosen ? [ chosen ] : [ '#ffb703', '#fb5607', '#ff006e', '#3a86ff' ];
		const sparks = Array.from( { length: 14 }, ( n, i ) => {
			const spark = document.createElement( 'span' );

			spark.className = 'rf-ab-spark';
			spark.setAttribute( 'aria-hidden', 'true' );
			Object.assign( spark.style, { left: `${ box.left + x }px`, top: `${ box.top + y }px`, background: colors[ i % colors.length ] } );
			document.body.append( spark );

			return spark;
		} );

		animate( sparks, {
			x: ( el, i ) => Math.cos( ( i / sparks.length ) * 2 * Math.PI ) * ( 45 + ( ( i % 3 ) * 18 ) ),
			y: ( el, i ) => Math.sin( ( i / sparks.length ) * 2 * Math.PI ) * ( 45 + ( ( i % 3 ) * 18 ) ),
			scale: [ 1, 0 ],
			duration: 800,
			ease: 'out(3)',
			onComplete: () => sparks.forEach( ( spark ) => spark.remove() ),
		} );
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

	/**
	 * The widget is drawn again on the server for every setting that changes its markup; this one is only a class.
	 *
	 * @param {string} name The setting.
	 */
	onElementChange( name ) {
		if ( 'hover_move' === name && this.elements.button ) {
			this.unbindMagnet();
			this.bindMagnet();
		}
	}

	onDestroy() {
		clearTimeout( this.offTimer );
		clearTimeout( this.backTimer );
		clearTimeout( this.busyTimer );
		( this.anims || [] ).forEach( ( a ) => a && a.pause && a.pause() );
		super.onDestroy();
	}
}

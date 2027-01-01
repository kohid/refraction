import Base from 'refraction-frontend/handlers/base';
// The shared animejs (window.refractionVendors.anime, the `refraction-anime` script the widget depends on).
import { animate, stagger } from 'animejs';

/** What was open in Edit Mode, by widget, so that a redraw does not close the panel being worked on. */
const remembered = {};

const ENTER = {
	rise: { opacity: [ 0, 1 ], y: [ 22, 0 ] },
	blur: { opacity: [ 0, 1 ], filter: [ 'blur(10px)', 'blur(0px)' ] },
	wipe: { clipPath: [ 'inset(0% 0% 100% 0%)', 'inset(0% 0% 0% 0%)' ], y: [ -8, 0 ] },
};

/**
 * Accordion Panels: opens and closes the panels. Side by side the widths move (flex-grow), one below the other the
 * heights; the stylesheet says how an open and a closed panel look, this only moves from one to the other.
 */
export default class AccordionPanels extends Base {
	getDefaultSettings() {
		return { selectors: { root: '.rf-ap' } };
	}

	getDefaultElements() {
		return { root: this.$element[ 0 ].querySelector( this.getSettings( 'selectors.root' ) ) };
	}

	onInit() {
		super.onInit();
		this.root = this.elements.root;

		if ( ! this.root ) {
			return;
		}

		this.list = this.root.querySelector( ':scope > .rf-ap__list' );
		this.panels = Array.from( this.list.children );
		this.moves = new Map();
		this.stops = [];
		this.open = new Set( this.panels.map( ( panel, i ) => ( panel.classList.contains( 'is-open' ) ? i : -1 ) ).filter( ( i ) => i >= 0 ) );

		if ( this.isEdit ) {
			this.recall();
		}

		this.show( this.open );
		this.bind();
		this.videos();
		this.play();
	}

	// ------------------------------------------------------------------ small answers

	reduced() {
		return window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
	}

	side() {
		return 'row' === window.getComputedStyle( this.list ).flexDirection;
	}

	button( index ) {
		return this.panels[ index ]?.querySelector( ':scope > .rf-ap__head > .rf-ap__btn' );
	}

	/** Whether pressing an open panel closes it. */
	closes() {
		const { closing, several } = this.root.dataset;

		return 'design' === closing ? 'yes' === several || ! this.side() : 'yes' === closing;
	}

	listen( target, type, fn, options ) {
		target.addEventListener( type, fn, options );
		this.stops.push( () => target.removeEventListener( type, fn, options ) );
	}

	// ------------------------------------------------------------------ open and close

	/**
	 * The state itself, at once.
	 * @param {Set<number>} open
	 */
	show( open ) {
		this.open = open;
		this.root.style.setProperty( '--rf-ap-open-n', Math.max( 1, open.size ) );
		this.panels.forEach( ( panel, i ) => {
			panel.classList.toggle( 'is-open', open.has( i ) );
			this.button( i )?.setAttribute( 'aria-expanded', String( open.has( i ) ) );
		} );

		if ( this.isEdit ) {
			remembered[ this.getID() ] = { first: this.root.dataset.first, open: new Set( open ) };
		}
	}

	/**
	 * @param {Set<number>} open The panels that should be open.
	 */
	change( open ) {
		const before = this.open;
		const speed = this.reduced() ? 0 : Number( this.root.dataset.speed ) || 0;
		const came = [ ...open ].filter( ( i ) => ! before.has( i ) );

		if ( ! came.length && open.size === before.size ) {
			return;
		}

		if ( ! speed ) {
			this.stopMoves();
			this.show( open );
			this.videos();
			return;
		}

		const side = this.side();
		const read = ( panel ) => ( side ? parseFloat( window.getComputedStyle( panel ).flexGrow ) : panel.offsetHeight );
		const from = this.panels.map( read );

		this.stopMoves();
		this.show( open );

		const to = this.panels.map( read );

		this.panels.forEach( ( panel, i ) => {
			if ( Math.abs( from[ i ] - to[ i ] ) < 0.01 ) {
				return;
			}

			const closing = ! side && ! open.has( i );
			panel.classList.toggle( 'is-closing', closing );

			const done = () => {
				panel.classList.remove( 'is-closing' );
				panel.style.removeProperty( side ? 'flex-grow' : 'height' );
			};
			const move = animate( panel, {
				...( side ? { flexGrow: [ from[ i ], to[ i ] ] } : { height: [ `${ from[ i ] }px`, `${ to[ i ] }px` ] } ),
				duration: speed,
				ease: 'outQuint',
				onComplete: () => {
					this.moves.delete( panel );
					done();
				},
			} );

			this.moves.set( panel, { move, done } );
		} );

		came.forEach( ( i ) => this.enter( i, speed ) );
		this.videos();
	}

	stopMoves() {
		this.moves.forEach( ( { move, done } ) => {
			move.pause();
			done();
		} );
		this.moves.clear();
	}

	/**
	 * The words of a panel come in.
	 * @param {number} index
	 * @param {number} speed
	 */
	enter( index, speed ) {
		const body = this.panels[ index ].querySelector( ':scope > .rf-ap__body' );
		const way = ENTER[ this.root.dataset.enter ];

		if ( ! body || ! way ) {
			return;
		}

		const own = ( el ) => el.closest( '.rf-ap' ) === this.root;
		const parts = [
			...body.querySelectorAll( ':scope > .rf-ap__text > *' ),
			...Array.from( body.querySelectorAll( ':scope > .rf-ap__slot .refraction-widget' ) ).filter( ( el ) => own( el ) && ! el.parentElement.closest( '.refraction-widget' )?.closest( '.rf-ap__slot' )?.contains( el ) ),
		];

		if ( ! parts.length ) {
			return;
		}

		// A widget can have its own look (a turn, see-through): only what this adds is taken off again.
		const was = parts.map( ( el ) => el.getAttribute( 'style' ) );

		const done = () => parts.forEach( ( el, i ) => ( null === was[ i ] ? el.removeAttribute( 'style' ) : el.setAttribute( 'style', was[ i ] ) ) );
		const move = animate( parts, {
			...way,
			duration: Math.max( 300, speed * 0.9 ),
			delay: stagger( Math.min( 90, 360 / parts.length ), { start: speed * 0.22 } ),
			ease: 'outCubic',
			onComplete: () => {
				this.moves.delete( body );
				done();
			},
		} );

		this.moves.set( body, { move, done } );
	}

	/**
	 * Somebody opens (or closes) a panel.
	 *
	 * @param {number}  index
	 * @param {boolean} [pressed] A press can close; the pointer only opens.
	 */
	pick( index, pressed = true ) {
		const open = new Set( this.open );

		if ( open.has( index ) ) {
			if ( ! pressed || ! this.closes() ) {
				return;
			}

			open.delete( index );
		} else {
			if ( 'yes' !== this.root.dataset.several ) {
				open.clear();
			}

			open.add( index );
		}

		this.change( open );
	}

	/**
	 * A panel opened below a tall one that closed can end above the screen: bring its title back.
	 * @param {number} index
	 */
	keepInView( index ) {
		window.clearTimeout( this.viewTimer );
		this.viewTimer = window.setTimeout( () => {
			const panel = this.panels[ index ];

			if ( panel && this.open.has( index ) && ! this.side() && panel.getBoundingClientRect().top < 0 ) {
				panel.scrollIntoView( { block: 'start', behavior: this.reduced() ? 'auto' : 'smooth' } );
			}
		}, ( Number( this.root.dataset.speed ) || 0 ) + 40 );
	}

	// ------------------------------------------------------------------ what people do

	bind() {
		const mouse = window.matchMedia( '(hover: hover)' );

		this.panels.forEach( ( panel, i ) => {
			const button = this.button( i );

			if ( ! button ) {
				return;
			}

			this.listen( button, 'click', () => {
				this.auto = 0;
				this.pick( i );

				if ( ! this.isEdit ) {
					this.keepInView( i );
				}
			} );

			this.listen( button, 'keydown', ( event ) => {
				const last = this.panels.length - 1;
				const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: last }[ event.key ];

				if ( undefined !== to ) {
					event.preventDefault();
					this.button( ( to + last + 1 ) % ( last + 1 ) )?.focus();
				}
			} );

			this.listen( panel, 'pointerenter', ( event ) => {
				if ( 'mouse' !== event.pointerType || ! mouse.matches ) {
					return;
				}

				this.peek( i, event );

				if ( 'hover' === this.root.dataset.open && ! this.isEdit && this.side() ) {
					// Passing over on the way to something else opens nothing.
					window.clearTimeout( this.pointTimer );
					this.pointTimer = window.setTimeout( () => {
						this.auto = 0;
						this.pick( i, false );
					}, 90 );
				}
			} );

			this.listen( panel, 'pointerleave', () => {
				window.clearTimeout( this.pointTimer );
				this.unpeek();
			} );
		} );

		this.listen( this.root, 'pointermove', ( event ) => this.movePeek( event ) );
		this.listen( this.root, 'pointerenter', () => {
			this.busy = true;
		} );
		this.listen( this.root, 'pointerleave', () => {
			this.busy = false;
		} );

		if ( ! this.isEdit ) {
			this.listen( window, 'hashchange', () => this.followLink() );
			this.followLink();
		}

		if ( 'IntersectionObserver' in window ) {
			this.seen = new IntersectionObserver( ( entries ) => {
				this.visible = entries[ entries.length - 1 ].isIntersecting;
				this.videos();
			}, { threshold: 0.15 } );
			this.seen.observe( this.root );
		}
	}

	/** A link to a panel's CSS ID opens it. */
	followLink() {
		let id = window.location.hash.slice( 1 );

		try {
			id = decodeURIComponent( id );
		} catch ( e ) {}

		const index = id ? this.panels.findIndex( ( panel ) => panel.id === id ) : -1;

		if ( index >= 0 && ! this.open.has( index ) ) {
			this.auto = 0;
			this.pick( index );
			this.keepInView( index );
		}
	}

	/** Opens the next one by itself, until somebody opens one. */
	play() {
		this.auto = Number( this.root.dataset.auto ) || 0;

		if ( ! this.auto || this.isEdit || this.reduced() || this.panels.length < 2 ) {
			return;
		}

		this.autoTimer = window.setInterval( () => {
			if ( ! this.auto ) {
				window.clearInterval( this.autoTimer );
				return;
			}

			if ( this.visible && ! this.busy && ! document.hidden && ! this.root.querySelector( ':focus' ) ) {
				this.change( new Set( [ ( Math.max( -1, ...this.open ) + 1 ) % this.panels.length ] ) );
			}
		}, this.auto );
	}

	/** Videos play while their panel is open and on the screen. */
	videos() {
		this.panels.forEach( ( panel, i ) => {
			const video = panel.querySelector( ':scope > .rf-ap__media > video' );

			if ( ! video ) {
				return;
			}

			if ( this.open.has( i ) && false !== this.visible && ! this.reduced() ) {
				video.play()?.catch( () => {} );
			} else {
				video.pause();
			}
		} );
	}

	// ------------------------------------------------------------------ the picture at the pointer

	peek( index, event ) {
		const picture = this.panels[ index ].querySelector( ':scope > .rf-ap__media > img' );

		this.unpeek();

		if ( ! this.root.classList.contains( 'rf-ap--on-peek' ) || ! picture || this.open.has( index ) || this.reduced() ) {
			return;
		}

		this.peeked = document.createElement( 'div' );
		this.peeked.className = 'rf-ap__peek';
		this.peeked.setAttribute( 'aria-hidden', 'true' );
		const copy = new Image();
		copy.src = picture.currentSrc || picture.src;
		copy.alt = '';
		this.peeked.append( copy );
		this.root.append( this.peeked );
		this.movePeek( event, true );
		animate( this.peeked, { opacity: [ 0, 1 ], scale: [ 0.85, 1 ], duration: 320, ease: 'outCubic' } );
	}

	movePeek( event, now = false ) {
		if ( ! this.peeked ) {
			return;
		}

		const box = this.root.getBoundingClientRect();
		const half = this.peeked.offsetWidth / 2;
		const x = Math.max( 0, Math.min( box.width - ( half * 2 ), event.clientX - box.left - half ) );
		const y = event.clientY - box.top - this.peeked.offsetHeight - 14;

		if ( now ) {
			this.peeked.style.translate = `${ x }px ${ y }px`;
		} else {
			animate( this.peeked, { translate: `${ x }px ${ y }px`, duration: 380, ease: 'outQuart' } );
		}
	}

	unpeek() {
		const old = this.peeked;
		this.peeked = null;

		if ( old ) {
			animate( old, { opacity: 0, duration: 180, onComplete: () => old.remove() } );
		}
	}

	// ------------------------------------------------------------------ Edit Mode

	/** After a redraw: the panel that was open stays open, unless Open At First was changed. */
	recall() {
		const last = remembered[ this.getID() ];

		if ( last && last.first === this.root.dataset.first ) {
			this.open = new Set( [ ...last.open ].filter( ( i ) => i < this.panels.length ) );
		}
	}

	onEditSettingsChange( propertyName ) {
		const index = ( this.getEditSettings( 'activeItemIndex' ) || 0 ) - 1;

		if ( 'activeItemIndex' === propertyName && this.panels?.[ index ] && ! this.open.has( index ) ) {
			this.pick( index );
		}
	}

	onDestroy() {
		if ( this.root ) {
			this.stopMoves();
			this.stops.forEach( ( stop ) => stop() );
			this.seen?.disconnect();
			this.peeked?.remove();
		}

		[ this.viewTimer, this.pointTimer ].forEach( ( timer ) => window.clearTimeout( timer ) );
		window.clearInterval( this.autoTimer );
		super.onDestroy();
	}
}

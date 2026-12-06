import Base from 'refraction-frontend/handlers/base';
// The shared animejs (window.refractionVendors.anime, the `refraction-anime` script the widget depends on).
import { animate } from 'animejs';

/**
 * Sidebar Panel (0.129.0). Docked and floating panels are fixed to their edge; when "Move the page aside" is on, the
 * page gets room for them through a padding on <body> (one per side, the widest panel wins). Below the chosen screen
 * size the panel folds into a button that opens it as a drawer. In Edit Mode the same happens (the preview is the
 * page), and a folded drawer stays open when "Keep the drawer open in Edit Mode" is on so its content can be edited.
 *
 * 0.169.0: a docked or floating panel that "Can be hidden and shown", and the Popup placement (a modal dialog), open
 * and close with the Popup settings: Animation (animejs; none for reduced motion), Behavior (page scroll, overlay
 * click, Escape, closing by itself), Triggers (Popup only), plus a toggle button and "Open when a record is chosen"
 * (`refraction:record-select` from a Records Table). Edit Mode always shows the panel so it can be edited.
 */
const pushes = { left: new Map(), right: new Map() };

const applyPush = ( side ) => {
	const sizes = Array.from( pushes[ side ].values() ),
		size = sizes.length ? Math.max( ...sizes ) : 0,
		body = document.body;

	if ( size ) {
		body.style.setProperty( `--rf-sbp-push-${ side }`, size + 'px' );
		body.classList.add( `rf-sbp-push-${ side }` );
	} else {
		body.style.removeProperty( `--rf-sbp-push-${ side }` );
		body.classList.remove( `rf-sbp-push-${ side }` );
	}
};

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const reducedMotion = () => !! window.matchMedia?.( '(prefers-reduced-motion: reduce)' ).matches;

/** The start (in) or end (out) of each Popup animation, from or to the panel's place. */
const MOTION = {
	fade: {},
	zoom: { scale: 0.92 },
	'slide-up': { translateY: 48 },
	'slide-down': { translateY: -48 },
	'slide-left': { translateX: 48 },
	'slide-right': { translateX: -48 },
};

let locks = 0;
const lockScroll = ( on ) => {
	locks = Math.max( 0, locks + ( on ? 1 : -1 ) );
	document.documentElement.classList.toggle( 'rf-sbp-lock', locks > 0 );
};

// A widget drawn again in Edit Mode gets a new handler; the one before it lets go of the page first.
const live = new Map();
let uid = 0;

export default class SidebarPanel extends Base {
	getDefaultSettings() {
		return { selectors: { root: '.rf-sbp' } };
	}

	onInit() {
		super.onInit();

		this.uid = ++uid;

		const key = this.$element[ 0 ].dataset.id || String( this.uid );

		if ( live.get( key ) && live.get( key ) !== this ) {
			live.get( key ).teardown();
		}

		live.set( key, this );
		this.setup();
	}

	setup() {
		this.teardown();

		this.root = this.$element[ 0 ].querySelector( '.rf-sbp' );

		if ( ! this.root ) {
			return;
		}

		const d = this.root.dataset;

		this.side = 'right' === d.side ? 'right' : 'left';
		this.look = d.look || 'docked';
		this.modal = 'modal' === this.look;
		this.push = 'yes' === d.push && ( 'docked' === this.look || 'floating' === this.look );
		this.collapse = d.collapse || 'tablet';
		this.previewOpen = this.isEdit && 'no' !== d.previewOpen;
		this.panel = this.root.querySelector( '.rf-sbp__panel' );
		this.toggle = this.root.querySelector( '.rf-sbp__toggle' );
		this.overlay = this.root.querySelector( '.rf-sbp__overlay' );
		this.closeBtn = this.panel.querySelector( '.rf-sbp__close' );
		// Edit Mode only: brings back a popup or panel that its Behavior closed, so it can be edited again.
		this.reopen = this.root.querySelector( '.rf-sbp__reopen' );
		this.inlinePreview = this.root.classList.contains( 'is-edit-inline' );
		this.isOpen = false;
		this.cfg = this.readConfig();
		this.canHide = !! this.cfg;
		this.shown = ! this.canHide || this.isEdit || ! this.cfg.hidden;
		this.cleanups = [];

		if ( this.isEdit && this.canHide ) {
			this.root.classList.remove( 'is-hidden' );
		}

		if ( this.canHide ) {
			this.root.classList.toggle( 'is-shown', this.shown );
		}

		if ( this.modal ) {
			this.overlay.hidden = ! this.shown || this.inlinePreview;
		}

		this.onToggle = () => this.pressToggle();
		this.onClose = () => this.pressClose();
		this.onOverlay = () => {
			if ( this.modal ? this.cfg.display.overlay_close : true ) {
				this.pressClose();
			}
		};
		this.onKey = ( event ) => this.key( event );
		this.onResize = () => this.update();
		this.onRecord = () => {
			if ( this.canHide && this.cfg.record ) {
				this.show( 'record' );
			}
		};

		this.onReopen = () => this.show( 'button' );
		this.reopen?.addEventListener( 'click', this.onReopen );
		this.toggle.addEventListener( 'click', this.onToggle );
		this.closeBtn.addEventListener( 'click', this.onClose );
		this.overlay.addEventListener( 'click', this.onOverlay );
		document.addEventListener( 'keydown', this.onKey );
		document.addEventListener( 'refraction:record-select', this.onRecord );
		window.addEventListener( 'resize', this.onResize );

		if ( window.ResizeObserver ) {
			this.observer = new ResizeObserver( () => this.measure() );
			this.observer.observe( this.panel );
		}

		if ( this.modal && ! this.isEdit ) {
			this.watchTriggers( this.cfg.triggers || {} );
		}

		this.update();

		// In Edit Mode the popup starts open: its Behavior (page scroll, closing by itself) applies from the start.
		if ( this.isEdit && this.canHide && this.shown ) {
			this.openBehavior();
		}
	}

	readConfig() {
		try {
			return this.root.dataset.config ? JSON.parse( this.root.dataset.config ) : null;
		} catch ( e ) {
			return null;
		}
	}

	teardown() {
		if ( ! this.root ) {
			return;
		}

		this.reopen?.removeEventListener( 'click', this.onReopen );
		this.toggle.removeEventListener( 'click', this.onToggle );
		this.closeBtn.removeEventListener( 'click', this.onClose );
		this.overlay.removeEventListener( 'click', this.onOverlay );
		document.removeEventListener( 'keydown', this.onKey );
		document.removeEventListener( 'refraction:record-select', this.onRecord );
		window.removeEventListener( 'resize', this.onResize );
		this.observer?.disconnect();
		this.cleanups.forEach( ( fn ) => fn() );
		clearTimeout( this.autoTimer );
		this.motion?.pause();

		if ( this.locked ) {
			this.locked = false;
			lockScroll( false );
		}

		pushes.left.delete( this.uid );
		pushes.right.delete( this.uid );
		applyPush( 'left' );
		applyPush( 'right' );
		this.root = null;
	}

	breakpoint( name ) {
		const list = window.refractionFrontend?.config?.responsive?.activeBreakpoints || {};

		return list[ name ]?.value || ( 'mobile' === name ? 767 : 1024 );
	}

	isFolded() {
		const width = window.innerWidth;

		switch ( this.modal ? 'none' : this.collapse ) {
			case 'all':
				return true;
			case 'mobile':
				return width <= this.breakpoint( 'mobile' );
			case 'tablet':
				return width <= this.breakpoint( 'tablet' );
			default:
				return false;
		}
	}

	update() {
		const folded = this.isFolded();

		this.folded = folded;
		this.root.classList.toggle( 'is-folded', folded );

		if ( folded && this.previewOpen ) {
			this.open( false );
		} else if ( ! folded && this.isOpen ) {
			this.close( false );
		}

		this.measure();
	}

	measure() {
		if ( ! this.root ) {
			return;
		}

		pushes.left.delete( this.uid );
		pushes.right.delete( this.uid );

		if ( this.push && ! this.folded && this.shown ) {
			const gap = 'floating' === this.look ? parseFloat( getComputedStyle( this.root ).getPropertyValue( '--rf-sbp-gap' ) ) || 0 : 0,
				size = Math.round( this.panel.offsetWidth + ( gap * 2 ) );

			if ( size ) {
				pushes[ this.side ].set( this.uid, size );
			}
		}

		applyPush( 'left' );
		applyPush( 'right' );
	}

	/* --------------------------------------------------- folded drawer */

	open( focus = true ) {
		if ( this.isOpen ) {
			return;
		}

		this.isOpen = true;
		this.returnTo = this.root.ownerDocument.activeElement;
		this.root.classList.add( 'is-open' );
		this.toggle.setAttribute( 'aria-expanded', 'true' );

		if ( ! this.previewOpen ) {
			this.overlay.hidden = false;
		}

		if ( focus ) {
			this.panel.focus( { preventScroll: true } );
		}
	}

	close( restore = true ) {
		if ( ! this.isOpen ) {
			return;
		}

		this.isOpen = false;
		this.root.classList.remove( 'is-open' );
		this.toggle.setAttribute( 'aria-expanded', 'false' );
		this.overlay.hidden = true;

		if ( restore && this.returnTo && document.contains( this.returnTo ) ) {
			this.returnTo.focus( { preventScroll: true } );
		}
	}

	/* ------------------------------------------ hide and show (0.169.0) */

	pressToggle() {
		if ( this.folded ) {
			return this.isOpen ? this.close() : this.open();
		}

		if ( this.canHide ) {
			return this.shown ? this.hide() : this.show( 'button' );
		}
	}

	pressClose() {
		if ( this.folded && ! this.modal ) {
			return this.close();
		}

		if ( this.canHide ) {
			this.hide();
		}
	}

	key( event ) {
		if ( 'Escape' === event.key ) {
			if ( this.isOpen && ! this.previewOpen ) {
				this.close();
			} else if ( this.modal && this.shown && this.cfg.display.esc_close ) {
				this.hide();
			}

			return;
		}

		// A modal keeps the keyboard inside while it is open.
		if ( 'Tab' === event.key && this.modal && this.shown && ! this.isEdit ) {
			const items = [ ...this.panel.querySelectorAll( FOCUSABLE ) ].filter( ( el ) => el.offsetWidth || el.offsetHeight );

			if ( ! items.length ) {
				event.preventDefault();
				this.panel.focus();

				return;
			}

			const first = items[ 0 ],
				last = items[ items.length - 1 ],
				active = this.root.ownerDocument.activeElement;

			if ( event.shiftKey && ( active === first || active === this.panel ) ) {
				event.preventDefault();
				last.focus();
			} else if ( ! event.shiftKey && active === last ) {
				event.preventDefault();
				first.focus();
			}
		}
	}

	duration( kind ) {
		const display = this.cfg?.display || {};

		return reducedMotion() || 'none' === display[ 'anim_' + kind ] ? 0 : Number( display[ 'dur_' + kind ] ) || 0;
	}

	/**
	 * Moves the panel in or out with the chosen Popup animation, then calls done.
	 *
	 * @param {string}   kind In or out.
	 * @param {Function} done Called when the motion ends.
	 */
	play( kind, done ) {
		const name = this.cfg.display[ 'anim_' + kind ] || 'fade',
			duration = this.duration( kind ),
			away = { opacity: 0, translateX: 0, translateY: 0, scale: 1, ...( MOTION[ name ] || {} ) },
			home = { opacity: 1, translateX: 0, translateY: 0, scale: 1 },
			props = {};

		this.motion?.pause();

		Object.keys( home ).forEach( ( prop ) => {
			props[ prop ] = 'in' === kind ? [ away[ prop ], home[ prop ] ] : [ home[ prop ], away[ prop ] ];
		} );

		if ( ! duration ) {
			this.panel.style.removeProperty( 'opacity' );
			this.panel.style.removeProperty( 'transform' );
			done();

			return;
		}

		if ( this.modal ) {
			this.motionOverlay = animate( this.overlay, { opacity: 'in' === kind ? [ 0, 1 ] : [ 1, 0 ], duration, ease: 'outQuad' } );
		}

		this.motion = animate( this.panel, {
			...props,
			duration,
			ease: 'in' === kind ? 'outCubic' : 'inCubic',
			onComplete: () => {
				if ( 'in' === kind ) {
					this.panel.style.removeProperty( 'opacity' );
					this.panel.style.removeProperty( 'transform' );
				}

				this.overlay.style.removeProperty( 'opacity' );
				done();
			},
		} );
	}

	show( reason = 'api' ) {
		if ( ! this.canHide || ( this.shown && ! this.leaving ) ) {
			return;
		}

		this.shown = true;
		this.leaving = false;
		this.returnTo = this.root.ownerDocument.activeElement;
		this.root.classList.remove( 'is-hidden' );
		this.root.classList.add( 'is-shown' );
		this.toggle.setAttribute( 'aria-expanded', 'true' );

		if ( this.modal ) {
			this.overlay.hidden = this.inlinePreview;
		}

		this.openBehavior();
		this.measure();
		this.play( 'in', () => {} );

		if ( this.modal || 'button' === reason ) {
			requestAnimationFrame( () => this.panel.focus( { preventScroll: true } ) );
		}

		this.root.dispatchEvent( new CustomEvent( 'refraction:sidebar-panel:shown', { bubbles: true, detail: { reason } } ) );
	}

	/** Popup Behavior while open: no page scroll, and closing by itself after the set time. */
	openBehavior() {
		if ( this.reopen ) {
			this.reopen.hidden = true;
		}

		if ( ! this.modal ) {
			return;
		}

		if ( this.cfg.display.prevent_scroll && ! this.locked && ! this.inlinePreview ) {
			this.locked = true;
			lockScroll( true );
		}

		clearTimeout( this.autoTimer );

		if ( this.cfg.display.autoclose > 0 ) {
			this.autoTimer = setTimeout( () => this.hide(), this.cfg.display.autoclose * 1000 );
		}
	}

	hide() {
		if ( ! this.canHide || ! this.shown || this.leaving ) {
			return;
		}

		this.leaving = true;
		this.toggle.setAttribute( 'aria-expanded', 'false' );
		clearTimeout( this.autoTimer );

		this.play( 'out', () => {
			if ( ! this.root || ! this.leaving ) {
				return;
			}

			this.leaving = false;
			this.shown = false;
			this.root.classList.add( 'is-hidden' );
			this.root.classList.remove( 'is-shown' );

			if ( this.modal ) {
				this.overlay.hidden = true;
			}

			if ( this.locked ) {
				this.locked = false;
				lockScroll( false );
			}

			if ( this.reopen ) {
				this.reopen.hidden = false;
			}

			this.measure();

			if ( this.returnTo && document.contains( this.returnTo ) && this.panel.contains( this.root.ownerDocument.activeElement ) ) {
				this.returnTo.focus( { preventScroll: true } );
			}
		} );
	}

	/* ------------------------------------------------ Popup triggers */

	listen( target, name, fn, options ) {
		target.addEventListener( name, fn, options );
		this.cleanups.push( () => target.removeEventListener( name, fn, options ) );
	}

	/**
	 * The Popup triggers (Popup_Rules::normalize()): the first that fires opens the panel once.
	 *
	 * @param {Object} triggers The triggers that are on.
	 */
	watchTriggers( triggers ) {
		let fired = false;
		const fire = ( reason ) => {
			if ( ! fired && this.root ) {
				fired = true;
				this.cleanups.forEach( ( fn ) => fn() );
				this.cleanups = [];
				this.show( reason );
			}
		};

		if ( triggers.load ) {
			const timer = setTimeout( () => fire( 'load' ), ( triggers.load.delay || 0 ) * 1000 );
			this.cleanups.push( () => clearTimeout( timer ) );
		}

		if ( triggers.scroll ) {
			const check = () => {
				const t = triggers.scroll;

				if ( 'element' === t.mode && t.selector ) {
					const el = document.querySelector( t.selector );

					if ( el && el.getBoundingClientRect().top < window.innerHeight ) {
						fire( 'scroll' );
					}
				} else {
					const max = document.documentElement.scrollHeight - window.innerHeight;

					if ( max <= 0 || ( window.scrollY / max ) * 100 >= ( t.percent || 0 ) ) {
						fire( 'scroll' );
					}
				}
			};

			this.listen( window, 'scroll', check, { passive: true } );
		}

		if ( triggers.scroll_up ) {
			let deepest = window.scrollY;

			this.listen( window, 'scroll', () => {
				deepest = Math.max( deepest, window.scrollY );

				if ( deepest - window.scrollY >= ( triggers.scroll_up.distance || 120 ) ) {
					fire( 'scroll_up' );
				}
			}, { passive: true } );
		}

		if ( triggers.click?.selector ) {
			this.listen( document, 'click', ( event ) => {
				try {
					if ( event.target.closest( triggers.click.selector ) ) {
						event.preventDefault();
						fire( 'click' );
					}
				} catch ( e ) {}
			} );
		}

		if ( triggers.exit ) {
			this.listen( document, 'mouseout', ( event ) => {
				if ( ! event.relatedTarget && event.clientY <= 0 ) {
					fire( 'exit' );
				}
			} );
		}

		if ( triggers.idle ) {
			let timer = 0;
			const reset = () => {
				clearTimeout( timer );
				timer = setTimeout( () => fire( 'idle' ), ( triggers.idle.seconds || 30 ) * 1000 );
			};

			[ 'mousemove', 'keydown', 'scroll', 'touchstart' ].forEach( ( name ) => this.listen( window, name, reset, { passive: true } ) );
			this.cleanups.push( () => clearTimeout( timer ) );
			reset();
		}

		if ( triggers.views ) {
			let views = 0;

			try {
				views = ( parseInt( sessionStorage.getItem( 'rf_sbp_views' ), 10 ) || 0 ) + 1;
				sessionStorage.setItem( 'rf_sbp_views', String( views ) );
			} catch ( e ) {}

			if ( views >= ( triggers.views.count || 2 ) ) {
				fire( 'views' );
			}
		}
	}

	onElementChange() {
		// Layout settings draw the widget again (render_type template); the CSS settings only need a new measure.
		clearTimeout( this.measureTimer );
		this.measureTimer = setTimeout( () => this.measure(), 60 );
	}

	onDestroy() {
		this.teardown();
		super.onDestroy();
	}
}

import Base from 'refraction-frontend/handlers/base';
import { animate, stagger } from 'animejs';

const EASE = 'out(3)';
const EDGE = 12; // The least distance from the edges of the screen, as in the stylesheet.
const INTENT = 90; // How long the pointer rests on another link before its submenu takes over (ms).

/** How the panel opens, from the middle of its button. */
const OPENS = {
	grow: () => ( { opacity: [ 0, 1 ], scale: [ 0.86, 1 ] } ),
	unfold: () => ( { clipPath: [ 'inset(0% 0% 100% 0% round 12px)', 'inset(0% 0% 0% 0% round 12px)' ] } ),
	drop: () => ( { opacity: [ 0, 1 ], translateY: [ -18, 0 ] } ),
	fade: () => ( { opacity: [ 0, 1 ] } ),
};

/** What was open in Edit Mode, by widget: a setting that draws the widget again leaves it as it was. */
const memory = new Map();

/**
 * Tabbed Menu (modules/tabbed-menu): opens and closes the panel, changes the tabs, and shows submenus beside the panel
 * or, where there is no room, under their link.
 */
export default class TabbedMenu extends Base {
	getDefaultSettings() {
		return { selectors: { root: '.rf-tm' } };
	}

	getDefaultElements() {
		return { $root: this.$element.find( this.getSettings( 'selectors.root' ) ) };
	}

	onInit( ...args ) {
		super.onInit( ...args );
		this.root = this.elements.$root[ 0 ];

		if ( ! this.root ) {
			return;
		}

		this.cfg = JSON.parse( this.root.dataset.tm );
		this.panel = this.root.querySelector( '.rf-tm__panel' );
		this.box = this.root.querySelector( '.rf-tm__sheets' );
		this.button = this.root.querySelector( '.rf-tm__button' );
		this.tabs = [ ...this.root.querySelectorAll( '.rf-tm__tab' ) ];
		this.sheets = [ ...this.root.querySelectorAll( '.rf-tm__sheet' ) ];
		this.moving = new Set();
		this.stop = new AbortController();
		const { signal } = this.stop;

		this.root.addEventListener( 'click', ( e ) => this.onClick( e ), { signal } );
		this.root.addEventListener( 'pointerdown', ( e ) => {
			this.finger = 'mouse' !== e.pointerType;
		}, { signal } );
		this.root.addEventListener( 'keydown', ( e ) => this.onKey( e ), { signal } );
		this.root.addEventListener( 'pointerover', ( e ) => this.onOver( e ), { signal } );
		this.root.addEventListener( 'pointerleave', ( e ) => 'mouse' === e.pointerType && this.leave(), { signal } );
		window.addEventListener( 'resize', () => this.isOpen && this.measure(), { signal } );

		if ( ! this.button ) {
			this.isOpen = true;
			this.measure();
		}

		if ( this.isEditable ) {
			this.preview();
			return;
		}

		document.addEventListener( 'pointerdown', ( e ) => this.root.contains( e.target ) || this.away(), { signal } );
		this.root.addEventListener( 'focusout', ( e ) => e.relatedTarget && ! this.root.contains( e.relatedTarget ) && this.away(), { signal } );
	}

	onDestroy( ...args ) {
		this.stop?.abort();
		this.settle?.();
		clearTimeout( this.timer );
		super.onDestroy( ...args );
	}

	/** The widget being edited, not a header around the page being edited. */
	get isEditable() {
		return this.isEdit && !! this.$element.closest( '.refraction-edit-mode, .refraction-edit-area-active' ).length;
	}

	get calm() {
		return window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
	}

	/* ---------- Edit Mode */

	preview() {
		const was = memory.get( this.getID() );
		const same = was && was.preview === this.cfg.preview;

		if ( same && this.sheets[ was.tab ] ) {
			this.show( was.tab, false );
		}

		if ( same ? was.open : 'closed' !== this.cfg.preview ) {
			this.open( false );
		}

		const subs = [ ...this.root.querySelectorAll( '.rf-tm__list > .has-sub' ) ];

		if ( same ? subs[ was.sub ] : 'sub' === this.cfg.preview && subs.length ) {
			const item = same ? subs[ was.sub ] : subs.find( ( one ) => ! one.closest( '[hidden]' ) ) || subs[ 0 ];

			this.reveal( item );
		}

		this.remember();
	}

	remember() {
		if ( this.isEditable ) {
			memory.set( this.getID(), {
				preview: this.cfg.preview,
				open: this.isOpen,
				tab: this.sheets.findIndex( ( sheet ) => ! sheet.hidden ),
				sub: [ ...this.root.querySelectorAll( '.rf-tm__list > .has-sub' ) ].findIndex( ( item ) => item.classList.contains( 'is-open' ) ),
			} );
		}
	}

	/**
	 * A row opened in the panel shows what it stands for.
	 *
	 * @param {string} name
	 */
	onEditSettingsChange( name ) {
		if ( 'activeItemIndex' !== name || ! this.root ) {
			return;
		}

		const one = this.root.querySelector( `[data-row="${ this.getEditSettings( 'activeItemIndex' ) }"]` );

		if ( ! one ) {
			return;
		}

		this.open( false );

		if ( one.matches( '.rf-tm__tab' ) ) {
			this.show( this.tabs.indexOf( one ), false );
			return;
		}

		this.reveal( one.closest( '.rf-tm__list > .rf-tm__item' ) );
	}

	/**
	 * Shows a link: its tab, and its submenu.
	 *
	 * @param {HTMLElement} item
	 */
	reveal( item ) {
		this.show( this.sheets.indexOf( item.closest( '.rf-tm__sheet' ) ), false );

		if ( item.classList.contains( 'has-sub' ) ) {
			this.openSub( item, false );
		} else {
			this.closeSubs();
		}
	}

	/* ---------- the panel */

	open( plays = true ) {
		if ( this.isOpen || ! this.button ) {
			return;
		}

		this.settle?.();
		this.isOpen = true;
		this.panel.hidden = false;
		this.root.classList.add( 'is-open' );
		this.button.setAttribute( 'aria-expanded', 'true' );
		this.name( 1 );
		this.measure();
		this.remember();

		if ( plays && OPENS[ this.cfg.opens ] ) {
			this.play( this.panel, OPENS[ this.cfg.opens ]() );
			this.follow();
		}
	}

	close( plays = true ) {
		if ( ! this.isOpen || ! this.button ) {
			return;
		}

		this.settle?.();
		this.closeSubs();
		this.isOpen = false;
		this.button.setAttribute( 'aria-expanded', 'false' );
		this.name( 0 );
		this.remember();

		const end = () => {
			this.panel.hidden = true;
			this.root.classList.remove( 'is-open' );
		};

		if ( ! plays || ! OPENS[ this.cfg.opens ] || this.calm ) {
			end();
			return;
		}

		const back = Object.fromEntries( Object.entries( OPENS[ this.cfg.opens ]() ).map( ( [ key, [ from, to ] ] ) => [ key, [ to, from ] ] ) );

		this.play( this.panel, back, 0.6, end );
	}

	/** Pressing elsewhere closes the panel, or the submenus of a menu that is always there. */
	away() {
		if ( this.button ) {
			this.close();
		} else {
			this.closeSubs();
		}
	}

	name( open ) {
		if ( this.button.hasAttribute( 'aria-label' ) ) {
			this.button.setAttribute( 'aria-label', this.cfg.words[ open ] );
		}
	}

	/**
	 * Animates and leaves no styles behind: a transform left on the panel or a sheet would move the submenus. Ended by
	 * the clock, as animations stop in a hidden tab.
	 *
	 * @param {HTMLElement}   el
	 * @param {Object}        to
	 * @param {number}        [part=1] Share of the speed.
	 * @param {Function|null} [done]
	 */
	play( el, to, part = 1, done = null ) {
		if ( this.calm ) {
			done?.();
			return;
		}

		const duration = this.cfg.speed * part;
		const motion = animate( el, { ...to, duration, ease: EASE } );
		const end = () => {
			clearTimeout( timer );
			this.moving.delete( end );
			motion.cancel();
			Object.keys( to ).concat( 'transform' ).forEach( ( key ) => {
				el.style[ key.startsWith( 'translate' ) || 'scale' === key ? 'transform' : key ] = '';
			} );
			done?.();
		};
		const timer = setTimeout( end, duration + 30 );

		this.moving.add( end );
		this.settle = () => [ ...this.moving ].forEach( ( stop ) => stop() );
	}

	/** The links come in one after another. */
	follow() {
		const rows = [ ...this.root.querySelectorAll( '.rf-tm__sheet:not([hidden]) .rf-tm__list > .rf-tm__item > .rf-tm__row' ) ];

		if ( ! this.cfg.follow || this.calm || ! rows.length ) {
			return;
		}

		const step = Math.min( 28, 260 / rows.length );
		const motion = animate( rows, { opacity: [ 0, 1 ], translateY: [ 10, 0 ], duration: this.cfg.speed, delay: stagger( step ), ease: EASE } );
		const end = () => {
			clearTimeout( timer );
			this.moving.delete( end );
			motion.cancel();
			rows.forEach( ( row ) => {
				row.style.opacity = '';
				row.style.transform = '';
			} );
		};
		const timer = setTimeout( end, this.cfg.speed + ( step * rows.length ) + 30 );

		this.moving.add( end );
		this.settle = () => [ ...this.moving ].forEach( ( stop ) => stop() );
	}

	/* ---------- places */

	/** Keeps the panel on the screen, and chooses where its submenus open. */
	measure() {
		const wide = document.documentElement.clientWidth;
		const tall = window.innerHeight;

		this.root.classList.add( 'is-measuring' );
		this.root.dataset.sub = 'left';

		if ( this.button ) {
			const root = this.root.getBoundingClientRect();
			const button = this.button.getBoundingClientRect();
			const width = this.panel.offsetWidth;
			const at = { start: button.left, center: button.left + ( ( button.width - width ) / 2 ), end: button.right - width }[ this.root.dataset.side ];
			const left = Math.max( EDGE, Math.min( at, wide - EDGE - width ) );

			this.root.style.setProperty( '--tm-at', `${ left - root.left }px` );
			this.panel.style.transformOrigin = `${ button.left + ( button.width / 2 ) - left }px 0`;
		}

		const box = this.panel.getBoundingClientRect();
		const subs = [ ...this.root.querySelectorAll( '.rf-tm__list > .rf-tm__item > .rf-tm__sub' ) ];
		const need = subs.length ? Math.max( ...subs.map( ( sub ) => sub.offsetWidth ) ) : 0;
		const over = subs.length ? box.left - subs[ 0 ].getBoundingClientRect().right : 0; // The distance set in Style, below 0 over the edge.
		const room = Math.max( 220, tall - box.top - EDGE );
		const fits = { left: box.left - over - need >= 4, right: wide - box.right - over - need >= 4 };
		const wish = 'auto' === this.cfg.side ? ( box.left + ( box.width / 2 ) > wide / 2 ? 'left' : 'right' ) : this.cfg.side; // eslint-disable-line no-nested-ternary
		const other = 'left' === wish ? 'right' : 'left';
		const side = fits[ wish ] ? wish : fits[ other ] && other;

		this.root.style.setProperty( '--tm-room', `${ room }px` );
		this.root.classList.remove( 'is-measuring' );
		this.root.dataset.sub = 'beside' === this.cfg.sub && side && ( ! this.button || box.height <= room ) ? side : 'under';
		this.root.querySelectorAll( '.rf-tm__list > .is-open' ).forEach( ( item ) => this.place( item ) );
	}

	get beside() {
		return 'under' !== this.root.dataset.sub;
	}

	/**
	 * A submenu beside the panel stands level with its link, and stays on the screen.
	 *
	 * @param {HTMLElement} item
	 */
	place( item ) {
		if ( ! this.beside ) {
			return;
		}

		const sub = item.querySelector( '.rf-tm__sub' );
		const row = item.querySelector( '.rf-tm__row' ).getBoundingClientRect();
		const box = this.panel.getBoundingClientRect();
		const top = row.top + ( ( row.height - sub.offsetHeight ) / 2 );
		const most = Math.max( EDGE, window.innerHeight - EDGE - sub.offsetHeight );
		// Only where the link itself is on the screen: one below it keeps its submenu beside it.
		const kept = row.bottom > 0 && row.top < window.innerHeight ? Math.min( Math.max( EDGE, top ), most ) : top;

		sub.style.setProperty( '--tm-top', `${ kept - box.top - this.panel.clientTop }px` );
	}

	/* ---------- tabs */

	show( n, plays = true ) {
		const now = this.sheets.findIndex( ( sheet ) => ! sheet.hidden );

		if ( n < 0 || n === now || ! this.sheets[ n ] ) {
			return;
		}

		this.settle?.();
		this.closeSubs();

		const tall = this.box.offsetHeight;

		this.sheets.forEach( ( sheet, i ) => {
			sheet.hidden = i !== n;
		} );
		this.tabs.forEach( ( tab, i ) => {
			tab.setAttribute( 'aria-selected', i === n ? 'true' : 'false' );
			tab.tabIndex = i === n ? 0 : -1;
		} );
		this.tabs[ n ]?.scrollIntoView?.( { block: 'nearest', inline: 'nearest' } );

		if ( this.isOpen ) {
			this.measure();
		}

		this.remember();

		if ( ! plays || 'none' === this.cfg.changes || this.calm ) {
			return;
		}

		const next = this.box.offsetHeight;

		if ( next !== tall ) {
			this.box.style.overflow = 'clip';
			this.play( this.box, { height: [ `${ tall }px`, `${ next }px` ] }, 1, () => {
				this.box.style.overflow = '';
			} );
		}

		this.play( this.sheets[ n ], 'fade' === this.cfg.changes ? { opacity: [ 0, 1 ] } : { opacity: [ 0, 1 ], translateX: [ n > now ? 28 : -28, 0 ] } );
	}

	/* ---------- submenus */

	openSub( item, plays = true ) {
		clearTimeout( this.timer );
		this.waiting = null;

		if ( item.classList.contains( 'is-open' ) ) {
			return;
		}

		this.closeSubs( item );
		this.mark( item, true );

		const first = item.matches( '.rf-tm__list > .rf-tm__item' );

		if ( first ) {
			this.place( item );
		}

		this.remember();

		if ( ! plays || this.calm ) {
			return;
		}

		const sub = item.querySelector( ':scope > .rf-tm__sub' );

		if ( this.beside && first ) {
			this.play( sub, { opacity: [ 0, 1 ], translateX: [ 'left' === this.root.dataset.sub ? 14 : -14, 0 ] }, 0.7 );
			return;
		}

		sub.style.overflow = 'clip';
		this.play( sub, { height: [ '0px', `${ sub.offsetHeight }px` ], opacity: [ 0, 1 ] }, 1, () => {
			sub.style.overflow = '';
		} );
	}

	mark( item, on ) {
		item.classList.toggle( 'is-open', on );
		item.querySelector( ':scope > .rf-tm__row > .rf-tm__more' )?.setAttribute( 'aria-expanded', on ? 'true' : 'false' );
	}

	/** @param {HTMLElement} [but] This one, and those it stands in, stay open. */
	closeSubs( but ) {
		clearTimeout( this.timer );
		this.waiting = null;
		this.root.querySelectorAll( '.rf-tm__item.is-open' ).forEach( ( item ) => {
			if ( ! but || ! item.contains( but ) ) {
				this.mark( item, false );
			}
		} );
	}

	/* ---------- hands */

	onClick( e ) {
		if ( e.target.closest( '.rf-tm__button' ) ) {
			this[ this.isOpen ? 'close' : 'open' ]();
			return;
		}

		const tab = e.target.closest( '.rf-tm__tab' );

		if ( tab ) {
			this.show( this.tabs.indexOf( tab ) );
			return;
		}

		const item = e.target.closest( '.rf-tm__item' );
		const row = item && e.target.closest( '.rf-tm__row' );

		if ( ! row ) {
			return;
		}

		const link = e.target.closest( '.rf-tm__link' );
		const isOpen = item.classList.contains( 'is-open' );

		if ( item.classList.contains( 'has-sub' ) ) {
			const goes = link && link.href && '#' !== link.getAttribute( 'href' );
			// With a mouse beside the panel the submenu is open already: the link goes to its page.
			const opens = ! isOpen && 'open' === this.cfg.press && ( this.finger || ! this.beside ) && ! ( e.ctrlKey || e.metaKey || e.shiftKey ) && e.detail > 0;

			if ( ! goes || opens ) {
				e.preventDefault();
				if ( isOpen ) {
					this.closeSubs( item.parentElement.closest( '.rf-tm__item' ) );
					this.remember();
				} else {
					this.openSub( item );
				}
				return;
			}
		}

		// A place on this page: the menu makes way.
		if ( link?.hash && link.pathname === window.location.pathname && link.search === window.location.search && link.hash.length > 1 ) {
			this.close();
		}
	}

	onOver( e ) {
		if ( 'mouse' !== e.pointerType || ! this.beside ) {
			return;
		}

		const item = e.target.closest( '.rf-tm__list > .rf-tm__item' );
		const now = this.root.querySelector( '.rf-tm__list > .is-open' );

		if ( item && item === now ) {
			clearTimeout( this.timer );
			this.waiting = null;
			return;
		}

		if ( ! item?.classList.contains( 'has-sub' ) ) {
			this.leave();
			return;
		}

		if ( this.waiting !== item ) {
			clearTimeout( this.timer );
			this.waiting = item;
			// The way to an open submenu may cross other links.
			this.timer = setTimeout( () => this.openSub( item ), now ? INTENT : 0 );
		}
	}

	leave() {
		if ( ! this.beside || 'leave' === this.waiting || this.isEditable || ! this.root.querySelector( '.rf-tm__list > .is-open' ) ) {
			if ( this.waiting && 'leave' !== this.waiting ) {
				clearTimeout( this.timer );
				this.waiting = null;
			}
			return;
		}

		clearTimeout( this.timer );
		this.waiting = 'leave';
		this.timer = setTimeout( () => this.closeSubs(), this.cfg.hold );
	}

	onKey( e ) {
		if ( 'Escape' === e.key ) {
			this.escape( e );
			return;
		}

		const n = this.tabs.indexOf( e.target );

		if ( n < 0 ) {
			return;
		}

		const step = 'rtl' === getComputedStyle( this.root ).direction ? -1 : 1;
		const last = this.tabs.length - 1;
		const to = { ArrowRight: n + step, ArrowLeft: n - step, Home: 0, End: last }[ e.key ];

		if ( undefined === to ) {
			return;
		}

		e.preventDefault();
		const next = ( to + last + 1 ) % ( last + 1 );

		this.show( next );
		this.tabs[ next ].focus();
	}

	/**
	 * First the submenu somebody is in, then the panel; the keyboard goes back to what opened it.
	 *
	 * @param {KeyboardEvent} e
	 */
	escape( e ) {
		const item = e.target.closest( '.rf-tm__item.is-open' );

		if ( item ) {
			e.stopPropagation();
			this.closeSubs( item.parentElement.closest( '.rf-tm__item' ) );
			item.querySelector( '.rf-tm__more' ).focus();
		} else if ( this.isOpen && this.button ) {
			e.stopPropagation();
			this.close();
			this.button.focus();
		}
	}
}

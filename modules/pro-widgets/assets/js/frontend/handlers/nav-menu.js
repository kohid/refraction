/**
 * The shared animejs, read when it is needed instead of imported: a menu is on every page, and the script is loaded only
 * for the settings that move with it (Nav_Menu::load_animations()).
 */
const anime = () => window.refractionVendors?.anime;

const still = () => window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

/** How far a submenu stays from the screen's edge (px). */
const EDGE = 8;

/**
 * Takes off what animejs leaves on elements, so the CSS look is back.
 *
 * @param {Element[]} els The elements.
 */
const clear = ( els ) => els.forEach( ( el ) => [ 'opacity', 'transform' ].forEach( ( prop ) => el.style.removeProperty( prop ) ) );

export default class NavMenu extends refractionModules.frontend.handlers.Base {
	getDefaultSettings() {
		return {
			selectors: {
				nav: '.refraction-nav-menu',
				toggle: '.refraction-nav-menu__toggle',
				subToggle: '.refraction-nav-menu__subtoggle',
				item: '.refraction-nav-menu__item',
				panel: '.refraction-nav-menu__panel',
				list: '.refraction-nav-menu__list',
				glide: '.refraction-nav-menu__glide',
				close: '.refraction-nav-menu__close, .refraction-nav-menu__backdrop',
			},
		};
	}

	getDefaultElements() {
		const selectors = this.getSettings( 'selectors' );

		return {
			$nav: this.$element.find( selectors.nav ),
			$toggle: this.$element.find( selectors.toggle ),
			$panel: this.$element.find( selectors.panel ),
		};
	}

	// Handlers are bound here (not as class fields): the base class calls bindEvents() from its constructor,
	// before class fields exist.
	bindEvents() {
		const selectors = this.getSettings( 'selectors' );

		this.boundDocumentClick = this.onDocumentClick.bind( this );
		this.boundResize = this.stretch.bind( this );
		this.elements.$toggle.on( 'click', this.onToggleClick.bind( this ) );
		this.elements.$nav.on( 'click', selectors.close, () => this.close() );
		jQuery( window ).on( 'resize', this.boundResize );
		this.elements.$nav.on( 'click', selectors.subToggle, this.onSubToggleClick.bind( this ) );
		this.elements.$nav.on( 'keydown', this.onKeyDown.bind( this ) );
		jQuery( document ).on( 'click', this.boundDocumentClick );

		this.boundBrandScroll = () => {
			if ( ! this.brandFrame ) {
				this.brandFrame = requestAnimationFrame( () => {
					this.brandFrame = 0;
					this.updateBrand();
				} );
			}
		};
		window.addEventListener( 'scroll', this.boundBrandScroll, { passive: true } );
		this.updateBrand( true );
		this.bindFullMenu();
	}

	/** What the full menu (not the hamburger) needs a script for (0.202.0). */
	bindFullMenu() {
		const { item } = this.getSettings( 'selectors' ),
			$nav = this.elements.$nav;

		this.opened = new Set();

		$nav.on( 'mouseenter focusin', item, ( event ) => this.onItemEnter( event.currentTarget, event.type ) );
		$nav.on( 'mouseleave focusout', item, ( event ) => {
			if ( ! event.currentTarget.contains( event.relatedTarget ) ) {
				this.opened.delete( event.currentTarget );
			}
		} );
		$nav.on( 'mouseleave', this.getSettings( 'selectors' ).list, () => this.glide() );
		$nav.on( 'focusout', ( event ) => {
			if ( ! $nav[ 0 ].contains( event.relatedTarget ) ) {
				this.glide();
			}
		} );

		// The More item goes nowhere: a click opens it.
		$nav.on( 'click', '.refraction-nav-menu__item--more > .refraction-nav-menu__link', ( event ) => {
			event.preventDefault();
			jQuery( event.currentTarget ).siblings( this.getSettings( 'selectors' ).subToggle ).trigger( 'click' );
		} );

		// The room the menu has: its parent's width, which moving items to More does not change.
		const parent = this.$element[ 0 ]?.parentElement;

		if ( parent && window.ResizeObserver ) {
			this.roomObserver = new ResizeObserver( ( [ entry ] ) => {
				if ( Math.abs( entry.contentRect.width - ( this.room || 0 ) ) >= 1 ) {
					this.room = entry.contentRect.width;
					this.arrange();
				}
			} );
			this.roomObserver.observe( parent );

			// The first item stays in the row: its size tells that the words did (a font, Edit Mode, undo).
			const first = this.elements.$nav.find( item )[ 0 ];

			if ( first ) {
				this.sizeObserver = new ResizeObserver( () => this.arrange() );
				this.sizeObserver.observe( first );
			}
		}

		this.boundArrange = this.arrange.bind( this );
		jQuery( window ).on( 'resize', this.boundArrange );
		this.arrange();
	}

	/** Side by side or stacked, not behind the hamburger. */
	isFull() {
		const wrap = this.elements.$nav.children( '.refraction-nav-menu__toggle-wrap' )[ 0 ];

		return !! wrap && 'none' === getComputedStyle( wrap ).display;
	}

	has( name ) {
		return this.$element.hasClass( 'refraction-nav-menu--' + name );
	}

	/** After a change of size: the items that fit, the submenus on the screen, the gliding mark at its item. */
	arrange() {
		if ( ! this.elements.$nav[ 0 ]?.isConnected ) {
			return;
		}

		this.fitItems();
		this.placeSubs();
		this.glide( null, true );
		this.showCurrent();
	}

	topItems( list ) {
		return Array.from( list.children ).filter( ( el ) => el.classList.contains( 'refraction-nav-menu__item' ) );
	}

	/** When It Does Not Fit > More: the items past the row's end move into the More item's submenu, and back. */
	fitItems() {
		const nav = this.elements.$nav[ 0 ],
			list = nav.querySelector( this.getSettings( 'selectors' ).list );

		if ( ! list ) {
			return;
		}

		const old = list.querySelector( ':scope > .refraction-nav-menu__item--more' );

		if ( old ) {
			Array.from( old.querySelector( '.refraction-nav-menu__sub' ).children ).forEach( ( item ) => {
				item.querySelector( ':scope > .refraction-nav-menu__link' ).classList.remove( 'refraction-nav-menu__link--sub' );
				list.insertBefore( item, old );
			} );
			old.remove();
		}

		nav.classList.remove( 'is-fitting' );

		const template = nav.querySelector( '.refraction-nav-menu__more' );

		if ( ! template || ! this.has( 'fit-more' ) || ! this.isFull() ) {
			return;
		}

		nav.classList.add( 'is-fitting', 'is-measuring' );

		const items = this.topItems( list ),
			style = getComputedStyle( list ),
			gap = parseFloat( style.columnGap ) || 0,
			room = list.clientWidth - parseFloat( style.paddingLeft ) - parseFloat( style.paddingRight ),
			widths = items.map( ( item ) => item.getBoundingClientRect().width ),
			total = widths.reduce( ( sum, width ) => sum + width + gap, -gap );

		if ( total > room + 0.5 ) {
			list.appendChild( template.content.cloneNode( true ) );

			const more = list.lastElementChild,
				sub = more.querySelector( '.refraction-nav-menu__sub' );
			let used = more.getBoundingClientRect().width,
				count = 0;

			while ( count < items.length && used + widths[ count ] + gap <= room + 0.5 ) {
				used += widths[ count ] + gap;
				count++;
			}

			items.slice( count ).forEach( ( item ) => {
				item.querySelector( ':scope > .refraction-nav-menu__link' ).classList.add( 'refraction-nav-menu__link--sub' );
				sub.appendChild( item );
			} );

			more.classList.toggle( 'current-menu-ancestor', !! sub.querySelector( '.current-menu-item' ) );
		}

		nav.classList.remove( 'is-measuring' );
	}

	/**
	 * Keeps every submenu on the screen: one that would leave it moves over, or opens on its item's other side. Counted
	 * from the layout, as the opening animations move and scale what can be measured.
	 */
	placeSubs() {
		this.elements.$nav[ 0 ].querySelectorAll( '.refraction-nav-menu__sub' ).forEach( ( sub ) => {
			sub.classList.remove( 'is-flipped', 'is-flipped-right', 'is-inline' );
			sub.style.removeProperty( '--refraction-nav-sub-shift' );
		} );

		if ( ! this.isFull() || this.has( 'layout-columns' ) || ( this.has( 'layout-vertical' ) && ! this.has( 'vsub-right' ) && ! this.has( 'vsub-left' ) ) ) {
			return;
		}

		const width = document.documentElement.clientWidth,
			subOf = ( item ) => item.querySelector( ':scope > .refraction-nav-menu__sub' );

		const place = ( item, left, below ) => {
			const sub = subOf( item );

			if ( ! sub ) {
				return;
			}

			const size = sub.offsetWidth;
			let at = left + sub.offsetLeft;

			if ( below ) {
				if ( this.has( 'sub-align-center' ) ) {
					at -= size / 2;
				}

				const shift = Math.max( EDGE, Math.min( at, width - EDGE - size ) ) - at;

				if ( Math.abs( shift ) >= 1 ) {
					sub.style.setProperty( '--refraction-nav-sub-shift', shift + 'px' );
					at += shift;
				}
			} else {
				const toRight = sub.offsetLeft > 0,
					fitsLeft = left - size >= 0,
					fitsRight = left + item.offsetWidth + size <= width;

				if ( ! fitsLeft && ! fitsRight && this.has( 'layout-vertical' ) && item.parentElement.matches( this.getSettings( 'selectors' ).list ) && item.offsetWidth > size * 2 ) {
					// A menu as wide as the page: over the end of its own item, whose words stay in view.
					sub.style.setProperty( '--refraction-nav-sub-shift', ( toRight ? width - EDGE - size - at : EDGE - at ) + 'px' );
				} else if ( ! fitsLeft && ! fitsRight ) {
					// No room at either side (a phone): under its item, opened by its button.
					sub.classList.add( 'is-inline' );
				} else if ( toRight && ! fitsRight ) {
					sub.classList.add( 'is-flipped' );
				} else if ( ! toRight && ! fitsLeft ) {
					sub.classList.add( 'is-flipped-right' );
				}

				at = left + sub.offsetLeft;
			}

			this.topItems( sub ).forEach( ( child ) => place( child, at + sub.clientLeft + child.offsetLeft, false ) );
		};

		this.elements.$nav[ 0 ].querySelectorAll( this.getSettings( 'selectors' ).list ).forEach( ( list ) => {
			this.topItems( list ).forEach( ( item ) => place( item, item.getBoundingClientRect().left, ! this.has( 'layout-vertical' ) ) );
		} );
	}

	/** One line to swipe: the current page's item is in view from the start. */
	showCurrent() {
		if ( ! this.has( 'fit-swipe' ) || ! this.isFull() ) {
			return;
		}

		this.elements.$nav.find( this.getSettings( 'selectors' ).list ).each( ( i, list ) => {
			const now = this.restItem( list );

			if ( now ) {
				list.scrollLeft = now.offsetLeft - ( ( list.clientWidth - now.offsetWidth ) / 2 );
			}
		} );
	}

	restItem( list ) {
		return this.topItems( list ).find( ( item ) => item.matches( '.current-menu-item, .current-menu-ancestor' ) );
	}

	onItemEnter( item, type ) {
		if ( ! this.isFull() ) {
			return;
		}

		const isTop = item.parentElement.matches( this.getSettings( 'selectors' ).list );

		if ( isTop ) {
			this.glide( item );
		}

		// Once per visit: words changed under a resting pointer count as entering again.
		if ( ! this.opened.has( item ) ) {
			this.opened.add( item );

			if ( isTop && 'focusin' !== type ) {
				this.wave( item );
			}

			this.comeIn( this.subItems( item ), 'sub_items_in' );
		}
	}

	subItems( item ) {
		return Array.from( item.querySelectorAll( ':scope > .refraction-nav-menu__sub > .refraction-nav-menu__item' ) );
	}

	/**
	 * Items come in one by one.
	 *
	 * @param {Element[]} els     The items.
	 * @param {string}    setting The setting that says how ('' is all at once).
	 */
	comeIn( els, setting ) {
		const how = this.getElementSettings( setting );

		if ( ! how || ! els.length || ! anime() || still() || ( 'sub_items_in' === setting && this.has( 'layout-columns' ) ) ) {
			return;
		}

		const lib = anime(),
			move = { up: { translateY: [ 14, 0 ] }, side: { translateX: [ -18, 0 ] } }[ how ] || {};

		this.moving?.forEach( ( run ) => run.els.some( ( el ) => els.includes( el ) ) && run.play.pause() );
		this.moving = [ {
			els,
			play: lib.animate( els, {
				opacity: [ 0, 1 ],
				...move,
				duration: 380,
				delay: lib.stagger( Math.min( 55, 500 / els.length ), { start: 60 } ),
				ease: 'outCubic',
				onComplete: () => clear( els ),
			} ),
		} ];
	}

	/**
	 * Words on hover > Letters jump one by one. The words are cut into letters only while they move, so they are read,
	 * copied and spaced as words.
	 *
	 * @param {Element} item The menu item.
	 */
	wave( item ) {
		const words = item.querySelector( ':scope > .refraction-nav-menu__link > .refraction-nav-menu__text' ),
			lib = anime();

		if ( ! this.has( 'words-wave' ) || ! words || words.children.length || ! lib || still() ) {
			return;
		}

		const text = words.textContent,
			letters = Array.from( text ).map( ( letter ) => {
				const span = document.createElement( 'span' );

				span.className = 'refraction-nav-menu__letter';
				span.textContent = letter;

				return span;
			} );

		words.replaceChildren( ...letters );
		lib.animate( letters, {
			translateY: [ { to: '-0.35em', duration: 130, ease: 'outQuad' }, { to: 0, duration: 320, ease: 'outBounce' } ],
			delay: lib.stagger( Math.min( 32, 400 / letters.length ) ),
			onComplete: () => {
				words.textContent = text;
			},
		} );
	}

	/**
	 * Hover Effect > glides: one mark for the whole row, moved to the item the pointer is on, and back to the current
	 * page's item (or away).
	 *
	 * @param {Element|null} target  The item, or null to rest.
	 * @param {boolean}      instant Without moving there.
	 */
	glide( target = null, instant = false ) {
		const { list: listSelector, glide } = this.getSettings( 'selectors' ),
			line = this.has( 'fx-glide-line' ),
			on = ( line || this.has( 'fx-glide-box' ) ) && this.isFull();

		this.elements.$nav.find( listSelector ).each( ( i, list ) => {
			let mark = list.querySelector( ':scope > ' + glide );

			if ( ! on ) {
				mark?.remove();
				this.topItems( list ).forEach( ( el ) => el.classList.remove( 'is-glided' ) );

				return;
			}

			if ( ! mark ) {
				mark = document.createElement( 'li' );
				mark.className = glide.slice( 1 );
				mark.setAttribute( 'aria-hidden', 'true' );
				list.appendChild( mark );
			}

			let item = target && list.contains( target ) ? target : null;

			if ( ! item && ! target && ! this.has( 'current-no' ) ) {
				item = this.restItem( list );
			}

			this.topItems( list ).forEach( ( el ) => el.classList.toggle( 'is-glided', el === item ) );
			this.moveMark( mark, item, line, instant );
		} );
	}

	moveMark( mark, item, line, instant ) {
		const lib = anime(),
			style = getComputedStyle( this.$element[ 0 ] ),
			speed = still() || instant ? 0 : parseFloat( style.getPropertyValue( '--refraction-nav-pointer-speed' ) ) || 380,
			shown = '1' === mark.dataset.shown;

		// The last move is let go where it is: the next one starts there.
		this.gliding?.get( mark )?.pause();
		mark.dataset.shown = item ? '1' : '';

		let to = { opacity: 0 };

		if ( item ) {
			const box = line ? this.lineBox( item, style ) : { left: item.offsetLeft, top: item.offsetTop, width: item.offsetWidth, height: item.offsetHeight };

			to = { translateX: box.left, translateY: box.top, width: box.width, height: box.height, opacity: 1 };
		}

		const set = ( values ) => Object.assign( mark.style, {
			transform: `translateX(${ values.translateX }px) translateY(${ values.translateY }px)`,
			width: values.width + 'px',
			height: values.height + 'px',
		} );

		if ( ! lib || ! speed ) {
			if ( item ) {
				set( to );
			}

			mark.style.opacity = to.opacity;

			return;
		}

		// It comes up at the first item it goes to, instead of flying in from the corner.
		if ( item && ! shown && Number( getComputedStyle( mark ).opacity ) < 0.05 ) {
			lib.utils.set( mark, { translateX: to.translateX, translateY: to.translateY, width: to.width, height: to.height } );
		}

		this.gliding = this.gliding || new Map();
		this.gliding.set( mark, lib.animate( mark, { ...to, duration: speed, ease: 'outExpo' } ) );
	}

	/**
	 * Where the line goes: under the words, with the pointer's Width, Height, Position and Distance.
	 *
	 * @param {Element}             item  The menu item.
	 * @param {CSSStyleDeclaration} style The widget's computed style.
	 */
	lineBox( item, style ) {
		const link = item.querySelector( ':scope > .refraction-nav-menu__link' ),
			words = link.querySelector( '.refraction-nav-menu__text' ),
			read = ( name ) => style.getPropertyValue( '--refraction-nav-pointer-' + name ).trim(),
			// From the layout, not the screen: the words may be growing or moving (Words on hover).
			linkStyle = getComputedStyle( link ),
			padLeft = parseFloat( linkStyle.paddingLeft ),
			inner = words && 'inline' !== getComputedStyle( words ).display ? words.offsetWidth : link.clientWidth - padLeft - parseFloat( linkStyle.paddingRight ),
			size = ( value, whole, fallback ) => {
				const number = parseFloat( value );

				if ( isNaN( number ) ) {
					return fallback;
				}

				return number * ( value.endsWith( '%' ) ? whole / 100 : value.endsWith( 'em' ) ? parseFloat( linkStyle.fontSize ) : 1 ); // eslint-disable-line no-nested-ternary
			},
			width = size( read( 'width' ), inner, inner ),
			height = size( read( 'size' ), 0, 2 ),
			position = read( 'pos' );

		return {
			left: item.offsetLeft + link.offsetLeft + padLeft + ( ( inner - width ) * ( '' === position ? 0.5 : parseFloat( position ) ) ),
			top: item.offsetTop + link.offsetTop + link.offsetHeight - height - size( read( 'offset' ), 0, 0 ),
			width,
			height,
		};
	}

	/**
	 * Logo or Site Title: shown only once the page is scrolled down past the scroll point ('after'), or until then
	 * ('before'), with is-brand-hidden; past it the nav has is-scrolled for the After Scrolling look. The animations
	 * are CSS (nav-menu.scss); the first state is set without animating.
	 *
	 * @param {boolean} instant Set the state without its animation.
	 */
	updateBrand( instant = false ) {
		const $nav = this.elements.$nav;
		const show = this.getElementSettings( 'bar_brand_show' ) || 'always';

		if ( ! this.getElementSettings( 'bar_brand' ) ) {
			$nav.removeClass( 'is-brand-hidden is-scrolled' );
			return;
		}

		const offset = Math.max( 0, Number( this.getElementSettings( 'bar_brand_offset' ) ) || 0 );
		const scrolled = ( window.scrollY || document.documentElement.scrollTop ) >= offset;
		const hidden = 'always' !== show && ( 'after' === show ? ! scrolled : scrolled );

		if ( hidden === $nav.hasClass( 'is-brand-hidden' ) && scrolled === $nav.hasClass( 'is-scrolled' ) && ! instant ) {
			return;
		}

		if ( instant ) {
			$nav.addClass( 'is-brand-instant' );
		}

		// Is-scrolled: Style > Logo or Site Title > After Scrolling.
		$nav.toggleClass( 'is-brand-hidden', hidden ).toggleClass( 'is-scrolled', scrolled );

		if ( instant ) {
			void $nav[ 0 ]?.offsetWidth; // eslint-disable-line no-void
			requestAnimationFrame( () => $nav.removeClass( 'is-brand-instant' ) );
		}
	}

	onElementChange( setting ) {
		if ( 0 === setting.indexOf( 'bar_brand' ) ) {
			this.updateBrand( true );
		}

		// Edit Mode: the classes and sizes a setting changes are there in the next frame.
		cancelAnimationFrame( this.arrangeFrame );
		this.arrangeFrame = requestAnimationFrame( () => this.arrange() );
	}

	onDestroy() {
		super.onDestroy();
		jQuery( document ).off( 'click', this.boundDocumentClick );
		jQuery( window ).off( 'resize', this.boundResize );
		jQuery( window ).off( 'resize', this.boundArrange );
		this.roomObserver?.disconnect();
		this.sizeObserver?.disconnect();
		cancelAnimationFrame( this.arrangeFrame );
		window.removeEventListener( 'scroll', this.boundBrandScroll );
		cancelAnimationFrame( this.brandFrame );
		this.lockPage( false );
	}

	setMenuOpen( open ) {
		const $nav = this.elements.$nav;

		clearTimeout( this.closingTimer );
		this.elements.$toggle.attr( 'aria-expanded', open ? 'true' : 'false' );

		if ( open ) {
			$nav.removeClass( 'is-closing' ).addClass( 'is-open' );
			this.stretch();
			this.lockPage( true );
			this.comeIn( this.elements.$panel.find( '.refraction-nav-menu__list > .refraction-nav-menu__item, .refraction-nav-menu__panel-buttons' ).get(), 'panel_items_in' );

			return;
		}

		if ( ! $nav.hasClass( 'is-open' ) ) {
			return;
		}

		// Closing plays the panel's animation backwards, then hides it.
		const duration = this.panelDuration();

		this.lockPage( false );

		if ( ! duration ) {
			$nav.removeClass( 'is-open is-closing' );

			return;
		}

		$nav.addClass( 'is-closing' );
		this.closingTimer = setTimeout( () => $nav.removeClass( 'is-open is-closing' ), duration );
	}

	close() {
		this.closeAllSubs();
		this.setMenuOpen( false );
	}

	/** The panel's animation length in ms (0 when it has none or is not shown). */
	panelDuration() {
		const panel = this.elements.$panel[ 0 ];

		if ( ! panel || 'none' === getComputedStyle( panel ).display || 'none' === getComputedStyle( panel ).animationName ) {
			return 0;
		}

		return parseFloat( getComputedStyle( panel ).animationDuration ) * 1000 || 0;
	}

	/** A dropdown stretched to the screen: offset it to the screen's left edge. */
	stretch() {
		const nav = this.elements.$nav[ 0 ];

		if ( nav ) {
			nav.style.setProperty( '--refraction-nav-stretch-left', ( -nav.getBoundingClientRect().left ) + 'px' );
			// The page's width without the scrollbar (100vw includes it and would scroll sideways).
			nav.style.setProperty( '--refraction-nav-stretch-width', document.documentElement.clientWidth + 'px' );
		}
	}

	/**
	 * A panel over the whole page (side or full screen) keeps the page from scrolling under it.
	 *
	 * @param {boolean} lock Lock (true) or release (false) the page's scrolling.
	 */
	lockPage( lock ) {
		const panel = this.elements.$panel[ 0 ],
			covers = lock && panel && 'fixed' === getComputedStyle( panel ).position;

		document.documentElement.classList.toggle( 'refraction-nav-menu-locked', !! covers );
	}

	setSubOpen( $item, open ) {
		$item.toggleClass( 'is-open', open );
		$item.children( this.getSettings( 'selectors' ).subToggle ).attr( 'aria-expanded', open ? 'true' : 'false' );

		if ( open && ! this.opened.has( $item[ 0 ] ) && ! this.isFull() ) {
			this.comeIn( this.subItems( $item[ 0 ] ), 'sub_items_in' );
		}

		if ( ! open ) {
			// Closing a parent closes everything below it.
			$item.find( this.getSettings( 'selectors' ).item + '.is-open' ).each( ( i, el ) => this.setSubOpen( jQuery( el ), false ) );
		}
	}

	onToggleClick() {
		this.playClickAnimation();

		// While it is closing, a click opens it again.
		const open = ! this.elements.$nav.hasClass( 'is-open' ) || this.elements.$nav.hasClass( 'is-closing' );

		this.setMenuOpen( open );

		if ( ! open ) {
			this.closeAllSubs();
		}
	}

	// The button's click animation (Hamburger Button > Click Animation) is a CSS animation on is-clicked: taken off and
	// put back so every click plays it again.
	playClickAnimation() {
		const button = this.elements.$toggle[ 0 ];

		if ( ! button ) {
			return;
		}

		button.classList.remove( 'is-clicked' );
		void button.offsetWidth; // eslint-disable-line no-void -- restarts the animation.
		button.classList.add( 'is-clicked' );
		clearTimeout( this.clickTimer );
		this.clickTimer = setTimeout( () => button.classList.remove( 'is-clicked' ), 700 );
	}

	onSubToggleClick( event ) {
		const $item = jQuery( event.currentTarget ).closest( this.getSettings( 'selectors' ).item );

		// Close siblings so only one branch is open per level.
		$item.siblings( '.is-open' ).each( ( i, el ) => this.setSubOpen( jQuery( el ), false ) );
		this.setSubOpen( $item, ! $item.hasClass( 'is-open' ) );
	}

	closeAllSubs() {
		this.elements.$nav.find( this.getSettings( 'selectors' ).item + '.is-open' ).each( ( i, el ) => this.setSubOpen( jQuery( el ), false ) );
	}

	onKeyDown( event ) {
		if ( 'Escape' !== event.key ) {
			return;
		}

		const hadSub = this.elements.$nav.find( this.getSettings( 'selectors' ).item + '.is-open' ).length > 0;

		this.closeAllSubs();

		if ( this.elements.$nav.hasClass( 'is-open' ) ) {
			this.setMenuOpen( false );
			this.elements.$toggle.trigger( 'focus' );
		} else if ( hadSub ) {
			this.elements.$nav.find( ':focus' ).trigger( 'blur' );
		}
	}

	onDocumentClick( event ) {
		if ( ! this.elements.$nav.hasClass( 'is-open' ) && ! this.elements.$nav.find( '.is-open' ).length ) {
			return;
		}

		if ( ! jQuery( event.target ).closest( this.elements.$nav ).length ) {
			this.closeAllSubs();
			this.setMenuOpen( false );
		}
	}
}

import Base from 'refraction-frontend/handlers/base';
// The shared animejs (window.refractionVendors.anime, the `refraction-anime` script the widget depends on).
import { animate } from 'animejs';

/**
 * Dual Button (0.233.0). The looks are CSS; two of them need to know more than CSS does:
 * - Sliding highlight: where the button pointed at (or reached with the keyboard) is, so the highlight goes there, and
 *   back to the one it rests on.
 * - Light follows the pointer: where the pointer is in the button.
 */
export default class DualButton extends Base {
	getDefaultElements() {
		const box = this.$element[ 0 ].querySelector( '.rf-db' );

		return { box, items: box ? [ ...box.querySelectorAll( '.rf-db__item' ) ] : [] };
	}

	bindEvents() {
		const { box } = this.elements;

		if ( ! box ) {
			return;
		}

		this.off = new AbortController();

		if ( box.classList.contains( 'rf-db--slide' ) ) {
			this.slide( box );
		} else if ( box.classList.contains( 'rf-db--light' ) ) {
			box.addEventListener( 'pointermove', ( event ) => {
				const button = event.target.closest( '.refraction-button' );

				if ( button ) {
					const at = button.getBoundingClientRect();
					button.style.setProperty( '--rf-db-x', `${ Math.round( event.clientX - at.left ) }px` );
					button.style.setProperty( '--rf-db-y', `${ Math.round( event.clientY - at.top ) }px` );
				}
			}, { signal: this.off.signal, passive: true } );
		}
	}

	unbindEvents() {
		this.off?.abort();
		this.sizes?.disconnect();
		this.moving?.pause();
	}

	slide( box ) {
		const { items } = this.elements;
		const signal = this.off.signal;
		const thumb = box.querySelector( '.rf-db__thumb' );
		const rest = items.find( ( item ) => item.classList.contains( box.classList.contains( 'rests-2' ) ? 'is-2' : 'is-1' ) ) || items[ 0 ];

		if ( ! rest || ! thumb ) {
			return;
		}

		let at = rest;
		// Where it is measured in the page's own sizes, so a parent that is scaled or turned does not matter.
		const place = ( item ) => ( { left: item.offsetLeft - box.querySelector( '.rf-db__row' ).clientLeft + 'px', top: item.offsetTop + 'px', width: item.offsetWidth + 'px', height: item.offsetHeight + 'px' } );
		const go = ( item, glide = true ) => {
			at = item;
			items.forEach( ( one ) => one.classList.toggle( 'is-at', one === item ) );
			this.moving?.pause();

			if ( glide && ! window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches ) {
				const time = parseFloat( getComputedStyle( box ).getPropertyValue( '--rf-db-ms' ) );

				this.moving = animate( thumb, { ...place( item ), duration: Number.isNaN( time ) ? 380 : time, ease: 'out(4)' } );
			} else {
				Object.assign( thumb.style, place( item ) );
			}
		};
		const home = () => go( items.find( ( item ) => item.querySelector( ':focus-visible' ) ) || rest );

		items.forEach( ( item ) => {
			item.addEventListener( 'pointerenter', () => go( item ), { signal } );
			item.addEventListener( 'focusin', () => go( item ), { signal } );
		} );
		box.addEventListener( 'pointerleave', home, { signal } );
		box.addEventListener( 'focusout', home, { signal } );

		go( rest, false );
		box.classList.add( 'is-live' );

		// Another width, words, font or (in Edit Mode) setting: the highlight keeps to its button.
		this.sizes = new ResizeObserver( () => go( at, false ) );
		[ box, ...items ].forEach( ( el ) => this.sizes.observe( el ) );
	}
}

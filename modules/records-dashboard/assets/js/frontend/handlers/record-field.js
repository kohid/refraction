import Base from 'refraction-frontend/handlers/base';
import { ask, collectionOf } from './request';

/**
 * Record field widgets (0.168.0): show one field of the record a Records Table row chose (`refraction:record-select`)
 * and load it again when that record changes (`refraction:record-changed`). A "Button" look is the widget's Button
 * part, kept in a <template> and filled with the record's link and words.
 */
export default class RecordField extends Base {
	onInit() {
		super.onInit();

		this.root = this.$element[ 0 ].querySelector( '.rf-rf' );

		if ( ! this.root ) {
			return;
		}

		this.collection = collectionOf( this.root );
		this.inner = this.root.querySelector( '.rf-rf__inner' );
		this.template = this.root.querySelector( 'template.rf-rf__button' );

		this.onSelect = ( event ) => {
			if ( event.detail?.collection === this.collection && event.detail.id ) {
				this.show( event.detail.id );
			}
		};

		this.onChanged = ( event ) => {
			if ( event.detail?.collection === this.collection && Number( event.detail.id ) === Number( this.root.dataset.id ) ) {
				this.show( event.detail.id );
			}
		};

		// Reference Number's copy button (0.171.0); the inside is drawn again for each record, so the click is caught here.
		this.onCopy = ( event ) => {
			const button = event.target.closest( '.rf-rf-copy' );

			if ( button ) {
				this.copy( button );
			}
		};

		document.addEventListener( 'refraction:record-select', this.onSelect );
		document.addEventListener( 'refraction:record-changed', this.onChanged );
		this.root.addEventListener( 'click', this.onCopy );
	}

	async copy( button ) {
		const text = button.dataset.copy || '';
		const words = button.querySelector( 'span' );
		const before = words ? words.textContent : '';

		try {
			await navigator.clipboard.writeText( text );
		} catch ( e ) {
			// No clipboard (an http page): select the reference instead, so it can be copied by hand.
			const range = document.createRange();
			range.selectNodeContents( button.previousElementSibling || button.parentNode );
			window.getSelection().removeAllRanges();
			window.getSelection().addRange( range );
			return;
		}

		button.classList.add( 'is-done' );
		button.setAttribute( 'aria-label', button.dataset.done || '' );

		if ( words ) {
			words.textContent = button.dataset.done || before;
		}

		clearTimeout( this.copyTimer );
		this.copyTimer = setTimeout( () => {
			button.classList.remove( 'is-done' );

			if ( words ) {
				words.textContent = before;
			}
		}, 1600 );
	}

	onDestroy() {
		document.removeEventListener( 'refraction:record-select', this.onSelect );
		document.removeEventListener( 'refraction:record-changed', this.onChanged );
		this.root?.removeEventListener( 'click', this.onCopy );
		clearTimeout( this.copyTimer );
		super.onDestroy();
	}

	async show( id ) {
		this.root.classList.add( 'is-loading' );

		try {
			const result = await ask( this.root, 'field', { id } );

			this.inner.innerHTML = result.html;
			this.fillButtons();
			this.root.dataset.id = String( result.id );
		} catch ( error ) {
			this.inner.textContent = error.message;
		} finally {
			this.root.classList.remove( 'is-loading' );
		}
	}

	/** Puts the Button part in place of each slot the server wrote (Field_View::fill_buttons() on the page). */
	fillButtons() {
		this.inner.querySelectorAll( '.rf-rf-btn-slot' ).forEach( ( slot ) => {
			const href = slot.dataset.href || '';
			const text = slot.dataset.text || '';
			let node;

			if ( this.template ) {
				node = this.template.content.cloneNode( true );
				node.querySelectorAll( 'a' ).forEach( ( link ) => link.setAttribute( 'href', href ) );
				node.querySelectorAll( '.refraction-button-text' ).forEach( ( words ) => {
					words.textContent = text;
				} );
			} else {
				node = document.createElement( 'a' );
				node.className = 'rf-rf-link';
				node.href = href;
				node.textContent = text;
			}

			slot.replaceWith( node );
		} );
	}
}

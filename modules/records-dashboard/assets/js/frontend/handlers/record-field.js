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
			// The widget that made the change has drawn itself already.
			if ( event.detail?.collection === this.collection && Number( event.detail.id ) === Number( this.root.dataset.id ) && event.detail.source !== this.root ) {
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

		// Confirm Booking and Edit (0.171.0): the field becomes an input, gives its answer back, shows its error.
		this.onEdit = ( event ) => this.mine( event ) && ( event.detail.on ? this.edit() : this.stopEditing() );
		this.onCollect = ( event ) => {
			if ( this.mine( event ) && this.root.classList.contains( 'is-editing' ) && this.input ) {
				event.detail.values[ this.input.dataset.key ] = this.values();
			}
		};
		this.onErrors = ( event ) => {
			if ( this.mine( event, false ) && this.input ) {
				const box = this.input.querySelector( '.rf-rfi__error' );
				const message = event.detail.errors?.[ this.input.dataset.key ] || '';

				box.textContent = message;
				box.hidden = ! message;
				this.input.classList.toggle( 'has-error', !! message );
			}
		};

		document.addEventListener( 'refraction:record-select', this.onSelect );
		document.addEventListener( 'refraction:record-changed', this.onChanged );
		document.addEventListener( 'refraction:record-edit', this.onEdit );
		document.addEventListener( 'refraction:record-collect', this.onCollect );
		document.addEventListener( 'refraction:record-errors', this.onErrors );
		this.root.addEventListener( 'click', this.onCopy );
	}

	/**
	 * Is the event about this widget's collection (and, with record, its record)?
	 *
	 * @param {CustomEvent} event  The event.
	 * @param {boolean}     record Whether the record must be this widget's too.
	 */
	mine( event, record = true ) {
		return event.detail?.collection === this.collection && ( ! record || Number( event.detail.id ) === Number( this.root.dataset.id ) );
	}

	/** Shows the field as an input with the record's answer (widgets that are not about one field stay as they are). */
	async edit() {
		const config = JSON.parse( this.root.dataset.config || '{}' );

		if ( ! config.f || this.root.classList.contains( 'is-editing' ) ) {
			return;
		}

		// Cancel (or another record) before the inputs arrive: they are not shown.
		const asked = this.editRequest = Symbol( 'edit' );

		try {
			const result = await ask( this.root, 'input', { id: this.root.dataset.id } );

			if ( asked !== this.editRequest ) {
				return;
			}

			if ( ! result.editable ) {
				this.root.classList.add( 'is-locked' );
				return;
			}

			this.before = this.inner.innerHTML;
			this.inner.innerHTML = result.html;
			this.input = this.inner.querySelector( '.rf-rfi' );
			this.root.classList.add( 'is-editing' );
			this.input.querySelectorAll( '.rf-rfi__qty' ).forEach( ( qty ) => {
				const pick = qty.parentNode.querySelector( 'input[type="checkbox"]' );
				const sync = () => {
					qty.disabled = ! pick.checked;
				};

				pick.addEventListener( 'change', sync );
				sync();
			} );
		} catch ( error ) {
			if ( asked === this.editRequest ) {
				this.root.classList.add( 'is-locked' );
			}
		}
	}

	stopEditing() {
		this.editRequest = null;

		if ( this.root.classList.contains( 'is-editing' ) && undefined !== this.before ) {
			this.inner.innerHTML = this.before;
			this.fillButtons();
		}

		this.root.classList.remove( 'is-editing', 'is-locked' );
		this.input = null;
	}

	/** The answer in the input, as the form sends it (a choice picked 3 times is listed 3 times). */
	values() {
		const input = this.input;
		const type = input.dataset.type;

		if ( 'name' === type ) {
			const parts = {};

			input.querySelectorAll( '[data-part]' ).forEach( ( part ) => {
				parts[ part.dataset.part ] = part.value;
			} );

			return parts;
		}

		if ( 'checkbox' === type ) {
			const picked = [];

			input.querySelectorAll( '.rf-rfi__choice' ).forEach( ( choice ) => {
				const pick = choice.querySelector( 'input[type="checkbox"]' );
				const qty = choice.querySelector( '.rf-rfi__qty' );
				const times = qty ? Math.max( 1, parseInt( qty.value, 10 ) || 1 ) : 1;

				if ( pick.checked ) {
					for ( let i = 0; i < times; i++ ) {
						picked.push( pick.value );
					}
				}
			} );

			return picked;
		}

		if ( 'radio' === type ) {
			return input.querySelector( 'input[type="radio"]:checked' )?.value || '';
		}

		if ( 'toggle' === type ) {
			return input.querySelector( 'input[type="checkbox"]' ).checked ? '1' : '';
		}

		const box = input.querySelector( '.rf-rfi__box' );

		return 'datetime' === type ? box.value.replace( 'T', ' ' ) : box.value;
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
			const selection = button.ownerDocument.defaultView.getSelection();
			selection.removeAllRanges();
			selection.addRange( range );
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
		document.removeEventListener( 'refraction:record-edit', this.onEdit );
		document.removeEventListener( 'refraction:record-collect', this.onCollect );
		document.removeEventListener( 'refraction:record-errors', this.onErrors );
		this.root?.removeEventListener( 'click', this.onCopy );
		clearTimeout( this.copyTimer );
		super.onDestroy();
	}

	async show( id ) {
		// Another record chosen before this one's answer came: only the last one is shown.
		const shown = this.shown = Symbol( 'show' );

		this.root.classList.add( 'is-loading' );

		try {
			const result = await ask( this.root, 'field', { id } );

			if ( shown !== this.shown ) {
				return;
			}

			this.inner.innerHTML = result.html;
			this.fillButtons();
			this.root.dataset.id = String( result.id );
			this.root.classList.remove( 'is-editing', 'is-locked' );
			this.input = null;
			this.editRequest = null;
		} catch ( error ) {
			if ( shown === this.shown ) {
				this.inner.textContent = error.message;
			}
		} finally {
			if ( shown === this.shown ) {
				this.root.classList.remove( 'is-loading' );
			}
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

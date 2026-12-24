import RecordField from './record-field';
import { ask } from './request';

/**
 * Confirm Booking and Edit, and Record Status (0.171.0). Both show the record a Records Table row chose, as the
 * Record field widgets do, and change it:
 *
 * - Confirm booking and the Record Status buttons, dropdown or "Mark as …" button send the new status (Ajax `status`).
 * - Edit asks this collection's Record field widgets for inputs (`refraction:record-edit`), Save collects their answers
 *   (`refraction:record-collect`, answered at once by each widget) and sends them (Ajax `save`); answers that break a
 *   form rule come back by field key (`refraction:record-errors`). Cancel puts the answers back.
 *
 * After a change every widget about the record loads it again (`refraction:record-changed`).
 */
export default class RecordActions extends RecordField {
	onInit() {
		super.onInit();

		if ( ! this.root ) {
			return;
		}

		this.config = JSON.parse( this.root.dataset.config || '{}' );
		this.onAction = ( event ) => {
			const target = event.target.closest( 'button, select' );

			if ( ! target || 'SELECT' === target.tagName ) {
				return;
			}

			if ( target.matches( '.rf-ra__edit' ) ) {
				this.startEdit();
			} else if ( target.matches( '.rf-ra__cancel' ) ) {
				this.finishEdit();
			} else if ( target.matches( '.rf-ra__save' ) ) {
				this.save( target );
			} else if ( target.dataset.status && ! target.classList.contains( 'is-current' ) ) {
				this.setStatus( target.dataset.status, target );
			}
		};
		this.onPick = ( event ) => {
			if ( event.target.matches( '.rf-rs__select' ) ) {
				this.setStatus( event.target.value, event.target, event.target.selectedOptions[ 0 ]?.textContent.trim() );
			}
		};

		this.root.addEventListener( 'click', this.onAction );
		this.root.addEventListener( 'change', this.onPick );
	}

	onDestroy() {
		this.root?.removeEventListener( 'click', this.onAction );
		this.root?.removeEventListener( 'change', this.onPick );
		super.onDestroy();
	}

	detail( extra = {} ) {
		return { collection: this.collection, id: Number( this.root.dataset.id ), source: this.root, ...extra };
	}

	tell( name, extra = {} ) {
		const event = new CustomEvent( name, { detail: this.detail( extra ) } );

		document.dispatchEvent( event );

		return event.detail;
	}

	message( text, error = false ) {
		let box = this.root.querySelector( '.rf-ra__msg, .rf-rs__msg' );

		// Record Status has no message box until it has something to say.
		if ( ! box && text ) {
			this.inner.insertAdjacentHTML( 'beforeend', '<div class="rf-rs__msg" role="status" aria-live="polite"></div>' );
			box = this.inner.lastElementChild;
		}

		if ( box ) {
			box.textContent = text || '';
			box.classList.toggle( 'is-error', error );
		}
	}

	/**
	 * Shows the buttons for editing (Save, Cancel) or for a record at rest (Confirm, Edit).
	 *
	 * @param {boolean} on Whether the record is being edited.
	 */
	editing( on ) {
		this.root.classList.toggle( 'is-editing-record', on );
		this.root.querySelectorAll( '.rf-ra__save, .rf-ra__cancel' ).forEach( ( button ) => {
			button.hidden = ! on;
		} );
		this.root.querySelectorAll( '.rf-ra__edit, .rf-ra__confirm' ).forEach( ( button ) => {
			button.hidden = on;
		} );
	}

	startEdit() {
		if ( ! Number( this.root.dataset.id ) ) {
			return;
		}

		this.message( '' );
		this.editing( true );
		this.tell( 'refraction:record-edit', { on: true } );
		this.root.querySelector( '.rf-ra__save' )?.focus( { preventScroll: true } );
	}

	finishEdit() {
		this.message( '' );
		this.editing( false );
		this.tell( 'refraction:record-errors', { errors: {} } );
		this.tell( 'refraction:record-edit', { on: false } );
	}

	async save( button ) {
		const values = this.tell( 'refraction:record-collect', { values: {} } ).values;

		// No Record field widget on the page could be edited: nothing to save.
		if ( ! Object.keys( values ).length ) {
			this.finishEdit();
			return;
		}

		button.disabled = true;
		this.root.classList.add( 'is-loading' );

		try {
			await ask( this.root, 'save', { id: this.root.dataset.id, values: JSON.stringify( values ) } );
			this.editing( false );
			this.tell( 'refraction:record-errors', { errors: {} } );
			this.tell( 'refraction:record-changed' );
			this.message( this.config.done || '' );
		} catch ( error ) {
			this.tell( 'refraction:record-errors', { errors: error.errors || {} } );
			this.message( error.message, true );
		} finally {
			button.disabled = false;
			this.root.classList.remove( 'is-loading' );
		}
	}

	async setStatus( to, control, words = control.textContent.trim() ) {
		// A dropdown shows the record's status again when the change is not made.
		const undo = () => {
			if ( 'SELECT' === control.tagName ) {
				control.value = [ ...control.options ].find( ( option ) => option.defaultSelected )?.value ?? control.value;
			}
		};

		if ( ! to || ! Number( this.root.dataset.id ) ) {
			return;
		}

		// eslint-disable-next-line no-alert
		if ( this.config.ask && ! window.confirm( words + '?' ) ) {
			undo();
			return;
		}

		const id = Number( this.root.dataset.id );
		const shown = this.shown;

		control.disabled = true;
		this.root.classList.add( 'is-loading' );

		try {
			const result = await ask( this.root, 'status', { id, to } );

			// Another record was chosen meanwhile: this one is saved and the tables hear of it, the new one stays.
			if ( shown !== this.shown ) {
				this.tell( 'refraction:record-changed', { id } );
				return;
			}

			this.inner.innerHTML = result.html;
			this.fillButtons();
			this.tell( 'refraction:record-changed' );
			// Record Status says so for screen readers and anyone looking away.
			const note = this.config.done || '';

			if ( note && 'status' === this.config.k ) {
				this.message( note );
			}
		} catch ( error ) {
			if ( shown === this.shown ) {
				control.disabled = false;
				undo();
				this.message( error.message, true );
			}
		} finally {
			if ( shown === this.shown ) {
				this.root.classList.remove( 'is-loading' );
			}
		}
	}
}

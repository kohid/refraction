import UserProfile, { moves, settle, swap } from './user-profile';
import { animate } from 'animejs';

/**
 * The User Details widgets (modules/user-profile): each is changed with its own pencil, or all of them at once with the
 * Edit Profile Button, which opens their forms where they stand and saves them in one request. Nothing opens in Edit
 * Mode: the widgets have a setting that shows their form.
 */
export default class UserDetails extends UserProfile {
	onInit( ...args ) {
		super.onInit( ...args );
		this.bar = this.root?.querySelector( '.rf-uf-do__bar' );

		if ( ! this.root || this.isEdit ) {
			return;
		}

		// A page with nothing they can change needs no button.
		if ( this.bar && ! this.together().length ) {
			this.root.hidden = true;
		}

		this.root.addEventListener( 'keydown', ( e ) => {
			if ( 'Escape' === e.key && e.target.closest( '.rf-uf-form' ) && ! this.root.classList.contains( 'is-together' ) ) {
				this.root.querySelector( '[data-rf-pf-cancel]' ).click();
			}
		}, { signal: this.stop.signal } );
	}

	onDestroy( ...args ) {
		this.hold( false );
		super.onDestroy( ...args );
	}

	onClick( e ) {
		const on = ( selector ) => e.target.closest( selector );

		if ( this.isEdit ) {
			return;
		}

		if ( on( '[data-rf-pf-copy]' ) ) {
			this.copy();
		} else if ( on( '[data-rf-pf-edit-all]' ) ) {
			this.openAll();
		} else if ( on( '[data-rf-pf-save-all]' ) ) {
			this.saveAll();
		} else if ( on( '[data-rf-pf-cancel-all]' ) ) {
			this.opened.forEach( ( form ) => {
				form.reset();
				this.errors( form, {} );
			} );
			this.closeAll();
		} else {
			super.onClick( e );
		}
	}

	onSubmit( e ) {
		// Enter in one of the boxes that are open together saves them together.
		if ( this.root.classList.contains( 'is-together' ) ) {
			e.preventDefault();
			document.querySelector( '.rf-uf-do.is-open [data-rf-pf-save-all]' )?.click();
			return undefined;
		}

		return super.onSubmit( e );
	}

	async copy() {
		const answer = this.root.querySelector( '.rf-uf__answer' );
		const extra = answer.querySelector( '.rf-pf-wait' );
		const text = ( extra ? answer.innerText.replace( extra.innerText, '' ) : answer.innerText ).trim();

		try {
			await navigator.clipboard.writeText( text );
		} catch ( e ) {
			// Without https there is no clipboard to write to: the answer is selected, ready to copy.
			answer.ownerDocument.defaultView.getSelection().selectAllChildren( answer );
			return;
		}

		this.say( this.root, { success: true, data: { message: this.words.copied } } );
		clearTimeout( this.copied );
		this.copied = setTimeout( () => {
			const line = this.root.querySelector( '.rf-pf-status' );

			if ( line.textContent === this.words.copied ) {
				line.hidden = true;
			}
		}, 2400 );
	}

	/* ---------- the Edit Profile Button ---------- */

	// The forms this button opens. A widget hidden on this device is left alone.
	together() {
		return [ ...document.querySelectorAll( '.rf-uf-form[data-together]' ) ].filter( ( form ) => ( form.closest( '.refraction-widget' ) || form.parentElement ).getClientRects().length );
	}

	openAll() {
		const asked = new Set();

		this.opened = this.together().filter( ( form ) => {
			let fresh = false;

			// Two widgets that ask the same: the first one does.
			form.querySelectorAll( '.rf-pf-field' ).forEach( ( field ) => {
				const again = asked.has( field.dataset.key );

				this.leave( field, again );
				fresh = fresh || ! again;
				asked.add( field.dataset.key );
			} );

			return fresh;
		} );

		this.opened.forEach( ( form ) => {
			const root = form.closest( '.rf-pf' );

			root.classList.add( 'is-together' );
			swap( root, true, false );
		} );

		this.root.querySelector( '.rf-uf-do' ).classList.add( 'is-open' );
		this.root.querySelector( '.rf-uf-do__start' ).hidden = true;
		this.root.querySelector( ':scope > .rf-pf-status' ).hidden = true;
		this.bar.querySelector( '.rf-pf-status' ).hidden = true;
		this.bar.hidden = false;
		this.hold( true );
		this.opened[ 0 ]?.querySelector( '.rf-pf-field:not([hidden]) :is(input, select, textarea)' )?.focus();
	}

	leave( field, out ) {
		field.hidden = out;
		field.querySelectorAll( 'input, select, textarea' ).forEach( ( el ) => {
			el.disabled = out;
		} );
	}

	closeAll() {
		this.opened.forEach( ( form ) => {
			const root = form.closest( '.rf-pf' );

			root.classList.remove( 'is-together' );
			swap( root, false, false );
			form.querySelectorAll( '.rf-pf-field' ).forEach( ( field ) => this.leave( field, false ) );
		} );
		this.opened = [];
		this.hold( false );
		this.bar.hidden = true;
		this.root.querySelector( '.rf-uf-do' ).classList.remove( 'is-open' );
		this.root.querySelector( '.rf-uf-do__start' ).hidden = false;
		this.root.querySelector( '[data-rf-pf-edit-all]' ).focus( { preventScroll: true } );
	}

	// Save and Cancel at the bottom of the screen, above everything: in the top layer no container can clip or move them.
	hold( on ) {
		if ( ! this.bar?.classList.contains( 'is-follow' ) || on === this.bar.classList.contains( 'is-fixed' ) ) {
			return;
		}

		this.bar.classList.toggle( 'is-fixed', on );

		if ( ! on ) {
			this.bar.removeAttribute( 'popover' );
			document.body.style.removeProperty( 'padding-block-end' );
			return;
		}

		if ( this.bar.showPopover ) {
			this.bar.setAttribute( 'popover', 'manual' );
			this.bar.showPopover();
		}

		// The end of the page can be scrolled out from under it.
		document.body.style.paddingBlockEnd = `calc(${ window.getComputedStyle( document.body ).paddingBlockEnd } + ${ this.bar.offsetHeight + 32 }px)`;

		if ( moves() ) {
			animate( this.bar, { translateY: [ 24, 0 ], opacity: [ 0, 1 ], duration: 240, ease: 'outQuad' } );
		}
	}

	async saveAll() {
		if ( this.root.hasAttribute( 'aria-busy' ) ) {
			return;
		}

		const data = new FormData();

		this.opened.forEach( ( form, i ) => {
			data.append( `forms[${ i }][config]`, form.dataset.config );
			data.append( `forms[${ i }][sig]`, form.dataset.sig );
			new FormData( form ).forEach( ( value, name ) => data.append( name, value ) );
		} );

		const answer = await this.ask( 'save', data );
		const wrong = answer.data.errors || {};

		// The last one marked takes the focus, and that is to be the first on the page.
		[ ...this.opened ].reverse().forEach( ( form ) => this.errors( form, wrong ) );

		if ( ! answer.success ) {
			this.say( this.bar, answer );
			return;
		}

		this.opened.forEach( settle );
		this.closeAll();
		this.say( this.root, answer );
	}
}

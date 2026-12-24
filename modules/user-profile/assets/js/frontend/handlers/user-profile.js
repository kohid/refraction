import Base from 'refraction-frontend/handlers/base';
import { animate } from 'animejs';

/** Sent on the document when a person's details changed, so every profile widget on the page follows. */
const CHANGED = 'refraction/user-profile/changed';

export const moves = () => ! window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

// From reading to changing and back, in one widget.
export const swap = ( root, open, focus = true ) => {
	const view = root.querySelector( '[data-rf-pf-view]' );
	const form = root.querySelector( '.rf-pf-form' );

	// Always open to change: there is nothing to go back to.
	if ( ! view || ! form || open === ! form.hidden ) {
		return;
	}

	const button = root.querySelector( '[data-rf-pf-edit]' );
	const shown = open ? form : view;

	form.hidden = ! open;
	view.hidden = open;
	button?.setAttribute( 'aria-expanded', String( open ) );
	button?.closest( '.rf-pf-top__action' )?.toggleAttribute( 'hidden', open );

	if ( open ) {
		root.querySelector( ':scope > .rf-pf-status' )?.setAttribute( 'hidden', '' );
	}

	if ( focus ) {
		( open ? form.querySelector( '.rf-pf-input, .rf-pf-switch, .rf-pf-choices input' ) : button )?.focus();
	}

	if ( moves() ) {
		animate( shown, { opacity: [ 0, 1 ], duration: 220, ease: 'outQuad', onComplete: () => shown.style.removeProperty( 'opacity' ) } );
	}
};

// What was saved is what Cancel goes back to, here and in every other closed form of the page that asks the same.
export const settle = ( form ) => {
	const boxes = ( from ) => [ ...from.querySelectorAll( '[name^="values["]' ) ];
	const keep = ( el ) => {
		if ( 'checkbox' === el.type ) {
			el.defaultChecked = el.checked;
		} else if ( el.options ) {
			[ ...el.options ].forEach( ( option ) => {
				option.defaultSelected = option.selected;
			} );
		} else {
			el.defaultValue = el.value;
		}
	};
	const others = [ ...document.querySelectorAll( '.rf-pf-form' ) ].filter( ( other ) => other !== form && other.hidden ).flatMap( boxes );

	boxes( form ).filter( ( el ) => ! el.disabled ).forEach( ( el ) => {
		keep( el );
		others.filter( ( other ) => other.name === el.name && other.type === el.type && ( 'checkbox' !== el.type || other.value === el.value ) ).forEach( ( other ) => {
			if ( 'checkbox' === el.type ) {
				other.checked = el.checked;
			} else {
				other.value = el.value;
			}

			keep( other );
		} );
	} );
};

/**
 * The User Profile widgets (modules/user-profile): saving details, the photo, the password and the privacy requests
 * without leaving the page, and the Account Menu. Everything asked for is about the signed-in person: the site never
 * takes an account from here. In Edit Mode only the menu and the Edit button work: nothing is saved from the editor.
 */
export default class UserProfile extends Base {
	getDefaultSettings() {
		return { selectors: { root: '.rf-pf' } };
	}

	getDefaultElements() {
		return { $root: this.findElement( this.getSettings( 'selectors' ).root ) };
	}

	onInit( ...args ) {
		super.onInit( ...args );
		this.root = this.elements.$root[ 0 ];

		if ( ! this.root ) {
			return;
		}

		this.words = JSON.parse( this.root.dataset.words || '{}' );
		this.stop = new AbortController();
		const signal = this.stop.signal;

		this.root.addEventListener( 'click', ( e ) => this.onClick( e ), { signal } );
		this.root.addEventListener( 'submit', ( e ) => this.onSubmit( e ), { signal } );
		this.root.querySelector( 'input[type="file"]' )?.addEventListener( 'change', ( e ) => this.onPhoto( e.target ), { signal } );
		document.addEventListener( CHANGED, ( e ) => this.follow( e.detail ), { signal } );
		this.menu( signal );
	}

	onDestroy( ...args ) {
		this.stop?.abort();
		super.onDestroy?.( ...args );
	}

	/* ---------- asking the site ---------- */

	async ask( op, data = {} ) {
		const body = data instanceof FormData ? data : new FormData();

		if ( ! ( data instanceof FormData ) ) {
			Object.entries( data ).forEach( ( [ key, value ] ) => body.append( key, value ) );
		}

		body.append( 'action', 'refraction_profile' );
		body.append( 'nonce', this.root.dataset.nonce );
		body.append( 'op', op );

		// The User Details widgets of the page come back drawn again.
		[ ...new Map( [ ...document.querySelectorAll( '.rf-uf__answer' ) ].map( ( el ) => [ el.dataset.sig, el.dataset.config ] ) ) ].forEach( ( [ sig, config ], i ) => {
			body.append( `views[${ i }][sig]`, sig );
			body.append( `views[${ i }][config]`, config );
		} );
		this.root.setAttribute( 'aria-busy', 'true' );

		try {
			const response = await fetch( this.root.dataset.ajax, { method: 'POST', body, credentials: 'same-origin' } );
			const answer = await response.json();

			if ( answer?.success ) {
				document.dispatchEvent( new CustomEvent( CHANGED, { detail: answer.data } ) );
			}

			return answer && answer.data ? answer : this.failed();
		} catch ( e ) {
			return this.failed();
		} finally {
			this.root.removeAttribute( 'aria-busy' );
		}
	}

	failed() {
		return { success: false, data: { message: this.words.failed } };
	}

	// Says what happened, in the status line nearest to what was pressed.
	say( near, { success, data } ) {
		const line = near.querySelector( ':scope > .rf-pf-status' ) || near.querySelector( '.rf-pf-status' ) || this.root.querySelector( '.rf-pf-status' );

		if ( line ) {
			this.root.querySelectorAll( '.rf-pf-status' ).forEach( ( other ) => {
				other.hidden = other !== line;
			} );
			line.classList.toggle( 'is-bad', ! success );
			line.textContent = data.message || '';
		}
	}

	// The person as they are now: names, photo, answers and steps on this widget.
	follow( { tokens = {}, photo, cover, initials, filled = {}, shown = {}, views = {}, nonce } ) {
		if ( nonce ) {
			this.root.dataset.nonce = nonce;
		}

		Object.entries( tokens ).forEach( ( [ name, value ] ) => {
			this.root.querySelectorAll( `[data-rf-pf-token="${ name }"]` ).forEach( ( el ) => {
				el.textContent = value;
			} );
		} );

		Object.entries( shown ).forEach( ( [ key, html ] ) => {
			this.root.querySelectorAll( `[data-rf-pf-field="${ key }"]` ).forEach( ( el ) => {
				el.innerHTML = html;
			} );
		} );

		this.root.querySelectorAll( '.rf-uf__answer' ).forEach( ( el ) => {
			const [ html, has ] = views[ el.dataset.sig ] || [];

			if ( undefined !== html ) {
				el.innerHTML = html;
				el.closest( '.rf-uf' ).classList.toggle( 'is-empty', ! has );
			}
		} );

		if ( undefined !== cover ) {
			this.root.querySelectorAll( '.rf-uc__picture' ).forEach( ( img ) => {
				img.hidden = ! cover;

				if ( cover ) {
					img.src = cover;
				} else {
					img.removeAttribute( 'src' );
				}
			} );
		}

		if ( undefined !== photo ) {
			this.root.querySelectorAll( '.rf-pf-photo' ).forEach( ( el ) => {
				const img = el.querySelector( 'img' );

				el.querySelector( '.rf-pf-photo__initials' ).textContent = initials;
				img.hidden = ! photo;

				if ( photo ) {
					img.src = photo;
				} else {
					img.removeAttribute( 'src' );
				}
			} );
			this.root.querySelectorAll( '[data-rf-pf-unpick]' ).forEach( ( el ) => {
				el.hidden = ! ( 'cover' === el.dataset.rfPfUnpick ? cover : photo );
			} );
		}

		this.steps( filled );
	}

	// Everything done just now: the widget stays until the next visit, so the last step is seen to land.
	steps( filled ) {
		const box = this.root.querySelector( '.rf-pf-complete' );

		if ( ! box ) {
			return;
		}

		box.querySelectorAll( '[data-key]' ).forEach( ( el ) => {
			if ( undefined !== filled[ el.dataset.key ] ) {
				el.classList.toggle( 'is-done', filled[ el.dataset.key ] );
			}
		} );

		// With the list or the pieces hidden, one of the two still says how many are done.
		const rows = box.querySelectorAll( '.rf-pf-steps li' ).length ? '.rf-pf-steps li' : '.rf-pf-pieces span';
		const total = box.querySelectorAll( rows ).length;

		if ( ! total ) {
			return;
		}

		const done = box.querySelectorAll( `${ rows }.is-done` ).length;
		const from = Number( box.style.getPropertyValue( '--rf-pf-done' ) );
		const count = box.querySelector( '[data-rf-pf-token="done"]' );

		if ( count ) {
			count.textContent = String( done );
		}

		if ( moves() && from !== done / total ) {
			const value = { at: from };

			animate( value, { at: done / total, duration: 600, ease: 'outCubic', onUpdate: () => box.style.setProperty( '--rf-pf-done', value.at ) } );
		} else {
			box.style.setProperty( '--rf-pf-done', done / total );
		}
	}

	/* ---------- what is pressed ---------- */

	onClick( e ) {
		const on = ( selector ) => e.target.closest( selector );

		if ( on( '[data-rf-pf-edit]' ) ) {
			this.edit( true );
		} else if ( on( '[data-rf-pf-cancel]' ) ) {
			this.root.querySelector( '.rf-pf-form' ).reset();
			this.errors( this.root.querySelector( '.rf-pf-form' ), {} );
			this.edit( false );
		} else if ( on( '.rf-pf-secret__show' ) ) {
			this.reveal( on( '.rf-pf-secret__show' ) );
		} else if ( on( '[data-rf-pf-go]' ) ) {
			e.preventDefault();
			this.go( on( '[data-key]' ).dataset.key );
		} else if ( this.isEdit ) {

		} else if ( on( '[data-rf-pf-pick]' ) ) {
			this.root.querySelector( 'input[type="file"]' ).click();
		} else if ( on( '[data-rf-pf-unpick]' ) ) {
			this.ask( `${ on( '[data-rf-pf-unpick]' ).dataset.rfPfUnpick || 'photo' }_remove` ).then( ( answer ) => this.say( this.root, answer ) );
		} else if ( on( '[data-rf-pf-do]' ) ) {
			this.act( on( '[data-rf-pf-do]' ) );
		}
	}

	async act( button ) {
		// eslint-disable-next-line no-alert
		if ( button.dataset.ask && ! window.confirm( button.dataset.ask ) ) {
			return;
		}

		this.say( button.closest( '.rf-pf-part' ), await this.ask( button.dataset.rfPfDo ) );
	}

	async onPhoto( input ) {
		if ( ! input.files.length ) {
			return;
		}

		const answer = await this.ask( input.dataset.op || 'photo', { photo: input.files[ 0 ] } );
		input.value = '';
		this.say( this.root, answer );
	}

	async onSubmit( e ) {
		e.preventDefault();

		if ( this.isEdit || this.root.hasAttribute( 'aria-busy' ) ) {
			return;
		}

		const form = e.target.closest( '.rf-pf-form' );
		const password = form.classList.contains( 'is-password' );
		const data = new FormData( form );

		if ( ! password ) {
			data.append( 'config', form.dataset.config );
			data.append( 'sig', form.dataset.sig );
		}

		const answer = await this.ask( password ? 'password' : 'save', data );

		this.errors( form, answer.data.errors || {} );
		this.say( password ? form : this.root, answer );

		if ( ! answer.success ) {
			return;
		}

		if ( password ) {
			form.reset();
			return;
		}

		settle( form );
		this.edit( false );
	}

	// Marks the answers with something wrong, and goes to the first.
	errors( form, errors ) {
		let first = null;

		form.querySelectorAll( '.rf-pf-field' ).forEach( ( field ) => {
			const text = errors[ field.dataset.key ] || '';
			const line = field.querySelector( '.rf-pf-error' );
			const input = field.querySelector( '.rf-pf-input, .rf-pf-switch, .rf-pf-choices input' );

			line.textContent = text;
			line.hidden = ! text;

			if ( ! input ) {
				return;
			}

			line.id = line.id || `${ input.id || field.dataset.key }-error`;

			const about = ( input.getAttribute( 'aria-describedby' ) || '' ).split( ' ' ).filter( ( id ) => id && id !== line.id );

			if ( text ) {
				about.push( line.id );
				input.setAttribute( 'aria-invalid', 'true' );
				first = first || input;
			} else {
				input.removeAttribute( 'aria-invalid' );
			}

			if ( about.length ) {
				input.setAttribute( 'aria-describedby', about.join( ' ' ) );
			} else {
				input.removeAttribute( 'aria-describedby' );
			}
		} );

		first?.focus();
	}

	edit( open ) {
		swap( this.root, open );
	}

	reveal( button ) {
		const input = button.parentElement.querySelector( 'input' );
		const show = 'password' === input.type;

		input.type = show ? 'text' : 'password';
		button.setAttribute( 'aria-pressed', String( show ) );
		button.textContent = show ? this.words.hide : this.words.show;
	}

	// Profile Completion: to the box that fills this step in, on whichever profile widget of the page has it.
	go( key ) {
		if ( 'photo' === key ) {
			const pick = document.querySelector( '[data-rf-pf-pick]:not([data-rf-pf-pick="cover"])' );

			pick?.scrollIntoView( { block: 'center', behavior: moves() ? 'smooth' : 'auto' } );
			pick?.focus( { preventScroll: true } );
			return;
		}

		const field = document.querySelector( `.rf-pf-form .rf-pf-field[data-key="${ key }"]` );

		if ( ! field ) {
			return;
		}

		const form = field.closest( '.rf-pf-form' );

		if ( form.hidden ) {
			( form.closest( '.rf-pf' ).querySelector( '[data-rf-pf-edit]' ) || document.querySelector( '[data-rf-pf-edit-all]' ) )?.click();
		}

		field.scrollIntoView( { block: 'center', behavior: moves() ? 'smooth' : 'auto' } );
		field.querySelector( 'input, select, textarea' )?.focus( { preventScroll: true } );
	}

	/* ---------- Account Menu ---------- */

	menu( signal ) {
		const button = this.root.querySelector( '.rf-pf-menu__button' );

		if ( ! button ) {
			return;
		}

		const nav = button.parentElement;
		const list = nav.querySelector( '.rf-pf-menu__list' );

		const place = () => {
			// The side with room for it: a menu at the end of a header opens towards the middle.
			list.style.insetInlineStart = '0';
			list.style.translate = 'none';

			const box = list.getBoundingClientRect();
			const width = list.ownerDocument.documentElement.clientWidth;
			let shift = 0;

			if ( box.right > width - 12 ) {
				shift = width - 12 - box.right;
			}

			if ( box.left + shift < 12 ) {
				shift = 12 - box.left;
			}

			list.style.translate = shift ? `${ shift }px 0` : 'none';
		};

		const open = ( to, back = false ) => {
			if ( to === ! list.hidden ) {
				return;
			}

			list.hidden = ! to;
			button.setAttribute( 'aria-expanded', String( to ) );

			if ( to ) {
				place();

				if ( moves() ) {
					animate( list, { opacity: [ 0, 1 ], translateY: [ -6, 0 ], duration: 160, ease: 'outQuad' } );
				}
			} else if ( back ) {
				button.focus();
			}
		};

		if ( ! list.hidden ) {
			place();
		}

		button.addEventListener( 'click', () => open( list.hidden ), { signal } );
		nav.addEventListener( 'keydown', ( e ) => {
			if ( 'Escape' === e.key && ! list.hidden ) {
				e.stopPropagation();
				open( false, true );
			}

			if ( [ 'ArrowDown', 'ArrowUp' ].includes( e.key ) ) {
				e.preventDefault();
				open( true );

				const links = [ ...list.querySelectorAll( 'a' ) ];
				const at = links.indexOf( nav.ownerDocument.activeElement );

				links[ ( at + ( 'ArrowDown' === e.key ? 1 : -1 ) + links.length + ( at < 0 && 'ArrowUp' === e.key ? 1 : 0 ) ) % links.length ]?.focus();
			}
		}, { signal } );
		nav.addEventListener( 'focusout', ( e ) => {
			if ( e.relatedTarget && ! nav.contains( e.relatedTarget ) ) {
				open( false );
			}
		}, { signal } );

		if ( ! this.isEdit ) {
			document.addEventListener( 'pointerdown', ( e ) => ! nav.contains( e.target ) && open( false ), { signal } );
		}
	}
}

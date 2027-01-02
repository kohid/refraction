import Base from 'refraction-frontend/handlers/base';
import { animate } from 'animejs';

/**
 * Search Form (0.236.0): results in a dropdown while somebody types, words to try, the icon that opens the field, the
 * full-screen search. Everything here adds to a form that searches by itself: when the site does not answer, the
 * dropdown stays away and Enter still opens the Search Results page.
 *
 * In Edit Mode the widget is drawn open with the newest content in it (PHP), and stays open.
 */
const WAIT = 220;
const EDGE = 12;

const still = () => window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

export default class SearchForm extends Base {
	getDefaultSettings() {
		return { selectors: { root: '.refraction-theme-search' } };
	}

	getDefaultElements() {
		return { $root: this.findElement( this.getSettings( 'selectors' ).root ) };
	}

	part( name ) {
		return this.root.querySelector( '.refraction-theme-search__' + name );
	}

	onInit( ...args ) {
		super.onInit( ...args );

		this.root = this.elements.$root[ 0 ];

		if ( ! this.root ) {
			return;
		}

		this.form = this.part( 'form' );
		this.input = this.part( 'input' );
		this.panel = this.part( 'panel' );
		this.hits = this.part( 'hits' );
		this.screen = this.part( 'screen' );
		this.opener = this.root.querySelector( '[data-search-open]' );
		this.live = this.form.dataset.live ? JSON.parse( this.form.dataset.live ) : null;
		this.found = new Map();
		this.stop = new AbortController();

		const on = ( target, type, run ) => target?.addEventListener( type, run, { signal: this.stop.signal } );

		on( window, 'resize', () => this.place() );
		on( this.part( 'clear' ), 'click', () => this.clear() );
		// The whole box is the field, its edges and icon too.
		on( this.part( 'field' ), 'click', ( e ) => e.target.closest( 'button, input' ) || this.input.focus() );

		if ( this.isEdit ) {
			// Nothing in the preview leaves the page or closes what is being styled.
			on( this.form, 'submit', ( e ) => e.preventDefault() );
			on( this.root, 'click', ( e ) => e.target.closest( 'a' ) && e.preventDefault() );
			this.place();
			return;
		}

		on( this.opener, 'click', () => this.toggle() );
		on( this.part( 'close' ), 'click', () => this.screen.close() );
		on( this.screen, 'close', () => this.opener.setAttribute( 'aria-expanded', 'false' ) );
		on( this.input, 'keydown', ( e ) => this.key( e ) );
		on( this.root, 'keydown', ( e ) => this.escape( e ) );
		on( document, 'pointerdown', ( e ) => this.root.contains( e.target ) || this.leave() );
		on( this.root, 'focusout', ( e ) => e.relatedTarget && ! this.root.contains( e.relatedTarget ) && this.leave() );

		if ( this.panel ) {
			on( this.input, 'input', () => this.typed() );
			on( this.input, 'focus', () => this.typed( 0 ) );
			on( this.part( 'try' ), 'click', ( e ) => this.tryWord( e ) );
		}
	}

	onDestroy() {
		this.stop?.abort();
		this.asking?.abort();
		window.clearTimeout( this.timer );
		super.onDestroy();
	}

	// ---------------------------------------------------------------- results

	words() {
		return this.input.value.trim();
	}

	/**
	 * Something was typed, or the field was entered: what belongs under it now.
	 *
	 * @param {number} wait How long to wait for the next letter, ms.
	 */
	typed( wait = WAIT ) {
		const words = this.words();

		window.clearTimeout( this.timer );

		if ( ! this.live || words.length < this.live.from ) {
			this.asking?.abort();
			this.busy( false );
			this.draw( null );
			return;
		}

		if ( this.found.has( words ) ) {
			this.asking?.abort();
			this.busy( false );
			this.draw( this.found.get( words ) );
			return;
		}

		this.timer = window.setTimeout( () => this.ask( words ), wait );
	}

	async ask( words ) {
		this.asking?.abort();

		const asking = new AbortController();
		const url = new URL( this.live.url, window.location.href );

		this.asking = asking;
		Object.entries( { q: words, ...this.live.ask } ).forEach( ( [ name, value ] ) => url.searchParams.set( name, value ) );
		this.busy( true );

		try {
			const answer = await fetch( url, { signal: asking.signal } );

			if ( ! answer.ok ) {
				throw new Error( answer.status );
			}

			const found = await answer.json();

			this.found.set( words, found );

			// Only what still stands in the field, and only to somebody still in it.
			if ( words === this.words() && this.root.contains( this.root.ownerDocument.activeElement ) ) {
				this.draw( found );
			}
		} catch ( error ) {
			if ( 'AbortError' !== error.name ) {
				this.draw( null );
			}
		}

		if ( asking === this.asking ) {
			this.busy( false );
		}
	}

	busy( on ) {
		this.form.classList.toggle( 'is-busy', on );
		this.hits?.setAttribute( 'aria-busy', on );
	}

	/**
	 * The results, or (null) the words to try when there are any and nothing is typed.
	 *
	 * @param {Object|null} found The site's answer: { html, total }.
	 */
	draw( found ) {
		const tries = this.panel.querySelector( '.refraction-theme-search__try' );
		const none = this.part( 'none' );
		const all = this.part( 'all' );
		const status = this.form.querySelector( '[role="status"]' );

		if ( this.hits ) {
			this.hits.innerHTML = found?.html || ''; // Built and escaped by the site (Live_Search).
			none.hidden = ! found || !! found.html;
		}

		this.choose( null );

		if ( all ) {
			const more = found && found.total > this.rows().length;

			all.hidden = ! more;
			all.href = `${ this.form.action }?${ new URLSearchParams( new FormData( this.form ) ) }`;
			this.part( 'count' ).textContent = more ? `(${ found.total.toLocaleString( document.documentElement.lang || undefined ) })` : '';
		}

		if ( tries ) {
			tries.hidden = !! found || '' !== this.words();
		}

		if ( status ) {
			const words = found?.html ? `${ this.hits.getAttribute( 'aria-label' ) }: ${ found.total }` : none.textContent;

			status.textContent = found ? words : '';
		}

		this.show( found || ( tries && ! tries.hidden ) );
	}

	show( open ) {
		const was = ! this.panel.hidden;

		this.panel.hidden = ! open;
		this.root.classList.toggle( 'has-panel', !! open );

		if ( this.live ) {
			this.input.setAttribute( 'aria-expanded', !! open );
		}

		if ( open ) {
			this.place();

			if ( ! was ) {
				this.enter( this.panel, { translateY: [ -6, 0 ], duration: 180 } );
			}
		}
	}

	/**
	 * Something opened: a short way in, unless less motion is asked for.
	 *
	 * @param {HTMLElement} el
	 * @param {Object}      more What moves besides the fade.
	 */
	enter( el, more ) {
		if ( ! still() ) {
			animate( el, { opacity: [ 0, 1 ], duration: 200, ease: 'outQuad', ...more } );
		}
	}

	rows() {
		return this.hits ? Array.from( this.hits.querySelectorAll( '[role="option"]' ) ) : [];
	}

	/**
	 * The result the arrow keys are on. The typing stays in the field.
	 *
	 * @param {HTMLElement|null} row
	 */
	choose( row ) {
		this.rows().forEach( ( one ) => {
			one.classList.toggle( 'is-on', one === row );
			one.setAttribute( 'aria-selected', one === row );
		} );
		this.chosen = row;

		if ( row ) {
			this.input.setAttribute( 'aria-activedescendant', row.id );
			row.scrollIntoView( { block: 'nearest' } );
		} else {
			this.input.removeAttribute( 'aria-activedescendant' );
		}
	}

	key( e ) {
		const rows = this.panel && ! this.panel.hidden ? this.rows() : [];

		if ( 'Enter' === e.key && this.chosen && rows.length && ! e.isComposing ) {
			e.preventDefault();
			this.chosen.click();
		} else if ( [ 'ArrowDown', 'ArrowUp' ].includes( e.key ) && rows.length ) {
			const at = rows.indexOf( this.chosen );
			const next = 'ArrowDown' === e.key ? at + 1 : ( at < 0 ? rows.length : at ) - 1;

			e.preventDefault();
			this.choose( rows[ next ] || null ); // Past either end: back to the typing.
		}
	}

	/**
	 * Escape closes one thing at a time: the dropdown, then the field the icon opened.
	 *
	 * @param {KeyboardEvent} e
	 */
	escape( e ) {
		if ( 'Escape' !== e.key ) {
			return;
		}

		if ( this.panel && ! this.panel.hidden && ! this.screen ) {
			e.preventDefault(); // A search field would empty itself.
			this.show( false );
		} else if ( this.opener && ! this.screen && this.root.classList.contains( 'is-open' ) ) {
			e.preventDefault();
			this.close();
			this.opener.focus();
		}
	}

	clear() {
		this.input.value = '';
		this.input.focus();

		if ( this.panel && ! this.isEdit ) {
			this.typed( 0 );
		}
	}

	tryWord( e ) {
		const word = e.target.closest( '.refraction-theme-search__try-word' );

		// Without the dropdown, or in a new tab, the word is a link to its results.
		if ( ! word || ! this.live || e.metaKey || e.ctrlKey || e.shiftKey ) {
			return;
		}

		e.preventDefault();
		this.input.value = word.textContent;
		this.input.focus();
		this.typed( 0 );
	}

	// ---------------------------------------------------------------- opening

	toggle() {
		if ( this.screen ) {
			this.screen.showModal();
			this.opener.setAttribute( 'aria-expanded', 'true' );
			this.enter( this.screen );
			this.input.focus();
			return;
		}

		if ( ! this.root.classList.contains( 'is-open' ) ) {
			this.root.classList.add( 'is-open' );
			this.opener.setAttribute( 'aria-expanded', 'true' );
			this.place();
			this.enter( this.form, { scaleX: [ 0.86, 1 ] } );
			this.input.focus();
		} else if ( this.words() ) {
			this.form.requestSubmit();
		} else {
			this.close();
		}
	}

	close() {
		this.root.classList.remove( 'is-open' );
		this.opener.setAttribute( 'aria-expanded', 'false' );
	}

	/** The visitor went elsewhere. */
	leave() {
		if ( this.screen ) {
			return;
		}

		window.clearTimeout( this.timer );
		this.asking?.abort();
		this.busy( false );

		if ( this.panel && ! this.panel.hidden ) {
			this.show( false );
		}

		if ( this.opener ) {
			this.close();
		}
	}

	// ---------------------------------------------------------------- places

	/** The opened field and the dropdown stay on the screen: beside the icon where there is room, else under it. */
	place() {
		const wide = document.documentElement.clientWidth;

		if ( this.opener && ! this.screen && this.root.classList.contains( 'is-open' ) ) {
			const at = this.root.getBoundingClientRect();
			const need = this.form.offsetWidth + 8 + EDGE;
			const sides = at.left > wide - at.right ? [ 'left', 'right' ] : [ 'right', 'left' ];
			const room = { left: at.left, right: wide - at.right };

			this.form.style.marginLeft = '';
			this.root.dataset.side = sides.find( ( side ) => room[ side ] >= need ) || 'under';

			if ( 'under' === this.root.dataset.side ) {
				this.form.style.marginLeft = this.inside( this.form.getBoundingClientRect(), wide ) + 'px';
			}
		}

		if ( ! this.panel || this.panel.hidden || this.screen ) {
			return;
		}

		const field = this.part( 'field' );

		this.panel.style.marginLeft = '';
		this.panel.style.setProperty( '--sf-from', field.offsetTop + field.offsetHeight + 'px' );

		const box = this.panel.getBoundingClientRect();
		const below = window.innerHeight - field.getBoundingClientRect().bottom - 20;

		this.panel.style.marginLeft = this.inside( box, wide ) + 'px';
		// Near the bottom of the screen it keeps a useful height; the page can scroll to it.
		if ( ! this.isEdit ) {
			this.panel.style.setProperty( '--sf-room', Math.max( 220, Math.round( below ) ) + 'px' );
		}
	}

	/**
	 * How far to move a box so it is on the screen.
	 *
	 * @param {DOMRect} box
	 * @param {number}  wide The screen's width.
	 * @return {number} Pixels to the right.
	 */
	inside( box, wide ) {
		return Math.round( box.left < EDGE ? EDGE - box.left : Math.min( 0, wide - EDGE - box.right ) );
	}
}

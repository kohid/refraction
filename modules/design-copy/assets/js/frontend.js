/**
 * Copy Button (0.217.0): Advanced > Copy Button on every widget and container.
 *
 * Puts the button on each element it is switched on for (or on the container around it) and, when pressed, asks the
 * site for that design and puts it on the clipboard as the editor's own Copy does. In the editor's preview the button
 * follows the panel at once, and pressing it copies the element as the editor does.
 */
( function() {
	const text = window.refractionDesignCopy || {};
	const editing = /[?&]refraction-preview=/.test( window.location.search );
	const ICON = {
		copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/></svg>',
		done: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
	};
	const PLACES = [ 'top-start', 'top-end', 'bottom-start', 'bottom-end' ];
	const buttons = new Map();
	let says = null;
	let saysTimer = 0;

	const container = ( el ) => {
		try {
			return window.parent.refraction.getContainer( el.getAttribute( 'data-id' ) );
		} catch ( e ) {
			return null;
		}
	};

	/**
	 * The Copy Button settings of an element, or null when it is off.
	 *
	 * @param {HTMLElement} el The element.
	 */
	function settingsOf( el ) {
		let s = null;

		if ( editing ) {
			const settings = container( el )?.settings;
			// Asked first: copying every element's settings only to find it is off is slow.
			s = 'yes' === settings?.get( 'rf_copy' ) ? settings.toJSON() : null;
		} else {
			try {
				s = JSON.parse( el.getAttribute( 'data-settings' ) || '{}' );
			} catch ( e ) {}
		}

		return s && 'yes' === s.rf_copy ? s : null;
	}

	function say( message ) {
		if ( ! says ) {
			says = document.createElement( 'div' );
			says.className = 'rf-dcopy-says';
			says.setAttribute( 'role', 'status' );
			document.body.appendChild( says );
		}

		window.clearTimeout( saysTimer );
		says.textContent = message;
		saysTimer = window.setTimeout( () => {
			says.textContent = '';
		}, 5000 );
	}

	async function design( el ) {
		const page = el.closest( '[data-refraction-id]' )?.getAttribute( 'data-refraction-id' );
		const url = new URL( `${ text.rest }/${ page }/${ el.getAttribute( 'data-id' ) }`, window.location.href );
		const key = new URLSearchParams( window.location.search ).get( 'rf_preview' );

		// A draft looked at through its preview link.
		if ( key ) {
			url.searchParams.set( 'rf_preview', key );
		}

		const response = await fetch( url, { credentials: 'same-origin', headers: text.nonce ? { 'X-WP-Nonce': text.nonce } : {} } );

		if ( ! response.ok ) {
			throw new Error( `design-copy ${ response.status }` );
		}

		return response.text();
	}

	function writeOld( value ) {
		const area = document.createElement( 'textarea' );
		area.value = value;
		area.setAttribute( 'readonly', '' );
		area.style.cssText = 'position:fixed;inset:0 auto auto 0;opacity:0';
		document.body.appendChild( area );
		area.select();
		const ok = document.execCommand( 'copy' );
		area.remove();

		if ( ! ok ) {
			throw new Error( 'clipboard' );
		}
	}

	/**
	 * Safari only lets a page write when the write starts in the click itself, so the text is given as a promise there.
	 *
	 * @param {Promise<string>} value The text, on its way.
	 */
	async function write( value ) {
		if ( navigator.clipboard?.write && window.ClipboardItem ) {
			try {
				await navigator.clipboard.write( [ new window.ClipboardItem( { 'text/plain': value.then( ( v ) => new Blob( [ v ], { type: 'text/plain' } ) ) } ) ] );

				return;
			} catch ( e ) {
				// Not allowed here, or no promise taken: the other ways below. A design that did not come throws there.
			}
		}

		const ready = await value;

		try {
			await navigator.clipboard.writeText( ready );
		} catch ( e ) {
			writeOld( ready );
		}
	}

	function face( button, icon, label ) {
		button.innerHTML = ICON[ icon ];
		button.append( label );
	}

	async function copy( el, button ) {
		if ( 'true' === button.getAttribute( 'aria-busy' ) ) {
			return;
		}

		const label = button.dataset.label;
		button.setAttribute( 'aria-busy', 'true' );

		try {
			if ( editing && 'other' === settingsOf( el )?.rf_copy_what ) {
				await write( Promise.resolve( settingsOf( el ).rf_copy_design || '' ) );
			} else if ( editing ) {
				window.parent.$e.run( 'document/elements/copy', { container: container( el ) } );
			} else {
				await write( design( el ) );
			}

			button.classList.add( 'is-done' );
			face( button, 'done', text.copied );
			say( text.how );
			window.setTimeout( () => {
				button.classList.remove( 'is-done' );
				face( button, 'copy', button.dataset.label );
			}, 2500 );
		} catch ( e ) {
			face( button, 'copy', label );
			say( text.failed );
		}

		button.removeAttribute( 'aria-busy' );
	}

	// Small things to press; a whole card or picture that is a link may lie under the button.
	const CONTROLS = 'a[href], button, input, select, textarea, [role="button"], [role="tab"]';

	function covers( button ) {
		const a = button.getBoundingClientRect();

		return Array.from( button.parentElement.querySelectorAll( CONTROLS ) ).some( ( control ) => {
			const b = control.getBoundingClientRect();

			return ! control.matches( '.rf-dcopy' ) && b.width * b.height < 60000 && b.width > 0 &&
				Math.min( a.right, b.right ) - Math.max( a.left, b.left ) > 2 &&
				Math.min( a.bottom, b.bottom ) - Math.max( a.top, b.top ) > 2 &&
				'visible' === window.getComputedStyle( control ).visibility;
		} );
	}

	/**
	 * The chosen corner, or the nearest one where the button covers nothing that can be pressed.
	 *
	 * @param {Element} button
	 */
	function place( button ) {
		const wanted = button.dataset.wanted;

		// Nearly always so, and nothing is written: a page can hold hundreds of these.
		if ( wanted === button.dataset.place && ! covers( button ) ) {
			return;
		}

		const [ side, end ] = wanted.split( '-' );
		const other = 'start' === end ? 'end' : 'start';
		const across = 'top' === side ? 'bottom' : 'top';

		const corner = [ wanted, `${ side }-${ other }`, `${ across }-${ end }`, `${ across }-${ other }` ].find( ( at ) => {
			button.dataset.place = at;

			return ! covers( button );
		} );

		button.dataset.place = corner || wanted;
	}

	function setup( el ) {
		const s = settingsOf( el );
		let button = buttons.get( el );

		if ( ! s ) {
			button?.remove();
			buttons.delete( el );

			return;
		}

		const above = 'above' === s.rf_copy_on && el.previousElementSibling;
		const host = ( 'parent' === s.rf_copy_on && el.parentElement?.closest( '.e-con' ) ) || ( above && above.matches( '.refraction-element' ) && above ) || el;

		if ( ! button ) {
			button = document.createElement( 'button' );
			button.type = 'button';
			button.className = 'rf-dcopy';
			// A widget under it (a slider, a card that is a link) must not take the press.
			button.addEventListener( 'pointerdown', ( event ) => event.stopPropagation() );
			button.addEventListener( 'click', ( event ) => {
				event.preventDefault();
				event.stopPropagation();
				copy( el, button );
			} );
			// Sliders and menus finish after the page: look again when somebody comes near.
			el.closest( '.e-con' )?.addEventListener( 'pointerenter', () => place( button ) );
			buttons.set( el, button );
		}

		if ( button.parentElement !== host ) {
			host.classList.add( 'rf-dcopy-host' );
			host.appendChild( button );
		}

		const label = String( s.rf_copy_label || '' ).trim() || text.copy;

		if ( button.dataset.label !== label ) {
			button.dataset.label = label;
			face( button, 'copy', label );
		}

		const wanted = PLACES.includes( s.rf_copy_place ) ? s.rf_copy_place : 'top-end';

		if ( wanted !== button.dataset.wanted ) {
			button.dataset.wanted = wanted;
			button.dataset.place = wanted;

			if ( editing ) {
				place( button );
			}
		}

		button.dataset.show = 'hover' === s.rf_copy_show ? 'hover' : 'always';

		[ [ '--rf-dcopy-bg', s.rf_copy_background ], [ '--rf-dcopy-ink', s.rf_copy_color ] ].forEach( ( [ name, value ] ) => {
			if ( value ) {
				button.style.setProperty( name, value );
			} else {
				button.style.removeProperty( name );
			}
		} );
	}

	function scan( root ) {
		const found = root.querySelectorAll( editing ? '.refraction-element[data-id]' : '.refraction-element[data-settings*="rf_copy"]' );

		found.forEach( setup );
	}

	function start() {
		scan( document );

		if ( ! editing ) {
			const settle = () => buttons.forEach( ( button ) => place( button ) );

			if ( 'complete' === document.readyState ) {
				settle();
			} else {
				window.addEventListener( 'load', settle );
			}

			return;
		}

		// Edit Mode: a redrawn element loses its button, a changed setting must show at once.
		window.setInterval( () => {
			if ( ! window.parent.refraction?.loaded ) {
				return;
			}

			buttons.forEach( ( button, el ) => {
				if ( ! el.isConnected ) {
					button.remove();
					buttons.delete( el );
				}
			} );
			scan( document );
		}, 400 );
	}

	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', start );
	} else {
		start();
	}
}() );

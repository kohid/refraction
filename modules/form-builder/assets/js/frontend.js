/**
 * Form Builder front end: conditional visibility, multi-step forms, repeaters and file checks.
 *
 * Works on the public form and on the admin record form (anything with [data-rfb-form]). Without JavaScript the form is
 * still a complete single page: every step is shown, every field is visible, and the server validates everything.
 * The visibility rules here mirror Classes\Conditions (PHP), which has the last word on submit.
 */
( function () {
	'use strict';

	const sprintf = ( text, ...values ) => {
		let i = 0;

		return String( text ).replace( /%(?:(\d)\$)?[sd]/g, ( m, n ) => String( values[ n ? Number( n ) - 1 : i++ ] ) );
	};

	// ---------------------------------------------------------------- conditional visibility

	/** Value of a field as a string, or a list of strings for choices. Hidden fields count as empty. */
	function fieldValue( root, scope, key ) {
		const find = ( container ) => container.querySelector( `[data-rfb-key="${ CSS.escape( key ) }"]` );
		const wrapper = ( scope && find( scope ) ) || find( root );

		// A field counts as empty when it, or a panel, card or group around it, is hidden by a rule.
		if ( ! wrapper || wrapper.closest( '[data-rfb-cond][hidden]' ) ) {
			return '';
		}

		// A hidden field is its own input (no wrapper around it, 0.127.0).
		const inputs = wrapper.matches( 'input' ) ? [ wrapper ] : Array.from( wrapper.querySelectorAll( 'input, select, textarea' ) ).filter( ( el ) => 'file' !== el.type );

		if ( ! inputs.length ) {
			return '';
		}

		if ( wrapper.dataset.rfbType === 'checkbox' ) {
			return inputs.filter( ( el ) => el.checked ).map( ( el ) => el.value );
		}

		if ( wrapper.dataset.rfbType === 'radio' ) {
			const picked = inputs.find( ( el ) => el.checked );

			return picked ? picked.value : '';
		}

		if ( wrapper.dataset.rfbType === 'choice_set' ) {
			return pickedCards( wrapper ).map( ( el ) => el.value );
		}

		if ( wrapper.dataset.rfbType === 'toggle' ) {
			const box = inputs.find( ( el ) => 'checkbox' === el.type );

			return box && box.checked ? '1' : '0';
		}

		if ( inputs[ 0 ].hasAttribute( 'data-rfb-amount' ) ) {
			const plain = parseAmount( inputs[ 0 ].value, moneyOf( root ) );

			return null === plain ? '' : plain;
		}

		return String( inputs[ 0 ].value ).trim();
	}

	function matches( rule, actual ) {
		const list = Array.isArray( actual ) ? actual.map( String ) : null;
		const text = null === list ? String( actual ).trim() : list.join( ',' );
		const expected = String( rule.value );
		const numeric = ( v ) => '' !== String( v ).trim() && ! Number.isNaN( Number( v ) );

		switch ( rule.op ) {
			case 'equals':
				return null === list ? text === expected : list.includes( expected );
			case 'not_equals':
				return null === list ? text !== expected : ! list.includes( expected );
			case 'contains':
				return '' !== expected && text.toLowerCase().includes( expected.toLowerCase() );
			case 'not_contains':
				return '' === expected || ! text.toLowerCase().includes( expected.toLowerCase() );
			case 'empty':
				return '' === text;
			case 'not_empty':
				return '' !== text;
			case 'greater':
				return numeric( text ) && numeric( expected ) && Number( text ) > Number( expected );
			case 'less':
				return numeric( text ) && numeric( expected ) && Number( text ) < Number( expected );
			default:
				return false;
		}
	}

	function applyConditions( form ) {
		// Document order: a field hidden earlier counts as empty for the rules after it.
		form.querySelectorAll( '[data-rfb-cond]' ).forEach( ( wrapper ) => {
			let cond;

			try {
				cond = JSON.parse( wrapper.dataset.rfbCond );
			} catch ( e ) {
				return;
			}

			const scope = wrapper.closest( '[data-rfb-scope]' );
			const results = ( cond.rules || [] ).map( ( rule ) => matches( rule, fieldValue( form, scope, rule.field ) ) );
			const matched = 'any' === cond.match ? results.includes( true ) : ! results.includes( false );
			const active = cond.enabled && cond.rules.length;
			// "Disabled when" (0.124.0): in view but greyed and not answerable while the rules match.
			const disabled = !! active && 'disable' === cond.action && matched;
			const visible = active && 'disable' !== cond.action ? ( 'hide' === cond.action ? ! matched : matched ) : true;

			wrapper.hidden = ! visible;
			wrapper.classList.toggle( 'rfb-is-disabled', disabled );
			wrapper.toggleAttribute( 'aria-disabled', disabled );

			// Controls stay off while this wrapper, or a panel, card or group around it, is hidden or disabled.
			const blocked = ! visible || disabled || !! ( wrapper.parentElement && wrapper.parentElement.closest( '[data-rfb-cond][hidden], .rfb-is-disabled' ) );

			wrapper.querySelectorAll( 'input, select, textarea, button' ).forEach( ( el ) => {
				if ( blocked ) {
					// Remember the control's own state only the first time it is hidden. This runs on every keystroke and
					// click, so writing it again while hidden would store "disabled" and the control would never come back.
					if ( undefined === el.dataset.rfbWasDisabled ) {
						el.dataset.rfbWasDisabled = el.disabled ? '1' : '';
					}

					el.disabled = true;
				} else if ( undefined !== el.dataset.rfbWasDisabled ) {
					el.disabled = '1' === el.dataset.rfbWasDisabled;
					delete el.dataset.rfbWasDisabled;
				}
			} );
		} );

		// Choices that are not available for these answers (Choice details > Not available when, 0.124.0): greyed, their
		// note in place of the price, and not pickable; a picked one is let go.
		form.querySelectorAll( '.rfb-check[data-rfb-off]' ).forEach( ( label ) => {
			let rule;

			try {
				rule = JSON.parse( label.dataset.rfbOff );
			} catch ( e ) {
				return;
			}

			const scope = label.closest( '[data-rfb-scope]' );
			const off = ( rule.rules || [] ).every( ( r ) => matches( r, fieldValue( form, scope, r.field ) ) );
			const input = label.querySelector( 'input' );
			const note = label.querySelector( '.rfb-opt-off' );

			label.classList.toggle( 'is-off', off );

			if ( note ) {
				note.hidden = ! off;
			}

			if ( input && ! label.closest( '[data-rfb-cond][hidden], .rfb-is-disabled' ) ) {
				input.disabled = off;

				if ( off && input.checked ) {
					input.checked = false;
				}
			}
		} );

		// Choice fields whose choices change with the answers (0.126.0).
		form.querySelectorAll( '[data-rfb-choice-swaps]' ).forEach( ( wrapper ) => {
			let rows;

			try {
				rows = JSON.parse( wrapper.dataset.rfbChoiceSwaps );
			} catch ( e ) {
				return;
			}

			const scope = wrapper.closest( '[data-rfb-scope]' );
			const picked = new Map();

			rows.forEach( ( row ) => ! picked.has( row.value ) && rowMatches( form, scope, row ) && picked.set( row.value, row ) );
			wrapper.querySelectorAll( '.rfb-check > input' ).forEach( ( input ) => swapChoice( input.parentElement, input, picked.get( input.value ) || null ) );
		} );

		// Widgets whose content changes with the answers (0.125.0).
		form.querySelectorAll( 'template[data-rfb-swap]' ).forEach( ( template ) => {
			let data;

			try {
				data = JSON.parse( template.dataset.rfbSwap );
			} catch ( e ) {
				return;
			}

			const scope = template.closest( '[data-rfb-scope]' );

			applySwaps( template.closest( '.refraction-widget' ) || template.parentElement, data, ( r ) => rowMatches( form, scope, r ) );
		} );

		form.querySelectorAll( '[data-rfb-tabs]' ).forEach( ( host ) => host.rfbSync && host.rfbSync() );
		collapseEmpty( form );
	}

	/**
	 * Whether a field's answer matches a rule, by value or, for a choice, by the name the visitor sees ("Minibus Tours").
	 *
	 * @param {Element}      form  The form.
	 * @param {Element|null} scope The group or row around.
	 * @param {Object}       rule  { field, op, value }.
	 * @return {boolean} Whether it matches.
	 */
	function answerMatches( form, scope, rule ) {
		if ( matches( rule, fieldValue( form, scope, rule.field ) ) ) {
			return true;
		}

		const wrapper = ( scope || form ).querySelector( `[data-rfb-key="${ CSS.escape( rule.field ) }"]` );
		const names = wrapper ? Array.from( wrapper.querySelectorAll( 'input:checked' ) ).map( ( input ) => {
			// The choice's own name, not one a row has put there (Changes with the answers on the Choice itself).
			if ( input.parentElement && input.parentElement.rfbOwn ) {
				return input.parentElement.rfbOwn.name.trim();
			}

			const name = input.parentElement && input.parentElement.querySelector( '.rfb-opt-label' );

			return name ? ( name.firstChild && 3 === name.firstChild.nodeType ? name.firstChild.textContent : name.textContent ).trim() : '';
		} ).filter( Boolean ) : [];

		return names.length > 0 && 'not_equals' !== rule.op && 'not_contains' !== rule.op && matches( rule, names );
	}

	/**
	 * Whether a row's condition matches: one rule, or two joined by AND (match all) or OR (match any) (0.126.0).
	 *
	 * @param {Element}      form  The form.
	 * @param {Element|null} scope The group or row around.
	 * @param {Object}       row   { match, rules } (or an older single { field, op, value }).
	 * @return {boolean} Whether it matches.
	 */
	function rowMatches( form, scope, row ) {
		const rules = row.rules || [ row ];
		const results = rules.map( ( rule ) => answerMatches( form, scope, rule ) );

		return results.length > 0 && ( 'any' === row.match ? results.includes( true ) : ! results.includes( false ) );
	}

	/**
	 * Shows the rows that match in a widget: the first one for most widgets; for an Icon List, every matching row with
	 * Item to change 0 makes a new list, and the first matching row for each item number changes that item.
	 *
	 * @param {Element}  widget The widget.
	 * @param {Object}   data   { type, rows }.
	 * @param {Function} test   Whether a row matches.
	 */
	function applySwaps( widget, data, test ) {
		const rows = data.rows || [];

		if ( ! widget ) {
			return;
		}

		if ( 'icon-list' === data.type ) {
			const listRows = rows.filter( ( r ) => ! r.item );

			if ( listRows.length ) {
				swapList( widget, listRows.filter( test ) );
			}

			const itemRows = rows.filter( ( r ) => r.item > 0 );
			const chosen = [];

			itemRows.forEach( ( r ) => ! chosen.some( ( c ) => c.item === r.item ) && test( r ) && chosen.push( r ) );
			swapContent( widget, itemRows, chosen );
			widget.classList.toggle( 'rfb-swapped', chosen.length > 0 || widget.classList.contains( 'rfb-list-swapped' ) );
			return;
		}

		const row = rows.find( test );

		swapContent( widget, rows, row ? [ row ] : [] );
	}

	/**
	 * An Icon List made of the matching rows (each an item with its text and icon; no icon: the list's own), or its own
	 * items again when none matches.
	 *
	 * @param {Element}  widget The Icon List widget.
	 * @param {Object[]} rows   The rows that match.
	 */
	function swapList( widget, rows ) {
		const list = widget.querySelector( '.refraction-icon-list-items' );

		if ( ! list ) {
			return;
		}

		// Remembered once per list element: the editor draws a new one when the list's own items change.
		if ( widget.rfbListEl !== list ) {
			widget.rfbListEl = list;
			widget.rfbListOwn = list.innerHTML;
			widget.rfbListKey = undefined;
		}

		const key = JSON.stringify( rows );

		// Built again only when the matching rows change (every keystroke runs this).
		if ( widget.rfbListKey === key ) {
			return;
		}

		widget.rfbListKey = key;
		list.innerHTML = widget.rfbListOwn;
		widget.classList.toggle( 'rfb-list-swapped', rows.length > 0 );

		if ( ! rows.length ) {
			return;
		}

		const model = list.querySelector( '.refraction-icon-list-item' );

		const ownIcon = model && model.querySelector( '.refraction-icon-list-icon' ) ? model.querySelector( '.refraction-icon-list-icon' ).innerHTML : '';
		// Each row is a list of its own (Items, 0.127.0), or one item (a row made before, with its text and icon).
		const entries = rows.flatMap( ( row ) => ( row.items && row.items.length ? row.items : [ {
			html: ( row.set.find( ( part ) => 'icon' !== part.part ) || {} ).html || '',
			icon: ( row.set.find( ( part ) => 'icon' === part.part ) || {} ).html || '',
		} ] ) );

		list.textContent = '';
		entries.forEach( ( entry ) => {
			const item = model ? model.cloneNode( true ) : document.createElement( 'li' );
			const text = item.querySelector( '.refraction-icon-list-text' );
			const icon = item.querySelector( '.refraction-icon-list-icon' );

			item.classList.add( 'refraction-icon-list-item' );

			if ( text ) {
				text.innerHTML = entry.html;
			}

			if ( icon ) {
				icon.innerHTML = entry.icon || ownIcon;
			}

			// An item with a link in the list's own items keeps the item's look but not its link.
			if ( item.querySelector( 'a' ) ) {
				const link = item.querySelector( 'a' );

				link.replaceWith( ...link.childNodes );
			}

			list.appendChild( item );
		} );
	}

	/**
	 * One choice as a row shows it (another name, price, line of text, badge, picture or icon), or as it was set when
	 * no row matches. Parts the choice did not have are added, and taken away again.
	 *
	 * @param {Element}          label The choice's label (.rfb-check).
	 * @param {HTMLInputElement} input Its input.
	 * @param {Object|null}      row   The row to show.
	 */
	function swapChoice( label, input, row ) {
		const name = label.querySelector( '.rfb-opt-label' );

		if ( ! name ) {
			return;
		}

		if ( ! label.rfbOwn ) {
			const first = name.firstChild && 3 === name.firstChild.nodeType ? name.firstChild : null;
			const price = label.querySelector( '.rfb-opt-price' );
			const img = label.querySelector( '.rfb-opt-media img' );

			label.rfbOwn = {
				name: first ? first.textContent : '',
				n: input.dataset.rfbN,
				price: price ? price.textContent : null,
				text: label.querySelector( '.rfb-opt-text' ) ? label.querySelector( '.rfb-opt-text' ).textContent : null,
				badge: label.querySelector( '.rfb-opt-badge' ) ? label.querySelector( '.rfb-opt-badge' ).textContent : null,
				icon: label.querySelector( '.rfb-opt-icon' ) ? label.querySelector( '.rfb-opt-icon' ).innerHTML : null,
				img: img ? { src: img.getAttribute( 'src' ), srcset: img.getAttribute( 'srcset' ) } : null,
			};
		}

		const own = label.rfbOwn;
		const key = row ? JSON.stringify( row ) : '';

		// Done again only when the row changes (this runs on every keystroke).
		if ( label.rfbSwapKey === key ) {
			return;
		}

		label.rfbSwapKey = key;
		label.querySelectorAll( '[data-rfb-added]' ).forEach( ( el ) => el.remove() );

		// With Place the parts yourself (0.154.0) a part the choice did not have goes to its own place.
		const slot = ( place ) => label.querySelector( `[data-rfb-slot~="${ place }"]` );
		const part = ( selector, cls, tag, parent, place ) => {
			let el = label.querySelector( selector );

			if ( ! el ) {
				el = document.createElement( tag );
				el.className = cls;
				el.dataset.rfbAdded = '';
				( ( place && slot( place ) ) || parent || label ).appendChild( el );
			}

			return el;
		};
		const text = ( selector, cls, ownText, value, place ) => {
			if ( undefined !== value ) {
				part( selector, cls, 'span', null, place ).textContent = value;
			} else if ( null !== ownText && label.querySelector( selector ) ) {
				label.querySelector( selector ).textContent = ownText;
			}
		};

		// The name (its first words; the price stays beside it).
		if ( name.firstChild && 3 === name.firstChild.nodeType ) {
			name.firstChild.textContent = row && row.label ? row.label + ( name.querySelector( '.rfb-opt-price' ) ? ' ' : '' ) : own.name;
		}

		// The price: what a Total counts, and what shows beside the name (or in its own place; none when hidden there).
		const priceHidden = label.classList.contains( 'is-arranged' ) && ! slot( 'price' );

		if ( row && undefined !== row.price ) {
			input.dataset.rfbN = String( row.price );

			if ( row.priceText && ! priceHidden ) {
				part( '.rfb-opt-price', 'rfb-opt-price', 'span', name, 'price' ).textContent = row.priceText;
			}
		} else {
			if ( undefined === own.n ) {
				delete input.dataset.rfbN;
			} else {
				input.dataset.rfbN = own.n;
			}

			if ( null !== own.price && label.querySelector( '.rfb-opt-price' ) ) {
				label.querySelector( '.rfb-opt-price' ).textContent = own.price;
			}
		}

		text( '.rfb-opt-text', 'rfb-opt-text', own.text, row ? row.text : undefined, 'text' );
		text( '.rfb-opt-badge', 'rfb-opt-badge', own.badge, row ? row.badge : undefined, 'badge' );

		if ( row && row.icon ) {
			part( '.rfb-opt-icon', 'rfb-opt-icon', 'span', null, 'media' ).innerHTML = row.icon;
		} else if ( null !== own.icon && label.querySelector( '.rfb-opt-icon' ) ) {
			label.querySelector( '.rfb-opt-icon' ).innerHTML = own.icon;
		}

		const img = label.querySelector( '.rfb-opt-media img' );

		if ( img ) {
			const to = row && row.img ? row.img : own.img;

			img.setAttribute( 'src', to.src );
			img.removeAttribute( 'sizes' );
			img[ to.srcset ? 'setAttribute' : 'removeAttribute' ]( 'srcset', to.srcset || '' );
		}

		label.classList.toggle( 'rfb-swapped', !! row );
	}

	/** Where a row's part goes inside a widget: an Icon List item, or the widget's own content box for a Text Editor. */
	function swapTarget( widget, row, part ) {
		const base = row.item ? widget.querySelectorAll( '.refraction-icon-list-item' )[ row.item - 1 ] : widget;

		if ( ! base ) {
			return null;
		}

		let target = part.sel ? base.querySelector( part.sel ) : base;

		// A Text Editor prints its text straight into the widget on the site: gather it in a box once.
		if ( ! target && '.refraction-text-editor' === part.sel ) {
			target = document.createElement( 'div' );
			target.className = 'refraction-text-editor rfb-swap-box';
			Array.from( widget.querySelector( '.refraction-widget-container' ) ? widget.querySelector( '.refraction-widget-container' ).childNodes : widget.childNodes )
				.filter( ( node ) => ! ( node.nodeType === 1 && node.matches( 'template, .ui-resizable-handle, .refraction-element-overlay' ) ) )
				.forEach( ( node ) => target.appendChild( node ) );
			( widget.querySelector( '.refraction-widget-container' ) || widget ).prepend( target );
		}

		// A linked heading or box title keeps its link.
		return target && target.firstElementChild && 'A' === target.firstElementChild.tagName && ! part.src ? target.firstElementChild : target;
	}

	/**
	 * Shows rows' content in a widget, or its own content where no row applies (remembered the first time).
	 *
	 * @param {Element}  widget The widget.
	 * @param {Object[]} rows   All its rows.
	 * @param {Object[]} chosen The rows to show (one per part, or per Icon List item).
	 */
	function swapContent( widget, rows, chosen ) {
		if ( ! widget ) {
			return;
		}

		widget.rfbSwapOwn = widget.rfbSwapOwn || new Map();

		// Parts drawn again (an Icon List rebuilt, the editor's preview) leave their old entries behind.
		widget.rfbSwapOwn.forEach( ( own, target ) => ! target.isConnected && widget.rfbSwapOwn.delete( target ) );

		rows.forEach( ( r ) => r.set.forEach( ( part ) => {
			const target = swapTarget( widget, r, part );

			if ( target && ! widget.rfbSwapOwn.has( target ) ) {
				let own = { html: target.innerHTML };

				if ( part.src ) {
					own = { src: target.getAttribute( 'src' ), srcset: target.getAttribute( 'srcset' ), alt: target.getAttribute( 'alt' ) };
				} else if ( undefined !== part.value ) {
					own = { value: target.value };
				}

				widget.rfbSwapOwn.set( target, own );
			}
		} ) );

		widget.rfbSwapOwn.forEach( ( own, target ) => {
			if ( undefined !== own.src ) {
				[ 'src', 'srcset', 'alt' ].forEach( ( name ) => ( null === own[ name ] ? target.removeAttribute( name ) : target.setAttribute( name, own[ name ] ) ) );
			} else if ( undefined !== own.value ) {
				// An Amount the visitor has typed in is theirs: only a value the rows put there goes back.
				if ( target.rfbSwapValue === target.value ) {
					target.value = own.value;
				}
			} else {
				target.innerHTML = own.html;
			}
		} );

		chosen.forEach( ( row ) => row.set.forEach( ( part ) => {
			const target = swapTarget( widget, row, part );

			if ( ! target ) {
				return;
			}

			if ( part.src ) {
				target.setAttribute( 'src', part.src );
				target.removeAttribute( 'sizes' );
				target[ part.srcset ? 'setAttribute' : 'removeAttribute' ]( 'srcset', part.srcset );
				target.setAttribute( 'alt', part.alt || '' );
			} else if ( undefined !== part.value ) {
				const own = widget.rfbSwapOwn.get( target );

				// Only into a box the visitor has not typed in (its own value, or one the rows put there).
				if ( ! own || target.value === own.value || target.value === target.rfbSwapValue ) {
					target.value = part.value;
					target.rfbSwapValue = part.value;
				}
			} else {
				target.innerHTML = part.html;
			}
		} ) );

		widget.classList.toggle( 'rfb-swapped', chosen.length > 0 );
	}

	/**
	 * A form built in the page editor: a widget whose field is hidden by a rule, and a container whose widgets are all
	 * hidden, step out of the layout, so they leave no gap (0.90.0).
	 *
	 * @param {Element} form
	 */
	function collapseEmpty( form ) {
		if ( ! form.classList.contains( 'rfb-form-editor' ) ) {
			return;
		}

		form.querySelectorAll( '.refraction-widget' ).forEach( ( widget ) => {
			// The widget's own Display Conditions on a form field (0.123.0), or the rules of the field inside it.
			const field = widget.matches( '[data-rfb-cond]' ) ? widget : widget.querySelector( ':scope > [data-rfb-cond], :scope > .refraction-widget-container > [data-rfb-cond]' );

			widget.classList.toggle( 'rfb-off', !! field && field.hidden );
		} );

		// Innermost containers first, so a row of hidden rows is hidden too.
		Array.from( form.querySelectorAll( '.e-con' ) ).reverse().forEach( ( box ) => {
			const items = Array.from( box.querySelectorAll( ':scope > .refraction-element, :scope > .e-con-inner > .refraction-element' ) );

			box.classList.toggle( 'rfb-off', items.length > 0 && items.every( ( item ) => item.classList.contains( 'rfb-off' ) || item.hidden ) );
		} );
	}

	// ---------------------------------------------------------------- amounts

	/** The money format the collection chose: thousands separator, decimal separator and decimals. */
	function moneyOf( form ) {
		try {
			return Object.assign( { t: ',', d: '.', n: 2 }, JSON.parse( ( form.closest ? form.closest( '[data-rfb-money]' ) || form : form ).dataset.rfbMoney || '{}' ) );
		} catch ( e ) {
			return { t: ',', d: '.', n: 2 };
		}
	}

	/** What was typed as a plain number string ("1200.5"), or null when it is not an amount. */
	function parseAmount( text, cfg ) {
		let plain = String( text ).replace( /\s/g, '' );

		if ( cfg.t && ' ' !== cfg.t ) {
			plain = plain.split( cfg.t ).join( '' );
		}

		plain = plain.split( cfg.d ).join( '.' );

		return /^-?(\d+(\.\d*)?|\.\d+)$/.test( plain ) ? plain : null;
	}

	/** Writes the digits typed so far as 1,200 or 350,329.45, keeping the caret next to the same digit. */
	function formatAmount( input, cfg, allowNegative ) {
		const value = input.value;
		const caret = null === input.selectionStart ? value.length : input.selectionStart;
		const significant = ( ch ) => /\d/.test( ch ) || ch === cfg.d;
		const before = Array.from( value.slice( 0, caret ) ).filter( significant ).length;
		const negative = allowNegative && value.trim().startsWith( '-' );
		let whole = '';
		let part = '';
		let seen = false;

		Array.from( value ).forEach( ( ch ) => {
			if ( /\d/.test( ch ) ) {
				seen ? ( part += ch ) : ( whole += ch );
			} else if ( ch === cfg.d && ! seen && cfg.n > 0 ) {
				seen = true;
			}
		} );

		whole = whole.replace( /^0+(?=\d)/, '' );
		part = part.slice( 0, cfg.n );

		const grouped = cfg.t ? whole.replace( /\B(?=(\d{3})+(?!\d))/g, cfg.t ) : whole;
		const text = ( negative ? '-' : '' ) + grouped + ( seen ? cfg.d + part : '' );

		if ( text === value ) {
			return;
		}

		input.value = text;

		// Put the caret after the same number of digits as before.
		let count = 0;
		let position = 0;

		while ( position < text.length && count < before ) {
			count += significant( text[ position ] ) ? 1 : 0;
			position++;
		}

		input.setSelectionRange( position, position );
	}

	function initAmount( input, form ) {
		const cfg = moneyOf( form );
		const i18n = form.dataset.rfbI18n ? JSON.parse( form.dataset.rfbI18n ) : {};
		const min = input.dataset.rfbMin;
		const max = input.dataset.rfbMax;
		const check = () => {
			const plain = parseAmount( input.value, cfg );
			const number = null === plain ? NaN : Number( plain );
			let message = '';

			if ( '' !== input.value && Number.isNaN( number ) ) {
				message = i18n.number || 'Enter a number.';
			} else if ( ! Number.isNaN( number ) && undefined !== min && number < Number( min ) ) {
				message = sprintf( i18n.lowest || 'The lowest allowed value is %s.', min );
			} else if ( ! Number.isNaN( number ) && undefined !== max && number > Number( max ) ) {
				message = sprintf( i18n.highest || 'The highest allowed value is %s.', max );
			}

			// With the calendar, the visible box is the one the browser checks.
			( input._flatpickr && input._flatpickr.altInput ? input._flatpickr.altInput : input ).setCustomValidity( message );
		};

		input.addEventListener( 'input', () => {
			formatAmount( input, cfg, Number( min ) < 0 );
			check();
		} );
		input.addEventListener( 'blur', () => {
			// Tidy a lone separator ("12.") and pad to the decimals only when the visitor typed some.
			if ( cfg.d && input.value.endsWith( cfg.d ) ) {
				input.value = input.value.slice( 0, -1 );
			}

			check();
		} );
		formatAmount( input, cfg, Number( min ) < 0 );
		check();
	}

	// ---------------------------------------------------------------- accordion, tabs and choice cards

	/** Shows a control that sits in a closed panel, an inactive tab or closed card details, so its message can be seen. */
	function reveal( el ) {
		let node = el.parentElement;

		while ( node ) {
			if ( node.matches( 'details' ) ) {
				node.open = true;
			}

			if ( node.matches( '.rfb-tabpanel' ) && node.parentElement && node.parentElement.rfbActivate ) {
				node.parentElement.rfbActivate( node );
			}

			node = node.parentElement;
		}
	}

	const formTexts = ( el ) => {
		const form = el.closest( '[data-rfb-form]' );

		return form && form.dataset.rfbI18n ? JSON.parse( form.dataset.rfbI18n ) : {};
	};

	/** A website typed the way people say it ("example.com/tours") gets https:// (Schema::with_scheme() does the same). */
	function tidyUrl( input ) {
		const value = input.value.trim();

		if ( /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?::\d+)?(?:[/?#]\S*)?$/i.test( value ) ) {
			input.value = 'https://' + value;
		}
	}

	/** A repeater's rows with an answer in them; the server drops the others. */
	const filledRows = ( repeater ) => Array.from( repeater.querySelectorAll( '.rfb-rows > .rfb-rep-row' ) ).filter( ( row ) => Array.from( row.querySelectorAll( 'input, select, textarea' ) ).some( ( el ) => {
		if ( el.disabled || ! el.name ) {
			return false;
		}

		return [ 'checkbox', 'radio' ].includes( el.type ) ? el.checked : '' !== el.value && '0' !== el.value;
	} ) ).length;

	/**
	 * What is wrong in a form, a step or a field (0.200.0), in reading order: each control the browser refuses, each
	 * required signature not drawn, and each repeater with too few rows.
	 *
	 * @param {Element} root
	 * @return {{el: Element, message: string}[]} The control (or the pad, or the repeater) and what to say.
	 */
	function problems( root ) {
		root.querySelectorAll( 'input[type=url]' ).forEach( tidyUrl );

		// validity, not checkValidity(): that one tells the page, and the country list takes the focus on it.
		const list = Array.from( root.querySelectorAll( 'input, select, textarea' ) ).filter( ( el ) => el.willValidate && ! el.validity.valid ).map( ( el ) => ( { el, message: el.validationMessage } ) );

		root.querySelectorAll( '[data-rfb-signature]' ).forEach( ( pad ) => isMissing( pad ) && list.push( { el: pad, message: '' } ) );
		( root.matches( '.rfb-field' ) ? root.querySelectorAll( ':scope > .rfb-repeater' ) : root.querySelectorAll( '.rfb-repeater' ) ).forEach( ( repeater ) => {
			const least = Number( repeater.dataset.rfbMin ) || 0;

			if ( least && ! repeater.closest( '[data-rfb-cond][hidden], .rfb-is-disabled' ) && filledRows( repeater ) < least ) {
				list.push( { el: repeater, message: sprintf( formTexts( repeater ).addRows || 'Add at least %d.', least ) } );
			}
		} );

		return list.sort( ( a, b ) => ( a.el.compareDocumentPosition( b.el ) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1 ) );
	}

	/** Says a field's message under it, in place of the one it had (the server's too). */
	function markField( { el, message } ) {
		if ( el.matches( '[data-rfb-signature]' ) ) {
			el.parentElement.querySelector( '.rfb-sig-error' ).hidden = false;
			return;
		}

		const field = el.closest( '.rfb-field' );

		if ( ! field ) {
			return;
		}

		if ( ! el.matches( '.rfb-repeater' ) ) {
			el.setAttribute( 'aria-invalid', 'true' );
		}

		// Two controls of one field (first and last name): the first one's message.
		if ( field.rfbTold ) {
			return;
		}

		clearField( field, true );

		const p = document.createElement( 'p' );

		p.className = 'rfb-error rfb-error-live';
		p.id = 'rfb-told-' + Math.random().toString( 36 ).slice( 2, 9 );
		p.textContent = message;
		field.appendChild( p );
		field.classList.add( 'has-error' );
		field.rfbTold = { p, el, described: el.getAttribute( 'aria-describedby' ) };
		el.setAttribute( 'aria-describedby', ( ( field.rfbTold.described || '' ) + ' ' + p.id ).trim() );
	}

	/** Takes a field's message away. */
	function clearField( field, keepMarks ) {
		field.classList.remove( 'has-error' );
		Array.from( field.querySelectorAll( '.rfb-error:not(.rfb-file-error):not(.rfb-sig-error)' ) ).filter( ( p ) => p.closest( '.rfb-field' ) === field ).forEach( ( p ) => p.remove() );

		if ( field.rfbTold ) {
			if ( field.rfbTold.described ) {
				field.rfbTold.el.setAttribute( 'aria-describedby', field.rfbTold.described );
			} else {
				field.rfbTold.el.removeAttribute( 'aria-describedby' );
			}

			field.rfbTold = null;
		}

		if ( ! keepMarks ) {
			field.querySelectorAll( '[aria-invalid]' ).forEach( ( el ) => el.closest( '.rfb-field' ) === field && el.removeAttribute( 'aria-invalid' ) );
		}
	}

	/** While someone answers: a field that was refused is looked at again, and its message goes or changes. */
	function recheck( target ) {
		for ( let field = target.closest( '.rfb-field' ); field; field = field.parentElement && field.parentElement.closest( '.rfb-field' ) ) {
			if ( ! field.classList.contains( 'has-error' ) ) {
				continue;
			}

			const own = problems( field ).filter( ( { el } ) => el.closest( '.rfb-field' ) === field );

			clearField( field );
			own.forEach( markField );
		}
	}

	const opensCalendar = ( el ) => !! el._flatpickr || !! el.closest( '[data-rfb-type=date], [data-rfb-type=time], [data-rfb-type=datetime]' );

	/** Puts the focus on a control, or on the box around it when focusing the control would open a calendar over it. */
	function focusOn( el ) {
		const field = el.closest( '.rfb-field' );
		const country = el.closest( '[data-rfb-flags], [data-rfb-search]' );
		const pick = el.closest( '[data-rfb-pick]' );
		let target = el;

		if ( pick && pick.rfbFocus && pick.rfbFocus() ) {
			target = pick.rfbFocus();
		} else if ( country && country.querySelector( '.rfb-cp-button' ) ) {
			target = country.querySelector( '.rfb-cp-button' );
		} else if ( el.matches( '[data-rfb-signature], .rfb-repeater' ) || opensCalendar( el ) ) {
			target = field || el;
			target.tabIndex = -1;
		}

		target.focus( { preventScroll: true } );

		const at = ( field || el ).getBoundingClientRect();

		if ( at.top < 60 || at.bottom > window.innerHeight - 20 ) {
			( field || el ).scrollIntoView( { block: at.height > window.innerHeight * 0.7 ? 'start' : 'center', behavior: calm() ? 'auto' : 'smooth' } );
		}
	}

	const calm = () => !! window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

	/**
	 * Shows every message of a form or step under its field and goes to the first one (0.200.0; before, the browser's
	 * bubble on the first one only).
	 *
	 * @param {{el: Element, message: string}[]} list problems().
	 */
	function tell( list ) {
		list.forEach( markField );
		reveal( list[ 0 ].el );
		focusOn( list[ 0 ].el );
	}

	/**
	 * A required list of tick boxes (or cards that take more than one) needs one ticked (0.147.0): the browser checks a
	 * single box only, so the first box carries the message while none is ticked, and Next / Send stop on it.
	 *
	 * @param {HTMLElement}     set  The fieldset with data-rfb-need-one.
	 * @param {HTMLFormElement} form Its form (for the texts).
	 */
	function initNeedOne( set, form ) {
		const i18n = form.dataset.rfbI18n ? JSON.parse( form.dataset.rfbI18n ) : {};
		const needOne = set.hasAttribute( 'data-rfb-need-one' );
		// Fewest and most choices (0.200.0).
		const [ least, most ] = ( set.dataset.rfbPicks || '0-0' ).split( '-' ).map( Number );
		const boxes = () => Array.from( set.querySelectorAll( 'input[type=checkbox]' ) ).filter( ( box ) => ! box.disabled && ! box.closest( '.rfb-cc-content' ) );
		const sync = () => {
			const all = boxes();
			const picked = all.filter( ( box ) => box.checked ).length;
			let message = needOne && ! picked ? i18n.pickOne || 'Please choose at least one.' : '';

			if ( picked && picked < least ) {
				message = sprintf( i18n.pickMin || 'Please choose at least %d.', least );
			}

			all.forEach( ( box, i ) => box.setCustomValidity( 0 === i ? message : '' ) );
		};
		/** At the most, the others can not be picked. After the rules (applyConditions), which turn boxes on and off too. */
		const hold = () => {
			const all = Array.from( set.querySelectorAll( 'input[type=checkbox]' ) ).filter( ( box ) => ! box.closest( '.rfb-cc-content' ) );
			const full = all.filter( ( box ) => box.checked ).length >= most;

			all.forEach( ( box ) => {
				if ( full && ! box.checked && ! box.disabled ) {
					box.disabled = true;
					box.rfbHeld = true;
				} else if ( ! full && box.rfbHeld ) {
					box.disabled = !! box.closest( '.is-off, [data-rfb-cond][hidden], .rfb-is-disabled' );
					box.rfbHeld = false;
				}
			} );
		};

		if ( most ) {
			set.rfbHold = hold;
			hold();
		}

		set.addEventListener( 'change', sync );
		form.addEventListener( 'reset', () => window.setTimeout( sync ) );
		sync();
	}

	function initAccordion( host ) {
		const items = Array.from( host.querySelectorAll( ':scope > .rfb-acc-item' ) );

		if ( host.hasAttribute( 'data-rfb-multiple' ) ) {
			return;
		}

		items.forEach( ( item ) => item.addEventListener( 'toggle', () => {
			if ( item.open ) {
				items.filter( ( other ) => other !== item ).forEach( ( other ) => ( other.open = false ) );
			}
		} ) );

		// Only one panel is open at a time; when several are marked open, the first one wins.
		const open = items.filter( ( item ) => item.open );

		open.slice( 1 ).forEach( ( item ) => ( item.open = false ) );
	}

	function initTabs( host ) {
		const list = host.querySelector( ':scope > .rfb-tablist' );
		const tabs = Array.from( list.querySelectorAll( '[data-rfb-tab]' ) );
		const panels = Array.from( host.querySelectorAll( ':scope > .rfb-tabpanel' ) );
		const visible = () => tabs.filter( ( tab, i ) => ! panels[ i ].hidden );
		const activate = ( index, focus ) => {
			tabs.forEach( ( tab, i ) => {
				const on = i === index;

				tab.setAttribute( 'aria-selected', String( on ) );
				tab.tabIndex = on ? 0 : -1;
				tab.classList.toggle( 'is-active', on );
				panels[ i ].classList.toggle( 'is-active', on );
			} );

			if ( focus ) {
				tabs[ index ].focus();
			}
		};

		host.rfbActivate = ( panel ) => activate( panels.indexOf( panel ), false );
		host.rfbSync = () => {
			tabs.forEach( ( tab, i ) => ( tab.hidden = panels[ i ].hidden ) );

			if ( ! tabs.some( ( tab, i ) => tab.classList.contains( 'is-active' ) && ! panels[ i ].hidden ) ) {
				const first = tabs.findIndex( ( tab, i ) => ! panels[ i ].hidden );

				activate( first < 0 ? 0 : first, false );
			}
		};

		tabs.forEach( ( tab, i ) => tab.addEventListener( 'click', () => activate( i, false ) ) );
		list.addEventListener( 'keydown', ( event ) => {
			const shown = visible();
			const at = shown.indexOf( document.activeElement );

			if ( at < 0 || ! [ 'ArrowLeft', 'ArrowRight', 'Home', 'End' ].includes( event.key ) ) {
				return;
			}

			event.preventDefault();

			const next = 'Home' === event.key ? 0 : ( 'End' === event.key ? shown.length - 1 : ( at + ( 'ArrowRight' === event.key ? 1 : -1 ) + shown.length ) % shown.length );

			activate( tabs.indexOf( shown[ next ] ), true );
		} );

		const withError = panels.findIndex( ( panel ) => panel.querySelector( '.has-error' ) );

		host.setAttribute( 'data-rfb-ready', '' );
		list.hidden = false;
		activate( withError > -1 ? withError : 0, false );
	}

	function initCards( set ) {
		const mark = () => set.querySelectorAll( ':scope .rfb-cc-list > .rfb-choice-card' ).forEach( ( card ) => {
			const input = card.querySelector( '.rfb-cc-main input, .rfb-cc-pick input' );

			card.classList.toggle( 'is-selected', !! input && input.checked );
		} );

		// A free card picks itself when you click anywhere on it (some themes stop the hidden input from receiving the click),
		// but not when the click is on a link, a toggle or a control inside it.
		set.addEventListener( 'click', ( event ) => {
			const card = event.target.closest( '.rfb-choice-card.is-free' );

			if ( ! card || event.target.closest( 'a, summary, button, input, select, textarea, label' ) ) {
				return;
			}

			const input = card.querySelector( '.rfb-cc-pick input' );

			if ( input && ! input.disabled ) {
				input.click();
			}
		} );
		set.addEventListener( 'change', mark );
		mark();
	}

	// ---------------------------------------------------------------- repeaters

	function initRepeater( repeater, form ) {
		const rows = repeater.querySelector( '.rfb-rows' );
		const template = repeater.querySelector( '.rfb-row-template' );
		const add = repeater.querySelector( '[data-rfb-add]' );
		const min = Number( repeater.dataset.rfbMin || 0 );
		const max = Number( repeater.dataset.rfbMax || 50 );
		let next = rows.children.length;

		const sync = () => {
			const count = rows.children.length;

			add.disabled = count >= max;
			rows.querySelectorAll( '[data-rfb-remove]' ).forEach( ( button ) => ( button.hidden = count <= Math.max( min, 1 ) ) );
		};

		const addRow = () => {
			if ( rows.children.length >= max ) {
				return null;
			}

			const holder = document.createElement( 'div' );

			holder.innerHTML = template.innerHTML.replace( /__INDEX__/g, String( next++ ) );

			const row = holder.firstElementChild;

			rows.appendChild( row );
			sync();

			return row;
		};

		// The answers kept in the browser put their rows back before the fields are set up (initKeep).
		repeater.rfbAddRow = addRow;
		add.addEventListener( 'click', () => {
			const row = addRow();

			if ( ! row ) {
				return;
			}

			setUp( row, form );
			form.rfbUpdate();

			const first = row.querySelector( 'input:not([type=hidden]), select, textarea' );

			if ( first ) {
				focusOn( first );
			}
		} );

		repeater.addEventListener( 'click', ( event ) => {
			const remove = event.target.closest( '[data-rfb-remove]' );

			if ( remove && repeater.contains( remove ) && rows.children.length > Math.max( min, 1 ) ) {
				remove.closest( '.rfb-rep-row' ).remove();
				sync();
				form.rfbUpdate();
				repeater.dispatchEvent( new Event( 'change', { bubbles: true } ) );
				add.focus();
			}
		} );

		sync();
	}

	// ---------------------------------------------------------------- files

	function initFile( input ) {
		const error = input.closest( '.rfb-field' ).querySelector( '.rfb-file-error' );
		const i18n = input.closest( '[data-rfb-form]' ) && input.closest( '[data-rfb-form]' ).dataset.rfbI18n ? JSON.parse( input.closest( '[data-rfb-form]' ).dataset.rfbI18n ) : {};
		const accepted = ( input.dataset.rfbAccept || '' ).split( ',' ).filter( Boolean );

		const area = input.closest( '[data-rfb-drop]' );

		if ( area && window.DataTransfer ) {
			initDrop( input, area, error, i18n, accepted );
			return;
		}

		input.addEventListener( 'change', () => {
			let message = '';
			const files = Array.from( input.files );

			if ( files.length > Number( input.dataset.rfbMaxFiles || 1 ) ) {
				message = sprintf( i18n.tooMany || 'At most %d files.', Number( input.dataset.rfbMaxFiles ) );
			}

			files.forEach( ( file ) => {
				const ext = file.name.split( '.' ).pop().toLowerCase();

				if ( ! message && accepted.length && ! accepted.includes( ext ) ) {
					message = sprintf( i18n.badType || '%s is not allowed.', file.name );
				} else if ( ! message && file.size > Number( input.dataset.rfbMaxSize ) ) {
					message = sprintf( i18n.tooBig || '%s is too large.', file.name );
				}
			} );

			if ( message ) {
				input.value = '';
			}

			error.textContent = message;
			error.hidden = '' === message;
		} );
	}

	/**
	 * The drop area (0.200.0): files chosen or dropped one after another add up; each is listed with its size and a
	 * button to take it out. The list is what the file input sends.
	 */
	function initDrop( input, area, error, i18n, accepted ) {
		const list = area.parentElement.querySelector( '.rfb-drop-files' );
		const most = Number( input.dataset.rfbMaxFiles ) || 1;
		let kept = [];

		const size = ( bytes ) => ( bytes < 1048576 ? Math.max( 1, Math.round( bytes / 1024 ) ) + ' KB' : ( bytes / 1048576 ).toFixed( 1 ) + ' MB' );
		const draw = () => {
			const data = new DataTransfer();

			kept.forEach( ( file ) => data.items.add( file ) );
			input.files = data.files;
			list.textContent = '';
			list.hidden = ! kept.length;
			kept.forEach( ( file, i ) => {
				const li = document.createElement( 'li' );
				const name = document.createElement( 'span' );
				const weight = document.createElement( 'span' );
				const remove = document.createElement( 'button' );

				li.className = 'rfb-drop-file';
				name.className = 'rfb-drop-name';
				name.textContent = file.name;
				weight.className = 'rfb-drop-size';
				weight.textContent = size( file.size );
				remove.type = 'button';
				remove.className = 'rfb-icon-btn rfb-drop-remove';
				remove.innerHTML = '&times;';
				remove.setAttribute( 'aria-label', sprintf( i18n.removeFile || 'Remove %s', file.name ) );
				remove.addEventListener( 'click', () => {
					kept.splice( i, 1 );
					draw();
					error.hidden = true;
					input.dispatchEvent( new CustomEvent( 'change', { bubbles: true, detail: 'rfb' } ) );
					input.focus();
				} );
				li.append( name, weight, remove );
				list.appendChild( li );
			} );
		};
		const take = ( files ) => {
			let message = '';

			files.forEach( ( file ) => {
				const known = kept.some( ( other ) => other.name === file.name && other.size === file.size );

				if ( accepted.length && ! accepted.includes( file.name.split( '.' ).pop().toLowerCase() ) ) {
					message = message || sprintf( i18n.badType || '%s is not allowed.', file.name );
				} else if ( file.size > Number( input.dataset.rfbMaxSize ) ) {
					message = message || sprintf( i18n.tooBig || '%s is too large.', file.name );
				} else if ( 1 === most ) {
					kept = [ file ];
				} else if ( ! known && kept.length >= most ) {
					message = message || sprintf( i18n.tooMany || 'At most %d files.', most );
				} else if ( ! known ) {
					kept.push( file );
				}
			} );
			draw();
			error.textContent = message;
			error.hidden = '' === message;
		};

		input.addEventListener( 'change', ( event ) => 'rfb' !== event.detail && take( Array.from( input.files ) ) );
		[ 'dragenter', 'dragover' ].forEach( ( name ) => area.addEventListener( name, ( event ) => {
			event.preventDefault();
			area.classList.add( 'is-over' );
		} ) );
		[ 'dragleave', 'drop' ].forEach( ( name ) => area.addEventListener( name, () => area.classList.remove( 'is-over' ) ) );
		area.addEventListener( 'drop', ( event ) => {
			event.preventDefault();
			take( Array.from( event.dataTransfer ? event.dataTransfer.files : [] ) );
			input.dispatchEvent( new CustomEvent( 'change', { bubbles: true, detail: 'rfb' } ) );
		} );
	}

	// ---------------------------------------------------------------- signature pad

	const isMissing = ( box ) => box.hasAttribute( 'data-rfb-required' ) && ! box._rfbDrawn && ! box.closest( '[hidden]' );

	function initSignature( box ) {
		const canvas = box.querySelector( 'canvas' );
		const hint = box.querySelector( '.rfb-sig-hint' );
		const value = box.querySelector( '[data-rfb-sig-value]' );
		const clear = box.parentElement.querySelector( '[data-rfb-sig-clear]' );
		const error = box.parentElement.querySelector( '.rfb-sig-error' );
		const context = canvas.getContext( '2d' );
		let drawing = false;
		let last = null;

		box._rfbDrawn = false;

		/** Match the drawing buffer to the box (and the screen's pixel density); keep what was drawn. */
		const fit = () => {
			const box_ = box.getBoundingClientRect();

			if ( box_.width < 1 || box_.height < 1 ) {
				return;
			}

			const ratio = window.devicePixelRatio || 1;
			const saved = box._rfbDrawn ? value.value : '';

			canvas.width = Math.round( box_.width * ratio );
			canvas.height = Math.round( box_.height * ratio );
			context.setTransform( ratio, 0, 0, ratio, 0, 0 );
			context.lineWidth = 2.4;
			context.lineCap = 'round';
			context.lineJoin = 'round';
			context.strokeStyle = '#14213d';
			context.fillStyle = '#14213d';

			if ( saved ) {
				const image = new Image();

				image.onload = () => context.drawImage( image, 0, 0, box_.width, box_.height );
				image.src = saved;
			}
		};

		const point = ( event ) => {
			const rect = canvas.getBoundingClientRect();

			return { x: event.clientX - rect.left, y: event.clientY - rect.top };
		};

		canvas.addEventListener( 'pointerdown', ( event ) => {
			event.preventDefault();
			drawing = true;
			last = point( event );
			canvas.setPointerCapture( event.pointerId );
			context.beginPath();
			context.arc( last.x, last.y, 1.1, 0, Math.PI * 2 );
			context.fill();
		} );

		canvas.addEventListener( 'pointermove', ( event ) => {
			if ( ! drawing ) {
				return;
			}

			const next = point( event );

			context.beginPath();
			context.moveTo( last.x, last.y );
			context.lineTo( next.x, next.y );
			context.stroke();
			last = next;
		} );

		const finish = () => {
			if ( ! drawing ) {
				return;
			}

			drawing = false;
			box._rfbDrawn = true;
			value.value = canvas.toDataURL( 'image/png' );
			hint.hidden = true;
			clear.hidden = false;
			error.hidden = true;
		};

		canvas.addEventListener( 'pointerup', finish );
		canvas.addEventListener( 'pointercancel', finish );

		clear.addEventListener( 'click', () => {
			context.clearRect( 0, 0, canvas.width, canvas.height );
			box._rfbDrawn = false;
			value.value = '';
			hint.hidden = false;
			clear.hidden = true;
		} );

		if ( window.ResizeObserver ) {
			new ResizeObserver( fit ).observe( box ); // Also runs when a hidden step is shown and the box gets its size.
		} else {
			fit();
		}
	}

	// ---------------------------------------------------------------- steps

	/**
	 * The progress display of a multi-step form (0.98.0): its element and how it follows the current step.
	 *
	 * @param {string}   style  The look ("connected", "bar_percent", "slider", "segments", "ring", "dots", "chevrons",
	 *                          "bar_label", "steps", "bar" or "none").
	 * @param {string[]} titles The steps' titles.
	 * @param {Object}   i18n   The form's texts.
	 * @param {string[]} icons  Each step's icon markup, '' for its number (0.101.0).
	 * @return {{el: HTMLElement, update: Function}|null} The display, or null for none.
	 */
	function buildProgress( style, titles, i18n, icons = [] ) {
		if ( 'none' === style ) {
			return null;
		}

		const n = titles.length;
		const el = document.createElement( 'div' );
		const pct = ( i ) => Math.round( ( i + 1 ) / n * 100 );
		const esc = ( text ) => String( text ).replace( /[&<>"]/g, ( c ) => ( { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ c ] ) );
		const check = '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
		// A step's chosen icon takes the place of its number (0.101.0).
		const icon = ( i ) => ( icons[ i ] ? '<span class="rfb-pg-icon">' + icons[ i ] + '</span>' : '' );
		const numOrIcon = ( i ) => icon( i ) || String( i + 1 );
		const list = ( cls, item ) => '<ol class="' + cls + '">' + titles.map( ( title, i ) => item( title, i ).replace( /^<li/, '<li' + ( icons[ i ] ? ' class="has-icon"' : '' ) ) ).join( '' ) + '</ol>';
		const mark = ( current ) => el.querySelectorAll( 'li' ).forEach( ( li, i ) => {
			li.classList.toggle( 'is-current', i === current );
			li.classList.toggle( 'is-done', i < current );
			li.setAttribute( 'aria-current', i === current ? 'step' : 'false' );
		} );
		let update = mark;

		el.className = 'rfb-progress rfb-progress-' + style;

		switch ( style ) {
			case 'connected':
				el.innerHTML = list( 'rfb-pg-connected', ( title, i ) => '<li><span class="rfb-pg-dot"><span class="rfb-pg-num">' + numOrIcon( i ) + '</span><span class="rfb-pg-check">' + check + '</span></span><span class="rfb-pg-name">' + esc( title ) + '</span></li>' );
				break;
			case 'chevrons':
				el.innerHTML = list( 'rfb-pg-chevrons', ( title, i ) => '<li><span class="rfb-pg-check">' + check + '</span>' + icon( i ) + '<span class="rfb-pg-name">' + esc( title ) + '</span></li>' );
				break;
			case 'segments':
				el.innerHTML = list( 'rfb-pg-segments', ( title ) => '<li><span class="screen-reader-text">' + esc( title ) + '</span></li>' );
				break;
			case 'bar_percent':
			case 'slider':
			case 'bar_label':
			case 'bar':
				el.innerHTML = ( 'bar_label' === style ? '<div class="rfb-pg-line"><strong class="rfb-pg-pct"></strong><span class="rfb-pg-name"></span><span class="rfb-pg-of"></span></div>' : '' ) +
					'<div class="rfb-bar" role="progressbar" aria-valuemin="1" aria-valuemax="' + n + '"><span></span>' + ( 'slider' === style ? '<i class="rfb-pg-knob"><b class="rfb-pg-bubble"></b></i>' : '' ) + '</div>' +
					( 'bar_percent' === style ? '<p class="rfb-pg-pct" aria-hidden="true"></p>' : '' ) + ( 'bar' === style ? '<p class="rfb-progress-label" aria-live="polite"></p>' : '' );
				update = ( current ) => {
					const value = pct( current ) + '%';

					el.querySelector( '.rfb-bar' ).setAttribute( 'aria-valuenow', String( current + 1 ) );
					el.querySelector( '.rfb-bar' ).setAttribute( 'aria-valuetext', sprintf( i18n.step || 'Step %1$d of %2$d', current + 1, n ) + ': ' + titles[ current ] );
					el.querySelector( '.rfb-bar span' ).style.width = value;
					el.querySelectorAll( '.rfb-pg-pct, .rfb-pg-bubble' ).forEach( ( out ) => ( out.textContent = pct( current ) + ' %' ) );
					el.style.setProperty( '--rfb-pg', value );

					if ( 'bar_label' === style ) {
						el.querySelector( '.rfb-pg-name' ).textContent = titles[ current ];
						el.querySelector( '.rfb-pg-of' ).textContent = sprintf( i18n.step || 'Step %1$d of %2$d', current + 1, n );
					}

					if ( 'bar' === style ) {
						el.querySelector( '.rfb-progress-label' ).textContent = sprintf( i18n.step || 'Step %1$d of %2$d', current + 1, n ) + ': ' + titles[ current ];
					}
				};
				break;
			case 'ring':
			case 'dots':
				el.innerHTML = '<div class="rfb-pg-round">' + ( 'ring' === style
					? '<svg viewBox="0 0 64 64" aria-hidden="true"><circle class="rfb-pg-ring-track" cx="32" cy="32" r="28"/><circle class="rfb-pg-ring-fill" cx="32" cy="32" r="28" pathLength="100"/></svg>'
					: '<span class="rfb-pg-dots" aria-hidden="true">' + Array.from( { length: 12 }, ( _, i ) => '<i style="--i:' + i + '"></i>' ).join( '' ) + '</span>' ) +
					'<span class="rfb-pg-center"></span></div><div class="rfb-pg-text" aria-live="polite"><strong class="rfb-pg-name"></strong><span class="rfb-pg-next"></span></div>';
				update = ( current ) => {
					el.querySelector( '.rfb-pg-center' ).textContent = 'ring' === style ? sprintf( i18n.ofSteps || '%1$d of %2$d', current + 1, n ) : pct( current ) + ' %';
					el.querySelector( '.rfb-pg-name' ).textContent = titles[ current ];
					el.querySelector( '.rfb-pg-next' ).textContent = current < n - 1 ? sprintf( i18n.nextStep || 'Next: %s', titles[ current + 1 ] ) : ( i18n.lastStep || 'Last step' );
					el.style.setProperty( '--rfb-pg-n', String( pct( current ) ) );
					el.querySelectorAll( '.rfb-pg-dots i' ).forEach( ( dot, i ) => dot.classList.toggle( 'is-on', i < Math.round( pct( current ) / 100 * 12 ) ) );
				};
				break;
			default:
				el.innerHTML = list( 'rfb-stepper', ( title, i ) => '<li data-i="' + i + '"><span class="rfb-stepper-num">' + numOrIcon( i ) + '</span><span class="rfb-stepper-title">' + esc( title ) + '</span></li>' );
		}

		return { el, update };
	}

	/**
	 * The steps listed in a sidebar beside the form (0.98.0): number (a tick once done), title and description, a line
	 * between them; done steps and the next one can be clicked.
	 *
	 * @param {HTMLElement}   box    The Steps widget's box.
	 * @param {HTMLElement[]} steps  The steps.
	 * @param {string[]}      titles Their titles.
	 * @param {Object}        i18n   The form's texts.
	 * @param {Function}      goTo   Moves to a step (through the checks when forward).
	 * @return {{update: Function}} How it follows the current step.
	 */
	function buildSidebar( box, steps, titles, i18n, goTo ) {
		const nav = document.createElement( 'nav' );
		const heading = box.dataset.rfbSideHeading || '';

		nav.className = 'rfb-steps-side';
		nav.setAttribute( 'aria-label', i18n.stepsLabel || 'Steps' );

		if ( heading ) {
			const h = document.createElement( 'p' );
			h.className = 'rfb-side-heading';
			h.textContent = heading;
			nav.appendChild( h );
		}

		const ol = document.createElement( 'ol' );

		steps.forEach( ( step, i ) => {
			const li = document.createElement( 'li' );
			const button = document.createElement( 'button' );

			button.type = 'button';
			button.className = 'rfb-side-step';
			button.innerHTML = '<span class="rfb-side-num"><span class="rfb-pg-num"></span><svg class="rfb-pg-check" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="rfb-side-text"><strong></strong><span></span></span>';
			// The step's chosen icon takes the place of its number (0.101.0).
			if ( step.dataset.rfbIcon ) {
				button.querySelector( '.rfb-pg-num' ).innerHTML = '<span class="rfb-pg-icon">' + step.dataset.rfbIcon + '</span>';
				li.classList.add( 'has-icon' );
			} else {
				button.querySelector( '.rfb-pg-num' ).textContent = String( i + 1 );
			}
			button.querySelector( 'strong' ).textContent = titles[ i ];
			button.querySelector( '.rfb-side-text span' ).textContent = step.dataset.rfbDescription || '';
			button.addEventListener( 'click', () => goTo( i ) );
			li.appendChild( button );
			ol.appendChild( li );
		} );

		nav.appendChild( ol );
		box.prepend( nav );

		return {
			// skipped: whether a step is left out for these answers (0.200.0).
			update( current, reached, skipped = () => false ) {
				let number = 0;
				let ahead = false;

				ol.querySelectorAll( 'li' ).forEach( ( li, i ) => {
					li.hidden = skipped( i );

					if ( li.hidden ) {
						return;
					}

					number++;

					if ( ! li.classList.contains( 'has-icon' ) ) {
						li.querySelector( '.rfb-pg-num' ).textContent = String( number );
					}

					li.classList.toggle( 'is-current', i === current );
					// Done: before the current step. Visited further on: can be clicked, but not ticked.
					li.classList.toggle( 'is-done', i < current );
					li.classList.toggle( 'is-visited', i > current && i <= reached );
					// The next step can be clicked, the ones after it not yet.
					li.querySelector( 'button' ).disabled = i > reached && ahead;
					ahead = ahead || i > reached;
					li.querySelector( 'button' ).setAttribute( 'aria-current', i === current ? 'step' : 'false' );
				} );

				// On a phone the steps are a row that can scroll (0.147.0): the current one is brought into it, without
				// moving the page.
				const now = ol.children[ current ];

				if ( now && ol.scrollWidth > ol.clientWidth ) {
					ol.scrollTo( { left: ol.scrollLeft + now.getBoundingClientRect().left - ol.getBoundingClientRect().left - ( ( ol.clientWidth - now.offsetWidth ) / 2 ), behavior: 'smooth' } );
				}
			},
		};
	}

	/**
	 * Each step a section of an accordion (0.98.0): a header with its icon (or number), title, description, its status
	 * (Completed, In progress, Not started) and where the form stands; the current step is open below its header.
	 *
	 * @param {HTMLElement[]} steps  The steps.
	 * @param {string[]}      titles Their titles.
	 * @param {Object}        i18n   The form's texts.
	 * @param {Function}      goTo   Moves to a step (through the checks when forward).
	 * @return {{update: Function}} How it follows the current step.
	 */
	function buildAccordion( steps, titles, i18n, goTo ) {
		const heads = steps.map( ( step, i ) => {
			const head = document.createElement( 'button' );

			head.type = 'button';
			head.className = 'rfb-acc-step';
			head.innerHTML = '<span class="rfb-acc-step-icon"></span><span class="rfb-acc-step-main"><span class="rfb-acc-step-title"><strong></strong><em class="rfb-acc-status"></em></span><span class="rfb-acc-step-desc"></span></span><span class="rfb-acc-step-side"><strong></strong><span></span></span><span class="rfb-acc-chev" aria-hidden="true"></span>';
			head.querySelector( '.rfb-acc-step-title strong' ).textContent = titles[ i ];
			head.querySelector( '.rfb-acc-step-desc' ).textContent = step.dataset.rfbDescription || '';

			// The step's icon is the server's own markup; without one, its number.
			if ( step.dataset.rfbIcon ) {
				head.querySelector( '.rfb-acc-step-icon' ).innerHTML = step.dataset.rfbIcon;
			} else {
				head.querySelector( '.rfb-acc-step-icon' ).textContent = String( i + 1 );
				head.querySelector( '.rfb-acc-step-icon' ).classList.add( 'is-number' );
			}

			step.id = step.id || 'rfb-step-' + Math.random().toString( 36 ).slice( 2, 9 );
			head.setAttribute( 'aria-controls', step.id );
			head.addEventListener( 'click', () => goTo( i ) );
			step.before( head );

			return head;
		} );

		return {
			update( current, skipped = () => false ) {
				const total = steps.filter( ( step, i ) => ! skipped( i ) ).length;
				let number = 0;
				let ahead = false;

				heads.forEach( ( head, i ) => {
					head.hidden = skipped( i );

					if ( head.hidden ) {
						return;
					}

					number++;

					if ( head.querySelector( '.rfb-acc-step-icon.is-number' ) ) {
						head.querySelector( '.rfb-acc-step-icon' ).textContent = String( number );
					}

					const state = i < current ? 'done' : ( i === current && 'now' ) || 'todo';
					const status = { done: i18n.stepDone || 'Completed', now: i18n.stepNow || 'In progress', todo: i18n.stepTodo || 'Not started' }[ state ];
					const sideTop = { done: i18n.stepAllSet || 'All set!', now: sprintf( i18n.step || 'Step %1$d of %2$d', number, total ), todo: '' }[ state ];
					const sideSub = { done: i18n.stepChange || 'Change if needed', now: i18n.stepFill || 'Fill in the details', todo: '' }[ state ];

					head.className = 'rfb-acc-step is-' + state;
					head.setAttribute( 'aria-expanded', i === current ? 'true' : 'false' );
					head.disabled = i > current && ahead;
					ahead = ahead || i > current;
					head.querySelector( '.rfb-acc-status' ).textContent = status;
					head.querySelector( '.rfb-acc-step-side strong' ).textContent = sideTop;
					head.querySelector( '.rfb-acc-step-side span' ).textContent = sideSub;
				} );
			},
		};
	}

	/**
	 * Back or Next as the Steps widget sets it (icons and animations 0.97.0; type, size, text and ID 0.99.0): on the
	 * site and in the editor's preview.
	 *
	 * @param {HTMLButtonElement} button The button.
	 * @param {DOMStringMap}      data   The Steps widget box's data (data-rfb-back-icon is data.rfbBackIcon).
	 * @param {string}            which  "rfbBack" or "rfbNext".
	 * @param {string}            text   The form settings' text, when the widget has none.
	 */
	function dressStepButton( button, data, which, text ) {
		const icon = data[ which + 'Icon' ] || '';
		const label = document.createElement( 'span' );

		label.className = 'rfb-btn-text';
		label.textContent = data[ which + 'Text' ] || text;
		button.appendChild( label );

		if ( data[ which + 'Id' ] && ! document.getElementById( data[ which + 'Id' ] ) ) {
			button.id = data[ which + 'Id' ];
		}

		if ( icon ) {
			button.insertAdjacentHTML( 'right' === data[ which + 'Place' ] ? 'beforeend' : 'afterbegin', icon );
		}

		( data[ which + 'Class' ] || '' ).split( ' ' ).filter( Boolean ).forEach( ( name ) => button.classList.add( name ) );
		button.style.cssText += data[ which + 'Style' ] || '';
	}

	/**
	 * The Animated Buttons acting as Back, Next or Submit (0.163.0) that a Steps widget drives: those aimed at it by
	 * their "Controls" setting (data-rf-step-target, the Steps widget's element id; 0.164.0), wherever they are on the
	 * page, and those aimed at none inside its form when it is the form's first Steps widget.
	 *
	 * @param {Element}  home  The form (site), or the document's body (editor).
	 * @param {string[]} ids   The element ids of the Steps widget(s) this is.
	 * @param {boolean}  first Whether it is the first Steps widget of its form (takes the buttons aimed at none).
	 * @return {Element[]} The buttons.
	 */
	function stepRoleButtons( home, ids, first ) {
		return Array.from( home.ownerDocument.querySelectorAll( '[data-rf-step-role]' ) ).filter( ( el ) => {
			const target = el.dataset.rfStepTarget || '';

			return target ? ids.includes( target ) : first && home.contains( el );
		} );
	}

	/**
	 * Shows each of a Steps widget's Animated Buttons where its own button would show (.rf-ab-step-off on the button's
	 * widget elsewhere), and hides the own one it stands for (.rfb-step-replaced).
	 *
	 * @param {Element[]}                                            buttons stepRoleButtons().
	 * @param {{back: boolean, next: boolean, submit: boolean}}      shown   Which show on the current step.
	 * @param {{back: Element, next: Element, submit: Element|null}} own     The Steps widget's own buttons.
	 */
	function syncStepRoles( buttons, shown, own ) {
		const found = { back: false, next: false, submit: false };

		buttons.forEach( ( el ) => {
			const role = el.dataset.rfStepRole;

			if ( role in found ) {
				found[ role ] = true;
				( el.closest( '.refraction-element' ) || el ).classList.toggle( 'rf-ab-step-off', ! shown[ role ] );
			}
		} );

		// A button no longer acting as one (its setting changed in the editor) shows again.
		document.querySelectorAll( '.rf-ab-step-off' ).forEach( ( widget ) => {
			if ( ! widget.querySelector( '[data-rf-step-role]' ) ) {
				widget.classList.remove( 'rf-ab-step-off' );
			}
		} );

		Object.keys( found ).forEach( ( role ) => {
			if ( own[ role ] ) {
				own[ role ].classList.toggle( 'rfb-step-replaced', found[ role ] );
			}
		} );
	}

	/**
	 * A click on one of a Steps widget's Animated Buttons: Back and Next click its own (the checks and the step change
	 * stay the Steps widget's); a Submit outside the form sends the form.
	 *
	 * @param {HTMLFormElement}                form    The form.
	 * @param {Function}                       buttons Gives stepRoleButtons() at the time of the click.
	 * @param {{back: Element, next: Element}} own     The Steps widget's own buttons.
	 */
	function bindStepRoles( form, buttons, own ) {
		document.addEventListener( 'click', ( event ) => {
			const el = event.target.closest && event.target.closest( '[data-rf-step-role]' );

			if ( ! el || ! buttons().includes( el ) ) {
				return;
			}

			const role = el.dataset.rfStepRole;

			if ( own[ role ] ) {
				event.preventDefault();
				own[ role ].click();
			} else if ( 'submit' === role && ! form.contains( el ) ) {
				event.preventDefault();

				if ( form.requestSubmit ) {
					form.requestSubmit();
				} else {
					form.submit();
				}
			}
		} );
	}

	/**
	 * The element id of the widget an element is in (a Steps widget's box).
	 *
	 * @param {Element} el The element.
	 * @return {string} The id, or ''.
	 */
	const widgetId = ( el ) => ( ( el && el.closest( '.refraction-element' ) ) || { dataset: {} } ).dataset.id || '';

	/**
	 * The step coming in (0.100.0; more kinds and settings 0.101.0), from the Steps widget's data: data-rfb-anim (the
	 * kind), -ms (duration), -delay, -ease, -distance (how far slides travel) and -stagger (ms between the step's
	 * fields: each field comes in after the one before it). Nothing for visitors who ask for less motion.
	 *
	 * @param {HTMLElement}      step The step now shown.
	 * @param {DOMStringMap|{}} data The Steps widget box's data.
	 * @param {number}           dir  1 going forward, -1 going back.
	 */
	function animateStep( step, data, dir ) {
		const kind = data && data.rfbAnim;

		if ( ! kind || ! step.animate || ( window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches ) ) {
			return;
		}

		const d = Number( data.rfbAnimDistance ) || 48;
		const frames = {
			fade: [ {}, {} ],
			slide: [ { transform: `translateX(${ dir * d }px)` }, {} ],
			slide_up: [ { transform: `translateY(${ d }px)` }, {} ],
			slide_down: [ { transform: `translateY(${ -d }px)` }, {} ],
			slide_flow: [ { transform: `translateY(${ dir * d }px)` }, {} ],
			zoom: [ { transform: 'scale(.92)' }, {} ],
			zoom_out: [ { transform: 'scale(1.08)' }, {} ],
			flip: [ { transform: `perspective(900px) rotateY(${ dir * -16 }deg)`, transformOrigin: dir > 0 ? 'left center' : 'right center' }, { transformOrigin: dir > 0 ? 'left center' : 'right center' } ],
			flip_x: [ { transform: 'perspective(900px) rotateX(-18deg)', transformOrigin: 'top center' }, { transformOrigin: 'top center' } ],
			blur: [ { filter: 'blur(10px)', transform: 'scale(1.02)' }, { filter: 'blur(0)' } ],
			rotate: [ { transform: `rotate(${ dir * -4 }deg) translateY(${ d / 2 }px)`, transformOrigin: 'center bottom' }, { transformOrigin: 'center bottom' } ],
			skew: [ { transform: `translateX(${ dir * d }px) skewX(${ dir * -8 }deg)` }, {} ],
			bounce: [ { transform: 'scale(.86)' }, { offset: 0.6, opacity: 1, transform: 'scale(1.03)' }, { transform: 'scale(.99)', offset: 0.8 }, {} ],
			drop: [ { transform: `translateY(${ -d }px)` }, { offset: 0.65, opacity: 1, transform: `translateY(${ d / 6 }px)` }, {} ],
		}[ kind ];

		if ( ! frames ) {
			return;
		}

		const keyframes = frames.map( ( frame, i ) => {
			const last = i === frames.length - 1;

			return Object.assign( { opacity: 0 === i ? 0 : 1 }, last ? { transform: 'none' } : {}, frame );
		} );
		const easing = {
			smooth: 'cubic-bezier(.22,.8,.3,1)',
			ease: 'ease',
			in_out: 'ease-in-out',
			linear: 'linear',
			back: 'cubic-bezier(.34,1.56,.64,1)',
			snappy: 'cubic-bezier(.7,0,.2,1)',
		}[ data.rfbAnimEase ] || 'cubic-bezier(.22,.8,.3,1)';
		const timing = { duration: Number( data.rfbAnimMs ) || 350, delay: Number( data.rfbAnimDelay ) || 0, easing, fill: 'backwards' };
		const stagger = Number( data.rfbAnimStagger ) || 0;
		const parts = stagger ? Array.from( step.querySelectorAll( '.rfb-step-head, .rfb-field, .rfb-actions' ) ).filter( ( el ) => ! el.parentElement.closest( '.rfb-field' ) ) : [];

		// Field by field when the step has them, else the whole step.
		if ( parts.length ) {
			parts.forEach( ( part, i ) => part.animate( keyframes, Object.assign( {}, timing, { delay: timing.delay + i * stagger } ) ) );
		} else {
			step.animate( keyframes, timing );
		}
	}

	function initSteps( form ) {
		// Steps are sections of the form itself, or of a Steps widget on a form built in the page editor.
		const steps = Array.from( form.querySelectorAll( ':scope > [data-rfb-step], [data-rfb-steps] > [data-rfb-step]' ) );

		if ( steps.length < 2 ) {
			return;
		}

		const i18n = form.dataset.rfbI18n ? JSON.parse( form.dataset.rfbI18n ) : {};
		const actions = form.querySelector( '.rfb-actions' );
		const submitButton = form.querySelector( '.rfb-submit' );
		let submit = actions;

		// A Submit button placed inside a step (page editor forms) would take Back / Next away with that step: they get
		// their own row after the steps instead.
		const lastActions = actions && actions.closest( '[data-rfb-step]' ) ? actions : null;

		if ( ! actions || lastActions ) {
			submit = document.createElement( 'div' );
			submit.className = 'rfb-actions rfb-step-nav';
			steps[ steps.length - 1 ].after( submit );
		}
		const nextText = form.dataset.rfbNext || 'Next';
		const backText = form.dataset.rfbBack || 'Back';
		// Layout and progress (0.98.0): from the Steps widget, else the form settings.
		const box = steps[ 0 ].closest( '[data-rfb-steps]' );
		const layout = box && box.dataset.rfbLayout ? box.dataset.rfbLayout : 'top';
		const style = 'accordion' === layout ? 'none' : ( box && box.dataset.rfbProgressStyle ) || form.dataset.rfbProgress || 'steps';
		// A step whose rule does not match these answers is left out (0.200.0): applyConditions() hid what is in it.
		const skipped = ( i ) => !! steps[ i ].querySelector( ':scope > .rfb-step-if[hidden]' );
		const live = () => steps.map( ( step, i ) => i ).filter( ( i ) => ! skipped( i ) );
		const after = ( i ) => live().find( ( n ) => n > i );
		const before = ( i ) => live().reverse().find( ( n ) => n < i );
		const titles = steps.map( ( step, i ) => step.dataset.rfbTitle || sprintf( i18n.step || 'Step %1$d of %2$d', i + 1, steps.length ) );
		const counts = [];
		let current = 0;
		let reached = 0;
		// The first step shows without the transition.
		let started = false;

		form.classList.add( 'rfb-multistep' );

		// Each step's count ("Step 1/6") above its title.
		if ( box && box.hasAttribute( 'data-rfb-counter' ) ) {
			steps.forEach( ( step, i ) => {
				const head = step.querySelector( '.rfb-step-head' );

				if ( head ) {
					counts[ i ] = document.createElement( 'p' );
					counts[ i ].className = 'rfb-step-count';
					head.prepend( counts[ i ] );
				}
			} );
		}

		let progress = null;
		let drawn = '';

		/** The progress and the counts for the steps these answers need; drawn again only when those change. */
		const follow = () => {
			const list = live();

			if ( list.join() !== drawn ) {
				const old = progress;

				drawn = list.join();
				progress = buildProgress( style, list.map( ( i ) => titles[ i ] ), i18n, list.map( ( i ) => steps[ i ].dataset.rfbIcon || '' ) );

				if ( progress && old ) {
					old.el.replaceWith( progress.el );
				} else if ( progress ) {
					steps[ 0 ].parentNode.insertBefore( progress.el, steps[ 0 ] );
				}

				list.forEach( ( i, at ) => counts[ i ] && ( counts[ i ].textContent = sprintf( i18n.stepShort || 'Step %1$d/%2$d', at + 1, list.length ) ) );
			}

			if ( progress ) {
				progress.update( Math.max( 0, list.indexOf( current ) ) );
			}

			if ( side ) {
				side.update( current, reached, skipped );
			}

			if ( accordion ) {
				accordion.update( current, skipped );
			}
		};

		// A step clicked in the sidebar or the accordion: back at once, forward only through the checks.
		const goTo = ( index ) => {
			for ( let i = current; i < index; i++ ) {
				const bad = skipped( i ) ? [] : problems( steps[ i ] );

				if ( bad.length ) {
					show( i, false );
					tell( bad );
					return;
				}
			}

			if ( index <= reached || index === after( reached ) ) {
				show( index, true );
			}
		};

		const side = 'sidebar' === layout && box ? buildSidebar( box, steps, titles, i18n, goTo ) : null;
		const accordion = 'accordion' === layout ? buildAccordion( steps, titles, i18n, goTo ) : null;

		const back = document.createElement( 'button' );
		const next = document.createElement( 'button' );

		back.type = next.type = 'button';
		back.className = 'rfb-btn rfb-btn-light rfb-back';
		next.className = 'rfb-btn rfb-btn-primary rfb-next';

		// Icons and hover animations from the Steps widget (0.97.0): the icon markup is the server's own.
		const look = steps[ 0 ].closest( '[data-rfb-steps]' );

		dressStepButton( back, look ? look.dataset : {}, 'rfbBack', backText );
		dressStepButton( next, look ? look.dataset : {}, 'rfbNext', nextText );
		submit.prepend( next );
		submit.prepend( back );
		// The Steps widgets of this form (more than one make one run of steps) and the buttons aimed at them.
		const roleButtons = () => stepRoleButtons( form, Array.from( form.querySelectorAll( '[data-rfb-steps]' ) ).map( widgetId ).filter( Boolean ), true );

		bindStepRoles( form, roleButtons, { back, next } );

		// An Animated Button drawn again (the editor) or added later takes its place at once.
		const roles = () => syncStepRoles( roleButtons(), { back: current > 0, next: current < steps.length - 1, submit: current === steps.length - 1 }, { back, next, submit: submitButton } );

		document.addEventListener( 'refraction:step-role', roles );

		const show = ( index, focus ) => {
			const previous = current;

			current = Math.max( 0, Math.min( steps.length - 1, index ) );
			steps.forEach( ( step, i ) => ( step.hidden = i !== current ) );

			if ( started && previous !== current ) {
				animateStep( steps[ current ], look ? look.dataset : {}, current > previous ? 1 : -1 );
			}
			back.hidden = undefined === before( current );

			// On the last step Back sits next to the Submit button placed in that step.
			( current === steps.length - 1 && lastActions ? lastActions : submit ).prepend( back );
			next.hidden = current === steps.length - 1;
			if ( submitButton ) {
				submitButton.hidden = current !== steps.length - 1;
			}

			roles();

			reached = Math.max( reached, current );

			// The accordion keeps Back and Next inside the open step.
			if ( accordion ) {
				if ( ! ( current === steps.length - 1 && lastActions ) ) {
					steps[ current ].append( submit );
				}
			}

			follow();

			if ( focus ) {
				arrive();
			}

			form.dispatchEvent( new CustomEvent( 'rfb-step', { detail: current } ) );
		};

		/**
		 * At a new step: its top (the progress, or the accordion's header) comes into view, and the focus goes to its
		 * first box; to the step itself on a touch screen, where a focused box brings up the keyboard, and when that box
		 * would open a calendar or a list over the step (0.200.0).
		 */
		const arrive = () => {
			const step = steps[ current ];
			const top = ( accordion && step.previousElementSibling ) || ( side && box ) || ( progress && progress.el ) || step;
			const at = top.getBoundingClientRect().top;

			if ( at < 0 || at > window.innerHeight * 0.6 ) {
				top.style.scrollMarginTop = '24px';
				top.scrollIntoView( { block: 'start', behavior: calm() ? 'auto' : 'smooth' } );
			}

			const first = step.querySelector( 'input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled)' );
			const touch = !! window.matchMedia && window.matchMedia( '(pointer: coarse)' ).matches;

			if ( first && ! touch && ! opensCalendar( first ) && ! first.closest( '[data-rfb-flags]' ) ) {
				first.focus( { preventScroll: true } );
			} else {
				step.tabIndex = -1;
				step.focus( { preventScroll: true } );
			}
		};

		next.addEventListener( 'click', () => {
			const bad = problems( steps[ current ] );

			if ( bad.length ) {
				tell( bad );
				return;
			}

			show( after( current ), true );
		} );

		back.addEventListener( 'click', () => show( before( current ), true ) );

		// The answers can bring a step in or leave it out (after init()'s own listener, which applies the rules).
		form.addEventListener( 'rfb-updated', follow );

		if ( box && box.hasAttribute( 'data-rfb-auto-next' ) ) {
			goOnByItself( form, () => ( current < steps.length - 1 ? steps[ current ] : null ), next );
		}

		form.addEventListener( 'keydown', ( event ) => {
			// An Enter that already did something (picked from the country or address list) stays on the step (0.200.0).
			if ( 'Enter' === event.key && ! event.defaultPrevented && current < steps.length - 1 && ! [ 'TEXTAREA', 'BUTTON' ].includes( event.target.tagName ) ) {
				event.preventDefault();
				next.click();
			}
		} );

		form.addEventListener( 'submit', ( event ) => {
			// Every step must be valid before the server sees it; jump to the first one that is not.
			for ( let i = 0; i < steps.length; i++ ) {
				const bad = skipped( i ) ? [] : problems( steps[ i ] );

				if ( bad.length ) {
					event.preventDefault();
					show( i, false );
					tell( bad );
					return;
				}
			}
		} );

		const withError = steps.findIndex( ( step ) => step.querySelector( '.has-error' ) );

		// After a reload the step the visitor was on, when the form keeps the answers.
		const kept = Math.min( steps.length - 1, form.rfbKeptStep || 0 );

		show( withError > -1 ? withError : ( skipped( kept ) ? 0 : kept ), withError > -1 );
		started = true;
	}

	/**
	 * Go on after a choice (0.200.0): on a step with one question to pick from, picking with the mouse or a finger goes
	 * to the next step. Not with the arrow keys, which pass over every choice on the way to the wanted one.
	 *
	 * @param {HTMLFormElement}   form
	 * @param {Function}          step The step in view, null on the last.
	 * @param {HTMLButtonElement} next The Next button.
	 */
	function goOnByItself( form, step, next ) {
		let pressed = 0;
		let timer = 0;

		form.addEventListener( 'pointerup', () => ( pressed = Date.now() ) );
		form.addEventListener( 'change', ( event ) => {
			window.clearTimeout( timer );

			if ( 'radio' !== event.target.type || Date.now() - pressed > 500 ) {
				return;
			}

			// A moment to see the pick; by then the rules have shown or hidden what depends on it.
			timer = window.setTimeout( () => {
				const at = step();
				const questions = at ? Array.from( at.querySelectorAll( '.rfb-field' ) ).filter( ( field ) => field.offsetParent && ! field.parentElement.closest( '.rfb-field' ) && field.querySelector( 'input, select, textarea' ) ) : [];
				const more = 1 === questions.length ? Array.from( questions[ 0 ].querySelectorAll( 'input:not([type=hidden]), select, textarea' ) ).some( ( el ) => 'radio' !== el.type && ! el.disabled && el.offsetParent ) : true;

				if ( ! more && questions[ 0 ].contains( event.target ) ) {
					next.click();
				}
			}, 350 );
		} );
	}

	/**
	 * Keep the answers after a reload (0.200.0): in this browser tab only (sessionStorage), until the form is sent. Files,
	 * signatures and passwords are not kept. The answers go back into the plain boxes before any of them is set up.
	 */
	function initKeep( form ) {
		if ( ! form.querySelector( '[data-rfb-keep]' ) ) {
			return;
		}

		const key = 'rfb-keep:' + form.id + ':' + window.location.pathname + ( new URLSearchParams( window.location.search ).get( 'page_id' ) || '' );
		const store = ( value ) => {
			try {
				if ( null === value ) {
					window.sessionStorage.removeItem( key );
				} else {
					window.sessionStorage.setItem( key, JSON.stringify( value ) );
				}
			} catch ( e ) {}
		};
		const controls = () => Array.from( form.querySelectorAll( 'input[name^="values["], select[name^="values["], textarea[name^="values["]' ) ).filter( ( el ) => ! [ 'file', 'password' ].includes( el.type ) && ! el.hasAttribute( 'data-rfb-sig-value' ) );
		const repeaters = () => Array.from( form.querySelectorAll( '.rfb-repeater' ) );
		// A row's number in the names has holes once rows were removed: kept as its place in the list.
		const placeOf = ( el ) => {
			const row = el.closest( '.rfb-rep-row' );
			const at = row ? Array.prototype.indexOf.call( row.parentElement.children, row ) : 0;

			return row ? el.name.replace( /^(values\[[^\]]+\]\[)[^\]]*\]/, '$1' + at + ']' ) : el.name;
		};
		let state = null;

		try {
			state = JSON.parse( window.sessionStorage.getItem( key ) || 'null' );
		} catch ( e ) {}

		// Back from the server with messages: the answers are its own. Sent and not refused: start afresh.
		const refused = !! form.querySelector( '.has-error' ) || /[?&]rfb_e=/.test( window.location.search );

		if ( state && state.sent && ! refused ) {
			state = null;
			store( null );
		}

		if ( state && ! refused ) {
			repeaters().forEach( ( repeater, i ) => {
				while ( repeater.querySelector( '.rfb-rows' ).children.length < ( ( state.rows || [] )[ i ] || 0 ) && repeater.rfbAddRow() ) {} // eslint-disable-line no-empty
			} );
			controls().forEach( ( el ) => {
				const values = ( state.values || {} )[ placeOf( el ) ];

				if ( [ 'checkbox', 'radio' ].includes( el.type ) ) {
					el.checked = !! values && values.includes( el.value );
				} else if ( values ) {
					el.value = values[ 0 ];
				}
			} );
			form.rfbKeptStep = state.step || 0;
		}

		let step = form.rfbKeptStep || 0;
		let timer = 0;
		const save = () => {
			const values = {};

			controls().forEach( ( el ) => {
				if ( ! [ 'checkbox', 'radio' ].includes( el.type ) || el.checked ) {
					( values[ placeOf( el ) ] = values[ placeOf( el ) ] || [] ).push( el.value );
				}
			} );
			store( { step, rows: repeaters().map( ( r ) => r.querySelector( '.rfb-rows' ).children.length ), values } );
		};
		const later = () => {
			window.clearTimeout( timer );
			timer = window.setTimeout( save, 200 );
		};

		form.addEventListener( 'input', later );
		form.addEventListener( 'change', later );
		form.addEventListener( 'rfb-step', ( event ) => {
			step = event.detail;

			// Not on the first look: opening the form stores nothing.
			if ( step || state ) {
				later();
			}
		} );
		window.addEventListener( 'pagehide', () => timer && ! form.rfbSending && save() );
		form.rfbSent = () => {
			window.clearTimeout( timer );
			timer = 0;
			store( { sent: true } );
		};
	}

	// ---------------------------------------------------------------- Steps in the editor's preview (0.100.0)

	/** Which step each Steps widget shows in the editor, kept while the widget is drawn again. */
	const previewAt = {};

	/** The form's own settings (the cog) in the editor: progress display and Back / Next texts. */
	const documentSetting = ( name, fallback ) => {
		try {
			const page = window.parent && window.parent.refraction && window.parent.refraction.settings && window.parent.refraction.settings.page;
			const value = page && page.model ? page.model.get( name ) : '';

			return value || fallback;
		} catch ( e ) {
			return fallback;
		}
	};

	/**
	 * Whether the form in the editor has a submit button besides the Steps widget's own (0.105.0): a Submit button
	 * widget, or a button set to submit (the event form's Event button). Read from the editor's data, which exists
	 * before the widgets are drawn (the server decides the same way, Editor_Forms::has_submit()).
	 */
	function formHasSubmit() {
		try {
			const editor = window.parent && window.parent.refraction;
			const walk = ( container ) => ( container.children || [] ).some( ( child ) => {
				const type = child.model && child.model.get( 'widgetType' );
				const kind = child.settings && child.settings.get ? child.settings.get( 'button_kind' ) : '';

				const role = child.settings && child.settings.get ? child.settings.get( 'step_role' ) : '';

				return 'rfb-submit' === type || 'submit' === kind || ( 'refraction-animated-button' === type && 'submit' === role ) || walk( child );
			} );

			return !! ( editor && editor.getPreviewContainer && walk( editor.getPreviewContainer() ) );
		} catch ( e ) {
			return false;
		}
	}

	/**
	 * The chosen layout, drawn in the editor as on the site: the progress, the sidebar or the accordion, "Step 1/6" and
	 * Back / Next with their settings. One step shows at a time; the progress, the sidebar, the accordion's headers and
	 * Back / Next move between steps (no checks in the editor), so each step's fields stay reachable.
	 *
	 * @param {HTMLElement} box The Steps widget's box (.rfb-steps-editor).
	 */
	function previewSteps( box ) {
		if ( box.rfbPreview ) {
			box.rfbPreview();
			return;
		}

		const id = ( box.closest( '.refraction-element' ) || {} ).dataset?.id || '';
		const i18n = box.dataset.rfbI18n ? JSON.parse( box.dataset.rfbI18n ) : {};
		let observer = null;

		const build = () => {
			if ( observer ) {
				observer.disconnect();
			}

			box.querySelectorAll( '.rfb-ed-built' ).forEach( ( el ) => el.remove() );

			const slots = Array.from( box.children ).filter( ( el ) => el.classList.contains( 'rfb-step-slot' ) );
			const meta = box.dataset.rfbMeta ? JSON.parse( box.dataset.rfbMeta ) : [];
			const layout = box.dataset.rfbLayout || 'top';
			const style = 'accordion' === layout ? 'none' : box.dataset.rfbProgressStyle || documentSetting( 'rfb_progress', 'steps' );
			const titles = slots.map( ( slot, i ) => ( meta[ i ] && meta[ i ].title ) || sprintf( i18n.step || 'Step %1$d of %2$d', i + 1, slots.length ) );
			const mark = ( el ) => {
				el.classList.add( 'rfb-ed-built' );
				return el;
			};

			slots.forEach( ( slot, i ) => {
				slot.classList.add( 'rfb-step' );
				slot.dataset.rfbDescription = ( meta[ i ] && meta[ i ].description ) || '';
				slot.dataset.rfbIcon = ( meta[ i ] && meta[ i ].icon ) || '';
			} );

			if ( slots.length < 2 ) {
				slots.forEach( ( slot ) => slot.classList.remove( 'rfb-ed-hidden' ) );
				observe();
				return;
			}

			let current = Math.min( previewAt[ id ] || 0, slots.length - 1 );
			const show = ( index, animate ) => {
				const previous = current;

				current = Math.max( 0, Math.min( slots.length - 1, index ) );
				previewAt[ id ] = current;
				slots.forEach( ( slot, i ) => slot.classList.toggle( 'rfb-ed-hidden', i !== current ) );

				// The transition chosen on the widget plays in the editor too.
				if ( false !== animate && previous !== current ) {
					animateStep( slots[ current ], box.dataset, current > previous ? 1 : -1 );
				}
				back.hidden = 0 === current;
				next.hidden = current === slots.length - 1;

				if ( submit ) {
					submit.hidden = current !== slots.length - 1 || formHasSubmit();
				}

				// This Steps widget's buttons: aimed at it, or at none when it is the first on the page.
				box.rfbRoles = () => syncStepRoles( box.rfbRoleButtons(), { back: current > 0, next: current < slots.length - 1, submit: current === slots.length - 1 }, { back, next, submit } );
				box.rfbRoles();

				if ( progress ) {
					progress.update( current );
				}

				if ( side ) {
					side.update( current, slots.length - 1 );
				}

				if ( accordion ) {
					accordion.update( current );
					slots[ current ].append( nav );
				} else {
					slots[ slots.length - 1 ].after( nav );
				}
			};

			const progress = buildProgress( style, titles, i18n, slots.map( ( slot ) => slot.dataset.rfbIcon || '' ) );

			if ( progress ) {
				slots[ 0 ].before( mark( progress.el ) );
				// The progress's steps move the preview between steps.
				progress.el.querySelectorAll( 'li' ).forEach( ( li, i ) => li.addEventListener( 'click', () => show( i ) ) );
			}

			if ( box.hasAttribute( 'data-rfb-counter' ) ) {
				slots.forEach( ( slot, i ) => {
					const head = slot.querySelector( '.rfb-step-head' );
					const count = mark( document.createElement( 'p' ) );

					count.className += ' rfb-step-count';
					count.textContent = sprintf( i18n.stepShort || 'Step %1$d/%2$d', i + 1, slots.length );

					if ( head ) {
						head.prepend( count );
					}
				} );
			}

			const side = 'sidebar' === layout ? buildSidebar( box, slots, titles, i18n, show ) : null;

			if ( side ) {
				mark( box.querySelector( ':scope > .rfb-steps-side' ) );
			}

			const accordion = 'accordion' === layout ? buildAccordion( slots, titles, i18n, show ) : null;

			if ( accordion ) {
				box.querySelectorAll( ':scope > .rfb-acc-step' ).forEach( mark );
			}

			const nav = mark( document.createElement( 'div' ) );
			const back = document.createElement( 'button' );
			const next = document.createElement( 'button' );
			// The Steps widget's own Submit (0.105.0), on the last step, unless the form has another submit button.
			const submit = box.hasAttribute( 'data-rfb-submit-show' ) && ! formHasSubmit() ? document.createElement( 'button' ) : null;

			nav.className += ' rfb-actions rfb-step-nav';
			back.type = next.type = 'button';
			back.className = 'rfb-btn rfb-btn-light rfb-back';
			next.className = 'rfb-btn rfb-btn-primary rfb-next';
			dressStepButton( back, box.dataset, 'rfbBack', documentSetting( 'rfb_back_text', 'Back' ) );
			dressStepButton( next, box.dataset, 'rfbNext', documentSetting( 'rfb_next_text', 'Next' ) );
			back.addEventListener( 'click', ( event ) => {
				event.stopPropagation();
				show( current - 1 );
			} );
			next.addEventListener( 'click', ( event ) => {
				event.stopPropagation();
				show( current + 1 );
			} );
			nav.append( back, next );

			if ( submit ) {
				submit.type = 'button';
				submit.className = 'rfb-btn rfb-btn-primary rfb-steps-submit';
				dressStepButton( submit, box.dataset, 'rfbSubmit', documentSetting( 'rfb_submit_text', 'Submit' ) );
				nav.append( submit );
			}

			show( current, false );
			box.rfbStep = ( by ) => show( current + by );
			box.classList.add( 'rfb-ed-ready' );
			observe();
		};

		// The editor moves the step boxes when it draws them, and adds or removes steps: draw again after each change.
		const observe = () => {
			if ( ! window.MutationObserver ) {
				return;
			}

			if ( ! observer ) {
				let timer = 0;

				observer = new MutationObserver( ( records ) => {
					if ( records.some( ( r ) => [ ...r.addedNodes, ...r.removedNodes ].some( ( n ) => n.classList && n.classList.contains( 'rfb-step-slot' ) ) ) ) {
						clearTimeout( timer );
						timer = setTimeout( build, 30 );
					}
				} );
			}

			observer.observe( box, { childList: true } );
		};

		box.rfbPreview = build;

		// Animated Buttons acting as Back / Next / Submit: shown on their steps, and Back / Next move the preview.
		// In Edit Mode the page is the form: the buttons aimed at this Steps widget, or at none when it is the first.
		box.rfbRoleButtons = () => stepRoleButtons( box.ownerDocument.body, [ widgetId( box ) ], box.ownerDocument.querySelector( '.rfb-steps-editor' ) === box );

		if ( ! box.rfbRoleEvents ) {
			box.rfbRoleEvents = true;
			box.ownerDocument.addEventListener( 'refraction:step-role', () => box.rfbRoles && box.rfbRoles() );
			box.ownerDocument.addEventListener( 'click', ( event ) => {
				const el = event.target.closest && event.target.closest( '[data-rf-step-role="back"], [data-rf-step-role="next"]' );

				if ( el && box.isConnected && box.rfbStep && box.rfbRoleButtons().includes( el ) ) {
					box.rfbStep( 'next' === el.dataset.rfStepRole ? 1 : -1 );
				}
			}, true ); // Captured, so nothing inside the widget can keep it from the preview.
		}

		build();
	}

	// ---------------------------------------------------------------- totals (0.90.0)

	/** The pick inputs of a set of choice cards that are checked (not the locked inputs inside the cards). */
	function pickedCards( wrapper ) {
		return Array.from( wrapper.querySelectorAll( '.rfb-cc-main > input, .rfb-cc-pick > input' ) ).filter( ( el ) => el.checked && ! el.disabled );
	}

	const numberOfEl = ( el ) => {
		const n = el && el.dataset ? el.dataset.rfbN : undefined;

		if ( undefined !== n && '' !== n ) {
			return Number( n ) || 0;
		}

		return el && '' !== String( el.value ).trim() && ! Number.isNaN( Number( el.value ) ) ? Number( el.value ) : 0;
	};

	/** The number a field adds to a Total (mirrors Schema::number_of). */
	/**
	 * The days of a booking calendar's answer, in "Y-m-d" and in order (0.96.0).
	 *
	 * @param {HTMLInputElement} input The date input with data-rfb-calendar.
	 * @return {string[]} The days.
	 */
	function bookedDays( input ) {
		const value = ( input.value || '' ).trim();

		if ( '' === value ) {
			return [];
		}

		const parts = 'multiple' === input.dataset.rfbCalendar ? value.split( /\s*,\s*/ ) : value.split( /\s+(?:to|-|–)\s+|\s*\.\.\s*/ );

		return parts.map( ( part ) => part.trim() ).filter( ( part ) => /^\d{4}-\d{2}-\d{2}$/.test( part ) ).sort();
	}

	function nightsBetween( from, to ) {
		return Math.round( ( Date.parse( to + 'T12:00:00Z' ) - Date.parse( from + 'T12:00:00Z' ) ) / 86400000 );
	}

	function numberOf( form, key ) {
		const wrapper = form.querySelector( `[data-rfb-key="${ CSS.escape( key ) }"]` );

		if ( ! wrapper || wrapper.closest( '[data-rfb-cond][hidden]' ) ) {
			return 0;
		}

		const type = wrapper.dataset.rfbType;

		if ( 'total' === type ) {
			const out = wrapper.querySelector( '[data-rfb-total]' );

			return out && 'number' === typeof out.rfbValue ? out.rfbValue : 0;
		}

		if ( 'choice_set' === type ) {
			return pickedCards( wrapper ).reduce( ( sum, el ) => sum + numberOfEl( el ), 0 );
		}

		// A booking calendar: a stay's nights, a return flight's days away, how many days (as the server counts them).
		const calendar = wrapper.querySelector( 'input[data-rfb-calendar]' );

		if ( calendar ) {
			const days = bookedDays( calendar );

			if ( 'multiple' === calendar.dataset.rfbCalendar ) {
				return days.length;
			}

			return 2 === days.length ? nightsBetween( days[ 0 ], days[ 1 ] ) : 0;
		}

		if ( 'select' === type ) {
			const select = wrapper.querySelector( 'select' );

			return select && select.value ? numberOfEl( select.options[ select.selectedIndex ] ) : 0;
		}

		if ( 'radio' === type || 'checkbox' === type ) {
			return Array.from( wrapper.querySelectorAll( 'input' ) ).filter( ( el ) => el.checked ).reduce( ( sum, el ) => sum + choiceAmount( el ), 0 );
		}

		const value = fieldValue( form, null, key );

		return 'toggle' === type ? ( '1' === value ? 1 : 0 ) : ( '' !== value && ! Number.isNaN( Number( value ) ) ? Number( value ) : 0 );
	}

	/**
	 * The Total formula (mirrors Classes\Formula): numbers, {keys}, + - * / ( ) and min, max, round, ceil, floor, abs.
	 *
	 * @param {string}   formula
	 * @param {Function} number  key => number
	 * @return {number|null} null when empty or malformed.
	 */
	function evaluate( formula, number ) {
		const text = String( formula || '' ).trim();
		const tokens = [];
		let i = 0;

		if ( ! text ) {
			return null;
		}

		while ( i < text.length ) {
			const rest = text.slice( i );
			let m;

			if ( /^\s/.test( rest ) ) {
				i++;
			} else if ( ( m = rest.match( /^(\d+(\.\d+)?|\.\d+)/ ) ) ) {
				tokens.push( [ 'num', m[ 0 ] ] );
				i += m[ 0 ].length;
			} else if ( ( m = rest.match( /^\{([a-z][a-z0-9_]*)\}/ ) ) ) {
				tokens.push( [ 'key', m[ 1 ] ] );
				i += m[ 0 ].length;
			} else if ( ( m = rest.match( /^(min|max|round|ceil|floor|abs)\b/ ) ) ) {
				tokens.push( [ 'fn', m[ 0 ] ] );
				i += m[ 0 ].length;
			} else if ( '+-*/(),'.includes( rest[ 0 ] ) ) {
				tokens.push( [ 'op', rest[ 0 ] ] );
				i++;
			} else {
				return null;
			}
		}

		let at = 0;
		const peek = ( op ) => tokens[ at ] && 'op' === tokens[ at ][ 0 ] && op === tokens[ at ][ 1 ];
		const expect = ( op ) => {
			if ( ! peek( op ) ) {
				throw new Error( op );
			}
			at++;
		};
		let sum;
		const atom = () => {
			const token = tokens[ at ];

			if ( ! token ) {
				throw new Error( 'end' );
			}

			if ( 'num' === token[ 0 ] ) {
				at++;
				return Number( token[ 1 ] );
			}

			if ( 'key' === token[ 0 ] ) {
				at++;
				return Number( number( token[ 1 ] ) ) || 0;
			}

			if ( 'fn' === token[ 0 ] ) {
				at++;
				expect( '(' );
				const args = [ sum() ];

				while ( peek( ',' ) ) {
					at++;
					args.push( sum() );
				}

				expect( ')' );

				if ( 'round' === token[ 1 ] ) {
					const f = Math.pow( 10, args[ 1 ] ? Math.trunc( args[ 1 ] ) : 0 );

					return Math.round( args[ 0 ] * f ) / f;
				}

				return 'min' === token[ 1 ] || 'max' === token[ 1 ] ? Math[ token[ 1 ] ]( ...args ) : Math[ token[ 1 ] ]( args[ 0 ] );
			}

			if ( peek( '(' ) ) {
				at++;
				const value = sum();
				expect( ')' );
				return value;
			}

			throw new Error( token[ 1 ] );
		};
		const unary = () => {
			if ( peek( '-' ) ) {
				at++;
				return -unary();
			}

			if ( peek( '+' ) ) {
				at++;
				return unary();
			}

			return atom();
		};
		const product = () => {
			let value = unary();

			while ( peek( '*' ) || peek( '/' ) ) {
				const times = peek( '*' );
				at++;
				const right = unary();

				if ( ! times && 0 === right ) {
					throw new Error( 'division by zero' );
				}

				value = times ? value * right : value / right;
			}

			return value;
		};
		sum = () => {
			let value = product();

			while ( peek( '+' ) || peek( '-' ) ) {
				const plus = peek( '+' );
				at++;
				value = plus ? value + product() : value - product();
			}

			return value;
		};

		try {
			const result = sum();

			return at === tokens.length && Number.isFinite( result ) ? result : null;
		} catch ( e ) {
			return null;
		}
	}

	function formatMoney( number, cfg, total ) {
		const fixed = Math.abs( number ).toFixed( cfg.n );
		const [ whole, part ] = fixed.split( '.' );
		const grouped = cfg.t ? whole.replace( /\B(?=(\d{3})+(?!\d))/g, cfg.t ) : whole;
		const text = ( number < 0 ? '-' : '' ) + grouped + ( part ? cfg.d + part : '' );
		const withSymbol = ! total.symbol ? text : ( total.after ? text + ' ' + total.symbol : total.symbol + text );

		return total.per ? withSymbol + ' ' + total.per : withSymbol;
	}

	/**
	 * What a Total that adds up prices comes to (mirrors Schema::sum_prices, 0.122.0): the picked choices of the listed
	 * fields, or of every field with prices; null while nothing is picked.
	 *
	 * @param {Element}  form The form (in the editor, the preview's page).
	 * @param {string[]} keys The field keys, or none for every priced field.
	 * @return {number|null} The sum.
	 */
	function sumPrices( form, keys ) {
		const wrappers = keys.length ? keys.map( ( key ) => form.querySelector( `[data-rfb-key="${ CSS.escape( key ) }"]` ) ).filter( Boolean ) : Array.from( form.querySelectorAll( '[data-rfb-priced]' ) );
		let sum = null;

		wrappers.forEach( ( wrapper ) => {
			// A picked choice or card, or an amount typed in (0.124.0).
			// A picked choice or card, an amount typed in (0.124.0), or a number with a price for each (0.154.0).
			const picked = Array.from( wrapper.querySelectorAll( 'input:checked, select, input[data-rfb-amount], input[data-rfb-price-each]' ) ).some( ( el ) => ( 'SELECT' !== el.tagName && ! el.hasAttribute( 'data-rfb-amount' ) && ! el.hasAttribute( 'data-rfb-price-each' ) ) || '' !== el.value.trim() );

			if ( picked && ! wrapper.closest( '[data-rfb-cond][hidden]' ) ) {
				sum = ( sum || 0 ) + priceOf( form, wrapper );
			}
		} );

		return sum;
	}

	/**
	 * What an answer costs in a Total that adds up prices: a Number with a price for each (0.154.0) is the number times
	 * that price; anything else its number.
	 *
	 * @param {Element} form    The form.
	 * @param {Element} wrapper The field.
	 * @return {number} The amount.
	 */
	function priceOf( form, wrapper ) {
		const each = wrapper.querySelector( 'input[data-rfb-price-each]' );
		const n = numberOf( form, wrapper.dataset.rfbKey );

		if ( each && each.dataset.rfbPriceTable ) {
			return tablePrice( each, n );
		}

		return each ? Math.round( n * ( Number( each.dataset.rfbPriceEach ) || 0 ) * 100 ) / 100 : n;
	}

	/**
	 * A price for each number (0.155.0, mirrors Schema::table_price): the row for the number or the row below it (0
	 * below the first row); past the last row the last step again for each one more, or the last price ('stay').
	 *
	 * @param {HTMLInputElement} input The number's box (data-rfb-price-table: { rows: [ [ n, price ] ], after }).
	 * @param {number}           n     The number.
	 * @return {number} The price.
	 */
	function tablePrice( input, n ) {
		return tableAmount( input.dataset.rfbPriceTable, n );
	}

	/**
	 * What a picked choice adds: its number once for each (its number field, 0.153.0), or with a price for each number
	 * of it (0.157.0, data-rfb-qty-prices) its price at that count. Mirrors Schema::number_of().
	 *
	 * @param {HTMLInputElement} el The choice's input.
	 * @return {number} The amount.
	 */
	function choiceAmount( el ) {
		return el.dataset.rfbQtyPrices ? tableAmount( el.dataset.rfbQtyPrices, qtyOf( el ) ) : numberOfEl( el ) * qtyOf( el );
	}

	/**
	 * A price table's price for a number (mirrors Schema::table_price).
	 *
	 * @param {string} json { rows: [ [ n, price ] ], after }.
	 * @param {number} n    The number.
	 * @return {number} The price.
	 */
	function tableAmount( json, n ) {
		let table;

		try {
			table = JSON.parse( json );
		} catch ( e ) {
			return 0;
		}

		const rows = Array.isArray( table.rows ) ? table.rows : [];
		const below = rows.reduce( ( found, row, i ) => ( row[ 0 ] <= n ? i : found ), -1 );

		if ( below < 0 ) {
			return 0;
		}

		const last = rows.length - 1;
		let price = rows[ below ][ 1 ];

		if ( below === last && last > 0 && 'stay' !== table.after && n > rows[ last ][ 0 ] ) {
			price += ( ( rows[ last ][ 1 ] - rows[ last - 1 ][ 1 ] ) / ( rows[ last ][ 0 ] - rows[ last - 1 ][ 0 ] ) ) * ( n - rows[ last ][ 0 ] );
		}

		return Math.round( Math.max( 0, price ) * 100 ) / 100;
	}

	/**
	 * The price beside a Number field's label when it has a price for each number (0.155.0): the price of the number in
	 * the box now. The editor writes it again in the currency set there (refreshEditor) from data-rfb-price.
	 *
	 * @param {Element} root The form, or the editor's page.
	 */
	function applyUnitPrices( root ) {
		root.querySelectorAll( '.rfb-unit-price.is-table .rfb-opt-price[data-rfb-price-live]' ).forEach( ( out ) => {
			const wrapper = out.closest( '.rfb-field' );
			const input = wrapper ? wrapper.querySelector( 'input[data-rfb-price-table]' ) : null;

			if ( ! input ) {
				return;
			}

			let live = {};

			try {
				live = JSON.parse( out.dataset.rfbPriceLive );
			} catch ( e ) {}

			const value = parseFloat( input.value );
			const price = tablePrice( input, Number.isFinite( value ) ? value : 0 );

			out.dataset.rfbPrice = String( price );
			out.textContent = formatMoney( price, Object.assign( { t: ',', d: '.', n: 2 }, live.money || {} ), { symbol: live.symbol || '', after: !! live.after } );
		} );
	}

	/**
	 * A choice's words in the Summary: its name, and its price when Place the parts yourself (0.154.0) moved the price
	 * out of the name.
	 *
	 * @param {HTMLInputElement} el The choice's input.
	 * @return {string} The words.
	 */
	function choiceText( el ) {
		const label = el.closest( '.rfb-check' );
		const name = label && label.querySelector( '.rfb-opt-label' );

		if ( ! name ) {
			return el.value;
		}

		const price = label.querySelector( '.rfb-opt-price' );

		return name.textContent.trim() + ( price && ! name.contains( price ) && ! price.closest( '[hidden]' ) ? ' ' + price.textContent.trim() : '' );
	}

	// ---------------------------------------------------------------- promo codes (0.159.0)

	/**
	 * The applied code of a Promo code field, or null: applied, still the code typed, and not inside a hidden part.
	 *
	 * @param {Element} box The field's box.
	 * @return {Object|null} The code, its kind, value and lowest total.
	 */
	function promoState( box ) {
		const input = box.querySelector( '.rfb-promo-input' );
		const state = box.rfbPromo;

		if ( ! state || ! input || promoCode( input.value ) !== state.code || box.closest( '[data-rfb-cond][hidden]' ) ) {
			return null;
		}

		return state;
	}

	/**
	 * A code as it is matched: capitals, letters, digits, - and _ (as Schema::promo_code).
	 *
	 * @param {string} text What was typed.
	 * @return {string} The code.
	 */
	function promoCode( text ) {
		return String( text || '' ).trim().toUpperCase().replace( /[^A-Z0-9_-]/g, '' ).slice( 0, 40 );
	}

	/**
	 * What a code takes off an amount (as Schema::promo_discount): null below its lowest total.
	 *
	 * @param {Object} state The applied code.
	 * @param {number} base  The amount.
	 * @return {number|null} The discount.
	 */
	function promoOff( state, base ) {
		if ( null !== state.min && undefined !== state.min && base < Number( state.min ) ) {
			return null;
		}

		if ( base <= 0 ) {
			return 0;
		}

		const off = 'percent' === state.kind ? base * Number( state.value ) / 100 : Number( state.value );

		return Math.round( Math.min( base, Math.max( 0, off ) ) * 100 ) / 100;
	}

	/**
	 * Takes each applied promo code off an amount, in page order, and tells each Promo code field what it took off
	 * (its message shows that).
	 *
	 * @param {Element} form  The form.
	 * @param {number}  value The amount.
	 * @return {number} What is left.
	 */
	function applyPromos( form, value ) {
		form.querySelectorAll( '[data-rfb-promo]' ).forEach( ( box ) => {
			const state = promoState( box );

			box.rfbBase = value;

			if ( ! state ) {
				return;
			}

			const off = promoOff( state, value );

			box.rfbOff = off;
			showPromo( box );
			value -= off || 0;
		} );

		return value;
	}

	/**
	 * The field's message and buttons as its state stands.
	 *
	 * @param {Element} box The field's box.
	 */
	function showPromo( box ) {
		const cfg = promoCfg( box );
		const msg = box.querySelector( '.rfb-promo-msg' );
		const remove = box.querySelector( '.rfb-promo-remove' );
		const apply = box.querySelector( '.rfb-promo-apply' );
		const state = promoState( box );
		const money = ( n ) => formatMoney( Number( n ) || 0, Object.assign( { t: ',', d: '.', n: 2 }, cfg.money || {} ), { symbol: cfg.symbol || '', after: !! cfg.after } );

		box.classList.toggle( 'is-applied', !! state );
		box.classList.remove( 'is-bad' );

		if ( remove ) {
			remove.hidden = ! state;
		}

		if ( apply ) {
			apply.hidden = !! state;
		}

		if ( ! msg ) {
			return;
		}

		if ( ! state ) {
			if ( box.rfbBad ) {
				box.classList.add( 'is-bad' );
				msg.textContent = box.rfbBad;
			} else {
				msg.textContent = '';
			}

			return;
		}

		if ( null === box.rfbOff && null !== state.min && undefined !== state.min ) {
			box.classList.add( 'is-bad' );
			msg.textContent = String( cfg.need || '' ).replace( /\{min\}/g, money( state.min ) );
			return;
		}

		const discount = 'percent' === state.kind ? ( Number( state.value ) + '%' ) : money( state.value );

		msg.textContent = String( cfg.ok || '' ).replace( /\{code\}/g, state.code ).replace( /\{discount\}/g, discount );
	}

	function promoCfg( box ) {
		try {
			return JSON.parse( box.dataset.rfbPromo || '{}' );
		} catch ( e ) {
			return {};
		}
	}

	/**
	 * A Promo code field: Apply asks the site whether the code is good (the codes are never sent to the browser; in the
	 * editor's preview they are, to editors only), Remove takes it off; typing again takes it off too.
	 *
	 * @param {Element} box The field's box.
	 */
	function initPromo( box ) {
		const input = box.querySelector( '.rfb-promo-input' );
		const apply = box.querySelector( '.rfb-promo-apply' );

		if ( ! input || ! apply ) {
			return;
		}

		const remove = box.querySelector( '.rfb-promo-remove' );
		const form = box.closest( 'form' ) || box.closest( '[data-rfb-form]' ) || box.ownerDocument;

		const refresh = () => {
			if ( form && 'function' === typeof form.rfbUpdate ) {
				form.rfbUpdate();
			} else {
				input.dispatchEvent( new Event( 'change', { bubbles: true } ) );
			}

			showPromo( box );
		};
		const settle = ( answer, code ) => {
			box.classList.remove( 'is-busy' );
			apply.disabled = false;

			if ( answer && answer.ok ) {
				box.rfbPromo = { code: answer.code || code, kind: answer.kind, value: answer.value, min: answer.min };
				box.rfbBad = '';
				box.rfbOff = undefined;
				input.value = box.rfbPromo.code;
			} else {
				box.rfbPromo = null;
				box.rfbBad = ( answer && answer.message ) || promoCfg( box ).bad || '';
			}

			refresh();
		};
		const check = () => {
			const code = promoCode( input.value );

			if ( ! code ) {
				box.rfbPromo = null;
				box.rfbBad = '';
				refresh();
				return;
			}

			const cfg = promoCfg( box );

			// The editor's preview: the codes as set in the panel.
			if ( Array.isArray( cfg.codes ) ) {
				const row = cfg.codes.find( ( c ) => c.code === code );

				settle( row ? Object.assign( { ok: true }, row ) : { ok: false }, code );
				return;
			}

			if ( ! cfg.url ) {
				settle( { ok: false }, code );
				return;
			}

			const base = 'number' === typeof box.rfbBase ? box.rfbBase : '';

			box.classList.add( 'is-busy' );
			apply.disabled = true;
			fetch( cfg.url + '&code=' + encodeURIComponent( code ) + '&base=' + encodeURIComponent( base ), { credentials: 'same-origin' } )
				.then( ( r ) => r.json() )
				.then( ( json ) => settle( json && json.success ? json.data : { ok: false, message: json && json.data && json.data.message }, code ) )
				.catch( () => settle( { ok: false }, code ) );
		};

		apply.addEventListener( 'click', check );
		input.addEventListener( 'keydown', ( event ) => {
			if ( 'Enter' === event.key ) {
				event.preventDefault();
				check();
			}
		} );
		input.addEventListener( 'input', () => {
			// Typing takes an applied code off (and an old message away).
			if ( box.rfbPromo || box.rfbBad ) {
				box.rfbPromo = null;
				box.rfbBad = '';
				showPromo( box );
			}
		} );

		if ( remove ) {
			remove.addEventListener( 'click', () => {
				box.rfbPromo = null;
				box.rfbBad = '';
				input.value = '';
				refresh();
				input.focus();
			} );
		}

		// Edit Mode: "Show in the editor" (the first code applied, or a code that is not valid), so the message can be styled.
		const preview = box.closest( '[data-rfb-promo-preview]' );
		const first = Array.isArray( promoCfg( box ).codes ) ? promoCfg( box ).codes[ 0 ] : null;

		if ( preview && 'ok' === preview.dataset.rfbPromoPreview && first ) {
			input.value = first.code;
			check();
			return;
		}

		if ( preview && 'bad' === preview.dataset.rfbPromoPreview ) {
			input.value = 'NOTACODE';
			check();
			return;
		}

		// A code already in the field (sent back after an error, or set by a link): checked at once.
		if ( '' !== input.value.trim() ) {
			check();
		}
	}

	function applyTotals( form ) {
		const formCfg = moneyOf( form );

		// In page order, so a total can count an earlier total.
		form.querySelectorAll( '[data-rfb-total]' ).forEach( ( out ) => {
			let total;

			try {
				total = JSON.parse( out.dataset.rfbTotal );
			} catch ( e ) {
				return;
			}

			let formula = total.formula;
			const rule = ( total.rules || [] ).find( ( r ) => {
				const cond = r.conditions || {};
				const results = ( cond.rules || [] ).map( ( c ) => matches( c, fieldValue( form, null, c.field ) ) );

				return 'any' === cond.match ? results.includes( true ) : ! results.includes( false );
			} );

			if ( rule ) {
				formula = rule.formula;
			}

			const cfg = total.money ? Object.assign( {}, formCfg, total.money ) : formCfg;
			const addsUp = Array.isArray( total.prices ) && ! rule && '' === String( formula || '' ).trim();
			let value = addsUp ? sumPrices( form, total.prices ) : evaluate( formula, ( key ) => numberOf( form, key ) );
			const amount = out.querySelector( '.rfb-total-amount' );

			// Promo codes (0.159.0) lower a Total that adds up prices, one after another (as Schema::totals does).
			if ( addsUp && null !== value ) {
				value = applyPromos( form, value );
			}

			out.rfbValue = value;
			out.classList.toggle( 'is-empty', null === value );

			if ( amount ) {
				amount.textContent = null === value ? ( total.none || '' ) : formatMoney( value, cfg, total );
			}
		} );
	}

	// ---------------------------------------------------------------- summary, stepper, booking hours (0.90.0)

	const NOT_ANSWERS = [ 'heading', 'paragraph', 'html', 'divider', 'image', 'icon_list', 'badge', 'price', 'summary', 'group', 'repeater', 'columns', 'tabs', 'accordion', 'panel', 'card', 'signature', 'file' ];

	/** The answer of a field as the visitor would read it. */
	function answerText( wrapper, i18n ) {
		const type = wrapper.dataset.rfbType;

		if ( 'total' === type ) {
			const out = wrapper.querySelector( '.rfb-total-amount' );

			return out ? out.textContent.trim() : '';
		}

		if ( 'choice_set' === type ) {
			return pickedCards( wrapper ).map( ( el ) => el.dataset.rfbTitle || el.value ).join( ', ' );
		}

		// A date from a row of days or three lists: the words its script wrote (0.201.0).
		const worded = wrapper.querySelector( 'input[data-rfb-shown]' );

		if ( worded ) {
			return worded.dataset.rfbShown;
		}

		if ( 'select' === type || 'country' === type || ( 'time' === type && wrapper.querySelector( 'select' ) ) ) {
			const select = wrapper.querySelector( 'select' );

			return select && select.value ? select.options[ select.selectedIndex ].text.trim() : '';
		}

		if ( 'radio' === type || 'checkbox' === type ) {
			return Array.from( wrapper.querySelectorAll( 'input' ) ).filter( ( el ) => el.checked ).map( ( el ) => choiceText( el ) + ( qtyOf( el ) > 1 ? ' × ' + qtyOf( el ) : '' ) ).join( ', ' );
		}

		if ( 'toggle' === type ) {
			const box = wrapper.querySelector( 'input[type=checkbox]' );

			return box && box.checked ? ( i18n.yes || 'Yes' ) : '';
		}

		if ( 'name' === type ) {
			return Array.from( wrapper.querySelectorAll( 'input' ) ).map( ( el ) => el.value.trim() ).filter( Boolean ).join( ' ' );
		}

		const input = wrapper.querySelector( 'input:not([type=hidden]), textarea' );

		if ( ! input ) {
			return '';
		}

		if ( 'datetime' === type ) {
			return input.value.replace( 'T', ' ' );
		}

		return input.value.trim();
	}

	function applySummary( form ) {
		const boxes = form.querySelectorAll( '[data-rfb-summary]' );

		if ( ! boxes.length ) {
			return;
		}

		const i18n = form.dataset.rfbI18n ? JSON.parse( form.dataset.rfbI18n ) : {};
		const rows = [];

		form.querySelectorAll( '.rfb-field[data-rfb-key][data-rfb-type]' ).forEach( ( wrapper ) => {
			if ( NOT_ANSWERS.includes( wrapper.dataset.rfbType ) || wrapper.closest( '[data-rfb-cond][hidden], template, .rfb-choice-card, .rfb-hp' ) ) {
				return;
			}

			const value = answerText( wrapper, i18n );
			const label = wrapper.querySelector( '.rfb-label, .rfb-switch-text' );

			// A field whose label the owner hid (a terms box) is not repeated in the summary.
			if ( value && label && ! label.classList.contains( 'screen-reader-text' ) ) {
				rows.push( [ labelText( label ), value ] );
			}
		} );

		boxes.forEach( ( box ) => {
			const list = box.querySelector( '.rfb-summary-list' );

			list.textContent = '';
			emptyList( list, ! rows.length );

			if ( ! rows.length ) {
				const empty = document.createElement( 'div' );
				empty.className = 'rfb-summary-empty';
				empty.textContent = box.dataset.rfbEmpty || '';
				list.appendChild( empty );
				return;
			}

			rows.forEach( ( [ label, value ] ) => {
				const row = document.createElement( 'div' );
				const dt = document.createElement( 'dt' );
				const dd = document.createElement( 'dd' );

				row.className = 'rfb-summary-row';
				dt.textContent = label;
				dd.textContent = value;
				row.append( dt, dd );
				list.appendChild( row );
			} );
		} );
	}

	// ---------------------------------------------------------------- number field on a choice, itemization (0.153.0)

	/**
	 * A list of terms with only its "nothing yet" line in it is not a list for a screen reader.
	 *
	 * @param {Element} list  The dl.
	 * @param {boolean} empty Whether it holds no rows.
	 */
	const emptyList = ( list, empty ) => empty ? list.setAttribute( 'role', 'group' ) : list.removeAttribute( 'role' );

	/**
	 * A label's words without its tooltip.
	 *
	 * @param {Element} label The label (or legend).
	 * @return {string} Its words.
	 */
	function labelText( label ) {
		const copy = label.cloneNode( true );

		copy.querySelectorAll( '.rfb-tip, .screen-reader-text' ).forEach( ( el ) => el.remove() );

		return copy.textContent.replace( /\s+/g, ' ' ).trim();
	}

	/**
	 * How many of a picked choice: its number field, or 1.
	 *
	 * @param {Element} input The choice's input.
	 * @return {number} How many.
	 */
	function qtyOf( input ) {
		const box = input && input.closest ? input.closest( '.rfb-check' ) : null;
		const qty = box ? box.querySelector( '.rfb-qty-input' ) : null;

		if ( ! qty ) {
			return 1;
		}

		const n = Math.floor( Number( qty.value ) );

		return Number.isFinite( n ) && n > 0 ? n : 1;
	}

	// The number field and the tick agree: more than 0 picks the choice, 0 unpicks it, and picking it makes it 1.
	document.addEventListener( 'input', ( event ) => syncQty( event.target ), true );
	document.addEventListener( 'change', ( event ) => syncQty( event.target ), true );

	// A number with words beside it (0.154.0): the number is as wide as its digits, and a tap on the words types in it.
	document.addEventListener( 'input', ( event ) => {
		if ( event.target.classList && event.target.classList.contains( 'rfb-num-input' ) ) {
			event.target.style.setProperty( '--rfb-num-ch', String( Math.max( 1, Math.min( 12, ( event.target.value || event.target.placeholder ).length ) ) ) );
		}
	}, true );
	document.addEventListener( 'click', ( event ) => {
		const box = event.target.closest && event.target.closest( '[data-rfb-affix]' );

		if ( box && event.target.tagName !== 'INPUT' ) {
			box.querySelector( 'input' ).focus();
		}
	} );

	function syncQty( el ) {
		if ( ! el || ! el.closest ) {
			return;
		}

		const label = el.closest( '.rfb-check.has-qty' );

		if ( ! label ) {
			return;
		}

		const box = label.querySelector( 'input[type=checkbox]' );
		const qty = label.querySelector( '.rfb-qty-input' );

		if ( ! box || ! qty ) {
			return;
		}

		if ( el === qty ) {
			const max = Number( qty.max ) || Infinity;
			let n = Math.floor( Number( qty.value ) );

			n = Number.isFinite( n ) ? Math.min( max, Math.max( 0, n ) ) : 0;

			if ( String( n ) !== qty.value && '' !== qty.value ) {
				qty.value = String( n );
			}

			if ( box.checked !== ( n > 0 ) && ! box.disabled ) {
				box.checked = n > 0;
				box.dispatchEvent( new Event( 'change', { bubbles: true } ) );
			}
		} else if ( el === box ) {
			const n = Math.floor( Number( qty.value ) ) || 0;

			if ( box.checked && n < 1 ) {
				qty.value = '1';
			} else if ( ! box.checked && n > 0 ) {
				qty.value = '0';
			}
		}
	}

	/**
	 * Every line of an Itemization (mirrors what the totals count).
	 *
	 * @param {Element} form    The form (in the editor, the preview's page).
	 * @param {Object}  conf    The widget's lines, money format and currency.
	 * @param {boolean} editing The editor's preview: lines with nothing picked show.
	 * @return {{lines: Object[], picked: boolean}} [ { label, note, amount, bold, discount, none } ] and whether anything is picked.
	 */
	function itemizationLines( form, conf, editing ) {
		const shown = ( wrapper ) => wrapper && ! wrapper.closest( '[data-rfb-cond][hidden], template' );
		const fieldName = ( wrapper ) => {
			const label = wrapper.querySelector( '.rfb-label, .rfb-switch-text' );

			return label ? labelText( label ) : wrapper.dataset.rfbKey;
		};
		const picksOf = ( wrapper ) => {
			const type = wrapper.dataset.rfbType;

			if ( 'select' === type ) {
				const select = wrapper.querySelector( 'select' );
				const option = select && select.value ? select.options[ select.selectedIndex ] : null;

				return option ? [ { label: option.dataset.rfbLabel || option.text.trim(), amount: numberOfEl( option ) } ] : [];
			}

			if ( 'radio' === type || 'checkbox' === type ) {
				return Array.from( wrapper.querySelectorAll( 'input[type=radio], input[type=checkbox]' ) ).filter( ( el ) => el.checked ).map( ( el ) => {
					const n = qtyOf( el );

					return { label: ( el.dataset.rfbLabel || el.value ) + ( n > 1 ? ' × ' + n : '' ), amount: choiceAmount( el ) };
				} );
			}

			if ( 'choice_set' === type ) {
				return pickedCards( wrapper ).map( ( el ) => ( { label: el.dataset.rfbTitle || el.value, amount: numberOfEl( el ) } ) );
			}

			const value = fieldValue( form, null, wrapper.dataset.rfbKey );

			if ( '' === value || ( Array.isArray( value ) && ! value.length ) ) {
				return [];
			}

			// A number with a price for each (0.154.0): "2 Full Bath", or "Bathrooms × 2"; none while it is 0.
			const each = wrapper.querySelector( 'input[data-rfb-price-each]' );

			if ( each ) {
				const n = numberOf( form, wrapper.dataset.rfbKey );
				const unit = wrapper.querySelector( '.rfb-num-text' );
				let words = fieldName( wrapper ) + ' × ' + n;

				if ( unit ) {
					words = wrapper.querySelector( '.is-left .rfb-num-text' ) ? unit.textContent + ' ' + n : n + ' ' + unit.textContent;
				}

				return n ? [ { label: words, amount: priceOf( form, wrapper ) } ] : [];
			}

			return [ { label: fieldName( wrapper ), amount: numberOf( form, wrapper.dataset.rfbKey ) } ];
		};
		const find = ( key ) => form.querySelector( `.rfb-field[data-rfb-key="${ CSS.escape( key ) }"], [data-rfb-key="${ CSS.escape( key ) }"]` );
		const i18n = ( () => {
			try {
				return JSON.parse( ( form.closest && form.closest( '[data-rfb-i18n]' ) ? form.closest( '[data-rfb-i18n]' ) : form ).dataset.rfbI18n || '{}' );
			} catch ( e ) {
				return {};
			}
		} )();
		const lines = [];
		let picked = false;

		// One line of the list: its rows (0.157.0: a heading, a rule, its text hidden).
		const addLine = ( line ) => {
			// The id: the line's own style (Style per line, {{CURRENT_ITEM}}); notext: its Text hidden (0.157.0).
			const base = { id: line.id || '', notext: !! line.hide_text, note: line.note || '', bold: !! line.bold, discount: 'discount' === line.source };
			// The line's text, else the field's name; nothing while the Text is hidden.
			const textOf = ( fallback ) => ( line.hide_text ? '' : line.label || fallback || '' );
			// The answer beside the text (0.161.0): "Sq ft (3000 - 3499 sq ft)", "Duration (3 hours)", "Duration (25/hour) × 3";
			// with the text hidden, the answer alone. In the editor's preview a line with no answer yet shows where it goes.
			const answerOf = ( label, wrapper, picks, n ) => {
				if ( ! line.answer || ! wrapper ) {
					return '';
				}

				const type = wrapper.dataset.rfbType;
				let words = '';

				if ( 'number' === type ) {
					const unit = wrapper.querySelector( '.rfb-num-text' );
					const own = line.answer_words || ( unit ? unit.textContent.trim() : '' );

					if ( n ) {
						words = ! line.answer_words && wrapper.querySelector( '.rfb-num-affix.is-left' ) ? own + ' ' + n : n + ( own ? ' ' + own : '' );
					}
				} else if ( [ 'select', 'radio', 'checkbox', 'choice_set' ].includes( type ) ) {
					words = ( picks || ( shown( wrapper ) ? picksOf( wrapper ) : [] ) ).map( ( p ) => p.label ).join( ', ' );
				} else if ( shown( wrapper ) ) {
					words = answerText( wrapper, i18n );
				}

				if ( ! words && ! editing ) {
					return '';
				}

				words = words || '…';

				if ( ! label ) {
					return words;
				}

				return 'times' === line.answer && n && ( 'number' === type || 'number' === line.source ) ? '× ' + n : '(' + words + ')';
			};

			// Words alone, or a field's answer with no price (0.155.0): "Email  ann@example.com". Never counted.
			if ( 'info' === line.source ) {
				if ( ! line.field ) {
					lines.push( Object.assign( base, { label: line.label, value: '', info: true, amount: 0 } ) );
					return;
				}

				const wrapper = find( line.field );
				const text = shown( wrapper ) ? answerText( wrapper, i18n ) : '';

				picked = picked || '' !== text;

				if ( '' !== text || line.show_empty || editing ) {
					lines.push( Object.assign( base, { label: textOf( wrapper ? fieldName( wrapper ) : line.field ), value: '' !== text ? text : '—', info: true, amount: 0 } ) );
				}

				return;
			}

			if ( 'fee' === line.source ) {
				lines.push( Object.assign( base, { label: line.label, amount: Number( line.amount ) || 0 } ) );
				return;
			}

			if ( 'discount' === line.source ) {
				const wrapper = line.field ? find( line.field ) : null;
				const promo = wrapper && 'promo' === wrapper.dataset.rfbType ? wrapper.querySelector( '[data-rfb-promo]' ) : null;

				// A Promo code field (0.159.0): what its code takes off the subtotal, worked out with the subtotal.
				if ( promo ) {
					const state = shown( wrapper ) ? promoState( promo ) : null;

					if ( state || editing ) {
						lines.push( Object.assign( base, { label: textOf( fieldName( wrapper ) ) + ( state ? ' (' + state.code + ')' : '' ), promo: state, amount: 0, none: ! state } ) );
					}

					return;
				}

				let amount = Number( line.amount ) || 0;

				if ( line.field ) {
					amount = shown( wrapper ) ? numberOf( form, line.field ) : 0;
				}

				lines.push( Object.assign( base, { label: textOf( wrapper ? fieldName( wrapper ) : '' ), amount: Math.abs( amount ) } ) );
				return;
			}

			if ( 'number' === line.source ) {
				const wrapper = line.field ? find( line.field ) : null;
				const n = shown( wrapper ) ? numberOf( form, line.field ) : 0;
				const rate = formatMoney( Number( line.rate ) || 0, conf.cfg, conf.cur );
				const label = textOf( '{n} × {rate}' ).replace( /\{n\}/g, String( n ) ).replace( /\{rate\}/g, rate );

				if ( n || line.always || editing ) {
					picked = picked || !! n;
					lines.push( Object.assign( base, { label, answer: answerOf( label, wrapper, null, n ), amount: n * ( Number( line.rate ) || 0 ), none: ! n && editing } ) );
				}

				return;
			}

			// A field's answer: the one named, or every field with prices in page order.
			const wrappers = line.field ? [ find( line.field ) ] : Array.from( form.querySelectorAll( '[data-rfb-priced]' ) );
			// A line for each picked choice with a Text (0.157.0): the Text is a heading, the picks are set in under it.
			const heading = 'one' !== line.split && ! line.hide_text && line.label;
			const rows = [];

			wrappers.filter( shown ).forEach( ( wrapper ) => {
				const picks = picksOf( wrapper );

				picked = picked || picks.length > 0;

				if ( 'one' === line.split ) {
					if ( picks.length || line.always || editing ) {
						const label = textOf( fieldName( wrapper ) );

						rows.push( Object.assign( {}, base, { label, answer: answerOf( label, wrapper, picks, 'number' === wrapper.dataset.rfbType ? numberOf( form, wrapper.dataset.rfbKey ) : 0 ), amount: picks.reduce( ( sum, p ) => sum + p.amount, 0 ), none: ! picks.length } ) );
					}

					return;
				}

				picks.forEach( ( p ) => rows.push( Object.assign( {}, base, p, { pick: true, notext: false } ) ) );

				if ( ! picks.length && ( line.always || editing ) ) {
					rows.push( Object.assign( {}, base, { label: heading ? fieldName( wrapper ) : textOf( fieldName( wrapper ) ), amount: 0, none: true, pick: true } ) );
				}
			} );

			if ( heading && rows.length ) {
				rows.unshift( Object.assign( {}, base, { label: line.label, head: true, amount: 0 } ) );
			}

			lines.push( ...rows );
		};

		( conf.lines || [] ).forEach( ( line ) => {
			const start = lines.length;

			addLine( line );

			// A rule on top of the line's first row (0.157.0).
			if ( line.rule && lines.length > start ) {
				lines[ start ].rule = true;
			}
		} );

		// An applied promo code that no line names (0.159.0): a discount line of its own.
		const named = ( conf.lines || [] ).filter( ( l ) => 'discount' === l.source && l.field ).map( ( l ) => l.field );

		form.querySelectorAll( '[data-rfb-type="promo"]' ).forEach( ( wrapper ) => {
			const promo = wrapper.querySelector( '[data-rfb-promo]' );
			const state = promo && shown( wrapper ) && ! named.includes( wrapper.dataset.rfbKey ) ? promoState( promo ) : null;

			if ( state ) {
				lines.push( { id: '', label: fieldName( wrapper ) + ' (' + state.code + ')', discount: true, promo: state, amount: 0 } );
			}
		} );

		return { lines, picked };
	}

	/**
	 * Itemization (0.153.0): the picked choices and their prices, the fees, a subtotal, the discounts and the total, drawn
	 * again on every answer. In the editor's preview (editing) a line with nothing picked shows a dash, so its look shows.
	 *
	 * @param {Element} form    The form (in the editor, the preview's page).
	 * @param {boolean} editing The editor's preview.
	 */
	function applyItemization( form, editing ) {
		form.querySelectorAll( '[data-rfb-itemization]' ).forEach( ( box ) => {
			let conf;

			try {
				conf = JSON.parse( box.dataset.rfbItemization );
			} catch ( e ) {
				return;
			}

			const scope = editing ? form : box.closest( '[data-rfb-form]' ) || form;
			const cfg = Object.assign( {}, moneyOf( scope ), conf.money || {} );
			const cur = { symbol: conf.symbol || '', after: !! conf.after };
			const money = ( n ) => formatMoney( n, cfg, cur );
			const { lines, picked } = itemizationLines( scope, Object.assign( {}, conf, { cfg, cur } ), !! editing );
			const list = box.querySelector( '.rfb-it-list' );
			// A line's classes: its own style (repeater item), a rule on top, a heading or a pick, its text hidden (0.157.0).
			const own = ( l ) => [ l.id ? 'refraction-repeater-item-' + l.id : '', l.rule ? 'has-rule' : '', l.head ? 'is-head' : '', l.pick ? 'is-pick' : '', l.notext ? 'is-notext' : '' ].filter( Boolean ).join( ' ' );
			const row = ( cls, label, amount, note, answer ) => {
				const div = document.createElement( 'div' );
				const dt = document.createElement( 'dt' );
				const dd = document.createElement( 'dd' );

				div.className = 'rfb-it-row' + ( cls ? ' ' + cls : '' );
				dt.textContent = label;

				// The field's answer beside the text (0.161.0).
				if ( answer ) {
					const span = document.createElement( 'span' );

					span.className = 'rfb-it-answer';
					span.textContent = answer;
					dt.append( label ? ' ' : '', span );
				}

				if ( note ) {
					const span = document.createElement( 'span' );

					span.className = 'rfb-it-note';
					span.textContent = note;
					dt.append( ' ', span );
				}

				dd.textContent = amount;
				div.append( dt, dd );
				list.appendChild( div );
			};

			list.textContent = '';
			emptyList( list, ! picked && ! editing );

			if ( ! picked && ! editing ) {
				const empty = document.createElement( 'div' );

				empty.className = 'rfb-it-empty';
				empty.textContent = box.dataset.rfbEmpty || '';
				list.appendChild( empty );
				box.classList.add( 'is-empty' );
				return;
			}

			box.classList.remove( 'is-empty' );

			const items = lines.filter( ( l ) => ! l.discount );
			const discounts = lines.filter( ( l ) => l.discount );
			const subtotal = items.reduce( ( sum, l ) => sum + ( l.info || l.head ? 0 : l.amount ), 0 );
			// Promo codes come off what is left at their turn (a percentage of the subtotal after the discounts above).
			let left = subtotal;

			discounts.forEach( ( l ) => {
				if ( l.promo ) {
					const cut = promoOff( l.promo, left );

					l.amount = cut || 0;
					l.none = null === cut;
				}

				left -= l.amount;
			} );

			const off = discounts.reduce( ( sum, l ) => sum + l.amount, 0 );

			items.forEach( ( l ) => {
				if ( l.info ) {
					row( own( l ) + ' is-info' + ( l.bold ? ' is-bold' : '' ) + ( l.value ? '' : ' is-text' ), l.label, l.value, l.note );
					return;
				}

				if ( l.head ) {
					row( own( l ) + ' is-text' + ( l.bold ? ' is-bold' : '' ), l.label, '', l.note );
					return;
				}

				row( own( l ) + ( l.bold ? ' is-bold' : '' ), l.label, l.none ? '—' : money( l.amount ), l.note, l.answer );
			} );

			if ( null !== conf.subtotal && undefined !== conf.subtotal ) {
				row( 'rfb-it-sub', conf.subtotal, money( subtotal ) );
			}

			discounts.forEach( ( l ) => row( own( l ) + ' is-discount' + ( l.bold ? ' is-bold' : '' ), l.label, l.none ? '—' : '-' + money( l.amount ), l.note ) );

			// Total line: hidden when switched off (0.155.0).
			if ( null !== conf.total && undefined !== conf.total ) {
				row( 'rfb-it-total', conf.total, money( Math.max( 0, subtotal - off ) ) );
			}
		} );
	}

	// ---------------------------------------------------------------- tooltips (0.153.0)

	/**
	 * Places a bubble where it fits: the chosen side (Auto: above, else below), kept inside the screen.
	 *
	 * @param {Element} tip The tooltip.
	 */
	function placeTip( tip ) {
		const bubble = tip.querySelector( '.rfb-tip-bubble' );
		const trigger = tip.querySelector( '.rfb-tip-trigger' );

		if ( ! bubble || ! trigger ) {
			return;
		}

		const view = tip.ownerDocument.documentElement;
		const vw = view.clientWidth;
		const vh = window.innerHeight;
		const narrow = vw < 600;
		let side = tip.dataset.rfbTipPos || 'auto';

		tip.style.removeProperty( '--rfb-tip-shift' );
		tip.dataset.rfbTipSide = 'top';

		const t = trigger.getBoundingClientRect();
		const b = bubble.getBoundingClientRect();

		// Left and right do not fit beside a phone's narrow screen: above or below there.
		if ( narrow && ( 'left' === side || 'right' === side ) ) {
			side = 'auto';
		}

		if ( 'left' === side && t.left - b.width - 10 < 0 ) {
			side = 'right';
		} else if ( 'right' === side && t.right + b.width + 10 > vw ) {
			side = 'left' === tip.dataset.rfbTipPos ? 'auto' : 'left';
		}

		if ( 'auto' === side || 'top' === side || 'bottom' === side ) {
			const above = t.top - b.height - 10 >= 0;
			const below = t.bottom + b.height + 10 <= vh;

			if ( 'bottom' === side ) {
				side = below || ! above ? 'bottom' : 'top';
			} else {
				side = above || ! below ? 'top' : 'bottom';
			}

			// Kept inside the screen sideways.
			const centre = t.left + ( t.width / 2 );
			const left = centre - ( b.width / 2 );
			let shift = 0;

			if ( left < 8 ) {
				shift = 8 - left;
			} else if ( left + b.width > vw - 8 ) {
				shift = vw - 8 - ( left + b.width );
			}

			if ( shift ) {
				tip.style.setProperty( '--rfb-tip-shift', Math.round( shift ) + 'px' );
			}
		}

		tip.dataset.rfbTipSide = side;
	}

	const openTips = new Set();

	function setTip( tip, open ) {
		const trigger = tip.querySelector( '.rfb-tip-trigger' );

		tip.classList.toggle( 'is-open', open );

		if ( trigger ) {
			trigger.setAttribute( 'aria-expanded', open ? 'true' : 'false' );
		}

		if ( open ) {
			openTips.forEach( ( other ) => other !== tip && setTip( other, false ) );
			openTips.add( tip );
			placeTip( tip );
		} else {
			openTips.delete( tip );
		}
	}

	// Pointing at a tooltip places it (the stylesheet shows it on hover); a tap or Enter opens and closes it; Escape or
	// a tap elsewhere closes it. Clicks inside never reach the label it sits in (no ticking the choice by accident).
	/**
	 * The tooltips that open from the whole box (0.154.0) where an element is: its choice's own, then its field's.
	 *
	 * @param {Element} el The element pointed at, tapped or focused.
	 * @return {Element[]} The tooltips.
	 */
	function boxTips( el ) {
		const out = [];

		if ( ! el || ! el.closest ) {
			return out;
		}

		const choice = el.closest( '.rfb-check' );
		const field = el.closest( '[data-rfb-key]' );

		if ( choice ) {
			out.push( ...Array.from( choice.children ).filter( ( child ) => child.matches( '.rfb-opt-tip[data-rfb-tip-on="box"]' ) ) );
		}

		if ( field ) {
			field.querySelectorAll( '[data-rfb-tip-on="box"]:not(.rfb-opt-tip)' ).forEach( ( tip ) => tip.closest( '[data-rfb-key]' ) === field && out.push( tip ) );
		}

		return out;
	}

	// The whole-box tooltips shown while the box is pointed at (pointing) or has the focus (keyboard), on hover mode.
	const boxShown = { 'is-hover': [], 'is-focus': [] };
	const showBoxTips = ( el, cls ) => {
		const now = boxTips( el ).filter( ( tip ) => 'click' !== tip.dataset.rfbTipOpen );

		boxShown[ cls ].filter( ( tip ) => ! now.includes( tip ) ).forEach( ( tip ) => tip.classList.remove( cls ) );
		now.filter( ( tip ) => ! tip.classList.contains( cls ) ).forEach( ( tip ) => {
			tip.classList.add( cls );
			placeTip( tip );
		} );
		boxShown[ cls ] = now;
	};

	document.addEventListener( 'mouseover', ( event ) => {
		const tip = event.target.closest && event.target.closest( '[data-rfb-tip]' );

		if ( tip && ! tip.classList.contains( 'is-open' ) && ! tip.contains( event.relatedTarget ) ) {
			placeTip( tip );
		}

		showBoxTips( event.target, 'is-hover' );
	} );

	document.addEventListener( 'focusin', ( event ) => {
		const tip = event.target.closest && event.target.closest( '[data-rfb-tip]' );

		if ( tip ) {
			placeTip( tip );
		}

		showBoxTips( event.target, 'is-focus' );
	} );

	document.addEventListener( 'click', ( event ) => {
		const tip = event.target.closest && event.target.closest( '[data-rfb-tip]' );

		if ( tip ) {
			event.preventDefault();

			if ( event.target.closest( '.rfb-tip-trigger' ) ) {
				setTip( tip, ! tip.classList.contains( 'is-open' ) );
			}

			return;
		}

		// A click or tap on a box that opens a tooltip (0.154.0): it opens and stays open. On hover mode only a touch
		// pins it (with a mouse, pointing already shows it). The choice is still picked as usual.
		const touch = event.pointerType && 'mouse' !== event.pointerType;
		const box = boxTips( event.target ).find( ( one ) => 'click' === one.dataset.rfbTipOpen || touch );

		if ( box ) {
			setTip( box, true );
			return;
		}

		openTips.forEach( ( open ) => setTip( open, false ) );
	} );

	document.addEventListener( 'keydown', ( event ) => {
		const trigger = event.target.closest && event.target.closest( '.rfb-tip-trigger' );

		if ( trigger && ( 'Enter' === event.key || ' ' === event.key ) ) {
			event.preventDefault();
			setTip( trigger.parentElement, ! trigger.parentElement.classList.contains( 'is-open' ) );
		} else if ( 'Escape' === event.key && openTips.size ) {
			openTips.forEach( ( open ) => setTip( open, false ) );
		}
	} );

	window.addEventListener( 'resize', () => openTips.forEach( placeTip ) );

	function initStepper( box ) {
		const input = box.querySelector( 'input' );

		box.addEventListener( 'click', ( event ) => {
			const button = event.target.closest( '[data-rfb-step]' );

			if ( ! button || input.disabled ) {
				return;
			}

			const min = '' !== input.min ? Number( input.min ) : -Infinity;
			const max = '' !== input.max ? Number( input.max ) : Infinity;
			const now = '' === input.value || Number.isNaN( Number( input.value ) ) ? ( min > -Infinity ? min : 0 ) - Number( button.dataset.rfbStep ) : Number( input.value );

			// Rounded: 0.1 + 0.2 is not 0.3 to a computer.
			input.value = String( Number( Math.min( max, Math.max( min, now + Number( button.dataset.rfbStep ) ) ).toFixed( 6 ) ) );
			input.dispatchEvent( new Event( 'input', { bubbles: true } ) );
			input.dispatchEvent( new Event( 'change', { bubbles: true } ) );
		} );
	}

	/**
	 * A phone box with a pattern (0.93.0): # is a digit, every other character is written for the visitor as the digits
	 * reach it ("(555) 123-4567"). The caret stays after the same digit; deleting a bracket or dash deletes the digit
	 * before it, so Backspace never gets stuck.
	 */
	function formatPhone( pattern, digits ) {
		let out = '';
		let next = 0;

		for ( const ch of pattern ) {
			if ( next >= digits.length ) {
				break;
			}

			out += '#' === ch ? digits[ next++ ] : ch;
		}

		return out;
	}

	function initPhone( input ) {
		const pattern = input.dataset.rfbPhone;
		const slots = ( pattern.match( /#/g ) || [] ).length;
		let deleting = false;

		input.addEventListener( 'beforeinput', ( event ) => {
			deleting = 'deleteContentBackward' === event.inputType && input.selectionStart === input.selectionEnd && input.selectionStart > 0 && /\D/.test( input.value[ input.selectionStart - 1 ] );

			if ( deleting ) {
				// Remove the digit before the bracket, space or dash instead.
				event.preventDefault();
				const before = input.value.slice( 0, input.selectionStart ).replace( /\D/g, '' ).slice( 0, -1 );
				const after = input.value.slice( input.selectionStart ).replace( /\D/g, '' );
				apply( before + after, before.length );
				input.dispatchEvent( new Event( 'input', { bubbles: true } ) );
			}
		} );

		const apply = ( digits, caretDigits ) => {
			const value = formatPhone( pattern, digits.slice( 0, slots ) );
			input.value = value;

			// Put the caret after the same number of digits as before.
			let pos = 0;
			let seen = 0;

			while ( pos < value.length && seen < caretDigits ) {
				if ( /\d/.test( value[ pos ] ) ) {
					seen++;
				}

				pos++;
			}

			if ( input.ownerDocument.activeElement === input ) {
				input.setSelectionRange( pos, pos );
			}
		};

		input.addEventListener( 'input', ( event ) => {
			if ( ! event.isTrusted && deleting ) {
				deleting = false;
				return;
			}

			const caretDigits = input.value.slice( 0, input.selectionStart ).replace( /\D/g, '' ).length;
			apply( input.value.replace( /\D/g, '' ), caretDigits );
		} );

		if ( '' !== input.value ) {
			apply( input.value.replace( /\D/g, '' ), input.value.length );
		}
	}

	/** A phone box without a pattern (0.200.0): what the server refuses is said before sending (Schema::clean_value()). */
	function initPlainPhone( input, i18n ) {
		const check = () => {
			const value = input.value.trim();

			input.setCustomValidity( '' === value || /^[0-9+()\-.\s]{5,30}$/.test( value ) ? '' : i18n.badPhone || 'Enter a valid phone number.' );
		};

		input.addEventListener( 'input', check );
		check();
	}

	/** The fewest characters of a Text or Long text, and the count under it (0.200.0); the most is the box's own maxlength. */
	function initChars( field ) {
		const input = field && field.querySelector( 'input.rfb-input, textarea.rfb-input' );

		if ( ! input ) {
			return;
		}

		const out = field.querySelector( '[data-rfb-chars]' );
		const least = Number( input.dataset.rfbCharsMin ) || 0;
		const sync = () => {
			const length = Array.from( input.value ).length;

			input.setCustomValidity( length && length < least ? sprintf( formTexts( input ).charsMin || 'Please write at least %d characters.', least ) : '' );

			if ( out ) {
				out.textContent = length + ( input.maxLength > 0 ? ' / ' + input.maxLength : '' );
				out.classList.toggle( 'is-full', input.maxLength > 0 && length >= input.maxLength );
			}
		};

		input.addEventListener( 'input', sync );
		sync();
	}

	/** Stars (0.200.0): pressing the picked star again takes the rating back, unless it is required. */
	function initStars( box ) {
		let was = box.querySelector( 'input:checked' );

		box.addEventListener( 'click', ( event ) => {
			const input = event.target;

			if ( 'radio' !== input.type ) {
				return;
			}

			if ( input === was && ! input.required ) {
				input.checked = false;
				was = null;
				input.dispatchEvent( new Event( 'change', { bubbles: true } ) );
			} else {
				was = input;
			}
		} );
	}

	/** A long text that grows with what is typed (0.93.0), up to its max-height (Style: Tallest), then scrolls. */
	function initAutogrow( box ) {
		const fit = () => {
			box.style.height = 'auto';
			const max = parseFloat( getComputedStyle( box ).maxHeight );
			const wanted = box.scrollHeight + box.offsetHeight - box.clientHeight;
			box.style.height = wanted + 'px';
			box.classList.toggle( 'is-capped', ! Number.isNaN( max ) && wanted > max );
		};

		box.addEventListener( 'input', fit );
		fit();
	}

	/**
	 * The Country field with flags (0.93.0, list 0.94.0): the chosen country's flag at the left of the box, and the list
	 * opens as one with a flag beside each country, with a search box (a native list can not show pictures). The real
	 * select stays in the form, so sending, conditions and the summary read it as before.
	 *
	 * A Dropdown shown as a list with a search box (0.201.0, data-rfb-search) is the same list without flags.
	 *
	 * @param {HTMLElement} holder The .rfb-flag-box with data-rfb-flags or data-rfb-search.
	 */
	function initCountry( holder ) {
		const select = holder.querySelector( 'select' );
		const flag = holder.querySelector( '.rfb-flag' );

		// A copy of a field that already had its list (the editor draws fields again): start from the plain select.
		holder.querySelectorAll( '.rfb-cp-button, .rfb-cp-pop' ).forEach( ( el ) => el.remove() );
		const base = holder.dataset.rfbFlags || '';
		const plain = ! base;
		const first = Number( holder.dataset.rfbFirst ) || 0;
		const doc = holder.ownerDocument;
		const flagUrl = ( code ) => base + code.toLowerCase() + '.svg';
		const placeholder = select.options[ 0 ] && '' === select.options[ 0 ].value ? select.options[ 0 ].textContent : '';
		const uid = select.id + '-cp';

		const button = doc.createElement( 'button' );
		button.type = 'button';
		button.className = 'rfb-input rfb-cp-button';
		button.setAttribute( 'aria-haspopup', 'listbox' );
		button.setAttribute( 'aria-expanded', 'false' );
		button.setAttribute( 'aria-controls', uid + '-pop' );

		// The field's label and description now speak for the button.
		const label = select.id ? doc.querySelector( 'label[for="' + select.id + '"]' ) : null;

		if ( label ) {
			label.id = label.id || uid + '-label';
			button.setAttribute( 'aria-labelledby', label.id + ' ' + uid + '-text' );
			label.htmlFor = uid + '-button';
		}

		button.id = uid + '-button';
		[ 'aria-describedby', 'aria-invalid' ].forEach( ( name ) => select.hasAttribute( name ) && button.setAttribute( name, select.getAttribute( name ) ) );
		button.innerHTML = '<span class="rfb-cp-text" id="' + uid + '-text"></span>';

		const pop = doc.createElement( 'div' );
		pop.className = 'rfb-cp-pop';
		pop.id = uid + '-pop';
		pop.hidden = true;
		pop.innerHTML = '<input type="text" class="rfb-input rfb-cp-search" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="' + uid + '-list"><ul class="rfb-cp-list" role="listbox" id="' + uid + '-list"></ul><p class="rfb-cp-empty" hidden></p>';

		const search = pop.querySelector( '.rfb-cp-search' );
		const list = pop.querySelector( '.rfb-cp-list' );
		const empty = pop.querySelector( '.rfb-cp-empty' );
		const i18n = holder.closest( '[data-rfb-i18n]' ) ? JSON.parse( holder.closest( '[data-rfb-i18n]' ).dataset.rfbI18n ) : {};
		const searchText = plain ? i18n.listSearch || 'Search' : i18n.countrySearch || 'Search countries';
		search.setAttribute( 'aria-label', searchText );
		search.placeholder = searchText;
		empty.textContent = plain ? i18n.listNone || 'Nothing matches.' : i18n.countryNone || 'No country matches.';

		// The list (about 250 countries, 750 nodes with their flags) is built the first time it opens, not on page load.
		const fill = () => {
			if ( list.children.length ) {
				return;
			}

			const items = doc.createDocumentFragment();

			Array.from( select.options ).filter( ( o ) => '' !== o.value ).forEach( ( o, i ) => {
				const li = doc.createElement( 'li' );
				li.className = 'rfb-cp-option';
				li.id = uid + '-' + ( plain ? i : o.value );
				li.classList.toggle( 'is-last-first', first === i + 1 );
				li.setAttribute( 'role', 'option' );
				li.dataset.value = o.value;
				li.innerHTML = ( plain ? '' : '<img alt="" loading="lazy" width="22" height="16" src="' + flagUrl( o.value ) + '">' ) + '<span></span>';
				li.querySelector( 'span' ).textContent = o.textContent;
				items.appendChild( li );
			} );
			list.appendChild( items );
			show();
		};

		select.classList.add( 'rfb-cp-native' );
		select.tabIndex = -1;
		select.setAttribute( 'aria-hidden', 'true' );
		select.after( button, pop );

		const options = () => Array.from( list.children ).filter( ( li ) => ! li.hidden );
		let active = null;

		const setActive = ( li ) => {
			list.querySelectorAll( '.is-active' ).forEach( ( el ) => el.classList.remove( 'is-active' ) );
			active = li;

			if ( li ) {
				li.classList.add( 'is-active' );
				search.setAttribute( 'aria-activedescendant', li.id );
				li.scrollIntoView( { block: 'nearest' } );
			} else {
				search.removeAttribute( 'aria-activedescendant' );
			}
		};

		const show = () => {
			const code = select.value;
			const known = plain ? '' !== code : /^[A-Z]{2}$/.test( code );

			button.querySelector( '.rfb-cp-text' ).textContent = known ? select.options[ select.selectedIndex ].textContent : placeholder;
			button.classList.toggle( 'is-empty', ! known );
			list.querySelectorAll( '[aria-selected]' ).forEach( ( li ) => li.removeAttribute( 'aria-selected' ) );

			const chosen = known ? Array.from( list.children ).find( ( li ) => li.dataset.value === code ) : null;

			if ( chosen ) {
				chosen.setAttribute( 'aria-selected', 'true' );
			}

			if ( flag ) {
				flag.hidden = ! known;

				if ( known ) {
					flag.src = flagUrl( code );
				}
			}
		};

		const filter = () => {
			const words = search.value.trim().toLowerCase();

			Array.from( list.children ).forEach( ( li ) => {
				li.hidden = '' !== words && ! li.textContent.toLowerCase().includes( words );
			} );
			empty.hidden = options().length > 0;
			list.classList.toggle( 'is-searched', '' !== words );
			setActive( options()[ 0 ] || null );
		};

		const open = () => {
			fill();
			pop.hidden = false;
			button.setAttribute( 'aria-expanded', 'true' );
			search.value = '';
			filter();
			setActive( list.querySelector( '[aria-selected="true"]' ) || options()[ 0 ] || null );
			search.focus();
		};

		const close = ( focusButton ) => {
			if ( pop.hidden ) {
				return;
			}

			pop.hidden = true;
			button.setAttribute( 'aria-expanded', 'false' );

			if ( focusButton ) {
				button.focus();
			}
		};

		const pick = ( li ) => {
			if ( ! li ) {
				return;
			}

			select.value = li.dataset.value;
			select.dispatchEvent( new Event( 'input', { bubbles: true } ) );
			select.dispatchEvent( new Event( 'change', { bubbles: true } ) );
			close( true );
		};

		button.addEventListener( 'click', () => ( pop.hidden ? open() : close( true ) ) );
		button.addEventListener( 'keydown', ( event ) => {
			if ( [ 'ArrowDown', 'ArrowUp', 'Enter', ' ' ].includes( event.key ) ) {
				event.preventDefault();
				open();
			}
		} );
		search.addEventListener( 'input', filter );
		search.addEventListener( 'keydown', ( event ) => {
			const all = options();
			const at = all.indexOf( active );

			if ( 'ArrowDown' === event.key || 'ArrowUp' === event.key ) {
				event.preventDefault();
				setActive( all[ Math.max( 0, Math.min( all.length - 1, at + ( 'ArrowDown' === event.key ? 1 : -1 ) ) ) ] || null );
			} else if ( 'Enter' === event.key ) {
				event.preventDefault();
				pick( active );
			} else if ( 'Escape' === event.key ) {
				event.preventDefault();
				close( true );
			} else if ( 'Tab' === event.key ) {
				close( false );
			}
		} );
		list.addEventListener( 'click', ( event ) => pick( event.target.closest( '.rfb-cp-option' ) ) );
		list.addEventListener( 'mousemove', ( event ) => {
			const li = event.target.closest( '.rfb-cp-option' );

			if ( li && li !== active ) {
				setActive( li );
			}
		} );
		doc.addEventListener( 'pointerdown', ( event ) => {
			if ( ! holder.contains( event.target ) ) {
				close( false );
			}
		} );
		// A required country left empty: the browser's message points at the button.
		select.addEventListener( 'invalid', () => button.focus() );
		select.addEventListener( 'change', show );
		show();
	}

	/**
	 * A Number, Dropdown, Time, Date or Country drawn in another way (0.201.0, Layout > Show as): buttons, a row of days,
	 * or day, month and year lists. The field's own box or list stays in the form, out of sight, and keeps the answer, so
	 * sending, conditions, totals, the summary and the kept answers read it as before.
	 *
	 * @param {HTMLElement} holder The .rfb-pick around the box.
	 */
	function initPick( holder ) {
		const native = holder.querySelector( 'select[name], input[name]' ) || holder.querySelector( 'select, input' );
		const doc = holder.ownerDocument;
		const way = holder.dataset.rfbPick;

		// A copy of a field that was already drawn (the editor draws fields again): start from the box.
		holder.querySelectorAll( '.rfb-pick-list, .rfb-pick-row, .rfb-pick-parts' ).forEach( ( el ) => el.remove() );
		native.classList.add( 'rfb-cp-native' );
		native.tabIndex = -1;
		native.setAttribute( 'aria-hidden', 'true' );

		const label = native.id ? doc.querySelector( 'label[for="' + native.id + '"]' ) : null;

		if ( label ) {
			label.id = label.id || native.id + '-label';
			label.addEventListener( 'click', ( event ) => {
				if ( ! event.target.closest( '.rfb-tip' ) ) {
					event.preventDefault();
					( holder.rfbFocus() || native ).focus();
				}
			} );
		}

		const answer = ( value ) => {
			native.value = value;
			native.dispatchEvent( new Event( 'input', { bubbles: true } ) );
			native.dispatchEvent( new Event( 'change', { bubbles: true } ) );
		};
		const name = ( el ) => {
			if ( label ) {
				el.setAttribute( 'aria-labelledby', label.id );
			}

			if ( native.hasAttribute( 'aria-describedby' ) ) {
				el.setAttribute( 'aria-describedby', native.getAttribute( 'aria-describedby' ) );
			}
		};

		( 'parts' === way ? drawParts : drawButtons )( { holder, native, doc, way, answer, name } );
	}

	const dayOf = ( d ) => `${ d.getFullYear() }-${ String( d.getMonth() + 1 ).padStart( 2, '0' ) }-${ String( d.getDate() ).padStart( 2, '0' ) }`;
	const langOf = ( doc ) => doc.documentElement.lang || undefined;

	/** Whether a day is one the form does not take: a closed weekday, a date that can not be booked, outside the limits. */
	function dayBlocked( input, day ) {
		const closed = ( input.dataset.rfbClosed || '' ).split( ',' ).filter( Boolean ).map( Number );
		const unavailable = input.dataset.rfbUnavailable ? JSON.parse( input.dataset.rfbUnavailable ) : [];

		return closed.includes( new Date( day + 'T12:00:00Z' ).getUTCDay() ) || unavailable.some( ( [ from, to ] ) => day >= from && day <= to ) || ( !! input.min && day < input.min ) || ( !! input.max && day > input.max );
	}

	/** The words of a chosen day for the Summary: "24 December 2026". */
	function wordDay( input ) {
		if ( input.value ) {
			input.dataset.rfbShown = new Date( input.value + 'T12:00:00' ).toLocaleDateString( langOf( input.ownerDocument ), { day: 'numeric', month: 'long', year: 'numeric' } );
		} else {
			delete input.dataset.rfbShown;
		}
	}

	/** The choices of a field drawn as buttons: { value, text, price, flag, group, off, day }. */
	function pickItems( native, holder ) {
		if ( 'strip' === holder.dataset.rfbPick ) {
			const today = dayOf( new Date() );
			const start = new Date( ( native.min && native.min > today ? native.min : today ) + 'T12:00:00' );
			let count = Number( holder.dataset.rfbDays ) || 14;

			// A day answered before stays in sight.
			if ( native.value > dayOf( start ) ) {
				count = Math.min( 90, Math.max( count, nightsBetween( dayOf( start ), native.value ) + 1 ) );
			}

			return Array.from( { length: count }, ( x, i ) => {
				const date = new Date( start );
				date.setDate( start.getDate() + i );
				const value = dayOf( date );

				return { value, date, off: dayBlocked( native, value ) };
			} ).filter( ( item ) => ! native.max || item.value <= native.max );
		}

		if ( 'SELECT' === native.tagName ) {
			return Array.from( native.options ).filter( ( o ) => '' !== o.value ).map( ( o ) => {
				const text = o.textContent.trim();
				const word = o.dataset.rfbLabel || text;

				return {
					value: o.value,
					text: word,
					price: text !== word && text.startsWith( word ) ? text.slice( word.length ).replace( /^\s*—\s*/, '' ) : '',
					group: 'OPTGROUP' === o.parentElement.tagName ? o.parentElement.label : '',
					flag: holder.dataset.rfbPickFlags ? holder.dataset.rfbPickFlags + o.value.toLowerCase() + '.svg' : '',
				};
			} );
		}

		const min = Number( native.min );
		const by = Number( native.step ) || 1;
		const items = [];

		for ( let i = 0; i < 40 && min + ( i * by ) <= Number( native.max ) + 1e-9; i++ ) {
			const value = String( Number( ( min + ( i * by ) ).toFixed( 6 ) ) );

			items.push( { value, text: value } );
		}

		return items;
	}

	function drawButtons( { holder, native, doc, way, answer, name } ) {
		const strip = 'strip' === way;
		const items = pickItems( native, holder );
		const list = doc.createElement( 'div' );
		list.className = 'rfb-pick-list';
		list.setAttribute( 'role', 'radiogroup' );
		name( list );

		let group = '';
		let into = list;
		const buttons = items.map( ( item ) => {
			if ( ( item.group || '' ) !== group ) {
				group = item.group || '';
				const head = doc.createElement( 'span' );
				head.className = 'rfb-pick-group';
				head.textContent = group;
				into = doc.createElement( 'div' );
				into.className = 'rfb-pick-set';
				list.append( head, into );
			}

			const button = doc.createElement( 'button' );
			button.type = 'button';
			button.className = 'rfb-pick-btn';
			button.setAttribute( 'role', 'radio' );
			button.dataset.value = item.value;
			button.disabled = !! item.off;

			const part = ( cls, text ) => {
				const span = doc.createElement( 'span' );
				span.className = cls;
				span.textContent = text;
				button.appendChild( span );
			};

			if ( item.date ) {
				const say = ( options ) => item.date.toLocaleDateString( langOf( doc ), options );
				part( 'rfb-pick-week', say( { weekday: 'short' } ) );
				part( 'rfb-pick-day', String( item.date.getDate() ) );
				part( 'rfb-pick-month', say( { month: 'short' } ) );
				button.setAttribute( 'aria-label', say( { weekday: 'long', day: 'numeric', month: 'long' } ) );
			} else {
				if ( item.flag ) {
					const img = doc.createElement( 'img' );
					Object.assign( img, { alt: '', src: item.flag, width: 22, height: 16 } );
					button.appendChild( img );
				}

				part( 'rfb-pick-text', item.text );

				if ( item.price ) {
					part( 'rfb-pick-price', item.price );
				}
			}

			into.appendChild( button );

			return button;
		} );

		list.classList.toggle( 'has-sets', !! group );

		const live = () => buttons.filter( ( b ) => ! b.disabled );
		const chosen = () => buttons.find( ( b ) => 'true' === b.getAttribute( 'aria-checked' ) );
		const show = () => {
			buttons.forEach( ( b ) => b.setAttribute( 'aria-checked', String( '' !== native.value && ( b.dataset.value === native.value || ( 'number' === native.type && Number( b.dataset.value ) === Number( native.value ) ) ) ) ) );

			// One stop for the Tab key, the arrows go on from there (as in any list of radios).
			const stop = chosen() || live()[ 0 ];
			buttons.forEach( ( b ) => ( b.tabIndex = b === stop ? 0 : -1 ) );

			if ( strip ) {
				wordDay( native );
			}
		};

		holder.rfbFocus = () => chosen() || live()[ 0 ];
		list.addEventListener( 'click', ( event ) => {
			const button = event.target.closest( '.rfb-pick-btn' );

			if ( button && ! button.disabled ) {
				// Pressing the chosen one again lets it go, unless an answer is needed.
				answer( button === chosen() && ! native.required ? '' : button.dataset.value );
			}
		} );
		list.addEventListener( 'keydown', ( event ) => {
			const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ event.key ];

			if ( ! by ) {
				return;
			}

			event.preventDefault();
			const all = live();
			const at = all.indexOf( event.target.closest( '.rfb-pick-btn' ) );
			const to = all[ ( at + by + all.length ) % all.length ];

			if ( to ) {
				answer( to.dataset.value );
				to.focus();
			}
		} );
		native.addEventListener( 'change', show );

		if ( strip ) {
			drawStrip( holder, native, doc, list, chosen );
		} else {
			native.after( list );
		}

		show();
	}

	/** The row of days: it is swiped on a phone and has an arrow at each end where there is more to see. */
	function drawStrip( holder, native, doc, list, chosen ) {
		const i18n = holder.closest( '[data-rfb-i18n]' ) ? JSON.parse( holder.closest( '[data-rfb-i18n]' ).dataset.rfbI18n ) : {};
		const row = doc.createElement( 'div' );
		row.className = 'rfb-pick-row';
		const arrow = ( by, text ) => {
			const button = doc.createElement( 'button' );
			button.type = 'button';
			button.className = 'rfb-pick-arrow ' + ( by < 0 ? 'is-back' : 'is-on' );
			button.setAttribute( 'aria-label', text );
			// The arrow keys already go from day to day.
			button.tabIndex = -1;
			button.addEventListener( 'click', () => list.scrollBy( { left: by * list.clientWidth * 0.8, behavior: calm() ? 'auto' : 'smooth' } ) );

			return button;
		};
		const back = arrow( -1, i18n.daysBack || 'Earlier days' );
		const on = arrow( 1, i18n.daysOn || 'Later days' );
		const ends = () => {
			back.hidden = list.scrollLeft < 4;
			on.hidden = list.scrollLeft + list.clientWidth > list.scrollWidth - 4;
		};

		row.append( back, list, on );
		native.after( row );
		list.addEventListener( 'scroll', ends, { passive: true } );

		// Also when a step or a tab with the field opens: until then the row has no width.
		new ( doc.defaultView.ResizeObserver )( () => {
			const day = chosen();

			if ( day && list.clientWidth && ( day.offsetLeft < list.scrollLeft || day.offsetLeft + day.offsetWidth > list.scrollLeft + list.clientWidth ) ) {
				list.scrollLeft = day.offsetLeft - ( list.clientWidth / 2 ) + ( day.offsetWidth / 2 );
			}

			ends();
		} ).observe( list );
	}

	/** Day, month and year lists: the date is the answer once all three are chosen. */
	function drawParts( { holder, native, doc, answer, name } ) {
		const i18n = holder.closest( '[data-rfb-i18n]' ) ? JSON.parse( holder.closest( '[data-rfb-i18n]' ).dataset.rfbI18n ) : {};
		const [ setFrom, setTo ] = holder.dataset.rfbYears.split( '-' ).map( Number );
		const from = native.min ? Math.max( setFrom, Number( native.min.slice( 0, 4 ) ) ) : setFrom;
		const to = Math.max( from, native.max ? Math.min( setTo, Number( native.max.slice( 0, 4 ) ) ) : setTo );
		const row = doc.createElement( 'div' );
		row.className = 'rfb-pick-parts';
		row.setAttribute( 'role', 'group' );
		name( row );

		const lists = {};
		const make = ( part, title, options ) => {
			const select = doc.createElement( 'select' );
			select.className = 'rfb-input rfb-part-' + part;
			select.setAttribute( 'aria-label', title );
			[ [ '', title ], ...options ].forEach( ( [ value, text ] ) => select.add( new ( doc.defaultView.Option )( text, value ) ) );
			lists[ part ] = select;
		};
		const two = ( n ) => String( n ).padStart( 2, '0' );
		make( 'd', i18n.partDay || 'Day', Array.from( { length: 31 }, ( x, i ) => [ two( i + 1 ), String( i + 1 ) ] ) );
		make( 'm', i18n.partMonth || 'Month', Array.from( { length: 12 }, ( x, i ) => [ two( i + 1 ), new Date( 2024, i, 15 ).toLocaleDateString( langOf( doc ), { month: 'long' } ) ] ) );
		// The next years first for a booking, the latest ones first for a birthday.
		const years = Array.from( { length: to - from + 1 }, ( x, i ) => String( from + i ) );
		make( 'y', i18n.partYear || 'Year', ( from < new Date().getFullYear() - 10 ? years.reverse() : years ).map( ( y ) => [ y, y ] ) );
		( holder.dataset.rfbOrder || 'dmy' ).split( '' ).forEach( ( part ) => row.appendChild( lists[ part ] ) );

		// 31 February can not be chosen: the days follow the month.
		const days = () => {
			const last = lists.m.value ? new Date( Number( lists.y.value ) || 2024, Number( lists.m.value ), 0 ).getDate() : 31;

			Array.from( lists.d.options ).forEach( ( o ) => ( o.hidden = o.disabled = Number( o.value ) > last ) );

			if ( Number( lists.d.value ) > last ) {
				lists.d.value = String( last );
			}
		};
		let writing = false;
		const say = () => {
			const chosen = [ lists.y.value, lists.m.value, lists.d.value ];
			const some = chosen.filter( Boolean ).length;
			let message = '';

			if ( some && some < 3 ) {
				message = i18n.partsAll || 'Choose the day, the month and the year.';
			} else if ( native.value && ( ! native.min || native.value >= native.min ) && ( ! native.max || native.value <= native.max ) && dayBlocked( native, native.value ) ) {
				message = i18n.closedDay || 'That day is not available.';
			}

			native.setCustomValidity( message );
		};

		row.addEventListener( 'input', ( event ) => event.stopPropagation() );
		row.addEventListener( 'change', ( event ) => {
			event.stopPropagation();
			days();
			const chosen = [ lists.y.value, lists.m.value, lists.d.value ];
			writing = true;
			answer( chosen.every( Boolean ) ? chosen.join( '-' ) : '' );
			writing = false;
			say();

			// While someone is still choosing there is nothing to say; a message already there follows the choice.
			recheck( native );
		} );

		const show = () => {
			wordDay( native );

			if ( ! writing ) {
				[ lists.y.value, lists.m.value, lists.d.value ] = native.value ? native.value.split( '-' ) : [ '', '', '' ];
				days();
				say();
			}
		};

		native.addEventListener( 'change', show );
		holder.rfbFocus = () => [ ...row.children ].find( ( el ) => ! el.value ) || row.firstElementChild;
		native.after( row );
		show();
	}

	/** A Number as a slider (0.201.0): its bar fills up to the handle and the number beside it follows. */
	function initSlide( box ) {
		const input = box.querySelector( 'input' );
		const shown = box.querySelector( '.rfb-slide-num' );
		const show = () => {
			const min = Number( input.min );
			const max = Number( input.max );

			shown.textContent = input.value;
			box.style.setProperty( '--rfb-at', ( max > min ? ( ( Number( input.value ) - min ) / ( max - min ) ) * 100 : 0 ) + '%' );
		};

		input.addEventListener( 'input', show );
		input.addEventListener( 'change', show );
		show();
	}

	/**
	 * The form's own calendar and clock for a date, time or date and time box (0.95.0, bundled flatpickr). The box the
	 * visitor sees shows a friendly date ("14 November 2026"); the real input keeps the browser format, so sending, totals
	 * and the summary read it as before. Days the form is closed and times outside its hours can not be picked. Without
	 * flatpickr (a script blocked or late) the browser's own picker stays.
	 *
	 * @param {HTMLInputElement} input The date, time or datetime-local input with data-rfb-picker.
	 */
	function initPicker( input ) {
		const view = input.ownerDocument.defaultView;

		if ( ! view.flatpickr ) {
			// Not loaded yet (a late or deferred script, or the editor fetching it for a field just added): try again for
			// a few seconds, then leave the browser's own picker.
			input.rfbPickerTries = ( input.rfbPickerTries || 0 ) + 1;

			if ( input.rfbPickerTries <= 50 ) {
				view.setTimeout( () => initPicker( input ), 200 );
			}

			return;
		}

		if ( input._flatpickr ) {
			return;
		}

		// The editor builds a field's HTML in its own window and moves it into the preview: flatpickr there skips an
		// element of another window without a word. A copy made by the preview's document belongs to the preview.
		if ( ! ( input instanceof view.HTMLElement ) ) {
			const copy = input.ownerDocument.importNode( input, true );

			copy.rfbEnhanced = true;
			input.replaceWith( copy );
			input = copy;
		}

		const kind = input.dataset.rfbPicker;

		// A copy of a field that already had its calendar: drop the copied visible box and give the input its type back.
		if ( 'hidden' === input.type ) {
			const copied = input.nextElementSibling;

			if ( copied && copied.classList.contains( 'flatpickr-input' ) ) {
				copied.remove();
			}

			input.type = input.dataset.rfbCalendar ? 'text' : { date: 'date', time: 'time', datetime: 'datetime-local' }[ kind ] || 'date';
		}
		const form = input.closest( '[data-rfb-i18n]' );
		const i18n = form ? JSON.parse( form.dataset.rfbI18n ) : {};
		const closed = ( input.dataset.rfbClosed || '' ).split( ',' ).filter( ( d ) => '' !== d ).map( Number );
		const hours = ( input.dataset.rfbHours || '' ).split( '-' );
		const step = Number( input.getAttribute( 'step' ) ) || 0;
		// Opening hours (a time or a date and time), else a time box's own earliest and latest.
		let firstTime = 'time' === kind && input.min ? input.min : null;
		let lastTime = 'time' === kind && input.max ? input.max : null;

		if ( 2 === hours.length ) {
			[ firstTime, lastTime ] = hours;
		}

		// The booking calendar (0.96.0): a stay, a flight (one way or return), several days, or one day.
		const calendar = input.dataset.rfbCalendar || 'single';
		const unavailable = input.dataset.rfbUnavailable ? JSON.parse( input.dataset.rfbUnavailable ) : [];
		const [ minNights, maxNights ] = ( input.dataset.rfbNights || '0,0' ).split( ',' ).map( Number );
		const maxPicks = Number( input.dataset.rfbPicks ) || 0;
		const ymd = ( d ) => `${ d.getFullYear() }-${ String( d.getMonth() + 1 ).padStart( 2, '0' ) }-${ String( d.getDate() ).padStart( 2, '0' ) }`;
		const isUnavailable = ( day ) => unavailable.some( ( [ from, to ] ) => day >= from && day <= to );
		const isRange = 'range' === calendar || 'flight' === calendar;
		const nextDay = ( day ) => ymd( new Date( Date.parse( day + 'T12:00:00Z' ) + 86400000 ) );
		let picker = null;

		// Whether a day can be clicked now: closed weekdays and unavailable dates never; for a stay's check-out, only days
		// that keep to the nights and whose nights are all free (the check-out morning itself may be unavailable).
		const blocked = ( date ) => {
			if ( closed.includes( date.getDay() ) ) {
				return true;
			}

			const day = ymd( date );
			const picked = picker ? picker.selectedDates : [];

			if ( 'range' === calendar && 1 === picked.length ) {
				const anchor = ymd( picked[ 0 ] );
				const [ from, to ] = day < anchor ? [ day, anchor ] : [ anchor, day ];
				const nights = nightsBetween( from, to );

				if ( 0 === nights ) {
					return false;
				}

				if ( nights < Math.max( 1, minNights ) || ( maxNights > 0 && nights > maxNights ) ) {
					return true;
				}

				for ( let night = from; night < to; night = nextDay( night ) ) {
					if ( isUnavailable( night ) ) {
						return true;
					}
				}

				return false;
			}

			if ( 'multiple' === calendar && maxPicks > 0 && picked.length >= maxPicks && ! picked.some( ( p ) => ymd( p ) === day ) ) {
				return true;
			}

			// A picked check-out day stays picked, even on an unavailable date (no night is spent there).
			if ( 'range' === calendar && picked.some( ( p ) => ymd( p ) === day ) ) {
				return false;
			}

			return isUnavailable( day );
		};

		// A line under the calendar: the nights of a stay, one way or return, how many days.
		const summary = () => {
			const picked = picker ? picker.selectedDates.map( ymd ).sort() : [];
			let text = '';

			if ( 'range' === calendar ) {
				if ( 1 === picked.length ) {
					text = i18n.pickerCheckout || 'Now choose the check-out day';
				} else if ( 2 === picked.length ) {
					const nights = nightsBetween( picked[ 0 ], picked[ 1 ] );
					text = 1 === nights ? ( i18n.pickerNight || '1 night' ) : sprintf( i18n.pickerNights || '%d nights', nights );
				}
			} else if ( 'flight' === calendar ) {
				if ( 1 === picked.length ) {
					text = i18n.pickerOneWay || 'One way (choose a return day, or not)';
				} else if ( 2 === picked.length ) {
					text = sprintf( i18n.pickerReturn || 'Return, %d days away', nightsBetween( picked[ 0 ], picked[ 1 ] ) );
				}
			} else if ( 'multiple' === calendar && picked.length ) {
				text = maxPicks ? sprintf( i18n.pickerPicksOf || '%1$d of %2$d days', picked.length, maxPicks ) : sprintf( i18n.pickerPicks || '%d days', picked.length );
			}

			return text;
		};

		// The calendar's layout (0.201.0).
		const clock12 = input.hasAttribute( 'data-rfb-clock12' );
		const wanted = Number( input.dataset.rfbMonths ) || ( isRange ? 2 : 1 );
		const room = input.hasAttribute( 'data-rfb-inline' ) ? ( input.closest( '.rfb-field' ) || input.parentElement ).clientWidth : view.innerWidth - 40;
		const months = Math.max( 1, Math.min( wanted, Math.floor( room / 270 ) ) );
		const formats = {
			date: 'single' === calendar ? { dateFormat: 'Y-m-d', altFormat: 'j F Y' } : { dateFormat: 'Y-m-d', altFormat: 'j M Y' },
			time: { dateFormat: 'H:i', altFormat: clock12 ? 'h:i K' : 'H:i', enableTime: true, noCalendar: true },
			datetime: { dateFormat: 'Y-m-d\\TH:i', altFormat: 'j F Y, H:i', enableTime: true },
		};
		const config = {
			...( formats[ kind ] || formats.date ),
			altInput: true,
			altInputClass: input.className,
			allowInput: true,
			disableMobile: true,
			time_24hr: ! clock12,
			monthSelectorType: 'static',
			minDate: 'time' === kind ? null : input.min || null,
			maxDate: 'time' === kind ? null : input.max || null,
			minTime: firstTime,
			maxTime: lastTime,
			minuteIncrement: step >= 60 ? Math.round( step / 60 ) : 5,
			// A stay or a flight: flatpickr will not let a range cross a disabled day, so its days are greyed out as they
			// are drawn instead (it still will not pick them) and a stay can run over a closed weekday's night.
			disable: ! isRange && ( closed.length || unavailable.length || 'single' !== calendar ) ? [ blocked ] : [],
			onDayCreate( selected, value, instance, dayElem ) {
				if ( isRange && dayElem.dateObj && blocked( dayElem.dateObj ) ) {
					dayElem.classList.add( 'flatpickr-disabled' );
				}
			},
			mode: { range: 'range', flight: 'range', multiple: 'multiple' }[ calendar ] || 'single',
			conjunction: ', ',
			locale: { rangeSeparator: ' to ', firstDayOfWeek: input.hasAttribute( 'data-rfb-monday' ) ? 1 : 0 },
			closeOnSelect: 'multiple' !== calendar,
			showMonths: months,
			inline: input.hasAttribute( 'data-rfb-inline' ),
			onClose( selected, value, instance ) {
				// Clicking away clears a range with one day; for a flight that day is a one-way trip: put it back.
				if ( 'flight' === calendar && 1 === selected.length ) {
					const departure = selected[ 0 ];

					view.setTimeout( () => {
						if ( 0 === instance.selectedDates.length ) {
							instance.setDate( departure, true );
						}
					}, 0 );
				}
			},
			onChange( selected, value, instance ) {
				// The choice changes which days can be clicked next (a stay's nights, the most days).
				instance.redraw();
				const line = instance.calendarContainer.querySelector( '.rfb-fp-summary' );

				if ( line ) {
					line.textContent = summary();
				}

				// A stay needs its check-out day: say so on the box until it has one.
				if ( 'range' === calendar && instance.altInput ) {
					instance.altInput.setCustomValidity( 1 === selected.length ? ( i18n.pickerCheckout || 'Now choose the check-out day' ) : '' );
				}
			},
			onReady( selected, value, instance ) {
				const box = instance.calendarContainer;
				const styles = view.getComputedStyle( input );

				box.classList.add( 'rfb-fp' );
				box.rfbInput = input;
				box.style.setProperty( '--rfb-fp-months', months );
				box.style.setProperty( '--rfb-fp-room', room + 'px' );

				// The calendar opens outside the form: it takes the form's colors and font with it.
				[ '--rfb-primary', '--rfb-radius', '--rfb-font', '--rfb-ink', '--rfb-muted', '--rfb-form-bg', '--rfb-button-text' ].forEach( ( name ) => {
					const color = styles.getPropertyValue( name ).trim();

					if ( color ) {
						box.style.setProperty( name, color );
					}
				} );

				// Clear and Today (Now for a time), like the browser's own picker.
				picker = instance;
				const foot = input.ownerDocument.createElement( 'div' );
				foot.className = 'rfb-fp-foot';
				foot.innerHTML = '<button type="button" class="rfb-fp-clear"></button><span class="rfb-fp-summary" aria-live="polite"></span><button type="button" class="rfb-fp-today"></button>';
				foot.querySelector( '.rfb-fp-summary' ).textContent = summary();
				foot.querySelector( '.rfb-fp-clear' ).textContent = i18n.pickerClear || 'Clear';
				foot.querySelector( '.rfb-fp-today' ).textContent = 'time' === kind ? ( i18n.pickerNow || 'Now' ) : ( i18n.pickerToday || 'Today' );
				foot.addEventListener( 'click', ( event ) => {
					if ( event.target.closest( '.rfb-fp-clear' ) ) {
						picker.clear();
						picker.close();
					} else if ( event.target.closest( '.rfb-fp-today' ) ) {
						const now = new Date();

						if ( 'time' === kind || picker.isEnabled( now ) ) {
							picker.setDate( now, true );
						} else {
							picker.jumpToDate( now );
						}
					}
				} );
				box.appendChild( foot );

				if ( picker.altInput ) {
					// The visible box speaks for the field: its label, description and the browser's checks.
					picker.altInput.id = input.id + '-shown';
					[ 'aria-describedby', 'aria-invalid' ].forEach( ( name ) => input.hasAttribute( name ) && picker.altInput.setAttribute( name, input.getAttribute( name ) ) );
					const label = input.id ? input.ownerDocument.querySelector( 'label[for="' + input.id + '"]' ) : null;

					if ( label ) {
						label.htmlFor = picker.altInput.id;
					}
				}
			},
		};

		if ( ! config.inline ) {
			config.appendTo = pickerHolder( input );
		}

		view.flatpickr( input, config );
	}

	/**
	 * Where a field's calendar opens (0.204.0): at the end of the page, inside a holder with the classes of the field's
	 * widget and page, so the widget's settings for the calendar (Style > Calendar, Custom CSS) reach it there too.
	 *
	 * @param {HTMLElement} input The date or time box.
	 * @return {HTMLElement} The holder, or the page itself for a field outside a widget.
	 */
	function pickerHolder( input ) {
		const doc = input.ownerDocument;
		const widget = input.closest( '.refraction-element' );
		const page = widget && widget.closest( '.refraction' );
		const id = widget && Array.from( widget.classList ).find( ( name ) => /^refraction-element-(?!edit)[\da-z]+$/.test( name ) );

		if ( ! page || ! id ) {
			return doc.body;
		}

		const pageClass = Array.from( page.classList ).find( ( name ) => /^refraction-\d+$/.test( name ) ) || '';
		const key = `${ pageClass } ${ id }`;
		let holder = Array.from( doc.querySelectorAll( 'body > .rfb-fp-holder' ) ).find( ( one ) => one.dataset.rfbFor === key );

		if ( ! holder ) {
			holder = doc.createElement( 'div' );
			holder.className = `rfb-fp-holder refraction ${ pageClass }`.trim();
			holder.dataset.rfbFor = key;
			holder.innerHTML = `<div class="rfb-fp-holder refraction-element ${ id }"></div>`;
			doc.body.appendChild( holder );
		}

		// Edit Mode draws a field again and again: the calendars of the boxes that are gone go too.
		Array.from( holder.firstChild.children ).forEach( ( box ) => box.rfbInput && ! box.rfbInput.isConnected && box.remove() );

		return holder.firstChild;
	}

	/**
	 * What each field box adds by itself (0.93.0 / 0.94.0): phone patterns, growing long texts, the country list with
	 * flags. Run for each form, and in the editor's preview for each field as it is drawn. Safe to run twice.
	 *
	 * @param {HTMLElement} root A form, or a field widget in the editor.
	 */
	function enhance( root ) {
		// Marked on the element object, not as an attribute: the editor can draw a field again from a copy of its HTML,
		// and a copy must be set up again.
		const once = ( el ) => ! el.rfbEnhanced && ( el.rfbEnhanced = true );

		root.querySelectorAll( 'input[data-rfb-phone]' ).forEach( ( el ) => once( el ) && initPhone( el ) );
		root.querySelectorAll( 'input[type=url]' ).forEach( ( el ) => once( el ) && el.addEventListener( 'blur', () => tidyUrl( el ) ) );
		root.querySelectorAll( '[data-rfb-chars-min], [data-rfb-chars]' ).forEach( ( el ) => once( el.closest( '.rfb-field' ) || el ) && initChars( el.closest( '.rfb-field' ) ) );
		root.querySelectorAll( '.rfb-stars' ).forEach( ( el ) => once( el ) && initStars( el ) );
		root.querySelectorAll( 'textarea[data-rfb-autogrow]' ).forEach( ( el ) => once( el ) && initAutogrow( el ) );
		root.querySelectorAll( '[data-rfb-flags], [data-rfb-search]' ).forEach( ( el ) => once( el ) && initCountry( el ) );
		root.querySelectorAll( '[data-rfb-pick]' ).forEach( ( el ) => once( el ) && initPick( el ) );
		root.querySelectorAll( '[data-rfb-slide]' ).forEach( ( el ) => once( el ) && initSlide( el ) );
		root.querySelectorAll( 'input[data-rfb-picker]' ).forEach( ( el ) => once( el ) && initPicker( el ) );
		root.querySelectorAll( '[data-rfb-address]' ).forEach( ( el ) => once( el ) && initAddress( el ) );
		root.querySelectorAll( '[data-rfb-promo]' ).forEach( ( el ) => once( el ) && initPromo( el ) );
		root.querySelectorAll( '[data-rfb-account]' ).forEach( ( el ) => once( el ) && initAccount( el ) );
		// A choice's number field (0.153.0) and a Number field's minus and plus (in Edit Mode too since 0.155.0, so the
		// price and the Itemization follow them there).
		root.querySelectorAll( '[data-rfb-qty], [data-rfb-count]' ).forEach( ( el ) => once( el ) && initStepper( el ) );

		// The Steps widget's layout in the editor's preview (0.100.0).
		( root.matches && root.matches( '[data-rfb-steps-preview]' ) ? [ root ] : Array.from( root.querySelectorAll( '[data-rfb-steps-preview]' ) ) ).forEach( previewSteps );
	}

	// ---------------------------------------------------------------- account (0.165.0)

	/**
	 * An Account field: its tabs (Guest Booking, Create an account, Sign in) choose the answer and show that tab's
	 * boxes. The boxes of the other tabs are disabled, so they are neither sent nor checked; the two new passwords must
	 * match before the form is sent (the server checks again).
	 *
	 * @param {HTMLElement} box The .rfb-account wrapper.
	 */
	function initAccount( box ) {
		const tabs = Array.from( box.querySelectorAll( '[data-rfb-account-tab]' ) );
		const answer = box.querySelector( '[data-rfb-account-value]' );
		const pass = box.querySelector( '[data-rfb-pass]' );
		const again = box.querySelector( '[data-rfb-pass2]' );
		let cfg = {};

		try {
			cfg = JSON.parse( box.dataset.rfbAccount || '{}' );
		} catch ( e ) {}

		const choose = ( name, focus ) => {
			tabs.forEach( ( tab ) => {
				const on = tab.dataset.rfbAccountTab === name;

				tab.classList.toggle( 'is-active', on );
				tab.setAttribute( 'aria-selected', on ? 'true' : 'false' );
				tab.tabIndex = on ? 0 : -1;

				if ( on && focus ) {
					tab.focus();
				}
			} );
			box.querySelectorAll( '[data-rfb-account-panel]' ).forEach( ( panel ) => {
				const on = panel.dataset.rfbAccountPanel === name;

				panel.hidden = ! on;
				panel.querySelectorAll( 'input' ).forEach( ( input ) => {
					input.disabled = ! on;
				} );
			} );

			if ( answer && answer.value !== name ) {
				answer.value = name;
				answer.dispatchEvent( new Event( 'change', { bubbles: true } ) );
			}
		};

		tabs.forEach( ( tab, i ) => {
			tab.addEventListener( 'click', () => choose( tab.dataset.rfbAccountTab, false ) );
			tab.addEventListener( 'keydown', ( event ) => {
				const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ event.key ];

				if ( step ) {
					event.preventDefault();
					choose( tabs[ ( i + step + tabs.length ) % tabs.length ].dataset.rfbAccountTab, true );
				}
			} );
		} );

		const match = () => {
			if ( pass && again ) {
				again.setCustomValidity( again.value && pass.value !== again.value ? cfg.mismatch || '' : '' );
			}
		};

		pass?.addEventListener( 'input', match );
		again?.addEventListener( 'input', match );

		const form = box.closest( 'form' );

		// Signed in already (0.166.0): the visitor's details go into the form at once.
		if ( form && cfg.details ) {
			fillDetails( form, cfg, cfg.details );
		}

		initSignin( box, form, cfg, answer );
	}

	/**
	 * The Sign in tab's button (0.166.0): signs in without leaving the form, so every step keeps what was filled in; then
	 * the tabs give way to the signed-in message, the form gets a nonce for the signed-in visitor and their details.
	 *
	 * @param {Element}      box    The Account field's box.
	 * @param {Element|null} form   Its form.
	 * @param {Object}       cfg    The field's settings.
	 * @param {Element|null} answer The hidden answer.
	 */
	function initSignin( box, form, cfg, answer ) {
		const button = box.querySelector( '[data-rfb-account-signin]' );
		const login = box.querySelector( '[data-rfb-login]' );
		const password = box.querySelector( '[data-rfb-signin-pass]' );

		if ( ! button || ! login || ! password ) {
			return;
		}

		const status = box.querySelector( '[data-rfb-account-status]' );

		const say = ( text, error ) => {
			if ( status ) {
				status.textContent = text || '';
				status.hidden = ! text;
				status.classList.toggle( 'is-error', !! error );
			}
		};

		const send = () => {
			if ( 'true' === button.getAttribute( 'aria-busy' ) ) {
				return;
			}

			if ( ! login.value.trim() || ! password.value ) {
				say( cfg.empty, true );
				( login.value.trim() ? password : login ).focus();
				return;
			}

			// No form or no address (the editor's preview): nothing to sign in to.
			if ( ! form || ! cfg.signin || ! window.fetch ) {
				return;
			}

			const data = new window.FormData();
			const nonce = form.querySelector( 'input[name="_rfb_nonce"]' );

			data.append( 'login', login.value.trim() );
			data.append( 'password', password.value );
			data.append( '_rfb_nonce', nonce ? nonce.value : '' );
			button.setAttribute( 'aria-busy', 'true' );
			button.disabled = true;
			say( cfg.signing, false );

			window.fetch( cfg.signin, { method: 'POST', body: data, credentials: 'same-origin', cache: 'no-store' } )
				.then( ( response ) => response.json() )
				.then( ( body ) => {
					if ( ! body || ! body.success ) {
						throw new Error( ( body && body.data && body.data.message ) || cfg.failed );
					}

					password.value = '';
					becomeMember( box, answer, cfg, body.data.name || '' );
					// The nonce on the page was the signed-out visitor's: the signed-in one needs their own to send.
					refreshToken( form, true );

					if ( cfg.fill ) {
						fillDetails( form, cfg, body.data.details || {} );
					}
				} )
				.catch( ( error ) => {
					say( ( error && error.message ) || cfg.failed, true );
					button.disabled = false;
					button.removeAttribute( 'aria-busy' );
				} );
		};

		button.addEventListener( 'click', send );
		[ login, password ].forEach( ( input ) => input.addEventListener( 'keydown', ( event ) => {
			// Enter signs in rather than sending the whole form.
			if ( 'Enter' === event.key ) {
				event.preventDefault();
				send();
			}
		} ) );
	}

	/**
	 * The tabs give way to "You are signed in as …", and the answer becomes "member".
	 *
	 * @param {Element}      box    The Account field's box.
	 * @param {Element|null} answer The hidden answer.
	 * @param {Object}       cfg    The field's settings.
	 * @param {string}       name   The visitor's name.
	 */
	function becomeMember( box, answer, cfg, name ) {
		box.querySelectorAll( '.rfb-account-tabs, [data-rfb-account-panel]' ).forEach( ( el ) => el.remove() );

		const note = document.createElement( 'p' );

		note.className = 'rfb-account-member';
		note.setAttribute( 'role', 'status' );
		note.textContent = String( cfg.member || '' ).replace( '{name}', name );
		box.appendChild( note );
		box.classList.add( 'is-member' );

		if ( answer ) {
			answer.value = 'member';
			answer.dispatchEvent( new Event( 'change', { bubbles: true } ) );
		}

		box.closest( '.rfb-field' )?.querySelector( '.rfb-error' )?.remove();
	}

	/**
	 * A key as Schema::key makes it ("First Name *" becomes first_name).
	 *
	 * @param {string} text Any words.
	 * @return {string} The key.
	 */
	function toKey( text ) {
		let key = String( text || '' ).toLowerCase().trim().replace( /[^a-z0-9_]+/g, '_' ).replace( /^_+|_+$/g, '' );

		if ( key && ! /^[a-z]/.test( key ) ) {
			key = 'f_' + key;
		}

		return key.slice( 0, 40 );
	}

	// An Address's boxes as details (mirrors Classes\Account::PART_ROLES).
	const PART_ROLES = { city: 'city', state: 'state', postcode: 'zip_code' };

	/**
	 * Which detail a field holds (mirrors Classes\Account::role_of): by type, else a Text field by key or label.
	 *
	 * @param {Element} field A field's box.
	 * @param {Object}  roles Detail => the keys that name it.
	 * @return {string} The detail, "name" or ''.
	 */
	function detailOf( field, roles ) {
		const part = field.querySelector( '[data-rfb-addr-part]' );

		if ( part ) {
			return PART_ROLES[ part.dataset.rfbAddrPart ] || '';
		}

		const type = field.dataset.rfbType;

		if ( [ 'email', 'phone', 'address', 'name' ].includes( type ) ) {
			return type;
		}

		if ( 'text' !== type ) {
			return '';
		}

		const named = ( text ) => Object.keys( roles ).find( ( role ) => roles[ role ].includes( toKey( text ) ) ) || '';
		const label = field.querySelector( '.rfb-label' );

		return named( field.dataset.rfbKey ) || ( label ? named( label.textContent.replace( /\*/g, '' ) ) : '' );
	}

	/**
	 * Puts the visitor's details in the form's detail fields (the first of each, not those in a Repeater or a choice card)
	 * and, with Lock on, makes those boxes read only. A detail the account does not have leaves the box as it is.
	 *
	 * @param {Element} form    The form.
	 * @param {Object}  cfg     The Account field's settings (roles, lock).
	 * @param {Object}  details Detail => value.
	 */
	function fillDetails( form, cfg, details ) {
		const done = {};
		const put = ( input, value ) => {
			if ( ! input || ! value ) {
				return;
			}

			if ( input.value !== value ) {
				input.value = value;
				input.dispatchEvent( new Event( 'input', { bubbles: true } ) );
				input.dispatchEvent( new Event( 'change', { bubbles: true } ) );
			}

			if ( cfg.lock ) {
				input.readOnly = true;
				input.classList.add( 'is-rfb-locked' );
				input.setAttribute( 'aria-readonly', 'true' );
			}
		};

		form.querySelectorAll( '.rfb-field[data-rfb-type]' ).forEach( ( field ) => {
			if ( field.parentElement?.closest( '[data-rfb-type="repeater"], [data-rfb-type="card"]' ) ) {
				return;
			}

			const role = detailOf( field, cfg.roles || {} );

			if ( ! role || done[ role ] ) {
				return;
			}

			done[ role ] = true;

			if ( 'name' === role ) {
				put( field.querySelector( 'input[name$="[first]"]' ), details.firstname );
				put( field.querySelector( 'input[name$="[last]"]' ), details.lastname );
				return;
			}

			put( field.querySelector( 'input[type="tel"], input[type="email"], input.rfb-input:not([type="hidden"]), textarea' ), details[ role ] );
		} );
	}

	// ---------------------------------------------------------------- address (0.123.0)

	const foldAddress = ( text ) => String( text ).toLowerCase().replace( /[\s,|]+/g, ' ' ).trim();

	// The parts an Address can fill beside itself (0.165.0, mirrors Classes\Address::PARTS).
	const ADDRESS_PARTS = [ 'city', 'state', 'postcode', 'country' ];

	/**
	 * A line of the owner's list split into its parts (mirrors Classes\Address::split_line): "Street | City | State |
	 * Zip | Country"; a line without "|" is all street.
	 *
	 * @param {string} line The line.
	 * @return {Object} street, city, state, postcode, country.
	 */
	function splitAddress( line ) {
		const cells = String( line ).split( '|' ).map( ( cell ) => cell.trim() );
		const parts = { street: cells.shift() || '' };

		ADDRESS_PARTS.forEach( ( part, i ) => {
			parts[ part ] = cells[ i ] || '';
		} );

		return parts;
	}

	/**
	 * A line as visitors read it: "|" between parts shows as ", ".
	 *
	 * @param {string} line The line.
	 * @return {string} The words shown.
	 */
	const addressLabel = ( line ) => String( line ).split( '|' ).map( ( cell ) => cell.trim() ).filter( Boolean ).join( ', ' );

	/**
	 * The addresses that match what was typed, best first (mirrors Classes\Address::search): every word typed starts a
	 * word of the address; those that start with what was typed come first, then shorter ones.
	 *
	 * @param {string[]} lines The addresses.
	 * @param {string}   typed What was typed.
	 * @param {number}   max   How many to give.
	 * @return {string[]} The matches.
	 */
	function searchAddresses( lines, typed, max ) {
		const folded = foldAddress( typed );

		if ( ! folded ) {
			return [];
		}

		const words = folded.split( ' ' );

		return lines
			.map( ( line ) => [ foldAddress( line ), line ] )
			.filter( ( [ f ] ) => words.every( ( word ) => ( ' ' + f ).includes( ' ' + word ) ) )
			.map( ( [ f, line ] ) => [ f.startsWith( folded ) ? 0 : 1, line.length, line ] )
			.sort( ( a, b ) => a[ 0 ] - b[ 0 ] || a[ 1 ] - b[ 1 ] || ( a[ 2 ] < b[ 2 ] ? -1 : ( a[ 2 ] > b[ 2 ] ? 1 : 0 ) ) )
			.slice( 0, Math.max( 1, max ) )
			.map( ( item ) => item[ 2 ] );
	}

	/**
	 * An Address box: a combobox whose list shows the matching addresses as the visitor types (from the list sent with
	 * the page, or asked of this site for a long list). Arrow keys move, Enter or a click picks, Escape closes.
	 *
	 * @param {HTMLElement} box The .rfb-address wrapper.
	 */
	function initAddress( box ) {
		const input = box.querySelector( 'input' );
		const list = box.querySelector( '.rfb-address-list' );
		let cfg = {};

		try {
			cfg = JSON.parse( box.dataset.rfbAddress || '{}' );
		} catch ( e ) {}

		if ( ! input || ! list ) {
			return;
		}

		const min = Math.max( 1, Number( cfg.min ) || 2 );
		const max = Number( cfg.max ) || 8;
		// City, State and Zip boxes (0.165.0): in the widget's own group, else the form's boxes with their keys.
		const group = box.closest( '.rfb-addr-group' );
		const partBox = ( part ) => {
			const key = cfg.parts && cfg.parts[ part ];
			const home = group || box.closest( 'form' ) || document;

			return ( group && group.querySelector( `input[data-rfb-addr-part="${ part }"]` ) ) ||
				( key ? home.querySelector( `[data-rfb-key="${ CSS.escape( key ) }"] input` ) : null );
		};
		const split = !! group || !! ( cfg.parts && Object.keys( cfg.parts ).length );
		let items = [];
		let places = [];
		let active = -1;
		let timer = 0;
		let asked = 0;

		const open = ( on ) => {
			list.hidden = ! on;
			input.setAttribute( 'aria-expanded', on ? 'true' : 'false' );

			if ( ! on ) {
				input.removeAttribute( 'aria-activedescendant' );
				active = -1;
			}
		};

		const mark = ( index ) => {
			const options = list.querySelectorAll( '.rfb-address-option' );

			active = index;
			options.forEach( ( option, i ) => option.classList.toggle( 'is-active', i === index ) );

			if ( options[ index ] ) {
				input.setAttribute( 'aria-activedescendant', options[ index ].id );
				options[ index ].scrollIntoView( { block: 'nearest' } );
			} else {
				input.removeAttribute( 'aria-activedescendant' );
			}
		};

		const show = ( found, typed, parts ) => {
			items = found;
			places = Array.isArray( parts ) ? parts : [];
			list.textContent = '';

			found.forEach( ( text, i ) => {
				const option = document.createElement( 'li' );

				option.className = 'rfb-address-option';
				option.id = list.id + '-' + i;
				option.setAttribute( 'role', 'option' );
				option.textContent = addressLabel( text );
				list.appendChild( option );
			} );

			if ( ! found.length && typed && cfg.none ) {
				const empty = document.createElement( 'li' );

				empty.className = 'rfb-address-empty';
				empty.setAttribute( 'role', 'presentation' );
				empty.textContent = cfg.none;
				list.appendChild( empty );
			}

			open( !! found.length || ( !! typed && !! cfg.none ) );
			active = -1;
		};

		const pick = ( index ) => {
			if ( undefined === items[ index ] ) {
				return;
			}

			const place = places[ index ] || splitAddress( items[ index ] );

			// With City, State and Zip boxes the box keeps the street and each box its part (0.165.0).
			input.value = split && place.street ? place.street : addressLabel( items[ index ] );
			input.setCustomValidity( '' );
			open( false );
			input.dispatchEvent( new Event( 'input', { bubbles: true } ) );
			input.dispatchEvent( new Event( 'change', { bubbles: true } ) );

			if ( split ) {
				ADDRESS_PARTS.forEach( ( part ) => {
					const target = partBox( part );

					if ( target ) {
						target.value = place[ part ] || '';
						target.setCustomValidity( '' );
						target.dispatchEvent( new Event( 'input', { bubbles: true } ) );
						target.dispatchEvent( new Event( 'change', { bubbles: true } ) );
					}
				} );
			}
		};

		const lookup = () => {
			const typed = input.value.trim();

			if ( typed.length < min ) {
				show( [], '' );
				return;
			}

			if ( Array.isArray( cfg.list ) ) {
				show( searchAddresses( cfg.list, typed, max ), typed );
				return;
			}

			if ( ! cfg.url || ! window.fetch ) {
				return;
			}

			const ticket = ++asked;

			clearTimeout( timer );
			timer = setTimeout( () => {
				fetch( cfg.url + '&q=' + encodeURIComponent( typed ), { credentials: 'same-origin' } )
					.then( ( r ) => r.json() )
					.then( ( r ) => {
						// Only the answer to what is in the box now.
						if ( ticket === asked && r && r.success ) {
							show( r.data.items || [], typed, r.data.places );
						}
					} )
					.catch( () => {} );
			}, 160 );
		};

		input.addEventListener( 'input', ( event ) => {
			if ( event.isTrusted ) {
				input.setCustomValidity( '' );
				lookup();
			}
		} );
		input.addEventListener( 'focus', () => input.value.trim().length >= min && lookup() );
		input.addEventListener( 'keydown', ( event ) => {
			const count = list.querySelectorAll( '.rfb-address-option' ).length;

			if ( 'ArrowDown' === event.key || 'ArrowUp' === event.key ) {
				event.preventDefault();

				if ( list.hidden ) {
					lookup();
					return;
				}

				if ( count ) {
					mark( ( active + ( 'ArrowDown' === event.key ? 1 : count - 1 ) + ( active < 0 && 'ArrowUp' === event.key ? 1 : 0 ) ) % count );
				}
			} else if ( 'Enter' === event.key && ! list.hidden && active >= 0 ) {
				event.preventDefault();
				pick( active );
			} else if ( 'Escape' === event.key && ! list.hidden ) {
				event.preventDefault();
				open( false );
			}
		} );
		// mousedown keeps the focus in the box, so the list does not close before the click lands.
		list.addEventListener( 'mousedown', ( event ) => event.preventDefault() );
		list.addEventListener( 'click', ( event ) => {
			const option = event.target.closest( '.rfb-address-option' );

			if ( option ) {
				pick( Array.prototype.indexOf.call( list.children, option ) );
			}
		} );
		input.addEventListener( 'blur', () => {
			open( false );

			// "Only addresses from the list": the browser says so before sending (the server checks again).
			const typed = foldAddress( input.value );
			const known = ( cfg.list || items ).some( ( line, i ) => foldAddress( line ) === typed || ( split && foldAddress( ( places[ i ] && ! cfg.list ? places[ i ] : splitAddress( line ) ).street ) === typed ) );

			if ( cfg.strict && typed && ! known ) {
				input.setCustomValidity( cfg.strict );
			}
		} );

		// The editor keeps the list open under the box while it is styled (Style > Suggestions).
		if ( box.closest( '.rfb-address-preview' ) && Array.isArray( cfg.list ) ) {
			show( cfg.list.slice( 0, max ), '' );
			list.querySelector( '.rfb-address-option' )?.classList.add( 'is-active' );
			input.addEventListener( 'blur', () => show( cfg.list.slice( 0, max ), '' ) );
		} else if ( box.closest( '.rfb-address-preview' ) && cfg.hint ) {
			// Real addresses: the editor shows how to try them (typing asks the lookup as on the site).
			const hint = () => {
				list.textContent = '';
				const li = document.createElement( 'li' );
				li.className = 'rfb-address-empty';
				li.textContent = cfg.hint;
				list.appendChild( li );
				open( true );
			};

			hint();
			input.addEventListener( 'blur', () => setTimeout( () => ! input.value.trim() && hint(), 0 ) );
		}
	}

	/** Closed weekdays and opening hours of a date or time box (min, max and step are the browser's own). */
	function initWhen( input, form ) {
		const i18n = form.dataset.rfbI18n ? JSON.parse( form.dataset.rfbI18n ) : {};
		const closed = ( input.dataset.rfbClosed || '' ).split( ',' ).filter( ( d ) => '' !== d ).map( Number );
		const hours = ( input.dataset.rfbHours || '' ).split( '-' );
		const check = () => {
			const value = input.value;
			let message = '';

			if ( value && closed.length && /^\d{4}-\d{2}-\d{2}/.test( value ) ) {
				const day = new Date( value.slice( 0, 10 ) + 'T12:00:00Z' ).getUTCDay();

				message = closed.includes( day ) ? ( i18n.closedDay || 'That day is not available.' ) : '';
			}

			const time = 'time' === input.type || 'time' === input.dataset.rfbPicker ? value : value.slice( 11, 16 );

			if ( ! message && time && 2 === hours.length && ( time < hours[ 0 ] || time > hours[ 1 ] ) ) {
				message = sprintf( i18n.hours || 'Choose a time between %1$s and %2$s.', hours[ 0 ], hours[ 1 ] );
			}

			input.setCustomValidity( message );
		};

		input.addEventListener( 'input', check );
		input.addEventListener( 'change', check );
		check();
	}

	// ---------------------------------------------------------------- page caches

	/**
	 * A page cache (LiteSpeed and the like) can serve the form for days, while its security token lasts a day: when the
	 * page is older than a few minutes, swap in a fresh token before the visitor sends it. The submit waits for it.
	 *
	 * @param {Element} form
	 * @param {boolean} force Also when the page is new (0.166.0: after signing in, the nonce must be the signed-in visitor's).
	 */
	function refreshToken( form, force ) {
		const url = form.dataset.rfbTokenUrl;
		const issued = Number( form.dataset.rfbIssued ) || 0;

		if ( ! url || ! window.fetch || ( ! force && Math.abs( ( Date.now() / 1000 ) - issued ) < 300 ) ) {
			return;
		}

		form.rfbTokenReady = window.fetch( url, { credentials: 'same-origin', cache: 'no-store' } )
			.then( ( response ) => response.json() )
			.then( ( body ) => {
				if ( body && body.success && body.data ) {
					const nonce = form.querySelector( 'input[name="_rfb_nonce"]' );
					const time = form.querySelector( 'input[name="rfb_t"]' );

					if ( nonce ) {
						nonce.value = body.data.nonce;
					}

					if ( time ) {
						time.value = body.data.t;
					}

					form.dataset.rfbIssued = String( body.data.issued );
				}
			} )
			.catch( () => {} )
			.then( () => {
				form.rfbTokenReady = null;
			} );

		// Sent before the fresh token arrived: wait for it, then send.
		form.addEventListener( 'submit', ( event ) => {
			if ( form.rfbTokenReady && ! event.defaultPrevented ) {
				event.preventDefault();
				form.rfbTokenReady.then( () => form.requestSubmit ? form.requestSubmit( event.submitter || undefined ) : form.submit() );
			}
		} );
	}

	// ---------------------------------------------------------------- boot

	/**
	 * Sets up the fields in a form, or in a row its visitor just added (0.200.0: before, a new row got its amounts only,
	 * so its calendar, country list, signature pad and buttons were dead).
	 *
	 * @param {Element}         root The form or the row.
	 * @param {HTMLFormElement} form
	 */
	function setUp( root, form ) {
		const i18n = formTexts( form );

		root.querySelectorAll( 'input[type=file][data-rfb-max-size]' ).forEach( initFile );
		root.querySelectorAll( '[data-rfb-signature]' ).forEach( initSignature );
		root.querySelectorAll( 'input[data-rfb-amount]' ).forEach( ( input ) => initAmount( input, form ) );
		root.querySelectorAll( '[data-rfb-accordion]' ).forEach( initAccordion );
		root.querySelectorAll( '[data-rfb-tabs]' ).forEach( initTabs );
		root.querySelectorAll( '.rfb-cards' ).forEach( initCards );
		root.querySelectorAll( '[data-rfb-need-one], [data-rfb-picks]' ).forEach( ( set ) => initNeedOne( set, form ) );
		root.querySelectorAll( '[data-rfb-type=phone] input[type=tel]:not([data-rfb-phone])' ).forEach( ( input ) => initPlainPhone( input, i18n ) );
		enhance( root );
		root.querySelectorAll( 'input[data-rfb-closed], input[data-rfb-hours]' ).forEach( ( input ) => initWhen( input, form ) );
	}

	/** While the form is on its way (0.200.0): its buttons rest and Submit turns, so a second press sends nothing. */
	function sending( form, on ) {
		form.rfbSending = on;
		form.classList.toggle( 'is-sending', on );
		form.querySelectorAll( '.rfb-submit, .rfb-back, button[type=submit]' ).forEach( ( button ) => {
			button.toggleAttribute( 'aria-disabled', on );
			button.classList.toggle( 'is-sending', on && ! button.matches( '.rfb-back' ) );
		} );
	}

	function init( form ) {
		if ( form.rfbReady ) {
			return;
		}

		form.rfbReady = true;
		refreshToken( form );
		form.querySelectorAll( '.rfb-repeater' ).forEach( ( repeater ) => initRepeater( repeater, form ) );
		initKeep( form );
		setUp( form, form );

		const update = () => {
			applyConditions( form );
			applyUnitPrices( form );
			applyTotals( form );
			applySummary( form );
			applyItemization( form );
			form.querySelectorAll( '[data-rfb-picks]' ).forEach( ( set ) => set.rfbHold && set.rfbHold() );
			form.dispatchEvent( new Event( 'rfb-updated' ) );
		};

		form.addEventListener( 'input', update );
		form.addEventListener( 'change', update );
		form.addEventListener( 'input', ( event ) => recheck( event.target ) );
		form.addEventListener( 'change', ( event ) => recheck( event.target ) );
		form.rfbUpdate = update;
		update();
		initSteps( form );

		// Browsers do not validate with novalidate; give the visitor the native hints on submit instead.
		form.addEventListener( 'submit', ( event ) => {
			if ( event.defaultPrevented ) {
				return;
			}

			const bad = problems( form );

			if ( bad.length ) {
				event.preventDefault();
				tell( bad );
				return;
			}

			if ( form.rfbSending ) {
				event.preventDefault();
				return;
			}

			sending( form, true );

			if ( form.rfbSent ) {
				form.rfbSent();
			}

			// The page did not change after all (a lost connection): it can be sent again.
			window.setTimeout( () => sending( form, false ), 45000 );
		} );
		// Back to this page with the browser's Back button.
		window.addEventListener( 'pageshow', ( event ) => event.persisted && sending( form, false ) );
	}

	const boot = () => {
		document.querySelectorAll( '[data-rfb-form]' ).forEach( init );
		// The editor's preview draws fields one widget at a time and outside a form: enhance each as it is drawn.
		document.querySelectorAll( '.rfb-field' ).forEach( ( field ) => enhance( field ) );
	};

	// ---------------------------------------------------------------- the editor's preview (0.122.0)

	/** Form settings > Currency as it is in the editor now, saved or not; null outside a Form page. */
	function editorMoney() {
		const model = window.refraction && window.refraction.settings && window.refraction.settings.page && window.refraction.settings.page.model;
		const a = model ? model.attributes : null;

		if ( ! a || ! ( 'rfb_currency_symbol' in a ) ) {
			return null;
		}

		const d = ',' === a.rfb_decimal_sep ? ',' : '.';
		let t = [ ',', '.', ' ', '' ].includes( a.rfb_thousands_sep ) ? a.rfb_thousands_sep : ',';

		if ( t === d ) {
			t = '.' === d ? ',' : '.';
		}

		const n = Number( a.rfb_decimals );

		return { symbol: String( a.rfb_currency_symbol || '' ).slice( 0, 6 ), after: 'after' === a.rfb_currency_position, t, d, n: Number.isFinite( n ) ? Math.max( 0, Math.min( 4, Math.round( n ) ) ) : 2 };
	}

	/**
	 * The preview draws each field on its own, from the saved Form settings: write the amounts again in the currency
	 * set now, so a changed symbol, position or separator shows at once (fields with their own currency keep their
	 * symbol), and work the totals out over the whole page as the site does.
	 */
	function refreshEditor() {
		const m = editorMoney();
		const root = document.body;

		applyUnitPrices( root );

		if ( m ) {
			const money = { t: m.t, d: m.d, n: m.n };

			root.querySelectorAll( '.rfb-amount-symbol[data-rfb-cur]' ).forEach( ( symbol ) => {
				const box = symbol.parentElement;

				symbol.textContent = m.symbol;
				symbol.hidden = '' === m.symbol;
				box.classList.toggle( 'is-after', m.after );

				if ( m.after ) {
					box.insertBefore( symbol, box.querySelector( '.rfb-amount-per' ) );
				} else {
					box.insertBefore( symbol, box.firstChild );
				}
			} );

			root.querySelectorAll( '[data-rfb-total]' ).forEach( ( out ) => {
				try {
					const total = JSON.parse( out.dataset.rfbTotal );

					total.money = money;

					if ( out.hasAttribute( 'data-rfb-cur' ) ) {
						total.symbol = m.symbol;
						total.after = m.after;
					}

					out.dataset.rfbTotal = JSON.stringify( total );
				} catch ( e ) {}
			} );

			root.querySelectorAll( '[data-rfb-itemization][data-rfb-cur]' ).forEach( ( box ) => {
				try {
					const conf = JSON.parse( box.dataset.rfbItemization );

					Object.assign( conf, { money, symbol: m.symbol, after: m.after } );
					box.dataset.rfbItemization = JSON.stringify( conf );
				} catch ( e ) {}
			} );

			root.querySelectorAll( '.rfb-opt-price[data-rfb-cur], .rfb-price-amount[data-rfb-cur]' ).forEach( ( price ) => {
				price.textContent = formatMoney( Number( price.dataset.rfbPrice ) || 0, money, { symbol: m.symbol, after: m.after } );
			} );
		}

		// Conditions are left alone: every field stays in view while it is being edited.
		applyTotals( root );
		applyItemization( root, true );
		previewSwaps( root );
	}

	/** Where each widget's changing parts are (mirrors Classes\Answer_Text::widgets()). */
	const SWAP_PARTS = {
		heading: { text: '.refraction-heading-title' },
		'text-editor': { text: '.refraction-text-editor' },
		button: { text: '.refraction-button-text' },
		alert: { text: '.refraction-alert-title', text2: '.refraction-alert-description' },
		'icon-box': { text: '.refraction-icon-box-title', text2: '.refraction-icon-box-description' },
		'image-box': { text: '.refraction-image-box-title', text2: '.refraction-image-box-description' },
		'icon-list': { text: '.refraction-icon-list-text', icon: '.refraction-icon-list-icon' },
		image: { image: 'img' },
		icon: { icon: '.refraction-icon' },
		'rfb-price': { price: '.rfb-price-amount' },
		'rfb-field-currency': { amount: 'input[data-rfb-amount]' },
	};

	/**
	 * Edit Mode (0.125.0): a widget with "Changes with the answers" shows the row chosen in "Show in the editor", read
	 * from its settings as they are now (these widgets draw their preview in the editor itself).
	 *
	 * @param {Element} root The preview's page.
	 */
	function previewSwaps( root ) {
		const editor = window.refraction;

		if ( ! editor || ! editor.getContainer ) {
			return;
		}

		root.querySelectorAll( '.refraction-widget[data-id]' ).forEach( ( widget ) => {
			const container = editor.getContainer( widget.dataset.id );
			const settings = container && container.settings;
			const parts = SWAP_PARTS[ container && container.model ? container.model.get( 'widgetType' ) : '' ];

			if ( ! settings || ! parts || ! settings.get( 'rfb_swap_rows' ) ) {
				return;
			}

			const list = settings.get( 'rfb_swap_rows' );
			const type = container.model.get( 'widgetType' );
			const money = editorMoney();
			const bold = ( text ) => String( text ).replace( /&/g, '&amp;' ).replace( /</g, '&lt;' ).replace( /\*\*(.+?)\*\*/g, '<strong>$1</strong>' );
			const iconHtml = ( icon ) => {
				const html = icon && icon.value && editor.helpers && editor.helpers.renderIcon ? editor.helpers.renderIcon( container.view, icon, { 'aria-hidden': true }, 'i' ) : '';

				return 'string' === typeof html ? html : '';
			};
			const rows = ( list.toJSON ? list.toJSON() : list ).map( ( raw ) => ( {
				item: 'icon-list' === type && 'item' === raw.mode ? Math.max( 1, Number( raw.item ) || 1 ) : 0,
				items: 'icon-list' === type && 'item' !== raw.mode && Array.isArray( raw.items ) ? raw.items.filter( ( i ) => i && String( i.text || '' ).trim() ).map( ( i ) => ( { html: bold( i.text ), icon: iconHtml( i.icon ) } ) ) : [],
				cond: [ raw.field, raw.op, raw.value, raw.logic, raw.field2, raw.op2, raw.value2 ].join( '|' ),
				set: Object.keys( parts ).filter( ( name ) => 'icon-list' !== type || 'item' === raw.mode ).map( ( name ) => {
					const value = raw[ name ];

					if ( 'price' === name || 'amount' === name ) {
						if ( '' === String( value ?? '' ).trim() || Number.isNaN( Number( value ) ) ) {
							return null;
						}

						const cfg = money ? { t: money.t, d: money.d, n: money.n } : { t: ',', d: '.', n: 2 };

						return 'amount' === name ? { sel: parts[ name ], value: formatMoney( Number( value ), cfg, {} ) } : { sel: parts[ name ], html: formatMoney( Number( value ), cfg, money ? { symbol: money.symbol, after: money.after } : {} ) };
					}

					if ( 'image' === name ) {
						return value && value.url ? { sel: parts[ name ], src: value.url, srcset: '', alt: '' } : null;
					}

					if ( 'icon' === name ) {
						const html = value && value.value && editor.helpers && editor.helpers.renderIcon ? editor.helpers.renderIcon( container.view, value, { 'aria-hidden': true }, 'i' ) : '';

						return 'string' === typeof html && html ? { sel: parts[ name ], html } : null;
					}

					return value && String( value ).trim() ? { sel: parts[ name ], html: 'text-editor' === type ? String( value ) : bold( value ).replace( /\n/g, '<br>' ) } : null;
				} ).filter( Boolean ),
			} ) );
			const picked = rows[ ( Number( settings.get( 'rfb_swap_preview' ) ) || 0 ) - 1 ] || null;

			// The row to show, and for an Icon List's new list the rows with the same condition (the items it would have).
			applySwaps( widget, { type, rows }, ( r ) => r === picked || ( !! picked && 'icon-list' === type && ! picked.item && ! r.item && r.cond === picked.cond ) );
		} );
	}

	let editorTimer = 0;
	const queueEditorRefresh = () => {
		clearTimeout( editorTimer );
		editorTimer = setTimeout( refreshEditor, 30 );
	};

	const editorHooks = () => {
		const hooks = window.refractionFrontend && window.refractionFrontend.hooks;

		if ( hooks && window.refractionFrontend.isEditMode && window.refractionFrontend.isEditMode() ) {
			hooks.addAction( 'frontend/element_ready/global', ( $scope ) => {
				if ( $scope[ 0 ] ) {
					enhance( $scope[ 0 ] );
				}

				queueEditorRefresh();
			} );

			const model = window.refraction && window.refraction.settings && window.refraction.settings.page && window.refraction.settings.page.model;

			if ( model && model.on ) {
				model.on( 'change', queueEditorRefresh );
			}

			document.addEventListener( 'input', queueEditorRefresh );
			document.addEventListener( 'change', queueEditorRefresh );
		}
	};

	if ( window.refractionFrontend && window.refractionFrontend.hooks ) {
		editorHooks();
	} else {
		window.addEventListener( 'refraction/frontend/init', editorHooks );
	}

	// After sending (0.147.0): Copy puts the reference on the clipboard and says so for a moment.
	document.addEventListener( 'click', ( event ) => {
		const button = event.target.closest && event.target.closest( '[data-rfb-copy]' );

		if ( ! button ) {
			return;
		}

		const done = () => {
			const text = button.textContent;

			button.textContent = button.dataset.rfbCopied || 'Copied';
			button.classList.add( 'is-copied' );
			window.setTimeout( () => {
				button.textContent = text;
				button.classList.remove( 'is-copied' );
			}, 1800 );
		};

		if ( navigator.clipboard && navigator.clipboard.writeText ) {
			navigator.clipboard.writeText( button.dataset.rfbCopy ).then( done, done );
		} else {
			const range = document.createRange();
			const number = button.parentElement.querySelector( '.rfb-reference' );

			if ( number ) {
				const selection = button.ownerDocument.defaultView.getSelection();

				range.selectNodeContents( number );
				selection.removeAllRanges();
				selection.addRange( range );
			}

			done();
		}
	} );

	// Optimisation plugins can load this script after the page is ready (deferred or delayed scripts).
	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', boot );
	} else {
		boot();
	}
}() );

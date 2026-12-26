/**
 * The element panel: what is set, readable at a glance.
 *
 * - Each tab counts the settings changed on it.
 * - "Find a setting" searches every setting of the element (all tabs) and jumps to it.
 * - A changed setting carries a mark by its name; a closed section says what is set in it ("Bottom 24 px",
 *   "3 changed").
 * - A per-screen setting shows a dot for every screen size with its own value; a click lists every size (own values
 *   in bold, the rest "from 768 px"), picks a size or resets one.
 * - Advanced (and Style) list the sections in use first; the others wait under "Add an effect" as a grid of chips.
 *
 * Everything is drawn over the panel's own controls stack after it renders (a MutationObserver), so the panel's
 * code is untouched.
 */
import { devices, current, shortName, settingName, iconOf } from './devices';
import { isChanged, format, hasValue, plain, globalOf, globalTitle } from './values';

const { __, sprintf, _n } = wp.i18n;

const SKIP = [ 'section', 'tab', 'tabs', 'heading', 'raw_html', 'divider', 'button', 'deprecated_notice', 'alert', 'notice', 'hidden' ];

let scheduled = 0;
let observer = null;
let boundSettings = null;
let popover = null;

// The panel page being edited, when it is an element's settings.
export function editorView() {
	let view;

	try {
		// The panel is not built yet in the first moments of the editor.
		const panel = refraction.getPanelView?.();

		if ( ! panel || 'editor' !== panel.getCurrentPageName?.() ) {
			return null;
		}

		view = panel.getCurrentPageView();
	} catch ( e ) {
		return null;
	}

	return view && view.model?.get?.( 'settings' ) && view.collection ? view : null;
}

function deviceOf( control ) {
	const r = control.responsive;

	return r ? ( r.max || r.min || 'desktop' ) : '';
}

function baseName( control ) {
	const d = deviceOf( control );

	return ! d || 'desktop' === d ? control.name : control.name.slice( 0, -( d.length + 1 ) );
}

function isActive( settings, control ) {
	try {
		return refraction.helpers.isActiveControl( control, settings.attributes, settings.controls );
	} catch ( e ) {
		return true;
	}
}

// All the element's settings that hold a value, desktop copies only for per-screen ones.
function valueControls( settings ) {
	return Object.values( settings.controls || {} ).filter( ( c ) => c.name && ! SKIP.includes( c.type ) && ( ! c.responsive || 'desktop' === deviceOf( c ) ) && ! c.popover?.end );
}

// Changed settings, counting a per-screen one as changed when any size has its own value.
function changedIn( settings, controls ) {
	return controls.filter( ( c ) => {
		if ( ! isActive( settings, c ) ) {
			return false;
		}

		if ( isChanged( settings, c ) ) {
			return true;
		}

		if ( ! c.responsive ) {
			return false;
		}

		// A size that starts with a value of its own (a widget's phone height) is changed only when it differs from that.
		return devices().filter( ( d ) => 'desktop' !== d.id ).some( ( d ) => {
			const own = settings.controls[ settingName( c.name, d.id ) ];

			return own ? isChanged( settings, own ) : hasValue( settings.get( settingName( c.name, d.id ) ) );
		} );
	} );
}

function el( tag, attrs = {}, ...children ) {
	const node = document.createElement( tag );

	Object.entries( attrs ).forEach( ( [ k, v ] ) => {
		if ( 'class' === k ) {
			node.className = v;
		} else if ( 'text' === k ) {
			node.textContent = v;
		} else if ( k.startsWith( 'on' ) ) {
			node.addEventListener( k.slice( 2 ), v );
		} else if ( null !== v && undefined !== v ) {
			node.setAttribute( k, v );
		}
	} );
	children.flat().filter( Boolean ).forEach( ( c ) => node.append( c ) );

	return node;
}

/* ---------- Tabs ---------- */

function drawTabCounts( view, settings ) {
	const all = valueControls( settings );

	view.el.querySelectorAll( '.refraction-panel-navigation-tab[data-tab]' ).forEach( ( tab ) => {
		const name = tab.dataset.tab;
		const n = changedIn( settings, all.filter( ( c ) => c.tab === name ) ).length;
		let badge = tab.querySelector( '.rf-er-count' );

		if ( ! n ) {
			badge?.remove();

			return;
		}

		if ( ! badge ) {
			badge = el( 'em', { class: 'rf-er-count' } );
			tab.append( badge );
		}

		badge.textContent = String( n );
		badge.setAttribute( 'aria-label', sprintf( /* Translators: %d: number of settings. */ _n( '%d setting changed', '%d settings changed', n, 'refraction' ), n ) );
	} );
}

/* ---------- Find a setting ---------- */

function drawFinder( view ) {
	if ( view.el.querySelector( '.rf-er-find' ) ) {
		return;
	}

	const nav = view.el.querySelector( '.refraction-panel-navigation' );

	if ( ! nav ) {
		return;
	}

	const input = el( 'input', { type: 'search', class: 'rf-er-find__input', placeholder: __( 'Find a setting', 'refraction' ), 'aria-label': __( 'Find a setting', 'refraction' ), autocomplete: 'off' } );
	const list = el( 'div', { class: 'rf-er-find__list', role: 'listbox', hidden: '' } );
	const box = el( 'div', { class: 'rf-er-find' }, el( 'i', { class: 'rficon-search', 'aria-hidden': 'true' } ), input, el( 'kbd', { text: '/' } ), list );
	let active = 0;

	const close = () => {
		list.hidden = true;
		list.textContent = '';
	};

	const render = () => {
		const q = input.value.trim().toLowerCase();
		const editing = editorView();

		list.textContent = '';
		active = 0;

		if ( ! q || ! editing ) {
			close();

			return;
		}

		const results = searchSettings( editing, q ).slice( 0, 8 );

		if ( ! results.length ) {
			list.append( el( 'div', { class: 'rf-er-find__empty', text: __( 'No setting by that name. Try another word.', 'refraction' ) } ) );
		}

		results.forEach( ( r, i ) => {
			list.append( el( 'button', {
				type: 'button',
				role: 'option',
				class: 'rf-er-find__item' + ( 0 === i ? ' is-active' : '' ),
				onmousedown: ( e ) => e.preventDefault(),
				onclick: () => {
					input.value = '';
					close();
					jumpTo( r.control.name );
				},
			}, el( 'span', { class: 'rf-er-find__label', text: r.label } ), el( 'span', { class: 'rf-er-find__where', text: r.where } ) ) );
		} );
		list.hidden = false;
	};

	input.addEventListener( 'input', render );
	input.addEventListener( 'blur', () => setTimeout( close, 120 ) );
	input.addEventListener( 'keydown', ( e ) => {
		const items = [ ...list.querySelectorAll( '.rf-er-find__item' ) ];

		if ( 'ArrowDown' === e.key || 'ArrowUp' === e.key ) {
			e.preventDefault();
			active = ( active + ( 'ArrowDown' === e.key ? 1 : -1 ) + items.length ) % Math.max( items.length, 1 );
			items.forEach( ( it, i ) => it.classList.toggle( 'is-active', i === active ) );
		} else if ( 'Enter' === e.key && items[ active ] ) {
			e.preventDefault();
			items[ active ].click();
		} else if ( 'Escape' === e.key ) {
			input.value = '';
			close();
			input.blur();
		}
	} );

	nav.after( box );
}

// Settings of the element whose name (or section's name) holds the words.
export function searchSettings( view, q ) {
	const settings = view.model.get( 'settings' );
	const controls = settings.controls || {};
	const tabs = refraction.config.controls?.tabs || {};
	const tabTitle = ( t ) => ( view.el.querySelector( `.refraction-panel-navigation-tab[data-tab="${ t }"]` )?.textContent || tabs[ t ] || t ).trim().replace( /\d+$/, '' );
	const words = q.split( /\s+/ );

	return valueControls( settings )
		.filter( ( c ) => c.label && isActive( settings, c ) )
		.map( ( c ) => {
			const label = String( c.label ).replace( /<[^>]*>/g, '' );
			const section = controls[ c.section ]?.label || '';
			const hay = ( label + ' ' + section ).toLowerCase();

			if ( ! words.every( ( w ) => hay.includes( w ) ) ) {
				return null;
			}

			const lower = label.toLowerCase();
			let score = 2;

			if ( lower.startsWith( q ) ) {
				score = 0;
			} else if ( lower.includes( q ) ) {
				score = 1;
			}

			return { control: c, label, where: [ tabTitle( c.tab ), section ].filter( Boolean ).join( ' › ' ), score };
		} )
		.filter( Boolean )
		.sort( ( a, b ) => a.score - b.score );
}

// Open the setting's tab and section, scroll to it and flash it.
export function jumpTo( name ) {
	const view = editorView();

	if ( ! view ) {
		return;
	}

	const control = view.model.get( 'settings' ).controls[ name ];

	if ( ! control ) {
		return;
	}

	const tabButton = view.el.querySelector( `.refraction-panel-navigation-tab[data-tab="${ control.tab }"]` );

	if ( tabButton && view.activeTab !== control.tab ) {
		tabButton.click();
	}

	// A tab switch draws a new panel page: open the section on the page shown after it.
	setTimeout( () => {
		const shown = editorView();

		if ( ! shown ) {
			return;
		}

		shown.activateSection( control.section );
		shown._renderChildren();
		reveal( shown, control, name );
	}, 60 );
}

function reveal( view, control, name ) {
	// A per-screen setting is drawn under the copy for the size being edited.
	const d = current();
	view.showGroupOf?.( name );

	const target = control.responsive && 'desktop' !== d ? view.getControlViewByName( settingName( name, d ) ) || view.getControlViewByName( name ) : view.getControlViewByName( name );
	let node = target?.el;

	if ( node && ! node.offsetParent ) {
		// Inside a closed popover (Typography and the like): point at its toggle.
		const models = view.collection.models;
		const at = models.indexOf( target.model );

		for ( let i = at; i >= 0; i-- ) {
			if ( models[ i ].get( 'popover' )?.start ) {
				node = view.getControlViewByModel( models[ i ] )?.el || node;
				break;
			}
		}
	}

	if ( node ) {
		node.scrollIntoView( { block: 'center' } );
		node.classList.remove( 'rf-er-flash' );
		void node.offsetWidth;
		node.classList.add( 'rf-er-flash' );
		node.querySelector( 'input, select, textarea, [contenteditable]' )?.focus( { preventScroll: true } );
	}
}

/* ---------- Controls: changed mark, section summary, per-screen dots ---------- */

function drawControls( view, settings ) {
	const all = valueControls( settings );
	const firstSection = view.collection.find( ( m ) => 'section' === m.get( 'type' ) && m.get( 'tab' ) === view.activeTab );
	const effectsTab = 'advanced' === view.activeTab;
	let idle = 0;

	view.children.each( ( child ) => {
		const model = child.model;
		const control = settings.controls[ model.get( 'name' ) ] || model.attributes;
		const node = child.el;

		if ( 'section' === model.get( 'type' ) ) {
			const inside = changedIn( settings, all.filter( ( c ) => c.section === control.name ) );
			const heading = node.querySelector( '.refraction-panel-heading' );
			let sum = node.querySelector( '.rf-er-sum' );

			node.classList.toggle( 'rf-er-has-changes', inside.length > 0 );

			if ( heading ) {
				if ( ! sum ) {
					sum = el( 'span', { class: 'rf-er-sum' } );
					heading.append( sum );
				}

				sum.textContent = summary( settings, inside );
			}

			// Effects not in use wait under "Add an effect"; the first section of the tab always stays on top.
			const isIdle = effectsTab && ! inside.length && ! node.classList.contains( 'e-open' ) && model !== firstSection;

			node.classList.toggle( 'rf-er-fx-idle', isIdle );
			idle += isIdle ? 1 : 0;

			return;
		}

		if ( SKIP.includes( control.type ) ) {
			return;
		}

		const responsive = !! model.get( 'responsive' );
		const base = responsive ? settings.controls[ baseName( model.attributes ) ] || control : control;

		node.classList.toggle( 'rf-er-changed', isActive( settings, base ) && ( isChanged( settings, control ) || ( responsive && changedIn( settings, [ base ] ).length > 0 ) ) );

		if ( responsive && ! model.get( 'popover' )?.start ) {
			drawDots( node, settings, base, view.getOption( 'editedElementView' ).getContainer() );
		}
	} );

	drawFxHead( view, idle );
}

// The words of every colour, font, shadow and stroke field shown, in an element's settings and in Site Settings, rows of a
// list included.
function drawValues( view ) {
	view.children?.each( ( child ) => {
		const type = child.model?.get( 'type' );
		const settings = child.container?.settings;

		// A Global Colors row writes its colour's hex itself.
		if ( settings && ( 'popover_toggle' === type || ( 'color' === type && ! child.el.closest( '.refraction-control-type-global-style-repeater' ) ) ) ) {
			drawValue( child.el, settings, child.model.attributes );
		}

		if ( child.children ) {
			drawValues( child );
		}
	} );
}

// The panel page of Site Settings, or of a page's, header's or popup's own settings, when it is the one shown.
function settingsView() {
	try {
		const panel = refraction.getPanelView();
		const page = panel.getCurrentPageView();

		return {
			kit_settings: page.content?.currentView,
			page_settings: page,
		}[ panel.getCurrentPageName() ] || null;
	} catch ( e ) {
		return null;
	}
}

// The screen size of every per-screen setting there: it can be told apart and switched as on an element.
function drawSettingsDots( view ) {
	view.children?.each( ( child ) => {
		const settings = child.container?.settings;
		const model = child.model;

		if ( settings && model.get( 'responsive' ) && ! model.get( 'popover' )?.start && ! SKIP.includes( model.get( 'type' ) ) ) {
			drawDots( child.el, settings, settings.controls[ baseName( model.attributes ) ] || model.attributes, child.container );
		}
	} );
}

// Redraws when a setting changes.
function bind( settings ) {
	if ( settings && boundSettings !== settings ) {
		boundSettings?.off( 'change', schedule );
		boundSettings = settings;
		settings.on( 'change', schedule );
		closeSizes();
	}
}

// What a colour or a font / shadow / stroke setting holds, written in its field (the stylesheet shows data-rf-val).
function drawValue( node, settings, control ) {
	const isColor = 'color' === control.type;
	const field = node.querySelector( isColor ? '.refraction-control-input-wrapper' : '.refraction-control-popover-toggle-toggle-label' );

	if ( ! field ) {
		return;
	}

	let text = isColor ? format( settings, control ) : popoverWords( settings, control );

	// Nothing of its own, and a site colour or font by default (the globe is lit): that one's name.
	if ( ! text && control.global?.default && node.querySelector( '.e-global__popover-toggle--active' ) ) {
		text = globalTitle( control.global.default );
	}

	field.dataset.rfVal = text || ( isColor ? __( 'None', 'refraction' ) : __( 'Default', 'refraction' ) );
	// The whole of it, where the field is too narrow.
	field.title = text;
	field.toggleAttribute( isColor ? 'data-rf-empty' : 'data-rf-set', isColor ? ! text : !! text );
}

// "46 px, 600" for a typography setting; "Custom" for the others once they are set.
function popoverWords( settings, control ) {
	const own = format( settings, control );

	if ( ! own || globalOf( settings, control.name ) || ! control.name.endsWith( '_typography' ) ) {
		return own;
	}

	const prefix = control.name.slice( 0, -'typography'.length );
	const parts = [ 'font_family', 'font_size', 'font_weight' ].map( ( key ) => {
		const part = settings.controls[ prefix + key ];

		if ( ! part ) {
			return '';
		}

		// The weight's number is enough here ("600", not "600 (Semi Bold)").
		return 'font_weight' === key ? String( settings.get( prefix + key ) || '' ) : format( settings, part );
	} );

	return parts.filter( Boolean ).join( ', ' ) || own;
}

// What a closed section holds, in a few words.
function summary( settings, inside ) {
	if ( 1 === inside.length ) {
		return format( settings, inside[ 0 ] ) || __( 'Changed', 'refraction' );
	}

	return inside.length
		? sprintf( /* Translators: %d: number of settings. */ __( '%d changed', 'refraction' ), inside.length )
		: __( 'None', 'refraction' );
}

function drawFxHead( view, idle ) {
	const holder = view.el.querySelector( '#refraction-controls' );
	let head = holder?.querySelector( ':scope > .rf-er-fx-head' );

	if ( ! holder ) {
		return;
	}

	holder.classList.toggle( 'rf-er-fx-grid', idle > 0 );

	if ( ! idle ) {
		head?.remove();

		return;
	}

	if ( ! head ) {
		head = el( 'div', { class: 'rf-er-fx-head' }, el( 'i', { class: 'rficon-plus', 'aria-hidden': 'true' } ), el( 'span', { text: __( 'Add an effect', 'refraction' ) } ) );
		holder.append( head );
	}
}

function drawDots( node, settings, base, container ) {
	const title = node.querySelector( '.refraction-control-title' );

	if ( ! title ) {
		return;
	}

	const list = devices();
	const own = list.filter( ( d ) => hasValue( settings.get( settingName( base.name, d.id ) ) ) );
	const now = current();
	let button = node.querySelector( '.rf-er-dots' );

	if ( ! button ) {
		button = el( 'button', { type: 'button', class: 'rf-er-dots', onclick: ( e ) => {
			e.preventDefault();
			e.stopPropagation();
			openSizes( button, base.name, container );
		} } );
		title.after( button );
	}

	button.textContent = '';
	button.classList.toggle( 'is-empty', ! own.length );
	// The device icon of the size being edited, as before the refresh; it is marked when that size has its own value.
	button.classList.toggle( 'is-own', own.some( ( d ) => d.id === now ) );
	button.append( el( 'i', { class: 'rf-er-dev-icon ' + iconOf( now ), 'aria-hidden': 'true' } ) );
	button.setAttribute( 'aria-label', own.length
		? sprintf( /* Translators: %s: screen sizes. */ __( 'Own value on: %s. Show every screen size', 'refraction' ), own.map( ( d ) => shortName( d.id ) ).join( ', ' ) )
		: __( 'Same on every screen size. Show every screen size', 'refraction' ) );
	button.title = button.getAttribute( 'aria-label' );
}

/* ---------- The sizes popover ---------- */

function closeSizes() {
	popover?.remove();
	popover = null;
	document.removeEventListener( 'mousedown', outside, true );
}

function outside( e ) {
	if ( popover && ! popover.contains( e.target ) && ! e.target.closest?.( '.rf-er-dots' ) ) {
		closeSizes();
	}
}

function openSizes( anchor, base, container ) {
	const wasOpenFor = popover?.dataset.base;

	closeSizes();

	if ( wasOpenFor === base ) {
		return;
	}

	const settings = container.settings;
	const control = settings.controls[ base ];
	const list = devices();
	const label = String( control.label || '' ).replace( /<[^>]*>/g, '' );
	const rows = el( 'div', { class: 'rf-er-sizes__rows' } );
	let inheritFrom = null;

	list.forEach( ( d ) => {
		const name = settingName( base, d.id );
		const value = settings.get( name );
		const own = hasValue( value );
		const sizeControl = settings.controls[ name ] || control;

		if ( own && 'min' !== d.direction ) {
			inheritFrom = d;
		}

		const source = own ? d : inheritFrom;
		const sourceName = source ? settingName( base, source.id ) : '';
		const shown = source ? format( settings, settings.controls[ sourceName ] || sizeControl, settings.get( sourceName ) ) : '';
		let from = '';

		if ( ! own && 'min' !== d.direction ) {
			from = inheritFrom
				? sprintf( /* Translators: %s: screen size. */ __( 'from %s', 'refraction' ), shortName( inheritFrom.id ).toLowerCase() )
				: __( 'default', 'refraction' );
		}

		const reset = own ? el( 'button', {
			type: 'button',
			class: 'rf-er-sizes__reset',
			'aria-label': sprintf( /* Translators: %s: screen size. */ __( 'Reset on %s', 'refraction' ), shortName( d.id ) ),
			title: __( 'Reset', 'refraction' ),
			onclick: ( e ) => {
				e.stopPropagation();
				// Back to the default (for a smaller size: nothing of its own, so it follows the larger ones again).
				const fallback = plain( settings.controls[ name ]?.default );
				$e.run( 'document/elements/settings', { container, settings: { [ name ]: undefined === fallback || null === fallback ? '' : fallback } } );
				closeSizes();
				openSizes( anchor, base, container );
			},
		}, el( 'i', { class: 'rficon-undo', 'aria-hidden': 'true' } ) ) : null;

		rows.append( el( 'div', {
			class: 'rf-er-sizes__row' + ( own ? ' is-own' : '' ) + ( d.id === current() ? ' is-current' : '' ),
			role: 'button',
			tabindex: '0',
			onclick: () => {
				refraction.changeDeviceMode( d.id );
				closeSizes();
			},
			onkeydown: ( e ) => 'Enter' === e.key && e.currentTarget.click(),
		},
		el( 'i', { class: 'rf-er-dev-icon ' + iconOf( d.id ), 'aria-hidden': 'true' } ),
		el( 'span', { class: 'rf-er-sizes__name', text: shortName( d.id ) } ),
		from ? el( 'span', { class: 'rf-er-sizes__from', text: from } ) : null,
		el( 'span', { class: 'rf-er-sizes__value', text: shown || '–' } ),
		reset || el( 'span', { class: 'rf-er-sizes__reset is-none' } ) ) );
	} );

	popover = el( 'div', { class: 'rf-er-sizes', role: 'dialog', 'aria-label': label, 'data-base': base },
		el( 'div', { class: 'rf-er-sizes__title', text: sprintf( /* Translators: %s: setting name. */ __( '%s on each screen', 'refraction' ), label ) } ),
		el( 'div', { class: 'rf-er-sizes__hint', text: __( 'Bold sizes have their own value. The rest take the next larger one. Pick a size to edit it.', 'refraction' ) } ),
		rows );

	document.body.append( popover );

	const r = anchor.getBoundingClientRect();
	const top = Math.min( r.bottom + 6, window.innerHeight - popover.offsetHeight - 8 );

	popover.style.left = Math.max( 8, Math.min( r.left - 40, window.innerWidth - popover.offsetWidth - 8 ) ) + 'px';
	popover.style.top = Math.max( 8, top ) + 'px';
	document.addEventListener( 'mousedown', outside, true );
}

/* ---------- Drawing ---------- */

function draw() {
	scheduled = 0;

	const view = editorView();

	document.body.classList.toggle( 'rf-er-editing', !! view );

	const page = view ? null : settingsView();
	const shown = view || page;

	if ( shown?.isRendered && ! shown.isDestroyed ) {
		drawValues( shown );
	}

	if ( page?.isRendered && ! page.isDestroyed ) {
		bind( page.children.find( ( child ) => child.container )?.container.settings );
		drawSettingsDots( page );
		observer?.takeRecords();
	}

	if ( ! view || ! view.isRendered || view.isDestroyed ) {
		return;
	}

	const settings = view.model.get( 'settings' );

	bind( settings );

	document.body.dataset.rfErTab = view.activeTab || '';
	drawFinder( view );
	drawTabCounts( view, settings );
	drawControls( view, settings );

	observer?.takeRecords();
}

export function schedule() {
	if ( ! scheduled ) {
		scheduled = requestAnimationFrame( draw );
	}
}

export function initPanel() {
	const target = document.getElementById( 'refraction-panel-content-wrapper' ) || document.getElementById( 'refraction-panel' );

	if ( target ) {
		observer = new MutationObserver( ( records ) => {
			// Our own marks change the DOM too: only the panel's own redraws count.
			const theirs = records.some( ( r ) => ! ( r.target.closest?.( '.rf-er-find, .rf-er-dots, .rf-er-sum, .rf-er-count, .rf-er-fx-head' ) ) && ! [ ...r.addedNodes ].every( ( n ) => n.classList?.contains?.( 'rf-er-find' ) || n.classList?.contains?.( 'rf-er-dots' ) || n.classList?.contains?.( 'rf-er-sum' ) || n.classList?.contains?.( 'rf-er-count' ) || n.classList?.contains?.( 'rf-er-fx-head' ) ) );

			if ( theirs ) {
				schedule();
			}
		} );
		observer.observe( target, { childList: true, subtree: true } );
	}

	refraction.channels.deviceMode.on( 'change', () => {
		closeSizes();
		schedule();
	} );

	// "/" in the panel jumps to Find a setting (not while typing).
	document.addEventListener( 'keydown', ( e ) => {
		if ( '/' !== e.key || e.ctrlKey || e.metaKey || e.altKey ) {
			return;
		}

		const t = e.target;

		if ( t.closest?.( 'input, textarea, select, [contenteditable="true"], .CodeMirror, .ace_editor' ) ) {
			return;
		}

		const input = document.querySelector( '.rf-er-find__input' );

		if ( input && input.offsetParent ) {
			e.preventDefault();
			input.focus();
		}
	} );

	window.addEventListener( 'resize', closeSizes );
	schedule();
}

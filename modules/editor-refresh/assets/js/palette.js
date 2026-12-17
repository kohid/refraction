/**
 * One search for everything (Ctrl K or Cmd K, also in the page): add a widget under the selection, jump to a
 * setting of the selected element, or run an editor command, without leaving the keyboard.
 */
import { editorView, searchSettings, jumpTo } from './panel';

const { __, sprintf } = wp.i18n;

let dialog = null;
let lastFocus = null;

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

// The text with every place the words occur marked.
function marked( text, q ) {
	const frag = document.createDocumentFragment();
	const lower = text.toLowerCase();
	const words = q.toLowerCase().split( /\s+/ ).filter( Boolean );
	const hits = [];

	words.forEach( ( w ) => {
		const at = lower.indexOf( w );

		if ( at > -1 ) {
			hits.push( [ at, at + w.length ] );
		}
	} );
	hits.sort( ( a, b ) => a[ 0 ] - b[ 0 ] );

	let pos = 0;

	hits.forEach( ( [ s, e ] ) => {
		if ( s < pos ) {
			return;
		}

		frag.append( text.slice( pos, s ), el( 'mark', { text: text.slice( s, e ) } ) );
		pos = e;
	} );
	frag.append( text.slice( pos ) );

	return frag;
}

function score( text, q ) {
	const t = text.toLowerCase();

	if ( t.startsWith( q ) ) {
		return 0;
	}

	if ( new RegExp( '\\b' + q.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' ) ).test( t ) ) {
		return 1;
	}

	return t.includes( q ) ? 2 : 9;
}

/* ---------- Sources ---------- */

function addWidget( type ) {
	const doc = refraction.documents.getCurrent();
	const selected = ( refraction.selection?.getElements?.() || [] )[ 0 ];
	const model = { elType: 'widget', widgetType: type };
	let created;

	if ( 'container' === type ) {
		model.elType = 'container';
		delete model.widgetType;
	}

	if ( selected && 'container' === selected.type && 'container' !== type ) {
		created = $e.run( 'document/elements/create', { container: selected, model } );
	} else if ( selected && selected.parent && 'document' !== selected.type ) {
		const at = selected.parent.children.indexOf( selected ) + 1;

		created = $e.run( 'document/elements/create', { container: selected.parent, model, options: { at } } );
	} else if ( 'container' === type ) {
		created = $e.run( 'document/elements/create', { container: doc.container, model } );
	} else {
		const box = $e.run( 'document/elements/create', { container: doc.container, model: { elType: 'container' } } );

		created = $e.run( 'document/elements/create', { container: box, model } );
	}

	if ( created ) {
		$e.run( 'document/elements/select', { container: created } );
		$e.run( 'panel/editor/open', { model: created.model, view: created.view } );
		created.view?.el?.scrollIntoView?.( { block: 'center' } );
	}
}

function widgets( q ) {
	const cache = refraction.widgetsCache || {};

	return Object.entries( cache )
		.filter( ( [ , w ] ) => w.title && false !== w.show_in_panel && ( 'widget' === w.elType || 'container' === w.elType ) )
		.map( ( [ type, w ] ) => {
			const keywords = ( w.keywords || [] ).join( ' ' );
			const s = Math.min( score( w.title, q ), score( keywords, q ) + 1 );

			return s > 8 ? null : {
				group: __( 'Add to the page', 'refraction' ),
				title: w.title,
				sub: keywords ? sprintf( /* Translators: %s: words. */ __( 'Also found by: %s', 'refraction' ), ( w.keywords || [] ).slice( 0, 4 ).join( ', ' ) ) : '',
				icon: w.icon || 'rficon-apps',
				score: s,
				run: () => addWidget( type ),
			};
		} )
		.filter( Boolean )
		.sort( ( a, b ) => a.score - b.score || a.title.length - b.title.length )
		.slice( 0, 6 );
}

function settingsOfSelection( q ) {
	const view = editorView();

	if ( ! view ) {
		return [];
	}

	const name = view.getOption( 'editedElementView' )?.getContainer?.()?.label || __( 'element', 'refraction' );

	return searchSettings( view, q ).slice( 0, 5 ).map( ( r ) => ( {
		group: sprintf( /* Translators: %s: element name. */ __( 'Settings of the selected %s', 'refraction' ), name ),
		title: r.label,
		sub: r.where,
		icon: 'rficon-adjust',
		run: () => jumpTo( r.control.name ),
	} ) );
}

function commands() {
	const urls = refraction.config.document?.urls || {};

	return [
		{ title: __( 'Structure', 'refraction' ), sub: __( 'Every element on the page, as a list', 'refraction' ), icon: 'rficon-navigator', run: () => document.querySelector( '[data-rail="structure"]' )?.click(), keys: 'navigator layers tree' },
		{ title: __( 'Site Settings', 'refraction' ), sub: __( 'Colours, fonts, buttons, layout', 'refraction' ), icon: 'rficon-adjust', run: () => $e.run( 'panel/global/open' ), keys: 'kit global colors fonts theme style' },
		{ title: __( 'Page settings', 'refraction' ), sub: __( 'Title, layout and style of this page', 'refraction' ), icon: 'rficon-document-file', run: () => $e.run( 'panel/page-settings/settings' ), keys: 'document' },
		{ title: __( 'History', 'refraction' ), sub: __( 'Undo to any earlier change', 'refraction' ), icon: 'rficon-history', run: () => $e.route( 'panel/history/actions' ), keys: 'undo revisions time' },
		{ title: __( 'Templates', 'refraction' ), sub: __( 'Insert a saved section or page', 'refraction' ), icon: 'rficon-folder', run: () => $e.run( 'library/open' ), keys: 'library blocks' },
		{ title: __( 'Preview the page', 'refraction' ), sub: __( 'Opens in a new tab', 'refraction' ), icon: 'rficon-eye', run: () => urls.preview && window.open( urls.preview, '_blank' ), keys: 'view' },
		{ title: __( 'Save draft', 'refraction' ), sub: __( 'Keeps the changes without publishing', 'refraction' ), icon: 'rficon-save', run: () => $e.run( 'document/save/draft' ), keys: 'store' },
		{ title: __( 'Publish', 'refraction' ), sub: __( 'Makes the changes live', 'refraction' ), icon: 'rficon-upload', run: () => $e.run( 'document/save/publish' ), keys: 'update save live' },
		{ title: __( 'Find pages and posts', 'refraction' ), sub: __( 'Open another page in the editor', 'refraction' ), icon: 'rficon-search', run: () => $e.run( 'finder/open' ), keys: 'finder open edit' },
		{ title: __( 'Keyboard shortcuts', 'refraction' ), sub: '', icon: 'rficon-info-circle-o', run: () => $e.run( 'shortcuts/open' ), keys: 'hotkeys keys' },
		{ title: __( 'Editor preferences', 'refraction' ), sub: __( 'Theme, panel position, canvas', 'refraction' ), icon: 'rficon-settings', run: () => $e.route( 'panel/editor-preferences' ), keys: 'dark mode options' },
	];
}

function goTo( q ) {
	return commands()
		.map( ( c ) => ( { ...c, group: __( 'Go to', 'refraction' ), score: Math.min( score( c.title, q ), score( c.keys || '', q ) + 1, score( c.sub || '', q ) + 2 ) } ) )
		.filter( ( c ) => ! q || c.score < 9 )
		.sort( ( a, b ) => a.score - b.score )
		.slice( 0, q ? 5 : 11 );
}

/* ---------- The dialog ---------- */

function results( q ) {
	if ( ! q ) {
		return goTo( '' );
	}

	return [ ...widgets( q ), ...settingsOfSelection( q ), ...goTo( q ) ];
}

export function closePalette() {
	dialog?.remove();
	dialog = null;
	lastFocus?.focus?.();
}

export function openPalette() {
	if ( dialog ) {
		dialog.querySelector( 'input' ).focus();

		return;
	}

	lastFocus = document.body.ownerDocument.activeElement;

	const input = el( 'input', { type: 'text', class: 'rf-er-pal__input', placeholder: __( 'Add a widget, find a setting or run a command', 'refraction' ), 'aria-label': __( 'Search everything', 'refraction' ), autocomplete: 'off', spellcheck: 'false' } );
	const list = el( 'div', { class: 'rf-er-pal__list', role: 'listbox' } );
	let items = [];
	let active = 0;

	const choose = ( item ) => {
		closePalette();
		setTimeout( () => item.run(), 0 );
	};

	const setActive = ( i ) => {
		active = i;
		list.querySelectorAll( '.rf-er-pal__item' ).forEach( ( n, k ) => {
			n.classList.toggle( 'is-active', k === i );
			n.setAttribute( 'aria-selected', k === i ? 'true' : 'false' );

			if ( k === i ) {
				n.scrollIntoView( { block: 'nearest' } );
			}
		} );
	};

	const render = () => {
		const q = input.value.trim().toLowerCase();

		items = results( q );
		list.textContent = '';

		if ( ! items.length ) {
			list.append( el( 'div', { class: 'rf-er-pal__empty', text: __( 'Nothing matches. Try a shorter word, or a widget\'s purpose ("dates", "price", "map").', 'refraction' ) } ) );
		}

		let group = '';

		items.forEach( ( item, i ) => {
			if ( item.group !== group ) {
				group = item.group;
				list.append( el( 'div', { class: 'rf-er-pal__group', text: group } ) );
			}

			list.append( el( 'div', {
				class: 'rf-er-pal__item',
				role: 'option',
				onmousemove: () => active !== i && setActive( i ),
				onclick: () => choose( item ),
			},
			el( 'span', { class: 'rf-er-pal__icon' }, el( 'i', { class: item.icon, 'aria-hidden': 'true' } ) ),
			el( 'span', { class: 'rf-er-pal__text' },
				el( 'span', { class: 'rf-er-pal__title' }, marked( item.title, q ) ),
				item.sub ? el( 'span', { class: 'rf-er-pal__sub', text: item.sub } ) : null ),
			el( 'kbd', { class: 'rf-er-pal__enter', text: __( 'Enter', 'refraction' ) } ) ) );
		} );
		setActive( 0 );
	};

	input.addEventListener( 'input', render );
	input.addEventListener( 'keydown', ( e ) => {
		if ( 'ArrowDown' === e.key || 'ArrowUp' === e.key ) {
			e.preventDefault();
			if ( items.length ) {
				setActive( ( active + ( 'ArrowDown' === e.key ? 1 : -1 ) + items.length ) % items.length );
			}
		} else if ( 'Enter' === e.key ) {
			e.preventDefault();
			if ( items[ active ] ) {
				choose( items[ active ] );
			}
		} else if ( 'Escape' === e.key ) {
			e.preventDefault();
			closePalette();
		}
	} );

	dialog = el( 'div', { class: 'rf-er-pal', role: 'dialog', 'aria-modal': 'true', 'aria-label': __( 'Search everything', 'refraction' ), onmousedown: ( e ) => e.target === dialog && closePalette() },
		el( 'div', { class: 'rf-er-pal__box' },
			el( 'div', { class: 'rf-er-pal__head' }, el( 'i', { class: 'rficon-search', 'aria-hidden': 'true' } ), input, el( 'kbd', { text: 'Esc' } ) ),
			list,
			el( 'div', { class: 'rf-er-pal__foot' },
				el( 'span', { text: __( '↑ ↓ to move', 'refraction' ) } ),
				el( 'span', { text: __( 'Enter to choose', 'refraction' ) } ),
				el( 'span', { text: __( 'Widgets go under the selection', 'refraction' ) } ) ) ) );

	document.body.append( dialog );
	render();
	input.focus();
}

function onKey( e ) {
	if ( ( e.ctrlKey || e.metaKey ) && ! e.altKey && ! e.shiftKey && 'k' === e.key.toLowerCase() ) {
		e.preventDefault();
		e.stopPropagation();

		if ( dialog ) {
			closePalette();
		} else {
			openPalette();
		}
	}
}

export function initPalette() {
	window.addEventListener( 'keydown', onKey, true );

	// The same keys while the pointer and focus are in the page.
	const bindPreview = () => {
		try {
			refraction.$preview?.[ 0 ]?.contentWindow?.addEventListener( 'keydown', onKey, true );
		} catch ( e ) {}
	};

	bindPreview();
	refraction.on?.( 'preview:loaded', bindPreview );
}

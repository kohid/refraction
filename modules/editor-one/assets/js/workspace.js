/**
 * The Refraction workspace: the finder, the New menu, the menu on narrow screens and the WordPress menu's own state.
 * The frame itself is printed by PHP and works without this file. See docs/refraction/workspace.md.
 */
const config = window.refractionWorkspace;
const SHOW_KEY = 'rfwsShow';

const samePage = ( url ) => {
	const there = new URL( url, location.href );
	return there.pathname === location.pathname && there.search === location.search;
};

/* ---------- arriving somewhere ---------- */

/** Bring the setting someone looked for into view and mark it for a moment. */
function showSetting() {
	const label = window.sessionStorage.getItem( SHOW_KEY );
	window.sessionStorage.removeItem( SHOW_KEY );

	const row = label && [ ...document.querySelectorAll( '.refraction-settings-form-page.refraction-active .form-table th' ) ]
		.find( ( th ) => label === th.textContent.trim().replace( /\s+/g, ' ' ) )?.closest( 'tr' );

	if ( row ) {
		row.scrollIntoView( { block: 'center' } );
		row.classList.add( 'rfws-found' );
		row.querySelector( 'input, select, textarea, button, a' )?.focus( { preventScroll: true } );
		setTimeout( () => row.classList.remove( 'rfws-found' ), 2500 );
	}
}

function arrive() {
	const { hash } = location;

	// Settings and Tools switch tabs on a click; "New" opens the screen's own dialog (New form, New event).
	if ( hash.startsWith( '#tab-' ) ) {
		document.getElementById( 'refraction-settings-' + hash.slice( 1 ) )?.click();
		showSetting();
	} else if ( '#new' === hash ) {
		document.querySelector( '#wpbody-content [data-rf-wizard-open]' )?.click();
	}
}

function go( url, label ) {
	if ( label ) {
		window.sessionStorage.setItem( SHOW_KEY, label );
	}

	const stay = samePage( url );
	location.href = url;

	if ( stay ) {
		arrive();
	}
}

/* ---------- finder ---------- */

function finder() {
	const input = document.getElementById( 'rfws-find' );
	const list = document.getElementById( 'rfws-find-list' );
	let index = null;
	let found = [];
	let chosen = 0;

	const load = () => ( index ??= fetch( config.ajaxUrl, {
		method: 'POST',
		credentials: 'same-origin',
		body: new URLSearchParams( { action: config.action, nonce: config.nonce } ),
	} ).then( ( response ) => response.json() ).then( ( { success, data } ) => {
		if ( ! success ) {
			throw new Error( 'refused' );
		}
		return data.map( ( [ title, where, url, setting ] ) => ( { title, where, url, setting, text: `${ title } ${ where }`.toLowerCase() } ) );
	} ) );

	const close = () => {
		list.hidden = true;
		input.setAttribute( 'aria-expanded', 'false' );
		input.removeAttribute( 'aria-activedescendant' );
	};

	const say = ( text ) => {
		const line = document.createElement( 'p' );
		line.textContent = text;
		line.setAttribute( 'role', 'status' );
		list.replaceChildren( line );
	};

	const mark = () => {
		[ ...list.children ].forEach( ( option, i ) => option.setAttribute( 'aria-selected', String( i === chosen ) ) );
		input.setAttribute( 'aria-activedescendant', `rfws-option-${ chosen }` );
		list.children[ chosen ]?.scrollIntoView( { block: 'nearest' } );
	};

	const rank = ( item, query ) => {
		const at = item.title.toLowerCase().indexOf( query );

		// Its name starts with it, then its name has it, then only its place does.
		return 0 === at ? 0 : 1 + ( at < 0 );
	};

	const draw = async () => {
		const query = input.value.trim().toLowerCase();
		found = [];

		if ( ! query ) {
			close();
			return;
		}

		list.hidden = false;
		input.setAttribute( 'aria-expanded', 'true' );

		if ( ! list.children.length ) {
			say( config.i18n.loading );
		}

		let items;

		try {
			items = await load();
		} catch {
			index = null;
			say( config.i18n.error );
			return;
		}

		// Something else was typed while the list was on its way.
		if ( query !== input.value.trim().toLowerCase() ) {
			return;
		}

		const words = query.split( /\s+/ );
		found = items.filter( ( { text } ) => words.every( ( word ) => text.includes( word ) ) )
			.sort( ( a, b ) => rank( a, query ) - rank( b, query ) ).slice( 0, 9 );
		chosen = 0;

		if ( ! found.length ) {
			input.removeAttribute( 'aria-activedescendant' );
			say( config.i18n.none.replace( '%s', input.value.trim() ) );
			return;
		}

		list.replaceChildren( ...found.map( ( { title, where }, i ) => {
			const option = document.createElement( 'div' );
			option.id = `rfws-option-${ i }`;
			option.setAttribute( 'role', 'option' );
			const name = document.createElement( 'span' );
			name.textContent = title;
			const place = document.createElement( 'small' );
			place.textContent = where;
			option.append( name, ' ', place );
			return option;
		} ) );
		mark();
	};

	const pick = ( i ) => {
		if ( ! found[ i ] ) {
			return;
		}

		const { url, setting } = found[ i ];
		input.value = '';
		close();
		go( url, setting );
	};

	input.addEventListener( 'focus', () => load().catch( () => ( index = null ) ), { once: true } );
	input.addEventListener( 'input', draw );
	input.addEventListener( 'focus', () => input.value.trim() && draw() );
	input.addEventListener( 'blur', close );
	list.addEventListener( 'mousedown', ( event ) => event.preventDefault() );
	list.addEventListener( 'click', ( event ) => {
		const option = event.target.closest( '[role="option"]' );

		if ( option ) {
			pick( [ ...list.children ].indexOf( option ) );
		}
	} );
	input.addEventListener( 'keydown', ( event ) => {
		if ( 'Escape' === event.key ) {
			input.value = '';
			close();
		} else if ( 'Enter' === event.key ) {
			event.preventDefault();
			pick( chosen );
		} else if ( [ 'ArrowDown', 'ArrowUp' ].includes( event.key ) && found.length ) {
			event.preventDefault();
			chosen = ( chosen + ( 'ArrowDown' === event.key ? 1 : -1 ) + found.length ) % found.length;
			mark();
		}
	} );

	document.addEventListener( 'keydown', ( event ) => {
		const typing = event.target.closest?.( 'input, textarea, select, [contenteditable="true"], .CodeMirror' );

		if ( '/' === event.key && ! typing && ! event.ctrlKey && ! event.metaKey && ! event.altKey ) {
			event.preventDefault();
			input.focus();
		}
	} );
}

/* ---------- New ---------- */

function newMenu() {
	const button = document.querySelector( '.rfws-new__button' );
	const menu = document.getElementById( 'rfws-new-menu' );

	if ( ! button || ! menu ) {
		return;
	}

	const set = ( open ) => {
		menu.hidden = ! open;
		button.setAttribute( 'aria-expanded', String( open ) );
	};

	button.addEventListener( 'click', () => set( menu.hidden ) );
	menu.addEventListener( 'click', ( event ) => {
		const link = event.target.closest( 'a' );

		if ( link ) {
			set( false );

			// A dialog of the screen already open: the address changes nothing but its "#", so open it here.
			if ( samePage( link.href ) && link.hash && ! event.ctrlKey && ! event.metaKey ) {
				event.preventDefault();
				go( link.href );
			}
		}
	} );
	document.addEventListener( 'click', ( event ) => event.target.closest( '.rfws-new' ) || set( false ) );
	button.parentElement.addEventListener( 'focusout', ( event ) => event.relatedTarget && ! button.parentElement.contains( event.relatedTarget ) && set( false ) );
	button.parentElement.addEventListener( 'keydown', ( event ) => {
		if ( 'Escape' === event.key && ! menu.hidden ) {
			set( false );
			button.focus();
		}
	} );
}

/* ---------- the menu on narrow screens ---------- */

function drawer() {
	const button = document.querySelector( '.rfws-menu' );
	const nav = document.getElementById( 'rfws-nav' );
	const shade = document.querySelector( '.rfws-shade' );
	const page = document.getElementById( 'wpbody' );

	const set = ( open ) => {
		document.body.classList.toggle( 'rfws-menu-open', open );
		button.setAttribute( 'aria-expanded', String( open ) );
		shade.hidden = ! open;
		page.inert = open;

		if ( open ) {
			( nav.querySelector( '[aria-current="page"]' ) || nav.querySelector( 'a' ) ).focus();
		}
	};
	const isOpen = () => document.body.classList.contains( 'rfws-menu-open' );

	button.addEventListener( 'click', () => set( ! isOpen() ) );
	shade.addEventListener( 'click', () => set( false ) );
	document.addEventListener( 'keydown', ( event ) => {
		if ( 'Escape' === event.key && isOpen() ) {
			set( false );
			button.focus();
		}
	} );
	window.matchMedia( '(min-width: 961px)' ).addEventListener( 'change', () => isOpen() && set( false ) );
}

/* ---------- the WordPress menu: folded here unless this person opened it ---------- */

function wordpressMenu() {
	// WordPress saves its button's state for the whole dashboard; what is done here is kept for Refraction's screens only.
	const elsewhere = window.getUserSetting?.( 'mfold', 'o' );

	document.getElementById( 'collapse-button' )?.addEventListener( 'click', () => setTimeout( () => {
		window.setUserSetting?.( 'mfold', elsewhere );
		window.setUserSetting?.( config.setting, document.body.classList.contains( 'folded' ) ? 'f' : 'o' );
	} ) );
}

function start() {
	if ( ! document.getElementById( 'rfws-nav' ) ) {
		return;
	}

	finder();
	newMenu();
	drawer();
	wordpressMenu();
	// After the screen's own scripts, whose tabs and dialogs this opens.
	setTimeout( arrive );
}

if ( 'loading' === document.readyState ) {
	document.addEventListener( 'DOMContentLoaded', start );
} else {
	start();
}

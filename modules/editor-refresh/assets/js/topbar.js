/**
 * The black top bar is gone (hidden, its React app still runs): what it held lives on the rail.
 *
 * - The logo opens the top bar's own menu: Site Settings, Theme Builder, User Preferences, Keyboard Shortcuts, then
 *   Help Center and Exit to WordPress.
 * - The screen size being edited is one button (its icon, colour and width); pressing it opens every size in a row
 *   beside the rail, each with its icon (0.186.0-ui.4).
 * - Preview, Publish and the save options (Save draft, Save as template, View page) sit at the rail's foot. Publish
 *   presses the hidden top bar's own button, and copies its label (Publish / Update / Submit) and whether it can be
 *   pressed, so saving works exactly as before.
 */
import { el } from './dom';
import { devices, current, reach } from './devices';

const { __ } = wp.i18n;

const bar = () => document.getElementById( 'refraction-editor-wrapper-v2' );

// `$e.commands.getAll()` is a list of command names.
const commandExists = ( name ) => {
	const all = $e.commands?.getAll?.() || [];

	return Array.isArray( all ) ? all.includes( name ) : !! all[ name ];
};

const doc = () => refraction.documents?.getCurrent?.();

function viewPage() {
	$e.run( 'editor/documents/view', { id: doc()?.id } );
}

/* ---------- A small menu beside the rail ---------- */

let openMenu = null;

function closeMenu() {
	openMenu?.from?.setAttribute( 'aria-expanded', 'false' );
	openMenu?.remove();
	openMenu = null;
	document.removeEventListener( 'pointerdown', outside, true );
	document.removeEventListener( 'keydown', onKey, true );
}

function outside( event ) {
	if ( openMenu && ! openMenu.contains( event.target ) && ! event.target.closest?.( '[data-menu-open]' ) ) {
		closeMenu();
	}
}

function onKey( event ) {
	if ( 'Escape' === event.key ) {
		event.stopPropagation();
		const from = openMenu?.from;
		closeMenu();
		from?.focus();
	}
}

// Opens a popup (a menu, the screen sizes) beside the rail, next to the button that opened it. Pressing the same
// button again closes it.
function openPopup( from, node ) {
	if ( openMenu?.from === from ) {
		closeMenu();

		return false;
	}

	closeMenu();
	document.body.append( node );
	node.from = from;
	openMenu = node;
	from.setAttribute( 'aria-expanded', 'true' );

	const r = from.getBoundingClientRect();
	const top = Math.min( r.top + ( ( r.height - node.offsetHeight ) / 2 ), window.innerHeight - node.offsetHeight - 8 );

	node.style.top = Math.max( 8, top ) + 'px';
	node.style.insetInlineStart = ( r.right + 8 ) + 'px';
	document.addEventListener( 'pointerdown', outside, true );
	document.addEventListener( 'keydown', onKey, true );

	return true;
}

function showMenu( from, items ) {
	const menu = el( 'div', { class: 'rf-er-menu', role: 'menu' } );

	items.filter( ( i ) => ! i.when || i.when() ).forEach( ( item ) => {
		if ( item.sep ) {
			menu.append( el( 'hr', { class: 'rf-er-menu__sep', 'aria-hidden': 'true' } ) );

			return;
		}

		menu.append( el( item.href ? 'a' : 'button', {
			class: 'rf-er-menu__item',
			role: 'menuitem',
			type: item.href ? null : 'button',
			href: item.href || null,
			target: item.target || null,
			rel: item.target ? 'noopener' : null,
			onclick: () => {
				closeMenu();
				item.run?.();
			},
		}, el( 'i', { class: item.icon, 'aria-hidden': 'true' } ), el( 'span', { text: item.label } ) ) );
	} );

	if ( openPopup( from, menu ) ) {
		// A menu opened from the top of the rail starts at its button rather than centred on it.
		const r = from.getBoundingClientRect();

		menu.style.top = Math.max( 8, Math.min( r.top, window.innerHeight - menu.offsetHeight - 8 ) ) + 'px';
		menu.querySelector( '.rf-er-menu__item' )?.focus();
	}
}

/* ---------- Logo and its menu ---------- */

let logoButton = null;

// The top bar's own logo picture, so the brand stays the same. Its React app can draw it after the rail exists.
export function fillLogo() {
	if ( ! logoButton || logoButton.dataset.filled ) {
		return;
	}

	const picture = bar()?.querySelector( 'svg .rf-logo' )?.closest( 'svg' ) || bar()?.querySelector( 'button svg, button img' );

	if ( picture ) {
		logoButton.textContent = '';
		logoButton.append( picture.cloneNode( true ) );
		logoButton.dataset.filled = '1';
	}
}

export function railLogo() {
	const button = el( 'button', {
		type: 'button',
		class: 'rf-er-rail__logo',
		'data-rail': 'menu',
		'data-menu-open': '',
		'aria-label': __( 'Menu', 'refraction' ),
		'data-tip': __( 'Menu', 'refraction' ),
		'aria-haspopup': 'menu',
		onclick: () => showMenu( button, [
			{ icon: 'rficon-adjust', label: __( 'Site Settings', 'refraction' ), run: () => $e.run( 'panel/global/open' ) },
			{ icon: 'rficon-theme-builder', label: __( 'Theme Builder', 'refraction' ), run: () => $e.run( 'app/open' ), when: () => commandExists( 'app/open' ) },
			{ icon: 'rficon-preferences', label: __( 'User Preferences', 'refraction' ), run: () => $e.route( 'panel/editor-preferences' ) },
			{ icon: 'rf-er-icon-keyboard', label: __( 'Keyboard Shortcuts', 'refraction' ), run: () => $e.run( 'shortcuts/open' ) },
			{ sep: true },
			{ icon: 'rficon-help-o', label: __( 'Help Center', 'refraction' ), href: 'https://github.com/kohid/refraction', target: '_blank' },
			{ icon: 'rficon-wordpress', label: __( 'Exit to WordPress', 'refraction' ), href: doc()?.config?.urls?.exit_to_dashboard },
		] ),
	} );

	button.append( el( 'i', { class: 'rficon-menu-bar', 'aria-hidden': 'true' } ) );
	logoButton = button;
	fillLogo();

	return button;
}

/* ---------- Screen sizes ---------- */

const ICONS = {
	widescreen: 'rficon-device-wide',
	desktop: 'rficon-device-desktop',
	laptop: 'rficon-device-laptop',
	tablet_extra: 'rficon-device-tablet',
	tablet: 'rficon-device-tablet',
};

const iconOf = ( id ) => ICONS[ id ] || 'rficon-device-mobile';

// The width a size starts at, for its button ("767"); none for Desktop and Widescreen (they have no upper end).
const widthOf = ( id, value ) => ( 'desktop' === id || 'widescreen' === id ? '' : String( value ) );

let sizes = null;

export function railSizes() {
	sizes = el( 'div', { class: 'rf-er-rail__sizes', role: 'group', 'aria-label': __( 'Screen size', 'refraction' ) } );
	updateSizes();

	return sizes;
}

// The rail shows the size being edited; its button opens all of them in a row.
export function updateSizes() {
	if ( ! sizes ) {
		return;
	}

	const now = current();
	const size = devices().find( ( d ) => d.id === now ) || { id: now, value: 0 };
	const width = widthOf( size.id, size.value );
	const tip = reach( size.id ) + ' · ' + __( 'Change screen size', 'refraction' );
	const button = el( 'button', {
		type: 'button',
		class: 'rf-er-size is-on',
		'data-device': size.id,
		'data-menu-open': '',
		style: `--c: var(--rf-er-c-${ size.id })`,
		'aria-haspopup': 'true',
		'aria-expanded': 'false',
		'aria-label': tip,
		'data-tip': tip,
		onclick: () => showSizes( button ),
	}, el( 'i', { class: iconOf( size.id ), 'aria-hidden': 'true' } ), width ? el( 'b', { text: width } ) : null, el( 'span', { class: 'rf-er-size__more', 'aria-hidden': 'true' } ) );

	const wasOpen = openMenu?.from && sizes.contains( openMenu.from );

	sizes.textContent = '';
	sizes.append( button );

	if ( wasOpen ) {
		closeMenu();
	}
}

// Every screen size in a row beside the rail, largest first, each with its icon and the width it starts at.
function showSizes( from ) {
	const now = current();
	const row = el( 'div', { class: 'rf-er-sizebar', role: 'toolbar', 'aria-label': __( 'Screen size', 'refraction' ) } );

	devices().forEach( ( { id, value } ) => {
		const width = widthOf( id, value );

		row.append( el( 'button', {
			type: 'button',
			class: 'rf-er-sizebar__item' + ( id === now ? ' is-on' : '' ),
			'data-device': id,
			style: `--c: var(--rf-er-c-${ id })`,
			'aria-pressed': id === now ? 'true' : 'false',
			'aria-label': reach( id ),
			'data-tip': reach( id ),
			onclick: () => {
				closeMenu();
				refraction.changeDeviceMode( id );
				from.focus();
			},
		}, el( 'i', { class: iconOf( id ), 'aria-hidden': 'true' } ), width ? el( 'b', { text: width } ) : null ) );
	} );

	// Left and right arrows move along the row.
	row.addEventListener( 'keydown', ( event ) => {
		if ( 'ArrowRight' !== event.key && 'ArrowLeft' !== event.key ) {
			return;
		}

		event.preventDefault();
		const items = [ ...row.querySelectorAll( 'button' ) ];
		const at = items.indexOf( row.ownerDocument.activeElement );
		const step = ( 'ArrowRight' === event.key ) === ! document.dir?.includes( 'rtl' ) ? 1 : -1;

		items[ ( at + step + items.length ) % items.length ]?.focus();
	} );

	if ( openPopup( from, row ) ) {
		( row.querySelector( '.is-on' ) || row.querySelector( 'button' ) )?.focus();
	}
}

/* ---------- Preview, Publish, save options ---------- */

function topButtons() {
	return [ ...( bar()?.querySelectorAll( 'button' ) || [] ) ];
}

function hiddenPublish() {
	const all = topButtons();
	const options = all.findIndex( ( b ) => 'Save Options' === b.getAttribute( 'aria-label' ) || b.getAttribute( 'aria-label' ) === __( 'Save Options', 'refraction' ) );

	return options > 0 ? all[ options - 1 ] : null;
}

function hiddenPreview() {
	return topButtons().find( ( b ) => [ 'Preview Changes', __( 'Preview Changes', 'refraction' ) ].includes( b.getAttribute( 'aria-label' ) ) );
}

let publish = null;

export function railFoot() {
	const preview = el( 'button', {
		type: 'button',
		class: 'rf-er-rail__btn',
		'data-rail': 'preview',
		'aria-label': __( 'Preview changes', 'refraction' ),
		'data-tip': __( 'Preview changes', 'refraction' ),
		onclick: () => {
			const hidden = hiddenPreview();

			if ( hidden ) {
				hidden.click();
			} else {
				$e.run( 'editor/documents/preview', { id: doc()?.id, force: true } );
			}
		},
	}, el( 'i', { class: 'rficon-eye', 'aria-hidden': 'true' } ) );

	publish = el( 'button', {
		type: 'button',
		class: 'rf-er-publish',
		'data-rail': 'publish',
		onclick: () => {
			const hidden = hiddenPublish();

			if ( hidden ) {
				hidden.click();
			} else {
				$e.run( 'document/save/default' );
			}
		},
	}, el( 'i', { class: 'rficon-upload', 'aria-hidden': 'true' } ), el( 'span', { class: 'rf-er-publish__label' } ) );

	const more = el( 'button', {
		type: 'button',
		class: 'rf-er-rail__btn rf-er-rail__btn--small',
		'data-rail': 'save-options',
		'data-menu-open': '',
		'aria-haspopup': 'menu',
		'aria-label': __( 'Save options', 'refraction' ),
		'data-tip': __( 'Save options', 'refraction' ),
		onclick: () => showMenu( more, [
			{ icon: 'rficon-save-o', label: __( 'Save draft', 'refraction' ), run: () => $e.run( 'document/save/draft' ) },
			{ icon: 'rficon-folder', label: __( 'Save as template', 'refraction' ), run: () => $e.route( 'library/save-template' ) },
			{ icon: 'rficon-eye', label: __( 'View page', 'refraction' ), run: viewPage },
		] ),
	}, el( 'i', { class: 'rficon-ellipsis-h', 'aria-hidden': 'true' } ) );

	syncPublish();

	// The hidden top bar changes its button as the page is edited and saved; follow it.
	const top = bar();

	if ( top ) {
		new MutationObserver( syncPublish ).observe( top, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [ 'disabled', 'class' ] } );
	}

	return [ preview, publish, more ];
}

function syncPublish() {
	if ( ! publish ) {
		return;
	}

	const hidden = hiddenPublish();
	const label = hidden?.textContent.trim() || __( 'Publish', 'refraction' );
	const disabled = !! hidden?.disabled;
	const span = publish.querySelector( '.rf-er-publish__label' );

	if ( span.textContent !== label ) {
		span.textContent = label;
	}

	publish.disabled = disabled;
	publish.setAttribute( 'aria-label', label );
	publish.setAttribute( 'data-tip', disabled ? __( 'Nothing to save yet', 'refraction' ) : label );
}

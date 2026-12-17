/**
 * The black top bar is gone (hidden, its React app still runs): what it held lives on the rail.
 *
 * - The logo opens a small menu: Exit to WordPress, View page, Theme Builder, Keyboard shortcuts, Editor preferences.
 * - The screen sizes are a column of coloured dots; the one being edited shows its icon and width.
 * - Preview, Publish and the save options (Save draft, Save as template, View page) sit at the rail's foot. Publish
 *   presses the hidden top bar's own button, and copies its label (Publish / Update / Submit) and whether it can be
 *   pressed, so saving works exactly as before.
 */
import { el } from './dom';
import { devices, current, reach } from './devices';

const { __ } = wp.i18n;

const bar = () => document.getElementById( 'refraction-editor-wrapper-v2' );

const commandExists = ( name ) => !! $e.commands?.getAll?.()?.[ name ];

const doc = () => refraction.documents?.getCurrent?.();

function viewPage() {
	$e.run( 'editor/documents/view', { id: doc()?.id } );
}

/* ---------- A small menu beside the rail ---------- */

let openMenu = null;

function closeMenu() {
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

function showMenu( from, items ) {
	if ( openMenu?.from === from ) {
		closeMenu();

		return;
	}

	closeMenu();

	const menu = el( 'div', { class: 'rf-er-menu', role: 'menu' } );

	items.filter( ( i ) => ! i.when || i.when() ).forEach( ( item ) => {
		menu.append( el( item.href ? 'a' : 'button', {
			class: 'rf-er-menu__item',
			role: 'menuitem',
			type: item.href ? null : 'button',
			href: item.href || null,
			onclick: () => {
				closeMenu();
				item.run?.();
			},
		}, el( 'i', { class: item.icon, 'aria-hidden': 'true' } ), el( 'span', { text: item.label } ) ) );
	} );

	document.body.append( menu );
	menu.from = from;
	openMenu = menu;

	const r = from.getBoundingClientRect();
	const top = Math.min( r.top, window.innerHeight - menu.offsetHeight - 8 );

	menu.style.top = Math.max( 8, top ) + 'px';
	menu.style.insetInlineStart = ( r.right + 8 ) + 'px';
	menu.querySelector( '.rf-er-menu__item' )?.focus();
	document.addEventListener( 'pointerdown', outside, true );
	document.addEventListener( 'keydown', onKey, true );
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
			{ icon: 'rficon-wordpress', label: __( 'Exit to WordPress', 'refraction' ), href: doc()?.config?.urls?.exit_to_dashboard },
			{ icon: 'rficon-eye', label: __( 'View page', 'refraction' ), run: viewPage },
			{ icon: 'rficon-theme-builder', label: __( 'Theme Builder', 'refraction' ), run: () => $e.run( 'app/open' ), when: () => commandExists( 'app/open' ) },
			{ icon: 'rficon-info-circle-o', label: __( 'Keyboard shortcuts', 'refraction' ), run: () => $e.run( 'shortcuts/open' ) },
			{ icon: 'rficon-settings', label: __( 'Editor preferences', 'refraction' ), run: () => $e.route( 'panel/editor-preferences' ) },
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

let sizes = null;

export function railSizes() {
	sizes = el( 'div', { class: 'rf-er-rail__sizes', role: 'group', 'aria-label': __( 'Screen size', 'refraction' ) } );
	updateSizes();

	return sizes;
}

export function updateSizes() {
	if ( ! sizes ) {
		return;
	}

	const now = current();

	sizes.textContent = '';
	devices().forEach( ( { id, value } ) => {
		const on = id === now;
		const width = 'desktop' === id ? 0 : value;

		sizes.append( el( 'button', {
			type: 'button',
			class: 'rf-er-size' + ( on ? ' is-on' : '' ),
			'data-device': id,
			style: `--c: var(--rf-er-c-${ id })`,
			'aria-pressed': on ? 'true' : 'false',
			'aria-label': reach( id ),
			'data-tip': reach( id ),
			onclick: () => refraction.changeDeviceMode( id ),
		}, on
			? [ el( 'i', { class: ICONS[ id ] || 'rficon-device-mobile', 'aria-hidden': 'true' } ), width && 'widescreen' !== id ? el( 'b', { text: String( width ) } ) : null ]
			: el( 'span', { class: 'rf-er-size__dot', 'aria-hidden': 'true' } ) ) );
	} );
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

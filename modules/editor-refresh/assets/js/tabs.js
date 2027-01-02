/**
 * Elements and Structure as two tabs over the panel's place, each with a lock (0.230.0). The row also stays over an
 * element's settings, as the way back. What a lock does is in dock.js.
 */
import { el } from './dom';
import { hidePanel, isLocked, openSettings, shownTab, showPanel, toggleLock, toggleStructure } from './dock';

const { __, sprintf } = wp.i18n;

const TABS = [
	{ id: 'elements', name: __( 'Elements', 'refraction' ), lock: __( 'Keep Elements open', 'refraction' ), open: () => {
		showPanel();

		if ( ! $e.routes.isPartOf( 'panel/elements' ) ) {
			$e.route( 'panel/elements/categories' );
		}
	} },
	{ id: 'structure', name: __( 'Structure', 'refraction' ), lock: __( 'Keep Structure open', 'refraction' ), open: () => toggleStructure( true ) },
];

let row = null;
let edit = null;

const padlock = () => {
	const holder = el( 'span', { class: 'rf-er-tab__padlock', 'aria-hidden': 'true' } );

	holder.innerHTML = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path class="rf-er-tab__shackle" d="M5.2 7.2V5a2.8 2.8 0 0 1 5.6 0v2.2"/><rect x="3.2" y="7.2" width="9.6" height="6.6" rx="1.6"/></svg>';

	return holder;
};

const chosen = () => {
	const elements = refraction.selection?.getElements?.() || [];

	return 1 === elements.length && elements[ 0 ].model ? elements[ 0 ] : null;
};

export function drawTabs() {
	const wrapper = document.getElementById( 'refraction-editor-wrapper' );

	if ( ! wrapper || row ) {
		return;
	}

	row = el( 'div', { class: 'rf-er-tabs', role: 'group', 'aria-label': __( 'Panel', 'refraction' ) },
		TABS.map( ( tab ) => el( 'div', { class: 'rf-er-tab', 'data-tab': tab.id },
			el( 'button', { type: 'button', class: 'rf-er-tab__name', text: tab.name, onclick: tab.open } ),
			el( 'button', { type: 'button', class: 'rf-er-tab__lock', 'aria-label': tab.lock, onclick: () => toggleLock( tab.id ) }, padlock() ) ) ),
		el( 'button', { type: 'button', class: 'rf-er-tabs__close', 'aria-label': __( 'Hide the panel', 'refraction' ), title: __( 'Hide the panel', 'refraction' ), onclick: hidePanel },
			el( 'i', { class: 'rficon-close', 'aria-hidden': 'true' } ) ) );

	edit = el( 'button', { type: 'button', class: 'rf-er-edit', onclick: () => chosen() && openSettings( chosen() ) },
		el( 'i', { class: 'rficon-edit', 'aria-hidden': 'true' } ), el( 'span' ) );

	wrapper.append( row, edit );
	updateTabs();
}

export function updateTabs() {
	if ( ! row ) {
		return;
	}

	const body = document.body;
	const shown = shownTab();
	const container = shown && isLocked( shown ) ? chosen() : null;

	body.classList.toggle( 'rf-er-has-tabs', !! shown || ( ! body.classList.contains( 'rf-er-panel-off' ) && $e.routes.isPartOf( 'panel/editor' ) ) );
	body.classList.toggle( 'rf-er-at-elements', 'elements' === shown );
	body.classList.toggle( 'rf-er-has-edit', !! container );

	TABS.forEach( ( { id } ) => {
		const tab = row.querySelector( `[data-tab="${ id }"]` );
		const lock = tab.querySelector( '.rf-er-tab__lock' );
		const on = isLocked( id );

		tab.classList.toggle( 'is-on', id === shown );
		tab.classList.toggle( 'is-locked', on );
		tab.querySelector( '.rf-er-tab__name' ).setAttribute( 'aria-pressed', id === shown ? 'true' : 'false' );
		lock.setAttribute( 'aria-pressed', on ? 'true' : 'false' );
		lock.title = on
			? __( 'Locked: this tab stays when you choose an element. Press to unlock.', 'refraction' )
			: __( 'Lock: stay on this tab when you choose an element', 'refraction' );
	} );

	if ( container ) {
		/* Translators: %s: Element name. */
		edit.lastChild.textContent = sprintf( __( 'Edit %s', 'refraction' ), refraction.getElementData( container.model )?.title || container.label );
	}
}

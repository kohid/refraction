/**
 * The head of the right side: Elements (with a lock: choosing an element then leaves Elements showing) and the chosen
 * element's Settings as two tabs, and the pin. Also the pin button the left side uses.
 */
import { el } from './dom';
import { chosen, isLocked, isPinned, openSettings, showElements, toggleLock, togglePin } from './sides';

const { __ } = wp.i18n;

let row = null;

const picture = ( name, drawing ) => {
	const holder = el( 'span', { class: name, 'aria-hidden': 'true' } );

	holder.innerHTML = `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${ drawing }</svg>`;

	return holder;
};

export function pinButton( side ) {
	return el( 'button', { type: 'button', class: 'rf-er-pin', 'data-side': side, 'aria-label': 'left' === side ? __( 'Keep this side open', 'refraction' ) : __( 'Keep this panel open', 'refraction' ), onclick: () => togglePin( side ) },
		picture( 'rf-er-pin__art', '<path d="M6 2.2h4l-.5 4.1 2.3 2.4H4.2l2.3-2.4z"/><path d="M8 8.7v5"/>' ) );
}

export function drawTabs() {
	const wrapper = document.getElementById( 'refraction-editor-wrapper' );

	if ( ! wrapper || row ) {
		return;
	}

	row = el( 'div', { class: 'rf-er-tabs', role: 'group', 'aria-label': __( 'Panel', 'refraction' ) },
		el( 'div', { class: 'rf-er-tab', 'data-tab': 'elements' },
			el( 'button', { type: 'button', class: 'rf-er-tab__name', text: __( 'Elements', 'refraction' ), onclick: showElements } ),
			el( 'button', { type: 'button', class: 'rf-er-tab__lock', 'aria-label': __( 'Keep Elements open', 'refraction' ), onclick: toggleLock },
				picture( 'rf-er-tab__padlock', '<path class="rf-er-tab__shackle" d="M5.2 7.2V5a2.8 2.8 0 0 1 5.6 0v2.2"/><rect x="3.2" y="7.2" width="9.6" height="6.6" rx="1.6"/>' ) ) ),
		el( 'div', { class: 'rf-er-tab', 'data-tab': 'settings' },
			el( 'button', { type: 'button', class: 'rf-er-tab__name', text: __( 'Settings', 'refraction' ), onclick: () => chosen() && openSettings( chosen() ) } ) ),
		pinButton( 'right' ) );

	wrapper.append( row );
	updateTabs();
}

export function updateTabs() {
	if ( ! row ) {
		return;
	}

	const shown = $e.routes.isPartOf( 'panel/editor' ) ? 'settings' : 'elements';
	const locked = isLocked();
	const lock = row.querySelector( '.rf-er-tab__lock' );
	const settings = row.querySelector( '[data-tab="settings"] .rf-er-tab__name' );

	document.body.classList.toggle( 'rf-er-at-elements', $e.routes.isPartOf( 'panel/elements' ) );
	row.querySelectorAll( '.rf-er-tab' ).forEach( ( tab ) => {
		const on = tab.dataset.tab === shown;

		tab.classList.toggle( 'is-on', on );
		tab.querySelector( '.rf-er-tab__name' ).setAttribute( 'aria-pressed', on ? 'true' : 'false' );
	} );

	settings.disabled = ! chosen() && 'settings' !== shown;
	settings.title = settings.disabled ? __( 'Choose an element on the page first', 'refraction' ) : '';
	lock.parentNode.classList.toggle( 'is-locked', locked );
	lock.setAttribute( 'aria-pressed', locked ? 'true' : 'false' );
	lock.title = locked
		? __( 'Locked: Elements stays when you choose an element. Press to unlock.', 'refraction' )
		: __( 'Lock: stay on Elements when you choose an element', 'refraction' );

	document.querySelectorAll( '.rf-er-pin' ).forEach( ( pin ) => {
		const on = isPinned( pin.dataset.side );

		pin.setAttribute( 'aria-pressed', on ? 'true' : 'false' );
		pin.title = on
			? __( 'Pinned: stays beside the page. Press to let it slide away.', 'refraction' )
			: __( 'Pin: keep it open beside the page', 'refraction' );
	} );
}

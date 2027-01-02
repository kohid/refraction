/**
 * One panel at a time, against the right edge of the screen.
 *
 * The settings panel (Elements, an element's settings, Site Settings, History...) and Structure share one place at
 * the right edge: opening one closes the other. The panel's × only hides it (body.rf-er-panel-off); it no longer
 * switches the editor to preview mode, which also hid the editing handles. The rail's buttons bring it back, and so
 * does choosing an element on the page.
 *
 * Elements and Structure are two tabs over that place (tabs.js), each with a lock (0.230.0): choosing an element then
 * selects it and the tab stays, until its settings are asked for by name (the button at the foot, the right-click menu).
 */

const LOCKS = 'refraction-panel-locks';
let locks = {};

try {
	locks = JSON.parse( localStorage.getItem( LOCKS ) ) || {};
} catch ( e ) {}

export const isLocked = ( tab ) => !! locks[ tab ];

export function toggleLock( tab ) {
	locks = { ...locks, [ tab ]: ! locks[ tab ] };

	try {
		localStorage.setItem( LOCKS, JSON.stringify( locks ) );
	} catch ( e ) {}

	changed();
}

// Which of the two tabs is showing: 'elements', 'structure' or ''.
export function shownTab() {
	if ( structureOpen() ) {
		return 'structure';
	}

	return ! panelHidden() && $e.routes.isPartOf( 'panel/elements' ) ? 'elements' : '';
}

export function openSettings( container ) {
	showPanel();
	$e.run( 'panel/editor/open', { model: container.model, view: container.view } );
}

let changed = () => {};

export function onDockChange( fn ) {
	changed = fn;
}

export function structureOpen() {
	return document.body.classList.contains( 'rf-er-structure' );
}

export function panelHidden() {
	return document.body.classList.contains( 'rf-er-panel-off' );
}

export function toggleStructure( open = ! structureOpen() ) {
	document.body.classList.toggle( 'rf-er-structure', open );

	try {
		if ( open && ! refraction.navigator?.isOpen?.() ) {
			$e.run( 'navigator/open' );
		} else if ( ! open && refraction.navigator?.isOpen?.() ) {
			$e.run( 'navigator/close' );
		}
	} catch ( e ) {}

	changed();
}

export function hidePanel() {
	document.body.classList.add( 'rf-er-panel-off' );

	if ( structureOpen() ) {
		toggleStructure( false );
	}

	changed();
}

export function showPanel() {
	document.body.classList.remove( 'rf-er-panel-off' );

	if ( structureOpen() ) {
		toggleStructure( false );
	}

	changed();
}

export function initDock() {
	const body = document.body;

	// Docked at the right edge, beside the page (the page makes room), whatever was stored before. The panel region
	// reads its stored side after this module can start, so it is put right again whenever it lands elsewhere.
	const right = () => {
		try {
			if ( refraction.panel?.setDock && 'right' !== refraction.panel.dockSide ) {
				refraction.panel.setDock( 'right' );
			}
		} catch ( e ) {}

		return !! refraction.panel?.setDock;
	};

	// On a slow load the region is made long after this starts: wait for it instead of trusting a delay, or the panel
	// stays at the left.
	const untilThere = () => {
		if ( ! right() ) {
			setTimeout( untilThere, 100 );
		}
	};

	untilThere();

	setTimeout( right, 0 );
	setTimeout( right, 600 );
	window.addEventListener( 'refraction/panel/dock', ( event ) => 'right' !== event.detail?.side && setTimeout( right, 0 ) );

	body.classList.add( 'refraction-panel--beside' );

	// Not dragged away by its header (dragging it off the edge would float it).
	try {
		refraction.panel?.$el?.draggable?.( 'option', 'disabled', true );
	} catch ( e ) {}

	// The panel's × hides the panel only. Capture phase: the header's own handler (preview mode) never runs.
	document.addEventListener( 'click', ( event ) => {
		if ( event.target.closest?.( '#refraction-panel-header .rf-panel-hide' ) ) {
			event.preventDefault();
			event.stopImmediatePropagation();
			hidePanel();
		}
	}, true );

	// A name in Structure is renamed by double-clicking it. The first click opens the element's settings, so Structure
	// stays long enough for a second one, and for as long as the name is being typed.
	const DOUBLE_CLICK = 350;
	let nameClicked = 0;
	let waiting = 0;

	document.addEventListener( 'click', ( event ) => {
		nameClicked = event.target.closest?.( '#refraction-navigator .refraction-navigator__element__title__text' ) ? Date.now() : 0;
	}, true );

	refraction.hooks.addFilter( 'panel/selection/opens-settings', ( opens ) => opens && ! ( 'elements' === shownTab() && isLocked( 'elements' ) ) );
	refraction.hooks.addAction( 'panel/settings-requested', openSettings );

	// Any panel page opening (a rail button, choosing an element, Site Settings...) shows the panel, in place of
	// Structure.
	$e.routes.on( 'run:after', ( component, route ) => {
		if ( 'string' !== typeof route || ! route.startsWith( 'panel/' ) || ( ! panelHidden() && ! structureOpen() ) ) {
			return;
		}

		clearTimeout( waiting );

		// Locked: the settings of what is chosen wait behind Structure. Page Settings, History... still open.
		if ( structureOpen() && isLocked( 'structure' ) && /^panel\/(editor|elements)\//.test( route ) ) {
			return;
		}

		if ( structureOpen() && Date.now() - nameClicked < DOUBLE_CLICK ) {
			waiting = setTimeout( () => {
				if ( ! document.querySelector( '#refraction-navigator [contenteditable="true"]' ) ) {
					showPanel();
				}
			}, DOUBLE_CLICK );
			return;
		}

		showPanel();
	} );
}

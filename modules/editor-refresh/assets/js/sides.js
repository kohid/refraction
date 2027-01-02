/**
 * The page fills the editor; the panels float over it and wait behind the four edges of the screen (0.231.0).
 *
 * left   the editor's buttons and Structure; Site Settings, Page Settings, History... take Structure's place
 * right  Elements and the chosen element's settings
 * top    what is being edited: its type and its name
 * bottom the screen sizes
 *
 * An edge opens by hovering, pressing it or Enter; going back to the page closes it. Nothing closes while it is in use
 * (a held button, an open list, typing). Choosing an element never covers the page: its settings wait behind the right
 * edge. Whatever asks for a panel by name (a button, "Edit Heading", "+" on the page, a shortcut) opens its side.
 * A pin keeps the left or right side open, and the page makes room for it.
 *
 * #refraction-panel is one region: its route says which side it is on (RIGHT, otherwise left).
 */
import { el } from './dom';

const { __ } = wp.i18n;

const RIGHT = /^panel\/(elements|editor)(\/|$)/;
const DWELL = { left: 140, right: 140, bottom: 140, top: 260 }; // The top container's handles are at the top edge.
const LEAVE = 350;
const TYPING = 2000;
const INSIDE = {
	left: '.rf-er-rail, #refraction-navigator, .rf-er-at-left #refraction-panel',
	right: '.rf-er-tabs, body:not(.rf-er-at-left) #refraction-panel',
	top: '.rf-er-bar',
	bottom: '.rf-er-sizebar',
};
// Lists and windows drawn outside the panel that belong to it.
const POPUPS = '.select2-container--open, .pcr-app.visible, .rf-er-menu, .rf-er-sizes, .rf-er-pal, .dialog-widget:not(#refraction-toast), .media-modal, .MuiPopover-root, .MuiDialog-root, .refraction-context-menu, .mce-inline-toolbar-grp, .mce-floatpanel, #wp-link-wrap, .wplink-autocomplete';

const stored = ( key ) => {
	try {
		return JSON.parse( localStorage.getItem( key ) ) || {};
	} catch ( e ) {
		return {};
	}
};
const store = ( key, value ) => {
	try {
		localStorage.setItem( key, JSON.stringify( value ) );
	} catch ( e ) {}
};

const LOCKS = 'refraction-panel-locks';
const PINS = 'refraction-sides';
const SEEN = 'refraction-sides-seen';

let locks = stored( LOCKS );
let pins = stored( PINS );
let changed = () => {};
const edges = {};
const open = new Set();
let visited = false; // The pointer has been in the open side: leaving it may close it.
let keyed = ''; // The side opened by the keyboard, which Esc gives back to its edge.
let quiet = false; // The panel's page is changing by itself (a selection, a document loading): nothing opens.
let held = false;
let typed = 0;
let waiting = 0;
let leaving = 0;

const body = document.body;
const route = () => $e.routes.getCurrent?.( 'panel' ) || '';
const sideOf = ( name ) => ( RIGHT.test( name ) ? 'right' : 'left' );

export const onSidesChange = ( fn ) => ( changed = fn );
export const isPinned = ( side ) => !! pins[ side ];
export const isOpen = ( side ) => open.has( side ) || isPinned( side );
export const isLocked = () => !! locks.elements;
export const atLeft = () => body.classList.contains( 'rf-er-at-left' );
export const inSiteSettings = () => $e.routes.isPartOf( 'panel/global' ) || 'kit' === refraction.documents?.getCurrent?.()?.config?.type;

export const chosen = () => {
	const elements = refraction.selection?.getElements?.() || [];

	return 1 === elements.length && elements[ 0 ].model ? elements[ 0 ] : null;
};

export function toggleLock() {
	locks = { elements: ! locks.elements };
	store( LOCKS, locks );
	changed();
}

export function togglePin( side ) {
	pins = { ...pins, [ side ]: ! pins[ side ] };
	store( PINS, pins );

	// Unpinned under the pointer: it goes when the pointer does.
	if ( ! pins[ side ] ) {
		open.add( side );
		visited = true;
	}

	paint();
}

function quietly( fn ) {
	quiet = true;

	try {
		return fn();
	} finally {
		quiet = false;
	}
}

/* ---------- Showing and hiding ---------- */

function paint() {
	Object.keys( INSIDE ).forEach( ( side ) => {
		const on = isOpen( side );

		body.classList.toggle( `rf-er-open-${ side }`, on );
		body.classList.toggle( `rf-er-pin-${ side }`, isPinned( side ) );
		edges[ side ]?.setAttribute( 'aria-expanded', on ? 'true' : 'false' );
	} );
	changed();
}

export function show( side ) {
	clearTimeout( leaving );

	if ( 'right' === side && atLeft() ) {
		if ( inSiteSettings() ) {
			return;
		}

		backToElement();
	}

	if ( ! open.has( side ) ) {
		open.clear();
		open.add( side );
		visited = false;
	}

	paint();
}

export function hide( side ) {
	open.delete( side );

	// Pinned, the right side takes its panel back from the page that was showing at the left.
	if ( 'left' === side && isPinned( 'right' ) && ! isPinned( 'left' ) && atLeft() && ! inSiteSettings() ) {
		backToElement();
	}

	paint();
}

function hideAll() {
	clearTimeout( leaving );
	clearTimeout( waiting );
	keyed = '';
	[ ...open ].forEach( hide );
}

// The panel goes back to the chosen element's settings, or to Elements; the left side to Structure.
function backToElement() {
	const element = isLocked() ? null : chosen();

	quietly( () => element
		? $e.run( 'panel/editor/open', { model: element.model, view: element.view } )
		: $e.route( 'panel/elements/categories' ) );
}

function leaveSiteSettings() {
	try {
		return Promise.resolve( $e.run( 'panel/global/close' ) ).catch( () => {} );
	} catch ( e ) {
		return Promise.resolve();
	}
}

// Runs `then` with the page being edited (Site Settings is a document of its own: it closes first).
export function outOfSiteSettings( then ) {
	return inSiteSettings() ? leaveSiteSettings().then( then ) : then();
}

export function showStructure() {
	show( 'left' );

	return outOfSiteSettings( () => {
		if ( atLeft() ) {
			backToElement();
		}

		show( 'left' );
	} );
}

export function showElements() {
	$e.route( 'panel/elements/categories' );
}

export function openSettings( container ) {
	$e.run( 'panel/editor/open', { model: container.model, view: container.view } );
	show( 'right' ); // By name, also when the same press chose it.
}

/* ---------- The panel region follows its route ---------- */

function place() {
	const side = sideOf( route() );
	const left = 'left' === side;

	try {
		if ( refraction.panel?.setDock && side !== refraction.panel.dockSide ) {
			refraction.panel.setDock( side );
		}
	} catch ( e ) {}

	if ( left !== atLeft() ) {
		// Straight to its new side, not across the page.
		body.classList.add( 'rf-er-jump' );
		body.classList.toggle( 'rf-er-at-left', left );
		void document.getElementById( 'refraction-panel' )?.offsetWidth;
		body.classList.remove( 'rf-er-jump' );
	}
}

function followRoutes() {
	$e.routes.on( 'run:after', ( component, name ) => {
		if ( 'string' === typeof name && name.startsWith( 'panel/' ) ) {
			place();
		}
	} );

	// A panel asked for by name opens its side, also when that page is already behind the edge (no route runs then).
	const to = $e.routes.to;

	$e.routes.to = function( name, args, ...rest ) {
		const result = to.call( this, name, args, ...rest );

		if ( ! quiet && 'string' === typeof name ) {
			if ( name.startsWith( 'panel/' ) ) {
				place();
				show( sideOf( name ) );
			} else if ( 'navigator' === name && args?.reOpen ) {
				showStructure();
			}
		}

		return result;
	};

	// A selection, a deletion or a document that loads changes the panel's page by itself.
	refraction.hooks.addFilter( 'panel/selection/opens-settings', ( opens ) => {
		if ( ! opens || ( isLocked() && $e.routes.isPartOf( 'panel/elements' ) ) ) {
			return false;
		}

		quiet = true;
		setTimeout( () => ( quiet = false ), 0 );

		return true;
	} );
	$e.commandsInternal.on( 'run:before', ( component, command ) => {
		if ( 'panel/open-default' === command ) {
			quiet = true;
			setTimeout( () => ( quiet = false ), 0 );
		}
	} );
	refraction.hooks.addAction( 'panel/settings-requested', openSettings );
}

// Structure is always drawn, behind the left edge. Ctrl I and its command used to open and close it: now its side.
function keepStructure() {
	let own = false;
	const ensure = () => {
		if ( refraction.navigator?.isOpen && ! refraction.navigator.isOpen() && refraction.config.document?.panel?.has_elements && ! body.classList.contains( 'refraction-editor-preview' ) ) {
			own = true;

			try {
				$e.run( 'navigator/open' );
			} catch ( e ) {}

			own = false;
		}
	};

	$e.commands.on( 'run:after', ( component, command, args ) => {
		if ( own ) {
			return;
		}

		if ( 'navigator/close' === command ) {
			ensure();

			if ( open.has( 'left' ) ) {
				hide( 'left' );
			} else {
				showStructure();
			}
		} else if ( 'navigator/open' === command && ! args?.expandAllElements ) {
			showStructure();
		}
	} );
	refraction.on( 'document:loaded', () => setTimeout( ensure, 0 ) );
	ensure();
}

/* ---------- The edges ---------- */

const popupOpen = () => [ ...document.querySelectorAll( POPUPS ) ].some( ( node ) => node.checkVisibility() );
const inUse = () => held || Date.now() - typed < TYPING || popupOpen();

function leave() {
	clearTimeout( leaving );
	leaving = setTimeout( function tick() {
		if ( inUse() ) {
			leaving = setTimeout( tick, 300 );
		} else {
			hideAll();
		}
	}, LEAVE );
}

function enter( side ) {
	show( side );

	// By the keyboard: into the side, and back to its edge with Esc.
	keyed = side;
	requestAnimationFrame( () => requestAnimationFrame( () => {
		[ ...document.querySelectorAll( INSIDE[ side ] ) ].flatMap( ( box ) => [ ...box.querySelectorAll( 'button:not(:disabled), a[href], input' ) ] )
			.find( ( node ) => node.checkVisibility( { visibilityProperty: true } ) )?.focus( { preventScroll: true } );
	} ) );
}

function drawEdges( wrapper ) {
	const names = {
		left: __( 'Show the editor’s buttons and Structure', 'refraction' ),
		right: __( 'Show Elements and settings', 'refraction' ),
		top: __( 'Show the page’s name', 'refraction' ),
		bottom: __( 'Show the screen sizes', 'refraction' ),
	};

	Object.keys( INSIDE ).forEach( ( side ) => {
		edges[ side ] = el( 'button', {
			type: 'button',
			class: 'rf-er-edge',
			'data-side': side,
			'aria-label': names[ side ],
			'aria-expanded': 'false',
			onmouseenter: () => {
				clearTimeout( waiting );
				waiting = setTimeout( () => show( side ), DWELL[ side ] );
			},
			onmouseleave: () => clearTimeout( waiting ),
			onclick: ( event ) => ( 0 === event.detail ? enter( side ) : show( side ) ),
		} );
		wrapper.append( edges[ side ] );
	} );
}

function followPointer() {
	document.addEventListener( 'mouseover', ( { target } ) => {
		if ( ! open.size || ! target.closest ) {
			return;
		}

		if ( target.closest( '#refraction-preview' ) ) {
			if ( visited ) {
				leave();
			}

			return;
		}

		clearTimeout( leaving );
		visited = visited || [ ...open ].some( ( side ) => target.closest( INSIDE[ side ] ) );
	}, true );

	// While a button pressed out here is held, the page's frame lets the pointer through: it kept the moves and the
	// release to itself, so a panel's edge dragged over it did not follow. A dragged widget (pointercancel) needs it.
	const hold = ( on ) => {
		held = on;
		body.classList.toggle( 'rf-er-held', on );
	};

	document.addEventListener( 'pointerdown', () => hold( true ), true );
	[ 'pointerup', 'pointercancel', 'dragstart', 'dragend' ].forEach( ( name ) => document.addEventListener( name, () => hold( false ), true ) );
	window.addEventListener( 'blur', () => hold( false ) );
	document.addEventListener( 'input', ( { target } ) => {
		if ( target.closest?.( '#refraction-panel, #refraction-navigator' ) ) {
			typed = Date.now();
		}
	}, true );

	// A widget dragged out of Elements: the panel slides off the page it is going to. It stays drawn until the drag
	// ends, as the browser stops a drag whose element is gone.
	document.addEventListener( 'dragstart', ( { target } ) => {
		if ( target.closest?.( '#refraction-panel' ) && ! isPinned( 'right' ) && $e.routes.isPartOf( 'panel/elements' ) ) {
			body.classList.add( 'rf-er-dragging' );
			setTimeout( hideAll, 120 );
		}
	}, true );
	document.addEventListener( 'dragend', () => body.classList.remove( 'rf-er-dragging' ), true );

	document.addEventListener( 'keydown', ( event ) => {
		if ( 'Escape' === event.key && keyed && open.has( keyed ) && event.target.closest?.( INSIDE[ keyed ] ) && ! popupOpen() ) {
			const edge = edges[ keyed ];

			event.stopPropagation();
			hideAll();
			edge.focus();
		}
	}, true );

	// Pressing the page closes what is open. Its frame keeps its pointer to itself, and is made anew on a reload.
	const bind = () => {
		const page = refraction.$previewContents?.[ 0 ];

		if ( page && ! page.rfSides ) {
			page.rfSides = true;
			page.addEventListener( 'pointerdown', () => open.size && hideAll(), true );
		}
	};

	refraction.on( 'preview:loaded', bind );
	refraction.on( 'document:loaded', bind );
	bind();
}

// The first time, both panels show and slide behind their edges: that is where they are.
function firstTime() {
	if ( localStorage.getItem( SEEN ) ) {
		return;
	}

	store( SEEN, 1 );
	open.add( 'left' );
	open.add( 'right' );
	paint();
	setTimeout( () => ! visited && hideAll(), 2200 );
}

export function initSides() {
	const wrapper = document.getElementById( 'refraction-editor-wrapper' );

	body.classList.add( 'refraction-panel--beside' );
	drawEdges( wrapper );
	followRoutes();
	keepStructure();
	followPointer();
	place();
	paint();

	// The panel region can be made after this starts, and reads the side it was docked to then.
	const untilThere = () => ( refraction.panel?.setDock ? place() : setTimeout( untilThere, 100 ) );

	untilThere();

	// Not dragged away by its header (dragging it off the edge would float it).
	try {
		refraction.panel?.$el?.draggable?.( 'option', 'disabled', true );
	} catch ( e ) {}

	try {
		firstTime();
	} catch ( e ) {}
}

// The right edge lights up while an element's settings wait behind it.
export function updateEdges() {
	const element = chosen();

	edges.right?.classList.toggle( 'is-ready', !! element && ! isOpen( 'right' ) );
	body.classList.toggle( 'rf-er-in-site', inSiteSettings() );
}

/**
 * The editor around the panel: the icon rail, the page frame's label, the breadcrumb under the page, Structure
 * docked in a column beside the panel, and the colours and fonts on the Site Settings menu.
 */
import { current, reach, paint } from './devices';
import { plain } from './values';
import { openPalette } from './palette';

const { __ } = wp.i18n;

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

const routeIs = ( route ) => {
	try {
		return $e.routes.is( route );
	} catch ( e ) {
		return false;
	}
};

const routeStarts = ( prefix ) => ( $e.routes.getCurrent?.( 'panel' ) || '' ).startsWith( prefix );

/* ---------- Structure, docked in its own column beside the panel ---------- */

export function structureOpen() {
	return document.body.classList.contains( 'rf-er-structure' );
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

	updateRail();
}

/* ---------- Rail ---------- */

const RAIL = () => [
	{ id: 'add', icon: 'rficon-plus', label: __( 'Add elements', 'refraction' ), run: () => {
		$e.route( 'panel/elements/categories' );
	}, on: () => routeStarts( 'panel/elements' ) },
	{ id: 'structure', icon: 'rficon-navigator', label: __( 'Structure', 'refraction' ), run: () => toggleStructure(), on: structureOpen },
	{ id: 'site', icon: 'rficon-adjust', label: __( 'Site Settings', 'refraction' ), run: () => {
		$e.run( 'panel/global/open' );
	}, on: () => routeStarts( 'panel/global' ) },
	{ id: 'templates', icon: 'rficon-folder', label: __( 'Templates', 'refraction' ), run: () => $e.run( 'library/open' ), on: () => false },
	{ id: 'history', icon: 'rficon-history', label: __( 'History', 'refraction' ), run: () => {
		$e.route( 'panel/history/actions' );
	}, on: () => routeStarts( 'panel/history' ) },
	{ id: 'search', icon: 'rficon-search', label: __( 'Search everything (Ctrl K)', 'refraction' ), run: () => openPalette(), on: () => false },
	{ id: 'claude', icon: 'rficon-ai', label: __( 'Ask Claude', 'refraction' ), run: askClaude, on: () => false, when: () => !! askClaudeButton() },
];

const RAIL_FOOT = () => [
	{ id: 'shortcuts', icon: 'rficon-info-circle-o', label: __( 'Keyboard shortcuts', 'refraction' ), run: () => $e.run( 'shortcuts/open' ), on: () => false },
	{ id: 'prefs', icon: 'rficon-settings', label: __( 'Editor preferences', 'refraction' ), run: () => {
		$e.route( 'panel/editor-preferences' );
	}, on: () => routeIs( 'panel/editor-preferences' ) },
];

function askClaudeButton() {
	return document.querySelector( '#refraction-editor-wrapper-v2 [aria-label="Ask Claude"], #refraction-editor-wrapper-v2 [data-ask-claude="open"]' );
}

function askClaude() {
	askClaudeButton()?.click();
}

let rail = null;

function railButton( item ) {
	return el( 'button', {
		type: 'button',
		class: 'rf-er-rail__btn',
		'data-rail': item.id,
		'aria-label': item.label,
		'data-tip': item.label,
		onclick: () => {
			item.run();
			setTimeout( updateRail, 50 );
		},
	}, el( 'i', { class: item.icon, 'aria-hidden': 'true' } ) );
}

export function drawRail() {
	const wrapper = document.getElementById( 'refraction-editor-wrapper' );

	if ( ! wrapper || rail ) {
		return;
	}

	rail = el( 'nav', { class: 'rf-er-rail', 'aria-label': __( 'Editor', 'refraction' ) },
		el( 'div', { class: 'rf-er-rail__group' }, RAIL().map( railButton ) ),
		el( 'div', { class: 'rf-er-rail__group' }, RAIL_FOOT().map( railButton ) ) );

	wrapper.prepend( rail );
	// Docked Structure starts where the editor does (under the top bar). The top bar is a React app that can render
	// after this runs, so the value follows it instead of being measured once.
	const measure = () => document.body.style.setProperty( '--rf-er-top', Math.round( wrapper.getBoundingClientRect().top ) + 'px' );
	const topBar = document.getElementById( 'refraction-editor-wrapper-v2' ) || wrapper.previousElementSibling;

	measure();

	if ( window.ResizeObserver ) {
		const watch = new ResizeObserver( measure );

		watch.observe( document.body );

		if ( topBar ) {
			watch.observe( topBar );
		}
	}

	updateRail();
}

export function updateRail() {
	if ( ! rail ) {
		return;
	}

	[ ...RAIL(), ...RAIL_FOOT() ].forEach( ( item ) => {
		const b = rail.querySelector( `[data-rail="${ item.id }"]` );

		if ( ! b ) {
			return;
		}

		const on = !! item.on();

		b.classList.toggle( 'is-on', on );
		b.setAttribute( 'aria-pressed', on ? 'true' : 'false' );
		b.hidden = item.when ? ! item.when() : false;
	} );
}

/* ---------- The page frame's label ---------- */

export function drawFrame() {
	const preview = document.getElementById( 'refraction-preview' );

	if ( ! preview ) {
		return;
	}

	let label = preview.querySelector( '.rf-er-frame-label' );

	if ( ! label ) {
		label = el( 'div', { class: 'rf-er-frame-label', role: 'status' } );
		preview.prepend( label );
	}

	paint();
	label.textContent = reach( current() );
}

/* ---------- Desktop canvas that fits the space ---------- */

// The Desktop canvas is kept at least as wide as the desktop breakpoint, so desktop styles apply. With the rail and
// Structure open there is often less room than that, and upstream simply cuts the page off on the right. Instead the
// whole canvas is scaled down to fit: the page still lays out at desktop width, just drawn smaller.
let fitObserver = null;

export function fitCanvas() {
	const preview = document.getElementById( 'refraction-preview' );
	const body = document.body;

	if ( ! preview ) {
		return;
	}

	const desktop = 'desktop' === current() && ! body.classList.contains( 'refraction-editor-preview' );
	const need = ( refraction.breakpoints?.getBreakpointValues?.()?.tablet || 1024 ) + 1;
	const style = getComputedStyle( preview );
	const room = preview.clientWidth - parseFloat( style.paddingLeft ) - parseFloat( style.paddingRight );
	const fit = desktop && room > 0 && room < need ? Math.max( 0.4, room / need ) : 1;

	body.classList.toggle( 'rf-er-fit', fit < 1 );
	body.style.setProperty( '--rf-er-fit', String( Math.round( fit * 1000 ) / 1000 ) );
	body.style.setProperty( '--rf-er-fit-w', need + 'px' );

	if ( ! fitObserver && window.ResizeObserver ) {
		fitObserver = new ResizeObserver( () => fitCanvas() );
		fitObserver.observe( preview );
	}
}

/* ---------- Breadcrumb ---------- */

function nameOf( container ) {
	const title = container.settings?.get?.( '_title' );

	if ( title ) {
		return title;
	}

	if ( 'document' === container.type ) {
		return __( 'Page', 'refraction' );
	}

	return container.label || container.model?.get?.( 'widgetType' ) || container.type;
}

function iconOf( container ) {
	if ( 'document' === container.type ) {
		return 'rficon-document-file';
	}

	const type = container.model?.get?.( 'widgetType' );

	if ( type ) {
		return refraction.widgetsCache?.[ type ]?.icon || 'rficon-apps';
	}

	return refraction.widgetsCache?.[ container.model?.get?.( 'elType' ) ]?.icon || 'rficon-container';
}

function select( container ) {
	if ( 'document' === container.type ) {
		$e.run( 'document/elements/deselect-all' );
		$e.run( 'panel/page-settings/settings' );

		return;
	}

	$e.run( 'document/elements/select', { container } );
	$e.run( 'panel/editor/open', { model: container.model, view: container.view } );
	container.view?.el?.scrollIntoView?.( { block: 'nearest' } );
}

let crumbs = null;

export function drawCrumbs() {
	const preview = document.getElementById( 'refraction-preview' );

	if ( ! preview ) {
		return;
	}

	if ( ! crumbs ) {
		crumbs = el( 'nav', { class: 'rf-er-crumbs', 'aria-label': __( 'Where the selection is', 'refraction' ) } );
		preview.append( crumbs );
	}

	const selected = refraction.selection?.getElements?.() || [];

	crumbs.textContent = '';

	if ( 1 !== selected.length ) {
		crumbs.hidden = true;

		return;
	}

	const chain = [];

	for ( let c = selected[ 0 ]; c; c = c.parent ) {
		chain.unshift( c );

		if ( 'document' === c.type ) {
			break;
		}
	}

	chain.forEach( ( c, i ) => {
		if ( i ) {
			crumbs.append( el( 'i', { class: 'rficon-chevron-right rf-er-crumbs__sep', 'aria-hidden': 'true' } ) );
		}

		const last = i === chain.length - 1;

		crumbs.append( el( 'button', {
			type: 'button',
			class: 'rf-er-crumbs__item' + ( last ? ' is-current' : '' ),
			'aria-current': last ? 'true' : null,
			onclick: () => ! last && select( c ),
		}, el( 'i', { class: iconOf( c ), 'aria-hidden': 'true' } ), el( 'span', { text: nameOf( c ) } ) ) );
	} );
	crumbs.hidden = false;
}

/* ---------- Site Settings menu: colours and fonts shown ---------- */

export function drawSiteMenu() {
	const menu = document.querySelector( '#refraction-panel-page-menu, #refraction-kit-panel' ) || document.querySelector( '.refraction-panel-menu-items' )?.closest( '#refraction-panel-content-wrapper' );
	const kit = refraction.documents?.get?.( refraction.config.kit_id );
	const settings = kit?.container?.settings;

	if ( ! menu || ! settings || ! routeStarts( 'panel/global' ) ) {
		return;
	}

	const colorsItem = menu.querySelector( '.refraction-panel-menu-item-global-colors' );
	const fontsItem = menu.querySelector( '.refraction-panel-menu-item-global-typography' );

	if ( colorsItem && ! colorsItem.querySelector( '.rf-er-swatches' ) ) {
		const all = [ ...( plain( settings.get( 'system_colors' ) ) || [] ), ...( plain( settings.get( 'custom_colors' ) ) || [] ) ].filter( ( c ) => c.color );
		const row = el( 'div', { class: 'rf-er-swatches', 'aria-hidden': 'true' } );

		all.slice( 0, 8 ).forEach( ( c ) => row.append( el( 'i', { style: 'background:' + c.color, title: c.title } ) ) );

		if ( all.length > 8 ) {
			row.append( el( 'span', { text: '+' + ( all.length - 8 ) } ) );
		}

		colorsItem.append( row );
	}

	if ( fontsItem && ! fontsItem.querySelector( '.rf-er-fonts' ) ) {
		const fonts = ( plain( settings.get( 'system_typography' ) ) || [] ).slice( 0, 2 );
		const row = el( 'div', { class: 'rf-er-fonts', 'aria-hidden': 'true' } );

		fonts.forEach( ( f ) => {
			const family = f.typography_font_family || '';

			row.append( el( 'span', { class: 'rf-er-fonts__sample', style: family ? `font-family:"${ family }"` : '' },
				el( 'b', { text: 'Aa' } ), el( 'small', { text: [ f.title, family ].filter( Boolean ).join( ', ' ) } ) ) );
		} );

		if ( fonts.length ) {
			fontsItem.append( row );
		}
	}
}

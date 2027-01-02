/**
 * The editor around the page: the left side's buttons, the top bar (the size, its live width, the breadcrumb), the
 * Desktop canvas that fits, and the colours and fonts on the Site Settings menu. When they show: sides.js.
 */
import { current, reach, paint, shortName, iconOf as deviceIcon } from './devices';
import { plain } from './values';
import { openPalette } from './palette';
import { el } from './dom';
import { atLeft, isOpen, outOfSiteSettings, show, showStructure } from './sides';
import { railLogo, railFoot, drawSizes, updateSizes, fillLogo } from './topbar';
import { pinButton } from './tabs';

const { __ } = wp.i18n;

const routeStarts = ( prefix ) => ( $e.routes.getCurrent?.( 'panel' ) || '' ).startsWith( prefix );

/* ---------- The left side's buttons ---------- */

// A button that opens a panel page brings Structure back when pressed again (its page is already showing).
const panelItem = ( id, icon, label, open, on ) => ( {
	id,
	icon,
	label,
	on,
	run: () => {
		if ( on() && isOpen( 'left' ) ) {
			showStructure();
		} else if ( 'site' === id ) {
			open();
		} else {
			outOfSiteSettings( open );
		}
	},
} );

const HEAD = [
	{ id: 'structure', icon: 'rficon-navigator', label: __( 'Structure', 'refraction' ), run: showStructure, on: () => ! atLeft() },
	panelItem( 'site', 'rficon-adjust', __( 'Site Settings', 'refraction' ), () => {
		show( 'left' ); // It takes a moment to load.
		$e.run( 'panel/global/open' );
	}, () => routeStarts( 'panel/global' ) ),
	panelItem( 'page', 'rficon-cog', __( 'Page settings', 'refraction' ), () => $e.route( 'panel/page-settings/settings' ), () => routeStarts( 'panel/page-settings' ) ),
	panelItem( 'history', 'rficon-history', __( 'History', 'refraction' ), () => $e.route( 'panel/history/actions' ), () => routeStarts( 'panel/history' ) ),
];
const FOOT = [
	{ id: 'templates', icon: 'rficon-folder', label: __( 'Templates', 'refraction' ), run: () => $e.run( 'library/open' ) },
	{ id: 'search', icon: 'rficon-search', label: __( 'Search everything (Ctrl K)', 'refraction' ), run: () => openPalette() },
];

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

	// Structure (or a panel page) sits between the two rows.
	rail = el( 'nav', { class: 'rf-er-rail', 'aria-label': __( 'Editor', 'refraction' ) },
		el( 'div', { class: 'rf-er-rail__row rf-er-rail__head' }, railLogo(), HEAD.map( railButton ), pinButton( 'left' ) ),
		el( 'div', { class: 'rf-er-rail__row rf-er-rail__foot' }, FOOT.map( railButton ), railFoot() ) );

	wrapper.prepend( rail );
	drawSizes( wrapper );
	updateRail();
}

export function updateRail() {
	if ( ! rail ) {
		return;
	}

	HEAD.forEach( ( item ) => {
		const b = rail.querySelector( `[data-rail="${ item.id }"]` );
		const on = !! item.on();

		b.classList.toggle( 'is-on', on );
		b.setAttribute( 'aria-pressed', on ? 'true' : 'false' );
	} );
	updateSizes();
	fillLogo();
}

/* ---------- The bar at the top: the size being edited, its live width, and where the selection is ---------- */

let pageBar = null;
let frameObserver = null;

function barOf() {
	if ( ! pageBar ) {
		pageBar = el( 'div', { class: 'rf-er-bar' } );
		document.getElementById( 'refraction-editor-wrapper' ).append( pageBar );
	}

	return pageBar;
}

export function drawFrame() {
	const preview = document.getElementById( 'refraction-preview' );

	if ( ! preview ) {
		return;
	}

	const frame = document.getElementById( 'refraction-preview-responsive-wrapper' );
	let label = document.querySelector( '.rf-er-frame-label' );

	if ( ! label ) {
		label = el( 'div', { class: 'rf-er-frame-label', role: 'status' } );
		barOf().append( label );
	}

	paint();

	// The width the page is laid out at right now (the frame's own width, before any scaling to fit).
	const id = current();
	const width = frame?.offsetWidth || 0;
	const name = 'desktop' === id ? shortName( id ) : refraction.config?.responsive?.activeBreakpoints?.[ id ]?.label || shortName( id );
	const text = width ? `${ name } · ${ width } px` : name;

	if ( label.dataset.text !== text ) {
		label.dataset.text = text;
		label.textContent = '';
		label.append( el( 'i', { class: 'rf-er-frame-label__icon ' + deviceIcon( id ), 'aria-hidden': 'true' } ), el( 'b', { text } ), el( 'span', { text: reach( id ) } ) );
	}

	label.title = reach( id );

	if ( frame && ! frameObserver && window.ResizeObserver ) {
		frameObserver = new ResizeObserver( () => drawFrame() );
		frameObserver.observe( frame );
	}
}

/* ---------- Desktop canvas that fits the space ---------- */

// The Desktop canvas is kept at least as wide as the desktop breakpoint, so desktop styles apply. With a side
// pinned there is often less room than that, and upstream simply cuts the page off on the right. Instead the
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
		return container.settings?.get?.( 'post_title' ) || __( 'Page', 'refraction' );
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

	$e.run( 'document/elements/select', { container } ); // Opens its settings, unless a locked tab is showing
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
		barOf().prepend( crumbs );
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

/**
 * Header Settings and Site Logo in the editor. The canvas shows the state whose settings are open: the "When Scrolled"
 * tab, or a changed scrolled setting, puts `rf-scrolled` on the body; "At The Top", another element or another section
 * takes it off. "Try It Here" puts a page under the header and runs the site's own script on it until it is stopped
 * (the button again, the chip on the canvas, or Escape).
 */
import { AWAY, peek } from './leave';
import { run } from './scroll';

const text = window.refractionHeaderText || {};
const editor = () => window.parent && window.parent !== window && window.parent.refraction;
const body = document.body;
const TABS = '.refraction-control-rf_header_tab_scrolled, .refraction-control-rf_header_tab_top, .refraction-control-rf_logo_tab_scrolled, .refraction-control-rf_logo_tab_top, .refraction-control-rf_onscroll_tab_scrolled, .refraction-control-rf_onscroll_tab_top';
let trial = null; // Stops a trial.
let shown = null; // Stops showing how a container leaves.

const show = ( scrolled ) => ! trial && [ 'rf-scrolled', 'rf-rows-scrolled' ].forEach( ( name ) => body.classList.toggle( name, scrolled ) );
const model = () => editor()?.settings?.page?.model;
const root = () => document.querySelector( '.refraction[data-refraction-type="header"]' );

/**
 * The same limits as Header_Scroll::config() in PHP.
 *
 * @param {Object} s The header's settings.
 */
function config( s ) {
	const number = ( v ) => Math.max( 0, Math.min( 5000, parseInt( v, 10 ) || 0 ) );

	const at = number( s.rf_header_scroll_at );
	const until = s.rf_header_scroll_back;

	return {
		at,
		until: '' === until || null === until || undefined === until ? at : Math.min( at, number( until ) ),
		hide: [ 'slide', 'fade', 'scale', 'flip', 'blur' ].includes( s.rf_header_hide ) ? s.rf_header_hide : '',
		hideAt: number( s.rf_header_hide_at ),
		back: [ 'up', 'top', 'drop' ].includes( s.rf_header_back ) ? s.rf_header_back : 'up',
	};
}

/**
 * The same as Header_Scroll::row() in PHP.
 *
 * @param {Object} s A container's settings.
 */
function rowConfig( s ) {
	const number = ( v ) => ( '' === v || null === v || undefined === v || isNaN( v ) ? null : Math.max( 0, Math.min( 5000, parseInt( v, 10 ) ) ) );
	const at = number( s.rf_onscroll_at );
	const until = number( s.rf_onscroll_until );
	const hide = AWAY[ s.rf_onscroll_hide ] ? s.rf_onscroll_hide : '';

	return null === at && null === until && ! hide ? null : { at, until, hide, hideAt: number( s.rf_onscroll_hide_at ) || 0, back: 'top' === s.rf_onscroll_back ? 'top' : 'up' };
}

const elementOf = ( id ) => document.querySelector( `.refraction-element-${ id }` );

/** The header's containers with an On Scroll of their own. */
function ownRows() {
	const found = [];
	const walk = ( container ) => ( container.children || [] ).forEach( ( child ) => {
		const cfg = 'container' === child.type ? rowConfig( child.settings.toJSON() ) : null;
		const el = cfg && elementOf( child.id );

		if ( el ) {
			found.push( { el, cfg } );
		}
		walk( child );
	} );

	walk( editor().documents.getCurrent().container );

	return found;
}

/** A plain page to scroll: a picture-like first screen, then text. Not saved, not selectable. */
function samplePage() {
	const page = document.createElement( 'div' );

	page.className = 'rf-header-sample';
	page.setAttribute( 'aria-hidden', 'true' );
	page.innerHTML = '<div class="rf-header-sample__first"></div>' + '<div class="rf-header-sample__text"><i></i><i></i><i></i><i></i></div>'.repeat( 7 );

	return page;
}

function chip() {
	const box = document.createElement( 'div' );
	const button = document.createElement( 'button' );

	box.className = 'rf-header-trial';
	box.setAttribute( 'role', 'status' );
	const stays = [ 'fixed', 'sticky' ].includes( getComputedStyle( root() ).position );

	box.append( ( stays ? text.trying : text.stays ) || '' );
	button.type = 'button';
	button.textContent = text.stop || '';
	button.addEventListener( 'click', () => trial?.() );
	box.append( button );

	return box;
}

function start() {
	const header = root();

	if ( ! header ) {
		return;
	}

	show( false );
	shown?.();
	header.classList.add( 'rf-header-tried' );
	const sample = samplePage();
	const box = chip();

	body.classList.add( 'rf-header-trying' );
	header.after( sample );
	body.append( box );
	window.scrollTo( { top: 0, behavior: 'instant' } );

	const stop = run( { header, inner: header, scope: body, cfg: config( model().toJSON() ), rows: ownRows() } );
	const escape = ( e ) => 'Escape' === e.key && trial?.();

	[ window, window.parent ].forEach( ( w ) => w.addEventListener( 'keydown', escape ) );

	trial = () => {
		trial = null;
		[ window, window.parent ].forEach( ( w ) => w.removeEventListener( 'keydown', escape ) );
		stop();
		sample.remove();
		box.remove();
		header.classList.remove( 'rf-header-tried' );
		body.classList.remove( 'rf-header-trying' );
		window.scrollTo( { top: 0, behavior: 'instant' } );
	};
}

/**
 * The preview builds its parts after this script runs: wait for them, then hook in.
 *
 * @param {number} tries
 */
function hook( tries ) {
	if ( ! editor()?.channels || ! model() || ! window.refractionFrontend?.hooks ) {
		if ( tries < 300 ) {
			window.setTimeout( () => hook( tries + 1 ), 100 );
		}
		return;
	}

	const { document: panel } = window.parent;
	const channel = editor().channels.editor;
	const page = model();
	const commands = window.parent.$e?.commands;
	const again = () => {
		trial();
		start();
	};
	const onTab = ( e ) => {
		const tab = e.target.closest?.( TABS );

		if ( tab ) {
			show( tab.matches( '[class*="_tab_scrolled"]' ) );
		} else if ( e.target.closest?.( '.refraction-control-type-section, .refraction-panel-navigation-tab' ) ) {
			show( false );
		}
	};
	const onTry = () => ( trial ? trial() : start() );
	const onPage = ( changed ) => {
		const keys = Object.keys( changed.changed || {} ).filter( ( key ) => 0 === key.indexOf( 'rf_header_' ) );

		if ( ! keys.length ) {
			return;
		}

		if ( trial ) {
			if ( keys.some( ( key ) => /^rf_header_(position|scroll_at|scroll_back|hide|hide_at|back|speed)/.test( key ) ) ) {
				again();
			}
		} else if ( root() ) {
			show( keys.some( ( key ) => 0 === key.indexOf( 'rf_header_scrolled_' ) ) );
		}
	};
	const onRun = ( component, command, args ) => {
		const keys = 'document/elements/settings' === command ? Object.keys( args?.settings || {} ) : [];

		if ( keys.some( ( key ) => /^rf_onscroll_(at|until|speed|hide|hide_at|back)$/.test( key ) ) && root() ) {
			if ( trial ) {
				again();
			} else if ( AWAY[ args.settings.rf_onscroll_hide ] ) {
				const el = elementOf( ( args.container || args.containers[ 0 ] ).id );

				show( false );
				shown?.();
				root().classList.add( 'rf-header-folds' );
				shown = el && peek( el, args.settings.rf_onscroll_hide );
			}
			return;
		}

		if ( keys.some( ( key ) => /^rf_(onscroll_)?scrolled_/.test( key ) ) ) {
			show( true );
		} else if ( keys.some( ( key ) => 0 === key.indexOf( 'rf_onscroll_top_' ) ) ) {
			show( false );
		} else if ( 'panel/editor/open' === command ) {
			show( false );
		}
	};

	panel.addEventListener( 'click', onTab, true );
	channel.on( 'refraction:header:try', onTry );
	page.on( 'change', onPage );
	commands?.on?.( 'run:after', onRun );
	window.addEventListener( 'pagehide', () => {
		trial?.();
		panel.removeEventListener( 'click', onTab, true );
		channel.off( 'refraction:header:try', onTry );
		page.off( 'change', onPage );
		commands?.off?.( 'run:after', onRun );
	} );
}

if ( /[?&]refraction-preview=/.test( window.location.search ) ) {
	hook( 0 );
}

import { __, sprintf } from '@wordpress/i18n';
import whenEditorReady from 'refraction-editor-utils/when-editor-ready';

/**
 * Animated Button in the editor (0.164.0): "Controls", which Steps widget a button acting as Back, Next or Submit
 * drives. The list holds the page's Steps widgets, named by their step titles (an element id is kept); "Pick it on
 * the page" takes the Steps widget clicked in the preview, as the Connector's picker does.
 */

const WIDGET = 'refraction-animated-button';
// The widgets a button can drive. More kinds can join this list.
const TARGETS = [ 'rfb-steps' ];

const toast = ( message ) => {
	try {
		window.refraction.notifications.showToast( { message } );
	} catch ( e ) {}
};

/**
 * Every container on the page whose widget a button can drive, in page order.
 *
 * @return {Object[]} The containers.
 */
function targets() {
	const out = [];
	const walk = ( container ) => ( container.children || [] ).forEach( ( child ) => {
		if ( TARGETS.includes( child.model && child.model.get( 'widgetType' ) ) ) {
			out.push( child );
		}

		walk( child );
	} );

	try {
		walk( window.refraction.getPreviewContainer() );
	} catch ( e ) {}

	return out;
}

/**
 * The list's choices: the first Steps widget of the form, then each Steps widget by its step titles.
 *
 * @return {Object} value => label.
 */
function choices() {
	const options = { '': __( 'The Steps widget of its form', 'refraction' ) };

	targets().forEach( ( container, i ) => {
		const steps = container.settings.get( 'steps' );
		const titles = steps && steps.models ? steps.models.map( ( m ) => m.get( 'step_title' ) ).filter( Boolean ) : [];

		// eslint-disable-next-line capitalized-comments -- the i18n tools read "translators:" in lower case.
		/* translators: 1: Its number on the page. 2: Its step titles. */
		options[ container.id ] = sprintf( __( 'Steps %1$d: %2$s', 'refraction' ), i + 1, titles.join( ' → ' ) || container.id );
	} );

	return options;
}

/** Gives the open panel's "Controls" list the page's Steps widgets. */
function fill() {
	try {
		const cache = window.refraction.widgetsCache && window.refraction.widgetsCache[ WIDGET ];
		const options = choices();

		if ( cache && cache.controls && cache.controls.step_target ) {
			cache.controls.step_target.options = options;
			window.refraction.forgetMergedControl?.( cache.controls.step_target );
		}

		const page = window.refraction.getPanelView().getCurrentPageView();
		const control = page && page.children && page.children.find( ( child ) => 'step_target' === child.model.get( 'name' ) );

		if ( control ) {
			control.model.set( 'options', options );
			control.render();
		}
	} catch ( e ) {}
}

let active = null;

function stopPicking() {
	if ( ! active ) {
		return;
	}

	const { doc } = active;

	doc.removeEventListener( 'mouseover', active.onOver, true );
	doc.removeEventListener( 'mousedown', active.onDown, true );
	doc.removeEventListener( 'click', active.onClick, true );
	doc.removeEventListener( 'keydown', active.onKey, true );
	document.removeEventListener( 'keydown', active.onKey, true );
	document.removeEventListener( 'mousedown', active.onOutside, true );
	doc.body.classList.remove( 'rf-cn-picking' );

	if ( active.hovered ) {
		active.hovered.classList.remove( 'rf-cn-pick-hover' );
	}

	active = null;
}

/**
 * Sets a button's "Controls" to the Steps widget clicked next in the preview.
 *
 * @param {Object} button The Animated Button's container.
 */
function pick( button ) {
	stopPicking();

	const frame = window.refraction.$preview && window.refraction.$preview[ 0 ];
	const doc = frame && frame.contentDocument;

	if ( ! button || ! doc ) {
		return;
	}

	const targetAt = ( node ) => {
		let el = node && node.closest ? node.closest( '.refraction-element' ) : null;

		while ( el && ! TARGETS.includes( el.dataset.widget_type && el.dataset.widget_type.replace( /\.default$/, '' ) ) ) {
			el = el.parentElement && el.parentElement.closest( '.refraction-element' );
		}

		return el;
	};

	active = {
		doc,
		hovered: null,
		onOver: ( event ) => {
			const el = targetAt( event.target );

			if ( active.hovered && active.hovered !== el ) {
				active.hovered.classList.remove( 'rf-cn-pick-hover' );
			}

			active.hovered = el;

			if ( el ) {
				el.classList.add( 'rf-cn-pick-hover' );
			}
		},
		onDown: ( event ) => {
			event.preventDefault();
			event.stopPropagation();
		},
		onClick: ( event ) => {
			event.preventDefault();
			event.stopPropagation();
			event.stopImmediatePropagation();

			const el = targetAt( event.target );

			stopPicking();

			if ( ! el ) {
				toast( __( 'That is not a Steps widget: nothing changed.', 'refraction' ) );
				return;
			}

			fill();
			$e.run( 'document/elements/settings', { container: button, settings: { step_target: el.dataset.id }, options: { external: true } } );
			fill();
			toast( __( 'This button drives that Steps widget now.', 'refraction' ) );
		},
		onKey: ( event ) => {
			if ( 'Escape' === event.key ) {
				event.preventDefault();
				stopPicking();
			}
		},
		onOutside: () => stopPicking(),
	};

	doc.addEventListener( 'mouseover', active.onOver, true );
	doc.addEventListener( 'mousedown', active.onDown, true );
	doc.addEventListener( 'click', active.onClick, true );
	doc.addEventListener( 'keydown', active.onKey, true );
	document.addEventListener( 'keydown', active.onKey, true );
	setTimeout( () => active && document.addEventListener( 'mousedown', active.onOutside, true ), 0 );
	doc.body.classList.add( 'rf-cn-picking' );
	toast( __( 'Click the Steps widget this button drives. Esc cancels.', 'refraction' ) );
}

whenEditorReady( () => {
	const r = window.refraction;

	r.hooks.addAction( `panel/open_editor/widget/${ WIDGET }`, ( panel, model ) => {
		fill();
		// "Controls" shows once "Acts as" is set: fill it then too.
		model.get( 'settings' ).on( 'change:step_role', () => setTimeout( fill, 0 ) );
	} );
	r.channels.editor.on( 'refraction:animatedButtonPick', ( view ) => {
		const container = ( view && ( view.container || ( view.options && view.options.container ) ) ) || ( r.selection && r.selection.getElements()[ 0 ] );

		pick( container );
	} );
} );

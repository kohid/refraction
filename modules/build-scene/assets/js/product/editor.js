import { __ } from '@wordpress/i18n';
import whenEditorReady from 'refraction-editor-utils/when-editor-ready';

// The editor's side of the 3D Product Viewer: points are put on the product by clicking on it and moved by dragging them;
// "Use the view I see now" keeps the angle found by hand.

const toast = ( message ) => window.refraction.notifications.showToast( { message } );

const entryOf = ( id ) => window.refraction.$preview?.[ 0 ].contentDocument?.querySelector( `[data-id="${ id }"] .rfpv` )?.rfProductEntry || null;

/**
 * The running viewer of a widget, brought into view and started when it is not running yet.
 *
 * @param {string} id The widget.
 * @return {Promise<Object|null>} The viewer, or null (said why).
 */
async function viewerOf( id ) {
	const entry = entryOf( id );

	if ( ! entry || entry.root.classList.contains( 'is-empty' ) ) {
		toast( __( 'Choose a 3D model first.', 'refraction' ) );

		return null;
	}

	entry.root.scrollIntoView( { block: 'nearest' } );

	try {
		await entry.start();

		return await entry.viewer.ready;
	} catch ( e ) {
		toast( __( 'The 3D model is not shown, so there is nothing to click on.', 'refraction' ) );

		return null;
	}
}

const rowsOf = ( widget ) => widget.repeaters?.points?.children || [];
const rowOf = ( widget, rowId ) => rowsOf( widget ).findIndex( ( row ) => rowId === row.settings.get( '_id' ) );

/**
 * Opens a point's settings in the panel.
 *
 * @param {Object} widget The widget's container.
 * @param {string} rowId  The point.
 */
function openRow( widget, rowId ) {
	const { refraction, $e } = window;

	if ( refraction.getPanelView()?.getCurrentPageView()?.getOption?.( 'editedElementView' )?.container?.id !== widget.id ) {
		$e.run( 'document/elements/select', { container: widget } );
		$e.run( 'panel/editor/open', { model: widget.model, view: widget.view } );
	}

	let tries = 0;
	const show = () => {
		const page = refraction.getPanelView()?.getCurrentPageView();
		const rows = document.querySelectorAll( '.refraction-control-points .refraction-repeater-fields' );
		const row = rows[ rowOf( widget, rowId ) ];

		if ( ! row ) {
			if ( ! tries ) {
				page?.activateSection?.( 'section_points' );
				page?._renderChildren?.();
			}

			if ( tries++ < 20 ) {
				window.setTimeout( show, 100 );
			}

			return;
		}

		if ( ! row.querySelector( '.refraction-repeater-row-controls.editable' ) ) {
			row.querySelector( '.refraction-repeater-row-item-title' ).click();
		}

		row.scrollIntoView( { block: 'nearest' } );
	};
	show();
}

async function addPoint( widget ) {
	const viewer = await viewerOf( widget.id );

	viewer?.pick( ( place ) => {
		const row = window.$e.run( 'document/repeater/insert', {
			container: widget,
			name: 'points',
			model: { point_title: __( 'New point', 'refraction' ), point_text: __( 'Say what is special here.', 'refraction' ), place },
		} );
		const id = row?.get ? row.get( '_id' ) : rowsOf( widget ).at( -1 )?.settings.get( '_id' );
		// Its card opens as soon as the widget is drawn with it.
		viewer.wanted = id;
		openRow( widget, id );
	} );
}

async function useView( widget ) {
	const viewer = await viewerOf( widget.id );

	if ( ! viewer ) {
		return;
	}

	const { yaw, pitch, zoom } = viewer.view;
	const angle = Math.round( yaw - ( Math.round( yaw / 360 ) * 360 ) );
	const size = Math.round( Math.max( 50, Math.min( 250, viewer.cfg.size * zoom ) ) );
	window.$e.run( 'document/elements/settings', {
		container: widget,
		settings: { start_angle: { unit: 'px', size: angle, sizes: [] }, start_tilt: { unit: 'px', size: Math.round( Math.min( 80, pitch ) ), sizes: [] }, start_size: { unit: 'px', size, sizes: [] } },
		options: { external: true },
	} );
	toast( __( 'The product now starts like this.', 'refraction' ) );
}

window.refractionProductViewerEditor = {
	moved( id, rowId, place ) {
		const widget = window.refraction.getContainer( id );
		const row = widget && rowsOf( widget )[ rowOf( widget, rowId ) ];

		if ( row ) {
			window.$e.run( 'document/elements/settings', { container: row, settings: { place }, options: { external: true } } );
		}
	},
	opened( id, rowId ) {
		const widget = window.refraction.getContainer( id );

		if ( widget ) {
			openRow( widget, rowId );
		}
	},
};

whenEditorReady( () => {
	const channel = window.refraction.channels.editor;
	channel.on( 'refraction:product-viewer:add', ( view ) => addPoint( view.container ) );
	channel.on( 'refraction:product-viewer:view', ( view ) => useView( view.container ) );

	// Opening a point's row shows its card in the preview, so its words are seen while they are written.
	document.addEventListener( 'click', ( e ) => {
		const row = e.target.closest?.( '.refraction-control-points .refraction-repeater-row-item-title' )?.closest( '.refraction-repeater-fields' );
		const widget = row && window.refraction.getPanelView()?.getCurrentPageView()?.getOption?.( 'editedElementView' )?.container;

		if ( ! widget || 'product-viewer' !== widget.model.get( 'widgetType' ) ) {
			return;
		}

		const id = rowsOf( widget )[ [ ...row.parentElement.children ].indexOf( row ) ]?.settings.get( '_id' );
		const viewer = entryOf( widget.id )?.viewer;

		window.setTimeout( () => {
			const point = viewer?.points.find( ( p ) => p.id === id );

			if ( ! viewer?.product || ! point ) {
				return;
			}

			if ( row.querySelector( '.refraction-repeater-row-controls.editable' ) ) {
				viewer.openPoint( point );
			} else if ( viewer.open === point ) {
				viewer.close();
			}
		}, 60 );
		// On the way down: the panel stops the click.
	}, true );
} );

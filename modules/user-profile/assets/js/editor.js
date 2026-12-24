/**
 * Profile Details (modules/user-profile): "Use these fields" puts the chosen business's fields in the Fields list, as
 * one step that can be undone. The lists come from classes/presets.php.
 */
import whenEditorReady from 'refraction-editor-utils/when-editor-ready';

const { __ } = wp.i18n;

function fill( container ) {
	const rows = ( window.refractionProfilePresets || {} )[ container.settings.get( 'business' ) || 'any' ] || [];
	const count = container.settings.get( 'fields' )?.length || 0;

	if ( ! rows.length ) {
		return;
	}

	const log = window.$e.internal( 'document/history/start-log', { type: 'change', title: __( 'Fields for this business', 'refraction' ) } );

	try {
		for ( let index = count - 1; index >= 0; index-- ) {
			window.$e.run( 'document/repeater/remove', { container, name: 'fields', index } );
		}

		// A row starts with a label ("New field"): the account's own details have theirs.
		rows.forEach( ( row ) => window.$e.run( 'document/repeater/insert', { container, name: 'fields', model: { label: '', ...row } } ) );
	} finally {
		window.$e.internal( 'document/history/end-log', { id: log } );
	}

	window.refraction.notifications.showToast( { message: __( 'Fields added. Undo brings the ones you had back.', 'refraction' ) } );
}

whenEditorReady( () => {
	window.refraction.channels.editor.on( 'refraction:user-profile:fill', ( view ) => fill( view.container ) );
} );

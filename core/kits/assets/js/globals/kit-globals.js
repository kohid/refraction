/**
 * Keeps the editor's Global Colors and Fonts in step with Site Settings while it is open, so one added, renamed or removed
 * there can be used (or is gone) at once, not only after the editor is opened again. Leaving without saving takes the
 * changes back.
 */
const LISTS = {
	colors: [ 'system_colors', 'custom_colors' ],
	typography: [ 'system_typography', 'custom_typography' ],
};

function colorItem( { _id: id, title = '', color = '' } ) {
	return { id, title, value: color };
}

// Same shape as Endpoints\Typography::get_kit_items().
function typographyItem( { _id: id, title = '', ...rest } ) {
	const value = {};

	Object.entries( rest ).forEach( ( [ key, part ] ) => {
		value[ key.replace( 'styles_', '' ) ] = part;
	} );

	return { id, title, value };
}

export default class KitGlobals {
	// What the lists held when they were last known to be on the server, as text.
	saved = null;
	// What they held when last looked at.
	seen = '';

	constructor() {
		refraction.on( 'document:loaded', ( document ) => this.isKit( document ) && this.start() );
		refraction.on( 'document:unloaded', ( document ) => this.isKit( document ) && this.stop() );
		$e.commands.on( 'run:after', () => this.sync() );
	}

	isKit( document ) {
		return 'kit' === document?.config.type;
	}

	component() {
		return $e.components.get( 'globals' );
	}

	start() {
		this.saved = this.component().getGlobalData();
		this.seen = JSON.stringify( this.read() );
	}

	stop() {
		if ( this.saved ) {
			this.component().setGlobalData( this.saved );
		}

		this.saved = null;
	}

	read() {
		const settings = refraction.documents.getCurrent().container.settings;
		const build = { colors: colorItem, typography: typographyItem };
		const data = {};

		Object.entries( LISTS ).forEach( ( [ type, names ] ) => {
			data[ type ] = {};

			names.forEach( ( name ) => settings.get( name )?.each?.( ( model ) => {
				const item = build[ type ]( model.toJSON( { remove: [ 'default' ] } ) );

				if ( item.id ) {
					data[ type ][ item.id ] = item;
				}
			} ) );
		} );

		return data;
	}

	sync() {
		const document = refraction.documents.getCurrent();

		if ( ! this.saved || ! this.isKit( document ) || ! document.container?.settings ) {
			return;
		}

		const data = this.read();
		const now = JSON.stringify( data );

		if ( now !== this.seen ) {
			this.seen = now;
			this.component().setGlobalData( data );
		}
	}

	// Site Settings were saved: what is known now is the site's. The server's own list follows when it answers.
	onSaved() {
		const open = !! this.saved;
		const seen = this.seen;

		this.saved = open ? this.component().getGlobalData() : null;

		$e.data.get( 'globals/index', {}, { refresh: true } ).then( ( { data } ) => {
			if ( open && this.saved ) {
				this.saved = data;
			}

			// Something changed again meanwhile: that is the newer list.
			if ( seen === this.seen ) {
				this.component().setGlobalData( data );
			}
		} ).catch( () => {} );
	}
}

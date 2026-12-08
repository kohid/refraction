export class Paste extends $e.modules.CommandBase {
	getPasteData( { storageType = 'localstorage', data = '' } ) {
		if ( 'localstorage' === storageType ) {
			return refractionCommon.storage.get( 'clipboard' ) || {};
		}

		try {
			return JSON.parse( data ) || {};
		} catch ( e ) {
			return {};
		}
	}

	apply( args ) {
		const { containers = [ args.container ] } = args;

		this.storage = this.getPasteData( args );

		if ( ! this.storage || ! this.storage?.elements?.length || 'refraction' !== this.storage?.type ) {
			return false;
		}

		this.storage.elements = this.storage.elements.map( ( model ) =>
			new Backbone.Model( model ),
		);

		this.target = this.getTarget( containers );

		if ( ! this.target || 0 === this.storage.elements.length ) {
			return false;
		}

		// Copied containers pasted on a widget's own item (Dynamic Container, carousels, tabs...): new items after it.
		const items = this.pasteAsItems( this.target );

		if ( items ) {
			return items;
		}

		const result = [];

		this.target.forEach( ( /* Container */ container ) => {
			const { options = {} } = args,
				pasteOptions = $e.components.get( 'document/elements' ).utils.getPasteOptions( this.storage.elements[ 0 ], container );

			if ( ! pasteOptions.isValidChild ) {
				if ( pasteOptions.isSameElement ) {
					options.at = container.parent.model.get( 'elements' ).findIndex( container.model ) + 1;

					// For same element always paste on his parent.
					container = container.parent;
				} else if ( pasteOptions.isValidGrandChild ) {
					options.rebuild = true;
				}
			}

			if ( Object.values( pasteOptions ).some( ( opt ) => !! opt ) ) {
				const commandArgs = { container };

				if ( undefined !== options.rebuild ) {
					commandArgs.rebuild = options.rebuild;
				}

				if ( undefined !== options.at ) {
					commandArgs.at = options.at;
				}

				commandArgs.storageType = args.storageType || 'localstorage';

				if ( undefined !== args.data ) {
					commandArgs.data = args.data;
				}

				result.push( $e.run( 'document/elements/paste', commandArgs ) );
			}
		} );

		if ( 0 === result.length ) {
			return false;
		} else if ( 1 === result.length ) {
			return result[ 0 ];
		}

		return result;
	}

	/**
	 * Containers pasted on a nested widget's item (0.173.0) join the widget's list: each a new item after that one,
	 * with the copied settings and contents, as the panel's Add Item and Duplicate do. Else (widgets in the clipboard,
	 * or no item selected) null: the paste goes on as usual (a widget goes into the item).
	 *
	 * @param {Object[]} targets
	 * @return {Object[]|null} The new items.
	 */
	pasteAsItems( targets ) {
		const elements = this.storage.elements.map( ( model ) => model.toJSON() );

		if ( ! elements.every( ( element ) => 'container' === element.elType ) ) {
			return null;
		}

		const nested = targets.map( ( target ) => refraction.helpers.getNestedItem( target.id ) );

		if ( ! nested.length || nested.some( ( item ) => ! item ) ) {
			return null;
		}

		const created = [];

		// The last item first, so the places of the others stay as they were.
		nested.sort( ( a, b ) => b.index - a.index ).forEach( ( item ) => {
			const names = refraction.helpers.nestedDefaultTitle( item.owner );

			elements.forEach( ( element, k ) => {
				const at = item.index + 1 + k;
				const own = String( element.settings?._title || '' ).trim();
				// A name given by hand stays; a default one ("Item #2") takes the new place's number.
				let title = own;

				if ( names && ( ! own || names.test( own ) ) ) {
					title = names.at( at + 1 );
				}

				$e.run( 'document/repeater/insert', {
					container: item.owner,
					name: item.name,
					model: { [ item.titleKey ]: title },
					options: { at },
					element: { ...element, settings: { ...( element.settings || {} ), _title: title } },
				} );

				created.push( item.owner.children[ at ] );
			} );
		} );

		return created;
	}

	getTarget( containers ) {
		if ( containers[ 0 ] ) {
			return containers;
		}

		const selectedContainers = refraction.selection?.getElements() || [];
		const currentElementContainer = refraction.getCurrentElement()?.getContainer();

		return selectedContainers.length ? selectedContainers : currentElementContainer;
	}
}

export default Paste;

import { isOutsideDesign, onlyKnownWidgets } from '../outside-design';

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

		const outside = 'rawdata' === args.storageType && isOutsideDesign( args.data );

		if ( outside ) {
			this.storage = this.takeKnown( this.storage );

			if ( ! this.storage.elements.length ) {
				return false;
			}

			args = { ...args, data: JSON.stringify( this.storage ) };
		}

		this.storage.elements = this.storage.elements.map( ( model ) =>
			new Backbone.Model( model ),
		);

		this.target = this.getTarget( containers );

		if ( outside && ! this.accepted( this.target ) ) {
			// Nothing selected, or it cannot go in or after what is: a design from elsewhere still lands on the page.
			args = { ...args, options: { ...( args.options || {} ), ...this.placeOnPage( this.target?.[ 0 ] ) } };
			this.target = [ refraction.getPreviewContainer() ];
		}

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

		if ( outside && result.length ) {
			return this.watchOutside( result );
		}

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

	/**
	 * Without the widgets this site does not have, naming them, so nothing goes missing in silence.
	 *
	 * @param {Object} storage
	 */
	takeKnown( storage ) {
		const { elements, missing } = onlyKnownWidgets( storage );

		if ( missing.length ) {
			refraction.notifications.showToast( {
				message: sprintf(
					/* Translators: %s: Names of widgets. */
					__( 'Not on this site, so left out: %s. Update Refraction, or turn the add-on on in Refraction > Add-ons.', 'refraction' ),
					missing.join( ', ' ),
				),
			} );
		}

		return { ...storage, elements };
	}

	accepted( targets ) {
		const { getPasteOptions } = $e.components.get( 'document/elements' ).utils;

		return !! targets?.length && targets.every( ( target ) => target &&
			Object.values( getPasteOptions( this.storage.elements[ 0 ], target ) ).some( ( option ) => !! option ) );
	}

	/**
	 * After the section holding what is selected, or at the end of the page.
	 *
	 * @param {Container|undefined} selected
	 */
	placeOnPage( selected ) {
		let top = selected;

		while ( top?.parent && 'document' !== top.parent.type ) {
			top = top.parent;
		}

		const at = top && 'document' !== top.type ? refraction.getPreviewContainer().children.indexOf( top ) : -1;

		return at < 0 ? { rebuild: true } : { rebuild: true, at: at + 1 };
	}

	/**
	 * The pictures come from the other site one by one, which takes a while: say so, and say when it did not work.
	 *
	 * @param {Promise[]} result
	 */
	async watchOutside( result ) {
		refraction.notifications.showToast( { message: __( 'Adding the design. Its pictures go into your library.', 'refraction' ) } );

		const added = await Promise.all( result );

		if ( added.some( ( item ) => ! item ) ) {
			refraction.notifications.showToast( {
				message: __( 'The design could not be added. Make sure Refraction is up to date here, then copy and paste it again.', 'refraction' ),
			} );

			return false;
		}

		return 1 === added.length ? added[ 0 ] : added;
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

import { isWidgetSupportNesting } from 'refraction/modules/nested-elements/assets/js/editor/utils';

export default class NestedModelBase extends refraction.modules.elements.models.Element {
	initialize( options ) {
		this.config = refraction.widgetsCache[ options.widgetType ];

		this.set( 'supportRepeaterChildren', true );

		const isNewElementCreate = 0 === this.get( 'elements' ).length &&
			! this.isSavedWithoutItems( options.settings ) &&
			$e.commands.currentTrace.includes( 'document/elements/create' );

		if ( isNewElementCreate ) {
			this.onElementCreate();
		}

		super.initialize( options );

		// Pages not made in this editor (an import, Claude over MCP) come without the lock, and isValidChild() refuses
		// such a container when it is made again: copying an item did nothing, moving one lost its content (0.212.0).
		this.get( 'elements' )?.models?.forEach( ( child ) => child.set( 'isLocked', true ) );
	}

	/**
	 * A pasted, duplicated or moved widget is created again, and one whose items were all removed (a phone without cards)
	 * must not get the default ones back. A new widget comes without its list; a saved one has the list, empty.
	 *
	 * @param {Object} settings
	 */
	isSavedWithoutItems( settings ) {
		const list = Object.values( this.config?.controls || {} ).find( ( control ) => 'nested-elements-repeater' === control.type )?.name;

		if ( ! list || ! settings ) {
			return false;
		}

		const items = settings.get ? settings.get( list ) : settings[ list ];

		return !! items && 0 === items.length;
	}

	isValidChild( childModel ) {
		const parentElType = this.get( 'elType' ),
			childElType = childModel.get( 'elType' );

		return 'container' === childElType &&
			'widget' === parentElType &&
			isWidgetSupportNesting( this.get( 'widgetType' ) ) &&
			// When creating a container for the tabs widget specifically from the repeater, the container should be locked,
			// so only containers that are locked (created from the repeater) can be inside the tabs widget.
			childModel.get( 'isLocked' );
	}

	getDefaultChildren() {
		const { defaults } = this.config,
			result = [];

		defaults.elements.forEach( ( element ) => {
			element.id = refractionCommon.helpers.getUniqueId();
			element.settings = element.settings || {};
			element.elements = element.elements || [];
			element.isLocked = true;

			result.push( element );
		} );

		return result;
	}

	onElementCreate() {
		this.set( 'elements', this.getDefaultChildren() );
	}
}

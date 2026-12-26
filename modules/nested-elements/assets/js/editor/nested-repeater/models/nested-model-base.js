import { isWidgetSupportNesting } from 'refraction/modules/nested-elements/assets/js/editor/utils';

export default class NestedModelBase extends refraction.modules.elements.models.Element {
	initialize( options ) {
		this.config = refraction.widgetsCache[ options.widgetType ];

		this.set( 'supportRepeaterChildren', true );

		const isNewElementCreate = 0 === this.get( 'elements' ).length &&
			$e.commands.currentTrace.includes( 'document/elements/create' );

		if ( isNewElementCreate ) {
			this.onElementCreate();
		}

		super.initialize( options );

		// Pages not made in this editor (an import, Claude over MCP) come without the lock, and isValidChild() refuses
		// such a container when it is made again: copying an item did nothing, moving one lost its content (0.212.0).
		this.get( 'elements' )?.models?.forEach( ( child ) => child.set( 'isLocked', true ) );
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

import Base from '../../../base';

/**
 * A new item of a widget that asks for it (new_items_like_defaults, 0.111.0): the settings and inner elements of one of
 * its default children (in turn), each element with a new id. Otherwise nothing: an empty container.
 *
 * @param {Object} container The widget.
 * @param {number} index     The new item's index.
 * @param {string} role      The row's role, if any (its own content).
 * @return {Object} Extra model properties.
 */
function newItemContent( container, index, role = '' ) {
	const config = container.view.model.config;
	// What new items copy: the widget's own list when it gives one (Ring Diagram: the points, never the hub), else
	// its default children in turn.
	const defaults = config?.defaults?.new_item_elements?.length ? config.defaults.new_item_elements : ( config?.defaults?.elements || [] );
	// A row with a role (Pin Board's heading or footer, 0.144.0) starts with that role's own content.
	const roleSource = role && config?.defaults?.role_elements?.[ role ];

	if ( ! roleSource && ( ! config?.new_items_like_defaults || ! defaults.length ) ) {
		return {};
	}

	const source = roleSource || defaults[ index % defaults.length ];
	const fresh = ( element ) => ( {
		...element,
		id: refractionCommon.helpers.getUniqueId(),
		settings: { ...( element.settings || {} ) },
		elements: ( element.elements || [] ).map( fresh ),
	} );
	// Its own title ("Slide #4"), not the default child's.
	const settings = { ...( source.settings || {} ), _title: roleSource ? ( source.settings?._title || extractNestedItemTitle( container, index ) ) : extractNestedItemTitle( container, index ) };

	return {
		settings,
		elements: structuredClone( source.elements || [] ).map( fresh ),
	};
}

/**
 * A pasted item (0.173.0, document/ui/paste on an item): the copied container's settings and inner elements, each
 * element with a new id (its title is set by the paste).
 *
 * @param {Object} element The copied container's data.
 * @return {Object} Extra model properties.
 */
function pastedContent( element ) {
	const fresh = ( child ) => ( {
		...child,
		id: refractionCommon.helpers.getUniqueId(),
		elements: ( child.elements || [] ).map( fresh ),
	} );

	return {
		settings: structuredClone( element.settings || {} ),
		elements: structuredClone( element.elements || [] ).map( fresh ),
	};
}

import {
	extractNestedItemTitle,
	shouldUseAtomicRepeaters,
} from 'refraction/modules/nested-elements/assets/js/editor/utils';

/**
 * Hook responsible for:
 * a. Create container element for each created repeater item.
 * b. Set setting `_title` for the new container.
 * c. Since the core mechanism does not support nested by default,
 *    the hook take care of duplicating the children for the new container.
 */
export class NestedRepeaterCreateContainer extends Base {
	getId() {
		return 'document/repeater/insert--nested-repeater-create-container';
	}

	getCommand() {
		return 'document/repeater/insert';
	}

	getConditions( args ) {
		// Will only handle when command called directly and not through another command like `duplicate` or `move`.
		// A paste on an item (document/ui/paste, 0.173.0) runs it with the copied container: that too needs its container.
		const isCommandCalledDirectly = $e.commands.isCurrentFirstTrace( this.getCommand() ) || !! args.element;

		return super.getConditions( args ) && isCommandCalledDirectly;
	}

	apply( { container, name, model = {}, options = {}, element = null } ) {
		// The container goes where the row went (options.at, 0.144.0): before, always at the end.
		// The row is already in (this runs after the insert): the containers are one fewer.
		const count = container.children.length;
		const at = Number.isInteger( options.at ) && options.at >= 0 && options.at < count ? options.at : null;
		const index = null === at ? container.repeaters[ name ].children.length : at + 1;

		$e.run( 'document/elements/create', {
			container,
			model: {
				elType: 'container',
				isLocked: true,
				_title: extractNestedItemTitle( container, index ),
				...( element ? pastedContent( element ) : newItemContent( container, index, model.role || '' ) ),
			},
			options: {
				edit: false, // Not losing focus.
				...( null === at ? {} : { at } ),
			},
		} );

		const widgetType = container.settings.get( 'widgetType' );

		if ( shouldUseAtomicRepeaters( widgetType ) ) {
			refraction.$preview[ 0 ].contentWindow.dispatchEvent(
				new CustomEvent( 'refraction/nested-container/atomic-repeater', {
					detail: {
						container,
						action: {
							type: 'create',
						},
					} },
				) );
		}
	}
}

export default NestedRepeaterCreateContainer;

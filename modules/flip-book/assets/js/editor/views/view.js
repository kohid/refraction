/**
 * The page containers go straight into .rf-bk__pages. The front-end handler watches that list, so adding, removing,
 * copying and moving pages binds the book again in the preview.
 */
export default class View extends $e.components.get( 'nested-elements' ).exports.NestedView {
	filter( child, index ) {
		child.attributes.dataIndex = index + 1;

		return true;
	}

	onAddChild( childView ) {
		childView.$el.addClass( 'rf-bk__page' );
	}
}

/**
 * Every floating container goes straight onto the canvas (.rf-fc, from the widget's template), where it is placed
 * by its own position, in Edit Mode as on the site.
 */
export default class View extends $e.components.get( 'nested-elements' ).exports.NestedView {
	filter( child, index ) {
		child.attributes.dataIndex = index + 1;

		return true;
	}
}

/**
 * Every marker's container goes into the slot inside its own tooltip (.refraction-hotspot__slot, in the order of the
 * markers). Later changes (a marker added, moved, removed) are placed by the nested view base.
 */
export default class View extends $e.components.get( 'nested-elements' ).exports.NestedView {
	filter( child, index ) {
		child.attributes.dataIndex = index + 1;

		return true;
	}

	/** This widget's own slots (not those of a Hotspot inside a tooltip). */
	ownSlots() {
		return Array.from( this.el.querySelectorAll( '.refraction-hotspot__slot' ) )
			.filter( ( slot ) => slot.parentElement.closest( '.refraction-element' ) === this.el );
	}

	/**
	 * The first render attaches all children at once (a buffer): each goes into the slot of its place.
	 *
	 * @param {Object}           compositeView
	 * @param {DocumentFragment} buffer
	 */
	attachBuffer( compositeView, buffer ) {
		const slots = this.ownSlots();
		const nodes = Array.from( buffer.childNodes ).filter( ( node ) => 1 === node.nodeType );

		if ( ! slots.length || nodes.length > slots.length ) {
			super.attachBuffer( compositeView, buffer );
			return;
		}

		nodes.forEach( ( node, index ) => slots[ index ].appendChild( node ) );
	}
}

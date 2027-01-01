/**
 * Accordion Panels in the editor: every panel's container goes into the slot of its own panel (.rf-ap__slot of the same
 * place). Panels added, moved or removed later are placed by the nested view base.
 */
class View extends $e.components.get( 'nested-elements' ).exports.NestedView {
	filter( child, index ) {
		child.attributes.dataIndex = index + 1;

		return true;
	}

	/** This widget's own slots (not those of another Accordion Panels inside a panel). */
	ownSlots() {
		return Array.from( this.el.querySelectorAll( '.rf-ap__slot' ) ).filter( ( slot ) => slot.parentElement.closest( '.refraction-element' ) === this.el );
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

export class AccordionPanels extends refraction.modules.elements.types.NestedElementBase {
	getType() {
		return 'refraction-accordion-panels';
	}

	getView() {
		return View;
	}
}

export default AccordionPanels;

/** Every row's container goes into its own slot: a moving one (.rf-sg__item) or the one in the middle (.rf-sg__center). */
class View extends $e.components.get( 'nested-elements' ).exports.NestedView {
	filter( child, index ) {
		child.attributes.dataIndex = index + 1;

		return true;
	}

	/**
	 * The first render attaches all children at once (a buffer): each goes into the slot of its place.
	 *
	 * @param {Object}           compositeView
	 * @param {DocumentFragment} buffer
	 */
	attachBuffer( compositeView, buffer ) {
		const slots = Array.from( this.el.querySelectorAll( '.rf-sg__slot' ) ).filter( ( el ) => el.parentElement.closest( '.refraction-element' ) === this.el );
		const nodes = Array.from( buffer.childNodes ).filter( ( node ) => 1 === node.nodeType );

		if ( ! slots.length || nodes.length > slots.length ) {
			super.attachBuffer( compositeView, buffer );
			return;
		}

		nodes.forEach( ( node, index ) => slots[ index ].appendChild( node ) );
	}
}

/** Scroll Container in the editor: Scroll Gallery with a container in place of each picture. */
export class ScrollContainer extends refraction.modules.elements.types.NestedElementBase {
	getType() {
		return 'refraction-scroll-container';
	}

	getView() {
		return View;
	}
}

export default ScrollContainer;

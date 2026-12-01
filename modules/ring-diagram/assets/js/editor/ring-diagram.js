/**
 * Ring Carousel in the editor. A new widget starts with five points, each a container with an example to edit or
 * replace (every element gets its own id). Every row's container goes into its own slot in the hub; the script shows
 * the one of the row chosen in the panel.
 */
class View extends $e.components.get( 'nested-elements' ).exports.NestedView {
	filter( child, index ) {
		child.attributes.dataIndex = index + 1;

		return true;
	}

	/** This widget's own slots (not those of a Ring Carousel inside a point). */
	ownSlots() {
		return Array.from( this.el.querySelectorAll( '.rf-rd__slot' ) ).filter( ( el ) => el.closest( '.refraction-element' ) === this.el );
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

export class RingDiagram extends refraction.modules.elements.types.NestedElementBase {
	getType() {
		return 'refraction-ring-diagram';
	}

	getView() {
		return View;
	}

	getModel() {
		if ( this.Model ) {
			return this.Model;
		}

		const Base = super.getModel();

		this.Model = class extends Base {
			getDefaultChildren() {
				const withIds = ( element ) => ( {
					...element,
					id: refractionCommon.helpers.getUniqueId(),
					settings: { ...( element.settings || {} ) },
					elements: ( element.elements || [] ).map( withIds ),
				} );

				return super.getDefaultChildren().map( ( child ) => ( { ...withIds( structuredClone( child ) ), isLocked: true } ) );
			}
		};

		return this.Model;
	}
}

export default RingDiagram;

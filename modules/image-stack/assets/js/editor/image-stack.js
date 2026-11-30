/**
 * Image Stack in the editor. A new widget starts with four pictures whose containers hold an example name and line;
 * every element of that example gets its own id. Each container is one picture's content: only the front picture's
 * shows (the front-end handler switches them, following the picture picked in the panel).
 */
class View extends $e.components.get( 'nested-elements' ).exports.NestedView {
	filter( child, index ) {
		child.attributes.dataIndex = index + 1;

		return true;
	}

	onAddChild( childView ) {
		childView.$el.addClass( 'rf-is__item' ).attr( 'data-index', childView.model.attributes.dataIndex - 1 );
	}
}

export class ImageStack extends refraction.modules.elements.types.NestedElementBase {
	getType() {
		return 'refraction-image-stack';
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

export default ImageStack;

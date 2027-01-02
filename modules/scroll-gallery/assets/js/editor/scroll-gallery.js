/** Scroll Gallery in the editor: one container, for the text, goes in the middle of the pictures (.rf-sg__center). */
export class ScrollGallery extends refraction.modules.elements.types.NestedElementBase {
	getType() {
		return 'refraction-scroll-gallery';
	}

	getView() {
		return $e.components.get( 'nested-elements' ).exports.NestedView;
	}
}

export default ScrollGallery;

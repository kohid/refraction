import View from './views/view';

/**
 * Floating Container in the editor. A new widget starts with three floating containers; Add Item gives a new one like
 * them (placed by its own Advanced > Position settings, which dragging its handle in the preview writes).
 */
export class FloatingContainer extends refraction.modules.elements.types.NestedElementBase {
	getType() {
		return 'refraction-floating-container';
	}

	getView() {
		return View;
	}
}

export default FloatingContainer;

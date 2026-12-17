import View from './view';

/**
 * Hotspot in the editor (0.182.0): each marker is paired with a Container, placed in its tooltip's slot. A marker
 * whose "Container Instead Of Text" is on shows it; the others keep it hidden.
 */
export class Hotspot extends refraction.modules.elements.types.NestedElementBase {
	getType() {
		return 'refraction-hotspot';
	}

	getView() {
		return View;
	}
}

export default Hotspot;

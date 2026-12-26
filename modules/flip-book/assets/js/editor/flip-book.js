import View from './views/view';

/** Flip Book in the editor: every page is a Container with all its settings. */
export class FlipBook extends refraction.modules.elements.types.NestedElementBase {
	getType() {
		return 'refraction-flip-book';
	}

	getView() {
		return View;
	}
}

export default FlipBook;

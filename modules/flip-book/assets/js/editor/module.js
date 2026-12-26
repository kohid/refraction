import FlipBook from './flip-book';

export default class Module {
	constructor() {
		refraction.elementsManager.registerElementType( new FlipBook() );
	}
}

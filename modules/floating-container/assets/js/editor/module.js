import FloatingContainer from './floating-container';

export default class Module {
	constructor() {
		refraction.elementsManager.registerElementType( new FloatingContainer() );
	}
}

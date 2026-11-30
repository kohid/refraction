import ImageStack from './image-stack';

export default class Module {
	constructor() {
		refraction.elementsManager.registerElementType( new ImageStack() );
	}
}

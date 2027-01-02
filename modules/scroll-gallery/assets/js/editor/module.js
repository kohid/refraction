import ScrollGallery from './scroll-gallery';

export default class Module {
	constructor() {
		refraction.elementsManager.registerElementType( new ScrollGallery() );
	}
}

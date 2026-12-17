import Hotspot from './hotspot';

export default class Module {
	constructor() {
		refraction.elementsManager.registerElementType( new Hotspot() );
	}
}

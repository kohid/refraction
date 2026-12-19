import FloatingContainer from './floating-container';
import DeviceShowcase from './device-showcase';

export default class Module {
	constructor() {
		refraction.elementsManager.registerElementType( new FloatingContainer() );
		refraction.elementsManager.registerElementType( new DeviceShowcase() );
	}
}

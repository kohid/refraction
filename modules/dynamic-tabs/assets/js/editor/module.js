import DynamicTabs from './dynamic-tabs';

export default class Module {
	constructor() {
		refraction.elementsManager.registerElementType( new DynamicTabs() );
	}
}

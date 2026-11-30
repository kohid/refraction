import RingDiagram from './ring-diagram';

export default class Module {
	constructor() {
		refraction.elementsManager.registerElementType( new RingDiagram() );
	}
}

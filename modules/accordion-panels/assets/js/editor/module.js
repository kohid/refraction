import AccordionPanels from './accordion-panels';

export default class Module {
	constructor() {
		refraction.elementsManager.registerElementType( new AccordionPanels() );
	}
}

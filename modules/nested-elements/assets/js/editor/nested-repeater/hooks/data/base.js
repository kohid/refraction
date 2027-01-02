import { itemsHaveContainers } from 'refraction/modules/nested-elements/assets/js/editor/utils';

export default class Base extends $e.modules.hookData.After {
	getContainerType() {
		return 'widget';
	}

	getConditions( args ) {
		return itemsHaveContainers( args.container.model.get( 'widgetType' ) );
	}
}

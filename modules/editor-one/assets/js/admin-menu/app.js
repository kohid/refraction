import { FlyoutMenuRenderer } from './classes/flyout-menu-renderer';
import { FlyoutInteractionHandler } from './classes/flyout-interaction-handler';
import { MenuEventsTracker } from './classes/menu-events-tracker';

class EditorOneMenu {
	constructor() {
		this.config = window?.editorOneMenuConfig || {};
	}

	init() {
		MenuEventsTracker.attach();

		this.buildFlyoutMenus();
	}

	buildFlyoutMenus() {
		const renderer = new FlyoutMenuRenderer( this.config );

		if ( renderer.render() ) {
			new FlyoutInteractionHandler().handle();
		}
	}
}

const initEditorOneMenu = () => {
	const editorOneMenu = new EditorOneMenu();
	editorOneMenu.init();
};

if ( 'loading' === document.readyState ) {
	document.addEventListener( 'DOMContentLoaded', initEditorOneMenu );
} else {
	initEditorOneMenu();
}

/**
 * Site Settings > Buttons > "Use as the default": in the preview at once. The buttons' rules for it hang on a class of
 * the page (Manager::THEME_BUTTONS_CLASS), which the site prints itself.
 */
export class KitUpdateButtonsDefault extends $e.modules.hookUI.After {
	getCommand() {
		return 'document/elements/settings';
	}

	getId() {
		return 'kit-update-buttons-default';
	}

	getContainerType() {
		return 'document';
	}

	getConditions( args ) {
		return 'kit' === refraction.documents.getCurrent().config.type && 'theme_buttons_default' in ( args.settings || {} );
	}

	apply( args ) {
		refraction.$previewContents[ 0 ].body.classList.toggle( 'rf-theme-buttons', 'yes' === args.settings.theme_buttons_default );
	}
}

export default KitUpdateButtonsDefault;

import ComponentBase from 'refraction-api/modules/component-base';
import * as commands from './commands/';
import { isOutsideDesign } from './outside-design';

export default class Component extends ComponentBase {
	/**
	 * What copying a container copies: a nested widget's own item copies itself (0.173.0: pasted on another item it
	 * becomes a new item, and its style can be pasted); another locked container copies its widget.
	 *
	 * @param {Object} container
	 */
	static copyTarget( container ) {
		if ( container?.id && refraction.helpers.getNestedItem( container.id ) ) {
			return container;
		}

		if ( container?.isLocked?.() && 'widget' === container.parent?.model?.get( 'elType' ) ) {
			return container.parent;
		}

		return container;
	}

	getNamespace() {
		return 'document/ui';
	}

	defaultCommands() {
		return this.importCommands( commands );
	}

	defaultShortcuts() {
		// A locked container that is not a widget's own item stands for its widget when copying.
		const copyable = () => refraction.selection.getElements().map( ( container ) => Component.copyTarget( container ) );

		const shouldRun = () => {
			const selectedElements = refraction.selection.getElements();

			if ( ! selectedElements.length ) {
				return false;
			}

			const hasLockedContainers = selectedElements.some( ( container ) => container?.isLocked?.() );

			return ! hasLockedContainers;
		};

		return {
			copy: {
				keys: 'ctrl+c',
				exclude: [ 'input' ],
				// In a widget's inline editing with no text selected, Ctrl+C copies the widget.
				noTextSelected: true,
				dependency: () => copyable().length > 0 && ! copyable().some( ( container ) => container?.isLocked?.() && ! refraction.helpers.getNestedItem( container.id ) ),
			},
			delete: {
				keys: 'del',
				exclude: [ 'input' ],
				dependency: () => shouldRun(),
			},
			duplicate: {
				keys: 'ctrl+d',
				dependency: () => shouldRun() && $e.components.get( 'document/elements' ).utils.allowAddingWidgets(),
			},
			paste: {
				keys: 'ctrl+v',
				exclude: [ 'input' ],
				dependency: () => $e.components.get( 'document/elements' ).utils.allowAddingWidgets(),
				// A design copied on another site, or with a website's Copy Button (0.217.0). What was copied in this
				// editor is in its own storage, which holds the values of the defaults too (for Paste style).
				takePaste: ( text ) => {
					if ( ! isOutsideDesign( text ) ) {
						return false;
					}

					$e.run( 'document/ui/paste', { storageType: 'rawdata', data: text } );

					return true;
				},
			},
			'paste-style': {
				keys: 'ctrl+shift+v',
				exclude: [ 'input' ],
			},
		};
	}
}

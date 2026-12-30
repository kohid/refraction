import environment from 'refraction-api/utils/environment';
import Console from 'refraction-api/utils/console';

export default class Shortcuts {
	constructor( $window ) {
		this.specialKeys = {
			13: 'enter',
			27: 'esc',
			38: 'up',
			40: 'down',
			46: 'del',
			191: '?',
		};

		this.component = '';
		this.handlers = {};

		this.bindListener( $window );
	}

	bindListener( $window ) {
		$window.on( 'keydown', ( event ) => this.handle( event ) );
	}

	getAll() {
		const shortcuts = {};
		jQuery.each( this.handlers, ( key, handler ) => {
			jQuery.each( handler, ( index, config ) => {
				shortcuts[ config.command ] = key;
			} );
		} );

		return shortcuts;
	}

	/**
	 * @param {string}   shortcuts
	 * @param {Object}   args
	 * @param {Function} args.callback    Required
	 * @param {string}   args.component   Optional
	 * @param {Function} args.dependency  Optional
	 * @param {Array}    args.exclude     Optional
	 * @param {boolean}  args.allowAltKey Optional
	 * @param {Function} args.takePaste   Optional. Ctrl+V only: gets the clipboard's text, answers whether it took it.
	 */
	register( shortcuts, args ) {
		shortcuts.replace( ' ', '' ).split( ',' ).forEach( ( shortcut ) => {
			if ( ! this.handlers[ shortcut ] ) {
				this.handlers[ shortcut ] = [];
			}

			this.handlers[ shortcut ].push( args );
		} );
	}

	unregister( shortcuts, args ) {
		shortcuts.replace( ' ', '' ).split( ',' ).forEach( ( shortcut ) => {
			this.handlers[ shortcut ].forEach( ( index, handler ) => {
				if ( args === handler ) {
					delete this.handlers[ shortcut ][ index ];
				}
			} );
		} );
	}

	handle( event ) {
		const handlers = this.getHandlersByPriority( event );

		if ( ! handlers ) {
			return;
		}

		const filteredHandlers = handlers.filter( ( handler ) => {
			if ( handler.exclude && -1 !== handler.exclude.indexOf( 'input' ) ) {
				const $target = jQuery( event.target );

				if ( $target.is( ':input, .refraction-input' ) ) {
					return false;
				}

				// In editable text (a widget's inline editing): the text's own copy, unless the shortcut works on the
				// element when no text is selected (Copy: a click on a heading puts the caret in it, and Ctrl+C there
				// is meant for the heading).
				if ( $target.closest( '[contenteditable="true"]' ).length && ! ( handler.noTextSelected && ! this.hasSelectedText( event ) ) ) {
					return false;
				}
			}

			if ( handler.dependency && ! handler.dependency( event ) ) {
				return false;
			}

			// Fix for some keyboard sources that consider alt key as ctrl key
			if ( ! handler.allowAltKey && event.altKey ) {
				return false;
			}

			return true;
		} );

		if ( ! filteredHandlers.length ) {
			return;
		}

		if ( 1 < filteredHandlers.length && refractionWebCliConfig.isDebug ) {
			Console.warn( 'Multiple handlers for shortcut.', filteredHandlers, event );
		}

		if ( filteredHandlers[ 0 ].takePaste ) {
			this.handlePaste( event, filteredHandlers[ 0 ] );

			return;
		}

		event.preventDefault();

		filteredHandlers[ 0 ].callback( event );
	}

	/**
	 * Ctrl+V (0.217.0): the clipboard can only be read, without asking the person, in the browser's own paste, which
	 * follows this key. What is on it goes to the handler's takePaste() first (a design copied from another site); when
	 * it is not for that, or no paste comes, the shortcut runs as ever.
	 *
	 * @param {Event}  event
	 * @param {Object} handler
	 */
	handlePaste( event, handler ) {
		const doc = event.target?.ownerDocument || document;
		let timer = 0;

		const onPaste = ( paste ) => {
			clearTimeout( timer );
			paste.preventDefault();

			if ( ! handler.takePaste( paste.clipboardData ? paste.clipboardData.getData( 'text/plain' ) : '' ) ) {
				handler.callback( event );
			}
		};

		doc.addEventListener( 'paste', onPaste, { once: true, capture: true } );

		timer = setTimeout( () => {
			doc.removeEventListener( 'paste', onPaste, { capture: true } );
			handler.callback( event );
		}, 120 );
	}

	/**
	 * Whether text is selected where the key was pressed (its own window: the editor or the preview).
	 *
	 * @param {Event} event
	 */
	hasSelectedText( event ) {
		const doc = event.target && event.target.ownerDocument;
		const selection = doc && doc.getSelection ? doc.getSelection() : null;

		return !! ( selection && ! selection.isCollapsed && selection.toString() );
	}

	isControlEvent( event ) {
		return event[ environment.mac ? 'metaKey' : 'ctrlKey' ];
	}

	getEventShortcut( event ) {
		const shortcut = [];

		if ( event.altKey ) {
			shortcut.push( 'alt' );
		}

		if ( this.isControlEvent( event ) ) {
			shortcut.push( 'ctrl' );
		}

		if ( event.shiftKey ) {
			shortcut.push( 'shift' );
		}

		if ( this.specialKeys[ event.which ] ) {
			shortcut.push( this.specialKeys[ event.which ] );
		} else {
			shortcut.push( String.fromCharCode( event.which ).toLowerCase() );
		}

		return shortcut.join( '+' );
	}

	isActiveScope( scopes ) {
		const activeComponents = Object.keys( $e.components.activeComponents ),
			activeComponent = activeComponents[ activeComponents.length - 1 ],
			component = $e.components.get( activeComponent );

		if ( ! component ) {
			return false;
		}

		const namespace = component.getNamespace();

		const filteredByNamespace = scopes.some( ( scope ) => namespace === scope );

		if ( filteredByNamespace ) {
			return true;
		}

		// Else filter by namespaceRoot.
		const namespaceRoot = component.getServiceName();
		return scopes.some( ( scope ) => namespaceRoot === scope );
	}

	getHandlersByPriority( event ) {
		const handlers = this.handlers[ this.getEventShortcut( event ) ];

		if ( ! handlers ) {
			return false;
		}

		// TODO: Prioritize current scope before roo scope.
		const inCurrentScope = handlers.filter( ( handler ) => {
			return handler.scopes && this.isActiveScope( handler.scopes );
		} );

		if ( inCurrentScope.length ) {
			return inCurrentScope;
		}

		const noScope = handlers.filter( ( handler ) => {
			return ! handler.scopes;
		} );

		if ( noScope.length ) {
			return noScope;
		}
	}
}

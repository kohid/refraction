import whenEditorReady from 'refraction-editor-utils/when-editor-ready';
/**
 * Sidebar Panel (0.169.0): its Header and Footer are children 1 and 2 (the Body is child 0). A panel made before
 * 0.169.0 has only the Body, so turning on Header container or Footer container adds the missing containers (both, so
 * each part keeps its place in the list); their content stays when the switch is turned off again.
 */
const TITLES = [ 'Sidebar content', 'Header', 'Footer' ];

const ensureParts = ( container ) => {
	const count = container.model.get( 'elements' ).length;

	for ( let at = count; at < 3; at++ ) {
		$e.run( 'document/elements/create', {
			container,
			// Locked, as the nested widgets' own containers are: `isValidChild()` refuses any other.
			model: { elType: 'container', isLocked: true, settings: { _title: TITLES[ at ], content_width: 'full' } },
			options: { at, edit: false },
		} );
	}
};

whenEditorReady( () => {
	// Any change of the two switches (the panel, undo, a script) goes through this command.
	window.$e.commands.on( 'run:after', ( _component, command, args ) => {
		const changed = args && args.settings ? args.settings : {};
		const containers = args ? ( args.containers || ( args.container ? [ args.container ] : [] ) ) : [];

		if ( 'document/elements/settings' !== command || ( 'yes' !== changed.use_header && 'yes' !== changed.use_footer ) ) {
			return;
		}

		containers
			.filter( ( container ) => 'refraction-sidebar-panel' === container.model.get( 'widgetType' ) )
			.forEach( ensureParts );
	} );
} );

import whenEditorReady from 'refraction-editor-utils/when-editor-ready';
/**
 * Dynamic Container (0.174.0): each item holds a Header, a Body and a Footer container, marked by their CSS classes
 * (`rf-dc-head`, `rf-dc-body`, `rf-dc-foot`, as the widget's PHP makes them). Items made before 0.174.0 have none, so
 * turning on Header container or Footer container adds the missing one to every item: the Header first in the item,
 * the Footer last. Their content stays when the switch is turned off again (they are only hidden).
 */
const PARTS = {
	use_header: { css: 'rf-dc-head', title: () => __( 'Header', 'refraction' ), first: true },
	use_footer: { css: 'rf-dc-foot', title: () => __( 'Footer', 'refraction' ), first: false },
};

const hasPart = ( item, css ) => item.children.some( ( child ) => new RegExp( `(^|\\s)${ css }(\\s|$)` ).test( child.settings.get( 'css_classes' ) || '' ) );

/**
 * @param {Object} widget The Dynamic Container's container.
 * @param {string} key    use_header or use_footer.
 */
export const ensureParts = ( widget, key ) => {
	const part = PARTS[ key ];

	widget.children.forEach( ( item ) => {
		if ( hasPart( item, part.css ) ) {
			return;
		}

		$e.run( 'document/elements/create', {
			container: item,
			model: {
				elType: 'container',
				settings: {
					_title: part.title(),
					content_width: 'full',
					css_classes: part.css,
					padding: { unit: 'px', top: '0', right: '0', bottom: '0', left: '0', isLinked: true },
				},
			},
			options: { at: part.first ? 0 : item.children.length, edit: false },
		} );
	} );
};

whenEditorReady( () => {
	// Any change of the two switches (the panel, undo, a script) goes through this command.
	window.$e.commands.on( 'run:after', ( _component, command, args ) => {
		const changed = args && args.settings ? args.settings : {};
		const containers = args ? ( args.containers || ( args.container ? [ args.container ] : [] ) ) : [];

		if ( 'document/elements/settings' !== command ) {
			return;
		}

		Object.keys( PARTS ).filter( ( key ) => 'yes' === changed[ key ] ).forEach( ( key ) => {
			containers
				.filter( ( container ) => 'refraction-dynamic-container' === container.model.get( 'widgetType' ) )
				.forEach( ( widget ) => ensureParts( widget, key ) );
		} );
	} );
} );

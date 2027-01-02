/**
 * Accordion, Style > Content > Padding (0.232.0): it is for every item, but an item that has a Padding of its own
 * (Advanced > Padding of its container) keeps that one, so the setting seems to do nothing. While that is so, a note
 * under it says it, with a button that takes the items' own padding away (one step, so one undo brings it back).
 */
const HAS_OWN = 'rf-acc-own-padding';
const IS_PADDING = /^padding(_|$)/;
const SIDES = [ 'top', 'right', 'bottom', 'left' ];

let accordion = null; // The one open in the panel.

/** The items with a padding of their own, and the names of those settings (one for each screen size). */
function own() {
	const items = [];
	const names = new Set();

	( accordion?.children || [] ).forEach( ( item ) => {
		const settings = item.settings.attributes;
		const set = Object.keys( settings ).filter( ( name ) => IS_PADDING.test( name ) && SIDES.some( ( side ) => '' !== ( settings[ name ]?.[ side ] ?? '' ) ) );

		if ( set.length ) {
			items.push( item );
			set.forEach( ( name ) => names.add( name ) );
		}
	} );

	return { items, names: [ ...names ] };
}

function note() {
	document.body.classList.toggle( HAS_OWN, own().items.length > 0 );
}

refractionCommon.elements.$window.on( 'refraction:init', () => {
	refraction.hooks.addAction( 'panel/open_editor/widget/nested-accordion', ( panel, model, view ) => {
		accordion = view.getContainer();
		note();
	} );

	// Also after an undo, and after an item's padding is set while the Accordion is open.
	$e.commands.on( 'run:after', ( component, command ) => {
		if ( accordion && /^document\/(elements\/settings|history\/)/.test( command ) ) {
			note();
		}
	} );

	refraction.channels.editor.on( 'refraction:accordion:samePadding', () => {
		const { items, names } = own();

		if ( items.length ) {
			const empty = ( item ) => Object.fromEntries( names.map( ( name ) => [ name, item.settings.controls[ name ]?.default ?? '' ] ) );

			$e.run( 'document/elements/settings', {
				containers: items,
				isMultiSettings: true,
				settings: Object.fromEntries( items.map( ( item ) => [ item.id, empty( item ) ] ) ),
				options: { external: true },
			} );
		}
	} );
} );

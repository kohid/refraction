/**
 * Content Text (modules/content-text): "Add element" asks which element to add (Sub Heading, Description, Text Editor,
 * Icon List or Heading) instead of adding a row to change afterwards. The repeater adds the row as usual, then the
 * choice is written to the new row's Element setting.
 */
import whenEditorReady from 'refraction-editor-utils/when-editor-ready';

const { __ } = wp.i18n;

const TYPES = [
	[ 'subheading', __( 'Sub Heading', 'refraction' ), 'rficon-t-letter' ],
	[ 'description', __( 'Description', 'refraction' ), 'rficon-text-area' ],
	[ 'text', __( 'Text Editor', 'refraction' ), 'rficon-text' ],
	[ 'list', __( 'Icon List', 'refraction' ), 'rficon-bullet-list' ],
	[ 'heading', __( 'Heading', 'refraction' ), 'rficon-heading' ],
];

let menu = null;
let passing = false;

function close() {
	menu?.remove();
	menu = null;
	document.removeEventListener( 'pointerdown', onOutside, true );
	document.removeEventListener( 'keydown', onKey, true );
}

function onOutside( e ) {
	if ( menu && ! menu.contains( e.target ) ) {
		close();
	}
}

function onKey( e ) {
	if ( 'Escape' === e.key ) {
		e.stopPropagation();
		close();
	}
}

function editedContainer() {
	const page = refraction.getPanelView()?.getCurrentPageView?.();
	const view = page?.getOption?.( 'editedElementView' );

	return view && 'content-text' === view.model.get( 'widgetType' ) ? view.getContainer() : null;
}

function add( button, type ) {
	close();
	passing = true;
	button.click();
	passing = false;

	const container = editedContainer();
	const rows = container?.repeaters?.blocks?.children;
	const row = rows?.[ rows.length - 1 ];

	if ( row && type !== row.settings.get( 'type' ) ) {
		$e.run( 'document/elements/settings', { container: row, settings: { type } } );
	}
}

function open( button ) {
	close();

	menu = document.createElement( 'div' );
	menu.className = 'rf-ctx-add';
	menu.setAttribute( 'role', 'menu' );
	menu.setAttribute( 'aria-label', __( 'Add element', 'refraction' ) );

	TYPES.forEach( ( [ type, label, icon ] ) => {
		const item = document.createElement( 'button' );
		item.type = 'button';
		item.className = 'rf-ctx-add__item';
		item.dataset.type = type;
		item.setAttribute( 'role', 'menuitem' );
		item.innerHTML = `<i class="${ icon }" aria-hidden="true"></i>`;
		item.append( document.createTextNode( label ) );
		item.addEventListener( 'click', () => add( button, type ) );
		menu.append( item );
	} );

	button.after( menu );
	menu.querySelector( 'button' ).focus();
	document.addEventListener( 'pointerdown', onOutside, true );
	document.addEventListener( 'keydown', onKey, true );
}

// Capture: before the repeater's own handler adds a row.
document.addEventListener( 'click', ( e ) => {
	const button = e.target.closest?.( '.refraction-control-blocks .refraction-repeater-add' );

	if ( ! button || passing || ! editedContainer() ) {
		return;
	}

	e.preventDefault();
	e.stopImmediatePropagation();

	if ( menu ) {
		close();
	} else {
		open( button );
	}
}, true );

/**
 * Content (content-blocks, 0.190.0): Select (Heading, Paragraph or Icon List) and Add Content add that element at the
 * end of the list, as many times as you like; the choice stays, so pressing again adds another. With nothing chosen,
 * the Select opens to ask.
 */
const BLOCK_START = {
	heading: { type: 'heading', title: __( 'Add your heading here', 'refraction' ) },
	description: { type: 'description', text: __( 'Say in a sentence or two what this part of the page is about.', 'refraction' ) },
	list: { type: 'list', lines: [ __( 'First point', 'refraction' ), __( 'Second point', 'refraction' ), __( 'Third point', 'refraction' ) ].join( '\n' ), icon: { value: 'fas fa-check', library: 'fa-solid' } },
};

whenEditorReady( () => {
	refraction.channels.editor.on( 'refraction:contentBlocksAdd', ( view ) => {
		const container = view?.container || view?.options?.container || refraction.selection?.getElements()[ 0 ];

		if ( ! container || 'content-blocks' !== container.settings.get( 'widgetType' ) ) {
			return;
		}

		const type = container.settings.get( 'cb_pick' );

		if ( ! BLOCK_START[ type ] ) {
			const select = view?.$el?.[ 0 ]?.parentElement?.querySelector( '.rf-cb-pick select' );

			select?.focus();
			select?.showPicker?.();
			return;
		}

		$e.run( 'document/repeater/insert', { container, name: 'blocks', model: { ...BLOCK_START[ type ] } } );
	} );
} );

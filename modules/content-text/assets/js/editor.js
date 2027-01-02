/**
 * Content Text (modules/content-text): the Elements list's own button, Add Content (under the list, 0.192.0), asks
 * which element to add (Heading, Sub Heading, Paragraph, Text Editor, Icon List) instead of adding a row to change
 * afterwards, and adds the chosen element at the end of the list with its starting words (one step, so it can be
 * undone).
 */
const { __ } = wp.i18n;

const TYPES = [
	[ 'heading', __( 'Heading', 'refraction' ), 'rficon-heading' ],
	[ 'subheading', __( 'Sub Heading', 'refraction' ), 'rficon-t-letter' ],
	[ 'description', __( 'Paragraph', 'refraction' ), 'rficon-text-area' ],
	[ 'text', __( 'Text Editor', 'refraction' ), 'rficon-text' ],
	[ 'list', __( 'Icon List', 'refraction' ), 'rficon-bullet-list' ],
	[ 'image', __( 'Image', 'refraction' ), 'rficon-image-bold' ],
	[ 'icon', __( 'Icon', 'refraction' ), 'rficon-star' ],
];

// What each new element starts with.
const START = {
	heading: { type: 'heading', title: __( 'Add your heading here', 'refraction' ) },
	subheading: { type: 'subheading', title: __( 'Add your sub heading here', 'refraction' ) },
	description: { type: 'description', text: __( 'Say in a sentence or two what this part of the page is about.', 'refraction' ) },
	text: { type: 'text', editor: '<p>' + __( 'Write longer text here: paragraphs, bold words, links and lists.', 'refraction' ) + '</p>' },
	list: { type: 'list', lines: __( 'List Item', 'refraction' ), icon: { value: 'fas fa-check', library: 'fa-solid' } },
};

const BUTTON = '.rf-ctx-blocks .refraction-repeater-add';

let menu = null;

function close() {
	menu?.remove();
	menu = null;
	document.removeEventListener( 'pointerdown', onOutside, true );
	document.removeEventListener( 'keydown', onKey, true );
}

function onOutside( e ) {
	if ( menu && ! menu.contains( e.target ) && ! e.target.closest?.( BUTTON ) ) {
		close();
	}
}

function onKey( e ) {
	if ( 'Escape' === e.key ) {
		e.stopPropagation();
		close();
	}
}

// Not rows: the one image or icon with the text (0.223.0), and where its settings are.
const MEDIA = { image: 'section_im_content', icon: 'section_ic_content' };

/** The Content Text widget open in the panel. */
function editedContainer() {
	const page = refraction.getPanelView()?.getCurrentPageView?.();
	const view = page?.getOption?.( 'editedElementView' );

	return view && 'content-text' === view.model.get( 'widgetType' ) ? view.getContainer() : null;
}

/** How the last Icon List row looks (its layout, link, icon and icon view): the next item of a list starts like it. */
function likeLast( container ) {
	const last = container.settings.get( 'blocks' ).models.filter( ( row ) => 'list' === row.get( 'type' ) ).pop();
	const same = {};

	[ 'icon', 'list_layout', 'list_link_click', 'list_icon_view', 'list_icon_shape' ].forEach( ( name ) => {
		if ( last?.get( name ) ) {
			same[ name ] = last.get( name );
		}
	} );

	return JSON.parse( JSON.stringify( same ) );
}

function add( type ) {
	const container = editedContainer();

	close();

	if ( container && MEDIA[ type ] ) {
		$e.run( 'document/elements/settings', { container, settings: { media: type }, options: { external: true } } );

		const page = refraction.getPanelView().getCurrentPageView();
		page.activateSection( MEDIA[ type ] );
		page._renderChildren();
	} else if ( container ) {
		$e.run( 'document/repeater/insert', { container, name: 'blocks', model: { ...START[ type ], ...( 'list' === type ? likeLast( container ) : {} ) } } );
	}
}

function open( button ) {
	close();

	menu = document.createElement( 'div' );
	menu.className = 'rf-ctx-add';
	menu.setAttribute( 'role', 'menu' );
	menu.setAttribute( 'aria-label', __( 'Add Content', 'refraction' ) );

	TYPES.forEach( ( [ type, label, icon ] ) => {
		const item = document.createElement( 'button' );
		item.type = 'button';
		item.className = 'rf-ctx-add__item';
		item.dataset.type = type;
		item.setAttribute( 'role', 'menuitem' );
		item.innerHTML = `<i class="${ icon }" aria-hidden="true"></i>`;
		item.append( document.createTextNode( label ) );
		item.addEventListener( 'click', () => add( type ) );
		menu.append( item );
	} );

	button.after( menu );
	menu.querySelector( 'button' ).focus();
	document.addEventListener( 'pointerdown', onOutside, true );
	document.addEventListener( 'keydown', onKey, true );
}

// Capture: before the repeater's own handler adds a row.
document.addEventListener( 'click', ( e ) => {
	const button = e.target.closest?.( BUTTON );

	if ( ! button || ! editedContainer() ) {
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

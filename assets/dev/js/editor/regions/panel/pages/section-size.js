/**
 * How tall a set of settings is in the panel, in rows, and what that means for showing it (0.204.0): a few settings are
 * shown as they are, under their name; only a tall group or section is worth an arrow to open it.
 *
 * Groups are counted with the element's own values, when its section is opened (the panel keeps the answer while it is
 * open, so nothing folds away under someone's hands). Small sections are counted with the default values, so they are the
 * same for every element of a type.
 *
 * No editor globals here: scripts/test-section-size.mjs runs it in Node.
 */

// A group up to this many rows (about 240 px) is always shown.
export const SMALL_GROUP_ROWS = 6;

// A section with fewer settings than this is short enough as it is: none of its groups open and close.
export const LONG_SECTION_SETTINGS = 12;

// A section up to this many rows is always shown.
export const SMALL_SECTION_ROWS = 4;

// ... unless it has a switch that makes it long: then it opens and closes like any other.
export const GROWN_SECTION_ROWS = 12;

// ... and as long as what stays open in one tab together is not more than this.
export const OPEN_SECTIONS_ROWS = 24;

// Settings taller than one row.
const ROWS = { media: 4, icons: 4, gallery: 3, repeater: 4, 'nested-elements-repeater': 4, wysiwyg: 8, code: 5, textarea: 4, dimensions: 2, gaps: 2 };

const rowsOf = ( control ) => {
	let rows = ROWS[ control.type ] || 1;

	if ( 'inline' === control.skin ) {
		// An icon picker drawn as a row of buttons.
		rows = 1;
	} else if ( /repeater/.test( control.type ) ) {
		// A list: its items and the button that adds one.
		rows = Math.min( rows, 1 + ( control.default?.length || 0 ) );
	}

	return rows + ( control.description ? 1 : 0 );
};

const NO_ROW = [ 'section', 'tab', 'hidden', 'divider' ];

// Another screen size's copy of a setting: only the one being edited shows.
const isOtherSize = ( control ) => {
	const device = control.responsive?.max || control.responsive?.min;

	return !! device && 'desktop' !== device;
};

export const isSplit = ( control ) => 'heading' === control.type && ! control.tabs_wrapper;

/**
 * The settings that take room, each with its rows: not those inside a popover (its button is counted), nor those
 * their conditions hide, nor other screen sizes' copies, nor the state tabs behind the first one.
 *
 * @param {Object[]} controls The controls of a section or group, in order, popovers whole.
 * @param {Function} isShown  Whether a control's conditions hold.
 * @return {{control: Object, rows: number}[]} In order.
 */
export function sized( controls, isShown ) {
	const firstTab = {},
		out = [];
	let inPopover = false;

	controls.forEach( ( control ) => {
		const inside = inPopover || !! control.popover?.start;

		if ( control.popover?.start ) {
			inPopover = true;
		}

		if ( control.popover?.end ) {
			inPopover = false;
		}

		if ( inside || isOtherSize( control ) || ! isShown( control ) ) {
			return;
		}

		if ( control.inner_tab ) {
			firstTab[ control.tabs_wrapper ] = firstTab[ control.tabs_wrapper ] || control.inner_tab;

			if ( firstTab[ control.tabs_wrapper ] !== control.inner_tab ) {
				return;
			}
		}

		out.push( { control, rows: NO_ROW.includes( control.type ) ? 0 : rowsOf( control ) } );
	} );

	return out;
}

/**
 * A section's groups: the settings before the first heading, then one per heading.
 *
 * @param {Object[]} controls
 * @param {Function} isShown
 * @return {{heading: string, rows: number}[]} `heading` is the heading control's name, '' for the first group.
 */
export function groupsOf( controls, isShown ) {
	const groups = [ { heading: '', rows: 0 } ];

	sized( controls, isShown ).forEach( ( { control, rows } ) => {
		if ( isSplit( control ) ) {
			groups.push( { heading: control.name, label: control.label, rows: 0 } );
		} else {
			groups[ groups.length - 1 ].rows += rows;
		}
	} );

	return groups;
}

/**
 * The groups that open and close: the tall ones. The settings before the first heading are the section's own: they
 * only get an arrow when another group has one.
 *
 * @param {Object[]} controls The section's controls.
 * @param {Function} isShown
 * @return {string[]} Their headings' names.
 */
export function tallGroups( controls, isShown ) {
	if ( sized( controls, isShown ).length < LONG_SECTION_SETTINGS ) {
		return [];
	}

	const groups = groupsOf( controls, isShown ),
		tall = groups.filter( ( group ) => group.rows > SMALL_GROUP_ROWS ).map( ( group ) => group.heading );

	return tall.some( Boolean ) ? tall : [];
}

/**
 * Extras that are off until someone wants them (Reveal animation, Grain, Shape Mask, visitor conditions...): they stay
 * closed however small, or every widget's settings would end in a list of things it does not use.
 *
 * @param {string} name The section's name.
 * @return {boolean} Whether it is one.
 */
export function isExtra( name ) {
	return /^_|^section_(rf_|rfb_|effects$|intro$|reveal|interactions$|conditions$|display_conditions$|custom_|style_grain$|shape_divider$|background_overlay$)/.test( name );
}

/**
 * The sections of a tab that stay open: small ones, first come first served until OPEN_SECTIONS_ROWS.
 *
 * @param {{name: string, rows: number, grown: number}[]} sections In the panel's order; `grown` is its rows with
 *                                                                 every setting shown.
 * @return {string[]} Their names.
 */
export function openSections( sections ) {
	let room = OPEN_SECTIONS_ROWS;

	return sections.filter( ( { name, rows, grown = rows } ) => {
		if ( ! rows || isExtra( name ) || rows > SMALL_SECTION_ROWS || grown > GROWN_SECTION_ROWS || rows + 1 > room ) {
			return false;
		}

		room -= rows + 1;

		return true;
	} ).map( ( { name } ) => name );
}

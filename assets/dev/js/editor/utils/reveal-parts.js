/**
 * One Reveal animation section per element (0.152.0).
 *
 * Every element has the shared Reveal animation section on the Style tab (`section_effects`: the Reveal effects and
 * the classic entrance). A widget whose own entrance belongs there too (Before and After, Pin Board, Chart...)
 * registers it in a section of its own marked `rf_reveal_part`, because the shared section comes from the common
 * controls and a widget cannot add to it in PHP. Here, once the common controls are merged in, those settings are
 * moved to the top of the shared section, under a heading with the widget's name, and their own section is dropped.
 * Only where the panel shows them changes: the control ids, values and conditions stay as they are. It can run again
 * on controls it has already sorted (the editor loads a widget's own controls later and merges them back in).
 *
 * @param {Object} controls The widget's controls, common ones included, in panel order.
 * @param {string} title    The widget's name, for the heading.
 * @return {Object} The controls in their new order.
 */
export default function joinRevealParts( controls, title ) {
	const shared = controls.section_effects;
	const own = Object.keys( controls ).filter( ( id ) => 'section' === controls[ id ].type && controls[ id ].rf_reveal_part );

	if ( ! shared || ! own.length ) {
		return controls;
	}

	const moved = Object.keys( controls ).filter( ( id ) => own.includes( controls[ id ].section ) );
	const template = controls.rf_reveal_heading;
	const result = {};

	Object.keys( controls ).forEach( ( id ) => {
		// Already placed, with its line, right after the widget's own settings.
		if ( own.includes( id ) || moved.includes( id ) || 'rf_own_reveal_heading' === id || ( template && 'rf_reveal_heading' === id ) ) {
			return;
		}

		result[ id ] = controls[ id ];

		if ( 'section_effects' !== id ) {
			return;
		}

		if ( template ) {
			result.rf_own_reveal_heading = { ...template, name: 'rf_own_reveal_heading', label: title };
		}

		moved.forEach( ( movedId ) => {
			result[ movedId ] = { ...controls[ movedId ], section: 'section_effects', tab: shared.tab };
		} );

		if ( template ) {
			// The shared Reveal effects start under a line of their own once the widget's settings come first.
			result.rf_reveal_heading = { ...template, separator: 'before' };
		}
	} );

	return result;
}

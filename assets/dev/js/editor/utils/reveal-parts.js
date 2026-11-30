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

/**
 * One Hover animation section per element (0.152.0-foundation.5).
 *
 * Some widgets have the classic CSS hover effect (Grow, Float, Pulse...: a `hover_animation` control) inside one of
 * their own style sections, often in the Hover tab of a Normal / Hover pair, next to the shared Style > Hover
 * animation section: the panel showed "Hover Animation" twice. Here those controls move to the top of the shared
 * section, under "Each part" (or "Its part"), each named by its part (First button, Icon, Box...); their list holds
 * the CSS effects and the animejs animations (rf-..., hover-motion module), so a part has one hover choice. The
 * element's own animation follows under "Whole element". Only where the panel shows them changes: the ids, values and the CSS they write stay the same. Safe to run
 * again on controls it has already sorted.
 *
 * @param {Object} controls The element's controls, common ones included, in panel order.
 * @return {Object} The controls in their new order.
 */
export function joinHoverParts( controls ) {
	const shared = controls.section_rf_hover_motion;
	const moved = Object.keys( controls ).filter( ( id ) => 'hover_animation' === controls[ id ].type && 'section_rf_hover_motion' !== controls[ id ].section );

	if ( ! shared || ! moved.length ) {
		return controls;
	}

	const template = controls.rf_reveal_heading;
	const result = {};
	// A part's name: its own label when it says which part (First button), else its section's (Icon, Box...).
	const partName = ( id ) => {
		const own = controls[ id ].label || '';
		const section = controls[ controls[ id ].section ];

		return own && ! /^hover animation$/i.test( own ) ? own : ( ( section && section.label ) || own );
	};

	Object.keys( controls ).forEach( ( id ) => {
		if ( moved.includes( id ) || 'rf_quick_hover_heading' === id || 'rf_whole_hover_heading' === id ) {
			return;
		}

		result[ id ] = controls[ id ];

		if ( 'section_rf_hover_motion' !== id ) {
			return;
		}

		if ( template ) {
			result.rf_quick_hover_heading = { ...template, name: 'rf_quick_hover_heading', section: id, tab: shared.tab, label: moved.length > 1 ? __( 'Each part', 'refraction' ) : __( 'Its part', 'refraction' ), separator: 'default' };
		}

		moved.forEach( ( movedId ) => {
			const control = { ...controls[ movedId ], section: id, tab: shared.tab, label: partName( movedId ) };

			// Out of the Normal / Hover tabs it sat in.
			delete control.tabs_wrapper;
			delete control.inner_tab;
			result[ movedId ] = control;
		} );
	} );

	// Then the animation of the whole element, under its own heading (one list per part above, this one below).
	if ( result.rf_hover_fx && template ) {
		const ordered = {};

		Object.keys( result ).forEach( ( key ) => {
			if ( 'rf_hover_fx' === key ) {
				ordered.rf_whole_hover_heading = { ...template, name: 'rf_whole_hover_heading', section: 'section_rf_hover_motion', tab: shared.tab, label: __( 'Whole element', 'refraction' ), separator: 'before' };
			}

			if ( 'rf_whole_hover_heading' !== key ) {
				ordered[ key ] = result[ key ];
			}
		} );

		return ordered;
	}

	return result;
}

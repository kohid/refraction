<?php
/**
 * Writes docs/refraction/widget-settings-map.md: every widget's settings, tab by tab and section by section, as the
 * editor panel shows them, plus the settings every widget and container share (listed once). Generated from the
 * registered controls, so it is always the truth: run it again after changing any widget's controls.
 *
 *   php -d memory_limit=1G /tmp/rsite-dl/wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/map-widget-settings.php [OUT.md]
 *
 * It runs as an administrator on an admin screen: on the front end the controls are trimmed and lose their tab.
 * The panel's own moves are applied (assets/dev/js/editor/utils/reveal-parts.js): sections marked rf_reveal_part go to
 * the top of Style > Reveal animation, and classic `hover_animation` controls to Style > Hover animation.
 */

use Refraction\Controls_Manager;
use Refraction\Plugin;

wp_set_current_user( 1 );
set_current_screen( 'dashboard' );

$out = $args[0] ?? dirname( __DIR__ ) . '/docs/refraction/widget-settings-map.md';
$out = '/' === $out[0] ? $out : getcwd() . '/' . $out;

const RF_MAP_SKIP_TYPES = [ 'heading', 'divider', 'alert', 'raw_html', 'hidden', 'deprecated_notice', 'notice', 'tabs', 'tab', 'button' ];
// A setting's copies for the other screen sizes (the site's own list: mobile, tablet... and any added ones).
define( 'RF_MAP_DEVICES', '/_(' . implode( '|', array_map( 'preg_quote', array_diff( array_keys( Plugin::$instance->breakpoints->get_active_breakpoints() ), [ 'desktop' ] ) ) ) . ')$/' );
// Labels that every kind of part has (a widget's own "Color" next to a shared "Color" is not a duplicate).
const RF_MAP_GENERIC = [ 'color', 'background', 'background color', 'background type', 'typography', 'padding', 'margin', 'border', 'border type', 'border width', 'border color', 'border radius', 'width', 'height', 'box shadow', 'alignment', 'size', 'position', 'opacity', 'z-index', 'gap', 'spacing', 'text color', 'icon', 'image', 'title', 'link', 'normal', 'hover', 'style', 'type', 'layout', 'transition duration', 'custom width', 'vertical align', 'text shadow', 'css filters', 'blend mode', 'rotate', 'offset', 'scale', 'skew', 'flip horizontal', 'flip vertical', 'max width', 'min height', 'overflow', 'display', 'direction', 'order', 'html tag', 'content width', 'shape' ];

$tab_names = [ 'content' => 'Content', 'style' => 'Style', 'advanced' => 'Advanced', 'layout' => 'Layout', 'settings' => 'Settings' ];

/**
 * The controls of a stack as the panel shows them: [ tab => [ section_id => [ label, [ lines ] ] ] ], in order.
 *
 * @param array  $controls A stack's controls.
 * @param string $title    The element's name (for the moved entrance heading).
 * @param array  $shared   A shared stack's controls, for the moves (they target its sections).
 */
function rf_map_sections( array $controls, array $shared = [] ): array {
	$all = $controls + $shared;
	$tabs = [];
	$section_of = [];

	foreach ( $all as $id => $c ) {
		if ( 'section' === ( $c['type'] ?? '' ) ) {
			$section_of[ $id ] = $c;
		}
	}

	// Group controls (Typography, Background, Border...): listed once, by their first field.
	$members = [];

	$first_types = rf_map_group_fields( true );

	foreach ( rf_map_group_fields() as $group => $fields ) {
		$first = $fields[0];

		foreach ( $controls as $id => $c ) {
			if ( $id !== $first && substr( $id, -strlen( '_' . $first ) ) !== '_' . $first ) {
				continue;
			}

			// The same name is not enough (a slider `ring_size` is no Image size group): the type must match too.
			if ( ! empty( $first_types[ $group ] ) && ( $c['type'] ?? '' ) !== $first_types[ $group ] ) {
				continue;
			}

			$prefix = substr( $id, 0, strlen( $id ) - strlen( $first ) );

			foreach ( $fields as $field ) {
				if ( isset( $controls[ $prefix . $field ] ) && $prefix . $field !== $id ) {
					$members[ $prefix . $field ] = true;
				}
			}

			$controls[ $id ]['groupType'] = $group;
			$controls[ $id ]['groupPrefix'] = $prefix;
		}
	}

	foreach ( $controls as $id => $c ) {
		$type = $c['type'] ?? '';

		if ( isset( $members[ $id ] ) ) {
			continue;
		}

		if ( 'section' === $type ) {
			if ( ! empty( $c['rf_reveal_part'] ) ) {
				continue; // Shown inside Reveal animation.
			}
			// Kept for older pages only (rf_retired): listed, marked, so it is not added again or used for new work.
			$tabs[ $c['tab'] ?? 'content' ][ $id ] = [ ( $c['label'] ?? $id ) . ( empty( $c['rf_retired'] ) ? '' : ' (retired: kept for older pages, not offered to Ask Claude)' ), [] ];
			continue;
		}

		if ( in_array( $type, RF_MAP_SKIP_TYPES, true ) || preg_match( RF_MAP_DEVICES, $id ) || ( ! empty( $c['groupPrefix'] ) && empty( $c['groupType'] ) ) ) {
			continue;
		}

		$section = $c['section'] ?? '';
		$parent = $section_of[ $section ] ?? null;

		if ( ! $parent ) {
			continue;
		}

		$tab = $parent['tab'] ?? 'content';
		$label = rf_map_label( $id, $c, $all );

		// The panel's moves.
		if ( ! empty( $parent['rf_reveal_part'] ) ) {
			$tab = 'style';
			$section = 'section_effects';
			$label = '(own entrance) ' . $label;
		} elseif ( 'hover_animation' === $type && 'section_rf_hover_motion' !== $section ) {
			$label = '(quick effect, moved from ' . ( $parent['label'] ?? $section ) . ') ' . $label;
			$tab = 'style';
			$section = 'section_rf_hover_motion';
		}

		if ( ! isset( $tabs[ $tab ][ $section ] ) ) {
			$tabs[ $tab ][ $section ] = [ $section_of[ $section ]['label'] ?? $section, [] ];
		}

		$tabs[ $tab ][ $section ][1][] = [ $label, $id, $type ];
	}

	return $tabs;
}

/** Every group control type and its fields, the first one first. */
function rf_map_group_fields( bool $first_types = false ): array {
	static $groups = null;
	static $types = [];

	if ( null === $groups ) {
		$groups = [];

		foreach ( Plugin::$instance->controls_manager->get_control_groups() as $name => $group ) {
			$all = $group->get_fields();
			$fields = array_keys( $all );

			if ( $fields ) {
				$groups[ $name ] = $fields;
				$types[ $name ] = (string) ( $all[ $fields[0] ]['type'] ?? '' );
			}
		}
	}

	return $first_types ? $types : $groups;
}

function rf_map_label( string $id, array $c, array $all ): string {
	$label = trim( wp_strip_all_tags( (string) ( $c['label'] ?? '' ) ) );

	if ( ! empty( $c['groupType'] ) ) {
		$label = ucfirst( str_replace( [ '-', '_' ], ' ', (string) $c['groupType'] ) ) . ' (group)';
		$id = rtrim( (string) $c['groupPrefix'], '_' );
	}

	if ( '' === $label ) {
		$label = $id;
	}

	// Inside a Normal / Hover pair.
	if ( ! empty( $c['inner_tab'] ) && isset( $all[ $c['inner_tab'] ] ) ) {
		$label = trim( wp_strip_all_tags( (string) ( $all[ $c['inner_tab'] ]['label'] ?? '' ) ) ) . ': ' . $label;
	}

	if ( ! empty( $c['responsive'] ) || isset( $all[ $id . '_mobile' ] ) ) {
		$label .= ' (per screen size)';
	}

	return $label . ' `' . ( ! empty( $c['groupType'] ) ? rtrim( (string) $c['groupPrefix'], '_' ) : $id ) . '`';
}

function rf_map_norm( string $label ): string {
	$label = preg_replace( '/^\([^)]*\)\s*/', '', $label );
	$label = preg_replace( '/\s*`[^`]*`$/', '', $label );
	$label = preg_replace( '/\s*\(per screen size\)$/', '', $label );
	$label = preg_replace( '/^[^:]+:\s*/', '', $label );

	return strtolower( trim( $label ) );
}

function rf_map_write_tabs( array $tabs, array $tab_names ): string {
	$md = '';

	$order = array_unique( array_merge( [ 'content', 'layout', 'style', 'advanced', 'settings' ], array_keys( $tabs ) ) );

	foreach ( $order as $tab ) {
		if ( empty( $tabs[ $tab ] ) ) {
			continue;
		}

		$md .= "\n**" . ( $tab_names[ $tab ] ?? ucwords( str_replace( '-', ' ', $tab ) ) ) . "**\n\n";

		foreach ( $tabs[ $tab ] as $section_id => [ $label, $lines ] ) {
			$md .= '- ' . $label . ' `' . $section_id . '`' . ( $lines ? ': ' . implode( '; ', array_map( static function ( $l ) {
				return $l[0];
			}, $lines ) ) : '' ) . "\n";
		}
	}

	return $md;
}

$widgets_manager = Plugin::$instance->widgets_manager;
$common = $widgets_manager->get_widget_types( 'common' );
$common_controls = $common ? $common->get_controls() : [];
$shared_tabs = rf_map_sections( $common_controls );
$shared_labels = [];

foreach ( $shared_tabs as $tab => $sections ) {
	foreach ( $sections as $section_id => [ $label, $lines ] ) {
		foreach ( $lines as $l ) {
			$shared_labels[ rf_map_norm( $l[0] ) ] = ( $tab_names[ $tab ] ?? ucfirst( $tab ) ) . ' > ' . $label;
		}
	}
}

$widgets = [];

foreach ( $widgets_manager->get_widget_types() as $name => $widget ) {
	if ( in_array( $name, [ 'common', 'common-base', 'common-optimized', 'inner-section' ], true ) || 0 === strpos( $name, 'wp-widget-' ) ) {
		continue;
	}

	$widgets[ $name ] = $widget;
}

uasort( $widgets, static function ( $a, $b ) {
	return strcasecmp( (string) $a->get_title(), (string) $b->get_title() );
} );

$body = '';
$duplicates = [];

foreach ( $widgets as $name => $widget ) {
	$own = $widget->get_stack( false )['controls'] ?? [];
	$tabs = rf_map_sections( $own, $common_controls );
	$seen = [];

	foreach ( $tabs as $tab => $sections ) {
		foreach ( $sections as $section_id => [ $label, $lines ] ) {
			foreach ( $lines as $l ) {
				$norm = rf_map_norm( $l[0] );

				if ( '' === $norm || in_array( $norm, RF_MAP_GENERIC, true ) ) {
					continue;
				}

				$where = ( $tab_names[ $tab ] ?? ucfirst( $tab ) ) . ' > ' . $label;

				$motion = preg_match( '/anim|effect|hover|reveal|entrance|motion|sticky|parallax|visibility|condition/', $norm );

				if ( $motion && isset( $shared_labels[ $norm ] ) && 0 !== strpos( $l[0], '(' ) && $where !== $shared_labels[ $norm ] ) {
					$duplicates[ $name ][] = '"' . $norm . '" in ' . $where . ' and in the shared ' . $shared_labels[ $norm ];
				}

				// The same part twice (a widget's two buttons: btn_section_style and btn2_section_style) is not a duplicate.
				$seen[ $norm ][ $where ] = preg_replace( '/^[a-z0-9]+_(section_)/', '$1', (string) $section_id );
			}
		}
	}

	foreach ( $seen as $norm => $wheres ) {
		$parts = array_unique( array_values( $wheres ) );
		$wheres = array_keys( $wheres );

		if ( count( $wheres ) > 1 && count( $parts ) > 1 && preg_match( '/anim|effect|hover|reveal|entrance|motion|sticky|parallax|scroll/', $norm ) ) {
			$duplicates[ $name ][] = '"' . $norm . '" in ' . implode( ' and ', $wheres );
		}
	}

	$body .= "\n## " . wp_strip_all_tags( (string) $widget->get_title() ) . ' `' . $name . "`\n" . rf_map_write_tabs( $tabs, $tab_names );
}

// Containers (their own stack: no common controls).
$container_md = '';

foreach ( [ 'container' ] as $type ) {
	$element = Plugin::$instance->elements_manager->get_element_types( $type );

	if ( $element ) {
		$container_md .= "\n## Container `container`\n" . rf_map_write_tabs( rf_map_sections( $element->get_controls() ), $tab_names );
	}
}

$md = "# Widget settings map\n\n"
	. "Generated by `scripts/map-widget-settings.php` from the registered controls (" . count( $widgets ) . " widgets, Refraction " . REFRACTION_VERSION . "). Do not edit by hand: run it again after changing any widget's controls.\n\n"
	. "Read a widget's entry before changing it, so a new setting goes on the right tab (`settings-tabs.md`) and does not repeat one it already has. Ask Claude and the MCP tools describe the same settings (`get_widget_controls` gives each setting's tab and section).\n\n"
	. "Each line is a section: its name, `id`, then its settings: name `id`. \"(per screen size)\" settings have a value for every device. \"(own entrance)\" and \"(quick effect...)\" are moved by the editor into the shared Reveal animation and Hover animation sections. Repeater fields are not listed.\n\n"
	. "## Possible duplicates\n\n"
	. ( $duplicates ? implode( '', array_map( static function ( $name, $list ) {
		return '- `' . $name . '`: ' . implode( '; ', array_unique( $list ) ) . "\n";
	}, array_keys( $duplicates ), $duplicates ) ) : "None found.\n" )
	. "\n## Shared by every widget (and, with small differences, containers)\n"
	. rf_map_write_tabs( $shared_tabs, $tab_names )
	. $container_md
	. "\n# Widgets\n"
	. $body;

file_put_contents( $out, $md );
WP_CLI::success( sprintf( '%d widgets, %d with possible duplicates -> %s', count( $widgets ), count( $duplicates ), $out ) );

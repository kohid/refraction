<?php
namespace Refraction\Includes\Widgets\Parts;

use Refraction\Controls_Stack;
use Refraction\Plugin;
use Refraction\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Shared parts (0.152.0-foundation.6): a widget's button (or heading, text...) gets the very settings of the core widget
 * it is made of, read from that widget's registered controls at run time and added again under a prefix. Whatever the
 * core widget gains later (its own code or another module's hook) every widget using the part gains too, with no change
 * to them. See docs/refraction/shared-parts.md.
 *
 * - Every control of the chosen sections is added in the same order, with the same type, options, defaults, per-device
 *   copies, Normal / Hover tabs and popovers; ids, conditions, tabs and parents are prefixed.
 * - Selectors are scoped to the part: `{{WRAPPER}}` becomes `{{WRAPPER}} .rf-part-<prefix>`, so the CSS the core widget
 *   writes for its own markup applies to the same markup inside the part's wrapper (Part_Render).
 * - A class the core widget would put on its wrapper (`prefix_class`) is put on the part's wrapper by Part_Render.
 */
class Part_Controls {

	/** Settings of a widget's own stack, by widget name (cached). */
	public static function source( string $widget ): array {
		static $cache = [];

		// Kept per mode (0.215.0): the CSS writer asks for one copy of a setting per screen size, everything else for one
		// setting in all. A list kept from the first kind had no phone or tablet copies, and a part's settings for them
		// never reached the site's CSS.
		$key = Plugin::$instance->breakpoints->get_responsive_control_duplication_mode() . ':' . $widget;

		if ( ! isset( $cache[ $key ] ) ) {
			$type = Plugin::$instance->widgets_manager->get_widget_types( $widget );
			$stack = $type ? $type->get_stack( false ) : [];
			// On the site (Performance::should_optimize_controls()) the controls that write CSS are kept apart, in
			// `style_controls`: both lists together are the widget's settings.
			$cache[ $key ] = array_merge( (array) ( $stack['controls'] ?? [] ), (array) ( $stack['style_controls'] ?? [] ) );
		}

		return $cache[ $key ];
	}

	public static function name( string $prefix, string $id ): string {
		return $prefix . '_' . $id;
	}

	/** The CSS class of a part's wrapper. */
	public static function scope( string $prefix ): string {
		return 'rf-part-' . $prefix;
	}

	/**
	 * Adds the chosen sections of a core widget to a widget, under a prefix.
	 *
	 * @param Controls_Stack $el       The widget getting the part.
	 * @param string         $source   The core widget (`button`, `heading`, `text-editor`).
	 * @param string         $prefix   Setting name prefix (`btn`).
	 * @param array          $sections [ source section id => [ 'label' => ..., 'id' => target id (optional) ] ], in order.
	 * @param array          $args     `condition` (for every section), `defaults` [ source id => value ], `labels`
	 *                                 [ source id => label ], `exclude` [ source ids ], `global_defaults` (false: no
	 *                                 global color or font to start with; 'fonts': no global color), `root` (0.186.0-ui.3: the core widget's
	 *                                 root class, such as `refraction-heading-title`, when the host prints that element
	 *                                 itself with the part's class on it and no wrapper: its selectors then aim at the
	 *                                 element, see scope_selector()), `selectors` (0.223.0: [ source id => the core
	 *                                 widget's rules to use instead ], for a size that is the part's, not the
	 *                                 picture's, in the host's layout), `hover_with` (a class of the host, 0.223.0: with
	 *                                 it on the host, pointing at the host starts the part's Hover settings too).
	 */
	public static function add( $el, string $source, string $prefix, array $sections, array $args = [] ): void {
		$args += [ 'condition' => [], 'defaults' => [], 'labels' => [], 'exclude' => [], 'global_defaults' => true, 'root' => '', 'selectors' => [], 'hover_with' => '' ];
		$controls = self::source( $source );

		// Kept for scripts/check-part-coverage.php, which fails on any core setting left out without a reason.
		self::$uses[] = [
			'widget' => method_exists( $el, 'get_name' ) ? $el->get_name() : get_class( $el ),
			'source' => $source,
			'prefix' => $prefix,
			'sections' => array_keys( $sections ),
			'exclude' => array_values( $args['exclude'] ),
		];

		foreach ( $sections as $section_id => $section ) {
			if ( ! isset( $controls[ $section_id ] ) ) {
				continue;
			}

			$el->start_controls_section( $section['id'] ?? self::name( $prefix, $section_id ), array_filter( [
				'label' => $section['label'] ?? $controls[ $section_id ]['label'] ?? $section_id,
				'tab' => $controls[ $section_id ]['tab'] ?? 'content',
				'condition' => $args['condition'],
			] ) );

			foreach ( $controls as $id => $control ) {
				if ( ( $control['section'] ?? '' ) !== $section_id || 'section' === ( $control['type'] ?? '' ) || self::excluded( (string) $id, $control, $args['exclude'] ) ) {
					continue;
				}

				$el->add_control( self::name( $prefix, $id ), self::rewrite( $control, $prefix, $args ) );
			}

			$el->end_controls_section();
		}
	}

	/**
	 * @var array Every add() made in this request: widget, source, prefix, sections, exclude (for the coverage check).
	 */
	public static $uses = [];

	private static function excluded( string $id, array $control, array $exclude ): bool {
		$base = (string) ( $control['parent'] ?? $id );

		return in_array( $id, $exclude, true ) || in_array( $base, $exclude, true );
	}

	/** `width_tablet` -> `width`: a setting's id without the screen size it is for. */
	private static function any_device( string $id ): string {
		foreach ( Plugin::$instance->breakpoints->get_active_devices_list() as $device ) {
			if ( '_' . $device === substr( $id, -strlen( $device ) - 1 ) ) {
				return substr( $id, 0, -strlen( $device ) - 1 );
			}
		}

		return $id;
	}

	/** A source control's arguments, prefixed and scoped for the part. */
	private static function rewrite( array $control, string $prefix, array $args ): array {
		$id = (string) ( $control['name'] ?? '' );
		$source_id = self::any_device( $id );
		unset( $control['name'], $control['section'], $control['tab'] );

		foreach ( [ 'tabs_wrapper', 'inner_tab', 'parent' ] as $key ) {
			if ( ! empty( $control[ $key ] ) ) {
				$control[ $key ] = self::name( $prefix, $control[ $key ] );
			}
		}

		if ( ! empty( $control['groupPrefix'] ) ) {
			$control['groupPrefix'] = self::name( $prefix, $control['groupPrefix'] );
		}

		if ( isset( $args['selectors'][ $source_id ] ) && ! empty( $control['selectors'] ) ) {
			$control['selectors'] = $args['selectors'][ $source_id ];
		}

		if ( ! empty( $control['selectors'] ) ) {
			$selectors = [];

			foreach ( (array) $control['selectors'] as $selector => $css ) {
				$selectors[ self::hover_with( self::scope_selector( (string) $selector, $prefix, $args['root'] ), $args['hover_with'] ) ] = self::prefix_values( $css, $prefix );
			}

			$control['selectors'] = $selectors;
		}

		if ( ! empty( $control['selector'] ) ) {
			$control['selector'] = self::scope_selector( (string) $control['selector'], $prefix, $args['root'] );
		}

		if ( ! empty( $control['condition'] ) ) {
			$condition = [];

			foreach ( (array) $control['condition'] as $key => $value ) {
				// A setting left out of the part (its words, when the widget has its own) is not asked about (0.172.0):
				// the Button's Icon Position waits for `text!` => '' and would never apply.
				if ( ! in_array( self::condition_base( (string) $key ), $args['exclude'], true ) ) {
					$condition[ self::name( $prefix, $key ) ] = $value;
				}
			}

			$control['condition'] = $condition;
		}

		if ( ! empty( $control['conditions'] ) ) {
			$control['conditions'] = self::prefix_conditions( (array) $control['conditions'], $prefix, $args['exclude'] );
		}

		// The class goes on the part's wrapper (Part_Render), not on the widget's.
		if ( isset( $control['prefix_class'] ) ) {
			$control['rf_part_class'] = $control['prefix_class'];
			unset( $control['prefix_class'] );
		}

		$base = (string) ( $control['parent'] ?? '' ) ? substr( (string) $control['parent'], strlen( $prefix ) + 1 ) : $id;

		if ( isset( $args['labels'][ $base ] ) && empty( $control['parent'] ) ) {
			$control['label'] = $args['labels'][ $base ];
		}

		if ( array_key_exists( $id, $args['defaults'] ) ) {
			$control['default'] = $args['defaults'][ $id ];
		}

		// A part that has its own starting look (a table's toolbar buttons) leaves out the kit's global colors and
		// fonts: a global value wins over the part's own settings until it is cleared.
		if ( isset( $control['global']['default'] ) && ( ! $args['global_defaults'] || ( 'fonts' === $args['global_defaults'] && 'color' === ( $control['type'] ?? '' ) ) ) ) {
			unset( $control['global']['default'] );

			// Nothing left: no "global" at all, so the control type's own (active: the globe) applies. An empty array
			// reaches the editor as [] and replaces it, and the color had no globe (0.172.0).
			if ( ! $control['global'] ) {
				unset( $control['global'] );
			}
		}

		// Every control of the stack already has its "responsive" key (and its device copies are added one by one):
		// keep it, so no device copies are made again.
		$control['responsive'] = $control['responsive'] ?? [];

		return $control;
	}

	/**
	 * `{{WRAPPER}} .x` -> `{{WRAPPER}} .rf-part-<prefix> .x` (and `{{WRAPPER}}.x` -> the part's wrapper with .x).
	 *
	 * With a root class (a part printed without a wrapper, the element itself carrying the part's class), the root is
	 * that element: `{{WRAPPER}} .<root> a` -> `{{WRAPPER}} .rf-part-<prefix> a`, and `{{WRAPPER}}` alone (the core
	 * widget's own box: its alignment, colour) -> the element.
	 */
	public static function scope_selector( string $selector, string $prefix, string $root = '' ): string {
		$scope = '{{WRAPPER}} .' . self::scope( $prefix );

		if ( '' !== $root ) {
			$selector = (string) preg_replace( '/\{\{WRAPPER\}\}\s+\.' . preg_quote( $root, '/' ) . '(?![\w-])/', '{{PART_ROOT}}', $selector );
		}

		return str_replace( [ '{{WRAPPER}}', '{{PART_ROOT}}' ], [ $scope, $scope ], $selector );
	}

	/**
	 * The same rule also while the whole host is pointed at (`hover_with`, 0.223.0): `{{WRAPPER}} .rf-part-ic .x:hover`
	 * -> that, and `{{WRAPPER}}.<class>:hover .rf-part-ic .x`.
	 */
	private static function hover_with( string $selector, string $class ): string {
		if ( '' === $class || false === strpos( $selector, ':hover' ) ) {
			return $selector;
		}

		$out = [];

		foreach ( array_map( 'trim', explode( ',', $selector ) ) as $one ) {
			$out[] = $one;

			if ( false !== strpos( $one, ':hover' ) ) {
				$out[] = str_replace( [ ':hover', '{{WRAPPER}}' ], [ '', '{{WRAPPER}}.' . $class . ':hover' ], $one );
			}
		}

		return implode( ', ', $out );
	}

	/**
	 * A rule that reads another setting (a gradient reads both its colors: `{{background_color.VALUE}}`) reads the
	 * part's own copy of it (0.203.0): without this a gradient on a part had no colors.
	 */
	private static function prefix_values( $css, string $prefix ) {
		return is_string( $css ) ? (string) preg_replace( '/(\{\{|\|\|)(\s*)([a-z][a-z0-9_]*)\.([A-Z_]+)/', '$1$2' . $prefix . '_$3.$4', $css ) : $css;
	}

	private static function prefix_conditions( array $conditions, string $prefix, array $exclude = [] ): array {
		foreach ( (array) ( $conditions['terms'] ?? [] ) as $i => $term ) {
			if ( isset( $term['terms'] ) ) {
				$conditions['terms'][ $i ] = self::prefix_conditions( $term, $prefix, $exclude );
			} elseif ( isset( $term['name'] ) && in_array( self::condition_base( (string) $term['name'] ), $exclude, true ) && 'or' !== ( $conditions['relation'] ?? 'and' ) ) {
				unset( $conditions['terms'][ $i ] );
			} elseif ( isset( $term['name'] ) ) {
				$conditions['terms'][ $i ]['name'] = self::name( $prefix, $term['name'] );
			}
		}

		if ( isset( $conditions['terms'] ) ) {
			$conditions['terms'] = array_values( $conditions['terms'] );
		}

		return $conditions;
	}

	/** The setting a condition key asks about: `text!` and `selected_icon[value]!` -> `text`, `selected_icon`. */
	private static function condition_base( string $key ): string {
		return (string) preg_replace( '/(\[.*)?!?$/', '', $key );
	}

	/**
	 * The part's settings without the prefix, as the core widget reads them.
	 *
	 * @param array  $settings The widget's settings (for display).
	 * @param string $source   The core widget.
	 * @param string $prefix   The part's prefix.
	 */
	public static function unprefixed( array $settings, string $source, string $prefix ): array {
		$out = [];

		foreach ( self::source( $source ) as $id => $control ) {
			$key = self::name( $prefix, $id );

			if ( array_key_exists( $key, $settings ) ) {
				$out[ $id ] = $settings[ $key ];
			}
		}

		return $out;
	}

	/**
	 * The classes the core widget would put on its wrapper (its prefix_class settings), for the part's wrapper.
	 *
	 * @param array  $settings The part's settings, without the prefix.
	 * @param string $source   The core widget.
	 */
	public static function classes( array $settings, string $source ): array {
		$classes = [];

		foreach ( self::source( $source ) as $id => $control ) {
			if ( ! isset( $control['prefix_class'] ) || ! isset( $settings[ $id ] ) || '' === $settings[ $id ] || is_array( $settings[ $id ] ) ) {
				continue;
			}

			$device = ! empty( $control['responsive']['max'] ) ? '-' . $control['responsive']['max'] : '';
			$device = ! empty( $control['parent'] ) ? $device : '';
			$classes[] = str_replace( '%s', $device, (string) $control['prefix_class'] ) . $settings[ $id ];
		}

		return $classes;
	}

	/** The styles a core widget needs on the page, for the widget that uses it as a part. */
	public static function style_depends( string $source ): array {
		$type = Plugin::$instance->widgets_manager->get_widget_types( $source );

		return $type instanceof Widget_Base ? (array) $type->get_style_depends() : [];
	}
}

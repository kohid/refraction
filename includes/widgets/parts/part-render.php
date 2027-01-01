<?php
namespace Refraction\Includes\Widgets\Parts;

use Refraction\Plugin;
use Refraction\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Draws a shared part (Part_Controls) with the core widget's own markup: a hidden instance of the core widget gets the
 * part's settings without the prefix and renders, inside `<div class="rf-part rf-part-<prefix>">`, so every selector
 * Part_Controls scoped to that wrapper styles it exactly as it styles the core widget.
 */
class Part_Render {

	/**
	 * The part's markup.
	 *
	 * @param Widget_Base $host     The widget that has the part.
	 * @param string      $source   The core widget (`button`...).
	 * @param string      $prefix   The part's prefix.
	 * @param array       $settings The host's settings for display (pass them when already read), or [].
	 * @param array       $override Settings to use instead of the part's own (a slide's text and link), without prefix.
	 * @param array       $classes  More classes for the part's wrapper.
	 */
	public static function html( Widget_Base $host, string $source, string $prefix, array $settings = [], array $override = [], array $classes = [] ): string {
		$settings = $settings ? $settings : $host->get_settings_for_display();

		return self::markup( $source, $prefix, array_merge( Part_Controls::unprefixed( $settings, $source, $prefix ), $override ), $host->get_id() . '-' . $prefix, $classes );
	}

	/**
	 * The part's markup from its settings alone (0.172.0), for markup drawn again where no widget is at hand (a script
	 * asking for a record again): the settings are those of the core widget, without the prefix.
	 *
	 * @param string $source  The core widget (`button`...).
	 * @param string $prefix  The part's prefix.
	 * @param array  $own     The part's settings, without the prefix.
	 * @param string $id      An id for the hidden core widget.
	 * @param array  $classes More classes for the part's wrapper.
	 */
	public static function markup( string $source, string $prefix, array $own, string $id = '', array $classes = [] ): string {
		$type = Plugin::$instance->widgets_manager->get_widget_types( $source );

		if ( ! $type ) {
			return '';
		}

		$class = get_class( $type );
		$instance = new $class( [
			'id' => '' !== $id ? $id : 'part-' . $prefix,
			'elType' => 'widget',
			'widgetType' => $source,
			'settings' => $own,
		], [] );

		if ( ! method_exists( $instance, 'render_part' ) ) {
			return '';
		}

		ob_start();
		$instance->render_part();
		$inner = (string) ob_get_clean();

		if ( '' === trim( $inner ) ) {
			return '';
		}

		// The effects other modules add to the core widget (`rf_...`: a picture's Shape Mask) only count while their own
		// conditions hold, as on the core widget: a shape left behind by another choice gives no class.
		$shown = $own;
		$active = $instance->get_active_settings();

		foreach ( array_keys( $shown ) as $id ) {
			if ( 0 === strpos( (string) $id, 'rf_' ) && ! isset( $active[ $id ] ) ) {
				unset( $shown[ $id ] );
			}
		}

		$wrapper = array_merge( [ 'rf-part', 'rf-part--' . $source, Part_Controls::scope( $prefix ) ], Part_Controls::classes( $shown, $source ), $classes );

		/**
		 * More attributes for a part's wrapper (0.223.0): what a module's script reads on the core widget's own wrapper.
		 *
		 * @param array  $attrs  [ name => value ].
		 * @param string $source The core widget.
		 * @param array  $shown  The part's settings, without the prefix.
		 */
		$attrs = (array) apply_filters( 'refraction/widgets/part_attributes', [], $source, $shown );
		$extra = '';

		foreach ( $attrs as $name => $value ) {
			$extra .= ' ' . esc_attr( $name ) . '="' . esc_attr( $value ) . '"';
		}

		return '<div class="' . esc_attr( implode( ' ', array_unique( array_filter( $wrapper ) ) ) ) . '"' . $extra . '>' . $inner . '</div>';
	}

	public static function print( Widget_Base $host, string $source, string $prefix, array $settings = [], array $override = [], array $classes = [] ): void {
		echo self::html( $host, $source, $prefix, $settings, $override, $classes ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built by the core widget's render().
	}

	/**
	 * A Button part as a real <button>, for a widget's script (0.204.0): the Button widget draws a link with
	 * role="button" when it has no link.
	 *
	 * @param string $html  The part's markup (html() or markup() with an empty link).
	 * @param string $class More classes for the button.
	 * @param array  $attrs More attributes (true: an attribute with no value).
	 */
	public static function as_button( string $html, string $class, array $attrs = [] ): string {
		$attrs += [ 'type' => 'button' ];
		$extra = '';

		foreach ( $attrs as $name => $value ) {
			$extra .= true === $value ? ' ' . esc_attr( $name ) : ' ' . esc_attr( $name ) . '="' . esc_attr( $value ) . '"';
		}

		$html = (string) preg_replace_callback( '/<a\s([^>]*)>/', static function ( $m ) use ( $class, $extra ) {
			$tag = str_replace( ' role="button"', '', ' ' . $m[1] );
			$tag = (string) preg_replace( '/ class="/', ' class="' . esc_attr( $class ) . ' ', $tag, 1 );

			return '<button' . rtrim( $tag ) . $extra . '>';
		}, $html, 1 );

		return (string) preg_replace( '/<\/a>(?!.*<\/a>)/s', '</button>', $html, 1 );
	}
}

<?php
namespace Refraction\Modules\Addons\Classes;

use Refraction\Modules\Addons\Widgets\Missing_Widget;
use Refraction\Plugin;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Keeps widgets whose code is not here (an add-on that is off, a plugin that was removed). The editor used to leave
 * them out, and the next save wrote the page without them. On the way to the editor each becomes a Missing_Widget that
 * carries the whole element; on the way back to the database it becomes the element again.
 */
class Missing_Widgets {

	/**
	 * @param array $elements Elements as saved.
	 * @return array The same, with a stand-in for each widget no one registers.
	 */
	public static function wrap( array $elements ): array {
		foreach ( $elements as $key => $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			$type = (string) ( $element['widgetType'] ?? '' );

			if ( 'widget' === ( $element['elType'] ?? '' ) && '' !== $type && ! Plugin::$instance->widgets_manager->get_widget_types( $type ) ) {
				$elements[ $key ] = self::stand_in( $element, $type );
			} elseif ( ! empty( $element['elements'] ) && is_array( $element['elements'] ) ) {
				$elements[ $key ]['elements'] = self::wrap( $element['elements'] );
			}
		}

		return $elements;
	}

	private static function stand_in( array $element, string $type ): array {
		$id = Registry::of_widget( $type );
		$addon = Registry::all()[ $id ] ?? null;
		// Refraction's own shop widgets (woo-) start with WooCommerce too, and belong to no add-on.
		$woocommerce = Registry::woocommerce();
		$plugin = 0 === strpos( $type, 'woo-' ) && ! $woocommerce['active'] ? $woocommerce : Registry::plugin_missing( $id );

		if ( $plugin ) {
			/* translators: %s: plugin name, for example "WooCommerce". */
			$title = sprintf( __( 'This widget needs %s', 'refraction' ), $plugin['name'] );
			/* translators: %s: plugin name, for example "WooCommerce". */
			$text = sprintf( __( 'Activate %s in Plugins to see and edit it. It is kept as it was.', 'refraction' ), $plugin['name'] );
		} elseif ( $addon ) {
			/* translators: %s: add-on name, for example "Form Builder". */
			$title = sprintf( __( 'This widget needs %s', 'refraction' ), $addon['title'] );
			$text = $addon['available']
				/* translators: %s: add-on name, for example "Form Builder". */
				? sprintf( __( 'Turn on %s in Refraction > Add-ons to see and edit it. It is kept as it was.', 'refraction' ), $addon['title'] )
				/* translators: %s: add-on name, for example "Form Builder". */
				: sprintf( __( '%s is part of Refraction Pro. The widget is kept as it was.', 'refraction' ), $addon['title'] );
		} else {
			$title = __( 'This widget is not available', 'refraction' );
			/* translators: %s: widget type, for example "my-plugin-slider". */
			$text = sprintf( __( 'The plugin or setting that adds "%s" is off. The widget is kept as it was.', 'refraction' ), $type );
		}

		return [
			'id' => $element['id'] ?? Utils::generate_random_string(),
			'elType' => 'widget',
			'widgetType' => Missing_Widget::NAME,
			'isInner' => (bool) ( $element['isInner'] ?? false ),
			'settings' => [
				'missing_title' => $title,
				'missing_text' => $text,
				'missing_element' => base64_encode( (string) wp_json_encode( $element ) ), // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode
			],
			'elements' => [],
		];
	}

	/**
	 * @param array $elements Elements about to be saved.
	 * @return array The same, with each stand-in back to the element it carries.
	 */
	public static function unwrap( array $elements ): array {
		foreach ( $elements as $key => $element ) {
			if ( Missing_Widget::NAME === ( $element['widgetType'] ?? '' ) ) {
				$elements[ $key ] = self::original( $element ) ?? $element;
			} elseif ( ! empty( $element['elements'] ) && is_array( $element['elements'] ) ) {
				$elements[ $key ]['elements'] = self::unwrap( $element['elements'] );
			}
		}

		return $elements;
	}

	private static function original( array $stand_in ): ?array {
		$carried = $stand_in['settings']['missing_element'] ?? '';
		$original = is_string( $carried ) ? json_decode( (string) base64_decode( $carried, true ), true ) : null; // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode

		if ( ! is_array( $original ) || 'widget' !== ( $original['elType'] ?? '' ) || empty( $original['widgetType'] ) ) {
			return null;
		}

		// The save cleaned what this person may not write before the element was unpacked: clean the inside too.
		if ( ! current_user_can( 'unfiltered_html' ) ) {
			$original = Utils::kses_post_deep( $original );
		}

		// A copy made in the editor: new ids inside it as well.
		if ( isset( $stand_in['id'], $original['id'] ) && $stand_in['id'] !== $original['id'] ) {
			$original = self::with_new_ids( $original );
			$original['id'] = $stand_in['id'];
		}

		return $original;
	}

	private static function with_new_ids( array $element ): array {
		$element['id'] = Utils::generate_random_string();

		foreach ( (array) ( $element['elements'] ?? [] ) as $key => $child ) {
			$element['elements'][ $key ] = self::with_new_ids( $child );
		}

		return $element;
	}
}

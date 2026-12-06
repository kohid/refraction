<?php
namespace Refraction\Core\Utils;

use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A color setting read in PHP (0.172.0). A color linked to one of the kit's global colors is saved as the link
 * (`__globals__[ key ] = globals/colors?id=X`) with an empty value: CSS written from `selectors` follows the link, but
 * a widget that reads the setting itself (an inline style, a script's data, an email) has to follow it too.
 */
class Color_Value {

	/**
	 * The color of a setting.
	 *
	 * @param array  $settings The element's settings (with `__globals__`).
	 * @param string $key      The setting.
	 * @param bool   $value    True: the global's own color (where CSS variables do not reach: a canvas, an email);
	 *                         false: the kit's CSS variable, which follows later changes to the kit.
	 */
	public static function of( array $settings, string $key, bool $value = false ): string {
		$link = (string) ( $settings['__globals__'][ $key ] ?? '' );

		if ( preg_match( '/^globals\/colors\?id=([\w-]+)$/', $link, $m ) ) {
			return $value ? self::kit_color( $m[1] ) : 'var(--e-global-color-' . $m[1] . ')';
		}

		$own = $settings[ $key ] ?? '';

		return is_string( $own ) ? trim( $own ) : '';
	}

	/** A hex, rgb(a) or hsl(a) color, or a kit color's variable: safe to put in a style attribute. */
	public static function is_color( string $color ): bool {
		return (bool) preg_match( '/^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([0-9.,%\s\/]+\)|var\(--e-global-color-[\w-]+\))$/i', trim( $color ) );
	}

	/** A kit color by its id ("primary", or a custom color's id), or ''. */
	public static function kit_color( string $id ): string {
		static $colors = null;

		if ( null === $colors ) {
			$colors = [];
			$kit = Plugin::$instance->kits_manager->get_active_kit_for_frontend();

			if ( $kit ) {
				foreach ( array_merge( (array) $kit->get_settings_for_display( 'system_colors' ), (array) $kit->get_settings_for_display( 'custom_colors' ) ) as $row ) {
					if ( is_array( $row ) && ! empty( $row['_id'] ) ) {
						$colors[ (string) $row['_id'] ] = (string) ( $row['color'] ?? '' );
					}
				}
			}
		}

		return $colors[ $id ] ?? '';
	}
}

<?php
namespace Refraction\Core\Kits;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The site settings a brand-new site starts with, saved in its first kit (Manager::create_default_kit()). They are not
 * the controls' defaults, so a site that is already there keeps the look it has when Refraction is updated.
 */
class Starter_Settings {

	/**
	 * System colors that read on white and light grey, and carry white text (WCAG AA, 4.5:1): the same hues as the
	 * controls' defaults, darker. scripts/test-kit-starter.php measures them.
	 */
	public static function get(): array {
		return [
			'system_colors' => [
				[
					'_id' => 'primary',
					'title' => esc_html__( 'Primary', 'refraction' ),
					'color' => '#17708F',
				],
				[
					'_id' => 'secondary',
					'title' => esc_html__( 'Secondary', 'refraction' ),
					'color' => '#54595F',
				],
				[
					'_id' => 'text',
					'title' => esc_html__( 'Text', 'refraction' ),
					'color' => '#666B70',
				],
				[
					'_id' => 'accent',
					'title' => esc_html__( 'Accent', 'refraction' ),
					'color' => '#1F7F39',
				],
			],
			'theme_buttons_default' => 'yes',
		];
	}

	/**
	 * Settings without what the starter put in and nobody changed: used when another builder's site settings are brought
	 * over, whose pages were made with the old defaults.
	 */
	public static function without( array $settings ): array {
		foreach ( self::get() as $key => $value ) {
			if ( array_key_exists( $key, $settings ) && $settings[ $key ] === $value ) {
				unset( $settings[ $key ] );
			}
		}

		return $settings;
	}
}

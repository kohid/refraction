<?php
namespace Refraction\Modules\AskClaude\Classes;

use Refraction\Core\Settings\Page\Manager as Page_Settings;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** The site's Site Settings for Claude (0.226.0): what its designs inherit (get_site) and must follow (Site_Style). */
class Site_Report {

	/** The Site Settings that change how a page looks (not the identity, business details, CSS or cursor). */
	const LOOK = '/^(body_|link_|h[1-6]_|paragraph_spacing|button_|image_|form_|container_|space_between|page_title_selector|stretched_section_container|default_page_template|lightbox_|rf_theme_|rf_sk_)/';

	/** Typed in pages, never by this report. */
	private static function saved(): array {
		$kit = Plugin::$instance->kits_manager->get_active_id();
		$saved = $kit ? get_post_meta( $kit, Page_Settings::META_KEY, true ) : [];

		return is_array( $saved ) ? $saved : [];
	}

	private static function blank( $value ): bool {
		if ( is_array( $value ) ) {
			return ! array_filter( array_diff_key( $value, [ 'unit' => 1, 'isLinked' => 1, 'sizes' => 1 ] ), static function ( $part ) {
				return ! in_array( $part, [ '', null, [] ], true );
			} );
		}

		return in_array( $value, [ '', null ], true );
	}

	/** For get_site: the look a new element has before anything is set on it. */
	public static function look(): array {
		$saved = self::saved();
		$look = array_filter( $saved, static function ( $value, $name ) {
			return 1 === preg_match( self::LOOK, (string) $name ) && ! self::blank( $value );
		}, ARRAY_FILTER_USE_BOTH );
		$globals = array_filter( (array) ( $saved['__globals__'] ?? [] ), static function ( $ref, $name ) {
			return $ref && 1 === preg_match( self::LOOK, (string) $name );
		}, ARRAY_FILTER_USE_BOTH );

		ksort( $look );

		return [
			'name' => get_bloginfo( 'name' ),
			'tagline' => get_bloginfo( 'description' ),
			'logo' => (int) get_theme_mod( 'custom_logo' ),
			'look' => (object) $look,
			'look_globals' => (object) $globals,
			'follow' => Key_Store::follow(),
			'use' => 'These are in force already: body and heading text, links, buttons, pictures, form fields, the content width and the space between widgets look like this on every page. Set one of them on an element only where the design must differ there. follow says how results are matched to Site Settings when they are saved: "link" = a color or font equal to a site one becomes a reference to it; "strict" = close colors too, and fonts the site does not have are left out; "off" = as sent. The answer\'s site_style names what is not the site\'s: change it to a global color or font unless the person asked for another one.',
		];
	}

	/** For Site_Style: the site's colors, fonts and every family in use. */
	public static function style( Widget_Specs $specs ): array {
		$globals = $specs->globals();
		$typography = [];
		$fonts = [];

		foreach ( $globals['typography'] as $font ) {
			$typography[ $font['id'] ] = [ 'family' => $font['family'], 'weight' => $font['weight'] ];
			$fonts[] = $font['family'];
		}

		foreach ( self::saved() as $name => $value ) {
			if ( is_string( $value ) && '_font_family' === substr( (string) $name, -12 ) ) {
				$fonts[] = $value;
			}
		}

		return [
			'colors' => array_column( $globals['colors'], 'color', 'id' ),
			'typography' => $typography,
			'fonts' => array_values( array_unique( array_filter( $fonts ) ) ),
		];
	}
}

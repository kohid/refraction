<?php
namespace Refraction\Modules\Migration\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The other builder's site options (its Settings page) carried to their Refraction twins (0.178.2). The kit (colours,
 * fonts, Theme Style) always came over; these did not, so a converted site lost choices such as "Disable Default
 * Colors / Fonts" (Theme Style's Body Text Color then did nothing) and "Enable Unfiltered File Uploads" (SVG uploads
 * were refused). Only an option Refraction holds no value for is copied: a choice made in Refraction stays.
 */
final class Site_Options {

	/** Set once the options of a site converted before 0.178.2 have been copied. */
	const DONE_OPTION = 'refraction_migration_site_options';

	/** The Settings page options both builders share (stored as `<builder>_<name>`). */
	const NAMES = [
		'cpt_support',
		'disable_color_schemes',
		'disable_typography_schemes',
		'google_maps_api_key',
		'editor_break_lines',
		'unfiltered_files_upload',
		'google_font',
		'font_display',
		'css_print_method',
		'optimized_image_loading',
		'optimized_gutenberg_loading',
		'lazy_load_background_images',
		'local_google_fonts',
	];

	/**
	 * Copies every shared option the other builder has a value for and Refraction does not.
	 *
	 * @return string[] The names copied.
	 */
	public static function copy(): array {
		$copied = [];

		foreach ( self::NAMES as $name ) {
			$theirs = get_option( Upstream::option( $name ), null );

			if ( null === $theirs || null !== get_option( 'refraction_' . $name, null ) ) {
				continue;
			}

			update_option( 'refraction_' . $name, $theirs );
			$copied[] = $name;
		}

		update_option( self::DONE_OPTION, time(), false );

		return $copied;
	}

	/** For a site that came from the other builder (its active kit is known) and was converted before 0.178.2: once. */
	public static function maybe_copy_once(): void {
		if ( get_option( self::DONE_OPTION ) || ! get_option( Upstream::option( 'active_kit' ) ) ) {
			return;
		}

		self::copy();
	}
}

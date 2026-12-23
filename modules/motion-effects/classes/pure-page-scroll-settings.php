<?php
namespace Refraction\Modules\MotionEffects\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Page Settings > Scrolling: the page's scroll behaviour, clamped into the config `page-scroll.js` reads.
 * No WordPress calls: tested standalone by scripts/test-motion.php.
 */
class Pure_Page_Scroll_Settings {

	/** sections: one section per scroll; smooth: eased wheel scrolling; snap: the browser's own scroll snapping. */
	const MODES = [ 'sections', 'smooth', 'snap' ];

	/** Where the reading progress line stands. */
	const LINES = [ 'top', 'bottom' ];

	/** @return array Empty when the page scrolls normally and shows nothing. */
	public static function normalize( array $settings ): array {
		$mode = $settings['rf_page_scroll'] ?? '';
		$mode = is_string( $mode ) && in_array( $mode, self::MODES, true ) ? $mode : '';
		$line = $settings['rf_page_scroll_line'] ?? '';
		$line = is_string( $line ) && in_array( $line, self::LINES, true ) ? $line : '';

		if ( '' === $mode && '' === $line ) {
			return [];
		}

		$dots = [ 'sections' => 'rf_page_scroll_dots', 'snap' => 'rf_page_scroll_snap_dots' ];

		return [
			'mode' => $mode,
			'speed' => (int) Pure_Motion_Settings::number( $settings, 'rf_page_scroll_speed', 900, 300, 2500 ),
			'easing' => Pure_Motion_Settings::pick( $settings, 'rf_page_scroll_easing', [ 'inout', 'out', 'linear' ] ),
			'smoothness' => (int) Pure_Motion_Settings::number( $settings, 'rf_page_scroll_smoothness', 5, 1, 10 ),
			'reach' => (int) Pure_Motion_Settings::number( $settings, 'rf_page_scroll_reach', 100, 50, 250 ),
			'glide' => 'yes' === ( $settings['rf_page_scroll_glide'] ?? 'yes' ),
			'snap' => Pure_Motion_Settings::pick( $settings, 'rf_page_scroll_snap', [ 'proximity', 'mandatory' ] ),
			'dots' => isset( $dots[ $mode ] ) && Pure_Motion_Settings::on( $settings, $dots[ $mode ] ),
			'look' => Pure_Motion_Settings::pick( $settings, 'rf_page_scroll_dots_look', [ 'dots', 'lines', 'numbers', 'names' ] ),
			'side' => Pure_Motion_Settings::pick( $settings, 'rf_page_scroll_dots_side', [ 'right', 'left' ] ),
			'line' => $line,
			'offset' => (int) Pure_Motion_Settings::number( $settings, 'rf_page_scroll_offset', 0, 0, 400 ),
			'touch' => Pure_Motion_Settings::on( $settings, 'rf_page_scroll_touch' ),
		];
	}
}

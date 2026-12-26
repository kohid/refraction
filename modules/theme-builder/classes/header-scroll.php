<?php
namespace Refraction\Modules\ThemeBuilder\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Header Settings > Position and On Scroll: what the saved settings mean for the page. No WordPress calls.
 *
 * The position itself is CSS (it can differ per device); the script only adds the scrolled state and hides the header.
 */
class Header_Scroll {

	const HIDE = [ 'slide', 'fade', 'scale', 'flip', 'blur' ];
	const BACK = [ 'up', 'top', 'drop' ];
	const PINNED = [ 'fixed', 'sticky' ];

	/** Whether any setting of these sections was changed, so the header needs its stylesheet. */
	public static function is_styled( array $saved ): bool {
		foreach ( $saved as $key => $value ) {
			if ( 0 === strpos( (string) $key, 'rf_header_' ) && '' !== $value && 'default' !== $value && [] !== $value ) {
				return true;
			}
		}

		return false;
	}

	/** Whether the header stays on the screen on at least one device. */
	public static function is_pinned( array $saved ): bool {
		foreach ( $saved as $key => $value ) {
			if ( 0 === strpos( (string) $key, 'rf_header_position' ) && in_array( $value, self::PINNED, true ) ) {
				return true;
			}
		}

		return false;
	}

	/** Whether a container of the header has a look of its own at the top or when scrolled (Header_Rows). */
	public static function has_rows( string $elements ): bool {
		return false !== strpos( $elements, '"rf_onscroll_' );
	}

	/** @return array{at: int, until: int, hide: string, hideAt: int, back: string} What header-scroll.js reads. */
	public static function config( array $saved ): array {
		$hide = $saved['rf_header_hide'] ?? '';
		$back = $saved['rf_header_back'] ?? '';

		$at = self::number( $saved['rf_header_scroll_at'] ?? 0 );
		$until = $saved['rf_header_scroll_back'] ?? '';

		return [
			'at' => $at,
			'until' => is_numeric( $until ) ? min( $at, self::number( $until ) ) : $at,
			'hide' => in_array( $hide, self::HIDE, true ) ? $hide : '',
			'hideAt' => self::number( $saved['rf_header_hide_at'] ?? 0 ),
			'back' => in_array( $back, self::BACK, true ) ? $back : 'up',
		];
	}

	private static function number( $value ): int {
		return is_numeric( $value ) ? (int) max( 0, min( 5000, $value ) ) : 0;
	}
}

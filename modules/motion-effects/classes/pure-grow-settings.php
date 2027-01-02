<?php
namespace Refraction\Modules\MotionEffects\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * "Grows with the scroll" of containers: the raw control values as the small config `grow.js` reads and the classes the
 * CSS draws it from. Sizes are CSS variables written by the controls. No WordPress calls: tested by scripts/test-motion.php.
 */
class Pure_Grow_Settings {

	const MODES = [ 'edges', 'fill' ];

	/** When what is on the container shows: as it is nearly full, all the time, or only at the start. */
	const TEXTS = [ 'end', 'always', 'start' ];

	/** While it fills the screen: everything in it gets bigger, or it stays still and more of it shows. */
	const LOOKS = [ 'scale', 'window' ];

	public static function uses_grow( array $settings ): bool {
		return in_array( $settings['rf_grow'] ?? '', self::MODES, true );
	}

	/** Whether the page is held while it grows (it stays in a taller box). */
	public static function pins( array $settings ): bool {
		return 'fill' === ( $settings['rf_grow'] ?? '' );
	}

	/** Whether it is printed inside a box of its own: to be held in, or for the color around it (also a global one). */
	public static function has_track( array $settings ): bool {
		return self::pins( $settings ) || ( self::uses_grow( $settings ) && ( ! empty( $settings['rf_grow_around'] ) || ! empty( $settings['__globals__']['rf_grow_around'] ) ) );
	}

	/**
	 * @param string[] $valid_devices Device keys that exist on this site.
	 * @return array Empty when the container does not grow.
	 */
	public static function normalize( array $settings, array $valid_devices ): array {
		if ( ! self::uses_grow( $settings ) ) {
			return [];
		}

		// Without a background there is only its content to look at: that stays visible.
		$bare = '' === (string) ( $settings['background_background'] ?? '' );

		return [
			'mode' => $settings['rf_grow'],
			'look' => self::pins( $settings ) ? Pure_Motion_Settings::pick( $settings, 'rf_grow_look', self::LOOKS ) : 'window',
			'text' => $bare ? 'always' : Pure_Motion_Settings::pick( $settings, 'rf_grow_text', self::TEXTS ),
			'bare' => $bare,
			'devices' => Pure_Motion_Settings::devices( $settings, 'rf_grow_devices', $valid_devices, $valid_devices ),
		];
	}

	public static function classes( array $grow ): string {
		return "rf-grow rf-grow--{$grow['mode']} rf-grow--{$grow['look']} rf-grow--text-{$grow['text']}" . ( $grow['bare'] ? ' rf-grow--bare' : '' );
	}
}

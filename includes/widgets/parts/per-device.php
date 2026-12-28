<?php
namespace Refraction\Includes\Widgets\Parts;

use Refraction\Controls_Manager;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Settings per screen size for choices and switches (0.215.0).
 *
 * On a smaller screen an empty value means "as on the larger one", so a choice's "None" (an empty value) and a switch
 * turned off could never be picked there. The smaller screens' copies get a value of their own for them ('none' and
 * 'no'); the desktop control, and every saved page, stays as it is.
 *
 * Use as the `device_args` of an add_responsive_control(). Scripts read the value with
 * refractionFrontend.utils.controls.getResponsiveControlValue() and treat 'none' / 'no' as off.
 */
class Per_Device {

	/**
	 * A choice (SELECT): the smaller screens start with "As on the larger screen" instead of an empty box. A choice whose
	 * "None" is an empty value keeps it there too, saved as 'none'.
	 */
	public static function choice( array $options ): array {
		$none = isset( $options[''] ) ? [ 'none' => $options[''] ] : [];
		unset( $options[''] );

		return self::args( [ 'options' => [ '' => self::same() ] + $options + $none ] );
	}

	/** A switch (return value 'yes'): on the smaller screens a choice of the larger screen's, on or off. */
	public static function toggle(): array {
		return self::args( [
			'type' => Controls_Manager::SELECT,
			'options' => [
				'' => self::same(),
				'yes' => esc_html__( 'On', 'refraction' ),
				'no' => esc_html__( 'Off', 'refraction' ),
			],
		] );
	}

	/**
	 * Whether a switch is on for any screen size, so its markup is printed (CSS then shows it where it is on).
	 *
	 * @param array  $settings The widget's settings.
	 * @param string $name     The switch.
	 */
	public static function any( array $settings, string $name ): bool {
		foreach ( self::keys( $name ) as $key ) {
			if ( 'yes' === ( $settings[ $key ] ?? '' ) ) {
				return true;
			}
		}

		return false;
	}

	/** A setting's names, one per screen size: `dots`, `dots_tablet`, `dots_mobile`... */
	public static function keys( string $name ): array {
		return array_merge( [ $name ], array_map( function ( $device ) use ( $name ) {
			return $name . '_' . $device;
		}, self::devices() ) );
	}

	private static function same(): string {
		return esc_html__( 'As on the larger screen', 'refraction' );
	}

	private static function args( array $args ): array {
		return array_fill_keys( self::devices(), $args );
	}

	private static function devices(): array {
		return array_values( array_diff( Plugin::$instance->breakpoints->get_active_devices_list(), [ 'desktop' ] ) );
	}
}

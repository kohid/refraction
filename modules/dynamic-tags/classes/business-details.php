<?php
namespace Refraction\Modules\DynamicTags\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The site's business details (Site Settings > Business Details): one place for the
 * name, phone, email, address, hours and social links that pages show through the
 * Business Detail and Business Link dynamic tags. The kit stores each as `business_<field>`.
 */
class Business_Details {

	const FIELDS = [ 'name', 'phone', 'whatsapp', 'email', 'address', 'area', 'hours', 'facebook', 'instagram' ];

	/** Field => label, for the panel. */
	public static function labels(): array {
		return [
			'name' => esc_html__( 'Business name', 'refraction' ),
			'phone' => esc_html__( 'Phone', 'refraction' ),
			'whatsapp' => esc_html__( 'WhatsApp', 'refraction' ),
			'email' => esc_html__( 'Email', 'refraction' ),
			'address' => esc_html__( 'Address', 'refraction' ),
			'area' => esc_html__( 'Service area', 'refraction' ),
			'hours' => esc_html__( 'Opening hours', 'refraction' ),
			'facebook' => esc_html__( 'Facebook', 'refraction' ),
			'instagram' => esc_html__( 'Instagram', 'refraction' ),
		];
	}

	/** The fields a Business Link can point to. */
	public static function link_fields(): array {
		return [ 'phone', 'whatsapp', 'email', 'address', 'facebook', 'instagram' ];
	}

	/** The active kit's business settings. */
	public static function from_kit(): array {
		$kit = \Refraction\Plugin::$instance->kits_manager->get_active_kit_for_frontend();
		$out = [];

		foreach ( self::FIELDS as $field ) {
			$out[ 'business_' . $field ] = $kit ? (string) $kit->get_settings( 'business_' . $field ) : '';
		}

		return $out;
	}

	/** A field's plain value ('' for an unknown field). */
	public static function text( array $values, string $field ): string {
		if ( ! in_array( $field, self::FIELDS, true ) ) {
			return '';
		}

		return trim( (string) ( $values[ 'business_' . $field ] ?? '' ) );
	}

	/** The link a field makes, or '' when it makes none or its value cannot make one. */
	public static function link( array $values, string $field ): string {
		$value = self::text( $values, $field );

		if ( '' === $value || ! in_array( $field, self::link_fields(), true ) ) {
			return '';
		}

		switch ( $field ) {
			case 'phone':
				return Contact_Url::build( 'tel', [ 'number' => $value ] );
			case 'whatsapp':
				return Contact_Url::build( 'whatsapp', [ 'number' => $value ] );
			case 'email':
				return Contact_Url::build( 'email', [ 'to' => $value ] );
			case 'address':
				$one_line = implode( ', ', array_filter( array_map( 'trim', preg_split( '/\R/', $value ) ) ) );

				return 'https://www.google.com/maps/search/?api=1&query=' . rawurlencode( $one_line );
		}

		return preg_match( '#^https?://[^\s<>"]+$#i', $value ) ? $value : '';
	}
}

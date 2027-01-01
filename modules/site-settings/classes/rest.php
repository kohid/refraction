<?php
namespace Refraction\Modules\SiteSettings\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** refraction/v1/site-settings: read, save, and the CSS of changes not saved yet. */
class Rest {

	const NS = 'refraction/v1';

	public static function register(): void {
		$allowed = [ Store::class, 'can_edit' ];

		register_rest_route( self::NS, '/site-settings', [
			[
				'methods' => 'GET',
				'callback' => static function () {
					return Store::read( Store::kit() );
				},
				'permission_callback' => $allowed,
			],
			[
				'methods' => 'POST',
				'callback' => [ __CLASS__, 'save' ],
				'permission_callback' => $allowed,
			],
		] );
		register_rest_route( self::NS, '/site-settings/preview', [
			'methods' => 'POST',
			'callback' => static function ( \WP_REST_Request $request ) {
				return Store::preview( Store::kit(), (array) $request->get_param( 'changes' ), (array) $request->get_param( 'globals' ) );
			},
			'permission_callback' => $allowed,
		] );
	}

	public static function save( \WP_REST_Request $request ) {
		$refused = Store::save( Store::kit(), (array) $request->get_param( 'changes' ), (array) $request->get_param( 'globals' ) );

		if ( is_wp_error( $refused ) ) {
			return $refused;
		}

		return [ 'values' => (object) Store::values( Store::kit() ), 'devices' => Store::devices(), 'refused' => $refused ];
	}
}

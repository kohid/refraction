<?php
namespace Refraction\Modules\MapMarkers;

use Refraction\Core\Base\Module as BaseModule;
use Refraction\Modules\MapMarkers\Classes\Geocoder;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Map Markers (0.182.0): the Google Maps widget's markers, each placed at a real address. The widget's settings and
 * markup are in includes/widgets/google-maps.php; this module answers the editor's address lookups
 * (`refraction/v1/map-geocode`, for people who can edit pages) and gives the editor its address.
 * assets/js/frontend/map-markers.js places the markers over the map and looks addresses up in Edit Mode.
 */
class Module extends BaseModule {

	public function get_name() {
		return 'map-markers';
	}

	public function __construct() {
		parent::__construct();

		add_action( 'rest_api_init', [ $this, 'register_routes' ] );

		add_filter( 'refraction/editor/localize_settings', function ( $settings ) {
			$settings['mapGeocode'] = [
				'url' => esc_url_raw( rest_url( 'refraction/v1/map-geocode' ) ),
				'nonce' => wp_create_nonce( 'wp_rest' ),
			];

			return $settings;
		} );
	}

	public function register_routes() {
		register_rest_route( 'refraction/v1', '/map-geocode', [
			'methods' => 'GET',
			'permission_callback' => static fn () => current_user_can( 'edit_posts' ),
			'args' => [
				'q' => [
					'type' => 'string',
					'required' => true,
				],
				'context' => [
					'type' => 'string',
					'default' => '',
				],
				'near' => [
					'type' => 'string',
					'default' => '',
				],
			],
			'callback' => static function ( \WP_REST_Request $request ) {
				$near = Geocoder::parse_point( (string) $request['near'] );
				$point = Geocoder::find( (string) $request['q'], (string) $request['context'], $near ? $near : [] );

				return rest_ensure_response( [
					'found' => (bool) $point,
					'lat' => $point[0] ?? null,
					'lng' => $point[1] ?? null,
				] );
			},
		] );
	}
}

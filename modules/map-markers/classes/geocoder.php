<?php
namespace Refraction\Modules\MapMarkers\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Finds where an address is (0.182.0), for the Google Maps widget's markers: OpenStreetMap's Nominatim first (exact
 * buildings and house numbers), then Photon (the service the Form Builder Address field uses). Asked by this site's
 * server only when someone types an address in the editor; the answer is saved in the page, so visitors never cause a
 * lookup. Answers are kept 30 days (not found: one day), and Nominatim is asked at most once a second (its rule).
 */
class Geocoder {

	const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
	const PHOTON = 'https://photon.komoot.io/api/';

	/**
	 * Where the address is, as [ lat, lng ], or null.
	 *
	 * @param string $address What was typed for the marker ("86 Church Street").
	 * @param string $context The map's Location ("Inverness"), added when the address does not name it.
	 * @param array  $near    [ lat, lng ] to prefer places near (the map's centre), or [].
	 */
	public static function find( string $address, string $context = '', array $near = [] ): ?array {
		$address = self::clean( $address );
		$context = self::clean( $context );

		if ( '' === $address ) {
			return null;
		}

		$point = self::parse_point( $address );

		if ( $point ) {
			return $point;
		}

		$queries = [ $address ];

		if ( '' !== $context && false === stripos( $address, $context ) ) {
			array_unshift( $queries, $address . ', ' . $context );
		}

		$cache = 'rf_geo_' . md5( wp_json_encode( [ $queries, $near ] ) );
		$saved = get_transient( $cache );

		if ( is_array( $saved ) ) {
			return $saved['point'] ?? null;
		}

		$point = null;

		foreach ( $queries as $query ) {
			$point = self::nominatim( $query ) ?? self::photon( $query, $near );

			if ( $point ) {
				break;
			}
		}

		set_transient( $cache, [ 'point' => $point ], $point ? 30 * DAY_IN_SECONDS : DAY_IN_SECONDS );

		return $point;
	}

	/** "57.47, -4.22" typed as the address is the point itself. */
	public static function parse_point( string $text ): ?array {
		if ( ! preg_match( '/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/', $text, $m ) ) {
			return null;
		}

		$lat = (float) $m[1];
		$lng = (float) $m[2];

		return abs( $lat ) <= 85 && abs( $lng ) <= 180 ? [ $lat, $lng ] : null;
	}

	private static function clean( string $text ): string {
		return trim( preg_replace( '/\s+/u', ' ', wp_strip_all_tags( $text ) ) );
	}

	private static function user_agent(): string {
		return 'Refraction/' . ( defined( 'REFRACTION_VERSION' ) ? REFRACTION_VERSION : '1' ) . ' (WordPress map markers; ' . home_url( '/' ) . ')';
	}

	private static function nominatim( string $query ): ?array {
		// At most one question a second (Nominatim's usage policy).
		$last = (float) get_transient( 'rf_geo_nominatim_last' );
		$wait = $last + 1.1 - microtime( true );

		if ( $wait > 0 && $wait < 2 ) {
			usleep( (int) ( $wait * 1000000 ) );
		}

		set_transient( 'rf_geo_nominatim_last', (string) microtime( true ), MINUTE_IN_SECONDS );

		$response = wp_remote_get( add_query_arg( [
			'q' => rawurlencode( $query ),
			'format' => 'jsonv2',
			'limit' => 1,
		], self::NOMINATIM ), [
			'timeout' => 8,
			'user-agent' => self::user_agent(),
			'headers' => [ 'Accept-Language' => 'en' ],
		] );

		if ( is_wp_error( $response ) || 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return null;
		}

		$found = json_decode( (string) wp_remote_retrieve_body( $response ), true );

		if ( empty( $found[0]['lat'] ) || empty( $found[0]['lon'] ) ) {
			return null;
		}

		return [ round( (float) $found[0]['lat'], 6 ), round( (float) $found[0]['lon'], 6 ) ];
	}

	private static function photon( string $query, array $near ): ?array {
		$args = [
			'q' => rawurlencode( $query ),
			'limit' => 1,
			'lang' => 'en',
		];

		if ( 2 === count( $near ) ) {
			$args['lat'] = (float) $near[0];
			$args['lon'] = (float) $near[1];
		}

		$response = wp_remote_get( add_query_arg( $args, self::PHOTON ), [
			'timeout' => 6,
			'user-agent' => self::user_agent(),
		] );

		if ( is_wp_error( $response ) || 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return null;
		}

		$found = json_decode( (string) wp_remote_retrieve_body( $response ), true );
		$xy = $found['features'][0]['geometry']['coordinates'] ?? null;

		return is_array( $xy ) && 2 === count( $xy ) ? [ round( (float) $xy[1], 6 ), round( (float) $xy[0], 6 ) ] : null;
	}
}

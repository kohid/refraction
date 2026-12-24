<?php
namespace Refraction\Modules\UserProfile\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Profiles in WordPress's Export and Erase Personal Data tools. */
class Privacy {

	public static function register(): void {
		add_filter( 'wp_privacy_personal_data_exporters', static function ( array $all ): array {
			$all['refraction-profile'] = [ 'exporter_friendly_name' => __( 'Refraction profile', 'refraction' ), 'callback' => [ __CLASS__, 'export' ] ];

			return $all;
		} );
		add_filter( 'wp_privacy_personal_data_erasers', static function ( array $all ): array {
			$all['refraction-profile'] = [ 'eraser_friendly_name' => __( 'Refraction profile', 'refraction' ), 'callback' => [ __CLASS__, 'erase' ] ];

			return $all;
		} );
	}

	/** The details kept for a user by Refraction, by their meta name; also fields no page has any more. */
	private static function metas( int $user_id ): array {
		$names = array_map( static fn( array $keys ): string => $keys[0], Fields::SHARED );

		return array_filter( array_keys( (array) get_user_meta( $user_id ) ), static fn( string $name ): bool => 0 === strpos( $name, Fields::META ) || in_array( $name, $names, true ) );
	}

	public static function export( string $email ): array {
		$user = get_user_by( 'email', $email );
		$data = [];

		if ( $user ) {
			$known = Fields::known();
			$labels = array_flip( array_map( static fn( array $keys ): string => $keys[0], Fields::SHARED ) );

			foreach ( self::metas( $user->ID ) as $name ) {
				$value = get_user_meta( $user->ID, $name, true );
				$key = substr( $name, strlen( Fields::META ) );

				$data[] = [
					'name' => isset( $labels[ $name ] ) ? Fields::own()[ $labels[ $name ] ][0] : ( $known[ $key ]['label'] ?? $key ),
					'value' => isset( $known[ $key ] ) ? Fields::text( $known[ $key ], $value ) : implode( ', ', array_filter( (array) $value, 'is_scalar' ) ),
				];
			}

			foreach ( [ 'photo' => __( 'Photo', 'refraction' ), 'cover' => __( 'Cover picture', 'refraction' ) ] as $kind => $name ) {
				if ( Photo::has( $user->ID, $kind ) ) {
					$data[] = [ 'name' => $name, 'value' => Photo::url( $user->ID, $kind ) ];
				}
			}
		}

		return [
			'data' => $data ? [ [ 'group_id' => 'refraction-profile', 'group_label' => __( 'Profile', 'refraction' ), 'item_id' => 'profile-' . $user->ID, 'data' => $data ] ] : [],
			'done' => true,
		];
	}

	public static function erase( string $email ): array {
		$user = get_user_by( 'email', $email );
		$removed = 0;

		if ( $user ) {
			foreach ( array_keys( Photo::META ) as $kind ) {
				$removed += (int) Photo::has( $user->ID, $kind );
				Photo::remove( $user->ID, $kind );
			}

			delete_user_meta( $user->ID, Email_Change::META );

			foreach ( self::metas( $user->ID ) as $name ) {
				delete_user_meta( $user->ID, $name );
				++$removed;
			}
		}

		return [ 'items_removed' => $removed, 'items_retained' => 0, 'messages' => [], 'done' => true ];
	}
}

<?php
namespace Refraction\Modules\UserProfile\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * One piece of a person's information in words: what a User Details widget shows. The widget draws it when the page
 * loads, and the answer to a save draws it again from the same config, which the page carries signed.
 *
 * Config: kind (field, name, address, username, since, role, number, stat) with what that kind needs, `link` ('' none,
 * 'act' what the answer is for: email, call, open, find on a map; or an address of the site's own) and `none` (what
 * to say without an answer).
 */
class Info {

	/** @return array{0:string,1:bool} Markup, and whether there is an answer. `$sample`: an example instead of none, for Edit Mode. */
	public static function draw( \WP_User $user, array $c, bool $sample = false ): array {
		$kind = (string) ( $c['kind'] ?? '' );
		$html = '';

		if ( in_array( $kind, [ 'field', 'name', 'address', 'username', 'since', 'role', 'number', 'stat' ], true ) ) {
			$html = self::$kind( $user, $c, $sample );
		}

		if ( '' === $html ) {
			$none = (string) ( $c['none'] ?? '' );

			return [ '' !== $none ? '<span class="rf-pf-none">' . esc_html( $none ) . '</span>' : '', false ];
		}

		$link = (string) ( $c['link'] ?? '' );

		return [ in_array( $link, [ '', 'act' ], true ) ? $html : '<a href="' . esc_url( $link ) . '">' . wp_strip_all_tags( $html ) . '</a>', true ];
	}

	private static function link( string $url, string $html, array $c ): string {
		return 'act' === ( $c['link'] ?? '' ) ? '<a href="' . esc_url( $url ) . '">' . $html . '</a>' : $html;
	}

	private static function sample( array $field ) {
		$samples = [
			'first_name' => __( 'Alex', 'refraction' ),
			'last_name' => __( 'Morgan', 'refraction' ),
			'phone' => '+44 20 7946 0123',
			'address' => __( '12 Harbour Street', 'refraction' ),
			'city' => __( 'Bristol', 'refraction' ),
			'state' => __( 'Somerset', 'refraction' ),
			'zip_code' => 'BS1 4DJ',
			'website' => 'https://www.example.com',
			'bio' => __( 'A few words about this person, as they wrote them.', 'refraction' ),
			'birthday' => '1990-05-14',
			'company' => __( 'Harbour Studio', 'refraction' ),
			'job_title' => __( 'Interior designer', 'refraction' ),
		];
		$types = [ 'email' => 'name@example.com', 'phone' => '+44 20 7946 0123', 'url' => 'https://www.example.com', 'number' => '12', 'date' => '2026-05-14', 'toggle' => '1', 'select' => $field['options'][0] ?? '', 'choices' => array_slice( $field['options'], 0, 2 ) ];

		return $samples[ $field['key'] ] ?? $types[ $field['type'] ] ?? __( 'Their answer', 'refraction' );
	}

	private static function field( \WP_User $user, array $c, bool $sample ): string {
		$field = is_array( $c['field'] ?? null ) ? $c['field'] : [];

		if ( ! isset( $field['key'], $field['type'] ) ) {
			return '';
		}

		$value = Fields::value( $user, $field );
		$none = in_array( $value, [ '', [] ], true );

		// A switch that was never touched is a "No", as in Profile Details.
		if ( $none && 'toggle' !== $field['type'] ) {
			$value = $sample ? self::sample( $field ) : $value;

			if ( in_array( $value, [ '', [] ], true ) ) {
				return '';
			}
		}

		$html = View::value( $user, $field, $value );

		switch ( $field['type'] ) {
			case 'email':
				// The line about an address that still waits is not part of the link.
				$parts = explode( ' <span', $html, 2 );

				return self::link( 'mailto:' . $value, $parts[0], $c ) . ( isset( $parts[1] ) ? ' <span' . $parts[1] : '' );
			case 'phone':
				return self::link( 'tel:' . preg_replace( '/[^0-9+]/', '', $value ), $html, $c );
			case 'url':
				return 'act' === ( $c['link'] ?? '' ) ? $html : wp_strip_all_tags( $html );
		}

		return $html;
	}

	private static function name( \WP_User $user, array $c, bool $sample ): string {
		$tokens = Fields::tokens( $user );

		if ( 'greeting' === ( $c['show'] ?? '' ) ) {
			return esc_html( $tokens['greeting'] . ', ' . $tokens['first_name'] );
		}

		$full = trim( $user->first_name . ' ' . $user->last_name );

		return esc_html( 'display' === ( $c['show'] ?? '' ) || '' === $full ? $user->display_name : $full );
	}

	private static function address( \WP_User $user, array $c, bool $sample ): string {
		$part = static fn( string $key ): string => (string) Fields::value( $user, Fields::clean( [ 'field' => $key ] ) );
		$parts = array_map( $part, [ 'address' => 'address', 'city' => 'city', 'state' => 'state', 'zip_code' => 'zip_code' ] );

		if ( '' === implode( '', $parts ) ) {
			if ( ! $sample ) {
				return '';
			}

			$parts = array_map( static fn( string $key ): string => self::sample( [ 'key' => $key, 'type' => 'text', 'options' => [] ] ), [ 'address' => 'address', 'city' => 'city', 'state' => 'state', 'zip_code' => 'zip_code' ] );
		}

		$town = trim( implode( ', ', array_filter( [ $parts['city'], $parts['state'] ] ) ) . ' ' . $parts['zip_code'] );
		$lines = array_filter( 'town' === ( $c['show'] ?? '' ) ? [ $town ] : [ $parts['address'], $town ] );

		return self::link( 'https://www.google.com/maps/search/?api=1&query=' . rawurlencode( implode( ', ', $lines ) ), implode( 'lines' === ( $c['show'] ?? '' ) ? '<br>' : ', ', array_map( 'esc_html', $lines ) ), $c );
	}

	private static function username( \WP_User $user, array $c, bool $sample ): string {
		return esc_html( $user->user_login );
	}

	private static function since( \WP_User $user, array $c, bool $sample ): string {
		$time = (int) strtotime( $user->user_registered . ' UTC' );
		$local = $time + (int) ( (float) get_option( 'gmt_offset' ) * HOUR_IN_SECONDS );

		switch ( $c['show'] ?? '' ) {
			case 'length':
				return esc_html( human_time_diff( min( $time, time() - 1 ) ) );
			case 'month':
				return esc_html( date_i18n( 'F Y', $local ) );
			case 'year':
				return esc_html( date_i18n( 'Y', $local ) );
		}

		return esc_html( date_i18n( get_option( 'date_format' ), $local ) );
	}

	private static function role( \WP_User $user, array $c, bool $sample ): string {
		$names = wp_roles()->get_names();
		$role = (string) reset( $user->roles );

		return isset( $names[ $role ] ) ? esc_html( translate_user_role( $names[ $role ] ) ) : '';
	}

	public static function member_number( \WP_User $user, string $prefix, int $digits ): string {
		return $prefix . str_pad( (string) $user->ID, max( 1, min( 12, $digits ) ), '0', STR_PAD_LEFT );
	}

	private static function number( \WP_User $user, array $c, bool $sample ): string {
		return esc_html( self::member_number( $user, (string) ( $c['prefix'] ?? '' ), (int) ( $c['digits'] ?? 6 ) ) );
	}

	private static function stat( \WP_User $user, array $c, bool $sample ): string {
		$count = Activity::count( $user->ID, (string) ( $c['source'] ?? 'all' ) );

		return esc_html( number_format_i18n( $count || ! $sample ? $count : 12 ) );
	}
}

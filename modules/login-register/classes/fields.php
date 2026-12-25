<?php
namespace Refraction\Modules\LoginRegister\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The boxes of the Create Account form. What people answer is kept where the User Profile and User Details widgets and
 * the Form Builder read it: the account itself, `rfb_*` for phone and address, `_rfp_*` for everything a site adds. That
 * prefix also keeps a field named "wp_capabilities" from reaching WordPress's own settings.
 */
class Fields {

	const META = '_rfp_';

	/** Boxes with a meaning of their own: type => [ label, input type, autocomplete, icon, where it is kept ]. */
	public static function ready(): array {
		return [
			'first_name' => [ __( 'First name', 'refraction' ), 'text', 'given-name', 'person', 'first_name' ],
			'last_name' => [ __( 'Last name', 'refraction' ), 'text', 'family-name', 'person', 'last_name' ],
			'email' => [ __( 'Email', 'refraction' ), 'email', 'email', 'mail', '' ],
			'username' => [ __( 'Username', 'refraction' ), 'text', 'username', 'person', '' ],
			'password' => [ __( 'Password', 'refraction' ), 'password', 'new-password', 'lock', '' ],
			'password_again' => [ __( 'Password again', 'refraction' ), 'password', 'new-password', 'lock', '' ],
			'phone' => [ __( 'Phone', 'refraction' ), 'tel', 'tel', 'phone', 'rfb_phone' ],
			'address' => [ __( 'Address', 'refraction' ), 'text', 'street-address', 'pin', 'rfb_address' ],
			'city' => [ __( 'City', 'refraction' ), 'text', 'address-level2', 'pin', 'rfb_city' ],
			'state' => [ __( 'State', 'refraction' ), 'text', 'address-level1', 'pin', 'rfb_state' ],
			'zip_code' => [ __( 'Zip / postal code', 'refraction' ), 'text', 'postal-code', 'pin', 'rfb_zip_code' ],
			'company' => [ __( 'Company', 'refraction' ), 'text', 'organization', 'case', self::META . 'company' ],
			'job_title' => [ __( 'Job title', 'refraction' ), 'text', 'organization-title', 'case', self::META . 'job_title' ],
			'website' => [ __( 'Website', 'refraction' ), 'url', 'url', 'link', 'user_url' ],
			'birthday' => [ __( 'Date of birth', 'refraction' ), 'date', 'bday', 'day', self::META . 'birthday' ],
		];
	}

	/** Boxes a site names itself. */
	public static function own_types(): array {
		return [
			'text' => __( 'Own field: text', 'refraction' ),
			'textarea' => __( 'Own field: long text', 'refraction' ),
			'select' => __( 'Own field: one of a list', 'refraction' ),
			'checkbox' => __( 'Own field: yes or no', 'refraction' ),
			'terms' => __( 'Agreement to tick', 'refraction' ),
		];
	}

	/**
	 * The rows of the widget as fields, each once; the email and the password are added when the list has none.
	 *
	 * @return array<string, array{name:string,type:string,label:string,required:bool,options:string[],meta:string,row:int}>
	 */
	public static function rows( $rows ): array {
		$ready = self::ready();
		$fields = [];

		foreach ( array_values( (array) $rows ) as $i => $row ) {
			$row = is_array( $row ) ? $row : [];
			$type = (string) ( $row['type'] ?? 'text' );
			$is_ready = isset( $ready[ $type ] );

			if ( ! $is_ready && ! isset( self::own_types()[ $type ] ) ) {
				continue;
			}

			$key = sanitize_key( (string) ( $row['key'] ?? '' ) );
			$key = substr( '' !== $key ? $key : 'f_' . sanitize_key( (string) ( $row['_id'] ?? $i ) ), 0, 40 );
			$name = $is_ready || 'terms' === $type ? $type : $key;

			if ( isset( $fields[ $name ] ) ) {
				continue;
			}

			$label = trim( (string) ( $row['label'] ?? '' ) );
			$fields[ $name ] = [
				'name' => $name,
				'type' => $type,
				'label' => '' !== $label || ! $is_ready ? $label : $ready[ $type ][0],
				'required' => 'yes' === ( $row['required'] ?? '' ) || in_array( $type, [ 'email', 'password', 'password_again', 'username' ], true ),
				'options' => array_values( array_filter( array_map( 'trim', preg_split( '/\R/', (string) ( $row['options'] ?? '' ) ) ), 'strlen' ) ),
				'meta' => $is_ready ? $ready[ $type ][4] : ( 'terms' === $type ? '_rf_terms_agreed' : self::META . $key ),
				'row' => $i,
			];
		}

		foreach ( [ 'email', 'password' ] as $needed ) {
			if ( ! isset( $fields[ $needed ] ) ) {
				$fields[ $needed ] = [ 'name' => $needed, 'type' => $needed, 'label' => $ready[ $needed ][0], 'required' => true, 'options' => [], 'meta' => '', 'row' => -1 ];
			}
		}

		return $fields;
	}

	/** @return array{0:string,1:string} The answer cleaned, and what is wrong with it ('' nothing). */
	public static function check( array $field, $raw ): array {
		$raw = is_scalar( $raw ) ? trim( (string) $raw ) : '';

		if ( in_array( $field['type'], [ 'checkbox', 'terms' ], true ) ) {
			$on = '1' === $raw;

			return [ $on ? '1' : '', ! $on && $field['required'] ? __( 'Tick this to go on.', 'refraction' ) : '' ];
		}

		$value = 'textarea' === $field['type'] ? mb_substr( sanitize_textarea_field( $raw ), 0, 2000 ) : mb_substr( sanitize_text_field( $raw ), 0, 300 );

		if ( '' === $value ) {
			/* translators: %s: field label. */
			return [ '', $field['required'] ? sprintf( __( 'Fill in "%s".', 'refraction' ), wp_strip_all_tags( $field['label'] ) ) : '' ];
		}

		switch ( $field['type'] ) {
			case 'email':
				return [ $value, is_email( $value ) ? '' : __( 'Enter an email address, for example name@example.com.', 'refraction' ) ];
			case 'username':
				return [ $value, validate_username( $value ) && mb_strlen( $value ) <= 60 ? '' : __( 'Use letters, numbers, spaces, dots, dashes and @.', 'refraction' ) ];
			case 'phone':
				return [ $value, preg_match( '/^[0-9+()\-.\s\/x#]{5,30}$/i', $value ) ? '' : __( 'Enter a phone number, with numbers only.', 'refraction' ) ];
			case 'website':
				$url = esc_url_raw( preg_match( '#^[a-z][a-z0-9+.\-]*:#i', $value ) ? $value : 'https://' . $value, [ 'http', 'https' ] );

				return [ $url, '' !== $url && wp_parse_url( $url, PHP_URL_HOST ) ? '' : __( 'Enter a web address, for example www.example.com.', 'refraction' ) ];
			case 'birthday':
				$parts = array_map( 'intval', explode( '-', $value ) );

				return [ $value, preg_match( '/^\d{4}-\d{2}-\d{2}$/', $value ) && checkdate( $parts[1], $parts[2], $parts[0] ) ? '' : __( 'Enter a date.', 'refraction' ) ];
			case 'select':
				return [ $value, in_array( $value, $field['options'], true ) ? '' : __( 'Choose one of the list.', 'refraction' ) ];
		}

		return [ $value, '' ];
	}

	/** Keeps the answers of a new account. The name and the web address are part of the account itself. */
	public static function keep( int $user_id, array $fields, array $values ): void {
		foreach ( $fields as $name => $field ) {
			$value = $values[ $name ] ?? '';

			if ( '' === $field['meta'] || '' === $value || in_array( $field['meta'], [ 'first_name', 'last_name', 'user_url' ], true ) ) {
				continue;
			}

			update_user_meta( $user_id, $field['meta'], 'terms' === $field['type'] ? gmdate( 'c' ) : wp_slash( $value ) );
		}
	}
}

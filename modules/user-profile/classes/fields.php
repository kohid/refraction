<?php
namespace Refraction\Modules\UserProfile\Classes;

use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * What a profile holds: the account's own details (name, email, phone, address...) and the fields a business adds in
 * a Profile Details widget. Added fields are user meta under META, so no name a field is given can reach another
 * setting of the account. A "staff" field is shown to the visitor and changed only by the team, on the user's screen
 * in WordPress. See docs/refraction/user-profile.md.
 */
class Fields {

	const META = '_rfp_';

	/** Added fields by the page that has them: post id => key => field. Known to the team's screen, the tags, the card. */
	const OPTION = 'refraction_profile_fields';

	const TYPES = [ 'text', 'textarea', 'email', 'phone', 'url', 'number', 'date', 'select', 'choices', 'toggle' ];

	/** Details kept in more than one place, first the one written: the Form Builder's, then WooCommerce's billing ones. */
	const SHARED = [
		'phone' => [ 'rfb_phone', 'billing_phone' ],
		'address' => [ 'rfb_address', 'billing_address_1' ],
		'city' => [ 'rfb_city', 'billing_city' ],
		'state' => [ 'rfb_state', 'billing_state' ],
		'zip_code' => [ 'rfb_zip_code', 'billing_postcode' ],
	];

	/** The account's own details: key => [ label, type, autocomplete ]. */
	public static function own(): array {
		return [
			'first_name' => [ __( 'First name', 'refraction' ), 'text', 'given-name' ],
			'last_name' => [ __( 'Last name', 'refraction' ), 'text', 'family-name' ],
			'display_name' => [ __( 'Display name', 'refraction' ), 'text', 'nickname' ],
			'email' => [ __( 'Email', 'refraction' ), 'email', 'email' ],
			'phone' => [ __( 'Phone', 'refraction' ), 'phone', 'tel' ],
			'address' => [ __( 'Address', 'refraction' ), 'text', 'street-address' ],
			'city' => [ __( 'City', 'refraction' ), 'text', 'address-level2' ],
			'state' => [ __( 'State', 'refraction' ), 'text', 'address-level1' ],
			'zip_code' => [ __( 'Zip / postal code', 'refraction' ), 'text', 'postal-code' ],
			'website' => [ __( 'Website', 'refraction' ), 'url', 'url' ],
			'bio' => [ __( 'About me', 'refraction' ), 'textarea', 'off' ],
		];
	}

	/** Added fields that have a widget of their own (User Birthday...): key => [ label, type, autocomplete ]. The business lists use the same names. */
	public static function ready(): array {
		return [
			'birthday' => [ __( 'Date of birth', 'refraction' ), 'date', 'bday' ],
			'company' => [ __( 'Company', 'refraction' ), 'text', 'organization' ],
			'job_title' => [ __( 'Job title', 'refraction' ), 'text', 'organization-title' ],
		];
	}

	/** The field a User Details widget adds, from its settings as they are saved: what was left as it started is not in them. */
	public static function of_widget( string $widget, array $settings, string $id ): ?array {
		$key = str_replace( '-', '_', substr( $widget, strlen( 'refraction-user-' ) ) );
		$ready = self::ready()[ $key ] ?? null;

		if ( $ready ) {
			$label = trim( (string) ( $settings['label'] ?? '' ) );

			return self::clean( [ 'key' => $key, 'type' => $ready[1], 'label' => '' !== $label ? $label : $ready[0] ] + $settings );
		}

		if ( 'field' !== $key || '' !== (string) ( $settings['use'] ?? '' ) ) {
			return null;
		}

		return self::clean( [ '_id' => $id ] + $settings + [ 'label' => __( 'New field', 'refraction' ) ] );
	}

	public static function own_labels(): array {
		return array_map( static fn( array $field ): string => $field[0], self::own() );
	}

	public static function type_labels(): array {
		return [
			'text' => __( 'Text', 'refraction' ),
			'textarea' => __( 'Long text', 'refraction' ),
			'email' => __( 'Email', 'refraction' ),
			'phone' => __( 'Phone', 'refraction' ),
			'url' => __( 'Link', 'refraction' ),
			'number' => __( 'Number', 'refraction' ),
			'date' => __( 'Date', 'refraction' ),
			'select' => __( 'One of a list', 'refraction' ),
			'choices' => __( 'Several of a list', 'refraction' ),
			'toggle' => __( 'Yes or no', 'refraction' ),
		];
	}

	/** One row of a widget's Fields list, cleaned; null when it says nothing. */
	public static function clean( $row ): ?array {
		$row = is_array( $row ) ? $row : [];
		$own = self::own();
		$field = (string) ( $row['field'] ?? 'custom' );
		$is_own = isset( $own[ $field ] );
		// A field without a name of its own is saved under its row's id, which stays when the label is changed.
		$key = $is_own ? $field : sanitize_key( (string) ( $row['key'] ?? '' ) );
		$key = '' !== $key ? $key : sanitize_key( 'f_' . ( $row['_id'] ?? '' ) );
		$label = trim( wp_strip_all_tags( (string) ( $row['label'] ?? '' ) ) );
		$type = $is_own ? $own[ $field ][1] : (string) ( $row['type'] ?? 'text' );

		if ( 'f_' === $key || ( ! $is_own && '' === $label ) ) {
			return null;
		}

		$options = [];

		foreach ( preg_split( '/\R/', (string) ( $row['options'] ?? '' ) ) as $option ) {
			$option = trim( wp_strip_all_tags( $option ) );

			if ( '' !== $option && count( $options ) < 100 ) {
				$options[] = mb_substr( $option, 0, 100 );
			}
		}

		return [
			'key' => substr( $key, 0, 40 ),
			'own' => $is_own,
			'label' => '' !== $label ? $label : $own[ $field ][0],
			'type' => in_array( $type, self::TYPES, true ) ? $type : 'text',
			'options' => array_values( array_unique( $options ) ),
			'required' => 'yes' === ( $row['required'] ?? '' ),
			'staff' => 'staff' === ( $row['who'] ?? '' ),
			'help' => trim( wp_strip_all_tags( (string) ( $row['help'] ?? '' ) ) ),
			'wide' => 'yes' === ( $row['wide'] ?? '' ),
		];
	}

	/** A widget's rows, cleaned, each key once. */
	public static function rows( $rows ): array {
		$fields = [];

		foreach ( (array) $rows as $row ) {
			$field = self::clean( $row );

			if ( $field && ! isset( $fields[ $field['key'] ] ) ) {
				$fields[ $field['key'] ] = $field;
			}
		}

		return $fields;
	}

	/* ---------- the fields the site's pages add ---------- */

	/** Added fields of every saved page, key => field. */
	public static function known(): array {
		$known = [];

		foreach ( (array) get_option( self::OPTION, [] ) as $fields ) {
			foreach ( (array) $fields as $key => $field ) {
				// Two pages with the same field: when one keeps it to the team, it is the team's.
				$staff = ! empty( $field['staff'] ) || ! empty( $known[ $key ]['staff'] );
				$known[ $key ] = [ 'staff' => $staff ] + $field;
			}
		}

		return $known;
	}

	/** Any field by its key: the account's own, or one a page added. */
	public static function get( string $key ): ?array {
		return isset( self::own()[ $key ] ) ? self::clean( [ 'field' => $key ] ) : ( self::known()[ $key ] ?? null );
	}

	/** Every field, for a setting that names one: key => label. */
	public static function choices(): array {
		return self::own_labels() + array_map( static fn( array $field ): string => (string) $field['label'], self::known() );
	}

	/** After a page is saved: remembers its added fields. The elements come from the save, see lessons.md. */
	public static function remember( $document, $data = [] ): void {
		if ( ! isset( $data['elements'] ) || ! is_array( $data['elements'] ) ) {
			return;
		}

		$found = [];

		Plugin::$instance->db->iterate_data( $data['elements'], static function ( $element ) use ( &$found ) {
			$widget = (string) ( $element['widgetType'] ?? '' );
			$settings = is_array( $element['settings'] ?? null ) ? $element['settings'] : [];

			if ( 'refraction-profile-details' === $widget ) {
				$found += array_filter( self::rows( $settings['fields'] ?? [] ), static fn( array $field ): bool => ! $field['own'] );
			} elseif ( 0 === strpos( $widget, 'refraction-user-' ) ) {
				$field = self::of_widget( $widget, $settings, (string) ( $element['id'] ?? '' ) );
				$found += $field ? [ $field['key'] => $field ] : [];
			}

			return $element;
		} );

		$all = (array) get_option( self::OPTION, [] );
		$id = (int) $document->get_main_id();

		if ( $found === ( $all[ $id ] ?? [] ) ) {
			return;
		}

		if ( $found ) {
			$all[ $id ] = $found;
		} else {
			unset( $all[ $id ] );
		}

		update_option( self::OPTION, $all, false );
	}

	public static function forget( int $post_id ): void {
		$all = (array) get_option( self::OPTION, [] );

		if ( isset( $all[ $post_id ] ) ) {
			unset( $all[ $post_id ] );
			update_option( self::OPTION, $all, false );
		}
	}

	/* ---------- values ---------- */

	/** @return string|string[] The saved value ('' or [] when none). */
	public static function value( \WP_User $user, array $field ) {
		$key = $field['key'];

		if ( empty( $field['own'] ) ) {
			$value = get_user_meta( $user->ID, self::META . $key, true );

			return 'choices' === $field['type'] ? is_array( $value ) ? array_values( array_filter( $value, 'is_string' ) ) : [] : ( is_scalar( $value ) ? (string) $value : '' );
		}

		foreach ( self::SHARED[ $key ] ?? [] as $meta ) {
			$value = (string) get_user_meta( $user->ID, $meta, true );

			if ( '' !== $value ) {
				return $value;
			}
		}

		$columns = [ 'email' => 'user_email', 'website' => 'user_url', 'bio' => 'description', 'first_name' => 'first_name', 'last_name' => 'last_name', 'display_name' => 'display_name' ];

		return isset( $columns[ $key ] ) ? (string) $user->{$columns[ $key ]} : '';
	}

	public static function is_filled( \WP_User $user, string $key ): bool {
		if ( 'photo' === $key ) {
			return Photo::has( $user->ID );
		}

		$field = self::get( $key );

		return $field && ! in_array( self::value( $user, $field ), [ '', [] ], true );
	}

	/** A value in words. */
	public static function text( array $field, $value ): string {
		if ( 'choices' === $field['type'] ) {
			return implode( ', ', (array) $value );
		}

		$value = (string) $value;

		if ( 'toggle' === $field['type'] ) {
			return '1' === $value ? __( 'Yes', 'refraction' ) : __( 'No', 'refraction' );
		}

		if ( 'date' === $field['type'] && '' !== $value ) {
			$time = strtotime( $value . ' 12:00:00 UTC' );

			return $time ? date_i18n( get_option( 'date_format' ), $time, true ) : $value;
		}

		return $value;
	}

	/**
	 * A posted value, cleaned and checked.
	 *
	 * @return array{0:string|string[],1:string} The value and what is wrong with it ('' nothing).
	 */
	public static function check( array $field, $raw ): array {
		if ( 'choices' === $field['type'] ) {
			$value = array_values( array_intersect( $field['options'], array_map( 'strval', array_filter( (array) $raw, 'is_scalar' ) ) ) );

			return [ $value, $field['required'] && ! $value ? __( 'Choose at least one.', 'refraction' ) : '' ];
		}

		$raw = is_scalar( $raw ) ? trim( (string) $raw ) : '';

		if ( 'toggle' === $field['type'] ) {
			return [ '1' === $raw ? '1' : '', $field['required'] && '1' !== $raw ? __( 'This needs to be on.', 'refraction' ) : '' ];
		}

		$value = 'textarea' === $field['type'] ? mb_substr( sanitize_textarea_field( $raw ), 0, 2000 ) : mb_substr( sanitize_text_field( $raw ), 0, 300 );

		if ( '' === $value ) {
			/* translators: %s: field label. */
			return [ '', $field['required'] ? sprintf( __( 'Fill in "%s".', 'refraction' ), $field['label'] ) : '' ];
		}

		switch ( $field['type'] ) {
			case 'email':
				return [ sanitize_email( $value ), is_email( $value ) ? '' : __( 'Enter an email address, for example name@example.com.', 'refraction' ) ];
			case 'phone':
				return [ $value, preg_match( '/^[0-9+()\-.\s\/x#]{5,30}$/i', $value ) ? '' : __( 'Enter a phone number, with numbers only.', 'refraction' ) ];
			case 'url':
				$value = preg_match( '#^[a-z][a-z0-9+.\-]*:#i', $value ) ? $value : 'https://' . $value;
				$url = esc_url_raw( $value, [ 'http', 'https' ] );

				return [ $url, '' !== $url && wp_parse_url( $url, PHP_URL_HOST ) ? '' : __( 'Enter a web address, for example www.example.com.', 'refraction' ) ];
			case 'number':
				return [ $value, is_numeric( $value ) ? '' : __( 'Enter a number.', 'refraction' ) ];
			case 'date':
				$parts = array_map( 'intval', explode( '-', $value ) );

				return [ $value, preg_match( '/^\d{4}-\d{2}-\d{2}$/', $value ) && checkdate( $parts[1], $parts[2], $parts[0] ) ? '' : __( 'Enter a date.', 'refraction' ) ];
			case 'select':
				return [ $value, in_array( $value, $field['options'], true ) ? '' : __( 'Choose one of the list.', 'refraction' ) ];
		}

		return [ $value, '' ];
	}

	/**
	 * Saves a visitor's own changes; nothing is saved when one of them is wrong.
	 *
	 * @param array $fields The fields of the widget (rows()), as the site signed them.
	 * @return array{errors:array<string,string>,note:string}
	 */
	public static function save( \WP_User $user, array $fields, array $posted ): array {
		$errors = [];
		$values = [];
		$known = self::known();
		$note = '';

		foreach ( $fields as $key => $field ) {
			if ( $field['staff'] || ! empty( $known[ $key ]['staff'] ) ) {
				continue;
			}

			list( $values[ $key ], $error ) = self::check( $field, $posted[ $key ] ?? '' );

			if ( '' !== $error ) {
				$errors[ $key ] = $error;
			}
		}

		$email = $values['email'] ?? '';
		$new_email = '' !== $email && strtolower( $email ) !== strtolower( $user->user_email );

		if ( array_key_exists( 'email', $values ) && '' === $email ) {
			$errors['email'] = $errors['email'] ?? __( 'Your account needs an email address.', 'refraction' );
		} elseif ( $new_email && empty( $errors['email'] ) && email_exists( $email ) ) {
			$errors['email'] = __( 'Another account uses this email address.', 'refraction' );
		}

		if ( $errors ) {
			return [ 'errors' => $errors, 'note' => '' ];
		}

		if ( $new_email ) {
			$note = Email_Change::start( $user, $email );
		}

		unset( $values['email'] );
		self::write( $user, $fields, $values );

		return [ 'errors' => [], 'note' => $note ];
	}

	/** Writes checked values. */
	public static function write( \WP_User $user, array $fields, array $values ): void {
		$account = [];

		foreach ( $values as $key => $value ) {
			if ( empty( $fields[ $key ]['own'] ) ) {
				if ( in_array( $value, [ '', [] ], true ) ) {
					delete_user_meta( $user->ID, self::META . $key );
				} else {
					update_user_meta( $user->ID, self::META . $key, wp_slash( $value ) );
				}
			} elseif ( isset( self::SHARED[ $key ] ) ) {
				// Unchanged: a billing detail stays WooCommerce's own.
				if ( self::value( $user, $fields[ $key ] ) !== $value ) {
					update_user_meta( $user->ID, self::SHARED[ $key ][0], wp_slash( $value ) );

					// Emptied: the billing one would show again.
					if ( '' === $value ) {
						update_user_meta( $user->ID, self::SHARED[ $key ][1], '' );
					}
				}
			} else {
				$account[ 'website' === $key ? 'user_url' : ( 'bio' === $key ? 'description' : $key ) ] = $value;
			}
		}

		if ( ! $account ) {
			return;
		}

		// A display name that was the first and last name stays so, unless it was changed itself.
		$was = trim( $user->first_name . ' ' . $user->last_name );
		$is = trim( ( $account['first_name'] ?? $user->first_name ) . ' ' . ( $account['last_name'] ?? $user->last_name ) );

		if ( '' === ( $account['display_name'] ?? '' ) ) {
			unset( $account['display_name'] );

			if ( '' !== $is && in_array( $user->display_name, [ $was, $user->user_login, '' ], true ) ) {
				$account['display_name'] = $is;
			}
		}

		wp_update_user( wp_slash( $account ) + [ 'ID' => $user->ID ] );
	}

	/* ---------- a widget's fields, sent back by its script ---------- */

	/** The fields as the page carries them, signed: the script can not add a field or open a staff one. */
	public static function sign( array $fields ): array {
		$json = (string) wp_json_encode( $fields );

		return [ $json, self::signature( $json ) ];
	}

	public static function verify( string $json, string $signature ): ?array {
		$fields = '' !== $json && hash_equals( self::signature( $json ), $signature ) ? json_decode( $json, true ) : null;

		return is_array( $fields ) ? $fields : null;
	}

	/** The fields of every form that was sent, together; null when one of them was changed. */
	public static function verify_all( array $forms ): ?array {
		$all = [];

		foreach ( array_slice( $forms, 0, 100 ) as $form ) {
			$form = is_array( $form ) ? $form : [];
			$fields = self::verify( is_string( $form['config'] ?? null ) ? $form['config'] : '', is_string( $form['sig'] ?? null ) ? $form['sig'] : '' );

			if ( null === $fields ) {
				return null;
			}

			foreach ( $fields as $key => $field ) {
				// What a widget shows is signed too, and is no list of fields.
				if ( ! is_array( $field ) || ! isset( $field['key'], $field['type'] ) || $key !== $field['key'] ) {
					return null;
				}

				// Two widgets with the same field: the stricter one counts.
				$field['staff'] = $field['staff'] || ! empty( $all[ $key ]['staff'] );
				$field['required'] = $field['required'] || ! empty( $all[ $key ]['required'] );
				$all[ $key ] = $field;
			}
		}

		return $all ? $all : null;
	}

	private static function signature( string $json ): string {
		return hash_hmac( 'sha256', $json, wp_salt( 'nonce' ) . '|refraction-profile' );
	}

	/* ---------- a person in words ---------- */

	/** What {first_name} and the rest stand for in the widgets' texts. */
	public static function tokens( \WP_User $user ): array {
		$hour = (int) current_time( 'G' );

		return [
			'name' => $user->display_name,
			'first_name' => '' !== $user->first_name ? $user->first_name : $user->display_name,
			'greeting' => $hour < 12 ? __( 'Good morning', 'refraction' ) : ( $hour < 18 ? __( 'Good afternoon', 'refraction' ) : __( 'Good evening', 'refraction' ) ),
			'email' => $user->user_email,
		];
	}

	/** Two letters for a person without a photo. */
	public static function initials( \WP_User $user ): string {
		$name = trim( $user->first_name . ' ' . $user->last_name );
		$words = preg_split( '/[\s._\-]+/u', '' !== $name ? $name : $user->display_name, -1, PREG_SPLIT_NO_EMPTY );
		$words = $words ? $words : [ '?' ];
		$letters = mb_substr( $words[0], 0, 1 ) . ( count( $words ) > 1 ? mb_substr( (string) end( $words ), 0, 1 ) : '' );

		return mb_strtoupper( $letters );
	}
}

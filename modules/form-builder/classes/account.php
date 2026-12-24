<?php
namespace Refraction\Modules\FormBuilder\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The Account field (0.165.0): with a booking, the visitor books as a guest, creates an account (a password and its
 * confirmation; the email and name come from the form's own Email and Name fields) or signs in to the account they
 * have. The record keeps only which one was chosen: passwords travel outside the form's values (rfb_account[key]) and
 * are never saved with the answers.
 *
 * Shortcodes::submit asks check() before the record is saved (a taken email, short or different passwords, a wrong
 * password are told on the field), then apply() creates the WordPress user or signs the visitor in.
 */
class Account {

	/** The ways to book, in the order the tabs show. */
	const TABS = [ 'guest', 'register', 'signin' ];

	/** Sign-in tries a connection may make in ten minutes, so passwords can not be guessed one by one. */
	const TRIES = 10;

	/**
	 * The visitor's details a form can be filled with (0.166.0), each with the field keys (or labels, as keys) that
	 * name it; the first is the key a new field gets (Editor_Forms: "First Name" becomes firstname).
	 */
	const ROLES = [
		'firstname' => [ 'firstname', 'first_name', 'fname', 'given_name', 'forename' ],
		'lastname' => [ 'lastname', 'last_name', 'lname', 'surname', 'family_name' ],
		'email' => [ 'email', 'email_address', 'e_mail', 'your_email' ],
		'phone' => [ 'phone', 'phone_number', 'telephone', 'tel', 'mobile', 'mobile_number', 'cell', 'your_phone' ],
		'address' => [ 'address', 'street_address', 'street', 'address_line_1', 'address1', 'home_address' ],
		'city' => [ 'city', 'town', 'town_city' ],
		'state' => [ 'state', 'province', 'state_province', 'county', 'region' ],
		'zip_code' => [ 'zip_code', 'zip', 'zipcode', 'postal_code', 'postcode', 'post_code', 'postal_zip_code', 'zip_postal_code', 'zip_code_postal_code', 'postal_code_zip_code' ],
	];

	/** An Address box's part as a detail. */
	const PART_ROLES = [ 'city' => 'city', 'state' => 'state', 'postcode' => 'zip_code' ];

	/** Where a detail is kept on the user (WordPress's own for names and email; ours, then WooCommerce's billing). */
	const META = [
		'phone' => [ 'rfb_phone', 'billing_phone' ],
		'address' => [ 'rfb_address', 'billing_address_1' ],
		'city' => [ 'rfb_city', 'billing_city' ],
		'state' => [ 'rfb_state', 'billing_state' ],
		'zip_code' => [ 'rfb_zip_code', 'billing_postcode' ],
	];

	/** The detail a key or label names ('' none). */
	public static function role_of_name( string $name ): string {
		$name = Schema::key( $name );

		foreach ( self::ROLES as $role => $names ) {
			if ( in_array( $name, $names, true ) ) {
				return $role;
			}
		}

		return '';
	}

	/**
	 * Which of the visitor's details a field holds ('' none; "name" for a Name field, which holds first and last): by
	 * its type (Email, Phone, Address and its City, State and Zip boxes), else by its key or label (a Text field
	 * "First Name").
	 */
	public static function role_of( array $field ): string {
		$type = (string) ( $field['type'] ?? '' );
		$part = (string) ( $field['address_part'] ?? '' );

		if ( '' !== $part ) {
			return self::PART_ROLES[ $part ] ?? '';
		}

		$by_type = [ 'email' => 'email', 'phone' => 'phone', 'address' => 'address', 'name' => 'name' ];

		if ( isset( $by_type[ $type ] ) ) {
			return $by_type[ $type ];
		}

		if ( 'text' !== $type ) {
			return '';
		}

		$role = self::role_of_name( (string) ( $field['key'] ?? '' ) );

		return '' !== $role ? $role : self::role_of_name( (string) ( $field['label'] ?? '' ) );
	}

	/** The key a new field gets from what it is (Email: email, a Text field "Last Name": lastname); '' none. */
	public static function key_hint( array $raw ): string {
		$role = self::role_of( $raw );

		return isset( self::ROLES[ $role ] ) ? $role : '';
	}

	/** The fields of a form that hold details, role => field (the first of each, outside Groups and Repeaters). */
	public static function detail_fields( array $fields ): array {
		$found = [];

		foreach ( Schema::flat( $fields ) as $field ) {
			$role = self::role_of( $field );

			if ( '' !== $role && ! isset( $found[ $role ] ) ) {
				$found[ $role ] = $field;
			}
		}

		return $found;
	}

	/** A user's details: role => value. */
	public static function details( $user ): array {
		if ( ! $user || empty( $user->ID ) ) {
			return [];
		}

		$out = [
			'firstname' => (string) $user->first_name,
			'lastname' => (string) $user->last_name,
			'email' => (string) $user->user_email,
		];

		foreach ( self::META as $role => $keys ) {
			$out[ $role ] = '';

			foreach ( $keys as $key ) {
				$value = (string) get_user_meta( $user->ID, $key, true );

				if ( '' !== $value ) {
					$out[ $role ] = $value;
					break;
				}
			}
		}

		return $out;
	}

	/**
	 * A signed-in visitor's answers with their details in place (Fill in and Lock on): what is on their account wins
	 * over what was sent for those fields, so a locked box can not be changed by editing the page.
	 */
	public static function locked_values( array $fields, array $values, array $details ): array {
		foreach ( self::detail_fields( $fields ) as $role => $field ) {
			$key = $field['key'];

			if ( 'name' === $role ) {
				$name = is_array( $values[ $key ] ?? null ) ? $values[ $key ] : [];

				foreach ( [ 'first' => 'firstname', 'last' => 'lastname' ] as $part => $detail ) {
					if ( '' !== ( $details[ $detail ] ?? '' ) && in_array( $part, (array) $field['parts'], true ) ) {
						$name[ $part ] = $details[ $detail ];
					}
				}

				$values[ $key ] = $name;
			} elseif ( '' !== ( $details[ $role ] ?? '' ) && array_key_exists( $key, $values ) ) {
				$values[ $key ] = $details[ $role ];
			}
		}

		return $values;
	}

	/** Keeps what a booking says about the visitor on their account, for the next form (names only when empty). */
	public static function remember( int $user_id, array $fields, array $values ): void {
		$user = get_userdata( $user_id );

		if ( ! $user ) {
			return;
		}

		foreach ( self::detail_fields( $fields ) as $role => $field ) {
			$value = $values[ $field['key'] ] ?? '';

			if ( 'name' === $role && is_array( $value ) ) {
				foreach ( [ 'first' => 'first_name', 'last' => 'last_name' ] as $part => $meta ) {
					if ( '' !== (string) ( $value[ $part ] ?? '' ) && '' === (string) $user->{$meta} ) {
						update_user_meta( $user_id, $meta, (string) $value[ $part ] );
					}
				}
			} elseif ( in_array( $role, [ 'firstname', 'lastname' ], true ) && is_scalar( $value ) && '' !== (string) $value ) {
				$meta = 'firstname' === $role ? 'first_name' : 'last_name';

				if ( '' === (string) $user->{$meta} ) {
					update_user_meta( $user_id, $meta, (string) $value );
				}
			} elseif ( isset( self::META[ $role ] ) && is_scalar( $value ) && '' !== (string) $value ) {
				update_user_meta( $user_id, self::META[ $role ][0], (string) $value );
			}
		}
	}

	/** The words of the field, with their defaults. */
	public static function words(): array {
		return [
			'guest' => Schema::t( 'Guest Booking' ),
			'register' => Schema::t( 'Create an account' ),
			'signin' => Schema::t( 'Sign in' ),
			'pass' => Schema::t( 'Password' ),
			'pass2' => Schema::t( 'Confirm Password' ),
			'signin_pass' => Schema::t( 'Password' ),
			'login' => Schema::t( 'Username / Email Address' ),
			'signing' => Schema::t( 'Signing in…' ),
			'forgot' => Schema::t( 'Forgot your password?' ),
			/* translators: {name}: the signed-in visitor's name. */
			'member' => Schema::t( 'You are signed in as {name}. This booking is saved to your account.' ),
		];
	}

	/** Cleans the field's settings (raw from the panel or cleaned before). */
	public static function clean( $raw ): array {
		$raw = is_array( $raw ) ? $raw : [];
		$tabs = array_values( array_intersect( self::TABS, array_map( 'strval', array_filter( (array) ( $raw['tabs'] ?? self::TABS ), 'is_scalar' ) ) ) );
		$tabs = $tabs ? $tabs : self::TABS;
		$words = [];
		$texts = [];

		foreach ( self::words() as $key => $default ) {
			$word = Schema::text( $raw['words'][ $key ] ?? '', 200 );
			$words[ $key ] = '' !== $word ? $word : $default;
		}

		foreach ( self::TABS as $tab ) {
			$texts[ $tab ] = Schema::text( $raw['texts'][ $tab ] ?? '', 300 );
		}

		return [
			'tabs' => $tabs,
			'first' => in_array( $raw['first'] ?? '', $tabs, true ) ? (string) $raw['first'] : $tabs[0],
			'email' => Schema::key( (string) ( $raw['email'] ?? '' ) ),
			'min' => max( 6, min( 64, (int) ( $raw['min'] ?? 8 ) ?: 8 ) ),
			'words' => $words,
			'texts' => $texts,
			// Fill in a signed-in visitor's details and lock those boxes (0.166.0); both on unless switched off.
			'fill' => ! array_key_exists( 'fill', $raw ) || ! empty( $raw['fill'] ),
			'lock' => ! array_key_exists( 'lock', $raw ) || ! empty( $raw['lock'] ),
			// The Sign in button (0.166.0): its text, icon and the Button settings' classes.
			'button' => Schema::text( $raw['button'] ?? '', 40 ) ?: Schema::t( 'Sign in' ),
			'button_icon' => Schema::clean_icon( $raw['button_icon'] ?? null ),
			'button_after' => 'left' !== ( $raw['button_after'] ?? 'right' ),
			'button_class' => trim( (string) preg_replace( '/[^A-Za-z0-9_\- ]/', '', (string) ( $raw['button_class'] ?? '' ) ) ),
			// Editor only: the tab shown while the field is styled ('' the first, or "member": signed in already).
			'preview' => in_array( $raw['preview'] ?? '', array_merge( self::TABS, [ 'member' ] ), true ) ? (string) $raw['preview'] : '',
		];
	}

	/** The answer as the records table and the emails show it. */
	public static function label( string $value ): string {
		$labels = [
			'guest' => Schema::t( 'Guest' ),
			'register' => Schema::t( 'New account' ),
			'signin' => Schema::t( 'Signed in' ),
			'member' => Schema::t( 'Signed in' ),
		];

		return $labels[ $value ] ?? $value;
	}

	/** The answers an Account field may have: its tabs, or "member" (signed in before the form was shown). */
	public static function allowed( array $field ): array {
		return array_merge( (array) ( $field['account']['tabs'] ?? self::TABS ), [ 'member' ] );
	}

	/**
	 * Checks the Account fields of a valid submission before it is saved.
	 *
	 * @param array $definition The form.
	 * @param array $values     Its cleaned answers (a signed-in visitor's answer becomes "member").
	 * @param array $posted     $_POST['rfb_account'] unslashed: field key => [ pass, pass2, signin ].
	 * @return array{errors:array<string,string>,values:array,todo:array[]}
	 */
	public static function check( array $definition, array $values, array $posted ): array {
		$errors = [];
		$todo = [];

		foreach ( Schema::flat( $definition['fields'] ) as $field ) {
			if ( 'account' !== $field['type'] || '' === (string) ( $values[ $field['key'] ] ?? '' ) ) {
				continue;
			}

			$key = $field['key'];
			$set = $field['account'];

			if ( function_exists( 'is_user_logged_in' ) && is_user_logged_in() ) {
				$values[ $key ] = 'member';

				if ( $set['fill'] && $set['lock'] ) {
					$values = self::locked_values( $definition['fields'], $values, self::details( wp_get_current_user() ) );
				}

				$todo[] = [ 'do' => 'remember', 'user' => get_current_user_id() ];
				continue;
			}

			$choice = (string) $values[ $key ];
			$mine = is_array( $posted[ $key ] ?? null ) ? $posted[ $key ] : [];
			$secret = static function ( string $name ) use ( $mine ): string {
				return is_scalar( $mine[ $name ] ?? null ) ? substr( (string) $mine[ $name ], 0, 200 ) : '';
			};

			if ( 'member' === $choice || ! in_array( $choice, $set['tabs'], true ) ) {
				$errors[ $key ] = Schema::t( 'Please choose how to book.' );
				continue;
			}

			if ( 'guest' === $choice ) {
				continue;
			}

			$email = self::email( $definition, $values, $set['email'] );
			// Sign in takes the Username / Email Address box (0.166.0), else the form's email.
			$login = 'signin' === $choice ? trim( $secret( 'login' ) ) : '';
			$email = '' !== $login ? $login : $email;

			if ( '' === $email ) {
				$errors[ $key ] = Schema::t( 'Enter your email address in the form first.' );
				continue;
			}

			if ( 'register' === $choice ) {
				$pass = $secret( 'pass' );

				if ( email_exists( $email ) ) {
					$errors[ $key ] = Schema::t( 'There is already an account with this email. Sign in instead.' );
				} elseif ( strlen( $pass ) < $set['min'] ) {
					/* translators: %d: the fewest characters. */
					$errors[ $key ] = sprintf( Schema::t( 'Choose a password of at least %d characters.' ), $set['min'] );
				} elseif ( $pass !== $secret( 'pass2' ) ) {
					$errors[ $key ] = Schema::t( 'The passwords do not match.' );
				} else {
					$todo[] = [ 'do' => 'register', 'email' => $email, 'pass' => $pass, 'name' => self::name( $definition, $values ) ];
				}

				continue;
			}

			// Sign in: the email of the form and its password.
			if ( self::too_many() ) {
				$errors[ $key ] = Schema::t( 'Too many tries. Please wait a few minutes.' );
				continue;
			}

			$user = self::authenticate( $email, $secret( 'signin' ) );

			if ( ! $user ) {
				$errors[ $key ] = Schema::t( 'The email or password is not right.' );
				continue;
			}

			$todo[] = [ 'do' => 'signin', 'user' => (int) $user->ID ];
		}

		return [ 'errors' => $errors, 'values' => $values, 'todo' => $todo ];
	}

	/** The sign-in tries of this connection in the last ten minutes are used up. */
	public static function too_many(): bool {
		return (int) get_transient( self::limit_key() ) >= self::TRIES;
	}

	private static function limit_key(): string {
		$ip = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';

		return 'rfb_signin_' . md5( $ip );
	}

	/** The user with this username or email and password, or null (a wrong try is counted). */
	public static function authenticate( string $login, string $password ) {
		$user = '' !== $login && '' !== $password ? wp_authenticate( $login, $password ) : null;

		// A password set on WordPress's own screens is kept with its quotes escaped.
		if ( is_wp_error( $user ) && 'incorrect_password' === $user->get_error_code() && wp_slash( $password ) !== $password ) {
			$user = wp_authenticate( $login, wp_slash( $password ) );
		}

		if ( ! $user || is_wp_error( $user ) ) {
			set_transient( self::limit_key(), (int) get_transient( self::limit_key() ) + 1, 10 * MINUTE_IN_SECONDS );

			return null;
		}

		return $user;
	}

	/** Signs a user in on this connection (the cookie comes with the answer). */
	public static function sign_in( int $id ): void {
		wp_set_current_user( $id );
		wp_set_auth_cookie( $id, true, is_ssl() );
	}

	/**
	 * Creates the accounts and signs the visitor in (after check() found nothing wrong).
	 *
	 * @return string An error for the form ('' when it worked).
	 */
	public static function apply( array $todo ): string {
		foreach ( $todo as $job ) {
			$id = (int) ( $job['user'] ?? 0 );

			if ( 'register' === $job['do'] ) {
				$id = self::create_user( $job['email'], $job['pass'], (array) $job['name'] );

				if ( ! $id ) {
					return Schema::t( 'Your account could not be created. Please try again.' );
				}
			}

			if ( $id && 'remember' !== $job['do'] ) {
				self::sign_in( $id );
			}
		}

		return '';
	}

	/** After the booking is saved: what it says about the visitor goes on their account (0.166.0). */
	public static function after_save( array $todo, array $definition, array $values ): void {
		$id = get_current_user_id();

		if ( $id && $todo ) {
			self::remember( $id, $definition['fields'], $values );
		}
	}

	/** A new user with the site's role for new users (never one that can edit content), named from the form. */
	private static function create_user( string $email, string $pass, array $name ): int {
		$login = sanitize_user( (string) strtok( $email, '@' ), true );
		$login = '' !== $login ? substr( $login, 0, 50 ) : 'guest';
		$base = $login;

		for ( $i = 2; username_exists( $login ); $i++ ) {
			$login = $base . $i;
		}

		$role = (string) get_option( 'default_role', 'subscriber' );
		$found = get_role( $role );

		if ( ! $found || $found->has_cap( 'edit_posts' ) || $found->has_cap( 'manage_options' ) ) {
			$role = 'subscriber';
		}

		$first = (string) ( $name['first'] ?? '' );
		$last = (string) ( $name['last'] ?? '' );
		$id = wp_insert_user( [
			'user_login' => $login,
			'user_email' => $email,
			'user_pass' => $pass,
			'first_name' => $first,
			'last_name' => $last,
			'display_name' => trim( $first . ' ' . $last ) ?: $login,
			'role' => $role,
		] );

		if ( is_wp_error( $id ) ) {
			return 0;
		}

		// The site's own "new user" note to the office (the visitor chose their password, so no link is sent to them).
		if ( function_exists( 'wp_new_user_notification' ) ) {
			wp_new_user_notification( $id, null, 'admin' );
		}

		return (int) $id;
	}

	/** The email the account is for: the named Email field's answer, else the form's first Email field's. */
	private static function email( array $definition, array $values, string $key ): string {
		foreach ( Schema::flat( $definition['fields'] ) as $field ) {
			if ( 'email' === $field['type'] && ( '' === $key || $key === $field['key'] ) ) {
				$email = (string) ( $values[ $field['key'] ] ?? '' );

				if ( '' !== $email || '' !== $key ) {
					return is_email( $email ) ? $email : '';
				}
			}
		}

		return '';
	}

	/** The first and last name: the form's Name field, else its First Name and Last Name boxes (0.166.0). */
	private static function name( array $definition, array $values ): array {
		$found = self::detail_fields( $definition['fields'] );

		if ( isset( $found['name'] ) && is_array( $values[ $found['name']['key'] ] ?? null ) ) {
			return $values[ $found['name']['key'] ];
		}

		$name = [];

		foreach ( [ 'first' => 'firstname', 'last' => 'lastname' ] as $part => $role ) {
			$value = isset( $found[ $role ] ) ? ( $values[ $found[ $role ]['key'] ] ?? '' ) : '';
			$name[ $part ] = is_scalar( $value ) ? (string) $value : '';
		}

		return array_filter( $name, 'strlen' );
	}
}

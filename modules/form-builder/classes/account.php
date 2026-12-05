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

	/** The words of the field, with their defaults. */
	public static function words(): array {
		return [
			'guest' => Schema::t( 'Guest Booking' ),
			'register' => Schema::t( 'Create an account' ),
			'signin' => Schema::t( 'Sign in' ),
			'pass' => Schema::t( 'Password' ),
			'pass2' => Schema::t( 'Confirm Password' ),
			'signin_pass' => Schema::t( 'Password' ),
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

		foreach ( $definition['fields'] as $field ) {
			if ( 'account' !== $field['type'] || '' === (string) ( $values[ $field['key'] ] ?? '' ) ) {
				continue;
			}

			$key = $field['key'];
			$set = $field['account'];

			if ( function_exists( 'is_user_logged_in' ) && is_user_logged_in() ) {
				$values[ $key ] = 'member';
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
			$ip = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
			$limit = 'rfb_signin_' . md5( $ip );
			$tries = (int) get_transient( $limit );

			if ( $tries >= self::TRIES ) {
				$errors[ $key ] = Schema::t( 'Too many tries. Please wait a few minutes.' );
				continue;
			}

			$user = wp_authenticate( $email, $secret( 'signin' ) );

			if ( is_wp_error( $user ) || ! $user ) {
				set_transient( $limit, $tries + 1, 10 * MINUTE_IN_SECONDS );
				$errors[ $key ] = Schema::t( 'The email or password is not right.' );
				continue;
			}

			$todo[] = [ 'do' => 'signin', 'user' => (int) $user->ID ];
		}

		return [ 'errors' => $errors, 'values' => $values, 'todo' => $todo ];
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

			if ( $id ) {
				wp_set_current_user( $id );
				wp_set_auth_cookie( $id, true, is_ssl() );
			}
		}

		return '';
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

	/** The first and last name of the form's first Name field. */
	private static function name( array $definition, array $values ): array {
		foreach ( Schema::flat( $definition['fields'] ) as $field ) {
			if ( 'name' === $field['type'] && is_array( $values[ $field['key'] ] ?? null ) ) {
				return $values[ $field['key'] ];
			}
		}

		return [];
	}
}

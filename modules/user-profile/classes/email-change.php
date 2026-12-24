<?php
namespace Refraction\Modules\UserProfile\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A new email address counts only once its owner has opened the link sent to it, as on WordPress's own profile screen
 * (whose link leads into the dashboard, where many sites' customers do not go).
 */
class Email_Change {

	/** Not under Fields::META: a field may be named "new_email". */
	const META = '_rfpx_new_email';
	const ARG = 'rf_profile_email';
	const TRIES = 5;

	public static function register(): void {
		add_action( 'template_redirect', [ __CLASS__, 'confirm' ], 4 );
	}

	/** Sends the link. Returns what to tell the visitor. */
	public static function start( \WP_User $user, string $email ): string {
		$rate = 'rfp_mail_' . $user->ID;

		if ( (int) get_transient( $rate ) >= self::TRIES ) {
			return __( 'Your email address was not changed: too many tries. Wait an hour and try again.', 'refraction' );
		}

		set_transient( $rate, (int) get_transient( $rate ) + 1, HOUR_IN_SECONDS );
		$token = wp_generate_password( 32, false );
		$back = wp_validate_redirect( (string) wp_get_referer(), home_url( '/' ) );
		update_user_meta( $user->ID, self::META, [ 'email' => $email, 'hash' => wp_hash( $token ), 'until' => time() + DAY_IN_SECONDS ] );
		$site = wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES );
		$link = add_query_arg( self::ARG, $token, remove_query_arg( self::ARG, $back ) );

		$sent = wp_mail(
			$email,
			/* translators: %s: site name. */
			sprintf( __( '[%s] Confirm your new email address', 'refraction' ), $site ),
			/* translators: 1: person's name, 2: site name, 3: link. */
			sprintf( __( "Hello %1\$s,\n\nOpen this link to use this email address for your account at %2\$s:\n\n%3\$s\n\nThe link works for one day, while you are signed in. If you did not ask for this, you can ignore this email.", 'refraction' ), $user->display_name, $site, $link )
		);

		if ( ! $sent ) {
			delete_user_meta( $user->ID, self::META );

			return __( 'Your email address was not changed: this site could not send the email that confirms it.', 'refraction' );
		}

		/* translators: %s: email address. */
		return sprintf( __( 'Open the link we sent to %s to start using that address.', 'refraction' ), $email );
	}

	/** The address waiting for its link to be opened ('' none). */
	public static function pending( int $user_id ): string {
		$pending = get_user_meta( $user_id, self::META, true );

		return is_array( $pending ) && ( $pending['until'] ?? 0 ) > time() ? (string) $pending['email'] : '';
	}

	public static function confirm(): void {
		if ( empty( $_GET[ self::ARG ] ) || ! is_string( $_GET[ self::ARG ] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- the token is the proof.
			return;
		}

		if ( ! is_user_logged_in() ) {
			auth_redirect();
		}

		$token = sanitize_text_field( wp_unslash( $_GET[ self::ARG ] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$user = wp_get_current_user();
		$pending = get_user_meta( $user->ID, self::META, true );

		if ( '' !== self::pending( $user->ID ) && hash_equals( (string) $pending['hash'], wp_hash( $token ) ) && ! email_exists( $pending['email'] ) ) {
			delete_user_meta( $user->ID, self::META );
			wp_update_user( [ 'ID' => $user->ID, 'user_email' => $pending['email'] ] );
		}

		wp_safe_redirect( remove_query_arg( self::ARG ) );
		exit;
	}
}

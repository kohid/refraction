<?php
namespace Refraction\Modules\LoginRegister\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * "Confirm by email first": a new account can sign in once its owner opened the link sent to them. Opening it signs
 * nobody in, so a mail program that looks at links does no harm. A new password chosen from an email confirms it too.
 */
class Confirm {

	const META = '_rf_account_confirm';
	const ARG = 'rfla_confirm';

	/** User meta of an account made here whose address nobody showed to be theirs yet. It may be a stranger's. */
	const UNPROVEN = '_rf_account_unproven';

	/** The page opened after the link says so. */
	const DONE = 'rfla_confirmed';

	public static function register(): void {
		// After every check of the password: only who knows it hears why the account waits.
		add_filter( 'authenticate', [ __CLASS__, 'hold' ], 200 );
		add_action( 'template_redirect', [ __CLASS__, 'open' ], 4 );
		add_action( 'after_password_reset', static function ( $user ) {
			delete_user_meta( $user->ID, self::META );

			// The link in the email shows whose address it is. What was connected before that may be a stranger's.
			if ( get_user_meta( $user->ID, self::UNPROVEN, true ) ) {
				delete_user_meta( $user->ID, self::UNPROVEN );
				Social::disconnect( $user->ID );
			}
		} );
	}

	public static function waits( int $user_id ): bool {
		return (bool) get_user_meta( $user_id, self::META, true );
	}

	/** Sends the link, at most once in five minutes. `$page`: where it leads. */
	public static function send( \WP_User $user, string $page ): bool {
		$was = get_user_meta( $user->ID, self::META, true );

		if ( is_array( $was ) && ( $was['sent'] ?? 0 ) > time() - 5 * MINUTE_IN_SECONDS ) {
			return true;
		}

		$token = wp_generate_password( 32, false );
		update_user_meta( $user->ID, self::META, [ 'hash' => wp_hash( $token ), 'sent' => time(), 'until' => time() + 3 * DAY_IN_SECONDS, 'page' => $page ] );
		$site = wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES );

		return (bool) wp_mail(
			$user->user_email,
			/* translators: %s: site name. */
			sprintf( __( '[%s] Confirm your email address', 'refraction' ), $site ),
			/* translators: 1: person's name, 2: site name, 3: link. */
			sprintf( __( "Hello %1\$s,\n\nOpen this link to finish your account at %2\$s:\n\n%3\$s\n\nThe link works for three days. If you did not make this account, you can ignore this email.", 'refraction' ), $user->display_name, $site, add_query_arg( [ self::ARG => $token, 'rfla_id' => $user->ID ], $page ) )
		);
	}

	/** @param \WP_User|\WP_Error|null $user */
	public static function hold( $user ) {
		if ( ! $user instanceof \WP_User || ! self::waits( $user->ID ) ) {
			return $user;
		}

		$was = get_user_meta( $user->ID, self::META, true );
		self::send( $user, (string) ( $was['page'] ?? home_url( '/' ) ) );

		/* translators: %s: email address. */
		return new \WP_Error( 'rf_unconfirmed', sprintf( __( 'Confirm your email address first: open the link we sent to %s.', 'refraction' ), $user->user_email ) );
	}

	public static function open(): void {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- the token is the proof.
		if ( empty( $_GET[ self::ARG ] ) || ! is_string( $_GET[ self::ARG ] ) ) {
			return;
		}

		$user_id = absint( $_GET['rfla_id'] ?? 0 );
		$token = sanitize_text_field( wp_unslash( $_GET[ self::ARG ] ) );
		// phpcs:enable
		$was = get_user_meta( $user_id, self::META, true );
		// Opened before: the same words, whether or not there is such an account.
		$good = ! is_array( $was ) || ( ( $was['until'] ?? 0 ) > time() && hash_equals( (string) $was['hash'], wp_hash( $token ) ) );

		if ( $good && $was ) {
			delete_user_meta( $user_id, self::META );
			delete_user_meta( $user_id, self::UNPROVEN );
		}

		wp_safe_redirect( add_query_arg( self::DONE, $good ? '1' : '0', remove_query_arg( [ self::ARG, 'rfla_id' ], Account::here() ) ) );
		exit;
	}
}

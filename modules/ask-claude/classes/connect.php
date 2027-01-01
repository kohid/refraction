<?php
namespace Refraction\Modules\AskClaude\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The login Claude Code uses on this site, made in one press by an administrator (0.226.0): a user with the builder role
 * (it makes drafts and uploads files; it cannot publish or change other people's pages) and an Application Password,
 * given once and never kept in readable form. It can be taken back in that user's profile.
 */
class Connect {

	const LOGIN = 'claude-code';

	public static function register(): void {
		register_rest_route( 'refraction/v1', '/ask-claude/connect', [
			'methods' => 'POST',
			'callback' => [ __CLASS__, 'connect' ],
			'permission_callback' => [ __CLASS__, 'allowed' ],
		] );
	}

	public static function allowed(): bool {
		return current_user_can( 'manage_options' ) && current_user_can( 'create_users' );
	}

	/** @return array[] The builder accounts: name, profile, and when one of their passwords was used last. */
	public static function accounts(): array {
		return array_map( static function ( $user ) {
			$used = array_filter( array_column( \WP_Application_Passwords::get_user_application_passwords( $user->ID ), 'last_used' ) );

			return [
				'name' => $user->user_login,
				'profile' => get_edit_user_link( $user->ID ) . '#application-passwords-section',
				/* translators: %s: A length of time, like "2 hours". */
				'used' => $used ? sprintf( __( 'used %s ago', 'refraction' ), human_time_diff( max( $used ) ) ) : __( 'not used yet', 'refraction' ),
			];
		}, get_users( [ 'role' => Job_Queue::ROLE, 'number' => 10 ] ) );
	}

	/** @return \WP_User|\WP_Error The builder account; made when there is none. */
	private static function account() {
		$found = get_users( [ 'role' => Job_Queue::ROLE, 'number' => 1 ] );

		if ( $found ) {
			return $found[0];
		}

		$login = self::LOGIN;

		for ( $i = 2; username_exists( $login ); $i++ ) {
			$login = self::LOGIN . '-' . $i;
		}

		$id = wp_insert_user( [
			'user_login' => $login,
			'user_pass' => wp_generate_password( 40, true, true ),
			'display_name' => 'Claude Code',
			'role' => Job_Queue::ROLE,
		] );

		return is_wp_error( $id ) ? $id : get_user_by( 'id', $id );
	}

	public static function connect() {
		if ( ! wp_is_application_passwords_available() ) {
			return new \WP_Error( 'refraction_ask_claude', __( 'WordPress allows Application Passwords only on a site with https, and a security plugin can turn them off. Turn them on first, then press this again.', 'refraction' ), [ 'status' => 409 ] );
		}

		$user = self::account();

		if ( is_wp_error( $user ) ) {
			return new \WP_Error( 'refraction_ask_claude', $user->get_error_message(), [ 'status' => 500 ] );
		}

		if ( ! wp_is_application_passwords_available_for_user( $user ) ) {
			return new \WP_Error( 'refraction_ask_claude', __( 'Application Passwords are turned off for the Claude Code account.', 'refraction' ), [ 'status' => 409 ] );
		}

		$made = \WP_Application_Passwords::create_new_application_password( $user->ID, [ 'name' => 'Claude Code, ' . wp_date( 'Y-m-d H:i:s' ) ] );

		if ( is_wp_error( $made ) ) {
			return new \WP_Error( 'refraction_ask_claude', $made->get_error_message(), [ 'status' => 500 ] );
		}

		$response = new \WP_REST_Response( [
			'user' => $user->user_login,
			'password' => \WP_Application_Passwords::chunk_password( $made[0] ),
			'basic' => base64_encode( $user->user_login . ':' . $made[0] ), // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- How HTTP sends a sign-in.
			'accounts' => self::accounts(),
		] );
		$response->header( 'Cache-Control', 'no-store' );

		return $response;
	}
}

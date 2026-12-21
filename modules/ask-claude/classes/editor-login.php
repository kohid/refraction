<?php
namespace Refraction\Modules\AskClaude\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Editor links for Claude Code (MCP tool open_editor). The MCP server is reached with an Application Password, which
 * WordPress accepts only for REST calls, so a browser driven by Claude could never open the page builder. open_editor
 * hands out a link that signs a browser in as the same account and opens one post in the editor: single use, valid
 * for two minutes, bound to that user and that post, and only the hash of its token is stored. It gives the browser
 * no more than the account can already do through the REST API. Sites can turn it off with the
 * refraction/ask_claude/editor_login filter.
 */
class Editor_Login {

	const PARAM = 'rf_editor_login';
	const PREFIX = 'rf_edlogin_';
	const TTL = 120;

	public static function register(): void {
		// The link goes to the home address: login-page plugins (common on sites moved from another builder) send
		// wp-login.php to their own sign-in page before login_init runs. On init, after post types are registered
		// (edit_post needs them). Links that still name wp-login.php keep working where it is not moved.
		add_action( 'init', [ self::class, 'handle' ], 1 );
		add_action( 'login_init', [ self::class, 'handle' ] );
	}

	public static function enabled(): bool {
		return (bool) apply_filters( 'refraction/ask_claude/editor_login', true );
	}

	/** A single-use link that signs a browser in as $user_id and opens $post_id in the editor. */
	public static function issue( int $user_id, int $post_id ): string {
		$token = wp_generate_password( 48, false );

		set_transient( self::key( $token ), [ 'user' => $user_id, 'post' => $post_id, 'expires' => time() + self::TTL ], self::TTL );

		return add_query_arg( self::PARAM, $token, home_url( '/' ) );
	}

	/** @return array|null [ 'user' => int, 'post' => int ] once; null when unknown, used or expired. */
	public static function redeem( string $token ): ?array {
		if ( strlen( $token ) < 32 ) {
			return null;
		}

		$key = self::key( $token );
		$data = get_transient( $key );
		delete_transient( $key );

		if ( ! is_array( $data ) || (int) ( $data['expires'] ?? 0 ) < time() ) {
			return null;
		}

		return [ 'user' => (int) $data['user'], 'post' => (int) $data['post'] ];
	}

	public static function handle(): void {
		if ( ! isset( $_GET[ self::PARAM ] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- The single-use token is the permission.
			return;
		}

		nocache_headers();
		$token = sanitize_text_field( wp_unslash( $_GET[ self::PARAM ] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$data = self::enabled() ? self::redeem( $token ) : null;
		$user = $data ? get_user_by( 'id', $data['user'] ) : null;

		if ( ! $user || ! user_can( $user, 'edit_post', $data['post'] ) ) {
			wp_die( esc_html__( 'This editor link has expired or was already used. Ask for a new one with open_editor.', 'refraction' ), '', [ 'response' => 403 ] );
		}

		wp_set_current_user( $user->ID );
		wp_set_auth_cookie( $user->ID, false, is_ssl() );
		wp_safe_redirect( admin_url( 'post.php?post=' . $data['post'] . '&action=refraction' ) );
		exit;
	}

	private static function key( string $token ): string {
		return self::PREFIX . substr( hash( 'sha256', $token ), 0, 40 );
	}
}

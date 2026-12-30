<?php
namespace Refraction\Modules\AskClaude\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Draft pages and templates built through the MCP server can be looked at without logging in, through a secret preview link
 * (?page_id=ID&rf_preview=KEY, or ?post_type=refraction_library&p=ID for a template), so Claude can open them in a browser and compare them with a reference. The key is
 * renewed on every save, the page stays a draft (never listed, searched or published), and the preview is noindex.
 */
class Draft_Preview {

	const FLAG = '_refraction_mcp_draft';
	const KEY = '_refraction_preview_key';

	/** @var int The draft shown through its key in this request. */
	private static $shown = 0;

	public static function register(): void {
		add_filter( 'posts_results', [ self::class, 'show_draft' ], 10, 2 );
		// With pretty permalinks WordPress would redirect ?page_id= away (to the home page, dropping the id).
		add_filter( 'redirect_canonical', [ self::class, 'keep_preview_url' ] );
		// Templates opened on their own are otherwise only for people who edit.
		add_filter( 'refraction/template_library/show_on_frontend', static function ( $show, $id ) {
			return $show || ( self::$shown && self::$shown === (int) $id );
		}, 10, 2 );
	}

	/** @param string|false $redirect */
	public static function keep_preview_url( $redirect ) {
		return isset( $_GET['rf_preview'] ) ? false : $redirect; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Only stops a redirect.
	}

	/** A new key for a draft; returns its preview link. */
	public static function renew( int $post_id ): string {
		$key = wp_generate_password( 24, false );
		update_post_meta( $post_id, self::KEY, $key );

		$type = (string) get_post_type( $post_id );
		$address = 'page' === $type ? [ 'page_id' => $post_id ] : [ 'post_type' => $type, 'p' => $post_id ];

		return add_query_arg( $address + [ 'rf_preview' => $key ], home_url( '/' ) );
	}

	/** Whether this key opens this draft (0.217.0: also asked by the Copy Button on a draft). */
	public static function allows( int $post_id, string $key ): bool {
		$saved = (string) get_post_meta( $post_id, self::KEY, true );

		return '' !== $saved && 'draft' === get_post_status( $post_id ) && get_post_meta( $post_id, self::FLAG, true ) && hash_equals( $saved, $key );
	}

	/**
	 * @param \WP_Post[] $posts
	 * @param \WP_Query  $query
	 */
	public static function show_draft( $posts, $query ) {
		$key = isset( $_GET['rf_preview'] ) ? sanitize_text_field( wp_unslash( $_GET['rf_preview'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- The key is the permission.

		if ( '' === $key || ! $query->is_main_query() || 1 !== count( $posts ) || 'draft' !== $posts[0]->post_status ) {
			return $posts;
		}

		$id = (int) $posts[0]->ID;

		if ( ! self::allows( $id, $key ) ) {
			return $posts;
		}

		self::$shown = $id;
		$posts[0]->post_status = 'publish';
		add_filter( 'wp_robots', 'wp_robots_no_robots' );

		// Headers were prepared before the query ran, so they are sent here directly.
		if ( ! headers_sent() ) {
			header( 'X-Robots-Tag: noindex, nofollow' );
			header( 'Cache-Control: no-store' );
		}

		return $posts;
	}
}

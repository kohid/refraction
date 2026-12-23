<?php
namespace Refraction\Core\Files;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Lets the browser keep Refraction's own scripts and styles, and has them sent compressed.
 *
 * The editor opens with several hundred files. Many Apache hosts send them uncompressed and with no word on how long they may be
 * kept, so the browser asks for each of them again. Once per version, assets/htaccess.txt is put in place as assets/.htaccess;
 * the site then asks itself for one of those files, and the rules are taken away again unless that file still arrives.
 */
class Asset_Headers {

	const OPTION = 'refraction_asset_headers';

	const RULES = 'assets/htaccess.txt';

	const TARGET = 'assets/.htaccess';

	const PROBE = 'assets/css/editor.min.css';

	public static function maybe_install(): void {
		global $is_apache;

		if ( ! $is_apache || wp_doing_ajax() || ! current_user_can( 'manage_options' ) ) {
			return;
		}

		// An update replaces the plugin's folder, so this is done again for every version, and only once for each.
		if ( REFRACTION_VERSION === get_option( self::OPTION ) ) {
			return;
		}

		update_option( self::OPTION, REFRACTION_VERSION, true );
		self::install();
	}

	/** @return bool Whether the rules are in place and the server accepts them. */
	public static function install( string $path = REFRACTION_PATH, string $url = REFRACTION_URL ): bool {
		$rules = $path . self::RULES;
		$target = $path . self::TARGET;

		if ( ! is_readable( $rules ) || file_exists( $target ) || ! wp_is_writable( dirname( $target ) ) || ! copy( $rules, $target ) ) {
			return false;
		}

		$answer = wp_remote_head( add_query_arg( 'ver', time(), $url . self::PROBE ), [
			'timeout' => 5,
			'sslverify' => apply_filters( 'https_local_ssl_verify', false ),
		] );

		if ( 200 === (int) wp_remote_retrieve_response_code( $answer ) ) {
			return true;
		}

		wp_delete_file( $target );

		return false;
	}
}

<?php
namespace Refraction\Modules\Migration\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Where the site comes from: "converted" (moved from the page builder Refraction comes from) or "native" (built with
 * Refraction from the start), read from the traces a conversion leaves. A converted site carries over things a native
 * one does not have (that builder's settings, its add-on plugins, a login page moved by another plugin, older
 * element data), so this is what to check first when something works on a test site and not on a live one.
 */
class Site_Origin {

	/** 'converted' or 'native'. */
	public static function origin(): string {
		return self::traces() ? 'converted' : 'native';
	}

	/** The traces found (empty for a native site). */
	public static function traces(): array {
		$traces = [];

		foreach ( [ Importer::KIT_OPTION => 'global styles brought over', Importer::MAP_OPTION => 'templates brought over', Site_Options::DONE_OPTION => 'settings brought over', Upstream::option( 'active_kit' ) => 'the other builder\'s own settings' ] as $option => $label ) {
			if ( get_option( $option ) ) {
				$traces[] = $label;
			}
		}

		if ( Importer::has_anything() ) {
			$traces[] = 'pages built with the other builder';
		}

		return $traces;
	}

	/** What a converted site carries over, for get_site and System Info. */
	public static function report(): array {
		$at = (int) get_option( Importer::KIT_OPTION );
		$login = wp_login_url();

		return [
			'origin' => self::origin(),
			'traces' => self::traces(),
			'converted_at' => $at ? gmdate( 'Y-m-d H:i', $at ) . ' UTC' : null,
			'converted_posts' => self::count_meta( Importer::BACKUP_META ),
			'other_builder_active' => Upstream::is_active(),
			'other_builder_data_left' => self::count_meta( Upstream::meta( 'edit_mode' ) ),
			'plugins' => self::plugins(),
			'lazy_load_backgrounds' => '1' === get_option( 'refraction_lazy_load_background_images', '1' ),
			'login_url' => $login,
			'login_moved' => false === strpos( $login, 'wp-login.php' ),
		];
	}

	/** Active plugins by folder name (network-wide ones too). */
	private static function plugins(): array {
		$files = (array) get_option( 'active_plugins', [] );

		if ( is_multisite() ) {
			$files = array_merge( $files, array_keys( (array) get_site_option( 'active_sitewide_plugins', [] ) ) );
		}

		$names = array_map( static fn( $file ) => explode( '/', (string) $file )[0], $files );

		return array_values( array_unique( array_map( static fn( $name ) => preg_replace( '/\.php$/', '', $name ), $names ) ) );
	}

	private static function count_meta( string $key ): int {
		global $wpdb;

		return (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(DISTINCT post_id) FROM {$wpdb->postmeta} WHERE meta_key = %s", $key ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
	}
}

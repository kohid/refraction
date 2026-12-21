<?php
/**
 * Sites moved from Elementor (0.178.2), on a test site:
 *   php wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/test-converted-site.php
 * - Elementor's site options (Disable Default Colors / Fonts, unfiltered uploads, CSS print method, ...) reach their
 *   Refraction twins, without overwriting a value Refraction already has; and once on update for sites converted before.
 * - Site Settings > Typography "Use as the default" makes Theme Style the default for colours too (Body Text Color,
 *   headings, links reach widgets that have no colour of their own).
 * - With unfiltered uploads on, an administrator can add an SVG in the Media Library, not only from the editor.
 * - Site_Origin tells a site moved from Elementor ("converted") from one built with Refraction ("native"), from the
 *   traces a conversion leaves, and get_site reports it with what such a site carries over (plugins, settings).
 */

use Refraction\Modules\Migration\Classes\Site_Options;
use Refraction\Plugin;

$failures = 0;
$check = function ( string $name, bool $pass, $evidence = '' ) use ( &$failures ) {
	echo ( $pass ? 'ok    ' : 'FAIL  ' ) . $name . ( $pass ? '' : ' -- ' . wp_json_encode( $evidence ) ) . "\n";
	$failures += $pass ? 0 : 1;
};

$old = 'element' . 'or_';
$keys = [ 'disable_color_schemes', 'disable_typography_schemes', 'unfiltered_files_upload', 'css_print_method', 'font_display', 'settings_update_time' ];
$backup = [];
foreach ( $keys as $k ) {
	$backup[ $k ] = [ get_option( $old . $k, null ), get_option( 'refraction_' . $k, null ) ];
	delete_option( $old . $k );
	delete_option( 'refraction_' . $k );
}
$restore = function () use ( $keys, $backup, $old ) {
	foreach ( $keys as $k ) {
		foreach ( [ $old . $k => $backup[ $k ][0], 'refraction_' . $k => $backup[ $k ][1] ] as $name => $value ) {
			null === $value ? delete_option( $name ) : update_option( $name, $value );
		}
	}
	delete_option( Site_Options::DONE_OPTION );
};

// ---------------------------------------------------------------- Elementor's options reach Refraction's
$check( 'migration: the Site_Options class exists', class_exists( Site_Options::class ) );

if ( class_exists( Site_Options::class ) ) {
	update_option( $old . 'disable_color_schemes', 'yes' );
	update_option( $old . 'disable_typography_schemes', 'yes' );
	update_option( $old . 'unfiltered_files_upload', '1' );
	update_option( $old . 'css_print_method', 'internal' );
	update_option( 'refraction_font_display', 'swap' );
	update_option( $old . 'font_display', 'block' );
	$copied = Site_Options::copy();
	$check( 'migration: Disable Default Colors and Fonts come over', 'yes' === get_option( 'refraction_disable_color_schemes' ) && 'yes' === get_option( 'refraction_disable_typography_schemes' ), $copied );
	$check( 'migration: unfiltered uploads (SVG) come over', '1' === (string) get_option( 'refraction_unfiltered_files_upload' ) );
	$check( 'migration: CSS print method comes over', 'internal' === get_option( 'refraction_css_print_method' ) );
	$check( 'migration: a value Refraction already has is kept', 'swap' === get_option( 'refraction_font_display' ) );

	// A site converted before 0.178.2: copied once, on the next admin request.
	foreach ( $keys as $k ) {
		delete_option( 'refraction_' . $k );
	}
	delete_option( Site_Options::DONE_OPTION );
	update_option( $old . 'active_kit', get_option( $old . 'active_kit' ) ?: 99999 );
	Site_Options::maybe_copy_once();
	$check( 'update: a site converted earlier gets the options once', 'yes' === get_option( 'refraction_disable_color_schemes' ) && get_option( Site_Options::DONE_OPTION ) );
	update_option( 'refraction_disable_color_schemes', '' );
	Site_Options::maybe_copy_once();
	$check( 'update: only once (a later change in Refraction stays)', '' === get_option( 'refraction_disable_color_schemes' ) );
	if ( 99999 === (int) get_option( $old . 'active_kit' ) ) {
		delete_option( $old . 'active_kit' );
	}
}
$restore();

// ---------------------------------------------------------------- "Use as the default" covers colours
$kits = Plugin::$instance->kits_manager;
$kit_id = (int) $kits->get_active_id();
$settings = get_post_meta( $kit_id, '_refraction_page_settings', true ) ?: [];
$was = $settings['theme_typography_default'] ?? null;
delete_option( 'refraction_disable_color_schemes' );
$settings['theme_typography_default'] = '';
update_post_meta( $kit_id, '_refraction_page_settings', $settings );
$check( 'theme style: off, widgets keep the default Global Colors', $kits->is_custom_colors_enabled() );
$settings['theme_typography_default'] = 'yes';
update_post_meta( $kit_id, '_refraction_page_settings', $settings );
$check( 'theme style: "Use as the default" on, the default Global Colors step aside (Body Text Color applies)', ! $kits->is_custom_colors_enabled() && ! $kits->is_custom_typography_enabled() );
null === $was ? 0 : $settings['theme_typography_default'] = $was;
if ( null === $was ) {
	unset( $settings['theme_typography_default'] );
}
update_post_meta( $kit_id, '_refraction_page_settings', $settings );
$restore();

// ---------------------------------------------------------------- SVG in the Media Library
$admins = get_users( [ 'role' => 'administrator', 'number' => 1 ] );
wp_set_current_user( $admins ? $admins[0]->ID : 1 );
update_option( 'refraction_unfiltered_files_upload', '1' );
unset( $_REQUEST['uploadTypeCaller'] );
$mimes = get_allowed_mime_types();
$check( 'svg: unfiltered uploads on, the Media Library takes SVG files', isset( $mimes['svg'] ) && 'image/svg+xml' === $mimes['svg'], array_keys( $mimes ) );
update_option( 'refraction_unfiltered_files_upload', '' );
$mimes = get_allowed_mime_types();
$check( 'svg: unfiltered uploads off, no SVG', ! isset( $mimes['svg'] ) );
$restore();

// ---------------------------------------------------------------- Converted or native
$origin_class = '\\Refraction\\Modules\\Migration\\Classes\\Site_Origin';
$check( 'origin: the Site_Origin class exists', class_exists( $origin_class ) );
if ( class_exists( $origin_class ) ) {
	$traces = [ 'refraction_migration_kit', 'refraction_migration_templates', Site_Options::DONE_OPTION, $old . 'active_kit' ];
	$saved = [];
	foreach ( $traces as $t ) {
		$saved[ $t ] = get_option( $t, null );
		delete_option( $t );
	}
	global $wpdb;
	$metas = $wpdb->get_results( $wpdb->prepare( "SELECT post_id, meta_key, meta_value FROM {$wpdb->postmeta} WHERE meta_key IN (%s, %s)", '_refraction_migrated', '_' . $old . 'edit_mode' ), ARRAY_A ); // phpcs:ignore
	$wpdb->query( $wpdb->prepare( "DELETE FROM {$wpdb->postmeta} WHERE meta_key IN (%s, %s)", '_refraction_migrated', '_' . $old . 'edit_mode' ) ); // phpcs:ignore
	wp_cache_flush();

	$check( 'origin: no trace of a conversion -> native', 'native' === $origin_class::origin(), $origin_class::report() );

	update_option( 'refraction_migration_kit', 1700000000, false );
	$r = $origin_class::report();
	$check( 'origin: the global styles were brought over -> converted, with the date', 'converted' === $origin_class::origin() && '2023-11-14' === substr( (string) $r['converted_at'], 0, 10 ), $r );
	delete_option( 'refraction_migration_kit' );

	$pid = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'draft', 'post_title' => 'Converted page' ] );
	update_post_meta( $pid, '_refraction_migrated', [ 'from' => [], 'time' => time() ] );
	$r = $origin_class::report();
	$check( 'origin: one converted page is enough -> converted, counted', 'converted' === $r['origin'] && $r['converted_posts'] >= 1, $r );
	wp_delete_post( $pid, true );

	update_option( $old . 'active_kit', 5 );
	$check( 'origin: the other builder\'s own settings left on the site -> converted (not converted pages yet)', 'converted' === $origin_class::origin() );
	delete_option( $old . 'active_kit' );

	$r = $origin_class::report();
	$check( 'origin: the report names what a converted site carries over', isset( $r['plugins'], $r['other_builder_active'], $r['other_builder_data_left'], $r['lazy_load_backgrounds'], $r['login_url'] ) && is_array( $r['plugins'] ) && in_array( 'refraction', $r['plugins'], true ), $r );

	[ $site, $error ] = \Refraction\Modules\AskClaude\Classes\Mcp_Tools::call( 'get_site', [] );
	$check( 'origin: get_site reports the origin', ! $error && isset( $site['origin']['origin'] ) && 'native' === $site['origin']['origin'], $site['origin'] ?? $site );

	foreach ( $saved as $t => $v ) {
		null === $v ? delete_option( $t ) : update_option( $t, $v );
	}
	foreach ( $metas as $m ) {
		$wpdb->insert( $wpdb->postmeta, $m ); // phpcs:ignore
	}
	wp_cache_flush();
}

echo $failures ? "\n{$failures} failed\n" : "\nall passed\n";

<?php
/**
 * What a site's first kit starts with. Run on a test site (it puts everything back):
 * php wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/check-starter-kit.php
 * - a brand-new site gets Starter_Settings (readable colors, Buttons as the default);
 * - a site that already has pages made with Refraction does not;
 * - site settings brought over from another builder take the starter's colors out, and keep their own.
 */
use Refraction\Core\Kits\Manager;
use Refraction\Core\Kits\Starter_Settings;
use Refraction\Modules\Migration\Classes\Importer;
use Refraction\Modules\Migration\Classes\Upstream;
use Refraction\Plugin;

global $wpdb;
$fail = 0;
$check = static function ( string $name, bool $ok, $got = '' ) use ( &$fail ) {
	$fail += $ok ? 0 : 1;
	echo ( $ok ? 'ok    ' : 'FAIL  ' ) . $name . ( $ok ? '' : ' -- ' . substr( wp_json_encode( $got ), 0, 500 ) ) . "\n";
};
$active = get_option( Manager::OPTION_ACTIVE );
$their_kit = get_option( Upstream::option( 'active_kit' ) );
$imported = get_option( Importer::KIT_OPTION );
$made = [];
$first_kit = static function () use ( &$made ) {
	delete_option( Manager::OPTION_ACTIVE );
	$id = (int) Manager::create_default_kit();
	$made[] = $id;
	return [ $id, get_post_meta( $id, '_refraction_page_settings', true ) ];
};
$hide = static function ( string $from, string $to ) use ( $wpdb ) {
	$wpdb->update( $wpdb->postmeta, [ 'meta_key' => $to ], [ 'meta_key' => $from ] );
	wp_cache_flush();
};

$page = wp_insert_post( [
	'post_type' => 'page',
	'post_title' => 'Built before',
	'meta_input' => [ '_refraction_data' => '[]' ],
] );
$made[] = $page;
[ , $settings ] = $first_kit();
$check( 'a site with Refraction pages keeps the old defaults', ! $settings, $settings );

$hide( '_refraction_data', '_refraction_data_hidden' );
[ $kit, $settings ] = $first_kit();
$hide( '_refraction_data_hidden', '_refraction_data' );
$check( 'a brand-new site starts with the readable colors', Starter_Settings::get() === $settings, $settings );
$check( 'the kit reads them', '#1F7F39' === ( Plugin::$instance->documents->get( $kit, false )->get_settings( 'system_colors' )[3]['color'] ?? '' ) );

// Another builder's settings, without colors of their own, then with.
$old = wp_insert_post( [
	'post_type' => 'post',
	'post_title' => 'Their kit',
] );
$made[] = $old;
update_option( Upstream::option( 'active_kit' ), $old );
$bring = static function ( array $theirs ) use ( $kit, $old ) {
	update_post_meta( $kit, '_refraction_page_settings', Starter_Settings::get() );
	update_post_meta( $old, Upstream::meta( 'page_settings' ), $theirs );
	Importer::import_kit();
	return get_post_meta( $kit, '_refraction_page_settings', true );
};
$got = $bring( [ 'body_color' => '#111111' ] );
$check( 'brought over without colors: the colors their pages were made with', ! isset( $got['system_colors'], $got['theme_buttons_default'] ) && ! isset( $got['system_colors'] ) && '#111111' === $got['body_color'], $got );
$got = $bring( [] );
$check( 'brought over with nothing set: the same', [] === $got, $got );
$theirs = [
	[
		'_id' => 'primary',
		'title' => 'Primary',
		'color' => '#ABCDEF',
	],
];
$got = $bring( [ 'system_colors' => $theirs ] );
$check( 'brought over with colors: theirs', '#ABCDEF' === ( $got['system_colors'][0]['color'] ?? '' ) && ! isset( $got['theme_buttons_default'] ), $got );

// Everything back.
$_GET['force_delete_kit'] = 1;
update_option( Manager::OPTION_ACTIVE, $active );
foreach ( [ Upstream::option( 'active_kit' ) => $their_kit, Importer::KIT_OPTION => $imported ] as $option => $value ) {
	false === $value ? delete_option( $option ) : update_option( $option, $value );
}
foreach ( $made as $id ) {
	wp_delete_post( $id, true );
}
Plugin::$instance->files_manager->clear_cache();
echo $fail ? "$fail failed\n" : "all passed\n";
exit( $fail ? 1 : 0 );

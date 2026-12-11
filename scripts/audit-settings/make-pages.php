<?php
// Adds the test Global Color "audit01" (#7A1FD3) and Site Settings container padding 23/29/31/19 to the active kit,
// creates pages A, B, C from pageA/B/C.json and prints "A=id B=id C=id" (save it as pages.txt). Undo with UNDO=1.
$kit_id = Refraction\Plugin::$instance->kits_manager->get_active_id();
$s = get_post_meta( $kit_id, '_refraction_page_settings', true ) ?: [];
$s['custom_colors'] = array_values( array_filter( $s['custom_colors'] ?? [], fn( $c ) => 'audit01' !== ( $c['_id'] ?? '' ) ) );
if ( getenv( 'UNDO' ) ) {
	unset( $s['container_padding'] );
} else {
	$s['custom_colors'][] = [ '_id' => 'audit01', 'title' => 'Audit violet', 'color' => '#7A1FD3' ];
	$s['container_padding'] = [ 'unit' => 'px', 'top' => '23', 'right' => '29', 'bottom' => '31', 'left' => '19', 'isLinked' => false ];
	foreach ( [ 'A', 'B', 'C' ] as $n ) {
		$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => "Settings audit $n" ] );
		update_post_meta( $id, '_refraction_edit_mode', 'builder' );
		update_post_meta( $id, '_refraction_data', wp_slash( file_get_contents( "page$n.json" ) ) );
		echo "$n=$id ";
	}
}
update_post_meta( $kit_id, '_refraction_page_settings', $s );
Refraction\Plugin::$instance->files_manager->clear_cache();

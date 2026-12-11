<?php
// Dump every selector-bearing control of our widgets + container, and build a page with them at defaults.
use Refraction\Plugin;
$draft = json_decode( file_get_contents( getenv( 'DRAFT' ) ), true );
$elements = $draft['elements'];
// Give every element an editor-like random-free stable id already in the draft.
$page = getenv( 'PAGE' ) ? (int) getenv( 'PAGE' ) : wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Settings audit' ] );
update_post_meta( $page, '_refraction_edit_mode', 'builder' );
update_post_meta( $page, '_refraction_data', wp_slash( wp_json_encode( $elements ) ) );
$out = [ 'page' => $page, 'widgets' => [] ];
$walk = function ( $els ) use ( &$walk, &$out ) {
	foreach ( $els as $el ) {
		$type = 'widget' === $el['elType'] ? $el['widgetType'] : $el['elType'];
		if ( ( 'widget' === $el['elType'] && 0 === strpos( $type, 'refraction-' ) ) || ( 'container' === $type && empty( $out['container_done'] ) ) ) {
			if ( 'container' === $type ) { $out['container_done'] = true; }
			$inst = Plugin::$instance->elements_manager->create_element_instance( $el );
			if ( ! $inst ) { $out['missing'][] = $type; continue; }
			$values = $inst->get_settings();
			$all = $inst->get_controls();
			$rows = [];
			foreach ( $all as $name => $c ) {
				if ( ( ! empty( $c['responsive']['max'] ) && 'desktop' !== $c['responsive']['max'] ) || ! empty( $c['responsive']['min'] ) ) continue; // device copies
				if ( 'container' !== $type && 0 === strpos( $name, '_' ) ) continue; // common (Advanced) controls: shared by all widgets
				$sels = $c['selectors'] ?? [];
				if ( Refraction\Controls_Manager::REPEATER === $c['type'] ) {
					foreach ( $c['fields'] as $f ) {
						foreach ( (array) ( $f['selectors'] ?? [] ) as $s => $v ) {
							$rows[] = [ 'name' => $name . '.' . $f['name'], 'type' => $f['type'], 'tab' => $c['tab'] ?? '', 'section' => $c['section'] ?? '', 'sel' => $s, 'visible' => $inst->is_control_visible( $c, $values ), 'global' => $f['global'] ?? null, 'rep' => true, 'val' => is_string( $v ) ? $v : '' ];
						}
					}
					continue;
				}
				if ( ! $sels || ! is_array( $sels ) ) continue;
				foreach ( $sels as $s => $v ) {
					$rows[] = [ 'name' => $name, 'type' => $c['type'], 'tab' => $c['tab'] ?? '', 'section' => $c['section'] ?? '', 'sel' => $s, 'visible' => $inst->is_control_visible( $c, $values, $all ), 'global' => $c['global'] ?? null, 'val' => is_string( $v ) ? $v : '', 'label' => $c['label'] ?? '' ];
				}
			}
			$out['widgets'][] = [ 'id' => $el['id'], 'type' => $type, 'controls' => $rows ];
		}
		if ( ! empty( $el['elements'] ) ) $walk( $el['elements'] );
	}
};
$walk( $elements );
file_put_contents( getenv( 'OUT' ), wp_json_encode( $out ) );
echo "page $page widgets " . count( $out['widgets'] ) . ' controls ' . array_sum( array_map( fn( $w ) => count( $w['controls'] ), $out['widgets'] ) ) . "\n";

<?php
// Repeater items that come from a control's default (a widget saved without the editor: Ask Claude, MCP, the REST
// API, an imported template) have no _id, so every item got the class "refraction-repeater-item-" and one
// {{CURRENT_ITEM}} rule for all of them. Run inside WordPress with the plugin active:
// php /tmp/rsite-dl/wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/test-repeater-ids.php

use Refraction\Plugin;

$pass = 0;
$fail = 0;
$check = function ( string $name, $ok ) use ( &$pass, &$fail ) {
	if ( $ok ) {
		$pass++;
		return;
	}
	$fail++;
	echo "FAIL $name\n";
};

$widget = Plugin::$instance->elements_manager->create_element_instance( [
	'id' => 'abc1234',
	'elType' => 'widget',
	'widgetType' => 'refraction-phone-showcase',
	'settings' => [],
	'elements' => [],
] );
$cards = $widget->get_settings( 'cards' );
$ids = array_column( $cards, '_id' );
$check( 'default items get an _id each', 3 === count( array_filter( $ids, 'strlen' ) ) );
$check( 'the ids differ', 3 === count( array_unique( $ids ) ) );
$again = Plugin::$instance->elements_manager->create_element_instance( [
	'id' => 'abc1234', 'elType' => 'widget', 'widgetType' => 'refraction-phone-showcase', 'settings' => [], 'elements' => [],
] )->get_settings( 'cards' );
$check( 'the ids are the same every time (CSS and markup agree)', array_column( $again, '_id' ) === $ids );

$saved = Plugin::$instance->elements_manager->create_element_instance( [
	'id' => 'abc1235', 'elType' => 'widget', 'widgetType' => 'refraction-phone-showcase',
	'settings' => [ 'cards' => [ [ '_id' => 'f00ba12', 'title' => 'A' ], [ 'title' => 'B' ] ] ], 'elements' => [],
] )->get_settings( 'cards' );
$check( 'a saved _id is kept', 'f00ba12' === $saved[0]['_id'] );
$check( 'a saved item without _id gets one', '' !== (string) $saved[1]['_id'] && 'f00ba12' !== $saved[1]['_id'] );

ob_start();
$widget->print_element();
$html = ob_get_clean();
$check( 'no item is printed with an empty item class', false === strpos( $html, 'repeater-item-"' ) && false === strpos( $html, 'repeater-item- ' ) );

// The editor gets the saved settings plus the first render (htmlCache). Its own JS would give default items random
// ids, so the editor's CSS would not match the markup: the editor data carries the same ids.
$raw = $widget->get_raw_data( true );
$check( 'editor data has the default items with their ids', isset( $raw['settings']['cards'] ) && array_column( $raw['settings']['cards'], '_id' ) === $ids );
$check( 'editor markup uses those ids', false !== strpos( $raw['htmlCache'], 'repeater-item-' . $ids[1] ) );
$raw_saved = Plugin::$instance->elements_manager->create_element_instance( [
	'id' => 'abc1236', 'elType' => 'widget', 'widgetType' => 'refraction-phone-showcase',
	'settings' => [ 'cards' => [ [ '_id' => 'f00ba12', 'title' => 'A' ] ] ], 'elements' => [],
] )->get_raw_data( true );
$check( 'saved items in the editor data stay as saved', [ [ '_id' => 'f00ba12', 'title' => 'A' ] ] === $raw_saved['settings']['cards'] );
$check( 'data for saving is not changed', ! isset( $widget->get_raw_data()['settings']['cards'] ) );

echo "$pass passed, $fail failed\n";

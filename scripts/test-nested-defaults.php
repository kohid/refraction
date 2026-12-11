<?php
/**
 * A new nested widget's items are empty containers (0.177.3): every registered nested widget's default children,
 * role parts and new-item copies hold containers only, never sample widgets, and keep the containers they had.
 *
 * Run on a test site: php wp-cli.phar --path=SITE/wordpress --allow-root eval-file scripts/test-nested-defaults.php
 */

use Refraction\Modules\NestedElements\Base\Widget_Nested_Base;
use Refraction\Plugin;

$failures = 0;
$total = 0;
$t = static function ( string $name, $actual, $expected ) use ( &$failures, &$total ): void {
	++$total;
	if ( $actual === $expected ) {
		echo "ok   $name\n";
		return;
	}
	++$failures;
	echo "FAIL $name\n     expected: " . var_export( $expected, true ) . "\n     actual:   " . var_export( $actual, true ) . "\n";
};

$count = static function ( array $elements, string $type ) use ( &$count ): int {
	$n = 0;
	foreach ( $elements as $element ) {
		$n += ( $type === ( $element['elType'] ?? '' ) ) ? 1 : 0;
		$n += $count( $element['elements'] ?? [], $type );
	}
	return $n;
};

// The helper itself.
$tree = [
	[ 'elType' => 'container', 'elements' => [
		[ 'elType' => 'widget', 'widgetType' => 'heading' ],
		[ 'elType' => 'container', 'settings' => [ 'css_classes' => 'rf-tco__text' ], 'elements' => [ [ 'elType' => 'widget', 'widgetType' => 'button' ] ] ],
	] ],
	[ 'elType' => 'widget', 'widgetType' => 'text-editor' ],
];
$clean = Widget_Nested_Base::without_widgets( $tree );
$t( 'helper: widgets go, at any depth', $count( $clean, 'widget' ), 0 );
$t( 'helper: containers stay, with their settings', [ $count( $clean, 'container' ), $clean[0]['elements'][0]['settings']['css_classes'] ], [ 2, 'rf-tco__text' ] );
$t( 'helper: an empty list stays empty', Widget_Nested_Base::without_widgets( [] ), [] );

// Every registered nested widget.
$nested = 0;
foreach ( Plugin::$instance->widgets_manager->get_widget_types() as $name => $widget ) {
	if ( ! $widget instanceof Widget_Nested_Base ) {
		continue;
	}
	++$nested;
	$config = $widget->get_config();
	$defaults = $config['defaults'] ?? [];
	$elements = $defaults['elements'] ?? [];
	$roles = array_values( (array) ( $defaults['role_elements'] ?? [] ) );
	$new_items = $defaults['new_item_elements'] ?? [];

	$t( "$name: default items hold no widgets", $count( $elements, 'widget' ) + $count( $roles, 'widget' ) + $count( $new_items, 'widget' ), 0 );
	$t( "$name: default items are still there", count( $elements ) > 0, true );
}

$t( 'nested widgets found', $nested >= 15, true );

echo "\n$total tests, $failures failed\n";
exit( $failures ? 1 : 0 );

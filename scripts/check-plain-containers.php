<?php
/**
 * The containers a Refraction widget puts in when it is added (its default items, a new item, its Heading/Footer
 * roles) start plain: no background, border, corners, shadow, padding, hover or entrance animation. People style
 * them with their own skills (owner's rule, 0.192.3).
 *
 * Run on a test site with the build installed:
 *   php -d memory_limit=2G wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/check-plain-containers.php
 * Prints one line per problem and "FAIL n" at the end, or "ok n containers".
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( 1 );
}

// Settings that only decorate. Layout (direction, alignment, gap, width, position, offsets) stays allowed.
$decor = '/^(background_|background_overlay_|border_|box_shadow_|_box_shadow|padding|_padding|margin|_margin|_animation|animation|rf_reveal|rf_hover|hover_|_transform|_css_filter|css_filters)/';

// Padding a widget's own layout needs, with the reason written down. Nothing decorative belongs here.
$allowed = [
	// The slide makes room for the wheel's thumbnails, which sit over its lower part on desktop (the phone gets the
	// same room from the stylesheet).
	'refraction-showcase-wheel' => [ 'padding' ],
];

$plugin = \Refraction\Plugin::$instance;
$problems = 0;
$count = 0;

$walk = function ( array $elements, string $where, string $widget ) use ( &$walk, $decor, $allowed, &$problems, &$count ) {
	foreach ( $elements as $i => $el ) {
		$el = json_decode( wp_json_encode( $el ), true );
		if ( 'container' !== ( $el['elType'] ?? '' ) ) {
			continue;
		}
		++$count;
		foreach ( (array) ( $el['settings'] ?? [] ) as $key => $value ) {
			if ( ! preg_match( $decor, $key ) || in_array( $key, $allowed[ $widget ] ?? [], true ) ) {
				continue;
			}
			// Zero padding takes the theme's padding away: that is plainer, not a look.
			if ( is_array( $value ) && isset( $value['top'] ) && 0.0 === (float) array_sum( array_map( 'floatval', array_intersect_key( $value, array_flip( [ 'top', 'right', 'bottom', 'left' ] ) ) ) ) ) {
				continue;
			}
			echo "{$widget} {$where}[{$i}] " . ( $el['settings']['_title'] ?? '' ) . ": {$key} = " . wp_json_encode( $value ) . "\n";
			++$problems;
		}
		$walk( (array) ( $el['elements'] ?? [] ), "{$where}[{$i}]", $widget );
	}
};

foreach ( $plugin->widgets_manager->get_widget_types() as $name => $widget ) {
	if ( ! $widget instanceof \Refraction\Modules\NestedElements\Base\Widget_Nested_Base ) {
		continue;
	}
	$defaults = $widget->get_config()['defaults'] ?? [];
	foreach ( [ 'elements', 'new_item_elements', 'role_elements' ] as $part ) {
		$walk( array_values( (array) ( $defaults[ $part ] ?? [] ) ), $part, $name );
	}
}

echo $problems ? "FAIL {$problems}\n" : "ok {$count} containers\n";

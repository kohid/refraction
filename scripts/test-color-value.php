<?php
// Colors a widget reads in PHP (0.172.0, Core\Utils\Color_Value): a color linked to a kit's global color is saved
// as the link, with an empty value; it must still reach the page. Run on a test site:
// php /tmp/rsite-dl/wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/test-color-value.php
use Refraction\Core\Utils\Color_Value;
use Refraction\Plugin;

$pass = 0;
$fail = 0;
$t = static function ( string $name, bool $ok, $got = '' ) use ( &$pass, &$fail ) {
	$ok ? $pass++ : $fail++;
	echo ( $ok ? 'ok    ' : 'FAIL  ' ) . $name . ( $ok ? '' : "\n      got: " . wp_json_encode( $got ) ) . "\n";
};

$settings = [ 'a' => '#123456', 'b' => '', '__globals__' => [ 'b' => 'globals/colors?id=primary', 'c' => '' ] ];

$t( 'a color of its own is kept', '#123456' === Color_Value::of( $settings, 'a' ), Color_Value::of( $settings, 'a' ) );
$t( 'a global color becomes the kit\'s variable', 'var(--e-global-color-primary)' === Color_Value::of( $settings, 'b' ), Color_Value::of( $settings, 'b' ) );
$t( 'no color: empty', '' === Color_Value::of( $settings, 'c' ) && '' === Color_Value::of( $settings, 'zzz' ) );

$kit = Plugin::$instance->kits_manager->get_active_kit();
$primary = '';
foreach ( (array) $kit->get_settings( 'system_colors' ) as $row ) {
	if ( 'primary' === ( $row['_id'] ?? '' ) ) {
		$primary = (string) $row['color'];
	}
}
$t( 'where a value is needed (a script, an email): the global\'s own color', '' !== $primary && strtolower( $primary ) === strtolower( Color_Value::of( $settings, 'b', true ) ), [ $primary, Color_Value::of( $settings, 'b', true ) ] );
$t( 'an unknown global with a value wanted: empty', '' === Color_Value::of( [ '__globals__' => [ 'x' => 'globals/colors?id=nope' ] ], 'x', true ) );
$t( 'a variable of a global color is a color', Color_Value::is_color( 'var(--e-global-color-primary)' ) && Color_Value::is_color( '#abc' ) && Color_Value::is_color( 'rgba(1, 2, 3, .5)' ) );
$t( 'other text is not', ! Color_Value::is_color( 'red;} body{x:y' ) && ! Color_Value::is_color( 'var(--x);a' ) && ! Color_Value::is_color( '' ) );

echo "\n{$pass} passed, {$fail} failed\n";

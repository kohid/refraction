<?php
// The settings a brand-new site starts with (core/kits/starter-settings.php). Run: php scripts/test-kit-starter.php
define( 'ABSPATH', __DIR__ . '/' );
function esc_html__( $text ) {
	return $text;
}
require __DIR__ . '/../core/kits/starter-settings.php';

use Refraction\Core\Kits\Starter_Settings as S;

$pass = 0;
$fail = 0;
function check( string $name, bool $ok, $got = '' ) {
	global $pass, $fail;
	$ok ? $pass++ : $fail++;
	if ( ! $ok ) {
		echo "FAIL $name " . var_export( $got, true ) . "\n";
	}
}
function luminance( string $hex ): float {
	$c = array_map( static function ( $i ) use ( $hex ) {
		$v = hexdec( substr( $hex, $i, 2 ) ) / 255;
		return $v <= 0.03928 ? $v / 12.92 : ( ( $v + 0.055 ) / 1.055 ) ** 2.4;
	}, [ 1, 3, 5 ] );
	return 0.2126 * $c[0] + 0.7152 * $c[1] + 0.0722 * $c[2];
}
function contrast( string $a, string $b ): float {
	$l = [ luminance( $a ), luminance( $b ) ];
	return ( max( $l ) + 0.05 ) / ( min( $l ) + 0.05 );
}

$settings = S::get();
$colors = array_column( $settings['system_colors'], 'color', '_id' );
check( 'the four system colors', [ 'primary', 'secondary', 'text', 'accent' ] === array_keys( $colors ), $colors );

foreach ( $colors as $id => $color ) {
	check( "$id is a six-digit color", 1 === preg_match( '/^#[0-9A-F]{6}$/', $color ), $color );
	check( "$id reads on white, and white on it (4.5:1)", contrast( $color, '#FFFFFF' ) >= 4.5, contrast( $color, '#FFFFFF' ) );
	check( "$id reads on a light grey section (4.5:1)", contrast( $color, '#F5F5F5' ) >= 4.5, contrast( $color, '#F5F5F5' ) );
}
check( 'the old green would fail this test', contrast( '#61CE70', '#FFFFFF' ) < 4.5 );
check( 'Buttons are every Button\'s default', 'yes' === $settings['theme_buttons_default'], $settings );

// Site settings brought over from another builder: what the starter put in goes, what a person chose stays.
check( 'untouched starter settings are taken out', [] === S::without( $settings ), S::without( $settings ) );
$chosen = $settings;
$chosen['system_colors'][0]['color'] = '#123456';
$chosen['container_width'] = 900;
$left = S::without( $chosen );
check( 'colors a person changed stay', '#123456' === $left['system_colors'][0]['color'] && 900 === $left['container_width'], $left );
check( 'other settings alone are untouched', [ 'a' => 1 ] === S::without( [ 'a' => 1 ] ) );

echo "$pass passed, $fail failed\n";
exit( $fail ? 1 : 0 );

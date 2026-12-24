<?php
// Finding one icon in the Solar and Phosphor files (core/utils/svg-icon-bodies.php) gives what decoding the whole file
// gives, for every icon. Run: php scripts/test-svg-icon-bodies.php
define( 'ABSPATH', __DIR__ . '/' );
require __DIR__ . '/../core/utils/svg-icon-bodies.php';

use Refraction\Core\Utils\Svg_Icon_Bodies as B;

$pass = 0;
$fail = 0;
function check( string $name, bool $ok, $got = '' ) {
	global $pass, $fail;
	$ok ? $pass++ : $fail++;
	if ( ! $ok ) {
		echo "FAIL $name " . substr( var_export( $got, true ), 0, 300 ) . "\n";
	}
}

$files = array_merge( glob( __DIR__ . '/../assets/lib/solar/*-svg.json' ), glob( __DIR__ . '/../assets/lib/phosphor/*-svg.json' ) );
check( 'there are icon files', count( $files ) >= 12, count( $files ) );

foreach ( $files as $file ) {
	$json = file_get_contents( $file );
	$bodies = json_decode( $json, true )['bodies'];
	$wrong = [];
	// Every 7th icon, and the first and last: each lookup reads the text from the start.
	foreach ( array_keys( $bodies ) as $i => $name ) {
		if ( 0 !== $i % 7 && $i !== count( $bodies ) - 1 ) {
			continue;
		}
		if ( B::find( $json, (string) $name ) !== $bodies[ $name ] ) {
			$wrong[] = $name;
		}
	}
	check( basename( dirname( $file ) ) . '/' . basename( $file ), ! $wrong, $wrong );
}

check( 'an unknown icon is empty', '' === B::find( '{"bodies":{"car":"<path/>"}}', 'bus' ) );
check( 'a name inside another name is not it', '' === B::find( '{"bodies":{"racecar":"<path/>"}}', 'car' ) );
check( 'the word "bodies" is not an icon', '' === B::find( '{"bodies":{"car":"<path/>"}}', 'bodies' ) );
check( 'escaped quotes', '<path d="M1"/>' === B::find( '{"bodies":{"car":"<path d=\"M1\"\/>","bus":"x"}}', 'car' ) );
check( 'a missing file is empty', '' === B::get( __DIR__ . '/no-such-file.json', 'car' ) );

echo "$pass passed, $fail failed\n";
exit( $fail ? 1 : 0 );

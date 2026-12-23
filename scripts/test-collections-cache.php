<?php
/**
 * The saved forms' definitions are read once per request (0.204.0-foundation.10): about 30 Record widgets ask for them
 * several times each while the editor opens, and on a site with many forms that took 15 seconds.
 *
 * Usage (a site with Refraction): wp --path=SITE/wordpress --allow-root eval-file scripts/test-collections-cache.php
 */
use Refraction\Modules\FormBuilder\Classes\Collections;
use Refraction\Modules\FormBuilder\Classes\Schema;

$fail = 0;
$check = function ( $name, $pass, $why = '' ) use ( &$fail ) {
	$fail += $pass ? 0 : 1;
	echo ( $pass ? 'ok    ' : 'FAIL  ' ) . $name . ( $pass ? '' : ' -- ' . $why ) . "\n";
};
$stored = [];
for ( $i = 0; $i < 150; $i++ ) {
	$fields = [];
	for ( $f = 0; $f < 25; $f++ ) {
		$fields[] = [ 'key' => "f$f", 'label' => "Field $f", 'type' => $f % 2 ? 'text' : 'select', 'options' => "a|A\nb|B" ];
	}
	$stored[ "form-$i" ] = [ 'slug' => "form-$i", 'label' => "Form $i", 'fields' => $fields ];
}
// The option is only answered for, never written.
add_filter( 'pre_option_' . Collections::OPTION, function () use ( &$stored ) {
	return $stored;
} );
$time = function ( $times ) {
	$t = microtime( true );
	for ( $i = 0; $i < $times; $i++ ) {
		( new Collections() )->all();
	}
	return microtime( true ) - $t;
};
$first = $time( 1 );
$next = $time( 20 );
$check( 'twenty more reads cost less than the first', $next < $first, sprintf( 'first %.4f s, next twenty %.4f s', $first, $next ) );
$check( 'the same definitions', ( new Collections() )->all()['form-3'] === Schema::definition( $stored['form-3'] ) );
$stored['form-3']['label'] = 'Renamed';
$check( 'a changed form is read again', 'Renamed' === ( new Collections() )->all()['form-3']['label'] );
unset( $stored['form-4'] );
$check( 'a deleted form is gone', ! isset( ( new Collections() )->all()['form-4'] ) );
echo $fail ? "$fail failed\n" : "All passed\n";
exit( $fail ? 1 : 0 );

<?php
// Pure tests for modules/records-dashboard/classes/record-editor.php (0.171.0): php scripts/test-record-editor.php
define( 'ABSPATH', __DIR__ . '/' );
$root = dirname( __DIR__ );
require $root . '/modules/custom-css/classes/css-sanitizer.php';
foreach ( [ 'schema', 'countries', 'conditions', 'style', 'field-style', 'settings', 'money', 'formula', 'address', 'account', 'uploads' ] as $c ) {
	require $root . '/modules/form-builder/classes/' . $c . '.php';
}
foreach ( [ 'sanitize_hex_color' => fn( $c ) => is_string( $c ) && preg_match( '/^#([A-Fa-f0-9]{3}){1,2}$/', $c ) ? $c : null ] as $fn => $body ) {
	if ( ! function_exists( $fn ) ) {
		eval( 'function ' . $fn . '( ...$a ) { return $GLOBALS["__fn_' . $fn . '"]( ...$a ); }' );
		$GLOBALS[ '__fn_' . $fn ] = $body;
	}
}
require $root . '/modules/records-dashboard/classes/field-input.php';
require $root . '/modules/records-dashboard/classes/record-editor.php';

use Refraction\Modules\FormBuilder\Classes\Schema as S;
use Refraction\Modules\RecordsDashboard\Classes\Record_Editor as E;

$pass = 0; $fail = 0;
function check( string $name, $got, $want ) {
	global $pass, $fail;
	if ( $got === $want ) { $pass++; return; }
	$fail++;
	echo "FAIL $name\n  got:  " . var_export( $got, true ) . "\n  want: " . var_export( $want, true ) . "\n";
}

$def = S::definition( [ 'label' => 'Cleans', 'fields' => [
	[ 'key' => 'customer', 'label' => 'Customer', 'type' => 'text', 'required' => true ],
	[ 'key' => 'size', 'label' => 'Home size', 'type' => 'select', 'options' => "small|Small flat|80\nlarge|Large house|150" ],
	[ 'key' => 'extras', 'label' => 'Extras', 'type' => 'checkbox', 'options' => "laundry|Laundry (per load)|24\noven|Oven|30",
		'option_extras' => [ [ 'choice' => 'laundry', 'qty' => 5 ] ] ],
	[ 'key' => 'total', 'label' => 'Total', 'type' => 'total', 'sum_keys' => 'size, extras' ],
] ] );
$rec = [ 'id' => 3, 'values' => [ 'customer' => 'Ann Lee', 'size' => 'large', 'extras' => [ 'laundry' ], 'total' => '174.00' ] ];

$r = E::apply( $def, $rec, [ 'customer' => 'Isla Ross' ] );
check( 'a changed answer is kept', $r['values']['customer'], 'Isla Ross' );
check( 'the other answers stay', [ $r['values']['size'], $r['values']['extras'] ], [ 'large', [ 'laundry' ] ] );
check( 'changed lists the field', $r['changed'], [ 'customer' ] );
check( 'no errors', $r['errors'], [] );

$r = E::apply( $def, $rec, [ 'size' => 'small', 'extras' => [ 'laundry', 'laundry', 'laundry' ] ] );
check( 'the Total follows the new answers', $r['values']['total'], '152.00' );
check( 'a choice picked 3 times stays 3 times', $r['values']['extras'], [ 'laundry', 'laundry', 'laundry' ] );

$r = E::apply( $def, $rec, [ 'customer' => '' ] );
check( 'a required answer left empty is an error by key', array_keys( $r['errors'] ), [ 'customer' ] );

$r = E::apply( $def, $rec, [ 'size' => 'castle' ] );
check( 'a choice the form does not have is an error', array_keys( $r['errors'] ), [ 'size' ] );

$r = E::apply( $def, $rec, [ 'total' => '1.00', 'nope' => 'x' ] );
check( 'a Total or an unknown key is not edited', [ $r['changed'], $r['values']['total'] ], [ [], '174.00' ] );

// A booking made with a code that has expired since keeps its discount when another answer changes.
$def2 = S::definition( [ 'label' => 'Cleans', 'fields' => [
	[ 'key' => 'customer', 'label' => 'Customer', 'type' => 'text' ],
	[ 'key' => 'size', 'label' => 'Home size', 'type' => 'select', 'options' => "small|Small flat|80\nlarge|Large house|150" ],
	[ 'key' => 'promo', 'label' => 'Promo', 'type' => 'promo', 'promo_codes' => [ [ 'code' => 'SAVE10', 'promo_kind' => 'percent', 'promo_value' => 10, 'promo_expires' => '2000-01-01' ] ] ],
	[ 'key' => 'total', 'label' => 'Total', 'type' => 'total', 'sum_keys' => 'size' ],
] ] );
$rec2 = [ 'id' => 4, 'values' => [ 'customer' => 'Ann', 'size' => 'large', 'promo' => 'SAVE10', 'total' => '135.00' ] ];
$r = E::apply( $def2, $rec2, [ 'customer' => 'Ann Lee' ] );
check( 'an expired code the booking used still takes its discount', $r['values']['total'], '135.00' );
$r = E::apply( $def2, $rec2, [ 'size' => 'small' ] );
check( 'and follows the new answers', $r['values']['total'], '72.00' );
$r = E::apply( $def2, $rec2, [ 'promo' => 'save10', 'customer' => 'Ann' ] );
check( 'the booking\'s own code sent back with the other inputs is kept', [ $r['errors'], $r['values']['total'] ], [ [], '135.00' ] );
$def3 = $def2;
$def3['fields'][2]['promo_codes'][] = [ 'code' => 'OLD5', 'kind' => 'percent', 'value' => 5.0, 'expires' => '2000-01-01', 'max_uses' => 0, 'min_total' => 0.0 ] + $def2['fields'][2]['promo_codes'][0];
$r = E::apply( $def3, $rec2, [ 'promo' => 'OLD5' ] );
check( 'another code that has expired is refused', array_keys( $r['errors'] ), [ 'promo' ] );

echo "record-editor: $pass passed, $fail failed\n";
exit( $fail ? 1 : 0 );

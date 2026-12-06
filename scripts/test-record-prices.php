<?php
// Pure tests for modules/records-dashboard/classes/record-prices.php (0.171.0): php scripts/test-record-prices.php
define( 'ABSPATH', __DIR__ . '/' );
$root = dirname( __DIR__ );
require $root . '/modules/custom-css/classes/css-sanitizer.php';
foreach ( [ 'schema', 'countries', 'conditions', 'style', 'field-style', 'settings', 'money', 'formula', 'address', 'account' ] as $c ) {
	require $root . '/modules/form-builder/classes/' . $c . '.php';
}
if ( ! function_exists( 'sanitize_hex_color' ) ) {
	function sanitize_hex_color( $c ) { return is_string( $c ) && preg_match( '/^#([A-Fa-f0-9]{3}){1,2}$/', $c ) ? $c : null; }
}
require $root . '/modules/records-dashboard/classes/record-prices.php';

use Refraction\Modules\FormBuilder\Classes\Schema as S;
use Refraction\Modules\RecordsDashboard\Classes\Record_Prices as P;

$pass = 0; $fail = 0;
function check( string $name, $got, $want ) {
	global $pass, $fail;
	if ( $got === $want ) { $pass++; return; }
	$fail++;
	echo "FAIL $name\n  got:  " . var_export( $got, true ) . "\n  want: " . var_export( $want, true ) . "\n";
}

$def = S::definition( [ 'label' => 'Cleans', 'fields' => [
	[ 'key' => 'size', 'label' => 'Home size', 'type' => 'select', 'options' => "small|Small flat|80\nlarge|Large house|150" ],
	[ 'key' => 'extras', 'label' => 'Extras', 'type' => 'checkbox', 'options' => "laundry|Laundry (per load)|24\noven|Oven|30\nfridge|Fridge",
		'option_extras' => [ [ 'choice' => 'laundry', 'qty' => 5, 'text' => 'Washed and folded' ], [ 'choice' => 'oven', 'badge' => 'Popular' ] ] ],
	[ 'key' => 'rooms', 'label' => 'Rooms', 'type' => 'number', 'unit_price' => 10 ],
	[ 'key' => 'note', 'label' => 'Note', 'type' => 'text' ],
	[ 'key' => 'promo', 'label' => 'Promo', 'type' => 'promo', 'promo_codes' => [ [ 'code' => 'SAVE10', 'promo_kind' => 'percent', 'promo_value' => 10, 'promo_expires' => '2000-01-01' ] ] ],
	[ 'key' => 'total', 'label' => 'Total', 'type' => 'total' ],
] ] );
$rec = [ 'id' => 5, 'values' => [ 'size' => 'large', 'extras' => [ 'laundry', 'laundry', 'laundry', 'oven' ], 'rooms' => '2', 'note' => 'Hi', 'promo' => 'save10', 'total' => '' ] ];

$extras = null;
foreach ( $def['fields'] as $f ) { if ( 'extras' === $f['key'] ) { $extras = $f; } }

$items = P::choices( $extras, $rec['values']['extras'] );
check( 'choices: one item per picked choice, in the form order', array_column( $items, 'value' ), [ 'laundry', 'oven' ] );
check( 'choices: how many times picked', array_column( $items, 'count' ), [ 3, 1 ] );
check( 'choices: price of one', array_column( $items, 'unit' ), [ 24.0, 30.0 ] );
check( 'choices: price of the line', array_column( $items, 'amount' ), [ 72.0, 30.0 ] );
check( 'choices: the label without the count', $items[0]['label'], 'Laundry (per load)' );
check( 'choices: description and badge come along', [ $items[0]['text'], $items[1]['badge'] ], [ 'Washed and folded', 'Popular' ] );
check( 'choices: a choice without a price has none', P::choices( $extras, [ 'fridge' ] )[0]['amount'], null );

$lines = P::lines( $def, $rec );
check( 'lines: priced answers only (no text, promo or total)', array_column( $lines, 'key' ), [ 'size', 'extras', 'extras', 'rooms' ] );
check( 'lines: a number with a price is that many times it', [ $lines[3]['count'], $lines[3]['unit'], $lines[3]['amount'] ], [ 2, 10.0, 20.0 ] );
check( 'lines: only the fields asked for', array_column( P::lines( $def, $rec, [ 'extras' ] ), 'value' ), [ 'laundry', 'oven' ] );
check( 'subtotal adds the lines', P::subtotal( $lines ), 272.0 );
check( 'discount: the code used, even after it expired, with its kind (0.172.0)', P::discount( $def, $rec, 272.0 ), [ 'code' => 'SAVE10', 'amount' => 27.2, 'kind' => 'percent', 'value' => 10.0 ] );
check( 'total: subtotal less the discount when no Total was stored', P::total( $def, $rec ), 244.8 );
$rec2 = $rec; $rec2['values']['total'] = '250.00';
check( 'total: the stored Total wins', P::total( $def, $rec2 ), 250.0 );
$rec3 = $rec; $rec3['values']['promo'] = 'NOPE';
check( 'discount: an unknown code takes nothing off', P::discount( $def, $rec3, 100.0 ), null );

// "Show the prices" off in the form (0.172.0): a Choice details price still shows, a bare option number does not.
$hidden = S::definition( [ 'label' => 'H', 'fields' => [
	[ 'key' => 'size', 'label' => 'Size', 'type' => 'select', 'choice_prices' => '', 'options' => "small|Small\nlarge|Large", 'option_extras' => [ [ 'choice' => 'large', 'price' => 90 ] ] ],
	[ 'key' => 'beds', 'label' => 'Beds', 'type' => 'select', 'choice_prices' => '', 'options' => "one|One|1\nthree|Three|3" ],
] ] );
check( 'hidden prices: a Choice details price still shows', P::choices( $hidden['fields'][0], 'large' )[0]['amount'], 90.0 );
check( 'hidden prices: a bare option number is not a price', P::choices( $hidden['fields'][1], 'three' )[0]['amount'], null );

echo "record-prices: $pass passed, $fail failed\n";
exit( $fail ? 1 : 0 );

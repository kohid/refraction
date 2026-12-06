<?php
// Record Status's own list of statuses (0.172.0): which statuses it shows, with which colors and icons, and which
// are added to the collection when the page is saved. Run on a test site:
// php /tmp/rsite-dl/wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/test-status-list.php
use Refraction\Modules\RecordsDashboard\Classes\Status_List;

$pass = 0;
$fail = 0;
$t = static function ( string $name, bool $ok, $got = '' ) use ( &$pass, &$fail ) {
	$ok ? $pass++ : $fail++;
	echo ( $ok ? 'ok    ' : 'FAIL  ' ) . $name . ( $ok ? '' : "\n      got: " . wp_json_encode( $got ) ) . "\n";
};

$collection = [
	[ 'key' => 'pending', 'label' => 'Pending', 'color' => 'warning' ],
	[ 'key' => 'confirmed', 'label' => 'Confirmed', 'color' => 'success' ],
];

// No rows: the collection's statuses, in its order and colors.
$shown = Status_List::shown( $collection, [] );
$t( 'no rows: the collection\'s statuses', [ 'pending', 'confirmed' ] === array_column( $shown, 'key' ), $shown );
$t( 'no rows: the collection\'s colors', '#b86e00' === $shown[0]['hex'], $shown );

$rows = [
	[ '_id' => 'a1', 'status_label' => 'confirmed', 'status_color' => 'primary' ],
	[ '_id' => 'b2', 'status_label' => 'In progress', 'status_color' => 'info', 'status_icon' => [ 'value' => 'fas fa-spinner', 'library' => 'fa-solid' ] ],
	[ '_id' => 'c3', 'status_label' => 'Cancelled', 'status_color' => 'custom' ],
	[ '_id' => 'd4', 'status_label' => '  ' ],
];
$shown = Status_List::shown( $collection, $rows );
$t( 'rows: shown in the rows\' order, a row matching a status by its name in any case', [ 'confirmed', 'in_progress', 'cancelled' ] === array_column( $shown, 'key' ), array_column( $shown, 'key' ) );
$t( 'a row keeps the collection\'s words for a status it has', 'Confirmed' === $shown[0]['label'], $shown[0] );
$t( 'a preset color chosen in the row wins over the collection\'s', '#3654d1' === $shown[0]['hex'], $shown[0] );
$t( 'a new status gets its preset color', '#1679b8' === $shown[1]['hex'] && 'In progress' === $shown[1]['label'], $shown[1] );
$t( 'a custom color is left to the row\'s CSS (no hex, the row\'s class)', '' === $shown[2]['hex'] && 'refraction-repeater-item-c3' === $shown[2]['class'], $shown[2] );
$t( 'the row\'s icon comes along', 'fas fa-spinner' === ( $shown[1]['icon']['value'] ?? '' ), $shown[1] );
$t( 'a row with no name is skipped', 3 === count( $shown ), count( $shown ) );

$merged = Status_List::merged( $collection, $rows );
$t( 'saved: new statuses are added after the collection\'s own', [ 'pending', 'confirmed', 'in_progress', 'cancelled' ] === array_column( $merged, 'key' ), $merged );
$t( 'saved: a new status keeps its preset color, a custom one is "secondary"', 'info' === $merged[2]['color'] && 'secondary' === $merged[3]['color'], $merged );
$t( 'saved: the collection\'s own statuses are not changed', $collection[1] === $merged[1], $merged[1] );
$t( 'saved: nothing new, nothing changed', $collection === Status_List::merged( $collection, [ [ '_id' => 'x', 'status_label' => 'PENDING' ] ] ) );

echo "\n{$pass} passed, {$fail} failed\n";

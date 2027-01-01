<?php
// Pure-logic tests for the Site Settings screen: php scripts/test-site-settings.php
define( 'ABSPATH', __DIR__ . '/' );
function esc_url_raw( $url ) { return preg_match( '/^(https?:)?\/\//', $url ) ? $url : ''; }
require dirname( __DIR__ ) . '/modules/site-settings/classes/values.php';
use Refraction\Modules\SiteSettings\Classes\Values as V;

$pass = 0; $fail = 0;
function t( $name, $ok ) { global $pass, $fail; $ok ? ++$pass : ++$fail; echo ( $ok ? 'ok    ' : 'FAIL  ' ) . $name . "\n"; }

$color = [ 'type' => 'color' ];
t( 'color: hex, rgba and empty are kept', '#3674B5' === V::clean( $color, '#3674B5' ) && 'rgba(0, 0, 0, 0.5)' === V::clean( $color, 'rgba(0, 0, 0, 0.5)' ) && '' === V::clean( $color, '' ) );
t( 'color: anything else is refused', null === V::clean( $color, 'red;}body{display:none' ) && null === V::clean( $color, [ 'a' ] ) );
$sl = [ 'type' => 'slider', 'size_units' => [ 'px', 'em', 'custom' ] ];
t( 'slider: a number and a unit it has', [ 'unit' => 'px', 'size' => 24, 'sizes' => [] ] === V::clean( $sl, [ 'unit' => 'px', 'size' => '24' ] ) );
t( 'slider: another unit is refused, custom takes an expression but no end of rule', null === V::clean( $sl, [ 'unit' => 'vh', 'size' => 2 ] ) && 'clamp(1rem, 2vw, 3rem)' === V::clean( $sl, [ 'unit' => 'custom', 'size' => 'clamp(1rem, 2vw, 3rem)' ] )['size'] && null === V::clean( $sl, [ 'unit' => 'custom', 'size' => '1px;color:red' ] ) );
t( 'dimensions: four sides, text kept as the editor keeps it', [ 'unit' => 'px', 'top' => '4', 'right' => '', 'bottom' => '4', 'left' => '', 'isLinked' => false ] === V::clean( [ 'type' => 'dimensions', 'size_units' => [ 'px' ] ], [ 'unit' => 'px', 'top' => 4, 'bottom' => '4', 'isLinked' => false, 'x' => 1 ] ) );
t( 'gaps: column and row', [ 'unit' => 'px', 'column' => '20', 'row' => '10', 'isLinked' => false, 'size' => 20 ] === V::clean( [ 'type' => 'gaps', 'size_units' => [ 'px' ] ], [ 'unit' => 'px', 'column' => '20', 'row' => '10', 'isLinked' => false ] ) );
$sel = [ 'type' => 'select', 'options' => [ '' => 'Default', '100' => 'Thin', 'bold' => 'Bold' ] ];
t( 'select: one of its choices only', '100' === V::clean( $sel, '100' ) && '' === V::clean( $sel, '' ) && null === V::clean( $sel, 'x' ) );
t( 'select with several: known ones, and the locked ones stay', [ 'a', 'c' ] === V::clean( [ 'type' => 'select2', 'multiple' => true, 'options' => [ 'a' => 1, 'b' => 2, 'c' => 3 ], 'lockedOptions' => [ 'a' ] ], [ 'c', 'zz' ] ) );
t( 'switch: on is its own value', 'yes' === V::clean( [ 'type' => 'switcher', 'return_value' => 'yes' ], 'yes' ) && '' === V::clean( [ 'type' => 'switcher', 'return_value' => 'yes' ], '' ) && null === V::clean( [ 'type' => 'switcher', 'return_value' => 'yes' ], 'maybe' ) );
t( 'number', 5 === V::clean( [ 'type' => 'number' ], '5' ) && '' === V::clean( [ 'type' => 'number' ], '' ) && null === V::clean( [ 'type' => 'number' ], 'five' ) );
t( 'font: a name, nothing that ends the quotes', 'Roboto Slab' === V::clean( [ 'type' => 'font' ], 'Roboto Slab' ) && null === V::clean( [ 'type' => 'font' ], 'a";}' ) );
t( 'picture: id and address', [ 'id' => 7, 'url' => 'https://x.test/a.png', 'size' => '' ] === V::clean( [ 'type' => 'media' ], [ 'id' => '7', 'url' => 'https://x.test/a.png' ] ) && '' === V::clean( [ 'type' => 'media' ], [ 'id' => '', 'url' => 'javascript:x' ] )['url'] );
t( 'shadow: numbers and a color', [ 'horizontal' => 0, 'vertical' => 4, 'blur' => 10, 'spread' => 0, 'color' => '#000000' ] === V::clean( [ 'type' => 'box_shadow' ], [ 'horizontal' => 0, 'vertical' => '4', 'blur' => 10, 'spread' => 0, 'color' => '#000000' ] ) && null === V::clean( [ 'type' => 'text_shadow' ], [ 'horizontal' => 'x' ] ) );
t( 'headings, notes and hidden settings take nothing', null === V::clean( [ 'type' => 'heading' ], 'x' ) && null === V::clean( [ 'type' => 'hidden' ], 'x' ) && null === V::clean( [ 'type' => 'made_up' ], 'x' ) );
$rep = [ 'type' => 'global-style-repeater', 'fields' => [ 'title' => [ 'type' => 'text' ], 'color' => [ 'type' => 'color' ] ] ];
$rows = V::clean( $rep, [ [ '_id' => 'a1b2c3d', 'title' => 'Sky', 'color' => '#0af', 'evil' => 1 ], [ 'title' => 'New', 'color' => 'bad' ] ] );
t( 'list: known fields, and a new row gets an id', [ '_id' => 'a1b2c3d', 'title' => 'Sky', 'color' => '#0af' ] === $rows[0] && 1 === preg_match( '/^[a-f0-9]{7}$/', $rows[1]['_id'] ) && ! isset( $rows[1]['color'] ) );
$sys = $rep + [ 'item_actions' => [ 'add' => false, 'remove' => false ] ];
$now = [ [ '_id' => 'primary', 'title' => 'Primary', 'color' => '#111' ], [ '_id' => 'text', 'title' => 'Text', 'color' => '#222' ] ];
t( 'list of fixed rows: none lost, none added', [ [ '_id' => 'primary', 'title' => 'Main', 'color' => '#333' ], $now[1] ] === V::clean( $sys, [ [ '_id' => 'primary', 'title' => 'Main', 'color' => '#333' ], [ '_id' => 'zzz', 'color' => '#444' ] ], $now ) );
t( 'two rows never share an id', 2 === count( array_unique( array_column( V::clean( $rep, [ [ '_id' => 'x1' ], [ '_id' => 'x1' ] ] ), '_id' ) ) ) );

$controls = [ 'a' => [ 'type' => 'text', 'default' => 'x' ], 'w' => $sl + [ 'is_responsive' => true ], 'c' => $color, 't' => [ 'type' => 'popover_toggle', 'groupType' => 'typography', 'return_value' => 'custom' ] ];
[ $out, $bad ] = V::apply( [ 'kept' => 1, 'a' => 'old', 'c' => '#111111' ], [ 'w_tablet' => [ 'unit' => 'px', 'size' => 3 ], 'w_watch' => [ 'unit' => 'px', 'size' => 3 ], 'a' => null, 'nope' => 1 ], [ 'c' => 'globals/colors?id=primary', 't' => 'globals/typography?id=zzz' ], $controls, [ 'tablet', 'mobile' ], [ 'globals/colors?id=primary' ] );
t( 'changes: others stay, one put back to its default goes, a screen size that exists is taken', 1 === $out['kept'] && ! isset( $out['a'] ) && 3 === $out['w_tablet']['size'] );
t( 'changes: unknown settings, sizes and globals are named', [ 'w_watch', 'nope', 't' ] === $bad );
t( 'changes: a global goes in beside its value, and out again', 'globals/colors?id=primary' === $out['__globals__']['c'] && ! isset( V::apply( $out, [], [ 'c' => null ], $controls, [], [] )[0]['__globals__'] ) );

echo "site-settings: $pass passed, $fail failed\n";
exit( $fail ? 1 : 0 );

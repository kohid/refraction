<?php
// Pure test of Header_Scroll: php scripts/test-header-scroll.php
define( 'ABSPATH', __DIR__ );
require __DIR__ . '/../modules/theme-builder/classes/header-scroll.php';

use Refraction\Modules\ThemeBuilder\Classes\Header_Scroll as H;

$failed = 0;
$is = function ( $name, $got, $want ) use ( &$failed ) {
	$ok = $got === $want;
	$failed += $ok ? 0 : 1;
	echo ( $ok ? 'ok    ' : 'FAIL  ' ) . $name . ( $ok ? '' : ' -- ' . json_encode( [ $got, $want ] ) ) . "\n";
};
$plain = [ 'at' => 0, 'until' => 0, 'hide' => '', 'hideAt' => 0, 'back' => 'up' ];

$is( 'nothing saved: not styled', H::is_styled( [] ), false );
$is( 'defaults saved: not styled', H::is_styled( [ 'rf_header_position' => 'default', 'rf_header_hide' => '', 'title' => 'x' ] ), false );
$is( 'a color: styled', H::is_styled( [ 'rf_header_top_color' => '#fff' ] ), true );
$is( 'default: not pinned', H::is_pinned( [ 'rf_header_position' => 'default' ] ), false );
$is( 'absolute: not pinned', H::is_pinned( [ 'rf_header_position' => 'absolute' ] ), false );
$is( 'fixed: pinned', H::is_pinned( [ 'rf_header_position' => 'fixed' ] ), true );
$is( 'sticky on phones only: pinned', H::is_pinned( [ 'rf_header_position' => 'default', 'rf_header_position_mobile' => 'sticky' ] ), true );
$is( 'empty: plain', H::config( [] ), $plain );
$is( 'all read', H::config( [ 'rf_header_scroll_at' => '120', 'rf_header_hide' => 'fade', 'rf_header_hide_at' => 300, 'rf_header_back' => 'drop' ] ), [ 'at' => 120, 'until' => 120, 'hide' => 'fade', 'hideAt' => 300, 'back' => 'drop' ] );
$is( 'unknown and wild values', H::config( [ 'rf_header_scroll_at' => -5, 'rf_header_hide' => 'x"y', 'rf_header_hide_at' => 'abc', 'rf_header_back' => [] ] ), $plain );
$is( 'too far', H::config( [ 'rf_header_scroll_at' => 99999 ] )['at'], 5000 );
$is( 'back to the top look: its own place', H::config( [ 'rf_header_scroll_at' => 120, 'rf_header_scroll_back' => '0' ] )['until'], 0 );
$is( 'never further than where it changes', H::config( [ 'rf_header_scroll_at' => 120, 'rf_header_scroll_back' => 400 ] )['until'], 120 );
$is( 'empty: the same place both ways', H::config( [ 'rf_header_scroll_at' => 120, 'rf_header_scroll_back' => '' ] )['until'], 120 );
$is( 'a container with its own look', H::has_rows( '[{"settings":{"rf_onscroll_top_color":"#fff"}}]' ), true );
$is( 'a container without', H::has_rows( '[{"settings":{"padding":{}}}]' ), false );

$is( 'container: nothing of its own', H::row( [ 'rf_onscroll_at' => '', 'rf_onscroll_hide' => '', 'rf_onscroll_back' => 'up' ] ), null );
$is( 'container: its own offset, the rest from the header', H::row( [ 'rf_onscroll_at' => '0' ] ), [ 'at' => 0, 'until' => null, 'hide' => '', 'hideAt' => 0, 'back' => 'up' ] );
$is( 'container: hides, only near the top', H::row( [ 'rf_onscroll_hide' => 'slide', 'rf_onscroll_hide_at' => 80, 'rf_onscroll_back' => 'top' ] ), [ 'at' => null, 'until' => null, 'hide' => 'slide', 'hideAt' => 80, 'back' => 'top' ] );
$is( 'container: unknown values', H::row( [ 'rf_onscroll_at' => [], 'rf_onscroll_until' => 'x', 'rf_onscroll_hide' => 'x"y' ] ), null );
$is( 'container: too far, and drop is only for the header', H::row( [ 'rf_onscroll_at' => 99999, 'rf_onscroll_back' => 'drop' ] ), [ 'at' => 5000, 'until' => null, 'hide' => '', 'hideAt' => 0, 'back' => 'up' ] );

echo $failed ? "\n$failed failed\n" : "\nAll passed\n";
exit( $failed ? 1 : 0 );

<?php
/**
 * Standalone test of the Blog Posts / Blog Archive layout rules (Blog_Layout, no WordPress).
 *
 * Run: php scripts/test-blog-layout.php
 * Exit code 1 on any failure.
 */

define( 'ABSPATH', __DIR__ . '/' );
require dirname( __DIR__ ) . '/modules/loop-builder/classes/blog-layout.php';

use Refraction\Modules\LoopBuilder\Classes\Blog_Layout;

$failures = 0;
$check = static function ( string $name, $got, $want ) use ( &$failures ): void {
	$ok = $got === $want;
	$failures += $ok ? 0 : 1;
	echo ( $ok ? 'ok    ' : 'FAIL  ' ) . $name . ( $ok ? '' : ' -- got ' . json_encode( $got ) . ', want ' . json_encode( $want ) ) . "\n";
};
$roles = static fn( string $layout, int $count, int $page = 1, bool $append = false, int $side = 4 ): array => array_map( static fn( $i ) => Blog_Layout::role( $layout, $i, $count, $page, $append, $side ), range( 0, $count - 1 ) );

$check( 'cards: every post is the same', $roles( 'cards', 3 ), [ 'card', 'card', 'card' ] );
$check( 'lead: one large, four beside it, the rest below', $roles( 'lead', 7 ), [ 'lead', 'side', 'side', 'side', 'side', 'card', 'card' ] );
$check( 'lead: fewer posts than places', $roles( 'lead', 3 ), [ 'lead', 'side', 'side' ] );
$check( 'lead: posts added by Load more are plain cards', $roles( 'lead', 3, 2, true ), [ 'card', 'card', 'card' ] );
$check( 'lead: a numbered page has its own lead story', $roles( 'lead', 2, 2, false ), [ 'lead', 'side' ] );
$check( 'lead: rows the large story covers', [ Blog_Layout::side_count( 9, 4 ), Blog_Layout::side_count( 3, 4 ), Blog_Layout::side_count( 1, 4 ) ], [ 4, 2, 0 ] );

// Mosaic: every page fills its rows of 4 (wide screen) and of 2 (tablet), with no hole at the end.
foreach ( range( 1, 24 ) as $count ) {
	foreach ( [ 4, 2 ] as $columns ) {
		$grid = [];
		$put = static function ( int $w, int $h ) use ( &$grid, $columns ): void {
			// The browser's own rule for `grid-auto-flow: dense`: the first place it fits.
			for ( $y = 0;; $y++ ) {
				for ( $x = 0; $x + $w <= $columns; $x++ ) {
					$free = true;
					for ( $a = 0; $a < $w; $a++ ) {
						for ( $b = 0; $b < $h; $b++ ) {
							$free = $free && empty( $grid[ $y + $b ][ $x + $a ] );
						}
					}
					if ( $free ) {
						for ( $a = 0; $a < $w; $a++ ) {
							for ( $b = 0; $b < $h; $b++ ) {
								$grid[ $y + $b ][ $x + $a ] = true;
							}
						}
						return;
					}
				}
			}
		};
		foreach ( range( 0, $count - 1 ) as $i ) {
			[ $w, $h ] = Blog_Layout::tile( $i, $count );
			$put( min( $w, $columns ), $h );
		}
		$holes = array_sum( array_map( static fn( $row ) => $columns - count( $row ), $grid ) );
		if ( $holes ) {
			$check( "mosaic of $count in $columns columns has no hole", $holes, 0 );
		}
	}
}
$check( 'mosaic: the first tile is the large one', Blog_Layout::tile( 0, 8 ), [ 2, 2 ] );

$check( 'headlines: no excerpt and no button', [ Blog_Layout::shows( 'index', 'card', 'excerpt' ), Blog_Layout::shows( 'index', 'card', 'button' ) ], [ false, false ] );
$check( 'the small posts beside the lead story have no excerpt', Blog_Layout::shows( 'lead', 'side', 'excerpt' ), false );
$check( 'cards show their excerpt', Blog_Layout::shows( 'cards', 'card', 'excerpt' ), true );

$check( 'reading time: 1 minute at least', Blog_Layout::reading_minutes( 'Three words here' ), 1 );
$check( 'reading time: 450 words at 200 a minute', Blog_Layout::reading_minutes( str_repeat( 'word ', 450 ) ), 3 );
$check( 'reading time: markup and shortcodes are not words', Blog_Layout::reading_minutes( '<p class="a b c d">' . str_repeat( 'w ', 200 ) . '</p>[gallery ids="1,2,3"]' ), 1 );

$check( 'an unknown order is no order', Blog_Layout::sort_args( 'drop table' ), [] );
$check( 'A to Z', Blog_Layout::sort_args( 'title' ), [ 'orderby' => 'title', 'order' => 'ASC' ] );
$check( 'an unknown layout is Cards', Blog_Layout::clean( 'nope' ), 'cards' );

echo $failures ? "\n$failures failed\n" : "\nall passed\n";
exit( $failures ? 1 : 0 );

<?php
// The order of the @media blocks in a page's CSS file (Refraction\Stylesheet): whatever order the rules were
// added in, a bigger screen's max-width block must come before a smaller one's, or the Tablet value overrides
// every smaller breakpoint (Mobile Landscape at 820 lost to Tablet at 1024 on a real page). Run on a test site:
// php /tmp/rsite-dl/wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/test-stylesheet-order.php
use Refraction\Plugin;
use Refraction\Stylesheet;

$pass = 0;
$fail = 0;
$t = static function ( string $name, bool $ok, $got = '' ) use ( &$pass, &$fail ) {
	$ok ? $pass++ : $fail++;
	echo ( $ok ? 'ok    ' : 'FAIL  ' ) . $name . ( $ok ? '' : "\n      got: " . wp_json_encode( $got ) ) . "\n";
};

$devices = [];
foreach ( Plugin::$instance->breakpoints->get_active_breakpoints() as $name => $bp ) {
	$devices[ $name ] = $bp->get_value();
}
$max_devices = array_keys( array_filter( $devices, static function ( $v ) {
	return $v < 2000;
} ) );

$queries = [ null, [ 'min' => 'mobile' ], [ 'max' => 'tablet', 'min' => 'mobile' ] ];
foreach ( $max_devices as $d ) {
	$queries[] = [ 'max' => $d ];
}

$media_order = static function ( array $order ) use ( $devices ) {
	$s = new Stylesheet();
	foreach ( $devices as $n => $v ) {
		$s->add_device( $n, $v );
	}
	foreach ( $order as $i => $q ) {
		$s->add_rules( '.r' . $i, [ 'color' => 'red' ], $q );
	}
	preg_match_all( '/@media\(max-width:(\d+)px\)\{/', (string) $s, $m );
	return array_map( 'intval', $m[1] );
};

$bad = null;
mt_srand( 7 );
for ( $round = 0; $round < 300 && ! $bad; $round++ ) {
	$order = $queries;
	for ( $i = count( $order ) - 1; $i > 0; $i-- ) {
		$j = mt_rand( 0, $i );
		[ $order[ $i ], $order[ $j ] ] = [ $order[ $j ], $order[ $i ] ];
	}
	$got = $media_order( $order );
	$want = $got;
	rsort( $want );
	if ( $got !== $want || count( $got ) !== count( $max_devices ) ) {
		$bad = [ 'added' => $order, 'media' => $got ];
	}
}
$t( 'max-width blocks run from the biggest screen to the smallest, whatever order rules were added in', ! $bad, $bad );

// The exact order seen on a page: Mobile Landscape first, then a min-width rule, then Tablet.
$got = $media_order( [ [ 'max' => 'mobile_extra' ], [ 'min' => 'mobile' ], [ 'max' => 'tablet', 'min' => 'mobile' ], [ 'max' => 'tablet' ], [ 'max' => 'mobile' ] ] );
$t( 'Mobile Landscape added before Tablet still prints after it', [ 1024, 820, 768 ] === array_values( array_intersect( $got, [ 1024, 820, 768 ] ) ), $got );

echo "\n$pass passed, $fail failed\n";
exit( $fail ? 1 : 0 );

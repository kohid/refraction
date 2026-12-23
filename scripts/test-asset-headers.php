<?php
/**
 * The caching rules for Refraction's own files are put in place only when the server still answers with them.
 *
 * Usage (a site with Refraction): wp --path=SITE/wordpress --allow-root eval-file scripts/test-asset-headers.php
 */
use Refraction\Core\Files\Asset_Headers;

$fail = 0;
$check = function ( $name, $pass ) use ( &$fail ) {
	$fail += $pass ? 0 : 1;
	echo ( $pass ? 'ok    ' : 'FAIL  ' ) . $name . "\n";
};
$dir = trailingslashit( get_temp_dir() ) . 'rf-asset-headers-' . uniqid() . '/';
mkdir( $dir . 'assets', 0777, true );
copy( REFRACTION_PATH . Asset_Headers::RULES, $dir . Asset_Headers::RULES );
$code = 500;
add_filter( 'pre_http_request', function () use ( &$code ) {
	return $code ? [ 'headers' => [], 'body' => '', 'response' => [ 'code' => $code, 'message' => '' ], 'cookies' => [] ] : new WP_Error( 'http', 'no loopback' );
} );
foreach ( [ 500, 0 ] as $code ) {
	$check( $code ? 'a server that refuses them: taken away' : 'a site that cannot ask itself: taken away', ! Asset_Headers::install( $dir, 'http://x/' ) && ! file_exists( $dir . Asset_Headers::TARGET ) );
}
$code = 200;
$check( 'a server that takes them: they stay', Asset_Headers::install( $dir, 'http://x/' ) && file_exists( $dir . Asset_Headers::TARGET ) );
file_put_contents( $dir . Asset_Headers::TARGET, 'mine' );
$check( 'one already there is left alone', ! Asset_Headers::install( $dir, 'http://x/' ) && 'mine' === file_get_contents( $dir . Asset_Headers::TARGET ) );
$is_apache = $GLOBALS['is_apache'];
$GLOBALS['is_apache'] = false;
wp_set_current_user( 1 );
delete_option( Asset_Headers::OPTION );
Asset_Headers::maybe_install();
$check( 'not Apache: nothing is done', false === get_option( Asset_Headers::OPTION ) );
$GLOBALS['is_apache'] = $is_apache;
unlink( $dir . Asset_Headers::TARGET );
unlink( $dir . Asset_Headers::RULES );
rmdir( $dir . 'assets' );
rmdir( $dir );
echo $fail ? "$fail failed\n" : "All passed\n";
exit( $fail ? 1 : 0 );

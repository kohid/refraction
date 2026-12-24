<?php
// Pure tests for modules/image-optimizer/classes/pure-image-swap.php. Run: php scripts/test-library-images.php
define( 'ABSPATH', __DIR__ . '/' );
require __DIR__ . '/../modules/image-optimizer/classes/pure-image-swap.php';

use Refraction\Modules\ImageOptimizer\Classes\Pure_Image_Swap as P;

$pass = 0;
$fail = 0;
function check( string $name, $got, $want ) {
	global $pass, $fail;
	if ( $got === $want ) {
		$pass++;
		return;
	}
	$fail++;
	echo "FAIL $name\n  got:  " . var_export( $got, true ) . "\n  want: " . var_export( $want, true ) . "\n";
}

$base = 'https://a.test/wp-content/uploads';
$lighter = static fn( string $url ): string => false !== strpos( $url, 'big' ) ? $url . '.rf.webp' : $url;

check( 'css url', P::css( ".a{background-image:url(\"$base/big.png\");}", $lighter ), ".a{background-image:url(\"$base/big.png.rf.webp\");}" );
check( 'css url without quotes', P::css( "url( $base/big.jpg )", $lighter ), "url( $base/big.jpg.rf.webp )" );
check( 'css without a lighter copy', P::css( "url($base/small.png)", $lighter ), "url($base/small.png)" );
check( 'css twice', P::css( "url($base/big.png),url('$base/big2.jpeg')", $lighter ), "url($base/big.png.rf.webp),url('$base/big2.jpeg.rf.webp')" );
check( 'css svg and data left alone', P::css( 'url(big.svg) url(data:image/png;base64,big.png=)', $lighter ), 'url(big.svg) url(data:image/png;base64,big.png=)' );
check( 'not swapped twice', P::css( "url($base/big.png.rf.webp)", $lighter ), "url($base/big.png.rf.webp)" );

check( 'img src and srcset', P::html( "<img src=\"$base/big.jpg\" srcset=\"$base/big-300x200.jpg 300w, $base/small.jpg 600w\" alt=\"big.jpg\">", $lighter ), "<img src=\"$base/big.jpg.rf.webp\" srcset=\"$base/big-300x200.jpg.rf.webp 300w, $base/small.jpg 600w\" alt=\"big.jpg\">" );
check( 'lazy src', P::html( "<img data-src='$base/big.jpg'>", $lighter ), "<img data-src='$base/big.jpg.rf.webp'>" );
check( 'a link to the picture keeps the original', P::html( "<a href=\"$base/big.jpg\">big</a>", $lighter ), "<a href=\"$base/big.jpg\">big</a>" );
check( 'style attribute', P::html( "<div style=\"background:url($base/big.jpg)\">", $lighter ), "<div style=\"background:url($base/big.jpg.rf.webp)\">" );
check( 'style attribute with entities', P::html( "<div style=\"background:url(&quot;$base/big.jpg&quot;)\">", $lighter ), "<div style=\"background:url(&quot;$base/big.jpg.rf.webp&quot;)\">" );
check( 'plain text about a picture', P::html( "<p>$base/big.jpg</p>", $lighter ), "<p>$base/big.jpg</p>" );
check( 'picture source', P::html( "<source srcset=\"$base/big.png\">", $lighter ), "<source srcset=\"$base/big.png.rf.webp\">" );

check( 'path of an upload', P::path( "$base/2026/big.png", $base, '/up' ), '/up/2026/big.png' );
check( 'the other scheme', P::path( 'http://a.test/wp-content/uploads/big.png', $base, '/up' ), '/up/big.png' );
check( 'no scheme', P::path( '//a.test/wp-content/uploads/big.png', $base, '/up' ), '/up/big.png' );
check( 'root relative', P::path( '/wp-content/uploads/big.png', $base, '/up' ), '/up/big.png' );
check( 'encoded name', P::path( "$base/caf%C3%A9.png", $base, '/up' ), '/up/café.png' );
check( 'another site', P::path( 'https://b.test/wp-content/uploads/big.png', $base, '/up' ), '' );
check( 'a theme picture', P::path( 'https://a.test/wp-content/themes/x/big.png', $base, '/up' ), '' );
check( 'climbing out', P::path( "$base/../../big.png", $base, '/up' ), '' );
check( 'climbing out, encoded', P::path( "$base/%2e%2e/big.png", $base, '/up' ), '' );

check( 'files of an attachment, each once', P::files( '2026/09/big.png', [ 'sizes' => [ 'a' => [ 'file' => 'big-300x200.png' ], 'b' => [ 'file' => 'big-300x200.png' ], 'c' => [ 'file' => 'big-1.webp' ] ] ] ), [ 'big.png', 'big-300x200.png' ] );
check( 'no sizes', P::files( 'big.jpeg', [] ), [ 'big.jpeg' ] );
check( 'a gif', P::files( 'big.gif', [] ), [] );

echo "$pass passed, $fail failed\n";
exit( $fail ? 1 : 0 );

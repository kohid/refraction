<?php
namespace Refraction\Modules\ImageOptimizer\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Pure logic of the library's lighter copies (no WordPress calls, so scripts/test-library-images.php runs it on its own):
 * where picture addresses stand in a page's CSS and HTML, which file an address is, and which files an attachment has.
 */
class Pure_Image_Swap {

	/** What a lighter copy is called: "photo.jpg" gets "photo.jpg.rf.webp" beside it (other plugins use ".jpg.webp"). */
	const SUFFIX = '.rf.webp';

	const QUOTE = '(?:"|\'|&quot;|&\#0?39;|&apos;)?';

	/** @param callable $lighter The address of a picture's lighter copy, or the same address when it has none. */
	public static function css( string $css, callable $lighter ): string {
		$done = preg_replace_callback(
			'#(\burl\(\s*' . self::QUOTE . ')([^"\'()\s&<>]+\.(?:jpe?g|png))(' . self::QUOTE . '\s*\))#i',
			static fn( array $m ): string => $m[1] . $lighter( $m[2] ) . $m[3],
			$css
		);

		return is_string( $done ) ? $done : $css;
	}

	/** In HTML: pictures (src, srcset, and their lazy-load twins) and backgrounds. Links keep the original. */
	public static function html( string $html, callable $lighter ): string {
		$done = preg_replace_callback(
			'#<(?:img|source)\b[^>]*>#i',
			static fn( array $tag ): string => (string) preg_replace_callback(
				'#(\s(?:data-(?:lazy-)?)?src(?:set)?=)(["\'])(.*?)\2#is',
				static fn( array $m ): string => $m[1] . $m[2] . preg_replace_callback(
					'#[^\s,]+\.(?:jpe?g|png)(?=[\s,]|$)#i',
					static fn( array $url ): string => $lighter( $url[0] ),
					$m[3]
				) . $m[2],
				$tag[0]
			),
			$html
		);

		return self::css( is_string( $done ) ? $done : $html, $lighter );
	}

	/** The file behind an uploads address ('' when it is not one). */
	public static function path( string $url, string $base_url, string $base_dir ): string {
		$base = (string) preg_replace( '#^https?:#i', '', $base_url );
		$url = (string) preg_replace( '#^https?:#i', '', $url );

		if ( 0 === strpos( $url, '/' ) && 0 !== strpos( $url, '//' ) ) {
			$base = (string) preg_replace( '#^//[^/]+#', '', $base );
		}

		if ( '' === $base || 0 !== strpos( $url, $base . '/' ) ) {
			return '';
		}

		$file = rawurldecode( substr( $url, strlen( $base ) ) );

		return false === strpos( $file, '..' ) && false === strpos( $file, "\0" ) ? $base_dir . $file : '';
	}

	/** The JPG and PNG files of an attachment (the picture and its sizes), by name. */
	public static function files( string $file, array $metadata ): array {
		$names = [ basename( $file ) ];

		foreach ( (array) ( $metadata['sizes'] ?? [] ) as $size ) {
			$names[] = basename( (string) ( $size['file'] ?? '' ) );
		}

		return array_values( array_unique( array_filter( $names, static fn( string $name ): bool => 1 === preg_match( '/\.(jpe?g|png)$/i', $name ) ) ) );
	}
}

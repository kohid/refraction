<?php
namespace Refraction\Core\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * One icon's drawing out of a built icon file ({"bodies":{"name":"<path …/>",…}}, the same file the editor loads), found
 * in the text instead of decoding the thousands of icons in it.
 */
class Svg_Icon_Bodies {

	/** @var array<string,string> The files read in this request. */
	private static $files = [];

	/** @var array<string,string> The icons found in this request. */
	private static $found = [];

	public static function get( string $file, string $name ): string {
		$key = $file . '|' . $name;

		if ( ! isset( self::$found[ $key ] ) ) {
			if ( ! isset( self::$files[ $file ] ) ) {
				self::$files[ $file ] = is_readable( $file ) ? (string) file_get_contents( $file ) : ''; // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- the plugin's own file.
			}

			self::$found[ $key ] = self::find( self::$files[ $file ], $name );
		}

		return self::$found[ $key ];
	}

	/** A quote inside a drawing is escaped (\"), so "name":" is only ever an icon's own key. */
	public static function find( string $json, string $name ): string {
		$key = '"' . $name . '":"';
		$at = strpos( $json, $key );

		if ( '' === $name || false === $at ) {
			return '';
		}

		$start = $at + strlen( $key ) - 1;
		$end = $start + 1;

		do {
			$end = strpos( $json, '"', $end );

			if ( false === $end ) {
				return '';
			}

			// Escaped when an odd number of backslashes stands before it.
			$slashes = 0;
			while ( '\\' === $json[ $end - 1 - $slashes ] ) {
				$slashes++;
			}

			$end++;
		} while ( 1 === $slashes % 2 );

		$body = json_decode( substr( $json, $start, $end - $start ) );

		return is_string( $body ) ? $body : '';
	}
}

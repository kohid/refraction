<?php
namespace Refraction\Modules\UserProfile\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Code 128 (set B: letters and digits), the barcode shop and gym scanners read, drawn as SVG on this site. */
class Barcode {

	/** The widths of each sign's three bars and three spaces, by its number; 103 to 105 start, 106 stops. */
	const SIGNS = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112';

	/** The widths of the whole code, bars and spaces in turn, starting with a bar. */
	public static function widths( string $text ): string {
		$signs = explode( ' ', self::SIGNS );
		$text = substr( (string) preg_replace( '/[^ -~]/', '', $text ), 0, 30 );
		$sum = 104;
		$widths = $signs[104];

		foreach ( str_split( $text ) as $place => $letter ) {
			$number = ord( $letter ) - 32;
			$sum += $number * ( $place + 1 );
			$widths .= $signs[ $number ];
		}

		return $widths . $signs[ $sum % 103 ] . $signs[106];
	}

	public static function svg( string $text ): string {
		if ( '' === $text ) {
			return '';
		}

		$x = 10;
		$path = '';

		foreach ( str_split( self::widths( $text ) ) as $i => $width ) {
			if ( 0 === $i % 2 ) {
				$path .= 'M' . $x . ' 0h' . $width . 'v40h-' . $width . 'z';
			}

			$x += (int) $width;
		}

		// Black on white with a quiet edge: scanners need both, whatever the card's colors.
		return '<svg class="rf-pf-card__code" viewBox="0 -6 ' . ( $x + 10 ) . ' 52" preserveAspectRatio="none" role="img" aria-label="' . esc_attr__( 'Barcode of the member number', 'refraction' ) . '"><rect y="-6" width="100%" height="52" fill="#fff"/><path d="' . $path . '" fill="#000"/></svg>';
	}
}

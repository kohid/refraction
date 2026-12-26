<?php
namespace Refraction\Core\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The Refraction logo as inline SVG, in the color of the text around it, so it reads on any theme, dark or light.
 *
 * The paths are written by scripts/build-brand.py: change the drawing there, not here.
 */
class Brand {

	const SMALL_MARK = 'M1.6 227.9L128 300.7L254.4 227.9L254.4 73.7L128 -0.8L1.6 73.7ZM238.4 82.9L238.4 192.2L149.1 30.2ZM17.6 82.9L106.9 30.2L17.6 192.2ZM226.2 203.2L191 184L128 64.1L65 184L29.8 203.2L128 25.1ZM174.3 186.7L128 212L81.7 186.7L128 98.5ZM185 199L230 223.5L136 277.7L136 225.8ZM120 225.8L120 277.7L26 223.5L71 199Z';

	const LINES = [ 'M128 8.5L246.4 78.3L246.4 223.3L128 291.5L9.6 223.3L9.6 78.3Z', 'M128 8.5L9.6 223.3', 'M128 8.5L246.4 223.3', 'M128 8.5L128 81.3', 'M71 189.9L128 81.3L185 189.9', 'M9.6 78.3L65.6 121.7', 'M246.4 78.3L190.4 121.7', 'M9.6 223.3L71 189.9L128 221.1L185 189.9L246.4 223.3', 'M71 189.9L128 291.5', 'M128 291.5L185 189.9', 'M128 221.1L128 291.5' ];

	const LIGHT = [ 'M128 8.5L9.6 78.3L9.6 223.3L128 291.5', 'M128 8.5L9.6 223.3L71 189.9L128 291.5', 'M128 8.5L128 81.3L71 189.9L128 221.1', 'M128 8.5L128 81.3L185 189.9L128 221.1', 'M128 8.5L246.4 223.3L185 189.9L128 291.5', 'M128 8.5L246.4 78.3L246.4 223.3L128 291.5' ];

	const WORD = [ 'M14 164V14H56A42 42 0 0 1 56 98H14M60 98L102 164', 'M144 116H248A52 52 0 1 0 234 152', 'M290 164V48A34 34 0 0 1 324 14M290 68H326', 'M368 164V68M368 114A46 46 0 0 1 414 68', 'M558 116A52 52 0 1 1 454 116A52 52 0 1 1 558 116ZM558 66V164', 'M690 80A52 52 0 1 0 690 152', 'M734 30V130A34 34 0 0 0 768 164M734 68H770', 'M814 68V164M814 32V32.1', 'M960 116A52 52 0 1 1 856 116A52 52 0 1 1 960 116Z', 'M1002 164V68M1002 114A46 46 0 0 1 1094 114V164' ];

	/** The mark for small sizes (under 40 px): fewer, heavier lines than the full logo. */
	public static function mark( string $class_name = '' ): string {
		return '<svg class="' . esc_attr( $class_name ) . '" viewBox="0 0 256 300" fill="currentColor" aria-hidden="true" focusable="false"><path d="' . self::SMALL_MARK . '"/></svg>';
	}

	/** The name in its own round lettering. */
	public static function wordmark( string $class_name = '' ): string {
		return '<svg class="' . esc_attr( $class_name ) . '" viewBox="0 0 1108 178" fill="none" stroke="currentColor" stroke-width="15" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Refraction"><path d="' . implode( '', self::WORD ) . '"/></svg>';
	}

	/** The small mark as an icon for add_menu_page(). WordPress recolors `fill="black"`. */
	public static function menu_icon(): string {
		$svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-22 0 300 300"><path fill="black" d="' . self::SMALL_MARK . '"/></svg>';

		return 'data:image/svg+xml;base64,' . base64_encode( $svg ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode
	}

	/**
	 * The loading animation: the lines of the logo draw themselves, the name follows, then light runs through the mark.
	 * Moved by assets/dev/scss/editor/_loader.scss, still with reduced motion. The React one is in
	 * app/assets/js/molecules/refraction-loading.js.
	 */
	public static function loader(): string {
		return '<div class="refraction-loader" aria-hidden="true">'
			. '<svg class="refraction-loader__mark" viewBox="0 0 256 300" focusable="false">'
			. '<g class="refraction-loader__lines">' . self::paths( self::LINES ) . '</g>'
			. '<g class="refraction-loader__light">' . self::paths( self::LIGHT ) . '</g>'
			. '</svg>'
			. '<svg class="refraction-loader__word" viewBox="0 0 1108 178" focusable="false">' . self::paths( self::WORD ) . '</svg>'
			. '</div>';
	}

	private static function paths( array $paths ): string {
		$html = '';

		foreach ( $paths as $index => $path ) {
			$html .= '<path pathLength="1" style="--i:' . (int) $index . '" d="' . $path . '"/>';
		}

		return $html;
	}
}

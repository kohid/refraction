<?php
namespace Refraction\Modules\AskClaude\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Makes what Claude builds follow Site Settings (0.226.0): a color or font typed as a value that is one of the site's
 * own becomes a reference to it, so a change in Site Settings changes the page; what the site does not have is named in
 * the answer. How closely is the owner's choice (Refraction > Claude): "link" (the same), "strict" (also colors close to
 * the site's, and fonts the site does not have are left out) or "off".
 */
class Site_Style {

	const LEVELS = [ 'link', 'strict', 'off' ];

	/** How far apart two colors may be (CIE76): not seen by the eye, and clearly the same family. */
	const SAME = 2.3;
	const CLOSE = 10.0;

	/** @var array [ colors: id => hex, typography: id => [ family, weight ], fonts: string[] ] */
	private $site;

	private $level;

	private $labs = [];

	private $report = [ 'linked' => 0, 'other_colors' => [], 'other_fonts' => [], 'removed_fonts' => [] ];

	public function __construct( array $site, string $level = 'link' ) {
		$this->site = $site + [ 'colors' => [], 'typography' => [], 'fonts' => [] ];
		$this->level = in_array( $level, self::LEVELS, true ) ? $level : 'link';

		foreach ( $this->site['colors'] as $id => $color ) {
			$lab = self::lab( (string) $color );

			if ( $lab ) {
				$this->labs[ $id ] = $lab;
			}
		}
	}

	/** What was done: how many settings now follow the site, and the colors and fonts that are not the site's. */
	public function report(): array {
		return array_map( static function ( $value ) {
			return is_array( $value ) ? array_keys( $value ) : $value;
		}, $this->report );
	}

	/**
	 * @param array    $elements Cleaned elements.
	 * @param callable $spec     ( elType, widgetType ) => [ 'controls' => [...] ] or null.
	 */
	public function elements( array $elements, callable $spec ): array {
		if ( 'off' === $this->level ) {
			return $elements;
		}

		foreach ( $elements as $i => $element ) {
			$controls = (array) ( $spec( (string) ( $element['elType'] ?? '' ), (string) ( $element['widgetType'] ?? '' ) )['controls'] ?? [] );
			$elements[ $i ]['settings'] = $this->settings( (array) ( $element['settings'] ?? [] ), $controls );
			$elements[ $i ]['elements'] = $this->elements( (array) ( $element['elements'] ?? [] ), $spec );
		}

		return $elements;
	}

	/**
	 * @param array $settings One element's settings.
	 * @param array $controls Its controls.
	 * @param bool  $part     Only some of its settings (a change): the element may have a size of its own, so a font is
	 *                        not replaced by a whole global font.
	 */
	public function settings( array $settings, array $controls, bool $part = false ): array {
		if ( 'off' === $this->level ) {
			return $settings;
		}

		$refs = (array) ( $settings['__globals__'] ?? [] );

		foreach ( $settings as $name => $value ) {
			$name = (string) $name;
			$control = $controls[ $name ] ?? null;

			if ( ! is_string( $value ) || '' === $value || ! is_array( $control ) || ! empty( $refs[ $name ] ) ) {
				continue;
			}

			if ( 'color' === ( $control['type'] ?? '' ) ) {
				$id = false === ( $control['global']['active'] ?? true ) ? '' : $this->color( $value );

				if ( '' !== $id ) {
					$refs[ $name ] = 'globals/colors?id=' . $id;
					unset( $settings[ $name ] );
					++$this->report['linked'];
				} elseif ( $this->is_own_color( $value ) ) {
					$this->report['other_colors'][ $value ] = true;
				}
			} elseif ( 'font' === ( $control['type'] ?? '' ) && '_font_family' === substr( $name, -12 ) ) {
				$this->font( substr( $name, 0, -11 ), $value, $settings, $refs, $controls, $part );
			}
		}

		if ( $refs ) {
			$settings['__globals__'] = $refs;
		}

		return $settings;
	}

	/** One font group (typography_font_family...), changed in place. */
	private function font( string $prefix, string $family, array &$settings, array &$refs, array $controls, bool $part ): void {
		$toggle = $prefix . 'typography';

		if ( ! empty( $refs[ $toggle ] ) ) {
			return;
		}

		$own = array_filter( $settings, static function ( $value, $name ) use ( $prefix, $toggle ) {
			return 0 === strpos( (string) $name, $prefix ) && $toggle !== $name && ! in_array( $value, [ '', null, [] ], true );
		}, ARRAY_FILTER_USE_BOTH );

		// The family (and weight) alone: a global font with the same ones says it all.
		if ( ! $part && isset( $controls[ $toggle ] ) && ! array_diff_key( $own, [ $prefix . 'font_family' => 1, $prefix . 'font_weight' => 1 ] ) ) {
			foreach ( $this->site['typography'] as $id => $font ) {
				if ( 0 === strcasecmp( (string) $font['family'], $family ) && (string) $font['weight'] === (string) ( $own[ $prefix . 'font_weight' ] ?? $font['weight'] ) ) {
					$refs[ $toggle ] = 'globals/typography?id=' . $id;
					$settings = array_diff_key( $settings, $own, [ $toggle => 1 ] );
					++$this->report['linked'];

					return;
				}
			}
		}

		if ( in_array( strtolower( $family ), array_map( 'strtolower', $this->site['fonts'] ), true ) ) {
			return;
		}

		if ( 'strict' === $this->level ) {
			unset( $settings[ $prefix . 'font_family' ] );
			$this->report['removed_fonts'][ $family ] = true;
		} else {
			$this->report['other_fonts'][ $family ] = true;
		}
	}

	/** The id of the site color this is, or ''. */
	private function color( string $value ): string {
		$lab = self::lab( $value );
		$best = '';
		$least = 'strict' === $this->level ? self::CLOSE : self::SAME;

		foreach ( $lab ? $this->labs : [] as $id => $other ) {
			$far = sqrt( ( $lab[0] - $other[0] ) ** 2 + ( $lab[1] - $other[1] ) ** 2 + ( $lab[2] - $other[2] ) ** 2 );

			if ( $far < $least || ( '' === $best && $far <= $least ) ) {
				$best = (string) $id;
				$least = $far;
			}
		}

		return $best;
	}

	/** A solid color with a character of its own (white, black and see-through ones belong to every design). */
	private function is_own_color( string $value ): bool {
		$lab = self::lab( $value );

		return $lab && $lab[0] > 2 && $lab[0] < 98;
	}

	/** A solid hex color as L*a*b*, or null. */
	private static function lab( string $value ): ?array {
		if ( 1 !== preg_match( '/^#(?:([0-9a-f]{6})(?:ff)?|([0-9a-f]{3}))$/i', trim( $value ), $m ) ) {
			return null;
		}

		$hex = ! empty( $m[2] ) ? $m[2][0] . $m[2][0] . $m[2][1] . $m[2][1] . $m[2][2] . $m[2][2] : $m[1];
		[ $r, $g, $b ] = array_map( static function ( $part ) {
			$c = hexdec( $part ) / 255;

			return $c > 0.04045 ? ( ( $c + 0.055 ) / 1.055 ) ** 2.4 : $c / 12.92;
		}, str_split( $hex, 2 ) );
		[ $x, $y, $z ] = array_map( static function ( $t ) {
			return $t > 0.008856 ? $t ** ( 1 / 3 ) : 7.787 * $t + 16 / 116;
		}, [ ( 0.4124 * $r + 0.3576 * $g + 0.1805 * $b ) / 0.95047, 0.2126 * $r + 0.7152 * $g + 0.0722 * $b, ( 0.0193 * $r + 0.1192 * $g + 0.9505 * $b ) / 1.08883 ] );

		return [ 116 * $y - 16, 500 * ( $x - $y ), 200 * ( $y - $z ) ];
	}
}

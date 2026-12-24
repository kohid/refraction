<?php

namespace Refraction\Modules\EditorOne\Classes;

use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * A page drawn small from its saved elements: containers as blocks in their own background colours, headings as thick
 * lines, text as thin ones, pictures as blocks, buttons as pills. An SVG from saved data only: nothing is rendered,
 * no picture is taken and nothing is loaded.
 */
class Page_Map {

	const WIDTH = 240;
	const HEIGHT = 168;
	const MAX_SHAPES = 220;
	const MAX_BYTES = 3000000;

	const PICTURES = [ 'image', 'video', 'image-carousel', 'gallery', 'google_maps', 'slides', 'image-box', 'media-carousel', 'device-showcase', 'phone-showcase', 'background-video' ];
	const WORDS = [ 'text-editor', 'icon-list', 'content-text', 'paragraph', 'testimonial', 'accordion', 'toggle', 'nested-accordion' ];
	const NOTHING = [ 'spacer', 'html', 'shortcode', 'menu-anchor', 'cursor' ];

	private array $shapes = [];
	private array $colors = [];

	/** The drawing, or '' for a page with nothing on it. */
	public static function svg( int $post_id ): string {
		$raw = get_post_meta( $post_id, '_refraction_data', true );
		$elements = is_string( $raw ) && strlen( $raw ) < self::MAX_BYTES ? json_decode( $raw, true ) : $raw;

		return ( new self() )->draw( is_array( $elements ) ? $elements : [] );
	}

	private function draw( array $elements ): string {
		$this->colors = self::global_colors();
		$y = 0.0;

		foreach ( $elements as $element ) {
			if ( $y >= self::HEIGHT ) {
				break;
			}

			$y += $this->element( (array) $element, 0, $y, self::WIDTH, '#1c1f26', 0 );
		}

		if ( ! array_filter( $this->shapes ) ) {
			return '';
		}

		$box = '<svg viewBox="0 0 ' . self::WIDTH . ' ' . self::HEIGHT . '" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">';

		return $box . '<rect width="' . self::WIDTH . '" height="' . self::HEIGHT . '" fill="#ffffff"/>' . implode( '', $this->shapes ) . '</svg>';
	}

	/** Draws one element with its top left at x, y and returns the height it took. */
	private function element( array $element, float $x, float $y, float $width, string $ink, int $depth ): float {
		if ( count( $this->shapes ) > self::MAX_SHAPES || $depth > 12 || $y > self::HEIGHT || $width < 3 ) {
			return 0;
		}

		if ( 'widget' === ( $element['elType'] ?? '' ) ) {
			return $this->widget( $element, $x, $y, $width, $ink );
		}

		return $this->container( $element, $x, $y, $width, $ink, $depth );
	}

	private function container( array $element, float $x, float $y, float $width, string $ink, int $depth ): float {
		$settings = (array) ( $element['settings'] ?? [] );
		$children = array_values( array_filter( (array) ( $element['elements'] ?? [] ), 'is_array' ) );
		$color = $this->color( $settings, 'background_color' );
		$picture = ! empty( $settings['background_image']['url'] ) || ! empty( $settings['background_image']['id'] );

		if ( $picture && ! $color ) {
			$color = '#8b98ad';
		}

		if ( $color ) {
			$ink = self::is_dark( $color ) ? '#ffffff' : '#1c1f26';
		}

		// The box goes behind what is in it, but its height is known only afterwards: keep its place.
		$slot = count( $this->shapes );
		$this->shapes[] = '';

		$pad = 0 === $depth ? 12 : ( $color ? 5 : 0 );
		$inner = $width - 2 * $pad;
		$gap = 5;
		$used = 0.0;

		if ( $this->is_row( $element, $settings, $children ) ) {
			$shares = array_map( [ self::class, 'share' ], $children );
			$known = array_sum( $shares );
			$open = count( array_filter( $shares, static fn( $share ) => ! $share ) );
			$rest = $open ? max( 12, ( 100 - $known ) / $open ) : 0;
			$left = 0.0;
			$top = 0.0;
			$row = 0.0;

			foreach ( $children as $i => $child ) {
				$share = min( 100, $shares[ $i ] ? $shares[ $i ] : $rest );
				$child_width = $inner * $share / 100;

				if ( $left > 0 && $left + $child_width > $inner * 1.03 ) {
					$top += $row + $gap;
					$left = 0;
					$row = 0;
				}

				$row = max( $row, $this->element( $child, $x + $pad + $left, $y + $pad + $top, max( 3, $child_width - $gap ), $ink, $depth + 1 ) );
				$left += $child_width;
			}

			$used = $top + $row;
		} else {
			foreach ( $children as $child ) {
				$height = $this->element( $child, $x + $pad, $y + $pad + $used, $inner, $ink, $depth + 1 );
				$used += $height ? $height + $gap : 0;
			}

			$used = max( 0, $used - $gap );
		}

		$height = $used + 2 * $pad;
		$minimum = $settings['min_height'] ?? [];

		if ( is_array( $minimum ) && ! empty( $minimum['size'] ) && is_numeric( $minimum['size'] ) ) {
			$pixels = in_array( $minimum['unit'] ?? 'px', [ 'vh', 'svh', 'dvh', '%' ], true ) ? $minimum['size'] * 8 : (float) $minimum['size'];
			$height = max( $height, min( self::HEIGHT, $pixels * self::WIDTH / 1280 ) );
		}

		if ( $color && $height > 0 ) {
			$this->shapes[ $slot ] = self::rect( $x, $y, $width, $height, $color, 1, 0 === $depth ? 0 : 2 );
		}

		return $height;
	}

	private function widget( array $element, float $x, float $y, float $width, string $ink ): float {
		$type = (string) ( $element['widgetType'] ?? '' );
		$settings = (array) ( $element['settings'] ?? [] );
		$align = $settings['align'] ?? '';
		$place = static function ( float $size ) use ( $x, $width, $align ): float {
			return $x + ( 'center' === $align ? ( $width - $size ) / 2 : ( in_array( $align, [ 'right', 'end' ], true ) ? $width - $size : 0 ) );
		};

		if ( in_array( $type, self::NOTHING, true ) ) {
			return 'spacer' === $type ? 6 : 0;
		}

		if ( false !== strpos( $type, 'heading' ) || false !== strpos( $type, 'title' ) ) {
			$size = min( $width, max( 24, $width * 0.7 ) );
			$this->shapes[] = self::rect( $place( $size ), $y, $size, 6, $ink, 0.85, 1.5 );
			return 6;
		}

		if ( false !== strpos( $type, 'button' ) ) {
			$size = min( $width, 34 );
			$this->shapes[] = self::rect( $place( $size ), $y, $size, 10, $this->color( $settings, 'background_color' ) ?: ( $this->colors['accent'] ?? '#2b5fd9' ), 1, 3 );
			return 10;
		}

		if ( in_array( $type, self::WORDS, true ) ) {
			foreach ( [ 1, 0.92, 0.6 ] as $i => $part ) {
				$this->shapes[] = self::rect( $place( $width * $part ), $y + $i * 5, $width * $part, 2, $ink, 0.35, 1 );
			}
			return 12;
		}

		if ( 'divider' === $type ) {
			$this->shapes[] = self::rect( $x, $y, $width, 1, $ink, 0.25, 0 );
			return 1;
		}

		if ( false !== strpos( $type, 'icon' ) || false !== strpos( $type, 'logo' ) ) {
			$this->shapes[] = self::rect( $place( 11 ), $y, 11, 11, $ink, 0.5, 5.5 );
			return 11;
		}

		$height = in_array( $type, self::PICTURES, true ) ? min( 60, max( 12, $width * 0.55 ) ) : 16;
		$this->shapes[] = self::rect( $x, $y, $width, $height, $ink, 0.16, 2 );

		return $height;
	}

	private function is_row( array $element, array $settings, array $children ): bool {
		if ( 'section' === ( $element['elType'] ?? '' ) || 'grid' === ( $settings['container_type'] ?? '' ) ) {
			return count( $children ) > 1;
		}

		return 0 === strpos( (string) ( $settings['flex_direction'] ?? '' ), 'row' );
	}

	/** The part of its row an element takes, in percent; 0 when it does not say. */
	private static function share( array $child ): float {
		$settings = (array) ( $child['settings'] ?? [] );

		if ( ! empty( $settings['_inline_size'] ) && is_numeric( $settings['_inline_size'] ) ) {
			return (float) $settings['_inline_size'];
		}

		if ( ! empty( $settings['_column_size'] ) && is_numeric( $settings['_column_size'] ) ) {
			return (float) $settings['_column_size'];
		}

		$width = $settings['width'] ?? [];

		return is_array( $width ) && '%' === ( $width['unit'] ?? '%' ) && is_numeric( $width['size'] ?? '' ) ? (float) $width['size'] : 0;
	}

	private function color( array $settings, string $key ): string {
		$global = $settings['__globals__'][ $key ] ?? '';

		if ( is_string( $global ) && preg_match( '/colors\?id=([\w-]+)/', $global, $found ) && isset( $this->colors[ $found[1] ] ) ) {
			return $this->colors[ $found[1] ];
		}

		return self::hex( $settings[ $key ] ?? '' );
	}

	/** A plain #rrggbb, or nothing: whatever else a saved page holds never reaches the markup. */
	private static function hex( $value ): string {
		return is_string( $value ) && preg_match( '/^#([0-9a-f]{6})(ff)?$/i', $value, $found ) ? '#' . strtolower( $found[1] ) : '';
	}

	/** Site colours by id, read once per request. */
	private static function global_colors(): array {
		static $colors = null;

		if ( null === $colors ) {
			$colors = [];
			$kit = Plugin::$instance->kits_manager->get_active_kit();

			foreach ( [ 'system_colors', 'custom_colors' ] as $list ) {
				foreach ( (array) ( $kit ? $kit->get_settings( $list ) : [] ) as $row ) {
					$hex = is_array( $row ) ? self::hex( $row['color'] ?? '' ) : '';

					if ( $hex && ! empty( $row['_id'] ) ) {
						$colors[ $row['_id'] ] = $hex;
					}
				}
			}
		}

		return $colors;
	}

	private static function is_dark( string $hex ): bool {
		[ $r, $g, $b ] = array_map( 'hexdec', str_split( substr( $hex, 1 ), 2 ) );

		return ( 0.299 * $r + 0.587 * $g + 0.114 * $b ) < 140;
	}

	private static function rect( float $x, float $y, float $width, float $height, string $color, float $opacity, float $radius ): string {
		return sprintf(
			'<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s"%s/>',
			self::number( $x ), self::number( $y ), self::number( $width ), self::number( $height ), self::number( $radius ), $color,
			$opacity < 1 ? ' opacity="' . self::number( $opacity ) . '"' : ''
		);
	}

	/** Never a decimal comma, whatever the site's locale. */
	private static function number( float $value ): string {
		return rtrim( rtrim( number_format( $value, 2, '.', '' ), '0' ), '.' );
	}
}

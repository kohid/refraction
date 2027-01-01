<?php
namespace Refraction\Modules\SiteSettings\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * What the Site Settings screen may save: every value is checked against its own control, in the shape the editor
 * saves. Pure (no WordPress but esc_url_raw): scripts/test-site-settings.php.
 */
class Values {

	/**
	 * The saved settings with the changes in them.
	 *
	 * @param array    $saved    Settings as saved now.
	 * @param array    $changes  name => value, null to put back the default.
	 * @param array    $globals  name => 'globals/colors?id=...', null for none.
	 * @param array    $controls The Site Settings' controls.
	 * @param string[] $devices  Screen sizes a responsive setting may have a value for.
	 * @param string[] $refs     The global colors and fonts there are.
	 * @return array [ settings, names refused ]
	 */
	public static function apply( array $saved, array $changes, array $globals, array $controls, array $devices, array $refs ): array {
		$refused = [];

		foreach ( $changes as $name => $value ) {
			$control = self::control( (string) $name, $controls, $devices );

			if ( ! $control ) {
				$refused[] = (string) $name;
			} elseif ( null === $value ) {
				unset( $saved[ $name ] );
			} else {
				$clean = self::clean( $control, $value, (array) ( $saved[ $name ] ?? $control['default'] ?? [] ) );

				if ( null === $clean ) {
					$refused[] = (string) $name;
				} else {
					$saved[ $name ] = $clean;
				}
			}
		}

		$links = (array) ( $saved['__globals__'] ?? [] );

		foreach ( $globals as $name => $ref ) {
			$type = $controls[ $name ]['type'] ?? '';

			if ( null === $ref || '' === $ref ) {
				unset( $links[ $name ] );
			} elseif ( in_array( $type, [ 'color', 'popover_toggle' ], true ) && in_array( $ref, $refs, true ) ) {
				$links[ $name ] = $ref;
			} else {
				$refused[] = (string) $name;
			}
		}

		unset( $saved['__globals__'] );

		if ( $links ) {
			$saved['__globals__'] = $links;
		}

		return [ $saved, $refused ];
	}

	/** The control a name belongs to: its own, or that of its value for one screen size. */
	private static function control( string $name, array $controls, array $devices ): ?array {
		if ( isset( $controls[ $name ] ) ) {
			return $controls[ $name ];
		}

		foreach ( $devices as $device ) {
			$base = substr( $name, 0, -strlen( $device ) - 1 );

			if ( $name === $base . '_' . $device && ! empty( $controls[ $base ]['is_responsive'] ) ) {
				return [ 'default' => null ] + $controls[ $base ];
			}
		}

		return null;
	}

	/**
	 * @param array $control One control.
	 * @param mixed $value   What came in.
	 * @param array $now     Rows there are now (lists whose rows cannot be added or removed).
	 * @return mixed The value as the editor saves it; null when it cannot be this setting's.
	 */
	public static function clean( array $control, $value, array $now = [] ) {
		$type = (string) ( $control['type'] ?? '' );

		if ( in_array( $type, [ 'slider', 'dimensions', 'gaps', 'media', 'gallery', 'box_shadow', 'text_shadow', 'global-style-repeater', 'repeater' ], true ) || ! empty( $control['multiple'] ) ) {
			return is_array( $value ) ? self::clean_group( $type, $control, $value, $now ) : null;
		}

		if ( ! is_scalar( $value ) ) {
			return null;
		}

		$text = (string) $value;

		switch ( $type ) {
			case 'text':
			case 'textarea':
			case 'code':
			case 'wysiwyg':
				return $text;
			case 'number':
				return '' === $text ? '' : self::number( $text );
			case 'color':
				return '' === $text || self::is_color( $text ) ? $text : null;
			case 'font':
				return 1 === preg_match( '/^[\p{L}\p{N} ._\-+&\']*$/u', $text ) ? $text : null;
			case 'select':
			case 'select2':
			case 'choose':
				return '' === $text || array_key_exists( $text, self::options( $control ) ) ? $text : null;
			case 'switcher':
			case 'popover_toggle':
			case 'global-style-switcher':
				return in_array( $text, [ '', (string) ( $control['return_value'] ?? 'yes' ) ], true ) ? $text : null;
		}

		return null;
	}

	/** The choices of a select, those inside groups too. */
	private static function options( array $control ): array {
		$options = (array) ( $control['options'] ?? [] );

		foreach ( (array) ( $control['groups'] ?? [] ) as $key => $group ) {
			$options += isset( $group['options'] ) ? (array) $group['options'] : [ $key => $group ];
		}

		return $options;
	}

	private static function clean_group( string $type, array $control, array $value, array $now ) {
		switch ( $type ) {
			case 'slider':
			case 'dimensions':
			case 'gaps':
				return self::size( $type, $control, $value );
			case 'media':
				return [
					'id' => empty( $value['id'] ) ? '' : (int) $value['id'],
					'url' => esc_url_raw( (string) ( $value['url'] ?? '' ) ),
					'size' => 1 === preg_match( '/^[\w\-]*$/', (string) ( $value['size'] ?? '' ) ) ? (string) ( $value['size'] ?? '' ) : '',
				];
			case 'gallery':
				return array_values( array_filter( array_map( static function ( $picture ) {
					return is_array( $picture ) && ! empty( $picture['id'] ) ? [ 'id' => (int) $picture['id'], 'url' => esc_url_raw( (string) ( $picture['url'] ?? '' ) ) ] : null;
				}, $value ) ) );
			case 'box_shadow':
			case 'text_shadow':
				return self::shadow( $type, $value );
			case 'repeater':
			case 'global-style-repeater':
				return self::rows( $control, $value, $now );
		}

		// A select with several choices.
		$known = array_map( 'strval', array_keys( self::options( $control ) ) );
		$wanted = array_merge( array_map( 'strval', (array) ( $control['lockedOptions'] ?? [] ) ), array_map( 'strval', array_filter( $value, 'is_scalar' ) ) );

		return array_values( array_intersect( $known, $wanted ) );
	}

	private static function size( string $type, array $control, array $value ) {
		$units = (array) ( $control['size_units'] ?? [ 'px' ] );
		$unit = (string) ( $value['unit'] ?? $control['default']['unit'] ?? 'px' );

		if ( ! in_array( $unit, $units, true ) && $unit !== ( $control['default']['unit'] ?? null ) ) {
			return null;
		}

		$parts = [
			'slider' => [ 'size' ],
			'dimensions' => [ 'top', 'right', 'bottom', 'left' ],
			'gaps' => [ 'column', 'row' ],
		][ $type ];
		$out = [ 'unit' => $unit ];

		foreach ( $parts as $part ) {
			$one = $value[ $part ] ?? '';

			if ( ! is_scalar( $one ) ) {
				return null;
			}

			if ( '' !== (string) $one && 'auto' !== $one ) {
				$one = 'custom' === $unit ? self::expression( (string) $one ) : self::number( (string) $one );

				if ( null === $one ) {
					return null;
				}
			}

			$out[ $part ] = 'slider' === $type ? $one : (string) $one;
		}

		if ( 'slider' === $type ) {
			$out['sizes'] = [];
		} else {
			$out['isLinked'] = ! empty( $value['isLinked'] );
		}

		if ( 'gaps' === $type ) {
			$out['size'] = is_numeric( $out['column'] ) ? $out['column'] + 0 : '';
		}

		return $out;
	}

	private static function shadow( string $type, array $value ) {
		$out = [];

		foreach ( 'box_shadow' === $type ? [ 'horizontal', 'vertical', 'blur', 'spread' ] : [ 'horizontal', 'vertical', 'blur' ] as $part ) {
			$out[ $part ] = self::number( (string) ( is_scalar( $value[ $part ] ?? 0 ) ? $value[ $part ] ?? 0 : 'x' ) );

			if ( null === $out[ $part ] ) {
				return null;
			}
		}

		$color = $value['color'] ?? '';
		$out['color'] = is_string( $color ) && self::is_color( $color ) ? $color : 'rgba(0,0,0,0.5)';

		return $out;
	}

	private static function rows( array $control, array $value, array $now ): array {
		$fields = (array) ( $control['fields'] ?? [] );
		$rows = [];
		$ids = [];

		foreach ( array_values( $value ) as $row ) {
			if ( ! is_array( $row ) ) {
				continue;
			}

			$id = is_scalar( $row['_id'] ?? null ) ? (string) $row['_id'] : '';

			if ( 1 !== preg_match( '/^[\w\-]{1,40}$/', $id ) || isset( $ids[ $id ] ) ) {
				$id = substr( md5( uniqid( (string) count( $rows ), true ) ), 0, 7 );
			}

			$ids[ $id ] = true;
			$clean = [ '_id' => $id ];

			foreach ( $row as $name => $part ) {
				$one = isset( $fields[ $name ] ) && '_id' !== $name ? self::clean( $fields[ $name ], $part ) : self::device_field( (string) $name, $fields, $part );

				if ( null !== $one ) {
					$clean[ $name ] = $one;
				}
			}

			$rows[] = $clean;
		}

		// Rows the site always has (Primary, Text...): changed, never added or removed.
		if ( false === ( $control['item_actions']['add'] ?? true ) ) {
			$by_id = array_column( $rows, null, '_id' );

			return array_map( static function ( $row ) use ( $by_id ) {
				return $by_id[ $row['_id'] ?? '' ] ?? $row;
			}, array_values( $now ) );
		}

		return $rows;
	}

	/** typography_font_size_tablet inside a row. */
	private static function device_field( string $name, array $fields, $value ) {
		$base = (string) preg_replace( '/_(widescreen|laptop|tablet_extra|tablet|mobile_extra|mobile|phone_[a-z]+)$/', '', $name );

		return $base !== $name && ! empty( $fields[ $base ]['is_responsive'] ) ? self::clean( $fields[ $base ], $value ) : null;
	}

	/** @return int|float|null */
	private static function number( string $text ) {
		return is_numeric( trim( $text ) ) ? trim( $text ) + 0 : null;
	}

	/** calc(), clamp(), var()...: one value, nothing that ends it. */
	private static function expression( string $text ): ?string {
		return 1 === preg_match( '/^[\w\s.,%()+*\/\-]{1,200}$/', $text ) ? $text : null;
	}

	private static function is_color( string $text ): bool {
		return 1 === preg_match( '/^(#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|(rgb|hsl)a?\([\d\s.,%\/deg]+\)|transparent)$/i', trim( $text ) );
	}
}

<?php
namespace Refraction\Modules\RecordsDashboard\Classes;

use Refraction\Modules\FormBuilder\Classes\Schema;
use Refraction\Modules\FormBuilder\Classes\Uploads;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Saves the fields changed with the Confirm Booking and Edit widget (0.171.0). The record's other answers are kept as
 * they are; the changed ones are checked with the form's own rules (Schema::validate()), and the form's Total fields
 * are worked out again from the new answers. Files stay as they were.
 */
class Record_Editor {

	/**
	 * @param array $definition The collection.
	 * @param array $record     The record as stored.
	 * @param array $changes    field key => the value typed (only fields Field_Input can edit are read).
	 * @return array{values:array,errors:array<string,string>,changed:string[]}
	 */
	public static function apply( array $definition, array $record, array $changes ): array {
		$keys = [];
		$top = [];

		// Only the record's own answers (not those inside a Group or a Repeater row).
		foreach ( Schema::value_fields( $definition ) as $field ) {
			$top[ $field['key'] ] = $field;
		}

		foreach ( array_keys( $changes ) as $key ) {
			if ( isset( $top[ (string) $key ] ) && Field_Input::editable( $top[ (string) $key ] ) ) {
				$keys[] = (string) $key;
			}
		}

		$current = (array) ( $record['values'] ?? [] );

		if ( ! $keys ) {
			return [ 'values' => $current, 'errors' => [], 'changed' => [] ];
		}

		$input = array_intersect_key( $changes, array_flip( $keys ) ) + $current;

		// The form sends a choice picked 3 times once, with its count in "key__qty" (Schema::clean_value()).
		foreach ( $top as $key => $field ) {
			if ( 'checkbox' === $field['type'] && is_array( $input[ $key ] ?? null ) ) {
				$times = array_count_values( array_map( 'strval', array_filter( $input[ $key ], 'is_scalar' ) ) );
				$input[ $key ] = array_keys( $times );
				$input[ $key . '__qty' ] = $times;
			}
		}

		$result = Schema::validate( self::keep_codes( $definition, $current ), $input, [], self::files( $definition, $current ) );
		$errors = array_intersect_key( $result['errors'], array_flip( $keys ) );
		$values = $current;

		foreach ( $keys as $key ) {
			$values[ $key ] = $result['values'][ $key ] ?? '';
		}

		// Totals follow the new answers.
		foreach ( Schema::value_fields( $definition ) as $field ) {
			if ( 'total' === $field['type'] && array_key_exists( $field['key'], $result['values'] ) ) {
				$values[ $field['key'] ] = $result['values'][ $field['key'] ];
			}
		}

		return [ 'values' => $values, 'errors' => $errors, 'changed' => $keys ];
	}

	/**
	 * The promo code a booking was made with stays good for it (its discount stays in the Total) after the code expires;
	 * another code typed while editing is checked as the form checks it.
	 */
	private static function keep_codes( array $definition, array $values ): array {
		foreach ( $definition['fields'] as $i => $field ) {
			if ( 'promo' !== $field['type'] ) {
				continue;
			}

			$used = Schema::promo_code( $values[ $field['key'] ] ?? '' );

			foreach ( (array) ( $field['promo_codes'] ?? [] ) as $j => $row ) {
				if ( '' !== $used && $used === $row['code'] ) {
					$definition['fields'][ $i ]['promo_codes'][ $j ]['expires'] = '';
				}
			}
		}

		return $definition;
	}

	/** The record's files by field path, as Schema::validate() takes them (they are not changed here). */
	private static function files( array $definition, array $values ): array {
		$by_path = [];

		foreach ( Uploads::fields( $definition ) as $path => $field ) {
			$node = $values;

			foreach ( explode( '.', $path ) as $step ) {
				$node = is_array( $node ) ? ( $node[ $step ] ?? [] ) : [];
			}

			$by_path[ $path ] = is_array( $node ) ? $node : [];
		}

		return $by_path;
	}
}

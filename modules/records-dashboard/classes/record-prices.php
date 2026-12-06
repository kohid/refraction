<?php
namespace Refraction\Modules\RecordsDashboard\Classes;

use Refraction\Modules\FormBuilder\Classes\Schema;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * What a record costs, line by line (0.171.0), for the Record field, Total and Itemization widgets of a Dashboard.
 * Pure logic over a collection's definition and a record (tested in scripts/test-record-prices.php); the prices are
 * read from the form as it is now, as the Form Builder's own Itemization does.
 *
 * A line: key (field key), field (its label), value (the choice's value, '' for a whole field), label, count (how many),
 * unit (the price of one, null when there is none or it changes with the count), amount (the line's price, null when
 * it has none), text and badge (the choice's description and badge from the form).
 */
class Record_Prices {

	/**
	 * The picked choices of a Dropdown, Radio or Checkboxes field, in the form's order, with their prices.
	 *
	 * @return array<int,array<string,mixed>>
	 */
	public static function choices( array $field, $raw ): array {
		$times = array_count_values( array_map( 'strval', array_filter( is_array( $raw ) ? $raw : [ $raw ], 'is_scalar' ) ) );
		// A price set in Choice details is a price even when the form hides it ("Show the prices" off): its Total still
		// adds it up, so the record shows it when the widget asks (0.172.0). Bare option numbers can be other numbers
		// (a formula's), so for those the form's switch decides.
		$priced = ! empty( $field['priced'] ) || ! array_key_exists( 'choice_prices', $field ) || ! empty( $field['choice_prices'] );
		$items = [];

		foreach ( (array) ( $field['options'] ?? [] ) as $option ) {
			$count = (int) ( $times[ (string) $option['value'] ] ?? 0 );

			if ( $count < 1 ) {
				continue;
			}

			$extra = $field['option_extras'][ $option['value'] ] ?? [];
			$unit = $priced && null !== ( $option['number'] ?? null ) ? (float) $option['number'] : null;
			$amount = null === $unit ? null : round( $unit * $count, 2 );

			// A price for each number of it (0.157.0): the table's price at that count, no price of one.
			if ( $priced && ! empty( $extra['qty_prices'] ) ) {
				$amount = Schema::table_price( $extra['qty_prices'], (string) ( $extra['qty_after'] ?? 'step' ), (float) $count );
				$unit = 1 === $count ? $amount : null;
			}

			$items[] = self::line( $field, (string) $option['value'], (string) $option['label'], $count, $unit, $amount, (string) ( $extra['text'] ?? '' ), (string) ( $extra['badge'] ?? '' ) );
		}

		return $items;
	}

	/**
	 * Every priced answer of the record as lines: a line per picked choice, a Number with a price, an Amount, each
	 * choice card. Only the fields in $keys when given.
	 *
	 * @param string[] $keys
	 * @return array<int,array<string,mixed>>
	 */
	public static function lines( array $definition, array $record, array $keys = [] ): array {
		$lines = [];

		foreach ( Schema::value_fields( $definition ) as $field ) {
			if ( ( $keys && ! in_array( $field['key'], $keys, true ) ) || in_array( $field['type'], [ 'total', 'promo' ], true ) ) {
				continue;
			}

			if ( ! $keys && ! self::priced( $field ) ) {
				continue;
			}

			$raw = $record['values'][ $field['key'] ] ?? '';
			$label = '' !== $field['label'] ? $field['label'] : $field['key'];

			switch ( $field['type'] ) {
				case 'select':
				case 'radio':
				case 'checkbox':
					foreach ( self::choices( $field, $raw ) as $item ) {
						$lines[] = $item;
					}
					break;

				case 'choice_set':
					foreach ( is_array( $raw ) ? $raw : [] as $pick ) {
						if ( is_array( $pick ) && '' !== (string) ( $pick['title'] ?? '' ) ) {
							$price = is_numeric( $pick['price'] ?? null ) ? round( (float) $pick['price'], 2 ) : null;
							$lines[] = self::line( $field, (string) $pick['title'], (string) $pick['title'], 1, $price, $price );
						}
					}
					break;

				case 'number':
					if ( is_numeric( $raw ) && (float) $raw > 0 ) {
						$unit = empty( $field['unit_prices'] ) && null !== ( $field['unit_price'] ?? null ) ? (float) $field['unit_price'] : null;
						$lines[] = self::line( $field, '', $label, self::count( (float) $raw ), $unit, round( Schema::price_of( $field, $raw ), 2 ) );
					}
					break;

				default:
					if ( is_scalar( $raw ) && is_numeric( $raw ) ) {
						$lines[] = self::line( $field, '', $label, 1, null, round( (float) $raw, 2 ) );
					}
			}
		}

		return $lines;
	}

	/** Does the field give the record a price: a choice with a price, a priced Number, an Amount, choice cards. */
	public static function priced( array $field ): bool {
		if ( Schema::counts_in_total( $field ) ) {
			return true;
		}

		return in_array( $field['type'], [ 'select', 'radio', 'checkbox' ], true ) && ( ! empty( $field['priced'] ) || ! empty( $field['choice_prices'] ) ) && (bool) array_filter( (array) $field['options'], static function ( $option ) {
			return null !== ( $option['number'] ?? null );
		} );
	}

	public static function subtotal( array $lines ): float {
		return round( array_sum( array_map( static function ( $line ) {
			return (float) ( $line['amount'] ?? 0 );
		}, $lines ) ), 2 );
	}

	/**
	 * The promo code the record used and what it takes off $base. The code is honoured as it was booked: a code that
	 * has since expired or been used up still counts. Null when no known code was used.
	 *
	 * @return array{code:string,amount:float,kind:string,value:float}|null
	 */
	public static function discount( array $definition, array $record, float $base ): ?array {
		foreach ( Schema::value_fields( $definition ) as $field ) {
			if ( 'promo' !== $field['type'] ) {
				continue;
			}

			$code = Schema::promo_code( $record['values'][ $field['key'] ] ?? '' );

			foreach ( (array) ( $field['promo_codes'] ?? [] ) as $row ) {
				if ( '' !== $code && $code === $row['code'] ) {
					return [ 'code' => $code, 'amount' => Schema::promo_discount( [ 'ok' => true, 'kind' => $row['kind'], 'value' => $row['value'] ], $base ), 'kind' => $row['kind'], 'value' => (float) $row['value'] ];
				}
			}
		}

		return null;
	}

	/** The record's total: the Total field's stored amount, or else the lines less the discount. */
	public static function total( array $definition, array $record ): float {
		$stored = self::stored_total( $definition, $record );

		if ( null !== $stored ) {
			return $stored;
		}

		$subtotal = self::subtotal( self::lines( $definition, $record ) );
		$discount = self::discount( $definition, $record, $subtotal );

		return round( $subtotal - ( $discount ? $discount['amount'] : 0.0 ), 2 );
	}

	/** The first Total field's stored amount (or the one with this key), null when none was stored. */
	public static function stored_total( array $definition, array $record, string $key = '' ): ?float {
		foreach ( Schema::value_fields( $definition ) as $field ) {
			if ( 'total' === $field['type'] && ( '' === $key || $key === $field['key'] ) ) {
				$value = $record['values'][ $field['key'] ] ?? '';

				if ( is_scalar( $value ) && is_numeric( $value ) ) {
					return round( (float) $value, 2 );
				}
			}
		}

		return null;
	}

	/** A count as a whole number when it is one, else as given. */
	private static function count( float $n ) {
		return floor( $n ) === $n ? (int) $n : $n;
	}

	private static function line( array $field, string $value, string $label, $count, ?float $unit, ?float $amount, string $text = '', string $badge = '' ): array {
		return [
			'key' => $field['key'],
			'field' => '' !== $field['label'] ? $field['label'] : $field['key'],
			'value' => $value,
			'label' => $label,
			'count' => $count,
			'unit' => null === $unit ? null : round( $unit, 2 ),
			'amount' => $amount,
			'text' => $text,
			'badge' => $badge,
		];
	}
}

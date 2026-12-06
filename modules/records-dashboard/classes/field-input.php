<?php
namespace Refraction\Modules\RecordsDashboard\Classes;

use Refraction\Modules\FormBuilder\Classes\Schema;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A Record field widget's input while its record is edited (0.171.0, the Confirm Booking and Edit widget's Edit
 * button): the field's current value in a box, a list or choices with their numbers. The script reads the inputs back
 * (record-field.js values()) and the Ajax `save` op checks them with the form's own rules (Schema::validate()).
 *
 * Fields that hold files, signatures, choice cards, accounts or a computed Total are not edited here.
 */
class Field_Input {

	/** Field types this can edit. */
	const TYPES = [ 'text', 'name', 'hidden', 'promo', 'country', 'textarea', 'email', 'phone', 'url', 'number', 'currency', 'rating', 'date', 'time', 'datetime', 'select', 'radio', 'checkbox', 'toggle' ];

	public static function editable( ?array $field ): bool {
		return $field && in_array( $field['type'], self::TYPES, true );
	}

	/** The input for the field, filled with the record's value; '' when the field can not be edited here. */
	public static function html( array $field, array $record ): string {
		if ( ! self::editable( $field ) ) {
			return '';
		}

		$raw = $record['values'][ $field['key'] ] ?? '';
		$id = 'rf-rfi-' . (int) ( $record['id'] ?? 0 ) . '-' . $field['key'];
		$label = '' !== $field['label'] ? $field['label'] : $field['key'];
		$scalar = is_scalar( $raw ) ? (string) $raw : '';
		$box = static function ( string $type, string $value, array $attrs = [] ) use ( $id, $label ): string {
			$extra = '';

			foreach ( $attrs as $name => $attr ) {
				$extra .= ' ' . $name . '="' . esc_attr( (string) $attr ) . '"';
			}

			return '<input class="rf-rfi__box" id="' . esc_attr( $id ) . '" type="' . esc_attr( $type ) . '" value="' . esc_attr( $value ) . '" aria-label="' . esc_attr( $label ) . '"' . $extra . '>';
		};

		switch ( $field['type'] ) {
			case 'textarea':
				$html = '<textarea class="rf-rfi__box" id="' . esc_attr( $id ) . '" rows="4" aria-label="' . esc_attr( $label ) . '">' . esc_textarea( $scalar ) . '</textarea>';
				break;

			case 'email':
				$html = $box( 'email', $scalar, [ 'autocomplete' => 'off' ] );
				break;

			case 'phone':
				$html = $box( 'tel', $scalar );
				break;

			case 'url':
				$html = $box( 'url', $scalar );
				break;

			case 'number':
			case 'rating':
				$html = $box( 'number', $scalar, array_filter( [ 'step' => 'any', 'min' => 'rating' === $field['type'] ? 0 : $field['min'], 'max' => 'rating' === $field['type'] ? 5 : $field['max'] ], static function ( $v ) {
					return null !== $v;
				} ) + [ 'inputmode' => 'decimal' ] );
				break;

			case 'currency':
				$html = $box( 'text', $scalar, [ 'inputmode' => 'decimal' ] );
				break;

			case 'date':
				// A stay or several days keep their own text ("2026-07-01 to 2026-07-04").
				$html = 'single' === ( $field['calendar'] ?? 'single' ) ? $box( 'date', substr( $scalar, 0, 10 ) ) : $box( 'text', $scalar );
				break;

			case 'time':
				$html = $box( 'time', substr( $scalar, 0, 5 ) );
				break;

			case 'datetime':
				$html = $box( 'datetime-local', str_replace( ' ', 'T', substr( $scalar, 0, 16 ) ) );
				break;

			case 'toggle':
				$html = '<label class="rf-rfi__check"><input type="checkbox" value="1"' . ( '1' === $scalar ? ' checked' : '' ) . '><span>' . esc_html( $label ) . '</span></label>';
				break;

			case 'name':
				$html = '';

				foreach ( Schema::NAME_PARTS as $part ) {
					if ( in_array( $part, (array) ( $field['parts'] ?? [ 'first', 'last' ] ), true ) ) {
						$html .= '<input class="rf-rfi__box" type="text" data-part="' . esc_attr( $part ) . '" value="' . esc_attr( is_array( $raw ) ? (string) ( $raw[ $part ] ?? '' ) : '' ) . '" aria-label="' . esc_attr( $label . ': ' . $part ) . '" placeholder="' . esc_attr( ucfirst( $part ) ) . '">';
					}
				}

				$html = '<div class="rf-rfi__parts">' . $html . '</div>';
				break;

			case 'select':
				$html = '<select class="rf-rfi__box" id="' . esc_attr( $id ) . '" aria-label="' . esc_attr( $label ) . '"><option value="">' . esc_html__( '— None —', 'refraction' ) . '</option>';

				foreach ( $field['options'] as $option ) {
					$html .= '<option value="' . esc_attr( $option['value'] ) . '"' . selected( $scalar, $option['value'], false ) . '>' . esc_html( $option['label'] ) . '</option>';
				}

				$html .= '</select>';
				break;

			case 'radio':
				$html = '<div class="rf-rfi__choices" role="radiogroup" aria-label="' . esc_attr( $label ) . '">';

				foreach ( $field['options'] as $i => $option ) {
					$html .= '<label class="rf-rfi__check"><input type="radio" name="' . esc_attr( $id ) . '" value="' . esc_attr( $option['value'] ) . '"' . checked( $scalar, $option['value'], false ) . '><span>' . esc_html( $option['label'] ) . '</span></label>';
				}

				$html .= '</div>';
				break;

			case 'checkbox':
				$times = array_count_values( array_map( 'strval', array_filter( is_array( $raw ) ? $raw : [ $raw ], 'is_scalar' ) ) );
				$html = '<div class="rf-rfi__choices" role="group" aria-label="' . esc_attr( $label ) . '">';

				foreach ( $field['options'] as $option ) {
					$count = (int) ( $times[ $option['value'] ] ?? 0 );
					$max = (int) ( $field['option_extras'][ $option['value'] ]['qty'] ?? 0 );
					$html .= '<div class="rf-rfi__choice"><label class="rf-rfi__check"><input type="checkbox" value="' . esc_attr( $option['value'] ) . '"' . ( $count ? ' checked' : '' ) . '><span>' . esc_html( $option['label'] ) . '</span></label>';

					// A choice with a number field: how many.
					if ( $max > 0 ) {
						/* translators: %s: A choice's name. */
						$html .= '<input class="rf-rfi__qty" type="number" min="1" max="' . esc_attr( (string) $max ) . '" step="1" inputmode="numeric" value="' . esc_attr( (string) max( 1, $count ) ) . '" aria-label="' . esc_attr( sprintf( __( 'How many: %s', 'refraction' ), $option['label'] ) ) . '">';
					}

					$html .= '</div>';
				}

				$html .= '</div>';
				break;

			default:
				$html = $box( 'text', $scalar );
		}

		return '<div class="rf-rfi" data-key="' . esc_attr( $field['key'] ) . '" data-type="' . esc_attr( $field['type'] ) . '">' . $html . '<div class="rf-rfi__error" role="alert" hidden></div></div>';
	}
}

<?php
namespace Refraction\Modules\FormBuilder\Classes;

use Refraction\Core\Utils\Icons;
use Refraction\Icons_Manager;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Prints a form: every field kind, groups, repeaters and the layout blocks. Shared by the admin record form and the
 * public form so both look and behave the same.
 *
 * Context (all optional):
 *   admin   bool                 admin screen (hidden fields are shown as text, uploads list existing files)
 *   files   array<path,list>     stored file descriptors by field path (admin edit)
 *   file_url callable            descriptor => download URL (admin edit)
 *   hidden  array<key,string>    resolved value of hidden fields (public form)
 *   type_styles array            the definition's styles shared by field type
 */
class Field_Renderer {

	/**
	 * A library picture without the theme's own inline size (0.200.0): Twenty Twenty-One writes width and height into every
	 * picture's style, which no stylesheet beats, so Picture height did nothing there and the cards grew as tall as the page.
	 *
	 * @param int    $id
	 * @param string $size
	 * @param array  $attr
	 * @return string
	 */
	private static function picture( $id, $size, array $attr ) {
		$plain = static function ( $attributes ) {
			unset( $attributes['style'] );

			return $attributes;
		};

		add_filter( 'wp_get_attachment_image_attributes', $plain, PHP_INT_MAX );
		$html = wp_get_attachment_image( $id, $size, false, $attr );
		remove_filter( 'wp_get_attachment_image_attributes', $plain, PHP_INT_MAX );

		return $html;
	}

	/** The title of a step, group or repeater in the tag the owner chose (div, p, h2 to h6); hidden titles stay for screen readers. */
	public static function heading( array $field, string $class ): string {
		$tag = in_array( $field['label_tag'], Schema::LABEL_TAGS, true ) ? $field['label_tag'] : 'div';

		return '<' . $tag . ' class="' . esc_attr( $class . ( $field['hide_label'] ? ' screen-reader-text' : '' ) ) . '">' . esc_html( $field['label'] ) . '</' . $tag . '>';
	}

	/** The owner's description, printed under the label. */
	public static function description( array $field, string $id ): string {
		return '' === $field['description'] ? '' : '<p class="rfb-description" id="' . esc_attr( $id . '-desc' ) . '">' . esc_html( $field['description'] ) . '</p>';
	}

	/** Heading and description of a step (used by the public form and the admin form). */
	/** A field's name, with its Tool Tip after it (0.153.0). */
	public static function label_text( array $field, string $id ): string {
		return esc_html( $field['label'] ) . ( empty( $field['tip'] ) ? '' : self::tip( $field['tip'], $id . '-tip', '', $field ) );
	}

	/**
	 * A tooltip (0.153.0): a trigger (an icon, or words) that shows a bubble with the paragraphs while it is pointed at,
	 * focused or tapped. The bubble is in the page for screen readers (aria-describedby) and placed by frontend.js.
	 *
	 * @param array{paras:string[],trigger:string,icon:string,icon_custom:array|null,position:string} $tip
	 */
	public static function tip( array $tip, string $id, string $class = '', array $field = [] ): string {
		$icon = '';

		if ( 'custom' === $tip['icon'] && $tip['icon_custom'] ) {
			$icon = (string) Icons_Manager::try_get_icon_html( $tip['icon_custom'], [ 'aria-hidden' => 'true' ] );

			if ( '' !== $icon && wp_style_is( 'refraction-icons-' . $tip['icon_custom']['library'], 'registered' ) ) {
				wp_enqueue_style( 'refraction-icons-' . $tip['icon_custom']['library'] );
			}
		}

		// The info icon: when asked for, for a custom icon that draws nothing, and when there is nothing else to point at.
		if ( '' === $icon && ( 'none' !== $tip['icon'] || '' === $tip['trigger'] ) ) {
			$icon = '<svg viewBox="0 0 20 20" width="1em" height="1em" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="8.6" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="6.1" r="1.15" fill="currentColor"/><path d="M10 9v5.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
		}

		$words = '' !== $tip['trigger'] ? '<span class="rfb-tip-words">' . esc_html( $tip['trigger'] ) . '</span>' : '<span class="screen-reader-text">' . esc_html__( 'More information', 'refraction' ) . '</span>';
		$paras = implode( '', array_map( static function ( $para ) {
			return '<span class="rfb-tip-p">' . nl2br( esc_html( trim( $para ) ) ) . '</span>';
		}, $tip['paras'] ) );

		// Spans only: the tooltip sits inside labels and legends, where blocks and buttons are not allowed.
		return ' <span class="rfb-tip' . ( '' !== $class ? ' ' . esc_attr( $class ) : '' ) . ( '' !== $tip['trigger'] ? ' has-words' : '' ) . '" data-rfb-tip data-rfb-tip-pos="' . esc_attr( $tip['position'] ) . '"' . ( 'box' === ( $field['tip_on'] ?? '' ) ? ' data-rfb-tip-on="box"' : '' ) . ( 'click' === ( $field['tip_open'] ?? '' ) ? ' data-rfb-tip-open="click"' : '' ) . '><span class="rfb-tip-trigger" role="button" tabindex="0" aria-expanded="false" aria-describedby="' . esc_attr( $id ) . '">' . ( '' !== $icon ? '<span class="rfb-tip-icon">' . $icon . '</span>' : '' ) . $words . '</span><span class="rfb-tip-bubble" role="tooltip" id="' . esc_attr( $id ) . '">' . $paras . '</span></span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts.
	}

	public static function step_head( array $field ): string {
		return '<div class="rfb-step-head rfb-t-step" data-rfb-key="' . esc_attr( $field['key'] ) . '">' . self::heading( $field, 'rfb-step-title' ) . self::description( $field, 'rfb-step-' . $field['key'] ) . '</div>';
	}

	/**
	 * @param array[] $fields Fields to print.
	 * @param array   $values Current values keyed by field key (null/absent uses the default).
	 * @param string  $prefix Input name prefix, for example "values" or "values[address]".
	 * @param array   $errors Messages keyed by field path.
	 * @param string  $path   Path of the container these fields sit in ("" at the top).
	 */
	public static function render_fields( array $fields, array $values, string $prefix, array $errors = [], array $ctx = [], string $path = '' ): void {
		foreach ( $fields as $field ) {
			// Accordion and Tabs only arrange their fields: the fields keep this scope's input names and values.
			if ( Schema::is_host( $field['type'] ) ) {
				self::host( $field, $values, $prefix, $errors, $ctx, $path );
				continue;
			}

			$key = $field['key'];
			$here = '' === $path ? $key : $path . '.' . $key;
			$value = array_key_exists( $key, $values ) ? $values[ $key ] : null;
			self::render( $field, $value, $prefix . '[' . $key . ']', $errors, $ctx, $here );
		}
	}

	/**
	 * @param array             $field Cleaned field.
	 * @param string|array|null $value Current value (null: the default).
	 * @param string            $name  Full input name of this field.
	 * @param array             $errors Messages keyed by field path.
	 * @param string            $path  Dotted path of this field ("address.street", "rows.0.name").
	 */
	public static function render( array $field, $value, string $name, array $errors = [], array $ctx = [], string $path = '' ): void {
		$type = $field['type'];
		$error = (string) ( $errors[ $path ] ?? '' );
		$id = 'rfb-' . trim( (string) preg_replace( '/[^a-z0-9_]+/i', '-', $name ), '-' );
		$classes = [ 'rfb-field', 'rfb-w-' . $field['width'], 'rfb-t-' . $type ];

		if ( in_array( $type, [ 'radio', 'checkbox' ], true ) && '' !== Field_Style::choice_class( $field, (array) ( $ctx['type_styles'] ?? [] ) ) ) {
			$classes[] = Field_Style::choice_class( $field, (array) ( $ctx['type_styles'] ?? [] ) );
		}

		if ( in_array( $type, [ 'radio', 'checkbox' ], true ) && 'list' !== ( $field['choice_look'] ?? 'list' ) ) {
			$classes[] = 'rfb-look-' . $field['choice_look'];

			if ( ! empty( $field['choice_full'] ) ) {
				$classes[] = 'rfb-choice-full';
			}
		}

		if ( '' !== $field['css_class'] ) {
			$classes[] = $field['css_class'];
		}

		if ( isset( Schema::LOOKS[ $type ] ) ) {
			$classes[] = 'rfb-lays';
		}

		if ( '' !== $error ) {
			$classes[] = 'has-error';
		}

		$attrs = ' class="' . esc_attr( implode( ' ', $classes ) ) . '" data-rfb-key="' . esc_attr( $field['key'] ) . '" data-rfb-type="' . esc_attr( $type ) . '"';

		if ( ! empty( $field['conditions']['enabled'] ) ) {
			$attrs .= ' data-rfb-cond="' . esc_attr( (string) wp_json_encode( $field['conditions'] ) ) . '"';
		}

		// A choice field with prices: a Total that adds up prices counts it (0.122.0).
		if ( Schema::counts_in_total( $field ) ) {
			$attrs .= ' data-rfb-priced';
		}

		// Changes with the answers (0.126.0): each row ready for the script (pictures as URLs, icons as HTML, prices written).
		if ( ! empty( $field['swaps'] ) ) {
			$attrs .= ' data-rfb-choice-swaps="' . esc_attr( (string) wp_json_encode( self::choice_swaps( $field, $ctx ) ) ) . '"';
		}

		if ( Schema::is_step( $type ) ) {
			echo self::step_head( $field ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts.
			return;
		}

		// Layout blocks.
		if ( Schema::is_layout( $type ) ) {
			echo '<div' . $attrs . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts.

			if ( 'heading' === $type ) {
				$text = $field['from_card'] && isset( $ctx['card'] ) ? $ctx['card']['label'] : ( '' !== $field['content'] ? $field['content'] : $field['label'] );
				echo '<h' . (int) $field['level'] . ' class="rfb-heading">' . esc_html( $text ) . '</h' . (int) $field['level'] . '>';
			} elseif ( 'badge' === $type ) {
				echo '' !== $field['content'] ? '<span class="rfb-badge-pill">' . esc_html( $field['content'] ) . '</span>' : '';
			} elseif ( 'price' === $type ) {
				echo self::price( $field, $ctx ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts.
			} elseif ( 'paragraph' === $type ) {
				echo '<p class="rfb-paragraph">' . nl2br( esc_html( $field['content'] ) ) . '</p>';
			} elseif ( 'html' === $type ) {
				echo '<div class="rfb-html">' . wp_kses_post( $field['content'] ) . '</div>';
			} elseif ( 'image' === $type ) {
				echo self::image( $field ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from WordPress image markup and escaped parts.
			} elseif ( 'icon_list' === $type ) {
				echo self::icon_list( $field ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from bundled icons and escaped parts.
			} elseif ( 'summary' === $type ) {
				// Filled by the script with the answers given so far (labels and values), for a last look before sending.
				echo '<div class="rfb-summary" data-rfb-summary data-rfb-empty="' . esc_attr__( 'Your answers will show here.', 'refraction' ) . '">' . ( '' !== $field['content'] ? '<div class="rfb-summary-title">' . esc_html( $field['content'] ) . '</div>' : '' ) . '<dl class="rfb-summary-list" role="group"></dl></div>';
			} else {
				echo '<hr class="rfb-divider">';
			}

			echo '</div>';
			return;
		}

		$described = '';
		$described .= '' !== $field['description'] ? $id . '-desc ' : '';
		$described .= '' !== $field['help'] ? $id . '-help ' : '';
		$described .= '' !== $error ? $id . '-error' : '';
		$described_attr = '' !== trim( $described ) ? ' aria-describedby="' . esc_attr( trim( $described ) ) . '"' : '';
		$required = $field['required'] ? ' required aria-required="true"' : '';
		$label_class = 'rfb-label' . ( $field['required'] ? ' is-required' : '' ) . ( $field['hide_label'] ? ' screen-reader-text' : '' );

		// Hidden fields.
		if ( 'hidden' === $type ) {
			$shown = $value ?? ( $ctx['hidden'][ $field['key'] ] ?? $field['default'] );

			if ( ! empty( $ctx['admin'] ) ) {
				echo '<div' . $attrs . '><label class="' . esc_attr( $label_class ) . '"' . self::mark( $field ) . ' for="' . esc_attr( $id ) . '">' . self::label_text( $field, $id ) . ' <span class="rfb-muted">(' . esc_html__( 'hidden field', 'refraction' ) . ')</span></label><input class="rfb-input" type="text" id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '" value="' . esc_attr( (string) $shown ) . '"></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			} else {
				echo '<input type="hidden" name="' . esc_attr( $name ) . '" value="' . esc_attr( (string) $shown ) . '" data-rfb-key="' . esc_attr( $field['key'] ) . '">';
			}

			return;
		}

		echo '<div' . $attrs . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped

		if ( 'total' === $type ) {
			self::total( $field, $value, $id, $label_class, $ctx );
			echo '</div>';
			return;
		}

		if ( 'promo' === $type ) {
			self::promo( $field, $value, $name, $id, $label_class, $required, $described_attr, $ctx );
			echo '</div>';
			return;
		}

		if ( 'account' === $type ) {
			self::account( $field, $value, $name, $id, $label_class, $error, $ctx );
			echo '</div>';
			return;
		}

		if ( 'group' === $type ) {
			echo '<fieldset class="rfb-group"><legend class="rfb-legend">' . self::heading( $field, 'rfb-legend-text' ) . '</legend>' . self::description( $field, $id ) . '<div class="rfb-form-grid" data-rfb-scope>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			self::render_fields( $field['children'], is_array( $value ) ? $value : [], $name, $errors, $ctx, $path );
			echo '</div></fieldset>';
		} elseif ( 'repeater' === $type ) {
			self::repeater( $field, is_array( $value ) ? $value : [], $name, $errors, $ctx, $path, $id );
		} elseif ( 'choice_set' === $type ) {
			self::choice_set( $field, $value, $name, $id, $errors, $ctx, $path );
		} elseif ( 'file' === $type ) {
			self::file( $field, $id, $required, $described_attr, $label_class, $path, $ctx );
		} elseif ( 'signature' === $type ) {
			self::signature( $field, $name, $id, $label_class, $described_attr, $path, $ctx );
		} elseif ( 'name' === $type ) {
			self::name( $field, is_array( $value ) ? $value : [], $name, $id, $label_class, $described_attr );
		} elseif ( in_array( $type, [ 'radio', 'checkbox' ], true ) ) {
			// Required (0.147.0): a radio list is checked by the browser; a checkbox list needs one ticked (frontend.js).
			$need_one = $field['required'] && 'checkbox' === $type ? ' data-rfb-need-one' : '';
			// Fewest and most choices (0.200.0): the script says when there are too few and holds the others at the most.
			$need_one .= ! empty( $field['picks_min'] ) || ! empty( $field['picks_max'] ) ? ' data-rfb-picks="' . (int) $field['picks_min'] . '-' . (int) $field['picks_max'] . '"' : '';
			echo '<fieldset class="rfb-choice"' . $need_one . $described_attr . '><legend class="' . esc_attr( $label_class ) . '"' . self::mark( $field ) . '>' . self::label_text( $field, $id ) . '</legend>' . self::description( $field, $id ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			$value = null === $value ? ( 'checkbox' === $type ? [] : $field['default'] ) : $value;
			$picked = array_map( 'strval', array_filter( (array) $value, 'is_scalar' ) );
			$times = array_count_values( $picked );
			$suffix = 'radio' === $type ? '' : '[]';

			$columns = (int) ( $field['choice_columns'] ?? 0 );
			$money = self::money( $field, $ctx );
			// The selection mark's own icon (0.156.0), last in each choice (the name stays right after the input).
			$mark = self::mark_icon( $field );
			echo '<div class="rfb-choice-options"' . ( $columns ? ' style="--rfb-ch-cols:' . $columns . '"' : '' ) . '>';

			foreach ( $field['options'] as $index => $option ) {
				$option_id = $id . '-' . $index;
				$extra = $field['option_extras'][ $option['value'] ] ?? null;
				// The label stays right after the input: the Summary reads it from there.
				$off = $extra && ! empty( $extra['off'] ) ? ' data-rfb-off="' . esc_attr( (string) wp_json_encode( $extra['off'] ) ) . '"' : '';
				// A number field on the choice (Choices (many), 0.153.0): how many, up to its highest.
				$qty = 'checkbox' === $type && $extra ? (int) ( $extra['qty'] ?? 0 ) : 0;
				echo '<label class="rfb-check' . ( ! empty( $field['arrange'] ) ? ' is-arranged' : '' ) . ( $extra && $extra['icon'] ? ' has-icon' : '' ) . ( $qty ? ' has-qty' : '' ) . ( '' !== ( $extra['tip'] ?? '' ) ? ' has-tip' : '' ) . ( $extra && '' !== $extra['badge'] ? ' has-badge' : '' ) . ( '' !== $mark ? ' has-mark-icon' : '' ) . '" for="' . esc_attr( $option_id ) . '"' . $off . '><input type="' . esc_attr( $type ) . '" id="' . esc_attr( $option_id ) . '" name="' . esc_attr( $name . $suffix ) . '" value="' . esc_attr( $option['value'] ) . '" data-rfb-label="' . esc_attr( $option['label'] ) . '"' . self::number_attr( $option ) . ( $qty && ! empty( $extra['qty_prices'] ) ? ' data-rfb-qty-prices="' . esc_attr( (string) wp_json_encode( [ 'rows' => $extra['qty_prices'], 'after' => $extra['qty_after'] ] ) ) . '"' : '' ) . checked( in_array( $option['value'], $picked, true ), true, false ) . ( $field['required'] && 'radio' === $type ? ' required' : '' ) . ( $extra && '' !== $extra['text'] ? ' aria-describedby="' . esc_attr( $option_id . '-text' ) . '"' : '' ) . '>' . self::option_inside( $field, $option, $extra, $option_id, $money, self::option_qty( $qty, (int) ( $times[ $option['value'] ] ?? 0 ), $option, $name, $option_id ) ) . ( '' !== $off ? '<span class="rfb-opt-off" hidden>' . esc_html( '' !== $extra['off_text'] ? $extra['off_text'] : __( 'Not available', 'refraction' ) ) . '</span>' : '' ) . self::option_tip( $extra, $option_id, $field ) . $mark . '</label>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}

			echo '</div></fieldset>';
		} elseif ( 'toggle' === $type ) {
			$value = null === $value ? $field['default'] : $value;
			echo '<input type="hidden" name="' . esc_attr( $name ) . '" value="0">';
			echo '<label class="rfb-switch" for="' . esc_attr( $id ) . '"><input type="checkbox" id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '" value="1"' . checked( '1' === (string) $value, true, false ) . $required . $described_attr . '><span class="rfb-switch-track" aria-hidden="true"></span><span class="rfb-switch-text' . ( $field['required'] ? ' is-required' : '' ) . '"' . self::mark( $field ) . '>' . self::label_text( $field, $id ) . '</span></label>' . self::description( $field, $id ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		} else {
			$value = null === $value ? $field['default'] : $value;
			echo '<label class="' . esc_attr( $label_class ) . '"' . self::mark( $field ) . ' for="' . esc_attr( $id ) . '">' . self::label_text( $field, $id ) . self::unit_price( $field, $ctx, $value ) . '</label>' . self::description( $field, $id ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			$icon = in_array( $field['type'], [ 'country', 'currency', 'address' ], true ) || 'search' === ( $field['look'] ?? '' ) ? '' : self::field_icon( $field );
			// Layout (0.201.0): the box has a width and a side of its own.
			$lays = isset( Schema::LOOKS[ $type ] );
			echo $lays ? '<div class="rfb-lay">' : '';

			// An icon at the left of the box (0.93.0): the box keeps its own markup, the icon sits over its padding.
			if ( '' !== $icon ) {
				echo '<div class="rfb-icon-box' . ( 'textarea' === $field['type'] ? ' is-tall' : '' ) . '">' . $icon; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}

			self::control( $field, $value, $name, $id, $required, $described_attr, $ctx );

			if ( '' !== $icon ) {
				echo '</div>';
			}

			echo $lays ? '</div>' : '';
		}

		if ( '' !== $field['help'] ) {
			echo '<p class="rfb-help" id="' . esc_attr( $id . '-help' ) . '">' . esc_html( $field['help'] ) . '</p>';
		}

		if ( '' !== $error ) {
			echo '<p class="rfb-error" id="' . esc_attr( $id . '-error' ) . '" role="alert">' . esc_html( $error ) . '</p>';
		}

		echo '</div>';
	}

	/** The single input of a plain field. */
	private static function control( array $field, $value, string $name, string $id, string $required, string $described_attr, array $ctx = [] ): void {
		$type = $field['type'];
		$look = $field['look'] ?? '';

		if ( 'currency' === $type ) {
			self::amount( $field, $value, $name, $id, $required, $described_attr, $ctx );
			return;
		}

		if ( 'address' === $type ) {
			self::address( $field, $value, $name, $id, $required, $described_attr, $ctx );
			return;
		}

		if ( 'textarea' === $type ) {
			echo '<textarea class="rfb-input" rows="' . (int) ( $field['rows'] ?? 4 ) . '" id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '" placeholder="' . esc_attr( $field['placeholder'] ) . '"' . ( ! empty( $field['autogrow'] ) ? ' data-rfb-autogrow' : '' ) . self::chars_attributes( $field ) . $required . $described_attr . '>' . esc_textarea( (string) $value ) . '</textarea>' . self::chars_count( $field, (string) $value ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			return;
		}

		if ( 'select' === $type ) {
			// Buttons, or a list with a search box (0.201.0): the script draws them over this list, which keeps the answer.
			if ( 'buttons' === $look ) {
				echo self::pick( 'buttons' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			} elseif ( 'search' === $look ) {
				$icon = self::field_icon( $field );
				echo '<div class="rfb-flag-box' . ( '' !== $icon ? ' has-icon' : '' ) . '" data-rfb-search>' . $icon; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}

			echo '<select class="rfb-input" id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '"' . $required . $described_attr . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			echo '<option value="">' . esc_html( '' !== $field['placeholder'] ? $field['placeholder'] : __( 'Select...', 'refraction' ) ) . '</option>';

			$money = self::money( $field, $ctx );

			// A Dropdown choice's price (0.153.0) after its name, when Show the prices is on; it always counts.
			foreach ( $field['options'] as $option ) {
				$price = $field['option_extras'][ $option['value'] ]['price'] ?? null;
				$shown = null !== $price && ! empty( $field['choice_prices'] ) ? ' — ' . Money::display( $price, $money ) : '';
				echo '<option value="' . esc_attr( $option['value'] ) . '" data-rfb-label="' . esc_attr( $option['label'] ) . '"' . self::number_attr( $option ) . ( '' !== $shown ? ' data-rfb-price="' . esc_attr( (string) $price ) . '"' : '' ) . selected( (string) $value, $option['value'], false ) . '>' . esc_html( $option['label'] . $shown ) . '</option>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}

			echo '</select>' . ( '' !== $look ? '</div>' : '' );
			return;
		}

		if ( 'time' === $type && '' !== $look ) {
			self::times( $field, (string) $value, $name, $id, $required . $described_attr );
			return;
		}

		if ( 'country' === $type ) {
			$flag = ! empty( $field['country_flag'] );
			$code = strtolower( (string) $value );
			$icon = self::field_icon( $field );
			$boxed = $flag || '' !== $icon;
			$list = Schema::countries( $field );
			$first = count( array_intersect_key( array_flip( $field['country_first'] ?? [] ), $list ) );

			// An answer given before the list was made shorter stays.
			if ( isset( Countries::all()[ strtoupper( $code ) ] ) ) {
				$list += [ strtoupper( $code ) => Countries::all()[ strtoupper( $code ) ] ];
			}

			if ( 'buttons' === $look ) {
				$boxed = true;
				echo self::pick( 'buttons', $flag ? ' data-rfb-pick-flags="' . esc_url( REFRACTION_ASSETS_URL . 'lib/flag-icons/4x3/' ) . '"' : '' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			} elseif ( $boxed ) {
				// The chosen country's flag at the left of the box (bundled SVGs); before one is chosen, the field's icon. With
				// the flag on, the script also turns the list into one with a flag beside each country (initCountry).
				$flags = REFRACTION_ASSETS_URL . 'lib/flag-icons/4x3/';
				$known = $flag && isset( Countries::all()[ strtoupper( $code ) ] );
				echo '<div class="rfb-flag-box' . ( '' !== $icon ? ' has-icon' : '' ) . '"' . ( $flag ? ' data-rfb-flags="' . esc_url( $flags ) . '"' : '' ) . ( $first ? ' data-rfb-first="' . (int) $first . '"' : '' ) . '>' . $icon; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts.
				echo $flag ? '<img class="rfb-flag" alt="" width="24" height="18" src="' . esc_url( $known ? $flags . $code . '.svg' : '' ) . '"' . ( $known ? '' : ' hidden' ) . '>' : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}

			echo '<select class="rfb-input" id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '" autocomplete="country"' . $required . $described_attr . '><option value="">' . esc_html( '' !== $field['placeholder'] ? $field['placeholder'] : __( 'Select a country...', 'refraction' ) ) . '</option>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped

			foreach ( $list as $iso => $label ) {
				echo '<option value="' . esc_attr( $iso ) . '"' . selected( strtoupper( (string) $value ), $iso, false ) . '>' . esc_html( $label ) . '</option>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}

			echo '</select>' . ( $boxed ? '</div>' : '' );
			return;
		}

		if ( 'rating' === $type && 'stars' === ( $field['rating_look'] ?? '' ) ) {
			// Five radios drawn as stars (0.200.0): arrow keys, screen readers and the browser's checks work as for any choice.
			echo '<div class="rfb-stars" role="radiogroup" id="' . esc_attr( $id ) . '" aria-label="' . esc_attr( $field['label'] ) . '"' . $described_attr . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped

			for ( $stars = 1; $stars <= 5; $stars++ ) {
				/* translators: %d: how many stars. */
				$words = sprintf( _n( '%d star', '%d stars', $stars, 'refraction' ), $stars );
				echo '<label class="rfb-star"><input type="radio" name="' . esc_attr( $name ) . '" value="' . (int) $stars . '"' . checked( (string) $value, (string) $stars, false ) . $required . '><svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z"/></svg><span class="screen-reader-text">' . esc_html( $words ) . '</span></label>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}

			echo '</div>';
			return;
		}

		if ( 'rating' === $type ) {
			echo '<select class="rfb-input" id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '"' . $required . $described_attr . '><option value="">' . esc_html__( 'No rating', 'refraction' ) . '</option>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped

			for ( $stars = 1; $stars <= 5; $stars++ ) {
				echo '<option value="' . (int) $stars . '"' . selected( (string) $value, (string) $stars, false ) . '>' . esc_html( str_repeat( '★', $stars ) . ' (' . $stars . ')' ) . '</option>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}

			echo '</select>';
			return;
		}

		$html_types = [
			'text' => 'text', 'email' => 'email', 'phone' => 'tel', 'url' => 'url', 'date' => 'date', 'time' => 'time',
			'datetime' => 'datetime-local', 'number' => 'number', 'currency' => 'number',
		];
		$attributes = '';

		if ( 'number' === $type || 'currency' === $type ) {
			$attributes .= ' step="' . ( 'currency' === $type ? '0.01' : ( ! empty( $field['stepper'] ) || '' !== $look ? Schema::number_text( ! empty( $field['jump'] ) ? $field['jump'] : 1.0 ) : 'any' ) ) . '" inputmode="decimal"';
			$attributes .= null !== $field['min'] ? ' min="' . esc_attr( (string) $field['min'] ) . '"' : '';
			$attributes .= null !== $field['max'] ? ' max="' . esc_attr( (string) $field['max'] ) . '"' : '';
		}

		$attributes .= self::when_attributes( $field ) . self::chars_attributes( $field );

		// What the browser can fill in by itself (0.200.0; a phone had it only with a pattern).
		$known = [ 'email' => 'email', 'url' => 'url', 'phone' => '' === ( $field['phone_pattern'] ?? '' ) ? 'tel' : '' ];
		$attributes .= ! empty( $known[ $type ] ) ? ' autocomplete="' . $known[ $type ] . '"' : '';

		if ( ! empty( $field['picker'] ) && '' === $look ) {
			// The form's own calendar and clock (bundled flatpickr, frontend.js initPicker); the browser's own is the fallback.
			$attributes .= ' data-rfb-picker="' . esc_attr( $type ) . '"';
			wp_enqueue_script( 'flatpickr' );
			wp_enqueue_style( 'flatpickr' );
		}

		if ( 'phone' === $type && '' !== ( $field['phone_pattern'] ?? '' ) ) {
			// Brackets, spaces and dashes are added while typing (frontend.js); the server keeps the number as sent.
			$attributes .= ' data-rfb-phone="' . esc_attr( $field['phone_pattern'] ) . '" maxlength="' . strlen( $field['phone_pattern'] ) . '" inputmode="tel" autocomplete="tel"';
		}
		$list = '';

		if ( '' !== ( $field['address_part'] ?? '' ) ) {
			// A City, State or Zip box of an Address (0.165.0): a picked suggestion fills it (frontend.js initAddress).
			$fill = [ 'city' => 'address-level2', 'state' => 'address-level1', 'postcode' => 'postal-code', 'country' => 'country-name' ];
			$attributes .= ' data-rfb-addr-part="' . esc_attr( $field['address_part'] ) . '" autocomplete="' . esc_attr( $fill[ $field['address_part'] ] ?? 'on' ) . '"';
		}

		if ( 'text' === $type && ! empty( $field['suggestions'] ) ) {
			// Typing suggestions from the site's own list (no outside address service).
			$list = $id . '-list';
			$attributes .= ' list="' . esc_attr( $list ) . '" autocomplete="off"';
		}

		// A stay, a flight or several days is one text answer ("2026-11-16 to 2026-11-20"): a date box can not hold it.
		$html_type = 'date' === $type && 'single' !== ( $field['calendar'] ?? 'single' ) ? 'text' : ( $html_types[ $type ] ?? 'text' );
		$input = '<input class="rfb-input" type="' . esc_attr( $html_type ) . '" id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '" value="' . esc_attr( (string) $value ) . '" placeholder="' . esc_attr( $field['placeholder'] ) . '"' . $attributes . $required . $described_attr . '>';

		if ( 'number' === $type && ! empty( $field['unit_prices'] ) ) {
			// A price for each number (0.155.0): the script reads the table (tablePrice) for a Total amount and the Itemization.
			$table = wp_json_encode( [ 'rows' => $field['unit_prices'], 'after' => $field['unit_prices_after'] ?? 'step' ] );
			$input = str_replace( '<input class="rfb-input"', '<input class="rfb-input" data-rfb-price-each="0" data-rfb-price-table="' . esc_attr( (string) $table ) . '"', $input );
		} elseif ( 'number' === $type && null !== ( $field['unit_price'] ?? null ) ) {
			// What one costs (0.154.0): the script counts the number times this in a Total amount and the Itemization.
			$input = str_replace( '<input class="rfb-input"', '<input class="rfb-input" data-rfb-price-each="' . esc_attr( (string) $field['unit_price'] ) . '"', $input );
		}

		if ( 'slider' === $look ) {
			$input = self::slider( $field, $input, $value, $id );
		} elseif ( 'number' === $type && 'buttons' === $look ) {
			$input = self::pick( 'buttons', '', '' !== $field['affix_text'] && 'left' === $field['affix_side'] ? 'is-left' : '' ) . $input . ( '' !== $field['affix_text'] ? '<span class="rfb-num-text">' . esc_html( $field['affix_text'] ) . '</span>' : '' ) . '</div>';
		} elseif ( 'strip' === $look ) {
			$input = self::pick( 'strip', ' data-rfb-days="' . (int) $field['strip_days'] . '"' ) . $input . '</div>';
		} elseif ( 'parts' === $look ) {
			$year = (int) Schema::now()->format( 'Y' );
			$years = [ $field['year_from'] ?: ( empty( $field['no_past'] ) && ! $field['notice_hours'] ? $year - 100 : $year ), $field['year_to'] ?: $year + 5 ];
			$input = self::pick( 'parts', ' data-rfb-order="' . esc_attr( $field['parts_order'] ) . '" data-rfb-years="' . min( $years ) . '-' . max( $years ) . '"' ) . $input . '</div>';
		}

		if ( 'number' === $type && '' === $look && '' !== ( $field['affix_text'] ?? '' ) ) {
			// Words beside the number, inside the box (0.154.0): the box is drawn around both; the number is as wide as it is.
			$text = '<span class="rfb-num-text" id="' . esc_attr( $id . '-unit' ) . '">' . esc_html( $field['affix_text'] ) . '</span>';
			$input = str_replace( '<input class="rfb-input"', '<input class="rfb-num-input"', $input );
			$input = preg_replace( '/^<input /', '<input style="--rfb-num-ch:' . max( 1, min( 12, strlen( '' !== (string) $value ? (string) $value : $field['placeholder'] ) ) ) . '" ', $input );
			$input = '<span class="rfb-input rfb-num-affix is-' . esc_attr( $field['affix_side'] ) . '" data-rfb-affix>' . ( 'left' === $field['affix_side'] ? $text . $input : $input . $text ) . '</span>';
		}

		if ( 'number' === $type && ! empty( $field['stepper'] ) ) {
			// A minus and a plus button around the box (the script wires them; without it the box still takes a number).
			// Full width in grey, both at the right, or small arrows at the right (0.201.0).
			$by = Schema::number_text( ! empty( $field['jump'] ) ? $field['jump'] : 1.0 );
			$input = '<div class="rfb-count' . ( '' !== ( $field['stepper_look'] ?? '' ) ? ' rfb-count--' . esc_attr( $field['stepper_look'] ) : '' ) . '" data-rfb-count><button type="button" class="rfb-count-btn" data-rfb-step="-' . esc_attr( $by ) . '" aria-label="' . esc_attr__( 'One less', 'refraction' ) . '" tabindex="-1">&minus;</button>' . $input . '<button type="button" class="rfb-count-btn" data-rfb-step="' . esc_attr( $by ) . '" aria-label="' . esc_attr__( 'One more', 'refraction' ) . '" tabindex="-1">+</button></div>';
		}

		echo $input; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts.

		if ( '' !== $list ) {
			echo '<datalist id="' . esc_attr( $list ) . '">';

			foreach ( $field['suggestions'] as $suggestion ) {
				echo '<option value="' . esc_attr( $suggestion ) . '"></option>';
			}

			echo '</datalist>';
		}

		echo self::chars_count( $field, (string) $value ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Numbers only.
	}

	/** The start of a field the script draws in another way (0.201.0, frontend.js initPick); its box keeps the answer. */
	private static function pick( string $look, string $attributes = '', string $class = '' ): string {
		return '<div class="rfb-pick is-' . $look . ( '' !== $class ? ' ' . $class : '' ) . '" data-rfb-pick="' . $look . '"' . $attributes . '>';
	}

	/** A Time as a dropdown of times or buttons (0.201.0), in Morning, Afternoon and Evening when asked. */
	private static function times( array $field, string $value, string $name, string $id, string $attributes ): void {
		$times = Schema::times( $field );

		if ( preg_match( '/^\d{2}:\d{2}$/', $value ) && ! in_array( $value, $times, true ) ) {
			$times[] = $value;
			sort( $times );
		}

		$groups = [ '' => $times ];

		if ( ! empty( $field['group_times'] ) ) {
			$groups = array_filter( [
				__( 'Morning', 'refraction' ) => array_filter( $times, static fn( $time ) => $time < '12:00' ),
				__( 'Afternoon', 'refraction' ) => array_filter( $times, static fn( $time ) => $time >= '12:00' && $time < '17:00' ),
				__( 'Evening', 'refraction' ) => array_filter( $times, static fn( $time ) => $time >= '17:00' ),
			] );
		}

		$html = '<select class="rfb-input" id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '"' . $attributes . '><option value="">' . esc_html__( 'Select a time...', 'refraction' ) . '</option>';

		foreach ( $groups as $label => $list ) {
			$html .= '' !== $label ? '<optgroup label="' . esc_attr( $label ) . '">' : '';

			foreach ( $list as $time ) {
				$html .= '<option value="' . esc_attr( $time ) . '"' . selected( $value, $time, false ) . '>' . esc_html( Schema::clock_text( $time, ! empty( $field['clock12'] ) ) ) . '</option>';
			}

			$html .= '' !== $label ? '</optgroup>' : '';
		}

		$html .= '</select>';
		echo 'buttons' === $field['look'] ? self::pick( 'buttons' ) . $html . '</div>' : $html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts.
	}

	/** A Number as a slider (0.201.0): the number beside it, its words, and the lowest and highest under it. */
	private static function slider( array $field, string $input, $value, string $id ): string {
		$number = is_numeric( $value ) ? max( $field['min'], min( $field['max'], (float) $value ) ) : $field['min'];
		$at = $field['max'] > $field['min'] ? round( ( $number - $field['min'] ) / ( $field['max'] - $field['min'] ) * 100, 2 ) : 0;
		$input = (string) preg_replace( [ '/class="rfb-input"/', '/type="number"/', '/ value="[^"]*"/', '/ placeholder="[^"]*"/', '/ inputmode="decimal"/' ], [ 'class="rfb-slide-input"', 'type="range"', ' value="' . Schema::number_text( $number ) . '"', '', '' ], $input, 1 );
		$words = '' !== $field['affix_text'] ? '<span class="rfb-num-text">' . esc_html( $field['affix_text'] ) . '</span>' : '';
		$shown = '<span class="rfb-slide-num">' . esc_html( Schema::number_text( $number ) ) . '</span>';

		return '<div class="rfb-slide" data-rfb-slide style="--rfb-at:' . $at . '%;--rfb-sl-ch:' . max( strlen( Schema::number_text( $field['min'] ) ), strlen( Schema::number_text( $field['max'] ) ) ) . '">' . $input
			. '<output class="rfb-slide-value' . ( 'left' === $field['affix_side'] ? ' is-left' : '' ) . '" for="' . esc_attr( $id ) . '">' . ( 'left' === $field['affix_side'] ? $words . $shown : $shown . $words ) . '</output>'
			. ( ! empty( $field['slide_ends'] ) ? '<span class="rfb-slide-ends" aria-hidden="true"><span>' . esc_html( Schema::number_text( $field['min'] ) ) . '</span><span>' . esc_html( Schema::number_text( $field['max'] ) ) . '</span></span>' : '' ) . '</div>';
	}

	/** The fewest and most characters of a Text or Long text (0.200.0). */
	private static function chars_attributes( array $field ): string {
		return ( ! empty( $field['chars_min'] ) ? ' data-rfb-chars-min="' . (int) $field['chars_min'] . '"' : '' ) . ( ! empty( $field['chars_max'] ) ? ' maxlength="' . (int) $field['chars_max'] . '"' : '' );
	}

	/** The count of characters under the box ("3 / 20"), kept by the script while typing (0.200.0). */
	private static function chars_count( array $field, string $value ): string {
		return empty( $field['chars_count'] ) ? '' : '<span class="rfb-chars" data-rfb-chars>' . mb_strlen( str_replace( "\r\n", "\n", $value ) ) . ( $field['chars_max'] ? ' / ' . (int) $field['chars_max'] : '' ) . '</span>';
	}

	/** A Number field's price beside its label: "$25 each" (0.154.0), or the price of the number in the box (0.155.0). */
	private static function unit_price( array $field, array $ctx, $value = '' ): string {
		if ( 'number' !== $field['type'] || empty( $field['unit_price_shown'] ) ) {
			return '';
		}

		$money = self::money( $field, $ctx );

		if ( ! empty( $field['unit_prices'] ) ) {
			// A price for each number (0.155.0): the price of the number in the box, written again by the script as it changes.
			$price = Schema::table_price( $field['unit_prices'], (string) ( $field['unit_prices_after'] ?? 'step' ), is_numeric( $value ) ? (float) $value : 0.0 );
			$live = wp_json_encode( [ 'symbol' => $money['currency_symbol'], 'after' => 'after' === $money['currency_position'], 'money' => Money::js( $money ) ] );

			return ' <span class="rfb-unit-price is-table"><span class="rfb-opt-price"' . self::follows_form( $field ) . ' data-rfb-price="' . esc_attr( (string) $price ) . '" data-rfb-price-live="' . esc_attr( (string) $live ) . '">' . esc_html( Money::display( $price, $money ) ) . '</span></span>';
		}

		/* translators: %s: a price, such as $25 */
		$each = esc_html__( '%s each', 'refraction' );

		return ' <span class="rfb-unit-price">' . sprintf( $each, '<span class="rfb-opt-price"' . self::follows_form( $field ) . ' data-rfb-price="' . esc_attr( (string) $field['unit_price'] ) . '">' . esc_html( Money::display( $field['unit_price'], $money ) ) . '</span>' ) . '</span>';
	}

	/**
	 * The selection mark's own icon (0.156.0) for tiles, cards and image cards: '<span class="rfb-mark">' with the icon,
	 * or '' (the Look's own dot, radio or check is drawn by CSS then).
	 */
	private static function mark_icon( array $field ): string {
		if ( empty( $field['mark_icon'] ) || ! in_array( $field['choice_look'] ?? '', [ 'tiles', 'cards', 'images' ], true ) ) {
			return '';
		}

		$html = (string) Icons_Manager::try_get_icon_html( $field['mark_icon'], [ 'aria-hidden' => 'true' ] );

		if ( '' === $html ) {
			return '';
		}

		if ( wp_style_is( 'refraction-icons-' . $field['mark_icon']['library'], 'registered' ) ) {
			wp_enqueue_style( 'refraction-icons-' . $field['mark_icon']['library'] );
		}

		return '<span class="rfb-mark" aria-hidden="true">' . $html . '</span>';
	}

	/** The number a choice or card adds to a Total, as a data attribute (nothing when it has none). */
	/** The icon at the left of a field's box (0.93.0); '' when it has none (a number with minus and plus has none). */
	private static function field_icon( array $field, string $key = 'icon' ): string {
		$icon = $field[ $key ] ?? null;

		if ( empty( $icon ) || ( 'number' === $field['type'] && ! empty( $field['stepper'] ) ) || in_array( $field['look'] ?? '', [ 'buttons', 'slider', 'strip', 'parts' ], true ) ) {
			return '';
		}

		$html = (string) Icons_Manager::try_get_icon_html( $icon, [ 'aria-hidden' => 'true' ] );

		if ( '' === $html ) {
			return '';
		}

		if ( wp_style_is( 'refraction-icons-' . $icon['library'], 'registered' ) ) {
			wp_enqueue_style( 'refraction-icons-' . $icon['library'] );
		}

		return '<span class="rfb-field-icon" aria-hidden="true">' . $html . '</span>';
	}

	/**
	 * What a choice shows after its input: its name (with its price), the Look's parts and its number field. With
	 * Place the parts yourself (0.154.0) the parts go in rows of three places each (top, middle, bottom; left, center,
	 * right); every place names the parts it holds (data-rfb-slot), so a part added later by the script lands there.
	 */
	private static function option_inside( array $field, array $option, ?array $extra, string $option_id, array $money, string $qty ): string {
		$with_image = 'images' === ( $field['choice_look'] ?? '' );

		if ( empty( $field['arrange'] ) ) {
			return '<span class="rfb-opt-label">' . esc_html( $option['label'] ) . self::option_price( $field, $extra, $money ) . '</span>' . ( $extra ? self::option_extra( $extra, $option_id, $with_image ) : '' ) . $qty;
		}

		$arrange = $field['arrange'];
		$parts = ( $extra ? self::option_parts( $extra, $option_id, $with_image ) : [] ) + [
			'price' => ltrim( self::option_price( $field, $extra, $money ) ),
			'qty' => $qty,
		];
		// The name stays right after the input (the script reads it there); hidden, only screen readers have it.
		$out = 'hidden' === $arrange['name'] ? '<span class="rfb-opt-label screen-reader-text">' . esc_html( $option['label'] ) . '</span>' : '';
		$parts['name'] = '' === $out ? '<span class="rfb-opt-label">' . esc_html( $option['label'] ) . '</span>' : '';

		foreach ( [ 'top', 'middle', 'bottom' ] as $row ) {
			$cells = '';
			$used = false;

			foreach ( [ 'left', 'center', 'right' ] as $col ) {
				$slot = array_keys( $arrange, $row . '-' . $col, true );
				$used = $used || $slot;
				$cells .= '<span class="rfb-arr-cell is-' . $col . '"' . ( $slot ? ' data-rfb-slot="' . esc_attr( implode( ' ', $slot ) ) . '"' : '' ) . '>' . implode( '', array_map( static function ( $part ) use ( $parts ) {
					return $parts[ $part ] ?? '';
				}, $slot ) ) . '</span>';
			}

			$out .= $used ? '<span class="rfb-arr rfb-arr-' . $row . '">' . $cells . '</span>' : '';
		}

		// A badge on the top edge, as without places.
		return $out . ( 'edge' === $arrange['badge'] ? ( $parts['badge'] ?? '' ) : '' );
	}

	/** The picture, icon, line of text and badge of one choice (0.92.0); the look decides where each sits. */
	private static function option_extra( array $extra, string $option_id, bool $with_image = false ): string {
		return implode( '', self::option_parts( $extra, $option_id, $with_image ) );
	}

	/**
	 * A choice's picture and icon (media), line of text and badge, each as markup ('' when it has none).
	 *
	 * @return array{media:string,text:string,badge:string}
	 */
	private static function option_parts( array $extra, string $option_id, bool $with_image = false ): array {
		$out = '';

		// Image cards show the choice's picture (decorative: the name says what it is).
		if ( $with_image && $extra['image'] && wp_attachment_is_image( $extra['image'] ) ) {
			$out .= '<span class="rfb-opt-media">' . self::picture( $extra['image'], 'medium_large', [ 'alt' => '', 'loading' => 'lazy', 'class' => 'rfb-opt-img' ] ) . '</span>';
		}

		if ( $extra['icon'] ) {
			$html = (string) Icons_Manager::try_get_icon_html( $extra['icon'], [ 'aria-hidden' => 'true' ] );

			if ( '' !== $html ) {
				// Font libraries (Font Awesome) need their stylesheet; Solar and Phosphor load their own.
				if ( wp_style_is( 'refraction-icons-' . $extra['icon']['library'], 'registered' ) ) {
					wp_enqueue_style( 'refraction-icons-' . $extra['icon']['library'] );
				}

				$out .= '<span class="rfb-opt-icon" aria-hidden="true">' . $html . '</span>';
			}
		}

		return [
			'media' => $out,
			'text' => '' !== $extra['text'] ? '<span class="rfb-opt-text" id="' . esc_attr( $option_id . '-text' ) . '">' . esc_html( $extra['text'] ) . '</span>' : '',
			'badge' => '' !== $extra['badge'] ? '<span class="rfb-opt-badge">' . esc_html( $extra['badge'] ) . '</span>' : '',
		];
	}

	/** A choice's own tooltip (0.153.0): an i in its corner. A blank line starts another paragraph. */
	private static function option_tip( ?array $extra, string $option_id, array $field ): string {
		if ( ! $extra || '' === ( $extra['tip'] ?? '' ) ) {
			return '';
		}

		$icon = $extra['tip_icon'] ?? 'info';
		$custom = $extra['tip_icon_custom'] ?? null;
		// Its own trigger, icon and position (0.158.0); what opens it: its own, else the field's.
		$opens = [
			'tip_on' => '' !== ( $extra['tip_on'] ?? '' ) ? $extra['tip_on'] : ( $field['tip_on'] ?? '' ),
			'tip_open' => '' !== ( $extra['tip_open'] ?? '' ) ? $extra['tip_open'] : ( $field['tip_open'] ?? '' ),
		];

		return self::tip( [
			'paras' => preg_split( '/\n\s*\n/', $extra['tip'] ),
			'trigger' => (string) ( $extra['tip_trigger'] ?? '' ),
			'icon' => 'custom' === $icon && ! $custom ? 'info' : $icon,
			'icon_custom' => $custom,
			'position' => (string) ( $extra['tip_position'] ?? 'auto' ),
		], $option_id . '-tip', 'rfb-opt-tip', $opens );
	}

	/**
	 * A choice's number field (0.153.0): minus, the number and plus. More than 0 ticks the choice (frontend.js), and the
	 * number is sent beside the field's answer as values[key__qty][choice].
	 */
	private static function option_qty( int $max, int $count, array $option, string $name, string $option_id ): string {
		if ( $max < 1 ) {
			return '';
		}

		$qty_name = preg_replace( '/\]$/', '__qty]', $name ) . '[' . $option['value'] . ']';

		return '<span class="rfb-count rfb-opt-qty" data-rfb-count data-rfb-qty><button type="button" class="rfb-count-btn" data-rfb-step="-1" aria-label="' . esc_attr( sprintf( /* translators: %s: a choice */ __( 'One less: %s', 'refraction' ), $option['label'] ) ) . '">&minus;</button><input type="number" class="rfb-input rfb-qty-input" id="' . esc_attr( $option_id . '-qty' ) . '" name="' . esc_attr( $qty_name ) . '" value="' . (int) min( $max, $count ) . '" min="0" max="' . (int) $max . '" step="1" inputmode="numeric" aria-label="' . esc_attr( sprintf( /* translators: %s: a choice */ __( 'How many: %s', 'refraction' ), $option['label'] ) ) . '"><button type="button" class="rfb-count-btn" data-rfb-step="1" aria-label="' . esc_attr( sprintf( /* translators: %s: a choice */ __( 'One more: %s', 'refraction' ), $option['label'] ) ) . '">+</button></span>';
	}

	/**
	 * The text a required field shows after its label when it is not the usual * (0.122.0), read by the stylesheet
	 * (content: attr(data-rfb-mark)).
	 */
	public static function mark( array $field ): string {
		return ! empty( $field['required'] ) && '' !== (string) ( $field['required_mark'] ?? '' ) ? ' data-rfb-mark="' . esc_attr( $field['required_mark'] ) . '"' : '';
	}

	/** The money format this field writes in: the form's, with the field's own symbol when it picked one (0.122.0). */
	private static function money( array $field, array $ctx ): array {
		return Money::for_field( Money::config( (array) ( $ctx['money'] ?? [] ) ), $field );
	}

	/** Marks an amount that follows the form's symbol, so the editor can show a changed Form settings > Currency at once. */
	private static function follows_form( array $field ): string {
		return '' === (string) ( $field['currency'] ?? '' ) ? ' data-rfb-cur' : '';
	}

	/** A choice field's Changes with the answers as the script reads them. */
	private static function choice_swaps( array $field, array $ctx ): array {
		$money = self::money( $field, $ctx );
		$rows = [];

		foreach ( $field['swaps'] as $swap ) {
			$row = [ 'match' => $swap['conditions']['match'], 'rules' => $swap['conditions']['rules'], 'value' => $swap['value_of'] ];

			if ( '' !== $swap['label'] ) {
				$row['label'] = $swap['label'];
			}

			if ( '' !== $swap['text'] ) {
				$row['text'] = $swap['text'];
			}

			if ( '' !== $swap['badge'] ) {
				$row['badge'] = $swap['badge'];
			}

			if ( null !== $swap['price'] ) {
				$row['price'] = (float) $swap['price'];
				$row['priceText'] = ! empty( $field['choice_prices'] ) ? Money::display( $swap['price'], $money ) : '';
			}

			if ( $swap['image'] && wp_attachment_is_image( $swap['image'] ) ) {
				$row['img'] = [ 'src' => (string) wp_get_attachment_image_url( $swap['image'], 'medium_large' ), 'srcset' => (string) wp_get_attachment_image_srcset( $swap['image'], 'medium_large' ) ];
			}

			if ( $swap['icon'] ) {
				$html = (string) Icons_Manager::try_get_icon_html( $swap['icon'], [ 'aria-hidden' => 'true' ] );

				if ( '' !== $html ) {
					$row['icon'] = $html;
				}
			}

			$rows[] = $row;
		}

		return $rows;
	}

	/** A choice's price beside its name (0.122.0), inside the name so the Summary reads "Car Tours £55". */
	private static function option_price( array $field, ?array $extra, array $cfg ): string {
		if ( empty( $field['choice_prices'] ) || ! $extra || null === ( $extra['price'] ?? null ) ) {
			return '';
		}

		return ' <span class="rfb-opt-price"' . self::follows_form( $field ) . ' data-rfb-price="' . esc_attr( (string) $extra['price'] ) . '">' . esc_html( Money::display( $extra['price'], $cfg ) ) . '</span>';
	}

	private static function number_attr( array $option ): string {
		return isset( $option['number'] ) && null !== $option['number'] ? ' data-rfb-n="' . esc_attr( (string) (float) $option['number'] ) . '"' : '';
	}

	/** min, max and step of a date, time or date-and-time box, and the closed weekdays for the script. */
	private static function when_attributes( array $field ): string {
		$type = $field['type'];

		if ( ! in_array( $type, [ 'date', 'time', 'datetime' ], true ) ) {
			return '';
		}

		$out = '';

		if ( 'time' !== $type ) {
			$limits = Schema::when_limits( $field );
			$today = Schema::now()->format( 'Y-m-d' );

			if ( $field['notice_hours'] > 0 ) {
				$out .= ' min="' . esc_attr( 'date' === $type ? $limits['min_date'] : $limits['min_datetime'] ) . '"';
			} elseif ( ! empty( $field['no_past'] ) ) {
				// No past days (0.96.0): today is the earliest.
				$out .= ' min="' . esc_attr( 'date' === $type ? $today : $today . 'T00:00' ) . '"';
			}

			// The booking calendar (0.96.0): its kind, dates that can not be booked, nights, days, shown on the page.
			if ( ! empty( $field['unavailable'] ) ) {
				$out .= ' data-rfb-unavailable="' . esc_attr( (string) wp_json_encode( $field['unavailable'] ) ) . '"';
			}

			if ( 'date' === $type && 'single' !== $field['calendar'] ) {
				$out .= ' data-rfb-calendar="' . esc_attr( $field['calendar'] ) . '"';
				$out .= 'range' === $field['calendar'] ? ' data-rfb-nights="' . esc_attr( $field['min_nights'] . ',' . $field['max_nights'] ) . '"' : '';
				$out .= 'multiple' === $field['calendar'] && $field['max_picks'] > 0 ? ' data-rfb-picks="' . (int) $field['max_picks'] . '"' : '';
			}

			$out .= ! empty( $field['inline'] ) ? ' data-rfb-inline' : '';
			// The calendar's layout (0.201.0): months side by side, weeks from Monday.
			$out .= ! empty( $field['months'] ) ? ' data-rfb-months="' . (int) $field['months'] . '"' : '';
			$out .= ! empty( $field['monday'] ) ? ' data-rfb-monday' : '';
			$out .= '' !== $limits['max_date'] ? ' max="' . esc_attr( 'date' === $type ? $limits['max_date'] : $limits['max_date'] . 'T23:59' ) . '"' : '';
			$out .= $field['closed_days'] ? ' data-rfb-closed="' . esc_attr( implode( ',', $field['closed_days'] ) ) . '"' : '';
		}

		if ( 'date' !== $type ) {
			$out .= 'time' === $type && '' !== $field['time_min'] ? ' min="' . esc_attr( $field['time_min'] ) . '"' : '';
			$out .= 'time' === $type && '' !== $field['time_max'] ? ' max="' . esc_attr( $field['time_max'] ) . '"' : '';
			$out .= '' !== $field['time_min'] || '' !== $field['time_max'] ? ' data-rfb-hours="' . esc_attr( ( '' !== $field['time_min'] ? $field['time_min'] : '00:00' ) . '-' . ( '' !== $field['time_max'] ? $field['time_max'] : '23:59' ) ) . '"' : '';
			$out .= ! empty( $field['clock12'] ) ? ' data-rfb-clock12' : '';
			$out .= $field['time_step'] > 0 ? ' step="' . (int) ( $field['time_step'] * 60 ) . '"' : '';
		}

		return $out;
	}

	/**
	 * A Total: the amount the answers come to, worked out by the script as the visitor answers (the formula and rules ride
	 * along as JSON) and again by the server, whose figure is stored. Nothing is posted.
	 */
	private static function total( array $field, $value, string $id, string $label_class, array $ctx ): void {
		$cfg = self::money( $field, $ctx );
		$per = Money::per_label( $field['per'], $field['per_label'] );
		$shown = is_numeric( $value ) ? Money::display( $value, $cfg, $field['per'], $field['per_label'] ) : $field['no_price'];
		$config = [
			'formula' => $field['formula'],
			'rules' => $field['rules'],
			'none' => $field['no_price'],
			'symbol' => $cfg['currency_symbol'],
			'after' => 'after' === $cfg['currency_position'],
			'per' => $per,
			'money' => Money::js( $cfg ),
		] + ( ! empty( $field['sum_prices'] ) ? [ 'prices' => $field['sum_keys'] ] : [] );

		echo '<span class="' . esc_attr( $label_class ) . '"' . self::mark( $field ) . ' id="' . esc_attr( $id ) . '-label">' . self::label_text( $field, $id ) . '</span>' . self::description( $field, $id ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo '<output class="rfb-total"' . self::follows_form( $field ) . ' aria-labelledby="' . esc_attr( $id ) . '-label" aria-live="polite" data-rfb-total="' . esc_attr( (string) wp_json_encode( $config ) ) . '"><span class="rfb-total-amount">' . esc_html( $shown ) . '</span></output>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped parts.
	}

	/**
	 * A Promo code (0.159.0): a box and an Apply button. Apply asks the site whether the code is good
	 * (Shortcodes::promo_check); the codes never reach the page, except in the editor's preview of a form not saved yet,
	 * where the editor tries them in the browser. A good code lowers the Total amount and shows in the Itemization.
	 */
	private static function promo( array $field, $value, string $name, string $id, string $label_class, string $required, string $described_attr, array $ctx ): void {
		$slug = (string) ( $ctx['collection'] ?? '' );
		$cfg = self::money( $field, $ctx );
		$config = [
			'ok' => $field['promo_ok'],
			'bad' => $field['promo_bad'],
			/* translators: {min}: the lowest total, an amount. */
			'need' => __( 'This code needs a total of at least {min}.', 'refraction' ),
			'symbol' => $cfg['currency_symbol'],
			'after' => 'after' === $cfg['currency_position'],
			'money' => Money::js( $cfg ),
		];

		$editing = class_exists( 'Refraction\\Plugin' ) && isset( \Refraction\Plugin::$instance->editor ) && \Refraction\Plugin::$instance->editor->is_edit_mode();

		if ( '' !== $slug && function_exists( 'admin_url' ) && ! $editing ) {
			$config['url'] = add_query_arg( [ 'action' => Shortcodes::ACTION_PROMO, 'collection' => $slug, 'field' => $field['key'] ], admin_url( 'admin-ajax.php' ) );
		} elseif ( function_exists( 'current_user_can' ) && current_user_can( 'edit_posts' ) ) {
			// The editor's preview (editors only): the codes as set in the panel, tried in the browser.
			$config['codes'] = array_map( static function ( array $row ): array {
				return [ 'code' => $row['code'], 'kind' => $row['kind'], 'value' => $row['value'], 'min' => $row['min_total'] ];
			}, $field['promo_codes'] );
		}

		$typed = is_scalar( $value ) ? (string) $value : '';
		$icon = self::field_icon( $field );

		echo '<label class="' . esc_attr( $label_class ) . '"' . self::mark( $field ) . ' for="' . esc_attr( $id ) . '">' . self::label_text( $field, $id ) . '</label>' . self::description( $field, $id ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo '<div class="rfb-promo" data-rfb-promo="' . esc_attr( (string) wp_json_encode( $config ) ) . '"><div class="rfb-promo-row">';
		echo '' !== $icon ? '<div class="rfb-input-wrap has-icon">' . $icon : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped icon markup.
		echo '<input class="rfb-input rfb-promo-input" type="text" id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '" value="' . esc_attr( $typed ) . '" placeholder="' . esc_attr( $field['placeholder'] ) . '" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40"' . $required . $described_attr . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Fixed attributes.
		echo '' !== $icon ? '</div>' : '';
		echo '<button type="button" class="rfb-btn rfb-btn-primary rfb-promo-apply' . ( '' !== ( $field['promo_class'] ?? '' ) ? ' ' . esc_attr( $field['promo_class'] ) : '' ) . '">' . esc_html( $field['promo_button'] ) . '</button>';
		echo '<button type="button" class="rfb-promo-remove" hidden>' . esc_html( $field['promo_remove'] ) . '</button>';
		echo '</div><p class="rfb-promo-msg" aria-live="polite"></p></div>';
	}

	/** The Amount input: a text box that writes 1,200.50 as you type, with the currency symbol and the period beside it. */
	private static function amount( array $field, $value, string $name, string $id, string $required, string $described_attr, array $ctx ): void {
		$cfg = self::money( $field, $ctx );
		$text = '' === (string) $value || ! is_numeric( $value ) ? (string) $value : Money::format( $value, $cfg );
		$per = Money::per_label( $field['per'], $field['per_label'] );
		// The currency symbol beside the box only when the field asks for it (0.94.0); an icon in the box can take its place.
		$symbol = ! empty( $field['currency_symbol'] ) && '' !== $cfg['currency_symbol'] ? '<span class="rfb-amount-affix rfb-amount-symbol"' . self::follows_form( $field ) . ' aria-hidden="true">' . esc_html( $cfg['currency_symbol'] ) . '</span>' : '';
		$icon = self::field_icon( $field );
		$limits = ( null !== $field['min'] ? ' data-rfb-min="' . esc_attr( (string) $field['min'] ) . '"' : '' ) . ( null !== $field['max'] ? ' data-rfb-max="' . esc_attr( (string) $field['max'] ) . '"' : '' );

		echo '<div class="rfb-amount' . ( 'after' === $cfg['currency_position'] ? ' is-after' : '' ) . '">' . ( 'after' === $cfg['currency_position'] ? '' : $symbol ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped above.
		echo '' !== $icon ? '<div class="rfb-icon-box rfb-amount-input">' . $icon : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts.
		echo '<input class="rfb-input' . ( '' !== $icon ? '' : ' rfb-amount-input' ) . '" type="text" inputmode="decimal" autocomplete="off" data-rfb-amount id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '" value="' . esc_attr( $text ) . '" placeholder="' . esc_attr( $field['placeholder'] ) . '"' . $limits . $required . $described_attr . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo '' !== $icon ? '</div>' : '';
		echo 'after' === $cfg['currency_position'] ? $symbol : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped above.
		echo '' !== $per ? '<span class="rfb-amount-affix rfb-amount-per">' . esc_html( $per ) . '</span>' : '';
		echo '</div>';
	}

	/**
	 * The Address box (0.123.0): a combobox whose list shows the addresses that match what is typed. A short list rides
	 * with the page; a long one (or a file) is searched by the site (Shortcodes::address_search) as the visitor types.
	 */
	private static function address( array $field, $value, string $name, string $id, string $required, string $described_attr, array $ctx ): void {
		$lines = Address::lines( $field );
		$slug = (string) ( $ctx['collection'] ?? '' );
		$config = [ 'min' => $field['address_min'], 'max' => $field['address_max'], 'none' => __( 'No address matches. Keep typing, or check the spelling.', 'refraction' ) ];

		if ( ( count( $lines ) > Address::INLINE || Address::is_online( $field ) ) && '' !== $slug && function_exists( 'admin_url' ) ) {
			$config['url'] = add_query_arg( [ 'action' => Shortcodes::ACTION_ADDRESS, 'collection' => $slug, 'field' => $field['key'] ], admin_url( 'admin-ajax.php' ) );
		} elseif ( Address::is_online( $field ) && function_exists( 'current_user_can' ) && current_user_can( 'edit_posts' ) ) {
			// The editor's preview: the lookup is tried with the field's settings as they are (editors only).
			$config['url'] = add_query_arg( [ 'action' => Shortcodes::ACTION_ADDRESS, 'preview' => 1, 'nonce' => wp_create_nonce( Shortcodes::ACTION_ADDRESS ), 'source' => 'osm', 'near' => $field['address_near'], 'country' => $field['address_country'], 'max' => $field['address_max'] ], admin_url( 'admin-ajax.php' ) );
			$config['list'] = null;
			$config['hint'] = __( 'Type in the box to try the address lookup.', 'refraction' );
		} else {
			// The editor's preview has no saved form to ask: it searches the first addresses of the list.
			$config['list'] = array_slice( $lines, 0, Address::INLINE );
		}

		if ( ! empty( $field['address_strict'] ) ) {
			$config['strict'] = __( 'Choose an address from the list.', 'refraction' );
		}

		if ( ! empty( $field['address_parts'] ) ) {
			// City, State and Zip boxes (0.165.0): part => their field keys; the box itself then takes only the street.
			$config['parts'] = (object) array_intersect_key( $field['address_keys'], array_flip( $field['address_parts'] ) );
		}

		$value = null === $value ? $field['default'] : $value;
		$list = $id . '-addresses';
		$icon = self::field_icon( $field );

		echo '<div class="rfb-address" data-rfb-address="' . esc_attr( (string) wp_json_encode( $config ) ) . '">';
		echo '' !== $icon ? '<div class="rfb-icon-box">' . $icon : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts.
		echo '<input class="rfb-input" type="text" id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '" value="' . esc_attr( (string) $value ) . '" placeholder="' . esc_attr( $field['placeholder'] ) . '" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="' . esc_attr( $list ) . '"' . $required . $described_attr . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo '' !== $icon ? '</div>' : '';
		echo '<ul class="rfb-address-list" id="' . esc_attr( $list ) . '" role="listbox" aria-label="' . esc_attr( $field['label'] ) . '" hidden></ul></div>';
	}

	/**
	 * The Account field (0.165.0): a bar of tabs (Guest Booking, Create an account, Sign in) and under it the chosen
	 * one's boxes. The answer is the chosen tab (a hidden input); the passwords are posted as rfb_account[key][...],
	 * outside the form's values, so they are never saved. Boxes of the tabs not chosen are disabled (not sent, not
	 * checked). A visitor signed in already sees who they are instead.
	 */
	private static function account( array $field, $value, string $name, string $id, string $label_class, string $error, array $ctx = [] ): void {
		$set = $field['account'];
		$words = $set['words'];
		$editing = class_exists( 'Refraction\\Plugin' ) && isset( \Refraction\Plugin::$instance->editor ) && \Refraction\Plugin::$instance->editor->is_edit_mode();
		$member = $editing ? 'member' === $set['preview'] : function_exists( 'is_user_logged_in' ) && is_user_logged_in();
		$chosen = is_scalar( $value ) && in_array( (string) $value, $set['tabs'], true ) ? (string) $value : $set['first'];
		$chosen = $editing && in_array( $set['preview'], $set['tabs'], true ) ? $set['preview'] : $chosen;
		$secret = 'rfb_account[' . $field['key'] . ']';
		$config = [
			/* translators: %d: the fewest characters. */
			'short' => sprintf( __( 'Choose a password of at least %d characters.', 'refraction' ), $set['min'] ),
			'mismatch' => __( 'The passwords do not match.', 'refraction' ),
			// Sign in without leaving the form (0.166.0), then fill in and lock the visitor's details.
			'signin' => '' !== (string) ( $ctx['collection'] ?? '' ) && function_exists( 'admin_url' ) ? add_query_arg( [ 'action' => Shortcodes::ACTION_SIGNIN, 'collection' => $ctx['collection'] ], admin_url( 'admin-ajax.php' ) ) : '',
			'field' => $field['key'],
			'fill' => $set['fill'],
			'lock' => $set['fill'] && $set['lock'],
			'roles' => Account::ROLES,
			'member' => $words['member'],
			'signing' => $words['signing'],
			'empty' => __( 'Enter your username or email address and your password.', 'refraction' ),
			'failed' => __( 'Signing in did not work. Please try again.', 'refraction' ),
		];

		// A visitor who is signed in already gets their details in the form at once (not in the editor's preview).
		if ( ! $editing && $set['fill'] && function_exists( 'is_user_logged_in' ) && is_user_logged_in() ) {
			$config['details'] = Account::details( wp_get_current_user() );
		}

		echo '<span class="' . esc_attr( $label_class ) . '" id="' . esc_attr( $id ) . '-label">' . self::label_text( $field, $id ) . '</span>' . self::description( $field, $id ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped parts.
		echo '<div class="rfb-account' . ( $member ? ' is-member' : '' ) . '" data-rfb-account="' . esc_attr( (string) wp_json_encode( $config ) ) . '" role="group" aria-labelledby="' . esc_attr( $id ) . '-label">';

		if ( $member ) {
			$user = function_exists( 'wp_get_current_user' ) ? wp_get_current_user() : null;
			$who = $user && $user->exists() ? $user->display_name : __( 'Your name', 'refraction' );
			echo '<input type="hidden" name="' . esc_attr( $name ) . '" value="member" data-rfb-account-value>';
			echo '<p class="rfb-account-member">' . esc_html( str_replace( '{name}', $who, $words['member'] ) ) . '</p></div>';
			echo '' !== $error ? '<p class="rfb-error" role="alert">' . esc_html( $error ) . '</p>' : '';
			return;
		}

		echo '<input type="hidden" name="' . esc_attr( $name ) . '" value="' . esc_attr( $chosen ) . '" data-rfb-account-value>';
		echo '<div class="rfb-account-tabs" role="tablist">';

		foreach ( $set['tabs'] as $tab ) {
			$on = $tab === $chosen;
			echo '<button type="button" class="rfb-account-tab' . ( $on ? ' is-active' : '' ) . '" role="tab" id="' . esc_attr( $id . '-tab-' . $tab ) . '" aria-controls="' . esc_attr( $id . '-' . $tab ) . '" aria-selected="' . ( $on ? 'true' : 'false' ) . '" tabindex="' . ( $on ? '0' : '-1' ) . '" data-rfb-account-tab="' . esc_attr( $tab ) . '">' . esc_html( $words[ $tab ] ) . '</button>';
		}

		echo '</div>';

		foreach ( $set['tabs'] as $tab ) {
			$on = $tab === $chosen;
			$off = $on ? '' : ' disabled';
			echo '<div class="rfb-account-panel rfb-account-' . esc_attr( $tab ) . '" id="' . esc_attr( $id . '-' . $tab ) . '" role="tabpanel" aria-labelledby="' . esc_attr( $id . '-tab-' . $tab ) . '" data-rfb-account-panel="' . esc_attr( $tab ) . '"' . ( $on ? '' : ' hidden' ) . '>';
			$text = '' !== $set['texts'][ $tab ] ? '<p class="rfb-account-text">' . esc_html( $set['texts'][ $tab ] ) . '</p>' : '';

			if ( 'register' === $tab ) {
				echo '<div class="rfb-account-boxes">';
				echo '<div class="rfb-account-box"><label class="rfb-label" for="' . esc_attr( $id ) . '-pass">' . esc_html( $words['pass'] ) . '</label><input class="rfb-input" type="password" id="' . esc_attr( $id ) . '-pass" name="' . esc_attr( $secret ) . '[pass]" autocomplete="new-password" minlength="' . (int) $set['min'] . '" required aria-required="true" data-rfb-pass' . $off . '></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				echo '<div class="rfb-account-box"><label class="rfb-label" for="' . esc_attr( $id ) . '-pass2">' . esc_html( $words['pass2'] ) . '</label><input class="rfb-input" type="password" id="' . esc_attr( $id ) . '-pass2" name="' . esc_attr( $secret ) . '[pass2]" autocomplete="new-password" required aria-required="true" data-rfb-pass2' . $off . '></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				echo '</div>';
			} elseif ( 'signin' === $tab ) {
				// 0.166.0: Username / Email Address, Password, the link and a Sign in button, in a box of its own.
				$forgot = function_exists( 'wp_lostpassword_url' ) ? wp_lostpassword_url() : '';
				echo '<div class="rfb-account-signin-box">';
				echo '<div class="rfb-account-box"><label class="rfb-label" for="' . esc_attr( $id ) . '-login">' . esc_html( $words['login'] ) . '</label><input class="rfb-input" type="text" id="' . esc_attr( $id ) . '-login" name="' . esc_attr( $secret ) . '[login]" autocomplete="username" autocapitalize="none" spellcheck="false" data-rfb-login' . $off . '></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				echo '<div class="rfb-account-box"><label class="rfb-label" for="' . esc_attr( $id ) . '-signin">' . esc_html( $words['signin_pass'] ) . '</label><input class="rfb-input" type="password" id="' . esc_attr( $id ) . '-signin" name="' . esc_attr( $secret ) . '[signin]" autocomplete="current-password" required aria-required="true" data-rfb-signin-pass' . $off . '></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				echo '' !== $forgot ? '<a class="rfb-account-forgot" href="' . esc_url( $forgot ) . '" target="_blank" rel="noopener">' . esc_html( $words['forgot'] ) . '</a>' : '';
				echo self::account_button( $set ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped inside.
				echo '<p class="rfb-account-status" role="status" aria-live="polite" data-rfb-account-status hidden></p>';
				echo '</div>';
			}

			echo $text . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped above.
		}

		echo '</div>';
		echo '' !== $error ? '<p class="rfb-error" role="alert">' . esc_html( $error ) . '</p>' : '';
	}

	/** The Account field's Sign in button: the Button settings' classes, its text and icon (0.166.0). */
	private static function account_button( array $set ): string {
		$icon = '';

		if ( ! empty( $set['button_icon'] ) && class_exists( Icons_Manager::class ) ) {
			$html = (string) Icons_Manager::try_get_icon_html( $set['button_icon'], [ 'aria-hidden' => 'true' ] );
			$icon = '' !== $html ? '<span class="rfb-btn-icon" aria-hidden="true">' . $html . '</span>' : '';
		}

		$text = '<span class="rfb-btn-text">' . esc_html( $set['button'] ) . '</span>';
		$class = 'rfb-btn rfb-btn-primary rfb-account-signin-btn' . ( '' !== $set['button_class'] ? ' ' . $set['button_class'] : '' ) . ( '' !== $icon ? ' has-icon' : '' );

		return '<button type="button" class="' . esc_attr( $class ) . '" data-rfb-account-signin>' . ( $set['button_after'] ? $text . $icon : $icon . $text ) . '</button>';
	}

	/** The panel ids and open state helpers shared by Accordion and Tabs. */
	private static function host( array $field, array $values, string $prefix, array $errors, array $ctx, string $path ): void {
		$type = $field['type'];
		$id = 'rfb-' . $type . '-' . $field['key'] . '-' . substr( md5( $prefix . $path ), 0, 6 );
		$classes = [ 'rfb-field', 'rfb-w-' . $field['width'], 'rfb-t-' . $type, 'rfb-' . $type ];

		if ( 'tabs' === $type ) {
			$classes[] = 'rfb-tabs-' . $field['tab_look'];
		}

		if ( '' !== $field['css_class'] ) {
			$classes[] = $field['css_class'];
		}

		$attrs = ' class="' . esc_attr( implode( ' ', $classes ) ) . '" data-rfb-key="' . esc_attr( $field['key'] ) . '" data-rfb-type="' . esc_attr( $type ) . '"';
		$attrs .= ! empty( $field['conditions']['enabled'] ) ? ' data-rfb-cond="' . esc_attr( (string) wp_json_encode( $field['conditions'] ) ) . '"' : '';
		$attrs .= 'tabs' === $type ? ' data-rfb-tabs' : ( 'columns' === $type ? '' : ' data-rfb-accordion' . ( $field['multiple'] ? ' data-rfb-multiple' : '' ) );

		echo '<div' . $attrs . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts.

		if ( 'columns' !== $type && ( ! $field['hide_label'] || '' !== $field['description'] ) ) {
			echo self::heading( $field, 'rfb-host-title' ) . self::description( $field, $id ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}

		$panels = $field['children'];

		if ( 'columns' === $type ) {
			echo '<div class="rfb-columns" style="--rfb-col-gap:' . (int) $field['col_gap'] . 'px">'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Number only.

			foreach ( $panels as $panel ) {
				$cond = ! empty( $panel['conditions']['enabled'] ) ? ' data-rfb-cond="' . esc_attr( (string) wp_json_encode( $panel['conditions'] ) ) . '"' : '';
				echo '<div class="rfb-column rfb-w-' . esc_attr( $panel['width'] ) . '" data-rfb-key="' . esc_attr( $panel['key'] ) . '"' . $cond . '><div class="rfb-form-grid" style="--rfb-col-gap:' . (int) $field['col_gap'] . 'px">'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped above.
				self::render_fields( $panel['children'], $values, $prefix, $errors, $ctx, $path );
				echo '</div></div>';
			}

			echo '</div></div>';
			return;
		}

		if ( 'tabs' === $type ) {
			echo '<div class="rfb-tablist" role="tablist" hidden>';

			foreach ( $panels as $i => $panel ) {
				echo '<button type="button" class="rfb-tab" role="tab" id="' . esc_attr( $id . '-t' . $i ) . '" aria-controls="' . esc_attr( $id . '-p' . $i ) . '" aria-selected="false" tabindex="-1" data-rfb-tab="' . esc_attr( $panel['key'] ) . '">' . esc_html( $panel['label'] ) . '</button>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}

			echo '</div>';
		}

		foreach ( $panels as $i => $panel ) {
			$cond = ! empty( $panel['conditions']['enabled'] ) ? ' data-rfb-cond="' . esc_attr( (string) wp_json_encode( $panel['conditions'] ) ) . '"' : '';
			$title = esc_html( $panel['label'] );

			ob_start();
			echo '<div class="rfb-form-grid">';
			self::render_fields( $panel['children'], $values, $prefix, $errors, $ctx, $path );
			echo '</div>';
			$body = ob_get_clean();

			if ( 'tabs' === $type ) {
				echo '<div class="rfb-tabpanel rfb-t-panel" role="tabpanel" id="' . esc_attr( $id . '-p' . $i ) . '" aria-labelledby="' . esc_attr( $id . '-t' . $i ) . '" data-rfb-panel="' . esc_attr( $panel['key'] ) . '" data-rfb-key="' . esc_attr( $panel['key'] ) . '"' . $cond . '>' . $body . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			} else {
				echo '<details class="rfb-acc-item rfb-t-panel" data-rfb-panel="' . esc_attr( $panel['key'] ) . '" data-rfb-key="' . esc_attr( $panel['key'] ) . '"' . $cond . ( $panel['open'] ? ' open' : '' ) . '><summary class="rfb-acc-head">' . $title . '</summary><div class="rfb-acc-body">' . $body . '</div></details>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}
		}

		echo '</div>';
	}

	/**
	 * A set of choice cards. Each Group or Repeater child is a card the visitor picks (one, or several when the set allows
	 * it); the fields inside a card are shown for information only and are never posted.
	 */
	private static function choice_set( array $field, $value, string $name, string $id, array $errors, array $ctx, string $path ): void {
		$cfg = Money::config( (array) ( $ctx['money'] ?? [] ) );
		$picked = null === $value ? ( '' !== $field['default'] ? [ $field['default'] ] : [] ) : array_map( static function ( $pick ) {
			return is_array( $pick ) ? (string) ( $pick['key'] ?? '' ) : (string) $pick;
		}, (array) $value );
		$kind = $field['multiple'] ? 'checkbox' : 'radio';
		$described = '' !== $field['description'] ? ' aria-describedby="' . esc_attr( $id . '-desc' ) . '"' : '';

		echo '<fieldset class="rfb-choice rfb-cards' . ( $field['multiple'] ? ' is-multiple' : '' ) . '"' . ( $field['required'] && $field['multiple'] ? ' data-rfb-need-one' : '' ) . $described . '><legend class="rfb-label' . ( $field['required'] ? ' is-required' : '' ) . ( $field['hide_label'] ? ' screen-reader-text' : '' ) . '"' . self::mark( $field ) . '>' . self::label_text( $field, $id ) . '</legend>' . self::description( $field, $id ) . '<div class="rfb-cc-list" style="--rfb-cc-gap:' . (int) $field['card_gap'] . 'px">'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped

		foreach ( $field['children'] as $i => $card ) {
			$card_id = $id . '-' . $i;
			$on = in_array( $card['key'], $picked, true );
			$cond = ! empty( $card['conditions']['enabled'] ) ? ' data-rfb-cond="' . esc_attr( (string) wp_json_encode( $card['conditions'] ) ) . '"' : '';
			$price = null !== $card['card_price'] ? '<span class="rfb-cc-amount">' . esc_html( Money::display( $card['card_price'], $cfg ) ) . '</span>' . ( '' !== Money::per_label( $card['per'], $card['per_label'] ) ? ' <span class="rfb-cc-per">' . esc_html( Money::per_label( $card['per'], $card['per_label'] ) ) . '</span>' : '' ) : ( '' !== $card['card_note'] ? '<span class="rfb-cc-note">' . esc_html( $card['card_note'] ) . '</span>' : '' );

			$percent = 'auto' === $card['card_width'] ? 100 / max( 1, (int) $field['card_columns'] ) : Schema::width_percent( $card['card_width'] );
			$basis = 'calc(' . round( $percent, 3 ) . '% - var(--rfb-cc-gap) * ' . round( 1 - $percent / 100, 4 ) . ')';

			$free = 'free' === $card['card_mode'];
			$pos = '' !== $card['marker_pos'] ? $card['marker_pos'] : $field['marker_pos'];
			$look = '' !== $card['marker_look'] ? $card['marker_look'] : $field['marker_look'];
			$classes = 'rfb-choice-card rfb-t-card' . ( $on ? ' is-selected' : '' ) . ( $free ? ' is-free rfb-mpos-' . $pos . ' rfb-mlook-' . $look : '' );

			echo '<div class="' . esc_attr( $classes ) . '" style="flex-basis:' . esc_attr( $basis ) . '" data-rfb-key="' . esc_attr( $card['key'] ) . '" data-rfb-type="card"' . $cond . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped

			if ( $free ) {
				// A free container: the pick control and whatever blocks the owner dropped in. The label stretches over the card so the whole card picks it.
				echo '<label class="rfb-cc-pick" for="' . esc_attr( $card_id ) . '"><input type="' . esc_attr( $kind ) . '" id="' . esc_attr( $card_id ) . '" name="' . esc_attr( $name . ( $field['multiple'] ? '[]' : '' ) ) . '" value="' . esc_attr( $card['key'] ) . '"' . self::number_attr( [ 'number' => $card['card_price'] ] ) . ' data-rfb-title="' . esc_attr( $card['label'] ) . '"' . checked( $on, true, false ) . ( $field['required'] && ! $field['multiple'] ? ' required' : '' ) . '><span class="rfb-cc-mark' . ( $field['multiple'] ? ' is-check' : '' ) . '" aria-hidden="true"></span><span class="screen-reader-text">' . esc_html( $card['label'] ) . '</span></label>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				echo '<div class="rfb-cc-content">' . self::locked( $card, $ctx, $path . '.' . $card['key'] ) . '</div></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts.
				continue;
			}

			echo '<label class="rfb-cc-main" for="' . esc_attr( $card_id ) . '"><input type="' . esc_attr( $kind ) . '" id="' . esc_attr( $card_id ) . '" name="' . esc_attr( $name . ( $field['multiple'] ? '[]' : '' ) ) . '" value="' . esc_attr( $card['key'] ) . '"' . self::number_attr( [ 'number' => $card['card_price'] ] ) . ' data-rfb-title="' . esc_attr( $card['label'] ) . '"' . checked( $on, true, false ) . ( $field['required'] && ! $field['multiple'] ? ' required' : '' ) . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			echo '<span class="rfb-cc-body"><span class="rfb-cc-title">' . esc_html( $card['label'] ) . ( '' !== $card['card_badge'] ? ' <span class="rfb-cc-badge">' . esc_html( $card['card_badge'] ) . '</span>' : '' ) . '</span>' . ( '' !== $card['card_subtitle'] ? '<span class="rfb-cc-sub">' . esc_html( $card['card_subtitle'] ) . '</span>' : '' ) . '</span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			echo '<span class="rfb-cc-price">' . $price . '</span></label>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped

			if ( $card['children'] && $card['card_inline'] ) {
				echo '<div class="rfb-cc-fields rfb-cc-inline">' . self::locked( $card, $ctx, $path . '.' . $card['key'] ) . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts.
			} elseif ( $card['children'] ) {
				echo '<details class="rfb-cc-details"' . ( $card['card_details_open'] ? ' open' : '' ) . '><summary>' . esc_html( $card['card_details'] ) . '</summary><div class="rfb-cc-fields">' . self::locked( $card, $ctx, $path . '.' . $card['key'] ) . '</div></details>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}

			echo '</div>';
		}

		echo '</div></fieldset>';
	}

	/** The fields of a card, shown but never editable: every control is disabled, so nothing in them is posted. */
	private static function locked( array $card, array $ctx, string $path ): string {
		$ctx['card'] = $card; // blocks inside (a heading with the card's name, a price) read it
		ob_start();

		if ( 'repeater' === $card['type'] ) {
			$rows = max( 1, $card['min_rows'] );
			echo '<div class="rfb-rows">';

			for ( $i = 0; $i < $rows; $i++ ) {
				echo '<div class="rfb-rep-row" data-rfb-scope><div class="rfb-form-grid">';
				self::render_fields( $card['children'], [], 'rfb_locked[' . $card['key'] . '][' . $i . ']', [], $ctx, $path . '.' . $i );
				echo '</div></div>';
			}

			echo '</div>';
		} else {
			echo '<div class="rfb-form-grid" data-rfb-scope>';
			self::render_fields( $card['children'], [], 'rfb_locked[' . $card['key'] . ']', [], $ctx, $path );
			echo '</div>';
		}

		$html = (string) ob_get_clean();

		return (string) preg_replace( '/<(input|select|textarea|button)\b/i', '<$1 disabled', $html );
	}

	private static function file( array $field, string $id, string $required, string $described_attr, string $label_class, string $path, array $ctx ): void {
		$existing = (array) ( $ctx['files'][ $path ] ?? [] );
		$accept = '.' . implode( ',.', $field['accept'] );
		$multiple = $field['max_files'] > 1 ? ' multiple' : '';
		$hint = sprintf( /* translators: 1: extensions, 2: size in MB, 3: file count. */ __( '%1$s, up to %2$s MB each, %3$d at most.', 'refraction' ), strtoupper( implode( ', ', $field['accept'] ) ), rtrim( rtrim( number_format( $field['max_size'], 1, '.', '' ), '0' ), '.' ), $field['max_files'] );

		echo '<label class="' . esc_attr( $label_class ) . '"' . self::mark( $field ) . ' for="' . esc_attr( $id ) . '">' . self::label_text( $field, $id ) . '</label>' . self::description( $field, $id ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped

		if ( $existing ) {
			echo '<ul class="rfb-files">';

			foreach ( $existing as $file ) {
				$url = isset( $ctx['file_url'] ) ? (string) call_user_func( $ctx['file_url'], $file ) : '';
				echo '<li>' . ( '' !== $url ? '<a href="' . esc_url( $url ) . '">' . esc_html( (string) $file['name'] ) . '</a>' : esc_html( (string) $file['name'] ) ) . ' <span class="rfb-muted">(' . esc_html( size_format( (int) ( $file['size'] ?? 0 ) ) ) . ')</span> <label class="rfb-check"><input type="checkbox" name="rfb_remove[]" value="' . esc_attr( (string) $file['id'] ) . '"><span>' . esc_html__( 'Remove', 'refraction' ) . '</span></label></li>';
			}

			echo '</ul>';
		}

		// The drop area (0.200.0): the file input lies over it, so a click, a tap, the keyboard and a drop all reach it.
		$drop = 'drop' === ( $field['file_look'] ?? '' );
		$words = '' !== ( $field['file_text'] ?? '' ) ? $field['file_text'] : ( $field['max_files'] > 1 ? __( 'Drop files here, or choose them', 'refraction' ) : __( 'Drop a file here, or choose one', 'refraction' ) );

		echo $drop ? '<div class="rfb-drop" data-rfb-drop><svg class="rfb-drop-icon" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" d="M12 15.5V4.5M7.5 8.5L12 4l4.5 4.5M4.5 15v3.5a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5V15"/></svg><span class="rfb-drop-text">' . esc_html( $words ) . '</span>' : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped above.
		echo '<input class="rfb-input rfb-file" type="file" id="' . esc_attr( $id ) . '" name="' . esc_attr( Uploads::input_name( $path ) ) . '[]" accept="' . esc_attr( $accept ) . '"' . $multiple . ( $existing ? '' : $required ) . $described_attr . ' data-rfb-max-size="' . esc_attr( (string) (int) ( $field['max_size'] * 1024 * 1024 ) ) . '" data-rfb-max-files="' . (int) $field['max_files'] . '" data-rfb-accept="' . esc_attr( implode( ',', $field['accept'] ) ) . '">'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo $drop ? '</div><ul class="rfb-drop-files" aria-live="polite" hidden></ul>' : '';
		echo '<p class="rfb-help rfb-file-hint">' . esc_html( $hint ) . '</p><p class="rfb-error rfb-file-error" role="alert" hidden></p>';
	}

	private static function name( array $field, array $value, string $name, string $id, string $label_class, string $described_attr ): void {
		$labels = [
			'prefix' => __( 'Prefix', 'refraction' ),
			'first' => __( 'First name', 'refraction' ),
			'middle' => __( 'Middle name', 'refraction' ),
			'last' => __( 'Last name', 'refraction' ),
		];
		$autocomplete = [ 'prefix' => 'honorific-prefix', 'first' => 'given-name', 'middle' => 'additional-name', 'last' => 'family-name' ];

		echo '<fieldset class="rfb-choice rfb-name"' . $described_attr . '><legend class="' . esc_attr( $label_class ) . '"' . self::mark( $field ) . '>' . self::label_text( $field, $id ) . '</legend>' . self::description( $field, $id ) . '<div class="rfb-name-row">'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped

		foreach ( Schema::NAME_PARTS as $part ) {
			if ( ! in_array( $part, $field['parts'], true ) ) {
				continue;
			}

			$part_id = $id . '-' . $part;
			$needed = $field['required'] && in_array( $part, [ 'first', 'last' ], true ) ? ' required aria-required="true"' : '';
			// First and last name can each have an icon in their box (0.94.0).
			$icon = 'first' === $part ? self::field_icon( $field ) : ( 'last' === $part ? self::field_icon( $field, 'icon_last' ) : '' );
			$input = '<input class="rfb-input" type="text" id="' . esc_attr( $part_id ) . '" name="' . esc_attr( $name . '[' . $part . ']' ) . '" value="' . esc_attr( (string) ( $value[ $part ] ?? '' ) ) . '" autocomplete="' . esc_attr( $autocomplete[ $part ] ) . '"' . $needed . '>';
			echo '<div class="rfb-name-part rfb-name-' . esc_attr( $part ) . '">' . ( '' !== $icon ? '<div class="rfb-icon-box">' . $icon . $input . '</div>' : $input ) . '<label class="rfb-sublabel" for="' . esc_attr( $part_id ) . '">' . esc_html( $labels[ $part ] ) . '</label></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}

		echo '</div></fieldset>';
	}

	/** A pad to draw on (see assets/js/frontend.js); the picture travels as a PNG data URL in a hidden input. */
	private static function signature( array $field, string $name, string $id, string $label_class, string $described_attr, string $path, array $ctx ): void {
		$existing = (array) ( $ctx['files'][ $path ] ?? [] );
		$hint = '' !== $field['placeholder'] ? $field['placeholder'] : __( 'Sign here', 'refraction' );

		echo '<span class="' . esc_attr( $label_class ) . '"' . self::mark( $field ) . ' id="' . esc_attr( $id ) . '-label">' . self::label_text( $field, $id ) . '</span>' . self::description( $field, $id ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped

		if ( $existing ) {
			foreach ( $existing as $file ) {
				$url = isset( $ctx['file_url'] ) ? (string) call_user_func( $ctx['file_url'], $file ) : '';
				echo '<div class="rfb-sig-saved">' . ( '' !== $url ? '<img src="' . esc_url( add_query_arg( 'inline', '1', $url ) ) . '" alt="' . esc_attr__( 'Saved signature', 'refraction' ) . '">' : '' ) . '<label class="rfb-check"><input type="checkbox" name="rfb_remove[]" value="' . esc_attr( (string) $file['id'] ) . '"><span>' . esc_html__( 'Remove the saved signature', 'refraction' ) . '</span></label></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}
		}

		echo '<div class="rfb-signature" data-rfb-signature' . ( $field['required'] && ! $existing ? ' data-rfb-required' : '' ) . ' style="--rfb-sig-height:' . (int) $field['sig_height'] . 'px"' . $described_attr . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo '<canvas class="rfb-sig-canvas" role="img" aria-labelledby="' . esc_attr( $id ) . '-label"></canvas><span class="rfb-sig-hint" aria-hidden="true">' . esc_html( $hint ) . '</span>';
		echo '<input type="hidden" name="' . esc_attr( $name ) . '" value="" data-rfb-sig-value></div>';
		echo '<button type="button" class="rfb-link-btn rfb-sig-clear" data-rfb-sig-clear hidden>' . esc_html__( 'Clear signature', 'refraction' ) . '</button>';
		echo '<noscript><p class="rfb-help">' . esc_html__( 'Drawing a signature needs JavaScript.', 'refraction' ) . '</p></noscript>';
		echo '<p class="rfb-error rfb-sig-error" role="alert" hidden>' . esc_html__( 'Please sign above.', 'refraction' ) . '</p>';
	}

	/** The Price block: the card's price (inside a choice card) or its own amount, in the collection's currency, with the period. Nothing when there is none. */
	private static function price( array $field, array $ctx ): string {
		$card = $field['price_card'] && isset( $ctx['card'] ) ? $ctx['card'] : null;
		$amount = $card ? $card['card_price'] : $field['price_amount'];

		if ( null === $amount ) {
			return '';
		}

		$source = $card ?: $field;
		$per = Money::per_label( $source['per'], $source['per_label'] );

		return '<span class="rfb-price"><span class="rfb-price-amount">' . esc_html( Money::display( $amount, Money::config( (array) ( $ctx['money'] ?? [] ) ) ) ) . '</span>' . ( '' !== $per ? ' <span class="rfb-price-per">' . esc_html( $per ) . '</span>' : '' ) . '</span>';
	}

	/** The Icon List block: items with an icon each (bundled icons only), as a column or a wrapping row. */
	private static function icon_list( array $field ): string {
		if ( ! $field['items'] ) {
			return '';
		}

		$out = '<ul class="rfb-il rfb-il-' . esc_attr( $field['list_layout'] ) . '">';

		foreach ( $field['items'] as $item ) {
			$inner = '<span class="rfb-il-icon" aria-hidden="true">' . Icons::svg( $item['icon'], [ 'size' => 20 ] ) . '</span><span class="rfb-il-text">' . esc_html( $item['text'] ) . '</span>';
			$out .= '<li class="rfb-il-item">' . ( '' !== $item['link'] ? '<a class="rfb-il-link" href="' . esc_url( $item['link'] ) . '">' . $inner . '</a>' : $inner ) . '</li>';
		}

		return $out . '</ul>';
	}

	/** The Image block: a media library image at the chosen size, width and alignment, optionally linked. */
	private static function image( array $field ): string {
		if ( ! $field['image_id'] || ! wp_attachment_is_image( $field['image_id'] ) ) {
			return '';
		}

		$img = self::picture( $field['image_id'], $field['image_size'], [ 'class' => 'rfb-image-el', 'alt' => '' !== $field['image_alt'] ? $field['image_alt'] : (string) get_post_meta( $field['image_id'], '_wp_attachment_image_alt', true ), 'loading' => 'lazy' ] );

		if ( '' === $img ) {
			return '';
		}

		if ( '' !== $field['image_link'] ) {
			$img = '<a href="' . esc_url( $field['image_link'] ) . '" rel="noopener noreferrer">' . $img . '</a>';
		}

		return '<figure class="rfb-image rfb-align-' . esc_attr( $field['image_align'] ) . '" style="--rfb-image-width:' . (int) $field['image_width'] . '%">' . $img . '</figure>';
	}

	private static function repeater( array $field, array $rows, string $name, array $errors, array $ctx, string $path, string $id ): void {
		$shown = max( count( $rows ), max( $field['min_rows'], 1 ) );

		echo '<fieldset class="rfb-repeater" data-rfb-min="' . (int) max( $field['min_rows'], $field['required'] ? 1 : 0 ) . '" data-rfb-max="' . (int) $field['max_rows'] . '"><legend class="rfb-legend">' . self::heading( $field, 'rfb-legend-text' ) . '</legend>' . self::description( $field, $id ) . '<div class="rfb-rows">';

		for ( $i = 0; $i < $shown; $i++ ) {
			self::repeater_row( $field, is_array( $rows[ $i ] ?? null ) ? $rows[ $i ] : [], $name, (string) $i, $errors, $ctx, $path . '.' . $i );
		}

		echo '</div><template class="rfb-row-template">';
		self::repeater_row( $field, [], $name, '__INDEX__', [], $ctx, $path . '.__INDEX__' );
		echo '</template><button type="button" class="rfb-btn rfb-btn-light-primary" data-rfb-add>' . esc_html( $field['add_label'] ) . '</button></fieldset>';
	}

	private static function repeater_row( array $field, array $values, string $name, string $index, array $errors, array $ctx, string $path ): void {
		echo '<div class="rfb-rep-row" data-rfb-scope><div class="rfb-form-grid">';
		self::render_fields( $field['children'], $values, $name . '[' . $index . ']', $errors, $ctx, $path );
		echo '</div><button type="button" class="rfb-icon-btn rfb-rep-remove" data-rfb-remove aria-label="' . esc_attr__( 'Remove this row', 'refraction' ) . '">&times;</button></div>';
	}

	/** Table cell content for a stored value (safe HTML). */
	public static function cell( array $field, $value, array $money = [] ): string {
		$text = Schema::display( $field, $value );

		if ( '' === $text ) {
			return '<span class="rfb-muted">&mdash;</span>';
		}

		switch ( $field['type'] ) {
			case 'email':
				return '<a href="' . esc_url( 'mailto:' . $text ) . '">' . esc_html( $text ) . '</a>';
			case 'phone':
				return '<a href="' . esc_url( 'tel:' . preg_replace( '/[^0-9+]/', '', $text ) ) . '">' . esc_html( $text ) . '</a>';
			case 'url':
				return '<a href="' . esc_url( $text ) . '" target="_blank" rel="noopener noreferrer">' . esc_html( preg_replace( '#^https?://#', '', $text ) ) . '</a>';
			case 'currency':
			case 'total':
				return '<span class="rfb-money">' . esc_html( Money::display( $text, Money::for_field( Money::config( $money ), $field ), $field['per'], $field['per_label'] ) ) . '</span>';
			case 'rating':
				return '<span class="rfb-stars" role="img" aria-label="' . esc_attr( $text ) . '">' . esc_html( str_repeat( '★', (int) $value ) . str_repeat( '☆', 5 - (int) $value ) ) . '</span>';
			case 'toggle':
				return '<span class="rfb-badge rfb-badge-' . ( '1' === (string) $value ? 'success' : 'secondary' ) . '">' . esc_html( $text ) . '</span>';
			case 'date':
				return esc_html( mysql2date( get_option( 'date_format' ), $text ) );
			case 'checkbox':
				return implode( ' ', array_map( static function ( $label ) {
					return '<span class="rfb-badge rfb-badge-light">' . esc_html( trim( $label ) ) . '</span>';
				}, explode( ', ', $text ) ) );
		}

		return esc_html( $text );
	}
}

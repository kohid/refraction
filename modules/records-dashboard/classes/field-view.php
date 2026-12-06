<?php
namespace Refraction\Modules\RecordsDashboard\Classes;

use Refraction\Modules\FormBuilder\Classes\Schema;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The Record field widgets (0.168.0): one form field of the chosen record, written the same way when the page is drawn,
 * in Edit Mode and when the widget's script asks for another record (Ajax op `field`).
 *
 * Config keys (signed with Records_View::sign()): c collection, a access, f field key, k kind, lm label mode
 * (field / custom / none), lt label text, look, pre / suf words around the value, dec decimals, fmt date format,
 * yes / no words, bt button or link text, e empty text.
 */
class Field_View {

	/** Form Builder field type => how its value is shown. */
	const KINDS = [
		'text' => 'text',
		'name' => 'text',
		'address' => 'text',
		'country' => 'text',
		'hidden' => 'text',
		'promo' => 'text',
		'account' => 'text',
		'textarea' => 'textarea',
		'email' => 'email',
		'phone' => 'phone',
		'url' => 'url',
		'number' => 'number',
		'currency' => 'money',
		'total' => 'money',
		'rating' => 'rating',
		'date' => 'date',
		'time' => 'date',
		'datetime' => 'date',
		'select' => 'choice',
		'radio' => 'choice',
		'checkbox' => 'choices',
		'choice_set' => 'choices',
		'toggle' => 'toggle',
		'file' => 'file',
		'signature' => 'signature',
	];

	/** Where a button look's link and text go (the Button part is drawn once with these, then filled per record). */
	const BUTTON_HREF = '#rf-record-field-href';
	const BUTTON_TEXT = '__RF_RECORD_FIELD_TEXT__';

	/**
	 * The fields of these types in every collection, for the Field setting ("Collection: Label"). The editor script
	 * keeps them to the chosen collection (assets/js/editor/collection-fields.js).
	 *
	 * @param string[] $types
	 * @return array<string,string>
	 */
	public static function field_options( array $types ): array {
		$options = [ '' => esc_html__( '— Choose —', 'refraction' ) ];

		foreach ( Records_View::collections()->all() as $definition ) {
			foreach ( Schema::value_fields( $definition ) as $field ) {
				if ( in_array( $field['type'], $types, true ) && ! isset( $options[ $field['key'] ] ) ) {
					$options[ $field['key'] ] = sprintf( '%s: %s', $definition['label'], '' !== $field['label'] ? $field['label'] : $field['key'] );
				}
			}
		}

		return $options;
	}

	/** The label and the value of the config's field in a record. */
	public static function html( array $definition, array $config, array $record ): string {
		// The widgets about the whole record (0.171.0): its reference, its total, its itemization.
		if ( in_array( $config['k'] ?? '', [ 'reference', 'sum', 'items', 'status', 'actions' ], true ) ) {
			$label = 'custom' === ( $config['lm'] ?? '' ) ? (string) ( $config['lt'] ?? '' ) : ( 'none' === ( $config['lm'] ?? '' ) ? '' : (string) ( $config['dl'] ?? '' ) );
			$method = 'record_' . $config['k'];
			$value = self::$method( $definition, $config, $record );

			$value = '' === $value ? '<span class="rf-rf-value is-empty">' . esc_html( (string) ( $config['e'] ?? '' ) ) . '</span>' : '<div class="rf-rf-value">' . $value . '</div>';

			return ( '' !== $label ? '<div class="rf-rf-label">' . esc_html( $label ) . '</div>' : '' ) . $value;
		}

		$key = (string) ( $config['f'] ?? '' );
		$field = Records_View::field( $definition, $key );
		$label = self::label( $config, $field );
		$value = $field ? self::value( $definition, $config, $field, $record ) : '';

		if ( '' === $value ) {
			$value = '<span class="rf-rf-value is-empty">' . esc_html( (string) ( $config['e'] ?? '' ) ) . '</span>';
		} else {
			$value = '<div class="rf-rf-value">' . $value . '</div>';
		}

		return ( '' !== $label ? '<div class="rf-rf-label">' . esc_html( $label ) . '</div>' : '' ) . $value;
	}

	/** The widget's label alone (while its field is an input, 0.171.0). */
	public static function label_html( array $definition, array $config ): string {
		$label = self::label( $config, Records_View::field( $definition, (string) ( $config['f'] ?? '' ) ) );

		return '' !== $label ? '<div class="rf-rf-label">' . esc_html( $label ) . '</div>' : '';
	}

	private static function label( array $config, ?array $field ): string {
		switch ( $config['lm'] ?? 'field' ) {
			case 'none':
				return '';
			case 'custom':
				return (string) ( $config['lt'] ?? '' );
			default:
				return $field ? ( '' !== $field['label'] ? $field['label'] : $field['key'] ) : '';
		}
	}

	/** The value's HTML ('' when the record has none). */
	private static function value( array $definition, array $config, array $field, array $record ): string {
		$raw = $record['values'][ $field['key'] ] ?? '';
		$look = (string) ( $config['look'] ?? '' );

		if ( self::blank( $raw ) && 'toggle' !== $field['type'] ) {
			return '';
		}

		switch ( self::KINDS[ $field['type'] ] ?? 'text' ) {
			case 'textarea':
				$text = Records_View::text( $definition, $record, $field['key'] );

				return 'flat' === $look ? esc_html( preg_replace( '/\s*\R\s*/', ' ', $text ) ) : nl2br( esc_html( $text ), false );

			case 'email':
				$text = is_scalar( $raw ) ? trim( (string) $raw ) : '';

				return self::link( $look, 'mailto:' . $text, $text, $config );

			case 'phone':
				$text = Records_View::text( $definition, $record, $field['key'] );

				return self::link( $look, 'tel:' . preg_replace( '/[^\d+]/', '', $text ), $text, $config );

			case 'url':
				$text = is_scalar( $raw ) ? trim( (string) $raw ) : '';

				return self::link( $look, $text, preg_replace( '#^https?://(www\.)?#i', '', rtrim( $text, '/' ) ), $config, true );

			case 'number':
				if ( 'plain' === $look && is_numeric( $raw ) ) {
					$decimals = (string) ( $config['dec'] ?? '' );
					$text = '' === $decimals ? number_format_i18n( (float) $raw, self::decimals_of( (string) $raw ) ) : number_format_i18n( (float) $raw, (int) $decimals );

					return self::affixed( $text, $config );
				}

				return self::affixed( Records_View::text( $definition, $record, $field['key'] ), $config );

			case 'money':
				return self::affixed( Records_View::text( $definition, $record, $field['key'] ), $config );

			case 'rating':
				return 'text' === $look ? esc_html( Records_View::text( $definition, $record, $field['key'] ) ) : self::stars( (float) $raw );

			case 'date':
				return esc_html( self::when( $field['type'], (string) $raw, $look, (string) ( $config['fmt'] ?? '' ) ) );

			case 'choice':
			case 'choices':
				// The picked choices with their prices, "$24 × 3", descriptions and badges (0.171.0).
				if ( 'choice_set' !== $field['type'] ) {
					return self::items( $definition, $field, Record_Prices::choices( $field, $raw ), $look, $config );
				}

				// Choice cards: each picked card with its price.
				return self::items( $definition, $field, Record_Prices::lines( $definition, $record, [ $field['key'] ] ), $look, $config );

			case 'toggle':
				$on = '1' === (string) $raw;
				$text = $on ? (string) ( $config['yes'] ?? '' ) : (string) ( $config['no'] ?? '' );
				$text = '' !== $text ? $text : Schema::display( $field, $on ? '1' : '0' );

				return 'badge' === $look ? self::badges( [ $text ], $on ? 'on' : 'off' ) : esc_html( $text );

			case 'file':
				return self::files( $definition, $record, (array) $raw, $look );

			case 'signature':
				return self::signature( $definition, $record, (array) $raw );

			default:
				return self::affixed( Records_View::text( $definition, $record, $field['key'] ), $config );
		}
	}

	private static function blank( $raw ): bool {
		if ( is_array( $raw ) ) {
			return ! array_filter( $raw, static function ( $item ) {
				return ! self::blank( $item );
			} );
		}

		return '' === trim( (string) $raw );
	}

	private static function decimals_of( string $raw ): int {
		$dot = strpos( $raw, '.' );

		return false === $dot ? 0 : min( 6, strlen( rtrim( substr( $raw, $dot + 1 ), '0' ) ) );
	}

	private static function affixed( string $text, array $config ): string {
		if ( '' === $text ) {
			return '';
		}

		$pre = (string) ( $config['pre'] ?? '' );
		$suf = (string) ( $config['suf'] ?? '' );

		return ( '' !== $pre ? '<span class="rf-rf-affix rf-rf-affix--before">' . esc_html( $pre ) . '</span>' : '' ) . esc_html( $text ) . ( '' !== $suf ? '<span class="rf-rf-affix rf-rf-affix--after">' . esc_html( $suf ) . '</span>' : '' );
	}

	/** Text, a link, or the widget's Button part (filled in by the widget and its script: a slot here). */
	private static function link( string $look, string $href, string $text, array $config, bool $external = false ): string {
		if ( '' === $text ) {
			return '';
		}

		$words = (string) ( $config['bt'] ?? '' );
		$words = '' !== $words ? $words : $text;

		if ( 'text' === $look || '' === esc_url( $href ) ) {
			return esc_html( $text );
		}

		if ( 'button' === $look ) {
			return '<span class="rf-rf-btn-slot" data-href="' . esc_url( $href ) . '" data-text="' . esc_attr( $words ) . '"></span>';
		}

		return '<a class="rf-rf-link" href="' . esc_url( $href ) . '"' . ( $external ? ' target="_blank" rel="noopener nofollow"' : '' ) . '>' . esc_html( $words ) . '</a>';
	}

	/** Puts the Button part in place of the slots (the same is done by the script after it asks for a record). */
	public static function fill_buttons( string $html, string $button ): string {
		return (string) preg_replace_callback( '/<span class="rf-rf-btn-slot" data-href="([^"]*)" data-text="([^"]*)"><\/span>/', static function ( $m ) use ( $button ) {
			if ( '' === $button ) {
				return '<a class="rf-rf-link" href="' . $m[1] . '">' . $m[2] . '</a>';
			}

			return str_replace( [ self::BUTTON_HREF, self::BUTTON_TEXT ], [ $m[1], $m[2] ], $button );
		}, $html );
	}

	private static function stars( float $value ): string {
		$value = max( 0, min( 5, $value ) );
		$path = 'M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z';
		$html = '';

		for ( $i = 1; $i <= 5; $i++ ) {
			$html .= '<svg class="rf-rf-star' . ( $i <= round( $value ) ? ' is-on' : '' ) . '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' . $path . '"/></svg>';
		}

		/* translators: %s: A rating, such as 4. */
		return '<span class="rf-rf-stars" role="img" aria-label="' . esc_attr( sprintf( __( '%s out of 5', 'refraction' ), number_format_i18n( $value, floor( $value ) === $value ? 0 : 1 ) ) ) . '">' . $html . '</span>';
	}

	/** A date, time or date and time in the site's formats, or the format given. */
	public static function when( string $type, string $raw, string $look, string $format ): string {
		$time = strtotime( 'time' === $type ? '1970-01-01 ' . $raw : $raw );

		if ( ! $time ) {
			return $raw;
		}

		if ( 'custom' === $look && '' !== trim( $format ) ) {
			return date_i18n( $format, $time );
		}

		$date = date_i18n( (string) get_option( 'date_format' ), $time );
		$clock = date_i18n( (string) get_option( 'time_format' ), $time );

		if ( 'time' === $type ) {
			return $clock;
		}

		return 'datetime' === $type && preg_match( '/\d{1,2}:\d{2}/', $raw ) ? $date . ', ' . $clock : $date;
	}

	/** @return string[] Each choice's label ("Inside the fridge × 2"). */
	public static function choice_labels( array $field, $raw ): array {
		$labels = [];

		if ( 'choice_set' === $field['type'] ) {
			foreach ( is_array( $raw ) ? $raw : [ $raw ] as $pick ) {
				$labels[] = Schema::display( $field, [ $pick ] );
			}
		} else {
			foreach ( array_count_values( array_map( 'strval', array_filter( is_array( $raw ) ? $raw : [ $raw ], 'is_scalar' ) ) ) as $item => $times ) {
				$labels[] = Schema::display( $field, array_fill( 0, $times, (string) $item ) );
			}
		}

		return array_values( array_filter( $labels, 'strlen' ) );
	}

	/**
	 * Picked choices in the widget's look, each with what is switched on: its price, the price of one and how many
	 * ("$24 × 3"), its description and its badge from the form. Config: pr price, ea price of one, dt description,
	 * bd badge, sum a line with their total (Lines look).
	 */
	private static function items( array $definition, array $field, array $items, string $look, array $config ): string {
		if ( ! $items ) {
			return '';
		}

		$on = static function ( string $key, bool $default ) use ( $config ): bool {
			return array_key_exists( $key, $config ) ? (bool) $config[ $key ] : $default;
		};
		$parts = [];

		foreach ( $items as $item ) {
			// Each line in its own field's currency (an itemization mixes fields).
			$own = '' !== (string) ( $item['key'] ?? '' ) && $item['key'] !== $field['key'] ? Records_View::field( $definition, (string) $item['key'] ) : null;
			$money = static function ( $n ) use ( $definition, $field, $own ): string {
				return Records_View::money( $definition, $own ? $own : ( '' !== $field['key'] ? $field : null ), (string) $n );
			};
			$name = $item['label'] . ( $item['count'] > 1 ? ' × ' . $item['count'] : '' );
			$price = $on( 'pr', true ) && null !== $item['amount'] ? $money( $item['amount'] ) : '';
			$each = '' !== $price && $on( 'ea', true ) && $item['count'] > 1 ? ( null !== $item['unit'] ? $money( $item['unit'] ) . ' × ' . $item['count'] : '× ' . $item['count'] ) : '';
			$text = $on( 'dt', false ) ? $item['text'] : '';
			$badge = $on( 'bd', false ) ? $item['badge'] : '';
			$parts[] = compact( 'name', 'price', 'each', 'text', 'badge' ) + [ 'amount' => $item['amount'] ];
		}

		$tag = static function ( string $class, string $text, string $el = 'span' ): string {
			return '' !== $text ? '<' . $el . ' class="' . $class . '">' . esc_html( $text ) . '</' . $el . '>' : '';
		};

		if ( in_array( $look, [ 'text', 'comma' ], true ) ) {
			return esc_html( implode( ', ', array_map( static function ( $p ) {
				return $p['name'] . ( '' !== $p['price'] ? ' (' . $p['price'] . ( '' !== $p['each'] ? ', ' . $p['each'] : '' ) . ')' : '' );
			}, $parts ) ) );
		}

		if ( in_array( $look, [ 'badge', 'badges' ], true ) ) {
			$html = '';

			foreach ( $parts as $p ) {
				$html .= '<span class="rf-rf-badge">' . esc_html( $p['name'] ) . $tag( 'rf-rf-badge__price', $p['price'] ) . $tag( 'rf-rf-item__badge', $p['badge'] ) . '</span>';
			}

			return '<span class="rf-rf-badges">' . $html . '</span>';
		}

		$html = '';

		foreach ( $parts as $p ) {
			$html .= '<li class="rf-rf-item">' . $tag( 'rf-rf-item__name', $p['name'] ) . $tag( 'rf-rf-item__badge', $p['badge'] ) . $tag( 'rf-rf-item__price', $p['price'] ) . $tag( 'rf-rf-item__each', $p['each'] ) . $tag( 'rf-rf-item__text', $p['text'] ) . '</li>';
		}

		$sum = '';
		$amounts = array_filter( array_column( $parts, 'amount' ), 'is_numeric' );

		if ( 'lines' === $look && $on( 'sum', false ) && $on( 'pr', true ) && count( $parts ) > 1 && $amounts ) {
			$sum = '<li class="rf-rf-item is-sum">' . $tag( 'rf-rf-item__name', '' !== (string) ( $config['sl'] ?? '' ) ? (string) $config['sl'] : __( 'Together', 'refraction' ) ) . $tag( 'rf-rf-item__price', Records_View::money( $definition, '' !== $field['key'] ? $field : null, (string) round( array_sum( $amounts ), 2 ) ) ) . '</li>';
		}

		return '<ul class="rf-rf-items is-' . ( 'lines' === $look ? 'lines' : 'list' ) . '">' . $html . $sum . '</ul>';
	}

	/**
	 * The record's reference (0.171.0). A record without one gets one now in its form's format when the form makes
	 * references (rf 'assign'), or shows its record number (rf 'id'). Config: look text / badge / code, cp a copy button.
	 */
	private static function record_reference( array $definition, array $config, array $record ): string {
		$reference = (string) ( $record['reference'] ?? '' );
		$fallback = (string) ( $config['rf'] ?? 'assign' );

		if ( '' === $reference && 'assign' === $fallback && ! empty( $record['id'] ) ) {
			$reference = Records_View::records()->assign_reference( (int) $record['id'], (array) ( $definition['settings'] ?? [] ) );
		}

		if ( '' === $reference && in_array( $fallback, [ 'assign', 'id' ], true ) && ! empty( $record['id'] ) ) {
			$reference = '#' . (int) $record['id'];
		}

		if ( '' === $reference ) {
			return '';
		}

		$look = (string) ( $config['look'] ?? 'text' );
		$html = self::affixed( $reference, $config );

		if ( 'badge' === $look || 'code' === $look ) {
			$html = '<span class="rf-rf-ref is-' . $look . '">' . $html . '</span>';
		}

		if ( ! empty( $config['cp'] ) ) {
			$words = (string) ( $config['cw'] ?? '' );
			$html .= '<button type="button" class="rf-rf-copy" data-copy="' . esc_attr( $reference ) . '" data-done="' . esc_attr__( 'Copied', 'refraction' ) . '" aria-label="' . esc_attr( sprintf( /* translators: %s: A reference number. */ __( 'Copy %s', 'refraction' ), $reference ) ) . '">'
				. '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z"/></svg>'
				. ( '' !== $words ? '<span>' . esc_html( $words ) . '</span>' : '' ) . '</button>';
		}

		return $html;
	}

	/** The record's total (0.171.0): src auto (its Total field, else the prices added up), field (f) or lines. */
	private static function record_sum( array $definition, array $config, array $record ): string {
		$src = (string) ( $config['src'] ?? 'auto' );
		$amount = 'lines' === $src ? null : Record_Prices::stored_total( $definition, $record, 'field' === $src ? (string) ( $config['f'] ?? '' ) : '' );

		if ( null === $amount && 'field' !== $src ) {
			$lines = Record_Prices::lines( $definition, $record );
			$subtotal = Record_Prices::subtotal( $lines );
			$discount = Record_Prices::discount( $definition, $record, $subtotal );
			$amount = $lines ? round( $subtotal - ( $discount ? $discount['amount'] : 0.0 ), 2 ) : null;
		}

		if ( null === $amount ) {
			return '';
		}

		$field = 'field' === $src ? Records_View::field( $definition, (string) ( $config['f'] ?? '' ) ) : null;

		return '<span class="rf-rf-amount">' . self::affixed( Records_View::money( $definition, $field, (string) $amount ), $config ) . '</span>';
	}

	/**
	 * The record's status (0.171.0, Record Status): a button per status, a dropdown or one "Mark as …" button for those
	 * who may change it (the script sends the change), else a badge. Config: look, to (Mark as), nt (its words).
	 */
	private static function record_status( array $definition, array $config, array $record ): string {
		$current = (string) ( $record['status'] ?? '' );
		$look = (string) ( $config['look'] ?? 'buttons' );
		$color = static function ( array $status ): string {
			return Records_View::COLORS[ $status['color'] ] ?? Records_View::COLORS['secondary'];
		};
		$now = null;

		foreach ( $definition['statuses'] as $status ) {
			if ( $status['key'] === $current ) {
				$now = $status;
			}
		}

		$badge = $now ? '<span class="rf-rs__badge" style="--rf-rec-badge:' . esc_attr( $color( $now ) ) . '">' . esc_html( $now['label'] ) . '</span>' : '';

		if ( 'badge' === $look || ! Records_View::can_change( (string) ( $config['a'] ?? 'admins' ) ) ) {
			return $badge;
		}

		if ( 'select' === $look ) {
			$html = '<select class="rf-rs__select" aria-label="' . esc_attr__( 'Status', 'refraction' ) . '">';

			foreach ( $definition['statuses'] as $status ) {
				$html .= '<option value="' . esc_attr( $status['key'] ) . '"' . selected( $current, $status['key'], false ) . '>' . esc_html( $status['label'] ) . '</option>';
			}

			return '<div class="rf-rs is-select">' . $html . '</select></div>';
		}

		if ( 'next' === $look ) {
			$to = null;

			foreach ( $definition['statuses'] as $status ) {
				if ( $status['key'] === ( $config['to'] ?? '' ) ) {
					$to = $status;
				}
			}

			if ( ! $to || $to['key'] === $current ) {
				return $badge;
			}

			/* translators: %s: A status, such as Confirmed. */
			$words = '' !== (string) ( $config['nt'] ?? '' ) ? (string) $config['nt'] : sprintf( __( 'Mark as %s', 'refraction' ), $to['label'] );

			return '<div class="rf-rs is-next">' . $badge . Records_View::part_button( 'sbtn', 'rf-rs__next', $words, '', [ 'data-status' => $to['key'] ] ) . '</div>';
		}

		$html = '';

		foreach ( $definition['statuses'] as $status ) {
			$on = $status['key'] === $current;
			$html .= '<button type="button" class="rf-rs__btn' . ( $on ? ' is-current' : '' ) . '" style="--rf-rec-badge:' . esc_attr( $color( $status ) ) . '" data-status="' . esc_attr( $status['key'] ) . '" aria-pressed="' . ( $on ? 'true' : 'false' ) . '">' . esc_html( $status['label'] ) . '</button>';
		}

		return '<div class="rf-rs is-buttons" role="group" aria-label="' . esc_attr__( 'Status', 'refraction' ) . '">' . $html . '</div>';
	}

	/**
	 * Confirm Booking and Edit (0.171.0): Confirm sets the chosen status (ct; hidden once the record has it, with the
	 * words cd instead), Edit turns the page's Record field widgets into inputs, Save and Cancel finish. Config: ct, cw
	 * (Confirm words), cd (confirmed words), ed (Edit on), ew, sw, xw (Edit, Save, Cancel words).
	 */
	private static function record_actions( array $definition, array $config, array $record ): string {
		if ( ! Records_View::can_change( (string) ( $config['a'] ?? 'admins' ) ) ) {
			return '';
		}

		$target = (string) ( $config['ct'] ?? '' );
		$known = in_array( $target, array_column( $definition['statuses'], 'key' ), true );
		$words = static function ( string $key, string $fallback ) use ( $config ): string {
			return '' !== (string) ( $config[ $key ] ?? '' ) ? (string) $config[ $key ] : $fallback;
		};
		$html = '';

		if ( $known && $target !== (string) $record['status'] ) {
			$html .= Records_View::part_button( 'cbtn', 'rf-ra__confirm', $words( 'cw', __( 'Confirm booking', 'refraction' ) ), '', [ 'data-status' => $target ] );
		} elseif ( $known && '' !== (string) ( $config['cd'] ?? '' ) ) {
			$html .= '<span class="rf-ra__done">' . esc_html( (string) $config['cd'] ) . '</span>';
		}

		if ( ! array_key_exists( 'ed', $config ) || $config['ed'] ) {
			$html .= Records_View::part_button( 'ebtn', 'rf-ra__edit', $words( 'ew', __( 'Edit', 'refraction' ) ) );
			$html .= Records_View::part_button( 'vbtn', 'rf-ra__save', $words( 'sw', __( 'Save changes', 'refraction' ) ), '', [ 'hidden' => true ] );
			$html .= Records_View::part_button( 'xbtn', 'rf-ra__cancel', $words( 'xw', __( 'Cancel', 'refraction' ) ), '', [ 'hidden' => true ] );
		}

		return '<div class="rf-ra">' . $html . '<div class="rf-ra__msg" role="status" aria-live="polite"></div></div>';
	}

	/**
	 * The record's itemization (0.171.0): a line per priced answer (only the fields in fs when given), then the
	 * subtotal (sub: its words, null hides it), the promo discount (dis) and the total (tot: words, null hides it).
	 */
	private static function record_items( array $definition, array $config, array $record ): string {
		$keys = array_values( array_filter( array_map( 'strval', (array) ( $config['fs'] ?? [] ) ) ) );
		$lines = Record_Prices::lines( $definition, $record, $keys );

		if ( ! $lines ) {
			return '';
		}

		$html = self::items( $definition, [ 'key' => '', 'label' => '', 'type' => 'total' ], $lines, 'lines', [ 'sum' => false ] + $config );
		$money = static function ( $n ) use ( $definition ): string {
			return Records_View::money( $definition, null, (string) $n );
		};
		$subtotal = Record_Prices::subtotal( $lines );
		$discount = ! empty( $config['dis'] ) ? Record_Prices::discount( $definition, $record, $subtotal ) : null;
		$rows = '';

		$row = static function ( string $class, string $label, string $amount ): string {
			return '<div class="rf-ri__row ' . $class . '"><dt>' . esc_html( $label ) . '</dt><dd>' . esc_html( $amount ) . '</dd></div>';
		};

		if ( null !== ( $config['sub'] ?? null ) ) {
			$rows .= $row( 'is-sub', '' !== $config['sub'] ? (string) $config['sub'] : __( 'Subtotal', 'refraction' ), $money( $subtotal ) );
		}

		if ( $discount && $discount['amount'] > 0 ) {
			/* translators: %s: A promo code. */
			$rows .= $row( 'is-discount', sprintf( '' !== (string) ( $config['dw'] ?? '' ) ? (string) $config['dw'] : __( 'Discount (%s)', 'refraction' ), $discount['code'] ), '−' . $money( $discount['amount'] ) );
		}

		if ( null !== ( $config['tot'] ?? null ) ) {
			$stored = $keys ? null : Record_Prices::stored_total( $definition, $record );
			$total = null !== $stored ? $stored : round( $subtotal - ( $discount ? $discount['amount'] : 0.0 ), 2 );
			$rows .= $row( 'is-total', '' !== $config['tot'] ? (string) $config['tot'] : __( 'Total', 'refraction' ), $money( $total ) );
		}

		return '<div class="rf-ri">' . $html . ( '' !== $rows ? '<dl class="rf-ri__sums">' . $rows . '</dl>' : '' ) . '</div>';
	}

	private static function badges( array $labels, string $state = '' ): string {
		$html = '';

		foreach ( $labels as $label ) {
			if ( '' !== $label ) {
				$html .= '<span class="rf-rf-badge' . ( '' !== $state ? ' is-' . $state : '' ) . '">' . esc_html( $label ) . '</span>';
			}
		}

		return '' !== $html ? '<span class="rf-rf-badges">' . $html . '</span>' : '';
	}

	/** File names; administrators get download links (the Builder's own download, checked again there). */
	private static function files( array $definition, array $record, array $files, string $look ): string {
		$items = [];

		foreach ( $files as $file ) {
			if ( ! is_array( $file ) || '' === (string) ( $file['name'] ?? '' ) ) {
				continue;
			}

			$url = self::download_url( $definition, $record, $file );
			$items[] = $url ? '<a class="rf-rf-link" href="' . esc_url( $url ) . '">' . esc_html( $file['name'] ) . '</a>' : esc_html( $file['name'] );
		}

		if ( ! $items ) {
			return '';
		}

		return 'list' === $look ? '<ul class="rf-rf-list"><li>' . implode( '</li><li>', $items ) . '</li></ul>' : implode( ', ', $items );
	}

	/** The signature as a picture for administrators (the Builder serves it only to them), else "Signed". */
	private static function signature( array $definition, array $record, array $files ): string {
		$file = $files[0] ?? null;

		if ( ! is_array( $file ) ) {
			return '';
		}

		$url = self::download_url( $definition, $record, $file );

		if ( $url ) {
			return '<img class="rf-rf-signature" src="' . esc_url( add_query_arg( 'inline', '1', $url ) ) . '" alt="' . esc_attr__( 'Signature', 'refraction' ) . '">';
		}

		return esc_html( Schema::display( [ 'type' => 'signature' ], $files ) );
	}

	private static function download_url( array $definition, array $record, array $file ): string {
		if ( ! current_user_can( 'manage_options' ) || empty( $file['id'] ) ) {
			return '';
		}

		return wp_nonce_url( add_query_arg( [
			'action' => 'refraction_fb_download',
			'collection' => $definition['slug'],
			'record' => (int) $record['id'],
			'file' => (string) $file['id'],
		], admin_url( 'admin-post.php' ) ), 'refraction_fb_download' );
	}
}

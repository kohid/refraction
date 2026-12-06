<?php
namespace Refraction\Modules\RecordsDashboard\Classes;

use Refraction\Modules\FormBuilder\Classes\Schema;
use Refraction\Icons_Manager;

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
		if ( in_array( $config['k'] ?? '', [ 'reference', 'sum', 'items', 'status', 'actions', 'tracker' ], true ) ) {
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

		if ( 'promo' === $field['type'] && '' !== (string) ( $config['off'] ?? '' ) ) {
			return self::promo( $definition, $field, $record, $config );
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
				// A number with a price for each (0.172.0): its line, or the price beside the number.
				$priced = ! empty( $field['unit_prices'] ) || null !== ( $field['unit_price'] ?? null );

				if ( $priced && 'lines' === $look ) {
					return self::items( $definition, $field, Record_Prices::lines( $definition, $record, [ $field['key'] ] ), 'lines', $config );
				}

				if ( 'plain' === $look && is_numeric( $raw ) ) {
					$decimals = (string) ( $config['dec'] ?? '' );
					$text = '' === $decimals ? number_format_i18n( (float) $raw, self::decimals_of( (string) $raw ) ) : number_format_i18n( (float) $raw, (int) $decimals );
					$html = self::affixed( $text, $config );
				} else {
					$html = self::affixed( Records_View::text( $definition, $record, $field['key'] ), $config );
				}

				return $priced ? $html . self::number_price( $definition, $field, $record, $config ) : $html;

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
	 * A promo code with what it took off (0.172.0): config off percent / amount / both, ot the percent words ("%s% off").
	 * A code worth a fixed amount shows the amount.
	 */
	private static function promo( array $definition, array $field, array $record, array $config ): string {
		$html = self::affixed( Records_View::text( $definition, $record, $field['key'] ), $config );
		$subtotal = Record_Prices::subtotal( Record_Prices::lines( $definition, $record ) );
		$discount = Record_Prices::discount( $definition, $record, $subtotal );

		if ( ! $discount || $discount['code'] !== Schema::promo_code( $record['values'][ $field['key'] ] ?? '' ) ) {
			return $html;
		}

		$off = (string) $config['off'];
		$parts = [];

		if ( 'amount' !== $off && 'percent' === $discount['kind'] ) {
			/* translators: %s: A percent, such as 10. */
			$words = '' !== (string) ( $config['ot'] ?? '' ) ? (string) $config['ot'] : __( '%s% off', 'refraction' );
			$parts[] = '<span class="rf-rf-promo__percent">' . esc_html( str_replace( '%s', rtrim( rtrim( number_format_i18n( $discount['value'], 2 ), '0' ), '.,' ), $words ) ) . '</span>';
		}

		if ( 'percent' !== $off || 'percent' !== $discount['kind'] ) {
			$parts[] = '<span class="rf-rf-promo__amount">−' . esc_html( Records_View::money( $definition, null, (string) $discount['amount'] ) ) . '</span>';
		}

		return '<span class="rf-rf-promo">' . $html . ' ' . implode( ' ', $parts ) . '</span>';
	}

	/** " ($20.00, $10.00 × 2)" after a Number with a price for each, as the widget's Price settings ask (0.172.0). */
	private static function number_price( array $definition, array $field, array $record, array $config ): string {
		$line = Record_Prices::lines( $definition, $record, [ $field['key'] ] )[0] ?? null;

		if ( ! $line || null === $line['amount'] || ( array_key_exists( 'pr', $config ) && ! $config['pr'] ) ) {
			return '';
		}

		$money = static function ( $n ) use ( $definition, $field ): string {
			return Records_View::money( $definition, $field, (string) $n );
		};
		$each = ( ! array_key_exists( 'ea', $config ) || $config['ea'] ) && $line['count'] > 1 && null !== $line['unit'] ? ', ' . $money( $line['unit'] ) . ' × ' . $line['count'] : '';

		return ' <span class="rf-rf-item__price">(' . esc_html( $money( $line['amount'] ) . $each ) . ')</span>';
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
			$price = $on( 'pr', true ) && null !== $item['amount'] ? $money( $item['amount'] ) : '';
			$each = '' !== $price && $on( 'ea', true ) && $item['count'] > 1 ? ( null !== $item['unit'] ? $money( $item['unit'] ) . ' × ' . $item['count'] : '× ' . $item['count'] ) : '';
			// How many shows once: in "$24.00 × 3" when that shows, else after the name (0.172.0).
			$name = $item['label'] . ( $item['count'] > 1 && '' === $each ? ' × ' . $item['count'] : '' );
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

	/** The record's total (0.171.0): src auto (its Total field, else the prices added up), field (f), lines or sub. */
	private static function record_sum( array $definition, array $config, array $record ): string {
		$src = (string) ( $config['src'] ?? 'auto' );

		// Sub Total (0.172.0): the priced answers before the discount.
		if ( 'sub' === $src ) {
			$lines = Record_Prices::lines( $definition, $record );

			return $lines ? '<span class="rf-rf-amount">' . self::affixed( Records_View::money( $definition, null, (string) Record_Prices::subtotal( $lines ) ), $config ) . '</span>' : '';
		}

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
	 * who may change it (the script sends the change), else a badge. Config: look, to (Mark as), nt (its words), st (the
	 * widget's own statuses, Status_List), bp (its Button parts' looks).
	 */
	private static function record_status( array $definition, array $config, array $record ): string {
		$current = (string) ( $record['status'] ?? '' );
		$look = (string) ( $config['look'] ?? 'buttons' );
		$shown = Status_List::shown( $definition['statuses'], (array) ( $config['st'] ?? [] ) );
		$looks = (array) ( $config['bp'] ?? [] );
		$now = null;

		// The record's status, as the widget shows it, else as the collection has it.
		foreach ( array_merge( $shown, Status_List::shown( $definition['statuses'], [] ) ) as $status ) {
			if ( ! $now && $status['key'] === $current ) {
				$now = $status;
			}
		}

		$badge = $now ? self::status_badge( $now ) : '';

		if ( 'badge' === $look || ! Records_View::can_change( (string) ( $config['a'] ?? 'admins' ) ) ) {
			return $badge;
		}

		if ( 'select' === $look ) {
			$html = '<select class="rf-rs__select" aria-label="' . esc_attr__( 'Status', 'refraction' ) . '">';

			if ( $now && ! in_array( $current, array_column( $shown, 'key' ), true ) ) {
				$shown = array_merge( [ $now ], $shown );
			}

			foreach ( $shown as $status ) {
				$html .= '<option value="' . esc_attr( $status['key'] ) . '"' . selected( $current, $status['key'], false ) . '>' . esc_html( $status['label'] ) . '</option>';
			}

			return '<div class="rf-rs is-select">' . $html . '</select></div>';
		}

		if ( 'next' === $look ) {
			$to = null;

			foreach ( array_merge( $shown, Status_List::shown( $definition['statuses'], [] ) ) as $status ) {
				if ( ! $to && $status['key'] === ( $config['to'] ?? '' ) ) {
					$to = $status;
				}
			}

			if ( ! $to || $to['key'] === $current ) {
				return $badge;
			}

			/* translators: %s: A status, such as Confirmed. */
			$words = '' !== (string) ( $config['nt'] ?? '' ) ? (string) $config['nt'] : sprintf( __( 'Mark as %s', 'refraction' ), $to['label'] );

			return '<div class="rf-rs is-next">' . $badge . Records_View::part_button( 'sbtn', 'rf-rs__next', $words, '', [ 'data-status' => $to['key'] ], $looks['sbtn'] ?? [] ) . '</div>';
		}

		$html = '';

		foreach ( $shown as $status ) {
			$on = $status['key'] === $current;
			$own = (array) ( $looks['stbtn'] ?? [] );

			if ( $status['icon'] ) {
				$own['selected_icon'] = $status['icon'];
			}

			$html .= Records_View::part_button( 'stbtn', trim( 'rf-rs__btn ' . ( $on ? 'is-current ' : '' ) . $status['class'] ), $status['label'], '', array_filter( [
				'style' => '' !== $status['hex'] ? '--rf-rec-badge:' . $status['hex'] : '',
				'data-status' => $status['key'],
				'aria-pressed' => $on ? 'true' : 'false',
			] ), $own );
		}

		return '<div class="rf-rs is-buttons" role="group" aria-label="' . esc_attr__( 'Status', 'refraction' ) . '">' . $html . '</div>';
	}

	/**
	 * Where the booking stands (0.172.0, Current Booking Status): a tracker of the statuses (look tracker) with those
	 * before the current one done, or the current status as a badge. Config: st (the widget's statuses), in (what the
	 * dots hold: icon, number, none), end (statuses that end it: on the track only when the booking has one).
	 */
	private static function record_tracker( array $definition, array $config, array $record ): string {
		$current = (string) ( $record['status'] ?? '' );
		$shown = Status_List::shown( $definition['statuses'], (array) ( $config['st'] ?? [] ) );
		$ends = array_map( 'strtolower', (array) ( $config['end'] ?? [] ) );
		$now = null;

		foreach ( array_merge( $shown, Status_List::shown( $definition['statuses'], [] ) ) as $status ) {
			if ( ! $now && $status['key'] === $current ) {
				$now = $status;
			}
		}

		if ( 'badge' === ( $config['look'] ?? '' ) ) {
			return $now ? self::status_badge( $now ) : '';
		}

		$ending = $now && in_array( strtolower( $now['label'] ), $ends, true );
		$steps = [];

		foreach ( $shown as $status ) {
			$is_end = in_array( strtolower( $status['label'] ), $ends, true );

			// An ending status shows only when the booking has it, in place of those after it.
			if ( $is_end && $status['key'] !== $current ) {
				continue;
			}

			$steps[] = $status;

			if ( $ending && $status['key'] === $current ) {
				break;
			}
		}

		if ( $ending && ! in_array( $current, array_column( $steps, 'key' ), true ) ) {
			$steps[] = $now;
		}

		$at = array_search( $current, array_column( $steps, 'key' ), true );

		if ( false === $at ) {
			return $now ? self::status_badge( $now ) : '';
		}

		$inside = (string) ( $config['in'] ?? 'icon' );
		$html = '';

		foreach ( $steps as $i => $status ) {
			$state = $i < $at ? 'done' : ( $i === $at ? 'current' : 'next' );

			// A booking that ended (Cancelled) did not pass the steps before it: they are shown as not reached.
			if ( $ending && $i < $at ) {
				$state = 'off';
			}

			$mark = '';

			if ( 'none' !== $inside ) {
				if ( 'done' === $state ) {
					$mark = Records_View::icon( 'check', 18 );
				} elseif ( 'icon' === $inside && $status['icon'] ) {
					$mark = Icons_Manager::try_get_icon_html( $status['icon'], [ 'aria-hidden' => 'true' ] );
				} else {
					$mark = '<span>' . (int) ( $i + 1 ) . '</span>';
				}
			}

			$html .= '<li class="' . esc_attr( trim( 'rf-bs__step is-' . $state . ( $ending && $i === $at ? ' is-end' : '' ) . ' ' . $status['class'] ) ) . '"'
				. ( '' !== $status['hex'] ? ' style="--rf-rec-badge:' . esc_attr( $status['hex'] ) . '"' : '' )
				. ( 'current' === $state ? ' aria-current="step"' : '' ) . '>'
				. '<span class="rf-bs__dot">' . $mark . '</span>'
				. '<span class="rf-bs__label">' . esc_html( $status['label'] ) . '</span></li>';
		}

		/* translators: 1: The current status, such as Confirmed. 2: Its place, 3: how many statuses there are. */
		$said = sprintf( __( 'Status: %1$s (%2$d of %3$d)', 'refraction' ), $now['label'] ?? '', $at + 1, count( $steps ) );

		return '<ol class="rf-bs" aria-label="' . esc_attr( $said ) . '">' . $html . '</ol>';
	}

	/** A status as a badge: its icon, its words, in its color (a preset's, or the row's own from its CSS). */
	public static function status_badge( array $status, string $class = '' ): string {
		$icon = $status['icon'] ? Icons_Manager::try_get_icon_html( $status['icon'], [ 'aria-hidden' => 'true' ] ) : '';
		$style = '' !== $status['hex'] ? ' style="--rf-rec-badge:' . esc_attr( $status['hex'] ) . '"' : '';

		return '<span class="' . esc_attr( trim( 'rf-rs__badge ' . $class . ' ' . $status['class'] ) ) . '"' . $style . '>'
			. ( '' !== $icon ? '<span class="rf-rs__icon">' . $icon . '</span>' : '' )
			. '<span class="rf-rs__words">' . esc_html( $status['label'] ) . '</span></span>';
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
		$looks = (array) ( $config['bp'] ?? [] );

		if ( $known && $target !== (string) $record['status'] ) {
			$html .= Records_View::part_button( 'cbtn', 'rf-ra__confirm', $words( 'cw', __( 'Confirm booking', 'refraction' ) ), '', [ 'data-status' => $target ], $looks['cbtn'] ?? [] );
		} elseif ( $known && '' !== (string) ( $config['cd'] ?? '' ) ) {
			$html .= '<span class="rf-ra__done">' . esc_html( (string) $config['cd'] ) . '</span>';
		}

		if ( ! array_key_exists( 'ed', $config ) || $config['ed'] ) {
			$html .= Records_View::part_button( 'ebtn', 'rf-ra__edit', $words( 'ew', __( 'Edit', 'refraction' ) ), '', [], $looks['ebtn'] ?? [] );
			$html .= Records_View::part_button( 'vbtn', 'rf-ra__save', $words( 'sw', __( 'Save changes', 'refraction' ) ), '', [ 'hidden' => true ], $looks['vbtn'] ?? [] );
			$html .= Records_View::part_button( 'xbtn', 'rf-ra__cancel', $words( 'xw', __( 'Cancel', 'refraction' ) ), '', [ 'hidden' => true ], $looks['xbtn'] ?? [] );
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

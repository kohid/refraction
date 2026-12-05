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
				$text = Records_View::text( $definition, $record, $field['key'] );

				return 'badge' === $look ? self::badges( [ $text ] ) : esc_html( $text );

			case 'choices':
				$labels = self::choice_labels( $field, $raw );

				if ( 'badges' === $look ) {
					return self::badges( $labels );
				}

				if ( 'list' === $look ) {
					return '<ul class="rf-rf-list"><li>' . implode( '</li><li>', array_map( 'esc_html', $labels ) ) . '</li></ul>';
				}

				return esc_html( implode( ', ', $labels ) );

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

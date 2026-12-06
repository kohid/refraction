<?php
namespace Refraction\Modules\RecordsDashboard\Classes;

use Refraction\Modules\FormBuilder\Classes\Schema;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The statuses a Record Status (or Booking Status) widget lists itself (0.172.0): a row per status, by name, with a
 * preset badge color or one of its own (a COLOR setting of the row, written by the row's CSS so global colors work)
 * and an icon. A row names a status of the collection (in any case) or a new one, added to the collection when the
 * page is saved (merged()). No rows: the collection's statuses.
 */
class Status_List {

	/**
	 * The statuses to show.
	 *
	 * @param array $statuses The collection's statuses.
	 * @param array $rows     The widget's rows (status_label, status_color, status_icon, _id).
	 * @return array<int,array{key:string,label:string,hex:string,class:string,icon:array}>
	 */
	public static function shown( array $statuses, array $rows ): array {
		$hex = static function ( string $color ): string {
			return Records_View::COLORS[ $color ] ?? Records_View::COLORS['secondary'];
		};
		$out = [];

		if ( ! self::named( $rows ) ) {
			foreach ( $statuses as $status ) {
				$out[] = [ 'key' => $status['key'], 'label' => $status['label'], 'hex' => $hex( (string) $status['color'] ), 'class' => '', 'icon' => [] ];
			}

			return $out;
		}

		foreach ( self::named( $rows ) as $row ) {
			$own = self::find( $statuses, $row['label'] );
			$key = $own ? $own['key'] : $row['key'];
			$color = (string) ( $row['row']['status_color'] ?? '' );

			if ( isset( $out[ $key ] ) ) {
				continue;
			}

			$icon = $row['row']['status_icon'] ?? [];

			$out[ $key ] = [
				'key' => $key,
				'label' => $own ? $own['label'] : $row['label'],
				'hex' => 'custom' === $color ? '' : $hex( '' !== $color ? $color : (string) ( $own['color'] ?? 'secondary' ) ),
				'class' => 'custom' === $color && ! empty( $row['row']['_id'] ) ? 'refraction-repeater-item-' . sanitize_html_class( (string) $row['row']['_id'] ) : '',
				'icon' => is_array( $icon ) && ! empty( $icon['value'] ) ? [ 'value' => $icon['value'], 'library' => (string) ( $icon['library'] ?? '' ) ] : [],
			];
		}

		return array_values( $out );
	}

	/** The collection's statuses with the rows' new ones added after them (its own are left as they are). */
	public static function merged( array $statuses, array $rows ): array {
		foreach ( self::named( $rows ) as $row ) {
			if ( self::find( $statuses, $row['label'] ) || count( $statuses ) >= Schema::MAX_STATUSES ) {
				continue;
			}

			$color = (string) ( $row['row']['status_color'] ?? '' );
			$statuses[] = [ 'key' => $row['key'], 'label' => $row['label'], 'color' => in_array( $color, Schema::COLORS, true ) ? $color : 'secondary' ];
		}

		return $statuses;
	}

	/** Rows with a name, with the key a new status would get. */
	private static function named( array $rows ): array {
		$named = [];

		foreach ( $rows as $row ) {
			$label = trim( (string) ( is_array( $row ) ? ( $row['status_label'] ?? '' ) : '' ) );
			$key = Schema::key( $label, 30 );

			if ( '' !== $label && '' !== $key ) {
				$named[] = [ 'label' => $label, 'key' => $key, 'row' => $row ];
			}
		}

		return $named;
	}

	private static function find( array $statuses, string $label ): ?array {
		$key = Schema::key( $label, 30 );

		foreach ( $statuses as $status ) {
			if ( $status['key'] === $key || 0 === strcasecmp( $status['label'], $label ) ) {
				return $status;
			}
		}

		return null;
	}
}

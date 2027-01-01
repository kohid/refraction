<?php
namespace Refraction\Modules\Addons\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The add-ons: parts of Refraction made of whole modules that a site can turn on and off (Refraction > Add-ons). The
 * modules manager asks modules_off() before it loads anything, so an add-on that is off costs nothing.
 *
 * An add-on's code may come from another plugin (Refraction Pro): its classes keep the Refraction\Modules\ names, and
 * an add-on without its code is "missing": no switch, its data kept. See docs/refraction/addons.md.
 */
class Registry {

	/** Ids that are off. An option of its own, so an add-on made later starts on. */
	const OPTION = 'refraction_addons_off';

	private static ?array $all = null;

	/**
	 * Id => [ title, text, contains, modules, needs (add-on ids), widgets (type prefixes), available (its code is here) ].
	 * With "needs_plugin" (see woocommerce()) the add-on waits for another plugin: it is not available without it.
	 *
	 * @return array<string, array>
	 */
	public static function all(): array {
		if ( null !== self::$all ) {
			return self::$all;
		}

		$addons = [
			'form-builder' => [
				'title' => __( 'Form Builder', 'refraction' ),
				'text' => __( 'Booking, order and request forms built in the page editor, with prices, steps and uploads. Every answer becomes a record you can search, confirm and edit.', 'refraction' ),
				'contains' => __( 'Form fields, Records widgets, Dashboard and User Profile pages', 'refraction' ),
				// The page types are also the accounts add-on's: they stay while one of the two is on.
				'modules' => [ 'form-builder', 'records-dashboard', 'dashboard-pages' ],
				'needs' => [],
				'widgets' => [ 'rfb-', 'refraction-record', 'refraction-sidebar-panel' ],
			],
			'events' => [
				'title' => __( 'Event Builder', 'refraction' ),
				'text' => __( 'Events with a page of their own, event types with their own form, and tickets people book on your site.', 'refraction' ),
				'contains' => __( 'Events, bookings, Event Calendar, Events List and Event Gallery', 'refraction' ),
				'modules' => [ 'events' ],
				'needs' => [ 'form-builder' ],
				'widgets' => [ 'rfb-field-event-', 'refraction-event' ],
			],
			'accounts' => [
				'title' => __( 'Dashboard And User Profile', 'refraction' ),
				'text' => __( 'Account pages people sign in to: their profile, each of their details as a widget of its own, and dashboards with charts, tables and figures.', 'refraction' ),
				'contains' => __( 'User Profile, User Details and Dashboard widgets, Dashboard and User Profile pages', 'refraction' ),
				'modules' => [ 'user-profile', 'dashboard-widgets', 'dashboard-pages' ],
				'needs' => [],
				'widgets' => [ 'refraction-profile-', 'refraction-user-', 'refraction-chart', 'refraction-data-table', 'refraction-stat-card' ],
			],
		];

		foreach ( $addons as $id => $addon ) {
			$addons[ $id ]['available'] = self::has_code( $addon['modules'] );
		}

		/**
		 * The add-ons of the Add-ons screen.
		 *
		 * @param array $addons Id => add-on, see Registry::all().
		 */
		self::$all = (array) apply_filters( 'refraction/addons', $addons );

		return self::$all;
	}

	/** WooCommerce as a plugin something here needs: what an add-on says in "needs_plugin". */
	public static function woocommerce(): array {
		return [
			'name' => 'WooCommerce',
			'file' => 'woocommerce/woocommerce.php',
			'slug' => 'woocommerce',
			'active' => class_exists( 'WooCommerce' ),
		];
	}

	/** The plugin an add-on waits for, null when it needs none or it is active. */
	public static function plugin_missing( string $id ): ?array {
		$plugin = self::all()[ $id ]['needs_plugin'] ?? null;

		return $plugin && empty( $plugin['active'] ) ? $plugin : null;
	}

	private static function has_code( array $modules ): bool {
		foreach ( $modules as $module ) {
			if ( ! class_exists( self::module_class( $module ) ) ) {
				return false;
			}
		}

		return true;
	}

	private static function module_class( string $module ): string {
		return 'Refraction\\Modules\\' . str_replace( ' ', '', ucwords( str_replace( '-', ' ', $module ) ) ) . '\\Module';
	}

	private static function off(): array {
		return array_filter( (array) get_option( self::OPTION, [] ), 'is_string' );
	}

	/** On: its code is here, nobody turned it off, and what it needs is on too. */
	public static function is_on( string $id ): bool {
		$addon = self::all()[ $id ] ?? null;

		if ( ! $addon || ! $addon['available'] || in_array( $id, self::off(), true ) ) {
			return false;
		}

		foreach ( $addon['needs'] as $needed ) {
			if ( ! self::is_on( $needed ) ) {
				return false;
			}
		}

		return true;
	}

	/**
	 * Turns an add-on on (with what it needs) or off (with what needs it).
	 *
	 * @return string[] Ids of the add-ons that changed.
	 */
	public static function set( string $id, bool $on ): array {
		$before = self::ids_on();
		$off = array_diff( self::off(), $on ? self::with_needs( $id ) : [] );

		if ( ! $on ) {
			$off = array_merge( $off, self::with_dependents( $id ) );
		}

		update_option( self::OPTION, array_values( array_unique( $off ) ) );

		// Events have addresses of their own: WordPress writes its rules again on the next request.
		delete_option( 'rewrite_rules' );

		$after = self::ids_on();

		return array_values( array_merge( array_diff( $after, $before ), array_diff( $before, $after ) ) );
	}

	private static function ids_on(): array {
		return array_values( array_filter( array_keys( self::all() ), [ __CLASS__, 'is_on' ] ) );
	}

	private static function with_needs( string $id ): array {
		$ids = [ $id ];

		foreach ( self::all()[ $id ]['needs'] ?? [] as $needed ) {
			$ids = array_merge( $ids, self::with_needs( $needed ) );
		}

		return $ids;
	}

	private static function with_dependents( string $id ): array {
		$ids = [ $id ];

		foreach ( self::all() as $other => $addon ) {
			if ( in_array( $id, $addon['needs'], true ) ) {
				$ids = array_merge( $ids, self::with_dependents( $other ) );
			}
		}

		return $ids;
	}

	/** Module names the modules manager leaves out: those no add-on that is on uses. */
	public static function modules_off(): array {
		$off = [];
		$used = [];

		foreach ( self::all() as $id => $addon ) {
			if ( self::is_on( $id ) ) {
				$used = array_merge( $used, $addon['modules'] );
			} else {
				$off = array_merge( $off, $addon['modules'] );
			}
		}

		return array_values( array_diff( array_unique( $off ), $used ) );
	}

	/** The add-on a widget type belongs to, '' for none. The longest matching prefix wins. */
	public static function of_widget( string $type ): string {
		$found = '';
		$length = 0;

		foreach ( self::all() as $id => $addon ) {
			foreach ( $addon['widgets'] as $prefix ) {
				if ( strlen( $prefix ) > $length && 0 === strpos( $type, $prefix ) ) {
					$found = $id;
					$length = strlen( $prefix );
				}
			}
		}

		return $found;
	}

	/** What the site holds of an add-on, in words, read without its code: "3 forms", "12 records". */
	public static function holds( string $id ): array {
		$parts = [];

		if ( 'form-builder' === $id ) {
			$forms = count( (array) get_option( 'refraction_form_builder_collections', [] ) );
			$records = self::count_posts( 'refraction_fb_record' );

			if ( $forms ) {
				/* translators: %s: number of forms. */
				$parts[] = sprintf( _n( '%s form', '%s forms', $forms, 'refraction' ), number_format_i18n( $forms ) );
			}
			if ( $records ) {
				/* translators: %s: number of records. */
				$parts[] = sprintf( _n( '%s record', '%s records', $records, 'refraction' ), number_format_i18n( $records ) );
			}
		} elseif ( 'events' === $id ) {
			$events = self::count_posts( 'refraction_event' );
			$bookings = self::count_posts( 'refraction_booking' );

			if ( $events ) {
				/* translators: %s: number of events. */
				$parts[] = sprintf( _n( '%s event', '%s events', $events, 'refraction' ), number_format_i18n( $events ) );
			}
			if ( $bookings ) {
				/* translators: %s: number of bookings. */
				$parts[] = sprintf( _n( '%s booking', '%s bookings', $bookings, 'refraction' ), number_format_i18n( $bookings ) );
			}
		} else {
			$pages = self::count_pages_with( self::all()[ $id ]['widgets'] ?? [] );

			if ( $pages ) {
				/* translators: %s: number of pages. */
				$parts[] = sprintf( _n( '%s page', '%s pages', $pages, 'refraction' ), number_format_i18n( $pages ) );
			}
		}

		return $parts;
	}

	/** Pages and templates that hold a widget whose type starts with one of these. Asked on the Add-ons screen and while the code is missing. */
	private static function count_pages_with( array $prefixes ): int {
		global $wpdb;

		if ( ! $prefixes ) {
			return 0;
		}

		$likes = array_map( static fn( string $prefix ): string => '%' . $wpdb->esc_like( '"widgetType":"' . $prefix ) . '%', $prefixes );
		$any = implode( ' OR ', array_fill( 0, count( $likes ), 'm.meta_value LIKE %s' ) );

		// phpcs:ignore WordPress.DB -- only placeholders are put together.
		return (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT( DISTINCT p.ID ) FROM {$wpdb->posts} p JOIN {$wpdb->postmeta} m ON m.post_id = p.ID AND m.meta_key = '_refraction_data' WHERE p.post_type <> 'revision' AND p.post_status NOT IN ( 'trash', 'auto-draft', 'inherit' ) AND ( {$any} )", $likes ) );
	}

	private static function count_posts( string $post_type ): int {
		global $wpdb;

		// wp_count_posts() says nothing about a type that is not registered, which is the case while the add-on is off.
		return (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$wpdb->posts} WHERE post_type = %s AND post_status NOT IN ( 'trash', 'auto-draft', 'inherit' )", $post_type ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
	}
}

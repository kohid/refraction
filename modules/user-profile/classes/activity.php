<?php
namespace Refraction\Modules\UserProfile\Classes;

use Refraction\Modules\Events\Classes\Bookings;
use Refraction\Modules\Events\Classes\Event_Data;
use Refraction\Modules\FormBuilder\Classes\Collections;
use Refraction\Modules\FormBuilder\Classes\Records;
use Refraction\Modules\FormBuilder\Classes\Schema;
use Refraction\Modules\Forms\Classes\Schema as Forms_Schema;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * What a person did on the site while signed in. Only what carries their account is listed, never what merely has
 * their email address: anyone can type another person's address into a form or an account.
 *
 * Each entry: source, title, time (UTC seconds), note, status, tone (good, wait, bad, plain), amount (HTML), url.
 */
class Activity {

	const TONES = [ 'success' => 'good', 'primary' => 'plain', 'info' => 'plain', 'warning' => 'wait', 'danger' => 'bad' ];

	/** The kinds of activity this site can have: key => name. */
	public static function sources(): array {
		$sources = [];

		if ( post_type_exists( 'refraction_booking' ) && class_exists( Bookings::class ) ) {
			$sources['event'] = __( 'Event bookings', 'refraction' );
		}

		if ( post_type_exists( 'refraction_fb_record' ) && class_exists( Records::class ) ) {
			$sources['form'] = __( 'Bookings and requests', 'refraction' );
		}

		if ( function_exists( 'wc_get_orders' ) ) {
			$sources['order'] = __( 'Orders', 'refraction' );
		}

		$sources['message'] = __( 'Messages', 'refraction' );
		$sources['comment'] = __( 'Comments', 'refraction' );

		return $sources;
	}

	/** Newest first. */
	public static function of( int $user_id, array $sources, int $limit ): array {
		$entries = [];

		foreach ( array_intersect( array_keys( self::sources() ), $sources ) as $source ) {
			$entries = array_merge( $entries, self::$source( $user_id, $limit ) );
		}

		usort( $entries, static fn( array $a, array $b ): int => $b['time'] <=> $a['time'] );

		return array_slice( $entries, 0, $limit );
	}

	private static function entry( string $source, string $title, int $time, array $more = [] ): array {
		return array_merge( [ 'source' => $source, 'title' => $title, 'time' => $time, 'note' => '', 'status' => '', 'tone' => 'plain', 'amount' => '', 'url' => '' ], $more );
	}

	private static function posts( string $type, int $user_id, int $limit ): array {
		return $user_id ? get_posts( [ 'post_type' => $type, 'post_status' => [ 'publish', 'private' ], 'author' => $user_id, 'numberposts' => $limit, 'suppress_filters' => false ] ) : [];
	}

	private static function event( int $user_id, int $limit ): array {
		$labels = [ 'booked' => [ __( 'Booked', 'refraction' ), 'wait' ], 'paid' => [ __( 'Paid', 'refraction' ), 'good' ], 'cancelled' => [ __( 'Cancelled', 'refraction' ), 'bad' ] ];
		$entries = [];

		foreach ( self::posts( Bookings::CPT, $user_id, $limit ) as $post ) {
			$meta = static fn( string $key ): string => (string) get_post_meta( $post->ID, Bookings::META . '_' . $key, true );
			$event = (int) $meta( 'event' );
			$there = $event && 'publish' === get_post_status( $event );
			$card = $there ? Event_Data::card( $event ) : [];
			$tickets = (int) $meta( 'tickets' );
			$status = $labels[ $meta( 'status' ) ] ?? $labels['booked'];

			$entries[] = self::entry( 'event', $there ? $card['title'] : __( 'An event that is no longer listed', 'refraction' ), (int) get_post_timestamp( $post ), [
				/* translators: %d: number of tickets. */
				'note' => implode( ', ', array_filter( [ $card['date'] ?? '', $card['time'] ?? '', $tickets ? sprintf( _n( '%d ticket', '%d tickets', $tickets, 'refraction' ), $tickets ) : '' ] ) ),
				'status' => $status[0],
				'tone' => $status[1],
				'url' => $card['url'] ?? '',
			] );
		}

		return $entries;
	}

	private static function form( int $user_id, int $limit ): array {
		$forms = ( new Collections() )->all();
		$entries = [];

		foreach ( self::posts( Records::POST_TYPE, $user_id, $limit ) as $post ) {
			$form = $forms[ (string) get_post_meta( $post->ID, Records::META_TYPE, true ) ] ?? null;

			if ( ! $form ) {
				continue;
			}

			$status = Schema::status( $form, (string) get_post_meta( $post->ID, Records::META_STATUS, true ) );
			$reference = (string) get_post_meta( $post->ID, Records::META_REFERENCE, true );

			$entries[] = self::entry( 'form', (string) $form['label'], (int) get_post_timestamp( $post ), [
				/* translators: %s: reference number. */
				'note' => '' !== $reference ? sprintf( __( 'Reference %s', 'refraction' ), $reference ) : '',
				'status' => (string) ( $status['label'] ?? '' ),
				'tone' => self::TONES[ $status['color'] ?? '' ] ?? 'plain',
			] );
		}

		return $entries;
	}

	private static function order( int $user_id, int $limit ): array {
		$tones = [ 'completed' => 'good', 'processing' => 'good', 'pending' => 'wait', 'on-hold' => 'wait', 'cancelled' => 'bad', 'failed' => 'bad' ];
		$entries = [];

		foreach ( $user_id ? wc_get_orders( [ 'customer_id' => $user_id, 'limit' => $limit, 'orderby' => 'date', 'order' => 'DESC', 'type' => 'shop_order' ] ) : [] as $order ) {
			$status = $order->get_status();

			if ( 'checkout-draft' === $status || ! $order->get_date_created() ) {
				continue;
			}

			$count = $order->get_item_count();

			/* translators: %s: order number. */
			$entries[] = self::entry( 'order', sprintf( __( 'Order %s', 'refraction' ), $order->get_order_number() ), $order->get_date_created()->getTimestamp(), [
				/* translators: %d: number of items. */
				'note' => sprintf( _n( '%d item', '%d items', $count, 'refraction' ), $count ),
				'status' => wc_get_order_status_name( $status ),
				'tone' => $tones[ $status ] ?? 'plain',
				'amount' => $order->get_formatted_order_total(),
				'url' => $order->get_view_order_url(),
			] );
		}

		return $entries;
	}

	private static function message( int $user_id, int $limit ): array {
		global $wpdb;

		if ( ! $user_id || ! class_exists( Forms_Schema::class ) || ! get_option( Forms_Schema::VERSION_OPTION ) ) {
			return [];
		}

		$rows = (array) $wpdb->get_results( $wpdb->prepare( 'SELECT form_name, created_gmt FROM ' . Forms_Schema::table( 'submissions' ) . ' WHERE user_id = %d AND status <> %s ORDER BY id DESC LIMIT %d', $user_id, 'trash', $limit ) ); // phpcs:ignore WordPress.DB

		return array_map( static fn( $row ): array => self::entry( 'message', '' !== $row->form_name ? $row->form_name : __( 'Message', 'refraction' ), (int) strtotime( $row->created_gmt . ' UTC' ), [ 'status' => __( 'Sent', 'refraction' ), 'tone' => 'good' ] ), $rows );
	}

	private static function comment( int $user_id, int $limit ): array {
		$entries = [];

		foreach ( $user_id ? get_comments( [ 'user_id' => $user_id, 'number' => $limit, 'status' => 'all', 'type' => 'comment' ] ) : [] as $comment ) {
			$held = '1' !== (string) $comment->comment_approved;
			$entries[] = self::entry( 'comment', html_entity_decode( get_the_title( (int) $comment->comment_post_ID ), ENT_QUOTES, 'UTF-8' ), (int) strtotime( $comment->comment_date_gmt . ' UTC' ), [
				'note' => wp_trim_words( wp_strip_all_tags( $comment->comment_content ), 14 ),
				'status' => $held ? __( 'Being checked', 'refraction' ) : '',
				'tone' => 'wait',
				'url' => $held ? '' : (string) get_comment_link( $comment ),
			] );
		}

		return $entries;
	}

	/** How many of one kind, or of 'all'. The same ones My Activity lists. */
	public static function count( int $user_id, string $source ): int {
		global $wpdb;

		if ( 'all' === $source ) {
			return array_sum( array_map( static fn( $one ): int => self::count( $user_id, (string) $one ), array_keys( self::sources() ) ) );
		}

		if ( ! $user_id || ! isset( self::sources()[ $source ] ) ) {
			return 0;
		}

		switch ( $source ) {
			case 'event':
			case 'form':
				$query = [ 'post_type' => 'event' === $source ? Bookings::CPT : Records::POST_TYPE, 'post_status' => [ 'publish', 'private' ], 'author' => $user_id, 'posts_per_page' => 1, 'fields' => 'ids' ];

				if ( 'form' === $source ) {
					$forms = array_keys( ( new Collections() )->all() );

					if ( ! $forms ) {
						return 0;
					}

					$query['meta_query'] = [ [ 'key' => Records::META_TYPE, 'value' => $forms, 'compare' => 'IN' ] ]; // phpcs:ignore WordPress.DB.SlowDBQuery -- one person's own.
				}

				return (int) ( new \WP_Query( $query ) )->found_posts;
			case 'order':
				return (int) wc_get_orders( [ 'customer_id' => $user_id, 'limit' => 1, 'paginate' => true, 'return' => 'ids', 'type' => 'shop_order', 'status' => array_diff( array_keys( wc_get_order_statuses() ), [ 'wc-checkout-draft' ] ) ] )->total;
			case 'message':
				return class_exists( Forms_Schema::class ) && get_option( Forms_Schema::VERSION_OPTION ) ? (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . Forms_Schema::table( 'submissions' ) . ' WHERE user_id = %d AND status <> %s', $user_id, 'trash' ) ) : 0; // phpcs:ignore WordPress.DB
			default:
				return (int) get_comments( [ 'user_id' => $user_id, 'status' => 'all', 'type' => 'comment', 'count' => true ] );
		}
	}

	/** For Edit Mode, when the person building the page has done nothing yet: one of each kind chosen. */
	public static function samples( array $sources ): array {
		$samples = [
			'event' => self::entry( 'event', __( 'Summer open evening', 'refraction' ), time() - DAY_IN_SECONDS, [ 'note' => __( '2 tickets', 'refraction' ), 'status' => __( 'Paid', 'refraction' ), 'tone' => 'good', 'url' => '#' ] ),
			'form' => self::entry( 'form', __( 'Appointment request', 'refraction' ), time() - 3 * DAY_IN_SECONDS, [ 'note' => __( 'Reference AB-1042', 'refraction' ), 'status' => __( 'Pending', 'refraction' ), 'tone' => 'wait' ] ),
			'order' => self::entry( 'order', __( 'Order 318', 'refraction' ), time() - 9 * DAY_IN_SECONDS, [ 'note' => __( '3 items', 'refraction' ), 'status' => __( 'Completed', 'refraction' ), 'tone' => 'good', 'amount' => '$64.00', 'url' => '#' ] ),
			'message' => self::entry( 'message', __( 'Contact form', 'refraction' ), time() - 20 * DAY_IN_SECONDS, [ 'status' => __( 'Sent', 'refraction' ), 'tone' => 'good' ] ),
			'comment' => self::entry( 'comment', __( 'How we choose our suppliers', 'refraction' ), time() - 31 * DAY_IN_SECONDS, [ 'note' => __( 'This was really helpful, thank you.', 'refraction' ), 'url' => '#' ] ),
		];

		return array_values( array_intersect_key( $samples, array_flip( $sources ) ) );
	}
}

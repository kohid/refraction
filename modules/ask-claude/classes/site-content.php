<?php
namespace Refraction\Modules\AskClaude\Classes;

use Refraction\TemplateLibrary\Source_Local;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * What the site holds, by name, for the widgets that are told what to show with an id (a product, a post, a category, a
 * menu): the list_content tool (0.222.0). Only kinds visitors can open, so never answers to forms, bookings or orders,
 * and only entries this account may read.
 */
class Site_Content {

	const PER_PAGE = 50;

	const MENU = 'menu';

	/** Kinds with a tool of their own, or that are no content. */
	const ELSEWHERE = [ 'page', 'attachment', Source_Local::CPT, 'e-floating-buttons' ];

	/** @return \WP_Post_Type[] by name */
	private static function types(): array {
		return array_filter( get_post_types( [], 'objects' ), static function ( $type ) {
			return is_post_type_viewable( $type ) && ! in_array( $type->name, self::ELSEWHERE, true );
		} );
	}

	/** @return \WP_Taxonomy[] by name: those of the kinds above. */
	private static function taxonomies(): array {
		$types = array_merge( array_keys( self::types() ), [ 'page' ] );

		return array_filter( get_taxonomies( [], 'objects' ), static function ( $taxonomy ) use ( $types ) {
			return is_taxonomy_viewable( $taxonomy ) && 'post_format' !== $taxonomy->name && array_intersect( $types, (array) $taxonomy->object_type );
		} );
	}

	/** What can be listed here, with how many there are. @return array[] */
	public static function kinds(): array {
		$out = [];

		foreach ( self::types() as $name => $type ) {
			$out[] = [ 'kind' => $name, 'title' => $type->labels->name, 'published' => (int) ( wp_count_posts( $name )->publish ?? 0 ) ];
		}

		foreach ( self::taxonomies() as $name => $taxonomy ) {
			$out[] = [ 'kind' => $name, 'title' => $taxonomy->labels->name, 'groups' => array_values( (array) $taxonomy->object_type ), 'terms' => (int) wp_count_terms( [ 'taxonomy' => $name, 'hide_empty' => false ] ) ];
		}

		$out[] = [ 'kind' => self::MENU, 'title' => 'Navigation menus', 'terms' => count( wp_get_nav_menus() ) ];

		return $out;
	}

	/** One page of a kind: [ total, items ], null when there is no such kind. */
	public static function items( string $kind, string $search = '', int $page = 1 ): ?array {
		if ( isset( self::types()[ $kind ] ) ) {
			return self::posts( $kind, $search, $page );
		}

		if ( self::MENU !== $kind && ! isset( self::taxonomies()[ $kind ] ) ) {
			return null;
		}

		return self::terms( self::MENU === $kind ? 'nav_menu' : $kind, $search, $page );
	}

	private static function posts( string $type, string $search, int $page ): array {
		$query = new \WP_Query( [
			'post_type' => $type,
			// With 'readable', only the published ones and those this account may read are found and counted.
			'post_status' => [ 'publish', 'private', 'draft', 'pending', 'future' ],
			'perm' => 'readable',
			's' => $search,
			'orderby' => [ 'date' => 'DESC', 'ID' => 'DESC' ],
			'posts_per_page' => self::PER_PAGE,
			'paged' => $page,
		] );
		$items = [];

		foreach ( $query->posts as $post ) {
			if ( current_user_can( 'read_post', $post->ID ) ) {
				$items[] = [ 'id' => $post->ID, 'title' => self::words( $post->post_title ), 'status' => $post->post_status, 'url' => get_permalink( $post ) ];
			}
		}

		return [ 'total' => (int) $query->found_posts, 'items' => $items ];
	}

	private static function terms( string $taxonomy, string $search, int $page ): array {
		$query = [ 'taxonomy' => $taxonomy, 'hide_empty' => false, 'search' => $search ];
		$found = get_terms( $query + [ 'orderby' => 'name', 'number' => self::PER_PAGE, 'offset' => ( $page - 1 ) * self::PER_PAGE ] );
		$items = [];

		foreach ( is_wp_error( $found ) ? [] : $found as $term ) {
			$item = [ 'id' => $term->term_id, 'title' => self::words( $term->name ), 'slug' => $term->slug, 'entries' => $term->count ];
			$items[] = $term->parent ? $item + [ 'parent' => $term->parent ] : $item;
		}

		return [ 'total' => (int) wp_count_terms( $query ), 'items' => $items ];
	}

	private static function words( string $text ): string {
		return html_entity_decode( wp_strip_all_tags( $text ), ENT_QUOTES, 'UTF-8' );
	}
}

<?php
namespace Refraction\Modules\ThemeBuilder\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The Search Form's results while somebody types (0.236.0): what the site's own search would find, a few of them, as
 * the rows of the dropdown. Anybody may ask, so it only ever answers with published things that the site's search
 * shows to a visitor: no drafts, no private or password-protected posts, no kinds left out of search.
 */
class Live_Search {

	const ROUTE = '/live-search';
	const MOST = 20;

	/** What a row can show besides its title. */
	const PARTS = [ 'image', 'kind', 'date', 'excerpt', 'price' ];

	public static function register_route(): void {
		register_rest_route( 'refraction/v1', self::ROUTE, [
			'methods' => 'GET',
			'permission_callback' => '__return_true',
			'args' => [
				'q' => [ 'type' => 'string', 'required' => true, 'maxLength' => 100 ],
				'type' => [ 'type' => 'string', 'default' => '' ],
				'n' => [ 'type' => 'integer', 'default' => 6, 'minimum' => 1, 'maximum' => self::MOST ],
				'show' => [ 'type' => 'string', 'default' => '' ],
				'group' => [ 'type' => 'boolean', 'default' => false ],
				'mark' => [ 'type' => 'boolean', 'default' => false ],
			],
			'callback' => static fn( \WP_REST_Request $request ) => rest_ensure_response( self::find( $request->get_params() ) ),
		] );
	}

	/** The kinds of content the site's search covers: name => label. */
	public static function types(): array {
		$types = [];

		foreach ( get_post_types( [ 'public' => true, 'exclude_from_search' => false ], 'objects' ) as $type ) {
			if ( 'attachment' !== $type->name ) {
				$types[ $type->name ] = $type->labels->name;
			}
		}

		return $types;
	}

	/**
	 * @param array $ask `q`, `type`, `n`, `show` (of PARTS, with commas), `group`, `mark`. An empty `q` gives the newest
	 *                   ones, for Edit Mode (the route asks for words).
	 * @return array{html:string,total:int}
	 */
	public static function find( array $ask ): array {
		$words = trim( sanitize_text_field( (string) ( $ask['q'] ?? '' ) ) );
		$types = self::types();
		$type = (string) ( $ask['type'] ?? '' );

		if ( '' === $words && empty( $ask['newest'] ) ) {
			return [ 'html' => '', 'total' => 0 ];
		}

		$query = [
			's' => $words,
			'post_type' => isset( $types[ $type ] ) ? $type : array_keys( $types ),
			'post_status' => 'publish',
			'has_password' => false,
			'posts_per_page' => max( 1, min( self::MOST, (int) ( $ask['n'] ?? 6 ) ) ),
			'ignore_sticky_posts' => true,
		];

		// Products the shop owner keeps out of search.
		if ( taxonomy_exists( 'product_visibility' ) ) {
			$query['tax_query'] = [ [ 'taxonomy' => 'product_visibility', 'field' => 'name', 'terms' => 'exclude-from-search', 'operator' => 'NOT IN' ] ]; // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query
		}

		/**
		 * What the Search Form's dropdown asks the site for.
		 *
		 * @param array $query WP_Query arguments.
		 * @param array $ask   What the form asked.
		 */
		$found = new \WP_Query( apply_filters( 'refraction/search_form/live_query', $query, $ask ) );
		$show = array_intersect( self::PARTS, explode( ',', (string) ( $ask['show'] ?? '' ) ) );
		$mark = ! empty( $ask['mark'] ) ? $words : '';
		$rows = [];

		foreach ( $found->posts as $post ) {
			$rows[ $post->post_type ][] = self::row( $post, $show, $mark, $types );
		}

		$html = '';

		if ( ! empty( $ask['group'] ) ) {
			foreach ( $rows as $name => $of ) {
				$html .= '<div class="refraction-theme-search__group" role="group" aria-label="' . esc_attr( $types[ $name ] ?? $name ) . '"><div class="refraction-theme-search__group-name" aria-hidden="true">' . esc_html( $types[ $name ] ?? $name ) . '</div>' . implode( '', $of ) . '</div>';
			}
		} else {
			foreach ( $found->posts as $post ) {
				$html .= array_shift( $rows[ $post->post_type ] );
			}
		}

		return [ 'html' => $html, 'total' => (int) $found->found_posts ];
	}

	private static function row( \WP_Post $post, array $show, string $mark, array $types ): string {
		$has = array_fill_keys( $show, true );
		$title = html_entity_decode( wp_strip_all_tags( get_the_title( $post ) ), ENT_QUOTES, 'UTF-8' );
		$title = '' === trim( $title ) ? __( '(no title)', 'refraction' ) : $title;
		$image = '';
		$small = [];

		if ( isset( $has['image'] ) ) {
			$picture = get_the_post_thumbnail( $post, 'thumbnail', [ 'alt' => '', 'loading' => 'eager' ] );
			$image = '<span class="refraction-theme-search__image" aria-hidden="true">' . ( $picture ? $picture : esc_html( mb_strtoupper( mb_substr( trim( $title ), 0, 1 ) ) ) ) . '</span>';
		}

		if ( isset( $has['kind'] ) ) {
			$object = get_post_type_object( $post->post_type );
			$small[] = esc_html( $object ? $object->labels->singular_name : '' );
		}

		if ( isset( $has['date'] ) && 'page' !== $post->post_type && 'product' !== $post->post_type ) {
			$small[] = '<time datetime="' . esc_attr( get_the_date( 'c', $post ) ) . '">' . esc_html( get_the_date( '', $post ) ) . '</time>';
		}

		$excerpt = isset( $has['excerpt'] ) ? self::excerpt( $post ) : '';
		$price = '';

		if ( isset( $has['price'] ) && 'product' === $post->post_type && function_exists( 'wc_get_product' ) ) {
			$product = wc_get_product( $post );
			$price = $product ? (string) $product->get_price_html() : '';
		}

		return '<a class="refraction-theme-search__hit" role="option" aria-selected="false" tabindex="-1" id="' . esc_attr( wp_unique_id( 'refraction-hit-' . $post->ID . '-' ) ) . '" href="' . esc_url( get_permalink( $post ) ) . '">'
			. $image
			. '<span class="refraction-theme-search__words"><span class="refraction-theme-search__title">' . self::marked( $title, $mark ) . '</span>'
			. ( $small ? '<span class="refraction-theme-search__small">' . implode( '', array_map( static fn( $one ) => '<span>' . $one . '</span>', $small ) ) . '</span>' : '' )
			. ( '' === $excerpt ? '' : '<span class="refraction-theme-search__excerpt">' . self::marked( $excerpt, $mark ) . '</span>' )
			. '</span>'
			. ( '' === $price ? '' : '<span class="refraction-theme-search__price">' . wp_kses_post( $price ) . '</span>' )
			. '</a>';
	}

	/** A short text: the post's own excerpt, else the start of its words (never run through the page builder). */
	private static function excerpt( \WP_Post $post ): string {
		$text = '' !== trim( $post->post_excerpt ) ? $post->post_excerpt : strip_shortcodes( $post->post_content );

		return html_entity_decode( wp_trim_words( wp_strip_all_tags( $text, true ), 16 ), ENT_QUOTES, 'UTF-8' );
	}

	/** Escaped text with the searched words in <mark>. Cut first and escaped after, so an entity is never cut in two. */
	public static function marked( string $text, string $words ): string {
		$words = array_filter( (array) preg_split( '/\s+/u', $words ), static fn( $word ) => '' !== $word );

		if ( ! $words ) {
			return esc_html( $text );
		}

		$parts = preg_split( '/(' . implode( '|', array_map( static fn( $word ) => preg_quote( $word, '/' ), $words ) ) . ')/iu', $text, -1, PREG_SPLIT_DELIM_CAPTURE );

		if ( ! $parts ) {
			return esc_html( $text );
		}

		$html = '';

		foreach ( $parts as $index => $part ) {
			$html .= $index % 2 ? '<mark>' . esc_html( $part ) . '</mark>' : esc_html( $part );
		}

		return $html;
	}
}

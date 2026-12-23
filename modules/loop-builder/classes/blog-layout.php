<?php
namespace Refraction\Modules\LoopBuilder\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Layout rules of the Blog Posts and Blog Archive widgets (pure): which place a post takes, how large a Mosaic tile is,
 * what a place has room for, and the reading time.
 */
class Blog_Layout {

	const LAYOUTS = [ 'cards', 'lead', 'overlay', 'mosaic', 'list', 'index', 'timeline' ];

	const WORDS_A_MINUTE = 200;

	public static function clean( string $layout ): string {
		return in_array( $layout, self::LAYOUTS, true ) ? $layout : 'cards';
	}

	/**
	 * The place of a post: `lead` (the large story), `side` (small, beside it) or `card`.
	 *
	 * @param int  $index  Position on this page, from 0.
	 * @param int  $count  Posts on this page.
	 * @param int  $page   Page number.
	 * @param bool $append Whether pages are added below one another (Load more, infinite load).
	 * @param int  $side   Places beside the large story.
	 */
	public static function role( string $layout, int $index, int $count, int $page, bool $append, int $side ): string {
		// Posts that Load more adds go below: a second large story in the middle of the page would read as a new page.
		if ( 'lead' !== $layout || ( $append && $page > 1 ) ) {
			return 'card';
		}

		if ( 0 === $index ) {
			return 'lead';
		}

		return $index <= self::side_count( $count, $side ) ? 'side' : 'card';
	}

	/** Posts beside the large story: the rows it covers. */
	public static function side_count( int $count, int $side ): int {
		return max( 0, min( $count - 1, $side ) );
	}

	/**
	 * A Mosaic tile's [ columns, rows ] on a grid of four columns. Four tiles fill two rows (one large, two small, one
	 * wide), every second four are mirrored, and what is left at the end fills its own rows. A grid of two columns
	 * (tablets) is filled by the same tiles, none wider than the grid.
	 */
	public static function tile( int $index, int $count ): array {
		$rest = $count % 4;

		if ( $rest && $index >= $count - $rest ) {
			$ends = [ 1 => [ [ 4, 1 ] ], 2 => [ [ 2, 1 ], [ 2, 1 ] ], 3 => [ [ 2, 2 ], [ 2, 1 ], [ 2, 1 ] ] ];

			return $ends[ $rest ][ $index - ( $count - $rest ) ];
		}

		$four = intdiv( $index, 4 ) % 2 ? [ [ 1, 1 ], [ 1, 1 ], [ 2, 2 ], [ 2, 1 ] ] : [ [ 2, 2 ], [ 1, 1 ], [ 1, 1 ], [ 2, 1 ] ];

		return $four[ $index % 4 ];
	}

	/** Whether a place has room for a part (`excerpt`, `button`). */
	public static function shows( string $layout, string $role, string $part ): bool {
		if ( in_array( $part, [ 'excerpt', 'button' ], true ) ) {
			return 'side' !== $role && ! in_array( $layout, [ 'index', 'mosaic' ], true ) && ( 'button' !== $part || 'timeline' !== $layout );
		}

		return true;
	}

	public static function reading_minutes( string $content ): int {
		$text = (string) preg_replace( [ '/<(script|style)\b.*?<\/\1>/is', '/\[[^\]]*\]/', '/<[^>]+>/' ], ' ', $content );
		$words = preg_split( '/\s+/u', trim( $text ), -1, PREG_SPLIT_NO_EMPTY );

		return max( 1, (int) ceil( count( is_array( $words ) ? $words : [] ) / self::WORDS_A_MINUTE ) );
	}

	/** WP_Query arguments of a visitor's order, [] for anything not on the list. */
	public static function sort_args( string $sort ): array {
		$orders = [
			'newest' => [ 'orderby' => 'date', 'order' => 'DESC' ],
			'oldest' => [ 'orderby' => 'date', 'order' => 'ASC' ],
			'title' => [ 'orderby' => 'title', 'order' => 'ASC' ],
			'comments' => [ 'orderby' => [ 'comment_count' => 'DESC', 'date' => 'DESC' ] ],
		];

		return $orders[ $sort ] ?? [];
	}
}

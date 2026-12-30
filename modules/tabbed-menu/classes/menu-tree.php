<?php
namespace Refraction\Modules\TabbedMenu\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The menu of Tabbed Menu as a tree: tabs that hold links that hold links. Made from the rows of the panel, where the
 * order is the structure (a link belongs to the tab above it, a link under a link to the link above it), and from
 * WordPress menus. Knows no WordPress: scripts/test-tabbed-menu.php.
 */
class Menu_Tree {

	/**
	 * @param array         $rows The widget's rows (`kind`: tab, link, sub).
	 * @param callable|null $menu Gives the items of a WordPress menu by its slug.
	 * @return array[] Tabs: label, icon, row (1-based, for Edit Mode), links.
	 */
	public static function from_rows( array $rows, ?callable $menu = null ): array {
		$tabs = [];

		foreach ( array_values( $rows ) as $i => $row ) {
			$kind = $row['kind'] ?? 'link';

			if ( 'tab' === $kind ) {
				$tabs[] = [
					'label' => trim( (string) ( $row['label'] ?? '' ) ),
					'icon' => $row['icon'] ?? [],
					'row' => $i + 1,
					'links' => $menu && 'menu' === ( $row['from'] ?? '' ) ? self::from_menu( $menu( (string) ( $row['menu'] ?? '' ) ) ) : [],
				];
				continue;
			}

			$link = [
				'label' => trim( (string) ( $row['label'] ?? '' ) ),
				'icon' => $row['icon'] ?? [],
				'row' => $i + 1,
				'url' => trim( (string) ( $row['link']['url'] ?? '' ) ),
				'link' => $row['link'] ?? [],
				'new' => ! empty( $row['link']['is_external'] ),
				'rel' => '',
				'state' => '',
				'links' => [],
			];

			if ( '' === $link['label'] && empty( $link['icon']['value'] ) ) {
				continue;
			}

			if ( ! $tabs ) {
				$tabs[] = [ 'label' => '', 'icon' => [], 'row' => 0, 'links' => [] ];
			}

			$links = &$tabs[ count( $tabs ) - 1 ]['links'];

			if ( 'sub' === $kind && $links ) {
				$links[ count( $links ) - 1 ]['links'][] = $link;
			} else {
				$links[] = $link;
			}

			unset( $links );
		}

		return $tabs;
	}

	/** @param object[] $items As wp_get_nav_menu_items() gives them. */
	public static function from_menu( array $items ): array {
		$items = array_filter( $items, static fn( $item ) => empty( $item->_invalid ) );
		$ids = array_map( static fn( $item ) => (int) $item->ID, $items );
		$under = [];

		foreach ( $items as $item ) {
			$parent = (int) $item->menu_item_parent;
			$under[ in_array( $parent, $ids, true ) && (int) $item->ID !== $parent ? $parent : 0 ][] = $item;
		}

		return self::level( $under, 0 );
	}

	private static function level( array $under, int $parent, int $depth = 0 ): array {
		return array_map( static fn( $item ) => [
			'label' => (string) $item->title,
			'icon' => [],
			'row' => 0,
			'url' => (string) $item->url,
			'link' => [],
			'new' => '_blank' === ( $item->target ?? '' ),
			'rel' => (string) ( $item->xfn ?? '' ),
			'state' => '',
			'links' => $depth < 5 ? self::level( $under, (int) $item->ID, $depth + 1 ) : [],
		], $under[ $parent ] ?? [] );
	}

	/**
	 * Marks the page somebody is on: `current` on its link, `above` on the links it stands under. A page that is not in
	 * the menu itself marks the link of the nearest page above it (/news/2025/ marks /news/).
	 *
	 * @return array{0: array[], 1: int} The tabs, and which one holds that link (0 when none does).
	 */
	public static function mark( array $tabs, string $here, string $home ): array {
		$at = self::address( $here, $home );
		$root = self::address( $home, $home );
		$best = 0;

		$score = static function ( array $links ) use ( &$score, &$best, $at, $root, $home ): array {
			foreach ( $links as &$link ) {
				$link['score'] = self::score( self::address( $link['url'], $home ), $at, $root );
				$best = max( $best, $link['score'] );
				$link['links'] = $score( $link['links'] );
			}

			return $links;
		};

		foreach ( $tabs as &$tab ) {
			$tab['links'] = $score( $tab['links'] );
		}
		unset( $tab );

		$open = null;
		$state = static function ( array $links, bool &$found ) use ( &$state, &$best ): array {
			foreach ( $links as &$link ) {
				$below = false;
				$link['links'] = $state( $link['links'], $below );
				$own = $best > 0 && $link['score'] === $best;
				$link['state'] = $own && PHP_INT_MAX === $best ? 'current' : ( $own || $below ? 'above' : '' );
				$found = $found || $own || $below;
				unset( $link['score'] );
			}

			return $links;
		};

		foreach ( $tabs as $i => &$tab ) {
			$found = false;
			$tab['links'] = $state( $tab['links'], $found );
			$open = $found && null === $open ? $i : $open;
		}

		return [ $tabs, (int) $open ];
	}

	/** Whether a link leads to the page somebody is on. A link to a place on the page itself (#prices) does not count. */
	public static function is_page( string $url, string $here, string $home ): bool {
		return '' !== $url && '#' !== $url[0] && PHP_INT_MAX === self::score( self::address( $url, $home ), self::address( $here, $home ), self::address( $home, $home ) );
	}

	/** How well a link fits the page: PHP_INT_MAX is the page itself, else the length of the address above it. */
	private static function score( ?array $link, ?array $at, ?array $root ): int {
		if ( ! $link || ! $at || $link['host'] !== $at['host'] ) {
			return 0;
		}

		if ( $link['path'] === $at['path'] && ! array_diff_assoc( $link['query'], $at['query'] ) ) {
			// The plain home address is not the page of /?page_id=5.
			return ! $link['query'] && array_intersect_key( $at['query'], array_flip( [ 'p', 'page_id', 'cat', 'post_type' ] ) ) ? 0 : PHP_INT_MAX;
		}

		return ! $link['query'] && $link['path'] !== $root['path'] && 0 === strpos( $at['path'], $link['path'] . '/' ) ? strlen( $link['path'] ) : 0;
	}

	/** Host, path and questions of an address, null when it is no page (an anchor, a phone number). */
	private static function address( string $url, string $home ): ?array {
		$parts = parse_url( $url ); // phpcs:ignore WordPress.WP.AlternativeFunctions.parse_url_parse_url -- no WordPress here.

		if ( ! $parts || ( empty( $parts['host'] ) && empty( $parts['path'] ) && empty( $parts['query'] ) ) || ! in_array( strtolower( $parts['scheme'] ?? 'https' ), [ 'http', 'https' ], true ) ) {
			return null;
		}

		parse_str( $parts['query'] ?? '', $query );

		return [
			'host' => strtolower( $parts['host'] ?? (string) parse_url( $home, PHP_URL_HOST ) ), // phpcs:ignore WordPress.WP.AlternativeFunctions.parse_url_parse_url
			'path' => rtrim( rawurldecode( $parts['path'] ?? '' ), '/' ),
			'query' => array_filter( $query, 'is_string' ),
		];
	}
}

<?php
namespace Refraction\Modules\ProWidgets\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Walker for the Nav Menu widget: BEM class names, a real button for every submenu toggle
 * (keyboard and touch), and a CSS-drawn indicator (no icon font needed).
 */
class Nav_Menu_Walker extends \Walker_Nav_Menu {

	/** The widget's own submenu icon (icon library), '' for the CSS-drawn indicator. */
	private string $indicator_html;

	/** Top-level items before the brand in the middle (0: no split), the brand's HTML, and top-level items so far. */
	private int $split_at;

	private string $split_html;

	private int $top_count = 0;

	/** 'roll': the words are in a second span that rolls up. 'desc': descriptions, '' (none), 'sub' or 'all'. */
	private array $look;

	public function __construct( string $indicator_html = '', int $split_at = 0, string $split_html = '', array $look = [] ) {
		$this->look = $look + [ 'roll' => false, 'desc' => '' ];
		$this->indicator_html = $indicator_html;
		$this->split_at = $split_at;
		$this->split_html = $split_html;
	}

	public function start_lvl( &$output, $depth = 0, $args = null ) {
		$output .= '<ul class="refraction-nav-menu__sub refraction-nav-menu__sub--depth-' . (int) ( $depth + 1 ) . '">';
	}

	public function end_lvl( &$output, $depth = 0, $args = null ) {
		$output .= '</ul>';
	}

	public function start_el( &$output, $data_object, $depth = 0, $args = null, $current_object_id = 0 ) {
		$item = $data_object;

		// The brand in the middle: the first list ends here and a second one starts after it (both are the menu).
		if ( 0 === $depth ) {
			if ( $this->split_at > 0 && $this->top_count === $this->split_at ) {
				$output .= '</ul>' . $this->split_html . '<ul class="refraction-nav-menu__list refraction-nav-menu__list--after">';
			}

			++$this->top_count;
		}
		// Not past the last level shown (Submenu Levels): its button would open nothing.
		$levels = (int) ( $args->depth ?? 0 );
		$has_children = in_array( 'menu-item-has-children', (array) $item->classes, true ) && ( $levels < 1 || $depth + 1 < $levels );

		$classes = [ 'refraction-nav-menu__item' ];
		foreach ( (array) $item->classes as $class ) {
			if ( in_array( $class, [ 'menu-item-has-children', 'current-menu-item', 'current-menu-ancestor', 'current-menu-parent', 'current_page_item' ], true ) ) {
				$classes[] = $class;
			}
		}
		if ( $has_children ) {
			$classes[] = 'refraction-nav-menu__item--parent';
		}

		$output .= '<li class="' . esc_attr( implode( ' ', array_unique( $classes ) ) ) . '">';

		$title = apply_filters( 'the_title', $item->title, $item->ID );
		$link_class = 'refraction-nav-menu__link' . ( $depth > 0 ? ' refraction-nav-menu__link--sub' : '' );

		$attrs = ' class="' . esc_attr( $link_class ) . '"';
		$attrs .= ' href="' . esc_url( ! empty( $item->url ) ? $item->url : '#' ) . '"';
		if ( ! empty( $item->target ) ) {
			$attrs .= ' target="' . esc_attr( $item->target ) . '"';
		}
		if ( ! empty( $item->xfn ) ) {
			$attrs .= ' rel="' . esc_attr( $item->xfn ) . '"';
		} elseif ( '_blank' === $item->target ) {
			$attrs .= ' rel="noopener"';
		}
		if ( ! empty( $item->attr_title ) ) {
			$attrs .= ' title="' . esc_attr( $item->attr_title ) . '"';
		}
		if ( in_array( 'current-menu-item', $classes, true ) ) {
			$attrs .= ' aria-current="page"';
		}

		$desc = 'all' === $this->look['desc'] || ( 'sub' === $this->look['desc'] && $depth > 0 ) ? trim( (string) $item->description ) : '';

		$output .= '<a' . $attrs . '>' . $this->words( $title ) . ( '' !== $desc ? '<span class="refraction-nav-menu__desc">' . wp_kses_post( $desc ) . '</span>' : '' ) . '</a>';

		if ( $has_children ) {
			$output .= $this->toggle( $title );
		}
	}

	public function end_el( &$output, $data_object, $depth = 0, $args = null ) {
		$output .= '</li>';
	}

	private function words( string $title ): string {
		$words = wp_kses_post( $title );

		return '<span class="refraction-nav-menu__text">' . ( $this->look['roll'] ? '<span class="refraction-nav-menu__roll">' . $words . '</span>' : $words ) . '</span>';
	}

	/** The button that opens an item's submenu. */
	private function toggle( string $title ): string {
		/* translators: %s: menu item title */
		$label = sprintf( __( 'Toggle submenu of %s', 'refraction' ), wp_strip_all_tags( $title ) );

		return '<button type="button" class="refraction-nav-menu__subtoggle" aria-expanded="false" aria-label="' . esc_attr( $label ) . '"><span class="refraction-nav-menu__indicator' . ( '' !== $this->indicator_html ? ' refraction-nav-menu__indicator--icon' : '' ) . '" aria-hidden="true">' . $this->indicator_html . '</span></button>';
	}

	/** The item that takes in the ones that do not fit in the row (Layout > When It Does Not Fit); nav-menu.js fills it. */
	public function more_item( string $name ): string {
		$name = '' !== trim( $name ) ? esc_html( $name ) : esc_html__( 'More', 'refraction' );

		return '<li class="refraction-nav-menu__item refraction-nav-menu__item--parent refraction-nav-menu__item--more"><a class="refraction-nav-menu__link" href="#">' . $this->words( $name ) . '</a>' . $this->toggle( $name ) . '<ul class="refraction-nav-menu__sub refraction-nav-menu__sub--depth-1"></ul></li>';
	}
}

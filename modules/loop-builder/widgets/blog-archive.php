<?php
namespace Refraction\Modules\LoopBuilder\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Typography;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Modules\LoopBuilder\Classes\Blog_Layout;
use Refraction\Modules\LoopBuilder\Classes\Query_Lookup;
use Refraction\Modules\LoopBuilder\Classes\Query_Runner;
use Refraction\Modules\ThemeBuilder\Classes\Page_Context;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Blog Archive (0.204.0): Blog Posts for the archive being viewed, with the archive's own name and description above it
 * and tools to filter by category, search and order the posts without leaving the page.
 *
 * The tools are a normal form and normal links (`?rcat-<id>`, `?rfind-<id>`, `?rsort-<id>`), so they work without
 * scripts, and the address of a filtered list can be shared; with scripts they load through the REST endpoint.
 */
class Blog_Archive extends Blog_Posts {

	use Archive_Query_Trait {
		get_query_args as private archive_query_args;
	}

	/** Posts read to list the categories in the tools: enough for a blog, bounded for a very large one. */
	const TERMS_FROM = 1000;

	/** @var array|null The visitor's choices of this request (state()). */
	private ?array $state = null;

	public function get_name() {
		return 'blog-archive';
	}

	public function get_title() {
		return esc_html__( 'Blog Archive', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-archive';
	}

	public function get_keywords() {
		return [ 'archive', 'blog', 'posts', 'category', 'tag', 'author', 'search', 'filter', 'sort', 'magazine', 'news', 'loop' ];
	}

	public function get_style_depends(): array {
		return array_values( array_unique( array_merge( parent::get_style_depends(), Part_Controls::style_depends( 'heading' ) ) ) );
	}

	/* -------------------------------------------------------------- settings */

	protected function register_controls() {
		$this->register_head_controls();
		$this->register_tool_controls();
		$this->register_head_style_controls();
		parent::register_controls();
	}

	protected function register_pagination_controls( string $default = 'numbers_prev_next', array $types = [] ): void {
		parent::register_pagination_controls( 'none' === $default ? 'numbers_prev_next' : $default, $types );
	}

	private function register_head_controls(): void {
		$this->start_controls_section( 'section_head', [ 'label' => esc_html__( 'Archive Header', 'refraction' ) ] );
		$this->add_control( 'show_head', [
			'label' => esc_html__( 'Archive Title', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Turn off when the template has its own Archive Title widget.', 'refraction' ),
		] );
		$this->add_control( 'hide_prefix', [
			'label' => esc_html__( 'Hide "Category:", "Tag:"', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'condition' => [ 'show_head' => 'yes' ],
		] );
		$this->add_control( 'show_about', [
			'label' => esc_html__( 'Description', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
		] );
		$this->add_control( 'about', [
			'label' => esc_html__( 'Your Own Description', 'refraction' ),
			'type' => Controls_Manager::TEXTAREA,
			'rows' => 3,
			'dynamic' => [ 'active' => true ],
			'description' => esc_html__( 'Leave empty to show the archive\'s own.', 'refraction' ),
			'condition' => [ 'show_about' => 'yes' ],
		] );
		$this->end_controls_section();

		Part_Controls::add( $this, 'heading', 'ttl', [ 
			'section_title' => [ 'label' => esc_html__( 'Archive Title', 'refraction' ) ],
			'section_rf_hl' => [ 'label' => esc_html__( 'Archive Title: Highlight Words', 'refraction' ) ],
		], [
			'condition' => [ 'show_head' => 'yes' ],
			'defaults' => [ 'title' => '', 'header_size' => 'h1' ],
			'labels' => [ 'title' => esc_html__( 'Title (empty: the archive\'s name)', 'refraction' ) ],
		] );
	}

	private function register_tool_controls(): void {
		$this->start_controls_section( 'section_tools', [ 'label' => esc_html__( 'Filter, Search And Order', 'refraction' ) ] );
		$this->group( 'tools_filter', esc_html__( 'Filter', 'refraction' ) );
		$this->add_control( 'show_filter', [
			'label' => esc_html__( 'Filter', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Only what this archive has posts in is listed.', 'refraction' ),
		] );
		$filter = [ 'show_filter' => 'yes' ];
		$this->add_control( 'filter_taxonomy', [
			'label' => esc_html__( 'Filter By', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'category',
			'options' => $this->taxonomy_options(),
			'condition' => $filter,
		] );
		$this->add_control( 'filter_look', [
			'label' => esc_html__( 'Look', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'pills',
			'options' => [
				'pills' => esc_html__( 'Pills', 'refraction' ),
				'line' => esc_html__( 'Underlined tabs', 'refraction' ),
				'plain' => esc_html__( 'Plain words', 'refraction' ),
			],
			'prefix_class' => 'rf-blog-filter-',
			'condition' => $filter,
		] );
		$this->add_control( 'filter_all', [
			'label' => esc_html__( 'Words For All', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'All', 'refraction' ),
			'condition' => $filter,
		] );
		$this->add_control( 'filter_max', [
			'label' => esc_html__( 'How Many At Most', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'default' => 8,
			'min' => 1,
			'max' => 40,
			'description' => esc_html__( 'Those with the most posts come first.', 'refraction' ),
			'condition' => $filter,
		] );
		$this->add_control( 'filter_count', [
			'label' => esc_html__( 'Number Of Posts', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'condition' => $filter,
		] );

		$this->group( 'tools_search', esc_html__( 'Search', 'refraction' ) );
		$this->add_control( 'show_search', [
			'label' => esc_html__( 'Search Box', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
		] );
		$this->add_control( 'search_words', [
			'label' => esc_html__( 'Words In The Box', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Search posts', 'refraction' ),
			'condition' => [ 'show_search' => 'yes' ],
		] );

		$this->group( 'tools_order', esc_html__( 'Order', 'refraction' ) );
		$this->add_control( 'show_sort', [
			'label' => esc_html__( 'Order Menu', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Newest, oldest, A to Z, most comments.', 'refraction' ),
		] );
		$this->add_control( 'show_count', [
			'label' => esc_html__( 'How Many Posts Were Found', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
		] );
		$this->end_controls_section();
	}

	private function register_head_style_controls(): void {
		$root = '{{WRAPPER}} .rf-blog';
		$chip = $root . ' .rf-blog-chip';
		$field = $root . ' .rf-blog-field';
		$color = static fn( string $label, array $selectors ): array => [ 'label' => $label, 'type' => Controls_Manager::COLOR, 'selectors' => $selectors ];

		$this->start_controls_section( 'section_style_head', [ 'label' => esc_html__( 'Archive Header', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_responsive_control( 'head_align', [
			'label' => esc_html__( 'Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-text-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-text-align-center' ],
				'end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-text-align-right' ],
			],
			'selectors' => [ $root => '--rf-blog-head-align: {{VALUE}};' ],
		] );
		$this->add_responsive_control( 'head_space', [
			'label' => esc_html__( 'Space Below', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'rem' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 160 ] ],
			'selectors' => [ $root => '--rf-blog-head-space: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_control( 'about_color', $color( esc_html__( 'Description Color', 'refraction' ), [ $root . ' .rf-blog-head__about' => 'color: {{VALUE}};' ] ) );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'about_typography', 'label' => esc_html__( 'Description Typography', 'refraction' ), 'selector' => $root . ' .rf-blog-head__about' ] );
		$this->add_responsive_control( 'about_width', [
			'label' => esc_html__( 'Description Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'ch', 'px', '%' ],
			'range' => [ 'ch' => [ 'min' => 20, 'max' => 120 ], 'px' => [ 'min' => 200, 'max' => 1400 ] ],
			'selectors' => [ $root . ' .rf-blog-head__about' => 'max-width: {{SIZE}}{{UNIT}};' ],
		] );
		$this->end_controls_section();

		// The archive's name is the Heading widget, with everything it has.
		Part_Controls::add( $this, 'heading', 'ttl', [
			'section_title_style' => [ 'label' => esc_html__( 'Archive Title', 'refraction' ) ],
			'section_rf_pill' => [ 'label' => esc_html__( 'Archive Title: Pill Label', 'refraction' ) ],
			'section_rf_dual_style' => [ 'label' => esc_html__( 'Archive Title: Highlighted Text', 'refraction' ) ],
		], [
			'condition' => [ 'show_head' => 'yes' ],
			'exclude' => [ 'align' ],
		] );

		$this->start_controls_section( 'section_style_tools', [ 'label' => esc_html__( 'Filter, Search And Order', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->group( 'style_chips', esc_html__( 'Filter', 'refraction' ), [ 'show_filter' => 'yes' ] );
		$on = [ 'condition' => [ 'show_filter' => 'yes' ] ];
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'chip_typography', 'selector' => $chip ] + $on );
		$this->add_control( 'chip_color', $color( esc_html__( 'Color', 'refraction' ), [ $chip => 'color: {{VALUE}};' ] ) + $on );
		$this->add_control( 'chip_background', $color( esc_html__( 'Background Color', 'refraction' ), [ $root => '--rf-blog-chip: {{VALUE}};' ] ) + [ 'condition' => [ 'show_filter' => 'yes', 'filter_look' => 'pills' ] ] );
		$this->add_control( 'chip_active_color', $color( esc_html__( 'Chosen Color', 'refraction' ), [ $chip . '.is-active' => 'color: {{VALUE}};' ] ) + $on );
		$this->add_control( 'chip_active_background', $color( esc_html__( 'Chosen Background Or Line', 'refraction' ), [ $root => '--rf-blog-chip-on: {{VALUE}};' ] ) + $on );
		$this->add_responsive_control( 'chip_gap', [
			'label' => esc_html__( 'Space Between', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 48 ] ],
			'selectors' => [ $root => '--rf-blog-chip-gap: {{SIZE}}{{UNIT}};' ],
		] + $on );

		$fields = [ 'conditions' => [ 'relation' => 'or', 'terms' => [ [ 'name' => 'show_search', 'value' => 'yes' ], [ 'name' => 'show_sort', 'value' => 'yes' ] ] ] ];
		$this->add_control( 'style_fields', [
			'label' => esc_html__( 'Search And Order', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
			'classes' => 'rf-panel-category',
		] + $fields );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'field_typography', 'selector' => $field ] + $fields );
		$this->add_control( 'field_color', $color( esc_html__( 'Text Color', 'refraction' ), [ $field => 'color: {{VALUE}};' ] ) + $fields );
		$this->add_control( 'field_background', $color( esc_html__( 'Background Color', 'refraction' ), [ $field => 'background-color: {{VALUE}};' ] ) + $fields );
		$this->add_control( 'field_border', $color( esc_html__( 'Border Color', 'refraction' ), [ $field => 'border-color: {{VALUE}};' ] ) + $fields );
		$this->add_responsive_control( 'field_radius', [
			'label' => esc_html__( 'Rounded Corners', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ $field => 'border-radius: {{SIZE}}{{UNIT}};' ],
		] + $fields );
		$this->add_responsive_control( 'tools_space', [
			'label' => esc_html__( 'Space Below', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 120 ] ],
			'selectors' => [ $root => '--rf-blog-tools-space: {{SIZE}}{{UNIT}};' ],
			'separator' => 'before',
		] );
		$this->end_controls_section();
	}

	/* --------------------------------------------------------------- choices */

	/** The orders a visitor can choose from. */
	private static function sorts(): array {
		return [
			'newest' => esc_html__( 'Newest first', 'refraction' ),
			'oldest' => esc_html__( 'Oldest first', 'refraction' ),
			'title' => esc_html__( 'A to Z', 'refraction' ),
			'comments' => esc_html__( 'Most comments', 'refraction' ),
		];
	}

	private function param( string $name ): string {
		return $name . '-' . $this->get_id();
	}

	/**
	 * The visitor's choices, cleaned: a term that exists, an order on the list, a short text. From the address of the
	 * page, or from the request over REST. A tool that is switched off is not listened to.
	 *
	 * @return array{filter:?array,sort:string,search:string}
	 */
	private function read_state( ?array $filter, array $opts ): array {
		$settings = $this->get_settings_for_display();
		$sort = (string) ( $opts['sort'] ?? '' );
		$search = (string) ( $opts['search'] ?? '' );

		if ( empty( $opts['rest'] ) ) {
			$get = fn( string $name ): string => isset( $_GET[ $this->param( $name ) ] ) && is_scalar( $_GET[ $this->param( $name ) ] ) ? sanitize_text_field( wp_unslash( (string) $_GET[ $this->param( $name ) ] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			$sort = $get( 'rsort' );
			$search = $get( 'rfind' );
			$filter = 'yes' === ( $settings['show_filter'] ?? '' ) ? [ 'taxonomy' => (string) ( $settings['filter_taxonomy'] ?? '' ), 'term_id' => absint( $get( 'rcat' ) ) ] : null;
		}

		return [
			'filter' => Query_Runner::sanitize_filter( $filter ),
			'sort' => 'yes' === ( $settings['show_sort'] ?? '' ) && Blog_Layout::sort_args( $sort ) ? $sort : '',
			'search' => 'yes' === ( $settings['show_search'] ?? '' ) ? mb_substr( trim( sanitize_text_field( $search ) ), 0, 100 ) : '',
		];
	}

	protected function get_query_args( int $paged, ?array $filter, array $opts ): array {
		$args = $this->archive_query_args( $paged, $filter, $opts );
		$state = $this->state ?? [ 'filter' => null, 'sort' => '', 'search' => '' ];

		if ( '' !== $state['search'] ) {
			$args['s'] = $state['search'];
		}

		// Pinned posts lead the archive as it is, not a list someone filtered, searched or ordered.
		if ( $state['filter'] || '' !== $state['search'] || '' !== $state['sort'] ) {
			$args['ignore_sticky_posts'] = true;
		}

		return array_merge( $args, Blog_Layout::sort_args( $state['sort'] ) );
	}

	public function render_page( int $page, ?array $filter = null, array $opts = [] ): array {
		$this->state = $this->read_state( $filter, $opts );
		$result = parent::render_page( $page, $this->state['filter'], $opts );
		$result['summary'] = $this->summary( (int) $result['found'] );

		return $result;
	}

	/** Links to other pages keep the visitor's choices. */
	protected function get_page_url( int $page, array $opts ): string {
		$state = $this->state ?? [ 'filter' => null, 'sort' => '', 'search' => '' ];

		return add_query_arg( [
			$this->param( 'rcat' ) => $state['filter'] ? $state['filter']['term_id'] : false,
			$this->param( 'rsort' ) => '' !== $state['sort'] ? $state['sort'] : false,
			$this->param( 'rfind' ) => '' !== $state['search'] ? rawurlencode( $state['search'] ) : false,
		], parent::get_page_url( $page, $opts ) );
	}

	/** "12 posts", and what they were searched for. */
	private function summary( int $found ): string {
		$search = $this->state['search'] ?? '';
		$number = number_format_i18n( $found );

		if ( '' !== $search ) {
			/* translators: 1: Number of posts. 2: Search words. */
			return sprintf( _n( '%1$s post for "%2$s"', '%1$s posts for "%2$s"', $found, 'refraction' ), $number, $search );
		}

		/* translators: %s: Number of posts. */
		return sprintf( _n( '%s post', '%s posts', $found, 'refraction' ), $number );
	}

	/* ---------------------------------------------------------------- output */

	protected function get_before_items_html( array $result ): string {
		$settings = $this->get_settings_for_display();

		return $this->head_html( $settings ) . $this->tools_html( $settings, $result );
	}

	private function is_archive_page(): bool {
		return ( is_archive() || is_home() || is_search() ) && ! is_singular();
	}

	private function head_html( array $settings ): string {
		$html = '';

		if ( 'yes' === ( $settings['show_head'] ?? '' ) ) {
			$title = trim( (string) ( $settings['ttl_title'] ?? '' ) );

			if ( '' === $title ) {
				$title = $this->is_archive_page() ? esc_html( Page_Context::archive_title( 'yes' === ( $settings['hide_prefix'] ?? '' ) ) ) : esc_html__( 'Latest posts', 'refraction' );
			}

			// The Heading's own class: its Pill Label is styled only on a heading.
			$html .= Part_Render::html( $this, 'heading', 'ttl', $settings, [ 'title' => $title ], [ 'rf-blog-head__title', 'refraction-widget-heading' ] );
		}

		if ( 'yes' === ( $settings['show_about'] ?? '' ) ) {
			$about = trim( (string) ( $settings['about'] ?? '' ) );
			$about = '' !== $about ? wpautop( $about ) : ( $this->is_archive_page() ? (string) get_the_archive_description() : '' );
			$html .= '' !== trim( $about ) ? '<div class="rf-blog-head__about">' . wp_kses_post( $about ) . '</div>' : '';
		}

		return $html ? '<header class="rf-blog-head">' . $html . '</header>' : '';
	}

	private function tools_html( array $settings, array $result ): string {
		$state = $this->state;
		$chips = 'yes' === ( $settings['show_filter'] ?? '' ) ? $this->chips_html( $settings ) : '';
		$fields = '';

		if ( 'yes' === ( $settings['show_search'] ?? '' ) ) {
			$fields .= '<label class="rf-blog-find"><span class="screen-reader-text">' . esc_html__( 'Search these posts', 'refraction' ) . '</span>'
				. '<input class="rf-blog-field" type="search" maxlength="100" autocomplete="off" name="' . esc_attr( $this->param( 'rfind' ) ) . '" value="' . esc_attr( $state['search'] ) . '" placeholder="' . esc_attr( (string) ( $settings['search_words'] ?? '' ) ) . '">'
				. '<button type="submit" class="rf-blog-find__go" aria-label="' . esc_attr__( 'Search', 'refraction' ) . '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></button></label>';
		}

		if ( 'yes' === ( $settings['show_sort'] ?? '' ) ) {
			$fields .= '<label class="rf-blog-sort"><span class="screen-reader-text">' . esc_html__( 'Order', 'refraction' ) . '</span><select class="rf-blog-field" name="' . esc_attr( $this->param( 'rsort' ) ) . '">';

			foreach ( self::sorts() as $value => $label ) {
				// The first is what the archive does by itself: no need to ask for it.
				$value = 'newest' === $value ? '' : $value;
				$fields .= '<option value="' . esc_attr( $value ) . '"' . selected( $state['sort'], $value, false ) . '>' . esc_html( $label ) . '</option>';
			}

			$fields .= '</select></label>';
		}

		$count = 'yes' === ( $settings['show_count'] ?? '' ) ? '<p class="rf-blog-count">' . esc_html( (string) ( $result['summary'] ?? '' ) ) . '</p>' : '';

		if ( '' === $chips . $fields . $count ) {
			return '';
		}

		$url = $this->get_page_url( 1, [] );
		$keep = '';

		// A GET form drops the query of its address: what else the address says (plain permalinks) goes along.
		wp_parse_str( (string) wp_parse_url( $url, PHP_URL_QUERY ), $query );

		foreach ( $query as $name => $value ) {
			if ( is_scalar( $value ) && ! in_array( $name, [ $this->param( 'rfind' ), $this->param( 'rsort' ) ], true ) ) {
				$keep .= '<input type="hidden" name="' . esc_attr( $name ) . '" value="' . esc_attr( (string) $value ) . '">';
			}
		}

		return '<form class="rf-blog-tools" method="get" role="search" action="' . esc_url( (string) strtok( $url, '?' ) ) . '" data-loop="' . esc_attr( $this->get_id() ) . '" data-taxonomy="' . esc_attr( (string) ( $settings['filter_taxonomy'] ?? '' ) ) . '">'
			. $chips . $count . ( $fields ? '<div class="rf-blog-tools__fields">' . $fields . '</div>' : '' ) . $keep . '</form>';
	}

	private function chips_html( array $settings ): string {
		$terms = $this->archive_terms( sanitize_key( (string) ( $settings['filter_taxonomy'] ?? 'category' ) ), max( 1, (int) ( $settings['filter_max'] ?? 8 ) ) );

		// One category for every post, or none: nothing to choose.
		if ( count( $terms ) < 2 ) {
			return '';
		}

		$chosen = $this->state['filter'] ? (int) $this->state['filter']['term_id'] : 0;
		$url = $this->get_page_url( 1, [] );
		$counts = 'yes' === ( $settings['filter_count'] ?? '' );
		$chip = fn( int $id, string $name, ?int $count ): string => '<a class="rf-blog-chip' . ( $chosen === $id ? ' is-active' : '' ) . '" href="' . esc_url( $id ? add_query_arg( $this->param( 'rcat' ), $id, $url ) : remove_query_arg( $this->param( 'rcat' ), $url ) ) . '" data-term-id="' . esc_attr( (string) $id ) . '"' . ( $chosen === $id ? ' aria-current="true"' : '' ) . '>'
			. esc_html( $name ) . ( $counts && null !== $count ? ' <span class="rf-blog-chip__count">' . esc_html( number_format_i18n( $count ) ) . '</span>' : '' ) . '</a>';
		$html = $chip( 0, (string) ( $settings['filter_all'] ?? '' ), null );

		foreach ( $terms as $term ) {
			$html .= $chip( (int) $term['id'], $term['name'], $term['count'] );
		}

		return '<nav class="rf-blog-chips" aria-label="' . esc_attr__( 'Filter the posts', 'refraction' ) . '">' . $html . '</nav>';
	}

	/**
	 * The terms the posts of this archive have, most posts first: a choice never leads to an empty list. The archive's
	 * own term is left out (every post has it).
	 *
	 * @return array<int, array{id:int,name:string,count:int}>
	 */
	private function archive_terms( string $taxonomy, int $max ): array {
		if ( ! in_array( $taxonomy, Query_Lookup::taxonomies(), true ) ) {
			return [];
		}

		$args = [ 'posts_per_page' => self::TERMS_FROM, 'fields' => 'ids', 'no_found_rows' => true, 'ignore_sticky_posts' => true, 'update_post_meta_cache' => false ];
		$ids = Query_Runner::query( $args + Query_Runner::archive_args( $this->get_archive_vars( [] ), 1, 1 ) )->posts;
		$found = $ids ? wp_get_object_terms( $ids, $taxonomy, [ 'fields' => 'all_with_object_id' ] ) : [];
		$own = get_queried_object();
		$own = $own instanceof \WP_Term && $this->is_archive_page() ? $own->term_id : 0;
		$terms = [];

		foreach ( is_wp_error( $found ) ? [] : $found as $term ) {
			if ( $term->term_id !== $own ) {
				$terms[ $term->term_id ] = $terms[ $term->term_id ] ?? [ 'id' => $term->term_id, 'name' => $term->name, 'count' => 0 ];
				++$terms[ $term->term_id ]['count'];
			}
		}

		usort( $terms, static fn( $a, $b ) => $b['count'] <=> $a['count'] ? $b['count'] <=> $a['count'] : strcasecmp( $a['name'], $b['name'] ) );

		return array_slice( $terms, 0, $max );
	}
}

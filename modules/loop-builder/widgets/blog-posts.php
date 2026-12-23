<?php
namespace Refraction\Modules\LoopBuilder\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Text_Shadow;
use Refraction\Group_Control_Typography;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Includes\Widgets\Traits\Box_Style;
use Refraction\Modules\LoopBuilder\Classes\Blog_Layout;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Blog Posts (0.204.0): posts in one of seven layouts (Cards, Lead story, Picture tiles, Mosaic, List, Headlines,
 * Timeline), each with its own phone and tablet arrangement. The query, page numbers, Load more, skeleton loading and
 * the Taxonomy Filter come from Base_Loop_Widget; the places of the posts from Blog_Layout.
 *
 * Posts (the older widget) keeps its three plain skins: pages that use it do not change.
 */
class Blog_Posts extends Base_Loop_Widget {

	public function get_name() {
		return 'blog-posts';
	}

	public function get_title() {
		return esc_html__( 'Blog Posts', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-posts-group';
	}

	public function get_keywords() {
		return [ 'blog', 'posts', 'post', 'magazine', 'news', 'articles', 'grid', 'mosaic', 'bento', 'list', 'headlines', 'timeline', 'journal', 'loop', 'query' ];
	}

	public function get_style_depends(): array {
		return [ 'refraction-loop-frontend', 'refraction-blog-frontend' ];
	}

	public function get_script_depends(): array {
		return [ 'refraction-loop-frontend', 'refraction-anime' ];
	}

	public function is_filterable(): bool {
		return true;
	}

	protected function get_layout_class(): string {
		$settings = $this->get_settings_for_display();
		$layout = Blog_Layout::clean( (string) ( $settings['layout'] ?? '' ) );
		$classes = [ 'rf-blog', 'rf-blog--' . $layout ];

		if ( 'swipe' === ( $settings['on_phones'] ?? '' ) && in_array( $layout, [ 'cards', 'overlay' ], true ) ) {
			$classes[] = 'rf-blog--swipe';
		}

		if ( 'index' === $layout ) {
			$classes[] = 'rf-blog--picture-' . sanitize_html_class( (string) ( $settings['index_picture'] ?? 'follow' ) );
		}

		return implode( ' ', $classes );
	}

	/* -------------------------------------------------------------- settings */

	protected function register_controls() {
		$this->register_layout_controls();
		$this->register_post_controls();
		$this->register_query_controls();
		$this->register_pagination_controls();
		$this->register_post_style_controls();
		$this->register_button_styles();
		$this->register_pagination_style_controls();
		$this->register_arrival_controls();
	}

	/** A name for the settings below it (a group in the panel, see modules/panel-categories). */
	protected function group( string $id, string $label, array $condition = [] ): void {
		$this->add_control( $id, array_filter( [
			'label' => $label,
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
			'classes' => 'rf-panel-category',
			'condition' => $condition,
		] ) );
	}

	private function register_layout_controls(): void {
		$layouts = [
			'cards' => esc_html__( 'Cards', 'refraction' ),
			'lead' => esc_html__( 'Lead story', 'refraction' ),
			'overlay' => esc_html__( 'Picture tiles', 'refraction' ),
			'mosaic' => esc_html__( 'Mosaic', 'refraction' ),
			'list' => esc_html__( 'List', 'refraction' ),
			'index' => esc_html__( 'Headlines', 'refraction' ),
			'timeline' => esc_html__( 'Timeline', 'refraction' ),
		];
		$choices = [];

		foreach ( $layouts as $key => $title ) {
			$choices[ $key ] = [ 'title' => $title, 'image' => REFRACTION_ASSETS_URL . 'images/blog-layouts/' . $key . '.svg' ];
		}

		$this->start_controls_section( 'section_layout', [ 'label' => esc_html__( 'Layout', 'refraction' ) ] );

		$this->add_control( 'layout', [
			'label' => esc_html__( 'Layout', 'refraction' ),
			'type' => Controls_Manager::VISUAL_CHOICE,
			'label_block' => true,
			'columns' => 3,
			'toggle' => false,
			'default' => 'cards',
			'options' => $choices,
		] );

		$grid = [ 'layout' => [ 'cards', 'lead', 'overlay' ] ];

		$this->register_columns_controls( 3 );
		$this->update_responsive_control( 'columns', [ 'condition' => $grid ] );
		$this->update_responsive_control( 'column_gap', [ 'condition' => [ 'layout!' => [ 'index', 'timeline' ] ] ] );
		$this->update_responsive_control( 'row_gap', [
			// Each layout has its own (blog.scss): tiles stand as close above each other as beside.
			'default' => [ 'size' => '', 'unit' => 'px' ],
		] );

		$this->add_control( 'lead_side', [
			'label' => esc_html__( 'Posts Beside The Large One', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'default' => 4,
			'min' => 1,
			'max' => 8,
			'description' => esc_html__( 'The rest go below, in the columns set above.', 'refraction' ),
			'condition' => [ 'layout' => 'lead' ],
		] );

		$this->add_responsive_control( 'tile_height', [
			'label' => esc_html__( 'Tile Height', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'vh', 'rem' ],
			'range' => [ 'px' => [ 'min' => 120, 'max' => 800 ], 'vh' => [ 'min' => 10, 'max' => 100 ], 'rem' => [ 'min' => 8, 'max' => 50 ] ],
			'description' => esc_html__( 'In Mosaic: one row; the large picture covers two.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}} .rf-blog' => '--rf-blog-tile: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'layout' => [ 'overlay', 'mosaic' ] ],
		] );

		$this->add_control( 'list_side', [
			'label' => esc_html__( 'Picture Side', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'start',
			'options' => [
				'start' => esc_html__( 'Before the text', 'refraction' ),
				'end' => esc_html__( 'After the text', 'refraction' ),
				'turns' => esc_html__( 'Takes turns', 'refraction' ),
			],
			'prefix_class' => 'rf-blog-side-',
			'condition' => [ 'layout' => 'list' ],
		] );

		$this->add_responsive_control( 'list_width', [
			'label' => esc_html__( 'Picture Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%', 'px' ],
			'range' => [ '%' => [ 'min' => 15, 'max' => 70 ], 'px' => [ 'min' => 60, 'max' => 800 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-blog' => '--rf-blog-pic: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'layout' => 'list' ],
		] );

		$this->add_control( 'index_picture', [
			'label' => esc_html__( 'Picture', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'follow',
			'options' => [
				'follow' => esc_html__( 'Follows the pointer', 'refraction' ),
				'beside' => esc_html__( 'Small, beside the title', 'refraction' ),
				'none' => esc_html__( 'None', 'refraction' ),
			],
			'description' => esc_html__( 'On touch screens it is always small, beside the title.', 'refraction' ),
			'condition' => [ 'layout' => 'index' ],
		] );

		$this->add_control( 'group_by', [
			'label' => esc_html__( 'Group By', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'month',
			'options' => [
				'month' => esc_html__( 'Month', 'refraction' ),
				'year' => esc_html__( 'Year', 'refraction' ),
			],
			'description' => esc_html__( 'Best with the newest or the oldest posts first.', 'refraction' ),
			'condition' => [ 'layout' => 'timeline' ],
		] );

		$this->add_control( 'on_phones', [
			'label' => esc_html__( 'On Phones', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'stack',
			'options' => [
				'stack' => esc_html__( 'One under another', 'refraction' ),
				'swipe' => esc_html__( 'A row to swipe', 'refraction' ),
			],
			'separator' => 'before',
			'condition' => [ 'layout' => [ 'cards', 'overlay' ] ],
		] );

		$this->end_controls_section();
	}

	private function register_post_controls(): void {
		$with_picture = [ 'layout!' => 'index', 'show_image' => 'yes' ];
		$with_text = [ 'layout!' => [ 'index', 'mosaic' ] ];

		$this->start_controls_section( 'section_post', [ 'label' => esc_html__( 'Post', 'refraction' ) ] );

		$this->group( 'post_picture', esc_html__( 'Picture', 'refraction' ) );
		$this->add_control( 'show_image', [
			'label' => esc_html__( 'Featured Image', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'condition' => [ 'layout!' => [ 'index', 'overlay', 'mosaic' ] ],
		] );
		$this->add_control( 'image_size', [
			'label' => esc_html__( 'Image Resolution', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'medium_large',
			'options' => $this->get_image_size_options(),
			'description' => esc_html__( 'Large pictures (the lead story, a large tile) use Large by themselves.', 'refraction' ),
		] );
		$this->add_responsive_control( 'image_ratio', [
			'label' => esc_html__( 'Image Ratio', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '3 / 2',
			'options' => [
				'auto' => esc_html__( 'Original', 'refraction' ),
				'21 / 9' => '21:9',
				'16 / 9' => '16:9',
				'3 / 2' => '3:2',
				'4 / 3' => '4:3',
				'1 / 1' => '1:1',
				'4 / 5' => '4:5',
				'3 / 4' => '3:4',
			],
			'selectors' => [ '{{WRAPPER}} .rf-blog' => '--rf-blog-ratio: {{VALUE}};' ],
			'condition' => array_merge( $with_picture, [ 'layout' => [ 'cards', 'lead', 'list' ] ] ),
		] );
		$this->add_control( 'no_image', [
			'label' => esc_html__( 'Posts Without A Picture', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'panel',
			'options' => [
				'panel' => esc_html__( 'A tinted panel', 'refraction' ),
				'custom' => esc_html__( 'Your own picture', 'refraction' ),
				'none' => esc_html__( 'Only the text', 'refraction' ),
			],
		] );
		$this->add_control( 'no_image_picture', [
			'label' => esc_html__( 'Picture', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'condition' => [ 'no_image' => 'custom' ],
		] );

		$this->group( 'post_title', esc_html__( 'Title', 'refraction' ) );
		$this->add_control( 'title_tag', [
			'label' => esc_html__( 'HTML Tag', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'h3',
			'options' => [ 'h1' => 'H1', 'h2' => 'H2', 'h3' => 'H3', 'h4' => 'H4', 'h5' => 'H5', 'h6' => 'H6', 'div' => 'div', 'p' => 'p' ],
		] );
		$this->add_responsive_control( 'title_lines', [
			'label' => esc_html__( 'Lines At Most', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1,
			'max' => 8,
			'placeholder' => esc_html__( 'All', 'refraction' ),
			'selectors' => [ '{{WRAPPER}} .rf-blog-post__title a' => 'display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: {{VALUE}}; overflow: hidden;' ],
		] );

		$this->group( 'post_category', esc_html__( 'Category', 'refraction' ) );
		$this->add_control( 'term_place', [
			'label' => esc_html__( 'Category Label', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'above',
			'options' => [
				'above' => esc_html__( 'Above the title', 'refraction' ),
				'picture' => esc_html__( 'On the picture', 'refraction' ),
				'none' => esc_html__( 'None', 'refraction' ),
			],
			'description' => esc_html__( 'Leads to that category\'s page.', 'refraction' ),
		] );
		$this->add_control( 'term_taxonomy', [
			'label' => esc_html__( 'Taxonomy', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'category',
			'options' => $this->taxonomy_options(),
			'condition' => [ 'term_place!' => 'none' ],
		] );
		$this->add_control( 'term_max', [
			'label' => esc_html__( 'Labels At Most', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'default' => 1,
			'min' => 1,
			'max' => 5,
			'condition' => [ 'term_place!' => 'none' ],
		] );

		$this->group( 'post_details', esc_html__( 'Details', 'refraction' ) );
		$this->add_control( 'meta_items', [
			'label' => esc_html__( 'Details', 'refraction' ),
			'type' => Controls_Manager::SELECT2,
			'multiple' => true,
			'label_block' => true,
			'default' => [ 'date', 'reading' ],
			'options' => [
				'author' => esc_html__( 'Author', 'refraction' ),
				'date' => esc_html__( 'Date', 'refraction' ),
				'reading' => esc_html__( 'Reading time', 'refraction' ),
				'comments' => esc_html__( 'Comments', 'refraction' ),
			],
			'description' => esc_html__( 'Shown in the order you choose them.', 'refraction' ),
		] );
		$this->add_control( 'meta_avatar', [
			'label' => esc_html__( 'Author\'s Picture', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'conditions' => [ 'terms' => [ [ 'name' => 'meta_items', 'operator' => 'contains', 'value' => 'author' ] ] ],
		] );
		$this->add_control( 'date_format', [
			'label' => esc_html__( 'Date', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'site',
			'options' => [
				'site' => esc_html__( 'As in the site\'s settings', 'refraction' ),
				'short' => esc_html__( 'Short (4 Mar 2026)', 'refraction' ),
				'ago' => esc_html__( 'How long ago (first 30 days)', 'refraction' ),
			],
			'conditions' => [ 'terms' => [ [ 'name' => 'meta_items', 'operator' => 'contains', 'value' => 'date' ] ] ],
		] );
		$this->add_control( 'meta_between', [
			'label' => esc_html__( 'Between Details', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'space',
			'options' => [
				'space' => esc_html__( 'Space', 'refraction' ),
				'line' => esc_html__( 'Line', 'refraction' ),
				'dot' => esc_html__( 'Dot', 'refraction' ),
				'slash' => esc_html__( 'Slash', 'refraction' ),
			],
			'prefix_class' => 'rf-blog-between-',
			'condition' => [ 'meta_items!' => [] ],
		] );

		$this->group( 'post_excerpt', esc_html__( 'Excerpt', 'refraction' ), $with_text );
		$this->add_control( 'show_excerpt', [
			'label' => esc_html__( 'Excerpt', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'condition' => $with_text,
		] );
		$this->add_control( 'excerpt_length', [
			'label' => esc_html__( 'Words At Most', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'default' => 22,
			'min' => 1,
			'max' => 200,
			'condition' => $with_text + [ 'show_excerpt' => 'yes' ],
		] );
		$this->add_control( 'show_read_more', [
			'label' => esc_html__( 'Read More Button', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'condition' => [ 'layout!' => [ 'index', 'mosaic', 'timeline' ] ],
		] );

		$this->end_controls_section();

		// The words, size and icon of the button (the Button widget's own settings; its look is on the Style tab).
		Part_Controls::add( $this, 'button', 'rm', [ 'section_button' => [ 'label' => esc_html__( 'Read More Button', 'refraction' ) ] ], [
			'condition' => self::read_more_condition(),
			'defaults' => [ 'text' => esc_html__( 'Read more', 'refraction' ), 'size' => 'sm' ],
			'exclude' => [ 'link', 'button_css_id' ],
		] );
	}

	private static function read_more_condition(): array {
		return [ 'show_read_more' => 'yes', 'layout!' => [ 'index', 'mosaic', 'timeline' ] ];
	}

	protected function taxonomy_options(): array {
		$options = [];

		foreach ( get_taxonomies( [ 'public' => true ], 'objects' ) as $taxonomy ) {
			$options[ $taxonomy->name ] = $taxonomy->label;
		}

		return $options;
	}

	protected function register_pagination_controls( string $default = 'none', array $types = [] ): void {
		parent::register_pagination_controls( $default, $types );
		// Load more is the Button widget here, with its own words.
		$this->remove_control( 'load_more_label' );

		Part_Controls::add( $this, 'button', 'lm', [ 'section_button' => [ 'label' => esc_html__( 'Load More Button', 'refraction' ) ] ], [
			'condition' => [ 'pagination_type' => [ 'load_more', 'infinite' ] ],
			'defaults' => [ 'text' => esc_html__( 'Load more', 'refraction' ) ],
			'exclude' => [ 'link', 'button_css_id' ],
		] );
	}

	private function register_post_style_controls(): void {
		$post = '{{WRAPPER}} .rf-blog-post';
		$style = static fn( string $label, array $more = [] ): array => array_merge( [ 'label' => $label, 'tab' => Controls_Manager::TAB_STYLE ], $more );
		$space = static fn( string $label, string $variable, int $max = 60 ): array => [
			'label' => $label,
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => $max ] ],
			'selectors' => [ '{{WRAPPER}} .rf-blog' => $variable . ': {{SIZE}}{{UNIT}};' ],
		];
		$color = static fn( string $label, string $selector, string $css = 'color' ): array => [
			'label' => $label,
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $selector => $css . ': {{VALUE}};' ],
		];

		// ---- Post
		$this->start_controls_section( 'section_style_post', $style( esc_html__( 'Post', 'refraction' ) ) );
		$this->group( 'style_text_group', esc_html__( 'Text', 'refraction' ) );
		$this->add_responsive_control( 'text_align', [
			'label' => esc_html__( 'Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-text-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-text-align-center' ],
				'end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-text-align-right' ],
			],
			'selectors' => [ '{{WRAPPER}} .rf-blog' => '--rf-blog-align: {{VALUE}};' ],
			'condition' => [ 'layout!' => [ 'index', 'timeline' ] ],
		] );
		$this->add_responsive_control( 'text_gap', $space( esc_html__( 'Space Between Texts', 'refraction' ), '--rf-blog-gap', 40 ) );
		$this->add_responsive_control( 'text_padding', [
			'label' => esc_html__( 'Text Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em', 'rem', '%' ],
			'selectors' => [ $post . ' .rf-blog-post__body' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_control( 'line_color', $color( esc_html__( 'Lines Between Posts', 'refraction' ), '{{WRAPPER}} .rf-blog', '--rf-blog-line' ) + [ 'condition' => [ 'layout' => [ 'lead', 'list', 'index', 'timeline' ] ] ] );
		Box_Style::controls( $this, 'post', $post );
		$this->end_controls_section();

		// ---- Picture
		$this->start_controls_section( 'section_style_picture', $style( esc_html__( 'Picture', 'refraction' ) ) );
		$this->add_responsive_control( 'picture_radius', [
			'label' => esc_html__( 'Rounded Corners', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%', 'em' ],
			'selectors' => [
				$post . ' .rf-blog-post__pic' => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
				// Picture tiles and Mosaic: the post is its picture.
				'{{WRAPPER}} .rf-blog' => '--rf-blog-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
			],
		] );
		$this->add_control( 'picture_hover', [
			'label' => esc_html__( 'When Pointed At', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'zoom',
			'options' => [
				'none' => esc_html__( 'Nothing', 'refraction' ),
				'zoom' => esc_html__( 'Moves closer', 'refraction' ),
				'color' => esc_html__( 'Black and white, then color', 'refraction' ),
				'dim' => esc_html__( 'The other posts fade', 'refraction' ),
			],
			'prefix_class' => 'rf-blog-hover-',
		] );
		$this->add_control( 'shade', $color( esc_html__( 'Shade Behind The Text', 'refraction' ), '{{WRAPPER}} .rf-blog', '--rf-blog-shade' ) + [ 'condition' => [ 'layout' => [ 'overlay', 'mosaic' ] ] ] );
		$this->add_control( 'shade_strength', [
			'label' => esc_html__( 'Shade Strength', 'refraction' ) . ' (%)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 100 ] ],
			'default' => [ 'size' => 80, 'unit' => 'px' ],
			'selectors' => [ '{{WRAPPER}} .rf-blog' => '--rf-blog-shade-on: {{SIZE}}%;' ],
			'condition' => [ 'layout' => [ 'overlay', 'mosaic' ] ],
		] );
		$this->add_control( 'panel_color', $color( esc_html__( 'Tinted Panel', 'refraction' ), '{{WRAPPER}} .rf-blog', '--rf-blog-panel' ) + [ 'condition' => [ 'no_image' => 'panel' ] ] );
		$this->end_controls_section();

		// ---- Title
		$title = $post . ' .rf-blog-post__title';
		$this->start_controls_section( 'section_style_title', $style( esc_html__( 'Title', 'refraction' ) ) );
		$this->add_control( 'title_color', $color( esc_html__( 'Color', 'refraction' ), $title ) );
		$this->add_control( 'title_hover_color', $color( esc_html__( 'Color When Pointed At', 'refraction' ), $post . ':hover .rf-blog-post__title' ) );
		$this->add_control( 'title_underline', [
			'label' => esc_html__( 'Underline When Pointed At', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'prefix_class' => 'rf-blog-underline-',
		] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'title_typography', 'selector' => $title ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [
			'name' => 'large_title_typography',
			'label' => esc_html__( 'Large Title Typography', 'refraction' ),
			'selector' => $post . ':is(.is-lead, .is-large) .rf-blog-post__title',
			'condition' => [ 'layout' => [ 'lead', 'mosaic' ] ],
		] );
		$this->add_group_control( Group_Control_Text_Shadow::get_type(), [ 'name' => 'title_shadow', 'selector' => $title ] );
		$this->end_controls_section();

		// ---- Category
		$term = $post . ' .rf-blog-post__term';
		$this->start_controls_section( 'section_style_term', $style( esc_html__( 'Category', 'refraction' ), [ 'condition' => [ 'term_place!' => 'none' ] ] ) );
		$this->add_control( 'term_color', $color( esc_html__( 'Text Color', 'refraction' ), $term ) );
		$this->add_control( 'term_background', $color( esc_html__( 'Background Color', 'refraction' ), $term, 'background-color' ) );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'term_typography', 'selector' => $term ] );
		$this->add_responsive_control( 'term_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ $term => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'term_radius', [
			'label' => esc_html__( 'Rounded Corners', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 50 ] ],
			'selectors' => [ $term => 'border-radius: {{SIZE}}{{UNIT}};' ],
		] );
		$this->end_controls_section();

		// ---- Details
		$this->start_controls_section( 'section_style_meta', $style( esc_html__( 'Details', 'refraction' ), [ 'condition' => [ 'meta_items!' => [] ] ] ) );
		$this->add_control( 'meta_color', $color( esc_html__( 'Color', 'refraction' ), $post . ' .rf-blog-post__meta' ) );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'meta_typography', 'selector' => $post . ' .rf-blog-post__meta' ] );
		$this->add_responsive_control( 'meta_gap', $space( esc_html__( 'Space Between Details', 'refraction' ), '--rf-blog-meta-gap', 50 ) );
		$this->add_responsive_control( 'avatar_size', $space( esc_html__( 'Author\'s Picture Size', 'refraction' ), '--rf-blog-avatar', 80 ) + [
			'conditions' => [ 'terms' => [ [ 'name' => 'meta_items', 'operator' => 'contains', 'value' => 'author' ], [ 'name' => 'meta_avatar', 'value' => 'yes' ] ] ],
		] );
		$this->end_controls_section();

		// ---- Excerpt
		$this->start_controls_section( 'section_style_excerpt', $style( esc_html__( 'Excerpt', 'refraction' ), [ 'condition' => [ 'show_excerpt' => 'yes', 'layout!' => [ 'index', 'mosaic' ] ] ] ) );
		$this->add_control( 'excerpt_color', $color( esc_html__( 'Color', 'refraction' ), $post . ' .rf-blog-post__excerpt' ) );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'excerpt_typography', 'selector' => $post . ' .rf-blog-post__excerpt' ] );
		$this->end_controls_section();

		// ---- Timeline
		$this->start_controls_section( 'section_style_timeline', $style( esc_html__( 'Timeline Dates', 'refraction' ), [ 'condition' => [ 'layout' => 'timeline' ] ] ) );
		$this->add_control( 'group_color', $color( esc_html__( 'Month Color', 'refraction' ), '{{WRAPPER}} .rf-blog-date' ) );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'group_typography', 'label' => esc_html__( 'Month Typography', 'refraction' ), 'selector' => '{{WRAPPER}} .rf-blog-date' ] );
		$this->add_control( 'day_color', $color( esc_html__( 'Day Color', 'refraction' ), $post . ' .rf-blog-post__day' ) );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'day_typography', 'label' => esc_html__( 'Day Typography', 'refraction' ), 'selector' => $post . ' .rf-blog-post__day' ] );
		$this->end_controls_section();
	}

	private function register_button_styles(): void {
		Part_Controls::add( $this, 'button', 'rm', [
			'section_style' => [ 'label' => esc_html__( 'Read More Button', 'refraction' ) ],
			'section_style_icon' => [ 'label' => esc_html__( 'Read More Icon', 'refraction' ) ],
		], [
			'condition' => self::read_more_condition(),
			'exclude' => [ 'align' ],
		] );
		Part_Controls::add( $this, 'button', 'lm', [
			'section_style' => [ 'label' => esc_html__( 'Load More Button', 'refraction' ) ],
			'section_style_icon' => [ 'label' => esc_html__( 'Load More Icon', 'refraction' ) ],
		], [
			'condition' => [ 'pagination_type' => [ 'load_more', 'infinite' ] ],
			'exclude' => [ 'align' ],
		] );
	}

	/** How the posts arrive. Shown at the top of Style > Reveal animation (docs/refraction/settings-tabs.md). */
	private function register_arrival_controls(): void {
		$this->start_controls_section( 'section_arrive', [
			'label' => esc_html__( 'Reveal animation', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'rf_reveal_part' => true,
		] );
		$this->add_control( 'arrive', [
			'label' => esc_html__( 'Posts Arrive', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'none',
			'options' => [
				'none' => esc_html__( 'At once', 'refraction' ),
				'fade' => esc_html__( 'Fade in', 'refraction' ),
				'rise' => esc_html__( 'Rise, one after another', 'refraction' ),
				'uncover' => esc_html__( 'The picture is uncovered', 'refraction' ),
				'settle' => esc_html__( 'Settle from slightly larger', 'refraction' ),
			],
			'frontend_available' => true,
			'render_type' => 'none',
		] );
		$this->add_control( 'arrive_duration', [
			'label' => esc_html__( 'Duration', 'refraction' ) . ' (ms)',
			'type' => Controls_Manager::NUMBER,
			'default' => 700,
			'min' => 100,
			'max' => 3000,
			'step' => 50,
			'frontend_available' => true,
			'render_type' => 'none',
			'condition' => [ 'arrive!' => 'none' ],
		] );
		$this->add_control( 'arrive_between', [
			'label' => esc_html__( 'Delay Between Posts', 'refraction' ) . ' (ms)',
			'type' => Controls_Manager::NUMBER,
			'default' => 80,
			'min' => 0,
			'max' => 1000,
			'step' => 10,
			'frontend_available' => true,
			'render_type' => 'none',
			'condition' => [ 'arrive!' => 'none' ],
		] );
		$this->end_controls_section();
	}

	/* ---------------------------------------------------------------- output */

	protected function render_item( \WP_Post $post, array $settings, int $index, array $opts ): string {
		return (string) $this->with_post( $post, fn() => $this->build_post( $post, $settings, $index, $opts ) );
	}

	private function build_post( \WP_Post $post, array $settings, int $index, array $opts ): string {
		$layout = Blog_Layout::clean( (string) ( $settings['layout'] ?? '' ) );
		$count = max( 1, (int) ( $opts['count'] ?? 1 ) );
		$side = max( 1, (int) ( $settings['lead_side'] ?? 4 ) );
		$append = in_array( $settings['pagination_type'] ?? '', [ 'load_more', 'infinite' ], true );
		$role = Blog_Layout::role( $layout, $index, $count, (int) ( $opts['page'] ?? 1 ), $append, $side );
		$link = (string) get_permalink( $post );
		$classes = [ 'rf-blog-post', 'refraction-loop-item' ];
		$style = '';
		$large = false;

		if ( 'lead' === $layout ) {
			$classes[] = 'is-' . $role;

			if ( 'lead' === $role ) {
				$large = true;
				$rows = Blog_Layout::side_count( $count, $side );
				$style = '--rf-blog-rows: ' . max( 1, $rows ) . ';';
				$classes[] = $rows ? '' : 'is-alone';
			} elseif ( 'side' === $role && Blog_Layout::side_count( $count, $side ) < 3 ) {
				// One or two beside a tall story: larger, the picture above the text.
				$classes[] = 'is-tall';
			}
		} elseif ( 'mosaic' === $layout ) {
			[ $columns, $rows ] = Blog_Layout::tile( $index, $count );
			$classes[] = 'is-w' . $columns;
			$classes[] = 'is-h' . $rows;
			$large = $columns > 1 && $rows > 1;
			$classes[] = $large ? 'is-large' : '';
		}

		$picture = $this->build_picture( $post, $settings, $layout, $link, $large, 0 === $index && empty( $opts['rest'] ) );
		$classes[] = '' === $picture ? 'has-no-picture' : '';
		$terms = $this->build_terms( $post, $settings );
		// A label on the picture goes above the title when there is no picture, or only a small one, to put it on.
		$on_picture = 'picture' === ( $settings['term_place'] ?? '' ) && '' !== $picture && 'side' !== $role && ! in_array( $layout, [ 'index', 'timeline' ], true );
		$before = $on_picture ? '' : $terms;
		$title = $this->build_title( $post, $settings, $link );
		$meta = $this->build_meta( $post, $settings, 'timeline' === $layout );

		if ( 'index' === $layout ) {
			$body = $title . ( $before . $meta ? '<div class="rf-blog-post__facts">' . $before . $meta . '</div>' : '' );
		} else {
			$body = $before . $title . $meta . $this->build_excerpt( $post, $settings, $layout, $role ) . $this->build_button( $post, $settings, $layout, $role, $link );
		}

		return ( 'timeline' === $layout ? $this->build_date( $post, $settings ) : '' )
			. '<article class="' . esc_attr( implode( ' ', array_filter( $classes ) ) ) . '"' . ( $style ? ' style="' . esc_attr( $style ) . '"' : '' ) . '>'
			. ( 'timeline' === $layout ? '<time class="rf-blog-post__day" datetime="' . esc_attr( (string) get_the_date( 'c', $post ) ) . '">' . esc_html( (string) get_the_date( 'year' === ( $settings['group_by'] ?? '' ) ? 'j M' : 'j', $post ) ) . '</time>' : '' )
			. ( '' !== $picture ? '<div class="rf-blog-post__pic">' . $picture . ( $on_picture ? $terms : '' ) . '</div>' : '' )
			. '<div class="rf-blog-post__body">' . $body . '</div></article>';
	}

	/** The month (or year) a post belongs to. Every post carries it; the stylesheet and the script keep the first of each. */
	private function build_date( \WP_Post $post, array $settings ): string {
		$year = 'year' === ( $settings['group_by'] ?? '' );
		$key = (string) get_the_date( $year ? 'Y' : 'Y-m', $post );

		if ( $this->last_date === $key ) {
			return '';
		}

		$this->last_date = $key;
		$name = $year ? esc_html( $key ) : esc_html( (string) get_the_date( 'F', $post ) ) . ' <span class="rf-blog-date__year">' . esc_html( (string) get_the_date( 'Y', $post ) ) . '</span>';

		return '<div class="rf-blog-date" data-date="' . esc_attr( $key ) . '">' . $name . '</div>';
	}

	/** @var string The month the last printed post belongs to. */
	private string $last_date = '';

	public function render_page( int $page, ?array $filter = null, array $opts = [] ): array {
		$this->last_date = '';

		return parent::render_page( $page, $filter, $opts );
	}

	private function build_picture( \WP_Post $post, array $settings, string $layout, string $link, bool $large, bool $first ): string {
		$always = in_array( $layout, [ 'overlay', 'mosaic' ], true );

		if ( 'index' === $layout ? 'none' === ( $settings['index_picture'] ?? '' ) : ! $always && 'yes' !== ( $settings['show_image'] ?? '' ) ) {
			return '';
		}

		$id = (int) get_post_thumbnail_id( $post );
		$fallback = (string) ( $settings['no_image'] ?? 'panel' );

		if ( ! $id && 'custom' === $fallback ) {
			$id = (int) ( $settings['no_image_picture']['id'] ?? 0 );
		}

		$size = (string) ( $settings['image_size'] ?? '' );
		$size = in_array( $size, array_merge( get_intermediate_image_sizes(), [ 'full' ] ), true ) ? $size : 'medium_large';
		$size = $large && 'full' !== $size ? 'large' : $size;
		// The first picture is often the largest thing on the first screen: it does not wait to be scrolled to.
		$image = $id ? wp_get_attachment_image( $id, $size, false, [ 'loading' => $first ? 'eager' : 'lazy', 'decoding' => 'async', 'alt' => '' ] ) : '';

		if ( '' === $image ) {
			if ( ! $always && ( 'index' === $layout || 'none' === $fallback ) ) {
				return '';
			}

			$image = '<span class="rf-blog-post__panel">' . ( 'none' === $fallback ? '' : esc_html( mb_strtoupper( mb_substr( trim( wp_strip_all_tags( get_the_title( $post ) ) ), 0, 1 ) ) ) ) . '</span>';
		}

		return '<a class="rf-blog-post__open" href="' . esc_url( $link ) . '" tabindex="-1" aria-hidden="true">' . $image . '</a>';
	}

	private function build_terms( \WP_Post $post, array $settings ): string {
		$taxonomy = sanitize_key( (string) ( $settings['term_taxonomy'] ?? 'category' ) );

		if ( 'none' === ( $settings['term_place'] ?? 'above' ) || ! is_taxonomy_viewable( $taxonomy ) ) {
			return '';
		}

		$terms = get_the_terms( $post, $taxonomy );
		$html = '';

		foreach ( array_slice( is_array( $terms ) ? $terms : [], 0, max( 1, (int) ( $settings['term_max'] ?? 1 ) ) ) as $term ) {
			$url = get_term_link( $term );
			$html .= is_wp_error( $url ) ? '' : '<a class="rf-blog-post__term" href="' . esc_url( $url ) . '">' . esc_html( $term->name ) . '</a>';
		}

		return $html ? '<div class="rf-blog-post__terms">' . $html . '</div>' : '';
	}

	private function build_title( \WP_Post $post, array $settings, string $link ): string {
		$tag = Utils::validate_html_tag( (string) ( $settings['title_tag'] ?? 'h3' ) );
		$title = trim( (string) get_the_title( $post ) );

		return '<' . $tag . ' class="rf-blog-post__title"><a href="' . esc_url( $link ) . '"><span>' . ( '' !== $title ? wp_kses_post( $title ) : esc_html__( 'Untitled', 'refraction' ) ) . '</span></a></' . $tag . '>';
	}

	private function build_meta( \WP_Post $post, array $settings, bool $has_day ): string {
		$parts = [];

		foreach ( (array) ( $settings['meta_items'] ?? [] ) as $item ) {
			// The timeline already says the day.
			if ( 'author' === $item ) {
				$author = (int) $post->post_author;
				$avatar = 'yes' === ( $settings['meta_avatar'] ?? '' ) ? (string) get_avatar( $author, 64, '', '', [ 'class' => 'rf-blog-post__avatar' ] ) : '';
				$parts[] = '<span class="rf-blog-post__by">' . $avatar . esc_html( (string) get_the_author_meta( 'display_name', $author ) ) . '</span>';
			} elseif ( 'date' === $item && ! $has_day ) {
				$parts[] = '<time datetime="' . esc_attr( (string) get_the_date( 'c', $post ) ) . '">' . esc_html( $this->date_words( $post, (string) ( $settings['date_format'] ?? 'site' ) ) ) . '</time>';
			} elseif ( 'reading' === $item ) {
				/* translators: %s: Number of minutes. */
				$parts[] = '<span>' . esc_html( sprintf( __( '%s min read', 'refraction' ), number_format_i18n( Blog_Layout::reading_minutes( $post->post_content ) ) ) ) . '</span>';
			} elseif ( 'comments' === $item ) {
				$comments = (int) get_comments_number( $post );
				/* translators: %s: Number of comments. */
				$parts[] = '<span>' . esc_html( sprintf( _n( '%s comment', '%s comments', $comments, 'refraction' ), number_format_i18n( $comments ) ) ) . '</span>';
			}
		}

		return $parts ? '<div class="rf-blog-post__meta">' . implode( '', $parts ) . '</div>' : '';
	}

	private function date_words( \WP_Post $post, string $format ): string {
		$time = (int) get_post_time( 'U', true, $post );

		if ( 'ago' === $format && time() - $time < 30 * DAY_IN_SECONDS ) {
			/* translators: %s: Length of time, such as "3 days". */
			return sprintf( __( '%s ago', 'refraction' ), human_time_diff( $time ) );
		}

		return (string) get_the_date( 'short' === $format ? 'j M Y' : '', $post );
	}

	private function build_excerpt( \WP_Post $post, array $settings, string $layout, string $role ): string {
		if ( 'yes' !== ( $settings['show_excerpt'] ?? '' ) || ! Blog_Layout::shows( $layout, $role, 'excerpt' ) ) {
			return '';
		}

		$text = '' !== trim( $post->post_excerpt ) ? $post->post_excerpt : $post->post_content;
		$text = wp_trim_words( strip_shortcodes( wp_strip_all_tags( $text ) ), max( 1, (int) ( $settings['excerpt_length'] ?? 22 ) ), '&hellip;' );

		return '' !== $text ? '<p class="rf-blog-post__excerpt">' . wp_kses_post( $text ) . '</p>' : '';
	}

	private function build_button( \WP_Post $post, array $settings, string $layout, string $role, string $link ): string {
		if ( 'yes' !== ( $settings['show_read_more'] ?? '' ) || ! Blog_Layout::shows( $layout, $role, 'button' ) ) {
			return '';
		}

		$html = Part_Render::html( $this, 'button', 'rm', $settings, [ 'link' => [ 'url' => $link ] ], [ 'rf-blog-post__more' ] );

		// "Read more" says little on its own in a list of links: screen readers hear which post it opens.
		return (string) preg_replace( '#</a>#', '<span class="screen-reader-text"> ' . strtr( esc_html( wp_strip_all_tags( get_the_title( $post ) ) ), [ '\\' => '\\\\', '$' => '\$' ] ) . '</span></a>', $html, 1 );
	}

	protected function render_pagination( int $page, int $total, array $settings, array $opts ): string {
		if ( ! in_array( $settings['pagination_type'] ?? '', [ 'load_more', 'infinite' ], true ) ) {
			return parent::render_pagination( $page, $total, $settings, $opts );
		}

		if ( $page >= $total ) {
			return '';
		}

		return '<div class="refraction-loop-more-wrap"><div class="refraction-loop-more rf-blog__more" data-page="' . esc_attr( (string) ( $page + 1 ) ) . '">'
			. Part_Render::html( $this, 'button', 'lm', $settings, [ 'link' => [ 'url' => $this->get_page_url( $page + 1, $opts ) ] ] )
			. '</div></div>';
	}
}

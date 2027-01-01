<?php
namespace Refraction\Modules\DynamicTabs\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Background;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Typography;
use Refraction\Icons_Manager;
use Refraction\Modules\LoopBuilder\Classes\Loop_Renderer;
use Refraction\Modules\LoopBuilder\Classes\Query_Runner;
use Refraction\Modules\LoopBuilder\Controls\Group_Control_Query;
use Refraction\Modules\NestedElements\Base\Widget_Nested_Base;
use Refraction\Modules\NestedElements\Controls\Control_Nested_Repeater;
use Refraction\Modules\ProWidgets\Classes\Motion_Easings;
use Refraction\Modules\ProWidgets\Module as ProWidgets;
use Refraction\Plugin;
use Refraction\Repeater;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Dynamic Tabs (0.160.0). Where the tabs come from (Content > Tabs > Source):
 * - Your own tabs: one container per tab under this widget (drop any widgets in it), titles with Dynamic Tags.
 * - Posts: a tab per post of a query (Loop Grid's Query settings), its content a Loop Item template.
 * - Categories: a tab per term of a taxonomy, its content that term's posts in a grid, each a Loop Item template.
 *
 * Markup: .rf-dt > .rf-dt__nav (.rf-dt__track > button.rf-dt__tab..., .rf-dt__indicator; select.rf-dt__select)
 *       + .rf-dt__panels (the containers, or .rf-dt__panel for posts and categories).
 * Per screen size (Layout) the tabs are a row, a strip that scrolls sideways, an accordion (CSS order puts each panel
 * under its tab, the same markup) or a dropdown. The layout is read by the script from --rf-dt-mode.
 * The script (assets/js/frontend/handlers/dynamic-tabs.js) switches tabs and plays every motion with animejs; in Edit
 * Mode it follows the tab opened in the panel and plays a setting's motion as soon as it is chosen.
 */
class Dynamic_Tabs extends Widget_Nested_Base {

	const QUERY = 'query';

	public function get_name() {
		return 'refraction-dynamic-tabs';
	}

	public function get_title() {
		return esc_html__( 'Dynamic Tabs', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-tabs';
	}

	public function get_categories() {
		return [ ProWidgets::CATEGORY ];
	}

	public function get_keywords() {
		return [ 'tabs', 'tab', 'dynamic', 'posts', 'categories', 'loop', 'accordion', 'dropdown', 'switcher', 'nested', 'container' ];
	}

	public function get_style_depends(): array {
		return [ 'widget-dynamic-tabs' ];
	}

	/** The shared animejs, loaded before the handler runs. */
	public function get_script_depends(): array {
		return [ 'refraction-anime' ];
	}

	/** Posts and categories change without the page changing: never cached. */
	protected function is_dynamic_content(): bool {
		return 'manual' !== $this->source();
	}

	protected function get_html_wrapper_class() {
		return 'refraction-widget-dynamic-tabs';
	}

	private function source(): string {
		// The type itself (the editor's list of widgets) has no settings to read.
		if ( $this->is_type_instance() ) {
			return 'manual';
		}

		$source = (string) $this->get_settings( 'source' );

		return in_array( $source, [ 'posts', 'terms' ], true ) ? $source : 'manual';
	}

	// ---------------------------------------------------------------- the tabs' containers

	/** A tab's container, with a heading and a line to start from. */
	private function item_container( int $index ): array {
		$widget = static function ( string $type, array $settings ): array {
			return [ 'elType' => 'widget', 'widgetType' => $type, 'settings' => $settings, 'elements' => [] ];
		};

		return [
			'elType' => 'container',
			'settings' => [
				/* translators: %d: Tab index. */
				'_title' => sprintf( __( 'Tab #%d', 'refraction' ), $index ),
				'content_width' => 'full',
				'flex_gap' => [ 'unit' => 'px', 'size' => 12, 'column' => '12', 'row' => '12', 'isLinked' => true ],
			],
			'elements' => [
				$widget( 'heading', [
					/* translators: %d: Tab index. */
					'title' => sprintf( esc_html__( 'Tab %d', 'refraction' ), $index ),
					'header_size' => 'h3',
				] ),
				$widget( 'text-editor', [
					'editor' => '<p>' . esc_html__( 'Drop any widget in this tab. It shows while this tab is open.', 'refraction' ) . '</p>',
				] ),
			],
		];
	}

	protected function get_default_children_elements() {
		return array_map( [ $this, 'item_container' ], [ 1, 2, 3 ] );
	}

	protected function get_default_repeater_title_setting_key() {
		return 'tab_title';
	}

	protected function get_default_children_title() {
		/* translators: %d: Tab index. */
		return esc_html__( 'Tab #%d', 'refraction' );
	}

	protected function get_default_children_placeholder_selector() {
		return '.rf-dt__panels';
	}

	protected function new_items_like_defaults(): bool {
		return true;
	}

	// ---------------------------------------------------------------- controls

	protected function register_controls() {
		$this->register_tabs_controls();
		$this->register_source_controls();
		$this->register_layout_controls();
		$this->register_change_controls();
		$this->register_bar_style();
		$this->register_tab_style();
		$this->register_indicator_style();
		$this->register_content_style();
		$this->register_small_screen_style();
		$this->register_reveal_controls();
	}

	/** A setting the script reads: sent to the page, and no redraw when it changes (the script plays it). */
	private static function js(): array {
		return [ 'frontend_available' => true, 'render_type' => 'none' ];
	}

	private function register_tabs_controls(): void {
		$this->start_controls_section( 'section_tabs', [ 'label' => esc_html__( 'Tabs', 'refraction' ) ] );

		$this->add_control( 'source', [
			'label' => esc_html__( 'Source', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'manual',
			'options' => [
				'manual' => esc_html__( 'Your own tabs (any widgets in each)', 'refraction' ),
				'posts' => esc_html__( 'Posts: a tab for each post', 'refraction' ),
				'terms' => esc_html__( 'Categories: a tab for each, with its posts', 'refraction' ),
			],
			'description' => esc_html__( 'Posts and Categories make the tabs by themselves from your content: a new post or category becomes a new tab. Their content is a Loop Item template.', 'refraction' ),
		] );

		$repeater = new Repeater();
		$repeater->add_control( 'tab_title', [
			'label' => esc_html__( 'Title', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Tab', 'refraction' ),
			'label_block' => true,
			'dynamic' => [ 'active' => true ],
		] );
		$repeater->add_control( 'tab_subtitle', [
			'label' => esc_html__( 'Line under the title', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'dynamic' => [ 'active' => true ],
		] );
		$repeater->add_control( 'tab_icon', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'skin' => 'inline',
			'label_block' => false,
		] );
		$repeater->add_control( 'tab_badge', [
			'label' => esc_html__( 'Badge', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => esc_html__( 'New', 'refraction' ),
			'dynamic' => [ 'active' => true ],
		] );
		$repeater->add_control( 'tab_anchor', [
			'label' => esc_html__( 'Link name', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => 'pricing',
			'description' => esc_html__( 'A link to #pricing on this page opens this tab (with "Open a tab from the page address" on).', 'refraction' ),
		] );

		$this->add_control( 'tabs', [
			'label' => esc_html__( 'Tabs', 'refraction' ),
			'type' => Control_Nested_Repeater::CONTROL_TYPE,
			'fields' => $repeater->get_controls(),
			'default' => [
				[ 'tab_title' => esc_html__( 'Tab #1', 'refraction' ) ],
				[ 'tab_title' => esc_html__( 'Tab #2', 'refraction' ) ],
				[ 'tab_title' => esc_html__( 'Tab #3', 'refraction' ) ],
			],
			'title_field' => '{{{ tab_title }}}',
			'button_text' => esc_html__( 'Add tab', 'refraction' ),
			'condition' => [ 'source' => 'manual' ],
		] );

		$this->add_control( 'open_first', [
			'label' => esc_html__( 'Open at first', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 50,
			'default' => 1,
			'description' => esc_html__( 'The tab that is open when the page loads (1 is the first). 0: none, for an accordion that starts closed.', 'refraction' ),
		] + self::js() );

		$this->end_controls_section();
	}

	private function register_source_controls(): void {
		// ------------------------------------------------ Posts: Loop Grid's query
		$this->start_controls_section( 'section_query', [ 'label' => esc_html__( 'Posts', 'refraction' ), 'condition' => [ 'source' => 'posts' ] ] );
		$this->add_group_control( Group_Control_Query::get_type(), [ 'name' => self::QUERY ] );
		$this->add_control( 'post_label', [
			'label' => esc_html__( 'Tab title', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'title',
			'options' => [ 'title' => esc_html__( 'The post\'s title', 'refraction' ), 'term' => esc_html__( 'Its first category', 'refraction' ), 'date' => esc_html__( 'Its date', 'refraction' ) ],
			'separator' => 'before',
		] );
		$this->add_control( 'post_sub', [
			'label' => esc_html__( 'Line under the title', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [ '' => esc_html__( 'None', 'refraction' ), 'date' => esc_html__( 'Its date', 'refraction' ), 'term' => esc_html__( 'Its first category', 'refraction' ), 'excerpt' => esc_html__( 'The start of its excerpt', 'refraction' ) ],
		] );
		$this->add_control( 'post_image', [
			'label' => esc_html__( 'Featured image in the tab', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'A small picture where an icon would go.', 'refraction' ),
		] );
		$this->end_controls_section();

		// ------------------------------------------------ Categories
		$this->start_controls_section( 'section_terms', [ 'label' => esc_html__( 'Categories', 'refraction' ), 'condition' => [ 'source' => 'terms' ] ] );
		$taxonomies = [];

		foreach ( get_taxonomies( [ 'public' => true ], 'objects' ) as $name => $taxonomy ) {
			if ( 'post_format' !== $name ) {
				$taxonomies[ $name ] = $taxonomy->labels->singular_name . ' (' . $name . ')';
			}
		}

		$this->add_control( 'taxonomy', [
			'label' => esc_html__( 'Taxonomy', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'category',
			'options' => $taxonomies,
			'description' => esc_html__( 'Product categories for a shop, Categories or Tags for posts.', 'refraction' ),
		] );
		$this->add_control( 'terms_include', [
			'label' => esc_html__( 'Only these', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'placeholder' => 'news, events',
			'description' => esc_html__( 'Slugs or IDs, with commas, in the order you want. Empty: all of them.', 'refraction' ),
		] );
		$this->add_control( 'terms_order', [
			'label' => esc_html__( 'Order', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'name',
			'options' => [ 'name' => esc_html__( 'By name', 'refraction' ), 'count' => esc_html__( 'Most posts first', 'refraction' ), 'term_order' => esc_html__( 'As set in WordPress', 'refraction' ) ],
			'condition' => [ 'terms_include' => '' ],
		] );
		$this->add_control( 'terms_max', [ 'label' => esc_html__( 'Most tabs', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 1, 'max' => 30, 'default' => 6 ] );
		$this->add_control( 'terms_hide_empty', [ 'label' => esc_html__( 'Leave out empty ones', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'default' => 'yes' ] );
		$this->add_control( 'terms_count', [ 'label' => esc_html__( 'Show how many posts', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'description' => esc_html__( 'In the tab\'s badge.', 'refraction' ) ] );
		$this->add_control( 'terms_posts', [ 'label' => esc_html__( 'Posts in each tab', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 1, 'max' => 48, 'default' => 6, 'separator' => 'before' ] );
		$this->add_control( 'terms_orderby', [
			'label' => esc_html__( 'Posts order', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'date',
			'options' => [ 'date' => esc_html__( 'Newest first', 'refraction' ), 'title' => esc_html__( 'By title', 'refraction' ), 'menu_order' => esc_html__( 'As set in WordPress', 'refraction' ), 'rand' => esc_html__( 'Random', 'refraction' ) ],
		] );
		$this->add_responsive_control( 'grid_columns', [
			'label' => esc_html__( 'Columns', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1,
			'max' => 6,
			'default' => 3,
			'tablet_default' => 2,
			'mobile_default' => 1,
			'selectors' => [ '{{WRAPPER}} .rf-dt__grid' => '--rf-dt-cols: {{VALUE}};' ],
		] );
		$this->add_responsive_control( 'grid_gap', [
			'label' => esc_html__( 'Space between posts', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ] ],
			'default' => [ 'unit' => 'px', 'size' => 20 ],
			'selectors' => [ '{{WRAPPER}} .rf-dt__grid' => '--rf-dt-grid-gap: {{SIZE}}{{UNIT}};' ],
		] );
		$this->end_controls_section();

		// ------------------------------------------------ the Loop Item, for both
		$this->start_controls_section( 'section_template', [ 'label' => esc_html__( 'Template', 'refraction' ), 'condition' => [ 'source!' => 'manual' ] ] );
		$this->add_control( 'template_id', [
			'label' => esc_html__( 'Loop Item template', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '0',
			'options' => [ '0' => esc_html__( 'Choose a template', 'refraction' ) ] + Loop_Renderer::get_template_options(),
			'label_block' => true,
			'description' => esc_html__( 'What each post shows: in Posts the whole tab, in Categories each post of the grid.', 'refraction' ),
		] );
		$this->add_control( 'edit_template', [
			'type' => Controls_Manager::BUTTON,
			'text' => esc_html__( 'Edit the template', 'refraction' ),
			'event' => 'refraction:loop:edit-template',
			'condition' => [ 'template_id!' => [ '', '0' ] ],
		] );
		$this->add_control( 'create_template', [
			'type' => Controls_Manager::BUTTON,
			'text' => esc_html__( 'Create a template', 'refraction' ),
			'event' => 'refraction:loop:create-template',
			'description' => esc_html__( 'Creates an empty Loop Item and opens it in a new tab. Come back and pick it here.', 'refraction' ),
		] );
		$this->add_control( 'empty_text', [
			'label' => esc_html__( 'When nothing is found', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Nothing here yet.', 'refraction' ),
			'label_block' => true,
			'separator' => 'before',
		] );
		$this->end_controls_section();
	}

	private function register_layout_controls(): void {
		$this->start_controls_section( 'section_layout', [ 'label' => esc_html__( 'Layout', 'refraction' ) ] );

		$this->add_responsive_control( 'layout', [
			'label' => esc_html__( 'Tabs show as', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'tabs',
			'tablet_default' => 'tabs',
			'mobile_default' => 'strip',
			'options' => [
				'tabs' => esc_html__( 'Tabs', 'refraction' ),
				'strip' => esc_html__( 'A strip that scrolls sideways', 'refraction' ),
				'accordion' => esc_html__( 'An accordion', 'refraction' ),
				'dropdown' => esc_html__( 'A dropdown', 'refraction' ),
			],
			'description' => esc_html__( 'Per screen size (the device icon). The strip keeps the open tab in view and the content can be swiped; the accordion opens each tab under its title; the dropdown shows the open tab\'s name.', 'refraction' ),
			// On the widget, not on .rf-dt: the stylesheet asks for it from there (the layout before the script), and tabs
			// inside a panel keep their own.
			'selectors' => [ '{{WRAPPER}}' => '--rf-dt-mode: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'position', [
			'label' => esc_html__( 'Tabs on the', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'top' => [ 'title' => esc_html__( 'Top', 'refraction' ), 'icon' => 'rficon-v-align-top' ],
				'bottom' => [ 'title' => esc_html__( 'Bottom', 'refraction' ), 'icon' => 'rficon-v-align-bottom' ],
				'left' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'right' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
			],
			'default' => 'top',
			'mobile_default' => 'top',
			'toggle' => false,
			'description' => esc_html__( 'With Tabs. Left and right make a column of tabs beside the content.', 'refraction' ),
			'selectors_dictionary' => [
				'top' => '--rf-dt-dir: column; --rf-dt-nav-dir: row; --rf-dt-side: 0;',
				'bottom' => '--rf-dt-dir: column-reverse; --rf-dt-nav-dir: row; --rf-dt-side: 0;',
				'left' => '--rf-dt-dir: row; --rf-dt-nav-dir: column; --rf-dt-side: 1;',
				'right' => '--rf-dt-dir: row-reverse; --rf-dt-nav-dir: column; --rf-dt-side: 1;',
			],
			'selectors' => [ '{{WRAPPER}}' => '{{VALUE}}' ],
			'condition' => [ 'layout' => 'tabs' ],
		] );

		$this->add_responsive_control( 'justify', [
			'label' => esc_html__( 'Tabs line up', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
				'end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
				'stretch' => [ 'title' => esc_html__( 'Fill the width', 'refraction' ), 'icon' => 'rficon-h-align-stretch' ],
			],
			'default' => 'start',
			'selectors_dictionary' => [
				'start' => '--rf-dt-justify: flex-start; --rf-dt-grow: 0;',
				'center' => '--rf-dt-justify: center; --rf-dt-grow: 0;',
				'end' => '--rf-dt-justify: flex-end; --rf-dt-grow: 0;',
				'stretch' => '--rf-dt-justify: stretch; --rf-dt-grow: 1;',
			],
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '{{VALUE}}' ],
		] );

		$this->add_responsive_control( 'nav_width', [
			'label' => esc_html__( 'Width of the tabs column', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%' ],
			'range' => [ 'px' => [ 'min' => 120, 'max' => 500 ], '%' => [ 'min' => 10, 'max' => 60 ] ],
			'default' => [ 'unit' => 'px', 'size' => 240 ],
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-nav-w: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'layout' => 'tabs', 'position' => [ 'left', 'right' ] ],
		] );

		$this->add_responsive_control( 'icon_place', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'left' => [ 'title' => esc_html__( 'Before the title', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'top' => [ 'title' => esc_html__( 'Above the title', 'refraction' ), 'icon' => 'rficon-v-align-top' ],
				'right' => [ 'title' => esc_html__( 'After the title', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
			],
			'default' => 'left',
			'selectors_dictionary' => [ 'left' => '--rf-dt-icon-dir: row;', 'top' => '--rf-dt-icon-dir: column;', 'right' => '--rf-dt-icon-dir: row-reverse;' ],
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '{{VALUE}}' ],
		] );

		$this->add_control( 'open_on', [
			'label' => esc_html__( 'A tab opens on', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'click',
			'options' => [ 'click' => esc_html__( 'Click or tap', 'refraction' ), 'hover' => esc_html__( 'Pointing at it (click on touch screens)', 'refraction' ) ],
			'separator' => 'before',
		] + self::js() );

		$this->add_control( 'swipe', [
			'label' => esc_html__( 'Swipe the content to change tabs', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'On touch screens, with Tabs or the strip.', 'refraction' ),
		] + self::js() );

		$this->add_control( 'accordion_close', [
			'label' => esc_html__( 'Accordion: a tap on the open one closes it', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
		] + self::js() );

		$this->add_control( 'hash', [
			'label' => esc_html__( 'Open a tab from the page address', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'A link to #link-name (each tab\'s Link name, or the post\'s slug) opens that tab and scrolls to it.', 'refraction' ),
		] + self::js() );

		$this->add_control( 'nav_label', [
			'label' => esc_html__( 'Name for screen readers', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Tabs', 'refraction' ),
			'label_block' => true,
		] );

		$this->end_controls_section();
	}

	/** How the content changes and the autoplay: how the widget works, so on the Content tab. */
	private function register_change_controls(): void {
		$this->start_controls_section( 'section_change', [ 'label' => esc_html__( 'Changing tabs', 'refraction' ) ] );

		$this->add_control( 'transition', [
			'label' => esc_html__( 'Transition', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'slide',
			'groups' => [
				[ 'label' => esc_html__( 'Slide and fade', 'refraction' ), 'options' => [
					'fade' => esc_html__( 'Fade', 'refraction' ),
					'slide' => esc_html__( 'Slide, the way of the tab', 'refraction' ),
					'slide-up' => esc_html__( 'Slide up', 'refraction' ),
					'push' => esc_html__( 'Push (the old one leaves)', 'refraction' ),
				] ],
				[ 'label' => esc_html__( 'Zoom and blur', 'refraction' ), 'options' => [
					'zoom-in' => esc_html__( 'Zoom in', 'refraction' ),
					'zoom-out' => esc_html__( 'Zoom out', 'refraction' ),
					'blur' => esc_html__( 'Come into focus', 'refraction' ),
					'soft-zoom' => esc_html__( 'Soft zoom and fade', 'refraction' ),
				] ],
				[ 'label' => esc_html__( '3D', 'refraction' ), 'options' => [
					'flip' => esc_html__( 'Flip', 'refraction' ),
					'cube' => esc_html__( 'Cube turn', 'refraction' ),
					'stack' => esc_html__( 'Card stack', 'refraction' ),
				] ],
				[ 'label' => esc_html__( 'Reveal', 'refraction' ), 'options' => [
					'wipe' => esc_html__( 'Wipe, the way of the tab', 'refraction' ),
					'circle' => esc_html__( 'Circle reveal', 'refraction' ),
				] ],
				[ 'label' => esc_html__( 'None', 'refraction' ), 'options' => [ 'none' => esc_html__( 'None (at once)', 'refraction' ) ] ],
			],
			'description' => esc_html__( 'Plays here in Edit Mode as soon as you choose it. The duration and easing below apply to every transition and to the widgets inside. People who ask their device for less motion get a plain fade.', 'refraction' ),
		] + self::js() );

		$on = [ 'transition!' => 'none' ];

		$this->add_control( 'transition_duration', [
			'label' => esc_html__( 'Duration (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 100,
			'max' => 3000,
			'step' => 50,
			'default' => 550,
			'condition' => $on,
		] + self::js() );

		$this->add_control( 'transition_easing', [
			'label' => esc_html__( 'Easing', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'glide',
			'options' => Motion_Easings::options(),
			'condition' => $on,
		] + self::js() );

		$this->add_control( 'transition_inner', [
			'label' => esc_html__( 'Then the widgets inside, one after another', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'condition' => $on,
		] + self::js() );

		$this->add_control( 'transition_inner_gap', [
			'label' => esc_html__( 'Time between them (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 1000,
			'step' => 10,
			'default' => 70,
			'condition' => $on + [ 'transition_inner' => 'yes' ],
		] + self::js() );

		$this->add_control( 'smooth_height', [
			'label' => esc_html__( 'Height changes smoothly', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Between tabs of different heights, the space grows or shrinks instead of jumping. It always glides: a bouncing easing bounces the content, never the page below.', 'refraction' ),
			'condition' => $on,
		] + self::js() );

		$this->add_control( 'autoplay', [
			'label' => esc_html__( 'Change tabs by themselves', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'separator' => 'before',
			'description' => esc_html__( 'A timer grows on the open tab while it waits, then the next tab opens. It stops when the visitor picks a tab (unless it keeps going), and waits while pointing at or touching the tabs. In Edit Mode the timer shows still and tabs do not change by themselves.', 'refraction' ),
		] + self::js() );

		$auto = [ 'autoplay' => 'yes' ];

		$this->add_control( 'autoplay_time', [
			'label' => esc_html__( 'Time on each tab (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1500,
			'max' => 30000,
			'step' => 100,
			'default' => 5000,
			'condition' => $auto,
		] + self::js() );

		$this->add_control( 'autoplay_timer', [
			'label' => esc_html__( 'Timer', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'bottom',
			'options' => [ 'bottom' => esc_html__( 'A line along the bottom of the open tab', 'refraction' ), 'fill' => esc_html__( 'A fill across the open tab', 'refraction' ), 'none' => esc_html__( 'None', 'refraction' ) ],
			'description' => esc_html__( 'Its color, thickness and strength: Style > Indicator > Autoplay timer.', 'refraction' ),
			'condition' => $auto,
		] + self::js() );

		$this->add_control( 'autoplay_keep', [
			'label' => esc_html__( 'Keep going after a visitor picks a tab', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'condition' => $auto,
		] + self::js() );

		$this->end_controls_section();
	}

	// ---------------------------------------------------------------- style

	private function register_bar_style(): void {
		$this->start_controls_section( 'section_style_bar', [ 'label' => esc_html__( 'Tabs bar', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$bar = '{{WRAPPER}} .rf-dt__track';

		$this->add_responsive_control( 'tabs_gap', [
			'label' => esc_html__( 'Space between tabs', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
			'default' => [ 'unit' => 'px', 'size' => 4 ],
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-gap: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'bar_space', [
			'label' => esc_html__( 'Space to the content', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 100 ] ],
			'default' => [ 'unit' => 'px', 'size' => 20 ],
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-space: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_group_control( Group_Control_Background::get_type(), [ 'name' => 'bar_background', 'types' => [ 'classic', 'gradient' ], 'exclude' => [ 'image' ], 'selector' => $bar ] );
		$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => 'bar_border', 'selector' => $bar ] );
		$this->add_responsive_control( 'bar_radius', [
			'label' => esc_html__( 'Corners', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%', 'em' ],
			'selectors' => [ $bar => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'bar_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ $bar => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_control( 'bar_line', [
			'label' => esc_html__( 'Line under the tabs', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'default' => '#E3E6EA',
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-rail: {{VALUE}};' ],
			'description' => esc_html__( 'The rail the indicator line slides along. Clear it for none.', 'refraction' ),
		] );
		$this->end_controls_section();
	}

	private function register_tab_style(): void {
		$this->start_controls_section( 'section_style_tab', [ 'label' => esc_html__( 'Tabs', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$tab = '{{WRAPPER}} .rf-dt__tab';

		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'tab_typography', 'selector' => $tab . ' .rf-dt__title' ] );
		$this->add_responsive_control( 'tab_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ $tab => '--rf-dt-pad: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'tab_radius', [
			'label' => esc_html__( 'Corners', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-radius: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'tab_align', [
			'label' => esc_html__( 'Text inside the tab', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'flex-start' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-text-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-text-align-center' ],
				'flex-end' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-text-align-right' ],
			],
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-align: {{VALUE}};' ],
		] );

		$this->start_controls_tabs( 'tab_states' );

		foreach ( [ 'normal' => esc_html__( 'Normal', 'refraction' ), 'hover' => esc_html__( 'Hover', 'refraction' ), 'active' => esc_html__( 'Open', 'refraction' ) ] as $state => $label ) {
			$suffix = 'normal' === $state ? '' : '-' . $state;
			$this->start_controls_tab( 'tab_state_' . $state, [ 'label' => $label ] );
			$this->add_control( 'tab_color_' . $state, [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-color' . $suffix . ': {{VALUE}};' ] ] );
			$this->add_control( 'tab_bg_' . $state, [ 'label' => esc_html__( 'Background color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-bg' . $suffix . ': {{VALUE}};' ] ] );
			$this->add_control( 'tab_border_color_' . $state, [ 'label' => esc_html__( 'Border color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-border' . $suffix . ': {{VALUE}};' ] ] );
			$this->add_control( 'tab_icon_color_' . $state, [ 'label' => esc_html__( 'Icon color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-icon-color' . $suffix . ': {{VALUE}};' ] ] );

			if ( 'hover' === $state ) {
				$this->add_control( 'tab_hover_effect', [
					'label' => esc_html__( 'Hover effect', 'refraction' ),
					'type' => Controls_Manager::SELECT,
					'default' => 'fill-up',
					'options' => [
						'' => esc_html__( 'Colors only', 'refraction' ),
						'fill-up' => esc_html__( 'Fill from the bottom', 'refraction' ),
						'fill-side' => esc_html__( 'Fill from the left', 'refraction' ),
						'fill-center' => esc_html__( 'Fill from the middle', 'refraction' ),
						'lift' => esc_html__( 'Lift the text', 'refraction' ),
						'glow' => esc_html__( 'Soft glow', 'refraction' ),
					],
					'description' => esc_html__( 'The fill uses the hover background color. Touch screens show the open look on tap instead.', 'refraction' ),
					'prefix_class' => 'rf-dt-hover-',
				] );
			}

			if ( 'active' === $state ) {
				$this->add_control( 'tab_icon_motion', [
					'label' => esc_html__( 'Icon when the tab opens', 'refraction' ),
					'type' => Controls_Manager::SELECT,
					'default' => 'pop',
					'options' => [ '' => esc_html__( 'Still', 'refraction' ), 'pop' => esc_html__( 'Pop', 'refraction' ), 'bounce' => esc_html__( 'Bounce', 'refraction' ), 'spin' => esc_html__( 'Spin', 'refraction' ), 'wiggle' => esc_html__( 'Wiggle', 'refraction' ) ],
				] + self::js() );
				$this->add_responsive_control( 'tab_active_scale', [
					'label' => esc_html__( 'Open tab size', 'refraction' ),
					'type' => Controls_Manager::SLIDER,
					'range' => [ 'px' => [ 'min' => 90, 'max' => 120 ] ],
					'description' => esc_html__( 'In %: above 100 the open tab grows a little.', 'refraction' ),
					'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-active-scale: calc({{SIZE}} / 100);' ],
				] );
			}

			$this->end_controls_tab();
		}

		$this->end_controls_tabs();

		$this->add_responsive_control( 'tab_border_width', [
			'label' => esc_html__( 'Border width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 6 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-border-w: {{SIZE}}{{UNIT}};' ],
			'separator' => 'before',
		] );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'tab_shadow_active', 'label' => esc_html__( 'Open tab shadow', 'refraction' ), 'selector' => $tab . '.is-active' ] );

		$this->add_control( 'icon_heading', [ 'label' => esc_html__( 'Icon and picture', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_responsive_control( 'icon_size', [
			'label' => esc_html__( 'Size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 8, 'max' => 80 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-icon: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'icon_gap', [
			'label' => esc_html__( 'Space to the title', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-icon-gap: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_control( 'sub_heading', [ 'label' => esc_html__( 'Line under the title', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'sub_typography', 'selector' => $tab . ' .rf-dt__sub' ] );
		$this->add_control( 'sub_color', [ 'label' => esc_html__( 'Color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $tab . ' .rf-dt__sub' => 'color: {{VALUE}};' ] ] );

		$this->add_control( 'badge_heading', [ 'label' => esc_html__( 'Badge', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'badge_typography', 'selector' => $tab . ' .rf-dt__badge' ] );
		$this->add_control( 'badge_color', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-badge-color: {{VALUE}};' ] ] );
		$this->add_control( 'badge_bg', [ 'label' => esc_html__( 'Background color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-badge-bg: {{VALUE}};' ] ] );

		$this->end_controls_section();
	}

	private function register_indicator_style(): void {
		$this->start_controls_section( 'section_style_indicator', [ 'label' => esc_html__( 'Indicator', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_control( 'indicator', [
			'label' => esc_html__( 'Look', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'line',
			'options' => [
				'line' => esc_html__( 'A line under the open tab', 'refraction' ),
				'line-top' => esc_html__( 'A line over the open tab', 'refraction' ),
				'pill' => esc_html__( 'A pill behind the open tab', 'refraction' ),
				'box' => esc_html__( 'A box behind the open tab', 'refraction' ),
				'dot' => esc_html__( 'A dot under the open tab', 'refraction' ),
				'none' => esc_html__( 'None', 'refraction' ),
			],
			'prefix_class' => 'rf-dt-ind-',
			'frontend_available' => true,
			'description' => esc_html__( 'It slides from tab to tab. Pill and box sit behind the text, so the open tab\'s text color shows on them.', 'refraction' ),
		] );

		$has = [ 'indicator!' => 'none' ];

		$this->add_control( 'indicator_motion', [
			'label' => esc_html__( 'Moves', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'stretch',
			'options' => [
				'stretch' => esc_html__( 'Stretches across, then catches up', 'refraction' ),
				'slide' => esc_html__( 'Slides', 'refraction' ),
				'spring' => esc_html__( 'Springs past and settles', 'refraction' ),
				'fade' => esc_html__( 'Fades out and in', 'refraction' ),
				'jump' => esc_html__( 'At once', 'refraction' ),
			],
			'condition' => $has,
		] + self::js() );
		$this->add_control( 'indicator_duration', [
			'label' => esc_html__( 'Duration (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 100,
			'max' => 2000,
			'step' => 50,
			'default' => 450,
			'condition' => $has + [ 'indicator_motion!' => 'jump' ],
		] + self::js() );
		$this->add_control( 'indicator_color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-ind: {{VALUE}};' ],
			'condition' => $has,
		] );
		$this->add_group_control( Group_Control_Background::get_type(), [
			'name' => 'indicator_background',
			'types' => [ 'gradient' ],
			'selector' => '{{WRAPPER}} .rf-dt__indicator',
			'condition' => $has,
			'fields_options' => [ 'background' => [ 'label' => esc_html__( 'Gradient instead', 'refraction' ) ] ],
		] );
		$this->add_responsive_control( 'indicator_size', [
			'label' => esc_html__( 'Line thickness or dot size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 16 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-ind-h: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'indicator' => [ 'line', 'line-top', 'dot' ] ],
		] );
		$this->add_responsive_control( 'indicator_width', [
			'label' => esc_html__( 'Line width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%', 'px' ],
			'range' => [ '%' => [ 'min' => 10, 'max' => 100 ], 'px' => [ 'min' => 8, 'max' => 200 ] ],
			'description' => esc_html__( 'Of the tab\'s width (%), or a fixed width. Empty: as wide as the tab.', 'refraction' ),
			'condition' => [ 'indicator' => [ 'line', 'line-top' ] ],
		] + self::js() );
		$this->add_responsive_control( 'indicator_radius', [
			'label' => esc_html__( 'Corners', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-ind-radius: {{SIZE}}{{UNIT}};' ],
			'condition' => $has,
		] );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'indicator_shadow', 'selector' => '{{WRAPPER}} .rf-dt__indicator', 'condition' => [ 'indicator' => [ 'pill', 'box' ] ] ] );

		// The autoplay timer's look, together (Content > Changing tabs sets whether it is a line or a fill).
		$timer = [ 'autoplay' => 'yes', 'autoplay_timer!' => 'none' ];
		$this->add_control( 'timer_heading', [ 'label' => esc_html__( 'Autoplay timer', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category', 'condition' => $timer ] );
		$this->add_control( 'timer_color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-timer: {{VALUE}};' ],
			'description' => esc_html__( 'Empty: the indicator\'s color. Shows still on the open tab in Edit Mode.', 'refraction' ),
			'condition' => $timer,
		] );
		$this->add_responsive_control( 'timer_size', [
			'label' => esc_html__( 'Line thickness', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 10 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-timer-h: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'autoplay' => 'yes', 'autoplay_timer' => 'bottom' ],
		] );
		$this->add_control( 'timer_strength', [
			'label' => esc_html__( 'Fill strength (%)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 5, 'max' => 100 ] ],
			'default' => [ 'unit' => 'px', 'size' => 30 ],
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-timer-alpha: calc({{SIZE}} / 100);' ],
			'description' => esc_html__( 'How much of the color shows over the open tab.', 'refraction' ),
			'condition' => [ 'autoplay' => 'yes', 'autoplay_timer' => 'fill' ],
		] );

		$this->end_controls_section();
	}

	private function register_content_style(): void {
		$this->start_controls_section( 'section_style_content', [ 'label' => esc_html__( 'Content', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$panels = '{{WRAPPER}} .rf-dt__panels';

		$this->add_group_control( Group_Control_Background::get_type(), [ 'name' => 'content_background', 'types' => [ 'classic', 'gradient' ], 'selector' => $panels ] );
		$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => 'content_border', 'selector' => $panels ] );
		$this->add_responsive_control( 'content_radius', [
			'label' => esc_html__( 'Corners', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%', 'em' ],
			'selectors' => [ $panels => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'content_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em', '%' ],
			'selectors' => [ $panels => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'content_min_h', [
			'label' => esc_html__( 'Lowest height', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'vh' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 1000 ] ],
			'selectors' => [ $panels => 'min-height: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'content_shadow', 'selector' => $panels ] );
		$this->end_controls_section();
	}

	/** The dropdown and the accordion (used on the screen sizes set to them in Layout). */
	private function register_small_screen_style(): void {
		$this->start_controls_section( 'section_style_small', [ 'label' => esc_html__( 'Dropdown and accordion', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_control( 'dropdown_heading', [ 'label' => esc_html__( 'Dropdown', 'refraction' ), 'type' => Controls_Manager::HEADING, 'classes' => 'rf-panel-category' ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'select_typography', 'selector' => '{{WRAPPER}} .rf-dt__select' ] );
		$this->add_control( 'select_color', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-dt__select' => 'color: {{VALUE}};' ] ] );
		$this->add_control( 'select_bg', [ 'label' => esc_html__( 'Background color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-dt__select' => 'background-color: {{VALUE}};' ] ] );
		$this->add_control( 'select_border', [ 'label' => esc_html__( 'Border color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-dt__select' => 'border-color: {{VALUE}};' ] ] );
		$this->add_responsive_control( 'select_radius', [ 'label' => esc_html__( 'Corners', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ], 'selectors' => [ '{{WRAPPER}} .rf-dt__select' => 'border-radius: {{SIZE}}{{UNIT}};' ] ] );
		$this->add_responsive_control( 'select_height', [ 'label' => esc_html__( 'Height', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 36, 'max' => 90 ] ], 'selectors' => [ '{{WRAPPER}} .rf-dt__select' => 'min-height: {{SIZE}}{{UNIT}};' ] ] );

		$this->add_control( 'accordion_heading', [ 'label' => esc_html__( 'Accordion', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_responsive_control( 'accordion_gap', [
			'label' => esc_html__( 'Space between rows', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-acc-gap: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_control( 'accordion_line', [ 'label' => esc_html__( 'Line between rows', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-acc-line: {{VALUE}};' ] ] );
		$this->add_control( 'accordion_arrow', [ 'label' => esc_html__( 'Arrow color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-dt' => '--rf-dt-arrow: {{VALUE}};' ] ] );

		$this->end_controls_section();
	}

	/** The tabs coming in: Style > Reveal animation (moved there in the panel, see docs/refraction/settings-tabs.md). */
	private function register_reveal_controls(): void {
		$this->start_controls_section( 'section_intro', [ 'label' => esc_html__( 'Reveal animation', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE, 'rf_reveal_part' => true ] );

		$this->add_control( 'intro', [
			'label' => esc_html__( 'Tabs come in', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'All at once (no animation)', 'refraction' ),
				'rise' => esc_html__( 'One after another, rising', 'refraction' ),
				'slide' => esc_html__( 'One after another, from the side', 'refraction' ),
				'pop' => esc_html__( 'One after another, popping', 'refraction' ),
				'drop' => esc_html__( 'One after another, dropping in', 'refraction' ),
				'flip' => esc_html__( 'One after another, flipping up', 'refraction' ),
			],
			'description' => esc_html__( 'When the tabs come into view, then the indicator slides in under the open tab.', 'refraction' ),
		] + self::js() );
		$on = [ 'intro!' => '' ];
		$this->add_control( 'intro_gap', [ 'label' => esc_html__( 'Time between tabs (ms)', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0, 'max' => 1000, 'step' => 10, 'default' => 80, 'condition' => $on ] + self::js() );
		$this->add_control( 'intro_duration', [ 'label' => esc_html__( 'Duration (ms)', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 100, 'max' => 3000, 'step' => 50, 'default' => 600, 'condition' => $on ] + self::js() );
		$this->add_control( 'intro_repeat', [ 'label' => esc_html__( 'Every time they come into view', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'condition' => $on ] + self::js() );

		$this->end_controls_section();
	}

	// ---------------------------------------------------------------- the tabs to draw

	/**
	 * The tabs for posts and categories: their headers and the content of each.
	 *
	 * @return array<int,array{id:string,title:string,sub:string,badge:string,anchor:string,image:string,html:string}>
	 */
	private function dynamic_tabs( array $settings ): array {
		$template = absint( $settings['template_id'] ?? 0 );

		if ( 'posts' === $this->source() ) {
			$query = Query_Runner::query( Query_Runner::args_from_settings( $settings, self::QUERY . '_', 1 ) );
			$tabs = [];

			foreach ( $query->posts as $post ) {
				if ( ! $post instanceof \WP_Post ) {
					continue;
				}

				$tabs[] = [
					'id' => 'p' . $post->ID,
					'title' => self::post_text( $post, (string) ( $settings['post_label'] ?? 'title' ) ),
					'sub' => self::post_text( $post, (string) ( $settings['post_sub'] ?? '' ) ),
					'badge' => '',
					'anchor' => $post->post_name,
					'image' => 'yes' === ( $settings['post_image'] ?? '' ) ? (string) get_the_post_thumbnail_url( $post, 'thumbnail' ) : '',
					'html' => $template ? Loop_Renderer::render_item( $template, $post ) : '',
				];
			}

			wp_reset_postdata();

			return $tabs;
		}

		$taxonomy = sanitize_key( (string) ( $settings['taxonomy'] ?? 'category' ) );

		if ( ! taxonomy_exists( $taxonomy ) || ! is_taxonomy_viewable( $taxonomy ) ) {
			return [];
		}

		$max = max( 1, min( 30, absint( $settings['terms_max'] ?? 6 ) ) );
		$args = [ 'taxonomy' => $taxonomy, 'hide_empty' => 'yes' === ( $settings['terms_hide_empty'] ?? 'yes' ), 'number' => $max ];
		$include = array_values( array_filter( array_map( 'trim', explode( ',', (string) ( $settings['terms_include'] ?? '' ) ) ) ) );

		if ( $include ) {
			$terms = [];

			foreach ( $include as $wanted ) {
				$term = is_numeric( $wanted ) ? get_term( absint( $wanted ), $taxonomy ) : get_term_by( 'slug', sanitize_title( $wanted ), $taxonomy );

				if ( $term instanceof \WP_Term && ( ! $args['hide_empty'] || $term->count > 0 ) ) {
					$terms[] = $term;
				}
			}

			$terms = array_slice( $terms, 0, $max );
		} else {
			$order = (string) ( $settings['terms_order'] ?? 'name' );
			$args['orderby'] = in_array( $order, [ 'name', 'count', 'term_order' ], true ) ? $order : 'name';
			$args['order'] = 'count' === $order ? 'DESC' : 'ASC';
			$terms = get_terms( $args );
			$terms = is_wp_error( $terms ) ? [] : $terms;
		}

		$types = get_taxonomy( $taxonomy )->object_type;
		$orderby = in_array( $settings['terms_orderby'] ?? 'date', [ 'date', 'title', 'menu_order', 'rand' ], true ) ? $settings['terms_orderby'] : 'date';
		$tabs = [];

		foreach ( $terms as $term ) {
			$html = '';

			if ( $template ) {
				$posts = get_posts( [
					'post_type' => $types,
					'post_status' => 'publish',
					'has_password' => false,
					'posts_per_page' => max( 1, min( 48, absint( $settings['terms_posts'] ?? 6 ) ) ),
					'orderby' => $orderby,
					'order' => 'title' === $orderby || 'menu_order' === $orderby ? 'ASC' : 'DESC',
					'no_found_rows' => true,
					'tax_query' => [ [ 'taxonomy' => $taxonomy, 'field' => 'term_id', 'terms' => $term->term_id ] ], // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query
				] );

				foreach ( $posts as $post ) {
					$html .= Loop_Renderer::render_item( $template, $post );
				}

				$html = '' !== $html ? '<div class="rf-dt__grid">' . $html . '</div>' : '';
			}

			$tabs[] = [
				'id' => 't' . $term->term_id,
				'title' => $term->name,
				'sub' => '',
				'badge' => 'yes' === ( $settings['terms_count'] ?? '' ) ? (string) $term->count : '',
				'anchor' => $term->slug,
				'image' => '',
				'html' => $html,
			];
		}

		return $tabs;
	}

	private static function post_text( \WP_Post $post, string $what ): string {
		switch ( $what ) {
			case 'title':
				return get_the_title( $post );
			case 'date':
				return get_the_date( '', $post );
			case 'term':
				$terms = get_the_terms( $post, 'product' === $post->post_type ? 'product_cat' : 'category' );

				return is_array( $terms ) && $terms ? $terms[0]->name : '';
			case 'excerpt':
				return wp_trim_words( get_the_excerpt( $post ), 10 );
		}

		return '';
	}

	// ---------------------------------------------------------------- output

	/** One tab header (PHP): the icon or picture, the title, the line under it, the badge, and the fill and timer. */
	private function print_tab( array $tab, int $index, string $base ): void {
		$id = $base . '-tab-' . $index;
		?>
		<button type="button" role="tab" class="rf-dt__tab<?php echo '' !== $tab['class'] ? ' ' . esc_attr( $tab['class'] ) : ''; ?>" id="<?php echo esc_attr( $id ); ?>" aria-controls="<?php echo esc_attr( $base . '-panel-' . $index ); ?>" aria-selected="false" tabindex="-1" data-index="<?php echo (int) $index; ?>"<?php echo '' !== $tab['anchor'] ? ' data-anchor="' . esc_attr( sanitize_title( $tab['anchor'] ) ) . '"' : ''; ?>>
			<span class="rf-dt__fill" aria-hidden="true"></span>
			<span class="rf-dt__inner">
				<?php if ( '' !== $tab['icon'] ) : ?>
					<span class="rf-dt__icon" aria-hidden="true"><?php echo $tab['icon']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Icon library markup or an escaped img. ?></span>
				<?php endif; ?>
				<span class="rf-dt__text">
					<span class="rf-dt__title"><?php echo esc_html( $tab['title'] ); ?></span>
					<?php if ( '' !== $tab['sub'] ) : ?>
						<span class="rf-dt__sub"><?php echo esc_html( $tab['sub'] ); ?></span>
					<?php endif; ?>
				</span>
				<?php if ( '' !== $tab['badge'] ) : ?>
					<span class="rf-dt__badge"><?php echo esc_html( $tab['badge'] ); ?></span>
				<?php endif; ?>
			</span>
			<span class="rf-dt__arrow" aria-hidden="true"></span>
			<span class="rf-dt__timer" aria-hidden="true"></span>
		</button>
		<?php
	}

	protected function render() {
		$settings = $this->get_settings_for_display();
		$source = $this->source();
		$base = 'rf-dt-' . $this->get_id();
		$heads = [];
		$dynamic = [];

		if ( 'manual' === $source ) {
			foreach ( array_values( (array) ( $settings['tabs'] ?? [] ) ) as $item ) {
				$icon = '';

				if ( ! empty( $item['tab_icon']['value'] ) ) {
					ob_start();
					Icons_Manager::render_icon( $item['tab_icon'], [ 'aria-hidden' => 'true' ] );
					$icon = (string) ob_get_clean();
				}

				$heads[] = [
					'title' => (string) ( $item['tab_title'] ?? '' ),
					'sub' => (string) ( $item['tab_subtitle'] ?? '' ),
					'badge' => (string) ( $item['tab_badge'] ?? '' ),
					'anchor' => (string) ( $item['tab_anchor'] ?? '' ),
					'icon' => $icon,
					'class' => 'refraction-repeater-item-' . ( $item['_id'] ?? '' ),
				];
			}
		} else {
			$dynamic = $this->dynamic_tabs( $settings );

			foreach ( $dynamic as $tab ) {
				$heads[] = [
					'title' => $tab['title'],
					'sub' => $tab['sub'],
					'badge' => $tab['badge'],
					'anchor' => $tab['anchor'],
					'icon' => '' !== $tab['image'] ? '<img src="' . esc_url( $tab['image'] ) . '" alt="" loading="lazy" decoding="async">' : '',
					'class' => '',
				];
			}
		}

		$label = '' !== trim( (string) ( $settings['nav_label'] ?? '' ) ) ? $settings['nav_label'] : __( 'Tabs', 'refraction' );
		?>
		<div class="rf-dt" data-source="<?php echo esc_attr( $source ); ?>" data-base="<?php echo esc_attr( $base ); ?>">
			<div class="rf-dt__nav">
				<div class="rf-dt__track" role="tablist" aria-label="<?php echo esc_attr( $label ); ?>">
					<?php foreach ( $heads as $index => $tab ) {
						$this->print_tab( $tab, $index, $base );
					} ?>
					<span class="rf-dt__indicator" aria-hidden="true"></span>
				</div>
				<?php if ( $heads ) : ?>
					<select class="rf-dt__select" aria-label="<?php echo esc_attr( $label ); ?>">
						<?php foreach ( $heads as $index => $tab ) : ?>
							<option value="<?php echo (int) $index; ?>"><?php echo esc_html( $tab['title'] ); ?></option>
						<?php endforeach; ?>
					</select>
				<?php endif; ?>
			</div>
			<div class="rf-dt__panels">
				<?php
				if ( 'manual' === $source ) {
					foreach ( $this->get_children() as $index => $child ) {
						$this->print_container( $index, $base );
					}
				} elseif ( ! $dynamic ) {
					echo '<p class="rf-dt__empty">' . esc_html( (string) ( $settings['empty_text'] ?? '' ) ) . '</p>';
				} else {
					foreach ( $dynamic as $index => $tab ) {
						$empty = '' === $tab['html'] && Plugin::$instance->editor->is_edit_mode() && ! absint( $settings['template_id'] ?? 0 )
							? '<p class="rf-dt__empty">' . esc_html__( 'Choose a Loop Item template in the Template section, or create one.', 'refraction' ) . '</p>'
							: '';
						echo '<div class="rf-dt__panel" role="tabpanel" id="' . esc_attr( $base . '-panel-' . $index ) . '" aria-labelledby="' . esc_attr( $base . '-tab-' . $index ) . '" data-index="' . (int) $index . '">' . $tab['html'] . $empty . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Builder output.
					}
				}
				?>
			</div>
		</div>
		<?php
	}

	/** Prints a tab's container, marked as its panel. */
	private function print_container( int $index, string $base ): void {
		$children = $this->get_children();
		$target = $children[ $index ]->get_id();

		$decorate = function ( $should_render, $container ) use ( $index, $target, $base ) {
			if ( $container->get_id() === $target ) {
				$container->add_render_attribute( '_wrapper', [
					'class' => 'rf-dt__panel',
					'role' => 'tabpanel',
					'id' => $base . '-panel-' . $index,
					'aria-labelledby' => $base . '-tab-' . $index,
					'data-index' => (string) $index,
				] );
			}

			return $should_render;
		};

		add_filter( 'refraction/frontend/container/should_render', $decorate, 10, 2 );
		$children[ $index ]->print_element();
		remove_filter( 'refraction/frontend/container/should_render', $decorate, 10 );
	}

	/**
	 * Edit Mode. Your own tabs: the headers from the settings, the containers placed in .rf-dt__panels by the editor
	 * view. Posts and categories: the editor view asks the site to draw them (data-remote) and puts them in.
	 */
	protected function content_template() {
		?>
		<#
		const source = [ 'posts', 'terms' ].includes( settings.source ) ? settings.source : 'manual';
		const items = 'manual' === source ? ( settings.tabs || [] ) : [];
		const base = 'rf-dt-' + view.getID();
		const label = settings.nav_label || 'Tabs';
		// Typing a tab's title, subtitle or badge changes only that text (the editor's data bindings), so the widget is
		// not drawn again and the open tab stays open. An emptied text draws it again (its element goes).
		const bind = ( key, index ) => 'data-binding-type="repeater-item" data-binding-repeater-name="tabs" data-binding-setting="' + key + '" data-binding-index="' + ( index + 1 ) + '" data-binding-config="' + _.escape( JSON.stringify( { [ key ]: { editType: 'lines', emptyRenders: true } } ) ) + '"';
		#>
		<div class="rf-dt" data-source="{{ source }}" data-base="{{ base }}"<# if ( 'manual' !== source ) { #> data-remote="1"<# } #>>
			<div class="rf-dt__nav">
				<div class="rf-dt__track" role="tablist" aria-label="{{ label }}">
					<# _.each( items, ( item, index ) => {
						const icon = item.tab_icon && item.tab_icon.value ? refraction.helpers.renderIcon( view, item.tab_icon, { 'aria-hidden': true }, 'i', 'object' ) : null;
						const iconHtml = icon && icon.rendered ? icon.value : '';
					#>
						<button type="button" role="tab" class="rf-dt__tab refraction-repeater-item-{{ item._id }}" id="{{ base }}-tab-{{ index }}" aria-controls="{{ base }}-panel-{{ index }}" aria-selected="false" tabindex="-1" data-index="{{ index }}"<# if ( item.tab_anchor ) { #> data-anchor="{{ item.tab_anchor }}"<# } #>>
							<span class="rf-dt__fill" aria-hidden="true"></span>
							<span class="rf-dt__inner">
								<# if ( iconHtml ) { #><span class="rf-dt__icon" aria-hidden="true">{{{ iconHtml }}}</span><# } #>
								<span class="rf-dt__text">
									<span class="rf-dt__title" {{{ bind( 'tab_title', index ) }}}>{{ item.tab_title }}</span>
									<# if ( item.tab_subtitle ) { #><span class="rf-dt__sub" {{{ bind( 'tab_subtitle', index ) }}}>{{ item.tab_subtitle }}</span><# } #>
								</span>
								<# if ( item.tab_badge ) { #><span class="rf-dt__badge" {{{ bind( 'tab_badge', index ) }}}>{{ item.tab_badge }}</span><# } #>
							</span>
							<span class="rf-dt__arrow" aria-hidden="true"></span>
							<span class="rf-dt__timer" aria-hidden="true"></span>
						</button>
					<# } ); #>
					<span class="rf-dt__indicator" aria-hidden="true"></span>
				</div>
				<# if ( items.length ) { #>
					<select class="rf-dt__select" aria-label="{{ label }}">
						<# _.each( items, ( item, index ) => { #><option value="{{ index }}" {{{ bind( 'tab_title', index ) }}}>{{ item.tab_title }}</option><# } ); #>
					</select>
				<# } #>
			</div>
			<div class="rf-dt__panels"></div>
		</div>
		<?php
	}
}

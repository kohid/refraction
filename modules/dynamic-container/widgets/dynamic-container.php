<?php
namespace Refraction\Modules\DynamicContainer\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Typography;
use Refraction\Icons_Manager;
use Refraction\Modules\NestedElements\Base\Widget_Nested_Base;
use Refraction\Modules\NestedElements\Controls\Control_Nested_Repeater;
use Refraction\Modules\ProWidgets\Classes\Motion_Easings;
use Refraction\Modules\ProWidgets\Module as ProWidgets;
use Refraction\Repeater;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Dynamic Container (0.120.0): a list of containers (three to start, Add Item for more), each the same as a Container
 * with all its settings, laid out per screen size as a grid (its own number of columns) or as a row that scrolls
 * sideways with no scrollbar, the next item peeking in (the default on phones).
 *
 * Markup: .rf-dc > the item containers. The layout is CSS (assets/scss/frontend.scss): the settings write custom
 * properties and the grid or row declarations for each screen size. The Entrance (0.121.0) is played by
 * assets/js/frontend/handlers/dynamic-container.js.
 */
class Dynamic_Container extends Widget_Nested_Base {

	/** The CSS classes that marked an item's Header, Body and Footer containers (0.174.0 to 0.179.0, saved pages). */
	const PARTS = [
		'head' => 'rf-dc-head',
		'body' => 'rf-dc-body',
		'foot' => 'rf-dc-foot',
	];

	/** The slide controls' own line icons (0.174.0), where no icon is chosen. */
	const SC_ICONS = [
		'prev' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
		'next' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
		'play' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
		'pause' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5.5v13m6-13v13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
	];

	public function get_name() {
		return 'refraction-dynamic-container';
	}

	public function get_title() {
		return esc_html__( 'Dynamic Container', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-container-grid';
	}

	public function get_categories() {
		return [ ProWidgets::CATEGORY ];
	}

	public function get_keywords() {
		return [ 'container', 'grid', 'columns', 'repeater', 'list', 'cards', 'scroll', 'row', 'nested', 'dynamic' ];
	}

	public function get_style_depends(): array {
		return [ 'widget-dynamic-container' ];
	}

	/** animejs: the glide after the row is dragged with the mouse (0.173.0). */
	public function get_script_depends(): array {
		return [ 'refraction-anime' ];
	}

	protected function is_dynamic_content(): bool {
		return false;
	}

	protected function get_html_wrapper_class() {
		return 'refraction-widget-dynamic-container';
	}

	// ---------------------------------------------------------------- the items

	/**
	 * An item: a container like any other, with a little room and a soft outline to start from. Empty, and as tall as
	 * what is put in it (0.180.0: no Header, Body and Footer containers inside, no minimum height).
	 */
	private function item_container( int $index ): array {
		return [
			'elType' => 'container',
			'settings' => [
				/* translators: %d: Item index. */
				'_title' => sprintf( __( 'Item #%d', 'refraction' ), $index ),
				'content_width' => 'full',
				'padding' => [ 'unit' => 'px', 'top' => '20', 'right' => '20', 'bottom' => '20', 'left' => '20', 'isLinked' => true ],
				'border_border' => 'solid',
				'border_width' => [ 'unit' => 'px', 'top' => '1', 'right' => '1', 'bottom' => '1', 'left' => '1', 'isLinked' => true ],
				'border_color' => '#D5D8DC',
				'border_radius' => [ 'unit' => 'px', 'top' => '12', 'right' => '12', 'bottom' => '12', 'left' => '12', 'isLinked' => true ],
			],
			'elements' => [],
		];
	}

	protected function get_default_children_elements() {
		return [ $this->item_container( 1 ), $this->item_container( 2 ), $this->item_container( 3 ) ];
	}

	protected function get_default_repeater_title_setting_key() {
		return 'item_title';
	}

	protected function get_default_children_title() {
		/* translators: %d: Item index. */
		return esc_html__( 'Item #%d', 'refraction' );
	}

	protected function get_default_children_placeholder_selector() {
		return '.rf-dc';
	}

	/** A new item gets the same start as the first ones (room and outline), like Focus Stack and Showcase Wheel. */
	protected function new_items_like_defaults(): bool {
		return true;
	}

	// ---------------------------------------------------------------- controls

	protected function register_controls() {
		$this->start_controls_section( 'section_items', [ 'label' => esc_html__( 'Items', 'refraction' ) ] );

		$repeater = new Repeater();
		$repeater->add_control( 'item_title', [
			'label' => esc_html__( 'Title', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Item', 'refraction' ),
			'label_block' => true,
			'description' => esc_html__( 'For the panel and the Navigator. The item is the container under this widget, with all a container\'s settings.', 'refraction' ),
		] );

		$this->add_control( 'items', [
			'label' => esc_html__( 'Items', 'refraction' ),
			'type' => Control_Nested_Repeater::CONTROL_TYPE,
			'fields' => $repeater->get_controls(),
			'default' => [
				[ 'item_title' => esc_html__( 'Item #1', 'refraction' ) ],
				[ 'item_title' => esc_html__( 'Item #2', 'refraction' ) ],
				[ 'item_title' => esc_html__( 'Item #3', 'refraction' ) ],
			],
			'title_field' => '{{{ item_title }}}',
			'button_text' => esc_html__( 'Add Item', 'refraction' ),
		] );

		// 0.174.0 to 0.179.0 items held a Header, a Body and a Footer container, shown by these switches. 0.180.0 takes
		// them out of the panel; they stay as hidden settings so pages saved with them look the same.
		$parts = '{{WRAPPER}} .rf-dc > .e-con > .%1$s, {{WRAPPER}} .rf-dc > .e-con > .e-con-inner > .%1$s';

		$this->add_control( 'use_header', [
			'type' => Controls_Manager::HIDDEN,
			'selectors' => [ sprintf( $parts, self::PARTS['head'] ) => 'display: var(--display, flex);' ],
		] );

		$this->add_control( 'use_footer', [
			'type' => Controls_Manager::HIDDEN,
			'selectors' => [ sprintf( $parts, self::PARTS['foot'] ) => 'display: var(--display, flex);' ],
		] );

		$this->add_control( 'footer_bottom', [
			'type' => Controls_Manager::HIDDEN,
			'default' => 'yes',
			'selectors' => [ sprintf( $parts, self::PARTS['foot'] ) => 'margin-top: auto;' ],
			'condition' => [ 'use_footer' => 'yes' ],
		] );

		$this->end_controls_section();

		// ------------------------------------------------ Layout
		$this->start_controls_section( 'section_layout', [ 'label' => esc_html__( 'Layout', 'refraction' ) ] );

		$list = '{{WRAPPER}} .rf-dc';

		$this->add_responsive_control( 'layout', [
			'label' => esc_html__( 'Layout', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'grid' => [ 'title' => esc_html__( 'Grid', 'refraction' ), 'icon' => 'rficon-container-grid' ],
				'scroll' => [ 'title' => esc_html__( 'Row scrolling sideways', 'refraction' ), 'icon' => 'rficon-h-align-stretch' ],
			],
			'default' => 'grid',
			'mobile_default' => 'scroll',
			'toggle' => false,
			'description' => esc_html__( 'Per screen size (the device icon). The row scrolls with a swipe or the trackpad, with no scrollbar shown.', 'refraction' ),
			// Each layout's own declarations; the custom properties come from the settings below.
			'selectors_dictionary' => [
				'grid' => 'grid-auto-flow: row; grid-template-columns: repeat(var(--rf-dc-cols, 3), minmax(0, 1fr)); grid-auto-columns: auto; overflow-x: visible; scroll-snap-type: none; --rf-dc-row: 0; direction: inherit;',
				// Slide In From: Left (0.191.0) turns the row round (--rf-dc-dir: rtl); unset, the page's direction.
				'scroll' => 'grid-auto-flow: column; grid-template-columns: none; grid-auto-columns: calc((100% - (var(--rf-dc-show, 1.15) - 1) * var(--rf-dc-col-gap, 16px)) / var(--rf-dc-show, 1.15)); overflow-x: auto; scroll-snap-type: var(--rf-dc-snap, x mandatory); --rf-dc-row: 1; direction: var(--rf-dc-dir);',
			],
			'selectors' => [ $list => '{{VALUE}}' ],
		] );

		$this->add_responsive_control( 'columns', [
			'label' => esc_html__( 'Columns', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1,
			'max' => 12,
			'step' => 1,
			'default' => 3,
			'tablet_default' => 2,
			'mobile_default' => 1,
			'description' => esc_html__( 'In the grid: how many items side by side on this screen size.', 'refraction' ),
			'selectors' => [ $list => '--rf-dc-cols: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'show', [
			'label' => esc_html__( 'Items in view', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1,
			'max' => 8,
			'step' => 0.05,
			'default' => 3.2,
			'tablet_default' => 2.2,
			'mobile_default' => 1.15,
			'description' => esc_html__( 'In the scrolling row: how many items fit across. A fraction lets the next one peek in, showing there is more.', 'refraction' ),
			'selectors' => [ $list => '--rf-dc-show: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'column_gap', [
			'label' => esc_html__( 'Space between columns', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 120 ] ],
			'default' => [ 'unit' => 'px', 'size' => 16 ],
			'selectors' => [ $list => '--rf-dc-col-gap: {{SIZE}}{{UNIT}};' ],
			'separator' => 'before',
		] );

		$this->add_responsive_control( 'row_gap', [
			'label' => esc_html__( 'Space between rows', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 120 ] ],
			'default' => [ 'unit' => 'px', 'size' => 16 ],
			'selectors' => [ $list => '--rf-dc-row-gap: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'align', [
			'label' => esc_html__( 'Item height', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'stretch',
			'options' => [
				'stretch' => esc_html__( 'All as tall as the tallest in their row', 'refraction' ),
				'start' => esc_html__( 'Their own height, at the top', 'refraction' ),
				'center' => esc_html__( 'Their own height, in the middle', 'refraction' ),
				'end' => esc_html__( 'Their own height, at the bottom', 'refraction' ),
			],
			'selectors' => [ $list => 'align-items: {{VALUE}};' ],
		] );

		$this->add_control( 'snap', [
			'label' => esc_html__( 'Stop at each item', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'In the scrolling row: a swipe stops with an item lined up at the start.', 'refraction' ),
			'selectors_dictionary' => [ '' => 'none', 'yes' => 'x mandatory' ],
			'selectors' => [ $list => '--rf-dc-snap: {{VALUE}};' ],
		] );

		// 0.173.0: on a computer the row is dragged with the mouse too (a finger or the trackpad already scrolls it).
		$this->add_control( 'drag', [
			'label' => esc_html__( 'Drag with the mouse', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'return_value' => 'yes',
			'frontend_available' => true,
			'render_type' => 'none',
			'description' => esc_html__( 'In the scrolling row: on a computer, hold and drag left or right to scroll it. Links and buttons in the items still work with a click.', 'refraction' ),
		] );

		// 0.191.0: the row can also start at the right and bring the next items in from the left.
		$this->add_control( 'slide_from', [
			'label' => esc_html__( 'Slide In From', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'default' => 'right',
			'toggle' => false,
			'options' => [
				'left' => [ 'title' => esc_html__( 'Left: the first item at the right, the next ones come in from the left', 'refraction' ), 'icon' => 'rficon-arrow-right' ],
				'right' => [ 'title' => esc_html__( 'Right: the first item at the left, the next ones come in from the right', 'refraction' ), 'icon' => 'rficon-arrow-left' ],
			],
			'description' => esc_html__( 'In the scrolling row. Left: the row starts at the right and runs out to the left; Next, a swipe and Play bring the items in from the left. The words in the items still read as usual.', 'refraction' ),
			'selectors_dictionary' => [ 'left' => '--rf-dc-dir: rtl; --rf-dc-idir: ltr;', 'right' => '' ],
			'selectors' => [ $list => '{{VALUE}}' ],
		] );

		// Padding around the items (0.121.0), in either layout: in the scrolling row, the left and right ones are also where
		// a swipe lines an item up. 0.120.0's "Room at the row's ends" (edge) still counts where it was set and no padding is.
		$this->add_responsive_control( 'list_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%', 'em', 'rem', 'vw' ],
			'description' => esc_html__( 'Space around the items, per screen size. In the scrolling row the left and right padding keep the first and last items off the screen\'s edges.', 'refraction' ),
			'selectors' => [ $list => '--rf-dc-pt: {{TOP}}{{UNIT}}; --rf-dc-pr: {{RIGHT}}{{UNIT}}; --rf-dc-pb: {{BOTTOM}}{{UNIT}}; --rf-dc-pl: {{LEFT}}{{UNIT}};' ],
			'separator' => 'before',
		] );

		// 0.173.0: in a boxed container the row starts where the box starts and scrolls out to the screen's edges.
		$this->add_responsive_control( 'bleed', [
			'label' => esc_html__( 'Row width', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'box',
			'options' => [
				'box' => esc_html__( 'Inside the box', 'refraction' ),
				'edges' => esc_html__( 'Out to the screen\'s edges', 'refraction' ),
			],
			'description' => esc_html__( 'In the scrolling row. Out to the screen\'s edges: the first item starts where the page\'s box (Content Width: Boxed) starts, and the row scrolls out to the left and right edges of the screen. A container around it with Overflow: Hidden cuts it at the container.', 'refraction' ),
			'selectors_dictionary' => [ 'box' => '0', 'edges' => '1' ],
			'selectors' => [ $list => '--rf-dc-bleed: {{VALUE}};' ],
		] );

		// 0.181.0: what sticks out of an item (a badge above it, a shadow) is cut at the row, which scrolls sideways and so
		// cuts above and below too. Visible gives the row room above and below (padding taken back by a negative margin,
		// so nothing moves); Hidden cuts everything at the box, in the grid as well.
		$this->add_control( 'list_overflow', [
			'label' => esc_html__( 'Overflow', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'separator' => 'before',
			'options' => [
				'' => esc_html__( 'Default', 'refraction' ),
				'visible' => esc_html__( 'Visible', 'refraction' ),
				'hidden' => esc_html__( 'Hidden', 'refraction' ),
			],
			'description' => esc_html__( 'Visible: what sticks out of the items above or below them (a badge, a shadow) shows instead of being cut. Hidden: everything past the box is cut.', 'refraction' ),
			'selectors_dictionary' => [ 'hidden' => 'clip-path: inset(0);' ],
			'selectors' => [ $list => '{{VALUE}}' ],
		] );

		$this->add_responsive_control( 'list_overflow_room', [
			'label' => esc_html__( 'Room Above And Below (px)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 200 ] ],
			'default' => [ 'unit' => 'px', 'size' => 40 ],
			'description' => esc_html__( 'How far things may stick out above and below the items and still show.', 'refraction' ),
			'selectors' => [ $list => '--rf-dc-ot: {{SIZE}}px;' ],
			'condition' => [ 'list_overflow' => 'visible' ],
		] );

		$this->add_responsive_control( 'edge', [
			'type' => Controls_Manager::HIDDEN,
			'selectors' => [ $list => '--rf-dc-edge: {{SIZE}}{{UNIT}};' ],
		] );

		$this->end_controls_section();

		// ------------------------------------------------ Slide controls (0.174.0)
		$this->register_slide_controls();

		// ------------------------------------------------ Entrance (0.121.0)
		// Style tab, at the top of the element's one Reveal animation section in the panel (0.152.0).
		$this->start_controls_section( 'section_entrance', [ 'label' => esc_html__( 'Reveal animation', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE, 'rf_reveal_part' => true ] );

		$js = [ 'frontend_available' => true, 'render_type' => 'none' ];

		$this->add_control( 'entrance', $js + [
			'label' => esc_html__( 'Animation', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'None', 'refraction' ),
				'fade-up' => esc_html__( 'Fade in up', 'refraction' ),
				'fade-down' => esc_html__( 'Fade in down', 'refraction' ),
				'fade-left' => esc_html__( 'Fade in from the right', 'refraction' ),
				'fade-right' => esc_html__( 'Fade in from the left', 'refraction' ),
				'fade' => esc_html__( 'Fade in', 'refraction' ),
				'zoom-in' => esc_html__( 'Zoom in', 'refraction' ),
				'zoom-out' => esc_html__( 'Zoom out', 'refraction' ),
				'blur' => esc_html__( 'Come into focus (blur)', 'refraction' ),
				'flip-up' => esc_html__( 'Flip up', 'refraction' ),
				'rise' => esc_html__( 'Rise and turn', 'refraction' ),
			],
			'description' => esc_html__( 'When the list comes into view, the items appear one after another, in sync.', 'refraction' ),
		] );

		$on = [ 'entrance!' => '' ];

		$this->add_control( 'entrance_parts', $js + [
			'label' => esc_html__( 'What appears', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'cascade',
			'options' => [
				'cascade' => esc_html__( 'Each item, then the widgets inside it', 'refraction' ),
				'items' => esc_html__( 'Each item as a whole', 'refraction' ),
				'widgets' => esc_html__( 'Only the widgets inside, item by item', 'refraction' ),
			],
			'condition' => $on,
		] );

		$this->add_control( 'entrance_item_gap', $js + [
			'label' => esc_html__( 'Time between items (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 2000,
			'step' => 10,
			'default' => 120,
			'condition' => $on,
		] );

		$this->add_control( 'entrance_inner_gap', $js + [
			'label' => esc_html__( 'Time between the widgets in an item (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 2000,
			'step' => 10,
			'default' => 80,
			'condition' => $on + [ 'entrance_parts!' => 'items' ],
		] );

		$this->add_control( 'entrance_duration', $js + [
			'label' => esc_html__( 'Duration (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 100,
			'max' => 3000,
			'step' => 50,
			'default' => 700,
			'condition' => $on,
		] );

		$this->add_control( 'entrance_distance', $js + [
			'label' => esc_html__( 'Distance (px)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 300,
			'default' => 40,
			'condition' => $on + [ 'entrance' => [ 'fade-up', 'fade-down', 'fade-left', 'fade-right', 'rise' ] ],
		] );

		$this->add_control( 'entrance_easing', $js + [
			'label' => esc_html__( 'Easing', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'glide',
			'options' => Motion_Easings::options(),
			'condition' => $on,
		] );

		$this->add_control( 'entrance_repeat', $js + [
			'label' => esc_html__( 'Play every time it comes into view', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Off: only the first time. In Edit Mode it plays when a setting here changes.', 'refraction' ),
			'condition' => $on,
		] );

		$this->end_controls_section();
	}

	// ---------------------------------------------------------------- slide controls (0.174.0)

	/**
	 * Slide controls (0.174.0): Previous, Play / Pause and Next buttons and a count ("02/10"), shown where the row
	 * scrolls sideways. Inside the widget's box at one of nine places, or outside it, above or below the row.
	 */
	private function register_slide_controls(): void {
		$sc = '{{WRAPPER}} .rf-dc-sc';
		$on = [ 'sc_show' => 'yes' ];

		$this->start_controls_section( 'section_slide_controls', [ 'label' => esc_html__( 'Slide controls', 'refraction' ) ] );

		$this->add_control( 'sc_show', [
			'label' => esc_html__( 'Slide controls', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'frontend_available' => true,
			'description' => esc_html__( 'Previous, Play / Pause and Next buttons and a count. They show where the row scrolls sideways (Layout) and there is more to see.', 'refraction' ),
		] );

		$this->add_control( 'sc_arrows', [
			'label' => esc_html__( 'Previous and Next', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'condition' => $on,
		] );

		$this->add_control( 'sc_play', [
			'label' => esc_html__( 'Play / Pause (in the middle)', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'condition' => $on,
		] );

		$this->add_control( 'sc_counter', [
			'label' => esc_html__( 'Count (02/10)', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'condition' => $on,
		] );

		$this->add_control( 'sc_counter_at', [
			'label' => esc_html__( 'Count', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'below',
			'options' => [
				'below' => esc_html__( 'Under the buttons', 'refraction' ),
				'above' => esc_html__( 'Above the buttons', 'refraction' ),
				'after' => esc_html__( 'After the buttons', 'refraction' ),
				'before' => esc_html__( 'Before the buttons', 'refraction' ),
			],
			'selectors_dictionary' => [
				'below' => 'flex-direction: column;',
				'above' => 'flex-direction: column-reverse;',
				'after' => 'flex-direction: row;',
				'before' => 'flex-direction: row-reverse;',
			],
			'selectors' => [ $sc => '{{VALUE}}' ],
			'condition' => $on + [ 'sc_counter' => 'yes' ],
		] );

		$this->add_control( 'sc_pad', [
			'label' => esc_html__( 'Two-digit numbers (02 not 2)', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'frontend_available' => true,
			'condition' => $on + [ 'sc_counter' => 'yes' ],
		] );

		// Where: inside the widget's box (nine places) or outside it, above or below the row (left, center, right).
		$this->add_responsive_control( 'sc_place', [
			'label' => esc_html__( 'Place', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'inside',
			'mobile_default' => 'bottom',
			'separator' => 'before',
			'options' => [
				'inside' => esc_html__( 'Inside the container', 'refraction' ),
				'top' => esc_html__( 'Outside: top of the container', 'refraction' ),
				'bottom' => esc_html__( 'Outside: bottom of the container', 'refraction' ),
			],
			'selectors_dictionary' => [
				'inside' => 'position: absolute; top: var(--rf-sc-t); right: var(--rf-sc-r); bottom: var(--rf-sc-b); left: var(--rf-sc-l); translate: var(--rf-sc-tx) var(--rf-sc-ty); order: 1; align-self: auto; margin: 0;',
				'top' => 'position: relative; inset: auto; translate: none; order: -1; align-self: var(--rf-sc-align, flex-end); margin: 0 0 var(--rf-sc-space, 16px);',
				'bottom' => 'position: relative; inset: auto; translate: none; order: 1; align-self: var(--rf-sc-align, flex-end); margin: var(--rf-sc-space, 16px) 0 0;',
			],
			'selectors' => [ $sc => '{{VALUE}}' ],
			'condition' => $on,
		] );

		$at = static function ( string $v, string $h ): string {
			$x = [ 'left' => [ 'var(--rf-sc-x, 16px)', 'auto', '0%' ], 'center' => [ '50%', 'auto', '-50%' ], 'right' => [ 'auto', 'var(--rf-sc-x, 16px)', '0%' ] ][ $h ];
			$y = [ 'top' => [ 'var(--rf-sc-y, 16px)', 'auto', '0%' ], 'center' => [ '50%', 'auto', '-50%' ], 'bottom' => [ 'auto', 'var(--rf-sc-y, 16px)', '0%' ] ][ $v ];

			return "--rf-sc-l: {$x[0]}; --rf-sc-r: {$x[1]}; --rf-sc-tx: {$x[2]}; --rf-sc-t: {$y[0]}; --rf-sc-b: {$y[1]}; --rf-sc-ty: {$y[2]};";
		};
		$places = [];
		$dictionary = [];

		foreach ( [ 'top', 'center', 'bottom' ] as $v ) {
			foreach ( [ 'left', 'center', 'right' ] as $h ) {
				$key = $h . '-' . $v;
				$places[ $key ] = [
					'left' => [ 'top' => __( 'Left, top', 'refraction' ), 'center' => __( 'Left, middle', 'refraction' ), 'bottom' => __( 'Left, bottom', 'refraction' ) ],
					'center' => [ 'top' => __( 'Center, top', 'refraction' ), 'center' => __( 'Center, middle', 'refraction' ), 'bottom' => __( 'Center, bottom', 'refraction' ) ],
					'right' => [ 'top' => __( 'Right, top', 'refraction' ), 'center' => __( 'Right, middle', 'refraction' ), 'bottom' => __( 'Right, bottom', 'refraction' ) ],
				][ $h ][ $v ];
				$dictionary[ $key ] = $at( $v, $h );
			}
		}

		$this->add_responsive_control( 'sc_inside', [
			'label' => esc_html__( 'Inside at', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'right-center',
			'options' => $places,
			'description' => esc_html__( 'With Place: Inside the container. Laid over the items.', 'refraction' ),
			'selectors_dictionary' => $dictionary,
			'selectors' => [ $sc => '{{VALUE}}' ],
			'condition' => $on,
		] );

		$this->add_responsive_control( 'sc_align', [
			'label' => esc_html__( 'Outside at', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'left' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
				'right' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
			],
			'default' => 'right',
			'mobile_default' => 'center',
			'description' => esc_html__( 'With Place: Outside, top or bottom.', 'refraction' ),
			'selectors_dictionary' => [ 'left' => 'flex-start', 'center' => 'center', 'right' => 'flex-end' ],
			'selectors' => [ $sc => '--rf-sc-align: {{VALUE}};' ],
			'condition' => $on,
		] );

		$this->add_responsive_control( 'sc_offset_x', [
			'label' => esc_html__( 'Inside: space from the side', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => -100, 'max' => 200 ] ],
			'selectors' => [ $sc => '--rf-sc-x: {{SIZE}}{{UNIT}};' ],
			'condition' => $on,
		] );

		$this->add_responsive_control( 'sc_offset_y', [
			'label' => esc_html__( 'Inside: space from the top or bottom', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => -100, 'max' => 200 ] ],
			'selectors' => [ $sc => '--rf-sc-y: {{SIZE}}{{UNIT}};' ],
			'condition' => $on,
		] );

		$this->add_responsive_control( 'sc_space', [
			'label' => esc_html__( 'Outside: space from the row', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 100 ] ],
			'selectors' => [ $sc => '--rf-sc-space: {{SIZE}}{{UNIT}};' ],
			'condition' => $on,
		] );

		// Playing on its own.
		$js = [ 'frontend_available' => true, 'render_type' => 'none' ];

		$this->add_control( 'sc_autoplay', $js + [
			'label' => esc_html__( 'Play when the page opens', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'separator' => 'before',
			'description' => esc_html__( 'Moves to the next item on its own until Pause is pressed. Plays in Edit Mode too. Not for visitors who asked for less motion (a device set to reduce motion).', 'refraction' ),
			'condition' => $on,
		] );

		$this->add_control( 'sc_interval', $js + [
			'label' => esc_html__( 'Time on each item (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1000,
			'max' => 20000,
			'step' => 100,
			'default' => 4000,
			'condition' => $on,
		] );

		$this->add_control( 'sc_pause_hover', $js + [
			'label' => esc_html__( 'Wait while the mouse is over it', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'condition' => $on,
		] );

		$this->add_control( 'sc_loop', $js + [
			'label' => esc_html__( 'After the last item, back to the first', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Off: Next stops at the end and Previous at the start.', 'refraction' ),
			'condition' => $on,
		] );

		// Icons: empty, the controls' own thin line icons.
		$icons = [
			'sc_icon_prev' => esc_html__( 'Previous icon', 'refraction' ),
			'sc_icon_play' => esc_html__( 'Play icon', 'refraction' ),
			'sc_icon_pause' => esc_html__( 'Pause icon', 'refraction' ),
			'sc_icon_next' => esc_html__( 'Next icon', 'refraction' ),
		];
		$first = true;

		foreach ( $icons as $key => $label ) {
			$this->add_control( $key, [
				'label' => $label,
				'type' => Controls_Manager::ICONS,
				'skin' => 'inline',
				'label_block' => false,
				'separator' => $first ? 'before' : 'default',
				'description' => $first ? esc_html__( 'Empty: a thin line icon.', 'refraction' ) : '',
				'condition' => $on,
			] );
			$first = false;
		}

		$this->end_controls_section();

		// ------------------------------------------------ Style
		$this->start_controls_section( 'section_style_slide_controls', [
			'label' => esc_html__( 'Slide controls', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'condition' => $on,
		] );

		$btn = $sc . ' .rf-dc-sc__btn';

		$this->add_responsive_control( 'sc_size', [
			'label' => esc_html__( 'Button size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => 24, 'max' => 120 ] ],
			'selectors' => [ $sc => '--rf-sc-size: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'sc_icon_size', [
			'label' => esc_html__( 'Icon size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => 8, 'max' => 64 ] ],
			'selectors' => [ $sc => '--rf-sc-icon: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'sc_play_size', [
			'label' => esc_html__( 'Play / Pause size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => 24, 'max' => 140 ] ],
			'description' => esc_html__( 'Empty: as the others.', 'refraction' ),
			'selectors' => [ $sc => '--rf-sc-play-size: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'sc_gap', [
			'label' => esc_html__( 'Space between the buttons', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
			'selectors' => [ $sc => '--rf-sc-gap: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'sc_radius', [
			'label' => esc_html__( 'Button corners', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ], '%' => [ 'min' => 0, 'max' => 50 ] ],
			'selectors' => [ $btn => 'border-radius: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_control( 'sc_border_width', [
			'label' => esc_html__( 'Button border width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 6 ] ],
			'selectors' => [ $btn => 'border-width: {{SIZE}}{{UNIT}};' ],
		] );

		$this->start_controls_tabs( 'sc_tabs' );

		foreach ( [ 'normal' => [ esc_html__( 'Normal', 'refraction' ), $btn ], 'hover' => [ esc_html__( 'Hover', 'refraction' ), $btn . ':is(:hover, :focus-visible)' ] ] as $state => $part ) {
			$this->start_controls_tab( 'sc_tab_' . $state, [ 'label' => $part[0] ] );
			$this->add_control( 'sc_' . $state . '_color', [
				'label' => esc_html__( 'Icon color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ $part[1] => 'color: {{VALUE}};' ],
			] );
			$this->add_control( 'sc_' . $state . '_bg', [
				'label' => esc_html__( 'Background', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ $part[1] => 'background-color: {{VALUE}};' ],
			] );
			$this->add_control( 'sc_' . $state . '_border', [
				'label' => esc_html__( 'Border color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ $part[1] => 'border-color: {{VALUE}};' ],
			] );
			$this->end_controls_tab();
		}

		$this->end_controls_tabs();

		$this->add_control( 'sc_play_heading', [
			'label' => esc_html__( 'Play / Pause', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
			'description' => esc_html__( 'Empty: as the others.', 'refraction' ),
		] );
		$this->add_control( 'sc_play_color', [
			'label' => esc_html__( 'Icon color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $sc . ' .rf-dc-sc__play' => 'color: {{VALUE}};' ],
		] );
		$this->add_control( 'sc_play_bg', [
			'label' => esc_html__( 'Background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $sc . ' .rf-dc-sc__play' => 'background-color: {{VALUE}};' ],
		] );
		$this->add_control( 'sc_play_border', [
			'label' => esc_html__( 'Border color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $sc . ' .rf-dc-sc__play' => 'border-color: {{VALUE}};' ],
		] );

		$this->add_control( 'sc_off_opacity', [
			'label' => esc_html__( 'Previous or Next with nowhere to go: opacity', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 1, 'step' => 0.05 ] ],
			'selectors' => [ $sc => '--rf-sc-off: {{SIZE}};' ],
			'condition' => [ 'sc_loop!' => 'yes' ],
		] );

		$this->add_control( 'sc_count_heading', [
			'label' => esc_html__( 'Count', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
			'condition' => [ 'sc_counter' => 'yes' ],
		] );
		$this->add_group_control( Group_Control_Typography::get_type(), [
			'name' => 'sc_count_type',
			'selector' => $sc . ' .rf-dc-sc__count',
			'condition' => [ 'sc_counter' => 'yes' ],
		] );
		$this->add_control( 'sc_count_color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $sc . ' .rf-dc-sc__count' => 'color: {{VALUE}};' ],
			'condition' => [ 'sc_counter' => 'yes' ],
		] );
		$this->add_control( 'sc_now_color', [
			'label' => esc_html__( 'Current number color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $sc . ' .rf-dc-sc__now' => 'color: {{VALUE}};' ],
			'condition' => [ 'sc_counter' => 'yes' ],
		] );
		$this->add_control( 'sc_now_weight', [
			'label' => esc_html__( 'Current number weight', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [ '' => esc_html__( 'Bold', 'refraction' ), '400' => '400', '500' => '500', '600' => '600', '800' => '800', '900' => '900' ],
			'selectors' => [ $sc . ' .rf-dc-sc__now' => 'font-weight: {{VALUE}};' ],
			'condition' => [ 'sc_counter' => 'yes' ],
		] );

		$this->add_control( 'sc_box_heading', [
			'label' => esc_html__( 'Box around the controls', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
		] );
		$this->add_control( 'sc_box_bg', [
			'label' => esc_html__( 'Background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $sc => 'background-color: {{VALUE}};' ],
		] );
		$this->add_responsive_control( 'sc_box_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em', 'rem' ],
			'selectors' => [ $sc => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => 'sc_box_border', 'selector' => $sc ] );
		$this->add_responsive_control( 'sc_box_radius', [
			'label' => esc_html__( 'Corners', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%' ],
			'selectors' => [ $sc => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'sc_box_shadow', 'selector' => $sc ] );

		$this->end_controls_section();
	}

	/** A slide control's icon: the chosen one, else the built-in line icon. */
	private function sc_icon( array $s, string $name ): string {
		$icon = $s[ 'sc_icon_' . $name ] ?? [];

		if ( is_array( $icon ) && ! empty( $icon['value'] ) ) {
			return (string) Icons_Manager::try_get_icon_html( $icon, [ 'aria-hidden' => 'true' ] );
		}

		return self::SC_ICONS[ $name ];
	}

	/** The slide controls' markup (the script shows them where the row scrolls, and works them). */
	private function render_slide_controls( array $s, int $count ): void {
		if ( 'yes' !== ( $s['sc_show'] ?? '' ) ) {
			return;
		}

		$arrows = 'yes' === ( $s['sc_arrows'] ?? 'yes' );
		$play = 'yes' === ( $s['sc_play'] ?? 'yes' );
		$counter = 'yes' === ( $s['sc_counter'] ?? 'yes' );
		$pad = static function ( int $n ) use ( $s ): string {
			return 'yes' === ( $s['sc_pad'] ?? 'yes' ) ? str_pad( (string) $n, 2, '0', STR_PAD_LEFT ) : (string) $n;
		};
		?>
		<div class="rf-dc-sc" role="group" aria-label="<?php esc_attr_e( 'Slide controls', 'refraction' ); ?>">
			<?php if ( $arrows || $play ) : ?>
				<div class="rf-dc-sc__buttons">
					<?php if ( $arrows ) : ?>
						<button type="button" class="rf-dc-sc__btn rf-dc-sc__prev" aria-label="<?php esc_attr_e( 'Previous', 'refraction' ); ?>"><?php echo $this->sc_icon( $s, 'prev' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button>
					<?php endif; ?>
					<?php if ( $play ) : ?>
						<button type="button" class="rf-dc-sc__btn rf-dc-sc__play" aria-pressed="false" aria-label="<?php esc_attr_e( 'Play', 'refraction' ); ?>" data-play="<?php esc_attr_e( 'Play', 'refraction' ); ?>" data-pause="<?php esc_attr_e( 'Pause', 'refraction' ); ?>">
							<span class="rf-dc-sc__i rf-dc-sc__i--play"><?php echo $this->sc_icon( $s, 'play' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
							<span class="rf-dc-sc__i rf-dc-sc__i--pause"><?php echo $this->sc_icon( $s, 'pause' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
						</button>
					<?php endif; ?>
					<?php if ( $arrows ) : ?>
						<button type="button" class="rf-dc-sc__btn rf-dc-sc__next" aria-label="<?php esc_attr_e( 'Next', 'refraction' ); ?>"><?php echo $this->sc_icon( $s, 'next' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button>
					<?php endif; ?>
				</div>
			<?php endif; ?>
			<?php if ( $counter ) : ?>
				<div class="rf-dc-sc__count"><span class="rf-dc-sc__now"><?php echo esc_html( $pad( 1 ) ); ?></span><span class="rf-dc-sc__sep">/</span><span class="rf-dc-sc__all"><?php echo esc_html( $pad( $count ) ); ?></span></div>
			<?php endif; ?>
		</div>
		<?php
	}

	// ---------------------------------------------------------------- output

	protected function render() {
		$children = $this->get_children();
		?>
		<div class="rf-dc-frame">
			<div class="rf-dc">
				<?php foreach ( $children as $child ) {
					$child->print_element();
				} ?>
			</div>
			<?php $this->render_slide_controls( $this->get_settings_for_display(), count( $children ) ); ?>
		</div>
		<?php
	}

	protected function content_template() {
		?>
		<#
		const scIcon = ( name, fallback ) => {
			const chosen = settings[ 'sc_icon_' + name ];
			const icon = chosen && chosen.value ? refraction.helpers.renderIcon( view, chosen, { 'aria-hidden': true }, 'i', 'object' ) : null;
			return icon && icon.rendered ? icon.value : fallback;
		};
		const scPad = ( n ) => ( 'yes' === settings.sc_pad ? String( n ).padStart( 2, '0' ) : String( n ) );
		const scCount = ( settings.items || [] ).length;
		#>
		<div class="rf-dc-frame">
			<div class="rf-dc"></div>
			<# if ( 'yes' === settings.sc_show ) { #>
				<div class="rf-dc-sc" role="group" aria-label="<?php esc_attr_e( 'Slide controls', 'refraction' ); ?>">
					<# if ( 'yes' === settings.sc_arrows || 'yes' === settings.sc_play ) { #>
						<div class="rf-dc-sc__buttons">
							<# if ( 'yes' === settings.sc_arrows ) { #>
								<button type="button" class="rf-dc-sc__btn rf-dc-sc__prev" aria-label="<?php esc_attr_e( 'Previous', 'refraction' ); ?>">{{{ scIcon( 'prev', <?php echo wp_json_encode( self::SC_ICONS['prev'] ); ?> ) }}}</button>
							<# } #>
							<# if ( 'yes' === settings.sc_play ) { #>
								<button type="button" class="rf-dc-sc__btn rf-dc-sc__play" aria-pressed="false" aria-label="<?php esc_attr_e( 'Play', 'refraction' ); ?>" data-play="<?php esc_attr_e( 'Play', 'refraction' ); ?>" data-pause="<?php esc_attr_e( 'Pause', 'refraction' ); ?>">
									<span class="rf-dc-sc__i rf-dc-sc__i--play">{{{ scIcon( 'play', <?php echo wp_json_encode( self::SC_ICONS['play'] ); ?> ) }}}</span>
									<span class="rf-dc-sc__i rf-dc-sc__i--pause">{{{ scIcon( 'pause', <?php echo wp_json_encode( self::SC_ICONS['pause'] ); ?> ) }}}</span>
								</button>
							<# } #>
							<# if ( 'yes' === settings.sc_arrows ) { #>
								<button type="button" class="rf-dc-sc__btn rf-dc-sc__next" aria-label="<?php esc_attr_e( 'Next', 'refraction' ); ?>">{{{ scIcon( 'next', <?php echo wp_json_encode( self::SC_ICONS['next'] ); ?> ) }}}</button>
							<# } #>
						</div>
					<# } #>
					<# if ( 'yes' === settings.sc_counter ) { #>
						<div class="rf-dc-sc__count"><span class="rf-dc-sc__now">{{ scPad( 1 ) }}</span><span class="rf-dc-sc__sep">/</span><span class="rf-dc-sc__all">{{ scPad( scCount ) }}</span></div>
					<# } #>
				</div>
			<# } #>
		</div>
		<?php
	}
}

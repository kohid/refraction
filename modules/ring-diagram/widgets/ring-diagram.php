<?php
namespace Refraction\Modules\RingDiagram\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Typography;
use Refraction\Icons_Manager;
use Refraction\Modules\NestedElements\Base\Widget_Nested_Base;
use Refraction\Modules\NestedElements\Controls\Control_Nested_Repeater;
use Refraction\Modules\ProWidgets\Module as ProWidgets;
use Refraction\Repeater;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Ring Diagram: a hub in the middle and points around a ring. The hub and every point are containers (any widgets).
 *
 * - Layout (a class on the widget): Cards, the points as cards floating around a ring cut into one arc per point,
 *   in the point's colour (reference: a green "top five" figure); or Markers, a thin ring with an icon on it for each
 *   point and its text outside, aligned away from the hub (reference: a blue "five problems" figure).
 * - Arrangement, per screen size: Around the ring, or a List under the hub (the default on phones: cards in a column
 *   with their colour at the side, markers down a line).
 * - The places come from CSS (cos() and sin() of each point's angle), so the editor shows them as the site does.
 *
 * Markup: .rf-rd > .rf-rd__stage > svg.rf-rd__ring, then one slot per row in the list order: the hub
 * (.rf-rd__hub.rf-rd__slot) or a point (.rf-rd__point > .rf-rd__node + .rf-rd__body.rf-rd__slot). Script:
 * assets/js/frontend/handlers/ring-diagram.js (the shared animejs): drawing in, and a point's arc lighting up on hover.
 */
class Ring_Diagram extends Widget_Nested_Base {

	/** The points' colours when a point has none of its own, in turn. */
	const PALETTE = [ '#8FD18A', '#C9DD7A', '#5FB87A', '#E2E58C', '#A7C957', '#6FC3A0' ];

	public function get_name() {
		return 'refraction-ring-diagram';
	}

	public function get_title() {
		return esc_html__( 'Ring Diagram', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-counter-circle';
	}

	public function get_categories() {
		return [ ProWidgets::CATEGORY ];
	}

	public function get_keywords() {
		return [ 'ring', 'circle', 'diagram', 'hub', 'orbit', 'radial', 'infographic', 'points', 'cards', 'nested', 'container' ];
	}

	public function get_style_depends(): array {
		return [ 'widget-ring-diagram' ];
	}

	/** The shared animejs, loaded before the handler runs. */
	public function get_script_depends(): array {
		return [ 'refraction-anime' ];
	}

	protected function get_html_wrapper_class() {
		return 'refraction-widget-ring-diagram';
	}

	private static function widget( string $type, array $settings ): array {
		return [ 'elType' => 'widget', 'widgetType' => $type, 'settings' => $settings, 'elements' => [] ];
	}

	private static function box( string $title, array $elements, array $settings = [] ): array {
		return [
			'elType' => 'container',
			'settings' => array_merge( [
				'_title' => $title,
				'content_width' => 'full',
				'flex_gap' => [ 'unit' => 'px', 'size' => 4, 'column' => '4', 'row' => '4', 'isLinked' => true ],
				'padding' => [ 'unit' => 'px', 'top' => '0', 'right' => '0', 'bottom' => '0', 'left' => '0', 'isLinked' => true ],
			], $settings ),
			'elements' => $elements,
		];
	}

	/** A point's container: a name, a figure and a line, to edit or replace. */
	private static function point_container( int $index ): array {
		return self::box(
			/* translators: %d: Point number. */
			sprintf( __( 'Point #%d', 'refraction' ), $index ),
			[
				/* translators: %d: Point number. */
				self::widget( 'heading', [ 'title' => sprintf( esc_html__( 'Point %d', 'refraction' ), $index ), 'header_size' => 'h4', 'typography_typography' => 'custom', 'typography_font_size' => [ 'unit' => 'px', 'size' => 17 ], 'typography_font_weight' => '600' ] ),
				self::widget( 'text-editor', [ 'editor' => '<p>' . esc_html__( 'A line about this point. Drop any widget here.', 'refraction' ) . '</p>' ] ),
			]
		);
	}

	protected function get_default_children_elements() {
		$hub = self::box( __( 'Hub', 'refraction' ), [
			self::widget( 'heading', [ 'title' => '5', 'header_size' => 'p', 'align' => 'center', 'typography_typography' => 'custom', 'typography_font_size' => [ 'unit' => 'px', 'size' => 84 ], 'typography_font_size_mobile' => [ 'unit' => 'px', 'size' => 60 ], 'typography_font_weight' => '600', 'typography_line_height' => [ 'unit' => 'em', 'size' => 1 ] ] ),
			self::widget( 'heading', [ 'title' => esc_html__( 'Points around it', 'refraction' ), 'header_size' => 'p', 'align' => 'center', 'typography_typography' => 'custom', 'typography_font_size' => [ 'unit' => 'px', 'size' => 15 ] ] ),
		], [ 'flex_justify_content' => 'center', 'flex_align_items' => 'center' ] );

		return array_merge( [ $hub ], array_map( [ __CLASS__, 'point_container' ], [ 1, 2, 3, 4, 5 ] ) );
	}

	protected function get_default_repeater_title_setting_key() {
		return 'item_title';
	}

	protected function get_default_children_title() {
		/* translators: %d: Point number. */
		return esc_html__( 'Point #%d', 'refraction' );
	}

	/** One slot per row: the hub, or a point's body. */
	protected function get_default_children_container_placeholder_selector() {
		return '.rf-rd__slot';
	}

	/** A new point starts like the first ones (a name and a line). */
	protected function new_items_like_defaults(): bool {
		return true;
	}

	/** What a new point copies: a point, never the hub. */
	protected function get_new_item_elements(): array {
		return [ self::point_container( 1 ) ];
	}

	// ---------------------------------------------------------------- controls

	protected function register_controls() {
		$this->register_items_controls();
		$this->register_layout_controls();
		$this->register_ring_style_controls();
		$this->register_hub_style_controls();
		$this->register_points_style_controls();
		$this->register_reveal_controls();
	}

	private function register_items_controls(): void {
		$this->start_controls_section( 'section_items', [ 'label' => esc_html__( 'Hub and points', 'refraction' ) ] );

		$repeater = new Repeater();

		$repeater->add_control( 'item_title', [
			'label' => esc_html__( 'Name', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Point', 'refraction' ),
			'label_block' => true,
			'description' => esc_html__( 'For the panel and Structure. What it shows is its container under this widget: drop any widgets in it.', 'refraction' ),
		] );

		// '' a point, 'hub' the middle (the first row of a new widget).
		$repeater->add_control( 'role', [
			'type' => Controls_Manager::HIDDEN,
			'default' => '',
		] );

		$repeater->add_control( 'color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Its arc of the ring, its marker and its side line in the list. Empty: greens in turn.', 'refraction' ),
			'condition' => [ 'role' => '' ],
		] );

		$repeater->add_control( 'icon', [
			'label' => esc_html__( 'Marker icon', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'description' => esc_html__( 'On the ring, in the Markers layout.', 'refraction' ),
			'condition' => [ 'role' => '' ],
		] );

		$this->add_control( 'items', [
			'label' => esc_html__( 'Hub and points', 'refraction' ),
			'type' => Control_Nested_Repeater::CONTROL_TYPE,
			'fields' => $repeater->get_controls(),
			'default' => [
				[ 'item_title' => esc_html__( 'Hub', 'refraction' ), 'role' => 'hub' ],
				[ 'item_title' => esc_html__( 'Point #1', 'refraction' ), 'icon' => [ 'value' => 'fas fa-leaf', 'library' => 'fa-solid' ] ],
				[ 'item_title' => esc_html__( 'Point #2', 'refraction' ), 'icon' => [ 'value' => 'fas fa-flag', 'library' => 'fa-solid' ] ],
				[ 'item_title' => esc_html__( 'Point #3', 'refraction' ), 'icon' => [ 'value' => 'fas fa-chart-bar', 'library' => 'fa-solid' ] ],
				[ 'item_title' => esc_html__( 'Point #4', 'refraction' ), 'icon' => [ 'value' => 'fas fa-arrow-up', 'library' => 'fa-solid' ] ],
				[ 'item_title' => esc_html__( 'Point #5', 'refraction' ), 'icon' => [ 'value' => 'fas fa-project-diagram', 'library' => 'fa-solid' ] ],
			],
			'title_field' => '{{{ item_title }}}',
			'button_text' => esc_html__( 'Add point', 'refraction' ),
		] );

		$this->add_control( 'hub_image', [
			'label' => esc_html__( 'Hub picture', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'description' => esc_html__( 'Fills the round hub, under its container. Empty: the hub color.', 'refraction' ),
			'separator' => 'before',
		] );

		$this->add_control( 'hub_alt', [
			'label' => esc_html__( 'Picture description', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'condition' => [ 'hub_image[url]!' => '' ],
		] );

		$this->end_controls_section();
	}

	private function register_layout_controls(): void {
		$this->start_controls_section( 'section_layout', [ 'label' => esc_html__( 'Layout', 'refraction' ) ] );

		$this->add_control( 'layout', [
			'label' => esc_html__( 'Layout', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'cards',
			'options' => [
				'cards' => esc_html__( 'Cards around a ring cut into arcs', 'refraction' ),
				'markers' => esc_html__( 'Markers on a thin ring, the text outside', 'refraction' ),
			],
			'prefix_class' => 'rf-rd-layout-',
			'render_type' => 'template',
		] );

		// Around the ring or a list, per screen size. Every value is a set of variables (see frontend.scss): "initial"
		// puts back the ring's own value, so a larger screen's list does not stay on a smaller screen that is around.
		$this->add_responsive_control( 'arrange', [
			'label' => esc_html__( 'Arrangement', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'ring',
			'tablet_default' => 'ring',
			'mobile_default' => 'list',
			'options' => [
				'ring' => esc_html__( 'Around the ring', 'refraction' ),
				'list' => esc_html__( 'A list under the hub', 'refraction' ),
			],
			'selectors_dictionary' => [
				'ring' => '--rf-rd-list: initial; --rf-rd-pos: initial; --rf-rd-x: initial; --rf-rd-y: initial; --rf-rd-tr: initial; --rf-rd-stage-d: initial; --rf-rd-stage-h: initial; --rf-rd-ring-d: initial; --rf-rd-body-pos: initial; --rf-rd-body-w: initial; --rf-rd-point-d: initial; --rf-rd-point-w: initial; --rf-rd-side: initial; --rf-rd-accent: initial; --rf-rd-line-d: initial; --rf-rd-hub-m: initial;',
				'list' => '--rf-rd-list: 1; --rf-rd-pos: relative; --rf-rd-x: auto; --rf-rd-y: auto; --rf-rd-tr: none; --rf-rd-stage-d: flex; --rf-rd-stage-h: auto; --rf-rd-ring-d: none; --rf-rd-body-pos: static; --rf-rd-body-w: auto; --rf-rd-point-d: flex; --rf-rd-point-w: 100%; --rf-rd-side: left; --rf-rd-accent: 4px; --rf-rd-line-d: block; --rf-rd-hub-m: 0 auto 12px;',
			],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '{{VALUE}}' ],
			'description' => esc_html__( 'On phones a list reads best: the hub on top, the points under it.', 'refraction' ),
		] );

		$this->add_control( 'start', [
			'label' => esc_html__( 'First point at (degrees)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => -360,
			'max' => 360,
			'step' => 5,
			'placeholder' => '-110',
			'description' => esc_html__( '0 is on the right, 90 at the bottom, -90 at the top; the others follow clockwise.', 'refraction' ),
			'separator' => 'before',
			'render_type' => 'template',
		] );

		$this->add_control( 'span', [
			'label' => esc_html__( 'Spread over (degrees)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 60, 'max' => 360, 'step' => 5 ] ],
			'description' => esc_html__( '360: all around. Less: an open ring, the first and last points at its ends. Empty: all around for cards, an open ring for markers.', 'refraction' ),
			'render_type' => 'template',
		] );

		$this->end_controls_section();
	}

	private function register_ring_style_controls(): void {
		$this->start_controls_section( 'section_style_ring', [ 'label' => esc_html__( 'Ring', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_responsive_control( 'ring_size', [
			'label' => esc_html__( 'Ring size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'vw' ],
			'range' => [ 'px' => [ 'min' => 160, 'max' => 900 ], 'vw' => [ 'min' => 20, 'max' => 90 ] ],
			'default' => [ 'unit' => 'px', 'size' => 440 ],
			'tablet_default' => [ 'unit' => 'px', 'size' => 340 ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-ring: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'stage_height', [
			'label' => esc_html__( 'Height', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'vh' ],
			'range' => [ 'px' => [ 'min' => 240, 'max' => 1400 ], 'vh' => [ 'min' => 20, 'max' => 120 ] ],
			'default' => [ 'unit' => 'px', 'size' => 720 ],
			'tablet_default' => [ 'unit' => 'px', 'size' => 600 ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-h: {{SIZE}}{{UNIT}};' ],
			'description' => esc_html__( 'Around the ring: room for the ring and the points around it. A list takes the height it needs.', 'refraction' ),
		] );

		$this->add_control( 'ring_width', [
			'label' => esc_html__( 'Ring width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-ring-w: {{SIZE}}px;' ],
			'description' => esc_html__( 'Empty: 9 px for cards, 2 px for markers.', 'refraction' ),
		] );

		$this->add_control( 'ring_gap', [
			'label' => esc_html__( 'Gap between arcs (degrees)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 20 ] ],
			'default' => [ 'size' => 3 ],
			'condition' => [ 'layout' => 'cards' ],
			'render_type' => 'template',
		] );

		$this->add_control( 'ring_color', [
			'label' => esc_html__( 'Ring color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-ring-c: {{VALUE}};' ],
			'description' => esc_html__( 'Markers: the ring. Cards: under the arcs, seen in their gaps.', 'refraction' ),
		] );

		$this->add_control( 'inner_line', [
			'label' => esc_html__( 'Thin line inside the ring', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'prefix_class' => 'rf-rd-inner-',
			'render_type' => 'ui',
		] );

		$this->add_control( 'inner_color', [
			'label' => esc_html__( 'Its color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-inner-c: {{VALUE}};' ],
			'condition' => [ 'inner_line' => 'yes' ],
		] );

		$this->end_controls_section();
	}

	private function register_hub_style_controls(): void {
		$this->start_controls_section( 'section_style_hub', [ 'label' => esc_html__( 'Hub', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_responsive_control( 'hub_size', [
			'label' => esc_html__( 'Size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'vw' ],
			'range' => [ 'px' => [ 'min' => 80, 'max' => 700 ], 'vw' => [ 'min' => 20, 'max' => 90 ] ],
			'default' => [ 'unit' => 'px', 'size' => 300 ],
			'tablet_default' => [ 'unit' => 'px', 'size' => 230 ],
			'mobile_default' => [ 'unit' => 'px', 'size' => 220 ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-hub: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_control( 'hub_color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-hub-c: {{VALUE}};' ],
		] );

		$this->add_control( 'hub_color_2', [
			'label' => esc_html__( 'Second color (a gradient)', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-hub-c2: {{VALUE}};' ],
		] );

		$this->add_control( 'hub_text', [
			'label' => esc_html__( 'Text color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'default' => '#FFFFFF',
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-hub-text: {{VALUE}};' ],
			'description' => esc_html__( 'For headings and text in the hub that keep the site\'s colors.', 'refraction' ),
		] );

		$this->add_control( 'hub_halo', [
			'label' => esc_html__( 'Halo', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
			'default' => [ 'size' => 14 ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-halo: {{SIZE}}px;' ],
			'description' => esc_html__( 'A soft ring of light around the hub.', 'refraction' ),
		] );

		$this->add_control( 'hub_halo_color', [
			'label' => esc_html__( 'Halo color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-halo-c: {{VALUE}};' ],
		] );

		$this->end_controls_section();
	}

	private function register_points_style_controls(): void {
		$this->start_controls_section( 'section_style_points', [ 'label' => esc_html__( 'Points', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_responsive_control( 'point_width', [
			'label' => esc_html__( 'Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%' ],
			'range' => [ 'px' => [ 'min' => 120, 'max' => 520 ], '%' => [ 'min' => 10, 'max' => 60 ] ],
			'default' => [ 'unit' => 'px', 'size' => 270 ],
			'tablet_default' => [ 'unit' => 'px', 'size' => 200 ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-w: {{SIZE}}{{UNIT}};' ],
			'description' => esc_html__( 'Around the ring. In a list the points take the whole width.', 'refraction' ),
		] );

		$this->add_control( 'card_out', [
			'label' => esc_html__( 'Cards stand out of the ring (%)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 100 ] ],
			'default' => [ 'size' => 55 ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-out: calc({{SIZE}} / 100);' ],
			'description' => esc_html__( '0: centred on the ring. 100: just outside it.', 'refraction' ),
			'condition' => [ 'layout' => 'cards' ],
		] );

		$this->add_control( 'card_bg', [
			'label' => esc_html__( 'Card background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-card: {{VALUE}};' ],
			'condition' => [ 'layout' => 'cards' ],
			'separator' => 'before',
		] );

		$this->add_control( 'card_glass', [
			'label' => esc_html__( 'Frosted glass', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Blurs what is behind the card. Best with a see-through card background.', 'refraction' ),
			'prefix_class' => 'rf-rd-glass-',
			'render_type' => 'ui',
			'condition' => [ 'layout' => 'cards' ],
		] );

		$this->add_control( 'card_border', [
			'label' => esc_html__( 'Card border', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-card-border: {{VALUE}};' ],
			'condition' => [ 'layout' => 'cards' ],
		] );

		$this->add_control( 'card_radius', [
			'label' => esc_html__( 'Card corners', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'default' => [ 'size' => 16 ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-radius: {{SIZE}}px;' ],
			'condition' => [ 'layout' => 'cards' ],
		] );

		$this->add_responsive_control( 'card_padding', [
			'label' => esc_html__( 'Card padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'default' => [ 'unit' => 'px', 'top' => '18', 'right' => '20', 'bottom' => '18', 'left' => '20', 'isLinked' => false ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-pad: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
			'condition' => [ 'layout' => 'cards' ],
		] );

		$this->add_control( 'card_shadow', [
			'label' => esc_html__( 'Card shadow', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
			'default' => [ 'size' => 24 ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-shadow: {{SIZE}}px;' ],
			'condition' => [ 'layout' => 'cards' ],
		] );

		$this->add_control( 'node_size', [
			'label' => esc_html__( 'Marker size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 20, 'max' => 120 ] ],
			'default' => [ 'size' => 56 ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-node: {{SIZE}}px;' ],
			'condition' => [ 'layout' => 'markers' ],
			'separator' => 'before',
		] );

		$this->add_control( 'node_bg', [
			'label' => esc_html__( 'Marker background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-node-bg: {{VALUE}};' ],
			'condition' => [ 'layout' => 'markers' ],
		] );

		$this->add_control( 'node_icon_color', [
			'label' => esc_html__( 'Marker icon color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-node-icon: {{VALUE}};' ],
			'description' => esc_html__( 'Empty: the point\'s color.', 'refraction' ),
			'condition' => [ 'layout' => 'markers' ],
		] );

		$this->add_control( 'node_gap', [
			'label' => esc_html__( 'Space to the text', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ] ],
			'default' => [ 'size' => 18 ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-gap: {{SIZE}}px;' ],
			'condition' => [ 'layout' => 'markers' ],
		] );

		$this->add_control( 'hover_light', [
			'label' => esc_html__( 'Pointing at a point lights its arc', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'frontend_available' => true,
			'render_type' => 'none',
			'separator' => 'before',
		] );

		$this->end_controls_section();
	}

	/** The entrance, at the top of Style > Reveal animation (rf_reveal_part, docs/refraction/settings-tabs.md). */
	private function register_reveal_controls(): void {
		$this->start_controls_section( 'section_intro', [
			'label' => esc_html__( 'Reveal animation', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'rf_reveal_part' => true,
		] );

		$js = [ 'frontend_available' => true, 'render_type' => 'none' ];

		$this->add_control( 'intro', $js + [
			'label' => esc_html__( 'When it comes into view', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'draw',
			'options' => [
				'none' => esc_html__( 'Already drawn', 'refraction' ),
				'draw' => esc_html__( 'The ring draws itself, then the points come in one by one', 'refraction' ),
				'grow' => esc_html__( 'Everything grows out of the hub', 'refraction' ),
			],
			'description' => esc_html__( 'Not for visitors who ask for less motion.', 'refraction' ),
		] );

		$this->add_control( 'intro_repeat', $js + [
			'label' => esc_html__( 'Play', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'once',
			'options' => [
				'once' => esc_html__( 'Only the first time', 'refraction' ),
				'every' => esc_html__( 'Every time it comes into view', 'refraction' ),
			],
			'condition' => [ 'intro!' => 'none' ],
		] );

		$this->add_control( 'intro_duration', $js + [
			'label' => esc_html__( 'Duration (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 400,
			'max' => 5000,
			'step' => 100,
			'default' => 1400,
			'condition' => [ 'intro!' => 'none' ],
		] );

		$this->end_controls_section();
	}

	// ---------------------------------------------------------------- geometry

	/**
	 * Every point's angle, and the ring's arcs, for the settings (the same in content_template()).
	 *
	 * @param array $settings Widget settings.
	 * @param int   $count    How many points.
	 * @return array{angles: float[], arcs: array[], ring: array|null}
	 */
	public static function geometry( array $settings, int $count ): array {
		$markers = 'markers' === ( $settings['layout'] ?? 'cards' );
		$start = is_numeric( $settings['start'] ?? '' ) ? (float) $settings['start'] : ( $markers ? -35.0 : -110.0 );
		$span_raw = $settings['span']['size'] ?? '';
		$span = is_numeric( $span_raw ) ? max( 60.0, min( 360.0, (float) $span_raw ) ) : ( $markers ? 250.0 : 360.0 );
		$full = $span >= 359.5;
		$step = $count > 0 ? ( $full ? 360.0 / $count : ( $count > 1 ? $span / ( $count - 1 ) : 0.0 ) ) : 0.0;
		$gap = max( 0.0, min( 20.0, (float) ( $settings['ring_gap']['size'] ?? 3 ) ) );
		$angles = [];
		$arcs = [];

		for ( $i = 0; $i < $count; $i++ ) {
			$angles[] = $start + $i * $step;
		}

		if ( $markers ) {
			$pad = $full ? 0 : min( $step / 2, 18 );
			$ring = $full ? null : [ $start - $pad, $start + $span + $pad ];

			return [ 'angles' => $angles, 'arcs' => [], 'ring' => $full ? [ 0, 360 ] : $ring ];
		}

		foreach ( $angles as $i => $angle ) {
			$half = ( $count > 1 ? $step : 360.0 ) / 2;

			// Open ring: the arcs at the ends stop at the point.
			$from = ( ! $full && 0 === $i ) ? $angle : $angle - $half;
			$to = ( ! $full && $count - 1 === $i ) ? $angle : $angle + $half;
			$arcs[] = [ $from + $gap / 2, $to - $gap / 2 ];
		}

		return [ 'angles' => $angles, 'arcs' => $arcs, 'ring' => $full ? [ 0, 360 ] : [ $start, $start + $span ] ];
	}

	/** An SVG path of the circle of radius 50 around 0, from one angle to another (clockwise). */
	public static function arc( float $from, float $to ): string {
		if ( $to - $from >= 359.9 ) {
			return 'M 50 0 A 50 50 0 1 1 -50 0 A 50 50 0 1 1 50 0';
		}

		$point = static function ( float $deg ): string {
			$r = deg2rad( $deg );

			return round( 50 * cos( $r ), 3 ) . ' ' . round( 50 * sin( $r ), 3 );
		};

		return sprintf( 'M %s A 50 50 0 %d 1 %s', $point( $from ), $to - $from > 180 ? 1 : 0, $point( $to ) );
	}

	/** Which way a point's text faces, from its angle: left, right, top or bottom of the hub. */
	public static function side( float $deg ): string {
		$r = deg2rad( $deg );

		if ( cos( $r ) > 0.34 ) {
			return 'right';
		}

		if ( cos( $r ) < -0.34 ) {
			return 'left';
		}

		return sin( $r ) > 0 ? 'bottom' : 'top';
	}

	public static function role_of( array $item ): string {
		return 'hub' === ( $item['role'] ?? '' ) ? 'hub' : '';
	}

	// ---------------------------------------------------------------- render

	protected function render() {
		$settings = $this->get_settings_for_display();
		$items = array_values( (array) ( $settings['items'] ?? [] ) );
		$points = array_values( array_filter( $items, static function ( $item ) {
			return '' === self::role_of( (array) $item );
		} ) );
		$geo = self::geometry( $settings, count( $points ) );
		$markers = 'markers' === ( $settings['layout'] ?? 'cards' );
		$hub_url = (string) ( $settings['hub_image']['url'] ?? '' );
		$n = 0;
		?>
		<div class="rf-rd">
			<div class="rf-rd__stage">
				<svg class="rf-rd__ring" viewBox="-50 -50 100 100" aria-hidden="true" focusable="false">
					<?php if ( null !== $geo['ring'] ) : ?>
						<path class="rf-rd__track" d="<?php echo esc_attr( self::arc( $geo['ring'][0], $geo['ring'][1] ) ); ?>"></path>
					<?php endif; ?>
					<?php foreach ( $geo['arcs'] as $i => $arc ) : ?>
						<path class="rf-rd__arc" data-index="<?php echo (int) $i; ?>" style="--c: <?php echo esc_attr( self::color( $points[ $i ] ?? [], $i ) ); ?>" d="<?php echo esc_attr( self::arc( $arc[0], $arc[1] ) ); ?>"></path>
					<?php endforeach; ?>
				</svg>
				<span class="rf-rd__inner" aria-hidden="true"></span>
				<?php foreach ( $items as $index => $item ) :
					$item = (array) $item;
					$id = 'refraction-repeater-item-' . ( $item['_id'] ?? $index );

					if ( 'hub' === self::role_of( $item ) ) : ?>
						<div class="rf-rd__hub rf-rd__slot <?php echo esc_attr( $id ); ?>">
							<span class="rf-rd__hub-fill" aria-hidden="true">
								<?php if ( '' !== $hub_url ) : ?>
									<img src="<?php echo esc_url( $hub_url ); ?>" alt="<?php echo esc_attr( (string) ( $settings['hub_alt'] ?? '' ) ); ?>" loading="lazy" decoding="async">
								<?php endif; ?>
							</span>
							<?php $this->print_child( $index ); ?>
						</div>
						<?php continue;
					endif;

					$angle = $geo['angles'][ $n ] ?? 0;
					?>
					<div class="rf-rd__point rf-rd__point--<?php echo esc_attr( self::side( $angle ) ); ?>" data-index="<?php echo (int) $n; ?>" style="--a: <?php echo esc_attr( round( $angle, 3 ) ); ?>deg; --c: <?php echo esc_attr( self::color( $item, $n ) ); ?>;">
						<?php if ( $markers ) : ?>
							<span class="rf-rd__node" aria-hidden="true"><?php Icons_Manager::render_icon( (array) ( $item['icon'] ?? [] ), [ 'aria-hidden' => 'true' ] ); ?></span>
						<?php endif; ?>
						<div class="rf-rd__body rf-rd__slot <?php echo esc_attr( $id ); ?>"><?php $this->print_child( $index ); ?></div>
					</div>
					<?php
					++$n;
				endforeach; ?>
			</div>
		</div>
		<?php
	}

	/** A point's color: its own, or the palette in turn. */
	private static function color( array $item, int $n ): string {
		$own = sanitize_hex_color( (string) ( $item['color'] ?? '' ) );

		if ( $own ) {
			return $own;
		}

		if ( preg_match( '/^(rgba?|hsla?)\([\d\s.,%]+\)$/', (string) ( $item['color'] ?? '' ) ) ) {
			return (string) $item['color'];
		}

		return self::PALETTE[ $n % count( self::PALETTE ) ];
	}


	protected function content_template() {
		?>
		<#
		const items = settings.items || [];
		const points = items.filter( ( item ) => 'hub' !== item.role );
		const markers = 'markers' === settings.layout;
		const count = points.length;
		const start = '' !== settings.start && null !== settings.start && ! isNaN( parseFloat( settings.start ) ) ? parseFloat( settings.start ) : ( markers ? -35 : -110 );
		const spanRaw = settings.span && '' !== settings.span.size && null !== settings.span.size ? parseFloat( settings.span.size ) : NaN;
		const span = ! isNaN( spanRaw ) ? Math.max( 60, Math.min( 360, spanRaw ) ) : ( markers ? 250 : 360 );
		const full = span >= 359.5;
		const step = count > 0 ? ( full ? 360 / count : ( count > 1 ? span / ( count - 1 ) : 0 ) ) : 0;
		const gap = settings.ring_gap && '' !== settings.ring_gap.size ? Math.max( 0, Math.min( 20, parseFloat( settings.ring_gap.size ) || 0 ) ) : 3;
		const palette = <?php echo wp_json_encode( self::PALETTE ); ?>;
		const colorOf = ( item, n ) => item.color || palette[ n % palette.length ];
		const angles = points.map( ( p, i ) => start + i * step );
		const pt = ( deg ) => { const r = deg * Math.PI / 180; return ( Math.round( 50 * Math.cos( r ) * 1000 ) / 1000 ) + ' ' + ( Math.round( 50 * Math.sin( r ) * 1000 ) / 1000 ); };
		const arc = ( from, to ) => to - from >= 359.9 ? 'M 50 0 A 50 50 0 1 1 -50 0 A 50 50 0 1 1 50 0' : 'M ' + pt( from ) + ' A 50 50 0 ' + ( to - from > 180 ? 1 : 0 ) + ' 1 ' + pt( to );
		const side = ( deg ) => { const r = deg * Math.PI / 180; return Math.cos( r ) > 0.34 ? 'right' : ( Math.cos( r ) < -0.34 ? 'left' : ( Math.sin( r ) > 0 ? 'bottom' : 'top' ) ); };
		let track = null;
		const arcs = [];
		if ( markers ) {
			const pad = full ? 0 : Math.min( step / 2, 18 );
			track = full ? [ 0, 360 ] : [ start - pad, start + span + pad ];
		} else {
			track = full ? [ 0, 360 ] : [ start, start + span ];
			angles.forEach( ( a, i ) => {
				const half = ( count > 1 ? step : 360 ) / 2;
				const from = ( ! full && 0 === i ) ? a : a - half;
				const to = ( ! full && count - 1 === i ) ? a : a + half;
				arcs.push( [ from + gap / 2, to - gap / 2 ] );
			} );
		}
		const hubUrl = settings.hub_image && settings.hub_image.url ? settings.hub_image.url : '';
		let n = 0;
		#>
		<div class="rf-rd">
			<div class="rf-rd__stage">
				<svg class="rf-rd__ring" viewBox="-50 -50 100 100" aria-hidden="true" focusable="false">
					<path class="rf-rd__track" d="{{ arc( track[0], track[1] ) }}"></path>
					<# arcs.forEach( ( a, i ) => { #>
						<path class="rf-rd__arc" data-index="{{ i }}" style="--c: {{ colorOf( points[ i ], i ) }}" d="{{ arc( a[0], a[1] ) }}"></path>
					<# } ); #>
				</svg>
				<span class="rf-rd__inner" aria-hidden="true"></span>
				<# items.forEach( ( item, index ) => {
					if ( 'hub' === item.role ) { #>
						<div class="rf-rd__hub rf-rd__slot refraction-repeater-item-{{ item._id }}">
							<span class="rf-rd__hub-fill" aria-hidden="true"><# if ( hubUrl ) { #><img src="{{ hubUrl }}" alt=""><# } #></span>
						</div>
					<# return; }
					const a = angles[ n ];
					const icon = markers ? refraction.helpers.renderIcon( view, item.icon, { 'aria-hidden': true }, 'i', 'object' ) : null;
				#>
					<div class="rf-rd__point rf-rd__point--{{ side( a ) }}" data-index="{{ n }}" style="--a: {{ Math.round( a * 1000 ) / 1000 }}deg; --c: {{ colorOf( item, n ) }};">
						<# if ( markers ) { #><span class="rf-rd__node" aria-hidden="true"><# if ( icon && icon.rendered ) { #>{{{ icon.value }}}<# } #></span><# } #>
						<div class="rf-rd__body rf-rd__slot refraction-repeater-item-{{ item._id }}"></div>
					</div>
				<# n++; } ); #>
			</div>
		</div>
		<?php
	}
}

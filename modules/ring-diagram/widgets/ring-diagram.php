<?php
namespace Refraction\Modules\RingDiagram\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Background;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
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
 * Ring Carousel (widget name `refraction-ring-diagram`, called Ring Diagram until 0.152.0-foundation.10): points
 * around a ring, and in the hub in the middle the current point's container (any widgets), Point 1 first.
 *
 * - Every point is a button on the ring showing its number, an icon or a picture, and its name; it makes its
 *   container the one in the hub. Its arc is drawn thicker (Style > Ring > Current point's arc thickness).
 * - Layout (a class on the widget): Cards, the points as cards around a ring cut into one arc per point; or Markers,
 *   a thin ring with a round marker per point and its name outside, aligned away from the hub.
 * - Carousel settings: start point, playing by itself, how the content changes, turning the ring, arrows.
 * - Arrangement, per screen size: Around the ring, or a List (the default on phones: the hub as a card on top, the
 *   points under it as a row of chips to tap).
 * - The places come from CSS (cos() and sin() of each point's angle), so the editor shows them as the site does.
 *
 * Markup: .rf-rd > .rf-rd__stage > ( .rf-rd__orbit > svg.rf-rd__ring + button.rf-rd__point... ) + .rf-rd__hub >
 * .rf-rd__panels > one .rf-rd__panel.rf-rd__slot per row (the row's container); then .rf-rd__arrows. Script:
 * assets/js/frontend/handlers/ring-diagram.js (the shared animejs). Docs: docs/refraction/ring-diagram.md.
 */
class Ring_Diagram extends Widget_Nested_Base {

	/** The points' colours when a point has none of its own, in turn. */
	const PALETTE = [ '#8FD18A', '#C9DD7A', '#5FB87A', '#E2E58C', '#A7C957', '#6FC3A0' ];

	public function get_name() {
		return 'refraction-ring-diagram';
	}

	public function get_title() {
		return esc_html__( 'Ring Carousel', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-counter-circle';
	}

	public function get_categories() {
		return [ ProWidgets::CATEGORY ];
	}

	public function get_keywords() {
		return [ 'ring', 'carousel', 'slider', 'circle', 'diagram', 'hub', 'orbit', 'radial', 'infographic', 'points', 'cards', 'nested', 'container' ];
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

	/** A point's container (shown in the hub while the point is current): a heading and a line, to edit or replace. */
	private static function point_container( int $index ): array {
		return self::box(
			/* translators: %d: Point number. */
			sprintf( __( 'Point %d', 'refraction' ), $index ),
			[
				/* translators: %d: Point number. */
				self::widget( 'heading', [ 'title' => sprintf( esc_html__( 'Point %d', 'refraction' ), $index ), 'header_size' => 'h3', 'align' => 'center', 'typography_typography' => 'custom', 'typography_font_size' => [ 'unit' => 'px', 'size' => 26 ], 'typography_font_size_mobile' => [ 'unit' => 'px', 'size' => 22 ], 'typography_font_weight' => '600' ] ),
				self::widget( 'text-editor', [ 'align' => 'center', 'editor' => '<p style="text-align:center">' . esc_html__( 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.', 'refraction' ) . '</p>' ] ),
			],
			[ 'flex_justify_content' => 'center', 'flex_align_items' => 'center' ]
		);
	}

	protected function get_default_children_elements() {
		return array_map( [ __CLASS__, 'point_container' ], [ 1, 2, 3, 4, 5 ] );
	}

	protected function get_default_repeater_title_setting_key() {
		return 'item_title';
	}

	/** The default rows are "Point 1"..."Point 5": a new one is "Point 6", and they keep their numbers when moved. */
	protected function get_default_children_title() {
		/* translators: %d: Point number. */
		return esc_html__( 'Point %d', 'refraction' );
	}

	/** One slot per row, in the hub: the row's container, shown while its point is the current one. */
	protected function get_default_children_container_placeholder_selector() {
		return '.rf-rd__slot';
	}

	/** A new point starts like the first ones (a name and a line). */
	protected function new_items_like_defaults(): bool {
		return true;
	}

	/** What a new point copies: a point's container (never an older widget's hub). */
	protected function get_new_item_elements(): array {
		return [ self::point_container( 1 ) ];
	}

	/**
	 * Settings saved before 0.152.2 under their old names: the hub's two colors become its Background (Color or
	 * Gradient); a card's color, border color, corners and shadow size become the Container-style box settings.
	 *
	 * @param array $settings Saved settings.
	 * @return array
	 */
	protected function migrate_settings( array $settings ): array {
		$hub = (string) ( $settings['hub_color'] ?? '' );
		$hub2 = (string) ( $settings['hub_color_2'] ?? '' );

		if ( ( '' !== $hub || '' !== $hub2 ) && ! isset( $settings['hub_background_background'] ) ) {
			$settings['hub_background_background'] = 'gradient';
			$settings['hub_background_color'] = '' !== $hub ? $hub : $hub2;
			$settings['hub_background_color_b'] = '' !== $hub2 ? $hub2 : $hub;
		}

		if ( '' !== (string) ( $settings['card_bg'] ?? '' ) && ! isset( $settings['card_background_background'] ) ) {
			$settings['card_background_background'] = 'classic';
			$settings['card_background_color'] = $settings['card_bg'];
		}

		if ( '' !== (string) ( $settings['card_border'] ?? '' ) && ! isset( $settings['card_frame_border'] ) ) {
			$settings['card_frame_border'] = 'solid';
			$settings['card_frame_width'] = [ 'unit' => 'px', 'top' => '1', 'right' => '1', 'bottom' => '1', 'left' => '1', 'isLinked' => true ];
			$settings['card_frame_color'] = $settings['card_border'];
		}

		$radius = $settings['card_radius']['size'] ?? '';

		if ( is_numeric( $radius ) && ! isset( $settings['card_corners'] ) ) {
			$settings['card_corners'] = [ 'unit' => 'px', 'top' => (string) $radius, 'right' => (string) $radius, 'bottom' => (string) $radius, 'left' => (string) $radius, 'isLinked' => true ];
		}

		$shadow = $settings['card_shadow']['size'] ?? '';

		if ( is_numeric( $shadow ) && ! isset( $settings['card_box_shadow_box_shadow_type'] ) ) {
			$settings['card_box_shadow_box_shadow_type'] = 'yes';
			$settings['card_box_shadow_box_shadow'] = [ 'horizontal' => 0, 'vertical' => round( (float) $shadow * 0.4 ), 'blur' => (float) $shadow, 'spread' => 0, 'color' => 'rgba(20, 40, 30, 0.12)' ];
		}

		unset( $settings['hub_color'], $settings['hub_color_2'], $settings['card_bg'], $settings['card_border'], $settings['card_radius'], $settings['card_shadow'] );

		return $settings;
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
		$this->start_controls_section( 'section_items', [ 'label' => esc_html__( 'Points', 'refraction' ) ] );

		$repeater = new Repeater();

		$repeater->add_control( 'item_title', [
			'label' => esc_html__( 'Name', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Point', 'refraction' ),
			'label_block' => true,
			'dynamic' => [ 'active' => true ],
			'description' => esc_html__( 'Shown by the point on the ring. What shows in the hub while it is the current point is its container under this widget: drop any widgets in it.', 'refraction' ),
		] );

		// '' a point; 'hub' only in widgets made before 0.152.0-foundation.10 (their hub container is not shown).
		$repeater->add_control( 'role', [
			'type' => Controls_Manager::HIDDEN,
			'default' => '',
		] );

		$repeater->add_control( 'media', [
			'label' => esc_html__( 'On the ring', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'default' => 'icon',
			'options' => [
				'number' => [ 'title' => esc_html__( 'Its number', 'refraction' ), 'icon' => 'rficon-number-field' ],
				'icon' => [ 'title' => esc_html__( 'An icon', 'refraction' ), 'icon' => 'rficon-star' ],
				'image' => [ 'title' => esc_html__( 'A picture', 'refraction' ), 'icon' => 'rficon-image' ],
			],
			'toggle' => false,
			'condition' => [ 'role' => '' ],
		] );

		$repeater->add_control( 'icon', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'default' => [ 'value' => 'fas fa-star', 'library' => 'fa-solid' ],
			'condition' => [ 'role' => '', 'media' => 'icon' ],
		] );

		$repeater->add_control( 'image', [
			'label' => esc_html__( 'Picture', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'condition' => [ 'role' => '', 'media' => 'image' ],
		] );

		$repeater->add_control( 'hub_show', [
			'label' => esc_html__( 'Picture in the hub', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'description' => esc_html__( 'While this point is the current one, the hub shows a picture, under its content. With any mark on the ring: its number, an icon or a picture.', 'refraction' ),
			'condition' => [ 'role' => '' ],
		] );

		$repeater->add_control( 'hub_pic', [
			'label' => esc_html__( 'Hub picture', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'description' => esc_html__( 'Empty: the picture on the ring (when the ring shows a picture).', 'refraction' ),
			'condition' => [ 'role' => '', 'hub_show' => 'yes' ],
		] );

		$repeater->add_control( 'color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Its arc of the ring and its marker. Empty: greens in turn.', 'refraction' ),
			'condition' => [ 'role' => '' ],
		] );

		$this->add_control( 'items', [
			'label' => esc_html__( 'Points', 'refraction' ),
			'type' => Control_Nested_Repeater::CONTROL_TYPE,
			'fields' => $repeater->get_controls(),
			'default' => [
				[ 'item_title' => esc_html__( 'Point 1', 'refraction' ), 'icon' => [ 'value' => 'fas fa-leaf', 'library' => 'fa-solid' ] ],
				[ 'item_title' => esc_html__( 'Point 2', 'refraction' ), 'icon' => [ 'value' => 'fas fa-flag', 'library' => 'fa-solid' ] ],
				[ 'item_title' => esc_html__( 'Point 3', 'refraction' ), 'icon' => [ 'value' => 'fas fa-chart-bar', 'library' => 'fa-solid' ] ],
				[ 'item_title' => esc_html__( 'Point 4', 'refraction' ), 'icon' => [ 'value' => 'fas fa-arrow-up', 'library' => 'fa-solid' ] ],
				[ 'item_title' => esc_html__( 'Point 5', 'refraction' ), 'icon' => [ 'value' => 'fas fa-project-diagram', 'library' => 'fa-solid' ] ],
			],
			'title_field' => '{{{ item_title }}}',
			'button_text' => esc_html__( 'Add point', 'refraction' ),
		] );

		$this->add_control( 'hub_image', [
			'label' => esc_html__( 'Hub picture', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'description' => esc_html__( 'Fills the round hub, under the current point\'s content. Empty: the hub color.', 'refraction' ),
			'separator' => 'before',
		] );

		$this->add_control( 'hub_alt', [
			'label' => esc_html__( 'Picture description', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'condition' => [ 'hub_image[url]!' => '' ],
		] );

		$this->end_controls_section();

		$this->register_carousel_controls();
	}

	/** How the points take turns in the hub (read by the script: frontend_available, nothing drawn again). */
	private function register_carousel_controls(): void {
		$this->start_controls_section( 'section_carousel', [ 'label' => esc_html__( 'Carousel', 'refraction' ) ] );

		$js = [ 'frontend_available' => true, 'render_type' => 'none' ];

		$this->add_control( 'start_at', $js + [
			'label' => esc_html__( 'Start at point', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1,
			'default' => 1,
		] );

		$this->add_control( 'autoplay', $js + [
			'label' => esc_html__( 'Play by itself', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'description' => esc_html__( 'Not in the editor, and not for visitors who ask for less motion.', 'refraction' ),
		] );

		$this->add_control( 'interval', $js + [
			'label' => esc_html__( 'Time per point (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1500,
			'max' => 20000,
			'step' => 100,
			'default' => 4000,
			'condition' => [ 'autoplay' => 'yes' ],
		] );

		$this->add_control( 'pause_hover', $js + [
			'label' => esc_html__( 'Pause while pointed at', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'condition' => [ 'autoplay' => 'yes' ],
		] );

		$this->add_control( 'effect', $js + [
			'label' => esc_html__( 'Content changes with', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'fade',
			'options' => [
				'fade' => esc_html__( 'Fade', 'refraction' ),
				'slide' => esc_html__( 'Slide up', 'refraction' ),
				'zoom' => esc_html__( 'Zoom', 'refraction' ),
				'none' => esc_html__( 'At once', 'refraction' ),
			],
			'separator' => 'before',
		] );

		$this->add_control( 'speed', $js + [
			'label' => esc_html__( 'Change duration (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 100,
			'max' => 3000,
			'step' => 50,
			'default' => 600,
			'condition' => [ 'effect!' => 'none' ],
		] );

		$this->add_control( 'turn', $js + [
			'label' => esc_html__( 'Turn the ring to the current point', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'No, the ring stays', 'refraction' ),
				'top' => esc_html__( 'Yes, to the top', 'refraction' ),
				'right' => esc_html__( 'Yes, to the right', 'refraction' ),
				'bottom' => esc_html__( 'Yes, to the bottom', 'refraction' ),
				'left' => esc_html__( 'Yes, to the left', 'refraction' ),
			],
			'description' => esc_html__( 'Around the ring only (not in a list).', 'refraction' ),
		] );

		$this->add_control( 'show_names', [
			'label' => esc_html__( 'Names by the points', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'prefix_class' => 'rf-rd-names-',
			'render_type' => 'ui',
			'separator' => 'before',
		] );

		$this->add_control( 'arrows', [
			'label' => esc_html__( 'Previous and next arrows', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'prefix_class' => 'rf-rd-arrows-',
			'render_type' => 'ui',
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
				'below' => esc_html__( 'The circle, the points under it', 'refraction' ),
			],
			'selectors_dictionary' => [
				'ring' => '--rf-rd-list: initial; --rf-rd-pos: initial; --rf-rd-x: initial; --rf-rd-y: initial; --rf-rd-tr: initial; --rf-rd-stage-d: initial; --rf-rd-stage-h: initial; --rf-rd-ring-d: initial; --rf-rd-orbit-d: initial; --rf-rd-body-pos: initial; --rf-rd-body-w: initial; --rf-rd-body-max: initial; --rf-rd-point-d: initial; --rf-rd-point-w: initial; --rf-rd-point-h: initial; --rf-rd-side: initial; --rf-rd-hub-w: initial; --rf-rd-hub-ar: initial; --rf-rd-hub-r: initial; --rf-rd-hub-order: initial; --rf-rd-hub-pad-l: initial; --rf-rd-list-hide: initial; --rf-rd-list-show: initial; --rf-rd-list-pad: initial; --rf-rd-list-radius: initial; --rf-rd-list-bg: initial; --rf-rd-list-border: initial; --rf-rd-orbit-pos: initial; --rf-rd-orbit-pt: initial; --rf-rd-cy: initial; --rf-rd-hub-pos: initial; --rf-rd-hub-x: initial; --rf-rd-hub-y: initial; --rf-rd-hub-tr: initial;',
				'list' => '--rf-rd-list: 1; --rf-rd-pos: relative; --rf-rd-x: auto; --rf-rd-y: auto; --rf-rd-tr: none; --rf-rd-stage-d: flex; --rf-rd-stage-h: auto; --rf-rd-ring-d: none; --rf-rd-orbit-d: flex; --rf-rd-body-pos: static; --rf-rd-body-w: auto; --rf-rd-body-max: 100%; --rf-rd-point-d: flex; --rf-rd-point-w: auto; --rf-rd-point-h: auto; --rf-rd-side: left; --rf-rd-hub-w: 100%; --rf-rd-hub-ar: auto; --rf-rd-hub-r: 24px; --rf-rd-hub-order: -1; --rf-rd-hub-pad-l: 32px 20px; --rf-rd-list-hide: none; --rf-rd-list-show: flex; --rf-rd-list-pad: 5px 14px 5px 5px; --rf-rd-list-radius: 999px; --rf-rd-list-bg: var(--rf-rd-card, #fff); --rf-rd-list-border: 1px solid var(--rf-rd-card-border, rgba(20, 40, 30, 0.1)); --rf-rd-orbit-pos: initial; --rf-rd-orbit-pt: initial; --rf-rd-cy: initial; --rf-rd-hub-pos: initial; --rf-rd-hub-x: initial; --rf-rd-hub-y: initial; --rf-rd-hub-tr: initial;',
				// The circle as around the ring (ring and hub), the points under it as a row of chips: the carousel's controls.
				'below' => '--rf-rd-list: 1; --rf-rd-pos: relative; --rf-rd-x: auto; --rf-rd-y: auto; --rf-rd-tr: none; --rf-rd-stage-d: block; --rf-rd-stage-h: auto; --rf-rd-ring-d: initial; --rf-rd-orbit-d: flex; --rf-rd-body-pos: static; --rf-rd-body-w: auto; --rf-rd-body-max: 100%; --rf-rd-point-d: flex; --rf-rd-point-w: auto; --rf-rd-point-h: auto; --rf-rd-side: left; --rf-rd-hub-w: initial; --rf-rd-hub-ar: initial; --rf-rd-hub-r: initial; --rf-rd-hub-order: initial; --rf-rd-hub-pad-l: initial; --rf-rd-list-hide: none; --rf-rd-list-show: flex; --rf-rd-list-pad: 5px 14px 5px 5px; --rf-rd-list-radius: 999px; --rf-rd-list-bg: var(--rf-rd-card, #fff); --rf-rd-list-border: 1px solid var(--rf-rd-card-border, rgba(20, 40, 30, 0.1)); --rf-rd-orbit-pos: relative; --rf-rd-orbit-pt: calc(var(--rf-rd-ring, 440px) + 24px); --rf-rd-cy: calc(var(--rf-rd-ring, 440px) / 2); --rf-rd-hub-pos: absolute; --rf-rd-hub-x: 50%; --rf-rd-hub-y: calc(var(--rf-rd-ring, 440px) / 2); --rf-rd-hub-tr: -50% -50%;',
			],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '{{VALUE}}' ],
			'description' => esc_html__( 'Around the ring needs room; on phones choose a list (the hub a card, the points under it) or the circle with the points under it (the ring and round hub kept, the points a row to tap under them).', 'refraction' ),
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

		$this->add_responsive_control( 'ring_width', [
			'label' => esc_html__( 'Arc thickness', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-ring-w: {{SIZE}}px;' ],
			'description' => esc_html__( 'Empty: 9 px for cards, 2 px for markers.', 'refraction' ),
		] );

		$this->add_responsive_control( 'active_width', [
			'label' => esc_html__( 'Current point\'s arc thickness', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 60 ] ],
			'default' => [ 'size' => 16 ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-active-w: {{SIZE}}px;' ],
			'description' => esc_html__( 'The arc of the point shown in the hub (Cards layout).', 'refraction' ),
			'condition' => [ 'layout' => 'cards' ],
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
			'default' => [ 'unit' => 'px', 'size' => 340 ],
			'tablet_default' => [ 'unit' => 'px', 'size' => 270 ],
			'mobile_default' => [ 'unit' => 'px', 'size' => 220 ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-hub: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'hub_content_v', [
			'label' => esc_html__( 'Content position', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'flex-start' => [ 'title' => esc_html__( 'Top', 'refraction' ), 'icon' => 'rficon-v-align-top' ],
				'center' => [ 'title' => esc_html__( 'Middle', 'refraction' ), 'icon' => 'rficon-v-align-middle' ],
				'flex-end' => [ 'title' => esc_html__( 'Bottom', 'refraction' ), 'icon' => 'rficon-v-align-bottom' ],
			],
			'default' => 'center',
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-hub-v: {{VALUE}};' ],
			'description' => esc_html__( 'Where the current point\'s content sits in the hub: at the top, in the middle or at the bottom (inside the space around it).', 'refraction' ),
		] );

		$this->add_responsive_control( 'hub_padding', [
			'label' => esc_html__( 'Space around the content', 'refraction' ) . ' (%)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 30 ] ],
			'default' => [ 'size' => 14 ],
			// A % padding would be of the stage's width (the hub's containing block), not the hub's: worked out from its size.
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-hub-pad: calc(var(--rf-rd-hub, 340px) * {{SIZE}} / 100);' ],
			'description' => esc_html__( 'Keeps the current point\'s content inside the round hub.', 'refraction' ),
		] );

		// The Container's own background settings (Color or Gradient), on the round hub (0.152.2; replaces two colors).
		$this->add_group_control( Group_Control_Background::get_type(), [
			'name' => 'hub_background',
			'types' => [ 'classic', 'gradient' ],
			'exclude' => [ 'image' ],
			'selector' => '{{WRAPPER}} .rf-rd__hub-fill',
			'fields_options' => [
				'background' => [ 'label' => esc_html__( 'Background', 'refraction' ), 'default' => 'gradient' ],
				'color' => [ 'default' => '#3F8F5A' ],
				'color_b' => [ 'default' => '#1F5A39' ],
				'gradient_angle' => [ 'default' => [ 'unit' => 'deg', 'size' => 150 ] ],
			],
		] );

		$this->add_control( 'hub_overlay_heading', [
			'label' => esc_html__( 'Background Overlay', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
		] );

		// Over the hub's background and the points' hub pictures, under the content (as on a Container).
		$this->add_group_control( Group_Control_Background::get_type(), [
			'name' => 'hub_overlay',
			'types' => [ 'classic', 'gradient' ],
			'exclude' => [ 'image' ],
			'selector' => '{{WRAPPER}} .rf-rd__hub-overlay',
			'fields_options' => [
				'background' => [ 'label' => esc_html__( 'Overlay Type', 'refraction' ) ],
			],
		] );

		$this->add_responsive_control( 'hub_overlay_opacity', [
			'label' => esc_html__( 'Opacity', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'default' => [ 'size' => 0.5 ],
			'range' => [ 'px' => [ 'max' => 1, 'step' => 0.01 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-rd__hub-overlay' => 'opacity: {{SIZE}};' ],
			'condition' => [ 'hub_overlay_background' => [ 'classic', 'gradient' ] ],
		] );

		$this->add_control( 'hub_overlay_blend', [
			'label' => esc_html__( 'Blend Mode', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Normal', 'refraction' ),
				'multiply' => esc_html__( 'Multiply', 'refraction' ),
				'screen' => esc_html__( 'Screen', 'refraction' ),
				'overlay' => esc_html__( 'Overlay', 'refraction' ),
				'darken' => esc_html__( 'Darken', 'refraction' ),
				'lighten' => esc_html__( 'Lighten', 'refraction' ),
				'color' => esc_html__( 'Color', 'refraction' ),
				'luminosity' => esc_html__( 'Luminosity', 'refraction' ),
			],
			'selectors' => [ '{{WRAPPER}} .rf-rd__hub-overlay' => 'mix-blend-mode: {{VALUE}};' ],
			'condition' => [ 'hub_overlay_background' => [ 'classic', 'gradient' ] ],
		] );

		$this->add_control( 'hub_pic_effect', [
			'label' => esc_html__( 'Hub picture changes with', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'fade',
			'options' => [
				'fade' => esc_html__( 'Fade', 'refraction' ),
				'zoom' => esc_html__( 'Zoom (the new one settles in)', 'refraction' ),
				'slide' => esc_html__( 'Slide (the way the points go)', 'refraction' ),
				'blur' => esc_html__( 'Blur', 'refraction' ),
				'none' => esc_html__( 'At once', 'refraction' ),
			],
			'frontend_available' => true,
			'render_type' => 'none',
			'separator' => 'before',
			'description' => esc_html__( 'For the points\' hub pictures. How the content changes is in Content > Carousel.', 'refraction' ),
		] );

		$this->add_control( 'hub_pic_speed', [
			'label' => esc_html__( 'Its duration (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 100,
			'max' => 3000,
			'step' => 50,
			'default' => 700,
			'frontend_available' => true,
			'render_type' => 'none',
			'condition' => [ 'hub_pic_effect!' => 'none' ],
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
			'range' => [ 'px' => [ 'min' => 80, 'max' => 520 ], '%' => [ 'min' => 10, 'max' => 60 ] ],
			'default' => [ 'unit' => 'px', 'size' => 190 ],
			'tablet_default' => [ 'unit' => 'px', 'size' => 150 ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-w: {{SIZE}}{{UNIT}};' ],
			'description' => esc_html__( 'Of a point\'s card or name around the ring.', 'refraction' ),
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

		// The card is a box with the Container's own settings: Background (Color or Gradient), Border, Border Radius,
		// Box Shadow and Padding (0.152.2; replaces a color, a border color, corners and a shadow size).
		$card = '{{WRAPPER}}.rf-rd-layout-cards .rf-rd__body';

		$this->add_control( 'card_box_heading', [
			'label' => esc_html__( 'Cards', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
			'condition' => [ 'layout' => 'cards' ],
		] );

		$this->add_group_control( Group_Control_Background::get_type(), [
			'name' => 'card_background',
			'types' => [ 'classic', 'gradient' ],
			'exclude' => [ 'image' ],
			'selector' => $card,
			'condition' => [ 'layout' => 'cards' ],
		] );

		$this->add_control( 'card_glass', [
			'label' => esc_html__( 'Frosted glass', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Blurs what is behind the card. Best with a see-through card background.', 'refraction' ),
			'prefix_class' => 'rf-rd-glass-',
			'render_type' => 'ui',
			'condition' => [ 'layout' => 'cards' ],
		] );

		$this->add_group_control( Group_Control_Border::get_type(), [
			'name' => 'card_frame',
			'selector' => $card,
			'condition' => [ 'layout' => 'cards' ],
		] );

		$this->add_responsive_control( 'card_corners', [
			'label' => esc_html__( 'Border Radius', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%', 'em' ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
			'description' => esc_html__( 'Empty: 16 px. On phones the points are round-ended chips.', 'refraction' ),
			'condition' => [ 'layout' => 'cards' ],
		] );

		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [
			'name' => 'card_box_shadow',
			'selector' => $card,
			'condition' => [ 'layout' => 'cards' ],
		] );

		$this->add_responsive_control( 'card_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'default' => [ 'unit' => 'px', 'top' => '12', 'right' => '14', 'bottom' => '12', 'left' => '12', 'isLinked' => false ],
			'selectors' => [ '{{WRAPPER}} .rf-rd' => '--rf-rd-pad: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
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

	/**
	 * A point's mark on the ring: its picture, its icon or its number.
	 *
	 * @param array $item The point's row.
	 * @param int   $n    Its place among the points (0 first).
	 */
	private static function media_html( array $item, int $n ): string {
		$media = (string) ( $item['media'] ?? 'icon' );

		if ( 'image' === $media && ! empty( $item['image']['url'] ) ) {
			return '<img src="' . esc_url( $item['image']['url'] ) . '" alt="" loading="lazy" decoding="async">';
		}

		if ( 'icon' === $media && ! empty( $item['icon']['value'] ) ) {
			ob_start();
			Icons_Manager::render_icon( (array) $item['icon'], [ 'aria-hidden' => 'true' ] );

			return (string) ob_get_clean();
		}

		return '<span class="rf-rd__num">' . ( $n + 1 ) . '</span>';
	}

	/**
	 * The picture a point shows in the hub while it is current ('' for none): its own Hub picture, else its picture
	 * on the ring.
	 *
	 * @param array $item The point's row.
	 */
	public static function hub_pic_url( array $item ): string {
		if ( 'yes' !== ( $item['hub_show'] ?? '' ) ) {
			return '';
		}

		$own = (string) ( $item['hub_pic']['url'] ?? '' );

		if ( '' !== $own ) {
			return $own;
		}

		return 'image' === ( $item['media'] ?? 'icon' ) ? (string) ( $item['image']['url'] ?? '' ) : '';
	}

	private static function arrow( string $way ): string {
		$d = 'prev' === $way ? 'M15 18l-6-6 6-6' : 'M9 18l6-6-6-6';

		return '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="' . $d . '"/></svg>';
	}

	protected function render() {
		$settings = $this->get_settings_for_display();
		$items = array_values( (array) ( $settings['items'] ?? [] ) );
		$points = array_values( array_filter( $items, static function ( $item ) {
			return '' === self::role_of( (array) $item );
		} ) );
		$count = count( $points );
		$geo = self::geometry( $settings, $count );
		$hub_url = (string) ( $settings['hub_image']['url'] ?? '' );
		$start = max( 0, min( $count - 1, (int) ( $settings['start_at'] ?? 1 ) - 1 ) );
		$n = 0;
		?>
		<div class="rf-rd" role="region" aria-roledescription="carousel" aria-label="<?php echo esc_attr( wp_strip_all_tags( (string) $this->get_title() ) ); ?>">
			<div class="rf-rd__stage">
				<div class="rf-rd__orbit">
					<svg class="rf-rd__ring" viewBox="-50 -50 100 100" aria-hidden="true" focusable="false">
						<?php if ( null !== $geo['ring'] ) : ?>
							<path class="rf-rd__track" d="<?php echo esc_attr( self::arc( $geo['ring'][0], $geo['ring'][1] ) ); ?>"></path>
						<?php endif; ?>
						<?php foreach ( $geo['arcs'] as $i => $arc ) : ?>
							<path class="rf-rd__arc<?php echo $start === $i ? ' is-active' : ''; ?>" data-index="<?php echo (int) $i; ?>" style="--c: <?php echo esc_attr( self::color( $points[ $i ] ?? [], $i ) ); ?>" d="<?php echo esc_attr( self::arc( $arc[0], $arc[1] ) ); ?>"></path>
						<?php endforeach; ?>
					</svg>
					<span class="rf-rd__inner" aria-hidden="true"></span>
					<?php foreach ( $points as $i => $item ) :
						$item = (array) $item;
						$angle = $geo['angles'][ $i ] ?? 0;
						$name = wp_strip_all_tags( (string) ( $item['item_title'] ?? '' ) );
						$media = self::media_html( $item, $i );
						?>
						<button type="button" class="rf-rd__point rf-rd__point--<?php echo esc_attr( self::side( $angle ) ); ?><?php echo $start === $i ? ' is-active' : ''; ?>" data-index="<?php echo (int) $i; ?>" aria-pressed="<?php echo $start === $i ? 'true' : 'false'; ?>" aria-label="<?php echo esc_attr( sprintf( '%d / %d%s', $i + 1, $count, '' !== $name ? ' - ' . $name : '' ) ); ?>" style="--a: <?php echo esc_attr( round( $angle, 3 ) ); ?>deg; --c: <?php echo esc_attr( self::color( $item, $i ) ); ?>;">
							<span class="rf-rd__node" aria-hidden="true"><?php echo $media; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped in media_html(). ?></span>
							<span class="rf-rd__body">
								<span class="rf-rd__thumb" aria-hidden="true"><?php echo $media; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped in media_html(). ?></span>
								<span class="rf-rd__name"><?php echo esc_html( $name ); ?></span>
							</span>
						</button>
					<?php endforeach; ?>
				</div>
				<div class="rf-rd__hub">
					<span class="rf-rd__hub-fill" aria-hidden="true">
						<?php if ( '' !== $hub_url ) : ?>
							<img src="<?php echo esc_url( $hub_url ); ?>" alt="<?php echo esc_attr( (string) ( $settings['hub_alt'] ?? '' ) ); ?>" loading="lazy" decoding="async">
						<?php endif; ?>
						<?php foreach ( $points as $i => $item ) :
							$pic = self::hub_pic_url( (array) $item );

							if ( '' === $pic ) {
								continue;
							}
							?>
							<img class="rf-rd__hub-pic<?php echo $start === $i ? ' is-active' : ''; ?>" data-index="<?php echo (int) $i; ?>" src="<?php echo esc_url( $pic ); ?>" alt="" loading="lazy" decoding="async">
						<?php endforeach; ?>
						<span class="rf-rd__hub-overlay"></span>
					</span>
					<div class="rf-rd__panels" aria-live="<?php echo 'yes' === ( $settings['autoplay'] ?? '' ) ? 'off' : 'polite'; ?>">
						<?php foreach ( $items as $index => $item ) :
							$item = (array) $item;
							$retired = 'hub' === self::role_of( $item );
							$classes = [ 'rf-rd__panel', 'rf-rd__slot', 'refraction-repeater-item-' . ( $item['_id'] ?? $index ) ];

							if ( $retired ) {
								$classes[] = 'rf-rd__panel--retired';
							} elseif ( $start === $n ) {
								$classes[] = 'is-active';
							}
							?>
							<div class="<?php echo esc_attr( implode( ' ', $classes ) ); ?>" data-index="<?php echo $retired ? -1 : (int) $n; ?>"><?php $this->print_child( $index ); ?></div>
							<?php
							$n += $retired ? 0 : 1;
						endforeach; ?>
					</div>
				</div>
			</div>
			<div class="rf-rd__arrows">
				<button type="button" class="rf-rd__arrow rf-rd__prev" aria-label="<?php esc_attr_e( 'Previous point', 'refraction' ); ?>"><?php echo self::arrow( 'prev' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- static SVG. ?></button>
				<button type="button" class="rf-rd__arrow rf-rd__next" aria-label="<?php esc_attr_e( 'Next point', 'refraction' ); ?>"><?php echo self::arrow( 'next' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- static SVG. ?></button>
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
		const startAt = Math.max( 0, Math.min( count - 1, ( parseInt( settings.start_at, 10 ) || 1 ) - 1 ) );
		const mediaOf = ( item, i ) => {
			const media = item.media || 'icon';
			if ( 'image' === media && item.image && item.image.url ) {
				return '<img src="' + _.escape( item.image.url ) + '" alt="">';
			}
			if ( 'icon' === media && item.icon && item.icon.value ) {
				const icon = refraction.helpers.renderIcon( view, item.icon, { 'aria-hidden': true }, 'i', 'object' );
				if ( icon && icon.rendered ) {
					return icon.value;
				}
			}
			return '<span class="rf-rd__num">' + ( i + 1 ) + '</span>';
		};
		const arrow = ( d ) => '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>';
		let n = 0;
		#>
		<div class="rf-rd" role="region" aria-roledescription="carousel">
			<div class="rf-rd__stage">
				<div class="rf-rd__orbit">
					<svg class="rf-rd__ring" viewBox="-50 -50 100 100" aria-hidden="true" focusable="false">
						<path class="rf-rd__track" d="{{ arc( track[0], track[1] ) }}"></path>
						<# arcs.forEach( ( a, i ) => { #>
							<path class="rf-rd__arc<# if ( startAt === i ) { #> is-active<# } #>" data-index="{{ i }}" style="--c: {{ colorOf( points[ i ], i ) }}" d="{{ arc( a[0], a[1] ) }}"></path>
						<# } ); #>
					</svg>
					<span class="rf-rd__inner" aria-hidden="true"></span>
					<# points.forEach( ( item, i ) => {
						const a = angles[ i ];
						const media = mediaOf( item, i );
						const name = item.item_title ? _.escape( jQuery( '<div>' ).html( item.item_title ).text() ) : '';
					#>
						<button type="button" class="rf-rd__point rf-rd__point--{{ side( a ) }}<# if ( startAt === i ) { #> is-active<# } #>" data-index="{{ i }}" aria-pressed="{{ startAt === i ? 'true' : 'false' }}" aria-label="{{ ( i + 1 ) + ' / ' + count + ( name ? ' - ' + name : '' ) }}" style="--a: {{ Math.round( a * 1000 ) / 1000 }}deg; --c: {{ colorOf( item, i ) }};">
							<span class="rf-rd__node" aria-hidden="true">{{{ media }}}</span>
							<span class="rf-rd__body">
								<span class="rf-rd__thumb" aria-hidden="true">{{{ media }}}</span>
								<span class="rf-rd__name">{{{ name }}}</span>
							</span>
						</button>
					<# } ); #>
				</div>
				<div class="rf-rd__hub">
					<span class="rf-rd__hub-fill" aria-hidden="true"><# if ( hubUrl ) { #><img src="{{ hubUrl }}" alt=""><# } #>
						<# points.forEach( ( item, i ) => {
							const pic = 'yes' !== item.hub_show ? '' : ( item.hub_pic && item.hub_pic.url ? item.hub_pic.url : ( 'image' === ( item.media || 'icon' ) && item.image && item.image.url ? item.image.url : '' ) );
							if ( pic ) { #><img class="rf-rd__hub-pic<# if ( startAt === i ) { #> is-active<# } #>" data-index="{{ i }}" src="{{ pic }}" alt=""><# }
						} ); #>
						<span class="rf-rd__hub-overlay"></span>
					</span>
					<div class="rf-rd__panels">
						<# items.forEach( ( item, index ) => {
							const retired = 'hub' === item.role;
						#>
							<div class="rf-rd__panel rf-rd__slot refraction-repeater-item-{{ item._id }}<# if ( retired ) { #> rf-rd__panel--retired<# } else if ( startAt === n ) { #> is-active<# } #>" data-index="{{ retired ? -1 : n }}"></div>
						<# if ( ! retired ) { n++; } } ); #>
					</div>
				</div>
			</div>
			<div class="rf-rd__arrows">
				<button type="button" class="rf-rd__arrow rf-rd__prev" aria-label="<?php esc_attr_e( 'Previous point', 'refraction' ); ?>">{{{ arrow( 'M15 18l-6-6 6-6' ) }}}</button>
				<button type="button" class="rf-rd__arrow rf-rd__next" aria-label="<?php esc_attr_e( 'Next point', 'refraction' ); ?>">{{{ arrow( 'M9 18l6-6-6-6' ) }}}</button>
			</div>
		</div>
		<?php
	}
}

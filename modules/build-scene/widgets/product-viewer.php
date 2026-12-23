<?php
namespace Refraction\Modules\BuildScene\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Typography;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Modules\BuildScene\Classes\Glb_File;
use Refraction\Modules\BuildScene\Module;
use Refraction\Repeater;
use Refraction\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * 3D Product Viewer: a product visitors turn and look at closely, with points on it that open a card (a title, a text and
 * a button). Works with any .glb model or the built-in sample chair. See docs/refraction/product-viewer.md.
 */
class Product_Viewer extends Widget_Base {

	/** Settings of the view alone: in the editor the running viewer takes them at once, without drawing the widget again. */
	const LIVE = [ 'start_angle', 'start_tilt', 'start_size', 'spin', 'spin_speed', 'light', 'light_strength', 'shadow', 'can_tilt', 'max_zoom' ];

	const TOOLS = [ 'zoom', 'spin', 'reset', 'full' ];

	public function get_name() {
		return 'product-viewer';
	}

	public function get_title() {
		return esc_html__( '3D Product Viewer', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-slider-3d';
	}

	public function get_categories() {
		return [ 'refraction-advanced' ];
	}

	public function get_keywords() {
		return [ '3d', 'product', 'model', 'glb', 'viewer', '360', 'turn', 'zoom', 'hotspot', 'shop' ];
	}

	public function get_script_depends(): array {
		return [ Module::VIEWER ];
	}

	public function get_style_depends(): array {
		return array_merge( [ Module::VIEWER ], Part_Controls::style_depends( 'button' ) );
	}

	public function has_widget_inner_wrapper(): bool {
		return false;
	}

	protected function register_controls() {
		$this->register_model_controls();
		$this->register_point_controls();
		$this->register_view_controls();
		$this->register_visitor_controls();
		$this->register_stage_style();
		$this->register_marker_style();
		$this->register_card_style();
		$this->register_tool_style();
	}

	/** A name for the settings below it (a group in the panel, see modules/panel-categories). */
	private function group( string $id, string $label, array $condition = [] ): void {
		$this->add_control( $id, array_filter( [
			'label' => $label,
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
			'classes' => 'rf-panel-category',
			'condition' => $condition,
		] ) );
	}

	private function slider( string $label, float $min, float $max, float $default, float $step = 1 ): array {
		return [
			'label' => $label,
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => $min, 'max' => $max, 'step' => $step ] ],
			'default' => [ 'size' => $default ],
		];
	}

	private function pixels( string $label, float $min, float $max, float $default, array $selectors ): array {
		return [ 'size_units' => [ 'px' ], 'default' => [ 'unit' => 'px', 'size' => $default ], 'selectors' => $selectors ] + $this->slider( $label, $min, $max, $default );
	}

	private function color( string $label, string $variable ): array {
		return [
			'label' => $label,
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rfpv' => $variable . ': {{VALUE}};' ],
		];
	}

	// ------------------------------------------------------------------ Content

	private function register_model_controls(): void {
		$this->start_controls_section( 'section_model', [ 'label' => esc_html__( 'Model', 'refraction' ) ] );
		$this->add_control( 'source', [
			'label' => esc_html__( 'Product', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'sample',
			'options' => [ 'sample' => esc_html__( 'Sample chair', 'refraction' ), 'media' => esc_html__( 'My own 3D model', 'refraction' ) ],
		] );
		$this->add_control( 'model', [
			'label' => esc_html__( '3D model (.glb)', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'media_types' => [ Glb_File::MIME ],
			'condition' => [ 'source' => 'media' ],
			'description' => esc_html__( 'One .glb file with its materials inside. Under 5 MB opens quickly on phones; Draco and Meshopt compressed files work too.', 'refraction' ),
		] );
		$this->add_control( 'label', [
			'label' => esc_html__( 'Description for screen readers', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'The product in 3D', 'refraction' ),
			'label_block' => true,
			'dynamic' => [ 'active' => true ],
		] );
		$this->add_control( 'poster', [
			'label' => esc_html__( 'Picture', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'dynamic' => [ 'active' => true ],
			'description' => esc_html__( 'Seen until the 3D model is there, and in browsers that cannot show 3D.', 'refraction' ),
		] );
		$this->add_control( 'load', [
			'label' => esc_html__( 'Load The 3D', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'near',
			'options' => [ 'near' => esc_html__( 'When it comes into view', 'refraction' ), 'click' => esc_html__( 'When its button is pressed', 'refraction' ) ],
			'description' => esc_html__( 'In the editor the model always loads.', 'refraction' ),
		] );
		$this->add_control( 'load_text', [
			'label' => esc_html__( 'Button Text', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'View in 3D', 'refraction' ),
			'condition' => [ 'load' => 'click' ],
		] );
		$this->add_responsive_control( 'height', [
			'label' => esc_html__( 'Height', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'vh' ],
			'range' => [ 'px' => [ 'min' => 240, 'max' => 1100 ], 'vh' => [ 'min' => 30, 'max' => 100 ] ],
			'default' => [ 'unit' => 'px', 'size' => 620 ],
			'tablet_default' => [ 'unit' => 'px', 'size' => 540 ],
			'mobile_default' => [ 'unit' => 'px', 'size' => 480 ],
			'selectors' => [ '{{WRAPPER}} .rfpv' => '--rfpv-height: {{SIZE}}{{UNIT}};' ],
		] );
		$this->end_controls_section();
	}

	private function register_point_controls(): void {
		$this->start_controls_section( 'section_points', [ 'label' => esc_html__( 'Points', 'refraction' ) ] );
		$this->add_control( 'add_point', [
			'type' => Controls_Manager::BUTTON,
			'label' => esc_html__( 'On the product', 'refraction' ),
			'text' => esc_html__( 'Place A Point', 'refraction' ),
			'event' => 'refraction:product-viewer:add',
			'description' => esc_html__( 'Press, then click the product in the preview. Drag a point there to move it.', 'refraction' ),
		] );

		$row = new Repeater();
		$row->add_control( 'point_title', [
			'label' => esc_html__( 'Title', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'dynamic' => [ 'active' => true ],
		] );
		$row->add_control( 'point_text', [
			'label' => esc_html__( 'Text', 'refraction' ),
			'type' => Controls_Manager::TEXTAREA,
			'rows' => 4,
			'dynamic' => [ 'active' => true ],
		] );
		$row->add_control( 'link', [
			'label' => esc_html__( 'Button Link', 'refraction' ),
			'type' => Controls_Manager::URL,
			'dynamic' => [ 'active' => true ],
			'description' => esc_html__( 'Empty: no button.', 'refraction' ),
		] );
		$row->add_control( 'link_text', [
			'label' => esc_html__( 'Button Text', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Learn more', 'refraction' ),
			'dynamic' => [ 'active' => true ],
			'condition' => [ 'link[url]!' => '' ],
		] );
		$row->add_control( 'turn', [
			'label' => esc_html__( 'Turn The Product To It', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'separator' => 'before',
		] );
		$row->add_control( 'zoom', $this->slider( esc_html__( 'Come Closer', 'refraction' ), 1, 4, 1.4, 0.1 ) );
		// Where it is on the product: written by the editor's script (a click or a drag in the preview).
		$row->add_control( 'place', [ 'type' => Controls_Manager::HIDDEN, 'default' => '' ] );

		$this->add_control( 'points', [
			'label' => esc_html__( 'Points', 'refraction' ),
			'type' => Controls_Manager::REPEATER,
			'fields' => $row->get_controls(),
			'title_field' => '{{ point_title }}',
			'separator' => 'before',
			'default' => [
				[ 'point_title' => esc_html__( 'Wool cushions', 'refraction' ), 'point_text' => esc_html__( 'Woven from new wool. The covers come off for cleaning.', 'refraction' ), 'place' => '0.13 0.306 -0.252 0 0.294 0.956' ],
				[ 'point_title' => esc_html__( 'Wide armrests', 'refraction' ), 'point_text' => esc_html__( 'Flat on top, with room for a cup and a book.', 'refraction' ), 'place' => '0.466 0.178 0.326 0 0.999 -0.035' ],
				[ 'point_title' => esc_html__( 'Solid oak legs', 'refraction' ), 'point_text' => esc_html__( 'Turned from one piece and finished with oil.', 'refraction' ), 'place' => '-0.496 -0.367 0.522 -0.128 0.109 0.986' ],
			],
		] );
		$this->end_controls_section();

		// The words and link are the point's own; the size and icon are the Button widget's.
		Part_Controls::add( $this, 'button', 'pb', [ 'section_button' => [ 'label' => esc_html__( 'Card Button', 'refraction' ) ] ], [
			'defaults' => [ 'size' => 'sm' ],
			'exclude' => [ 'text', 'link', 'button_css_id' ],
		] );
	}

	private function register_view_controls(): void {
		$this->start_controls_section( 'section_view', [ 'label' => esc_html__( 'View And Light', 'refraction' ) ] );
		$this->add_control( 'use_view', [
			'type' => Controls_Manager::BUTTON,
			'label' => esc_html__( 'Starting view', 'refraction' ),
			'text' => esc_html__( 'Use The View I See Now', 'refraction' ),
			'event' => 'refraction:product-viewer:view',
			'description' => esc_html__( 'Turn the product in the preview until it looks right, then press.', 'refraction' ),
		] );
		$live = [ 'render_type' => 'none' ];
		$this->add_control( 'start_angle', $live + $this->slider( esc_html__( 'Turned (degrees)', 'refraction' ), -180, 180, 30 ) );
		$this->add_control( 'start_tilt', $live + $this->slider( esc_html__( 'Seen From Above (degrees)', 'refraction' ), 0, 80, 14 ) );
		$this->add_control( 'start_size', $live + $this->slider( esc_html__( 'Size (%)', 'refraction' ), 50, 250, 100 ) );

		$this->group( 'group_spin', esc_html__( 'Turning by itself', 'refraction' ) );
		$this->add_control( 'spin', $live + [
			'label' => esc_html__( 'Turn Slowly', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Stops while someone uses it, and for visitors who ask for less motion.', 'refraction' ),
		] );
		$this->add_control( 'spin_speed', $live + [ 'condition' => [ 'spin' => 'yes' ] ] + $this->slider( esc_html__( 'Degrees Per Second', 'refraction' ), 2, 60, 14 ) );

		$this->group( 'group_light', esc_html__( 'Light', 'refraction' ) );
		$this->add_control( 'light', $live + [
			'label' => esc_html__( 'Light', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'studio',
			'options' => [ 'studio' => esc_html__( 'Studio', 'refraction' ), 'daylight' => esc_html__( 'Daylight', 'refraction' ), 'dusk' => esc_html__( 'Dusk', 'refraction' ) ],
		] );
		$this->add_control( 'light_strength', $live + $this->slider( esc_html__( 'Brightness (%)', 'refraction' ), 30, 200, 100 ) );
		$this->add_control( 'shadow', $live + [
			'label' => esc_html__( 'Shadow On The Floor', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
		] );
		$this->end_controls_section();
	}

	private function register_visitor_controls(): void {
		$this->start_controls_section( 'section_visitors', [ 'label' => esc_html__( 'What Visitors Can Do', 'refraction' ) ] );
		$this->add_control( 'can_tilt', [
			'label' => esc_html__( 'Look From Above', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'render_type' => 'none',
			'description' => esc_html__( 'Dragging up and down. On a phone that scrolls the page, except in the full window.', 'refraction' ),
		] );
		$this->add_control( 'can_zoom', [
			'label' => esc_html__( 'Zoom', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Two fingers, Ctrl and the mouse wheel, or the buttons. The wheel alone always scrolls the page.', 'refraction' ),
		] );
		$this->add_control( 'max_zoom', [ 'render_type' => 'none', 'condition' => [ 'can_zoom' => 'yes' ] ] + $this->slider( esc_html__( 'Closest Zoom (times)', 'refraction' ), 1.5, 6, 3, 0.5 ) );
		$this->add_control( 'tools', [
			'label' => esc_html__( 'Buttons', 'refraction' ),
			'type' => Controls_Manager::SELECT2,
			'multiple' => true,
			'label_block' => true,
			'default' => [ 'zoom', 'spin', 'full' ],
			'options' => [
				'zoom' => esc_html__( 'Closer and further', 'refraction' ),
				'spin' => esc_html__( 'Stop and start turning', 'refraction' ),
				'reset' => esc_html__( 'Back to the start', 'refraction' ),
				'full' => esc_html__( 'Full window (on the site)', 'refraction' ),
			],
		] );
		$this->add_control( 'tools_place', [
			'label' => esc_html__( 'Buttons Position', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'bottom-end',
			'options' => [
				'bottom-end' => esc_html__( 'Bottom, right', 'refraction' ),
				'bottom-center' => esc_html__( 'Bottom, middle', 'refraction' ),
				'bottom-start' => esc_html__( 'Bottom, left', 'refraction' ),
				'top-end' => esc_html__( 'Top, right', 'refraction' ),
			],
			'condition' => [ 'tools!' => [] ],
		] );
		$this->add_control( 'hint', [
			'label' => esc_html__( 'Hint', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Drag to turn', 'refraction' ),
			'description' => esc_html__( 'Goes away at the first touch. Empty: no hint.', 'refraction' ),
		] );
		$this->end_controls_section();
	}

	// -------------------------------------------------------------------- Style

	private function register_stage_style(): void {
		$this->start_controls_section( 'section_style_stage', [ 'label' => esc_html__( 'Stage', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_group_control( \Refraction\Group_Control_Background::get_type(), [
			'name' => 'stage_background',
			'types' => [ 'classic', 'gradient' ],
			'selector' => '{{WRAPPER}} .rfpv-stage',
		] );
		$this->add_responsive_control( 'stage_radius', [
			'label' => esc_html__( 'Border Radius', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%', 'em' ],
			'separator' => 'before',
			'selectors' => [ '{{WRAPPER}} .rfpv-stage' => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_control( 'hint_color', $this->color( esc_html__( 'Hint Color', 'refraction' ), '--rfpv-hint' ) );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'hint_typography', 'label' => esc_html__( 'Hint Typography', 'refraction' ), 'selector' => '{{WRAPPER}} .rfpv-hint' ] );
		$this->end_controls_section();
	}

	private function register_marker_style(): void {
		$this->start_controls_section( 'section_style_points', [ 'label' => esc_html__( 'Points', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_control( 'point_look', [
			'label' => esc_html__( 'Sign', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'plus',
			'options' => [ 'plus' => esc_html__( 'Plus', 'refraction' ), 'dot' => esc_html__( 'Dot', 'refraction' ), 'number' => esc_html__( 'Number', 'refraction' ) ],
		] );
		$this->add_responsive_control( 'point_size', $this->pixels( esc_html__( 'Size', 'refraction' ), 16, 64, 34, [ '{{WRAPPER}} .rfpv' => '--rfpv-point: {{SIZE}}{{UNIT}};' ] ) );
		$this->add_control( 'point_pulse', [
			'label' => esc_html__( 'Pulse', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
		] );
		$this->start_controls_tabs( 'point_tabs' );
		$this->start_controls_tab( 'point_normal', [ 'label' => esc_html__( 'Normal', 'refraction' ) ] );
		$this->add_control( 'point_color', $this->color( esc_html__( 'Sign Color', 'refraction' ), '--rfpv-point-ink' ) );
		$this->add_control( 'point_background', $this->color( esc_html__( 'Background Color', 'refraction' ), '--rfpv-point-bg' ) );
		$this->end_controls_tab();
		$this->start_controls_tab( 'point_active', [ 'label' => esc_html__( 'Hover And Open', 'refraction' ) ] );
		$this->add_control( 'point_color_active', $this->color( esc_html__( 'Sign Color', 'refraction' ), '--rfpv-point-ink-on' ) );
		$this->add_control( 'point_background_active', $this->color( esc_html__( 'Background Color', 'refraction' ), '--rfpv-point-bg-on' ) );
		$this->end_controls_tab();
		$this->end_controls_tabs();
		$this->end_controls_section();
	}

	private function register_card_style(): void {
		$card = '{{WRAPPER}} .rfpv-card';
		$this->start_controls_section( 'section_style_card', [ 'label' => esc_html__( 'Card', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_control( 'card_width', $this->pixels( esc_html__( 'Width', 'refraction' ), 180, 420, 280, [ '{{WRAPPER}} .rfpv' => '--rfpv-card: {{SIZE}}{{UNIT}};' ] ) + [ 'description' => esc_html__( 'On a narrow screen the card lies along the bottom.', 'refraction' ) ] );
		$this->add_control( 'card_background', $this->color( esc_html__( 'Background Color', 'refraction' ), '--rfpv-card-bg' ) );
		$this->add_responsive_control( 'card_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ $card => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_control( 'card_radius', $this->pixels( esc_html__( 'Border Radius', 'refraction' ), 0, 40, 14, [ '{{WRAPPER}} .rfpv' => '--rfpv-card-radius: {{SIZE}}{{UNIT}};' ] ) );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'card_shadow', 'selector' => $card ] );
		$this->group( 'group_card_text', esc_html__( 'Title and text', 'refraction' ) );
		$this->add_control( 'title_color', $this->color( esc_html__( 'Title Color', 'refraction' ), '--rfpv-title' ) );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'title_typography', 'label' => esc_html__( 'Title Typography', 'refraction' ), 'selector' => '{{WRAPPER}} .rfpv .rfpv-title' ] );
		$this->add_control( 'text_color', $this->color( esc_html__( 'Text Color', 'refraction' ), '--rfpv-text' ) );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'text_typography', 'label' => esc_html__( 'Text Typography', 'refraction' ), 'selector' => '{{WRAPPER}} .rfpv .rfpv-text' ] );
		$this->end_controls_section();

		Part_Controls::add( $this, 'button', 'pb', [
			'section_style' => [ 'label' => esc_html__( 'Card Button', 'refraction' ) ],
			'section_style_icon' => [ 'label' => esc_html__( 'Card Button Icon', 'refraction' ) ],
		] );
	}

	private function register_tool_style(): void {
		$this->start_controls_section( 'section_style_tools', [ 'label' => esc_html__( 'Buttons', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_control( 'tool_size', $this->pixels( esc_html__( 'Size', 'refraction' ), 32, 64, 42, [ '{{WRAPPER}} .rfpv' => '--rfpv-tool: {{SIZE}}{{UNIT}};' ] ) );
		$this->add_control( 'tool_radius', $this->pixels( esc_html__( 'Border Radius', 'refraction' ), 0, 32, 32, [ '{{WRAPPER}} .rfpv' => '--rfpv-tool-radius: {{SIZE}}{{UNIT}};' ] ) );
		$this->start_controls_tabs( 'tool_tabs' );
		$this->start_controls_tab( 'tool_normal', [ 'label' => esc_html__( 'Normal', 'refraction' ) ] );
		$this->add_control( 'tool_color', $this->color( esc_html__( 'Icon Color', 'refraction' ), '--rfpv-tool-ink' ) );
		$this->add_control( 'tool_background', $this->color( esc_html__( 'Background Color', 'refraction' ), '--rfpv-tool-bg' ) );
		$this->end_controls_tab();
		$this->start_controls_tab( 'tool_hover', [ 'label' => esc_html__( 'Hover', 'refraction' ) ] );
		$this->add_control( 'tool_color_hover', $this->color( esc_html__( 'Icon Color', 'refraction' ), '--rfpv-tool-ink-on' ) );
		$this->add_control( 'tool_background_hover', $this->color( esc_html__( 'Background Color', 'refraction' ), '--rfpv-tool-bg-on' ) );
		$this->end_controls_tab();
		$this->end_controls_tabs();
		$this->end_controls_section();
	}

	// ------------------------------------------------------------------- Output

	/** A place as the editor's script writes it: six numbers. Anything else is no place (the viewer then finds one). */
	public static function clean_place( $place ): string {
		$place = is_string( $place ) ? trim( $place ) : '';

		return preg_match( '/^-?\d{1,2}(\.\d{1,4})?( -?\d{1,2}(\.\d{1,4})?){5}$/', $place ) ? $place : '';
	}

	/**
	 * Editor data binding for one text of a point: typing changes it in place, without drawing the widget again
	 * (docs/refraction/lessons.md). An emptied text still draws the widget again.
	 */
	private function bind( string $setting, int $index ): string {
		return sprintf(
			' data-binding-type="repeater-item" data-binding-repeater-name="points" data-binding-index="%d" data-binding-setting="%s" data-binding-config="%s"',
			$index,
			esc_attr( $setting ),
			esc_attr( (string) wp_json_encode( [ $setting => [ 'editType' => 'lines', 'emptyRenders' => true ] ] ) )
		);
	}

	private function icon( string $name ): string {
		$paths = [
			'plus' => '<path d="M12 5v14M5 12h14"/>',
			'minus' => '<path d="M5 12h14"/>',
			'close' => '<path d="M6 6l12 12M18 6L6 18"/>',
			'reset' => '<path d="M4 5v5h5"/><path d="M4.6 10a8 8 0 1 1-.4 4"/>',
			'pause' => '<path d="M9 6v12M15 6v12"/>',
			'play' => '<path d="M8 5.5v13l10.5-6.5z"/>',
			'full' => '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
		];

		return '<svg class="rfpv-icon rfpv-icon-' . $name . '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' . $paths[ $name ] . '</svg>';
	}

	private function tool_button( string $tool, string $label, string $icons, array $data = [] ): string {
		$attributes = '';

		foreach ( $data as $key => $value ) {
			$attributes .= ' data-' . $key . '="' . esc_attr( $value ) . '"';
		}

		return '<button type="button" class="rfpv-tool" data-tool="' . $tool . '" aria-label="' . esc_attr( $label ) . '" title="' . esc_attr( $label ) . '"' . $attributes . '>' . $icons . '</button>';
	}

	private function tools( array $s ): string {
		$chosen = array_intersect( self::TOOLS, (array) ( $s['tools'] ?? [] ) );
		$html = '';

		if ( in_array( 'zoom', $chosen, true ) && 'yes' === ( $s['can_zoom'] ?? 'yes' ) ) {
			$html .= $this->tool_button( 'out', __( 'Further away', 'refraction' ), $this->icon( 'minus' ) );
			$html .= $this->tool_button( 'in', __( 'Closer', 'refraction' ), $this->icon( 'plus' ) );
		}

		if ( in_array( 'spin', $chosen, true ) ) {
			$stop = __( 'Stop turning', 'refraction' );
			$html .= $this->tool_button( 'spin', $stop, $this->icon( 'pause' ) . $this->icon( 'play' ), [ 'pause' => $stop, 'play' => __( 'Start turning', 'refraction' ) ] );
		}

		if ( in_array( 'reset', $chosen, true ) ) {
			$html .= $this->tool_button( 'reset', __( 'Back to the start', 'refraction' ), $this->icon( 'reset' ) );
		}

		if ( in_array( 'full', $chosen, true ) ) {
			$open = __( 'Full window', 'refraction' );
			$html .= $this->tool_button( 'full', $open, $this->icon( 'full' ) . $this->icon( 'close' ), [ 'open' => $open, 'close' => __( 'Close the full window', 'refraction' ) ] );
		}

		return '' === $html ? '' : '<div class="rfpv-tools" role="group" aria-label="' . esc_attr__( '3D view', 'refraction' ) . '">' . $html . '</div>';
	}

	private function point( array $s, array $row, int $index ): string {
		$title = trim( (string) ( $row['point_title'] ?? '' ) );
		$text = trim( (string) ( $row['point_text'] ?? '' ) );
		$url = trim( (string) ( $row['link']['url'] ?? '' ) );
		$words = trim( (string) ( $row['link_text'] ?? '' ) );
		$id = 'rfpv-' . $this->get_id() . '-' . $index;
		/* translators: %d: number of the point on the product. */
		$name = '' !== $title ? $title : sprintf( __( 'Point %d', 'refraction' ), $index );
		$look = $s['point_look'] ?? 'plus';
		$sign = 'number' === $look ? '<span class="rfpv-sign">' . $index . '</span>' : ( 'dot' === $look ? '<span class="rfpv-sign rfpv-sign--dot"></span>' : $this->icon( 'plus' ) );
		$card = '';

		if ( '' !== $title ) {
			$card .= '<h3 class="rfpv-title"' . $this->bind( 'point_title', $index ) . '>' . esc_html( $title ) . '</h3>';
		}

		if ( '' !== $text ) {
			$card .= '<p class="rfpv-text"' . $this->bind( 'point_text', $index ) . '>' . nl2br( esc_html( $text ) ) . '</p>';
		}

		if ( '' !== $url && '' !== $words ) {
			$card .= Part_Render::html( $this, 'button', 'pb', $s, [ 'text' => $words, 'link' => $row['link'] ], [ 'rfpv-button' ] );
		}

		if ( '' !== $card ) {
			$card = '<div class="rfpv-card" id="' . esc_attr( $id ) . '" role="group" aria-label="' . esc_attr( $name ) . '" tabindex="-1" hidden>'
				. '<button type="button" class="rfpv-close" aria-label="' . esc_attr__( 'Close', 'refraction' ) . '">' . $this->icon( 'close' ) . '</button>' . $card . '</div>';
		}

		$zoom = $row['zoom']['size'] ?? '';

		return '<div class="rfpv-item" data-row="' . esc_attr( (string) ( $row['_id'] ?? $index ) ) . '" data-place="' . esc_attr( self::clean_place( $row['place'] ?? '' ) ) . '"'
			. ' data-turn="' . ( 'yes' === ( $row['turn'] ?? 'yes' ) ? '1' : '0' ) . '" data-zoom="' . esc_attr( is_numeric( $zoom ) ? (string) max( 1, min( 4, (float) $zoom ) ) : '1.4' ) . '">'
			. '<button type="button" class="rfpv-point" aria-label="' . esc_attr( $name ) . '" aria-expanded="false"' . ( '' !== $card ? ' aria-controls="' . esc_attr( $id ) . '"' : '' ) . '>' . $sign . '</button>'
			. $card . '</div>';
	}

	protected function render() {
		$s = $this->get_settings_for_display();
		$source = 'media' === ( $s['source'] ?? 'sample' ) ? 'media' : 'sample';
		$model = (string) ( $s['model']['url'] ?? '' );
		$poster = (string) ( $s['poster']['url'] ?? '' );
		$load = 'click' === ( $s['load'] ?? '' ) ? 'click' : 'near';
		$label = (string) ( $s['label'] ?? '' );
		$hint = trim( (string) ( $s['hint'] ?? '' ) );
		$places = [ 'bottom-end', 'bottom-center', 'bottom-start', 'top-end' ];
		$place = in_array( $s['tools_place'] ?? '', $places, true ) ? $s['tools_place'] : 'bottom-end';
		$config = [
			'source' => $source,
			'model' => 'media' === $source && Glb_File::is_model_url( $model ) ? $model : '',
			'load' => $load,
			'settings' => array_intersect_key( $s, array_flip( array_merge( self::LIVE, [ 'can_zoom' ] ) ) ),
		];
		$classes = 'rfpv rfpv--tools-' . $place . ( 'yes' === ( $s['point_pulse'] ?? 'yes' ) ? ' rfpv--pulse' : '' );
		$points = '';

		foreach ( array_values( (array) ( $s['points'] ?? [] ) ) as $i => $row ) {
			$points .= $this->point( $s, (array) $row, $i + 1 );
		}

		$html = '<div class="' . esc_attr( $classes ) . '" data-rfpv="' . esc_attr( (string) wp_json_encode( $config ) ) . '"><div class="rfpv-stage">';

		if ( '' !== $poster ) {
			$html .= '<img class="rfpv-poster" src="' . esc_url( $poster ) . '" alt="' . esc_attr( $label ) . '" loading="lazy">';
		}

		$html .= '<canvas class="rfpv-canvas" role="application" tabindex="0" aria-label="' . esc_attr( $label ) . '" aria-roledescription="' . esc_attr__( '3D view: arrow keys turn it, plus and minus zoom', 'refraction' ) . '"></canvas>';
		$html .= '<div class="rfpv-points">' . $points . '</div>';
		$html .= '' !== $hint ? '<p class="rfpv-hint" aria-hidden="true">' . esc_html( $hint ) . '</p>' : '';
		$html .= $this->tools( $s );

		if ( 'click' === $load ) {
			$words = trim( (string) ( $s['load_text'] ?? '' ) );
			$html .= '<button type="button" class="rfpv-start">' . esc_html( '' !== $words ? $words : __( 'View in 3D', 'refraction' ) ) . '</button>';
		}

		$html .= '<span class="rfpv-load" aria-hidden="true"></span><p class="rfpv-status" role="status"></p></div></div>';

		echo $html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Every value is escaped above; the button is the core Button's own output.
	}
}

<?php
namespace Refraction\Modules\Popups\Traits;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Background;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The Popup settings (0.169.0, moved from the Popup document): Layout, Overlay, Box, Close Button, Animation,
 * Behavior and Triggers, with the same `rp_` ids. Used by the Popup template and by the Sidebar Panel's "Popup"
 * placement, so a change here reaches both.
 *
 * The class says where each section goes (`rp_section()`: tab and conditions), what the selectors point at
 * (`rp_selector()`: box, layer, overlay, close) and which settings it leaves out (`rp_skip()`).
 */
trait Popup_Controls {

	/** Starts a section of the group (layout, overlay, box, close, animation, behavior, triggers). */
	abstract protected function rp_section( string $id, string $label, string $group ): void;

	/** The selector of a part: box, layer, overlay or close. */
	abstract protected function rp_selector( string $part ): string;

	/** Settings this class leaves out (it has its own), by id. */
	protected function rp_skip(): array {
		return [];
	}

	/** Defaults this class changes (a dark panel wants no dark close icon), by id. */
	protected function rp_defaults(): array {
		return [];
	}

	private function rp_default( string $id, $value ) {
		return array_key_exists( $id, $this->rp_defaults() ) ? $this->rp_defaults()[ $id ] : $value;
	}

	/** Adds a responsive control unless it is skipped. */
	protected function rp_add( string $id, array $args ): void {
		if ( ! in_array( $id, $this->rp_skip(), true ) ) {
			$this->add_responsive_control( $id, $args );
		}
	}

	protected function register_popup_layout_controls(): void {
		$box = $this->rp_selector( 'box' );
		$layer = $this->rp_selector( 'layer' );

		$this->rp_section( 'refraction_popup_layout', esc_html__( 'Popup Layout', 'refraction' ), 'layout' );

		$this->rp_add( 'rp_width', [
			'label' => esc_html__( 'Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%', 'vw' ],
			'range' => [ 'px' => [ 'min' => 200, 'max' => 1600 ], '%' => [ 'min' => 10, 'max' => 100 ], 'vw' => [ 'min' => 10, 'max' => 100 ] ],
			'default' => [ 'size' => 640, 'unit' => 'px' ],
			'selectors' => [ $box => 'width: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_control( 'rp_height_mode', [
			'label' => esc_html__( 'Height', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'auto',
			'options' => [ 'auto' => esc_html__( 'Fit content', 'refraction' ), 'custom' => esc_html__( 'Custom', 'refraction' ) ],
		] );

		$this->add_responsive_control( 'rp_height', [
			'label' => esc_html__( 'Custom height', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'vh', '%' ],
			'range' => [ 'px' => [ 'min' => 100, 'max' => 1400 ], 'vh' => [ 'min' => 10, 'max' => 100 ], '%' => [ 'min' => 10, 'max' => 100 ] ],
			'default' => [ 'size' => 60, 'unit' => 'vh' ],
			'condition' => [ 'rp_height_mode' => 'custom' ],
			'selectors' => [ $box => 'height: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'rp_pos_h', [
			'label' => esc_html__( 'Horizontal position', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'center',
			'options' => [ 'left' => esc_html__( 'Left', 'refraction' ), 'center' => esc_html__( 'Center', 'refraction' ), 'right' => esc_html__( 'Right', 'refraction' ) ],
			'selectors_dictionary' => [ 'left' => 'flex-start', 'center' => 'center', 'right' => 'flex-end' ],
			'selectors' => [ $layer => 'justify-content: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'rp_pos_v', [
			'label' => esc_html__( 'Vertical position', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'center',
			'options' => [ 'top' => esc_html__( 'Top', 'refraction' ), 'center' => esc_html__( 'Middle', 'refraction' ), 'bottom' => esc_html__( 'Bottom', 'refraction' ) ],
			'selectors_dictionary' => [ 'top' => 'flex-start', 'center' => 'center', 'bottom' => 'flex-end' ],
			'selectors' => [ $layer => 'align-items: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'rp_gap', [
			'label' => esc_html__( 'Distance from the screen edge', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'vw', 'vh' ],
			'default' => [ 'top' => 16, 'right' => 16, 'bottom' => 16, 'left' => 16, 'unit' => 'px', 'isLinked' => true ],
			'selectors' => [ $layer => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );

		$this->rp_add( 'rp_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em', '%' ],
			'default' => [ 'top' => 24, 'right' => 24, 'bottom' => 24, 'left' => 24, 'unit' => 'px', 'isLinked' => true ],
			'selectors' => [ $box => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );

		$this->end_controls_section();
	}

	protected function register_popup_overlay_controls(): void {
		$overlay = $this->rp_selector( 'overlay' );

		$this->rp_section( 'refraction_popup_overlay', esc_html__( 'Overlay', 'refraction' ), 'overlay' );

		$this->add_control( 'rp_overlay_hidden', [
			'label' => esc_html__( 'Hide overlay', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'selectors' => [ $overlay => 'display: none;' ],
		] );

		$this->add_control( 'rp_overlay_color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'default' => 'rgba(15, 18, 30, 0.62)',
			'condition' => [ 'rp_overlay_hidden' => '' ],
			'selectors' => [ $overlay => 'background-color: {{VALUE}};' ],
		] );

		$this->add_control( 'rp_overlay_opacity', [
			'label' => esc_html__( 'Opacity', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 1, 'step' => 0.05 ] ],
			'default' => [ 'size' => 1 ],
			'condition' => [ 'rp_overlay_hidden' => '' ],
			'selectors' => [ $overlay => 'opacity: {{SIZE}};' ],
		] );

		$this->add_control( 'rp_overlay_blur', [
			'label' => esc_html__( 'Background blur (px)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 30 ] ],
			'default' => [ 'size' => 0 ],
			'condition' => [ 'rp_overlay_hidden' => '' ],
			'selectors' => [ $overlay => 'backdrop-filter: blur({{SIZE}}px); -webkit-backdrop-filter: blur({{SIZE}}px);' ],
		] );

		$this->end_controls_section();
	}

	protected function register_popup_box_controls(): void {
		$box = $this->rp_selector( 'box' );

		$this->rp_section( 'refraction_popup_box', esc_html__( 'Popup Box', 'refraction' ), 'box' );

		$this->add_group_control( Group_Control_Background::get_type(), [
			'name' => 'rp_box_background',
			'types' => [ 'classic', 'gradient' ],
			'selector' => $box,
			'fields_options' => [ 'background' => [ 'default' => 'classic' ], 'color' => [ 'default' => '#ffffff' ] ],
		] );

		$this->add_group_control( Group_Control_Border::get_type(), [
			'name' => 'rp_box_border',
			'selector' => $box,
		] );

		$this->add_responsive_control( 'rp_box_radius', [
			'label' => esc_html__( 'Corner radius', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%' ],
			'default' => [ 'top' => 12, 'right' => 12, 'bottom' => 12, 'left' => 12, 'unit' => 'px', 'isLinked' => true ],
			'selectors' => [ $box => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );

		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [
			'name' => 'rp_box_shadow',
			'selector' => $box,
			'fields_options' => [
				'box_shadow_type' => [ 'default' => 'yes' ],
				'box_shadow' => [ 'default' => [ 'horizontal' => 0, 'vertical' => 24, 'blur' => 60, 'spread' => 0, 'color' => 'rgba(15, 18, 30, 0.28)' ] ],
			],
		] );

		$this->end_controls_section();
	}

	protected function register_popup_close_controls(): void {
		$close = $this->rp_selector( 'close' );

		$this->rp_section( 'refraction_popup_close', esc_html__( 'Close Button', 'refraction' ), 'close' );

		$this->add_control( 'rp_show_close', [
			'label' => esc_html__( 'Show close button', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Without a button the popup can still close with the overlay, the Escape key or your own button.', 'refraction' ),
		] );

		$this->add_control( 'rp_close_icon', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'close',
			'options' => [ 'close' => esc_html__( 'Cross', 'refraction' ), 'cancel' => esc_html__( 'Circled cross', 'refraction' ) ],
			'condition' => [ 'rp_show_close' => 'yes' ],
		] );

		$this->add_control( 'rp_close_side', [
			'label' => esc_html__( 'Corner', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'right',
			'options' => [ 'right' => esc_html__( 'Top right', 'refraction' ), 'left' => esc_html__( 'Top left', 'refraction' ) ],
			'selectors_dictionary' => [ 'right' => 'left: auto; right: var(--rp-close-x, 12px);', 'left' => 'right: auto; left: var(--rp-close-x, 12px);' ],
			'selectors' => [ $close => '{{VALUE}}' ],
			'condition' => [ 'rp_show_close' => 'yes' ],
		] );

		$this->add_control( 'rp_close_x', [
			'label' => esc_html__( 'Distance from the side (px, negative = outside)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => -60, 'max' => 60 ] ],
			'default' => [ 'size' => 12 ],
			'selectors' => [ $this->rp_selector( 'box' ) => '--rp-close-x: {{SIZE}}px;' ],
			'condition' => [ 'rp_show_close' => 'yes' ],
		] );

		$this->add_control( 'rp_close_y', [
			'label' => esc_html__( 'Distance from the top (px, negative = outside)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => -60, 'max' => 60 ] ],
			'default' => [ 'size' => 12 ],
			'selectors' => [ $close => 'top: {{SIZE}}px;' ],
			'condition' => [ 'rp_show_close' => 'yes' ],
		] );

		$this->add_control( 'rp_close_size', [
			'label' => esc_html__( 'Icon size (px)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 12, 'max' => 48 ] ],
			'default' => [ 'size' => 22 ],
			'selectors' => [ $close . ' svg' => 'width: {{SIZE}}px; height: {{SIZE}}px;' ],
			'condition' => [ 'rp_show_close' => 'yes' ],
		] );

		$this->add_control( 'rp_close_color', [
			'label' => esc_html__( 'Icon color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'default' => $this->rp_default( 'rp_close_color', '#1d2230' ),
			'selectors' => [ $close => 'color: {{VALUE}};' ],
			'condition' => [ 'rp_show_close' => 'yes' ],
		] );

		$this->add_control( 'rp_close_bg', [
			'label' => esc_html__( 'Background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'default' => '',
			'selectors' => [ $close => 'background-color: {{VALUE}};' ],
			'condition' => [ 'rp_show_close' => 'yes' ],
		] );

		$this->add_control( 'rp_close_color_hover', [
			'label' => esc_html__( 'Icon color on hover', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $close . ':hover, ' . $close . ':focus-visible' => 'color: {{VALUE}};' ],
			'condition' => [ 'rp_show_close' => 'yes' ],
		] );

		$this->add_control( 'rp_close_bg_hover', [
			'label' => esc_html__( 'Background on hover', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $close . ':hover, ' . $close . ':focus-visible' => 'background-color: {{VALUE}};' ],
			'condition' => [ 'rp_show_close' => 'yes' ],
		] );

		$this->add_control( 'rp_close_radius', [
			'label' => esc_html__( 'Corner radius (px)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'default' => [ 'size' => 999 ],
			'selectors' => [ $close => 'border-radius: {{SIZE}}px;' ],
			'condition' => [ 'rp_show_close' => 'yes' ],
		] );

		$this->end_controls_section();
	}

	protected function rp_animation_options(): array {
		return [
			'none' => esc_html__( 'None', 'refraction' ),
			'fade' => esc_html__( 'Fade', 'refraction' ),
			'zoom' => esc_html__( 'Zoom', 'refraction' ),
			'slide-up' => esc_html__( 'Slide up', 'refraction' ),
			'slide-down' => esc_html__( 'Slide down', 'refraction' ),
			'slide-left' => esc_html__( 'Slide from the right', 'refraction' ),
			'slide-right' => esc_html__( 'Slide from the left', 'refraction' ),
		];
	}

	protected function register_popup_animation_controls(): void {
		$this->rp_section( 'refraction_popup_animation', esc_html__( 'Animation', 'refraction' ), 'animation' );

		$this->add_control( 'rp_anim_in', [
			'label' => esc_html__( 'Entrance', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'fade',
			'options' => $this->rp_animation_options(),
		] );

		$this->add_control( 'rp_anim_in_duration', [
			'label' => esc_html__( 'Entrance duration (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'default' => 300,
			'min' => 0,
			'max' => 5000,
			'condition' => [ 'rp_anim_in!' => 'none' ],
		] );

		$this->add_control( 'rp_anim_out', [
			'label' => esc_html__( 'Exit', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'fade',
			'options' => $this->rp_animation_options(),
		] );

		$this->add_control( 'rp_anim_out_duration', [
			'label' => esc_html__( 'Exit duration (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'default' => 200,
			'min' => 0,
			'max' => 5000,
			'condition' => [ 'rp_anim_out!' => 'none' ],
		] );

		$this->add_control( 'rp_anim_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'Animations are skipped for visitors who ask their system for reduced motion.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );

		$this->end_controls_section();
	}

	protected function register_popup_behavior_controls(): void {
		$this->rp_section( 'refraction_popup_behavior', esc_html__( 'Behavior', 'refraction' ), 'behavior' );

		$this->add_control( 'rp_prevent_scroll', [
			'label' => esc_html__( 'Prevent page scroll while open', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
		] );

		$this->add_control( 'rp_close_overlay', [
			'label' => esc_html__( 'Close when the overlay is clicked', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
		] );

		$this->add_control( 'rp_close_esc', [
			'label' => esc_html__( 'Close with the Escape key', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
		] );

		$this->add_control( 'rp_autoclose', [
			'label' => esc_html__( 'Close automatically after (seconds)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'default' => 0,
			'min' => 0,
			'max' => 3600,
			'description' => esc_html__( '0 keeps the popup open until the visitor closes it.', 'refraction' ),
		] );

		$this->add_control( 'rp_a11y_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'The popup is a modal dialog: it is labelled by its first heading, keeps keyboard focus inside while open and returns focus to the element that opened it.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );

		$this->end_controls_section();
	}

	protected function register_popup_trigger_controls(): void {
		$this->rp_section( 'refraction_popup_triggers', esc_html__( 'Triggers', 'refraction' ), 'triggers' );

		$this->add_control( 'rp_triggers_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'Turn on one or more triggers. The first one that fires opens the popup. Links with the Popup dynamic tag, the JavaScript API and the refraction:popup:open event work without a trigger.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );

		$this->add_control( 'rp_trigger_load', [ 'label' => esc_html__( 'On page load', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'separator' => 'before' ] );
		$this->add_control( 'rp_load_delay', [ 'label' => esc_html__( 'Delay (seconds)', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'default' => 0, 'min' => 0, 'max' => 3600, 'condition' => [ 'rp_trigger_load' => 'yes' ] ] );

		$this->add_control( 'rp_trigger_scroll', [ 'label' => esc_html__( 'On scroll', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'separator' => 'before' ] );
		$this->add_control( 'rp_scroll_mode', [
			'label' => esc_html__( 'Scrolled to', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'percent',
			'options' => [ 'percent' => esc_html__( 'A percentage of the page', 'refraction' ), 'element' => esc_html__( 'An element', 'refraction' ) ],
			'condition' => [ 'rp_trigger_scroll' => 'yes' ],
		] );
		$this->add_control( 'rp_scroll_percent', [ 'label' => esc_html__( 'Percentage', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'default' => 50, 'min' => 0, 'max' => 100, 'condition' => [ 'rp_trigger_scroll' => 'yes', 'rp_scroll_mode' => 'percent' ] ] );
		$this->add_control( 'rp_scroll_selector', [ 'label' => esc_html__( 'Element CSS selector', 'refraction' ), 'type' => Controls_Manager::TEXT, 'placeholder' => '#pricing', 'condition' => [ 'rp_trigger_scroll' => 'yes', 'rp_scroll_mode' => 'element' ] ] );

		$this->add_control( 'rp_trigger_scroll_up', [ 'label' => esc_html__( 'On scroll back up', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'separator' => 'before', 'description' => esc_html__( 'Fires when the visitor scrolls up after reading down the page.', 'refraction' ) ] );
		$this->add_control( 'rp_scroll_up_distance', [ 'label' => esc_html__( 'Scroll up by (px)', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'default' => 120, 'min' => 20, 'max' => 2000, 'condition' => [ 'rp_trigger_scroll_up' => 'yes' ] ] );

		$this->add_control( 'rp_trigger_click', [ 'label' => esc_html__( 'On click', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'separator' => 'before' ] );
		$this->add_control( 'rp_click_selector', [ 'label' => esc_html__( 'Element CSS selector', 'refraction' ), 'type' => Controls_Manager::TEXT, 'placeholder' => '.open-offer', 'condition' => [ 'rp_trigger_click' => 'yes' ] ] );

		$this->add_control( 'rp_trigger_exit', [ 'label' => esc_html__( 'Exit intent', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'separator' => 'before', 'description' => esc_html__( 'Desktop: the mouse leaves through the top of the window. Touch screens: the back button or a fast scroll up.', 'refraction' ) ] );

		$this->add_control( 'rp_trigger_idle', [ 'label' => esc_html__( 'After inactivity', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'separator' => 'before' ] );
		$this->add_control( 'rp_idle_seconds', [ 'label' => esc_html__( 'Idle for (seconds)', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'default' => 30, 'min' => 1, 'max' => 3600, 'condition' => [ 'rp_trigger_idle' => 'yes' ] ] );

		$this->add_control( 'rp_trigger_views', [ 'label' => esc_html__( 'After page views', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'separator' => 'before', 'description' => esc_html__( 'Counts pages of this browser session on which a popup is loaded.', 'refraction' ) ] );
		$this->add_control( 'rp_views_count', [ 'label' => esc_html__( 'Page views', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'default' => 2, 'min' => 1, 'max' => 1000, 'condition' => [ 'rp_trigger_views' => 'yes' ] ] );

		$this->end_controls_section();
	}
}

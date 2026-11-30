<?php
namespace Refraction\Modules\BeforeAfter\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Css_Filter;
use Refraction\Group_Control_Typography;
use Refraction\Modules\ProWidgets\Base\Pro_Widget;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Before and After (0.150.0): the After picture underneath, the Before picture over it cut at the divider, and a
 * handle on the divider the visitor drags (or the whole picture, or the pointer, or a click) to compare them.
 *
 * The direction is set per screen size: "Horizontal" splits left and right (the divider stands up), "Vertical" splits
 * top and bottom. It is written as custom properties on the widget (--rf-ba-h / --rf-ba-v flags, the flow of the
 * labels, the cursor, the touch direction), so the stylesheet lays out every part from them with no script, and
 * assets/js/frontend/handlers/before-after.js reads the same flags to know which way a drag goes. The starting
 * place, the entrance (a sweep or a nudge, with animejs) and the way it moves are the widget's own.
 */
class Before_After extends Pro_Widget {

	public function get_name() {
		return 'refraction-before-after';
	}

	public function get_title() {
		return esc_html__( 'Before and After', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-image-before-after';
	}

	public function get_keywords() {
		return [ 'before', 'after', 'compare', 'comparison', 'image', 'slider', 'reveal', 'split', 'difference' ];
	}

	public function get_style_depends(): array {
		return [ 'widget-before-after' ];
	}

	/** The shared animejs (its entrance), loaded before the widget's handler runs. */
	public function get_script_depends(): array {
		return [ 'refraction-anime' ];
	}

	protected function is_dynamic_content(): bool {
		return false;
	}

	public function has_widget_inner_wrapper(): bool {
		return false;
	}

	/** The handle's icons, as inline SVG drawn for a horizontal split (the stylesheet turns them for vertical). */
	private static function icons(): array {
		$stroke = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';

		return [
			'chevrons' => '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" ' . $stroke . '/></svg>',
			'arrows' => '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path d="M2 12h20M6 8l-4 4 4 4M18 8l4 4-4 4" ' . $stroke . '/></svg>',
			'triangles' => '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path d="M9 6v12L3 12zM15 6v12l6-6z" fill="currentColor"/></svg>',
			'grip' => '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path d="M9 5v14M12 5v14M15 5v14" ' . $stroke . '/></svg>',
		];
	}

	protected function register_controls() {
		$this->register_content_controls();
		$this->register_image_style_controls();
		$this->register_divider_style_controls();
		$this->register_handle_style_controls();
		$this->register_label_style_controls();
		$this->register_reveal_controls();
	}

	/**
	 * The entrance (0.152.0: Style tab). `rf_reveal_part` puts these at the top of the element's one Reveal animation
	 * section in the panel (assets/dev/js/editor/utils/reveal-parts.js), next to the effects every element has.
	 */
	private function register_reveal_controls(): void {
		$this->start_controls_section( 'section_intro', [
			'label' => esc_html__( 'Reveal animation', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'rf_reveal_part' => true,
		] );

		$this->add_control( 'intro', [
			'label' => esc_html__( 'When it comes into view', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'none',
			'options' => [
				'none' => esc_html__( 'Stay still', 'refraction' ),
				'sweep' => esc_html__( 'Sweep across, then settle', 'refraction' ),
				'nudge' => esc_html__( 'Nudge back and forth', 'refraction' ),
				'reveal' => esc_html__( 'Reveal: start on Before, slide to the starting position', 'refraction' ),
			],
			'description' => esc_html__( 'Not for visitors who ask for less motion.', 'refraction' ),
		] );
		$this->add_control( 'intro_repeat', [
			'label' => esc_html__( 'Play', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'every',
			'options' => [
				'every' => esc_html__( 'Every time it comes into view', 'refraction' ),
				'once' => esc_html__( 'Only the first time', 'refraction' ),
			],
			'condition' => [ 'intro!' => 'none' ],
		] );
		$this->add_control( 'intro_duration', [
			'label' => esc_html__( 'Duration (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 300,
			'max' => 6000,
			'step' => 100,
			'default' => 1600,
			'condition' => [ 'intro!' => 'none' ],
		] );

		$this->end_controls_section();
	}

	private function register_content_controls(): void {
		$this->start_controls_section( 'section_images', [ 'label' => esc_html__( 'Pictures', 'refraction' ) ] );

		foreach ( [ 'before' => esc_html__( 'Before', 'refraction' ), 'after' => esc_html__( 'After', 'refraction' ) ] as $key => $label ) {
			$this->add_control( $key . '_image', [
				'label' => $label,
				'type' => Controls_Manager::MEDIA,
				'default' => [ 'url' => Utils::get_placeholder_image_src() ],
				'dynamic' => [ 'active' => true ],
			] );
			$this->add_control( $key . '_label', [
				/* translators: %s: Before or After. */
				'label' => sprintf( esc_html__( '%s label', 'refraction' ), $label ),
				'type' => Controls_Manager::TEXT,
				'default' => $label,
				'dynamic' => [ 'active' => true ],
			] );
		}

		$this->add_control( 'image_size', [
			'label' => esc_html__( 'Picture size', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'large',
			'options' => [
				'medium' => esc_html__( 'Medium', 'refraction' ),
				'medium_large' => esc_html__( 'Medium large', 'refraction' ),
				'large' => esc_html__( 'Large', 'refraction' ),
				'full' => esc_html__( 'Full', 'refraction' ),
			],
			'separator' => 'before',
			'description' => esc_html__( 'Use two pictures of the same size and framing, so the split lines up.', 'refraction' ),
		] );

		$this->end_controls_section();

		$this->start_controls_section( 'section_layout', [ 'label' => esc_html__( 'Split and handle', 'refraction' ) ] );

		$flags = [
			'horizontal' => '--rf-ba-h: 1; --rf-ba-v: 0; --rf-ba-flow: row; --rf-ba-cursor: ew-resize; --rf-ba-touch: pan-y; --rf-ba-turn: 0deg;',
			'vertical' => '--rf-ba-h: 0; --rf-ba-v: 1; --rf-ba-flow: column; --rf-ba-cursor: ns-resize; --rf-ba-touch: pan-x; --rf-ba-turn: 90deg;',
		];
		$this->add_responsive_control( 'orientation', [
			'label' => esc_html__( 'Direction', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'horizontal' => [ 'title' => esc_html__( 'Horizontal: side by side, drag left and right', 'refraction' ), 'icon' => 'rficon-h-align-stretch' ],
				'vertical' => [ 'title' => esc_html__( 'Vertical: top and bottom, drag up and down', 'refraction' ), 'icon' => 'rficon-v-align-stretch' ],
			],
			'default' => 'horizontal',
			'toggle' => false,
			'selectors_dictionary' => $flags,
			'selectors' => [ '{{WRAPPER}} .rf-ba' => '{{VALUE}}' ],
			'description' => esc_html__( 'Per screen size: for example side by side on a computer, top and bottom on a phone.', 'refraction' ),
		] );

		$this->add_responsive_control( 'start', [
			'label' => esc_html__( 'Starting position', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%' ],
			'range' => [ '%' => [ 'min' => 0, 'max' => 100 ] ],
			'default' => [ 'unit' => '%', 'size' => 50 ],
			'selectors' => [ '{{WRAPPER}} .rf-ba' => '--rf-ba-start: {{SIZE}};' ],
			'description' => esc_html__( 'How much of the Before picture shows when the page opens.', 'refraction' ),
		] );

		$this->add_control( 'move', [
			'label' => esc_html__( 'The visitor moves it', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'drag',
			'options' => [
				'drag' => esc_html__( 'By dragging anywhere on the picture', 'refraction' ),
				'handle' => esc_html__( 'By dragging the handle only', 'refraction' ),
				'hover' => esc_html__( 'By pointing: it follows the mouse', 'refraction' ),
				'click' => esc_html__( 'By clicking where it should go (or dragging)', 'refraction' ),
			],
			'description' => esc_html__( 'On touch screens it is always dragged. The keyboard moves it too (arrows, Home, End).', 'refraction' ),
		] );

		$this->add_control( 'handle_icon', [
			'label' => esc_html__( 'Handle icon', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'chevrons',
			'separator' => 'before',
			'options' => [
				'chevrons' => esc_html__( 'Chevrons', 'refraction' ),
				'arrows' => esc_html__( 'Arrows', 'refraction' ),
				'triangles' => esc_html__( 'Triangles', 'refraction' ),
				'grip' => esc_html__( 'Grip lines', 'refraction' ),
				'custom' => esc_html__( 'My own icon', 'refraction' ),
				'none' => esc_html__( 'None', 'refraction' ),
			],
		] );
		$this->add_control( 'handle_custom_icon', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'default' => [ 'value' => 'fas fa-arrows-alt-h', 'library' => 'fa-solid' ],
			'condition' => [ 'handle_icon' => 'custom' ],
		] );

		$this->add_control( 'labels_show', [
			'label' => esc_html__( 'Labels', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'always',
			'options' => [
				'always' => esc_html__( 'Always', 'refraction' ),
				'hover' => esc_html__( 'On hover', 'refraction' ),
				'none' => esc_html__( 'Hidden', 'refraction' ),
			],
			'prefix_class' => 'rf-ba-labels-',
			'separator' => 'before',
		] );

		$this->add_control( 'hint', [
			'label' => esc_html__( 'Hint', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => esc_html__( 'Drag to compare', 'refraction' ),
			'description' => esc_html__( 'A few words by the handle, gone once the visitor moves it. Empty: none.', 'refraction' ),
		] );

		$this->end_controls_section();
	}

	private function register_image_style_controls(): void {
		$this->start_controls_section( 'section_style_image', [ 'label' => esc_html__( 'Pictures', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_responsive_control( 'ratio', [
			'label' => esc_html__( 'Shape', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'The pictures\' own', 'refraction' ),
				'16 / 9' => '16:9',
				'3 / 2' => '3:2',
				'4 / 3' => '4:3',
				'1 / 1' => '1:1',
				'4 / 5' => '4:5',
				'3 / 4' => '3:4',
				'9 / 16' => '9:16',
			],
			'selectors' => [ '{{WRAPPER}} .rf-ba' => 'aspect-ratio: {{VALUE}};' ],
		] );
		$this->add_responsive_control( 'height', [
			'label' => esc_html__( 'Height', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'vh' ],
			'range' => [ 'px' => [ 'min' => 120, 'max' => 1200 ], 'vh' => [ 'min' => 10, 'max' => 100 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ba' => 'height: {{SIZE}}{{UNIT}}; aspect-ratio: auto;' ],
			'description' => esc_html__( 'Overrides the shape.', 'refraction' ),
		] );
		$this->add_responsive_control( 'object_position', [
			'label' => esc_html__( 'Focus point', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Center', 'refraction' ),
				'top center' => esc_html__( 'Top', 'refraction' ),
				'bottom center' => esc_html__( 'Bottom', 'refraction' ),
				'center left' => esc_html__( 'Left', 'refraction' ),
				'center right' => esc_html__( 'Right', 'refraction' ),
			],
			'selectors' => [ '{{WRAPPER}} .rf-ba__img' => 'object-position: {{VALUE}};' ],
		] );
		$this->add_responsive_control( 'radius', [
			'label' => esc_html__( 'Corner radius', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ba' => 'border-radius: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => 'frame_border', 'selector' => '{{WRAPPER}} .rf-ba' ] );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'frame_shadow', 'selector' => '{{WRAPPER}} .rf-ba' ] );

		$this->add_control( 'before_filter_heading', [ 'label' => esc_html__( 'Before picture', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before' ] );
		$this->add_group_control( Group_Control_Css_Filter::get_type(), [ 'name' => 'before_filters', 'selector' => '{{WRAPPER}} .rf-ba__before .rf-ba__img' ] );
		$this->add_control( 'after_filter_heading', [ 'label' => esc_html__( 'After picture', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before' ] );
		$this->add_group_control( Group_Control_Css_Filter::get_type(), [ 'name' => 'after_filters', 'selector' => '{{WRAPPER}} .rf-ba__after' ] );

		$this->end_controls_section();
	}

	private function register_divider_style_controls(): void {
		$this->start_controls_section( 'section_style_divider', [ 'label' => esc_html__( 'Divider', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_control( 'line_color', [ 'label' => esc_html__( 'Color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-ba' => '--rf-ba-line-color: {{VALUE}};' ] ] );
		$this->add_responsive_control( 'line_width', [
			'label' => esc_html__( 'Thickness', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 20 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ba' => '--rf-ba-line: {{SIZE}}px;' ],
		] );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'line_shadow', 'label' => esc_html__( 'Glow', 'refraction' ), 'selector' => '{{WRAPPER}} .rf-ba__divider' ] );
		$this->add_control( 'veil_heading', [ 'label' => esc_html__( 'Tint while dragging', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before' ] );
		$this->add_control( 'veil_color', [
			'label' => esc_html__( 'Color over the pictures', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-ba' => '--rf-ba-veil: {{VALUE}};' ],
			'description' => esc_html__( 'Laid over both pictures while the visitor drags, so the divider stands out. Use a see-through color.', 'refraction' ),
		] );
		$this->end_controls_section();
	}

	private function register_handle_style_controls(): void {
		$this->start_controls_section( 'section_style_handle', [ 'label' => esc_html__( 'Handle', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_control( 'handle_shape', [
			'label' => esc_html__( 'Shape', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'circle',
			'options' => [
				'circle' => esc_html__( 'Circle', 'refraction' ),
				'square' => esc_html__( 'Rounded square', 'refraction' ),
				'pill' => esc_html__( 'Pill along the line', 'refraction' ),
				'diamond' => esc_html__( 'Diamond', 'refraction' ),
				'bare' => esc_html__( 'Icon only, no shape', 'refraction' ),
				'hidden' => esc_html__( 'No handle: only the line', 'refraction' ),
			],
			'prefix_class' => 'rf-ba-handle-',
		] );
		$this->add_responsive_control( 'handle_size', [
			'label' => esc_html__( 'Size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 20, 'max' => 120 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ba' => '--rf-ba-handle: {{SIZE}}px;' ],
			'condition' => [ 'handle_shape!' => 'hidden' ],
		] );
		$this->add_responsive_control( 'handle_icon_size', [
			'label' => esc_html__( 'Icon size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 8, 'max' => 60 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ba__handle' => 'font-size: {{SIZE}}px;' ],
			'condition' => [ 'handle_shape!' => 'hidden', 'handle_icon!' => 'none' ],
		] );
		$this->add_responsive_control( 'handle_at', [
			'label' => esc_html__( 'Place along the line', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%' ],
			'range' => [ '%' => [ 'min' => 0, 'max' => 100 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ba' => '--rf-ba-at: {{SIZE}}%;' ],
			'condition' => [ 'handle_shape!' => 'hidden' ],
		] );

		$this->start_controls_tabs( 'handle_states', [ 'condition' => [ 'handle_shape!' => 'hidden' ] ] );
		foreach ( [ 'normal' => esc_html__( 'Normal', 'refraction' ), 'hover' => esc_html__( 'Hover', 'refraction' ), 'drag' => esc_html__( 'Dragging', 'refraction' ) ] as $state => $label ) {
			$selector = 'normal' === $state ? '{{WRAPPER}} .rf-ba__handle' : ( 'hover' === $state ? '{{WRAPPER}} .rf-ba__handle:hover, {{WRAPPER}} .rf-ba__handle:focus-visible' : '{{WRAPPER}} .rf-ba.is-dragging .rf-ba__handle' );
			$this->start_controls_tab( 'handle_' . $state, [ 'label' => $label ] );
			$this->add_control( 'handle_bg_' . $state, [ 'label' => esc_html__( 'Background', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $selector => 'background-color: {{VALUE}};' ] ] );
			$this->add_control( 'handle_color_' . $state, [ 'label' => esc_html__( 'Icon color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $selector => 'color: {{VALUE}};' ] ] );
			if ( 'normal' !== $state ) {
				$this->add_control( 'handle_scale_' . $state, [
					'label' => esc_html__( 'Scale', 'refraction' ),
					'type' => Controls_Manager::SLIDER,
					'range' => [ 'px' => [ 'min' => 0.6, 'max' => 1.6, 'step' => 0.05 ] ],
					'selectors' => [ $selector => 'scale: {{SIZE}};' ],
				] );
			}
			$this->end_controls_tab();
		}
		$this->end_controls_tabs();

		$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => 'handle_border', 'selector' => '{{WRAPPER}} .rf-ba__handle', 'separator' => 'before', 'condition' => [ 'handle_shape!' => 'hidden' ] ] );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'handle_shadow', 'selector' => '{{WRAPPER}} .rf-ba__handle', 'condition' => [ 'handle_shape!' => 'hidden' ] ] );
		$this->add_control( 'handle_blur', [
			'label' => esc_html__( 'Glass blur', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 30 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ba__handle' => 'backdrop-filter: blur({{SIZE}}px); -webkit-backdrop-filter: blur({{SIZE}}px);' ],
			'description' => esc_html__( 'With a see-through background, the pictures blur behind the handle.', 'refraction' ),
			'condition' => [ 'handle_shape!' => 'hidden' ],
		] );

		$this->end_controls_section();
	}

	private function register_label_style_controls(): void {
		$this->start_controls_section( 'section_style_labels', [ 'label' => esc_html__( 'Labels and hint', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_responsive_control( 'labels_cross', [
			'label' => esc_html__( 'Labels across the picture', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'flex-start' => [ 'title' => esc_html__( 'Start (top, or left when vertical)', 'refraction' ), 'icon' => 'rficon-v-align-top' ],
				'center' => [ 'title' => esc_html__( 'Middle', 'refraction' ), 'icon' => 'rficon-v-align-middle' ],
				'flex-end' => [ 'title' => esc_html__( 'End (bottom, or right when vertical)', 'refraction' ), 'icon' => 'rficon-v-align-bottom' ],
			],
			'selectors' => [ '{{WRAPPER}} .rf-ba' => '--rf-ba-label-cross: {{VALUE}};' ],
		] );
		$this->add_responsive_control( 'labels_inset', [
			'label' => esc_html__( 'Distance from the edges', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ba' => '--rf-ba-label-inset: {{SIZE}}px;' ],
		] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'label_typography', 'selector' => '{{WRAPPER}} .rf-ba__label, {{WRAPPER}} .rf-ba__hint' ] );
		$this->add_control( 'label_color', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-ba__label' => 'color: {{VALUE}};' ] ] );
		$this->add_control( 'label_bg', [ 'label' => esc_html__( 'Background', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-ba__label' => 'background-color: {{VALUE}};' ] ] );
		$this->add_control( 'after_label_bg', [
			'label' => esc_html__( 'After label background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-ba__label--after' => 'background-color: {{VALUE}};' ],
			'description' => esc_html__( 'Empty: the same as the Before label.', 'refraction' ),
		] );
		$this->add_responsive_control( 'label_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ '{{WRAPPER}} .rf-ba__label' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'label_radius', [
			'label' => esc_html__( 'Corner radius', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ba__label' => 'border-radius: {{SIZE}}px;' ],
		] );
		$this->add_control( 'label_blur', [
			'label' => esc_html__( 'Glass blur', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 30 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ba__label' => 'backdrop-filter: blur({{SIZE}}px); -webkit-backdrop-filter: blur({{SIZE}}px);' ],
		] );

		$this->add_control( 'hint_heading', [ 'label' => esc_html__( 'Hint', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'condition' => [ 'hint!' => '' ] ] );
		$this->add_control( 'hint_color', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-ba__hint' => 'color: {{VALUE}};' ], 'condition' => [ 'hint!' => '' ] ] );
		$this->add_control( 'hint_bg', [ 'label' => esc_html__( 'Background', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-ba__hint' => 'background-color: {{VALUE}};' ], 'condition' => [ 'hint!' => '' ] ] );

		$this->end_controls_section();
	}

	/** An <img> for a picture setting: the attachment at the chosen size, or its URL (placeholder, dynamic). */
	private function picture( array $image, string $size, string $class, string $alt ): string {
		$id = (int) ( $image['id'] ?? 0 );
		$attributes = [ 'class' => $class, 'alt' => $alt, 'draggable' => 'false', 'decoding' => 'async' ];

		if ( $id && wp_attachment_is_image( $id ) ) {
			$html = wp_get_attachment_image( $id, $size, false, $attributes );

			if ( $html ) {
				return $html;
			}
		}

		$url = (string) ( $image['url'] ?? '' );

		if ( '' === $url ) {
			return '';
		}

		return '<img src="' . esc_url( $url ) . '" class="' . esc_attr( $class ) . '" alt="' . esc_attr( $alt ) . '" draggable="false" decoding="async">';
	}

	protected function render() {
		$s = $this->get_settings_for_display();
		$size = in_array( $s['image_size'] ?? '', [ 'medium', 'medium_large', 'large', 'full' ], true ) ? $s['image_size'] : 'large';
		$before_label = trim( (string) ( $s['before_label'] ?? '' ) );
		$after_label = trim( (string) ( $s['after_label'] ?? '' ) );
		$start = isset( $s['start']['size'] ) && '' !== $s['start']['size'] ? max( 0, min( 100, (float) $s['start']['size'] ) ) : 50;
		$icon = (string) ( $s['handle_icon'] ?? 'chevrons' );
		$config = [
			'move' => in_array( $s['move'] ?? '', [ 'drag', 'handle', 'hover', 'click' ], true ) ? $s['move'] : 'drag',
			'intro' => in_array( $s['intro'] ?? '', [ 'none', 'sweep', 'nudge', 'reveal' ], true ) ? $s['intro'] : 'none',
			'duration' => max( 300, min( 6000, (int) ( $s['intro_duration'] ?? 1600 ) ) ),
			'repeat' => 'once' !== ( $s['intro_repeat'] ?? 'every' ),
		];
		/* translators: 1: before label, 2: after label. */
		$slider_label = sprintf( __( 'Compare %1$s and %2$s', 'refraction' ), '' !== $before_label ? $before_label : __( 'Before', 'refraction' ), '' !== $after_label ? $after_label : __( 'After', 'refraction' ) );
		$hint = trim( (string) ( $s['hint'] ?? '' ) );
		?>
		<div class="rf-ba" style="--rf-ba-pos: <?php echo esc_attr( (string) $start ); ?>%;" data-rf-ba="<?php echo esc_attr( (string) wp_json_encode( $config ) ); ?>">
			<?php echo $this->picture( (array) ( $s['after_image'] ?? [] ), $size, 'rf-ba__img rf-ba__after', $after_label ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped where it is built. ?>
			<div class="rf-ba__before">
				<?php echo $this->picture( (array) ( $s['before_image'] ?? [] ), $size, 'rf-ba__img', $before_label ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped where it is built. ?>
			</div>
			<?php if ( '' !== $before_label || '' !== $after_label ) : ?>
				<div class="rf-ba__labels" aria-hidden="true">
					<span class="rf-ba__label rf-ba__label--before"<?php echo '' === $before_label ? ' hidden' : ''; ?>><?php echo esc_html( $before_label ); ?></span>
					<span class="rf-ba__label rf-ba__label--after"<?php echo '' === $after_label ? ' hidden' : ''; ?>><?php echo esc_html( $after_label ); ?></span>
				</div>
			<?php endif; ?>
			<div class="rf-ba__divider">
				<div class="rf-ba__handle" role="slider" tabindex="0" aria-label="<?php echo esc_attr( $slider_label ); ?>" aria-valuemin="0" aria-valuemax="100" aria-valuenow="<?php echo esc_attr( (string) round( $start ) ); ?>" aria-orientation="horizontal">
					<?php
					if ( 'custom' === $icon && ! empty( $s['handle_custom_icon']['value'] ) ) {
						echo '<span class="rf-ba__icon is-custom">';
						\Refraction\Icons_Manager::render_icon( $s['handle_custom_icon'], [ 'aria-hidden' => 'true' ] );
						echo '</span>';
					} elseif ( isset( self::icons()[ $icon ] ) ) {
						echo '<span class="rf-ba__icon">' . self::icons()[ $icon ] . '</span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Static SVG.
					}
					?>
				</div>
				<?php if ( '' !== $hint ) : ?>
					<span class="rf-ba__hint" aria-hidden="true"><?php echo esc_html( $hint ); ?></span>
				<?php endif; ?>
			</div>
		</div>
		<?php
	}
}

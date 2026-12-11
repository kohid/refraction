<?php
namespace Refraction\Modules\ImageStack\Widgets;

use Refraction\Core\Utils\Color_Value;
use Refraction\Controls_Manager;
use Refraction\Group_Control_Image_Size;
use Refraction\Modules\NestedElements\Base\Widget_Nested_Base;
use Refraction\Modules\NestedElements\Controls\Control_Nested_Repeater;
use Refraction\Modules\ProWidgets\Module as ProWidgets;
use Refraction\Repeater;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Image Stack: pictures stacked as cards, and a content area that shows the container of the picture in front.
 *
 * - Stack: Fan (the front card in the middle, the others fanned out on both sides, smaller and turned away), Carousel
 *   (the neighbours wait at the sides), Deck (a pile; the top card is thrown off and goes to the back) or Shuffle (a
 *   leaning pile; the front card lifts and drops to the back). Pressing the front card brings the next one, pressing
 *   a card behind brings it forward; arrows on the keyboard, dots, and playing by itself are options.
 * - Layout (a class on the wrapper, so changing it does not draw the widget again): Classic, the content beside the
 *   stack (right, left, below or above, per screen size), or Cover, the content over the front picture.
 * - Content: every picture's container (drop any widgets in it); only the front picture's shows.
 *
 * Markup: .rf-is > .rf-is__stage (.rf-is__cards > button.rf-is__card, .rf-is__dots) + .rf-is__content (the
 * containers). Script: assets/js/frontend/handlers/image-stack.js (the shared animejs).
 */
class Image_Stack extends Widget_Nested_Base {

	const STYLES = [ 'fan', 'carousel', 'deck', 'shuffle' ];

	const RATIOS = [ '3/4', '4/5', '1/1', '2/3', '4/3', '16/9' ];

	public function get_name() {
		return 'refraction-image-stack';
	}

	public function get_title() {
		return esc_html__( 'Image Stack', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-media-carousel';
	}

	public function get_categories() {
		return [ ProWidgets::CATEGORY ];
	}

	public function get_keywords() {
		return [ 'image', 'stack', 'cards', 'fan', 'deck', 'shuffle', 'carousel', 'gallery', 'photos', 'nested', 'container' ];
	}

	public function get_style_depends(): array {
		return [ 'widget-image-stack' ];
	}

	/** The shared animejs, loaded before the handler runs. */
	public function get_script_depends(): array {
		return [ 'refraction-anime' ];
	}

	protected function is_dynamic_content(): bool {
		return false;
	}

	protected function get_html_wrapper_class() {
		return 'refraction-widget-image-stack';
	}

	/** A picture's container, with a name and a line under it to edit or replace (the reference's caption). */
	private function item_container( int $index ): array {
		$widget = static function ( string $type, array $settings ): array {
			return [ 'elType' => 'widget', 'widgetType' => $type, 'settings' => $settings, 'elements' => [] ];
		};

		return [
			'elType' => 'container',
			'settings' => [
				/* translators: %d: Picture index. */
				'_title' => sprintf( __( 'Picture #%d', 'refraction' ), $index ),
				'content_width' => 'full',
				'flex_gap' => [ 'unit' => 'px', 'size' => 6, 'column' => '6', 'row' => '6', 'isLinked' => true ],
				'padding' => [ 'unit' => 'px', 'top' => '0', 'right' => '0', 'bottom' => '0', 'left' => '0', 'isLinked' => true ],
			],
			'elements' => [
				$widget( 'heading', [
					/* translators: %d: Picture index. */
					'title' => sprintf( esc_html__( 'Picture %d', 'refraction' ), $index ),
					'header_size' => 'h3',
					'typography_typography' => 'custom',
					'typography_font_size' => [ 'unit' => 'px', 'size' => 22 ],
					'typography_font_weight' => '600',
				] ),
				$widget( 'text-editor', [
					'editor' => '<p>' . esc_html__( 'Drop any widget here. It shows while this picture is in front.', 'refraction' ) . '</p>',
				] ),
			],
		];
	}

	protected function get_default_children_elements() {
		return array_map( [ $this, 'item_container' ], [ 1, 2, 3, 4 ] );
	}

	protected function get_default_repeater_title_setting_key() {
		return 'item_title';
	}

	protected function get_default_children_title() {
		/* translators: %d: Picture index. */
		return esc_html__( 'Picture #%d', 'refraction' );
	}

	protected function get_default_children_placeholder_selector() {
		return '.rf-is__content';
	}

	/** A new picture starts with the same name and line as the first ones. */
	protected function new_items_like_defaults(): bool {
		return true;
	}

	protected function register_controls() {
		$this->register_items_controls();
		$this->register_layout_controls();
		$this->register_stack_controls();
		$this->register_cards_style_controls();
		$this->register_content_style_controls();
		$this->register_dots_style_controls();
		$this->register_reveal_controls();
	}

	private function register_items_controls(): void {
		$this->start_controls_section( 'section_items', [ 'label' => esc_html__( 'Pictures', 'refraction' ) ] );

		$repeater = new Repeater();

		$repeater->add_control( 'item_title', [
			'label' => esc_html__( 'Name', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Picture', 'refraction' ),
			'label_block' => true,
			'description' => esc_html__( 'In the navigator and for screen readers. What shows with the picture is its container under this widget: drop any widgets in it.', 'refraction' ),
		] );

		$repeater->add_control( 'image', [
			'label' => esc_html__( 'Picture', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'default' => [ 'url' => Utils::get_placeholder_image_src() ],
		] );

		$repeater->add_control( 'image_alt', [
			'label' => esc_html__( 'Picture description', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'description' => esc_html__( 'For screen readers. Empty: the description from the media library.', 'refraction' ),
		] );

		$repeater->add_control( 'color', [
			'label' => esc_html__( 'Card color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Behind the picture, seen while it loads or around a picture with see-through parts.', 'refraction' ),
		] );

		$this->add_control( 'items', [
			'label' => esc_html__( 'Pictures', 'refraction' ),
			'type' => Control_Nested_Repeater::CONTROL_TYPE,
			'fields' => $repeater->get_controls(),
			'default' => [
				[ 'item_title' => esc_html__( 'Picture #1', 'refraction' ), 'color' => '#C9D3C0' ],
				[ 'item_title' => esc_html__( 'Picture #2', 'refraction' ), 'color' => '#D8C8B8' ],
				[ 'item_title' => esc_html__( 'Picture #3', 'refraction' ), 'color' => '#BFC9D6' ],
				[ 'item_title' => esc_html__( 'Picture #4', 'refraction' ), 'color' => '#D6C2CC' ],
			],
			'title_field' => '{{{ item_title }}}',
			'button_text' => esc_html__( 'Add picture', 'refraction' ),
		] );

		$this->add_group_control( Group_Control_Image_Size::get_type(), [
			'name' => 'image',
			'default' => 'large',
			'separator' => 'before',
		] );

		$this->add_control( 'stack_label', [
			'label' => esc_html__( 'Accessible name', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Pictures', 'refraction' ),
			'label_block' => true,
		] );

		$this->end_controls_section();
	}

	private function register_layout_controls(): void {
		$this->start_controls_section( 'section_layout', [ 'label' => esc_html__( 'Layout', 'refraction' ) ] );

		$this->add_control( 'layout', [
			'label' => esc_html__( 'Layout', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'default' => 'classic',
			'options' => [
				'classic' => [ 'title' => esc_html__( 'Classic: the content beside the pictures', 'refraction' ), 'icon' => 'rficon-image-box' ],
				'cover' => [ 'title' => esc_html__( 'Cover: the content over the picture', 'refraction' ), 'icon' => 'rficon-image' ],
			],
			'toggle' => false,
			'prefix_class' => 'rf-is-layout-',
			'description' => esc_html__( 'Classic puts the content beside the pictures; Cover puts it over the picture in front.', 'refraction' ),
		] );

		$this->add_responsive_control( 'content_position', [
			'label' => esc_html__( 'Content', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'right',
			'mobile_default' => 'below',
			'options' => [
				'right' => esc_html__( 'Right of the pictures', 'refraction' ),
				'left' => esc_html__( 'Left of the pictures', 'refraction' ),
				'below' => esc_html__( 'Below the pictures', 'refraction' ),
				'above' => esc_html__( 'Above the pictures', 'refraction' ),
			],
			// Beside the pictures the content keeps its width; below or above it takes the whole width.
			'selectors_dictionary' => [
				'right' => 'flex-direction: row; --rf-is-cw: var(--rf-is-content-w, 42%);',
				'left' => 'flex-direction: row-reverse; --rf-is-cw: var(--rf-is-content-w, 42%);',
				'below' => 'flex-direction: column; --rf-is-cw: 100%;',
				'above' => 'flex-direction: column-reverse; --rf-is-cw: 100%;',
			],
			'selectors' => [ '{{WRAPPER}}.rf-is-layout-classic .rf-is' => '{{VALUE}}' ],
			'condition' => [ 'layout' => 'classic' ],
		] );

		$this->add_responsive_control( 'content_align', [
			'label' => esc_html__( 'Content placed', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Top', 'refraction' ), 'icon' => 'rficon-v-align-top' ],
				'center' => [ 'title' => esc_html__( 'Middle', 'refraction' ), 'icon' => 'rficon-v-align-middle' ],
				'end' => [ 'title' => esc_html__( 'Bottom', 'refraction' ), 'icon' => 'rficon-v-align-bottom' ],
			],
			// Cover: the shade under the content starts from the side the content sits on.
			'selectors_dictionary' => [
				'start' => '--rf-is-align: flex-start; --rf-is-shade-dir: to bottom; --rf-is-shade-stop: 80%;',
				'center' => '--rf-is-align: center; --rf-is-shade-dir: to top; --rf-is-shade-stop: 200%;',
				'end' => '--rf-is-align: flex-end; --rf-is-shade-dir: to top; --rf-is-shade-stop: 80%;',
			],
			'selectors' => [ '{{WRAPPER}} .rf-is' => '{{VALUE}}' ],
			'description' => esc_html__( 'Classic beside the pictures: its height against them. Cover: where it sits on the picture.', 'refraction' ),
		] );

		$this->end_controls_section();
	}

	private function register_stack_controls(): void {
		$this->start_controls_section( 'section_stack', [ 'label' => esc_html__( 'Stack', 'refraction' ) ] );

		$js = [ 'frontend_available' => true, 'render_type' => 'none' ];

		$this->add_control( 'stack', $js + [
			'label' => esc_html__( 'Stack', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'fan',
			'options' => [
				'fan' => esc_html__( 'Fan: the others spread out at both sides', 'refraction' ),
				'carousel' => esc_html__( 'Carousel: the neighbours wait at the sides', 'refraction' ),
				'deck' => esc_html__( 'Deck: the top card is thrown off to the back', 'refraction' ),
				'shuffle' => esc_html__( 'Shuffle: the front card lifts and drops to the back', 'refraction' ),
			],
		] );

		$this->add_control( 'sides', $js + [
			'label' => esc_html__( 'Cards shown at each side', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1,
			'max' => 4,
			'default' => 2,
			'condition' => [ 'stack' => [ 'fan', 'carousel' ] ],
		] );

		$this->add_control( 'behind', $js + [
			'label' => esc_html__( 'Cards shown behind', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1,
			'max' => 5,
			'default' => 3,
			'condition' => [ 'stack' => [ 'deck', 'shuffle' ] ],
		] );

		$this->add_control( 'press', $js + [
			'label' => esc_html__( 'Pressing the front picture', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'next',
			'options' => [
				'next' => esc_html__( 'Brings the next one', 'refraction' ),
				'none' => esc_html__( 'Does nothing', 'refraction' ),
			],
			'description' => esc_html__( 'Pressing a picture behind always brings it forward. The arrow keys move too.', 'refraction' ),
			'separator' => 'before',
		] );

		$this->add_control( 'ripple', $js + [
			'label' => esc_html__( 'Ripple where it is pressed', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
		] );

		$this->add_control( 'autoplay', $js + [
			'label' => esc_html__( 'Play by itself', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'description' => esc_html__( 'Stops while the pointer or keyboard is on it, and off screen. Not in the editor, and not for visitors who ask for less motion.', 'refraction' ),
		] );

		$this->add_control( 'interval', $js + [
			'label' => esc_html__( 'Time per picture (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1200,
			'max' => 15000,
			'step' => 100,
			'default' => 3200,
			'condition' => [ 'autoplay' => 'yes' ],
		] );

		$this->add_control( 'speed', $js + [
			'label' => esc_html__( 'Move duration (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 200,
			'max' => 2000,
			'step' => 50,
			'default' => 700,
		] );

		$this->add_control( 'dots', [
			'label' => esc_html__( 'Dots', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'prefix_class' => 'rf-is-dots-',
			'render_type' => 'ui',
		] );

		$this->end_controls_section();
	}

	private function register_cards_style_controls(): void {
		$this->start_controls_section( 'section_style_cards', [ 'label' => esc_html__( 'Cards', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_responsive_control( 'card_width', [
			'label' => esc_html__( 'Card width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%', 'vw' ],
			'range' => [ 'px' => [ 'min' => 120, 'max' => 800 ], '%' => [ 'min' => 20, 'max' => 100 ], 'vw' => [ 'min' => 20, 'max' => 90 ] ],
			'default' => [ 'unit' => 'px', 'size' => 300 ],
			'mobile_default' => [ 'unit' => 'vw', 'size' => 58 ],
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-w: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_control( 'ratio', [
			'label' => esc_html__( 'Card shape', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '1/1',
			'options' => array_combine( self::RATIOS, self::RATIOS ),
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-ratio: {{VALUE}};' ],
		] );

		$js = [ 'frontend_available' => true, 'render_type' => 'none' ];

		$this->add_control( 'spread', $js + [
			'label' => esc_html__( 'Spacing', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 5, 'max' => 90 ] ],
			'default' => [ 'size' => 34 ],
			'description' => esc_html__( 'How far the cards behind stick out, as a share of the card width. It shrinks by itself where there is no room.', 'refraction' ),
		] );

		$this->add_control( 'tilt', $js + [
			'label' => esc_html__( 'Tilt (degrees)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 30 ] ],
			'default' => [ 'size' => 4 ],
		] );

		$this->add_control( 'turn', $js + [
			'label' => esc_html__( 'Turn away (3D, degrees)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
			'default' => [ 'size' => 18 ],
			'condition' => [ 'stack' => [ 'fan', 'carousel' ] ],
		] );

		$this->add_control( 'shrink', $js + [
			'label' => esc_html__( 'Smaller behind (%)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 30 ] ],
			'default' => [ 'size' => 10 ],
		] );

		$this->add_control( 'card_radius', [
			'label' => esc_html__( 'Corners', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
			'default' => [ 'size' => 14 ],
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-radius: {{SIZE}}px;' ],
			'separator' => 'before',
		] );

		$this->add_control( 'card_shadow', [
			'label' => esc_html__( 'Shadow', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ] ],
			'default' => [ 'size' => 24 ],
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-shadow: {{SIZE}}px;' ],
		] );

		$this->add_control( 'front_outline', [
			'label' => esc_html__( 'Front card outline', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-outline: {{VALUE}};' ],
		] );

		$this->add_control( 'front_outline_width', [
			'label' => esc_html__( 'Outline width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 10 ] ],
			'default' => [ 'size' => 2 ],
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-outline-w: {{SIZE}}px;' ],
			'condition' => [ 'front_outline!' => '' ],
		] );

		$this->add_control( 'dim', [
			'label' => esc_html__( 'Dim the cards behind (%)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ] ],
			'default' => [ 'size' => 0 ],
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-dim: {{SIZE}}%;' ],
		] );

		$this->add_control( 'ripple_color', [
			'label' => esc_html__( 'Ripple color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'default' => '#B8E986',
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-ripple: {{VALUE}};' ],
			'condition' => [ 'ripple' => 'yes' ],
		] );

		$this->end_controls_section();
	}

	private function register_content_style_controls(): void {
		$this->start_controls_section( 'section_style_content', [ 'label' => esc_html__( 'Content', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_responsive_control( 'content_width', [
			'label' => esc_html__( 'Content width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%', 'px' ],
			'range' => [ '%' => [ 'min' => 20, 'max' => 80 ], 'px' => [ 'min' => 160, 'max' => 900 ] ],
			'default' => [ 'unit' => '%', 'size' => 42 ],
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-content-w: {{SIZE}}{{UNIT}};' ],
			'description' => esc_html__( 'Beside the pictures. Below or above them it takes the whole width.', 'refraction' ),
			'condition' => [ 'layout' => 'classic' ],
		] );

		$this->add_responsive_control( 'gap', [
			'label' => esc_html__( 'Space to the pictures', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 160 ] ],
			'default' => [ 'unit' => 'px', 'size' => 40 ],
			'mobile_default' => [ 'unit' => 'px', 'size' => 20 ],
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-gap: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'layout' => 'classic' ],
		] );

		$this->add_responsive_control( 'cover_padding', [
			'label' => esc_html__( 'Padding on the picture', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em', '%' ],
			'default' => [ 'unit' => 'px', 'top' => '20', 'right' => '20', 'bottom' => '20', 'left' => '20', 'isLinked' => true ],
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-pad: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
			'condition' => [ 'layout' => 'cover' ],
		] );

		$this->add_control( 'cover_shade', [
			'label' => esc_html__( 'Shade under the content', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'default' => 'rgba(0, 0, 0, 0.55)',
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-shade: {{VALUE}};' ],
			'description' => esc_html__( 'Darkens the picture behind the content so it can be read. Clear: no shade.', 'refraction' ),
			'condition' => [ 'layout' => 'cover' ],
		] );

		$this->add_control( 'cover_text', [
			'label' => esc_html__( 'Text color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'default' => '#FFFFFF',
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-text: {{VALUE}};' ],
			'description' => esc_html__( 'For headings and text that keep the site\'s colors. A color set on a widget itself wins.', 'refraction' ),
			'condition' => [ 'layout' => 'cover' ],
		] );

		$this->end_controls_section();
	}

	private function register_dots_style_controls(): void {
		$this->start_controls_section( 'section_style_dots', [
			'label' => esc_html__( 'Dots', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'condition' => [ 'dots' => 'yes' ],
		] );

		$this->add_control( 'dot_size', [
			'label' => esc_html__( 'Size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 4, 'max' => 20 ] ],
			'default' => [ 'size' => 8 ],
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-dot: {{SIZE}}px;' ],
		] );

		$this->add_control( 'dot_color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-dot-color: {{VALUE}};' ],
		] );

		$this->add_control( 'dot_active', [
			'label' => esc_html__( 'Color of the one in front', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-is' => '--rf-is-dot-active: {{VALUE}};' ],
		] );

		$this->end_controls_section();
	}

	/**
	 * The entrance, at the top of the element's Reveal animation section in the panel (rf_reveal_part, see
	 * docs/refraction/settings-tabs.md).
	 */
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
			// Off until chosen (0.178.0): an entrance is the page author's choice, not the widget's.
			'default' => 'none',
			'options' => [
				'none' => esc_html__( 'Already spread out', 'refraction' ),
				'spread' => esc_html__( 'The cards spread out from a pile', 'refraction' ),
				'deal' => esc_html__( 'The cards are dealt in one by one', 'refraction' ),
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

		$this->end_controls_section();
	}

	/**
	 * The picture of an item, at the chosen size, as a URL.
	 *
	 * @param array $settings Widget settings.
	 * @param array $item     Repeater row.
	 * @return array{url: string, alt: string}
	 */
	private static function picture( array $settings, array $item ): array {
		$image = (array) ( $item['image'] ?? [] );
		$id = (int) ( $image['id'] ?? 0 );
		$url = $id ? (string) Group_Control_Image_Size::get_attachment_image_src( $id, 'image', $settings ) : '';

		if ( '' === $url ) {
			$url = (string) ( $image['url'] ?? '' );
		}

		$alt = trim( (string) ( $item['image_alt'] ?? '' ) );

		if ( '' === $alt && $id ) {
			$alt = trim( (string) get_post_meta( $id, '_wp_attachment_image_alt', true ) );
		}

		return [ 'url' => $url, 'alt' => $alt ];
	}

	protected function render() {
		$settings = $this->get_settings_for_display();
		$items = array_values( (array) ( $settings['items'] ?? [] ) );
		$total = count( $items );
		$label = '' !== trim( (string) ( $settings['stack_label'] ?? '' ) ) ? $settings['stack_label'] : __( 'Pictures', 'refraction' );
		$children = $this->get_children();
		?>
		<div class="rf-is">
			<div class="rf-is__stage" role="region" aria-roledescription="carousel" aria-label="<?php echo esc_attr( $label ); ?>" tabindex="0">
				<div class="rf-is__cards">
					<?php foreach ( $items as $index => $item ) :
						$picture = self::picture( $settings, $item );
						$name = wp_strip_all_tags( (string) ( $item['item_title'] ?? '' ) );
						$color = Color_Value::of( $item, 'color' );
						$color = Color_Value::is_color( $color ) ? $color : '';
						?>
						<button type="button" class="rf-is__card refraction-repeater-item-<?php echo esc_attr( $item['_id'] ?? $index ); ?><?php echo 0 === $index ? ' is-front' : ''; ?>" data-index="<?php echo (int) $index; ?>" aria-label="<?php echo esc_attr( sprintf( '%d / %d%s', $index + 1, $total, '' !== $name ? ' - ' . $name : '' ) ); ?>"<?php echo $color ? ' style="--rf-is-card-color:' . esc_attr( $color ) . '"' : ''; ?>>
							<?php if ( '' !== $picture['url'] ) : ?>
								<img src="<?php echo esc_url( $picture['url'] ); ?>" alt="<?php echo esc_attr( $picture['alt'] ); ?>" loading="<?php echo 0 === $index ? 'eager' : 'lazy'; ?>" decoding="async" draggable="false">
							<?php endif; ?>
						</button>
					<?php endforeach; ?>
				</div>
				<?php if ( $total > 1 ) : ?>
					<div class="rf-is__dots">
						<?php foreach ( $items as $index => $item ) : ?>
							<button type="button" class="rf-is__dot<?php echo 0 === $index ? ' is-active' : ''; ?>" data-index="<?php echo (int) $index; ?>" aria-label="<?php echo esc_attr( sprintf( /* translators: %d: picture number */ __( 'Picture %d', 'refraction' ), $index + 1 ) ); ?>"></button>
						<?php endforeach; ?>
					</div>
				<?php endif; ?>
			</div>
			<div class="rf-is__content" aria-live="<?php echo 'yes' === ( $settings['autoplay'] ?? '' ) ? 'off' : 'polite'; ?>">
				<?php foreach ( $children as $index => $child ) {
					$this->print_item_content( $index, $total );
				} ?>
			</div>
		</div>
		<?php
	}

	/** Prints a picture's container, marked as that picture's content (the first one shows until the script runs). */
	private function print_item_content( int $index, int $total ) {
		$children = $this->get_children();
		$target_id = $children[ $index ]->get_id();

		$decorate = function ( $should_render, $container ) use ( $index, $target_id ) {
			if ( $container->get_id() === $target_id ) {
				$container->add_render_attribute( '_wrapper', [
					'class' => [ 'rf-is__item', 0 === $index ? 'is-active' : '' ],
					'data-index' => (string) $index,
				] );
			}

			return $should_render;
		};

		add_filter( 'refraction/frontend/container/should_render', $decorate, 10, 2 );
		$children[ $index ]->print_element();
		remove_filter( 'refraction/frontend/container/should_render', $decorate, 10 );
	}

	protected function content_template() {
		?>
		<#
		const items = settings.items || [];
		const total = items.length;
		#>
		<div class="rf-is">
			<div class="rf-is__stage" role="region" aria-roledescription="carousel" aria-label="{{ settings.stack_label }}" tabindex="0">
				<div class="rf-is__cards">
					<# _.each( items, ( item, index ) => {
						const url = item.image && item.image.url ? item.image.url : '';
						const color = item.color ? '--rf-is-card-color:' + item.color : '';
					#>
						<button type="button" class="rf-is__card refraction-repeater-item-{{ item._id }}{{ 0 === index ? ' is-front' : '' }}" data-index="{{ index }}" aria-label="{{ ( index + 1 ) + ' / ' + total + ( item.item_title ? ' - ' + item.item_title : '' ) }}" style="{{ color }}">
							<# if ( url ) { #><img src="{{ url }}" alt="{{ item.image_alt }}" draggable="false"><# } #>
						</button>
					<# } ); #>
				</div>
				<# if ( total > 1 ) { #>
					<div class="rf-is__dots">
						<# _.each( items, ( item, index ) => { #>
							<button type="button" class="rf-is__dot{{ 0 === index ? ' is-active' : '' }}" data-index="{{ index }}" aria-label="{{ 'Picture ' + ( index + 1 ) }}"></button>
						<# } ); #>
					</div>
				<# } #>
			</div>
			<div class="rf-is__content" aria-live="polite"></div>
		</div>
		<?php
	}
}

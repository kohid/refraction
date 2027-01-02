<?php
namespace Refraction\Modules\DualButton\Widgets;

use Refraction\Controls_Manager;
use Refraction\Core\Kits\Documents\Tabs\Global_Colors;
use Refraction\Core\Kits\Documents\Tabs\Global_Typography;
use Refraction\Group_Control_Typography;
use Refraction\Icons_Manager;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Includes\Widgets\Parts\Part_Style;
use Refraction\Modules\DualButton\Classes\Looks;
use Refraction\Modules\DualButton\Module;
use Refraction\Modules\ProWidgets\Base\Pro_Widget;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Dual Button: the core Button twice (parts `btn` and `btn2`, all of its settings), drawn as a pair. The look colors
 * both from a few shared colors, below the weight of each button's own Style settings. No content_template(): the
 * server draws it in Edit Mode too, and the words are bound, so typing them does not draw it again.
 */
class Dual_Button extends Pro_Widget {

	const PARTS = [ 1 => 'btn', 2 => 'btn2' ];

	public function get_name() {
		return 'refraction-dual-button';
	}

	public function get_title() {
		return esc_html__( 'Dual Button', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-dual-button';
	}

	public function get_keywords() {
		return [ 'button', 'dual', 'double', 'two', 'pair', 'split', 'cta', 'link', 'call to action', 'toggle', 'joined' ];
	}

	public function get_style_depends(): array {
		return array_merge( Part_Controls::style_depends( 'button' ), [ Module::STYLE ] );
	}

	/** The shared animejs, for the Sliding highlight. */
	public function get_script_depends() {
		return [ 'refraction-anime' ];
	}

	/* ------------------------------------------------------------ settings */

	protected function register_controls() {
		$first = esc_html__( 'First Button', 'refraction' );
		$second = esc_html__( 'Second Button', 'refraction' );

		$this->register_look();
		$this->register_button( 1, $first, esc_html__( 'Get started', 'refraction' ) );
		$this->register_button( 2, $second, esc_html__( 'Learn more', 'refraction' ) );
		$this->register_between();
		$this->register_layout();

		$this->register_colors();
		$this->register_both();

		foreach ( [ 1 => $first, 2 => $second ] as $n => $label ) {
			$this->register_button_style( $n, $label );
		}

		$this->register_note_style();
		$this->register_between_style();

		$this->style_section( 'section_box', esc_html__( 'Box Around Both', 'refraction' ) );
		$this->box_style( 'box', '{{WRAPPER}} .rf-db .rf-db__row' );
		$this->end_section();
	}

	private function register_look(): void {
		$looks = [];

		foreach ( Looks::all() as $key => [ $title ] ) {
			$looks[ $key ] = [ 'title' => $title, 'image' => REFRACTION_ASSETS_URL . 'images/dual-button/' . $key . '.webp' ];
		}

		$this->content_section( 'section_look', esc_html__( 'Look', 'refraction' ) );

		$this->add_control( 'look', [
			'label' => esc_html__( 'Look', 'refraction' ),
			'type' => Controls_Manager::VISUAL_CHOICE,
			'default' => 'outline',
			'options' => $looks,
			'columns' => 2,
			'toggle' => false,
			'label_block' => true,
			'classes' => 'rf-ab-designs',
			'description' => esc_html__( 'Above: the buttons. Below: the second one pointed at. Colors are in Style.', 'refraction' ),
		] );

		$this->add_control( 'slide_rest', [
			'label' => esc_html__( 'Highlight Rests On', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '1',
			'options' => [
				'1' => esc_html__( 'The first button', 'refraction' ),
				'2' => esc_html__( 'The second button', 'refraction' ),
			],
			'condition' => [ 'look' => 'slide' ],
		] );

		$this->add_control( 'hover_pair', [
			'label' => esc_html__( 'When One Is Pointed At', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'label_block' => true,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Only that one changes', 'refraction' ),
				'grow' => esc_html__( 'It grows, the other gives way', 'refraction' ),
				'dim' => esc_html__( 'The other fades', 'refraction' ),
				'part' => esc_html__( 'They move apart', 'refraction' ),
				'swap' => esc_html__( 'They trade colors', 'refraction' ),
			],
		] );

		$this->add_control( 'swap_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'In this look both buttons have the same colors, so there is nothing to trade.', 'refraction' ),
			'content_classes' => 'refraction-panel-alert refraction-panel-alert-info',
			'condition' => [ 'hover_pair' => 'swap', 'look' => Looks::ALIKE ],
		] );

		$this->add_control( 'pair_amount', [
			'label' => esc_html__( 'Strength', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%' ],
			'range' => [ '%' => [ 'min' => 25, 'max' => 200, 'step' => 5 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-db' => '--rf-db-amount: calc({{SIZE}} / 100);' ],
			'condition' => [ 'hover_pair' => [ 'grow', 'dim', 'part' ] ],
		] );

		$this->end_section();
	}

	private function register_button( int $n, string $label, string $text ): void {
		$part = self::PARTS[ $n ];

		$this->button_part( $part, $text, [ 'label' => $label, 'which' => 'content', 'defaults' => [ 'link' => [ 'url' => '#' ] ] ] );

		$this->start_injection( [ 'of' => $part . '_text' ] );

		$this->add_control( $part . '_note', [
			'label' => esc_html__( 'Small Text', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'dynamic' => [ 'active' => true ],
			'description' => esc_html__( 'A second, smaller line, such as "Free for 14 days". Empty: none.', 'refraction' ),
		] );

		$this->add_control( $part . '_note_place', [
			'label' => esc_html__( 'Small Text Goes', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'above',
			'options' => [
				'above' => esc_html__( 'Above the text', 'refraction' ),
				'below' => esc_html__( 'Below the text', 'refraction' ),
			],
			'condition' => [ $part . '_note!' => '' ],
		] );

		if ( 2 === $n ) {
			$this->add_control( 'round_note', [
				'type' => Controls_Manager::RAW_HTML,
				'raw' => esc_html__( 'In this look the second button shows only its icon. Its text is read out by screen readers.', 'refraction' ),
				'content_classes' => 'refraction-panel-alert refraction-panel-alert-info',
				'condition' => [ 'look' => 'round' ],
			] );
		}

		$this->end_injection();
	}

	private function register_between(): void {
		$this->content_section( 'section_between', esc_html__( 'Between The Buttons', 'refraction' ) );

		$this->add_control( 'between', [
			'label' => esc_html__( 'Show', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Nothing', 'refraction' ),
				'line' => esc_html__( 'A line', 'refraction' ),
				'text' => esc_html__( 'A word', 'refraction' ),
				'icon' => esc_html__( 'An icon', 'refraction' ),
			],
		] );

		$this->add_control( 'between_text', [
			'label' => esc_html__( 'Word', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'or', 'refraction' ),
			'dynamic' => [ 'active' => true ],
			'condition' => [ 'between' => 'text' ],
		] );

		$this->add_control( 'between_icon', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'default' => [ 'value' => 'fas fa-bolt', 'library' => 'fa-solid' ],
			'condition' => [ 'between' => 'icon' ],
		] );

		$this->add_control( 'between_line', [
			'label' => esc_html__( 'Line On Both Sides', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'condition' => [ 'between' => [ 'text', 'icon' ], 'between_place' => '', 'look!' => Looks::CLOSE ],
		] );

		$this->add_control( 'between_place', [
			'label' => esc_html__( 'Place', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'In a space of its own', 'refraction' ),
				'seam' => esc_html__( 'Over the edges of both', 'refraction' ),
			],
			'description' => esc_html__( 'Looks in one piece always have it over the seam.', 'refraction' ),
			'condition' => [ 'between' => [ 'text', 'icon' ], 'look!' => Looks::CLOSE ],
		] );

		$this->end_section();
	}

	private function register_layout(): void {
		$box = '{{WRAPPER}} .rf-db';

		$this->content_section( 'section_layout', esc_html__( 'Layout', 'refraction' ) );

		$this->add_responsive_control( 'direction', [
			'label' => esc_html__( 'Direction', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'default' => 'row',
			'toggle' => false,
			'options' => [
				'row' => [ 'title' => esc_html__( 'Side by side', 'refraction' ), 'icon' => 'rficon-arrow-right' ],
				'column' => [ 'title' => esc_html__( 'Stacked', 'refraction' ), 'icon' => 'rficon-arrow-down' ],
			],
			'description' => esc_html__( 'Stacked buttons are as wide as the widest one.', 'refraction' ),
			'selectors_dictionary' => [
				'row' => '--rf-db-dir: row; --rf-db-across: column; --rf-db-v: 0; --rf-db-cols: initial;',
				'column' => '--rf-db-dir: column; --rf-db-across: row; --rf-db-v: 1; --rf-db-cols: minmax(0, 1fr);',
			],
			'selectors' => [ $box => '{{VALUE}}' ],
		] );

		$this->add_responsive_control( 'widths', [
			'label' => esc_html__( 'Widths', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'auto',
			'options' => [
				'auto' => esc_html__( 'As wide as the words', 'refraction' ),
				'equal' => esc_html__( 'The same width', 'refraction' ),
				'fill' => esc_html__( 'Full width, shared', 'refraction' ),
			],
			'selectors_dictionary' => [
				'auto' => '--rf-db-display: flex; --rf-db-width: auto; --rf-db-flex: 0 1 auto;',
				'equal' => '--rf-db-display: grid; --rf-db-width: auto; --rf-db-flex: 0 1 auto;',
				'fill' => '--rf-db-display: flex; --rf-db-width: 100%; --rf-db-flex: 1 1 0px;',
			],
			'selectors' => [ $box => '{{VALUE}}' ],
		] );

		$this->add_responsive_control( 'align', [
			'label' => esc_html__( 'Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'flex-start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-text-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-text-align-center' ],
				'flex-end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-text-align-right' ],
			],
			'classes' => 'refraction-control-start-end',
			'selectors' => [ $box => '--rf-db-align: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'order', [
			'label' => esc_html__( 'Comes First', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'first',
			'options' => [
				'first' => esc_html__( 'The first button', 'refraction' ),
				'second' => esc_html__( 'The second button', 'refraction' ),
			],
			'description' => esc_html__( 'For a phone, when the main button should be on top there.', 'refraction' ),
			'selectors_dictionary' => [
				'first' => '--rf-db-first: 1;',
				'second' => '--rf-db-first: 0;',
			],
			'selectors' => [ $box => '{{VALUE}}' ],
		] );

		$this->add_responsive_control( 'gap', [
			'label' => esc_html__( 'Space Between', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 100 ], 'em' => [ 'min' => 0, 'max' => 6, 'step' => 0.1 ], 'rem' => [ 'min' => 0, 'max' => 6, 'step' => 0.1 ] ],
			'selectors' => [ $box => '--rf-db-gap-set: {{SIZE}}{{UNIT}};' ],
		] );

		$this->end_section();
	}

	private function register_colors(): void {
		$box = '{{WRAPPER}} .rf-db';

		$this->style_section( 'section_look_style', esc_html__( 'Look', 'refraction' ) );

		$this->add_control( 'main_color', [
			'label' => esc_html__( 'Main Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'global' => [ 'default' => Global_Colors::COLOR_ACCENT ],
			'selectors' => [ $box => '--rf-db-main: {{VALUE}};' ],
		] );

		$this->add_control( 'on_main', [
			'label' => esc_html__( 'Text On The Main Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Empty: black or white, whichever reads better.', 'refraction' ),
			'selectors' => [ $box => '--rf-db-on-set: {{VALUE}};' ],
		] );

		$this->add_control( 'second_color', [
			'label' => esc_html__( 'Second Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Of the second button: its fill, or its text and outline. Empty: made from the main color, or the color of the text around it.', 'refraction' ),
			'selectors' => [ $box => '--rf-db-second: {{VALUE}};' ],
		] );

		$this->add_control( 'on_second', [
			'label' => esc_html__( 'Text On The Second Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $box => '--rf-db-on-second-set: {{VALUE}};' ],
			'condition' => [ 'look' => [ 'two-tone', 'raised', 'hard-shadow', 'store', 'round', 'joined', 'slant', 'arrow', 'overlap', 'ticket', 'open' ] ],
		] );

		$this->add_control( 'line_color', [
			'label' => esc_html__( 'Line Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $box => '--rf-db-edge-set: {{VALUE}};' ],
			'condition' => [ 'look' => Looks::LINE_COLOR ],
		] );

		$this->add_responsive_control( 'line_width', [
			'label' => esc_html__( 'Line Thickness', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 10 ] ],
			'selectors' => [ $box => '--rf-db-line-set: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'look' => Looks::LINES ],
		] );

		$this->add_control( 'angle', [
			'label' => esc_html__( 'Gradient Angle', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'deg' ],
			'range' => [ 'deg' => [ 'min' => 0, 'max' => 360 ] ],
			'selectors' => [ $box => '--rf-db-angle: {{SIZE}}deg;' ],
			'condition' => [ 'look' => 'gradient' ],
		] );

		$this->add_responsive_control( 'depth', [
			'label' => esc_html__( 'Depth', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 20 ] ],
			'selectors' => [ $box => '--rf-db-depth-set: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'look' => Looks::DEEP ],
		] );

		$this->add_responsive_control( 'cut', [
			'label' => esc_html__( 'Size Of The Cut', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
			'selectors' => [ $box => '--rf-db-cut-set: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'look' => Looks::CUT ],
		] );

		$this->add_control( 'speed', [
			'label' => esc_html__( 'Speed Of Changes (ms)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'ms' ],
			'range' => [ 'ms' => [ 'min' => 0, 'max' => 1500, 'step' => 50 ] ],
			'selectors' => [ $box => '--rf-db-ms: {{SIZE}}ms;' ],
		] );

		$this->end_section();
	}

	/** What is usually the same on both, once. A button's own Style sections come after it and win. */
	private function register_both(): void {
		$button = '{{WRAPPER}} .refraction-button';

		$this->style_section( 'section_both', esc_html__( 'Both Buttons', 'refraction' ) );

		$this->add_group_control( Group_Control_Typography::get_type(), [
			'name' => 'both_typography',
			'global' => [ 'default' => Global_Typography::TYPOGRAPHY_ACCENT ],
			'selector' => $button,
		] );

		$this->add_responsive_control( 'both_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%', 'em', 'rem', 'vw', 'custom' ],
			'selectors' => [ $button => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'corners', [
			'label' => esc_html__( 'Rounded Corners', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 100 ], 'em' => [ 'min' => 0, 'max' => 5, 'step' => 0.1 ], 'rem' => [ 'min' => 0, 'max' => 5, 'step' => 0.1 ] ],
			'description' => esc_html__( 'On joined buttons only the outer corners are rounded. For four different corners use the button\'s own Border Radius.', 'refraction' ),
			'selectors' => [
				'{{WRAPPER}} .rf-db' => '--rf-db-round-set: {{SIZE}}{{UNIT}};',
				'{{WRAPPER}} :where(.rf-db.is-plain) .refraction-button' => 'border-radius: {{SIZE}}{{UNIT}};',
			],
		] );

		$this->add_responsive_control( 'min_height', [
			'label' => esc_html__( 'Smallest Height', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => 20, 'max' => 160 ], 'em' => [ 'min' => 1, 'max' => 8, 'step' => 0.1 ], 'rem' => [ 'min' => 1, 'max' => 8, 'step' => 0.1 ] ],
			'selectors' => [
				'{{WRAPPER}} .rf-db' => '--rf-db-height: {{SIZE}}{{UNIT}};',
				$button => 'min-height: {{SIZE}}{{UNIT}};',
			],
		] );

		$this->end_section();
	}

	/** The Button's Style sections. Its own background and border also take the place of what a look draws there. */
	private function register_button_style( int $n, string $label ): void {
		/* translators: %s: The button's name ("First Button"). */
		$icon = sprintf( esc_html__( '%s Icon', 'refraction' ), $label );

		Part_Controls::add( $this, 'button', self::PARTS[ $n ], [
			'section_style' => [ 'label' => $label ],
			'section_style_icon' => [ 'label' => $icon ],
		], [
			// The pair has one Alignment; the look colors the buttons, and Both Buttons gives them their font.
			'exclude' => [ 'align' ],
			'global_defaults' => false,
			'selectors' => [
				'background_color' => [ '{{WRAPPER}} .refraction-button' => 'background-color: {{VALUE}}; background-image: none;' ],
				'button_background_hover_color' => [ '{{WRAPPER}} .refraction-button:hover, {{WRAPPER}} .refraction-button:focus' => 'background-color: {{VALUE}}; background-image: none; --rf-db-pour: {{VALUE}};' ],
				'border_border' => [ '{{WRAPPER}} .refraction-button' => 'border-style: {{VALUE}}; --rf-db-ring: none;' ],
			],
		] );
	}

	private function register_note_style(): void {
		$this->style_section( 'section_note_style', esc_html__( 'Small Text', 'refraction' ), [] );

		$this->add_control( 'note_color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Empty: the button\'s text color.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}} .rf-db .rf-db__note' => 'color: {{VALUE}};' ],
		] );

		$this->add_group_control( Group_Control_Typography::get_type(), [
			'name' => 'note_typography',
			'selector' => '{{WRAPPER}} .rf-db .rf-db__note',
		] );

		$this->space_control( 'note_gap', esc_html__( 'Space To The Text', 'refraction' ), '{{WRAPPER}} .rf-db .rf-db__words', 'gap', [], [ 'px' => [ 'max' => 30 ] ] );

		$this->add_control( 'words_align', [
			'label' => esc_html__( 'Lines Start At', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'flex-start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-text-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-text-align-center' ],
				'flex-end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-text-align-right' ],
			],
			'classes' => 'refraction-control-start-end',
			'selectors_dictionary' => [
				'flex-start' => 'align-items: flex-start; text-align: start;',
				'center' => 'align-items: center; text-align: center;',
				'flex-end' => 'align-items: flex-end; text-align: end;',
			],
			'selectors' => [ '{{WRAPPER}} .rf-db .rf-db__words' => '{{VALUE}}' ],
		] );

		$this->end_section();
	}

	private function register_between_style(): void {
		$box = '{{WRAPPER}} .rf-db';
		$badge = [ 'between' => [ 'text', 'icon' ] ];
		$line = [ 'relation' => 'or', 'terms' => [
			[ 'name' => 'between', 'operator' => '===', 'value' => 'line' ],
			[ 'relation' => 'and', 'terms' => [
				[ 'name' => 'between', 'operator' => 'in', 'value' => [ 'text', 'icon' ] ],
				[ 'name' => 'between_line', 'operator' => '===', 'value' => 'yes' ],
				[ 'name' => 'between_place', 'operator' => '===', 'value' => '' ],
				[ 'name' => 'look', 'operator' => '!in', 'value' => Looks::CLOSE ],
			] ],
		] ];

		$this->style_section( 'section_between_style', esc_html__( 'Between The Buttons', 'refraction' ), [ 'between!' => '' ] );

		$this->add_responsive_control( 'between_icon_size', [
			'label' => esc_html__( 'Icon Size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => 6, 'max' => 80 ] ],
			'selectors' => [ $box . ' .rf-db__badge' => 'font-size: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'between' => 'icon' ],
		] );

		$this->add_group_control( Group_Control_Typography::get_type(), [
			'name' => 'between_typography',
			'selector' => $box . ' .rf-db__badge',
			'condition' => [ 'between' => 'text' ],
		] );

		Part_Style::add( $this, 'between_badge', $box . ' .rf-db__badge', [ 'color', 'background', 'border', 'corners', 'shadow', 'padding' ], [ 'condition' => $badge ] );

		$this->add_control( 'between_line_heading', [
			'label' => esc_html__( 'Line', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
			'classes' => 'rf-panel-category',
			'conditions' => $line,
		] );

		$this->add_control( 'between_line_color', [
			'label' => esc_html__( 'Line Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $box => '--rf-db-mid-color: {{VALUE}};' ],
			'conditions' => $line,
		] );

		$this->add_control( 'between_line_style', [
			'label' => esc_html__( 'Line Style', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'solid',
			'options' => [
				'solid' => esc_html__( 'Solid', 'refraction' ),
				'dashed' => esc_html__( 'Dashed', 'refraction' ),
				'dotted' => esc_html__( 'Dotted', 'refraction' ),
			],
			'selectors' => [ $box => '--rf-db-mid-style: {{VALUE}};' ],
			'conditions' => $line,
		] );

		$this->add_responsive_control( 'between_line_width', [
			'label' => esc_html__( 'Line Thickness', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 1, 'max' => 12 ] ],
			'selectors' => [ $box => '--rf-db-mid-line: {{SIZE}}{{UNIT}};' ],
			'conditions' => $line,
		] );

		$this->add_responsive_control( 'between_line_length', [
			'label' => esc_html__( 'Line Length', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%' ],
			'range' => [ '%' => [ 'min' => 10, 'max' => 100 ] ],
			'selectors' => [ $box => '--rf-db-mid-length: calc({{SIZE}} / 100);' ],
			'conditions' => $line,
		] );

		$this->end_section();
	}

	/* ------------------------------------------------------------- drawing */

	protected function render() {
		$settings = $this->get_settings_for_display();
		$looks = Looks::all();
		$look = isset( $looks[ $settings['look'] ?? '' ] ) ? $settings['look'] : 'outline';
		$buttons = array_filter( array_map( fn( $n ) => $this->button_html( $n, $settings, $look ), array_combine( [ 1, 2 ], [ 1, 2 ] ) ) );

		if ( ! $buttons ) {
			return;
		}

		$mid = 2 === count( $buttons ) ? $this->between_html( $settings, $look ) : '';
		$pair = in_array( $settings['hover_pair'] ?? '', [ 'grow', 'dim', 'part', 'swap' ], true ) ? $settings['hover_pair'] : '';

		$this->add_render_attribute( 'box', 'class', array_filter( [
			'rf-db',
			'rf-db--' . $look,
			'is-' . $looks[ $look ][1],
			in_array( $look, Looks::PLAIN, true ) ? 'is-plain' : '',
			$pair ? 'rf-db--pair-' . $pair : '',
			$mid ? 'has-mid' : '',
			false !== strpos( $mid, ' is-seam' ) ? 'has-seam' : '',
			'slide' === $look ? 'rests-' . ( '2' === (string) ( $settings['slide_rest'] ?? '1' ) ? 2 : 1 ) : '',
			1 === count( $buttons ) ? 'is-alone' : '',
		] ) );

		// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- built by the Button widget and from escaped parts.
		echo '<div ' . $this->get_render_attribute_string( 'box' ) . '><div class="rf-db__row">';
		echo 'slide' === $look ? '<span class="rf-db__thumb" aria-hidden="true"></span>' : '';
		echo ( $buttons[1] ?? '' ) . $mid . ( $buttons[2] ?? '' );
		echo '</div></div>';
		// phpcs:enable
	}

	/** One button: the Button widget's own markup, with the small text in its words. Empty with no text and no icon. */
	private function button_html( int $n, array $settings, string $look ): string {
		$part = self::PARTS[ $n ];
		$text = trim( (string) ( $settings[ $part . '_text' ] ?? '' ) );
		$note = trim( (string) ( $settings[ $part . '_note' ] ?? '' ) );
		$round = 'round' === $look && 2 === $n;
		$words = '' === $text ? '' : '<span class="rf-db__label"' . self::bind( $part . '_text' ) . '>' . $text . '</span>';

		if ( '' !== $note ) {
			$small = '<span class="rf-db__note"' . self::bind( $part . '_note' ) . '>' . $note . '</span>';
			$words = 'below' === ( $settings[ $part . '_note_place' ] ?? '' ) ? $words . $small : $small . $words;
		}

		$html = Part_Render::html( $this, 'button', $part, $settings, [ 'text' => '' === $words ? '' : '<span class="rf-db__words">' . $words . '</span>' ], [ 'rf-db__item', 'is-' . $n ] );

		// The round button without an icon of its own.
		if ( $round && '' !== $html && empty( $settings[ $part . '_selected_icon' ]['value'] ) ) {
			$html = str_replace( '<span class="refraction-button-text">', '<span class="refraction-button-icon"><svg class="e-font-icon-svg rf-db__arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h11M8.5 3.5 13 8l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="refraction-button-text">', $html );
		}

		return $html;
	}

	/** Typing in the panel changes the words in place, without asking the server to draw the widget again. */
	private static function bind( string $setting ): string {
		return ' data-binding-type="content" data-binding-setting="' . esc_attr( $setting ) . '" data-binding-config="' . esc_attr( wp_json_encode( [ $setting => [ 'editType' => 'lines', 'emptyRenders' => true ] ] ) ) . '"';
	}

	private function between_html( array $settings, string $look ): string {
		$kind = $settings['between'] ?? '';
		$close = in_array( $look, Looks::CLOSE, true );
		$inner = '';

		if ( 'text' === $kind ) {
			$word = trim( wp_strip_all_tags( (string) ( $settings['between_text'] ?? '' ) ) );
			$inner = '' === $word ? '' : '<span class="rf-db__badge">' . esc_html( $word ) . '</span>';
		} elseif ( 'icon' === $kind && ! empty( $settings['between_icon']['value'] ) ) {
			ob_start();
			Icons_Manager::render_icon( $settings['between_icon'], [ 'aria-hidden' => 'true' ] );
			$inner = '<span class="rf-db__badge" aria-hidden="true">' . ob_get_clean() . '</span>';
		}

		if ( 'line' !== $kind && '' === $inner ) {
			return '';
		}

		$seam = 'line' !== $kind && ( $close || 'seam' === ( $settings['between_place'] ?? '' ) );
		$class = 'rf-db__mid is-' . $kind . ( $seam ? ' is-seam' : '' ) . ( 'line' !== $kind && ! $seam && 'yes' === ( $settings['between_line'] ?? '' ) ? ' has-line' : '' );

		return '<span class="' . esc_attr( $class ) . '"' . ( 'line' === $kind ? ' aria-hidden="true"' : '' ) . '>' . $inner . '</span>';
	}
}

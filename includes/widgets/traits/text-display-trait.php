<?php
namespace Refraction\Includes\Widgets\Traits;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Typography;
use Refraction\Icons_Manager;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Includes\Widgets\Parts\Part_Render;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * How a widget shows its description or main text: as text, cut to a number of lines (with a Show more / Show less
 * toggle and the full text in a tooltip, each if wanted), or as a tooltip. Used by Text Editor, Icon Box, Image Box,
 * Testimonial, Alert, Call to Action and Author Box. Styles in frontend/partials/_text-display.scss (in frontend.css),
 * the toggle in frontend/handlers/read-more.js. The control names start with box_ (they began in the box widgets).
 *
 * The widget gives its text element the classes from text_display_classes() and prints text_display_after_html()
 * after it; in tooltip mode, a widget with nothing else to hover prints text_display_trigger_html() too.
 *
 * Read More (0.203.0): the cut can be a height, end in a fade or a gradient color, and the toggle has ready wording,
 * five places and ways to open. A widget made with it from the start (Content Text) draws its toggle as the Button
 * widget (read_more_part()); the older ones keep their own toggle and its saved style.
 */
trait Text_Display_Trait {

	/** Whether the widget offers the tooltip modes (add_text_display_controls()'s tooltip argument). */
	private bool $text_display_tooltips = true;

	/** The prefix of the Button part drawing the toggle ('' for the older toggle with its own style settings). */
	protected function read_more_part(): string {
		return '';
	}

	/** The toggle's ready wording: what it says closed and open. */
	protected static function read_more_words(): array {
		return [
			'read' => [ __( 'Read more', 'refraction' ), __( 'Read less', 'refraction' ) ],
			'learn' => [ __( 'Learn more', 'refraction' ), __( 'Show less', 'refraction' ) ],
			'view' => [ __( 'View more', 'refraction' ), __( 'View less', 'refraction' ) ],
			'see' => [ __( 'See more', 'refraction' ), __( 'See less', 'refraction' ) ],
			'show' => [ __( 'Show more', 'refraction' ), __( 'Show less', 'refraction' ) ],
			'full' => [ __( 'Read the full text', 'refraction' ), __( 'Close', 'refraction' ) ],
			'details' => [ __( 'View details', 'refraction' ), __( 'Hide details', 'refraction' ) ],
		];
	}

	/**
	 * @param array $args label: the select's label; trigger: whether tooltip mode needs a trigger text (the widget has
	 *                    nothing else to hover); tooltip: false where a tooltip would be cut off (a box that clips
	 *                    what overflows it); condition: when the controls show; elements: whether the text can be cut after its first elements;
	 *                    defaults: [ setting => value to start with ].
	 */
	protected function add_text_display_controls( array $args = [] ): void {
		$condition = $args['condition'] ?? [];
		$when = static fn( array $more ) => array_merge( $condition, $more );
		$tooltips = $args['tooltip'] ?? true;
		$this->text_display_tooltips = $tooltips;
		$starts = $args['defaults'] ?? [];
		$cut = $when( [ 'box_description_display' => 'clamp' ] );
		$options = [
			'text' => esc_html__( 'As text', 'refraction' ),
			'clamp' => esc_html__( 'Cut to a number of lines', 'refraction' ),
		];

		if ( $tooltips ) {
			$options['tooltip'] = esc_html__( 'As a tooltip (on hover)', 'refraction' );
		}

		$this->add_control(
			'box_description_display',
			[
				'label' => $args['label'] ?? esc_html__( 'Show The Description', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'text',
				'options' => $options,
				'prefix_class' => 'refraction-box-desc-',
				// The markup changes with it, not only the class (a widget drawn by the server would keep the old one).
				'render_type' => 'template',
				'separator' => 'before',
				'condition' => $condition,
			]
		);

		$this->add_control(
			'box_clamp_by',
			[
				'label' => esc_html__( 'Cut After', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'options' => [
					'' => esc_html__( 'A number of lines', 'refraction' ),
					'height' => esc_html__( 'A height', 'refraction' ),
				] + ( empty( $args['elements'] ) ? [] : [ 'elements' => esc_html__( 'The first elements', 'refraction' ) ] ),
				'prefix_class' => 'refraction-more-by-',
				'render_type' => 'template',
				'condition' => $cut,
			]
		);

		$this->add_responsive_control(
			'box_clamp_height',
			[
				'label' => esc_html__( 'Height', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em', 'rem', 'vh' ],
				'range' => [ 'px' => [ 'min' => 20, 'max' => 800 ], 'em' => [ 'min' => 1, 'max' => 50 ], 'rem' => [ 'min' => 1, 'max' => 50 ] ],
				'default' => [ 'size' => 160, 'unit' => 'px' ],
				'selectors' => [ '{{WRAPPER}}' => '--rf-more-cut: {{SIZE}}{{UNIT}};' ],
				'condition' => $when( [ 'box_description_display' => 'clamp', 'box_clamp_by' => 'height' ] ),
			]
		);

		if ( ! empty( $args['elements'] ) ) {
			$this->add_control(
				'box_clamp_elements',
				[
					'label' => esc_html__( 'Elements To Show', 'refraction' ),
					'type' => Controls_Manager::NUMBER,
					'min' => 1,
					'max' => 50,
					'default' => 1,
					'description' => esc_html__( 'Counted after the headings the text starts with, which always show. An icon list counts as one.', 'refraction' ),
					'condition' => $when( [ 'box_description_display' => 'clamp', 'box_clamp_by' => 'elements' ] ),
				]
			);
		}

		$this->add_responsive_control(
			'box_description_lines',
			[
				'label' => esc_html__( 'Lines', 'refraction' ),
				'type' => Controls_Manager::NUMBER,
				'min' => 1,
				'max' => 30,
				'default' => 3,
				'selectors' => [ '{{WRAPPER}}' => '--rf-box-lines: {{VALUE}};' ],
				'render_type' => 'template',
				'condition' => $when( [ 'box_description_display' => 'clamp', 'box_clamp_by' => '' ] ),
			]
		);

		$this->add_control(
			'box_fade',
			[
				'label' => esc_html__( 'End Of The Cut Text', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => $starts['box_fade'] ?? '',
				'options' => [
					'' => esc_html__( 'Plain', 'refraction' ),
					'fade' => esc_html__( 'Fade out', 'refraction' ),
					'color' => esc_html__( 'Gradient color', 'refraction' ),
				],
				'prefix_class' => 'refraction-more-fade-',
				'description' => esc_html__( 'Fade out works on any background, pictures too. Gradient color covers the last lines with your colors.', 'refraction' ),
				'condition' => $cut,
			]
		);

		$this->add_control(
			'box_fade_color',
			[
				'label' => esc_html__( 'Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}}' => '--rf-more-c1: {{VALUE}};' ],
				'condition' => $when( [ 'box_description_display' => 'clamp', 'box_fade' => 'color' ] ),
			]
		);

		$this->add_control(
			'box_fade_color_b',
			[
				'label' => esc_html__( 'Second Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}}' => '--rf-more-c2: {{VALUE}};' ],
				'description' => esc_html__( 'Halfway up. Empty: the first color, thinner.', 'refraction' ),
				'condition' => $when( [ 'box_description_display' => 'clamp', 'box_fade' => 'color' ] ),
			]
		);

		$this->add_responsive_control(
			'box_fade_size',
			[
				'label' => esc_html__( 'Fade Height', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em', '%' ],
				'range' => [ 'px' => [ 'min' => 10, 'max' => 400 ], 'em' => [ 'min' => 1, 'max' => 20, 'step' => 0.1 ] ],
				'selectors' => [ '{{WRAPPER}}' => '--rf-more-fade: {{SIZE}}{{UNIT}};' ],
				'condition' => $when( [ 'box_description_display' => 'clamp', 'box_fade!' => '' ] ),
			]
		);

		$this->add_control(
			'box_read_more',
			[
				'label' => $this->read_more_part() ? esc_html__( 'Read More Button', 'refraction' ) : esc_html__( 'Show More Toggle', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => $starts['box_read_more'] ?? '',
				'description' => esc_html__( 'A text link or button under the cut text that opens the whole text (and closes it again). Hidden when the text is short enough not to be cut.', 'refraction' ),
				'condition' => $when( [ 'box_description_display' => 'clamp' ] ),
			]
		);

		$read_more = $when( [ 'box_description_display' => 'clamp', 'box_read_more' => 'yes' ] );

		$own_words = array_merge( $read_more, [ 'box_read_more_words' => '' ] );

		$this->add_control(
			'box_read_more_words',
			[
				'label' => esc_html__( 'Wording', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => $starts['box_read_more_words'] ?? '',
				'options' => [ '' => esc_html__( 'Own words', 'refraction' ) ] + array_map( static fn( $pair ) => esc_html( $pair[0] . ' / ' . $pair[1] ), static::read_more_words() ),
				'condition' => $read_more,
			]
		);

		$this->add_control(
			'box_read_more_text',
			[
				'label' => esc_html__( 'Show More Text', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'default' => esc_html__( 'Show more', 'refraction' ),
				'condition' => $own_words,
			]
		);

		$this->add_control(
			'box_read_less_text',
			[
				'label' => esc_html__( 'Show Less Text', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'default' => esc_html__( 'Show less', 'refraction' ),
				'description' => esc_html__( 'Empty: the toggle disappears once the text is open.', 'refraction' ),
				'condition' => $own_words,
			]
		);

		if ( ! $this->read_more_part() ) {
			$this->add_control(
				'box_read_more_style',
				[
					'label' => esc_html__( 'Toggle Style', 'refraction' ),
					'type' => Controls_Manager::SELECT,
					'default' => 'button',
					'options' => [
						'button' => esc_html__( 'Button', 'refraction' ),
						'text' => esc_html__( 'Text link', 'refraction' ),
					],
					'condition' => $read_more,
				]
			);

			$this->add_control(
				'box_read_more_icon',
				[
					'label' => esc_html__( 'Toggle Icon', 'refraction' ),
					'type' => Controls_Manager::ICONS,
					'skin' => 'inline',
					'label_block' => false,
					'default' => [ 'value' => 'fas fa-chevron-down', 'library' => 'fa-solid' ],
					'description' => esc_html__( 'Turns upside down when the text is open.', 'refraction' ),
					'condition' => $read_more,
				]
			);
		} else {
			$this->add_control(
				'box_read_more_look',
				[
					'label' => esc_html__( 'Button Look', 'refraction' ),
					'type' => Controls_Manager::SELECT,
					'default' => 'link',
					'options' => [
						'fill' => esc_html__( 'Filled', 'refraction' ),
						'outline' => esc_html__( 'Outline', 'refraction' ),
						'soft' => esc_html__( 'Soft', 'refraction' ),
						'link' => esc_html__( 'Text link', 'refraction' ),
						'underline' => esc_html__( 'Underlined link', 'refraction' ),
					],
					'prefix_class' => 'refraction-more-look-',
					'description' => esc_html__( 'A start: every part of it can be changed in Style > Read More Button.', 'refraction' ),
					'condition' => $read_more,
				]
			);
		}

		$this->add_read_more_place_controls( $read_more, $starts );

		if ( ! $tooltips ) {
			return;
		}

		$this->add_control(
			'box_description_full_tooltip',
			[
				'label' => esc_html__( 'Full Text In A Tooltip', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'description' => esc_html__( 'Hovering shows the whole text.', 'refraction' ),
				'condition' => $when( [ 'box_description_display' => 'clamp' ] ),
			]
		);

		if ( ! empty( $args['trigger'] ) ) {
			$this->add_control(
				'box_tooltip_trigger',
				[
					'label' => esc_html__( 'Tooltip Trigger Text', 'refraction' ),
					'type' => Controls_Manager::TEXT,
					'dynamic' => [ 'active' => true ],
					'default' => esc_html__( 'More info', 'refraction' ),
					'description' => esc_html__( 'Shown in place of the text; hovering it (or reaching it with the keyboard) shows the text.', 'refraction' ),
					'condition' => $when( [ 'box_description_display' => 'tooltip' ] ),
				]
			);

			$this->add_control(
				'box_tooltip_trigger_icon',
				[
					'label' => esc_html__( 'Trigger Icon', 'refraction' ),
					'type' => Controls_Manager::ICONS,
					'skin' => 'inline',
					'label_block' => false,
					'default' => [ 'value' => 'fas fa-info-circle', 'library' => 'fa-solid' ],
					'condition' => $when( [ 'box_description_display' => 'tooltip' ] ),
				]
			);
		}

		$this->add_control(
			'box_tooltip_position',
			[
				'label' => esc_html__( 'Tooltip Position', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'bottom',
				'options' => [
					'bottom' => esc_html__( 'Under it', 'refraction' ),
					'top' => esc_html__( 'Above it', 'refraction' ),
				],
				'prefix_class' => 'refraction-box-tooltip-',
				'conditions' => [
					'relation' => 'or',
					'terms' => [
						[ 'name' => 'box_description_display', 'value' => 'tooltip' ],
						[
							'relation' => 'and',
							'terms' => [
								[ 'name' => 'box_description_display', 'value' => 'clamp' ],
								[ 'name' => 'box_description_full_tooltip', 'value' => 'yes' ],
							],
						],
					],
				],
			]
		);
	}

	/** The toggle's place, its icon's moves and how the text opens (0.203.0). They are classes, so every widget has them. */
	private function add_read_more_place_controls( array $read_more, array $starts ): void {
		$this->add_control(
			'box_read_more_place',
			[
				'label' => esc_html__( 'Button Place', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'options' => [
					'' => esc_html__( 'Under the text', 'refraction' ),
					'overlay' => esc_html__( 'Over the end of the text', 'refraction' ),
					'inline' => esc_html__( 'At the end of the last line', 'refraction' ),
					'lines' => esc_html__( 'Between two lines', 'refraction' ),
					'round' => esc_html__( 'Round, icon only, on the edge', 'refraction' ),
				],
				'prefix_class' => 'refraction-more-at-',
				'condition' => $read_more,
			]
		);

		$this->add_control(
			'box_read_more_line_color',
			[
				'label' => esc_html__( 'Lines Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}}' => '--rf-more-line: {{VALUE}};' ],
				'condition' => array_merge( $read_more, [ 'box_read_more_place' => 'lines' ] ),
			]
		);

		if ( $this->read_more_part() ) {
			$this->add_responsive_control(
				'box_read_more_spacing',
				[
					'label' => esc_html__( 'Space Above', 'refraction' ),
					'type' => Controls_Manager::SLIDER,
					'size_units' => [ 'px', 'em' ],
					'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ] ],
					'selectors' => [ '{{WRAPPER}}' => '--rf-more-space: {{SIZE}}{{UNIT}};' ],
					'condition' => $read_more,
				]
			);
		}

		$this->add_control(
			'box_read_more_motion',
			[
				'label' => esc_html__( 'The Text Opens', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => $starts['box_read_more_motion'] ?? '',
				'options' => [
					'' => esc_html__( 'At once', 'refraction' ),
					'slide' => esc_html__( 'Sliding', 'refraction' ),
					'soft' => esc_html__( 'Sliding, words fading in', 'refraction' ),
					'cascade' => esc_html__( 'Paragraph by paragraph', 'refraction' ),
					'spring' => esc_html__( 'With a spring', 'refraction' ),
				],
				'prefix_class' => 'refraction-more-motion-',
				'separator' => 'before',
				'condition' => $read_more,
			]
		);

		$this->add_control(
			'box_read_more_speed',
			[
				'label' => esc_html__( 'Duration', 'refraction' ) . ' (ms)',
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 100, 'max' => 2000, 'step' => 50 ] ],
				'selectors' => [ '{{WRAPPER}}' => '--rf-more-speed: {{SIZE}};' ],
				'condition' => array_merge( $read_more, [ 'box_read_more_motion!' => '' ] ),
			]
		);

		$this->add_control(
			'box_read_more_back',
			[
				'label' => esc_html__( 'Back To The Start When Closed', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => $starts['box_read_more_back'] ?? '',
				'prefix_class' => 'refraction-more-back-',
				'description' => esc_html__( 'After closing a long text, the page scrolls back to where it starts.', 'refraction' ),
				'condition' => $read_more,
			]
		);

		$this->add_control(
			'box_read_more_turn',
			[
				'label' => esc_html__( 'Icon When Open', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'options' => [
					'' => esc_html__( 'Upside down', 'refraction' ),
					'quarter' => esc_html__( 'A quarter turn', 'refraction' ),
					'cross' => esc_html__( 'Tilted (a plus becomes a cross)', 'refraction' ),
					'none' => esc_html__( 'The same', 'refraction' ),
				],
				'prefix_class' => 'refraction-more-turn-',
				'condition' => $read_more,
			]
		);

		$this->add_control(
			'box_read_more_cue',
			[
				'label' => esc_html__( 'Invite A Press', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'options' => [
					'' => esc_html__( 'None', 'refraction' ),
					'bob' => esc_html__( 'Icon moves up and down', 'refraction' ),
					'nudge' => esc_html__( 'Icon moves to the side', 'refraction' ),
					'pulse' => esc_html__( 'A ring spreads from the button', 'refraction' ),
				],
				'prefix_class' => 'refraction-more-cue-',
				'description' => esc_html__( 'While the text is closed.', 'refraction' ),
				'condition' => $read_more,
			]
		);
	}

	/** The toggle's icon, icon position and spacing: the Button widget's content settings (its words are above). */
	protected function add_read_more_button_content(): void {
		Part_Controls::add( $this, 'button', $this->read_more_part(), [
			'section_button' => [ 'label' => esc_html__( 'Read More Button', 'refraction' ) ],
		], $this->read_more_part_args() );
	}

	private function read_more_part_args(): array {
		return [
			'condition' => [ 'box_description_display' => 'clamp', 'box_read_more' => 'yes' ],
			'defaults' => [
				'selected_icon' => [ 'value' => 'fas fa-chevron-down', 'library' => 'fa-solid' ],
				'icon_align' => is_rtl() ? 'row' : 'row-reverse',
			],
			'exclude' => [ 'text', 'link' ],
			// Button Look gives the colors to start with: a global one would win over it.
			'global_defaults' => false,
		];
	}

	/** Style > Show More Toggle and Style > Tooltip, after the widget's last style section. */
	protected function add_text_display_style_controls(): void {
		if ( $this->read_more_part() ) {
			Part_Controls::add( $this, 'button', $this->read_more_part(), [
				'section_style' => [ 'label' => esc_html__( 'Read More Button', 'refraction' ) ],
				'section_style_icon' => [ 'label' => esc_html__( 'Read More Button Icon', 'refraction' ) ],
			], $this->read_more_part_args() );

			return;
		}

		$toggle = '{{WRAPPER}} .refraction-read-more';

		$this->start_controls_section(
			'section_style_read_more',
			[
				'label' => esc_html__( 'Show More Toggle', 'refraction' ),
				'tab' => Controls_Manager::TAB_STYLE,
				'condition' => [ 'box_description_display' => 'clamp', 'box_read_more' => 'yes' ],
			]
		);

		$this->add_responsive_control(
			'box_read_more_align',
			[
				'label' => esc_html__( 'Alignment', 'refraction' ),
				'type' => Controls_Manager::CHOOSE,
				'options' => [
					'start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
					'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
					'end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
					'stretch' => [ 'title' => esc_html__( 'Full width', 'refraction' ), 'icon' => 'rficon-h-align-stretch' ],
				],
				'selectors_dictionary' => [
					'start' => '--rf-read-more-justify: flex-start; --rf-read-more-width: auto;',
					'center' => '--rf-read-more-justify: center; --rf-read-more-width: auto;',
					'end' => '--rf-read-more-justify: flex-end; --rf-read-more-width: auto;',
					'stretch' => '--rf-read-more-justify: stretch; --rf-read-more-width: 100%;',
				],
				'selectors' => [ '{{WRAPPER}} .refraction-read-more-wrap' => '{{VALUE}}' ],
				'description' => esc_html__( 'Default: a button runs the full width, a text link sits at the start.', 'refraction' ),
			]
		);

		$this->add_group_control(
			Group_Control_Typography::get_type(),
			[
				'name' => 'box_read_more_typography',
				'selector' => $toggle,
			]
		);

		$this->start_controls_tabs( 'box_read_more_tabs' );

		foreach ( [ 'normal' => esc_html__( 'Normal', 'refraction' ), 'hover' => esc_html__( 'Hover', 'refraction' ) ] as $state => $label ) {
			$selector = 'hover' === $state ? $toggle . ':hover, ' . $toggle . ':focus-visible' : $toggle;

			$this->start_controls_tab( 'box_read_more_tab_' . $state, [ 'label' => $label ] );

			$this->add_control( 'box_read_more_color_' . $state, [
				'label' => esc_html__( 'Text Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ $selector => 'color: {{VALUE}}; fill: {{VALUE}};' ],
			] );

			$this->add_control( 'box_read_more_bg_' . $state, [
				'label' => esc_html__( 'Background Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ $selector => 'background-color: {{VALUE}};' ],
			] );

			$this->add_control( 'box_read_more_border_color_' . $state, [
				'label' => esc_html__( 'Border Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ $selector => 'border-color: {{VALUE}};' ],
			] );

			$this->end_controls_tab();
		}

		$this->end_controls_tabs();

		$this->add_responsive_control(
			'box_read_more_padding',
			[
				'label' => esc_html__( 'Padding', 'refraction' ),
				'type' => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', 'rem' ],
				'selectors' => [ $toggle => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
				'separator' => 'before',
			]
		);

		$this->add_responsive_control(
			'box_read_more_radius',
			[
				'label' => esc_html__( 'Border Radius', 'refraction' ),
				'type' => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', '%', 'em' ],
				'selectors' => [ $toggle => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
			]
		);

		$this->add_responsive_control(
			'box_read_more_border_width',
			[
				'label' => esc_html__( 'Border Width', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 0, 'max' => 10 ] ],
				'selectors' => [ $toggle => 'border-width: {{SIZE}}{{UNIT}};' ],
			]
		);

		$this->add_responsive_control(
			'box_read_more_spacing',
			[
				'label' => esc_html__( 'Space Above', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em' ],
				'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ] ],
				'selectors' => [ '{{WRAPPER}} .refraction-read-more-wrap' => 'margin-block-start: {{SIZE}}{{UNIT}};' ],
			]
		);

		$this->add_responsive_control(
			'box_read_more_icon_size',
			[
				'label' => esc_html__( 'Icon Size', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em' ],
				'range' => [ 'px' => [ 'min' => 6, 'max' => 40 ] ],
				'selectors' => [ $toggle . ' .refraction-read-more__icon' => 'font-size: {{SIZE}}{{UNIT}};' ],
				'condition' => [ 'box_read_more_icon[value]!' => '' ],
			]
		);

		$this->end_controls_section();

		if ( ! $this->text_display_tooltips ) {
			return;
		}

		$tooltip = '{{WRAPPER}} .refraction-box-tooltip.refraction-box-tooltip';

		$this->start_controls_section(
			'section_style_box_tooltip',
			[
				'label' => esc_html__( 'Tooltip', 'refraction' ),
				'tab' => Controls_Manager::TAB_STYLE,
				'conditions' => [
					'relation' => 'or',
					'terms' => [
						[ 'name' => 'box_description_display', 'value' => 'tooltip' ],
						[ 'name' => 'box_description_full_tooltip', 'value' => 'yes' ],
					],
				],
			]
		);

		$this->add_control( 'box_tooltip_bg', [
			'label' => esc_html__( 'Background Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}}' => '--rf-box-tooltip-bg: {{VALUE}};' ],
		] );

		$this->add_control( 'box_tooltip_color', [
			'label' => esc_html__( 'Text Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $tooltip . '.refraction-box-tooltip, ' . $tooltip . '.refraction-box-tooltip *' => 'color: {{VALUE}};' ],
		] );

		$this->add_group_control(
			Group_Control_Typography::get_type(),
			[
				'name' => 'box_tooltip_typography',
				'selector' => $tooltip,
			]
		);

		$this->add_responsive_control(
			'box_tooltip_width',
			[
				'label' => esc_html__( 'Width', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ 'px', '%' ],
				'range' => [ 'px' => [ 'min' => 100, 'max' => 600 ] ],
				'selectors' => [ $tooltip => 'width: {{SIZE}}{{UNIT}}; max-width: 90vw;' ],
			]
		);

		$this->add_responsive_control(
			'box_tooltip_padding',
			[
				'label' => esc_html__( 'Padding', 'refraction' ),
				'type' => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em' ],
				'selectors' => [ $tooltip => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
			]
		);

		$this->add_responsive_control(
			'box_tooltip_radius',
			[
				'label' => esc_html__( 'Border Radius', 'refraction' ),
				'type' => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', '%' ],
				'selectors' => [ $tooltip => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
			]
		);

		$this->add_group_control(
			Group_Control_Border::get_type(),
			[
				'name' => 'box_tooltip_border',
				'selector' => $tooltip,
			]
		);

		$this->add_control( 'box_tooltip_trigger_color', [
			'label' => esc_html__( 'Trigger Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'separator' => 'before',
			'selectors' => [ '{{WRAPPER}} .refraction-text-tooltip-trigger' => 'color: {{VALUE}}; fill: {{VALUE}};' ],
			'condition' => [ 'box_description_display' => 'tooltip', 'box_tooltip_trigger!' => '' ],
		] );

		$this->add_group_control(
			Group_Control_Typography::get_type(),
			[
				'name' => 'box_tooltip_trigger_typography',
				'label' => esc_html__( 'Trigger Typography', 'refraction' ),
				'selector' => '{{WRAPPER}} .refraction-text-tooltip-trigger',
				'condition' => [ 'box_description_display' => 'tooltip', 'box_tooltip_trigger!' => '' ],
			]
		);

		$this->end_controls_section();
	}

	protected function text_display_mode( array $settings ): string {
		$mode = $settings['box_description_display'] ?? 'text';

		return in_array( $mode, [ 'clamp', 'tooltip' ], true ) ? $mode : 'text';
	}

	/** The text element's classes for its display (in tooltip mode the text itself is the tooltip). */
	protected function text_display_classes( array $settings ): array {
		$classes = [ 'refraction-box-description' ];

		if ( 'tooltip' === $this->text_display_mode( $settings ) ) {
			$classes[] = 'refraction-box-tooltip';
		}

		return $classes;
	}

	/** After the text: its full text as a tooltip and the Show more toggle (when cut to lines). */
	protected function text_display_after_html( array $settings, string $text ): string {
		if ( 'clamp' !== $this->text_display_mode( $settings ) || '' === trim( $text ) ) {
			return '';
		}

		$html = '';

		if ( 'yes' === ( $settings['box_description_full_tooltip'] ?? '' ) ) {
			$html .= '<span class="refraction-box-tooltip refraction-box-tooltip--full" role="tooltip">' . $text . '</span>';
		}

		if ( 'yes' === ( $settings['box_read_more'] ?? '' ) ) {
			[ $more, $less ] = static::read_more_words()[ $settings['box_read_more_words'] ?? '' ] ?? [ (string) ( $settings['box_read_more_text'] ?? '' ), (string) ( $settings['box_read_less_text'] ?? '' ) ];
			$words = '<span class="refraction-read-more__more">' . esc_html( '' !== trim( $more ) ? $more : __( 'Show more', 'refraction' ) ) . '</span>'
				. '<span class="refraction-read-more__less">' . esc_html( $less ) . '</span>';
			$once = '' === trim( $less ) ? ' refraction-read-more--once' : '';

			if ( ! empty( $settings['box_read_more_motion'] ) ) {
				wp_enqueue_script( 'refraction-anime' );
			}

			if ( $this->read_more_part() ) {
				// The Button widget's own markup, with both wordings in its text. It is a link with the role of a button:
				// the handler gives it the keyboard's Space and Enter.
				$button = Part_Render::html( $this, 'button', $this->read_more_part(), $settings, [ 'text' => 'rfReadMoreWords', 'link' => [ 'url' => '' ] ] );
				$button = str_replace( [ 'rfReadMoreWords', 'class="refraction-button ' ], [ $words, 'tabindex="0" aria-expanded="false" class="refraction-button refraction-read-more-button' . $once . ' ' ], $button );

				return $html . '<div class="refraction-read-more-wrap">' . $button . '</div>';
			}

			$icon = ! empty( $settings['box_read_more_icon']['value'] ) ? (string) Icons_Manager::try_get_icon_html( $settings['box_read_more_icon'], [ 'aria-hidden' => 'true' ] ) : '';

			$html .= '<div class="refraction-read-more-wrap"><button type="button" class="refraction-read-more refraction-read-more--' . ( 'text' === ( $settings['box_read_more_style'] ?? '' ) ? 'text' : 'button' ) . $once . '" aria-expanded="false">'
				. $words
				. ( '' !== $icon ? '<span class="refraction-read-more__icon">' . $icon . '</span>' : '' )
				. '</button></div>';
		}

		return $html;
	}

	/** In tooltip mode, for a widget with nothing else to hover: the trigger, then the tooltip text inside the anchor. */
	protected function text_display_trigger_html( array $settings ): string {
		$text = (string) ( $settings['box_tooltip_trigger'] ?? '' );
		$icon = ! empty( $settings['box_tooltip_trigger_icon']['value'] ) ? (string) Icons_Manager::try_get_icon_html( $settings['box_tooltip_trigger_icon'], [ 'aria-hidden' => 'true' ] ) : '';

		return '<span class="refraction-text-tooltip-trigger" tabindex="0">'
			. ( '' !== $icon ? '<span class="refraction-text-tooltip-trigger__icon">' . $icon . '</span>' : '' )
			. esc_html( '' !== trim( $text ) ? $text : __( 'More info', 'refraction' ) ) . '</span>';
	}

	/**
	 * The same in the editor's template: defines textDisplay, textDescClass, textAfter and textTrigger.
	 *
	 * @param string $text_js The text, as a JavaScript expression already safe to print.
	 */
	protected function print_text_display_template( string $text_js ): void {
		?>
		<#
		var textDisplay = -1 !== [ 'clamp', 'tooltip' ].indexOf( settings.box_description_display ) ? settings.box_description_display : 'text',
			textDescClass = 'refraction-box-description' + ( 'tooltip' === textDisplay ? ' refraction-box-tooltip' : '' ),
			textValue = <?php echo $text_js; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- A JavaScript expression given by the widget. ?>,
			textAfter = '',
			textTrigger = '';

		if ( 'clamp' === textDisplay && textValue ) {
			if ( 'yes' === settings.box_description_full_tooltip ) {
				textAfter += '<span class="refraction-box-tooltip refraction-box-tooltip--full" role="tooltip">' + textValue + '</span>';
			}

			if ( 'yes' === settings.box_read_more ) {
				var textMoreIcon = settings.box_read_more_icon && settings.box_read_more_icon.value ? refraction.helpers.renderIcon( view, settings.box_read_more_icon, { 'aria-hidden': true }, 'i', 'object' ) : null,
					textWords = ( <?php echo wp_json_encode( static::read_more_words() ); ?> )[ settings.box_read_more_words ] || [ settings.box_read_more_text, settings.box_read_less_text ],
					textLess = ( textWords[ 1 ] || '' ).trim();

				textAfter += '<div class="refraction-read-more-wrap"><button type="button" class="refraction-read-more refraction-read-more--' + ( 'text' === settings.box_read_more_style ? 'text' : 'button' ) + ( textLess ? '' : ' refraction-read-more--once' ) + '" aria-expanded="false">'
					+ '<span class="refraction-read-more__more">' + _.escape( ( textWords[ 0 ] || '' ).trim() || 'Show more' ) + '</span>'
					+ '<span class="refraction-read-more__less">' + _.escape( textLess ) + '</span>'
					+ ( textMoreIcon && textMoreIcon.rendered ? '<span class="refraction-read-more__icon">' + textMoreIcon.value + '</span>' : '' )
					+ '</button></div>';
			}
		}

		if ( 'tooltip' === textDisplay ) {
			var textTriggerIcon = settings.box_tooltip_trigger_icon && settings.box_tooltip_trigger_icon.value ? refraction.helpers.renderIcon( view, settings.box_tooltip_trigger_icon, { 'aria-hidden': true }, 'i', 'object' ) : null;

			textTrigger = '<span class="refraction-text-tooltip-trigger" tabindex="0">'
				+ ( textTriggerIcon && textTriggerIcon.rendered ? '<span class="refraction-text-tooltip-trigger__icon">' + textTriggerIcon.value + '</span>' : '' )
				+ _.escape( ( settings.box_tooltip_trigger || '' ).trim() || 'More info' ) + '</span>';
		}
		#>
		<?php
	}
}

<?php
namespace Refraction\Modules\ProWidgets\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Typography;
use Refraction\Modules\ProWidgets\Base\Pro_Widget;
use Refraction\Repeater;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Slides extends Pro_Widget {

	public function get_name() {
		return 'refraction-slides';
	}

	public function get_title() {
		return esc_html__( 'Slides', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-slides';
	}

	public function get_keywords() {
		return [ 'slides', 'slider', 'carousel', 'hero', 'banner' ];
	}

	public function get_style_depends(): array {
		return array_merge( [ 'e-swiper', 'widget-slides', 'refraction-card-motion' ], \Refraction\Includes\Widgets\Parts\Part_Controls::style_depends( 'button' ) );
	}

	public function get_script_depends(): array {
		return [ 'swiper', 'refraction-slides-cards' ];
	}

	protected function register_controls() {
		$this->content_section( 'section_slides', esc_html__( 'Slides', 'refraction' ) );

		$repeater = new Repeater();

		$repeater->add_control(
			'subtitle',
			[
				'label' => esc_html__( 'Small text above the title', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'label_block' => true,
				'description' => esc_html__( 'Shown in the Timed cards layout, over the title and on the slide\'s card.', 'refraction' ),
				'dynamic' => [ 'active' => true ],
			]
		);

		$repeater->add_control(
			'heading',
			[
				'label' => esc_html__( 'Title', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'default' => esc_html__( 'Slide Heading', 'refraction' ),
				'label_block' => true,
				'dynamic' => [ 'active' => true ],
			]
		);

		$repeater->add_control(
			'description',
			[
				'label' => esc_html__( 'Description', 'refraction' ),
				'type' => Controls_Manager::TEXTAREA,
				'default' => esc_html__( 'Short text that supports the heading.', 'refraction' ),
				'dynamic' => [ 'active' => true ],
			]
		);

		$repeater->add_control(
			'button_text',
			[
				'label' => esc_html__( 'Button Text', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'default' => esc_html__( 'Click Here', 'refraction' ),
				'dynamic' => [ 'active' => true ],
			]
		);

		$repeater->add_control(
			'button_link',
			[
				'label' => esc_html__( 'Button Link', 'refraction' ),
				'type' => Controls_Manager::URL,
				'dynamic' => [ 'active' => true ],
				'placeholder' => esc_html__( 'https://your-link.com', 'refraction' ),
			]
		);

		$repeater->add_control(
			'button2_text',
			[
				'label' => esc_html__( 'Second Button Text', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'dynamic' => [ 'active' => true ],
				'separator' => 'before',
			]
		);

		$repeater->add_control(
			'button2_link',
			[
				'label' => esc_html__( 'Second Button Link', 'refraction' ),
				'type' => Controls_Manager::URL,
				'dynamic' => [ 'active' => true ],
				'placeholder' => esc_html__( 'https://your-link.com', 'refraction' ),
				'condition' => [ 'button2_text!' => '' ],
			]
		);

		$repeater->add_control(
			'background_color',
			[
				'label' => esc_html__( 'Background Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'default' => '#1f2937',
				'selectors' => [ '{{WRAPPER}} {{CURRENT_ITEM}} .refraction-slide__bg' => 'background-color: {{VALUE}};' ],
			]
		);

		$repeater->add_control(
			'background_image',
			[
				'label' => esc_html__( 'Background Image', 'refraction' ),
				'type' => Controls_Manager::MEDIA,
				'dynamic' => [ 'active' => true ],
			]
		);

		$repeater->add_control(
			'background_video',
			[
				'label' => esc_html__( 'YouTube Video', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'label_block' => true,
				'placeholder' => 'https://www.youtube.com/watch?v=…',
				'description' => esc_html__( 'Plays over the background image, muted and without controls. The image shows until the video starts, and for visitors who ask for less motion.', 'refraction' ),
			]
		);

		$repeater->add_control(
			'video_next',
			[
				'label' => esc_html__( 'Next Slide When the Video Ends', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => 'yes',
				'description' => esc_html__( 'The slide stays until its video has played to the end, even with Autoplay.', 'refraction' ),
				'condition' => [ 'background_video!' => '' ],
			]
		);

		$repeater->add_control(
			'video_sound',
			[
				'label' => esc_html__( 'Sound Button', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => 'yes',
				'description' => esc_html__( 'A small button visitors use to switch the sound on (browsers only start videos muted).', 'refraction' ),
				'condition' => [ 'background_video!' => '' ],
			]
		);

		$repeater->add_control(
			'image_alt',
			[
				'label' => esc_html__( 'Image Description', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'description' => esc_html__( 'Leave empty when the image is only decoration.', 'refraction' ),
				'condition' => [ 'background_image[url]!' => '' ],
			]
		);

		$repeater->add_control(
			'custom_overlay',
			[
				'label' => esc_html__( 'Overlay Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} {{CURRENT_ITEM}} .refraction-slide__overlay' => 'background-color: {{VALUE}};' ],
			]
		);

		$this->add_control(
			'slides',
			[
				'label' => esc_html__( 'Slides', 'refraction' ),
				'type' => Controls_Manager::REPEATER,
				'fields' => $repeater->get_controls(),
				'title_field' => '{{{ heading }}}',
				'default' => [
					[
						'heading' => esc_html__( 'Slide 1 Heading', 'refraction' ),
						'description' => esc_html__( 'Click the edit button to change this text.', 'refraction' ),
						'button_text' => esc_html__( 'Click Here', 'refraction' ),
						'background_color' => '#1f2937',
					],
					[
						'heading' => esc_html__( 'Slide 2 Heading', 'refraction' ),
						'description' => esc_html__( 'Click the edit button to change this text.', 'refraction' ),
						'button_text' => esc_html__( 'Click Here', 'refraction' ),
						'background_color' => '#0f766e',
					],
					[
						'heading' => esc_html__( 'Slide 3 Heading', 'refraction' ),
						'description' => esc_html__( 'Click the edit button to change this text.', 'refraction' ),
						'button_text' => esc_html__( 'Click Here', 'refraction' ),
						'background_color' => '#9a3412',
					],
				],
			]
		);

		$this->add_control(
			'title_tag',
			[
				'label' => esc_html__( 'Title HTML Tag', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'options' => $this->heading_tag_options(),
				'default' => 'h2',
			]
		);

		$this->add_control(
			'slider_label',
			[
				'label' => esc_html__( 'Slider Name', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'default' => esc_html__( 'Slides', 'refraction' ),
				'description' => esc_html__( 'Read by screen readers.', 'refraction' ),
			]
		);

		$this->end_section();

		// Both buttons' Button widget content settings (type, size, icon...); each slide has its own texts and links.
		$own = [ 'exclude' => [ 'text', 'link', 'button_css_id' ], 'which' => 'content' ];
		$this->button_part( 'btn', '', $own );
		$this->button_part( 'btn2', '', $own + [ 'label' => esc_html__( 'Second Button', 'refraction' ) ] );

		$this->content_section( 'section_options', esc_html__( 'Slider Options', 'refraction' ) );

		$this->add_control(
			'layout',
			[
				'label' => esc_html__( 'Layout', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'classic',
				'options' => [
					'classic' => esc_html__( 'Classic slider', 'refraction' ),
					'cards' => esc_html__( 'Timed cards (the next slide grows from its card)', 'refraction' ),
				],
				'description' => esc_html__( 'Timed cards: the slides that come next wait as cards beside the text; a line at the top times each slide.', 'refraction' ),
			]
		);

		$this->add_responsive_control(
			'cards_width',
			[
				'label' => esc_html__( 'Card width', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 80, 'max' => 320 ] ],
				'default' => [ 'size' => 168 ],
				'mobile_default' => [ 'size' => 110 ],
				'selectors' => [ '{{WRAPPER}} .rf-tco' => '--rf-tco-card-w: {{SIZE}}px;' ],
				'condition' => [ 'layout' => 'cards' ],
			]
		);

		$this->add_control(
			'cards_ratio',
			[
				'label' => esc_html__( 'Card shape', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '3/4',
				'options' => [ '3/4' => '3/4', '4/5' => '4/5', '1/1' => '1/1', '2/3' => '2/3', '4/3' => '4/3', '16/9' => '16/9' ],
				// Height over width, for the cards and the row they sit in.
				'selectors_dictionary' => [ '3/4' => '1.3333', '4/5' => '1.25', '1/1' => '1', '2/3' => '1.5', '4/3' => '0.75', '16/9' => '0.5625' ],
				'selectors' => [ '{{WRAPPER}} .rf-tco' => '--rf-tco-card-k: {{VALUE}};' ],
				'condition' => [ 'layout' => 'cards' ],
			]
		);

		$this->add_control(
			'cards_radius',
			[
				'label' => esc_html__( 'Card corners', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
				'default' => [ 'size' => 14 ],
				'selectors' => [ '{{WRAPPER}} .rf-tco' => '--rf-tco-radius: {{SIZE}}px;' ],
				'condition' => [ 'layout' => 'cards' ],
			]
		);

		$this->add_control(
			'cards_accent',
			[
				'label' => esc_html__( 'Timer and progress color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'default' => '#f4b63f',
				'selectors' => [ '{{WRAPPER}} .rf-tco' => '--rf-tco-accent: {{VALUE}};' ],
				'condition' => [ 'layout' => 'cards' ],
			]
		);

		$this->add_responsive_control(
			'slides_height',
			[
				'label' => esc_html__( 'Height', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'vh', 'em' ],
				'range' => [
					'px' => [ 'min' => 100, 'max' => 1000 ],
					'vh' => [ 'min' => 10, 'max' => 100 ],
				],
				'default' => [ 'size' => 400, 'unit' => 'px' ],
				'tablet_default' => [ 'size' => 360, 'unit' => 'px' ],
				'mobile_default' => [ 'size' => 320, 'unit' => 'px' ],
				'selectors' => [ '{{WRAPPER}} .refraction-slide, {{WRAPPER}} .rf-tco' => 'height: {{SIZE}}{{UNIT}};' ],
			]
		);

		$this->add_control(
			'navigation',
			[
				'label' => esc_html__( 'Navigation', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'both',
				'options' => [
					'both' => esc_html__( 'Arrows and Dots', 'refraction' ),
					'arrows' => esc_html__( 'Arrows', 'refraction' ),
					'dots' => esc_html__( 'Dots', 'refraction' ),
					'none' => esc_html__( 'None', 'refraction' ),
				],
				'frontend_available' => true,
			]
		);

		$this->add_control(
			'transition',
			[
				'label' => esc_html__( 'Transition', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'slide',
				'options' => [
					'slide' => esc_html__( 'Slide', 'refraction' ),
					'fade' => esc_html__( 'Fade', 'refraction' ),
				],
				'frontend_available' => true,
			]
		);

		$this->add_control(
			'transition_speed',
			[
				'label' => esc_html__( 'Transition Duration (ms)', 'refraction' ),
				'type' => Controls_Manager::NUMBER,
				'default' => 500,
				'min' => 100,
				'max' => 5000,
				'frontend_available' => true,
			]
		);

		$this->add_control(
			'autoplay',
			[
				'label' => esc_html__( 'Autoplay', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => 'yes',
				'return_value' => 'yes',
				'frontend_available' => true,
			]
		);

		$this->add_control(
			'autoplay_speed',
			[
				'label' => esc_html__( 'Autoplay Speed (ms)', 'refraction' ),
				'type' => Controls_Manager::NUMBER,
				'default' => 5000,
				'min' => 1000,
				'condition' => [ 'autoplay' => 'yes' ],
				'frontend_available' => true,
			]
		);

		$this->add_control(
			'pause_on_hover',
			[
				'label' => esc_html__( 'Pause on Hover', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => 'yes',
				'return_value' => 'yes',
				'condition' => [ 'autoplay' => 'yes' ],
				'frontend_available' => true,
			]
		);

		$this->add_control(
			'infinite',
			[
				'label' => esc_html__( 'Infinite Loop', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => 'yes',
				'return_value' => 'yes',
				'frontend_available' => true,
			]
		);

		$this->add_control(
			'content_heading',
			[
				'label' => esc_html__( 'Content Position', 'refraction' ),
				'type' => Controls_Manager::HEADING,
				'separator' => 'before',
			]
		);

		$this->add_responsive_control(
			'content_h',
			[
				'label' => esc_html__( 'Horizontal', 'refraction' ),
				'type' => Controls_Manager::CHOOSE,
				'default' => 'center',
				'options' => [
					'flex-start' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
					'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
					'flex-end' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
				],
				'selectors' => [ '{{WRAPPER}} .refraction-slide__inner' => 'justify-content: {{VALUE}};' ],
			]
		);

		$this->add_responsive_control(
			'content_v',
			[
				'label' => esc_html__( 'Vertical', 'refraction' ),
				'type' => Controls_Manager::CHOOSE,
				'default' => 'center',
				'options' => [
					'flex-start' => [ 'title' => esc_html__( 'Top', 'refraction' ), 'icon' => 'rficon-v-align-top' ],
					'center' => [ 'title' => esc_html__( 'Middle', 'refraction' ), 'icon' => 'rficon-v-align-middle' ],
					'flex-end' => [ 'title' => esc_html__( 'Bottom', 'refraction' ), 'icon' => 'rficon-v-align-bottom' ],
				],
				'selectors' => [ '{{WRAPPER}} .refraction-slide__inner' => 'align-items: {{VALUE}};' ],
			]
		);

		$this->align_control( 'content_text_align', '{{WRAPPER}} .refraction-slide__content', [], esc_html__( 'Text Alignment', 'refraction' ) );

		$this->end_section();

		/* ---------------------------------------------------------------- style */
		$this->style_section( 'style_slide', esc_html__( 'Slide', 'refraction' ) );

		$this->add_responsive_control(
			'content_width',
			[
				'label' => esc_html__( 'Content Width', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ 'px', '%' ],
				'range' => [ 'px' => [ 'min' => 100, 'max' => 1400 ], '%' => [ 'min' => 10, 'max' => 100 ] ],
				'default' => [ 'size' => 640, 'unit' => 'px' ],
				'selectors' => [ '{{WRAPPER}} .refraction-slide__content' => 'max-width: {{SIZE}}{{UNIT}};' ],
			]
		);

		$this->add_responsive_control(
			'slide_padding',
			[
				'label' => esc_html__( 'Padding', 'refraction' ),
				'type' => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				'default' => [ 'top' => '40', 'right' => '64', 'bottom' => '40', 'left' => '64', 'unit' => 'px', 'isLinked' => false ],
				'selectors' => [ '{{WRAPPER}} .refraction-slide__inner' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
			]
		);

		$this->add_control(
			'overlay_color',
			[
				'label' => esc_html__( 'Overlay Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'default' => 'rgba(0,0,0,0.35)',
				'selectors' => [ '{{WRAPPER}} .refraction-slide__overlay' => 'background-color: {{VALUE}};' ],
			]
		);

		$this->add_control(
			'image_position',
			[
				'label' => esc_html__( 'Image Position', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'center center',
				'options' => [
					'center center' => esc_html__( 'Center', 'refraction' ),
					'top center' => esc_html__( 'Top', 'refraction' ),
					'bottom center' => esc_html__( 'Bottom', 'refraction' ),
					'center left' => esc_html__( 'Left', 'refraction' ),
					'center right' => esc_html__( 'Right', 'refraction' ),
				],
				'selectors' => [ '{{WRAPPER}} .refraction-slide__bg' => 'background-position: {{VALUE}};' ],
			]
		);

		$this->add_control(
			'image_size',
			[
				'label' => esc_html__( 'Image Size', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'cover',
				'options' => [
					'cover' => esc_html__( 'Cover', 'refraction' ),
					'contain' => esc_html__( 'Contain', 'refraction' ),
					'auto' => esc_html__( 'Auto', 'refraction' ),
				],
				'selectors' => [ '{{WRAPPER}} .refraction-slide__bg' => 'background-size: {{VALUE}};' ],
			]
		);

		$this->end_section();

		$this->style_section( 'style_title', esc_html__( 'Title', 'refraction' ) );
		$this->text_style( 'title', '{{WRAPPER}} .refraction-slide__title' );
		$this->space_control( 'title_space', esc_html__( 'Spacing', 'refraction' ), '{{WRAPPER}} .refraction-slide__title' );
		$this->end_section();

		$this->style_section( 'style_description', esc_html__( 'Description', 'refraction' ) );
		$this->text_style( 'description', '{{WRAPPER}} .refraction-slide__description' );
		$this->space_control( 'description_space', esc_html__( 'Spacing', 'refraction' ), '{{WRAPPER}} .refraction-slide__description' );
		$this->end_section();

		// The Button widget's own settings for both buttons (0.152.0-foundation.6); each slide keeps its own texts and links.
		$own = [ 'exclude' => [ 'text', 'link', 'button_css_id' ] ];
		$this->button_part( 'btn', '', $own + [ 'which' => 'style' ] );
		// The second button starts as an outline (see-through, a 1 px border in the text's color): its own settings.
		$this->button_part( 'btn2', '', $own + [
			'which' => 'style',
			'label' => esc_html__( 'Second Button', 'refraction' ),
			'defaults' => [
				'background_background' => 'classic',
				'background_color' => 'rgba(0, 0, 0, 0)',
				'border_border' => 'solid',
				'border_width' => [ 'unit' => 'px', 'top' => '1', 'right' => '1', 'bottom' => '1', 'left' => '1', 'isLinked' => true ],
			],
		] );

		$this->style_section( 'style_buttons', esc_html__( 'Buttons', 'refraction' ) );
		$this->add_responsive_control(
			'buttons_gap',
			[
				'label' => esc_html__( 'Space Between the Buttons', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
				'selectors' => [ '{{WRAPPER}} .refraction-slide__buttons' => 'gap: {{SIZE}}px;' ],
			]
		);
		$this->end_section();

		$this->style_section( 'style_arrows', esc_html__( 'Arrows', 'refraction' ), [ 'navigation' => [ 'both', 'arrows' ] ] );

		$this->add_responsive_control(
			'arrows_size',
			[
				'label' => esc_html__( 'Size', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 16, 'max' => 80 ] ],
				'selectors' => [ '{{WRAPPER}} .refraction-swiper-button' => 'width: {{SIZE}}px; height: {{SIZE}}px;' ],
			]
		);

		$this->add_control(
			'arrows_color',
			[
				'label' => esc_html__( 'Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} .refraction-swiper-button' => 'color: {{VALUE}};' ],
			]
		);

		$this->add_control(
			'arrows_bg',
			[
				'label' => esc_html__( 'Background', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} .refraction-swiper-button' => 'background-color: {{VALUE}};' ],
			]
		);

		$this->end_section();

		$this->style_section( 'style_dots', esc_html__( 'Dots', 'refraction' ), [ 'navigation' => [ 'both', 'dots' ] ] );

		$this->add_control(
			'dots_size',
			[
				'label' => esc_html__( 'Size', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 4, 'max' => 30 ] ],
				'selectors' => [ '{{WRAPPER}} .swiper-pagination-bullet' => 'width: {{SIZE}}px; height: {{SIZE}}px;' ],
			]
		);

		$this->add_control(
			'dots_color',
			[
				'label' => esc_html__( 'Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} .swiper-pagination-bullet' => 'background-color: {{VALUE}};' ],
			]
		);

		$this->add_control(
			'dots_active_color',
			[
				'label' => esc_html__( 'Active Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} .swiper-pagination-bullet-active' => 'background-color: {{VALUE}};' ],
			]
		);

		$this->end_section();
	}

	private function arrow_svg( string $direction ): string {
		$d = 'next' === $direction ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7';

		return '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="' . esc_attr( $d ) . '"/></svg>';
	}

	/** The 11-character id of a YouTube address (watch, youtu.be, embed, shorts, live), or ''. */
	public static function youtube_id( string $url ): string {
		return preg_match( '~(?:youtube(?:-nocookie)?\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/|live/|v/)|youtu\.be/)([A-Za-z0-9_-]{11})~', $url, $m ) ? $m[1] : '';
	}

	/**
	 * The slide's background picture as CSS: its image, else the YouTube video's thumbnail (the largest one, with the
	 * always-present smaller one behind it in case the video has no large thumbnail). '' when there is neither.
	 */
	public static function background_css( array $slide ): string {
		if ( ! empty( $slide['background_image']['url'] ) ) {
			return 'background-image:url(' . esc_url( $slide['background_image']['url'] ) . ');';
		}

		$id = self::youtube_id( (string) ( $slide['background_video'] ?? '' ) );

		return '' === $id ? '' : sprintf( 'background-image:url(https://i.ytimg.com/vi/%1$s/maxresdefault.jpg),url(https://i.ytimg.com/vi/%1$s/hqdefault.jpg);', $id );
	}

	/** A slide's video layer and its sound button (both layouts; script: handlers/slides-video.js). */
	private function render_video( array $slide ): void {
		$id = self::youtube_id( (string) ( $slide['background_video'] ?? '' ) );

		if ( '' === $id ) {
			return;
		}

		printf( '<div class="refraction-slide__video" data-rf-yt="%1$s" data-rf-yt-next="%2$s"></div>', esc_attr( $id ), 'yes' === ( $slide['video_next'] ?? 'yes' ) ? '1' : '0' );
	}

	private function render_sound( array $slide, int $index ): void {
		if ( '' === self::youtube_id( (string) ( $slide['background_video'] ?? '' ) ) || 'yes' !== ( $slide['video_sound'] ?? 'yes' ) ) {
			return;
		}

		printf(
			'<button type="button" class="refraction-slide__sound" data-rf-sound="%1$d" aria-pressed="false" aria-label="%2$s" hidden><svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path class="refraction-slide__sound-on" d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/><path class="refraction-slide__sound-off" d="m23 9-6 6m0-6 6 6"/></svg></button>',
			(int) $index,
			esc_attr__( 'Sound', 'refraction' )
		);
	}

	/** The slide's one or two buttons. */
	/** Its buttons' style settings from before 0.152.0-foundation.6, under the Button widget's names. */
	protected function settings_renames(): array {
		return self::button_style_renames( 'button2', 'btn2' ) + self::button_style_renames( 'button', 'btn' );
	}

	private function render_buttons( array $slide, string $suffix ): void {
		$first = ! Utils::is_empty( $slide['button_text'] ?? '' );
		$second = ! Utils::is_empty( $slide['button2_text'] ?? '' );

		if ( ! $first && ! $second ) {
			return;
		}

		echo '<div class="refraction-slide__buttons">';
		$settings = $this->get_settings_for_display();

		if ( $first ) {
			$this->render_button_part( $settings, 'btn', [ 'refraction-slide__button--1' ], [ 'text' => $slide['button_text'], 'link' => $slide['button_link'] ?? [] ] );
		}

		if ( $second ) {
			$this->render_button_part( $settings, 'btn2', [ 'refraction-slide__button--2' ], [ 'text' => $slide['button2_text'], 'link' => $slide['button2_link'] ?? [] ] );
		}
		echo '</div>';
	}

	/** The "Timed cards" layout (script: modules/card-motion/assets/js/slides-cards.js). */
	private function render_cards( array $settings, array $slides ) {
		$total = count( $slides );
		$tag = Utils::validate_html_tag( $settings['title_tag'] ?? 'h2' );
		$autoplay = 'yes' === ( $settings['autoplay'] ?? '' );
		$config = [
			'autoplay' => $autoplay,
			'interval' => max( 1500, (int) ( $settings['autoplay_speed'] ?? 5000 ) ),
			'speed' => max( 300, min( 3000, (int) ( $settings['transition_speed'] ?? 900 ) ) ),
		];
		$label = '' !== trim( (string) ( $settings['slider_label'] ?? '' ) ) ? $settings['slider_label'] : __( 'Slides', 'refraction' );
		$bg = static function ( array $slide ): string {
			return self::background_css( $slide ) . ( ! empty( $slide['background_color'] ) ? 'background-color:' . esc_attr( $slide['background_color'] ) . ';' : '' );
		};
		?>
		<div class="rf-tco" data-rf-tco="<?php echo esc_attr( wp_json_encode( $config ) ); ?>" role="region" aria-roledescription="carousel" aria-label="<?php echo esc_attr( $label ); ?>" tabindex="0">
			<div class="rf-tco__stage">
				<?php foreach ( $slides as $index => $slide ) : ?>
					<div class="rf-tco__slide refraction-repeater-item-<?php echo esc_attr( $slide['_id'] ); ?>">
						<div class="rf-tco__bg refraction-slide__bg" style="<?php echo esc_attr( $bg( $slide ) ); ?>"<?php echo ( ! empty( $slide['background_image']['url'] ) && ! empty( $slide['image_alt'] ) ) ? ' role="img" aria-label="' . esc_attr( $slide['image_alt'] ) . '"' : ''; ?>></div>
						<?php $this->render_video( $slide ); ?>
						<div class="refraction-slide__overlay"></div>
					</div>
				<?php endforeach; ?>
			</div>
			<?php if ( $autoplay && $total > 1 ) : ?>
				<div class="rf-tco__timer" aria-hidden="true"><i></i></div>
			<?php endif; ?>
			<div class="rf-tco__body">
				<div class="rf-tco__texts" aria-live="<?php echo $autoplay ? 'off' : 'polite'; ?>">
					<?php foreach ( $slides as $index => $slide ) : ?>
						<div class="rf-tco__text">
							<?php if ( ! Utils::is_empty( $slide['subtitle'] ?? '' ) ) : ?>
								<div class="rf-tco__eyebrow"><?php echo esc_html( $slide['subtitle'] ); ?></div>
							<?php endif; ?>
							<?php if ( ! Utils::is_empty( $slide['heading'] ) ) : ?>
								<<?php Utils::print_validated_html_tag( $tag ); ?> class="refraction-slide__title"><?php echo esc_html( $slide['heading'] ); ?></<?php Utils::print_validated_html_tag( $tag ); ?>>
							<?php endif; ?>
							<?php if ( ! Utils::is_empty( $slide['description'] ) ) : ?>
								<div class="refraction-slide__description"><?php echo wp_kses_post( nl2br( esc_html( $slide['description'] ) ) ); ?></div>
							<?php endif; ?>
							<div class="refraction-slide__content rf-tco__actions">
								<?php $this->render_buttons( $slide, '_cards_' . $index ); ?>
								<?php $this->render_sound( $slide, $index ); ?>
							</div>
						</div>
					<?php endforeach; ?>
				</div>
				<?php if ( $total > 1 ) : ?>
					<div class="rf-tco__rail">
						<div class="rf-tco__cards">
							<?php foreach ( $slides as $index => $slide ) : ?>
								<?php /* translators: 1: slide number, 2: slide title */ ?>
								<button type="button" class="rf-tco__card" style="<?php echo esc_attr( $bg( $slide ) ); ?>" aria-label="<?php echo esc_attr( sprintf( __( 'Show slide %1$d: %2$s', 'refraction' ), $index + 1, wp_strip_all_tags( (string) $slide['heading'] ) ) ); ?>">
									<span class="rf-tco__card-text">
										<?php if ( ! Utils::is_empty( $slide['subtitle'] ?? '' ) ) : ?>
											<small><?php echo esc_html( $slide['subtitle'] ); ?></small>
										<?php endif; ?>
										<?php echo esc_html( $slide['heading'] ); ?>
									</span>
								</button>
							<?php endforeach; ?>
						</div>
						<div class="rf-tco__nav">
							<button type="button" class="rf-tco__arrow rf-tco__prev" aria-label="<?php esc_attr_e( 'Previous slide', 'refraction' ); ?>"><?php echo $this->arrow_svg( 'prev' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- static SVG. ?></button>
							<button type="button" class="rf-tco__arrow rf-tco__next" aria-label="<?php esc_attr_e( 'Next slide', 'refraction' ); ?>"><?php echo $this->arrow_svg( 'next' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- static SVG. ?></button>
							<span class="rf-tco__line" aria-hidden="true"><i></i></span>
							<span class="rf-tco__count" aria-hidden="true">01</span>
						</div>
					</div>
				<?php endif; ?>
			</div>
		</div>
		<?php
	}

	protected function render() {
		$settings = $this->get_settings_for_display();
		$slides = $settings['slides'] ?? [];

		if ( empty( $slides ) ) {
			$this->render_editor_hint( esc_html__( 'Add at least one slide.', 'refraction' ) );
			return;
		}

		if ( 'cards' === ( $settings['layout'] ?? 'classic' ) ) {
			$this->render_cards( $settings, $slides );
			return;
		}

		$total = count( $slides );
		$multiple = $total > 1;
		$autoplay = 'yes' === ( $settings['autoplay'] ?? '' );
		$show_arrows = $multiple && in_array( $settings['navigation'], [ 'arrows', 'both' ], true );
		$show_dots = $multiple && in_array( $settings['navigation'], [ 'dots', 'both' ], true );
		$tag = Utils::validate_html_tag( $settings['title_tag'] ?? 'h2' );

		$this->add_render_attribute( 'wrapper', [
			'class' => 'refraction-slides-wrapper swiper',
			'role' => 'region',
			'aria-roledescription' => 'carousel',
			'aria-label' => '' !== trim( (string) $settings['slider_label'] ) ? $settings['slider_label'] : __( 'Slides', 'refraction' ),
		] );
		$this->add_render_attribute( 'track', [
			'class' => 'refraction-slides swiper-wrapper',
			'aria-live' => $autoplay ? 'off' : 'polite',
		] );
		?>
		<div <?php $this->print_render_attribute_string( 'wrapper' ); ?>>
			<div <?php $this->print_render_attribute_string( 'track' ); ?>>
				<?php foreach ( $slides as $index => $slide ) : ?>
					<?php
					$slide_key = 'slide_' . $index;
					$this->add_render_attribute( $slide_key, [
						'class' => [ 'refraction-slide', 'swiper-slide', 'refraction-repeater-item-' . $slide['_id'] ],
						'role' => 'group',
						'aria-roledescription' => 'slide',
						/* translators: 1: slide number, 2: total slides */
						'aria-label' => sprintf( __( '%1$d of %2$d', 'refraction' ), $index + 1, $total ),
					], null, true );

					$image_url = ! empty( $slide['background_image']['url'] ) ? $slide['background_image']['url'] : '';
					$background = self::background_css( $slide );
					?>
					<div <?php $this->print_render_attribute_string( $slide_key ); ?>>
						<div class="refraction-slide__bg"<?php echo $background ? ' style="' . esc_attr( $background ) . '"' : ''; ?><?php echo ( $image_url && ! empty( $slide['image_alt'] ) ) ? ' role="img" aria-label="' . esc_attr( $slide['image_alt'] ) . '"' : ''; ?>></div>
						<?php $this->render_video( $slide ); ?>
						<div class="refraction-slide__overlay"></div>
						<div class="refraction-slide__inner">
							<div class="refraction-slide__content">
								<?php if ( ! Utils::is_empty( $slide['heading'] ) ) : ?>
									<<?php Utils::print_validated_html_tag( $tag ); ?> class="refraction-slide__title"><?php echo esc_html( $slide['heading'] ); ?></<?php Utils::print_validated_html_tag( $tag ); ?>>
								<?php endif; ?>
								<?php if ( ! Utils::is_empty( $slide['description'] ) ) : ?>
									<div class="refraction-slide__description"><?php echo wp_kses_post( nl2br( esc_html( $slide['description'] ) ) ); ?></div>
								<?php endif; ?>
								<?php $this->render_buttons( $slide, '_' . $index ); ?>
							</div>
						</div>
						<?php $this->render_sound( $slide, $index ); ?>
					</div>
				<?php endforeach; ?>
			</div>
			<?php if ( $show_arrows ) : ?>
				<div class="refraction-swiper-button refraction-swiper-button-prev" role="button" tabindex="0" aria-label="<?php esc_attr_e( 'Previous slide', 'refraction' ); ?>"><?php echo $this->arrow_svg( 'prev' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- static SVG with an escaped path. ?></div>
				<div class="refraction-swiper-button refraction-swiper-button-next" role="button" tabindex="0" aria-label="<?php esc_attr_e( 'Next slide', 'refraction' ); ?>"><?php echo $this->arrow_svg( 'next' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- static SVG with an escaped path. ?></div>
			<?php endif; ?>
			<?php if ( $show_dots ) : ?>
				<div class="swiper-pagination"></div>
			<?php endif; ?>
		</div>
		<?php
	}
}

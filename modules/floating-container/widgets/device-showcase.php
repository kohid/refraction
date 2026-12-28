<?php
namespace Refraction\Modules\FloatingContainer\Widgets;

use Refraction\Control_Media;
use Refraction\Controls_Manager;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Image_Size;
use Refraction\Includes\Widgets\Parts\Per_Device;
use Refraction\Repeater;
use Refraction\Modules\Interactions\Widgets\Phone_Showcase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Device Showcase (0.187.0): a laptop, a tablet or a phone showing one screen, with floating cards around it, like
 * Phone Showcase without the steps, text and buttons. Since 0.188.0 a slideshow: Content > Slides gives each slide its
 * own screen; a card shows on every slide or pops in with one (its row's Shown On Slide), like Phone Showcase's cards. Each floating card is an empty Container (Floating Container's
 * items: they float, answer the mouse and, in the editor, are dragged into place), placed in % of the device.
 *
 * Content > Device: the kind (Laptop, Tablet, Phone), then the model of that kind, its colour, the screen picture.
 * Content > Layout: the device on the Left, in the Center or on the Right (per screen size), its width, and the cards
 * where they were put or one under another (phones). Phones and tablets are Phone Showcase's frames (its stylesheet);
 * the laptop is drawn here (assets/scss/frontend.scss). The editor preview draws the same device (content_template).
 */
class Device_Showcase extends Floating_Container {

	/** Where the first cards sit, in % of the device: one upper left, one right, one lower left, partly over its edges. */
	const STARTS = [
		[ -22, 12 ],
		[ 72, 38 ],
		[ -14, 70 ],
	];

	/** The most slides shown. */
	const MAX_SLIDES = 20;

	public function get_name() {
		return 'refraction-device-showcase';
	}

	public function get_title() {
		return esc_html__( 'Device Showcase', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-device-laptop';
	}

	public function get_keywords() {
		return [ 'device', 'laptop', 'tablet', 'phone', 'mockup', 'screen', 'showcase', 'floating', 'cards', 'app', 'website' ];
	}

	/** The cards' stylesheet, and Phone Showcase's (the phone and tablet frames). */
	public function get_style_depends(): array {
		return [ 'widget-floating-container', 'refraction-interactions' ];
	}

	protected function get_html_wrapper_class() {
		return 'refraction-widget-device-showcase';
	}

	protected function get_default_children_title() {
		/* translators: %d: Card index. */
		return esc_html__( 'Floating Card #%d', 'refraction' );
	}

	protected function items_section_label(): string {
		return esc_html__( 'Floating Cards', 'refraction' );
	}

	// ---------------------------------------------------------------- the device library

	/**
	 * Every model by kind: [ label, aspect ratio (width / height), corner radius, bezel (shares of the width), cutout,
	 * frame family ]. Phones and tablets use Phone Showcase's frames (the family is its class); laptops are drawn here.
	 */
	public static function library(): array {
		$phones = [];

		foreach ( Phone_Showcase::devices() as $key => $device ) {
			if ( 0 !== strpos( $key, 'tablet' ) ) {
				$phones[ $key ] = [ $device[0], $device[1], $device[2], $device[3], $device[4], $key ];
			}
		}

		return [
			'laptop' => [
				'notch' => [ __( 'Laptop with a camera notch, thin bezels', 'refraction' ), 0, 0, 0, '', 'laptop' ],
				'camera' => [ __( 'Laptop with a camera dot', 'refraction' ), 0, 0, 0, '', 'laptop' ],
				'classic' => [ __( 'Laptop with wide bezels', 'refraction' ), 0, 0, 0, '', 'laptop' ],
			],
			'tablet' => [
				'tablet' => [ __( 'Tablet, upright', 'refraction' ), 0.72, 0.06, 0.045, 'dot', 'tablet' ],
				'tablet-slim' => [ __( 'Tablet with thin bezels, upright', 'refraction' ), 0.75, 0.045, 0.028, 'dot', 'tablet' ],
				'tablet-mini' => [ __( 'Small tablet, upright', 'refraction' ), 0.66, 0.07, 0.05, 'dot', 'tablet' ],
				'tablet-wide' => [ __( 'Tablet, sideways', 'refraction' ), 1.39, 0.045, 0.032, 'dot-side', 'tablet-wide' ],
				'tablet-wide-slim' => [ __( 'Tablet with thin bezels, sideways', 'refraction' ), 1.43, 0.032, 0.02, 'dot-side', 'tablet-wide' ],
			],
			'phone' => $phones,
		];
	}

	/** The kinds and their first model. */
	const KINDS = [
		'laptop' => 'notch',
		'tablet' => 'tablet',
		'phone' => 'island',
	];

	/** Without a colour chosen: a black phone and tablet, a silver laptop. */
	const USUAL_COLOR = [
		'laptop' => 'silver',
		'tablet' => 'black',
		'phone' => 'black',
	];

	/** What the editor's template needs to draw the same device: the library, colours and words. */
	private static function template_data(): array {
		$colors = [];

		foreach ( Phone_Showcase::colors() as $key => $color ) {
			$colors[ $key ] = $color[1];
		}

		$library = [];

		foreach ( self::library() as $kind => $models ) {
			foreach ( $models as $key => $model ) {
				$library[ $kind ][ $key ] = array_slice( $model, 1 );
			}
		}

		return [
			'library' => $library,
			'kinds' => self::KINDS,
			'usual' => self::USUAL_COLOR,
			'colors' => $colors,
			'status' => [
				'dark' => Phone_Showcase::status_bar_html( 'dark', '%TIME%' ),
				'light' => Phone_Showcase::status_bar_html( 'light', '%TIME%' ),
			],
		];
	}

	// ---------------------------------------------------------------- controls

	protected function register_controls() {
		$this->register_device_controls();
		$this->register_slides_controls();
		$this->register_screen_controls();
		$this->register_slideshow_controls();
		$this->register_items_controls();
		$this->register_layout_controls();
		$this->register_float_controls();
		$this->register_card_motion_controls();
		$this->register_device_style_controls();
		$this->register_slideshow_style_controls();
		$this->register_hover_controls();
	}

	private function register_device_controls() {
		$this->start_controls_section( 'section_device', [ 'label' => esc_html__( 'Device', 'refraction' ) ] );

		$this->add_control( 'device_type', [
			'label' => esc_html__( 'Device', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'default' => 'phone',
			'toggle' => false,
			'options' => [
				'laptop' => [ 'title' => esc_html__( 'Laptop', 'refraction' ), 'icon' => 'rficon-device-laptop' ],
				'tablet' => [ 'title' => esc_html__( 'Tablet', 'refraction' ), 'icon' => 'rficon-device-tablet' ],
				'phone' => [ 'title' => esc_html__( 'Phone', 'refraction' ), 'icon' => 'rficon-device-mobile' ],
			],
		] );

		foreach ( self::library() as $kind => $models ) {
			$options = [];

			foreach ( $models as $key => $model ) {
				$options[ $key ] = $model[0];
			}

			$this->add_control( $kind . '_model', [
				'label' => [
					'laptop' => esc_html__( 'Laptop', 'refraction' ),
					'tablet' => esc_html__( 'Tablet', 'refraction' ),
					'phone' => esc_html__( 'Phone', 'refraction' ),
				][ $kind ],
				'type' => Controls_Manager::SELECT,
				'default' => self::KINDS[ $kind ],
				'options' => $options,
				'condition' => [ 'device_type' => $kind ],
			] );
		}

		$colors = [ '' => esc_html__( 'Usual (black phone and tablet, silver laptop)', 'refraction' ) ];

		foreach ( Phone_Showcase::colors() as $key => $color ) {
			$colors[ $key ] = $color[0];
		}

		$this->add_control( 'color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => $colors,
		] );

		$this->add_control( 'color_custom', [
			'label' => esc_html__( 'Frame Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-phone, {{WRAPPER}} .rf-laptop' => '--rf-phone-color: {{VALUE}};' ],
			'condition' => [ 'color' => 'custom' ],
		] );

		$this->add_control( 'status_bar', [
			'label' => esc_html__( 'Status Bar (time, signal, battery)', 'refraction' ),
			'separator' => 'before',
			'type' => Controls_Manager::SELECT,
			'default' => 'dark',
			'options' => [
				'dark' => esc_html__( 'Dark, for light screens', 'refraction' ),
				'light' => esc_html__( 'Light, for dark screens', 'refraction' ),
				'' => esc_html__( 'None (the screenshot has its own)', 'refraction' ),
			],
			'condition' => [ 'device_type!' => 'laptop' ],
		] );

		$this->add_control( 'status_time', [
			'label' => esc_html__( 'Time Shown', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => '9:41',
			'condition' => [
				'device_type!' => 'laptop',
				'status_bar!' => '',
			],
		] );

		$this->end_controls_section();
	}

	/** Each slide's screen (0.188.0). The widget's one Screen picture of 0.187.0 is slide 1's when it has none. */
	private function register_slides_controls() {
		$this->start_controls_section( 'section_slides', [ 'label' => esc_html__( 'Slides', 'refraction' ) ] );

		$slides = new Repeater();

		$slides->add_control( 'slide_title', [
			'label' => esc_html__( 'Title', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Slide', 'refraction' ),
			'label_block' => true,
			'description' => esc_html__( 'For the panel, and read out to screen readers in place of the picture.', 'refraction' ),
		] );

		$slides->add_control( 'slide_screen', [
			'label' => esc_html__( 'Screen', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'dynamic' => [ 'active' => true ],
			'description' => esc_html__( 'A screenshot of the site or app, as tall as the screen or taller. Empty: a plain screen.', 'refraction' ),
		] );

		$slides->add_control( 'slide_bg', [
			'label' => esc_html__( 'Screen Background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Around a screenshot that does not fill the screen. Empty: Screen > Screen Background.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}} {{CURRENT_ITEM}}.rf-ds__shot' => 'background-color: {{VALUE}};' ],
		] );

		$this->add_control( 'slides', [
			'label' => esc_html__( 'Slides', 'refraction' ),
			'type' => Controls_Manager::REPEATER,
			'fields' => $slides->get_controls(),
			'default' => array_map( function ( $n ) {
				/* translators: %d: Slide number. */
				return [ 'slide_title' => sprintf( esc_html__( 'Slide %d', 'refraction' ), $n ) ];
			}, [ 1, 2, 3 ] ),
			'title_field' => '{{{ slide_title }}}',
			'button_text' => esc_html__( 'Add Slide', 'refraction' ),
		] );

		$this->add_control( 'slides_tip', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'Up to 20 slides. A floating card shows on every slide, or pops in with one: Floating Cards > the card > Shown On Slide.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );

		// 0.187.0's single picture, kept for pages saved then: slide 1 shows it until it has its own.
		$this->add_control( 'screen', [ 'type' => Controls_Manager::HIDDEN, 'default' => [] ] );

		$this->end_controls_section();
	}

	/** How every slide's screenshot sits on the screen. */
	private function register_screen_controls() {
		$this->start_controls_section( 'section_screen', [ 'label' => esc_html__( 'Screen', 'refraction' ) ] );

		$this->add_control( 'screen_fit', [
			'label' => esc_html__( 'Screenshot', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'cover',
			'options' => [
				'cover' => esc_html__( 'Fill the screen (from the top)', 'refraction' ),
				'scroll' => esc_html__( 'Full width, a long one scrolls inside the screen', 'refraction' ),
				'contain' => esc_html__( 'Whole screenshot visible', 'refraction' ),
			],
		] );

		$this->add_group_control( Group_Control_Image_Size::get_type(), [
			'name' => 'screen_image',
			'default' => 'full',
			'separator' => 'before',
		] );

		$this->add_control( 'screen_image_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'Image size settings don\'t apply to Dynamic Images.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );

		// Position, Attachment, Repeat and Display Size, as a background's. Default: what the Screenshot choice does.
		$picture = [ 'screen_fit!' => 'scroll' ];
		$shot = '{{WRAPPER}} .rf-ds__shot';

		$this->add_responsive_control( 'screen_position', [
			'label' => esc_html__( 'Position', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'separator' => 'before',
			'options' => [
				'' => esc_html__( 'Default', 'refraction' ),
				'center center' => esc_html__( 'Center Center', 'refraction' ),
				'center left' => esc_html__( 'Center Left', 'refraction' ),
				'center right' => esc_html__( 'Center Right', 'refraction' ),
				'top center' => esc_html__( 'Top Center', 'refraction' ),
				'top left' => esc_html__( 'Top Left', 'refraction' ),
				'top right' => esc_html__( 'Top Right', 'refraction' ),
				'bottom center' => esc_html__( 'Bottom Center', 'refraction' ),
				'bottom left' => esc_html__( 'Bottom Left', 'refraction' ),
				'bottom right' => esc_html__( 'Bottom Right', 'refraction' ),
			],
			'selectors' => [ $shot => 'background-position: {{VALUE}};' ],
			'condition' => $picture,
		] );

		$this->add_control( 'screen_attachment', [
			'label' => esc_html__( 'Attachment', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Default', 'refraction' ),
				'scroll' => esc_html__( 'Scroll', 'refraction' ),
				'fixed' => esc_html__( 'Fixed', 'refraction' ),
			],
			'description' => esc_html__( 'Fixed: the picture stays put while the page scrolls past (phones and tablets show it as Scroll).', 'refraction' ),
			'selectors' => [ $shot => 'background-attachment: {{VALUE}};' ],
			'condition' => $picture,
		] );

		$this->add_responsive_control( 'screen_repeat', [
			'label' => esc_html__( 'Repeat', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Default', 'refraction' ),
				'no-repeat' => esc_html__( 'No-repeat', 'refraction' ),
				'repeat' => esc_html__( 'Repeat', 'refraction' ),
				'repeat-x' => esc_html__( 'Repeat-x', 'refraction' ),
				'repeat-y' => esc_html__( 'Repeat-y', 'refraction' ),
			],
			'selectors' => [ $shot => 'background-repeat: {{VALUE}};' ],
			'condition' => $picture,
		] );

		$this->add_responsive_control( 'screen_size', [
			'label' => esc_html__( 'Display Size', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Default', 'refraction' ),
				'auto' => esc_html__( 'Auto', 'refraction' ),
				'cover' => esc_html__( 'Cover', 'refraction' ),
				'contain' => esc_html__( 'Contain', 'refraction' ),
				'initial' => esc_html__( 'Custom', 'refraction' ),
			],
			'selectors' => [ $shot => 'background-size: {{VALUE}};' ],
			'condition' => $picture,
		] );

		$this->add_responsive_control( 'screen_size_width', [
			'label' => esc_html__( 'Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%', 'px', 'vw' ],
			'range' => [ '%' => [ 'min' => 1, 'max' => 300 ], 'px' => [ 'min' => 10, 'max' => 2000 ] ],
			'default' => [ 'unit' => '%', 'size' => 100 ],
			'selectors' => [ $shot => 'background-size: {{SIZE}}{{UNIT}} auto;' ],
			'condition' => $picture + [ 'screen_size' => 'initial' ],
		] );

		$this->add_control( 'screen_bg', [
			'label' => esc_html__( 'Screen Background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'separator' => 'before',
			'selectors' => [ '{{WRAPPER}} .rf-ds__screen, {{WRAPPER}} .rf-ds__shot' => 'background-color: {{VALUE}};' ],
		] );

		$this->end_controls_section();
	}

	/** How the slides change (0.188.0). */
	private function register_slideshow_controls() {
		// Read by the script for the screen size shown; each is drawn again when changed.
		$js = [ 'frontend_available' => true ];
		// Printed when on for any screen size, shown by CSS where it is on. control_type: PHP reads them too, and a
		// setting with `selectors` alone counts as style only.
		$shown = function ( string $on, string $off ) {
			return [
				'device_args' => Per_Device::toggle(),
				'control_type' => 'content',
				'render_type' => 'template',
				'selectors_dictionary' => [ 'yes' => $on, 'no' => $off ],
				'selectors' => [ '{{WRAPPER}} .rf-ds' => '{{VALUE}}' ],
			];
		};

		$this->start_controls_section( 'section_slideshow', [ 'label' => esc_html__( 'Slideshow', 'refraction' ) ] );

		$this->add_responsive_control( 'change', $js + [
			'label' => esc_html__( 'Screen Change', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'slide',
			'options' => [
				'slide' => esc_html__( 'Slide in, like an app', 'refraction' ),
				'fade' => esc_html__( 'Fade', 'refraction' ),
				'zoom' => esc_html__( 'Zoom', 'refraction' ),
				'none' => esc_html__( 'At once', 'refraction' ),
			],
			'device_args' => Per_Device::choice( [
				'slide' => esc_html__( 'Slide in, like an app', 'refraction' ),
				'fade' => esc_html__( 'Fade', 'refraction' ),
				'zoom' => esc_html__( 'Zoom', 'refraction' ),
				'none' => esc_html__( 'At once', 'refraction' ),
			] ),
		] );

		$this->add_responsive_control( 'autoplay', $js + [
			'device_args' => Per_Device::toggle(),
			'label' => esc_html__( 'Play By Itself', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'return_value' => 'yes',
			'description' => esc_html__( 'Moves to the next slide on its own; pauses while pointed at, used or off screen, and never for visitors who ask for less motion. It plays in the editor too; while a slide is open in the panel, that slide stays.', 'refraction' ),
		] );

		$this->add_responsive_control( 'interval', $js + [
			'label' => esc_html__( 'Time Per Slide', 'refraction' ) . ' (s)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 20, 'step' => 0.5 ] ],
			'default' => [ 'size' => 4 ],
			'condition' => [ 'autoplay' => 'yes' ],
		] );

		$this->add_responsive_control( 'tap', $js + [
			'device_args' => Per_Device::toggle(),
			'label' => esc_html__( 'Tap The Screen For The Next Slide', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'return_value' => 'yes',
			'description' => esc_html__( 'A swipe across the screen moves on or back too.', 'refraction' ),
		] );

		$this->add_responsive_control( 'dots', $js + $shown( '--rf-ds-dots-on: 1; --rf-ds-dots-show: flex;', '--rf-ds-dots-on: 0; --rf-ds-dots-show: none;' ) + [
			'label' => esc_html__( 'Dots', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'return_value' => 'yes',
			'separator' => 'before',
		] );

		$this->add_responsive_control( 'arrows', $js + $shown( '--rf-ds-arrows-show: block;', '--rf-ds-arrows-show: none;' ) + [
			'label' => esc_html__( 'Arrows', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'return_value' => 'yes',
			'description' => esc_html__( 'Previous and next, at the device\'s sides.', 'refraction' ),
		] );

		$this->end_controls_section();
	}

	/**
	 * Card Motion (0.189.0): the cards move together, around the device or with the mouse, on top of their own
	 * Floating. Drawn by the script, so the editor's preview shows it at once (render_type none).
	 */
	private function register_card_motion_controls() {
		$js = [ 'frontend_available' => true, 'render_type' => 'none' ];
		$ring = [ 'card_motion' => [ 'circle', 'orbit' ] ];
		$movements = [
			'' => esc_html__( 'None', 'refraction' ),
			'circle' => esc_html__( 'Circle around the device', 'refraction' ),
			'orbit' => esc_html__( 'Orbit with depth (behind and in front)', 'refraction' ),
			'parallax' => esc_html__( 'Follow the mouse (depth)', 'refraction' ),
			'wave' => esc_html__( 'Wave, one after another', 'refraction' ),
			'breathe' => esc_html__( 'Breathe, one after another', 'refraction' ),
			'flyin' => esc_html__( 'Fly out from the device when seen', 'refraction' ),
		];

		$this->start_controls_section( 'section_card_motion', [ 'label' => esc_html__( 'Card Motion', 'refraction' ) ] );

		$this->add_responsive_control( 'card_motion', $js + [
			'label' => esc_html__( 'Movement', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => $movements,
			'device_args' => Per_Device::choice( $movements ),
			'description' => esc_html__( 'All the cards move together, on top of their own Floating. Only where the cards are around the device (not one under another); never for visitors who ask for less motion.', 'refraction' ),
		] );

		$this->add_responsive_control( 'motion_ring', $js + [
			'label' => esc_html__( 'Places On The Ring', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'even',
			'options' => [
				'even' => esc_html__( 'Evenly spaced', 'refraction' ),
				'own' => esc_html__( 'Where I put them (each keeps its distance)', 'refraction' ),
			],
			'device_args' => Per_Device::choice( [
				'even' => esc_html__( 'Evenly spaced', 'refraction' ),
				'own' => esc_html__( 'Where I put them (each keeps its distance)', 'refraction' ),
			] ),
			'condition' => $ring,
		] );

		$this->add_responsive_control( 'motion_ring_size', $js + [
			'label' => esc_html__( 'Ring Size', 'refraction' ) . ' (%)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 40, 'max' => 250 ] ],
			'default' => [ 'size' => 125 ],
			'description' => esc_html__( 'Of the device\'s size: 100 runs along its edges.', 'refraction' ),
			'condition' => $ring + [ 'motion_ring' => 'even' ],
		] );

		$this->add_responsive_control( 'motion_shape', $js + [
			'label' => esc_html__( 'Shape', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'oval',
			'options' => [
				'oval' => esc_html__( 'Oval, the device\'s shape', 'refraction' ),
				'circle' => esc_html__( 'Circle', 'refraction' ),
			],
			'device_args' => Per_Device::choice( [
				'oval' => esc_html__( 'Oval, the device\'s shape', 'refraction' ),
				'circle' => esc_html__( 'Circle', 'refraction' ),
			] ),
			'condition' => [ 'card_motion' => 'circle' ],
		] );

		$this->add_responsive_control( 'motion_tilt', $js + [
			'label' => esc_html__( 'Ring Height', 'refraction' ) . ' (%)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 100 ] ],
			'default' => [ 'size' => 30 ],
			'description' => esc_html__( 'How tall the ring looks, as if seen from a little above: 0 is flat.', 'refraction' ),
			'condition' => [ 'card_motion' => 'orbit' ],
		] );

		$this->add_responsive_control( 'motion_front_size', $js + [
			'label' => esc_html__( 'Size At The Front', 'refraction' ) . ' (%)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 10, 'max' => 200 ] ],
			'default' => [ 'size' => 100 ],
			'description' => esc_html__( 'Of each card\'s own size, at the front of the ring and at the back; in between it changes little by little.', 'refraction' ),
			'condition' => [ 'card_motion' => 'orbit' ],
		] );

		$this->add_responsive_control( 'motion_back_size', $js + [
			'label' => esc_html__( 'Size At The Back', 'refraction' ) . ' (%)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 10, 'max' => 200 ] ],
			'default' => [ 'size' => 65 ],
			'condition' => [ 'card_motion' => 'orbit' ],
		] );

		$this->add_responsive_control( 'motion_turn', $js + [
			'label' => esc_html__( 'Time For One Turn', 'refraction' ) . ' (s)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 4, 'max' => 120 ] ],
			'default' => [ 'size' => 30 ],
			'condition' => $ring,
		] );

		$this->add_responsive_control( 'motion_direction', $js + [
			'label' => esc_html__( 'Direction', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'default' => 'cw',
			'toggle' => false,
			'options' => [
				'cw' => [ 'title' => esc_html__( 'Clockwise', 'refraction' ), 'icon' => 'rficon-redo' ],
				'ccw' => [ 'title' => esc_html__( 'Anticlockwise', 'refraction' ), 'icon' => 'rficon-undo' ],
			],
			'condition' => $ring,
		] );

		$this->add_responsive_control( 'motion_pause_hover', $js + [
			'label' => esc_html__( 'Stop While Pointed At', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'return_value' => 'yes',
			'device_args' => Per_Device::toggle(),
			'description' => esc_html__( 'The ring stops while the mouse is on a card, so it can be read and clicked.', 'refraction' ),
			'condition' => $ring,
		] );

		$this->add_responsive_control( 'motion_depth', $js + [
			'label' => esc_html__( 'Distance', 'refraction' ) . ' (px)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 4, 'max' => 120 ] ],
			'default' => [ 'size' => 36 ],
			'description' => esc_html__( 'How far the nearest card moves; the others less, as if further away. On touch screens the cards stay put.', 'refraction' ),
			'condition' => [ 'card_motion' => 'parallax' ],
		] );

		$this->add_responsive_control( 'motion_rise', $js + [
			'label' => esc_html__( 'Rise', 'refraction' ) . ' (px)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 2, 'max' => 80 ] ],
			'default' => [ 'size' => 14 ],
			'condition' => [ 'card_motion' => 'wave' ],
		] );

		$this->add_responsive_control( 'motion_grow', $js + [
			'label' => esc_html__( 'Grow', 'refraction' ) . ' (%)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 40 ] ],
			'default' => [ 'size' => 8 ],
			'condition' => [ 'card_motion' => 'breathe' ],
		] );

		$this->add_responsive_control( 'motion_beat', $js + [
			'label' => esc_html__( 'Time For One Wave', 'refraction' ) . ' (s)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 20, 'step' => 0.5 ] ],
			'default' => [ 'size' => 4 ],
			'condition' => [ 'card_motion' => [ 'wave', 'breathe' ] ],
		] );

		$this->add_responsive_control( 'motion_fly_time', $js + [
			'label' => esc_html__( 'Time To Fly Out', 'refraction' ) . ' (s)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0.2, 'max' => 4, 'step' => 0.1 ] ],
			'default' => [ 'size' => 1 ],
			'description' => esc_html__( 'The cards come out from behind the device, one after another, the first time the section is seen.', 'refraction' ),
			'condition' => [ 'card_motion' => 'flyin' ],
		] );

		$this->end_controls_section();
	}

	/** Each card's slide: every slide, or one (it pops in with it). */
	protected function item_fields( Repeater $repeater ) {
		$repeater->add_control( 'item_slide', [
			'label' => esc_html__( 'Shown On Slide', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => self::MAX_SLIDES,
			'default' => 0,
			'description' => esc_html__( '0: on every slide. A number: only while that slide is shown (it pops in).', 'refraction' ),
		] );
	}

	private function register_layout_controls() {
		$this->start_controls_section( 'section_layout', [ 'label' => esc_html__( 'Layout', 'refraction' ) ] );

		$this->add_responsive_control( 'ds_height', [
			'label' => esc_html__( 'Main Container Height', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'vh', 'em' ],
			'range' => [ 'px' => [ 'min' => 100, 'max' => 1600 ], 'vh' => [ 'min' => 10, 'max' => 100 ], 'em' => [ 'min' => 5, 'max' => 100 ] ],
			'description' => esc_html__( 'The least height of the whole widget. Empty: as tall as the device (and the cards below it). Never shorter than what it holds.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}} .rf-ds' => '--rf-ds-h: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'ds_valign', [
			'label' => esc_html__( 'Device Up Or Down', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'default' => 'center',
			'toggle' => false,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Top', 'refraction' ), 'icon' => 'rficon-v-align-top' ],
				'center' => [ 'title' => esc_html__( 'Middle', 'refraction' ), 'icon' => 'rficon-v-align-middle' ],
				'end' => [ 'title' => esc_html__( 'Bottom', 'refraction' ), 'icon' => 'rficon-v-align-bottom' ],
			],
			'description' => esc_html__( 'Where the device sits in a taller Main Container.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}} .rf-ds' => 'align-content: {{VALUE}};' ],
		] );

		// Physical sides (left stays left on a right-to-left site), as the icons show.
		$this->add_responsive_control( 'device_side', [
			'label' => esc_html__( 'Device On The', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'separator' => 'before',
			'default' => 'center',
			'tablet_default' => 'center',
			'mobile_default' => 'center',
			'toggle' => false,
			'options' => [
				'left' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
				'right' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
			],
			'selectors_dictionary' => [
				'left' => '--rf-ds-ml: 0px; --rf-ds-mr: auto;',
				'center' => '--rf-ds-ml: auto; --rf-ds-mr: auto;',
				'right' => '--rf-ds-ml: auto; --rf-ds-mr: 0px;',
			],
			'selectors' => [ '{{WRAPPER}} .rf-ds' => '{{VALUE}}' ],
		] );

		$this->add_responsive_control( 'device_width', [
			'label' => esc_html__( 'Device Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%', 'vw' ],
			'range' => [ 'px' => [ 'min' => 120, 'max' => 1400 ], '%' => [ 'min' => 10, 'max' => 100 ], 'vw' => [ 'min' => 10, 'max' => 100 ] ],
			'description' => esc_html__( 'Empty: 300px for a phone, 420px for an upright tablet, 600px sideways, 680px for a laptop (never wider than the space it has).', 'refraction' ),
			'selectors' => [ '{{WRAPPER}} .rf-ds' => '--rf-ds-w: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'layout', [
			'label' => esc_html__( 'Floating Cards', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'free',
			'tablet_default' => 'free',
			'mobile_default' => 'stack',
			'options' => [
				'free' => esc_html__( 'Where I put them, around the device', 'refraction' ),
				'stack' => esc_html__( 'One under another, below the device', 'refraction' ),
			],
			'description' => esc_html__( 'Per screen size. Below the device suits phones, where cards around it would cover it or run off the screen; they keep floating.', 'refraction' ),
			'separator' => 'before',
			'selectors_dictionary' => [
				'free' => '--rf-fc-display: block; --rf-fc-pos: absolute; --rf-fc-sw: initial; --rf-ds-fc-pos: absolute; --rf-ds-fc-mt: 0px;',
				'stack' => '--rf-fc-display: flex; --rf-fc-pos: static; --rf-fc-sw: var(--rf-fc-stack-w, 100%); --rf-ds-fc-pos: relative; --rf-ds-fc-mt: var(--rf-fc-gap);',
			],
			'selectors' => [ '{{WRAPPER}} .rf-ds' => '{{VALUE}}' ],
		] );

		$this->add_responsive_control( 'stack_gap', [
			'label' => esc_html__( 'Below The Device: Space Between', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'max' => 120 ], 'em' => [ 'max' => 8 ] ],
			'default' => [ 'unit' => 'px', 'size' => 32 ],
			'selectors' => [ '{{WRAPPER}} .rf-ds' => '--rf-fc-gap: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'stack_width', [
			'label' => esc_html__( 'Below The Device: Card Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%', 'px' ],
			'range' => [ '%' => [ 'min' => 20, 'max' => 100 ], 'px' => [ 'min' => 120, 'max' => 900 ] ],
			'default' => [ 'unit' => '%', 'size' => 100 ],
			'selectors' => [ '{{WRAPPER}} .rf-ds' => '--rf-fc-stack-w: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'stack_align', [
			'label' => esc_html__( 'Below The Device: Align', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'flex-start' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
				'flex-end' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
			],
			'default' => 'center',
			'selectors' => [ '{{WRAPPER}} .rf-ds' => '--rf-fc-align: {{VALUE}};' ],
		] );

		$this->end_controls_section();
	}

	private function register_device_style_controls() {
		$this->start_controls_section( 'section_style_device', [
			'label' => esc_html__( 'Device', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
		] );

		$this->add_control( 'glow', [
			'label' => esc_html__( 'Glow Behind The Device', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-ds__device' => '--rf-ds-glow: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'glow_size', [
			'label' => esc_html__( 'Glow Size', 'refraction' ) . ' (%)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 100 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ds__device' => '--rf-ds-glow-size: {{SIZE}}%;' ],
			'condition' => [ 'glow!' => '' ],
		] );

		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [
			'name' => 'device_shadow',
			'selector' => '{{WRAPPER}} .rf-phone__body, {{WRAPPER}} .rf-laptop__lid',
		] );

		$this->add_responsive_control( 'device_rotate', [
			'label' => esc_html__( 'Tilt', 'refraction' ) . ' (deg)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => -45, 'max' => 45 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ds__device' => 'rotate: {{SIZE}}deg;' ],
		] );

		$this->add_responsive_control( 'device_float', [
			'device_args' => Per_Device::toggle(),
			'label' => esc_html__( 'Device Floats Gently', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'selectors_dictionary' => [ 'yes' => 'rf-ds-bob 7s ease-in-out infinite', 'no' => 'none' ],
			'selectors' => [ '{{WRAPPER}} .rf-ds__device' => 'animation: {{VALUE}};' ],
			'description' => esc_html__( 'Up and down, slowly. Visitors who ask for less motion see it still.', 'refraction' ),
		] );

		$this->end_controls_section();
	}

	/** The dots and arrows. */
	private function register_slideshow_style_controls() {
		$this->start_controls_section( 'section_style_slideshow', [
			'label' => esc_html__( 'Dots And Arrows', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'conditions' => [
				'relation' => 'or',
				// On for any screen size.
				'terms' => array_map( function ( $name ) {
					return [ 'name' => $name, 'value' => 'yes' ];
				}, array_merge( Per_Device::keys( 'dots' ), Per_Device::keys( 'arrows' ) ) ),
			],
		] );

		$root = '{{WRAPPER}} .rf-ds';

		$this->add_control( 'dot_color', [
			'label' => esc_html__( 'Dot Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $root => '--rf-ds-dot: {{VALUE}};' ],
			'condition' => [ 'dots' => 'yes' ],
		] );

		$this->add_control( 'dot_active_color', [
			'label' => esc_html__( 'Current Dot Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $root => '--rf-ds-dot-on: {{VALUE}};' ],
			'condition' => [ 'dots' => 'yes' ],
		] );

		$this->add_responsive_control( 'dot_size', [
			'label' => esc_html__( 'Dot Size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 4, 'max' => 24 ] ],
			'selectors' => [ $root => '--rf-ds-dot-size: {{SIZE}}px;' ],
			'condition' => [ 'dots' => 'yes' ],
		] );

		$this->add_responsive_control( 'dots_space', [
			'label' => esc_html__( 'Space Above The Dots', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ] ],
			'selectors' => [ $root => '--rf-ds-dots-gap: {{SIZE}}px;' ],
			'condition' => [ 'dots' => 'yes' ],
		] );

		$this->add_control( 'arrow_color', [
			'label' => esc_html__( 'Arrow Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'separator' => 'before',
			'selectors' => [ $root => '--rf-ds-arrow: {{VALUE}};' ],
			'condition' => [ 'arrows' => 'yes' ],
		] );

		$this->add_control( 'arrow_bg', [
			'label' => esc_html__( 'Arrow Background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $root => '--rf-ds-arrow-bg: {{VALUE}};' ],
			'condition' => [ 'arrows' => 'yes' ],
		] );

		$this->add_responsive_control( 'arrow_size', [
			'label' => esc_html__( 'Arrow Button Size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 24, 'max' => 80 ] ],
			'selectors' => [ $root => '--rf-ds-arrow-size: {{SIZE}}px;' ],
			'condition' => [ 'arrows' => 'yes' ],
		] );

		$this->end_controls_section();
	}

	// ---------------------------------------------------------------- output

	/** The kind and model asked for, or the first of the kind. */
	private static function pick( array $s ): array {
		$kind = isset( self::KINDS[ $s['device_type'] ?? '' ] ) ? $s['device_type'] : 'phone';
		$models = self::library()[ $kind ];
		$key = (string) ( $s[ $kind . '_model' ] ?? '' );

		return [ $kind, isset( $models[ $key ] ) ? $key : self::KINDS[ $kind ], $models ];
	}

	/**
	 * The slides to show: [ id, title, picture URL, alt ], at least one. Slide 1 without a picture shows the widget's
	 * Screen of 0.187.0, if it has one.
	 */
	private function slides( array $s ): array {
		$rows = array_slice( array_values( array_filter( (array) ( $s['slides'] ?? [] ), 'is_array' ) ), 0, self::MAX_SLIDES );
		$rows = $rows ? $rows : [ [] ];
		$out = [];

		foreach ( $rows as $i => $row ) {
			$media = (array) ( $row['slide_screen'] ?? [] );

			if ( 0 === $i && empty( $media['url'] ) && ! empty( $s['screen']['url'] ) ) {
				$media = (array) $s['screen'];
			}

			$url = (string) ( $media['url'] ?? '' );

			if ( ! empty( $media['id'] ) ) {
				$sized = Group_Control_Image_Size::get_attachment_image_src( $media['id'], 'screen_image', $s );
				$url = $sized ? $sized : $url;
			}

			$title = (string) ( $row['slide_title'] ?? '' );
			$alt = '' !== $url && ! empty( $media['id'] ) ? (string) Control_Media::get_image_alt( $media ) : '';

			$out[] = [ (string) ( $row['_id'] ?? '' ), $title, $url, '' !== $alt ? $alt : $title ];
		}

		return $out;
	}

	private static function fit( array $s ): string {
		return in_array( $s['screen_fit'] ?? '', [ 'cover', 'scroll', 'contain' ], true ) ? $s['screen_fit'] : 'cover';
	}

	/** One shot per slide, the first shown: a background picture (an image that scrolls, for Full width). */
	private function shots_html( array $s ): string {
		$slides = $this->slides( $s );
		$scroll = 'scroll' === self::fit( $s );
		$html = '';

		foreach ( $slides as $i => [ $id, $title, $url, $alt ] ) {
			$attrs = ' class="rf-ds__shot refraction-repeater-item-' . esc_attr( $id ) . ( 0 === $i ? ' is-active' : '' ) . '" data-slide="' . (int) $i . '"' . ( 0 === $i ? '' : ' aria-hidden="true"' );

			if ( '' === $url ) {
				$inner = '<span class="rf-ds__blank" aria-hidden="true">' . ( count( $slides ) > 1 ? '<span class="rf-ds__blank-n">' . ( $i + 1 ) . '</span>' : '' ) . '</span>';
			} elseif ( $scroll ) {
				$inner = '<img class="rf-ds__img" src="' . esc_url( $url ) . '" alt="' . esc_attr( $alt ) . '"' . ( 0 === $i ? '' : ' loading="lazy"' ) . ' decoding="async" />';
			} else {
				$attrs .= ' role="img" aria-label="' . esc_attr( $alt ) . '" style="background-image:url(&quot;' . esc_url( $url ) . '&quot;)"';
				$inner = '';
			}

			$html .= '<div' . $attrs . '>' . $inner . '</div>';
		}

		return '<div class="rf-ds__shots">' . $html . '</div>';
	}

	private function device_html( array $s ): string {
		[ $kind, $key, $models ] = self::pick( $s );
		[ , $ratio, $radius, $bezel, $cut, $family ] = $models[ $key ];
		$colors = Phone_Showcase::colors();
		$color_key = (string) ( $s['color'] ?? '' );
		$color_key = '' === $color_key ? self::USUAL_COLOR[ $kind ] : $color_key;
		$color = 'custom' === $color_key || 'outline' === $family ? '' : ( $colors[ $color_key ][1] ?? '' );
		$color_css = '' !== $color ? '--rf-phone-color:' . $color . ';' : '';
		$screen = $this->shots_html( $s );

		if ( 'laptop' === $kind ) {
			return '<div class="rf-laptop rf-laptop--' . esc_attr( $key ) . '" style="' . esc_attr( $color_css ) . '">'
				. '<div class="rf-laptop__lid"><div class="rf-laptop__screen rf-ds__screen">' . $screen . '</div><span class="rf-laptop__cam" aria-hidden="true"></span></div>'
				. '<div class="rf-laptop__base" aria-hidden="true"></div></div>';
		}

		$classes = 'rf-phone rf-phone--' . $family . ( $family !== $key ? ' rf-phone--' . $key : '' ) . ' rf-phone--cut-' . $cut;
		$style = sprintf( '--rf-phone-ar:%s;--rf-phone-r:%s;--rf-phone-b:%s;', $ratio, $radius, $bezel ) . $color_css;

		return '<div class="' . esc_attr( $classes ) . '" style="' . esc_attr( $style ) . '"><div class="rf-phone__body">'
			. '<span class="rf-phone__btn rf-phone__btn--a" aria-hidden="true"></span><span class="rf-phone__btn rf-phone__btn--b" aria-hidden="true"></span><span class="rf-phone__btn rf-phone__btn--c" aria-hidden="true"></span>'
			. '<div class="rf-phone__screen rf-ds__screen">' . $screen
			. Phone_Showcase::status_bar_html( (string) ( $s['status_bar'] ?? '' ), (string) ( $s['status_time'] ?? '9:41' ) )
			. '<span class="rf-phone__cutout" aria-hidden="true"></span><span class="rf-phone__bar" aria-hidden="true"></span></div>'
			. '<span class="rf-phone__home" aria-hidden="true"></span></div></div>';
	}

	/** The arrows (at the device's sides) and the dots (under it), with words for screen readers. Both sit beside the
	 * device, above the cards' canvas, so a card placed over them never blocks them. */
	private function nav_words(): array {
		return [
			'prev' => esc_html__( 'Previous slide', 'refraction' ),
			'next' => esc_html__( 'Next slide', 'refraction' ),
			/* translators: %d: Slide number. */
			'go' => esc_html__( 'Slide %d', 'refraction' ),
			'slides' => esc_html__( 'Slides', 'refraction' ),
		];
	}

	private function arrows_html(): string {
		$w = $this->nav_words();
		$arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

		return '<div class="rf-ds__arrows"><button type="button" class="rf-ds__arrow rf-ds__arrow--prev" aria-label="' . esc_attr( $w['prev'] ) . '">' . $arrow . '</button>'
			. '<button type="button" class="rf-ds__arrow rf-ds__arrow--next" aria-label="' . esc_attr( $w['next'] ) . '">' . $arrow . '</button></div>';
	}

	private function dots_html( int $n ): string {
		$w = $this->nav_words();
		$html = '';

		for ( $i = 0; $i < $n; $i++ ) {
			$html .= '<button type="button" class="rf-ds__dot' . ( 0 === $i ? ' is-active' : '' ) . '" data-slide="' . $i . '" aria-label="' . esc_attr( sprintf( $w['go'], $i + 1 ) ) . '"' . ( 0 === $i ? ' aria-current="true"' : '' ) . '></button>';
		}

		return '<div class="rf-ds__dots" role="group" aria-label="' . esc_attr( $w['slides'] ) . '">' . $html . '</div>';
	}

	/** Each card's slide (0: every slide; else the slide's number), in the cards' order. */
	private static function card_slides( array $s ): array {
		return array_map( function ( $item ) {
			return max( 0, min( self::MAX_SLIDES, (int) ( is_array( $item ) ? ( $item['item_slide'] ?? 0 ) : 0 ) ) );
		}, array_values( (array) ( $s['items'] ?? [] ) ) );
	}

	/** The widget's classes: the kind (its usual width), a wide tablet, the fit, the screen change, dots. */
	private function root_class( array $s, int $n ): string {
		[ $kind, $key, $models ] = self::pick( $s );
		$change = in_array( $s['change'] ?? '', [ 'slide', 'fade', 'zoom', 'none' ], true ) ? $s['change'] : 'slide';
		$nav = $n > 1;

		return 'rf-ds rf-ds--' . $kind . ( 'tablet-wide' === $models[ $key ][5] ? ' rf-ds--wide' : '' ) . ' rf-ds--fit-' . self::fit( $s )
			. ' rf-ds--change-' . $change . ( $nav && Per_Device::any( $s, 'dots' ) ? ' rf-ds--dots' : '' ) . ( $nav && Per_Device::any( $s, 'arrows' ) ? ' rf-ds--arrows' : '' )
			. ( $nav && 'yes' === ( $s['tap'] ?? '' ) ? ' is-tappable' : '' );
	}

	/** What the script needs besides the settings it reads per screen size: slide count, each card's slide. */
	private function config( array $s, int $n ): array {
		return [
			'n' => $n,
			'cards' => self::card_slides( $s ),
		];
	}

	protected function render() {
		$s = $this->get_settings_for_display();
		$n = count( $this->slides( $s ) );
		$cards = self::card_slides( $s );
		?>
		<div class="<?php echo esc_attr( $this->root_class( $s, $n ) ); ?>" data-rf-ds="<?php echo esc_attr( wp_json_encode( $this->config( $s, $n ) ) ); ?>">
			<div class="rf-ds__stage">
				<div class="rf-ds__device"><?php echo $this->device_html( $s ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped while built. ?></div>
				<?php if ( $n > 1 && Per_Device::any( $s, 'arrows' ) ) {
					echo $this->arrows_html(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped while built.
				} ?>
				<?php if ( $n > 1 && Per_Device::any( $s, 'dots' ) ) {
					echo $this->dots_html( $n ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped while built.
				} ?>
				<div class="rf-fc" data-move-label="<?php echo esc_attr( $this->move_label() ); ?>">
					<?php foreach ( $this->get_children() as $i => $child ) {
						// A card of another slide than the first starts hidden (no flash before the script runs).
						$slide = $cards[ $i ] ?? 0;
						if ( $slide > 1 ) {
							$child->add_render_attribute( '_wrapper', 'class', 'rf-ds-off' );
						}
						$child->print_element();
					} ?>
				</div>
			</div>
		</div>
		<?php
	}

	/** The editor's preview draws the same device, slides, dots and arrows (the cards go into .rf-fc). */
	protected function content_template() {
		$words = $this->nav_words();
		?>
		<#
		var rfDs = <?php echo wp_json_encode( self::template_data() ); ?>;
		var words = <?php echo wp_json_encode( $words ); ?>;
		var esc = function( v ) { return _.escape( v || '' ); };
		var kind = rfDs.kinds[ settings.device_type ] ? settings.device_type : 'phone';
		var models = rfDs.library[ kind ];
		var key = models[ settings[ kind + '_model' ] ] ? settings[ kind + '_model' ] : rfDs.kinds[ kind ];
		var model = models[ key ];
		var family = model[ 4 ];
		var colorKey = settings.color || rfDs.usual[ kind ];
		var color = ( 'custom' === colorKey || 'outline' === family ) ? '' : ( rfDs.colors[ colorKey ] || '' );
		var colorCss = color ? '--rf-phone-color:' + color + ';' : '';
		var fit = [ 'cover', 'scroll', 'contain' ].indexOf( settings.screen_fit ) > -1 ? settings.screen_fit : 'cover';
		var change = [ 'slide', 'fade', 'zoom', 'none' ].indexOf( settings.change ) > -1 ? settings.change : 'slide';
		var rows = ( settings.slides || [] ).slice( 0, <?php echo (int) self::MAX_SLIDES; ?> );
		rows = rows.length ? rows : [ {} ];
		var n = rows.length;
		var shots = '';

		_.each( rows, function( row, i ) {
			var media = row.slide_screen || {};
			if ( 0 === i && ! media.url && settings.screen && settings.screen.url ) {
				media = settings.screen;
			}
			var url = media.url ? ( refraction.imagesManager.getImageUrl( {
				id: media.id,
				url: media.url,
				size: settings.screen_image_size,
				dimension: settings.screen_image_custom_dimension,
				model: view.getEditModel(),
			} ) || media.url ) : '';
			var attrs = ' class="rf-ds__shot refraction-repeater-item-' + esc( row._id ) + ( 0 === i ? ' is-active' : '' ) + '" data-slide="' + i + '"';
			var inner = '';

			if ( ! url ) {
				inner = '<span class="rf-ds__blank" aria-hidden="true">' + ( n > 1 ? '<span class="rf-ds__blank-n">' + ( i + 1 ) + '</span>' : '' ) + '</span>';
			} else if ( 'scroll' === fit ) {
				inner = '<img class="rf-ds__img" src="' + esc( url ) + '" alt="" />';
			} else {
				attrs += ' role="img" aria-label="' + esc( row.slide_title ) + '" style="background-image:url(&quot;' + esc( url ) + '&quot;)"';
			}

			shots += '<div' + attrs + '>' + inner + '</div>';
		} );

		var screen = '<div class="rf-ds__shots">' + shots + '</div>';
		var any = function( keys ) {
			return _.some( keys, function( key ) {
				return 'yes' === settings[ key ];
			} );
		};
		var dots = n > 1 && any( <?php echo wp_json_encode( Per_Device::keys( 'dots' ) ); ?> );
		var arrows = n > 1 && any( <?php echo wp_json_encode( Per_Device::keys( 'arrows' ) ); ?> );
		var tap = n > 1 && 'yes' === settings.tap;
		var root = 'rf-ds rf-ds--' + kind + ( 'tablet-wide' === family ? ' rf-ds--wide' : '' ) + ' rf-ds--fit-' + fit + ' rf-ds--change-' + change + ( dots ? ' rf-ds--dots' : '' ) + ( arrows ? ' rf-ds--arrows' : '' ) + ( tap ? ' is-tappable' : '' );
		var status = rfDs.status[ settings.status_bar ] ? rfDs.status[ settings.status_bar ].replace( '%TIME%', esc( settings.status_time ) ) : '';
		var cards = _.map( settings.items || [], function( item ) {
			var v = parseInt( item.item_slide, 10 );
			return isNaN( v ) ? 0 : Math.max( 0, Math.min( <?php echo (int) self::MAX_SLIDES; ?>, v ) );
		} );
		var config = JSON.stringify( { n: n, cards: cards } );
		var device;

		if ( 'laptop' === kind ) {
			device = '<div class="rf-laptop rf-laptop--' + key + '" style="' + colorCss + '"><div class="rf-laptop__lid"><div class="rf-laptop__screen rf-ds__screen">' + screen + '</div><span class="rf-laptop__cam" aria-hidden="true"></span></div><div class="rf-laptop__base" aria-hidden="true"></div></div>';
		} else {
			device = '<div class="rf-phone rf-phone--' + family + ( family !== key ? ' rf-phone--' + key : '' ) + ' rf-phone--cut-' + model[ 3 ] + '" style="--rf-phone-ar:' + model[ 0 ] + ';--rf-phone-r:' + model[ 1 ] + ';--rf-phone-b:' + model[ 2 ] + ';' + colorCss + '"><div class="rf-phone__body">'
				+ '<span class="rf-phone__btn rf-phone__btn--a" aria-hidden="true"></span><span class="rf-phone__btn rf-phone__btn--b" aria-hidden="true"></span><span class="rf-phone__btn rf-phone__btn--c" aria-hidden="true"></span>'
				+ '<div class="rf-phone__screen rf-ds__screen">' + screen + status + '<span class="rf-phone__cutout" aria-hidden="true"></span><span class="rf-phone__bar" aria-hidden="true"></span></div>'
				+ '<span class="rf-phone__home" aria-hidden="true"></span></div></div>';
		}

		var arrowsHtml = '';
		if ( arrows ) {
			var arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
			arrowsHtml = '<div class="rf-ds__arrows"><button type="button" class="rf-ds__arrow rf-ds__arrow--prev" aria-label="' + esc( words.prev ) + '">' + arrow + '</button><button type="button" class="rf-ds__arrow rf-ds__arrow--next" aria-label="' + esc( words.next ) + '">' + arrow + '</button></div>';
		}

		var dotsHtml = '';
		if ( dots ) {
			for ( var d = 0; d < n; d++ ) {
				dotsHtml += '<button type="button" class="rf-ds__dot' + ( 0 === d ? ' is-active' : '' ) + '" data-slide="' + d + '" aria-label="' + esc( words.go.replace( '%d', d + 1 ) ) + '"></button>';
			}
			dotsHtml = '<div class="rf-ds__dots" role="group" aria-label="' + esc( words.slides ) + '">' + dotsHtml + '</div>';
		}
		#>
		<div class="{{ root }}" data-rf-ds="{{ config }}">
			<div class="rf-ds__stage">
				<div class="rf-ds__device">{{{ device }}}</div>
				{{{ arrowsHtml }}}
				{{{ dotsHtml }}}
				<div class="rf-fc" data-move-label="<?php echo esc_attr( $this->move_label() ); ?>"></div>
			</div>
		</div>
		<?php
	}
}

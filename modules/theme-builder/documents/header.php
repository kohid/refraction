<?php
namespace Refraction\Modules\ThemeBuilder\Documents;

use Refraction\Controls_Manager;
use Refraction\Modules\ThemeBuilder\Classes\Header_Look;
use Refraction\Modules\ThemeBuilder\Classes\Header_Scroll;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Header extends Theme_Document {

	public static function get_type() {
		return 'header';
	}

	public function get_location(): string {
		return 'header';
	}

	public static function get_title() {
		return esc_html__( 'Header', 'refraction' );
	}

	public static function get_plural_title() {
		return esc_html__( 'Headers', 'refraction' );
	}

	public function get_css_wrapper_selector() {
		return '.refraction-' . $this->get_main_id();
	}

	/** The settings as saved, without the defaults. */
	public function get_saved_settings(): array {
		$settings = $this->get_main_meta( self::PAGE_META_KEY );

		return is_array( $settings ) ? $settings : [];
	}

	protected function register_layout_controls() {
		$this->register_position_controls();
		$this->register_scroll_controls();
		$this->register_look_controls();
	}

	/** True when the header has one of these positions on any device. */
	private function when_position( array $positions ): array {
		$names = [ 'rf_header_position' ];

		foreach ( array_keys( Plugin::$instance->breakpoints->get_active_breakpoints() ) as $device ) {
			$names[] = 'rf_header_position_' . $device;
		}

		return [
			'relation' => 'or',
			'terms' => array_map( fn( $name ) => [ 'name' => $name, 'operator' => 'in', 'value' => $positions ], $names ),
		];
	}

	private function register_position_controls() {
		$this->start_controls_section( 'section_rf_header_position', [
			'label' => esc_html__( 'Position', 'refraction' ),
			'tab' => Controls_Manager::TAB_SETTINGS,
		] );

		$this->add_responsive_control( 'rf_header_position', [
			'label' => esc_html__( 'Position', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'default',
			'options' => [
				'default' => esc_html__( 'Default', 'refraction' ),
				'absolute' => esc_html__( 'Absolute', 'refraction' ),
				'fixed' => esc_html__( 'Fixed', 'refraction' ),
				'sticky' => esc_html__( 'Sticky', 'refraction' ),
			],
			'description' => esc_html__( 'Default and Absolute scroll away with the page. Fixed and Sticky stay on the screen. Absolute and Fixed lie over the start of the page; Sticky has a space of its own above it.', 'refraction' ),
			'selectors_dictionary' => [ 'default' => 'static' ],
			'selectors' => [
				'.refraction-location-header:has(> {{WRAPPER}}), {{WRAPPER}}' => '--rf-header-position: {{VALUE}};',
			],
		] );

		$placed = $this->when_position( [ 'absolute', 'fixed', 'sticky' ] );

		$this->add_responsive_control( 'rf_header_offset', [
			'label' => esc_html__( 'Offset From The Top', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'vh', 'custom' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 200 ] ],
			'selectors' => [
				'.refraction-location-header:has(> {{WRAPPER}}), {{WRAPPER}}' => '--rf-header-offset: {{SIZE}}{{UNIT}};',
			],
			'conditions' => $placed,
		] );

		$this->add_control( 'rf_header_z', [
			'label' => esc_html__( 'Z-Index', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'placeholder' => '99',
			'selectors' => [
				'.refraction-location-header:has(> {{WRAPPER}}), {{WRAPPER}}' => '--rf-header-z: {{VALUE}};',
			],
			'conditions' => $placed,
		] );

		$this->end_controls_section();
	}

	private function register_scroll_controls() {
		$pinned = $this->when_position( Header_Scroll::PINNED );

		$this->start_controls_section( 'section_rf_header_scroll', [
			'label' => esc_html__( 'On Scroll', 'refraction' ),
			'tab' => Controls_Manager::TAB_SETTINGS,
		] );

		$this->add_control( 'rf_header_scroll_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'Choose Fixed or Sticky under Position first: only a header that stays on the screen can change while the page scrolls.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
			'conditions' => [
				'relation' => 'and',
				'terms' => array_map( fn( $term ) => [ 'operator' => '!in' ] + $term, $pinned['terms'] ),
			],
		] );

		$this->add_control( 'rf_header_try', [
			'type' => Controls_Manager::BUTTON,
			'label' => esc_html__( 'Try It Here', 'refraction' ),
			'text' => esc_html__( 'Start', 'refraction' ),
			'event' => 'refraction:header:try',
			'description' => esc_html__( 'Puts a sample page under the header, so you can scroll it as on the site.', 'refraction' ),
			'conditions' => $pinned,
		] );

		$this->add_control( 'rf_header_scroll_at', [
			'label' => esc_html__( 'Effects Offset (px)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 5000,
			'placeholder' => '0',
			'description' => esc_html__( 'How far the page scrolls before the header takes its When Scrolled style. 0: with the first scroll.', 'refraction' ),
			'conditions' => $pinned,
		] );

		$this->add_control( 'rf_header_scroll_back', [
			'label' => esc_html__( 'Back To The Top Style At (px)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 5000,
			'description' => esc_html__( 'Scrolling up, how close to the top the header takes its At The Top style again. Empty: at the Effects Offset. 0: only at the very top.', 'refraction' ),
			'conditions' => $pinned,
		] );

		$this->add_control( 'rf_header_speed', [
			'label' => esc_html__( 'Animation Speed (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 50,
			'max' => 3000,
			'step' => 50,
			'placeholder' => '300',
			'selectors' => [
				'.refraction-location-header:has(> {{WRAPPER}}), {{WRAPPER}}' => '--rf-header-speed: {{VALUE}}ms;',
			],
			'conditions' => $pinned,
		] );

		$this->add_control( 'rf_header_hide', [
			'label' => esc_html__( 'When Scrolling Down', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'separator' => 'before',
			'options' => [
				'' => esc_html__( 'Stays in view', 'refraction' ),
				'slide' => esc_html__( 'Slides up', 'refraction' ),
				'fade' => esc_html__( 'Fades out', 'refraction' ),
				'scale' => esc_html__( 'Shrinks away', 'refraction' ),
				'flip' => esc_html__( 'Folds up', 'refraction' ),
				'blur' => esc_html__( 'Blurs out', 'refraction' ),
			],
			'conditions' => $pinned,
		] );

		$hides = [
			'relation' => 'and',
			'terms' => [ $pinned, [ 'name' => 'rf_header_hide', 'operator' => '!==', 'value' => '' ] ],
		];

		$this->add_control( 'rf_header_hide_at', [
			'label' => esc_html__( 'Starts After (px)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 5000,
			'placeholder' => '0',
			'conditions' => $hides,
		] );

		$this->add_control( 'rf_header_back', [
			'label' => esc_html__( 'Comes Back', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'up',
			'options' => [
				'up' => esc_html__( 'When scrolling up', 'refraction' ),
				'top' => esc_html__( 'Only near the top', 'refraction' ),
				'drop' => esc_html__( 'At once, in its scrolled style', 'refraction' ),
			],
			'description' => esc_html__( 'It also comes back when someone reaches it with the keyboard.', 'refraction' ),
			'conditions' => $hides,
		] );

		$this->add_control( 'rf_header_back_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'The header is out of sight in the middle of the page, so its When Scrolled style is hardly seen. To see it there, choose When scrolling up.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
			'conditions' => [
				'relation' => 'and',
				'terms' => [ $hides, [ 'name' => 'rf_header_back', 'operator' => '===', 'value' => 'top' ] ],
			],
		] );

		$this->end_controls_section();
	}

	private function register_look_controls() {
		$this->start_controls_section( 'section_rf_header_style', [
			'label' => esc_html__( 'Header Style', 'refraction' ),
			'tab' => Controls_Manager::TAB_SETTINGS,
		] );

		$this->start_controls_tabs( 'rf_header_tabs' );

		$this->start_controls_tab( 'rf_header_tab_top', [ 'label' => esc_html__( 'At The Top', 'refraction' ) ] );
		Header_Look::add( $this, 'rf_header_top', '{{WRAPPER}}' );
		$this->end_controls_tab();

		$this->start_controls_tab( 'rf_header_tab_scrolled', [ 'label' => esc_html__( 'When Scrolled', 'refraction' ) ] );
		$this->add_control( 'rf_header_scrolled_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'For a Fixed or Sticky header, after its Effects Offset. What you leave empty stays as at the top.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );
		Header_Look::add( $this, 'rf_header_scrolled', '.rf-scrolled {{WRAPPER}}' );

		// Twice the class: a container's own spacing is written with three.
		$row = '.rf-scrolled {{WRAPPER}} > .e-con.e-con, .rf-scrolled {{WRAPPER}} > .refraction-section-wrap > .e-con.e-con';

		$this->add_responsive_control( 'rf_header_scrolled_row_padding', [
			'label' => esc_html__( 'Containers: Space Above And Below', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'custom' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 100 ] ],
			'separator' => 'before',
			'selectors' => [ $row => '--padding-top: {{SIZE}}{{UNIT}}; --padding-bottom: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'rf_header_scrolled_row_height', [
			'label' => esc_html__( 'Containers: Min Height', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'vh', 'custom' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 300 ] ],
			'selectors' => [ $row => '--min-height: {{SIZE}}{{UNIT}};' ],
		] );
		$this->end_controls_tab();

		$this->end_controls_tabs();
		$this->end_controls_section();
	}
}

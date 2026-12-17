<?php
namespace Refraction\Modules\Skeleton\Classes;

use Refraction\Controls_Manager;
use Refraction\Core\Kits\Documents\Tabs\Tab_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Site Settings > Skeleton (0.185.0): where skeletons show while content loads, and how they look. The look is
 * CSS variables on the page (--rf-sk-*), read by modules/skeleton/assets/scss/frontend.scss.
 */
class Kit_Tab extends Tab_Base {

	const ID = 'settings-skeleton';

	public function get_id() {
		return self::ID;
	}

	public function get_title() {
		return esc_html__( 'Skeleton Loading', 'refraction' );
	}

	public function get_group() {
		return 'settings';
	}

	public function get_icon() {
		return 'rficon-loading';
	}

	public function get_help_url() {
		return '';
	}

	protected function register_tab_controls() {
		$this->start_controls_section( 'section_rf_skeleton', [
			'label' => esc_html__( 'Skeleton Loading', 'refraction' ),
			'tab' => $this->get_id(),
		] );

		$this->add_control( 'rf_sk_note', [
			'type' => Controls_Manager::ALERT,
			'alert_type' => 'info',
			'content' => esc_html__( 'While content loads, its place shows a soft outline of what is coming instead of a spinner: bars for text, blocks for pictures and buttons, where they will be. Nothing moves when the content arrives.', 'refraction' ),
		] );

		$this->add_control( 'rf_sk_data', [
			'label' => esc_html__( 'While Lists And Tables Load', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Loop Grid, Posts and Portfolio (filters, pages, Load More), Records Table, Record Details, record fields and Event Calendar. Off: their content fades while it loads.', 'refraction' ),
		] );

		$this->add_control( 'rf_sk_images', [
			'label' => esc_html__( 'While Pictures Load', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'A picture\'s space shimmers until the picture arrives (pictures lower on the page load as visitors scroll to them).', 'refraction' ),
		] );

		$this->add_control( 'rf_sk_preview', [
			'label' => esc_html__( 'Show It In The Editor Preview', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'render_type' => 'none',
			'description' => esc_html__( 'Shows every list, table and picture of the page as a skeleton while you set the look below. Only in the editor; turn it off to edit again.', 'refraction' ),
		] );

		$this->add_control( 'rf_sk_look_heading', [
			'type' => Controls_Manager::HEADING,
			'label' => esc_html__( 'Look', 'refraction' ),
			'separator' => 'before',
		] );

		$this->add_control( 'rf_sk_color_mode', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'From the text color (fits light and dark sections)', 'refraction' ),
				'custom' => esc_html__( 'My color', 'refraction' ),
			],
		] );

		$this->add_control( 'rf_sk_color', [
			'label' => esc_html__( 'Skeleton Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'default' => '#E5E7EB',
			'condition' => [ 'rf_sk_color_mode' => 'custom' ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-sk-color: {{VALUE}};' ],
		] );

		$this->add_control( 'rf_sk_shine_color', [
			'label' => esc_html__( 'Shine Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'default' => '#F3F4F6',
			'condition' => [ 'rf_sk_color_mode' => 'custom' ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-sk-shine-color: {{VALUE}};' ],
		] );

		$this->add_control( 'rf_sk_animation', [
			'label' => esc_html__( 'Animation', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'shine',
			'options' => [
				'shine' => esc_html__( 'A shine sweeps across', 'refraction' ),
				'pulse' => esc_html__( 'Pulse (fades in and out)', 'refraction' ),
				'none' => esc_html__( 'Still', 'refraction' ),
			],
			'description' => esc_html__( 'Visitors who ask for less motion always see it still.', 'refraction' ),
			'selectors_dictionary' => [ 'shine' => 'rf-sk-shine', 'pulse' => 'rf-sk-pulse', 'none' => 'none' ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-sk-anim: {{VALUE}};' ],
		] );

		$this->add_control( 'rf_sk_speed', [
			'label' => esc_html__( 'Time For One Sweep (s)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0.5, 'max' => 4, 'step' => 0.1 ] ],
			'default' => [ 'unit' => 'px', 'size' => 1.4 ],
			'condition' => [ 'rf_sk_animation!' => 'none' ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-sk-speed: {{SIZE}}s;' ],
		] );

		$this->add_control( 'rf_sk_radius', [
			'label' => esc_html__( 'Roundness (px)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 24 ] ],
			'default' => [ 'unit' => 'px', 'size' => 6 ],
			'description' => esc_html__( 'Of the blocks for pictures, buttons and fields.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}}' => '--rf-sk-radius: {{SIZE}}px;' ],
		] );

		$this->add_control( 'rf_sk_delay', [
			'label' => esc_html__( 'Wait Before Showing (ms)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 1000, 'step' => 50 ] ],
			'default' => [ 'unit' => 'px', 'size' => 200 ],
			'description' => esc_html__( 'Results that arrive sooner show without a skeleton, so a quick answer never flickers.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}}' => '--rf-sk-delay: {{SIZE}};' ],
		] );

		$this->end_controls_section();
	}
}

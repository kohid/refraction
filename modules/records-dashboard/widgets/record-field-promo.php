<?php
namespace Refraction\Modules\RecordsDashboard\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Typography;
use Refraction\Modules\RecordsDashboard\Base\Record_Field;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Record field (0.168.0): a Form Builder Promo code field's value in the chosen record. */
class Record_Field_Promo extends Record_Field {

	protected static function field_type(): string {
		return 'promo';
	}

	public function get_title() {
		return esc_html__( 'Promo code', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-tags';
	}

	/** What the code took off, beside it (0.172.0): "SAVE10 · 10% off · −$21.20". */
	protected function register_kind_controls(): void {
		parent::register_kind_controls();

		$this->add_control( 'show_off', [
			'label' => esc_html__( 'What it takes off', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'none',
			'options' => [
				'none' => esc_html__( 'Do not show', 'refraction' ),
				'percent' => esc_html__( 'Percent off (10% off)', 'refraction' ),
				'amount' => esc_html__( 'Amount off (−$21.20)', 'refraction' ),
				'both' => esc_html__( 'Both', 'refraction' ),
			],
			'description' => esc_html__( 'A code worth a fixed amount shows the amount.', 'refraction' ),
		] );
		$this->add_control( 'off_text', [
			'label' => esc_html__( 'Percent words', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => esc_html__( '%s% off', 'refraction' ),
			'description' => esc_html__( '%s is the percent.', 'refraction' ),
			'condition' => [ 'show_off' => [ 'percent', 'both' ] ],
		] );
	}

	protected function register_controls() {
		parent::register_controls();

		$this->start_controls_section( 'section_style_promo_off', [
			'label' => esc_html__( 'What it takes off', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'condition' => [ 'show_off!' => 'none' ],
		] );

		foreach ( [ 'percent' => esc_html__( 'Percent', 'refraction' ), 'amount' => esc_html__( 'Amount', 'refraction' ) ] as $part => $label ) {
			$sel = '{{WRAPPER}} .rf-rf-promo__' . $part;

			$this->add_control( 'promo_' . $part . '_heading', [ 'label' => $label, 'type' => Controls_Manager::HEADING, 'separator' => 'amount' === $part ? 'before' : 'none' ] );
			$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'promo_' . $part . '_type', 'selector' => $sel ] );
			$this->add_control( 'promo_' . $part . '_color', [ 'label' => esc_html__( 'Color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $sel => 'color: {{VALUE}};' ] ] );
			$this->add_control( 'promo_' . $part . '_bg', [ 'label' => esc_html__( 'Background', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $sel => 'background-color: {{VALUE}};' ] ] );
			$this->add_control( 'promo_' . $part . '_radius', [ 'label' => esc_html__( 'Corner radius', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'size_units' => [ 'px' ], 'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ], 'selectors' => [ $sel => 'border-radius: {{SIZE}}{{UNIT}};' ] ] );
			$this->add_responsive_control( 'promo_' . $part . '_padding', [ 'label' => esc_html__( 'Padding', 'refraction' ), 'type' => Controls_Manager::DIMENSIONS, 'size_units' => [ 'px', 'em' ], 'selectors' => [ $sel => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ] ] );
		}

		$this->end_controls_section();
	}

	protected function config( array $s ): array {
		return [
			'off' => in_array( $s['show_off'] ?? '', [ 'percent', 'amount', 'both' ], true ) ? $s['show_off'] : '',
			'ot' => (string) ( $s['off_text'] ?? '' ),
		] + parent::config( $s );
	}
}

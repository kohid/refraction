<?php
namespace Refraction\Modules\RecordsDashboard\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Typography;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Modules\RecordsDashboard\Base\Record_Field;
use Refraction\Modules\RecordsDashboard\Classes\Records_View;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Record Status (0.171.0): the chosen record's status, and for those who may change it a way to: a button for each
 * status, a dropdown, or one "Mark as …" button (the Button widget's). Every widget about the record loads again
 * after a change.
 */
class Record_Status extends Record_Field {

	protected static function field_type(): string {
		return 'status';
	}

	public function get_name() {
		return 'refraction-record-status';
	}

	public function get_title() {
		return esc_html__( 'Record Status', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-check-circle';
	}

	public function get_keywords() {
		return [ 'record', 'status', 'booking', 'confirm', 'update', 'state', 'dashboard' ];
	}

	public function get_style_depends(): array {
		return array_merge( [ 'widget-records-dashboard' ], Part_Controls::style_depends( 'button' ) );
	}

	protected function kind(): string {
		return 'status';
	}

	protected function field_types(): array {
		return [];
	}

	protected function needs_field(): bool {
		return false;
	}

	protected function default_label(): string {
		return __( 'Status', 'refraction' );
	}

	protected function looks(): array {
		return [
			'buttons' => esc_html__( 'A button for each status', 'refraction' ),
			'select' => esc_html__( 'Dropdown', 'refraction' ),
			'next' => esc_html__( 'One button: Mark as …', 'refraction' ),
			'badge' => esc_html__( 'Badge only (no changing)', 'refraction' ),
		];
	}

	/** Every status of every collection, "Collection: Status" (the editor keeps them to the chosen collection's). */
	public static function status_options(): array {
		$options = [ '' => esc_html__( '— Choose —', 'refraction' ) ];

		foreach ( Records_View::collections()->all() as $definition ) {
			foreach ( $definition['statuses'] as $status ) {
				if ( ! isset( $options[ $status['key'] ] ) ) {
					$options[ $status['key'] ] = sprintf( '%s: %s', $definition['label'], $status['label'] );
				}
			}
		}

		return $options;
	}

	protected function register_kind_controls(): void {
		$this->add_control( 'to_status', [
			'label' => esc_html__( 'Mark as', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => self::status_options(),
			'default' => '',
			'condition' => [ 'look' => 'next' ],
		] );

		$this->add_control( 'next_text', [
			'label' => esc_html__( 'Button words', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => esc_html__( 'Mark as Confirmed', 'refraction' ),
			'description' => esc_html__( 'Empty: "Mark as" and the status.', 'refraction' ),
			'condition' => [ 'look' => 'next' ],
		] );

		$this->add_control( 'ask_first', [
			'label' => esc_html__( 'Ask before changing it', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'label_on' => esc_html__( 'Yes', 'refraction' ),
			'label_off' => esc_html__( 'No', 'refraction' ),
			'condition' => [ 'look!' => 'badge' ],
		] );

		$this->add_control( 'done_text', [
			'label' => esc_html__( 'Words after a change', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Status updated.', 'refraction' ),
			'condition' => [ 'look!' => 'badge' ],
		] );
	}

	protected function register_controls() {
		parent::register_controls();

		Part_Controls::add( $this, 'button', 'sbtn', [
			'section_style' => [ 'label' => esc_html__( 'Mark as button', 'refraction' ) ],
		], [
			'condition' => [ 'look' => 'next' ],
			'global_defaults' => false,
		] );

		$this->start_controls_section( 'section_style_statuses', [
			'label' => esc_html__( 'Status buttons and dropdown', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'condition' => [ 'look' => [ 'buttons', 'select', 'badge' ] ],
		] );

		$this->add_group_control( Group_Control_Typography::get_type(), [
			'name' => 'rs_type',
			'selector' => '{{WRAPPER}} .rf-rs__btn, {{WRAPPER}} .rf-rs__select, {{WRAPPER}} .rf-rs__badge',
		] );
		$this->add_responsive_control( 'rs_gap', [
			'label' => esc_html__( 'Space between buttons', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 30 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-rs' => 'gap: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'look' => 'buttons' ],
		] );
		$this->add_responsive_control( 'rs_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ '{{WRAPPER}} .rf-rs__btn, {{WRAPPER}} .rf-rs__select, {{WRAPPER}} .rf-rs__badge' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_control( 'rs_radius', [
			'label' => esc_html__( 'Corner radius', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-rs__btn, {{WRAPPER}} .rf-rs__select, {{WRAPPER}} .rf-rs__badge' => 'border-radius: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_group_control( Group_Control_Border::get_type(), [
			'name' => 'rs_border',
			'selector' => '{{WRAPPER}} .rf-rs__btn, {{WRAPPER}} .rf-rs__select',
		] );
		$this->add_control( 'rs_bg', [
			'label' => esc_html__( 'Background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rs__btn, {{WRAPPER}} .rf-rs__select' => 'background-color: {{VALUE}};' ],
		] );
		$this->add_control( 'rs_color', [
			'label' => esc_html__( 'Text color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rs__btn, {{WRAPPER}} .rf-rs__select' => 'color: {{VALUE}};' ],
		] );
		$this->add_control( 'rs_current_heading', [
			'label' => esc_html__( 'The current status', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
			'description' => esc_html__( 'Empty: the status\'s own color from the form.', 'refraction' ),
		] );
		$this->add_control( 'rs_current_bg', [
			'label' => esc_html__( 'Background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rs__btn.is-current, {{WRAPPER}} .rf-rs__badge' => 'background-color: {{VALUE}}; border-color: {{VALUE}};' ],
		] );
		$this->add_control( 'rs_current_color', [
			'label' => esc_html__( 'Text color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rs__btn.is-current, {{WRAPPER}} .rf-rs__badge' => 'color: {{VALUE}};' ],
		] );

		$this->end_controls_section();
	}

	protected function config( array $s ): array {
		return [
			'to' => sanitize_key( (string) ( $s['to_status'] ?? '' ) ),
			'nt' => (string) ( $s['next_text'] ?? '' ),
			'ask' => 'yes' === ( $s['ask_first'] ?? '' ),
			'done' => (string) ( $s['done_text'] ?? '' ),
		] + parent::config( $s );
	}
}

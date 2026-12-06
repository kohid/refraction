<?php
namespace Refraction\Modules\RecordsDashboard\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Typography;
use Refraction\Modules\RecordsDashboard\Base\Record_Field;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Current Booking Status (0.172.0): where the chosen booking stands, for anyone who may see it (nothing to change):
 * a tracker of its statuses, those it has passed marked done and the one it is at highlighted, or one badge. The
 * statuses are the widget's own list (as Record Status lists them: a preset color or one of its own, an icon) or the
 * collection's. The tracker runs across, and down on a phone.
 */
class Record_Booking_Status extends Record_Field {

	protected static function field_type(): string {
		return 'status';
	}

	public function get_name() {
		return 'refraction-record-booking-status';
	}

	public function get_title() {
		return esc_html__( 'Current Booking Status', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-progress-tracker';
	}

	public function get_keywords() {
		return [ 'record', 'booking', 'status', 'tracker', 'progress', 'steps', 'current', 'dashboard' ];
	}

	protected function kind(): string {
		return 'tracker';
	}

	protected function field_types(): array {
		return [];
	}

	protected function needs_field(): bool {
		return false;
	}

	protected function default_label(): string {
		return __( 'Booking status', 'refraction' );
	}

	protected function looks(): array {
		return [
			'tracker' => esc_html__( 'Tracker: every status, the current one highlighted', 'refraction' ),
			'badge' => esc_html__( 'Badge: the current status', 'refraction' ),
		];
	}

	protected function register_kind_controls(): void {
		Record_Status::status_rows( $this );

		$this->add_responsive_control( 'bs_direction', [
			'label' => esc_html__( 'Direction', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'row' => [ 'title' => esc_html__( 'Across', 'refraction' ), 'icon' => 'rficon-arrow-right' ],
				'column' => [ 'title' => esc_html__( 'Down', 'refraction' ), 'icon' => 'rficon-arrow-down' ],
			],
			'default' => 'row',
			'tablet_default' => 'row',
			'mobile_default' => 'column',
			'selectors_dictionary' => [
				'row' => '--rf-bs-dir: row; --rf-bs-step: column; --rf-bs-text: center; --rf-bs-items: center; --rf-bs-lt: calc(var(--rf-bs-dot) / 2 - var(--rf-bs-t) / 2); --rf-bs-ll: calc(50% + var(--rf-bs-dot) / 2 + 6px); --rf-bs-lw: calc(100% - var(--rf-bs-dot) - 12px); --rf-bs-lh: var(--rf-bs-t); --rf-bs-lb: auto; --rf-bs-pad: 0px; --rf-bs-down: 0;',
				'column' => '--rf-bs-dir: column; --rf-bs-step: row; --rf-bs-text: start; --rf-bs-items: flex-start; --rf-bs-lt: calc(var(--rf-bs-dot) + 6px); --rf-bs-ll: calc(var(--rf-bs-dot) / 2 - var(--rf-bs-t) / 2); --rf-bs-lw: var(--rf-bs-t); --rf-bs-lh: auto; --rf-bs-lb: 6px; --rf-bs-pad: var(--rf-bs-gap, 22px); --rf-bs-down: 1;',
			],
			'selectors' => [ '{{WRAPPER}} .rf-bs' => '{{VALUE}}' ],
			'condition' => [ 'look' => 'tracker' ],
		] );

		$this->add_control( 'bs_inside', [
			'label' => esc_html__( 'In the dots', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'icon',
			'options' => [
				'icon' => esc_html__( 'The status\'s icon, else its number; a tick when done', 'refraction' ),
				'number' => esc_html__( 'Numbers; a tick when done', 'refraction' ),
				'none' => esc_html__( 'Nothing', 'refraction' ),
			],
			'condition' => [ 'look' => 'tracker' ],
		] );

		$this->add_control( 'bs_after', [
			'label' => esc_html__( 'Statuses that end it', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => esc_html__( 'Cancelled', 'refraction' ),
			'description' => esc_html__( 'Comma separated. Shown on the track only when the booking has one, in place of the statuses after it.', 'refraction' ),
			'condition' => [ 'look' => 'tracker' ],
		] );
	}

	protected function register_controls() {
		parent::register_controls();

		$step = '{{WRAPPER}} .rf-bs__step';

		$this->start_controls_section( 'section_style_tracker', [
			'label' => esc_html__( 'Tracker', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'condition' => [ 'look' => 'tracker' ],
		] );
		$this->add_responsive_control( 'bs_dot', [
			'label' => esc_html__( 'Dot size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 12, 'max' => 72 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-bs' => '--rf-bs-dot: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'bs_line', [
			'label' => esc_html__( 'Line thickness', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 12 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-bs' => '--rf-bs-t: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'bs_gap', [
			'label' => esc_html__( 'Space between statuses (down)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-bs' => '--rf-bs-gap: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'bs_icon_size', [
			'label' => esc_html__( 'Icon size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 8, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-bs__dot' => 'font-size: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'bs_label_type', 'label' => esc_html__( 'Words', 'refraction' ), 'selector' => '{{WRAPPER}} .rf-bs__label' ] );

		$this->start_controls_tabs( 'bs_state_tabs' );

		foreach ( [
			'done' => [ esc_html__( 'Done', 'refraction' ), $step . '.is-done' ],
			'current' => [ esc_html__( 'Current', 'refraction' ), $step . '.is-current' ],
			'next' => [ esc_html__( 'Still to come', 'refraction' ), $step . '.is-next' ],
		] as $state => $part ) {
			$this->start_controls_tab( 'bs_tab_' . $state, [ 'label' => $part[0] ] );
			$this->add_control( 'bs_' . $state . '_dot', [
				'label' => esc_html__( 'Dot color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'description' => 'next' === $state ? '' : esc_html__( 'Empty: the status\'s own color.', 'refraction' ),
				'selectors' => [ $part[1] => '--rf-bs-fill: {{VALUE}};' ],
			] );
			$this->add_control( 'bs_' . $state . '_mark', [
				'label' => esc_html__( 'Icon or number color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ $part[1] . ' .rf-bs__dot' => 'color: {{VALUE}}; fill: {{VALUE}};' ],
			] );
			$this->add_control( 'bs_' . $state . '_label', [
				'label' => esc_html__( 'Words color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ $part[1] . ' .rf-bs__label' => 'color: {{VALUE}};' ],
			] );
			$this->add_control( 'bs_' . $state . '_line', [
				'label' => esc_html__( 'Line color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ $part[1] . '::after' => 'background-color: {{VALUE}};' ],
			] );
			$this->end_controls_tab();
		}

		$this->end_controls_tabs();
		$this->end_controls_section();

		Record_Status::badge_style( $this, [ 'look' => 'badge' ] );
	}

	protected function config( array $s ): array {
		$ends = array_values( array_filter( array_map( 'trim', explode( ',', (string) ( $s['bs_after'] ?? '' ) ) ) ) );

		return [
			'st' => Record_Status::rows_config( $s ),
			'in' => in_array( $s['bs_inside'] ?? '', [ 'icon', 'number', 'none' ], true ) ? $s['bs_inside'] : 'icon',
			'end' => $ends,
		] + parent::config( $s );
	}
}

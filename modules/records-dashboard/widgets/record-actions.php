<?php
namespace Refraction\Modules\RecordsDashboard\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Typography;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Modules\RecordsDashboard\Base\Record_Field;
use Refraction\Modules\RecordsDashboard\Classes\Records_View;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Confirm Booking and Edit (0.171.0): for staff who may change records. Confirm booking sets the record to the status
 * chosen here; Edit turns the page's Record field widgets of the same collection into inputs holding the record's
 * answers, so a booking can be changed when the customer asks; Save changes checks them with the form's rules and
 * stores them (the form's Total is worked out again), Cancel puts the answers back. Every widget about the record loads
 * again after a change. Its four buttons are the Button widget's.
 */
class Record_Actions extends Record_Field {

	protected static function field_type(): string {
		return 'actions';
	}

	public function get_name() {
		return 'refraction-record-actions';
	}

	public function get_title() {
		return esc_html__( 'Confirm Booking and Edit', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-edit';
	}

	public function get_keywords() {
		return [ 'record', 'booking', 'confirm', 'edit', 'update', 'save', 'manage', 'dashboard' ];
	}

	public function get_style_depends(): array {
		return array_merge( [ 'widget-records-dashboard' ], Part_Controls::style_depends( 'button' ) );
	}

	protected function kind(): string {
		return 'actions';
	}

	protected function field_types(): array {
		return [];
	}

	protected function needs_field(): bool {
		return false;
	}

	protected function looks(): array {
		return [];
	}

	protected function register_kind_controls(): void {
		$this->add_control( 'confirm_status', [
			'label' => esc_html__( 'Confirm booking sets the status', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [ '' => esc_html__( 'No Confirm button', 'refraction' ) ] + array_diff_key( Record_Status::status_options(), [ '' => true ] ),
			'default' => '',
			'description' => esc_html__( 'The statuses are the collection\'s own (Form Builder > the form > Statuses).', 'refraction' ),
		] );
		$this->add_control( 'confirm_text', [
			'label' => esc_html__( 'Confirm words', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => esc_html__( 'Confirm booking', 'refraction' ),
			'condition' => [ 'confirm_status!' => '' ],
		] );
		$this->add_control( 'confirmed_text', [
			'label' => esc_html__( 'Words once confirmed', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Booking confirmed', 'refraction' ),
			'description' => esc_html__( 'Shown in place of the button. Empty: nothing.', 'refraction' ),
			'condition' => [ 'confirm_status!' => '' ],
		] );
		$this->add_control( 'ask_confirm', [
			'label' => esc_html__( 'Ask before confirming', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'label_on' => esc_html__( 'Yes', 'refraction' ),
			'label_off' => esc_html__( 'No', 'refraction' ),
			'condition' => [ 'confirm_status!' => '' ],
		] );
		$this->add_control( 'edit_on', [
			'label' => esc_html__( 'Edit button', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'label_on' => esc_html__( 'Show', 'refraction' ),
			'label_off' => esc_html__( 'Hide', 'refraction' ),
			'separator' => 'before',
			'description' => esc_html__( 'Edit turns this collection\'s Record field widgets on the page into inputs.', 'refraction' ),
		] );

		foreach ( [
			'edit_text' => esc_html__( 'Edit words', 'refraction' ),
			'save_text' => esc_html__( 'Save words', 'refraction' ),
			'cancel_text' => esc_html__( 'Cancel words', 'refraction' ),
		] as $id => $label ) {
			$this->add_control( $id, [
				'label' => $label,
				'type' => Controls_Manager::TEXT,
				'placeholder' => [ 'edit_text' => esc_html__( 'Edit', 'refraction' ), 'save_text' => esc_html__( 'Save changes', 'refraction' ), 'cancel_text' => esc_html__( 'Cancel', 'refraction' ) ][ $id ],
				'condition' => [ 'edit_on' => 'yes' ],
			] );
		}

		$this->add_control( 'saved_text', [
			'label' => esc_html__( 'Words after saving', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Changes saved.', 'refraction' ),
			'condition' => [ 'edit_on' => 'yes' ],
		] );
	}

	protected function register_controls() {
		parent::register_controls();

		$this->start_controls_section( 'section_style_actions', [ 'label' => esc_html__( 'Buttons layout', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_responsive_control( 'ra_justify', [
			'label' => esc_html__( 'Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'flex-start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
				'flex-end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
				'stretch' => [ 'title' => esc_html__( 'Full width', 'refraction' ), 'icon' => 'rficon-h-align-stretch' ],
			],
			'selectors_dictionary' => [
				'flex-start' => 'justify-content: flex-start;',
				'center' => 'justify-content: center;',
				'flex-end' => 'justify-content: flex-end;',
				'stretch' => '--rf-ra-grow: 1;',
			],
			'selectors' => [ '{{WRAPPER}} .rf-ra' => '{{VALUE}}' ],
		] );
		$this->add_responsive_control( 'ra_gap', [
			'label' => esc_html__( 'Space between buttons', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ra' => 'gap: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_control( 'ra_msg_heading', [ 'label' => esc_html__( 'Messages and "confirmed" words', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before' ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'ra_msg_type', 'selector' => '{{WRAPPER}} .rf-ra__msg, {{WRAPPER}} .rf-ra__done' ] );
		$this->add_control( 'ra_msg_color', [ 'label' => esc_html__( 'Color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-ra__msg, {{WRAPPER}} .rf-ra__done' => 'color: {{VALUE}};' ] ] );
		$this->add_control( 'ra_error_color', [ 'label' => esc_html__( 'Error color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rf-ra__msg.is-error' => 'color: {{VALUE}};' ] ] );
		$this->end_controls_section();

		foreach ( [
			'cbtn' => [ esc_html__( 'Confirm button', 'refraction' ), [ 'confirm_status!' => '' ] ],
			'ebtn' => [ esc_html__( 'Edit button', 'refraction' ), [ 'edit_on' => 'yes' ] ],
			'vbtn' => [ esc_html__( 'Save button', 'refraction' ), [ 'edit_on' => 'yes' ] ],
			'xbtn' => [ esc_html__( 'Cancel button', 'refraction' ), [ 'edit_on' => 'yes' ] ],
		] as $prefix => $part ) {
			self::button_parts( $this, $prefix, $part[0], $part[1] );
		}
	}

	/** The parts' prefixes. */
	const PARTS = [ 'cbtn', 'ebtn', 'vbtn', 'xbtn' ];

	/**
	 * A button part with the Button widget's settings (0.172.0: its icon, size and type too): Content > the button
	 * (its words are the widget's own setting), Style > the button and its icon. `$exclude`: more Button settings the
	 * widget gives each button itself (a status's icon).
	 */
	public static function button_parts( $widget, string $prefix, string $label, array $condition, array $exclude = [] ): void {
		Part_Controls::add( $widget, 'button', $prefix, [
			'section_button' => [ 'label' => $label ],
			'section_style' => [ 'label' => $label ],
			/* translators: %s: A button's name, such as Confirm button. */
			'section_style_icon' => [ 'label' => sprintf( esc_html__( '%s icon', 'refraction' ), $label ) ],
		], [ 'condition' => $condition, 'global_defaults' => false, 'exclude' => array_merge( [ 'text', 'link', 'button_css_id' ], $exclude ) ] );
	}

	protected function config( array $s ): array {
		return [
			'ct' => sanitize_key( (string) ( $s['confirm_status'] ?? '' ) ),
			'cw' => (string) ( $s['confirm_text'] ?? '' ),
			'cd' => (string) ( $s['confirmed_text'] ?? '' ),
			'ask' => 'yes' === ( $s['ask_confirm'] ?? '' ),
			'ed' => 'yes' === ( $s['edit_on'] ?? 'yes' ),
			'ew' => (string) ( $s['edit_text'] ?? '' ),
			'sw' => (string) ( $s['save_text'] ?? '' ),
			'xw' => (string) ( $s['cancel_text'] ?? '' ),
			'done' => (string) ( $s['saved_text'] ?? '' ),
			'bp' => Records_View::part_looks( $s, self::PARTS ),
		] + parent::config( $s );
	}
}

<?php
namespace Refraction\Modules\RecordsDashboard\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Typography;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Modules\RecordsDashboard\Base\Record_Field;
use Refraction\Modules\RecordsDashboard\Classes\Records_View;
use Refraction\Repeater;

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

	/** Preset badge colors (Schema::COLORS), by what they look like. */
	public static function color_options(): array {
		return [
			'primary' => esc_html__( 'Blue', 'refraction' ),
			'success' => esc_html__( 'Green', 'refraction' ),
			'danger' => esc_html__( 'Red', 'refraction' ),
			'warning' => esc_html__( 'Orange', 'refraction' ),
			'info' => esc_html__( 'Light blue', 'refraction' ),
			'dark' => esc_html__( 'Dark', 'refraction' ),
			'secondary' => esc_html__( 'Grey', 'refraction' ),
			'custom' => esc_html__( 'My own color', 'refraction' ),
		];
	}

	/**
	 * The widget's own list of statuses (0.172.0, Status_List): a name, a preset badge color or one of its own (with
	 * the kit's global colors), an icon. A name the collection does not have is added to it when the page is saved.
	 *
	 * @param Widget_Base $widget    The widget (Record Status, Booking Status).
	 * @param array       $condition When the list is offered.
	 */
	public static function status_rows( $widget, array $condition = [] ): void {
		$rows = new Repeater();
		$rows->add_control( 'status_label', [
			'label' => esc_html__( 'Status', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Confirmed', 'refraction' ),
			'description' => esc_html__( 'A status of the collection, or a new one: it is added to the collection when you save.', 'refraction' ),
		] );
		$rows->add_control( 'status_color', [
			'label' => esc_html__( 'Badge color', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'success',
			'options' => self::color_options(),
		] );
		$rows->add_control( 'status_custom', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'default' => '#7c3aed',
			'selectors' => [ '{{WRAPPER}} {{CURRENT_ITEM}}' => '--rf-rec-badge: {{VALUE}};' ],
			'condition' => [ 'status_color' => 'custom' ],
		] );
		$rows->add_control( 'status_icon', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'skin' => 'inline',
			'label_block' => false,
		] );

		$widget->add_control( 'statuses', [
			'label' => esc_html__( 'Statuses', 'refraction' ),
			'type' => Controls_Manager::REPEATER,
			'fields' => $rows->get_controls(),
			'default' => [],
			'prevent_empty' => false,
			'title_field' => '{{{ status_label }}}',
			'description' => esc_html__( 'Empty: the collection\'s statuses (Form Builder > the form > Statuses), in its colors.', 'refraction' ),
			'condition' => $condition,
		] );
	}

	/** The rows as the signed config carries them. */
	public static function rows_config( array $s ): array {
		$rows = [];

		foreach ( (array) ( $s['statuses'] ?? [] ) as $row ) {
			if ( is_array( $row ) && '' !== trim( (string) ( $row['status_label'] ?? '' ) ) ) {
				$rows[] = array_intersect_key( $row, array_flip( [ '_id', 'status_label', 'status_color', 'status_icon' ] ) );
			}
		}

		return $rows;
	}

	protected function register_kind_controls(): void {
		self::status_rows( $this );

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

		// The buttons are the Button widget's (0.172.0: every status button too): its settings, and each status's
		// color as the starting look.
		Record_Actions::button_parts( $this, 'stbtn', esc_html__( 'Status buttons', 'refraction' ), [ 'look' => 'buttons' ], [ 'selected_icon' ] );
		Record_Actions::button_parts( $this, 'sbtn', esc_html__( 'Mark as button', 'refraction' ), [ 'look' => 'next' ] );

		$this->start_controls_section( 'section_style_statuses', [
			'label' => esc_html__( 'Status buttons: layout and the current one', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'condition' => [ 'look' => 'buttons' ],
		] );
		$this->add_responsive_control( 'rs_gap', [
			'label' => esc_html__( 'Space between buttons', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 30 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-rs' => 'gap: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_control( 'rs_current_heading', [
			'label' => esc_html__( 'The current status', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
		] );
		$current = '{{WRAPPER}} .rf-rs .rf-part-stbtn .refraction-button.is-current';
		$this->add_control( 'rs_current_bg', [
			'label' => esc_html__( 'Background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Empty: the status\'s own color.', 'refraction' ),
			'selectors' => [ $current => 'background-color: {{VALUE}};' ],
		] );
		$this->add_control( 'rs_current_color', [
			'label' => esc_html__( 'Text color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $current => 'color: {{VALUE}}; fill: {{VALUE}};' ],
		] );
		$this->add_control( 'rs_current_border', [
			'label' => esc_html__( 'Border color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $current => 'border-color: {{VALUE}};' ],
		] );
		$this->end_controls_section();

		$this->register_select_style();
		self::badge_style( $this );
	}

	/** Style > Dropdown (0.172.0): the dropdown look, as the Records Table styles its own. */
	private function register_select_style(): void {
		$select = '{{WRAPPER}} .rf-rs__select';

		$this->start_controls_section( 'section_style_select', [
			'label' => esc_html__( 'Dropdown', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'condition' => [ 'look' => 'select' ],
		] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'rs_sel_type', 'selector' => $select ] );
		$this->add_responsive_control( 'rs_sel_width', [
			'label' => esc_html__( 'Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%' ],
			'range' => [ 'px' => [ 'min' => 80, 'max' => 600 ], '%' => [ 'min' => 10, 'max' => 100 ] ],
			'selectors' => [ $select => 'width: {{SIZE}}{{UNIT}}; max-width: 100%;' ],
		] );
		$this->add_responsive_control( 'rs_sel_height', [
			'label' => esc_html__( 'Height', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 28, 'max' => 80 ] ],
			'selectors' => [ $select => 'min-height: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'rs_sel_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ $select => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_control( 'rs_sel_color', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $select => 'color: {{VALUE}};' ] ] );
		$this->add_control( 'rs_sel_bg', [ 'label' => esc_html__( 'Background', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $select => 'background-color: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => 'rs_sel_border', 'selector' => $select ] );
		$this->add_control( 'rs_sel_focus', [
			'label' => esc_html__( 'Border color when chosen', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $select . ':focus-visible' => 'border-color: {{VALUE}}; outline-color: {{VALUE}};' ],
		] );
		$this->add_responsive_control( 'rs_sel_radius', [
			'label' => esc_html__( 'Corner radius', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ $select => 'border-radius: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'rs_sel_shadow', 'selector' => $select ] );
		$this->end_controls_section();
	}

	/**
	 * Style > Badge: the status as a badge (the Badge look, beside Mark as, for those who may only see it, and the
	 * Booking Status widget's badge).
	 */
	public static function badge_style( $widget, array $condition = [] ): void {
		$badge = '{{WRAPPER}} .rf-rs__badge';

		$widget->start_controls_section( 'section_style_badge', [
			'label' => esc_html__( 'Badge', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'condition' => $condition,
		] );
		$widget->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'rs_type', 'selector' => $badge ] );
		$widget->add_responsive_control( 'rs_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ $badge => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$widget->add_responsive_control( 'rs_radius', [
			'label' => esc_html__( 'Corner radius', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ $badge => 'border-radius: {{SIZE}}{{UNIT}};' ],
		] );
		$widget->add_control( 'rs_bg', [
			'label' => esc_html__( 'Background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Empty: a tint of the status\'s own color.', 'refraction' ),
			'selectors' => [ $badge => 'background-color: {{VALUE}};' ],
		] );
		$widget->add_control( 'rs_color', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $badge => 'color: {{VALUE}}; fill: {{VALUE}};' ] ] );
		$widget->add_group_control( Group_Control_Border::get_type(), [ 'name' => 'rs_border', 'selector' => $badge ] );
		$widget->add_responsive_control( 'rs_icon_size', [
			'label' => esc_html__( 'Icon size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 8, 'max' => 40 ] ],
			'selectors' => [ $badge . ' .rf-rs__icon' => 'font-size: {{SIZE}}{{UNIT}};' ],
		] );
		$widget->add_responsive_control( 'rs_icon_gap', [
			'label' => esc_html__( 'Space after the icon', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 20 ] ],
			'selectors' => [ $badge => 'gap: {{SIZE}}{{UNIT}};' ],
		] );
		$widget->end_controls_section();
	}

	protected function config( array $s ): array {
		return [
			'to' => sanitize_key( (string) ( $s['to_status'] ?? '' ) ),
			'nt' => (string) ( $s['next_text'] ?? '' ),
			'ask' => 'yes' === ( $s['ask_first'] ?? '' ),
			'done' => (string) ( $s['done_text'] ?? '' ),
			'st' => self::rows_config( $s ),
			'bp' => Records_View::part_looks( $s, [ 'stbtn', 'sbtn' ] ),
		] + parent::config( $s );
	}
}

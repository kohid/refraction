<?php
namespace Refraction\Modules\Popups\Documents;

use Refraction\Controls_Manager;
use Refraction\Modules\Popups\Classes\Popup_Rules;
use Refraction\Modules\Popups\Traits\Popup_Controls;
use Refraction\Modules\ThemeBuilder\Documents\Theme_Document;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The Popup template: a Theme Builder template that is printed in the footer when its display conditions and
 * visitor rules pass, and opened by its triggers. Settings use the `rp_` prefix.
 */
class Popup extends Theme_Document {

	use Popup_Controls;

	const TYPE = 'popup';

	public static function get_type() {
		return self::TYPE;
	}

	public function get_location(): string {
		return self::TYPE;
	}

	public static function get_title() {
		return esc_html__( 'Popup', 'refraction' );
	}

	public static function get_plural_title() {
		return esc_html__( 'Popups', 'refraction' );
	}

	public static function get_add_new_title() {
		return esc_html__( 'Add New Popup', 'refraction' );
	}

	/** Every style control writes under this wrapper, which the popup markup and the editor preview both carry. */
	public function get_css_wrapper_selector() {
		return '.refraction-popup-' . $this->get_main_id();
	}

	/** The public, sanitised config of this popup. */
	public function get_popup_config(): array {
		return Popup_Rules::normalize( (array) $this->get_settings(), (int) round( (float) get_option( 'gmt_offset', 0 ) * 3600 ) );
	}

	protected function register_controls() {
		parent::register_controls();

		$this->register_popup_layout_controls();
		$this->register_popup_overlay_controls();
		$this->register_popup_box_controls();
		$this->register_popup_close_controls();
		$this->register_popup_animation_controls();
		$this->register_popup_behavior_controls();
		$this->register_popup_trigger_controls();
		$this->register_rule_controls();
	}

	private function section( string $id, string $label ): void {
		$this->start_controls_section( $id, [ 'label' => $label, 'tab' => Controls_Manager::TAB_SETTINGS ] );
	}

	protected function rp_section( string $id, string $label, string $group ): void {
		$this->section( $id, $label );
	}

	protected function rp_selector( string $part ): string {
		return '{{WRAPPER}} .refraction-popup__' . $part;
	}

	private function register_rule_controls(): void {
		global $wp_roles;

		$this->section( 'refraction_popup_rules', esc_html__( 'Advanced Rules', 'refraction' ) );

		$this->add_control( 'rp_frequency', [
			'label' => esc_html__( 'Show', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'always',
			'options' => [
				'always' => esc_html__( 'Every time it triggers', 'refraction' ),
				'once' => esc_html__( 'Only once', 'refraction' ),
				'every_n' => esc_html__( 'Every N page visits', 'refraction' ),
				'session' => esc_html__( 'Once per session', 'refraction' ),
				'day' => esc_html__( 'Once per day', 'refraction' ),
			],
		] );
		$this->add_control( 'rp_frequency_n', [ 'label' => esc_html__( 'N', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'default' => 3, 'min' => 2, 'max' => 1000, 'condition' => [ 'rp_frequency' => 'every_n' ] ] );
		$this->add_control( 'rp_frequency_days', [ 'label' => esc_html__( 'Show again after (days, 0 = never)', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'default' => 30, 'min' => 0, 'max' => 3650, 'condition' => [ 'rp_frequency' => 'once' ] ] );

		$this->add_control( 'rp_dismiss_on_form', [
			'label' => esc_html__( 'Do not show again after a form is sent', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Also works for any element inside the popup with the attribute data-refraction-popup-dismiss.', 'refraction' ),
		] );
		$this->add_control( 'rp_dismiss_days', [ 'label' => esc_html__( 'Keep it hidden for (days)', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'default' => 365, 'min' => 1, 'max' => 3650 ] );

		$this->add_control( 'rp_audience', [
			'label' => esc_html__( 'Visitors', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'any',
			'separator' => 'before',
			'options' => [ 'any' => esc_html__( 'Everyone', 'refraction' ), 'logged_in' => esc_html__( 'Logged in', 'refraction' ), 'logged_out' => esc_html__( 'Logged out', 'refraction' ) ],
		] );

		$roles = [];

		foreach ( ( isset( $wp_roles ) ? $wp_roles->get_names() : [] ) as $slug => $name ) {
			$roles[ $slug ] = translate_user_role( $name );
		}

		$this->add_control( 'rp_roles', [
			'label' => esc_html__( 'Only these roles (empty = any)', 'refraction' ),
			'type' => Controls_Manager::SELECT2,
			'multiple' => true,
			'options' => $roles,
			'label_block' => true,
			'condition' => [ 'rp_audience' => 'logged_in' ],
		] );

		$this->add_control( 'rp_devices', [
			'label' => esc_html__( 'Devices', 'refraction' ),
			'type' => Controls_Manager::SELECT2,
			'multiple' => true,
			'label_block' => true,
			'default' => [ 'desktop', 'tablet', 'mobile' ],
			'options' => [ 'desktop' => esc_html__( 'Desktop', 'refraction' ), 'tablet' => esc_html__( 'Tablet', 'refraction' ), 'mobile' => esc_html__( 'Mobile', 'refraction' ) ],
			'description' => esc_html__( 'Decided by the screen width and your breakpoints.', 'refraction' ),
		] );

		$this->add_control( 'rp_referrer', [
			'label' => esc_html__( 'Visitor came from', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'any',
			'options' => [
				'any' => esc_html__( 'Anywhere', 'refraction' ),
				'search' => esc_html__( 'A search engine', 'refraction' ),
				'internal' => esc_html__( 'Another page of this site', 'refraction' ),
				'external' => esc_html__( 'Another website', 'refraction' ),
				'url' => esc_html__( 'An address containing…', 'refraction' ),
			],
		] );
		$this->add_control( 'rp_referrer_url', [ 'label' => esc_html__( 'Address contains', 'refraction' ), 'type' => Controls_Manager::TEXT, 'placeholder' => 'newsletter', 'condition' => [ 'rp_referrer' => 'url' ] ] );

		$this->add_control( 'rp_param_name', [ 'label' => esc_html__( 'URL parameter', 'refraction' ), 'type' => Controls_Manager::TEXT, 'placeholder' => 'utm_campaign', 'description' => esc_html__( 'Show only when the address has this parameter.', 'refraction' ) ] );
		$this->add_control( 'rp_param_value', [ 'label' => esc_html__( 'Parameter value', 'refraction' ), 'type' => Controls_Manager::TEXT, 'placeholder' => esc_html__( 'any value', 'refraction' ), 'condition' => [ 'rp_param_name!' => '' ] ] );

		$this->add_control( 'rp_schedule', [ 'label' => esc_html__( 'Schedule', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'separator' => 'before' ] );
		$this->add_control( 'rp_schedule_start', [ 'label' => esc_html__( 'Start', 'refraction' ), 'type' => Controls_Manager::DATE_TIME, 'condition' => [ 'rp_schedule' => 'yes' ], 'description' => esc_html__( 'Dates and times use the site time zone.', 'refraction' ) ] );
		$this->add_control( 'rp_schedule_end', [ 'label' => esc_html__( 'End', 'refraction' ), 'type' => Controls_Manager::DATE_TIME, 'condition' => [ 'rp_schedule' => 'yes' ] ] );
		$this->add_control( 'rp_time_from', [ 'label' => esc_html__( 'Daily from (HH:MM)', 'refraction' ), 'type' => Controls_Manager::TEXT, 'placeholder' => '09:00', 'condition' => [ 'rp_schedule' => 'yes' ] ] );
		$this->add_control( 'rp_time_to', [ 'label' => esc_html__( 'Daily until (HH:MM)', 'refraction' ), 'type' => Controls_Manager::TEXT, 'placeholder' => '17:00', 'condition' => [ 'rp_schedule' => 'yes' ] ] );

		$this->add_control( 'rp_priority', [
			'label' => esc_html__( 'Priority', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'default' => 0,
			'min' => -1000,
			'max' => 1000,
			'separator' => 'before',
			'description' => esc_html__( 'When several popups trigger together the highest number goes first and the others wait until it closes.', 'refraction' ),
		] );

		$this->end_controls_section();
	}
}

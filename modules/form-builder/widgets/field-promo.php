<?php
namespace Refraction\Modules\FormBuilder\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Typography;
use Refraction\Modules\FormBuilder\Base\Field_Widget;
use Refraction\Modules\FormBuilder\Classes\Form_Buttons;
use Refraction\Repeater;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The Form Builder "promo" field as an editor widget (0.159.0): the visitor types a code (SAVE10) and presses Apply; a
 * good code takes a fixed amount or a percentage off the Totals that add up prices, and shows in the Itemization. The
 * codes stay on the server: the browser asks for one code at a time (Shortcodes::promo_check), and the server checks
 * the code again when the form is sent, counting each use.
 */
class Field_Promo extends Field_Widget {

	/** The Apply button, its class repeated so the Style tab wins over the form's own button look. */
	const APPLY = '{{WRAPPER}} .rfb-promo-apply.rfb-promo-apply';

	protected function field_type(): string {
		return 'promo';
	}

	public function get_icon() {
		return 'rficon-tags';
	}

	public function get_keywords() {
		return [ 'form', 'field', 'promo', 'promotion', 'coupon', 'voucher', 'discount', 'code', 'offer' ];
	}

	protected function features(): array {
		return [ 'placeholder', 'required' ];
	}

	protected function register_extra_controls(): void {
		$this->add_control( 'promo_heading', [ 'label' => esc_html__( 'Codes', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );

		$row = new Repeater();
		$row->add_control( 'code', [
			'label' => esc_html__( 'Code', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => 'SAVE10',
			'description' => esc_html__( 'Letters, numbers, - and _. Capitals or not: visitors can type it either way.', 'refraction' ),
		] );
		$row->add_control( 'promo_kind', [
			'label' => esc_html__( 'Takes off', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'percent',
			'options' => [ 'percent' => esc_html__( 'A percentage', 'refraction' ), 'amount' => esc_html__( 'A fixed amount', 'refraction' ) ],
		] );
		$row->add_control( 'promo_value', [ 'label' => esc_html__( 'How much', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0, 'step' => 0.01, 'default' => 10 ] );
		$row->add_control( 'promo_expires', [
			'label' => esc_html__( 'Last day', 'refraction' ),
			'type' => Controls_Manager::DATE_TIME,
			'picker_options' => [ 'enableTime' => false, 'dateFormat' => 'Y-m-d' ],
			'description' => esc_html__( 'The code works until the end of this day (your site\'s time zone). Empty: no end.', 'refraction' ),
		] );
		$row->add_control( 'promo_max_uses', [
			'label' => esc_html__( 'Uses allowed', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'placeholder' => '0',
			'description' => esc_html__( 'How many sent forms may use it. 0 or empty: no limit.', 'refraction' ),
		] );
		$row->add_control( 'promo_min', [
			'label' => esc_html__( 'Lowest total', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'step' => 0.01,
			'description' => esc_html__( 'The code works only when the total is at least this much. Empty: any total.', 'refraction' ),
		] );

		$this->add_control( 'promo_codes', [
			'label' => esc_html__( 'Codes', 'refraction' ),
			'type' => Controls_Manager::REPEATER,
			'fields' => $row->get_controls(),
			'title_field' => '{{{ code || "—" }}} · {{{ promo_value }}}{{{ "percent" === promo_kind ? "%" : "" }}}',
			'default' => [ [ 'code' => 'SAVE10', 'promo_kind' => 'percent', 'promo_value' => 10 ] ],
			'description' => esc_html__( 'A good code lowers every Total that adds up prices, and shows as a discount in the Itemization. Your codes are never sent to visitors\' browsers.', 'refraction' ),
		] );

		$this->add_control( 'promo_texts_heading', [ 'label' => esc_html__( 'Texts', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_control( 'promo_button', [ 'label' => esc_html__( 'Button', 'refraction' ), 'type' => Controls_Manager::TEXT, 'placeholder' => esc_html__( 'Apply', 'refraction' ) ] );
		$this->add_control( 'promo_remove', [ 'label' => esc_html__( 'Remove button', 'refraction' ), 'type' => Controls_Manager::TEXT, 'placeholder' => esc_html__( 'Remove', 'refraction' ) ] );
		$this->add_control( 'promo_ok', [
			'label' => esc_html__( 'Code applied', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'placeholder' => esc_html__( 'Code {code} applied: {discount} off.', 'refraction' ),
			'description' => esc_html__( '{code}: the code; {discount}: 10% or the amount.', 'refraction' ),
		] );
		$this->add_control( 'promo_bad', [ 'label' => esc_html__( 'Code not valid', 'refraction' ), 'type' => Controls_Manager::TEXT, 'label_block' => true, 'placeholder' => esc_html__( 'This code is not valid.', 'refraction' ) ] );
		$this->add_control( 'promo_preview', [
			'label' => esc_html__( 'Show in the editor', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [ '' => esc_html__( 'The empty field', 'refraction' ), 'ok' => esc_html__( 'The first code applied', 'refraction' ), 'bad' => esc_html__( 'A code that is not valid', 'refraction' ) ],
			'description' => esc_html__( 'Editor only: shows the message, so you can style it.', 'refraction' ),
		] );
	}

	protected function register_style_controls(): void {
		parent::register_style_controls();

		$var = static function ( string $name ): array {
			return [ '{{WRAPPER}}' => $name . ': {{VALUE}};' ];
		};

		$this->start_controls_section( 'section_style_promo', [ 'label' => esc_html__( 'Apply button and message', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_responsive_control( 'promo_layout', [
			'label' => esc_html__( 'Button', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'mobile_default' => '',
			'options' => [ '' => esc_html__( 'Beside the box', 'refraction' ), 'below' => esc_html__( 'Under the box, full width', 'refraction' ) ],
			'selectors_dictionary' => [ '' => '--rfb-promo-wrap: nowrap; --rfb-promo-btn-w: auto;', 'below' => '--rfb-promo-wrap: wrap; --rfb-promo-btn-w: 100%;' ],
			'selectors' => [ '{{WRAPPER}}' => '{{VALUE}}' ],
		] );
		$this->add_responsive_control( 'promo_gap', [ 'label' => esc_html__( 'Space between', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-promo-gap: {{SIZE}}px;' ] ] );
		Form_Buttons::style_controls( $this, 'apply', self::APPLY, [ 'heading' => esc_html__( 'Apply button', 'refraction' ) ] );

		$this->add_control( 'promo_remove_heading', [ 'label' => esc_html__( 'Remove button', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_control( 'promo_remove_color', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-promo-remove' ) ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'promo_remove_typography', 'selector' => '{{WRAPPER}} .rfb-promo-remove' ] );

		$this->add_control( 'promo_msg_heading', [ 'label' => esc_html__( 'Message', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'promo_msg_typography', 'selector' => '{{WRAPPER}} .rfb-promo-msg' ] );
		$this->add_control( 'promo_ok_color', [ 'label' => esc_html__( 'Code applied', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-promo-ok' ) ] );
		$this->add_control( 'promo_bad_color', [ 'label' => esc_html__( 'Code not valid', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-promo-bad' ) ] );
		$this->add_control( 'promo_applied_border', [ 'label' => esc_html__( 'Box border while applied', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-promo-applied' ) ] );
		$this->add_responsive_control( 'promo_msg_space', [ 'label' => esc_html__( 'Space above', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 30 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-promo-msg-space: {{SIZE}}px;' ] ] );
		$this->end_controls_section();
	}

	public function raw_field(): array {
		$s = $this->get_settings_for_display();

		return [
			'promo_codes' => is_array( $s['promo_codes'] ?? null ) ? $s['promo_codes'] : [],
			'promo_button' => (string) ( $s['promo_button'] ?? '' ),
			'promo_remove' => (string) ( $s['promo_remove'] ?? '' ),
			'promo_ok' => (string) ( $s['promo_ok'] ?? '' ),
			'promo_bad' => (string) ( $s['promo_bad'] ?? '' ),
			'promo_class' => Form_Buttons::classes( $s, 'apply' ),
		] + parent::raw_field();
	}

	protected function render() {
		$preview = \Refraction\Plugin::$instance->editor->is_edit_mode() ? (string) $this->get_settings( 'promo_preview' ) : '';

		echo '' !== $preview ? '<div class="rfb-promo-preview" data-rfb-promo-preview="' . esc_attr( $preview ) . '">' : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		parent::render();
		echo '' !== $preview ? '</div>' : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}

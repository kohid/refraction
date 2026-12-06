<?php
namespace Refraction\Modules\RecordsDashboard\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Typography;
use Refraction\Modules\RecordsDashboard\Base\Record_Field;
use Refraction\Modules\RecordsDashboard\Classes\Field_View;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Itemization (0.171.0): what the chosen record costs, line by line like a receipt: each picked choice with its price
 * ("Laundry (per load) × 3  $72", "$24 × 3" under it), priced numbers and amounts, then the subtotal, the promo
 * discount and the total. The Form Builder's Itemization does the same while the form is filled in.
 */
class Record_Itemization extends Record_Field {

	protected static function field_type(): string {
		return 'itemization';
	}

	public function get_name() {
		return 'refraction-record-itemization';
	}

	public function get_title() {
		return esc_html__( 'Itemization', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-price-list';
	}

	public function get_keywords() {
		return [ 'record', 'itemization', 'receipt', 'invoice', 'price', 'lines', 'subtotal', 'total', 'dashboard' ];
	}

	protected function kind(): string {
		return 'items';
	}

	protected function field_types(): array {
		return [];
	}

	protected function needs_field(): bool {
		return false;
	}

	protected function default_label(): string {
		return '';
	}

	protected function register_kind_controls(): void {
		$this->add_control( 'fields', [
			'label' => esc_html__( 'Fields', 'refraction' ),
			'type' => Controls_Manager::SELECT2,
			'multiple' => true,
			'label_block' => true,
			'options' => array_diff_key( Field_View::field_options( [ 'select', 'radio', 'checkbox', 'choice_set', 'number', 'currency' ] ), [ '' => true ] ),
			'description' => esc_html__( 'Empty: every answer with a price.', 'refraction' ),
		] );

		foreach ( [
			'show_each' => [ esc_html__( 'Price of one and how many ($24 × 3)', 'refraction' ), 'yes' ],
			'show_details' => [ esc_html__( 'Choice description', 'refraction' ), '' ],
			'show_badge' => [ esc_html__( 'Choice badge', 'refraction' ), '' ],
			'show_subtotal' => [ esc_html__( 'Subtotal', 'refraction' ), 'yes' ],
			'show_discount' => [ esc_html__( 'Promo code discount', 'refraction' ), 'yes' ],
			'show_total' => [ esc_html__( 'Total', 'refraction' ), 'yes' ],
		] as $id => $control ) {
			$this->add_control( $id, [
				'label' => $control[0],
				'type' => Controls_Manager::SWITCHER,
				'default' => $control[1],
				'label_on' => esc_html__( 'Show', 'refraction' ),
				'label_off' => esc_html__( 'Hide', 'refraction' ),
			] );

			$words = [ 'show_subtotal' => 'subtotal_label', 'show_discount' => 'discount_label', 'show_total' => 'total_label' ][ $id ] ?? '';

			if ( '' !== $words ) {
				$this->add_control( $words, [
					'label' => esc_html__( 'Words', 'refraction' ),
					'type' => Controls_Manager::TEXT,
					'placeholder' => [ 'subtotal_label' => esc_html__( 'Subtotal', 'refraction' ), 'discount_label' => esc_html__( 'Discount (%s)', 'refraction' ), 'total_label' => esc_html__( 'Total', 'refraction' ) ][ $words ],
					'description' => 'discount_label' === $words ? esc_html__( '%s is the code.', 'refraction' ) : '',
					'condition' => [ $id => 'yes' ],
				] );
			}
		}
	}

	protected function register_controls() {
		parent::register_controls();

		$this->start_controls_section( 'section_style_items', [ 'label' => esc_html__( 'Lines', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		foreach ( [
			'item_name' => [ esc_html__( 'Name', 'refraction' ), '.rf-rf-item__name' ],
			'item_price' => [ esc_html__( 'Price', 'refraction' ), '.rf-rf-item__price' ],
			'item_each' => [ esc_html__( 'Price of one × how many', 'refraction' ), '.rf-rf-item__each' ],
			'item_text' => [ esc_html__( 'Description', 'refraction' ), '.rf-rf-item__text' ],
		] as $id => $part ) {
			$this->add_control( $id . '_heading', [ 'label' => $part[0], 'type' => Controls_Manager::HEADING, 'separator' => 'item_name' === $id ? 'none' : 'before' ] );
			$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => $id . '_type', 'selector' => '{{WRAPPER}} ' . $part[1] ] );
			$this->add_control( $id . '_color', [ 'label' => esc_html__( 'Color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} ' . $part[1] => 'color: {{VALUE}};' ] ] );
		}

		$this->add_control( 'item_lines_heading', [ 'label' => esc_html__( 'Lines between them', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before' ] );
		$this->add_responsive_control( 'item_pad', [
			'label' => esc_html__( 'Space above and below each', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 30 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-rf-items' => '--rf-rf-item-pad: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'item_gap', [
			'label' => esc_html__( 'Space between name and price', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-rf-items, {{WRAPPER}} .rf-ri__sums' => '--rf-rf-item-gap: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_control( 'item_line_color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-ri' => '--rf-rf-line: {{VALUE}};', '{{WRAPPER}} .rf-rf-items' => '--rf-rf-line: {{VALUE}};' ],
		] );
		$this->add_control( 'item_line_width', [
			'label' => esc_html__( 'Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 6 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ri, {{WRAPPER}} .rf-rf-items' => '--rf-rf-line-w: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_control( 'item_badge_bg', [
			'label' => esc_html__( 'Choice badge background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'separator' => 'before',
			'selectors' => [ '{{WRAPPER}} .rf-rf-item__badge' => 'background: {{VALUE}};' ],
			'condition' => [ 'show_badge' => 'yes' ],
		] );
		$this->add_control( 'item_badge_color', [
			'label' => esc_html__( 'Choice badge text', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rf-item__badge' => 'color: {{VALUE}};' ],
			'condition' => [ 'show_badge' => 'yes' ],
		] );

		$this->end_controls_section();

		$this->start_controls_section( 'section_style_sums', [ 'label' => esc_html__( 'Subtotal, discount and total', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_responsive_control( 'sums_space', [
			'label' => esc_html__( 'Space above', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ri__sums' => 'margin-top: {{SIZE}}{{UNIT}};' ],
		] );

		foreach ( [
			'sub' => [ esc_html__( 'Subtotal', 'refraction' ), '.rf-ri__row.is-sub' ],
			'dis' => [ esc_html__( 'Discount', 'refraction' ), '.rf-ri__row.is-discount' ],
			'tot' => [ esc_html__( 'Total', 'refraction' ), '.rf-ri__row.is-total' ],
		] as $id => $row ) {
			$this->add_control( 'sums_' . $id . '_heading', [ 'label' => $row[0], 'type' => Controls_Manager::HEADING, 'separator' => 'before' ] );
			$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'sums_' . $id . '_type', 'selector' => '{{WRAPPER}} ' . $row[1] ] );
			$this->add_control( 'sums_' . $id . '_color', [ 'label' => esc_html__( 'Color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} ' . $row[1] => 'color: {{VALUE}};' ] ] );
		}

		$this->end_controls_section();
	}

	protected function config( array $s ): array {
		$keys = array_values( array_filter( array_map( 'strval', (array) ( $s['fields'] ?? [] ) ) ) );

		return [
			'fs' => $keys,
			'ea' => 'yes' === ( $s['show_each'] ?? 'yes' ),
			'dt' => 'yes' === ( $s['show_details'] ?? '' ),
			'bd' => 'yes' === ( $s['show_badge'] ?? '' ),
			'pr' => true,
			'sub' => 'yes' === ( $s['show_subtotal'] ?? 'yes' ) ? (string) ( $s['subtotal_label'] ?? '' ) : null,
			'dis' => 'yes' === ( $s['show_discount'] ?? 'yes' ),
			'dw' => (string) ( $s['discount_label'] ?? '' ),
			'tot' => 'yes' === ( $s['show_total'] ?? 'yes' ) ? (string) ( $s['total_label'] ?? '' ) : null,
		] + parent::config( $s );
	}
}

<?php
namespace Refraction\Modules\RecordsDashboard\Widgets;

use Refraction\Controls_Manager;
use Refraction\Modules\RecordsDashboard\Base\Record_Field;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Total Amount (0.171.0): what the chosen record costs. Its form's Total field when it stored one, or the prices of
 * its answers added up less the promo discount, or one Total field chosen here.
 */
class Record_Total_Amount extends Record_Field {

	protected static function field_type(): string {
		return 'total';
	}

	public function get_name() {
		return 'refraction-record-total-amount';
	}

	public function get_title() {
		return esc_html__( 'Total Amount', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-price-table';
	}

	public function get_keywords() {
		return [ 'record', 'total', 'amount', 'price', 'sum', 'money', 'dashboard' ];
	}

	protected function kind(): string {
		return 'sum';
	}

	protected function needs_field(): bool {
		return false;
	}

	protected function field_condition(): array {
		return [ 'source' => 'field' ];
	}

	protected function default_label(): string {
		return __( 'Total', 'refraction' );
	}

	protected function register_kind_controls(): void {
		$this->add_control( 'source', [
			'label' => esc_html__( 'Take it from', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'auto',
			'options' => [
				'auto' => esc_html__( 'Its Total field, else the prices added up', 'refraction' ),
				'lines' => esc_html__( 'The prices of its answers added up', 'refraction' ),
				'field' => esc_html__( 'A Total field I choose', 'refraction' ),
			],
			'description' => esc_html__( 'Added up: every priced choice, number and amount, less a promo code\'s discount.', 'refraction' ),
		] );

		parent::register_kind_controls();
	}

	protected function config( array $s ): array {
		return [
			'src' => in_array( $s['source'] ?? '', [ 'auto', 'lines', 'field' ], true ) ? $s['source'] : 'auto',
		] + parent::config( $s );
	}
}

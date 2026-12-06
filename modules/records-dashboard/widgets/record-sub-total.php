<?php
namespace Refraction\Modules\RecordsDashboard\Widgets;

use Refraction\Modules\RecordsDashboard\Base\Record_Field;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Sub Total (0.172.0): what the chosen record's priced answers add up to before a promo code's discount (every priced
 * choice, number and amount, as the Itemization widget lists them).
 */
class Record_Sub_Total extends Record_Field {

	protected static function field_type(): string {
		return 'total';
	}

	public function get_name() {
		return 'refraction-record-sub-total';
	}

	public function get_title() {
		return esc_html__( 'Sub Total', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-price-list';
	}

	public function get_keywords() {
		return [ 'record', 'subtotal', 'sub total', 'amount', 'price', 'sum', 'money', 'dashboard' ];
	}

	protected function kind(): string {
		return 'sum';
	}

	protected function needs_field(): bool {
		return false;
	}

	protected function field_types(): array {
		return [];
	}

	protected function default_label(): string {
		return __( 'Subtotal', 'refraction' );
	}

	protected function config( array $s ): array {
		return [ 'src' => 'sub' ] + parent::config( $s );
	}
}

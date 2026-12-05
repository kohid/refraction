<?php
namespace Refraction\Modules\RecordsDashboard\Widgets;

use Refraction\Modules\RecordsDashboard\Base\Record_Field;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Record field (0.168.0): a Form Builder Total field's value in the chosen record. */
class Record_Field_Total extends Record_Field {

	protected static function field_type(): string {
		return 'total';
	}

	public function get_title() {
		return esc_html__( 'Total', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-price-table';
	}
}

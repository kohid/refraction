<?php
namespace Refraction\Modules\RecordsDashboard\Widgets;

use Refraction\Modules\RecordsDashboard\Base\Record_Field;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Record field (0.168.0): a Form Builder Number field's value in the chosen record. */
class Record_Field_Number extends Record_Field {

	protected static function field_type(): string {
		return 'number';
	}

	public function get_title() {
		return esc_html__( 'Number', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-number-field';
	}
}

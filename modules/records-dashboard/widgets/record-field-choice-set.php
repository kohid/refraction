<?php
namespace Refraction\Modules\RecordsDashboard\Widgets;

use Refraction\Modules\RecordsDashboard\Base\Record_Field;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Record field (0.168.0): a Form Builder Choice cards field's value in the chosen record. */
class Record_Field_Choice_Set extends Record_Field {

	protected static function field_type(): string {
		return 'choice_set';
	}

	public function get_title() {
		return esc_html__( 'Choice cards', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-price-table';
	}
}

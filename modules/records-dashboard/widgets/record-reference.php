<?php
namespace Refraction\Modules\RecordsDashboard\Widgets;

use Refraction\Controls_Manager;
use Refraction\Modules\RecordsDashboard\Base\Record_Field;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Reference Number (0.171.0): the chosen record's reference, made by its form in the format set in the form's
 * settings (Reference format: date, random digits, random letters and digits, or the record number). A record made
 * before the form gave references gets one now, or shows its record number.
 */
class Record_Reference extends Record_Field {

	protected static function field_type(): string {
		return 'reference';
	}

	public function get_name() {
		return 'refraction-record-reference';
	}

	public function get_title() {
		return esc_html__( 'Reference Number', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-barcode';
	}

	public function get_keywords() {
		return [ 'record', 'reference', 'number', 'booking', 'id', 'code', 'dashboard' ];
	}

	protected function kind(): string {
		return 'reference';
	}

	protected function field_types(): array {
		return [];
	}

	protected function needs_field(): bool {
		return false;
	}

	protected function default_label(): string {
		return __( 'Reference', 'refraction' );
	}

	protected function register_kind_controls(): void {
		$this->add_control( 'fallback', [
			'label' => esc_html__( 'A record with no reference', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'assign',
			'options' => [
				'assign' => esc_html__( 'Give it one now, in its form\'s format', 'refraction' ),
				'id' => esc_html__( 'Show its record number (#123)', 'refraction' ),
				'none' => esc_html__( 'Show the empty words', 'refraction' ),
			],
			'description' => esc_html__( 'The format is set in the form: Form settings > Reference prefix and Reference format (for example LC- and 6 random digits).', 'refraction' ),
		] );

		$this->add_control( 'copy', [
			'label' => esc_html__( 'Copy button', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'label_on' => esc_html__( 'Show', 'refraction' ),
			'label_off' => esc_html__( 'Hide', 'refraction' ),
		] );

		$this->add_control( 'copy_text', [
			'label' => esc_html__( 'Copy button words', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => esc_html__( 'None: only the icon', 'refraction' ),
			'condition' => [ 'copy' => 'yes' ],
		] );

		parent::register_kind_controls();
	}

	protected function config( array $s ): array {
		return [
			'rf' => in_array( $s['fallback'] ?? '', [ 'assign', 'id', 'none' ], true ) ? $s['fallback'] : 'assign',
			'cp' => 'yes' === ( $s['copy'] ?? '' ),
			'cw' => (string) ( $s['copy_text'] ?? '' ),
		] + parent::config( $s );
	}
}

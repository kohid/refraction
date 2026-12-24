<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;
use Refraction\Modules\UserProfile\Classes\Fields;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Job Title: what the person does. */
class User_Job_Title extends User_Info {

	public function get_name() {
		return 'refraction-user-job-title';
	}

	public function get_title() {
		return esc_html__( 'User Job Title', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-info-box';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'Job title', 'refraction' ), 'icon' => 'briefcase' ];
	}

	protected function own_controls(): void {
		$this->choose( 'who', esc_html__( 'Who can change it', 'refraction' ), [ '' => esc_html__( 'The person', 'refraction' ), 'staff' => esc_html__( 'Only our team', 'refraction' ) ], '', [ 'description' => esc_html__( 'Your team sets it on the person\'s screen under Users.', 'refraction' ) ] );
	}

	protected function can_change(): bool {
		return true;
	}

	protected function fields( array $settings ): array {
		$field = Fields::of_widget( $this->get_name(), $settings, $this->get_id() );

		return $field ? [ $field['key'] => $field ] : [];
	}
}

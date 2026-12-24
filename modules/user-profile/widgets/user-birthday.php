<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;
use Refraction\Modules\UserProfile\Classes\Fields;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Birthday: the person's date of birth. */
class User_Birthday extends User_Info {

	public function get_name() {
		return 'refraction-user-birthday';
	}

	public function get_title() {
		return esc_html__( 'User Birthday', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-calendar';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'Date of birth', 'refraction' ), 'icon' => 'birthday-cake' ];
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

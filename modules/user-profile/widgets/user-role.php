<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Role: the person's role on this site, for example Customer or Member. */
class User_Role extends User_Info {

	public function get_name() {
		return 'refraction-user-role';
	}

	public function get_title() {
		return esc_html__( 'User Role', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-user-preferences';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'Role', 'refraction' ), 'icon' => 'id-badge', 'look' => 'pill' ];
	}

	protected function source( array $settings ): array {
		return [ 'kind' => 'role' ];
	}
}

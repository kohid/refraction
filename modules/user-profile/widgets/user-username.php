<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Username: the name they sign in with. It can not be changed. */
class User_Username extends User_Info {

	public function get_name() {
		return 'refraction-user-username';
	}

	public function get_title() {
		return esc_html__( 'User Username', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-lock-user';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'Username', 'refraction' ), 'icon' => 'at' ];
	}

	protected function source( array $settings ): array {
		return [ 'kind' => 'username' ];
	}
}

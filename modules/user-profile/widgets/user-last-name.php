<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Last Name: the person's last name. */
class User_Last_Name extends User_Info {

	const FIELD = 'last_name';

	public function get_name() {
		return 'refraction-user-last-name';
	}

	public function get_title() {
		return esc_html__( 'User Last Name', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-person';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'Last name', 'refraction' ), 'icon' => 'user', 'look' => 'stack' ];
	}
}

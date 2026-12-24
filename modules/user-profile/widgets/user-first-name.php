<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User First Name: the person's first name. */
class User_First_Name extends User_Info {

	const FIELD = 'first_name';

	public function get_name() {
		return 'refraction-user-first-name';
	}

	public function get_title() {
		return esc_html__( 'User First Name', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-person';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'First name', 'refraction' ), 'icon' => 'user', 'look' => 'stack' ];
	}
}

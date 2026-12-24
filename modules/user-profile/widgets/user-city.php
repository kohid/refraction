<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User City: one part of the address on its own. */
class User_City extends User_Info {

	const FIELD = 'city';

	public function get_name() {
		return 'refraction-user-city';
	}

	public function get_title() {
		return esc_html__( 'User City', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-map-pin';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'City', 'refraction' ), 'icon' => 'city', 'look' => 'stack' ];
	}
}

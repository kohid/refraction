<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User State: one part of the address on its own. */
class User_State extends User_Info {

	const FIELD = 'state';

	public function get_name() {
		return 'refraction-user-state';
	}

	public function get_title() {
		return esc_html__( 'User State', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-map-pin';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'State', 'refraction' ), 'icon' => 'map', 'look' => 'stack' ];
	}
}

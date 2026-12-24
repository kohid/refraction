<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User About Me: what the person writes about themself. */
class User_About extends User_Info {

	const FIELD = 'bio';

	public function get_name() {
		return 'refraction-user-about';
	}

	public function get_title() {
		return esc_html__( 'User About Me', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-text-area';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'About me', 'refraction' ), 'icon' => 'pen', 'look' => 'stack' ];
	}
}

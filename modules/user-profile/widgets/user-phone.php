<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Phone: the person's phone number. */
class User_Phone extends User_Info {

	const FIELD = 'phone';

	public function get_name() {
		return 'refraction-user-phone';
	}

	public function get_title() {
		return esc_html__( 'User Phone', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-headphones';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'Phone', 'refraction' ), 'icon' => 'phone-alt' ];
	}

	protected function act_label(): string {
		return esc_html__( 'Call', 'refraction' );
	}
}

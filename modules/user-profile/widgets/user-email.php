<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Email: a new address counts once its link is opened. */
class User_Email extends User_Info {

	const FIELD = 'email';

	public function get_name() {
		return 'refraction-user-email';
	}

	public function get_title() {
		return esc_html__( 'User Email', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-envelope';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'Email', 'refraction' ), 'icon' => 'envelope' ];
	}

	protected function act_label(): string {
		return esc_html__( 'Write an email', 'refraction' );
	}
}

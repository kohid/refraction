<?php
namespace Refraction\Modules\LoginRegister\Widgets;

use Refraction\Modules\LoginRegister\Base\Controls;
use Refraction\Modules\LoginRegister\Base\Screens;
use Refraction\Modules\ProWidgets\Base\Pro_Widget;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Login And Registration: sign in, create an account, a lost and a new password, in eight layouts, on the page, in a
 * popup or in a drawer.
 */
class Login_Register extends Pro_Widget {

	use Controls;
	use Screens;

	const ROOT = '{{WRAPPER}} .rf-la';

	public function get_name() {
		return 'refraction-login-register';
	}

	public function get_title() {
		return esc_html__( 'Login And Registration', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-lock-user';
	}

	public function get_keywords() {
		return [ 'login', 'sign in', 'register', 'registration', 'sign up', 'account', 'password', 'popup', 'user', 'member' ];
	}

	/** Its forms carry keys of the visitor and it greets who is signed in: never kept in the element cache. */
	protected function is_dynamic_content(): bool {
		return true;
	}

	public function get_style_depends(): array {
		return [ 'widget-login-register' ];
	}

	public function get_script_depends(): array {
		return [ 'refraction-anime' ];
	}
}

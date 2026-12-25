<?php
namespace Refraction\Modules\LoginRegister;

use Refraction\Core\Base\Module as BaseModule;
use Refraction\Modules\LoginRegister\Classes\Account;
use Refraction\Modules\LoginRegister\Classes\Confirm;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Login And Registration (0.204.0): one widget for signing in, creating an account, a lost password and choosing a new
 * one, on a page, in a popup or in a drawer. See docs/refraction/login-register.md.
 *
 * It works without the User Profile widgets, and keeps what people answer where those read it (Classes\Fields).
 */
class Module extends BaseModule {

	public function get_name() {
		return 'login-register';
	}

	protected function get_widgets() {
		return [ 'Login_Register' ];
	}

	public function __construct() {
		parent::__construct();

		Account::register();
		Confirm::register();

		add_action( 'refraction/frontend/after_register_styles', function () {
			wp_register_style( 'widget-login-register', $this->get_css_assets_url( 'widget-login-register', null, true, true ), [ 'refraction-frontend' ], REFRACTION_VERSION );
		} );
	}
}

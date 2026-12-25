<?php
namespace Refraction\Modules\LoginRegister;

use Refraction\Core\Base\Module as BaseModule;
use Refraction\Modules\EditorOne\Classes\Menu_Data_Provider;
use Refraction\Modules\LoginRegister\AdminMenuItems\Editor_One_Social_Login_Menu;
use Refraction\Modules\LoginRegister\Classes\Account;
use Refraction\Modules\LoginRegister\Classes\Confirm;
use Refraction\Modules\LoginRegister\Classes\Keys_Screen;
use Refraction\Modules\LoginRegister\Classes\Social;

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
		Social::register();

		if ( is_admin() ) {
			Keys_Screen::register();
		}

		add_action( 'refraction/editor-one/menu/register', static function ( Menu_Data_Provider $menu ) {
			$menu->register_menu( new Editor_One_Social_Login_Menu() );
		} );

		add_action( 'refraction/frontend/after_register_styles', function () {
			wp_register_style( 'widget-login-register', $this->get_css_assets_url( 'widget-login-register', null, true, true ), [ 'refraction-frontend' ], REFRACTION_VERSION );
		} );
	}
}

<?php
namespace Refraction\Modules\SiteSettings;

use Refraction\Core\Base\Module as BaseModule;
use Refraction\Modules\EditorOne\Classes\Menu_Data_Provider;
use Refraction\Modules\SiteSettings\AdminMenuItems\Editor_One_Site_Settings_Menu;
use Refraction\Modules\SiteSettings\Classes\Rest;
use Refraction\Modules\SiteSettings\Classes\Samples;
use Refraction\Modules\SiteSettings\Classes\Screen;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Refraction > Site Settings (0.226.0): every Site Settings tab on a dashboard screen, with the site beside it. The
 * same settings as in the editor, saved in the same place. See docs/refraction/site-settings-screen.md.
 */
class Module extends BaseModule {

	public function get_name() {
		return 'site-settings';
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/editor-one/menu/register', static function ( Menu_Data_Provider $menu ) {
			$menu->register_menu( new Editor_One_Site_Settings_Menu() );
		} );
		add_action( 'rest_api_init', [ Rest::class, 'register' ] );
		Samples::register();

		if ( is_admin() ) {
			Screen::register();
		}
	}
}

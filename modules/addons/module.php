<?php
namespace Refraction\Modules\Addons;

use Refraction\Core\Base\Module as BaseModule;
use Refraction\Modules\Addons\AdminMenuItems\Editor_One_Addons_Menu;
use Refraction\Modules\Addons\Classes\Admin_Page;
use Refraction\Modules\EditorOne\Classes\Menu_Data_Provider;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Add-ons: Form Builder, Event Builder and Dashboard And User Profile as parts a site turns on and off, and a stand-in that keeps their widgets on
 * a page while they are off. See docs/refraction/addons.md.
 */
class Module extends BaseModule {

	public function get_name() {
		return 'addons';
	}

	protected function get_widgets() {
		return [ 'Missing_Widget' ];
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/editor-one/menu/register', static function ( Menu_Data_Provider $menu_data_provider ) {
			$menu_data_provider->register_menu( new Editor_One_Addons_Menu() );
		} );

		if ( is_admin() ) {
			Admin_Page::register();
		}
	}
}

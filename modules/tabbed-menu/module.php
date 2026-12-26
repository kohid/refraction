<?php
namespace Refraction\Modules\TabbedMenu;

use Refraction\Core\Base\Module as BaseModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Tabbed Menu (0.210.0): a menu button with a panel of tabs, each a list of links, whose submenus open beside the panel
 * or unfold under their link. One widget for what took an HTML widget, Tabs, an Icon List per submenu and a script.
 * See docs/refraction/tabbed-menu.md.
 */
class Module extends BaseModule {

	public function get_name() {
		return 'tabbed-menu';
	}

	protected function get_widgets() {
		return [ 'Tabbed_Menu' ];
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/frontend/after_register_styles', function () {
			wp_register_style( 'widget-tabbed-menu', $this->get_css_assets_url( 'widget-tabbed-menu', null, true, true ), [ 'refraction-frontend' ], REFRACTION_VERSION );
		} );
	}
}

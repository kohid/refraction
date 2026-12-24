<?php

namespace Refraction\Modules\Addons\AdminMenuItems;

use Refraction\Core\Admin\Menu\Interfaces\Admin_Menu_Item_With_Page;
use Refraction\Core\Admin\EditorOneMenu\Interfaces\Menu_Item_Interface;
use Refraction\Modules\EditorOne\Classes\Menu_Config;
use Refraction\Modules\Addons\Classes\Admin_Page;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Editor_One_Addons_Menu implements Menu_Item_Interface, Admin_Menu_Item_With_Page {

	public function get_capability(): string {
		return 'manage_options';
	}

	public function get_parent_slug(): string {
		return Menu_Config::REFRACTION_MENU_SLUG;
	}

	public function is_visible(): bool {
		return true;
	}

	public function get_label(): string {
		return esc_html__( 'Add-ons', 'refraction' );
	}

	public function get_position(): int {
		return 10;
	}

	public function get_slug(): string {
		return 'refraction-addons';
	}

	public function get_group_id(): string {
		return Menu_Config::SYSTEM_GROUP_ID;
	}

	public function get_page_title() {
		return $this->get_label();
	}

	public function render() {
		Admin_Page::render();
	}
}

<?php
namespace Refraction\Modules\LoginRegister\AdminMenuItems;

use Refraction\Core\Admin\EditorOneMenu\Interfaces\Menu_Item_Interface;
use Refraction\Core\Admin\Menu\Interfaces\Admin_Menu_Item_With_Page;
use Refraction\Modules\EditorOne\Classes\Menu_Config;
use Refraction\Modules\LoginRegister\Classes\Keys_Screen;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Refraction > Social Sign-In. */
class Editor_One_Social_Login_Menu implements Menu_Item_Interface, Admin_Menu_Item_With_Page {

	public function get_capability(): string {
		return Keys_Screen::CAPABILITY;
	}

	public function get_parent_slug(): string {
		return Menu_Config::REFRACTION_MENU_SLUG;
	}

	public function is_visible(): bool {
		return true;
	}

	public function get_label(): string {
		return esc_html__( 'Social Sign-In', 'refraction' );
	}

	public function get_position(): int {
		return 11;
	}

	public function get_slug(): string {
		return Keys_Screen::SLUG;
	}

	public function get_group_id(): string {
		return Menu_Config::SYSTEM_GROUP_ID;
	}

	public function get_page_title() {
		return $this->get_label();
	}

	public function render() {
		Keys_Screen::render();
	}
}

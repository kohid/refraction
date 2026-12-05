<?php
namespace Refraction\Modules\DashboardPages\Documents;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * User Profile (0.168.0): the signed-in visitor's own page. The User Info dynamic tag gives their name, email, phone
 * and address (the details the Form Builder's Account field keeps).
 */
class User_Profile extends Site_Page {

	const TYPE = 'user-profile';

	public static function get_type() {
		return self::TYPE;
	}

	public static function get_title() {
		return esc_html__( 'User Profile', 'refraction' );
	}

	public static function get_plural_title() {
		return esc_html__( 'User Profiles', 'refraction' );
	}

	public static function get_add_new_title() {
		return esc_html__( 'Add New User Profile', 'refraction' );
	}

	public static function default_layout(): string {
		return 'header-footer';
	}
}

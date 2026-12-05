<?php
namespace Refraction\Modules\DashboardPages\Documents;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Dashboard (0.168.0): the page where signed-in people work with Form Builder records. Records Table, Sidebar Panel,
 * Record Details and the record field widgets are offered only while one of these is edited.
 */
class Dashboard extends Site_Page {

	const TYPE = 'dashboard';

	public static function get_type() {
		return self::TYPE;
	}

	public static function get_title() {
		return esc_html__( 'Dashboard', 'refraction' );
	}

	public static function get_plural_title() {
		return esc_html__( 'Dashboards', 'refraction' );
	}

	public static function get_add_new_title() {
		return esc_html__( 'Add New Dashboard', 'refraction' );
	}

	public static function default_layout(): string {
		return 'canvas';
	}
}

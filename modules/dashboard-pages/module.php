<?php
namespace Refraction\Modules\DashboardPages;

use Refraction\Core\Base\Module as BaseModule;
use Refraction\Core\Documents_Manager;
use Refraction\Modules\DashboardPages\Classes\Pages;
use Refraction\Modules\DashboardPages\Classes\Settings;
use Refraction\Modules\DashboardPages\Documents\Dashboard;
use Refraction\Modules\DashboardPages\Documents\User_Profile;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Dashboard and User Profile (0.168.0): two Theme Builder template types, shown on the pages chosen in
 * Settings > Reading. The Records widgets and the Record field widgets are offered only while a Dashboard is edited.
 *
 * See docs/refraction/dashboard-pages.md.
 */
class Module extends BaseModule {

	public function get_name() {
		return 'dashboard-pages';
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/documents/register', [ $this, 'register_documents' ] );
		add_filter( 'refraction/theme_builder/admin_tabs', [ $this, 'add_tabs' ] );
		add_filter( 'refraction/theme_builder/glyph_shapes', [ $this, 'add_glyphs' ] );

		new Pages();
		new Settings();
	}

	public function register_documents( Documents_Manager $documents_manager ): void {
		$documents_manager->register_document_type( Dashboard::get_type(), Dashboard::get_class_full_name() );
		$documents_manager->register_document_type( User_Profile::get_type(), User_Profile::get_class_full_name() );
	}

	public function add_tabs( array $tabs ): array {
		$where = esc_html__( 'Choose the page that shows it in Settings > Reading.', 'refraction' );

		$tabs[ Dashboard::TYPE ] = [
			'label' => esc_html__( 'Dashboards', 'refraction' ),
			'singular' => esc_html__( 'Dashboard', 'refraction' ),
			'empty' => esc_html__( 'No dashboard yet. Build one with the Records widgets and the Record field widgets.', 'refraction' ),
			'intro' => esc_html__( 'A dashboard shows the records your forms collect: a table, a side panel and the details of the chosen record. Only signed-in users can open it.', 'refraction' ) . ' ' . $where,
			'conditions' => false,
		];
		$tabs[ User_Profile::TYPE ] = [
			'label' => esc_html__( 'User Profiles', 'refraction' ),
			'singular' => esc_html__( 'User Profile', 'refraction' ),
			'empty' => esc_html__( 'No user profile yet. Build the page signed-in visitors see about their own account.', 'refraction' ),
			'intro' => esc_html__( 'A user profile is the signed-in visitor\'s own page: their name, email, phone and address (the User Info dynamic tag), and anything else you add.', 'refraction' ) . ' ' . $where,
			'conditions' => false,
		];

		return $tabs;
	}

	public function add_glyphs( array $shapes ): array {
		$shapes[ Dashboard::TYPE ] = '<rect class="band" x="4" y="4" width="7" height="22" rx="1.5"/><path class="lines" d="M14 7h12M14 12h12M14 17h12M14 22h8"/>';
		$shapes[ User_Profile::TYPE ] = '<circle class="band" cx="15" cy="11" r="4.5"/><path class="lines" d="M7 24c1-4.5 4-6.5 8-6.5s7 2 8 6.5"/>';

		return $shapes;
	}
}

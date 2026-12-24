<?php
namespace Refraction\Modules\UserProfile;

use Refraction\Core\Base\Module as BaseModule;
use Refraction\Modules\UserProfile\Classes\Ajax;
use Refraction\Modules\UserProfile\Classes\Email_Change;
use Refraction\Modules\UserProfile\Classes\Fields;
use Refraction\Modules\UserProfile\Classes\Photo;
use Refraction\Modules\UserProfile\Classes\Presets;
use Refraction\Modules\UserProfile\Classes\Privacy;
use Refraction\Modules\UserProfile\Classes\Staff_Screen;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * User Profile (0.204.0): widgets for a "my account" page on any kind of site. Profile Header, Profile Details (the
 * person changes their details on the page, with fields each business adds), Profile Completion, My Activity (bookings,
 * orders, messages), Account Menu, Security And Privacy, and Member Card. And the User Details widgets, one for each
 * piece of information, for pages with a design of their own. See docs/refraction/user-profile.md.
 *
 * Works without Form Builder, Event Builder and WooCommerce, and shows what they hold when they are on.
 */
class Module extends BaseModule {

	const CATEGORY = 'refraction-user-profile';
	const DETAILS = 'refraction-user-details';
	const SCRIPT = 'refraction-user-profile';

	public function get_name() {
		return 'user-profile';
	}

	protected function get_widgets() {
		return [
			'Profile_Header', 'Profile_Details', 'Profile_Completion', 'Profile_Activity', 'Profile_Menu', 'Profile_Security', 'Profile_Card',
			// One for each piece of information.
			'User_Photo', 'User_Cover', 'User_Name', 'User_First_Name', 'User_Last_Name', 'User_Username', 'User_Email', 'User_Phone',
			'User_Address', 'User_City', 'User_State', 'User_Zip', 'User_Website', 'User_About', 'User_Birthday', 'User_Company', 'User_Job_Title',
			'User_Since', 'User_Role', 'User_Number', 'User_Stat', 'User_Field', 'User_Edit', 'User_Logout',
		];
	}

	public function __construct() {
		parent::__construct();

		Ajax::register();
		Email_Change::register();
		Photo::register();
		Privacy::register();
		Staff_Screen::register();

		add_action( 'refraction/document/after_save', [ Fields::class, 'remember' ], 10, 2 );
		add_action( 'deleted_post', [ Fields::class, 'forget' ] );
		add_action( 'refraction/elements/categories_registered', static function ( $elements_manager ) {
			$elements_manager->add_category( self::CATEGORY, [
				'title' => esc_html__( 'User Profile', 'refraction' ),
				'icon' => 'rficon-user-circle-o',
			] );
			$elements_manager->add_category( self::DETAILS, [
				'title' => esc_html__( 'User Details', 'refraction' ),
				'icon' => 'rficon-person',
			] );
		} );
		add_action( 'refraction/frontend/after_register_styles', function () {
			wp_register_style( 'widget-user-profile', $this->get_css_assets_url( 'widget-user-profile', null, true, true ), [ 'refraction-frontend' ], REFRACTION_VERSION );
		} );
		add_action( 'refraction/editor/before_enqueue_scripts', function () {
			// Not get_name(): WordPress has a script of its own called "user-profile", and would load that one.
			wp_enqueue_script( self::SCRIPT, $this->get_js_assets_url( $this->get_name() ), [ 'refraction-editor' ], REFRACTION_VERSION, true );
			wp_add_inline_script( self::SCRIPT, 'window.refractionProfilePresets = ' . wp_json_encode( Presets::rows() ) . ';', 'before' );
		} );
	}
}

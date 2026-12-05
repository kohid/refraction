<?php
namespace Refraction\Modules\DashboardPages\Classes;

use Refraction\Modules\DashboardPages\Documents\Dashboard;
use Refraction\Modules\DashboardPages\Documents\User_Profile;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Settings > Reading: "Dashboard and User Profile" (0.168.0). Beside Your homepage displays, the page that shows each
 * and the template it uses, and who may open the Dashboard.
 */
class Settings {

	const SECTION = 'refraction-site-pages';

	public function __construct() {
		add_action( 'admin_init', [ $this, 'register' ] );
	}

	public function register(): void {
		foreach ( [ 'refraction_dashboard_page', 'refraction_dashboard_template', 'refraction_profile_page', 'refraction_profile_template' ] as $option ) {
			register_setting( 'reading', $option, [
				'type' => 'integer',
				'default' => 0,
				'sanitize_callback' => 'absint',
			] );
		}

		register_setting( 'reading', 'refraction_dashboard_access', [
			'type' => 'string',
			'default' => 'logged',
			'sanitize_callback' => [ self::class, 'sanitize_access' ],
		] );

		add_settings_section( self::SECTION, esc_html__( 'Dashboard and User Profile', 'refraction' ), [ $this, 'intro' ], 'reading' );

		add_settings_field( 'refraction_dashboard', esc_html__( 'Dashboard', 'refraction' ), [ $this, 'kind_field' ], 'reading', self::SECTION, [
			'kind' => 'dashboard',
			'type' => Dashboard::TYPE,
			'label_for' => 'refraction_dashboard_page',
		] );
		add_settings_field( 'refraction_dashboard_access', esc_html__( 'Who can open the Dashboard', 'refraction' ), [ $this, 'access_field' ], 'reading', self::SECTION, [ 'label_for' => 'refraction_dashboard_access' ] );
		add_settings_field( 'refraction_profile', esc_html__( 'User Profile', 'refraction' ), [ $this, 'kind_field' ], 'reading', self::SECTION, [
			'kind' => 'profile',
			'type' => User_Profile::TYPE,
			'label_for' => 'refraction_profile_page',
		] );
	}

	public static function sanitize_access( $value ): string {
		return in_array( $value, Pages::ACCESS, true ) ? $value : 'logged';
	}

	public function intro(): void {
		printf(
			'<p id="%1$s">%2$s <a href="%3$s">%4$s</a></p>',
			esc_attr( self::SECTION ),
			esc_html__( 'Choose a page for each and the template it shows. Only signed-in visitors can open them; others are asked to sign in first.', 'refraction' ),
			esc_url( admin_url( 'admin.php?page=refraction-theme-builder&tab=' . Dashboard::TYPE ) ),
			esc_html__( 'Design the templates in Theme Builder.', 'refraction' )
		);
	}

	public function kind_field( array $args ): void {
		$prefix = 'refraction_' . $args['kind'];
		$templates = Pages::templates( $args['type'] );
		$chosen = (int) get_option( $prefix . '_template', 0 );

		echo '<p><label for="' . esc_attr( $prefix . '_page' ) . '">' . esc_html__( 'Page:', 'refraction' ) . '</label> ';
		wp_dropdown_pages( [
			'name' => esc_attr( $prefix . '_page' ),
			'id' => esc_attr( $prefix . '_page' ),
			'show_option_none' => esc_html__( '— Select —', 'refraction' ),
			'option_none_value' => '0',
			'selected' => (int) get_option( $prefix . '_page', 0 ),
		] );
		echo '</p>';

		echo '<p><label for="' . esc_attr( $prefix . '_template' ) . '">' . esc_html__( 'Template:', 'refraction' ) . '</label> ';
		echo '<select name="' . esc_attr( $prefix . '_template' ) . '" id="' . esc_attr( $prefix . '_template' ) . '">';
		echo '<option value="0">' . esc_html__( 'The newest published', 'refraction' ) . '</option>';

		foreach ( $templates as $id => $title ) {
			echo '<option value="' . esc_attr( $id ) . '"' . selected( $chosen, $id, false ) . '>' . esc_html( $title ) . '</option>';
		}

		echo '</select></p>';

		if ( ! $templates ) {
			echo '<p class="description">' . esc_html__( 'No published template of this kind yet: the page shows its own content until one is published.', 'refraction' ) . '</p>';
		}
	}

	public function access_field(): void {
		$access = Pages::access();
		$labels = [
			'logged' => __( 'Every signed-in user', 'refraction' ),
			'editors' => __( 'Editors and administrators', 'refraction' ),
			'admins' => __( 'Administrators only', 'refraction' ),
		];

		echo '<select name="refraction_dashboard_access" id="refraction_dashboard_access">';

		foreach ( $labels as $value => $label ) {
			echo '<option value="' . esc_attr( $value ) . '"' . selected( $access, $value, false ) . '>' . esc_html( $label ) . '</option>';
		}

		echo '</select><p class="description">' . esc_html__( 'Others are sent to the User Profile page (or the home page).', 'refraction' ) . '</p>';
	}
}

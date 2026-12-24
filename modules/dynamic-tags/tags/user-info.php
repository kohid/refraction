<?php
namespace Refraction\Modules\DynamicTags\Tags;

use Refraction\Core\DynamicTags\Tag;
use Refraction\Modules\DynamicTags\Module;
use Refraction\Controls_Manager;
use Refraction\Modules\FormBuilder\Classes\Account;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class User_Info extends Tag {

	public function get_name() {
		return 'user-info';
	}

	public function get_title() {
		return esc_html__( 'Visitor Info', 'refraction' );
	}

	public function get_group() {
		return Module::SITE_GROUP;
	}

	public function get_categories() {
		return [ Module::TEXT_CATEGORY ];
	}

	protected function register_controls() {
		$this->add_control(
			'field',
			[
				'label' => esc_html__( 'Field', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'display_name',
				'options' => [
					'display_name' => esc_html__( 'Display name', 'refraction' ),
					'first_name' => esc_html__( 'First name', 'refraction' ),
					'last_name' => esc_html__( 'Last name', 'refraction' ),
					'user_login' => esc_html__( 'Username', 'refraction' ),
					'user_email' => esc_html__( 'Email', 'refraction' ),
					'ID' => esc_html__( 'ID', 'refraction' ),
					'phone' => esc_html__( 'Phone', 'refraction' ),
					'address' => esc_html__( 'Address', 'refraction' ),
					'city' => esc_html__( 'City', 'refraction' ),
					'state' => esc_html__( 'State', 'refraction' ),
					'zip_code' => esc_html__( 'Zip / postal code', 'refraction' ),
				],
			]
		);
	}


	public function render() {
		$field = (string) $this->get_settings( 'field' );
		$allowed = [ 'display_name', 'user_login', 'user_email', 'first_name', 'last_name', 'ID' ];

		// Account is Form Builder's, an add-on that may not be there.
		if ( class_exists( Account::class ) && isset( Account::META[ $field ] ) ) {
			$this->render_detail( $field );

			return;
		}

		if ( ! is_user_logged_in() || ! in_array( $field, $allowed, true ) ) {
			return;
		}

		$user = wp_get_current_user();

		echo esc_html( (string) $user->$field );
	}

	/**
	 * Phone, address, city, state and zip code (0.168.0): what the visitor gave in a form's Account (user meta rfb_*),
	 * else their WooCommerce billing details.
	 */
	private function render_detail( string $field ): void {
		if ( ! is_user_logged_in() || ! class_exists( Account::class ) ) {
			return;
		}

		$details = Account::details( wp_get_current_user() );

		echo esc_html( (string) ( $details[ $field ] ?? '' ) );
	}
}

<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Controls_Manager;
use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Modules\UserProfile\Base\Profile_Widget;
use Refraction\Modules\UserProfile\Module;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Log Out Button: signs the person out and takes them to a page. */
class User_Logout extends Profile_Widget {

	public function get_name() {
		return 'refraction-user-logout';
	}

	public function get_title() {
		return esc_html__( 'Log Out Button', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-exit';
	}

	public function get_categories() {
		return [ Module::DETAILS ];
	}

	public function get_keywords() {
		return [ 'user', 'profile', 'log out', 'logout', 'sign out', 'button' ];
	}

	public function get_script_depends(): array {
		return [];
	}

	protected function kind(): string {
		return 'info';
	}

	protected function root_attributes(): array {
		return [];
	}

	protected function register_controls() {
		$this->action_button( 'lo', $this->get_title(), esc_html__( 'Log out', 'refraction' ), 'content' );
		$this->content_section( 'section_after', esc_html__( 'After Logging Out', 'refraction' ) );
		$this->add_control( 'after', [ 'label' => esc_html__( 'Go to', 'refraction' ), 'type' => Controls_Manager::URL, 'options' => false, 'description' => esc_html__( 'A page of this site. Empty: the home page.', 'refraction' ) ] );
		$this->end_section();
		$this->shared_content( 'nothing' );
		$this->action_button( 'lo', $this->get_title(), '', 'style', [], [], true );
		$this->shared_style();
	}

	protected function body( \WP_User $user, array $settings, bool $editor ): string {
		$after = trim( (string) ( $settings['after']['url'] ?? '' ) );

		return Part_Render::html( $this, 'button', 'lo', $settings, [ 'link' => [ 'url' => wp_logout_url( '' !== $after ? $after : home_url( '/' ) ) ] ], [ 'rf-pf-quiet' ] );
	}
}

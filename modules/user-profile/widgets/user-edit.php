<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\Profile_Widget;
use Refraction\Modules\UserProfile\Module;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Edit Profile Button: opens every User Details widget of the page to be changed, and saves them together. */
class User_Edit extends Profile_Widget {

	public function get_name() {
		return 'refraction-user-edit';
	}

	public function get_title() {
		return esc_html__( 'Edit Profile Button', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-edit';
	}

	public function get_categories() {
		return [ Module::DETAILS ];
	}

	public function get_keywords() {
		return [ 'user', 'profile', 'edit', 'save', 'change', 'button' ];
	}

	protected function kind(): string {
		return 'info';
	}

	protected function register_controls() {
		$this->content_section( 'section_info', $this->get_title() );
		$this->toggle( 'follow', esc_html__( 'Keep Save in view', 'refraction' ), 'yes', [ 'description' => esc_html__( 'While they change their details, Save and Cancel stay at the bottom of the screen.', 'refraction' ) ] );
		$this->toggle( 'preview_form', esc_html__( 'Show Save and Cancel in Edit Mode', 'refraction' ), '' );
		$this->end_section();
		$this->action_button( 'eb', esc_html__( 'Edit Button', 'refraction' ), esc_html__( 'Edit profile', 'refraction' ), 'content' );
		$this->action_button( 'sb', esc_html__( 'Save Button', 'refraction' ), esc_html__( 'Save changes', 'refraction' ), 'content' );
		$this->action_button( 'cb', esc_html__( 'Cancel Button', 'refraction' ), esc_html__( 'Cancel', 'refraction' ), 'content' );
		$this->shared_content( 'nothing' );

		$this->action_button( 'eb', esc_html__( 'Edit Button', 'refraction' ), '', 'style', [], [], true );
		$this->action_button( 'sb', esc_html__( 'Save Button', 'refraction' ), '', 'style' );
		$this->action_button( 'cb', esc_html__( 'Cancel Button', 'refraction' ), '', 'style', [], [], true );
		$this->style_section( 'section_style_bar', esc_html__( 'Save Bar', 'refraction' ), [ 'follow' => 'yes' ] );
		$this->color( 'bar_back', esc_html__( 'Background Color', 'refraction' ), [ self::ROOT => '--rf-uf-bar: {{VALUE}};' ] );
		$this->color( 'bar_ink', esc_html__( 'Text Color', 'refraction' ), [ self::ROOT => '--rf-uf-bar-ink: {{VALUE}};' ] );
		$this->size( 'bar_radius', esc_html__( 'Corners', 'refraction' ), '--rf-uf-bar-radius', 0, 60 );
		$this->end_section();
		$this->shared_style();
	}

	protected function body( \WP_User $user, array $settings, bool $editor ): string {
		$opened = $editor && 'yes' === $settings['preview_form'];

		return '<div class="rf-uf-do"><div class="rf-uf-do__start"' . ( $opened ? ' hidden' : '' ) . '>' . $this->action( $settings, 'eb', [ 'data-rf-pf-edit-all' => true ], [], true ) . '</div>'
			. '<div class="rf-uf-do__bar' . ( 'yes' === $settings['follow'] ? ' is-follow' : '' ) . '" role="group" aria-label="' . esc_attr__( 'Your changes', 'refraction' ) . '"' . ( $opened ? '' : ' hidden' ) . '><p class="rf-pf-status" role="status" aria-live="polite" hidden></p>'
			. '<div class="rf-pf-buttons">' . $this->action( $settings, 'sb', [ 'data-rf-pf-save-all' => true ] ) . $this->action( $settings, 'cb', [ 'data-rf-pf-cancel-all' => true ], [], true ) . '</div></div></div>' . self::status();
	}
}

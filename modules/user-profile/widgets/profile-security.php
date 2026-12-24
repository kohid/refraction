<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Controls_Manager;
use Refraction\Modules\UserProfile\Base\Profile_Widget;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Security And Privacy: change the password, sign out other devices, ask for a copy of the data or to have it erased (WordPress's own privacy requests). */
class Profile_Security extends Profile_Widget {

	public function get_name() {
		return 'refraction-profile-security';
	}

	public function get_title() {
		return esc_html__( 'Security And Privacy', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-lock';
	}

	public function get_keywords() {
		return [ 'password', 'security', 'privacy', 'gdpr', 'delete account', 'sessions', 'profile', 'account' ];
	}

	/** Part => action of the script, with its words. */
	private static function parts(): array {
		return [
			'sessions' => [ esc_html__( 'Other devices', 'refraction' ), esc_html__( 'Signed in on a shared or lost device? Sign out everywhere except here.', 'refraction' ), esc_html__( 'Sign out other devices', 'refraction' ) ],
			'data_export' => [ esc_html__( 'Copy of my data', 'refraction' ), esc_html__( 'Ask for a file with everything this site keeps about you.', 'refraction' ), esc_html__( 'Request my data', 'refraction' ) ],
			'data_erase' => [ esc_html__( 'Erase my data', 'refraction' ), esc_html__( 'Ask us to erase what this site keeps about you. This can not be undone.', 'refraction' ), esc_html__( 'Request erasure', 'refraction' ) ],
		];
	}

	protected function register_controls() {
		$this->content_section( 'section_parts', esc_html__( 'What They Can Do', 'refraction' ) );
		$this->toggle( 'show_password', esc_html__( 'Change the password', 'refraction' ) );
		$this->words( 'password_title', esc_html__( 'Title', 'refraction' ), esc_html__( 'Password', 'refraction' ), [ 'condition' => [ 'show_password' => 'yes' ] ] );
		foreach ( self::parts() as $part => list( $title, $text, $button ) ) {
			$on = [ 'condition' => [ 'show_' . $part => 'yes' ] ];
			$this->group( $part, $title );
			$this->toggle( 'show_' . $part, esc_html__( 'Show', 'refraction' ) );
			$this->words( $part . '_title', esc_html__( 'Title', 'refraction' ), $title, $on );
			$this->add_control( $part . '_text', [ 'label' => esc_html__( 'Text', 'refraction' ), 'type' => Controls_Manager::TEXTAREA, 'default' => $text, 'rows' => 3 ] + $on );
			$this->words( $part . '_button', esc_html__( 'Button text', 'refraction' ), $button, $on );
		}
		$this->end_section();
		$this->heading_content( esc_html__( 'Security and privacy', 'refraction' ), 'h3' );
		$password = [ 'show_password' => 'yes' ];
		$this->action_button( 'pb', esc_html__( 'Password Button', 'refraction' ), esc_html__( 'Change password', 'refraction' ), 'content', $password );
		$this->shared_content();

		$this->style_section( 'section_style_layout', esc_html__( 'Parts', 'refraction' ) );
		$this->size( 'row_gap', esc_html__( 'Space between parts', 'refraction' ), '--rf-pf-row-gap', 0, 80 );
		$this->type_style( 'part_title', esc_html__( 'Titles', 'refraction' ), self::ROOT . ' .rf-pf-part__title' );
		$this->type_style( 'part_text', esc_html__( 'Texts', 'refraction' ), self::ROOT . ' .rf-pf-part__text' );
		$this->end_section();
		$this->input_style( $password );
		$this->heading_style();
		$this->action_button( 'pb', esc_html__( 'Password Button', 'refraction' ), '', 'style', $password );
		$this->button_part( 'ob', '', [ 'label' => esc_html__( 'Other Buttons', 'refraction' ), 'which' => 'style', 'global_defaults' => 'fonts' ] );
		$this->shared_style();
	}

	private function password_field( string $name, string $label, string $autocomplete, string $help = '' ): string {
		$id = 'rf-pf-' . $this->get_id() . '-' . $name;

		return '<div class="rf-pf-field is-wide" data-key="' . esc_attr( $name ) . '"><label class="rf-pf-label" for="' . esc_attr( $id ) . '">' . esc_html( $label ) . '</label>'
			. '<span class="rf-pf-secret"><input type="password" class="rf-pf-input" id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '" autocomplete="' . esc_attr( $autocomplete ) . '" aria-required="true"' . ( '' !== $help ? ' aria-describedby="' . esc_attr( $id ) . '-help"' : '' ) . '>'
			. '<button type="button" class="rf-pf-secret__show" aria-pressed="false" aria-label="' . esc_attr__( 'Show the password', 'refraction' ) . '">' . esc_html__( 'Show', 'refraction' ) . '</button></span>'
			. ( '' !== $help ? '<span class="rf-pf-help" id="' . esc_attr( $id ) . '-help">' . esc_html( $help ) . '</span>' : '' ) . '<span class="rf-pf-error" hidden></span></div>';
	}

	protected function body( \WP_User $user, array $settings, bool $editor ): string {
		$html = $this->title( $settings, $user );

		if ( 'yes' === $settings['show_password'] ) {
			$html .= '<section class="rf-pf-part"><div>' . $this->part_title( $settings['password_title'] ) . '</div>'
				. '<form class="rf-pf-form is-password" novalidate>'
				// Password managers save the new one under this name.
				. '<input type="text" name="username" value="' . esc_attr( $user->user_login ) . '" autocomplete="username" hidden>'
				. $this->password_field( 'current', __( 'Current password', 'refraction' ), 'current-password' )
				. $this->password_field( 'new', __( 'New password', 'refraction' ), 'new-password', __( 'At least 8 characters. Three or four words in a row are easy to remember and hard to guess.', 'refraction' ) )
				. '<div class="rf-pf-buttons">' . $this->action( $settings, 'pb', [ 'type' => 'submit' ] ) . '</div>' . self::status() . '</form></section>';
		}

		foreach ( array_keys( self::parts() ) as $part ) {
			if ( 'yes' !== $settings[ 'show_' . $part ] ) {
				continue;
			}

			$html .= '<section class="rf-pf-part"><div>' . $this->part_title( $settings[ $part . '_title' ] ) . '<p class="rf-pf-part__text">' . esc_html( $settings[ $part . '_text' ] ) . '</p></div><div>'
				. $this->action( $settings, 'ob', [ 'data-rf-pf-do' => $part ] + ( 'data_erase' === $part ? [ 'data-ask' => __( 'Ask us to erase your data?', 'refraction' ) ] : [] ), [ 'text' => esc_html( $settings[ $part . '_button' ] ) ], true )
				. self::status() . '</div></section>';
		}

		return $html;
	}

	private function part_title( string $title ): string {
		return '' !== $title ? '<h4 class="rf-pf-part__title">' . esc_html( $title ) . '</h4>' : '';
	}
}

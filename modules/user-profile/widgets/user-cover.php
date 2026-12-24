<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Group_Control_Background;
use Refraction\Modules\UserProfile\Base\Profile_Widget;
use Refraction\Modules\UserProfile\Classes\Photo;
use Refraction\Modules\UserProfile\Classes\View;
use Refraction\Modules\UserProfile\Module;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Cover: a wide picture each person chooses for the top of their page, or the site's own until they do. */
class User_Cover extends Profile_Widget {

	public function get_name() {
		return 'refraction-user-cover';
	}

	public function get_title() {
		return esc_html__( 'User Cover', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-image';
	}

	public function get_categories() {
		return [ Module::DETAILS ];
	}

	public function get_keywords() {
		return [ 'user', 'profile', 'cover', 'banner', 'picture', 'header' ];
	}

	protected function kind(): string {
		return 'info';
	}

	protected function register_controls() {
		$this->content_section( 'section_info', $this->get_title() );
		$this->toggle( 'change', esc_html__( 'They can change it', 'refraction' ) );
		$change = [ 'condition' => [ 'change' => 'yes' ] ];
		$this->words( 'change_text', esc_html__( 'Button text', 'refraction' ), esc_html__( 'Change cover', 'refraction' ), $change );
		$this->toggle( 'remove', esc_html__( 'Remove button', 'refraction' ), 'yes', $change );
		$this->end_section();
		$this->shared_content( 'nothing' );

		$this->style_section( 'section_style_cover', esc_html__( 'Cover', 'refraction' ) );
		$this->size( 'cover_height', esc_html__( 'Height', 'refraction' ), '--rf-pf-cover', 60, 640 );
		$this->size( 'cover_radius', esc_html__( 'Corners', 'refraction' ), '--rf-pf-cover-radius', 0, 80 );
		$this->group( 'start', esc_html__( 'Until They Choose One', 'refraction' ) );
		$this->add_group_control( Group_Control_Background::get_type(), [ 'name' => 'cover', 'types' => [ 'classic', 'gradient' ], 'selector' => self::ROOT . ' .rf-pf-cover' ] );
		$this->group( 'shade', esc_html__( 'Shade Over It', 'refraction' ) );
		$this->add_group_control( Group_Control_Background::get_type(), [ 'name' => 'shade', 'types' => [ 'classic', 'gradient' ], 'exclude' => [ 'image' ], 'selector' => self::ROOT . ' .rf-pf-cover::after' ] );
		$this->group( 'button', esc_html__( 'Buttons', 'refraction' ), [ 'change' => 'yes' ] );
		$this->choose( 'place', esc_html__( 'Place', 'refraction' ), [
			'top-start' => esc_html__( 'Top, at the start', 'refraction' ),
			'top-end' => esc_html__( 'Top, at the end', 'refraction' ),
			'bottom-start' => esc_html__( 'Bottom, at the start', 'refraction' ),
			'bottom-end' => esc_html__( 'Bottom, at the end', 'refraction' ),
		], 'top-end', $change );
		$this->color( 'button_back', esc_html__( 'Background Color', 'refraction' ), [ self::ROOT => '--rf-up-button: {{VALUE}};' ], $change );
		$this->color( 'button_ink', esc_html__( 'Color', 'refraction' ), [ self::ROOT => '--rf-up-button-ink: {{VALUE}};' ], $change );
		$this->end_section();
		$this->shared_style();
	}

	protected function body( \WP_User $user, array $settings, bool $editor ): string {
		$url = Photo::url( $user->ID, 'cover' );
		$tools = '';

		if ( 'yes' === $settings['change'] ) {
			$text = trim( (string) $settings['change_text'] );
			$tools = '<div class="rf-uc__tools is-' . esc_attr( $settings['place'] ) . '"><button type="button" class="rf-uc__button" data-rf-pf-pick="cover">' . View::icon( 'camera' ) . '<span>' . esc_html( '' !== $text ? $text : __( 'Change cover', 'refraction' ) ) . '</span></button>'
				. ( 'yes' === $settings['remove'] ? '<button type="button" class="rf-uc__button" data-rf-pf-unpick="cover"' . ( '' !== $url ? '' : ' hidden' ) . '>' . View::icon( 'close' ) . '<span class="rf-pf-sr">' . esc_html__( 'Remove cover', 'refraction' ) . '</span></button>' : '' ) . '</div>'
				. '<input type="file" data-op="cover" accept="' . esc_attr( implode( ',', array_keys( Photo::TYPES ) ) ) . '" hidden>';
		}

		return '<div class="rf-uc"><div class="rf-pf-cover"><img class="rf-uc__picture" alt=""' . ( '' !== $url ? ' src="' . esc_url( $url ) . '"' : ' hidden' ) . '></div>' . $tools . '</div>' . self::status();
	}
}

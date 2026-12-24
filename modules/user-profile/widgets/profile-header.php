<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Background;
use Refraction\Icons_Manager;
use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Modules\UserProfile\Base\Profile_Widget;
use Refraction\Modules\UserProfile\Classes\Fields;
use Refraction\Modules\UserProfile\Classes\Photo;
use Refraction\Modules\UserProfile\Classes\View;
use Refraction\Repeater;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Profile Header: the person's photo, which they can change, their name or a greeting, a line of details and two buttons. */
class Profile_Header extends Profile_Widget {

	public function get_name() {
		return 'refraction-profile-header';
	}

	public function get_title() {
		return esc_html__( 'Profile Header', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-user-circle-o';
	}

	public function get_keywords() {
		return [ 'profile', 'account', 'avatar', 'photo', 'user', 'member', 'welcome' ];
	}

	protected function register_controls() {
		$this->content_section( 'section_profile', esc_html__( 'Profile', 'refraction' ) );
		$this->choose( 'layout', esc_html__( 'Layout', 'refraction' ), [
			'row' => esc_html__( 'Photo beside the name', 'refraction' ),
			'center' => esc_html__( 'Centered', 'refraction' ),
			'cover' => esc_html__( 'With a cover picture', 'refraction' ),
		], 'row' );
		$this->group( 'photo', esc_html__( 'Photo', 'refraction' ) );
		$this->toggle( 'show_photo', esc_html__( 'Show the photo', 'refraction' ) );
		$photo = [ 'condition' => [ 'show_photo' => 'yes' ] ];
		$this->toggle( 'change_photo', esc_html__( 'They can change it', 'refraction' ), 'yes', $photo );
		$this->choose( 'no_photo', esc_html__( 'Without a photo', 'refraction' ), [
			'initials' => esc_html__( 'Their initials', 'refraction' ),
			'avatar' => esc_html__( 'WordPress avatar', 'refraction' ),
		], 'initials', $photo );
		$this->group( 'lines', esc_html__( 'Details under the name', 'refraction' ) );
		$row = new Repeater();
		$row->add_control( 'field', [ 'label' => esc_html__( 'Detail', 'refraction' ), 'type' => Controls_Manager::SELECT, 'default' => 'email', 'options' => Fields::choices() + [ '_since' => esc_html__( 'Date they joined', 'refraction' ), '_text' => esc_html__( 'My own text', 'refraction' ) ] ] );
		$row->add_control( 'before', [ 'label' => esc_html__( 'Text', 'refraction' ), 'type' => Controls_Manager::TEXT, 'label_block' => true, 'description' => esc_html__( 'Before the detail, or your own text.', 'refraction' ) ] );
		$row->add_control( 'icon', [ 'label' => esc_html__( 'Icon', 'refraction' ), 'type' => Controls_Manager::ICONS, 'skin' => 'inline', 'label_block' => false ] );
		$this->add_control( 'lines', [
			'label' => esc_html__( 'Details', 'refraction' ),
			'show_label' => false,
			'type' => Controls_Manager::REPEATER,
			'fields' => $row->get_controls(),
			'title_field' => '{{{ before || ( field.charAt( 0 ).toUpperCase() + field.slice( 1 ).replace( /_/g, " " ) ) }}}',
			'default' => [ [ 'field' => 'email' ], [ 'field' => '_since', 'before' => esc_html__( 'Member since', 'refraction' ) ] ],
		] );
		$this->group( 'buttons', esc_html__( 'Buttons', 'refraction' ) );
		$this->toggle( 'show_btn', esc_html__( 'First button', 'refraction' ), '' );
		$this->toggle( 'show_out', esc_html__( 'Log out button', 'refraction' ) );
		$this->end_section();

		$this->heading_content( '{name}' );
		$this->button_part( 'btn', esc_html__( 'My bookings', 'refraction' ), [ 'label' => esc_html__( 'First Button', 'refraction' ), 'which' => 'content', 'condition' => [ 'show_btn' => 'yes' ] ] );
		$this->action_button( 'lo', esc_html__( 'Log Out Button', 'refraction' ), esc_html__( 'Log out', 'refraction' ), 'content', [ 'show_out' => 'yes' ], [ 'size' => 'sm' ] );
		$this->shared_content();

		$this->style_section( 'section_style_layout', esc_html__( 'Layout', 'refraction' ) );
		$this->size( 'gap', esc_html__( 'Space beside the photo', 'refraction' ), '--rf-pf-gap', 0, 80 );
		$this->size( 'photo_size', esc_html__( 'Photo Size', 'refraction' ), '--rf-pf-photo', 32, 240 );
		$this->size( 'photo_radius', esc_html__( 'Photo Corners', 'refraction' ), '--rf-pf-photo-radius', 0, 120 );
		$this->color( 'photo_back', esc_html__( 'Initials Background', 'refraction' ), [ self::ROOT => '--rf-pf-photo-back: {{VALUE}};' ] );
		$this->color( 'photo_ink', esc_html__( 'Initials Color', 'refraction' ), [ self::ROOT => '--rf-pf-photo-ink: {{VALUE}};' ] );
		$this->type_style( 'line', esc_html__( 'Details', 'refraction' ), self::ROOT . ' .rf-pf-lines' );
		$this->end_section();

		$this->style_section( 'section_style_cover', esc_html__( 'Cover Picture', 'refraction' ), [ 'layout' => 'cover' ] );
		$this->add_group_control( Group_Control_Background::get_type(), [ 'name' => 'cover', 'types' => [ 'classic', 'gradient' ], 'selector' => self::ROOT . ' .rf-pf-cover' ] );
		$this->size( 'cover_height', esc_html__( 'Height', 'refraction' ), '--rf-pf-cover', 60, 480 );
		$this->size( 'cover_radius', esc_html__( 'Corners', 'refraction' ), '--rf-pf-cover-radius', 0, 60 );
		$this->end_section();

		$this->heading_style();
		$this->button_part( 'btn', '', [ 'label' => esc_html__( 'First Button', 'refraction' ), 'which' => 'style', 'condition' => [ 'show_btn' => 'yes' ] ] );
		$this->action_button( 'lo', esc_html__( 'Log Out Button', 'refraction' ), '', 'style', [ 'show_out' => 'yes' ], [], true );
		$this->shared_style();
	}

	private function lines( \WP_User $user, array $rows ): string {
		$html = '';

		foreach ( $rows as $row ) {
			$key = (string) ( $row['field'] ?? '' );
			$text = trim( (string) ( $row['before'] ?? '' ) );
			$detail = '';

			if ( '_since' === $key ) {
				$detail = esc_html( date_i18n( get_option( 'date_format' ), strtotime( $user->user_registered . ' UTC' ) + (int) ( (float) get_option( 'gmt_offset' ) * HOUR_IN_SECONDS ) ) );
			} elseif ( '_text' !== $key ) {
				$field = Fields::get( $key );

				// A detail they have not given yet leaves no empty line.
				if ( ! $field || ! Fields::is_filled( $user, $key ) ) {
					continue;
				}

				$detail = '<span data-rf-pf-field="' . esc_attr( $key ) . '">' . View::value( $user, $field ) . '</span>';
			}

			if ( '' === $text . $detail ) {
				continue;
			}

			$html .= '<li>' . ( empty( $row['icon']['value'] ) ? '' : '<span class="rf-pf-lines__icon">' . Icons_Manager::try_get_icon_html( $row['icon'], [ 'aria-hidden' => 'true' ] ) . '</span>' ) . '<span>' . trim( esc_html( $text ) . ' ' . $detail ) . '</span></li>';
		}

		return '' !== $html ? '<ul class="rf-pf-lines">' . $html . '</ul>' : '';
	}

	protected function body( \WP_User $user, array $settings, bool $editor ): string {
		$photo = '';

		if ( 'yes' === $settings['show_photo'] ) {
			$photo = View::photo( $user, (string) $settings['no_photo'] );

			if ( 'yes' === $settings['change_photo'] ) {
				$photo = '<div class="rf-pf-change">' . $photo
					. '<button type="button" class="rf-pf-change__button" data-rf-pf-pick>' . View::icon( 'camera' ) . '<span class="rf-pf-sr">' . esc_html__( 'Change your photo', 'refraction' ) . '</span></button>'
					. '<input type="file" accept="' . esc_attr( implode( ',', array_keys( Photo::TYPES ) ) ) . '" hidden></div>';
			}
		}

		$buttons = 'yes' === $settings['show_btn'] ? Part_Render::html( $this, 'button', 'btn', $settings ) : '';
		$buttons .= 'yes' === $settings['show_out'] ? Part_Render::html( $this, 'button', 'lo', $settings, [ 'link' => [ 'url' => wp_logout_url( home_url( '/' ) ) ] ], [ 'rf-pf-quiet' ] ) : '';
		$remove = '' !== $photo && 'yes' === $settings['change_photo'] ? '<button type="button" class="rf-pf-link" data-rf-pf-unpick' . ( Photo::has( $user->ID ) ? '' : ' hidden' ) . '>' . esc_html__( 'Remove photo', 'refraction' ) . '</button>' : '';

		return ( 'cover' === $settings['layout'] ? '<div class="rf-pf-cover"></div>' : '' )
			. '<div class="rf-pf-head is-' . esc_attr( $settings['layout'] ) . '">' . $photo
			. '<div class="rf-pf-head__text">' . $this->title( $settings, $user ) . $this->lines( $user, (array) $settings['lines'] ) . $remove . self::status() . '</div>'
			. ( '' !== $buttons ? '<div class="rf-pf-buttons">' . $buttons . '</div>' : '' ) . '</div>';
	}
}

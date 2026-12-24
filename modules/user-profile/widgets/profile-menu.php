<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Controls_Manager;
use Refraction\Icons_Manager;
use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Modules\UserProfile\Base\Profile_Widget;
use Refraction\Modules\UserProfile\Classes\Fields;
use Refraction\Modules\UserProfile\Classes\View;
use Refraction\Repeater;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Account Menu: the person's photo and name with a menu of account links, for a site's header or beside a profile; a visitor who is not signed in gets a sign-in button. */
class Profile_Menu extends Profile_Widget {

	public function get_name() {
		return 'refraction-profile-menu';
	}

	public function get_title() {
		return esc_html__( 'Account Menu', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-lock-user';
	}

	public function get_keywords() {
		return [ 'account', 'menu', 'login', 'logout', 'sign in', 'header', 'dropdown', 'profile' ];
	}

	protected function register_controls() {
		$this->content_section( 'section_menu', esc_html__( 'Menu', 'refraction' ) );
		$this->choose( 'look', esc_html__( 'Layout', 'refraction' ), [
			'drop' => esc_html__( 'Opens under the name', 'refraction' ),
			'side' => esc_html__( 'List, for the side of a page', 'refraction' ),
			'row' => esc_html__( 'Row', 'refraction' ),
		], 'drop' );
		$drop = [ 'condition' => [ 'look' => 'drop' ] ];
		$this->toggle( 'show_photo', esc_html__( 'Photo', 'refraction' ), 'yes', $drop );
		$this->words( 'greeting', esc_html__( 'Name', 'refraction' ), '{first_name}', [ 'description' => self::token_help() ] + $drop );
		$this->toggle( 'name_phone', esc_html__( 'Name on phones', 'refraction' ), '', $drop );
		$this->toggle( 'preview_open', esc_html__( 'Open in Edit Mode', 'refraction' ), '', $drop );
		$row = new Repeater();
		$row->add_control( 'text', [ 'label' => esc_html__( 'Text', 'refraction' ), 'type' => Controls_Manager::TEXT, 'label_block' => true, 'default' => esc_html__( 'My link', 'refraction' ) ] );
		$row->add_control( 'link', [ 'label' => esc_html__( 'Link', 'refraction' ), 'type' => Controls_Manager::URL ] );
		$row->add_control( 'icon', [ 'label' => esc_html__( 'Icon', 'refraction' ), 'type' => Controls_Manager::ICONS, 'skin' => 'inline', 'label_block' => false ] );
		$this->add_control( 'links', [
			'label' => esc_html__( 'Links', 'refraction' ),
			'type' => Controls_Manager::REPEATER,
			'fields' => $row->get_controls(),
			'title_field' => '{{{ text }}}',
			'separator' => 'before',
			'default' => [
				[ 'text' => esc_html__( 'My profile', 'refraction' ), 'link' => [ 'url' => '#' ] ],
				[ 'text' => esc_html__( 'My bookings', 'refraction' ), 'link' => [ 'url' => '#' ] ],
				[ 'text' => esc_html__( 'Security', 'refraction' ), 'link' => [ 'url' => '#' ] ],
			],
		] );
		$this->words( 'logout', esc_html__( 'Log out text', 'refraction' ), esc_html__( 'Log out', 'refraction' ), [ 'description' => esc_html__( 'Empty: no log out link.', 'refraction' ) ] );
		$this->end_section();

		$this->content_section( 'section_out', esc_html__( 'Not Signed In', 'refraction' ) );
		$this->toggle( 'out_btn', esc_html__( 'Sign-in button', 'refraction' ) );
		$this->add_control( 'out_link', [
			'label' => esc_html__( 'Sign-in page', 'refraction' ),
			'type' => Controls_Manager::URL,
			'options' => false,
			'description' => esc_html__( 'Empty: WordPress\'s sign-in screen, which brings them back here.', 'refraction' ),
			'condition' => [ 'out_btn' => 'yes' ],
		] );
		$this->words( 'register', esc_html__( 'Link to make an account', 'refraction' ), '', [ 'placeholder' => esc_html__( 'Create an account', 'refraction' ), 'description' => esc_html__( 'Empty: no link.', 'refraction' ) ] );
		$this->add_control( 'register_link', [ 'label' => esc_html__( 'Its page', 'refraction' ), 'type' => Controls_Manager::URL, 'options' => false, 'condition' => [ 'register!' => '' ] ] );
		$this->toggle( 'out_preview', esc_html__( 'Show it in Edit Mode', 'refraction' ), '' );
		$this->end_section();
		$out = [ 'out_btn' => 'yes' ];
		$this->action_button( 'si', esc_html__( 'Sign-in Button', 'refraction' ), esc_html__( 'Sign in', 'refraction' ), 'content', $out, [ 'size' => 'sm' ] );

		$this->style_section( 'section_style_layout', esc_html__( 'Menu', 'refraction' ) );
		$this->add_responsive_control( 'align', [
			'label' => esc_html__( 'Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-text-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-text-align-center' ],
				'end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-text-align-right' ],
			],
			'selectors' => [ self::ROOT => '--rf-pf-align: {{VALUE}};' ],
			'condition' => [ 'look!' => 'side' ],
		] );
		$this->size( 'photo_size', esc_html__( 'Photo Size', 'refraction' ), '--rf-pf-photo', 24, 80, $drop );
		$this->size( 'photo_radius', esc_html__( 'Photo Corners', 'refraction' ), '--rf-pf-photo-radius', 0, 40, $drop );
		$this->color( 'photo_back', esc_html__( 'Initials Background', 'refraction' ), [ self::ROOT => '--rf-pf-photo-back: {{VALUE}};' ], $drop );
		$this->color( 'photo_ink', esc_html__( 'Initials Color', 'refraction' ), [ self::ROOT => '--rf-pf-photo-ink: {{VALUE}};' ], $drop );
		$this->type_style( 'name', esc_html__( 'Name', 'refraction' ), self::ROOT . ' .rf-pf-menu__button', [ 'look' => 'drop' ] );
		$this->type_style( 'item', esc_html__( 'Links', 'refraction' ), self::ROOT . ' .rf-pf-menu__list a' );
		$this->color( 'item_hover', esc_html__( 'Hover Color', 'refraction' ), [ self::ROOT . ' .rf-pf-menu__list a:is(:hover, :focus-visible, [aria-current])' => 'color: {{VALUE}};' ] );
		$this->color( 'item_hover_back', esc_html__( 'Hover Background', 'refraction' ), [ self::ROOT => '--rf-pf-hover: {{VALUE}};' ] );
		$this->group( 'panel', esc_html__( 'The box that opens', 'refraction' ), [ 'look' => 'drop' ] );
		$this->color( 'panel_back', esc_html__( 'Background Color', 'refraction' ), [ self::ROOT => '--rf-pf-panel: {{VALUE}};' ], $drop );
		$this->size( 'panel_width', esc_html__( 'Width', 'refraction' ), '--rf-pf-panel-width', 160, 420, $drop );
		$this->size( 'panel_radius', esc_html__( 'Corners', 'refraction' ), '--rf-pf-panel-radius', 0, 32, $drop );
		$this->end_section();
		$this->action_button( 'si', esc_html__( 'Sign-in Button', 'refraction' ), '', 'style', $out );
		$this->shared_style();
	}

	protected function signed_out( array $settings ): string {
		$html = 'yes' === $settings['out_btn'] ? Part_Render::html( $this, 'button', 'si', $settings, [ 'link' => [ 'url' => self::sign_in_url( $settings ) ] ] ) : '';

		if ( '' !== $settings['register'] ) {
			$url = trim( (string) ( $settings['register_link']['url'] ?? '' ) );
			$html .= '<a class="rf-pf-menu__register" href="' . esc_url( '' !== $url ? $url : wp_registration_url() ) . '">' . esc_html( $settings['register'] ) . '</a>';
		}

		return '' !== $html ? '<div class="rf-pf-menu is-out">' . $html . '</div>' : '';
	}

	protected function body( \WP_User $user, array $settings, bool $editor ): string {
		$items = '';
		$here = untrailingslashit( strtok( (string) set_url_scheme( home_url( add_query_arg( [] ) ) ), '?#' ) );

		foreach ( (array) $settings['links'] as $i => $row ) {
			$text = trim( (string) ( $row['text'] ?? '' ) );
			$url = (string) ( $row['link']['url'] ?? '' );

			if ( '' === $text || '' === $url ) {
				continue;
			}

			$this->add_link_attributes( 'link' . $i, $row['link'] );

			if ( '#' !== $url[0] && untrailingslashit( strtok( $url, '?#' ) ) === $here ) {
				$this->add_render_attribute( 'link' . $i, 'aria-current', 'page' );
			}

			$items .= '<li><a ' . $this->get_render_attribute_string( 'link' . $i ) . '>' . ( empty( $row['icon']['value'] ) ? '' : '<span class="rf-pf-menu__icon">' . Icons_Manager::try_get_icon_html( $row['icon'], [ 'aria-hidden' => 'true' ] ) . '</span>' ) . '<span>' . esc_html( $text ) . '</span></a></li>';
		}

		if ( '' !== $settings['logout'] ) {
			$items .= '<li class="rf-pf-menu__out"><a href="' . esc_url( wp_logout_url( home_url( '/' ) ) ) . '"><span>' . esc_html( $settings['logout'] ) . '</span></a></li>';
		}

		$label = esc_attr__( 'Account', 'refraction' );

		if ( 'drop' !== $settings['look'] ) {
			return '<nav class="rf-pf-menu is-' . esc_attr( $settings['look'] ) . '" aria-label="' . $label . '"><ul class="rf-pf-menu__list">' . $items . '</ul></nav>';
		}

		$id = 'rf-pf-menu-' . $this->get_id();
		$open = $editor && 'yes' === $settings['preview_open'];
		$name = View::fill( esc_html( $settings['greeting'] ), Fields::tokens( $user ) );

		return '<nav class="rf-pf-menu is-drop' . ( 'yes' === $settings['name_phone'] ? '' : ' is-short' ) . '" aria-label="' . $label . '">'
			. '<button type="button" class="rf-pf-menu__button" aria-expanded="' . ( $open ? 'true' : 'false' ) . '" aria-controls="' . esc_attr( $id ) . '"><span class="rf-pf-sr">' . esc_html__( 'Account menu', 'refraction' ) . '</span>'
			. ( 'yes' === $settings['show_photo'] ? View::photo( $user ) : '' ) . ( '' !== $name ? '<span class="rf-pf-menu__name">' . $name . '</span>' : '' ) . View::icon( 'chevron' ) . '</button>'
			. '<ul class="rf-pf-menu__list" id="' . esc_attr( $id ) . '"' . ( $open ? '' : ' hidden' ) . '>' . $items . '</ul></nav>';
	}
}

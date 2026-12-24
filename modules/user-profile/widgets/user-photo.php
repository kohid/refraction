<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Background;
use Refraction\Group_Control_Css_Filter;
use Refraction\Modules\UserProfile\Base\Profile_Widget;
use Refraction\Modules\UserProfile\Classes\Photo;
use Refraction\Modules\UserProfile\Classes\View;
use Refraction\Modules\UserProfile\Module;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Photo: the person's photo in a shape, with a ring, and a way to change it. */
class User_Photo extends Profile_Widget {

	public function get_name() {
		return 'refraction-user-photo';
	}

	public function get_title() {
		return esc_html__( 'User Photo', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-user-circle-o';
	}

	public function get_categories() {
		return [ Module::DETAILS ];
	}

	public function get_keywords() {
		return [ 'user', 'profile', 'avatar', 'photo', 'picture', 'member' ];
	}

	protected function kind(): string {
		return 'info';
	}

	protected function register_controls() {
		$this->content_section( 'section_info', $this->get_title() );
		$this->choose( 'change', esc_html__( 'Changing it', 'refraction' ), [
			'corner' => esc_html__( 'A camera at the corner', 'refraction' ),
			'over' => esc_html__( 'A strip on the photo', 'refraction' ),
			'under' => esc_html__( 'Words under it', 'refraction' ),
			'never' => esc_html__( 'They can not change it', 'refraction' ),
		], 'corner', [ 'label_block' => true ] );
		$this->words( 'change_text', esc_html__( 'Text', 'refraction' ), esc_html__( 'Change photo', 'refraction' ), [ 'condition' => [ 'change' => [ 'over', 'under' ] ] ] );
		$this->toggle( 'remove', esc_html__( 'Remove photo', 'refraction' ), '', [ 'condition' => [ 'change!' => 'never' ] ] );
		$this->choose( 'no_photo', esc_html__( 'Without a photo', 'refraction' ), [
			'initials' => esc_html__( 'Their initials', 'refraction' ),
			'avatar' => esc_html__( 'WordPress avatar', 'refraction' ),
		], 'initials' );
		$this->add_control( 'link', [ 'label' => esc_html__( 'Link', 'refraction' ), 'type' => Controls_Manager::URL, 'options' => false, 'condition' => [ 'change' => 'never' ] ] );
		$this->end_section();
		$this->shared_content( 'nothing' );

		$this->style_section( 'section_style_photo', esc_html__( 'Photo', 'refraction' ) );
		$this->choose( 'shape', esc_html__( 'Shape', 'refraction' ), [
			'circle' => esc_html__( 'Circle', 'refraction' ),
			'rounded' => esc_html__( 'Rounded square', 'refraction' ),
			'square' => esc_html__( 'Square', 'refraction' ),
			'arch' => esc_html__( 'Arch', 'refraction' ),
			'leaf' => esc_html__( 'Leaf', 'refraction' ),
			'blob' => esc_html__( 'Blob', 'refraction' ),
			'hexagon' => esc_html__( 'Hexagon', 'refraction' ),
			'diamond' => esc_html__( 'Diamond', 'refraction' ),
		], 'circle' );
		$this->size( 'photo_size', esc_html__( 'Size', 'refraction' ), '--rf-pf-photo', 32, 480, [ 'mobile_default' => [ 'unit' => 'px', 'size' => '' ] ] );
		$this->add_responsive_control( 'align', [
			'label' => esc_html__( 'Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-align-start-h' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-align-center-h' ],
				'end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-align-end-h' ],
			],
			'selectors' => [ self::ROOT => '--rf-uf-align: {{VALUE}};' ],
		] );
		$this->add_group_control( Group_Control_Css_Filter::get_type(), [ 'name' => 'photo_filter', 'selector' => self::ROOT . ' .rf-pf-photo img' ] );
		$this->group( 'ring', esc_html__( 'Ring', 'refraction' ) );
		$this->size( 'ring', esc_html__( 'Width', 'refraction' ), '--rf-up-ring', 0, 24 );
		$this->size( 'ring_gap', esc_html__( 'Space inside the ring', 'refraction' ), '--rf-up-gap', 0, 24 );
		$this->add_group_control( Group_Control_Background::get_type(), [ 'name' => 'ring_back', 'types' => [ 'classic', 'gradient' ], 'exclude' => [ 'image' ], 'selector' => self::ROOT . ' .rf-up__frame' ] );
		$this->color( 'ring_inner', esc_html__( 'Color inside the ring', 'refraction' ), [ self::ROOT => '--rf-up-inner: {{VALUE}};' ] );
		$this->group( 'initials', esc_html__( 'Initials', 'refraction' ) );
		$this->color( 'photo_back', esc_html__( 'Background Color', 'refraction' ), [ self::ROOT => '--rf-pf-photo-back: {{VALUE}};' ] );
		$this->color( 'photo_ink', esc_html__( 'Text Color', 'refraction' ), [ self::ROOT => '--rf-pf-photo-ink: {{VALUE}};' ] );
		$this->group( 'change', esc_html__( 'Change Button', 'refraction' ), [ 'change!' => 'never' ] );
		$this->color( 'change_back', esc_html__( 'Background Color', 'refraction' ), [ self::ROOT => '--rf-up-button: {{VALUE}};' ], [ 'condition' => [ 'change' => [ 'corner', 'over' ] ] ] );
		$this->color( 'change_ink', esc_html__( 'Color', 'refraction' ), [ self::ROOT => '--rf-up-button-ink: {{VALUE}};' ], [ 'condition' => [ 'change!' => 'never' ] ] );
		$this->end_section();
		$this->shared_style();
	}

	protected function body( \WP_User $user, array $settings, bool $editor ): string {
		$change = (string) $settings['change'];
		$photo = '<div class="rf-up__frame"><div class="rf-up__inner">' . View::photo( $user, (string) $settings['no_photo'] ) . '</div></div>';
		$url = 'never' === $change ? (string) ( $settings['link']['url'] ?? '' ) : '';
		$text = trim( (string) ( $settings['change_text'] ?? '' ) );
		$text = '' !== $text ? $text : __( 'Change photo', 'refraction' );

		if ( '' !== $url ) {
			/* translators: %s: a person's name. */
			$photo = '<a href="' . esc_url( $url ) . '" aria-label="' . esc_attr( sprintf( __( 'Photo of %s', 'refraction' ), $user->display_name ) ) . '">' . $photo . '</a>';
		}

		if ( 'corner' === $change ) {
			$photo .= '<button type="button" class="rf-pf-change__button" data-rf-pf-pick="photo">' . View::icon( 'camera' ) . '<span class="rf-pf-sr">' . esc_html__( 'Change your photo', 'refraction' ) . '</span></button>';
		} elseif ( 'over' === $change ) {
			$photo .= '<button type="button" class="rf-up__over" data-rf-pf-pick="photo"><span>' . esc_html( $text ) . '</span></button>';
		}

		$links = ( 'under' === $change ? '<button type="button" class="rf-pf-link" data-rf-pf-pick="photo">' . esc_html( $text ) . '</button>' : '' )
			. ( 'never' !== $change && 'yes' === $settings['remove'] ? '<button type="button" class="rf-pf-link" data-rf-pf-unpick="photo"' . ( Photo::has( $user->ID ) ? '' : ' hidden' ) . '>' . esc_html__( 'Remove photo', 'refraction' ) . '</button>' : '' );

		return '<div class="rf-up is-' . esc_attr( $settings['shape'] ) . '"><div class="rf-pf-change">' . $photo . '</div>' . ( '' !== $links ? '<div class="rf-up__links">' . $links . '</div>' : '' ) . '</div>'
			. ( 'never' !== $change ? '<input type="file" data-op="photo" accept="' . esc_attr( implode( ',', array_keys( Photo::TYPES ) ) ) . '" hidden>' : '' ) . self::status();
	}
}

<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Background;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Modules\UserProfile\Base\Profile_Widget;
use Refraction\Modules\UserProfile\Classes\Barcode;
use Refraction\Modules\UserProfile\Classes\Fields;
use Refraction\Modules\UserProfile\Classes\Info;
use Refraction\Modules\UserProfile\Classes\View;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Member Card: a card with the person's name, member number and plan, and a barcode of the number to scan at the desk. */
class Profile_Card extends Profile_Widget {

	public function get_name() {
		return 'refraction-profile-card';
	}

	public function get_title() {
		return esc_html__( 'Member Card', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-barcode';
	}

	public function get_keywords() {
		return [ 'membership', 'member', 'card', 'loyalty', 'barcode', 'gym', 'club', 'library', 'profile' ];
	}

	protected function register_controls() {
		$this->content_section( 'section_card', esc_html__( 'Card', 'refraction' ) );
		$this->add_control( 'logo', [ 'label' => esc_html__( 'Logo', 'refraction' ), 'type' => Controls_Manager::MEDIA, 'dynamic' => [ 'active' => true ] ] );
		$this->words( 'brand', esc_html__( 'Business name', 'refraction' ), '', [ 'placeholder' => get_bloginfo( 'name' ), 'description' => esc_html__( 'Empty: the site\'s name. With a logo, it is what the logo is called for people who can not see it.', 'refraction' ) ] );
		$this->toggle( 'show_photo', esc_html__( 'Photo', 'refraction' ), '' );
		$this->group( 'number', esc_html__( 'Member number', 'refraction' ) );
		$this->choose( 'number_from', esc_html__( 'Number', 'refraction' ), [ '_id' => esc_html__( 'Made from the account', 'refraction' ) ] + Fields::choices(), '_id', [ 'description' => esc_html__( 'Have your own numbers? Add a field only your team can change to Profile Details, and choose it here.', 'refraction' ) ] );
		$made = [ 'condition' => [ 'number_from' => '_id' ] ];
		$this->words( 'prefix', esc_html__( 'Starts with', 'refraction' ), 'M-', [ 'label_block' => false ] + $made );
		$this->add_control( 'digits', [ 'label' => esc_html__( 'Digits', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 1, 'max' => 12, 'default' => 6 ] + $made );
		$this->toggle( 'show_code', esc_html__( 'Barcode', 'refraction' ), 'yes', [ 'description' => esc_html__( 'Code 128, which shop and gym scanners read.', 'refraction' ) ] );
		$this->group( 'more', esc_html__( 'More on the card', 'refraction' ) );
		$this->choose( 'plan', esc_html__( 'Plan or level', 'refraction' ), [ '' => esc_html__( 'None', 'refraction' ) ] + Fields::choices(), '' );
		$this->toggle( 'show_since', esc_html__( 'Member since', 'refraction' ) );
		$this->end_section();
		$this->shared_content();

		$card = self::ROOT . ' .rf-pf-card';
		$this->style_section( 'section_style_card', esc_html__( 'Card', 'refraction' ) );
		$this->add_group_control( Group_Control_Background::get_type(), [ 'name' => 'card', 'types' => [ 'classic', 'gradient' ], 'selector' => $card ] );
		$this->color( 'card_ink', esc_html__( 'Text Color', 'refraction' ), [ $card => 'color: {{VALUE}};' ] );
		$this->size( 'card_width', esc_html__( 'Largest Width', 'refraction' ), '--rf-pf-card-width', 240, 640 );
		$this->size( 'card_radius', esc_html__( 'Corners', 'refraction' ), '--rf-pf-card-radius', 0, 40 );
		$this->size( 'logo_height', esc_html__( 'Logo Height', 'refraction' ), '--rf-pf-logo', 16, 100 );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'card_shadow', 'selector' => $card ] );
		$this->type_style( 'card_name', esc_html__( 'Name', 'refraction' ), $card . ' .rf-pf-card__name' );
		$this->type_style( 'card_number', esc_html__( 'Number', 'refraction' ), $card . ' .rf-pf-card__number' );
		$this->end_section();
		$this->shared_style();
	}

	protected function body( \WP_User $user, array $settings, bool $editor ): string {
		$own = '_id' === $settings['number_from'];
		$answer = static function ( string $key ) use ( $user ): string {
			$field = Fields::get( $key );

			return $field && Fields::is_filled( $user, $key ) ? Fields::text( $field, Fields::value( $user, $field ) ) : '';
		};
		$number = $own ? Info::member_number( $user, (string) $settings['prefix'], (int) $settings['digits'] ) : $answer( (string) $settings['number_from'] );
		$plan = '' !== $settings['plan'] ? $answer( (string) $settings['plan'] ) : '';
		$brand = '' !== $settings['brand'] ? $settings['brand'] : get_bloginfo( 'name' );
		$logo = (string) ( $settings['logo']['url'] ?? '' );

		return '<div class="rf-pf-card"><div class="rf-pf-card__top">'
			. ( '' !== $logo ? '<img class="rf-pf-card__logo" src="' . esc_url( $logo ) . '" alt="' . esc_attr( $brand ) . '">' : '<span class="rf-pf-card__brand">' . esc_html( $brand ) . '</span>' )
			. ( '' !== $plan ? '<span class="rf-pf-card__plan">' . esc_html( $plan ) . '</span>' : '' ) . '</div>'
			. '<div class="rf-pf-card__who">' . ( 'yes' === $settings['show_photo'] ? View::photo( $user ) : '' ) . '<div><p class="rf-pf-card__name">' . View::fill( '{name}', Fields::tokens( $user ) ) . '</p>'
			/* translators: %s: month and year. */
			. ( 'yes' === $settings['show_since'] ? '<p class="rf-pf-card__since">' . esc_html( sprintf( __( 'Member since %s', 'refraction' ), date_i18n( 'F Y', strtotime( $user->user_registered . ' UTC' ) ) ) ) . '</p>' : '' ) . '</div></div>'
			. '<div class="rf-pf-card__foot">' . ( 'yes' === $settings['show_code'] ? Barcode::svg( $number ) : '' )
			. '<p class="rf-pf-card__number">' . ( '' !== $number ? '<span class="rf-pf-sr">' . esc_html__( 'Member number', 'refraction' ) . ' </span>' . esc_html( $number ) : esc_html__( 'Your number is on its way', 'refraction' ) ) . '</p></div></div>';
	}
}

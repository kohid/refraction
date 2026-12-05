<?php
namespace Refraction\Modules\FormBuilder\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Typography;
use Refraction\Modules\FormBuilder\Base\Field_Widget;
use Refraction\Modules\FormBuilder\Classes\Account;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The Form Builder "account" field as an editor widget (0.165.0): Guest Booking, Create an account or Sign in, as tabs
 * above the booking's own Back and Submit buttons. Creating an account takes a password and its confirmation (the email
 * and name come from the form's Email and Name fields); signing in takes the password of the account with that email.
 * See Classes\Account; the passwords are never saved with the answers.
 */
class Field_Account extends Field_Widget {

	protected function field_type(): string {
		return 'account';
	}

	public function get_icon() {
		return 'rficon-lock-user';
	}

	public function get_keywords() {
		return [ 'form', 'field', 'account', 'register', 'registration', 'sign in', 'login', 'log in', 'password', 'guest', 'user' ];
	}

	protected function features(): array {
		return [ 'input' ];
	}

	/** The tabs: value => name. */
	private static function tab_names(): array {
		return [
			'guest' => esc_html__( 'Guest Booking', 'refraction' ),
			'register' => esc_html__( 'Create an account', 'refraction' ),
			'signin' => esc_html__( 'Sign in', 'refraction' ),
		];
	}

	protected function register_extra_controls(): void {
		$this->add_control( 'account_heading', [ 'label' => esc_html__( 'Ways to book', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_control( 'account_tabs', [
			'label' => esc_html__( 'Tabs', 'refraction' ),
			'type' => Controls_Manager::SELECT2,
			'multiple' => true,
			'label_block' => true,
			'default' => Account::TABS,
			'options' => self::tab_names(),
			'description' => esc_html__( 'Create an account makes a WordPress user (the site\'s role for new users, never one that can edit) with the form\'s email, name and the password chosen; Sign in signs in the account with the form\'s email. The record keeps only which one was chosen, never a password.', 'refraction' ),
		] );
		$this->add_control( 'account_first', [ 'label' => esc_html__( 'Open first', 'refraction' ), 'type' => Controls_Manager::SELECT, 'default' => 'guest', 'options' => self::tab_names() ] );
		$this->add_control( 'account_preview', [
			'label' => esc_html__( 'Show in the editor', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [ '' => esc_html__( 'The tab that opens first', 'refraction' ) ] + self::tab_names() + [ 'member' => esc_html__( 'A visitor signed in already', 'refraction' ) ],
			'description' => esc_html__( 'Editor only: which tab shows while you style it.', 'refraction' ),
		] );
		$this->add_control( 'account_email', [
			'label' => esc_html__( 'Email field key', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => 'email',
			'description' => esc_html__( 'The Email field the account is for. Empty: the form\'s first Email field.', 'refraction' ),
		] );
		$this->add_control( 'account_min', [ 'label' => esc_html__( 'Shortest password', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 6, 'max' => 64, 'default' => 8 ] );

		$this->add_control( 'account_words_heading', [ 'label' => esc_html__( 'Texts', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$words = [
			'guest' => esc_html__( 'Guest tab', 'refraction' ),
			'register' => esc_html__( 'Create an account tab', 'refraction' ),
			'signin' => esc_html__( 'Sign in tab', 'refraction' ),
			'pass' => esc_html__( 'Password label', 'refraction' ),
			'pass2' => esc_html__( 'Confirm password label', 'refraction' ),
			'signin_pass' => esc_html__( 'Sign in password label', 'refraction' ),
			'forgot' => esc_html__( 'Forgotten password link', 'refraction' ),
			'member' => esc_html__( 'Signed in already', 'refraction' ),
		];
		$defaults = Account::words();

		foreach ( $words as $key => $label ) {
			$this->add_control( 'account_w_' . $key, [
				'label' => $label,
				'type' => 'member' === $key ? Controls_Manager::TEXTAREA : Controls_Manager::TEXT,
				'default' => $defaults[ $key ],
				'label_block' => 'member' === $key,
				'description' => 'member' === $key ? esc_html__( '{name} is the visitor\'s name.', 'refraction' ) : '',
			] );
		}

		foreach ( self::tab_names() as $tab => $name ) {
			$this->add_control( 'account_t_' . $tab, [
				/* translators: %s: a tab's name. */
				'label' => sprintf( esc_html__( 'Text under %s', 'refraction' ), $name ),
				'type' => Controls_Manager::TEXTAREA,
				'rows' => 2,
				'default' => 'guest' === $tab ? esc_html__( 'Book now without an account.', 'refraction' ) : '',
			] );
		}
	}

	protected function register_style_controls(): void {
		parent::register_style_controls();

		$bar = '{{WRAPPER}} .rfb-account-tabs';
		$tab = '{{WRAPPER}} .rfb-account-tab';
		$var = static function ( string $name, string $value = '{{VALUE}}' ): array {
			return [ '{{WRAPPER}}' => $name . ': ' . $value . ';' ];
		};

		$this->start_controls_section( 'section_style_account_tabs', [ 'label' => esc_html__( 'Account tabs', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_responsive_control( 'account_tabs_stack', [
			'label' => esc_html__( 'Tabs', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'row' => [ 'title' => esc_html__( 'Side by side', 'refraction' ), 'icon' => 'rficon-ellipsis-h' ],
				'column' => [ 'title' => esc_html__( 'One under another', 'refraction' ), 'icon' => 'rficon-ellipsis-v' ],
			],
			'selectors' => [ $bar => 'flex-direction: {{VALUE}};' ],
		] );
		$this->add_control( 'account_bar_bg', [ 'label' => esc_html__( 'Bar background', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-acct-bar' ) ] );
		$this->add_responsive_control( 'account_bar_pad', [ 'label' => esc_html__( 'Space inside the bar', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 24 ] ], 'selectors' => $var( '--rfb-acct-bar-pad', '{{SIZE}}px' ) ] );
		$this->add_responsive_control( 'account_bar_radius', [ 'label' => esc_html__( 'Bar corners', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ], 'selectors' => $var( '--rfb-acct-bar-radius', '{{SIZE}}px' ) ] );
		$this->add_responsive_control( 'account_tab_gap', [ 'label' => esc_html__( 'Space between tabs', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 24 ] ], 'selectors' => $var( '--rfb-acct-gap', '{{SIZE}}px' ) ] );
		$this->add_responsive_control( 'account_tab_height', [ 'label' => esc_html__( 'Tab height', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 28, 'max' => 90 ] ], 'selectors' => $var( '--rfb-acct-tab-h', '{{SIZE}}px' ) ] );
		$this->add_responsive_control( 'account_tab_radius', [ 'label' => esc_html__( 'Tab corners', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ], 'selectors' => $var( '--rfb-acct-tab-radius', '{{SIZE}}px' ) ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'account_tab_type', 'selector' => $tab ] );

		$this->start_controls_tabs( 'account_tab_states' );
		foreach ( [ 'normal' => esc_html__( 'Normal', 'refraction' ), 'hover' => esc_html__( 'Hover', 'refraction' ), 'active' => esc_html__( 'Chosen', 'refraction' ) ] as $state => $name ) {
			$this->start_controls_tab( 'account_tab_' . $state, [ 'label' => $name ] );
			$this->add_control( 'account_tab_color_' . $state, [ 'label' => esc_html__( 'Tab text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-acct-' . $state . '-color' ) ] );
			$this->add_control( 'account_tab_bg_' . $state, [ 'label' => esc_html__( 'Tab background', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-acct-' . $state . '-bg' ) ] );
			$this->end_controls_tab();
		}
		$this->end_controls_tabs();
		$this->end_controls_section();

		$this->start_controls_section( 'section_style_account_panel', [ 'label' => esc_html__( 'Account boxes', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_responsive_control( 'account_panel_space', [ 'label' => esc_html__( 'Space under the tabs', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ], 'selectors' => $var( '--rfb-acct-space', '{{SIZE}}px' ) ] );
		$this->add_responsive_control( 'account_columns', [
			'label' => esc_html__( 'Password boxes', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [ '2' => esc_html__( 'Side by side', 'refraction' ), '1' => esc_html__( 'One under another', 'refraction' ) ],
			'default' => '2',
			'tablet_default' => '2',
			'mobile_default' => '1',
			'selectors' => $var( '--rfb-acct-cols' ),
		] );
		$this->add_responsive_control( 'account_box_gap', [ 'label' => esc_html__( 'Space between boxes', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ], 'selectors' => $var( '--rfb-acct-box-gap', '{{SIZE}}px' ) ] );
		$this->add_control( 'account_label_color', [ 'label' => esc_html__( 'Box label color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rfb-account-box .rfb-label' => 'color: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'account_label_type', 'selector' => '{{WRAPPER}} .rfb-account-box .rfb-label' ] );
		$this->add_control( 'account_text_color', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'separator' => 'before', 'selectors' => [ '{{WRAPPER}} .rfb-account-text, {{WRAPPER}} .rfb-account-member' => 'color: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'account_text_type', 'selector' => '{{WRAPPER}} .rfb-account-text, {{WRAPPER}} .rfb-account-member' ] );
		$this->add_control( 'account_link_color', [ 'label' => esc_html__( 'Forgotten password link color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rfb-account-forgot' => 'color: {{VALUE}};' ] ] );
		$this->add_control( 'account_boxes_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'The password boxes take the Input settings above (height, text, colors, border).', 'refraction' ),
			'content_classes' => 'elementor-descriptor',
		] );
		$this->end_controls_section();
	}

	public function raw_field(): array {
		$s = $this->get_settings_for_display();
		$words = [];
		$texts = [];

		foreach ( array_keys( Account::words() ) as $key ) {
			$words[ $key ] = (string) ( $s[ 'account_w_' . $key ] ?? '' );
		}

		foreach ( Account::TABS as $tab ) {
			$texts[ $tab ] = (string) ( $s[ 'account_t_' . $tab ] ?? '' );
		}

		return [
			'account' => [
				'tabs' => (array) ( $s['account_tabs'] ?? Account::TABS ),
				'first' => (string) ( $s['account_first'] ?? 'guest' ),
				'email' => (string) ( $s['account_email'] ?? '' ),
				'min' => $s['account_min'] ?? 8,
				'words' => $words,
				'texts' => $texts,
				'preview' => (string) ( $s['account_preview'] ?? '' ),
			],
		] + parent::raw_field();
	}
}

<?php
namespace Refraction\Modules\LoginRegister\Base;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Background;
use Refraction\Group_Control_Typography;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Includes\Widgets\Parts\Part_Style;
use Refraction\Modules\LoginRegister\Classes\Account;
use Refraction\Modules\LoginRegister\Classes\Fields;
use Refraction\Modules\LoginRegister\Classes\Keys_Screen;
use Refraction\Repeater;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** The settings of Login And Registration. The markup is in Screens. */
trait Controls {

	private function add( string $id, string $label, string $type, array $more = [] ): void {
		$this->add_control( $id, [ 'label' => $label, 'type' => $type ] + $more );
	}

	private function words( string $id, string $label, string $default = '', array $more = [] ): void {
		$this->add( $id, $label, Controls_Manager::TEXT, [ 'default' => $default, 'label_block' => true ] + $more );
	}

	private function choose( string $id, string $label, array $options, string $default, array $more = [] ): void {
		$this->add( $id, $label, Controls_Manager::SELECT, [ 'options' => $options, 'default' => $default ] + $more );
	}

	private function toggle( string $id, string $label, string $default = 'yes', array $more = [] ): void {
		$this->add( $id, $label, Controls_Manager::SWITCHER, [ 'default' => $default ] + $more );
	}

	private function group( string $id, string $label, array $condition = [] ): void {
		$this->add( 'group_' . $id, $label, Controls_Manager::HEADING, [ 'separator' => 'before', 'classes' => 'rf-panel-category' ] + ( $condition ? [ 'condition' => $condition ] : [] ) );
	}

	private function color( string $id, string $label, string $selector, string $css = 'color: {{VALUE}};', array $more = [] ): void {
		$this->add( $id, $label, Controls_Manager::COLOR, [ 'selectors' => [ $selector => $css ] ] + $more );
	}

	/** A slider that writes a variable of the widget. */
	private function size( string $id, string $label, string $variable, int $min, int $max, array $more = [] ): void {
		$this->add_responsive_control( $id, [
			'label' => $label,
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => $min, 'max' => $max ] ],
			'selectors' => [ self::ROOT => $variable . ': {{SIZE}}{{UNIT}};' ],
		] + $more );
	}

	private function text_look( string $id, string $label, string $selector ): void {
		$this->group( $id, $label );
		$this->color( $id . '_color', esc_html__( 'Color', 'refraction' ), $selector );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => $id . '_typography', 'selector' => $selector ] );
	}

	private static function roles( bool $safe ): array {
		$roles = [];

		foreach ( wp_roles()->get_names() as $role => $name ) {
			if ( ! $safe || Account::is_safe_role( (string) $role ) ) {
				$roles[ $role ] = translate_user_role( $name );
			}
		}

		return $roles;
	}

	protected function register_controls() {
		$this->layout_controls();
		$this->login_controls();
		$this->register_controls_section();
		$this->social_controls();
		$this->lost_controls();
		$this->panel_controls();
		$this->after_controls();
		$this->motion_controls();
		$this->guard_controls();
		$this->style_controls();
	}

	/* ---------- Content ---------- */

	private function layout_controls(): void {
		$this->content_section( 'section_layout', esc_html__( 'Layout', 'refraction' ) );
		$this->choose( 'layout', esc_html__( 'Layout', 'refraction' ), [
			'card' => esc_html__( 'One form at a time', 'refraction' ),
			'tabs' => esc_html__( 'Tabs', 'refraction' ),
			'split' => esc_html__( 'Form beside a panel', 'refraction' ),
			'sliding' => esc_html__( 'Panel that slides across', 'refraction' ),
			'sides' => esc_html__( 'Both forms side by side', 'refraction' ),
			'fold' => esc_html__( 'Two rows that unfold', 'refraction' ),
			'steps' => esc_html__( 'A few boxes at a time', 'refraction' ),
			'cover' => esc_html__( 'Card on a large picture', 'refraction' ),
		], 'card' );
		$this->choose( 'per_step', esc_html__( 'Boxes at a time', 'refraction' ), [ '1' => '1', '2' => '2', '3' => '3', '4' => '4' ], '2', [ 'condition' => [ 'layout' => 'steps' ] ] );
		$this->words( 'next_text', esc_html__( 'Button to the next boxes', 'refraction' ), esc_html__( 'Continue', 'refraction' ), [ 'condition' => [ 'layout' => 'steps' ] ] );
		$this->words( 'prev_text', esc_html__( 'Link to the boxes before', 'refraction' ), esc_html__( 'Back', 'refraction' ), [ 'condition' => [ 'layout' => 'steps' ] ] );
		$this->add( 'side', esc_html__( 'Panel', 'refraction' ), Controls_Manager::CHOOSE, [
			'options' => [
				'start' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'end' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
			],
			'default' => 'end',
			'toggle' => false,
			'condition' => [ 'layout' => [ 'split', 'sliding' ] ],
		] );
		$this->add_responsive_control( 'place', [
			'label' => esc_html__( 'Card stands', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
				'end' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
			],
			'selectors' => [ self::ROOT => 'justify-items: {{VALUE}};' ],
		] );
		$this->choose( 'display', esc_html__( 'Shown', 'refraction' ), [
			'page' => esc_html__( 'On the page', 'refraction' ),
			'popup' => esc_html__( 'In a popup', 'refraction' ),
			'drawer' => esc_html__( 'In a drawer at the edge', 'refraction' ),
		], 'page', [
			'separator' => 'before',
			'description' => esc_html__( 'Any link to #rf-login or #rf-register on the page opens it too, for example one in your menu.', 'refraction' ),
		] );
		$this->choose( 'drawer_side', esc_html__( 'Edge', 'refraction' ), [ 'end' => esc_html__( 'Right', 'refraction' ), 'start' => esc_html__( 'Left', 'refraction' ) ], 'end', [ 'condition' => [ 'display' => 'drawer' ] ] );
		$this->choose( 'first', esc_html__( 'Starts with', 'refraction' ), [ 'login' => esc_html__( 'Sign in', 'refraction' ), 'register' => esc_html__( 'Create account', 'refraction' ) ], 'login' );
		$this->choose( 'preview', esc_html__( 'Show in Edit Mode', 'refraction' ), [
			'' => esc_html__( 'What it starts with', 'refraction' ),
			'login' => esc_html__( 'Sign in', 'refraction' ),
			'register' => esc_html__( 'Create account', 'refraction' ),
			'lost' => esc_html__( 'Forgotten password', 'refraction' ),
			'reset' => esc_html__( 'New password', 'refraction' ),
			'finish' => esc_html__( 'What is still missing (Google and Facebook)', 'refraction' ),
			'signed' => esc_html__( 'Signed in', 'refraction' ),
		], '', [ 'description' => esc_html__( 'Only for you, while you design it.', 'refraction' ) ] );
		$this->end_section();

		$this->button_part( 'opn', esc_html__( 'Sign in', 'refraction' ), [ 'label' => esc_html__( 'Opening Button', 'refraction' ), 'which' => 'content', 'exclude' => [ 'link' ], 'condition' => [ 'display!' => 'page' ] ] );
	}

	private function title_controls( string $screen, string $title, string $text, array $on = [] ): void {
		$this->words( $screen . '_title', esc_html__( 'Title', 'refraction' ), $title, $on );
		$this->add( $screen . '_text', esc_html__( 'Text', 'refraction' ), Controls_Manager::TEXTAREA, [ 'default' => $text, 'rows' => 2 ] + $on );
	}

	private function login_controls(): void {
		// The Heading widget: its words are the first screen's, everything else goes for every title.
		Part_Controls::add( $this, 'heading', 'ttl', [
			'section_title' => [ 'label' => esc_html__( 'Titles', 'refraction' ) ],
			'section_rf_hl' => [ 'label' => esc_html__( 'Titles: Highlight Words', 'refraction' ) ],
		], [ 'defaults' => [ 'title' => esc_html__( 'Welcome back', 'refraction' ), 'header_size' => 'h2' ], 'exclude' => [ 'link' ] ] );
		$this->update_control( 'ttl_title', [ 'label' => esc_html__( 'Sign in title', 'refraction' ), 'description' => esc_html__( 'The other titles are with their own form. Tag and size go for all of them.', 'refraction' ) ] );
		$this->content_section( 'section_login', esc_html__( 'Sign In', 'refraction' ) );
		$this->add( 'login_text', esc_html__( 'Text', 'refraction' ), Controls_Manager::TEXTAREA, [ 'default' => '', 'rows' => 2 ] );
		$this->words( 'user_label', esc_html__( 'Name box', 'refraction' ), esc_html__( 'Email or username', 'refraction' ) );
		$this->words( 'user_hint', esc_html__( 'Example inside it', 'refraction' ) );
		$this->words( 'pass_label', esc_html__( 'Password box', 'refraction' ), esc_html__( 'Password', 'refraction' ) );
		$this->toggle( 'remember', esc_html__( 'Keep me signed in', 'refraction' ) );
		$this->words( 'remember_label', esc_html__( 'Its words', 'refraction' ), esc_html__( 'Keep me signed in', 'refraction' ), [ 'condition' => [ 'remember' => 'yes' ] ] );
		$this->words( 'login_button', esc_html__( 'Button', 'refraction' ), esc_html__( 'Sign in', 'refraction' ) );
		$this->words( 'login_wrong', esc_html__( 'When it is wrong', 'refraction' ), esc_html__( 'The name or the password is not right.', 'refraction' ), [ 'description' => esc_html__( 'The same for an unknown person and a wrong password, so nobody can find out who has an account.', 'refraction' ) ] );
		$this->end_section();
	}

	private function field_list(): Repeater {
		$ready = Fields::ready();
		$own = array_keys( Fields::own_types() );
		$row = new Repeater();
		$row->add_control( 'type', [ 'label' => esc_html__( 'Box', 'refraction' ), 'type' => Controls_Manager::SELECT, 'options' => array_map( static fn( array $field ): string => $field[0], $ready ) + Fields::own_types(), 'default' => 'text' ] );
		$row->add_control( 'label', [ 'label' => esc_html__( 'Label', 'refraction' ), 'type' => Controls_Manager::TEXT, 'label_block' => true, 'default' => '', 'condition' => [ 'type!' => 'terms' ] ] );
		$row->add_control( 'agree', [ 'label' => esc_html__( 'Words', 'refraction' ), 'type' => Controls_Manager::TEXTAREA, 'rows' => 3, 'default' => '', 'description' => esc_html__( 'Links are allowed: <a href="/terms/">terms</a>', 'refraction' ), 'condition' => [ 'type' => 'terms' ] ] );
		$row->add_control( 'hint', [ 'label' => esc_html__( 'Example inside it', 'refraction' ), 'type' => Controls_Manager::TEXT, 'label_block' => true, 'condition' => [ 'type!' => [ 'terms', 'checkbox', 'birthday', 'password', 'password_again' ] ] ] );
		$row->add_control( 'help', [ 'label' => esc_html__( 'Help under it', 'refraction' ), 'type' => Controls_Manager::TEXT, 'label_block' => true ] );
		$row->add_control( 'options', [ 'label' => esc_html__( 'The list, one on each line', 'refraction' ), 'type' => Controls_Manager::TEXTAREA, 'condition' => [ 'type' => 'select' ] ] );
		$row->add_control( 'required', [ 'label' => esc_html__( 'Required', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'condition' => [ 'type!' => [ 'email', 'username', 'password', 'password_again' ] ] ] );
		$row->add_control( 'half', [ 'label' => esc_html__( 'Half the width', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'description' => esc_html__( 'Two halves stand beside each other where there is room.', 'refraction' ) ] );
		$row->add_control( 'key', [ 'label' => esc_html__( 'Name it is kept under', 'refraction' ), 'type' => Controls_Manager::TEXT, 'description' => esc_html__( 'For a User Detail widget or a Profile Details field with the same name. Letters, numbers and _.', 'refraction' ), 'condition' => [ 'type' => array_values( array_diff( $own, [ 'terms' ] ) ) ] ] );

		return $row;
	}

	private function register_controls_section(): void {
		$this->content_section( 'section_register', esc_html__( 'Create Account', 'refraction' ) );
		$this->toggle( 'show_register', esc_html__( 'People can create an account', 'refraction' ), 'yes', [ 'description' => esc_html__( 'Also needs "Anyone can register" in WordPress: Settings > General.', 'refraction' ) ] );
		$on = [ 'condition' => [ 'show_register' => 'yes' ] ];
		$this->title_controls( 'register', esc_html__( 'Create your account', 'refraction' ), '', $on );
		$this->add( 'fields', esc_html__( 'Boxes', 'refraction' ), Controls_Manager::REPEATER, [
			'fields' => $this->field_list()->get_controls(),
			'title_field' => '{{{ label || agree || type }}}',
			'default' => [
				[ '_id' => 'rfla001', 'type' => 'first_name', 'label' => esc_html__( 'First name', 'refraction' ), 'required' => 'yes', 'half' => 'yes' ],
				[ '_id' => 'rfla002', 'type' => 'last_name', 'label' => esc_html__( 'Last name', 'refraction' ), 'half' => 'yes' ],
				[ '_id' => 'rfla003', 'type' => 'email', 'label' => esc_html__( 'Email', 'refraction' ) ],
				[ '_id' => 'rfla004', 'type' => 'password', 'label' => esc_html__( 'Password', 'refraction' ) ],
			],
		] + $on );
		$this->add( 'password_length', esc_html__( 'Shortest password', 'refraction' ), Controls_Manager::NUMBER, [ 'min' => 8, 'max' => 32, 'default' => 8 ] );
		$this->toggle( 'meter', esc_html__( 'Show how strong the password is', 'refraction' ) );
		$this->words( 'register_button', esc_html__( 'Button', 'refraction' ), esc_html__( 'Create account', 'refraction' ), $on );
		$this->choose( 'after_register', esc_html__( 'Then', 'refraction' ), [
			'signin' => esc_html__( 'They are signed in', 'refraction' ),
			'confirm' => esc_html__( 'They confirm by email first', 'refraction' ),
		], 'signin', $on );
		$this->add( 'register_url', esc_html__( 'And go to', 'refraction' ), Controls_Manager::URL, [
			'options' => false,
			'placeholder' => '/welcome/',
			'description' => esc_html__( 'A page of this site. Empty: as after signing in.', 'refraction' ),
			'condition' => [ 'show_register' => 'yes', 'after_register' => 'signin' ],
		] );
		$this->choose( 'role', esc_html__( 'Role they get', 'refraction' ), [ '' => esc_html__( 'The site\'s own for new people', 'refraction' ) ] + self::roles( true ), '', [ 'description' => esc_html__( 'Roles that can change the site are not offered.', 'refraction' ) ] + $on );
		$this->end_section();
	}

	private function social_controls(): void {
		$this->content_section( 'section_social', esc_html__( 'Google And Facebook', 'refraction' ) );
		$this->choose( 'social', esc_html__( 'Sign in with', 'refraction' ), [
			'' => esc_html__( 'Neither', 'refraction' ),
			'google' => 'Google',
			'facebook' => 'Facebook',
			'google_facebook' => esc_html__( 'Google and Facebook', 'refraction' ),
			'facebook_google' => esc_html__( 'Facebook and Google', 'refraction' ),
		], '', [
			/* translators: 1: link start, 2: link end. */
			'description' => sprintf( esc_html__( 'Visitors see a button once its keys are filled in: %1$sRefraction > Social Sign-In%2$s.', 'refraction' ), '<a href="' . esc_url( Keys_Screen::url() ) . '" target="_blank">', '</a>' ),
		] );
		$on = [ 'condition' => [ 'social!' => '' ] ];
		$this->choose( 'social_screens', esc_html__( 'With', 'refraction' ), [
			'both' => esc_html__( 'Sign in and Create account', 'refraction' ),
			'login' => esc_html__( 'Sign in', 'refraction' ),
			'register' => esc_html__( 'Create account', 'refraction' ),
		], 'both', $on );
		$this->choose( 'social_place', esc_html__( 'Place', 'refraction' ), [ 'below' => esc_html__( 'Below the form', 'refraction' ), 'above' => esc_html__( 'Above the form', 'refraction' ) ], 'below', $on );
		$this->choose( 'social_layout', esc_html__( 'Layout', 'refraction' ), [
			'stack' => esc_html__( 'Under each other', 'refraction' ),
			'row' => esc_html__( 'Side by side', 'refraction' ),
			'icons' => esc_html__( 'Logos only', 'refraction' ),
		], 'stack', $on );
		$this->choose( 'social_look', esc_html__( 'Look', 'refraction' ), [
			'brand' => esc_html__( 'Google white, Facebook blue', 'refraction' ),
			'light' => esc_html__( 'White', 'refraction' ),
			'dark' => esc_html__( 'Black', 'refraction' ),
			'soft' => esc_html__( 'Light gray', 'refraction' ),
		], 'brand', [ 'description' => esc_html__( 'These follow the rules of Google and Facebook for their buttons. Everything else is under Style.', 'refraction' ) ] + $on );
		$this->words( 'social_google_text', esc_html__( 'Google button', 'refraction' ), esc_html__( 'Continue with Google', 'refraction' ), [ 'condition' => [ 'social' => [ 'google', 'google_facebook', 'facebook_google' ] ] ] );
		$this->words( 'social_facebook_text', esc_html__( 'Facebook button', 'refraction' ), esc_html__( 'Continue with Facebook', 'refraction' ), [ 'condition' => [ 'social' => [ 'facebook', 'google_facebook', 'facebook_google' ] ] ] );
		$this->words( 'social_or', esc_html__( 'Between them and the form', 'refraction' ), esc_html__( 'or', 'refraction' ), $on );
		$this->group( 'finish', esc_html__( 'When something is still missing', 'refraction' ), $on['condition'] );
		$this->title_controls( 'finish', esc_html__( 'Almost done', 'refraction' ), esc_html__( 'Fill in what we still need for your account.', 'refraction' ), $on );
		$this->words( 'finish_button', esc_html__( 'Button', 'refraction' ), esc_html__( 'Finish account', 'refraction' ), [ 'description' => esc_html__( 'New people are asked for the required boxes of Create Account that Google or Facebook did not answer.', 'refraction' ) ] + $on );
		$this->end_section();
	}

	private function lost_controls(): void {
		$this->content_section( 'section_lost', esc_html__( 'Forgotten Password', 'refraction' ) );
		$this->toggle( 'show_lost', esc_html__( 'Offer it', 'refraction' ) );
		$on = [ 'condition' => [ 'show_lost' => 'yes' ] ];
		$this->words( 'lost_link', esc_html__( 'Link', 'refraction' ), esc_html__( 'Forgot your password?', 'refraction' ), $on );
		$this->title_controls( 'lost', esc_html__( 'Forgot your password?', 'refraction' ), esc_html__( 'Fill in your email address and we send you a link to choose a new one.', 'refraction' ), $on );
		$this->words( 'lost_button', esc_html__( 'Button', 'refraction' ), esc_html__( 'Send the link', 'refraction' ), $on );
		$this->words( 'lost_sent', esc_html__( 'When it is sent', 'refraction' ), esc_html__( 'If there is an account with this address, the link is on its way. Look in your spam folder too.', 'refraction' ), $on );
		$this->words( 'back_link', esc_html__( 'Way back', 'refraction' ), esc_html__( 'Back to sign in', 'refraction' ), $on );
		$this->group( 'reset', esc_html__( 'Where the link leads', 'refraction' ), $on['condition'] );
		$this->title_controls( 'reset', esc_html__( 'Choose a new password', 'refraction' ), '', $on );
		$this->words( 'reset_button', esc_html__( 'Button', 'refraction' ), esc_html__( 'Save new password', 'refraction' ), $on );
		$this->end_section();
	}

	private function panel_controls(): void {
		$this->content_section( 'section_words', esc_html__( 'Between The Forms', 'refraction' ), [ 'show_register' => 'yes' ] );
		$panel = [ 'layout' => [ 'split', 'sliding' ] ];
		$this->group( 'to_register', esc_html__( 'Beside Sign in', 'refraction' ) );
		$this->words( 'to_register_text', esc_html__( 'Text', 'refraction' ), esc_html__( 'New here?', 'refraction' ) );
		$this->words( 'to_register_link', esc_html__( 'Link, tab or button', 'refraction' ), esc_html__( 'Create an account', 'refraction' ) );
		$this->add( 'panel_login_text', esc_html__( 'More on the panel', 'refraction' ), Controls_Manager::TEXTAREA, [ 'default' => esc_html__( 'Keep your bookings, orders and details in one place.', 'refraction' ), 'rows' => 3, 'condition' => $panel ] );
		$this->group( 'to_login', esc_html__( 'Beside Create account', 'refraction' ) );
		$this->words( 'to_login_text', esc_html__( 'Text', 'refraction' ), esc_html__( 'Been here before?', 'refraction' ) );
		$this->words( 'to_login_link', esc_html__( 'Link, tab or button', 'refraction' ), esc_html__( 'Sign in', 'refraction' ) );
		$this->add( 'panel_register_text', esc_html__( 'More on the panel', 'refraction' ), Controls_Manager::TEXTAREA, [ 'default' => esc_html__( 'Your details are where you left them.', 'refraction' ), 'rows' => 3, 'condition' => $panel ] );
		$this->choose( 'panel_shape', esc_html__( 'Shape on the panel', 'refraction' ), [ 'keyhole' => esc_html__( 'Keyhole that turns', 'refraction' ), '' => esc_html__( 'None', 'refraction' ) ], 'keyhole', [ 'separator' => 'before', 'condition' => $panel ] );
		$this->end_section();
	}

	private function after_controls(): void {
		$this->content_section( 'section_after', esc_html__( 'After Signing In', 'refraction' ) );
		$this->choose( 'after_login', esc_html__( 'Go to', 'refraction' ), [
			'stay' => esc_html__( 'Stay on this page', 'refraction' ),
			'page' => esc_html__( 'A page of this site', 'refraction' ),
			'back' => esc_html__( 'Where they came from', 'refraction' ),
		], 'stay' );
		$this->add( 'login_url', esc_html__( 'Page', 'refraction' ), Controls_Manager::URL, [ 'options' => false, 'placeholder' => '/my-account/', 'condition' => [ 'after_login' => 'page' ] ] );
		$rule = new Repeater();
		$rule->add_control( 'role', [ 'label' => esc_html__( 'Role', 'refraction' ), 'type' => Controls_Manager::SELECT, 'options' => self::roles( false ), 'default' => 'administrator' ] );
		$rule->add_control( 'url', [ 'label' => esc_html__( 'Page', 'refraction' ), 'type' => Controls_Manager::URL, 'options' => false ] );
		$this->add( 'role_rules', esc_html__( 'Another page for a role', 'refraction' ), Controls_Manager::REPEATER, [ 'fields' => $rule->get_controls(), 'title_field' => '{{{ role }}}', 'default' => [], 'prevent_empty' => false ] );
		$this->group( 'signed', esc_html__( 'Who is signed in already', 'refraction' ) );
		$this->choose( 'signed_show', esc_html__( 'Sees', 'refraction' ), [ 'message' => esc_html__( 'A greeting', 'refraction' ), 'nothing' => esc_html__( 'Nothing', 'refraction' ) ], 'message' );
		$on = [ 'condition' => [ 'signed_show' => 'message' ] ];
		$this->words( 'signed_title', esc_html__( 'Title', 'refraction' ), esc_html__( 'Hello, {name}', 'refraction' ), [ 'description' => esc_html__( 'You can write {name}, {first_name} and {email}.', 'refraction' ) ] + $on );
		$this->words( 'signed_text', esc_html__( 'Text', 'refraction' ), esc_html__( 'You are signed in.', 'refraction' ), $on );
		$this->words( 'signed_link', esc_html__( 'Link to their account', 'refraction' ), esc_html__( 'Go to my account', 'refraction' ), $on );
		$this->add( 'signed_url', esc_html__( 'Its page', 'refraction' ), Controls_Manager::URL, [ 'options' => false, 'description' => esc_html__( 'Empty: no link.', 'refraction' ) ] + $on );
		$this->words( 'signed_out', esc_html__( 'Sign out', 'refraction' ), esc_html__( 'Sign out', 'refraction' ), $on );
		$this->end_section();
	}

	private function motion_controls(): void {
		$live = [ 'frontend_available' => true, 'render_type' => 'none' ];
		$this->content_section( 'section_motion', esc_html__( 'Movement', 'refraction' ) );
		$this->choose( 'transition', esc_html__( 'From one form to the other', 'refraction' ), [
			'slide' => esc_html__( 'Slide sideways', 'refraction' ),
			'rise' => esc_html__( 'Rise', 'refraction' ),
			'fade' => esc_html__( 'Fade', 'refraction' ),
			'zoom' => esc_html__( 'Zoom', 'refraction' ),
			'flip' => esc_html__( 'Turn the card over', 'refraction' ),
			'blur' => esc_html__( 'Blur', 'refraction' ),
			'deck' => esc_html__( 'Next card on top', 'refraction' ),
			'wipe' => esc_html__( 'Wipe', 'refraction' ),
			'circle' => esc_html__( 'Circle from the link', 'refraction' ),
			'none' => esc_html__( 'None', 'refraction' ),
		], 'slide', $live );
		$this->add( 'duration', esc_html__( 'How long (ms)', 'refraction' ), Controls_Manager::SLIDER, [ 'range' => [ 'px' => [ 'min' => 150, 'max' => 1200, 'step' => 50 ] ], 'default' => [ 'size' => 450 ], 'condition' => [ 'transition!' => 'none' ] ] + $live );
		$this->toggle( 'stagger', esc_html__( 'Boxes follow one after the other', 'refraction' ), 'yes', [ 'condition' => [ 'transition!' => 'none' ] ] + $live );
		$this->toggle( 'shake', esc_html__( 'Shake when something is wrong', 'refraction' ), 'yes', $live );
		$this->choose( 'waiting', esc_html__( 'Button while it works', 'refraction' ), [
			'dots' => esc_html__( 'Three dots', 'refraction' ),
			'ring' => esc_html__( 'Turning ring', 'refraction' ),
			'line' => esc_html__( 'Running line', 'refraction' ),
		], 'dots', [ 'separator' => 'before' ] );
		$this->toggle( 'waiting_preview', esc_html__( 'Show it in Edit Mode', 'refraction' ), '' );
		$this->end_section();
	}

	private function guard_controls(): void {
		$this->content_section( 'section_guard', esc_html__( 'Protection', 'refraction' ) );
		$this->toggle( 'captcha', esc_html__( 'Captcha', 'refraction' ), '', [ 'description' => esc_html__( 'Uses the service and keys from Submissions > Settings. A limit on tries and a box that catches robots are always on.', 'refraction' ) ] );
		$this->toggle( 'other_plugins', esc_html__( 'Boxes and buttons of other plugins', 'refraction' ), '', [ 'description' => esc_html__( 'What they add to WordPress\'s own sign-in and registration, for example a second step. Google and Facebook have a section of their own.', 'refraction' ) ] );
		$this->end_section();
	}

	/* ---------- Style ---------- */

	private function style_controls(): void {
		$card = self::ROOT . ' .rf-la__card';
		$input = self::ROOT . ' .rf-la__input';
		$has_panel = [ 'layout' => [ 'split', 'sliding' ] ];

		$this->style_section( 'section_style_card', esc_html__( 'Card', 'refraction' ) );
		$this->color( 'accent', esc_html__( 'Accent Color', 'refraction' ), self::ROOT, '--rf-la-accent: {{VALUE}};', [ 'description' => esc_html__( 'Links, focus and what is chosen. Starts as the site\'s Primary color.', 'refraction' ) ] );
		$this->color( 'card_color', esc_html__( 'Text Color', 'refraction' ), $card );
		$this->add( 'card_size_heading', esc_html__( 'Size and space', 'refraction' ), Controls_Manager::HEADING, [ 'separator' => 'before' ] );
		$this->size( 'width', esc_html__( 'Width', 'refraction' ), '--rf-la-width', 280, 1200, [ 'size_units' => [ 'px', '%', 'vw' ] ] );
		$this->size( 'space', esc_html__( 'Space inside', 'refraction' ), '--rf-la-space', 0, 100 );
		$this->size( 'row_gap', esc_html__( 'Space between boxes', 'refraction' ), '--rf-la-gap', 4, 48 );
		$this->add( 'card_box_heading', esc_html__( 'Box', 'refraction' ), Controls_Manager::HEADING, [ 'separator' => 'before' ] );
		$this->box_style( 'card', $card );
		$this->size( 'glass', esc_html__( 'Blur behind the card', 'refraction' ), '--rf-la-glass', 0, 40, [ 'size_units' => [ 'px' ], 'condition' => [ 'layout' => 'cover' ] ] );
		$this->end_section();

		$this->style_section( 'section_style_cover', esc_html__( 'Large Picture', 'refraction' ), [ 'layout' => 'cover' ] );
		$this->add_group_control( Group_Control_Background::get_type(), [ 'name' => 'cover', 'types' => [ 'classic', 'gradient' ], 'selector' => self::ROOT . '.is-cover.is-page' ] );
		$this->size( 'cover_height', esc_html__( 'Height', 'refraction' ), '--rf-la-cover-height', 300, 1200, [ 'size_units' => [ 'px', 'vh' ] ] );
		$this->end_section();

		$this->style_section( 'section_style_panel', esc_html__( 'Panel', 'refraction' ), $has_panel );
		$panel = self::ROOT . ' .rf-la__panel';
		$this->add_group_control( Group_Control_Background::get_type(), [ 'name' => 'panel', 'types' => [ 'classic', 'gradient' ], 'selector' => $panel ] );
		$this->add_responsive_control( 'panel_width', [ 'label' => esc_html__( 'Width', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'size_units' => [ '%' ], 'range' => [ '%' => [ 'min' => 25, 'max' => 70 ] ], 'selectors' => [ self::ROOT => '--rf-la-panel: {{SIZE}}%;' ] ] );
		$this->color( 'panel_shape_color', esc_html__( 'Shape Color', 'refraction' ), self::ROOT, '--rf-la-shape: {{VALUE}};', [ 'condition' => [ 'panel_shape!' => '' ] ] );
		$this->text_look( 'panel_title', esc_html__( 'Title', 'refraction' ), $panel . ' .rf-la__panel-title' );
		$this->text_look( 'panel_text', esc_html__( 'Text', 'refraction' ), $panel . ' .rf-la__panel-text' );
		$this->end_section();
		$this->button_part( 'pnl', '', [ 'label' => esc_html__( 'Panel Button', 'refraction' ), 'which' => 'style', 'global_defaults' => 'fonts', 'condition' => $has_panel ] );

		Part_Controls::add( $this, 'heading', 'ttl', [
			'section_title_style' => [ 'label' => esc_html__( 'Titles', 'refraction' ) ],
			'section_rf_pill' => [ 'label' => esc_html__( 'Titles: Pill Label', 'refraction' ) ],
			'section_rf_dual_style' => [ 'label' => esc_html__( 'Titles: Highlighted Text', 'refraction' ) ],
		], [ 'global_defaults' => false ] );

		$this->style_section( 'section_style_text', esc_html__( 'Texts And Links', 'refraction' ) );
		$this->text_look( 'text', esc_html__( 'Text under the title', 'refraction' ), self::ROOT . ' .rf-la__text' );
		$this->text_look( 'switch', esc_html__( 'Line between the forms', 'refraction' ), self::ROOT . ' .rf-la__switch' );
		Part_Style::add( $this, 'link', self::ROOT . ' .rf-la__link', [ 'font', 'color' ], [ 'heading' => esc_html__( 'Links', 'refraction' ), 'hover' => true ] );
		$this->end_section();

		$this->style_section( 'section_style_tabs', esc_html__( 'Tabs And Rows', 'refraction' ), [ 'layout' => [ 'tabs', 'fold' ] ] );
		$this->choose( 'tabs_look', esc_html__( 'Look', 'refraction' ), [ 'line' => esc_html__( 'Line under', 'refraction' ), 'pill' => esc_html__( 'Pill that glides', 'refraction' ), 'box' => esc_html__( 'Edge to edge', 'refraction' ) ], 'line', [ 'condition' => [ 'layout' => 'tabs' ] ] );
		Part_Style::add( $this, 'tab', self::ROOT . ' .rf-la__tab, ' . self::ROOT . ' .rf-la__fold', [ 'font', 'color', 'background', 'corners', 'padding' ], [ 'hover' => true ] );
		$chosen = self::ROOT . ' .rf-la__tab[aria-selected="true"], ' . self::ROOT . ' .rf-la__fold[aria-expanded="true"]';
		$this->group( 'chosen', esc_html__( 'Chosen', 'refraction' ) );
		$this->color( 'chosen_color', esc_html__( 'Color', 'refraction' ), $chosen );
		$this->color( 'chosen_mark', esc_html__( 'Line or pill', 'refraction' ), self::ROOT, '--rf-la-mark: {{VALUE}};', [ 'condition' => [ 'layout' => 'tabs' ] ] );
		$this->end_section();

		$this->style_section( 'section_style_input', esc_html__( 'Boxes To Type In', 'refraction' ) );
		$this->choose( 'field_look', esc_html__( 'Look', 'refraction' ), [ 'box' => esc_html__( 'Outlined', 'refraction' ), 'filled' => esc_html__( 'Filled', 'refraction' ), 'line' => esc_html__( 'Line under', 'refraction' ) ], 'box' );
		$this->choose( 'label_look', esc_html__( 'Labels', 'refraction' ), [ 'above' => esc_html__( 'Above', 'refraction' ), 'float' => esc_html__( 'Inside, moving up', 'refraction' ), 'hidden' => esc_html__( 'As the example text', 'refraction' ) ], 'above' );
		$this->toggle( 'field_icons', esc_html__( 'Icons', 'refraction' ), '' );
		$this->text_look( 'label', esc_html__( 'Labels', 'refraction' ), self::ROOT . ' .rf-la__label, ' . self::ROOT . ' .rf-la__tick' );
		$this->group( 'input', esc_html__( 'Box', 'refraction' ) );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'input_typography', 'selector' => $input ] );
		$this->color( 'input_color', esc_html__( 'Text Color', 'refraction' ), $input );
		$this->color( 'input_back', esc_html__( 'Background Color', 'refraction' ), self::ROOT, '--rf-la-input: {{VALUE}};' );
		$this->color( 'input_line', esc_html__( 'Border Color', 'refraction' ), self::ROOT, '--rf-la-line: {{VALUE}};' );
		$this->color( 'input_focus', esc_html__( 'Border Color While Typing', 'refraction' ), self::ROOT, '--rf-la-focus: {{VALUE}};' );
		$this->color( 'input_icon', esc_html__( 'Icon Color', 'refraction' ), self::ROOT, '--rf-la-icon: {{VALUE}};', [ 'condition' => [ 'field_icons' => 'yes' ] ] );
		$this->size( 'input_edge', esc_html__( 'Border Width', 'refraction' ), '--rf-la-edge', 0, 6, [ 'size_units' => [ 'px' ] ] );
		$this->add_responsive_control( 'input_corners', [ 'label' => esc_html__( 'Border Radius', 'refraction' ), 'type' => Controls_Manager::DIMENSIONS, 'size_units' => [ 'px', '%', 'em' ], 'selectors' => [ self::ROOT => '--rf-la-corners: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ] ] );
		$this->size( 'input_height', esc_html__( 'Height', 'refraction' ), '--rf-la-height', 36, 90 );
		$this->end_section();

		$this->button_part( 'btn', '', [ 'label' => esc_html__( 'Main Button', 'refraction' ), 'which' => 'style', 'defaults' => [ 'align' => 'justify' ] ] );
		$social = [ 'social!' => '' ];
		$this->style_section( 'section_style_social', esc_html__( 'Google And Facebook', 'refraction' ), $social );
		$this->size( 'social_gap', esc_html__( 'Space between them', 'refraction' ), '--rf-la-social-gap', 0, 40 );
		$this->size( 'social_space', esc_html__( 'Space to the form', 'refraction' ), '--rf-la-social-space', 0, 60 );
		$this->size( 'social_logo', esc_html__( 'Logo Size', 'refraction' ), '--rf-la-logo', 14, 40, [ 'size_units' => [ 'px' ] ] );
		$this->text_look( 'or', esc_html__( 'Word between', 'refraction' ), self::ROOT . ' .rf-la__or' );
		$this->color( 'or_line', esc_html__( 'Line Color', 'refraction' ), self::ROOT, '--rf-la-or: {{VALUE}};' );
		$this->end_section();
		$this->button_part( 'soc', '', [ 'label' => esc_html__( 'Google And Facebook Buttons', 'refraction' ), 'which' => 'style', 'global_defaults' => 'fonts', 'defaults' => [ 'align' => 'justify' ], 'condition' => $social ] );
		$this->button_part( 'opn', '', [ 'label' => esc_html__( 'Opening Button', 'refraction' ), 'which' => 'style', 'condition' => [ 'display!' => 'page' ] ] );

		$this->style_section( 'section_style_notes', esc_html__( 'Messages And Strength', 'refraction' ) );
		$this->color( 'good', esc_html__( 'Good', 'refraction' ), self::ROOT, '--rf-la-good: {{VALUE}};' );
		$this->color( 'fair', esc_html__( 'Fair', 'refraction' ), self::ROOT, '--rf-la-fair: {{VALUE}};' );
		$this->color( 'bad', esc_html__( 'Wrong or weak', 'refraction' ), self::ROOT, '--rf-la-bad: {{VALUE}};' );
		Part_Style::add( $this, 'note', self::ROOT . ' .rf-la__status', [ 'font', 'background', 'border', 'corners', 'padding' ], [ 'heading' => esc_html__( 'Message', 'refraction' ) ] );
		$this->end_section();

		$this->style_section( 'section_style_shell', esc_html__( 'Popup And Drawer', 'refraction' ), [ 'display!' => 'page' ] );
		$this->color( 'veil', esc_html__( 'Behind It', 'refraction' ), self::ROOT, '--rf-la-veil: {{VALUE}};' );
		$this->size( 'veil_blur', esc_html__( 'Blur the page', 'refraction' ), '--rf-la-veil-blur', 0, 30, [ 'size_units' => [ 'px' ] ] );
		Part_Style::add( $this, 'close', self::ROOT . ' .rf-la__close', [ 'color', 'background', 'border', 'corners' ], [ 'heading' => esc_html__( 'Close button', 'refraction' ), 'hover' => true ] );
		$this->end_section();
	}
}

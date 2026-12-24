<?php
namespace Refraction\Modules\UserProfile\Base;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Typography;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Includes\Widgets\Traits\Box_Style;
use Refraction\Modules\ProWidgets\Base\Pro_Widget;
use Refraction\Modules\UserProfile\Classes\Ajax;
use Refraction\Modules\UserProfile\Classes\Fields;
use Refraction\Modules\UserProfile\Classes\View;
use Refraction\Modules\UserProfile\Module;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * What the User Profile widgets share: each shows the signed-in person their own account, a visitor who is not signed
 * in gets a line and a link to sign in, and Edit Mode shows the account of who is building the page.
 */
abstract class Profile_Widget extends Pro_Widget {

	const ROOT = '{{WRAPPER}} .rf-pf';

	public function get_categories() {
		return [ Module::CATEGORY ];
	}

	/** Every person sees their own: never kept in the element cache. */
	protected function is_dynamic_content(): bool {
		return true;
	}

	public function get_style_depends(): array {
		return [ 'widget-user-profile' ];
	}

	public function get_script_depends(): array {
		return [ 'refraction-anime' ];
	}

	/** The widget's own markup, inside its root. */
	abstract protected function body( \WP_User $user, array $settings, bool $editor ): string;

	/* ---------- controls ---------- */

	protected function group( string $id, string $label, array $condition = [] ): void {
		$this->add_control( 'group_' . $id, [ 'label' => $label, 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] + ( $condition ? [ 'condition' => $condition ] : [] ) );
	}

	protected function toggle( string $id, string $label, string $default = 'yes', array $more = [] ): void {
		$this->add_control( $id, [ 'label' => $label, 'type' => Controls_Manager::SWITCHER, 'default' => $default ] + $more );
	}

	protected function words( string $id, string $label, string $default = '', array $more = [] ): void {
		$this->add_control( $id, [ 'label' => $label, 'type' => Controls_Manager::TEXT, 'default' => $default, 'label_block' => true ] + $more );
	}

	protected function choose( string $id, string $label, array $options, string $default, array $more = [] ): void {
		$this->add_control( $id, [ 'label' => $label, 'type' => Controls_Manager::SELECT, 'options' => $options, 'default' => $default ] + $more );
	}

	protected function color( string $id, string $label, array $selectors, array $more = [] ): void {
		$this->add_control( $id, [ 'label' => $label, 'type' => Controls_Manager::COLOR, 'selectors' => $selectors ] + $more );
	}

	protected function size( string $id, string $label, string $variable, int $min, int $max, array $more = [] ): void {
		$this->add_responsive_control( $id, [
			'label' => $label,
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => $min, 'max' => $max ] ],
			'selectors' => [ self::ROOT => $variable . ': {{SIZE}}{{UNIT}};' ],
		] + $more );
	}

	protected function type_style( string $id, string $label, string $selector, array $condition = [] ): void {
		$more = $condition ? [ 'condition' => $condition ] : [];
		$this->group( $id, $label, $condition );
		$this->color( $id . '_color', esc_html__( 'Color', 'refraction' ), [ $selector => 'color: {{VALUE}};' ], $more );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => $id . '_typography', 'selector' => $selector ] + $more );
	}

	/** The core Heading as the widget's title: its content now, its style with heading_style(). */
	protected function heading_content( string $title, string $tag = 'h2' ): void {
		Part_Controls::add( $this, 'heading', 'ttl', [
			'section_title' => [ 'label' => esc_html__( 'Title', 'refraction' ) ],
			'section_rf_hl' => [ 'label' => esc_html__( 'Title: Highlight Words', 'refraction' ) ],
		], [ 'defaults' => [ 'title' => $title, 'header_size' => $tag ] ] );
	}

	protected function heading_style(): void {
		Part_Controls::add( $this, 'heading', 'ttl', [
			'section_title_style' => [ 'label' => esc_html__( 'Title', 'refraction' ) ],
			'section_rf_pill' => [ 'label' => esc_html__( 'Title: Pill Label', 'refraction' ) ],
			'section_rf_dual_style' => [ 'label' => esc_html__( 'Title: Highlighted Text', 'refraction' ) ],
		], [ 'global_defaults' => false ] );
	}

	/** A core Button the widget's script or the site gives its action: no link setting. `$quiet`: an outline to start with (rf-pf-quiet). */
	protected function action_button( string $prefix, string $label, string $text, string $which, array $condition = [], array $defaults = [], bool $quiet = false ): void {
		$this->button_part( $prefix, $text, [ 'label' => $label, 'which' => $which, 'exclude' => [ 'link' ], 'condition' => $condition, 'defaults' => $defaults, 'global_defaults' => $quiet ? 'fonts' : true ] );
	}

	/** What a visitor who is not signed in gets. `$show`: what it starts with. */
	protected function shared_content( string $show = 'message' ): void {
		$this->content_section( 'section_out', esc_html__( 'Not Signed In', 'refraction' ) );
		$this->choose( 'out_show', esc_html__( 'Show', 'refraction' ), [
			'message' => esc_html__( 'A line and a link', 'refraction' ),
			'nothing' => esc_html__( 'Nothing', 'refraction' ),
		], $show );
		$on = [ 'condition' => [ 'out_show' => 'message' ] ];
		$this->words( 'out_text', esc_html__( 'Text', 'refraction' ), esc_html__( 'Sign in to see your profile.', 'refraction' ), $on );
		$this->words( 'out_link_text', esc_html__( 'Link text', 'refraction' ), esc_html__( 'Sign in', 'refraction' ), $on );
		$this->add_control( 'out_link', [
			'label' => esc_html__( 'Sign-in page', 'refraction' ),
			'type' => Controls_Manager::URL,
			'options' => false,
			'description' => esc_html__( 'Empty: WordPress\'s sign-in screen, which brings them back here.', 'refraction' ),
		] + $on );
		$this->toggle( 'out_preview', esc_html__( 'Show it in Edit Mode', 'refraction' ), '', $on );
		$this->end_section();
	}

	protected function shared_style(): void {
		$this->style_section( 'section_colors', esc_html__( 'Colors And Box', 'refraction' ) );
		$this->color( 'accent', esc_html__( 'Accent Color', 'refraction' ), [ self::ROOT => '--rf-pf-accent: {{VALUE}};' ], [ 'description' => esc_html__( 'Links, marks and what is chosen. Starts as the site\'s Primary color.', 'refraction' ) ] );
		$this->color( 'ink', esc_html__( 'Text Color', 'refraction' ), [ self::ROOT => 'color: {{VALUE}};' ] );
		$this->color( 'soft', esc_html__( 'Quiet Text Color', 'refraction' ), [ self::ROOT => '--rf-pf-soft: {{VALUE}};' ] );
		$this->color( 'line', esc_html__( 'Line Color', 'refraction' ), [ self::ROOT => '--rf-pf-line: {{VALUE}};' ] );
		Box_Style::controls( $this, 'box', self::ROOT, [ 'clip' => false ] );
		$this->end_section();
	}

	/** The boxes people type in. */
	protected function input_style( array $condition ): void {
		$box = self::ROOT . ' .rf-pf-input';
		$this->style_section( 'section_style_input', esc_html__( 'Boxes To Type In', 'refraction' ), $condition );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'input_typography', 'selector' => $box ] );
		$this->color( 'input_color', esc_html__( 'Text Color', 'refraction' ), [ $box => 'color: {{VALUE}};' ] );
		$this->color( 'input_back', esc_html__( 'Background Color', 'refraction' ), [ self::ROOT => '--rf-pf-input: {{VALUE}};' ] );
		$this->color( 'input_line', esc_html__( 'Border Color', 'refraction' ), [ self::ROOT => '--rf-pf-input-line: {{VALUE}};' ] );
		$this->size( 'input_radius', esc_html__( 'Corners', 'refraction' ), '--rf-pf-input-radius', 0, 40 );
		$this->size( 'input_height', esc_html__( 'Height', 'refraction' ), '--rf-pf-input-height', 32, 80 );
		$this->end_section();
	}

	/* ---------- output ---------- */

	protected function is_editor(): bool {
		return Plugin::$instance->editor->is_edit_mode();
	}

	/** Names for the panel and the root: `profile-header` for refraction-profile-header. */
	protected function kind(): string {
		return str_replace( 'refraction-profile-', '', $this->get_name() );
	}

	/** Attributes the script asks the site with. */
	protected function root_attributes(): array {
		return [
			'data-ajax' => admin_url( 'admin-ajax.php', 'relative' ),
			'data-nonce' => wp_create_nonce( Ajax::ACTION ),
			'data-words' => (string) wp_json_encode( [
				'show' => __( 'Show', 'refraction' ),
				'hide' => __( 'Hide', 'refraction' ),
				'copied' => __( 'Copied.', 'refraction' ),
				'failed' => __( 'The site did not answer. Check your connection and try again.', 'refraction' ),
			] ),
		];
	}

	protected static function sign_in_url( array $settings ): string {
		$url = trim( (string) ( $settings['out_link']['url'] ?? '' ) );

		return '' !== $url ? $url : wp_login_url( (string) set_url_scheme( home_url( add_query_arg( [] ) ) ) );
	}

	/** Edit Mode shows this instead of the person's own when asked to, so it can be designed. */
	protected function shows_signed_out( array $settings, bool $editor ): bool {
		return ! is_user_logged_in() || ( $editor && 'yes' === ( $settings['out_preview'] ?? '' ) );
	}

	protected function signed_out( array $settings ): string {
		if ( 'nothing' === $settings['out_show'] ) {
			return '';
		}

		$link = (string) $settings['out_link_text'];

		return '<p class="rf-pf-out">' . esc_html( $settings['out_text'] ) . ( '' !== $link ? ' <a href="' . esc_url( self::sign_in_url( $settings ) ) . '">' . esc_html( $link ) . '</a>' : '' ) . '</p>';
	}

	protected function render() {
		$settings = $this->get_settings_for_display();
		$editor = $this->is_editor();
		$out = $this->shows_signed_out( $settings, $editor );

		if ( ! $out && ! defined( 'DONOTCACHEPAGE' ) ) {
			define( 'DONOTCACHEPAGE', true ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals -- the name caching plugins read: this page holds one person's details.
		}

		$body = $out ? $this->signed_out( $settings ) : $this->body( wp_get_current_user(), $settings, $editor );

		if ( '' === $body ) {
			return;
		}

		$this->add_render_attribute( 'root', [ 'class' => [ 'rf-pf', 'rf-pf--' . $this->kind() ] ] + ( $out ? [] : $this->root_attributes() ) );
		echo '<div ' . $this->get_render_attribute_string( 'root' ) . '>' . $body . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is made.
	}

	/** The title, with {first_name} and the rest filled in. */
	protected function title( array $settings, \WP_User $user ): string {
		return '' !== trim( (string) ( $settings['ttl_title'] ?? '' ) ) ? View::fill( Part_Render::html( $this, 'heading', 'ttl', $settings ), Fields::tokens( $user ) ) : '';
	}

	/** A button the script gives its action. `$quiet`: an outline, until its Style settings say otherwise. */
	protected function action( array $settings, string $prefix, array $attrs = [], array $override = [], bool $quiet = false ): string {
		return Part_Render::as_button( Part_Render::html( $this, 'button', $prefix, $settings, $override + [ 'link' => [ 'url' => '' ] ], $quiet ? [ 'rf-pf-quiet' ] : [] ), 'rf-pf-button', $attrs );
	}

	/** Where the script says what happened. */
	protected static function status(): string {
		return '<p class="rf-pf-status" role="status" aria-live="polite" hidden></p>';
	}

	protected static function token_help(): string {
		return esc_html__( 'You can write {name}, {first_name}, {greeting} and {email}.', 'refraction' );
	}
}

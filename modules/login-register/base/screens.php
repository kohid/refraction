<?php
namespace Refraction\Modules\LoginRegister\Base;

use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Modules\Forms\Classes\Captcha;
use Refraction\Modules\Forms\Classes\Settings as Forms_Settings;
use Refraction\Modules\LoginRegister\Classes\Account;
use Refraction\Modules\LoginRegister\Classes\Confirm;
use Refraction\Modules\LoginRegister\Classes\Fields;
use Refraction\Modules\LoginRegister\Classes\Social;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** The markup of Login And Registration: a card with its screens, and what stands around it. The settings are in Controls. */
trait Screens {

	private array $s = [];
	private bool $editor = false;
	private array $result = [];

	/** Who came back from Google or Facebook and still has something to fill in. */
	private ?array $person = null;

	/** Line drawings of the boxes, 20 x 20. */
	private static array $icons = [
		'person' => '<circle cx="10" cy="6.5" r="3.2"/><path d="M3.8 17c.6-3.4 3-5.2 6.2-5.2s5.6 1.8 6.2 5.2"/>',
		'mail' => '<rect x="2.5" y="4.5" width="15" height="11" rx="1.5"/><path d="m3 5.5 7 5.5 7-5.5"/>',
		'lock' => '<rect x="4" y="9" width="12" height="8" rx="1.5"/><path d="M6.5 9V6.5a3.5 3.5 0 0 1 7 0V9"/>',
		'phone' => '<path d="M4 3h3l1.5 4-2 1.5a9 9 0 0 0 5 5l1.5-2 4 1.5v3c0 .6-.4 1-1 1C9 17 3 11 3 4c0-.6.4-1 1-1Z"/>',
		'pin' => '<path d="M10 17.5s5.5-5 5.5-9.3a5.5 5.5 0 0 0-11 0c0 4.3 5.5 9.3 5.5 9.3Z"/><circle cx="10" cy="8" r="2"/>',
		'case' => '<rect x="2.5" y="6" width="15" height="10.5" rx="1.5"/><path d="M7 6V4.5c0-.6.4-1 1-1h4c.6 0 1 .4 1 1V6M2.5 10.5h15"/>',
		'link' => '<path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.8-2.8a3 3 0 0 0-4.2-4.2L10.5 5.3M11.5 8.5a3 3 0 0 0-4.2 0l-2.8 2.8a3 3 0 0 0 4.2 4.2l.8-.8"/>',
		'day' => '<rect x="3" y="4.5" width="14" height="12.5" rx="1.5"/><path d="M3 8.5h14M7 2.5v3M13 2.5v3"/>',
	];

	/** The logos as Google and Meta give them: their shapes and colors are not ours to change. */
	private static array $logos = [
		'google' => '<svg class="rf-la__logo" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>',
		'facebook' => '<svg class="rf-la__logo" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>',
	];

	/** A drawing, or nothing for a box without one. */
	private static function icon( string $name ): string {
		return isset( self::$icons[ $name ] ) ? '<svg class="rf-la__icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">' . self::$icons[ $name ] . '</svg>' : '';
	}

	/** Typing in a setting changes its words in place, without drawing the widget again (Edit Mode only). */
	private function bind( string $setting, string $repeater = '', int $index = 0 ): string {
		if ( ! $this->editor ) {
			return '';
		}

		$where = '' === $repeater ? ' data-binding-type="content"' : sprintf( ' data-binding-type="repeater-item" data-binding-repeater-name="%s" data-binding-index="%d"', esc_attr( $repeater ), $index );

		return $where . ' data-binding-setting="' . esc_attr( $setting ) . '" data-binding-config="' . esc_attr( (string) wp_json_encode( [ $setting => [ 'editType' => 'lines', 'emptyRenders' => true ] ] ) ) . '"';
	}

	/** Words in an element of their own, none when they are empty. */
	private function said( string $tag, string $class, string $setting ): string {
		$text = trim( (string) ( $this->s[ $setting ] ?? '' ) );

		return '' === $text ? '' : sprintf( '<%1$s class="%2$s"%3$s>%4$s</%1$s>', $tag, esc_attr( $class ), $this->bind( $setting ), nl2br( esc_html( $text ) ) );
	}

	private function link_to( string $screen ): string {
		return esc_url( add_query_arg( 'rfla', $screen, Account::here() ) );
	}

	private function id_of( string $what ): string {
		return 'rfla-' . $this->get_id() . '-' . $what;
	}

	private function opens(): bool {
		return 'yes' === $this->s['show_register'] && ( $this->editor || Account::is_open() );
	}

	private function in_steps(): bool {
		return 'steps' === $this->s['layout'];
	}

	/* ---------- a form's pieces ---------- */

	private function title( string $setting, array $names = [] ): string {
		$title = (string) $this->s[ $setting ];

		if ( '' === trim( $title ) ) {
			return '';
		}

		$html = Part_Render::html( $this, 'heading', 'ttl', $this->s, ( 'ttl_title' === $setting ? [] : [ 'rf_dual' => '' ] ) + [ 'title' => strtr( esc_html( $title ), $names ) ], [ 'rf-la__title' ] );
		// Words in two parts, or in a pill, are drawn by the server.
		$bind = $names || ! preg_match( '#<\w+ class="refraction-heading-title[^>]*>[^<]*</#', $html ) ? '' : $this->bind( $setting );

		return '' === $bind ? $html : (string) preg_replace( '/(<\w+ class="refraction-heading-title[^"]*")/', '$1' . $bind, $html, 1 );
	}

	/** A button of the Button widget; `$attrs` make it the form's own or the script's. */
	private function button( string $prefix, string $setting, string $class, array $attrs ): string {
		$html = Part_Render::html( $this, 'button', $prefix, $this->s, [ 'text' => (string) $this->s[ $setting ], 'link' => [ 'url' => '' ] ] );
		$html = Part_Render::as_button( $html, $class, $attrs );

		return (string) preg_replace( '/<span class="refraction-button-text"/', '$0' . $this->bind( $setting ), $html, 1 );
	}

	/** One box with its label, help and what is wrong with it. `$box`: name, input, label (HTML), and what the box needs. */
	private function box( string $op, array $box ): string {
		$box += [ 'type' => 'text', 'auto' => '', 'icon' => '', 'hint' => '', 'help' => '', 'required' => true, 'half' => false, 'value' => '', 'options' => [], 'plain' => '', 'help_bind' => '' ];
		$name = $box['name'];
		$id = $this->id_of( $op . '-' . $name );
		$wrong = $op === ( $this->result['op'] ?? '' ) ? (string) ( $this->result['errors'][ $name ] ?? '' ) : '';
		$hidden = 'hidden' === $this->s['label_look'];
		$hint = $hidden && '' !== $box['plain'] ? $box['plain'] : $box['hint'];
		$told = $id . '-error' . ( '' !== $box['help'] ? ' ' . $id . '-help' : '' );
		$attrs = sprintf( ' id="%s" name="%s" aria-describedby="%s"%s%s', esc_attr( $id ), esc_attr( $box['input'] ), esc_attr( $told ), $box['required'] ? ' required' : '', '' !== $wrong ? ' aria-invalid="true"' : '' );
		$optional = $box['required'] ? '' : ' <span class="rf-la__optional">' . esc_html__( '(optional)', 'refraction' ) . '</span>';
		$tick = 'checkbox' === $box['type'];
		$class = 'rf-la__field' . ( $box['half'] ? ' is-half' : '' ) . ( $tick ? ' is-tick' : '' ) . ( 'date' === $box['type'] || 'select' === $box['type'] ? ' is-raised' : '' );

		if ( $tick ) {
			$inner = sprintf( '<label class="rf-la__tick"><input class="rf-la__check" type="checkbox" value="1"%s%s><span>%s</span></label>', $attrs, checked( $box['value'], '1', false ), $box['label'] );
		} else {
			$attrs .= ' class="rf-la__input"' . ( '' !== $box['auto'] ? ' autocomplete="' . esc_attr( $box['auto'] ) . '"' : '' );
			$place = ' placeholder="' . esc_attr( '' !== $hint ? $hint : ' ' ) . '"';

			if ( 'select' === $box['type'] ) {
				$input = '<select' . $attrs . '><option value="">' . esc_html( $hidden || '' !== $hint ? $hint : ( 'float' === $this->s['label_look'] ? '' : __( 'Choose', 'refraction' ) ) ) . '</option>';

				foreach ( $box['options'] as $option ) {
					$input .= '<option value="' . esc_attr( $option ) . '"' . selected( $box['value'], $option, false ) . '>' . esc_html( $option ) . '</option>';
				}

				$input .= '</select>';
			} elseif ( 'textarea' === $box['type'] ) {
				$input = '<textarea rows="4"' . $attrs . $place . '>' . esc_textarea( $box['value'] ) . '</textarea>';
			} else {
				$input = sprintf( '<input type="%s"%s%s%s%s>', esc_attr( $box['type'] ), $attrs, $place, '' !== $box['value'] ? ' value="' . esc_attr( $box['value'] ) . '"' : '', in_array( $box['auto'], [ 'username', 'email' ], true ) ? ' autocapitalize="none" spellcheck="false"' : '' );
			}

			$label = sprintf( '<label class="rf-la__label" for="%s">%s</label>', esc_attr( $id ), $box['label'] . $optional );
			$show = 'password' === $box['type'] ? sprintf( '<button type="button" class="rf-la__show" aria-pressed="false" aria-label="%s" aria-controls="%s" hidden><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/><path class="rf-la__slash" d="M4 20 20 4"/></svg></button>', esc_attr__( 'Show the password', 'refraction' ), esc_attr( $id ) ) : '';
			$icon = 'yes' === $this->s['field_icons'] ? self::icon( $box['icon'] ) : '';
			$inner = 'float' === $this->s['label_look'] ? '<div class="rf-la__box">' . $icon . $input . $label . $show . '</div>' : $label . '<div class="rf-la__box">' . $icon . $input . $show . '</div>';
		}

		if ( 'new-password' === $box['auto'] && 'pass' === $name && 'yes' === $this->s['meter'] ) {
			$inner .= '<div class="rf-la__meter" data-level="' . ( $this->editor ? '3' : '0' ) . '"><i></i><i></i><i></i><i></i><span aria-live="polite">' . ( $this->editor ? esc_html__( 'Good', 'refraction' ) : '' ) . '</span></div>';
		}

		if ( '' !== $box['help'] ) {
			$inner .= sprintf( '<p class="rf-la__help" id="%s-help"%s>%s</p>', esc_attr( $id ), $box['help_bind'], esc_html( $box['help'] ) );
		}

		$inner .= sprintf( '<p class="rf-la__error" id="%s-error"%s>%s</p>', esc_attr( $id ), '' === $wrong ? ' hidden' : '', esc_html( $wrong ) );

		return sprintf( '<div class="%s" data-name="%s">%s</div>', esc_attr( $class ), esc_attr( $name ), $inner );
	}

	private function kept( string $op, string $name ): string {
		return $op === ( $this->result['op'] ?? '' ) ? (string) ( $this->result['values'][ $name ] ?? '' ) : '';
	}

	/** The line under a form that says what came of it. */
	private function status( string $screen ): string {
		$mine = $screen === ( $this->result['screen'] ?? $this->result['op'] ?? '' );
		$message = $mine ? (string) ( $this->result['message'] ?? '' ) : '';
		$class = '' === $message ? '' : ( ! empty( $this->result['ok'] ) ? ' is-good' : ' is-bad' );

		return '<div class="rf-la__status' . $class . '" role="status" aria-live="polite">' . esc_html( $message ) . '</div>';
	}

	private function hidden_boxes( string $op ): string {
		$boxes = [
			'rfla_op' => $op,
			'rfla_id' => $this->get_id(),
			'rfla_post' => Plugin::$instance->documents->get_current() ? Plugin::$instance->documents->get_current()->get_main_id() : get_the_ID(),
			'rfla_nonce' => wp_create_nonce( Account::NONCE ),
		];

		if ( 'back' === $this->s['after_login'] && in_array( $op, [ 'login', 'register', 'social' ], true ) ) {
			// A form sent without a script and drawn again keeps where they came from.
			$asked = $_POST['rfla_back'] ?? $_GET['redirect_to'] ?? ''; // phpcs:ignore WordPress.Security -- only ever used as an address of this site, checked by on_site().
			$back = is_string( $asked ) && '' !== $asked ? sanitize_text_field( wp_unslash( $asked ) ) : (string) wp_get_referer();
			$boxes['rfla_back'] = Account::on_site( $back, '' );
		}

		if ( 'social' === $op ) {
			// No form of Account's: Social answers it, also on a page a cache kept.
			unset( $boxes['rfla_op'], $boxes['rfla_nonce'] );
		}

		if ( 'reset' === $op ) {
			// phpcs:disable WordPress.Security.NonceVerification.Recommended -- checked by Account.
			$boxes['rfla_key'] = isset( $_GET['rfla_key'] ) && is_string( $_GET['rfla_key'] ) ? sanitize_text_field( wp_unslash( $_GET['rfla_key'] ) ) : '';
			$boxes['rfla_login'] = isset( $_GET['rfla_login'] ) && is_string( $_GET['rfla_login'] ) ? sanitize_text_field( wp_unslash( $_GET['rfla_login'] ) ) : '';
			// phpcs:enable
		}

		$html = '';

		foreach ( $boxes as $name => $value ) {
			$html .= '<input type="hidden" name="' . esc_attr( $name ) . '" value="' . esc_attr( (string) $value ) . '">';
		}

		return 'social' === $op ? $html : $html . '<div class="rf-la__more" aria-hidden="true"><label>' . esc_html__( 'Leave this empty', 'refraction' ) . '<input type="text" name="' . esc_attr( Account::TRAP ) . '" tabindex="-1" autocomplete="off"></label></div>';
	}

	private function captcha(): string {
		$forms = 'yes' === $this->s['captcha'] ? Forms_Settings::get() : [];

		if ( ! $forms || ! Captcha::is_configured( $forms ) ) {
			return $this->editor && 'yes' === $this->s['captcha'] ? '<p class="rf-la__note">' . esc_html__( 'The captcha shows once its service and keys are filled in: Submissions > Settings.', 'refraction' ) . '</p>' : '';
		}

		$provider = Captcha::PROVIDERS[ $forms['captcha_provider'] ];

		if ( $this->editor ) {
			return '<p class="rf-la__note">' . esc_html__( 'The captcha stands here on the site.', 'refraction' ) . '</p>';
		}

		wp_enqueue_script( 'refraction-forms-captcha', str_replace( '%s', rawurlencode( $forms['captcha_site_key'] ), $provider['script'] ), [], null, [ 'in_footer' => true, 'strategy' => 'defer' ] ); // phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion

		return '' === $provider['class'] ? '' : sprintf( '<div class="rf-la__captcha %s" data-sitekey="%s"></div>', esc_attr( $provider['class'] ), esc_attr( $forms['captcha_site_key'] ) );
	}

	/** What other plugins add to WordPress's own sign-in and registration. */
	private function others( string $hook ): string {
		if ( 'yes' !== $this->s['other_plugins'] || $this->editor ) {
			return '';
		}

		ob_start();
		do_action( $hook ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.DynamicHooknameFound -- WordPress's own login_form and register_form.

		return '<div class="rf-la__others">' . ob_get_clean() . '</div>';
	}

	private function form( string $op, string $boxes, string $after = '' ): string {
		$steps = $this->in_steps() && in_array( $op, [ 'login', 'register' ], true );
		$waiting = $this->editor && 'yes' === $this->s['waiting_preview'] ? ' is-busy' : '';
		$html = sprintf( '<form class="rf-la__form%s" method="post" action="%s" data-op="%s"%s>', $waiting, esc_url( Account::here() ), esc_attr( $op ), $steps ? ' data-steps="' . ( 'login' === $op ? 1 : (int) $this->s['per_step'] ) . '"' : '' );
		$html .= $this->hidden_boxes( $op );
		$html .= $steps ? '<div class="rf-la__progress" hidden><i></i><span></span></div>' : '';
		$html .= '<div class="rf-la__fields">' . $boxes . '</div>' . $after;
		$html .= '<div class="rf-la__send">' . $this->button( 'btn', $op . '_button', 'rf-la__submit', [ 'type' => 'submit' ] ) . '</div>';

		if ( $steps ) {
			$html .= '<div class="rf-la__walk" hidden>' . $this->button( 'btn', 'next_text', 'rf-la__next', [ 'type' => 'button' ] ) . '<button type="button" class="rf-la__prev rf-la__link"' . $this->bind( 'prev_text' ) . '>' . esc_html( $this->s['prev_text'] ) . '</button></div>';
		}

		return $html . '</form>' . $this->status( $op );
	}

	/** The buttons of Google and Facebook with the word between them and the form, for one side of the form. */
	private function social( string $screen, string $place ): string {
		$s = $this->s;

		if ( $place !== $s['social_place'] || ! in_array( $s['social_screens'], [ 'both', $screen ], true ) ) {
			return '';
		}

		$labels = [];
		$html = '';

		foreach ( Social::chosen( $s ) as $kind ) {
			$ready = Social::is_ready( $kind );

			if ( ! $ready ) {
				$labels[] = Social::providers()[ $kind ]['label'];
			}

			if ( $ready || $this->editor ) {
				$button = $this->button( 'soc', "social_{$kind}_text", 'rf-la__provider is-' . $kind, [ 'type' => 'submit', 'name' => 'rfla_social', 'value' => $kind ] + ( 'icons' === $s['social_layout'] ? [ 'aria-label' => $s[ "social_{$kind}_text" ], 'title' => $s[ "social_{$kind}_text" ] ] : [] ) );
				$html .= (string) preg_replace( '/<span class="refraction-button-text"/', self::$logos[ $kind ] . '$0', $button, 1 );
			}
		}

		if ( '' === $html ) {
			return '';
		}

		$note = $labels && $this->editor ? '<p class="rf-la__note">' . esc_html( sprintf(
			/* translators: %s: Google, Facebook, or both. */
			__( 'Visitors do not see %s yet: fill in the keys in Refraction > Social Sign-In.', 'refraction' ),
			implode( _x( ' and ', 'between two names', 'refraction' ), $labels )
		) ) . '</p>' : '';
		$or = $this->said( 'span', '', 'social_or' );
		$or = '' === $or ? '' : '<div class="rf-la__or">' . $or . '</div>';
		$buttons = $note . '<div class="rf-la__providers">' . $html . '</div>';

		return '<form class="rf-la__social" method="post" action="' . esc_url( Account::here() ) . '">' . $this->hidden_boxes( 'social' ) . ( 'above' === $place ? $buttons . $or : $or . $buttons ) . '</form>';
	}

	/** A form that signs in or makes an account, with Google and Facebook above or below it. */
	private function with_social( string $screen, string $form ): string {
		return $this->social( $screen, 'above' ) . $form . $this->social( $screen, 'below' );
	}

	/** The words that lead to the other form. The panel and the tabs do it in their layouts. */
	private function to( string $screen ): string {
		if ( ! $this->opens() || in_array( $this->s['layout'], [ 'tabs', 'sides', 'fold' ], true ) ) {
			return '';
		}

		$link = trim( (string) $this->s[ "to_{$screen}_link" ] );

		return '' === $link ? '' : '<p class="rf-la__switch">' . $this->said( 'span', '', "to_{$screen}_text" ) . ' <a class="rf-la__link" href="' . $this->link_to( $screen ) . '" rel="nofollow" data-go="' . esc_attr( $screen ) . '"' . $this->bind( "to_{$screen}_link" ) . '>' . esc_html( $link ) . '</a></p>';
	}

	/* ---------- the screens ---------- */

	private function screen( string $name, string $inner, string $now ): string {
		return sprintf( '<section class="rf-la__screen" data-screen="%1$s" id="%2$s"%3$s>%4$s</section>', esc_attr( $name ), esc_attr( $this->id_of( $name ) ), $name === $now ? '' : ' hidden', $inner );
	}

	private function top( string $screen ): string {
		return $this->title( 'login' === $screen ? 'ttl_title' : $screen . '_title' ) . $this->said( 'p', 'rf-la__text', $screen . '_text' );
	}

	private function login_screen(): string {
		$s = $this->s;
		$label = static fn( string $text, string $bind ): string => '<span' . $bind . '>' . esc_html( $text ) . '</span>';
		$plain = 'hidden' === $s['label_look'];
		$boxes = $this->box( 'login', [ 'name' => 'user', 'input' => 'user', 'label' => $label( $s['user_label'], $plain ? '' : $this->bind( 'user_label' ) ), 'plain' => $s['user_label'], 'auto' => 'username', 'icon' => 'person', 'hint' => $s['user_hint'], 'value' => $this->kept( 'login', 'user' ) ] );
		$boxes .= $this->box( 'login', [ 'name' => 'pass', 'input' => 'pass', 'type' => 'password', 'label' => $label( $s['pass_label'], $plain ? '' : $this->bind( 'pass_label' ) ), 'plain' => $s['pass_label'], 'auto' => 'current-password', 'icon' => 'lock' ] );
		$line = 'yes' === $s['remember'] ? '<label class="rf-la__tick"><input class="rf-la__check" type="checkbox" name="remember" value="1"><span' . $this->bind( 'remember_label' ) . '>' . esc_html( $s['remember_label'] ) . '</span></label>' : '';
		$line .= 'yes' === $s['show_lost'] && '' !== trim( $s['lost_link'] ) ? '<a class="rf-la__link" href="' . $this->link_to( 'lost' ) . '" rel="nofollow" data-go="lost"' . $this->bind( 'lost_link' ) . '>' . esc_html( $s['lost_link'] ) . '</a>' : '';

		return $this->top( 'login' ) . $this->with_social( 'login', $this->form( 'login', $boxes, ( '' !== $line ? '<div class="rf-la__line">' . $line . '</div>' : '' ) . $this->others( 'login_form' ) . $this->captcha() ) ) . $this->to( 'register' );
	}

	private function register_screen(): string {
		$note = $this->editor && ! Account::is_open() ? '<p class="rf-la__note">' . esc_html__( 'Visitors do not see this form yet: WordPress has new accounts turned off. Turn on "Anyone can register" in Settings > General.', 'refraction' ) . '</p>' : '';

		return $note . $this->top( 'register' ) . $this->with_social( 'register', $this->form( 'register', $this->register_boxes( 'register', Fields::rows( $this->s['fields'] ) ), $this->others( 'register_form' ) . $this->captcha() ) ) . $this->to( 'login' );
	}

	/** What a new account still needs from somebody who came with Google or Facebook. `$person` none: in Edit Mode. */
	private function finish_screen( ?array $person ): string {
		$missing = Social::missing( $this->s, $person ?? [ 'email' => 'x', 'first' => 'x', 'last' => 'x' ] );

		if ( ! $missing ) {
			$missing = array_intersect_key( Fields::rows( $this->s['fields'] ), [ 'email' => 1 ] );
		}

		return $this->top( 'finish' ) . $this->form( 'finish', $this->register_boxes( 'finish', $missing ) ) . $this->back();
	}

	private function register_boxes( string $op, array $fields ): string {
		$rows = array_values( (array) $this->s['fields'] );
		$ready = Fields::ready();
		$plain = 'hidden' === $this->s['label_look'];
		$boxes = '';

		foreach ( $fields as $name => $field ) {
			$row = $rows[ $field['row'] ] ?? [];
			$type = $field['type'];
			$secret = [ 'password' => 'pass', 'password_again' => 'pass_again' ][ $type ] ?? '';
			$bind = '' !== trim( (string) ( $row['label'] ?? '' ) ) && ! $plain ? $this->bind( 'label', 'fields', $field['row'] + 1 ) : '';
			$label = '<span' . $bind . '>' . esc_html( $field['label'] ) . '</span>';

			if ( 'terms' === $type ) {
				$agree = trim( (string) ( $row['agree'] ?? '' ) );
				$agree = '' !== $agree ? $agree : $field['label'];
				$label = wp_kses( '' !== $agree ? $agree : __( 'I agree to the terms', 'refraction' ), [ 'a' => [ 'href' => true, 'target' => true, 'rel' => true ], 'strong' => [], 'em' => [], 'b' => [], 'i' => [] ] );
			}

			$boxes .= $this->box( $op, [
				'name' => '' !== $secret ? $secret : $name,
				'input' => '' !== $secret ? $secret : 'f[' . $name . ']',
				'type' => $ready[ $type ][1] ?? ( 'terms' === $type ? 'checkbox' : $type ),
				'label' => $label,
				'plain' => $field['label'],
				'auto' => $ready[ $type ][2] ?? '',
				'icon' => $ready[ $type ][3] ?? '',
				'hint' => (string) ( $row['hint'] ?? '' ),
				'help' => (string) ( $row['help'] ?? '' ),
				'help_bind' => $this->bind( 'help', 'fields', $field['row'] + 1 ),
				'required' => $field['required'],
				'half' => 'yes' === ( $row['half'] ?? '' ),
				'options' => $field['options'],
				'value' => $this->kept( $op, $name ),
			] );
		}

		return $boxes;
	}

	private function back(): string {
		return '' === trim( $this->s['back_link'] ) ? '' : '<p class="rf-la__switch"><a class="rf-la__link" href="' . $this->link_to( 'login' ) . '" rel="nofollow" data-go="login"' . $this->bind( 'back_link' ) . '>' . esc_html( $this->s['back_link'] ) . '</a></p>';
	}

	private function lost_screen(): string {
		$box = $this->box( 'lost', [ 'name' => 'user', 'input' => 'user', 'label' => esc_html( $this->s['user_label'] ), 'plain' => $this->s['user_label'], 'auto' => 'username', 'icon' => 'mail', 'hint' => $this->s['user_hint'] ] );

		return $this->top( 'lost' ) . $this->form( 'lost', $box, $this->captcha() ) . $this->back();
	}

	private function reset_screen( ?\WP_User $user ): string {
		$who = $user ? '<input class="rf-la__more" type="text" name="username" value="' . esc_attr( $user->user_login ) . '" autocomplete="username" tabindex="-1" aria-hidden="true" readonly>' : '';

		return $this->top( 'reset' ) . $this->form( 'reset', $who . $this->box( 'reset', [ 'name' => 'pass', 'input' => 'pass', 'type' => 'password', 'label' => esc_html__( 'New password', 'refraction' ), 'plain' => __( 'New password', 'refraction' ), 'auto' => 'new-password', 'icon' => 'lock' ] ) ) . $this->back();
	}

	private function signed_screen(): string {
		$user = wp_get_current_user();
		$names = [ '{name}' => esc_html( $user->display_name ), '{first_name}' => esc_html( '' !== $user->first_name ? $user->first_name : $user->display_name ), '{email}' => esc_html( $user->user_email ) ];
		$text = trim( (string) $this->s['signed_text'] );
		$url = trim( (string) ( $this->s['signed_url']['url'] ?? '' ) );
		$html = $this->title( 'signed_title', false !== strpos( $this->s['signed_title'], '{' ) ? $names : [] );
		$html .= '' !== $text ? '<p class="rf-la__text"' . ( false !== strpos( $text, '{' ) ? '' : $this->bind( 'signed_text' ) ) . '>' . strtr( esc_html( $text ), $names ) . '</p>' : '';
		$html .= '' !== $url ? '<div class="rf-la__send">' . Part_Render::html( $this, 'button', 'btn', $this->s, [ 'text' => $this->s['signed_link'], 'link' => $this->s['signed_url'] ] ) . '</div>' : '';
		$html .= '' !== trim( $this->s['signed_out'] ) ? '<p class="rf-la__switch"><a class="rf-la__link" href="' . esc_url( wp_logout_url( Account::here() ) ) . '"' . $this->bind( 'signed_out' ) . '>' . esc_html( $this->s['signed_out'] ) . '</a></p>' : '';

		return $html;
	}

	/* ---------- around them ---------- */

	private function tab( string $class, string $screen, bool $on, string $role ): string {
		$setting = 'register' === $screen ? 'to_register_link' : 'to_login_link';

		return sprintf( '<a class="%1$s" href="%2$s" rel="nofollow" role="%3$s" %4$s="%5$s" aria-controls="%6$s" data-go="%7$s"%8$s><span%9$s>%10$s</span></a>', esc_attr( $class ), $this->link_to( $screen ), esc_attr( $role ), 'tab' === $role ? 'aria-selected' : 'aria-expanded', $on ? 'true' : 'false', esc_attr( $this->id_of( $screen ) ), esc_attr( $screen ), 'tab' === $role && ! $on ? ' tabindex="-1"' : '', $this->bind( $setting ), esc_html( $this->s[ $setting ] ) );
	}

	/** The panel beside the forms: what it says while somebody signs in, and while they make an account. */
	private function panel( string $now ): string {
		$html = '<div class="rf-la__panel">';

		if ( 'keyhole' === $this->s['panel_shape'] ) {
			$html .= '<svg class="rf-la__shape" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="M100 0a100 100 0 1 0 0 200 100 100 0 0 0 0-200Zm0 44a32 32 0 0 1 17 59l11 49H72l11-49a32 32 0 0 1 17-59Z"/></svg>';
		}

		foreach ( [ 'login' => 'register', 'register' => 'login' ] as $here => $there ) {
			$html .= sprintf( '<div class="rf-la__face" data-face="%s"%s>', esc_attr( $here ), ( 'register' === $now ) === ( 'register' === $here ) ? '' : ' hidden' );
			$html .= $this->opens() ? $this->said( 'p', 'rf-la__panel-title', "to_{$there}_text" ) : '';
			$html .= $this->said( 'p', 'rf-la__panel-text', "panel_{$here}_text" );
			$html .= $this->opens() && '' !== trim( $this->s[ "to_{$there}_link" ] ) ? $this->button( 'pnl', "to_{$there}_link", 'rf-la__cross', [ 'type' => 'button', 'data-go' => $there ] ) : '';
			$html .= '</div>';
		}

		return $html . '</div>';
	}

	private function words_for_script(): string {
		$least = Account::shortest( $this->s );

		return (string) wp_json_encode( [
			'need' => __( 'Fill this in.', 'refraction' ),
			'choose' => __( 'Choose one of the list.', 'refraction' ),
			'tick' => __( 'Tick this to go on.', 'refraction' ),
			'email' => __( 'Enter an email address, for example name@example.com.', 'refraction' ),
			/* translators: %d: number of characters. */
			'short' => sprintf( __( 'Use at least %d characters.', 'refraction' ), $least ),
			'same' => __( 'The two passwords are not the same.', 'refraction' ),
			'failed' => __( 'The site did not answer. Check your connection and try again.', 'refraction' ),
			'show' => __( 'Show the password', 'refraction' ),
			'hide' => __( 'Hide the password', 'refraction' ),
			/* translators: 1: this step, 2: number of steps. */
			'step' => __( 'Step %1$s of %2$s', 'refraction' ),
			'levels' => [ '', __( 'Weak', 'refraction' ), __( 'Fair', 'refraction' ), __( 'Good', 'refraction' ), __( 'Strong', 'refraction' ) ],
			'least' => $least,
		] );
	}

	/** Reads what the address and a form sent without a script ask to show. */
	private function screen_now( ?\WP_User $owner ): string {
		$screens = array_merge( [ 'login' ], $this->opens() ? [ 'register' ] : [], 'yes' === $this->s['show_lost'] ? [ 'lost' ] : [], $owner || $this->editor ? [ 'reset' ] : [], $this->editor || $this->person ? [ 'finish' ] : [], $this->editor ? [ 'signed' ] : [] );
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- only which screen shows.
		$asked = $this->editor ? (string) $this->s['preview'] : ( $this->result['screen'] ?? $this->result['op'] ?? ( isset( $_GET['rfla'] ) && is_string( $_GET['rfla'] ) ? sanitize_key( $_GET['rfla'] ) : '' ) );

		if ( ! $this->editor && ! $this->result ) {
			if ( $owner ) {
				$asked = 'reset';
			} elseif ( ! empty( $_GET['rfla_key'] ) ) {
				$this->result = [ 'ok' => false, 'op' => 'lost', 'message' => __( 'This link no longer works. Ask for a new one.', 'refraction' ) ];
				$asked = 'lost';
			} elseif ( isset( $_GET[ Confirm::DONE ] ) ) {
				$good = '1' === $_GET[ Confirm::DONE ];
				$this->result = [ 'ok' => $good, 'op' => 'login', 'message' => $good ? __( 'Your email address is confirmed. Sign in to go on.', 'refraction' ) : __( 'This link no longer works. Sign in, and we send you a new one.', 'refraction' ) ];
				$asked = 'login';
			}
		}
		// phpcs:enable

		return in_array( $asked, $screens, true ) ? $asked : ( in_array( $this->s['first'], $screens, true ) ? $this->s['first'] : 'login' );
	}

	/** The signed-in person's place: a greeting on the page, a button where the popup's button was. */
	private function render_signed(): string {
		if ( 'nothing' === $this->s['signed_show'] ) {
			return '';
		}

		if ( 'page' === $this->s['display'] ) {
			return '<div class="rf-la__shell"><div class="rf-la__card"><div class="rf-la__main">' . $this->screen( 'signed', $this->signed_screen(), 'signed' ) . '</div></div></div>';
		}

		$url = trim( (string) ( $this->s['signed_url']['url'] ?? '' ) );

		return '<div class="rf-la__open">' . Part_Render::html( $this, 'button', 'opn', $this->s, '' !== $url ? [ 'text' => $this->s['signed_link'], 'link' => $this->s['signed_url'] ] : [ 'text' => $this->s['signed_out'], 'link' => [ 'url' => wp_logout_url( Account::here() ) ] ] ) . '</div>';
	}

	protected function render() {
		$this->s = $this->get_settings_for_display();
		$this->editor = Plugin::$instance->editor->is_edit_mode();
		$this->result = $this->editor ? [] : ( Account::result( $this->get_id() ) ?: Social::result( $this->get_id() ) ); // phpcs:ignore Universal.Operators.DisallowShortTernary.Found
		$this->person = 'finish' === ( $this->result['op'] ?? '' ) ? Social::unfinished( $this->get_id() ) : null;
		$s = $this->s;
		$layout = $s['layout'];
		$two = $this->opens();
		// Without a second form there is nothing to choose between.
		$layout = ! $two && in_array( $layout, [ 'tabs', 'sides', 'fold' ], true ) ? 'card' : ( ! $two && 'sliding' === $layout ? 'split' : $layout );
		$signed = is_user_logged_in() && ! $this->editor;

		if ( $signed && ! defined( 'DONOTCACHEPAGE' ) ) {
			define( 'DONOTCACHEPAGE', true ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals -- the name caching plugins read: this page greets one person.
		}

		$owner = $signed ? null : Account::key_owner();
		$now = $signed ? 'signed' : $this->screen_now( $owner );
		$inner = $signed ? $this->render_signed() : $this->render_forms( $layout, $now, $two, $owner );

		if ( '' === $inner ) {
			return;
		}

		$answered = $this->result || $owner || ( ! $this->editor && isset( $_GET['rfla'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$this->add_render_attribute( 'root', [
			'class' => [ 'rf-la', 'is-' . $layout, 'is-' . $s['display'], 'is-side-' . $s['side'], 'is-edge-' . $s['drawer_side'], 'has-field-' . $s['field_look'], 'has-label-' . $s['label_look'], 'has-tabs-' . $s['tabs_look'], 'has-wait-' . $s['waiting'], 'is-social-' . $s['social_layout'], 'is-social-' . $s['social_look'] ],
			'data-now' => $now,
			'data-first' => $two ? $s['first'] : 'login',
			'data-words' => $this->words_for_script(),
		] + ( $answered ? [ 'data-answered' => 'yes' ] : [] ) );
		echo '<div ' . $this->get_render_attribute_string( 'root' ) . '>' . $inner . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is made.
	}

	private function render_forms( string $layout, string $now, bool $two, ?\WP_User $owner ): string {
		$s = $this->s;
		$sides = 'sides' === $layout;
		$fold = 'fold' === $layout;
		$left = $sides && 'register' === $now ? 'login' : $now;
		$login = $this->screen( 'login', $this->login_screen(), $left );
		$rest = 'yes' === $s['show_lost'] ? $this->screen( 'lost', $this->lost_screen(), $left ) : '';
		$rest .= $owner || $this->editor ? $this->screen( 'reset', $this->reset_screen( $owner ), $left ) : '';
		$rest .= $this->editor ? $this->screen( 'signed', $this->signed_screen(), $left ) : '';
		$rest .= $this->person || $this->editor ? $this->screen( 'finish', $this->finish_screen( $this->person ), $left ) : '';
		$register = $two ? $this->screen( 'register', $this->register_screen(), $sides && 'signed' !== $now ? 'register' : $now ) : '';

		if ( $sides ) {
			$stage = '<div class="rf-la__stage">' . $login . $rest . '</div>' . ( 'signed' === $now ? '' : '<div class="rf-la__stage">' . $register . '</div>' );
		} elseif ( $fold ) {
			$stage = '<div class="rf-la__stage">' . $this->tab( 'rf-la__fold', 'login', 'login' === $now, 'button' ) . $login . $rest . $this->tab( 'rf-la__fold', 'register', 'register' === $now, 'button' ) . $register . '</div>';
		} else {
			$stage = '<div class="rf-la__stage">' . $login . $register . $rest . '</div>';
		}

		$tabs = 'tabs' === $layout ? '<div class="rf-la__tabs" role="tablist" aria-label="' . esc_attr__( 'Sign in or create an account', 'refraction' ) . '">' . $this->tab( 'rf-la__tab', 'login', 'register' !== $now, 'tab' ) . $this->tab( 'rf-la__tab', 'register', 'register' === $now, 'tab' ) . '<i class="rf-la__mark" aria-hidden="true"></i></div>' : '';
		$panel = in_array( $layout, [ 'split', 'sliding' ], true ) ? $this->panel( $now ) : '';
		$pop = 'page' !== $s['display'];
		$close = $pop ? '<button type="button" class="rf-la__close" aria-label="' . esc_attr__( 'Close', 'refraction' ) . '"><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="m5 5 10 10M15 5 5 15"/></svg></button>' : '';
		$card = '<div class="rf-la__card">' . $close . $tabs . '<div class="rf-la__row">' . $panel . '<div class="rf-la__main">' . $stage . '</div></div></div>';

		if ( ! $pop ) {
			return '<div class="rf-la__shell">' . $card . '</div>';
		}

		$open = Part_Render::as_button( Part_Render::html( $this, 'button', 'opn', $s, [ 'link' => [ 'url' => '' ] ] ), 'rf-la__opener', [ 'type' => 'button', 'aria-haspopup' => 'dialog' ] );
		$open = (string) preg_replace( '/<span class="refraction-button-text"/', '$0' . $this->bind( 'opn_text' ), $open, 1 );
		$tag = $this->editor ? 'div' : 'dialog';

		return '<div class="rf-la__open">' . $open . '</div><' . $tag . ' class="rf-la__shell" aria-label="' . esc_attr( wp_strip_all_tags( (string) $s['opn_text'] ) ) . '">' . $card . '</' . $tag . '>';
	}
}

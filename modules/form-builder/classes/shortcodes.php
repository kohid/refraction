<?php
namespace Refraction\Modules\FormBuilder\Classes;

use Refraction\Plugin;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The public side: [refraction_form collection="slug"] prints the submission form, [refraction_records collection="slug"
 * status="published" view="cards|table"] prints the records the owner chose to show.
 *
 * Both only work for a collection that opted in (public_form / public_list). A submission is checked with a nonce, an
 * optional honeypot, a minimum fill time and a per-visitor hourly limit (all set in the collection's Advanced tab), the
 * form's opening window and submission cap, then validated by Schema, its uploads checked by Uploads, and stored. The
 * public list shows only fields marked "Show publicly".
 */
class Shortcodes {

	const ACTION_SUBMIT = 'refraction_fb_submit';
	const ACTION_TOKEN = 'refraction_fb_token';
	const ACTION_ADDRESS = 'refraction_fb_address';
	const ACTION_PROMO = 'refraction_fb_promo';
	const ACTION_SIGNIN = 'refraction_fb_signin';

	/** Promo code tries a connection may make in ten minutes (0.159.0), so codes can not be guessed one by one. */
	const PROMO_TRIES = 20;

	private Collections $collections;
	private Records $records;
	private Uploads $uploads;
	private bool $styled = false;

	public function __construct( Collections $collections, Records $records ) {
		$this->collections = $collections;
		$this->records = $records;
		$this->uploads = new Uploads();

		add_shortcode( 'refraction_form', [ $this, 'form' ] );
		add_shortcode( 'refraction_records', [ $this, 'list' ] );
		add_action( 'admin_post_nopriv_' . self::ACTION_SUBMIT, [ $this, 'handle_submit' ] );
		add_action( 'admin_post_' . self::ACTION_SUBMIT, [ $this, 'handle_submit' ] );
		add_action( 'wp_ajax_nopriv_' . self::ACTION_TOKEN, [ $this, 'fresh_token' ] );
		add_action( 'wp_ajax_' . self::ACTION_TOKEN, [ $this, 'fresh_token' ] );
		add_action( 'wp_ajax_nopriv_' . self::ACTION_ADDRESS, [ $this, 'address_search' ] );
		add_action( 'wp_ajax_' . self::ACTION_ADDRESS, [ $this, 'address_search' ] );
		add_action( 'wp_ajax_nopriv_' . self::ACTION_PROMO, [ $this, 'promo_check' ] );
		add_action( 'wp_ajax_' . self::ACTION_PROMO, [ $this, 'promo_check' ] );
		add_action( 'wp_ajax_nopriv_' . self::ACTION_SIGNIN, [ $this, 'signin' ] );
		add_action( 'wp_ajax_' . self::ACTION_SIGNIN, [ $this, 'signin' ] );
		add_action( 'wp_ajax_' . self::ACTION_EMAIL_PREVIEW, [ $this, 'email_preview' ] );
	}

	/**
	 * The addresses of an Address field that match what the visitor typed (0.123.0), for a list too long to send with
	 * the page. This site searches its own list: no outside service. Only for a form that takes submissions, and only the
	 * best few matches of at least two letters.
	 */
	public function address_search(): void {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- Read only, like the form itself.
		$slug = isset( $_GET['collection'] ) ? Schema::slug( wp_unslash( $_GET['collection'] ) ) : '';
		$key = isset( $_GET['field'] ) ? Schema::key( wp_unslash( $_GET['field'] ) ) : '';
		$typed = isset( $_GET['q'] ) ? substr( sanitize_text_field( wp_unslash( $_GET['q'] ) ), 0, 80 ) : '';
		// phpcs:enable
		$definition = '' !== $slug ? $this->collections->get( $slug ) : null;
		$field = $definition && $definition['public_form'] && '' !== $key ? Schema::field( $definition, $key ) : null;

		// The editor's preview tries a field that is not saved yet: its settings come with the question (editors only).
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Checked just below.
		if ( ! $field && isset( $_GET['preview'] ) && current_user_can( 'edit_posts' ) && check_ajax_referer( self::ACTION_ADDRESS, 'nonce', false ) ) {
			// phpcs:disable WordPress.Security.NonceVerification.Recommended
			$field = Schema::clean_field( [
				'type' => 'address',
				'label' => 'Preview',
				'address_source' => sanitize_key( wp_unslash( $_GET['source'] ?? '' ) ),
				'address_near' => sanitize_text_field( wp_unslash( $_GET['near'] ?? '' ) ),
				'address_country' => sanitize_text_field( wp_unslash( $_GET['country'] ?? '' ) ),
				'address_max' => absint( $_GET['max'] ?? 8 ),
			] );
			// phpcs:enable
		}

		if ( ! $field || 'address' !== $field['type'] ) {
			wp_send_json_error( null, 404 );
		}

		if ( strlen( trim( $typed ) ) < max( 2, (int) $field['address_min'] ) ) {
			wp_send_json_success( [ 'items' => [] ] );
		}

		// Each with its parts (0.165.0): a picked one fills the field's City, State and Zip boxes.
		$places = Address::suggest_places( $field, $typed );
		wp_send_json_success( [ 'items' => array_column( $places, 'label' ), 'places' => $places ] );
	}

	/**
	 * Whether a typed promo code is good (0.159.0), for the Apply button: the code's discount, or the message saying why
	 * not. The codes stay on the server; a connection gets PROMO_TRIES tries in ten minutes.
	 */
	public function promo_check(): void {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- Read only, like the form itself.
		$slug = isset( $_GET['collection'] ) ? Schema::slug( wp_unslash( $_GET['collection'] ) ) : '';
		$key = isset( $_GET['field'] ) ? Schema::key( wp_unslash( $_GET['field'] ) ) : '';
		$typed = isset( $_GET['code'] ) ? sanitize_text_field( wp_unslash( $_GET['code'] ) ) : '';
		$base = isset( $_GET['base'] ) && is_numeric( $_GET['base'] ) ? (float) $_GET['base'] : null;
		// phpcs:enable
		$definition = '' !== $slug ? $this->collections->get( $slug ) : null;
		$field = $definition && $definition['public_form'] && '' !== $key ? Schema::field( $definition, $key ) : null;

		nocache_headers();

		if ( ! $field || 'promo' !== $field['type'] ) {
			wp_send_json_error( null, 404 );
		}

		$ip = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
		$limit = 'rfb_promo_' . md5( $slug . '|' . $ip );
		$tries = (int) get_transient( $limit );

		if ( $tries >= self::PROMO_TRIES ) {
			wp_send_json_success( [ 'ok' => false, 'message' => __( 'Too many tries. Please wait a few minutes.', 'refraction' ) ] );
		}

		set_transient( $limit, $tries + 1, 10 * MINUTE_IN_SECONDS );
		wp_send_json_success( self::promo_answer( $field, Schema::promo_check( $field, $typed, self::promo_uses( $slug )[ $key ] ?? [], $base ) ) );
	}

	/** A promo check as the script reads it: ok with the code, kind and value (and the lowest total), or the message. */
	public static function promo_answer( array $field, array $check ): array {
		if ( $check['ok'] ) {
			return [ 'ok' => true, 'code' => $check['code'], 'kind' => $check['kind'], 'value' => $check['value'], 'min' => $check['min_total'] ];
		}

		$messages = [
			'expired' => __( 'This code has expired.', 'refraction' ),
			'used' => __( 'This code has been used up.', 'refraction' ),
			/* translators: %s: the lowest total, a number. */
			'min' => sprintf( __( 'This code needs a total of at least %s.', 'refraction' ), (string) ( $check['min_total'] ?? '' ) ),
		];

		return [ 'ok' => false, 'message' => $messages[ $check['reason'] ?? '' ] ?? $field['promo_bad'] ];
	}

	/** Times each promo code of a form was used (0.159.0): field key => CODE => n. */
	public static function promo_uses( string $slug ): array {
		$all = get_option( 'refraction_fb_promo_uses', [] );

		return is_array( $all[ $slug ] ?? null ) ? $all[ $slug ] : [];
	}

	/** Counts the promo codes a saved submission used. */
	private static function count_promo_uses( string $slug, array $definition, array $values ): void {
		$all = get_option( 'refraction_fb_promo_uses', [] );
		$all = is_array( $all ) ? $all : [];
		$changed = false;

		foreach ( Schema::flat( $definition['fields'] ) as $field ) {
			$code = 'promo' === $field['type'] ? Schema::promo_code( $values[ $field['key'] ] ?? '' ) : '';

			if ( '' !== $code ) {
				$all[ $slug ][ $field['key'] ][ $code ] = (int) ( $all[ $slug ][ $field['key'] ][ $code ] ?? 0 ) + 1;
				$changed = true;
			}
		}

		if ( $changed ) {
			update_option( 'refraction_fb_promo_uses', $all, false );
		}
	}

	/**
	 * A fresh nonce and time token for a form on a page that came from a page cache (LiteSpeed and the like keep the
	 * page for days, while a nonce lasts a day): frontend.js asks for them when the page is older than a few minutes.
	 * Only for a collection that takes submissions; it reveals nothing else.
	 */
	public function fresh_token(): void {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- This hands out the nonce.
		$slug = isset( $_REQUEST['collection'] ) ? Schema::slug( wp_unslash( $_REQUEST['collection'] ) ) : '';
		$definition = '' !== $slug ? $this->collections->get( $slug ) : null;

		nocache_headers();

		if ( ! $definition || ! $definition['public_form'] ) {
			wp_send_json_error( null, 404 );
		}

		wp_send_json_success( [ 'nonce' => wp_create_nonce( self::ACTION_SUBMIT . $slug ), 't' => $this->time_token(), 'issued' => time() ] );
	}

	/**
	 * The Account field's Sign in button (0.166.0): signs the visitor in without leaving the form, so nothing they filled
	 * in is lost, and answers with their details for the form to fill in. Only for a form with an Account field that
	 * offers Sign in; the form's nonce is checked and wrong tries count against the same limit as on submit.
	 */
	public function signin(): void {
		nocache_headers();
		// phpcs:disable WordPress.Security.NonceVerification.Missing -- Checked below against the form's own nonce.
		$slug = isset( $_POST['collection'] ) ? Schema::slug( wp_unslash( $_POST['collection'] ) ) : ( isset( $_GET['collection'] ) ? Schema::slug( wp_unslash( $_GET['collection'] ) ) : '' ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$definition = '' !== $slug ? $this->collections->get( $slug ) : null;
		$field = null;

		foreach ( $definition ? Schema::flat( $definition['fields'] ) : [] as $candidate ) {
			if ( 'account' === $candidate['type'] && in_array( 'signin', $candidate['account']['tabs'], true ) ) {
				$field = $candidate;
				break;
			}
		}

		if ( ! $definition || ! $definition['public_form'] || ! $field ) {
			wp_send_json_error( [ 'message' => __( 'This form does not offer signing in.', 'refraction' ) ], 404 );
		}

		$nonce = isset( $_POST['_rfb_nonce'] ) ? sanitize_text_field( wp_unslash( $_POST['_rfb_nonce'] ) ) : '';

		if ( ! is_user_logged_in() && ! wp_verify_nonce( $nonce, self::ACTION_SUBMIT . $slug ) ) {
			wp_send_json_error( [ 'message' => __( 'This page has expired. Please reload it and try again.', 'refraction' ) ], 403 );
		}

		$user = is_user_logged_in() ? wp_get_current_user() : null;

		if ( ! $user ) {
			$login = isset( $_POST['login'] ) && is_scalar( $_POST['login'] ) ? trim( substr( (string) wp_unslash( $_POST['login'] ), 0, 200 ) ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- A username or email, checked by WordPress.
			$password = isset( $_POST['password'] ) && is_scalar( $_POST['password'] ) ? substr( (string) wp_unslash( $_POST['password'] ), 0, 200 ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- A password is kept as typed.
			// phpcs:enable

			if ( '' === $login || '' === $password ) {
				wp_send_json_error( [ 'message' => __( 'Enter your username or email address and your password.', 'refraction' ) ], 400 );
			}

			if ( Account::too_many() ) {
				wp_send_json_error( [ 'message' => __( 'Too many tries. Please wait a few minutes.', 'refraction' ) ], 429 );
			}

			$user = Account::authenticate( $login, $password );

			if ( ! $user ) {
				wp_send_json_error( [ 'message' => __( 'The username, email or password is not right.', 'refraction' ) ], 401 );
			}

			Account::sign_in( (int) $user->ID );
		}

		$set = $field['account'];

		wp_send_json_success( [
			'name' => $user->display_name,
			'details' => $set['fill'] ? Account::details( $user ) : [],
		] );
	}

	public static function enqueue(): void {
		static $done = false;

		if ( $done ) {
			return;
		}

		$done = true;
		$min = Utils::is_script_debug() ? '' : '.min';
		wp_enqueue_style( 'refraction-form-builder-front', REFRACTION_ASSETS_URL . 'css/modules/form-builder/front' . $min . '.css', [], REFRACTION_VERSION );
		wp_enqueue_script( 'refraction-form-builder-front', REFRACTION_ASSETS_URL . 'js/form-builder-frontend' . $min . '.js', [], REFRACTION_VERSION, true );
	}

	private function notice( string $message, string $type = 'info' ): string {
		return '<div class="rfb-front"><div class="rfb-alert rfb-alert-' . esc_attr( $type ) . '" role="status">' . esc_html( $message ) . '</div></div>';
	}

	/** Shown to administrators only, so a typo in the shortcode is easy to find; visitors see nothing. */
	private function admin_notice( string $message ): string {
		return current_user_can( 'manage_options' ) ? $this->notice( $message, 'warning' ) : '';
	}

	private function now(): string {
		return wp_date( 'Y-m-d H:i' );
	}

	/** open | not_yet | closed | full | login */
	private function availability( array $definition ): string {
		$settings = $definition['settings'];
		$state = Settings::availability( $settings, $this->now(), '' !== $settings['opens'] || $settings['max_submissions'] > 0 ? $this->records->count( $definition['slug'] ) : 0 );

		$state = 'open' === $state && $settings['require_login'] && ! is_user_logged_in() ? 'login' : $state;

		/**
		 * Whether the form takes a submission now: open, not_yet, closed, full, login, or denied (the visitor may not
		 * use it, as an event form for staff only).
		 *
		 * @param string $state
		 * @param array  $definition
		 */
		return (string) apply_filters( 'refraction/form_builder/availability', $state, $definition );
	}

	// ---------------------------------------------------------------- after sending

	/**
	 * What the visitor sees after sending (0.147.0): a check, the heading, the message, the reference in its own box
	 * (with a Copy button and a note) and a link to send another. Styled by the Form Canvas widget, which also shows it
	 * in the editor with a sample reference.
	 *
	 * @param array  $definition The collection.
	 * @param string $reference  The record's reference ('' when the form gives none).
	 * @param string $again      Where "send another" goes ('' for no link).
	 */
	public static function done_html( array $definition, string $reference, string $again = '' ): string {
		$settings = $definition['settings'];
		$message = nl2br( esc_html( (string) $definition['success_message'] ) );
		$inline = false !== strpos( $message, '{reference}' );
		$number = '<strong class="rfb-reference">' . esc_html( $reference ) . '</strong>';
		$message = str_replace( '{reference}', '' !== $reference ? $number : '', $message );
		$heading = (string) ( $settings['done_heading'] ?? '' );
		// rfb-alert-success stays for older custom CSS and scripts; .rfb-done sets the look.
		$html = '<div class="rfb-done rfb-alert rfb-alert-success" role="status">'
			. '<span class="rfb-done__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="1em" height="1em"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>'
			. ( '' !== $heading ? '<p class="rfb-done__heading">' . esc_html( $heading ) . '</p>' : '' )
			. ( '' !== trim( wp_strip_all_tags( $message ) ) || $inline ? '<div class="rfb-done__message">' . apply_filters( 'refraction/form_builder/success_html', $message, $definition ) . '</div>' : '' );

		if ( '' !== $reference && ( ! $inline || ! empty( $settings['done_ref_box'] ) ) ) {
			$label = (string) ( $settings['done_ref_label'] ?? '' );
			$note = (string) ( $settings['done_note'] ?? '' );
			$html .= '<div class="rfb-done__ref">'
				. ( '' !== $label ? '<span class="rfb-done__ref-label">' . esc_html( $label ) . '</span>' : '' )
				. '<span class="rfb-done__ref-row">' . $number
				. ( ! empty( $settings['done_copy'] ) ? '<button type="button" class="rfb-done__copy" data-rfb-copy="' . esc_attr( $reference ) . '" data-rfb-copied="' . esc_attr__( 'Copied', 'refraction' ) . '">' . esc_html__( 'Copy', 'refraction' ) . '</button>' : '' )
				. '</span>'
				. ( '' !== $note ? '<span class="rfb-done__ref-note">' . esc_html( $note ) . '</span>' : '' )
				. '</div>';
		}

		$again_text = (string) ( $settings['done_again'] ?? '' );

		if ( '' !== $again_text && '' !== $again ) {
			$html .= '<a class="rfb-done__again" href="' . esc_url( $again ) . '">' . esc_html( $again_text ) . '</a>';
		}

		return $html . '</div>';
	}

	// ---------------------------------------------------------------- form

	public function form( $atts ): string {
		$atts = shortcode_atts( [ 'collection' => '', 'fill' => '' ], (array) $atts, 'refraction_form' );
		$definition = $this->collections->get( Schema::slug( $atts['collection'] ) );

		if ( ! $definition ) {
			return $this->admin_notice( __( 'Refraction form: that collection does not exist.', 'refraction' ) );
		}

		if ( ! $definition['public_form'] ) {
			return $this->admin_notice( __( 'Refraction form: turn on "Accept submissions from visitors" in the collection design first.', 'refraction' ) );
		}

		self::enqueue();
		$slug = $definition['slug'];
		$settings = $definition['settings'];
		$anchor = 'rfb-form-' . $slug;
		$style = $definition['style'];
		$wrap = '<div class="rfb-front rfb-form-wrap ' . esc_attr( Style::classes( $style ) ) . '" id="' . esc_attr( $anchor ) . '" style="' . esc_attr( Style::inline( $style ) ) . '">';
		$css = Field_Style::css( $definition, '#' . $anchor ) . Style::scoped_css( $style, '#' . $anchor );
		$wrap .= '' !== $css ? '<style>' . $css . '</style>' : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Sanitised by Css_Sanitizer; no markup survives it.

		// phpcs:ignore WordPress.Security.NonceVerification.Recommended
		if ( isset( $_GET['rfb_done'] ) && $slug === sanitize_text_field( wp_unslash( $_GET['rfb_done'] ) ) ) {
			/**
			 * The success message after a submission (escaped text); modules can add to it, such as a link to the event
			 * an event form made.
			 *
			 * @param string $html
			 * @param array  $definition
			 */
			// The booking reference (0.90.0) comes back in the address; only a well-formed one is shown.
			$reference = isset( $_GET['rfb_ref'] ) ? strtoupper( sanitize_text_field( wp_unslash( $_GET['rfb_ref'] ) ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			$reference = Settings::is_reference( $reference ) ? $reference : '';
			$again = remove_query_arg( [ 'rfb_done', 'rfb_ref' ] ) . '#' . $anchor;

			return $wrap . self::done_html( $definition, $reference, $again ) . '</div>';
		}

		$availability = $this->availability( $definition );

		if ( 'login' === $availability ) {
			return $wrap . '<div class="rfb-alert rfb-alert-info" role="status">' . sprintf( /* translators: %s: login link. */ esc_html__( 'Please %s to use this form.', 'refraction' ), '<a href="' . esc_url( wp_login_url( get_permalink() ?: home_url( '/' ) ) ) . '">' . esc_html__( 'log in', 'refraction' ) . '</a>' ) . '</div></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}

		if ( 'denied' === $availability ) {
			return $wrap . '<div class="rfb-alert rfb-alert-info" role="status">' . esc_html__( 'This form is only for the site\'s staff.', 'refraction' ) . '</div></div>';
		}

		if ( 'open' !== $availability ) {
			return $wrap . '<div class="rfb-alert rfb-alert-info" role="status">' . esc_html( $settings['closed_message'] ) . '</div></div>';
		}

		$state = $this->read_state();
		$values = $state && $state['collection'] === $slug ? $state['values'] : $this->prefill( $definition, (string) $atts['fill'] );
		$errors = $state && $state['collection'] === $slug ? $state['errors'] : [];
		$out = $wrap;

		if ( $errors ) {
			$out .= '<div class="rfb-alert rfb-alert-error" role="alert">' . esc_html( ! empty( $errors['_form'] ) ? $errors['_form'] : __( 'Please fix the highlighted fields.', 'refraction' ) ) . '</div>';
		}

		$steps = Schema::steps( $definition );
		$ctx = [ 'hidden' => $this->hidden_values( $definition ), 'type_styles' => $definition['type_styles'], 'money' => $settings, 'collection' => $slug ];
		$i18n = self::step_i18n() + [
			'required' => __( 'This field is required.', 'refraction' ),
			'pickOne' => __( 'Please choose at least one.', 'refraction' ),
			/* translators: %d: how many choices. */
			'pickMin' => __( 'Please choose at least %d.', 'refraction' ),
			/* translators: %d: how many characters. */
			'charsMin' => __( 'Please write at least %d characters.', 'refraction' ),
			'badPhone' => __( 'Enter a valid phone number.', 'refraction' ),
			/* translators: %d: how many rows. */
			'addRows' => __( 'Add at least %d.', 'refraction' ),
			'removeFile' => __( 'Remove %s', 'refraction' ),
			'countrySearch' => __( 'Search countries', 'refraction' ),
			'pickerClear' => __( 'Clear', 'refraction' ),
			'pickerToday' => __( 'Today', 'refraction' ),
			'pickerNow' => __( 'Now', 'refraction' ),
			'pickerCheckout' => __( 'Now choose the check-out day', 'refraction' ),
			'pickerNight' => __( '1 night', 'refraction' ),
			/* translators: %d: number of nights. */
			'pickerNights' => __( '%d nights', 'refraction' ),
			'pickerOneWay' => __( 'One way (choose a return day, or not)', 'refraction' ),
			/* translators: %d: number of days between departure and return. */
			'pickerReturn' => __( 'Return, %d days away', 'refraction' ),
			/* translators: %d: number of days chosen. */
			'pickerPicks' => __( '%d days', 'refraction' ),
			/* translators: 1: days chosen, 2: most days. */
			'pickerPicksOf' => __( '%1$d of %2$d days', 'refraction' ),
			'countryNone' => __( 'No country matches.', 'refraction' ),
			'listSearch' => __( 'Search', 'refraction' ),
			'listNone' => __( 'Nothing matches.', 'refraction' ),
			'partDay' => __( 'Day', 'refraction' ),
			'partMonth' => __( 'Month', 'refraction' ),
			'partYear' => __( 'Year', 'refraction' ),
			'partsAll' => __( 'Choose the day, the month and the year.', 'refraction' ),
			'daysBack' => __( 'Earlier days', 'refraction' ),
			'daysOn' => __( 'Later days', 'refraction' ),
			'tooBig' => __( '%s is larger than the allowed size.', 'refraction' ),
			'badType' => __( '%s is not an allowed file type.', 'refraction' ),
			'tooMany' => __( 'You can choose at most %d files.', 'refraction' ),
			'number' => __( 'Enter a number.', 'refraction' ),
			'lowest' => __( 'The lowest allowed value is %s.', 'refraction' ),
			'highest' => __( 'The highest allowed value is %s.', 'refraction' ),
			'progress' => __( 'Form progress', 'refraction' ),
			'closedDay' => __( 'That day is not available. Please choose another date.', 'refraction' ),
			'hours' => __( 'Choose a time between %1$s and %2$s.', 'refraction' ),
			'yes' => __( 'Yes', 'refraction' ),
		];

		$doc_id = Editor_Forms::doc_for( $slug );

		// A form built in the page editor prints its page inside the form; its field widgets read the answers and errors here.
		if ( $doc_id ) {
			Editor_Forms::begin( [ 'definition' => $definition, 'keys' => (array) get_post_meta( $doc_id, Editor_Forms::META_KEYS, true ), 'values' => $values, 'errors' => $errors, 'ctx' => $ctx ] );
			ob_start();
			$this->form_open( $slug, $settings, $i18n, 'rfb-form-editor' );
			// Printed live (see Form_Document::print_elements), and no field is put off as a cached placeholder either.
			add_filter( 'refraction/element/should_render_shortcode', '__return_false', 999 );
			// On the Form page's own address the builder's recursion guard would print nothing: the page is printed
			// directly (Form_Document::print_elements prints its elements as usual while this form is rendering).
			$frontend = Plugin::$instance->frontend;
			echo get_the_ID() === $doc_id ? $frontend->get_builder_content( $doc_id, true ) : $frontend->get_builder_content_for_display( $doc_id, true ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Rendered by the editor's own widgets.
			remove_filter( 'refraction/element/should_render_shortcode', '__return_false', 999 );

			if ( ! Editor_Forms::has_submit( (array) json_decode( (string) get_post_meta( $doc_id, '_refraction_data', true ), true ) ) ) {
				echo '<div class="rfb-actions"><button type="submit" class="rfb-btn rfb-btn-primary rfb-submit">' . esc_html( $settings['submit_text'] ) . '</button></div>';
			}

			echo '</form>';
			Editor_Forms::end();

			return $out . ob_get_clean() . '</div>';
		}

		ob_start();
		$this->form_open( $slug, $settings, $i18n, 'rfb-form' );

		foreach ( $steps as $step ) {
			echo '<section class="rfb-step" data-rfb-step data-rfb-title="' . esc_attr( $step['title'] ) . '">';
			echo count( $steps ) > 1 && $step['step'] ? Field_Renderer::step_head( $step['step'] ) : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts.
			echo '<div class="rfb-form-grid">';
			Field_Renderer::render_fields( $step['fields'], $values, 'values', $errors, $ctx );
			echo '</div></section>';
		}

		echo '<div class="rfb-actions"><button type="submit" class="rfb-btn rfb-btn-primary rfb-submit">' . esc_html( $settings['submit_text'] ) . '</button></div></form>';

		return $out . ob_get_clean() . '</div>';
	}

	/** The opening form tag with everything the submit handler checks (action, collection, time token, honeypot, nonce). */
	/** The steps' texts, for the form's script and for the Steps widget's preview in the editor (0.100.0). */
	public static function step_i18n(): array {
		return [
			/* translators: 1: this step, 2: how many steps. */
			'step' => __( 'Step %1$d of %2$d', 'refraction' ),
			/* translators: 1: this step, 2: how many steps. */
			'stepShort' => __( 'Step %1$d/%2$d', 'refraction' ),
			/* translators: 1: this step, 2: how many steps. */
			'ofSteps' => __( '%1$d of %2$d', 'refraction' ),
			/* translators: %s: the next step's title. */
			'nextStep' => __( 'Next: %s', 'refraction' ),
			'lastStep' => __( 'Last step', 'refraction' ),
			'stepsLabel' => __( 'Steps', 'refraction' ),
			'stepDone' => __( 'Completed', 'refraction' ),
			'stepNow' => __( 'In progress', 'refraction' ),
			'stepTodo' => __( 'Not started', 'refraction' ),
			'stepAllSet' => __( 'All set!', 'refraction' ),
			'stepChange' => __( 'Change if needed', 'refraction' ),
			'stepFill' => __( 'Fill in the details', 'refraction' ),
		];
	}

	private function form_open( string $slug, array $settings, array $i18n, string $class ): void {
		echo '<form class="' . esc_attr( $class ) . '" method="post" enctype="multipart/form-data" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" novalidate data-rfb-form data-rfb-issued="' . esc_attr( (string) time() ) . '" data-rfb-token-url="' . esc_url( add_query_arg( [ 'action' => self::ACTION_TOKEN, 'collection' => $slug ], admin_url( 'admin-ajax.php' ) ) ) . '" data-rfb-progress="' . esc_attr( $settings['progress'] ) . '" data-rfb-next="' . esc_attr( $settings['next_text'] ) . '" data-rfb-back="' . esc_attr( $settings['back_text'] ) . '" data-rfb-money="' . esc_attr( (string) wp_json_encode( Money::js( Money::config( $settings ) ) ) ) . '" data-rfb-i18n="' . esc_attr( (string) wp_json_encode( $i18n ) ) . '">';
		echo '<input type="hidden" name="action" value="' . esc_attr( self::ACTION_SUBMIT ) . '"><input type="hidden" name="collection" value="' . esc_attr( $slug ) . '"><input type="hidden" name="rfb_t" value="' . esc_attr( $this->time_token() ) . '">';

		if ( $settings['honeypot'] ) {
			echo '<div class="rfb-hp" aria-hidden="true"><label>' . esc_html__( 'Leave this field empty', 'refraction' ) . '<input type="text" name="rfb_website" tabindex="-1" autocomplete="off"></label></div>';
		}

		wp_nonce_field( self::ACTION_SUBMIT . $slug, '_rfb_nonce' );
	}

	/**
	 * Answers the form opens with (0.90.0): the shortcode's fill="key=value;key=value" (Form Canvas writes it), then
	 * ?fill_key=value in the page address. Only top-level fields; visitors can change them, and the server checks them on
	 * submit like any answer.
	 */
	private function prefill( array $definition, string $fill ): array {
		$pairs = [];

		foreach ( explode( ';', $fill ) as $pair ) {
			$parts = explode( '=', $pair, 2 );

			if ( 2 === count( $parts ) ) {
				$pairs[ Schema::key( $parts[0] ) ] = trim( $parts[1] );
			}
		}

		foreach ( $_GET as $name => $value ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			if ( is_string( $name ) && 0 === strpos( $name, 'fill_' ) && is_scalar( $value ) ) {
				$pairs[ Schema::key( substr( $name, 5 ) ) ] = Schema::text( wp_unslash( (string) $value ), 255 );
			}
		}

		$values = [];

		foreach ( Schema::flat( $definition['fields'] ) as $field ) {
			$key = $field['key'];

			if ( ! isset( $pairs[ $key ] ) || '' === $pairs[ $key ] || ! Schema::has_value( $field['type'] ) || in_array( $field['type'], [ 'group', 'repeater', 'name', 'file', 'signature', 'total' ], true ) ) {
				continue;
			}

			$value = $pairs[ $key ];

			if ( 'choice_set' === $field['type'] || 'checkbox' === $field['type'] ) {
				$values[ $key ] = array_map( 'trim', explode( ',', $value ) );
			} else {
				$values[ $key ] = $value;
			}
		}

		return $values;
	}

	/** Values for hidden fields that read from the request (query string, page address, referrer, user, date). */
	private function hidden_values( array $definition ): array {
		$resolved = [];

		foreach ( Schema::walk( $definition['fields'] ) as $field ) {
			if ( 'hidden' !== $field['type'] ) {
				continue;
			}

			switch ( $field['source'] ) {
				case 'query':
					// phpcs:ignore WordPress.Security.NonceVerification.Recommended
					$param = Schema::key( $field['default'] );
					$resolved[ $field['key'] ] = '' !== $param && isset( $_GET[ $param ] ) && is_scalar( $_GET[ $param ] ) ? Schema::text( wp_unslash( $_GET[ $param ] ), 255 ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
					break;
				case 'page_url':
					$resolved[ $field['key'] ] = Schema::text( esc_url_raw( remove_query_arg( [ 'rfb_e', 'rfb_done' ], home_url( add_query_arg( [] ) ) ) ), 255 );
					break;
				case 'referrer':
					$resolved[ $field['key'] ] = Schema::text( (string) wp_get_raw_referer(), 255 );
					break;
				case 'user_id':
					$resolved[ $field['key'] ] = is_user_logged_in() ? (string) get_current_user_id() : '';
					break;
				case 'user_email':
					$user = wp_get_current_user();
					$resolved[ $field['key'] ] = $user->exists() ? $user->user_email : '';
					break;
				case 'date':
					$resolved[ $field['key'] ] = wp_date( 'Y-m-d' );
					break;
				default:
					$resolved[ $field['key'] ] = $field['default'];
			}
		}

		return $resolved;
	}

	private function time_token(): string {
		$time = time();

		return $time . '.' . substr( wp_hash( 'rfb-time' . $time ), 0, 16 );
	}

	private function time_ok( string $token, int $minimum ): bool {
		$parts = explode( '.', $token, 2 );

		if ( 2 !== count( $parts ) || ! ctype_digit( $parts[0] ) || ! hash_equals( substr( wp_hash( 'rfb-time' . $parts[0] ), 0, 16 ), $parts[1] ) ) {
			return false;
		}

		$age = time() - (int) $parts[0];

		return $age >= $minimum && $age <= DAY_IN_SECONDS * 2;
	}

	/** Errors and the visitor's input travel through a short-lived transient named by a random token in the URL. */
	private function read_state(): ?array {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$token = isset( $_GET['rfb_e'] ) ? preg_replace( '/[^a-zA-Z0-9]/', '', wp_unslash( $_GET['rfb_e'] ) ) : '';
		$state = '' !== $token ? get_transient( 'rfb_state_' . $token ) : false;

		return is_array( $state ) ? $state : null;
	}

	private function over_limit( int $limit ): bool {
		if ( $limit < 1 ) {
			return false;
		}

		$ip = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
		$key = 'rfb_rate_' . substr( wp_hash( $ip ), 0, 20 );
		$count = (int) get_transient( $key );

		if ( $count >= $limit ) {
			return true;
		}

		set_transient( $key, $count + 1, HOUR_IN_SECONDS );

		return false;
	}

	public function handle_submit(): void {
		// phpcs:disable WordPress.Security.NonceVerification.Missing -- The nonce is verified below, after the collection is known.
		$slug = isset( $_POST['collection'] ) ? Schema::slug( wp_unslash( $_POST['collection'] ) ) : '';
		$definition = $this->collections->get( $slug );
		$back = wp_validate_redirect( (string) wp_get_referer(), home_url( '/' ) );
		$back = remove_query_arg( [ 'rfb_done', 'rfb_e' ], $back );

		if ( ! $definition || ! $definition['public_form'] ) {
			wp_safe_redirect( $back );
			exit;
		}

		$settings = $definition['settings'];
		$fail = function ( array $errors, array $values ) use ( $slug, $back ): void {
			$token = wp_generate_password( 12, false );
			set_transient( 'rfb_state_' . $token, [ 'collection' => $slug, 'values' => $values, 'errors' => $errors ], 10 * MINUTE_IN_SECONDS );
			wp_safe_redirect( add_query_arg( 'rfb_e', $token, $back ) . '#rfb-form-' . $slug );
			exit;
		};

		$input = isset( $_POST['values'] ) ? (array) wp_unslash( $_POST['values'] ) : [];
		$nonce = isset( $_POST['_rfb_nonce'] ) ? sanitize_text_field( wp_unslash( $_POST['_rfb_nonce'] ) ) : '';
		$token = isset( $_POST['rfb_t'] ) ? sanitize_text_field( wp_unslash( $_POST['rfb_t'] ) ) : '';
		$honeypot = isset( $_POST['rfb_website'] ) ? (string) wp_unslash( $_POST['rfb_website'] ) : '';
		// phpcs:enable

		if ( $settings['honeypot'] && '' !== $honeypot ) {
			// A bot filled the hidden field: pretend it worked so it does not retry.
			wp_safe_redirect( add_query_arg( 'rfb_done', $slug, $back ) . '#rfb-form-' . $slug );
			exit;
		}

		if ( ! wp_verify_nonce( $nonce, self::ACTION_SUBMIT . $slug ) ) {
			$fail( [ '_form' => __( 'This page expired. Please try again.', 'refraction' ) ], [] );
		}

		$availability = $this->availability( $definition );

		if ( 'login' === $availability ) {
			$fail( [ '_form' => __( 'Please log in to use this form.', 'refraction' ) ], [] );
		}

		if ( 'denied' === $availability ) {
			$fail( [ '_form' => __( 'This form is only for the site\'s staff.', 'refraction' ) ], [] );
		}

		if ( 'open' !== $availability ) {
			$fail( [ '_form' => $settings['closed_message'] ], [] );
		}

		if ( ! $this->time_ok( $token, $settings['min_seconds'] ) ) {
			$fail( [ '_form' => __( 'That was submitted too quickly. Please try again.', 'refraction' ) ], Schema::validate( $definition, $input )['values'] );
		}

		if ( $this->over_limit( $settings['hourly_limit'] ) ) {
			$fail( [ '_form' => __( 'Too many submissions from your connection. Please try again later.', 'refraction' ) ], Schema::validate( $definition, $input )['values'] );
		}

		$stored = $this->uploads->process( $definition, $_FILES, [], [], $input ); // phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Nonce checked above; Uploads validates every entry.
		// Promo codes are checked against their uses so far (0.159.0).
		Schema::$promo_uses = self::promo_uses( $slug );
		$result = Schema::validate( $definition, $input, [], $stored['files'] );
		// An upload's own message (wrong type, too large) is more helpful than the generic "choose a file".
		$errors = $stored['errors'] + $result['errors'];

		// Files of fields that ended up hidden by a condition, or of a submission that failed, are not kept.
		Uploads::prune( $slug, $stored['added'], $errors ? [] : $result['values'] );

		if ( $errors ) {
			$fail( $errors, $result['values'] );
		}

		// Account fields (0.165.0): a taken email, short or different passwords or a wrong password stop the form; then
		// the account is created or the visitor signed in. The passwords are never part of the values.
		$posted = isset( $_POST['rfb_account'] ) && is_array( $_POST['rfb_account'] ) ? wp_unslash( $_POST['rfb_account'] ) : []; // phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Nonce checked above; passwords are kept as typed and only checked.
		$account = Account::check( $definition, $result['values'], $posted );

		if ( $account['errors'] ) {
			Uploads::prune( $slug, $stored['added'], [] );
			$fail( $account['errors'], $result['values'] );
		}

		$result['values'] = $account['values'];
		$problem = Account::apply( $account['todo'] );

		if ( '' !== $problem ) {
			Uploads::prune( $slug, $stored['added'], [] );
			$fail( [ '_form' => $problem ], $result['values'] );
		}

		$id = $this->records->insert( $definition, $result['values'], $definition['default_status'] );

		if ( ! $id ) {
			Uploads::prune( $slug, $stored['added'], [] );
			$fail( [ '_form' => __( 'Your submission could not be saved. Please try again.', 'refraction' ) ], $result['values'] );
		}

		// What the booking says about a signed-in visitor goes on their account for the next form (0.166.0).
		Account::after_save( $account['todo'], $definition, $result['values'] );

		self::count_promo_uses( $slug, $definition, $result['values'] );
		$reference = $this->reference( $id, $settings );
		$this->notify( $id, $definition, $result['values'], $reference );
		$this->confirm( $definition, $result['values'], $reference );
		$this->webhook( $id, $definition, $result['values'], $reference );

		/**
		 * Fires after a visitor's submission is saved.
		 *
		 * @param int   $id         Record id.
		 * @param array $definition Collection definition.
		 * @param array $values     Saved values.
		 */
		do_action( 'refraction/form_builder/submitted', $id, $definition, $result['values'] );

		if ( '' !== $settings['redirect_url'] ) {
			wp_redirect( $settings['redirect_url'] ); // phpcs:ignore WordPress.Security.SafeRedirect.wp_redirect_wp_redirect -- An address the site owner chose in the collection settings.
			exit;
		}

		/**
		 * Where the visitor goes after a saved submission (the form's page, which shows the success message).
		 *
		 * @param string $url
		 * @param int    $id         Record id.
		 * @param array  $definition
		 */
		$done = (string) apply_filters( 'refraction/form_builder/done_url', add_query_arg( array_filter( [ 'rfb_done' => $slug, 'rfb_ref' => $reference ] ), $back ), $id, $definition );
		wp_safe_redirect( $done . '#rfb-form-' . $slug );
		exit;
	}

	/** The record's reference (0.90.0; formats 0.171.0), see Records::assign_reference(). */
	private function reference( int $id, array $settings ): string {
		return ( new Records() )->assign_reference( $id, $settings );
	}

	const REFERENCE_META = Records::META_REFERENCE;

	const ACTION_EMAIL_PREVIEW = 'refraction_rfb_email_preview';

	/** The visitor's message when the form sets none. */
	public static function default_confirm_template(): string {
		return __( "Thank you. We received your request.\n\nReference: {reference}\n\n{summary}\n\nWe will be in touch to confirm.", 'refraction' );
	}

	/**
	 * The emails as they would be sent, from the form's settings in the editor's panel (not yet saved) (0.147.0): the
	 * answers of the form's latest record, or sample answers when it has none. For the form's editors only.
	 */
	public function email_preview(): void {
		$post_id = isset( $_POST['post'] ) ? absint( $_POST['post'] ) : 0; // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Checked below.

		if ( ! $post_id || ! current_user_can( 'edit_post', $post_id ) || ! check_ajax_referer( self::ACTION_EMAIL_PREVIEW, 'nonce', false ) ) {
			wp_send_json_error( null, 403 );
		}

		$panel = json_decode( wp_unslash( (string) ( $_POST['settings'] ?? '' ) ), true ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Each value is cleaned by Settings::clean().
		$from = \Refraction\Modules\FormBuilder\Documents\Form_Document::settings_from( is_array( $panel ) ? $panel : [] );
		$settings = Settings::clean( $from['settings'] );
		$slug = (string) get_post_meta( $post_id, Editor_Forms::META_COLLECTION, true );
		$definition = '' !== $slug ? $this->collections->get( $slug ) : null;
		$answers = [];

		if ( $definition ) {
			$latest = $this->records->query( $definition, [ 'per_page' => 1 ] );
			$values = $latest['items'] ? $latest['items'][0]['values'] : [];
			$answers = self::answers( $definition, $values );

			if ( ! array_filter( array_column( $answers, 1 ) ) ) {
				foreach ( $answers as $key => $row ) {
					$answers[ $key ][1] = '[' . $row[0] . ']';
				}
			}
		}

		$reference = Settings::sample_reference( $settings );
		$singular = '' !== (string) ( $from['singular'] ?? '' ) ? (string) $from['singular'] : ( $definition ? $definition['singular'] : __( 'Record', 'refraction' ) );

		if ( 'office' === ( $_POST['who'] ?? '' ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Checked above.
			/* translators: %s: record type, such as Booking. */
			$mail = Email::office( $settings, sprintf( __( 'New %s', 'refraction' ), $singular ), $reference, $answers, admin_url( 'admin.php?page=' . Admin_Page::SLUG ) );
		} else {
			$template = '' !== $settings['confirm_message'] ? $settings['confirm_message'] : self::default_confirm_template();
			$mail = Email::visitor( $settings, $template, $reference, $answers );
		}

		wp_send_json_success( [ 'html' => $mail['html'] ? $mail['body'] : '<pre style="white-space:pre-wrap;font:14px/1.6 monospace;padding:24px;margin:0">' . esc_html( $mail['body'] ) . '</pre>' ] );
	}

	/** Every answer as [ key => [ label, text ] ], in form order (hidden fields left out), for the emails. */
	public static function answers( array $definition, array $values ): array {
		$cfg = Money::config( $definition['settings'] );
		$answers = [];

		foreach ( Schema::value_fields( $definition ) as $field ) {
			if ( 'hidden' === $field['type'] ) {
				continue;
			}

			$value = $values[ $field['key'] ] ?? '';
			$text = in_array( $field['type'], [ 'currency', 'total' ], true ) && is_numeric( $value ) ? Money::display( $value, Money::for_field( $cfg, $field ), $field['per'], $field['per_label'] ) : Schema::display( $field, $value );
			$text = 'total' === $field['type'] && '' === $text ? $field['no_price'] : $text;
			$answers[ $field['key'] ] = [ $field['label'], $text ];
		}

		return $answers;
	}

	/** The visitor's own email (0.90.0): to the address in the chosen field, with the reference and their answers. */
	private function confirm( array $definition, array $values, string $reference ): void {
		$settings = $definition['settings'];
		$to = $settings['confirm_enabled'] ? (string) ( $values[ $settings['confirm_field'] ] ?? '' ) : '';

		if ( '' === $to || false === filter_var( $to, FILTER_VALIDATE_EMAIL ) ) {
			return;
		}

		$answers = $this->answers( $definition, $values );
		$template = '' !== $settings['confirm_message'] ? $settings['confirm_message'] : self::default_confirm_template();
		$subject = '' !== $settings['confirm_subject'] ? $settings['confirm_subject'] : sprintf( /* translators: %s: site name. */ __( 'Your request at %s', 'refraction' ), get_bloginfo( 'name' ) );
		$subject = preg_replace( '/[\r\n]+/', ' ', Settings::fill_message( $subject, $reference, $answers ) );
		$headers = [];

		// Replies go to the office (the first notification address), not to the site's default sender.
		$office = $settings['notify_enabled'] ? trim( (string) strtok( $settings['notify_to'], ',' ) ) : '';

		if ( '' !== $office && false !== filter_var( $office, FILTER_VALIDATE_EMAIL ) ) {
			$headers[] = 'Reply-To: ' . $office;
		}

		$mail = Email::visitor( $settings, $template, $reference, $answers );

		if ( $mail['html'] ) {
			$headers[] = 'Content-Type: text/html; charset=UTF-8';
		}

		wp_mail( $to, $subject, $mail['body'], $headers );
	}

	/** Email the people named in the Advanced tab: every answer, plus a link to the record in the admin. */
	private function notify( int $id, array $definition, array $values, string $reference = '' ): void {
		$settings = $definition['settings'];

		if ( ! $settings['notify_enabled'] ) {
			return;
		}

		$title = Schema::title( $definition, $values, $id );
		$subject = '' !== $settings['notify_subject'] ? Settings::fill_message( $settings['notify_subject'], $reference, $this->answers( $definition, $values ) ) : sprintf( /* translators: 1: record type, 2: title. */ __( 'New %1$s: %2$s', 'refraction' ), $definition['singular'], ( '' !== $reference ? $reference . ' ' : '' ) . $title );
		$subject = preg_replace( '/[\r\n]+/', ' ', $subject );
		$link = add_query_arg( [ 'view' => 'record', 'collection' => $definition['slug'], 'record' => $id ], admin_url( 'admin.php?page=' . Admin_Page::SLUG ) );
		/* translators: 1: record type, such as Booking. */
		$mail = Email::office( $settings, sprintf( __( 'New %s', 'refraction' ), $definition['singular'] ), $reference, $this->answers( $definition, $values ), $link );
		$body = $mail['body'];
		$headers = $mail['html'] ? [ 'Content-Type: text/html; charset=UTF-8' ] : [];
		$reply_to = $settings['reply_to_field'] ? (string) ( $values[ $settings['reply_to_field'] ] ?? '' ) : '';

		if ( '' !== $reply_to && false !== filter_var( $reply_to, FILTER_VALIDATE_EMAIL ) ) {
			$headers[] = 'Reply-To: ' . $reply_to;
		}

		wp_mail( $settings['notify_to'], $subject, $body, $headers );
	}

	/** POST the submission as JSON to the address the site owner configured (never blocks the visitor, never follows redirects to private hosts). */
	private function webhook( int $id, array $definition, array $values, string $reference = '' ): void {
		$url = $definition['settings']['webhook_url'];

		if ( '' === $url ) {
			return;
		}

		$labelled = [];

		foreach ( Schema::value_fields( $definition ) as $field ) {
			if ( 'hidden' !== $field['type'] || isset( $values[ $field['key'] ] ) ) {
				$labelled[ $field['key'] ] = [ 'label' => $field['label'], 'value' => 'file' === $field['type'] ? array_column( (array) ( $values[ $field['key'] ] ?? [] ), 'name' ) : ( $values[ $field['key'] ] ?? '' ) ];
			}
		}

		wp_safe_remote_post(
			$url,
			[
				'timeout' => 5,
				'blocking' => false,
				'redirection' => 0,
				'headers' => [ 'Content-Type' => 'application/json' ],
				'body' => wp_json_encode( [ 'collection' => $definition['slug'], 'record' => $id, 'reference' => $reference, 'submitted' => gmdate( 'c' ), 'fields' => $labelled ] ),
			]
		);
	}

	// ---------------------------------------------------------------- list

	public function list( $atts ): string {
		$atts = shortcode_atts(
			[ 'collection' => '', 'status' => '', 'view' => 'cards', 'per_page' => 12, 'orderby' => '', 'order' => 'desc' ],
			(array) $atts,
			'refraction_records'
		);
		$definition = $this->collections->get( Schema::slug( $atts['collection'] ) );

		if ( ! $definition ) {
			return $this->admin_notice( __( 'Refraction records: that collection does not exist.', 'refraction' ) );
		}

		if ( ! $definition['public_list'] ) {
			return $this->admin_notice( __( 'Refraction records: turn on "Show records publicly" in the collection design first.', 'refraction' ) );
		}

		$fields = array_values( array_filter( Schema::value_fields( $definition ), static function ( $field ) {
			return $field['public'];
		} ) );

		if ( ! $fields ) {
			return $this->admin_notice( __( 'Refraction records: mark at least one field "Show publicly".', 'refraction' ) );
		}

		self::enqueue();
		$status = Schema::status( $definition, sanitize_key( $atts['status'] ) ) ? sanitize_key( $atts['status'] ) : '';
		$per_page = max( 1, min( 60, (int) $atts['per_page'] ) );
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$page = isset( $_GET['rfbp'] ) ? max( 1, absint( $_GET['rfbp'] ) ) : 1;
		$result = $this->records->query(
			$definition,
			[
				'status' => $status,
				'orderby' => Schema::key( $atts['orderby'] ),
				'order' => $atts['order'],
				'page' => $page,
				'per_page' => $per_page,
			]
		);

		if ( ! $result['items'] ) {
			return $this->notice( __( 'Nothing to show yet.', 'refraction' ) );
		}

		$table = 'table' === $atts['view'];
		$out = '<div class="rfb-front"><div class="' . ( $table ? 'rfb-public-table-wrap' : 'rfb-public-cards' ) . '">';

		if ( $table ) {
			$out .= '<table class="rfb-table"><thead><tr>';

			foreach ( $fields as $field ) {
				$out .= '<th scope="col">' . esc_html( $field['label'] ) . '</th>';
			}

			$out .= '</tr></thead><tbody>';

			foreach ( $result['items'] as $record ) {
				$out .= '<tr>';

				foreach ( $fields as $field ) {
					$out .= '<td data-label="' . esc_attr( $field['label'] ) . '">' . Field_Renderer::cell( $field, $record['values'][ $field['key'] ] ?? '', $definition['settings'] ) . '</td>';
				}

				$out .= '</tr>';
			}

			$out .= '</tbody></table>';
		} else {
			foreach ( $result['items'] as $record ) {
				$title_field = Schema::field( $definition, $definition['title_field'] );
				$title_public = $title_field && $title_field['public'];
				$out .= '<article class="rfb-public-card"><div class="rfb-card-body">';

				if ( $title_public ) {
					$out .= '<h3>' . esc_html( $record['title'] ) . '</h3>';
				}

				foreach ( $fields as $field ) {
					if ( $title_public && $field['key'] === $definition['title_field'] ) {
						continue;
					}

					$cell = Field_Renderer::cell( $field, $record['values'][ $field['key'] ] ?? '', $definition['settings'] );
					$out .= '<div class="rfb-public-row"><span class="rfb-public-label">' . esc_html( $field['label'] ) . '</span><span>' . $cell . '</span></div>';
				}

				$out .= '</div></article>';
			}
		}

		$out .= '</div>';

		if ( $result['pages'] > 1 ) {
			$out .= '<nav class="rfb-pagination" aria-label="' . esc_attr__( 'Pagination', 'refraction' ) . '">';

			for ( $number = 1; $number <= $result['pages']; $number++ ) {
				$out .= '<a class="rfb-page' . ( $number === $page ? ' is-active' : '' ) . '" href="' . esc_url( add_query_arg( 'rfbp', $number > 1 ? $number : false ) ) . '"' . ( $number === $page ? ' aria-current="page"' : '' ) . '>' . (int) $number . '</a>';
			}

			$out .= '</nav>';
		}

		return $out . '</div>';
	}
}

<?php
namespace Refraction\Modules\LoginRegister\Classes;

use Refraction\Modules\Forms\Classes\Captcha;
use Refraction\Modules\Forms\Classes\Form_Definition;
use Refraction\Modules\Forms\Classes\Form_Loader;
use Refraction\Modules\Forms\Classes\Rate_Limiter;
use Refraction\Modules\Forms\Classes\Settings as Forms_Settings;
use Refraction\Modules\Forms\Classes\Submit_Handler;
use Refraction\Modules\Forms\Classes\Transient_Counter_Store;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * What the widget's forms ask of the site. Each form posts to its own page: with the widget's script the answer is JSON,
 * without one the page is drawn again with what was wrong, or the person is sent on. A request names a page and a
 * widget; everything else (fields, role, where to go) is read from the saved widget, never from the request.
 */
class Account {

	const WIDGET = 'refraction-login-register';
	const NONCE = 'refraction_account';
	const HEADER = 'HTTP_X_REFRACTION_ACCOUNT';

	/** A box no person sees. */
	const TRAP = 'rfla_more';

	/** Tries of one address: [ how many, in how long ]. Signing in shares its count with the Login widget. */
	const LIMITS = [
		'login' => [ 10, 15 * MINUTE_IN_SECONDS ],
		'register' => [ 20, HOUR_IN_SECONDS ],
		'lost' => [ 6, 15 * MINUTE_IN_SECONDS ],
		'reset' => [ 10, 15 * MINUTE_IN_SECONDS ],
		'finish' => [ 20, HOUR_IN_SECONDS ],
	];

	/** Rights no account made by a visitor gets. */
	const STAFF_RIGHTS = [ 'edit_posts', 'edit_pages', 'edit_others_posts', 'publish_posts', 'upload_files', 'manage_options', 'manage_categories', 'moderate_comments', 'list_users', 'edit_users', 'create_users', 'promote_users', 'delete_users', 'unfiltered_html', 'install_plugins', 'activate_plugins', 'edit_theme_options', 'manage_woocommerce', 'edit_products', 'view_woocommerce_reports' ];

	/** @var array<string, array> What a form sent without a script came to, by widget. */
	private static array $results = [];

	/** The page somebody is on their way back to, while Google or Facebook sends them through another address. */
	public static string $page = '';

	public static function register(): void {
		add_action( 'wp_loaded', [ __CLASS__, 'answer' ] );
		add_action( 'template_redirect', [ __CLASS__, 'guard_key' ], 1 );
	}

	public static function result( string $element_id ): array {
		return self::$results[ $element_id ] ?? [];
	}

	/** Registration is WordPress's to open: Settings > General > "Anyone can register". */
	public static function is_open(): bool {
		return (bool) get_option( 'users_can_register' ) && ! is_multisite();
	}

	/** A role a visitor may get. */
	public static function is_safe_role( string $role ): bool {
		$found = '' !== $role ? get_role( $role ) : null;

		return $found && ! array_filter( self::STAFF_RIGHTS, [ $found, 'has_cap' ] );
	}

	/** This page's address, without what the widget's own links add. */
	public static function here(): string {
		if ( '' !== self::$page ) {
			return self::$page;
		}

		$home = wp_parse_url( home_url( '/' ) );
		$uri = isset( $_SERVER['REQUEST_URI'] ) ? (string) wp_unslash( $_SERVER['REQUEST_URI'] ) : '/'; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- cleaned below.
		$uri = '/' . ltrim( (string) preg_replace( '/[\x00-\x20\x7f#].*$/s', '', $uri ), '/\\' );
		$url = ( $home['scheme'] ?? 'http' ) . '://' . ( $home['host'] ?? '' ) . ( isset( $home['port'] ) ? ':' . $home['port'] : '' ) . $uri;

		return esc_url_raw( remove_query_arg( [ 'rfla', 'rfla_key', 'rfla_login', 'redirect_to', Confirm::DONE, Social::SAID ], $url ) );
	}

	/** An address of this site, or the fallback. */
	public static function on_site( string $url, string $fallback ): string {
		$url = trim( $url );

		if ( '' === $url ) {
			return $fallback;
		}

		return wp_validate_redirect( '/' === $url[0] && '/' !== ( $url[1] ?? '' ) ? home_url( $url ) : $url, $fallback );
	}

	/** The page a new password is chosen on has the key in its address: no other site is told it, and nothing keeps it. */
	public static function guard_key(): void {
		if ( isset( $_GET['rfla_key'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			nocache_headers();
			header( 'Referrer-Policy: no-referrer' );

			if ( ! defined( 'DONOTCACHEPAGE' ) ) {
				define( 'DONOTCACHEPAGE', true ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals -- the name caching plugins read.
			}
		}
	}

	/** The person a link from the email is for, while it works. */
	public static function key_owner(): ?\WP_User {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- the key is the proof.
		$key = isset( $_GET['rfla_key'] ) && is_string( $_GET['rfla_key'] ) ? sanitize_text_field( wp_unslash( $_GET['rfla_key'] ) ) : '';
		$login = isset( $_GET['rfla_login'] ) && is_string( $_GET['rfla_login'] ) ? sanitize_text_field( wp_unslash( $_GET['rfla_login'] ) ) : '';
		// phpcs:enable
		$user = '' !== $key ? check_password_reset_key( $key, $login ) : null;

		return $user instanceof \WP_User ? $user : null;
	}

	/* ---------- answering ---------- */

	public static function answer(): void {
		// phpcs:disable WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput -- the nonce is checked below; each value where it is used, passwords as typed.
		if ( 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) || empty( $_POST['rfla_op'] ) || ! is_string( $_POST['rfla_op'] ) ) {
			return;
		}

		$post = wp_unslash( $_POST );
		// phpcs:enable
		$id = Form_Definition::sanitize_id( $post['rfla_id'] ?? '' );
		$op = sanitize_key( $post['rfla_op'] );
		$script = ! empty( $_SERVER[ self::HEADER ] );
		$result = self::work( $op, $id, $post );

		if ( $script ) {
			nocache_headers();
			wp_send_json( array_diff_key( $result, [ 'values' => 1 ] ) );
		}

		if ( $result['ok'] && ! empty( $result['go'] ) ) {
			wp_safe_redirect( $result['go'] );
			exit;
		}

		self::$results[ $id ] = $result + [ 'op' => $op ];
	}

	private static function no( string $message, array $errors = [], array $more = [] ): array {
		return [ 'ok' => false, 'message' => $message, 'errors' => $errors ] + $more;
	}

	private static function text( array $post, string $name ): string {
		return isset( $post[ $name ] ) && is_string( $post[ $name ] ) ? trim( $post[ $name ] ) : '';
	}

	private static function work( string $op, string $id, array $post ): array {
		if ( ! isset( self::LIMITS[ $op ] ) ) {
			return self::no( __( 'Nothing to do.', 'refraction' ) );
		}

		if ( ! wp_verify_nonce( self::text( $post, 'rfla_nonce' ), self::NONCE ) ) {
			// A page kept by a cache or left open: the script tries again with this one.
			return self::no( __( 'This page was open for too long. Try again.', 'refraction' ), [], [ 'nonce' => wp_create_nonce( self::NONCE ) ] );
		}

		$settings = Form_Loader::load_settings( absint( $post['rfla_post'] ?? 0 ), $id, self::WIDGET );

		if ( null === $settings ) {
			return self::no( __( 'This form could not be found.', 'refraction' ) );
		}

		list( $max, $time ) = self::LIMITS[ $op ];
		$max = 'login' === $op ? (int) apply_filters( 'refraction/forms/login_attempts', $max ) : $max;

		if ( ! ( new Rate_Limiter( new Transient_Counter_Store() ) )->hit( $op . '|' . Submit_Handler::client_ip(), $max, $time ) ) {
			return self::no( __( 'Too many tries. Wait a few minutes and try again.', 'refraction' ) );
		}

		if ( '' !== self::text( $post, self::TRAP ) ) {
			return self::no( __( 'This could not be sent. Try again.', 'refraction' ) );
		}

		$forms = Forms_Settings::get();
		$robot = 'yes' === ( $settings['captcha'] ?? '' ) && ! in_array( $op, [ 'reset', 'finish' ], true ) && Captcha::is_configured( $forms ) ? Captcha::verify( $forms, $post ) : null;

		if ( null !== $robot ) {
			return self::no( $robot );
		}

		switch ( $op ) {
			case 'login':
				return self::login( $settings, $post );
			case 'register':
				return self::create( $settings, $post );
			case 'lost':
				return self::lost( $settings, $post );
			case 'finish':
				return Social::finish( $settings, $post, $id );
		}

		return self::reset( $settings, $post );
	}

	/* ---------- signing in ---------- */

	private static function login( array $settings, array $post ): array {
		$who = self::text( $post, 'user' );
		$pass = self::text( $post, 'pass' );
		$errors = array_filter( [
			'user' => '' === $who ? __( 'Fill in who you are.', 'refraction' ) : '',
			'pass' => '' === $pass ? __( 'Fill in your password.', 'refraction' ) : '',
		] );

		if ( $errors ) {
			return self::no( '', $errors, [ 'values' => [ 'user' => $who ] ] );
		}

		$ask = static fn( string $password ) => wp_signon( [ 'user_login' => $who, 'user_password' => $password, 'remember' => ! empty( $post['remember'] ) ], is_ssl() );
		// WordPress's own screens keep a password with its quotes escaped, other plugins may not.
		$user = $ask( wp_slash( $pass ) );

		if ( is_wp_error( $user ) && 'incorrect_password' === $user->get_error_code() && wp_slash( $pass ) !== $pass ) {
			$user = $ask( $pass );
		}

		if ( is_wp_error( $user ) ) {
			// One answer for an unknown person and a wrong password. Another plugin's reason (a locked account) is told.
			$plain = in_array( $user->get_error_code(), [ 'invalid_username', 'invalid_email', 'incorrect_password', 'invalidcombo', 'authentication_failed' ], true );
			$own = trim( wp_strip_all_tags( $user->get_error_message() ) );

			return self::no( $plain || '' === $own ? (string) $settings['login_wrong'] : $own, [], [ 'values' => [ 'user' => $who ] ] );
		}

		Social::after_password( $user );

		return [ 'ok' => true, 'message' => __( 'Signed in.', 'refraction' ), 'go' => self::destination( $settings, $user, $post ) ];
	}

	/** Where to after signing in: the page for their role, else what the widget says. */
	public static function destination( array $settings, \WP_User $user, array $post ): string {
		$here = self::here();

		foreach ( (array) ( $settings['role_rules'] ?? [] ) as $rule ) {
			$url = (string) ( $rule['url']['url'] ?? '' );

			if ( '' !== $url && in_array( $rule['role'] ?? '', $user->roles, true ) ) {
				return self::on_site( $url, $here );
			}
		}

		if ( 'page' === $settings['after_login'] ) {
			return self::on_site( (string) ( $settings['login_url']['url'] ?? '' ), $here );
		}

		if ( 'back' === $settings['after_login'] ) {
			$back = self::on_site( self::text( $post, 'rfla_back' ), $here );

			return false === strpos( $back, 'wp-login.php' ) ? $back : $here;
		}

		return $here;
	}

	/* ---------- creating an account ---------- */

	private static function create( array $settings, array $post ): array {
		if ( 'yes' !== $settings['show_register'] || ! self::is_open() ) {
			return self::no( __( 'New accounts are closed on this site.', 'refraction' ) );
		}

		if ( is_user_logged_in() ) {
			return self::no( __( 'You are signed in already.', 'refraction' ) );
		}

		$fields = Fields::rows( $settings['fields'] ?? [] );
		$pass = self::text( $post, 'pass' );
		list( $values, $errors ) = self::answers( $fields, isset( $post['f'] ) && is_array( $post['f'] ) ? $post['f'] : [] );

		if ( empty( $errors['email'] ) && email_exists( $values['email'] ) ) {
			$errors['email'] = __( 'There is already an account with this email address. Sign in, or ask for a new password.', 'refraction' );
		}

		$errors['pass'] = self::password_problem( $pass, $settings );

		if ( isset( $fields['password_again'] ) && self::text( $post, 'pass_again' ) !== $pass ) {
			$errors['pass_again'] = __( 'The two passwords are not the same.', 'refraction' );
		}

		$errors = array_filter( $errors );

		return $errors ? self::no( self::count_wrong( $errors ), $errors, [ 'values' => $values ] ) : self::make( $settings, $fields, $values, $pass, $post );
	}

	/** The answers cleaned, and what is wrong with them. Passwords are not looked at. @return array{0:array, 1:array} */
	public static function answers( array $fields, array $sent ): array {
		$values = [];
		$errors = [];

		foreach ( $fields as $name => $field ) {
			if ( ! in_array( $field['type'], [ 'password', 'password_again' ], true ) ) {
				list( $values[ $name ], $errors[ $name ] ) = Fields::check( $field, $sent[ $name ] ?? '' );
			}
		}

		if ( isset( $values['username'] ) && '' === $errors['username'] && ( username_exists( $values['username'] ) || in_array( strtolower( $values['username'] ), array_map( 'strtolower', (array) apply_filters( 'illegal_user_logins', [] ) ), true ) ) ) {
			$errors['username'] = __( 'This username is taken. Try another one.', 'refraction' );
		}

		return [ $values, array_filter( $errors ) ];
	}

	public static function count_wrong( array $errors ): string {
		$count = count( $errors );

		/* translators: %d: number of answers. */
		return sprintf( _n( 'Check %d answer, then try again.', 'Check %d answers, then try again.', $count, 'refraction' ), $count );
	}

	/**
	 * Makes the account from answers that are right, and signs its owner in or asks them to confirm by email.
	 *
	 * @param callable|null $made   Told the new account's id before anybody else is.
	 * @param bool          $proven The address is known to be theirs: no email to confirm it.
	 */
	public static function make( array $settings, array $fields, array $values, string $pass, array $post, ?callable $made = null, bool $proven = false ): array {
		$email = $values['email'];
		$login = $values['username'] ?? self::free_login( $email );

		if ( 'yes' === ( $settings['other_plugins'] ?? '' ) ) {
			$others = apply_filters( 'registration_errors', new \WP_Error(), $login, $email );

			if ( is_wp_error( $others ) && $others->has_errors() ) {
				return self::no( trim( wp_strip_all_tags( $others->get_error_message() ) ), [], [ 'values' => $values ] );
			}
		}

		$first = $values['first_name'] ?? '';
		$last = $values['last_name'] ?? '';
		$role = (string) ( $settings['role'] ?? '' );
		$role = self::is_safe_role( $role ) ? $role : (string) get_option( 'default_role', 'subscriber' );
		$name = trim( $first . ' ' . $last );
		$id = wp_insert_user( wp_slash( [
			'user_login' => $login,
			'user_email' => $email,
			// Hashed with its quotes escaped, as WordPress's own screens do, so it works there too.
			'user_pass' => $pass,
			'first_name' => $first,
			'last_name' => $last,
			'user_url' => $values['website'] ?? '',
			'display_name' => '' !== $name ? $name : $login,
			'role' => self::is_safe_role( $role ) ? $role : 'subscriber',
		] ) );

		if ( is_wp_error( $id ) ) {
			return self::no( wp_strip_all_tags( $id->get_error_message() ), [], [ 'values' => $values ] );
		}

		Fields::keep( $id, $fields, $values );
		$made && $made( $id );

		if ( ! $proven ) {
			update_user_meta( $id, Confirm::UNPROVEN, 1 );
		}

		$user = get_userdata( $id );

		/** A visitor made an account with the Login And Registration widget. */
		do_action( 'refraction/account/created', $id, $values, $settings );

		if ( 'confirm' === $settings['after_register'] && ! $proven ) {
			$sent = Confirm::send( $user, self::here() );
			wp_new_user_notification( $id, null, 'admin' );

			return [
				'ok' => true,
				'sent' => $sent,
				/* translators: %s: email address. */
				'message' => $sent ? sprintf( __( 'Almost there. Open the link we sent to %s to finish your account.', 'refraction' ), $email ) : __( 'Your account is made, but this site could not send the email that confirms it. Contact us to finish it.', 'refraction' ),
			];
		}

		wp_new_user_notification( $id, null, 'admin' );
		wp_set_current_user( $id );
		wp_set_auth_cookie( $id, false, is_ssl() );
		$own = (string) ( $settings['register_url']['url'] ?? '' );

		return [ 'ok' => true, 'message' => __( 'Your account is ready.', 'refraction' ), 'go' => '' !== $own ? self::on_site( $own, self::here() ) : self::destination( $settings, $user, $post ) ];
	}

	/** A username nobody has, from the first part of the email address. */
	private static function free_login( string $email ): string {
		$base = substr( sanitize_user( (string) strtok( $email, '@' ), true ), 0, 50 );
		$base = '' !== $base ? $base : 'member';
		$login = $base;

		for ( $i = 2; username_exists( $login ); $i++ ) {
			$login = $base . $i;
		}

		return $login;
	}

	public static function shortest( array $settings ): int {
		return max( 8, min( 32, (int) ( $settings['password_length'] ?? 8 ) ) );
	}

	private static function password_problem( string $pass, array $settings ): string {
		$least = self::shortest( $settings );

		if ( mb_strlen( $pass ) < $least ) {
			/* translators: %d: number of characters. */
			return sprintf( __( 'Use at least %d characters.', 'refraction' ), $least );
		}

		if ( false !== strpos( $pass, '\\' ) ) {
			return __( 'A password can not contain the character "\\".', 'refraction' );
		}

		return '';
	}

	/* ---------- a lost password ---------- */

	private static function lost( array $settings, array $post ): array {
		$who = self::text( $post, 'user' );

		if ( 'yes' !== $settings['show_lost'] ) {
			return self::no( __( 'Nothing to do.', 'refraction' ) );
		}

		if ( '' === $who ) {
			return self::no( '', [ 'user' => __( 'Fill in your email address.', 'refraction' ) ] );
		}

		$page = self::here();
		$letter = static function ( $message, $key, $login, $user ) use ( $page ) {
			$site = wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES );

			/* translators: 1: person's name, 2: site name, 3: link. */
			return sprintf( __( "Hello %1\$s,\n\nOpen this link to choose a new password for your account at %2\$s:\n\n%3\$s\n\nIf you did not ask for this, you can ignore this email: your password stays as it is.", 'refraction' ), $user->display_name, $site, add_query_arg( [ 'rfla_key' => $key, 'rfla_login' => rawurlencode( $login ) ], $page ) );
		};

		add_filter( 'retrieve_password_message', $letter, 99, 4 );
		retrieve_password( $who );
		remove_filter( 'retrieve_password_message', $letter, 99 );

		// The same words for everybody: the form does not tell who has an account.
		return [ 'ok' => true, 'message' => (string) $settings['lost_sent'] ];
	}

	private static function reset( array $settings, array $post ): array {
		$user = check_password_reset_key( self::text( $post, 'rfla_key' ), self::text( $post, 'rfla_login' ) );

		if ( ! $user instanceof \WP_User ) {
			return self::no( __( 'This link no longer works. Ask for a new one.', 'refraction' ), [], [ 'screen' => 'lost' ] );
		}

		$pass = self::text( $post, 'pass' );
		$problem = self::password_problem( $pass, $settings );

		if ( '' !== $problem ) {
			return self::no( '', [ 'pass' => $problem ] );
		}

		reset_password( $user, wp_slash( $pass ) );

		return [ 'ok' => true, 'message' => __( 'Your new password is saved. Sign in with it.', 'refraction' ), 'screen' => 'login' ];
	}
}

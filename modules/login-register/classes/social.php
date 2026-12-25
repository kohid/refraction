<?php
namespace Refraction\Modules\LoginRegister\Classes;

use Refraction\Modules\Forms\Classes\Form_Definition;
use Refraction\Modules\Forms\Classes\Form_Loader;
use Refraction\Modules\Forms\Classes\Rate_Limiter;
use Refraction\Modules\Forms\Classes\Submit_Handler;
use Refraction\Modules\Forms\Classes\Transient_Counter_Store;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Signing in with Google or Facebook (0.205.0, asked for by the owner), with the site's own keys. The browser goes to
 * them only when somebody presses a button, and this site asks them who came back; no script of theirs is ever loaded.
 *
 * What has to be remembered on the way is a ticket in the person's own browser: a cookie closed to scripts and signed by
 * the site, so an answer only counts in the browser that asked for it. See docs/refraction/login-register.md.
 */
class Social {

	const OPTION = 'refraction_social_login';

	/** User meta with the person's number at Google or Facebook: `_rf_social_google`. */
	const META = '_rf_social_';

	/** Where they send people back to: the home page with this in its address. */
	const ARG = 'refraction_signin';
	const COOKIE = 'refraction_signin';

	/** What the page says after it: `<widget>.<code>.<provider>`. */
	const SAID = 'rfla_said';

	const TICKET_TIME = 20 * MINUTE_IN_SECONDS;

	private static ?array $ticket = null;

	public static function register(): void {
		add_action( 'wp_loaded', [ __CLASS__, 'start' ] );
		add_action( 'wp_loaded', [ __CLASS__, 'come_back' ] );
		add_action( 'template_redirect', [ __CLASS__, 'keep_out_of_caches' ], 1 );
	}

	/** @return array<string, array{label:string, auth:string, token:string, me?:string, scope:string}> */
	public static function providers(): array {
		/** The addresses Google and Facebook answer at. */
		return apply_filters( 'refraction/social_login/providers', [
			'google' => [
				'label' => 'Google',
				'auth' => 'https://accounts.google.com/o/oauth2/v2/auth',
				'token' => 'https://oauth2.googleapis.com/token',
				'scope' => 'openid email profile',
			],
			'facebook' => [
				'label' => 'Facebook',
				'auth' => 'https://www.facebook.com/v27.0/dialog/oauth',
				'token' => 'https://graph.facebook.com/v27.0/oauth/access_token',
				'me' => 'https://graph.facebook.com/v27.0/me',
				'scope' => 'email,public_profile',
			],
		] );
	}

	private static function label( string $provider ): string {
		return self::providers()[ $provider ]['label'] ?? '';
	}

	/** @return array{id:string, secret:string} */
	public static function keys( string $provider ): array {
		$all = get_option( self::OPTION, [] );
		$keys = is_array( $all ) && is_array( $all[ $provider ] ?? null ) ? $all[ $provider ] : [];

		return [ 'id' => (string) ( $keys['id'] ?? '' ), 'secret' => (string) ( $keys['secret'] ?? '' ) ];
	}

	public static function is_ready( string $provider ): bool {
		return ! in_array( '', self::keys( $provider ), true );
	}

	/** The address Google and Facebook must know: they send people nowhere else. */
	public static function address( string $provider ): string {
		return add_query_arg( self::ARG, $provider, home_url( '/' ) );
	}

	/** The buttons a widget has, in its order. */
	public static function chosen( array $settings ): array {
		return array_values( array_intersect( explode( '_', (string) ( $settings['social'] ?? '' ) ), [ 'google', 'facebook' ] ) );
	}

	/** The settings of the widget whose button was pressed, null when there is none. */
	private static function settings( int $page, string $id ): ?array {
		$own = Form_Loader::load_settings( $page, $id, Account::WIDGET );

		if ( null !== $own ) {
			return $own;
		}

		/**
		 * The settings of another widget with these buttons (0.206.0; the Form Builder of Refraction Pro has one), in the
		 * shape of Login And Registration: `social`, `show_register`, `after_login`, `login_url`, `after_register`, and
		 * `needs`, a function that says what a new person still has to do: '' nothing, 'finish' fill in the rest there
		 * (unfinished(), then adopt()), 'noemail' nothing can be done without an email address.
		 *
		 * @param array|null $settings
		 * @param int        $page     The page or template the widget is in.
		 * @param string     $id       The widget.
		 */
		$other = apply_filters( 'refraction/social_login/settings', null, $page, $id );

		return is_array( $other ) ? $other + [ 'social' => '', 'show_register' => '', 'after_login' => '', 'after_register' => '' ] : null;
	}

	/* ---------- the ticket ---------- */

	/** The ticket this browser holds, if it is of one of these kinds: `go` (on its way), `finish` (something is missing), `link` (a password first). */
	public static function ticket( string ...$kinds ): ?array {
		if ( null === self::$ticket ) {
			$raw = isset( $_COOKIE[ self::COOKIE ] ) && is_string( $_COOKIE[ self::COOKIE ] ) ? wp_unslash( $_COOKIE[ self::COOKIE ] ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- signed by this site, checked here.
			list( $data, $sign ) = array_pad( explode( '.', $raw, 2 ), 2, '' );
			$found = '' !== $sign && hash_equals( self::sign( $data ), $sign ) ? json_decode( (string) base64_decode( strtr( $data, '-_', '+/' ) ), true ) : null; // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode -- the cookie's own packing.
			self::$ticket = is_array( $found ) && ( $found['until'] ?? 0 ) > time() ? $found : [];
		}

		return in_array( self::$ticket['kind'] ?? '', $kinds, true ) ? self::$ticket : null;
	}

	private static function sign( string $data ): string {
		return hash_hmac( 'sha256', $data, wp_salt( 'auth' ) . self::COOKIE );
	}

	private static function pack( string $bytes ): string {
		return rtrim( strtr( base64_encode( $bytes ), '+/', '-_' ), '=' ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- as the sign-in standard asks.
	}

	/** Gives the browser a ticket, or takes it back. */
	private static function hand( ?array $ticket ): void {
		$value = '';

		if ( $ticket ) {
			$ticket['until'] = time() + self::TICKET_TIME;
			$data = self::pack( (string) wp_json_encode( $ticket ) );
			$value = $data . '.' . self::sign( $data );
		}

		self::$ticket = $ticket ?? [];
		// Lax, not strict: it has to come along when Google sends the person back.
		setcookie( self::COOKIE, $value, [
			'expires' => $ticket ? $ticket['until'] : 1,
			'path' => COOKIEPATH ? COOKIEPATH : '/',
			'domain' => (string) COOKIE_DOMAIN,
			'secure' => is_ssl(),
			'httponly' => true,
			'samesite' => 'Lax',
		] );
	}

	/* ---------- there ---------- */

	/** A button was pressed. */
	public static function start(): void {
		// phpcs:disable WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput -- it changes nothing here, and a key would be stale on a cached page; other sites are refused below.
		if ( 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) || empty( $_POST['rfla_social'] ) || ! is_string( $_POST['rfla_social'] ) ) {
			return;
		}

		$post = wp_unslash( $_POST );
		// phpcs:enable
		$provider = sanitize_key( $post['rfla_social'] );
		$id = Form_Definition::sanitize_id( $post['rfla_id'] ?? '' );
		$page = absint( $post['rfla_post'] ?? 0 );
		$here = Account::here();
		$settings = self::settings( $page, $id );

		if ( null === $settings || ! in_array( $provider, self::chosen( $settings ), true ) || ! self::is_ready( $provider ) || ! self::is_from_here() ) {
			self::leave( $here );
		}

		if ( is_user_logged_in() ) {
			self::leave( Account::destination( $settings, wp_get_current_user(), $post ) );
		}

		$max = (int) apply_filters( 'refraction/social_login/limit', 30 );

		if ( ! ( new Rate_Limiter( new Transient_Counter_Store() ) )->hit( 'social|' . Submit_Handler::client_ip(), $max, 15 * MINUTE_IN_SECONDS ) ) {
			self::leave( self::saying( $here, $id, 'limit', $provider ) );
		}

		$ticket = [
			'kind' => 'go',
			'provider' => $provider,
			'state' => self::pack( random_bytes( 24 ) ),
			'verifier' => self::pack( random_bytes( 32 ) ),
			'page' => $page,
			'widget' => $id,
			'here' => $here,
			'back' => isset( $post['rfla_back'] ) && is_string( $post['rfla_back'] ) ? Account::on_site( $post['rfla_back'], '' ) : '',
		];
		self::hand( $ticket );
		$ask = [
			'client_id' => self::keys( $provider )['id'],
			'redirect_uri' => self::address( $provider ),
			'response_type' => 'code',
			'scope' => self::providers()[ $provider ]['scope'],
			'state' => $ticket['state'],
		];

		if ( 'google' === $provider ) {
			$ask += [
				'nonce' => self::nonce( $ticket ),
				'code_challenge' => self::pack( hash( 'sha256', $ticket['verifier'], true ) ),
				'code_challenge_method' => 'S256',
				'prompt' => 'select_account',
			];
		}

		nocache_headers();
		wp_redirect( self::providers()[ $provider ]['auth'] . '?' . http_build_query( $ask, '', '&', PHP_QUERY_RFC3986 ) ); // phpcs:ignore WordPress.Security.SafeRedirect.wp_redirect_wp_redirect -- to Google or Facebook, on purpose.
		exit;
	}

	/** Ties Google's answer to this try, without showing the ticket's own key. */
	private static function nonce( array $ticket ): string {
		return hash( 'sha256', 'nonce' . $ticket['verifier'] );
	}

	/** A form on another site does not start it. */
	private static function is_from_here(): bool {
		$origin = isset( $_SERVER['HTTP_ORIGIN'] ) ? wp_parse_url( esc_url_raw( wp_unslash( $_SERVER['HTTP_ORIGIN'] ) ), PHP_URL_HOST ) : '';
		$own = array_map( static fn( string $url ) => wp_parse_url( $url, PHP_URL_HOST ), [ home_url(), site_url() ] );

		return ! $origin || in_array( $origin, $own, true );
	}

	private static function leave( string $url ): void {
		nocache_headers();
		wp_safe_redirect( $url );
		exit;
	}

	private static function saying( string $page, string $widget, string $code, string $provider ): string {
		return add_query_arg( self::SAID, "$widget.$code.$provider", $page );
	}

	/* ---------- and back ---------- */

	/** Google or Facebook sent the person back. */
	public static function come_back(): void {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- the state is the proof.
		$text = static fn( string $name ): string => isset( $_GET[ $name ] ) && is_string( $_GET[ $name ] ) ? sanitize_text_field( wp_unslash( $_GET[ $name ] ) ) : '';
		// phpcs:enable
		$provider = $text( self::ARG );

		if ( ! isset( self::providers()[ $provider ] ) ) {
			return;
		}

		$ticket = self::ticket( 'go' );

		if ( ! $ticket || $provider !== $ticket['provider'] || ! hash_equals( $ticket['state'], $text( 'state' ) ) ) {
			nocache_headers();
			wp_die(
				esc_html__( 'This sign-in took too long, or was opened in another browser. Go back to the page and try again.', 'refraction' ),
				esc_html__( 'Try again', 'refraction' ),
				[ 'response' => 400, 'link_url' => esc_url( home_url( '/' ) ), 'link_text' => esc_html__( 'Go to the home page', 'refraction' ) ]
			);
		}

		// Used once, whatever comes of it.
		self::hand( null );
		Account::$page = $ticket['here'];
		$say = static function ( string $code ) use ( $ticket, $provider ): void {
			self::leave( self::saying( $ticket['here'], $ticket['widget'], $code, $provider ) );
		};
		$settings = self::settings( (int) $ticket['page'], $ticket['widget'] );

		if ( null === $settings || ! self::is_ready( $provider ) ) {
			$say( 'failed' );
		}

		if ( '' === $text( 'code' ) ) {
			$say( 'access_denied' === $text( 'error' ) ? 'cancelled' : 'failed' );
		}

		$person = 'google' === $provider ? self::ask_google( $text( 'code' ), $ticket ) : self::ask_facebook( $text( 'code' ) );

		if ( ! $person ) {
			$say( 'failed' );
		}

		$say_or_go = self::enter( $person + [ 'provider' => $provider ], $settings, $ticket );
		false === strpos( $say_or_go, '/' ) ? $say( $say_or_go ) : self::leave( $say_or_go );
	}

	/** Asks for JSON; nothing about this site goes along but its keys. */
	private static function ask( string $method, string $url, array $data ): array {
		$answer = wp_remote_request( 'GET' === $method ? add_query_arg( array_map( 'rawurlencode', $data ), $url ) : $url, [
			'method' => $method,
			'timeout' => 12,
			'redirection' => 0,
			'user-agent' => 'Refraction',
			'headers' => [ 'Accept' => 'application/json' ],
		] + ( 'GET' === $method ? [] : [ 'body' => $data ] ) );
		$body = is_wp_error( $answer ) || 200 !== wp_remote_retrieve_response_code( $answer ) ? null : json_decode( wp_remote_retrieve_body( $answer ), true );

		return is_array( $body ) ? $body : [];
	}

	private static function code_for_token( string $provider, string $code, array $more = [] ): array {
		$keys = self::keys( $provider );

		return self::ask( 'POST', self::providers()[ $provider ]['token'], [
			'client_id' => $keys['id'],
			'client_secret' => $keys['secret'],
			'redirect_uri' => self::address( $provider ),
			'code' => $code,
		] + $more );
	}

	/** Who came back from Google. The answer comes straight from Google over https, so its signature needs no check of its own. */
	private static function ask_google( string $code, array $ticket ): ?array {
		$token = self::code_for_token( 'google', $code, [ 'grant_type' => 'authorization_code', 'code_verifier' => $ticket['verifier'] ] );
		$parts = explode( '.', is_string( $token['id_token'] ?? null ) ? $token['id_token'] : '' );
		$who = 3 === count( $parts ) ? json_decode( (string) base64_decode( strtr( $parts[1], '-_', '+/' ) ), true ) : null; // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode -- how Google packs it.
		$good = is_array( $who )
			&& self::keys( 'google' )['id'] === ( $who['aud'] ?? '' )
			&& in_array( $who['iss'] ?? '', [ 'https://accounts.google.com', 'accounts.google.com' ], true )
			&& (int) ( $who['exp'] ?? 0 ) > time()
			&& hash_equals( self::nonce( $ticket ), (string) ( $who['nonce'] ?? '' ) );

		if ( ! $good ) {
			return null;
		}

		$email = self::email( $who['email'] ?? '' );
		$checked = '' !== $email && in_array( $who['email_verified'] ?? false, [ true, 'true' ], true );

		return self::person( $who['sub'] ?? '', $email, $who['given_name'] ?? '', $who['family_name'] ?? '', $checked )
			// Google speaks for its own addresses and those of its workplaces; any other may have changed hands since.
			+ [ 'theirs' => $checked && ( ! empty( $who['hd'] ) || preg_match( '/@(gmail|googlemail)\.com$/i', $email ) ) ];
	}

	/** Who came back from Facebook. It does not say whether the address was checked, so it never opens an account by itself. */
	private static function ask_facebook( string $code ): ?array {
		$token = self::code_for_token( 'facebook', $code )['access_token'] ?? '';

		if ( ! is_string( $token ) || '' === $token ) {
			return null;
		}

		$who = self::ask( 'GET', self::providers()['facebook']['me'], [
			'fields' => 'id,first_name,last_name,email',
			'access_token' => $token,
			'appsecret_proof' => hash_hmac( 'sha256', $token, self::keys( 'facebook' )['secret'] ),
		] );

		return self::person( $who['id'] ?? '', self::email( $who['email'] ?? '' ), $who['first_name'] ?? '', $who['last_name'] ?? '', false ) + [ 'theirs' => false ];
	}

	private static function email( $email ): string {
		return is_string( $email ) && is_email( $email ) ? sanitize_email( $email ) : '';
	}

	private static function person( $id, string $email, $first, $last, bool $checked ): array {
		$name = static fn( $text ): string => is_string( $text ) ? mb_substr( sanitize_text_field( $text ), 0, 100 ) : '';

		return [
			'id' => is_scalar( $id ) ? preg_replace( '/[^\w.\-]/', '', (string) $id ) : '',
			'email' => $email,
			'first' => $name( $first ),
			'last' => $name( $last ),
			'checked' => $checked,
		];
	}

	/* ---------- in ---------- */

	/** Lets the person in, or says why not. @return string An address to go to, or the code of what the page says. */
	private static function enter( array $person, array $settings, array $ticket ): string {
		if ( '' === $person['id'] ) {
			return 'failed';
		}

		$post = [ 'rfla_back' => $ticket['back'] ];
		$known = self::owner( $person );

		if ( $known ) {
			return self::sign_in( $known, $person, $settings, $post );
		}

		$ticket = [ 'widget' => $ticket['widget'], 'back' => $ticket['back'], 'person' => $person ];
		$same = '' !== $person['email'] ? get_user_by( 'email', $person['email'] ) : false;

		if ( $same ) {
			// An account made here with this address may be a stranger's who waits for its owner to come.
			$unsure = get_user_meta( $same->ID, Confirm::UNPROVEN, true ) && ! Confirm::waits( $same->ID );

			// Staff always show their password first: more than their own things depends on it.
			if ( ! $person['theirs'] || $unsure || array_filter( Account::STAFF_RIGHTS, static fn( string $right ): bool => user_can( $same, $right ) ) ) {
				self::hand( [ 'kind' => 'link' ] + $ticket );

				return 'password';
			}

			$to = self::sign_in( $same, $person, $settings, $post );

			if ( false !== strpos( $to, '/' ) ) {
				self::connect( $same, $person );
			}

			return $to;
		}

		if ( 'yes' !== $settings['show_register'] || ! Account::is_open() ) {
			return 'closed';
		}

		$needs = isset( $settings['needs'] ) && is_callable( $settings['needs'] ) ? (string) $settings['needs']( $person ) : ( self::missing( $settings, $person ) ? 'finish' : '' );

		if ( '' !== $needs ) {
			'finish' === $needs && self::hand( [ 'kind' => 'finish' ] + $ticket );

			return $needs;
		}

		$made = self::make( $person, $settings, [], $post );

		return $made['ok'] ? ( $made['go'] ?? ( $made['sent'] ? 'sent' : 'unsent' ) ) : 'refused';
	}

	/** Whose account this person at Google or Facebook is connected to. */
	private static function owner( array $person ): ?\WP_User {
		$found = get_users( [ 'meta_key' => self::META . $person['provider'], 'meta_value' => $person['id'], 'number' => 1 ] ); // phpcs:ignore WordPress.DB.SlowDBQuery -- once, while somebody signs in.

		return $found[0] ?? null;
	}

	/** Signs in as WordPress does, so what other plugins hold back (a locked account, a second step) stays held back. */
	private static function sign_in( \WP_User $user, array $person, array $settings, array $post ): string {
		if ( $person['theirs'] && Confirm::waits( $user->ID ) && 0 === strcasecmp( $person['email'], $user->user_email ) ) {
			// Somebody began this account with their address and never showed it was theirs: the password may be a stranger's.
			wp_set_password( wp_generate_password( 32 ), $user->ID );
			delete_user_meta( $user->ID, Confirm::META );
			delete_user_meta( $user->ID, Confirm::UNPROVEN );
			self::disconnect( $user->ID );
			$user = get_userdata( $user->ID );
		}

		$let = apply_filters( 'wp_authenticate_user', $user, '' );
		$let = is_wp_error( $let ) ? $let : apply_filters( 'authenticate', $user, $user->user_login, '' );

		if ( ! $let instanceof \WP_User ) {
			return is_wp_error( $let ) && 'rf_unconfirmed' === $let->get_error_code() ? 'confirm' : 'blocked';
		}

		wp_set_current_user( $user->ID );
		wp_set_auth_cookie( $user->ID, false, is_ssl() );
		do_action( 'wp_login', $user->user_login, $user ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- WordPress's own.

		return Account::destination( $settings, $user, $post );
	}

	public static function disconnect( int $user_id ): void {
		foreach ( array_keys( self::providers() ) as $provider ) {
			delete_user_meta( $user_id, self::META . $provider );
		}
	}

	/** Remembers who they are there, and tells the owner of the account. */
	private static function connect( \WP_User $user, array $person ): void {
		update_user_meta( $user->ID, self::META . $person['provider'], $person['id'] );
		$site = wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES );
		$label = self::label( $person['provider'] );
		wp_mail(
			$user->user_email,
			/* translators: 1: site name, 2: Google or Facebook. */
			sprintf( __( '[%1$s] You can now sign in with %2$s', 'refraction' ), $site, $label ),
			/* translators: 1: person's name, 2: Google or Facebook, 3: site name. */
			sprintf( __( "Hello %1\$s,\n\nYour account at %3\$s is now connected to %2\$s: you can sign in with it from now on.\n\nIf this was not you, choose a new password and tell us.", 'refraction' ), $user->display_name, $label, $site )
		);
	}

	/** After the password was right: connects what the person came with, if it is the account it was about. */
	public static function after_password( \WP_User $user ): void {
		$ticket = self::ticket( 'link' );

		if ( ! $ticket ) {
			return;
		}

		self::hand( null );

		if ( 0 === strcasecmp( $ticket['person']['email'], $user->user_email ) && ! self::owner( $ticket['person'] ) ) {
			self::connect( $user, $ticket['person'] );

			if ( $ticket['person']['theirs'] ) {
				delete_user_meta( $user->ID, Confirm::UNPROVEN );
			}
		}
	}

	/* ---------- a new account ---------- */

	/** The boxes a new account needs and the person did not bring: name => field. Passwords are not needed. */
	public static function missing( array $settings, array $person ): array {
		$has = self::brings( $person );

		return array_filter( Fields::rows( $settings['fields'] ?? [] ), static fn( array $field ): bool => $field['required'] && ! in_array( $field['type'], [ 'password', 'password_again' ], true ) && '' === ( $has[ $field['name'] ] ?? '' ) );
	}

	private static function brings( array $person ): array {
		return [ 'email' => $person['email'], 'first_name' => $person['first'], 'last_name' => $person['last'] ];
	}

	private static function make( array $person, array $settings, array $answers, array $post ): array {
		$values = array_filter( self::brings( $person ), 'strlen' ) + $answers;

		return Account::make( $settings, Fields::rows( $settings['fields'] ?? [] ), $values, wp_generate_password( 32 ), $post, static function ( int $id ) use ( $person ) {
			update_user_meta( $id, self::META . $person['provider'], $person['id'] );
		}, $person['checked'] );
	}

	/** The form with what was missing. Only who holds the ticket can send it, and what they brought is not asked again. */
	public static function finish( array $settings, array $post, string $id ): array {
		$ticket = self::ticket( 'finish' );
		$no = static fn( string $message, array $errors = [], array $more = [] ): array => [ 'ok' => false, 'message' => $message, 'errors' => $errors ] + $more;

		if ( ! $ticket || $id !== $ticket['widget'] || self::owner( $ticket['person'] ) ) {
			return $no( __( 'This took too long. Sign in again to go on.', 'refraction' ), [], [ 'screen' => 'login' ] );
		}

		if ( 'yes' !== $settings['show_register'] || ! Account::is_open() ) {
			return $no( __( 'New accounts are closed on this site.', 'refraction' ) );
		}

		$sent = isset( $post['f'] ) && is_array( $post['f'] ) ? $post['f'] : [];
		list( $values, $errors ) = Account::answers( self::missing( $settings, $ticket['person'] ), $sent );

		if ( isset( $values['email'] ) && empty( $errors['email'] ) && email_exists( $values['email'] ) ) {
			$ticket['person']['email'] = $values['email'];
			self::hand( [ 'kind' => 'link' ] + $ticket );

			return $no( self::words( 'password', $ticket['person']['provider'] ), [], [ 'screen' => 'login', 'values' => [ 'user' => $values['email'] ] ] );
		}

		if ( $errors ) {
			return $no( Account::count_wrong( $errors ), $errors, [ 'values' => $values ] );
		}

		$made = self::make( $ticket['person'], $settings, $values, [ 'rfla_back' => $ticket['back'] ] );

		if ( $made['ok'] ) {
			self::hand( null );
		}

		return $made;
	}

	/** Another form asked what was missing and made the account (0.206.0): from now on this person signs in to it. */
	public static function adopt( \WP_User $user ): void {
		$ticket = self::ticket( 'finish' );

		if ( ! $ticket ) {
			return;
		}

		self::hand( null );

		if ( ! self::owner( $ticket['person'] ) ) {
			update_user_meta( $user->ID, self::META . $ticket['person']['provider'], $ticket['person']['id'] );

			if ( $ticket['person']['checked'] && 0 === strcasecmp( $ticket['person']['email'], $user->user_email ) ) {
				delete_user_meta( $user->ID, Confirm::UNPROVEN );
			}
		}
	}

	/* ---------- what the page says ---------- */

	private static function words( string $code, string $provider ): string {
		$words = [
			/* translators: %s: Google or Facebook. */
			'cancelled' => __( 'Signing in with %s was cancelled. Nothing has changed.', 'refraction' ),
			/* translators: %s: Google or Facebook. */
			'failed' => __( '%s did not answer as expected. Try again, or sign in another way.', 'refraction' ),
			/* translators: %s: Google or Facebook. */
			'closed' => __( 'No account here belongs to this %s account, and new accounts are closed. Sign in another way.', 'refraction' ),
			/* translators: %s: Google or Facebook. */
			'password' => __( 'There is already an account with this email address. Sign in with its password once, and %s works from then on. No password yet? Choose one with the link for a forgotten password.', 'refraction' ),
			/* translators: %s: Google or Facebook. */
			'noemail' => __( '%s did not give an email address, and a new account needs one. Create an account another way.', 'refraction' ),
			'confirm' => __( 'Confirm your email address first: open the link we sent you.', 'refraction' ),
			'sent' => __( 'Almost there. Open the link we sent to your email address to finish your account.', 'refraction' ),
			'unsent' => __( 'Your account is made, but this site could not send the email that confirms it. Contact us to finish it.', 'refraction' ),
			'refused' => __( 'This site could not make your account. Contact us if you think it should.', 'refraction' ),
			'blocked' => __( 'This account can not sign in right now. Contact us if you think it should.', 'refraction' ),
			'limit' => __( 'Too many tries. Wait a few minutes and try again.', 'refraction' ),
			'finish' => __( 'This took too long. Sign in again to go on.', 'refraction' ),
		];

		return isset( $words[ $code ] ) ? sprintf( $words[ $code ], self::label( $provider ) ) : '';
	}

	/** What a widget shows after somebody came back, in the form of Account's results. */
	public static function result( string $widget ): array {
		$said = isset( $_GET[ self::SAID ] ) && is_string( $_GET[ self::SAID ] ) ? explode( '.', sanitize_text_field( wp_unslash( $_GET[ self::SAID ] ) ) ) : []; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- only which of our own words shows.

		if ( 3 !== count( $said ) || $widget !== $said[0] || ! isset( self::providers()[ $said[2] ] ) ) {
			return [];
		}

		if ( 'finish' === $said[1] && self::unfinished( $widget ) ) {
			return [ 'ok' => true, 'op' => 'finish', 'message' => '' ];
		}

		$words = self::words( $said[1], $said[2] );
		$link = 'password' === $said[1] ? self::ticket( 'link' ) : null;

		return '' === $words ? [] : [
			'ok' => 'sent' === $said[1],
			'op' => 'login',
			'message' => $words,
			'values' => $link && $widget === $link['widget'] ? [ 'user' => $link['person']['email'] ] : [],
		];
	}

	/** Who still has something to fill in for this widget. */
	public static function unfinished( string $widget ): ?array {
		$ticket = self::ticket( 'finish' );

		return $ticket && $widget === $ticket['widget'] ? $ticket['person'] : null;
	}

	public static function keep_out_of_caches(): void {
		if ( ! isset( $_GET[ self::SAID ] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			return;
		}

		nocache_headers();

		if ( ! defined( 'DONOTCACHEPAGE' ) ) {
			define( 'DONOTCACHEPAGE', true ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals -- the name caching plugins read.
		}
	}
}

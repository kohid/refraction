<?php
namespace Refraction\Modules\UserProfile\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** What the widgets' script asks: always about the signed-in person, never about an id it sends. */
class Ajax {

	const ACTION = 'refraction_profile';

	/** Wrong passwords in ten minutes. */
	const TRIES = 8;

	public static function register(): void {
		add_action( 'wp_ajax_' . self::ACTION, [ __CLASS__, 'answer' ] );
	}

	public static function answer(): void {
		if ( ! check_ajax_referer( self::ACTION, 'nonce', false ) ) {
			self::fail( __( 'This page was open for too long. Reload it and try again.', 'refraction' ), 403 );
		}

		$user = wp_get_current_user();
		$op = isset( $_POST['op'] ) ? sanitize_key( wp_unslash( $_POST['op'] ) ) : '';

		switch ( $op ) {
			case 'save':
				self::save( $user );
				break;
			case 'photo':
			case 'cover':
				$problem = Photo::save( $user->ID, isset( $_FILES['photo'] ) && is_array( $_FILES['photo'] ) ? $_FILES['photo'] : [], $op ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- checked in Photo::save().
				'' === $problem ? self::done( $user, 'cover' === $op ? __( 'Cover saved.', 'refraction' ) : __( 'Photo saved.', 'refraction' ) ) : self::fail( $problem );
				break;
			case 'cover_remove':
				Photo::remove( $user->ID, 'cover' );
				self::done( $user, __( 'Cover removed.', 'refraction' ) );
				break;
			case 'photo_remove':
				Photo::remove( $user->ID );
				self::done( $user, __( 'Photo removed.', 'refraction' ) );
				break;
			case 'password':
				self::password( $user );
				break;
			case 'sessions':
				\WP_Session_Tokens::get_instance( $user->ID )->destroy_others( wp_get_session_token() );
				self::done( $user, __( 'Signed out everywhere else.', 'refraction' ) );
				break;
			case 'data_export':
			case 'data_erase':
				self::request( $user, 'data_export' === $op ? 'export_personal_data' : 'remove_personal_data' );
				break;
		}

		self::fail( __( 'Nothing to do.', 'refraction' ) );
	}

	private static function fail( string $message, int $status = 200, array $more = [] ): void {
		wp_send_json_error( [ 'message' => $message ] + $more, $status );
	}

	/** The person as they are now, for every profile widget on the page. */
	private static function done( \WP_User $user, string $message, array $more = [] ): void {
		$user = get_userdata( $user->ID );
		$filled = [ 'photo' => Photo::has( $user->ID ) ];

		foreach ( array_keys( Fields::choices() ) as $key ) {
			$filled[ $key ] = Fields::is_filled( $user, (string) $key );
		}

		wp_send_json_success( [
			'message' => $message,
			'tokens' => Fields::tokens( $user ),
			'initials' => Fields::initials( $user ),
			'photo' => Photo::url( $user->ID ),
			'cover' => Photo::url( $user->ID, 'cover' ),
			'filled' => $filled,
			'views' => self::views( $user ),
		] + $more );
	}

	/** The User Details widgets of the page, drawn again: signature => [ markup, has an answer ]. Drawn from what the site itself signed. */
	private static function views( \WP_User $user ): array {
		$views = [];

		foreach ( isset( $_POST['views'] ) && is_array( $_POST['views'] ) ? array_slice( wp_unslash( $_POST['views'] ), 0, 150 ) : [] as $view ) { // phpcs:ignore WordPress.Security -- the nonce is checked in answer(), each view by its signature.
			$sig = is_array( $view ) && is_string( $view['sig'] ?? null ) ? $view['sig'] : '';
			$config = Fields::verify( is_array( $view ) && is_string( $view['config'] ?? null ) ? $view['config'] : '', $sig );

			if ( null !== $config ) {
				$views[ $sig ] = Info::draw( $user, $config );
			}
		}

		return $views;
	}

	private static function save( \WP_User $user ): void {
		// phpcs:disable WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput -- checked in answer(); each value in Fields::check().
		$fields = Fields::verify_all( isset( $_POST['forms'] ) && is_array( $_POST['forms'] ) ? wp_unslash( $_POST['forms'] ) : [ wp_unslash( array_intersect_key( $_POST, [ 'config' => 1, 'sig' => 1 ] ) ) ] );
		$posted = isset( $_POST['values'] ) && is_array( $_POST['values'] ) ? wp_unslash( $_POST['values'] ) : [];
		// phpcs:enable

		if ( null === $fields ) {
			self::fail( __( 'This page was open for too long. Reload it and try again.', 'refraction' ), 403 );
		}

		$result = Fields::save( $user, $fields, $posted );

		if ( $result['errors'] ) {
			$count = count( $result['errors'] );
			/* translators: %d: number of answers. */
			self::fail( sprintf( _n( 'Check %d answer, then save again.', 'Check %d answers, then save again.', $count, 'refraction' ), $count ), 200, [ 'errors' => $result['errors'] ] );
		}

		$user = get_userdata( $user->ID );
		$shown = [];

		foreach ( $fields as $key => $field ) {
			$shown[ $key ] = View::value( $user, $field );
		}

		self::done( $user, trim( __( 'Saved.', 'refraction' ) . ' ' . $result['note'] ), [ 'shown' => $shown ] );
	}

	private static function password( \WP_User $user ): void {
		// phpcs:disable WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput -- checked in answer(); passwords are taken as typed.
		$read = static fn( string $name ): string => isset( $_POST[ $name ] ) && is_string( $_POST[ $name ] ) ? trim( wp_unslash( $_POST[ $name ] ) ) : '';
		// phpcs:enable
		$new = $read( 'new' );
		$rate = 'rfp_pass_' . $user->ID;

		if ( (int) get_transient( $rate ) >= self::TRIES ) {
			self::fail( __( 'Too many tries. Wait ten minutes and try again.', 'refraction' ) );
		}

		$current = $read( 'current' );

		// WordPress's sign-in screen compares a password as it arrives, with its quotes escaped; other plugins do not.
		if ( ! wp_check_password( $current, $user->user_pass, $user->ID ) && ! wp_check_password( wp_slash( $current ), $user->user_pass, $user->ID ) ) {
			set_transient( $rate, (int) get_transient( $rate ) + 1, 10 * MINUTE_IN_SECONDS );
			self::fail( __( 'Check your current password.', 'refraction' ), 200, [ 'errors' => [ 'current' => __( 'This is not your current password.', 'refraction' ) ] ] );
		}

		if ( mb_strlen( $new ) < 8 ) {
			self::fail( __( 'Choose a longer password.', 'refraction' ), 200, [ 'errors' => [ 'new' => __( 'Use at least 8 characters.', 'refraction' ) ] ] );
		}

		if ( false !== strpos( $new, '\\' ) ) {
			self::fail( __( 'Choose another password.', 'refraction' ), 200, [ 'errors' => [ 'new' => __( 'A password can not contain the character "\\".', 'refraction' ) ] ] );
		}

		// The new password signs this browser in again: the nonce the page goes on with belongs to the new sign-in.
		add_action( 'set_logged_in_cookie', static function ( $cookie ) {
			$_COOKIE[ LOGGED_IN_COOKIE ] = $cookie;
		} );

		$saved = wp_update_user( [ 'ID' => $user->ID, 'user_pass' => wp_slash( $new ) ] );

		if ( is_wp_error( $saved ) ) {
			self::fail( $saved->get_error_message() );
		}

		delete_transient( $rate );
		\WP_Session_Tokens::get_instance( $user->ID )->destroy_others( wp_get_session_token() );
		self::done( $user, __( 'Password changed. Other devices are signed out.', 'refraction' ), [ 'nonce' => wp_create_nonce( self::ACTION ) ] );
	}

	/** WordPress's own privacy tools: a link to confirm goes to the person, then the request waits in Tools. */
	private static function request( \WP_User $user, string $action ): void {
		$request = wp_create_user_request( $user->user_email, $action );

		if ( is_wp_error( $request ) ) {
			self::fail( 'duplicate_request' === $request->get_error_code() ? __( 'You asked for this already. Look for our email with the link to confirm it.', 'refraction' ) : $request->get_error_message() );
		}

		$sent = wp_send_user_request( $request );

		if ( is_wp_error( $sent ) ) {
			wp_delete_post( $request, true );
			self::fail( __( 'This site could not send the email that confirms your request. Contact us instead.', 'refraction' ) );
		}

		/* translators: %s: email address. */
		self::done( $user, sprintf( __( 'Open the link we sent to %s to confirm. We then handle your request.', 'refraction' ), $user->user_email ) );
	}
}

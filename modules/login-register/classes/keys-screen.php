<?php
namespace Refraction\Modules\LoginRegister\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Refraction > Social Sign-In: the site's own keys for Google and Facebook, and how to get them. A saved secret is never shown again. */
class Keys_Screen {

	const SLUG = 'refraction-social-login';
	const ACTION = 'refraction_social_login';
	const CAPABILITY = 'manage_options';

	public static function register(): void {
		add_action( 'admin_post_' . self::ACTION, [ __CLASS__, 'save' ] );
	}

	public static function url(): string {
		return admin_url( 'admin.php?page=' . self::SLUG );
	}

	public static function save(): void {
		if ( ! current_user_can( self::CAPABILITY ) ) {
			wp_die( esc_html__( 'You cannot change these keys.', 'refraction' ), '', [ 'response' => 403 ] );
		}

		check_admin_referer( self::ACTION );

		$sent = isset( $_POST['keys'] ) && is_array( $_POST['keys'] ) ? wp_unslash( $_POST['keys'] ) : []; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- each one below.
		$clean = static fn( $key ): string => is_string( $key ) ? (string) preg_replace( '/[^\x21-\x7e]+/', '', wp_strip_all_tags( $key ) ) : '';
		$all = [];

		foreach ( array_keys( Social::providers() ) as $provider ) {
			$id = $clean( $sent[ $provider ]['id'] ?? '' );
			$secret = $clean( $sent[ $provider ]['secret'] ?? '' );

			if ( '' !== $id ) {
				$all[ $provider ] = [ 'id' => $id, 'secret' => '' !== $secret ? $secret : Social::keys( $provider )['secret'] ];
			}
		}

		update_option( Social::OPTION, $all, false );
		wp_safe_redirect( add_query_arg( 'saved', '1', self::url() ) );
		exit;
	}

	/** What to do at each of them, in order. Their own names for things stay as they are on their screens. */
	private static function guide( string $provider ): array {
		if ( 'google' === $provider ) {
			return [
				'link' => 'https://console.cloud.google.com/auth/clients',
				'open' => __( 'Open Google Cloud', 'refraction' ),
				'steps' => [
					__( 'Open Google Cloud, sign in and create a project, or choose one you have.', 'refraction' ),
					__( 'Under Branding, fill in the name of your site and your email address. Under Audience, choose External and publish the app.', 'refraction' ),
					__( 'Under Clients, create a client of the type "Web application".', 'refraction' ),
					__( 'Copy "Address to give them" into its "Authorized redirect URIs" and create it.', 'refraction' ),
					__( 'Copy the Client ID and the Client secret it shows into the boxes here, and save.', 'refraction' ),
				],
				'id' => __( 'Client ID', 'refraction' ),
				'secret' => __( 'Client secret', 'refraction' ),
			];
		}

		return [
			'link' => 'https://developers.facebook.com/apps/',
			'open' => __( 'Open Meta for Developers', 'refraction' ),
			'steps' => [
				__( 'Open Meta for Developers, sign in and create an app. Choose the use case about signing people in with Facebook Login.', 'refraction' ),
				__( 'Open that use case to customize it, and add the permission "email".', 'refraction' ),
				__( 'In its Settings, copy "Address to give them" into "Valid OAuth Redirect URIs" and save.', 'refraction' ),
				__( 'Under App settings, Basic: fill in the address of your privacy policy, then copy the App ID and the App secret into the boxes here, and save.', 'refraction' ),
				__( 'Publish the app. Until then only you can sign in with it.', 'refraction' ),
			],
			'id' => __( 'App ID', 'refraction' ),
			'secret' => __( 'App secret', 'refraction' ),
		];
	}

	public static function render(): void {
		$host = (string) wp_parse_url( home_url(), PHP_URL_HOST );
		$plain = 'https' !== wp_parse_url( home_url(), PHP_URL_SCHEME ) && 'localhost' !== $host;
		?>
		<div class="wrap">
			<h1><?php echo esc_html__( 'Social Sign-In', 'refraction' ); ?></h1>
			<p class="rf-addons-intro"><?php echo esc_html__( 'Let people sign in with Google or Facebook. Fill in the keys here once, then choose the buttons in the Login And Registration widget. Nothing goes to Google or Facebook until somebody presses a button.', 'refraction' ); ?></p>
			<?php if ( isset( $_GET['saved'] ) ) : // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- only words on the screen. ?>
				<div class="notice notice-success" role="status"><p><?php echo esc_html__( 'Your keys are saved.', 'refraction' ); ?></p></div>
			<?php endif; ?>
			<?php if ( $plain ) : ?>
				<div class="notice notice-warning"><p><?php echo esc_html__( 'The address of this site starts with http. Google and Facebook only send people back to a site with https.', 'refraction' ); ?></p></div>
			<?php endif; ?>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
				<input type="hidden" name="action" value="<?php echo esc_attr( self::ACTION ); ?>">
				<?php
				wp_nonce_field( self::ACTION );

				foreach ( Social::providers() as $provider => $about ) {
					self::provider( $provider, $about['label'] );
				}

				submit_button( __( 'Save keys', 'refraction' ) );
				?>
			</form>
		</div>
		<?php
	}

	private static function provider( string $provider, string $label ): void {
		$guide = self::guide( $provider );
		$keys = Social::keys( $provider );
		$ready = Social::is_ready( $provider );
		$name = 'rf-keys-' . $provider;
		?>
		<section class="rf-keys" data-provider="<?php echo esc_attr( $provider ); ?>" aria-labelledby="<?php echo esc_attr( $name ); ?>">
			<div class="rf-keys__how">
				<h2 id="<?php echo esc_attr( $name ); ?>"><?php echo esc_html( $label ); ?></h2>
				<span class="rf-keys__state<?php echo $ready ? ' is-ready' : ''; ?>"><?php echo esc_html( $ready ? __( 'Ready to use', 'refraction' ) : __( 'Not set up', 'refraction' ) ); ?></span>
				<details<?php echo $ready ? '' : ' open'; ?>>
					<summary><?php echo esc_html__( 'How to get the keys', 'refraction' ); ?></summary>
					<ol>
						<?php foreach ( $guide['steps'] as $step ) : ?>
							<li><?php echo esc_html( $step ); ?></li>
						<?php endforeach; ?>
					</ol>
					<a class="button" href="<?php echo esc_url( $guide['link'] ); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html( $guide['open'] ); ?></a>
				</details>
			</div>
			<div class="rf-keys__boxes">
				<label for="<?php echo esc_attr( $name ); ?>-address"><?php echo esc_html__( 'Address to give them', 'refraction' ); ?></label>
				<input type="text" id="<?php echo esc_attr( $name ); ?>-address" class="rf-keys__address" value="<?php echo esc_attr( Social::address( $provider ) ); ?>" readonly onfocus="this.select()">
				<label for="<?php echo esc_attr( $name ); ?>-id"><?php echo esc_html( $guide['id'] ); ?></label>
				<input type="text" id="<?php echo esc_attr( $name ); ?>-id" name="keys[<?php echo esc_attr( $provider ); ?>][id]" value="<?php echo esc_attr( $keys['id'] ); ?>" autocomplete="off" spellcheck="false" aria-describedby="<?php echo esc_attr( $name ); ?>-off">
				<p id="<?php echo esc_attr( $name ); ?>-off"><?php echo esc_html__( 'Empty it to turn this one off and remove its secret.', 'refraction' ); ?></p>
				<label for="<?php echo esc_attr( $name ); ?>-secret"><?php echo esc_html( $guide['secret'] ); ?></label>
				<input type="password" id="<?php echo esc_attr( $name ); ?>-secret" name="keys[<?php echo esc_attr( $provider ); ?>][secret]" value="" autocomplete="new-password" aria-describedby="<?php echo esc_attr( $name ); ?>-kept">
				<p id="<?php echo esc_attr( $name ); ?>-kept"><?php echo esc_html( '' !== $keys['secret'] ? __( 'A secret is saved and is not shown. Leave this empty to keep it.', 'refraction' ) : __( 'Never shown again after you save it.', 'refraction' ) ); ?></p>
			</div>
		</section>
		<?php
	}
}

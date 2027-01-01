<?php
namespace Refraction\Modules\SiteSettings\Classes;

use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** The screen's page and script. */
class Screen {

	const SLUG = 'refraction-site-settings';
	const CAPABILITY = 'edit_theme_options';

	public static function register(): void {
		add_action( 'admin_enqueue_scripts', [ __CLASS__, 'enqueue' ] );
	}

	private static function is_current(): bool {
		return self::SLUG === ( $_GET['page'] ?? '' ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended, WordPress.Security.ValidatedSanitizedInput
	}

	public static function enqueue(): void {
		if ( ! self::is_current() || ! Store::can_edit() ) {
			return;
		}

		$min = defined( 'SCRIPT_DEBUG' ) && SCRIPT_DEBUG ? '' : '.min';

		wp_enqueue_media();
		wp_enqueue_style( 'refraction-site-settings', REFRACTION_ASSETS_URL . 'css/modules/site-settings/site-settings' . $min . '.css', [ 'refraction-admin-design', 'refraction-icons' ], REFRACTION_VERSION );
		wp_enqueue_script( 'refraction-site-settings', REFRACTION_ASSETS_URL . 'js/site-settings' . $min . '.js', [ 'react', 'react-dom', 'wp-api-fetch', 'wp-i18n' ], REFRACTION_VERSION, true );
		wp_set_script_translations( 'refraction-site-settings', 'refraction' );
		wp_localize_script( 'refraction-site-settings', 'refractionSiteSettings', [
			'samples' => add_query_arg( Samples::ARG, 1, home_url( '/' ) ),
			'home' => add_query_arg( Samples::BARE, 1, home_url( '/' ) ),
			'editor' => self::editor_url(),
			'kit' => Store::kit()->get_main_id(),
			'more' => self::more(),
		] );
	}

	/** Site Settings open in the editor over the page changed last; '' when no page was made with Refraction yet. */
	private static function editor_url(): string {
		$last = get_posts( [ 'post_type' => 'page', 'post_status' => [ 'publish', 'draft' ], 'posts_per_page' => 1, 'orderby' => 'modified', 'meta_key' => '_refraction_edit_mode', 'meta_value' => 'builder' ] ); // phpcs:ignore WordPress.DB.SlowDBQuery
		$document = $last ? Plugin::$instance->documents->get( $last[0]->ID ) : null;

		return $document ? add_query_arg( 'active-document', Store::kit()->get_main_id(), $document->get_edit_url() ) : '';
	}

	/** Settings of this site that have their own screen, for those this person may open. */
	private static function more(): array {
		$links = [
			[ 'refraction-settings', __( 'Plugin settings', 'refraction' ), __( 'Post types, interface theme, performance and features', 'refraction' ), 'manage_options' ],
			[ 'refraction-custom-fonts', __( 'Custom fonts', 'refraction' ), __( 'Upload the fonts of your brand', 'refraction' ), 'manage_options' ],
			[ 'refraction-custom-icons', __( 'Custom icons', 'refraction' ), __( 'Upload icon sets', 'refraction' ), 'manage_options' ],
			[ 'refraction-custom-code', __( 'Custom code', 'refraction' ), __( 'Code in the head or body of every page', 'refraction' ), 'manage_options' ],
			[ 'refraction-theme-builder', __( 'Theme Builder', 'refraction' ), __( 'Header, footer and page templates', 'refraction' ), 'edit_theme_options' ],
			[ 'refraction-social-login', __( 'Social sign-in', 'refraction' ), __( 'Google and Facebook keys', 'refraction' ), 'manage_options' ],
			[ 'refraction-claude', __( 'Claude', 'refraction' ), __( 'How closely designs follow these settings', 'refraction' ), 'manage_options' ],
		];

		return array_values( array_filter( array_map( static function ( $link ) {
			return current_user_can( $link[3] ) && '' !== (string) menu_page_url( $link[0], false )
				? [ 'url' => html_entity_decode( menu_page_url( $link[0], false ) ), 'title' => $link[1], 'text' => $link[2] ] : null;
		}, $links ) ) );
	}

	public static function render(): void {
		?>
		<div class="wrap rfss-wrap">
			<h1><?php echo esc_html__( 'Site Settings', 'refraction' ); ?></h1>
			<?php if ( Store::can_edit() ) : ?>
				<div id="refraction-site-settings"><p role="status"><?php echo esc_html__( 'Loading the settings...', 'refraction' ); ?></p></div>
			<?php elseif ( ! Plugin::$instance->kits_manager->get_active_id() ) : ?>
				<p><?php echo esc_html__( 'This site has no Site Settings yet. Open a page with Refraction once, and they are made.', 'refraction' ); ?></p>
			<?php else : ?>
				<p><?php echo esc_html__( 'Your account may not change Site Settings. Ask an administrator.', 'refraction' ); ?></p>
			<?php endif; ?>
		</div>
		<?php
	}
}

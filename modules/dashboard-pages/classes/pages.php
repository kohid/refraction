<?php
namespace Refraction\Modules\DashboardPages\Classes;

use Refraction\Core\Base\Document;
use Refraction\Core\Files\CSS\Post as Post_CSS;
use Refraction\Modules\DashboardPages\Documents\Dashboard;
use Refraction\Modules\DashboardPages\Documents\Site_Page;
use Refraction\Modules\DashboardPages\Documents\User_Profile;
use Refraction\Modules\PageTemplates\Module as PageTemplatesModule;
use Refraction\Plugin;
use Refraction\TemplateLibrary\Source_Local;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The Dashboard and User Profile pages (0.168.0). Settings > Reading names a page for each and the template it shows
 * (or the newest published one). On that page the template replaces the page's content; visitors who are not signed in
 * are sent to the sign-in page, and the Dashboard can be kept to editors or administrators.
 */
class Pages {

	/** kind => [ template type, option prefix ]. */
	const KINDS = [
		'dashboard' => [ Dashboard::TYPE, 'refraction_dashboard' ],
		'profile' => [ User_Profile::TYPE, 'refraction_profile' ],
	];

	/** Who may open the Dashboard (the same words as the Records widgets). */
	const ACCESS = [ 'logged', 'editors', 'admins' ];

	public function __construct() {
		add_action( 'template_redirect', [ $this, 'guard' ], 5 );
		add_filter( 'template_include', [ $this, 'template' ], 99 );
		add_action( 'wp_enqueue_scripts', [ $this, 'enqueue' ] );
		add_filter( 'display_post_states', [ $this, 'post_states' ], 10, 2 );
		add_filter( 'body_class', [ $this, 'body_class' ] );
	}

	public static function page_id( string $kind ): int {
		return isset( self::KINDS[ $kind ] ) ? (int) get_option( self::KINDS[ $kind ][1] . '_page', 0 ) : 0;
	}

	/** The template a kind's page shows: the one chosen, else the newest published of its type (0 none). */
	public static function template_id( string $kind ): int {
		if ( ! isset( self::KINDS[ $kind ] ) ) {
			return 0;
		}

		$chosen = (int) get_option( self::KINDS[ $kind ][1] . '_template', 0 );

		if ( $chosen && 'publish' === get_post_status( $chosen ) && self::KINDS[ $kind ][0] === get_post_meta( $chosen, Document::TYPE_META_KEY, true ) ) {
			return $chosen;
		}

		$newest = self::templates( self::KINDS[ $kind ][0] );

		return $newest ? (int) array_key_first( $newest ) : 0;
	}

	/**
	 * Published templates of a type, newest first, id => title.
	 *
	 * @return array<int,string>
	 */
	public static function templates( string $type ): array {
		$posts = get_posts( [
			'post_type' => Source_Local::CPT,
			'post_status' => 'publish',
			'posts_per_page' => 100,
			'no_found_rows' => true,
			'meta_key' => Document::TYPE_META_KEY, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
			'meta_value' => $type, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
			'orderby' => 'modified',
			'order' => 'DESC',
		] );
		$out = [];

		foreach ( $posts as $post ) {
			/* translators: %d: template ID. */
			$out[ $post->ID ] = '' !== $post->post_title ? $post->post_title : sprintf( __( 'Template #%d', 'refraction' ), $post->ID );
		}

		return $out;
	}

	public static function access(): string {
		$access = (string) get_option( 'refraction_dashboard_access', 'logged' );

		return in_array( $access, self::ACCESS, true ) ? $access : 'logged';
	}

	/** Whether the signed-in visitor may open the Dashboard. */
	public static function may_open_dashboard(): bool {
		switch ( self::access() ) {
			case 'admins':
				return current_user_can( 'manage_options' );
			case 'editors':
				return current_user_can( 'edit_others_posts' );
			default:
				return is_user_logged_in();
		}
	}

	/** The kind of page this request shows ('' none): the page itself, not the editor's preview of it. */
	public static function current(): string {
		if ( ! is_page() || is_admin() || self::previewing() ) {
			return '';
		}

		$id = (int) get_queried_object_id();

		foreach ( array_keys( self::KINDS ) as $kind ) {
			if ( $id && self::page_id( $kind ) === $id && self::template_id( $kind ) ) {
				return $kind;
			}
		}

		return '';
	}

	private static function previewing(): bool {
		return isset( Plugin::$instance->preview ) && Plugin::$instance->preview->is_preview_mode();
	}

	/**
	 * Whether the editor is open on a template of this class (the panel offers some widgets only there). Outside the
	 * editor (lists of every widget) it is true.
	 */
	public static function editing( string $class ): bool {
		$editor = Plugin::$instance->editor ?? null;
		$post_id = $editor ? (int) $editor->get_post_id() : 0;

		return ! $post_id || Plugin::$instance->documents->get( $post_id ) instanceof $class;
	}

	public function guard(): void {
		$kind = self::current();

		if ( '' === $kind ) {
			return;
		}

		nocache_headers();

		if ( ! is_user_logged_in() ) {
			auth_redirect();
		}

		if ( 'dashboard' === $kind && ! self::may_open_dashboard() ) {
			$profile = self::page_id( 'profile' );
			wp_safe_redirect( $profile && self::template_id( 'profile' ) ? get_permalink( $profile ) : home_url( '/' ) );
			exit;
		}
	}

	public function template( $template ) {
		$kind = self::current();
		$page_templates = Plugin::$instance->modules_manager->get_modules( 'page-templates' );

		if ( ! $page_templates ) {
			return $template;
		}

		if ( '' !== $kind ) {
			$template_id = self::template_id( $kind );
			$document = Plugin::$instance->documents->get( $template_id );
			$page_templates->set_print_callback( static function () use ( $template_id ) {
				echo Plugin::$instance->frontend->get_builder_content_for_display( $template_id ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Builder output.
			} );

			return self::layout_path( $document instanceof Site_Page ? $document->get_layout() : 'canvas', $template );
		}

		// A Dashboard or User Profile template opened on its own (the editor's preview, its link): its layout.
		if ( is_singular( Source_Local::CPT ) ) {
			$document = Plugin::$instance->documents->get( (int) get_queried_object_id() );

			if ( $document instanceof Site_Page ) {
				return self::layout_path( $document->get_layout(), $template );
			}
		}

		return $template;
	}

	private static function layout_path( string $layout, $fallback ) {
		$path = Plugin::$instance->modules_manager->get_modules( 'page-templates' )->get_template_path( 'canvas' === $layout ? PageTemplatesModule::TEMPLATE_CANVAS : PageTemplatesModule::TEMPLATE_HEADER_FOOTER );

		return $path ? $path : $fallback;
	}

	public function enqueue(): void {
		$kind = self::current();

		if ( '' !== $kind ) {
			Post_CSS::create( self::template_id( $kind ) )->enqueue();
		}
	}

	public function body_class( array $classes ): array {
		$kind = self::current();

		if ( '' !== $kind ) {
			$classes[] = 'refraction-site-page';
			$classes[] = 'refraction-site-page-' . $kind;
			$classes[] = 'refraction-page-' . self::template_id( $kind );
		}

		return $classes;
	}

	/** "Dashboard Page" and "User Profile Page" in the Pages list, as WordPress marks the Front Page. */
	public function post_states( array $states, $post ): array {
		if ( ! $post || 'page' !== $post->post_type ) {
			return $states;
		}

		if ( self::page_id( 'dashboard' ) === (int) $post->ID ) {
			$states['refraction_dashboard'] = __( 'Dashboard Page', 'refraction' );
		}

		if ( self::page_id( 'profile' ) === (int) $post->ID ) {
			$states['refraction_profile'] = __( 'User Profile Page', 'refraction' );
		}

		return $states;
	}
}

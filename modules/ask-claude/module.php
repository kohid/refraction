<?php
namespace Refraction\Modules\AskClaude;

use Refraction\Core\Base\Module as BaseModule;
use Refraction\Modules\AskClaude\AdminMenuItems\Editor_One_Claude_Menu;
use Refraction\Modules\AskClaude\Classes\Connect;
use Refraction\Modules\AskClaude\Classes\Document_Import;
use Refraction\Modules\AskClaude\Classes\Draft_Preview;
use Refraction\Modules\AskClaude\Classes\Editor_Login;
use Refraction\Modules\AskClaude\Classes\Job_Queue;
use Refraction\Modules\AskClaude\Classes\Key_Store;
use Refraction\Modules\AskClaude\Classes\Mcp_Server;
use Refraction\Modules\AskClaude\Classes\Page_Rest;
use Refraction\Modules\AskClaude\Classes\Queue_Rest;
use Refraction\Modules\AskClaude\Classes\Rest;
use Refraction\Modules\AskClaude\Classes\Screen;
use Refraction\Modules\EditorOne\Classes\Menu_Data_Provider;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Ask Claude: a panel, opened from the WordPress admin bar (0.152.5; it was in the editor before), that builds a page, a section, or a new version of a chosen section from a
 * prompt (and reference images), using Refraction's own widgets. It calls Anthropic's API with the site's own API key,
 * only when someone presses Generate; nothing else in Refraction makes such calls. Needs PHP 8.1+ (the official SDK);
 * on older PHP the panel explains that and nothing is called. Its "Claude.ai chat" mode makes no call at all: the person
 * copies the prompt into their own Claude.ai chat and pastes the answer back (Classes\Prompt_Builder). Its "Claude Code"
 * mode makes none either: requests wait in a queue that a Claude Code session watches and answers (Classes\Queue_Rest).
 */
class Module extends BaseModule {

	const SCRIPT = 'refraction-ask-claude';

	public function get_name() {
		return 'ask-claude';
	}

	public static function php_ok(): bool {
		return version_compare( PHP_VERSION, '8.1', '>=' ) && function_exists( 'sodium_crypto_secretbox' );
	}

	/** Anyone who can edit pages may ask; only administrators manage the key. */
	public static function can_use(): bool {
		return current_user_can( 'edit_posts' );
	}

	public function __construct() {
		parent::__construct();

		add_action( 'rest_api_init', [ new Rest(), 'register' ] );
		add_action( 'rest_api_init', [ new Queue_Rest(), 'register' ] );
		add_action( 'rest_api_init', [ new Mcp_Server(), 'register' ] );
		add_action( 'rest_api_init', [ new Page_Rest(), 'register' ] );
		add_action( 'rest_api_init', [ new Document_Import(), 'register' ] );
		add_action( 'rest_api_init', [ Connect::class, 'register' ] );
		add_action( 'refraction/editor-one/menu/register', static function ( Menu_Data_Provider $menu ) {
			$menu->register_menu( new Editor_One_Claude_Menu() );
		} );
		Draft_Preview::register();
		Editor_Login::register();
		add_action( 'init', [ Job_Queue::class, 'register' ] );
		add_action( 'admin_bar_menu', [ $this, 'admin_bar' ], 90 );
		add_action( 'wp_enqueue_scripts', [ $this, 'enqueue' ] );
		add_action( 'admin_enqueue_scripts', [ $this, 'enqueue' ] );
	}

	/**
	 * The page this screen is about, when the person may edit it with Refraction: the page shown on the site, or the
	 * one open in wp-admin's post screen. 0 elsewhere (then the panel can only create a new page).
	 */
	public static function current_page(): int {
		$id = 0;

		if ( Screen::is_current() ) {
			return Screen::asked_page();
		}

		if ( is_admin() ) {
			$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
			$id = $screen && 'post' === $screen->base ? (int) ( $_GET['post'] ?? 0 ) : 0; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		} elseif ( is_singular() ) {
			$id = (int) get_queried_object_id();
		}

		return self::editable( $id );
	}

	/** The id when the person may edit that page with Refraction, else 0. */
	public static function editable( int $id ): int {
		if ( ! $id || ! current_user_can( 'edit_post', $id ) ) {
			return 0;
		}

		$document = \Refraction\Plugin::$instance->documents->get( $id );

		return $document && $document->is_editable_by_current_user() ? $id : 0;
	}

	/** Shown only where the panel can open: the admin bar of someone who may use it, outside the page editor. */
	private static function show(): bool {
		return self::can_use() && is_admin_bar_showing() && ! \Refraction\Plugin::$instance->editor->is_edit_mode();
	}

	/** @param \WP_Admin_Bar $bar */
	public function admin_bar( $bar ): void {
		if ( ! self::show() ) {
			return;
		}

		$bar->add_node( [
			'id' => 'refraction-ask-claude',
			'title' => '<span class="ab-icon" aria-hidden="true"></span><span class="ab-label">' . esc_html__( 'Ask Claude', 'refraction' ) . '</span>',
			// The panel opens over this page; without its script, the Claude screen does.
			'href' => Screen::url(),
			'meta' => [ 'title' => esc_attr__( 'Ask Claude to build or change a page', 'refraction' ) ],
		] );
	}

	/** Registers the UI and icon packages where wp-admin has not (the site's pages). */
	private static function register_packages(): void {
		foreach ( [ 'ui', 'icons' ] as $package ) {
			$asset = REFRACTION_ASSETS_PATH . "js/packages/{$package}/{$package}.asset.php";

			if ( wp_script_is( "refraction-v2-{$package}", 'registered' ) || ! is_readable( $asset ) ) {
				continue;
			}

			$config = require $asset;
			$min = \Refraction\Utils::is_script_debug() ? '' : '.min';
			wp_register_script( $config['handle'] ?? "refraction-v2-{$package}", REFRACTION_ASSETS_URL . "js/packages/{$package}/{$package}{$min}.js", $config['deps'] ?? [], REFRACTION_VERSION, true );
		}
	}

	public function enqueue(): void {
		if ( ! self::show() ) {
			return;
		}

		self::register_packages();
		$min = \Refraction\Utils::is_script_debug() ? '' : '.min';
		wp_enqueue_media();
		// The person's Refraction interface theme (Settings > Theme), on the panel only: the site keeps its own look.
		wp_enqueue_style( 'refraction-ui-themes', REFRACTION_ASSETS_URL . 'ui-theme/ui-themes.css', [], REFRACTION_VERSION );
		wp_enqueue_style( self::SCRIPT, REFRACTION_ASSETS_URL . 'css/modules/ask-claude/editor' . $min . '.css', [ 'refraction-ui-themes' ], REFRACTION_VERSION );
		// The admin bar item's icon (a dashicon, as the bar's own items use).
		wp_add_inline_style( self::SCRIPT, '#wp-admin-bar-refraction-ask-claude .ab-icon:before{content:"\\f339";top:2px}' );
		// On the Claude screen the screen itself is the panel.
		$on_screen = Screen::is_current();
		$script = $on_screen ? Screen::SCRIPT : self::SCRIPT;
		wp_enqueue_script( $script, REFRACTION_ASSETS_URL . 'js/ask-claude-' . ( $on_screen ? 'screen' : 'admin-bar' ) . $min . '.js', [ 'react', 'react-dom', 'refraction-v2-ui', 'refraction-v2-icons', 'wp-api-fetch', 'wp-i18n' ], REFRACTION_VERSION, true );
		wp_set_script_translations( $script, 'refraction' );
		$current = self::current_page();
		wp_localize_script( $script, 'refractionAskClaude', ( $on_screen ? Screen::data() : [] ) + [
			'postId' => $current,
			'uiTheme' => \Refraction\Core\Ui_Theme\Manager::current(),
			// The page shown on the site: a result put into it is seen by reloading.
			'viewing' => is_admin() ? 0 : $current,
			'phpOk' => self::php_ok(),
			'hasKey' => self::php_ok() && Key_Store::has_key(),
			'masked' => self::php_ok() ? Key_Store::masked() : '',
			'canManage' => current_user_can( 'manage_options' ),
			'model' => Key_Store::model(),
			'models' => [
				'claude-opus-5-5' => __( 'Claude Opus 5.5 (best design, slower)', 'refraction' ),
				'claude-sonnet-5-5' => __( 'Claude Sonnet 5.5 (fast)', 'refraction' ),
				'claude-haiku-5-5' => __( 'Claude Haiku 5.5 (fastest, simple pages)', 'refraction' ),
			],
			'route' => 'refraction/v1/ask-claude',
			'follow' => Key_Store::follow(),
			'screen' => Screen::url(),
			'watching' => Job_Queue::watching(),
			'maxPrompt' => \Refraction\Modules\AskClaude\Classes\Rest::MAX_PROMPT,
		] );
	}
}

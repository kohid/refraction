<?php

namespace Refraction\Modules\EditorOne\Components;

use Refraction\Modules\EditorOne\Classes\Menu_Config;
use Refraction\Modules\EditorOne\Classes\Menu_Data_Provider;
use Refraction\Modules\EditorOne\Classes\Workspace_Menu;
use Refraction\Plugin;
use Refraction\Settings_Page;
use Refraction\TemplateLibrary\Source_Local;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The Refraction workspace: the frame around every Refraction screen in the dashboard. A top edge (finder, New) and a
 * side edge (the grouped menu) make the corner of the Refraction mark; the screen itself is the white space inside it.
 * WordPress's own menu folds to its icons there, unless the person opened it. See docs/refraction/workspace.md.
 */
class Workspace {

	const INDEX_ACTION = 'refraction_workspace_index';

	/** WordPress user setting: "o" when this person keeps the WordPress menu open on Refraction screens. */
	const MENU_SETTING = 'rfmenu';

	private ?array $groups = null;

	public function __construct() {
		add_action( 'admin_enqueue_scripts', [ $this, 'enqueue_assets' ] );
		add_action( 'in_admin_header', [ $this, 'render' ] );
		add_filter( 'admin_body_class', [ $this, 'body_class' ] );
		add_action( 'wp_ajax_' . self::INDEX_ACTION, [ $this, 'ajax_index' ] );
	}

	/** True on Refraction's own screens, except where WordPress shows its block editor. */
	public static function is_active(): bool {
		if ( ! did_action( 'current_screen' ) ) {
			return false;
		}

		$screen = get_current_screen();

		if ( ! $screen || $screen->is_block_editor() ) {
			return false;
		}

		return Menu_Data_Provider::instance()->is_editor_one_admin_page() || Plugin::$instance->ui_theme->has_admin_design();
	}

	public function body_class( $classes ) {
		if ( ! self::is_active() ) {
			return $classes;
		}

		$classes .= ' rfws';

		return 'o' === get_user_setting( self::MENU_SETTING, 'f' ) ? $classes : $classes . ' folded';
	}

	public function enqueue_assets(): void {
		if ( ! self::is_active() ) {
			return;
		}

		$min = Utils::is_script_debug() ? '' : '.min';

		wp_enqueue_style( 'refraction-workspace', REFRACTION_ASSETS_URL . 'css/modules/editor-one/workspace' . $min . '.css', [ 'refraction-admin-design' ], REFRACTION_VERSION );
		wp_enqueue_script( 'refraction-workspace', REFRACTION_ASSETS_URL . 'js/refraction-workspace' . $min . '.js', [ 'utils' ], REFRACTION_VERSION, true );
		wp_localize_script( 'refraction-workspace', 'refractionWorkspace', [
			'ajaxUrl' => admin_url( 'admin-ajax.php' ),
			'action' => self::INDEX_ACTION,
			'nonce' => wp_create_nonce( self::INDEX_ACTION ),
			'setting' => self::MENU_SETTING,
			'i18n' => [
				'loading' => __( 'Looking…', 'refraction' ),
				/* translators: %s: what was typed. */
				'none' => __( 'Nothing called "%s". Try another word.', 'refraction' ),
				'error' => __( 'The list could not be loaded. Reload the page and try again.', 'refraction' ),
			],
		] );
	}

	private function menu(): array {
		return $this->groups ??= Workspace_Menu::for_current_user();
	}

	/** What can be made from anywhere: label => address, only what this person may make. */
	private function new_links(): array {
		$links = [];

		if ( current_user_can( 'edit_pages' ) ) {
			$links['page'] = [ __( 'Page', 'refraction' ), Plugin::$instance->documents->get_create_new_post_url( 'page' ) ];
		}

		if ( Workspace_Menu::has( 'refraction-theme-builder' ) ) {
			$types = Plugin::$instance->documents->get_document_types();

			foreach (
				[
					'header' => __( 'Header', 'refraction' ),
					'footer' => __( 'Footer', 'refraction' ),
					'popup' => __( 'Popup', 'refraction' ),
				] as $type => $label
			) {
				if ( isset( $types[ $type ] ) ) {
					$links[ $type ] = [ $label, self::new_template_url( $type ) ];
				}
			}
		}

		if ( Workspace_Menu::has( 'refraction-builder' ) ) {
			$links['form'] = [ __( 'Form', 'refraction' ), Workspace_Menu::url( 'refraction-builder' ) . '#new' ];
		}

		if ( Workspace_Menu::has( 'edit.php?post_type=refraction_event' ) ) {
			$links['event'] = [ __( 'Event', 'refraction' ), Workspace_Menu::url( 'edit.php?post_type=refraction_event' ) . '#new' ];
		}

		/** What the New button offers: key => [ label, url ]. */
		return apply_filters( 'refraction/workspace/new_links', $links );
	}

	public static function new_template_url( string $type ): string {
		return add_query_arg( [
			'post_type' => Source_Local::CPT,
			'refraction_library_type' => $type,
		], admin_url( 'edit.php' ) ) . '#add_new';
	}

	public function render(): void {
		if ( ! self::is_active() ) {
			return;
		}

		$current = Workspace_Menu::current();
		$groups = $this->menu();
		$steps = max( 1, array_sum( array_map( static fn( array $group ): int => count( $group['items'] ), $groups ) ) - 1 );
		$step = 0;
		$links = $this->new_links();
		?>
		<div class="rfws-top">
			<button type="button" class="rfws-menu" aria-expanded="false" aria-controls="rfws-nav" aria-label="<?php echo esc_attr__( 'Refraction menu', 'refraction' ); ?>"><span aria-hidden="true"></span></button>
			<a class="rfws-brand" href="<?php echo esc_url( Menu_Config::get_refraction_home_url() ); ?>">
				<?php echo \Refraction\Core\Utils\Brand::mark( 'rfws-brand__mark' ) . \Refraction\Core\Utils\Brand::wordmark( 'rfws-brand__word' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Our own fixed SVG. ?>
			</a>
			<div class="rfws-find" role="search">
				<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" focusable="false"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/></svg>
				<input type="text" id="rfws-find" role="combobox" aria-expanded="false" aria-controls="rfws-find-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" aria-label="<?php echo esc_attr__( 'Find a page, screen or setting', 'refraction' ); ?>" placeholder="<?php echo esc_attr__( 'Find a page, screen or setting', 'refraction' ); ?>">
				<kbd aria-hidden="true">/</kbd>
				<div id="rfws-find-list" class="rfws-find__list" role="listbox" aria-label="<?php echo esc_attr__( 'Found', 'refraction' ); ?>" hidden></div>
			</div>
			<a class="rfws-view" href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php echo esc_html__( 'View site', 'refraction' ); ?></a>
			<?php if ( $links ) : ?>
				<div class="rfws-new">
					<button type="button" class="rfws-new__button" aria-expanded="false" aria-controls="rfws-new-menu"><?php echo esc_html_x( 'New', 'Workspace: make something new', 'refraction' ); ?></button>
					<ul class="rfws-new__menu" id="rfws-new-menu" hidden>
						<?php foreach ( $links as [ $label, $url ] ) : ?>
							<li><a href="<?php echo esc_url( $url ); ?>"><?php echo esc_html( $label ); ?></a></li>
						<?php endforeach; ?>
					</ul>
				</div>
			<?php endif; ?>
		</div>
		<nav class="rfws-nav" id="rfws-nav" aria-label="<?php echo esc_attr__( 'Refraction', 'refraction' ); ?>">
			<?php foreach ( $groups as $id => $group ) : ?>
				<div class="rfws-nav__group">
					<?php if ( $group['label'] ) : ?>
						<h2 class="rfws-nav__title" id="rfws-nav-<?php echo esc_attr( $id ); ?>"><?php echo esc_html( $group['label'] ); ?></h2>
					<?php endif; ?>
					<ul<?php echo $group['label'] ? ' aria-labelledby="rfws-nav-' . esc_attr( $id ) . '"' : ''; ?>>
						<?php foreach ( $group['items'] as $item ) : ?>
							<li><a class="rfws-nav__link" style="--rfws-hue:<?php echo (int) round( 120 - 120 * $step++ / $steps ); ?>" href="<?php echo esc_url( $item['url'] ); ?>"<?php echo $current === $item['slug'] ? ' aria-current="page"' : ''; ?>><?php echo esc_html( $item['label'] ); ?></a></li>
						<?php endforeach; ?>
					</ul>
				</div>
			<?php endforeach; ?>
			<p class="rfws-nav__version"><?php echo esc_html( sprintf( /* translators: %s: version number. */ __( 'Version %s', 'refraction' ), REFRACTION_VERSION ) ); ?></p>
		</nav>
		<div class="rfws-shade" hidden></div>
		<?php
	}

	/* ---------- the finder's list, asked for when the finder is first used ---------- */

	public function ajax_index(): void {
		check_ajax_referer( self::INDEX_ACTION, 'nonce' );

		if ( ! current_user_can( 'edit_posts' ) ) {
			wp_send_json_error( null, 403 );
		}

		// The menu entries register on admin_menu, which WordPress does not run for admin-ajax.php.
		do_action( 'refraction/editor-one/menu/register', Menu_Data_Provider::instance() );

		wp_send_json_success( array_merge( $this->index_screens(), $this->index_settings(), $this->index_pages() ) );
	}

	private function index_screens(): array {
		$found = [];

		foreach ( $this->menu() as $group ) {
			foreach ( $group['items'] as $item ) {
				$found[] = [ $item['label'], $group['label'], $item['url'] ];
			}
		}

		foreach ( $this->new_links() as [ $label, $url ] ) {
			/* translators: %s: what is made, for example "Page". */
			$found[] = [ sprintf( __( 'New: %s', 'refraction' ), $label ), '', $url ];
		}

		return $found;
	}

	/** Every tab of Settings and Tools, and every setting on them by its label. */
	private function index_settings(): array {
		if ( ! current_user_can( 'manage_options' ) ) {
			return [];
		}

		$found = [];

		foreach (
			[
				'refraction-settings' => [ Plugin::$instance->settings, __( 'Settings', 'refraction' ) ],
				'refraction-tools' => [ Plugin::$instance->tools, __( 'Tools', 'refraction' ) ],
			] as $page => [ $screen, $name ]
		) {
			if ( ! $screen instanceof Settings_Page || ! Workspace_Menu::has( $page ) ) {
				continue;
			}

			foreach ( $screen->get_tabs() as $tab_id => $tab ) {
				if ( empty( $tab['sections'] ) || ( isset( $tab['show_if'] ) && ! $tab['show_if'] ) ) {
					continue;
				}

				$url = admin_url( 'admin.php?page=' . $page . '#tab-' . $tab_id );
				$found[] = [ $tab['label'], $name, $url ];

				foreach ( $tab['sections'] as $section ) {
					if ( isset( $section['show_if'] ) && ! $section['show_if'] ) {
						continue;
					}

					foreach ( $section['fields'] ?? [] as $field ) {
						$label = trim( preg_replace( '/\s+/', ' ', wp_strip_all_tags( (string) ( $field['label'] ?? '' ) ) ) );

						if ( '' !== $label && 'hidden' !== ( $field['field_args']['type'] ?? '' ) ) {
							$found[] = [ $label, $name . ', ' . $tab['label'], $url, $label ];
						}
					}
				}
			}
		}

		return $found;
	}

	private function index_pages(): array {
		$found = [];

		foreach ( Home::pages( 100 )->posts as $post ) {
			if ( current_user_can( 'edit_post', $post->ID ) ) {
				$found[] = [ get_the_title( $post ), get_post_type_object( $post->post_type )->labels->singular_name, Home::edit_url( $post->ID ) ];
			}
		}

		return $found;
	}
}

<?php
namespace Refraction\Modules\ThemeBuilder\Classes;

use Refraction\Core\Base\Document;
use Refraction\Modules\ThemeBuilder\Documents\Theme_Document;
use Refraction\Plugin;
use Refraction\TemplateLibrary\Source_Local;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Refraction > Theme Builder: the template lists (headers, footers, single, archive, search results, 404) with their display conditions.
 */
class Admin_Page {

	const SLUG = 'refraction-theme-builder';
	const DELETE_ACTION = 'refraction_theme_builder_delete';
	const CONDITIONS_ACTION = 'refraction_theme_builder_save_conditions';

	const PUBLISH_ACTION = 'refraction_theme_builder_publish';

	/** What "Publish" is offered for. A private or scheduled template is that on purpose. */
	const UNPUBLISHED = [ 'draft', 'pending' ];

	private Conditions_Store $store;
	private Conditions_Manager $conditions;

	public function __construct( Conditions_Store $store, Conditions_Manager $conditions ) {
		$this->store = $store;
		$this->conditions = $conditions;

		add_action( 'admin_post_' . self::DELETE_ACTION, [ $this, 'handle_delete' ] );
		add_action( 'admin_post_' . self::PUBLISH_ACTION, [ $this, 'handle_publish' ] );
		add_action( 'wp_ajax_' . self::CONDITIONS_ACTION, [ $this, 'handle_conditions' ] );
		add_action( 'admin_enqueue_scripts', [ $this, 'enqueue_assets' ] );
	}

	public static function get_url( string $tab = '' ): string {
		$url = admin_url( 'admin.php?page=' . self::SLUG );

		return $tab ? add_query_arg( 'tab', $tab, $url ) : $url;
	}

	private function get_tabs(): array {
		/**
		 * Other modules add their template types as tabs (for example the Loop Builder adds Loop Items).
		 * A tab is `[ label, singular, empty, conditions ]`; `conditions` => false hides the display
		 * conditions column for types that are not placed by rules.
		 */
		return apply_filters( 'refraction/theme_builder/admin_tabs', $this->get_core_tabs() );
	}

	private function get_core_tabs(): array {
		return [
			Locations_Manager::HEADER => [
				'label' => esc_html__( 'Headers', 'refraction' ),
				'singular' => esc_html__( 'Header', 'refraction' ),
				'empty' => esc_html__( 'No header yet. Build one and choose where it appears.', 'refraction' ),
			],
			Locations_Manager::FOOTER => [
				'label' => esc_html__( 'Footers', 'refraction' ),
				'singular' => esc_html__( 'Footer', 'refraction' ),
				'empty' => esc_html__( 'No footer yet. Build one and choose where it appears.', 'refraction' ),
			],
			Locations_Manager::SINGLE => [
				'label' => esc_html__( 'Single', 'refraction' ),
				'singular' => esc_html__( 'Single', 'refraction' ),
				'empty' => esc_html__( 'No single template yet. Design how posts, pages or a custom post type look, then choose which ones use it.', 'refraction' ),
			],
			Locations_Manager::ARCHIVE => [
				'label' => esc_html__( 'Archive', 'refraction' ),
				'singular' => esc_html__( 'Archive', 'refraction' ),
				'empty' => esc_html__( 'No archive template yet. Design category, tag, author, date and blog pages.', 'refraction' ),
			],
			Locations_Manager::SEARCH => [
				'label' => esc_html__( 'Search Results', 'refraction' ),
				'singular' => esc_html__( 'Search Results', 'refraction' ),
				'empty' => esc_html__( 'No search results template yet. Design the page visitors see after they search.', 'refraction' ),
			],
			Locations_Manager::NOT_FOUND => [
				'label' => esc_html__( 'Error 404', 'refraction' ),
				'singular' => esc_html__( 'Error 404', 'refraction' ),
				'empty' => esc_html__( 'No 404 template yet. Design the page visitors see when a link is broken.', 'refraction' ),
			],
		];
	}

	public function enqueue_assets( string $hook ): void {
		if ( false === strpos( $hook, self::SLUG ) ) {
			return;
		}

		$min = \Refraction\Utils::is_script_debug() ? '' : '.min';

		wp_enqueue_style( 'refraction-theme-builder-admin', REFRACTION_ASSETS_URL . 'css/modules/theme-builder/admin' . $min . '.css', [], REFRACTION_VERSION );

		// "Display conditions" on each template (0.148.0): the editor's picker, in a dialog.
		$module = Plugin::$instance->modules_manager->get_modules( 'theme-builder' );

		if ( $module && current_user_can( 'manage_options' ) ) {
			wp_enqueue_script( 'refraction-theme-builder-admin', REFRACTION_ASSETS_URL . 'js/theme-builder-admin' . $min . '.js', [], REFRACTION_VERSION, true );
			wp_set_script_translations( 'refraction-theme-builder-admin', 'refraction' );
			wp_localize_script( 'refraction-theme-builder-admin', 'refractionThemeBuilderAdmin', [
				'conditions' => $module->get_conditions_config(),
				'saveAction' => self::CONDITIONS_ACTION,
				'saveNonce' => wp_create_nonce( self::CONDITIONS_ACTION ),
			] );
		}
	}

	private function query_templates( string $type ): array {
		return get_posts( [
			'post_type' => Source_Local::CPT,
			'post_status' => [ 'publish', 'draft', 'pending', 'private', 'future' ],
			'posts_per_page' => 200,
			'no_found_rows' => true,
			'meta_key' => Document::TYPE_META_KEY, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
			'meta_value' => $type, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
			'orderby' => 'modified',
			'order' => 'DESC',
		] );
	}

	private function glyph( string $location ): string {
		$shapes = [
			Locations_Manager::HEADER => '<rect class="band" x="2" y="2" width="26" height="6" rx="1.5"/><path class="lines" d="M6 14h18M6 18h12"/>',
			Locations_Manager::FOOTER => '<rect class="band" x="2" y="22" width="26" height="6" rx="1.5"/><path class="lines" d="M6 14h18M6 18h12"/>',
			Locations_Manager::SINGLE => '<rect class="band" x="6" y="6" width="18" height="8" rx="1.5"/><path class="lines" d="M6 19h18M6 23h12"/>',
			Locations_Manager::ARCHIVE => '<rect class="band" x="5" y="5" width="9" height="9" rx="1.5"/><rect class="band" x="16" y="5" width="9" height="9" rx="1.5"/><path class="lines" d="M5 19h9M16 19h9M5 23h9M16 23h9"/>',
			Locations_Manager::SEARCH => '<circle class="band" cx="13" cy="13" r="6"/><path class="lines" d="M18 18l6 6"/>',
			'popup' => '<rect class="band" x="6" y="8" width="18" height="14" rx="1.5"/>',
			'loop-item' => '<rect class="band" x="5" y="5" width="20" height="6" rx="1.5"/><path class="lines" d="M5 16h20M5 21h20"/>',
			Locations_Manager::NOT_FOUND => '<path class="lines" d="M7 8v7h6M10 11v8M16 8h6v11h-6zM6 23h18"/>',
		];

		/** Other modules add the inner shapes of their tab glyphs (static SVG, 30 x 30). */
		$shapes = apply_filters( 'refraction/theme_builder/glyph_shapes', $shapes );

		return '<svg class="rtb-glyph" viewBox="0 0 30 30" width="30" height="30" aria-hidden="true" focusable="false"><rect class="page" x="1" y="1" width="28" height="28" rx="3"/>' . ( $shapes[ $location ] ?? '' ) . '</svg>';
	}

	public function render(): void {
		if ( ! current_user_can( 'edit_posts' ) ) {
			wp_die( esc_html__( 'Sorry, you are not allowed to access this page.', 'refraction' ), 403 );
		}

		$tabs = $this->get_tabs();
		$tab = isset( $_GET['tab'] ) ? sanitize_key( wp_unslash( $_GET['tab'] ) ) : Locations_Manager::HEADER; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$tab = isset( $tabs[ $tab ] ) ? $tab : Locations_Manager::HEADER;
		$posts = $this->query_templates( $tab );
		$can_manage = current_user_can( 'manage_options' );
		$add_url = add_query_arg(
			[
				'post_type' => Source_Local::CPT,
				'refraction_library_type' => $tab,
			],
			admin_url( 'edit.php' )
		) . '#add_new';

		$has_conditions = $tabs[ $tab ]['conditions'] ?? true;
		$counts = [];
		foreach ( array_keys( $tabs ) as $key ) {
			$counts[ $key ] = $key === $tab ? count( $posts ) : count( $this->query_templates( $key ) );
		}

		?>
		<div class="wrap rtb-wrap">
			<h1 class="wp-heading-inline"><?php echo esc_html__( 'Theme Builder', 'refraction' ); ?></h1>
			<a href="<?php echo esc_url( $add_url ); ?>" class="page-title-action">
				<?php
				/* translators: %s: template type, for example "Header" or "Single". */
				echo esc_html( sprintf( __( 'Add New %s', 'refraction' ), $tabs[ $tab ]['singular'] ) );
				?>
			</a>
			<hr class="wp-header-end">

			<?php if ( isset( $_GET['deleted'] ) ) : // phpcs:ignore WordPress.Security.NonceVerification.Recommended ?>
				<div class="notice notice-success is-dismissible"><p><?php echo esc_html__( 'Template moved to the trash.', 'refraction' ); ?></p></div>
			<?php endif; ?>

			<?php $published = isset( $_GET['published'] ) ? absint( $_GET['published'] ) : 0; // phpcs:ignore WordPress.Security.NonceVerification.Recommended ?>
			<?php if ( $published ) : ?>
				<div class="notice notice-success is-dismissible"><p>
					<?php
					/* translators: %d: number of templates. */
					echo esc_html( sprintf( _n( '%d template published.', '%d templates published.', $published, 'refraction' ), $published ) );
					?>
				</p></div>
			<?php endif; ?>

			<p class="rtb-intro">
				<?php echo esc_html( $tabs[ $tab ]['intro'] ?? __( 'Build the header, footer, posts, archives, search results and 404 page of your site with Refraction, then choose where each one appears. When no template matches a page, your theme shows its own.', 'refraction' ) ); ?>
			</p>

			<nav class="rtb-tabs" aria-label="<?php echo esc_attr__( 'Template type', 'refraction' ); ?>">
				<?php foreach ( $tabs as $key => $tab_data ) : ?>
					<a class="rtb-tab<?php echo $key === $tab ? ' is-active' : ''; ?>" href="<?php echo esc_url( self::get_url( $key ) ); ?>"<?php echo $key === $tab ? ' aria-current="page"' : ''; ?>>
						<?php echo $this->glyph( $key ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Static SVG. ?>
						<span class="rtb-tab-label"><?php echo esc_html( $tab_data['label'] ); ?></span>
						<span class="rtb-tab-count"><?php echo esc_html( (string) $counts[ $key ] ); ?></span>
					</a>
				<?php endforeach; ?>
			</nav>

			<?php if ( ! $posts ) : ?>
				<div class="rtb-empty">
					<?php echo $this->glyph( $tab ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Static SVG. ?>
					<p><?php echo esc_html( $tabs[ $tab ]['empty'] ); ?></p>
					<a href="<?php echo esc_url( $add_url ); ?>" class="button button-primary">
						<?php
						/* translators: %s: template type, for example "Header" or "Single". */
						echo esc_html( sprintf( __( 'Add New %s', 'refraction' ), $tabs[ $tab ]['singular'] ) );
						?>
					</a>
				</div>
			<?php else : ?>
				<?php $this->render_publish_all( $posts, $tab, $has_conditions ); ?>
				<table class="wp-list-table widefat fixed striped rtb-table">
					<thead>
						<tr>
							<th scope="col" class="column-title"><?php echo esc_html__( 'Title', 'refraction' ); ?></th>
							<?php if ( $has_conditions ) : ?>
								<th scope="col" class="column-conditions"><?php echo esc_html__( 'Appears on', 'refraction' ); ?></th>
							<?php endif; ?>
							<th scope="col" class="column-status"><?php echo esc_html__( 'Status', 'refraction' ); ?></th>
							<th scope="col" class="column-modified"><?php echo esc_html__( 'Last modified', 'refraction' ); ?></th>
						</tr>
					</thead>
					<tbody>
						<?php foreach ( $posts as $post ) : ?>
							<?php $this->render_row( $post, $tab, $can_manage, $has_conditions ); ?>
						<?php endforeach; ?>
					</tbody>
				</table>
			<?php endif; ?>
		</div>
		<?php
	}

	private function render_row( \WP_Post $post, string $tab, bool $can_manage, bool $has_conditions = true ): void {
		$document = Plugin::$instance->documents->get( $post->ID );
		$edit_url = $document ? $document->get_edit_url() : '';
		$rules = $this->store->get_rules( $post->ID );
		$title = '' !== $post->post_title ? $post->post_title : esc_html__( '(no title)', 'refraction' );
		$is_live = 'publish' === $post->post_status;
		$status = get_post_status_object( $post->post_status );

		?>
		<tr>
			<td class="column-title has-row-actions">
				<strong>
					<?php if ( $edit_url && current_user_can( 'edit_post', $post->ID ) ) : ?>
						<a class="row-title" href="<?php echo esc_url( $edit_url ); ?>"><?php echo esc_html( $title ); ?></a>
					<?php else : ?>
						<?php echo esc_html( $title ); ?>
					<?php endif; ?>
				</strong>
				<div class="row-actions">
					<?php if ( $edit_url && current_user_can( 'edit_post', $post->ID ) ) : ?>
						<span class="edit"><a href="<?php echo esc_url( $edit_url ); ?>"><?php echo esc_html__( 'Edit with Refraction', 'refraction' ); ?></a></span>
					<?php endif; ?>
					<?php if ( current_user_can( 'delete_post', $post->ID ) ) : ?>
						<?php
						$delete_url = wp_nonce_url(
							add_query_arg(
								[
									'action' => self::DELETE_ACTION,
									'post' => $post->ID,
									'tab' => $tab,
								],
								admin_url( 'admin-post.php' )
							),
							self::DELETE_ACTION . '_' . $post->ID
						);
						?>
						<?php if ( current_user_can( 'edit_post', $post->ID ) ) : ?> | <?php endif; ?>
						<span class="trash"><a class="submitdelete" href="<?php echo esc_url( $delete_url ); ?>"><?php echo esc_html__( 'Delete', 'refraction' ); ?></a></span>
					<?php endif; ?>
				</div>
			</td>
			<?php if ( $has_conditions ) : ?>
			<td class="column-conditions">
				<?php echo $this->conditions_cell( $post, $rules ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped where it is built. ?>
			</td>
			<?php endif; ?>
			<td class="column-status">
				<span class="rtb-status<?php echo $is_live ? ' is-live' : ''; ?>"><?php echo esc_html( $status ? $status->label : $post->post_status ); ?></span>
				<?php if ( ! $is_live ) : ?>
					<span class="rtb-status-note"><?php echo esc_html__( 'Not shown until published', 'refraction' ); ?></span>
					<?php if ( $this->can_publish( $post ) ) : ?>
						<?php
						/* translators: %s: template title. */
						$this->publish_form( $tab, __( 'Publish', 'refraction' ), 'rtb-publish', $post->ID, sprintf( __( 'Publish %s', 'refraction' ), $title ) );
						?>
					<?php endif; ?>
				<?php endif; ?>
			</td>
			<td class="column-modified"><?php echo esc_html( mysql2date( get_option( 'date_format' ), $post->post_modified ) ); ?></td>
		</tr>
		<?php
	}

	private function can_publish( \WP_Post $post ): bool {
		$type = get_post_type_object( Source_Local::CPT );

		return $type && in_array( $post->post_status, self::UNPUBLISHED, true ) && current_user_can( $type->cap->publish_posts ) && current_user_can( 'edit_post', $post->ID );
	}

	/**
	 * One press for every draft of a type nobody places by rules (Loop Items). A type with conditions could put
	 * several headers on the site at once, so those are published one by one.
	 *
	 * @param \WP_Post[] $posts
	 */
	private function render_publish_all( array $posts, string $tab, bool $has_conditions ): void {
		$drafts = $has_conditions ? 0 : count( array_filter( $posts, [ $this, 'can_publish' ] ) );

		if ( $drafts > 1 ) {
			/* translators: %d: number of drafts. */
			$this->publish_form( $tab, sprintf( _n( 'Publish %d draft', 'Publish %d drafts', $drafts, 'refraction' ), $drafts ), 'rtb-publish-all' );
		}
	}

	/** @param int $post_id One template, or 0 for every draft of the tab. */
	private function publish_form( string $tab, string $text, string $css_class, int $post_id = 0, string $label = '' ): void {
		?>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" class="rtb-publish-form">
			<input type="hidden" name="action" value="<?php echo esc_attr( self::PUBLISH_ACTION ); ?>">
			<input type="hidden" name="tab" value="<?php echo esc_attr( $tab ); ?>">
			<input type="hidden" name="post" value="<?php echo esc_attr( (string) $post_id ); ?>">
			<input type="hidden" name="_wpnonce" value="<?php echo esc_attr( wp_create_nonce( self::PUBLISH_ACTION . '_' . $tab . '_' . $post_id ) ); ?>">
			<button type="submit" class="rtb-cond-edit <?php echo esc_attr( $css_class ); ?>"<?php echo '' !== $label ? ' aria-label="' . esc_attr( $label ) . '"' : ''; ?>><?php echo esc_html( $text ); ?></button>
		</form>
		<?php
	}

	public function handle_publish(): void {
		$post_id = isset( $_POST['post'] ) ? absint( $_POST['post'] ) : 0;
		$tab = isset( $_POST['tab'] ) ? sanitize_key( wp_unslash( $_POST['tab'] ) ) : '';

		check_admin_referer( self::PUBLISH_ACTION . '_' . $tab . '_' . $post_id );

		$tabs = $this->get_tabs();
		$all = ! $post_id && false === ( $tabs[ $tab ]['conditions'] ?? true );
		$posts = isset( $tabs[ $tab ] ) && ( $post_id || $all ) ? $this->query_templates( $tab ) : [];
		$posts = array_filter( $posts, fn( $post ) => ( $all || $post_id === $post->ID ) && $this->can_publish( $post ) );

		if ( ! $posts ) {
			wp_die( esc_html__( 'You are not allowed to publish this template, or it is published already.', 'refraction' ), 403 );
		}

		foreach ( $posts as $post ) {
			wp_update_post( [ 'ID' => $post->ID, 'post_status' => 'publish' ] );
		}

		wp_safe_redirect( add_query_arg( 'published', count( $posts ), self::get_url( $tab ) ) );
		exit;
	}

	/**
	 * The "Appears on" cell: the rules as chips, and for administrators the button that opens the conditions picker
	 * (assets/js/admin.js); also sent back after the picker saves.
	 */
	private function conditions_cell( \WP_Post $post, array $rules ): string {
		$lines = $this->conditions->describe( $rules );
		$has_include = (bool) array_filter( $rules, fn( $rule ) => 0 === strpos( $rule, 'include/' ) );
		$html = $has_include ? '' : '<span class="rtb-chip is-none">' . esc_html__( 'Not displayed anywhere', 'refraction' ) . '</span>';

		foreach ( $lines as $index => $line ) {
			$is_exclude = 0 === strpos( $rules[ $index ] ?? '', 'exclude/' );
			$html .= '<span class="rtb-chip' . ( $is_exclude ? ' is-exclude' : '' ) . '">' . esc_html( $line ) . '</span>';
		}

		if ( current_user_can( 'manage_options' ) ) {
			$label = $has_include ? __( 'Edit conditions', 'refraction' ) : __( 'Set where it appears', 'refraction' );
			$html .= '<button type="button" class="rtb-cond-edit' . ( $has_include ? '' : ' is-primary' ) . '" data-rtb-conditions="' . esc_attr( (string) $post->ID ) . '" data-rtb-title="' . esc_attr( $post->post_title ) . '" data-rtb-rules="' . esc_attr( (string) wp_json_encode( array_values( $rules ) ) ) . '">' . esc_html( $label ) . '</button>';
		}

		return $html;
	}

	/** Saves a template's display conditions from the list (administrators only), and returns its new cell. */
	public function handle_conditions(): void {
		$post_id = isset( $_POST['post'] ) ? absint( $_POST['post'] ) : 0;

		if ( ! check_ajax_referer( self::CONDITIONS_ACTION, '_nonce', false ) || ! current_user_can( 'manage_options' ) || ! current_user_can( 'edit_post', $post_id ) ) {
			wp_send_json_error( [ 'message' => esc_html__( 'You are not allowed to change where this template appears.', 'refraction' ) ], 403 );
		}

		$post = get_post( $post_id );
		$document = $post ? Plugin::$instance->documents->get( $post_id ) : null;

		if ( ! $document instanceof Theme_Document ) {
			wp_send_json_error( [ 'message' => esc_html__( 'This is not a Theme Builder template.', 'refraction' ) ], 400 );
		}

		$raw = isset( $_POST['rules'] ) ? (array) wp_unslash( $_POST['rules'] ) : []; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Rule::sanitize_list() in save_rules().
		$rules = Plugin::$instance->modules_manager->get_modules( 'theme-builder' )->save_template_rules( $post_id, $document->get_location(), array_map( 'strval', $raw ) );

		wp_send_json_success( [ 'rules' => $rules, 'html' => $this->conditions_cell( $post, $rules ) ] );
	}

	public function handle_delete(): void {
		$post_id = isset( $_GET['post'] ) ? absint( $_GET['post'] ) : 0;

		check_admin_referer( self::DELETE_ACTION . '_' . $post_id );

		$post = get_post( $post_id );

		$is_template = $post && Source_Local::CPT === $post->post_type && Plugin::$instance->documents->get( $post_id ) instanceof Theme_Document;
		$is_template = (bool) apply_filters( 'refraction/theme_builder/is_managed_document', $is_template, $post_id );

		if ( ! $is_template || ! current_user_can( 'delete_post', $post_id ) ) {
			wp_die( esc_html__( 'You are not allowed to delete this template.', 'refraction' ), 403 );
		}

		wp_trash_post( $post_id );

		$tab = isset( $_GET['tab'] ) ? sanitize_key( wp_unslash( $_GET['tab'] ) ) : '';

		wp_safe_redirect( add_query_arg( 'deleted', 1, self::get_url( $tab ) ) );
		exit;
	}
}

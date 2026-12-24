<?php

namespace Refraction\Modules\EditorOne\Components;

use Refraction\Core\Base\Document;
use Refraction\Maintenance_Mode;
use Refraction\Modules\EditorOne\Classes\Page_Map;
use Refraction\Modules\EditorOne\Classes\Workspace_Menu;
use Refraction\Modules\ThemeBuilder\Classes\Locations_Manager;
use Refraction\Plugin;
use Refraction\TemplateLibrary\Source_Local;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Refraction > Home: the pages last worked on, the parts the site is made of, and what came in. Everything on it is
 * this site's own; nothing is loaded from elsewhere.
 */
class Home {

	const STATUSES = [ 'publish', 'draft', 'pending', 'private', 'future' ];

	/** What was built with Refraction (pages, posts...), last changed first. */
	public static function pages( int $limit ): \WP_Query {
		$types = array_diff( array_values( get_post_types( [ 'public' => true ] ) ), [ 'attachment', Source_Local::CPT, 'e-floating-buttons' ] );

		return new \WP_Query( [
			'post_type' => $types ? $types : [ 'page' ],
			'post_status' => self::STATUSES,
			'posts_per_page' => $limit,
			'orderby' => 'modified',
			'order' => 'DESC',
			'ignore_sticky_posts' => true,
			'meta_key' => Document::BUILT_WITH_REFRACTION_META_KEY, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
			'meta_value' => 'builder', // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
		] );
	}

	public static function edit_url( int $post_id ): string {
		return admin_url( 'post.php?post=' . $post_id . '&action=refraction' );
	}

	public static function render(): void {
		$query = self::pages( 7 );
		$posts = array_values( array_filter( $query->posts, static fn( \WP_Post $post ): bool => current_user_can( 'edit_post', $post->ID ) ) );
		$site = trim( get_bloginfo( 'name' ) );
		?>
		<div class="wrap rfws-home">
			<?php // WordPress puts notices after this line; without it they land inside the head, under the title. ?>
			<hr class="wp-header-end">
			<header class="rfws-home__head">
				<div>
					<h1><?php echo esc_html( '' !== $site ? $site : __( 'Home', 'refraction' ) ); ?></h1>
					<p>
						<?php
						/* translators: %s: number of pages. */
						echo esc_html( $query->found_posts ? sprintf( _n( '%s page built with Refraction.', '%s pages built with Refraction.', $query->found_posts, 'refraction' ), number_format_i18n( $query->found_posts ) ) : __( 'Nothing is built with Refraction yet.', 'refraction' ) );
						?>
					</p>
				</div>
				<?php if ( current_user_can( 'edit_pages' ) ) : ?>
					<a class="button button-primary" href="<?php echo esc_url( Plugin::$instance->documents->get_create_new_post_url( 'page' ) ); ?>"><?php echo esc_html__( 'Create new page', 'refraction' ); ?></a>
				<?php endif; ?>
			</header>
			<?php
			self::render_attention();
			self::render_pages( $posts );
			?>
			<div class="rfws-home__pair">
				<?php
				self::render_parts();
				self::render_messages();
				?>
			</div>
		</div>
		<?php
	}

	/* ---------- what needs doing ---------- */

	/** Only things that keep the site from working as its owner expects; nothing here most days. */
	private static function attention(): array {
		$items = [];

		if ( ! current_user_can( 'manage_options' ) ) {
			return $items;
		}

		$mode = Maintenance_Mode::get( 'mode' );

		if ( $mode ) {
			$items[] = [
				'maintenance' === $mode ? __( 'Maintenance mode is on: visitors cannot see your site.', 'refraction' ) : __( 'Coming Soon is on: visitors cannot see your site.', 'refraction' ),
				__( 'Change it', 'refraction' ),
				admin_url( 'admin.php?page=refraction-tools#tab-maintenance_mode' ),
			];
		}

		if ( ! get_option( 'blog_public' ) ) {
			$items[] = [ __( 'Search engines are asked to stay away from this site.', 'refraction' ), __( 'Reading settings', 'refraction' ), admin_url( 'options-reading.php' ) ];
		}

		$updates = get_site_transient( 'update_plugins' );
		$update = $updates->response[ REFRACTION_PLUGIN_BASE ] ?? null;

		if ( $update && current_user_can( 'update_plugins' ) ) {
			/* translators: %s: version number. */
			$items[] = [ sprintf( __( 'Refraction %s is ready to install.', 'refraction' ), $update->new_version ?? '' ), __( 'See the update', 'refraction' ), self_admin_url( 'plugins.php?plugin_status=upgrade' ) ];
		}

		return $items;
	}

	private static function render_attention(): void {
		$items = self::attention();

		if ( ! $items ) {
			return;
		}

		echo '<ul class="rfws-attention">';

		foreach ( $items as [ $text, $label, $url ] ) {
			echo '<li><span>' . esc_html( $text ) . '</span> <a href="' . esc_url( $url ) . '">' . esc_html( $label ) . '</a></li>';
		}

		echo '</ul>';
	}

	/* ---------- pages ---------- */

	private static function render_pages( array $posts ): void {
		?>
		<section class="rfws-recent" aria-labelledby="rfws-recent-title">
			<div class="rfws-home__bar">
				<h2 id="rfws-recent-title"><?php echo esc_html__( 'Last worked on', 'refraction' ); ?></h2>
				<?php if ( $posts && current_user_can( 'edit_pages' ) ) : ?>
					<a href="<?php echo esc_url( admin_url( 'edit.php?post_type=page' ) ); ?>"><?php echo esc_html__( 'All pages', 'refraction' ); ?></a>
				<?php endif; ?>
			</div>
			<?php if ( ! $posts ) : ?>
				<p class="rfws-empty"><?php echo esc_html__( 'The pages you build show up here, drawn small, so you can go straight back to one. Start with the page your visitors see first.', 'refraction' ); ?></p>
			<?php else : ?>
				<ul class="rfws-pages">
					<?php
					foreach ( $posts as $post ) {
						self::render_page( $post );
					}
					?>
				</ul>
			<?php endif; ?>
		</section>
		<?php
	}

	private static function render_page( \WP_Post $post ): void {
		$title = trim( wp_strip_all_tags( get_the_title( $post ) ) );
		$title = '' !== $title ? $title : __( '(no title)', 'refraction' );
		$status = 'publish' === $post->post_status ? '' : ( get_post_status_object( $post->post_status )->label ?? '' );
		$map = Page_Map::svg( $post->ID );
		/* translators: %s: a length of time, for example "2 hours". */
		$when = sprintf( __( '%s ago', 'refraction' ), human_time_diff( (int) get_post_modified_time( 'U', true, $post ) ) );
		?>
		<li class="rfws-page">
			<a class="rfws-page__open" href="<?php echo esc_url( self::edit_url( $post->ID ) ); ?>">
				<span class="rfws-map"><?php echo $map ? $map : '<span class="rfws-map__empty">' . esc_html__( 'Still empty', 'refraction' ) . '</span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Shapes with numbers and checked colours only. ?></span>
				<span class="rfws-page__title"><?php echo esc_html( $title ); ?></span>
			</a>
			<p class="rfws-page__meta">
				<?php if ( $status ) : ?>
					<span class="rfws-page__status"><?php echo esc_html( $status ); ?></span>
				<?php endif; ?>
				<span><?php echo esc_html( $when ); ?></span>
				<?php if ( 'publish' === $post->post_status ) : ?>
					<a href="<?php echo esc_url( get_permalink( $post ) ); ?>"><?php echo esc_html__( 'View', 'refraction' ); ?><span class="screen-reader-text"> <?php echo esc_html( $title ); ?></span></a>
				<?php endif; ?>
			</p>
		</li>
		<?php
	}

	/* ---------- the site's parts ---------- */

	private static function render_parts(): void {
		$module = Plugin::$instance->modules_manager->get_modules( 'theme-builder' );

		if ( ! $module || ! Workspace_Menu::has( 'refraction-theme-builder' ) ) {
			return;
		}

		$parts = [
			Locations_Manager::HEADER => __( 'Header', 'refraction' ),
			Locations_Manager::FOOTER => __( 'Footer', 'refraction' ),
			Locations_Manager::SINGLE => __( 'Single post or page', 'refraction' ),
			Locations_Manager::ARCHIVE => __( 'Archive', 'refraction' ),
			Locations_Manager::SEARCH => __( 'Search results', 'refraction' ),
			Locations_Manager::NOT_FOUND => __( 'Page not found', 'refraction' ),
		];
		$used = self::templates_in_use( array_keys( $parts ) );
		?>
		<section class="rfws-parts" aria-labelledby="rfws-parts-title">
			<div class="rfws-home__bar">
				<h2 id="rfws-parts-title"><?php echo esc_html__( 'Parts of the site', 'refraction' ); ?></h2>
				<a href="<?php echo esc_url( Workspace_Menu::url( 'refraction-theme-builder' ) ); ?>"><?php echo esc_html__( 'Theme Builder', 'refraction' ); ?></a>
			</div>
			<ul>
				<?php foreach ( $parts as $type => $label ) : ?>
					<?php $posts = $used[ $type ] ?? []; ?>
					<li class="rfws-parts__row<?php echo $posts ? ' is-built' : ''; ?>">
						<strong><?php echo esc_html( $label ); ?></strong>
						<?php if ( $posts ) : ?>
							<span class="rfws-parts__what">
								<?php echo esc_html( get_the_title( $posts[0] ) ); ?>
								<small>
									<?php
									$more = count( $posts ) - 1;
									$places = $module->get_conditions_manager()->describe( $module->get_store()->get_rules( $posts[0] ) );
									/* translators: %s: how many more templates of this kind are in use. */
									echo esc_html( $more ? sprintf( _n( 'and %s more', 'and %s more', $more, 'refraction' ), number_format_i18n( $more ) ) : implode( ', ', array_slice( $places, 0, 2 ) ) );
									?>
								</small>
							</span>
							<a href="<?php echo esc_url( $more ? add_query_arg( 'tab', $type, Workspace_Menu::url( 'refraction-theme-builder' ) ) : self::edit_url( $posts[0] ) ); ?>"><?php echo esc_html( $more ? __( 'See all', 'refraction' ) : __( 'Edit', 'refraction' ) ); ?><span class="screen-reader-text"> <?php echo esc_html( $label ); ?></span></a>
						<?php else : ?>
							<span class="rfws-parts__what"><?php echo esc_html__( 'From your theme', 'refraction' ); ?></span>
							<a href="<?php echo esc_url( Workspace::new_template_url( $type ) ); ?>"><?php echo esc_html__( 'Build one', 'refraction' ); ?><span class="screen-reader-text">: <?php echo esc_html( $label ); ?></span></a>
						<?php endif; ?>
					</li>
				<?php endforeach; ?>
			</ul>
		</section>
		<?php
	}

	/** Published templates that have a place on the site, by type, last changed first. @return array<string,int[]> */
	private static function templates_in_use( array $types ): array {
		$found = [];
		$posts = get_posts( [
			'post_type' => Source_Local::CPT,
			'post_status' => 'publish',
			'posts_per_page' => 200,
			'orderby' => 'modified',
			'no_found_rows' => true,
			'meta_query' => [ // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query
				[
					'key' => Document::TYPE_META_KEY,
					'value' => $types,
					'compare' => 'IN',
				],
				[
					'key' => '_refraction_conditions',
					'compare' => 'EXISTS',
				],
			],
		] );

		foreach ( $posts as $post ) {
			if ( get_post_meta( $post->ID, '_refraction_conditions', true ) ) {
				$found[ get_post_meta( $post->ID, Document::TYPE_META_KEY, true ) ][] = $post->ID;
			}
		}

		return $found;
	}

	/* ---------- what came in ---------- */

	private static function render_messages(): void {
		$forms = Plugin::$instance->modules_manager->get_modules( 'forms' );
		$builder = Plugin::$instance->modules_manager->get_modules( 'form-builder' );
		$messages = $forms && Workspace_Menu::has( 'refraction-submissions' ) ? $forms->get_repository()->query( [], 4 ) : [];
		$collections = $builder && Workspace_Menu::has( 'refraction-builder' ) ? array_slice( $builder->get_collections()->all(), 0, 4 ) : [];

		if ( ! Workspace_Menu::has( 'refraction-submissions' ) && ! Workspace_Menu::has( 'refraction-builder' ) ) {
			return;
		}
		?>
		<section class="rfws-inbox" aria-labelledby="rfws-inbox-title">
			<div class="rfws-home__bar">
				<h2 id="rfws-inbox-title"><?php echo esc_html__( 'What came in', 'refraction' ); ?></h2>
				<?php if ( $messages ) : ?>
					<a href="<?php echo esc_url( Workspace_Menu::url( 'refraction-submissions' ) ); ?>"><?php echo esc_html__( 'All submissions', 'refraction' ); ?></a>
				<?php endif; ?>
			</div>
			<?php if ( ! $messages && ! $collections ) : ?>
				<p class="rfws-empty"><?php echo esc_html__( 'What people send through your forms shows up here.', 'refraction' ); ?>
					<?php if ( Workspace_Menu::has( 'refraction-builder' ) ) : ?>
						<a href="<?php echo esc_url( Workspace_Menu::url( 'refraction-builder' ) . '#new' ); ?>"><?php echo esc_html__( 'Make a form', 'refraction' ); ?></a>
					<?php endif; ?>
				</p>
			<?php else : ?>
				<ul>
					<?php foreach ( $messages as $row ) : ?>
						<li class="rfws-inbox__row<?php echo 'unread' === $row['status'] ? ' is-unread' : ''; ?>">
							<a href="<?php echo esc_url( add_query_arg( 'view', (int) $row['id'], Workspace_Menu::url( 'refraction-submissions' ) ) ); ?>"><?php echo esc_html( $row['form_name'] ? $row['form_name'] : __( 'Form', 'refraction' ) ); ?></a>
							<?php if ( 'unread' === $row['status'] ) : ?>
								<em><?php echo esc_html__( 'New', 'refraction' ); ?></em>
							<?php endif; ?>
							<span>
								<?php
								/* translators: %s: a length of time, for example "2 hours". */
								echo esc_html( sprintf( __( '%s ago', 'refraction' ), human_time_diff( (int) strtotime( $row['created_gmt'] . ' UTC' ) ) ) );
								?>
							</span>
						</li>
					<?php endforeach; ?>
					<?php foreach ( $collections as $slug => $definition ) : ?>
						<?php $count = $builder->get_records()->count( $slug ); ?>
						<li class="rfws-inbox__row">
							<a href="<?php echo esc_url( add_query_arg( [ 'view' => 'records', 'collection' => $slug ], Workspace_Menu::url( 'refraction-builder' ) ) ); ?>"><?php echo esc_html( $definition['label'] ); ?></a>
							<span>
								<?php
								/* translators: %s: number of records. */
								echo esc_html( sprintf( _n( '%s record', '%s records', $count, 'refraction' ), number_format_i18n( $count ) ) );
								?>
							</span>
						</li>
					<?php endforeach; ?>
				</ul>
			<?php endif; ?>
		</section>
		<?php
	}
}

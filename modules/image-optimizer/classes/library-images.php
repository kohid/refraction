<?php
namespace Refraction\Modules\ImageOptimizer\Classes;

use Refraction\Modules\ImageOptimizer\Module;
use Refraction\Plugin;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Pictures that were in the library before uploads were converted (Refraction > Settings > Images): on request, every JPG
 * and PNG and its sizes get a lighter WebP copy beside them, of the same size in pixels. The originals are never
 * changed. Refraction's pages and CSS then show the copy; "Go back to the originals" deletes the copies.
 */
class Library_Images {

	const ACTION = 'refraction_library_images';

	/** Autoloaded: the pages show the lighter copies. */
	const OPTION_ON = 'refraction_library_images';

	/** On an attachment that was looked at: [ 'files' => names that have a copy, 'saved' => bytes ]. */
	const META = '_refraction_lighter';

	/** Seconds one request works before it answers, so the page can show how far it is. */
	const BUDGET = 6;

	/** @var array<string,string> */
	private $known = [];

	public function __construct() {
		add_action( 'delete_attachment', [ $this, 'remove' ] );
		add_filter( 'wp_update_attachment_metadata', [ $this, 'refresh' ], 99, 2 );

		if ( 'yes' === get_option( self::OPTION_ON ) ) {
			add_filter( 'refraction/files/css/content', [ $this, 'in_css' ] );
			add_filter( 'refraction/frontend/the_content', [ $this, 'in_html' ], 99 );
		}

		if ( is_admin() ) {
			add_action( 'wp_ajax_' . self::ACTION, [ $this, 'handle' ] );
			add_action( 'admin_enqueue_scripts', [ $this, 'enqueue' ] );
		}
	}

	/* -- on the pages ------------------------------------------------------------------------------------------- */

	public function in_css( $css ) {
		return Pure_Image_Swap::css( (string) $css, [ $this, 'lighter' ] );
	}

	public function in_html( $html ) {
		if ( is_feed() || Plugin::$instance->editor->is_edit_mode() ) {
			return $html;
		}

		return Pure_Image_Swap::html( (string) $html, [ $this, 'lighter' ] );
	}

	/** The address of a picture's lighter copy. A copy older than its picture (replaced since) is not used. */
	public function lighter( string $url ): string {
		if ( ! isset( $this->known[ $url ] ) ) {
			$uploads = wp_get_upload_dir();
			$path = Pure_Image_Swap::path( $url, (string) $uploads['baseurl'], (string) $uploads['basedir'] );
			$copy = $path . Pure_Image_Swap::SUFFIX;
			$has = '' !== $path && is_file( $copy ) && is_file( $path ) && filemtime( $copy ) >= filemtime( $path );
			$this->known[ $url ] = $has ? $url . Pure_Image_Swap::SUFFIX : $url;
		}

		return $this->known[ $url ];
	}

	/* -- making and removing copies ------------------------------------------------------------------------------- */

	/** Makes the copies of one attachment; returns the bytes a visitor no longer downloads. */
	public function make( int $id, ?array $metadata = null ): int {
		$file = (string) get_attached_file( $id );
		$metadata = $metadata ?? wp_get_attachment_metadata( $id );
		$dir = dirname( $file );
		$done = [
			'files' => [],
			'saved' => 0,
		];

		// Noted first: a picture the server runs out of memory on is not tried again and again.
		update_post_meta( $id, self::META, $done );

		foreach ( Pure_Image_Swap::files( $file, is_array( $metadata ) ? $metadata : [] ) as $name ) {
			$saved = $this->copy( $dir . '/' . $name );

			if ( $saved > 0 ) {
				$done['files'][] = $name;
				$done['saved'] += $saved;
			}
		}

		update_post_meta( $id, self::META, $done );

		return $done['saved'];
	}

	/** A copy that is not smaller, or cannot be read back, is not kept. */
	private function copy( string $file ): int {
		if ( ! is_file( $file ) || ! is_readable( $file ) ) {
			return 0;
		}

		clearstatcache();
		$target = $file . Pure_Image_Swap::SUFFIX;

		// Made before, and the picture is the same since.
		if ( is_file( $target ) && filemtime( $target ) >= filemtime( $file ) && filesize( $target ) < filesize( $file ) ) {
			return (int) filesize( $file ) - (int) filesize( $target );
		}

		if ( ! function_exists( 'wp_get_image_editor' ) || ! function_exists( 'wp_tempnam' ) ) {
			require_once ABSPATH . 'wp-admin/includes/image.php';
			require_once ABSPATH . 'wp-admin/includes/file.php';
		}

		$type = (string) ( wp_check_filetype( $file )['type'] ?? '' );
		$source = Module::truecolor_copy( $file, $type );
		$editor = wp_get_image_editor( '' !== $source ? $source : $file );
		$saved = null;

		if ( ! is_wp_error( $editor ) ) {
			// Browsers turn a photo by its orientation tag, which the copy does not carry.
			if ( method_exists( $editor, 'maybe_exif_rotate' ) ) {
				$editor->maybe_exif_rotate();
			}

			$editor->set_quality( Pure_Image_Plan::quality( get_option( Module::OPTION_QUALITY, '' ) ) );
			$saved = $editor->save( $target, 'image/webp' );
		}

		if ( '' !== $source ) {
			wp_delete_file( $source );
		}

		clearstatcache();
		$before = (int) filesize( $file );
		$after = is_file( $target ) ? (int) filesize( $target ) : 0;

		if ( ! is_array( $saved ) || ! $after || $after >= $before || ! wp_getimagesize( $target ) ) {
			if ( is_file( $target ) ) {
				wp_delete_file( $target );
			}

			return 0;
		}

		return $before - $after;
	}

	/** Deletes the copies of one attachment (only files this class made: their name ends with its own suffix). */
	public function remove( $id ): void {
		$done = get_post_meta( (int) $id, self::META, true );

		if ( ! is_array( $done ) ) {
			return;
		}

		$this->forget( (int) $id, (array) ( $done['files'] ?? [] ) );
		delete_post_meta( (int) $id, self::META );
	}

	private function forget( int $id, array $names ): void {
		$dir = dirname( (string) get_attached_file( $id ) );

		foreach ( $names as $name ) {
			$copy = $dir . '/' . basename( (string) $name ) . Pure_Image_Swap::SUFFIX;

			if ( is_file( $copy ) ) {
				wp_delete_file( $copy );
			}
		}
	}

	/** The picture's file or sizes changed (edited, replaced, thumbnails made again): its copies are made again. */
	public function refresh( $metadata, $id ) {
		if ( is_array( $metadata ) && metadata_exists( 'post', (int) $id, self::META ) && Module::webp_supported() ) {
			$before = (array) get_post_meta( (int) $id, self::META, true );
			$this->make( (int) $id, $metadata );
			$after = (array) get_post_meta( (int) $id, self::META, true );
			$this->forget( (int) $id, array_diff( (array) ( $before['files'] ?? [] ), (array) ( $after['files'] ?? [] ) ) );

			if ( $after !== $before ) {
				Plugin::$instance->files_manager->clear_cache();
			}
		}

		return $metadata;
	}

	/* -- the settings page ---------------------------------------------------------------------------------------- */

	/** Ids of library pictures, waiting for a copy or already looked at. */
	private function ids( bool $done, int $limit ): array {
		return get_posts( [
			'post_type' => 'attachment',
			'post_status' => 'any',
			'post_mime_type' => $done ? '' : [ 'image/jpeg', 'image/png' ],
			'posts_per_page' => $limit,
			'fields' => 'ids',
			'orderby' => 'ID',
			'order' => 'DESC',
			'suppress_filters' => true,
			'meta_query' => [ // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- on request, in wp-admin.
				[
					'key' => self::META,
					'compare' => $done ? 'EXISTS' : 'NOT EXISTS',
				],
			],
		] );
	}

	public function state(): array {
		$saved = 0;
		$pictures = 0;

		foreach ( $this->ids( true, -1 ) as $id ) {
			$done = get_post_meta( $id, self::META, true );
			$saved += (int) ( $done['saved'] ?? 0 );
			$pictures += empty( $done['files'] ) ? 0 : 1;
		}

		return [
			'waiting' => count( $this->ids( false, -1 ) ),
			'lighter' => $pictures,
			'saved' => $saved ? size_format( $saved, 1 ) : '',
			'on' => 'yes' === get_option( self::OPTION_ON ),
		];
	}

	public function handle(): void {
		check_ajax_referer( self::ACTION, 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( [ 'message' => esc_html__( 'You are not allowed to do this.', 'refraction' ) ], 403 );
		}

		$back = 'back' === sanitize_key( Utils::get_super_global_value( $_POST, 'do' ) ?? '' ); // phpcs:ignore WordPress.Security.NonceVerification.Missing -- checked above.

		if ( ! $back && ! Module::webp_supported() ) {
			wp_send_json_error( [ 'message' => esc_html__( 'This server cannot write WebP pictures.', 'refraction' ) ], 400 );
		}

		wp_raise_memory_limit( 'image' );

		// Going back: the pages first, then the files.
		if ( $back && 'yes' === get_option( self::OPTION_ON ) ) {
			delete_option( self::OPTION_ON );
			$this->pages_changed();
		}

		$until = microtime( true ) + self::BUDGET;
		$left = $this->ids( $back, 200 );

		while ( $left && microtime( true ) < $until ) {
			$id = (int) array_shift( $left );
			$back ? $this->remove( $id ) : $this->make( $id );
		}

		$state = $this->state();
		$finished = $back ? ! $this->ids( true, 1 ) : ! $state['waiting'];

		if ( $finished && ! $back ) {
			update_option( self::OPTION_ON, 'yes', true );
			$this->pages_changed();
			$state['on'] = true;
		}

		wp_send_json_success( $state + [ 'finished' => $finished ] );
	}

	private function pages_changed(): void {
		Plugin::$instance->files_manager->clear_cache();

		// A page cache that listens (LiteSpeed Cache) forgets the pages with the old addresses.
		do_action( 'litespeed_purge_all' ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound
	}

	public function enqueue(): void {
		if ( 'refraction-settings' !== ( Utils::get_super_global_value( $_GET, 'page' ) ?? '' ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- which page this is.
			return;
		}

		$min = Utils::is_script_debug() ? '' : '.min';
		wp_enqueue_script( 'refraction-library-images', REFRACTION_ASSETS_URL . "js/library-images{$min}.js", [ 'wp-i18n' ], REFRACTION_VERSION, true );
		wp_set_script_translations( 'refraction-library-images', 'refraction' );
	}

	public function render(): void {
		$state = $this->state();
		?>
		<p><?php echo esc_html__( 'Pictures uploaded before they were converted can be heavy. This makes a lighter WebP copy of each JPG and PNG, in the same size and look, and shows it on your Refraction pages. Your originals stay as they are, and you can go back at any time.', 'refraction' ); ?></p>
		<style>#refraction-library-images [hidden],#refraction-library-images+.form-table{display:none!important}#refraction-library-images .rf-li-buttons{display:flex;flex-wrap:wrap;gap:8px}</style>
		<div id="refraction-library-images" data-action="<?php echo esc_attr( self::ACTION ); ?>" data-url="<?php echo esc_url( admin_url( 'admin-ajax.php' ) ); ?>" data-nonce="<?php echo esc_attr( wp_create_nonce( self::ACTION ) ); ?>" data-state="<?php echo esc_attr( (string) wp_json_encode( $state ) ); ?>">
			<p class="rf-li-status" role="status" aria-live="polite"></p>
			<progress class="rf-li-bar" max="100" value="0" aria-label="<?php echo esc_attr__( 'Pictures done', 'refraction' ); ?>" style="width:min(400px,100%);height:10px" hidden></progress>
			<p class="rf-li-buttons">
				<button type="button" class="button button-primary rf-li-make" <?php disabled( ! Module::webp_supported() ); ?>><?php echo esc_html__( 'Make pictures lighter', 'refraction' ); ?></button>
				<button type="button" class="button rf-li-back" hidden><?php echo esc_html__( 'Go back to the originals', 'refraction' ); ?></button>
			</p>
			<p class="description"><?php echo esc_html__( 'It uses some extra disk space for the copies. If your site has a page cache, empty it afterwards.', 'refraction' ); ?></p>
		</div>
		<?php
	}
}

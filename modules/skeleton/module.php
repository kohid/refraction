<?php
namespace Refraction\Modules\Skeleton;

use Refraction\Core\Base\Module as BaseModule;
use Refraction\Modules\Skeleton\Classes\Kit_Tab;
use Refraction\Plugin;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Skeleton loading (0.185.0): while a list or table fetches new results (Loop Grid filters, pages and Load More,
 * Records Table, Record Details, record fields, Event Calendar) its current content turns into a skeleton: text into
 * bars, one per line, pictures, icons and buttons into blocks, all where they already are, so nothing moves when the
 * results arrive. Load More adds skeleton cards after the last one instead. Pictures show a shimmer in their space
 * until they arrive. Site Settings > Skeleton sets it up for the whole site.
 *
 * How (assets/js/skeleton.js): the widgets already put `is-loading` on themselves while they fetch; the script
 * watches that class on those widgets only and, after a short wait (so a quick answer never flashes), adds
 * `rf-sk-on`, `aria-busy` and `inert`; the stylesheet does the rest. Nothing is built per widget and no markup
 * changes. Visitors who ask for less motion see a still skeleton.
 */
class Module extends BaseModule {

	const HANDLE = 'refraction-skeleton';

	/** @var bool Enqueued on this page already. */
	private $enqueued = false;

	public function get_name() {
		return 'skeleton';
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/kit/register_tabs', [ $this, 'register_kit_tab' ] );
		add_action( 'refraction/frontend/after_register_scripts', [ $this, 'register_assets' ] );
		add_action( 'refraction/frontend/after_register_styles', [ $this, 'register_assets' ] );
		add_action( 'refraction/frontend/before_render', [ $this, 'maybe_enqueue' ] );
		add_action( 'refraction/preview/enqueue_scripts', [ $this, 'enqueue_for_preview' ] );
	}

	public function register_kit_tab( $kit ) {
		$kit->register_tab( Kit_Tab::ID, Kit_Tab::class );
	}

	public function register_assets() {
		if ( wp_script_is( self::HANDLE, 'registered' ) ) {
			return;
		}

		$min = Utils::is_script_debug() ? '' : '.min';
		wp_register_script( self::HANDLE, REFRACTION_ASSETS_URL . 'js/skeleton-frontend' . $min . '.js', [], REFRACTION_VERSION, true );
		wp_register_style( self::HANDLE, REFRACTION_ASSETS_URL . 'css/modules/skeleton/frontend' . $min . '.css', [], REFRACTION_VERSION );
	}

	/**
	 * What the site asks for (Site Settings > Skeleton): skeletons while lists and tables load, and while pictures
	 * load. Both on unless switched off (a switch saves '' when off).
	 */
	public static function config(): array {
		$kit = Plugin::$instance->kits_manager->get_active_kit_for_frontend();
		$settings = $kit ? (array) $kit->get_settings() : [];
		$on = function ( $key ) use ( $settings ) {
			return ! in_array( $settings[ $key ] ?? 'yes', [ '', 'no' ], true );
		};

		return [
			'data' => $on( 'rf_sk_data' ),
			'images' => $on( 'rf_sk_images' ),
		];
	}

	/** On a page built with Refraction, once, when either skeleton is on (a few kB of CSS and JS). */
	public function maybe_enqueue() {
		if ( $this->enqueued ) {
			return;
		}

		$this->enqueued = true;
		$config = self::config();

		if ( $config['data'] || $config['images'] ) {
			$this->enqueue( $config );
		}
	}

	/** The editor's preview always has it: Site Settings > Skeleton > Show it in the editor preview. */
	public function enqueue_for_preview() {
		$this->enqueued = true;
		$this->enqueue( self::config() );
	}

	private function enqueue( array $config ) {
		$this->register_assets();
		wp_enqueue_style( self::HANDLE );
		wp_enqueue_script( self::HANDLE );
		wp_add_inline_script( self::HANDLE, 'window.refractionSkeleton=' . wp_json_encode( $config ) . ';', 'before' );
	}
}

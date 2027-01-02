<?php
namespace Refraction\Modules\ScrollGallery;

use Refraction\Core\Base\Module as BaseModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Scroll Gallery (0.228.0): pictures that move round one container of any widgets as the page scrolls, in five
 * movements (gather around, exploding grid, photo orbit, diagonal, trio). Scroll Container (0.234.0): the same with a
 * container in place of each picture.
 */
class Module extends BaseModule {

	public function get_name() {
		return 'scroll-gallery';
	}

	protected function get_widgets() {
		return [ 'Scroll_Gallery', 'Scroll_Container' ];
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/frontend/after_register_styles', [ $this, 'register_styles' ] );

		add_action( 'refraction/editor/before_enqueue_scripts', function () {
			wp_enqueue_script( $this->get_name(), $this->get_js_assets_url( $this->get_name() ), [
				'nested-elements',
			], REFRACTION_VERSION, true );
		} );
	}

	/** `assets/scss/frontend.scss` is built to `/assets/css/widget-scroll-gallery.min.css`. */
	public function register_styles() {
		wp_register_style(
			'widget-scroll-gallery',
			$this->get_css_assets_url( 'widget-scroll-gallery', null, true, true ),
			[ 'refraction-frontend' ],
			REFRACTION_VERSION
		);
	}
}

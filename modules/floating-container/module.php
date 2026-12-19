<?php
namespace Refraction\Modules\FloatingContainer;

use Refraction\Core\Base\Module as BaseModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Floating Container (0.175.0): a canvas of containers that float gently and answer the mouse, each placed freely
 * (inside the canvas or past its edges) and, in the editor, dragged into place.
 */
class Module extends BaseModule {

	public function get_name() {
		return 'floating-container';
	}

	protected function get_widgets() {
		return [ 'Floating_Container', 'Device_Showcase' ];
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

	/**
	 * At build time `/modules/floating-container/assets/scss/frontend.scss` is compiled to
	 * `/assets/css/widget-floating-container.min.css`.
	 */
	public function register_styles() {
		wp_register_style(
			'widget-floating-container',
			$this->get_css_assets_url( 'widget-floating-container', null, true, true ),
			[ 'refraction-frontend' ],
			REFRACTION_VERSION
		);
	}
}

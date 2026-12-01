<?php
namespace Refraction\Modules\RingDiagram;

use Refraction\Core\Base\Module as BaseModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Ring Carousel (0.152.0-foundation.4 as Ring Diagram; a carousel since foundation.10): points around a ring, the
 * current point's container (any widgets) in the hub. Cards around a ring cut into one arc per point, or Markers on
 * a thin ring with their names outside. On phones the hub is a card with the points as chips under it. animejs.
 */
class Module extends BaseModule {

	public function get_name() {
		return 'ring-diagram';
	}

	protected function get_widgets() {
		return [ 'Ring_Diagram' ];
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

	/** `assets/scss/frontend.scss` is built to `/assets/css/widget-ring-diagram.min.css`. */
	public function register_styles() {
		wp_register_style(
			'widget-ring-diagram',
			$this->get_css_assets_url( 'widget-ring-diagram', null, true, true ),
			[ 'refraction-frontend' ],
			REFRACTION_VERSION
		);
	}
}

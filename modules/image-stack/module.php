<?php
namespace Refraction\Modules\ImageStack;

use Refraction\Core\Base\Module as BaseModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Image Stack (0.152.0-foundation.2): pictures stacked as cards (a fan, a carousel, a deck or a shuffling pile),
 * moved with animejs. Every picture has its own container (drop any widgets in it), shown beside the stack (Classic)
 * or over the front picture (Cover) while that picture is in front. It replaces the Image widget's Card stack.
 */
class Module extends BaseModule {

	public function get_name() {
		return 'image-stack';
	}

	protected function get_widgets() {
		return [ 'Image_Stack' ];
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

	/** `assets/scss/frontend.scss` is built to `/assets/css/widget-image-stack.min.css`. */
	public function register_styles() {
		wp_register_style(
			'widget-image-stack',
			$this->get_css_assets_url( 'widget-image-stack', null, true, true ),
			[ 'refraction-frontend' ],
			REFRACTION_VERSION
		);
	}
}

<?php
namespace Refraction\Modules\AccordionPanels;

use Refraction\Core\Base\Module as BaseModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Accordion Panels (0.225.0): an accordion in five designs (pictures, cards, chapters as tall as the screen, quotes side
 * by side, rows). Every panel has a title, a line, a text, a picture or video, and a container for any widgets.
 */
class Module extends BaseModule {

	public function get_name() {
		return 'accordion-panels';
	}

	protected function get_widgets() {
		return [ 'Accordion_Panels' ];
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

	/** `assets/scss/frontend.scss` is built to `/assets/css/widget-accordion-panels.min.css`. */
	public function register_styles() {
		wp_register_style(
			'widget-accordion-panels',
			$this->get_css_assets_url( 'widget-accordion-panels', null, true, true ),
			[ 'refraction-frontend' ],
			REFRACTION_VERSION
		);
	}
}

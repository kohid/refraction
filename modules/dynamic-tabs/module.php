<?php
namespace Refraction\Modules\DynamicTabs;

use Refraction\Core\Base\Module as BaseModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Dynamic Tabs (0.160.0): tabs whose content is a container each (drop any widgets in it), or made by themselves from
 * posts (a Loop Item template per post) or from categories (each term a tab with its posts in a grid). The tab
 * headers slide an indicator from tab to tab, fill on hover, run an autoplay timer and come in one after another; the
 * content changes with a chosen transition (slide, fade, zoom, blur, flip, cube, stack, wipe), moved with animejs.
 * Per screen size the tabs are a row, a strip that scrolls sideways (with a swipe on the content), an accordion or a
 * dropdown.
 */
class Module extends BaseModule {

	public function get_name() {
		return 'dynamic-tabs';
	}

	protected function get_widgets() {
		return [ 'Dynamic_Tabs' ];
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

	/** `assets/scss/frontend.scss` is built to `/assets/css/widget-dynamic-tabs.min.css`. */
	public function register_styles() {
		wp_register_style(
			'widget-dynamic-tabs',
			$this->get_css_assets_url( 'widget-dynamic-tabs', null, true, true ),
			[ 'refraction-frontend' ],
			REFRACTION_VERSION
		);
	}
}

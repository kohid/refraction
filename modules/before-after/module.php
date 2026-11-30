<?php
namespace Refraction\Modules\BeforeAfter;

use Refraction\Core\Base\Module as BaseModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Before and After (0.150.0): two pictures of the same thing, one over the other, split by a handle the visitor drags
 * to compare them, side by side (horizontal) or top and bottom (vertical), per screen size.
 */
class Module extends BaseModule {

	public function get_name() {
		return 'before-after';
	}

	protected function get_widgets() {
		return [ 'Before_After' ];
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/frontend/after_register_styles', [ $this, 'register_styles' ] );
	}

	/** `assets/scss/frontend.scss` is built to `/assets/css/widget-before-after.min.css`. */
	public function register_styles() {
		wp_register_style(
			'widget-before-after',
			$this->get_css_assets_url( 'widget-before-after', null, true, true ),
			[ 'refraction-frontend' ],
			REFRACTION_VERSION
		);
	}
}

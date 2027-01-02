<?php
namespace Refraction\Modules\DualButton;

use Refraction\Core\Base\Module as BaseModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Dual Button (0.233.0): two whole Button widgets that look and move as a pair. See docs/refraction/dual-button.md.
 */
class Module extends BaseModule {

	const STYLE = 'widget-dual-button';

	public function get_name() {
		return 'dual-button';
	}

	protected function get_widgets() {
		return [ 'Dual_Button' ];
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/frontend/after_register_styles', [ $this, 'register_styles' ] );
	}

	/** `assets/scss/frontend.scss` is built to `/assets/css/widget-dual-button.min.css`. */
	public function register_styles() {
		wp_register_style( self::STYLE, $this->get_css_assets_url( self::STYLE, null, true, true ), [ 'refraction-frontend' ], REFRACTION_VERSION );
	}
}

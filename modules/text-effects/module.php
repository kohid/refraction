<?php
namespace Refraction\Modules\TextEffects;

use Refraction\Core\Base\Module as BaseModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Text Effects (0.224.0): a heading with living words in it, moved by one of 36 effects (rolled over, circled,
 * followed by the pointer, filled by the scroll...). See docs/refraction/text-effects.md.
 */
class Module extends BaseModule {

	const STYLE = 'widget-text-effects';

	public function get_name() {
		return 'text-effects';
	}

	protected function get_widgets() {
		return [ 'Text_Effects' ];
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/frontend/after_register_styles', [ $this, 'register_styles' ] );
	}

	/** `assets/scss/frontend.scss` is built to `/assets/css/widget-text-effects.min.css`. */
	public function register_styles() {
		wp_register_style( self::STYLE, $this->get_css_assets_url( self::STYLE, null, true, true ), [ 'refraction-frontend' ], REFRACTION_VERSION );
	}
}

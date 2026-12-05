<?php
namespace Refraction\Modules\AnimatedButton;

use Refraction\Core\Base\Module as BaseModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Animated Button (0.162.0): a button widget with 22 designs, each with its own markup and hover effect (a fill that
 * grows, a sweep, a glow that turns, letters that wave, a paper plane that takes off). Hover looks are CSS (only on
 * screens with a mouse; a tap plays them on a touch screen); what a click plays (the plane, the check) is animejs.
 */
class Module extends BaseModule {

	public function get_name() {
		return 'animated-button';
	}

	protected function get_widgets() {
		return [ 'Animated_Button' ];
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/frontend/after_register_styles', [ $this, 'register_styles' ] );
		add_action( 'refraction/editor/after_enqueue_scripts', [ $this, 'editor_scripts' ] );
	}

	/** Edit Mode: the "Controls" list of Steps widgets and picking one on the page (assets/js/editor.js, 0.164.0). */
	public function editor_scripts() {
		$min = \Refraction\Utils::is_script_debug() ? '' : '.min';

		wp_enqueue_script( 'refraction-animated-button-editor', REFRACTION_ASSETS_URL . 'js/animated-button-editor' . $min . '.js', [ 'wp-i18n' ], REFRACTION_VERSION, true );
		wp_set_script_translations( 'refraction-animated-button-editor', 'refraction' );
	}

	/** `assets/scss/frontend.scss` is built to `/assets/css/widget-animated-button.min.css`. */
	public function register_styles() {
		wp_register_style(
			'widget-animated-button',
			$this->get_css_assets_url( 'widget-animated-button', null, true, true ),
			[ 'refraction-frontend' ],
			REFRACTION_VERSION
		);
	}
}

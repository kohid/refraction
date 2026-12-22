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
		add_action( 'refraction/editor/after_enqueue_styles', [ $this, 'editor_styles' ] );
	}

	/** Edit Mode: the "Controls" list of Steps widgets and picking one on the page (assets/js/editor.js, 0.164.0). */
	public function editor_scripts() {
		$min = \Refraction\Utils::is_script_debug() ? '' : '.min';

		wp_enqueue_script( 'refraction-animated-button-editor', REFRACTION_ASSETS_URL . 'js/animated-button-editor' . $min . '.js', [ 'wp-i18n' ], REFRACTION_VERSION, true );
		wp_set_script_translations( 'refraction-animated-button-editor', 'refraction' );
	}

	/** The designs' pictures in the panel: two in a row, named, in a box of their own that scrolls. */
	public function editor_styles() {
		wp_add_inline_style( 'refraction-editor', '.rf-ab-designs .refraction-visual-choice-choices{max-height:318px;overflow-y:auto;overscroll-behavior:contain;padding:2px;scrollbar-width:thin}.refraction-control.rf-ab-designs .refraction-visual-choice-element input:not(:checked)+.refraction-visual-choice-label{display:block;opacity:1}.rf-ab-designs .refraction-visual-choice-label{display:block}.rf-ab-designs .refraction-visual-choice-label img{display:block;width:100%;height:auto;border-radius:3px}.rf-ab-designs .refraction-visual-choice-label .refraction-screen-only{position:static;display:block;width:auto;height:auto;margin:5px 0 3px;overflow:visible;clip:auto;clip-path:none;font-size:11px;line-height:1.3;text-align:center}' );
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

<?php
namespace Refraction\Modules\ContentText;

use Refraction\Core\Base\Module as BaseModule;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Content Text (0.186.0-ui.3): a heading, a description and any more text blocks (Sub Heading, Description, Text
 * Editor, Icon List) in one widget, printed one after another with no wrapper of their own, so a text column is one
 * element on the page instead of one per block.
 */
class Module extends BaseModule {

	const STYLE = 'widget-content-text';

	public function get_name() {
		return 'content-text';
	}

	protected function get_widgets() {
		return [ 'Content_Text', 'Content_Blocks' ];
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/frontend/after_register_styles', [ $this, 'register_styles' ] );

		add_action( 'refraction/editor/before_enqueue_scripts', function () {
			wp_enqueue_script( $this->get_name(), $this->get_js_assets_url( $this->get_name() ), [ 'refraction-editor' ], REFRACTION_VERSION, true );
		} );

		add_action( 'refraction/editor/after_enqueue_styles', function () {
			$min = Utils::is_script_debug() ? '' : '.min';
			wp_enqueue_style( 'refraction-content-text-editor', REFRACTION_ASSETS_URL . 'css/modules/content-text/editor' . $min . '.css', [], REFRACTION_VERSION );
		} );
	}

	/** `modules/content-text/assets/scss/frontend.scss` is compiled to `assets/css/modules/content-text/frontend.css`. */
	public function register_styles() {
		$min = Utils::is_script_debug() ? '' : '.min';
		wp_register_style( self::STYLE, REFRACTION_ASSETS_URL . 'css/modules/content-text/frontend' . $min . '.css', [], REFRACTION_VERSION );
	}
}

<?php
namespace Refraction\Modules\FlipBook;

use Refraction\Core\Base\Module as BaseModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Flip Book (0.212.0): a book whose pages are containers. See docs/refraction/flip-book.md.
 */
class Module extends BaseModule {

	public function get_name() {
		return 'flip-book';
	}

	protected function get_widgets() {
		return [ 'Flip_Book' ];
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

	/**
	 * At build time `/modules/flip-book/assets/scss/frontend.scss` is compiled to `/assets/css/widget-flip-book.min.css`.
	 */
	public function register_styles() {
		wp_register_style(
			'widget-flip-book',
			$this->get_css_assets_url( 'widget-flip-book', null, true, true ),
			[ 'refraction-frontend' ],
			REFRACTION_VERSION
		);
	}
}

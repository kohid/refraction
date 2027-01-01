<?php
namespace Refraction\Modules\SiteSettings\Classes;

use Refraction\Core\Files\CSS\Post;
use Refraction\Core\Settings\Page\Model;
use Refraction\Modules\CustomCss\Classes\Css_Sanitizer;
use Refraction\Modules\CustomCss\Module as Custom_Css;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** The Site Settings' CSS with settings that are not saved, made by the same engine as the site's. Never written. */
class Preview_Css extends Post {

	private $model;

	public function __construct( int $kit_id, Model $model ) {
		parent::__construct( $kit_id );
		$this->model = $model;
	}

	/** Its own, so that the saved settings are not added by those who listen to "post". */
	public function get_name() {
		return 'site-settings-preview';
	}

	public function css(): string {
		return $this->parse_content();
	}

	protected function render_css() {
		$settings = $this->model->get_settings();
		$wrapper = '.refraction-kit-' . $this->get_post_id();

		$this->add_controls_stack_style_rules( $this->model, $this->get_style_controls( $this->model, null, $settings ), $settings, [ '{{WRAPPER}}' ], [ $wrapper ] );

		$own = $settings[ Custom_Css::CONTROL ] ?? '';

		if ( is_string( $own ) && '' !== $own ) {
			$this->get_stylesheet()->add_raw_css( Css_Sanitizer::scope( Custom_Css::prepare( $own ), 'body' . $wrapper ) );
		}
	}
}

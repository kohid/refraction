<?php
namespace Refraction\Modules\DashboardPages\Documents;

use Refraction\Controls_Manager;
use Refraction\Core\DocumentTypes\Post;
use Refraction\Modules\Library\Documents\Library_Document;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A template that is a whole page of the site (0.168.0): the Dashboard and the User Profile. It is not placed by
 * display conditions: Settings > Reading says which page shows it (Classes\Pages). Signed-in visitors only.
 */
abstract class Site_Page extends Library_Document {

	const LAYOUT = 'rf_page_layout';

	public static function get_properties() {
		$properties = parent::get_properties();

		$properties['support_kit'] = true;
		$properties['show_in_finder'] = true;

		return $properties;
	}

	public function get_name() {
		return static::get_type();
	}

	/** "canvas" (only this template) or "header-footer" (inside the site's header and footer). */
	abstract public static function default_layout(): string;

	public function get_layout(): string {
		$layout = (string) $this->get_settings( self::LAYOUT );

		return in_array( $layout, [ 'canvas', 'header-footer' ], true ) ? $layout : static::default_layout();
	}

	protected function register_controls() {
		parent::register_controls();

		$this->start_controls_section( 'rf_site_page_section', [
			'label' => esc_html__( 'Page', 'refraction' ),
			'tab' => Controls_Manager::TAB_SETTINGS,
		] );

		$this->add_control( self::LAYOUT, [
			'label' => esc_html__( 'Page layout', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => static::default_layout(),
			'options' => [
				'canvas' => esc_html__( 'Only this template', 'refraction' ),
				'header-footer' => esc_html__( 'With the site\'s header and footer', 'refraction' ),
			],
		] );

		$this->add_control( 'rf_site_page_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => sprintf(
				/* translators: %s: link to Settings > Reading. */
				esc_html__( 'Choose the page that shows this template in %s.', 'refraction' ),
				'<a href="' . esc_url( admin_url( 'options-reading.php#refraction-site-pages' ) ) . '" target="_blank">' . esc_html__( 'Settings > Reading', 'refraction' ) . '</a>'
			),
			'content_classes' => 'elementor-descriptor',
		] );

		$this->end_controls_section();

		Post::register_style_controls( $this );
	}
}

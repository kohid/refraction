<?php
namespace Refraction\Modules\DynamicTags\Tags;

use Refraction\Controls_Manager;
use Refraction\Core\DynamicTags\Tag;
use Refraction\Modules\DynamicTags\Classes\Business_Details;
use Refraction\Modules\DynamicTags\Module;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** One of the site's business details (Site Settings > Business Details) as text. */
class Business_Detail extends Tag {

	public function get_name() {
		return 'business-detail';
	}

	public function get_title() {
		return esc_html__( 'Business Detail', 'refraction' );
	}

	public function get_group() {
		return Module::SITE_GROUP;
	}

	public function get_categories() {
		return [ Module::TEXT_CATEGORY ];
	}

	protected function register_controls() {
		$this->add_control( 'detail', [
			'label' => esc_html__( 'Detail', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'phone',
			'options' => Business_Details::labels(),
			'description' => esc_html__( 'Set in Site Settings > Business Details.', 'refraction' ),
		] );
	}

	public function render() {
		$value = Business_Details::text( Business_Details::from_kit(), (string) $this->get_settings( 'detail' ) );

		// Addresses and opening hours keep their lines.
		echo nl2br( esc_html( $value ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}

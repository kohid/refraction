<?php
namespace Refraction\Modules\DynamicTags\Tags;

use Refraction\Controls_Manager;
use Refraction\Core\DynamicTags\Data_Tag;
use Refraction\Modules\DynamicTags\Classes\Business_Details;
use Refraction\Modules\DynamicTags\Module;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** A link made from one of the site's business details: call, WhatsApp, email, map or social page. */
class Business_Link extends Data_Tag {

	public function get_name() {
		return 'business-link';
	}

	public function get_title() {
		return esc_html__( 'Business Link', 'refraction' );
	}

	public function get_group() {
		return Module::ACTION_GROUP;
	}

	public function get_categories() {
		return [ Module::URL_CATEGORY ];
	}

	protected function register_controls() {
		$labels = Business_Details::labels();
		$options = [];

		foreach ( Business_Details::link_fields() as $field ) {
			$options[ $field ] = $labels[ $field ];
		}

		$this->add_control( 'detail', [
			'label' => esc_html__( 'Link to', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'phone',
			'options' => $options,
			'description' => esc_html__( 'From Site Settings > Business Details. The address opens in a map.', 'refraction' ),
		] );
	}

	public function get_value( array $options = [] ) {
		return Business_Details::link( Business_Details::from_kit(), (string) $this->get_settings( 'detail' ) );
	}
}

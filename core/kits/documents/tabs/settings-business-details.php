<?php

namespace Refraction\Core\Kits\Documents\Tabs;

use Refraction\Controls_Manager;
use Refraction\Modules\DynamicTags\Classes\Business_Details;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Site Settings > Business Details: the business's name, phone, email, address, hours and
 * social links, entered once. Pages show them with the Business Detail (text) and Business Link
 * (link) dynamic tags, so a new phone number changes everywhere at once.
 */
class Settings_Business_Details extends Tab_Base {

	public function get_id() {
		return 'settings-business-details';
	}

	public function get_title() {
		return esc_html__( 'Business Details', 'refraction' );
	}

	public function get_group() {
		return 'settings';
	}

	public function get_icon() {
		return 'rficon-contact';
	}

	public function get_help_url() {
		return '';
	}

	protected function register_tab_controls() {
		$this->start_controls_section(
			'section_' . $this->get_id(),
			[
				'label' => $this->get_title(),
				'tab' => $this->get_id(),
			]
		);

		$this->add_control(
			'business_details_note',
			[
				'type' => Controls_Manager::ALERT,
				'alert_type' => 'info',
				'content' => esc_html__( 'Show these anywhere with the dynamic tags Business Detail (text) and Business Link (a phone call, WhatsApp, email, map or social link). Change one here and every page that shows it follows.', 'refraction' ),
			]
		);

		$labels = Business_Details::labels();
		$fields = [
			'name' => [ 'placeholder' => get_option( 'blogname' ) ],
			'phone' => [ 'type' => Controls_Manager::TEXT, 'placeholder' => '+1 555 010 2030', 'description' => esc_html__( 'As visitors should read it. The call link keeps the digits (and a leading +).', 'refraction' ) ],
			'whatsapp' => [ 'placeholder' => '+1 555 010 2030', 'description' => esc_html__( 'With the country code.', 'refraction' ) ],
			'email' => [ 'placeholder' => 'hello@example.com' ],
			'address' => [ 'type' => Controls_Manager::TEXTAREA, 'rows' => 3, 'description' => esc_html__( 'One line per line of the address. Business Link opens it in a map.', 'refraction' ) ],
			'area' => [ 'placeholder' => esc_html__( 'The towns or areas you cover', 'refraction' ) ],
			'hours' => [ 'type' => Controls_Manager::TEXTAREA, 'rows' => 4, 'placeholder' => esc_html__( "Monday to Friday: 8am to 6pm\nSaturday: 9am to 2pm", 'refraction' ), 'description' => esc_html__( 'One line per day or group of days.', 'refraction' ) ],
			'facebook' => [ 'placeholder' => 'https://facebook.com/…' ],
			'instagram' => [ 'placeholder' => 'https://instagram.com/…' ],
		];

		foreach ( $fields as $field => $args ) {
			if ( 'facebook' === $field ) {
				$this->add_control( 'business_social_heading', [ 'type' => Controls_Manager::HEADING, 'label' => esc_html__( 'Social links', 'refraction' ), 'separator' => 'before' ] );
			}

			$this->add_control( 'business_' . $field, $args + [
				'type' => Controls_Manager::TEXT,
				'label' => $labels[ $field ],
				'label_block' => true,
				'ai' => [ 'active' => false ],
			] );
		}

		$this->end_controls_section();
	}
}

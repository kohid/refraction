<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Member Since: when the person joined, or how long ago. */
class User_Since extends User_Info {

	public function get_name() {
		return 'refraction-user-since';
	}

	public function get_title() {
		return esc_html__( 'User Member Since', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-calendar';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'Member since', 'refraction' ), 'icon' => 'calendar-check' ];
	}

	protected function own_controls(): void {
		$this->choose( 'show', esc_html__( 'Show', 'refraction' ), [
			'date' => esc_html__( 'The date', 'refraction' ),
			'month' => esc_html__( 'Month and year', 'refraction' ),
			'year' => esc_html__( 'The year', 'refraction' ),
			'length' => esc_html__( 'How long, for example 3 years', 'refraction' ),
		], 'date', [ 'label_block' => true ] );
	}

	protected function source( array $settings ): array {
		return [ 'kind' => 'since', 'show' => $settings['show'] ];
	}
}

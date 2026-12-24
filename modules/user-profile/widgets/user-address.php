<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Address: street, city, state and zip code together, on one line or several. */
class User_Address extends User_Info {

	public function get_name() {
		return 'refraction-user-address';
	}

	public function get_title() {
		return esc_html__( 'User Address', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-map-pin';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'Address', 'refraction' ), 'icon' => 'map-marker-alt' ];
	}

	protected function own_controls(): void {
		$this->choose( 'show', esc_html__( 'Show', 'refraction' ), [
			'line' => esc_html__( 'The whole address, in a line', 'refraction' ),
			'lines' => esc_html__( 'The whole address, on two lines', 'refraction' ),
			'town' => esc_html__( 'City, state and zip code', 'refraction' ),
		], 'line', [ 'label_block' => true ] );
	}

	protected function source( array $settings ): array {
		return [ 'kind' => 'address', 'show' => $settings['show'] ];
	}

	protected function act_label(): string {
		return esc_html__( 'Find it on a map', 'refraction' );
	}

	protected function can_change(): bool {
		return true;
	}

	protected function fields( array $settings ): array {
		return self::own_fields( array_merge( 'town' === $settings['show'] ? [] : [ 'address' ], [ 'city', 'state', 'zip_code' ] ), $settings );
	}
}

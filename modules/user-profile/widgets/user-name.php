<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Name: the whole name, the name they go by, or a greeting. */
class User_Name extends User_Info {

	public function get_name() {
		return 'refraction-user-name';
	}

	public function get_title() {
		return esc_html__( 'User Name', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-user-circle-o';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'Name', 'refraction' ), 'icon' => 'user', 'look' => 'plain' ];
	}

	protected function own_controls(): void {
		$this->choose( 'show', esc_html__( 'Show', 'refraction' ), [
			'full' => esc_html__( 'First and last name', 'refraction' ),
			'display' => esc_html__( 'The name they go by', 'refraction' ),
			'greeting' => esc_html__( 'A greeting and their first name', 'refraction' ),
		], 'full', [ 'label_block' => true ] );
	}

	protected function source( array $settings ): array {
		return [ 'kind' => 'name', 'show' => $settings['show'] ];
	}

	protected function can_change(): bool {
		return true;
	}

	protected function fields( array $settings ): array {
		return self::own_fields( 'display' === $settings['show'] ? [ 'display_name' ] : [ 'first_name', 'last_name' ], $settings );
	}
}

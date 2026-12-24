<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;
use Refraction\Modules\UserProfile\Classes\Activity;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Activity Count: how many bookings, orders, messages or comments the person has made while signed in. */
class User_Stat extends User_Info {

	public function get_name() {
		return 'refraction-user-stat';
	}

	public function get_title() {
		return esc_html__( 'User Activity Count', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-counter';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'Bookings', 'refraction' ), 'icon' => 'ticket-alt', 'look' => 'card' ];
	}

	protected function own_controls(): void {
		$this->choose( 'source', esc_html__( 'Count', 'refraction' ), [ 'all' => esc_html__( 'Everything', 'refraction' ) ] + Activity::sources(), 'all' );
	}

	protected function source( array $settings ): array {
		return [ 'kind' => 'stat', 'source' => $settings['source'] ];
	}
}

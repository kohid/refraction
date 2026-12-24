<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Zip Code: one part of the address on its own. */
class User_Zip extends User_Info {

	const FIELD = 'zip_code';

	public function get_name() {
		return 'refraction-user-zip';
	}

	public function get_title() {
		return esc_html__( 'User Zip Code', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-map-pin';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'Zip / postal code', 'refraction' ), 'icon' => 'mail-bulk', 'look' => 'stack' ];
	}
}

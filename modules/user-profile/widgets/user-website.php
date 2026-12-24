<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Modules\UserProfile\Base\User_Info;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Website: a link to the person's own site. */
class User_Website extends User_Info {

	const FIELD = 'website';

	public function get_name() {
		return 'refraction-user-website';
	}

	public function get_title() {
		return esc_html__( 'User Website', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-link';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'Website', 'refraction' ), 'icon' => 'globe' ];
	}

	protected function act_label(): string {
		return esc_html__( 'Open it', 'refraction' );
	}
}

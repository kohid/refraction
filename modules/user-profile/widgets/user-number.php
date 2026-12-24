<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Controls_Manager;
use Refraction\Modules\UserProfile\Base\User_Info;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Member Number: the same number as on the Member Card. */
class User_Number extends User_Info {

	public function get_name() {
		return 'refraction-user-number';
	}

	public function get_title() {
		return esc_html__( 'User Member Number', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-number-field';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'Member number', 'refraction' ), 'icon' => 'hashtag' ];
	}

	protected function own_controls(): void {
		$this->words( 'prefix', esc_html__( 'Before the number', 'refraction' ), 'M-' );
		$this->add_control( 'digits', [ 'label' => esc_html__( 'Digits', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 1, 'max' => 12, 'default' => 6 ] );
	}

	protected function source( array $settings ): array {
		return [ 'kind' => 'number', 'prefix' => (string) $settings['prefix'], 'digits' => (int) $settings['digits'] ];
	}
}

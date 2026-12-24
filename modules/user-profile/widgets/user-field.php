<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Controls_Manager;
use Refraction\Modules\UserProfile\Base\User_Info;
use Refraction\Modules\UserProfile\Classes\Fields;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** User Field: any other detail, one the site has already or a new one made here. */
class User_Field extends User_Info {

	public function get_name() {
		return 'refraction-user-field';
	}

	public function get_title() {
		return esc_html__( 'User Field', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-custom';
	}

	protected function about(): array {
		return [ 'label' => esc_html__( 'New field', 'refraction' ), 'icon' => 'tag' ];
	}

	protected function own_controls(): void {
		$new = [ 'use' => '' ];
		$this->choose( 'use', esc_html__( 'Field', 'refraction' ), [ '' => esc_html__( 'A new field', 'refraction' ) ] + array_map( static fn( array $field ): string => (string) $field['label'], Fields::known() ), '', [ 'description' => esc_html__( 'Fields your saved pages have are in this list.', 'refraction' ) ] );
		$this->choose( 'type', esc_html__( 'Type', 'refraction' ), Fields::type_labels(), 'text', [ 'condition' => $new ] );
		$this->add_control( 'options', [ 'label' => esc_html__( 'The list, one on each line', 'refraction' ), 'type' => Controls_Manager::TEXTAREA, 'condition' => $new + [ 'type' => [ 'select', 'choices' ] ] ] );
		$this->words( 'help', esc_html__( 'Help text', 'refraction' ), '', [ 'condition' => $new ] );
		$this->choose( 'who', esc_html__( 'Who can change it', 'refraction' ), [ '' => esc_html__( 'The person', 'refraction' ), 'staff' => esc_html__( 'Only our team', 'refraction' ) ], '', [ 'description' => esc_html__( 'Your team sets it on the person\'s screen under Users.', 'refraction' ), 'condition' => $new ] );
		$this->words( 'key', esc_html__( 'Name in the database', 'refraction' ), '', [ 'description' => esc_html__( 'Fields with the same name show the same answer. Changing it leaves the answers saved so far behind.', 'refraction' ), 'condition' => $new ] );
	}

	protected function can_change(): bool {
		return true;
	}

	protected function fields( array $settings ): array {
		$use = (string) $settings['use'];
		$field = '' !== $use ? Fields::get( $use ) : Fields::of_widget( $this->get_name(), $settings, $this->get_id() );

		if ( ! $field ) {
			return [];
		}

		$field['required'] = $field['required'] || 'yes' === $settings['required'];

		return [ $field['key'] => $field ];
	}
}

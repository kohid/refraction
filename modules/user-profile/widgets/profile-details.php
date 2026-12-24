<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Controls_Manager;
use Refraction\Modules\UserProfile\Base\Profile_Widget;
use Refraction\Modules\UserProfile\Classes\Fields;
use Refraction\Modules\UserProfile\Classes\Presets;
use Refraction\Modules\UserProfile\Classes\View;
use Refraction\Repeater;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Profile Details: the person's details, changed in place. The fields are rows of the widget; a list to start from for each kind of business. */
class Profile_Details extends Profile_Widget {

	public function get_name() {
		return 'refraction-profile-details';
	}

	public function get_title() {
		return esc_html__( 'Profile Details', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-form-horizontal';
	}

	public function get_keywords() {
		return [ 'profile', 'account', 'edit', 'fields', 'details', 'address', 'preferences', 'form' ];
	}

	protected function register_controls() {
		$custom = [ 'field' => 'custom' ];
		$this->content_section( 'section_fields', esc_html__( 'Fields', 'refraction' ) );
		$this->choose( 'business', esc_html__( 'Kind of business', 'refraction' ), Presets::names(), 'any', [ 'label_block' => true ] );
		$this->add_control( 'fill', [
			'type' => Controls_Manager::BUTTON,
			'text' => esc_html__( 'Use these fields', 'refraction' ),
			'event' => 'refraction:user-profile:fill',
			'description' => esc_html__( 'Replaces the fields below with a list made for that business. Change any of them afterwards.', 'refraction' ),
		] );
		$row = new Repeater();
		$row->add_control( 'field', [ 'label' => esc_html__( 'Detail', 'refraction' ), 'type' => Controls_Manager::SELECT, 'default' => 'custom', 'options' => [ 'custom' => esc_html__( 'My own field', 'refraction' ) ] + Fields::own_labels() ] );
		$row->add_control( 'label', [ 'label' => esc_html__( 'Label', 'refraction' ), 'type' => Controls_Manager::TEXT, 'label_block' => true, 'default' => esc_html__( 'New field', 'refraction' ) ] );
		$row->add_control( 'type', [ 'label' => esc_html__( 'Type', 'refraction' ), 'type' => Controls_Manager::SELECT, 'default' => 'text', 'options' => Fields::type_labels(), 'condition' => $custom ] );
		$row->add_control( 'options', [ 'label' => esc_html__( 'The list, one on each line', 'refraction' ), 'type' => Controls_Manager::TEXTAREA, 'condition' => $custom + [ 'type' => [ 'select', 'choices' ] ] ] );
		$row->add_control( 'help', [ 'label' => esc_html__( 'Help text', 'refraction' ), 'type' => Controls_Manager::TEXT, 'label_block' => true ] );
		$row->add_control( 'who', [ 'label' => esc_html__( 'Who can change it', 'refraction' ), 'type' => Controls_Manager::SELECT, 'default' => '', 'options' => [ '' => esc_html__( 'The person', 'refraction' ), 'staff' => esc_html__( 'Only our team', 'refraction' ) ], 'description' => esc_html__( 'Your team sets it on the person\'s screen under Users.', 'refraction' ), 'condition' => $custom ] );
		$row->add_control( 'required', [ 'label' => esc_html__( 'Required', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'condition' => [ 'who!' => 'staff' ] ] );
		$row->add_control( 'wide', [ 'label' => esc_html__( 'Full width', 'refraction' ), 'type' => Controls_Manager::SWITCHER ] );
		$row->add_control( 'key', [ 'label' => esc_html__( 'Name in the database', 'refraction' ), 'type' => Controls_Manager::TEXT, 'description' => esc_html__( 'Fields with the same name on two pages show the same answer. Changing it leaves the answers saved so far behind.', 'refraction' ), 'condition' => $custom ] );
		$this->add_control( 'fields', [
			'label' => esc_html__( 'Fields', 'refraction' ),
			'type' => Controls_Manager::REPEATER,
			'fields' => $row->get_controls(),
			'title_field' => '{{{ "custom" === field || label ? label : ( field.charAt( 0 ).toUpperCase() + field.slice( 1 ).replace( /_/g, " " ) ) }}}',
			'default' => array_map( static fn( string $key ): array => [ 'field' => $key, 'label' => '' ], [ 'first_name', 'last_name', 'email', 'phone', 'address', 'city', 'zip_code' ] ),
		] );
		$this->end_section();

		$this->content_section( 'section_editing', esc_html__( 'Changing The Details', 'refraction' ) );
		$this->choose( 'editing', esc_html__( 'How', 'refraction' ), [
			'button' => esc_html__( 'With an Edit button', 'refraction' ),
			'open' => esc_html__( 'Always open to change', 'refraction' ),
			'never' => esc_html__( 'They can only read them', 'refraction' ),
		], 'button' );
		$this->toggle( 'preview_form', esc_html__( 'Show the form in Edit Mode', 'refraction' ), '', [ 'condition' => [ 'editing' => 'button' ] ] );
		$this->end_section();

		$this->heading_content( esc_html__( 'My details', 'refraction' ), 'h3' );
		$edit = [ 'editing' => 'button' ];
		$form = [ 'editing!' => 'never' ];
		$this->action_button( 'eb', esc_html__( 'Edit Button', 'refraction' ), esc_html__( 'Edit', 'refraction' ), 'content', $edit, [ 'size' => 'sm' ] );
		$this->action_button( 'sb', esc_html__( 'Save Button', 'refraction' ), esc_html__( 'Save changes', 'refraction' ), 'content', $form );
		$this->action_button( 'cb', esc_html__( 'Cancel Button', 'refraction' ), esc_html__( 'Cancel', 'refraction' ), 'content', $edit );
		$this->shared_content();

		$this->style_section( 'section_style_layout', esc_html__( 'Layout', 'refraction' ) );
		$this->choose( 'look', esc_html__( 'Look', 'refraction' ), [
			'lines' => esc_html__( 'Lines, label beside', 'refraction' ),
			'grid' => esc_html__( 'Grid, label above', 'refraction' ),
			'cards' => esc_html__( 'A box for each', 'refraction' ),
		], 'grid' );
		$this->add_responsive_control( 'columns', [
			'label' => esc_html__( 'Columns', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [ '1' => '1', '2' => '2', '3' => '3', '4' => '4' ],
			'default' => '2',
			'tablet_default' => '2',
			'mobile_default' => '1',
			'selectors' => [ self::ROOT => '--rf-pf-columns: {{VALUE}};' ],
		] );
		$this->size( 'column_gap', esc_html__( 'Space between columns', 'refraction' ), '--rf-pf-column-gap', 0, 80 );
		$this->size( 'row_gap', esc_html__( 'Space between rows', 'refraction' ), '--rf-pf-row-gap', 0, 60 );
		$this->type_style( 'label', esc_html__( 'Labels', 'refraction' ), self::ROOT . ' .rf-pf-label' );
		$this->type_style( 'value', esc_html__( 'Answers', 'refraction' ), self::ROOT . ' .rf-pf-value' );
		$this->end_section();

		$this->input_style( $form );
		$this->heading_style();
		$this->action_button( 'eb', esc_html__( 'Edit Button', 'refraction' ), '', 'style', $edit, [], true );
		$this->action_button( 'sb', esc_html__( 'Save Button', 'refraction' ), '', 'style', $form );
		$this->action_button( 'cb', esc_html__( 'Cancel Button', 'refraction' ), '', 'style', $edit, [], true );
		$this->shared_style();
	}

	protected function body( \WP_User $user, array $settings, bool $editor ): string {
		$fields = Fields::rows( $settings['fields'] );

		if ( ! $fields ) {
			return $editor ? '<p class="rf-pf-out">' . esc_html__( 'Add a field, or choose a kind of business and press "Use these fields".', 'refraction' ) . '</p>' : '';
		}

		$editing = (string) $settings['editing'];
		$open = 'open' === $editing || ( $editor && 'button' === $editing && 'yes' === $settings['preview_form'] );
		$edit = 'button' === $editing ? $this->action( $settings, 'eb', [ 'data-rf-pf-edit' => true, 'aria-expanded' => $open ? 'true' : 'false' ], [], true ) : '';
		$title = $this->title( $settings, $user );
		$html = '' !== $title . $edit ? '<div class="rf-pf-top">' . $title . '<div class="rf-pf-top__action"' . ( $open ? ' hidden' : '' ) . '>' . $edit . '</div></div>' : '';

		if ( 'open' !== $editing ) {
			$html .= '<dl class="rf-pf-fields is-' . esc_attr( $settings['look'] ) . '" data-rf-pf-view' . ( $open ? ' hidden' : '' ) . '>';

			foreach ( $fields as $key => $field ) {
				$html .= '<div class="rf-pf-field' . ( $field['wide'] ? ' is-wide' : '' ) . '"><dt class="rf-pf-label">' . esc_html( $field['label'] ) . '</dt><dd class="rf-pf-value" data-rf-pf-field="' . esc_attr( $key ) . '">' . View::value( $user, $field ) . '</dd></div>';
			}

			$html .= '</dl>';
		}

		return $html . ( 'never' !== $editing ? $this->form( $user, $fields, $settings, $open ) : '' ) . self::status();
	}

	private function form( \WP_User $user, array $fields, array $settings, bool $open ): string {
		$known = Fields::known();
		list( $config, $signature ) = Fields::sign( $fields );
		$html = '<form class="rf-pf-form" novalidate data-config="' . esc_attr( $config ) . '" data-sig="' . esc_attr( $signature ) . '"' . ( $open ? '' : ' hidden' ) . '><div class="rf-pf-fields is-form">';

		foreach ( $fields as $key => $field ) {
			$id = 'rf-pf-' . $this->get_id() . '-' . $key;
			$staff = $field['staff'] || ! empty( $known[ $key ]['staff'] );
			$help = $staff ? __( 'Set by our team.', 'refraction' ) : ( '' === $field['help'] && 'email' === $key && $field['own'] ? __( 'We send a link to a new address to confirm it.', 'refraction' ) : $field['help'] );
			$label = esc_html( $field['label'] ) . ( $field['required'] && ! $staff ? ' <span class="rf-pf-required">' . esc_html__( '(required)', 'refraction' ) . '</span>' : '' );
			$more = ( '' !== $help ? ' aria-describedby="' . esc_attr( $id ) . '-help"' : '' ) . ( $field['required'] ? ( 'choices' === $field['type'] ? '' : ' aria-required="true"' ) : '' );
			$html .= '<div class="rf-pf-field is-' . esc_attr( $field['type'] ) . ( $field['wide'] ? ' is-wide' : '' ) . '" data-key="' . esc_attr( $key ) . '">';
			// Several boxes, and an answer that is only read, have no one box to be the label of.
			$html .= $staff || 'choices' === $field['type'] ? '<span class="rf-pf-label" id="' . esc_attr( $id ) . '-label">' . $label . '</span>' : '<label class="rf-pf-label" for="' . esc_attr( $id ) . '">' . $label . '</label>';
			$html .= $staff ? '<span class="rf-pf-value">' . View::value( $user, $field ) . '</span>' : View::input( $field, Fields::value( $user, $field ), $id, 'values[' . $key . ']', 'rf-pf-input', $more );
			$html .= ( '' !== $help ? '<span class="rf-pf-help" id="' . esc_attr( $id ) . '-help">' . esc_html( $help ) . '</span>' : '' ) . '<span class="rf-pf-error" hidden></span></div>';
		}

		return $html . '</div><div class="rf-pf-buttons">' . $this->action( $settings, 'sb', [ 'type' => 'submit' ] ) . ( 'button' === $settings['editing'] ? $this->action( $settings, 'cb', [ 'data-rf-pf-cancel' => true ], [], true ) : '' ) . '</div></form>';
	}
}

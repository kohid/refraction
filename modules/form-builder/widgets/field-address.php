<?php
namespace Refraction\Modules\FormBuilder\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Typography;
use Refraction\Modules\FormBuilder\Base\Field_Widget;
use Refraction\Modules\FormBuilder\Classes\Address;
use Refraction\Modules\FormBuilder\Classes\Schema;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The Form Builder "address" field as an editor widget (0.123.0): a box that suggests addresses as the visitor types,
 * from the site owner's own list (typed in, or a .txt / .csv file in the Media Library). The form stays offline: no
 * outside address service is asked (see Classes\Address).
 */
class Field_Address extends Field_Widget {

	protected function field_type(): string {
		return 'address';
	}

	public function get_icon() {
		return 'rficon-map-pin';
	}

	public function get_keywords() {
		return [ 'form', 'field', 'address', 'postcode', 'location', 'pickup', 'autocomplete', 'suggest' ];
	}

	protected function features(): array {
		return [ 'placeholder', 'default', 'required' ];
	}

	protected function register_extra_controls(): void {
		$this->add_control( 'address_heading', [ 'label' => esc_html__( 'Suggested addresses', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_control( 'address_source', [
			'label' => esc_html__( 'Suggestions come from', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Your own list (works offline)', 'refraction' ),
				'osm' => esc_html__( 'Real addresses (OpenStreetMap)', 'refraction' ),
			],
			'description' => esc_html__( 'Real addresses: as visitors type, your site asks OpenStreetMap\'s address search (photon.komoot.io) and shows its matches, after any of your own addresses that match. What is typed is sent to that service from your server, not the visitor\'s browser; answers are kept for a week.', 'refraction' ),
		] );
		$this->add_control( 'address_near', [
			'label' => esc_html__( 'Near (latitude, longitude)', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => '57.48, -4.22',
			'description' => esc_html__( 'Places near here come first, for example your town. Empty: no preference.', 'refraction' ),
			'condition' => [ 'address_source' => 'osm' ],
		] );
		$this->add_control( 'address_country', [
			'label' => esc_html__( 'Only in these countries', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => 'GB',
			'description' => esc_html__( 'Two-letter codes, with commas (GB, IE). Empty: anywhere.', 'refraction' ),
			'condition' => [ 'address_source' => 'osm' ],
		] );
		$this->add_control( 'address_list', [
			'label' => esc_html__( 'Addresses', 'refraction' ),
			'type' => Controls_Manager::TEXTAREA,
			'rows' => 8,
			'default' => "Inverness, Highland, IV1 1AN\nInverness Airport, Old Military Road, Ardersier, Highland\nInvergordon, Highland, IV18 0DT\nInverarnie, Highland, IV2 6XA\nNairn, Highland, IV12 4AU",
			'label_block' => true,
			'description' => esc_html__( 'One per line: addresses, places, postcodes, hotels. Visitors see the ones that match what they type, and can still type their own.', 'refraction' ),
		] );
		$this->add_control( 'address_file', [
			'label' => esc_html__( 'Or a list file', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'media_types' => [ 'text/plain', 'text/csv' ],
			'description' => esc_html__( 'A .txt or .csv file from the Media Library with one address per line, for long lists (up to 50,000). Added to the addresses above. Your own site searches it: no outside service.', 'refraction' ),
		] );
		$this->add_control( 'address_strict', [
			'label' => esc_html__( 'Only addresses from the list', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Visitors must pick one of the suggestions.', 'refraction' ),
		] );
		$this->add_control( 'address_min', [ 'label' => esc_html__( 'Letters before suggesting', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 1, 'max' => 5, 'default' => 2 ] );
		$this->add_control( 'address_max', [ 'label' => esc_html__( 'Suggestions shown', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 3, 'max' => 20, 'default' => 8 ] );

		// City, State and Zip boxes (0.165.0): each its own answer and records table column, filled by a picked suggestion.
		$this->add_control( 'address_parts_heading', [ 'label' => esc_html__( 'City, State and Zip boxes', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_control( 'address_parts', [
			'label' => esc_html__( 'Boxes under the address', 'refraction' ),
			'type' => Controls_Manager::SELECT2,
			'multiple' => true,
			'label_block' => true,
			'default' => [],
			'options' => self::part_names(),
			'description' => esc_html__( 'Picking a suggestion fills them, and the address box keeps the street. Real addresses (OpenStreetMap) give every part; in your own list write a line as Address | City | State | Zip | Country. Each is saved as its own answer, with its own column in the records table.', 'refraction' ),
		] );

		foreach ( self::part_names() as $part => $label ) {
			$on = [ 'address_parts' => $part ];
			$this->add_control( 'address_' . $part . '_label', [ 'label' => sprintf( /* translators: %s: City, State... */ esc_html__( '%s: label', 'refraction' ), $label ), 'type' => Controls_Manager::TEXT, 'default' => $label, 'condition' => $on ] );
			$this->add_control( 'address_' . $part . '_placeholder', [ 'label' => sprintf( /* translators: %s: City, State... */ esc_html__( '%s: placeholder', 'refraction' ), $label ), 'type' => Controls_Manager::TEXT, 'condition' => $on ] );
		}

		$this->add_control( 'address_parts_required', [
			'label' => esc_html__( 'Boxes required too', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'When the address is required, these boxes are too.', 'refraction' ),
		] );
		$this->add_control( 'address_parts_table', [
			'label' => esc_html__( 'Boxes as columns in the records table', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
		] );
	}

	/** The boxes an Address can have beside it: part => its name. */
	private static function part_names(): array {
		return [
			'city' => esc_html__( 'City', 'refraction' ),
			'state' => esc_html__( 'State / Province', 'refraction' ),
			'postcode' => esc_html__( 'Postal / Zip code', 'refraction' ),
			'country' => esc_html__( 'Country', 'refraction' ),
		];
	}

	/**
	 * The City, State and Zip boxes as fields of their own (0.165.0), saved right after the Address
	 * (Editor_Forms::collect) under keys made from its own ("pickup" gives "pickup_city").
	 *
	 * @param array $address The Address field (raw or cleaned) with its final key.
	 * @return array[] part => raw field.
	 */
	public function part_fields( array $address ): array {
		$s = $this->get_settings_for_display();
		$names = self::part_names();
		$required = ! empty( $address['required'] ) && 'yes' === ( $s['address_parts_required'] ?? 'yes' );
		$fields = [];

		foreach ( Address::clean_parts( $s['address_parts'] ?? [] ) as $part ) {
			$label = trim( (string) ( $s[ 'address_' . $part . '_label' ] ?? '' ) );
			$fields[ $part ] = [
				'type' => 'text',
				// A key hint, not a key (0.166.0): a part keeps the key it was saved with; a new one is "city", "state",
				// "zip_code" when the Address is "address" (the keys the Account field fills in), else "pickup_city".
				'key_hint' => 'address' === $address['key'] ? ( [ 'postcode' => 'zip_code' ][ $part ] ?? $part ) : $address['key'] . '_' . $part,
				'label' => '' !== $label ? $label : $names[ $part ],
				'placeholder' => (string) ( $s[ 'address_' . $part . '_placeholder' ] ?? '' ),
				'required' => $required,
				'in_table' => 'yes' === ( $s['address_parts_table'] ?? 'yes' ),
				'public' => ! empty( $address['public'] ),
				'conditions' => $address['conditions'] ?? [],
				'address_part' => $part,
				'css_class' => 'rfb-addr-part rfb-addr-part-' . $part,
			];
		}

		return $fields;
	}

	protected function register_style_controls(): void {
		parent::register_style_controls();

		$list = '{{WRAPPER}} .rfb-address-list';
		$var = static function ( string $name ): array {
			return [ '{{WRAPPER}}' => $name . ': {{VALUE}};' ];
		};

		$this->start_controls_section( 'section_style_address', [ 'label' => esc_html__( 'Suggestions', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_control( 'address_preview', [
			'label' => esc_html__( 'Show the list in the editor', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Editor only: keeps the list open under the box while you style it.', 'refraction' ),
		] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'address_typography', 'selector' => '{{WRAPPER}} .rfb-address-option' ] );
		$this->add_control( 'address_color', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-addr-color' ) ] );
		$this->add_control( 'address_bg', [ 'label' => esc_html__( 'Background color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-addr-bg' ) ] );
		$this->add_control( 'address_hover_color', [ 'label' => esc_html__( 'Highlighted text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-addr-hover-color' ) ] );
		$this->add_control( 'address_hover_bg', [ 'label' => esc_html__( 'Highlighted background', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-addr-hover-bg' ), 'description' => esc_html__( 'Under the pointer, and the one picked with the arrow keys.', 'refraction' ) ] );
		$this->add_control( 'address_border', [ 'label' => esc_html__( 'Border color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-addr-border' ) ] );
		$this->add_responsive_control( 'address_max_h', [
			'label' => esc_html__( 'Tallest', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 120, 'max' => 600 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-addr-max-h: {{SIZE}}px;' ],
			'description' => esc_html__( 'Past it, the list scrolls.', 'refraction' ),
		] );
		$this->add_responsive_control( 'address_pad_y', [ 'label' => esc_html__( 'Space above and below each', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 2, 'max' => 24 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-addr-pad-y: {{SIZE}}px;' ] ] );
		$this->add_responsive_control( 'address_pad_x', [ 'label' => esc_html__( 'Space at the sides', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 4, 'max' => 40 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-addr-pad-x: {{SIZE}}px;' ] ] );
		$this->add_responsive_control( 'address_radius', [ 'label' => esc_html__( 'Rounded corners', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 24 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-addr-radius: {{SIZE}}px;' ] ] );
		$this->add_responsive_control( 'address_offset', [ 'label' => esc_html__( 'Space below the box', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 24 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-addr-offset: {{SIZE}}px;' ] ] );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'address_shadow', 'selector' => $list ] );
		$this->end_controls_section();

		$this->register_parts_style();
	}

	/** Style > City, State and Zip boxes (0.165.0): the row, each box's share of it per device, labels and boxes. */
	private function register_parts_style(): void {
		$row = '{{WRAPPER}} .rfb-addr-parts';
		$box = $row . ' .rfb-input';

		$this->start_controls_section( 'section_style_address_parts', [ 'label' => esc_html__( 'City, State and Zip boxes', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_responsive_control( 'address_parts_space', [ 'label' => esc_html__( 'Space under the address', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ], 'selectors' => [ $row => 'margin-top: {{SIZE}}px;' ] ] );
		$this->add_responsive_control( 'address_parts_gap', [
			'label' => esc_html__( 'Space between the boxes', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
			'selectors' => [ $row => 'column-gap: {{SIZE}}px; --rfb-addr-gap: {{SIZE}}px;' ],
		] );
		$this->add_responsive_control( 'address_parts_row_gap', [ 'label' => esc_html__( 'Space when they wrap', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ], 'selectors' => [ $row => 'row-gap: {{SIZE}}px;' ] ] );

		// Each box's share of the row, per device: 50% + 25% + 25% side by side on a computer, the city on its own line
		// and state and zip side by side on a phone.
		$shares = [ 'city' => [ 50, 100 ], 'state' => [ 25, 50 ], 'postcode' => [ 25, 50 ], 'country' => [ 100, 100 ] ];

		foreach ( self::part_names() as $part => $label ) {
			$this->add_responsive_control( 'address_w_' . $part, [
				'label' => sprintf( /* translators: %s: City, State... */ esc_html__( '%s width', 'refraction' ), $label ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ '%' ],
				'range' => [ '%' => [ 'min' => 10, 'max' => 100 ] ],
				'default' => [ 'unit' => '%', 'size' => $shares[ $part ][0] ],
				'tablet_default' => [ 'unit' => '%', 'size' => $shares[ $part ][0] ],
				'mobile_default' => [ 'unit' => '%', 'size' => $shares[ $part ][1] ],
				'selectors' => [ $row . ' > .rfb-field.rfb-addr-part-' . $part => 'flex: 0 1 calc({{SIZE}}% - var(--rfb-addr-gap, 12px) * (1 - {{SIZE}} / 100)); max-width: 100%;' ],
			] );
		}

		$this->add_control( 'address_parts_label_heading', [ 'label' => esc_html__( 'Labels', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_control( 'address_parts_label_color', [ 'label' => esc_html__( 'Label color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $row . ' .rfb-label' => 'color: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'address_parts_label_type', 'selector' => $row . ' .rfb-label' ] );

		$this->add_control( 'address_parts_box_heading', [ 'label' => esc_html__( 'Boxes', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_responsive_control( 'address_parts_height', [ 'label' => esc_html__( 'Box height', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 28, 'max' => 90 ] ], 'selectors' => [ $box => 'height: {{SIZE}}px; min-height: {{SIZE}}px;' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'address_parts_box_type', 'selector' => $box ] );
		$this->add_control( 'address_parts_text', [ 'label' => esc_html__( 'Box text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $box => 'color: {{VALUE}};' ] ] );
		$this->add_control( 'address_parts_hint', [ 'label' => esc_html__( 'Placeholder color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $box . '::placeholder' => 'color: {{VALUE}};' ] ] );
		$this->add_control( 'address_parts_bg', [ 'label' => esc_html__( 'Box background', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $box => 'background-color: {{VALUE}};' ] ] );
		$this->add_control( 'address_parts_border', [ 'label' => esc_html__( 'Box border color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $box => 'border-color: {{VALUE}};' ] ] );
		$this->add_control( 'address_parts_focus', [ 'label' => esc_html__( 'Box border while typing', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $box . ':focus' => 'border-color: {{VALUE}};' ] ] );
		$this->add_responsive_control( 'address_parts_radius', [ 'label' => esc_html__( 'Box corners', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ], 'selectors' => [ $box => 'border-radius: {{SIZE}}px;' ] ] );
		$this->add_responsive_control( 'address_parts_pad', [ 'label' => esc_html__( 'Space inside the box', 'refraction' ), 'type' => Controls_Manager::DIMENSIONS, 'size_units' => [ 'px', 'em' ], 'selectors' => [ $box => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ] ] );
		$this->add_control( 'address_parts_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'Left empty, the boxes look like the address box (Style > Input).', 'refraction' ),
			'content_classes' => 'elementor-descriptor',
		] );
		$this->end_controls_section();
	}

	public function raw_field(): array {
		$s = $this->get_settings_for_display();

		return [
			'address_list' => (string) ( $s['address_list'] ?? '' ),
			'address_file' => $s['address_file'] ?? 0,
			'address_strict' => 'yes' === ( $s['address_strict'] ?? '' ),
			'address_min' => $s['address_min'] ?? 2,
			'address_max' => $s['address_max'] ?? 8,
			'address_source' => (string) ( $s['address_source'] ?? '' ),
			'address_near' => (string) ( $s['address_near'] ?? '' ),
			'address_country' => (string) ( $s['address_country'] ?? '' ),
			'address_parts' => (array) ( $s['address_parts'] ?? [] ),
		] + parent::raw_field();
	}

	protected function render() {
		$preview = \Refraction\Plugin::$instance->editor->is_edit_mode() && 'yes' === $this->get_settings( 'address_preview' );
		$parts = (bool) Address::clean_parts( $this->get_settings( 'address_parts' ) );

		// The address and its boxes in one group: a picked suggestion fills the boxes of its own group.
		echo $parts ? '<div class="rfb-addr-group">' : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo $preview ? '<div class="rfb-address-preview">' : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		parent::render();
		echo $preview ? '</div>' : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo $parts ? '</div>' : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}

	/** The City, State and Zip boxes under the address (0.165.0): the saved fields, or (not saved yet) as set here. */
	protected function after_field( array $field, array $state ): void {
		$raws = $this->part_fields( $field );

		if ( ! $raws ) {
			return;
		}

		echo '<div class="rfb-addr-parts">';

		foreach ( $raws as $part => $raw ) {
			$key = $field['address_keys'][ $part ] ?? '';
			$saved = isset( $state['definition'] ) && '' !== $key ? Schema::field( $state['definition'], $key ) : null;
			$part_field = $saved ? $saved : Schema::clean_field( $raw );

			if ( $part_field ) {
				$this->render_field( $part_field, $state );
			}
		}

		echo '</div>';
	}
}

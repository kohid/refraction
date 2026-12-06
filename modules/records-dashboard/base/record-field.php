<?php
namespace Refraction\Modules\RecordsDashboard\Base;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Typography;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Modules\DashboardPages\Classes\Pages;
use Refraction\Modules\DashboardPages\Documents\Dashboard;
use Refraction\Modules\RecordsDashboard\Classes\Field_View;
use Refraction\Modules\RecordsDashboard\Classes\Records_View;
use Refraction\Plugin;
use Refraction\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A Record field widget (0.168.0): the value one Form Builder field has in the record chosen in a Records Table (or
 * given as ?record=ID), with its label. One widget for each field type, each with the looks that suit its values.
 * Offered only while a Dashboard is edited. Edit Mode shows the newest record.
 */
abstract class Record_Field extends Widget_Base {

	const CATEGORY = 'refraction-record-fields';

	/** The Form Builder field type this widget shows. */
	abstract protected static function field_type(): string;

	public function get_name() {
		return 'refraction-record-field-' . str_replace( '_', '-', static::field_type() );
	}

	public function get_categories() {
		return [ self::CATEGORY ];
	}

	public function show_in_panel() {
		return Pages::editing( Dashboard::class );
	}

	public function get_keywords() {
		return [ 'record', 'field', 'value', 'dashboard', 'form builder', static::field_type() ];
	}

	public function get_style_depends(): array {
		return array_merge( [ 'widget-records-dashboard' ], $this->has_button() ? Part_Controls::style_depends( 'button' ) : [] );
	}

	protected function is_dynamic_content(): bool {
		return true;
	}

	public function has_widget_inner_wrapper(): bool {
		return false;
	}

	protected function get_html_wrapper_class() {
		return 'refraction-widget-record-field';
	}

	protected function kind(): string {
		return Field_View::KINDS[ static::field_type() ] ?? 'text';
	}

	/** The form field types the Field setting offers ([] for a widget about the whole record, 0.171.0). */
	protected function field_types(): array {
		return [ static::field_type() ];
	}

	/** Must a field be chosen before it shows anything? */
	protected function needs_field(): bool {
		return true;
	}

	/** The label when "Label" is left on its first choice and there is no field to take it from. */
	protected function default_label(): string {
		return '';
	}

	/** Email, phone and website can be shown as a button (the Button widget's settings). */
	protected function has_button(): bool {
		return in_array( $this->kind(), [ 'email', 'phone', 'url' ], true );
	}

	/** [ value => label ] of the Look setting, first is the default ([] for none). */
	protected function looks(): array {
		switch ( $this->kind() ) {
			case 'textarea':
				return [ 'lines' => esc_html__( 'Keep its line breaks', 'refraction' ), 'flat' => esc_html__( 'One paragraph', 'refraction' ) ];
			case 'email':
			case 'phone':
			case 'url':
				return [ 'link' => esc_html__( 'Link', 'refraction' ), 'button' => esc_html__( 'Button', 'refraction' ), 'text' => esc_html__( 'Text', 'refraction' ) ];
			case 'number':
				return [ 'form' => esc_html__( 'As the form writes it', 'refraction' ), 'plain' => esc_html__( 'Number only', 'refraction' ), 'lines' => esc_html__( 'Line with its price', 'refraction' ) ];
			case 'rating':
				return [ 'stars' => esc_html__( 'Stars', 'refraction' ), 'text' => esc_html__( 'Text (4 / 5)', 'refraction' ) ];
			case 'date':
				return [ 'site' => esc_html__( 'The site\'s format', 'refraction' ), 'custom' => esc_html__( 'Custom format', 'refraction' ) ];
			case 'choice':
				return [ 'text' => esc_html__( 'Text', 'refraction' ), 'badge' => esc_html__( 'Badge', 'refraction' ), 'lines' => esc_html__( 'Line with its price', 'refraction' ) ];
			case 'toggle':
				return [ 'text' => esc_html__( 'Text', 'refraction' ), 'badge' => esc_html__( 'Badge', 'refraction' ) ];
			case 'choices':
				return [ 'comma' => esc_html__( 'In a line, with commas', 'refraction' ), 'list' => esc_html__( 'List', 'refraction' ), 'badges' => esc_html__( 'Badges', 'refraction' ), 'lines' => esc_html__( 'Lines with prices (receipt)', 'refraction' ) ];
			case 'reference':
				return [ 'text' => esc_html__( 'Text', 'refraction' ), 'badge' => esc_html__( 'Badge', 'refraction' ), 'code' => esc_html__( 'Box', 'refraction' ) ];
			case 'file':
				return [ 'comma' => esc_html__( 'In a line, with commas', 'refraction' ), 'list' => esc_html__( 'List', 'refraction' ) ];
		}

		return [];
	}

	protected function register_controls() {
		$this->start_controls_section( 'section_field', [ 'label' => esc_html__( 'Field', 'refraction' ) ] );

		$this->add_control( 'collection', [
			'label' => esc_html__( 'Collection', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => Records_View::collection_options(),
			'default' => '',
			'description' => esc_html__( 'The same collection as the Records Table it follows.', 'refraction' ),
		] );

		if ( $this->field_types() ) {
			$this->add_control( 'field', [
				'label' => esc_html__( 'Field', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'options' => Field_View::field_options( $this->field_types() ),
				'default' => '',
				'condition' => $this->field_condition(),
			] );
		}

		$this->add_control( 'access', [
			'label' => esc_html__( 'Who can see it', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => Records_View::access_options(),
			'default' => 'admins',
		] );

		$this->add_control( 'label_mode', [
			'label' => esc_html__( 'Label', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'field',
			'options' => [
				'field' => $this->needs_field() ? esc_html__( 'The field\'s own label', 'refraction' ) : sprintf( /* translators: %s: Words such as Reference. */ esc_html__( 'The usual one (%s)', 'refraction' ), $this->default_label() ),
				'custom' => esc_html__( 'My own words', 'refraction' ),
				'none' => esc_html__( 'No label', 'refraction' ),
			],
		] );

		$this->add_control( 'label_text', [
			'label' => esc_html__( 'Label words', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'condition' => [ 'label_mode' => 'custom' ],
			'dynamic' => [ 'active' => true ],
		] );

		$looks = $this->looks();

		if ( $looks ) {
			$this->add_control( 'look', [
				'label' => esc_html__( 'Show it as', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => array_key_first( $looks ),
				'options' => $looks,
			] );
		}

		$this->register_kind_controls();

		$this->add_control( 'empty_text', [
			'label' => esc_html__( 'When it was left empty', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => '—',
			'separator' => 'before',
		] );

		$this->add_control( 'wait_text', [
			'label' => esc_html__( 'Before a record is chosen', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => '',
			'label_block' => true,
			'description' => esc_html__( 'Empty shows nothing until a row of the Records Table is chosen.', 'refraction' ),
		] );

		$this->end_controls_section();

		if ( $this->has_button() ) {
			Part_Controls::add( $this, 'button', 'btn', [ 'section_button' => [ 'label' => esc_html__( 'Button', 'refraction' ) ] ], [
				'condition' => [ 'look' => 'button' ],
				'exclude' => [ 'text', 'link' ],
			] );
		}

		$this->register_style_controls();
	}

	/** When the Field setting shows ([] always). */
	protected function field_condition(): array {
		return [];
	}

	/** Settings only some kinds have. */
	protected function register_kind_controls(): void {
		$kind = $this->kind();

		if ( in_array( $kind, [ 'text', 'number', 'money', 'reference', 'sum' ], true ) ) {
			$this->add_control( 'before', [
				'label' => esc_html__( 'Words before', 'refraction' ),
				'type' => Controls_Manager::TEXT,
			] );
			$this->add_control( 'after', [
				'label' => esc_html__( 'Words after', 'refraction' ),
				'type' => Controls_Manager::TEXT,
			] );
		}

		if ( 'number' === $kind ) {
			$this->add_control( 'decimals', [
				'label' => esc_html__( 'Decimals', 'refraction' ),
				'type' => Controls_Manager::NUMBER,
				'min' => 0,
				'max' => 6,
				'description' => esc_html__( 'Empty keeps the number as it was given.', 'refraction' ),
				'condition' => [ 'look' => 'plain' ],
			] );
		}

		if ( 'date' === $kind ) {
			$this->add_control( 'date_format', [
				'label' => esc_html__( 'Format', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'default' => 'time' === static::field_type() ? 'g:i a' : ( 'date' === static::field_type() ? 'D j M Y' : 'D j M Y, g:i a' ),
				/* translators: %s: Link to the WordPress date format documentation. */
				'description' => sprintf( esc_html__( 'As in WordPress\' date settings, for example %s.', 'refraction' ), 'D j M Y, g:i a' ),
				'condition' => [ 'look' => 'custom' ],
			] );
		}

		if ( in_array( $kind, [ 'email', 'phone', 'url' ], true ) ) {
			$this->add_control( 'link_text', [
				'label' => esc_html__( 'Link words', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'placeholder' => esc_html__( 'The value itself', 'refraction' ),
				'description' => esc_html__( 'For example "Call" or "Send an email". Empty shows the value.', 'refraction' ),
				'condition' => [ 'look!' => 'text' ],
			] );
		}

		if ( in_array( $kind, [ 'choice', 'choices', 'number' ], true ) ) {
			// What each picked choice (or a Number with a price, 0.172.0) shows besides its name (0.171.0).
			$this->add_control( 'show_price', [
				'label' => esc_html__( 'Price', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => 'yes',
				'label_on' => esc_html__( 'Show', 'refraction' ),
				'label_off' => esc_html__( 'Hide', 'refraction' ),
				'description' => 'number' === $kind
					? esc_html__( 'When the form gives the number a price for each: the price for all of them.', 'refraction' )
					: esc_html__( 'The choice\'s price from the form; a choice picked several times shows the price for all of them.', 'refraction' ),
			] );
			$this->add_control( 'show_each', [
				'label' => esc_html__( 'Price of one and how many ($24 × 3)', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => 'yes',
				'label_on' => esc_html__( 'Show', 'refraction' ),
				'label_off' => esc_html__( 'Hide', 'refraction' ),
				'condition' => [ 'show_price' => 'yes' ],
			] );
		}

		if ( in_array( $kind, [ 'choice', 'choices' ], true ) ) {
			$this->add_control( 'show_details', [
				'label' => esc_html__( 'Choice description', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'label_on' => esc_html__( 'Show', 'refraction' ),
				'label_off' => esc_html__( 'Hide', 'refraction' ),
				'description' => esc_html__( 'The words under the choice in the form.', 'refraction' ),
				'condition' => [ 'look' => [ 'list', 'lines' ] ],
			] );
			$this->add_control( 'show_badge', [
				'label' => esc_html__( 'Choice badge', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'label_on' => esc_html__( 'Show', 'refraction' ),
				'label_off' => esc_html__( 'Hide', 'refraction' ),
				'condition' => [ 'look!' => [ 'text', 'comma' ] ],
			] );

			if ( 'choices' === $kind ) {
				$this->add_control( 'show_sum', [
					'label' => esc_html__( 'Line with their total', 'refraction' ),
					'type' => Controls_Manager::SWITCHER,
					'label_on' => esc_html__( 'Show', 'refraction' ),
					'label_off' => esc_html__( 'Hide', 'refraction' ),
					'condition' => [ 'look' => 'lines', 'show_price' => 'yes' ],
				] );
				$this->add_control( 'sum_label', [
					'label' => esc_html__( 'Total line words', 'refraction' ),
					'type' => Controls_Manager::TEXT,
					'placeholder' => esc_html__( 'Together', 'refraction' ),
					'condition' => [ 'look' => 'lines', 'show_price' => 'yes', 'show_sum' => 'yes' ],
				] );
			}
		}

		if ( 'toggle' === $kind ) {
			$this->add_control( 'yes_text', [
				'label' => esc_html__( 'Words for yes', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'default' => esc_html__( 'Yes', 'refraction' ),
			] );
			$this->add_control( 'no_text', [
				'label' => esc_html__( 'Words for no', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'default' => esc_html__( 'No', 'refraction' ),
			] );
		}
	}

	private function register_style_controls(): void {
		$kind = $this->kind();

		$this->start_controls_section( 'section_style_field', [ 'label' => esc_html__( 'Field', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_responsive_control( 'layout', [
			'label' => esc_html__( 'Label', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'column' => [ 'title' => esc_html__( 'Above the value', 'refraction' ), 'icon' => 'rficon-v-align-top' ],
				'row' => [ 'title' => esc_html__( 'Beside the value', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
			],
			'default' => 'column',
			'mobile_default' => 'column',
			'selectors' => [ '{{WRAPPER}} .rf-rf__inner' => 'flex-direction: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'align', [
			'label' => esc_html__( 'Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-text-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-text-align-center' ],
				'end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-text-align-right' ],
				'space-between' => [ 'title' => esc_html__( 'Apart (label beside)', 'refraction' ), 'icon' => 'rficon-text-align-justify' ],
			],
			'selectors_dictionary' => [
				'start' => '--rf-rf-align: flex-start; --rf-rf-text: start;',
				'center' => '--rf-rf-align: center; --rf-rf-text: center;',
				'end' => '--rf-rf-align: flex-end; --rf-rf-text: end;',
				'space-between' => '--rf-rf-align: space-between; --rf-rf-text: start;',
			],
			'selectors' => [ '{{WRAPPER}}' => '{{VALUE}}' ],
		] );

		$this->add_responsive_control( 'gap', [
			'label' => esc_html__( 'Space between label and value', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-rf__inner' => 'gap: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'label_width', [
			'label' => esc_html__( 'Label width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%' ],
			'range' => [ 'px' => [ 'min' => 40, 'max' => 400 ], '%' => [ 'min' => 10, 'max' => 70 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-rf-label' => '--rf-rf-label-w: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'layout' => 'row' ],
		] );

		$this->add_control( 'label_heading', [
			'label' => esc_html__( 'Label', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
		] );

		$this->add_group_control( Group_Control_Typography::get_type(), [
			'name' => 'label_type',
			'selector' => '{{WRAPPER}} .rf-rf-label',
		] );

		$this->add_control( 'label_color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rf-label' => 'color: {{VALUE}};' ],
		] );

		$this->add_control( 'value_heading', [
			'label' => esc_html__( 'Value', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
		] );

		$this->add_group_control( Group_Control_Typography::get_type(), [
			'name' => 'value_type',
			'selector' => '{{WRAPPER}} .rf-rf-value',
		] );

		$this->add_control( 'value_color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rf-value' => 'color: {{VALUE}};' ],
		] );

		$this->add_control( 'empty_color', [
			'label' => esc_html__( 'Empty color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rf-value.is-empty' => 'color: {{VALUE}};' ],
		] );

		if ( in_array( $kind, [ 'email', 'phone', 'url', 'file' ], true ) ) {
			$this->add_control( 'link_color', [
				'label' => esc_html__( 'Link color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} .rf-rf-link' => 'color: {{VALUE}};' ],
			] );
			$this->add_control( 'link_hover_color', [
				'label' => esc_html__( 'Link color when pointed at', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} .rf-rf-link:hover, {{WRAPPER}} .rf-rf-link:focus-visible' => 'color: {{VALUE}};' ],
			] );
		}

		if ( in_array( $kind, [ 'text', 'number', 'money', 'reference', 'sum' ], true ) ) {
			$this->add_control( 'affix_color', [
				'label' => esc_html__( 'Words before / after color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} .rf-rf-affix' => 'color: {{VALUE}};' ],
			] );
		}

		if ( 'rating' === $kind ) {
			$this->add_control( 'star_color', [
				'label' => esc_html__( 'Star color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}}' => '--rf-rf-star: {{VALUE}};' ],
				'condition' => [ 'look' => 'stars' ],
			] );
			$this->add_control( 'star_off_color', [
				'label' => esc_html__( 'Empty star color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}}' => '--rf-rf-star-off: {{VALUE}};' ],
				'condition' => [ 'look' => 'stars' ],
			] );
			$this->add_responsive_control( 'star_size', [
				'label' => esc_html__( 'Star size', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ 'px' ],
				'range' => [ 'px' => [ 'min' => 10, 'max' => 60 ] ],
				'selectors' => [ '{{WRAPPER}}' => '--rf-rf-star-size: {{SIZE}}{{UNIT}};' ],
				'condition' => [ 'look' => 'stars' ],
			] );
		}

		if ( in_array( $kind, [ 'choice', 'choices', 'toggle' ], true ) ) {
			$this->add_control( 'badge_heading', [
				'label' => esc_html__( 'Badges', 'refraction' ),
				'type' => Controls_Manager::HEADING,
				'separator' => 'before',
				'condition' => [ 'look' => [ 'badge', 'badges' ] ],
			] );
			$this->add_control( 'badge_bg', [
				'label' => 'toggle' === $kind ? esc_html__( 'Background (yes)', 'refraction' ) : esc_html__( 'Background', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}}' => '--rf-rf-badge-bg: {{VALUE}};' ],
				'condition' => [ 'look' => [ 'badge', 'badges' ] ],
			] );
			$this->add_control( 'badge_color', [
				'label' => 'toggle' === $kind ? esc_html__( 'Text color (yes)', 'refraction' ) : esc_html__( 'Text color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}}' => '--rf-rf-badge-color: {{VALUE}};' ],
				'condition' => [ 'look' => [ 'badge', 'badges' ] ],
			] );

			if ( 'toggle' === $kind ) {
				$this->add_control( 'badge_off_bg', [
					'label' => esc_html__( 'Background (no)', 'refraction' ),
					'type' => Controls_Manager::COLOR,
					'selectors' => [ '{{WRAPPER}}' => '--rf-rf-badge-off-bg: {{VALUE}};' ],
					'condition' => [ 'look' => 'badge' ],
				] );
				$this->add_control( 'badge_off_color', [
					'label' => esc_html__( 'Text color (no)', 'refraction' ),
					'type' => Controls_Manager::COLOR,
					'selectors' => [ '{{WRAPPER}}' => '--rf-rf-badge-off-color: {{VALUE}};' ],
					'condition' => [ 'look' => 'badge' ],
				] );
			}

			$this->add_control( 'badge_radius', [
				'label' => esc_html__( 'Badge radius', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ 'px' ],
				'range' => [ 'px' => [ 'min' => 0, 'max' => 30 ] ],
				'selectors' => [ '{{WRAPPER}}' => '--rf-rf-badge-radius: {{SIZE}}{{UNIT}};' ],
				'condition' => [ 'look' => [ 'badge', 'badges' ] ],
			] );
		}

		if ( 'signature' === $kind ) {
			$this->add_responsive_control( 'signature_width', [
				'label' => esc_html__( 'Signature width', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ 'px', '%' ],
				'range' => [ 'px' => [ 'min' => 60, 'max' => 600 ] ],
				'selectors' => [ '{{WRAPPER}} .rf-rf-signature' => 'width: {{SIZE}}{{UNIT}};' ],
			] );
		}

		$this->end_controls_section();

		if ( in_array( $kind, [ 'choice', 'choices' ], true ) ) {
			$this->register_items_style();
		}

		if ( $this->has_button() ) {
			Part_Controls::add( $this, 'button', 'btn', [
				'section_style' => [ 'label' => esc_html__( 'Button', 'refraction' ) ],
				'section_style_icon' => [ 'label' => esc_html__( 'Button icon', 'refraction' ) ],
			], [ 'condition' => [ 'look' => 'button' ] ] );
		}
	}

	/** Style > Choices and prices (0.171.0): each part of a picked choice, and the lines of the receipt look. */
	private function register_items_style(): void {
		$this->start_controls_section( 'section_style_items', [ 'label' => esc_html__( 'Choices and prices', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$parts = [
			'item_name' => [ esc_html__( 'Choice name', 'refraction' ), '.rf-rf-item__name' ],
			'item_price' => [ esc_html__( 'Price', 'refraction' ), '.rf-rf-item__price, {{WRAPPER}} .rf-rf-badge__price' ],
			'item_each' => [ esc_html__( 'Price of one × how many', 'refraction' ), '.rf-rf-item__each' ],
			'item_text' => [ esc_html__( 'Description', 'refraction' ), '.rf-rf-item__text' ],
			'item_sum' => [ esc_html__( 'Total line', 'refraction' ), '.rf-rf-item.is-sum > *' ],
		];

		foreach ( $parts as $id => $part ) {
			$this->add_control( $id . '_heading', [
				'label' => $part[0],
				'type' => Controls_Manager::HEADING,
				'separator' => 'item_name' === $id ? 'none' : 'before',
				'condition' => 'item_sum' === $id ? [ 'look' => 'lines' ] : [],
			] );
			$this->add_group_control( Group_Control_Typography::get_type(), [
				'name' => $id . '_type',
				'selector' => '{{WRAPPER}} ' . $part[1],
				'condition' => 'item_sum' === $id ? [ 'look' => 'lines' ] : [],
			] );
			$this->add_control( $id . '_color', [
				'label' => esc_html__( 'Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} ' . $part[1] => 'color: {{VALUE}};' ],
				'condition' => 'item_sum' === $id ? [ 'look' => 'lines' ] : [],
			] );
		}

		$this->add_control( 'item_lines_heading', [
			'label' => esc_html__( 'Lines', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
			'condition' => [ 'look' => [ 'lines', 'list' ] ],
		] );
		$this->add_responsive_control( 'item_pad', [
			'label' => esc_html__( 'Space above and below each', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 30 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-rf-items' => '--rf-rf-item-pad: {{SIZE}}{{UNIT}};', '{{WRAPPER}} .rf-rf-items.is-list .rf-rf-item' => 'padding-block: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'look' => [ 'lines', 'list' ] ],
		] );
		$this->add_responsive_control( 'item_gap', [
			'label' => esc_html__( 'Space between name and price', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-rf-items' => '--rf-rf-item-gap: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'look' => 'lines' ],
		] );
		$this->add_control( 'item_line_color', [
			'label' => esc_html__( 'Line between them', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rf-items' => '--rf-rf-line: {{VALUE}};' ],
			'condition' => [ 'look' => 'lines' ],
		] );
		$this->add_control( 'item_line_width', [
			'label' => esc_html__( 'Line width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 6 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-rf-items' => '--rf-rf-line-w: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'look' => 'lines' ],
		] );
		$this->add_control( 'item_badge_bg', [
			'label' => esc_html__( 'Choice badge background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'separator' => 'before',
			'selectors' => [ '{{WRAPPER}} .rf-rf-item__badge' => 'background: {{VALUE}};' ],
			'condition' => [ 'show_badge' => 'yes' ],
		] );
		$this->add_control( 'item_badge_color', [
			'label' => esc_html__( 'Choice badge text', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rf-item__badge' => 'color: {{VALUE}};' ],
			'condition' => [ 'show_badge' => 'yes' ],
		] );

		$this->end_controls_section();
	}

	/** The settings the page and the script share (signed: the script can not change them). */
	protected function config( array $s ): array {
		$looks = $this->looks();
		$look = (string) ( $s['look'] ?? '' );

		return [
			'c' => (string) ( $s['collection'] ?? '' ),
			'a' => array_key_exists( (string) ( $s['access'] ?? '' ), Records_View::access_options() ) ? $s['access'] : 'admins',
			'f' => (string) ( $s['field'] ?? '' ),
			'k' => $this->kind(),
			'lm' => in_array( $s['label_mode'] ?? '', [ 'custom', 'none' ], true ) ? $s['label_mode'] : 'field',
			'lt' => (string) ( $s['label_text'] ?? '' ),
			'look' => isset( $looks[ $look ] ) ? $look : (string) array_key_first( $looks ),
			'pre' => (string) ( $s['before'] ?? '' ),
			'suf' => (string) ( $s['after'] ?? '' ),
			'dec' => isset( $s['decimals'] ) && '' !== (string) $s['decimals'] ? (string) max( 0, min( 6, (int) $s['decimals'] ) ) : '',
			'fmt' => (string) ( $s['date_format'] ?? '' ),
			'yes' => (string) ( $s['yes_text'] ?? '' ),
			'no' => (string) ( $s['no_text'] ?? '' ),
			'bt' => (string) ( $s['link_text'] ?? '' ),
			'e' => (string) ( $s['empty_text'] ?? '' ),
			'pr' => 'yes' === ( $s['show_price'] ?? 'yes' ),
			'ea' => 'yes' === ( $s['show_each'] ?? 'yes' ),
			'dt' => 'yes' === ( $s['show_details'] ?? '' ),
			'bd' => 'yes' === ( $s['show_badge'] ?? '' ),
			'sum' => 'yes' === ( $s['show_sum'] ?? '' ),
			'sl' => (string) ( $s['sum_label'] ?? '' ),
			'dl' => $this->default_label(),
		];
	}

	protected function render() {
		$s = $this->get_settings_for_display();
		$config = $this->config( $s );
		$definition = '' !== $config['c'] ? Records_View::collections()->get( $config['c'] ) : null;
		$editor = Plugin::$instance->editor && Plugin::$instance->editor->is_edit_mode();

		if ( ! $definition || ( $this->needs_field() && '' === $config['f'] ) ) {
			if ( $editor ) {
				/* translators: %s: The widget's name, such as Email. */
				echo '<div class="rf-rec-placeholder">' . esc_html( sprintf( $this->needs_field() ? __( '%s: choose a collection and a field in Content > Field.', 'refraction' ) : __( '%s: choose a collection in Content.', 'refraction' ), $this->get_title() ) ) . '</div>';
			}

			return;
		}

		if ( ! Records_View::can_view( $config['a'] ) ) {
			return;
		}

		$signed = Records_View::sign( $config );
		$record = null;
		$asked = isset( $_GET['record'] ) ? absint( $_GET['record'] ) : 0; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read only, access checked.

		if ( $asked ) {
			$record = Records_View::records()->get( $asked, $definition['slug'] );
		} elseif ( $editor ) {
			$record = Records_View::latest( $definition );
		}

		$button = 'button' === $config['look'] && $this->has_button() ? Part_Render::html( $this, 'button', 'btn', $s, [
			'text' => Field_View::BUTTON_TEXT,
			'link' => [ 'url' => Field_View::BUTTON_HREF ],
		] ) : '';

		$this->add_render_attribute( 'wrap', [
			'class' => [ 'rf-rf', 'rf-rf--' . $config['k'] ],
			'data-config' => $signed['config'],
			'data-sig' => $signed['sig'],
			'data-collection' => $definition['slug'],
			'data-id' => $record ? (int) $record['id'] : 0,
		] + Records_View::ajax_attributes() );
		?>
		<div <?php $this->print_render_attribute_string( 'wrap' ); ?>>
			<div class="rf-rf__inner" aria-live="polite">
				<?php
				if ( $record ) {
					echo Field_View::fill_buttons( Field_View::html( $definition, $config, $record ), $button ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped in Field_View.
				} elseif ( '' !== (string) ( $s['wait_text'] ?? '' ) ) {
					echo '<div class="rf-rf-wait">' . esc_html( (string) $s['wait_text'] ) . '</div>';
				}
				?>
			</div>
			<?php if ( '' !== $button ) : ?>
				<template class="rf-rf__button"><?php echo $button; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the Button widget's own markup. ?></template>
			<?php endif; ?>
		</div>
		<?php
	}
}

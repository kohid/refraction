<?php
namespace Refraction\Modules\FormBuilder\Base;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Typography;
use Refraction\Includes\Widgets\Parts\Part_Style;
use Refraction\Modules\FormBuilder\Classes\Answer_Text;
use Refraction\Modules\FormBuilder\Classes\Conditions;
use Refraction\Modules\FormBuilder\Classes\Countries;
use Refraction\Modules\FormBuilder\Classes\Editor_Forms;
use Refraction\Modules\FormBuilder\Classes\Field_Renderer;
use Refraction\Modules\FormBuilder\Classes\Money;
use Refraction\Modules\FormBuilder\Classes\Schema;
use Refraction\Modules\FormBuilder\Classes\Shortcodes;
use Refraction\Modules\FormBuilder\Documents\Form_Document;
use Refraction\Plugin;
use Refraction\Repeater;
use Refraction\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * One Form Builder field as an editor widget: Content holds what the field asks, Style how it looks, and Advanced (next
 * to the editor's own Layout, Motion and Responsive sections) how its answers show in the records table. The markup and
 * the validation are the Form Builder's own (Field_Renderer, Schema), so a field looks and behaves the same everywhere.
 */
abstract class Field_Widget extends Widget_Base implements Form_Field {

	use Field_Settings;

	/** Every field widget's name starts with this; the Form page reads its fields by it. */
	const PREFIX = 'rfb-field-';

	/** The Form Builder type this widget is (a key of Schema::types()). */
	abstract protected function field_type(): string;

	/** What the Content tab offers for this type. */
	protected function features(): array {
		return [ 'placeholder', 'default', 'required' ];
	}

	public function get_name() {
		return self::PREFIX . $this->field_type();
	}

	public function get_title() {
		return Schema::types()[ $this->field_type() ] ?? $this->field_type();
	}


	public function get_keywords() {
		return [ 'form', 'field', 'input', $this->field_type() ];
	}




	public function has_widget_inner_wrapper(): bool {
		return false;
	}

	protected function has( string $feature ): bool {
		return in_array( $feature, $this->features(), true );
	}

	protected function register_controls() {
		$this->start_controls_section( 'section_field', [ 'label' => $this->get_title() ] );

		$this->add_control( 'field_label', [
			'label' => esc_html__( 'Label', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => $this->get_title(),
			'label_block' => true,
		] );
		$this->add_control( 'hide_label', [ 'label' => esc_html__( 'Hide the label', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'description' => esc_html__( 'It stays for screen readers.', 'refraction' ) ] );

		if ( $this->has( 'required' ) ) {
			$this->add_control( 'field_required', [ 'label' => esc_html__( 'Required', 'refraction' ), 'type' => Controls_Manager::SWITCHER ] );
			$this->add_control( 'required_mark', [
				'label' => esc_html__( 'Required mark', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'placeholder' => '*',
				'description' => esc_html__( 'Shown after the label, for example (Required). Empty: *', 'refraction' ),
				'condition' => [ 'field_required' => 'yes' ],
			] );
		}

		if ( $this->has( 'placeholder' ) ) {
			$this->add_control( 'placeholder', [ 'label' => esc_html__( 'Placeholder', 'refraction' ), 'type' => Controls_Manager::TEXT ] );
		}

		if ( $this->has( 'options' ) ) {
			$this->add_control( 'field_options', [
				'label' => esc_html__( 'Choices', 'refraction' ),
				'type' => Controls_Manager::TEXTAREA,
				'rows' => 6,
				'default' => "Option 1\nOption 2\nOption 3",
				'description' => esc_html__( 'One per line. To save a different value than the one shown, write value|Label. For a Total, add the number this choice counts: value|Label|number (loch-ness|Loch Ness Tour (4 hours)|4).', 'refraction' ),
			] );
		}

		if ( $this->is_choice() ) {
			$this->register_choice_look_controls();
		} elseif ( 'select' === $this->field_type() && $this->has( 'options' ) ) {
			$this->register_dropdown_price_controls();
		}

		$this->register_field_extra_controls();

		if ( $this->has( 'limits' ) ) {
			$this->add_control( 'limits_heading', [ 'label' => esc_html__( 'Limits', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
			$this->add_control( 'field_min', [ 'label' => esc_html__( 'Lowest', 'refraction' ), 'type' => Controls_Manager::NUMBER ] );
			$this->add_control( 'field_max', [ 'label' => esc_html__( 'Highest', 'refraction' ), 'type' => Controls_Manager::NUMBER ] );
		}

		if ( $this->has( 'per' ) ) {
			$this->add_control( 'field_per', [ 'label' => esc_html__( 'Price period', 'refraction' ), 'type' => Controls_Manager::SELECT, 'default' => '', 'options' => Money::periods() ] );
			$this->add_control( 'field_per_label', [ 'label' => esc_html__( 'Period text', 'refraction' ), 'type' => Controls_Manager::TEXT, 'condition' => [ 'field_per' => 'custom' ] ] );
		}

		if ( $this->has( 'parts' ) ) {
			$this->add_control( 'name_parts', [
				'label' => esc_html__( 'Parts of the name', 'refraction' ),
				'type' => Controls_Manager::SELECT2,
				'multiple' => true,
				'default' => [ 'first', 'last' ],
				'options' => [ 'prefix' => esc_html__( 'Prefix', 'refraction' ), 'first' => esc_html__( 'First name', 'refraction' ), 'middle' => esc_html__( 'Middle name', 'refraction' ), 'last' => esc_html__( 'Last name', 'refraction' ) ],
			] );
		}

		if ( $this->has( 'source' ) ) {
			$this->add_control( 'hidden_source', [
				'label' => esc_html__( 'Value comes from', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'static',
				'options' => [
					'static' => esc_html__( 'Fixed value', 'refraction' ),
					'query' => esc_html__( 'URL parameter', 'refraction' ),
					'page_url' => esc_html__( 'Page address', 'refraction' ),
					'referrer' => esc_html__( 'Referring page', 'refraction' ),
					'user_id' => esc_html__( 'Logged-in user ID', 'refraction' ),
					'user_email' => esc_html__( 'Logged-in user email', 'refraction' ),
					'date' => esc_html__( 'Today\'s date', 'refraction' ),
				],
			] );
		}

		if ( $this->has( 'default' ) ) {
			$this->add_control( 'default_value', [
				'label' => $this->has( 'source' ) ? esc_html__( 'Value (or URL parameter name)', 'refraction' ) : esc_html__( 'Default value', 'refraction' ),
				'type' => Controls_Manager::TEXT,
			] );
		}

		if ( $this->has( 'upload' ) ) {
			$this->add_control( 'file_accept', [
				'label' => esc_html__( 'Allowed file types', 'refraction' ),
				'type' => Controls_Manager::SELECT2,
				'multiple' => true,
				'default' => [ 'jpg', 'jpeg', 'png', 'pdf' ],
				'options' => array_combine( Schema::FILE_TYPES, array_map( 'strtoupper', Schema::FILE_TYPES ) ),
			] );
			$this->add_control( 'file_max_size', [ 'label' => esc_html__( 'Max size per file (MB)', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0.1, 'max' => 64, 'step' => 0.1, 'default' => 5 ] );
			$this->add_control( 'file_max_files', [ 'label' => esc_html__( 'Max files', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 1, 'max' => 10, 'default' => 1, 'description' => esc_html__( 'Uploads are private: only administrators can download them.', 'refraction' ) ] );
		}

		if ( 'file' === $this->field_type() ) {
			// The drop area (0.200.0).
			$this->add_control( 'file_look', [
				'label' => esc_html__( 'Look', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'separator' => 'before',
				'options' => [ '' => esc_html__( 'The browser\'s button', 'refraction' ), 'drop' => esc_html__( 'Drop area', 'refraction' ) ],
				'description' => esc_html__( 'Drop area: files can be dropped on it or chosen, one after another; each is listed with its size and a button to take it out.', 'refraction' ),
			] );
			$this->add_control( 'file_text', [ 'label' => esc_html__( 'Words in the area', 'refraction' ), 'type' => Controls_Manager::TEXT, 'label_block' => true, 'placeholder' => esc_html__( 'Drop files here, or choose them', 'refraction' ), 'condition' => [ 'file_look' => 'drop' ] ] );
		}

		if ( 'rating' === $this->field_type() ) {
			$this->add_control( 'rating_look', [
				'label' => esc_html__( 'Look', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'stars',
				'options' => [ 'stars' => esc_html__( 'Stars', 'refraction' ), 'list' => esc_html__( 'Dropdown', 'refraction' ) ],
			] );
		}

		if ( $this->has( 'chars' ) ) {
			// How much can be written (0.200.0).
			$this->add_control( 'chars_heading', [ 'label' => 'textarea' === $this->field_type() ? esc_html__( 'Height and length', 'refraction' ) : esc_html__( 'Length', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );

			if ( 'textarea' === $this->field_type() ) {
				$this->add_control( 'text_rows', [ 'label' => esc_html__( 'Lines tall', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 2, 'max' => 30, 'placeholder' => '4' ] );
				$this->add_control( 'autogrow', [
					'label' => esc_html__( 'Grow while typing', 'refraction' ),
					'type' => Controls_Manager::SWITCHER,
					'description' => esc_html__( 'The box gets taller as the text gets longer, instead of scrolling.', 'refraction' ),
				] );
				$this->add_responsive_control( 'autogrow_max', [
					'label' => esc_html__( 'Tallest', 'refraction' ),
					'type' => Controls_Manager::SLIDER,
					'size_units' => [ 'px', 'vh' ],
					'range' => [ 'px' => [ 'min' => 80, 'max' => 1000 ], 'vh' => [ 'min' => 10, 'max' => 100 ] ],
					'selectors' => [ '{{WRAPPER}} textarea.rfb-input' => 'max-height: {{SIZE}}{{UNIT}};' ],
					'description' => esc_html__( 'Empty: no limit. Past it, the box scrolls.', 'refraction' ),
					'condition' => [ 'autogrow' => 'yes' ],
				] );
			}

			$this->add_control( 'chars_min', [ 'label' => esc_html__( 'Fewest characters', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0, 'max' => 5000, 'description' => esc_html__( 'Checked once something is written. Empty: no limit.', 'refraction' ) ] );
			$this->add_control( 'chars_max', [ 'label' => esc_html__( 'Most characters', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0, 'max' => 'textarea' === $this->field_type() ? 5000 : 255 ] );
			$this->add_control( 'chars_count', [ 'label' => esc_html__( 'Show the count', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'description' => esc_html__( 'Under the box, while typing: 12 / 200.', 'refraction' ) ] );
		}

		if ( 'checkbox' === $this->field_type() ) {
			// How many choices (0.200.0).
			$this->add_control( 'picks_heading', [ 'label' => esc_html__( 'How many choices', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
			$this->add_control( 'picks_min', [ 'label' => esc_html__( 'Fewest', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0, 'max' => 50, 'description' => esc_html__( 'Checked once one is picked; Required asks for one at all. Empty: no limit.', 'refraction' ) ] );
			$this->add_control( 'picks_max', [ 'label' => esc_html__( 'Most', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0, 'max' => 50, 'description' => esc_html__( 'Once that many are picked the others can not be, until one is let go.', 'refraction' ) ] );
		}

		if ( $this->has( 'pad' ) ) {
			$this->add_control( 'sig_height', [ 'label' => esc_html__( 'Pad height (px)', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 100, 'max' => 400, 'default' => 180 ] );
		}

		if ( $this->has( 'date_limits' ) ) {
			$this->add_control( 'when_heading', [ 'label' => esc_html__( 'Which dates can be chosen', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before' ] );
			$this->add_control( 'notice_hours', [ 'label' => esc_html__( 'Notice needed (hours)', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0, 'max' => 8760, 'description' => esc_html__( 'The earliest choice is now plus this many hours; earlier dates can not be picked. 0: no limit.', 'refraction' ) ] );
			$this->add_control( 'max_days', [ 'label' => esc_html__( 'Bookable up to (days ahead)', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0, 'max' => 1095, 'description' => esc_html__( '0: no limit.', 'refraction' ) ] );
			$this->add_control( 'closed_days', [
				'label' => esc_html__( 'Closed on', 'refraction' ),
				'type' => Controls_Manager::SELECT2,
				'multiple' => true,
				'options' => [ '1' => esc_html__( 'Monday', 'refraction' ), '2' => esc_html__( 'Tuesday', 'refraction' ), '3' => esc_html__( 'Wednesday', 'refraction' ), '4' => esc_html__( 'Thursday', 'refraction' ), '5' => esc_html__( 'Friday', 'refraction' ), '6' => esc_html__( 'Saturday', 'refraction' ), '0' => esc_html__( 'Sunday', 'refraction' ) ],
			] );
		}

		if ( $this->has( 'date_limits' ) ) {
			$this->register_booking_controls();
		}

		if ( $this->has( 'time_limits' ) ) {
			$this->add_control( 'hours_heading', [ 'label' => esc_html__( 'Which times can be chosen', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before' ] );
			$this->add_control( 'time_min', [ 'label' => esc_html__( 'From', 'refraction' ), 'type' => Controls_Manager::TEXT, 'placeholder' => '08:00', 'description' => esc_html__( '24-hour time; empty: any time.', 'refraction' ) ] );
			$this->add_control( 'time_max', [ 'label' => esc_html__( 'Until', 'refraction' ), 'type' => Controls_Manager::TEXT, 'placeholder' => '20:00' ] );
			$this->add_control( 'time_step', [ 'label' => esc_html__( 'Minutes between choices', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0, 'max' => 240, 'placeholder' => '15', 'description' => esc_html__( 'For example 15 or 30. 0: any minute.', 'refraction' ) ] );
		}

		if ( $this->has( 'unit' ) ) {
			// Words beside the number and a price for each (0.154.0): "2 Full Bath", counted by Total amount and Itemization.
			$this->add_control( 'unit_heading', [ 'label' => esc_html__( 'Words and price', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
			$this->add_control( 'affix_text', [
				'label' => esc_html__( 'Words beside the number', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'placeholder' => esc_html__( 'Full Bath', 'refraction' ),
				'description' => esc_html__( 'Optional. Shown in the box next to the number (2 Full Bath), and with the answer in the summary and emails.', 'refraction' ),
				'dynamic' => [ 'active' => true ],
			] );
			$this->add_control( 'affix_side', [
				'label' => esc_html__( 'Side of the number', 'refraction' ),
				'type' => Controls_Manager::CHOOSE,
				'default' => 'right',
				'toggle' => false,
				'options' => [
					'left' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
					'right' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
				],
				'condition' => [ 'affix_text!' => '' ],
			] );
			// One price for each, or a price for each number (0.155.0): 1 Full Bath 0, 2 Full Bath 30, 3 Full Bath 50...
			$this->add_control( 'price_by', [
				'label' => esc_html__( 'Price', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'separator' => 'before',
				'options' => [
					'' => esc_html__( 'The same price for each one', 'refraction' ),
					'table' => esc_html__( 'A price for each number', 'refraction' ),
				],
			] );
			$this->add_control( 'unit_price', [
				'label' => esc_html__( 'Price for each', 'refraction' ),
				'type' => Controls_Manager::NUMBER,
				'min' => 0,
				'step' => 0.01,
				'placeholder' => '25',
				'description' => esc_html__( 'Optional. A Total amount that adds up prices counts the number times this (3 × 25 = 75); the Itemization shows it as a line. In a Total amount formula, {key} is still the number itself.', 'refraction' ),
				'dynamic' => [ 'active' => true ],
				'condition' => [ 'price_by' => '' ],
			] );
			$this->add_control( 'price_table', [
				'label' => esc_html__( 'Prices (number|price, one a line)', 'refraction' ),
				'type' => Controls_Manager::TEXTAREA,
				'rows' => 6,
				'placeholder' => "1|0\n2|30\n3|50\n4|70\n5|90",
				'description' => esc_html__( 'What the whole answer costs at each number: 2|30 means 2 costs 30 in all. A number between two rows costs the row below it; below the first row it costs nothing.', 'refraction' ),
				'condition' => [ 'price_by' => 'table' ],
				'dynamic' => [ 'active' => false ],
			] );
			$this->add_control( 'price_after', [
				'label' => esc_html__( 'Past the last row', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'step',
				'options' => [
					'step' => esc_html__( 'Keep adding the last step (90, 110, 130...)', 'refraction' ),
					'stay' => esc_html__( 'Stay at the last price', 'refraction' ),
				],
				'condition' => [ 'price_by' => 'table' ],
			] );
			$priced = [
				'relation' => 'or',
				'terms' => [
					[ 'terms' => [ [ 'name' => 'price_by', 'value' => '' ], [ 'name' => 'unit_price', 'operator' => '!==', 'value' => '' ] ] ],
					[ 'name' => 'price_by', 'value' => 'table' ],
				],
			];
			$this->add_control( 'unit_price_shown', [
				'label' => esc_html__( 'Show the price', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => 'yes',
				'description' => esc_html__( 'Beside the label: $25 each, or with a price for each number the price of the number picked now. Off: it is still counted, only not shown.', 'refraction' ),
				'conditions' => $priced,
			] );
			$this->register_currency_choice( [], $priced );
		}

		if ( $this->has( 'suggestions' ) ) {
			$this->add_control( 'suggestions', [
				'label' => esc_html__( 'Suggestions while typing', 'refraction' ),
				'type' => Controls_Manager::TEXTAREA,
				'rows' => 5,
				'description' => esc_html__( 'One per line (places, addresses...). Visitors can pick one or type their own. They come from this list only: no outside address service.', 'refraction' ),
			] );
		}

		$this->register_extra_controls();

		$this->add_control( 'field_description', [ 'label' => esc_html__( 'Description', 'refraction' ), 'type' => Controls_Manager::TEXT, 'label_block' => true, 'separator' => 'before', 'description' => esc_html__( 'Shown under the label.', 'refraction' ) ] );
		$this->add_control( 'field_help', [ 'label' => esc_html__( 'Help text', 'refraction' ), 'type' => Controls_Manager::TEXT, 'label_block' => true, 'description' => esc_html__( 'Shown under the field.', 'refraction' ) ] );

		$this->end_controls_section();

		if ( isset( Schema::LOOKS[ $this->field_type() ] ) ) {
			$this->register_layout_controls();
		}

		$tip = 'hidden' !== $this->field_type();

		if ( $this->is_choice() ) {
			// Choice details in a section of its own, with the field's Tool Tip inside (0.157.0).
			$this->register_choice_details_section();
		} elseif ( $tip ) {
			$this->register_tooltip_controls();
		}

		if ( $this->is_choice() ) {
			$this->register_choice_swaps();
		}

		$this->register_style_controls();

		if ( $tip || $this->is_choice() ) {
			$this->register_tooltip_style_controls();
		}

		$this->register_condition_controls();
		$this->register_record_controls( Schema::is_scalar_type( $this->field_type() ) || 'name' === $this->field_type(), in_array( $this->field_type(), [ 'select', 'radio' ], true ) );
	}

	/** More Content settings of one type (Total). */
	protected function register_extra_controls(): void {}

	/** Content (0.93.0): an icon in the box, a long text that grows, a phone pattern, the country's flag. */
	private function register_field_extra_controls(): void {
		$type = $this->field_type();

		if ( in_array( $type, Schema::ICON_TYPES, true ) ) {
			$descriptions = [
				'number' => esc_html__( 'Shown at the left of the box (not with the minus and plus buttons).', 'refraction' ),
				'country' => esc_html__( 'Shown while no country is chosen ("Select a country..."); then the country\'s flag takes its place when Show the flag is on.', 'refraction' ),
				'currency' => esc_html__( 'Shown at the left of the box, for example a currency icon.', 'refraction' ),
			];
			$icon = [
				'type' => Controls_Manager::ICONS,
				'skin' => 'inline',
				'label_block' => false,
				'exclude_inline_options' => [ 'svg' ],
			];
			$this->add_control( 'field_icon_heading', [ 'label' => esc_html__( 'In the box', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
			$this->add_control( 'field_icon', $icon + [
				'label' => 'name' === $type ? esc_html__( 'Icon in the First Name box', 'refraction' ) : esc_html__( 'Icon in the box', 'refraction' ),
				'separator' => 'before',
				'description' => $descriptions[ $type ] ?? esc_html__( 'Shown at the left of the box.', 'refraction' ),
			] );

			if ( 'name' === $type ) {
				$this->add_control( 'field_icon_last', $icon + [ 'label' => esc_html__( 'Icon in the Last Name box', 'refraction' ) ] );
			}
		}

		if ( 'currency' === $type ) {
			$this->add_control( 'currency_symbol', [
				'label' => esc_html__( 'Currency symbol beside the box', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'description' => esc_html__( 'The currency symbol next to the box (Currency below). Off: use an icon in the box instead, or nothing.', 'refraction' ),
			] );
			$this->register_currency_choice();
		}

		if ( in_array( $type, [ 'date', 'time', 'datetime' ], true ) ) {
			$this->add_control( 'date_picker', [
				'label' => 'time' === $type ? esc_html__( 'Clock picker', 'refraction' ) : esc_html__( 'Calendar picker', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => 'yes',
				'description' => esc_html__( 'The form\'s own calendar and clock, in its colors, with Clear and Today. Off: the browser\'s own picker.', 'refraction' ),
			] );
		}

		if ( 'phone' === $type ) {
			$this->add_control( 'phone_format', [
				'label' => esc_html__( 'Format while typing', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'options' => [
					'' => esc_html__( 'As typed', 'refraction' ),
					'national' => esc_html__( 'National: (555) 123-4567', 'refraction' ),
					'international' => esc_html__( 'International: +44 789 123 4567', 'refraction' ),
				],
				'description' => esc_html__( 'Brackets, spaces and dashes are added as the visitor types digits.', 'refraction' ),
			] );
			$this->add_control( 'phone_pattern', [
				'label' => esc_html__( 'Pattern', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'placeholder' => '(###) ###-####',
				'description' => esc_html__( '# is a digit; brackets, spaces, dashes, dots and a leading + are added. Empty: the format\'s own. A UK mobile: ##### ######.', 'refraction' ),
				'condition' => [ 'phone_format!' => '' ],
			] );
		}

	}

	/**
	 * Content > Layout (0.201.0) of Number, Dropdown, Time, Date and Country: how the field is answered (Show as), what
	 * that way needs, and where its label and its box sit.
	 */
	private function register_layout_controls(): void {
		$type = $this->field_type();
		$ways = [
			'number' => [
				'' => esc_html__( 'A box to type in', 'refraction' ),
				'buttons' => esc_html__( 'Buttons, one for each number', 'refraction' ),
				'slider' => esc_html__( 'Slider', 'refraction' ),
			],
			'select' => [
				'' => esc_html__( 'The browser\'s list', 'refraction' ),
				'search' => esc_html__( 'List with a search box', 'refraction' ),
				'buttons' => esc_html__( 'Buttons, one for each choice', 'refraction' ),
			],
			'time' => [
				'' => esc_html__( 'Clock', 'refraction' ),
				'list' => esc_html__( 'Dropdown of times', 'refraction' ),
				'buttons' => esc_html__( 'Buttons, one for each time', 'refraction' ),
			],
			'date' => [
				'' => esc_html__( 'Calendar', 'refraction' ),
				'strip' => esc_html__( 'Row of days', 'refraction' ),
				'parts' => esc_html__( 'Day, month and year lists', 'refraction' ),
			],
			'country' => [
				'' => esc_html__( 'List', 'refraction' ),
				'buttons' => esc_html__( 'Buttons, one for each country', 'refraction' ),
			],
		][ $type ];
		$notes = [
			'number' => esc_html__( 'Buttons go from Lowest to Highest (1 to 10 when empty, 40 at the most); the slider too (0 to 100 when empty).', 'refraction' ),
			'time' => esc_html__( 'The list and the buttons go From, Until and by the Minutes between choices (30 when empty).', 'refraction' ),
			'country' => esc_html__( 'Buttons need Only these countries below; without it the list is shown.', 'refraction' ),
		];

		$this->start_controls_section( 'section_layout', [ 'label' => esc_html__( 'Layout', 'refraction' ) ] );
		$this->add_control( 'field_look', [
			'label' => esc_html__( 'Show as', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => $ways,
			'description' => $notes[ $type ] ?? '',
		] + ( 'date' === $type ? [ 'condition' => [ 'calendar' => 'single' ] ] : [] ) );

		if ( 'number' === $type ) {
			$this->add_control( 'stepper', [ 'label' => esc_html__( 'Minus and plus buttons', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'description' => esc_html__( 'For counts such as passengers or suitcases (whole numbers).', 'refraction' ), 'condition' => [ 'field_look' => '' ] ] );
			$this->add_control( 'stepper_look', [
				'label' => esc_html__( 'Buttons look', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'options' => [
					'' => esc_html__( 'In the box', 'refraction' ),
					'boxed' => esc_html__( 'Grey buttons, full width', 'refraction' ),
					'right' => esc_html__( 'Both at the right', 'refraction' ),
					'arrows' => esc_html__( 'Small arrows at the right', 'refraction' ),
					'split' => esc_html__( 'Separate buttons', 'refraction' ),
					'round' => esc_html__( 'Round buttons', 'refraction' ),
					'pill' => esc_html__( 'Rounded pill', 'refraction' ),
					'line' => esc_html__( 'Line under the number', 'refraction' ),
				],
				'description' => esc_html__( 'Style > Input rounds the box; Style > Minus and plus buttons changes the buttons and the box around them.', 'refraction' ),
				'condition' => [ 'field_look' => '', 'stepper' => 'yes' ],
			] );
			$this->add_control( 'number_jump', [
				'label' => esc_html__( 'Jump between numbers', 'refraction' ),
				'type' => Controls_Manager::NUMBER,
				'min' => 0,
				'step' => 0.1,
				'placeholder' => '1',
				'description' => esc_html__( 'For example 5: 0, 5, 10, 15.', 'refraction' ),
				'conditions' => [ 'relation' => 'or', 'terms' => [ [ 'name' => 'field_look', 'operator' => '!==', 'value' => '' ], [ 'name' => 'stepper', 'value' => 'yes' ] ] ],
			] );
			$this->add_control( 'slide_value', [
				'label' => esc_html__( 'Number', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'options' => [
					'' => esc_html__( 'At the right', 'refraction' ),
					'left' => esc_html__( 'At the left', 'refraction' ),
					'top' => esc_html__( 'Above', 'refraction' ),
					'bottom' => esc_html__( 'Below', 'refraction' ),
				],
				'selectors_dictionary' => [
					'left' => '--rfb-sl-num: left; --rfb-sl-row: 1; --rfb-sl-col: 1; --rfb-sl-bar: 2; --rfb-sl-cols: auto minmax(0, 1fr);',
					'top' => '--rfb-sl-num: left; --rfb-sl-row: 1; --rfb-sl-col: 1; --rfb-sl-bar-row: 2; --rfb-sl-ends: 3; --rfb-sl-cols: minmax(0, 1fr);',
					'bottom' => '--rfb-sl-num: left; --rfb-sl-row: 3; --rfb-sl-col: 1; --rfb-sl-cols: minmax(0, 1fr);',
				],
				'selectors' => [ '{{WRAPPER}}' => '{{VALUE}}' ],
				'condition' => [ 'field_look' => 'slider' ],
			] );
			$this->add_control( 'slide_ends', [ 'label' => esc_html__( 'Show the lowest and highest', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'condition' => [ 'field_look' => 'slider' ] ] );
		}

		if ( 'time' === $type ) {
			$this->add_control( 'clock12', [ 'label' => esc_html__( '12-hour clock (6:00 pm)', 'refraction' ), 'type' => Controls_Manager::SWITCHER ] );
			$this->add_control( 'group_times', [ 'label' => esc_html__( 'Morning, Afternoon, Evening', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'description' => esc_html__( 'The times under these three headings.', 'refraction' ), 'condition' => [ 'field_look!' => '' ] ] );
		}

		if ( 'date' === $type ) {
			// A stay, a flight or several days always has its calendar, whatever Show as was before.
			$drawn = [ 'relation' => 'or', 'terms' => [ [ 'name' => 'field_look', 'value' => '' ], [ 'name' => 'calendar', 'operator' => '!==', 'value' => 'single' ] ] ];
			$calendar = [ 'condition' => [ 'date_picker' => 'yes' ], 'conditions' => $drawn ];
			$one = [ 'calendar' => 'single' ];
			$this->add_control( 'inline', [ 'label' => esc_html__( 'Calendar on the page', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'description' => esc_html__( 'Always open under the box, instead of opening when the box is clicked.', 'refraction' ) ] + $calendar );
			$this->add_control( 'cal_full', [
				'label' => esc_html__( 'As wide as the field', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'return_value' => 'full',
				'prefix_class' => 'rfb-cal-',
				'condition' => [ 'date_picker' => 'yes', 'inline' => 'yes' ],
				'conditions' => $drawn,
			] );
			$this->add_control( 'cal_months', [
				'label' => esc_html__( 'Months side by side', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'options' => [ '' => esc_html__( 'Automatic', 'refraction' ), '1' => '1', '2' => '2', '3' => '3' ],
				'description' => esc_html__( 'Automatic: two for a stay or a flight, one for the others. Where they do not fit, as on phones, one is shown.', 'refraction' ),
			] + $calendar );
			$this->add_control( 'cal_monday', [ 'label' => esc_html__( 'Weeks start on Monday', 'refraction' ), 'type' => Controls_Manager::SWITCHER ] + $calendar );
			$this->add_control( 'strip_days', [ 'label' => esc_html__( 'How many days', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 3, 'max' => 60, 'placeholder' => '14', 'description' => esc_html__( 'From the first day that can be chosen. Days that can not be booked are greyed out.', 'refraction' ), 'condition' => $one + [ 'field_look' => 'strip' ] ] );
			$this->add_control( 'parts_order', [
				'label' => esc_html__( 'Order', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'dmy',
				'options' => [
					'dmy' => esc_html__( 'Day, month, year', 'refraction' ),
					'mdy' => esc_html__( 'Month, day, year', 'refraction' ),
					'ymd' => esc_html__( 'Year, month, day', 'refraction' ),
				],
				'condition' => $one + [ 'field_look' => 'parts' ],
			] );
			$year = (int) gmdate( 'Y' );
			$this->add_control( 'year_from', [ 'label' => esc_html__( 'First year', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 1800, 'max' => 2200, 'placeholder' => (string) ( $year - 100 ), 'condition' => $one + [ 'field_look' => 'parts' ] ] );
			$this->add_control( 'year_to', [ 'label' => esc_html__( 'Last year', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 1800, 'max' => 2200, 'placeholder' => (string) ( $year + 5 ), 'condition' => $one + [ 'field_look' => 'parts' ] ] );
		}

		if ( 'country' === $type ) {
			$this->add_control( 'country_flag', [
				'label' => esc_html__( 'Show the flag', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => 'yes',
				'description' => esc_html__( 'The chosen country\'s flag at the left of the box, and one beside each country in the list.', 'refraction' ),
			] );
			$countries = [ 'type' => Controls_Manager::SELECT2, 'multiple' => true, 'label_block' => true, 'options' => Countries::all() ];
			$this->add_control( 'country_only', $countries + [ 'label' => esc_html__( 'Only these countries', 'refraction' ), 'description' => esc_html__( 'Empty: all countries.', 'refraction' ) ] );
			$this->add_control( 'country_first', $countries + [ 'label' => esc_html__( 'Shown first', 'refraction' ), 'description' => esc_html__( 'At the top of the list, for example the countries most visitors come from.', 'refraction' ) ] );
		}

		$buttons = 'date' === $type ? [ 'strip', 'parts' ] : [ 'buttons' ];

		if ( 'date' !== $type ) {
			$this->add_responsive_control( 'pick_columns', [
				'label' => esc_html__( 'Buttons in a row', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'options' => [ '' => esc_html__( 'As many as fit', 'refraction' ) ] + array_combine( range( 1, 10 ), array_map( 'strval', range( 1, 10 ) ) ),
				'selectors' => [ '{{WRAPPER}}' => '--rfb-pk-cols: repeat({{VALUE}}, minmax(0, 1fr)); --rfb-pk-d: grid;' ],
				'condition' => [ 'field_look' => 'buttons' ],
			] );
		}

		$this->add_responsive_control( 'pick_gap', [
			'label' => 'date' === $type ? esc_html__( 'Space between', 'refraction' ) : esc_html__( 'Space between the buttons', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-pk-gap: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'field_look' => $buttons ],
		] );

		$this->add_control( 'layout_label_heading', [ 'label' => esc_html__( 'Label', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category', 'condition' => [ 'hide_label' => '' ] ] );
		$this->add_responsive_control( 'label_place', [
			'label' => esc_html__( 'Position', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'The form\'s', 'refraction' ),
				'top' => esc_html__( 'Above the box', 'refraction' ),
				'left' => esc_html__( 'At the left', 'refraction' ),
				'right' => esc_html__( 'At the right', 'refraction' ),
			],
			// Classes, not a phone default: a field nobody touched keeps the form's own label layout everywhere.
			'prefix_class' => 'rfb-lp%s-',
			'description' => esc_html__( 'On phones a label at the side goes above the box, unless the phone has its own choice.', 'refraction' ),
			'condition' => [ 'hide_label' => '' ],
		] );
		$beside = [ 'hide_label' => '', 'label_place' => [ 'left', 'right' ] ];
		$this->add_responsive_control( 'label_width', [
			'label' => esc_html__( 'Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%', 'px' ],
			'default' => [ 'unit' => '%' ],
			'range' => [ '%' => [ 'min' => 10, 'max' => 80 ], 'px' => [ 'min' => 60, 'max' => 500 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-lp-w: {{SIZE}}{{UNIT}};' ],
			'condition' => $beside,
		] );
		$this->add_responsive_control( 'label_gap', [
			'label' => esc_html__( 'Space to the box', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-lp-gap: {{SIZE}}{{UNIT}};' ],
			'condition' => $beside,
		] );
		$this->add_control( 'label_middle', [
			'label' => esc_html__( 'In the middle of the height', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'selectors' => [ '{{WRAPPER}}' => '--rfb-lp-align: center; --rfb-lp-top: 0;' ],
			'condition' => $beside,
		] );

		$this->add_control( 'layout_box_heading', [ 'label' => esc_html__( 'Box', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_responsive_control( 'box_width', [
			'label' => esc_html__( 'Widest', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%' ],
			'range' => [ 'px' => [ 'min' => 80, 'max' => 1000 ], '%' => [ 'min' => 10, 'max' => 100 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-box-w: {{SIZE}}{{UNIT}};' ],
			'description' => esc_html__( 'Empty: as wide as the field.', 'refraction' ),
		] );
		$sides = [
			'left' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
			'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
			'right' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
		];
		$this->add_responsive_control( 'box_side', [
			'label' => esc_html__( 'Side', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => $sides,
			'selectors_dictionary' => [
				'left' => '--rfb-box-ml: 0; --rfb-box-mr: auto; --rfb-box-jc: flex-start;',
				'center' => '--rfb-box-ml: auto; --rfb-box-mr: auto; --rfb-box-jc: center;',
				'right' => '--rfb-box-ml: auto; --rfb-box-mr: 0; --rfb-box-jc: flex-end;',
			],
			'selectors' => [ '{{WRAPPER}}' => '{{VALUE}}' ],
			'description' => esc_html__( 'Where the box or the buttons sit when they are narrower than the field.', 'refraction' ),
		] );
		$this->add_responsive_control( 'box_text', [
			'label' => esc_html__( 'Text in the box', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'left' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-text-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-text-align-center' ],
				'right' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-text-align-right' ],
			],
			'selectors_dictionary' => [ 'left' => 'text-align: left; justify-content: flex-start;', 'center' => 'text-align: center; justify-content: center;', 'right' => 'text-align: right; justify-content: flex-end;' ],
			'selectors' => [ '{{WRAPPER}} .rfb-lay .rfb-input, {{WRAPPER}} .rfb-pick-btn.rfb-pick-btn' => '{{VALUE}}' ],
			'condition' => [ 'field_look!' => [ 'slider', 'strip' ] ],
		] );
		$this->end_controls_section();
	}

	/** Style (0.201.0): the buttons or days of Show as, and the slider. Each setting is a variable the styles read. */
	private function register_look_style(): void {
		$type = $this->field_type();
		$own = 'date' === $type ? 'strip' : 'buttons';
		$button = '{{WRAPPER}} button.rfb-pick-btn.rfb-pick-btn.rfb-pick-btn';
		$this->start_controls_section( 'section_style_pick', [
			'label' => 'date' === $type ? esc_html__( 'Days', 'refraction' ) : esc_html__( 'Buttons', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'condition' => [ 'field_look' => $own ],
		] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'pick_typography', 'selector' => $button ] );
		$this->add_responsive_control( 'pick_height', [ 'label' => esc_html__( 'Height', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 24, 'max' => 160 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-pk-h: {{SIZE}}{{UNIT}};' ] ] );
		$this->add_responsive_control( 'pick_width', [ 'label' => esc_html__( 'Narrowest', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 24, 'max' => 300 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-pk-w: {{SIZE}}{{UNIT}};' ] ] );
		$this->add_responsive_control( 'pick_padding', [ 'label' => esc_html__( 'Padding', 'refraction' ), 'type' => Controls_Manager::DIMENSIONS, 'size_units' => [ 'px', 'em' ], 'selectors' => [ $button => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ] ] );
		$this->add_responsive_control( 'pick_radius', [ 'label' => esc_html__( 'Border radius', 'refraction' ), 'type' => Controls_Manager::DIMENSIONS, 'size_units' => [ 'px', '%' ], 'selectors' => [ $button => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ] ] );
		$this->add_control( 'pick_border', [ 'label' => esc_html__( 'Border width', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 8 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-pk-bw: {{SIZE}}px;' ] ] );
		$this->start_controls_tabs( 'pick_states' );

		foreach ( [ '' => esc_html__( 'Normal', 'refraction' ), 'hover' => esc_html__( 'Hover', 'refraction' ), 'on' => esc_html__( 'Chosen', 'refraction' ) ] as $state => $title ) {
			$end = '' === $state ? '' : '_' . $state;
			$var = '--rfb-pk-' . ( '' === $state ? '' : $state . '-' );
			$this->start_controls_tab( 'pick_tab' . $end, [ 'label' => $title ] );
			$this->add_control( 'pick_color' . $end, [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}}' => $var . 'color: {{VALUE}};' ] ] );
			$this->add_control( 'pick_bg' . $end, [ 'label' => esc_html__( 'Background color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}}' => $var . 'bg: {{VALUE}};' ] ] );
			$this->add_control( 'pick_line' . $end, [ 'label' => esc_html__( 'Border color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}}' => $var . 'line: {{VALUE}};' ] ] );
			$this->end_controls_tab();
		}

		$this->end_controls_tabs();
		$this->end_controls_section();

		if ( 'number' !== $type ) {
			return;
		}

		$this->start_controls_section( 'section_style_slide', [ 'label' => esc_html__( 'Slider', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE, 'condition' => [ 'field_look' => 'slider' ] ] );
		$this->add_control( 'slide_fill', [ 'label' => esc_html__( 'Bar color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}}' => '--rfb-sl-fill: {{VALUE}};' ] ] );
		$this->add_control( 'slide_track', [ 'label' => esc_html__( 'Rest of the bar', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}}' => '--rfb-sl-track: {{VALUE}};' ] ] );
		$this->add_control( 'slide_knob', [ 'label' => esc_html__( 'Handle color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}}' => '--rfb-sl-knob: {{VALUE}};' ] ] );
		$this->add_responsive_control( 'slide_height', [ 'label' => esc_html__( 'Bar height', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 2, 'max' => 30 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-sl-h: {{SIZE}}px;' ] ] );
		$this->add_responsive_control( 'slide_size', [ 'label' => esc_html__( 'Handle size', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 12, 'max' => 48 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-sl-s: {{SIZE}}px;' ] ] );
		$this->add_control( 'slide_color', [ 'label' => esc_html__( 'Number color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'separator' => 'before', 'selectors' => [ '{{WRAPPER}} .rfb-slide-value' => 'color: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'slide_typography', 'selector' => '{{WRAPPER}} .rfb-slide-value' ] );
		$this->end_controls_section();
	}

	/**
	 * Content (0.122.0): the currency this field's amounts are written in. "The form's" follows Form settings > Currency;
	 * any other choice is this field's own symbol (the form's position and separators stay).
	 */
	protected function register_currency_choice( array $condition = [], array $conditions = [] ): void {
		$when = $conditions ? [ 'conditions' => $conditions ] : [];

		$this->add_control( 'currency_choice', [
			'label' => esc_html__( 'Currency', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [ '' => esc_html__( 'The form\'s (Form settings > Currency)', 'refraction' ) ] + Money::symbols() + [ 'custom' => esc_html__( 'Other symbol', 'refraction' ) ],
			'condition' => $condition,
		] + $when );
		$this->add_control( 'currency_custom', [
			'label' => esc_html__( 'Symbol', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => 'CHF',
			'condition' => $condition + [ 'currency_choice' => 'custom' ],
		] + $when );
	}

	/** The symbol chosen on the field, '' for the form's own. */
	protected function own_currency(): string {
		$s = $this->get_settings_for_display();
		$choice = (string) ( $s['currency_choice'] ?? '' );

		return 'custom' === $choice ? (string) ( $s['currency_custom'] ?? '' ) : ( isset( Money::symbols()[ $choice ] ) ? $choice : '' );
	}

	/** Dates and times also load the calendar (flatpickr), in the editor's preview too. */
	public function get_script_depends(): array {
		return in_array( $this->field_type(), [ 'date', 'time', 'datetime' ], true ) ? [ 'flatpickr', 'refraction-form-builder-front' ] : [ 'refraction-form-builder-front' ];
	}

	public function get_style_depends(): array {
		return in_array( $this->field_type(), [ 'date', 'time', 'datetime' ], true ) ? [ 'flatpickr', 'refraction-form-builder-front' ] : [ 'refraction-form-builder-front' ];
	}

	/** Content (0.96.0): what a date books (one day, a stay, a flight, several days), no past days, dates that can not be booked. */
	private function register_booking_controls(): void {
		$date = 'date' === $this->field_type();

		if ( $date ) {
			$this->add_control( 'booking_heading', [ 'label' => esc_html__( 'Booking calendar', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
			$this->add_control( 'calendar', [
				'label' => esc_html__( 'Calendar type', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'single',
				'options' => [
					'single' => esc_html__( 'One day', 'refraction' ),
					'range' => esc_html__( 'A stay: check-in to check-out', 'refraction' ),
					'flight' => esc_html__( 'A flight: departure and return (or one way)', 'refraction' ),
					'multiple' => esc_html__( 'Several days', 'refraction' ),
				],
				'description' => esc_html__( 'A stay counts its nights in a Total ({field} * price per night); several days count how many.', 'refraction' ),
			] );
			$this->add_control( 'min_nights', [ 'label' => esc_html__( 'Fewest nights', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0, 'max' => 365, 'placeholder' => '1', 'condition' => [ 'calendar' => 'range' ] ] );
			$this->add_control( 'max_nights', [ 'label' => esc_html__( 'Most nights', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0, 'max' => 365, 'description' => esc_html__( '0: no limit.', 'refraction' ), 'condition' => [ 'calendar' => 'range' ] ] );
			$this->add_control( 'max_picks', [ 'label' => esc_html__( 'Most days', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0, 'max' => 60, 'description' => esc_html__( '0: no limit.', 'refraction' ), 'condition' => [ 'calendar' => 'multiple' ] ] );
		}

		$this->add_control( 'no_past', [
			'label' => esc_html__( 'No past days', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Today is the earliest day. Notice needed (hours) can push it later.', 'refraction' ),
		] );
		$this->add_control( 'unavailable', [
			'label' => esc_html__( 'Dates that can not be booked', 'refraction' ),
			'type' => Controls_Manager::TEXTAREA,
			'rows' => 4,
			'placeholder' => "2026-12-25
2026-12-31..2027-01-02",
			'description' => esc_html__( 'One per line: a day, or a stretch of days (from..to). Holidays, fully booked days.', 'refraction' ),
		] );
	}

	/** A Choice field (one or many): it has looks, and its options can have an icon, a line of text and a badge. */
	protected function is_choice(): bool {
		return $this->has( 'options' ) && in_array( $this->field_type(), [ 'radio', 'checkbox' ], true );
	}

	/** Content: how the choices look (0.92.0), and each choice's icon, text and badge. */
	private function register_choice_look_controls(): void {
		$this->add_control( 'choice_look', [
			'label' => esc_html__( 'Look', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'list',
			'separator' => 'before',
			'options' => [
				'list' => esc_html__( 'List', 'refraction' ),
				'segmented' => esc_html__( 'Segmented bar', 'refraction' ),
				'pill' => esc_html__( 'Pill switch', 'refraction' ),
				'tiles' => esc_html__( 'Icon tiles', 'refraction' ),
				'cards' => esc_html__( 'Cards with text', 'refraction' ),
				'images' => esc_html__( 'Image cards', 'refraction' ),
			],
			'description' => esc_html__( 'Segmented bar and Pill switch suit two to four short choices (Weekly / Monthly). Tiles show each choice\'s icon above its name; Cards show its line of text below; Image cards show its picture (Choice details).', 'refraction' ),
		] );
		$this->add_control( 'choice_full', [
			'label' => esc_html__( 'Full width', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'condition' => [ 'choice_look' => [ 'segmented', 'pill' ] ],
		] );
		$this->add_control( 'choice_columns', [
			'label' => esc_html__( 'Columns', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 6,
			'default' => 0,
			'description' => esc_html__( '0: as many as fit.', 'refraction' ),
			'condition' => [ 'choice_look' => [ 'tiles', 'cards', 'images' ] ],
		] );

		// The checkbox square or radio circle (0.154.0; was Style > Hide the radio beside the name, image cards only). The
		// picked choice still shows: by its border and colors, or in a list by its color and weight. Tiles have only a dot
		// (Style > Choices > Hide the mark).
		$this->add_control( 'ch_name_radio_hide', [
			'label' => esc_html__( 'Hide the checkbox or radio circle', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'selectors' => [
				'{{WRAPPER}} .rfb-look-images .rfb-opt-label::before, {{WRAPPER}} .rfb-look-cards .rfb-check::before' => 'display: none;',
				'{{WRAPPER}} .rfb-look-cards .rfb-check' => 'grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "label icon" "text icon";',
				'{{WRAPPER}} .rfb-look-cards .rfb-check.is-arranged' => 'padding-inline-start: 18px;',
				'{{WRAPPER}} .rfb-field:not([class*="rfb-look-"]) .rfb-check > input' => 'position: absolute; width: 1px; height: 1px; margin: 0; opacity: 0; pointer-events: none;',
				'{{WRAPPER}} .rfb-field:not([class*="rfb-look-"]) .rfb-check:has(> input:checked)' => 'color: var(--rfb-ch-on-color, var(--rfb-primary)); font-weight: 700;',
				'{{WRAPPER}} .rfb-field:not([class*="rfb-look-"]) .rfb-check:has(> input:focus-visible)' => 'outline: 2px solid var(--rfb-focus, var(--rfb-primary)); outline-offset: 2px;',
			],
			'description' => esc_html__( 'The picked choice still shows by its border and colors (in a list, by its color and bold name).', 'refraction' ),
			'condition' => [ 'choice_look' => [ 'list', 'cards', 'images' ] ],
		] );

		$this->register_arrange_controls();
	}

	/**
	 * Content > Choice details (0.157.0, its own section; was inside the field's first section): each choice's picture,
	 * icon, text, badge, price, number field and tooltip, Show the prices and the currency, and the field's own Tool Tip
	 * (was a section of its own). The settings keep their names, so saved values stay.
	 */
	private function register_choice_details_section(): void {
		$this->start_controls_section( 'section_choice_details', [ 'label' => esc_html__( 'Choice details', 'refraction' ) ] );
		// Each row's parts follow the Look ("@choice_look" is the widget's own Look, see controls/base.js).
		$details = new Repeater();
		$details->add_control( 'choice', [
			'label' => esc_html__( 'Choice', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => esc_html__( 'By order', 'refraction' ),
			'description' => esc_html__( 'Its label or value from Choices. Empty: the rows follow the order of the choices (the first row is the first choice).', 'refraction' ),
			'dynamic' => [ 'active' => true ],
		] );
		$details->add_control( 'image', [
			'label' => esc_html__( 'Picture', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'dynamic' => [ 'active' => true ],
			'condition' => [ '@choice_look' => 'images' ],
		] );
		$details->add_control( 'icon', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'skin' => 'inline',
			'label_block' => false,
			'exclude_inline_options' => [ 'svg' ],
			'description' => esc_html__( 'Image cards show it when the choice has no picture.', 'refraction' ),
			'condition' => [ '@choice_look' => [ 'segmented', 'pill', 'tiles', 'cards', 'images' ] ],
		] );
		$details->add_control( 'text', [
			'label' => esc_html__( 'Line of text', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => esc_html__( 'Unlimited projects', 'refraction' ),
			'condition' => [ '@choice_look' => [ 'tiles', 'cards', 'images' ] ],
			'dynamic' => [ 'active' => true ],
		] );
		$details->add_control( 'badge', [ 'label' => esc_html__( 'Badge', 'refraction' ), 'type' => Controls_Manager::TEXT, 'placeholder' => esc_html__( 'Save 28%', 'refraction' ), 'dynamic' => [ 'active' => true ], 'condition' => [ '@choice_look!' => 'list' ] ] );
		$details->add_control( 'price', [
			'label' => esc_html__( 'Price', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'step' => 0.01,
			'placeholder' => '55',
			'description' => esc_html__( 'What this choice costs. A Total amount adds up the prices of the picked choices (Total amount > Works out).', 'refraction' ),
			'dynamic' => [ 'active' => true ],
		] );
		// A number field on the choice (0.153.0): how many of it, each counted in the totals and the Itemization.
		if ( 'checkbox' === $this->field_type() ) {
			$details->add_control( 'qty', [
				'label' => esc_html__( 'Number field (how many)', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'description' => esc_html__( 'Minus and plus buttons on the choice. More than 0 picks it; the price counts once for each.', 'refraction' ),
			] );
			$details->add_control( 'qty_max', [ 'label' => esc_html__( 'Highest number', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 1, 'max' => 999, 'default' => 10, 'condition' => [ 'qty' => 'yes' ] ] );
			// A price for each number of the choice (0.157.0): 1 set 10, 2 sets 18, 3 sets 25... in place of price x count.
			$details->add_control( 'qty_price_by', [
				'label' => esc_html__( 'Price of the number', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'options' => [
					'' => esc_html__( 'The Price for each one', 'refraction' ),
					'table' => esc_html__( 'A price for each number', 'refraction' ),
				],
				'condition' => [ 'qty' => 'yes' ],
			] );
			$details->add_control( 'qty_prices', [
				'label' => esc_html__( 'Prices (number|price, one a line)', 'refraction' ),
				'type' => Controls_Manager::TEXTAREA,
				'rows' => 5,
				'placeholder' => "1|10\n2|18\n3|25",
				'description' => esc_html__( 'What this choice costs in all at each number: 2|18 means 2 cost 18. A number between two rows costs the row below it. Price above is still shown beside the name.', 'refraction' ),
				'condition' => [ 'qty' => 'yes', 'qty_price_by' => 'table' ],
			] );
			$details->add_control( 'qty_after', [
				'label' => esc_html__( 'Past the last row', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'step',
				'options' => [
					'step' => esc_html__( 'Keep adding the last step', 'refraction' ),
					'stay' => esc_html__( 'Stay at the last price', 'refraction' ),
				],
				'condition' => [ 'qty' => 'yes', 'qty_price_by' => 'table' ],
			] );
		}
		$details->add_control( 'tip', [
			'label' => esc_html__( 'Tooltip', 'refraction' ),
			'type' => Controls_Manager::TEXTAREA,
			'rows' => 3,
			'placeholder' => esc_html__( 'Add $30. Does not include other extras.', 'refraction' ),
			'description' => esc_html__( 'Shown from an i on the choice (Style > Tool Tip). A blank line starts another paragraph.', 'refraction' ),
			'separator' => 'before',
			'dynamic' => [ 'active' => true ],
		] );
		// The choice's tooltip settings, in its own row (0.158.0): no scrolling to the field's Tool Tip below the list.
		$has_tip = [ 'tip!' => '' ];
		$details->add_control( 'opt_tip_trigger', [
			'label' => esc_html__( 'Tooltip trigger text', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => esc_html__( 'Optional', 'refraction' ),
			'description' => esc_html__( 'Shown in place of the icon.', 'refraction' ),
			'condition' => $has_tip,
		] );
		$details->add_control( 'opt_tip_icon', [
			'label' => esc_html__( 'Trigger icon', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'default' => 'info',
			'toggle' => false,
			'options' => [
				'none' => [ 'title' => esc_html__( 'None', 'refraction' ), 'icon' => 'rficon-ban' ],
				'custom' => [ 'title' => esc_html__( 'Choose an icon', 'refraction' ), 'icon' => 'rficon-upload' ],
				'info' => [ 'title' => esc_html__( 'Info', 'refraction' ), 'icon' => 'rficon-info-circle' ],
			],
			'condition' => $has_tip,
		] );
		$details->add_control( 'opt_tip_icon_custom', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'skin' => 'inline',
			'label_block' => false,
			'exclude_inline_options' => [ 'svg' ],
			'condition' => $has_tip + [ 'opt_tip_icon' => 'custom' ],
		] );
		$details->add_control( 'opt_tip_position', [
			'label' => esc_html__( 'Tooltip position', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'auto',
			'options' => [
				'auto' => esc_html__( 'Auto', 'refraction' ),
				'top' => esc_html__( 'Above', 'refraction' ),
				'bottom' => esc_html__( 'Below', 'refraction' ),
				'left' => esc_html__( 'Left', 'refraction' ),
				'right' => esc_html__( 'Right', 'refraction' ),
			],
			'condition' => $has_tip,
		] );
		$details->add_control( 'opt_tip_on', [
			'label' => esc_html__( 'Opens from', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'As the field\'s Tool Tip', 'refraction' ),
				'trigger' => esc_html__( 'The icon or words', 'refraction' ),
				'box' => esc_html__( 'The whole choice box', 'refraction' ),
			],
			'condition' => $has_tip,
		] );
		$details->add_control( 'opt_tip_open', [
			'label' => esc_html__( 'Opens on', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'As the field\'s Tool Tip', 'refraction' ),
				'hover' => esc_html__( 'Hover (a tap on phones)', 'refraction' ),
				'click' => esc_html__( 'Click or tap', 'refraction' ),
			],
			'condition' => $has_tip,
		] );
		// Not available when (0.124.0): the choice is greyed and can not be picked while another answer matches.
		$details->add_control( 'off_field', [
			'label' => esc_html__( 'Not available when field (key)', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => 'passengers',
			'separator' => 'before',
			'description' => esc_html__( 'For example passengers is greater than 4: the car is greyed and can not be picked.', 'refraction' ),
		] );
		$details->add_control( 'off_op', [ 'label' => esc_html__( 'Condition', 'refraction' ), 'type' => Controls_Manager::SELECT, 'default' => 'greater', 'options' => Conditions::operators(), 'condition' => [ 'off_field!' => '' ] ] );
		$details->add_control( 'off_value', [ 'label' => esc_html__( 'Value', 'refraction' ), 'type' => Controls_Manager::TEXT, 'condition' => [ 'off_field!' => '', 'off_op!' => [ 'empty', 'not_empty' ] ] ] );
		$details->add_control( 'off_text', [ 'label' => esc_html__( 'Text while not available', 'refraction' ), 'type' => Controls_Manager::TEXT, 'placeholder' => esc_html__( 'Too small', 'refraction' ), 'condition' => [ 'off_field!' => '' ], 'dynamic' => [ 'active' => true ] ] );
		$this->add_control( 'option_extras', [
			'label' => esc_html__( 'Choice details', 'refraction' ),
			'type' => Controls_Manager::REPEATER,
			'fields' => $details->get_controls(),
			'default' => [],
			'prevent_empty' => false,
			'title_field' => '{{{ ( choice || text || badge || "' . esc_js( __( 'Next choice', 'refraction' ) ) . '" ) + ( "" !== String( price || "" ) ? " (" + price + ")" : "" ) }}}',
			'description' => esc_html__( 'Each choice\'s price, and what this Look shows with it. Add one row per choice, in the same order.', 'refraction' ),
		] );
		$this->add_control( 'choice_prices', [
			'label' => esc_html__( 'Show the prices', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Each choice\'s price beside its name, in the field\'s currency.', 'refraction' ),
		] );
		$this->register_currency_choice( [ 'choice_prices' => 'yes' ] );
		$this->register_tooltip_controls( false );
		$this->end_controls_section();
	}

	/**
	 * Content (0.154.0): where each part of a tile, card or image card sits, on a grid of nine places (top left ...
	 * bottom right), or hidden. The places are the same on every screen.
	 */
	private function register_arrange_controls(): void {
		$looks = [ 'choice_look' => [ 'tiles', 'cards', 'images' ] ];
		$this->add_control( 'choice_arrange', [
			'label' => esc_html__( 'Place the parts yourself', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'separator' => 'before',
			'description' => esc_html__( 'Put the name, picture or icon, price, line of text, badge and number field where you like on each choice: top, middle or bottom, left, center or right.', 'refraction' ),
			'condition' => $looks,
		] );
		$places = [];

		foreach ( [ 'top' => esc_html__( 'Top', 'refraction' ), 'middle' => esc_html__( 'Middle', 'refraction' ), 'bottom' => esc_html__( 'Bottom', 'refraction' ) ] as $row => $row_name ) {
			foreach ( [ 'left' => esc_html__( 'left', 'refraction' ), 'center' => esc_html__( 'center', 'refraction' ), 'right' => esc_html__( 'right', 'refraction' ) ] as $col => $col_name ) {
				$places[ $row . '-' . $col ] = $row_name . ' ' . $col_name;
			}
		}

		$places['hidden'] = esc_html__( 'Hidden', 'refraction' );
		$parts = [
			'media' => esc_html__( 'Picture or icon', 'refraction' ),
			'name' => esc_html__( 'Name', 'refraction' ),
			'price' => esc_html__( 'Price', 'refraction' ),
			'text' => esc_html__( 'Line of text', 'refraction' ),
			'badge' => esc_html__( 'Badge', 'refraction' ),
		];

		if ( 'checkbox' === $this->field_type() ) {
			$parts['qty'] = esc_html__( 'Number field', 'refraction' );
		}

		foreach ( $parts as $part => $label ) {
			$this->add_control( 'arrange_' . $part, [
				'label' => $label,
				'type' => Controls_Manager::SELECT,
				'default' => Schema::ARRANGE_DEFAULTS[ $part ],
				'options' => 'badge' === $part ? [ 'edge' => esc_html__( 'On the top edge', 'refraction' ) ] + $places : $places,
				'description' => 'name' === $part ? esc_html__( 'Hidden names are still read out by screen readers.', 'refraction' ) : '',
				'condition' => $looks + [ 'choice_arrange' => 'yes' ],
			] );
		}

		if ( 'checkbox' === $this->field_type() ) {
			// Number field outside the box (0.156.0): − 0 + under the tile or card instead of in it.
			$this->add_control( 'qty_outside', [
				'label' => esc_html__( 'Number field outside the box', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'description' => esc_html__( 'For choices with a Number field (Choice details): the − 0 + sits under the choice instead of inside it.', 'refraction' ),
				'selectors' => [
					// Style > Number field's Height and Widest reach it here too (0.159.0); narrower than the choice, it is centred.
					'{{WRAPPER}} .rfb-check.has-qty' => 'margin-bottom: calc(var(--rfb-qty-h, var(--rfb-qty-out-h, 36px)) + var(--rfb-qty-out-gap, 8px));',
					'{{WRAPPER}} .rfb-check.has-qty .rfb-opt-qty' => 'position: absolute; top: calc(100% + 1.5px + var(--rfb-qty-out-gap, 8px)); left: 0; right: 0; width: auto; max-width: var(--rfb-qty-max, none); height: var(--rfb-qty-h, var(--rfb-qty-out-h, 36px)); min-height: 0; margin: 0 auto;',
				],
				'separator' => 'before',
				'condition' => $looks,
			] );
		}
	}

	/**
	 * Content (0.153.0): a price for each Dropdown choice, counted by Total amount and Itemization, shown beside the
	 * choice's name or not.
	 */
	private function register_dropdown_price_controls(): void {
		$row = new Repeater();
		$row->add_control( 'choice', [
			'label' => esc_html__( 'Choice', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => esc_html__( 'By order', 'refraction' ),
			'description' => esc_html__( 'Its label or value from Choices. Empty: the rows follow the order of the choices.', 'refraction' ),
			'dynamic' => [ 'active' => true ],
		] );
		$row->add_control( 'price', [ 'label' => esc_html__( 'Price', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0, 'step' => 0.01, 'placeholder' => '55', 'dynamic' => [ 'active' => true ] ] );
		$this->add_control( 'option_extras', [
			'label' => esc_html__( 'Choice prices', 'refraction' ),
			'type' => Controls_Manager::REPEATER,
			'fields' => $row->get_controls(),
			'default' => [],
			'prevent_empty' => false,
			'separator' => 'before',
			'title_field' => '{{{ ( choice || "' . esc_js( __( 'Next choice', 'refraction' ) ) . '" ) + ( "" !== String( price || "" ) ? " (" + price + ")" : "" ) }}}',
			'description' => esc_html__( 'What each choice costs. A Total amount and an Itemization count the picked one.', 'refraction' ),
		] );
		$this->add_control( 'choice_prices', [
			'label' => esc_html__( 'Show the prices', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Each choice\'s price after its name in the list. Off: the prices still count, but only the names show.', 'refraction' ),
		] );
		$this->register_currency_choice( [ 'choice_prices' => 'yes' ] );
	}

	/**
	 * Content > Changes with the answers (0.126.0): a choice shows another name, picture, icon, line of text, badge or
	 * price while other answers match (one rule, or two with AND / OR). A changed price is what Total amount counts.
	 */
	private function register_choice_swaps(): void {
		$row = new Repeater();
		Answer_Text::condition_controls( $row );
		$row->add_control( 'choice', [
			'label' => esc_html__( 'Then change the choice', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => esc_html__( 'Car Tours, or 1', 'refraction' ),
			'separator' => 'before',
			'description' => esc_html__( 'Its name, its value, or its place in the list (1 is the first).', 'refraction' ),
		] );
		$dynamic = [ 'dynamic' => [ 'active' => true ] ];
		$row->add_control( 'name', [ 'label' => esc_html__( 'Name', 'refraction' ), 'type' => Controls_Manager::TEXT ] + $dynamic );
		$row->add_control( 'image', [ 'label' => esc_html__( 'Picture', 'refraction' ), 'type' => Controls_Manager::MEDIA, 'condition' => [ '@choice_look' => 'images' ] ] + $dynamic );
		$row->add_control( 'icon', [ 'label' => esc_html__( 'Icon', 'refraction' ), 'type' => Controls_Manager::ICONS, 'skin' => 'inline', 'label_block' => false, 'exclude_inline_options' => [ 'svg' ], 'condition' => [ '@choice_look' => [ 'segmented', 'pill', 'tiles', 'cards', 'images' ] ] ] );
		$row->add_control( 'text', [ 'label' => esc_html__( 'Line of text', 'refraction' ), 'type' => Controls_Manager::TEXT, 'condition' => [ '@choice_look' => [ 'tiles', 'cards', 'images' ] ] ] + $dynamic );
		$row->add_control( 'badge', [ 'label' => esc_html__( 'Badge', 'refraction' ), 'type' => Controls_Manager::TEXT, 'condition' => [ '@choice_look!' => 'list' ] ] + $dynamic );
		$row->add_control( 'price', [ 'label' => esc_html__( 'Price', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0, 'step' => 0.01, 'description' => esc_html__( 'Total amount counts this price while the row matches.', 'refraction' ) ] + $dynamic );

		$this->start_controls_section( 'section_choice_swaps', [ 'label' => esc_html__( 'Changes with the answers', 'refraction' ) ] );
		$this->add_control( 'rfb_choice_swaps', [
			'label' => esc_html__( 'Other details for other answers', 'refraction' ),
			'type' => Controls_Manager::REPEATER,
			'fields' => $row->get_controls(),
			'default' => [],
			'prevent_empty' => false,
			'title_field' => Answer_Text::title_field( __( 'Choose a field', 'refraction' ) ),
			'description' => esc_html__( 'For each choice, the first row whose answers match shows instead of its Choice details (empty parts keep them).', 'refraction' ),
		] );
		$this->add_control( 'rfb_choice_swap_preview', [
			'label' => esc_html__( 'Show in the editor', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'default' => 0,
			'description' => esc_html__( 'Editor only: 0 shows the choices as set, 1 with the first row, 2 the second...', 'refraction' ),
		] );
		$this->end_controls_section();
	}

	/** Style tab: label, input (normal, hover, focus), description and help, and the choices of a choice field. */
	protected function register_style_controls(): void {
		$this->start_controls_section( 'section_style_label', [ 'label' => esc_html__( 'Label', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$label = '{{WRAPPER}} .rfb-label, {{WRAPPER}} .rfb-switch-text';
		$this->add_control( 'label_color', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $label => 'color: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'label_typography', 'selector' => $label ] );
		$this->add_responsive_control( 'label_spacing', [
			'label' => esc_html__( 'Space below', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}} .rfb-label' => 'margin-bottom: {{SIZE}}{{UNIT}};' ],
		] );
		$mark = '{{WRAPPER}} .rfb-label.is-required::after, {{WRAPPER}} .rfb-switch-text.is-required::after';
		$this->add_control( 'required_heading', [ 'label' => esc_html__( 'Required mark', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before' ] );
		$this->add_control( 'required_color', [ 'label' => esc_html__( 'Color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $mark => 'color: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'required_typography', 'selector' => $mark ] );
		$this->add_responsive_control( 'required_gap', [
			'label' => esc_html__( 'Space before', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 30 ] ],
			'selectors' => [ $mark => 'margin-left: {{SIZE}}{{UNIT}};' ],
		] );
		$this->end_controls_section();

		if ( $this->has( 'input' ) || $this->has( 'placeholder' ) ) {
			$this->register_input_style();
		}

		if ( isset( Schema::LOOKS[ $this->field_type() ] ) ) {
			$this->register_look_style();
		}

		if ( $this->is_choice() ) {
			$this->register_choice_style();
		}

		if ( 'rating' === $this->field_type() ) {
			$this->register_stars_style();
		} elseif ( 'file' === $this->field_type() ) {
			$this->register_drop_style();
		}

		if ( in_array( $this->field_type(), Schema::ICON_TYPES, true ) ) {
			$this->start_controls_section( 'section_style_field_icon', [
				'label' => esc_html__( 'Icon in the box', 'refraction' ),
				'tab' => Controls_Manager::TAB_STYLE,
				// The name field also has a Last Name icon; other fields only have the one.
				'conditions' => [
					'relation' => 'or',
					'terms' => array_map( static fn( $control ) => [ 'name' => $control . '[value]', 'operator' => '!==', 'value' => '' ], 'name' === $this->field_type() ? [ 'field_icon', 'field_icon_last' ] : [ 'field_icon' ] ),
				],
			] );
			$this->add_control( 'field_icon_color', [ 'label' => esc_html__( 'Color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}}' => '--rfb-icon-color: {{VALUE}};' ] ] );
			$this->add_control( 'field_icon_focus_color', [ 'label' => esc_html__( 'Color while typing', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}}' => '--rfb-icon-focus-color: {{VALUE}};' ] ] );
			$this->add_responsive_control( 'field_icon_size', [ 'label' => esc_html__( 'Size', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 10, 'max' => 48 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-icon-size: {{SIZE}}px;' ] ] );
			$this->add_responsive_control( 'field_icon_offset', [ 'label' => esc_html__( 'Space from the edge', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-icon-left: {{SIZE}}px;' ] ] );
			$this->add_responsive_control( 'field_icon_text_gap', [ 'label' => esc_html__( 'Space before the text', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-icon-gap: {{SIZE}}px;' ] ] );
			$this->end_controls_section();
		}

		if ( 'name' === $this->field_type() ) {
			$this->start_controls_section( 'section_style_name_parts', [ 'label' => esc_html__( 'Name parts', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
			$this->add_responsive_control( 'name_gap', [
				'label' => esc_html__( 'Space between First Name and Last Name', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em', '%' ],
				'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ], 'em' => [ 'min' => 0, 'max' => 5 ], '%' => [ 'min' => 0, 'max' => 20 ] ],
				'selectors' => [ '{{WRAPPER}} .rfb-name-row' => 'column-gap: {{SIZE}}{{UNIT}}; --rfb-name-gap: {{SIZE}}{{UNIT}};' ],
				'description' => esc_html__( 'Between all the name boxes side by side (also prefix and middle name).', 'refraction' ),
			] );
			// Each box's share of the row, per screen size (0.147.0): 50% + 50% sit side by side (the space between is
			// taken off), 100% puts a box on its own line. Empty: the boxes share the row as before.
			$parts = [
				'first' => esc_html__( 'First name width', 'refraction' ),
				'last' => esc_html__( 'Last name width', 'refraction' ),
				'prefix' => esc_html__( 'Prefix width', 'refraction' ),
				'middle' => esc_html__( 'Middle name width', 'refraction' ),
			];

			foreach ( $parts as $part => $label ) {
				$this->add_responsive_control( 'name_w_' . $part, [
					'label' => $label,
					'type' => Controls_Manager::SLIDER,
					'size_units' => [ '%' ],
					'range' => [ '%' => [ 'min' => 10, 'max' => 100 ] ],
					'selectors' => [ '{{WRAPPER}} .rfb-name-row > .rfb-name-' . $part => 'flex: 0 1 calc({{SIZE}}% - var(--rfb-name-gap, 12px) * (1 - {{SIZE}} / 100)); max-width: 100%;' ],
				] );
			}

			$this->add_responsive_control( 'name_row_gap', [
				'label' => esc_html__( 'Space when they wrap', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
				'selectors' => [ '{{WRAPPER}} .rfb-name-row' => 'row-gap: {{SIZE}}{{UNIT}};' ],
			] );
			$this->end_controls_section();
		}

		if ( $this->has( 'stepper' ) ) {
			$on = [ 'field_look' => '', 'stepper' => 'yes' ];
			$this->start_controls_section( 'section_style_stepper', [ 'label' => esc_html__( 'Minus and plus buttons', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE, 'condition' => $on ] );
			$this->add_control( 'step_bg', [ 'label' => esc_html__( 'Background color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}}' => '--rfb-step-bg: {{VALUE}};' ] ] );
			$this->add_control( 'step_color', [ 'label' => esc_html__( 'Sign color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}}' => '--rfb-step-color: {{VALUE}};' ] ] );
			$this->add_control( 'step_hover_bg', [ 'label' => esc_html__( 'Background on hover', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}}' => '--rfb-step-hover-bg: {{VALUE}};' ] ] );
			$this->add_control( 'step_hover_color', [ 'label' => esc_html__( 'Sign color on hover', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}}' => '--rfb-step-hover-color: {{VALUE}};' ] ] );
			$this->add_responsive_control( 'step_width', [ 'label' => esc_html__( 'Button width', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 28, 'max' => 90 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-step-w: {{SIZE}}px;' ] ] );
			$this->add_responsive_control( 'step_height', [ 'label' => esc_html__( 'Height', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 28, 'max' => 90 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-step-h: {{SIZE}}px;' ] ] );
			$this->add_responsive_control( 'step_max', [
				'label' => esc_html__( 'Widest', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ 'px', '%' ],
				'range' => [ 'px' => [ 'min' => 100, 'max' => 600 ], '%' => [ 'min' => 20, 'max' => 100 ] ],
				'selectors' => [ '{{WRAPPER}}' => '--rfb-count-max: {{SIZE}}{{UNIT}};' ],
			] );
			$this->add_responsive_control( 'step_sign', [ 'label' => esc_html__( 'Sign size', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 10, 'max' => 40 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-step-sign: {{SIZE}}px;' ] ] );
			$this->add_responsive_control( 'step_gap', [
				'label' => esc_html__( 'Space to the number', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
				'selectors' => [ '{{WRAPPER}}' => '--rfb-step-gap: {{SIZE}}px;' ],
				'condition' => [ 'stepper_look' => [ 'split', 'round', 'pill', 'line' ] ],
			] );
			// Corners, border and shadow of the buttons, then the box around them and the number (0.204.0).
			$minus_plus = '{{WRAPPER}} button.rfb-count-btn.rfb-count-btn.rfb-count-btn';
			Part_Style::add( $this, 'step', $minus_plus, [ 'border', 'corners', 'shadow' ], [ 'hover' => true ] );
			Part_Style::add( $this, 'count', '{{WRAPPER}} .rfb-count.rfb-count', [ 'background', 'border', 'corners', 'shadow', 'padding' ], [ 'heading' => esc_html__( 'Box around them', 'refraction' ) ] );
			$this->end_controls_section();
		}

		if ( 'checkbox' === $this->field_type() ) {
			$this->register_choice_qty_style();
		}

		$this->start_controls_section( 'section_style_help', [ 'label' => esc_html__( 'Description and help', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$help = '{{WRAPPER}} .rfb-description, {{WRAPPER}} .rfb-help';
		$this->add_control( 'help_color', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $help => 'color: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'help_typography', 'selector' => $help ] );
		$this->end_controls_section();
	}

	/**
	 * Style > Number field (0.157.0): the − 0 + of a choice with a Number field (Choice details), its buttons, number
	 * box, size and font. Each setting is a --rfb-qty-* variable the stepper reads.
	 */
	private function register_choice_qty_style(): void {
		$var = static function ( string $name, string $value = '{{VALUE}}' ): array {
			return [ '{{WRAPPER}}' => $name . ': ' . $value . ';' ];
		};

		$this->start_controls_section( 'section_style_choice_qty', [
			'label' => esc_html__( 'Number field', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
		] );
		$this->add_control( 'qty_style_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'The − 0 + of choices that have a Number field (Content > Choice details).', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );

		$this->add_control( 'qty_btn_heading', [ 'label' => esc_html__( 'Minus and plus buttons', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_control( 'qty_look', [
			'label' => esc_html__( 'Buttons look', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'In the box', 'refraction' ),
				'split' => esc_html__( 'Separate buttons', 'refraction' ),
				'round' => esc_html__( 'Round buttons', 'refraction' ),
				'pill' => esc_html__( 'Rounded pill', 'refraction' ),
				'line' => esc_html__( 'Line under the number', 'refraction' ),
			],
			'prefix_class' => 'rfb-qty-look-',
		] );
		$this->add_responsive_control( 'qty_gap', [
			'label' => esc_html__( 'Space to the number', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => $var( '--rfb-step-gap', '{{SIZE}}px' ),
			'condition' => [ 'qty_look!' => '' ],
		] );
		$this->start_controls_tabs( 'qty_btn_tabs' );
		$this->start_controls_tab( 'qty_btn_normal', [ 'label' => esc_html__( 'Normal', 'refraction' ) ] );
		$this->add_control( 'qty_btn_bg', [ 'label' => esc_html__( 'Background color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-qty-btn-bg' ) ] );
		$this->add_control( 'qty_btn_color', [ 'label' => esc_html__( 'Sign color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-qty-btn-color' ) ] );
		$this->end_controls_tab();
		$this->start_controls_tab( 'qty_btn_hover', [ 'label' => esc_html__( 'Hover', 'refraction' ) ] );
		$this->add_control( 'qty_btn_hover_bg', [ 'label' => esc_html__( 'Background color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-qty-btn-hover-bg' ) ] );
		$this->add_control( 'qty_btn_hover_color', [ 'label' => esc_html__( 'Sign color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-qty-btn-hover-color' ) ] );
		$this->end_controls_tab();
		$this->end_controls_tabs();
		$this->add_responsive_control( 'qty_btn_width', [ 'label' => esc_html__( 'Button width', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 20, 'max' => 80 ] ], 'selectors' => $var( '--rfb-qty-btn-w', '{{SIZE}}px' ), 'separator' => 'before' ] );
		// Button height (0.159.0): shorter than the number box, the buttons sit in its middle. Empty: as high as the box.
		$this->add_responsive_control( 'qty_btn_height', [ 'label' => esc_html__( 'Button height', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 16, 'max' => 72 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-qty-btn-h: {{SIZE}}px; --rfb-qty-btn-align: center;' ] ] );
		$this->add_responsive_control( 'qty_sign_size', [ 'label' => esc_html__( 'Sign size', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 10, 'max' => 40 ] ], 'selectors' => $var( '--rfb-qty-sign', '{{SIZE}}px' ) ] );

		Part_Style::add( $this, 'qty_btn', '{{WRAPPER}} .rfb-opt-qty.rfb-opt-qty.rfb-opt-qty button.rfb-count-btn.rfb-count-btn.rfb-count-btn', [ 'border', 'corners', 'shadow' ] );

		$this->add_control( 'qty_box_heading', [ 'label' => esc_html__( 'Number box', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_control( 'qty_bg', [ 'label' => esc_html__( 'Background color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-qty-bg' ) ] );
		$this->add_control( 'qty_color', [ 'label' => esc_html__( 'Number color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-qty-color' ) ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'qty_typography', 'selector' => '{{WRAPPER}} .rfb-check .rfb-opt-qty input.rfb-qty-input' ] );

		$this->add_control( 'qty_size_heading', [ 'label' => esc_html__( 'Size and border', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_control( 'qty_border', [ 'label' => esc_html__( 'Border color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-qty-border' ) ] );
		$this->add_responsive_control( 'qty_radius', [ 'label' => esc_html__( 'Corners', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ], 'selectors' => $var( '--rfb-qty-radius', '{{SIZE}}px' ) ] );
		$this->add_responsive_control( 'qty_height', [ 'label' => esc_html__( 'Height', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 24, 'max' => 72 ] ], 'selectors' => $var( '--rfb-qty-h', '{{SIZE}}px' ) ] );
		$this->add_responsive_control( 'qty_widest', [
			'label' => esc_html__( 'Widest', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%' ],
			'range' => [ 'px' => [ 'min' => 80, 'max' => 400 ], '%' => [ 'min' => 20, 'max' => 100 ] ],
			'selectors' => $var( '--rfb-qty-max', '{{SIZE}}{{UNIT}}' ),
		] );
		$this->end_controls_section();
	}

	/** Style > Choices: the plain list's text and spacing, or a look's options, track, icon, mark and badge (0.92.0). */
	private function register_choice_style(): void {
		$list = [ 'choice_look' => 'list' ];
		$look = [ 'choice_look!' => 'list' ];
		$var = static function ( string $name ): array {
			return [ '{{WRAPPER}}' => $name . ': {{VALUE}};' ];
		};

		$this->start_controls_section( 'section_style_choices', [ 'label' => esc_html__( 'Choices', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$choice = '{{WRAPPER}} .rfb-check';
		$this->add_control( 'choice_color', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $choice => 'color: {{VALUE}};' ], 'condition' => $list ] );
		$this->add_control( 'choice_accent', [ 'label' => esc_html__( 'Radio / checkbox color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rfb-check input' => 'accent-color: {{VALUE}};' ], 'condition' => $list ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'choice_typography', 'selector' => '{{WRAPPER}} .rfb-check, {{WRAPPER}} .rfb-opt-label' ] );
		$this->add_responsive_control( 'choice_gap', [
			'label' => esc_html__( 'Space between', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}} .rfb-choice-options' => 'display: flex; flex-direction: column; gap: {{SIZE}}{{UNIT}};' ],
			'condition' => $list,
		] );
		$this->add_control( 'choice_inline', [
			'label' => esc_html__( 'Side by side', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'selectors' => [ '{{WRAPPER}} .rfb-choice-options' => 'display: flex; flex-direction: row; flex-wrap: wrap; column-gap: 20px;' ],
			'condition' => $list,
		] );

		$this->add_control( 'ch_options_heading', [ 'label' => esc_html__( 'Options', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category', 'condition' => $look ] );
		$this->start_controls_tabs( 'ch_states', [ 'condition' => $look ] );

		foreach ( [ 'normal' => esc_html__( 'Normal', 'refraction' ), 'hover' => esc_html__( 'Hover', 'refraction' ), 'on' => esc_html__( 'Selected', 'refraction' ) ] as $state => $label ) {
			$prefix = '--rfb-ch' . ( 'normal' === $state ? '' : '-' . $state );
			$this->start_controls_tab( 'ch_tab_' . $state, [ 'label' => $label, 'condition' => $look ] );
			$this->add_control( 'ch_color_' . $state, [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( $prefix . '-color' ), 'condition' => $look ] );
			$this->add_control( 'ch_bg_' . $state, [ 'label' => esc_html__( 'Background color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( $prefix . '-bg' ), 'condition' => $look ] );
			$this->add_control( 'ch_border_' . $state, [ 'label' => esc_html__( 'Border color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( $prefix . '-border' ), 'condition' => [ 'choice_look' => [ 'tiles', 'cards', 'images' ] ] ] );
			$this->add_control( 'ch_icon_' . $state, [ 'label' => esc_html__( 'Icon color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( $prefix . '-icon' ), 'condition' => $look ] );

			if ( 'on' === $state ) {
				$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'ch_shadow_on', 'selector' => '{{WRAPPER}} .rfb-check:has(input:checked)', 'condition' => $look ] );
			}

			$this->end_controls_tab();
		}

		$this->end_controls_tabs();

		$this->add_responsive_control( 'ch_radius', [
			'label' => esc_html__( 'Rounded corners', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-ch-radius: {{SIZE}}px;' ],
			'separator' => 'before',
			'condition' => $look,
		] );
		$this->add_responsive_control( 'ch_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ '{{WRAPPER}} .rfb-check' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
			'condition' => $look,
		] );
		// Choice height (0.156.0): every tile, card or image card at least this tall.
		$this->add_responsive_control( 'ch_min_height', [
			'label' => esc_html__( 'Choice height', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 30, 'max' => 500 ], 'em' => [ 'min' => 2, 'max' => 30 ] ],
			'selectors' => [ '{{WRAPPER}} .rfb-check' => 'min-height: {{SIZE}}{{UNIT}};' ],
			'description' => esc_html__( 'The least height of each choice; a choice with more in it grows.', 'refraction' ),
			'condition' => [ 'choice_look' => [ 'tiles', 'cards', 'images' ] ],
		] );
		$this->add_responsive_control( 'ch_gap', [
			'label' => esc_html__( 'Space between', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-ch-gap: {{SIZE}}px;' ],
			'condition' => $look,
		] );
		$this->add_responsive_control( 'ch_icon_size', [
			'label' => esc_html__( 'Icon size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 12, 'max' => 80 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-ch-icon-size: {{SIZE}}px;' ],
			'condition' => $look,
		] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'ch_text_typography', 'label' => esc_html__( 'Line of text', 'refraction' ), 'selector' => '{{WRAPPER}} .rfb-opt-text', 'condition' => $look ] );
		$this->add_control( 'ch_text_color', [ 'label' => esc_html__( 'Line of text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-ch-text' ), 'condition' => $look ] );

		$this->add_control( 'ch_track_heading', [ 'label' => esc_html__( 'Bar behind the options', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category', 'condition' => [ 'choice_look' => [ 'segmented', 'pill' ] ] ] );
		$this->add_control( 'ch_track_bg', [ 'label' => esc_html__( 'Background color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-ch-track' ), 'condition' => [ 'choice_look' => [ 'segmented', 'pill' ] ] ] );
		$this->add_control( 'ch_track_border', [ 'label' => esc_html__( 'Border color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-ch-track-border' ), 'condition' => [ 'choice_look' => [ 'segmented', 'pill' ] ] ] );

		// The selection mark (0.92.0): the dot of a tile, the radio of a card, the check badge of an image card.
		$marked = [ 'choice_look' => [ 'tiles', 'cards', 'images' ] ];
		$this->add_control( 'ch_mark_heading', [ 'label' => esc_html__( 'Selection mark', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category', 'condition' => $marked ] );
		$this->add_control( 'ch_mark_hide', [
			'label' => esc_html__( 'Hide the mark', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'selectors' => [
				'{{WRAPPER}} .rfb-check::before' => 'display: none;',
				'{{WRAPPER}} .rfb-check .rfb-mark' => 'display: none;',
				'{{WRAPPER}} .rfb-look-cards .rfb-check' => 'grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "label icon" "text icon";',
			],
			'description' => esc_html__( 'The picked choice still shows by its border and colors.', 'refraction' ),
			'condition' => $marked,
		] );
		$shown = $marked + [ 'ch_mark_hide!' => 'yes' ];
		$this->add_control( 'ch_mark_h', [
			'label' => esc_html__( 'Horizontal Orientation', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'toggle' => true,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'end' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
			],
			'selectors_dictionary' => [
				'start' => '--rfb-mark-l: var(--rfb-mark-x, 10px); --rfb-mark-r: auto; --rfb-cards-areas: "mark label icon" "mark text icon"; --rfb-cards-areas-1: "mark label icon";',
				'end' => '--rfb-mark-r: var(--rfb-mark-x, 10px); --rfb-mark-l: auto; --rfb-cards-areas: "icon label mark" "icon text mark"; --rfb-cards-areas-1: "icon label mark";',
			],
			'selectors' => [ '{{WRAPPER}}' => '{{VALUE}}' ],
			'condition' => $shown,
		] );
		$this->add_responsive_control( 'ch_mark_x', [
			'label' => esc_html__( 'Offset', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%' ],
			'range' => [ 'px' => [ 'min' => -50, 'max' => 200 ], '%' => [ 'min' => -20, 'max' => 100 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-mark-x: {{SIZE}}{{UNIT}};' ],
			'description' => esc_html__( 'From the chosen side. Cards keep their radio in the row: there the offset moves it a little.', 'refraction' ),
			'condition' => $shown,
		] );
		$this->add_control( 'ch_mark_v', [
			'label' => esc_html__( 'Vertical Orientation', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'toggle' => true,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Top', 'refraction' ), 'icon' => 'rficon-v-align-top' ],
				'end' => [ 'title' => esc_html__( 'Bottom', 'refraction' ), 'icon' => 'rficon-v-align-bottom' ],
			],
			'selectors_dictionary' => [
				'start' => '--rfb-mark-t: var(--rfb-mark-y, 10px); --rfb-mark-b: auto; --rfb-cards-mark-align: start;',
				'end' => '--rfb-mark-b: var(--rfb-mark-y, 10px); --rfb-mark-t: auto; --rfb-cards-mark-align: end;',
			],
			'selectors' => [ '{{WRAPPER}}' => '{{VALUE}}' ],
			'condition' => $shown,
		] );
		$this->add_responsive_control( 'ch_mark_y', [
			'label' => esc_html__( 'Offset', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%' ],
			'range' => [ 'px' => [ 'min' => -50, 'max' => 200 ], '%' => [ 'min' => -20, 'max' => 100 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-mark-y: {{SIZE}}{{UNIT}};' ],
			'condition' => $shown,
		] );
		$this->add_responsive_control( 'ch_mark_size', [
			'label' => esc_html__( 'Size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 6, 'max' => 60 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-mark-size: {{SIZE}}px;' ],
			'condition' => $shown,
		] );
		// The mark's look (0.156.0): its color (was Selected > Dot / radio color, same setting), background, corners and
		// an icon of your own with its padding and color.
		$this->add_control( 'ch_mark_on', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => $var( '--rfb-ch-mark' ),
			'description' => esc_html__( 'The dot, radio or check of the picked choice (and the picked card\'s border, unless Selected sets one).', 'refraction' ),
			'condition' => $shown,
		] );
		$this->add_control( 'ch_mark_bg', [
			'label' => esc_html__( 'Background color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => $var( '--rfb-mark-bg' ),
			'description' => esc_html__( 'Behind the check or the icon. Empty: the Color.', 'refraction' ),
			'condition' => $shown,
		] );
		$this->add_responsive_control( 'ch_mark_radius', [
			'label' => esc_html__( 'Rounded corners', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 30 ], '%' => [ 'min' => 0, 'max' => 50 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-mark-radius: {{SIZE}}{{UNIT}};' ],
			'description' => esc_html__( '50% is a circle, 0 a square. Empty: the Look\'s own.', 'refraction' ),
			'condition' => $shown,
		] );
		$this->add_control( 'ch_mark_icon', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'skin' => 'inline',
			'label_block' => false,
			'exclude_inline_options' => [ 'svg' ],
			'description' => esc_html__( 'Shown in the mark of the picked choice in place of the dot, radio or check. Empty: the Look\'s own mark.', 'refraction' ),
			'condition' => $shown,
		] );
		$iconed = $shown + [ 'ch_mark_icon[value]!' => '' ];
		$this->add_responsive_control( 'ch_mark_pad', [
			'label' => esc_html__( 'Icon padding', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 20 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-mark-pad: {{SIZE}}px;' ],
			'description' => esc_html__( 'Room between the icon and the mark\'s edge: more makes the icon smaller.', 'refraction' ),
			'condition' => $iconed,
		] );
		$this->add_control( 'ch_mark_icon_color', [
			'label' => esc_html__( 'Icon color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => $var( '--rfb-mark-icon' ),
			'condition' => $iconed,
		] );
		$this->add_control( 'ch_picture_heading', [ 'label' => esc_html__( 'Picture and card size', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category', 'condition' => [ 'choice_look' => 'images' ] ] );
		$this->add_responsive_control( 'ch_image_ratio', [
			'label' => esc_html__( 'Picture shape', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [ '' => esc_html__( 'Default (4:3)', 'refraction' ), '1 / 1' => esc_html__( 'Square', 'refraction' ), '3 / 2' => '3:2', '16 / 9' => '16:9', '3 / 4' => esc_html__( 'Portrait (3:4)', 'refraction' ) ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-ch-ratio: {{VALUE}};' ],
			'separator' => 'before',
			'condition' => [ 'choice_look' => 'images' ],
		] );

		// Picture size (0.123.0): as wide and tall as wanted, cropped or whole, with room around it.
		$images = [ 'choice_look' => 'images' ];
		$this->add_responsive_control( 'ch_card_width', [
			'label' => esc_html__( 'Card width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 80, 'max' => 600 ], 'em' => [ 'min' => 5, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-ch-card-cols: repeat(auto-fill, minmax(min({{SIZE}}{{UNIT}}, 100%), {{SIZE}}{{UNIT}}));' ],
			'description' => esc_html__( 'Each card this wide, as many to a row as fit. Empty: Columns decides.', 'refraction' ),
			'condition' => $images,
		] );
		$this->add_responsive_control( 'ch_pic_width', [
			'label' => esc_html__( 'Picture width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%', 'px' ],
			'range' => [ '%' => [ 'min' => 10, 'max' => 100 ], 'px' => [ 'min' => 20, 'max' => 600 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-pic-w: {{SIZE}}{{UNIT}};' ],
			'condition' => $images,
		] );
		$this->add_responsive_control( 'ch_pic_height', [
			'label' => esc_html__( 'Picture height', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 20, 'max' => 600 ], 'em' => [ 'min' => 1, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-pic-h: {{SIZE}}{{UNIT}}; --rfb-pic-ratio: auto;' ],
			'description' => esc_html__( 'Set: this height instead of the Picture shape.', 'refraction' ),
			'condition' => $images,
		] );
		$this->add_responsive_control( 'ch_pic_fit', [
			'label' => esc_html__( 'Picture fit', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [ '' => esc_html__( 'Fill the frame (crop)', 'refraction' ), 'contain' => esc_html__( 'Whole picture', 'refraction' ), 'fill' => esc_html__( 'Stretch', 'refraction' ) ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-pic-fit: {{VALUE}};' ],
			'condition' => $images,
		] );
		$this->add_responsive_control( 'ch_pic_pad', [
			'label' => esc_html__( 'Space around the picture', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-pic-pad: {{SIZE}}px;' ],
			'condition' => $images,
		] );
		$this->add_control( 'ch_pic_bg', [
			'label' => esc_html__( 'Picture background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => $var( '--rfb-pic-bg' ),
			'description' => esc_html__( 'Behind the picture (seen around it, or through a picture with clear parts). Empty: a light grey.', 'refraction' ),
			'condition' => $images,
		] );
		$this->add_responsive_control( 'ch_pic_radius', [
			'label' => esc_html__( 'Picture corners', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-pic-radius: {{SIZE}}px; --rfb-pic-img-radius: max(0px, calc({{SIZE}}px - var(--rfb-pic-pad, 0px)));' ],
			'condition' => $images,
		] );

		$this->add_control( 'ch_price_heading', [ 'label' => esc_html__( 'Price', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category', 'condition' => [ 'choice_prices' => 'yes' ] ] );
		$this->add_control( 'ch_price_color', [ 'label' => esc_html__( 'Color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-ch-price' ), 'condition' => [ 'choice_prices' => 'yes' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'ch_price_typography', 'selector' => '{{WRAPPER}} .rfb-opt-price', 'condition' => [ 'choice_prices' => 'yes' ] ] );

		$this->add_control( 'ch_badge_heading', [ 'label' => esc_html__( 'Badge', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_control( 'ch_badge_color', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-ch-badge-color' ) ] );
		$this->add_control( 'ch_badge_bg', [ 'label' => esc_html__( 'Background color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-ch-badge-bg' ) ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'ch_badge_typography', 'selector' => '{{WRAPPER}} .rfb-opt-badge' ] );
		$this->end_controls_section();
	}

	/** Style > Stars (0.200.0). */
	private function register_stars_style(): void {
		$this->start_controls_section( 'section_style_stars', [ 'label' => esc_html__( 'Stars', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE, 'condition' => [ 'rating_look' => 'stars' ] ] );
		$this->add_control( 'star_on', [ 'label' => esc_html__( 'Picked color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}}' => '--rfb-star-on: {{VALUE}};' ] ] );
		$this->add_control( 'star_off', [ 'label' => esc_html__( 'Not picked color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}}' => '--rfb-star-off: {{VALUE}};' ] ] );
		$this->add_responsive_control( 'star_size', [ 'label' => esc_html__( 'Size', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 16, 'max' => 80 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-star-size: {{SIZE}}{{UNIT}};' ] ] );
		$this->add_responsive_control( 'star_gap', [ 'label' => esc_html__( 'Space between', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-star-gap: {{SIZE}}{{UNIT}};' ] ] );
		$this->end_controls_section();
	}

	/** Style > Drop area (0.200.0). */
	private function register_drop_style(): void {
		$area = '{{WRAPPER}} .rfb-drop';
		$this->start_controls_section( 'section_style_drop', [ 'label' => esc_html__( 'Drop area', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE, 'condition' => [ 'file_look' => 'drop' ] ] );
		$this->add_control( 'drop_bg', [ 'label' => esc_html__( 'Background color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $area => 'background-color: {{VALUE}};' ] ] );
		$this->add_control( 'drop_color', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $area => 'color: {{VALUE}};' ] ] );
		$this->add_control( 'drop_icon_color', [ 'label' => esc_html__( 'Icon color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rfb-drop-icon' => 'color: {{VALUE}};' ] ] );
		$this->add_responsive_control( 'drop_icon_size', [ 'label' => esc_html__( 'Icon size', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 12, 'max' => 90 ] ], 'selectors' => [ '{{WRAPPER}} .rfb-drop-icon' => 'font-size: {{SIZE}}{{UNIT}};' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'drop_typography', 'selector' => '{{WRAPPER}} .rfb-drop-text' ] );
		$this->add_responsive_control( 'drop_height', [ 'label' => esc_html__( 'Height', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 60, 'max' => 400 ] ], 'selectors' => [ $area => 'min-height: {{SIZE}}{{UNIT}};' ] ] );
		$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => 'drop_border', 'selector' => $area ] );
		$this->add_responsive_control( 'drop_radius', [ 'label' => esc_html__( 'Border radius', 'refraction' ), 'type' => Controls_Manager::DIMENSIONS, 'size_units' => [ 'px', '%' ], 'selectors' => [ $area => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ] ] );
		$this->end_controls_section();
	}

	protected function register_input_style(): void {
		$input = '{{WRAPPER}} .rfb-input';
		// A Rating drawn as stars has no box to style.
		$this->start_controls_section( 'section_style_input', [ 'label' => esc_html__( 'Input', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] + ( 'rating' === $this->field_type() ? [ 'condition' => [ 'rating_look' => 'list' ] ] : ( isset( Schema::LOOKS[ $this->field_type() ] ) ? [ 'condition' => [ 'field_look!' => [ 'buttons', 'slider', 'strip' ] ] ] : [] ) ) );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'input_typography', 'selector' => $input ] );
		$this->add_responsive_control( 'input_height', [
			'label' => esc_html__( 'Height', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 24, 'max' => 120 ] ],
			'selectors' => [ '{{WRAPPER}} input.rfb-input, {{WRAPPER}} select.rfb-input, {{WRAPPER}} .rfb-num-affix' => 'min-height: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'input_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ $input => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'input_radius', [
			'label' => esc_html__( 'Border radius', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%' ],
			// With minus and plus the box is three parts: its corners go to the ones at its ends (0.204.0).
			'selectors' => [ $input => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ] + ( $this->has( 'stepper' ) ? [ '{{WRAPPER}}' => '--rfb-ct-tl: {{TOP}}{{UNIT}}; --rfb-ct-tr: {{RIGHT}}{{UNIT}}; --rfb-ct-br: {{BOTTOM}}{{UNIT}}; --rfb-ct-bl: {{LEFT}}{{UNIT}};' ] : [] ),
		] );

		$this->start_controls_tabs( 'input_states' );

		foreach ( [ 'normal' => [ esc_html__( 'Normal', 'refraction' ), '' ], 'hover' => [ esc_html__( 'Hover', 'refraction' ), ':hover' ], 'focus' => [ esc_html__( 'Focus', 'refraction' ), ':focus' ] ] as $state => $spec ) {
			// A number with words beside it (0.154.0) is a box around its input: it takes the focus look while typing.
			$selector = $input . $spec[1] . ( 'focus' === $state ? ', {{WRAPPER}} .rfb-num-affix:focus-within' : '' );
			$this->start_controls_tab( 'input_' . $state, [ 'label' => $spec[0] ] );
			$this->add_control( 'input_color_' . $state, [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $selector => 'color: {{VALUE}};' ] ] );
			$this->add_control( 'input_bg_' . $state, [ 'label' => esc_html__( 'Background color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $selector => 'background-color: {{VALUE}};' ] ] );
			$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => 'input_border_' . $state, 'selector' => $selector ] );
			$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'input_shadow_' . $state, 'selector' => $selector ] );

			// The ring around the box while typing (0.125.0): the form's, none, or its own color and width.
			if ( 'focus' === $state ) {
				$this->add_control( 'input_focus_ring', [
					'label' => esc_html__( 'Focus ring', 'refraction' ),
					'type' => Controls_Manager::SELECT,
					'default' => '',
					'options' => [ '' => esc_html__( 'The form\'s', 'refraction' ), 'none' => esc_html__( 'None', 'refraction' ), 'custom' => esc_html__( 'My own', 'refraction' ) ],
					'selectors_dictionary' => [ 'none' => '--rfb-focus-ring: none; --rfb-focus-border: var(--rfb-input-border);', 'custom' => '--rfb-focus-ring-mode: custom;' ],
					'selectors' => [ '{{WRAPPER}}' => '{{VALUE}}' ],
					'description' => esc_html__( 'None: no glow and no colored border while the box is in use (the text cursor still shows where you type).', 'refraction' ),
					'separator' => 'before',
				] );
				$this->add_control( 'input_focus_ring_color', [ 'label' => esc_html__( 'Ring color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}}' => '--rfb-focus-ring-color: {{VALUE}}; --rfb-focus-border: {{VALUE}};' ], 'condition' => [ 'input_focus_ring' => 'custom' ] ] );
				$this->add_responsive_control( 'input_focus_ring_width', [ 'label' => esc_html__( 'Ring width', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 10 ] ], 'selectors' => [ '{{WRAPPER}}' => '--rfb-focus-ring-width: {{SIZE}}px;' ], 'condition' => [ 'input_focus_ring' => 'custom' ] ] );
			}

			$this->end_controls_tab();
		}

		$this->end_controls_tabs();
		$this->end_controls_section();
	}

	/** The field as the Form Builder sees it, before cleaning (Schema::clean_field cleans it). */
	public function raw_field(): array {
		$s = $this->get_settings_for_display();
		$yes = static function ( $key ) use ( $s ): bool {
			return 'yes' === ( $s[ $key ] ?? '' );
		};

		return $this->shared_raw() + [
			'type' => $this->field_type(),
			'accept' => (array) ( $s['file_accept'] ?? [] ),
			'max_size' => $s['file_max_size'] ?? 5,
			'max_files' => $s['file_max_files'] ?? 1,
			'file_look' => (string) ( $s['file_look'] ?? '' ),
			'file_text' => (string) ( $s['file_text'] ?? '' ),
			'rating_look' => (string) ( $s['rating_look'] ?? '' ),
			'chars_min' => $s['chars_min'] ?? 0,
			'chars_max' => $s['chars_max'] ?? 0,
			'chars_count' => $yes( 'chars_count' ),
			'rows' => $s['text_rows'] ?? 0,
			'picks_min' => $s['picks_min'] ?? 0,
			'picks_max' => $s['picks_max'] ?? 0,
			'sig_height' => $s['sig_height'] ?? 180,
			'required' => $yes( 'field_required' ),
			'placeholder' => (string) ( $s['placeholder'] ?? '' ),
			'options' => (string) ( $s['field_options'] ?? '' ),
			'min' => $s['field_min'] ?? null,
			'max' => $s['field_max'] ?? null,
			'per' => (string) ( $s['field_per'] ?? '' ),
			'per_label' => (string) ( $s['field_per_label'] ?? '' ),
			'parts' => (array) ( $s['name_parts'] ?? [ 'first', 'last' ] ),
			'source' => (string) ( $s['hidden_source'] ?? 'static' ),
			'default' => (string) ( $s['default_value'] ?? '' ),
			'help' => (string) ( $s['field_help'] ?? '' ),
			'notice_hours' => $s['notice_hours'] ?? 0,
			'max_days' => $s['max_days'] ?? 0,
			'closed_days' => (array) ( $s['closed_days'] ?? [] ),
			'time_min' => (string) ( $s['time_min'] ?? '' ),
			'time_max' => (string) ( $s['time_max'] ?? '' ),
			'time_step' => $s['time_step'] ?? 0,
			'stepper' => $yes( 'stepper' ),
			'stepper_look' => (string) ( $s['stepper_look'] ?? '' ),
			'suggestions' => (string) ( $s['suggestions'] ?? '' ),
			'icon' => $s['field_icon'] ?? null,
			'icon_last' => $s['field_icon_last'] ?? null,
			'picker' => $yes( 'date_picker' ),
			'calendar' => (string) ( $s['calendar'] ?? 'single' ),
			'no_past' => $yes( 'no_past' ),
			'unavailable' => (string) ( $s['unavailable'] ?? '' ),
			'min_nights' => $s['min_nights'] ?? 0,
			'max_nights' => $s['max_nights'] ?? 0,
			'max_picks' => $s['max_picks'] ?? 0,
			'inline' => $yes( 'inline' ),
			'currency_symbol' => $yes( 'currency_symbol' ),
			'autogrow' => $yes( 'autogrow' ),
			'phone_format' => (string) ( $s['phone_format'] ?? '' ),
			'phone_pattern' => (string) ( $s['phone_pattern'] ?? '' ),
			'country_flag' => $yes( 'country_flag' ),
			'look' => (string) ( $s['field_look'] ?? '' ),
			'jump' => $s['number_jump'] ?? 0,
			'slide_ends' => $yes( 'slide_ends' ),
			'clock12' => $yes( 'clock12' ),
			'group_times' => $yes( 'group_times' ),
			'months' => $s['cal_months'] ?? 0,
			'monday' => $yes( 'cal_monday' ),
			'strip_days' => $s['strip_days'] ?? 0,
			'parts_order' => (string) ( $s['parts_order'] ?? '' ),
			'year_from' => $s['year_from'] ?? 0,
			'year_to' => $s['year_to'] ?? 0,
			'country_only' => (array) ( $s['country_only'] ?? [] ),
			'country_first' => (array) ( $s['country_first'] ?? [] ),
			'choice_look' => (string) ( $s['choice_look'] ?? 'list' ),
			'choice_full' => $yes( 'choice_full' ),
			'choice_columns' => $s['choice_columns'] ?? 0,
			'option_extras' => (array) ( $s['option_extras'] ?? [] ),
			'choice_prices' => $yes( 'choice_prices' ),
			'currency' => $this->own_currency(),
			'required_mark' => (string) ( $s['required_mark'] ?? '' ),
			'swaps' => (array) ( $s['rfb_choice_swaps'] ?? [] ),
			'mark_icon' => $s['ch_mark_icon'] ?? null,
			'arrange' => $yes( 'choice_arrange' ) ? array_map( static function ( $part ) use ( $s ) {
				return (string) ( $s[ 'arrange_' . $part ] ?? Schema::ARRANGE_DEFAULTS[ $part ] );
			}, array_combine( array_keys( Schema::ARRANGE_DEFAULTS ), array_keys( Schema::ARRANGE_DEFAULTS ) ) ) : null,
			'unit_price' => 'table' === ( $s['price_by'] ?? '' ) ? '' : ( $s['unit_price'] ?? '' ),
			'price_by' => (string) ( $s['price_by'] ?? '' ),
			'price_table' => (string) ( $s['price_table'] ?? '' ),
			'price_after' => (string) ( $s['price_after'] ?? 'step' ),
			'unit_price_shown' => $yes( 'unit_price_shown' ),
			'affix_text' => (string) ( $s['affix_text'] ?? '' ),
			'affix_side' => (string) ( $s['affix_side'] ?? 'right' ),
		];
	}

	/**
	 * Dynamic Tags (0.122.0) are worked out again on every page view for the words a visitor reads (label, texts, the
	 * choices' names). What is checked and counted on submit (keys, choice values, prices) is the saved form's: it
	 * changes when the Form page is saved again.
	 */
	private function with_live_text( array $field ): array {
		if ( empty( $this->get_settings( '__dynamic__' ) ) ) {
			return $field;
		}

		$raw = $this->raw_field();
		$raw['key'] = $field['key'];
		$live = Schema::clean_field( $raw );

		if ( ! $live || $live['type'] !== $field['type'] ) {
			return $field;
		}

		foreach ( [ 'label', 'description', 'tip', 'help', 'placeholder', 'default', 'no_price', 'required_mark', 'affix_text' ] as $part ) {
			$field[ $part ] = $live[ $part ] ?? $field[ $part ] ?? null;
		}

		$labels = array_column( $live['options'], null, 'value' );

		foreach ( $field['options'] as &$option ) {
			if ( isset( $labels[ $option['value'] ] ) ) {
				$option['label'] = $labels[ $option['value'] ]['label'];
			}
		}

		return $field;
	}

	/**
	 * Prints the field. On the site it is the collection's own cleaned field with the visitor's answers and errors; in the
	 * editor it is built from the settings you are editing, so the preview follows you.
	 */
	protected function render() {
		$state = Editor_Forms::rendering();
		$field = null;

		if ( $state ) {
			$key = $state['keys'][ $this->get_id() ] ?? '';
			$field = '' !== $key ? Schema::field( $state['definition'], $key ) : null;

			// A field whose page was edited but not saved since is not in the collection yet: it is left out, as on submit.
			if ( ! $field ) {
				return;
			}

			$field = $this->with_live_text( $field );
		}

		if ( ! $field ) {
			$raw = $this->raw_field();
			$raw['key'] = '' !== $raw['key'] ? $raw['key'] : ( '' !== $raw['label'] ? $raw['label'] : $raw['type'] );
			$field = Schema::clean_field( $raw );
		}

		if ( ! $field ) {
			return;
		}

		if ( ! $state ) {
			// The document being drawn: when the editor redraws one field, the page's post is not set up (get_the_ID() is
			// empty) and the amounts fell back to $ (0.122.0).
			$document = Form_Document::current() ?? Plugin::$instance->documents->get( (int) get_the_ID() );
			$money = $document instanceof Form_Document ? $document->form_settings()['settings'] : [];
			$state = [ 'values' => [], 'errors' => [], 'ctx' => [ 'money' => $money ] ];
			Shortcodes::enqueue();
		}

		// The editor's preview shows the choices with the row picked in Show in the editor (0.126.0).
		$preview = Plugin::$instance->editor->is_edit_mode() ? (int) $this->get_settings( 'rfb_choice_swap_preview' ) : 0;

		if ( $preview > 0 && isset( $field['swaps'][ $preview - 1 ] ) ) {
			$field = Schema::apply_swap( $field, $field['swaps'][ $preview - 1 ] );
		}

		$this->render_field( $field, $state );
		$this->after_field( $field, $state );
	}

	/** Draws a cleaned field with the answers, errors and names of the form being drawn (or none). */
	protected function render_field( array $field, array $state ): void {
		// Inside a Group or a Repeater row the names, paths and answers are that container's (see Editor_Forms::scope()).
		$scope = Editor_Forms::scope();
		$values = $scope ? $scope['values'] : (array) $state['values'];
		$key = $field['key'];
		$name = ( $scope ? $scope['name'] : 'values' ) . '[' . $key . ']';
		$path = $scope ? $scope['path'] . '.' . $key : $key;

		Field_Renderer::render( $field, array_key_exists( $key, $values ) ? $values[ $key ] : null, $name, (array) $state['errors'], (array) $state['ctx'], $path );
	}

	/**
	 * What a widget draws after its field (an Address's City, State and Zip boxes, 0.165.0).
	 *
	 * @param array $field The field just drawn.
	 * @param array $state The form being drawn: definition (when saved), values, errors, ctx.
	 */
	protected function after_field( array $field, array $state ): void {}
}

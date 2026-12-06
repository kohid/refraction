<?php
namespace Refraction\Modules\RecordsDashboard\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Typography;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Repeater;
use Refraction\Widget_Base;
use Refraction\Modules\RecordsDashboard\Classes\Records_View;
use Refraction\Modules\RecordsDashboard\Module;
use Refraction\Plugin;
use Refraction\Modules\DashboardPages\Classes\Pages;
use Refraction\Modules\DashboardPages\Documents\Dashboard;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Records Table (0.129.0): a Form Builder collection's records (bookings...) in a table whose columns you arrange:
 * drag them into any order in the panel, and viewers can drag the headings too (remembered in their browser).
 * Search, status and date filters, sorting, pages, Refresh and Export CSV. Choosing a row opens an Off-Canvas and
 * shows the record in a Record Details widget.
 */
class Records_Table extends Widget_Base {

	public function get_name() {
		return 'refraction-records-table';
	}

	public function get_title() {
		return esc_html__( 'Records Table', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-table';
	}

	public function get_categories() {
		return [ Module::CATEGORY ];
	}

	/** Offered in the panel only while a Dashboard template is edited (0.168.0). Pages built before keep it. */
	public function show_in_panel() {
		return Pages::editing( Dashboard::class );
	}

	public function get_keywords() {
		return [ 'records', 'bookings', 'table', 'list', 'orders', 'dashboard', 'form builder', 'admin' ];
	}

	public function get_style_depends(): array {
		return array_merge( [ 'widget-records-dashboard' ], Part_Controls::style_depends( 'button' ) );
	}

	protected function is_dynamic_content(): bool {
		return true;
	}

	public function has_widget_inner_wrapper(): bool {
		return false;
	}

	protected function get_html_wrapper_class() {
		return 'refraction-widget-records-table';
	}

	protected function register_controls() {
		$fields = Records_View::field_options();

		$this->start_controls_section( 'section_records', [ 'label' => esc_html__( 'Records', 'refraction' ) ] );

		$this->add_control( 'collection', [
			'label' => esc_html__( 'Collection', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => Records_View::collection_options(),
			'default' => '',
			'description' => esc_html__( 'A collection made in Refraction > Builder (Bookings, Orders...).', 'refraction' ),
		] );

		$this->add_control( 'access', [
			'label' => esc_html__( 'Who can see the records', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => Records_View::access_options(),
			'default' => 'admins',
			'description' => esc_html__( 'Records are never public. Others see the message below instead.', 'refraction' ),
		] );

		$this->add_control( 'denied_text', [
			'label' => esc_html__( 'Message for others', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Sign in with an account that can see these records.', 'refraction' ),
			'label_block' => true,
			'dynamic' => [ 'active' => true ],
		] );

		$this->add_control( 'title', [
			'label' => esc_html__( 'Title', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Records', 'refraction' ),
			'dynamic' => [ 'active' => true ],
		] );

		$this->add_control( 'show_count', [
			'label' => esc_html__( 'Show the number of records', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
		] );

		$this->add_control( 'per_page', [
			'label' => esc_html__( 'Rows per page', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1,
			'max' => 100,
			'default' => 10,
		] );

		$this->add_control( 'orderby', [
			'label' => esc_html__( 'Sort by', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => array_diff_key( $fields, [ '' => '', '_title' => '', '_modified' => '' ] ),
			'default' => '_created',
		] );

		$this->add_control( 'order', [
			'label' => esc_html__( 'Order', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [ 'desc' => esc_html__( 'Newest / highest first', 'refraction' ), 'asc' => esc_html__( 'Oldest / lowest first', 'refraction' ) ],
			'default' => 'desc',
		] );

		$this->add_control( 'empty_text', [
			'label' => esc_html__( 'When nothing matches', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'No records match.', 'refraction' ),
			'label_block' => true,
			'dynamic' => [ 'active' => true ],
		] );

		$this->end_controls_section();

		$this->start_controls_section( 'section_columns', [ 'label' => esc_html__( 'Columns', 'refraction' ) ] );

		$repeater = new Repeater();

		$repeater->add_control( 'col_label', [
			'label' => esc_html__( 'Heading', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Column', 'refraction' ),
			'dynamic' => [ 'active' => true ],
		] );

		$repeater->add_control( 'col_type', [
			'label' => esc_html__( 'Shows', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'text',
			'options' => [
				'text' => esc_html__( 'Text (and a second line)', 'refraction' ),
				'reference' => esc_html__( 'Reference and date booked', 'refraction' ),
				'person' => esc_html__( 'Person (initials, name, details)', 'refraction' ),
				'journey' => esc_html__( 'Journey (A, stops, B)', 'refraction' ),
				'badge' => esc_html__( 'Badge (status)', 'refraction' ),
				'money' => esc_html__( 'Amount', 'refraction' ),
				'created' => esc_html__( 'Date booked', 'refraction' ),
				'choices' => esc_html__( 'Choices (badges, a list or text)', 'refraction' ),
			],
		] );

		$repeater->add_control( 'col_field', [
			'label' => esc_html__( 'Field', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => $fields,
			'default' => '',
			'condition' => [ 'col_type!' => [ 'journey', 'created' ] ],
		] );

		foreach ( [ 'col_from' => __( 'From (A)', 'refraction' ), 'col_stops' => __( 'Stops (a repeater or one per line)', 'refraction' ), 'col_to' => __( 'To (B)', 'refraction' ) ] as $key => $label ) {
			$repeater->add_control( $key, [
				'label' => esc_html( $label ),
				'type' => Controls_Manager::SELECT,
				'options' => $fields,
				'default' => '',
				'condition' => [ 'col_type' => 'journey' ],
			] );
		}

		$repeater->add_control( 'col_sub', [
			'label' => esc_html__( 'Second line', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => $fields,
			'default' => '',
			'condition' => [ 'col_type!' => [ 'journey', 'badge' ] ],
		] );

		$repeater->add_control( 'col_look', [
			'label' => esc_html__( 'Choices look', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'badges',
			'options' => [
				'badges' => esc_html__( 'Badges', 'refraction' ),
				'list' => esc_html__( 'A list, one per line', 'refraction' ),
				'text' => esc_html__( 'Text with commas', 'refraction' ),
			],
			'condition' => [ 'col_type' => 'choices' ],
		] );

		$repeater->add_control( 'col_max', [
			'label' => esc_html__( 'Show at most (0 = all)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 50,
			'default' => 3,
			'description' => esc_html__( 'The rest show as "+4 more"; hover or tap it to read them all.', 'refraction' ),
			'condition' => [ 'col_type' => 'choices' ],
		] );

		$repeater->add_control( 'col_width', [
			'label' => esc_html__( 'Width (px, empty = automatic)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 40,
			'max' => 800,
		] );

		$repeater->add_control( 'col_align', [
			'label' => esc_html__( 'Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'default' => 'start',
			'toggle' => false,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-text-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-text-align-center' ],
				'end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-text-align-right' ],
			],
		] );

		$repeater->add_control( 'col_sort', [
			'label' => esc_html__( 'Sort by clicking the heading', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'condition' => [ 'col_type!' => [ 'journey', 'choices' ] ],
		] );

		$this->add_control( 'columns', [
			'label' => esc_html__( 'Columns (drag to reorder)', 'refraction' ),
			'type' => Controls_Manager::REPEATER,
			'fields' => $repeater->get_controls(),
			'title_field' => '{{{ col_label }}}',
			'default' => [
				[ 'col_label' => esc_html__( 'Reference', 'refraction' ), 'col_type' => 'reference', 'col_field' => '' ],
				[ 'col_label' => esc_html__( 'Created', 'refraction' ), 'col_type' => 'created' ],
				[ 'col_label' => esc_html__( 'Status', 'refraction' ), 'col_type' => 'badge', 'col_field' => '_status' ],
			],
		] );

		$this->add_control( 'reorder', [
			'label' => esc_html__( 'Viewers can drag the headings to reorder', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Their order is kept in their browser; "Reset columns" brings yours back.', 'refraction' ),
		] );

		$this->add_control( 'cards_on_phone', [
			'label' => esc_html__( 'Rows as cards on phones', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'prefix_class' => 'rf-rt-cards-',
		] );

		$this->end_controls_section();

		$this->start_controls_section( 'section_tools', [ 'label' => esc_html__( 'Toolbar and rows', 'refraction' ) ] );

		foreach ( [
			'tool_search' => __( 'Search', 'refraction' ),
			'tool_status' => __( 'Status filter', 'refraction' ),
			'tool_dates' => __( 'From / to dates', 'refraction' ),
			'tool_refresh' => __( 'Refresh button', 'refraction' ),
			'tool_export' => __( 'Export CSV button', 'refraction' ),
		] as $key => $label ) {
			$this->add_control( $key, [ 'label' => esc_html( $label ), 'type' => Controls_Manager::SWITCHER, 'default' => 'yes' ] );
		}

		$this->add_control( 'search_placeholder', [
			'label' => esc_html__( 'Search placeholder', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Search records', 'refraction' ),
			'condition' => [ 'tool_search' => 'yes' ],
		] );

		$this->add_control( 'open_panel', [
			'label' => esc_html__( 'A row opens this Off-Canvas', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => 'booking-details',
			'description' => esc_html__( 'The Panel ID of an Off-Canvas holding a Record Details widget. Empty: the row only fills Record Details widgets on the page.', 'refraction' ),
		] );

		$this->end_controls_section();

		$this->register_style_controls();
	}

	private function register_style_controls(): void {
		$this->start_controls_section( 'section_style_table', [ 'label' => esc_html__( 'Table', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_control( 'accent', [
			'label' => esc_html__( 'Accent color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Avatars, journey markers, the chosen row and the buttons.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}}' => '--rf-rec-accent: {{VALUE}};' ],
		] );

		$this->add_control( 'card_bg', [
			'label' => esc_html__( 'Background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}}' => '--rf-rt-bg: {{VALUE}};' ],
		] );

		$this->add_control( 'line_color', [
			'label' => esc_html__( 'Lines', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}}' => '--rf-rt-line: {{VALUE}};' ],
		] );

		$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => 'card_border', 'selector' => '{{WRAPPER}} .rf-rt' ] );

		$this->add_responsive_control( 'card_radius', [
			'label' => esc_html__( 'Border radius', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-rt-radius: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'card_shadow', 'selector' => '{{WRAPPER}} .rf-rt' ] );

		$this->add_group_control( Group_Control_Typography::get_type(), [
			'name' => 'title_type',
			'label' => esc_html__( 'Title', 'refraction' ),
			'selector' => '{{WRAPPER}} .rf-rt__title',
		] );

		$this->end_controls_section();

		$this->start_controls_section( 'section_style_rows', [ 'label' => esc_html__( 'Headings and rows', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_group_control( Group_Control_Typography::get_type(), [
			'name' => 'head_type',
			'label' => esc_html__( 'Headings', 'refraction' ),
			'selector' => '{{WRAPPER}} .rf-rt__table th',
		] );

		$this->add_control( 'head_color', [
			'label' => esc_html__( 'Headings color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rt__table th' => 'color: {{VALUE}};' ],
		] );

		$this->add_control( 'head_bg', [
			'label' => esc_html__( 'Headings background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rt__table thead' => 'background-color: {{VALUE}};', '{{WRAPPER}}' => '--rf-rt-head-bg: {{VALUE}};' ],
		] );

		$this->add_group_control( Group_Control_Typography::get_type(), [
			'name' => 'row_type',
			'label' => esc_html__( 'Rows', 'refraction' ),
			'selector' => '{{WRAPPER}} .rf-rt__table td',
		] );

		$this->add_control( 'row_color', [
			'label' => esc_html__( 'Rows text color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-rt__table td' => 'color: {{VALUE}};' ],
		] );

		$this->add_control( 'row_hover', [
			'label' => esc_html__( 'Row under the pointer', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}}' => '--rf-rt-hover: {{VALUE}};' ],
		] );

		$this->add_control( 'row_selected', [
			'label' => esc_html__( 'Chosen row', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}}' => '--rf-rt-selected: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'cell_padding', [
			'label' => esc_html__( 'Cell padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ '{{WRAPPER}} .rf-rt__table td, {{WRAPPER}} .rf-rt__table th' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );

		$this->add_control( 'badge_radius', [
			'label' => esc_html__( 'Badge radius', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 20 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-rec-badge-radius: {{SIZE}}{{UNIT}};' ],
		] );

		$this->end_controls_section();

		$this->register_layout_style();
		$this->register_header_style();
		$this->register_cell_style();
		$this->register_choice_style();
		$this->register_field_style();

		// The toolbar and pager buttons are the Button widget's (shared parts rule): its style settings, scoped.
		Part_Controls::add( $this, 'button', 'tbtn', [
			'section_style' => [ 'label' => esc_html__( 'Buttons (toolbar and pages)', 'refraction' ) ],
			'section_style_icon' => [ 'label' => esc_html__( 'Buttons icon', 'refraction' ) ],
		], [ 'global_defaults' => false ] );

		Part_Controls::add( $this, 'button', 'xbtn', [
			'section_style' => [ 'label' => esc_html__( 'Export CSV button', 'refraction' ) ],
			'section_style_icon' => [ 'label' => esc_html__( 'Export CSV button icon', 'refraction' ) ],
		], [ 'condition' => [ 'tool_export' => 'yes' ], 'global_defaults' => false ] );

		$this->register_foot_style();
	}

	private function color( string $id, string $label, array $selectors, array $args = [] ): void {
		$this->add_control( $id, array_merge( [ 'label' => $label, 'type' => Controls_Manager::COLOR, 'selectors' => $selectors ], $args ) );
	}

	private function typo( string $name, string $label, string $selector ): void {
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => $name, 'label' => $label, 'selector' => $selector ] );
	}

	private function px( string $id, string $label, int $max, array $selectors, array $args = [] ): void {
		$this->add_responsive_control( $id, array_merge( [
			'label' => $label,
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => $max ] ],
			'selectors' => $selectors,
		], $args ) );
	}

	private function register_layout_style(): void {
		$this->start_controls_section( 'section_style_layout', [ 'label' => esc_html__( 'Table layout', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_control( 'table_layout', [
			'label' => esc_html__( 'Column widths', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'auto',
			'options' => [
				'auto' => esc_html__( 'Fit the content', 'refraction' ),
				'fixed' => esc_html__( 'As set on each column (equal when empty)', 'refraction' ),
			],
			'selectors' => [ '{{WRAPPER}} .rf-rt__table' => 'table-layout: {{VALUE}};' ],
		] );

		$this->px( 'table_min_width', esc_html__( 'Narrowest table (scrolls sideways below it)', 'refraction' ), 2000, [ '{{WRAPPER}} .rf-rt__table' => 'min-width: {{SIZE}}{{UNIT}};' ], [ 'mobile_default' => [ 'size' => 0, 'unit' => 'px' ] ] );

		$this->add_control( 'cell_wrap', [
			'label' => esc_html__( 'Long texts in cells', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'normal',
			'options' => [
				'normal' => esc_html__( 'Wrap onto more lines', 'refraction' ),
				'nowrap' => esc_html__( 'Keep on one line', 'refraction' ),
			],
			'selectors' => [ '{{WRAPPER}} .rf-rt__table td' => 'white-space: {{VALUE}};' ],
		] );

		$this->add_control( 'cell_valign', [
			'label' => esc_html__( 'Vertical alignment in cells', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'top' => [ 'title' => esc_html__( 'Top', 'refraction' ), 'icon' => 'rficon-v-align-top' ],
				'middle' => [ 'title' => esc_html__( 'Middle', 'refraction' ), 'icon' => 'rficon-v-align-middle' ],
				'bottom' => [ 'title' => esc_html__( 'Bottom', 'refraction' ), 'icon' => 'rficon-v-align-bottom' ],
			],
			'selectors' => [ '{{WRAPPER}} .rf-rt__table td' => 'vertical-align: {{VALUE}};' ],
		] );

		$this->color( 'row_stripe', esc_html__( 'Every other row', 'refraction' ), [ '{{WRAPPER}} .rf-rt__table tbody tr.rf-rec-row:nth-child(even) td' => 'background-color: {{VALUE}};' ] );
		$this->color( 'col_lines', esc_html__( 'Lines between columns', 'refraction' ), [ '{{WRAPPER}} .rf-rt__table td:not(:last-child), {{WRAPPER}} .rf-rt__table th:not(:last-child)' => 'border-inline-end: 1px solid {{VALUE}};' ] );
		$this->px( 'row_line_width', esc_html__( 'Lines between rows (width)', 'refraction' ), 6, [ '{{WRAPPER}} .rf-rt__table td, {{WRAPPER}} .rf-rt__table th' => 'border-bottom-width: {{SIZE}}{{UNIT}};' ] );

		$this->add_responsive_control( 'parts_padding', [
			'label' => esc_html__( 'Space around the title, filters and page bar', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'separator' => 'before',
			'selectors' => [ '{{WRAPPER}} .rf-rt__top, {{WRAPPER}} .rf-rt__filters, {{WRAPPER}} .rf-rt__foot' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );

		$this->px( 'tools_gap', esc_html__( 'Space between buttons and filters', 'refraction' ), 40, [ '{{WRAPPER}} .rf-rt__actions, {{WRAPPER}} .rf-rt__filters, {{WRAPPER}} .rf-rt__pager' => 'gap: {{SIZE}}{{UNIT}};' ] );
		$this->color( 'title_color', esc_html__( 'Title color', 'refraction' ), [ '{{WRAPPER}} .rf-rt__title' => 'color: {{VALUE}};' ] );
		$this->color( 'count_color', esc_html__( 'Count color', 'refraction' ), [ '{{WRAPPER}} .rf-rt__count' => 'color: {{VALUE}};' ] );
		$this->color( 'count_bg', esc_html__( 'Count background', 'refraction' ), [ '{{WRAPPER}} .rf-rt__count' => 'background-color: {{VALUE}};' ] );

		$this->end_controls_section();
	}

	private function register_header_style(): void {
		$this->start_controls_section( 'section_style_head', [ 'label' => esc_html__( 'Table header', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->color( 'head_line', esc_html__( 'Line under the header', 'refraction' ), [ '{{WRAPPER}} .rf-rt__table th' => 'border-bottom-color: {{VALUE}};' ] );
		$this->px( 'head_line_width', esc_html__( 'Line under the header (width)', 'refraction' ), 6, [ '{{WRAPPER}} .rf-rt__table th' => 'border-bottom-width: {{SIZE}}{{UNIT}}; border-bottom-style: solid;' ] );
		$this->color( 'head_hover', esc_html__( 'Sortable heading under the pointer', 'refraction' ), [ '{{WRAPPER}} .rf-rt__sort:hover, {{WRAPPER}} .rf-rt__sort:focus-visible' => 'color: {{VALUE}};' ] );
		$this->color( 'head_arrow', esc_html__( 'Sort arrow', 'refraction' ), [ '{{WRAPPER}} .rf-rt__table' => '--rf-rt-arrow: {{VALUE}};' ] );

		$this->add_responsive_control( 'head_padding', [
			'label' => esc_html__( 'Header cell padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ '{{WRAPPER}} .rf-rt__table th' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );

		$this->add_control( 'head_sticky', [
			'label' => esc_html__( 'Header stays in view while the rows scroll', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'prefix_class' => 'rf-rt-sticky-',
			'description' => esc_html__( 'Set a Table height below: the rows then scroll inside the table under the header.', 'refraction' ),
		] );

		$this->px( 'table_height', esc_html__( 'Table height (rows scroll inside)', 'refraction' ), 1600, [ '{{WRAPPER}} .rf-rt__scroll' => 'max-height: {{SIZE}}{{UNIT}}; overflow-y: auto;' ], [ 'size_units' => [ 'px', 'vh' ], 'range' => [ 'px' => [ 'min' => 0, 'max' => 1600 ], 'vh' => [ 'min' => 0, 'max' => 100 ] ] ] );

		$this->end_controls_section();
	}

	private function register_cell_style(): void {
		$this->start_controls_section( 'section_style_cells', [ 'label' => esc_html__( 'Cell texts', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->typo( 'main_type', esc_html__( 'Main line', 'refraction' ), '{{WRAPPER}} .rf-rt__table .rf-rec-main' );
		$this->color( 'main_color', esc_html__( 'Main line color', 'refraction' ), [ '{{WRAPPER}} .rf-rt__table .rf-rec-main' => 'color: {{VALUE}};' ] );
		$this->typo( 'sub_type', esc_html__( 'Second line', 'refraction' ), '{{WRAPPER}} .rf-rt__table .rf-rec-sub' );
		$this->color( 'sub_color', esc_html__( 'Second line color', 'refraction' ), [ '{{WRAPPER}} .rf-rt__table .rf-rec-sub' => 'color: {{VALUE}};' ] );
		$this->color( 'ref_color', esc_html__( 'Reference color', 'refraction' ), [ '{{WRAPPER}} .rf-rt__table .rf-rec-ref .rf-rec-main' => 'color: {{VALUE}};' ], [ 'separator' => 'before' ] );
		$this->color( 'money_color', esc_html__( 'Amount color', 'refraction' ), [ '{{WRAPPER}} .rf-rt__table .rf-rec-money .rf-rec-main' => 'color: {{VALUE}};' ] );
		$this->color( 'empty_color', esc_html__( 'Empty cell dash', 'refraction' ), [ '{{WRAPPER}} .rf-rt__table td > .rf-rec-muted' => 'color: {{VALUE}};' ] );
		$this->color( 'avatar_color', esc_html__( 'Initials color', 'refraction' ), [ '{{WRAPPER}} .rf-rt__table .rf-rec-avatar' => 'color: {{VALUE}};' ], [ 'separator' => 'before' ] );
		$this->color( 'avatar_bg', esc_html__( 'Initials background', 'refraction' ), [ '{{WRAPPER}} .rf-rt__table .rf-rec-avatar' => 'background-color: {{VALUE}};' ] );
		$this->px( 'avatar_size', esc_html__( 'Initials size', 'refraction' ), 80, [ '{{WRAPPER}} .rf-rt__table .rf-rec-avatar' => 'width: {{SIZE}}{{UNIT}}; height: {{SIZE}}{{UNIT}};' ] );
		$this->color( 'journey_color', esc_html__( 'Journey markers and line', 'refraction' ), [ '{{WRAPPER}} .rf-rt__table .rf-rec-journey' => '--rf-rec-accent: {{VALUE}};' ], [ 'separator' => 'before' ] );
		$this->typo( 'badge_type', esc_html__( 'Status badge', 'refraction' ), '{{WRAPPER}} .rf-rt__table .rf-rec-badge' );
		$this->add_responsive_control( 'badge_padding', [
			'label' => esc_html__( 'Status badge padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ '{{WRAPPER}} .rf-rt__table .rf-rec-badge' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );

		$this->end_controls_section();
	}

	private function register_choice_style(): void {
		$this->start_controls_section( 'section_style_choices', [
			'label' => esc_html__( 'Choices in cells', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
		] );

		$this->add_control( 'choices_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'For columns showing "Choices (badges, a list or text)", such as a Choices (many) field.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );

		$this->typo( 'chip_type', esc_html__( 'Choices', 'refraction' ), '{{WRAPPER}} .rf-rec-choice' );
		$this->color( 'chip_color', esc_html__( 'Text color', 'refraction' ), [ '{{WRAPPER}} .rf-rec-choice' => 'color: {{VALUE}};' ] );
		$this->color( 'chip_bg', esc_html__( 'Badge background', 'refraction' ), [ '{{WRAPPER}} .rf-rec-choices.is-badges .rf-rec-choice' => 'background-color: {{VALUE}};' ] );
		$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => 'chip_border', 'label' => esc_html__( 'Badge border', 'refraction' ), 'selector' => '{{WRAPPER}} .rf-rec-choices.is-badges .rf-rec-choice' ] );
		$this->px( 'chip_radius', esc_html__( 'Badge radius', 'refraction' ), 40, [ '{{WRAPPER}} .rf-rec-choices.is-badges .rf-rec-choice' => 'border-radius: {{SIZE}}{{UNIT}};' ] );
		$this->add_responsive_control( 'chip_padding', [
			'label' => esc_html__( 'Badge padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ '{{WRAPPER}} .rf-rec-choices.is-badges .rf-rec-choice' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->px( 'chip_gap', esc_html__( 'Space between them', 'refraction' ), 30, [ '{{WRAPPER}} .rf-rec-choices' => 'gap: {{SIZE}}{{UNIT}};' ] );
		$this->color( 'list_marker', esc_html__( 'List marker', 'refraction' ), [ '{{WRAPPER}} .rf-rec-choices.is-list .rf-rec-choice::before' => 'background-color: {{VALUE}};' ] );
		$this->color( 'more_color', esc_html__( '"+N more" text', 'refraction' ), [ '{{WRAPPER}} .rf-rec-choice.is-more' => 'color: {{VALUE}};' ], [ 'separator' => 'before' ] );
		$this->color( 'more_bg', esc_html__( '"+N more" background', 'refraction' ), [ '{{WRAPPER}} .rf-rec-choice.is-more' => 'background-color: {{VALUE}};' ] );

		$this->end_controls_section();
	}

	private function register_field_style(): void {
		$this->start_controls_section( 'section_style_fields', [
			'label' => esc_html__( 'Search, dropdown and dates', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
		] );

		$fields = '{{WRAPPER}} .rf-rt__filters select, {{WRAPPER}} .rf-rt__filters input';

		$this->typo( 'input_type', esc_html__( 'Text', 'refraction' ), $fields );
		$this->color( 'input_color', esc_html__( 'Text color', 'refraction' ), [ $fields => 'color: {{VALUE}};' ] );
		$this->color( 'input_placeholder', esc_html__( 'Placeholder color', 'refraction' ), [ '{{WRAPPER}} .rf-rt__filters input::placeholder' => 'color: {{VALUE}};' ] );
		$this->color( 'input_bg', esc_html__( 'Background', 'refraction' ), [ $fields => 'background-color: {{VALUE}};' ] );
		$this->color( 'input_border', esc_html__( 'Border color', 'refraction' ), [ $fields => 'border-color: {{VALUE}};' ] );
		$this->color( 'input_focus', esc_html__( 'Border color when typing', 'refraction' ), [ '{{WRAPPER}} .rf-rt__filters select:focus-visible, {{WRAPPER}} .rf-rt__filters input:focus-visible' => 'border-color: {{VALUE}}; outline-color: {{VALUE}};' ] );
		$this->px( 'input_radius', esc_html__( 'Corner radius', 'refraction' ), 40, [ $fields => 'border-radius: {{SIZE}}{{UNIT}};' ] );
		$this->px( 'input_height', esc_html__( 'Height', 'refraction' ), 80, [ $fields => 'min-height: {{SIZE}}{{UNIT}};' ] );
		$this->px( 'search_width', esc_html__( 'Search width', 'refraction' ), 800, [ '{{WRAPPER}} .rf-rt__search' => 'max-width: {{SIZE}}{{UNIT}}; flex-basis: {{SIZE}}{{UNIT}};' ], [ 'condition' => [ 'tool_search' => 'yes' ] ] );
		$this->color( 'search_icon', esc_html__( 'Search icon', 'refraction' ), [ '{{WRAPPER}} .rf-rt__search svg' => 'fill: {{VALUE}};' ], [ 'condition' => [ 'tool_search' => 'yes' ] ] );
		$this->color( 'date_label', esc_html__( '"From" and "To" words', 'refraction' ), [ '{{WRAPPER}} .rf-rt__date > span' => 'color: {{VALUE}};' ], [ 'condition' => [ 'tool_dates' => 'yes' ] ] );

		$this->end_controls_section();
	}

	private function register_foot_style(): void {
		$this->start_controls_section( 'section_style_foot', [ 'label' => esc_html__( 'Page bar', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->typo( 'foot_type', esc_html__( 'Text', 'refraction' ), '{{WRAPPER}} .rf-rt__foot' );
		$this->color( 'foot_color', esc_html__( 'Text color', 'refraction' ), [ '{{WRAPPER}} .rf-rt__foot' => 'color: {{VALUE}};' ] );
		$this->color( 'foot_bg', esc_html__( 'Background', 'refraction' ), [ '{{WRAPPER}} .rf-rt__foot' => 'background-color: {{VALUE}};' ] );
		$this->color( 'empty_text_color', esc_html__( '"When nothing matches" text', 'refraction' ), [ '{{WRAPPER}} .rf-rec-empty-row td' => 'color: {{VALUE}};' ] );

		$this->end_controls_section();
	}

	/** A toolbar or pager button: the Button widget's markup inside its part, so the part's style settings reach it. */
	private static function button( string $part, string $class, string $text, string $icon = '', array $attrs = [] ): string {
		$html = '<button type="button" class="refraction-button refraction-size-sm rf-rt__btn ' . esc_attr( $class ) . '"';

		foreach ( $attrs as $name => $value ) {
			$html .= true === $value ? ' ' . esc_attr( $name ) : ' ' . esc_attr( $name ) . '="' . esc_attr( $value ) . '"';
		}

		$html .= '><span class="refraction-button-content-wrapper">';
		$html .= '' !== $icon ? '<span class="refraction-button-icon">' . Records_View::icon( $icon ) . '</span>' : '';
		$html .= '' !== $text ? '<span class="refraction-button-text">' . esc_html( $text ) . '</span>' : '';

		return '<div class="rf-part rf-part--button ' . esc_attr( Part_Controls::scope( $part ) ) . '">' . $html . '</span></button></div>';
	}

	/** The settings the script sends back with every request, signed so they cannot be changed in the browser. */
	private function config( array $s ): array {
		$cols = [];

		foreach ( (array) ( $s['columns'] ?? [] ) as $col ) {
			$cols[] = [
				't' => (string) ( $col['col_type'] ?? 'text' ),
				'label' => (string) ( $col['col_label'] ?? '' ),
				'f' => (string) ( $col['col_field'] ?? '' ),
				'sub' => (string) ( $col['col_sub'] ?? '' ),
				'from' => (string) ( $col['col_from'] ?? '' ),
				'stops' => (string) ( $col['col_stops'] ?? '' ),
				'to' => (string) ( $col['col_to'] ?? '' ),
				'al' => in_array( $col['col_align'] ?? '', [ 'center', 'end' ], true ) ? $col['col_align'] : 'start',
				'look' => in_array( $col['col_look'] ?? '', [ 'list', 'text' ], true ) ? $col['col_look'] : 'badges',
				'max' => max( 0, min( 50, (int) ( $col['col_max'] ?? 3 ) ) ),
			];
		}

		return [
			'c' => (string) ( $s['collection'] ?? '' ),
			'a' => array_key_exists( (string) ( $s['access'] ?? '' ), Records_View::access_options() ) ? $s['access'] : 'admins',
			'pp' => max( 1, min( 100, (int) ( $s['per_page'] ?? 10 ) ) ),
			'ob' => (string) ( $s['orderby'] ?? '_created' ),
			'o' => 'asc' === ( $s['order'] ?? '' ) ? 'asc' : 'desc',
			'empty' => (string) ( $s['empty_text'] ?? '' ),
			'cols' => $cols,
		];
	}

	/** The query key a column sorts by, or '' when it cannot be sorted. */
	private static function sort_key( array $col, array $definition ): string {
		if ( 'yes' !== ( $col['col_sort'] ?? '' ) ) {
			return '';
		}

		$type = (string) ( $col['col_type'] ?? 'text' );
		$key = (string) ( $col['col_field'] ?? '' );

		if ( 'created' === $type || ( 'reference' === $type && in_array( $key, [ '', '_title', '_reference' ], true ) ) || in_array( $key, [ '_created', '_reference' ], true ) ) {
			return '_created';
		}

		if ( '_status' === $key || ( 'badge' === $type && '' === $key ) ) {
			return '_status';
		}

		$field = Records_View::field( $definition, $key );

		return $field && \Refraction\Modules\FormBuilder\Classes\Schema::is_scalar_type( $field['type'] ) ? $key : '';
	}

	private function is_editor(): bool {
		return Plugin::$instance->editor && Plugin::$instance->editor->is_edit_mode();
	}

	protected function render() {
		$s = $this->get_settings_for_display();
		$config = $this->config( $s );
		$definition = '' !== $config['c'] ? Records_View::collections()->get( $config['c'] ) : null;

		if ( ! $definition ) {
			if ( $this->is_editor() ) {
				echo '<div class="rf-rec-placeholder">' . esc_html__( 'Records Table: choose a collection in Content > Records.', 'refraction' ) . '</div>';
			}

			return;
		}

		if ( ! Records_View::can_view( $config['a'] ) ) {
			if ( '' !== (string) ( $s['denied_text'] ?? '' ) ) {
				echo '<div class="rf-rec-denied">' . esc_html( $s['denied_text'] ) . '</div>';
			}

			return;
		}

		$signed = Records_View::sign( $config );
		$args = Records_View::query_args( $config, [] );
		$rows = Records_View::rows( $definition, $config, $args );
		$cols = Records_View::columns( $config );
		$settings_cols = array_values( (array) ( $s['columns'] ?? [] ) );
		$sort = '_created' === $config['ob'] ? '_created' : $config['ob'];

		$this->add_render_attribute( 'wrap', [
			'class' => 'rf-rt',
			'data-config' => $signed['config'],
			'data-sig' => $signed['sig'],
			'data-panel' => sanitize_key( (string) ( $s['open_panel'] ?? '' ) ),
			'data-reorder' => 'yes' === ( $s['reorder'] ?? '' ) ? 'yes' : 'no',
			'data-key' => 'rf-rt-' . $this->get_id() . '-' . substr( md5( wp_json_encode( array_column( $cols, 'label' ) ) ), 0, 8 ),
			'data-sort' => $sort,
			'data-order' => $config['o'],
		] + Records_View::ajax_attributes() );
		?>
		<div <?php $this->print_render_attribute_string( 'wrap' ); ?>>
			<div class="rf-rt__top">
				<?php if ( '' !== (string) ( $s['title'] ?? '' ) ) : ?>
					<h3 class="rf-rt__title"><?php echo esc_html( $s['title'] ); ?><?php if ( 'yes' === ( $s['show_count'] ?? '' ) ) : ?> <span class="rf-rt__count"><?php echo (int) $rows['total']; ?></span><?php endif; ?></h3>
				<?php endif; ?>
				<div class="rf-rt__actions">
					<?php if ( 'yes' === ( $s['reorder'] ?? '' ) ) : ?>
						<?php echo self::button( 'tbtn', 'rf-rt__reset', __( 'Reset columns', 'refraction' ), '', [ 'hidden' => true ] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					<?php endif; ?>
					<?php if ( 'yes' === ( $s['tool_refresh'] ?? '' ) ) : ?>
						<?php echo self::button( 'tbtn', 'rf-rt__refresh', __( 'Refresh', 'refraction' ), 'refresh' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					<?php endif; ?>
					<?php if ( 'yes' === ( $s['tool_export'] ?? '' ) ) : ?>
						<?php echo self::button( 'xbtn', 'rf-rt__export is-primary', __( 'Export CSV', 'refraction' ), 'download' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					<?php endif; ?>
				</div>
			</div>
			<?php if ( 'yes' === ( $s['tool_search'] ?? '' ) || 'yes' === ( $s['tool_status'] ?? '' ) || 'yes' === ( $s['tool_dates'] ?? '' ) ) : ?>
				<div class="rf-rt__filters" role="search">
					<?php if ( 'yes' === ( $s['tool_search'] ?? '' ) ) : ?>
						<label class="rf-rt__search"><?php echo Records_View::icon( 'search' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><input type="search" name="search" placeholder="<?php echo esc_attr( (string) ( $s['search_placeholder'] ?? '' ) ); ?>" aria-label="<?php echo esc_attr__( 'Search', 'refraction' ); ?>"></label>
					<?php endif; ?>
					<?php if ( 'yes' === ( $s['tool_status'] ?? '' ) ) : ?>
						<select name="status" aria-label="<?php echo esc_attr__( 'Status', 'refraction' ); ?>">
							<option value=""><?php echo esc_html__( 'All statuses', 'refraction' ); ?></option>
							<?php foreach ( $definition['statuses'] as $status ) : ?>
								<option value="<?php echo esc_attr( $status['key'] ); ?>"><?php echo esc_html( $status['label'] ); ?></option>
							<?php endforeach; ?>
						</select>
					<?php endif; ?>
					<?php if ( 'yes' === ( $s['tool_dates'] ?? '' ) ) : ?>
						<label class="rf-rt__date"><span><?php echo esc_html__( 'From', 'refraction' ); ?></span><input type="date" name="from"></label>
						<label class="rf-rt__date"><span><?php echo esc_html__( 'To', 'refraction' ); ?></span><input type="date" name="to"></label>
					<?php endif; ?>
					<?php echo self::button( 'tbtn', 'rf-rt__clear', __( 'Clear', 'refraction' ), '', [ 'hidden' => true ] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				</div>
			<?php endif; ?>
			<div class="rf-rt__scroll">
				<table class="rf-rt__table">
					<colgroup>
						<?php foreach ( $cols as $i => $col ) : ?>
							<?php $width = (int) ( $settings_cols[ $i ]['col_width'] ?? 0 ); ?>
							<col data-col="<?php echo (int) $i; ?>"<?php echo $width ? ' style="width:' . (int) $width . 'px"' : ''; ?>>
						<?php endforeach; ?>
					</colgroup>
					<thead>
						<tr>
							<?php foreach ( $cols as $i => $col ) : ?>
								<?php
								$key = self::sort_key( $settings_cols[ $i ] ?? [], $definition );
								$align = in_array( $settings_cols[ $i ]['col_align'] ?? '', [ 'center', 'end' ], true ) ? $settings_cols[ $i ]['col_align'] : 'start';
								$sorted = '' !== $key && $key === $sort;
								?>
								<th scope="col" data-col="<?php echo (int) $i; ?>" data-align="<?php echo esc_attr( $align ); ?>"<?php echo '' !== $key ? ' data-sort="' . esc_attr( $key ) . '" aria-sort="' . ( $sorted ? ( 'asc' === $config['o'] ? 'ascending' : 'descending' ) : 'none' ) . '"' : ''; ?><?php echo 'yes' === ( $s['reorder'] ?? '' ) ? ' draggable="true"' : ''; ?>>
									<?php if ( '' !== $key ) : ?>
										<button type="button" class="rf-rt__sort"><?php echo esc_html( (string) ( $col['label'] ?? '' ) ); ?><span class="rf-rt__arrow" aria-hidden="true"></span></button>
									<?php else : ?>
										<span><?php echo esc_html( (string) ( $col['label'] ?? '' ) ); ?></span>
									<?php endif; ?>
								</th>
							<?php endforeach; ?>
						</tr>
					</thead>
					<tbody aria-live="polite"><?php echo $rows['html']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped in Records_View::rows(). ?></tbody>
				</table>
			</div>
			<div class="rf-rt__foot">
				<span class="rf-rt__summary"><?php echo esc_html( $rows['summary'] ); ?></span>
				<div class="rf-rt__pager">
					<?php echo self::button( 'tbtn', 'rf-rt__prev', '', 'chevron-left', [ 'aria-label' => __( 'Previous page', 'refraction' ), 'disabled' => true ] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					<span class="rf-rt__page">
						<?php
						/* translators: 1: page, 2: number of pages. */
						echo esc_html( sprintf( __( 'Page %1$d of %2$d', 'refraction' ), 1, $rows['pages'] ) );
						?>
					</span>
					<?php echo self::button( 'tbtn', 'rf-rt__next', '', 'chevron-right', array_filter( [ 'aria-label' => __( 'Next page', 'refraction' ), 'disabled' => $rows['pages'] <= 1 ] ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				</div>
			</div>
		</div>
		<?php
	}
}

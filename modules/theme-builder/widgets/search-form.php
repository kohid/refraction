<?php
namespace Refraction\Modules\ThemeBuilder\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Typography;
use Refraction\Icons_Manager;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Includes\Widgets\Parts\Part_Style;
use Refraction\Modules\ThemeBuilder\Classes\Live_Search;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Search Form: a search box that sends visitors to the Search Results page.
 *
 * 0.236.0: eight layouts (`skin`, its saved name), six looks, the Button widget's settings for the button (`btn`), and
 * a dropdown with results while somebody types (Live_Search) and searches to try before they do. The dropdown, the
 * icon that opens the field and the full-screen search are assets/js/frontend/search-form.js; without the script the
 * form still searches. docs/refraction/search-form.md.
 */
class Search_Form extends Theme_Widget_Base {

	const S = '{{WRAPPER}} .refraction-theme-search';

	/** Stands for the button's words until its markup is made. */
	const MARK = 'rfsearchwords';

	const GLASS = '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
	const CROSS = '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

	/** Layouts whose button opens the field. */
	const OPENS = [ 'expand', 'overlay' ];

	public function get_name() {
		return 'theme-search-form';
	}

	public function get_title() {
		return esc_html__( 'Search Form', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-site-search';
	}

	public function get_keywords() {
		return [ 'search', 'form', 'find', 'query', 'live', 'results', 'suggestions', 'dropdown' ];
	}

	public function get_style_depends(): array {
		return array_merge( parent::get_style_depends(), Part_Controls::style_depends( 'button' ) );
	}

	public function get_script_depends(): array {
		return [ 'refraction-anime' ];
	}

	protected function register_controls() {
		$this->form_controls();
		$this->results_controls();
		$this->try_controls();
		$this->button_controls( [ 'section_button' ] );

		$this->layout_style();
		$this->input_style();
		$this->button_controls( [ 'section_style', 'section_style_icon' ] );
		$this->overlay_style();
		$this->results_style();
		$this->try_style();
	}

	// ------------------------------------------------------------------ content

	private function form_controls(): void {
		$this->start_controls_section( 'section_content', [ 'label' => esc_html__( 'Search Form', 'refraction' ) ] );

		$this->add_control( 'skin', [
			'label' => esc_html__( 'Layout', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [
				'classic' => esc_html__( 'Field, then button', 'refraction' ),
				'joined' => esc_html__( 'Field and button joined', 'refraction' ),
				'inside' => esc_html__( 'Button inside the field', 'refraction' ),
				'minimal' => esc_html__( 'Icon inside the field', 'refraction' ),
				'line' => esc_html__( 'Only a line', 'refraction' ),
				'stacked' => esc_html__( 'Button under the field', 'refraction' ),
				'expand' => esc_html__( 'Icon that opens the field', 'refraction' ),
				'overlay' => esc_html__( 'Icon that opens a full screen', 'refraction' ),
			],
			'default' => 'classic',
			'render_type' => 'template',
			'prefix_class' => 'refraction-theme-search--',
		] );

		$this->add_control( 'look', [
			'label' => esc_html__( 'Look', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [
				'' => esc_html__( 'Plain', 'refraction' ),
				'pill' => esc_html__( 'Rounded', 'refraction' ),
				'soft' => esc_html__( 'Soft fill', 'refraction' ),
				'raised' => esc_html__( 'Raised', 'refraction' ),
				'glass' => esc_html__( 'Glass (over a picture)', 'refraction' ),
				'dark' => esc_html__( 'Dark', 'refraction' ),
			],
			'default' => '',
			'description' => esc_html__( 'A start for the field, the button and the results. Everything you set in Style comes first.', 'refraction' ),
			'prefix_class' => 'refraction-theme-search-look-',
		] );

		$this->add_control( 'placeholder', [
			'label' => esc_html__( 'Placeholder', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Search…', 'refraction' ),
			'dynamic' => [ 'active' => true ],
		] );

		$this->add_control( 'post_type', [
			'label' => esc_html__( 'Search In', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [ '' => esc_html__( 'Everything', 'refraction' ) ] + Live_Search::types(),
			'default' => '',
		] );

		$this->add_control( 'field_icon', [
			'label' => esc_html__( 'Icon In The Field', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
		] );

		$this->add_control( 'field_icon_own', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'skin' => 'inline',
			'label_block' => false,
			'description' => esc_html__( 'Empty: a magnifying glass.', 'refraction' ),
			'condition' => [ 'field_icon' => 'yes' ],
		] );

		$this->add_control( 'clear', [
			'label' => esc_html__( 'Clear Button', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'description' => esc_html__( 'A cross that empties the field. It shows once something is typed.', 'refraction' ),
		] );

		$this->add_control( 'button_shows', [
			'label' => esc_html__( 'Button Shows', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [
				'' => esc_html__( 'What suits the layout', 'refraction' ),
				'text' => esc_html__( 'Words', 'refraction' ),
				'icon' => esc_html__( 'Icon', 'refraction' ),
				'both' => esc_html__( 'Icon and words', 'refraction' ),
				'none' => esc_html__( 'No button (Enter searches)', 'refraction' ),
			],
			'default' => '',
			'description' => esc_html__( 'Its words and icon are in the Button section. No icon chosen: a magnifying glass. A button that opens the field always shows.', 'refraction' ),
		] );

		$this->add_control( 'overlay_title', [
			'label' => esc_html__( 'Title Above The Field', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'What are you looking for?', 'refraction' ),
			'label_block' => true,
			'dynamic' => [ 'active' => true ],
			'condition' => [ 'skin' => 'overlay' ],
		] );

		$this->add_control( 'edit_open', [
			'label' => esc_html__( 'Show It Open While Editing', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Only in Edit Mode, so you can style it. Visitors press the icon.', 'refraction' ),
			'condition' => [ 'skin' => self::OPENS ],
		] );

		$this->end_controls_section();
	}

	private function results_controls(): void {
		$this->start_controls_section( 'section_live', [ 'label' => esc_html__( 'Results While Typing', 'refraction' ) ] );

		$on = [ 'condition' => [ 'live' => 'yes' ] ];

		$this->add_control( 'live', [
			'label' => esc_html__( 'Results In A Dropdown', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'description' => esc_html__( 'Shows what the site has under the field while somebody types. Pressing Enter still opens the Search Results page.', 'refraction' ),
		] );

		$this->add_control( 'live_open', [
			'label' => esc_html__( 'Show Them While Editing', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Only in Edit Mode: your newest content stands in for results, so you can style them.', 'refraction' ),
		] + $on );

		$this->add_control( 'live_count', [
			'label' => esc_html__( 'How Many', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1,
			'max' => Live_Search::MOST,
			'default' => 6,
		] + $on );

		$this->add_control( 'live_from', [
			'label' => esc_html__( 'Letters Before It Starts', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1,
			'max' => 10,
			'default' => 2,
		] + $on );

		$this->add_control( 'live_layout', [
			'label' => esc_html__( 'Results Layout', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [
				'list' => esc_html__( 'List', 'refraction' ),
				'lines' => esc_html__( 'List with lines', 'refraction' ),
				'cards' => esc_html__( 'Cards', 'refraction' ),
			],
			'default' => 'list',
		] + $on );

		$this->add_responsive_control( 'live_columns', [
			'label' => esc_html__( 'Columns', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1,
			'max' => 6,
			'default' => 3,
			'tablet_default' => 3,
			'mobile_default' => 2,
			'selectors' => [ self::S . '__panel' => '--sf-cols: {{VALUE}};' ],
			'condition' => [ 'live' => 'yes', 'live_layout' => 'cards' ],
		] );

		$this->add_control( 'live_group', [
			'label' => esc_html__( 'Group By Kind', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'description' => esc_html__( 'Pages, posts and products under their own names.', 'refraction' ),
			'condition' => [ 'live' => 'yes', 'post_type' => '' ],
		] );

		foreach ( [
			'image' => [ esc_html__( 'Image', 'refraction' ), 'yes' ],
			'kind' => [ esc_html__( 'Kind (Page, Post…)', 'refraction' ), 'yes' ],
			'date' => [ esc_html__( 'Date', 'refraction' ), '' ],
			'excerpt' => [ esc_html__( 'Excerpt', 'refraction' ), '' ],
			'price' => [ esc_html__( 'Price (products)', 'refraction' ), 'yes' ],
			'mark' => [ esc_html__( 'Highlight The Typed Words', 'refraction' ), 'yes' ],
		] as $id => [ $label, $default ] ) {
			$this->add_control( 'live_' . $id, [ 'label' => $label, 'type' => Controls_Manager::SWITCHER, 'default' => $default ] + $on );
		}

		$this->add_control( 'live_none', [
			'label' => esc_html__( 'When Nothing Is Found', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'default' => esc_html__( 'Nothing found. Try another word.', 'refraction' ),
			'separator' => 'before',
		] + $on );

		$this->add_control( 'live_all', [
			'label' => esc_html__( 'Link To All Results', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'default' => esc_html__( 'See all results', 'refraction' ),
			'description' => esc_html__( 'Shows when there are more than the dropdown holds. Empty: no link.', 'refraction' ),
		] + $on );

		$this->end_controls_section();
	}

	private function try_controls(): void {
		$this->start_controls_section( 'section_try', [ 'label' => esc_html__( 'Searches To Try', 'refraction' ) ] );

		$this->add_control( 'try_words', [
			'label' => esc_html__( 'Words', 'refraction' ),
			'type' => Controls_Manager::TEXTAREA,
			'rows' => 4,
			'default' => '',
			'placeholder' => esc_html__( 'One on each line', 'refraction' ),
			'description' => esc_html__( 'Words people can press instead of typing. One on each line.', 'refraction' ),
		] );

		$this->add_control( 'try_title', [
			'label' => esc_html__( 'Title', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Try searching for', 'refraction' ),
			'condition' => [ 'try_words!' => '' ],
		] );

		$this->add_control( 'try_place', [
			'label' => esc_html__( 'Show Them', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [
				'panel' => esc_html__( 'In the dropdown, before typing', 'refraction' ),
				'under' => esc_html__( 'Always, under the field', 'refraction' ),
			],
			'default' => 'panel',
			'condition' => [ 'try_words!' => '' ],
		] );

		$this->end_controls_section();
	}

	/** The Button widget's settings. */
	private function button_controls( array $sections ): void {
		$labels = [
			'section_button' => esc_html__( 'Button', 'refraction' ),
			'section_style' => esc_html__( 'Button', 'refraction' ),
			'section_style_icon' => esc_html__( 'Button icon', 'refraction' ),
		];

		Part_Controls::add( $this, 'button', 'btn', array_map( static fn( $label ) => [ 'label' => $label ], array_intersect_key( $labels, array_flip( $sections ) ) ), [
			'defaults' => [ 'text' => esc_html__( 'Search', 'refraction' ) ],
			'exclude' => [ 'link', 'align' ],
			// It starts in the look's colors, or in Site Settings > Buttons.
			'global_defaults' => false,
		] );
	}

	// ------------------------------------------------------------------ style

	/** A size setting. */
	private function size( string $id, string $label, string $selector, string $css, int $min, int $max, array $more = [] ): void {
		$this->add_responsive_control( $id, [
			'label' => $label,
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem', 'custom' ],
			'range' => [ 'px' => [ 'min' => $min, 'max' => $max ], 'em' => [ 'max' => 10, 'step' => 0.1 ], 'rem' => [ 'max' => 10, 'step' => 0.1 ] ],
			'selectors' => [ $selector => $css ],
		] + $more );
	}

	private function color( string $id, string $label, string $selector, string $css, array $more = [] ): void {
		$this->add_control( $id, [ 'label' => $label, 'type' => Controls_Manager::COLOR, 'selectors' => [ $selector => $css ] ] + $more );
	}

	private function style( string $id, string $label, array $more = [] ): void {
		$this->start_controls_section( $id, [ 'label' => $label, 'tab' => Controls_Manager::TAB_STYLE ] + $more );
	}

	private function layout_style(): void {
		$this->style( 'section_style_layout', esc_html__( 'Layout', 'refraction' ) );

		$this->size( 'form_width', esc_html__( 'Width', 'refraction' ), self::S, '--sf-width: {{SIZE}}{{UNIT}};', 120, 1200, [
			'size_units' => [ 'px', '%', 'em', 'rem', 'vw', 'custom' ],
			'description' => esc_html__( 'Never wider than its place, or than the screen.', 'refraction' ),
		] );

		$this->add_responsive_control( 'form_align', [
			'label' => esc_html__( 'Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
				'end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
			],
			'selectors_dictionary' => [
				'start' => 'margin-inline: 0 auto;',
				'center' => 'margin-inline: auto;',
				'end' => 'margin-inline: auto 0;',
			],
			'selectors' => [ self::S => '{{VALUE}}' ],
		] );

		$this->size( 'form_gap', esc_html__( 'Space Between Field And Button', 'refraction' ), self::S, '--sf-gap: {{SIZE}}{{UNIT}};', 0, 60, [
			'condition' => [ 'skin' => [ 'classic', 'stacked' ] ],
		] );

		$this->add_control( 'form_flip', [
			'label' => esc_html__( 'Button First', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'return_value' => 'yes',
			'prefix_class' => 'refraction-theme-search-flip-',
			'condition' => [ 'skin' => [ 'classic', 'joined', 'inside', 'minimal', 'line' ] ],
		] );

		$this->end_controls_section();
	}

	private function input_style(): void {
		$field = self::S . '__field';
		$this->style( 'section_style_input', esc_html__( 'Input', 'refraction' ) );

		$this->add_responsive_control( 'height', [
			'label' => esc_html__( 'Height', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'custom' ],
			'range' => [ 'px' => [ 'min' => 20, 'max' => 120 ] ],
			'selectors' => [ self::S => '--sf-height: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'input_typography', 'selector' => self::S . '__input' ] );

		$this->start_controls_tabs( 'input_tabs' );
		$this->start_controls_tab( 'input_normal', [ 'label' => esc_html__( 'Normal', 'refraction' ) ] );
		$this->color( 'input_color', esc_html__( 'Text Color', 'refraction' ), $field, 'color: {{VALUE}};' );
		$this->color( 'input_placeholder_color', esc_html__( 'Placeholder Color', 'refraction' ), self::S . '__input::placeholder', 'color: {{VALUE}}; opacity: 1;' );
		$this->color( 'input_background', esc_html__( 'Background', 'refraction' ), $field, 'background-color: {{VALUE}};' );
		$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => 'input_border', 'selector' => $field ] );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'input_shadow', 'selector' => $field ] );
		$this->end_controls_tab();

		$this->start_controls_tab( 'input_focus', [ 'label' => esc_html__( 'While Typing', 'refraction' ) ] );
		$this->color( 'input_focus_color', esc_html__( 'Text Color', 'refraction' ), $field . ':focus-within', 'color: {{VALUE}};' );
		$this->color( 'input_focus_background', esc_html__( 'Background', 'refraction' ), $field . ':focus-within', 'background-color: {{VALUE}};' );
		$this->color( 'input_focus_border_color', esc_html__( 'Border Color', 'refraction' ), $field . ':focus-within', 'border-color: {{VALUE}};' );
		$this->color( 'input_ring', esc_html__( 'Ring Color', 'refraction' ), self::S, '--sf-ring: {{VALUE}};', [ 'description' => esc_html__( 'The line around the field that shows people where they are typing.', 'refraction' ) ] );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'input_focus_shadow', 'selector' => $field . ':focus-within' ] );
		$this->end_controls_tab();
		$this->end_controls_tabs();

		$this->add_control( 'input_radius', [
			'label' => esc_html__( 'Border Radius', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%', 'custom' ],
			'separator' => 'before',
			'selectors' => [ $field => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'input_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em', 'rem', 'custom' ],
			'selectors' => [ $field => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );

		$with = [ 'condition' => [ 'field_icon' => 'yes' ] ];
		$this->color( 'field_icon_color', esc_html__( 'Icon Color', 'refraction' ), self::S . '__icon', 'color: {{VALUE}}; fill: {{VALUE}};', $with );
		$this->size( 'field_icon_size', esc_html__( 'Icon Size', 'refraction' ), self::S . '__icon', 'font-size: {{SIZE}}{{UNIT}};', 8, 60, $with );
		$this->color( 'clear_color', esc_html__( 'Clear Button Color', 'refraction' ), self::S . '__clear', '--sf-mark: {{VALUE}};', [ 'condition' => [ 'clear' => 'yes' ] ] );

		$this->end_controls_section();
	}

	private function overlay_style(): void {
		$this->style( 'section_style_overlay', esc_html__( 'Full Screen', 'refraction' ), [ 'condition' => [ 'skin' => 'overlay' ] ] );
		$this->color( 'overlay_background', esc_html__( 'Background', 'refraction' ), self::S . '__screen', 'background-color: {{VALUE}};' );
		$this->size( 'overlay_width', esc_html__( 'Field Width', 'refraction' ), self::S . '__screen', '--sf-screen: {{SIZE}}{{UNIT}};', 200, 1200 );
		$this->size( 'overlay_top', esc_html__( 'Space Above', 'refraction' ), self::S . '__screen', '--sf-top: {{SIZE}}{{UNIT}};', 0, 500, [ 'size_units' => [ 'px', 'vh', 'em', 'custom' ] ] );
		Part_Style::add( $this, 'overlay_heading', self::S . '__heading', [ 'font', 'color' ], [ 'heading' => esc_html__( 'Title', 'refraction' ) ] );
		$this->color( 'overlay_close_color', esc_html__( 'Close Button Color', 'refraction' ), self::S . '__close', '--sf-mark: {{VALUE}};', [ 'separator' => 'before' ] );
		$this->size( 'overlay_close_size', esc_html__( 'Close Button Size', 'refraction' ), self::S . '__screen', '--sf-close: {{SIZE}}{{UNIT}};', 12, 80 );
		$this->end_controls_section();
	}

	private function results_style(): void {
		$on = [ 'conditions' => [
			'relation' => 'or',
			'terms' => [
				[ 'name' => 'live', 'value' => 'yes' ],
				[ 'relation' => 'and', 'terms' => [ [ 'name' => 'try_words', 'operator' => '!==', 'value' => '' ], [ 'name' => 'try_place', 'value' => 'panel' ] ] ],
			],
		] ];
		$panel = self::S . '__panel';

		$this->style( 'section_style_panel', esc_html__( 'Dropdown', 'refraction' ), $on );
		$this->size( 'panel_width', esc_html__( 'Width', 'refraction' ), $panel, '--sf-panel-width: {{SIZE}}{{UNIT}};', 200, 1000, [
			'size_units' => [ 'px', '%', 'em', 'custom' ],
			'description' => esc_html__( 'Empty: as wide as the form. Never wider than the screen.', 'refraction' ),
		] );
		$this->size( 'panel_height', esc_html__( 'Most Height', 'refraction' ), $panel, '--sf-panel-height: {{SIZE}}{{UNIT}};', 120, 1000, [
			'size_units' => [ 'px', 'vh', 'em', 'custom' ],
			'description' => esc_html__( 'Longer results scroll inside.', 'refraction' ),
		] );
		$this->size( 'panel_gap', esc_html__( 'Space Above', 'refraction' ), $panel, '--sf-panel-gap: {{SIZE}}{{UNIT}};', 0, 60 );
		Part_Style::add( $this, 'panel', $panel, [ 'background', 'border', 'corners', 'shadow', 'padding' ] );
		$this->end_controls_section();

		$live = [ 'condition' => [ 'live' => 'yes' ] ];
		$hit = self::S . '__hit';
		$this->style( 'section_style_hits', esc_html__( 'Results', 'refraction' ), $live );
		$this->size( 'hit_gap', esc_html__( 'Space Between', 'refraction' ), $panel, '--sf-hit-gap: {{SIZE}}{{UNIT}};', 0, 60 );
		// Pointed at, or reached with the arrow keys.
		Part_Style::add( $this, 'hit', $hit, [ 'color', 'background', 'border', 'corners', 'padding' ], [
			'hover' => true,
			'hover_selector' => $hit . ':hover, ' . $hit . '.is-on',
		] );
		Part_Style::add( $this, 'hit_title', self::S . '__title', [ 'font', 'color' ], [ 'heading' => esc_html__( 'Title', 'refraction' ) ] );
		$this->color( 'hit_mark_color', esc_html__( 'Typed Words: Text Color', 'refraction' ), self::S . '__hit mark', 'color: {{VALUE}};', [ 'condition' => [ 'live_mark' => 'yes' ] ] );
		$this->color( 'hit_mark_background', esc_html__( 'Typed Words: Background', 'refraction' ), self::S . '__hit mark', 'background-color: {{VALUE}};', [ 'condition' => [ 'live_mark' => 'yes' ] ] );
		Part_Style::add( $this, 'hit_small', self::S . '__small', [ 'font', 'color' ], [ 'heading' => esc_html__( 'Kind and date', 'refraction' ) ] );
		Part_Style::add( $this, 'hit_excerpt', self::S . '__excerpt', [ 'font', 'color' ], [ 'heading' => esc_html__( 'Excerpt', 'refraction' ), 'condition' => [ 'live_excerpt' => 'yes' ] ] );
		Part_Style::add( $this, 'hit_price', self::S . '__price', [ 'font', 'color' ], [ 'heading' => esc_html__( 'Price', 'refraction' ), 'condition' => [ 'live_price' => 'yes' ] ] );
		Part_Style::add( $this, 'hit_group', self::S . '__group-name', [ 'font', 'color' ], [ 'heading' => esc_html__( 'Group name', 'refraction' ), 'condition' => [ 'live_group' => 'yes' ] ] );
		$this->end_controls_section();

		$this->style( 'section_style_hit_image', esc_html__( 'Result Image', 'refraction' ), [ 'condition' => [ 'live' => 'yes', 'live_image' => 'yes' ] ] );
		$this->size( 'hit_image_size', esc_html__( 'Size', 'refraction' ), $panel, '--sf-image: {{SIZE}}{{UNIT}};', 20, 300, [ 'description' => esc_html__( 'In cards: the height.', 'refraction' ) ] );
		Part_Style::add( $this, 'hit_image', self::S . '__image', [ 'color', 'background', 'border', 'corners' ], [ 'clip' => true ] );
		$this->end_controls_section();

		$this->style( 'section_style_all', esc_html__( 'Link And Message', 'refraction' ), $live );
		Part_Style::add( $this, 'all', self::S . '__all', [ 'font', 'color', 'background', 'border', 'corners', 'padding' ], [ 'hover' => true, 'heading' => esc_html__( 'Link to all results', 'refraction' ) ] );
		Part_Style::add( $this, 'none', self::S . '__none', [ 'font', 'color' ], [ 'heading' => esc_html__( 'When nothing is found', 'refraction' ) ] );
		$this->end_controls_section();
	}

	private function try_style(): void {
		$this->style( 'section_style_try', esc_html__( 'Searches To Try', 'refraction' ), [ 'condition' => [ 'try_words!' => '' ] ] );
		$this->size( 'try_gap', esc_html__( 'Space Between', 'refraction' ), self::S . '__try', 'gap: {{SIZE}}{{UNIT}};', 0, 60 );
		Part_Style::add( $this, 'try_name', self::S . '__try-title', [ 'font', 'color' ], [ 'heading' => esc_html__( 'Title', 'refraction' ) ] );
		Part_Style::add( $this, 'try_word', self::S . '__try-word', Part_Style::ALL, [ 'hover' => true, 'heading' => esc_html__( 'Words', 'refraction' ) ] );
		$this->end_controls_section();
	}

	// ------------------------------------------------------------------ saved before 0.236.0

	/** The button's settings of its own, before it was the Button widget, under the Button's names. */
	const OLD_BUTTON = [
		'button_text' => 'btn_text',
		'button_color' => 'btn_button_text_color',
		'button_background' => 'btn_background_color',
		'button_hover_background' => 'btn_button_background_hover_color',
		'rfs_button_typography_' => 'btn_typography_',
		'rfs_button_border_' => 'btn_border_',
		'rfs_button_corners' => 'btn_border_radius',
		'rfh_button_hover_animation' => 'btn_hover_animation',
	];

	protected function migrate_settings( array $settings ): array {
		$settings = self::renamed( $settings );

		foreach ( [ '__globals__', '__dynamic__' ] as $links ) {
			if ( ! empty( $settings[ $links ] ) && is_array( $settings[ $links ] ) ) {
				$settings[ $links ] = self::renamed( $settings[ $links ] );
			}
		}

		// The Button's background is a group: a color counts once its kind is chosen.
		foreach ( [ 'btn_background' => 'btn_background_color', 'btn_button_background_hover' => 'btn_button_background_hover_color' ] as $group => $color ) {
			if ( ( ! empty( $settings[ $color ] ) || ! empty( $settings['__globals__'][ $color ] ) ) && empty( $settings[ $group . '_background' ] ) ) {
				$settings[ $group . '_background' ] = 'classic';
			}
		}

		return $settings;
	}

	private static function renamed( array $settings ): array {
		foreach ( array_keys( $settings ) as $key ) {
			foreach ( self::OLD_BUTTON as $old => $new ) {
				$rest = substr( (string) $key, strlen( $old ) );

				// The setting itself, its copy for a smaller screen, or one of a group (`..._`).
				if ( 0 === strpos( (string) $key, $old ) && ( '' === $rest || '_' === substr( $old, -1 ) || '_' === $rest[0] ) ) {
					$settings += [ $new . $rest => $settings[ $key ] ];
					unset( $settings[ $key ] );
					break;
				}
			}
		}

		return $settings;
	}

	// ------------------------------------------------------------------ output

	/** An icon chosen in the panel, else the one drawn here. */
	private static function icon( $chosen, string $else ): string {
		$html = empty( $chosen['value'] ) ? '' : (string) Icons_Manager::try_get_icon_html( $chosen, [ 'aria-hidden' => 'true' ] );

		return '' === $html ? $else : $html;
	}

	private function editing(): bool {
		return Plugin::$instance->editor->is_edit_mode() || Plugin::$instance->preview->is_preview_mode();
	}

	/** The button: the Button widget's markup, as a <button>. */
	private function button( array $s, string $skin, array $attrs ): string {
		$shows = (string) $s['button_shows'];
		$opens = in_array( $skin, self::OPENS, true );

		if ( '' === $shows || ( $opens && 'none' === $shows ) ) {
			$shows = $opens || in_array( $skin, [ 'minimal', 'line' ], true ) ? 'icon' : 'text';
		}

		if ( 'none' === $shows ) {
			return '';
		}

		$words = '' !== trim( (string) $s['btn_text'] ) ? (string) $s['btn_text'] : __( 'Search', 'refraction' );
		$own = ! empty( $s['btn_selected_icon']['value'] );
		// The Button draws a chosen icon itself, in the place and size set for it; the magnifying glass goes in its words.
		$inner = ( 'text' === $shows || $own ? '' : self::GLASS ) . ( 'icon' === $shows ? '' : '<span>' . esc_html( $words ) . '</span>' );

		$html = Part_Render::html( $this, 'button', 'btn', $s, [
			'text' => '' === $inner ? '' : self::MARK,
			'selected_icon' => 'text' === $shows ? [] : $s['btn_selected_icon'],
			'link' => [],
		] );

		if ( 'icon' === $shows ) {
			$attrs['aria-label'] = $words;
		}

		return str_replace( self::MARK, '<span class="refraction-theme-search__label-words">' . $inner . '</span>', Part_Render::as_button( $html, 'refraction-theme-search__button' . ( 'icon' === $shows ? ' is-icon' : '' ), $attrs ) );
	}

	/** The words to try: links to their results. With the dropdown on, the script fills the field instead. */
	private function words_to_try( array $s, string $type ): string {
		$words = array_filter( array_map( 'trim', explode( "\n", (string) $s['try_words'] ) ) );

		if ( ! $words ) {
			return '';
		}

		$html = '' === trim( (string) $s['try_title'] ) ? '' : '<span class="refraction-theme-search__try-title">' . esc_html( $s['try_title'] ) . '</span>';

		foreach ( array_slice( $words, 0, 20 ) as $word ) {
			$html .= '<a class="refraction-theme-search__try-word" href="' . esc_url( add_query_arg( array_filter( [ 's' => rawurlencode( $word ), 'post_type' => $type ] ), home_url( '/' ) ) ) . '">' . esc_html( $word ) . '</a>';
		}

		return '<div class="refraction-theme-search__try">' . $html . '</div>';
	}

	/** The dropdown: words to try, results, the message, the link. In Edit Mode it holds the newest content. */
	private function panel( array $s, string $type, string $list, string $try, bool $live, bool $open ): string {
		$found = [ 'html' => '', 'total' => 0 ];

		if ( $open && $live ) {
			$found = Live_Search::find( [ 'newest' => true ] + $this->ask( $s, $type ) );
		}

		$html = $try;

		if ( $live ) {
			$html .= '<div class="refraction-theme-search__hits is-' . esc_attr( in_array( $s['live_layout'], [ 'lines', 'cards' ], true ) ? $s['live_layout'] : 'list' ) . '" id="' . esc_attr( $list ) . '" role="listbox" aria-label="' . esc_attr__( 'Results', 'refraction' ) . '">' . $found['html'] . '</div>'
				. '<p class="refraction-theme-search__none"' . ( $open && ! $found['html'] ? '' : ' hidden' ) . '>' . esc_html( $s['live_none'] ) . '</p>'
				. ( '' === trim( (string) $s['live_all'] ) ? '' : '<a class="refraction-theme-search__all" href="' . esc_url( add_query_arg( array_filter( [ 's' => rawurlencode( get_search_query( false ) ), 'post_type' => $type ] ), home_url( '/' ) ) ) . '"' . ( $open && $found['html'] ? '' : ' hidden' ) . '>' . esc_html( $s['live_all'] ) . '<span class="refraction-theme-search__count"></span></a>' );
		}

		return '<div class="refraction-theme-search__panel"' . ( $open ? '' : ' hidden' ) . '>' . $html . '</div>' . ( $live ? '<span class="refraction-theme-search__label" role="status"></span>' : '' );
	}

	/** What the dropdown asks the site for. */
	private function ask( array $s, string $type ): array {
		return [
			'type' => $type,
			'n' => (int) $s['live_count'],
			'show' => implode( ',', array_filter( Live_Search::PARTS, static fn( $part ) => 'yes' === ( $s[ 'live_' . $part ] ?? '' ) ) ),
			'group' => 'yes' === $s['live_group'] && '' === $type ? 1 : 0,
			'mark' => 'yes' === $s['live_mark'] ? 1 : 0,
		];
	}

	protected function render() {
		$s = $this->get_settings_for_display();
		$skin = (string) $s['skin'];
		$id = 'refraction-search-' . $this->get_id();
		$list = $id . '-results';
		$type = post_type_exists( (string) $s['post_type'] ) ? (string) $s['post_type'] : '';
		$editing = $this->editing();
		$opens = in_array( $skin, self::OPENS, true );
		$live = 'yes' === $s['live'];
		$try = $this->words_to_try( $s, $type );
		$under = '' !== $try && 'under' === $s['try_place'];
		$panel = $live || ( '' !== $try && ! $under );
		$show = $editing && $panel && ( ! $live || 'yes' === $s['live_open'] );
		$button = $this->button( $s, $skin, $opens ? [ 'aria-expanded' => $editing && 'yes' === $s['edit_open'] ? 'true' : 'false', 'aria-controls' => $id . '-form', 'data-search-open' => true ] : [ 'type' => 'submit' ] );
		$inside = in_array( $skin, [ 'inside', 'minimal', 'line' ], true );

		$field = '<div class="refraction-theme-search__field">'
			. ( 'yes' === $s['field_icon'] ? '<span class="refraction-theme-search__icon">' . self::icon( $s['field_icon_own'], self::GLASS ) . '</span>' : '' )
			. '<label class="refraction-theme-search__label" for="' . esc_attr( $id ) . '">' . esc_html__( 'Search for:', 'refraction' ) . '</label>'
			. '<input type="search" class="refraction-theme-search__input" id="' . esc_attr( $id ) . '" name="s" value="' . esc_attr( get_search_query( false ) ) . '" placeholder="' . esc_attr( (string) $s['placeholder'] ) . '" enterkeyhint="search" maxlength="100"'
			. ( $panel ? ' autocomplete="off"' : '' )
			. ( $live ? ' role="combobox" aria-autocomplete="list" aria-expanded="' . ( $show ? 'true' : 'false' ) . '" aria-controls="' . esc_attr( $list ) . '"' : '' ) . '>'
			. ( 'yes' === $s['clear'] ? '<button type="button" class="refraction-theme-search__clear" aria-label="' . esc_attr__( 'Clear the search', 'refraction' ) . '">' . self::CROSS . '</button>' : '' )
			. ( $inside ? $button : '' )
			. '</div>';

		$data = $live ? ' data-live="' . esc_attr( (string) wp_json_encode( [ 'url' => rest_url( 'refraction/v1' . Live_Search::ROUTE ), 'from' => max( 1, (int) $s['live_from'] ), 'ask' => $this->ask( $s, $type ) ] ) ) . '"' : '';

		$form = '<form role="search" method="get" id="' . esc_attr( $id ) . '-form" class="refraction-theme-search__form" action="' . esc_url( home_url( '/' ) ) . '"' . $data . '>'
			. $field
			. ( $inside || $opens ? '' : $button )
			. ( '' !== $type ? '<input type="hidden" name="post_type" value="' . esc_attr( $type ) . '">' : '' )
			. ( $under ? $try : '' )
			. ( $panel ? $this->panel( $s, $type, $list, $under ? '' : $try, $live, $show ) : '' )
			. '</form>';

		if ( 'overlay' === $skin ) {
			$title = trim( (string) $s['overlay_title'] );
			$form = '<dialog class="refraction-theme-search__screen" aria-label="' . esc_attr( '' === $title ? __( 'Search', 'refraction' ) : $title ) . '"' . ( $editing && 'yes' === $s['edit_open'] ? ' open' : '' ) . '>'
				. '<button type="button" class="refraction-theme-search__close" aria-label="' . esc_attr__( 'Close the search', 'refraction' ) . '">' . self::CROSS . '</button>'
				. '<div class="refraction-theme-search__middle">' . ( '' === $title ? '' : '<div class="refraction-theme-search__heading">' . esc_html( $title ) . '</div>' ) . $form . '</div></dialog>';
		}

		$classes = array_filter( [ 'refraction-theme-search', $editing ? 'is-editing' : '', $editing && $opens && 'yes' === $s['edit_open'] ? 'is-open' : '' ] );

		echo '<div class="' . esc_attr( implode( ' ', $classes ) ) . '">' . ( $opens ? $button : '' ) . $form . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- every part is escaped where it is made.
	}
}

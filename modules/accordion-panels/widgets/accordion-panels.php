<?php
namespace Refraction\Modules\AccordionPanels\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Background;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Image_Size;
use Refraction\Group_Control_Text_Shadow;
use Refraction\Group_Control_Text_Stroke;
use Refraction\Group_Control_Typography;
use Refraction\Icons_Manager;
use Refraction\Modules\NestedElements\Base\Widget_Nested_Base;
use Refraction\Modules\NestedElements\Controls\Control_Nested_Repeater;
use Refraction\Modules\ProWidgets\Module as ProWidgets;
use Refraction\Repeater;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Accordion Panels: an accordion in five designs. What a design brings (where the picture goes, how a panel opens, the
 * marks) is in DESIGNS; each can be changed with its own setting, whose first choice is "As the design has it".
 *
 * Markup: .rf-ap > .rf-ap__list > .rf-ap__panel (.rf-ap__media, .rf-ap__strip, .rf-ap__top, .rf-ap__head > button,
 * .rf-ap__body > .rf-ap__text + .rf-ap__slot > container). Side by side above the chosen screen size, else one below the
 * other: assets/scss/frontend.scss. Opening: assets/js/frontend/handlers/accordion-panels.js (the shared animejs).
 */
class Accordion_Panels extends Widget_Nested_Base {

	/** What each design brings. Keys: picture, closed (closed titles), open, number, mark, hover, enter, closing. */
	const DESIGNS = [
		'pictures' => [ 'picture' => 'cover', 'closed' => 'vertical', 'open' => 'hover', 'number' => 'none', 'mark' => 'none', 'hover' => 'zoom', 'enter' => 'rise', 'closing' => 'no' ],
		'features' => [ 'picture' => 'bottom', 'closed' => 'plain', 'open' => 'hover', 'number' => 'none', 'mark' => 'none', 'hover' => 'none', 'enter' => 'rise', 'closing' => 'no' ],
		'chapters' => [ 'picture' => 'right', 'closed' => 'vertical', 'open' => 'press', 'number' => '1', 'mark' => 'none', 'hover' => 'none', 'enter' => 'rise', 'closing' => 'no' ],
		'quotes' => [ 'picture' => 'right', 'closed' => 'plain', 'open' => 'press', 'number' => 'none', 'mark' => 'plus', 'hover' => 'none', 'enter' => 'blur', 'closing' => 'no' ],
		'rows' => [ 'picture' => 'left', 'closed' => 'plain', 'open' => 'press', 'number' => 'none', 'mark' => 'plus', 'hover' => 'slide', 'enter' => 'wipe', 'closing' => 'yes' ],
	];

	/** The settings that change what a design brings: part => setting. */
	const OWN = [ 'picture' => 'picture_place', 'closed' => 'closed_title', 'open' => 'open_with', 'number' => 'numbers', 'mark' => 'mark', 'hover' => 'hover_effect', 'enter' => 'enter', 'closing' => 'closing' ];

	public function get_name() {
		return 'refraction-accordion-panels';
	}

	public function get_title() {
		return esc_html__( 'Accordion Panels', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-accordion';
	}

	public function get_categories() {
		return [ ProWidgets::CATEGORY ];
	}

	public function get_keywords() {
		return [ 'accordion', 'panels', 'expand', 'image accordion', 'horizontal accordion', 'testimonials', 'features', 'faq', 'nested', 'container' ];
	}

	public function get_style_depends(): array {
		return [ 'widget-accordion-panels' ];
	}

	/** The shared animejs, loaded before the handler runs. */
	public function get_script_depends(): array {
		return [ 'refraction-anime' ];
	}

	/** A new widget has no old pages to keep the extra wrapper for; the selectors count on its root being the first child. */
	public function has_widget_inner_wrapper(): bool {
		return false;
	}

	protected function is_dynamic_content(): bool {
		return false;
	}

	protected function get_default_children_elements() {
		return array_map( static fn ( int $index ): array => [
			'elType' => 'container',
			'settings' => [
				/* translators: %d: Panel index. */
				'_title' => sprintf( __( 'Panel #%d', 'refraction' ), $index ),
				'content_width' => 'full',
			],
			'elements' => [],
		], [ 1, 2, 3, 4 ] );
	}

	protected function get_default_repeater_title_setting_key() {
		return 'item_title';
	}

	protected function get_default_children_title() {
		/* translators: %d: Panel index. */
		return esc_html__( 'Panel #%d', 'refraction' );
	}

	protected function get_default_children_placeholder_selector() {
		return '.rf-ap__list';
	}

	protected function get_default_children_container_placeholder_selector() {
		return '.rf-ap__slot';
	}

	protected function register_controls() {
		$this->items_controls();
		$this->design_controls();
		$this->opening_controls();
		$this->panel_style();
		$this->title_style();
		$this->text_style();
		$this->marks_style();
		$this->picture_style();
	}

	// ------------------------------------------------------------------ helpers

	private function section( string $id, string $label, bool $style = false, array $more = [] ): void {
		$this->start_controls_section( $id, [ 'label' => $label ] + ( $style ? [ 'tab' => Controls_Manager::TAB_STYLE ] : [] ) + $more );
	}

	/** A choice whose first option leaves it to the design. */
	private function choice( string $id, string $label, array $options, array $more = [] ): void {
		$this->add_control( $id, [
			'label' => $label,
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [ '' => esc_html__( 'As the design has it', 'refraction' ) ] + $options,
		] + $more );
	}

	private function color( string $id, string $label, array $selectors, array $more = [] ): void {
		$this->add_control( $id, [ 'label' => $label, 'type' => Controls_Manager::COLOR, 'selectors' => $selectors ] + $more );
	}

	private function size( string $id, string $label, string $property, int $min, int $max, array $more = [], array $units = [ 'px', 'em', 'rem', 'custom' ] ): void {
		$this->add_responsive_control( $id, [
			'label' => $label,
			'type' => Controls_Manager::SLIDER,
			'size_units' => $units,
			'range' => [ 'px' => [ 'min' => $min, 'max' => $max ], '%' => [ 'min' => 10, 'max' => 80 ], 'em' => [ 'max' => 10, 'step' => 0.1 ], 'rem' => [ 'max' => 10, 'step' => 0.1 ], 'vh' => [ 'min' => 20, 'max' => 100 ] ],
			'selectors' => [ $this->root() => $property . ': {{SIZE}}{{UNIT}};' ],
		] + $more );
	}

	/** This widget's own root, never that of another Accordion Panels inside a panel. */
	private function root(): string {
		return '{{WRAPPER}} > .rf-ap';
	}

	/** A panel in a state: normal, hover (a closed one pointed at) or active (open), as the core Accordion has them. */
	private function panel( string $state = '' ): string {
		return $this->root() . ' > .rf-ap__list > .rf-ap__panel' . ( [ 'hover' => ':not(.is-open):hover', 'active' => '.is-open' ][ $state ] ?? '' );
	}

	/** Normal, Hover and Open tabs around what `$add` adds for each state. */
	private function states( string $id, callable $add ): void {
		$this->start_controls_tabs( $id );

		foreach ( [
			'normal' => esc_html__( 'Normal', 'refraction' ),
			'hover' => esc_html__( 'Hover', 'refraction' ),
			'active' => esc_html__( 'Open', 'refraction' ),
		] as $state => $label ) {
			$this->start_controls_tab( $id . '_' . $state, [ 'label' => $label ] );
			$add( 'normal' === $state ? '' : '_' . $state, $this->panel( $state ) );
			$this->end_controls_tab();
		}

		$this->end_controls_tabs();
	}

	// ------------------------------------------------------------------ content

	private function items_controls(): void {
		$this->section( 'section_items', esc_html__( 'Panels', 'refraction' ) );
		$item = new Repeater();

		$item->add_control( 'item_title', [
			'label' => esc_html__( 'Title', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Panel title', 'refraction' ),
			'label_block' => true,
			'dynamic' => [ 'active' => true ],
		] );
		$item->add_control( 'subtitle', [
			'label' => esc_html__( 'Second Line', 'refraction' ),
			'type' => Controls_Manager::TEXTAREA,
			'rows' => 2,
			'dynamic' => [ 'active' => true ],
			'description' => esc_html__( 'Under the title, also while the panel is closed: a short summary, or a person\'s role.', 'refraction' ),
		] );
		$item->add_control( 'text', [
			'label' => esc_html__( 'Text', 'refraction' ),
			'type' => Controls_Manager::TEXTAREA,
			'rows' => 5,
			'dynamic' => [ 'active' => true ],
			'description' => esc_html__( 'Shows when the panel opens. For anything more, drop widgets in the panel\'s container.', 'refraction' ),
		] );
		$item->add_control( 'image', [
			'label' => esc_html__( 'Picture', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'dynamic' => [ 'active' => true ],
		] );
		$item->add_control( 'image_alt', [
			'label' => esc_html__( 'Picture Description', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'description' => esc_html__( 'For screen readers. Empty: the description from the media library.', 'refraction' ),
			'condition' => [ 'image[url]!' => '' ],
		] );
		$item->add_control( 'video', [
			'label' => esc_html__( 'Video', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'media_types' => [ 'video' ],
			'description' => esc_html__( 'In place of the picture, without sound. It plays while the panel is open; the picture shows before that.', 'refraction' ),
		] );
		$item->add_control( 'icon', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'skin' => 'inline',
			'label_block' => false,
			'separator' => 'before',
		] );
		$item->add_control( 'logo', [
			'label' => esc_html__( 'Logo', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'description' => esc_html__( 'A small picture at the top of the panel, such as a client\'s logo.', 'refraction' ),
		] );
		$item->add_control( 'panel_color', [
			'label' => esc_html__( 'Background Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $this->root() . ' > .rf-ap__list > {{CURRENT_ITEM}}.rf-ap__panel' => 'background-color: {{VALUE}};' ],
			'separator' => 'before',
		] );
		$item->add_control( 'panel_text', [
			'label' => esc_html__( 'Text Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $this->root() . ' > .rf-ap__list > {{CURRENT_ITEM}}.rf-ap__panel' => '--rf-ap-ink: {{VALUE}}; color: {{VALUE}}; --e-global-color-primary: {{VALUE}}; --e-global-color-secondary: {{VALUE}}; --e-global-color-text: {{VALUE}};' ],
		] );
		$item->add_control( 'element_css_id', [
			'label' => esc_html__( 'CSS ID', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => '',
			'ai' => [ 'active' => false ],
			'dynamic' => [ 'active' => true ],
			'description' => esc_html__( 'Without "#". A link to #this-id opens the panel.', 'refraction' ),
			'style_transfer' => false,
		] );

		$rows = [
			[ 'item_title' => esc_html__( 'First panel', 'refraction' ), 'panel_color' => '#33475B' ],
			[ 'item_title' => esc_html__( 'Second panel', 'refraction' ), 'panel_color' => '#4B6355' ],
			[ 'item_title' => esc_html__( 'Third panel', 'refraction' ), 'panel_color' => '#6A5068' ],
			[ 'item_title' => esc_html__( 'Fourth panel', 'refraction' ), 'panel_color' => '#7A5A45' ],
		];

		$this->add_control( 'items', [
			'label' => esc_html__( 'Panels', 'refraction' ),
			'type' => Control_Nested_Repeater::CONTROL_TYPE,
			'fields' => $item->get_controls(),
			'default' => array_map( static fn ( array $row ): array => $row + [
				'panel_text' => '#FFFFFF',
				'text' => esc_html__( 'Say what this panel is about, and give it a picture or a video.', 'refraction' ),
			], $rows ),
			'title_field' => '{{{ item_title }}}',
			'button_text' => esc_html__( 'Add Panel', 'refraction' ),
		] );

		$this->add_group_control( Group_Control_Image_Size::get_type(), [ 'name' => 'image', 'default' => 'large', 'separator' => 'before' ] );
		$this->add_control( 'title_tag', [
			'label' => esc_html__( 'Title HTML Tag', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => array_combine( [ 'h2', 'h3', 'h4', 'h5', 'h6', 'div' ], [ 'H2', 'H3', 'H4', 'H5', 'H6', 'div' ] ),
			'default' => 'h3',
		] );
		$this->add_control( 'faq_schema', [
			'label' => esc_html__( 'FAQ Schema', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'description' => esc_html__( 'Let Google know that this section contains an FAQ. Make sure to only use it once per page.', 'refraction' ),
		] );
		$this->end_controls_section();
	}

	private function design_controls(): void {
		$this->section( 'section_design', esc_html__( 'Design', 'refraction' ) );

		$this->add_control( 'look', [
			'label' => esc_html__( 'Design', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'pictures',
			'label_block' => true,
			'options' => [
				'pictures' => esc_html__( 'Pictures: the open one grows wide', 'refraction' ),
				'features' => esc_html__( 'Cards: a summary that opens up', 'refraction' ),
				'chapters' => esc_html__( 'Chapters: as tall as the screen', 'refraction' ),
				'quotes' => esc_html__( 'Quotes: customers side by side', 'refraction' ),
				'rows' => esc_html__( 'Rows: one below the other', 'refraction' ),
			],
		] );
		$this->add_control( 'stack_at', [
			'label' => esc_html__( 'One Below The Other', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'mobile',
			'options' => [
				'mobile' => esc_html__( 'On phones', 'refraction' ),
				'tablet' => esc_html__( 'On tablets and phones', 'refraction' ),
				'always' => esc_html__( 'On every screen', 'refraction' ),
				'never' => esc_html__( 'Never', 'refraction' ),
			],
			'condition' => [ 'look!' => 'rows' ],
		] );
		$this->choice( 'picture_place', esc_html__( 'Picture', 'refraction' ), [
			'cover' => esc_html__( 'Fills the panel', 'refraction' ),
			'right' => esc_html__( 'Right, when open', 'refraction' ),
			'left' => esc_html__( 'Left, when open', 'refraction' ),
			'bottom' => esc_html__( 'Below the text', 'refraction' ),
		] );
		$this->choice( 'closed_title', esc_html__( 'Closed Titles', 'refraction' ), [
			'plain' => esc_html__( 'Lying', 'refraction' ),
			'vertical' => esc_html__( 'Standing', 'refraction' ),
			'hidden' => esc_html__( 'Hidden', 'refraction' ),
		], [
			'condition' => [ 'look!' => 'rows' ],
			'description' => esc_html__( 'Side by side only. One below the other, titles always lie.', 'refraction' ),
		] );
		$this->choice( 'numbers', esc_html__( 'Numbers', 'refraction' ), [
			'none' => esc_html__( 'None', 'refraction' ),
			'1' => '1, 2, 3',
			'01' => '01, 02, 03',
			'(01)' => '(01), (02), (03)',
		] );
		$this->choice( 'mark', esc_html__( 'Open And Close Mark', 'refraction' ), [
			'none' => esc_html__( 'None', 'refraction' ),
			'plus' => esc_html__( 'Plus that becomes a minus', 'refraction' ),
			'chevron' => esc_html__( 'Chevron that turns', 'refraction' ),
			'icon' => esc_html__( 'Own icons', 'refraction' ),
		] );
		$this->add_control( 'mark_icon', [
			'label' => esc_html__( 'Expand', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'skin' => 'inline',
			'label_block' => false,
			'default' => [ 'value' => 'fas fa-plus', 'library' => 'fa-solid' ],
			'condition' => [ 'mark' => 'icon' ],
		] );
		$this->add_control( 'mark_icon_active', [
			'label' => esc_html__( 'Collapse', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'skin' => 'inline',
			'label_block' => false,
			'default' => [ 'value' => 'fas fa-minus', 'library' => 'fa-solid' ],
			'condition' => [ 'mark' => 'icon' ],
		] );
		$this->end_controls_section();
	}

	private function opening_controls(): void {
		$this->section( 'section_opening', esc_html__( 'Opening', 'refraction' ) );

		$this->add_control( 'first_open', [
			'label' => esc_html__( 'Open At First', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 20,
			'default' => 1,
			'description' => esc_html__( 'The panel\'s place in the list. 0: none.', 'refraction' ),
		] );
		$this->choice( 'open_with', esc_html__( 'Opens With', 'refraction' ), [
			'press' => esc_html__( 'A press', 'refraction' ),
			'hover' => esc_html__( 'The pointer', 'refraction' ),
		], [ 'description' => esc_html__( 'The pointer works side by side. Touch, the keyboard and Edit Mode always use a press.', 'refraction' ) ] );
		$this->choice( 'closing', esc_html__( 'Pressing The Open Panel', 'refraction' ), [
			'yes' => esc_html__( 'Closes it', 'refraction' ),
			'no' => esc_html__( 'Leaves it open', 'refraction' ),
		], [ 'description' => esc_html__( 'The designs leave it open side by side and close it one below the other.', 'refraction' ) ] );
		$this->add_control( 'several', [
			'label' => esc_html__( 'Several Open Together', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
		] );
		$this->add_control( 'speed', [
			'label' => esc_html__( 'Open And Close Duration (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 2000,
			'step' => 50,
			'default' => 650,
			'selectors' => [ $this->root() => '--rf-ap-speed: {{VALUE}}ms;' ],
		] );
		$this->choice( 'enter', esc_html__( 'The Text Comes In', 'refraction' ), [
			'none' => esc_html__( 'At once', 'refraction' ),
			'rise' => esc_html__( 'Rising, one after the other', 'refraction' ),
			'blur' => esc_html__( 'Out of a blur', 'refraction' ),
			'wipe' => esc_html__( 'Uncovered from the top', 'refraction' ),
		] );
		$this->choice( 'hover_effect', esc_html__( 'Pointing At A Closed Panel', 'refraction' ), [
			'none' => esc_html__( 'Nothing', 'refraction' ),
			'slide' => esc_html__( 'Moves the title', 'refraction' ),
			'fill' => esc_html__( 'Fills it with color', 'refraction' ),
			'corners' => esc_html__( 'Marks its corners', 'refraction' ),
			'zoom' => esc_html__( 'Brings the picture closer', 'refraction' ),
			'peek' => esc_html__( 'Shows its picture at the pointer', 'refraction' ),
		] );
		$this->add_control( 'autoplay', [
			'label' => esc_html__( 'Opens The Next By Itself', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'description' => esc_html__( 'Until somebody opens one. It waits while the pointer or keyboard is on it and off screen. Not in the editor, and not for visitors who ask for less motion.', 'refraction' ),
		] );
		$this->add_control( 'interval', [
			'label' => esc_html__( 'Time For Each (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1500,
			'max' => 20000,
			'step' => 100,
			'default' => 5000,
			'condition' => [ 'autoplay' => 'yes' ],
		] );
		$this->end_controls_section();
	}

	// ------------------------------------------------------------------ style

	private function panel_style(): void {
		$this->section( 'section_style_panels', esc_html__( 'Panels', 'refraction' ), true );

		$this->size( 'height', esc_html__( 'Height Side By Side', 'refraction' ), '--rf-ap-h', 200, 1000, [
			'description' => esc_html__( 'Grows by itself when a text needs more.', 'refraction' ),
			'condition' => [ 'look!' => 'rows' ],
		], [ 'px', 'vh', 'custom' ] );
		$this->add_responsive_control( 'grow', [
			'label' => esc_html__( 'Open Panel Is Wider', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 14, 'step' => 0.1 ] ],
			'selectors' => [ $this->root() => '--rf-ap-grow: {{SIZE}};' ],
			'description' => esc_html__( 'How many times as wide as a closed one.', 'refraction' ),
			'condition' => [ 'look!' => 'rows' ],
		] );
		$this->size( 'gap', esc_html__( 'Space Between Panels', 'refraction' ), '--rf-ap-gap', 0, 80 );
		$this->size( 'pad', esc_html__( 'Room Inside', 'refraction' ), '--rf-ap-pad', 0, 100 );
		$this->add_responsive_control( 'radius', [
			'label' => esc_html__( 'Border Radius', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%', 'em', 'rem', 'custom' ],
			'selectors' => [ $this->panel() => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->color( 'line_color', esc_html__( 'Line Between Panels', 'refraction' ), [ $this->root() => '--rf-ap-line: {{VALUE}};' ], [ 'separator' => 'before' ] );
		$this->size( 'line_width', esc_html__( 'Line Width', 'refraction' ), '--rf-ap-line-w', 0, 10, [], [ 'px' ] );
		$this->color( 'effect_color', esc_html__( 'Color When Pointed At', 'refraction' ), [ $this->root() => '--rf-ap-effect: {{VALUE}};' ], [
			'description' => esc_html__( 'Of the fill and the corners.', 'refraction' ),
			'condition' => [ 'hover_effect' => [ 'fill', 'corners' ] ],
		] );

		$this->states( 'panel_states', function ( string $suffix, string $panel ): void {
			$this->add_group_control( Group_Control_Background::get_type(), [ 'name' => 'panel_background' . $suffix, 'types' => [ 'classic', 'gradient' ], 'exclude' => [ 'image' ], 'selector' => $panel ] );
			$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => 'panel_border' . $suffix, 'selector' => $panel ] );
			$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'panel_shadow' . $suffix, 'selector' => $panel ] );
		} );
		$this->end_controls_section();
	}

	private function title_style(): void {
		$this->section( 'section_style_title', esc_html__( 'Title', 'refraction' ), true );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'title_typography', 'selector' => $this->panel() . ' > .rf-ap__head .rf-ap__title, ' . $this->panel() . ' > .rf-ap__strip' ] );

		$this->states( 'title_states', function ( string $suffix, string $panel ): void {
			$words = $panel . ' > .rf-ap__head .rf-ap__title, ' . $panel . ' > .rf-ap__strip';
			$this->color( 'item_color' . $suffix, esc_html__( 'Color', 'refraction' ), [ $words => 'color: {{VALUE}};' ] );
			$this->add_group_control( Group_Control_Text_Shadow::get_type(), [ 'name' => 'title_shadow' . $suffix, 'selector' => $words ] );
			$this->add_group_control( Group_Control_Text_Stroke::get_type(), [ 'name' => 'title_stroke' . $suffix, 'selector' => $words ] );
		} );

		$this->add_control( 'subtitle_heading', [ 'type' => Controls_Manager::HEADING, 'label' => esc_html__( 'Second Line', 'refraction' ), 'separator' => 'before' ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'subtitle_typography', 'selector' => $this->panel() . ' > .rf-ap__head .rf-ap__sub' ] );
		$this->color( 'subtitle_color', esc_html__( 'Color', 'refraction' ), [ $this->panel() . ' > .rf-ap__head .rf-ap__sub' => 'color: {{VALUE}}; opacity: 1;' ] );
		$this->end_controls_section();
	}

	private function text_style(): void {
		$this->section( 'section_style_text', esc_html__( 'Text And Content', 'refraction' ), true );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'text_typography', 'selector' => $this->panel() . ' > .rf-ap__body > .rf-ap__text' ] );
		$this->color( 'text_color', esc_html__( 'Color', 'refraction' ), [ $this->panel() . ' > .rf-ap__body > .rf-ap__text' => 'color: {{VALUE}};' ] );
		$this->size( 'text_width', esc_html__( 'Longest Line', 'refraction' ), '--rf-ap-measure', 200, 1200, [], [ 'px', 'ch', 'em', '%', 'custom' ] );
		$this->size( 'body_gap', esc_html__( 'Space Under The Title', 'refraction' ), '--rf-ap-body-gap', 0, 80 );
		$this->end_controls_section();
	}

	private function marks_style(): void {
		$this->section( 'section_style_marks', esc_html__( 'Number, Icon And Mark', 'refraction' ), true );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'number_typography', 'label' => esc_html__( 'Number Typography', 'refraction' ), 'selector' => $this->panel() . ' > .rf-ap__top > .rf-ap__num' ] );
		$this->color( 'number_color', esc_html__( 'Number Color', 'refraction' ), [ $this->panel() . ' > .rf-ap__top > .rf-ap__num' => 'color: {{VALUE}};' ] );
		$this->size( 'icon_size', esc_html__( 'Icon Size', 'refraction' ), '--rf-ap-icon', 8, 120, [ 'separator' => 'before' ] );
		$this->color( 'icon_color', esc_html__( 'Icon Color', 'refraction' ), [ $this->panel() . ' > .rf-ap__top > .rf-ap__icon' => 'color: {{VALUE}}; fill: {{VALUE}};' ] );
		$this->size( 'logo_height', esc_html__( 'Logo Height', 'refraction' ), '--rf-ap-logo', 10, 160 );
		$this->size( 'mark_size', esc_html__( 'Mark Size', 'refraction' ), '--rf-ap-mark', 8, 60, [ 'separator' => 'before' ] );
		$this->size( 'mark_room', esc_html__( 'Room Around The Mark', 'refraction' ), '--rf-ap-mark-room', 0, 40 );
		$this->size( 'mark_radius', esc_html__( 'Mark Radius', 'refraction' ), '--rf-ap-mark-radius', 0, 60, [], [ 'px', '%' ] );

		$this->states( 'mark_states', function ( string $suffix, string $panel ): void {
			$this->color( 'mark_color' . $suffix, esc_html__( 'Mark Color', 'refraction' ), [ $panel . ' > .rf-ap__head .rf-ap__mark' => 'color: {{VALUE}}; fill: {{VALUE}};' ] );
			$this->color( 'mark_background' . $suffix, esc_html__( 'Mark Background', 'refraction' ), [ $panel . ' > .rf-ap__head .rf-ap__mark' => 'background-color: {{VALUE}};' ] );
		} );
		$this->end_controls_section();
	}

	private function picture_style(): void {
		$this->section( 'section_style_picture', esc_html__( 'Picture', 'refraction' ), true );
		$this->add_responsive_control( 'picture_width', [
			'label' => esc_html__( 'Width Beside The Text (%)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 15, 'max' => 75 ] ],
			'selectors' => [ $this->root() => '--rf-ap-pic-w: {{SIZE}};' ],
			'description' => esc_html__( 'For a picture at the left or right.', 'refraction' ),
		] );
		$this->size( 'picture_height', esc_html__( 'Height', 'refraction' ), '--rf-ap-pic-h', 60, 800, [ 'description' => esc_html__( 'Below the text, in Rows, and one below the other.', 'refraction' ) ], [ 'px', 'vh', 'custom' ] );
		$this->add_control( 'picture_focus', [
			'label' => esc_html__( 'What Stays In View', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'The middle', 'refraction' ),
				'center top' => esc_html__( 'The top', 'refraction' ),
				'center bottom' => esc_html__( 'The bottom', 'refraction' ),
				'left center' => esc_html__( 'The left', 'refraction' ),
				'right center' => esc_html__( 'The right', 'refraction' ),
			],
			'selectors' => [ $this->root() => '--rf-ap-focus: {{VALUE}};' ],
		] );
		$this->size( 'picture_radius', esc_html__( 'Border Radius', 'refraction' ), '--rf-ap-pic-radius', 0, 80, [], [ 'px', '%' ] );
		$this->color( 'shade', esc_html__( 'Shade Under The Words', 'refraction' ), [ $this->root() => '--rf-ap-shade: {{VALUE}};' ], [ 'description' => esc_html__( 'On a picture that fills the panel, so the words can be read.', 'refraction' ) ] );
		$this->color( 'cover_ink', esc_html__( 'Words On The Picture', 'refraction' ), [ $this->root() => '--rf-ap-cover-ink: {{VALUE}};' ] );
		$this->add_control( 'dim', [
			'label' => esc_html__( 'Dim Closed Pictures (%)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'max' => 90 ] ],
			'selectors' => [ $this->root() => '--rf-ap-dim: {{SIZE}}%;' ],
		] );
		$this->add_control( 'gray', [
			'label' => esc_html__( 'Closed Pictures In Gray', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'selectors' => [ $this->root() => '--rf-ap-gray: 1;' ],
		] );
		$this->end_controls_section();
	}

	// ------------------------------------------------------------------ drawing

	/**
	 * The words in a child, for the FAQ Schema. While a page is drawn for the element cache, widgets that change by
	 * visitor are printed as shortcodes, which cannot run inside JSON: here they are drawn.
	 */
	private function child_words( int $index ): string {
		add_filter( 'refraction/element/should_render_shortcode', '__return_false', 999 );
		ob_start();
		$this->print_child( $index );
		$html = (string) ob_get_clean();
		remove_filter( 'refraction/element/should_render_shortcode', '__return_false', 999 );

		return trim( wp_strip_all_tags( $html ) );
	}

	/** What the design brings, with the settings that change it. */
	private static function parts( array $settings ): array {
		$parts = self::DESIGNS[ $settings['look'] ?? '' ] ?? self::DESIGNS['pictures'];

		foreach ( self::OWN as $part => $setting ) {
			$own = (string) ( $settings[ $setting ] ?? '' );
			$parts[ $part ] = '' === $own || ( 'closed' === $part && 'rows' === $settings['look'] ) ? $parts[ $part ] : $own;
		}

		return $parts;
	}

	private static function number( string $style, int $index ): string {
		return [ '1' => (string) $index, '01' => sprintf( '%02d', $index ), '(01)' => sprintf( '(%02d)', $index ) ][ $style ] ?? '';
	}

	private static function media_url( array $settings, array $image ): string {
		$url = empty( $image['id'] ) ? '' : (string) Group_Control_Image_Size::get_attachment_image_src( (int) $image['id'], 'image', $settings );

		return '' !== $url ? $url : (string) ( $image['url'] ?? '' );
	}

	private static function alt( array $image, string $own = '' ): string {
		$own = trim( $own );

		return '' !== $own || empty( $image['id'] ) ? $own : trim( (string) get_post_meta( (int) $image['id'], '_wp_attachment_image_alt', true ) );
	}

	private static function icon( $icon ): string {
		if ( empty( $icon['value'] ) ) {
			return '';
		}

		ob_start();
		Icons_Manager::render_icon( $icon, [ 'aria-hidden' => 'true' ] );

		return (string) ob_get_clean();
	}

	private static function mark( string $mark, array $settings ): string {
		if ( 'none' === $mark ) {
			return '';
		}

		$inside = 'icon' === $mark
			? '<span class="rf-ap__mark-closed">' . self::icon( $settings['mark_icon'] ?? [] ) . '</span><span class="rf-ap__mark-open">' . self::icon( $settings['mark_icon_active'] ?? [] ) . '</span>'
			: '';

		return '<span class="rf-ap__mark is-' . esc_attr( $mark ) . '" aria-hidden="true">' . $inside . '</span>';
	}

	protected function render() {
		$settings = $this->get_settings_for_display();
		$items = array_values( (array) ( $settings['items'] ?? [] ) );
		$parts = self::parts( $settings );
		$look = isset( self::DESIGNS[ $settings['look'] ?? '' ] ) ? $settings['look'] : 'pictures';
		$first = (int) ( $settings['first_open'] ?? 1 );
		$tag = Utils::validate_html_tag( $settings['title_tag'] );
		$mark = self::mark( $parts['mark'], $settings );
		$answers = [];

		$this->add_render_attribute( 'root', [
			'class' => [ 'rf-ap', 'rf-ap--' . $look, 'rf-ap--pic-' . $parts['picture'], 'rf-ap--' . $parts['closed'], 'rf-ap--on-' . $parts['hover'], 'rf-ap--stack-' . ( 'rows' === $look ? 'always' : $settings['stack_at'] ) ],
			'style' => '--rf-ap-n: ' . max( 1, count( $items ) ) . ';',
			'data-open' => $parts['open'],
			'data-closing' => '' === (string) ( $settings['closing'] ?? '' ) ? 'design' : $settings['closing'],
			'data-several' => 'yes' === $settings['several'] ? 'yes' : 'no',
			'data-enter' => $parts['enter'],
			'data-first' => $first,
			'data-speed' => (int) ( $settings['speed'] ?? 650 ),
			'data-auto' => 'yes' === $settings['autoplay'] ? max( 1500, (int) $settings['interval'] ) : 0,
		] );
		?>
		<div <?php $this->print_render_attribute_string( 'root' ); ?>>
			<div class="rf-ap__list">
				<?php foreach ( $items as $index => $item ) :
					$open = $index + 1 === $first;
					$image = self::media_url( $settings, (array) ( $item['image'] ?? [] ) );
					$video = (string) ( $item['video']['url'] ?? '' );
					$number = self::number( $parts['number'], $index + 1 );
					$icon = self::icon( $item['icon'] ?? [] );
					$logo = (array) ( $item['logo'] ?? [] );
					$top = '' !== $number || '' !== $icon || ! empty( $logo['url'] );
					$title = (string) ( $item['item_title'] ?? '' );
					$id = '' !== (string) ( $item['element_css_id'] ?? '' ) ? $item['element_css_id'] : 'rf-ap-' . $this->get_id() . '-' . ( $index + 1 );
					$text = trim( (string) ( $item['text'] ?? '' ) );

					ob_start();
					$this->print_child( $index );
					$content = (string) ob_get_clean();

					if ( 'yes' === $settings['faq_schema'] ) {
						$answers[ $title ] = trim( wp_strip_all_tags( $text ) . ' ' . $this->child_words( $index ) );
					}

					$key = 'panel' . $index;
					$this->add_render_attribute( $key, [
						'id' => $id,
						'class' => array_filter( [ 'rf-ap__panel', 'refraction-repeater-item-' . $item['_id'], $open ? 'is-open' : '', $image || $video ? 'has-pic' : '', $top ? 'has-top' : '' ] ),
					] );
					?>
					<div <?php $this->print_render_attribute_string( $key ); ?>>
						<?php if ( $image || $video ) : ?>
							<div class="rf-ap__media">
								<?php if ( $video ) : ?>
									<video src="<?php echo esc_url( $video ); ?>"<?php echo $image ? ' poster="' . esc_url( $image ) . '"' : ''; ?> muted loop playsinline preload="<?php echo $open || ! $image ? 'metadata' : 'none'; ?>" aria-hidden="true" tabindex="-1"></video>
								<?php else : ?>
									<img src="<?php echo esc_url( $image ); ?>" alt="<?php echo esc_attr( self::alt( (array) $item['image'], (string) ( $item['image_alt'] ?? '' ) ) ); ?>" loading="lazy" decoding="async">
								<?php endif; ?>
							</div>
						<?php endif; ?>
						<?php if ( 'vertical' === $parts['closed'] ) : ?>
							<span class="rf-ap__strip" aria-hidden="true"><?php echo wp_kses_post( $title ); ?></span>
						<?php endif; ?>
						<?php if ( $top ) : ?>
							<div class="rf-ap__top">
								<?php if ( '' !== $number ) : ?>
									<span class="rf-ap__num"><?php echo esc_html( $number ); ?></span>
								<?php endif; ?>
								<?php if ( '' !== $icon ) : ?>
									<span class="rf-ap__icon"><?php echo $icon; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
								<?php endif; ?>
								<?php if ( ! empty( $logo['url'] ) ) : ?>
									<img class="rf-ap__logo" src="<?php echo esc_url( $logo['url'] ); ?>" alt="<?php echo esc_attr( self::alt( $logo ) ); ?>" loading="lazy" decoding="async">
								<?php endif; ?>
							</div>
						<?php endif; ?>
						<<?php Utils::print_validated_html_tag( $tag ); ?> class="rf-ap__head">
							<button type="button" class="rf-ap__btn" id="<?php echo esc_attr( $id ); ?>-title" aria-expanded="<?php echo $open ? 'true' : 'false'; ?>" aria-controls="<?php echo esc_attr( $id ); ?>-content">
								<span class="rf-ap__words">
									<span class="rf-ap__title"><?php echo wp_kses_post( $title ); ?></span>
									<?php if ( '' !== trim( (string) ( $item['subtitle'] ?? '' ) ) ) : ?>
										<span class="rf-ap__sub"><?php echo wp_kses_post( $item['subtitle'] ); ?></span>
									<?php endif; ?>
								</span>
								<?php echo $mark; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
							</button>
						</<?php Utils::print_validated_html_tag( $tag ); ?>>
						<div class="rf-ap__body" id="<?php echo esc_attr( $id ); ?>-content" role="region" aria-labelledby="<?php echo esc_attr( $id ); ?>-title">
							<?php if ( '' !== $text ) : ?>
								<div class="rf-ap__text"><?php echo wp_kses_post( wpautop( $text ) ); ?></div>
							<?php endif; ?>
							<div class="rf-ap__slot"><?php echo $content; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
						</div>
					</div>
				<?php endforeach; ?>
			</div>
			<?php if ( 'yes' === $settings['faq_schema'] ) :
				$questions = [];

				foreach ( $answers as $name => $answer ) {
					$questions[] = [
						'@type' => 'Question',
						'name' => wp_strip_all_tags( (string) $name ),
						'acceptedAnswer' => [ '@type' => 'Answer', 'text' => $answer ],
					];
				}
				?>
				<script type="application/ld+json"><?php echo wp_json_encode( [ '@context' => 'https://schema.org', '@type' => 'FAQPage', 'mainEntity' => $questions ] ); ?></script>
			<?php endif; ?>
		</div>
		<?php
	}

	protected function content_template() {
		?>
		<#
		const designs = <?php echo wp_json_encode( self::DESIGNS ); ?>,
			own = <?php echo wp_json_encode( self::OWN ); ?>,
			items = settings.items || [],
			look = designs[ settings.look ] ? settings.look : 'pictures',
			parts = { ...designs[ look ] },
			first = Number( settings.first_open ) || 0,
			tag = refraction.helpers.validateHTMLTag( settings.title_tag ),
			icon = ( value ) => value && value.value ? ( refraction.helpers.renderIcon( view, value, { 'aria-hidden': true }, 'i', 'object' ) || {} ).value || '' : '',
			lines = ( text ) => String( text || '' ).trim().split( /\n\s*\n/ ).filter( Boolean ).map( ( part ) => '<p>' + part.replace( /\n/g, '<br>' ) + '</p>' ).join( '' ),
			number = ( n ) => ( { 1: String( n ), '01': String( n ).padStart( 2, '0' ), '(01)': '(' + String( n ).padStart( 2, '0' ) + ')' } )[ parts.number ] || '';

		Object.keys( own ).forEach( ( part ) => {
			if ( settings[ own[ part ] ] && ! ( 'closed' === part && 'rows' === look ) ) {
				parts[ part ] = settings[ own[ part ] ];
			}
		} );

		view.addRenderAttribute( 'root', {
			'class': [ 'rf-ap', 'rf-ap--' + look, 'rf-ap--pic-' + parts.picture, 'rf-ap--' + parts.closed, 'rf-ap--on-' + parts.hover, 'rf-ap--stack-' + ( 'rows' === look ? 'always' : settings.stack_at ) ],
			style: '--rf-ap-n: ' + Math.max( 1, items.length ) + ';',
			'data-open': parts.open,
			'data-closing': settings.closing || 'design',
			'data-several': 'yes' === settings.several ? 'yes' : 'no',
			'data-enter': parts.enter,
			'data-first': first,
			'data-speed': '' === settings.speed ? 650 : settings.speed,
			'data-auto': 0,
		}, null, true );
		#>
		<div {{{ view.getRenderAttributeString( 'root' ) }}}>
			<div class="rf-ap__list">
				<# _.each( items, ( item, index ) => {
					const open = index + 1 === first,
						image = item.image && item.image.url ? refraction.imagesManager.getImageUrl( { id: item.image.id, url: item.image.url, size: settings.image_size, dimension: settings.image_custom_dimension, model: view.getEditModel() } ) || item.image.url : '',
						video = item.video && item.video.url ? item.video.url : '',
						logo = item.logo && item.logo.url ? item.logo.url : '',
						sign = icon( item.icon ),
						top = number( index + 1 ) || sign || logo,
						id = item.element_css_id || 'rf-ap-' + view.getID() + '-' + ( index + 1 ),
						key = 'panel-' + index;

					view.addRenderAttribute( key, { id, 'class': [ 'rf-ap__panel', 'refraction-repeater-item-' + item._id, open ? 'is-open' : '', image || video ? 'has-pic' : '', top ? 'has-top' : '' ] }, null, true );
				#>
					<div {{{ view.getRenderAttributeString( key ) }}}>
						<# if ( video ) { #>
							<div class="rf-ap__media"><video src="{{ video }}" poster="{{ image }}" muted loop playsinline preload="metadata" tabindex="-1"></video></div>
						<# } else if ( image ) { #>
							<div class="rf-ap__media"><img src="{{ image }}" alt="{{ item.image_alt }}"></div>
						<# } #>
						<# if ( 'vertical' === parts.closed ) { #><span class="rf-ap__strip" aria-hidden="true">{{{ refraction.helpers.sanitize( item.item_title ) }}}</span><# } #>
						<# if ( top ) { #>
							<div class="rf-ap__top">
								<# if ( number( index + 1 ) ) { #><span class="rf-ap__num">{{ number( index + 1 ) }}</span><# } #>
								<# if ( sign ) { #><span class="rf-ap__icon">{{{ sign }}}</span><# } #>
								<# if ( logo ) { #><img class="rf-ap__logo" src="{{ logo }}" alt=""><# } #>
							</div>
						<# } #>
						<{{{ tag }}} class="rf-ap__head">
							<button type="button" class="rf-ap__btn" id="{{ id }}-title" aria-expanded="{{ open ? 'true' : 'false' }}" aria-controls="{{ id }}-content">
								<span class="rf-ap__words">
									<span class="rf-ap__title">{{{ refraction.helpers.sanitize( item.item_title ) }}}</span>
									<# if ( ( item.subtitle || '' ).trim() ) { #><span class="rf-ap__sub">{{{ refraction.helpers.sanitize( item.subtitle ) }}}</span><# } #>
								</span>
								<# if ( 'icon' === parts.mark ) { #>
									<span class="rf-ap__mark is-icon" aria-hidden="true"><span class="rf-ap__mark-closed">{{{ icon( settings.mark_icon ) }}}</span><span class="rf-ap__mark-open">{{{ icon( settings.mark_icon_active ) }}}</span></span>
								<# } else if ( 'none' !== parts.mark ) { #>
									<span class="rf-ap__mark is-{{ parts.mark }}" aria-hidden="true"></span>
								<# } #>
							</button>
						</{{{ tag }}}>
						<div class="rf-ap__body" id="{{ id }}-content" role="region" aria-labelledby="{{ id }}-title">
							<# if ( ( item.text || '' ).trim() ) { #><div class="rf-ap__text">{{{ refraction.helpers.sanitize( lines( item.text ) ) }}}</div><# } #>
							<div class="rf-ap__slot"></div>
						</div>
					</div>
				<# } ); #>
			</div>
		</div>
		<?php
	}
}

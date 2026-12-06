<?php
namespace Refraction\Modules\RecordsDashboard\Widgets;

use Refraction\Controls_Manager;
use Refraction\Core\Utils\Icons;
use Refraction\Group_Control_Background;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Typography;
use Refraction\Modules\NestedElements\Base\Widget_Nested_Base;
use Refraction\Modules\Popups\Classes\Popup_Rules;
use Refraction\Modules\Popups\Traits\Popup_Controls;
use Refraction\Modules\RecordsDashboard\Module;
use Refraction\Modules\DashboardPages\Classes\Pages;
use Refraction\Modules\DashboardPages\Documents\Dashboard;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Sidebar Panel (0.129.0): a container (a menu, a record's details, anything) held at the left or right edge.
 *
 * Docked: full height against the edge. Floating: a card a little away from the edge. In the page: it stays where
 * it is placed and sticks while the page scrolls. Popup (0.169.0): a modal dialog with the Popup template's own
 * settings (Layout, Overlay, Close Button, Animation, Behavior, Triggers: the Popup_Controls trait). Docked and
 * floating panels can move the page aside, and can be hidden and shown (a close button, a toggle button, opening when
 * a record is chosen in a Records Table). Below a chosen screen size the panel folds into a button and a drawer.
 *
 * Children (0.169.0): the Body (child 0, the panel's only container before), and an optional Header (child 1) and
 * Footer (child 2) that stay put while only the Body scrolls. Each has its own slot (`.rf-sbp__slot`, in that order
 * in the markup; CSS `order` shows the Header first).
 */
class Sidebar_Panel extends Widget_Nested_Base {

	use Popup_Controls;

	const LOOKS = [ 'docked', 'floating', 'inline', 'modal' ];

	public function get_name() {
		return 'refraction-sidebar-panel';
	}

	public function get_title() {
		return esc_html__( 'Sidebar Panel', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-sidebar';
	}

	public function get_categories() {
		return [ Module::CATEGORY, 'layout' ];
	}

	/** Offered in the panel only while a Dashboard template is edited (0.168.0). Pages built before keep it. */
	public function show_in_panel() {
		return Pages::editing( Dashboard::class );
	}

	public function get_keywords() {
		return [ 'sidebar', 'panel', 'side', 'dock', 'docked', 'floating', 'menu', 'drawer', 'dashboard', 'nested', 'popup', 'modal' ];
	}

	public function get_style_depends(): array {
		return [ 'widget-records-dashboard' ];
	}

	public function get_script_depends(): array {
		return [ 'refraction-anime' ];
	}

	protected function is_dynamic_content(): bool {
		return false;
	}

	protected function get_html_wrapper_class() {
		return 'refraction-widget-sidebar-panel';
	}

	protected function get_default_children_elements() {
		return [
			[
				'elType' => 'container',
				'settings' => [
					'_title' => __( 'Sidebar content', 'refraction' ),
					'content_width' => 'full',
				],
			],
			[
				'elType' => 'container',
				'settings' => [
					'_title' => __( 'Header', 'refraction' ),
					'content_width' => 'full',
				],
			],
			[
				'elType' => 'container',
				'settings' => [
					'_title' => __( 'Footer', 'refraction' ),
					'content_width' => 'full',
				],
			],
		];
	}

	protected function get_default_repeater_title_setting_key() {
		return 'panel_label';
	}

	protected function get_default_children_placeholder_selector() {
		return '.rf-sbp__content';
	}

	protected function get_default_children_container_placeholder_selector() {
		return '.rf-sbp__slot';
	}

	/* ------------------------------------------------------- popup settings */

	/** Where each Popup section goes, and for which placements. */
	protected function rp_section( string $id, string $label, string $group ): void {
		$modal = [ 'look' => 'modal' ];
		$modal_or_hideable = [
			'relation' => 'or',
			'terms' => [
				[ 'name' => 'look', 'operator' => '===', 'value' => 'modal' ],
				[
					'relation' => 'and',
					'terms' => [
						[ 'name' => 'look', 'operator' => 'in', 'value' => [ 'docked', 'floating' ] ],
						[ 'name' => 'hideable', 'operator' => '===', 'value' => 'yes' ],
					],
				],
			],
		];
		$args = [ 'label' => $label ];

		switch ( $group ) {
			case 'overlay':
			case 'close':
				$args['tab'] = Controls_Manager::TAB_STYLE;
				break;
			default:
				$args['tab'] = Controls_Manager::TAB_CONTENT;
		}

		if ( in_array( $group, [ 'close', 'animation' ], true ) ) {
			$args['conditions'] = $modal_or_hideable;
		} else {
			$args['condition'] = $modal;
		}

		$this->start_controls_section( $id, $args );
	}

	protected function rp_selector( string $part ): string {
		switch ( $part ) {
			case 'layer':
				return '{{WRAPPER}} .rf-sbp__layer';
			case 'overlay':
				return '{{WRAPPER}} .rf-sbp[data-look="modal"] > .rf-sbp__overlay';
			case 'close':
				return '{{WRAPPER}} .rf-sbp__panel > .rf-sbp__close';
			default:
				return '{{WRAPPER}} .rf-sbp__layer > .rf-sbp__panel';
		}
	}

	/** The panel's own Width and Style > Panel padding serve the popup too. */
	protected function rp_skip(): array {
		return [ 'rp_width', 'rp_padding' ];
	}

	/** The close icon takes the panel's text color (Style > Panel). */
	protected function rp_defaults(): array {
		return [ 'rp_close_color' => '' ];
	}

	/* ------------------------------------------------------------ controls */

	protected function register_controls() {
		$this->start_controls_section( 'section_panel', [ 'label' => esc_html__( 'Panel', 'refraction' ) ] );

		$this->add_control( 'look', [
			'label' => esc_html__( 'Placement', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'docked',
			'options' => [
				'docked' => esc_html__( 'Docked to the edge', 'refraction' ),
				'floating' => esc_html__( 'Floating beside the edge', 'refraction' ),
				'inline' => esc_html__( 'In the page (sticks while scrolling)', 'refraction' ),
				'modal' => esc_html__( 'Popup (a dialog over the page)', 'refraction' ),
			],
			'prefix_class' => 'rf-sbp-look-',
			'render_type' => 'template',
		] );

		$this->add_control( 'side', [
			'label' => esc_html__( 'Side', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'default' => 'left',
			'toggle' => false,
			'options' => [
				'left' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'right' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
			],
			'prefix_class' => 'rf-sbp-side-',
			'render_type' => 'template',
			'condition' => [ 'look!' => 'modal' ],
		] );

		$this->add_control( 'push', [
			'label' => esc_html__( 'Move the page aside', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Off: the panel covers the page edge instead.', 'refraction' ),
			'condition' => [ 'look' => [ 'docked', 'floating' ] ],
			'render_type' => 'template',
		] );

		$this->add_responsive_control( 'width', [
			'label' => esc_html__( 'Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'vw', '%' ],
			'range' => [ 'px' => [ 'min' => 120, 'max' => 1600 ], 'vw' => [ 'min' => 10, 'max' => 100 ], '%' => [ 'min' => 10, 'max' => 100 ] ],
			'default' => [ 'size' => 260, 'unit' => 'px' ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-sbp-w: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'gap', [
			'label' => esc_html__( 'Space from the edge', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ] ],
			'default' => [ 'size' => 16, 'unit' => 'px' ],
			'condition' => [ 'look' => 'floating' ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-sbp-gap: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'top', [
			'label' => esc_html__( 'Space at the top', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 300 ] ],
			'description' => esc_html__( 'Leave room for a fixed header.', 'refraction' ),
			'condition' => [ 'look!' => 'modal' ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-sbp-top: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_control( 'full_height', [
			'label' => esc_html__( 'Full screen height', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'condition' => [ 'look' => 'inline' ],
			'prefix_class' => 'rf-sbp-full-',
		] );

		$this->add_control( 'panel_label', [
			'label' => esc_html__( 'Accessible name', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Sidebar', 'refraction' ),
			'label_block' => true,
			'dynamic' => [ 'active' => true ],
		] );

		$this->end_controls_section();

		$this->register_parts_controls();
		$this->register_visibility_controls();

		$this->register_popup_layout_controls();
		$this->register_popup_animation_controls();
		$this->register_popup_behavior_controls();
		$this->register_popup_trigger_controls();

		$this->register_small_controls();
		$this->register_style_controls();

		$this->register_popup_overlay_controls();
		$this->register_popup_close_controls();
	}

	/** Header and footer containers, and the body that scrolls between them. */
	private function register_parts_controls(): void {
		$this->start_controls_section( 'section_parts', [ 'label' => esc_html__( 'Header and footer', 'refraction' ) ] );

		$this->add_control( 'use_header', [
			'label' => esc_html__( 'Header container', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'An empty container above the body, for a title or buttons. It stays in place.', 'refraction' ),
			'render_type' => 'template',
		] );

		$this->add_control( 'use_footer', [
			'label' => esc_html__( 'Footer container', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'An empty container below the body. It stays in place.', 'refraction' ),
			'render_type' => 'template',
		] );

		$this->add_control( 'body_scroll', [
			'label' => esc_html__( 'Only the body scrolls', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Off: the whole panel scrolls, header and footer with it.', 'refraction' ),
			'render_type' => 'template',
		] );

		$this->end_controls_section();
	}

	/** Hiding and showing a docked or floating panel, and how any panel is opened. */
	private function register_visibility_controls(): void {
		$this->start_controls_section( 'section_visibility', [
			'label' => esc_html__( 'Show and hide', 'refraction' ),
			'condition' => [ 'look!' => 'inline' ],
		] );

		$this->add_control( 'modal_preview', [
			'label' => esc_html__( 'Show it as a popup in Edit Mode', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Off: Edit Mode shows it in its place in the page, so the page around it can be edited.', 'refraction' ),
			'condition' => [ 'look' => 'modal' ],
			'render_type' => 'template',
		] );

		$this->add_control( 'hideable', [
			'label' => esc_html__( 'Can be hidden and shown', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Adds the Close Button and Animation settings.', 'refraction' ),
			'condition' => [ 'look' => [ 'docked', 'floating' ] ],
			'render_type' => 'template',
		] );

		$this->add_control( 'start_hidden', [
			'label' => esc_html__( 'Hidden until it is opened', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Edit Mode always shows it, so it can be edited.', 'refraction' ),
			'condition' => [ 'look' => [ 'docked', 'floating' ], 'hideable' => 'yes' ],
			'render_type' => 'template',
		] );

		$opens = [
			'relation' => 'or',
			'terms' => [
				[ 'name' => 'look', 'operator' => '===', 'value' => 'modal' ],
				[ 'name' => 'hideable', 'operator' => '===', 'value' => 'yes' ],
			],
		];

		$this->add_control( 'open_on_record', [
			'label' => esc_html__( 'Open when a record is chosen', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'When a row of a Records Table on the page is clicked (put a Record Details or Record fields inside).', 'refraction' ),
			'conditions' => $opens,
			'render_type' => 'template',
		] );

		$this->add_control( 'show_toggle', [
			'label' => esc_html__( 'A button that shows and hides it', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Its words, place and style are under Button and small screens and Style > Button and drawer.', 'refraction' ),
			'conditions' => $opens,
			'render_type' => 'template',
		] );

		$this->end_controls_section();
	}

	private function register_small_controls(): void {
		$this->start_controls_section( 'section_small', [ 'label' => esc_html__( 'Button and small screens', 'refraction' ) ] );

		$this->add_control( 'collapse', [
			'label' => esc_html__( 'Fold into a button on', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'tablet',
			'options' => [
				'none' => esc_html__( 'Never', 'refraction' ),
				'mobile' => esc_html__( 'Phones', 'refraction' ),
				'tablet' => esc_html__( 'Tablets and phones', 'refraction' ),
				'all' => esc_html__( 'Every screen (always a drawer)', 'refraction' ),
			],
			'description' => esc_html__( 'Folded, the panel opens as a drawer from its side when the button is pressed.', 'refraction' ),
			'condition' => [ 'look!' => 'modal' ],
			'render_type' => 'template',
		] );

		$button = [
			'relation' => 'or',
			'terms' => [
				[
					'relation' => 'and',
					'terms' => [
						[ 'name' => 'look', 'operator' => '!==', 'value' => 'modal' ],
						[ 'name' => 'collapse', 'operator' => '!==', 'value' => 'none' ],
					],
				],
				[ 'name' => 'show_toggle', 'operator' => '===', 'value' => 'yes' ],
			],
		];

		$this->add_control( 'toggle_text', [
			'label' => esc_html__( 'Button text', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Menu', 'refraction' ),
			'dynamic' => [ 'active' => true ],
			'conditions' => $button,
		] );

		$this->add_control( 'toggle_place', [
			'label' => esc_html__( 'Button place', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'fixed',
			'options' => [
				'fixed' => esc_html__( 'Fixed in the top corner', 'refraction' ),
				'inline' => esc_html__( 'Where the widget is', 'refraction' ),
			],
			'prefix_class' => 'rf-sbp-toggle-',
			'conditions' => $button,
		] );

		$this->add_control( 'preview_open', [
			'label' => esc_html__( 'Keep the drawer open in Edit Mode', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'So its content can be edited while the screen is small.', 'refraction' ),
			'condition' => [ 'collapse!' => 'none', 'look!' => 'modal' ],
			'render_type' => 'template',
		] );

		$this->end_controls_section();
	}

	private function register_style_controls(): void {
		$this->start_controls_section( 'section_style_panel', [ 'label' => esc_html__( 'Panel', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_group_control( Group_Control_Background::get_type(), [
			'name' => 'panel_bg',
			'types' => [ 'classic', 'gradient' ],
			'exclude' => [ 'image' ],
			'selector' => '{{WRAPPER}} .rf-sbp__panel',
		] );

		$this->add_control( 'panel_color', [
			'label' => esc_html__( 'Text color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-sbp__panel' => 'color: {{VALUE}}; --rf-sbp-color: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'panel_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em', 'rem' ],
			'selectors' => [ '{{WRAPPER}} .rf-sbp__panel' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );

		$this->add_group_control( Group_Control_Border::get_type(), [
			'name' => 'panel_border',
			'selector' => '{{WRAPPER}} .rf-sbp__panel',
		] );

		$this->add_responsive_control( 'panel_radius', [
			'label' => esc_html__( 'Border radius', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%' ],
			'selectors' => [ '{{WRAPPER}} .rf-sbp__panel' => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );

		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [
			'name' => 'panel_shadow',
			'selector' => '{{WRAPPER}} .rf-sbp__panel',
		] );

		$this->add_control( 'z_index', [
			'label' => esc_html__( 'Stack order (z-index)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'selectors' => [ '{{WRAPPER}}' => '--rf-sbp-z: {{VALUE}};' ],
		] );

		$this->end_controls_section();

		$this->start_controls_section( 'section_style_parts', [
			'label' => esc_html__( 'Header, body and footer', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
		] );

		$this->add_responsive_control( 'parts_gap', [
			'label' => esc_html__( 'Space between them', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-sbp__content' => 'gap: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_control( 'parts_line', [
			'label' => esc_html__( 'Line between them', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Under the header and above the footer.', 'refraction' ),
			'selectors' => [
				'{{WRAPPER}} .rf-sbp__head' => 'border-bottom: 1px solid {{VALUE}};',
				'{{WRAPPER}} .rf-sbp__foot' => 'border-top: 1px solid {{VALUE}};',
			],
		] );

		$this->add_control( 'scrollbar', [
			'label' => esc_html__( 'Scroll bar', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'thin',
			'options' => [
				'thin' => esc_html__( 'Thin', 'refraction' ),
				'auto' => esc_html__( 'The browser\'s', 'refraction' ),
				'none' => esc_html__( 'Hidden (still scrolls)', 'refraction' ),
			],
			'prefix_class' => 'rf-sbp-bar-',
		] );

		$this->end_controls_section();

		$this->start_controls_section( 'section_style_toggle', [
			'label' => esc_html__( 'Button and drawer', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'conditions' => [
				'relation' => 'or',
				'terms' => [
					[ 'name' => 'collapse', 'operator' => '!==', 'value' => 'none' ],
					[ 'name' => 'show_toggle', 'operator' => '===', 'value' => 'yes' ],
				],
			],
		] );

		$this->add_group_control( Group_Control_Typography::get_type(), [
			'name' => 'toggle_type',
			'selector' => '{{WRAPPER}} .rf-sbp__toggle',
		] );

		$this->add_control( 'toggle_color', [
			'label' => esc_html__( 'Button text color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-sbp__toggle' => 'color: {{VALUE}};' ],
		] );

		$this->add_control( 'toggle_bg', [
			'label' => esc_html__( 'Button background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-sbp__toggle' => 'background-color: {{VALUE}};' ],
		] );

		$this->add_control( 'toggle_radius', [
			'label' => esc_html__( 'Button radius', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-sbp__toggle' => 'border-radius: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_control( 'overlay_color', [
			'label' => esc_html__( 'Overlay behind the drawer', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'condition' => [ 'look!' => 'modal' ],
			'selectors' => [ '{{WRAPPER}} .rf-sbp__overlay' => 'background-color: {{VALUE}};' ],
		] );

		$this->end_controls_section();
	}

	/* -------------------------------------------------------------- render */

	private function svg( string $name ): string {
		return Icons::svg( $name, [ 'size' => 22 ] );
	}

	/** What the script needs: how it opens (Popup triggers) and moves (Animation, Behavior). */
	private function script_config( array $s, string $look ): array {
		$hideable = in_array( $look, [ 'docked', 'floating' ], true ) && 'yes' === ( $s['hideable'] ?? '' );

		if ( 'modal' !== $look && ! $hideable ) {
			return [];
		}

		$rules = Popup_Rules::normalize( $s, (int) round( (float) get_option( 'gmt_offset', 0 ) * 3600 ) );

		return [
			'triggers' => 'modal' === $look ? array_filter( $rules['triggers'] ) : [],
			'display' => $rules['display'],
			'record' => 'yes' === ( $s['open_on_record'] ?? '' ),
			'hidden' => 'modal' === $look || 'yes' === ( $s['start_hidden'] ?? '' ),
		];
	}

	protected function render() {
		$s = $this->get_settings_for_display();
		$id = 'rf-sbp-' . $this->get_id();
		$label = '' !== (string) ( $s['panel_label'] ?? '' ) ? $s['panel_label'] : __( 'Sidebar', 'refraction' );
		$text = (string) ( $s['toggle_text'] ?? '' );
		$look = in_array( $s['look'] ?? '', self::LOOKS, true ) ? $s['look'] : 'docked';
		$modal = 'modal' === $look;
		$config = $this->script_config( $s, $look );
		$can_hide = (bool) $config;
		$close = ! $can_hide || 'yes' === ( $s['rp_show_close'] ?? 'yes' );
		$icon = in_array( $s['rp_close_icon'] ?? '', [ 'close', 'cancel' ], true ) ? $s['rp_close_icon'] : 'close';
		$toggle = $can_hide && 'yes' === ( $s['show_toggle'] ?? '' );

		$this->add_render_attribute( 'wrap', [
			'class' => array_filter( [
				'rf-sbp',
				'yes' === ( $s['use_header'] ?? '' ) ? 'has-header' : '',
				'yes' === ( $s['use_footer'] ?? '' ) ? 'has-footer' : '',
				'yes' === ( $s['body_scroll'] ?? 'yes' ) ? 'is-body-scroll' : '',
				$toggle ? 'has-toggle' : '',
				$can_hide ? 'can-hide' : '',
				$can_hide && $close ? 'has-close' : '',
				$can_hide && $config['hidden'] ? 'is-hidden' : '',
			] ),
			'data-side' => 'right' === ( $s['side'] ?? '' ) ? 'right' : 'left',
			'data-look' => $look,
			'data-push' => 'yes' === ( $s['push'] ?? '' ) ? 'yes' : 'no',
			'data-collapse' => $modal ? 'none' : ( in_array( $s['collapse'] ?? '', [ 'none', 'mobile', 'all' ], true ) ? $s['collapse'] : 'tablet' ),
		] );

		if ( $config ) {
			$this->add_render_attribute( 'wrap', 'data-config', (string) wp_json_encode( $config ) );
		}

		$this->add_render_attribute( 'panel', [
			'class' => 'rf-sbp__panel',
			'id' => $id,
			'aria-label' => $label,
			'tabindex' => '-1',
		] );

		if ( $modal ) {
			$this->add_render_attribute( 'panel', [ 'role' => 'dialog', 'aria-modal' => 'true' ] );
		}
		?>
		<div <?php $this->print_render_attribute_string( 'wrap' ); ?>>
			<button type="button" class="rf-sbp__toggle" aria-expanded="false" aria-controls="<?php echo esc_attr( $id ); ?>"<?php echo '' === $text ? ' aria-label="' . esc_attr( $label ) . '"' : ''; ?>>
				<?php echo $this->svg( 'menu' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				<?php if ( '' !== $text ) : ?><span><?php echo esc_html( $text ); ?></span><?php endif; ?>
			</button>
			<div class="rf-sbp__overlay" hidden></div>
			<?php if ( $modal ) : ?><div class="rf-sbp__layer"><?php endif; ?>
			<aside <?php $this->print_render_attribute_string( 'panel' ); ?>>
				<button type="button" class="rf-sbp__close" aria-label="<?php echo esc_attr__( 'Close', 'refraction' ); ?>"><?php echo $this->svg( $icon ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button>
				<div class="rf-sbp__content">
					<div class="rf-sbp__slot rf-sbp__body"><?php $this->print_child( 0 ); ?></div>
					<div class="rf-sbp__slot rf-sbp__head"><?php 'yes' === ( $s['use_header'] ?? '' ) && $this->print_child( 1 ); ?></div>
					<div class="rf-sbp__slot rf-sbp__foot"><?php 'yes' === ( $s['use_footer'] ?? '' ) && $this->print_child( 2 ); ?></div>
				</div>
			</aside>
			<?php if ( $modal ) : ?></div><?php endif; ?>
		</div>
		<?php
	}

	protected function get_initial_config(): array {
		return array_merge( parent::get_initial_config(), [
			'target_container' => [ '.rf-sbp__content' ],
		] );
	}

	protected function content_template() {
		?>
		<#
		const id = 'rf-sbp-' + view.getID(),
			label = settings.panel_label || 'Sidebar',
			look = [ 'floating', 'inline', 'modal' ].includes( settings.look ) ? settings.look : 'docked',
			modal = 'modal' === look,
			canHide = modal || ( [ 'docked', 'floating' ].includes( look ) && 'yes' === settings.hideable ),
			close = ! canHide || 'yes' === settings.rp_show_close,
			collapse = modal ? 'none' : ( [ 'none', 'mobile', 'all' ].includes( settings.collapse ) ? settings.collapse : 'tablet' ),
			classes = [ 'rf-sbp' ];

		if ( 'yes' === settings.use_header ) { classes.push( 'has-header' ); }
		if ( 'yes' === settings.use_footer ) { classes.push( 'has-footer' ); }
		if ( 'yes' === settings.body_scroll ) { classes.push( 'is-body-scroll' ); }
		if ( canHide && 'yes' === settings.show_toggle ) { classes.push( 'has-toggle' ); }
		if ( canHide ) { classes.push( 'can-hide' ); }
		if ( canHide && close ) { classes.push( 'has-close' ); }
		if ( canHide ) { classes.push( 'is-shown' ); }
		// The same data the page gets (script_config()): Edit Mode closes the popup the way its Behavior says.
		const on = ( key ) => undefined === settings[ key ] || 'yes' === settings[ key ],
			ms = ( key, fallback ) => {
				const n = parseInt( settings[ key ], 10 );
				return isNaN( n ) ? fallback : Math.min( 5000, Math.max( 0, n ) );
			},
			config = canHide ? {
				triggers: {},
				display: {
					prevent_scroll: on( 'rp_prevent_scroll' ),
					overlay_close: on( 'rp_close_overlay' ),
					esc_close: on( 'rp_close_esc' ),
					show_close: on( 'rp_show_close' ),
					autoclose: Math.min( 3600, Math.max( 0, parseInt( settings.rp_autoclose, 10 ) || 0 ) ),
					anim_in: settings.rp_anim_in || 'fade',
					anim_out: settings.rp_anim_out || 'fade',
					dur_in: ms( 'rp_anim_in_duration', 300 ),
					dur_out: ms( 'rp_anim_out_duration', 200 ),
				},
				record: 'yes' === settings.open_on_record,
				hidden: modal || 'yes' === settings.start_hidden,
			} : null;
		if ( modal && 'yes' !== settings.modal_preview ) { classes.push( 'is-edit-inline' ); }
		#>
		<div class="{{ classes.join( ' ' ) }}" data-side="{{ 'right' === settings.side ? 'right' : 'left' }}" data-look="{{ look }}" data-push="{{ 'yes' === settings.push ? 'yes' : 'no' }}" data-collapse="{{ collapse }}" data-preview-open="{{ 'yes' === settings.preview_open ? 'yes' : 'no' }}"<# if ( config ) { #> data-config="{{ JSON.stringify( config ) }}"<# } #>>
			<# if ( canHide ) { #><button type="button" class="rf-sbp__reopen" hidden><# if ( modal ) { #><?php echo esc_html__( 'Show the popup again', 'refraction' ); ?><# } else { #><?php echo esc_html__( 'Show the panel again', 'refraction' ); ?><# } #></button><# } #>
			<button type="button" class="rf-sbp__toggle" aria-expanded="false" aria-controls="{{ id }}">
				<?php echo $this->svg( 'menu' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				<# if ( settings.toggle_text ) { #><span>{{ settings.toggle_text }}</span><# } #>
			</button>
			<div class="rf-sbp__overlay" hidden></div>
			<# if ( modal ) { #><div class="rf-sbp__layer"><# } #>
			<aside class="rf-sbp__panel" id="{{ id }}" aria-label="{{ label }}" tabindex="-1"<# if ( modal ) { #> role="dialog" aria-modal="true"<# } #>>
				<button type="button" class="rf-sbp__close" aria-label="Close">
					<# if ( 'cancel' === settings.rp_close_icon ) { #><?php echo $this->svg( 'cancel' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><# } else { #><?php echo $this->svg( 'close' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><# } #>
				</button>
				<div class="rf-sbp__content">
					<div class="rf-sbp__slot rf-sbp__body"></div>
					<div class="rf-sbp__slot rf-sbp__head"></div>
					<div class="rf-sbp__slot rf-sbp__foot"></div>
				</div>
			</aside>
			<# if ( modal ) { #></div><# } #>
		</div>
		<?php
	}
}

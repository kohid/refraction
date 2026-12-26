<?php
namespace Refraction\Modules\TabbedMenu\Classes;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Background;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Includes\Widgets\Parts\Part_Style;
use Refraction\Repeater;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** The settings of Tabbed Menu. The markup is in the widget. */
trait Controls {

	private function add( string $id, string $label, string $type, array $more = [] ): void {
		$this->add_control( $id, [ 'label' => $label, 'type' => $type ] + $more );
	}

	private function choose( string $id, string $label, array $options, string $default, array $more = [] ): void {
		$this->add( $id, $label, Controls_Manager::SELECT, [ 'options' => $options, 'default' => $default ] + $more );
	}

	private function group( string $id, string $label, array $condition = [] ): void {
		$this->add( 'group_' . $id, $label, Controls_Manager::HEADING, [ 'separator' => 'before', 'classes' => 'rf-panel-category' ] + ( $condition ? [ 'condition' => $condition ] : [] ) );
	}

	private function color( string $id, string $label, string $selector, string $css = 'color: {{VALUE}};', array $more = [] ): void {
		$this->add( $id, $label, Controls_Manager::COLOR, [ 'selectors' => [ $selector => $css ] ] + $more );
	}

	/** A slider that writes a variable of the widget. */
	private function size( string $id, string $label, string $variable, int $min, int $max, array $more = [] ): void {
		$this->add_responsive_control( $id, [
			'label' => $label,
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => $min, 'max' => $max ] ],
			'selectors' => [ self::ROOT => $variable . ': {{SIZE}}{{UNIT}};' ],
		] + $more );
	}

	protected function register_controls() {
		$this->menu_controls();
		$this->opening_controls();
		$this->button_part( 'opn', '', [
			'label' => esc_html__( 'Menu Button', 'refraction' ),
			'which' => 'content',
			'exclude' => [ 'link' ],
			'condition' => [ 'display' => 'button' ],
		] );
		$this->update_control( 'opn_text', [ 'placeholder' => esc_html__( 'Menu', 'refraction' ), 'description' => esc_html__( 'Empty: only the lines.', 'refraction' ) ] );
		$this->submenu_controls();
		$this->motion_controls();
		$this->button_styles();
		$this->panel_styles();
		$this->tab_styles();
		$this->link_styles();
		$this->submenu_styles();
	}

	/* ---------- Content ---------- */

	private function menu_controls(): void {
		$menus = [ '' => esc_html__( 'Choose a menu', 'refraction' ) ];

		foreach ( wp_get_nav_menus() as $menu ) {
			$menus[ $menu->slug ] = $menu->name;
		}

		$row = new Repeater();
		$row->add_control( 'kind', [
			'label' => esc_html__( 'This Is', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [
				'tab' => esc_html__( 'A tab', 'refraction' ),
				'link' => esc_html__( 'A link in the tab above', 'refraction' ),
				'sub' => esc_html__( 'A link under the link above', 'refraction' ),
			],
			'default' => 'link',
		] );
		$row->add_control( 'label', [ 'label' => esc_html__( 'Text', 'refraction' ), 'type' => Controls_Manager::TEXT, 'label_block' => true, 'default' => '', 'dynamic' => [ 'active' => true ] ] );
		$row->add_control( 'link', [ 'label' => esc_html__( 'Link', 'refraction' ), 'type' => Controls_Manager::URL, 'dynamic' => [ 'active' => true ], 'condition' => [ 'kind!' => 'tab' ] ] );
		$row->add_control( 'icon', [ 'label' => esc_html__( 'Icon', 'refraction' ), 'type' => Controls_Manager::ICONS, 'skin' => 'inline', 'label_block' => false ] );
		$row->add_control( 'from', [
			'label' => esc_html__( 'Its Links', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [
				'rows' => esc_html__( 'The rows under this one', 'refraction' ),
				'menu' => esc_html__( 'A menu of this site', 'refraction' ),
			],
			'default' => 'rows',
			'condition' => [ 'kind' => 'tab' ],
		] );
		$row->add_control( 'menu', [
			'label' => esc_html__( 'Menu', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => $menus,
			'default' => '',
			'description' => esc_html__( 'Made in WordPress: Appearance > Menus. Its submenus come along.', 'refraction' ),
			'condition' => [ 'kind' => 'tab', 'from' => 'menu' ],
		] );

		$this->content_section( 'section_menu', esc_html__( 'Tabs And Links', 'refraction' ) );
		$this->add( 'items', esc_html__( 'Drag to change the order', 'refraction' ), Controls_Manager::REPEATER, [
			'description' => esc_html__( 'With one tab only, no tabs are shown.', 'refraction' ),
			'fields' => $row->get_controls(),
			// The step inwards shows what belongs to what. No `}` inside the braces: the template language stops at it.
			'title_field' => '<span style="padding-inline-start:{{ "tab" === kind ? 0 : "sub" === kind ? 28 : 14 }}px;font-weight:{{ "tab" === kind ? 700 : 400 }}">{{{ _.escape( label ) || ( "tab" === kind ? "' . esc_js( __( 'Tab', 'refraction' ) ) . '" : "' . esc_js( __( 'Link', 'refraction' ) ) . '" ) }}}</span>',
			'default' => array_map( static fn( array $one ) => [ '_id' => $one[0], 'kind' => $one[1], 'label' => $one[2] ] + ( 'tab' === $one[1] ? [] : [ 'link' => [ 'url' => '#' ] ] ), [
				[ 'rftm001', 'tab', esc_html__( 'Tab 1', 'refraction' ) ],
				[ 'rftm002', 'link', esc_html__( 'Link 1', 'refraction' ) ],
				[ 'rftm003', 'link', esc_html__( 'Link 2', 'refraction' ) ],
				[ 'rftm004', 'sub', esc_html__( 'Link under link 2', 'refraction' ) ],
				[ 'rftm005', 'sub', esc_html__( 'Another one', 'refraction' ) ],
				[ 'rftm006', 'link', esc_html__( 'Link 3', 'refraction' ) ],
				[ 'rftm007', 'tab', esc_html__( 'Tab 2', 'refraction' ) ],
				[ 'rftm008', 'link', esc_html__( 'Link 4', 'refraction' ) ],
				[ 'rftm009', 'link', esc_html__( 'Link 5', 'refraction' ) ],
			] ),
		] );
		$this->add( 'nav_label', esc_html__( 'Name For Screen Readers', 'refraction' ), Controls_Manager::TEXT, [ 'default' => esc_html__( 'Main menu', 'refraction' ), 'separator' => 'before' ] );
		$this->end_section();
	}

	private function opening_controls(): void {
		$button = [ 'condition' => [ 'display' => 'button' ] ];

		$this->content_section( 'section_opening', esc_html__( 'Opening', 'refraction' ) );
		$this->choose( 'display', esc_html__( 'Menu Shows', 'refraction' ), [
			'button' => esc_html__( 'When its button is pressed', 'refraction' ),
			'page' => esc_html__( 'Always, on the page', 'refraction' ),
		], 'button' );
		$this->choose( 'preview', esc_html__( 'Show In Edit Mode', 'refraction' ), [
			'open' => esc_html__( 'Open', 'refraction' ),
			'sub' => esc_html__( 'Open, with a submenu', 'refraction' ),
			'closed' => esc_html__( 'Closed', 'refraction' ),
		], 'open', [ 'description' => esc_html__( 'Only for you, while you design it. Pressing a row above shows its tab too.', 'refraction' ) ] );
		$this->choose( 'first', esc_html__( 'Opens With', 'refraction' ), [
			'current' => esc_html__( 'The tab of the page they are on', 'refraction' ),
			'first' => esc_html__( 'The first tab', 'refraction' ),
		], 'current' );
		$this->add_responsive_control( 'button_place', [
			'label' => esc_html__( 'Button Stands', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => self::sides(),
			'selectors' => [ self::ROOT => 'justify-content: {{VALUE}};' ],
		] + $button );
		$this->choose( 'panel_side', esc_html__( 'Panel Lines Up With', 'refraction' ), [
			'end' => esc_html__( 'The right of the button', 'refraction' ),
			'center' => esc_html__( 'The middle of the button', 'refraction' ),
			'start' => esc_html__( 'The left of the button', 'refraction' ),
		], 'end', [ 'description' => esc_html__( 'It never leaves the screen: near an edge it moves in.', 'refraction' ) ] + $button );
		$this->choose( 'mark', esc_html__( 'On The Button', 'refraction' ), [
			'three' => esc_html__( 'Three lines that become a cross', 'refraction' ),
			'two' => esc_html__( 'Two lines that become a cross', 'refraction' ),
			'uneven' => esc_html__( 'Three uneven lines that become a cross', 'refraction' ),
			'icon' => esc_html__( 'Icons of my own', 'refraction' ),
			'none' => esc_html__( 'Only the text', 'refraction' ),
		], 'three', [ 'separator' => 'before' ] + $button );
		$own = [ 'condition' => [ 'display' => 'button', 'mark' => 'icon' ] ];
		$this->add( 'mark_icon', esc_html__( 'Icon', 'refraction' ), Controls_Manager::ICONS, [ 'skin' => 'inline', 'label_block' => false, 'default' => [ 'value' => 'fas fa-bars', 'library' => 'fa-solid' ] ] + $own );
		$this->add( 'mark_icon_open', esc_html__( 'Icon While Open', 'refraction' ), Controls_Manager::ICONS, [ 'skin' => 'inline', 'label_block' => false, 'default' => [ 'value' => 'fas fa-times', 'library' => 'fa-solid' ] ] + $own );
		$this->end_section();
	}

	private static function sides(): array {
		return [
			'flex-start' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
			'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
			'flex-end' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
		];
	}

	private function submenu_controls(): void {
		$beside = [ 'condition' => [ 'sub_open' => 'beside' ] ];

		$this->content_section( 'section_submenu', esc_html__( 'Submenus', 'refraction' ) );
		$this->choose( 'sub_open', esc_html__( 'Open', 'refraction' ), [
			'beside' => esc_html__( 'Beside the panel', 'refraction' ),
			'under' => esc_html__( 'Under their link', 'refraction' ),
		], 'beside', [ 'description' => esc_html__( 'Where there is no room beside the panel, as on a phone, they open under their link.', 'refraction' ) ] );
		$this->choose( 'sub_side', esc_html__( 'Side', 'refraction' ), [
			'auto' => esc_html__( 'Where there is room', 'refraction' ),
			'left' => esc_html__( 'Left', 'refraction' ),
			'right' => esc_html__( 'Right', 'refraction' ),
		], 'auto', $beside );
		$this->add( 'sub_hold', esc_html__( 'Stay Open For (ms)', 'refraction' ), Controls_Manager::SLIDER, [ 'range' => [ 'px' => [ 'min' => 0, 'max' => 1000, 'step' => 50 ] ], 'default' => [ 'size' => 300 ], 'description' => esc_html__( 'After the pointer leaves.', 'refraction' ) ] + $beside );
		$this->choose( 'press', esc_html__( 'Tapping A Link With A Submenu', 'refraction' ), [
			'open' => esc_html__( 'Opens it, a second tap goes to its page', 'refraction' ),
			'go' => esc_html__( 'Goes to its page, the arrow opens it', 'refraction' ),
		], 'open' );
		$this->group( 'arrow', esc_html__( 'Arrow', 'refraction' ) );
		$this->add( 'arrow_icon', esc_html__( 'Icon', 'refraction' ), Controls_Manager::ICONS, [ 'skin' => 'inline', 'label_block' => false, 'description' => esc_html__( 'Empty: a thin arrow. Choose one that points down.', 'refraction' ) ] );
		$this->choose( 'arrow_place', esc_html__( 'Position', 'refraction' ), [
			'before' => esc_html__( 'Before the text', 'refraction' ),
			'after' => esc_html__( 'After the text', 'refraction' ),
			'end' => esc_html__( 'At the end of the line', 'refraction' ),
		], 'end' );
		$this->add( 'arrow_turn', esc_html__( 'Turns To The Submenu', 'refraction' ), Controls_Manager::SWITCHER, [ 'default' => 'yes' ] );
		$this->end_section();
	}

	private function motion_controls(): void {
		$this->content_section( 'section_motion', esc_html__( 'Movement', 'refraction' ) );
		$this->choose( 'opens', esc_html__( 'Panel Opens With', 'refraction' ), [
			'grow' => esc_html__( 'Grow from the button', 'refraction' ),
			'unfold' => esc_html__( 'Unfold', 'refraction' ),
			'drop' => esc_html__( 'Drop', 'refraction' ),
			'fade' => esc_html__( 'Fade', 'refraction' ),
			'none' => esc_html__( 'None', 'refraction' ),
		], 'grow', [ 'condition' => [ 'display' => 'button' ] ] );
		$this->choose( 'changes', esc_html__( 'Tabs Change With', 'refraction' ), [
			'slide' => esc_html__( 'Slide', 'refraction' ),
			'fade' => esc_html__( 'Fade', 'refraction' ),
			'none' => esc_html__( 'None', 'refraction' ),
		], 'slide' );
		$this->add( 'follow', esc_html__( 'Links Come In One After Another', 'refraction' ), Controls_Manager::SWITCHER, [ 'default' => 'yes' ] );
		$this->add( 'duration', esc_html__( 'Speed (ms)', 'refraction' ), Controls_Manager::SLIDER, [ 'range' => [ 'px' => [ 'min' => 100, 'max' => 1000, 'step' => 20 ] ], 'default' => [ 'size' => 260 ] ] );
		$this->end_section();
	}

	/* ---------- Style ---------- */

	private function button_styles(): void {
		$on = [ 'display' => 'button' ];
		$button = '{{WRAPPER}} .rf-tm__open .rf-tm__button.refraction-button';

		$this->button_part( 'opn', '', [ 'label' => esc_html__( 'Menu Button', 'refraction' ), 'which' => 'style', 'condition' => $on ] );
		$this->style_section( 'style_mark', esc_html__( 'Menu Button: Size And Lines', 'refraction' ), $on );
		$this->size( 'button_size', esc_html__( 'Button Size', 'refraction' ), '--tm-button', 24, 100 );
		$this->size( 'mark_size', esc_html__( 'Lines Or Icon Width', 'refraction' ), '--tm-mark', 10, 60 );
		$this->size( 'mark_line', esc_html__( 'Line Thickness', 'refraction' ), '--tm-line', 1, 10, [ 'condition' => [ 'mark' => [ 'three', 'two', 'uneven' ] ] ] );
		$this->size( 'mark_gap', esc_html__( 'Between The Lines', 'refraction' ), '--tm-line-gap', 1, 16, [ 'condition' => [ 'mark' => [ 'three', 'two', 'uneven' ] ] ] );
		$this->color( 'mark_color', esc_html__( 'Lines Or Icon Color', 'refraction' ), self::ROOT . ' .rf-tm__mark', 'color: {{VALUE}};', [ 'description' => esc_html__( 'Empty: the color of the button\'s text.', 'refraction' ) ] );
		$this->color( 'mark_color_hover', esc_html__( 'Color On Hover', 'refraction' ), self::ROOT . ' .rf-tm__button:is(:hover, :focus-visible) .rf-tm__mark' );
		$this->group( 'open_look', esc_html__( 'While The Menu Is Open', 'refraction' ) );
		$open = $button . '[aria-expanded="true"]';
		$this->color( 'open_color', esc_html__( 'Color', 'refraction' ), $open . ', ' . $open . ' .rf-tm__mark', 'color: {{VALUE}}; fill: {{VALUE}};' );
		$this->color( 'open_background', esc_html__( 'Background Color', 'refraction' ), $open, 'background-color: {{VALUE}}; background-image: none;' );
		$this->color( 'open_border', esc_html__( 'Border Color', 'refraction' ), $open, 'border-color: {{VALUE}};' );
		$this->end_section();
	}

	private function panel_styles(): void {
		$box = '{{WRAPPER}} .rf-tm .rf-tm__panel';

		$this->style_section( 'style_panel', esc_html__( 'Panel', 'refraction' ) );
		$this->size( 'panel_width', esc_html__( 'Width', 'refraction' ), '--tm-width', 200, 900 );
		$this->size( 'panel_gap', esc_html__( 'Distance From The Button', 'refraction' ), '--tm-gap', 0, 60, [ 'condition' => [ 'display' => 'button' ] ] );
		$this->group( 'panel_look', esc_html__( 'Around Everything', 'refraction' ) );
		$this->box( 'panel', $box );
		$this->group( 'sheet', esc_html__( 'Behind The Links', 'refraction' ) );
		Part_Style::add( $this, 'sheet', self::ROOT . ' .rf-tm__sheets', [ 'background', 'border', 'corners', 'padding' ] );
		$this->end_section();
	}

	/** Background, border, corners, shadow and padding, in the order of every box. */
	private function box( string $id, string $selector ): void {
		$this->add_group_control( Group_Control_Background::get_type(), [ 'name' => $id . '_background', 'types' => [ 'classic', 'gradient' ], 'selector' => $selector ] );
		$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => $id . '_border', 'selector' => $selector ] );
		Part_Style::add( $this, $id . '_box', $selector, [ 'corners', 'shadow', 'padding' ] );
	}

	private function tab_styles(): void {
		$tab = self::ROOT . ' .rf-tm__tab';

		$this->style_section( 'style_tabs', esc_html__( 'Tabs', 'refraction' ) );
		$this->add_responsive_control( 'tabs_width', [
			'label' => esc_html__( 'Tabs Are', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [
				'1 1 auto' => esc_html__( 'As wide as the panel together', 'refraction' ),
				'1 1 0' => esc_html__( 'As wide as the panel, all the same', 'refraction' ),
				'0 1 auto' => esc_html__( 'As wide as their words', 'refraction' ),
			],
			'default' => '1 1 auto',
			'selectors' => [ $tab => 'flex: {{VALUE}};' ],
		] );
		$this->size( 'tabs_gap', esc_html__( 'Space Between Tabs', 'refraction' ), '--tm-tab-gap', 0, 40 );
		$this->size( 'tabs_space', esc_html__( 'Space Under The Tabs', 'refraction' ), '--tm-tab-space', 0, 40 );
		Part_Style::add( $this, 'tab', $tab, [ 'font', 'corners', 'padding' ] );
		Part_Style::add( $this, 'tab_look', $tab . ':where(:not([aria-selected="true"]))', [ 'color', 'background', 'border' ], [ 'heading' => esc_html__( 'Closed Tabs', 'refraction' ), 'hover' => true ] );
		Part_Style::add( $this, 'tab_open', $tab . '[aria-selected="true"]', [ 'color', 'background', 'border' ], [ 'heading' => esc_html__( 'Open Tab', 'refraction' ) ] );
		$this->icon_size( 'tab', self::ROOT . ' .rf-tm__tab .rf-tm__icon' );
		$this->end_section();
	}

	private function icon_size( string $id, string $selector ): void {
		$this->group( $id . '_icon', esc_html__( 'Icons', 'refraction' ) );
		$this->color( $id . '_icon_color', esc_html__( 'Color', 'refraction' ), $selector );
		$this->add_responsive_control( $id . '_icon_size', [ 'label' => esc_html__( 'Size', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'size_units' => [ 'px', 'em' ], 'range' => [ 'px' => [ 'min' => 8, 'max' => 60 ] ], 'selectors' => [ $selector => 'font-size: {{SIZE}}{{UNIT}};' ] ] );
	}

	private function link_styles(): void {
		$link = self::ROOT . ' .rf-tm__link';

		$this->style_section( 'style_links', esc_html__( 'Links', 'refraction' ) );
		$this->size( 'links_gap', esc_html__( 'Space Between Links', 'refraction' ), '--tm-link-gap', 0, 40 );
		Part_Style::add( $this, 'link', $link, [ 'font', 'corners', 'padding' ] );
		$this->choose( 'link_hover', esc_html__( 'On Hover', 'refraction' ), [
			'none' => esc_html__( 'Only the color', 'refraction' ),
			'shift' => esc_html__( 'Move aside', 'refraction' ),
			'line' => esc_html__( 'A line grows under it', 'refraction' ),
		], 'none' );
		Part_Style::add( $this, 'link_look', $link . ':where(:not(.is-current))', [ 'color', 'background' ], [ 'heading' => esc_html__( 'Colors', 'refraction' ), 'hover' => true, 'hover_selector' => self::ROOT . ' .rf-tm__row:hover > .rf-tm__link, ' . self::ROOT . ' .rf-tm__item.is-open > .rf-tm__row > .rf-tm__link' ] );
		Part_Style::add( $this, 'link_current', self::ROOT . ' .rf-tm__link.is-current', [ 'color', 'background' ], [ 'heading' => esc_html__( 'The Page They Are On', 'refraction' ) ] );
		$this->icon_size( 'link', $link . ' .rf-tm__icon' );
		$this->group( 'arrow_look', esc_html__( 'Arrow', 'refraction' ) );
		$this->color( 'arrow_color', esc_html__( 'Color', 'refraction' ), self::ROOT . ' .rf-tm__more' );
		$this->color( 'arrow_color_open', esc_html__( 'Color On Hover And While Open', 'refraction' ), self::ROOT . ' .rf-tm__row:hover > .rf-tm__more, ' . self::ROOT . ' .rf-tm__item.is-open > .rf-tm__row > .rf-tm__more' );
		$this->size( 'arrow_size', esc_html__( 'Size', 'refraction' ), '--tm-arrow', 6, 40 );
		$this->size( 'arrow_gap', esc_html__( 'Space From The Text', 'refraction' ), '--tm-arrow-gap', 0, 40 );
		$this->end_section();
	}

	private function submenu_styles(): void {
		$sub = self::ROOT . ' .rf-tm__list > .rf-tm__item > .rf-tm__sub';
		$link = self::ROOT . ' .rf-tm__sub .rf-tm__link';

		$this->style_section( 'style_submenu', esc_html__( 'Submenus', 'refraction' ) );
		$this->size( 'sub_width', esc_html__( 'Width', 'refraction' ), '--tm-sub-width', 120, 600, [ 'description' => esc_html__( 'Empty: as wide as its longest link.', 'refraction' ), 'condition' => [ 'sub_open' => 'beside' ] ] );
		$this->size( 'sub_gap', esc_html__( 'Distance From The Panel', 'refraction' ), '--tm-sub-gap', -40, 40, [ 'description' => esc_html__( 'Below zero it lies over the edge of the panel.', 'refraction' ), 'condition' => [ 'sub_open' => 'beside' ] ] );
		$this->size( 'sub_indent', esc_html__( 'Step In, Under A Link', 'refraction' ), '--tm-indent', 0, 60 );
		$this->box( 'sub', $sub );
		$this->group( 'sub_links', esc_html__( 'Links In It', 'refraction' ) );
		$this->size( 'sub_links_gap', esc_html__( 'Space Between Links', 'refraction' ), '--tm-sub-link-gap', 0, 40 );
		Part_Style::add( $this, 'sub_link', $link, [ 'font', 'padding' ] );
		Part_Style::add( $this, 'sub_link_look', $link . ':where(:not(.is-current))', [ 'color', 'background' ], [ 'hover' => true, 'hover_selector' => self::ROOT . ' .rf-tm__sub .rf-tm__row:hover > .rf-tm__link' ] );
		$this->end_section();
	}
}

<?php
namespace Refraction\Modules\FloatingContainer\Widgets;

use Refraction\Controls_Manager;
use Refraction\Modules\NestedElements\Base\Widget_Nested_Base;
use Refraction\Modules\NestedElements\Controls\Control_Nested_Repeater;
use Refraction\Modules\ProWidgets\Module as ProWidgets;
use Refraction\Repeater;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Floating Container (0.175.0): a canvas of containers (three to start, Add Item for more) that float gently and answer
 * the mouse, like Phone Showcase's floating cards, but each one an empty Container to fill with any widgets.
 *
 * Each item is placed by its own Advanced > Position settings (Absolute, Horizontal and Vertical Offset, per screen
 * size), anywhere in the canvas or past its edges. In the editor's preview each item has a handle: drag it and those
 * Offsets are written for the screen size shown (assets/js/frontend/handlers/floating-container.js). Per screen size
 * the items can also stack one under another (the default on phones), where they keep floating.
 *
 * The floating is animejs, written to --rf-fc-x/y/r (the CSS `translate` and `rotate`), so it adds to the item's own
 * Transform settings; the hover is CSS (assets/scss/frontend.scss).
 */
class Floating_Container extends Widget_Nested_Base {

	public function get_name() {
		return 'refraction-floating-container';
	}

	public function get_title() {
		return esc_html__( 'Floating Container', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-container';
	}

	public function get_categories() {
		return [ ProWidgets::CATEGORY ];
	}

	public function get_keywords() {
		return [ 'floating', 'float', 'container', 'cards', 'hover', 'drag', 'free', 'canvas', 'nested', 'badges' ];
	}

	public function get_style_depends(): array {
		return [ 'widget-floating-container' ];
	}

	/** animejs: the floating. */
	public function get_script_depends(): array {
		return [ 'refraction-anime' ];
	}

	protected function is_dynamic_content(): bool {
		return false;
	}

	protected function get_html_wrapper_class() {
		return 'refraction-widget-floating-container';
	}

	// ---------------------------------------------------------------- the items

	/** Where the first items sit: left and top in % of the canvas. */
	const STARTS = [
		[ 4, 8 ],
		[ 60, 4 ],
		[ 30, 56 ],
	];

	/**
	 * An item: a Container placed absolutely (its own Advanced > Position), looking like a floating card to start:
	 * white, rounded, with a soft shadow. No Width or Min Height (0.183.0): it is the size of what it holds until the
	 * person sets one; no hover look either, which the person sets (Style > Hover, or the item's Advanced > Motion
	 * Effects: Entrance, Reveal, Hover animation).
	 */
	protected function item_container( int $index ): array {
		[ $x, $y ] = static::STARTS[ ( $index - 1 ) % count( static::STARTS ) ];
		$px = function ( $n ) {
			return [ 'unit' => 'px', 'top' => (string) $n, 'right' => (string) $n, 'bottom' => (string) $n, 'left' => (string) $n, 'isLinked' => true ];
		};

		return [
			'elType' => 'container',
			'settings' => [
				'_title' => sprintf( $this->get_default_children_title(), $index ),
				'content_width' => 'full',
				'padding' => $px( 24 ),
				'background_background' => 'classic',
				'background_color' => '#FFFFFF',
				'border_radius' => $px( 18 ),
				'box_shadow_box_shadow_type' => 'yes',
				'box_shadow_box_shadow' => [ 'horizontal' => 0, 'vertical' => 20, 'blur' => 44, 'spread' => -14, 'color' => 'rgba(15,23,42,0.22)' ],
				'position' => 'absolute',
				'_offset_x' => [ 'unit' => '%', 'size' => $x ],
				'_offset_y' => [ 'unit' => '%', 'size' => $y ],
			],
			'elements' => [],
		];
	}

	protected function get_default_children_elements() {
		return [ $this->item_container( 1 ), $this->item_container( 2 ), $this->item_container( 3 ) ];
	}

	protected function get_default_repeater_title_setting_key() {
		return 'item_title';
	}

	protected function get_default_children_title() {
		/* translators: %d: Item index. */
		return esc_html__( 'Floating #%d', 'refraction' );
	}

	protected function get_default_children_placeholder_selector() {
		return '.rf-fc';
	}

	/** A new item starts like the first ones (placed, white, rounded, shadowed). */
	protected function new_items_like_defaults(): bool {
		return true;
	}

	// ---------------------------------------------------------------- controls

	protected function register_controls() {
		$this->register_items_controls();
		$this->register_canvas_controls();
		$this->register_float_controls();
		$this->register_hover_controls();
	}

	/** The Content section that lists the items. */
	protected function items_section_label(): string {
		return esc_html__( 'Floating Containers', 'refraction' );
	}

	protected function register_items_controls() {
		$this->start_controls_section( 'section_items', [ 'label' => $this->items_section_label() ] );

		$repeater = new Repeater();
		$repeater->add_control( 'item_title', [
			'label' => esc_html__( 'Title', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Floating', 'refraction' ),
			'label_block' => true,
			'description' => esc_html__( 'For the panel and the Navigator. The item is the container under this widget, with all a container\'s settings.', 'refraction' ),
		] );

		$this->item_fields( $repeater );

		$this->add_control( 'items', [
			'label' => esc_html__( 'Items', 'refraction' ),
			'type' => Control_Nested_Repeater::CONTROL_TYPE,
			'fields' => $repeater->get_controls(),
			// The rows' names follow get_default_children_title(), so new rows are numbered on from them.
			'default' => array_map( function ( $n ) {
				return [ 'item_title' => sprintf( $this->get_default_children_title(), $n ) ];
			}, [ 1, 2, 3 ] ),
			'title_field' => '{{{ item_title }}}',
			'button_text' => esc_html__( 'Add Item', 'refraction' ),
		] );

		$this->add_control( 'items_tip', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'To place an item, drag its handle (the round grip at its top left) in the preview: inside the canvas or past its edges. It is saved for the screen size shown. The exact numbers are in the item\'s Advanced > Position.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );

		$this->end_controls_section();
	}

	/** More settings for each item's row (a widget built on this one adds its own). */
	protected function item_fields( Repeater $repeater ) {}

	protected function register_canvas_controls() {
		$this->start_controls_section( 'section_canvas', [ 'label' => esc_html__( 'Canvas', 'refraction' ) ] );

		$this->add_responsive_control( 'layout', [
			'label' => esc_html__( 'Items', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'free',
			'tablet_default' => 'free',
			'mobile_default' => 'stack',
			'options' => [
				'free' => esc_html__( 'Where I put them', 'refraction' ),
				'stack' => esc_html__( 'One under another', 'refraction' ),
			],
			'description' => esc_html__( 'Per screen size. One under another suits phones, where free places would cover each other; they keep floating.', 'refraction' ),
			'selectors_dictionary' => [
				'free' => '--rf-fc-display: block; --rf-fc-pos: absolute; --rf-fc-sw: initial; --rf-fc-min: var(--rf-fc-h, 520px);',
				'stack' => '--rf-fc-display: flex; --rf-fc-pos: static; --rf-fc-sw: var(--rf-fc-stack-w, 100%); --rf-fc-min: 0px;',
			],
			'selectors' => [ '{{WRAPPER}} .rf-fc' => '{{VALUE}}' ],
		] );

		$this->add_responsive_control( 'canvas_height', [
			'label' => esc_html__( 'Canvas Height', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'vh', 'em' ],
			'range' => [ 'px' => [ 'min' => 100, 'max' => 1400 ], 'vh' => [ 'min' => 10, 'max' => 100 ], 'em' => [ 'min' => 5, 'max' => 80 ] ],
			'default' => [ 'unit' => 'px', 'size' => 520 ],
			'tablet_default' => [ 'unit' => 'px', 'size' => 460 ],
			'description' => esc_html__( 'The room the items float in (with Items: Where I put them). Items can still go past it.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}} .rf-fc' => '--rf-fc-h: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_control( 'overflow', [
			'label' => esc_html__( 'Past The Edges', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Show the whole item', 'refraction' ),
				'clip' => esc_html__( 'Cut it off at the canvas edge', 'refraction' ),
			],
			'selectors' => [ '{{WRAPPER}} .rf-fc' => 'overflow: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'stack_gap', [
			'label' => esc_html__( 'One Under Another: Space Between', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'max' => 120 ], 'em' => [ 'max' => 8 ] ],
			// More than twice the float distance, so stacked items floating out of step never touch.
			'default' => [ 'unit' => 'px', 'size' => 32 ],
			'separator' => 'before',
			'selectors' => [ '{{WRAPPER}} .rf-fc' => '--rf-fc-gap: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'stack_width', [
			'label' => esc_html__( 'One Under Another: Item Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%', 'px' ],
			'range' => [ '%' => [ 'min' => 20, 'max' => 100 ], 'px' => [ 'min' => 120, 'max' => 900 ] ],
			'default' => [ 'unit' => '%', 'size' => 100 ],
			'selectors' => [ '{{WRAPPER}} .rf-fc' => '--rf-fc-stack-w: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'stack_align', [
			'label' => esc_html__( 'One Under Another: Align', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'flex-start' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
				'flex-end' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
			],
			'default' => 'center',
			'selectors' => [ '{{WRAPPER}} .rf-fc' => '--rf-fc-align: {{VALUE}};' ],
		] );

		$this->end_controls_section();
	}

	protected function register_float_controls() {
		$this->start_controls_section( 'section_float', [ 'label' => esc_html__( 'Floating', 'refraction' ) ] );

		// Read by the front-end script only: no CSS, no new render.
		$js = [ 'frontend_available' => true, 'render_type' => 'none' ];

		$this->add_control( 'float', $js + [
			'label' => esc_html__( 'Motion', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'bob',
			'options' => [
				'' => esc_html__( 'None (still)', 'refraction' ),
				'bob' => esc_html__( 'Up and down', 'refraction' ),
				'sway' => esc_html__( 'Side to side', 'refraction' ),
				'drift' => esc_html__( 'Figure of eight', 'refraction' ),
				'orbit' => esc_html__( 'Small circles', 'refraction' ),
				'mixed' => esc_html__( 'Each its own way', 'refraction' ),
			],
			'description' => esc_html__( 'Plays in the editor too. Visitors who ask for less motion see the items still.', 'refraction' ),
		] );

		$this->add_control( 'float_distance', $js + [
			'label' => esc_html__( 'Distance (px)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 80 ] ],
			'default' => [ 'unit' => 'px', 'size' => 12 ],
			'condition' => [ 'float!' => '' ],
		] );

		$this->add_control( 'float_tilt', $js + [
			'label' => esc_html__( 'Rock (deg)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 15, 'step' => 0.5 ] ],
			'default' => [ 'unit' => 'px', 'size' => 1.5 ],
			'description' => esc_html__( 'A little turn back and forth while floating. 0: none.', 'refraction' ),
			'condition' => [ 'float!' => '' ],
		] );

		$this->add_control( 'float_duration', $js + [
			'label' => esc_html__( 'Time For One Float (s)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 30, 'step' => 0.5 ] ],
			'default' => [ 'unit' => 'px', 'size' => 6 ],
			'condition' => [ 'float!' => '' ],
		] );

		$this->add_control( 'float_out_of_step', $js + [
			'label' => esc_html__( 'Out Of Step', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Each item at a different point of its float, so they never move together.', 'refraction' ),
			'condition' => [ 'float!' => '' ],
		] );

		$this->add_control( 'float_own_speed', $js + [
			'label' => esc_html__( 'Each At Its Own Speed', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'condition' => [ 'float!' => '' ],
		] );

		$this->add_control( 'float_pause_hover', $js + [
			'label' => esc_html__( 'Stop Floating Under The Mouse', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'The item holds still while pointed at, so its links are easy to click.', 'refraction' ),
			'condition' => [ 'float!' => '' ],
		] );

		$this->end_controls_section();
	}

	protected function register_hover_controls() {
		$this->start_controls_section( 'section_style_hover', [
			'label' => esc_html__( 'Hover', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
		] );

		$this->add_control( 'hover_tip', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'Nothing moves on hover until you set it here: how an item moves when pointed at (with a mouse; touch screens keep it still). Each item also has its own Entrance animation, Reveal and Hover animation (select it, Advanced > Motion Effects), and its own hover colours and shadow (Style > Background or Border > Hover).', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );

		$this->add_control( 'hover_lift', [
			'label' => esc_html__( 'Lift (px)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'default' => [ 'unit' => 'px', 'size' => 0 ],
			'selectors' => [ '{{WRAPPER}} .rf-fc' => '--rf-fc-lift: {{SIZE}}px;' ],
		] );

		$this->add_control( 'hover_grow', [
			'label' => esc_html__( 'Grow (%)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 90, 'max' => 125 ] ],
			'default' => [ 'unit' => 'px', 'size' => 100 ],
			'selectors' => [ '{{WRAPPER}} .rf-fc' => '--rf-fc-grow: calc({{SIZE}} / 100);' ],
		] );

		$this->add_control( 'hover_tilt', [
			'label' => esc_html__( 'Turn (deg)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => -15, 'max' => 15, 'step' => 0.5 ] ],
			'default' => [ 'unit' => 'px', 'size' => 0 ],
			'selectors' => [ '{{WRAPPER}} .rf-fc' => '--rf-fc-turn: {{SIZE}}deg;' ],
		] );

		$this->add_control( 'hover_front', [
			'label' => esc_html__( 'Comes To The Front', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Over the items it overlaps.', 'refraction' ),
			'prefix_class' => 'rf-fc-front-',
		] );

		$this->add_control( 'hover_dim', [
			'label' => esc_html__( 'The Others Fade To (%)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 10, 'max' => 100 ] ],
			'default' => [ 'unit' => 'px', 'size' => 100 ],
			'description' => esc_html__( '100: they stay as they are.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}} .rf-fc' => '--rf-fc-dim: calc({{SIZE}} / 100);' ],
		] );

		$this->add_control( 'hover_speed', [
			'label' => esc_html__( 'Speed (ms)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 1500, 'step' => 50 ] ],
			'default' => [ 'unit' => 'px', 'size' => 350 ],
			'selectors' => [ '{{WRAPPER}} .rf-fc' => '--rf-fc-speed: {{SIZE}}ms;' ],
		] );

		$this->end_controls_section();
	}

	// ---------------------------------------------------------------- output

	/** The editor's grips' name, for screen readers (%d: the item's number). */
	protected function move_label(): string {
		/* translators: %d: The item's number. */
		return __( 'Move floating item %d (arrow keys move it too)', 'refraction' );
	}

	protected function render() {
		?>
		<div class="rf-fc" data-move-label="<?php echo esc_attr( $this->move_label() ); ?>">
			<?php foreach ( $this->get_children() as $child ) {
				$child->print_element();
			} ?>
		</div>
		<?php
	}

	protected function content_template() {
		?>
		<div class="rf-fc" data-move-label="<?php echo esc_attr( $this->move_label() ); ?>"></div>
		<?php
	}
}

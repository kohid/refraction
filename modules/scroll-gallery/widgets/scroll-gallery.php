<?php
namespace Refraction\Modules\ScrollGallery\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Css_Filter;
use Refraction\Group_Control_Image_Size;
use Refraction\Modules\NestedElements\Base\Widget_Nested_Base;
use Refraction\Modules\ProWidgets\Module as ProWidgets;
use Refraction\Repeater;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Scroll Gallery: pictures and videos that move as the page scrolls, round one container for the text.
 *
 * Markup: .rf-sg (taller than the screen) > .rf-sg__stage (held on the screen) > .rf-sg__items > .rf-sg__item >
 * .rf-sg__pic, and .rf-sg__center > the container. Where each picture is: assets/js/frontend/poses.js (sums only) and
 * handlers/scroll-gallery.js. Without scripts, with less motion and on the screens chosen: a plain grid (.is-still).
 */
class Scroll_Gallery extends Widget_Nested_Base {

	const MOVES = [ 'gather', 'grid', 'orbit', 'diagonal', 'trio' ];

	public function get_name() {
		return 'refraction-scroll-gallery';
	}

	public function get_title() {
		return esc_html__( 'Scroll Gallery', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-gallery-group';
	}

	public function get_categories() {
		return [ ProWidgets::CATEGORY ];
	}

	public function get_keywords() {
		return [ 'scroll', 'gallery', 'images', 'pictures', 'video', 'orbit', 'circle', 'zoom', 'explode', 'diagonal', 'parallax', 'sticky', 'animation', 'hero', 'container' ];
	}

	public function get_style_depends(): array {
		return [ 'widget-scroll-gallery' ];
	}

	/** The shared animejs: plays the movement in the editor. */
	public function get_script_depends(): array {
		return [ 'refraction-anime' ];
	}

	public function has_widget_inner_wrapper(): bool {
		return false;
	}

	protected function is_dynamic_content(): bool {
		return false;
	}

	/** The pictures are an ordinary list: the one container is the text's. */
	protected function has_fixed_children(): bool {
		return true;
	}

	protected function get_default_children_elements() {
		return [
			[
				'elType' => 'container',
				'settings' => [
					'_title' => esc_html__( 'Gallery text', 'refraction' ),
					'content_width' => 'full',
				],
				'elements' => [],
			],
		];
	}

	protected function get_default_repeater_title_setting_key() {
		return 'item_title';
	}

	protected function get_default_children_title() {
		return esc_html__( 'Gallery text', 'refraction' );
	}

	protected function get_default_children_placeholder_selector() {
		return '.rf-sg__center';
	}

	protected function register_controls() {
		$this->pictures_controls();
		$this->movement_controls();
		$this->text_controls();
		$this->screens_controls();
		$this->picture_style();
	}

	// ------------------------------------------------------------------ helpers

	protected function root(): string {
		return '{{WRAPPER}} > .rf-sg';
	}

	/** Read by the script, which shows the change itself: no new drawing of the widget. */
	protected static function live(): array {
		return [ 'frontend_available' => true, 'render_type' => 'none' ];
	}

	/** A slider per screen size. `$sizes`: desktop, tablet, phone ('' = not set). */
	protected function slider( string $id, string $label, array $range, array $sizes, string $unit, array $more = [] ): void {
		$value = static fn ( $size ): array => [ 'unit' => $unit, 'size' => $size ];

		$this->add_responsive_control( $id, [
			'label' => $label,
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ $unit ],
			'range' => [ $unit => $range ],
			'default' => $value( $sizes[0] ),
			'tablet_default' => $value( $sizes[1] ?? '' ),
			'mobile_default' => $value( $sizes[2] ?? '' ),
		] + $more );
	}

	// ------------------------------------------------------------------ content

	private function pictures_controls(): void {
		$this->start_controls_section( 'section_pictures', [ 'label' => esc_html__( 'Pictures', 'refraction' ) ] );
		$item = new Repeater();

		$item->add_control( 'image', [
			'label' => esc_html__( 'Picture', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'default' => [ 'url' => Utils::get_placeholder_image_src() ],
			'dynamic' => [ 'active' => true ],
		] );
		$item->add_control( 'image_alt', [
			'label' => esc_html__( 'Picture Description', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'dynamic' => [ 'active' => true ],
			'description' => esc_html__( 'For screen readers, and for a link where it goes. Empty: the description from the media library.', 'refraction' ),
		] );
		$item->add_control( 'video', [
			'label' => esc_html__( 'Video', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'media_types' => [ 'video' ],
			'description' => esc_html__( 'In place of the picture, without sound, while it is on the screen. The picture shows before that.', 'refraction' ),
		] );
		$item->add_control( 'link', [
			'label' => esc_html__( 'Link', 'refraction' ),
			'type' => Controls_Manager::URL,
			'dynamic' => [ 'active' => true ],
		] );
		$item->add_control( 'own_size', [
			'label' => esc_html__( 'Size Next To The Others (%)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%' ],
			'range' => [ '%' => [ 'min' => 40, 'max' => 180 ] ],
			'default' => [ 'unit' => '%', 'size' => '' ],
			'selectors' => [ $this->root() . ' {{CURRENT_ITEM}}' => '--rf-sg-own: calc({{SIZE}} / 100);' ],
		] );
		$item->add_control( 'focus', [
			'label' => esc_html__( 'Part To Keep In View', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Middle', 'refraction' ),
				'top' => esc_html__( 'Top', 'refraction' ),
				'bottom' => esc_html__( 'Bottom', 'refraction' ),
				'left' => esc_html__( 'Left', 'refraction' ),
				'right' => esc_html__( 'Right', 'refraction' ),
			],
			'selectors' => [ $this->root() . ' {{CURRENT_ITEM}}' => '--rf-sg-focus: {{VALUE}};' ],
		] );

		$this->add_control( 'items', [
			'label' => esc_html__( 'Pictures', 'refraction' ),
			'type' => Controls_Manager::REPEATER,
			'fields' => $item->get_controls(),
			'default' => array_fill( 0, 7, [ 'image' => [ 'url' => Utils::get_placeholder_image_src() ] ] ),
			'title_field' => '<# const name = image_alt || ( image && image.alt ) || ( image && image.url || "" ).split( "/" ).pop().replace( /\.\w+$/, "" ); #>{{{ refraction.helpers.sanitize( name && "placeholder" !== name ? name : "' . esc_attr__( 'Picture', 'refraction' ) . '" ) }}}',
			'button_text' => esc_html__( 'Add Picture', 'refraction' ),
			'description' => esc_html__( 'In the exploding grid the first picture is the one that fills the screen.', 'refraction' ),
		] );
		$this->add_group_control( Group_Control_Image_Size::get_type(), [ 'name' => 'image', 'default' => 'large', 'separator' => 'before' ] );
		$this->add_control( 'open_large', [
			'label' => esc_html__( 'Open Large When Pressed', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'description' => esc_html__( 'In the lightbox. A picture with a link of its own follows its link.', 'refraction' ),
		] );
		$this->end_controls_section();
	}

	protected function movement_controls(): void {
		$this->start_controls_section( 'section_movement', [ 'label' => esc_html__( 'Movement', 'refraction' ) ] );

		$this->add_control( 'move', [
			'label' => esc_html__( 'Movement', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'gather',
			'label_block' => true,
			'options' => [
				'gather' => esc_html__( 'Gather around: pictures circle in round the text', 'refraction' ),
				'grid' => esc_html__( 'Exploding grid: one fills the screen, the rest fly out', 'refraction' ),
				'orbit' => esc_html__( 'Photo orbit: round the text, leaving one by one', 'refraction' ),
				'diagonal' => esc_html__( 'Diagonal: a row that crosses the screen', 'refraction' ),
				'trio' => esc_html__( 'Trio: three pictures growing at their own speed', 'refraction' ),
			],
		] + self::live() );
		$this->add_control( 'play', [
			'type' => Controls_Manager::BUTTON,
			'label' => esc_html__( 'See it here', 'refraction' ),
			'text' => esc_html__( 'Play', 'refraction' ),
			'event' => 'refraction:scroll-gallery:play',
		] );
		$this->add_control( 'preview', [
			'label' => esc_html__( 'Show It Here At', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%' ],
			'range' => [ '%' => [ 'min' => 0, 'max' => 100 ] ],
			'default' => [ 'unit' => '%', 'size' => '' ],
			'description' => esc_html__( '0 is the start, 100 the end. Empty: the part that shows the most, with the text. Only for working here: visitors see it move with their scroll.', 'refraction' ),
		] + self::live() );

		$this->add_control( 'direction', [
			'label' => esc_html__( 'Direction', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'right',
			'options' => [
				'right' => esc_html__( 'Clockwise', 'refraction' ),
				'left' => esc_html__( 'Counterclockwise', 'refraction' ),
			],
			'separator' => 'before',
			'condition' => [ 'move' => [ 'gather', 'orbit' ] ],
		] + self::live() );
		$this->add_control( 'diagonal', [
			'label' => esc_html__( 'The Row', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'down',
			'options' => [
				'down' => esc_html__( 'Falls to the right', 'refraction' ),
				'up' => esc_html__( 'Rises to the right', 'refraction' ),
			],
			'separator' => 'before',
			'condition' => [ 'move' => 'diagonal' ],
		] + self::live() );
		$this->slider( 'turn', esc_html__( 'How Far They Turn', 'refraction' ), [ 'min' => 0, 'max' => 720, 'step' => 15 ], [ '' ], 'deg', [
			'description' => esc_html__( '360 is once round. Empty: 150 for gather around, 270 for the orbit.', 'refraction' ),
			'condition' => [ 'move' => [ 'gather', 'orbit' ] ],
		] + self::live() );
		$this->slider( 'ring', esc_html__( 'Ring Width', 'refraction' ), [ 'min' => 30, 'max' => 130 ], [ 80, 84, 84 ], '%', [
			'description' => esc_html__( 'Of the screen. The ring always goes round the text, so a wide text makes it wider.', 'refraction' ),
			'condition' => [ 'move' => [ 'gather', 'orbit' ] ],
		] + self::live() );
		$this->add_control( 'leave', [
			'label' => esc_html__( 'At The End', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'leave',
			'options' => [
				'leave' => esc_html__( 'They have left, one by one', 'refraction' ),
				'stay' => esc_html__( 'They stay', 'refraction' ),
			],
			'condition' => [ 'move' => 'orbit' ],
		] + self::live() );
		$this->add_control( 'tilt', [
			'label' => esc_html__( 'Tilt', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'deg' ],
			'range' => [ 'deg' => [ 'min' => 0, 'max' => 15 ] ],
			'default' => [ 'unit' => 'deg', 'size' => 0 ],
			'description' => esc_html__( 'One a little to the left, the next to the right.', 'refraction' ),
		] + self::live() );

		$track = $this->root();
		$this->slider( 'length', esc_html__( 'Scroll Length', 'refraction' ), [ 'min' => 50, 'max' => 600, 'step' => 10 ], [ 200, 180, 150 ], '%', [
			'description' => esc_html__( '100 is one screen of scrolling. Longer is slower.', 'refraction' ),
			'selectors' => [ $track => '--rf-sg-length: {{SIZE}};' ],
			'separator' => 'before',
		] + self::live() );
		$this->slider( 'hold', esc_html__( 'Pause At The End', 'refraction' ), [ 'min' => 0, 'max' => 150, 'step' => 5 ], [ 30 ], '%', [
			'description' => esc_html__( 'How much scrolling it stays on the screen once it is done.', 'refraction' ),
			'selectors' => [ $track => '--rf-sg-hold: {{SIZE}};' ],
		] + self::live() );
		$this->add_control( 'soft', [
			'label' => esc_html__( 'Follow Softly', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'The pictures glide after the scroll instead of stopping with it.', 'refraction' ),
		] + self::live() );
		$this->end_controls_section();
	}

	protected function text_controls(): void {
		$this->start_controls_section( 'section_text', [ 'label' => esc_html__( 'Text', 'refraction' ) ] );
		$this->add_control( 'text_tip', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'The text is the container in the gallery: drop a heading, a text and a button in it, or any widgets.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );
		$this->add_responsive_control( 'text_place', [
			'label' => esc_html__( 'Place', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'As the movement has it', 'refraction' ),
				'center' => esc_html__( 'Middle', 'refraction' ),
				'top' => esc_html__( 'Top', 'refraction' ),
				'bottom' => esc_html__( 'Bottom', 'refraction' ),
				'top-left' => esc_html__( 'Top left', 'refraction' ),
				'top-right' => esc_html__( 'Top right', 'refraction' ),
				'bottom-left' => esc_html__( 'Bottom left', 'refraction' ),
				'bottom-right' => esc_html__( 'Bottom right', 'refraction' ),
			],
			'description' => esc_html__( 'The middle for the rings and the grid, the bottom left for the diagonal, the top for the trio.', 'refraction' ),
		] + self::live() );
		$this->add_control( 'text_show', [
			'label' => esc_html__( 'Shows', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'As the movement has it', 'refraction' ),
				'always' => esc_html__( 'All the time', 'refraction' ),
				'end' => esc_html__( 'At the end', 'refraction' ),
				'start' => esc_html__( 'Only at the start', 'refraction' ),
			],
			'description' => esc_html__( 'The exploding grid shows it at the end, on the picture. The others show it all the time.', 'refraction' ),
		] + self::live() );
		$this->add_responsive_control( 'text_width', [
			'label' => esc_html__( 'Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%', 'em', 'custom' ],
			'range' => [ 'px' => [ 'min' => 160, 'max' => 1200 ], '%' => [ 'min' => 20, 'max' => 100 ], 'em' => [ 'min' => 10, 'max' => 80 ] ],
			'default' => [ 'unit' => 'px', 'size' => 460 ],
			'tablet_default' => [ 'unit' => 'px', 'size' => 380 ],
			'mobile_default' => [ 'unit' => '%', 'size' => 84 ],
			'selectors' => [ $this->root() => '--rf-sg-text-width: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'edge', [
			'label' => esc_html__( 'Space To The Edges', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%', 'vh', 'custom' ],
			'range' => [ 'px' => [ 'max' => 240 ], '%' => [ 'max' => 20 ], 'vh' => [ 'max' => 30 ] ],
			'default' => [ 'unit' => 'px', 'size' => 64 ],
			'tablet_default' => [ 'unit' => 'px', 'size' => 40 ],
			'mobile_default' => [ 'unit' => 'px', 'size' => 24 ],
			'selectors' => [ $this->root() => '--rf-sg-edge: {{SIZE}}{{UNIT}};' ],
		] );
		$this->end_controls_section();
	}

	protected function screens_controls(): void {
		$this->start_controls_section( 'section_screens', [ 'label' => esc_html__( 'Screens', 'refraction' ) ] );
		$this->add_control( 'full_width', [
			'label' => esc_html__( 'As Wide As The Screen', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Also when the container it is in is narrower.', 'refraction' ),
		] + self::live() );
		$this->add_responsive_control( 'overflow', [
			'label' => esc_html__( 'Overflow', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Default', 'refraction' ),
				'hidden' => esc_html__( 'Hidden', 'refraction' ),
				'visible' => esc_html__( 'Visible', 'refraction' ),
			],
			'description' => esc_html__( 'What passes the edges of the widget. Default: cut off there; on a smaller screen, the same as on the bigger one. Visible: it shows over what is around the widget, up to the sides of the screen. A container around it with Overflow Hidden still cuts it.', 'refraction' ),
		] + self::live() );
		$this->add_responsive_control( 'show', [
			'label' => esc_html__( 'Pictures Shown', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1,
			'max' => 30,
			'default' => '',
			'mobile_default' => 6,
			'description' => esc_html__( 'The first ones of the list. Empty: all. Fewer suits a phone.', 'refraction' ),
		] + self::live() );
		$this->add_control( 'still_on', [
			'label' => esc_html__( 'Simple Grid, No Movement, On', 'refraction' ),
			'type' => Controls_Manager::SELECT2,
			'multiple' => true,
			'label_block' => true,
			'default' => [],
			'options' => [
				'mobile' => esc_html__( 'Phones', 'refraction' ),
				'tablet' => esc_html__( 'Tablets', 'refraction' ),
			],
			'description' => esc_html__( 'The text with the pictures in rows under it. Visitors who ask for less motion see it on every screen.', 'refraction' ),
		] + self::live() );
		$this->end_controls_section();
	}

	// ------------------------------------------------------------------ style

	/** Width, shape, space between and corners. */
	protected static function shapes(): array {
		return [
			'0.5625' => esc_html__( 'Tall (9:16)', 'refraction' ),
			'0.6667' => esc_html__( 'Portrait (2:3)', 'refraction' ),
			'0.8' => esc_html__( 'Portrait (4:5)', 'refraction' ),
			'1' => esc_html__( 'Square (1:1)', 'refraction' ),
			'1.3333' => esc_html__( 'Landscape (4:3)', 'refraction' ),
			'1.5' => esc_html__( 'Landscape (3:2)', 'refraction' ),
			'1.7778' => esc_html__( 'Wide (16:9)', 'refraction' ),
		];
	}

	/**
	 * @param array $shape   Other arguments for Shape.
	 * @param array $corners Other arguments for Corners.
	 */
	protected function size_controls( array $shape = [], array $corners = [] ): void {
		$root = $this->root();

		$this->add_responsive_control( 'size', [
			'label' => esc_html__( 'Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%', 'px', 'vw', 'custom' ],
			'range' => [ '%' => [ 'min' => 5, 'max' => 90 ], 'px' => [ 'min' => 60, 'max' => 900 ], 'vw' => [ 'min' => 5, 'max' => 90 ] ],
			'default' => [ 'unit' => '%', 'size' => '' ],
			'description' => esc_html__( 'Of the screen. Empty: what suits the movement. A picture is never taller than three quarters of the screen.', 'refraction' ),
			'selectors' => [ $root => '--rf-sg-size: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_responsive_control( 'ratio', $shape + [
			'label' => esc_html__( 'Shape', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '0.8',
			'options' => self::shapes(),
			'selectors' => [ $root => '--rf-sg-ratio: {{VALUE}};' ],
		] );
		$this->slider( 'gap', esc_html__( 'Space Between', 'refraction' ), [ 'min' => 0, 'max' => 160 ], [ 24, 20, 14 ], 'px', [
			'selectors' => [ $root => '--rf-sg-gap: {{SIZE}}{{UNIT}};' ],
			'description' => esc_html__( 'Between the pictures, and between them and the text.', 'refraction' ),
		] + self::live() );
		$this->add_responsive_control( 'round', $corners + [
			'label' => esc_html__( 'Corners', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%', 'em', 'custom' ],
			'range' => [ 'px' => [ 'max' => 200 ], '%' => [ 'max' => 50 ], 'em' => [ 'max' => 10, 'step' => 0.1 ] ],
			'default' => [ 'unit' => 'px', 'size' => 16 ],
			'mobile_default' => [ 'unit' => 'px', 'size' => 12 ],
			'selectors' => [ $root => '--rf-sg-round: {{SIZE}}{{UNIT}};' ],
		] );
	}

	private function picture_style(): void {
		$root = $this->root();
		$pic = $root . ' .rf-sg__pic';

		$this->start_controls_section( 'section_style_pictures', [
			'label' => esc_html__( 'Pictures', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
		] );
		$this->size_controls();

		$this->start_controls_tabs( 'picture_states', [ 'separator' => 'before' ] );

		foreach ( [
			'' => [ esc_html__( 'Normal', 'refraction' ), $pic ],
			'_hover' => [ esc_html__( 'Hover', 'refraction' ), $root . ' .rf-sg__item:is(:hover, :focus-visible) .rf-sg__pic' ],
		] as $state => [ $label, $selector ] ) {
			$this->start_controls_tab( 'picture_state' . $state, [ 'label' => $label ] );

			if ( '_hover' === $state ) {
				$this->add_control( 'zoom', [
					'label' => esc_html__( 'Picture Grows To (%)', 'refraction' ),
					'type' => Controls_Manager::SLIDER,
					'size_units' => [ '%' ],
					'range' => [ '%' => [ 'min' => 100, 'max' => 130 ] ],
					'default' => [ 'unit' => '%', 'size' => 100 ],
					'selectors' => [ $root => '--rf-sg-zoom: calc({{SIZE}} / 100);' ],
				] );
			}

			$this->add_control( 'opacity' . $state, [
				'label' => esc_html__( 'Opacity', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 0.1, 'max' => 1, 'step' => 0.01 ] ],
				'selectors' => [ $selector => 'opacity: {{SIZE}};' ],
			] );
			$this->add_group_control( Group_Control_Css_Filter::get_type(), [ 'name' => 'filter' . $state, 'selector' => $selector . ' > *' ] );
			$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => 'border' . $state, 'selector' => $selector ] );
			$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'shadow' . $state, 'selector' => $selector ] );

			if ( '_hover' === $state ) {
				$this->add_control( 'hover_speed', [
					'label' => esc_html__( 'Duration (ms)', 'refraction' ),
					'type' => Controls_Manager::SLIDER,
					'range' => [ 'px' => [ 'min' => 0, 'max' => 1500, 'step' => 50 ] ],
					'default' => [ 'unit' => 'px', 'size' => 400 ],
					'selectors' => [ $root => '--rf-sg-speed: {{SIZE}}ms;' ],
				] );
			}

			$this->end_controls_tab();
		}

		$this->end_controls_tabs();

		$this->add_control( 'shade', [
			'label' => esc_html__( 'Shade On The Big Picture', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'default' => 'rgba(10, 16, 24, 0.45)',
			'description' => esc_html__( 'Comes with the text, so that it can be read on the picture.', 'refraction' ),
			'selectors' => [ $root => '--rf-sg-shade: {{VALUE}};' ],
			'condition' => [ 'move' => 'grid' ],
			'separator' => 'before',
		] );
		$this->end_controls_section();
	}

	// ------------------------------------------------------------------ output

	/** The picture itself. The one that fills the screen is never a small copy. */
	private static function picture( array $item, array $settings, bool $big ): string {
		$image = (array) ( $item['image'] ?? [] );
		$id = (int) ( $image['id'] ?? 0 );
		$alt = trim( (string) ( $item['image_alt'] ?? '' ) );
		$size = $big ? 'full' : (string) ( $settings['image_size'] ?? 'large' );
		$attributes = [ 'class' => 'rf-sg__img', 'loading' => 'lazy', 'decoding' => 'async' ] + ( '' !== $alt ? [ 'alt' => $alt ] : [] );

		if ( $id && 'custom' !== $size ) {
			$html = wp_get_attachment_image( $id, $size, false, $attributes + [ 'sizes' => $big ? '100vw' : '(max-width: 767px) 50vw, 33vw' ] );

			if ( $html ) {
				return $html;
			}
		}

		$url = $id ? (string) Group_Control_Image_Size::get_attachment_image_src( $id, 'image', $settings ) : '';
		$url = '' !== $url ? $url : (string) ( $image['url'] ?? '' );

		if ( '' === $url ) {
			return '';
		}

		$alt = '' === $alt && $id ? trim( (string) get_post_meta( $id, '_wp_attachment_image_alt', true ) ) : $alt;

		return '<img class="rf-sg__img" src="' . esc_url( $url ) . '" alt="' . esc_attr( $alt ) . '" loading="lazy" decoding="async">';
	}

	protected function render() {
		$settings = $this->get_settings_for_display();
		$move = in_array( $settings['move'] ?? '', self::MOVES, true ) ? $settings['move'] : 'gather';
		$this->add_render_attribute( 'root', 'class', [ 'rf-sg', 'rf-sg--' . $move, 'is-live' ] );
		?>
		<div <?php $this->print_render_attribute_string( 'root' ); ?>>
			<div class="rf-sg__stage">
				<div class="rf-sg__items">
					<?php foreach ( array_values( (array) ( $settings['items'] ?? [] ) ) as $index => $item ) :
						$video = (string) ( $item['video']['url'] ?? '' );
						$image = self::picture( $item, $settings, 0 === $index && 'grid' === $move );

						if ( '' === $video && '' === $image ) {
							continue;
						}

						$key = 'item' . $index;
						$name = trim( (string) ( $item['image_alt'] ?? '' ) );
						$tag = 'div';

						if ( ! empty( $item['link']['url'] ) ) {
							$tag = 'a';
							$this->add_link_attributes( $key, $item['link'] );
						} elseif ( 'yes' === ( $settings['open_large'] ?? '' ) && '' === $video && ! empty( $item['image']['url'] ) ) {
							$tag = 'a';
							$this->add_render_attribute( $key, 'href', esc_url( $item['image']['url'] ) );
							$this->add_lightbox_data_attributes( $key, (int) ( $item['image']['id'] ?? 0 ), 'yes', $this->get_id() );
						}

						if ( 'a' === $tag && ( '' !== $video || ! preg_match( '/\balt="[^"]+"/', $image ) ) ) {
							/* translators: %d: The picture's number. */
							$this->add_render_attribute( $key, 'aria-label', '' !== $name ? $name : sprintf( __( 'Picture %d', 'refraction' ), $index + 1 ) );
						}

						$this->add_render_attribute( $key, 'class', [ 'rf-sg__item', 'refraction-repeater-item-' . $item['_id'] ] );
						?>
						<<?php echo $tag; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?> <?php $this->print_render_attribute_string( $key ); ?>>
							<span class="rf-sg__pic">
								<?php if ( '' !== $video ) : ?>
									<video class="rf-sg__img" src="<?php echo esc_url( $video ); ?>"<?php echo ! empty( $item['image']['url'] ) ? ' poster="' . esc_url( $item['image']['url'] ) . '"' : ''; ?> muted loop playsinline preload="metadata" tabindex="-1"<?php echo 'a' !== $tag && '' !== $name ? ' aria-label="' . esc_attr( $name ) . '"' : ' aria-hidden="true"'; ?>></video>
								<?php else :
									echo $image; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
								endif; ?>
							</span>
						</<?php echo $tag; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>>
					<?php endforeach; ?>
				</div>
				<div class="rf-sg__center"><?php $this->print_child( 0 ); ?></div>
			</div>
		</div>
		<?php
	}

	protected function content_template() {
		?>
		<div class="rf-sg rf-sg--{{ settings.move }} is-live">
			<div class="rf-sg__stage">
				<div class="rf-sg__items">
					<# _.each( settings.items || [], ( item, index ) => {
						const big = 0 === index && 'grid' === settings.move,
							url = item.image && item.image.url ? ( ! big && refraction.imagesManager.getImageUrl( { id: item.image.id, url: item.image.url, size: settings.image_size, dimension: settings.image_custom_dimension, model: view.getEditModel() } ) ) || item.image.url : '',
							video = item.video && item.video.url ? item.video.url : '',
							tag = ( item.link && item.link.url ) || ( 'yes' === settings.open_large && ! video ) ? 'a' : 'div';

						if ( ! url && ! video ) {
							return;
						}
					#>
						<{{{ tag }}} class="rf-sg__item refraction-repeater-item-{{ item._id }}">
							<span class="rf-sg__pic">
								<# if ( video ) { #><video class="rf-sg__img" src="{{ video }}" poster="{{ url }}" muted loop playsinline preload="metadata" tabindex="-1"></video><# } else { #><img class="rf-sg__img" src="{{ url }}" alt="{{ item.image_alt }}"><# } #>
							</span>
						</{{{ tag }}}>
					<# } ); #>
				</div>
				<div class="rf-sg__center"></div>
			</div>
		</div>
		<?php
	}
}

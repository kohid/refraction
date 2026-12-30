<?php
namespace Refraction\Modules\FlipBook\Widgets;

use Refraction\Controls_Manager;
use Refraction\Icons_Manager;
use Refraction\Includes\Widgets\Parts\Part_Style;
use Refraction\Modules\NestedElements\Base\Widget_Nested_Base;
use Refraction\Modules\NestedElements\Controls\Control_Nested_Repeater;
use Refraction\Modules\ProWidgets\Module as ProWidgets;
use Refraction\Modules\DynamicTags\Module as TagsModule;
use Refraction\Repeater;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Flip Book (0.212.0): a book whose pages are containers, or the pages of a PDF (0.213.0). Drag a page by its edge, swipe, use the arrow keys or the
 * controls. Hardcover boards and ring-bound sheets turn stiff, magazine and inner pages fold like paper.
 *
 * Every page is in the document once and is only moved with styles (no copies), so forms, videos and buttons on a page
 * keep working. Everything the book draws over a page (binding, holes, fold shadow) is beside the pages in
 * .rf-bk__book, never inside a container. The turning is assets/js/frontend/handlers/flip-book.js, its sums are
 * assets/js/frontend/book-sums.js.
 */
class Flip_Book extends Widget_Nested_Base {

	/** Pages a new book starts with: two covers and four inside. */
	const START = 6;

	const ICONS = [
		'prev' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
		'next' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
		'play' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
		'pause' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12m6-12v12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
		'open' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5V4h5.5M20 9.5V4h-5.5M4 14.5V20h5.5M20 14.5V20h-5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
		'save' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0 4.5-4.5M12 15l-4.5-4.5M5 19.5h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
		'close' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 4v5.5H4M14.5 4v5.5H20M9.5 20v-5.5H4M14.5 20v-5.5H20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	];

	public function get_name() {
		return 'refraction-flip-book';
	}

	public function get_title() {
		return esc_html__( 'Flip Book', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-flip';
	}

	public function get_categories() {
		return [ ProWidgets::CATEGORY ];
	}

	public function get_keywords() {
		return [ 'flip', 'book', 'page', 'magazine', 'brochure', 'pdf', 'catalog', 'menu', 'album', 'container', 'nested' ];
	}

	public function get_style_depends(): array {
		return [ 'widget-flip-book' ];
	}

	public function get_script_depends(): array {
		return [ 'refraction-anime' ];
	}

	protected function is_dynamic_content(): bool {
		return false;
	}

	protected function get_html_wrapper_class() {
		return 'refraction-widget-flip-book';
	}

	// ---------------------------------------------------------------- the pages

	protected function get_default_children_elements() {
		return array_map( static fn( int $n ): array => [
			'elType' => 'container',
			'settings' => [
				/* translators: %d: Page number. */
				'_title' => sprintf( __( 'Page %d', 'refraction' ), $n ),
				'content_width' => 'full',
			],
			'elements' => [],
		], range( 1, self::START ) );
	}

	protected function get_default_repeater_title_setting_key() {
		return 'page_title';
	}

	protected function get_default_children_title() {
		/* translators: %d: Page number. */
		return esc_html__( 'Page %d', 'refraction' );
	}

	protected function get_default_children_placeholder_selector() {
		return '.rf-bk__pages';
	}

	protected function new_items_like_defaults(): bool {
		return true;
	}

	// ---------------------------------------------------------------- controls

	/** A setting the script reads: it answers a change by itself, without drawing the widget again. */
	private function script_control( string $id, array $args ): void {
		$this->add_control( $id, $args + [
			'frontend_available' => true,
			'render_type' => 'none',
		] );
	}

	protected function register_controls() {
		$this->pages_controls();
		$this->book_controls();
		$this->turning_controls();
		$this->buttons_controls();
		$this->style_controls();
	}

	private function pages_controls(): void {
		$this->start_controls_section( 'section_pages', [ 'label' => esc_html__( 'Pages', 'refraction' ) ] );

		$this->add_control( 'source', [
			'label' => esc_html__( 'Pages From', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'containers',
			'options' => [
				'containers' => esc_html__( 'Containers', 'refraction' ),
				'pdf' => esc_html__( 'A PDF file', 'refraction' ),
			],
		] );

		$this->add_control( 'pdf_file', [
			'label' => esc_html__( 'PDF File', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'media_types' => [ 'application/pdf' ],
			'dynamic' => [
				'active' => true,
				'categories' => [ TagsModule::MEDIA_CATEGORY ],
			],
			'ai' => [ 'active' => false ],
			'description' => esc_html__( 'Every page of the PDF becomes a page of the book, and links in it work. The containers of this book are kept for when you switch back.', 'refraction' ),
			'condition' => [ 'source' => 'pdf' ],
		] );

		$repeater = new Repeater();
		$repeater->add_control( 'page_title', [
			'label' => esc_html__( 'Name', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Page', 'refraction' ),
			'label_block' => true,
			'description' => esc_html__( 'For the panel, the Navigator and screen readers. The page itself is the container with this name.', 'refraction' ),
		] );

		$this->add_control( 'pages', [
			'label' => esc_html__( 'Pages', 'refraction' ),
			'type' => Control_Nested_Repeater::CONTROL_TYPE,
			'fields' => $repeater->get_controls(),
			'default' => array_map( static fn( int $n ): array => [
				/* translators: %d: Page number. */
				'page_title' => sprintf( esc_html__( 'Page %d', 'refraction' ), $n ),
			], range( 1, self::START ) ),
			'title_field' => '{{{ page_title }}}',
			'button_text' => esc_html__( 'Add Page', 'refraction' ),
			'description' => esc_html__( 'The first page is the front cover and the last one the back cover. Choose a page to open the book there. With an odd number of pages, a blank one is shown before the back cover.', 'refraction' ),
			'condition' => [ 'source!' => 'pdf' ],
		] );

		$this->script_control( 'start_page', [
			'label' => esc_html__( 'Opens At Page', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1,
			'default' => 1,
			'separator' => 'before',
		] );

		$this->script_control( 'link_name', [
			'label' => esc_html__( 'Name For Links', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => 'menu',
			'ai' => [ 'active' => false ],
			'description' => esc_html__( 'Any button or link can open a page. On the pages of this book, link to #page-3 for page 3. From elsewhere on the site, give the book a name here (letters and numbers) and link to #name-3.', 'refraction' ),
		] );

		$this->add_control( 'book_label', [
			'label' => esc_html__( 'Title For Screen Readers', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Flip book', 'refraction' ),
			'label_block' => true,
		] );

		$this->end_controls_section();
	}

	private function book_controls(): void {
		$root = '{{WRAPPER}} .rf-bk';

		$this->start_controls_section( 'section_book', [ 'label' => esc_html__( 'Book', 'refraction' ) ] );

		$this->script_control( 'look', [
			'label' => esc_html__( 'Look', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'hard',
			'options' => [
				'hard' => esc_html__( 'Hardcover', 'refraction' ),
				'soft' => esc_html__( 'Magazine', 'refraction' ),
				'ring' => esc_html__( 'Ring-bound', 'refraction' ),
			],
			'description' => esc_html__( 'Hardcover: stiff covers, folding pages. Magazine: everything folds. Ring-bound: stiff sheets on rings.', 'refraction' ),
		] );

		$this->add_responsive_control( 'pages_shown', [
			'label' => esc_html__( 'Pages Shown', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'two',
			'tablet_default' => 'two',
			'mobile_default' => 'one',
			'options' => [
				'two' => esc_html__( 'Two side by side', 'refraction' ),
				'one' => esc_html__( 'One at a time', 'refraction' ),
			],
			'selectors_dictionary' => [
				'two' => '2',
				'one' => '1',
			],
			'selectors' => [ $root => '--rf-bk-shown: {{VALUE}};' ],
		] );

		$this->script_control( 'pdf_shape', [
			'label' => esc_html__( 'Page Shape From The PDF', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'render_type' => 'template',
			'condition' => [ 'source' => 'pdf' ],
		] );

		// Written by Edit Mode once it has read the PDF, so on the site the book has its shape from the start.
		$this->script_control( 'pdf_ratio', [
			'type' => Controls_Manager::HIDDEN,
			'default' => '',
			'selectors' => [ $root => '--rf-bk-ratio: {{VALUE}};' ],
			'condition' => [
				'source' => 'pdf',
				'pdf_shape' => 'yes',
			],
		] );

		$own_shape = [
			'relation' => 'or',
			'terms' => [
				[
					'name' => 'source',
					'operator' => '!==',
					'value' => 'pdf',
				],
				[
					'name' => 'pdf_shape',
					'operator' => '!==',
					'value' => 'yes',
				],
			],
		];

		$this->add_responsive_control( 'page_shape', [
			'label' => esc_html__( 'Page Shape', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '0.75',
			'options' => [
				'0.707' => esc_html__( 'A4 paper', 'refraction' ),
				'0.75' => esc_html__( 'Tall (3 by 4)', 'refraction' ),
				'0.6' => esc_html__( 'Narrow (3 by 5)', 'refraction' ),
				'1' => esc_html__( 'Square', 'refraction' ),
				'1.333' => esc_html__( 'Wide (4 by 3)', 'refraction' ),
				'var(--rf-bk-own, .8)' => esc_html__( 'Custom', 'refraction' ),
			],
			'conditions' => $own_shape,
			'selectors' => [ $root => '--rf-bk-ratio: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'page_ratio', [
			'label' => esc_html__( 'Width For Each Height Of 1', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0.3,
			'max' => 3,
			'step' => 0.05,
			'default' => 0.8,
			'description' => esc_html__( '0.5 is twice as tall as wide, 2 is twice as wide as tall.', 'refraction' ),
			'conditions' => [
				'terms' => [
					[
						'name' => 'page_shape',
						'value' => 'var(--rf-bk-own, .8)',
					],
					$own_shape,
				],
			],
			'selectors' => [ $root => '--rf-bk-own: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'page_width', [
			'label' => esc_html__( 'Page Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'rem', 'vw' ],
			'range' => [ 'px' => [
				'min' => 160,
				'max' => 900,
			] ],
			'default' => [
				'unit' => 'px',
				'size' => 440,
			],
			'description' => esc_html__( 'The largest a page gets. It shrinks to fit its place and the screen.', 'refraction' ),
			'selectors' => [ $root => '--rf-bk-width: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'book_tallest', [
			'label' => esc_html__( 'Tallest On The Screen', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'vh', 'px' ],
			'range' => [
				'vh' => [
					'min' => 30,
					'max' => 100,
				],
				'px' => [
					'min' => 200,
					'max' => 1400,
				],
			],
			'default' => [
				'unit' => 'vh',
				'size' => 80,
			],
			'selectors' => [ $root => '--rf-bk-tallest: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'book_align', [
			'label' => esc_html__( 'Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'start' => [
					'title' => esc_html__( 'Start', 'refraction' ),
					'icon' => 'rficon-align-start-h',
				],
				'center' => [
					'title' => esc_html__( 'Center', 'refraction' ),
					'icon' => 'rficon-align-center-h',
				],
				'end' => [
					'title' => esc_html__( 'End', 'refraction' ),
					'icon' => 'rficon-align-end-h',
				],
			],
			'selectors' => [ '{{WRAPPER}} .rf-bk__stage' => 'justify-items: {{VALUE}};' ],
		] );

		$this->end_controls_section();
	}

	private function turning_controls(): void {
		$this->start_controls_section( 'section_turning', [ 'label' => esc_html__( 'Turning', 'refraction' ) ] );

		$this->script_control( 'speed', [
			'label' => esc_html__( 'Time To Turn A Page (Seconds)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 's' ],
			'range' => [ 's' => [
				'min' => 0.2,
				'max' => 3,
				'step' => 0.05,
			] ],
			'default' => [
				'unit' => 's',
				'size' => 0.9,
			],
		] );

		$this->script_control( 'drag', [
			'label' => esc_html__( 'Drag And Swipe', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'On the site a page follows the finger or the mouse, and a tap on its outer edge turns it. Off in Edit Mode, so widgets can be moved.', 'refraction' ),
		] );

		$this->script_control( 'peek', [
			'label' => esc_html__( 'Lift The Corner Under The Mouse', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'condition' => [ 'look!' => 'ring' ],
		] );

		$this->script_control( 'hint', [
			'label' => esc_html__( 'Show Once That Pages Turn', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'The page lifts a little the first time the book comes into view.', 'refraction' ),
		] );

		$this->script_control( 'sound', [
			'label' => esc_html__( 'Paper Sound', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Only when a visitor turns a page, never by itself.', 'refraction' ),
		] );

		$this->script_control( 'autoplay', [
			'label' => esc_html__( 'Play By Itself', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'separator' => 'before',
			'render_type' => 'template',
			'description' => esc_html__( 'With a pause button. It waits while someone points at the book, uses it, or has scrolled away.', 'refraction' ),
		] );

		$this->script_control( 'interval', [
			'label' => esc_html__( 'Seconds On Each Page', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 1,
			'max' => 120,
			'default' => 5,
			'condition' => [ 'autoplay' => 'yes' ],
		] );

		$this->script_control( 'loop', [
			'label' => esc_html__( 'Start Again At The End', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'condition' => [ 'autoplay' => 'yes' ],
		] );

		$this->end_controls_section();
	}

	private function buttons_controls(): void {
		$root = '{{WRAPPER}} .rf-bk';

		$this->start_controls_section( 'section_buttons', [ 'label' => esc_html__( 'Controls', 'refraction' ) ] );

		$this->add_control( 'arrows', [
			'label' => esc_html__( 'Arrows', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
		] );

		$this->add_responsive_control( 'arrows_place', [
			'label' => esc_html__( 'Arrows Place', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'under',
			'options' => [
				'under' => esc_html__( 'Under the book', 'refraction' ),
				'beside' => esc_html__( 'Beside the book', 'refraction' ),
			],
			// The places of the grid .rf-bk: the arrows are cells of their own, so each screen size can move them.
			'selectors_dictionary' => [
				'under' => 'grid-template: "top top top top top" auto "book book book book book" auto ". prev bar next ." auto "tools tools tools tools tools" auto / minmax(0, 1fr) auto minmax(0, var(--rf-bk-bar, 620px)) auto minmax(0, 1fr)',
				'beside' => 'grid-template: "top top top" auto "prev book next" auto "bar bar bar" auto "tools tools tools" auto / auto minmax(0, 100vw) auto',
			],
			'selectors' => [ $root => '{{VALUE}};' ],
			'condition' => [ 'arrows' => 'yes' ],
		] );

		foreach ( [
			'prev' => esc_html__( 'Previous Icon', 'refraction' ),
			'next' => esc_html__( 'Next Icon', 'refraction' ),
		] as $name => $label ) {
			$this->add_control( 'icon_' . $name, [
				'label' => $label,
				'type' => Controls_Manager::ICONS,
				'skin' => 'inline',
				'label_block' => false,
				'condition' => [ 'arrows' => 'yes' ],
			] );
		}

		$this->add_control( 'bar', [
			'label' => esc_html__( 'Page Bar', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'steps',
			'options' => [
				'steps' => esc_html__( 'A step for each page', 'refraction' ),
				'slider' => esc_html__( 'A slider', 'refraction' ),
				'none' => esc_html__( 'None', 'refraction' ),
			],
			'separator' => 'before',
			'frontend_available' => true,
			'description' => esc_html__( 'Steps become a slider by themselves when there is no room for all of them.', 'refraction' ),
		] );

		$this->add_control( 'number', [
			'label' => esc_html__( 'Page Number', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'words',
			'options' => [
				'words' => esc_html__( 'Pages 2 and 3 of 12', 'refraction' ),
				'short' => esc_html__( '2-3 / 12', 'refraction' ),
				'none' => esc_html__( 'None', 'refraction' ),
			],
			'frontend_available' => true,
		] );

		$this->add_control( 'full', [
			'label' => esc_html__( 'Full Screen Button', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
		] );

		$this->add_control( 'save', [
			'label' => esc_html__( 'Download Button', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'condition' => [ 'source' => 'pdf' ],
		] );

		$this->add_responsive_control( 'tools_place', [
			'label' => esc_html__( 'Number And Buttons Place', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'tools',
			'options' => [
				'tools' => esc_html__( 'Under the book', 'refraction' ),
				'top' => esc_html__( 'Above the book', 'refraction' ),
			],
			'separator' => 'before',
			'selectors' => [ '{{WRAPPER}} .rf-bk__tools' => 'grid-area: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'tools_align', [
			'label' => esc_html__( 'Number And Buttons Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'start' => [
					'title' => esc_html__( 'Start', 'refraction' ),
					'icon' => 'rficon-align-start-h',
				],
				'center' => [
					'title' => esc_html__( 'Center', 'refraction' ),
					'icon' => 'rficon-align-center-h',
				],
				'end' => [
					'title' => esc_html__( 'End', 'refraction' ),
					'icon' => 'rficon-align-end-h',
				],
				'space-between' => [
					'title' => esc_html__( 'Apart', 'refraction' ),
					'icon' => 'rficon-justify-space-between-h',
				],
			],
			'selectors' => [ '{{WRAPPER}} .rf-bk__tools' => 'justify-content: {{VALUE}};' ],
		] );

		$this->end_controls_section();
	}

	/** One color written to a custom property of the book. */
	private function color( string $id, string $label, string $property, array $more = [] ): void {
		$this->add_control( $id, $more + [
			'label' => $label,
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-bk' => $property . ': {{VALUE}};' ],
		] );
	}

	/** One size in px written to a custom property of the book. */
	private function size( string $id, string $label, string $property, array $range, array $more = [], bool $responsive = false ): void {
		$args = $more + [
			'label' => $label,
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [
				'min' => $range[0],
				'max' => $range[1],
			] ],
			'selectors' => [ '{{WRAPPER}} .rf-bk' => $property . ': {{SIZE}}{{UNIT}};' ],
		];

		$responsive ? $this->add_responsive_control( $id, $args ) : $this->add_control( $id, $args );
	}

	private function style_controls(): void {
		$tab = Controls_Manager::TAB_STYLE;

		$this->start_controls_section( 'section_book_style', [
			'label' => esc_html__( 'Book', 'refraction' ),
			'tab' => $tab,
		] );
		$this->color( 'cover_color', esc_html__( 'Cover Color', 'refraction' ), '--rf-bk-cover', [
			'description' => esc_html__( 'A cover with its own background keeps it.', 'refraction' ),
		] );
		$this->size( 'cover_rim', esc_html__( 'Cover Edge Around The Pages', 'refraction' ), '--rf-bk-rim', [ 0, 30 ], [ 'condition' => [ 'look' => 'hard' ] ], true );
		$this->size( 'corners', esc_html__( 'Rounded Corners', 'refraction' ), '--rf-bk-corner', [ 0, 60 ], [], true );
		$this->size( 'edges', esc_html__( 'Paper Edges At The Sides', 'refraction' ), '--rf-bk-edges', [ 0, 24 ], [
			'description' => esc_html__( 'The stack of pages still to read and already read. It shows with two pages side by side.', 'refraction' ),
			'condition' => [ 'look!' => 'ring' ],
		] );
		$this->color( 'ring_color', esc_html__( 'Ring Color', 'refraction' ), '--rf-bk-ring', [ 'condition' => [ 'look' => 'ring' ] ] );
		$this->color( 'hole_color', esc_html__( 'Hole Color', 'refraction' ), '--rf-bk-hole', [ 'condition' => [ 'look' => 'ring' ] ] );
		$this->color( 'shadow_color', esc_html__( 'Shadow Under The Book', 'refraction' ), '--rf-bk-drop' );
		$this->add_control( 'shade', [
			'label' => esc_html__( 'Shadows On The Paper (%)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%' ],
			'default' => [
				'unit' => '%',
				'size' => 100,
			],
			'description' => esc_html__( 'Along the binding and where a page folds.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}} .rf-bk' => '--rf-bk-shade: calc({{SIZE}} / 100);' ],
		] );
		$this->end_controls_section();

		$this->start_controls_section( 'section_page_style', [
			'label' => esc_html__( 'Pages', 'refraction' ),
			'tab' => $tab,
		] );
		$this->color( 'paper_color', esc_html__( 'Paper Color', 'refraction' ), '--rf-bk-paper', [
			'description' => esc_html__( 'A page with its own background keeps it.', 'refraction' ),
		] );
		$this->color( 'page_text', esc_html__( 'Text Color', 'refraction' ), '--rf-bk-ink', [
			'description' => esc_html__( 'For texts that have no color of their own.', 'refraction' ),
			'condition' => [ 'source!' => 'pdf' ],
		] );
		// As weak as the container's own rule, so a page's own Padding (its Advanced tab) wins.
		$this->add_responsive_control( 'page_padding', [
			'label' => esc_html__( 'Space Inside A Page', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%', 'em', 'rem' ],
			'condition' => [ 'source!' => 'pdf' ],
			'default' => [
				'unit' => 'px',
				'top' => '32',
				'right' => '32',
				'bottom' => '32',
				'left' => '32',
				'isLinked' => true,
			],
			'mobile_default' => [
				'unit' => 'px',
				'top' => '24',
				'right' => '24',
				'bottom' => '24',
				'left' => '24',
				'isLinked' => true,
			],
			'selectors' => [ ':where({{WRAPPER}} .rf-bk__pages) > .rf-bk__page' => '--padding-top: {{TOP}}{{UNIT}}; --padding-right: {{RIGHT}}{{UNIT}}; --padding-bottom: {{BOTTOM}}{{UNIT}}; --padding-left: {{LEFT}}{{UNIT}};' ],
			'description' => esc_html__( 'A page with its own Padding keeps it. Set 0 for pictures up to the paper\'s edge.', 'refraction' ),
		] );
		$this->end_controls_section();

		$arrow = '{{WRAPPER}} .rf-bk__arrow';

		$this->start_controls_section( 'section_arrows_style', [
			'label' => esc_html__( 'Arrows', 'refraction' ),
			'tab' => $tab,
			'condition' => [ 'arrows' => 'yes' ],
		] );
		$this->size( 'arrow_size', esc_html__( 'Button Size', 'refraction' ), '--rf-bk-arrow', [ 24, 100 ], [], true );
		$this->size( 'arrow_icon', esc_html__( 'Icon Size', 'refraction' ), '--rf-bk-arrow-icon', [ 8, 60 ], [], true );
		$this->size( 'arrow_gap', esc_html__( 'Space Beside', 'refraction' ), '--rf-bk-arrow-gap', [ 0, 80 ], [], true );
		Part_Style::add( $this, 'arrow', $arrow, [ 'color', 'background', 'border', 'corners', 'shadow' ], [
			'hover' => true,
			'hover_selector' => $arrow . ':not([aria-disabled="true"]):hover',
		] );
		$this->end_controls_section();

		$this->start_controls_section( 'section_bar_style', [
			'label' => esc_html__( 'Page Bar', 'refraction' ),
			'tab' => $tab,
			'condition' => [ 'bar!' => 'none' ],
		] );
		$this->size( 'bar_width', esc_html__( 'Widest', 'refraction' ), '--rf-bk-bar', [ 100, 1200 ], [], true );
		$this->size( 'bar_height', esc_html__( 'Thickness', 'refraction' ), '--rf-bk-bar-thick', [ 2, 24 ] );
		$this->size( 'bar_gap', esc_html__( 'Space Between Steps', 'refraction' ), '--rf-bk-bar-gap', [ 0, 24 ], [ 'condition' => [ 'bar' => 'steps' ] ] );
		$this->color( 'bar_color', esc_html__( 'Color', 'refraction' ), '--rf-bk-bar-color' );
		$this->color( 'bar_current', esc_html__( 'Current Page Color', 'refraction' ), '--rf-bk-bar-now' );
		$this->end_controls_section();

		$this->start_controls_section( 'section_number_style', [
			'label' => esc_html__( 'Page Number', 'refraction' ),
			'tab' => $tab,
			'condition' => [ 'number!' => 'none' ],
		] );
		Part_Style::add( $this, 'number', '{{WRAPPER}} .rf-bk__number', [ 'font', 'color', 'background', 'border', 'corners', 'padding' ] );
		$this->end_controls_section();

		$tool = '{{WRAPPER}} .rf-bk__tool';

		$this->start_controls_section( 'section_tools_style', [
			'label' => esc_html__( 'Play, Full Screen And Download', 'refraction' ),
			'tab' => $tab,
			'conditions' => [
				'relation' => 'or',
				'terms' => [
					[
						'name' => 'full',
						'value' => 'yes',
					],
					[
						'name' => 'autoplay',
						'value' => 'yes',
					],
					[
						'terms' => [
							[
								'name' => 'source',
								'value' => 'pdf',
							],
							[
								'name' => 'save',
								'value' => 'yes',
							],
						],
					],
				],
			],
		] );
		$this->size( 'tool_size', esc_html__( 'Button Size', 'refraction' ), '--rf-bk-tool', [ 24, 80 ] );
		$this->size( 'tool_icon', esc_html__( 'Icon Size', 'refraction' ), '--rf-bk-tool-icon', [ 8, 50 ] );
		Part_Style::add( $this, 'tool', $tool, [ 'color', 'background', 'border', 'corners', 'shadow' ], [ 'hover' => true ] );
		$this->color( 'full_background', esc_html__( 'Background While Full Screen', 'refraction' ), '--rf-bk-full', [
			'condition' => [ 'full' => 'yes' ],
			'separator' => 'before',
		] );
		$this->end_controls_section();
	}

	// ---------------------------------------------------------------- drawing

	/** The words the script writes; {a}, {b} and {n} are numbers. */
	private static function words(): array {
		return [
			'front' => __( 'Front cover', 'refraction' ),
			'back' => __( 'Back cover', 'refraction' ),
			'page' => __( 'Page {a}', 'refraction' ),
			'pages' => __( 'Pages {a} and {b}', 'refraction' ),
			'pageOf' => __( 'Page {a} of {n}', 'refraction' ),
			'pagesOf' => __( 'Pages {a} and {b} of {n}', 'refraction' ),
			'choose' => __( 'Choose a page', 'refraction' ),
			'failed' => __( 'This PDF could not be opened here.', 'refraction' ),
			'locked' => __( 'This PDF asks for a password, so it cannot be shown as a book.', 'refraction' ),
		];
	}

	private function icon( array $s, string $name ): string {
		$icon = $s[ 'icon_' . $name ] ?? [];

		if ( is_array( $icon ) && ! empty( $icon['value'] ) ) {
			return (string) Icons_Manager::try_get_icon_html( $icon, [ 'aria-hidden' => 'true' ] );
		}

		return self::ICONS[ $name ];
	}

	protected function render() {
		$s = $this->get_settings_for_display();
		$pdf = 'pdf' === ( $s['source'] ?? '' );
		$file = $pdf ? esc_url_raw( (string) ( $s['pdf_file']['url'] ?? '' ) ) : '';

		// No PDF chosen: nothing for a visitor. Edit Mode says what to do.
		if ( $pdf && ! $file ) {
			return;
		}

		$save = $file && 'yes' === ( $s['save'] ?? '' );
		$look = in_array( $s['look'] ?? '', [ 'hard', 'soft', 'ring' ], true ) ? $s['look'] : 'hard';
		$bar = $s['bar'] ?? 'steps';
		$number = $s['number'] ?? 'words';
		$autoplay = 'yes' === ( $s['autoplay'] ?? '' );
		$full = 'yes' === ( $s['full'] ?? '' );

		$this->add_render_attribute( 'book', [
			'class' => [ 'rf-bk', 'rf-bk--' . $look ],
			'role' => 'region',
			'aria-roledescription' => __( 'book', 'refraction' ),
			'aria-label' => '' !== (string) ( $s['book_label'] ?? '' ) ? wp_strip_all_tags( $s['book_label'] ) : __( 'Flip book', 'refraction' ),
			'data-words' => wp_json_encode( self::words() ),
		] );

		if ( $file ) {
			$this->add_render_attribute( 'book', [
				'class' => 'rf-bk--pdf',
				'data-pdf' => $file,
			] );
		}
		?>
		<div <?php $this->print_render_attribute_string( 'book' ); ?>>
			<?php $this->render_stage( fn() => $file ? null : $this->render_pages( $s ), $file ? fn() => $this->render_sheets( $file ) : null ); ?>
			<?php if ( 'yes' === ( $s['arrows'] ?? '' ) ) : ?>
				<button type="button" class="rf-bk__arrow rf-bk__prev" aria-label="<?php esc_attr_e( 'Previous page', 'refraction' ); ?>"><?php echo $this->icon( $s, 'prev' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button>
				<button type="button" class="rf-bk__arrow rf-bk__next" aria-label="<?php esc_attr_e( 'Next page', 'refraction' ); ?>"><?php echo $this->icon( $s, 'next' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button>
			<?php endif; ?>
			<?php if ( 'none' !== $bar ) : ?>
				<div class="rf-bk__bar"></div>
			<?php endif; ?>
			<?php if ( 'none' !== $number || $autoplay || $full || $save ) : ?>
				<div class="rf-bk__tools">
					<?php if ( 'none' !== $number ) : ?>
						<span class="rf-bk__number" aria-hidden="true"></span>
					<?php endif; ?>
					<?php if ( $autoplay ) {
						$this->render_play();
					} ?>
					<?php if ( $full ) {
						$this->render_full();
					} ?>
					<?php if ( $save ) : ?>
						<a class="rf-bk__tool rf-bk__save" href="<?php echo esc_url( $file ); ?>" download aria-label="<?php esc_attr_e( 'Download the PDF', 'refraction' ); ?>"><?php echo self::ICONS['save']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></a>
					<?php endif; ?>
				</div>
			<?php endif; ?>
		</div>
		<?php
	}

	/** The book itself: what lies under, over and between the pages is beside their list, never inside a page. */
	private function render_stage( callable $pages, ?callable $sheets = null ): void {
		?>
		<div class="rf-bk__stage" tabindex="0" role="group" aria-label="<?php esc_attr_e( 'Pages. Turn them with the left and right arrow keys.', 'refraction' ); ?>">
			<div class="rf-bk__size">
				<div class="rf-bk__book">
					<div class="rf-bk__blank" aria-hidden="true"></div>
					<div class="rf-bk__pages"><?php $pages(); ?></div>
					<?php if ( $sheets ) {
						$sheets();
					} ?>
					<div class="rf-bk__over" aria-hidden="true"></div>
				</div>
			</div>
			<span class="rf-bk__say refraction-screen-only" aria-live="polite"></span>
		</div>
		<?php
	}

	/** Where the script puts the PDF's pages, and what is there until then or without it: a link to the file. */
	private function render_sheets( string $file ): void {
		?>
		<div class="rf-bk__sheets"></div>
		<div class="rf-bk__note">
			<span class="rf-bk__note-words"><?php esc_html_e( 'Opening the book', 'refraction' ); ?></span>
			<a class="rf-bk__note-link" href="<?php echo esc_url( $file ); ?>" target="_blank" rel="noopener"><?php esc_html_e( 'Open the PDF', 'refraction' ); ?></a>
		</div>
		<?php
	}

	private function render_play(): void {
		?>
		<button type="button" class="rf-bk__tool rf-bk__play" aria-label="<?php esc_attr_e( 'Pause', 'refraction' ); ?>" data-pause="<?php esc_attr_e( 'Pause', 'refraction' ); ?>" data-play="<?php esc_attr_e( 'Play', 'refraction' ); ?>">
			<span class="rf-bk__when-on"><?php echo self::ICONS['pause']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
			<span class="rf-bk__when-off"><?php echo self::ICONS['play']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
		</button>
		<?php
	}

	private function render_full(): void {
		?>
		<button type="button" class="rf-bk__tool rf-bk__full" aria-label="<?php esc_attr_e( 'Full screen', 'refraction' ); ?>" data-open="<?php esc_attr_e( 'Full screen', 'refraction' ); ?>" data-close="<?php esc_attr_e( 'Close full screen', 'refraction' ); ?>">
			<span class="rf-bk__when-off"><?php echo self::ICONS['open']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
			<span class="rf-bk__when-on"><?php echo self::ICONS['close']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
		</button>
		<?php
	}

	private function render_pages( array $s ): void {
		foreach ( $this->get_children() as $index => $child ) {
			$title = wp_strip_all_tags( (string) ( $s['pages'][ $index ]['page_title'] ?? '' ) );
			$id = $child->get_id();

			// Only the page's own container is marked, not the containers on it.
			$mark = static function ( $should_render, $container ) use ( $id, $title ) {
				if ( $container->get_id() === $id ) {
					$container->add_render_attribute( '_wrapper', array_filter( [
						'class' => 'rf-bk__page',
						'role' => 'group',
						'aria-label' => $title,
					] ) );
				}

				return $should_render;
			};

			add_filter( 'refraction/frontend/container/should_render', $mark, 10, 2 );
			$child->print_element();
			remove_filter( 'refraction/frontend/container/should_render', $mark, 10 );
		}
	}

	protected function content_template() {
		?>
		<#
		const bookIcon = ( name, fallback ) => {
			const chosen = settings[ 'icon_' + name ];
			const icon = chosen && chosen.value ? refraction.helpers.renderIcon( view, chosen, { 'aria-hidden': true }, 'i', 'object' ) : null;
			return icon && icon.rendered ? icon.value : fallback;
		};
		const isPdf = 'pdf' === settings.source;
		const pdfUrl = isPdf && settings.pdf_file && settings.pdf_file.url ? settings.pdf_file.url : '';
		const hasSave = pdfUrl && 'yes' === settings.save;
		#>
		<div class="rf-bk rf-bk--{{ settings.look || 'hard' }}<# if ( isPdf ) { #> rf-bk--pdf<# } #>"<# if ( isPdf ) { #> data-pdf="{{ pdfUrl }}"<# } #> role="region" aria-label="{{ settings.book_label }}" data-words="<?php echo esc_attr( wp_json_encode( self::words() ) ); ?>">
			<?php $this->render_stage( static function () {}, static function () { ?>
				<# if ( isPdf ) { #>
					<div class="rf-bk__sheets"></div>
					<div class="rf-bk__note<# if ( ! pdfUrl ) { #> is-empty<# } #>">
						<# if ( pdfUrl ) { #>
							<span class="rf-bk__note-words"><?php esc_html_e( 'Opening the book', 'refraction' ); ?></span>
							<a class="rf-bk__note-link" href="{{ pdfUrl }}" target="_blank" rel="noopener"><?php esc_html_e( 'Open the PDF', 'refraction' ); ?></a>
						<# } else { #>
							<span class="rf-bk__note-words"><?php esc_html_e( 'Choose a PDF in Content > Pages. Its pages become the pages of this book.', 'refraction' ); ?></span>
						<# } #>
					</div>
				<# } #>
			<?php } ); ?>
			<# if ( 'yes' === settings.arrows ) { #>
				<button type="button" class="rf-bk__arrow rf-bk__prev" aria-label="<?php esc_attr_e( 'Previous page', 'refraction' ); ?>">{{{ bookIcon( 'prev', <?php echo wp_json_encode( self::ICONS['prev'] ); ?> ) }}}</button>
				<button type="button" class="rf-bk__arrow rf-bk__next" aria-label="<?php esc_attr_e( 'Next page', 'refraction' ); ?>">{{{ bookIcon( 'next', <?php echo wp_json_encode( self::ICONS['next'] ); ?> ) }}}</button>
			<# } #>
			<# if ( 'none' !== settings.bar ) { #>
				<div class="rf-bk__bar"></div>
			<# } #>
			<# if ( 'none' !== settings.number || 'yes' === settings.autoplay || 'yes' === settings.full || hasSave ) { #>
				<div class="rf-bk__tools">
					<# if ( 'none' !== settings.number ) { #><span class="rf-bk__number" aria-hidden="true"></span><# } #>
					<# if ( 'yes' === settings.autoplay ) { #><?php $this->render_play(); ?><# } #>
					<# if ( 'yes' === settings.full ) { #><?php $this->render_full(); ?><# } #>
					<# if ( hasSave ) { #><a class="rf-bk__tool rf-bk__save" href="{{ pdfUrl }}" download aria-label="<?php esc_attr_e( 'Download the PDF', 'refraction' ); ?>"><?php echo self::ICONS['save']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></a><# } #>
				</div>
			<# } #>
		</div>
		<?php
	}
}

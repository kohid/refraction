<?php
namespace Refraction\Modules\ContentText\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Typography;
use Refraction\Icons_Manager;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Includes\Widgets\Traits\Box_Style;
use Refraction\Includes\Widgets\Traits\Icons_Motion_Trait;
use Refraction\Includes\Widgets\Traits\Text_Display_Trait;
use Refraction\Modules\ContentText\Module;
use Refraction\Repeater;
use Refraction\Utils;
use Refraction\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Content Text (0.186.0-ui.3): a heading and a paragraph to start, and Add Content (under the list) for more: Heading,
 * Sub Heading, Paragraph, Text Editor, Icon List. The blocks are one repeater, so they can be dragged into
 * any order.
 *
 * Fewer elements on the page: the blocks are printed straight into the widget, one element each (an `<h2>`, a `<p>`, a
 * `<div>` of rich text, a `<ul>`), with no wrapper per block and no inner widget wrapper. Two Heading and Text Editor
 * widgets in a column are six or more elements; here they are three.
 *
 * Shared parts: the Heading, Sub Heading, Paragraph and Text Editor styles are the core Heading and Text Editor
 * widgets' Style settings (Part_Controls), so a change to those widgets reaches this one. Each block carries the
 * part's class itself (`root` for the heading: no wrapper), so the core selectors aim at the block.
 *
 * Image Or Icon (0.223.0): one picture or icon beside, above or below the text, with the core Image's or Icon's settings
 * (parts `im`, `ic`) and the Icon Box's Box settings (position, spacing, Normal / Hover look of the whole widget). Only
 * then the text gets a box of its own (`.rf-ctx-body`).
 */
class Content_Text extends Widget_Base {

	use Icons_Motion_Trait;
	use Text_Display_Trait;

	/** Block types, in the order Add Content offers them. */
	const TYPES = [ 'heading', 'subheading', 'description', 'text', 'list' ];

	/** The part (prefix) styling each type. */
	const PARTS = [
		'heading' => 'hd',
		'subheading' => 'sh',
		'description' => 'ds',
		'text' => 'tx',
	];

	const TAGS = [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'div', 'span' ];

	public function get_name() {
		return 'content-text';
	}

	public function get_title() {
		return esc_html__( 'Content Text', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-t-letter';
	}

	public function get_categories() {
		return [ 'basic' ];
	}

	public function get_keywords() {
		return [ 'content', 'text', 'heading', 'title', 'description', 'paragraph', 'sub heading', 'list', 'icon list', 'editor', 'copy', 'image', 'icon', 'box' ];
	}

	public function get_style_depends(): array {
		// The core Icon List's stylesheet: the Icon List rows are its markup, styled by its settings (0.192.0).
		$styles = array_merge( [ Module::STYLE ], Part_Controls::style_depends( 'icon-list' ) );
		// The core Image's or Icon's, when this one shows it (0.223.0); both for the widget in general (the editor).
		$media = $this->get_id() ? [ $this->get_settings( 'media' ) ] : [ 'image', 'icon' ];

		foreach ( array_intersect( [ 'image', 'icon' ], $media ) as $source ) {
			$styles = array_merge( $styles, Part_Controls::style_depends( $source ) );
		}

		return array_values( array_unique( $styles ) );
	}

	/**
	 * Saved settings of the Icon List's first own style (0.186.0-ui.3 to 0.191.0) under the names of the core Icon List
	 * settings that replaced it (0.192.0), as prefix rules: `list_typography_font_size` -> `li_icon_typography_font_size`.
	 */
	/** @var int The next Icon List item's place in its list (--i). */
	private $list_pos = 0;

	const RENAMES = [
		'list_space' => 'li_space_between',
		'list_icon_color' => 'li_icon_color',
		'list_icon_size' => 'li_icon_size',
		'list_icon_gap' => 'li_text_indent',
		'list_text_color' => 'li_text_color',
		'list_typography' => 'li_icon_typography',
	];

	/**
	 * The Icon List settings each row has (0.232.0), and the setting for the whole widget each one was (0.192.0 to
	 * 0.231.1): name in the row => [ old name, default ].
	 */
	const ROW_LIST = [
		'list_layout' => [ 'li_view', 'traditional' ],
		'list_link_click' => [ 'li_link_click', 'full_width' ],
		'list_icon_view' => [ 'li_icon_view', 'default' ],
		'list_icon_shape' => [ 'li_icon_shape', 'circle' ],
	];

	protected function migrate_settings( array $settings ): array {
		$settings = parent::migrate_settings( $settings );

		foreach ( self::ROW_LIST as $name => list( $old ) ) {
			if ( ! isset( $settings[ $old ] ) ) {
				continue;
			}

			foreach ( (array) ( $settings['blocks'] ?? [] ) as $i => $block ) {
				if ( is_array( $block ) && 'list' === ( $block['type'] ?? '' ) && ! isset( $block[ $name ] ) ) {
					$settings['blocks'][ $i ][ $name ] = $settings[ $old ];
				}
			}

			unset( $settings[ $old ] );
		}

		foreach ( $settings as $key => $value ) {
			foreach ( self::RENAMES as $old => $new ) {
				if ( 0 !== strpos( (string) $key, $old ) ) {
					continue;
				}

				$target = $new . substr( (string) $key, strlen( $old ) );

				if ( ! array_key_exists( $target, $settings ) ) {
					$settings[ $target ] = $value;
				}

				unset( $settings[ $key ] );
				break;
			}
		}

		return $settings;
	}

	public function has_widget_inner_wrapper(): bool {
		return false;
	}

	protected function is_dynamic_content(): bool {
		return false;
	}

	/** The element types this widget offers. */
	public static function types(): array {
		return self::TYPES;
	}

	public static function type_labels(): array {
		return [
			'heading' => esc_html__( 'Heading', 'refraction' ),
			'subheading' => esc_html__( 'Sub Heading', 'refraction' ),
			'description' => esc_html__( 'Paragraph', 'refraction' ),
			'text' => esc_html__( 'Text Editor', 'refraction' ),
			'list' => esc_html__( 'Icon List', 'refraction' ),
		];
	}

	protected function register_controls() {
		$this->register_media_controls();
		$this->register_content_controls();
		$this->register_read_more_controls();
		$this->register_box_controls();
		$this->register_media_style_controls();
		$this->register_style_controls();
	}

	protected function register_content_controls(): void {
		$this->start_controls_section( 'section_blocks', [
			'label' => esc_html__( 'Content', 'refraction' ),
		] );

		$is = function ( array $types ): array {
			return [ 'type' => $types ];
		};

		$repeater = new Repeater();

		$repeater->add_control( 'type', [
			'label' => esc_html__( 'Element', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'description',
			'options' => static::type_labels(),
		] );

		$repeater->add_control( 'title', [
			'label' => esc_html__( 'Text', 'refraction' ),
			'type' => Controls_Manager::TEXTAREA,
			'rows' => 2,
			'dynamic' => [ 'active' => true ],
			'default' => esc_html__( 'Add your heading here', 'refraction' ),
			'condition' => $is( [ 'heading', 'subheading' ] ),
		] );

		$repeater->add_control( 'tag', [
			'label' => esc_html__( 'HTML Tag', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [ '' => esc_html__( 'Auto (H2, Sub Heading H4)', 'refraction' ) ] + array_combine( self::TAGS, array_map( 'strtoupper', self::TAGS ) ),
			'condition' => $is( [ 'heading', 'subheading' ] ),
		] );


		$repeater->add_control( 'text', [
			'label' => esc_html__( 'Text', 'refraction' ),
			'type' => Controls_Manager::TEXTAREA,
			'rows' => 4,
			'dynamic' => [ 'active' => true ],
			'default' => esc_html__( 'Say in a sentence or two what this part of the page is about.', 'refraction' ),
			'condition' => $is( [ 'description' ] ),
		] );

		$repeater->add_control( 'editor', [
			'label' => esc_html__( 'Text', 'refraction' ),
			'type' => Controls_Manager::WYSIWYG,
			'dynamic' => [ 'active' => true ],
			'default' => '<p>' . esc_html__( 'Write longer text here: paragraphs, bold words, links and lists.', 'refraction' ) . '</p>',
			'condition' => $is( [ 'text' ] ),
		] );

		// An Icon List row is one item of the list, with the core Icon List item's settings: Text, Icon, Link (0.192.0).
		// Rows next to each other make one list. (A text saved with several lines, before 0.192.0, is one item a line.)
		$repeater->add_control( 'lines', [
			'label' => esc_html__( 'Text', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'dynamic' => [ 'active' => true ],
			'placeholder' => esc_html__( 'List Item', 'refraction' ),
			'default' => esc_html__( 'List Item', 'refraction' ),
			'condition' => $is( [ 'list' ] ),
		] );

		$repeater->add_control( 'icon', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'default' => [ 'value' => 'fas fa-check', 'library' => 'fa-solid' ],
			'condition' => $is( [ 'list' ] ),
		] );

		$repeater->add_control( 'link', [
			'label' => esc_html__( 'Link', 'refraction' ),
			'type' => Controls_Manager::URL,
			'dynamic' => [ 'active' => true ],
			'condition' => $is( [ 'heading', 'subheading', 'list' ] ),
		] );

		$repeater->add_responsive_control( 'space_above', [
			'label' => esc_html__( 'Space Above', 'refraction' ),
			'description' => esc_html__( 'Leave empty to use Content Spacing (Style > Box), or Space Between for the items of an Icon List.', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 120 ] ],
			'selectors' => [
				'{{WRAPPER}} {{CURRENT_ITEM}}' => '--rf-ctx-above: {{SIZE}}{{UNIT}};',
				// An item of a list: over Icon List > Space Between. (The first one's row is also the list's.)
				'{{WRAPPER}} .rf-ctx-list.refraction-icon-list-items > {{CURRENT_ITEM}}.refraction-icon-list-item:not(:first-child)' => 'margin-block-start: {{SIZE}}{{UNIT}};',
			],
			'separator' => 'before',
		] );

		$this->add_row_list_controls( $repeater, $is( [ 'list' ] ) );

		$labels = static::type_labels();
		$map = implode( ', ', array_map( function ( $type ) use ( $labels ) {
			return $type . ': "' . esc_js( $labels[ $type ] ) . '"';
		}, array_keys( $labels ) ) );

		$this->add_control( 'blocks', $this->blocks_args() + [
			'label' => esc_html__( 'Elements', 'refraction' ),
			'type' => Controls_Manager::REPEATER,
			'fields' => $repeater->get_controls(),
			// "Heading: Add your heading here" (the type, then the start of its words).
			'title_field' => '<span class="rf-ctx-row">{{{ ( { ' . $map . ' } )[ type ] || type }}}</span> {{ String( ( "list" === type ? lines : "text" === type ? editor : "description" === type ? text : title ) || "" ).replace( /<[^>]*>/g, " " ).trim().slice( 0, 34 ) }}',
		] );

		$this->end_controls_section();
	}

	/** An Icon List row's Layout, Apply Link On, Icon View and Shape: the core Icon List's own settings (0.232.0). */
	private function add_row_list_controls( Repeater $repeater, array $condition ): void {
		$core = Part_Controls::source( 'icon-list' );

		foreach ( self::ROW_LIST as $name => list( $old, $default ) ) {
			$control = $core[ substr( $old, 3 ) ] ?? [];

			if ( ! $control ) {
				continue;
			}

			$repeater->add_control( $name, [
				'default' => $default,
				'condition' => $condition + ( 'list_icon_shape' === $name ? [ 'list_icon_view!' => 'default' ] : [] ),
				'description' => [
					'list_layout' => esc_html__( 'Icon Lists next to each other with the same Layout are one list.', 'refraction' ),
					'list_icon_view' => esc_html__( 'Colors and sizes: Style > Icon List Icon.', 'refraction' ),
				][ $name ] ?? '',
			] + array_intersect_key( $control, array_flip( [ 'label', 'type', 'options', 'classes', 'separator' ] ) ) + [ 'toggle' => false ] );
		}
	}

	/**
	 * The Elements list's start (a heading and a paragraph) and its button, Add Content, under the list: it asks which
	 * element to add (assets/js/editor.js) and adds it at the end (0.192.0).
	 */
	protected function blocks_args(): array {
		return [
			'button_text' => esc_html__( 'Add Content', 'refraction' ),
			'classes' => 'rf-ctx-blocks',
			'default' => [
				[
					'type' => 'heading',
					'title' => esc_html__( 'Add your heading here', 'refraction' ),
				],
				[
					'type' => 'description',
					'text' => esc_html__( 'Say in a sentence or two what this part of the page is about.', 'refraction' ),
				],
			],
		];
	}

	/** The Read More button is the Button widget (Part_Controls), under this prefix. */
	protected function read_more_part(): string {
		return 'rm';
	}

	/**
	 * Read More (0.203.0): the text cut after a number of lines, a height or its first elements, with a button that
	 * opens and closes it: the Text Editor's Long Text settings (Text_Display_Trait) for the whole widget. The headings
	 * the text starts with always show.
	 */
	private function register_read_more_controls(): void {
		$this->start_controls_section( 'section_read_more', [
			'label' => esc_html__( 'Read More', 'refraction' ),
		] );

		$this->add_text_display_controls( [
			'label' => esc_html__( 'Show The Text', 'refraction' ),
			'tooltip' => false,
			'elements' => true,
			'defaults' => [
				'box_fade' => 'fade',
				'box_read_more' => 'yes',
				'box_read_more_words' => 'read',
				'box_read_more_motion' => 'slide',
				'box_read_more_back' => 'yes',
			],
		] );

		$this->end_controls_section();
		$this->add_read_more_button_content();
	}

	/**
	 * Image Or Icon (0.223.0): a picture or an icon with the text, as the Image Box and Icon Box have. Its settings are
	 * the core Image's (part `im`) and Icon's (part `ic`).
	 */
	private function register_media_controls(): void {
		$this->start_controls_section( 'section_media', [
			'label' => esc_html__( 'Image Or Icon', 'refraction' ),
		] );

		$this->add_control( 'media', [
			'label' => esc_html__( 'Show With The Text', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'none' => [ 'title' => esc_html__( 'None', 'refraction' ), 'icon' => 'rficon-ban' ],
				'image' => [ 'title' => esc_html__( 'Image', 'refraction' ), 'icon' => 'rficon-image-bold' ],
				'icon' => [ 'title' => esc_html__( 'Icon', 'refraction' ), 'icon' => 'rficon-star' ],
			],
			'default' => 'none',
			'toggle' => false,
			'prefix_class' => 'rf-ctx-media-',
			'render_type' => 'template',
			'description' => esc_html__( 'Its place beside or above the text is in Style > Box.', 'refraction' ),
		] );

		$this->add_control( 'media_hover_on', [
			'label' => esc_html__( 'Its Hover Settings Start When', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'box',
			'options' => [
				'box' => esc_html__( 'The box is pointed at', 'refraction' ),
				'media' => esc_html__( 'It is pointed at itself', 'refraction' ),
			],
			'prefix_class' => 'rf-ctx-hover-',
			'condition' => [ 'media!' => 'none' ],
		] );

		$this->end_controls_section();

		Part_Controls::add( $this, 'image', 'im', [ 'section_image' => [ 'label' => esc_html__( 'Image', 'refraction' ), 'id' => 'section_im_content' ] ], [ 'condition' => [ 'media' => 'image' ] ] );
		Part_Controls::add( $this, 'icon', 'ic', [ 'section_icon' => [ 'label' => esc_html__( 'Icon', 'refraction' ), 'id' => 'section_ic_content' ] ], [ 'condition' => [ 'media' => 'icon' ] ] );
	}

	/** Style > Box: where the image or icon goes, the spacing, and the look of the whole widget, as on the Icon Box. */
	private function register_box_controls(): void {
		$this->start_controls_section( 'section_box', [
			'label' => esc_html__( 'Box', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
		] );

		$with_media = [ 'media!' => 'none' ];

		// Above or below, the image or icon follows Alignment; beside, it follows Vertical Alignment, and a picture with
		// no Width of its own takes two fifths of the box.
		$beside = '--rf-ctx-items: var(--rf-ctx-valign, flex-start); --rf-ctx-self: auto; --rf-ctx-im-w: 40%';
		$stacked = '--rf-ctx-items: stretch; --rf-ctx-self: var(--rf-ctx-justify, flex-start); --rf-ctx-im-w: auto';

		$this->add_responsive_control( 'position', [
			'label' => esc_html__( 'Position', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'default' => 'block-start',
			'mobile_default' => 'block-start',
			'toggle' => false,
			'options' => [
				'inline-start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'inline-end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
				'block-start' => [ 'title' => esc_html__( 'Top', 'refraction' ), 'icon' => 'rficon-v-align-top' ],
				'block-end' => [ 'title' => esc_html__( 'Bottom', 'refraction' ), 'icon' => 'rficon-v-align-bottom' ],
			],
			'classes' => 'refraction-control-start-end',
			'selectors_dictionary' => [
				'inline-start' => 'row; ' . $beside,
				'inline-end' => 'row-reverse; ' . $beside,
				'block-start' => 'column; ' . $stacked,
				'block-end' => 'column-reverse; ' . $stacked,
			],
			'selectors' => [ '{{WRAPPER}}' => '--rf-ctx-dir: {{VALUE}};' ],
			'condition' => $with_media,
		] );

		$this->add_responsive_control( 'vertical_align', [
			'label' => esc_html__( 'Vertical Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'top' => [ 'title' => esc_html__( 'Top', 'refraction' ), 'icon' => 'rficon-v-align-top' ],
				'middle' => [ 'title' => esc_html__( 'Middle', 'refraction' ), 'icon' => 'rficon-v-align-middle' ],
				'bottom' => [ 'title' => esc_html__( 'Bottom', 'refraction' ), 'icon' => 'rficon-v-align-bottom' ],
			],
			'selectors_dictionary' => [ 'top' => 'flex-start', 'middle' => 'center', 'bottom' => 'flex-end' ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-ctx-valign: {{VALUE}};' ],
			'condition' => $with_media + [ 'position' => [ 'inline-start', 'inline-end' ] ],
		] );

		$this->add_responsive_control( 'align', [
			'label' => esc_html__( 'Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-text-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-text-align-center' ],
				'end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-text-align-right' ],
				'justify' => [ 'title' => esc_html__( 'Justified', 'refraction' ), 'icon' => 'rficon-text-align-justify' ],
			],
			'selectors_dictionary' => [
				'start' => 'start; --rf-ctx-justify: flex-start',
				'center' => 'center; --rf-ctx-justify: center',
				'end' => 'end; --rf-ctx-justify: flex-end',
				'justify' => 'justify; --rf-ctx-justify: flex-start',
			],
			'selectors' => [ '{{WRAPPER}}' => 'text-align: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'media_space', [
			'label' => esc_html__( 'Image Or Icon Spacing', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%', 'em', 'rem', 'vw', 'custom' ],
			'range' => [ 'px' => [ 'max' => 100 ], 'em' => [ 'max' => 10 ], 'rem' => [ 'max' => 10 ] ],
			'default' => [ 'size' => 15, 'unit' => 'px' ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-ctx-media-gap: {{SIZE}}{{UNIT}};' ],
			'condition' => $with_media,
		] );

		$this->add_responsive_control( 'gap', [
			'label' => esc_html__( 'Content Spacing', 'refraction' ),
			'description' => esc_html__( 'Between the heading, the paragraph and the other elements.', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ] ],
			'default' => [ 'size' => 14, 'unit' => 'px' ],
			'tablet_default' => [ 'size' => 12, 'unit' => 'px' ],
			'mobile_default' => [ 'size' => 10, 'unit' => 'px' ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-ctx-gap: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'max_width', [
			'label' => esc_html__( 'Text width', 'refraction' ),
			'description' => esc_html__( 'Lines easier to read: about 60 to 75 characters.', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'ch', '%' ],
			'range' => [ 'px' => [ 'min' => 200, 'max' => 1400 ], 'ch' => [ 'min' => 20, 'max' => 120 ] ],
			'selectors' => [ '{{WRAPPER}} > .rf-ctx-b, {{WRAPPER}} > .rf-ctx-more > .rf-ctx-b, {{WRAPPER}} > .rf-ctx-body > .rf-ctx-b, {{WRAPPER}} > .rf-ctx-body > .rf-ctx-more > .rf-ctx-b' => 'max-width: {{SIZE}}{{UNIT}};' ],
		] );

		// On the widget itself: no element more for it. The Advanced tab's own background, border and padding win over it.
		Box_Style::controls( $this, 'ctx_box', '{{WRAPPER}}', [ 'animation' => true ] );
		$this->update_control( 'ctx_box_transition', [ 'default' => [ 'size' => '', 'unit' => 'px' ], 'placeholder' => [ 'size' => 300 ] ] );
		$this->update_control( 'ctx_box_hover_animation', [ 'prefix_class' => 'refraction-animation-' ] );

		$this->end_controls_section();
	}

	/** Style > Image, Shape Mask, Deco Blob, Caption and Image Animation; Style > Icon. */
	private function register_media_style_controls(): void {
		$image = [ 'media' => 'image' ];

		Part_Controls::add( $this, 'image', 'im', [
			'section_style_image' => [ 'label' => esc_html__( 'Image', 'refraction' ), 'id' => 'section_im_style' ],
			'section_rf_mask' => [],
			'section_rf_blob' => [],
			'section_style_caption' => [ 'label' => esc_html__( 'Image Caption', 'refraction' ) ],
		], [
			'condition' => $image,
			'exclude' => [ 'align' ],
			'hover_with' => 'rf-ctx-hover-box',
			// The picture's own box in the row takes the width, so 40% is 40% of the widget.
			'selectors' => [
				'width' => [ '{{WRAPPER}}' => 'width: {{SIZE}}{{UNIT}};', '{{WRAPPER}} img, {{WRAPPER}} a' => 'width: 100%;' ],
				'space' => [ '{{WRAPPER}}' => 'max-width: {{SIZE}}{{UNIT}};' ],
			],
		] );

		// The Icon's own animations, for the picture.
		$this->start_controls_section( 'section_im_motion', [
			'label' => esc_html__( 'Image Animation', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'condition' => $image,
		] );
		$this->add_icons_motion_controls( esc_html__( 'While the box is hovered', 'refraction' ) );
		$this->update_control( 'icons_animation', [ 'label' => esc_html__( 'Image Animation', 'refraction' ) ] );
		$this->update_control( 'icons_hover_anim', [ 'label' => esc_html__( 'Image Animation On Hover', 'refraction' ) ] );
		$this->remove_control( 'icons_animation_stagger' );
		$this->end_controls_section();

		Part_Controls::add( $this, 'icon', 'ic', [ 'section_style_icon' => [ 'label' => esc_html__( 'Icon', 'refraction' ), 'id' => 'section_ic_style' ] ], [
			'condition' => [ 'media' => 'icon' ],
			'exclude' => [ 'align' ],
			'hover_with' => 'rf-ctx-hover-box',
		] );

		// Size is the symbol's; these are its frame's (stacked, framed), or a symbol that is not square.
		$this->start_injection( [ 'of' => 'ic_fit_to_size', 'at' => 'after' ] );

		foreach ( [ 'width' => esc_html__( 'Width', 'refraction' ), 'height' => esc_html__( 'Height', 'refraction' ) ] as $side => $label ) {
			$this->add_responsive_control( 'media_icon_' . $side, [
				'label' => $label,
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em', 'rem', 'vw' ],
				'range' => [ 'px' => [ 'min' => 10, 'max' => 400 ] ],
				'description' => 'height' === $side ? esc_html__( 'Stacked and Framed: the frame, with the symbol in its middle at its own Size. Default: the symbol, which keeps its proportions.', 'refraction' ) : '',
				'selectors' => [
					'{{WRAPPER}} .rf-part-ic:is(.refraction-view-stacked, .refraction-view-framed) .refraction-icon' => $side . ': {{SIZE}}{{UNIT}}; display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box;',
					'{{WRAPPER}} .rf-part-ic.refraction-view-default .refraction-icon :is(i, svg)' => $side . ': {{SIZE}}{{UNIT}};',
				],
				'condition' => [ 'media' => 'icon' ],
			] );
		}

		$this->end_injection();
	}

	protected function register_style_controls(): void {
		Part_Controls::add( $this, 'heading', 'hd', [ 'section_title_style' => [ 'label' => esc_html__( 'Heading', 'refraction' ), 'id' => 'section_hd_style' ] ], [
			'root' => 'refraction-heading-title',
			'exclude' => [ 'align' ],
		] );

		Part_Controls::add( $this, 'heading', 'sh', [ 'section_title_style' => [ 'label' => esc_html__( 'Sub Heading', 'refraction' ), 'id' => 'section_sh_style' ] ], [
			'root' => 'refraction-heading-title',
			'exclude' => [ 'align' ],
		] );

		Part_Controls::add( $this, 'text-editor', 'ds', [ 'section_style' => [ 'label' => esc_html__( 'Paragraph', 'refraction' ), 'id' => 'section_ds_style' ] ], [
			'exclude' => [ 'align' ],
		] );

		Part_Controls::add( $this, 'text-editor', 'tx', [ 'section_style' => [ 'label' => esc_html__( 'Text Editor', 'refraction' ), 'id' => 'section_tx_style' ] ], [
			'exclude' => [ 'align' ],
		] );

		$this->add_text_display_style_controls();
		$this->register_paragraph_columns( 'ds', esc_html__( 'Paragraph', 'refraction' ) );
		$this->register_list_style();
	}

	/**
	 * The source widget's settings of one section, except those kept: the `exclude` list that leaves only `$keep`.
	 */
	protected static function all_but( string $source, string $section, array $keep ): array {
		$out = [];

		foreach ( Part_Controls::source( $source ) as $id => $control ) {
			if ( $section === ( $control['section'] ?? '' ) && empty( $control['parent'] ) && ! in_array( $id, $keep, true ) ) {
				$out[] = (string) $id;
			}
		}

		return $out;
	}

	/** Paragraph Columns (the core Text Editor's), on the Content tab. */
	protected function register_paragraph_columns( string $prefix, string $label ): void {
		Part_Controls::add( $this, 'text-editor', $prefix, [ 'section_editor' => [ 'label' => $label, 'id' => 'section_' . $prefix . '_content' ] ], [
			'exclude' => static::all_but( 'text-editor', 'section_editor', [ 'text_columns', 'column_gap' ] ),
		] );
	}

	/**
	 * Icon List (0.192.0): ALL the core Icon List's settings. Each Icon List row has its Content settings: Layout, Apply
	 * Link On, Icon View and Shape (0.232.0, add_row_list_controls()). Style, for all of them: List (Space Between,
	 * Divider), Icon (Color with Normal and Hover, the Stacked/Framed colours, padding, frame width and radius, Size,
	 * Gap, alignment, Icon Animation with Play, Duration and Delay Between Icons) and Text (Typography, Shadow, Color
	 * with Normal and Hover). The animation classes go on the `<ul>` and the view, shape and link classes on each
	 * `<li>`, which the core styles and the core handler accept as the host. Since rows can differ, the Stacked and the
	 * Framed settings are always there, each with the view it is for in its name.
	 * Left out only Alignment (the widget's own Box > Alignment) and the core repeater (rows are the items).
	 * Never leave out a core feature: see docs/refraction/widget-features.md.
	 */
	protected function register_list_style(): void {
		$shaped = '{{WRAPPER}}.refraction-icon-list-item:is(.refraction-icon-list--view-stacked, .refraction-icon-list--view-framed)';

		Part_Controls::add( $this, 'icon-list', 'li', [
			'section_icon_list' => [ 'label' => esc_html__( 'Icon List', 'refraction' ), 'id' => 'section_list_style' ],
			'section_icon_style' => [ 'label' => esc_html__( 'Icon List Icon', 'refraction' ), 'id' => 'section_li_icon_style' ],
			'section_text_style' => [ 'label' => esc_html__( 'Icon List Text', 'refraction' ), 'id' => 'section_li_text_style' ],
		], [
			// The `<ul>` is the part's own element (no wrapper): the core selectors' list class aims at it.
			'root' => 'refraction-icon-list-items',
			'exclude' => [ 'icon_list', 'icon_align', 'view', 'link_click', 'icon_view', 'icon_shape' ],
			'labels' => [
				'icons_animation' => esc_html__( 'List Icon Animation', 'refraction' ),
				'icons_hover_anim' => esc_html__( 'List Icon Animation On Hover', 'refraction' ),
				'divider_width' => esc_html__( 'Width (Default Layout)', 'refraction' ),
				'divider_height' => esc_html__( 'Height (Inline Layout)', 'refraction' ),
				'icon_stacked_color' => esc_html__( 'Stacked: Icon Color', 'refraction' ),
				'icon_bg_color' => esc_html__( 'Stacked: Background', 'refraction' ),
				'icon_frame_color' => esc_html__( 'Framed: Frame Color', 'refraction' ),
				'icon_frame_bg_color' => esc_html__( 'Framed: Background', 'refraction' ),
				'icon_bg_color_hover' => esc_html__( 'Stacked, Framed: Background', 'refraction' ),
				'icon_frame_color_hover' => esc_html__( 'Framed: Frame Color', 'refraction' ),
				'icon_frame_width' => esc_html__( 'Framed: Frame Width', 'refraction' ),
			],
			'selectors' => [
				'divider_width' => [ '{{WRAPPER}}:not(.refraction-inline-items) > .refraction-icon-list-item:not(:last-child):after' => 'width: {{SIZE}}{{UNIT}}' ],
				'divider_height' => [ '{{WRAPPER}}.refraction-inline-items > .refraction-icon-list-item:not(:last-child):after' => 'height: {{SIZE}}{{UNIT}}' ],
				'icon_bg_color_hover' => [ $shaped . ':hover .refraction-icon-list-icon > :is(i, svg)' => 'background-color: {{VALUE}};' ],
			],
		] );
	}

	/* ---------------------------------------------------------------- output */

	protected function render() {
		$settings = $this->get_settings_for_display();
		$list = []; // The Icon List rows next to each other, of one Layout.
		$out = [];

		foreach ( (array) ( $settings['blocks'] ?? [] ) as $index => $block ) {
			$block = (array) $block;

			$is_list = 'list' === ( $block['type'] ?? '' ) && in_array( 'list', static::types(), true );

			if ( $list && ( ! $is_list || $this->row_list( $block, 'list_layout' ) !== $this->row_list( reset( $list ), 'list_layout' ) ) ) {
				$out[] = [ 'list', $this->list_html( $list, $settings ) ];
				$list = [];
			}

			if ( $is_list ) {
				$list[ (int) $index ] = $block;
			} else {
				$out[] = [ $block['type'] ?? '', $this->block_html( $block, (int) $index ) ];
			}
		}

		$out[] = [ 'list', $this->list_html( $list, $settings ) ];
		$out = array_values( array_filter( $out, static fn( $element ) => '' !== $element[1] ) );

		if ( 'clamp' === $this->text_display_mode( $settings ) ) {
			$out = $this->cut_html( $out, $settings );
		}

		echo $this->with_media( implode( '', array_column( $out, 1 ) ), $settings ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts below.
	}

	/** The image or icon, then the text in one box beside it (0.223.0). None: the text as it is, with no box. */
	private function with_media( string $text, array $settings ): string {
		$media = $settings['media'] ?? 'none';

		if ( ! in_array( $media, [ 'image', 'icon' ], true ) ) {
			return $text;
		}

		$html = Part_Render::html( $this, $media, 'image' === $media ? 'im' : 'ic', $settings, [], [ 'rf-ctx-media' ] );

		return $html . ( '' !== $text ? '<div class="rf-ctx-body">' . $text . '</div>' : '' );
	}

	/**
	 * Read More: the elements after the headings the text starts with go in one box, which is what is cut, and the
	 * button comes after it. Without Read More the elements stay the widget's own children, with no box.
	 *
	 * @param array $out      The elements printed: [ [ type, html ] ].
	 * @param array $settings The settings for display.
	 */
	private function cut_html( array $out, array $settings ): array {
		$start = 0;

		while ( isset( $out[ $start ] ) && in_array( $out[ $start ][0], [ 'heading', 'subheading' ], true ) ) {
			++$start;
		}

		$rest = array_column( array_slice( $out, $start ), 1 );

		if ( ! $rest ) {
			return $out;
		}

		if ( 'elements' === ( $settings['box_clamp_by'] ?? '' ) ) {
			$shown = max( 1, (int) ( $settings['box_clamp_elements'] ?? 1 ) );

			foreach ( $rest as $i => $html ) {
				$rest[ $i ] = $i < $shown ? $html : (string) preg_replace( '/\brf-ctx-b\b/', 'rf-ctx-b rf-ctx-rest', $html, 1 );
			}
		}

		$html = implode( '', $rest );

		return array_merge( array_slice( $out, 0, $start ), [ [ 'more', '<div class="rf-ctx-more ' . esc_attr( implode( ' ', $this->text_display_classes( $settings ) ) ) . '">' . $html . '</div>' . $this->text_display_after_html( $settings, $html ) ] ] );
	}

	/** One block's element (empty when it has nothing to show). */
	private function block_html( array $block, int $index ): string {
		$type = in_array( $block['type'] ?? '', static::types(), true ) ? $block['type'] : 'description';
		$classes = [ 'rf-ctx-b', 'rf-ctx-' . $type, 'refraction-repeater-item-' . ( $block['_id'] ?? '' ) ];

		if ( isset( self::PARTS[ $type ] ) ) {
			$classes[] = Part_Controls::scope( self::PARTS[ $type ] );
		}

		switch ( $type ) {
			case 'heading':
			case 'subheading':
				$title = trim( (string) ( $block['title'] ?? '' ) );

				if ( '' === $title ) {
					return '';
				}

				$classes[] = 'refraction-heading-title';
				$tag = in_array( $block['tag'] ?? '', self::TAGS, true ) ? $block['tag'] : ( 'heading' === $type ? 'h2' : 'h4' );
				$key = $this->editable( 'title', $index, 'none' );
				$inner = wp_kses_post( $title );

				if ( ! empty( $block['link']['url'] ) ) {
					$link = 'link_' . $index;
					$this->add_link_attributes( $link, $block['link'] );
					$inner = '<a ' . $this->get_render_attribute_string( $link ) . '>' . $inner . '</a>';
				}

				return $this->element( Utils::validate_html_tag( $tag ), $classes, $key, $inner );

			case 'description':
				$text = trim( (string) ( $block['text'] ?? '' ) );

				return '' === $text ? '' : $this->element( 'p', $classes, $this->editable( 'text', $index, 'none' ), nl2br( wp_kses_post( $text ) ) );

			case 'text':
				$html = $this->parse_text_editor( (string) ( $block['editor'] ?? '' ) );

				return '' === trim( wp_strip_all_tags( $html, true ) ) && false === strpos( $html, '<img' ) ? '' : $this->element( 'div', $classes, $this->editable( 'editor', $index, 'advanced' ), $html );

		}

		return '';
	}

	/** An Icon List row's own setting (ROW_LIST), or its default. */
	private function row_list( array $block, string $name ): string {
		$value = (string) ( $block[ $name ] ?? '' );

		return '' !== $value ? $value : self::ROW_LIST[ $name ][1];
	}

	/**
	 * A list of Icon List rows (the core Icon List's markup, so its settings style it): the `<ul>` around the items, with
	 * the classes the core widget would put on its own wrapper (Layout, Icon Animation), and the first row's own class
	 * when that row is its first item, so the row's Space Above moves the whole list.
	 *
	 * @param array $rows     [ index in the Elements => row ].
	 * @param array $settings The settings for display.
	 */
	private function list_html( array $rows, array $settings ): string {
		$items = '';
		$first = '';
		$this->list_pos = 0;

		foreach ( $rows as $index => $row ) {
			$item = $this->list_items( $row, (int) $index );
			$first = '' === $items && '' !== $item ? (string) ( $row['_id'] ?? '' ) : $first;
			$items .= $item;
		}

		if ( '' === $items ) {
			return '';
		}

		$layout = $this->row_list( reset( $rows ), 'list_layout' );
		$own = [ 'view' => $layout ] + Part_Controls::unprefixed( $settings, 'icon-list', 'li' );
		$classes = array_merge( [ 'rf-ctx-b', 'rf-ctx-list', 'refraction-icon-list-items', Part_Controls::scope( 'li' ), 'refraction-repeater-item-' . $first ], Part_Controls::classes( $own, 'icon-list' ) );

		if ( 'inline' === $layout ) {
			$classes[] = 'refraction-inline-items';
		}

		return '<ul class="' . esc_attr( implode( ' ', array_unique( $classes ) ) ) . '">' . $items . '</ul>';
	}

	/** An Icon List row's item (`<li>`), with its icon and link; a text saved with several lines, one item a line. */
	private function list_items( array $block, int $index ): string {
		$lines = array_values( array_filter( array_map( 'trim', preg_split( '/\r\n|\r|\n/', (string) ( $block['lines'] ?? '' ) ) ), 'strlen' ) );

		if ( ! $lines ) {
			return '';
		}

		$icon = ! empty( $block['icon']['value'] ) ? Icons_Manager::try_get_icon_html( $block['icon'], [ 'aria-hidden' => 'true' ] ) : '';

		$link = '';

		if ( ! empty( $block['link']['url'] ) ) {
			$link = 'link_' . $index;
			$this->add_link_attributes( $link, $block['link'] );
			$link = $this->get_render_attribute_string( $link );
		}

		// The part's class here too: the core rules for a view (`{{WRAPPER}}.refraction-icon-list--view-stacked`) then aim
		// at this item, which has its own.
		$li = array_merge( [ 'refraction-icon-list-item', Part_Controls::scope( 'li' ), 'refraction-repeater-item-' . ( $block['_id'] ?? '' ) ], Part_Controls::classes( [
			'link_click' => $this->row_list( $block, 'list_link_click' ),
			'icon_view' => $this->row_list( $block, 'list_icon_view' ),
			'icon_shape' => $this->row_list( $block, 'list_icon_shape' ),
		], 'icon-list' ) );

		if ( 'inline' === $this->row_list( $block, 'list_layout' ) ) {
			$li[] = 'refraction-inline-item';
		}

		$out = '';

		foreach ( $lines as $line ) {
			$text = 1 === count( $lines ) ? $this->editable( 'lines', $index, 'none' ) : 'list_text_' . $index . '_' . md5( $line );
			$this->add_render_attribute( $text, 'class', 'refraction-icon-list-text' );
			// --i: the item's place in its list, so Icon Animation's Delay Between Icons staggers them (core markup).
			$span = '' !== $icon ? '<span class="refraction-icon-list-icon" style="--i: ' . (int) $this->list_pos . '">' . $icon . '</span>' : '';
			$inner = $span . '<span ' . $this->get_render_attribute_string( $text ) . '>' . wp_kses_post( $line ) . '</span>';
			++$this->list_pos;
			$out .= '<li class="' . esc_attr( implode( ' ', $li ) ) . '">' . ( '' !== $link ? '<a ' . $link . '>' . $inner . '</a>' : $inner ) . '</li>';
		}

		return $out;
	}

	/** Inline editing in the editor for a block's words: the render attribute key. */
	private function editable( string $field, int $index, string $toolbar ): string {
		$key = $this->get_repeater_setting_key( $field, 'blocks', $index );
		$this->add_inline_editing_attributes( $key, $toolbar );

		return $key;
	}

	private function element( string $tag, array $classes, string $key, string $inner ): string {
		$this->add_render_attribute( $key, 'class', $classes );

		return sprintf( '<%1$s %2$s>%3$s</%1$s>', $tag, $this->get_render_attribute_string( $key ), $inner );
	}

	public function render_plain_content() {
		$settings = $this->get_settings_for_display();

		foreach ( (array) ( $settings['blocks'] ?? [] ) as $block ) {
			$type = $block['type'] ?? '';
			$words = 'list' === $type ? $block['lines'] ?? '' : ( 'text' === $type ? $block['editor'] ?? '' : ( 'description' === $type ? $block['text'] ?? '' : $block['title'] ?? '' ) );
			echo wp_kses_post( wpautop( (string) $words ) );
		}
	}
}

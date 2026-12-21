<?php
namespace Refraction\Modules\ContentText\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Typography;
use Refraction\Icons_Manager;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Modules\ContentText\Module;
use Refraction\Repeater;
use Refraction\Utils;
use Refraction\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Content Text (0.186.0-ui.3): a heading and a description to start, and "Add element" for more blocks: Sub Heading,
 * Description, Text Editor, Icon List (and another Heading). The blocks are one repeater, so they can be dragged into
 * any order.
 *
 * Fewer elements on the page: the blocks are printed straight into the widget, one element each (an `<h2>`, a `<p>`, a
 * `<div>` of rich text, a `<ul>`), with no wrapper per block and no inner widget wrapper. Two Heading and Text Editor
 * widgets in a column are six or more elements; here they are three.
 *
 * Shared parts: the Heading, Sub Heading, Description and Text Editor styles are the core Heading and Text Editor
 * widgets' Style settings (Part_Controls), so a change to those widgets reaches this one. Each block carries the
 * part's class itself (`root` for the heading: no wrapper), so the core selectors aim at the block.
 */
class Content_Text extends Widget_Base {

	/** Block types, in the order "Add element" offers them. */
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
		return [ 'content', 'text', 'heading', 'title', 'description', 'paragraph', 'sub heading', 'list', 'icon list', 'editor', 'copy' ];
	}

	public function get_style_depends(): array {
		return [ Module::STYLE ];
	}

	public function has_widget_inner_wrapper(): bool {
		return false;
	}

	protected function is_dynamic_content(): bool {
		return false;
	}

	/** The element types this widget offers (Content offers fewer). */
	public static function types(): array {
		return self::TYPES;
	}

	public static function type_labels(): array {
		return [
			'heading' => esc_html__( 'Heading', 'refraction' ),
			'subheading' => esc_html__( 'Sub Heading', 'refraction' ),
			'description' => esc_html__( 'Description', 'refraction' ),
			'text' => esc_html__( 'Text Editor', 'refraction' ),
			'list' => esc_html__( 'Icon List', 'refraction' ),
		];
	}

	protected function register_controls() {
		$this->register_content_controls();
		$this->register_layout_controls();
		$this->register_style_controls();
	}

	protected function register_content_controls(): void {
		$this->start_controls_section( 'section_blocks', [
			'label' => esc_html__( 'Content', 'refraction' ),
		] );

		$this->before_blocks();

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

		$repeater->add_control( 'link', [
			'label' => esc_html__( 'Link', 'refraction' ),
			'type' => Controls_Manager::URL,
			'dynamic' => [ 'active' => true ],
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

		$repeater->add_control( 'lines', [
			'label' => esc_html__( 'List items', 'refraction' ),
			'description' => esc_html__( 'One item per line.', 'refraction' ),
			'type' => Controls_Manager::TEXTAREA,
			'rows' => 5,
			'default' => esc_html__( "First point\nSecond point\nThird point", 'refraction' ),
			'condition' => $is( [ 'list' ] ),
		] );

		$repeater->add_control( 'icon', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'default' => [ 'value' => 'fas fa-check', 'library' => 'fa-solid' ],
			'skin' => 'inline',
			'label_block' => false,
			'condition' => $is( [ 'list' ] ),
		] );

		$repeater->add_responsive_control( 'space_above', [
			'label' => esc_html__( 'Space above', 'refraction' ),
			'description' => esc_html__( 'Leave empty to use Space between elements.', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em', 'rem' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 120 ] ],
			'selectors' => [ '{{WRAPPER}} {{CURRENT_ITEM}}' => '--rf-ctx-above: {{SIZE}}{{UNIT}};' ],
			'separator' => 'before',
		] );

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

	/** Controls before the Elements list (Content puts its element picker there). */
	protected function before_blocks(): void {}

	/** The Elements list's start and button: a heading and a description. */
	protected function blocks_args(): array {
		return [
			'button_text' => esc_html__( 'Add element', 'refraction' ),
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

	private function register_layout_controls(): void {
		$this->start_controls_section( 'section_layout', [
			'label' => esc_html__( 'Layout', 'refraction' ),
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

		$this->add_responsive_control( 'gap', [
			'label' => esc_html__( 'Space between elements', 'refraction' ),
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
			'selectors' => [ '{{WRAPPER}} > .rf-ctx-b' => 'max-width: {{SIZE}}{{UNIT}};' ],
		] );

		$this->end_controls_section();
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

		Part_Controls::add( $this, 'text-editor', 'ds', [ 'section_style' => [ 'label' => esc_html__( 'Description', 'refraction' ), 'id' => 'section_ds_style' ] ], [
			'exclude' => [ 'align' ],
		] );

		Part_Controls::add( $this, 'text-editor', 'tx', [ 'section_style' => [ 'label' => esc_html__( 'Text Editor', 'refraction' ), 'id' => 'section_tx_style' ] ], [
			'exclude' => [ 'align' ],
		] );

		$this->register_list_style();
	}

	protected function register_list_style(): void {
		$list = '{{WRAPPER}} .rf-ctx-list';

		$this->start_controls_section( 'section_list_style', [
			'label' => esc_html__( 'Icon List', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
		] );

		$this->add_responsive_control( 'list_space', [
			'label' => esc_html__( 'Space between items', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 50 ] ],
			'selectors' => [ $list => '--rf-ctx-li-space: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_control( 'list_icon_heading', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
		] );

		$this->add_control( 'list_icon_color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'global' => [ 'default' => \Refraction\Core\Kits\Documents\Tabs\Global_Colors::COLOR_PRIMARY ],
			'selectors' => [ $list => '--rf-ctx-icon-color: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'list_icon_size', [
			'label' => esc_html__( 'Size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 6, 'max' => 60 ] ],
			'selectors' => [ $list => '--rf-ctx-icon-size: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'list_icon_gap', [
			'label' => esc_html__( 'Space after the icon', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'selectors' => [ $list => '--rf-ctx-icon-gap: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_control( 'list_icon_valign', [
			'label' => esc_html__( 'Icon position', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'first' => [ 'title' => esc_html__( 'With the first line', 'refraction' ), 'icon' => 'rficon-v-align-top' ],
				'middle' => [ 'title' => esc_html__( 'Middle', 'refraction' ), 'icon' => 'rficon-v-align-middle' ],
			],
			'selectors_dictionary' => [ 'first' => 'flex-start', 'middle' => 'center' ],
			'selectors' => [ $list => '--rf-ctx-icon-align: {{VALUE}};' ],
		] );

		$this->add_control( 'list_text_heading', [
			'label' => esc_html__( 'Text', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
		] );

		$this->add_control( 'list_text_color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'global' => [ 'default' => \Refraction\Core\Kits\Documents\Tabs\Global_Colors::COLOR_TEXT ],
			'selectors' => [ $list => 'color: {{VALUE}};' ],
		] );

		$this->add_group_control( Group_Control_Typography::get_type(), [
			'name' => 'list_typography',
			'selector' => $list,
			'global' => [ 'default' => \Refraction\Core\Kits\Documents\Tabs\Global_Typography::TYPOGRAPHY_TEXT ],
		] );

		$this->end_controls_section();
	}

	/* ---------------------------------------------------------------- output */

	protected function render() {
		$settings = $this->get_settings_for_display();

		foreach ( (array) ( $settings['blocks'] ?? [] ) as $index => $block ) {
			echo $this->block_html( (array) $block, (int) $index ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts below.
		}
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

			case 'list':
				return $this->list_html( $block, $classes );
		}

		return '';
	}

	/** An Icon List block: one `<li>` per line, each with the block's icon. */
	private function list_html( array $block, array $classes ): string {
		$lines = array_values( array_filter( array_map( 'trim', preg_split( '/\r\n|\r|\n/', (string) ( $block['lines'] ?? '' ) ) ), 'strlen' ) );

		if ( ! $lines ) {
			return '';
		}

		$icon = '';

		if ( ! empty( $block['icon']['value'] ) ) {
			$icon = (string) Icons_Manager::try_get_icon_html( $block['icon'], [ 'aria-hidden' => 'true' ] );
		}

		$items = '';

		foreach ( $lines as $line ) {
			$items .= '<li>' . ( '' !== $icon ? '<span class="rf-ctx-list__icon">' . $icon . '</span>' : '' ) . '<span class="rf-ctx-list__text">' . wp_kses_post( $line ) . '</span></li>';
		}

		return '<ul class="' . esc_attr( implode( ' ', $classes ) ) . '">' . $items . '</ul>';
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

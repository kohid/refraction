<?php
namespace Refraction\Modules\ContentText\Widgets;

use Refraction\Controls_Manager;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Content (0.190.0): an empty box until you add its elements. In the panel, choose Heading, Paragraph or Icon List and
 * press Add Content, as many times as you like; the elements are rows of one list, so they can be dragged into any
 * order. To keep the page's elements down, each is printed straight into the widget: an `<h2>`, a `<p>`, a `<ul>`,
 * with no wrapper of its own (Content Text's output, which this widget shares).
 */
class Content_Blocks extends Content_Text {

	public function get_name() {
		return 'content-blocks';
	}

	public function get_title() {
		return esc_html__( 'Content', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-text-area';
	}

	public function get_keywords() {
		return [ 'content', 'blocks', 'heading', 'paragraph', 'text', 'icon list', 'list', 'copy', 'dom' ];
	}

	public static function types(): array {
		return [ 'heading', 'description', 'list' ];
	}

	public static function type_labels(): array {
		return [
			'heading' => esc_html__( 'Heading', 'refraction' ),
			'description' => esc_html__( 'Paragraph', 'refraction' ),
			'list' => esc_html__( 'Icon List', 'refraction' ),
		];
	}

	/** Select and Add Content, side by side (assets/js/editor.js adds the chosen element). */
	protected function before_blocks(): void {
		$this->add_control( 'cb_pick', [
			'label' => esc_html__( 'Element To Add', 'refraction' ),
			'show_label' => false,
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [ '' => esc_html__( 'Select', 'refraction' ) ] + static::type_labels(),
			'classes' => 'rf-cb-pick',
		] );

		$this->add_control( 'cb_add', [
			'type' => Controls_Manager::BUTTON,
			'show_label' => false,
			'text' => esc_html__( 'Add Content', 'refraction' ),
			'event' => 'refraction:contentBlocksAdd',
			'classes' => 'rf-cb-add',
		] );
	}

	/** Empty to start; elements come from Select and Add Content, so the list has no button of its own. */
	protected function blocks_args(): array {
		return [
			'default' => [],
			'classes' => 'rf-cb-blocks',
			'separator' => 'before',
		];
	}

	protected function register_style_controls(): void {
		Part_Controls::add( $this, 'heading', 'hd', [ 'section_title_style' => [ 'label' => esc_html__( 'Heading', 'refraction' ), 'id' => 'section_hd_style' ] ], [
			'root' => 'refraction-heading-title',
			'exclude' => [ 'align' ],
		] );

		Part_Controls::add( $this, 'text-editor', 'ds', [ 'section_style' => [ 'label' => esc_html__( 'Paragraph', 'refraction' ), 'id' => 'section_ds_style' ] ], [
			'exclude' => [ 'align' ],
		] );

		$this->register_list_style();
	}

	protected function render() {
		$blocks = (array) ( $this->get_settings_for_display( 'blocks' ) ?? [] );

		if ( ! $blocks && ( Plugin::$instance->editor->is_edit_mode() || Plugin::$instance->preview->is_preview_mode() ) ) {
			// The editor only: a box saying what to do. On the site an empty Content prints nothing, not even its wrapper.
			echo '<div class="rf-cb-empty">' . esc_html__( 'Empty. Choose Heading, Paragraph or Icon List in the panel, then press Add Content.', 'refraction' ) . '</div>';
			return;
		}

		parent::render();
	}
}

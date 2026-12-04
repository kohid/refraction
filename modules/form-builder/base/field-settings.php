<?php
namespace Refraction\Modules\FormBuilder\Base;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Typography;
use Refraction\Modules\FormBuilder\Classes\Element_Conditions;
use Refraction\Modules\FormBuilder\Classes\Editor_Forms;
use Refraction\Modules\FormBuilder\Documents\Form_Document;
use Refraction\Plugin;
use Refraction\Repeater;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * What every Form Builder widget shares, whether it is a plain field (Field_Widget) or holds fields (Group, Repeater):
 * where it shows in the panel, the conditional visibility and records sections of its Advanced tab, and the part of
 * its Builder field those sections fill in.
 */
trait Field_Settings {

	/**
	 * Every text, number, link and picture setting of a form widget takes Dynamic Tags (0.122.0): the tag button beside
	 * the box, as on the editor's own widgets. Keys, formulas and patterns stay typed: they are read as code.
	 */
	public function add_control( $id, array $args, $options = [] ) {
		if ( ! isset( $args['dynamic'] ) && ! in_array( $id, self::typed_controls(), true ) && in_array( $args['type'] ?? '', [ Controls_Manager::TEXT, Controls_Manager::TEXTAREA, Controls_Manager::NUMBER, Controls_Manager::URL, Controls_Manager::MEDIA, Controls_Manager::WYSIWYG ], true ) ) {
			$args['dynamic'] = [ 'active' => true ];
		}

		return parent::add_control( $id, $args, $options );
	}

	/** Settings read as code, not as text: no Dynamic Tags. */
	protected static function typed_controls(): array {
		return [ 'field_key', 'total_formula', 'total_fields', 'phone_pattern', 'time_min', 'time_max', 'unavailable', 'currency_custom', 'address_near', 'address_country' ];
	}

	public function get_categories() {
		return [ Editor_Forms::CATEGORY ];
	}

	public function get_style_depends(): array {
		return [ 'refraction-form-builder-front' ];
	}

	public function get_script_depends(): array {
		return [ 'refraction-form-builder-front' ];
	}

	/** Only offered while you build a Form page: a field means nothing on an ordinary page. */
	public function show_in_panel() {
		$editor = Plugin::$instance->editor;
		$post_id = $editor ? (int) $editor->get_post_id() : 0;

		return ! $post_id || Plugin::$instance->documents->get( $post_id ) instanceof Form_Document;
	}

	/**
	 * Content > Tool Tip (0.153.0): words that open from an icon (or a word) beside the label, instead of a long
	 * description under it. One empty paragraph to start: a tooltip shows once it has words.
	 */
	protected function register_tooltip_controls( bool $own_section = true ): void {
		if ( $own_section ) {
			$this->start_controls_section( 'section_tooltip', [ 'label' => esc_html__( 'Tool Tip', 'refraction' ) ] );
		} else {
			// Inside another section (Choice details, 0.157.0): under a heading of its own.
			$this->add_control( 'tip_heading', [ 'label' => esc_html__( 'Tool Tip beside the field\'s name', 'refraction' ), 'description' => esc_html__( 'Each choice\'s own tooltip is in its row above.', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		}

		$para = new Repeater();
		$para->add_control( 'text', [
			'label' => esc_html__( 'Paragraph', 'refraction' ),
			'type' => Controls_Manager::TEXTAREA,
			'rows' => 3,
			'placeholder' => esc_html__( 'Add $30. Does not include other extras.', 'refraction' ),
			'dynamic' => [ 'active' => true ],
		] );
		$this->add_control( 'tip_paras', [
			'label' => esc_html__( 'Paragraphs', 'refraction' ),
			'type' => Controls_Manager::REPEATER,
			'fields' => $para->get_controls(),
			'default' => [ [ 'text' => '' ] ],
			'prevent_empty' => false,
			'button_text' => esc_html__( 'Add Paragraph', 'refraction' ),
			'title_field' => '{{{ String( text || "' . esc_js( __( 'Paragraph', 'refraction' ) ) . '" ).slice( 0, 40 ) }}}',
			'description' => esc_html__( 'Empty: no tooltip. Add a paragraph for each block of text.', 'refraction' ),
		] );
		$this->add_control( 'tip_trigger', [
			'label' => esc_html__( 'Tooltip trigger text', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => esc_html__( 'Optional', 'refraction' ),
			'description' => esc_html__( 'Shown in place of the icon; pointing at it, tapping it or reaching it with the keyboard shows the text.', 'refraction' ),
		] );
		$this->add_control( 'tip_icon', [
			'label' => esc_html__( 'Trigger icon', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'default' => 'info',
			'toggle' => false,
			'options' => [
				'none' => [ 'title' => esc_html__( 'None', 'refraction' ), 'icon' => 'rficon-ban' ],
				'custom' => [ 'title' => esc_html__( 'Choose an icon', 'refraction' ), 'icon' => 'rficon-upload' ],
				'info' => [ 'title' => esc_html__( 'Info', 'refraction' ), 'icon' => 'rficon-info-circle' ],
			],
		] );
		$this->add_control( 'tip_icon_custom', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'skin' => 'inline',
			'label_block' => false,
			'exclude_inline_options' => [ 'svg' ],
			'condition' => [ 'tip_icon' => 'custom' ],
		] );
		$this->add_control( 'tip_position', [
			'label' => esc_html__( 'Tooltip position', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'auto',
			'options' => [
				'auto' => esc_html__( 'Auto', 'refraction' ),
				'top' => esc_html__( 'Above', 'refraction' ),
				'bottom' => esc_html__( 'Below', 'refraction' ),
				'left' => esc_html__( 'Left', 'refraction' ),
				'right' => esc_html__( 'Right', 'refraction' ),
			],
			'description' => esc_html__( 'Auto: above, or below when there is no room. On phones it always fits the screen.', 'refraction' ),
		] );
		// What opens it (0.154.0), for the field's tooltip and its choices' (Choice details > Tooltip).
		$this->add_control( 'tip_on', [
			'label' => esc_html__( 'Opens from', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'trigger',
			'options' => [
				'trigger' => esc_html__( 'The icon or words', 'refraction' ),
				'box' => esc_html__( 'The whole box', 'refraction' ),
			],
			'description' => esc_html__( 'The whole box: anywhere on the field, or on a choice for its own tooltip. The bubble still points at the icon or words.', 'refraction' ),
		] );
		$this->add_control( 'tip_open', [
			'label' => esc_html__( 'Opens on', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'hover',
			'options' => [
				'hover' => esc_html__( 'Hover (a tap on phones)', 'refraction' ),
				'click' => esc_html__( 'Click or tap', 'refraction' ),
			],
			'description' => esc_html__( 'Click or tap: it stays open until a click elsewhere or Escape.', 'refraction' ),
		] );

		if ( $own_section ) {
			$this->end_controls_section();
		}
	}

	/** Style > Tool Tip (0.153.0): the bubble and its trigger, for the field's tooltip and its choices' tooltips. */
	protected function register_tooltip_style_controls(): void {
		$tip = '{{WRAPPER}}';
		$this->start_controls_section( 'section_style_tooltip', [ 'label' => esc_html__( 'Tool Tip', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_control( 'tip_bg', [ 'label' => esc_html__( 'Background', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $tip => '--rfb-tip-bg: {{VALUE}};' ] ] );
		$this->add_control( 'tip_color', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $tip => '--rfb-tip-color: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'tip_typography', 'selector' => '{{WRAPPER}} .rfb-tip-bubble' ] );
		$this->add_responsive_control( 'tip_width', [ 'label' => esc_html__( 'Widest', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 120, 'max' => 480 ] ], 'selectors' => [ $tip => '--rfb-tip-width: {{SIZE}}px;' ] ] );
		$this->add_responsive_control( 'tip_radius', [ 'label' => esc_html__( 'Rounded corners', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 24 ] ], 'selectors' => [ $tip => '--rfb-tip-radius: {{SIZE}}px;' ] ] );
		$this->add_responsive_control( 'tip_padding', [ 'label' => esc_html__( 'Padding', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 4, 'max' => 32 ] ], 'selectors' => [ $tip => '--rfb-tip-pad: {{SIZE}}px;' ] ] );
		$this->add_control( 'tip_trigger_color', [ 'label' => esc_html__( 'Trigger color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'separator' => 'before', 'selectors' => [ $tip => '--rfb-tip-trigger: {{VALUE}};' ] ] );
		$this->add_responsive_control( 'tip_trigger_size', [ 'label' => esc_html__( 'Icon size', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 10, 'max' => 32 ] ], 'selectors' => [ $tip => '--rfb-tip-icon: {{SIZE}}px;' ] ] );
		$this->end_controls_section();
	}

	/** Advanced tab: show, hide or disable this field depending on other answers (checked again on the server). */
	protected function register_condition_controls(): void {
		Element_Conditions::controls( $this, 'cond_', 'section_conditions' );
	}

	/** Advanced tab: the key answers are saved under, and how they show in Refraction > Builder and the public list. */
	protected function register_record_controls( bool $table = false, bool $filter = false ): void {
		$this->start_controls_section( 'section_records', [ 'label' => esc_html__( 'Records table', 'refraction' ), 'tab' => Controls_Manager::TAB_ADVANCED ] );
		$this->add_control( 'field_key', [
			'label' => esc_html__( 'Field key', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'description' => esc_html__( 'Used in exports, rules, notifications and webhooks. Leave empty to make one from the label; once given it does not change, so saved answers keep matching.', 'refraction' ),
		] );

		if ( $table ) {
			$this->add_control( 'in_table', [ 'label' => esc_html__( 'Show as a column in the records table', 'refraction' ), 'type' => Controls_Manager::SWITCHER ] );
			$this->add_control( 'show_public', [ 'label' => esc_html__( 'Show publicly (in the public list)', 'refraction' ), 'type' => Controls_Manager::SWITCHER ] );
		}

		if ( $filter ) {
			$this->add_control( 'add_filter', [ 'label' => esc_html__( 'Add a filter above the table', 'refraction' ), 'type' => Controls_Manager::SWITCHER ] );
		}

		$this->end_controls_section();
	}

	/** The parts of a Builder field the shared sections hold. */
	protected function shared_raw(): array {
		$s = $this->get_settings_for_display();
		$rules = [];

		foreach ( (array) ( $s['cond_rules'] ?? [] ) as $rule ) {
			$rules[] = [ 'field' => (string) ( $rule['field'] ?? '' ), 'op' => (string) ( $rule['op'] ?? 'equals' ), 'value' => (string) ( $rule['value'] ?? '' ) ];
		}

		return [
			'key' => (string) ( $s['field_key'] ?? '' ),
			'label' => (string) ( $s['field_label'] ?? '' ),
			'hide_label' => 'yes' === ( $s['hide_label'] ?? '' ),
			'description' => (string) ( $s['field_description'] ?? '' ),
			'tip' => [
				'paras' => (array) ( $s['tip_paras'] ?? [] ),
				'trigger' => (string) ( $s['tip_trigger'] ?? '' ),
				'icon' => (string) ( $s['tip_icon'] ?? 'info' ),
				'icon_custom' => $s['tip_icon_custom'] ?? null,
				'position' => (string) ( $s['tip_position'] ?? 'auto' ),
			],
			'tip_on' => (string) ( $s['tip_on'] ?? 'trigger' ),
			'tip_open' => (string) ( $s['tip_open'] ?? 'hover' ),
			'in_table' => 'yes' === ( $s['in_table'] ?? '' ),
			'public' => 'yes' === ( $s['show_public'] ?? '' ),
			'filter' => 'yes' === ( $s['add_filter'] ?? '' ),
			'conditions' => [ 'enabled' => 'yes' === ( $s['cond_enabled'] ?? '' ), 'action' => $s['cond_action'] ?? 'show', 'match' => $s['cond_match'] ?? 'all', 'rules' => $rules ],
		];
	}
}

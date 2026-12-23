<?php
namespace Refraction\Modules\FormBuilder\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Typography;
use Refraction\Modules\FormBuilder\Base\Field_Settings;
use Refraction\Modules\FormBuilder\Classes\Money;
use Refraction\Modules\FormBuilder\Classes\Schema;
use Refraction\Modules\FormBuilder\Classes\Shortcodes;
use Refraction\Modules\FormBuilder\Documents\Form_Document;
use Refraction\Plugin;
use Refraction\Repeater;
use Refraction\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Itemization (0.153.0): the price of what the visitor picked, line by line, then a subtotal, the discounts and the
 * total. Only on Form pages (forms and event types). Filled in by the form's script as the visitor answers; nothing is
 * stored (a Total amount field stores the amount).
 *
 * Its lines come from: a choice field (a line for each picked choice, or one line for the field), a number field times
 * a rate ("6 Hours @ $25/hour"), a fixed fee, or a discount (a fixed amount or another field's number), shown after the
 * subtotal. A line can also be words alone, or a field's answer with no price ("Email  ann@example.com", 0.155.0); the
 * title and the total can be hidden (0.155.0).
 */
class Itemization extends Widget_Base {

	use Field_Settings;

	const SOURCES = [ 'choices', 'number', 'fee', 'discount', 'info' ];

	public function get_name() {
		return 'rfb-itemization';
	}

	public function get_title() {
		return esc_html__( 'Itemization', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-price-list';
	}

	public function get_keywords() {
		return [ 'itemization', 'receipt', 'invoice', 'quote', 'price', 'breakdown', 'subtotal', 'total', 'cart' ];
	}

	public function has_widget_inner_wrapper(): bool {
		return false;
	}

	protected function register_controls() {
		$this->start_controls_section( 'section_itemization', [ 'label' => esc_html__( 'Itemization', 'refraction' ) ] );
		$this->add_control( 'show_title', [ 'label' => esc_html__( 'Title', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'default' => 'yes', 'label_on' => esc_html__( 'Show', 'refraction' ), 'label_off' => esc_html__( 'Hide', 'refraction' ) ] );
		$this->add_control( 'title', [ 'label' => esc_html__( 'Title text', 'refraction' ), 'type' => Controls_Manager::TEXT, 'default' => esc_html__( 'Itemization', 'refraction' ), 'label_block' => true, 'condition' => [ 'show_title' => 'yes' ] ] );

		$line = new Repeater();
		$line->add_control( 'source', [
			'label' => esc_html__( 'Line', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'choices',
			'options' => [
				'choices' => esc_html__( 'A field\'s answer (choices, amount)', 'refraction' ),
				'number' => esc_html__( 'A number times a rate', 'refraction' ),
				'fee' => esc_html__( 'A fixed fee', 'refraction' ),
				'discount' => esc_html__( 'A discount (after the subtotal)', 'refraction' ),
				'info' => esc_html__( 'Text, or a field\'s answer (no price)', 'refraction' ),
			],
		] );
		// The form's fields, picked from a list (0.157.0): the editor fills it with the fields on the page being edited
		// (display-fields.js), so no key has to be typed.
		$line->add_control( 'field', [
			'label' => esc_html__( 'Field', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [ '' => esc_html__( '— None —', 'refraction' ) ],
			'default' => '',
			'description' => esc_html__( 'A field of this form. None: for a field\'s answer, every field with prices in page order; for text, the text alone; for a discount, the Amount.', 'refraction' ),
			'condition' => [ 'source!' => 'fee' ],
		] );
		$line->add_control( 'split', [
			'label' => esc_html__( 'Show', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'each',
			'options' => [
				'each' => esc_html__( 'A line for each picked choice', 'refraction' ),
				'one' => esc_html__( 'One line for the field', 'refraction' ),
			],
			'condition' => [ 'source' => 'choices' ],
		] );
		$line->add_control( 'show_text', [
			'label' => esc_html__( 'Text', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'label_on' => esc_html__( 'Show', 'refraction' ),
			'label_off' => esc_html__( 'Hide', 'refraction' ),
		] );
		$line->add_control( 'label', [
			'label' => esc_html__( 'Text', 'refraction' ),
			'show_label' => false,
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'placeholder' => esc_html__( 'Extras', 'refraction' ),
			'description' => esc_html__( 'Empty: the choice\'s or the field\'s name. With a line for each picked choice, the text is a heading above the choices. For a number line, {n} is the number and {rate} the rate: {n} Hours @ ({rate}/hour).', 'refraction' ),
			'condition' => [ 'show_text' => 'yes' ],
		] );
		$line->add_control( 'rate', [ 'label' => esc_html__( 'Rate (each)', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 0, 'step' => 0.01, 'default' => 25, 'condition' => [ 'source' => 'number' ] ] );
		// The answer beside the text (0.161.0): "Sq ft (3000 - 3499 sq ft)", "Duration (3 hours)" or "Duration (25/hour) × 3".
		// A line for each picked choice already shows each answer, so only one line for a field, or a number line, has it.
		$answer_terms = [
			'relation' => 'or',
			'terms' => [
				[ 'name' => 'source', 'operator' => '===', 'value' => 'number' ],
				[
					'relation' => 'and',
					'terms' => [
						[ 'name' => 'source', 'operator' => '===', 'value' => 'choices' ],
						[ 'name' => 'split', 'operator' => '===', 'value' => 'one' ],
					],
				],
			],
		];
		$line->add_control( 'answer', [
			'label' => esc_html__( 'Answer beside the text', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'None', 'refraction' ),
				'answer' => esc_html__( 'In brackets: Sq ft (3000 - 3499 sq ft)', 'refraction' ),
				'times' => esc_html__( 'Times the number: Duration × 3', 'refraction' ),
			],
			'description' => esc_html__( 'What was chosen or typed in the field, after the text. With the text hidden, the answer alone. Times the number is for a number field; other fields show their answer in brackets.', 'refraction' ),
			'conditions' => $answer_terms,
		] );
		$line->add_control( 'answer_words', [
			'label' => esc_html__( 'Words after the number', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => esc_html__( 'hours', 'refraction' ),
			'description' => esc_html__( 'For a number field: Duration (3 hours). Empty: the words beside the field\'s number, if any.', 'refraction' ),
			'conditions' => [
				'relation' => 'and',
				'terms' => [ $answer_terms, [ 'name' => 'answer', 'operator' => '===', 'value' => 'answer' ] ],
			],
		] );
		$line->add_control( 'amount', [
			'label' => esc_html__( 'Amount', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'step' => 0.01,
			'description' => esc_html__( 'For a discount: used when no field is given.', 'refraction' ),
			'condition' => [ 'source' => [ 'fee', 'discount' ] ],
		] );
		$line->add_control( 'note', [ 'label' => esc_html__( 'Note beside the text', 'refraction' ), 'type' => Controls_Manager::TEXT, 'placeholder' => esc_html__( 'Included', 'refraction' ) ] );
		$line->add_control( 'bold', [ 'label' => esc_html__( 'Bold', 'refraction' ), 'type' => Controls_Manager::SWITCHER ] );
		$line->add_control( 'always', [
			'label' => esc_html__( 'Show at 0', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Off: the line shows once it costs something (a discount always shows).', 'refraction' ),
			'condition' => [ 'source!' => [ 'fee', 'discount', 'info' ] ],
		] );
		$line->add_control( 'show_empty', [
			'label' => esc_html__( 'Show before it is answered', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Off: the line shows once the field has an answer. On: a dash until then.', 'refraction' ),
			'condition' => [ 'source' => 'info', 'field!' => '' ],
		] );
		// A rule above the line (0.157.0), like a divider.
		$line->add_control( 'line_above', [ 'label' => esc_html__( 'Line on top (divider)', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'separator' => 'before' ] );
		$line->add_control( 'line_above_color', [
			'label' => esc_html__( 'Divider color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} {{CURRENT_ITEM}}' => '--rfb-it-line-rule: {{VALUE}};' ],
			'condition' => [ 'line_above' => 'yes' ],
		] );
		$line->add_control( 'line_above_width', [
			'label' => esc_html__( 'Divider thickness', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 6 ] ],
			'selectors' => [ '{{WRAPPER}} {{CURRENT_ITEM}}' => '--rfb-it-line-w: {{SIZE}}px;' ],
			'condition' => [ 'line_above' => 'yes' ],
		] );

		// A heading with its choices under it (0.157.0): "Extras", then "Clean Blinds  $100" set in.
		$choices = [ 'source' => 'choices', 'split' => 'each' ];
		$line->add_control( 'pick_heading', [ 'label' => esc_html__( 'Picked choices', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'condition' => $choices ] );
		$line->add_responsive_control( 'pick_indent', [
			'label' => esc_html__( 'Text indent', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ], 'em' => [ 'min' => 0, 'max' => 5, 'step' => 0.1 ] ],
			'selectors' => [ '{{WRAPPER}} {{CURRENT_ITEM}}' => '--rfb-it-indent: {{SIZE}}{{UNIT}};' ],
			'condition' => $choices,
		] );
		$line->add_control( 'pick_color', [ 'label' => esc_html__( 'Color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rfb-it-row{{CURRENT_ITEM}}.is-pick' => 'color: {{VALUE}};' ], 'condition' => $choices ] );
		$line->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'pick_typography', 'label' => esc_html__( 'Choices font', 'refraction' ), 'selector' => '{{WRAPPER}} .rfb-it-row{{CURRENT_ITEM}}.is-pick', 'condition' => $choices ] );
		$line->add_control( 'head_color', [ 'label' => esc_html__( 'Heading color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rfb-it-row{{CURRENT_ITEM}}.is-head' => 'color: {{VALUE}};' ], 'condition' => $choices + [ 'show_text' => 'yes', 'label!' => '' ] ] );
		$line->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'head_typography', 'label' => esc_html__( 'Heading font', 'refraction' ), 'selector' => '{{WRAPPER}} .rfb-it-row{{CURRENT_ITEM}}.is-head', 'condition' => $choices + [ 'show_text' => 'yes', 'label!' => '' ] ] );

		$this->add_control( 'lines', [
			'label' => esc_html__( 'Lines', 'refraction' ),
			'type' => Controls_Manager::REPEATER,
			'fields' => $line->get_controls(),
			'default' => [
				[ 'source' => 'choices', 'field' => '', 'split' => 'each' ],
				[ 'source' => 'fee', 'label' => esc_html__( 'Service fee', 'refraction' ), 'amount' => 5 ],
				[ 'source' => 'discount', 'label' => esc_html__( 'Promo', 'refraction' ), 'amount' => 0 ],
			],
			'prevent_empty' => false,
			'separator' => 'before',
			'title_field' => '{{{ ( ( "yes" === show_text && label ) || field || source ) + ( "fee" === source || "discount" === source ? " (" + ( amount || 0 ) + ")" : "" ) + ( "info" === source && field && label ? ": {" + field + "}" : "" ) }}}',
			'description' => esc_html__( 'A field\'s answer with no field picked shows every field with prices, in page order.', 'refraction' ),
		] );
		$this->add_control( 'show_subtotal', [ 'label' => esc_html__( 'Subtotal line', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'default' => 'yes', 'separator' => 'before' ] );
		$this->add_control( 'subtotal_label', [ 'label' => esc_html__( 'Subtotal text', 'refraction' ), 'type' => Controls_Manager::TEXT, 'default' => esc_html__( 'Subtotal', 'refraction' ), 'condition' => [ 'show_subtotal' => 'yes' ] ] );
		$this->add_control( 'show_total', [ 'label' => esc_html__( 'Total line', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'default' => 'yes', 'label_on' => esc_html__( 'Show', 'refraction' ), 'label_off' => esc_html__( 'Hide', 'refraction' ) ] );
		$this->add_control( 'total_label', [ 'label' => esc_html__( 'Total text', 'refraction' ), 'type' => Controls_Manager::TEXT, 'default' => esc_html__( 'Total', 'refraction' ), 'condition' => [ 'show_total' => 'yes' ] ] );
		$this->add_control( 'empty', [ 'label' => esc_html__( 'Text before anything is picked', 'refraction' ), 'type' => Controls_Manager::TEXT, 'default' => esc_html__( 'Pick a service to see the price.', 'refraction' ), 'label_block' => true ] );
		$this->add_control( 'hint', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'The lines follow the answers as the visitor picks. In the editor the picked choices show as on the site; lines with nothing picked show a dash.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );
		$this->end_controls_section();

		$this->register_style();
	}

	private function register_style(): void {
		$box = '{{WRAPPER}} .rfb-itemization';
		$this->start_controls_section( 'section_itemization_style', [ 'label' => esc_html__( 'Box', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_control( 'bg', [ 'label' => esc_html__( 'Background', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $box => 'background-color: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => 'border', 'selector' => $box ] );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => 'shadow', 'selector' => $box ] );
		$this->add_responsive_control( 'radius', [ 'label' => esc_html__( 'Rounded corners', 'refraction' ), 'type' => Controls_Manager::DIMENSIONS, 'size_units' => [ 'px', 'em' ], 'selectors' => [ $box => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ] ] );
		$this->add_responsive_control( 'padding', [ 'label' => esc_html__( 'Padding', 'refraction' ), 'type' => Controls_Manager::DIMENSIONS, 'size_units' => [ 'px', 'em' ], 'selectors' => [ $box => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ] ] );
		$this->add_responsive_control( 'row_gap', [ 'label' => esc_html__( 'Space between lines', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 30 ] ], 'selectors' => [ $box => '--rfb-it-gap: {{SIZE}}px;' ] ] );
		$this->end_controls_section();

		$this->start_controls_section( 'section_itemization_text', [ 'label' => esc_html__( 'Text', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_control( 'title_color', [ 'label' => esc_html__( 'Title color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $box . ' .rfb-it-title' => 'color: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'title_typography', 'label' => esc_html__( 'Title', 'refraction' ), 'selector' => $box . ' .rfb-it-title' ] );
		$this->add_control( 'line_color', [ 'label' => esc_html__( 'Line color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'separator' => 'before', 'selectors' => [ $box => '--rfb-it-ink: {{VALUE}};' ] ] );
		$this->add_control( 'amount_color', [ 'label' => esc_html__( 'Amount color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $box => '--rfb-it-amount: {{VALUE}};' ] ] );
		$this->add_control( 'answer_color', [ 'label' => esc_html__( 'Answer color', 'refraction' ), 'description' => esc_html__( 'The answer beside a line\'s text.', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $box => '--rfb-it-answer: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'answer_typography', 'label' => esc_html__( 'Answer', 'refraction' ), 'selector' => $box . ' .rfb-it-answer' ] );
		$this->add_control( 'note_color', [ 'label' => esc_html__( 'Note color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $box => '--rfb-it-note: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'line_typography', 'label' => esc_html__( 'Lines', 'refraction' ), 'selector' => $box . ' .rfb-it-row' ] );
		$this->add_control( 'rule_color', [ 'label' => esc_html__( 'Rule above the subtotal and total', 'refraction' ), 'type' => Controls_Manager::COLOR, 'separator' => 'before', 'selectors' => [ $box => '--rfb-it-rule: {{VALUE}};' ] ] );
		$this->add_control( 'total_color', [ 'label' => esc_html__( 'Total color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ $box . ' .rfb-it-total' => 'color: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'total_typography', 'label' => esc_html__( 'Total', 'refraction' ), 'selector' => $box . ' .rfb-it-total' ] );
		$this->end_controls_section();
	}

	/**
	 * The lines as the script reads them.
	 *
	 * @return array<int,array<string,mixed>>
	 */
	private function lines(): array {
		$out = [];

		foreach ( (array) $this->get_settings_for_display( 'lines' ) as $row ) {
			if ( ! is_array( $row ) || count( $out ) >= 40 ) {
				continue;
			}

			$source = in_array( $row['source'] ?? '', self::SOURCES, true ) ? $row['source'] : 'choices';
			$number = static function ( $value ): float {
				return is_numeric( $value ) ? (float) $value : 0.0;
			};

			// Text shown or hidden (0.157.0): a switch that is off saves ''; a line saved before has no value (shown).
			$hide = in_array( $row['show_text'] ?? 'yes', [ '', 'no' ], true );

			$out[] = [
				'id' => sanitize_key( (string) ( $row['_id'] ?? '' ) ),
				'source' => $source,
				'field' => 'fee' === $source ? '' : Schema::key( (string) ( $row['field'] ?? '' ) ),
				'split' => 'one' === ( $row['split'] ?? '' ) ? 'one' : 'each',
				'label' => $hide ? '' : sanitize_text_field( (string) ( $row['label'] ?? '' ) ),
				'hide_text' => $hide,
				'rule' => 'yes' === ( $row['line_above'] ?? '' ),
				'note' => sanitize_text_field( (string) ( $row['note'] ?? '' ) ),
				'answer' => in_array( $row['answer'] ?? '', [ 'answer', 'times' ], true ) && ( 'number' === $source || ( 'choices' === $source && 'one' === ( $row['split'] ?? '' ) ) ) ? $row['answer'] : '',
				'answer_words' => sanitize_text_field( (string) ( $row['answer_words'] ?? '' ) ),
				'rate' => $number( $row['rate'] ?? 0 ),
				'amount' => $number( $row['amount'] ?? 0 ),
				'bold' => 'yes' === ( $row['bold'] ?? '' ),
				'always' => 'yes' === ( $row['always'] ?? '' ),
				'show_empty' => 'yes' === ( $row['show_empty'] ?? '' ),
			];
		}

		return $out;
	}

	protected function render() {
		$s = $this->get_settings_for_display();
		$document = Form_Document::current() ?? Plugin::$instance->documents->get( (int) get_the_ID() );
		$cfg = Money::config( $document instanceof Form_Document ? (array) ( $document->form_settings()['settings'] ?? [] ) : [] );
		$title = 'yes' === ( $s['show_title'] ?? 'yes' ) ? trim( (string) ( $s['title'] ?? '' ) ) : '';
		$config = [
			'lines' => $this->lines(),
			'symbol' => $cfg['currency_symbol'],
			'after' => 'after' === $cfg['currency_position'],
			'money' => Money::js( $cfg ),
			'subtotal' => 'yes' === ( $s['show_subtotal'] ?? '' ) ? sanitize_text_field( (string) ( $s['subtotal_label'] ?? '' ) ) : null,
			'total' => 'yes' === ( $s['show_total'] ?? 'yes' ) ? sanitize_text_field( (string) ( $s['total_label'] ?? '' ) ) : null,
		];

		Shortcodes::enqueue();

		// The rows are drawn by the form's script (applyItemization), on the site and in the editor's preview.
		echo '<div class="rfb-itemization" data-rfb-cur data-rfb-itemization="' . esc_attr( (string) wp_json_encode( $config ) ) . '" data-rfb-empty="' . esc_attr( (string) ( $s['empty'] ?? '' ) ) . '">';
		echo '' !== $title ? '<div class="rfb-it-title">' . esc_html( $title ) . '</div>' : '';
		echo '<dl class="rfb-it-list" role="group" aria-live="polite"><div class="rfb-it-empty">' . esc_html( (string) ( $s['empty'] ?? '' ) ) . '</div></dl></div>';
	}
}

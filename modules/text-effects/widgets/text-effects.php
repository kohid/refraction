<?php
namespace Refraction\Modules\TextEffects\Widgets;

use Refraction\Controls_Manager;
use Refraction\Core\Kits\Documents\Tabs\Global_Colors;
use Refraction\Group_Control_Typography;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Modules\ProWidgets\Module as ProWidgets;
use Refraction\Modules\TextEffects\Classes\Effects;
use Refraction\Modules\TextEffects\Module;
use Refraction\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Text Effects: the core Heading (part `hd`, all of its settings) whose title goes on with the living words. The
 * server prints them as plain text, so search engines, screen readers and a page without scripts read the whole
 * heading; the handler splits and moves them. Edit Mode asks the server too (no content_template()), then the handler
 * plays the effect at once.
 */
class Text_Effects extends Widget_Base {

	public function get_name() {
		return 'refraction-text-effects';
	}

	public function get_title() {
		return esc_html__( 'Text Effects', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-animation-text';
	}

	public function get_categories() {
		return [ ProWidgets::CATEGORY ];
	}

	public function get_keywords() {
		return [ 'text', 'effect', 'animation', 'heading', 'typography', 'kinetic', 'underline', 'circle', 'typing', 'magnetic', 'scroll', 'hover', 'copy', 'letters' ];
	}

	public function get_style_depends(): array {
		return array_merge( [ Module::STYLE ], Part_Controls::style_depends( 'heading' ) );
	}

	public function get_script_depends() {
		return [ 'refraction-anime' ];
	}

	protected function register_controls() {
		$this->start_controls_section( 'section_effect', [ 'label' => esc_html__( 'Effect', 'refraction' ) ] );

		$this->add_control( 'effect', [
			'label' => esc_html__( 'Effect', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'label_block' => true,
			'default' => 'circle-it',
			'options' => array_merge( ...array_column( Effects::groups(), 'options' ) ),
			'groups' => Effects::groups(),
			'frontend_available' => true,
		] );

		$this->add_control( 'text', [
			'label' => esc_html__( 'Moving Text', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'default' => esc_html__( 'alive', 'refraction' ),
			'dynamic' => [ 'active' => true ],
			'description' => esc_html__( 'One to three words work best. Focus and Reflow need two or more.', 'refraction' ),
		] );

		$this->add_control( 'words', [
			'label' => esc_html__( 'More Words', 'refraction' ),
			'type' => Controls_Manager::TEXTAREA,
			'rows' => 3,
			'default' => esc_html__( 'bright', 'refraction' ) . "\n" . esc_html__( 'clear', 'refraction' ),
			'description' => esc_html__( 'One per line, shown after the Moving Text. Edits writes only the first.', 'refraction' ),
			'frontend_available' => true,
			'condition' => [ 'effect' => Effects::WORDS ],
		] );

		$this->add_control( 'find_text', [
			'label' => esc_html__( 'Part To Select', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'description' => esc_html__( 'Letters of the Moving Text. Empty: its second half.', 'refraction' ),
			'frontend_available' => true,
			'condition' => [ 'effect' => 'find' ],
		] );

		$this->add_control( 'copy_text', [
			'label' => esc_html__( 'Text To Copy', 'refraction' ),
			'type' => Controls_Manager::TEXTAREA,
			'rows' => 2,
			'description' => esc_html__( 'What a press copies, such as a promo code or an address. Empty: the Moving Text.', 'refraction' ),
			'dynamic' => [ 'active' => true ],
			'frontend_available' => true,
			'condition' => [ 'effect' => 'copied' ],
		] );

		$this->add_control( 'copied_text', [
			'label' => esc_html__( 'After Copying', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Copied', 'refraction' ),
			'frontend_available' => true,
			'condition' => [ 'effect' => 'copied' ],
		] );

		$this->add_control( 'text_after', [
			'label' => esc_html__( 'Text After', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'dynamic' => [ 'active' => true ],
			'description' => esc_html__( 'Punctuation joins without a space.', 'refraction' ),
		] );

		$this->end_controls_section();

		Part_Controls::add( $this, 'heading', 'hd', [
			'section_title' => [ 'label' => esc_html__( 'Heading', 'refraction' ) ],
			'section_rf_hl' => [ 'label' => esc_html__( 'Heading: Highlight Words', 'refraction' ) ],
		], [
			'defaults' => [ 'title' => esc_html__( 'Make your words feel', 'refraction' ) ],
			'labels' => [ 'title' => esc_html__( 'Text Before', 'refraction' ) ],
		] );

		$this->register_play_controls();
		$this->register_effect_style();

		Part_Controls::add( $this, 'heading', 'hd', [
			'section_title_style' => [ 'label' => esc_html__( 'Heading', 'refraction' ) ],
			'section_rf_pill' => [ 'label' => esc_html__( 'Heading: Pill Label', 'refraction' ) ],
			'section_rf_dual_style' => [ 'label' => esc_html__( 'Heading: Highlighted Text', 'refraction' ) ],
		] );
	}

	private function register_play_controls(): void {
		$timed = [ 'effect!' => array_merge( Effects::POINTER, Effects::NOT_TIMED ) ];

		$this->start_controls_section( 'section_play', [ 'label' => esc_html__( 'Playing', 'refraction' ), 'condition' => [ 'effect!' => 'scroll-fill' ] ] );

		$this->add_control( 'play', [
			'label' => esc_html__( 'Plays', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'loop',
			'options' => [
				'loop' => esc_html__( 'Again and again', 'refraction' ),
				'view' => esc_html__( 'Once, when it comes into view', 'refraction' ),
				'hover' => esc_html__( 'When pointed at or tapped', 'refraction' ),
			],
			'frontend_available' => true,
			'condition' => $timed,
		] );

		$this->add_control( 'pause', [
			'label' => esc_html__( 'Rest Between (seconds)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'default' => 1.5,
			'min' => 0,
			'max' => 30,
			'step' => 0.1,
			'frontend_available' => true,
			'condition' => $timed + [ 'play' => 'loop' ],
		] );

		$this->add_control( 'speed', [
			'label' => esc_html__( 'Speed', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%' ],
			'range' => [ '%' => [ 'min' => 25, 'max' => 300, 'step' => 5 ] ],
			'default' => [ 'unit' => '%', 'size' => 100 ],
			'frontend_available' => true,
		] );

		$this->add_control( 'auto_pointer', [
			'label' => esc_html__( 'Moves By Itself Too', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'While nobody points at it, so phones show the effect as well.', 'refraction' ),
			'frontend_available' => true,
			'condition' => [ 'effect' => Effects::POINTER ],
		] );

		$this->add_control( 'show_pointer', [
			'label' => esc_html__( 'Show A Small Pointer', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'frontend_available' => true,
			'condition' => [ 'effect' => Effects::POINTER, 'auto_pointer' => 'yes' ],
		] );

		$this->add_control( 'strength', [
			'label' => esc_html__( 'Strength', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%' ],
			'range' => [ '%' => [ 'min' => 20, 'max' => 200, 'step' => 5 ] ],
			'default' => [ 'unit' => '%', 'size' => 100 ],
			'frontend_available' => true,
			'condition' => [ 'effect' => [ 'dock', 'magnetic', 'repel', 'ripple', 'voice', 'width-wave', 'lean', 'slices', 'resize' ] ],
		] );

		$this->end_controls_section();
	}

	private function register_effect_style(): void {
		$this->start_controls_section( 'section_effect_style', [ 'label' => esc_html__( 'Moving Text', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );

		$this->add_control( 'live_color', [
			'label' => esc_html__( 'Text Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Empty: the heading\'s.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}} .rf-tfx.rf-tfx' => 'color: {{VALUE}};' ],
		] );

		$this->add_control( 'accent', [
			'label' => esc_html__( 'Effect Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'global' => [ 'default' => Global_Colors::COLOR_ACCENT ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-tfx-accent: {{VALUE}};' ],
		] );

		$this->add_control( 'on_accent', [
			'label' => esc_html__( 'Text On The Effect Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Empty: black or white, whichever reads better.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}}' => '--rf-tfx-on-set: {{VALUE}};' ],
			'condition' => [ 'effect' => Effects::FILLED ],
		] );

		$this->add_group_control( Group_Control_Typography::get_type(), [
			'name' => 'live_typography',
			'selector' => '{{WRAPPER}} .rf-tfx.rf-tfx',
		] );

		$this->add_responsive_control( 'line_width', [
			'label' => esc_html__( 'Line Thickness', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 1, 'max' => 16 ], 'em' => [ 'min' => 0.02, 'max' => 0.3, 'step' => 0.01 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-tfx-line-set: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'effect' => Effects::LINES ],
		] );

		$this->add_responsive_control( 'corners', [
			'label' => esc_html__( 'Rounded Corners', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ], 'em' => [ 'min' => 0, 'max' => 2, 'step' => 0.05 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-tfx-radius-set: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'effect' => [ 'to-tag', 'tab-slide', 'copied', 'hover-fill', 'find', 'reflow', 'skeleton' ] ],
		] );

		$this->add_control( 'dim', [
			'label' => esc_html__( 'Strength Of The Faded Text', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0.05, 'max' => 0.9, 'step' => 0.05 ] ],
			'default' => [ 'size' => 0.25 ],
			'frontend_available' => true,
			'condition' => [ 'effect' => [ 'word-wheel', 'scroll-fill', 'find', 'focus', 'edits' ] ],
		] );

		$this->end_controls_section();
	}

	protected function render() {
		$settings = $this->get_settings_for_display();
		$effect = in_array( $settings['effect'], Effects::names(), true ) ? $settings['effect'] : 'circle-it';
		$text = trim( wp_strip_all_tags( (string) $settings['text'] ) );
		$before = trim( (string) ( $settings['hd_title'] ?? '' ) );
		$after = trim( wp_strip_all_tags( (string) $settings['text_after'] ) );
		$title = $before;

		if ( '' !== $text ) {
			$tag = 'copied' === $effect ? 'button type="button"' : 'span';
			$title .= ( '' === $before ? '' : ' ' ) . sprintf( '<%1$s class="rf-tfx rf-tfx--%2$s">%3$s</%4$s>', $tag, esc_attr( $effect ), esc_html( $text ), strtok( $tag, ' ' ) );
		}

		if ( '' !== $after ) {
			$title .= ( '' === $title || preg_match( '/^[.,!?;:)\]}…%’”\'"»。！？]/u', $after ) ? '' : ' ' ) . esc_html( $after );
		}

		// A button cannot stand in a link: a press copies.
		$override = [ 'title' => $title ] + ( 'copied' === $effect ? [ 'link' => [ 'url' => '' ] ] : [] );

		Part_Render::print( $this, 'heading', 'hd', $settings, $override, [ 'refraction-widget-heading' ] );
	}

	public function render_markdown(): string {
		$settings = $this->get_settings_for_display();
		$level = (int) substr( (string) ( $settings['hd_header_size'] ?? 'h2' ), 1 );

		return str_repeat( '#', $level > 0 && $level < 7 ? $level : 2 ) . ' ' . trim( wp_strip_all_tags( implode( ' ', [ $settings['hd_title'] ?? '', $settings['text'], $settings['text_after'] ] ) ) );
	}
}

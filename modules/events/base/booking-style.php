<?php
namespace Refraction\Modules\Events\Base;

use Refraction\Controls_Manager;
use Refraction\Includes\Widgets\Parts\Part_Style;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Style > Booking form (0.204.0) of the widgets that show an event's booking form (Classes\Bookings::form()): the look
 * of Tickets, the form's box, its labels, boxes, notes and its Send button. Shared by Event Details and Event Button.
 */
trait Booking_Style {

	/** @param array $condition When the widget shows the form. */
	protected function register_booking_style( array $condition = [] ): void {
		$condition = $condition ? [ 'condition' => $condition ] : [];
		$form = '{{WRAPPER}} .rfe-book__form.rfe-book__form';
		$range = static fn( int $min, int $max ): array => [ 'px' => [ 'min' => $min, 'max' => $max ] ];

		$this->start_controls_section( 'section_style_booking', [ 'label' => esc_html__( 'Booking form', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] + $condition );
		$this->add_control( 'book_open', [
			'label' => esc_html__( 'Keep it open while editing', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Only here in the editor. On the site the form opens from its button.', 'refraction' ),
			'default' => '',
		] );
		$this->add_responsive_control( 'book_form_width', [
			'label' => esc_html__( 'Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => $range( 240, 720 ),
			'selectors' => [ $form => 'width: min({{SIZE}}px, 90vw);' ],
		] );
		$this->add_responsive_control( 'book_form_gap', [
			'label' => esc_html__( 'Space between rows', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => $range( 0, 40 ),
			'selectors' => [ $form => 'gap: {{SIZE}}px;' ],
		] );
		Part_Style::add( $this, 'book_form', $form, [ 'background', 'border', 'corners', 'shadow', 'padding' ] );
		Part_Style::add( $this, 'book_label', "{$form} .rfe-book__row label", [ 'font', 'color' ], [ 'heading' => esc_html__( 'Labels', 'refraction' ) ] );
		Part_Style::add( $this, 'book_note', "{$form} .rfe-book__note, {$form} .rfe-book__amount, {$form} .rfe-book__amount strong, {$form} .rfe-book__instructions", [ 'font', 'color' ], [ 'heading' => esc_html__( 'Notes and amount', 'refraction' ) ] );
		$this->end_controls_section();

		$this->start_controls_section( 'section_style_booking_boxes', [ 'label' => esc_html__( 'Booking form: boxes', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] + $condition );
		Part_Style::add( $this, 'book_input', "{$form} .rfe-book__row input", [ 'font', 'color', 'background', 'border', 'corners', 'padding' ], [ 'hover' => true ] );
		$this->add_control( 'book_input_focus', [
			'label' => esc_html__( 'Border color while typing', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ "{$form} .rfe-book__row input:focus" => 'border-color: {{VALUE}}; outline-color: {{VALUE}};' ],
		] );
		$this->end_controls_section();

		$this->start_controls_section( 'section_style_booking_tickets', [ 'label' => esc_html__( 'Booking form: number of tickets', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] + $condition );
		$this->add_control( 'tickets_look', [
			'label' => esc_html__( 'Minus and plus buttons', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'None', 'refraction' ),
				'joined' => esc_html__( 'In the box', 'refraction' ),
				'split' => esc_html__( 'Separate buttons', 'refraction' ),
				'round' => esc_html__( 'Round buttons', 'refraction' ),
				'pill' => esc_html__( 'Rounded pill', 'refraction' ),
				'line' => esc_html__( 'Line under the number', 'refraction' ),
			],
			'prefix_class' => 'rfe-tickets-',
		] );
		$on = [ 'tickets_look!' => '' ];
		$this->add_responsive_control( 'tickets_width', [
			'label' => esc_html__( 'Widest', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%' ],
			'range' => $range( 110, 600 ),
			'selectors' => [ "{$form} .rfe-book__count" => 'max-width: {{SIZE}}{{UNIT}};' ],
			'condition' => $on,
		] );
		$this->add_responsive_control( 'tickets_size', [
			'label' => esc_html__( 'Button size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => $range( 28, 80 ),
			'selectors' => [ "{$form} .rfe-book__count" => '--rfe-count-w: {{SIZE}}px;' ],
			'condition' => $on,
		] );
		$this->add_responsive_control( 'tickets_gap', [
			'label' => esc_html__( 'Space to the number', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => $range( 0, 60 ),
			'selectors' => [ "{$form} .rfe-book__count" => 'gap: {{SIZE}}px;' ],
			'condition' => [ 'tickets_look' => [ 'split', 'round', 'pill', 'line' ] ],
		] );
		Part_Style::add( $this, 'tickets_btn', "{$form} .rfe-book__count button.rfe-book__step", [ 'color', 'background', 'border', 'corners' ], [ 'hover' => true, 'condition' => $on ] );
		Part_Style::add( $this, 'tickets_box', "{$form} .rfe-book__count", [ 'background', 'border', 'corners', 'padding' ], [ 'heading' => esc_html__( 'Box around them', 'refraction' ), 'condition' => $on ] );
		$this->end_controls_section();

		$this->start_controls_section( 'section_style_booking_send', [ 'label' => esc_html__( 'Booking form: send button', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] + $condition );
		Part_Style::add( $this, 'book_send', "{$form} button.rfe-book__submit", Part_Style::ALL, [ 'hover' => true ] );
		$this->end_controls_section();
	}

	/** The booking form open, when the person editing asked for it. */
	protected function booking_in_editor( string $html, array $settings ): string {
		return 'yes' === ( $settings['book_open'] ?? '' ) && Plugin::$instance->editor->is_edit_mode() ? str_replace( '<details class="rfe-book__details">', '<details class="rfe-book__details" open>', $html ) : $html;
	}
}

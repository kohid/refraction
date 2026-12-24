<?php
namespace Refraction\Includes\Widgets\Parts;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Typography;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The style settings of a small part of a widget that is no widget of its own (an arrow, a dot, a badge, a row): the
 * same settings, words and order everywhere. Each writes plain CSS to the part, so it shows in Edit Mode at once and
 * changes nothing until somebody sets it.
 *
 * Buttons, headings, texts and boxes are core widgets: those use Part_Controls.
 */
class Part_Style {

	/** What can be styled, in the order the panel shows it. */
	const ALL = [ 'font', 'color', 'background', 'border', 'corners', 'shadow', 'padding' ];

	/**
	 * Adds the settings `<prefix>_typography`, `_color`, `_background`, `_border`, `_corners`, `_shadow`, `_padding`
	 * (and `_hover_color`, `_hover_background`, `_hover_border_color`) to the open section.
	 *
	 * @param \Refraction\Controls_Stack $el       The widget.
	 * @param string                     $prefix   Setting prefix.
	 * @param string                     $selector The part, with {{WRAPPER}}.
	 * @param string[]                   $what     Which of ALL.
	 * @param array                      $options  `heading` (string: words above the settings), `hover` (bool: the colors
	 *                                             again on hover), `hover_selector`, `condition` (for each setting),
	 *                                             `clip` (bool: corners also cut what is inside).
	 */
	public static function add( $el, string $prefix, string $selector, array $what = self::ALL, array $options = [] ): void {
		$condition = empty( $options['condition'] ) ? [] : [ 'condition' => $options['condition'] ];
		$has = array_fill_keys( $what, true );
		$colors = array_intersect( [ 'color', 'background', 'border' ], $what );
		$hover = ! empty( $options['hover'] ) && $colors;

		if ( ! empty( $options['heading'] ) ) {
			$el->add_control( $prefix . '_part_heading', [
				'label' => $options['heading'],
				'type' => Controls_Manager::HEADING,
				'separator' => 'before',
				'classes' => 'rf-panel-category',
			] + $condition );
		}

		if ( isset( $has['font'] ) ) {
			$el->add_group_control( Group_Control_Typography::get_type(), [ 'name' => $prefix . '_typography', 'selector' => $selector ] + $condition );
		}

		if ( $hover ) {
			$el->start_controls_tabs( $prefix . '_part_tabs', $condition );
			$el->start_controls_tab( $prefix . '_part_normal', [ 'label' => esc_html__( 'Normal', 'refraction' ) ] + $condition );
		}

		self::colors( $el, $prefix, $selector, $has, $condition );

		if ( isset( $has['border'] ) ) {
			$el->add_group_control( Group_Control_Border::get_type(), [ 'name' => $prefix . '_border', 'selector' => $selector ] + $condition );
		}

		if ( $hover ) {
			$over = $options['hover_selector'] ?? implode( ', ', array_map( static fn( $one ) => trim( $one ) . ':hover', explode( ',', $selector ) ) );
			$el->end_controls_tab();
			$el->start_controls_tab( $prefix . '_part_hover', [ 'label' => esc_html__( 'Hover', 'refraction' ) ] + $condition );
			self::colors( $el, $prefix . '_hover', $over, $has, $condition );

			if ( isset( $has['border'] ) ) {
				$el->add_control( $prefix . '_hover_border_color', [
					'label' => esc_html__( 'Border Color', 'refraction' ),
					'type' => Controls_Manager::COLOR,
					'selectors' => [ $over => 'border-color: {{VALUE}};' ],
				] + $condition );
			}

			$el->end_controls_tab();
			$el->end_controls_tabs();
		}

		foreach ( [
			'corners' => [ esc_html__( 'Border Radius', 'refraction' ), 'border-radius', [ 'px', '%', 'em', 'rem' ] ],
			'padding' => [ esc_html__( 'Padding', 'refraction' ), 'padding', [ 'px', '%', 'em', 'rem' ] ],
		] as $key => [ $label, $property, $units ] ) {
			if ( 'padding' === $key && isset( $has['shadow'] ) ) {
				$el->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => $prefix . '_shadow', 'selector' => $selector ] + $condition );
			}

			if ( isset( $has[ $key ] ) ) {
				$el->add_responsive_control( $prefix . '_' . $key, [
					'label' => $label,
					'type' => Controls_Manager::DIMENSIONS,
					'size_units' => $units,
					'selectors' => [ $selector => $property . ': {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' . ( 'corners' === $key && ! empty( $options['clip'] ) ? ' overflow: hidden;' : '' ) ],
				] + $condition );
			}
		}
	}

	private static function colors( $el, string $prefix, string $selector, array $has, array $condition ): void {
		foreach ( [
			'color' => [ esc_html__( 'Text Color', 'refraction' ), 'color: {{VALUE}};' ],
			// A gradient the widget draws by itself gives way to the chosen color.
			'background' => [ esc_html__( 'Background Color', 'refraction' ), 'background-color: {{VALUE}}; background-image: none;' ],
		] as $key => [ $label, $css ] ) {
			if ( isset( $has[ $key ] ) ) {
				$el->add_control( $prefix . '_' . $key, [
					'label' => $label,
					'type' => Controls_Manager::COLOR,
					'selectors' => [ $selector => $css ],
				] + $condition );
			}
		}
	}
}

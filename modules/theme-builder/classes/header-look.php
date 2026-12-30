<?php
namespace Refraction\Modules\ThemeBuilder\Classes;

use Refraction\Controls_Manager;
use Refraction\Controls_Stack;
use Refraction\Group_Control_Background;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * One state of a header (at the top of the page, or when scrolled): the same settings for the header itself
 * (Header Settings > Header Style) and for a container in it (Style > On Scroll).
 */
class Header_Look {

	/** @param bool $row For a container: it spaces itself with CSS variables, and its ::before is its overlay. */
	public static function add( Controls_Stack $stack, string $name, string $selector, bool $row = false ): void {
		$stack->add_group_control( Group_Control_Background::get_type(), [
			'name' => $name,
			'types' => [ 'classic', 'gradient' ],
			'selector' => $selector,
		] + ( $row ? [ 'exclude' => [ 'image' ] ] : [] ) );

		$layer = $selector . ( $row ? '::after' : '::before' );

		$stack->add_control( $name . '_blur', [
			'label' => esc_html__( 'Blur Behind', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ],
			'description' => esc_html__( 'Frosted glass: give the background a see-through color.', 'refraction' ),
			// On a layer of its own: on the header itself it would trap an opened phone menu inside the header.
			// Under a container's own background, so its corners stay clean; the header holds the layer.
			'selectors' => ( $row ? [] : [ $selector => 'position: relative; z-index: var(--rf-header-z, 99);' ] ) + [
				$layer => 'content: ""; position: absolute; inset: 0; z-index: -1; border-radius: inherit; -webkit-backdrop-filter: blur({{SIZE}}px); backdrop-filter: blur({{SIZE}}px); pointer-events: none;',
			],
		] );

		$ink = ' :is(.refraction-nav-menu:not(.is-open) .refraction-nav-menu__list > .refraction-nav-menu__item > :is(.refraction-nav-menu__link, .refraction-nav-menu__subtoggle), .refraction-nav-menu__toggle, .refraction-mm:not(.is-menu-open) .refraction-mm__item:not(.is-open) > .refraction-mm__link, .refraction-mm:not(.is-menu-open) .refraction-mm__toggle, .refraction-heading-title, .refraction-theme-text, .refraction-theme-logo--text, .refraction-text-editor, .refraction-icon-list-text, .refraction-icon-list-icon, .refraction-icon)';

		// The same weight for the header and for one row of it: a row's own selector would beat every hover color.
		$hover = ( $row ? ':where(' . $selector . ')' : $selector ) . ' ' . str_repeat( '.refraction-element', $row ? 4 : ( 0 === strpos( $selector, '.' ) ? 2 : 3 ) );

		$stack->add_control( $name . '_ink', [
			'label' => esc_html__( 'Text, Menu And Icon Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'In place of the colors set in the widgets. Buttons, submenus and an opened phone menu keep theirs.', 'refraction' ),
			'selectors' => [
				$selector . $ink . ':not(:hover)' => 'color: {{VALUE}} !important;',
				// Pointed at: stronger than a widget's own color, weaker than its hover color.
				$hover . preg_replace( '/^ :is/', ' :where', $ink ) . ':hover' => 'color: {{VALUE}};',
				$selector . ' :is(.refraction-icon, .refraction-icon-list-icon) svg' => 'fill: {{VALUE}} !important;',
			],
		] );

		$stack->add_group_control( Group_Control_Border::get_type(), [
			'name' => $name . '_border',
			'selector' => $selector,
			'separator' => 'before',
		] );

		$stack->add_responsive_control( $name . '_corners', [
			'label' => esc_html__( 'Border Radius', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%', 'em', 'custom' ],
			'selectors' => [ $selector => ( $row ? '--' : '' ) . 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );

		$stack->add_group_control( Group_Control_Box_Shadow::get_type(), [
			'name' => $name . '_shadow',
			'selector' => $selector,
		] );

		$stack->add_responsive_control( $name . '_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%', 'em', 'custom' ],
			'separator' => 'before',
			'selectors' => [
				$selector => $row
					? '--padding-top: {{TOP}}{{UNIT}}; --padding-right: {{RIGHT}}{{UNIT}}; --padding-bottom: {{BOTTOM}}{{UNIT}}; --padding-left: {{LEFT}}{{UNIT}};'
					: 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
			],
		] );

		if ( $row ) {
			$stack->add_responsive_control( $name . '_height', [
				'label' => esc_html__( 'Min Height', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'vh', 'custom' ],
				'range' => [ 'px' => [ 'min' => 0, 'max' => 300 ] ],
				'selectors' => [ $selector => '--min-height: {{SIZE}}{{UNIT}};' ],
			] );
			return;
		}

		$stack->add_responsive_control( $name . '_side', [
			'label' => esc_html__( 'Space At The Sides', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%', 'vw', 'custom' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 400 ] ],
			'description' => esc_html__( 'With an offset from the top and rounded corners: a floating bar.', 'refraction' ),
			'selectors' => [ $selector => 'margin-inline: {{SIZE}}{{UNIT}};' ],
		] );
	}
}

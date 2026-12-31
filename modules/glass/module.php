<?php
namespace Refraction\Modules\Glass;

use Refraction\Controls_Manager;
use Refraction\Core\Base\Module as BaseModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Glass for every container: what is behind it shows through, blurred, under a tint. Style > Glass.
 *
 * The look is CSS only (`.rf-glass` in assets/dev/scss/frontend/_container.scss): this module gives it its values.
 * It is drawn on a layer of its own, because a `backdrop-filter` on the container itself would trap a fixed phone
 * menu inside it. See docs/refraction/widget-features.md.
 */
class Module extends BaseModule {

	public function get_name() {
		return 'glass';
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/element/container/section_background/after_section_end', [ $this, 'register_controls' ], 6 );
	}

	public function register_controls( $element ) {
		$on = [ 'rf_glass' => 'yes' ];

		$element->start_controls_section( 'section_rf_glass', [
			'label' => esc_html__( 'Glass', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
		] );

		$element->add_control( 'rf_glass', [
			'label' => esc_html__( 'Glass', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'return_value' => 'yes',
			'prefix_class' => 'rf-glass-',
			'description' => esc_html__( 'What is behind the container shows through, blurred. Takes the place of its background color. Best on a menu bar or on controls over a picture; text to read is better on a plain color.', 'refraction' ),
		] );

		$element->add_control( 'rf_glass_tint', [
			'label' => esc_html__( 'Tint', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'default' => 'rgba(255,255,255,0.72)',
			'description' => esc_html__( 'A see-through color. The less see-through, the easier the words are to read.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}}' => '--rf-glass-tint: {{VALUE}};' ],
			'condition' => $on,
		] );

		$element->add_control( 'rf_glass_blur', [
			'label' => esc_html__( 'Blur', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ],
			'default' => [ 'unit' => 'px', 'size' => 18 ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-glass-blur: {{SIZE}}px;' ],
			'condition' => $on,
		] );

		$element->add_control( 'rf_glass_vivid', [
			'label' => esc_html__( 'Color Behind', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%' ],
			'range' => [ '%' => [ 'min' => 0, 'max' => 250 ] ],
			'default' => [ 'unit' => '%', 'size' => 150 ],
			'description' => esc_html__( '100% leaves the colors behind as they are; more makes them stronger.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}}' => '--rf-glass-vivid: {{SIZE}}%;' ],
			'condition' => $on,
		] );

		$element->add_control( 'rf_glass_edge', [
			'label' => esc_html__( 'Light Edge', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'default' => 'rgba(255,255,255,0.45)',
			'selectors' => [ '{{WRAPPER}}' => '--rf-glass-edge: {{VALUE}};' ],
			'condition' => $on,
		] );

		$element->add_control( 'rf_glass_solid', [
			'label' => esc_html__( 'Solid Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'alpha' => false,
			'default' => '#FFFFFF',
			'description' => esc_html__( 'For visitors who ask their device for less transparency, and for browsers without the effect. Choose one close to the tint.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}}' => '--rf-glass-solid: {{VALUE}};' ],
			'condition' => $on,
		] );

		$element->end_controls_section();
	}
}

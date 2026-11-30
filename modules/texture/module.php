<?php
namespace Refraction\Modules\Texture;

use Refraction\Controls_Manager;
use Refraction\Core\Base\Module as BaseModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Texture (0.152.0-foundation.8): Style > Texture on a main container (one at the top of the page, not one inside
 * another): lined, grid or dotted paper (the Pin Board's paper) drawn between the container's background and its
 * content, in a color, spacing, line width and opacity of its own. More textures are added to TEXTURES.
 *
 * Main container only (docs/refraction/settings-tabs.md, "Main and inner containers"): the section is hidden on inner
 * containers (`hide_in_inner`) and the CSS draws it only on `.e-con.e-parent`, so an inner container never shows a
 * texture, not even one pasted onto it, and does not inherit its parent's.
 */
class Module extends BaseModule {

	const STYLE = 'refraction-texture';

	public function get_name() {
		return 'texture';
	}

	/** The textures, by name (a class rf-texture-<name> on the container). */
	public static function textures(): array {
		return [
			'' => esc_html__( 'None', 'refraction' ),
			'lined' => esc_html__( 'Lined paper', 'refraction' ),
			'grid' => esc_html__( 'Grid paper', 'refraction' ),
			'dots' => esc_html__( 'Dotted paper', 'refraction' ),
		];
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/element/container/section_background_overlay/after_section_end', [ $this, 'register_controls' ] );
		add_action( 'refraction/frontend/after_register_styles', [ $this, 'register_styles' ] );
		add_action( 'refraction/preview/enqueue_styles', [ $this, 'enqueue_for_preview' ] );
		add_action( 'refraction/frontend/container/before_render', [ $this, 'maybe_enqueue' ] );
	}

	public function register_styles() {
		wp_register_style( self::STYLE, $this->get_css_assets_url( 'widget-texture', null, true, true ), [], REFRACTION_VERSION );
	}

	public function enqueue_for_preview() {
		$this->register_styles();
		wp_enqueue_style( self::STYLE );
	}

	/** @param \Refraction\Element_Base $element */
	public function maybe_enqueue( $element ) {
		if ( ! $element->get_data( 'isInner' ) && '' !== (string) ( $element->get_settings( 'rf_texture' ) ?? '' ) ) {
			$this->register_styles();
			wp_enqueue_style( self::STYLE );
		}
	}

	/** @param \Refraction\Controls_Stack $element */
	public function register_controls( $element ) {
		$on = [ 'rf_texture!' => '' ];
		// Main containers only: hidden in the panel of an inner container.
		$main = [ 'hide_in_inner' => true ];

		$element->start_controls_section( 'section_rf_texture', $main + [
			'label' => esc_html__( 'Texture', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
		] );

		$element->add_control( 'rf_texture', $main + [
			'label' => esc_html__( 'Texture', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => self::textures(),
			'prefix_class' => 'rf-texture-',
			'description' => esc_html__( 'Drawn over the background, under the content. Main containers only: one inside another has none.', 'refraction' ),
		] );

		$element->add_control( 'rf_texture_color', $main + [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'default' => '#E4E4E7',
			'selectors' => [ '{{WRAPPER}}' => '--rf-texture-color: {{VALUE}};' ],
			'condition' => $on,
		] );

		$element->add_responsive_control( 'rf_texture_gap', $main + [
			'label' => esc_html__( 'Spacing', 'refraction' ) . ' (px)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 6, 'max' => 160 ] ],
			'default' => [ 'unit' => 'px', 'size' => 34 ],
			'mobile_default' => [ 'unit' => 'px', 'size' => 26 ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-texture-gap: {{SIZE}}px;' ],
			'condition' => $on,
		] );

		$element->add_control( 'rf_texture_line', $main + [
			'label' => esc_html__( 'Line width', 'refraction' ) . ' (px)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 6, 'step' => 0.5 ] ],
			'default' => [ 'size' => 1 ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-texture-line: {{SIZE}}px;' ],
			'condition' => $on,
		] );

		$element->add_control( 'rf_texture_opacity', $main + [
			'label' => esc_html__( 'Opacity', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0.05, 'max' => 1, 'step' => 0.05 ] ],
			'default' => [ 'size' => 1 ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-texture-opacity: {{SIZE}};' ],
			'condition' => $on,
		] );

		$element->end_controls_section();
	}
}

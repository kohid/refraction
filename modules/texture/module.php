<?php
namespace Refraction\Modules\Texture;

use Refraction\Controls_Manager;
use Refraction\Core\Base\Module as BaseModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Texture (0.152.0-foundation.8): Style > Texture on a main container (one at the top of the page, not one inside
 * another): papers (the Pin Board's lined, grid and dotted) and patterns (honeycomb, waves, bricks...), under the
 * content (over the background) or over it, in a color, spacing, line width and opacity of its own, fading from a
 * point over a reach (0.152.0-foundation.9). More textures: add to textures() and to frontend.scss.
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
			'honeycomb' => esc_html__( 'Honeycomb', 'refraction' ),
			'diagonal' => esc_html__( 'Diagonal lines', 'refraction' ),
			'crosshatch' => esc_html__( 'Crosshatch', 'refraction' ),
			'waves' => esc_html__( 'Waves', 'refraction' ),
			'zigzag' => esc_html__( 'Zigzag', 'refraction' ),
			'triangles' => esc_html__( 'Triangles', 'refraction' ),
			'diamonds' => esc_html__( 'Diamonds', 'refraction' ),
			'plus' => esc_html__( 'Plus signs', 'refraction' ),
			'rings' => esc_html__( 'Rings', 'refraction' ),
			'bricks' => esc_html__( 'Bricks', 'refraction' ),
			'checker' => esc_html__( 'Checkerboard', 'refraction' ),
		];
	}

	/** The textures drawn with CSS lines (Line width applies to them; the others are patterns). */
	const LINED = [ 'lined', 'grid', 'dots' ];

	/** No fade: a mask that keeps all of it ("none" as a mask layer would hide it all). */
	const FULL = 'linear-gradient(#000 0 0)';

	/**
	 * Where the fade starts (its fullest point): [ label, CSS ]. The CSS sets the three masks of the place: the
	 * automatic one (round from the middle and the corners, straight from the edges), a straight one and a round one;
	 * Fade shape picks between them (rf_texture_fade_shape), see frontend.scss.
	 */
	public static function fades(): array {
		$reach = 'var(--rf-tx-reach, 70%)';
		$radial = static function ( string $at ) use ( $reach ): string {
			return 'radial-gradient(circle farthest-corner at ' . $at . ', #000 0, transparent ' . $reach . ')';
		};
		$linear = static function ( string $to ) use ( $reach ): string {
			return 'linear-gradient(' . $to . ', #000 0, transparent ' . $reach . ')';
		};
		// From a line through the middle (or through a custom place), fading both ways.
		$band = static function ( string $at ) use ( $reach ): string {
			return 'linear-gradient(to bottom, transparent calc(' . $at . ' - ' . $reach . ' / 2), #000 ' . $at . ', transparent calc(' . $at . ' + ' . $reach . ' / 2))';
		};
		$place = static function ( string $auto, string $lin, string $rad ): string {
			return '--rf-tx-off: initial; --rf-tx-mask: ' . $auto . '; --rf-tx-lin: ' . $lin . '; --rf-tx-rad: ' . $rad . ';';
		};
		$edge = static function ( string $to, string $at ) use ( $linear, $radial, $place ): string {
			return $place( $linear( $to ), $linear( $to ), $radial( $at ) );
		};
		$corner = static function ( string $to, string $at ) use ( $linear, $radial, $place ): string {
			return $place( $radial( $at ), $linear( $to ), $radial( $at ) );
		};
		$custom = 'var(--rf-tx-fx, 50%) var(--rf-tx-fy, 50%)';

		return [
			'' => [ esc_html__( 'Default (no fade)', 'refraction' ), '--rf-tx-off: ' . self::FULL . ';' ],
			'center center' => [ esc_html__( 'Center Center', 'refraction' ), $place( $radial( '50% 50%' ), $band( '50%' ), $radial( '50% 50%' ) ) ],
			'center left' => [ esc_html__( 'Center Left', 'refraction' ), $edge( 'to right', '0 50%' ) ],
			'center right' => [ esc_html__( 'Center Right', 'refraction' ), $edge( 'to left', '100% 50%' ) ],
			'top center' => [ esc_html__( 'Top Center', 'refraction' ), $edge( 'to bottom', '50% 0' ) ],
			'top left' => [ esc_html__( 'Top Left', 'refraction' ), $corner( 'to bottom right', '0 0' ) ],
			'top right' => [ esc_html__( 'Top Right', 'refraction' ), $corner( 'to bottom left', '100% 0' ) ],
			'bottom center' => [ esc_html__( 'Bottom Center', 'refraction' ), $edge( 'to top', '50% 100%' ) ],
			'bottom left' => [ esc_html__( 'Bottom Left', 'refraction' ), $corner( 'to top right', '0 100%' ) ],
			'bottom right' => [ esc_html__( 'Bottom Right', 'refraction' ), $corner( 'to top left', '100% 100%' ) ],
			'custom' => [ esc_html__( 'Custom', 'refraction' ), $place( $radial( $custom ), $band( 'var(--rf-tx-fy, 50%)' ), $radial( $custom ) ) ],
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
			'description' => esc_html__( 'Main containers only: one inside another has none.', 'refraction' ),
		] );

		$element->add_control( 'rf_texture_place', $main + [
			'label' => esc_html__( 'Placement', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'under',
			'options' => [
				'behind' => esc_html__( 'Under the background picture', 'refraction' ),
				'under' => esc_html__( 'Under the content (over the background)', 'refraction' ),
				'over' => esc_html__( 'Over the content', 'refraction' ),
			],
			'selectors_dictionary' => [ 'behind' => '-2', 'under' => '-1', 'over' => '3' ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-tx-z: {{VALUE}};' ],
			'prefix_class' => 'rf-tx-place-',
			'description' => esc_html__( 'Under the background picture: between the background color and the picture, so the texture shows only where the picture is see-through (a cut-out). It uses the Background Overlay\'s layer, so the container shows no overlay then. Over the content it lies across pictures and text too; links and buttons under it still work.', 'refraction' ),
			'condition' => $on,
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
			'condition' => [ 'rf_texture' => self::LINED ],
		] );

		$element->add_control( 'rf_texture_opacity', $main + [
			'label' => esc_html__( 'Opacity', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0.05, 'max' => 1, 'step' => 0.05 ] ],
			'default' => [ 'size' => 1 ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-texture-opacity: {{SIZE}};' ],
			'condition' => $on,
		] );

		$fades = self::fades();

		$element->add_control( 'rf_texture_fade', $main + [
			'label' => esc_html__( 'Fade From', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => array_map( static function ( $fade ) {
				return $fade[0];
			}, $fades ),
			'selectors_dictionary' => array_map( static function ( $fade ) {
				return $fade[1];
			}, $fades ),
			'selectors' => [ '{{WRAPPER}}' => '{{VALUE}}' ],
			'description' => esc_html__( 'The texture is fullest here and fades out across the Fade Reach.', 'refraction' ),
			'separator' => 'before',
			'condition' => $on,
		] );

		$element->add_control( 'rf_texture_fade_shape', $main + [
			'label' => esc_html__( 'Fade shape', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Auto (round from the middle and corners, straight from the edges)', 'refraction' ),
				'linear' => esc_html__( 'Linear', 'refraction' ),
				'radial' => esc_html__( 'Radial', 'refraction' ),
			],
			'selectors_dictionary' => [ 'linear' => 'var(--rf-tx-lin)', 'radial' => 'var(--rf-tx-rad)' ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-tx-pick: {{VALUE}};' ],
			'description' => esc_html__( 'Linear fades in straight lines (from the middle: a band across); Radial in circles around the place.', 'refraction' ),
			'condition' => $on + [ 'rf_texture_fade!' => '' ],
		] );

		foreach ( [ 'x' => esc_html__( 'Fade From: across', 'refraction' ), 'y' => esc_html__( 'Fade From: down', 'refraction' ) ] as $axis => $label ) {
			$element->add_responsive_control( 'rf_texture_fade_' . $axis, $main + [
				'label' => $label . ' (%)',
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 0, 'max' => 100 ] ],
				'default' => [ 'size' => 50 ],
				'selectors' => [ '{{WRAPPER}}' => '--rf-tx-f' . $axis . ': {{SIZE}}%;' ],
				'condition' => $on + [ 'rf_texture_fade' => 'custom' ],
			] );
		}

		$element->add_responsive_control( 'rf_texture_reach', $main + [
			'label' => esc_html__( 'Fade Reach', 'refraction' ) . ' (%)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 5, 'max' => 150 ] ],
			'default' => [ 'size' => 70 ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-tx-reach: {{SIZE}}%;' ],
			'description' => esc_html__( 'How far the fade goes before the texture is gone, across the container.', 'refraction' ),
			'condition' => $on + [ 'rf_texture_fade!' => '' ],
		] );

		$element->end_controls_section();
	}
}

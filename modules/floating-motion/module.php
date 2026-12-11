<?php
namespace Refraction\Modules\FloatingMotion;

use Refraction\Controls_Manager;
use Refraction\Core\Base\Module as BaseModule;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Floating (0.178.0): Style > Floating on every widget and container. The element floats gently (up and down, side to
 * side, a figure of eight, small circles, breathing or rocking), always, while the pointer is on it (a tap on touch
 * screens), while it is active (the open tab, the current slide or page, a chosen option) or once clicked or tapped
 * (again to stop). It eases in and out of the float; nothing floats for visitors who ask for less motion.
 *
 * The settings are frontend_available (data-settings on the site); assets/js/floating-motion.js reads them there, and
 * in the editor's preview from the element's live settings, so a change shows at once. The float is written to CSS
 * variables that end up in the element's `translate`, `rotate` and `scale`, so its own Transform (and a reveal) still
 * apply, and Scrolling Effects add theirs to it.
 */
class Module extends BaseModule {

	const SCRIPT = 'refraction-floating-motion';

	public function get_name() {
		return 'floating-motion';
	}

	public function __construct() {
		parent::__construct();

		foreach ( [ 'common', 'container' ] as $stack ) {
			add_action( "refraction/element/{$stack}/section_effects/after_section_end", [ $this, 'register_controls' ] );
		}

		add_action( 'refraction/frontend/after_register_scripts', [ $this, 'register_assets' ] );
		add_action( 'refraction/preview/enqueue_scripts', [ $this, 'enqueue_for_preview' ] );
		add_action( 'refraction/frontend/before_render', [ $this, 'maybe_enqueue' ] );
	}

	/** The motions, by what they look like. */
	public static function motions(): array {
		return [
			'' => esc_html__( 'None', 'refraction' ),
			'bob' => esc_html__( 'Up and down', 'refraction' ),
			'sway' => esc_html__( 'Side to side', 'refraction' ),
			'drift' => esc_html__( 'Figure of eight', 'refraction' ),
			'orbit' => esc_html__( 'Small circles', 'refraction' ),
			'breathe' => esc_html__( 'Breathe (grows and shrinks a little)', 'refraction' ),
			'rock' => esc_html__( 'Rock (turns back and forth)', 'refraction' ),
		];
	}

	/** When it floats. */
	public static function states(): array {
		return [
			'always' => esc_html__( 'Always', 'refraction' ),
			'hover' => esc_html__( 'While the pointer is on it (a tap on touch screens)', 'refraction' ),
			'active' => esc_html__( 'While it is active (open tab, current slide or page, chosen option)', 'refraction' ),
			'selected' => esc_html__( 'Once clicked or tapped (again to stop)', 'refraction' ),
		];
	}

	/** @param \Refraction\Controls_Stack $element */
	public function register_controls( $element ) {
		$moves = array_values( array_diff( array_keys( self::motions() ), [ '', 'breathe', 'rock' ] ) );
		// Read by the script only: nothing to draw again.
		$js = [ 'frontend_available' => true, 'render_type' => 'none' ];

		$element->start_controls_section( 'section_rf_float', [
			'label' => esc_html__( 'Floating', 'refraction' ),
			// With the element's looks, after the Hover animation.
			'tab' => Controls_Manager::TAB_STYLE,
		] );
		$element->add_control( 'rf_float_assets', [
			'type' => Controls_Manager::HIDDEN,
			'assets' => [
				'scripts' => [
					[
						'name' => self::SCRIPT,
						'conditions' => [ 'terms' => [ [ 'name' => 'rf_float', 'operator' => 'in', 'value' => array_values( array_filter( array_keys( self::motions() ) ) ) ] ] ],
					],
				],
			],
		] );
		$element->add_control( 'rf_float', $js + [
			'label' => esc_html__( 'Float', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => self::motions(),
			'description' => esc_html__( 'A gentle, endless motion. It plays in the editor too; visitors who ask for less motion see it still.', 'refraction' ),
		] );
		$on = [ 'rf_float!' => '' ];
		$element->add_control( 'rf_float_when', $js + [
			'label' => esc_html__( 'Floats', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'always',
			'options' => self::states(),
			'condition' => $on,
		] );
		$element->add_control( 'rf_float_distance', $js + [
			'label' => esc_html__( 'Distance (px)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 60 ] ],
			'default' => [ 'unit' => 'px', 'size' => 10 ],
			'condition' => [ 'rf_float' => $moves ],
		] );
		$element->add_control( 'rf_float_grow', $js + [
			'label' => esc_html__( 'Grows by (%)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 25, 'step' => 0.5 ] ],
			'default' => [ 'unit' => 'px', 'size' => 4 ],
			'condition' => [ 'rf_float' => 'breathe' ],
		] );
		$element->add_control( 'rf_float_tilt', $js + [
			'label' => esc_html__( 'Rock (deg)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 20, 'step' => 0.5 ] ],
			'default' => [ 'unit' => 'px', 'size' => 0 ],
			'description' => esc_html__( 'A turn back and forth while floating. 0: none (Rock turns 4° then).', 'refraction' ),
			'condition' => [ 'rf_float!' => [ '', 'breathe' ] ],
		] );
		$element->add_control( 'rf_float_duration', $js + [
			'label' => esc_html__( 'Time for one float (s)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0.5, 'max' => 20, 'step' => 0.5 ] ],
			'default' => [ 'unit' => 'px', 'size' => 4 ],
			'condition' => $on,
		] );
		$element->add_control( 'rf_float_out_of_step', $js + [
			'label' => esc_html__( 'Out of step with the others', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Floating elements next to each other start at different points of their float, so they never move together.', 'refraction' ),
			'condition' => $on,
		] );
		$element->end_controls_section();
	}

	public function register_assets() {
		if ( wp_script_is( self::SCRIPT, 'registered' ) ) {
			return;
		}

		$min = Utils::is_script_debug() ? '' : '.min';
		wp_register_script( self::SCRIPT, REFRACTION_ASSETS_URL . 'js/floating-motion-frontend' . $min . '.js', [ 'refraction-anime' ], REFRACTION_VERSION, true );
	}

	/** The editor's preview always has it, so a newly chosen float shows at once. */
	public function enqueue_for_preview() {
		$this->register_assets();
		wp_enqueue_script( self::SCRIPT );
	}

	/** On the site, only on pages where an element floats. */
	public function maybe_enqueue( $element ) {
		$motion = (string) ( $element->get_settings( 'rf_float' ) ?? '' );

		if ( '' !== $motion && isset( self::motions()[ $motion ] ) ) {
			$this->register_assets();
			wp_enqueue_script( self::SCRIPT );
		}
	}
}

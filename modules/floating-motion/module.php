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

	/** The main container's Edge (0.180.0), responsive: rf_float_edge, rf_float_edge_tablet, ... */
	const EDGE = 'rf_float_edge';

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
		add_action( 'refraction/frontend/container/before_render', [ $this, 'edge_attribute' ] );
		add_action( 'refraction/editor/after_enqueue_scripts', [ $this, 'editor_assets' ] );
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
						// 0.181.0: also for an Absolute element, which its main container's Edge keeps inside.
						'conditions' => [
							'relation' => 'or',
							'terms' => [
								[ 'name' => 'rf_float', 'operator' => 'in', 'value' => array_values( array_filter( array_keys( self::motions() ) ) ) ],
								[ 'name' => self::position_key( $element ), 'operator' => '===', 'value' => 'absolute' ],
							],
						],
					],
				],
			],
		] );
		$element->add_control( 'rf_float', $js + [
			// Not "Motion": Floating Container's own item float and Deco Blob already use that label.
			'label' => esc_html__( 'Floating Motion', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => self::motions(),
			'description' => esc_html__( 'Plays in the editor too. Visitors who ask for less motion see it still.', 'refraction' ),
		] );
		$on = [ 'rf_float!' => '' ];
		$element->add_control( 'rf_float_when', $js + [
			'label' => esc_html__( 'When It Floats', 'refraction' ),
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
			'label' => esc_html__( 'Grows By (%)', 'refraction' ),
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
			'description' => esc_html__( 'A little turn back and forth while floating. 0: none (Rock turns 4° then).', 'refraction' ),
			'condition' => [ 'rf_float!' => [ '', 'breathe' ] ],
		] );
		$element->add_control( 'rf_float_duration', $js + [
			'label' => esc_html__( 'Time For One Float (s)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0.5, 'max' => 20, 'step' => 0.5 ] ],
			'default' => [ 'unit' => 'px', 'size' => 4 ],
			'condition' => $on,
		] );
		$element->add_control( 'rf_float_out_of_step', $js + [
			'label' => esc_html__( 'Out Of Step', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Each element at a different point of its float, so they never move together.', 'refraction' ),
			'condition' => $on,
		] );
		// 0.180.0: the rest of the Floating Container's set.
		$element->add_control( 'rf_float_own_speed', $js + [
			'label' => esc_html__( 'Each At Its Own Speed', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Each float takes a little more or less time than the others.', 'refraction' ),
			'condition' => $on,
		] );
		$element->add_control( 'rf_float_pause_hover', $js + [
			'label' => esc_html__( 'Stop Floating Under The Mouse', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'It holds still while pointed at, so its links are easy to click.', 'refraction' ),
			'condition' => [ 'rf_float!' => '', 'rf_float_when' => [ 'always', 'active' ] ],
		] );

		if ( 'container' === $element->get_name() ) {
			$this->register_edge_control( $element );
		}

		$element->end_controls_section();
	}

	/**
	 * 0.180.0: a main (outermost) container keeps what floats inside it this far inside its edges. Shown on main
	 * containers only (the editor hides it on inner ones, see editor_assets()). 20px on each side to start, 0 at least.
	 *
	 * @param \Refraction\Controls_Stack $element The container.
	 */
	private function register_edge_control( $element ) {
		$element->add_control( self::EDGE . '_heading', [
			'label' => esc_html__( 'Keep Inside This Container', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
		] );
		// 0.184.0: None to start (nothing kept inside), and per screen size (a screen size left empty takes the next
		// larger one's choice). Before, there was one choice for every screen size and it started at All sides ('').
		$element->add_responsive_control( self::EDGE . '_sides', [
			'label' => esc_html__( 'Limit On', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'none',
			'render_type' => 'none',
			'options' => [
				'none' => esc_html__( 'None', 'refraction' ),
				'all' => esc_html__( 'All sides', 'refraction' ),
				'left' => esc_html__( 'Left only', 'refraction' ),
				'top' => esc_html__( 'Top only', 'refraction' ),
				'right' => esc_html__( 'Right only', 'refraction' ),
				'bottom' => esc_html__( 'Bottom only', 'refraction' ),
			],
		] );
		$element->add_responsive_control( self::EDGE, [
			'label' => esc_html__( 'Edge', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px' ],
			'render_type' => 'none',
			'default' => self::edge_default(),
			'description' => esc_html__( 'With Limit On set, widgets set to Position: Absolute (Advanced tab) and floating widgets inside this container stay this far inside its edges, so none is lost off screen. Dragging one stops here too. 0 at least.', 'refraction' ),
		] );
	}

	/**
	 * The Position setting's name: `position` on a container, `_position` on a widget (Advanced tab).
	 *
	 * @param \Refraction\Controls_Stack $element The element.
	 */
	private static function position_key( $element ): string {
		return 'container' === $element->get_name() ? 'position' : '_position';
	}

	/** The Edge to start with: 20px on each side. */
	public static function edge_default(): array {
		return [ 'unit' => 'px', 'top' => '20', 'right' => '20', 'bottom' => '20', 'left' => '20', 'isLinked' => true ];
	}

	/**
	 * Site: a main container whose Edge was changed carries it (every screen size) in data-rf-fl-edge, for the script;
	 * one left at 20px on every side carries nothing (the script's own default).
	 *
	 * @param \Refraction\Controls_Stack $element The container.
	 */
	public function edge_attribute( $element ) {
		if ( $element->get_data( 'isInner' ) ) {
			return;
		}

		$raw = $element->get_data( 'settings' );
		$edge = [];

		// Limit On per screen size (0.184.0): '' for the desktop, '_tablet', '_mobile', ... A desktop with no choice is
		// None. With None on every screen size nothing is written, and the script keeps nothing inside.
		$sides = [];

		foreach ( (array) $raw as $key => $value ) {
			if ( 0 === strpos( $key, self::EDGE . '_sides' ) && in_array( $value, [ 'none', 'all', 'left', 'top', 'right', 'bottom' ], true ) ) {
				$sides[ substr( $key, strlen( self::EDGE . '_sides' ) ) ] = $value;
			}
		}

		if ( ! array_diff( $sides, [ 'none' ] ) ) {
			return;
		}

		foreach ( (array) $raw as $key => $value ) {
			if ( 0 !== strpos( $key, self::EDGE ) || ! is_array( $value ) ) {
				continue;
			}

			$px = [];

			foreach ( [ 'top', 'right', 'bottom', 'left' ] as $side ) {
				$px[] = isset( $value[ $side ] ) && '' !== $value[ $side ] && is_numeric( $value[ $side ] ) ? max( 0.0, (float) $value[ $side ] ) : null;
			}

			if ( self::EDGE === $key && [ 20.0, 20.0, 20.0, 20.0 ] === $px ) {
				continue;
			}

			// 0 is a value too (array_filter() would drop it).
			if ( in_array( true, array_map( 'is_float', $px ), true ) ) {
				$edge[ substr( $key, strlen( self::EDGE ) ) ] = $px;
			}
		}

		$edge['sides'] = $sides;
		$element->add_render_attribute( '_wrapper', 'data-rf-fl-edge', wp_json_encode( $edge ) );
	}

	/** Editor: the Edge shows on main containers only (an inner container's panel hides it). */
	public function editor_assets() {
		$css = '.rf-fl-inner-con [class*="refraction-control-' . self::EDGE . '"]{display:none!important}';
		wp_add_inline_script( 'refraction-editor', "window.addEventListener('refraction/init',function(){var st=document.createElement('style');st.textContent=" . wp_json_encode( $css ) . ";document.head.appendChild(st);refraction.hooks.addAction('panel/open_editor/container',function(panel,model){var el=document.getElementById('refraction-panel');if(el){el.classList.toggle('rf-fl-inner-con',!!model.get('isInner'));}});});" );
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

		if ( ( '' !== $motion && isset( self::motions()[ $motion ] ) ) || 'absolute' === $element->get_settings( self::position_key( $element ) ) ) {
			$this->register_assets();
			wp_enqueue_script( self::SCRIPT );
		}
	}
}

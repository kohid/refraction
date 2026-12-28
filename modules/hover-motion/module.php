<?php
namespace Refraction\Modules\HoverMotion;

use Refraction\Controls_Manager;
use Refraction\Core\Base\Module as BaseModule;
use Refraction\Modules\HoverMotion\Classes\Hover_Parts;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Hover Motion (0.151.0): Advanced > Hover animation on every widget and container. When the pointer comes onto the
 * element, its main part (or the part chosen: the button, icons, pictures, title, or the whole element) plays an
 * animation made with animejs: lift, pop, press, tilt toward the pointer, wobble, jelly, shake, swing, tada,
 * heartbeat, spin, flip, or pulse and float while the pointer stays. A tap plays it on touch screens. Nothing plays
 * for visitors who ask for less motion.
 *
 * The settings are frontend_available (data-settings on the site); assets/js/hover-motion.js reads them there, and in
 * the editor's preview from the element's live settings, so a change shows on the next hover and plays once at once.
 */
class Module extends BaseModule {

	const SCRIPT = 'refraction-hover-motion';

	/** The settings of Hover_Parts start with this. */
	const PART = 'rfh_';

	public function get_name() {
		return 'hover-motion';
	}

	public function __construct() {
		parent::__construct();

		foreach ( [ 'common', 'container' ] as $stack ) {
			add_action( "refraction/element/{$stack}/section_effects/after_section_end", [ $this, 'register_controls' ] );
		}

		add_action( 'refraction/frontend/after_register_scripts', [ $this, 'register_assets' ] );
		add_action( 'refraction/preview/enqueue_scripts', [ $this, 'enqueue_for_preview' ] );
		add_action( 'refraction/frontend/before_render', [ $this, 'maybe_enqueue' ] );

		// The buttons a widget draws by itself (0.214.0).
		add_action( 'refraction/element/before_section_end', [ $this, 'add_part_settings' ], 10, 2 );

		// One list per part (0.152.0-foundation.7): a button's (or an icon's, a picture's...) hover setting offers the
		// animejs animations next to the classic CSS effects, so a part has one hover choice, not two.
		add_filter( 'refraction/controls/hover_animations/additional_animations', [ $this, 'add_part_animations' ] );
	}

	/** The animejs animations in every part's hover list, as `rf-<effect>` (the class refraction-animation-rf-<effect>). */
	public function add_part_animations( $animations ) {
		foreach ( self::effects() as $effect => $label ) {
			if ( '' !== $effect ) {
				/* translators: %s: An animation's name ("Lift: rises a little"). */
				$animations[ 'rf-' . $effect ] = sprintf( esc_html__( '%s (smooth)', 'refraction' ), $label );
			}
		}

		return $animations;
	}

	/**
	 * A Hover Animation for each button on the list. It writes a CSS variable to the button, so a change shows in Edit
	 * Mode without drawing the widget again.
	 *
	 * @param \Refraction\Controls_Stack $element The widget; $section the id of the section about to end.
	 */
	public function add_part_settings( $element, $section ): void {
		$parts = Hover_Parts::of( $element->get_name() )[ $section ] ?? [];

		if ( ! $parts ) {
			return;
		}

		$condition = array_intersect_key( (array) $element->get_controls( $section ), [ 'condition' => 1, 'conditions' => 1 ] );

		foreach ( $parts as $id => [ $label, $selectors ] ) {
			$selector = implode( ', ', array_map( static fn( $one ) => '{{WRAPPER}} ' . trim( $one ), explode( ',', $selectors ) ) );

			$element->add_control( self::PART . $id . '_hover_animation', [
				'label' => $label,
				'type' => Controls_Manager::HOVER_ANIMATION,
				// Not only a style: on the site the page also loads the effect's own CSS file.
				'control_type' => 'content',
				'selectors' => [ $selector => '--rf-hover-fx: {{VALUE}};' ],
			] + $condition );
		}
	}

	/** Whether an element's parts need the script: one of the animejs animations (a hover setting holding `rf-...`), or any on a button of Hover_Parts. */
	private static function part_uses_motion( array $settings ): bool {
		foreach ( $settings as $key => $value ) {
			if ( is_string( $value ) && '' !== $value && false !== strpos( (string) $key, 'hover_animation' ) && ( 0 === strpos( $value, 'rf-' ) || 0 === strpos( (string) $key, self::PART ) ) ) {
				return true;
			}
		}

		return false;
	}

	/** The effects, by what they feel like. */
	public static function effects(): array {
		return [
			'' => esc_html__( 'None', 'refraction' ),
			'lift' => esc_html__( 'Lift: rises a little', 'refraction' ),
			'pop' => esc_html__( 'Pop: grows with a bounce', 'refraction' ),
			'press' => esc_html__( 'Press: sinks in', 'refraction' ),
			'tilt' => esc_html__( 'Tilt toward the pointer', 'refraction' ),
			'wobble' => esc_html__( 'Wobble', 'refraction' ),
			'jelly' => esc_html__( 'Jelly: squash and stretch', 'refraction' ),
			'shake' => esc_html__( 'Shake', 'refraction' ),
			'swing' => esc_html__( 'Swing from the top', 'refraction' ),
			'tada' => esc_html__( 'Tada', 'refraction' ),
			'heartbeat' => esc_html__( 'Heartbeat', 'refraction' ),
			'spin' => esc_html__( 'Spin: one turn', 'refraction' ),
			'flip' => esc_html__( 'Flip: turns over', 'refraction' ),
			'pulse' => esc_html__( 'Pulse while the pointer stays', 'refraction' ),
			'float' => esc_html__( 'Float while the pointer stays', 'refraction' ),
		];
	}

	/** @param \Refraction\Controls_Stack $element */
	public function register_controls( $element ) {
		$on = [ 'rf_hover_fx!' => '' ];

		$element->start_controls_section( 'section_rf_hover_motion', [
			'label' => esc_html__( 'Hover animation', 'refraction' ),
			// With the element's looks, after the Reveal animation (0.152.0).
			'tab' => Controls_Manager::TAB_STYLE,
		] );
		$element->add_control( 'rf_hover_fx', [
			'label' => esc_html__( 'Animation', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => self::effects(),
			'frontend_available' => true,
			// Nothing to draw again: the script reads the setting on the next hover (and plays it once in the editor).
			'render_type' => 'none',
			'description' => esc_html__( 'Plays when the pointer comes onto it (a tap on touch screens). Hover it in the preview to see it.', 'refraction' ),
		] );
		$element->add_control( 'rf_hover_target', [
			'label' => esc_html__( 'What moves', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'auto',
			'options' => [
				'auto' => esc_html__( 'Auto: its button, icon or picture', 'refraction' ),
				'self' => esc_html__( 'The whole element', 'refraction' ),
				'button' => esc_html__( 'Its button', 'refraction' ),
				'icon' => esc_html__( 'Its icons', 'refraction' ),
				'image' => esc_html__( 'Its pictures', 'refraction' ),
				'title' => esc_html__( 'Its title', 'refraction' ),
			],
			'frontend_available' => true,
			// Nothing to draw again: the script reads the setting on the next hover (and plays it once in the editor).
			'render_type' => 'none',
			'condition' => $on,
		] );
		$element->add_control( 'rf_hover_strength', [
			'label' => esc_html__( 'Strength', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0.25, 'max' => 2, 'step' => 0.05 ] ],
			'default' => [ 'unit' => 'px', 'size' => 1 ],
			'frontend_available' => true,
			// Nothing to draw again: the script reads the setting on the next hover (and plays it once in the editor).
			'render_type' => 'none',
			'condition' => $on,
		] );
		$element->add_control( 'rf_hover_feel', [
			'label' => esc_html__( 'Feel', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'spring',
			'options' => [
				'spring' => esc_html__( 'Springy', 'refraction' ),
				'smooth' => esc_html__( 'Smooth', 'refraction' ),
				'snappy' => esc_html__( 'Snappy', 'refraction' ),
				'elastic' => esc_html__( 'Elastic', 'refraction' ),
			],
			'frontend_available' => true,
			// Nothing to draw again: the script reads the setting on the next hover (and plays it once in the editor).
			'render_type' => 'none',
			'condition' => [ 'rf_hover_fx' => [ 'lift', 'pop', 'press', 'tilt' ] ],
			'description' => esc_html__( 'How it moves and comes back.', 'refraction' ),
		] );
		$element->add_control( 'rf_hover_duration', [
			'label' => esc_html__( 'Duration (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 150,
			'max' => 4000,
			'step' => 50,
			'default' => 700,
			'frontend_available' => true,
			// Nothing to draw again: the script reads the setting on the next hover (and plays it once in the editor).
			'render_type' => 'none',
			'condition' => $on,
		] );
		$element->add_control( 'rf_hover_stagger', [
			'label' => esc_html__( 'Delay between parts (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 600,
			'step' => 10,
			'default' => 60,
			'frontend_available' => true,
			// Nothing to draw again: the script reads the setting on the next hover (and plays it once in the editor).
			'render_type' => 'none',
			'condition' => [ 'rf_hover_fx!' => '', 'rf_hover_target' => [ 'auto', 'icon', 'image' ] ],
			'description' => esc_html__( 'When several icons or pictures move (an icon list, a gallery), each starts a little after the one before.', 'refraction' ),
		] );
		$element->end_controls_section();
	}

	public function register_assets() {
		if ( wp_script_is( self::SCRIPT, 'registered' ) ) {
			return;
		}

		$min = Utils::is_script_debug() ? '' : '.min';
		wp_register_script( self::SCRIPT, REFRACTION_ASSETS_URL . 'js/hover-motion-frontend' . $min . '.js', [ 'refraction-anime' ], REFRACTION_VERSION, true );
	}

	/** The editor's preview always has it, so a newly chosen animation plays at once. */
	public function enqueue_for_preview() {
		$this->register_assets();
		wp_enqueue_script( self::SCRIPT );
	}

	/** On the site, only on pages where an element uses it. */
	public function maybe_enqueue( $element ) {
		$effect = (string) ( $element->get_settings( 'rf_hover_fx' ) ?? '' );

		if ( ( '' !== $effect && isset( self::effects()[ $effect ] ) ) || self::part_uses_motion( (array) $element->get_settings() ) ) {
			$this->register_assets();
			wp_enqueue_script( self::SCRIPT );
		}
	}
}

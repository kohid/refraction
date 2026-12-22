<?php
namespace Refraction\Modules\AnimatedButton\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Typography;
use Refraction\Icons_Manager;
use Refraction\Modules\ProWidgets\Module as ProWidgets;
use Refraction\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Animated Button (0.162.0): one button, 22 designs.
 *
 * Markup: div.rf-ab (alignment) > span.rf-ab__wrap > a|button.rf-ab__btn.rf-ab--<design> > the design's parts.
 * Every size is in em, so the font size scales the whole button. Colors, corners, padding and speed are CSS
 * variables (--ab-*) that the Style tab writes; empty, each design keeps its own. Hover looks are in
 * assets/scss/frontend.scss (on screens with a mouse, and on .is-on: a tap on a touch screen, keyboard focus, or
 * "Show the hover look" in Edit Mode). What a click plays (Paper plane, Icon cycle) is the handler's, with animejs.
 * Edit Mode draws the widget on the server, so a design chosen in the panel shows at once.
 */
class Animated_Button extends Widget_Base {

	/** design => [ label, has an icon ] */
	const DESIGNS = [
		'soft-fill' => [ 'Soft fill', false ],
		'angled' => [ 'Angled frame', false ],
		'icon-cycle' => [ 'Icon cycle', true ],
		'bloom' => [ 'Color bloom', false ],
		'invert-sweep' => [ 'Invert sweep', true ],
		'nebula' => [ 'Nebula glow', true ],
		'arrow-reveal' => [ 'Arrow reveal', false ],
		'slide-fill' => [ 'Slide fill', false ],
		'pill-grow' => [ 'Growing pill', true ],
		'glow-orb' => [ 'Glow orb', false ],
		'gradient-border' => [ 'Running border', false ],
		'circle-arrow' => [ 'Circle arrow', true ],
		'rainbow' => [ 'Rainbow text', false ],
		'gradient-glow' => [ 'Gradient glow', false ],
		'plane' => [ 'Paper plane', true ],
		'shine' => [ 'Shine', true ],
		'gradient-ring' => [ 'Gradient ring', true ],
		'stack-shadow' => [ 'Stacked shadow', false ],
		'space' => [ 'Space', false ],
		'gold' => [ 'Gold shimmer', false ],
		'outline-wipe' => [ 'Outline wipe', false ],
		'underline-wipe' => [ 'Underline wipe', true ],
	];

	public function get_name() {
		return 'refraction-animated-button';
	}

	public function get_title() {
		return esc_html__( 'Animated Button', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-button';
	}

	public function get_categories() {
		return [ ProWidgets::CATEGORY ];
	}

	public function get_keywords() {
		return [ 'button', 'animated', 'hover', 'effect', 'link', 'cta', 'glow', 'gradient', 'fill' ];
	}

	public function get_style_depends(): array {
		return [ 'widget-animated-button' ];
	}

	/** The shared animejs, for what a click plays. */
	public function get_script_depends(): array {
		return [ 'refraction-anime' ];
	}

	protected function get_html_wrapper_class() {
		return 'refraction-widget-animated-button';
	}

	/** @return string[] The designs that have an icon. */
	private static function icon_designs(): array {
		return array_keys( array_filter( self::DESIGNS, static fn( $d ) => $d[1] ) );
	}

	/** Designs whose edge is drawn by the design itself (a gradient, a glow or a face): the Border settings leave them. */
	const EDGE_DESIGNS = [ 'nebula', 'gradient-border', 'rainbow', 'gradient-glow', 'plane', 'gradient-ring', 'space', 'outline-wipe', 'underline-wipe' ];

	/**
	 * The button in a control's selector: its class repeated as often as in frontend.scss ($own), where that keeps
	 * themes that style every button away from the designs; the panel's settings stay above the designs.
	 */
	const BTN = '.rf-ab__btn.rf-ab__btn.rf-ab__btn.rf-ab__btn';

	/** What the Steps widget's Back, Next and Submit are, when an Animated Button acts as one (0.163.0). */
	const STEP_ROLES = [ 'back', 'next', 'submit' ];

	/**
	 * The CSS selectors of the hover look, for a control that sets a color or a shadow on hover: on a screen with a
	 * mouse, a tap on a touch screen (.is-on), keyboard focus and "Show the hover look in Edit Mode".
	 *
	 * @param string $part What inside the button, or '' for the button.
	 */
	private static function hover( string $part = '' ): string {
		$btn = '{{WRAPPER}} .rf-ab ' . self::BTN;
		$states = [ $btn . ':hover', $btn . '.is-on', $btn . ':focus-visible', '.refraction-editor-active {{WRAPPER}}.rf-ab-preview-hover-yes .rf-ab ' . self::BTN ];
		$parts = '' === $part ? [ '' ] : array_map( 'trim', explode( ',', $part ) );
		$out = [];

		foreach ( $states as $state ) {
			foreach ( $parts as $p ) {
				$out[] = trim( $state . ' ' . $p );
			}
		}

		return implode( ', ', $out );
	}

	/** The icon's parts (a chosen one, the design's own, the Icon cycle's set), never one inside another. */
	const ICON_PARTS = '.rf-ab__icon:not(.rf-ab__icons *), .rf-ab__icon--own:not(.rf-ab__icons *), .rf-ab__icons';

	/**
	 * Each design's own settings, from its reference: [ id, label, kind, CSS variable, extra ].
	 * Kinds: color, size (em/px slider), time (seconds), angle (degrees), select (extra: options => CSS).
	 * They write CSS variables on .rf-ab; empty, the design keeps its own value (in the description).
	 */
	private static function design_params(): array {
		$colors3 = static fn( string $what ) => [
			/* translators: %s: what the colors are of ("Glow"). */
			[ 'c1', sprintf( esc_html__( '%s color 1', 'refraction' ), $what ), 'color', '--ab-c1' ],
			/* translators: %s: what the colors are of ("Glow"). */
			[ 'c2', sprintf( esc_html__( '%s color 2', 'refraction' ), $what ), 'color', '--ab-c2' ],
			/* translators: %s: what the colors are of ("Glow"). */
			[ 'c3', sprintf( esc_html__( '%s color 3', 'refraction' ), $what ), 'color', '--ab-c3' ],
		];
		$edge = static fn( string $own ) => [ 'edge', esc_html__( 'Edge thickness', 'refraction' ), 'size', '--ab-edge', [ 'own' => $own, 'max' => 12 ] ];
		$show = static fn( string $var ) => [
			'' => [ esc_html__( 'Shown', 'refraction' ), '' ],
			'hide' => [ esc_html__( 'Hidden', 'refraction' ), $var . ': 0;' ],
		];

		return [
			'soft-fill' => [
				[ 'c1', esc_html__( 'Fill color, start', 'refraction' ), 'color', '--ab-c1' ],
				[ 'c2', esc_html__( 'Fill color, end', 'refraction' ), 'color', '--ab-c2' ],
				[ 'from', esc_html__( 'The fill comes from', 'refraction' ), 'select', '', [
					'' => [ esc_html__( 'The left', 'refraction' ), '' ],
					'right' => [ esc_html__( 'The right', 'refraction' ), '--ab-fill-clip: inset(0 0 0 100%); --ab-fill-to: to left;' ],
					'bottom' => [ esc_html__( 'The bottom', 'refraction' ), '--ab-fill-clip: inset(100% 0 0 0); --ab-fill-to: to top;' ],
					'top' => [ esc_html__( 'The top', 'refraction' ), '--ab-fill-clip: inset(0 0 100% 0); --ab-fill-to: to bottom;' ],
				] ],
				[ 'raised', esc_html__( 'Look', 'refraction' ), 'select', '', [
					'' => [ esc_html__( 'Raised (soft shadows)', 'refraction' ), '' ],
					'flat' => [ esc_html__( 'Flat', 'refraction' ), '--ab-soft-shadow: none;' ],
				] ],
			],
			'angled' => [
				[ 'c1', esc_html__( 'Slanted color', 'refraction' ), 'color', '--ab-c1' ],
				[ 'c2', esc_html__( 'Outer frame color', 'refraction' ), 'color', '--ab-c2' ],
				[ 'mark', esc_html__( 'Corner marks on hover', 'refraction' ), 'color', '--ab-mark-h' ],
				[ 'gap', esc_html__( 'Outer frame gap', 'refraction' ), 'size', '--ab-frame-gap', [ 'own' => '0.3em', 'max' => 2 ] ],
				[ 'from', esc_html__( 'The color slides in from', 'refraction' ), 'select', '', [
					'' => [ esc_html__( 'The right', 'refraction' ), '' ],
					'left' => [ esc_html__( 'The left', 'refraction' ), '--ab-slant-from: -100%;' ],
				] ],
			],
			'icon-cycle' => [
				[ 'check', esc_html__( 'Check color (after a click)', 'refraction' ), 'color', '--ab-check' ],
				[ 'cycle', esc_html__( 'Time for the icons to go round', 'refraction' ), 'time', '--ab-cycle', [ 'own' => '2' ] ],
				[ 'lift', esc_html__( 'Rise on hover', 'refraction' ), 'size', '--ab-lift', [ 'own' => '2px', 'max' => 1 ] ],
			],
			'bloom' => array_merge( $colors3( esc_html__( 'Circle', 'refraction' ) ), [
				[ 'gap', esc_html__( 'Time between the circles', 'refraction' ), 'time', '--ab-bloom-gap', [ 'own' => '0.1' ] ],
				[ 'roll', esc_html__( 'The text', 'refraction' ), 'select', '', [
					'' => [ esc_html__( 'Rolls up', 'refraction' ), '' ],
					'still' => [ esc_html__( 'Stays', 'refraction' ), '--ab-roll: 0;' ],
				] ],
			] ),
			'invert-sweep' => [
				[ 'c1', esc_html__( 'Sweep color', 'refraction' ), 'color', '--ab-c1' ],
				[ 'blend', esc_html__( 'The sweep', 'refraction' ), 'select', '', [
					'' => [ esc_html__( 'Turns the colors round', 'refraction' ), '' ],
					'cover' => [ esc_html__( 'Covers with its color', 'refraction' ), '--ab-blend: normal; --ab-sweep-z: 1; --ab-cover-text: var(--ab-text-h, var(--ab-bg, #0f0f0f));' ],
					'soft' => [ esc_html__( 'Softly turns the colors', 'refraction' ), '--ab-blend: exclusion;' ],
				] ],
				[ 'from', esc_html__( 'The sweep comes from', 'refraction' ), 'select', '', [
					'' => [ esc_html__( 'The left', 'refraction' ), '' ],
					'right' => [ esc_html__( 'The right', 'refraction' ), '--ab-sweep-start: 100%; --ab-sweep-move: -100%;' ],
				] ],
			],
			'nebula' => array_merge( $colors3( esc_html__( 'Glow', 'refraction' ) ), [
				$edge( '2px' ),
				[ 'turn', esc_html__( 'Glow turns in', 'refraction' ), 'time', '--ab-turn', [ 'own' => '4' ] ],
				[ 'turn_h', esc_html__( 'Glow turns on hover in', 'refraction' ), 'time', '--ab-turn-h', [ 'own' => '2' ] ],
				[ 'stars', esc_html__( 'Stars', 'refraction' ), 'select', '', $show( '--ab-stars' ) ],
			] ),
			'arrow-reveal' => [
				[ 'mark', esc_html__( 'Mark', 'refraction' ), 'select', '', [
					'' => [ '»', '' ],
					'arrow' => [ '→', '--ab-mark: "\2192";' ],
					'chevron' => [ '›', '--ab-mark: "\203A";' ],
					'heavy' => [ '➜', '--ab-mark: "\279C";' ],
					'plus' => [ '+', '--ab-mark: "+";' ],
					'check' => [ '✓', '--ab-mark: "\2713";' ],
				] ],
				[ 'mark_color', esc_html__( 'Mark color', 'refraction' ), 'color', '--ab-mark-c' ],
				[ 'gap', esc_html__( 'Room for the mark', 'refraction' ), 'size', '--ab-mark-gap', [ 'own' => '0.9em', 'max' => 3 ] ],
			],
			'slide-fill' => [
				[ 'c1', esc_html__( 'Fill color', 'refraction' ), 'color', '--ab-c1' ],
				[ 'squeeze', esc_html__( 'The text', 'refraction' ), 'select', '', [
					'' => [ esc_html__( 'Squeezes a little', 'refraction' ), '' ],
					'still' => [ esc_html__( 'Stays', 'refraction' ), '--ab-squeeze: none;' ],
				] ],
			],
			'pill-grow' => [
				[ 'c1', esc_html__( 'Pill color', 'refraction' ), 'color', '--ab-c1' ],
				[ 'c1_hover', esc_html__( 'Pill color on hover', 'refraction' ), 'color', '--ab-c1-h' ],
				[ 'size', esc_html__( 'Pill size before hover', 'refraction' ), 'size', '--ab-pill', [ 'own' => '2.8em', 'max' => 10 ] ],
			],
			'glow-orb' => array_merge( $colors3( esc_html__( 'Orb', 'refraction' ) ), [
				[ 'size', esc_html__( 'Orb size', 'refraction' ), 'size', '--ab-orb', [ 'own' => '10em', 'max' => 20 ] ],
				[ 'size_h', esc_html__( 'Orb size on hover', 'refraction' ), 'size', '--ab-orb-h', [ 'own' => '8em', 'max' => 20 ] ],
				[ 'blur', esc_html__( 'Orb blur', 'refraction' ), 'size', '--ab-orb-blur', [ 'own' => '1.25em', 'max' => 5 ] ],
				[ 'turn', esc_html__( 'Orb turns in', 'refraction' ), 'time', '--ab-turn', [ 'own' => '3' ] ],
			] ),
			'gradient-border' => array_merge( $colors3( esc_html__( 'Band', 'refraction' ) ), [
				[ 'c4', esc_html__( 'Band color 4', 'refraction' ), 'color', '--ab-c4' ],
				$edge( '0.19em' ),
				[ 'run', esc_html__( 'Band runs round in', 'refraction' ), 'time', '--ab-run', [ 'own' => '0.75' ] ],
				[ 'always', esc_html__( 'The band runs', 'refraction' ), 'select', '', [
					'' => [ esc_html__( 'On hover', 'refraction' ), '' ],
					'always' => [ esc_html__( 'All the time', 'refraction' ), '--ab-run-state: running;' ],
				] ],
			] ),
			'rainbow' => array_merge( $colors3( esc_html__( 'Rainbow', 'refraction' ) ), [
				$edge( '3px' ),
				[ 'blur', esc_html__( 'Edge blur', 'refraction' ), 'size', '--ab-rb-blur', [ 'own' => '10px', 'max' => 2 ] ],
				[ 'text', esc_html__( 'Text', 'refraction' ), 'select', '', [
					'' => [ esc_html__( 'Rainbow', 'refraction' ), '' ],
					'plain' => [ esc_html__( 'The text color', 'refraction' ), '--ab-gtext-bg: none; --ab-gtext-c: currentColor;' ],
				] ],
			] ),
			'gradient-glow' => array_merge( $colors3( esc_html__( 'Gradient', 'refraction' ) ), [
				[ 'angle', esc_html__( 'Gradient angle', 'refraction' ), 'angle', '--ab-angle', [ 'own' => '45deg' ] ],
				$edge( '1px' ),
				[ 'glow', esc_html__( 'Glow size', 'refraction' ), 'size', '--ab-glow', [ 'own' => '20px', 'max' => 4 ] ],
			] ),
			'plane' => [
				[ 'c1', esc_html__( 'Letter wave color', 'refraction' ), 'color', '--ab-c1' ],
				[ 'c2', esc_html__( 'Face color, bottom', 'refraction' ), 'color', '--ab-c2' ],
				[ 'ring', esc_html__( 'Running light on hover', 'refraction' ), 'color', '--ab-ring' ],
			],
			'shine' => [
				[ 'c1', esc_html__( 'Shine color', 'refraction' ), 'color', '--ab-c1' ],
				[ 'width', esc_html__( 'Shine width', 'refraction' ), 'size', '--ab-shine-w', [ 'own' => '6.25em', 'max' => 15 ] ],
				[ 'time', esc_html__( 'Shine crosses in', 'refraction' ), 'time', '--ab-shine-t', [ 'own' => '1.5' ] ],
				[ 'always', esc_html__( 'The shine runs', 'refraction' ), 'select', '', [
					'' => [ esc_html__( 'On hover', 'refraction' ), '' ],
					'always' => [ esc_html__( 'All the time', 'refraction' ), '--ab-shine-anim: rf-ab-shine;' ],
				] ],
			],
			'gradient-ring' => array_merge( $colors3( esc_html__( 'Ring', 'refraction' ) ), [
				[ 'angle', esc_html__( 'Gradient angle', 'refraction' ), 'angle', '--ab-angle', [ 'own' => '90deg' ] ],
				$edge( '2px' ),
			] ),
			'stack-shadow' => [
				[ 'c1', esc_html__( 'Layer 1 color', 'refraction' ), 'color', '--ab-c1' ],
				[ 'c2', esc_html__( 'Layer 2 color', 'refraction' ), 'color', '--ab-c2' ],
				[ 'lift', esc_html__( 'Lift on hover', 'refraction' ), 'size', '--ab-lift', [ 'own' => '0.6em', 'max' => 2 ] ],
			],
			'space' => array_merge( $colors3( esc_html__( 'Edge', 'refraction' ) ), [
				[ 'c4', esc_html__( 'Edge color 4', 'refraction' ), 'color', '--ab-c4' ],
				$edge( '4px' ),
				[ 'stars', esc_html__( 'Stars', 'refraction' ), 'select', '', $show( '--ab-stars' ) ],
				[ 'glow', esc_html__( 'Glow behind the text', 'refraction' ), 'select', '', $show( '--ab-glow-show' ) ],
			] ),
			'gold' => [
				[ 'c1', esc_html__( 'Dark gold', 'refraction' ), 'color', '--ab-c1' ],
				[ 'c2', esc_html__( 'Light gold', 'refraction' ), 'color', '--ab-c2' ],
				$edge( '5% (top and bottom), 1.5% (sides)' ),
				[ 'time', esc_html__( 'Shimmer crosses in', 'refraction' ), 'time', '--ab-shimmer', [ 'own' => '1' ] ],
			],
			'outline-wipe' => [
				[ 'c1', esc_html__( 'Fill color', 'refraction' ), 'color', '--ab-c1' ],
				[ 'stroke', esc_html__( 'Outline thickness', 'refraction' ), 'size', '--ab-stroke', [ 'own' => '1px', 'max' => 0.3 ] ],
				[ 'bar', esc_html__( 'Bar thickness', 'refraction' ), 'size', '--ab-bar', [ 'own' => '0.19em', 'max' => 1 ] ],
				[ 'glow', esc_html__( 'Glow size', 'refraction' ), 'size', '--ab-glow', [ 'own' => '23px', 'max' => 4 ] ],
			],
			'underline-wipe' => [
				[ 'c1', esc_html__( 'Fill color', 'refraction' ), 'color', '--ab-c1' ],
				[ 'line', esc_html__( 'Line color', 'refraction' ), 'color', '--ab-line-c' ],
				[ 'thick', esc_html__( 'Line thickness', 'refraction' ), 'size', '--ab-line', [ 'own' => '2px', 'max' => 0.5 ] ],
				[ 'gap', esc_html__( 'Line gap', 'refraction' ), 'size', '--ab-line-gap', [ 'own' => '0.15em', 'max' => 1 ] ],
			],
		];
	}

	/** One of a design's own settings (design_params()). */
	private function add_design_param( string $design, array $param ): void {
		[ $id, $label, $kind, $var ] = $param;
		$extra = $param[4] ?? [];
		$box = '{{WRAPPER}} .rf-ab';
		/* translators: %s: The design's own value. */
		$own = isset( $extra['own'] ) ? sprintf( esc_html__( 'Empty: %s, the design\'s own.', 'refraction' ), $extra['own'] ) : '';
		$args = [
			'label' => $label,
			'condition' => [ 'design' => $design ],
		];

		switch ( $kind ) {
			case 'color':
				$args += [ 'type' => Controls_Manager::COLOR, 'selectors' => [ $box => $var . ': {{VALUE}};' ] ];
				break;
			case 'size':
				$max = (float) ( $extra['max'] ?? 4 );
				$args += [
					'type' => Controls_Manager::SLIDER,
					'size_units' => [ 'em', 'px' ],
					'range' => [ 'em' => [ 'min' => 0, 'max' => $max, 'step' => 0.01 ], 'px' => [ 'min' => 0, 'max' => (int) ceil( $max * 16 ) ] ],
					'description' => $own,
					'selectors' => [ $box => $var . ': {{SIZE}}{{UNIT}};' ],
				];
				break;
			case 'time':
				$args += [
					'type' => Controls_Manager::NUMBER,
					'min' => 0,
					'max' => 120,
					'step' => 0.05,
					'placeholder' => $extra['own'] ?? '',
					/* translators: %s: The design's own time in seconds. */
					'description' => sprintf( esc_html__( 'In seconds. Empty: %s, the design\'s own; Effect speed (Effect and motion) times it too.', 'refraction' ), $extra['own'] ?? '' ),
					'selectors' => [ $box => $var . ': {{VALUE}}s;' ],
				];
				break;
			case 'angle':
				$args += [
					'type' => Controls_Manager::SLIDER,
					'size_units' => [ 'deg' ],
					'range' => [ 'deg' => [ 'min' => 0, 'max' => 360 ] ],
					'description' => $own,
					'selectors' => [ $box => $var . ': {{SIZE}}deg;' ],
				];
				break;
			case 'select':
				$options = [];
				$dictionary = [];

				foreach ( $extra as $key => [ $text, $css ] ) {
					$options[ $key ] = $text;

					if ( '' !== $key ) {
						$dictionary[ $key ] = $css;
					}
				}

				$args += [
					'type' => Controls_Manager::SELECT,
					'default' => '',
					'options' => $options,
					'selectors_dictionary' => $dictionary,
					'selectors' => [ $box => '{{VALUE}}' ],
				];
				break;
		}

		$this->add_control( str_replace( '-', '_', $design ) . '_' . $id, $args );
	}

	protected function register_controls() {
		$designs = [];

		foreach ( self::DESIGNS as $key => $design ) {
			$designs[ $key ] = [ 'title' => $design[0], 'image' => REFRACTION_ASSETS_URL . 'images/animated-button/' . $key . '.webp' ];
		}

		$this->start_controls_section( 'section_button', [ 'label' => esc_html__( 'Button', 'refraction' ) ] );
		$this->add_control( 'design', [
			'label' => esc_html__( 'Design', 'refraction' ),
			'type' => Controls_Manager::VISUAL_CHOICE,
			'default' => 'soft-fill',
			'options' => $designs,
			'columns' => 2,
			'toggle' => false,
			'label_block' => true,
			'classes' => 'rf-ab-designs',
			'description' => esc_html__( 'Above: the button. Below: pointed at.', 'refraction' ),
			'frontend_available' => true,
		] );
		$this->add_control( 'text', [
			'label' => esc_html__( 'Text', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Get started', 'refraction' ),
			'dynamic' => [ 'active' => true ],
			'label_block' => true,
		] );
		$this->add_control( 'aria_label', [
			'label' => esc_html__( 'Name for screen readers', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'dynamic' => [ 'active' => true ],
			'label_block' => true,
			'description' => esc_html__( 'With no text the button shows only its icon: say here what it does.', 'refraction' ),
			'condition' => [ 'text' => '' ],
		] );
		$this->add_control( 'text_done', [
			'label' => esc_html__( 'Text after a click', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Sent', 'refraction' ),
			'condition' => [ 'design' => 'plane' ],
		] );
		$this->add_control( 'back_after', [
			'label' => esc_html__( 'Back to the text after (seconds)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 30,
			'step' => 0.5,
			'default' => 3,
			'description' => esc_html__( '0: it stays.', 'refraction' ),
			'condition' => [ 'design' => 'plane' ],
			'frontend_available' => true,
		] );
		$this->add_control( 'step_role', [
			'label' => esc_html__( 'Acts as', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'A link or a button', 'refraction' ),
				'back' => esc_html__( 'Steps: Back', 'refraction' ),
				'next' => esc_html__( 'Steps: Next', 'refraction' ),
				'submit' => esc_html__( 'Form: Submit', 'refraction' ),
			],
			'description' => esc_html__( 'In a form with a Steps widget, this button takes the place of the Steps widget\'s own Back, Next or Submit: it shows on the same steps and does the same. Submit sends the form (any form).', 'refraction' ),
			'separator' => 'before',
		] );
		// Which Steps widget it drives (0.164.0): Edit Mode lists the page's Steps widgets by their step titles
		// (assets/js/editor.js), or one is picked on the page. Empty: the first Steps widget of its form.
		$this->add_control( 'step_target', [
			'label' => esc_html__( 'Controls', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [ '' => esc_html__( 'The Steps widget of its form', 'refraction' ) ],
			'label_block' => true,
			'description' => esc_html__( 'With more than one Steps widget, choose the one this button drives. It can then sit anywhere on the page, also outside the form.', 'refraction' ),
			'condition' => [ 'step_role!' => '' ],
		] );
		$this->add_control( 'step_target_pick', [
			'type' => Controls_Manager::BUTTON,
			'label' => esc_html__( 'Or', 'refraction' ),
			'text' => esc_html__( 'Pick it on the page', 'refraction' ),
			'event' => 'refraction:animatedButtonPick',
			'description' => esc_html__( 'Then click the Steps widget on the page (Esc cancels).', 'refraction' ),
			'condition' => [ 'step_role!' => '' ],
		] );
		$this->add_control( 'link', [
			'label' => esc_html__( 'Link', 'refraction' ),
			'type' => Controls_Manager::URL,
			'dynamic' => [ 'active' => true ],
			'placeholder' => esc_html__( 'https://your-link.com', 'refraction' ),
			'description' => esc_html__( 'Empty: a button that plays its click (Paper plane, Icon cycle) and does nothing else.', 'refraction' ),
			'condition' => [ 'step_role' => '' ],
		] );
		$this->add_control( 'link_wait', [
			'label' => esc_html__( 'Play the click, then open the link', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Less than a second. Off: the link opens at once and the click is not seen.', 'refraction' ),
			'condition' => [ 'step_role' => '', 'design' => [ 'plane', 'icon-cycle' ] ],
			'frontend_available' => true,
		] );
		$this->add_control( 'icon_mode', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'The design\'s own', 'refraction' ),
				'custom' => esc_html__( 'Choose one', 'refraction' ),
				'none' => esc_html__( 'None', 'refraction' ),
			],
			// Every design takes an icon (0.164.0); the designs without one of their own have none until one is chosen.
			'description' => esc_html__( 'Designs without an icon of their own have none until you choose one.', 'refraction' ),
			'separator' => 'before',
		] );
		$this->add_control( 'icon', [
			'label' => esc_html__( 'Choose an icon', 'refraction' ),
			'type' => Controls_Manager::ICONS,
			'default' => [ 'value' => 'fas fa-arrow-right', 'library' => 'fa-solid' ],
			'skin' => 'inline',
			'label_block' => false,
			'condition' => [ 'icon_mode' => 'custom' ],
		] );

		foreach ( [
			'cycle_icon_1' => esc_html__( 'On hover, icon 1', 'refraction' ),
			'cycle_icon_2' => esc_html__( 'On hover, icon 2', 'refraction' ),
			'cycle_icon_3' => esc_html__( 'On hover, icon 3', 'refraction' ),
			'check_icon' => esc_html__( 'After a click', 'refraction' ),
		] as $name => $label ) {
			$this->add_control( $name, [
				'label' => $label,
				'type' => Controls_Manager::ICONS,
				'skin' => 'inline',
				'label_block' => false,
				'condition' => [ 'design' => 'icon-cycle' ],
			] );
		}

		$this->add_responsive_control( 'align', [
			'label' => esc_html__( 'Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'left' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-text-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-text-align-center' ],
				'right' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-text-align-right' ],
				'stretch' => [ 'title' => esc_html__( 'Full width', 'refraction' ), 'icon' => 'rficon-text-align-justify' ],
			],
			'selectors_dictionary' => [
				'left' => '--ab-align: flex-start; --ab-width: auto;',
				'center' => '--ab-align: center; --ab-width: auto;',
				'right' => '--ab-align: flex-end; --ab-width: auto;',
				'stretch' => '--ab-align: stretch; --ab-width: 100%;',
			],
			'selectors' => [ '{{WRAPPER}} .rf-ab' => '{{VALUE}}' ],
			'separator' => 'before',
		] );
		$this->add_control( 'button_id', [
			'label' => esc_html__( 'Button ID', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'dynamic' => [ 'active' => true ],
			'description' => esc_html__( 'For a link to it or a script: letters, numbers, - and _.', 'refraction' ),
			'separator' => 'before',
		] );
		$this->add_control( 'preview_hover', [
			'label' => esc_html__( 'Show the hover look in Edit Mode', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Only in Edit Mode, to see and set the colors of the hover look. Visitors see it when they point at the button or tap it.', 'refraction' ),
			'prefix_class' => 'rf-ab-preview-hover-',
		] );
		$this->end_controls_section();

		$this->register_style_controls();
	}

	/** Style tab: the button, its border, its icon, its animation, and the chosen design's own settings. */
	private function register_style_controls(): void {
		$box = '{{WRAPPER}} .rf-ab';
		$btn = '{{WRAPPER}} .rf-ab ' . self::BTN;

		// ---------------------------------------------------------------- Button: text, colors, size, shadow.
		$this->start_controls_section( 'section_style', [ 'label' => esc_html__( 'Button', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [
			'name' => 'typography',
			'selector' => '{{WRAPPER}} ' . self::BTN,
			'description' => esc_html__( 'The size scales the whole button.', 'refraction' ),
		] );

		// 0.162.0's "Effect colors 1-3", kept so pages saved with them look the same; each design names its own now.
		foreach ( [ 'c1', 'c2', 'c3' ] as $old ) {
			$this->add_control( $old, [ 'type' => Controls_Manager::HIDDEN, 'selectors' => [ $box => '--ab-' . $old . ': {{VALUE}};' ] ] );
		}

		$this->start_controls_tabs( 'tabs_colors' );
		$this->start_controls_tab( 'tab_colors_normal', [ 'label' => esc_html__( 'Normal', 'refraction' ) ] );
		$this->add_control( 'bg', [
			'label' => esc_html__( 'Button color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Empty: the design\'s own.', 'refraction' ),
			'selectors' => [ $box => '--ab-bg: {{VALUE}}; --ab-bg-n: {{VALUE}};' ],
		] );
		$this->add_control( 'text_color', [
			'label' => esc_html__( 'Text color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $box => '--ab-text: {{VALUE}}; --ab-text-n: {{VALUE}};' ],
		] );
		$this->end_controls_tab();
		$this->start_controls_tab( 'tab_colors_hover', [ 'label' => esc_html__( 'Hover', 'refraction' ) ] );
		$this->add_control( 'bg_hover', [
			'label' => esc_html__( 'Button color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Also on a tap on a phone and with the keyboard.', 'refraction' ),
			'selectors' => [ $box => '--ab-bg-h: {{VALUE}};' ],
		] );
		$this->add_control( 'hover_text', [
			'label' => esc_html__( 'Text color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $box => '--ab-text-h: {{VALUE}};' ],
		] );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [
			'name' => 'shadow_hover',
			'selector' => self::hover(),
		] );
		$this->end_controls_tab();
		$this->end_controls_tabs();

		$this->add_responsive_control( 'padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ $box => '--ab-pad: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
			'separator' => 'before',
		] );
		$this->add_responsive_control( 'min_width', [
			'label' => esc_html__( 'Smallest width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 500 ], 'em' => [ 'min' => 0, 'max' => 30 ] ],
			'selectors' => [ $box => '--ab-min-w: {{SIZE}}{{UNIT}};' ],
		] );
		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [
			'name' => 'shadow',
			'selector' => '{{WRAPPER}} ' . self::BTN,
		] );
		$this->end_controls_section();

		// ---------------------------------------------------------------- Border and corners.
		$this->start_controls_section( 'section_style_border', [ 'label' => esc_html__( 'Border and corners', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$plain = [ 'design!' => self::EDGE_DESIGNS ];
		$this->add_control( 'edge_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'This design draws its edge itself: its thickness and colors are in its own settings, below.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
			'condition' => [ 'design' => self::EDGE_DESIGNS ],
		] );
		$this->add_control( 'border_type', [
			'label' => esc_html__( 'Border', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'The design\'s own', 'refraction' ),
				'none' => esc_html__( 'None', 'refraction' ),
				'solid' => esc_html__( 'Solid', 'refraction' ),
				'double' => esc_html__( 'Double', 'refraction' ),
				'dotted' => esc_html__( 'Dotted', 'refraction' ),
				'dashed' => esc_html__( 'Dashed', 'refraction' ),
				'groove' => esc_html__( 'Groove', 'refraction' ),
			],
			'selectors' => [ $btn => 'border-style: {{VALUE}};' ],
			'condition' => $plain,
		] );
		$this->add_responsive_control( 'border_width', [
			'label' => esc_html__( 'Border width', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', 'em' ],
			'selectors' => [ $btn => 'border-width: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
			'condition' => $plain + [ 'border_type!' => [ '', 'none' ] ],
		] );
		$this->start_controls_tabs( 'tabs_border', [ 'condition' => $plain + [ 'border_type!' => 'none' ] ] );
		$this->start_controls_tab( 'tab_border_normal', [ 'label' => esc_html__( 'Normal', 'refraction' ) ] );
		$this->add_control( 'border_color', [
			'label' => esc_html__( 'Border color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $btn => 'border-color: {{VALUE}};' ],
		] );
		$this->end_controls_tab();
		$this->start_controls_tab( 'tab_border_hover', [ 'label' => esc_html__( 'Hover', 'refraction' ) ] );
		$this->add_control( 'border_color_hover', [
			'label' => esc_html__( 'Border color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ self::hover() => 'border-color: {{VALUE}};' ],
		] );
		$this->end_controls_tab();
		$this->end_controls_tabs();
		$this->add_responsive_control( 'radius', [
			'label' => esc_html__( 'Rounded corners', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ], 'em' => [ 'min' => 0, 'max' => 4, 'step' => 0.05 ] ],
			'description' => esc_html__( 'Empty: the design\'s own.', 'refraction' ),
			'selectors' => [ $box => '--ab-radius: {{SIZE}}{{UNIT}};' ],
			'separator' => 'before',
		] );
		$this->end_controls_section();

		// ---------------------------------------------------------------- Icon.
		$icons = $btn . ' :is(' . self::ICON_PARTS . ')';
		$this->start_controls_section( 'section_style_icon', [
			'label' => esc_html__( 'Icon', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			// A design with its own icon (unless none), or any design with a chosen one.
			'conditions' => [
				'relation' => 'or',
				'terms' => [
					[ 'name' => 'icon_mode', 'operator' => '===', 'value' => 'custom' ],
					[
						'relation' => 'and',
						'terms' => [
							[ 'name' => 'design', 'operator' => 'in', 'value' => self::icon_designs() ],
							[ 'name' => 'icon_mode', 'operator' => '!==', 'value' => 'none' ],
						],
					],
				],
			],
		] );
		$this->add_responsive_control( 'icon_size', [
			'label' => esc_html__( 'Size', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'em', 'px' ],
			'range' => [ 'em' => [ 'min' => 0.3, 'max' => 4, 'step' => 0.05 ], 'px' => [ 'min' => 6, 'max' => 80 ] ],
			// The size is the icon's font size and its box 1em: an em size is of the text's size, once.
			'description' => esc_html__( 'Empty: the design\'s own.', 'refraction' ),
			'selectors' => [ $icons . ', ' . $btn . ' :is(.rf-ab__rest, .rf-ab__cycle) :is(.rf-ab__icon, .rf-ab__icon--own), ' . $btn . ' :is(.rf-ab__rest, .rf-ab__cycle)' => 'font-size: {{SIZE}}{{UNIT}}; width: 1em; height: 1em;' ],
		] );
		$this->add_responsive_control( 'icon_gap', [
			'label' => esc_html__( 'Space to the text', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'em', 'px' ],
			'range' => [ 'em' => [ 'min' => 0, 'max' => 3, 'step' => 0.05 ], 'px' => [ 'min' => 0, 'max' => 48 ] ],
			'selectors' => [ $btn . ', ' . $btn . ' .rf-ab__content' => 'gap: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'design!' => [ 'plane', 'pill-grow' ] ],
		] );
		$this->add_control( 'icon_position', [
			'label' => esc_html__( 'Position', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'before' => [ 'title' => esc_html__( 'Before the text', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'after' => [ 'title' => esc_html__( 'After the text', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
			],
			'selectors_dictionary' => [ 'before' => 'order: -1;', 'after' => 'order: 1;' ],
			'selectors' => [ $icons => '{{VALUE}}' ],
			'condition' => [ 'design!' => [ 'plane', 'pill-grow' ] ],
		] );
		$this->start_controls_tabs( 'tabs_icon' );
		$this->start_controls_tab( 'tab_icon_normal', [ 'label' => esc_html__( 'Normal', 'refraction' ) ] );
		$this->add_control( 'icon_color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $icons => 'color: {{VALUE}}; fill: {{VALUE}};' ],
		] );
		$this->end_controls_tab();
		$this->start_controls_tab( 'tab_icon_hover', [ 'label' => esc_html__( 'Hover', 'refraction' ) ] );
		$this->add_control( 'icon_color_hover', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ self::hover( self::ICON_PARTS ) => 'color: {{VALUE}}; fill: {{VALUE}};' ],
		] );
		$this->add_control( 'icon_motion', [
			'label' => esc_html__( 'Motion on hover', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'The design\'s own', 'refraction' ),
				'none' => esc_html__( 'None', 'refraction' ),
				'forward' => esc_html__( 'Moves forward', 'refraction' ),
				'back' => esc_html__( 'Moves back', 'refraction' ),
				'up' => esc_html__( 'Moves up', 'refraction' ),
				'down' => esc_html__( 'Moves down', 'refraction' ),
				'grow' => esc_html__( 'Grows', 'refraction' ),
				'spin' => esc_html__( 'Spins round', 'refraction' ),
				'nudge' => esc_html__( 'Nudges forward again and again', 'refraction' ),
			],
			'prefix_class' => 'rf-ab-icon-',
			'condition' => [ 'design!' => 'plane' ],
		] );
		$this->add_control( 'icon_distance', [
			'label' => esc_html__( 'How far it moves', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'em', 'px' ],
			'range' => [ 'em' => [ 'min' => 0, 'max' => 2, 'step' => 0.05 ], 'px' => [ 'min' => 0, 'max' => 32 ] ],
			'selectors' => [ $box => '--ab-icon-move: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'design!' => 'plane', 'icon_motion' => [ 'forward', 'back', 'up', 'down', 'nudge' ] ],
		] );
		$this->end_controls_tab();
		$this->end_controls_tabs();
		$this->end_controls_section();

		// ---------------------------------------------------------------- Animation.
		$this->start_controls_section( 'section_style_motion', [ 'label' => esc_html__( 'Effect and motion', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_control( 'speed', [
			'label' => esc_html__( 'Effect speed', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0.25, 'max' => 3, 'step' => 0.05 ] ],
			'description' => esc_html__( 'Times the design\'s own time: 2 is twice as slow, 0.5 twice as fast.', 'refraction' ),
			'selectors' => [ $box => '--ab-speed: {{SIZE}};' ],
		] );
		$this->add_control( 'easing', [
			'label' => esc_html__( 'Easing', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'The design\'s own', 'refraction' ),
				'smooth' => esc_html__( 'Smooth', 'refraction' ),
				'ease' => esc_html__( 'Ease', 'refraction' ),
				'in' => esc_html__( 'Starts slow', 'refraction' ),
				'out' => esc_html__( 'Ends slow', 'refraction' ),
				'in-out' => esc_html__( 'Slow at both ends', 'refraction' ),
				'linear' => esc_html__( 'Even', 'refraction' ),
				'back' => esc_html__( 'Overshoots and settles', 'refraction' ),
				'snappy' => esc_html__( 'Snappy', 'refraction' ),
			],
			'description' => esc_html__( 'How the hover look comes in and goes.', 'refraction' ),
			'prefix_class' => 'rf-ab-ease-',
		] );
		$this->add_control( 'hover_move', [
			'label' => esc_html__( 'Button on hover', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'The design\'s own', 'refraction' ),
				'none' => esc_html__( 'Stays put', 'refraction' ),
				'lift' => esc_html__( 'Lifts', 'refraction' ),
				'grow' => esc_html__( 'Grows', 'refraction' ),
				'lift-grow' => esc_html__( 'Lifts and grows', 'refraction' ),
				'shrink' => esc_html__( 'Shrinks', 'refraction' ),
				'tilt' => esc_html__( 'Tilts', 'refraction' ),
				'magnet' => esc_html__( 'Follows the pointer', 'refraction' ),
			],
			'frontend_available' => true,
			'prefix_class' => 'rf-ab-move-',
			'separator' => 'before',
		] );
		$this->add_control( 'press', [
			'label' => esc_html__( 'Button when pressed', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'The design\'s own', 'refraction' ),
				'shrink' => esc_html__( 'Shrinks', 'refraction' ),
				'push' => esc_html__( 'Pushes down', 'refraction' ),
			],
			'prefix_class' => 'rf-ab-press-',
		] );
		$this->add_control( 'click_fx', [
			'label' => esc_html__( 'Click effect', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'None', 'refraction' ),
				'ripple' => esc_html__( 'Ripple', 'refraction' ),
				'burst' => esc_html__( 'Sparks', 'refraction' ),
			],
			'description' => esc_html__( 'Click the button on the page to see it.', 'refraction' ),
			'frontend_available' => true,
		] );
		$this->add_control( 'click_fx_color', [
			'label' => esc_html__( 'Click effect color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ $box => '--ab-fx: {{VALUE}};' ],
			'condition' => [ 'click_fx!' => '' ],
		] );
		$this->add_control( 'attention', [
			'label' => esc_html__( 'Asks for attention', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'No', 'refraction' ),
				'pulse' => esc_html__( 'Pulses', 'refraction' ),
				'wobble' => esc_html__( 'Wobbles', 'refraction' ),
				'bounce' => esc_html__( 'Bounces', 'refraction' ),
				'shake' => esc_html__( 'Shakes', 'refraction' ),
			],
			'description' => esc_html__( 'Again and again until the pointer is on it. Not for visitors who ask for less motion.', 'refraction' ),
			'prefix_class' => 'rf-ab-attn-',
			'separator' => 'before',
		] );
		$this->add_control( 'attention_every', [
			'label' => esc_html__( 'Every (seconds)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0.5,
			'max' => 30,
			'step' => 0.5,
			'placeholder' => '3',
			'selectors' => [ $box => '--ab-attn: {{VALUE}}s;' ],
			'condition' => [ 'attention!' => '' ],
		] );
		$this->end_controls_section();

		// ---------------------------------------------------------------- Gradient border (0.164.0), every design.
		// A real element (span.rf-ab__frame) inside the button, a gradient masked to a ring: no ::before / ::after,
		// so it never fights the pseudo elements the designs draw with, and it moves with the button.
		$this->start_controls_section( 'section_style_gradient_border', [ 'label' => esc_html__( 'Gradient border', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_control( 'gb', [
			'label' => esc_html__( 'Gradient border', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Any design. Drawn over the button\'s edge, inside its corners.', 'refraction' ),
		] );
		$gb = [ 'gb' => 'yes' ];
		$this->add_responsive_control( 'gb_width', [
			'label' => esc_html__( 'Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'min' => 1, 'max' => 16 ], 'em' => [ 'min' => 0.05, 'max' => 1, 'step' => 0.01 ] ],
			'description' => esc_html__( 'Empty: 2px.', 'refraction' ),
			'selectors' => [ $box => '--ab-gb-w: {{SIZE}}{{UNIT}};' ],
			'condition' => $gb,
		] );
		$this->add_control( 'gb_angle', [
			'label' => esc_html__( 'Angle', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'deg' ],
			'range' => [ 'deg' => [ 'min' => 0, 'max' => 360 ] ],
			'description' => esc_html__( 'Empty: 135deg.', 'refraction' ),
			'selectors' => [ $box => '--ab-gb-angle: {{SIZE}}deg;' ],
			'condition' => $gb,
		] );
		$this->start_controls_tabs( 'tabs_gb', [ 'condition' => $gb ] );

		foreach ( [ 'normal' => esc_html__( 'Normal', 'refraction' ), 'hover' => esc_html__( 'Hover', 'refraction' ) ] as $state => $state_label ) {
			$this->start_controls_tab( 'tab_gb_' . $state, [ 'label' => $state_label ] );

			foreach ( [ 1, 2, 3 ] as $n ) {
				$this->add_control( 'gb_c' . $n . ( 'hover' === $state ? '_hover' : '' ), [
					/* translators: %d: 1, 2 or 3. */
					'label' => sprintf( esc_html__( 'Color %d', 'refraction' ), $n ),
					'type' => Controls_Manager::COLOR,
					// The panel writes a normal color twice: on hover the color becomes the hover one, else stays.
					'selectors' => [ $box => 'hover' === $state ? '--ab-gb' . $n . '-h: {{VALUE}};' : '--ab-gb' . $n . ': {{VALUE}}; --ab-gb' . $n . '-n: {{VALUE}};' ],
				] );
			}

			$this->end_controls_tab();
		}

		$this->end_controls_tabs();
		$this->add_control( 'gb_motion', [
			'label' => esc_html__( 'The gradient', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Stays', 'refraction' ),
				'run' => esc_html__( 'Runs along the edge', 'refraction' ),
				'turn' => esc_html__( 'Turns round', 'refraction' ),
			],
			'prefix_class' => 'rf-ab-gb-',
			'condition' => $gb,
		] );
		$this->add_control( 'gb_when', [
			'label' => esc_html__( 'Moves', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'All the time', 'refraction' ),
				'hover' => esc_html__( 'On hover', 'refraction' ),
			],
			'prefix_class' => 'rf-ab-gb-when-',
			'condition' => $gb + [ 'gb_motion!' => '' ],
		] );
		$this->add_control( 'gb_time', [
			'label' => esc_html__( 'Once round in (seconds)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0.2,
			'max' => 30,
			'step' => 0.1,
			'placeholder' => '3',
			'selectors' => [ $box => '--ab-gb-time: {{VALUE}}s;' ],
			'condition' => $gb + [ 'gb_motion!' => '' ],
		] );
		$this->end_controls_section();

		// ---------------------------------------------------------------- Each design's own settings.
		foreach ( self::design_params() as $design => $params ) {
			$this->start_controls_section( 'section_design_' . str_replace( '-', '_', $design ), [
				/* translators: %s: The design's name ("Soft fill"). */
				'label' => sprintf( esc_html__( 'Design: %s', 'refraction' ), self::DESIGNS[ $design ][0] ),
				'tab' => Controls_Manager::TAB_STYLE,
				'condition' => [ 'design' => $design ],
			] );

			foreach ( $params as $param ) {
				$this->add_design_param( $design, $param );
			}

			$this->end_controls_section();
		}
	}

	/** An icon from the panel, or the design's own (an inline SVG), or none. */
	private function icon( array $s, string $design ): string {
		$mode = (string) ( $s['icon_mode'] ?? '' );

		if ( 'none' === $mode ) {
			return '';
		}

		if ( 'custom' === $mode && ! empty( $s['icon']['value'] ) ) {
			return '<span class="rf-ab__icon rf-ab__icon--own" aria-hidden="true">' . Icons_Manager::try_get_icon_html( $s['icon'], [ 'aria-hidden' => 'true' ] ) . '</span>';
		}

		return self::svg( $design );
	}

	/** The design's own icon. */
	private static function svg( string $design ): string {
		$svg = static fn( string $view, string $body, string $class = '' ) => '<svg class="rf-ab__icon' . ( $class ? ' ' . $class : '' ) . '" viewBox="' . $view . '" aria-hidden="true" focusable="false">' . $body . '</svg>';
		$path = static fn( string $d ) => '<path fill="currentColor" d="' . $d . '"></path>';

		switch ( $design ) {
			case 'icon-cycle':
				return $svg( '0 0 24 24', $path( 'M21,18V19A2,2 0 0,1 19,21H5C3.89,21 3,20.1 3,19V5A2,2 0 0,1 5,3H19A2,2 0 0,1 21,5V6H12C10.89,6 10,6.9 10,8V16A2,2 0 0,0 12,18M12,16H22V8H12M16,13.5A1.5,1.5 0 0,1 14.5,12A1.5,1.5 0 0,1 16,10.5A1.5,1.5 0 0,1 17.5,12A1.5,1.5 0 0,1 16,13.5Z' ) );
			case 'invert-sweep':
				return $svg( '0 0 576 512', $path( 'M512 80c8.8 0 16 7.2 16 16v32H48V96c0-8.8 7.2-16 16-16H512zm16 144V416c0 8.8-7.2 16-16 16H64c-8.8 0-16-7.2-16-16V224H528zM64 32C28.7 32 0 60.7 0 96V416c0 35.3 28.7 64 64 64H512c35.3 0 64-28.7 64-64V96c0-35.3-28.7-64-64-64H64zm56 304c-13.3 0-24 10.7-24 24s10.7 24 24 24h48c13.3 0 24-10.7 24-24s-10.7-24-24-24H120zm128 0c-13.3 0-24 10.7-24 24s10.7 24 24 24H360c13.3 0 24-10.7 24-24s-10.7-24-24-24H248z' ) );
			case 'nebula':
				return $svg( '0 0 24 24', $path( 'M13 14h-2a8.999 8.999 0 0 0-7.968 4.81A10.136 10.136 0 0 1 3 18C3 12.477 7.477 8 13 8V3l10 8-10 8v-5z' ) );
			case 'pill-grow':
				return $svg( '0 0 13 10', '<path d="M1,5 L11,5"></path><polyline points="8 1 12 5 8 9"></polyline>', 'is-stroke' );
			case 'circle-arrow':
				return $svg( '0 0 74 74', '<circle stroke-width="3" stroke="currentColor" fill="none" r="35.5" cy="37" cx="37"></circle>' . $path( 'M25 35.5C24.1716 35.5 23.5 36.1716 23.5 37C23.5 37.8284 24.1716 38.5 25 38.5V35.5ZM49.0607 38.0607C49.6464 37.4749 49.6464 36.5251 49.0607 35.9393L39.5147 26.3934C38.9289 25.8076 37.9792 25.8076 37.3934 26.3934C36.8076 26.9792 36.8076 27.9289 37.3934 28.5147L45.8787 37L37.3934 45.4853C36.8076 46.0711 36.8076 47.0208 37.3934 47.6066C37.9792 48.1924 38.9289 48.1924 39.5147 47.6066L49.0607 38.0607ZM25 38.5L48 38.5V35.5L25 35.5V38.5Z' ) );
			case 'plane':
				return $svg( '0 0 24 24', $path( 'M14.2199 21.63C13.0399 21.63 11.3699 20.8 10.0499 16.83L9.32988 14.67L7.16988 13.95C3.20988 12.63 2.37988 10.96 2.37988 9.78001C2.37988 8.61001 3.20988 6.93001 7.16988 5.60001L15.6599 2.77001C17.7799 2.06001 19.5499 2.27001 20.6399 3.35001C21.7299 4.43001 21.9399 6.21001 21.2299 8.33001L18.3999 16.82C17.0699 20.8 15.3999 21.63 14.2199 21.63ZM7.63988 7.03001C4.85988 7.96001 3.86988 9.06001 3.86988 9.78001C3.86988 10.5 4.85988 11.6 7.63988 12.52L10.1599 13.36C10.3799 13.43 10.5599 13.61 10.6299 13.83L11.4699 16.35C12.3899 19.13 13.4999 20.12 14.2199 20.12C14.9399 20.12 16.0399 19.13 16.9699 16.35L19.7999 7.86001C20.3099 6.32001 20.2199 5.06001 19.5699 4.41001C18.9199 3.76001 17.6599 3.68001 16.1299 4.19001L7.63988 7.03001Z' ) . $path( 'M10.11 14.4C9.92005 14.4 9.73005 14.33 9.58005 14.18C9.29005 13.89 9.29005 13.41 9.58005 13.12L13.16 9.53C13.45 9.24 13.93 9.24 14.22 9.53C14.51 9.82 14.51 10.3 14.22 10.59L10.64 14.18C10.5 14.33 10.3 14.4 10.11 14.4Z' ) );
			case 'shine':
				return $svg( '0 0 24 24', '<path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25zm4.28 10.28a.75.75 0 000-1.06l-3-3a.75.75 0 10-1.06 1.06l1.72 1.72H8.25a.75.75 0 000 1.5h5.69l-1.72 1.72a.75.75 0 101.06 1.06l3-3z"></path>' );
			case 'gradient-ring':
				return $svg( '0 0 20 20', '<path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z"></path>' );
			case 'underline-wipe':
				return $svg( '0 0 24 24', '<path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3"></path>' );
		}

		return '';
	}

	/** The Icon cycle's icons that take turns, and the check a click shows. */
	private static function cycle_icons( array $s ): string {
		$icon = static function ( string $class, string $d, string $setting ) use ( $s ) {
			if ( ! empty( $s[ $setting ]['value'] ) ) {
				return '<span class="rf-ab__cycle ' . $class . '" aria-hidden="true"><span class="rf-ab__icon--own">' . Icons_Manager::try_get_icon_html( $s[ $setting ], [ 'aria-hidden' => 'true' ] ) . '</span></span>';
			}

			return '<svg class="rf-ab__cycle ' . $class . '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="' . $d . '"></path></svg>';
		};


		return $icon( 'is-1', 'M20,8H4V6H20M20,18H4V12H20M20,4H4C2.89,4 2,4.89 2,6V18C2,19.11 2.89,20 4,20H20C21.11,20 22,19.11 22,18V6C22,4.89 21.11,4 20,4Z', 'cycle_icon_1' )
			. $icon( 'is-2', 'M2,17H22V21H2V17M6.25,7H9V6H6V3H18V6H15V7H17.75L19,17H5L6.25,7M9,10H15V8H9V10M9,13H15V11H9V13Z', 'cycle_icon_2' )
			. $icon( 'is-3', 'M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z', 'cycle_icon_3' )
			. $icon( 'is-4 rf-ab__check', 'M9,16.17L4.83,12L3.41,13.41L9,19L21,7L19.59,5.59L9,16.17Z', 'check_icon' );
	}

	/** One span per letter (Paper plane), read by screen readers as one word. */
	private static function letters( string $text, int $from = 0 ): string {
		$out = '';
		$i = $from;

		foreach ( preg_split( '/( )/u', $text, -1, PREG_SPLIT_NO_EMPTY | PREG_SPLIT_DELIM_CAPTURE ) as $word ) {
			$letters = '';

			foreach ( preg_split( '//u', $word, -1, PREG_SPLIT_NO_EMPTY ) as $char ) {
				$letters .= '<span class="rf-ab__letter" style="--i:' . $i++ . '">' . ( ' ' === $char ? '&nbsp;' : esc_html( $char ) ) . '</span>';
			}

			// A word's letters stay together at the end of a line.
			$out .= ' ' === $word ? $letters : '<span class="rf-ab__whole">' . $letters . '</span>';
		}

		return $out;
	}

	/**
	 * The attributes that let Edit Mode write a typed text straight into the element, without drawing the button on
	 * the server again. Not for an empty text: the button then has another shape and is drawn again.
	 *
	 * @param string $raw The text.
	 */
	private static function bind( string $raw ): string {
		return '' === $raw ? '' : ' data-binding-type="content" data-binding-setting="text" data-binding-config="' . esc_attr( wp_json_encode( [ 'text' => [ 'editType' => 'lines', 'emptyRenders' => true ] ] ) ) . '"';
	}

	/** The parts inside the button for a design. */
	private function inner( string $design, array $s ): string {
		$raw = trim( (string) ( $s['text'] ?? '' ) );
		$text = esc_html( $raw );
		$bind = self::bind( $raw );
		$label = '<span class="rf-ab__text"' . $bind . '>' . $text . '</span>';
		$icon = $this->icon( $s, $design );
		$copy = '<span class="rf-ab__copy" aria-hidden="true"' . $bind . '>' . $text . '</span>';

		switch ( $design ) {
			case 'soft-fill':
			case 'slide-fill':
			case 'gradient-border':
			case 'gradient-glow':
			case 'gold':
			case 'stack-shadow':
			case 'arrow-reveal':
				// The Running border's face is its text box: a chosen icon goes in it.
				return '<span class="rf-ab__fill" aria-hidden="true"></span>' . ( 'gradient-border' === $design && $icon ? '<span class="rf-ab__text"><span class="rf-ab__words"' . $bind . '>' . $text . '</span>' . $icon . '</span>' : $label . $icon );
			case 'angled':
				return '<span class="rf-ab__shape" aria-hidden="true"></span>' . $label . $icon;
			case 'icon-cycle':
				return $label . '<span class="rf-ab__icons">' . ( $icon ? '<span class="rf-ab__rest">' . $icon . '</span>' : '' ) . self::cycle_icons( $s ) . '</span>';
			case 'bloom':
				return '<span class="rf-ab__bg" aria-hidden="true"><span class="rf-ab__layers"><span class="rf-ab__layer is-1"></span><span class="rf-ab__layer is-2"></span><span class="rf-ab__layer is-3"></span></span></span><span class="rf-ab__roll"><span class="rf-ab__text"' . $bind . '>' . $text . '</span>' . $copy . '</span>' . $icon;
			case 'nebula':
				return '<span class="rf-ab__stars" aria-hidden="true"></span><span class="rf-ab__content">' . $label . $icon . '</span>';
			case 'glow-orb':
				return '<span class="rf-ab__orb" aria-hidden="true"><span></span></span>' . $label . $icon;
			case 'rainbow':
				return '<span class="rf-ab__text rf-ab__gtext"' . $bind . '>' . $text . '</span>' . $icon;
			case 'plane':
				$done = trim( (string) ( $s['text_done'] ?? '' ) );
				$check = '<svg class="rf-ab__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 22.75C6.07 22.75 1.25 17.93 1.25 12C1.25 6.07 6.07 1.25 12 1.25C17.93 1.25 22.75 6.07 22.75 12C22.75 17.93 17.93 22.75 12 22.75ZM12 2.75C6.9 2.75 2.75 6.9 2.75 12C2.75 17.1 6.9 21.25 12 21.25C17.1 21.25 21.25 17.1 21.25 12C21.25 6.9 17.1 2.75 12 2.75Z"></path><path fill="currentColor" d="M10.5795 15.5801C10.3795 15.5801 10.1895 15.5001 10.0495 15.3601L7.21945 12.5301C6.92945 12.2401 6.92945 11.7601 7.21945 11.4701C7.50945 11.1801 7.98945 11.1801 8.27945 11.4701L10.5795 13.7701L15.7195 8.6301C16.0095 8.3401 16.4895 8.3401 16.7795 8.6301C17.0695 8.9201 17.0695 9.4001 16.7795 9.6901L11.1095 15.3601C10.9695 15.5001 10.7795 15.5801 10.5795 15.5801Z"></path></svg>';

				return '<span class="rf-ab__outline" aria-hidden="true"></span>'
					. '<span class="rf-ab__state is-default">' . ( $icon ? '<span class="rf-ab__plane">' . $icon . '<span class="rf-ab__trail"></span></span>' : '' ) . '<span class="rf-ab__word" aria-hidden="true">' . self::letters( $raw ) . '</span><span class="screen-reader-text">' . $text . '</span></span>'
					. '<span class="rf-ab__state is-sent" aria-hidden="true"><span class="rf-ab__plane">' . $check . '</span><span class="rf-ab__word">' . self::letters( '' !== $done ? $done : $raw ) . '</span></span>'
					. '<span class="screen-reader-text rf-ab__live" aria-live="polite"></span>';
			case 'gradient-ring':
				return '<span class="rf-ab__ring" aria-hidden="true"></span><span class="rf-ab__content">' . $label . $icon . '</span>';
			case 'space':
				return '<span class="rf-ab__stars" aria-hidden="true"><span></span></span><span class="rf-ab__glow" aria-hidden="true"><span></span><span></span></span><strong class="rf-ab__text"' . $bind . '>' . $text . '</strong>' . $icon;
			case 'outline-wipe':
				return '<span class="rf-ab__label"><span class="rf-ab__text"' . $bind . '>' . $text . '</span><span class="rf-ab__filled" aria-hidden="true"><span class="rf-ab__wipe"' . $bind . '>' . $text . '</span></span></span>' . $icon;
			case 'underline-wipe':
				return '<span class="rf-ab__label"><span class="rf-ab__text"' . $bind . '>' . $text . '</span><span class="rf-ab__wipe" aria-hidden="true"' . $bind . '>' . $text . '</span></span>' . $icon;
		}

		// invert-sweep, pill-grow, circle-arrow, shine, stack-shadow...: the text, then the icon.
		return $label . $icon;
	}

	protected function render() {
		$s = $this->get_settings_for_display();
		$design = isset( self::DESIGNS[ $s['design'] ?? '' ] ) ? $s['design'] : 'soft-fill';
		$role = in_array( $s['step_role'] ?? '', self::STEP_ROLES, true ) ? $s['step_role'] : '';
		$url = '' === $role ? (string) ( $s['link']['url'] ?? '' ) : '';
		$tag = '' !== $url ? 'a' : 'button';

		$this->add_render_attribute( 'button', 'class', [ 'rf-ab__btn', 'rf-ab--' . $design ] );

		// No text: only the icon, and a name for those who cannot see it.
		if ( '' === trim( (string) ( $s['text'] ?? '' ) ) ) {
			$name = trim( (string) ( $s['aria_label'] ?? '' ) );
			$this->add_render_attribute( 'button', 'class', 'is-bare' );

			if ( '' !== $name ) {
				$this->add_render_attribute( 'button', 'aria-label', $name );
			}
		}

		if ( 'a' === $tag ) {
			$this->add_link_attributes( 'button', $s['link'] );
		} else {
			$this->add_render_attribute( 'button', 'type', 'submit' === $role ? 'submit' : 'button' );
		}

		// Back, Next or Submit of a form's Steps widget (0.163.0): the form's script shows it on the steps where the
		// Steps widget's own would show, and a click does what that one does.
		if ( '' !== $role ) {
			$this->add_render_attribute( 'button', 'data-rf-step-role', $role );

			// The Steps widget it drives (an element id), when one was chosen (0.164.0).
			$target = preg_replace( '/[^a-z0-9]/i', '', (string) ( $s['step_target'] ?? '' ) );

			if ( '' !== $target ) {
				$this->add_render_attribute( 'button', 'data-rf-step-target', $target );
			}
		}

		$id = sanitize_html_class( (string) ( $s['button_id'] ?? '' ) );

		if ( '' !== $id ) {
			$this->add_render_attribute( 'button', 'id', $id );
		}

		echo '<div class="rf-ab rf-ab-design-' . esc_attr( $design ) . '"><span class="rf-ab__wrap">';
		echo '<' . $tag . ' ' . $this->get_render_attribute_string( 'button' ) . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- $tag is a or button.
		// The gradient border (0.164.0): a real element, first, under the design's own parts' text.
		if ( 'yes' === ( $s['gb'] ?? '' ) ) {
			echo '<span class="rf-ab__frame" aria-hidden="true"></span>';
		}

		echo $this->inner( $design, $s ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built from escaped parts.
		echo '</' . $tag . '></span></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}

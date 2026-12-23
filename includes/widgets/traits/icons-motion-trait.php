<?php
namespace Refraction\Includes\Widgets\Traits;

use Refraction\Controls_Manager;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Icon Animation (Style > Icon) for Icon Box, Icon and Icon List: the same settings, names and classes on all three, so
 * a page moves between them without losing it. The widget carries refraction-icons-anim-NAME and
 * refraction-icons-anim-on-loop|hover|view; styles in frontend/partials/_icons-motion.scss, and the handler
 * frontend/handlers/icon-box.js starts "Once, when it comes into view". Each icon waits --i times the delay.
 *
 * Normal and Hover tabs (0.203.0): Hover gives the icon another animation while it (its item, its box) is hovered or
 * has the keyboard focus, over the one it has at rest, which goes on where it was afterwards.
 */
trait Icons_Motion_Trait {

	/**
	 * @param string $hover_label What hovering means for this widget ("While the box is hovered").
	 * @param string $description Under Play.
	 * @param bool   $hide_when_none Hide Play, Duration and Delay while Icon Animation is None (Icon Box keeps them:
	 *                               they also play each icon's own animation).
	 */
	protected function add_icons_motion_controls( string $hover_label, string $description = '', bool $hide_when_none = true ): void {
		$this->start_controls_tabs( 'icons_motion_tabs', [ 'separator' => 'before' ] );
		$this->start_controls_tab( 'icons_motion_normal', [ 'label' => esc_html__( 'Normal', 'refraction' ) ] );

		$condition = $hide_when_none ? [ 'condition' => [ 'icons_animation!' => 'none' ] ] : [];

		$this->add_control(
			'icons_animation',
			[
				'label' => esc_html__( 'Icon Animation', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'none',
				'options' => [
					'none' => esc_html__( 'None', 'refraction' ),
					'pulse' => esc_html__( 'Pulse', 'refraction' ),
					'float' => esc_html__( 'Float', 'refraction' ),
					'bounce' => esc_html__( 'Bounce', 'refraction' ),
					'spin' => esc_html__( 'Spin', 'refraction' ),
					'swing' => esc_html__( 'Swing', 'refraction' ),
					'shake' => esc_html__( 'Shake', 'refraction' ),
					'heartbeat' => esc_html__( 'Heartbeat', 'refraction' ),
					'fade-in' => esc_html__( 'Fade in', 'refraction' ),
					'zoom-in' => esc_html__( 'Zoom in', 'refraction' ),
				],
				'prefix_class' => 'refraction-icons-anim-',
			]
		);

		$this->add_control(
			'icons_animation_trigger',
			[
				'label' => esc_html__( 'Play', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'loop',
				'options' => [
					'loop' => esc_html__( 'All the time', 'refraction' ),
					'hover' => $hover_label,
					'view' => esc_html__( 'Once, when it comes into view', 'refraction' ),
				],
				'prefix_class' => 'refraction-icons-anim-on-',
				'description' => '' !== $description ? $description : esc_html__( 'Fade in and Zoom in play once.', 'refraction' ),
			] + $condition
		);

		$this->add_control(
			'icons_animation_duration',
			[
				'label' => esc_html__( 'Duration', 'refraction' ) . ' (ms)',
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 100, 'max' => 5000, 'step' => 50 ] ],
				'selectors' => [ '{{WRAPPER}}' => '--rf-icons-anim-duration: {{SIZE}}ms;' ],
			] + $condition
		);

		$this->add_control(
			'icons_animation_stagger',
			[
				'label' => esc_html__( 'Delay Between Icons', 'refraction' ) . ' (ms)',
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 0, 'max' => 2000, 'step' => 25 ] ],
				'selectors' => [ '{{WRAPPER}}' => '--rf-icons-anim-stagger: {{SIZE}}ms;' ],
			] + $condition
		);

		$this->end_controls_tab();
		$this->start_controls_tab( 'icons_motion_hover', [ 'label' => esc_html__( 'Hover', 'refraction' ) ] );

		$moves = [
			'pulse' => esc_html__( 'Pulse', 'refraction' ),
			'float' => esc_html__( 'Float', 'refraction' ),
			'bounce' => esc_html__( 'Bounce', 'refraction' ),
			'spin' => esc_html__( 'Spin', 'refraction' ),
			'swing' => esc_html__( 'Swing', 'refraction' ),
			'shake' => esc_html__( 'Shake', 'refraction' ),
			'heartbeat' => esc_html__( 'Heartbeat', 'refraction' ),
			'jelly' => esc_html__( 'Jelly', 'refraction' ),
			'flip' => esc_html__( 'Flip', 'refraction' ),
			'fly' => esc_html__( 'Fly out and back in', 'refraction' ),
		];

		$this->add_control(
			'icons_hover_anim',
			[
				'label' => esc_html__( 'Icon Animation On Hover', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'groups' => [
					[
						'label' => esc_html__( 'Nothing new', 'refraction' ),
						'options' => [
							'' => esc_html__( 'The same as Normal', 'refraction' ),
							'still' => esc_html__( 'Stands still', 'refraction' ),
						],
					],
					[
						'label' => esc_html__( 'Moves', 'refraction' ),
						'options' => $moves,
					],
					[
						'label' => esc_html__( 'Changes and stays', 'refraction' ),
						'options' => [
							'grow' => esc_html__( 'Grows', 'refraction' ),
							'shrink' => esc_html__( 'Shrinks', 'refraction' ),
							'lift' => esc_html__( 'Rises', 'refraction' ),
							'nudge' => esc_html__( 'Moves forward', 'refraction' ),
							'tilt' => esc_html__( 'Tilts', 'refraction' ),
							'turn' => esc_html__( 'Turns around', 'refraction' ),
						],
					],
				],
				'prefix_class' => 'refraction-icons-hover-',
				'description' => esc_html__( 'Hover it in the preview to see it.', 'refraction' ),
			]
		);

		$this->add_control(
			'icons_hover_play',
			[
				'label' => esc_html__( 'Play', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'loop',
				'options' => [
					'loop' => $hover_label,
					'once' => esc_html__( 'Once', 'refraction' ),
				],
				'selectors_dictionary' => [ 'loop' => 'infinite', 'once' => '1' ],
				'selectors' => [ '{{WRAPPER}}' => '--rf-icons-hover-count: {{VALUE}};' ],
				'condition' => [ 'icons_hover_anim' => array_keys( $moves ) ],
			]
		);

		$this->add_control(
			'icons_hover_duration',
			[
				'label' => esc_html__( 'Duration', 'refraction' ) . ' (ms)',
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 100, 'max' => 5000, 'step' => 50 ] ],
				'selectors' => [ '{{WRAPPER}}' => '--rf-icons-hover-duration: {{SIZE}}ms;' ],
				'condition' => [ 'icons_hover_anim!' => [ '', 'still' ] ],
			]
		);

		$this->end_controls_tab();
		$this->end_controls_tabs();
	}
}

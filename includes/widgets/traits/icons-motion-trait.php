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
 */
trait Icons_Motion_Trait {

	/**
	 * @param string $hover_label What hovering means for this widget ("While the box is hovered").
	 * @param string $description Under Play.
	 * @param bool   $hide_when_none Hide Play, Duration and Delay while Icon Animation is None (Icon Box keeps them:
	 *                               they also play each icon's own animation).
	 */
	protected function add_icons_motion_controls( string $hover_label, string $description = '', bool $hide_when_none = true ): void {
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
				'separator' => 'before',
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
	}
}

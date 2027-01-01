<?php
namespace Refraction\Modules\TextEffects\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The effects by group, and which settings each one reads. The drawing is in assets/js/frontend/effects.js, under
 * the same names (scripts/test-text-effects.mjs compares the two lists).
 */
class Effects {

	/** Follow the pointer; by themselves while nobody points (phones). */
	const POINTER = [ 'dock', 'magnetic', 'repel', 'cursor-trail', 'compare', 'hover-fill' ];

	/** Show more words than the one text. */
	const WORDS = [ 'word-wheel', 'tab-slide', 'edits' ];

	/** Move only when pressed, or with the scroll: nothing to repeat. */
	const NOT_TIMED = [ 'copied', 'scroll-fill' ];

	/** Draw a line. */
	const LINES = [ 'underline', 'circle-it', 'autocorrect', 'brackets', 'resize', 'focus', 'on-path', 'edits', 'open-up', 'ripple', 'compare', 'reflow', 'hover-fill', 'repeat' ];

	/** Put words on the effect color. */
	const FILLED = [ 'to-tag', 'copied', 'find', 'hover-fill' ];

	public static function groups(): array {
		return [
			[
				'label' => esc_html__( 'Appear', 'refraction' ),
				'options' => [
					'ai-stream' => esc_html__( 'AI stream: a dot writes the answer', 'refraction' ),
					'soft-reveal' => esc_html__( 'Soft reveal: fades in from one side', 'refraction' ),
					'unmask' => esc_html__( 'Unmask: dots become letters', 'refraction' ),
					'typing-dots' => esc_html__( 'Typing dots: three dots open into the text', 'refraction' ),
					'open-up' => esc_html__( 'Open up: two bars part', 'refraction' ),
					'skeleton' => esc_html__( 'Skeleton: a loading bar, then the text', 'refraction' ),
					'expand' => esc_html__( 'Expand: missing letters come back', 'refraction' ),
					'to-tag' => esc_html__( 'To tag: typed, then turned into a tag', 'refraction' ),
				],
			],
			[
				'label' => esc_html__( 'Mark', 'refraction' ),
				'options' => [
					'underline' => esc_html__( 'Underline', 'refraction' ),
					'circle-it' => esc_html__( 'Circle it: drawn by hand', 'refraction' ),
					'brackets' => esc_html__( 'Brackets', 'refraction' ),
					'find' => esc_html__( 'Find: part of the text selected', 'refraction' ),
					'focus' => esc_html__( 'Focus: one word at a time', 'refraction' ),
					'resize' => esc_html__( 'Resize: a selection box', 'refraction' ),
					'repeat' => esc_html__( 'Repeat: outlined copies above and below', 'refraction' ),
				],
			],
			[
				'label' => esc_html__( 'Change', 'refraction' ),
				'options' => [
					'word-wheel' => esc_html__( 'Word wheel: words turn over', 'refraction' ),
					'tab-slide' => esc_html__( 'Tab slide: a pill moves between words', 'refraction' ),
					'edits' => esc_html__( 'Edits: struck out and written again', 'refraction' ),
					'autocorrect' => esc_html__( 'Autocorrect: a typing slip puts itself right', 'refraction' ),
					'case-shift' => esc_html__( 'Case shift: small and capital letters', 'refraction' ),
					'copied' => esc_html__( 'Copied: a button that copies text', 'refraction' ),
				],
			],
			[
				'label' => esc_html__( 'Move', 'refraction' ),
				'options' => [
					'roll-over' => esc_html__( 'Roll over', 'refraction' ),
					'width-wave' => esc_html__( 'Width wave: letters stretch in turn', 'refraction' ),
					'voice' => esc_html__( 'Voice: letters move like sound', 'refraction' ),
					'lean' => esc_html__( 'Lean: letters tilt in turn', 'refraction' ),
					'slices' => esc_html__( 'Slices: cut and shifted', 'refraction' ),
					'on-path' => esc_html__( 'On a path: along a wavy line', 'refraction' ),
					'reflow' => esc_html__( 'Reflow: a box narrows and the text wraps', 'refraction' ),
				],
			],
			[
				'label' => esc_html__( 'Answer the pointer or the scroll', 'refraction' ),
				'options' => [
					'dock' => esc_html__( 'Dock: letters grow under the pointer', 'refraction' ),
					'magnetic' => esc_html__( 'Magnetic: pulled to the pointer', 'refraction' ),
					'repel' => esc_html__( 'Repel: letters jump away', 'refraction' ),
					'cursor-trail' => esc_html__( 'Cursor trail: letters follow in a row', 'refraction' ),
					'compare' => esc_html__( 'Compare: outline and solid, with a slider', 'refraction' ),
					'hover-fill' => esc_html__( 'Hover fill: an outlined button fills up', 'refraction' ),
					'ripple' => esc_html__( 'Ripple: a press sends out a ring', 'refraction' ),
					'scroll-fill' => esc_html__( 'Scroll fill: fills up while scrolling', 'refraction' ),
				],
			],
		];
	}

	public static function names(): array {
		return array_merge( ...array_map( static function ( $group ) {
			return array_keys( $group['options'] );
		}, self::groups() ) );
	}
}

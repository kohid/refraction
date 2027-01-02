<?php
namespace Refraction\Modules\DualButton\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The looks of the Dual Button. Each is drawn by assets/scss/frontend.scss (`.rf-db--<key>`) and pictured in
 * assets/images/dual-button/<key>.webp (scripts/make-dual-button-pictures.mjs).
 */
class Looks {

	/** How the two stand: 'apart' (each a button of its own), 'joined' (one piece), 'tray' (both in one box). */
	public static function all(): array {
		return [
			'outline' => [ esc_html__( 'Filled and outline', 'refraction' ), 'apart' ],
			'tint' => [ esc_html__( 'Filled and tinted', 'refraction' ), 'apart' ],
			'two-tone' => [ esc_html__( 'Two colors', 'refraction' ), 'apart' ],
			'outlines' => [ esc_html__( 'Two outlines', 'refraction' ), 'apart' ],
			'link' => [ esc_html__( 'Filled and a text link', 'refraction' ), 'apart' ],
			'links' => [ esc_html__( 'Two text links', 'refraction' ), 'apart' ],
			'gradient' => [ esc_html__( 'Gradient', 'refraction' ), 'apart' ],
			'glass' => [ esc_html__( 'Glass', 'refraction' ), 'apart' ],
			'glow' => [ esc_html__( 'Glow', 'refraction' ), 'apart' ],
			'raised' => [ esc_html__( 'Raised', 'refraction' ), 'apart' ],
			'hard-shadow' => [ esc_html__( 'Hard shadow', 'refraction' ), 'apart' ],
			'cut-corners' => [ esc_html__( 'Cut corners', 'refraction' ), 'apart' ],
			'store' => [ esc_html__( 'App store', 'refraction' ), 'apart' ],
			'round' => [ esc_html__( 'Button and round icon', 'refraction' ), 'apart' ],
			'joined' => [ esc_html__( 'Joined', 'refraction' ), 'joined' ],
			'framed' => [ esc_html__( 'One outline', 'refraction' ), 'joined' ],
			'tray' => [ esc_html__( 'In a tray', 'refraction' ), 'tray' ],
			'slant' => [ esc_html__( 'Slanted cut', 'refraction' ), 'joined' ],
			'arrow' => [ esc_html__( 'Arrow cut', 'refraction' ), 'joined' ],
			'overlap' => [ esc_html__( 'Overlapping', 'refraction' ), 'joined' ],
			'ticket' => [ esc_html__( 'Ticket', 'refraction' ), 'joined' ],
			'rules' => [ esc_html__( 'Between two lines', 'refraction' ), 'joined' ],
			'slide' => [ esc_html__( 'Sliding highlight', 'refraction' ), 'tray' ],
			'fill' => [ esc_html__( 'Fills from the middle', 'refraction' ), 'apart' ],
			'light' => [ esc_html__( 'Light follows the pointer', 'refraction' ), 'apart' ],
			'open' => [ esc_html__( 'Opens apart', 'refraction' ), 'joined' ],
		];
	}

	/** Looks that leave the corners to Site Settings and the button's size until someone sets them. */
	const PLAIN = [ 'outline', 'tint', 'two-tone', 'outlines', 'link', 'links', 'fill', 'light' ];

	/** Looks with a line around, between or under. */
	const LINES = [ 'outline', 'outlines', 'link', 'links', 'gradient', 'glass', 'glow', 'hard-shadow', 'store', 'framed', 'ticket', 'rules', 'fill', 'light' ];

	/** Looks whose line is not a button's own color: it has a color setting. */
	const LINE_COLOR = [ 'hard-shadow', 'framed', 'ticket', 'rules', 'store' ];

	/** Looks that stand up from the page. */
	const DEEP = [ 'raised', 'hard-shadow' ];

	/** Looks with something cut: the slant, the arrow, the corner, the notch, how far one lies over the other. */
	const CUT = [ 'cut-corners', 'slant', 'arrow', 'overlap', 'ticket' ];

	/** Looks where both buttons are colored alike: no colors to trade. */
	const ALIKE = [ 'outlines', 'links', 'store', 'round', 'framed', 'ticket', 'rules', 'slide', 'fill', 'light' ];

	/** Looks that always stand close: what is between sits over the seam. */
	const CLOSE = [ 'joined', 'framed', 'slant', 'arrow', 'overlap', 'ticket', 'rules', 'open', 'tray', 'slide' ];
}

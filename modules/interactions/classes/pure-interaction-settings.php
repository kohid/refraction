<?php
namespace Refraction\Modules\Interactions\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The interaction settings, clamped (no WordPress calls, so scripts/test-interactions.php can run it on its own):
 * the site cursor and the page transition (Site Settings > Motion & Cursor) and an element's magnetic pull and cursor
 * label (Advanced > Interactions).
 */
class Pure_Interaction_Settings {

	const CURSORS = [ 'dot-ring', 'ring', 'dot', 'blend', 'trail', 'glow' ];
	const CLICKS = [ 'shrink', 'ripple', 'pulse', 'none' ];
	const TRANSITIONS = [ 'fade', 'slide', 'wipe', 'zoom' ];

	private static function number( $value, float $min, float $max, float $default ): float {
		$value = is_array( $value ) ? ( $value['size'] ?? '' ) : $value;

		if ( ! is_numeric( $value ) ) {
			return $default;
		}

		return max( $min, min( $max, (float) $value ) );
	}

	private static function color( $value, string $default ): string {
		$value = is_string( $value ) ? trim( $value ) : '';

		return preg_match( '/^#[0-9a-fA-F]{3,8}$|^rgba?\([\d\s.,%]+\)$/', $value ) ? $value : $default;
	}

	/** The site cursor for interactions.js, or [] when off. */
	public static function cursor( array $kit ): array {
		$style = $kit['rf_cursor'] ?? '';

		if ( ! in_array( $style, self::CURSORS, true ) ) {
			return [];
		}

		return [
			'style' => $style,
			'color' => self::color( $kit['rf_cursor_color'] ?? '', 'blend' === $style ? '#ffffff' : '#111111' ),
			'size' => (int) self::number( $kit['rf_cursor_size'] ?? '', 16, 80, 36 ),
			'hide' => 'yes' === ( $kit['rf_cursor_hide_system'] ?? '' ),
			'links' => self::switched_on( $kit, 'rf_cursor_links' ),
			'ease' => round( self::number( $kit['rf_cursor_ease'] ?? '', 0.05, 1, 0.2 ), 2 ),
			'click' => in_array( $kit['rf_cursor_click'] ?? '', self::CLICKS, true ) ? $kit['rf_cursor_click'] : 'shrink',
			'stretch' => 'yes' === ( $kit['rf_cursor_stretch'] ?? '' ),
		];
	}

	/** The page transition, or [] when off. */
	public static function transition( array $kit ): array {
		$type = $kit['rf_transition'] ?? '';

		if ( ! in_array( $type, self::TRANSITIONS, true ) ) {
			return [];
		}

		return [
			'type' => $type,
			'duration' => (int) self::number( $kit['rf_transition_duration'] ?? '', 150, 1500, 450 ),
		];
	}

	/** The CSS of a page transition (cross-document View Transitions; browsers without them just change page). */
	public static function transition_css( array $t ): string {
		if ( ! $t ) {
			return '';
		}

		$ms = (int) $t['duration'] . 'ms';
		$ease = 'cubic-bezier(0.22,1,0.36,1)';
		$css = '@view-transition{navigation:auto}'
			. '::view-transition-group(root){animation-duration:' . $ms . '}'
			. '::view-transition-old(root),::view-transition-new(root){animation-duration:' . $ms . ';animation-timing-function:' . $ease . '}';

		switch ( $t['type'] ) {
			case 'slide':
				$css .= '@keyframes rf-vt-out{to{opacity:0;transform:translateY(-4vh)}}@keyframes rf-vt-in{from{opacity:0;transform:translateY(6vh)}}'
					. '::view-transition-old(root){animation-name:rf-vt-out}::view-transition-new(root){animation-name:rf-vt-in}';
				break;
			case 'wipe':
				$css .= '@keyframes rf-vt-wipe{from{clip-path:inset(100% 0 0 0)}to{clip-path:inset(0)}}'
					. '::view-transition-old(root){animation:none}::view-transition-new(root){animation-name:rf-vt-wipe}';
				break;
			case 'zoom':
				$css .= '@keyframes rf-vt-zout{to{opacity:0;transform:scale(.96)}}@keyframes rf-vt-zin{from{opacity:0;transform:scale(1.04)}}'
					. '::view-transition-old(root){animation-name:rf-vt-zout}::view-transition-new(root){animation-name:rf-vt-zin}';
				break;
		}

		return $css . '@media (prefers-reduced-motion:reduce){@view-transition{navigation:none}}';
	}

	const PAGE_MODES = [ 'slide', 'book' ];
	const PAGE_PHONE = [ 'rotate', 'ask', 'stack' ];
	const PAGE_COUNTERS = [ 'number', 'of', '' ];

	/** Pages side by side (Page Settings): the config of pages.js, or [] when off. */
	public static function pages( array $settings ): array {
		$mode = $settings['rf_hp'] ?? '';

		if ( ! in_array( $mode, self::PAGE_MODES, true ) ) {
			return [];
		}

		$pick = static fn( string $key, array $allowed, string $default ) => in_array( $settings[ $key ] ?? null, $allowed, true ) ? $settings[ $key ] : $default;
		$prefix = is_string( $settings['rf_hp_counter_prefix'] ?? null ) ? trim( $settings['rf_hp_counter_prefix'] ) : '';

		return [
			'mode' => $mode,
			'speed' => (int) self::number( $settings['rf_hp_speed'] ?? '', 200, 2500, 'book' === $mode ? 1100 : 900 ),
			'depth' => (int) self::number( $settings['rf_hp_depth'] ?? '', 0, 100, 30 ),
			'arrows' => self::switched_on( $settings, 'rf_hp_arrows' ),
			'counter' => $pick( 'rf_hp_counter', self::PAGE_COUNTERS, 'number' ),
			'prefix' => function_exists( 'mb_substr' ) ? mb_substr( $prefix, 0, 4 ) : substr( $prefix, 0, 4 ),
			'progress' => self::switched_on( $settings, 'rf_hp_progress' ),
			'loop' => 'yes' === ( $settings['rf_hp_loop'] ?? '' ),
			'phone' => $pick( 'rf_hp_phone', self::PAGE_PHONE, 'rotate' ),
			'header' => 'yes' === ( $settings['rf_hp_header'] ?? '' ),
		];
	}

	const SCROLL_EFFECTS = [ 'slide', 'slide-right', 'lift', 'push', 'cover-left', 'cover-right', 'left', 'right', 'split', 'book', 'cube', 'zoom', 'zoom-out', 'fade', 'circle' ];

	/** How the effect follows the scroll. */
	const SCROLL_EFFECT_EASES = [ 'even', 'gentle', 'quick' ];

	/** A switch that is on until it is turned off: the panel saves '' for off (older data may hold 'no'). */
	private static function switched_on( array $settings, string $key ): bool {
		return 'yes' === ( $settings[ $key ] ?? 'yes' );
	}

	/**
	 * A container's scrolling effect (Container > Layout > Scrolling Effect): how it leaves the screen as the page
	 * scrolls down. The config of doors.js, or [] for "as usual".
	 */
	public static function scroll_effect( array $settings ): array {
		$fx = $settings['rf_door'] ?? '';

		// "Fills the screen" (Reveal animation) already holds the container: one of the two, and that one wins.
		if ( ! in_array( $fx, self::SCROLL_EFFECTS, true ) || 'fill' === ( $settings['rf_grow'] ?? '' ) ) {
			return [];
		}

		$corners = $settings['rf_door_corners'] ?? '';
		$corners = is_array( $corners ) ? ( $corners['size'] ?? '' ) : $corners;

		return [
			'fx' => $fx,
			'angle' => (int) self::number( $settings['rf_door_angle'] ?? '', 30, 120, 100 ),
			'shade' => self::switched_on( $settings, 'rf_door_shade' ) ? (int) self::number( $settings['rf_door_shade_strength'] ?? '', 0, 100, 45 ) : 0,
			'phones' => self::switched_on( $settings, 'rf_door_phones' ),
			'depth' => (int) self::number( $settings['rf_door_depth'] ?? '', 0, 100, 30 ),
			'hold' => round( self::number( $settings['rf_door_hold'] ?? '', 0, 2, 0 ), 2 ),
			'length' => round( self::number( $settings['rf_door_length'] ?? '', 1, 3, 1 ), 2 ),
			'ease' => in_array( $settings['rf_door_ease'] ?? '', self::SCROLL_EFFECT_EASES, true ) ? $settings['rf_door_ease'] : 'even',
			'corners' => is_numeric( $corners ) ? (int) max( 0, min( 120, (float) $corners ) ) : null,
		];
	}

	/** An element's own depth when pages slide (Advanced > Interactions), or null for "automatic". */
	public static function page_depth( array $settings ): ?float {
		$value = $settings['rf_hp_depth_own'] ?? '';
		$value = is_array( $value ) ? ( $value['size'] ?? '' ) : $value;

		return is_numeric( $value ) ? round( max( -2, min( 2, (float) $value ) ), 2 ) : null;
	}

	/** An element's magnetic pull for interactions.js, or [] when off. */
	public static function magnetic( array $settings ): array {
		if ( 'yes' !== ( $settings['rf_magnetic'] ?? '' ) ) {
			return [];
		}

		return [
			's' => round( self::number( $settings['rf_magnetic_strength'] ?? '', 0.05, 1, 0.35 ), 2 ),
			'r' => (int) self::number( $settings['rf_magnetic_area'] ?? '', 0, 200, 40 ),
		];
	}

	/** An element's cursor label (a word or two), or ''. */
	public static function label( array $settings ): string {
		$label = is_string( $settings['rf_cursor_label'] ?? null ) ? trim( $settings['rf_cursor_label'] ) : '';

		return function_exists( 'mb_substr' ) ? mb_substr( $label, 0, 24 ) : substr( $label, 0, 24 );
	}
}

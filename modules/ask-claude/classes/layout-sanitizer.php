<?php
namespace Refraction\Modules\AskClaude\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Checks the elements Claude proposes before they reach the editor. Only element types and widgets that exist (and
 * that the user may use) are kept; only settings that are real controls of that element are kept, each cleaned for
 * its control type (choices from the control's own options, numbers, colors, links, and media that is already in the
 * library); ids are made fresh (or kept, for a whole page). Whatever does not pass is dropped and reported, never passed through.
 *
 * The control definitions come in as data (see Widget_Specs), so this class is tested without WordPress:
 * scripts/test-ask-claude.php.
 */
class Layout_Sanitizer {

	const MAX_ELEMENTS = 600;
	const MAX_DEPTH = 8;
	const MAX_TEXT = 20000;

	/** Control types that hold no value. */
	const NO_VALUE = [ 'section', 'tab', 'tabs', 'heading', 'divider', 'raw_html', 'button', 'deprecated_notice', 'alert', 'notice', 'hidden', 'wp_widget', 'code' ];

	/**
	 * Hidden controls that hold data a layout needs, and what each may hold. A nested widget's row `role` (a Pin Board's
	 * heading or footer row: without it the row becomes one more note); and what the editor works out and saves for the
	 * site (0.216.0): the point of a map address and the address it was found for, a PDF's shape, a point on a 3D model,
	 * the elements a Connector joins. Without them a page read and saved again loses its map markers and lines.
	 */
	const KEEP_HIDDEN = [
		'role' => 'key',
		'from_element' => 'key',
		'to_element' => 'key',
		'address_geo' => 'numbers',
		'geo' => 'numbers',
		'place' => 'numbers',
		'pdf_ratio' => 'numbers',
		'address_geo_for' => 'text',
		'geo_for' => 'text',
	];

	/**
	 * Dynamic tags that may be used, by the kind of setting they fill (0.216.0: more than the business details, so a
	 * header, footer or post template can show the site's and the post's own details, and a page keeps its links to other
	 * pages and popups). Never tags that read the address bar, user data or custom fields, nor shortcodes.
	 */
	const TAGS = [
		'text' => [ 'site-title', 'site-tagline', 'page-title', 'post-title', 'post-excerpt', 'post-date', 'post-modified-date', 'post-time', 'post-terms', 'archive-title', 'archive-description', 'author-name', 'author-bio', 'current-date-time' ],
		'url' => [ 'internal-url', 'site-url', 'post-url', 'archive-url', 'author-url', 'popup' ],
		'media' => [ 'site-logo', 'post-featured-image', 'author-avatar' ],
	];

	/** @var callable (string $el_type, string $widget_type) => ?array spec: [ 'controls' => [ name => control ], 'nested' => bool ] */
	private $spec;

	/** @var callable (int $id) => string attachment URL ('' when it is not an image in the library) */
	private $attachment;

	/** @var array [ 'colors' => ids[], 'typography' => ids[] ] */
	private $globals;

	private $count = 0;

	private $ids = [];

	/**
	 * Keep the ids that are given (0.216.0), for a whole page: what points at an element (a Connector, saved styles) still
	 * finds it. Left off when elements are added to a page that may already hold the same ids.
	 *
	 * @var bool
	 */
	public $keep_ids = false;

	/** @var string[] What was dropped, for the summary shown to the user. */
	public $dropped = [];

	/** Settings left out (unknown names, or values that do not fit), for Claude to correct. */
	public $ignored = [];

	public function __construct( callable $spec, callable $attachment, array $globals = [] ) {
		$this->spec = $spec;
		$this->attachment = $attachment;
		$this->globals = $globals;
	}

	/** @return array The cleaned elements (possibly empty). */
	public function elements( $elements, int $depth = 0, string $parent = 'root' ): array {
		$out = [];

		foreach ( is_array( $elements ) ? array_values( $elements ) : [] as $element ) {
			$clean = $this->element( $element, $depth, $parent );

			if ( null !== $clean ) {
				$out[] = $clean;
			}
		}

		return $out;
	}

	private function element( $element, int $depth, string $parent ): ?array {
		if ( ! is_array( $element ) || $depth > self::MAX_DEPTH ) {
			return null;
		}

		if ( ++$this->count > self::MAX_ELEMENTS ) {
			$this->drop( 'elements beyond the limit of ' . self::MAX_ELEMENTS );

			return null;
		}

		$el_type = (string) ( $element['elType'] ?? '' );
		$widget = 'widget' === $el_type ? (string) ( $element['widgetType'] ?? '' ) : '';

		if ( ! in_array( $el_type, [ 'container', 'widget' ], true ) ) {
			$this->drop( 'element type "' . substr( $el_type, 0, 40 ) . '"' );

			return null;
		}

		// A page holds containers; widgets live inside containers.
		if ( 'root' === $parent && 'widget' === $el_type ) {
			$element = [ 'elType' => 'container', 'settings' => [], 'elements' => [ $element ] ];

			return $this->element( $element, $depth, $parent );
		}

		$spec = ( $this->spec )( $el_type, $widget );

		if ( ! is_array( $spec ) ) {
			$this->drop( 'widget "' . substr( $widget, 0, 60 ) . '"' );

			return null;
		}

		$children = (array) ( $element['elements'] ?? [] );
		$nested = 'container' === $el_type || ! empty( $spec['nested'] );
		$out = [
			'id' => $this->id( $this->keep_ids ? ( $element['id'] ?? '' ) : '' ),
			'elType' => $el_type,
			'settings' => $this->settings( (array) ( $element['settings'] ?? [] ), (array) ( $spec['controls'] ?? [] ) ),
			'elements' => $nested ? $this->elements( $children, $depth + 1, $el_type ) : [],
		];

		if ( 'widget' === $el_type ) {
			$out['widgetType'] = $widget;
		} else {
			$out['isInner'] = 'root' !== $parent;
		}

		return $out;
	}

	/** A new id, or the given one when it is an id not used yet. */
	private function id( $given = '' ): string {
		if ( is_string( $given ) && 1 === preg_match( '/^[a-z0-9]{7,8}$/', $given ) && ! isset( $this->ids[ $given ] ) ) {
			$this->ids[ $given ] = true;

			return $given;
		}

		do {
			$id = substr( bin2hex( random_bytes( 4 ) ), 0, 7 );
		} while ( isset( $this->ids[ $id ] ) );

		$this->ids[ $id ] = true;

		return $id;
	}

	/** A setting that is not a control here, or whose value did not fit it: told to Claude, not to the person. */
	private function ignore( string $what ): void {
		if ( count( $this->ignored ) < 60 && ! in_array( $what, $this->ignored, true ) ) {
			$this->ignored[] = $what;
		}
	}

	private function drop( string $what ): void {
		if ( count( $this->dropped ) < 30 && ! in_array( $what, $this->dropped, true ) ) {
			$this->dropped[] = $what;
		}
	}

	const DEVICES = [ '_widescreen', '_laptop', '_tablet_extra', '_tablet', '_mobile_extra', '_mobile', '_phone_lg', '_phone_md', '_phone_sm', '_phone_xs' ];

	/**
	 * The control behind a device copy such as padding_mobile: the editor makes those copies from a control marked
	 * responsive (is_responsive) instead of registering them, so they are not in the list of controls.
	 */
	public static function device_copy_of( string $name, array $controls ): ?array {
		foreach ( self::DEVICES as $suffix ) {
			if ( substr( $name, -strlen( $suffix ) ) !== $suffix ) {
				continue;
			}

			$base = $controls[ substr( $name, 0, -strlen( $suffix ) ) ] ?? null;

			if ( ! is_array( $base ) || ( empty( $base['is_responsive'] ) && ! isset( $base['responsive'] ) ) ) {
				return null;
			}

			// A screen size may have its own type and options (a switch that can be off on phones only: Per_Device).
			return array_merge( $base, (array) ( $base['device_args'][ substr( $suffix, 1 ) ] ?? [] ) );
		}

		return null;
	}

	/** Keeps only real controls, each value cleaned for its type. */
	public function settings( array $settings, array $controls ): array {
		$out = [];

		foreach ( $settings as $name => $value ) {
			$name = (string) $name;

			if ( '__globals__' === $name ) {
				$globals = $this->global_refs( (array) $value, $controls );

				if ( $globals ) {
					$out['__globals__'] = $globals;
				}

				continue;
			}

			if ( '__dynamic__' === $name ) {
				$dynamic = $this->dynamic_refs( (array) $value, $controls );

				if ( $dynamic ) {
					$out['__dynamic__'] = $dynamic;
				}

				continue;
			}

			// An element's own name (Structure panel), which containers hold without having a control for it.
			if ( '_title' === $name && is_string( $value ) ) {
				$out[ $name ] = sanitize_text_field( substr( $value, 0, 200 ) );
				continue;
			}

			$control = $controls[ $name ] ?? self::device_copy_of( $name, $controls );

			if ( is_array( $control ) && 'hidden' === ( $control['type'] ?? '' ) && isset( self::KEEP_HIDDEN[ $name ] ) && is_scalar( $value ) ) {
				$kept = self::hidden_value( (string) $value, self::KEEP_HIDDEN[ $name ] );

				if ( '' !== $kept ) {
					$out[ $name ] = $kept;
				}

				continue;
			}

			if ( ! is_array( $control ) || in_array( $control['type'] ?? '', self::NO_VALUE, true ) ) {
				if ( ! self::is_empty( $value ) && '_id' !== $name ) {
					$this->ignore( $name );
				}

				continue;
			}

			$clean = $this->value( $value, $control );

			if ( null !== $clean ) {
				$out[ $name ] = $clean;

				if ( 'media' === ( $control['type'] ?? '' ) && ! empty( $value['id'] ) && empty( $clean['id'] ) ) {
					$this->ignore( $name . ' (no such file in the library)' );
				}

				// Of several choices only those that exist stay: say which did not.
				if ( ! empty( $control['multiple'] ) && in_array( $control['type'] ?? '', [ 'select', 'select2' ], true ) && is_array( $value ) ) {
					$lost = array_diff( array_filter( preg_replace( '/^(\d+)=.*/s', '$1', array_map( 'strval', array_filter( $value, 'is_scalar' ) ) ), 'strlen' ), (array) $clean );

					if ( $lost ) {
						$this->ignore( $name . ' (no such choice: ' . sanitize_text_field( substr( implode( ', ', $lost ), 0, 120 ) ) . ')' );
					}
				}
			} elseif ( ! self::is_empty( $value ) ) {
				$this->ignore( $name . ' (value)' );
			}
		}

		return $out;
	}

	/** What a hidden setting may hold: a key, numbers (a point, a ratio) or plain text; '' when it is something else. */
	private static function hidden_value( string $value, string $kind ): string {
		if ( 'key' === $kind ) {
			return sanitize_key( $value );
		}

		if ( 'numbers' === $kind ) {
			return 1 === preg_match( '/^-?[\d.]+(\s*[, ]\s*-?[\d.]+){0,5}$/', trim( $value ) ) ? trim( $value ) : '';
		}

		return sanitize_text_field( substr( $value, 0, 300 ) );
	}

	/** An unset value as the editor saves it ('', [], or a size or box with nothing in it): nothing to report. */
	private static function is_empty( $value ): bool {
		if ( ! is_array( $value ) ) {
			return null === $value || '' === $value;
		}

		foreach ( $value as $key => $part ) {
			if ( ! in_array( $key, [ 'unit', 'isLinked', 'library' ], true ) && ! self::is_empty( $part ) ) {
				return false;
			}
		}

		return true;
	}

	/**
	 * Settings shown through a dynamic tag, on settings that take tags: the site's business details (Site Settings >
	 * Business Details: Business Detail on a text setting, Business Link on a link) and the tags in TAGS. Given as
	 * {"tag", "detail", "fallback"?, "before"?, "after"?} or {"tag", <the tag's own settings>}, or as the page builder's
	 * own [refraction-tag ...] text; stored as that text.
	 */
	private function dynamic_refs( array $refs, array $controls ): array {
		$out = [];

		foreach ( $refs as $name => $ref ) {
			$control = $controls[ $name ] ?? null;

			if ( ! is_array( $control ) || empty( $control['dynamic']['active'] ) || self::is_empty( $ref ) ) {
				continue;
			}

			if ( is_string( $ref ) ) {
				$ref = self::tag_text_to_ref( $ref );
			}

			$kind = [ 'text' => 'text', 'textarea' => 'text', 'wysiwyg' => 'text', 'url' => 'url', 'media' => 'media' ][ (string) ( $control['type'] ?? '' ) ] ?? '';

			if ( ! is_array( $ref ) || '' === $kind ) {
				continue;
			}

			$settings = $this->tag_settings( $ref, $kind );

			if ( null === $settings ) {
				$this->ignore( '__dynamic__.' . $name );
				continue;
			}

			$out[ $name ] = sprintf( '[refraction-tag id="%s" name="%s" settings="%s"]', substr( bin2hex( random_bytes( 4 ) ), 0, 7 ), (string) $ref['tag'], urlencode( (string) json_encode( $settings, JSON_FORCE_OBJECT ) ) );
		}

		return $out;
	}

	/** The cleaned settings of a tag, or null when the tag may not be used for this kind of setting. */
	private function tag_settings( array $ref, string $kind ): ?array {
		$tag = (string) ( $ref['tag'] ?? '' );
		$detail = is_scalar( $ref['detail'] ?? '' ) ? (string) ( $ref['detail'] ?? '' ) : '';
		$settings = [];

		if ( 'business-link' === $tag || 'business-detail' === $tag ) {
			$link = 'business-link' === $tag;
			$fields = $link ? \Refraction\Modules\DynamicTags\Classes\Business_Details::link_fields() : \Refraction\Modules\DynamicTags\Classes\Business_Details::FIELDS;

			if ( ( $link ? 'url' : 'text' ) !== $kind || ! in_array( $detail, $fields, true ) ) {
				return null;
			}

			$settings['detail'] = $detail;
			$ref = array_intersect_key( $ref, [ 'fallback' => 1, 'before' => 1, 'after' => 1 ] );
		} elseif ( ! in_array( $tag, self::TAGS[ $kind ], true ) ) {
			return null;
		}

		foreach ( $ref as $key => $value ) {
			if ( 'tag' !== $key && 1 === preg_match( '/^[a-z][a-z0-9_]{0,40}$/', (string) $key ) && is_scalar( $value ) && '' !== trim( (string) $value ) ) {
				$settings[ $key ] = $this->inline( (string) $value );
			}
		}

		return $settings;
	}

	/** The page builder's [refraction-tag ...] text as {"tag", ...settings}, or null. */
	private static function tag_text_to_ref( string $text ) {
		if ( 1 !== preg_match( '/^\[refraction-tag id="[^"]*" name="([a-z0-9-]+)" settings="([^"]*)"\]$/', trim( $text ), $m ) ) {
			return null;
		}

		$settings = json_decode( urldecode( $m[2] ), true );

		return is_array( $settings ) ? [ 'tag' => $m[1] ] + $settings : null;
	}

	/** References to the site's global colors and fonts ("globals/colors?id=primary") on color/typography controls. */
	private function global_refs( array $refs, array $controls ): array {
		$out = [];

		foreach ( $refs as $name => $ref ) {
			$type = ( $controls[ $name ] ?? self::device_copy_of( (string) $name, $controls ) )['type'] ?? '';

			if ( ! is_string( $ref ) || 1 !== preg_match( '#^globals/(colors|typography)\?id=([A-Za-z0-9_-]{1,40})$#', $ref, $m ) ) {
				continue;
			}

			$fits = ( 'colors' === $m[1] && 'color' === $type ) || ( 'typography' === $m[1] && 'popover_toggle' === $type );

			if ( $fits && in_array( $m[2], (array) ( $this->globals[ $m[1] ] ?? [] ), true ) ) {
				$out[ $name ] = $ref;
			} elseif ( $fits ) {
				$this->ignore( '__globals__.' . $name . ' (no such global)' );
			}
		}

		return $out;
	}

	/** @return mixed|null The cleaned value, or null to drop it. */
	public function value( $value, array $control ) {
		switch ( (string) ( $control['type'] ?? '' ) ) {
			case 'text':
			case 'textarea':
				return is_scalar( $value ) ? $this->inline( (string) $value ) : null;

			case 'wysiwyg':
				return is_scalar( $value ) ? wp_kses_post( self::without_code( substr( (string) $value, 0, self::MAX_TEXT ) ) ) : null;

			case 'number':
				return is_numeric( $value ) ? $this->bounded( (float) $value, $control ) : null;

			case 'select':
			case 'choose':
			case 'select2':
			case 'visual_choice':
				return $this->choice( $value, $control );

			case 'switcher':
				$on = (string) ( $control['return_value'] ?? 'yes' );

				// Claude writes "yes" for every switch; a switch whose value is "true" (the Form widget's) must still turn on.
				return $on === $value || true === $value || ( is_string( $value ) && in_array( strtolower( $value ), [ 'yes', 'true', 'on', '1' ], true ) ) ? $on : '';

			case 'popover_toggle':
				// Typography and the like turn on with "custom", others with a value of their own ("transform").
				$on = (string) ( $control['return_value'] ?? '' );

				if ( '' !== $on && 'yes' !== $on ) {
					return in_array( $value, [ $on, 'yes', 'custom' ], true ) ? $on : ( '' === $value ? '' : null );
				}

				return in_array( $value, [ 'custom', 'yes', '' ], true ) ? $value : null;

			case 'color':
				return is_string( $value ) && self::is_color( $value ) ? $value : null;

			case 'slider':
				return $this->slider( $value, $control );

			case 'dimensions':
				return $this->dimensions( $value, $control );

			case 'gaps':
				return $this->gaps( $value, $control );

			case 'url':
				return $this->link( $value );

			case 'media':
				return $this->media( $value, (array) ( $control['media_types'] ?? [] ) );

			case 'gallery':
				return is_array( $value ) ? array_values( array_filter( array_map( [ $this, 'media' ], $value ), function ( $m ) { return ! empty( $m['id'] ); } ) ) : null;

			case 'icons':
				return $this->icon( $value );

			case 'box_shadow':
			case 'text_shadow':
				return $this->shadow( $value );

			// The items of tabs, accordions and other nested widgets (their titles; the content is the child containers).
			case 'repeater':
			case 'nested-elements-repeater':
				return $this->repeater( $value, $control );

			case 'image_dimensions':
				return $this->image_dimensions( $value );

			case 'refraction_autocomplete':
				return self::ids( $value, $control );

			case 'rfb_list_items':
				return $this->list_items( $value );

			case 'font':
			case 'animation':
			case 'hover_animation':
			case 'exit_animation':
			case 'date_time':
				return is_scalar( $value ) ? sanitize_text_field( substr( (string) $value, 0, 200 ) ) : null;

			default:
				return null;
		}
	}

	/** A custom picture size: whole numbers, or empty for "as the picture is". */
	private function image_dimensions( $value ): ?array {
		if ( ! is_array( $value ) ) {
			return null;
		}

		$side = static function ( $size ) {
			return is_numeric( $size ) && $size > 0 ? min( 5000, (int) $size ) : '';
		};

		return [ 'width' => $side( $value['width'] ?? '' ), 'height' => $side( $value['height'] ?? '' ) ];
	}

	/** Chosen posts, terms or people: their ids (one id when the control takes one). @return int[]|int|null */
	private static function ids( $value, array $control ) {
		$ids = array_values( array_unique( array_filter( array_map( static function ( $id ) {
			return is_numeric( $id ) ? (int) $id : 0;
		}, (array) $value ), static function ( $id ) {
			return $id > 0;
		} ) ) );

		if ( isset( $control['multiple'] ) && ! $control['multiple'] ) {
			return $ids[0] ?? null;
		}

		return array_slice( $ids, 0, 100 );
	}

	/** The items inside an Icon List row (Changes with the answers): a line of text and its icon. */
	private function list_items( $value ): ?array {
		if ( ! is_array( $value ) ) {
			return null;
		}

		$out = [];

		foreach ( array_slice( array_values( $value ), 0, 50 ) as $item ) {
			if ( is_array( $item ) && is_scalar( $item['text'] ?? null ) ) {
				$icon = $this->icon( $item['icon'] ?? null );
				$out[] = [ 'text' => $this->inline( (string) $item['text'] ), 'icon' => $icon ?: [ 'value' => '', 'library' => '' ] ];
			}
		}

		return $out;
	}

	/** A box or text shadow: numbers for its offsets, blur and spread, and a color. */
	private function shadow( $value ): ?array {
		if ( ! is_array( $value ) ) {
			return null;
		}

		$out = [];

		foreach ( [ 'horizontal', 'vertical', 'blur', 'spread' ] as $key ) {
			if ( isset( $value[ $key ] ) ) {
				if ( ! is_numeric( $value[ $key ] ) ) {
					return null;
				}

				$out[ $key ] = max( -500, min( 500, (float) $value[ $key ] ) );
			}
		}

		if ( isset( $value['color'] ) ) {
			if ( ! is_string( $value['color'] ) || ! self::is_color( $value['color'] ) ) {
				return null;
			}

			$out['color'] = $value['color'];
		}

		return $out ?: null;
	}

	/** Short text: a few inline tags are allowed (bold, italics, line breaks, spans), nothing else. */
	private function inline( string $text ): string {
		$clean = wp_kses( self::without_code( substr( $text, 0, self::MAX_TEXT ) ), [ 'b' => [], 'strong' => [], 'em' => [], 'i' => [], 'br' => [], 'span' => [ 'class' => [] ] ] );

		// WordPress writes a plain "&" as "&amp;", which would then show in the panel's text field.
		return false === strpos( $text, '&amp;' ) ? str_replace( '&amp;', '&', $clean ) : $clean;
	}

	/** Script, style and similar blocks go with their content (the HTML filters would keep the text inside them). */
	public static function without_code( string $html ): string {
		return (string) preg_replace( '#<(script|style|noscript|template|iframe|object)\b[^>]*>.*?(</\1\s*>|$)#is', '', $html );
	}

	private function bounded( float $number, array $control ) {
		if ( isset( $control['min'] ) && is_numeric( $control['min'] ) ) {
			$number = max( (float) $control['min'], $number );
		}

		if ( isset( $control['max'] ) && is_numeric( $control['max'] ) ) {
			$number = min( (float) $control['max'], $number );
		}

		return floor( $number ) === $number ? (int) $number : $number;
	}

	/**
	 * A choice control's values: its options, and those of its option groups (a select with `groups`).
	 */
	public static function option_keys( array $control ): array {
		$keys = array_keys( (array) ( $control['options'] ?? [] ) );
		foreach ( (array) ( $control['groups'] ?? [] ) as $group ) {
			if ( is_array( $group ) ) {
				$keys = array_merge( $keys, array_keys( (array) ( $group['options'] ?? [] ) ) );
			}
		}

		return array_values( array_unique( array_map( 'strval', $keys ) ) );
	}

	/**
	 * A choice control's values as Claude reads them: one that is an id says what it is ("12=Summer card"), because
	 * nothing else would (0.222.0). A number whose words hold that number already ("3", "400 (Normal)") stays alone.
	 *
	 * @return string[]
	 */
	public static function option_words( array $control ): array {
		$labels = (array) ( $control['options'] ?? [] );

		foreach ( (array) ( $control['groups'] ?? [] ) as $group ) {
			$labels += is_array( $group ) ? (array) ( $group['options'] ?? [] ) : [];
		}

		return array_map( static function ( $key ) use ( $labels ) {
			$label = is_scalar( $labels[ $key ] ?? null ) ? trim( preg_replace( '/[\s|;(){}\[\]=]+/u', ' ', html_entity_decode( wp_strip_all_tags( (string) $labels[ $key ] ), ENT_QUOTES, 'UTF-8' ) ) ) : '';

			return ! ctype_digit( $key ) || (int) $key < 1 || '' === $label || false !== strpos( $label, $key ) ? $key : $key . '=' . mb_substr( $label, 0, 50 );
		}, self::option_keys( $control ) );
	}

	private function choice( $value, array $control ) {
		$options = self::option_keys( $control );
		// "12=Summer card", as option_words() shows it, is 12.
		$id = static function ( $one ) use ( $options ) {
			$one = is_scalar( $one ) ? (string) $one : '';

			return ! in_array( $one, $options, true ) && preg_match( '/^(\d+)=/', $one, $m ) ? $m[1] : $one;
		};
		$value = is_array( $value ) ? array_map( $id, $value ) : ( is_scalar( $value ) ? $id( $value ) : $value );

		if ( ! empty( $control['multiple'] ) && is_array( $value ) ) {
			return array_values( array_intersect( array_map( 'strval', $value ), $options ) );
		}

		return is_scalar( $value ) && in_array( (string) $value, $options, true ) ? (string) $value : null;
	}

	public static function is_color( string $value ): bool {
		return 1 === preg_match( '/^(#[0-9a-fA-F]{3,8}|rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(,\s*[\d.]+%?\s*)?\)|hsla?\(\s*[\d.]+(deg)?\s*,\s*[\d.]+%\s*,\s*[\d.]+%\s*(,\s*[\d.]+%?\s*)?\)|transparent)$/', trim( $value ) );
	}

	private function unit( $unit, array $control, string $fallback = 'px' ): string {
		$units = (array) ( $control['size_units'] ?? [ 'px' ] );

		return is_string( $unit ) && in_array( $unit, $units, true ) ? $unit : ( in_array( $fallback, $units, true ) ? $fallback : (string) reset( $units ) );
	}

	private function slider( $value, array $control ): ?array {
		if ( is_numeric( $value ) ) {
			$value = [ 'size' => $value ];
		}

		if ( ! is_array( $value ) || ! is_numeric( $value['size'] ?? null ) ) {
			return null;
		}

		$size = (float) $value['size'];

		return [ 'unit' => $this->unit( $value['unit'] ?? null, $control ), 'size' => floor( $size ) === $size ? (int) $size : $size, 'sizes' => [] ];
	}

	private function dimensions( $value, array $control ): ?array {
		if ( ! is_array( $value ) ) {
			return null;
		}

		$out = [ 'unit' => $this->unit( $value['unit'] ?? null, $control ) ];

		foreach ( [ 'top', 'right', 'bottom', 'left' ] as $side ) {
			$out[ $side ] = is_numeric( $value[ $side ] ?? null ) ? (string) ( (float) $value[ $side ] + 0 ) : '';
		}

		$out['isLinked'] = count( array_unique( [ $out['top'], $out['right'], $out['bottom'], $out['left'] ] ) ) === 1;

		return $out;
	}

	private function gaps( $value, array $control ): ?array {
		if ( is_numeric( $value ) ) {
			$value = [ 'row' => $value, 'column' => $value ];
		}

		if ( ! is_array( $value ) ) {
			return null;
		}

		// Saved as one size before the control had rows and columns (Pin Board before 0.215.0).
		if ( is_numeric( $value['size'] ?? null ) && ! isset( $value['row'] ) && ! isset( $value['column'] ) ) {
			$value += [ 'row' => $value['size'], 'column' => $value['size'] ];
		}

		$row = is_numeric( $value['row'] ?? null ) ? (string) ( (float) $value['row'] + 0 ) : '';
		$column = is_numeric( $value['column'] ?? null ) ? (string) ( (float) $value['column'] + 0 ) : $row;

		return [ 'column' => $column, 'row' => '' !== $row ? $row : $column, 'isLinked' => $row === $column, 'unit' => $this->unit( $value['unit'] ?? null, $control ) ];
	}

	private function link( $value ): ?array {
		$url = is_array( $value ) ? (string) ( $value['url'] ?? '' ) : ( is_string( $value ) ? $value : '' );
		$url = trim( $url );

		if ( 0 === stripos( $url, 'www.' ) ) {
			$url = 'https://' . $url;
		}

		// Links may point to a page, an anchor on it, mail or phone; nothing that runs script.
		if ( '' !== $url && 1 !== preg_match( '#^(https?://|/|\#|mailto:|tel:)#i', $url ) ) {
			return null;
		}

		return [
			'url' => '#' === substr( $url, 0, 1 ) ? '#' . preg_replace( '/[^A-Za-z0-9_-]/', '', substr( $url, 1 ) ) : esc_url_raw( $url ),
			'is_external' => is_array( $value ) && ! empty( $value['is_external'] ) ? 'on' : '',
			'nofollow' => is_array( $value ) && ! empty( $value['nofollow'] ) ? 'on' : '',
			'custom_attributes' => '',
		];
	}

	/**
	 * Media must already be in the library; its URL is taken from the library, never from the proposal.
	 * A library attachment: an image, or the file types the control asks for (a .glb model, a video).
	 *
	 * @param mixed    $value [ 'id' => attachment id ].
	 * @param string[] $types The control's media_types ('image' when empty).
	 */
	public function media( $value, array $types = [] ): ?array {
		$id = is_array( $value ) ? (int) ( $value['id'] ?? 0 ) : 0;
		$url = $id > 0 ? (string) ( $this->attachment )( $id, $types ?: [ 'image' ] ) : '';

		if ( '' === $url ) {
			// Not an image at all: drop it. Left empty (on purpose, or not in the library): keep it empty, since
			// dropping it would bring back the widget's default placeholder picture.
			return is_array( $value ) ? [ 'id' => '', 'url' => '' ] : null;
		}

		return [ 'id' => $id, 'url' => $url, 'alt' => is_array( $value ) && isset( $value['alt'] ) && is_scalar( $value['alt'] ) ? sanitize_text_field( (string) $value['alt'] ) : '', 'source' => 'library' ];
	}

	private function icon( $value ): ?array {
		if ( ! is_array( $value ) ) {
			return null;
		}

		$library = (string) ( $value['library'] ?? '' );
		$name = is_scalar( $value['value'] ?? '' ) ? (string) ( $value['value'] ?? '' ) : 'x';

		// No icon, on purpose: keep it empty, since dropping it would bring back the control's default icon.
		if ( '' === $name && isset( $value['value'] ) ) {
			return [ 'value' => '', 'library' => '' ];
		}

		if ( in_array( $library, [ 'fa-solid', 'fa-regular', 'fa-brands', 'rficons' ], true ) && 1 === preg_match( '/^(fas|far|fab|rficon) (fa|rficon)-[a-z0-9-]{1,60}$/', $name ) ) {
			return [ 'value' => $name, 'library' => $library ];
		}

		// Refraction's own sets (0.91.0): Solar and Phosphor, only names that exist in the set.
		return Icon_Sets::clean( $library, $name );
	}

	private function repeater( $value, array $control ): ?array {
		if ( ! is_array( $value ) ) {
			return null;
		}

		$fields = [];

		foreach ( (array) ( $control['fields'] ?? [] ) as $key => $field ) {
			$name = is_array( $field ) && isset( $field['name'] ) ? (string) $field['name'] : (string) $key;
			$fields[ $name ] = (array) $field;
		}

		$items = [];
		$used = [];

		foreach ( array_slice( array_values( $value ), 0, 50 ) as $item ) {
			if ( ! is_array( $item ) ) {
				continue;
			}

			// A row keeps its id: styles and settings that name the row follow it.
			$id = is_string( $item['_id'] ?? null ) && 1 === preg_match( '/^[a-z0-9]{7,8}$/', $item['_id'] ) && ! isset( $used[ $item['_id'] ] ) ? $item['_id'] : $this->id();
			$used[ $id ] = true;
			unset( $item['_id'] );
			$items[] = [ '_id' => $id ] + $this->settings( $item, $fields );
		}

		return $items;
	}
}

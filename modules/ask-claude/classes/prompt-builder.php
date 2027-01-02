<?php
namespace Refraction\Modules\AskClaude\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * What Claude is told, shared by the two ways of using Ask Claude:
 * - "API key": Claude_Builder sends it to Anthropic's API with the site's key; Claude looks up controls with tools.
 * - "Claude.ai chat": the person copies one self-contained prompt (with every control listed, since there are no
 *   tools) into their own Claude.ai chat, which their Pro or Max plan pays for, and pastes the JSON answer back.
 *   The site makes no call at all in that mode.
 * Both results go through Layout_Sanitizer (clean()). Plain PHP 7.4, so the chat mode works without the SDK.
 */
class Prompt_Builder {

	/** The longest answer accepted from the chat (a full page is usually 20-80 KB). */
	const MAX_ANSWER = 2000000;

	const INTRO = 'You build web page content inside Refraction, a WordPress page builder, for the person editing this page. You produce elements in Refraction\'s JSON format, which the editor inserts as ordinary, editable elements.';

	const FORMAT = "FORMAT\n- An element is {\"elType\": \"container\"|\"widget\", \"widgetType\": \"<widget name, widgets only>\", \"settings\": {...}, \"elements\": [...]}. Leave \"id\" out for new elements; keep the ids of elements you were given. The setting \"_title\" names an element in the Structure panel (\"Hero\", \"Opening times\").\n- The top level holds containers only. Containers hold widgets and other containers (flex layout: flex_direction row or column, gaps, alignment, padding, background, min height). Widgets have \"elements\": [] unless they are marked [holds containers] in the catalog (tabs, accordions, carousels and similar), whose items are containers.\n- Setting values by control type: text/textarea/wysiwyg strings; select/choose one of the listed options; switcher \"yes\" or \"\"; color \"#rrggbb\" or rgba(); slider {\"unit\": \"px\", \"size\": 24}; dimensions {\"unit\": \"px\", \"top\": \"40\", \"right\": \"20\", \"bottom\": \"40\", \"left\": \"20\"}; gaps {\"unit\": \"px\", \"row\": \"24\", \"column\": \"24\"}; url {\"url\": \"https://...\"}; media {\"id\": <library image id>}; icons {\"value\": \"fas fa-star\", \"library\": \"fa-solid\"}; repeater: a list of objects using the repeater's own fields.\n- Group controls are flat settings with a prefix and a switch: typography needs \"typography_typography\": \"custom\" before typography_font_size and the rest; backgrounds need \"background_background\": \"classic\" before background_color or background_image.\n- Responsive controls also accept a _tablet and a _mobile copy (padding_mobile, flex_direction_mobile...). Use them so every layout works on a phone. A setting listed as name:switcher*[mobile: yes|no] takes those values in its phone copy (\"no\" turns it off there only).\n- Live content: \"__dynamic__\": {\"<setting>\": {\"tag\": \"<name>\"}} fills a setting that takes dynamic content. Text: site-title, site-tagline, page-title, post-title, post-excerpt, post-date, post-terms, archive-title, archive-description, author-name, author-bio, current-date-time. Links: internal-url {\"type\": \"post\", \"post_id\": <id>} for a page of this site (it follows the page when its address changes), site-url, post-url, archive-url, author-url, popup {\"popup_action\": \"open\", \"popup_id\": <id>}. Pictures: site-logo, post-featured-image, author-avatar. Use post, archive and author tags in templates only.";

	const CONTENT = "CONTENT AND DESIGN\n- Write real, specific copy for the subject in the request, in plain sentence case. Do not invent facts about the business: no made-up prices, addresses, phone numbers, client names, testimonials, ratings, awards or statistics. Where such a fact is needed, write a short bracketed placeholder such as [Phone number] and mention it in the summary.\n- Avoid template habits: identical card grids, gradient washes, all-caps labels above every heading, emoji, and filler like \"Lorem ipsum\" or \"Welcome to our website\".\n- Use headings in order (one h1 per page), descriptive link and button text, alt text on images, and enough color contrast to read.\n- Refraction has widgets for scroll scenes: build-scene (a 3D model that assembles while scrolling; it has a built-in sample house) and scroll-sequence (a video or image frames played with the scroll). Use them only when the request calls for that kind of experience.";

	/** The content rules and the design guide, for every mode. */
	public static function design(): string {
		return self::CONTENT . "\n\n" . Design_Guide::text();
	}

	public static function task( string $mode ): string {
		return [
			'page' => 'Build the whole page from the request below. The result replaces the current page content.',
			'section' => 'Build one new section (usually one top-level container) for the request below. It is added to the existing page, so match the page\'s existing style, shown as JSON after the request.',
			'selected' => 'Change the selected element as the request below says. Submit exactly one element (the replacement for it), keeping what the request does not ask to change. The selected element is shown as JSON after the request.',
		][ $mode ];
	}

	/** The request part: the task, the person's description and the current page or element. */
	public static function request( string $mode, string $prompt, string $context, string $images_note ): string {
		return self::task( $mode ) . ( '' !== $images_note ? ' ' . $images_note : '' ) . "\n\nREQUEST:\n" . $prompt . ( '' !== $context ? "\n\nCURRENT " . ( 'selected' === $mode ? 'SELECTED ELEMENT' : 'PAGE' ) . ":\n" . $context : '' );
	}

	private static function styles( Widget_Specs $specs, bool $use_styles ): string {
		$globals = $use_styles ? $specs->globals() : null;

		if ( ! $globals || ( ! $globals['colors'] && ! $globals['typography'] ) ) {
			return '';
		}

		return "SITE STYLES\nUse the site's global colors and fonts instead of raw values, through the \"__globals__\" setting of an element: {\"__globals__\": {\"title_color\": \"globals/colors?id=primary\", \"typography_typography\": \"globals/typography?id=primary\"}}. Available colors: " . wp_json_encode( $globals['colors'] ) . "\nAvailable fonts: " . wp_json_encode( $globals['typography'] );
	}

	/** The system prompt of the API mode, where Claude looks up controls and images with tools. */
	public static function api_system( Widget_Specs $specs, bool $use_styles ): string {
		return implode( "\n\n", array_filter( [
			self::INTRO,
			self::FORMAT . "\n- Use only setting names and option values returned by get_widget_controls; anything else is dropped.",
			"WORKFLOW\n1. Decide the structure. 2. Call get_widget_controls for \"container\" and for each widget you will use (several at once). 3. If the design needs pictures, call list_images and use matching library images; never invent image URLs. If none fit, leave image settings out and say in the summary which pictures to add. 4. Call submit_elements once with the complete result.",
			self::design(),
			self::styles( $specs, $use_styles ),
			$specs->picks(),
			"WIDGET CATALOG (name - title (keywords))\n" . $specs->catalog(),
		] ) );
	}

	/** Settings left out of the chat prompt: rarely wanted in a generated page, and they make the prompt much longer. */
	const CHAT_SKIP = '/^(_transform_|_background_hover_|_mask_|_element_cache|_attributes|_position_description|hide_(desktop|tablet|mobile|laptop|widescreen)|rf_mouse_(?!(track|tilt|tilt_intensity)$)|rf_assets)|(slideshow|_video_|_video$|play_once|privacy_mode)/';

	const DEVICES = [ '_widescreen', '_laptop', '_tablet_extra', '_tablet', '_mobile_extra', '_mobile', '_phone_lg', '_phone_md', '_phone_sm', '_phone_xs' ];

	private static function is_device_copy( string $key ): bool {
		foreach ( self::DEVICES as $suffix ) {
			if ( substr( $key, -strlen( $suffix ) ) === $suffix ) {
				return true;
			}
		}

		return false;
	}

	/** One control as "type(option|option)", with * when it has tablet and mobile copies. */
	private static function short( string $key, array $control, array $all ): string {
		$type = (string) ( $control['type'] ?? '' );
		$out = $type;

		$options = Layout_Sanitizer::option_words( $control );
		if ( $options && in_array( $type, [ 'select', 'choose', 'select2', 'visual_choice' ], true ) ) {
			$out .= '(' . implode( '|', array_slice( $options, 0, 25 ) ) . ( count( $options ) > 25 ? '|... ' . ( count( $options ) - 25 ) . ' more' : '' ) . ')';
		}

		// A slider without units: a bare number says nothing of what it counts. Grow from 90 to 125 is a size in percent, not
		// 6% more (0.228.3).
		if ( 'slider' === $type && empty( $control['size_units'] ) && isset( $control['range']['px']['min'], $control['range']['px']['max'] ) ) {
			$out .= '(' . $control['range']['px']['min'] . '..' . $control['range']['px']['max'] . ')';
		}

		if ( in_array( $type, [ 'repeater', 'nested-elements-repeater' ], true ) && ! empty( $control['fields'] ) ) {
			$fields = [];

			foreach ( (array) $control['fields'] as $field_key => $field ) {
				$name = (string) ( $field['name'] ?? $field_key );

				if ( ! in_array( $field['type'] ?? '', Layout_Sanitizer::NO_VALUE, true ) && ! preg_match( self::CHAT_SKIP, $name ) ) {
					$fields[] = $name . ':' . self::short( $name, (array) $field, [] );
				}
			}

			$out .= '{' . implode( ', ', $fields ) . '}';
		}

		return $out . ( isset( $all[ $key . '_mobile' ] ) || ! empty( $control['is_responsive'] ) ? '*' . self::on_devices( $key, $control, $all ) : '' );
	}

	/** What the tablet and phone copies may be set to when that is not what the control itself takes: "[mobile:(...)]". */
	private static function on_devices( string $key, array $control, array $all ): string {
		$out = [];

		foreach ( [ 'tablet', 'mobile' ] as $device ) {
			$copy = $all[ $key . '_' . $device ] ?? array_merge( $control, (array) ( $control['device_args'][ $device ] ?? [] ) );
			$options = Layout_Sanitizer::option_keys( $copy );

			if ( $options && $options !== Layout_Sanitizer::option_keys( $control ) ) {
				$out[ implode( '|', array_slice( $options, 0, 25 ) ) ][] = $device;
			}
		}

		$text = '';

		foreach ( $out as $options => $devices ) {
			$text .= '[' . implode( ' and ', $devices ) . ': ' . ltrim( $options, '|' ) . ']';
		}

		return $text;
	}

	/**
	 * Sections marked `rf_retired`: settings kept so older pages keep working (the Image widget's Card stack, now the
	 * Image Stack widget), never offered for new work.
	 *
	 * @param array $controls An element's controls.
	 * @return array section id => true
	 */
	public static function retired_sections( array $controls ): array {
		$out = [];

		foreach ( $controls as $key => $control ) {
			if ( 'section' === ( $control['type'] ?? '' ) && ! empty( $control['rf_retired'] ) ) {
				$out[ (string) $key ] = true;
			}
		}

		return $out;
	}

	/**
	 * The controls of one element for the chat prompt: [ name => "type(options)" ] for plain controls, and
	 * [ "@<group type>:<prefix>" => true ] for each group control (typography, background, border...), whose fields
	 * are listed once for all elements. Group fields go into $groups.
	 */
	private static function compact( array $controls, array &$groups ): array {
		$out = [];
		$retired = self::retired_sections( $controls );

		foreach ( $controls as $key => $control ) {
			$key = (string) $key;
			$type = (string) ( $control['type'] ?? '' );

			if ( isset( $retired[ (string) ( $control['section'] ?? '' ) ] ) || in_array( $type, Layout_Sanitizer::NO_VALUE, true ) || self::is_device_copy( $key ) || preg_match( self::CHAT_SKIP, $key ) || ( ! empty( $control['classes'] ) && false !== strpos( (string) $control['classes'], 'refraction-control-type-hidden' ) ) ) {
				continue;
			}

			if ( ! empty( $control['groupType'] ) && ! empty( $control['groupPrefix'] ) && 0 === strpos( $key, (string) $control['groupPrefix'] ) ) {
				$group = (string) $control['groupType'];
				$prefix = (string) $control['groupPrefix'];
				$field = substr( $key, strlen( $prefix ) );

				if ( ! isset( $groups[ $group ][ $field ] ) ) {
					$groups[ $group ][ $field ] = self::short( $key, $control, $controls );
				}

				$out[ '@' . $group . ':' . rtrim( $prefix, '_' ) ] = true;
				continue;
			}

			$out[ $key ] = self::short( $key, $control, $controls );
		}

		return $out;
	}

	private static function line( array $compact ): string {
		$plain = [];
		$groups = [];

		foreach ( $compact as $key => $value ) {
			if ( '@' === $key[0] ) {
				[ $group, $prefix ] = explode( ':', substr( $key, 1 ), 2 );
				$groups[ $group ][] = $prefix;
			} else {
				$plain[] = $key . ':' . $value;
			}
		}

		foreach ( $groups as $group => $prefixes ) {
			$plain[] = $group . ' group: ' . implode( ', ', $prefixes );
		}

		return implode( '; ', $plain );
	}

	/**
	 * Every control of the container and of each widget, one compact line each ("name:type(options)", * when it has
	 * _tablet and _mobile copies). The settings every widget shares (the Advanced tab: margins, motion...) are listed
	 * once, and so are the fields of each kind of group control. $only limits the element lines to some names.
	 */
	public static function controls( Widget_Specs $specs, array $only = [] ): string {
		$groups = [];
		$all = [];

		foreach ( array_keys( $specs->widgets() ) as $name ) {
			$spec = $specs->spec( 'widget', $name );

			if ( $spec ) {
				$all[ $name ] = self::compact( (array) $spec['controls'], $groups );
			}
		}

		$container = $specs->spec( 'container', '' );
		$container = $container ? self::compact( (array) $container['controls'], $groups ) : [];
		$shared = null;

		foreach ( $all as $compact ) {
			$shared = null === $shared ? $compact : array_intersect_assoc( $shared, $compact );
		}

		$shared = (array) $shared;
		$lines = [ 'GROUP FIELDS (a group named P has the settings P_<field>; set its switch field first, e.g. typography: P_typography "custom", background: P_background "classic")' ];

		foreach ( $groups as $group => $fields ) {
			$lines[] = $group . ': ' . implode( '; ', array_map( static function ( $field, $type ) {
				return $field . ':' . $type;
			}, array_keys( $fields ), $fields ) );
		}

		$lines[] = '';
		$lines[] = 'ELEMENT SETTINGS';
		$lines[] = 'shared by every widget: ' . self::line( $shared );

		if ( ! $only || in_array( 'container', $only, true ) ) {
			$lines[] = 'container: ' . self::line( $container );
		}

		foreach ( $all as $name => $compact ) {
			if ( ! $only || in_array( $name, $only, true ) ) {
				$lines[] = $name . ': ' . self::line( array_diff_key( $compact, $shared ) );

				// Asked for by name (the MCP get_widget_controls tool): where each of its own settings is in the panel.
				if ( $only ) {
					$widget = \Refraction\Plugin::$instance->widgets_manager->get_widget_types( $name );

					if ( $widget ) {
						$lines[] = '  where in the panel: ' . self::panel( (array) ( $widget->get_stack( false )['controls'] ?? [] ), array_keys( $compact ) );
					}
				}
			}
		}

		if ( $only ) {
			$lines[] = '';
			$lines[] = 'Where settings go (docs/refraction/settings-tabs.md): Content = what it shows and how it behaves; Style = how it looks, with every element\'s Reveal animation (its own entrance first, off until chosen), Hover animation (a widget\'s classic hover_animation effect is shown there too) and Floating (rf_float); Advanced = place, visibility, code.';
		}

		return implode( "\n", $lines );
	}

	/**
	 * A widget's own settings by tab and section, as the editor shows them: "Tab > Section: id, id | ...". The editor's
	 * moves are applied: sections marked rf_reveal_part go to Style > Reveal animation, classic hover_animation
	 * controls to Style > Hover animation.
	 *
	 * @param array $controls A widget's own controls (its stack: sections keep their tab and label).
	 * @param array $listed   The setting names listed for it (no device copies or group sub-fields).
	 */
	public static function panel( array $controls, array $listed ): string {
		$sections = [];
		$where = [];

		foreach ( $controls as $id => $control ) {
			if ( 'section' === ( $control['type'] ?? '' ) ) {
				$sections[ $id ] = $control;
			}
		}

		foreach ( $controls as $id => $control ) {
			$type = (string) ( $control['type'] ?? '' );
			$section = (string) ( $control['section'] ?? '' );

			if ( ! isset( $sections[ $section ] ) || ! in_array( (string) $id, $listed, true ) ) {
				continue;
			}

			$parent = $sections[ $section ];

			if ( ! empty( $parent['rf_reveal_part'] ) ) {
				$key = 'Style > Reveal animation';
			} elseif ( 'hover_animation' === $type ) {
				$key = 'Style > Hover animation';
			} else {
				$key = ucfirst( (string) ( $parent['tab'] ?? 'content' ) ) . ' > ' . wp_strip_all_tags( (string) ( $parent['label'] ?? $section ) );
			}

			$where[ $key ][] = $id;
		}

		return implode( ' | ', array_map( static function ( $key, $ids ) {
			return $key . ': ' . implode( ', ', $ids );
		}, array_keys( $where ), $where ) );
	}

	/**
	 * The one self-contained prompt of the chat mode: reference data first, then the rules, the request and the
	 * answer format last.
	 *
	 * @param array $request [ prompt, mode, context, use_styles ]
	 */
	public static function chat( Widget_Specs $specs, array $request ): string {
		$images = Widget_Specs::images();

		return implode( "\n\n", array_filter( [
			'# Build page content for Refraction',
			self::INTRO . ' Everything you need is below (no tools are needed): your answer is checked and inserted into the editor as it is.',
			$specs->picks(),
			"WIDGET CATALOG (name - title (keywords))\n" . $specs->catalog(),
			"CONTROLS (setting:type(allowed options, or 90..125: what the number runs between); * = also has _tablet and _mobile copies; 12=Summer card: the value is \"12\", the rest says what it is)\n" . self::controls( $specs ),
			$images ? "IMAGES IN THE MEDIA LIBRARY (use only these ids in media settings; never invent image URLs)\n" . wp_json_encode( $images ) : "IMAGES\nThe media library has no images yet: leave image settings out and say in the summary which pictures to add.",
			self::FORMAT . "\n- Use only setting names and option values listed under CONTROLS; anything else is dropped.",
			self::design(),
			self::styles( $specs, (bool) $request['use_styles'] ),
			'page' === $request['mode'] ? self::page_settings_text( $specs ) : '',
			self::request( $request['mode'], $request['prompt'], $request['context'], 'If images are attached to this message, they are references for layout, colors and mood; do not copy text or logos from them.' ),
			"ANSWER FORMAT\nReply with a single ```json code block and nothing else: no artifact, no file, no explanation before or after it. The block holds one object: {\"elements\": [ ...the elements... ], \"summary\": \"Two or three sentences for the person: what you built and anything they should replace (placeholders, images).\"}" . ( 'selected' === $request['mode'] ? ' "elements" holds exactly one element.' : '' ) . ' If the answer would be very long, keep every item and save elements instead (one image-box or icon-box per card, fewer wrapper containers) rather than stopping halfway: an answer that is cut off cannot be inserted.',
		] ) );
	}

	/**
	 * The JSON in what the person pasted from the chat: a ```json block (the longest one), or the text from the first
	 * bracket to the last. Accepts {"elements": [...], "summary": "..."} or a bare list of elements.
	 *
	 * @return array|null [ 'elements' => array, 'summary' => string ], or null when no JSON can be read.
	 */
	public static function parse_answer( string $text ): ?array {
		$candidates = [];

		if ( preg_match_all( '/```(?:json)?\s*\n(.*?)```/s', $text, $blocks ) ) {
			$candidates = $blocks[1];
			usort( $candidates, static function ( $a, $b ) {
				return strlen( $b ) - strlen( $a );
			} );
		}

		$start = strcspn( $text, '{[' );
		$end = max( (int) strrpos( $text, '}' ), (int) strrpos( $text, ']' ) );

		if ( $start < strlen( $text ) && $end > $start ) {
			$candidates[] = substr( $text, $start, $end - $start + 1 );
		}

		foreach ( $candidates as $candidate ) {
			$data = json_decode( trim( $candidate ), true );

			if ( ! is_array( $data ) ) {
				continue;
			}

			// One element on its own (its "elements" are its children, not the answer's list).
			if ( isset( $data['elType'] ) ) {
				return [ 'elements' => [ $data ], 'summary' => '' ];
			}

			if ( isset( $data['elements'] ) && is_array( $data['elements'] ) ) {
				return [ 'elements' => $data['elements'], 'summary' => is_string( $data['summary'] ?? null ) ? $data['summary'] : '', 'page_settings' => is_array( $data['page_settings'] ?? null ) ? $data['page_settings'] : [] ];
			}

			if ( array_values( $data ) === $data ) {
				return [ 'elements' => $data, 'summary' => '' ];
			}
		}

		return null;
	}

	/**
	 * Cleans proposed elements for a mode.
	 *
	 * @param bool $follow Match the result to Site Settings (Site_Style), as closely as the owner chose.
	 * @return array [ elements, dropped, ok, ignored, site style report ] where ok is false when no widget is left (or, for
	 *               "selected", not exactly one element) and ignored lists the settings left out, for Claude to correct.
	 */
	public static function clean( Widget_Specs $specs, $elements, string $mode, bool $follow = true ): array {
		$sanitizer = new Layout_Sanitizer( [ $specs, 'spec' ], [ Widget_Specs::class, 'image_url' ], $specs->global_ids() );
		// A whole page keeps its ids: what points at an element (a Connector, a button's target) still finds it.
		$sanitizer->keep_ids = 'page' === $mode;
		// A replacement for the selected element may be a widget; elsewhere the top level holds containers.
		$clean = $sanitizer->elements( $elements, 0, 'selected' === $mode ? 'container' : 'root' );

		$style = self::site_style( $specs, $follow );
		$clean = $style->elements( $clean, [ $specs, 'spec' ] );

		return [ $clean, $sanitizer->dropped, self::has_widget( $clean ) && ( 'selected' !== $mode || 1 === count( $clean ) ), $sanitizer->ignored, $style->report() ];
	}

	public static function site_style( Widget_Specs $specs, bool $follow = true ): Site_Style {
		return new Site_Style( $follow ? Site_Report::style( $specs ) : [], $follow ? Key_Store::follow() : 'off' );
	}

	/**
	 * Cleans the page settings of a whole-page answer (only the settings Widget_Specs::page_controls() allows).
	 *
	 * @return array [ settings, ignored ]
	 */
	public static function clean_page( Widget_Specs $specs, $settings ): array {
		$controls = $specs->page_controls();

		if ( ! $controls || ! is_array( $settings ) || ! $settings ) {
			return [ [], is_array( $settings ) ? array_map( 'strval', array_keys( $settings ) ) : [] ];
		}

		$sanitizer = new Layout_Sanitizer( [ $specs, 'spec' ], [ Widget_Specs::class, 'image_url' ], $specs->global_ids() );
		$clean = $sanitizer->settings( $settings, $controls );

		return [ $clean, $sanitizer->ignored ];
	}

	/** The page settings part of a prompt for a whole page ('' when the page has none). */
	public static function page_settings_text( Widget_Specs $specs ): string {
		$controls = $specs->page_controls();

		if ( ! $controls ) {
			return '';
		}

		$groups = [];
		$line = self::line( self::compact( $controls, $groups ) );

		$own = array_filter( array_keys( $controls ), static function ( $key ) {
			return 0 === strpos( (string) $key, 'rf_header_' ) || 0 === strpos( (string) $key, 'rp_' );
		} );

		// A header's or popup's own settings (its position, size, when it opens).
		if ( $own ) {
			return "TEMPLATE SETTINGS (optional)\nAdd \"page_settings\": {...} next to \"elements\" to set the template itself, with these settings only: " . $line;
		}

		return "PAGE SETTINGS (whole page only; optional)\nAdd \"page_settings\": {...} next to \"elements\" to set the page itself, with these settings only: " . $line . "\nUse them for a page-level experience: rf_hp \"slide\" (each top-level container becomes a full-screen page that slides in from the right, with arrows, a big page number and a progress line) or \"book\" (pages turned like a book); rf_loader \"yes\" with rf_loader_style (bar, spinner, counter) and rf_loader_exit (fade, slide, split) for a loading screen; rf_page_scroll \"smooth\"|\"sections\"|\"snap\" for how the page scrolls, rf_live for a moving background behind the whole page, rf_fs* and rf_ft* for floating shapes and text; template \"refraction_canvas\" for a page without the theme's header and footer. Leave them out for an ordinary page.";
	}

	/** Whether any widget is left: empty containers alone (everything in them dropped) are not a result. */
	private static function has_widget( array $elements ): bool {
		foreach ( $elements as $element ) {
			if ( 'widget' === $element['elType'] || self::has_widget( $element['elements'] ?? [] ) ) {
				return true;
			}
		}

		return false;
	}
}

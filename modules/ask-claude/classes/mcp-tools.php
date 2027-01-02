<?php
namespace Refraction\Modules\AskClaude\Classes;

use Refraction\Core\Base\Document;
use Refraction\Modules\Addons\Classes\Registry as Addons;
use Refraction\Modules\ThemeBuilder\Classes\Conditions_Store;
use Refraction\Modules\ThemeBuilder\Module as Theme_Builder;
use Refraction\Plugin;
use Refraction\TemplateLibrary\Source_Local;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The tools of Refraction's MCP server (Mcp_Server). They run as the user of the request (an Application Password),
 * with that user's capabilities; everything written goes through Layout_Sanitizer, like every other Ask Claude
 * result. Pages and templates are only ever written as drafts made through this server (with a secret preview link), or
 * proposed to an existing page for its owner to insert from the Ask Claude panel. Nothing is published.
 */
class Mcp_Tools {

	const STUDY_OF = '_refraction_study_of';

	/** The page or template a draft was copied from (copy_page). */
	const COPY_OF = '_refraction_copy_of';

	/** What save_draft can make besides a page. */
	const TEMPLATES = [ 'header', 'footer', 'single', 'archive', 'search-results', 'error-404', 'popup', 'loop-item', 'section', 'container' ];

	/** The same for what has a builder of its own, where its add-on is on (0.229.0). */
	const BUILDER_TEMPLATES = [ 'rfb-form', 'dashboard', 'user-profile' ];

	/** The same for the store's pages, where WooCommerce is active (0.222.0). */
	const STORE_TEMPLATES = [ 'product-archive', 'product', 'cart', 'checkout', 'purchase-summary', 'my-account' ];

	/**
	 * What a tool does, for the client: its title and whether it reads only, takes something away, or gives the same
	 * result when run again (r, d, i).
	 */
	const HINTS = [
		'get_format' => [ 'How to write elements', 'ri' ],
		'get_site' => [ 'About the site', 'ri' ],
		'list_widgets' => [ 'Widgets', 'ri' ],
		'get_widget_controls' => [ 'Widget settings', 'ri' ],
		'list_icons' => [ 'Search icons', 'ri' ],
		'list_media' => [ 'Media library', 'ri' ],
		'upload_media' => [ 'Add a file to the library', '' ],
		'list_content' => [ 'What the site holds', 'ri' ],
		'list_pages' => [ 'Pages', 'ri' ],
		'list_templates' => [ 'Templates', 'ri' ],
		'get_page' => [ 'Read a page or template', 'ri' ],
		'save_draft' => [ 'Save a draft', 'd' ],
		'copy_page' => [ 'Copy a page to a draft', '' ],
		'edit_draft' => [ 'Change parts of a draft', 'd' ],
		'propose_to_page' => [ 'Offer a result to a page', 'd' ],
		'open_editor' => [ 'Open in Edit Mode', '' ],
		'list_requests' => [ 'Waiting requests', 'i' ],
		'get_request' => [ 'Read a request', 'i' ],
		'answer_request' => [ 'Answer a request', 'd' ],
		'decline_request' => [ 'Decline a request', 'd' ],
	];

	/** @return array[] name => [ description, input schema, callback ]. */
	public static function all(): array {
		$string = [ 'type' => 'string' ];
		$int = [ 'type' => 'integer' ];
		$elements = [ 'type' => 'array', 'items' => [ 'type' => 'object' ], 'description' => 'Element tree in Refraction\'s format (see get_format).' ];

		return [
			'get_format' => [ 'How to write Refraction elements (containers, widgets, setting values, group controls, responsive copies) and the content rules. Read it once before building. With the id of a page or template: that one\'s own settings (a header\'s position and scroll behavior, a popup\'s size and when it opens).', [ 'id' => $int ], 'format' ],
			'get_site' => [ 'The site: Refraction version, address, the global colors and fonts (use them through __globals__), its Site Settings (the text, link, button, picture and field styles and the content width every page has already, and how closely results are made to follow them), the page templates, the screen sizes, which add-ons are on (forms, events, accounts, store: their widgets are in list_widgets only then), whether WooCommerce is active, the templates save_draft can make here, the effects set for the whole site (cursor, page transition, skeletons), the business details (Site Settings > Business Details, shown through __dynamic__ tags), and its origin (converted from the other builder or built with Refraction, with the plugins and settings it carries).', [], 'site' ],
			'list_widgets' => [ 'Ask this before choosing widgets, with for = what you are making: first the jobs of that kind with the Refraction widgets made for them and the effects that suit it (moving backgrounds, entrances, scroll, cursor and hover), then every widget that works on ordinary pages, in groups: name - title (keywords) [holds containers]. With the id of a page or template (a form, a dashboard, a store page\'s design), the ones that work there; for a new template, save it first and ask with its id.', [ 'id' => $int, 'for' => [ 'type' => 'string', 'enum' => array_keys( Widget_Picks::NEEDS ), 'description' => 'What you are making; an account page is profile, a booking page event. Left out: from the id, else page.' ] ], 'widgets' ],
			'get_widget_controls' => [ 'The settings of some widgets and/or "container", compact: name:type(allowed options, or 90..125: what the number of a slider runs between), * when it has _tablet and _mobile copies ([mobile: ...] when those take other values, such as "no" to turn something off there); plus the fields of group controls and the settings every widget shares. Choices that are ids carry their name: 12=Summer card (the value is "12").', [ 'widgets' => [ 'type' => 'array', 'items' => $string ] ], 'controls', [ 'widgets' ] ],
			'list_icons' => [ 'Refraction\'s own icons (Solar and Phosphor) whose names contain the words searched, with the value to use: {"value": "rf-solar rf-solar-<name>", "library": "solar-bold-duotone"} (styles bold-duotone, line-duotone, bold, linear, outline, broken) or {"value": "rf-ph rf-ph-<name>", "library": "phosphor-bold"} (weights regular, bold, fill, duotone, light, thin). Prefer them to Font Awesome.', [ 'search' => $string ], 'icons', [ 'search' ] ],
			'list_media' => [ 'Files in the media library, newest first: id, title, alt, type, size, URL. Media settings take {"id": <id>}.', [ 'search' => $string, 'type' => [ 'type' => 'string', 'enum' => [ 'image', 'video', 'model', 'pdf', 'any' ] ] ], 'media' ],
			'upload_media' => [ 'Adds a file to the media library from a public URL or base64 data (images, video, .glb, PDF). Returns its id.', [ 'url' => $string, 'data' => [ 'type' => 'string', 'description' => 'Base64 file content.' ], 'filename' => $string, 'title' => $string, 'alt' => $string ], 'upload', [ 'filename' ] ],
			'list_content' => [ 'What the site holds that widgets show by id: posts, products, events, their categories and tags, menus. Without kind: the kinds there are and how many of each. With kind (one of those): id, title, status and address, newest first (categories by name), 50 at a time. Use the ids in settings such as query_posts_ids, query_include_term_ids, a widget\'s product, event or categories. Pages, templates and files have their own tools; answers to forms, bookings and orders are never listed.', [ 'kind' => $string, 'search' => $string, 'page' => [ 'type' => 'integer', 'minimum' => 1 ] ], 'content' ],
			'list_pages' => [ 'Pages: id, title, status, address, whether Refraction edits them, and drafts made through this server.', [ 'search' => $string ], 'pages' ],
			'list_templates' => [ 'The site\'s templates (headers, footers, single post, archive, search results, 404, popups, loop items, saved sections...): id, title, type, status, where they show (display conditions, e.g. include/general) and drafts made through this server.', [ 'type' => $string, 'search' => $string ], 'templates' ],
			'get_page' => [ 'A page or template: title, status, template, page settings and its Refraction elements (the full tree as saved). A long page is large: view "outline" gives only each element\'s id, kind, name and first words, and element gives one element with what it holds.', [ 'id' => $int, 'view' => [ 'type' => 'string', 'enum' => [ 'full', 'outline' ] ], 'element' => [ 'type' => 'string', 'description' => 'An element id: only that element.' ] ], 'page', [ 'id' ] ],
			'save_draft' => [ 'Creates (no id) or replaces (id of a draft made here) a draft page, or with type a draft template, with these elements, checked like every Ask Claude result. Returns the preview link (opens without logging in) what was left out, and widget_use: which Refraction widgets do the same job better than the basic ones you used, jobs without a widget, and kinds of effects not used yet. Act on it before showing the person. Replacing keeps the template and page settings when they are left out. Never publishes; a template shows on the site only after its owner publishes it with display conditions.', [ 'id' => $int, 'type' => [ 'type' => 'string', 'enum' => array_merge( [ 'page' ], self::template_types() ), 'description' => 'For a new draft; page when left out.' ], 'title' => $string, 'elements' => $elements, 'template' => [ 'type' => 'string', 'enum' => [ 'canvas', 'full-width', 'default' ] ], 'page_settings' => [ 'type' => 'object', 'description' => 'Optional page settings (pages side by side rf_hp*, loading screen rf_loader*, page background background_*, a header\'s rf_header_*, a popup\'s rp_*): the ones get_format lists.' ] ], 'save_draft', [ 'title', 'elements' ] ],
			'copy_page' => [ 'Makes a draft copy of a page or template (live or not) with everything it has, to change with edit_draft; the original is not touched. Returns its id and preview link.', [ 'id' => $int, 'title' => $string ], 'copy_page', [ 'id' ] ],
			'edit_draft' => [ 'Changes parts of a draft made through this server, in order, all or none; everything else stays as it is. Changes: {"op": "set", "element": id, "settings": {...}, "unset": ["name"]} changes only those settings (unset goes back to the default); {"op": "replace", "element": id, "with": {element}}; {"op": "insert", "parent": id, "position": 0, "elements": [...]}; {"op": "move", "element": id, "parent": id, "position": 0}; {"op": "remove", "element": id}. No parent = the top of the page, no position = at the end. Returns a new preview link, what was left out and widget_use (see save_draft).', [ 'id' => $int, 'title' => $string, 'changes' => [ 'type' => 'array', 'items' => [ 'type' => 'object' ] ], 'page_settings' => [ 'type' => 'object', 'description' => 'Optional page settings to change; the others stay.' ] ], 'edit_draft', [ 'id' ] ],
			'propose_to_page' => [ 'Offers these elements, or a draft made here (draft: its id, with its page settings), to an existing page: they appear as a ready request in that page\'s Ask Claude panel (Claude Code; opened from the WordPress admin bar on that page), for whoever edits the page to put on it. mode page replaces the page, section adds them. It replaces this account\'s earlier proposals for the page that were not inserted.', [ 'page_id' => $int, 'draft' => $int, 'elements' => $elements, 'summary' => $string, 'mode' => [ 'type' => 'string', 'enum' => [ 'page', 'section' ] ], 'page_settings' => [ 'type' => 'object', 'description' => 'Optional page settings, with mode page only (see save_draft).' ] ], 'propose', [ 'page_id', 'summary' ] ],
			'open_editor' => [ 'A link that opens a page (or any post this account may edit) in the page builder\'s Edit Mode in a browser: open it once, within two minutes; it signs that browser in as this account. Use it to see how a page is built in the editor and to check a design in Edit Mode. A page this account may not edit opens as a private draft copy (study_copy_of), refreshed from the page each time; the page itself is never changed.', [ 'id' => $int ], 'open_editor', [ 'id' ] ],
			'list_requests' => [ 'Ask Claude requests waiting for Claude Code (queued, or building for over 30 minutes).', [], 'requests' ],
			'get_request' => [ 'One request\'s full brief (the person\'s description, the page or element, and everything about the widgets). Marks it "Claude is building".', [ 'id' => $int ], 'request', [ 'id' ] ],
			'answer_request' => [ 'Sends the result of a request: {"elements": [...], "summary": "..."}, checked before it is stored. Refused (with the reason) when nothing usable is left; fix and send again.', [ 'id' => $int, 'elements' => $elements, 'summary' => $string ], 'answer', [ 'id', 'elements' ] ],
			'decline_request' => [ 'Declines a request with a note the person sees; a proposal of yours that was not inserted yet is withdrawn from the page\'s panel.', [ 'id' => $int, 'note' => $string ], 'decline', [ 'id', 'note' ] ],
		];
	}

	public static function definitions(): array {
		$out = [];

		foreach ( self::all() as $name => $tool ) {
			[ $title, $does ] = self::HINTS[ $name ];
			$out[] = [
				'name' => $name,
				'title' => $title,
				'description' => $tool[0],
				'inputSchema' => [ 'type' => 'object', 'properties' => (object) $tool[1], 'required' => $tool[3] ?? [] ],
				'annotations' => [
					'title' => $title,
					'readOnlyHint' => false !== strpos( $does, 'r' ),
					'destructiveHint' => false !== strpos( $does, 'd' ),
					'idempotentHint' => false !== strpos( $does, 'i' ),
					// Only upload_media goes elsewhere: to the address it is given.
					'openWorldHint' => 'upload_media' === $name,
				],
			];
		}

		return $out;
	}

	/** @return array [ result data, is error ]. */
	public static function call( string $name, array $args ): array {
		$tools = self::all();

		if ( ! isset( $tools[ $name ] ) ) {
			return [ 'Unknown tool ' . $name, true ];
		}

		foreach ( $tools[ $name ][3] ?? [] as $required ) {
			if ( ! isset( $args[ $required ] ) ) {
				return [ 'Missing argument: ' . $required, true ];
			}
		}

		$result = call_user_func( [ self::class, $tools[ $name ][2] ], $args );

		return is_wp_error( $result ) ? [ $result->get_error_message() . self::dropped_note( $result ), true ] : [ $result, false ];
	}

	private static function dropped_note( \WP_Error $error ): string {
		$data = $error->get_error_data();

		return is_array( $data ) && ! empty( $data['dropped'] ) ? ' Left out: ' . implode( '; ', $data['dropped'] ) : '';
	}

	private static function error( string $message, array $data = [] ): \WP_Error {
		return new \WP_Error( 'refraction_mcp', $message, $data );
	}

	private static function specs( int $post_id = 0, string $type = '' ): Widget_Specs {
		return new Widget_Specs( $post_id, $type );
	}

	/** @return string|\WP_Error */
	private static function format( array $args ) {
		if ( ! empty( $args['id'] ) ) {
			$post = self::readable( (int) $args['id'] );

			if ( is_wp_error( $post ) ) {
				return $post;
			}

			return Prompt_Builder::page_settings_text( self::specs( $post->ID ) ) ?: 'This one has no settings of its own that can be set here.';
		}

		return implode( "\n\n", [ Prompt_Builder::INTRO, Prompt_Builder::FORMAT, Prompt_Builder::design(), Prompt_Builder::page_settings_text( self::specs( (int) get_option( 'page_on_front' ) ?: (int) ( get_posts( [ 'post_type' => 'page', 'posts_per_page' => 1, 'fields' => 'ids' ] )[0] ?? 0 ) ) ), 'Follow the site, so a change in Site Settings changes the page: get_site has its global colors and fonts; a color or a font that is one of them goes in the element\'s "__globals__" ({"title_color": "globals/colors?id=primary", "typography_typography": "globals/typography?id=primary"}) in place of its own value, and what Site Settings already style (get_site > site_settings: headings, body text, buttons, fields, content width) is left unset. Every result is matched to Site Settings when saved; site_style in the answer names the colors and fonts that are not the site\'s. get_site > breakpoints has its screen sizes; each name is a suffix for that size and smaller (padding_tablet, padding_mobile, padding_phone_lg). Keep the page light: a heading, its text, a list and one image or icon are one content-text (text in one Content Text takes about half the elements of two widgets in a container), a list is one icon-list, and a container is there only to lay out or to have a look of its own.', 'Media settings take {"id": <library id>} from list_media (upload files with upload_media first). Settings that take the id of a post, product, event, category or menu: list_content. Section ids (_element_id) make anchors for links like {"url": "#about"}. Motion: rf_reveal* (enter animations, text split, scroll-scrubbed with rf_reveal_trigger "scroll"), rf_scroll_* (parallax presets and scroll effects), rf_sticky (pin), rf_float (gentle endless floating, always or on hover, active or selected). Templates: a header, footer, single, archive, popup or loop-item is a draft too (save_draft with type), built from the theme-* widgets and dynamic tags; get_format with its id lists its own settings. Correct a draft with edit_draft instead of sending it whole again. Build the page with save_draft, open the preview link in a browser, compare it with the reference, and save again until it matches.' ] );
	}

	private static function site(): array {
		$specs = self::specs();

		return [
			'refraction' => REFRACTION_VERSION,
			'url' => home_url( '/' ),
			'globals' => $specs->globals(),
			'site_settings' => Site_Report::look(),
			'templates' => [ 'canvas' => 'Only the page content (no theme header or footer)', 'full-width' => 'Theme header and footer, content full width', 'default' => 'The theme\'s own page template' ],
			'breakpoints' => self::breakpoints_list(),
			'addons' => self::addons(),
			'woocommerce' => class_exists( 'WooCommerce' ),
			'template_types' => self::template_types(),
			'site_effects' => self::site_effects(),
			'business' => self::business(),
			'origin' => \Refraction\Modules\Migration\Classes\Site_Origin::report() + [
				'use' => 'converted = moved from the other builder: it keeps that builder\'s settings, add-on plugins and older element data. Reproduce a problem on a test site with the same plugins and settings, and check the page\'s own saved elements (get_page), before changing code.',
			],
		];
	}

	/** The effects that belong to the whole site: seen here, changed by the owner (0.229.0). */
	private static function site_effects(): array {
		$kit = Plugin::$instance->kits_manager->get_active_kit_for_frontend();
		$get = static function ( string $name ) use ( $kit ): string {
			return (string) $kit->get_settings( $name );
		};

		return [
			'cursor' => $get( 'rf_cursor' ) ?: 'off',
			'page_transition' => $get( 'rf_transition' ) ?: 'off',
			'skeleton_lists' => 'yes' === $get( 'rf_sk_data' ),
			'skeleton_pictures' => 'yes' === $get( 'rf_sk_images' ),
			'use' => 'No tool changes these. When a design would gain from one that is off, say so to the person: Site Settings > Motion & Cursor (dot-ring, ring, dot, blend, trail, glow; fade, slide, wipe, zoom) and Site Settings > Skeleton Loading. rf_cursor_label shows its word on a mouse only, also with the cursor off.',
		];
	}

	/** The add-ons of Refraction > Add-ons whose code is here or that wait for a plugin, and whether each is on. */
	private static function addons(): array {
		$out = [];

		foreach ( Addons::all() as $id => $addon ) {
			$missing = Addons::plugin_missing( $id );

			if ( ! empty( $addon['available'] ) || $missing ) {
				$out[] = [ 'id' => $id, 'title' => $addon['title'], 'contains' => $addon['contains'], 'on' => ! $missing && Addons::is_on( $id ) ] + ( $missing ? [ 'needs' => $missing['name'] ] : [] );
			}
		}

		return $out;
	}

	/** What save_draft can make besides a page on this site. @return string[] */
	private static function template_types(): array {
		$builders = array_intersect( self::BUILDER_TEMPLATES, array_keys( Plugin::$instance->documents->get_document_types() ) );

		return array_merge( self::TEMPLATES, array_values( $builders ), class_exists( 'WooCommerce' ) ? self::STORE_TEMPLATES : [] );
	}

	/** Each active screen size's setting suffix (_tablet, _mobile, ...) and its max width. */
	private static function breakpoints_list(): array {
		$out = [];

		foreach ( \Refraction\Plugin::$instance->breakpoints->get_active_breakpoints() as $name => $breakpoint ) {
			$out[ $name ] = (int) $breakpoint->get_value();
		}

		return $out;
	}

	/** Site Settings > Business Details, and how a design shows them. */
	private static function business(): array {
		$values = [];

		foreach ( \Refraction\Modules\DynamicTags\Classes\Business_Details::from_kit() as $key => $value ) {
			$values[ substr( $key, 9 ) ] = $value;
		}

		return [
			'details' => $values,
			'use' => 'Show a detail with "__dynamic__": {"<text setting>": {"tag": "business-detail", "detail": "<field>", "fallback": "<text shown while the detail is empty>"}} or {"<link setting>": {"tag": "business-link", "detail": "phone|whatsapp|email|address|facebook|instagram"}}; keep the setting itself filled with the same text too. Changes in Site Settings then reach the page.',
		];
	}

	/** @return string|\WP_Error */
	private static function widgets( array $args ) {
		$post = empty( $args['id'] ) ? null : self::readable( (int) $args['id'] );

		if ( is_wp_error( $post ) ) {
			return $post;
		}

		$specs = self::specs( $post ? $post->ID : 0 );
		$kind = (string) ( $args['for'] ?? '' );

		if ( '' !== $kind && ! isset( Widget_Picks::NEEDS[ $kind ] ) ) {
			return self::error( 'for is one of: ' . implode( ', ', array_keys( Widget_Picks::NEEDS ) ) . '.' );
		}

		return implode( "\n\n", array_filter( [ $specs->picks( $kind ), 'ALL WIDGETS HERE', $specs->catalog() ] ) );
	}

	private static function controls( array $args ): string {
		$names = array_values( array_filter( array_map( 'strval', (array) $args['widgets'] ) ) );

		return Prompt_Builder::controls( self::specs( 0, Widget_Specs::ANYWHERE ), $names ?: [ 'container' ] );
	}

	private static function icons( array $args ): array {
		return Icon_Sets::search( sanitize_text_field( (string) $args['search'] ) );
	}

	private static function media( array $args ): array {
		$types = [ 'image' => 'image', 'video' => 'video', 'model' => 'model/gltf-binary', 'pdf' => 'application/pdf' ];
		$type = (string) ( $args['type'] ?? 'any' );
		$query = [ 'post_type' => 'attachment', 'post_status' => 'inherit', 'posts_per_page' => 60, 'orderby' => 'date', 'order' => 'DESC' ];

		if ( isset( $types[ $type ] ) ) {
			$query['post_mime_type'] = $types[ $type ];
		}

		if ( ! empty( $args['search'] ) ) {
			$query['s'] = sanitize_text_field( (string) $args['search'] );
		}

		return array_map( static function ( $post ) {
			$meta = wp_get_attachment_metadata( $post->ID );

			return [ 'id' => $post->ID, 'title' => $post->post_title, 'alt' => (string) get_post_meta( $post->ID, '_wp_attachment_image_alt', true ), 'type' => $post->post_mime_type, 'width' => (int) ( $meta['width'] ?? 0 ), 'height' => (int) ( $meta['height'] ?? 0 ), 'url' => wp_get_attachment_url( $post->ID ) ];
		}, get_posts( $query ) );
	}

	private static function upload( array $args ) {
		if ( ! current_user_can( 'upload_files' ) ) {
			return self::error( 'This account may not upload files.' );
		}

		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/media.php';
		require_once ABSPATH . 'wp-admin/includes/image.php';

		$name = sanitize_file_name( (string) $args['filename'] );

		if ( ! empty( $args['url'] ) ) {
			$tmp = download_url( esc_url_raw( (string) $args['url'] ), 120 );
		} elseif ( ! empty( $args['data'] ) ) {
			$bytes = base64_decode( (string) $args['data'], true ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode
			$tmp = false === $bytes ? self::error( 'data is not base64.' ) : wp_tempnam( $name );

			if ( ! is_wp_error( $tmp ) ) {
				file_put_contents( $tmp, $bytes ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents
			}
		} else {
			return self::error( 'Give url or data.' );
		}

		if ( is_wp_error( $tmp ) ) {
			return $tmp;
		}

		// The normal upload checks apply (allowed file types, sizes).
		$id = media_handle_sideload( [ 'name' => $name, 'tmp_name' => $tmp ], 0, isset( $args['title'] ) ? sanitize_text_field( (string) $args['title'] ) : null );

		if ( is_wp_error( $id ) ) {
			wp_delete_file( $tmp );

			return $id;
		}

		if ( ! empty( $args['alt'] ) ) {
			update_post_meta( $id, '_wp_attachment_image_alt', sanitize_text_field( (string) $args['alt'] ) );
		}

		return [ 'id' => $id, 'type' => get_post_mime_type( $id ), 'url' => wp_get_attachment_url( $id ) ];
	}

	/** @return array|\WP_Error */
	private static function content( array $args ) {
		$kind = (string) ( $args['kind'] ?? '' );

		if ( '' === $kind ) {
			return [ 'kinds' => Site_Content::kinds() ];
		}

		$page = max( 1, (int) ( $args['page'] ?? 1 ) );
		$found = Site_Content::items( $kind, sanitize_text_field( (string) ( $args['search'] ?? '' ) ), $page );

		if ( null === $found ) {
			return self::error( 'There is no kind "' . sanitize_text_field( $kind ) . '" to list. kind is one of: ' . implode( ', ', array_column( Site_Content::kinds(), 'kind' ) ) . '. Pages: list_pages; templates: list_templates; files: list_media.' );
		}

		return [ 'kind' => $kind, 'page' => $page ] + $found + ( $found['total'] > $page * Site_Content::PER_PAGE ? [ 'next_page' => $page + 1 ] : [] );
	}

	private static function pages( array $args ): array {
		$query = [ 'post_type' => 'page', 'post_status' => [ 'publish', 'draft', 'private', 'pending' ], 'posts_per_page' => 60, 'orderby' => 'modified', 'order' => 'DESC' ];

		if ( ! empty( $args['search'] ) ) {
			$query['s'] = sanitize_text_field( (string) $args['search'] );
		}

		$pages = array_filter( get_posts( $query ), static function ( $post ) {
			return current_user_can( 'read_post', $post->ID );
		} );

		return array_values( array_map( static function ( $post ) {
			return [ 'id' => $post->ID, 'title' => $post->post_title, 'status' => $post->post_status, 'url' => get_permalink( $post ), 'refraction' => 'builder' === get_post_meta( $post->ID, '_refraction_edit_mode', true ), 'mcp_draft' => (bool) get_post_meta( $post->ID, Draft_Preview::FLAG, true ) ];
		}, $pages ) );
	}

	private static function templates( array $args ): array {
		$query = [ 'post_type' => Source_Local::CPT, 'post_status' => [ 'publish', 'draft', 'private', 'pending' ], 'posts_per_page' => 100, 'orderby' => 'modified', 'order' => 'DESC' ];

		if ( ! empty( $args['search'] ) ) {
			$query['s'] = sanitize_text_field( (string) $args['search'] );
		}

		if ( ! empty( $args['type'] ) ) {
			$query['meta_key'] = Document::TYPE_META_KEY;
			$query['meta_value'] = sanitize_key( (string) $args['type'] );
		}

		$templates = array_filter( get_posts( $query ), static function ( $post ) {
			// The site's own settings are kept as a template of type "kit".
			return 'kit' !== self::type_of( $post ) && ! is_wp_error( self::readable( $post->ID ) );
		} );

		return array_values( array_map( static function ( $post ) {
			return [ 'id' => $post->ID, 'title' => $post->post_title, 'type' => self::type_of( $post ), 'status' => $post->post_status, 'conditions' => self::conditions( $post->ID ), 'mcp_draft' => (bool) get_post_meta( $post->ID, Draft_Preview::FLAG, true ) ];
		}, $templates ) );
	}

	private static function type_of( \WP_Post $post ): string {
		return 'page' === $post->post_type ? 'page' : (string) get_post_meta( $post->ID, Document::TYPE_META_KEY, true );
	}

	/** Where a template shows once it is published. @return string[] */
	private static function conditions( int $id ): array {
		return Theme_Builder::instance()->get_store()->get_rules( $id );
	}

	/** A page or template this account may read. @return \WP_Post|\WP_Error */
	private static function readable( int $id ) {
		$post = get_post( $id );

		if ( ! $post || ! in_array( $post->post_type, [ 'page', Source_Local::CPT ], true ) || 'kit' === self::type_of( $post ) || ! current_user_can( 'read_post', $id ) ) {
			return self::error( 'No such page or template.' );
		}

		// Templates are part of the design, shown to people who edit.
		return 'page' === $post->post_type || current_user_can( 'edit_posts' ) ? $post : self::error( 'This account may not read templates.' );
	}

	/** A draft made through this server that this account may change. @return \WP_Post|\WP_Error */
	private static function own_draft( int $id ) {
		$post = get_post( $id );

		return $post && 'draft' === $post->post_status && get_post_meta( $id, Draft_Preview::FLAG, true ) && current_user_can( 'edit_post', $id ) ? $post : self::error( 'Only drafts made with save_draft or copy_page can be changed. Leave id out of save_draft to make a new one, or copy the page with copy_page.' );
	}

	private static function saved_elements( int $id ): array {
		$data = json_decode( (string) get_post_meta( $id, '_refraction_data', true ), true );

		return is_array( $data ) ? $data : [];
	}

	private static function saved_settings( int $id ): array {
		$settings = get_post_meta( $id, '_refraction_page_settings', true );

		return is_array( $settings ) ? $settings : [];
	}

	private static function page( array $args ) {
		$post = self::readable( (int) $args['id'] );

		if ( is_wp_error( $post ) ) {
			return $post;
		}

		$elements = self::saved_elements( $post->ID );
		$out = [ 'id' => $post->ID, 'title' => $post->post_title, 'type' => self::type_of( $post ), 'status' => $post->post_status, 'template' => (string) get_page_template_slug( $post->ID ), 'page_settings' => (object) self::saved_settings( $post->ID ) ];

		if ( 'page' !== $post->post_type ) {
			$out['conditions'] = self::conditions( $post->ID );
		}

		if ( ! empty( $args['element'] ) ) {
			$element = Element_Tree::find( $elements, (string) $args['element'] );

			return $element ? [ 'id' => $post->ID, 'elements' => [ $element ] ] : self::error( 'There is no such element on this page.' );
		}

		return $out + ( 'outline' === ( $args['view'] ?? '' ) ? [ 'outline' => Element_Tree::outline( $elements ) ] : [ 'elements' => $elements ] );
	}

	private static function open_editor( array $args ) {
		$id = (int) $args['id'];
		$post = get_post( $id );

		if ( ! Editor_Login::enabled() ) {
			return self::error( 'Editor links are turned off on this site (refraction/ask_claude/editor_login).' );
		}

		if ( ! $post || ! current_user_can( 'read_post', $id ) ) {
			return self::error( 'No such post.' );
		}

		$out = [];

		if ( ! current_user_can( 'edit_post', $id ) ) {
			$copy = self::study_copy( $post );

			if ( is_wp_error( $copy ) ) {
				return $copy;
			}

			$out['study_copy_of'] = $id;
			$out['note'] = 'This account may not edit the page itself, so the link opens a private draft copy of it, made fresh from the page now. Changes there never reach the page.';
			$id = $copy;
		}

		return array_merge( [ 'url' => Editor_Login::issue( get_current_user_id(), $id ), 'expires_in' => Editor_Login::TTL, 'single_use' => true, 'post' => $id, 'editor' => admin_url( 'post.php?post=' . $id . '&action=refraction' ) ], $out );
	}

	/**
	 * A draft copy of a Refraction page this account may read but not edit, owned by this account (one per page,
	 * refreshed from the page each time), so it can be looked at in Edit Mode. Its Refraction data is copied as saved.
	 *
	 * @return int|\WP_Error
	 */
	private static function study_copy( \WP_Post $post ) {
		$type = get_post_type_object( $post->post_type );

		if ( 'builder' !== get_post_meta( $post->ID, '_refraction_edit_mode', true ) || ! $type || ! current_user_can( $type->cap->edit_posts ) ) {
			return self::error( 'This account can not edit this post, and can not make a copy of it to look at.' );
		}

		$found = get_posts( [ 'post_type' => $post->post_type, 'post_status' => 'draft', 'author' => get_current_user_id(), 'meta_key' => self::STUDY_OF, 'meta_value' => (string) $post->ID, 'fields' => 'ids', 'numberposts' => 1 ] );
		$copy = $found ? (int) $found[0] : wp_insert_post( [ 'post_type' => $post->post_type, 'post_status' => 'draft', 'post_title' => 'Study copy: ' . $post->post_title ], true );

		if ( is_wp_error( $copy ) ) {
			return $copy;
		}

		self::copy_onto( $post->ID, $copy );
		update_post_meta( $copy, self::STUDY_OF, $post->ID );

		return $copy;
	}

	/** Copies a post's Refraction data as saved. Not where a template shows, nor what belongs to one post only. */
	private static function copy_onto( int $from, int $to ): void {
		$skip = [ '_refraction_css', Document::CACHE_META_KEY, Conditions_Store::META_KEY, Draft_Preview::KEY, Draft_Preview::FLAG, self::STUDY_OF, self::COPY_OF ];

		foreach ( get_post_meta( $from ) as $key => $values ) {
			if ( ( 0 === strpos( $key, '_refraction_' ) || '_wp_page_template' === $key ) && ! in_array( $key, $skip, true ) ) {
				update_post_meta( $to, $key, wp_slash( maybe_unserialize( $values[0] ) ) );
			}
		}

		delete_post_meta( $to, '_refraction_css' );
		delete_post_meta( $to, Document::CACHE_META_KEY );
		update_post_meta( $to, Draft_Preview::FLAG, 1 );
	}

	private static function copy_page( array $args ) {
		$post = self::readable( (int) $args['id'] );

		if ( is_wp_error( $post ) ) {
			return $post;
		}

		$type = get_post_type_object( $post->post_type );

		if ( 'builder' !== get_post_meta( $post->ID, '_refraction_edit_mode', true ) ) {
			return self::error( 'This page is not built with Refraction, so there is nothing to copy. Make a new draft with save_draft.' );
		}

		if ( ! $type || ! current_user_can( $type->cap->edit_posts ) ) {
			return self::error( 'This account may not create drafts here.' );
		}

		$title = sanitize_text_field( (string) ( $args['title'] ?? '' ) );
		$id = wp_insert_post( [ 'post_type' => $post->post_type, 'post_status' => 'draft', 'post_title' => wp_slash( '' !== $title ? $title : $post->post_title . ' (draft)' ) ], true );

		if ( is_wp_error( $id ) ) {
			return $id;
		}

		self::copy_onto( $post->ID, $id );
		update_post_meta( $id, self::COPY_OF, $post->ID );

		if ( Source_Local::CPT === $post->post_type ) {
			wp_set_object_terms( $id, self::type_of( $post ), Source_Local::TAXONOMY_TYPE_SLUG );
		}

		return [ 'id' => $id, 'copy_of' => $post->ID, 'type' => self::type_of( $post ) ] + self::links( $id );
	}

	/** Where a draft can be seen and edited; the preview link is new each time. */
	private static function links( int $id ): array {
		return [ 'preview' => Draft_Preview::renew( $id ), 'edit' => admin_url( 'post.php?post=' . $id . '&action=refraction' ) ];
	}

	/** Page settings left out, named as such beside the elements'. */
	private static function page_names( array $ignored ): array {
		return array_map( static function ( $name ) {
			return 'page: ' . $name;
		}, $ignored );
	}

	/** Saves a draft's elements and page settings (null: leave the settings as they are). */
	private static function write( int $id, array $elements, ?array $settings ): bool {
		$document = Plugin::$instance->documents->get( $id, false );
		$data = [ 'elements' => $elements ];

		if ( null !== $settings ) {
			$data['settings'] = $settings;
		}

		return $document && false !== $document->save( $data );
	}

	/** What the draft is made of and what of Refraction would do the same better (0.229.0): advice with every save. */
	private static function review( int $id, string $type, array $elements, array $settings ): array {
		return Widget_Picks::review( $elements, $settings, Widget_Picks::kind( $type, Widget_Picks::names( $elements ) ), array_keys( self::specs( $id )->offered() ) );
	}

	private static function save_draft( array $args ) {
		$id = (int) ( $args['id'] ?? 0 );
		$new = ! $id;
		$type = $new ? (string) ( $args['type'] ?? 'page' ) : '';
		$title = sanitize_text_field( (string) $args['title'] );

		if ( ! $new ) {
			$post = self::own_draft( $id );

			if ( is_wp_error( $post ) ) {
				return $post;
			}

			$type = self::type_of( $post );
		} elseif ( 'page' !== $type && ! in_array( $type, self::template_types(), true ) ) {
			return self::error( 'type is page or one of: ' . implode( ', ', self::template_types() ) . '.' . ( in_array( $type, self::STORE_TEMPLATES, true ) ? ' The store\'s pages need WooCommerce, which is not active here.' : '' ) );
		} elseif ( ! current_user_can( 'page' === $type ? 'edit_pages' : 'edit_posts' ) ) {
			return self::error( 'This account may not create ' . ( 'page' === $type ? 'pages.' : 'templates.' ) );
		}

		[ $elements, $dropped, $ok, $ignored, $site_style ] = Prompt_Builder::clean( self::specs( $id, $type ), $args['elements'], 'page' );

		if ( ! $ok ) {
			return self::error( 'No valid element was left after checking. Use only listed widgets and settings.', [ 'dropped' => $dropped ] );
		}

		if ( ! $new ) {
			wp_update_post( [ 'ID' => $id, 'post_title' => wp_slash( $title ) ] );
		} elseif ( 'page' === $type ) {
			$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'draft', 'post_title' => wp_slash( $title ) ], true );

			if ( is_wp_error( $id ) ) {
				return $id;
			}

			update_post_meta( $id, '_refraction_edit_mode', 'builder' );
		} else {
			$document = Plugin::$instance->documents->create( $type, [ 'post_title' => wp_slash( $title ), 'post_status' => 'draft' ] );

			if ( is_wp_error( $document ) ) {
				return $document;
			}

			$id = (int) $document->get_main_id();
		}

		update_post_meta( $id, Draft_Preview::FLAG, 1 );

		// What is left out stays as it was: a draft saved again with other elements keeps its settings and template.
		[ $page_settings, $page_ignored ] = Prompt_Builder::clean_page( self::specs( $id ), $args['page_settings'] ?? [] );
		$settings = isset( $args['page_settings'] ) ? $page_settings : self::saved_settings( $id );

		if ( 'page' === $type ) {
			$templates = [ 'canvas' => 'refraction_canvas', 'full-width' => 'refraction_header_footer', 'default' => 'default' ];
			$settings['template'] = $templates[ $args['template'] ?? '' ] ?? $settings['template'] ?? ( $new ? '' : get_page_template_slug( $id ) ) ?: 'refraction_canvas';
		}

		if ( ! self::write( $id, $elements, $settings ?: null ) ) {
			return self::error( 'The draft could not be saved with this account.' );
		}

		$out = [ 'id' => $id, 'type' => $type ] + self::links( $id ) + [ 'dropped' => $dropped, 'ignored_settings' => array_merge( $ignored, self::page_names( $page_ignored ) ), 'site_style' => $site_style, 'widget_use' => self::review( $id, $type, $elements, $settings ) ];

		if ( in_array( $type, self::BUILDER_TEMPLATES, true ) ) {
			return $out + [ 'note' => [
				'rfb-form' => 'A draft form: its owner publishes it in Refraction > Form Builder; a page shows it with rfb-form-canvas.',
				'dashboard' => 'A draft dashboard. The preview link is seen signed out, so the greeting, records and private figures are left out there: look at those with open_editor.',
				'user-profile' => 'A draft profile page. The preview link is seen signed out: look at the person\'s own view with open_editor.',
			][ $type ] . ' Its owner chooses where it is used; nothing is live yet.' ];
		}

		return 'page' === $type ? $out : $out + [ 'note' => 'A draft template: it shows on the site only after its owner publishes it, with its Display Conditions. Its own settings: get_format with this id.' ];
	}

	private static function edit_draft( array $args ) {
		$id = (int) $args['id'];
		$post = self::own_draft( $id );

		if ( is_wp_error( $post ) ) {
			return $post;
		}

		$specs = self::specs( $id );
		$elements = self::saved_elements( $id );
		$dropped = [];
		$ignored = [];

		if ( ! empty( $args['changes'] ) ) {
			$sanitizer = new Layout_Sanitizer( [ $specs, 'spec' ], [ Widget_Specs::class, 'image_url' ], $specs->global_ids() );
			$style = Prompt_Builder::site_style( $specs );
			[ $elements, $error ] = Element_Tree::apply( $elements, (array) $args['changes'], [
				'settings' => static function ( array $element, array $settings ) use ( $specs, $sanitizer, $style ) {
					$spec = $specs->spec( (string) $element['elType'], (string) ( $element['widgetType'] ?? '' ) );

					$controls = (array) ( $spec['controls'] ?? [] );

					return $style->settings( $sanitizer->settings( $settings, $controls ), $controls, true );
				},
				'elements' => static function ( array $raw, bool $top ) use ( $specs, $sanitizer, $style ) {
					return $style->elements( $sanitizer->elements( $raw, 0, $top ? 'root' : 'container' ), [ $specs, 'spec' ] );
				},
				'holds' => static function ( array $element ) use ( $specs ) {
					return ! empty( $specs->spec( (string) $element['elType'], (string) ( $element['widgetType'] ?? '' ) )['nested'] );
				},
			] );

			if ( '' !== $error ) {
				return self::error( $error, [ 'dropped' => $sanitizer->dropped ] );
			}

			$dropped = $sanitizer->dropped;
			$ignored = $sanitizer->ignored;
		} elseif ( empty( $args['page_settings'] ) && empty( $args['title'] ) ) {
			return self::error( 'Give changes, page_settings or title.' );
		}

		$settings = null;

		if ( ! empty( $args['page_settings'] ) ) {
			[ $page_settings, $page_ignored ] = Prompt_Builder::clean_page( $specs, $args['page_settings'] );
			$settings = array_merge( self::saved_settings( $id ), $page_settings );
			$ignored = array_merge( $ignored, self::page_names( $page_ignored ) );
		}

		if ( ! empty( $args['title'] ) ) {
			wp_update_post( [ 'ID' => $id, 'post_title' => wp_slash( sanitize_text_field( (string) $args['title'] ) ) ] );
		}

		if ( ! self::write( $id, $elements, $settings ) ) {
			return self::error( 'The draft could not be saved with this account.' );
		}

		return [ 'id' => $id ] + self::links( $id ) + [ 'dropped' => $dropped, 'ignored_settings' => $ignored ] + ( isset( $style ) ? [ 'site_style' => $style->report() ] : [] ) + [ 'widget_use' => self::review( $id, self::type_of( $post ), $elements, $settings ?? self::saved_settings( $id ) ) ];
	}

	private static function propose( array $args ) {
		$page = get_post( (int) $args['page_id'] );
		$mode = 'section' === ( $args['mode'] ?? 'page' ) ? 'section' : 'page';

		if ( ! $page || ! Job_Queue::can_build() ) {
			return self::error( 'No such page, or this account may not propose content.' );
		}

		if ( Source_Local::CPT === $page->post_type ) {
			return self::error( 'A template takes no proposals. Copy it with copy_page (or make one with save_draft and type), change the draft, and let its owner publish it.' );
		}

		$raw = $args['elements'] ?? null;
		$raw_settings = $args['page_settings'] ?? [];

		if ( ! empty( $args['draft'] ) ) {
			$draft = self::own_draft( (int) $args['draft'] );

			if ( is_wp_error( $draft ) ) {
				return $draft;
			}

			$raw = self::saved_elements( $draft->ID );
			// Only what may be set on a page is offered; the rest of a copied page's settings is on the page already.
			$raw_settings = $raw_settings ?: array_intersect_key( self::saved_settings( $draft->ID ), self::specs( $page->ID )->page_controls() );
		}

		if ( ! $raw ) {
			return self::error( 'Give elements, or draft: the id of a draft made here.' );
		}

		[ $elements, $dropped, $ok, $ignored, $site_style ] = Prompt_Builder::clean( self::specs( $page->ID ), $raw, $mode );

		if ( ! $ok ) {
			return self::error( 'No valid element was left after checking.', [ 'dropped' => $dropped ] );
		}

		// A proposal shows in the Ask Claude panel of whoever edits that page.
		$id = Job_Queue::create( $page->ID, [ 'prompt' => (string) $args['summary'], 'mode' => $mode, 'context' => '', 'use_styles' => false, 'target' => '', 'proposal' => true ] );

		if ( is_wp_error( $id ) ) {
			return $id;
		}

		[ $page_settings, $page_ignored ] = 'page' === $mode ? Prompt_Builder::clean_page( self::specs( $page->ID ), $raw_settings ) : [ [], [] ];
		Job_Queue::move( Job_Queue::get( $id ), 'result', [ 'elements' => $elements, 'summary' => sanitize_textarea_field( (string) $args['summary'] ), 'dropped' => $dropped, 'page_settings' => $page_settings ] );

		// A newer proposal for the page replaces the ones this account offered before that nobody inserted yet (0.148.0),
		// so the panel never offers an outdated version.
		$replaced = [];

		foreach ( self::waiting_proposals( $page->ID ) as $old ) {
			if ( $old['id'] !== $id ) {
				Job_Queue::delete( $old['id'] );
				$replaced[] = $old['id'];
			}
		}

		return [ 'request' => $id, 'state' => 'ready', 'dropped' => $dropped, 'ignored_settings' => array_merge( $ignored, self::page_names( $page_ignored ) ), 'site_style' => $site_style, 'replaced' => $replaced ];
	}

	/** This account's proposals for a page that are ready and not inserted yet. @return array[] */
	private static function waiting_proposals( int $page_id ): array {
		return array_values( array_filter( Job_Queue::find( [ 'post_id' => $page_id, 'author' => get_current_user_id(), 'states' => [ 'ready' ] ] ), static function ( $job ) {
			return ! empty( $job['proposal'] );
		} ) );
	}

	private static function rest( string $method, string $route, array $params = [] ) {
		$request = new \WP_REST_Request( $method, '/' . Queue_Rest::NS . Queue_Rest::BASE . $route );

		foreach ( $params as $key => $value ) {
			$request->set_param( $key, $value );
		}

		$response = rest_do_request( $request );

		return $response->is_error() ? $response->as_error() : $response->get_data();
	}

	private static function requests() {
		return self::rest( 'POST', '/watch' );
	}

	private static function request( array $args ) {
		$id = (int) $args['id'];
		$start = self::rest( 'POST', '/' . $id . '/start' );
		$brief = self::rest( 'GET', '/' . $id . '/brief' );

		return is_wp_error( $brief ) ? $brief : $brief + [ 'started' => ! is_wp_error( $start ) ];
	}

	private static function answer( array $args ) {
		return self::rest( 'POST', '/' . (int) $args['id'] . '/result', [ 'answer' => wp_json_encode( [ 'elements' => $args['elements'], 'summary' => (string) ( $args['summary'] ?? '' ) ] ) ] );
	}

	private static function decline( array $args ) {
		$job = Job_Queue::get( (int) $args['id'] );

		// A proposal this account offered and nobody inserted yet is withdrawn (0.148.0): it leaves the page's panel.
		if ( $job && ! empty( $job['proposal'] ) && 'ready' === $job['state'] && (int) $job['author'] === get_current_user_id() ) {
			Job_Queue::delete( $job['id'] );

			return [ 'withdrawn' => $job['id'] ];
		}

		return self::rest( 'POST', '/' . (int) $args['id'] . '/decline', [ 'note' => (string) $args['note'] ] );
	}
}

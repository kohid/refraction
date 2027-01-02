<?php
namespace Refraction\Modules\AskClaude\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Which of Refraction's widgets and effects fit what is being made (0.229.0, asked by the owner: Claude kept to headings,
 * texts and icon boxes while a widget for the job was there). text() is read before building (list_widgets, the catalog
 * of Ask Claude), review() comes back with every saved draft. Plain data and arrays: tested by scripts/test-ask-claude.php;
 * scripts/check-design-skill.mjs looks that every widget and setting named here exists.
 *
 * Not translated: it is read by Claude.
 */
class Widget_Picks {

	/** What is made => its jobs => the widgets that do them, best first. A widget that is not on the site is left out. */
	const NEEDS = [
		'page' => [
			'Open the page' => [ 'refraction-timed-slides', 'refraction-slides', 'refraction-scroll-gallery', 'refraction-scroll-container', 'refraction-floating-container', 'refraction-showcase-wheel', 'refraction-animated-headline', 'refraction-text-effects', 'scroll-sequence' ],
			'Say something: a heading with its text, list, icon or photo' => [ 'content-text', 'refraction-blockquote', 'text-path' ],
			'Offer three to eight things' => [ 'refraction-accordion-panels', 'refraction-scroll-container', 'refraction-dynamic-container', 'refraction-dynamic-tabs', 'refraction-flip-box', 'refraction-focus-stack', 'refraction-ring-diagram', 'refraction-call-to-action' ],
			'Show photos or video' => [ 'refraction-scroll-gallery', 'refraction-image-stack', 'refraction-gallery', 'refraction-media-carousel', 'refraction-nested-carousel', 'refraction-video-playlist', 'refraction-flip-book' ],
			'Explain a product or place' => [ 'refraction-hotspot', 'refraction-before-after', 'refraction-device-showcase', 'refraction-phone-showcase', 'product-viewer', 'build-scene' ],
			'Explain steps or a history' => [ 'refraction-connector-steps', 'refraction-timeline', 'refraction-scroll-container', 'refraction-pin-board', 'refraction-connector' ],
			'Prove it' => [ 'refraction-reviews', 'refraction-testimonial-carousel', 'refraction-marquee', 'counter' ],
			'Prices' => [ 'refraction-price-table', 'refraction-price-list', 'refraction-countdown' ],
			'Answer questions' => [ 'nested-accordion', 'refraction-dynamic-tabs', 'refraction-accordion-panels' ],
			'News and projects' => [ 'blog-posts', 'blog-archive', 'loop-grid', 'loop-carousel', 'portfolio', 'taxonomy-filter' ],
			'Act: ask, book, buy, sign in' => [ 'rfb-form-canvas', 'refraction-booking-calendar', 'refraction-events-list', 'refraction-store-grid', 'refraction-login-register', 'refraction-animated-button', 'refraction-dual-button' ],
			'Find the way on a long page' => [ 'refraction-table-of-contents', 'refraction-progress-tracker', 'refraction-off-canvas', 'google_maps' ],
		],
		'form' => [
			'Split it in steps, or group it' => [ 'rfb-steps', 'rfb-field-group', 'rfb-field-repeater' ],
			'Who it is' => [ 'rfb-field-name', 'rfb-field-email', 'rfb-field-phone', 'rfb-field-address', 'rfb-field-country', 'rfb-field-account', 'rfb-social' ],
			'Choose, with pictures, prices and details' => [ 'rfb-field-choice_set', 'rfb-field-checkbox', 'rfb-field-radio', 'rfb-field-select', 'rfb-field-toggle', 'rfb-field-rating' ],
			'When and where' => [ 'rfb-field-space', 'rfb-field-date', 'rfb-field-time', 'rfb-field-datetime' ],
			'How many, how much' => [ 'rfb-field-number', 'rfb-field-currency', 'rfb-field-promo', 'rfb-field-total' ],
			'Show and sign' => [ 'rfb-field-file', 'rfb-field-signature', 'rfb-field-textarea', 'rfb-field-url' ],
			'See what it costs, and pay' => [ 'rfb-itemization', 'rfb-summary', 'rfb-price', 'rfb-field-payment' ],
			'Send' => [ 'rfb-submit', 'refraction-animated-button' ],
			'Help beside the fields' => [ 'content-text', 'nested-accordion', 'rfb-badge' ],
		],
		'event' => [
			'Find one' => [ 'refraction-event-calendar', 'refraction-events-list' ],
			'One event' => [ 'refraction-event-details', 'refraction-event-gallery', 'refraction-event-button', 'refraction-countdown', 'google_maps' ],
			'Book a space and a time' => [ 'refraction-booking-calendar', 'rfb-form-canvas' ],
			'The day, the speakers, the questions' => [ 'refraction-timeline', 'refraction-dynamic-tabs', 'refraction-accordion-panels', 'refraction-pin-board', 'nested-accordion' ],
			'The mood' => [ 'refraction-timed-slides', 'refraction-scroll-gallery', 'refraction-image-stack', 'refraction-marquee', 'refraction-video-playlist' ],
			'Tell others' => [ 'refraction-share-buttons' ],
		],
		'dashboard' => [
			'Greet, and what to do first' => [ 'refraction-dash-welcome', 'refraction-dash-actions', 'refraction-dash-checklist' ],
			'The figures' => [ 'refraction-stat-card', 'refraction-dash-goal', 'refraction-chart', 'refraction-dash-breakdown', 'refraction-dash-heatmap' ],
			'What is coming and what happened' => [ 'refraction-dash-schedule', 'refraction-dash-feed', 'refraction-event-calendar' ],
			'Work through records' => [ 'refraction-records-table', 'refraction-dash-board', 'refraction-data-table' ],
			'One record, opened beside the list' => [ 'refraction-sidebar-panel', 'refraction-record-details', 'refraction-record-status', 'refraction-record-actions', 'refraction-record-reference', 'refraction-record-itemization', 'refraction-record-total-amount' ],
			'Many views in one place' => [ 'refraction-dynamic-tabs', 'refraction-off-canvas' ],
			'Who is signed in' => [ 'refraction-profile-menu', 'refraction-user-photo', 'refraction-user-name' ],
		],
		'profile' => [
			'Who this is' => [ 'refraction-profile-header', 'refraction-profile-card', 'refraction-user-cover', 'refraction-user-photo', 'refraction-user-name', 'refraction-user-since' ],
			'Their details, and changing them' => [ 'refraction-profile-details', 'refraction-user-edit', 'refraction-user-field' ],
			'Finish the profile' => [ 'refraction-profile-completion', 'refraction-dash-checklist' ],
			'Bookings, orders, messages' => [ 'refraction-profile-activity', 'refraction-store-account', 'refraction-user-stat', 'refraction-store-wishlist' ],
			'Password and privacy' => [ 'refraction-profile-security' ],
			'Move between the parts' => [ 'refraction-profile-menu', 'refraction-dynamic-tabs', 'refraction-user-logout' ],
			'For someone who is not signed in' => [ 'refraction-login-register' ],
		],
		'store' => [
			'Find a product' => [ 'refraction-store-search', 'refraction-store-filters', 'refraction-store-categories', 'refraction-store-category-head' ],
			'The products' => [ 'refraction-store-grid', 'refraction-store-wishlist' ],
			'One product: see it' => [ 'refraction-store-gallery', 'product-viewer', 'refraction-hotspot', 'refraction-before-after' ],
			'One product: buy it' => [ 'refraction-store-buy', 'refraction-store-countdown', 'refraction-store-reviews' ],
			'The cart' => [ 'refraction-store-cart-button', 'refraction-store-cart', 'refraction-store-cart-lines', 'refraction-store-cart-totals', 'refraction-store-cart-code', 'refraction-store-cart-suggest', 'refraction-store-cart-empty', 'refraction-store-cart-pay', 'refraction-store-progress' ],
			'Pay' => [ 'refraction-store-checkout', 'refraction-store-steps' ],
			'After the order' => [ 'refraction-store-thanks', 'refraction-store-order-head', 'refraction-store-order-steps', 'refraction-store-order-items', 'refraction-store-order-totals', 'refraction-store-order-pay', 'refraction-store-order-where' ],
			'The customer' => [ 'refraction-store-account', 'refraction-store-account-menu', 'refraction-store-account-page' ],
			'Why buy here' => [ 'refraction-marquee', 'refraction-accordion-panels', 'refraction-reviews', 'nested-accordion' ],
		],
		'header' => [
			'Who it is' => [ 'theme-site-logo', 'theme-site-title' ],
			'The menu' => [ 'refraction-nav-menu', 'refraction-tabbed-menu', 'refraction-mega-menu', 'refraction-off-canvas' ],
			'Act' => [ 'refraction-animated-button', 'refraction-dual-button', 'refraction-store-cart-button', 'refraction-store-search', 'theme-search-form', 'refraction-profile-menu', 'refraction-login-register' ],
			'A line of news' => [ 'refraction-marquee', 'refraction-countdown' ],
		],
		'footer' => [
			'Who and where' => [ 'theme-site-logo', 'content-text', 'google_maps', 'social-icons' ],
			'The pages' => [ 'refraction-nav-menu', 'theme-sitemap', 'nested-accordion' ],
			'One last step' => [ 'rfb-form-canvas', 'refraction-animated-button', 'refraction-dual-button', 'refraction-marquee', 'refraction-text-effects' ],
		],
		'post' => [
			'The story' => [ 'theme-post-title', 'theme-post-info', 'theme-featured-image', 'theme-post-content', 'theme-breadcrumbs' ],
			'Find the way in it' => [ 'refraction-table-of-contents', 'refraction-progress-tracker' ],
			'After it' => [ 'theme-author-box', 'refraction-share-buttons', 'theme-post-navigation', 'theme-post-comments' ],
			'More to read' => [ 'blog-posts', 'blog-archive', 'loop-grid', 'loop-carousel', 'taxonomy-filter', 'theme-archive-title', 'theme-search-form' ],
		],
	];

	/** The kinds of effects: what they are for and their settings. The pattern finds them in a saved page. */
	const EFFECTS = [
		'background' => [ 'a surface that is alive', 'rf_live (moving background; rf_live_palette "site", rf_live_where "edges" behind text), rf_texture, rf_grain, rf_fs (floating shapes), rf_ft (floating words), rf_blob, rf_glass over them', '/^rf_(live|texture|grain|fs|ft|blob|glass)$/' ],
		'entrance' => [ 'things arrive', 'rf_reveal on one element, rf_reveal_children with rf_reveal_stagger on a row, rf_reveal_text on one heading; on the page rf_loader (a loading screen)', '/^rf_(reveal|reveal_children|reveal_text|loader)$/' ],
		'scroll' => [ 'the page answers the scroll', 'rf_scroll_preset (parallax), rf_sticky with rf_sticky_parent, rf_grow, rf_door; on the page rf_page_scroll "smooth"|"sections", rf_page_scroll_dots, rf_page_scroll_line (how far you are), rf_hp (pages side by side)', '/^rf_(scroll_preset|sticky|grow|door|page_scroll|page_scroll_dots|page_scroll_line|hp)$/' ],
		'pointer' => [ 'the page answers the cursor and the finger', 'rf_hover_fx (lift, tilt, jelly...) with rf_hover_target, rf_magnetic on the main button, rf_cursor_label (a word in the cursor, "View"), rf_mouse_tilt, rf_mouse_track, rf_live_pointer', '/^rf_(hover_fx|magnetic|cursor_label|mouse_tilt|mouse_track|live_pointer)$/' ],
		'shape' => [ 'an edge that is not a rectangle', 'rf_mask (a shape for a picture or container), shape_divider_top and shape_divider_bottom between sections', '/^(rf_mask|shape_divider_(top|bottom))$/' ],
		'floating' => [ 'a small thing that drifts', 'rf_float on a badge, a picture or a shape; one or two on a page', '/^rf_float$/' ],
	];

	/** What people fill in or work with every day stays still: these are for it, the rest of EFFECTS is not. */
	const CALM = [
		'background' => 'rf_live "soft" with a low rf_live_opacity behind the card, never under the fields or tables; rf_texture; rf_glass on a bar',
		'entrance' => 'rf_reveal_children once, short (rf_reveal_duration 400); never on a field or a figure people wait for',
		'scroll' => 'rf_sticky "top" with rf_sticky_parent for a summary, totals or a menu beside a long column',
		'pointer' => 'rf_hover_fx "lift" on cards that are links, rf_magnetic on the one main button',
	];

	const QUIET = [ 'form', 'dashboard', 'profile' ];

	/** What a saved template is for. A section, popup or loop item is a part of something else: no kind. */
	const KINDS = [
		'page' => 'page', 'rfb-form' => 'form', 'dashboard' => 'dashboard', 'user-profile' => 'profile', 'refraction-event' => 'event',
		'product' => 'store', 'product-archive' => 'store', 'cart' => 'store', 'checkout' => 'store', 'purchase-summary' => 'store', 'my-account' => 'store',
		'header' => 'header', 'footer' => 'footer', 'single' => 'post', 'archive' => 'post', 'search-results' => 'post', 'error-404' => 'page',
	];

	/** Basic widget => [ from how many, what it may be better as, the widgets ]. */
	const BETTER = [
		'text-editor' => [ 2, 'a heading and its text are one', [ 'content-text' ] ],
		'heading' => [ 8, 'one of them can move, or hold its text too', [ 'refraction-animated-headline', 'refraction-text-effects', 'content-text' ] ],
		'image' => [ 3, 'several pictures together', [ 'refraction-scroll-gallery', 'refraction-image-stack', 'refraction-gallery', 'refraction-before-after', 'refraction-hotspot' ] ],
		'icon-box' => [ 3, 'a row of things to choose from', [ 'refraction-accordion-panels', 'refraction-dynamic-container', 'refraction-flip-box', 'refraction-connector-steps' ] ],
		'image-box' => [ 3, 'a row of things to choose from', [ 'refraction-accordion-panels', 'refraction-dynamic-container', 'refraction-focus-stack', 'refraction-showcase-wheel' ] ],
		'icon-list' => [ 3, 'steps, hours or prices', [ 'refraction-connector-steps', 'refraction-timeline', 'refraction-price-list' ] ],
		'button' => [ 2, 'two side by side are one pair, and the main action can move', [ 'refraction-dual-button', 'refraction-animated-button' ] ],
		'testimonial' => [ 1, 'what people say', [ 'refraction-reviews', 'refraction-testimonial-carousel' ] ],
		'image-carousel' => [ 1, 'pictures that move', [ 'refraction-media-carousel', 'refraction-timed-slides', 'refraction-showcase-wheel' ] ],
		'image-gallery' => [ 1, 'a gallery', [ 'refraction-gallery', 'refraction-scroll-gallery' ] ],
		'nested-tabs' => [ 1, 'tabs that change with the screen size', [ 'refraction-dynamic-tabs' ] ],
		'progress' => [ 1, 'a goal', [ 'refraction-dash-goal' ] ],
		'posts' => [ 1, 'the posts', [ 'blog-posts' ] ],
		'refraction-form' => [ 1, 'a form with steps, prices and records', [ 'rfb-form-canvas' ] ],
		'refraction-login' => [ 1, 'sign in and create an account', [ 'refraction-login-register' ] ],
		'woo-products' => [ 1, 'the products', [ 'refraction-store-grid' ] ],
		'woo-product-images' => [ 1, 'the product\'s pictures', [ 'refraction-store-gallery' ] ],
		'woo-add-to-cart' => [ 1, 'choose and buy', [ 'refraction-store-buy' ] ],
		'woo-menu-cart' => [ 1, 'the cart in the header', [ 'refraction-store-cart-button' ] ],
		'woo-cart' => [ 1, 'the cart', [ 'refraction-store-cart-lines', 'refraction-store-cart' ] ],
		'woo-checkout' => [ 1, 'the checkout', [ 'refraction-store-checkout' ] ],
		'woo-purchase-summary' => [ 1, 'after the order', [ 'refraction-store-order-head', 'refraction-store-thanks' ] ],
		'woo-my-account' => [ 1, 'the customer\'s account', [ 'refraction-store-account-page', 'refraction-store-account' ] ],
	];

	/** Any page builder has these; every other widget is one of Refraction's own. */
	const BASIC = '/^(heading|text-editor|image|button|icon|icon-box|image-box|icon-list|divider|spacer|video|counter|progress|testimonial|image-carousel|image-gallery|nested-tabs|rating|social-icons|google_maps|alert|audio|posts|sidebar|menu-anchor|read-more|inner-section|refraction-form|refraction-login|woo-.+)$/';

	/** @param string[] $widgets The names used, to see what an ordinary page is about. */
	public static function kind( string $type, array $widgets = [] ): string {
		$kind = self::KINDS[ $type ] ?? '';

		if ( 'page' !== $kind ) {
			return $kind;
		}

		foreach ( [ 'store' => '/^(refraction-store-|woo-)/', 'profile' => '/^refraction-(profile|user)-/', 'dashboard' => '/^refraction-(dash-|stat-card|chart|data-table|records?-)/', 'event' => '/^refraction-(event|events|booking)-/' ] as $about => $pattern ) {
			if ( count( preg_grep( $pattern, array_unique( $widgets ) ) ) > 1 ) {
				return $about;
			}
		}

		return $kind;
	}

	/**
	 * The jobs of this kind with the widgets for them, then the effects that suit it.
	 *
	 * @param string[] $here       Widgets that can be used in the place asked about.
	 * @param string[] $registered Every widget of the site: one that is not here works only inside its own kind of draft.
	 */
	public static function text( string $kind, array $here, array $registered ): string {
		$lines = [];
		$inside = false;

		foreach ( self::NEEDS[ $kind ] ?? [] as $job => $widgets ) {
			$names = [];

			foreach ( array_intersect( $widgets, $registered ) as $name ) {
				$outside = ! in_array( $name, $here, true );
				$inside = $inside || $outside;
				$names[] = $name . ( $outside ? ' (inside)' : '' );
			}

			if ( $names ) {
				$lines[] = '- ' . $job . ': ' . implode( ', ', $names );
			}
		}

		if ( ! $lines ) {
			return '';
		}

		$type = [ 'form' => 'rfb-form', 'dashboard' => 'dashboard', 'profile' => 'user-profile', 'store' => 'cart, checkout, product...' ][ $kind ] ?? 'the kind it is for';

		return 'WIDGETS FOR THIS (' . $kind . '), by job. Go through every job: when the design has it, use one of these, and a basic heading, text or icon box only where none of them does it. Try two or three against the real content before choosing, and do not add a job for the sake of a widget.'
			. ( $inside ? ' "(inside)" works only inside a draft of its own kind (save_draft with type ' . $type . ', then list_widgets with its id).' : '' )
			. "\n" . implode( "\n", $lines )
			. "\n\n" . self::effects_text( $kind );
	}

	private static function effects_text( string $kind ): string {
		$calm = in_array( $kind, self::QUIET, true );
		$lines = [];

		foreach ( self::EFFECTS as $group => [ $what, $settings ] ) {
			if ( ! $calm ) {
				$lines[] = "- $group ($what): $settings";
			} elseif ( isset( self::CALM[ $group ] ) ) {
				$lines[] = "- $group: " . self::CALM[ $group ];
			}
		}

		return 'EFFECTS, settings of any container or widget' . ( $calm
			? '. People work here: it stays still and quick to read.'
			: ' (or of the page, in page_settings). Use several kinds on a page, each in the section it suits: one signature, the others quiet, never two on one element, never two sections that hold the page next to each other.' )
			. "\n" . implode( "\n", $lines )
			. "\n- for the whole site (Site Settings, the owner's to change; get_site > site_effects says what is on): the cursor's look, the move between pages, and the skeletons shown while pictures and lists load.";
	}

	/** @param array $elements The tree. @return array{0: array<string, int>, 1: array<string, bool>} widgets by count, effect groups */
	private static function count( array $elements ): array {
		$widgets = [];
		$effects = [];

		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( ! empty( $element['widgetType'] ) ) {
				$widgets[ $element['widgetType'] ] = ( $widgets[ $element['widgetType'] ] ?? 0 ) + 1;
			}

			$effects += self::effects_in( (array) ( $element['settings'] ?? [] ) );
			[ $inner, $more ] = self::count( (array) ( $element['elements'] ?? [] ) );
			$effects += $more;

			foreach ( $inner as $name => $times ) {
				$widgets[ $name ] = ( $widgets[ $name ] ?? 0 ) + $times;
			}
		}

		return [ $widgets, $effects ];
	}

	private static function effects_in( array $settings ): array {
		$found = [];

		foreach ( $settings as $name => $value ) {
			if ( in_array( $value, [ '', null, false, 'no', 'none', [] ], true ) ) {
				continue;
			}

			foreach ( self::EFFECTS as $group => $effect ) {
				if ( preg_match( $effect[2], (string) $name ) ) {
					$found[ $group ] = true;
				}
			}
		}

		return $found;
	}

	/** The names of the widgets in a tree. @return string[] */
	public static function names( array $elements ): array {
		return array_keys( self::count( $elements )[0] );
	}

	/**
	 * What a saved draft is made of, and what of Refraction does the same work better. Advice: nothing is refused.
	 *
	 * @param string   $kind '' for a part (a section, a popup): only its own widgets are looked at.
	 * @param string[] $here Widgets that can be used in it.
	 */
	public static function review( array $elements, array $page_settings, string $kind, array $here ): array {
		[ $widgets, $effects ] = self::count( $elements );
		$effects += self::effects_in( $page_settings );
		$names = array_keys( $widgets );
		$basic = array_filter( $widgets, static function ( $name ) {
			return 1 === preg_match( self::BASIC, $name );
		}, ARRAY_FILTER_USE_KEY );
		$better = [];

		foreach ( self::BETTER as $name => [ $from, $what, $options ] ) {
			$options = array_intersect( $options, $here );

			// One of them on the page already: the basic ones beside it are a choice.
			if ( ( $widgets[ $name ] ?? 0 ) >= $from && $options && ! array_intersect( $options, $names ) ) {
				$better[] = $widgets[ $name ] . ' ' . $name . ' (' . $what . '): ' . implode( ', ', $options );
			}
		}

		$order = array_keys( self::EFFECTS );
		$out = [
			'own' => array_values( array_diff( $names, array_keys( $basic ) ) ),
			'basic' => $basic,
			'better' => $better,
			'effects' => array_values( array_intersect( $order, array_keys( $effects ) ) ),
		];

		if ( '' === $kind ) {
			return $out;
		}

		$not_used = [];

		foreach ( self::NEEDS[ $kind ] ?? [] as $job => $options ) {
			$options = array_values( array_intersect( $options, $here ) );

			if ( $options && ! array_intersect( $options, $names ) ) {
				$not_used[ $job ] = implode( ', ', array_slice( $options, 0, 4 ) );
			}
		}

		$calm = in_array( $kind, self::QUIET, true );
		$unused = array_diff_key( $calm ? self::CALM : array_map( static function ( $effect ) {
			return $effect[1];
		}, self::EFFECTS ), $effects );

		return [ 'for' => $kind ] + $out + [
			'not_used' => $not_used,
			'effects_unused' => $unused,
			'use' => 'Advice, nothing was refused. better: change these when it reads better with the real content. not_used: jobs this has no widget for; add one only when the page needs that job. effects_unused: try the ones that suit a section.',
		];
	}
}

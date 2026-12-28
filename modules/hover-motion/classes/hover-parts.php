<?php
namespace Refraction\Modules\HoverMotion\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The buttons a widget draws by itself (arrows, filters, load more, close, submit...), so each has the Button widget's
 * Hover Animation (0.214.0). A button drawn with Part_Controls already has its own and is not listed here.
 *
 * widget (or several, separated by spaces) => section id => part id => [ label, selector(s) inside the widget ].
 * The setting is `rfh_<part id>_hover_animation`; it takes the section's condition. The editor shows them all together
 * in Style > Hover animation > Each part (reveal-parts.js). The setting writes --rf-hover-fx to the part, which
 * hover-motion.js reads when the pointer comes, so a button a script draws later has it too.
 *
 * Not here on purpose: what a script places with a transform of its own (cards of Image Stack and Timed Slides, points
 * of Ring Diagram and 3D Product Viewer, thumbnails of Showcase Wheel, arrows beside the
 * days of the Date field), and Animated Button, whose designs are hovers.
 *
 * scripts/check-hover-parts.mjs hovers every one.
 */
class Hover_Parts {

	/** @var array|null widget => section => parts */
	private static $map = null;

	public static function of( string $widget ): array {
		return self::all()[ $widget ] ?? [];
	}

	public static function all(): array {
		if ( null === self::$map ) {
			self::$map = [];

			foreach ( self::parts() as $widgets => $sections ) {
				foreach ( explode( ' ', $widgets ) as $widget ) {
					self::$map[ $widget ] = array_merge_recursive( self::$map[ $widget ] ?? [], $sections );
				}
			}
		}

		return self::$map;
	}

	private static function parts(): array {
		$one = static fn( string $label, string $selector ): array => [ $label, $selector ];
		$arrows = static fn( string $selector ): array => [ 'arrows' => [ esc_html__( 'Arrows', 'refraction' ), $selector ] ];
		$pages = [ 'section_pagination_style' => [
			'pages' => $one( esc_html__( 'Page numbers', 'refraction' ), 'a.page-numbers' ),
			'more' => $one( esc_html__( 'Load more', 'refraction' ), '.refraction-loop-more' ),
		] ];
		$button = esc_html__( 'Button', 'refraction' );
		$submit = esc_html__( 'Submit button', 'refraction' );
		$close = esc_html__( 'Close button', 'refraction' );
		$quantity = [ 'quantity' => $one( esc_html__( 'Minus and plus', 'refraction' ), 'button.rfb-count-btn' ) ];
		$picks = [ 'picks' => $one( esc_html__( 'Choice buttons', 'refraction' ), 'button.rfb-pick-btn' ) ];
		$booking = [
			'section_style_booking_send' => [ 'send' => $one( esc_html__( 'Send button', 'refraction' ), 'button.rfe-book__submit' ) ],
			'section_style_booking_tickets' => [ 'steps' => $one( esc_html__( 'Minus and plus', 'refraction' ), 'button.rfe-book__step' ) ],
		];

		return [
			// Core widgets.
			'video' => [ 'section_image_overlay_style' => [ 'play' => $one( esc_html__( 'Play button', 'refraction' ), '.refraction-custom-embed-play' ) ] ],
			'image-carousel' => [ 'section_style_navigation' => $arrows( '.refraction-swiper-button' ) ],
			'image-box icon-box' => [ 'section_style_box_button' => [ 'button' => $one( $button, '.refraction-box-button' ) ] ],
			'image-box icon-box text-editor' => [ 'section_style_read_more' => [ 'show_more' => $one( esc_html__( 'Show more button', 'refraction' ), 'button.refraction-read-more' ) ] ],
			'theme-author-box' => [ 'section_style_read_more' => [ 'show_more' => $one( esc_html__( 'Show more button', 'refraction' ), 'button.refraction-read-more' ) ] ],
			'link-in-bio' => [ 'cta_links_section_style' => [ 'cta' => $one( esc_html__( 'Buttons', 'refraction' ), 'a.e-link-in-bio__cta' ) ] ],
			'floating-bars-var-1' => [ 'style_floating_bar' => [ 'close' => $one( $close, 'button.e-floating-bars__close-button' ) ] ],

			// Theme parts.
			'theme-post-navigation' => [ 'section_style' => [ 'links' => $one( esc_html__( 'Links', 'refraction' ), '.refraction-theme-nav a' ) ] ],
			'theme-search-form' => [ 'section_style_button' => [ 'button' => $one( esc_html__( 'Search button', 'refraction' ), 'button.refraction-theme-search__button' ) ] ],

			// Menus and panels.
			'refraction-nav-menu' => [
				'style_toggle' => [ 'toggle' => $one( esc_html__( 'Menu button', 'refraction' ), 'button.refraction-nav-menu__toggle' ) ],
				'style_panel' => [ 'close' => $one( $close, 'button.refraction-nav-menu__close' ) ],
			],
			'refraction-mega-menu' => [ 'section_style_items' => [
				'toggle' => $one( esc_html__( 'Menu button', 'refraction' ), 'button.refraction-mm__toggle' ),
				'close' => $one( $close, 'button.refraction-mm__close' ),
			] ],
			'refraction-off-canvas' => [
				'section_style_button' => [ 'open' => $one( esc_html__( 'Open button', 'refraction' ), 'button.refraction-offcanvas__trigger' ) ],
				'section_style_close' => [ 'close' => $one( $close, 'button.refraction-offcanvas__close' ) ],
			],
			'refraction-table-of-contents' => [ 'style_title' => [ 'toggle' => $one( esc_html__( 'Open and close button', 'refraction' ), 'button.refraction-toc__toggle' ) ] ],

			'refraction-tabbed-menu' => [ 'style_tabs' => [ 'tabs' => $one( esc_html__( 'Tabs', 'refraction' ), 'button.rf-tm__tab' ) ] ],

			// Slides, carousels and showcases.
			'refraction-nested-carousel' => [ 'section_style_arrows' => $arrows( 'button.refraction-nc__arrow' ) ],
			'refraction-slides' => [ 'style_arrows' => $arrows( '.refraction-swiper-button' ) ],
			'refraction-media-carousel refraction-testimonial-carousel refraction-reviews' => [ 'section_carousel_nav_style' => $arrows( '.refraction-swiper-button' ) ],
			'loop-carousel' => [ 'section_style_navigation' => $arrows( '.refraction-swiper-button' ) ],
			'refraction-timed-slides' => [ 'section_style_nav' => $arrows( 'button.rf-tco__arrow' ) ],
			'refraction-showcase-wheel' => [ 'section_style_nav' => $arrows( 'button.rf-sw__arrow' ) ],
			'refraction-ring-diagram' => [ 'section_style_points' => $arrows( 'button.rf-rd__arrow' ) ],
			'refraction-dynamic-container' => [ 'section_style_slide_controls' => [ 'controls' => $one( esc_html__( 'Slide buttons', 'refraction' ), 'button.rf-dc-sc__btn' ) ] ],
			'refraction-dynamic-tabs' => [ 'section_style_tab' => [ 'tabs' => $one( esc_html__( 'Tabs', 'refraction' ), 'button.rf-dt__tab' ) ] ],
			'refraction-flip-book' => [
				'section_arrows_style' => $arrows( 'button.rf-bk__arrow' ),
				'section_tools_style' => [ 'tools' => $one( esc_html__( 'Play, full screen and download', 'refraction' ), '.rf-bk__tool' ) ],
			],
			'refraction-phone-showcase' => [ 'section_style_steps' => [ 'steps' => $one( esc_html__( 'Step buttons', 'refraction' ), 'button.rf-showcase__step' ) ] ],
			'refraction-hotspot' => [ 'section_marker_style' => [ 'markers' => $one( esc_html__( 'Markers', 'refraction' ), 'button.refraction-hotspot__marker' ) ] ],
			'refraction-video-playlist' => [ 'section_rfs_vp_box' => [
				'play' => $one( esc_html__( 'Play button', 'refraction' ), 'button.refraction-vp__play' ),
				'arrows' => $one( esc_html__( 'Arrows', 'refraction' ), 'button.refraction-vp__prev, button.refraction-vp__next' ),
			] ],
			'refraction-gallery' => [ 'section_gal_filters' => [ 'filters' => $one( esc_html__( 'Filters', 'refraction' ), 'button.refraction-gallery__filter' ) ] ],
			'build-scene' => [
				'section_tools_style' => [ 'tools' => $one( esc_html__( 'Tool buttons', 'refraction' ), '.rf3d-tools button' ) ],
				'section_progress_style' => [ 'steps' => $one( esc_html__( 'Step buttons', 'refraction' ), '.rf3d-progress button' ) ],
			],
			'product-viewer' => [
				'section_style_tools' => [ 'tools' => $one( esc_html__( 'Tool buttons', 'refraction' ), 'button.rfpv-tool' ) ],
				'section_style_card' => [ 'close' => $one( $close, 'button.rfpv-close' ) ],
			],

			// Posts and lists.
			'posts portfolio loop-grid' => $pages,
			'blog-archive blog-posts' => [ 'section_pagination_style' => [ 'pages' => $pages['section_pagination_style']['pages'] ] ],
			'posts' => [ 'section_style_read_more' => [ 'read_more' => $one( esc_html__( 'Read more', 'refraction' ), 'a.refraction-post__read-more' ) ] ],
			'portfolio' => [ 'section_style_filter' => [ 'filters' => $one( esc_html__( 'Filters', 'refraction' ), '.refraction-portfolio-filter__item' ) ] ],
			'blog-archive' => [ 'section_style_tools' => [ 'find' => $one( esc_html__( 'Search button', 'refraction' ), 'button.rf-blog-find__go' ) ] ],
			'taxonomy-filter' => [ 'section_style' => [ 'filters' => $one( esc_html__( 'Filters', 'refraction' ), 'button.refraction-taxonomy-filter__item' ) ] ],
			'refraction-share-buttons' => [ 'style_buttons' => [ 'share' => $one( esc_html__( 'Share buttons', 'refraction' ), 'a.refraction-share__button' ) ] ],
			'refraction-code-highlight' => [ 'section_code_style' => [ 'copy' => $one( esc_html__( 'Copy button', 'refraction' ), 'button.refraction-code__copy' ) ] ],
			'refraction-blockquote' => [ 'style_tweet' => [ 'tweet' => $one( $button, '.refraction-blockquote__tweet' ) ] ],

			// Forms and signing in.
			'refraction-form' => [ 'section_style_button' => [
				'submit' => $one( $submit, 'button.refraction-form__submit' ),
				'steps' => $one( esc_html__( 'Next and previous', 'refraction' ), 'button.refraction-form__nav' ),
			] ],
			'refraction-login' => [ 'section_login_button' => [ 'submit' => $one( $submit, 'button.refraction-form__submit' ) ] ],

			// Shop (with WooCommerce).
			'woo-add-to-cart' => [ 'section_button_style' => [ 'button' => $one( $button, '.single_add_to_cart_button' ) ] ],
			'woo-menu-cart' => [ 'section_style_toggle' => [ 'toggle' => $one( esc_html__( 'Cart button', 'refraction' ), '.refraction-menu-cart__toggle' ) ] ],

			// Form Builder.
			'rfb-form-canvas' => [ 'section_style_form' => [ 'submit' => $one( $submit, 'button.rfb-submit' ) ] ],
			'rfb-field-checkbox' => [ 'section_style_choice_qty' => $quantity ],
			'rfb-field-number rfb-field-event-ticket-limit rfb-field-event-tickets-per-person' => [ 'section_style_stepper' => $quantity ],
			'rfb-field-number rfb-field-event-ticket-limit rfb-field-event-tickets-per-person rfb-field-select rfb-field-country rfb-field-date rfb-field-time rfb-field-event-category' => [ 'section_style_pick' => $picks ],
			'rfb-field-signature' => [ 'section_style_input' => [ 'clear' => $one( esc_html__( 'Clear button', 'refraction' ), 'button.rfb-sig-clear' ) ] ],
			'rfb-field-space' => [ 'section_style_cards' => [ 'pick' => $one( esc_html__( 'Space buttons', 'refraction' ), 'button.rfs__pick' ) ] ],

			// Records and dashboards.
			'refraction-sidebar-panel' => [
				'section_style_toggle' => [ 'toggle' => $one( esc_html__( 'Open button', 'refraction' ), 'button.rf-sbp__toggle' ) ],
				'refraction_popup_close' => [ 'close' => $one( $close, 'button.rf-sbp__close' ) ],
			],
			'refraction-record-details' => [ 'section_rfs_parts' => [ 'status' => $one( esc_html__( 'Status buttons', 'refraction' ), 'button.rf-rdt-status' ) ] ],
			'refraction-record-reference' => [ 'section_rfs_reference' => [ 'copy' => $one( esc_html__( 'Copy button', 'refraction' ), 'button.rf-rf-copy' ) ] ],

			// Events and bookings.
			'refraction-event-calendar' => [ 'section_rfs_calendar_tools' => [
				'find' => $one( esc_html__( 'Find events', 'refraction' ), 'button.rf-cal-find' ),
				'views' => $one( esc_html__( 'Views', 'refraction' ), 'button.rf-cal-view' ),
				'arrows' => $one( esc_html__( 'Arrows', 'refraction' ), 'button.rf-cal-arrow' ),
				'today' => $one( esc_html__( 'Today', 'refraction' ), 'button.rf-cal-today-btn' ),
			] ],
			'refraction-events-list' => [ 'section_rfs_list_text' => [ 'button' => $one( $button, 'a.rf-el-button' ) ] ],
			'refraction-event-details' => [ 'section_style_buttons' => [
				'tickets' => $one( esc_html__( 'Ticket and booking buttons', 'refraction' ), '.rf-ed-tickets' ),
				'addcal' => $one( esc_html__( 'Add to calendar', 'refraction' ), '.rf-ed-addcal > summary' ),
			] ] + $booking,
			'refraction-event-button' => [ 'section_style' => [ 'button' => $one( $button, '.rfe-btn' ) ] ] + $booking,
			'refraction-booking-calendar rfb-field-space' => [ 'section_style_month' => $arrows( 'button.rfs__move' ) ],
			'refraction-booking-calendar' => [ 'section_style_cards' => [ 'pick' => $one( esc_html__( 'Space buttons', 'refraction' ), 'button.rfs__pick' ) ] ],

			// The user's profile.
			'refraction-user-photo' => [ 'section_style_photo' => [ 'photo' => $one( esc_html__( 'Change photo button', 'refraction' ), 'button.rf-pf-change__button' ) ] ],
			'refraction-profile-header' => [ 'section_style_layout' => [ 'photo' => $one( esc_html__( 'Change photo button', 'refraction' ), 'button.rf-pf-change__button' ) ] ],
			'refraction-user-cover' => [ 'section_style_cover' => [ 'cover' => $one( esc_html__( 'Change cover button', 'refraction' ), 'button.rf-uc__button' ) ] ],
			'refraction-profile-menu' => [ 'section_style_layout' => [ 'menu' => $one( esc_html__( 'Account button', 'refraction' ), 'button.rf-pf-menu__button' ) ] ],
			'refraction-user-name refraction-user-first-name refraction-user-last-name refraction-user-email refraction-user-phone refraction-user-address refraction-user-city refraction-user-state refraction-user-zip refraction-user-website refraction-user-about refraction-user-birthday refraction-user-company refraction-user-job-title refraction-user-field' => [ 'section_style_layout' => [ 'tools' => $one( esc_html__( 'Edit, save and cancel', 'refraction' ), 'button.rf-uf__tool' ) ] ],
		];
	}
}

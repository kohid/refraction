<?php
namespace Refraction\Modules\PartStyles\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The parts of each widget that had no setting for something people want to style, found by
 * scripts/audit-widget-styling.mjs. Only what a part lacks is listed: the rest is in the widget's own settings.
 *
 * widget (or several, separated by spaces) => section id => part id => [ label, selector(s) inside the widget,
 * what (Part_Style::ALL), options ]. An empty label carries on with the group above it. Each part's settings are `rfs_<part id>_<what>`. A section key `after:<section>`
 * holds new sections: id => [ 'label', 'parts' ]. scripts/check-part-styles.mjs sets every one and reads the result.
 */
class Parts {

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
		$box = [ 'border', 'corners' ];
		$text = [ 'font', 'color' ];
		$full = [ 'font', 'color', 'background', 'border', 'corners', 'padding' ];
		$hover = [ 'hover' => true ];

		$arrows = static fn( string $selector ): array => [ 'arrows' => [ esc_html__( 'Arrow box', 'refraction' ), $selector, $box ] ];
		$dots = [ 'dots' => [ esc_html__( 'Dot shape', 'refraction' ), '.swiper-pagination-bullet.swiper-pagination-bullet', $box ] ];
		$phone = [
			'body' => [ esc_html__( 'Frame', 'refraction' ), '.rf-phone__body.rf-phone__body', [ 'background', 'corners' ] ],
			'screen' => [ esc_html__( 'Screen', 'refraction' ), '.rf-phone__screen.rf-phone__screen', [ 'corners' ] ],
			'time' => [ esc_html__( 'Clock', 'refraction' ), '.rf-phone__time.rf-phone__time', $text ],
			'notch' => [ esc_html__( 'Notch', 'refraction' ), '.rf-phone__cutout.rf-phone__cutout', [ 'background', 'corners' ] ],
			'bar' => [ esc_html__( 'Bar at the bottom', 'refraction' ), '.rf-phone__bar.rf-phone__bar', [ 'background' ] ],
		];

		return [
			// Core widgets.
			'tabs' => [ 'section_tabs_style' => [
				'tab' => [ esc_html__( 'Tab box', 'refraction' ), '.refraction-tab-title', [ 'corners', 'padding' ] ],
				'panel' => [ esc_html__( 'Content box', 'refraction' ), '.refraction-tab-content', [ 'corners', 'padding' ] ],
			] ],
			'accordion' => [
				'section_title_style' => [ 'item' => [ esc_html__( 'Item', 'refraction' ), '.refraction-accordion .refraction-accordion-item', [ 'corners', 'shadow' ], [ 'clip' => true ] ] ],
				'section_toggle_style_content' => [ 'panel' => [ esc_html__( 'Content box', 'refraction' ), '.refraction-accordion .refraction-tab-content', [ 'corners' ] ] ],
			],
			'toggle' => [ 'section_toggle_style_title' => [ 'title' => [ esc_html__( 'Title box', 'refraction' ), '.refraction-toggle .refraction-tab-title', [ 'corners' ] ] ] ],
			'alert' => [ 'section_type' => [ 'box' => [ esc_html__( 'Box', 'refraction' ), '.refraction-alert', [ 'corners', 'shadow', 'padding' ] ] ] ],
			'link-in-bio' => [
				'identity_section_style' => [ 'image' => [ esc_html__( 'Picture corners', 'refraction' ), '.e-link-in-bio__identity-image-element', [ 'corners' ] ] ],
				'cta_links_section_style' => [ 'cta' => [ esc_html__( 'Button shape', 'refraction' ), '.e-link-in-bio__cta.e-link-in-bio__cta', [ 'corners' ] ] ],
			],
			'contact-buttons' => [ 'style_chat_button' => [ 'chat' => [ esc_html__( 'Button shape', 'refraction' ), '.e-contact-buttons__chat-button.e-contact-buttons__chat-button', $box ] ] ],
			'floating-bars-var-1' => [
				'style_floating_bar' => [ 'bar' => [ esc_html__( 'Bar', 'refraction' ), '.e-floating-bars', [ 'corners', 'shadow' ] ] ],
				'style_cta_button' => [ 'cta' => [ esc_html__( 'Button shape', 'refraction' ), '.e-floating-bars .e-floating-bars__cta-button.e-floating-bars__cta-button.e-floating-bars__cta-button', [ 'corners' ] ] ],
			],

			// Theme parts.
			'theme-site-logo' => [ 'section_style' => [ 'text' => [ esc_html__( 'Site name (when there is no logo)', 'refraction' ), '.refraction-theme-logo a', $text, $hover ] ] ],
			'theme-author-box' => [ 'section_style_text' => [ 'link' => [ esc_html__( 'Link', 'refraction' ), '.refraction-theme-author__link', [ 'font' ] ] ] ],
			'theme-post-navigation' => [
				'section_style' => [ 'arrow' => [ esc_html__( 'Arrow', 'refraction' ), '.refraction-theme-nav__arrow', [ 'font' ] ] ],
				'section_style_label' => [ 'label' => [ esc_html__( 'Text', 'refraction' ), '.refraction-theme-nav__label', [ 'font' ] ] ],
			],
			'theme-search-form' => [ 'section_style_button' => [ 'button' => [ esc_html__( 'Button box', 'refraction' ), 'button.refraction-theme-search__button', [ 'font', 'border', 'corners' ] ] ] ],

			// Carousels.
			'refraction-nested-carousel' => [ 'section_style_arrows' => $arrows( '.refraction-nc__arrow' ), 'section_style_pagination' => $dots ],
			'refraction-slides' => [ 'style_arrows' => $arrows( '.refraction-swiper-button.refraction-swiper-button' ), 'style_dots' => $dots ],
			'refraction-media-carousel refraction-testimonial-carousel' => [ 'section_carousel_nav_style' => $arrows( '.refraction-swiper-button.refraction-swiper-button' ) + $dots ],
			'refraction-testimonial-carousel' => [ 'section_tc_text' => [ 'mark' => [ esc_html__( 'Quote mark', 'refraction' ), '.refraction-tc__mark', [ 'font' ] ] ] ],
			'refraction-timed-slides' => [
				'section_style_nav' => [ 'arrows' => [ esc_html__( 'Arrow box', 'refraction' ), 'button.rf-tco__arrow.rf-tco__arrow', [ 'corners' ] ] ],
			],
			'refraction-showcase-wheel' => [
				'section_style_picture' => [ 'picture' => [ esc_html__( 'Picture corners', 'refraction' ), '.rf-sw__img.rf-sw__img', [ 'corners' ] ] ],
				'section_style_nav' => [
					'thumb' => [ esc_html__( 'Thumbnail picture', 'refraction' ), '.rf-sw__thumb-img img', [ 'corners' ] ],
					'arrows' => [ esc_html__( 'Arrow box', 'refraction' ), 'button.rf-sw__arrow.rf-sw__arrow', $box ],
				],
			],

			// Showcases and diagrams.
			'refraction-device-showcase' => [
				'after:section_style_device' => [ 'device_parts' => [ 'label' => esc_html__( 'Parts of the device', 'refraction' ), 'parts' => $phone + [
					'number' => [ esc_html__( 'Number of an empty screen', 'refraction' ), '.rf-ds__blank-n.rf-ds__blank-n', [ 'font', 'color', 'background', 'corners' ] ],
				] ] ],
				'section_style_slideshow' => [ 'dots' => [ esc_html__( 'Dot shape', 'refraction' ), 'button.rf-ds__dot.rf-ds__dot', [ 'corners' ] ] ],
			],
			'refraction-phone-showcase' => [ 'after:section_style_phone' => [ 'phone_parts' => [ 'label' => esc_html__( 'Parts of the phone', 'refraction' ), 'parts' => $phone + [
				'number' => [ esc_html__( 'Number of an empty screen', 'refraction' ), '.rf-phone__placeholder-n.rf-phone__placeholder-n', [ 'font', 'color', 'background', 'corners' ] ],
				'words' => [ esc_html__( 'Words of an empty screen', 'refraction' ), '.rf-phone__placeholder > span:not(.rf-phone__placeholder-n)', $text ],
			] ] ] ],
			'refraction-timeline' => [ 'section_style_pointer' => [ 'pointer' => [ esc_html__( 'Shape', 'refraction' ), '.rf-tl__pointer.rf-tl__pointer', [ 'corners' ] ] ] ],
			'refraction-pin-board' => [ 'section_style_notes' => [ 'note' => [ esc_html__( 'Paper', 'refraction' ), '.rf-pb__note.rf-pb__note', [ 'background', 'corners' ] ] ] ],
			'refraction-before-after' => [ 'section_style_handle' => [ 'handle' => [ esc_html__( 'Shape', 'refraction' ), '.rf-ba__handle.rf-ba__handle', [ 'corners' ] ] ] ],
			'refraction-image-stack' => [ 'section_style_cards' => [
				'card' => [ esc_html__( 'Card', 'refraction' ), 'button.rf-is__card.rf-is__card', [ 'background' ] ],
				'picture' => [ esc_html__( 'Picture in the card', 'refraction' ), '.rf-is__card img', [ 'corners' ] ],
			] ],
			'refraction-ring-diagram' => [
				'section_style_points' => [
					'thumb' => [ esc_html__( 'Point shape', 'refraction' ), '.rf-rd__inner.rf-rd__inner', [ 'corners' ] ],
					'name' => [ esc_html__( 'Name', 'refraction' ), '.rf-rd__name.rf-rd__name', $text ],
				],
				'section_style_hub' => [ 'hub' => [ esc_html__( 'Shape', 'refraction' ), '.rf-rd__hub-fill.rf-rd__hub-fill', [ 'corners' ] ] ],
			],
			'refraction-hotspot' => [ 'section_marker_style' => [
				'marker' => [ esc_html__( 'Marker shape', 'refraction' ), 'button.refraction-hotspot__marker', $box ],
				'number' => [ esc_html__( 'Number or word', 'refraction' ), '.refraction-hotspot__marker-text', [ 'font' ] ],
			],
			'after:section_tooltip_style' => [ 'picture' => [ 'label' => esc_html__( 'Picture', 'refraction' ), 'parts' => [
				'picture' => [ esc_html__( 'Picture', 'refraction' ), '.refraction-hotspot__image img', [ 'border', 'corners', 'shadow' ] ],
			] ] ] ],
			'build-scene' => [
				'section_progress_style' => [ 'steps' => [ esc_html__( 'Shape', 'refraction' ), '.rf3d-progress li', [ 'corners' ] ] ],
				'section_tools_style' => [ 'tools' => [ esc_html__( 'Button border', 'refraction' ), '.rf3d-tools button', [ 'border' ] ] ],
			],
			'scroll-sequence' => [ 'section_scene_style' => [ 'stage' => [ esc_html__( 'Stage corners', 'refraction' ), '.rf3d-stage', [ 'corners' ], [ 'clip' => true ] ] ] ],

			// Form Builder.
			'rfb-field-name' => [ 'section_style_name_parts' => [ 'sub' => [ esc_html__( 'Words under each part', 'refraction' ), '.rfb-sublabel.rfb-sublabel', $text ] ] ],
			'rfb-field-number' => [ 'section_style_slide' => [
				'ends' => [ esc_html__( 'Lowest and highest', 'refraction' ), '.rfb-slide-ends span', $text ],
				'value' => [ esc_html__( 'Box around the slider', 'refraction' ), 'input.rfb-slide-input.rfb-slide-input.rfb-slide-input', [ 'background', 'border', 'corners', 'padding' ] ],
			] ],
			'rfb-field-checkbox rfb-field-radio' => [ 'section_style_choices' => [ 'badge' => [ '', // Ends the section's Badge group.
				 '.rfb-opt-badge.rfb-opt-badge', [ 'corners', 'padding' ] ] ] ],
			'rfb-field-date rfb-field-datetime rfb-field-event-start rfb-field-event-end' => [ 'after:section_style_input' => [ 'calendar' => [ 'label' => esc_html__( 'Calendar', 'refraction' ), 'parts' => [
				'cal' => [ esc_html__( 'Box', 'refraction' ), '.flatpickr-calendar.flatpickr-calendar', [ 'background', 'border', 'corners', 'shadow' ] ],
				'cal_month' => [ esc_html__( 'Month and year', 'refraction' ), '.flatpickr-calendar .flatpickr-current-month .cur-month, .flatpickr-calendar .flatpickr-current-month input.cur-year', $text ],
				'cal_week' => [ esc_html__( 'Names of the days', 'refraction' ), '.flatpickr-calendar span.flatpickr-weekday.flatpickr-weekday', $text ],
				'cal_day' => [ esc_html__( 'Days', 'refraction' ), '.flatpickr-calendar .flatpickr-day.flatpickr-day', [ 'font', 'corners' ] ],
				'cal_plain' => [ esc_html__( 'Days to choose', 'refraction' ), '.flatpickr-calendar .flatpickr-day:not(.today):not(.selected):not(.inRange):not(.startRange):not(.endRange):not(.flatpickr-disabled)', [ 'color', 'background' ], $hover ],
				'cal_today' => [ esc_html__( 'Today', 'refraction' ), '.flatpickr-calendar .flatpickr-day.today:not(.selected):not(.startRange):not(.endRange)', [ 'color', 'background' ] ],
				'cal_on' => [ esc_html__( 'Chosen day', 'refraction' ), '.flatpickr-calendar .flatpickr-day.selected.selected.selected, .flatpickr-calendar .flatpickr-day.startRange.startRange, .flatpickr-calendar .flatpickr-day.endRange.endRange', [ 'color', 'background' ] ],
				'cal_foot' => [ esc_html__( 'Clear and Today', 'refraction' ), '.flatpickr-calendar .rfb-fp-foot button.rfb-fp-clear.rfb-fp-clear, .flatpickr-calendar .rfb-fp-foot button.rfb-fp-today.rfb-fp-today', $text ],
			] ] ] ],
			'rfb-field-date' => [ 'section_style_pick' => [ 'arrows' => [ esc_html__( 'Arrows beside the days', 'refraction' ), 'button.rfb-pick-arrow.rfb-pick-arrow.rfb-pick-arrow', [ 'color', 'background', 'border', 'corners' ], $hover ] ] ],
			'rfb-field-time' => [ 'after:section_style_input' => [ 'clock' => [ 'label' => esc_html__( 'Clock', 'refraction' ), 'condition' => [ 'field_look' => '' ], 'parts' => [
				'cal' => [ esc_html__( 'Box', 'refraction' ), '.flatpickr-calendar.flatpickr-calendar', [ 'background', 'border', 'corners', 'shadow' ] ],
				'cal_time' => [ esc_html__( 'Hours and minutes', 'refraction' ), '.flatpickr-calendar .flatpickr-time input.numInput.numInput', $text ],
				'cal_foot' => [ esc_html__( 'Clear and Now', 'refraction' ), '.flatpickr-calendar .rfb-fp-foot button.rfb-fp-clear.rfb-fp-clear, .flatpickr-calendar .rfb-fp-foot button.rfb-fp-today.rfb-fp-today', $text ],
			] ] ] ],
			'rfb-field-datetime rfb-field-event-start rfb-field-event-end' => [ 'after:section_style_input' => [ 'calendar' => [ 'parts' => [
				'cal_time' => [ esc_html__( 'Hours and minutes', 'refraction' ), '.flatpickr-calendar .flatpickr-time input.numInput.numInput', $text ],
			] ] ] ],
			'rfb-field-toggle rfb-field-event-all-day' => [ 'after:section_style_label' => [ 'switch' => [ 'label' => esc_html__( 'Switch', 'refraction' ), 'parts' => [
				'track' => [ esc_html__( 'Off', 'refraction' ), '.rfb-switch input:not(:checked) + .rfb-switch-track.rfb-switch-track', [ 'background' ] ],
				'track_on' => [ esc_html__( 'On', 'refraction' ), '.rfb-switch input:checked + .rfb-switch-track.rfb-switch-track', [ 'background' ] ],
				'track_shape' => [ esc_html__( 'Shape', 'refraction' ), '.rfb-switch .rfb-switch-track.rfb-switch-track', [ 'corners' ] ],
			] ] ] ],
			'rfb-field-total' => [ 'after:section_style_label' => [ 'total' => [ 'label' => esc_html__( 'Total', 'refraction' ), 'parts' => [
				'total' => [ esc_html__( 'Amount', 'refraction' ), '.rfb-total-amount.rfb-total-amount', $full ],
			] ] ] ],
			'rfb-field-file rfb-field-event-image rfb-field-event-gallery' => [ 'after:section_style_label' => [ 'file' => [ 'label' => esc_html__( 'File box', 'refraction' ), 'parts' => [
				'file' => [ esc_html__( 'Box', 'refraction' ), 'input.rfb-input.rfb-file.rfb-file', $full, $hover ],
			] ] ] ],
			'rfb-field-signature' => [ 'section_style_input' => [
				'pad' => [ esc_html__( 'Signing box', 'refraction' ), '.rfb-signature.rfb-signature', [ 'background', 'border', 'corners' ] ],
				'hint' => [ esc_html__( 'Words in the box', 'refraction' ), '.rfb-sig-hint.rfb-sig-hint', $text ],
			] ],
			'rfb-field-repeater' => [ 'section_style_rows' => [ 'row' => [ esc_html__( 'Row shape', 'refraction' ), '.rfb-rep-row.rfb-rep-row', [ 'corners' ] ] ] ],
			'rfb-field-choice_set' => [ 'section_style_cards' => [ 'legend' => [ esc_html__( 'Label above the cards', 'refraction' ), 'legend.rfb-label.rfb-label', $text ] ] ],
			'rfb-summary' => [ 'section_summary_style' => [
				'title' => [ esc_html__( 'Title', 'refraction' ), '.rfb-summary-title.rfb-summary-title', [ 'color' ] ],
				'row' => [ esc_html__( 'Rows', 'refraction' ), '.rfb-summary-row.rfb-summary-row', [ 'background', 'corners', 'padding' ] ],
			] ],
			'rfb-itemization' => [ 'section_itemization_text' => [ 'empty' => [ esc_html__( 'Words when nothing is picked', 'refraction' ), '.rfb-it-empty.rfb-it-empty', [ 'font' ] ] ] ],

			// Records.
			'refraction-records-table' => [
				'section_style_table' => [ 'count' => [ esc_html__( 'Number of records', 'refraction' ), '.rf-rt__count.rf-rt__count', [ 'corners', 'padding' ] ] ],
				'section_style_fields' => [ 'dates' => [ esc_html__( 'Words beside the dates', 'refraction' ), '.rf-rt__date > span', [ 'font' ] ] ],
				'section_style_foot' => [ 'foot' => [ esc_html__( 'Bar shape', 'refraction' ), '.rf-rt__foot.rf-rt__foot', [ 'corners' ] ] ],
			],
			'refraction-record-details' => [ 'after:section_style' => [ 'parts' => [ 'label' => esc_html__( 'Header, rows and status', 'refraction' ), 'parts' => [
				'head' => [ esc_html__( 'Header', 'refraction' ), '.rf-rdt-head.rf-rdt-head', $box ],
				'created' => [ esc_html__( 'Created line', 'refraction' ), '.rf-rdt-booked.rf-rdt-booked', $text ],
				'item' => [ esc_html__( 'Rows', 'refraction' ), '.rf-rdt-item.rf-rdt-item', $box ],
				'status' => [ esc_html__( 'Status buttons', 'refraction' ), 'button.rf-rdt-status.rf-rdt-status', $full, $hover ],
				'heading' => [ esc_html__( 'Headings', 'refraction' ), '.rf-rdt-heading.rf-rdt-heading', [ 'color' ] ],
				'admin' => [ esc_html__( 'Link to the Builder', 'refraction' ), '.rf-rdt-admin span', [ 'font' ] ],
			] ] ] ],
			'refraction-record-reference' => [ 'after:section_style_field' => [ 'reference' => [ 'label' => esc_html__( 'Number and copy button', 'refraction' ), 'parts' => [
				'ref' => [ esc_html__( 'Number', 'refraction' ), '.rf-rf-ref.rf-rf-ref', [ 'background', 'border', 'corners', 'padding' ] ],
				'copy' => [ esc_html__( 'Copy button', 'refraction' ), 'button.rf-rf-copy.rf-rf-copy', [ 'color', 'background', 'border', 'corners' ], $hover ],
			] ] ] ],
			'refraction-record-itemization refraction-record-field-checkbox refraction-record-field-radio refraction-record-field-select refraction-record-field-choice-set' => [ 'section_style_items' => [ 'line' => [ esc_html__( 'Line shape', 'refraction' ), '.rf-rf-item.rf-rf-item', [ 'corners' ] ] ] ],
			'refraction-record-itemization' => [ 'section_style_sums' => [ 'sums' => [ esc_html__( 'Box', 'refraction' ), '.rf-ri__sums.rf-ri__sums', [ 'background', 'corners', 'padding' ] ] ] ],

			// Events.
			'refraction-event-calendar' => [ 'after:section_style_layout' => [
				'calendar_tools' => [ 'label' => esc_html__( 'Search and buttons', 'refraction' ), 'parts' => [
					'search' => [ esc_html__( 'Search box', 'refraction' ), 'input.rf-cal-q.rf-cal-q', [ 'font', 'color', 'background', 'border', 'corners' ] ],
					'find' => [ esc_html__( 'Find events', 'refraction' ), 'button.rf-cal-find.rf-cal-find', [ 'font', 'color', 'background', 'border', 'corners' ], $hover ],
					'views' => [ esc_html__( 'Box around the views', 'refraction' ), '.rf-cal-views.rf-cal-views', [ 'background', 'border', 'corners' ] ],
					'view' => [ esc_html__( 'Views', 'refraction' ), 'button.rf-cal-view.rf-cal-view', [ 'font', 'corners' ] ],
					'arrow' => [ esc_html__( 'Arrows', 'refraction' ), 'button.rf-cal-arrow.rf-cal-arrow', [ 'color', 'background', 'border', 'corners' ], $hover ],
					'today' => [ esc_html__( 'Today', 'refraction' ), 'button.rf-cal-today-btn.rf-cal-today-btn', [ 'font', 'color', 'background', 'border', 'corners' ], $hover ],
				] ],
				'calendar_days' => [ 'label' => esc_html__( 'Days and events', 'refraction' ), 'parts' => [
					'grid' => [ esc_html__( 'Month', 'refraction' ), '.rf-cal-grid.rf-cal-grid', [ 'border' ] ],
					'dow' => [ esc_html__( 'Names of the days', 'refraction' ), '.rf-cal-dow.rf-cal-dow, .rf-cal-dow.rf-cal-dow abbr', $text ],
					'cell' => [ esc_html__( 'Day', 'refraction' ), '.rf-cal-cell.rf-cal-cell', $box ],
					'chip' => [ esc_html__( 'Event', 'refraction' ), 'a.rf-cal-ev.rf-cal-ev', [ 'corners' ] ],
				] ],
			] ],
			'refraction-events-list' => [
				'section_style_card' => [ 'item' => [ esc_html__( 'Card border', 'refraction' ), '.rf-el-item.rf-el-item', [ 'border', 'shadow' ] ], 'image' => [ esc_html__( 'Picture', 'refraction' ), '.rf-el-image.rf-el-image', [ 'corners' ] ] ],
				'after:section_style_card' => [ 'list_text' => [ 'label' => esc_html__( 'Date, venue and button', 'refraction' ), 'parts' => [
					'badge' => [ esc_html__( 'Date badge', 'refraction' ), '.rf-el-badge.rf-el-badge', [ 'font', 'color', 'background', 'corners', 'padding' ] ],
					'badge_day' => [ esc_html__( 'Day in the badge', 'refraction' ), '.rf-el-badge.rf-el-badge b', $text ],
					'date' => [ esc_html__( 'Date', 'refraction' ), '.rf-el-date.rf-el-date', $text ],
					'time' => [ esc_html__( 'Time', 'refraction' ), '.rf-el-time.rf-el-time', $text ],
					'venue' => [ esc_html__( 'Venue', 'refraction' ), '.rf-el-venue.rf-el-venue', $text ],
					'button' => [ esc_html__( 'Button', 'refraction' ), 'a.rf-el-button.rf-el-button', $full, $hover ],
				] ] ],
			],
			'refraction-event-details' => [
				'section_style_rows' => [ 'icon' => [ esc_html__( 'Icon shape', 'refraction' ), '.rf-ed-rows .rf-ed-icon.rf-ed-icon', [ 'corners' ] ] ],
				'section_style_buttons' => [
					'addcal' => [ esc_html__( 'Add to calendar', 'refraction' ), '.rf-ed-addcal > summary', [ 'color', 'background', 'border' ], $hover ],
					'menu' => [ esc_html__( 'Its menu', 'refraction' ), '.rf-ed-addcal-menu.rf-ed-addcal-menu', [ 'background', 'border', 'corners' ] ],
					'menu_link' => [ esc_html__( 'Links in the menu', 'refraction' ), '.rf-ed-addcal-menu.rf-ed-addcal-menu a', $text, $hover ],
				],
			],

			// Lists, tables, dashboards, code.
			'refraction-video-playlist' => [ 'after:section_vp_player' => [
				'vp_box' => [ 'label' => esc_html__( 'Box and play button', 'refraction' ), 'parts' => [
					'vp' => [ esc_html__( 'Whole playlist', 'refraction' ), '.refraction-vp.refraction-vp', [ 'background', 'border', 'corners', 'shadow' ], [ 'clip' => true ] ],
					'vp_cover' => [ esc_html__( 'Behind the video', 'refraction' ), '.refraction-vp__cover.refraction-vp__cover', [ 'background' ] ],
					'vp_play' => [ esc_html__( 'Play button', 'refraction' ), 'button.refraction-vp__play.refraction-vp__play', [ 'color', 'background', 'border', 'corners' ], $hover ],
				] ],
				'vp_list' => [ 'label' => esc_html__( 'List', 'refraction' ), 'parts' => [
					'vp_title' => [ esc_html__( 'Title', 'refraction' ), '.refraction-vp__list-title.refraction-vp__list-title', [ 'font', 'color', 'border', 'padding' ] ],
					'vp_now' => [ esc_html__( 'Playing now', 'refraction' ), '.refraction-vp__now.refraction-vp__now', $text ],
					'vp_arrows' => [ esc_html__( 'Arrows', 'refraction' ), 'button.refraction-vp__prev.refraction-vp__prev, button.refraction-vp__next.refraction-vp__next', [ 'color', 'background', 'border', 'corners' ], $hover ],
					'vp_item' => [ esc_html__( 'Videos', 'refraction' ), 'button.refraction-vp__item.refraction-vp__item', [ 'font', 'color', 'border', 'corners', 'padding' ] ],
				] ],
			] ],
			'portfolio' => [ 'section_style_tiles' => [ 'empty' => [ esc_html__( 'Words when nothing is found', 'refraction' ), '.refraction-loop-empty', $text ] ] ],
			'taxonomy-filter' => [ 'section_style' => [ 'item' => [ esc_html__( 'Button shape', 'refraction' ), 'button.refraction-taxonomy-filter__item', [ 'corners' ] ] ] ],
			'blog-posts blog-archive' => [ 'section_style_picture' => [ 'panel' => [ esc_html__( 'Letter of a post without a picture', 'refraction' ), '.rf-blog-post__panel.rf-blog-post__panel', $text ] ] ],
			'blog-archive' => [ 'section_style_tools' => [ 'count' => [ esc_html__( 'Number of posts', 'refraction' ), '.rf-blog-count.rf-blog-count', $text ] ] ],
			'refraction-login' => [ 'section_login_style' => [
				'status' => [ esc_html__( 'Words when logged in', 'refraction' ), '.refraction-login__status', $text ],
				'logout' => [ esc_html__( 'Log out link', 'refraction' ), '.refraction-login__status a', $text, $hover ],
			] ],
			'refraction-price-table' => [ 'style_features' => [ 'feature' => [ esc_html__( 'Feature row', 'refraction' ), '.refraction-price-table__feature.refraction-price-table__feature', [ 'background', 'corners', 'padding' ] ] ] ],
			'refraction-code-highlight' => [
				'section_code_style' => [
					'bar' => [ esc_html__( 'Bar on top', 'refraction' ), '.refraction-code__bar.refraction-code__bar', [ 'background' ] ],
					'lang' => [ esc_html__( 'Language', 'refraction' ), '.refraction-code__lang.refraction-code__lang', $text ],
					'copy' => [ esc_html__( 'Copy button', 'refraction' ), 'button.refraction-code__copy.refraction-code__copy', [ 'font', 'color', 'background', 'border', 'corners' ], $hover ],
				],
				'after:section_code_style' => [ 'code_colors' => [ 'label' => esc_html__( 'Colors in the code', 'refraction' ), 'parts' => [
					'line' => [ esc_html__( 'Plain code', 'refraction' ), '.refraction-code__line.refraction-code__line', [ 'color' ] ],
					'comment' => [ esc_html__( 'Comments', 'refraction' ), '.refraction-code__line .rf-tok.rf-tok--comment', [ 'color' ] ],
					'keyword' => [ esc_html__( 'Keywords', 'refraction' ), '.refraction-code__line .rf-tok.rf-tok--keyword', [ 'color' ] ],
					'function' => [ esc_html__( 'Functions', 'refraction' ), '.refraction-code__line .rf-tok.rf-tok--function', [ 'color' ] ],
					'string' => [ esc_html__( 'Text in quotes', 'refraction' ), '.refraction-code__line .rf-tok.rf-tok--string', [ 'color' ] ],
				] ] ],
			],
			'refraction-chart' => [ 'section_style_chart' => [ 'tip' => [ esc_html__( 'Box beside the pointer', 'refraction' ), '.rf-chart__tip.rf-chart__tip', [ 'border', 'corners' ] ] ], 'section_style_card' => [ 'badge' => [ esc_html__( 'Badge', 'refraction' ), '.rf-dash__badge.rf-dash__badge', $full ] ] ],
			'refraction-data-table' => [ 'section_style_table' => [
				'badge' => [ esc_html__( 'Badges', 'refraction' ), '.rf-table__badge.rf-table__badge', [ 'background', 'corners', 'padding' ] ],
				'progress' => [ esc_html__( 'Progress line behind', 'refraction' ), '.rf-table__progress.rf-table__progress', [ 'background', 'corners' ] ],
			] ],
			'refraction-stat-card' => [ 'section_style_text' => [
				'badge' => [ esc_html__( 'Badge', 'refraction' ), '.rf-stat__badge.rf-stat__badge', [ 'corners', 'padding' ] ],
				'badge_text' => [ esc_html__( 'Badge text', 'refraction' ), '.rf-stat__badge.rf-stat__badge span', [ 'font' ] ],
				'note' => [ esc_html__( 'Note', 'refraction' ), '.rf-stat__note.rf-stat__note', [ 'font' ] ],
			] ],

			// The user's profile.
			'refraction-profile-completion' => [ 'section_style_layout' => [
				'pieces' => [ esc_html__( 'Pieces of the line', 'refraction' ), '.rf-pf-pieces span', [ 'corners' ] ],
				'mark' => [ esc_html__( 'Mark of a step', 'refraction' ), '.rf-pf-steps__mark.rf-pf-steps__mark', $box ],
			] ],
			'refraction-profile-activity' => [ 'section_style_layout' => [ 'empty' => [ esc_html__( 'Words when empty', 'refraction' ), '.rf-pf-empty p', $text ] ] ],
			'refraction-profile-security' => [
				'section_style_layout' => [ 'part' => [ esc_html__( 'Part shape', 'refraction' ), '.rf-pf-part.rf-pf-part', [ 'corners' ] ] ],
				'section_style_input' => [
					'label' => [ esc_html__( 'Labels', 'refraction' ), '.rf-pf-label.rf-pf-label', [ 'font' ] ],
					'help' => [ esc_html__( 'Help', 'refraction' ), '.rf-pf-help.rf-pf-help', [ 'font' ] ],
					'show' => [ esc_html__( 'Show password', 'refraction' ), 'button.rf-pf-secret__show.rf-pf-secret__show', [ 'font' ] ],
				],
			],
			'refraction-profile-card' => [ 'section_style_card' => [
				'brand' => [ esc_html__( 'Site name', 'refraction' ), '.rf-pf-card__brand.rf-pf-card__brand', [ 'font' ] ],
				'since' => [ esc_html__( 'Member since', 'refraction' ), '.rf-pf-card__since.rf-pf-card__since', [ 'font' ] ],
				'foot' => [ esc_html__( 'Bottom part', 'refraction' ), '.rf-pf-card__foot.rf-pf-card__foot', [ 'background' ] ],
			] ],
			'refraction-user-cover' => [ 'section_style_cover' => [ 'button' => [ esc_html__( 'Change cover button', 'refraction' ), 'button.rf-uc__button.rf-uc__button', [ 'font', 'color', 'background', 'border', 'corners' ], $hover ] ] ],
		];
	}
}

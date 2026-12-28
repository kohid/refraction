<?php
/**
 * For scripts/audit-widget-styling.mjs: saves pages with every widget at its defaults and writes each widget type's
 * style rules (control, tab, selector, CSS). Usage: wp eval-file styling-dump.php OUT.json [PER_PAGE] [styled] [PAGES]
 * `styled` (scripts/check-part-styles.mjs): every setting of modules/part-styles is set to a value no widget has by
 * itself, and OUT.json lists the parts; `hover:EFFECT` (scripts/check-hover-parts.mjs) does that with the Hover Animation of
 * modules/hover-motion/classes/hover-parts.php; PAGES (12,34) are pages copied with the same settings.
 */
use Refraction\Controls_Manager;
use Refraction\Plugin;

wp_set_current_user( 1 );
set_current_screen( 'dashboard' );

$types = Plugin::$instance->widgets_manager->get_widget_types();
$skip = static function ( string $name ): bool {
	return 0 === strpos( $name, 'wp-widget-' ) || in_array( $name, [ 'common', 'common-base', 'common-optimized', 'inner-section', 'global', 'html', 'shortcode' ], true );
};
$hover = 0 === strpos( $args[2] ?? '', 'hover:' ) ? substr( $args[2], 6 ) : '';
$styled = 'styled' === ( $args[2] ?? '' ) || $hover;
$label = $hover ? "Hover parts $hover" : ( $styled ? 'Part styles' : 'Styling audit' );
$dress = static function ( string $name ) use ( $styled, $hover ): array {
	$set = [];

	if ( $hover ) {
		foreach ( \Refraction\Modules\HoverMotion\Classes\Hover_Parts::of( $name ) as $parts ) {
			foreach ( $parts as $id => $part ) {
				$set[ "rfh_{$id}_hover_animation" ] = $hover;
			}
		}

		return $set;
	}

	foreach ( $styled ? \Refraction\Modules\PartStyles\Classes\Parts::of( $name ) : [] as $section => $parts ) {
		foreach ( 0 === strpos( $section, 'after:' ) ? array_merge( ...array_values( array_column( $parts, 'parts' ) ) ) : $parts as $id => $part ) {
			$p = "rfs_$id";
			$px = static fn( $n ) => [ 'unit' => 'px', 'top' => "$n", 'right' => "$n", 'bottom' => "$n", 'left' => "$n", 'isLinked' => true ];
			$set += [
				"{$p}_typography_typography" => 'custom',
				"{$p}_typography_font_size" => [ 'unit' => 'px', 'size' => 23 ],
				"{$p}_color" => '#120034',
				"{$p}_background" => '#a0fe12',
				"{$p}_border_border" => 'solid',
				"{$p}_border_width" => $px( 3 ),
				"{$p}_border_color" => '#cc00cc',
				"{$p}_corners" => $px( 17 ),
				"{$p}_padding" => $px( 11 ),
				"{$p}_shadow_box_shadow_type" => 'yes',
				"{$p}_shadow_box_shadow" => [ 'horizontal' => 7, 'vertical' => 7, 'blur' => 0, 'spread' => 0, 'color' => '#010203' ],
			];
			if ( ! empty( $part[3]['hover'] ) ) {
				$set += [ "{$p}_hover_color" => '#340012', "{$p}_hover_background" => '#12a0fe', "{$p}_hover_border_color" => '#00cccc' ];
			}
		}
	}

	return $set;
};
$page_of = static function ( string $title, array $data ): int {
	$old = get_posts( [ 'post_type' => 'page', 'title' => $title, 'post_status' => 'any', 'fields' => 'ids' ] );
	return wp_insert_post( [ 'ID' => $old[0] ?? 0, 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => $title ] + $data );
};
$out = [ 'types' => [], 'pages' => [], 'shared' => [] ];
$n = 0;
$groups = [];
$add = static function ( array $c, string $prefix, array &$rows, ?array $parent = null ): void {
	foreach ( (array) ( $c['selectors'] ?? [] ) as $selector => $css ) {
		if ( is_string( $css ) ) {
			$rows[] = [ $prefix . $c['name'], $selector, $css, (string) ( $c['tab'] ?? ( $parent['tab'] ?? '' ) ), $c['type'], isset( $c['selectors_dictionary'] ) ? implode( ' ', array_filter( $c['selectors_dictionary'], 'is_string' ) ) : '' ];
		}
	}
};

// Something to show: pictures, posts, a menu and an event that takes bookings.
$pictures = get_posts( [ 'post_type' => 'attachment', 'post_mime_type' => 'image', 'numberposts' => 4, 'fields' => 'ids', 'post_status' => 'inherit' ] );
$gallery = array_map( static fn( $id ) => [ 'id' => $id, 'url' => wp_get_attachment_url( $id ) ], $pictures );
$menu = wp_get_nav_menu_object( 'Styling audit' ) ?: wp_get_nav_menu_object( wp_create_nav_menu( 'Styling audit' ) );
if ( ! wp_get_nav_menu_items( $menu->term_id ) ) {
	$first = wp_update_nav_menu_item( $menu->term_id, 0, [ 'menu-item-title' => 'Home', 'menu-item-url' => home_url( '/' ), 'menu-item-status' => 'publish' ] );
	wp_update_nav_menu_item( $menu->term_id, 0, [ 'menu-item-title' => 'Below', 'menu-item-url' => home_url( '/' ), 'menu-item-status' => 'publish', 'menu-item-parent-id' => $first ] );
}
$event = get_posts( [ 'post_type' => 'refraction_event', 'title' => 'Styling audit event', 'fields' => 'ids', 'post_status' => 'any' ] )[0] ?? wp_insert_post( [ 'post_type' => 'refraction_event', 'post_status' => 'publish', 'post_title' => 'Styling audit event' ] );
foreach ( [ 'start' => gmdate( 'Y-m-d H:i', time() + 9 * DAY_IN_SECONDS ), 'end' => gmdate( 'Y-m-d H:i', time() + 9 * DAY_IN_SECONDS + 7200 ), 'venue' => 'The Hall', 'price' => '$20', 'total_amount' => '$20', 'booking' => 'yes', 'ticket_limit' => 40, 'tickets_per_person' => 4, 'gallery' => implode( ',', $pictures ), 'organizer' => 'Isla' ] as $key => $value ) {
	update_post_meta( $event, '_rfe_' . $key, $value );
}
$made = static function ( string $type, string $title ) {
	global $wpdb; // A form's post type is left out of `any`.
	$old = (int) $wpdb->get_var( $wpdb->prepare( "SELECT ID FROM {$wpdb->posts} WHERE post_title = %s AND post_status = 'publish' AND post_type NOT IN ( 'page', 'revision' ) ORDER BY ID DESC LIMIT 1", $title ) );
	return $old ? Plugin::$instance->documents->get( $old ) : Plugin::$instance->documents->create( $type, [ 'post_title' => $title, 'post_status' => 'publish' ] );
};
$card = $made( 'loop-item', 'Styling audit card' );
$card_id = is_wp_error( $card ) ? 0 : $card->get_main_id();
if ( $card_id ) {
	$card->save( [ 'elements' => [ [ 'id' => 'sttpl01', 'elType' => 'container', 'settings' => [], 'elements' => [ [ 'id' => 'sttpl02', 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => [ 'title' => 'Card' ], 'elements' => [] ] ] ] ] ] );
}
$choices = [ 'field_options' => "a|One\nb|Two", 'option_extras' => [ [ '_id' => 'x1', 'choice' => 'a', 'price' => 5, 'qty' => 'yes', 'qty_max' => 4, 'text' => 'Words', 'badge' => 'New' ] ], 'choice_prices' => 'yes' ];
$samples = [
	'image-gallery' => [ [ 'wp_gallery' => $gallery ] ],
	'image-carousel' => [ [ 'carousel' => $gallery, 'slides_to_show' => '2' ] ],
	'refraction-gallery' => [ [ 'galleries' => [ [ '_id' => 'g1', 'title' => 'One', 'images' => $gallery ], [ '_id' => 'g2', 'title' => 'Two', 'images' => $gallery ] ] ] ],
	'refraction-nav-menu' => [ [ 'menu' => (string) $menu->term_id ], [ 'menu' => (string) $menu->term_id, 'layout' => 'vertical' ] ],
	'refraction-event-button' => [ [ 'event' => (string) $event, 'action' => 'book' ], [ 'event' => (string) $event, 'action' => 'payment' ] ],
	'refraction-event-gallery' => [ [ 'event' => (string) $event ] ],
	'refraction-event-details' => [ [ 'event' => (string) $event ] ],
	'refraction-media-carousel' => [ [], [ 'slides' => array_map( static fn( $g ) => [ '_id' => 'm' . $g['id'], 'image' => $g ], $gallery ) ] ],
	'loop-grid' => [ [ 'template_id' => (string) $card_id, 'pagination_type' => 'numbers_and_prev_next', 'query_posts_per_page' => 1, 'posts_per_page' => 1 ] ],
	'loop-carousel' => [ [ 'template_id' => (string) $card_id ] ],
	'refraction-video-playlist' => [ [ 'videos' => [ [ '_id' => 'v1', 'link' => home_url( '/one.mp4' ), 'title' => 'One', 'duration' => '1:00' ], [ '_id' => 'v2', 'link' => home_url( '/two.mp4' ), 'title' => 'Two', 'duration' => '2:00' ] ] ] ],
	'rfb-field-number' => [ [], [ 'stepper' => 'yes' ], [ 'stepper' => 'yes', 'stepper_look' => 'boxed', 'affix_text' => 'beds' ], [ 'stepper' => 'yes', 'stepper_look' => 'arrows' ], [ 'field_look' => 'buttons', 'field_max' => 4 ], [ 'field_look' => 'slider', 'field_max' => 9, 'slide_ends' => 'yes' ] ],
	'rfb-field-checkbox' => [ $choices, $choices + [ 'choice_look' => 'tiles' ], $choices + [ 'choice_look' => 'cards' ], $choices + [ 'choice_look' => 'pills' ] ],
	'rfb-field-radio' => [ [], $choices + [ 'choice_look' => 'cards' ], [ 'choice_look' => 'segmented' ], [ 'choice_look' => 'tiles' ] ],
	'rfb-field-date' => [ [], [ 'inline' => 'yes', 'date_picker' => 'yes' ], [ 'field_look' => 'strip' ], [ 'field_look' => 'parts' ] ],
	'rfb-field-toggle' => [ [], [] ],
	'rfb-field-event-all-day' => [ [], [] ],
	'rfb-field-time' => [ [], [ 'field_look' => 'buttons' ] ],
	'rfb-field-select' => [ [], [ 'field_look' => 'search' ], [ 'field_look' => 'buttons' ] ],
];

if ( $hover ) {
	// Settings that draw the buttons a widget starts without.
	$long = str_repeat( 'Words enough to be cut after a few lines on any screen. ', 30 );
	// Pictures and a biography: Portfolio lists only posts with one, Author Box shows its text.
	foreach ( get_posts( [ 'numberposts' => 3, 'fields' => 'ids' ] ) as $k => $post_id ) {
		if ( ! has_post_thumbnail( $post_id ) && ! empty( $gallery[ $k ]['id'] ) ) {
			set_post_thumbnail( $post_id, $gallery[ $k ]['id'] );
		}
	}
	update_user_meta( 1, 'description', $long );
	$cut = [ 'box_description_display' => 'clamp', 'box_clamp_by' => 'height', 'box_clamp_height' => [ 'unit' => 'px', 'size' => 60 ], 'box_read_more' => 'yes' ];
	$loop = [ 'template_id' => (string) $card_id, 'posts_per_page' => 1, 'query_posts_per_page' => 1, 'query_post_type' => 'post' ];
	$samples = [
		'video' => [ [ 'show_image_overlay' => 'yes', 'image_overlay' => [ 'url' => $gallery[0]['url'] ?? '', 'id' => $gallery[0]['id'] ?? '' ] ] ],
		'image-box' => [ [ 'box_button_text' => 'Go', 'description_text' => $long ] + $cut ],
		'icon-box' => [ [ 'box_button_text' => 'Go', 'description_text' => $long ] + $cut ],
		'text-editor' => [ [ 'editor' => "<p>$long</p>" ] + $cut ],
		'refraction-nav-menu' => [ [ 'menu' => (string) $menu->term_id, 'layout' => 'dropdown', 'panel_style' => 'offcanvas-right' ] ],
		'theme-author-box' => [ $cut ],
		'refraction-reviews' => [ [ 'reviews' => [ [ '_id' => 'r1', 'name' => 'Ann', 'review' => 'Good' ], [ '_id' => 'r2', 'name' => 'Ben', 'review' => 'Good' ] ], 'slides_to_show' => '1', 'layout' => 'carousel' ] ],
		'refraction-sidebar-panel' => [ [], [ 'look' => 'modal' ] ],
		'rfb-field-event-ticket-limit' => [ [ 'stepper' => 'yes' ], [ 'field_look' => 'buttons', 'field_max' => 4 ] ],
		'rfb-field-event-tickets-per-person' => [ [ 'stepper' => 'yes' ], [ 'field_look' => 'buttons', 'field_max' => 4 ] ],
		'rfb-field-country' => [ [ 'field_look' => 'buttons', 'country_only' => [ 'PH', 'GB' ] ] ],
		'rfb-field-event-category' => [ [ 'field_look' => 'buttons' ] ],
		'refraction-ring-diagram' => [ [ 'arrows' => 'yes' ] ],
		'refraction-dynamic-container' => [ [ 'sc_show' => 'yes', 'layout' => 'slide' ] ],
		'refraction-flip-book' => [ [ 'full' => 'yes', 'play' => 'yes' ] ],
		'refraction-blockquote' => [ [ 'tweet_button' => 'yes' ] ],
		'refraction-form' => [ [], [ 'form_fields' => [ [ '_id' => 'f1', 'custom_id' => 'a', 'field_type' => 'step', 'field_label' => 'One' ], [ '_id' => 'f2', 'custom_id' => 'b', 'field_type' => 'text', 'field_label' => 'Name' ], [ '_id' => 'f3', 'custom_id' => 'c', 'field_type' => 'step', 'field_label' => 'Two' ], [ '_id' => 'f4', 'custom_id' => 'd', 'field_type' => 'text', 'field_label' => 'City' ] ] ] ],
		'loop-grid' => [ $loop + [ 'pagination_type' => 'numbers_prev_next' ], $loop + [ 'pagination_type' => 'load_more' ] ],
		'posts' => [ $loop + [ 'pagination_type' => 'numbers_prev_next' ], $loop + [ 'pagination_type' => 'load_more' ] ],
		'portfolio' => [ $loop + [ 'pagination_type' => 'numbers_prev_next', 'show_filter' => 'yes' ], $loop + [ 'pagination_type' => 'load_more' ] ],
		'blog-posts' => [ $loop + [ 'pagination_type' => 'numbers_prev_next' ] ],
		'blog-archive' => [ [ 'archive_posts_per_page' => 1 ] + $loop + [ 'pagination_type' => 'numbers_prev_next' ] ],
	] + $samples;
}

foreach ( $types as $name => $widget ) {
	if ( $skip( $name ) ) {
		continue;
	}

	$rows = [];

	foreach ( $widget->get_controls() as $id => $c ) {
		if ( 0 === strpos( $id, '_' ) || ! empty( $c['responsive']['min'] ) || ( ! empty( $c['responsive']['max'] ) && 'desktop' !== $c['responsive']['max'] ) ) {
			continue;
		}

		if ( Controls_Manager::REPEATER === $c['type'] ) {
			foreach ( $c['fields'] as $f ) {
				$add( $f, $id . '.', $rows, $c );
			}
		} else {
			$add( $c, '', $rows );
		}
	}

	$out['types'][ $name ] = [ 'title' => $widget->get_title(), 'rows' => $rows ];

	if ( $styled && ! $dress( $name ) ) {
		continue;
	}

	foreach ( $samples[ $name ] ?? [ [] ] as $settings ) {
		$settings += $dress( $name );
		$groups[] = [ 'id' => sprintf( 'st%05x', ++$n ), 'elType' => 'widget', 'widgetType' => $name, 'settings' => $settings, 'elements' => [] ];
	}
}

// The Archive and Single widgets read the page they are on; everything else is happy anywhere.
// Form fields live in a form.
$fields = array_values( array_filter( $groups, static fn( $w ) => 0 === strpos( $w['widgetType'], 'rfb-' ) && ! in_array( $w['widgetType'], [ 'rfb-steps', 'rfb-form-canvas' ], true ) ) );
$groups = array_values( array_filter( $groups, static fn( $w ) => ! in_array( $w, $fields, true ) ) );
$form = $made( 'rfb-form', "$label form" );

if ( ! is_wp_error( $form ) ) {
	$form->save( [ 'elements' => [ [ 'id' => 'stform0', 'elType' => 'container', 'settings' => [], 'elements' => $fields ] ], 'settings' => [ 'post_status' => 'publish' ] ] );
	$out['pages'][] = $page_of( "$label form page", [ 'post_content' => '[refraction_form collection="' . get_post_meta( $form->get_main_id(), '_rfb_collection', true ) . '"]' ] );
}

foreach ( array_chunk( $groups, (int) ( $args[1] ?? 40 ) ) as $i => $widgets ) {
	$page = $page_of( "$label " . ( $i + 1 ), [] );
	$elements = [];

	foreach ( $widgets as $k => $w ) {
		// Nested widgets keep the containers they start with.
		$type = $types[ $w['widgetType'] ];
		$children = [];
		$defaults = $type->get_config()['defaults']['elements'] ?? [];
		$make = static function ( array $els, string $base ) use ( &$make ): array {
			return array_values( array_map( static function ( $el, $j ) use ( &$make, $base ) {
				$id = $base . dechex( $j );
				return [ 'id' => $id, 'elType' => $el['elType'] ?? 'container', 'isInner' => true, 'settings' => $el['settings'] ?? [], 'elements' => $make( $el['elements'] ?? [], $id ) ] + ( isset( $el['widgetType'] ) ? [ 'widgetType' => $el['widgetType'] ] : [] );
			}, $els, array_keys( $els ) ) );
		};
		$w['elements'] = $make( (array) $defaults, $w['id'] );
		$elements[] = [ 'id' => 'sc' . $w['id'], 'elType' => 'container', 'isInner' => false, 'settings' => [], 'elements' => [ $w ] ];
	}

	update_post_meta( $page, '_refraction_edit_mode', 'builder' );
	update_post_meta( $page, '_refraction_template_type', 'wp-page' );
	update_post_meta( $page, '_refraction_data', wp_slash( wp_json_encode( $elements ) ) );
	$out['pages'][] = $page;
}

// Pages that already show what needs a record or a visitor's data, dressed the same way.
foreach ( $styled ? array_filter( explode( ',', $args[3] ?? '' ) ) : [] as $id ) {
	$walk = static function ( array $els ) use ( &$walk, $dress ): array {
		return array_map( static function ( $el ) use ( $walk, $dress ) {
			$el['settings'] = (array) ( $el['settings'] ?? [] ) + $dress( $el['widgetType'] ?? '' );
			$el['elements'] = $walk( $el['elements'] ?? [] );
			return $el;
		}, $els );
	};
	$page = $page_of( "$label copy $id", [] );
	foreach ( get_post_meta( (int) $id ) as $key => $values ) {
		if ( 0 === strpos( $key, '_refraction_' ) && ! in_array( $key, [ '_refraction_css', '_refraction_element_cache' ], true ) ) {
			update_post_meta( $page, $key, wp_slash( maybe_unserialize( $values[0] ) ) );
		}
	}
	update_post_meta( $page, '_refraction_data', wp_slash( wp_json_encode( $walk( json_decode( get_post_meta( (int) $id, '_refraction_data', true ), true ) ) ) ) );
	$out['pages'][] = $page;
}

foreach ( $hover ? \Refraction\Modules\HoverMotion\Classes\Hover_Parts::all() : [] as $name => $sections ) {
	$controls = isset( $types[ $name ] ) ? $types[ $name ]->get_controls() : null;
	$out['parts'][ $name ] = null === $controls ? null : [];
	foreach ( null === $controls ? [] : $sections as $section => $parts ) {
		foreach ( $parts as $id => $part ) {
			$out['parts'][ $name ][] = [ 'id' => $id, 'label' => $part[0], 'selector' => $part[1], 'section' => isset( $controls[ $section ] ), 'there' => isset( $controls[ "rfh_{$id}_hover_animation" ] ) ];
		}
	}
}

if ( $styled && ! $hover ) {
	foreach ( array_keys( \Refraction\Modules\PartStyles\Classes\Parts::all() ) as $name ) {
		$controls = isset( $types[ $name ] ) ? $types[ $name ]->get_controls() : null;
		$out['parts'][ $name ] = null === $controls ? null : [];
		foreach ( null === $controls ? [] : \Refraction\Modules\PartStyles\Classes\Parts::of( $name ) as $section => $parts ) {
			foreach ( 0 === strpos( $section, 'after:' ) ? array_merge( ...array_values( array_column( $parts, 'parts' ) ) ) : $parts as $id => $part ) {
				$out['parts'][ $name ][] = [ 'id' => $id, 'section' => $section, 'selector' => $part[1], 'what' => $part[2], 'hover' => ! empty( $part[3]['hover'] ), 'there' => (bool) preg_grep( "/^rfs_{$id}_/", array_keys( $controls ) ) ];
			}
		}
	}
}

Plugin::$instance->files_manager->clear_cache();
file_put_contents( $args[0], wp_json_encode( $out ) );
echo count( $out['types'] ) . ' widgets, pages ' . implode( ' ', $out['pages'] ) . "\n";

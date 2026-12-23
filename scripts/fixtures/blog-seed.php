<?php
/**
 * Test fixture for scripts/check-blog-widgets.mjs (run with `wp eval-file`, test sites only).
 *
 * Env BLOG_ACTION:
 *   content   three categories and 14 posts over four months (one without a picture, one with comments), an archive
 *             template for categories, and the pages the check opens; prints their addresses and ids as JSON
 *   cleanup   delete everything this fixture made (marked `_blog_fixture`)
 */
wp_set_current_user( 1 );
require_once ABSPATH . 'wp-admin/includes/image.php';

const BLOG_MARK = '_blog_fixture';

function blog_cleanup(): void {
	foreach ( get_posts( [ 'post_type' => [ 'post', 'page', 'attachment', 'refraction_library' ], 'post_status' => 'any', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => BLOG_MARK, 'meta_value' => '1' ] ) as $id ) {
		'attachment' === get_post_type( $id ) ? wp_delete_attachment( $id, true ) : wp_delete_post( $id, true );
	}

	foreach ( [ 'walks', 'food-and-drink', 'places-to-stay' ] as $slug ) {
		$term = get_term_by( 'slug', $slug, 'category' );
		$term && wp_delete_term( $term->term_id, 'category' );
	}
}

/** A drawn landscape: sky, sun, and ranges of hills, each closer one darker. */
function blog_picture( int $seed ): int {
	mt_srand( $seed * 97 );
	$looks = [
		[ [ 246, 196, 140 ], [ 111, 148, 178 ], [ 38, 60, 84 ] ], [ [ 214, 228, 236 ], [ 128, 158, 150 ], [ 36, 70, 58 ] ],
		[ [ 250, 214, 190 ], [ 196, 116, 104 ], [ 72, 36, 58 ] ], [ [ 176, 214, 232 ], [ 84, 140, 160 ], [ 18, 56, 78 ] ],
		[ [ 240, 226, 180 ], [ 170, 160, 92 ], [ 70, 74, 36 ] ],
	];
	[ $sky, $far, $near ] = $looks[ $seed % 5 ];
	$w = 1200;
	$h = 800;
	$im = imagecreatetruecolor( $w, $h );
	$mix = static fn( array $a, array $b, float $t ): array => [ (int) ( $a[0] + ( $b[0] - $a[0] ) * $t ), (int) ( $a[1] + ( $b[1] - $a[1] ) * $t ), (int) ( $a[2] + ( $b[2] - $a[2] ) * $t ) ];

	for ( $y = 0; $y < $h; $y++ ) {
		imageline( $im, 0, $y, $w, $y, imagecolorallocate( $im, ...$mix( $mix( $sky, $far, 0.55 ), $sky, min( 1, $y / 480 ) ) ) );
	}

	imagefilledellipse( $im, mt_rand( 250, 950 ), mt_rand( 160, 300 ), 120, 120, imagecolorallocate( $im, ...$mix( $sky, [ 255, 255, 255 ], 0.7 ) ) );

	for ( $layer = 0; $layer < 5; $layer++ ) {
		$color = imagecolorallocate( $im, ...$mix( $far, $near, $layer / 4 ) );
		[ $p1, $p2, $f1, $f2 ] = [ mt_rand( 0, 628 ) / 100, mt_rand( 0, 628 ) / 100, mt_rand( 20, 45 ) / 10000, mt_rand( 80, 150 ) / 10000 ];

		for ( $x = 0; $x < $w; $x++ ) {
			$top = 330 + $layer * 95 + (int) ( 70 * sin( $x * $f1 + $p1 ) + 22 * sin( $x * $f2 + $p2 ) );
			imageline( $im, $x, $top, $x, $h, $color );
		}
	}

	ob_start();
	imagejpeg( $im, null, 82 );
	$upload = wp_upload_bits( "blog-check-$seed.jpg", null, ob_get_clean() );
	$id = wp_insert_attachment( [ 'post_mime_type' => 'image/jpeg', 'post_title' => "Blog check $seed", 'post_status' => 'inherit' ], $upload['file'] );
	wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, $upload['file'] ) );
	update_post_meta( $id, BLOG_MARK, '1' );

	return $id;
}

blog_cleanup();

if ( 'cleanup' === getenv( 'BLOG_ACTION' ) ) {
	echo wp_json_encode( [ 'ok' => true ] );
	return;
}

$terms = [];

foreach ( [ 'walks' => 'Walks', 'food-and-drink' => 'Food and drink', 'places-to-stay' => 'Places to stay' ] as $slug => $name ) {
	$terms[ $slug ] = wp_insert_term( $name, 'category', [ 'slug' => $slug, 'description' => 'walks' === $slug ? 'Routes we have walked ourselves, from an hour along the loch to a full day on the ridge.' : '' ] )['term_id'];
}

$tag = wp_insert_term( 'Family days', 'post_tag' );
$posts = [
	[ 'Seven quiet lochs within an hour of Inverness', 'walks', 420 ], [ 'Where to eat after a wet day on the hill', 'food-and-drink', 640 ],
	[ 'A cabin with no signal, and why we went back', 'places-to-stay', 900 ], [ 'The ridge walk everyone starts too late', 'walks', 1500 ],
	[ 'Smoked haddock soup, the way Moira makes it', 'food-and-drink', 380 ], [ 'Three glens for a first visit', 'walks', 700 ],
	[ 'Bothies: what to bring and what to leave', 'places-to-stay', 820 ], [ 'Parking, tides and seals at Rosemarkie', 'walks', 300 ],
	[ 'A bakery map for the long way north', 'food-and-drink', 560 ], [ 'Winter light: the best four hours of the day', 'walks', 460 ],
	[ 'Small hotels with a proper drying room', 'places-to-stay', 610 ], [ 'The old railway path to Strathpeffer', 'walks', 520 ],
	[ 'Cheese, oatcakes and one good knife', 'food-and-drink', 240 ], [ 'Camping by the water without the midges', 'places-to-stay', 730 ],
];
$lines = [ 'Most people drive straight past the turning.', 'The path is easy to follow and the views open up early.', 'Bring a flask and leave more time than you think you need.', 'We went on a weekday in the rain and had it to ourselves.' ];
$ids = [];

foreach ( $posts as $i => [ $title, $slug, $words ] ) {
	$body = '';

	while ( str_word_count( $body ) < $words ) {
		$body .= $lines[ ( $i + str_word_count( $body ) ) % 4 ] . ' ';
	}

	$id = wp_insert_post( [
		'post_title' => $title, 'post_status' => 'publish', 'post_author' => 1, 'post_content' => trim( $body ), 'post_category' => [ $terms[ $slug ] ],
		'post_date' => gmdate( 'Y-m-d H:i:s', strtotime( '2026-12-14 09:00:00' ) - $i * 8 * DAY_IN_SECONDS ),
	] );
	update_post_meta( $id, BLOG_MARK, '1' );
	6 === $i || set_post_thumbnail( $id, blog_picture( $i + 1 ) );
	$ids[] = $id;
}

foreach ( [ 'Lovely route.', 'We did this last week.', 'Thank you.' ] as $words ) {
	wp_insert_comment( [ 'comment_post_ID' => $ids[3], 'comment_content' => $words, 'comment_author' => 'Isla', 'comment_approved' => 1 ] );
}

$hidden = wp_insert_post( [ 'post_title' => 'Hidden draft post', 'post_status' => 'draft', 'post_content' => 'Hidden', 'post_category' => [ $terms['walks'] ] ] );
update_post_meta( $hidden, BLOG_MARK, '1' );

$docs = \Refraction\Plugin::$instance->documents;
$make = static function ( string $type, string $title, array $elements, array $settings = [] ) use ( $docs ): int {
	$doc = $docs->create( $type, [ 'post_title' => $title, 'post_status' => 'publish' ] );
	$doc->save( [ 'elements' => $elements, 'settings' => [ 'post_status' => 'publish' ] + $settings ] );
	update_post_meta( $doc->get_main_id(), BLOG_MARK, '1' );

	return $doc->get_main_id();
};
$box = static fn( string $id, array $widgets ): array => [ 'id' => $id, 'elType' => 'container', 'settings' => [ 'content_width' => 'boxed', 'padding' => [ 'unit' => 'px', 'top' => '40', 'right' => '20', 'bottom' => '40', 'left' => '20', 'isLinked' => false ] ], 'elements' => $widgets ];
$w = static fn( string $id, string $type, array $settings ): array => [ 'id' => $id, 'elType' => 'widget', 'widgetType' => $type, 'settings' => $settings, 'elements' => [] ];
$query = [ 'query_include_term_ids' => array_values( $terms ) ];
$out = [ 'terms' => $terms, 'posts' => $ids, 'pages' => [] ];

foreach ( json_decode( (string) getenv( 'BLOG_PAGES' ), true ) as $name => $widgets ) {
	$id = $make( 'wp-page', "Blog check $name", array_map( static fn( $one, $i ) => $box( "bbox$name$i", [ $w( $one[0], $one[1], $one[2] + ( 'blog-posts' === $one[1] ? $query : [] ) ) ] ), $widgets, array_keys( $widgets ) ) );
	update_post_meta( $id, '_wp_page_template', 'refraction_canvas' );
	$out['pages'][ $name ] = [ 'id' => $id, 'url' => get_permalink( $id ) ];
}

$archive = $make( 'archive', 'Blog check archive', [ $box( 'barchbox', [ $w( 'barch', 'blog-archive', [ 'archive_posts_per_page' => 3, 'layout' => 'lead', 'pagination_type' => 'numbers_prev_next' ] ) ] ) ] );
( new \Refraction\Modules\ThemeBuilder\Classes\Conditions_Store() )->save_rules( $archive, 'archive', [ 'include/archive' ] );
$out['archive'] = $archive;
$out['walks'] = get_term_link( $terms['walks'], 'category' );
echo wp_json_encode( $out );

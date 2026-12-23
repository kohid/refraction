<?php
namespace Refraction\Modules\LoopBuilder\Widgets;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Archive Posts: the Posts widget with the query of the current page (category, tag, author, date, search or
 * post type archive, and the blog page). On any other page it shows the latest posts, which is what the
 * editor preview needs.
 */
class Archive_Posts extends Posts {

	use Archive_Query_Trait;

	public function get_name() {
		return 'archive-posts';
	}

	public function get_title() {
		return esc_html__( 'Archive Posts', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-archive-posts';
	}

	public function get_keywords() {
		return [ 'archive', 'posts', 'query', 'category', 'tag', 'search', 'loop' ];
	}

	protected function get_layout_class(): string {
		return 'refraction-loop--posts refraction-loop--archive';
	}
}

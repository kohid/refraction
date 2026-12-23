<?php
namespace Refraction\Modules\LoopBuilder\Widgets;

use Refraction\Controls_Manager;
use Refraction\Modules\LoopBuilder\Classes\Query_Runner;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A loop widget that lists the archive being viewed (Archive Posts, Blog Archive): its Query section (only how many
 * posts) and its query, from the page's own query or, over REST, from the signed token. Elsewhere it lists the latest
 * posts, which is what the editor preview needs.
 */
trait Archive_Query_Trait {

	public function uses_archive_query(): bool {
		return true;
	}

	protected function register_query_controls( array $exclude = [] ): void {
		$this->start_controls_section(
			'section_query',
			[
				'label' => esc_html__( 'Query', 'refraction' ),
				'tab' => Controls_Manager::TAB_CONTENT,
			]
		);

		$this->add_control(
			'archive_notice',
			[
				'type' => Controls_Manager::RAW_HTML,
				'raw' => esc_html__( 'This widget lists the posts of the archive being viewed (category, tag, author, date, search, post type archive or blog page). Elsewhere it shows the latest posts.', 'refraction' ),
				'content_classes' => 'refraction-descriptor',
			]
		);

		$this->add_control(
			'archive_posts_per_page',
			[
				'label' => esc_html__( 'Posts per page', 'refraction' ),
				'type' => Controls_Manager::NUMBER,
				'default' => 9,
				'min' => 1,
				'max' => 100,
			]
		);

		$this->end_controls_section();
	}

	/** The archive's query variables: the token's over REST, the page's own otherwise, [] when it is not an archive. */
	protected function get_archive_vars( array $opts ): array {
		return (array) ( $opts['archive_vars'] ?? ( ( is_archive() || is_home() || is_search() ) && ! is_singular() ? Query_Runner::archive_vars() : [] ) );
	}

	protected function get_query_args( int $paged, ?array $filter, array $opts ): array {
		$per_page = max( 1, (int) $this->get_settings_for_display( 'archive_posts_per_page' ) );

		return Query_Runner::apply_filter( Query_Runner::archive_args( $this->get_archive_vars( $opts ), $per_page, $paged ), Query_Runner::sanitize_filter( $filter ) );
	}
}

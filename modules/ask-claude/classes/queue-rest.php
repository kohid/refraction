<?php
namespace Refraction\Modules\AskClaude\Classes;

use Refraction\Modules\AskClaude\Module;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The Claude Code queue over REST (refraction/v1/ask-claude/jobs). The site never calls Claude here: people queue
 * requests from the editor, and a Claude Code session (on the person's own Claude plan) watches the queue with
 * scripts/claude/ask-claude-queue.mjs, reads each brief, builds the elements and sends them back. Every result is
 * checked by Layout_Sanitizer before it is stored; the person puts it on the page from the panel (Page_Rest).
 *
 * Editor routes: anyone who may edit the page (own requests). Builder routes: the refraction_claude_build capability
 * (role refraction_claude_builder, for an Application Password that can do nothing else) or administrators.
 */
class Queue_Rest {

	const NS = 'refraction/v1';
	const BASE = '/ask-claude/jobs';
	const HOURLY_LIMIT = 20;
	const MAX_OPEN = 5;

	private static function error( string $message, int $status ): \WP_Error {
		return new \WP_Error( 'refraction_ask_claude', $message, [ 'status' => $status ] );
	}

	public function register(): void {
		$editor = static function ( \WP_REST_Request $request ) {
			return Module::can_use() && current_user_can( 'edit_post', (int) $request->get_param( 'post_id' ) );
		};
		$owner = static function ( \WP_REST_Request $request ) {
			$job = Job_Queue::get( (int) $request['id'] );

			return $job && Module::can_use() && ( get_current_user_id() === $job['author'] || current_user_can( 'manage_options' ) || ( ! empty( $job['proposal'] ) && current_user_can( 'edit_post', $job['post_id'] ) ) );
		};
		$builder = [ Job_Queue::class, 'can_build' ];
		$routes = [
			[ self::BASE, 'POST', 'create', $editor ],
			[ self::BASE, 'GET', 'mine', $editor ],
			[ self::BASE . '/all', 'GET', 'everywhere', [ Module::class, 'can_use' ] ],
			[ self::BASE . '/(?P<id>\d+)', 'DELETE', 'remove', $owner ],
			[ self::BASE . '/(?P<id>\d+)/again', 'GET', 'again', $owner ],
			[ self::BASE . '/watch', 'POST', 'watch', $builder ],
			[ self::BASE . '/(?P<id>\d+)/brief', 'GET', 'brief', $builder ],
			[ self::BASE . '/(?P<id>\d+)/start', 'POST', 'start', $builder ],
			[ self::BASE . '/(?P<id>\d+)/result', 'POST', 'result', $builder ],
			[ self::BASE . '/(?P<id>\d+)/preview', 'POST', 'preview', $builder ],
			[ self::BASE . '/(?P<id>\d+)/decline', 'POST', 'decline', $builder ],
		];

		foreach ( $routes as [ $route, $method, $callback, $permission ] ) {
			register_rest_route( self::NS, $route, [ 'methods' => $method, 'callback' => [ $this, $callback ], 'permission_callback' => $permission ] );
		}
	}

	/** What the editor shows of a request (the result only when it is ready). */
	private static function public_view( array $job ): array {
		$out = [
			'id' => $job['id'],
			'state' => $job['state'],
			'mode' => $job['mode'],
			'title' => get_the_title( $job['id'] ),
			'target' => $job['target'] ?? '',
			'note' => $job['note'] ?? '',
		];

		if ( 'ready' === $job['state'] ) {
			$out += [ 'elements' => $job['elements'] ?? [], 'summary' => $job['summary'] ?? '', 'dropped' => $job['dropped'] ?? [], 'page_settings' => (object) ( $job['page_settings'] ?? [] ) ];
		} elseif ( 'applied' === $job['state'] ) {
			$out += [ 'summary' => $job['summary'] ?? '', 'dropped' => $job['dropped'] ?? [], 'view' => $job['view'] ?? '' ];
		}

		return $out;
	}

	public function create( \WP_REST_Request $request ) {
		$prompt = trim( sanitize_textarea_field( (string) $request->get_param( 'prompt' ) ) );
		$mode = (string) $request->get_param( 'mode' );
		$post_id = (int) $request->get_param( 'post_id' );

		if ( '' === $prompt ) {
			return self::error( __( 'Describe what Claude should build.', 'refraction' ), 400 );
		}

		if ( mb_strlen( $prompt ) > Rest::MAX_PROMPT ) {
			/* translators: %s: Maximum number of characters. */
			return self::error( sprintf( __( 'The description is longer than %s characters. Shorten it, or build the page in two parts with "Add a section".', 'refraction' ), number_format_i18n( Rest::MAX_PROMPT ) ), 400 );
		}

		if ( ! in_array( $mode, [ 'page', 'section', 'selected' ], true ) ) {
			return self::error( __( 'Unknown mode.', 'refraction' ), 400 );
		}

		if ( count( Job_Queue::find( [ 'author' => get_current_user_id(), 'states' => [ 'queued', 'building' ] ] ) ) >= self::MAX_OPEN ) {
			return self::error( __( 'You already have 5 requests waiting. Wait for one to finish, or cancel one.', 'refraction' ), 429 );
		}

		$count_key = 'rf_ask_claude_jobs_' . get_current_user_id();
		$count = (int) get_transient( $count_key );

		if ( $count >= self::HOURLY_LIMIT ) {
			return self::error( __( 'You reached the limit of requests for this hour. Try again later.', 'refraction' ), 429 );
		}

		set_transient( $count_key, $count + 1, HOUR_IN_SECONDS );
		$id = Job_Queue::create( $post_id, [
			'prompt' => $prompt,
			'mode' => $mode,
			'context' => 'page' === $mode ? '' : substr( (string) $request->get_param( 'context' ), 0, Rest::MAX_CONTEXT ),
			'use_styles' => (bool) $request->get_param( 'use_styles' ),
			'target' => preg_replace( '/[^a-z0-9]/i', '', (string) $request->get_param( 'target' ) ),
		] );

		if ( is_wp_error( $id ) ) {
			return self::error( $id->get_error_message(), 500 );
		}

		return [ 'job' => self::public_view( Job_Queue::get( $id ) ), 'watching' => Job_Queue::watching() ];
	}

	public function mine( \WP_REST_Request $request ) {
		// Own requests, and proposals made over MCP, which are for whoever edits the page.
		$jobs = array_values( array_filter( Job_Queue::find( [ 'post_id' => (int) $request->get_param( 'post_id' ) ] ), static function ( $job ) {
			return get_current_user_id() === $job['author'] || ! empty( $job['proposal'] );
		} ) );

		return [ 'jobs' => array_map( [ self::class, 'public_view' ], $jobs ), 'watching' => Job_Queue::watching() ];
	}

	/**
	 * For the Claude screen: the requests of every page, newest first (the last 50). Own ones and proposals for pages
	 * the person may edit; administrators see everyone's. Without the elements: a result is put on from its page.
	 */
	public function everywhere() {
		$me = get_current_user_id();
		$all = current_user_can( 'manage_options' );
		$jobs = array_filter( Job_Queue::find( [ 'order' => 'DESC' ] ), static function ( $job ) use ( $me, $all ) {
			return $all || $me === $job['author'] || ( ! empty( $job['proposal'] ) && current_user_can( 'edit_post', $job['post_id'] ) );
		} );

		return [
			'jobs' => array_map( static function ( $job ) use ( $me ) {
				$view = self::public_view( $job );
				$page = get_post( $job['post_id'] );
				$author = $me === $job['author'] ? null : get_userdata( $job['author'] );
				unset( $view['elements'], $view['page_settings'] );

				return $view + [
					'page' => $page ? [ 'id' => $page->ID, 'title' => get_the_title( $page ), 'editable' => (bool) Module::editable( $page->ID ) ] : null,
					/* translators: %s: A length of time, like "2 hours". */
					'when' => empty( $job['queued'] ) ? '' : sprintf( __( '%s ago', 'refraction' ), human_time_diff( (int) $job['queued'] ) ),
					'by' => $author ? $author->display_name : '',
					'proposal' => ! empty( $job['proposal'] ),
				];
			}, array_values( $jobs ) ),
			'watching' => Job_Queue::watching(),
		];
	}

	/** What was asked, whole, to ask it again or change it. */
	public function again( \WP_REST_Request $request ) {
		$job = Job_Queue::get( (int) $request['id'] );

		return [ 'prompt' => (string) ( $job['prompt'] ?? '' ), 'mode' => $job['mode'], 'post_id' => $job['post_id'] ];
	}

	/** Cancel a request, remove a declined one, or clear one after its result was inserted. */
	public function remove( \WP_REST_Request $request ) {
		self::remove_preview( (int) $request['id'] );
		Job_Queue::delete( (int) $request['id'] );

		return [ 'removed' => true ];
	}

	/** The watcher's beat: also puts stalled requests back in the queue, and lists what waits. */
	public function watch() {
		Job_Queue::beat();
		$now = time();
		$waiting = [];

		foreach ( Job_Queue::find( [ 'states' => [ 'queued', 'building' ] ] ) as $job ) {
			if ( Job_Rules::is_stale( $job['state'], (int) $job['started'], $now ) ) {
				$job = Job_Queue::move( $job, 'requeue' );
			}

			if ( $job && 'queued' === $job['state'] ) {
				$waiting[] = [ 'id' => $job['id'], 'mode' => $job['mode'], 'title' => get_the_title( $job['id'] ), 'post_id' => $job['post_id'], 'queued' => (int) $job['queued'] ];
			}
		}

		return [ 'waiting' => $waiting ];
	}

	private static function job_or_error( int $id ) {
		$job = Job_Queue::get( $id );

		return $job ?: self::error( __( 'No such request.', 'refraction' ), 404 );
	}

	/** Everything Claude Code needs for one request: the same self-contained prompt as the Claude.ai chat mode. */
	public function brief( \WP_REST_Request $request ) {
		$job = self::job_or_error( (int) $request['id'] );

		if ( is_wp_error( $job ) ) {
			return $job;
		}

		return [
			'id' => $job['id'],
			'state' => $job['state'],
			'mode' => $job['mode'],
			'prompt' => Prompt_Builder::chat( new Widget_Specs( $job['post_id'] ), $job ),
		];
	}

	private function step( \WP_REST_Request $request, string $move, array $changes = [] ) {
		$job = self::job_or_error( (int) $request['id'] );

		if ( is_wp_error( $job ) ) {
			return $job;
		}

		$moved = Job_Queue::move( $job, $move, $changes );

		/* translators: %s: The request's state. */
		return $moved ? [ 'id' => $moved['id'], 'state' => $moved['state'] ] : self::error( sprintf( __( 'Not possible while the request is %s.', 'refraction' ), $job['state'] ), 409 );
	}

	public function start( \WP_REST_Request $request ) {
		return $this->step( $request, 'start' );
	}

	public function decline( \WP_REST_Request $request ) {
		self::remove_preview( (int) $request['id'] );

		return $this->step( $request, 'decline', [ 'note' => mb_substr( sanitize_textarea_field( (string) $request->get_param( 'note' ) ), 0, 500 ) ] );
	}

	/** The answer is checked like any other; when nothing usable is left the request stays open, so it can be resent. */
	public function result( \WP_REST_Request $request ) {
		$job = self::job_or_error( (int) $request['id'] );

		if ( is_wp_error( $job ) ) {
			return $job;
		}

		$answer = (string) $request->get_param( 'answer' );
		$parsed = strlen( $answer ) <= Prompt_Builder::MAX_ANSWER ? Prompt_Builder::parse_answer( $answer ) : null;

		if ( ! $parsed ) {
			return self::error( 'No complete JSON object {"elements": [...], "summary": "..."} was found in the answer.', 422 );
		}

		[ $elements, $dropped, $ok, $ignored, $site_style ] = Prompt_Builder::clean( new Widget_Specs( $job['post_id'] ), $parsed['elements'], $job['mode'], ! empty( $job['use_styles'] ) );

		if ( ! $ok ) {
			return new \WP_Error( 'refraction_ask_claude', 'selected' === $job['mode'] ? 'Send exactly one valid element.' : 'No valid element was left after checking. Use only catalog widgets and the listed settings.', [ 'status' => 422, 'dropped' => $dropped, 'ignored_settings' => $ignored ] );
		}

		[ $page_settings, $page_ignored ] = 'page' === $job['mode'] ? Prompt_Builder::clean_page( new Widget_Specs( $job['post_id'] ), $parsed['page_settings'] ?? [] ) : [ [], [] ];
		$ignored = array_merge( $ignored, array_map( static function ( $name ) {
			return 'page: ' . $name;
		}, $page_ignored ) );
		$moved = $this->step( $request, 'result', [ 'elements' => $elements, 'summary' => sanitize_textarea_field( $parsed['summary'] ), 'dropped' => $dropped, 'page_settings' => $page_settings ] );

		if ( is_wp_error( $moved ) ) {
			return $moved;
		}

		self::remove_preview( $job['id'] );
		$put = self::put_on_page( Job_Queue::get( $job['id'] ) );

		return [
			'id' => $job['id'],
			'state' => true === $put ? 'applied' : $moved['state'],
			'dropped' => $dropped,
			'ignored_settings' => $ignored,
			'site_style' => $site_style,
			'applied' => true === $put,
			'not_applied' => is_string( $put ) ? $put : '',
		];
	}

	/**
	 * Puts a finished result on the page for the person who asked (0.152.7): they asked for it in the panel, for this
	 * page, so it does not wait for a second click. It is saved as that person (the Claude Code account itself never
	 * edits their pages), after a revision of the page, as "Put it on the page" does. When they cannot edit the page
	 * any more, or the section to change is gone, it stays Ready in their panel. Proposals made over MCP are offered,
	 * never put on a page.
	 *
	 * @param array|null $job The request, now ready.
	 * @return true|string|null True when it is on the page; why not; null when it is not for putting on a page.
	 */
	private static function put_on_page( ?array $job ) {
		$author = $job ? (int) $job['author'] : 0;

		if ( ! $job || ! empty( $job['proposal'] ) || ! $author || ! user_can( $author, 'edit_post', $job['post_id'] ) ) {
			return null;
		}

		$previous = get_current_user_id();
		wp_set_current_user( $author );

		try {
			$page = Module::can_use() ? Page_Rest::put( (int) $job['post_id'], (string) $job['mode'], (string) ( $job['target'] ?? '' ), $job['elements'] ?? [], $job['page_settings'] ?? [] ) : null;
		} finally {
			wp_set_current_user( $previous );
		}

		if ( ! is_array( $page ) ) {
			return is_wp_error( $page ) ? $page->get_error_message() : null;
		}

		Job_Queue::move( $job, 'applied', [ 'view' => $page['view'] ] );

		return true;
	}

	/** The meta that ties a preview draft to its request. */
	const PREVIEW_META = '_refraction_ask_preview';

	private static function preview_id( int $job_id ): int {
		$ids = get_posts( [ 'post_type' => 'page', 'post_status' => 'draft', 'meta_key' => self::PREVIEW_META, 'meta_value' => $job_id, 'fields' => 'ids', 'posts_per_page' => 1 ] ); // phpcs:ignore WordPress.DB.SlowDBQuery -- One lookup per preview.

		return $ids ? (int) $ids[0] : 0;
	}

	public static function remove_preview( int $job_id ): void {
		$id = self::preview_id( $job_id );

		if ( $id ) {
			wp_delete_post( $id, true );
		}
	}

	/** Replaces the element with this id in a tree; false when it is not there. */
	private static function replace_in( array &$elements, string $id, array $replacement ): bool {
		foreach ( $elements as $i => $element ) {
			if ( ( $element['id'] ?? '' ) === $id ) {
				$elements[ $i ] = $replacement;

				return true;
			}

			if ( ! empty( $element['elements'] ) && self::replace_in( $elements[ $i ]['elements'], $id, $replacement ) ) {
				return true;
			}
		}

		return false;
	}

	/**
	 * A draft copy of the page with the answer in place (the whole page, the page plus the new section, or the page
	 * with the selected element replaced), so Claude Code can look at it in a browser and improve it before sending
	 * the result. The draft opens through a secret link without logging in, stays a draft and is deleted when the
	 * result or a decline is sent. Nothing changes on the person's page.
	 */
	public function preview( \WP_REST_Request $request ) {
		$job = self::job_or_error( (int) $request['id'] );

		if ( is_wp_error( $job ) ) {
			return $job;
		}

		$answer = (string) $request->get_param( 'answer' );
		$parsed = strlen( $answer ) <= Prompt_Builder::MAX_ANSWER ? Prompt_Builder::parse_answer( $answer ) : null;

		if ( ! $parsed ) {
			return self::error( 'No complete JSON object {"elements": [...], "summary": "..."} was found in the answer.', 422 );
		}

		[ $elements, $dropped, $ok, $ignored, $site_style ] = Prompt_Builder::clean( new Widget_Specs( $job['post_id'] ), $parsed['elements'], $job['mode'], ! empty( $job['use_styles'] ) );

		if ( ! $ok ) {
			return new \WP_Error( 'refraction_ask_claude', 'No valid element was left after checking.', [ 'status' => 422, 'dropped' => $dropped, 'ignored_settings' => $ignored ] );
		}

		$source = Plugin::$instance->documents->get( (int) $job['post_id'], false );
		$current = $source ? (array) $source->get_elements_data() : [];
		$page = $elements;

		if ( 'section' === $job['mode'] ) {
			$page = array_merge( $current, $elements );
		} elseif ( 'selected' === $job['mode'] ) {
			$page = $current;
			$element = 'widget' === $elements[0]['elType'] ? [ 'id' => $elements[0]['id'] . 'w', 'elType' => 'container', 'isInner' => false, 'settings' => [], 'elements' => $elements ] : $elements[0];

			$target = (string) ( $job['target'] ?? '' );

			if ( '' === $target || ! self::replace_in( $page, $target, $elements[0] ) ) {
				$page[] = $element;
			}
		}

		$id = self::preview_id( $job['id'] );

		if ( ! $id ) {
			$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'draft', 'post_title' => 'Ask Claude preview #' . $job['id'] ], true );

			if ( is_wp_error( $id ) ) {
				return self::error( $id->get_error_message(), 500 );
			}

			update_post_meta( $id, self::PREVIEW_META, $job['id'] );
			update_post_meta( $id, Draft_Preview::FLAG, 1 );
			update_post_meta( $id, '_refraction_edit_mode', 'builder' );
		}

		$settings = $source ? (array) $source->get_settings() : [];
		$settings = array_intersect_key( $settings, array_flip( [ 'template', 'background_background', 'background_color', 'background_color_b', 'background_gradient_angle', 'padding', 'margin' ] ) );

		if ( 'page' === $job['mode'] ) {
			[ $page_settings, $page_ignored ] = Prompt_Builder::clean_page( new Widget_Specs( $job['post_id'] ), $parsed['page_settings'] ?? [] );
			$settings = array_merge( $settings, $page_settings );
			$ignored = array_merge( $ignored, array_map( static function ( $name ) {
				return 'page: ' . $name;
			}, $page_ignored ) );
		}

		if ( empty( $settings['template'] ) ) {
			$template = (string) get_page_template_slug( (int) $job['post_id'] );
			$settings['template'] = '' !== $template ? $template : 'default';
		}

		$document = Plugin::$instance->documents->get( $id, false );

		if ( ! $document || false === $document->save( [ 'elements' => $page, 'settings' => $settings ] ) ) {
			return self::error( 'The preview could not be saved.', 500 );
		}

		return [ 'id' => $job['id'], 'preview' => Draft_Preview::renew( $id ), 'dropped' => $dropped, 'ignored_settings' => $ignored, 'site_style' => $site_style ];
	}
}

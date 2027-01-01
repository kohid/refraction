<?php
namespace Refraction\Modules\AskClaude\Classes;

use Refraction\Modules\AskClaude\Module;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Ask Claude outside the editor (0.152.5: the panel opens from the WordPress admin bar). The panel cannot insert into an
 * open document any more, so the page is read and written here:
 *
 * - GET  ask-claude/page      the page's top-level sections (for "Change a section" and as Claude's context).
 * - POST ask-claude/workspace a page to work on: a draft copy of this page ("Make a draft") or a new draft page
 *                             ("Create a new page"); "Edit this page" works on the page itself.
 * - POST ask-claude/apply     puts a checked result into the page: the whole page, a section added (after the chosen
 *                             one, else at the end) or a section replaced. A revision of the page is saved first, so
 *                             WordPress Revisions can bring the old version back.
 * - GET  ask-claude/pages     the pages the person may edit with Refraction, by title (the Claude screen's picker).
 * - POST ask-claude/undo      the page as it was before Claude's last result, unless it was changed since.
 *
 * Every result is checked again by Layout_Sanitizer here, whatever the panel sends.
 */
class Page_Rest {

	const NS = 'refraction/v1';

	/** Meta not copied into a draft: generated again for the copy. */
	const SKIP_META = [ '_refraction_css', '_refraction_page_assets', '_refraction_element_cache', Draft_Preview::FLAG, self::UNDO_META ];

	/** Kept with the page: the revision saved before Claude's last result, and a mark of the page right after it. */
	const UNDO_META = '_refraction_ask_undo';

	private static function error( string $message, int $status ): \WP_Error {
		return new \WP_Error( 'refraction_ask_claude', $message, [ 'status' => $status ] );
	}

	public function register(): void {
		$edit = static function ( \WP_REST_Request $request ) {
			return Module::can_use() && current_user_can( 'edit_post', (int) $request->get_param( 'post_id' ) );
		};

		register_rest_route( self::NS, '/ask-claude/page', [ 'methods' => 'GET', 'callback' => [ $this, 'page' ], 'permission_callback' => $edit ] );
		register_rest_route( self::NS, '/ask-claude/apply', [ 'methods' => 'POST', 'callback' => [ $this, 'apply' ], 'permission_callback' => $edit ] );
		register_rest_route( self::NS, '/ask-claude/undo', [ 'methods' => 'POST', 'callback' => [ $this, 'undo' ], 'permission_callback' => $edit ] );
		register_rest_route( self::NS, '/ask-claude/pages', [ 'methods' => 'GET', 'callback' => [ $this, 'pages' ], 'permission_callback' => [ Module::class, 'can_use' ] ] );
		register_rest_route( self::NS, '/ask-claude/workspace', [
			'methods' => 'POST',
			'callback' => [ $this, 'workspace' ],
			'permission_callback' => static function ( \WP_REST_Request $request ) {
				$source = (int) $request->get_param( 'post_id' );

				return Module::can_use() && current_user_can( 'edit_pages' ) && ( ! $source || current_user_can( 'edit_post', $source ) );
			},
		] );
	}

	/** The page's saved elements. */
	public static function elements( int $post_id ): array {
		$data = json_decode( (string) get_post_meta( $post_id, '_refraction_data', true ), true );

		return is_array( $data ) ? array_values( $data ) : [];
	}

	/** A section's name in the panel: its first heading, else its own title, else its place. */
	private static function label( array $element, int $index ): string {
		$find = static function ( array $node ) use ( &$find ): string {
			if ( 'heading' === ( $node['widgetType'] ?? '' ) && '' !== trim( wp_strip_all_tags( (string) ( $node['settings']['title'] ?? '' ) ) ) ) {
				return trim( wp_strip_all_tags( (string) $node['settings']['title'] ) );
			}

			foreach ( (array) ( $node['elements'] ?? [] ) as $child ) {
				$found = $find( (array) $child );

				if ( '' !== $found ) {
					return $found;
				}
			}

			return '';
		};
		$name = $find( $element );

		if ( '' === $name ) {
			$name = trim( (string) ( $element['settings']['_title'] ?? '' ) );
		}

		/* translators: %d: Section number. */
		$place = sprintf( __( 'Section %d', 'refraction' ), $index + 1 );

		return '' === $name ? $place : $place . ': ' . wp_html_excerpt( $name, 60, '…' );
	}

	/** What the panel needs about a page. */
	public static function describe( int $post_id ): array {
		$post = get_post( $post_id );
		$elements = self::elements( $post_id );
		$sections = [];

		foreach ( $elements as $i => $element ) {
			$sections[] = [ 'id' => (string) ( $element['id'] ?? '' ), 'label' => self::label( (array) $element, $i ) ];
		}

		return [
			'id' => $post_id,
			'title' => $post ? get_the_title( $post ) : '',
			'status' => $post ? $post->post_status : '',
			'empty' => ! $elements,
			'sections' => $sections,
			'elements' => $elements,
			'view' => self::view_link( $post_id ),
			'undo' => 0 < self::undoable( $post_id ),
			'edit' => admin_url( 'post.php?post=' . $post_id . '&action=refraction' ),
		];
	}

	/** The pages to choose from: changed last first, or those whose title holds the words. */
	public function pages( \WP_REST_Request $request ) {
		$types = array_diff( get_post_types_by_support( 'refraction' ), [ 'attachment', 'refraction_library' ] );
		$found = get_posts( [
			'post_type' => array_values( array_filter( $types, 'is_post_type_viewable' ) ) ?: [ 'page' ],
			'post_status' => [ 'publish', 'draft', 'pending', 'private', 'future' ],
			'posts_per_page' => 40,
			'orderby' => 'modified',
			's' => sanitize_text_field( (string) $request->get_param( 'search' ) ),
			'search_columns' => [ 'post_title' ],
			'suppress_filters' => false,
		] );
		$pages = [];

		foreach ( $found as $post ) {
			if ( count( $pages ) < 12 && Module::editable( $post->ID ) ) {
				$type = get_post_type_object( $post->post_type );
				$pages[] = [
					'id' => $post->ID,
					'title' => '' === $post->post_title ? __( '(no title)', 'refraction' ) : get_the_title( $post ),
					'type' => $type ? $type->labels->singular_name : '',
					'status' => $post->post_status,
				];
			}
		}

		return [ 'pages' => $pages ];
	}

	private static function mark( int $id ): string {
		return md5( (string) get_post_meta( $id, '_refraction_data', true ) );
	}

	/** The revision Undo goes back to; 0 when there is none, or the page was changed after Claude's result. */
	private static function undoable( int $id ): int {
		$undo = get_post_meta( $id, self::UNDO_META, true );
		$revision = is_array( $undo ) ? (int) ( $undo['revision'] ?? 0 ) : 0;

		return $revision && wp_get_post_revision( $revision ) && self::mark( $id ) === ( $undo['mark'] ?? '' ) ? $revision : 0;
	}

	public function undo( \WP_REST_Request $request ) {
		$id = (int) $request->get_param( 'post_id' );
		$revision = self::undoable( $id );

		if ( ! $revision ) {
			return self::error( __( 'There is nothing of Claude to undo: the page was changed since. Older versions are in the page\'s Revisions.', 'refraction' ), 409 );
		}

		// Claude's version stays in the revisions as well.
		wp_save_post_revision( $id );

		// A new page had nothing yet: what the revision does not hold must not stay (restoring only copies).
		foreach ( [ '_refraction_data', '_refraction_page_settings' ] as $key ) {
			if ( ! metadata_exists( 'post', $revision, $key ) ) {
				delete_post_meta( $id, $key );
			}
		}

		$mode = (string) get_metadata( 'post', $revision, '_refraction_edit_mode', true );
		wp_restore_post_revision( $revision );

		if ( '' === $mode && ! get_post( $id )->post_content ) {
			update_post_meta( $id, '_refraction_edit_mode', 'builder' ); // An empty page, still one to build.
		}

		delete_post_meta( $id, self::UNDO_META );

		return self::describe( $id );
	}

	private static function view_link( int $post_id ): string {
		return 'publish' === get_post_status( $post_id ) ? (string) get_permalink( $post_id ) : (string) get_preview_post_link( $post_id );
	}

	public function page( \WP_REST_Request $request ) {
		$id = (int) $request->get_param( 'post_id' );

		return get_post( $id ) ? self::describe( $id ) : self::error( __( 'This page no longer exists.', 'refraction' ), 404 );
	}

	/** A draft copy of the page, or a new draft page, for Claude to work on. */
	public function workspace( \WP_REST_Request $request ) {
		$source = get_post( (int) $request->get_param( 'post_id' ) );
		$kind = 'draft' === $request->get_param( 'kind' ) ? 'draft' : 'new';
		$title = sanitize_text_field( (string) $request->get_param( 'title' ) );

		if ( 'draft' === $kind && ! $source ) {
			return self::error( __( 'There is no page to make a draft of.', 'refraction' ), 400 );
		}

		if ( '' === $title ) {
			/* translators: %s: Page title. */
			$title = 'draft' === $kind ? sprintf( __( '%s (draft by Claude)', 'refraction' ), get_the_title( $source ) ) : __( 'New page by Claude', 'refraction' );
		}

		$id = wp_insert_post( [
			'post_type' => 'draft' === $kind ? $source->post_type : 'page',
			'post_status' => 'draft',
			'post_title' => $title,
			'post_parent' => 'draft' === $kind ? (int) $source->post_parent : 0,
		], true );

		if ( is_wp_error( $id ) ) {
			return $id;
		}

		if ( 'draft' === $kind ) {
			foreach ( get_post_meta( $source->ID ) as $key => $values ) {
				if ( ( 0 === strpos( $key, '_refraction' ) || '_wp_page_template' === $key ) && ! in_array( $key, self::SKIP_META, true ) ) {
					// Stored as given (slashes added back: update_post_meta strips them, and the JSON needs its own).
					update_post_meta( $id, $key, wp_slash( maybe_unserialize( $values[0] ) ) );
				}
			}
		} else {
			update_post_meta( $id, '_refraction_edit_mode', 'builder' );
			update_post_meta( $id, '_wp_page_template', 'refraction_header_footer' );
		}

		return self::describe( $id );
	}

	/** Every element gets an id, as the editor gives one to each element it creates. */
	private static function with_ids( array $elements ): array {
		return array_map( static function ( $element ) {
			$element = (array) $element;
			$element['id'] = ! empty( $element['id'] ) ? (string) $element['id'] : \Refraction\Utils::generate_random_string();
			$element['elements'] = self::with_ids( (array) ( $element['elements'] ?? [] ) );

			return $element;
		}, array_values( $elements ) );
	}

	/** Puts a result into the page (see the class comment). */
	public function apply( \WP_REST_Request $request ) {
		return self::put( (int) $request->get_param( 'post_id' ), (string) $request->get_param( 'mode' ), (string) $request->get_param( 'target' ), $request->get_param( 'elements' ), $request->get_param( 'page_settings' ) ?: [] );
	}

	/**
	 * Puts a result into a page as the current user: from the panel, and (0.152.7) from the Claude Code queue, which
	 * puts a finished result on the page for the person who asked (Queue_Rest::put_on_page).
	 *
	 * @param int    $id                The page.
	 * @param string $mode              page, section or selected.
	 * @param string $target            The section to add after (section) or to replace (selected).
	 * @param mixed  $raw               The elements (checked again here).
	 * @param mixed  $raw_page_settings Page settings, for a whole page.
	 * @return array|\WP_Error The page as it is now.
	 */
	public static function put( int $id, string $mode, string $target, $raw, $raw_page_settings = [] ) {
		$mode = in_array( $mode, [ 'page', 'section', 'selected' ], true ) ? $mode : 'section';
		$specs = new Widget_Specs( $id );
		[ $elements, $dropped, $ok ] = Prompt_Builder::clean( $specs, $raw, $mode, false ); // Matched to Site Settings already, when that was asked.

		if ( ! $ok ) {
			return self::error( __( 'Nothing usable was left in this result after checking it.', 'refraction' ), 400 );
		}

		$elements = self::with_ids( $elements );
		$page = self::elements( $id );
		$at = -1;

		foreach ( $page as $i => $element ) {
			if ( '' !== $target && (string) ( $element['id'] ?? '' ) === $target ) {
				$at = $i;
			}
		}

		// A container that takes a section's place is a section (top level) too; widgets (a change may answer with one)
		// go into a container of their own, as the top of a page holds containers only.
		$top = array_map( static function ( $element ) {
			if ( 'container' === ( $element['elType'] ?? '' ) ) {
				$element['isInner'] = false;

				return $element;
			}

			return [
				'id' => \Refraction\Utils::generate_random_string(),
				'elType' => 'container',
				'isInner' => false,
				'settings' => [ 'content_width' => 'full', 'flex_direction' => 'column' ],
				'elements' => [ $element ],
			];
		}, $elements );

		if ( 'page' === $mode ) {
			$page = $top;
		} elseif ( 'selected' === $mode ) {
			if ( $at < 0 ) {
				return self::error( __( 'That section is no longer on the page. Choose it again.', 'refraction' ), 409 );
			}

			array_splice( $page, $at, 1, $top );
		} else {
			array_splice( $page, $at < 0 ? count( $page ) : $at + 1, 0, $top );
		}

		$document = Plugin::$instance->documents->get( $id, false );

		if ( ! $document ) {
			return self::error( __( 'This page cannot be edited with Refraction.', 'refraction' ), 400 );
		}

		// The page as it was, kept as a revision (with its Refraction content: modules/history/revisions-manager.php).
		$revision = 'auto-draft' !== get_post_status( $id ) ? (int) wp_save_post_revision( $id ) : 0;

		$data = [ 'elements' => $page ];
		$page_settings = 'page' === $mode ? Prompt_Builder::clean_page( $specs, $raw_page_settings ?: [] )[0] : [];

		if ( $page_settings ) {
			$saved = get_post_meta( $id, '_refraction_page_settings', true );
			$data['settings'] = array_merge( is_array( $saved ) ? $saved : [], $page_settings );
		}

		if ( false === $document->save( $data ) ) {
			return self::error( __( 'The page could not be saved with this account.', 'refraction' ), 403 );
		}

		update_post_meta( $id, '_refraction_edit_mode', 'builder' );
		update_post_meta( $id, self::UNDO_META, [ 'revision' => $revision, 'mark' => self::mark( $id ) ] );

		return array_merge( self::describe( $id ), [ 'dropped' => $dropped ] );
	}
}

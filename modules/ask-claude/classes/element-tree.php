<?php
namespace Refraction\Modules\AskClaude\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Reading and changing parts of a page's elements (0.216.0), so a long page does not have to be sent whole for every
 * small correction. Pure data in and out: what may be written is decided by the callbacks (Layout_Sanitizer over MCP).
 * Tested without WordPress: scripts/test-ask-claude.php.
 */
class Element_Tree {

	/** Settings that say what an element shows, in the order they are looked at for its words in the outline. */
	const WORDS = [ 'title', 'title_text', 'text', 'editor', 'heading', 'before_text', 'highlighted_text', 'testimonial_content', 'description', 'caption' ];

	const MAX_CHANGES = 100;

	/** The element with this id, anywhere in the tree. */
	public static function find( array $elements, string $id ): ?array {
		foreach ( $elements as $element ) {
			if ( (string) ( $element['id'] ?? '' ) === $id ) {
				return $element;
			}

			$found = self::find( (array) ( $element['elements'] ?? [] ), $id );

			if ( null !== $found ) {
				return $found;
			}
		}

		return null;
	}

	/** The page at a glance: each element's id, kind, own name and first words, with what it holds. */
	public static function outline( array $elements ): array {
		return array_values( array_map( static function ( $element ) {
			$settings = (array) ( $element['settings'] ?? [] );
			$out = [ 'id' => (string) ( $element['id'] ?? '' ), 'type' => (string) ( $element['widgetType'] ?? $element['elType'] ?? '' ) ];
			$name = trim( (string) ( $settings['_title'] ?? '' ) );

			if ( '' !== $name ) {
				$out['name'] = $name;
			}

			foreach ( self::WORDS as $key ) {
				$words = is_scalar( $settings[ $key ] ?? null ) ? trim( (string) preg_replace( '/\s+/', ' ', wp_strip_all_tags( (string) $settings[ $key ] ) ) ) : '';

				if ( '' !== $words ) {
					$out['text'] = strlen( $words ) > 90 ? rtrim( (string) preg_replace( '/[^\x20-\x7E]*$/', '', substr( $words, 0, 87 ) ) ) . '...' : $words;
					break;
				}
			}

			if ( ! empty( $element['elements'] ) ) {
				$out['children'] = self::outline( (array) $element['elements'] );
			}

			return $out;
		}, $elements ) );
	}

	/**
	 * Applies the changes in order: all of them, or none when one can not be made.
	 *
	 * @param array      $elements The page's elements.
	 * @param array[]    $changes  op set (element, settings, unset), replace (element, with), insert (parent, position,
	 *                             elements), move (element, parent, position) or remove (element). No parent = top level.
	 * @param callable[] $check    settings( element, settings ): the settings that may be written; elements( raw, top ):
	 *                             the elements that may be written; holds( element ): whether it holds other elements.
	 * @return array [ elements, the reason a change was refused ('' when all were made) ]
	 */
	public static function apply( array $elements, array $changes, array $check ): array {
		$tree = $elements;

		if ( ! $changes || count( $changes ) > self::MAX_CHANGES ) {
			return [ $elements, 'Change 1: give 1 to ' . self::MAX_CHANGES . ' changes.' ];
		}

		foreach ( array_values( $changes ) as $i => $change ) {
			$error = self::change( $tree, is_array( $change ) ? $change : [], $check );

			if ( '' !== $error ) {
				return [ $elements, 'Change ' . ( $i + 1 ) . ': ' . $error . ' Nothing was changed.' ];
			}
		}

		return [ $tree, '' ];
	}

	private static function change( array &$tree, array $change, array $check ): string {
		$op = (string) ( $change['op'] ?? '' );
		$id = (string) ( $change['element'] ?? '' );
		$element = '' === $id ? null : self::find( $tree, $id );

		if ( ! in_array( $op, [ 'set', 'replace', 'insert', 'move', 'remove' ], true ) ) {
			return 'unknown op "' . substr( $op, 0, 40 ) . '" (set, replace, insert, move or remove).';
		}

		if ( 'insert' !== $op && null === $element ) {
			return 'there is no element "' . substr( $id, 0, 40 ) . '" in this draft (see get_page with view "outline").';
		}

		if ( 'remove' === $op ) {
			self::update( $tree, $id, null );

			return '';
		}

		if ( 'set' === $op ) {
			self::update( $tree, $id, self::with_settings( $element, ( $check['settings'] )( $element, (array) ( $change['settings'] ?? [] ) ), (array) ( $change['unset'] ?? [] ) ) );

			return '';
		}

		if ( 'replace' === $op ) {
			$new = ( $check['elements'] )( [ $change['with'] ?? null ], false );

			if ( 1 !== count( $new ) ) {
				return '"with" is not one element that may be used here.';
			}

			$top = in_array( $id, array_column( $tree, 'id' ), true );

			if ( $top && 'container' !== $new[0]['elType'] ) {
				return 'the top level of a page holds containers only.';
			}

			$new[0]['id'] = $id;

			if ( 'container' === $new[0]['elType'] ) {
				$new[0]['isInner'] = ! $top;
			}

			self::update( $tree, $id, $new[0] );

			return '';
		}

		$parent_id = (string) ( $change['parent'] ?? '' );
		$parent = '' === $parent_id ? null : self::find( $tree, $parent_id );

		if ( '' !== $parent_id && ( null === $parent || ! ( $check['holds'] )( $parent ) ) ) {
			return null === $parent ? 'there is no parent "' . substr( $parent_id, 0, 40 ) . '" in this draft.' : 'the parent is a widget that holds no other elements.';
		}

		if ( 'move' === $op ) {
			if ( '' !== $parent_id && ( $parent_id === $id || null !== self::find( (array) ( $element['elements'] ?? [] ), $parent_id ) ) ) {
				return 'an element can not be moved into itself.';
			}

			if ( '' === $parent_id && 'container' !== $element['elType'] ) {
				return 'the top level of a page holds containers only.';
			}

			self::update( $tree, $id, null );
			$new = [ $element ];
		} else {
			$new = ( $check['elements'] )( (array) ( $change['elements'] ?? [] ), '' === $parent_id );
		}

		if ( ! $new ) {
			return 'no usable element was left to insert.';
		}

		foreach ( $new as $i => $one ) {
			if ( 'container' === $one['elType'] ) {
				$new[ $i ]['isInner'] = '' !== $parent_id;
			}
		}

		$position = is_numeric( $change['position'] ?? null ) ? max( 0, (int) $change['position'] ) : PHP_INT_MAX;

		if ( '' === $parent_id ) {
			array_splice( $tree, min( $position, count( $tree ) ), 0, $new );
		} else {
			// Read again: the moved element may have come from the same parent.
			$parent = self::find( $tree, $parent_id );
			$children = array_values( (array) ( $parent['elements'] ?? [] ) );
			array_splice( $children, min( $position, count( $children ) ), 0, $new );
			$parent['elements'] = $children;
			self::update( $tree, $parent_id, $parent );
		}

		return '';
	}

	/**
	 * An element with some settings changed. A value typed for a setting takes over from the global color or dynamic tag
	 * it had, unless the change names one.
	 */
	private static function with_settings( array $element, array $settings, array $unset ): array {
		$now = (array) ( $element['settings'] ?? [] );
		$unset = array_filter( $unset, 'is_string' );

		foreach ( [ '__globals__', '__dynamic__' ] as $refs ) {
			$kept = array_diff_key( (array) ( $now[ $refs ] ?? [] ), $settings, array_flip( $unset ) );
			$now[ $refs ] = array_merge( $kept, (array) ( $settings[ $refs ] ?? [] ) );
			unset( $settings[ $refs ] );

			if ( ! $now[ $refs ] ) {
				unset( $now[ $refs ] );
			}
		}

		$element['settings'] = array_diff_key( array_merge( $now, $settings ), array_flip( $unset ) );

		return $element;
	}

	/** Puts $new in the place of the element with this id, or takes it out (null). */
	private static function update( array &$elements, string $id, ?array $new ): bool {
		foreach ( $elements as $i => $element ) {
			if ( (string) ( $element['id'] ?? '' ) === $id ) {
				array_splice( $elements, $i, 1, null === $new ? [] : [ $new ] );

				return true;
			}

			if ( ! empty( $element['elements'] ) && self::update( $elements[ $i ]['elements'], $id, $new ) ) {
				return true;
			}
		}

		return false;
	}
}

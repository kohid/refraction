<?php
namespace Refraction\Modules\FormBuilder\Classes;

use Refraction\Modules\FormBuilder\Base\Field_Widget;
use Refraction\Modules\FormBuilder\Base\Form_Field;
use Refraction\Modules\FormBuilder\Documents\Form_Document;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Forms built in the page editor. A Form page (Documents\Form_Document) is tied to one collection: every time it is
 * saved, its field widgets are read in page order and saved as that collection's fields, together with the form-wide
 * values from the page settings. Everything downstream (records, validation, exports, the shortcode) keeps reading the
 * collection, so it does not need to know about the editor.
 */
class Editor_Forms {

	/** The panel category of the field widgets. */
	const CATEGORY = 'refraction-form-fields';

	/** collection slug => Form page id */
	const OPTION = 'refraction_fb_editor_forms';

	/** Post meta on a Form page: its collection slug, and field keys by element id (keys never change once given). */
	const META_COLLECTION = '_rfb_collection';
	const META_KEYS = '_rfb_field_keys';

	/** What the field widgets need while a form is printed: values, errors and context (see Shortcodes::form). */
	private static $render = null;

	public static function begin( array $state ): void {
		self::$render = $state;
	}

	public static function end(): void {
		self::$render = null;
	}

	public static function rendering(): ?array {
		return self::$render;
	}

	/** @var array[] The Group or Repeater rows being printed, innermost last: name prefix, path and answers. */
	private static $scopes = [];

	public static function push_scope( string $name, string $path, array $values ): void {
		self::$scopes[] = [ 'name' => $name, 'path' => $path, 'values' => $values ];
	}

	public static function pop_scope(): void {
		array_pop( self::$scopes );
	}

	public static function scope(): ?array {
		return self::$scopes ? self::$scopes[ count( self::$scopes ) - 1 ] : null;
	}

	/** @var array[] The choice cards being printed, innermost last (a Price widget in a card shows its price). */
	private static $cards = [];

	public static function push_card( array $card ): void {
		self::$cards[] = $card;
	}

	public static function pop_card(): void {
		array_pop( self::$cards );
	}

	public static function card(): ?array {
		return self::$cards ? self::$cards[ count( self::$cards ) - 1 ] : null;
	}

	/**
	 * The Choice cards item (its settings: price, period...) of the card that holds the element $id, found in a page's
	 * saved data; null when it is not in a card. Used in the editor, where cards do not print their children.
	 */
	public static function card_item_of( array $elements, string $id ): ?array {
		foreach ( $elements as $element ) {
			$children = (array) ( $element['elements'] ?? [] );

			if ( 'rfb-field-choice_set' === ( $element['widgetType'] ?? '' ) ) {
				$items = array_values( (array) ( $element['settings']['cards'] ?? [] ) );

				foreach ( $children as $i => $child ) {
					if ( isset( $items[ $i ] ) && self::contains( [ $child ], $id ) ) {
						return $items[ $i ];
					}
				}
			}

			$found = self::card_item_of( $children, $id );

			if ( $found ) {
				return $found;
			}
		}

		return null;
	}

	private static function contains( array $elements, string $id ): bool {
		foreach ( $elements as $element ) {
			if ( (string) ( $element['id'] ?? '' ) === $id || self::contains( (array) ( $element['elements'] ?? [] ), $id ) ) {
				return true;
			}
		}

		return false;
	}

	public function __construct( Collections $collections ) {
		$this->collections = $collections;
	}

	/** @var Collections */
	private $collections;

	public static function doc_for( string $slug ): int {
		$map = (array) get_option( self::OPTION, [] );
		$id = (int) ( $map[ $slug ] ?? 0 );

		return $id && Form_Document::TYPE === get_post_meta( $id, '_refraction_template_type', true ) && 'trash' !== get_post_status( $id ) ? $id : 0;
	}

	/** A deleted collection takes its Form page with it. */
	public static function forget( string $slug ): void {
		$doc_id = self::doc_for( $slug );
		$map = (array) get_option( self::OPTION, [] );
		unset( $map[ $slug ] );
		update_option( self::OPTION, $map, false );

		if ( $doc_id ) {
			wp_delete_post( $doc_id, true );
		}
	}

	public static function edit_url( int $doc_id ): string {
		$document = Plugin::$instance->documents->get( $doc_id );

		return $document ? $document->get_edit_url() : '';
	}

	/** Creates a Form page and opens it in the editor (through the editor's own "new post" action). */
	public static function new_url(): string {
		return Plugin::$instance->documents->get_create_new_post_url( 'refraction_library', Form_Document::TYPE );
	}

	/** Field keys by element id, in page order, for the field widgets of an element tree. */
	public static function field_elements( array $elements ): array {
		$found = [];

		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( 'widget' === ( $element['elType'] ?? '' ) && 0 === strpos( (string) ( $element['widgetType'] ?? '' ), Field_Widget::PREFIX ) ) {
				$found[] = $element;
			}

			if ( ! empty( $element['elements'] ) ) {
				$found = array_merge( $found, self::field_elements( (array) $element['elements'] ) );
			}
		}

		return $found;
	}

	/**
	 * The Builder fields of an element tree, in page order and with their nesting: a field widget is a field, a Group or
	 * Repeater widget holds the fields inside it, and a Steps widget becomes a step break before the fields of each step.
	 * Any other element (containers, the editor's own widgets) only arranges, so its fields are read as if it was not there.
	 *
	 * @param callable $key    ( element id, raw field ) => final key
	 * @param array[]  $guards The conditions of the elements around (0.124.0): a field inside a hidden element is
	 *                         not asked for (Element_Conditions::guards_of).
	 */
	public static function collect( array $elements, callable $key, array $guards = [] ): array {
		$fields = [];

		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			$type = (string) ( $element['widgetType'] ?? '' );
			$children = (array) ( $element['elements'] ?? [] );
			$inner = array_merge( $guards, Element_Conditions::guards_of( $element ) );

			if ( 'widget' === ( $element['elType'] ?? '' ) && 0 === strpos( $type, Field_Widget::PREFIX ) ) {
				$widget = Plugin::$instance->elements_manager->create_element_instance( $element );

				// Not a field (an element that only looks like one, such as an event form's Submit button).
				if ( ! $widget instanceof Form_Field || ( method_exists( $widget, 'is_field' ) && ! $widget->is_field() ) ) {
					continue;
				}

				$raw = $widget->raw_field();
				$raw['key'] = $key( (string) $element['id'], $raw );
				$raw['guards'] = $inner;

				if ( Schema::is_container( $raw['type'] ) ) {
					$raw['children'] = self::collect( $children, $key, $inner );
				}

				// Choice cards: each card (a repeater item and its container) is a free Group card of the set.
				if ( 'choice_set' === $raw['type'] && $widget instanceof \Refraction\Modules\FormBuilder\Widgets\Field_Choice_Set ) {
					$items = array_values( (array) ( $element['settings']['cards'] ?? [] ) );
					$raw['children'] = [];

					foreach ( $items as $i => $item ) {
						$card = $widget->card_raw( $i );
						$card['key'] = $key( $element['id'] . '-' . ( $item['_id'] ?? $i ), $card );
						$card['children'] = self::collect( (array) ( $children[ $i ]['elements'] ?? [] ), $key, $inner );
						$raw['children'][] = $card;
					}

					$picked = $widget->default_index();
					$raw['default'] = $picked > 0 && isset( $raw['children'][ $picked - 1 ] ) ? $raw['children'][ $picked - 1 ]['key'] : '';
				}

				// An Address's City, State and Zip boxes (0.165.0): each its own field right after it (own key, own
				// column in the records table), under keys made from the Address's ("pickup_city").
				$extra = [];

				if ( method_exists( $widget, 'part_fields' ) ) {
					foreach ( $widget->part_fields( $raw ) as $part => $part_raw ) {
						$part_raw['key'] = $key( $element['id'] . '-' . $part, $part_raw );
						$part_raw['guards'] = $inner;
						$raw['address_keys'][ $part ] = $part_raw['key'];
						$extra[] = $part_raw;
					}
				}

				$fields[] = $raw;
				$fields = array_merge( $fields, $extra );
				continue;
			}

			if ( self::STEPS === $type ) {
				$list = array_values( (array) ( $element['settings']['steps'] ?? [] ) );

				foreach ( $list as $i => $step ) {
					// A step shown only for some answers (0.200.0): its fields are not asked for while it is left out.
					$rule = self::step_rule( (array) $step, $i, count( $list ) );
					$marker = [ 'type' => 'step', 'label' => (string) ( $step['step_title'] ?? '' ), 'description' => (string) ( $step['step_description'] ?? '' ), 'hide_label' => false, 'label_tag' => 'h3' ];
					$marker['key'] = $key( $element['id'] . '-' . $i, $marker );
					$fields[] = $marker;
					$fields = array_merge( $fields, self::collect( (array) ( $children[ $i ]['elements'] ?? [] ), $key, $rule ? array_merge( $inner, [ $rule ] ) : $inner ) );
				}

				continue;
			}

			$fields = array_merge( $fields, self::collect( $children, $key, $inner ) );
		}

		return $fields;
	}

	/**
	 * When a step shows (0.200.0): its rule as cleaned conditions, null when it always does. The last step always shows:
	 * it holds Submit.
	 *
	 * @param array $step One row of the Steps widget's Steps.
	 */
	public static function step_rule( array $step, int $index, int $count ): ?array {
		if ( 'yes' !== ( $step['step_if'] ?? '' ) || $index >= $count - 1 ) {
			return null;
		}

		$rule = Conditions::clean( [
			'enabled' => true,
			'action' => 'show',
			'rules' => [ [ 'field' => (string) ( $step['step_if_field'] ?? '' ), 'op' => (string) ( $step['step_if_op'] ?? 'equals' ), 'value' => (string) ( $step['step_if_value'] ?? '' ) ] ],
		] );

		return $rule['enabled'] ? $rule : null;
	}

	/** The Steps widget's name. */
	const STEPS = 'rfb-steps';

	/**
	 * The collection a Form page saves into. Field keys are given once and kept: the field's own key if you set one,
	 * else the key it already had, else one made from its label; clashes get a number.
	 */
	public function sync( Form_Document $document ): ?array {
		$id = (int) $document->get_main_id();

		// The editor saves a new, empty page while it opens it; reading the elements through the document would convert
		// and save it again, so the saved data is read as stored, and a save inside a sync is ignored.
		static $busy = false;

		if ( $busy || wp_is_post_autosave( $id ) || wp_is_post_revision( $id ) ) {
			return null;
		}

		$busy = true;

		try {
			return $this->sync_now( $document, $id );
		} finally {
			$busy = false;
		}
	}

	private function sync_now( Form_Document $document, int $id ): ?array {
		$stored = json_decode( (string) get_post_meta( $id, '_refraction_data', true ), true );

		$keys = (array) get_post_meta( $id, self::META_KEYS, true );
		$used = [];
		$new_keys = [];
		$assign = static function ( string $element_id, array $raw ) use ( $keys, &$used, &$new_keys ): string {
			$label = (string) ( $raw['label'] ?? '' );
			// A new field without its own key is named for what it holds (0.166.0): First Name "firstname", Email
			// "email", Zip Code "zip_code", so the Account field fills it in; a field keeps the key it was saved with.
			$hint = (string) ( $raw['key_hint'] ?? '' );
			$hint = '' !== $hint ? $hint : Account::key_hint( $raw );
			// A step is no field, but a new one titled "Service" took the key "service" from the field named so, which
			// became "service_2" and no rule about "service" ever matched (0.200.0). Saved steps keep theirs: the fields
			// after them, and their records, are stored under the names they got then.
			$hint = 'step' === ( $raw['type'] ?? '' ) ? 'step_' . $label : $hint;
			$base = Schema::key( '' !== (string) ( $raw['key'] ?? '' ) ? $raw['key'] : ( $keys[ $element_id ] ?? ( '' !== $hint ? $hint : ( '' !== $label ? $label : $raw['type'] ) ) ) );
			$base = '' === $base ? 'field' : $base;
			$key = $base;

			for ( $i = 2; isset( $used[ $key ] ); $i++ ) {
				$key = substr( $base, 0, 36 ) . '_' . $i;
			}

			$used[ $key ] = true;
			$new_keys[ $element_id ] = $key;

			return $key;
		};
		$fields = self::collect( is_array( $stored ) ? $stored : [], $assign );

		$slug = (string) get_post_meta( $id, self::META_COLLECTION, true );
		$existing = '' !== $slug ? $this->collections->get( $slug ) : null;

		// A new Form page that is opened and left without a field is not a collection yet.
		if ( ! $existing && ! $fields ) {
			return null;
		}
		// The document passed to the save hook still holds the settings it was loaded with; read the page again.
		$fresh = Plugin::$instance->documents->get( $id, false );
		$form = ( $fresh instanceof Form_Document ? $fresh : $document )->form_settings();
		$raw = array_merge( $existing ?: [], $form, [
			'label' => get_the_title( $id ) ?: Schema::t( 'Form' ),
			'fields' => $fields,
			'settings' => array_merge( $existing['settings'] ?? [], $form['settings'] ),
		] );

		if ( ! $raw['statuses'] ) {
			unset( $raw['statuses'] );
		}

		$saved = $this->collections->save( $raw, $existing ? $slug : '' );

		if ( ! $saved ) {
			return null;
		}

		update_post_meta( $id, self::META_COLLECTION, $saved['slug'] );
		update_post_meta( $id, self::META_KEYS, $new_keys );
		$map = (array) get_option( self::OPTION, [] );
		$map[ $saved['slug'] ] = $id;
		update_option( self::OPTION, $map, false );

		return $saved;
	}

	/** The cleaned field of a widget as the collection has it (null when the page was not saved since it was added). */
	public static function saved_field( int $doc_id, string $element_id ): ?array {
		$key = ( (array) get_post_meta( $doc_id, self::META_KEYS, true ) )[ $element_id ] ?? '';
		$slug = (string) get_post_meta( $doc_id, self::META_COLLECTION, true );

		if ( '' === $key || '' === $slug ) {
			return null;
		}

		$definition = ( new Collections() )->get( $slug );

		return $definition ? Schema::field( $definition, $key ) : null;
	}

	/** Does this element tree have its own Submit button? */
	public static function has_submit( array $elements, bool $count_steps = true ): bool {
		foreach ( $elements as $element ) {
			// The Submit button widget, or a button widget set to submit (the event form's Event button), or a Steps
			// widget with its own Submit button (0.105.0, on unless switched off; $count_steps false leaves it out).
			// An Animated Button acting as Submit (0.163.0) too.
			$is_submit = 'rfb-submit' === ( $element['widgetType'] ?? '' ) || 'submit' === ( $element['settings']['button_kind'] ?? '' )
				|| ( 'refraction-animated-button' === ( $element['widgetType'] ?? '' ) && 'submit' === ( $element['settings']['step_role'] ?? '' ) )
				|| ( $count_steps && self::STEPS === ( $element['widgetType'] ?? '' ) && 'yes' === ( $element['settings']['submit_show'] ?? 'yes' ) );

			if ( $is_submit || ( ! empty( $element['elements'] ) && self::has_submit( (array) $element['elements'], $count_steps ) ) ) {
				return true;
			}
		}

		return false;
	}
}

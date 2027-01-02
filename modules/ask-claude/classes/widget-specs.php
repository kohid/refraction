<?php
namespace Refraction\Modules\AskClaude\Classes;

use Refraction\Modules\FormBuilder\Documents\Form_Document;
use Refraction\Modules\ThemeBuilder\Widgets\Theme_Widget_Base;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * What Claude may build with on this page: the widgets the user can use (with their controls, as data for the
 * Layout_Sanitizer and as a compact list for Claude), the container, the site's global colors and fonts, and images
 * from the media library.
 */
class Widget_Specs {

	/** Widgets never offered: raw markup and code, shortcodes, and legacy WordPress widgets. */
	const UNSAFE = [ 'html', 'shortcode', 'wp-widget-', 'template', 'global', 'code-highlight' ];

	/** Responsive copies of a control (padding_tablet...) are not listed for Claude; it is told they exist. */
	const DEVICES = [ '_widescreen', '_laptop', '_tablet_extra', '_tablet', '_mobile_extra', '_mobile', '_phone_lg', '_phone_md', '_phone_sm', '_phone_xs' ];

	/** For a widget's settings to be read without saying where it will be used. */
	const ANYWHERE = '*';

	private $post_id;

	private $type;

	private $widgets = null;

	/** @param string $type The document type of a draft that is not saved yet (no post id), or ANYWHERE. */
	public function __construct( int $post_id, string $type = '' ) {
		$this->post_id = $post_id;
		$this->type = $type;
	}

	/**
	 * Whether a widget of the theme group belongs where these specs are for. It cannot be asked with show_in_panel():
	 * that looks at the post open in the editor, and here there is none (0.218.0).
	 */
	private function fits( Theme_Widget_Base $widget ): bool {
		if ( self::ANYWHERE === $this->type ) {
			return true;
		}

		$documents = Plugin::$instance->documents;
		$document = $this->post_id > 0 ? $documents->get( $this->post_id ) : null;

		return $widget->fits_document( $document ? get_class( $document ) : ( '' !== $this->type ? (string) $documents->get_document_type( $this->type ) : '' ) );
	}

	/** @return \Refraction\Widget_Base[] by name */
	public function widgets(): array {
		if ( null !== $this->widgets ) {
			return $this->widgets;
		}

		$document = Plugin::$instance->documents->get( $this->post_id );
		$is_form = class_exists( Form_Document::class ) && ( $document ? $document instanceof Form_Document : Form_Document::TYPE === $this->type );
		$this->widgets = [];

		foreach ( Plugin::$instance->widgets_manager->get_widget_types() as $name => $widget ) {
			$unsafe = array_filter( self::UNSAFE, static function ( $prefix ) use ( $name ) {
				return 0 === strpos( $name, $prefix );
			} );

			// Raw markup is never generated, not even for administrators: a reference image or page text could try to
			// steer Claude into adding script.
			if ( $unsafe || 'common' === $name || 0 === strpos( $name, 'common-' ) ) {
				continue;
			}

			$form_field = in_array( 'refraction-form-fields', (array) $widget->get_categories(), true );

			// Form Canvas sits in the Form Builder category but is made for ordinary pages: it shows a finished form (0.91.0).
			if ( 'rfb-form-canvas' === $name ) {
				$form_field = false;
			}

			$fits = $widget instanceof Theme_Widget_Base ? $this->fits( $widget ) : $widget->show_in_panel();

			if ( $form_field ? ! $is_form : ! $fits ) {
				continue;
			}

			$this->widgets[ $name ] = $widget;
		}

		return $this->widgets;
	}

	/** The spec the sanitizer uses for an element: its controls and whether it holds child containers. */
	public function spec( string $el_type, string $widget_type ): ?array {
		if ( 'container' === $el_type ) {
			$container = Plugin::$instance->elements_manager->get_element_types( 'container' );

			return $container ? [ 'controls' => $container->get_controls(), 'nested' => true ] : null;
		}

		$widget = $this->widgets()[ $widget_type ] ?? null;

		if ( ! $widget ) {
			return null;
		}

		return [ 'controls' => $widget->get_controls(), 'nested' => $widget instanceof \Refraction\Modules\NestedElements\Base\Widget_Nested_Base ];
	}

	/**
	 * Page settings Ask Claude may set with a whole page: the template, pages side by side, the loading screen, the page
	 * background; since 0.216.0 also its Live Background, page scrolling, floating shapes and text, title and spacing,
	 * and a template's own settings (header rf_header_*, popup rp_*).
	 */
	const PAGE_SETTINGS = '/^(template$|hide_title$|rf_page_overflow_x$|(margin|padding)(_|$)|rf_hp|rf_loader|rf_live|rf_page_scroll|rf_fs|rf_ft|background_|rf_header_|rp_)/';

	/** The page settings Claude may set on this page (empty when the page has none, or there is no page yet). */
	public function page_controls(): array {
		$document = $this->post_id > 0 ? Plugin::$instance->documents->get( $this->post_id ) : null;

		if ( ! $document ) {
			return [];
		}

		$out = [];

		foreach ( $document->get_controls() as $key => $control ) {
			if ( preg_match( self::PAGE_SETTINGS, (string) $key ) ) {
				$out[ $key ] = $control;
			}
		}

		return $out;
	}

	/**
	 * One line per widget: name, title and keywords, under the name of its group in the panel. Only the widgets that
	 * work where they will be used: on the page or template of this object, or (no post) on ordinary pages. The record,
	 * form field and user detail widgets decide it from the post open in the editor, so it is set while they are asked.
	 */
	public function catalog(): string {
		$groups = Plugin::$instance->elements_manager->get_categories();
		$lines = [];

		foreach ( $this->offered() as $name => $widget ) {
			$keywords = array_slice( (array) $widget->get_keywords(), 0, 6 );
			$group = (string) ( array_values( (array) $widget->get_categories() )[0] ?? '' );
			$group = wp_strip_all_tags( (string) ( $groups[ $group ]['title'] ?? 'Other' ) );
			$lines[ $group ][] = $name . ' - ' . wp_strip_all_tags( (string) $widget->get_title() ) . ( $keywords ? ' (' . implode( ', ', $keywords ) . ')' : '' ) . ( $this->spec( 'widget', $name )['nested'] ? ' [holds containers]' : '' );
		}

		ksort( $lines );

		return implode( "\n\n", array_map( static function ( $group, $names ) {
			sort( $names );

			return $group . "\n" . implode( "\n", $names );
		}, array_keys( $lines ), $lines ) );
	}

	/** Widgets and effects by job, for what is made here or for a kind asked for (0.229.0); '' for a part of a page. */
	public function picks( string $kind = '' ): string {
		$type = $this->type;

		if ( $this->post_id > 0 ) {
			$type = 'refraction_library' === get_post_type( $this->post_id ) ? (string) get_post_meta( $this->post_id, \Refraction\Core\Base\Document::TYPE_META_KEY, true ) : 'page';
		}

		return Widget_Picks::text( $kind ?: Widget_Picks::kind( $type ?: 'page' ), array_keys( $this->offered() ), array_keys( Plugin::$instance->widgets_manager->get_widget_types() ) );
	}

	/** The widgets the panel offers where they will be used. @return \Refraction\Widget_Base[] by name */
	public function offered(): array {
		$editor = Plugin::$instance->editor;
		$before = $editor->get_post_id();
		// A post that does not exist is an ordinary page to them; without one they answer for every place at once.
		$editor->set_post_id( $this->post_id ?: PHP_INT_MAX );

		try {
			return array_filter( $this->widgets(), static function ( $widget ) {
				return $widget->show_in_panel();
			} );
		} finally {
			$editor->set_post_id( $before );
		}
	}

	/** The controls of some widgets (or "container"), compact, for the get_widget_controls tool. */
	public function describe( array $names ): array {
		$out = [];

		foreach ( array_slice( array_unique( array_map( 'strval', $names ) ), 0, 12 ) as $name ) {
			$spec = 'container' === $name ? $this->spec( 'container', '' ) : $this->spec( 'widget', $name );

			if ( ! $spec ) {
				$out[ $name ] = 'unknown or not available here';
				continue;
			}

			$controls = [];

			foreach ( $spec['controls'] as $key => $control ) {
				$type = (string) ( $control['type'] ?? '' );

				if ( in_array( $type, Layout_Sanitizer::NO_VALUE, true ) || $this->is_device_copy( (string) $key ) || ! empty( $control['classes'] ) && false !== strpos( (string) $control['classes'], 'refraction-control-type-hidden' ) ) {
					continue;
				}

				$row = [ 'type' => $type ];

				if ( ! empty( $control['label'] ) ) {
					$row['label'] = wp_strip_all_tags( (string) $control['label'] );
				}

				$options = Layout_Sanitizer::option_words( $control );
				if ( $options ) {
					$row['options'] = array_slice( $options, 0, 40 );
				}

				if ( ! empty( $control['size_units'] ) ) {
					$row['units'] = array_values( (array) $control['size_units'] );
				} elseif ( isset( $control['range']['px']['min'], $control['range']['px']['max'] ) ) {
					// A bare number says nothing of what it counts: Grow from 90 to 125 is a size in percent, not 6% more (0.228.3).
					$row['range'] = [ $control['range']['px']['min'], $control['range']['px']['max'] ];
				}

				if ( isset( $control['default'] ) && '' !== $control['default'] && [] !== $control['default'] && strlen( (string) wp_json_encode( $control['default'] ) ) < 160 ) {
					$row['default'] = $control['default'];
				}

				if ( isset( $control['tab'] ) && 'content' !== $control['tab'] ) {
					$row['tab'] = $control['tab'];
				}

				if ( ! empty( $control['is_responsive'] ) || isset( $spec['controls'][ $key . '_mobile' ] ) ) {
					$row['responsive'] = true;
				}

				if ( 'repeater' === $type && ! empty( $control['fields'] ) ) {
					$row['fields'] = [];

					foreach ( (array) $control['fields'] as $field_key => $field ) {
						$field_name = (string) ( $field['name'] ?? $field_key );

						if ( ! in_array( $field['type'] ?? '', Layout_Sanitizer::NO_VALUE, true ) ) {
							$row['fields'][ $field_name ] = array_filter( [ 'type' => $field['type'] ?? '', 'options' => ! empty( $field['options'] ) ? array_slice( array_map( 'strval', array_keys( (array) $field['options'] ) ), 0, 30 ) : null ] );
						}
					}
				}

				$controls[ $key ] = $row;
			}

			$out[ $name ] = $controls;
		}

		return $out;
	}

	private function is_device_copy( string $key ): bool {
		foreach ( self::DEVICES as $suffix ) {
			if ( substr( $key, -strlen( $suffix ) ) === $suffix ) {
				return true;
			}
		}

		return false;
	}

	/** The ids of the site's global colors and fonts, for the sanitizer. */
	public function global_ids(): array {
		$globals = $this->globals();

		return [ 'colors' => array_column( $globals['colors'], 'id' ), 'typography' => array_column( $globals['typography'], 'id' ) ];
	}

	/** The site's global colors and fonts (from the active kit). */
	public function globals(): array {
		$kit = Plugin::$instance->kits_manager->get_active_kit_for_frontend();
		$out = [ 'colors' => [], 'typography' => [] ];

		if ( ! $kit ) {
			return $out;
		}

		foreach ( [ 'system_colors', 'custom_colors' ] as $group ) {
			foreach ( (array) $kit->get_settings_for_display( $group ) as $color ) {
				if ( ! empty( $color['_id'] ) ) {
					$out['colors'][] = [ 'id' => (string) $color['_id'], 'title' => (string) ( $color['title'] ?? '' ), 'color' => (string) ( $color['color'] ?? '' ) ];
				}
			}
		}

		foreach ( [ 'system_typography', 'custom_typography' ] as $group ) {
			foreach ( (array) $kit->get_settings_for_display( $group ) as $font ) {
				if ( ! empty( $font['_id'] ) ) {
					$out['typography'][] = [ 'id' => (string) $font['_id'], 'title' => (string) ( $font['title'] ?? '' ), 'family' => (string) ( $font['typography_font_family'] ?? '' ), 'weight' => (string) ( $font['typography_font_weight'] ?? '' ) ];
				}
			}
		}

		return $out;
	}

	/**
	 * The URL of a library attachment of one of the given types ('image', 'video', or a full MIME type such as
	 * model/gltf-binary); '' when the id is not such an attachment.
	 */
	public static function image_url( int $id, array $types = [ 'image' ] ): string {
		$mime = $id > 0 && 'attachment' === get_post_type( $id ) ? (string) get_post_mime_type( $id ) : '';

		foreach ( $types as $type ) {
			if ( '' !== $mime && ( $mime === $type || 0 === strpos( $mime, rtrim( (string) $type, '/' ) . '/' ) ) ) {
				return 'image' === $type ? (string) wp_get_attachment_image_url( $id, 'full' ) : (string) wp_get_attachment_url( $id );
			}
		}

		return '';
	}

	/** Images in the library, newest first, optionally matching a search. */
	public static function images( string $search = '' ): array {
		$query = [ 'post_type' => 'attachment', 'post_mime_type' => 'image', 'post_status' => 'inherit', 'posts_per_page' => 30, 'orderby' => 'date', 'order' => 'DESC' ];

		if ( '' !== $search ) {
			$query['s'] = $search;
		}

		return array_map( static function ( $post ) {
			$meta = wp_get_attachment_metadata( $post->ID );

			return [ 'id' => $post->ID, 'title' => $post->post_title, 'alt' => (string) get_post_meta( $post->ID, '_wp_attachment_image_alt', true ), 'width' => (int) ( $meta['width'] ?? 0 ), 'height' => (int) ( $meta['height'] ?? 0 ) ];
		}, get_posts( $query ) );
	}
}

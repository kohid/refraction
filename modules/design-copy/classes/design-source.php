<?php
namespace Refraction\Modules\DesignCopy\Classes;

use Refraction\Modules\AskClaude\Classes\Draft_Preview;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Hands out the design behind a Copy Button, in the form the editor's own Copy puts on the clipboard, so every
 * Refraction site can paste it. Only an element that is switched on, on a page the visitor may see.
 */
class Design_Source {

	const ROUTE = 'refraction/v1/design-copy';

	/** Settings that belong to the site and not to the look: where a form writes to, and keys. */
	const PRIVATE_SETTING = '/(^|_)(api_?key|secret|token|webhooks?|recipients?|notify_to|email_(to|cc|bcc|from|reply_to))(_|\d|$)/';

	public function register(): void {
		register_rest_route( 'refraction/v1', '/design-copy/(?P<post>\d+)/(?P<element>[a-z0-9]+)', [
			'methods' => 'GET',
			// Public on purpose: what may be read is decided in get(), by the page and the element's own switch.
			'permission_callback' => '__return_true',
			'callback' => [ $this, 'get' ],
		] );
	}

	/** @return \WP_REST_Response|\WP_Error */
	public function get( \WP_REST_Request $request ) {
		$post = get_post( (int) $request['post'] );
		$missing = new \WP_Error( 'design_not_found', __( 'There is no design to copy here.', 'refraction' ), [ 'status' => 404 ] );

		if ( ! $post || ! self::may_see( $post, sanitize_text_field( (string) $request->get_param( 'rf_preview' ) ) ) ) {
			return $missing;
		}

		$document = Plugin::$instance->documents->get( $post->ID );
		$element = $document ? self::find( (array) $document->get_elements_data(), (string) $request['element'] ) : null;

		if ( ! $element || 'yes' !== ( $element['settings']['rf_copy'] ?? '' ) ) {
			return $missing;
		}

		$elements = [ $element ];

		if ( 'other' === ( $element['settings']['rf_copy_what'] ?? '' ) ) {
			$elements = self::other( (string) ( $element['settings']['rf_copy_design'] ?? '' ) );
		}

		if ( ! $elements ) {
			return $missing;
		}

		$names = [];

		foreach ( $elements as $i => $item ) {
			$elements[ $i ] = self::clean( $item, $names );
		}

		$response = new \WP_REST_Response( [
			'type' => 'refraction',
			// "page": copied from a website, so pasting it brings the pictures along even on the same address.
			'from' => 'page',
			'siteurl' => get_rest_url(),
			'elements' => $elements,
			'names' => (object) $names,
		] );
		$response->header( 'Cache-Control', 'publish' === $post->post_status ? 'public, max-age=60' : 'no-store' );

		return $response;
	}

	private static function may_see( \WP_Post $post, string $key ): bool {
		if ( current_user_can( 'edit_post', $post->ID ) ) {
			return true;
		}

		if ( 'publish' === $post->post_status ) {
			// Headers, footers and popups are not pages of their own, but visitors see them once they are published.
			return ! post_password_required( $post ) && ( is_post_publicly_viewable( $post ) || 'refraction_library' === $post->post_type );
		}

		return '' !== $key && Draft_Preview::allows( $post->ID, $key );
	}

	/** The elements of a design pasted into the settings; WordPress may have saved its & as &amp;. */
	private static function other( string $design ): array {
		$data = json_decode( str_replace( '&amp;', '&', $design ), true );

		if ( ! is_array( $data ) || 'refraction' !== ( $data['type'] ?? '' ) ) {
			return [];
		}

		return array_values( array_filter( (array) ( $data['elements'] ?? [] ), static function ( $element ) {
			return is_array( $element ) && ! empty( $element['elType'] );
		} ) );
	}

	private static function find( array $elements, string $id ): ?array {
		foreach ( $elements as $element ) {
			if ( (string) ( $element['id'] ?? '' ) === $id ) {
				return $element;
			}

			$found = self::find( (array) ( $element['elements'] ?? [] ), $id );

			if ( $found ) {
				return $found;
			}
		}

		return null;
	}

	/**
	 * The element without its Copy Button and without what is private to the site.
	 *
	 * @param array    $element
	 * @param string[] $names The widgets in it by their names, for the site that does not have one.
	 */
	private static function clean( array $element, array &$names ): array {
		$element['settings'] = self::without_private( (array) ( $element['settings'] ?? [] ) );

		foreach ( array_keys( $element['settings'] ) as $name ) {
			if ( 'rf_copy' === $name || 0 === strpos( (string) $name, 'rf_copy_' ) ) {
				unset( $element['settings'][ $name ] );
			}
		}

		if ( ! empty( $element['widgetType'] ) ) {
			$widget = Plugin::$instance->widgets_manager->get_widget_types( $element['widgetType'] );

			if ( $widget ) {
				$names[ $element['widgetType'] ] = wp_strip_all_tags( $widget->get_title() );
			}
		}

		$children = [];

		foreach ( (array) ( $element['elements'] ?? [] ) as $child ) {
			$children[] = self::clean( $child, $names );
		}

		$element['elements'] = $children;
		unset( $element['htmlCache'] );

		return $element;
	}

	/** Also inside the rows of a list (form fields, map markers). */
	private static function without_private( array $settings ): array {
		foreach ( $settings as $name => $value ) {
			if ( is_string( $name ) && preg_match( self::PRIVATE_SETTING, $name ) ) {
				unset( $settings[ $name ] );
			} elseif ( is_array( $value ) ) {
				$settings[ $name ] = self::without_private( $value );
			}
		}

		return $settings;
	}
}

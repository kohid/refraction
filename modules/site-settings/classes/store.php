<?php
namespace Refraction\Modules\SiteSettings\Classes;

use Refraction\Core\Kits\Documents\Kit;
use Refraction\Core\Settings\Page\Manager as Page_Settings;
use Refraction\Core\Settings\Page\Model;
use Refraction\Fonts;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Site Settings as the dashboard screen reads and saves them. The screen is built from the kit's own controls, so a
 * setting added to a Site Settings tab shows here by itself. Works in REST requests only: on the site's own pages the
 * controls have no labels (Performance::should_optimize_controls()).
 */
class Store {

	/** Kept by WordPress itself: what it has now is shown, and only a change is saved. */
	const IDENTITY = [ 'site_name', 'site_description', 'site_logo', 'site_favicon' ];

	/** What a control may tell the screen. */
	const KEYS = [ 'type', 'label', 'description', 'default', 'placeholder', 'condition', 'conditions', 'size_units', 'range', 'min', 'max', 'step', 'rows', 'multiple', 'lockedOptions', 'separator', 'return_value', 'tabs_wrapper', 'inner_tab', 'groupType', 'groupPrefix', 'popover', 'show_label', 'content', 'raw', 'alert_type', 'title', 'tablet_default', 'mobile_default', 'item_actions', 'language' ];

	public static function kit(): ?Kit {
		$id = Plugin::$instance->kits_manager->get_active_id();
		$kit = $id ? Plugin::$instance->documents->get( $id, false ) : null;

		return $kit instanceof Kit ? $kit : null;
	}

	public static function can_edit(): bool {
		$kit = self::kit();

		return $kit && current_user_can( 'edit_theme_options' ) && $kit->is_editable_by_current_user();
	}

	/** Settings as saved, without defaults. */
	public static function saved( int $kit_id ): array {
		$saved = get_post_meta( $kit_id, Page_Settings::META_KEY, true );

		return is_array( $saved ) ? $saved : [];
	}

	/** Everything the screen needs. */
	public static function read( Kit $kit ): array {
		$tabs = [];

		foreach ( $kit->get_tabs() as $id => $tab ) {
			$tabs[ $id ] = [ 'id' => $id, 'title' => html_entity_decode( $tab->get_title(), ENT_QUOTES ), 'icon' => $tab->get_icon(), 'group' => $tab->get_group(), 'sections' => [] ];
		}

		foreach ( $kit->get_controls() as $name => $control ) {
			$tab = $control['tab'] ?? '';

			if ( ! isset( $tabs[ $tab ] ) ) {
				continue;
			}

			if ( 'section' === $control['type'] ) {
				$tabs[ $tab ]['sections'][ $name ] = self::field( $name, $control ) + [ 'fields' => [] ];
			} elseif ( isset( $tabs[ $tab ]['sections'][ $control['section'] ?? '' ] ) && 'hidden' !== $control['type'] ) {
				$tabs[ $tab ]['sections'][ $control['section'] ]['fields'][] = self::field( $name, $control );
			}
		}

		foreach ( $tabs as $id => $tab ) {
			$tabs[ $id ]['sections'] = array_values( $tab['sections'] );
		}

		return [
			'tabs' => array_values( array_filter( $tabs, static function ( $tab ) {
				return (bool) $tab['sections'];
			} ) ),
			'values' => (object) self::values( $kit ),
			'devices' => self::devices(),
			'fonts' => array_keys( Fonts::get_fonts() ),
		];
	}

	/** Saved values, with what WordPress keeps itself. */
	public static function values( Kit $kit ): array {
		$values = self::saved( $kit->get_main_id() );
		$picture = static function ( $id ) {
			return [ 'id' => $id ? (int) $id : '', 'url' => $id ? (string) wp_get_attachment_image_url( (int) $id, 'full' ) : '' ];
		};

		return array_merge( $values, [
			'site_name' => html_entity_decode( (string) get_option( 'blogname' ), ENT_QUOTES ),
			'site_description' => html_entity_decode( (string) get_option( 'blogdescription' ), ENT_QUOTES ),
			'site_logo' => $picture( get_theme_mod( 'custom_logo' ) ),
			'site_favicon' => $picture( get_option( 'site_icon' ) ),
		] );
	}

	/** One control as the screen needs it; choices as a list, so that their order survives JSON. */
	private static function field( string $name, array $control ): array {
		$field = [ 'name' => $name ] + array_intersect_key( $control, array_flip( self::KEYS ) );

		if ( isset( $control['options'] ) ) {
			$field['options'] = self::choices( (array) $control['options'] );
		}

		if ( isset( $control['groups'] ) ) {
			$field['options'] = [];

			foreach ( $control['groups'] as $key => $group ) {
				$field['options'] = array_merge( $field['options'], self::choices( isset( $group['options'] ) ? (array) $group['options'] : [ $key => $group ] ) );
			}
		}

		if ( ! empty( $control['is_responsive'] ) ) {
			$field['responsive'] = true;
		}

		// A color or a font group that may follow a global one.
		if ( 'color' === $control['type'] || 'popover_toggle' === $control['type'] && 'typography' === ( $control['groupType'] ?? '' ) ) {
			$field['global'] = false !== ( $control['global']['active'] ?? true );
		}

		if ( isset( $control['fields'] ) ) {
			$field['fields'] = [];

			foreach ( (array) $control['fields'] as $key => $part ) {
				if ( '_id' !== $key && 'hidden' !== ( $part['type'] ?? '' ) ) {
					$field['fields'][] = self::field( (string) $key, $part );
				}
			}
		}

		return $field;
	}

	private static function choices( array $options ): array {
		$out = [];

		foreach ( $options as $value => $label ) {
			$out[] = [ (string) $value, wp_strip_all_tags( html_entity_decode( (string) ( is_array( $label ) ? $label['title'] ?? $value : $label ), ENT_QUOTES ) ) ];
		}

		return $out;
	}

	/** Screen sizes, widest first, Desktop in its place. */
	public static function devices(): array {
		$manager = Plugin::$instance->breakpoints;
		$active = $manager->get_active_breakpoints();
		$out = [];

		foreach ( $manager->get_active_devices_list( [ 'reverse' => true ] ) as $id ) {
			$out[] = [
				'id' => $id,
				'label' => isset( $active[ $id ] ) ? $active[ $id ]->get_label() : __( 'Desktop', 'refraction' ),
				'width' => isset( $active[ $id ] ) ? (int) $active[ $id ]->get_value() : 0,
			];
		}

		return $out;
	}

	/** @return array [ settings, refused names ] */
	private static function merged( Kit $kit, array $changes, array $globals ): array {
		$saved = self::saved( $kit->get_main_id() );
		$tabs = $kit->get_tabs();
		// Only what the screen shows: the kit's post (its title, its status) is not a site setting.
		$controls = array_filter( $kit->get_controls(), static function ( $control ) use ( $tabs ) {
			return isset( $tabs[ $control['tab'] ?? '' ] );
		} );
		$with_lists = static function ( string $list, string $path ) use ( $saved, $changes, $controls ) {
			$rows = $changes[ $list ] ?? $saved[ $list ] ?? $controls[ $list ]['default'] ?? [];

			return array_map( static function ( $row ) use ( $path ) {
				return $path . ( is_array( $row ) && is_scalar( $row['_id'] ?? null ) ? $row['_id'] : '' );
			}, is_array( $rows ) ? $rows : [] );
		};
		$refs = array_merge(
			$with_lists( 'system_colors', 'globals/colors?id=' ),
			$with_lists( 'custom_colors', 'globals/colors?id=' ),
			$with_lists( 'system_typography', 'globals/typography?id=' ),
			$with_lists( 'custom_typography', 'globals/typography?id=' )
		);

		return Values::apply( $saved, $changes, $globals, $controls, array_diff( array_column( self::devices(), 'id' ), [ 'desktop' ] ), $refs );
	}

	/**
	 * Saves the changes over what is saved now, so somebody else's work in the editor is not lost.
	 *
	 * @return array|\WP_Error Refused names.
	 */
	public static function save( Kit $kit, array $changes, array $globals ) {
		[ $settings, $refused ] = self::merged( $kit, $changes, $globals );

		foreach ( self::IDENTITY as $name ) {
			if ( ! array_key_exists( $name, $changes ) ) {
				unset( $settings[ $name ] );
			}
		}

		// Kept so that Revisions can bring it back.
		wp_save_post_revision( $kit->get_main_id() );

		if ( ! $kit->save( [ 'settings' => $settings + [ 'post_status' => 'publish' ] ] ) ) {
			return new \WP_Error( 'refraction_site_settings', __( 'Site Settings could not be saved. Your account may not change them.', 'refraction' ), [ 'status' => 403 ] );
		}

		return $refused;
	}

	/** The CSS the site would have with these changes; nothing is saved. */
	public static function preview( Kit $kit, array $changes, array $globals ): array {
		[ $settings ] = self::merged( $kit, $changes, $globals );
		$id = $kit->get_main_id();
		$css = new Preview_Css( $id, new Model( [ 'id' => $id, 'settings' => $settings ] ) );
		$text = $css->css();
		$fonts = array_values( array_filter( $css->get_fonts(), static function ( $font ) {
			return Fonts::GOOGLE === Fonts::get_font_type( $font );
		} ) );

		return [
			'css' => $text,
			// As on the site: Google's fonts only when the site uses them (Settings > Advanced).
			'fonts' => $fonts && Fonts::is_google_fonts_enabled() ? Plugin::$instance->frontend->get_stable_google_fonts_url( array_values( array_unique( $fonts ) ) ) : '',
			'bodyClass' => 'yes' === ( $settings[ \Refraction\Core\Kits\Manager::THEME_BUTTONS_DEFAULT ] ?? $kit->get_controls( \Refraction\Core\Kits\Manager::THEME_BUTTONS_DEFAULT )['default'] ?? '' ),
		];
	}
}

<?php

namespace Refraction\Modules\EditorOne\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The Refraction menu in groups, for the workspace's own menu and the WordPress submenu alike, so both show the same
 * entries in the same order. See docs/refraction/workspace.md.
 */
class Workspace_Menu {

	/** Group id => [ label, slugs in order ]. An entry no group names (a module or plugin of its own) goes under "More". */
	public static function groups(): array {
		$groups = [
			'build' => [
				'label' => __( 'Build', 'refraction' ),
				'slugs' => [ 'refraction-theme-builder', Menu_Config::LEGACY_TEMPLATES_SLUG, 'edit.php?post_type=e-floating-buttons', 'edit.php?post_type=e-landing-page', 'e-landing-page' ],
			],
			'collect' => [
				'label' => __( 'Forms and events', 'refraction' ),
				'slugs' => [ 'refraction-builder', 'refraction-submissions', 'edit.php?post_type=refraction_event', 'refraction-event-types' ],
			],
			'assets' => [
				'label' => __( 'Fonts, icons and code', 'refraction' ),
				'slugs' => [ 'refraction-custom-fonts', 'refraction-custom-icons', 'refraction-custom-code' ],
			],
			'site' => [
				'label' => __( 'This site', 'refraction' ),
				'slugs' => [ 'refraction-site-settings', 'refraction-claude', 'refraction-settings', 'refraction-addons', 'refraction-social-login', 'refraction-element-manager', 'refraction-role-manager', 'refraction-tools', 'refraction-system-info' ],
			],
			'more' => [
				'label' => __( 'More', 'refraction' ),
				'slugs' => [],
			],
		];

		/**
		 * The groups of the Refraction menu.
		 *
		 * @param array $groups Group id => [ 'label' => string, 'slugs' => string[] ].
		 */
		return apply_filters( 'refraction/workspace/menu_groups', $groups );
	}

	/**
	 * Entries sorted into groups; empty groups are left out.
	 *
	 * @param array<int, array{slug: string, label: string}> $items
	 * @return array<string, array{label: string, items: array}>
	 */
	public static function sort( array $items ): array {
		$groups = self::groups();
		$rank = [];
		$out = [];

		foreach ( $groups as $id => $group ) {
			$out[ $id ] = [
				'label' => $group['label'],
				'items' => [],
			];

			foreach ( $group['slugs'] as $i => $slug ) {
				$rank[ $slug ] = [ $id, $i ];
			}
		}

		$last = array_key_last( $out );

		foreach ( $items as $n => $item ) {
			[ $id, $position ] = $rank[ $item['slug'] ] ?? [ $last, 1000 + $n ];
			$out[ $id ]['items'][ $position ] = $item;
		}

		foreach ( $out as $id => $group ) {
			ksort( $out[ $id ]['items'] );
			$out[ $id ]['items'] = array_values( $out[ $id ]['items'] );
		}

		return array_filter( $out, static fn( array $group ): bool => (bool) $group['items'] );
	}

	/** Home first, then the groups the current user may open, each entry with its address. */
	public static function for_current_user(): array {
		$groups = self::sort( Menu_Data_Provider::instance()->get_visible_submenu_items() );

		foreach ( $groups as $id => $group ) {
			foreach ( $group['items'] as $i => $item ) {
				$groups[ $id ]['items'][ $i ]['url'] = self::url( $item['slug'] );
			}
		}

		return array_merge(
			[
				'home' => [
					'label' => '',
					'items' => [
						[
							'slug' => Menu_Config::REFRACTION_MENU_SLUG,
							'label' => __( 'Home', 'refraction' ),
							'url' => Menu_Config::get_refraction_home_url(),
						],
					],
				],
			],
			$groups
		);
	}

	public static function url( string $slug ): string {
		if ( 0 === strpos( $slug, 'http' ) ) {
			return $slug;
		}

		return admin_url( false !== strpos( $slug, '.php' ) ? $slug : 'admin.php?page=' . $slug );
	}

	/** True when the current user has this entry in the menu. */
	public static function has( string $slug ): bool {
		return in_array( $slug, array_column( Menu_Data_Provider::instance()->get_visible_submenu_items(), 'slug' ), true );
	}

	/** The slug of the entry the current screen belongs to. */
	public static function current(): string {
		$page = isset( $_GET['page'] ) ? sanitize_text_field( wp_unslash( $_GET['page'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
		$slug = $page;

		if ( ! $page && $screen && $screen->post_type ) {
			$slug = 'edit.php?post_type=' . $screen->post_type;
		} elseif ( Menu_Config::REFRACTION_HOME_MENU_SLUG === $page ) {
			$slug = Menu_Config::REFRACTION_MENU_SLUG;
		}

		// Screens without an entry of their own light up the one they are reached from.
		$parents = apply_filters( 'refraction/workspace/menu_parents', [
			'edit.php?post_type=refraction_booking' => 'edit.php?post_type=refraction_event',
			'refraction-app' => 'refraction-tools',
		] );

		return $parents[ $slug ] ?? $slug;
	}
}

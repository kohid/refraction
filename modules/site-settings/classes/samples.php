<?php
namespace Refraction\Modules\SiteSettings\Classes;

use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * What the screen shows beside the settings: a page with one of everything Site Settings style, or the home page
 * without the admin bar. Only for people who may change Site Settings.
 */
class Samples {

	const ARG = 'refraction-style-samples';
	const BARE = 'refraction-bare';

	public static function register(): void {
		add_action( 'template_redirect', [ __CLASS__, 'start' ], 1 );
	}

	private static function asked( string $arg ): bool {
		return isset( $_GET[ $arg ] ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	}

	public static function start(): void {
		if ( is_admin() || ! ( self::asked( self::ARG ) || self::asked( self::BARE ) ) || ! Store::can_edit() ) {
			return;
		}

		show_admin_bar( false );
		nocache_headers();

		if ( self::asked( self::ARG ) ) {
			add_filter( 'template_include', static function () {
				return __DIR__ . '/../views/samples.php';
			}, 999 );
			add_action( 'wp_enqueue_scripts', static function () {
				Plugin::$instance->frontend->enqueue_styles();
				wp_enqueue_style( 'widget-heading' );
				wp_enqueue_style( 'widget-image' );
				// The samples stand for what is built with Refraction, where the theme's own reading style is not loaded.
				wp_dequeue_style( 'just-refraction-basic' );
			}, 20 );
		}
	}
}

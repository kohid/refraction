<?php
namespace Refraction\Core;

use Refraction\Core\Base\Module;
use Refraction\Modules\Addons\Classes\Registry;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Refraction modules manager.
 *
 * Refraction modules manager handler class is responsible for registering and
 * managing Refraction modules.
 *
 * @since 1.6.0
 */
class Modules_Manager {

	/**
	 * Registered modules.
	 *
	 * Holds the list of all the registered modules.
	 *
	 * @since 1.6.0
	 * @access public
	 *
	 * @var array
	 */
	private $modules = [];

	/**
	 * Modules manager constructor.
	 *
	 * Initializing the Refraction modules manager.
	 *
	 * @since 1.6.0
	 * @access public
	 */
	public function __construct() {
		$modules_namespace_prefix = $this->get_modules_namespace_prefix();

		// Add-ons that are off, or whose code is in a plugin that is not there (Refraction > Add-ons).
		foreach ( array_diff( $this->get_modules_names(), Registry::modules_off() ) as $module_name ) {
			$class_name = str_replace( '-', ' ', $module_name );

			$class_name = str_replace( ' ', '', ucwords( $class_name ) );

			$class_name = $modules_namespace_prefix . '\\Modules\\' . $class_name . '\Module';

			/** @var Module $class_name */

			$experimental_data = $class_name::get_experimental_data();

			if ( $experimental_data ) {
				Plugin::$instance->experiments->add_feature( $experimental_data );

				if ( ! Plugin::$instance->experiments->is_feature_active( $experimental_data['name'] ) ) {
					continue;
				}
			}

			if ( $class_name::is_active() ) {
				$this->modules[ $module_name ] = $class_name::instance();
			}
		}
	}

	/**
	 * Get modules names.
	 *
	 * Retrieve the modules names.
	 *
	 * @since 2.0.0
	 * @access public
	 *
	 * @return string[] Modules names.
	 */
	public function get_modules_names() {
		return [
			'admin-bar',
			'history',
			'library',
			'dynamic-tags',
			'page-templates',
			'gutenberg',
			'wp-cli',
			'wp-rest',
			'safe-mode',
			'usage',
			'dev-tools',
			'landing-pages',
			'compatibility-tag',
			'generator-tag',
			'elements-color-picker',
			'refraction-counter',
			'shapes',
			'favorites',
			'admin-top-bar',
			'element-manager',
			'nested-elements',
			// Depends on Nested Elements module
			'nested-tabs',
			'nested-accordion',
			'container-converter',
			'web-cli',
			'performance-lab',
			'lazyload',
			'image-loading-optimization',
			'kit-elements-defaults',
			'editor-app-bar',
			'site-navigation',
			'styleguide',
			'element-cache',
			'link-in-bio',
			'floating-buttons',
			'content-sanitizer',
			'wc-product-editor',
			'checklist',
			'audits',
			'editor-one',
			'markdown-render',
			'agents',
			'assets-manager',
			'theme-builder',
			'popups',
			'custom-css',
			'custom-code',
			'display-conditions',
			'custom-attributes',
			'motion-effects',
			'custom-fonts',
			'custom-icons',
			'off-canvas',
			'mega-menu',
			'nested-carousel',
			'flip-book',
			'timed-slides',
			'focus-stack',
			'showcase-wheel',
			'dynamic-container',
			'floating-container',
			'content-text',
			'text-effects',
			'accordion-panels',
			'scroll-gallery',
			'timeline',
			'connector',
			'connector-steps',
			'pin-board',
			'first-screen',
			'before-after',
			'image-stack',
			'dynamic-tabs',
			'animated-button',
			'dual-button',
			'ring-diagram',
			'texture',
			'glass',
			'live-background',
			'hover-motion',
			'floating-motion',
			'design-copy',
			'map-markers',
			'skeleton',
			'editor-refresh',
			'woocommerce',
			'form-builder',
			'records-dashboard',
			'dashboard-pages',
			'events',
			'build-scene',
			'site-settings',
			'ask-claude',
			'page-loader',
			'card-motion',
			'interactions',
			'loop-builder',
			'forms',
			'pro-widgets',
			'migration',
			'solar-icons',
			'phosphor-icons',
			'image-optimizer',
			'dashboard-widgets',
			'highlight-words',
			'panel-categories',
			'organic-fx',
			'addons',
			'user-profile',
			'login-register',
			'tabbed-menu',
			'part-styles',
		];
	}

	/**
	 * Get modules.
	 *
	 * Retrieve all the registered modules or a specific module.
	 *
	 * @since 2.0.0
	 * @access public
	 *
	 * @param string $module_name Module name.
	 *
	 * @return null|Module|Module[] All the registered modules or a specific module.
	 */
	public function get_modules( $module_name ) {
		if ( $module_name ) {
			if ( isset( $this->modules[ $module_name ] ) ) {
				return $this->modules[ $module_name ];
			}

			return null;
		}

		return $this->modules;
	}

	/**
	 * Get modules namespace prefix.
	 *
	 * Retrieve the modules namespace prefix.
	 *
	 * @since 2.0.0
	 * @access protected
	 *
	 * @return string Modules namespace prefix.
	 */
	protected function get_modules_namespace_prefix() {
		return 'Refraction';
	}
}

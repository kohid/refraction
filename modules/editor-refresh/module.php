<?php
namespace Refraction\Modules\EditorRefresh;

use Refraction\Core\Base\Module as BaseModule;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Edit Mode refresh: the editor's panels, redrawn after the proposal in
 * docs/refraction/editor-refresh.md. Nothing is saved differently and no widget changes: it is the editor's own
 * chrome only.
 *
 * - Screen sizes: each size has a colour. The top bar shows the size being edited by name, the others as coloured
 *   dots; the page frame wears the colour and says which widths a change reaches.
 * - Panel: tabs count the settings changed on them, "Find a setting" jumps to any setting of the element, closed
 *   sections say what is set in them, changed settings carry a mark, and per-screen settings show a dot for every size
 *   with its own value (a click lists every size, with reset per size).
 * - An icon rail (Add, Structure, Site Settings, Templates, History, Search, Ask Claude), Structure docked where the
 *   panel is, the page's type and name at the top edge, one search for everything (Ctrl K), Advanced listing the effects in use
 *   first, and Site Settings showing the colours and fonts on its menu.
 *
 * All of it is assets/js (editor-only, vanilla over the editor's own API: hooks, $e commands, the panel's controls
 * stack) and assets/scss (editor.scss, and _panel-look.scss: how settings look, in the --rf-p-* colours of every theme). The top bar's screen-size switcher is the React one in
 * packages/packages/core/editor-app-bar (breakpoints-switcher.tsx), which reads the colours this script writes.
 */
class Module extends BaseModule {

	const HANDLE = 'refraction-editor-refresh';

	public function get_name() {
		return 'editor-refresh';
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/editor/after_enqueue_scripts', [ $this, 'enqueue_scripts' ] );
		add_action( 'refraction/editor/after_enqueue_styles', [ $this, 'enqueue_styles' ] );
	}

	public function enqueue_scripts() {
		$min = Utils::is_script_debug() ? '' : '.min';

		// The site registers animejs on its own pages only (Frontend::register_scripts()); Publish moves with it here.
		if ( ! wp_script_is( 'refraction-anime', 'registered' ) ) {
			wp_register_script( 'refraction-anime', REFRACTION_ASSETS_URL . 'js/vendors-anime' . $min . '.js', [], REFRACTION_VERSION, true );
		}

		wp_enqueue_script( self::HANDLE, REFRACTION_ASSETS_URL . 'js/editor-refresh' . $min . '.js', [ 'refraction-editor', 'refraction-anime', 'wp-i18n' ], REFRACTION_VERSION, true );
		wp_set_script_translations( self::HANDLE, 'refraction' );
	}

	public function enqueue_styles() {
		$min = Utils::is_script_debug() ? '' : '.min';

		wp_enqueue_style( self::HANDLE, REFRACTION_ASSETS_URL . 'css/modules/editor-refresh/editor' . $min . '.css', [ 'refraction-editor' ], REFRACTION_VERSION );
	}
}

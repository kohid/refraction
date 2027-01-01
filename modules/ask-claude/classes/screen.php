<?php
namespace Refraction\Modules\AskClaude\Classes;

use Refraction\Modules\AskClaude\Module;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Refraction > Claude (0.226.0): all of Ask Claude on a dashboard screen. Build, Requests (every page's), Connect
 * (Claude Code and the MCP address) and Settings (key, model, how closely designs follow Site Settings). Connect's login
 * and Settings are for administrators. See docs/refraction/ask-claude.md, "The Claude screen".
 */
class Screen {

	const SLUG = 'refraction-claude';
	const CAPABILITY = 'edit_posts';
	const SCRIPT = 'refraction-ask-claude-screen';

	public static function url(): string {
		return admin_url( 'admin.php?page=' . self::SLUG );
	}

	public static function is_current(): bool {
		return is_admin() && self::SLUG === ( $_GET['page'] ?? '' ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended, WordPress.Security.ValidatedSanitizedInput
	}

	/** The page the screen was opened for (&post=ID), when the person may edit it with Refraction. */
	public static function asked_page(): int {
		return self::is_current() ? Module::editable( (int) ( $_GET['post'] ?? 0 ) ) : 0; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	}

	/** What the screen needs beside the panel's own data. */
	public static function data(): array {
		$globals = ( new Widget_Specs( 0 ) )->globals();
		$data = [
			'look' => [
				'colors' => $globals['colors'],
				'fonts' => $globals['typography'],
				'settings' => current_user_can( 'edit_theme_options' ) ? admin_url( 'admin.php?page=refraction-site-settings' ) : '',
			],
			'mcp' => rest_url( 'refraction/v1/mcp' ),
			'home' => home_url( '/' ),
			'canConnect' => Connect::allowed(),
			'accounts' => Connect::allowed() ? Connect::accounts() : [],
		];

		return $data;
	}

	public static function render(): void {
		?>
		<div class="wrap rf-ac-wrap">
			<h1><?php echo esc_html__( 'Claude', 'refraction' ); ?></h1>
			<div id="refraction-ask-claude" class="rf-ac-screen"><p role="status"><?php echo esc_html__( 'Loading...', 'refraction' ); ?></p></div>
		</div>
		<?php
	}
}

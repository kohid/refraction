<?php
namespace Refraction\Modules\Addons\Classes;

use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Refraction > Add-ons: one row for each add-on, with its switch. A switch is a small form, so it needs no script. */
class Admin_Page {

	const SLUG = 'refraction-addons';
	const ACTION = 'refraction_addon';
	const CAPABILITY = 'manage_options';

	public static function register(): void {
		add_action( 'admin_post_' . self::ACTION, [ __CLASS__, 'save' ] );
		add_action( 'admin_notices', [ __CLASS__, 'missing_notice' ] );
	}

	private static function url( array $args = [] ): string {
		return add_query_arg( $args, admin_url( 'admin.php?page=' . self::SLUG ) );
	}

	/** Where Refraction Pro is sold; empty until there is a place. */
	private static function pro_url(): string {
		return (string) apply_filters( 'refraction/addons/pro_url', '' );
	}

	public static function save(): void {
		if ( ! current_user_can( self::CAPABILITY ) ) {
			wp_die( esc_html__( 'You cannot change the add-ons.', 'refraction' ), '', [ 'response' => 403 ] );
		}

		check_admin_referer( self::ACTION );

		$id = isset( $_POST['addon'] ) ? sanitize_key( wp_unslash( $_POST['addon'] ) ) : '';
		$on = ! empty( $_POST['on'] );
		$changed = [];

		if ( isset( Registry::all()[ $id ] ) ) {
			$changed = Registry::set( $id, $on );
			// Pages keep CSS and saved HTML made with the widgets there were.
			Plugin::$instance->files_manager->clear_cache();
		}

		wp_safe_redirect( self::url( [
			'changed' => implode( ',', $changed ),
			'turned' => $on ? 'on' : 'off',
		] ) );
		exit;
	}

	/* ---------- the screen ---------- */

	public static function render(): void {
		?>
		<div class="wrap">
			<h1><?php echo esc_html__( 'Add-ons', 'refraction' ); ?></h1>
			<p class="rf-addons-intro"><?php echo esc_html__( 'Turn off what this site does not use: its menu entries, widgets and code are no longer loaded. Nothing you made is deleted.', 'refraction' ); ?></p>
			<?php self::turned_note(); ?>
			<?php
			/** Above the list of add-ons (Refraction Pro shows its license here). */
			do_action( 'refraction/addons/before_list' );
			?>
			<div class="rf-addons">
				<?php
				foreach ( Registry::all() as $id => $addon ) {
					self::row( $id, $addon );
				}
				?>
			</div>
		</div>
		<?php
	}

	/** After a switch: what changed, what stays, and the way back. */
	private static function turned_note(): void {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- only words on the screen.
		$changed = isset( $_GET['changed'] ) ? explode( ',', sanitize_text_field( wp_unslash( $_GET['changed'] ) ) ) : [];
		$turned = isset( $_GET['turned'] ) ? sanitize_key( wp_unslash( $_GET['turned'] ) ) : '';
		// phpcs:enable
		// Only what is still so: an old address says nothing.
		$changed = array_values( array_filter( $changed, static fn( string $id ): bool => isset( Registry::all()[ $id ] ) && ( 'on' === $turned ) === Registry::is_on( $id ) ) );

		if ( ! $changed ) {
			return;
		}

		$names = wp_sprintf_l( '%l', array_map( static fn( string $id ): string => Registry::all()[ $id ]['title'], $changed ) );
		$many = count( $changed );
		?>
		<div class="notice notice-<?php echo 'on' === $turned ? 'success' : 'warning'; ?> rf-addons-note" role="status">
			<p>
				<?php
				echo esc_html(
					'on' === $turned
						/* translators: %s: add-on names. */
						? sprintf( _n( '%s is on.', '%s are on.', $many, 'refraction' ), $names )
						/* translators: %s: add-on names. */
						: sprintf( _n( '%s is off. What you made with it is kept, but visitors do not see it.', '%s are off. What you made with them is kept, but visitors do not see it.', $many, 'refraction' ), $names )
				);
				?>
			</p>
			<?php if ( 'on' !== $turned ) : ?>
				<?php // The last one needs the others, so it brings them back too. ?>
				<?php self::form( end( $changed ), true, 'button', __( 'Turn on again', 'refraction' ) ); ?>
			<?php endif; ?>
		</div>
		<?php
	}

	private static function row( string $id, array $addon ): void {
		$on = Registry::is_on( $id );
		$holds = Registry::holds( $id );
		$needs = array_map( static fn( string $needed ): string => Registry::all()[ $needed ]['title'], $addon['needs'] );
		$plugin = Registry::plugin_missing( $id );

		if ( ! empty( $addon['needs_plugin'] ) ) {
			$needs[] = $addon['needs_plugin']['name'];
		}
		?>
		<section class="rf-addon<?php echo $on ? ' is-on' : ''; ?>" data-addon="<?php echo esc_attr( $id ); ?>" aria-labelledby="rf-addon-<?php echo esc_attr( $id ); ?>">
			<?php echo self::drawing( $id ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- fixed SVG. ?>
			<div class="rf-addon__words">
				<h2 id="rf-addon-<?php echo esc_attr( $id ); ?>"><?php echo esc_html( $addon['title'] ); ?></h2>
				<?php if ( $addon['available'] || $plugin ) : ?>
					<span class="rf-addon__pro"><?php echo esc_html__( 'Refraction Pro', 'refraction' ); ?></span>
				<?php endif; ?>
				<p><?php echo esc_html( $addon['text'] ); ?></p>
				<ul>
					<li><?php echo esc_html( $addon['contains'] ); ?></li>
					<?php if ( $needs ) : ?>
						<?php /* translators: %s: names of add-ons or plugins. */ ?>
						<li><?php echo esc_html( sprintf( __( 'Needs %s', 'refraction' ), wp_sprintf_l( '%l', $needs ) ) ); ?></li>
					<?php endif; ?>
					<?php if ( $holds ) : ?>
						<?php /* translators: %s: what the site has, for example "3 forms and 12 records". */ ?>
						<li><?php echo esc_html( sprintf( __( 'On this site: %s', 'refraction' ), wp_sprintf_l( '%l', $holds ) ) ); ?></li>
					<?php endif; ?>
				</ul>
			</div>
			<div class="rf-addon__state">
				<?php if ( $addon['available'] ) : ?>
					<span aria-hidden="true"><?php echo $on ? esc_html__( 'On', 'refraction' ) : esc_html__( 'Off', 'refraction' ); ?></span>
					<?php self::form( $id, ! $on, 'switch', $addon['title'], $on ); ?>
				<?php elseif ( $plugin ) : ?>
					<?php self::plugin_line( $plugin ); ?>
				<?php else : ?>
					<?php self::pro_line(); ?>
				<?php endif; ?>
			</div>
		</section>
		<?php
	}

	/** Instead of a switch, the one step that is missing: activating or installing the plugin the add-on needs. */
	private static function plugin_line( array $plugin ): void {
		$installed = file_exists( WP_PLUGIN_DIR . '/' . $plugin['file'] );

		if ( $installed && current_user_can( 'activate_plugin', $plugin['file'] ) ) {
			$url = wp_nonce_url( self_admin_url( 'plugins.php?action=activate&plugin=' . rawurlencode( $plugin['file'] ) ), 'activate-plugin_' . $plugin['file'] );
			/* translators: %s: plugin name. */
			$label = __( 'Activate %s', 'refraction' );
		} elseif ( ! $installed && current_user_can( 'install_plugins' ) ) {
			$url = self_admin_url( 'plugin-install.php?tab=search&type=term&s=' . rawurlencode( $plugin['slug'] ) );
			/* translators: %s: plugin name. */
			$label = __( 'Install %s', 'refraction' );
		} else {
			/* translators: %s: names of add-ons or plugins. */
			echo '<span>' . esc_html( sprintf( __( 'Needs %s', 'refraction' ), $plugin['name'] ) ) . '</span>';
			return;
		}

		printf( '<a class="button button-primary" href="%s">%s</a>', esc_url( $url ), esc_html( sprintf( $label, $plugin['name'] ) ) );
	}

	private static function pro_line(): void {
		$url = self::pro_url();

		if ( $url ) {
			printf( '<a class="button button-primary" href="%s">%s</a>', esc_url( $url ), esc_html__( 'Get Refraction Pro', 'refraction' ) );
		} else {
			echo '<span>' . esc_html__( 'Part of Refraction Pro', 'refraction' ) . '</span>';
		}
	}

	private static function form( string $id, bool $turn_on, string $kind, string $label, bool $is_on = false ): void {
		?>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<?php wp_nonce_field( self::ACTION, '_wpnonce', false ); ?>
			<input type="hidden" name="action" value="<?php echo esc_attr( self::ACTION ); ?>">
			<input type="hidden" name="addon" value="<?php echo esc_attr( $id ); ?>">
			<input type="hidden" name="on" value="<?php echo $turn_on ? '1' : '0'; ?>">
			<?php if ( 'switch' === $kind ) : ?>
				<button type="submit" class="rf-switch" role="switch" aria-checked="<?php echo $is_on ? 'true' : 'false'; ?>" aria-label="<?php echo esc_attr( $label ); ?>"></button>
			<?php else : ?>
				<button type="submit" class="button"><?php echo esc_html( $label ); ?></button>
			<?php endif; ?>
		</form>
		<?php
	}

	/** Each add-on drawn small, as Home draws pages: a form with a chosen answer, a month with its events. */
	private static function drawing( string $id ): string {
		$rect = static fn( $x, $y, $w, $h, $class, $r = 2 ): string => sprintf( '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" class="%s"/>', $x, $y, $w, $h, $r, $class );
		$shapes = '';

		if ( 'events' === $id ) {
			$shapes .= $rect( 16, 14, 52, 6, 'is-ink' );
			$busy = [ 3, 9, 10, 11, 17, 22 ];

			for ( $day = 0; $day < 28; $day++ ) {
				$shapes .= $rect( 16 + ( $day % 7 ) * 18.6, 30 + intdiv( $day, 7 ) * 16, 15.6, 13, in_array( $day, $busy, true ) ? 'is-mark' : 'is-soft' );
			}
		} elseif ( 'accounts' === $id ) {
			// A person with their details, and their figures under them.
			$shapes .= '<circle cx="32" cy="28" r="14" class="is-mark"/>' . $rect( 54, 18, 50, 6, 'is-ink' ) . $rect( 54, 30, 72, 5, 'is-soft' );

			foreach ( [ 14, 26, 20, 34, 24, 40 ] as $i => $height ) {
				$shapes .= $rect( 16 + $i * 22, 92 - $height, 16, $height, 5 === $i ? 'is-mark' : 'is-soft' );
			}
		} elseif ( 'store' === $id ) {
			// Three products with their prices, one of them with its button pressed.
			foreach ( [ 16, 61, 106 ] as $i => $x ) {
				$shapes .= $rect( $x, 14, 38, 42, 'is-soft', 3 ) . $rect( $x, 62, 30, 5, 'is-ink' ) . $rect( $x, 71, 18, 4, 'is-soft' ) . $rect( $x, 81, 38, 10, 1 === $i ? 'is-mark' : 'is-soft' );
			}
		} else {
			$shapes .= $rect( 16, 14, 40, 5, 'is-ink' ) . $rect( 16, 23, 128, 13, 'is-soft' );
			$shapes .= $rect( 16, 44, 28, 5, 'is-ink' ) . $rect( 16, 53, 39, 15, 'is-soft' ) . $rect( 60.5, 53, 39, 15, 'is-mark' ) . $rect( 105, 53, 39, 15, 'is-soft' );
			$shapes .= $rect( 16, 78, 44, 12, 'is-ink', 3 );
		}

		return '<svg class="rf-addon__drawing" viewBox="0 0 160 104" aria-hidden="true" focusable="false">' . $shapes . '</svg>';
	}

	/* ---------- a site that has forms or events, and no code for them ---------- */

	public static function missing_notice(): void {
		$screen = get_current_screen();

		if ( ! $screen || ! current_user_can( self::CAPABILITY ) || ! ( in_array( $screen->id, [ 'dashboard', 'plugins' ], true ) || Plugin::$instance->ui_theme->is_refraction_screen() ) ) {
			return;
		}

		$names = [];
		$holds = [];

		foreach ( Registry::all() as $id => $addon ) {
			$has = $addon['available'] ? [] : Registry::holds( $id );
			$plugin = Registry::plugin_missing( $id );

			if ( $has && $plugin ) {
				/* translators: 1: plugin name, 2: add-on name, 3: what the site has, for example "3 pages". */
				$words = sprintf( __( 'Activate %1$s to use %2$s again. Visitors do not see it now; your %3$s are kept.', 'refraction' ), $plugin['name'], $addon['title'], wp_sprintf_l( '%l', $has ) );
				echo '<div class="notice notice-warning rf-addons-missing"><p>' . esc_html( $words ) . '</p></div>';
			} elseif ( $has ) {
				$names[] = $addon['title'];
				$holds = array_merge( $holds, $has );
			}
		}

		if ( ! $names ) {
			return;
		}
		?>
		<div class="notice notice-warning rf-addons-missing">
			<p>
				<?php
				/* translators: 1: add-on names, 2: what the site has, for example "3 forms and 12 records". */
				echo esc_html( sprintf( __( 'Install Refraction Pro to use %1$s again. Visitors do not see them now; your %2$s are kept.', 'refraction' ), wp_sprintf_l( '%l', $names ), wp_sprintf_l( '%l', $holds ) ) );
				?>
				<?php if ( self::pro_url() ) : ?>
					<a href="<?php echo esc_url( self::pro_url() ); ?>"><?php echo esc_html__( 'Get Refraction Pro', 'refraction' ); ?></a>
				<?php endif; ?>
			</p>
		</div>
		<?php
	}
}

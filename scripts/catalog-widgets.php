<?php
/**
 * Writes docs/refraction/widget-catalog.md: the facts of every registered widget, taken from the code so they stay
 * true. For each: its slug and title, the class file, its style and script handles, whether the editor draws it with
 * a JS template (content_template) or asks the server, the core widgets it reuses (Part_Controls), the front-end
 * handler that registers for it, the check scripts and docs that name it, and its number of settings per tab.
 * The written review of each family is in docs/refraction/widget-handbook/ (read both before building a widget).
 *
 *   php -d memory_limit=2G /tmp/rsite-dl/wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/catalog-widgets.php [OUT.md]
 *
 * Run from the repository (it searches scripts/, docs/ and the JS sources there).
 */

use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Plugin;

wp_set_current_user( 1 );
set_current_screen( 'dashboard' );

$repo = dirname( __DIR__ );
$out = $args[0] ?? $repo . '/docs/refraction/widget-catalog.md';
$out = '/' === $out[0] ? $out : getcwd() . '/' . $out;

/** Every file under $dir (relative to the repo) with one of the extensions, as [ path => contents ]. */
function rf_cat_files( string $repo, string $dir, array $ext ): array {
	$files = [];

	if ( ! is_dir( $repo . '/' . $dir ) ) {
		return $files;
	}

	$it = new RecursiveIteratorIterator( new RecursiveDirectoryIterator( $repo . '/' . $dir, FilesystemIterator::SKIP_DOTS ) );

	foreach ( $it as $file ) {
		$path = $file->getPathname();

		if ( false !== strpos( $path, '/node_modules/' ) || false !== strpos( $path, '/vendor/' ) || ! in_array( strtolower( $file->getExtension() ), $ext, true ) ) {
			continue;
		}

		$files[ substr( $path, strlen( $repo ) + 1 ) ] = (string) file_get_contents( $path );
	}

	return $files;
}

$checks = rf_cat_files( $repo, 'scripts', [ 'mjs', 'php' ] );
$docs = rf_cat_files( $repo, 'docs/refraction', [ 'md' ] );
unset( $docs['docs/refraction/widget-catalog.md'], $docs['docs/refraction/widget-settings-map.md'], $docs['docs/refraction/shared-parts-coverage.md'] );
$js = rf_cat_files( $repo, 'assets/dev/js', [ 'js' ] ) + rf_cat_files( $repo, 'modules', [ 'js' ] );

Part_Controls::$uses = [];
$rows = [];

foreach ( Plugin::$instance->widgets_manager->get_widget_types() as $name => $widget ) {
	if ( in_array( $name, [ 'common', 'common-base', 'common-optimized' ], true ) ) {
		continue;
	}

	$class = new ReflectionClass( $widget );
	$file = (string) $class->getFileName();
	$file = (string) preg_replace( '#^.*?/plugins/refraction/#', '', $file );

	if ( 0 === strpos( $file, '/' ) ) {
		continue; // A test widget from outside the plugin.
	}

	$parts = explode( '/', $file );
	$group = 'modules' === $parts[0] ? 'modules/' . $parts[1] : dirname( $file );
	$controls = $widget->get_controls();
	$tabs = [];

	foreach ( $controls as $control ) {
		if ( in_array( $control['type'] ?? '', [ 'section', 'tabs', 'tab', 'heading', 'divider' ], true ) ) {
			continue;
		}

		$tab = (string) ( $control['tab'] ?? 'content' );

		if ( 'advanced' === $tab ) {
			continue; // The same on every widget (shared modules); listed once in widget-settings-map.md.
		}

		$tabs[ $tab ] = ( $tabs[ $tab ] ?? 0 ) + 1;
	}

	$template = $class->getMethod( 'content_template' );
	$own_template = ! in_array( $template->getDeclaringClass()->getShortName(), [ 'Widget_Base', 'Element_Base', 'Controls_Stack' ], true );
	$quoted = '/[\'"`]' . preg_quote( $name, '/' ) . '(\.default)?[\'"`]/';
	$handlers = [];

	foreach ( $js as $path => $source ) {
		if ( preg_match( '/[\'"`]' . preg_quote( $name, '/' ) . '\.default[\'"`]|element_ready\/' . preg_quote( $name, '/' ) . '[\'"`.]/', $source ) ) {
			$handlers[] = $path;
		}
	}

	$found_checks = [];

	foreach ( $checks as $path => $source ) {
		if ( preg_match( '/^(check|test)-/', basename( $path ) ) && preg_match( $quoted, $source ) ) {
			$found_checks[] = basename( $path );
		}
	}

	$found_docs = [];

	$doc_name = (string) preg_replace( '/^(refraction-|rfb-field-|theme-)/', '', $name ) . '.md';

	foreach ( $docs as $path => $source ) {
		if ( basename( $path ) === $doc_name || false !== strpos( $source, '`' . $name . '`' ) ) {
			$found_docs[] = basename( $path );
		}
	}

	$used = array_values( array_unique( array_map( function ( $use ) {
		return $use['source'] . ' (' . $use['prefix'] . ')';
	}, array_filter( Part_Controls::$uses, function ( $use ) use ( $name ) {
		return $use['widget'] === $name;
	} ) ) ) );

	$rows[ $group ][] = [
		'name' => $name,
		'title' => $widget->get_title(),
		'file' => $file,
		'styles' => implode( ', ', $widget->get_style_depends() ),
		'scripts' => implode( ', ', $widget->get_script_depends() ),
		'preview' => $own_template ? 'JS template' : 'server',
		'parts' => implode( ', ', $used ),
		'handlers' => implode( ', ', array_unique( $handlers ) ),
		'checks' => implode( ', ', array_slice( array_unique( $found_checks ), 0, 6 ) ) . ( count( array_unique( $found_checks ) ) > 6 ? ' …' : '' ),
		'docs' => implode( ', ', array_slice( array_unique( $found_docs ), 0, 4 ) ),
		'tabs' => implode( ' / ', array_map( function ( $tab, $n ) {
			return $tab . ' ' . $n;
		}, array_keys( $tabs ), $tabs ) ),
	];
}

ksort( $rows );
$count = array_sum( array_map( 'count', $rows ) );
$lines = [
	'# Widget catalog',
	'',
	sprintf( 'Generated by `scripts/catalog-widgets.php` from the registered widgets (%d in %d places); do not edit by hand.', $count, count( $rows ) ),
	'The facts of each widget: where its code is, what it loads, how Edit Mode draws it ("JS template": its',
	'`content_template()`, drawn in the browser at once; "server": the editor asks the server to render it), the core',
	'widgets it reuses through shared parts, the front-end handler registered for it, and the checks and docs that name',
	'it ("**none**": no check script names it yet). The written review of each family, with every Refraction addition and pitfall, is in `widget-handbook/`;',
	'every setting is in `widget-settings-map.md`; what reused parts leave out is in `shared-parts-coverage.md`.',
	'',
];

foreach ( $rows as $group => $widgets ) {
	usort( $widgets, function ( $a, $b ) {
		return strcmp( $a['title'], $b['title'] );
	} );
	$lines[] = '## ' . $group . ' (' . count( $widgets ) . ')';
	$lines[] = '';
	$lines[] = '| Widget | File | Styles / scripts | Edit Mode | Reuses (prefix) | Front-end handler | Checks | Docs | Settings (Content / Style) |';
	$lines[] = '|---|---|---|---|---|---|---|---|---|';

	foreach ( $widgets as $w ) {
		$lines[] = sprintf(
			'| %s `%s` | `%s` | %s | %s | %s | %s | %s | %s | %s |',
			str_replace( '|', '/', $w['title'] ),
			$w['name'],
			$w['file'],
			trim( $w['styles'] . ( '' !== $w['scripts'] ? ' / ' . $w['scripts'] : '' ) ) ?: '-',
			$w['preview'],
			$w['parts'] ?: '-',
			$w['handlers'] ?: '-',
			$w['checks'] ?: '**none**',
			$w['docs'] ?: '-',
			$w['tabs']
		);
	}

	$lines[] = '';
}

file_put_contents( $out, implode( "\n", $lines ) );
WP_CLI::success( sprintf( '%d widgets in %d places -> %s', $count, count( $rows ), $out ) );

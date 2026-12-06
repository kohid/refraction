<?php
// A shared part that starts without the kit's global colors and fonts (Part_Controls, `global_defaults` false) still
// offers them: every color and typography of the part keeps its globe in the panel (0.172.0). Run on a test site:
// php /tmp/rsite-dl/wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/test-part-globals.php
use Refraction\Plugin;

$pass = 0;
$fail = 0;
$t = static function ( string $name, bool $ok, string $got = '' ) use ( &$pass, &$fail ) {
	$ok ? $pass++ : $fail++;
	echo ( $ok ? 'ok    ' : 'FAIL  ' ) . $name . ( $ok ? '' : "\n      got: " . $got ) . "\n";
};

$stack = Plugin::$instance->widgets_manager->get_widget_types( 'refraction-record-actions' )->get_stack( false );
$controls = array_merge( (array) ( $stack['controls'] ?? [] ), (array) ( $stack['style_controls'] ?? [] ) );

foreach ( [ 'cbtn_background_color', 'cbtn_button_text_color', 'cbtn_typography_typography', 'cbtn_border_color' ] as $name ) {
	$control = $controls[ $name ] ?? null;
	// The editor fills a control's missing arguments from its type (global: active); an empty `global` array would
	// replace them and take the globe away.
	$global = $control['global'] ?? null;
	$t( $name . ': its globe stays (no empty "global")', null !== $control && ( null === $global || ! empty( $global['active'] ) || ( is_array( $global ) && [] !== $global && ! isset( $global['active'] ) ) ), wp_json_encode( $global ) );
	$t( $name . ': no kit default to start with', null === $control || empty( $global['default'] ), wp_json_encode( $global ) );
}

echo "\n{$pass} passed, {$fail} failed\n";

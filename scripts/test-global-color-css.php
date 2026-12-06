<?php
// The CSS a COLOR control writes when a Global color is chosen (0.172.0). Run on a test site:
// php /tmp/rsite-dl/wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/test-global-color-css.php
use Refraction\Controls_Manager;
use Refraction\Core\Files\CSS\Post;

$pass = 0;
$fail = 0;
$t = static function ( string $name, bool $ok, string $got = '' ) use ( &$pass, &$fail ) {
	$ok ? $pass++ : $fail++;
	echo ( $ok ? 'ok    ' : 'FAIL  ' ) . $name . ( $ok ? '' : "\n      got: " . $got ) . "\n";
};

$css_of = static function ( string $property, string $type = Controls_Manager::COLOR ) {
	$file = new Post( 0 );
	$control = [ 'name' => 'c', 'type' => $type, 'selectors' => [ '{{WRAPPER}} .x' => $property ] ];
	$file->add_control_rules( $control, [ 'c' => $control ], static function () {
		return '';
	}, [ '{{WRAPPER}}' ], [ '.w' ], [ 'c' => '', '__globals__' => [ 'c' => 'globals/colors?id=primary' ] ] );

	return preg_replace( '/\s+/', '', (string) $file->get_stylesheet() );
};

$css = $css_of( 'color: {{VALUE}};' );
$t( 'a plain color takes the global', false !== strpos( $css, 'color:var(--e-global-color-primary)' ), $css );

$css = $css_of( 'border-top: 1px solid {{VALUE}};' );
$t( 'a border keeps its width and style', false !== strpos( $css, 'border-top:1pxsolidvar(--e-global-color-primary)' ), $css );

$css = $css_of( 'background: {{VALUE}}; opacity: 1;' );
$t( 'other declarations stay as written', false !== strpos( $css, 'opacity:1' ) && false !== strpos( $css, 'background:var(--e-global-color-primary)' ), $css );

$css = $css_of( 'background: radial-gradient({{VALUE}} 42%, transparent 46%);' );
$t( 'a color inside a gradient', false !== strpos( $css, 'radial-gradient(var(--e-global-color-primary)42%,transparent46%)' ), $css );

echo "global-color-css: $pass passed, $fail failed\n";

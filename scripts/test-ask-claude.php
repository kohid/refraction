<?php
// Pure-logic tests for the Ask Claude module: php scripts/test-ask-claude.php
define( 'ABSPATH', __DIR__ . '/' );
$root = dirname( __DIR__ );

// Minimal stand-ins for the WordPress functions the sanitizer calls.
function wp_kses( $text, $allowed ) { return strip_tags( $text, '<' . implode( '><', array_keys( $allowed ) ) . '>' ); }
function wp_kses_post( $text ) { return strip_tags( $text, '<p><a><strong><em><ul><li><h2><h3>' ); } // like WordPress: tags go, their text stays
function sanitize_text_field( $text ) { return trim( strip_tags( $text ) ); }
function sanitize_textarea_field( $text ) { return strip_tags( $text ); }
function esc_url_raw( $url ) { return filter_var( $url, FILTER_SANITIZE_URL ); }
function wp_strip_all_tags( $text ) { return trim( strip_tags( $text ) ); }
function sanitize_key( $key ) { return preg_replace( '/[^a-z0-9_\-]/', '', strtolower( (string) $key ) ); }

require $root . '/modules/ask-claude/classes/icon-sets.php';
require $root . '/modules/dynamic-tags/classes/contact-url.php';
require $root . '/modules/dynamic-tags/classes/business-details.php';
require $root . '/modules/ask-claude/classes/layout-sanitizer.php';
require $root . '/modules/ask-claude/classes/claude-builder.php';
require $root . '/modules/ask-claude/classes/prompt-builder.php';
require $root . '/modules/ask-claude/classes/job-rules.php';

// Transients and the few helpers Editor_Login uses.
$GLOBALS['rf_transients'] = [];
function set_transient( $k, $v, $ttl ) { $GLOBALS['rf_transients'][ $k ] = $v; return true; }
function get_transient( $k ) { return $GLOBALS['rf_transients'][ $k ] ?? false; }
function delete_transient( $k ) { unset( $GLOBALS['rf_transients'][ $k ] ); return true; }
function wp_generate_password( $n = 12, $special = true ) { return substr( bin2hex( random_bytes( $n ) ), 0, $n ); }
function site_url( $path = '' ) { return 'https://site.test/' . ltrim( $path, '/' ); }
if ( ! function_exists( 'home_url' ) ) { function home_url( $path = '' ) { return 'https://site.test/' . ltrim( $path, '/' ); } }
function add_query_arg( $key, $value, $url ) { return $url . ( false === strpos( $url, '?' ) ? '?' : '&' ) . $key . '=' . rawurlencode( $value ); }
require $root . '/modules/ask-claude/classes/editor-login.php';

use Refraction\Modules\AskClaude\Classes\Layout_Sanitizer as L;
use Refraction\Modules\AskClaude\Classes\Claude_Builder as B;
use Refraction\Modules\AskClaude\Classes\Prompt_Builder as P;
use Refraction\Modules\AskClaude\Classes\Job_Rules as J;

$pass = 0; $fail = 0;
function t( $name, $ok ) { global $pass, $fail; if ( $ok ) { $pass++; } else { $fail++; echo "FAIL $name\n"; } }

$controls = [
	'container' => [
		'flex_direction' => [ 'type' => 'choose', 'options' => [ 'row' => [], 'column' => [] ] ],
		'padding' => [ 'type' => 'dimensions', 'size_units' => [ 'px', 'em', '%' ] ],
		'flex_gap' => [ 'type' => 'gaps', 'size_units' => [ 'px' ] ],
		'background_background' => [ 'type' => 'choose', 'options' => [ 'classic' => [], 'gradient' => [] ] ],
		'background_color' => [ 'type' => 'color' ],
		'background_image' => [ 'type' => 'media' ],
		'gallery' => [ 'type' => 'gallery' ],
		'section_layout' => [ 'type' => 'section' ],
	],
	'heading' => [
		'title' => [ 'type' => 'textarea' ],
		'header_size' => [ 'type' => 'select', 'options' => [ 'h1' => 'H1', 'h2' => 'H2' ] ],
		'title_color' => [ 'type' => 'color' ],
		'typography_typography' => [ 'type' => 'popover_toggle' ],
		'typography_font_size' => [ 'type' => 'slider', 'size_units' => [ 'px', 'rem' ] ],
		'link' => [ 'type' => 'url' ],
	],
	'icon-list' => [
		'icon_list' => [ 'type' => 'repeater', 'fields' => [ [ 'name' => 'text', 'type' => 'text' ], [ 'name' => 'selected_icon', 'type' => 'icons' ] ] ],
		'view' => [ 'type' => 'select', 'options' => [ 'traditional' => '', 'inline' => '' ] ],
	],
	'text-editor' => [ 'editor' => [ 'type' => 'wysiwyg' ], 'columns' => [ 'type' => 'number', 'min' => 1, 'max' => 10 ], 'drop_cap' => [ 'type' => 'switcher', 'return_value' => 'yes' ] ],
	'nested-tabs' => [ 'tabs' => [ 'type' => 'repeater', 'fields' => [ [ 'name' => 'tab_title', 'type' => 'text' ] ] ] ],
];
$spec = function ( $el, $widget ) use ( $controls ) {
	$key = 'container' === $el ? 'container' : $widget;

	return isset( $controls[ $key ] ) ? [ 'controls' => $controls[ $key ], 'nested' => in_array( $key, [ 'container', 'nested-tabs' ], true ) ] : null;
};
$images = function ( $id ) { return 7 === $id ? 'https://site.test/wp-content/uploads/hero.jpg' : ''; };
$new = function () use ( $spec, $images ) { return new L( $spec, $images, [ 'colors' => [ 'primary', 'accent' ], 'typography' => [ 'primary' ] ] ); };

$s = $new();
$out = $s->elements( [
	[ 'elType' => 'container', 'id' => 'fixed', 'settings' => [
		'flex_direction' => 'row',
		'padding' => [ 'unit' => 'px', 'top' => 80, 'right' => '20', 'bottom' => 80, 'left' => 20 ],
		'flex_gap' => 24,
		'background_background' => 'classic',
		'background_color' => '#112233',
		'background_image' => [ 'id' => 7, 'url' => 'https://evil.test/x.jpg' ],
		'section_layout' => 'x',
		'onclick' => 'alert(1)',
	], 'elements' => [
		[ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => [
			'title' => 'Calm <b>rooms</b><script>alert(1)</script>',
			'header_size' => 'h7',
			'title_color' => 'red; background:url(x)',
			'typography_typography' => 'custom',
			'typography_font_size' => [ 'unit' => 'vw', 'size' => 64 ],
			'link' => [ 'url' => 'javascript:alert(1)' ],
			'__globals__' => [ 'title_color' => 'globals/colors?id=accent', 'header_size' => 'globals/colors?id=accent', 'typography_typography' => 'globals/typography?id=nope' ],
		], 'elements' => [ [ 'elType' => 'container' ] ] ],
		[ 'elType' => 'widget', 'widgetType' => 'html', 'settings' => [ 'html' => '<script>x</script>' ] ],
		[ 'elType' => 'section', 'settings' => [] ],
	] ],
] );
$c = $out[0] ?? [];
$h = $c['elements'][0] ?? [];
t( 'a container keeps its real settings', 'row' === $c['settings']['flex_direction'] && 'classic' === $c['settings']['background_background'] && '#112233' === $c['settings']['background_color'] );
t( 'unknown settings and no-value controls are dropped', ! isset( $c['settings']['onclick'] ) && ! isset( $c['settings']['section_layout'] ) );
t( 'ids are fresh, 7 characters', 'fixed' !== $c['id'] && 7 === strlen( $c['id'] ) && $c['id'] !== $h['id'] );
t( 'top-level containers are not inner, nested ones are', false === $c['isInner'] );
t( 'dimensions are normalised', [ 'unit' => 'px', 'top' => '80', 'right' => '20', 'bottom' => '80', 'left' => '20', 'isLinked' => false ] === $c['settings']['padding'] );
t( 'a gap number becomes a linked gap', '24' === $c['settings']['flex_gap']['row'] && '24' === $c['settings']['flex_gap']['column'] && $c['settings']['flex_gap']['isLinked'] );
t( 'media must be a library image; its URL comes from the library', 7 === $c['settings']['background_image']['id'] && 'https://site.test/wp-content/uploads/hero.jpg' === $c['settings']['background_image']['url'] );
$empty = $new()->settings( [ 'background_image' => [ 'id' => '', 'url' => '', 'alt' => 'Oven' ] ], $controls['container'] );
t( 'an image left empty on purpose stays empty (not dropped, which would bring back the widget\'s placeholder picture)', [ 'id' => '', 'url' => '' ] === ( $empty['background_image'] ?? null ) );
$none = $new()->settings( [ 'background_image' => 'nonsense' ], $controls['container'] );
t( 'an image that is not an object is dropped', ! isset( $none['background_image'] ) );
$gal = $new()->settings( [ 'gallery' => [ [ 'id' => 7 ], [ 'id' => '', 'url' => '' ], [ 'id' => 99 ], 'x' ] ], $controls['container'] );
t( 'a gallery keeps only library images', 1 === count( $gal['gallery'] ) && 7 === $gal['gallery'][0]['id'] );
t( 'unknown widgets and element types are dropped and reported', 1 === count( $c['elements'] ) && in_array( 'widget "html"', $s->dropped, true ) && in_array( 'element type "section"', $s->dropped, true ) );
t( 'text keeps inline tags, loses scripts with their content', 'Calm <b>rooms</b>' === $h['settings']['title'] );
t( 'a choice outside the options is dropped', ! isset( $h['settings']['header_size'] ) );
t( 'a color that is not a color is dropped', ! isset( $h['settings']['title_color'] ) );
t( 'a slider unit outside the control units falls back to px', [ 'unit' => 'px', 'size' => 64, 'sizes' => [] ] === $h['settings']['typography_font_size'] );
t( 'javascript: links are dropped', ! isset( $h['settings']['link'] ) );
t( 'global references: only existing globals on matching controls', [ 'title_color' => 'globals/colors?id=accent' ] === $h['settings']['__globals__'] );
t( 'a plain widget gets no children', [] === $h['elements'] && 'heading' === $h['widgetType'] && ! isset( $h['isInner'] ) );

$wrapped = $new()->elements( [ [ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => [ 'title' => 'Hi' ] ] ] );
t( 'a widget at the top level is wrapped in a container', 'container' === $wrapped[0]['elType'] && 'heading' === $wrapped[0]['elements'][0]['widgetType'] );

$list = $new()->elements( [ [ 'elType' => 'container', 'elements' => [ [ 'elType' => 'widget', 'widgetType' => 'icon-list', 'settings' => [ 'icon_list' => [ [ 'text' => 'Oak floors', 'selected_icon' => [ 'value' => 'fas fa-check', 'library' => 'fa-solid' ] ], [ 'text' => 'Bad icon', 'selected_icon' => [ 'value' => 'fas fa-x" onload="x', 'library' => 'fa-solid' ] ], 'junk' ] ] ] ] ] ] );
$items = $list[0]['elements'][0]['settings']['icon_list'];
t( 'repeater items are cleaned with their own fields and get ids', 2 === count( $items ) && 'Oak floors' === $items[0]['text'] && 'fas fa-check' === $items[0]['selected_icon']['value'] && ! isset( $items[1]['selected_icon'] ) && 7 === strlen( $items[0]['_id'] ) );

$tabs = $new()->elements( [ [ 'elType' => 'container', 'elements' => [ [ 'elType' => 'widget', 'widgetType' => 'nested-tabs', 'settings' => [], 'elements' => [ [ 'elType' => 'container', 'elements' => [] ] ] ] ] ] ] );
t( 'nested widgets keep their child containers, marked inner', 1 === count( $tabs[0]['elements'][0]['elements'] ) && true === $tabs[0]['elements'][0]['elements'][0]['isInner'] );

$text = $new()->settings( [ 'editor' => '<p>Hello</p><script>bad()</script>', 'columns' => 40, 'drop_cap' => 'on' ], $controls['text-editor'] );
t( 'wysiwyg keeps markup but not scripts (nor their text), numbers are bounded, an "on" switcher becomes its own value', '<p>Hello</p>' === $text['editor'] && 10 === $text['columns'] && 'yes' === $text['drop_cap'] );
$sw = [ 'show_labels' => [ 'type' => 'switcher', 'return_value' => 'true' ], 'a' => [ 'type' => 'switcher', 'return_value' => 'true' ], 'b' => [ 'type' => 'switcher', 'return_value' => 'true' ], 'c' => [ 'type' => 'switcher', 'return_value' => 'yes' ] ];
$swv = $new()->settings( [ 'show_labels' => 'yes', 'a' => true, 'b' => 'no', 'c' => '' ], $sw );
t( 'a switcher whose value is "true" takes "yes" (or true) as on, and "no" or empty as off', 'true' === $swv['show_labels'] && 'true' === $swv['a'] && '' === $swv['b'] && '' === $swv['c'] );
t( 'an unclosed script or a style block goes too', '<p>A</p>' === L::without_code( '<p>A</p><style>p{}</style><script>x' ) );

$many = $new();
$tree = array_fill( 0, 700, [ 'elType' => 'container', 'settings' => [] ] );
t( 'at most 600 elements (a rich page fits)', L::MAX_ELEMENTS === count( $many->elements( $tree ) ) );
$deep = [ 'elType' => 'container', 'elements' => [] ];
for ( $i = 0; $i < 20; $i++ ) { $deep = [ 'elType' => 'container', 'elements' => [ $deep ] ]; }
$depth = 0; $node = $new()->elements( [ $deep ] )[0];
while ( ! empty( $node['elements'] ) ) { $node = $node['elements'][0]; $depth++; }
t( 'nesting is limited', L::MAX_DEPTH === $depth );
t( 'colors: hex, rgb(a), hsl and transparent', L::is_color( '#abc' ) && L::is_color( 'rgba(10, 20, 30, 0.5)' ) && L::is_color( 'hsl(200, 40%, 30%)' ) && L::is_color( 'transparent' ) && ! L::is_color( 'url(x)' ) && ! L::is_color( '#12345g' ) );
t( 'anchor and mail links are kept', '#contact' === $new()->value( [ 'url' => '#contact' ], [ 'type' => 'url' ] )['url'] && 'mailto:a@b.test' === $new()->value( 'mailto:a@b.test', [ 'type' => 'url' ] )['url'] );

// Sending an assistant turn back: thinking with its signature, text and tool calls; after a fallback, only earlier text.
$block = function ( array $props ) { return (object) $props; };
$echo = B::echo_content( [
	$block( [ 'type' => 'thinking', 'thinking' => '', 'signature' => 'sig1' ] ),
	$block( [ 'type' => 'text', 'text' => 'Looking up widgets.' ] ),
	$block( [ 'type' => 'tool_use', 'id' => 'tu1', 'name' => 'list_images', 'input' => [] ] ),
] );
t( 'echo: thinking (with signature), text and tool calls are sent back', 'sig1' === $echo[0]['signature'] && 'text' === $echo[1]['type'] && 'tu1' === $echo[2]['id'] && '{}' === json_encode( $echo[2]['input'] ) );
$echo = B::echo_content( [
	$block( [ 'type' => 'thinking', 'thinking' => '', 'signature' => 'old' ] ),
	$block( [ 'type' => 'text', 'text' => 'Partial.' ] ),
	$block( [ 'type' => 'tool_use', 'id' => 'old', 'name' => 'x', 'input' => [] ] ),
	$block( [ 'type' => 'fallback' ] ),
	$block( [ 'type' => 'tool_use', 'id' => 'new', 'name' => 'list_images', 'input' => [ 'search' => 'oak' ] ] ),
] );
t( 'echo: after a fallback, only text from before it, the marker dropped', 2 === count( $echo ) && 'Partial.' === $echo[0]['text'] && 'new' === $echo[1]['id'] );

t( 'api message: Anthropic\'s one line, not the JSON', 'Your credit balance is too low.' === B::api_message( [ 'type' => 'error', 'error' => [ 'type' => 'invalid_request_error', 'message' => 'Your credit balance is too low.' ] ] ) && '' === B::api_message( 'oops' ) && '' === B::api_message( null ) );

// Answers pasted from a Claude.ai chat.
$el = '{"elType":"container","settings":{},"elements":[]}';
$a = P::parse_answer( "Here is your page:\n\n```json\n{\"elements\": [$el], \"summary\": \"A hero.\"}\n```\n\nLet me know!" );
t( 'chat answer: the json block inside prose', $a && 1 === count( $a['elements'] ) && 'A hero.' === $a['summary'] );
$a = P::parse_answer( "```\n{\"x\":1}\n```\n```json\n{\"elements\": [$el, $el], \"summary\": \"\"}\n```" );
t( 'chat answer: the longest block wins', $a && 2 === count( $a['elements'] ) );
$a = P::parse_answer( "[$el]" );
t( 'chat answer: a bare list of elements', $a && 1 === count( $a['elements'] ) && '' === $a['summary'] );
$a = P::parse_answer( "Sure: $el" );
t( 'chat answer: one bare element without a fence', $a && 'container' === $a['elements'][0]['elType'] );
t( 'chat answer: cut off halfway is refused', null === P::parse_answer( "```json\n{\"elements\": [{\"elType\":\"container\",\"settings\":{" ) );
t( 'chat answer: no JSON at all', null === P::parse_answer( 'I cannot help with that.' ) && null === P::parse_answer( '' ) );
t( 'chat request: task, images note, description and the selected element', false !== strpos( P::request( 'selected', 'Shorter.', '{"id":"a"}', 'Note.' ), "exactly one element (the replacement for it), keeping what the request does not ask to change. The selected element is shown as JSON after the request. Note.\n\nREQUEST:\nShorter.\n\nCURRENT SELECTED ELEMENT:\n{\"id\":\"a\"}" ) );

// The Claude Code queue.
t( 'queue: start, result and decline from a waiting request', J::can( 'start', 'queued' ) && J::can( 'result', 'queued' ) && J::can( 'decline', 'queued' ) && 'building' === J::next( 'start' ) && 'ready' === J::next( 'result' ) );
t( 'queue: a ready or declined request is not started or declined again', ! J::can( 'start', 'ready' ) && ! J::can( 'decline', 'ready' ) && ! J::can( 'decline', 'declined' ) && ! J::can( 'result', 'declined' ) && ! J::can( 'requeue', 'queued' ) && ! J::can( 'nonsense', 'queued' ) );
t( 'queue: a ready result may be sent again, and then goes on the page once', J::can( 'result', 'ready' ) && J::can( 'applied', 'ready' ) && 'applied' === J::next( 'applied' ) && ! J::can( 'applied', 'building' ) && ! J::can( 'result', 'applied' ) && ! J::can( 'applied', 'applied' ) );
t( 'queue: a result can be resent while building', J::can( 'result', 'building' ) && J::can( 'start', 'building' ) );
t( 'queue: building for more than 30 minutes goes back to the queue', J::is_stale( 'building', 1000, 1000 + 1801 ) && ! J::is_stale( 'building', 1000, 1000 + 1700 ) && ! J::is_stale( 'queued', 1000, 99999 ) && ! J::is_stale( 'building', 0, 99999 ) );
t( 'queue: watching while the last beat is under 30 seconds old', J::watching( 100, 120 ) && ! J::watching( 100, 131 ) && ! J::watching( 0, 10 ) );

// Device copies of responsive controls (the editor makes them; they are not registered controls).
$rc = [ 'padding' => [ 'type' => 'dimensions', 'is_responsive' => true ], 'title' => [ 'type' => 'text' ] ];
t( 'responsive: padding_mobile follows the padding control', null !== L::device_copy_of( 'padding_mobile', $rc ) && null !== L::device_copy_of( 'padding_tablet', $rc ) );
t( 'responsive: no copies of a control that is not responsive, nor of unknown ones', null === L::device_copy_of( 'title_mobile', $rc ) && null === L::device_copy_of( 'nothing_mobile', $rc ) && null === L::device_copy_of( 'padding', $rc ) );
$cleaned = ( new L( function () { return null; }, function () { return ''; } ) )->settings( [ 'padding_mobile' => [ 'unit' => 'px', 'top' => '20', 'right' => '20', 'bottom' => '20', 'left' => '20' ], 'title_mobile' => 'x' ], $rc );
t( 'responsive: the copy is kept and cleaned like its control', isset( $cleaned['padding_mobile'] ) && '20' === (string) $cleaned['padding_mobile']['top'] && ! isset( $cleaned['title_mobile'] ) );

// 0.176.0: a select whose options come in groups (Dynamic Tabs' Transition) takes the grouped values.
$grouped = [ 'transition' => [ 'type' => 'select', 'groups' => [ [ 'label' => 'Slide', 'options' => [ 'fade' => 'Fade', 'slide-up' => 'Slide up' ] ], [ 'label' => 'Zoom', 'options' => [ 'zoom-in' => 'Zoom in' ] ] ] ] ];
$sg = new L( function () { return null; }, function () { return ''; } );
$g_ok = $sg->settings( [ 'transition' => 'slide-up' ], $grouped );
$g_zoom = $sg->settings( [ 'transition' => 'zoom-in' ], $grouped );
$g_bad = $sg->settings( [ 'transition' => 'spin' ], $grouped );
t( 'grouped select options: a value from any group is kept', 'slide-up' === ( $g_ok['transition'] ?? '' ) && 'zoom-in' === ( $g_zoom['transition'] ?? '' ) );
t( 'grouped select options: a value from no group is still dropped', ! isset( $g_bad['transition'] ) );
t( 'grouped select options: Claude is shown the grouped values', [ 'fade', 'slide-up', 'zoom-in' ] === L::option_keys( $grouped['transition'] ) );

// 0.177.0: a setting may show a business detail (Site Settings > Business Details) through its dynamic tag.
$dyn_controls = [ 'title' => [ 'type' => 'textarea', 'dynamic' => [ 'active' => true ] ], 'link' => [ 'type' => 'url', 'dynamic' => [ 'active' => true ] ], 'plain' => [ 'type' => 'text' ], 'size' => [ 'type' => 'select', 'options' => [ 'a' => 'A' ], 'dynamic' => [ 'active' => true ] ] ];
$sd = new L( function () { return null; }, function () { return ''; } );
$d = $sd->settings( [ 'title' => '020 7946 0321', 'link' => [ 'url' => '' ], '__dynamic__' => [
	'title' => [ 'tag' => 'business-detail', 'detail' => 'phone', 'fallback' => '020 7946 0321' ],
	'link' => [ 'tag' => 'business-link', 'detail' => 'phone' ],
	'plain' => [ 'tag' => 'business-detail', 'detail' => 'email' ],
	'size' => [ 'tag' => 'business-detail', 'detail' => 'email' ],
] ], $dyn_controls );
$tag_of = function ( $text ) { preg_match( '/name="([^"]*)" settings="([^"]*)"\]/', (string) $text, $m ); return $m ? [ $m[1], json_decode( urldecode( $m[2] ), true ) ] : null; };
$t_title = $tag_of( $d['__dynamic__']['title'] ?? '' );
$t_link = $tag_of( $d['__dynamic__']['link'] ?? '' );
t( 'dynamic: a text setting shows a business detail, with its fallback', [ 'business-detail', [ 'detail' => 'phone', 'fallback' => '020 7946 0321' ] ] === $t_title );
t( 'dynamic: a link setting gets a business link', [ 'business-link', [ 'detail' => 'phone' ] ] === $t_link );
t( 'dynamic: the tag text is the page builder\'s own shortcode', 1 === preg_match( '/^\[refraction-tag id="[a-f0-9]{7}" name="business-detail" settings="[^"]*"\]$/', $d['__dynamic__']['title'] ?? '' ) );
t( 'dynamic: not on a setting that takes no tags, nor on a choice', ! isset( $d['__dynamic__']['plain'] ) && ! isset( $d['__dynamic__']['size'] ) );
$d2 = $sd->settings( [ '__dynamic__' => [
	'title' => [ 'tag' => 'post-custom-field', 'key' => 'secret' ],
	'link' => [ 'tag' => 'business-link', 'detail' => 'hours' ],
] ], $dyn_controls );
t( 'dynamic: other tags, and a link from a field that makes none, are dropped', ! isset( $d2['__dynamic__'] ) );
$d3 = $sd->settings( [ '__dynamic__' => [ 'title' => '[refraction-tag id="1234567" name="business-detail" settings="%7B%22detail%22%3A%22area%22%7D"]' ] ], $dyn_controls );
t( 'dynamic: the shortcode form is read too', [ 'business-detail', [ 'detail' => 'area' ] ] === $tag_of( $d3['__dynamic__']['title'] ?? '' ) );
$d4 = $sd->settings( [ '__dynamic__' => [ 'title' => [ 'tag' => 'business-detail', 'detail' => 'phone', 'fallback' => '<script>x</script>Call us', 'before' => 'Tel: ' ] ] ], $dyn_controls );
t( 'dynamic: the fallback and before text are plain text', [ 'business-detail', [ 'detail' => 'phone', 'fallback' => 'Call us', 'before' => 'Tel: ' ] ] === $tag_of( $d4['__dynamic__']['title'] ?? '' ) );

// Items of nested widgets (accordion titles) are kept like repeater items.
$sx = new L( function () { return null; }, function () { return ''; } );
$shadowed = $sx->settings( [ 'shadow' => [ 'horizontal' => 0, 'vertical' => 40, 'blur' => 80, 'spread' => -20, 'color' => 'rgba(0,0,0,0.5)' ], 'bad_shadow' => [ 'blur' => 'x' ], 'divider' => 'curve', 'divider_b' => 'nope', 'unknown' => 1 ], [ 'shadow' => [ 'type' => 'box_shadow' ], 'bad_shadow' => [ 'type' => 'box_shadow' ], 'divider' => [ 'type' => 'visual_choice', 'options' => [ 'curve' => [], 'waves' => [] ] ], 'divider_b' => [ 'type' => 'visual_choice', 'options' => [ 'curve' => [] ] ] ] );
t( 'box shadows and visual choices (shape dividers) are kept', 40.0 === ( $shadowed['shadow']['vertical'] ?? null ) && 'curve' === ( $shadowed['divider'] ?? '' ) && ! isset( $shadowed['bad_shadow'] ) );
t( 'settings left out are reported for Claude: unknown names, and values that do not fit', in_array( 'unknown', $sx->ignored, true ) && in_array( 'bad_shadow (value)', $sx->ignored, true ) && [] === $sx->dropped );
$nested = ( new L( function () { return null; }, function () { return ''; } ) )->settings( [ 'items' => [ [ 'item_title' => 'Q one', 'evil' => 'x' ] ] ], [ 'items' => [ 'type' => 'nested-elements-repeater', 'fields' => [ 'item_title' => [ 'type' => 'text', 'name' => 'item_title' ] ] ] ] );
t( 'nested items: titles kept, unknown fields dropped', 'Q one' === ( $nested['items'][0]['item_title'] ?? '' ) && ! isset( $nested['items'][0]['evil'] ) );
// 0.148.0: a nested row's hidden `role` (a Pin Board's heading or footer row) is kept as a key; other hidden controls are not.
$roles = ( new L( function () { return null; }, function () { return ''; } ) )->settings( [ 'items' => [ [ 'item_title' => 'Heading', 'role' => 'heading', 'secret' => 'x' ], [ 'item_title' => 'Note', 'role' => '<b>bad</b>' ] ] ], [ 'items' => [ 'type' => 'nested-elements-repeater', 'fields' => [ 'item_title' => [ 'type' => 'text', 'name' => 'item_title' ], 'role' => [ 'type' => 'hidden', 'name' => 'role' ], 'secret' => [ 'type' => 'hidden', 'name' => 'secret' ] ] ] ] );
t( 'nested items: the hidden row role is kept as a key, other hidden controls are not', 'heading' === ( $roles['items'][0]['role'] ?? '' ) && ! isset( $roles['items'][0]['secret'] ) && 'bbadb' === ( $roles['items'][1]['role'] ?? '' ) );

// ---- 0.91.0: Refraction's own icon sets (Solar, Phosphor) are accepted when the name exists in the set
$I = 'Refraction\Modules\AskClaude\Classes\Icon_Sets';
$il = $s->settings( [ 'icon_list' => [
	[ 'text' => 'Solar', 'selected_icon' => [ 'value' => 'rf-solar rf-solar-plane', 'library' => 'solar-bold-duotone' ] ],
	[ 'text' => 'Phosphor', 'selected_icon' => [ 'value' => 'rf-ph rf-ph-airplane-landing', 'library' => 'phosphor-duotone' ] ],
	[ 'text' => 'Made up', 'selected_icon' => [ 'value' => 'rf-solar rf-solar-not-an-icon', 'library' => 'solar-bold-duotone' ] ],
	[ 'text' => 'Wrong prefix', 'selected_icon' => [ 'value' => 'rf-ph rf-ph-plane', 'library' => 'solar-bold-duotone' ] ],
	[ 'text' => 'Font Awesome', 'selected_icon' => [ 'value' => 'fas fa-phone', 'library' => 'fa-solid' ] ],
] ], $controls['icon-list'] );
$icons = array_map( function ( $row ) { return $row['selected_icon']['value'] ?? ''; }, $il['icon_list'] ?? [] );
t( 'icons: Solar and Phosphor names that exist are kept, made-up names and wrong prefixes are not, Font Awesome still works', [ 'rf-solar rf-solar-plane', 'rf-ph rf-ph-airplane-landing', '', '', 'fas fa-phone' ] === $icons );
t( 'icons: every Solar and Phosphor style is a library, with its names', 12 === count( $I::libraries() ) && count( $I::names( 'solar-linear' ) ) > 1000 && count( $I::names( 'phosphor-thin' ) ) > 1000 && [] === $I::names( 'solar-nope' ) );
$found = $I::search( 'plane landing' );
t( 'icons: search finds names with every word, as values to use', in_array( 'rf-ph rf-ph-airplane-landing', $found['phosphor'], true ) && ! in_array( 'rf-ph rf-ph-airplane', $found['phosphor'], true ) && in_array( 'rf-solar rf-solar-plane', $I::search( 'plane' )['solar'], true ) );

// Editor login links (MCP open_editor): single use, short lived, bound to one user and one post.
use Refraction\Modules\AskClaude\Classes\Editor_Login as EL;
$url = EL::issue( 5, 21 );
parse_str( (string) parse_url( $url, PHP_URL_QUERY ), $q );
$token = $q['rf_editor_login'] ?? '';
t( 'editor login: the link goes to the home address (not wp-login.php, which login-page plugins move) with a long token, and the token itself is not stored', 0 === strpos( $url, 'https://site.test/?' ) && strlen( $token ) >= 32 && false === strpos( serialize( $GLOBALS['rf_transients'] ), $token ) );
t( 'editor login: the token redeems once, for its user and post', [ 'user' => 5, 'post' => 21 ] === EL::redeem( $token ) );
t( 'editor login: a second use is refused', null === EL::redeem( $token ) );
t( 'editor login: unknown and empty tokens are refused', null === EL::redeem( 'nope' ) && null === EL::redeem( '' ) );
$old = EL::issue( 5, 21 );
parse_str( (string) parse_url( $old, PHP_URL_QUERY ), $q2 );
foreach ( $GLOBALS['rf_transients'] as $k => $v ) { $GLOBALS['rf_transients'][ $k ]['expires'] = time() - 1; }
t( 'editor login: an expired token is refused even if the transient outlived it', null === EL::redeem( $q2['rf_editor_login'] ) );

echo "ask-claude: $pass passed, $fail failed\n";
exit( $fail ? 1 : 0 );

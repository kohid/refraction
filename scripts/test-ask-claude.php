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
require $root . '/modules/ask-claude/classes/element-tree.php';
require $root . '/modules/ask-claude/classes/site-style.php';
require $root . '/modules/ask-claude/classes/mcp-protocol.php';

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
use Refraction\Modules\AskClaude\Classes\Element_Tree as T;
use Refraction\Modules\AskClaude\Classes\Mcp_Protocol as M;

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
$bare = $new()->settings( [ 'icon_list' => [ [ 'text' => 'No icon', 'selected_icon' => [ 'value' => '', 'library' => '' ] ] ] ], $controls['icon-list'] );
t( 'an icon left empty on purpose stays empty (not dropped, which would bring back the row\'s check mark)', [ 'value' => '', 'library' => '' ] === ( $bare['icon_list'][0]['selected_icon'] ?? null ) );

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

// ---- 0.216.0: a page read over MCP and saved again keeps what it had
$one = function ( array $settings, array $controls ) use ( $new, &$last ) { $last = $new(); return $last->settings( $settings, $controls ); };
t( 'kept: an element\'s own name in the Structure panel', 'Hero cards' === ( $one( [ '_title' => 'Hero <b>cards</b>' ], $controls['container'] )['_title'] ?? '' ) );
$pop = [ '_transform_translate_popover' => [ 'type' => 'popover_toggle', 'return_value' => 'transform' ] ];
t( 'kept: a popover switched on with its own value (move, rotate, scale)', 'transform' === ( $one( [ '_transform_translate_popover' => 'transform' ], $pop )['_transform_translate_popover'] ?? '' ) && 'transform' === ( $one( [ '_transform_translate_popover' => 'yes' ], $pop )['_transform_translate_popover'] ?? '' ) && ! isset( $one( [ '_transform_translate_popover' => 'other' ], $pop )['_transform_translate_popover'] ) );
$hid = [ 'address_geo' => [ 'type' => 'hidden' ], 'address_geo_for' => [ 'type' => 'hidden' ], 'pdf_ratio' => [ 'type' => 'hidden' ], 'from_element' => [ 'type' => 'hidden' ], 'place' => [ 'type' => 'hidden' ], 'rf_assets' => [ 'type' => 'hidden' ] ];
$h1 = $one( [ 'address_geo' => '57.479012, -4.225739', 'address_geo_for' => 'Inverness UK', 'pdf_ratio' => '0.7062', 'from_element' => 'a1b2c3d', 'place' => '0.1,-0.25,3', 'rf_assets' => 'x' ], $hid );
t( 'kept: the points, shapes and links the editor works out itself', '57.479012, -4.225739' === ( $h1['address_geo'] ?? '' ) && 'Inverness UK' === ( $h1['address_geo_for'] ?? '' ) && '0.7062' === ( $h1['pdf_ratio'] ?? '' ) && 'a1b2c3d' === ( $h1['from_element'] ?? '' ) && '0.1,-0.25,3' === ( $h1['place'] ?? '' ) && ! isset( $h1['rf_assets'] ) );
$h2 = $one( [ 'address_geo' => '1;} body{display:none', 'pdf_ratio' => 'url(x)' ], $hid );
t( 'hidden values that are not what they should be are left out', [] === $h2 );
t( 'kept: a link typed without https://', 'https://www.example.test/a' === ( $new()->value( [ 'url' => 'www.example.test/a' ], [ 'type' => 'url' ] )['url'] ?? '' ) && null === $new()->value( [ 'url' => 'data:text/html,x' ], [ 'type' => 'url' ] ) );
$gap = $new()->value( [ 'unit' => 'px', 'size' => 60, 'sizes' => [] ], [ 'type' => 'gaps', 'size_units' => [ 'px' ] ] );
t( 'kept: one space between items saved before it became rows and columns', '60' === $gap['row'] && '60' === $gap['column'] );
t( 'kept: "&" in a title stays "&"', 'Crown & City' === $new()->value( 'Crown & City', [ 'type' => 'text' ] ) );
$dim = $new()->value( [ 'width' => '640', 'height' => '' ], [ 'type' => 'image_dimensions' ] );
t( 'kept: a custom image size', [ 'width' => 640, 'height' => '' ] === $dim && null === $new()->value( 'x', [ 'type' => 'image_dimensions' ] ) );
t( 'kept: chosen posts, terms and authors, as ids only', [ 12, 7 ] === $new()->value( [ '12', 7, 'x', -3, 7 ], [ 'type' => 'refraction_autocomplete' ] ) && 12 === $new()->value( [ '12', 7 ], [ 'type' => 'refraction_autocomplete', 'multiple' => false ] ) );
$li = $new()->value( [ [ 'text' => 'Oak <script>x</script>', 'icon' => [ 'value' => 'fas fa-check', 'library' => 'fa-solid' ], 'evil' => 1 ], 'junk' ], [ 'type' => 'rfb_list_items' ] );
t( 'kept: the lists inside Icon List rows', [ [ 'text' => 'Oak ', 'icon' => [ 'value' => 'fas fa-check', 'library' => 'fa-solid' ] ] ] === $li );
$rep = [ 'rows' => [ 'type' => 'repeater', 'fields' => [ [ 'name' => 'text', 'type' => 'text' ] ] ] ];
$r = $one( [ 'rows' => [ [ '_id' => 'fdaada8', 'text' => 'A' ], [ '_id' => 'fdaada8', 'text' => 'B' ], [ '_id' => 'x"><i', 'text' => 'C' ] ] ], $rep )['rows'];
t( 'kept: a row\'s own id (its styles follow it), made new when repeated or not an id', 'fdaada8' === $r[0]['_id'] && 'fdaada8' !== $r[1]['_id'] && 1 === preg_match( '/^[a-f0-9]{7}$/', $r[2]['_id'] ) && [] === $last->ignored );
$one( [ 'padding' => [ 'unit' => 'px', 'top' => '' ], 'title' => '', 'size' => [ 'unit' => 'px', 'size' => '', 'sizes' => [] ], 'color' => '', 'gone' => '', 'wrong' => 'red;' ], [ 'padding' => [ 'type' => 'dimensions' ], 'title' => [ 'type' => 'text' ], 'size' => [ 'type' => 'slider' ], 'color' => [ 'type' => 'color' ], 'wrong' => [ 'type' => 'color' ] ] );
t( 'empty values are not reported as mistakes', [ 'wrong (value)' ] === $last->ignored );
$glob = $one( [ '__globals__' => [ 'title_color_mobile' => 'globals/colors?id=accent', 'title_color' => '' ] ], [ 'title_color' => [ 'type' => 'color', 'is_responsive' => true ] ] );
t( 'kept: a global color chosen for phones only', [ 'title_color_mobile' => 'globals/colors?id=accent' ] === ( $glob['__globals__'] ?? null ) );
t( 'an id sent back with its name is the id', '12' === ( $one( [ 'pick' => '12=Cards' ], [ 'pick' => [ 'type' => 'select', 'options' => [ 12 => 'Cards' ] ] ] )['pick'] ?? null ) );
$dev = [ 'dots' => [ 'type' => 'switcher', 'is_responsive' => true, 'device_args' => [ 'mobile' => [ 'type' => 'select', 'options' => [ '' => '', 'yes' => '', 'no' => '' ] ] ] ] ];
t( 'a phone copy takes the phone\'s own choices (off there only)', 'no' === ( $one( [ 'dots_mobile' => 'no' ], $dev )['dots_mobile'] ?? null ) && '' === ( $one( [ 'dots_tablet' => 'no' ], $dev )['dots_tablet'] ?? null ) );

$one( [ 'background_image' => [ 'id' => 4040 ], '__globals__' => [ 'title_color' => 'globals/colors?id=nope' ] ], [ 'background_image' => [ 'type' => 'media' ], 'title_color' => [ 'type' => 'color' ] ] );
t( 'a file or a global color this site does not have is named, not silently emptied', [ 'background_image (no such file in the library)', '__globals__.title_color (no such global)' ] === $last->ignored );
$many = new L( static function () { return null; }, static function () { return null; } );
$kept_many = $many->settings( [ 'cats' => [ '12', '99', 'x' ], 'all' => [ '12' ] ], [ 'cats' => [ 'type' => 'select2', 'multiple' => true, 'options' => [ 12 => 'Cards', 13 => 'Mugs' ] ], 'all' => [ 'type' => 'select2', 'multiple' => true, 'options' => [ 12 => 'Cards' ] ] ] );
t( 'of several choices, those that do not exist are named; the others stay (0.222.0)', [ '12' ] === $kept_many['cats'] && [ 'cats (no such choice: 99, x)' ] === $many->ignored );
t( 'a choice that is an id carries its name, a plain one does not', [ '0', '12=Cards and mugs', '3', '400', 'card' ] === L::option_words( [ 'options' => [ 0 => 'None', 12 => 'Cards | and; mugs', 3 => '3', 400 => '400 (Normal)', 'card' => 'Card' ] ] ) );
$keep = $new(); $keep->keep_ids = true;
$k = $keep->elements( [ [ 'id' => 'abc1234', 'elType' => 'container', 'elements' => [ [ 'id' => 'abc1234', 'elType' => 'container' ], [ 'id' => 'nope!', 'elType' => 'container' ] ] ] ] );
t( 'ids can be kept for a whole page (its links between elements hold), never repeated', 'abc1234' === $k[0]['id'] && 'abc1234' !== $k[0]['elements'][0]['id'] && 1 === preg_match( '/^[a-f0-9]{7}$/', $k[0]['elements'][1]['id'] ) );

$dc = $dyn_controls + [ 'photo' => [ 'type' => 'media', 'dynamic' => [ 'active' => true ] ] ];
$d5 = $sd->settings( [ '__dynamic__' => [ 'title' => [ 'tag' => 'post-title', 'before' => 'On ' ], 'link' => '[refraction-tag id="a7a871d" name="internal-url" settings="%7B%22type%22%3A%22post%22%2C%22post_id%22%3A%2216%22%7D"]', 'photo' => [ 'tag' => 'post-featured-image' ] ] ], $dc )['__dynamic__'] ?? [];
t( 'dynamic: post and site details for templates, and links to a page of the site', [ 'post-title', [ 'before' => 'On ' ] ] === $tag_of( $d5['title'] ?? '' ) && [ 'internal-url', [ 'type' => 'post', 'post_id' => '16' ] ] === $tag_of( $d5['link'] ?? '' ) && [ 'post-featured-image', [] ] === $tag_of( $d5['photo'] ?? '' ) );
$d6 = $sd->settings( [ '__dynamic__' => [ 'title' => [ 'tag' => 'shortcode', 'shortcode' => '[x]' ], 'link' => [ 'tag' => 'post-title' ], 'photo' => [ 'tag' => 'request-parameter' ] ] ], $dc );
t( 'dynamic: shortcodes, the address bar and tags of the wrong kind stay out', ! isset( $d6['__dynamic__'] ) );
$popup = $sd->settings( [ '__dynamic__' => [ 'link' => [ 'tag' => 'popup', 'popup_action' => 'open', 'popup_id' => '55', 'x y' => 1, 'arr' => [ [ 'a' ] ] ] ] ], $dc )['__dynamic__'] ?? [];
t( 'dynamic: a link may open a popup; odd settings are left out', [ 'popup', [ 'popup_action' => 'open', 'popup_id' => '55' ] ] === $tag_of( $popup['link'] ?? '' ) );

// ---- 0.216.0: changing parts of a draft
$tree = [ [ 'id' => 'aaaaaaa', 'elType' => 'container', 'isInner' => false, 'settings' => [ '_title' => 'Hero', 'gone' => 'kept as it is' ], 'elements' => [
	[ 'id' => 'bbbbbbb', 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => [ 'title' => 'Old <b>title</b>', 'title_color' => '#111111', '__globals__' => [ 'title_color' => 'globals/colors?id=accent' ] ], 'elements' => [] ],
	[ 'id' => 'ccccccc', 'elType' => 'container', 'isInner' => true, 'settings' => [], 'elements' => [] ],
] ] ];
$apply = function ( array $changes ) use ( $tree, $new, $spec ) {
	return T::apply( $tree, $changes, [
		'settings' => function ( array $el, array $settings ) use ( $new, $spec ) { return $new()->settings( $settings, $spec( $el['elType'], $el['widgetType'] ?? '' )['controls'] ); },
		'elements' => function ( array $raw, bool $top ) use ( $new ) { return $new()->elements( $raw, 0, $top ? 'root' : 'container' ); },
		'holds' => function ( array $el ) use ( $spec ) { return ! empty( $spec( $el['elType'], $el['widgetType'] ?? '' )['nested'] ); },
	] );
};
$o = T::outline( $tree );
t( 'outline: ids, kinds, names and words, without the settings', [ 'id' => 'aaaaaaa', 'type' => 'container', 'name' => 'Hero' ] === array_diff_key( $o[0], [ 'children' => 1 ] ) && [ 'id' => 'bbbbbbb', 'type' => 'heading', 'text' => 'Old title' ] === $o[0]['children'][0] );
t( 'find: an element anywhere in the page', 'heading' === T::find( $tree, 'bbbbbbb' )['widgetType'] && null === T::find( $tree, 'zzzzzzz' ) );
[ $x, $err ] = $apply( [ [ 'op' => 'set', 'element' => 'bbbbbbb', 'settings' => [ 'title_color' => '#222222', 'header_size' => 'h1' ] ] ] );
$hx = T::find( $x, 'bbbbbbb' )['settings'];
t( 'set: only the named settings change; a typed color takes over from the global one', '' === $err && 'Old <b>title</b>' === $hx['title'] && '#222222' === $hx['title_color'] && 'h1' === $hx['header_size'] && ! isset( $hx['__globals__'] ) && 'kept as it is' === $x[0]['settings']['gone'] );
[ $x, $err ] = $apply( [ [ 'op' => 'set', 'element' => 'bbbbbbb', 'settings' => [ 'title' => 'New' ], 'unset' => [ 'title_color' ] ] ] );
$hx = T::find( $x, 'bbbbbbb' )['settings'];
t( 'set: a setting can be taken back to its default', '' === $err && 'New' === $hx['title'] && ! isset( $hx['title_color'] ) && ! isset( $hx['__globals__'] ) );
[ $x, $err ] = $apply( [ [ 'op' => 'insert', 'parent' => 'ccccccc', 'elements' => [ [ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => [ 'title' => 'In' ] ] ] ], [ 'op' => 'insert', 'position' => 0, 'elements' => [ [ 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => [ 'title' => 'Top' ] ] ] ] ] );
t( 'insert: into a container, and at the top of the page (in a container of its own)', '' === $err && 'In' === T::find( $x, 'ccccccc' )['elements'][0]['settings']['title'] && 'container' === $x[0]['elType'] && 'Top' === $x[0]['elements'][0]['settings']['title'] && 'aaaaaaa' === $x[1]['id'] );
[ $x, $err ] = $apply( [ [ 'op' => 'move', 'element' => 'bbbbbbb', 'parent' => 'ccccccc' ], [ 'op' => 'replace', 'element' => 'bbbbbbb', 'with' => [ 'elType' => 'widget', 'widgetType' => 'text-editor', 'settings' => [ 'editor' => '<p>Hi</p>' ] ] ] ] );
t( 'move and replace: in order, the place and id stay', '' === $err && 1 === count( $x[0]['elements'] ) && 'text-editor' === T::find( $x, 'bbbbbbb' )['widgetType'] && 'bbbbbbb' === T::find( $x, 'ccccccc' )['elements'][0]['id'] );
[ $x, $err ] = $apply( [ [ 'op' => 'remove', 'element' => 'ccccccc' ] ] );
t( 'remove', '' === $err && null === T::find( $x, 'ccccccc' ) );
[ $x, $err ] = $apply( [ [ 'op' => 'move', 'element' => 'ccccccc', 'parent' => '' ] ] );
t( 'move: to the top level a container becomes a section', '' === $err && 'ccccccc' === $x[1]['id'] && false === $x[1]['isInner'] );
foreach ( [ 'no such element' => [ 'op' => 'set', 'element' => 'zzzzzzz', 'settings' => [ 'title' => 'x' ] ], 'a widget that holds nothing' => [ 'op' => 'insert', 'parent' => 'bbbbbbb', 'elements' => [ [ 'elType' => 'container' ] ] ], 'an element into itself' => [ 'op' => 'move', 'element' => 'aaaaaaa', 'parent' => 'ccccccc' ], 'a widget to the top' => [ 'op' => 'move', 'element' => 'bbbbbbb', 'parent' => '' ], 'an unknown change' => [ 'op' => 'explode' ], 'nothing usable' => [ 'op' => 'replace', 'element' => 'bbbbbbb', 'with' => [ 'elType' => 'widget', 'widgetType' => 'html' ] ] ] as $why => $bad ) {
	[ $x, $err ] = $apply( [ [ 'op' => 'remove', 'element' => 'ccccccc' ], $bad ] );
	t( "refused, and nothing is changed: $why", 0 === strpos( $err, 'Change 2' ) && $tree === $x );
}

// ---- 0.216.0: the current protocol beside the older ones
$meta = function ( array $more = [], $version = '2026-07-28' ) { return [ '_meta' => [ 'io.modelcontextprotocol/protocolVersion' => $version, 'io.modelcontextprotocol/clientCapabilities' => [] ] ] + $more; };
$msg = function ( $method, array $params = [] ) { return [ 'jsonrpc' => '2.0', 'id' => 1, 'method' => $method, 'params' => $params ]; };
$heads = function ( $method, $name = '', $version = '2026-07-28' ) { return [ 'version' => $version, 'method' => $method, 'name' => $name ]; };
t( 'protocol: an older client keeps its handshake', ! M::is_modern( $msg( 'initialize', [ 'protocolVersion' => '2025-06-18' ] ), '' ) && ! M::is_modern( $msg( 'tools/list' ), '2025-11-25' ) && '2025-11-25' === M::negotiate( '2025-11-25' ) && '2025-11-25' === M::negotiate( '2026-07-28' ) );
t( 'protocol: a current client is told apart by its requests', M::is_modern( $msg( 'tools/list', $meta() ), '' ) && M::is_modern( $msg( 'tools/list' ), '2026-07-28' ) && M::is_modern( $msg( 'server/discover' ), '' ) );
t( 'protocol: a complete request passes', null === M::refuse( $msg( 'tools/call', $meta( [ 'name' => 'get_site' ] ) ), $heads( 'tools/call', 'get_site' ) ) && null === M::refuse( $msg( 'tools/call', $meta( [ 'name' => 'get_site' ] ) ), $heads( 'tools/call', '=?base64?Z2V0X3NpdGU=?=' ) ) );
$codes = function ( $m, $h ) { $r = M::refuse( $m, $h ); return $r ? [ $r['status'], $r['error']['code'] ] : null; };
t( 'protocol: headers that do not match the body are refused', [ 400, -32020 ] === $codes( $msg( 'tools/call', $meta( [ 'name' => 'get_site' ] ) ), $heads( 'tools/call', 'save_draft' ) ) && [ 400, -32020 ] === $codes( $msg( 'tools/list', $meta() ), $heads( 'tools/call' ) ) && [ 400, -32020 ] === $codes( $msg( 'tools/list', $meta() ), $heads( 'tools/list', '', '' ) ) );
t( 'protocol: a missing version or capabilities is a malformed request', [ 400, -32602 ] === $codes( $msg( 'server/discover' ), $heads( 'server/discover' ) ) && [ 400, -32602 ] === $codes( $msg( 'tools/list', [ '_meta' => [ 'io.modelcontextprotocol/protocolVersion' => '2026-07-28' ] ] ), $heads( 'tools/list' ) ) );
$un = M::refuse( $msg( 'tools/list', $meta( [], '2099-01-01' ) ), $heads( 'tools/list', '', '2099-01-01' ) );
t( 'protocol: an unknown version is told which ones work', -32022 === $un['error']['code'] && '2099-01-01' === $un['error']['data']['requested'] && in_array( '2026-07-28', $un['error']['data']['supported'], true ) );
$done = M::complete( [ 'tools' => [] ], 'tools/list', [ 'name' => 'refraction' ] );
t( 'protocol: results say they are complete, who answers and how long they hold', 'complete' === $done['resultType'] && 'refraction' === $done['_meta']['io.modelcontextprotocol/serverInfo']['name'] && $done['ttlMs'] > 0 && 'private' === $done['cacheScope'] && ! isset( M::complete( [], 'tools/call', [] )['ttlMs'] ) );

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

// ---- Site_Style (0.226.0): results use the site's own colors and fonts
use Refraction\Modules\AskClaude\Classes\Site_Style as SS;
$site = [
	'colors' => [ 'primary' => '#3674B5', 'ink' => '#111827' ],
	'typography' => [ 'primary' => [ 'family' => 'Inter', 'weight' => '600' ], 'text' => [ 'family' => 'Roboto', 'weight' => '400' ] ],
	'fonts' => [ 'Inter', 'Roboto', 'Lora' ],
];
$ctl = static function ( $el, $widget ) {
	return [ 'controls' => [
		'title_color' => [ 'type' => 'color' ], 'plain_color' => [ 'type' => 'color', 'global' => [ 'active' => false ] ],
		'typography_typography' => [ 'type' => 'popover_toggle' ], 'typography_font_family' => [ 'type' => 'font' ],
		'typography_font_weight' => [ 'type' => 'select' ], 'typography_font_size' => [ 'type' => 'slider' ],
	] ];
};
$w = static function ( array $settings ) { return [ [ 'id' => 'a', 'elType' => 'container', 'settings' => [], 'elements' => [ [ 'id' => 'b', 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => $settings, 'elements' => [] ] ] ] ]; };
$run = static function ( array $settings, string $level = 'link' ) use ( $site, $ctl, $w ) { $s = new SS( $site, $level ); $e = $s->elements( $w( $settings ), $ctl ); return [ $e[0]['elements'][0]['settings'], $s->report() ]; };
[ $o, $r ] = $run( [ 'title_color' => '#3674b5' ] );
t( 'site style: a color equal to a site color becomes that site color', [ '__globals__' => [ 'title_color' => 'globals/colors?id=primary' ] ] === $o && 1 === $r['linked'] );
t( 'site style: nearly the same color too, see-through or other colors not', isset( $run( [ 'title_color' => '#3775B5' ] )[0]['__globals__'] ) && [ 'title_color' => '#3674B580' ] === $run( [ 'title_color' => '#3674B580' ] )[0] );
[ $o, $r ] = $run( [ 'title_color' => '#E11D48' ] );
t( 'site style: another color stays and is named', [ 'title_color' => '#E11D48' ] === $o && [ '#E11D48' ] === $r['other_colors'] );
t( 'site style: white, black and see-through are nobody\'s color: not named', [] === $run( [ 'title_color' => '#FFFFFF' ] )[1]['other_colors'] && [] === $run( [ 'title_color' => 'rgba(0,0,0,0.2)' ] )[1]['other_colors'] );
t( 'site style: a color that takes no site color stays', [ 'plain_color' => '#3674B5' ] === $run( [ 'plain_color' => '#3674B5' ] )[0] );
t( 'site style: a reference that is there is kept', [ 'title_color' => '', '__globals__' => [ 'title_color' => 'globals/colors?id=ink' ] ] === $run( [ 'title_color' => '', '__globals__' => [ 'title_color' => 'globals/colors?id=ink' ] ] )[0] );
t( 'site style: a font and weight that are a site font become it', [ '__globals__' => [ 'typography_typography' => 'globals/typography?id=primary' ] ] === $run( [ 'typography_typography' => 'custom', 'typography_font_family' => 'Inter', 'typography_font_weight' => '600' ] )[0] );
t( 'site style: with a size of its own it stays as it is', 'Inter' === ( $run( [ 'typography_typography' => 'custom', 'typography_font_family' => 'Inter', 'typography_font_weight' => '600', 'typography_font_size' => [ 'size' => 40, 'unit' => 'px' ] ] )[0]['typography_font_family'] ?? '' ) );
[ $o, $r ] = $run( [ 'typography_typography' => 'custom', 'typography_font_family' => 'Poppins', 'typography_font_size' => [ 'size' => 40, 'unit' => 'px' ] ] );
t( 'site style: a font the site does not have stays and is named', 'Poppins' === $o['typography_font_family'] && [ 'Poppins' ] === $r['other_fonts'] );
[ $o, $r ] = $run( [ 'typography_typography' => 'custom', 'typography_font_family' => 'Poppins', 'typography_font_size' => [ 'size' => 40, 'unit' => 'px' ] ], 'strict' );
t( 'site style, strict: that font is left out, its size stays', ! isset( $o['typography_font_family'] ) && isset( $o['typography_font_size'] ) && [ 'Poppins' ] === $r['removed_fonts'] );
t( 'site style, strict: a close color becomes the site\'s, a different one stays', isset( $run( [ 'title_color' => '#3F7CC0' ], 'strict' )[0]['__globals__'] ) && ! isset( $run( [ 'title_color' => '#3F7CC0' ] )[0]['__globals__'] ) && ! isset( $run( [ 'title_color' => '#E11D48' ], 'strict' )[0]['__globals__'] ) );
t( 'site style, off: nothing changes', [ 'title_color' => '#3674B5' ] === $run( [ 'title_color' => '#3674B5' ], 'off' )[0] );
$s = new SS( $site, 'link' );
t( 'site style: in a change of some settings a font is not turned into a site font (the element may have its own size)', 'Inter' === ( $s->settings( [ 'typography_font_family' => 'Inter', 'typography_font_weight' => '600' ], $ctl( '', '' )['controls'], true )['typography_font_family'] ?? '' ) );

// The guide: a widget people ask for by its effect needs a section to start from, not only a line of text.
require_once __DIR__ . '/../modules/ask-claude/classes/design-guide.php';
$guide = 'Refraction\Modules\AskClaude\Classes\Design_Guide';
$recipes = json_encode( $guide::recipes() );
foreach ( [ 'refraction-scroll-gallery', 'refraction-scroll-container', 'refraction-accordion-panels' ] as $type ) {
	t( "guide: a recipe uses $type", false !== strpos( $recipes, '"' . $type . '"' ) );
}
t( 'guide: it knows Scroll Container, and the row for the words', preg_match( '/refraction-scroll-container[^|]*role "middle"/', $guide::SIGNATURE ) );
t( 'guide: a recipe uses a container that grows with the scroll', false !== strpos( $recipes, '"rf_grow"' ) );
$nested = static function ( array $element ) use ( &$nested ) {
	$type = $element['widgetType'] ?? '';
	$own = count( $element['elements'] ?? [] );
	$right = 'refraction-scroll-gallery' === $type ? 1 === $own : ( in_array( $type, [ 'refraction-accordion-panels', 'refraction-scroll-container' ], true ) ? count( $element['settings']['items'] ) === $own : true );
	return $right && array_reduce( $element['elements'] ?? [], static function ( $all, $e ) use ( &$nested ) { return $all && $nested( $e ); }, true );
};
t( 'guide: those recipes hold the containers the widget needs', array_reduce( $guide::recipes(), static function ( $all, $e ) use ( $nested ) { return $all && $nested( $e ); }, true ) );
t( 'guide: it says what starts empty, what a fixed header covers and how many pictures a grid needs', preg_match( '/"gather" starts empty/', $guide::SIGNATURE ) && preg_match( '/fixed header.*edge/', $guide::SIGNATURE ) && preg_match( '/"grid"[^|]*nine/', $guide::SIGNATURE ) );

// Which of Refraction's widgets and effects fit what is being made (0.229.0).
require_once __DIR__ . '/../modules/ask-claude/classes/widget-picks.php';
$picks = 'Refraction\Modules\AskClaude\Classes\Widget_Picks';
$some = [ 'heading', 'text-editor', 'icon-box', 'content-text', 'refraction-accordion-panels', 'refraction-dynamic-container', 'refraction-scroll-gallery', 'refraction-store-grid', 'woo-products', 'refraction-animated-button', 'button' ];
t( 'picks: a kind for each thing people build', ! array_diff( [ 'page', 'form', 'event', 'dashboard', 'profile', 'store', 'header', 'footer', 'post' ], array_keys( $picks::NEEDS ) ) );
$text = $picks::text( 'page', $some, $some );
t( 'picks: only widgets that are on here are named', false !== strpos( $text, 'refraction-scroll-gallery' ) && false === strpos( $text, 'refraction-flip-book' ) );
t( 'picks: a job without a widget here is left out', ! preg_match( '/: *$/m', $text ) && false === strpos( $text, 'Prices' ) );
t( 'picks: the effects come with it, by group', false !== strpos( $text, 'rf_live' ) && false !== strpos( $text, 'rf_cursor_label' ) && false !== strpos( $text, 'rf_page_scroll' ) && false !== strpos( $text, 'rf_reveal' ) );
t( 'picks: a form is kept calm: nothing that moves the page', false === strpos( $picks::text( 'form', $some, $some ), 'rf_door' ) );
t( 'picks: what only works inside it is said so', 1 === preg_match( '/rfb-field-email[^\n]*inside/', $picks::text( 'form', $some, array_merge( $some, [ 'rfb-field-email' ] ) ) ) );
$el = static function ( $type, $settings = [] ) { return [ 'elType' => 'widget', 'widgetType' => $type, 'settings' => $settings, 'elements' => [] ]; };
$tree = static function ( array $widgets, array $settings = [] ) { return [ [ 'elType' => 'container', 'settings' => $settings, 'elements' => $widgets ] ]; };
$plain = $picks::review( $tree( [ $el( 'heading' ), $el( 'text-editor' ), $el( 'text-editor' ), $el( 'icon-box' ), $el( 'icon-box' ), $el( 'icon-box' ) ] ), [], 'page', $some );
t( 'picks: a plain page hears which of our widgets do the same job', [] === $plain['own'] && 3 === $plain['basic']['icon-box'] && false !== strpos( implode( ' ', $plain['better'] ), 'refraction-accordion-panels' ) && false !== strpos( implode( ' ', $plain['better'] ), 'content-text' ) );
t( 'picks: never one that is not here', false === strpos( json_encode( $plain ), 'refraction-flip-box' ) );
t( 'picks: and which kinds of effects it has none of', [] === $plain['effects'] && isset( $plain['effects_unused']['background'], $plain['effects_unused']['scroll'] ) );
$rich = $picks::review( $tree( [ $el( 'refraction-accordion-panels', [ 'rf_reveal' => 'fade-up' ] ), $el( 'icon-box' ) ], [ 'rf_live' => 'soft', 'rf_sticky' => '' ] ), [ 'rf_page_scroll' => 'smooth' ], 'page', $some );
t( 'picks: what is used is counted, empty settings are not', [ 'refraction-accordion-panels' ] === $rich['own'] && [ 'background', 'entrance', 'scroll' ] === $rich['effects'] );
t( 'picks: one icon box is fine', false === strpos( implode( ' ', $rich['better'] ), 'icon-box' ) );
t( 'picks: a page about the store is judged as one', 'store' === $picks::kind( 'page', [ 'refraction-store-grid', 'refraction-store-search', 'heading' ] ) && 'page' === $picks::kind( 'page', [ 'heading', 'refraction-store-grid' ] ) && 'store' === $picks::kind( 'cart', [] ) && 'form' === $picks::kind( 'rfb-form', [] ) );
t( 'picks: a part (section, popup, loop item) is not asked for more jobs', ! isset( $picks::review( $tree( [ $el( 'heading' ) ] ), [], $picks::kind( 'section', [] ), $some )['not_used'] ) );

echo "ask-claude: $pass passed, $fail failed\n";
exit( $fail ? 1 : 0 );

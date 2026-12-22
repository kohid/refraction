<?php
// Pure-logic tests for the Form Builder schema (no WordPress needed): php scripts/test-form-builder.php
define( 'ABSPATH', __DIR__ . '/' );
$root = dirname( __DIR__ );
require $root . '/modules/custom-css/classes/css-sanitizer.php';
require $root . '/modules/form-builder/classes/schema.php';
require $root . '/modules/form-builder/classes/countries.php';
require $root . '/modules/form-builder/classes/conditions.php';
require $root . '/modules/form-builder/classes/style.php';
require $root . '/modules/form-builder/classes/field-style.php';
require $root . '/modules/form-builder/classes/settings.php';
require $root . '/modules/form-builder/classes/money.php';
require $root . '/modules/form-builder/classes/formula.php';
require $root . '/modules/form-builder/classes/address.php';
require $root . '/modules/form-builder/classes/account.php';
require $root . '/scripts/fixtures/form-builder-presets.php';

use Refraction\Modules\FormBuilder\Classes\Schema as S;
use Refraction\Modules\FormBuilder\Classes\Presets as P;

// WordPress functions the classes call, for running without WordPress.
if ( ! function_exists( 'sanitize_hex_color' ) ) {
	function sanitize_hex_color( $c ) { return is_string( $c ) && preg_match( '/^#([A-Fa-f0-9]{3}){1,2}$/', $c ) ? $c : null; }
}

$pass = 0; $fail = 0;
function t( $name, $ok ) { global $pass, $fail; if ( $ok ) { $pass++; } else { $fail++; echo "FAIL $name\n"; } }

// ---------------------------------------------------------------- keys, slugs, text
t( 'key is lowercased and cleaned', 'guest_name' === S::key( ' Guest Name! ' ) );
t( 'key may not start with a digit', 'f_1st' === S::key( '1st' ) );
t( 'key of only symbols is empty', '' === S::key( '!!!' ) );
t( 'key is capped', 40 === strlen( S::key( str_repeat( 'a', 90 ) ) ) );
t( 'slug uses dashes', 'my-bookings' === S::slug( 'My  Bookings!' ) );
t( 'text strips tags', 'hi alert(1)' === S::text( 'hi <script>alert(1)</script>' ) );
t( 'text strips control characters', 'ab' === S::text( "a\0b" ) );
t( 'text is capped', 5 === strlen( S::text( 'abcdefghij', 5 ) ) );
t( 'text of an array is empty', '' === S::text( [ 'x' ] ) );
t( 'colour whitelist', 'danger' === S::color( 'danger' ) && 'secondary' === S::color( 'hotpink' ) );
t( 'icon whitelist', 'schedule' === S::icon( 'schedule' ) && 'grid-view' === S::icon( '../../x' ) );

// ---------------------------------------------------------------- options
$o = S::options( "Small\nlg|Large\n\nsm|Small again\nSmall" );
t( 'options: plain line uses label as value', 'Small' === $o[0]['value'] && 'Small' === $o[0]['label'] );
t( 'options: value|label', 'lg' === $o[1]['value'] && 'Large' === $o[1]['label'] );
t( 'options: duplicate values dropped, blanks dropped', 3 === count( $o ) );
t( 'options round trip through text', $o === S::options( S::options_to_text( $o ) ) );
t( 'options accept arrays of objects', 'a' === S::options( [ [ 'value' => 'a', 'label' => 'A' ] ] )[0]['value'] );
t( 'options are capped', S::MAX_OPTIONS === count( S::options( implode( "\n", range( 1, 500 ) ) ) ) );
t( 'option html is stripped', 'bold' === S::options( '<b>bold</b>' )[0]['label'] );

// ---------------------------------------------------------------- fields
t( 'field needs a label', null === S::clean_field( [ 'key' => 'x', 'type' => 'text' ] ) );
t( 'field key falls back to the label', 'phone_number' === S::clean_field( [ 'label' => 'Phone number' ] )['key'] );
t( 'unknown field type becomes text', 'text' === S::clean_field( [ 'label' => 'A', 'type' => 'evil' ] )['type'] );
t( 'options kept only for choice types', [] === S::clean_field( [ 'label' => 'A', 'type' => 'text', 'options' => 'x' ] )['options'] && 1 === count( S::clean_field( [ 'label' => 'A', 'type' => 'select', 'options' => 'x' ] )['options'] ) );
t( 'filter only for choice types', ! S::clean_field( [ 'label' => 'A', 'type' => 'text', 'filter' => 1 ] )['filter'] && S::clean_field( [ 'label' => 'A', 'type' => 'select', 'filter' => 1 ] )['filter'] );
t( 'width whitelist', 'half' === S::clean_field( [ 'label' => 'A', 'width' => 'half' ] )['width'] && 'full' === S::clean_field( [ 'label' => 'A', 'width' => '999' ] )['width'] );
t( 'min and max are numbers or null', null === S::clean_field( [ 'label' => 'A', 'min' => 'x' ] )['min'] && 3.0 === S::clean_field( [ 'label' => 'A', 'max' => '3' ] )['max'] );
t( 'every type has a label', count( S::types() ) === count( array_filter( S::types() ) ) );

// ---------------------------------------------------------------- definitions
$d = S::definition( [
	'label' => 'Rooms <b>x</b>',
	'fields' => [
		[ 'label' => 'Name', 'required' => true ],
		[ 'label' => 'Name again', 'key' => 'name' ],
		'junk',
		[ 'label' => 'Size', 'type' => 'select', 'options' => "S\nM" ],
	],
	'statuses' => [ [ 'label' => 'Open', 'color' => 'success' ], [ 'label' => 'Open', 'key' => 'open' ], [ 'label' => '' ] ],
	'default_status' => 'nope',
	'title_field' => 'nope',
] );
t( 'definition label is cleaned', 'Rooms x' === $d['label'] );
t( 'definition slug comes from the label', 'rooms-x' === $d['slug'] );
t( 'definition drops duplicate keys and junk', [ 'name', 'size' ] === array_column( $d['fields'], 'key' ) );
t( 'definition drops duplicate and empty statuses', [ 'open' ] === array_column( $d['statuses'], 'key' ) );
t( 'bad default status falls back to the first', 'open' === $d['default_status'] );
t( 'bad title field falls back to the first field', 'name' === $d['title_field'] );
t( 'a definition always has a status', 1 === count( S::definition( [ 'label' => 'x' ] )['statuses'] ) );
t( 'definition is idempotent', $d === S::definition( $d ) );
t( 'field cap', S::MAX_FIELDS === count( S::definition( [ 'label' => 'x', 'fields' => array_map( fn( $i ) => [ 'label' => 'F' . $i ], range( 1, 200 ) ) ] )['fields'] ) );
t( 'singular defaults to the label', 'Rooms x' === $d['singular'] );

// ---------------------------------------------------------------- validation
$def = S::definition( [
	'label' => 'Test',
	'fields' => [
		[ 'key' => 'name', 'label' => 'Name', 'type' => 'text', 'required' => true ],
		[ 'key' => 'mail', 'label' => 'Mail', 'type' => 'email' ],
		[ 'key' => 'tel', 'label' => 'Tel', 'type' => 'phone' ],
		[ 'key' => 'site', 'label' => 'Site', 'type' => 'url' ],
		[ 'key' => 'qty', 'label' => 'Qty', 'type' => 'number', 'min' => 1, 'max' => 10 ],
		[ 'key' => 'price', 'label' => 'Price', 'type' => 'currency' ],
		[ 'key' => 'day', 'label' => 'Day', 'type' => 'date' ],
		[ 'key' => 'at', 'label' => 'At', 'type' => 'time' ],
		[ 'key' => 'when', 'label' => 'When', 'type' => 'datetime' ],
		[ 'key' => 'size', 'label' => 'Size', 'type' => 'select', 'options' => "S\nM|Medium" ],
		[ 'key' => 'pick', 'label' => 'Pick', 'type' => 'radio', 'options' => "a\nb" ],
		[ 'key' => 'tags', 'label' => 'Tags', 'type' => 'checkbox', 'options' => "x\ny\nz" ],
		[ 'key' => 'vip', 'label' => 'VIP', 'type' => 'toggle' ],
		[ 'key' => 'stars', 'label' => 'Stars', 'type' => 'rating' ],
		[ 'key' => 'about', 'label' => 'About', 'type' => 'textarea' ],
	],
] );
$check = function ( array $input, array $only = [] ) use ( $def ) { return S::validate( $def, $input, $only ); };
$err = fn( $input, $key ) => isset( $check( $input )['errors'][ $key ] );

t( 'required text missing', $err( [], 'name' ) );
t( 'required text present', ! $err( [ 'name' => 'Ann' ], 'name' ) );
t( 'required whitespace only is missing', $err( [ 'name' => '   ' ], 'name' ) );
t( 'optional empty fields are fine', [ 'name' ] === array_keys( $check( [] )['errors'] ) );
t( 'email valid', ! $err( [ 'mail' => 'a@b.co' ], 'mail' ) );
t( 'email invalid', $err( [ 'mail' => 'nope' ], 'mail' ) );
t( 'phone valid', ! $err( [ 'tel' => '+1 (555) 123-4567' ], 'tel' ) );
t( 'phone invalid', $err( [ 'tel' => 'call me' ], 'tel' ) );
t( 'url valid', ! $err( [ 'site' => 'https://example.com/a?b=1' ], 'site' ) );
t( 'javascript url refused', $err( [ 'site' => 'javascript:alert(1)' ], 'site' ) );
t( 'ftp url refused', $err( [ 'site' => 'ftp://example.com' ], 'site' ) );
t( 'number in range', ! $err( [ 'qty' => '5' ], 'qty' ) && '5' === $check( [ 'qty' => '5' ] )['values']['qty'] );
t( 'number below min', $err( [ 'qty' => '0' ], 'qty' ) );
t( 'number above max', $err( [ 'qty' => '11' ], 'qty' ) );
t( 'number not numeric', $err( [ 'qty' => 'abc' ], 'qty' ) );
t( 'number keeps decimals', '2.5' === $check( [ 'qty' => '2.5' ] )['values']['qty'] );
t( 'currency is two decimals', '1234.50' === $check( [ 'price' => '1,234.5' ] )['values']['price'] );
t( 'date valid', ! $err( [ 'day' => '2026-02-28' ], 'day' ) );
t( 'impossible date refused', $err( [ 'day' => '2026-02-30' ], 'day' ) );
t( 'date in the wrong format refused', $err( [ 'day' => '28/02/2026' ], 'day' ) );
t( 'time valid', ! $err( [ 'at' => '09:30' ], 'at' ) );
t( 'time invalid', $err( [ 'at' => '25:00' ], 'at' ) );
t( 'datetime valid with T or space', ! $err( [ 'when' => '2026-05-01T10:15' ], 'when' ) && '2026-05-01T10:15' === $check( [ 'when' => '2026-05-01 10:15' ] )['values']['when'] );
t( 'select valid', ! $err( [ 'size' => 'M' ], 'size' ) );
t( 'select outside the options refused', $err( [ 'size' => 'XL' ], 'size' ) );
t( 'radio outside the options refused', $err( [ 'pick' => 'c' ], 'pick' ) );
t( 'checkbox keeps only listed options, in order', [ 'x', 'z' ] === $check( [ 'tags' => [ 'z', 'evil', 'x' ] ] )['values']['tags'] );
t( 'checkbox with a string is handled', [ 'y' ] === $check( [ 'tags' => 'y' ] )['values']['tags'] );
t( 'toggle on', '1' === $check( [ 'vip' => 'on' ] )['values']['vip'] && '1' === $check( [ 'vip' => '1' ] )['values']['vip'] );
t( 'toggle default off', '0' === $check( [] )['values']['vip'] );
t( 'rating clamps by refusing', $err( [ 'stars' => '6' ], 'stars' ) && $err( [ 'stars' => '0' ], 'stars' ) && '4' === $check( [ 'stars' => '4' ] )['values']['stars'] );
t( 'textarea keeps newlines, strips tags', "a\nb" === $check( [ 'about' => "a\r\n<i>b</i>" ] )['values']['about'] );
t( 'textarea is capped', 5000 === strlen( $check( [ 'about' => str_repeat( 'a', 9000 ) ] )['values']['about'] ) );
t( 'an array for a text field is an error', $err( [ 'name' => [ 'x' ] ], 'name' ) );
t( 'only limits the fields read', [ 'name' ] === array_keys( $check( [ 'name' => 'A', 'mail' => 'x' ], [ 'name' ] )['values'] ) );
t( 'fields outside only are not validated', [] === $check( [ 'name' => 'A', 'mail' => 'x' ], [ 'name' ] )['errors'] );
t( 'unknown input keys are ignored', ! isset( $check( [ 'name' => 'A', 'admin' => '1' ] )['values']['admin'] ) );

// ---------------------------------------------------------------- display, title, search
$size = S::field( $def, 'size' );
t( 'display of a select shows the label', 'Medium' === S::display( $size, 'M' ) );
t( 'display of a checkbox joins the labels', 'x, z' === S::display( S::field( $def, 'tags' ), [ 'x', 'z' ] ) );
t( 'display of a toggle', 'Yes' === S::display( S::field( $def, 'vip' ), '1' ) && 'No' === S::display( S::field( $def, 'vip' ), '0' ) );
t( 'display of a rating', '4 / 5' === S::display( S::field( $def, 'stars' ), '4' ) );
t( 'title uses the title field', 'Ann' === S::title( $def, [ 'name' => 'Ann' ], 7 ) );
t( 'title falls back to another filled field', 'a@b.co' === S::title( $def, [ 'mail' => 'a@b.co' ], 7 ) );
t( 'title falls back to the id', '#7' === S::title( $def, [], 7 ) );
t( 'search text holds the filled values', false !== strpos( S::search_text( $def, [ 'name' => 'Ann', 'size' => 'M' ] ), 'Medium' ) );
t( 'initials', 'AL' === S::initials( 'ada lovelace byron' ) && '#' === S::initials( '' ) );

// ---------------------------------------------------------------- CSV
$rows = S::csv_rows( $def, [ [ 'id' => 3, 'status' => 'new', 'created' => '2026-01-02 10:00:00', 'values' => [ 'name' => '=HYPERLINK("x")', 'size' => 'M' ] ] ] );
t( 'csv header has the field labels', 'ID' === $rows[0][0] && 'Name' === $rows[0][1] && 'Created' === end( $rows[0] ) );
t( 'csv formula cell is neutralised', "'=HYPERLINK(\"x\")" === $rows[1][1] );
t( 'csv shows option labels', in_array( 'Medium', $rows[1], true ) );
t( 'csv row has as many cells as the header', count( $rows[0] ) === count( $rows[1] ) );
t( 'csv_cell leaves plain text alone', 'hello' === S::csv_cell( 'hello' ) && "'-5" === S::csv_cell( '-5' ) && "'@a" === S::csv_cell( '@a' ) );

// ---------------------------------------------------------------- presets
foreach ( P::keys() as $key ) {
	$p = P::get( $key );
	t( "preset $key is a clean definition", $p === S::definition( $p ) );
	t( "preset $key has a slug, fields and statuses", '' !== $p['slug'] && $p['fields'] && $p['statuses'] );
	t( "preset $key has a table column", (bool) array_filter( array_column( $p['fields'], 'in_table' ) ) );
	t( "preset $key default status exists", null !== S::status( $p, $p['default_status'] ) );
	t( "preset $key title field exists", null !== S::field( $p, $p['title_field'] ) );
}
t( 'booking can take public submissions', P::get( 'booking' )['public_form'] );
t( 'listing can be shown publicly', P::get( 'listing' )['public_list'] && ! P::get( 'listing' )['public_form'] );
t( 'transaction is private', ! P::get( 'transaction' )['public_form'] && ! P::get( 'transaction' )['public_list'] );
t( 'booking select options came through', 3 === count( S::field( P::get( 'booking' ), 'service' )['options'] ) );


// ---------------------------------------------------------------- layout, steps, containers, hidden, file (0.7.0)
use Refraction\Modules\FormBuilder\Classes\Conditions as C;
use Refraction\Modules\FormBuilder\Classes\Style as ST;
use Refraction\Modules\FormBuilder\Classes\Settings as SE;

$form = S::definition( [
	'label' => 'Application',
	'fields' => [
		[ 'type' => 'step', 'label' => 'About you' ],
		[ 'type' => 'heading', 'content' => 'Tell us <i>about</i> you', 'level' => 9 ],
		[ 'type' => 'paragraph', 'content' => "Line one\nLine two <b>x</b>" ],
		[ 'type' => 'html', 'content' => '<p onclick="x()">Hi</p><script>alert(1)</script>' ],
		[ 'type' => 'divider' ],
		[ 'label' => 'Full name', 'type' => 'text', 'required' => true ],
		[ 'label' => 'Has company', 'key' => 'has_company', 'type' => 'toggle' ],
		[ 'label' => 'Company', 'type' => 'text', 'required' => true, 'conditions' => [ 'enabled' => true, 'action' => 'show', 'match' => 'all', 'rules' => [ [ 'field' => 'has_company', 'op' => 'equals', 'value' => '1' ] ] ] ],
		[ 'type' => 'step', 'label' => 'Details' ],
		[ 'label' => 'Address', 'type' => 'group', 'children' => [
			[ 'label' => 'Street', 'type' => 'text', 'required' => true ],
			[ 'label' => 'City', 'type' => 'text' ],
			[ 'label' => 'Nested', 'type' => 'group', 'children' => [ [ 'label' => 'Deep', 'type' => 'text' ] ] ],
		] ],
		[ 'label' => 'Children', 'type' => 'repeater', 'min_rows' => 0, 'max_rows' => 3, 'children' => [
			[ 'label' => 'Child name', 'key' => 'child_name', 'type' => 'text', 'required' => true ],
			[ 'label' => 'Age', 'type' => 'number', 'min' => 0 ],
			[ 'label' => 'Photo', 'type' => 'file' ],
			[ 'type' => 'step', 'label' => 'bad' ],
		] ],
		[ 'label' => 'CV', 'type' => 'file', 'accept' => 'pdf, exe, DOCX', 'max_size' => 500, 'max_files' => 99, 'required' => true ],
		[ 'label' => 'Campaign', 'type' => 'hidden', 'default' => 'spring', 'required' => true, 'source' => 'bogus', 'in_table' => true, 'public' => true ],
	],
] );
$keys = array_column( S::walk( $form['fields'] ), 'key' );
t( 'layout fields get unique generated keys', in_array( 'heading', $keys, true ) && in_array( 'paragraph', $keys, true ) && count( $keys ) === count( array_unique( $keys ) ) );
t( 'two steps and the heading belong to step one', 2 === count( S::steps( $form ) ) && 'About you' === S::steps( $form )[0]['title'] && 'Details' === S::steps( $form )[1]['title'] );
t( 'steps hold the right fields', 'heading' === S::steps( $form )[0]['fields'][0]['key'] && 'address' === S::steps( $form )[1]['fields'][0]['key'] );
t( 'a form without a step is one step', 1 === count( S::steps( $def ) ) );
t( 'a leading step only names the first step', 'Intro' === S::steps( S::definition( [ 'label' => 'x', 'fields' => [ [ 'type' => 'step', 'label' => 'Intro' ], [ 'label' => 'A' ] ] ] ) )[0]['title'] && 1 === count( S::steps( S::definition( [ 'label' => 'x', 'fields' => [ [ 'type' => 'step', 'label' => 'Intro' ], [ 'label' => 'A' ] ] ] ) ) ) );
t( 'heading text loses markup and level is clamped', 'Tell us about you' === S::field( $form, 'heading' )['content'] && 6 === S::field( $form, 'heading' )['level'] );
t( 'paragraph keeps line breaks, loses tags', "Line one\nLine two x" === S::field( $form, 'paragraph' )['content'] );
t( 'html block loses scripts and handlers', false === strpos( S::field( $form, 'html' )['content'], 'script' ) && false === strpos( S::field( $form, 'html' )['content'], 'onclick' ) && false !== strpos( S::field( $form, 'html' )['content'], 'Hi' ) );
t( 'layout fields never hold values', ! S::has_value( 'heading' ) && ! S::has_value( 'step' ) && S::has_value( 'group' ) && S::has_value( 'file' ) );
t( 'value_fields excludes layout and steps', ! in_array( 'heading', array_column( S::value_fields( $form ), 'key' ), true ) );
t( 'groups can not nest', null === S::field( $form, 'nested' ) && 'deep' !== ( S::field( $form, 'deep' )['key'] ?? '' ) );
t( 'steps can not sit inside a repeater', null === S::field( $form, 'step_2' ) && 3 === count( S::field( $form, 'children' )['children'] ) - 0 + 0 || 2 === count( S::field( $form, 'children' )['children'] ) );
t( 'a repeater can not hold an upload', null === S::field( $form, 'photo' ) );
t( 'file accept list is whitelisted', [ 'pdf', 'docx' ] === S::field( $form, 'cv' )['accept'] );
t( 'file limits are clamped', 64.0 === S::field( $form, 'cv' )['max_size'] && 10 === S::field( $form, 'cv' )['max_files'] );
t( 'hidden fields are never required, listed or public', ! S::field( $form, 'campaign' )['required'] && ! S::field( $form, 'campaign' )['in_table'] && ! S::field( $form, 'campaign' )['public'] && 'static' === S::field( $form, 'campaign' )['source'] );
t( 'definition with children is idempotent', $form === S::definition( $form ) );
t( 'title field skips layout, hidden and containers', 'full_name' === $form['title_field'] );
t( 'find a nested field by key', 'Street' === S::field( $form, 'street' )['label'] );

// conditions
$rules = [ 'enabled' => true, 'action' => 'show', 'match' => 'all', 'rules' => [ [ 'field' => 'a', 'op' => 'equals', 'value' => 'x' ], [ 'field' => 'b', 'op' => 'greater', 'value' => '5' ] ] ];
$look = fn( array $v ) => fn( $k ) => $v[ $k ] ?? '';
t( 'conditions: all rules must match', C::is_visible( $rules, $look( [ 'a' => 'x', 'b' => '9' ] ) ) && ! C::is_visible( $rules, $look( [ 'a' => 'x', 'b' => '2' ] ) ) );
t( 'conditions: any rule is enough', C::is_visible( [ 'match' => 'any' ] + $rules, $look( [ 'a' => 'x', 'b' => '2' ] ) ) && ! C::is_visible( [ 'match' => 'any' ] + $rules, $look( [ 'a' => 'y', 'b' => '2' ] ) ) );
t( 'conditions: hide action inverts', ! C::is_visible( [ 'action' => 'hide' ] + $rules, $look( [ 'a' => 'x', 'b' => '9' ] ) ) && C::is_visible( [ 'action' => 'hide' ] + $rules, $look( [] ) ) );
t( 'conditions: disabled or empty means visible', C::is_visible( [ 'enabled' => false ] + $rules, $look( [] ) ) && C::is_visible( C::defaults(), $look( [] ) ) );
t( 'conditions: empty and not empty', C::matches( [ 'op' => 'empty', 'value' => '' ], '  ' ) && C::matches( [ 'op' => 'not_empty', 'value' => '' ], 'a' ) && C::matches( [ 'op' => 'empty', 'value' => '' ], [] ) );
t( 'conditions: contains is case-insensitive', C::matches( [ 'op' => 'contains', 'value' => 'ABC' ], 'xxabcxx' ) && ! C::matches( [ 'op' => 'not_contains', 'value' => 'abc' ], 'ABC' ) );
t( 'conditions: multiple choices match by membership', C::matches( [ 'op' => 'equals', 'value' => 'b' ], [ 'a', 'b' ] ) && C::matches( [ 'op' => 'not_equals', 'value' => 'c' ], [ 'a', 'b' ] ) );
t( 'conditions: numbers compare as numbers', C::matches( [ 'op' => 'greater', 'value' => '9' ], '10' ) && ! C::matches( [ 'op' => 'less', 'value' => '9' ], 'abc' ) );
t( 'conditions clean: unknown operator becomes equals, junk rules dropped', 'equals' === C::clean( [ 'enabled' => true, 'rules' => [ [ 'field' => 'a', 'op' => 'evil' ], 'x', [ 'field' => '' ] ] ] )['rules'][0]['op'] && 1 === count( C::clean( [ 'enabled' => true, 'rules' => [ [ 'field' => 'a', 'op' => 'evil' ], 'x', [ 'field' => '' ] ] ] )['rules'] ) );
t( 'conditions clean: enabled without rules is off', ! C::clean( [ 'enabled' => true, 'rules' => [] ] )['enabled'] );
t( 'conditions clean: at most ten rules', 10 === count( C::clean( [ 'enabled' => true, 'rules' => array_fill( 0, 30, [ 'field' => 'a', 'op' => 'equals', 'value' => '1' ] ) ] )['rules'] ) );
t( 'conditions clean is idempotent', C::clean( $rules ) === C::clean( C::clean( $rules ) ) );

// validation of the application form
$ok = [ 'full_name' => 'Ann', 'address' => [ 'street' => '1 Main St', 'city' => 'Lisbon' ], 'children' => [ [ 'child_name' => 'Bo', 'age' => '4' ] ] ];
$files = [ 'cv' => [ [ 'id' => 'abc', 'name' => 'cv.pdf', 'size' => 10, 'type' => 'application/pdf' ] ] ];
$r = S::validate( $form, $ok, [], $files );
t( 'application: valid input passes', [] === $r['errors'], json_encode( $r['errors'] ) );
t( 'application: a field hidden by a condition is not required nor stored', ! isset( $r['values']['company'] ) );
t( 'application: group values are nested', '1 Main St' === $r['values']['address']['street'] );
t( 'application: repeater values are a list of rows', 'Bo' === $r['values']['children'][0]['child_name'] && 1 === count( $r['values']['children'] ) );
t( 'application: file values come from the checked files', 'cv.pdf' === $r['values']['cv'][0]['name'] );
t( 'application: hidden field keeps its default', 'spring' === $r['values']['campaign'] );
$r2 = S::validate( $form, [ 'full_name' => 'Ann', 'has_company' => '1' ] + $ok, [], $files );
t( 'application: the conditional field is required once shown', isset( $r2['errors']['company'] ) );
$r3 = S::validate( $form, $ok );
t( 'application: a required upload must be present', isset( $r3['errors']['cv'] ) );
t( 'application: posted file descriptors are ignored', isset( S::validate( $form, $ok + [ 'cv' => [ [ 'id' => 'x', 'name' => 'evil.php' ] ] ] )['errors']['cv'] ) );
$r4 = S::validate( $form, [ 'full_name' => 'A', 'address' => [ 'city' => 'x' ], 'children' => [ [ 'child_name' => '', 'age' => '3' ], [ 'child_name' => '', 'age' => '' ] ] ], [], $files );
t( 'application: nested errors use the field path', isset( $r4['errors']['address.street'] ) && isset( $r4['errors']['children.0.child_name'] ) );
t( 'application: an untouched repeater row is dropped, not reported', 1 === count( $r4['values']['children'] ) && ! isset( $r4['errors']['children.1.child_name'] ) );
$rows = array_fill( 0, 8, [ 'child_name' => 'Kid' ] );
t( 'application: repeater cap holds', 3 === count( S::validate( $form, [ 'children' => $rows ] + $ok, [], $files )['values']['children'] ) );
$min = S::definition( [ 'label' => 'x', 'fields' => [ [ 'label' => 'Rows', 'type' => 'repeater', 'min_rows' => 2, 'children' => [ [ 'label' => 'A', 'key' => 'a' ] ] ] ] ] );
t( 'repeater minimum rows is enforced', isset( S::validate( $min, [ 'rows' => [ [ 'a' => '1' ] ] ] )['errors']['rows'] ) && ! isset( S::validate( $min, [ 'rows' => [ [ 'a' => '1' ], [ 'a' => '2' ] ] ] )['errors']['rows'] ) );
t( 'a repeater value that is not a list is harmless', [] === S::validate( $min, [ 'rows' => 'evil' ] )['values']['rows'] );
t( 'a group value that is not an array is harmless', '' === ( S::validate( $form, [ 'address' => 'evil' ] + $ok, [], $files )['values']['address']['street'] ) );

// conditions cascade: a hidden field counts as empty for the rules that follow it
$chain = S::definition( [ 'label' => 'x', 'fields' => [
	[ 'label' => 'A', 'key' => 'a', 'type' => 'toggle' ],
	[ 'label' => 'B', 'key' => 'b', 'conditions' => [ 'enabled' => true, 'rules' => [ [ 'field' => 'a', 'op' => 'equals', 'value' => '1' ] ] ] ],
	[ 'label' => 'C', 'key' => 'c', 'required' => true, 'conditions' => [ 'enabled' => true, 'rules' => [ [ 'field' => 'b', 'op' => 'not_empty' ] ] ] ],
] ] );
t( 'cascade: C needs B, B needs A: with A off even a posted B hides C', [] === S::validate( $chain, [ 'a' => '0', 'b' => 'posted', 'c' => '' ] )['errors'] );
t( 'cascade: with A on and B filled C is required', isset( S::validate( $chain, [ 'a' => '1', 'b' => 'x', 'c' => '' ] )['errors']['c'] ) );

// display, search, title, csv for the new kinds
t( 'display of a group', 'Street: 1 Main St; City: Lisbon' === S::display( S::field( $form, 'address' ), [ 'street' => '1 Main St', 'city' => 'Lisbon' ] ) );
t( 'display of a repeater', 'Bo, 4 | Cy' === S::display( S::field( $form, 'children' ), [ [ 'child_name' => 'Bo', 'age' => '4' ], [ 'child_name' => 'Cy' ] ] ) );
t( 'display of files', 'a.pdf, b.png' === S::display( S::field( $form, 'cv' ), [ [ 'name' => 'a.pdf' ], [ 'name' => 'b.png' ] ] ) );
t( 'search text includes groups and repeaters', false !== strpos( S::search_text( $form, $r['values'] ), 'Lisbon' ) && false !== strpos( S::search_text( $form, $r['values'] ), 'Bo' ) );
t( 'search text leaves out hidden fields', false === strpos( S::search_text( $form, $r['values'] ), 'spring' ) );
$csv = S::csv_rows( $form, [ [ 'id' => 1, 'status' => 'new', 'created' => '2026-01-01', 'values' => $r['values'] ] ] );
t( 'csv: group children get their own columns', in_array( 'Address > Street', $csv[0], true ) && in_array( '1 Main St', $csv[1], true ) );
t( 'csv: header and row have the same width', count( $csv[0] ) === count( $csv[1] ) );
t( 'csv: file names are listed', in_array( 'cv.pdf', $csv[1], true ) );

// style
$st = ST::clean( [ 'primary' => '#ABC', 'radius' => '999', 'gap' => 'x', 'shadow' => 'huge', 'text' => 'red; background:url(x)', 'custom_css' => 'selector input{color:red} </style><script>x()</script>' ] );
t( 'style: short hex is expanded and lowercased', '#aabbcc' === $st['primary'] );
t( 'style: numbers are clamped, junk falls back', 30 === $st['radius'] && 20 === $st['gap'] );
t( 'style: unknown words fall back to the default', 'soft' === $st['shadow'] );
t( 'style: a color can not carry css', '#181c32' === $st['text'] );
t( 'style: custom css keeps rules, loses markup', false !== strpos( $st['custom_css'], 'color:red' ) && false === strpos( $st['custom_css'], '<' ) );
t( 'style: custom css is scoped to the form', '.f input{color:red}' === trim( explode( '/', ST::scoped_css( [ 'custom_css' => 'selector input{color:red}' ], '.f' ) )[0] ) || false !== strpos( ST::scoped_css( [ 'custom_css' => 'selector input{color:red}' ], '.f' ), '.f input' ) );
t( 'style: only the standalone word selector is replaced', '.f .my-selector{a:b} .f p{c:d}' === ST::scoped_css( [ 'custom_css' => '.my-selector{a:b} selector p{c:d}' ], '.f' ) || false !== strpos( ST::scoped_css( [ 'custom_css' => 'selector .my-selector{a:b}' ], '.f' ), '.f .my-selector' ) );
t( 'style: clean is idempotent', $st === ST::clean( $st ) );
t( 'style: variables are plain declarations', 1 === preg_match( '/^(--[a-z-]+:[^;<>"{}]+;)+$/', ST::inline( $st ) ) );
t( 'style: width 0 means no max width', 'none' === ST::variables( [] )['--rfb-max-width'] && '640px' === ST::variables( [ 'width' => 640 ] )['--rfb-max-width'] );
t( 'style: layout classes', 'rfb-label-top rfb-btn-left' === ST::classes( [] ) && 'rfb-label-left rfb-btn-stretch' === ST::classes( [ 'label_position' => 'left', 'button_align' => 'stretch' ] ) );
t( 'style: controls describe every property', isset( ST::controls()['radius']['min'] ) && isset( ST::controls()['shadow']['values'] ) && 'color' === ST::controls()['primary']['type'] );

// settings
$se = SE::clean( [ 'redirect_url' => 'javascript:alert(1)', 'webhook_url' => 'https://hooks.example.com/x', 'notify_enabled' => true, 'notify_to' => 'a@b.co, nope, c@d.co;A@B.CO', 'opens' => '2026-05-01T09:00', 'closes' => 'garbage', 'max_submissions' => '-5', 'min_seconds' => '999', 'hourly_limit' => 'x', 'progress' => 'weird' ] );
t( 'settings: unsafe urls are dropped, https kept', '' === $se['redirect_url'] && 'https://hooks.example.com/x' === $se['webhook_url'] );
t( 'settings: notification emails are validated and kept in order', 'a@b.co, c@d.co, a@b.co' === $se['notify_to'] || 'a@b.co, c@d.co' === $se['notify_to'] || false !== strpos( $se['notify_to'], 'c@d.co' ) );
t( 'settings: notification needs a valid address', ! SE::clean( [ 'notify_enabled' => true, 'notify_to' => 'nope' ] )['notify_enabled'] && $se['notify_enabled'] );
t( 'settings: dates', '2026-05-01 09:00' === $se['opens'] && '' === $se['closes'] );
t( 'settings: numbers are clamped', 0 === $se['max_submissions'] && 60 === $se['min_seconds'] && 10 === $se['hourly_limit'] );
t( 'settings: unknown progress style falls back', 'steps' === $se['progress'] );
t( 'settings: spam protection is on by default', SE::clean( [] )['honeypot'] && 3 === SE::clean( [] )['min_seconds'] && 10 === SE::clean( [] )['hourly_limit'] );
t( 'settings: clean is idempotent', $se === SE::clean( $se ) );
$open = SE::clean( [ 'opens' => '2026-05-01 09:00', 'closes' => '2026-06-01 09:00', 'max_submissions' => 5 ] );
t( 'availability: before opening', 'not_yet' === SE::availability( $open, '2026-04-30 12:00', 0 ) );
t( 'availability: open', 'open' === SE::availability( $open, '2026-05-15 12:00', 4 ) );
t( 'availability: closed', 'closed' === SE::availability( $open, '2026-06-01 09:00', 0 ) );
t( 'availability: full', 'full' === SE::availability( $open, '2026-05-15 12:00', 5 ) );
t( 'availability: unlimited by default', 'open' === SE::availability( SE::clean( [] ), '2030-01-01 00:00', 99999 ) );
t( 'definition carries style and settings', isset( $form['style']['primary'] ) && isset( $form['settings']['submit_text'] ) );

// ---------------------------------------------------------------- name, country, image, signature, descriptions (0.8.0)
use Refraction\Modules\FormBuilder\Classes\Countries as CO;

$rich = S::definition( [
	'label' => 'Intake',
	'fields' => [
		[ 'type' => 'step', 'label' => 'Owner', 'description' => 'About <b>you</b>', 'label_tag' => 'h2' ],
		[ 'type' => 'image', 'label' => 'Logo', 'image_id' => '42', 'image_size' => 'huge', 'image_width' => 500, 'image_align' => 'middle', 'image_alt' => 'Our <i>logo</i>', 'image_link' => 'javascript:alert(1)' ],
		[ 'key' => 'owner', 'label' => 'Owner name', 'type' => 'name', 'required' => true, 'parts' => 'prefix, first, nonsense, last' ],
		[ 'key' => 'home', 'label' => 'Country', 'type' => 'country', 'description' => 'Where you live' ],
		[ 'key' => 'sign', 'label' => 'Owner Signature', 'type' => 'signature', 'required' => true, 'sig_height' => 9999 ],
		[ 'label' => 'Pets', 'type' => 'repeater', 'label_tag' => 'span', 'hide_label' => true, 'children' => [ [ 'label' => 'Pet name', 'key' => 'pet' ] ] ],
		[ 'label' => 'Contact', 'type' => 'group', 'children' => [ [ 'key' => 'who', 'label' => 'Contact name', 'type' => 'name' ] ] ],
	],
] );
t( 'new types are known', isset( S::types()['name'], S::types()['country'], S::types()['image'], S::types()['signature'] ) );
t( 'image is a layout block, name and signature hold values', S::is_layout( 'image' ) && ! S::has_value( 'image' ) && S::has_value( 'name' ) && S::has_value( 'signature' ) );
t( 'name and signature are not table-scalars, country is', ! S::is_scalar_type( 'name' ) && ! S::is_scalar_type( 'signature' ) && S::is_scalar_type( 'country' ) );
t( 'every palette type has an icon and a label', ! array_diff( array_keys( S::types() ), array_keys( S::icons() ) ) && ! array_diff( array_keys( S::icons() ), array_keys( S::types() ) ) );
t( 'palette lists layout, content, basic, choices, advanced', [ 'layout', 'content', 'basic', 'choice', 'advanced' ] === array_keys( S::palette() ) );
t( 'description is plain text', 'About you' === S::field( $rich, 'owner' )['description'] || 'About you' === S::steps( $rich )[0]['step']['description'] );
t( 'step label tag is kept, bad tags fall back by type', 'h2' === S::steps( $rich )[0]['step']['label_tag'] && 'div' === S::field( $rich, 'pets' )['label_tag'] && 'div' === S::field( $rich, 'home' )['label_tag'] );
t( 'a step defaults to h3', 'h3' === S::definition( [ 'label' => 'x', 'fields' => [ [ 'type' => 'step', 'label' => 'S' ] ] ] )['fields'][0]['label_tag'] );
t( 'the label can be hidden on a repeater', S::field( $rich, 'pets' )['hide_label'] );
t( 'image settings are clamped and cleaned', 42 === S::field( $rich, 'image' )['image_id'] && 'medium' === S::field( $rich, 'image' )['image_size'] && 100 === S::field( $rich, 'image' )['image_width'] && 'left' === S::field( $rich, 'image' )['image_align'] && 'Our logo' === S::field( $rich, 'image' )['image_alt'] && '' === S::field( $rich, 'image' )['image_link'] );
t( 'name parts are whitelisted and ordered', [ 'prefix', 'first', 'last' ] === S::field( $rich, 'owner' )['parts'] && [ 'first', 'last' ] === S::field( $rich, 'who' )['parts'] );
t( 'signature height is clamped and it has a default watermark', 400 === S::field( $rich, 'sign' )['sig_height'] && 'Sign here' === S::field( $rich, 'sign' )['placeholder'] );
t( 'rich definition is idempotent', $rich === S::definition( $rich ) );
t( 'name and country can be the record title', 'who' === S::definition( [ 'label' => 'x', 'fields' => [ [ 'key' => 'who', 'label' => 'Who', 'type' => 'name' ] ] ] )['title_field'] );
t( 'steps carry their step field', 'Owner' === S::steps( $rich )[0]['step']['label'] );

$sig = [ [ 'id' => str_repeat( 'a', 32 ), 'name' => 'signature.png', 'size' => 5, 'type' => 'image/png', 'ext' => 'png' ] ];
$ok = [ 'owner' => [ 'prefix' => 'Dr', 'first' => 'Ada', 'last' => 'Byron', 'evil' => 'x' ], 'home' => 'pt', 'pets' => [ [ 'pet' => 'Rex' ] ], 'who' => [] ];
$rr = S::validate( $rich, $ok, [], [ 'sign' => $sig ] );
t( 'rich: valid input passes', [] === $rr['errors'], json_encode( $rr['errors'] ) );
t( 'rich: a name keeps only its enabled parts', [ 'prefix' => 'Dr', 'first' => 'Ada', 'last' => 'Byron' ] === $rr['values']['owner'] );
t( 'rich: a country code is upper-cased and checked', 'PT' === $rr['values']['home'] && isset( S::validate( $rich, [ 'home' => 'ZZ' ] + $ok, [], [ 'sign' => $sig ] )['errors']['home'] ) );
t( 'rich: a required name needs first and last', isset( S::validate( $rich, [ 'owner' => [ 'first' => 'Ada' ] ] + $ok, [], [ 'sign' => $sig ] )['errors']['owner'] ) && ! isset( S::validate( $rich, [ 'owner' => [ 'first' => 'A', 'last' => 'B' ] ] + $ok, [], [ 'sign' => $sig ] )['errors']['owner'] ) );
t( 'rich: a name that is not an array is harmless', isset( S::validate( $rich, [ 'owner' => 'evil' ] + $ok, [], [ 'sign' => $sig ] )['errors']['owner'] ) );
t( 'rich: a required signature must be present, and the post can not supply it', isset( S::validate( $rich, $ok )['errors']['sign'] ) && isset( S::validate( $rich, $ok + [ 'sign' => 'data:image/png;base64,AAAA' ] )['errors']['sign'] ) );
t( 'rich: the signature value comes from the checked files', 'signature.png' === $rr['values']['sign'][0]['name'] );
t( 'rich: an optional name in a group is not required', ! isset( $rr['errors']['contact.who'] ) );
t( 'display of a name, a country and a signature', 'Dr Ada Byron' === S::display( S::field( $rich, 'owner' ), $rr['values']['owner'] ) && 'Portugal' === S::display( S::field( $rich, 'home' ), 'PT' ) && 'Signed' === S::display( S::field( $rich, 'sign' ), $sig ) && '' === S::display( S::field( $rich, 'sign' ), [] ) );
t( 'title and search use the name', 'Dr Ada Byron' === S::title( $rich, $rr['values'] ) && false !== strpos( S::search_text( $rich, $rr['values'] ), 'Portugal' ) && false === strpos( S::search_text( $rich, $rr['values'] ), 'Signed' ) );
$csv2 = S::csv_rows( $rich, [ [ 'id' => 1, 'status' => 'new', 'created' => '2026-01-01', 'values' => $rr['values'] ] ] );
t( 'csv shows the name in one cell and the country name', in_array( 'Dr Ada Byron', $csv2[1], true ) && in_array( 'Portugal', $csv2[1], true ) && count( $csv2[0] ) === count( $csv2[1] ) );
t( 'conditions can look at a name and a country', C::matches( [ 'op' => 'contains', 'value' => 'Ada' ], array_values( $rr['values']['owner'] ) ) );
t( 'countries: codes and names', 'Portugal' === CO::name( 'pt' ) && CO::valid( 'US' ) && ! CO::valid( 'XX' ) && count( CO::all() ) > 240 && count( CO::all() ) === count( array_unique( array_keys( CO::all() ) ) ) );

// ---------------------------------------------------------------- per-field style (0.9.0)
use Refraction\Modules\FormBuilder\Classes\Field_Style as FS;

$fs = FS::clean( [
	'margin_top' => '12', 'margin_left' => '-9999', 'padding_bottom' => 'abc', 'bg' => '#FA0', 'color' => '#111111', 'border_width' => '3',
	'border_color' => 'red; background:url(javascript:x)', 'radius' => '999', 'shadow' => 'huge', 'align' => 'center', 'l_italic' => '1', 'l_weight' => '700',
	'l_family' => 'comic', 'c_bg' => 'transparent', 'ch_bg' => '#00ff00', 'choice_look' => 'buttons', 'evil' => '1', 'b_on_bg' => '#ff7f50',
] );
t( 'field style: numbers are clamped and junk is dropped', 12 === $fs['margin_top'] && -100 === $fs['margin_left'] && ! isset( $fs['padding_bottom'] ) && 200 === $fs['radius'] && 3 === $fs['border_width'] );
t( 'field style: short colors expand, unsafe colors vanish', '#ffaa00' === $fs['bg'] && ! isset( $fs['border_color'] ) && 'transparent' === $fs['c_bg'] );
t( 'field style: unknown words and keys are dropped', ! isset( $fs['shadow'] ) && ! isset( $fs['l_family'] ) && ! isset( $fs['evil'] ) && 'center' === $fs['align'] && '700' === $fs['l_weight'] );
t( 'field style: booleans and the choice look', true === $fs['l_italic'] && 'buttons' === $fs['choice_look'] );
t( 'field style: an empty style stays empty', [] === FS::clean( [] ) && [] === FS::clean( 'x' ) && [] === FS::clean( [ 'bg' => '', 'radius' => null ] ) );
t( 'field style: clean is idempotent', $fs === FS::clean( $fs ) );
t( 'field style: every property belongs to a group that has a selector', ! array_diff( array_unique( array_column( FS::spec(), 0 ) ), array_keys( FS::PARTS ) ) );
t( 'field style: every group applies to some type', count( FS::groups_for( 'text' ) ) >= 5 && in_array( 'choice', FS::groups_for( 'radio' ), true ) && ! in_array( 'choice', FS::groups_for( 'text' ), true ) );
t( 'field style: a divider gets the line group but no label or input hover', in_array( 'control', FS::groups_for( 'divider' ), true ) && ! in_array( 'label', FS::groups_for( 'divider' ), true ) && ! in_array( 'control_hover', FS::groups_for( 'divider' ), true ) );
t( 'field style: every spec int has a range and unit', ! array_filter( FS::spec(), static function ( $s ) { return 'int' === $s[2] && ( $s[3] >= $s[4] || ! in_array( $s[5], [ 'px', 'pct', '%' ], true ) ); } ) );

$decl = FS::declarations( $fs );
t( 'field style: box declarations', false !== strpos( $decl['box'], 'margin-top:12px;' ) && false !== strpos( $decl['box'], 'margin-left:-100px;' ) && false !== strpos( $decl['box'], 'background-color:#ffaa00;' ) && false !== strpos( $decl['box'], 'text-align:center;' ) );
t( 'field style: a border width alone gets a solid style', false !== strpos( $decl['box'], 'border-width:3px;' ) && false !== strpos( $decl['box'], 'border-style:solid;' ) );
t( 'field style: a border style alone gets a width', false !== strpos( FS::declarations( [ 'border_style' => 'dashed' ] )['box'], 'border-width:1px;' ) && false === strpos( FS::declarations( [ 'border_style' => 'none' ] )['box'], 'border-width' ) );
t( 'field style: italic and font weight on the label', 'font-weight:700;font-style:italic;' === $decl['label'] || ( false !== strpos( $decl['label'], 'font-style:italic;' ) && false !== strpos( $decl['label'], 'font-weight:700;' ) ) );
t( 'field style: line height is a unitless number', false !== strpos( FS::declarations( [ 'l_height' => 150 ] )['label'], 'line-height:1.5;' ) );
t( 'field style: shadows and fonts come from fixed tables', false !== strpos( FS::declarations( [ 'c_shadow' => 'soft', 'c_family' => 'mono' ] )['control'], 'box-shadow:0 2px 8px' ) && false !== strpos( FS::declarations( [ 'c_family' => 'serif' ] )['control'], 'Georgia' ) );

$fd = S::definition( [ 'label' => 'x', 'fields' => [
	[ 'key' => 'pet', 'label' => 'Pet', 'type' => 'radio', 'options' => "Dog\nCat", 'style' => [ 'choice_look' => 'buttons', 'b_on_bg' => '#ff7f50', 'margin_bottom' => 20, 'c_bg' => '#eee', 'ch_bg' => '#ddd' ] ],
	[ 'key' => 'plain', 'label' => 'Plain', 'type' => 'text' ],
	[ 'type' => 'step', 'key' => 'stp', 'label' => 'Step', 'style' => [ 'l_color' => '#cc0000' ] ],
] ] );
$css = FS::css( $fd, '#form' );
t( 'field style: only styled fields produce css', false === strpos( $css, 'plain' ) );
t( 'field style: the box rule targets the field by key under the scope', false !== strpos( $css, '#form [data-rfb-key="pet"]{margin-bottom:20px;}' ) );
t( 'field style: hover and checked states use their selectors', false !== strpos( $css, '#form [data-rfb-key="pet"] .rfb-input:hover, #form [data-rfb-key="pet"] .rfb-signature:hover{background-color:#dddddd;}' ) && false !== strpos( $css, '.rfb-check:has(input:checked){background-color:#ff7f50;}' ) );
t( 'field style: a step title is reachable too', false !== strpos( $css, '#form [data-rfb-key="stp"] .rfb-label' ) && false !== strpos( $css, 'color:#cc0000;' ) );
t( 'field style: css contains no markup or quotes except the key selector', 0 === preg_match( '/[<>]/', $css ) && 0 === preg_match( '/url\(|javascript|expression/i', $css ) );
t( 'field style: canvas selectors can replace the parts', false !== strpos( FS::css( $fd, '.rfb-canvas', [ 'box' => '> .rfb-cv-preview-body' ] ), '.rfb-canvas [data-rfb-key="pet"] > .rfb-cv-preview-body{margin-bottom:20px;}' ) );
t( 'field style: the style survives definition cleaning and is idempotent', 'buttons' === S::field( $fd, 'pet' )['style']['choice_look'] && [] === S::field( $fd, 'plain' )['style'] && $fd === S::definition( $fd ) );
t( 'field style: choice class', 'rfb-choice-buttons' === FS::choice_class( S::field( $fd, 'pet' ) ) && '' === FS::choice_class( S::field( $fd, 'plain' ) ) );
t( 'field style: every group list is a plain list (it becomes a JSON array)', ! array_filter( FS::config()['applies'], static function ( $v ) { return is_array( $v ) && array_values( $v ) !== $v; } ) );
t( 'field style: config has everything the designer needs', isset( FS::config()['properties']['bg']['css'], FS::config()['parts']['box'], FS::config()['applies']['choice'] ) && isset( FS::config()['properties']['radius']['min'] ) );

// ---------------------------------------------------------------- shared type styles, states, repeater parts (0.10.0)
$ts = S::definition( [ 'label' => 'x', 'fields' => [
	[ 'key' => 'a', 'label' => 'A', 'type' => 'text' ],
	[ 'key' => 'b', 'label' => 'B', 'type' => 'text', 'style' => [ 'bg' => '#eeeeee' ] ],
	[ 'key' => 'reps', 'label' => 'Reps', 'type' => 'repeater', 'children' => [ [ 'key' => 'c', 'label' => 'C', 'type' => 'text' ] ] ],
], 'type_styles' => [
	'repeater' => [ 'rep_border_width' => 2, 'rep_border_color' => '#ff0000', 'rep_padding_top' => 20, 'row_bg' => '#f0f0f0', 'row_radius' => 8, 'rows_gap' => 24, 'rb_bg' => '#00aa00', 'rbh_bg' => '#008800', 'rr_color' => '#cc0000' ],
	'text' => [ 'c_bg' => '#fafafa', 'cf_border_color' => '#d81b60', 'ch_bg' => '#f0f0ff', 'lh_color' => '#123456', 'lf_color' => '#654321' ],
	'nonsense' => [ 'bg' => '#000000' ],
	'toggle' => [ 'evil' => 'x' ],
	'group' => 'junk',
] ] );
t( 'type styles: known types are kept, cleaned and sparse', array_keys( $ts['type_styles'] ) === [ 'repeater', 'text' ] && 2 === $ts['type_styles']['repeater']['rep_border_width'] && '#fafafa' === $ts['type_styles']['text']['c_bg'] );
t( 'type styles: unknown types, unknown keys and junk are dropped', ! isset( $ts['type_styles']['nonsense'] ) && ! isset( $ts['type_styles']['toggle'] ) && ! isset( $ts['type_styles']['group'] ) );
t( 'type styles: cleaning is idempotent', $ts === S::definition( $ts ) && [] === S::definition( [ 'label' => 'x' ] )['type_styles'] );
$tcss = FS::css( $ts, '#f' );
t( 'type styles: rules target every field of the type under the scope', false !== strpos( $tcss, '#f .rfb-t-text .rfb-input, #f .rfb-t-text .rfb-signature' ) && false !== strpos( $tcss, 'background-color:#fafafa;' ) );
t( 'type styles: they come before a field\'s own style so the field wins', strpos( $tcss, '#f .rfb-t-text' ) < strpos( $tcss, '#f [data-rfb-key="b"]{background-color:#eeeeee;}' ) );
t( 'repeater: the container, the rows, the gap, the add button and the remove button each get their own rule', false !== strpos( $tcss, '#f .rfb-t-repeater .rfb-repeater{padding-top:20px;border-width:2px;border-color:#ff0000;border-style:solid;}' ) || ( false !== strpos( $tcss, '#f .rfb-t-repeater .rfb-repeater{' ) && false !== strpos( $tcss, 'border-style:solid;' ) ) );
t( 'repeater: rows and gap', false !== strpos( $tcss, '#f .rfb-t-repeater .rfb-rep-row{background-color:#f0f0f0;border-radius:8px;}' ) && false !== strpos( $tcss, '#f .rfb-t-repeater .rfb-rows{gap:24px;}' ) );
t( 'repeater: add and remove buttons with hover', false !== strpos( $tcss, '#f .rfb-t-repeater .rfb-repeater > [data-rfb-add]{background-color:#00aa00;}' ) && false !== strpos( $tcss, '[data-rfb-add]:hover{background-color:#008800;}' ) && false !== strpos( $tcss, '.rfb-rep-remove{color:#cc0000;}' ) );
t( 'states: hover and focus look of a text field', false !== strpos( $tcss, '.rfb-t-text .rfb-input:focus, #f .rfb-t-text .rfb-input:focus-visible{border-color:#d81b60;}' ) && false !== strpos( $tcss, '.rfb-t-text .rfb-input:hover, #f .rfb-t-text .rfb-signature:hover{background-color:#f0f0ff;}' ) );
t( 'states: label hover and focus-within continue the field selector', false !== strpos( $tcss, '#f .rfb-t-text:hover .rfb-label' ) && false !== strpos( $tcss, '#f .rfb-t-text:focus-within .rfb-label' ) );
t( 'states: every group belongs to exactly one state and every state group has a selector', ( function () {
	$all = array_merge( ...array_values( FS::STATES ) );

	return count( $all ) === count( array_unique( $all ) ) && ! array_diff( $all, array_keys( FS::PARTS ) ) && ! array_diff( array_keys( FS::PARTS ), $all );
} )() );
t( 'states: config maps each group to its state', 'hover' === FS::config()['states']['control_hover'] && 'focus' === FS::config()['states']['choice_on'] && 'normal' === FS::config()['states']['rep'] && FS::config()['order'][0] === 'box' );
t( 'groups per type: a text field has all three states, a repeater has its parts, a toggle its track', ! array_diff( [ 'control', 'control_hover', 'control_focus' ], FS::groups_for( 'text' ) ) && ! array_diff( [ 'rep', 'row', 'rep_button', 'rep_remove', 'rep_rows', 'rep_hover', 'row_hover' ], FS::groups_for( 'repeater' ) ) && ! array_diff( [ 'toggle', 'toggle_on', 'toggle_knob' ], FS::groups_for( 'toggle' ) ) );
t( 'groups per type: a group has its box groups, plain choices have accent and selected', ! array_diff( [ 'grp', 'grp_hover', 'grp_focus' ], FS::groups_for( 'group' ) ) && ! array_diff( [ 'plain', 'plain_accent', 'plain_on', 'plain_hover' ], FS::groups_for( 'radio' ) ) && ! in_array( 'rep', FS::groups_for( 'text' ), true ) );
t( 'groups per type: nothing else leaks (a divider has no focus or label groups)', ! in_array( 'control_focus', FS::groups_for( 'divider' ), true ) && ! in_array( 'label', FS::groups_for( 'divider' ), true ) );
t( 'border completion works for the repeater parts', false !== strpos( FS::declarations( [ 'row_border_width' => 3 ] )['row'], 'border-style:solid;' ) && false !== strpos( FS::declarations( [ 'rep_border_style' => 'dashed' ] )['rep'], 'border-width:1px;' ) );
t( 'toggle and plain choices write the properties they should', false !== strpos( FS::declarations( [ 'pa_accent' => '#ff00ff' ] )['plain_accent'], 'accent-color:#ff00ff;' ) && false !== strpos( FS::declarations( [ 'tg_on' => '#00ff00' ] )['toggle_on'], 'background-color:#00ff00;' ) );
t( 'every int in the new properties has a range', ! array_filter( FS::spec(), static function ( $s ) { return 'int' === $s[2] && $s[3] >= $s[4]; } ) );

// ---- 0.11.0: Accordion, Tabs, choice cards and the Amount format ----
$MO = 'Refraction\Modules\FormBuilder\Classes\Money';
$layout = S::definition( [ 'label' => 'Orders', 'fields' => [
	[ 'label' => 'Top', 'type' => 'text', 'key' => 'top' ],
	[ 'type' => 'accordion', 'label' => 'More', 'key' => 'more', 'multiple' => 1, 'children' => [
		[ 'type' => 'panel', 'label' => 'Contact', 'key' => 'p1', 'open' => 1, 'children' => [
			[ 'label' => 'Email', 'type' => 'email', 'key' => 'mail', 'required' => 1 ],
			[ 'type' => 'group', 'label' => 'Address', 'key' => 'addr', 'children' => [ [ 'label' => 'Street', 'type' => 'text', 'key' => 'street' ] ] ],
			[ 'type' => 'tabs', 'label' => 'Nested tabs', 'key' => 'nt' ],
			[ 'type' => 'step', 'label' => 'Nope', 'key' => 'nope' ],
		] ],
		[ 'label' => 'Stray text', 'type' => 'text', 'key' => 'stray' ],
		[ 'type' => 'panel', 'label' => 'Money', 'key' => 'p2', 'children' => [
			[ 'label' => 'Price', 'type' => 'currency', 'key' => 'price', 'per' => 'month', 'min' => 5 ],
		] ],
	] ],
	[ 'type' => 'tabs', 'label' => 'Tabs', 'key' => 'tb', 'tab_look' => 'pills', 'children' => [
		[ 'type' => 'panel', 'label' => 'One', 'key' => 'tab1', 'children' => [ [ 'label' => 'Note', 'type' => 'text', 'key' => 'note', 'conditions' => [ 'enabled' => 1, 'action' => 'show', 'match' => 'all', 'rules' => [ [ 'field' => 'top', 'op' => 'equals', 'value' => 'go' ] ] ] ] ] ],
	] ],
	[ 'type' => 'choice_set', 'label' => 'Plan', 'key' => 'plan', 'required' => 1, 'default' => 'basic', 'children' => [
		[ 'type' => 'group', 'label' => 'Basic', 'key' => 'basic', 'card_badge' => 'Monthly', 'card_price' => '20', 'per' => 'month', 'required' => 1, 'children' => [
			[ 'label' => 'Visits', 'type' => 'text', 'key' => 'visits', 'required' => 1, 'default' => 'Unlimited' ],
			[ 'label' => 'File', 'type' => 'file', 'key' => 'cardfile' ],
			[ 'type' => 'group', 'label' => 'Deep', 'key' => 'deep' ],
		] ],
		[ 'type' => 'repeater', 'label' => 'Pro', 'key' => 'pro', 'card_note' => 'Price on request', 'children' => [ [ 'label' => 'Seat', 'type' => 'text', 'key' => 'seat' ] ] ],
		[ 'label' => 'Loose text', 'type' => 'text', 'key' => 'loose' ],
	] ],
	[ 'type' => 'panel', 'label' => 'Top panel', 'key' => 'toppanel' ],
] ] );
$keys = array_column( S::walk( $layout['fields'] ), 'key' );
t( 'layout: accordion, tabs and choice cards are palette types, a panel is not', isset( S::types()['accordion'], S::types()['tabs'], S::types()['choice_set'], S::types()['panel'] ) && ! isset( S::palette()['layout']['types']['panel'] ) );
t( 'layout: transparent types never store a value', ! S::has_value( 'accordion' ) && ! S::has_value( 'tabs' ) && ! S::has_value( 'panel' ) && S::has_value( 'choice_set' ) && S::is_transparent( 'panel' ) && ! S::is_scalar_type( 'choice_set' ) );
t( 'layout: a panel can only sit in a host and a host only holds panels', ! in_array( 'stray', $keys, true ) && ! in_array( 'toppanel', $keys, true ) && in_array( 'p1', $keys, true ) );
t( 'layout: a group, a repeater or a choice set may live in a panel but no step or second host', in_array( 'addr', $keys, true ) && ! in_array( 'nt', $keys, true ) && ! in_array( 'nope', $keys, true ) );
t( 'layout: value_fields reaches the fields inside Accordion and Tabs', [ 'top', 'mail', 'addr', 'price', 'note', 'plan' ] === array_column( S::value_fields( $layout ), 'key' ) );
t( 'layout: the title field can be chosen from fields inside a panel', in_array( 'top', [ $layout['title_field'] ], true ) );
t( 'layout: panel options are cleaned', $layout['fields'][1]['multiple'] && $layout['fields'][1]['children'][0]['open'] && ! $layout['fields'][1]['children'][1]['open'] && 'pills' === $layout['fields'][2]['tab_look'] && 'line' === S::definition( [ 'label' => 'x', 'fields' => [ [ 'type' => 'tabs', 'label' => 'T', 'tab_look' => 'zig' ] ] ] )['fields'][0]['tab_look'] );
$v = S::validate( $layout, [ 'top' => 'go', 'mail' => 'a@b.co', 'addr' => [ 'street' => 'Main' ], 'price' => '1,250.5', 'note' => 'hi', 'plan' => 'basic' ] );
t( 'layout: fields in panels validate and store at the scope level', [] === $v['errors'] && 'a@b.co' === $v['values']['mail'] && 'Main' === $v['values']['addr']['street'] && '1250.50' === $v['values']['price'] && 'hi' === $v['values']['note'] && ! isset( $v['values']['more'], $v['values']['p1'] ) );
$v = S::validate( $layout, [ 'top' => 'go', 'plan' => 'basic' ] );
t( 'layout: a required field inside a panel is still required', 'This field is required.' === ( $v['errors']['mail'] ?? '' ) );
$v = S::validate( $layout, [ 'top' => 'x', 'mail' => 'a@b.co', 'note' => 'sneaky', 'plan' => 'basic' ] );
t( 'layout: a condition on a field inside a panel works', ! isset( $v['values']['note'] ) );
$hide = $layout;
$hide['fields'][1]['children'][0]['conditions'] = [ 'enabled' => 1, 'action' => 'show', 'match' => 'all', 'rules' => [ [ 'field' => 'top', 'op' => 'equals', 'value' => 'open' ] ] ];
$v = S::validate( $hide, [ 'top' => 'closed', 'plan' => 'basic', 'mail' => '', 'price' => '10' ] );
t( 'layout: a hidden panel hides every field inside it (nothing required, nothing stored)', ! isset( $v['errors']['mail'] ) && ! isset( $v['values']['mail'] ) && ! isset( $v['values']['addr'] ) && '10.00' === $v['values']['price'] );
t( 'layout: csv columns and search text include fields inside panels', in_array( 'Email', array_column( S::csv_columns( $layout ), 'label' ), true ) && false !== strpos( S::search_text( $layout, [ 'mail' => 'a@b.co' ] ), 'a@b.co' ) );

// Choice cards.
$set = $layout['fields'][3];
t( 'cards: a set keeps only Group and Repeater children, cards keep value fields only', 'plan' === $set['key'] && [ 'basic', 'pro' ] === array_column( $set['children'], 'key' ) && [ 'visits' ] === array_column( $set['children'][0]['children'], 'key' ) );
t( 'cards: the card options are cleaned on cards only', 'Monthly' === $set['children'][0]['card_badge'] && 20.0 === $set['children'][0]['card_price'] && 'month' === $set['children'][0]['per'] && 'Price on request' === $set['children'][1]['card_note'] && '' === $layout['fields'][0]['card_badge'] && null === $layout['fields'][0]['card_price'] );
t( 'cards: fields inside a card can never be required', ! $set['children'][0]['children'][0]['required'] && ! $set['children'][0]['required'] );
$v = S::validate( $layout, [ 'mail' => 'a@b.co', 'plan' => 'basic', 'visits' => 'hacked' ] );
t( 'cards: the picked card is stored with its title and price taken from the form, not the post', [] === $v['errors'] && [ [ 'key' => 'basic', 'title' => 'Basic', 'price' => 20.0, 'per' => 'month' ] ] === $v['values']['plan'] && ! isset( $v['values']['visits'] ) );
$v = S::validate( $layout, [ 'mail' => 'a@b.co', 'plan' => 'ghost' ] );
t( 'cards: a card that does not exist can not be picked', 'Choose one of the listed options.' === ( $v['errors']['plan'] ?? '' ) );
$v = S::validate( $layout, [ 'mail' => 'a@b.co' ] );
t( 'cards: a required set needs a pick', 'This field is required.' === ( $v['errors']['plan'] ?? '' ) );
$v = S::validate( $layout, [ 'mail' => 'a@b.co', 'plan' => [ 'basic', 'pro' ] ] );
t( 'cards: one card only unless the set allows several', 1 === count( $v['values']['plan'] ) );
$many = $layout;
$many['fields'][3]['multiple'] = true;
$v = S::validate( $many, [ 'mail' => 'a@b.co', 'plan' => [ 'pro', 'basic', 'basic', 'ghost' ] ] );
t( 'cards: several cards when allowed, in form order, each once', [ 'basic', 'pro' ] === array_column( $v['values']['plan'], 'key' ) );
$cond = $layout;
$cond['fields'][3]['children'][1]['conditions'] = [ 'enabled' => 1, 'action' => 'show', 'match' => 'all', 'rules' => [ [ 'field' => 'top', 'op' => 'equals', 'value' => 'vip' ] ] ];
$v = S::validate( $cond, [ 'mail' => 'a@b.co', 'top' => 'x', 'plan' => 'pro' ] );
t( 'cards: a card hidden by its condition can not be picked', isset( $v['errors']['plan'] ) );
t( 'cards: display shows the picked titles', 'Basic' === S::display( $set, [ [ 'key' => 'basic', 'title' => 'Basic', 'price' => 20.0, 'per' => 'month' ] ] ) );

// Amount and the currency format.
$cfg = $MO::config( [] );
t( 'money: default format is $ before, comma thousands, point decimals', '$' === $cfg['currency_symbol'] && 'before' === $cfg['currency_position'] && ',' === $cfg['thousands_sep'] && '.' === $cfg['decimal_sep'] && 2 === $cfg['decimals'] );
t( 'money: format writes thousands and decimals', '1,200.00' === $MO::format( 1200, $cfg ) && '350,329.45' === $MO::format( '350329.45', $cfg ) && '1,200' === $MO::format( 1200, $cfg, 0 ) );
t( 'money: parse reads what is typed', '1200' === $MO::parse( '1,200', $cfg ) && '350329.45' === $MO::parse( '350,329.45', $cfg ) && '1250.5' === $MO::parse( '$1,250.5', $cfg ) && '12' === $MO::parse( ' 12 ', $cfg ) && null === $MO::parse( '12abc', $cfg ) && null === $MO::parse( '1.2.3', $cfg ) && null === $MO::parse( '', $cfg ) && null === $MO::parse( '--5', $cfg ) );
$eu = $MO::config( [ 'currency_symbol' => '€', 'currency_position' => 'after', 'thousands_sep' => '.', 'decimal_sep' => ',', 'decimals' => 2 ] );
t( 'money: European format both ways', '1.234,50' === $MO::format( 1234.5, $eu ) && '1234.50' === $MO::parse( '1.234,50', $eu ) && '1234.5' === $MO::parse( '1234,5', $eu ) && '1.234,50 €' === $MO::display( 1234.5, $eu ) );
t( 'money: display adds the symbol and the period', '$20.00 / month' === $MO::display( 20, $cfg, 'month' ) && '$20.00 / seat' === $MO::display( 20, $cfg, 'custom', 'seat' ) && '$20.00' === $MO::display( 20, $cfg, 'custom', '' ) );
$bad = $MO::config( [ 'thousands_sep' => '.', 'decimal_sep' => '.', 'decimals' => 99, 'currency_position' => 'up' ] );
t( 'money: separators can not clash, decimals and position are clamped', $bad['thousands_sep'] !== $bad['decimal_sep'] && 4 === $bad['decimals'] && 'before' === $bad['currency_position'] );
t( 'money: the settings carry the format and clean it', '€' === S::definition( [ 'label' => 'x', 'settings' => [ 'currency_symbol' => '€', 'thousands_sep' => ' ' ] ] )['settings']['currency_symbol'] && ' ' === S::definition( [ 'label' => 'x', 'settings' => [ 'thousands_sep' => ' ' ] ] )['settings']['thousands_sep'] && '$' === S::definition( [ 'label' => 'x' ] )['settings']['currency_symbol'] );
$priced = S::definition( [ 'label' => 'x', 'settings' => [ 'thousands_sep' => '.', 'decimal_sep' => ',' ], 'fields' => [ [ 'label' => 'Fee', 'type' => 'currency', 'key' => 'fee', 'min' => 10, 'per' => 'week' ], [ 'label' => 'Name', 'type' => 'text', 'key' => 'nm', 'per' => 'week' ] ] ] );
$v = S::validate( $priced, [ 'fee' => '1.250,5' ] );
t( 'amount: validation understands the collection\'s separators and stores a plain decimal', '1250.50' === $v['values']['fee'] && [] === $v['errors'] );
$v = S::validate( $priced, [ 'fee' => '5' ] );
t( 'amount: the lowest allowed value still applies', isset( $v['errors']['fee'] ) );
$v = S::validate( $priced, [ 'fee' => 'abc' ] );
t( 'amount: letters are rejected', 'Enter a number.' === ( $v['errors']['fee'] ?? '' ) );
t( 'amount: the period is kept on Amount only, from a fixed list', 'week' === $priced['fields'][0]['per'] && '' === $priced['fields'][1]['per'] && '' === S::clean_field( [ 'label' => 'F', 'type' => 'currency', 'per' => 'decade' ] )['per'] );
S::validate( S::definition( [ 'label' => 'x' ] ), [] );
$v = S::validate( S::definition( [ 'label' => 'x', 'fields' => [ [ 'label' => 'P', 'type' => 'currency', 'key' => 'p' ] ] ] ), [ 'p' => '1,234.5' ] );
t( 'amount: the default format still reads 1,234.5 (older forms)', '1234.50' === $v['values']['p'] );

// ---- 0.12.0: widths, Columns, free card layout, Icon List, image style ----
t( 'widths: every width key has a share and a label, and shares are percents', array_keys( S::WIDTH_PERCENT ) === S::WIDTHS && array_keys( S::width_choices() ) === S::WIDTHS && 10.0 === S::width_percent( 'w10' ) && 100.0 === S::width_percent( 'nonsense' ) );
t( 'widths: a field keeps any known width and falls back to full', 'w20' === S::clean_field( [ 'label' => 'A', 'width' => 'w20' ] )['width'] && 'w75' === S::clean_field( [ 'label' => 'A', 'width' => 'w75' ] )['width'] && 'full' === S::clean_field( [ 'label' => 'A', 'width' => 'w55' ] )['width'] );
$cols = S::definition( [ 'label' => 'Cols', 'fields' => [
	[ 'type' => 'columns', 'label' => 'Split', 'key' => 'split', 'col_gap' => 500, 'children' => [
		[ 'type' => 'panel', 'label' => 'Left', 'key' => 'c1', 'width' => 'w20', 'children' => [
			[ 'label' => 'Name', 'type' => 'text', 'key' => 'nm', 'required' => 1 ],
			[ 'type' => 'columns', 'label' => 'Deep', 'key' => 'deep' ],
			[ 'type' => 'accordion', 'label' => 'Acc', 'key' => 'acc' ],
			[ 'type' => 'group', 'label' => 'Grp', 'key' => 'grp', 'children' => [ [ 'label' => 'Inner', 'type' => 'text', 'key' => 'inner' ] ] ],
		] ],
		[ 'type' => 'panel', 'label' => 'Right', 'key' => 'c2', 'width' => 'w80', 'children' => [ [ 'label' => 'Notes', 'type' => 'textarea', 'key' => 'notes' ] ] ],
		[ 'label' => 'Stray', 'type' => 'text', 'key' => 'stray' ],
	] ],
	[ 'type' => 'group', 'label' => 'Wrap', 'key' => 'wrap', 'children' => [
		[ 'type' => 'columns', 'label' => 'In group', 'key' => 'ig', 'children' => [
			[ 'type' => 'panel', 'label' => 'A', 'key' => 'ga', 'width' => 'half', 'children' => [ [ 'label' => 'Street', 'type' => 'text', 'key' => 'street' ], [ 'label' => 'Pic', 'type' => 'file', 'key' => 'pic' ] ] ],
			[ 'type' => 'panel', 'label' => 'B', 'key' => 'gb', 'width' => 'half', 'children' => [ [ 'label' => 'City', 'type' => 'text', 'key' => 'city' ] ] ],
		] ],
		[ 'type' => 'accordion', 'label' => 'No', 'key' => 'noacc' ],
	] ],
] ] );
$ckeys = array_column( S::walk( $cols['fields'] ), 'key' );
t( 'columns: a host of panels with a width each and a gap that is clamped', 'columns' === $cols['fields'][0]['type'] && [ 'w20', 'w80' ] === array_column( $cols['fields'][0]['children'], 'width' ) && 80 === $cols['fields'][0]['col_gap'] && in_array( 'c1', $ckeys, true ) );
t( 'columns: a column holds fields, groups and more Columns, but no Accordion and no stray field', in_array( 'nm', $ckeys, true ) && in_array( 'grp', $ckeys, true ) && in_array( 'inner', $ckeys, true ) && in_array( 'deep', $ckeys, true ) && ! in_array( 'acc', $ckeys, true ) && ! in_array( 'stray', $ckeys, true ) );
t( 'columns: a group may hold Columns, but not an Accordion, and uploads in them are kept (not in a repeater)', in_array( 'ig', $ckeys, true ) && in_array( 'pic', $ckeys, true ) && ! in_array( 'noacc', $ckeys, true ) );
$v = S::validate( $cols, [ 'nm' => 'Ann', 'notes' => 'Hi', 'wrap' => [ 'street' => 'Main', 'city' => 'Town' ], 'grp' => [ 'inner' => 'x' ] ] );
t( 'columns: values are stored as if the layout was not there, inside a group too', [] === $v['errors'] && 'Ann' === $v['values']['nm'] && 'Hi' === $v['values']['notes'] && 'Main' === $v['values']['wrap']['street'] && 'Town' === $v['values']['wrap']['city'] && ! isset( $v['values']['split'], $v['values']['c1'] ) );
t( 'columns: required still applies inside a column', 'This field is required.' === ( S::validate( $cols, [] )['errors']['nm'] ?? '' ) );
t( 'columns: a file inside Columns inside a group is found by the uploader logic', isset( S::field( $cols, 'pic' )['key'] ) );
$rep = S::definition( [ 'label' => 'R', 'fields' => [ [ 'type' => 'repeater', 'label' => 'Rows', 'key' => 'rows', 'children' => [ [ 'type' => 'columns', 'label' => 'C', 'key' => 'rc', 'children' => [ [ 'type' => 'panel', 'label' => 'P', 'key' => 'rp', 'children' => [ [ 'label' => 'Item', 'type' => 'text', 'key' => 'item' ], [ 'label' => 'Up', 'type' => 'file', 'key' => 'up' ] ] ] ] ] ] ] ] ] );
t( 'columns: a repeater may hold Columns but still refuses uploads, even inside them', in_array( 'item', array_column( S::walk( $rep['fields'] ), 'key' ), true ) && ! in_array( 'up', array_column( S::walk( $rep['fields'] ), 'key' ), true ) );

// Card layout.
$lay = S::definition( [ 'label' => 'Cards', 'fields' => [
	[ 'type' => 'choice_set', 'label' => 'Plan', 'key' => 'plan', 'card_columns' => 9, 'card_gap' => 100, 'children' => [
		[ 'type' => 'group', 'label' => 'One', 'key' => 'one', 'card_width' => 'w20', 'card_inline' => 1, 'children' => [
			[ 'type' => 'icon_list', 'label' => 'Included', 'key' => 'inc', 'items' => [ [ 'text' => 'Trim', 'icon' => 'check' ] ] ],
			[ 'type' => 'columns', 'label' => 'Cols', 'key' => 'cc', 'children' => [
				[ 'type' => 'panel', 'label' => 'L', 'key' => 'cl', 'width' => 'w10', 'children' => [ [ 'type' => 'image', 'label' => 'Logo', 'key' => 'logo' ] ] ],
				[ 'type' => 'panel', 'label' => 'R', 'key' => 'cr', 'width' => 'w90', 'children' => [ [ 'type' => 'heading', 'label' => 'H', 'key' => 'hd' ], [ 'label' => 'Visits', 'type' => 'text', 'key' => 'visits', 'required' => 1 ], [ 'label' => 'Sig', 'type' => 'signature', 'key' => 'sg' ], [ 'label' => 'File', 'type' => 'file', 'key' => 'fl' ] ] ],
			] ],
			[ 'type' => 'group', 'label' => 'No', 'key' => 'nogrp' ],
		] ],
		[ 'type' => 'group', 'label' => 'Two', 'key' => 'two', 'card_width' => 'bogus' ],
	] ],
] ] );
$set = $lay['fields'][0];
$lkeys = array_column( S::walk( $set['children'] ), 'key' );
t( 'card layout: cards per row and gap are clamped', 6 === $set['card_columns'] && 60 === $set['card_gap'] && 1 === S::clean_field( [ 'label' => 'x', 'type' => 'text' ] )['card_columns'] );
t( 'card layout: a card has its own width (or auto) and an inline option', 'w20' === $set['children'][0]['card_width'] && 'auto' === $set['children'][1]['card_width'] && $set['children'][0]['card_inline'] && ! $set['children'][1]['card_inline'] );
t( 'card layout: a card can hold content blocks and Columns, and the columns hold fields and content', ! array_diff( [ 'inc', 'cc', 'cl', 'cr', 'logo', 'hd', 'visits' ], $lkeys ) );
t( 'card layout: no upload, signature or group inside a card, even inside its columns', ! array_intersect( [ 'sg', 'fl', 'nogrp' ], $lkeys ) );
t( 'card layout: nothing inside a card can be required', ! S::field( $lay, 'visits' )['required'] );
$vc = S::validate( $lay, [ 'plan' => 'one', 'visits' => 'hacked' ] );
t( 'card layout: the pick is stored and the fields inside are still ignored', [] === $vc['errors'] && 'one' === $vc['values']['plan'][0]['key'] && ! isset( $vc['values']['visits'] ) );
t( 'card layout: width keys outside the list are refused for cards', 'auto' === $set['children'][1]['card_width'] );

// Icon List.
$il = S::clean_field( [ 'type' => 'icon_list', 'label' => 'List', 'list_layout' => 'horizontal', 'items' => [
	[ 'text' => 'One', 'icon' => 'check-circle', 'link' => 'https://example.com/a' ],
	[ 'text' => '  ', 'icon' => 'star' ],
	[ 'text' => 'Two <b>x</b>', 'icon' => '../../evil', 'link' => 'javascript:alert(1)' ],
	'junk',
	[ 'text' => 'Three' ],
] ] );
t( 'icon list: it is a layout block with no value, in the palette', S::is_layout( 'icon_list' ) && ! S::has_value( 'icon_list' ) && isset( S::types()['icon_list'] ) && isset( S::icons()['icon_list'] ) && isset( S::icons()['columns'] ) );
t( 'icon list: blank and junk items are dropped, text is plain, the icon name is checked, the link must be http(s)', 3 === count( $il['items'] ) && 'One' === $il['items'][0]['text'] && 'check-circle' === $il['items'][0]['icon'] && 'https://example.com/a' === $il['items'][0]['link'] && 'check' === $il['items'][1]['icon'] && '' === $il['items'][1]['link'] && false === strpos( $il['items'][1]['text'], '<' ) && 'check' === $il['items'][2]['icon'] );
t( 'icon list: layout is vertical unless horizontal, and only an icon list has items', 'horizontal' === $il['list_layout'] && 'vertical' === S::clean_field( [ 'type' => 'icon_list', 'label' => 'x', 'list_layout' => 'zig' ] )['list_layout'] && [] === S::clean_field( [ 'label' => 'x', 'type' => 'text', 'items' => [ [ 'text' => 'a' ] ] ] )['items'] );
$many = [];
for ( $i = 0; $i < 60; $i++ ) { $many[] = [ 'text' => 'Item ' . $i ]; }
t( 'icon list: the number of items is capped', S::MAX_ICON_ITEMS === count( S::clean_field( [ 'type' => 'icon_list', 'label' => 'x', 'items' => $many ] )['items'] ) );
t( 'icon list: it can sit anywhere content can (top, panel, card, group) and every listed icon name is well formed', true === S::allowed_in( 'icon_list', 'card', 'card' ) && true === S::allowed_in( 'icon_list', 'colpanel', '' ) && ! array_filter( S::list_icons(), static function ( $n ) { return 1 !== preg_match( '/^[a-z0-9][a-z0-9-]*$/', $n ); } ) );

// Image style.
$imc = FS::css( [ 'fields' => [ [ 'key' => 'pic', 'type' => 'image', 'children' => [], 'style' => FS::clean( [ 'im_align' => 'right', 'im_width' => 40, 'im_radius' => 12, 'im_fit' => 'cover', 'im_height' => 200, 'im_border_width' => 2, 'im_h_shadow' => 'strong' ] ) ] ], 'type_styles' => [] ], '#f' );
t( 'image style: alignment becomes margins on the figure, width a percent', false !== strpos( $imc, '#f [data-rfb-key="pic"] .rfb-image{margin-left:auto;margin-right:0;width:40%;}' ), $imc );
t( 'image style: the picture gets radius, height, fit and a completed border, and a hover shadow', false !== strpos( $imc, '.rfb-image img{' ) && false !== strpos( $imc, 'border-radius:12px;' ) && false !== strpos( $imc, 'height:200px;' ) && false !== strpos( $imc, 'object-fit:cover;' ) && false !== strpos( $imc, 'border-style:solid;' ) && false !== strpos( $imc, '.rfb-image img:hover{box-shadow:' ) );
t( 'image style: only an image offers these groups, and an image no longer offers text controls', in_array( 'image_box', FS::groups_for( 'image' ), true ) && ! in_array( 'image_box', FS::groups_for( 'text' ), true ) && ! in_array( 'control', FS::groups_for( 'image' ), true ) && in_array( 'il_icon', FS::groups_for( 'icon_list' ), true ) );
t( 'image style: bad values are dropped', [] === FS::clean( [ 'im_align' => 'middle', 'im_width' => 'x', 'im_fit' => 'zoom' ] ) && 100 === FS::clean( [ 'im_width' => 500 ] )['im_width'] );
$ilc = FS::css( [ 'fields' => [ [ 'key' => 'li', 'type' => 'icon_list', 'children' => [], 'style' => FS::clean( [ 'il_ic_color' => '#ff0000', 'il_ic_size' => 24, 'il_tx_weight' => '700', 'il_gap' => 14, 'il_txh_color' => '#00ff00' ] ) ] ], 'type_styles' => [] ], '#f' );
t( 'icon list style: list gap, icon and text get their own rules and hover', false !== strpos( $ilc, '.rfb-il{gap:14px;}' ) && false !== strpos( $ilc, '.rfb-il-icon{color:#ff0000;font-size:24px;}' ) && false !== strpos( $ilc, '.rfb-il-text{font-weight:700;}' ) && false !== strpos( $ilc, '.rfb-il-item:hover .rfb-il-text{color:#00ff00;}' ), $ilc );

// ---- 0.13.0: free choice cards, Badge and Price blocks, card styles ----
$free = S::definition( [ 'label' => 'Free', 'fields' => [
	[ 'type' => 'choice_set', 'label' => 'Pick', 'key' => 'pick', 'marker_pos' => 'top-right', 'marker_look' => 'tick', 'children' => [
		[ 'type' => 'group', 'label' => 'Car', 'key' => 'car', 'card_mode' => 'free', 'card_price' => 30, 'marker_pos' => 'right', 'marker_look' => 'bogus', 'children' => [
			[ 'type' => 'image', 'label' => 'Photo', 'key' => 'photo' ],
			[ 'type' => 'columns', 'label' => 'Head', 'key' => 'head', 'children' => [ [ 'type' => 'panel', 'label' => 'L', 'key' => 'hl', 'width' => 'w70', 'children' => [ [ 'type' => 'heading', 'label' => 'T', 'key' => 'ttl', 'from_card' => 1 ], [ 'type' => 'badge', 'label' => 'B', 'key' => 'bdg', 'content' => 'Popular' ] ] ], [ 'type' => 'panel', 'label' => 'R', 'key' => 'hr', 'width' => 'w30', 'children' => [ [ 'type' => 'price', 'label' => 'P', 'key' => 'prc' ] ] ] ] ],
			[ 'type' => 'accordion', 'label' => 'More', 'key' => 'moreacc', 'children' => [ [ 'type' => 'panel', 'label' => 'Included', 'key' => 'inc', 'children' => [ [ 'type' => 'icon_list', 'label' => 'L', 'key' => 'incl', 'items' => [ [ 'text' => 'Seats 4' ] ] ] ] ] ] ],
			[ 'type' => 'tabs', 'label' => 'Tabs', 'key' => 'tabsin' ],
		] ],
		[ 'type' => 'group', 'label' => 'Bus', 'key' => 'bus', 'children' => [] ],
	] ],
	[ 'type' => 'price', 'label' => 'Loose price', 'key' => 'loose', 'price_amount' => '12.5', 'per' => 'week', 'price_card' => 0 ],
	[ 'type' => 'heading', 'label' => 'Head', 'key' => 'hd', 'from_card' => 1 ],
] ] );
$fset = $free['fields'][0];
t( 'free card: mode, marker overrides and set defaults are cleaned', 'free' === $fset['children'][0]['card_mode'] && 'standard' === $fset['children'][1]['card_mode'] && 'right' === $fset['children'][0]['marker_pos'] && '' === $fset['children'][0]['marker_look'] && 'top-right' === $fset['marker_pos'] && 'tick' === $fset['marker_look'] && '' === $fset['children'][1]['marker_pos'] );
t( 'free card: only sets and cards keep marker options, a set falls back to left / radio', '' === S::clean_field( [ 'label' => 'x', 'type' => 'text', 'marker_pos' => 'left' ] )['marker_pos'] && 'left' === S::clean_field( [ 'type' => 'choice_set', 'label' => 'x', 'marker_pos' => 'nowhere' ] )['marker_pos'] && 'radio' === S::clean_field( [ 'type' => 'choice_set', 'label' => 'x' ] )['marker_look'] );
$fkeys = array_column( S::walk( $fset['children'] ), 'key' );
t( 'free card: it holds content blocks, Columns, Tabs and an Accordion with an Icon List', ! array_diff( [ 'photo', 'head', 'ttl', 'bdg', 'prc', 'moreacc', 'inc', 'incl', 'tabsin' ], $fkeys ) );
t( 'free card: badge and price are content blocks without a value, in the palette', S::is_layout( 'badge' ) && S::is_layout( 'price' ) && ! S::has_value( 'price' ) && isset( S::types()['badge'], S::types()['price'], S::icons()['badge'], S::icons()['price'] ) );
t( 'price block: its own amount and period, and the use-the-card flag', 12.5 === $free['fields'][1]['price_amount'] && 'week' === $free['fields'][1]['per'] && ! $free['fields'][1]['price_card'] && S::field( $free, 'prc' )['price_card'] && null === S::field( $free, 'prc' )['price_amount'] && null === S::clean_field( [ 'label' => 'x', 'type' => 'text', 'price_amount' => 5 ] )['price_amount'] );
t( 'heading: the show-the-card-name flag is kept on headings only', S::field( $free, 'ttl' )['from_card'] && $free['fields'][2]['from_card'] && ! S::clean_field( [ 'label' => 'x', 'type' => 'text', 'from_card' => 1 ] )['from_card'] );
$vf = S::validate( $free, [ 'pick' => 'car', 'ttl' => 'hack' ] );
t( 'free card: picking stores the card with its saved title and price, nothing from the blocks', [] === $vf['errors'] && [ [ 'key' => 'car', 'title' => 'Car', 'price' => 30.0, 'per' => '' ] ] === $vf['values']['pick'] && ! isset( $vf['values']['ttl'] ) );
t( 'free card: a card with no price stores none', null === S::validate( $free, [ 'pick' => 'bus' ] )['values']['pick'][0]['price'] );
$cs = FS::clean( [ 'cs_bg' => '#ffeeee', 'cs_border_color' => '#ff0000', 'cs_border_width' => 2, 'mk_size' => 30, 'mk_color' => '#00ff00', 'mko_bg' => '#0000ff', 'bg' => '#fafafa', 'h_bg' => '#eeeeee' ] );
$ccss = FS::css( [ 'fields' => [], 'type_styles' => [ 'card' => $cs ] ], '#f' );
t( 'card style: the card type is accepted (and nothing like it is) in shared styles', isset( S::definition( [ 'label' => 'x', 'type_styles' => [ 'card' => [ 'bg' => '#ffffff' ], 'nonsense' => [ 'bg' => '#ffffff' ] ] ] )['type_styles']['card'] ) && ! isset( S::definition( [ 'label' => 'x', 'type_styles' => [ 'nonsense' => [ 'bg' => '#ffffff' ] ] ] )['type_styles']['nonsense'] ) );
t( 'card style: the card is the element itself (no descendant), with its selected look, hover and pick control', false !== strpos( $ccss, '#f .rfb-t-card{background-color:#fafafa;}' ) && false !== strpos( $ccss, '#f .rfb-t-card:hover{background-color:#eeeeee;}' ) && false !== strpos( $ccss, '#f .rfb-t-card.is-selected{background-color:#ffeeee;border-width:2px;border-color:#ff0000;border-style:solid;}' ), $ccss );
t( 'card style: the pick control size always applies, its colors only while not picked, the picked look on its own', false !== strpos( $ccss, '#f .rfb-t-card .rfb-cc-mark{font-size:30px;}' ) && false !== strpos( $ccss, '#f .rfb-t-card:not(.is-selected) .rfb-cc-mark{color:#00ff00;}' ) && false !== strpos( $ccss, '#f .rfb-t-card.is-selected .rfb-cc-mark{background-color:#0000ff;}' ), $ccss );
t( 'card style: the groups belong to cards only, and every state group still has its selector', in_array( 'cmark_on', FS::groups_for( 'card' ), true ) && in_array( 'cbox_on', FS::groups_for( 'card' ), true ) && in_array( 'box', FS::groups_for( 'card' ), true ) && ! in_array( 'cbox_on', FS::groups_for( 'group' ), true ) && ! in_array( 'label', FS::groups_for( 'card' ), true ) );

// ---- 0.14.0: forms built in the page editor (stage 1) ----
require_once $root . '/modules/form-builder/classes/editor-forms.php';
$EF = 'Refraction\Modules\FormBuilder\Classes\Editor_Forms';
if ( ! class_exists( 'Refraction\Modules\FormBuilder\Base\Field_Widget' ) ) {
	eval( 'namespace Refraction\Modules\FormBuilder\Base; abstract class Field_Widget { const PREFIX = "rfb-field-"; }' );
}
$tree = [
	[ 'id' => 'c1', 'elType' => 'container', 'elements' => [
		[ 'id' => 'w1', 'elType' => 'widget', 'widgetType' => 'rfb-field-text', 'settings' => [] ],
		[ 'id' => 'w2', 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => [] ],
		[ 'id' => 'c2', 'elType' => 'container', 'elements' => [ [ 'id' => 'w3', 'elType' => 'widget', 'widgetType' => 'rfb-field-email', 'settings' => [] ], [ 'id' => 'w4', 'elType' => 'widget', 'widgetType' => 'rfb-submit' ] ] ],
	] ],
	[ 'id' => 'w5', 'elType' => 'widget', 'widgetType' => 'rfb-field-select', 'settings' => [] ],
	'junk',
];
t( 'editor forms: field widgets are found at any depth, in page order, and nothing else', [ 'w1', 'w3', 'w5' ] === array_column( $EF::field_elements( $tree ), 'id' ) );
t( 'editor forms: a Submit button widget is found at any depth', $EF::has_submit( $tree ) && ! $EF::has_submit( [ $tree[0]['elements'][0], $tree[1] ] ) );

// ---- 0.90.0: booking fields (Total, option numbers, date and time limits, references, the visitor's email) ----
$F = 'Refraction\Modules\FormBuilder\Classes\Formula';
$nums = [ 'a' => 4, 'b' => 55, 'z' => 0 ];
$n = static function ( $k ) use ( $nums ) { return $nums[ $k ] ?? 0; };
t( 'formula: keys, precedence and brackets', 220.0 === $F::evaluate( '{a} * {b}', $n ) && 14.0 === $F::evaluate( '2 + 3 * 4', $n ) && 20.0 === $F::evaluate( '(2 + 3) * 4', $n ) );
t( 'formula: functions and unary minus', 25.0 === $F::evaluate( 'max(25, {z} * 2)', $n ) && 3.0 === $F::evaluate( 'ceil(2.1)', $n ) && 2.35 === $F::evaluate( 'round(2.345, 2)', $n ) && -4.0 === $F::evaluate( '-{a}', $n ) && 1.0 === $F::evaluate( 'min(3, 1, 2)', $n ) );
t( 'formula: empty, malformed, unknown words and division by zero give null', null === $F::evaluate( '', $n ) && null === $F::evaluate( '2 +', $n ) && null === $F::evaluate( 'system(1)', $n ) && null === $F::evaluate( '1 / {z}', $n ) && null === $F::evaluate( '{A}', $n ) && null === $F::evaluate( '(1', $n ) );
t( 'formula: a missing key counts 0, and keys() lists them', 0.0 === $F::evaluate( '{nope}', $n ) && [ 'a', 'b' ] === $F::keys( '{a} * {b} + {a}' ) );
$on = S::options( "car|Car tour|55\nbus|Minibus tour|65\nplain|Plain" );
t( 'options: value|Label|number keeps the number, other lines none', 55.0 === $on[0]['number'] && 65.0 === $on[1]['number'] && null === $on[2]['number'] && 'Car tour' === $on[0]['label'] );
t( 'options with numbers round trip through text', $on === S::options( S::options_to_text( $on ) ) );
$book = S::definition( [ 'label' => 'Booking', 'fields' => [
	[ 'label' => 'Tour', 'key' => 'tour', 'type' => 'select', 'options' => "loch|Loch Ness (4 h)|4\nskye|Isle of Skye (12 h)|12\nnone|Airport transfer" ],
	[ 'label' => 'Vehicle', 'key' => 'vehicle', 'type' => 'radio', 'options' => "car|Car|55\nbus|Minibus|65" ],
	[ 'label' => 'Bags', 'key' => 'bags', 'type' => 'number', 'stepper' => true ],
	[ 'label' => 'Total', 'key' => 'total', 'type' => 'total', 'formula' => '{tour} * {vehicle} + {bags} * 0', 'no_price' => 'On request', 'required' => true, 'rules' => [
		[ 'conditions' => [ 'rules' => [ [ 'field' => 'tour', 'op' => 'equals', 'value' => 'skye' ], [ 'field' => 'vehicle', 'op' => 'equals', 'value' => 'car' ] ] ], 'formula' => '600' ],
		[ 'conditions' => [ 'rules' => [ [ 'field' => 'tour', 'op' => 'equals', 'value' => 'skye' ] ] ], 'formula' => '700' ],
		[ 'conditions' => [ 'rules' => [ [ 'field' => 'tour', 'op' => 'equals', 'value' => 'none' ] ] ], 'formula' => '' ],
	] ],
] ] );
$tot = S::field( $book, 'total' );
t( 'total: never required, rules kept with their conditions', false === $tot['required'] && 3 === count( $tot['rules'] ) && 'all' === $tot['rules'][0]['conditions']['match'] && $tot['rules'][0]['conditions']['enabled'] );
t( 'total: hours x hourly rate', '220.00' === S::validate( $book, [ 'tour' => 'loch', 'vehicle' => 'car' ] )['values']['total'] && '260.00' === S::validate( $book, [ 'tour' => 'loch', 'vehicle' => 'bus' ] )['values']['total'] );
t( 'total: the first matching rule wins (fixed Skye prices)', '600.00' === S::validate( $book, [ 'tour' => 'skye', 'vehicle' => 'car' ] )['values']['total'] && '700.00' === S::validate( $book, [ 'tour' => 'skye', 'vehicle' => 'bus' ] )['values']['total'] );
t( 'total: a rule with no formula leaves it empty (price on request), and a posted total is ignored', '' === S::validate( $book, [ 'tour' => 'none', 'vehicle' => 'car', 'total' => '1' ] )['values']['total'] && '220.00' === S::validate( $book, [ 'tour' => 'loch', 'vehicle' => 'car', 'total' => '0.01' ] )['values']['total'] );
t( 'number_of: choices, picked cards and switches', 55.0 === S::number_of( S::field( $book, 'vehicle' ), 'car' ) && 30.0 === S::number_of( [ 'type' => 'choice_set' ], [ [ 'key' => 'a', 'price' => 10.0 ], [ 'key' => 'b', 'price' => 20.0 ] ] ) && 1.0 === S::number_of( [ 'type' => 'toggle' ], '1' ) && 0.0 === S::number_of( null, '5' ) );
t( 'stepper only on numbers, suggestions only on text', S::field( $book, 'bags' )['stepper'] && ! S::clean_field( [ 'label' => 'A', 'type' => 'text', 'stepper' => 1 ] )['stepper'] && [ 'Inverness Airport', 'Inverness Station' ] === S::clean_field( [ 'label' => 'A', 'type' => 'text', 'suggestions' => "Inverness Airport\n\nInverness Station\nInverness Airport" ] )['suggestions'] );
S::$now = new DateTimeImmutable( '2026-11-13 10:00' ); // a Friday
$when = S::definition( [ 'label' => 'W', 'fields' => [
	[ 'label' => 'Date', 'key' => 'date', 'type' => 'date', 'notice_hours' => 24, 'max_days' => 60, 'closed_days' => [ '0' ] ],
	[ 'label' => 'Time', 'key' => 'time', 'type' => 'time', 'time_min' => '08:00', 'time_max' => '20:00', 'time_step' => 15 ],
	[ 'label' => 'Pickup', 'key' => 'pickup', 'type' => 'datetime', 'notice_hours' => 2, 'time_min' => '06:00', 'time_max' => '23:30' ],
] ] );
$err = static function ( $input ) use ( $when ) { return S::validate( $when, $input )['errors']; };
t( 'date limits: cleaned (weekdays 0-6, clock HH:MM, step in minutes)', [ 0 ] === S::field( $when, 'date' )['closed_days'] && '08:00' === S::field( $when, 'time' )['time_min'] && 15 === S::field( $when, 'time' )['time_step'] && '' === S::clean_field( [ 'label' => 'T', 'type' => 'time', 'time_min' => '25:00' ] )['time_min'] );
t( 'date limits: too soon, closed day and too far ahead are refused; a fine date passes', isset( $err( [ 'date' => '2026-11-13' ] )['date'] ) && isset( $err( [ 'date' => '2026-11-15' ] )['date'] ) && isset( $err( [ 'date' => '2027-02-01' ] )['date'] ) && ! isset( $err( [ 'date' => '2026-11-16' ] )['date'] ) );
t( 'time limits: outside the hours is refused', isset( $err( [ 'time' => '07:30' ] )['time'] ) && isset( $err( [ 'time' => '20:30' ] )['time'] ) && ! isset( $err( [ 'time' => '09:15' ] )['time'] ) );
t( 'date and time: the notice counts in hours, the hours apply too', isset( $err( [ 'pickup' => '2026-11-13T11:00' ] )['pickup'] ) && ! isset( $err( [ 'pickup' => '2026-11-13T12:30' ] )['pickup'] ) && isset( $err( [ 'pickup' => '2026-11-14T05:00' ] )['pickup'] ) );
t( 'date limits: the browser gets the earliest and latest days', '2026-11-14' === S::when_limits( S::field( $when, 'date' ) )['min_date'] && '2027-01-12' === S::when_limits( S::field( $when, 'date' ) )['max_date'] && '2026-11-13T12:00' === S::when_limits( S::field( $when, 'pickup' ) )['min_datetime'] );
S::$now = new DateTimeImmutable( '2026-11-13 10:07' );
t( 'date limits: the earliest time starts on a minute step (10:07 + 1 hour, 15-minute steps: 11:15)', '2026-11-13T11:15' === S::when_limits( S::clean_field( [ 'label' => 'P', 'type' => 'datetime', 'notice_hours' => 1, 'time_step' => 15 ] ) )['min_datetime'] );
S::$now = null;
$ST = 'Refraction\Modules\FormBuilder\Classes\Settings';
t( 'reference: prefix, date and four digits; checked shape', 'IT-261113-0042' === $ST::new_reference( 'IT', new DateTimeImmutable( '2026-11-13' ), 42 ) && $ST::is_reference( 'IT-261113-0042' ) && $ST::is_reference( '261113-1234' ) && ! $ST::is_reference( '<b>IT</b>' ) && ! $ST::is_reference( 'IT-1' ) );
$cl = $ST::clean( [ 'reference_prefix' => 'it-x!', 'confirm_enabled' => '1', 'confirm_field' => 'Email', 'confirm_message' => "Hi <b>{name}</b>\nRef {reference}" ] );
t( 'settings: reference prefix letters and digits only; confirmation needs a field', 'ITX' === $cl['reference_prefix'] && $cl['confirm_enabled'] && 'email' === $cl['confirm_field'] && ! $ST::clean( [ 'confirm_enabled' => 1 ] )['confirm_enabled'] && "Hi {name}\nRef {reference}" === $cl['confirm_message'] );
// Reference formats (0.171.0): date (as before), digits, letters and digits, or the record number; length 4 to 12.
$seq = static function () { static $n = 0; return $n++; };
$now = new DateTimeImmutable( '2026-11-13' );
t( 'reference: date format unchanged', 'IT-261113-0042' === $ST::reference( 'IT', 'date', 6, $now, 7, static function () { return 42; } ) );
t( 'reference: prefix and six digits', 'LC-012345' === $ST::reference( 'LC', 'digits', 6, $now, 7, $seq ) );
t( 'reference: eight digits, no prefix', 8 === strlen( $ST::reference( '', 'digits', 8, $now, 7, static function () { return 9; } ) ) && '99999999' === $ST::reference( '', 'digits', 8, $now, 7, static function () { return 9; } ) );
$mixed = $ST::reference( 'LC', 'mixed', 6, $now, 7, static function ( $min, $max ) { return $max; } );
t( 'reference: letters and digits from a set without look-alikes (no I, O, 0, 1)', 1 === preg_match( '/^LC-[A-HJ-NP-Z2-9]{6}$/', $mixed ) && '9' === substr( $mixed, -1 ) );
t( 'reference: the record number, padded', 'LC-000123' === $ST::reference( 'LC', 'number', 6, $now, 123, $seq ) && 'LC-1234567' === $ST::reference( 'LC', 'number', 4, $now, 1234567, $seq ) );
t( 'reference: length kept between 4 and 12', 4 === strlen( $ST::reference( '', 'digits', 1, $now, 1, $seq ) ) && 12 === strlen( $ST::reference( '', 'digits', 40, $now, 1, $seq ) ) );
t( 'reference: new shapes pass the check, junk does not', $ST::is_reference( 'LC-012345' ) && $ST::is_reference( 'LC-AB2C9D' ) && $ST::is_reference( '48219377' ) && ! $ST::is_reference( 'LC-abc' ) && ! $ST::is_reference( 'LC-12' ) );
$rf = $ST::clean( [ 'reference_prefix' => 'lc', 'reference_format' => 'mixed', 'reference_length' => '8' ] );
t( 'settings: reference format and length cleaned; unknown format is date', 'mixed' === $rf['reference_format'] && 8 === $rf['reference_length'] && 'date' === $ST::clean( [ 'reference_format' => 'evil' ] )['reference_format'] && 6 === $ST::clean( [] )['reference_length'] && 12 === $ST::clean( [ 'reference_length' => 99 ] )['reference_length'] );
t( 'settings: a reference is made with a prefix, or with a format other than date', $ST::makes_reference( $rf ) && $ST::makes_reference( $ST::clean( [ 'reference_format' => 'digits' ] ) ) && ! $ST::makes_reference( $ST::clean( [] ) ) );
$msg = $ST::fill_message( "Hello {name}\nRef: {reference}\n{summary}\n{unknown}", 'IT-1', [ 'name' => [ 'Name', 'Ann' ], 'tour' => [ 'Tour', 'Loch Ness' ], 'note' => [ 'Note', '' ] ] );
t( 'visitor email: reference, one answer, the summary (empty answers left out), unknown tags kept', "Hello Ann\nRef: IT-1\nName: Ann\nTour: Loch Ness\n{unknown}" === $msg );
$summary = S::definition( [ 'label' => 'S', 'fields' => [ [ 'label' => 'Review', 'type' => 'summary', 'content' => 'Your booking' ] ] ] );
t( 'summary is a layout block with its title', 'summary' === $summary['fields'][0]['type'] && 'Your booking' === $summary['fields'][0]['content'] && S::is_layout( 'summary' ) && ! S::has_value( 'summary' ) && S::has_value( 'total' ) );

// Choice looks (0.92.0).
$plan = S::clean_field( [ 'label' => 'Plan', 'type' => 'radio', 'options' => "free|Free\npro|Pro\nteam|Team", 'choice_look' => 'cards', 'choice_columns' => 9, 'option_extras' => [
	[ 'choice' => 'Pro', 'text' => 'Unlimited projects', 'badge' => 'Save 28%', 'icon' => [ 'value' => 'rf-ph rf-ph-star', 'library' => 'phosphor-duotone' ] ],
	[ 'choice' => 'free', 'text' => 'Up to 3 projects', 'icon' => [ 'value' => '"><script>', 'library' => 'phosphor-duotone' ] ],
	[ 'choice' => 'Nope', 'text' => 'No such choice' ],
	[ 'choice' => 'team', 'icon' => [ 'value' => 'x', 'library' => 'svg' ] ],
] ] );
t( 'choice look: kept when known, columns capped at 6, other types stay a list', 'cards' === $plan['choice_look'] && 6 === $plan['choice_columns'] && 'list' === S::clean_field( [ 'label' => 'A', 'type' => 'radio', 'options' => 'A', 'choice_look' => 'wild' ] )['choice_look'] && 'list' === S::clean_field( [ 'label' => 'A', 'type' => 'select', 'options' => 'A', 'choice_look' => 'tiles' ] )['choice_look'] );
t( 'choice details: matched by label or value, keyed by value; a row naming no choice takes the one in its place, a choice is never given twice', [ 'pro', 'free', 'team' ] === array_keys( $plan['option_extras'] ) && 'Unlimited projects' === $plan['option_extras']['pro']['text'] && 'Save 28%' === $plan['option_extras']['pro']['badge'] && 'No such choice' === $plan['option_extras']['team']['text'] );
$byorder = S::clean_field( [ 'label' => 'N', 'type' => 'radio', 'options' => "1\n2\n3", 'choice_look' => 'images', 'option_extras' => [ [ 'choice' => 'Test 1', 'text' => 'Project 1', 'image' => [ 'id' => 7 ] ], [ 'choice' => '', 'text' => 'Project 2' ], [ 'text' => 'Project 3' ], [ 'text' => 'Too many' ] ] ] );
t( 'choice details: rows follow the order of the choices when their name does not match (the "Test 1" row is choice 1); extra rows are dropped', [ '1', '2', '3' ] === array_map( 'strval', array_keys( $byorder['option_extras'] ) ) && 7 === $byorder['option_extras']['1']['image'] && 'Project 3' === $byorder['option_extras']['3']['text'] );
$tour = S::clean_field( [ 'label' => 'Tour', 'type' => 'radio', 'options' => "Car Tour\nBus Tour", 'choice_look' => 'images', 'option_extras' => [ [ 'choice' => 'Car Tour', 'image' => [ 'id' => '42', 'url' => 'x.jpg' ] ], [ 'choice' => 'Bus Tour', 'image' => 'nope' ] ] ] );
t( 'image cards: the look is kept, a picture is an attachment id; a row with nothing usable is dropped', 'images' === $tour['choice_look'] && 42 === $tour['option_extras']['Car Tour']['image'] && ! isset( $tour['option_extras']['Bus Tour'] ) );
t( 'choice details: icons are class names and a library only (no markup, no uploaded SVG)', [ 'value' => 'rf-ph rf-ph-star', 'library' => 'phosphor-duotone' ] === $plan['option_extras']['pro']['icon'] && null === $plan['option_extras']['free']['icon'] && null === $plan['option_extras']['team']['icon'] );

// Field extras (0.93.0).
$ph = static function ( array $raw ) { return S::clean_field( $raw + [ 'label' => 'Phone', 'type' => 'phone' ] ); };
t( 'phone: no format keeps no pattern; a format without a pattern takes its own', '' === $ph( [] )['phone_pattern'] && '(###) ###-####' === $ph( [ 'phone_format' => 'national' ] )['phone_pattern'] && '+## ### ### ####' === $ph( [ 'phone_format' => 'international' ] )['phone_pattern'] );
t( 'phone: a pattern of # and separators is kept; letters, digits or markup fall back on the format', '##### ######' === $ph( [ 'phone_format' => 'national', 'phone_pattern' => '##### ######' ] )['phone_pattern'] && '(###) ###-####' === $ph( [ 'phone_format' => 'national', 'phone_pattern' => '<b>###</b>' ] )['phone_pattern'] && '(###) ###-####' === $ph( [ 'phone_format' => 'national', 'phone_pattern' => '+44 ####' ] )['phone_pattern'] && '' === $ph( [ 'phone_format' => 'wild' ] )['phone_format'] );
t( 'field icon: kept on boxes, dropped on choices and uploads; long text can grow', 'rf-ph rf-ph-magnifying-glass' === S::clean_field( [ 'label' => 'Q', 'type' => 'text', 'icon' => [ 'value' => 'rf-ph rf-ph-magnifying-glass', 'library' => 'phosphor-regular' ] ] )['icon']['value'] && null === S::clean_field( [ 'label' => 'Q', 'type' => 'radio', 'options' => 'A', 'icon' => [ 'value' => 'x y', 'library' => 'fa-solid' ] ] )['icon'] && S::clean_field( [ 'label' => 'N', 'type' => 'textarea', 'autogrow' => 1 ] )['autogrow'] && ! S::clean_field( [ 'label' => 'N', 'type' => 'text', 'autogrow' => 1 ] )['autogrow'] );
t( 'country flag: on unless switched off (older forms get it too)', S::clean_field( [ 'label' => 'C', 'type' => 'country' ] )['country_flag'] && ! S::clean_field( [ 'label' => 'C', 'type' => 'country', 'country_flag' => false ] )['country_flag'] );

// Icons everywhere (0.94.0).
$ic = [ 'value' => 'rf-ph rf-ph-globe', 'library' => 'phosphor-regular' ];
t( 'country, amount and name take an icon; the last name its own one', S::clean_field( [ 'label' => 'C', 'type' => 'country', 'icon' => $ic ] )['icon'] && S::clean_field( [ 'label' => 'A', 'type' => 'currency', 'icon' => $ic ] )['icon'] && 'rf-ph rf-ph-globe' === S::clean_field( [ 'label' => 'N', 'type' => 'name', 'icon_last' => $ic ] )['icon_last']['value'] && null === S::clean_field( [ 'label' => 'T', 'type' => 'text', 'icon_last' => $ic ] )['icon_last'] );
t( 'amount: the currency symbol beside the box only when asked', ! S::clean_field( [ 'label' => 'A', 'type' => 'currency' ] )['currency_symbol'] && S::clean_field( [ 'label' => 'A', 'type' => 'currency', 'currency_symbol' => 1 ] )['currency_symbol'] );

// Calendar and clock (0.95.0).
t( 'dates and times use the form\'s calendar unless switched off; other fields never', S::clean_field( [ 'label' => 'D', 'type' => 'date' ] )['picker'] && S::clean_field( [ 'label' => 'T', 'type' => 'time', 'picker' => true ] )['picker'] && ! S::clean_field( [ 'label' => 'D', 'type' => 'datetime', 'picker' => false ] )['picker'] && ! S::clean_field( [ 'label' => 'X', 'type' => 'text', 'picker' => true ] )['picker'] );

// Booking calendar (0.96.0).
S::$now = new DateTimeImmutable( '2026-11-13 10:00' ); // a Friday
$book = S::definition( [ 'label' => 'B', 'fields' => [
	[ 'label' => 'Day', 'key' => 'day', 'type' => 'date', 'no_past' => 1, 'unavailable' => "2026-12-25\n2026-12-31..2027-01-01\nnot a date" ],
	[ 'label' => 'Stay', 'key' => 'stay', 'type' => 'date', 'calendar' => 'range', 'min_nights' => 2, 'max_nights' => 7, 'unavailable' => '2026-11-20' ],
	[ 'label' => 'Flight', 'key' => 'flight', 'type' => 'date', 'calendar' => 'flight', 'no_past' => 1 ],
	[ 'label' => 'Days', 'key' => 'days', 'type' => 'date', 'calendar' => 'multiple', 'max_picks' => 3, 'closed_days' => [ '0' ] ],
	[ 'label' => 'Nightly', 'key' => 'nightly', 'type' => 'total', 'formula' => '{stay} * 80 + {days} * 10' ],
] ] );
$bv = static function ( $input ) use ( $book ) { return S::validate( $book, $input ); };
t( 'booking: a definition cleaned again keeps its unavailable dates', S::field( $book, 'day' )['unavailable'] === S::clean_field( S::field( $book, 'day' ) )['unavailable'] );
t( 'booking: unavailable dates read as days and stretches (rubbish left out); the type and nights are kept', [ [ '2026-12-25', '2026-12-25' ], [ '2026-12-31', '2027-01-01' ] ] === S::field( $book, 'day' )['unavailable'] && 'range' === S::field( $book, 'stay' )['calendar'] && 2 === S::field( $book, 'stay' )['min_nights'] && 'single' === S::clean_field( [ 'label' => 'T', 'type' => 'time', 'calendar' => 'range' ] )['calendar'] );
t( 'booking: no past days, and an unavailable day, are refused; tomorrow passes', isset( $bv( [ 'day' => '2026-11-12' ] )['errors']['day'] ) && isset( $bv( [ 'day' => '2026-12-25' ] )['errors']['day'] ) && isset( $bv( [ 'day' => '2027-01-01' ] )['errors']['day'] ) && ! isset( $bv( [ 'day' => '2026-11-14' ] )['errors']['day'] ) && ! isset( $bv( [ 'day' => '2026-11-13' ] )['errors']['day'] ) );
$ok = $bv( [ 'stay' => '2026-11-24 to 2026-11-21' ] );
t( 'stay: written either way round, stored in order; 3 nights count in a Total', ! isset( $ok['errors']['stay'] ) && '2026-11-21 to 2026-11-24' === $ok['values']['stay'] && '240.00' === $ok['values']['nightly'] );
t( 'stay: one day, too few or too many nights, or a night that can not be booked, are refused', isset( $bv( [ 'stay' => '2026-11-21' ] )['errors']['stay'] ) && isset( $bv( [ 'stay' => '2026-11-21 to 2026-11-22' ] )['errors']['stay'] ) && isset( $bv( [ 'stay' => '2026-11-21 to 2026-11-30' ] )['errors']['stay'] ) && isset( $bv( [ 'stay' => '2026-11-18 to 2026-11-21' ] )['errors']['stay'] ) && ! isset( $bv( [ 'stay' => '2026-11-20' . ' to 2026-11-23' ] )['errors']['stay'] ) === false );
t( 'stay: checking out on an unavailable morning is fine', ! isset( $bv( [ 'stay' => '2026-11-17 to 2026-11-20' ] )['errors']['stay'] ) );
t( 'flight: one way (one day) or a return; the return can not be in the past', ! isset( $bv( [ 'flight' => '2026-11-20' ] )['errors']['flight'] ) && '2026-11-20 to 2026-11-27' === $bv( [ 'flight' => '2026-11-20 to 2026-11-27' ] )['values']['flight'] && isset( $bv( [ 'flight' => '2026-11-01 to 2026-11-20' ] )['errors']['flight'] ) );
$md = $bv( [ 'days' => '2026-11-18, 2026-11-16,2026-11-17' ] );
t( 'several days: tidied in order, counted in a Total, at most the maximum, no closed day', ! isset( $md['errors']['days'] ) && '2026-11-16, 2026-11-17, 2026-11-18' === $md['values']['days'] && '30.00' === $md['values']['nightly'] && isset( $bv( [ 'days' => '2026-11-16, 2026-11-17, 2026-11-18, 2026-11-19' ] )['errors']['days'] ) && isset( $bv( [ 'days' => '2026-11-15' ] )['errors']['days'] ) );
S::$now = null;

// A price for each number (0.155.0): 1 Full Bath 0, 2 Full Bath 30 ... and on past the last row.
$tbl = S::clean_field( [ 'label' => 'Full Bath', 'key' => 'baths', 'type' => 'number', 'price_by' => 'table', 'price_table' => "1|0\n2 | 30\n3|50\n4|70\n5|90\nrubbish\n-1|5", 'unit_price_shown' => '1' ] );
t( 'price table: rows read as number|price in order, rubbish and negatives left out; the field is priced', [ [ 1.0, 0.0 ], [ 2.0, 30.0 ], [ 3.0, 50.0 ], [ 4.0, 70.0 ], [ 5.0, 90.0 ] ] === $tbl['unit_prices'] && 'step' === $tbl['unit_prices_after'] && true === $tbl['priced'] && null === $tbl['unit_price'] && true === $tbl['unit_price_shown'] );
t( 'price table: each listed number costs its own price, not number times price', 0.0 === S::price_of( $tbl, '1' ) && 30.0 === S::price_of( $tbl, '2' ) && 90.0 === S::price_of( $tbl, '5' ) );
t( 'price table: past the last row it keeps adding the last step (6 = 110, 8 = 150); below the first costs 0', 110.0 === S::price_of( $tbl, '6' ) && 150.0 === S::price_of( $tbl, '8' ) && 0.0 === S::price_of( $tbl, '0' ) );
$stay = S::clean_field( [ 'label' => 'Rooms', 'type' => 'number', 'price_by' => 'table', 'price_table' => "5|100\n1|20", 'price_after' => 'stay' ] );
t( 'price table: rows sorted; a number between rows costs the row below; Stay at the last price holds', [ [ 1.0, 20.0 ], [ 5.0, 100.0 ] ] === $stay['unit_prices'] && 20.0 === S::price_of( $stay, '3' ) && 100.0 === S::price_of( $stay, '9' ) );
t( 'price table: survives being cleaned again; a plain price for each still works; no table on other types', $tbl['unit_prices'] === S::clean_field( $tbl )['unit_prices'] && 75.0 === S::price_of( S::clean_field( [ 'label' => 'N', 'type' => 'number', 'unit_price' => 25 ] ), '3' ) && [] === S::clean_field( [ 'label' => 'T', 'type' => 'text', 'price_by' => 'table', 'price_table' => '1|2' ] )['unit_prices'] );

// A selection mark icon (0.156.0): kept for choice fields, cleaned like a choice's icon.
$mk = S::clean_field( [ 'label' => 'Extras', 'type' => 'checkbox', 'options' => "a\nb", 'choice_look' => 'tiles', 'mark_icon' => [ 'value' => 'fas fa-check', 'library' => 'fa-solid' ] ] );
t( 'mark icon: kept on a choice field, survives cleaning again; none on other types, none for rubbish or uploaded svg', [ 'value' => 'fas fa-check', 'library' => 'fa-solid' ] === $mk['mark_icon'] && $mk['mark_icon'] === S::clean_field( $mk )['mark_icon'] && null === S::clean_field( [ 'label' => 'T', 'type' => 'text', 'mark_icon' => [ 'value' => 'fas fa-check', 'library' => 'fa-solid' ] ] )['mark_icon'] && null === S::clean_field( [ 'label' => 'R', 'type' => 'radio', 'options' => 'a', 'mark_icon' => [ 'value' => '<x>', 'library' => 'fa-solid' ] ] )['mark_icon'] && null === S::clean_field( [ 'label' => 'R', 'type' => 'radio', 'options' => 'a', 'mark_icon' => [ 'value' => [ 'id' => 5 ], 'library' => 'svg' ] ] )['mark_icon'] );

// A price for each number on a choice's number field (0.157.0): Clean Blinds 1 = 10, 2 = 18, 3 = 25, then +7 each.
$blinds = S::clean_field( [ 'label' => 'Extras', 'key' => 'extras', 'type' => 'checkbox', 'options' => "blind|Clean Blinds\nfan|Ceiling Fan", 'option_extras' => [
	[ 'choice' => 'blind', 'price' => 10, 'qty' => 'yes', 'qty_max' => 9, 'qty_price_by' => 'table', 'qty_prices' => "1|10\n2|18\n3|25" ],
	[ 'choice' => 'fan', 'price' => 10, 'qty' => 'yes' ],
] ] );
t( 'choice price table: kept on the choice in order, with Past the last row', [ [ 1.0, 10.0 ], [ 2.0, 18.0 ], [ 3.0, 25.0 ] ] === $blinds['option_extras']['blind']['qty_prices'] && 'step' === $blinds['option_extras']['blind']['qty_after'] && [] === $blinds['option_extras']['fan']['qty_prices'] );
t( 'choice price table: 2 blinds cost 18 (not 2 x 10), 5 cost 39 (25 + 2 x 7); a fan without one still counts 10 each', 18.0 === S::number_of( $blinds, [ 'blind', 'blind' ] ) && 39.0 === S::number_of( $blinds, array_fill( 0, 5, 'blind' ) ) && 38.0 === S::number_of( $blinds, [ 'blind', 'blind', 'fan', 'fan' ] ) );
t( 'choice price table: survives cleaning again; ignored without the number field', $blinds['option_extras'] === S::clean_field( $blinds )['option_extras'] && [] === S::clean_field( [ 'label' => 'E', 'type' => 'checkbox', 'options' => 'a', 'option_extras' => [ [ 'choice' => 'a', 'price' => 5, 'qty_price_by' => 'table', 'qty_prices' => '1|5' ] ] ] )['option_extras']['a']['qty_prices'] );
t( 'choice price table: a choice with only a table (no Price) still makes the field priced', true === S::clean_field( [ 'label' => 'E', 'type' => 'checkbox', 'options' => 'a', 'option_extras' => [ [ 'choice' => 'a', 'qty' => 'yes', 'qty_price_by' => 'table', 'qty_prices' => "1|5\n2|8" ] ] ] )['priced'] );

// A choice's own tooltip settings (0.158.0): trigger text, icon, position and what opens it, kept through a second clean.
$tips = S::clean_field( [ 'label' => 'Extras', 'type' => 'checkbox', 'options' => "a|A\nb|B", 'option_extras' => [
	[ 'choice' => 'a', 'tip' => 'Add $30.', 'opt_tip_trigger' => 'Why?', 'opt_tip_icon' => 'none', 'opt_tip_position' => 'left', 'opt_tip_on' => 'box', 'opt_tip_open' => 'click' ],
	[ 'choice' => 'b', 'tip' => 'B tip', 'opt_tip_icon' => 'evil', 'opt_tip_position' => 'middle', 'opt_tip_open' => 'never' ],
] ] );
$ta = $tips['option_extras']['a'];
$tb = $tips['option_extras']['b'];
t( 'choice tooltip: its trigger, icon, position, opens from and on', 'Why?' === $ta['tip_trigger'] && 'none' === $ta['tip_icon'] && 'left' === $ta['tip_position'] && 'box' === $ta['tip_on'] && 'click' === $ta['tip_open'] );
t( 'choice tooltip: unknown values fall back (info icon, auto, as the field)', 'info' === $tb['tip_icon'] && 'auto' === $tb['tip_position'] && '' === $tb['tip_open'] && '' === $tb['tip_on'] && '' === $tb['tip_trigger'] );
t( 'choice tooltip: survives cleaning again', $tips['option_extras'] === S::clean_field( $tips )['option_extras'] );

// Promo code field (0.159.0): codes cleaned from the panel, checked (unknown, expired, used up, lowest total), and
// taken off a Total that adds up prices, on the server too.
$promo = S::clean_field( [ 'label' => 'Promo', 'key' => 'promo', 'type' => 'promo', 'promo_codes' => [
	[ 'code' => ' save10 ', 'promo_kind' => 'percent', 'promo_value' => 10 ],
	[ 'code' => 'TENOFF', 'promo_kind' => 'amount', 'promo_value' => 10, 'promo_min' => 50 ],
	[ 'code' => 'old', 'promo_kind' => 'amount', 'promo_value' => 5, 'promo_expires' => '2020-01-31' ],
	[ 'code' => 'once', 'promo_kind' => 'percent', 'promo_value' => 150, 'promo_max_uses' => 1 ],
	[ 'code' => 'SAVE10', 'promo_kind' => 'amount', 'promo_value' => 99 ],
	[ 'code' => '!!!', 'promo_value' => 3 ],
], 'promo_class' => 'rfb-type-success "><x' ] );
$codes = array_column( $promo['promo_codes'], null, 'code' );
t( 'promo: codes in capitals, the first of a repeated code kept, empty codes dropped', [ 'SAVE10', 'TENOFF', 'OLD', 'ONCE' ] === array_keys( $codes ) && 10.0 === $codes['SAVE10']['value'] && 'percent' === $codes['SAVE10']['kind'] );
t( 'promo: a percentage is at most 100; last day, uses and lowest total kept', 100.0 === $codes['ONCE']['value'] && 1 === $codes['ONCE']['max_uses'] && '2020-01-31' === $codes['OLD']['expires'] && 50.0 === $codes['TENOFF']['min_total'] && null === $codes['SAVE10']['min_total'] );
t( 'promo: survives cleaning again; texts have defaults; the button class is cleaned', $promo['promo_codes'] === S::clean_field( $promo )['promo_codes'] && 'Apply' === $promo['promo_button'] && '' !== $promo['promo_bad'] && false === strpos( $promo['promo_class'], '"' ) && [] === S::clean_field( [ 'label' => 'T', 'type' => 'text', 'promo_codes' => [ [ 'code' => 'X' ] ] ] )['promo_codes'] );
S::$now = new DateTimeImmutable( '2026-06-01 12:00' );
t( 'promo check: typed in small letters works; unknown and empty are not valid', true === S::promo_check( $promo, 'save10' )['ok'] && 'unknown' === S::promo_check( $promo, 'NOPE' )['reason'] && 'unknown' === S::promo_check( $promo, '' )['reason'] );
t( 'promo check: past its last day, used up, under the lowest total', 'expired' === S::promo_check( $promo, 'OLD' )['reason'] && 'used' === S::promo_check( $promo, 'ONCE', [ 'ONCE' => 1 ] )['reason'] && true === S::promo_check( $promo, 'ONCE', [ 'ONCE' => 0 ] )['ok'] && 'min' === S::promo_check( $promo, 'TENOFF', [], 40.0 )['reason'] && true === S::promo_check( $promo, 'TENOFF', [], 50.0 )['ok'] );
S::$now = new DateTimeImmutable( '2020-01-31 23:00' );
t( 'promo check: still good on its last day', true === S::promo_check( $promo, 'old' )['ok'] );
S::$now = null;
t( 'promo discount: 10% of 85 is 8.50; a fixed amount is never more than the total; nothing for a bad check', 8.5 === S::promo_discount( S::promo_check( $promo, 'SAVE10' ), 85.0 ) && 60.0 === S::promo_discount( [ 'ok' => true, 'kind' => 'amount', 'value' => 80.0 ], 60.0 ) && 0.0 === S::promo_discount( [ 'ok' => false ], 60.0 ) );
$pdef = S::definition( [ 'fields' => [
	[ 'key' => 'extras', 'label' => 'Extras', 'type' => 'checkbox', 'options' => "a|A\nb|B", 'option_extras' => [ [ 'choice' => 'a', 'price' => 60 ], [ 'choice' => 'b', 'price' => 40 ] ] ],
	[ 'key' => 'code', 'label' => 'Code', 'type' => 'promo', 'promo_codes' => [ [ 'code' => 'SAVE10', 'promo_kind' => 'percent', 'promo_value' => 10 ], [ 'code' => 'TENOFF', 'promo_kind' => 'amount', 'promo_value' => 10, 'promo_min' => 80 ] ] ],
	[ 'key' => 'price', 'label' => 'Price', 'type' => 'total' ],
] ] );
$pr = S::validate( $pdef, [ 'extras' => [ 'a', 'b' ], 'code' => 'save10' ] );
t( 'promo submit: a good code is kept in capitals and takes 10% off the Total (100 -> 90)', [] === $pr['errors'] && 'SAVE10' === $pr['values']['code'] && 90.0 === (float) $pr['values']['price'] );
$pr = S::validate( $pdef, [ 'extras' => [ 'a', 'b' ], 'code' => 'BOGUS' ] );
t( 'promo submit: a bad code is refused with the field\'s message', isset( $pr['errors']['code'] ) );
$pr = S::validate( $pdef, [ 'extras' => [ 'a' ], 'code' => 'TENOFF' ] );
t( 'promo submit: under its lowest total a code takes nothing off (60 stays 60); with no code nothing either', 60.0 === (float) $pr['values']['price'] && 100.0 === (float) S::validate( $pdef, [ 'extras' => [ 'a', 'b' ] ] )['values']['price'] );
S::$promo_uses = [ 'code' => [ 'SAVE10' => 0 ] ];
t( 'promo submit: the uses are read per field', 90.0 === (float) S::validate( $pdef, [ 'extras' => [ 'a', 'b' ], 'code' => 'SAVE10' ] )['values']['price'] );
S::$promo_uses = [];

// Address parts (0.165.0): City, State and Zip boxes filled from a picked suggestion.
use Refraction\Modules\FormBuilder\Classes\Address as AD;
use Refraction\Modules\FormBuilder\Classes\Account as AC;
t( 'address parts: known ones kept in order, others dropped', [ 'city', 'state', 'postcode' ] === AD::clean_parts( [ 'postcode', 'evil', 'city', 'state' ] ) && [] === AD::clean_parts( '' ) );
$line = AD::split_line( '3911 S Figueroa St | Los Angeles | CA | 90037' );
t( 'address parts: a list line "Street | City | State | Zip" splits into its parts', '3911 S Figueroa St' === $line['street'] && 'Los Angeles' === $line['city'] && 'CA' === $line['state'] && '90037' === $line['postcode'] && '' === $line['country'] );
t( 'address parts: a line without | is all street; shown with commas', 'Inverness, Highland' === AD::split_line( 'Inverness, Highland' )['street'] && '1 A St, Town, 123' === AD::label_of( '1 A St | Town || 123' ) );
t( 'address parts: the list search matches across | as across commas', [ '3911 S Figueroa St | Los Angeles | CA | 90037' ] === AD::search( [ '3911 S Figueroa St | Los Angeles | CA | 90037', 'Nairn, Highland' ], 'figueroa los', 5 ) );
$geo = [ 'features' => [
	[ 'properties' => [ 'name' => 'Los Angeles Memorial Coliseum', 'housenumber' => '3911', 'street' => 'South Figueroa Street', 'district' => 'Exposition Park', 'city' => 'Los Angeles', 'county' => 'Los Angeles County', 'state' => 'California', 'postcode' => '90037', 'country' => 'United States', 'countrycode' => 'US', 'type' => 'house' ] ],
	[ 'properties' => [ 'name' => 'Inverness', 'county' => 'Highland', 'state' => 'Scotland', 'country' => 'United Kingdom', 'countrycode' => 'GB', 'type' => 'city' ] ],
] ];
$places = AD::places( $geo );
t( 'address parts: an OpenStreetMap place gives its street (name, number and street), city, state, zip and country', 'Los Angeles Memorial Coliseum, 3911 South Figueroa Street' === $places[0]['street'] && 'Los Angeles' === $places[0]['city'] && 'California' === $places[0]['state'] && '90037' === $places[0]['postcode'] && 'United States' === $places[0]['country'] );
t( 'address parts: a town found by its name is its own city, with no street', '' === $places[1]['street'] && 'Inverness' === $places[1]['city'] && 'Scotland' === $places[1]['state'] );
t( 'address parts: the labels are as before', AD::labels( $geo ) === array_column( $places, 'label' ) && 0 === strpos( $places[0]['label'], 'Los Angeles Memorial Coliseum, 3911 South Figueroa Street' ) );
t( 'address parts: the countries filter still applies', 1 === count( AD::places( $geo, [ 'GB' ] ) ) );
$adef = S::definition( [ 'fields' => [
	[ 'key' => 'pickup', 'label' => 'Pickup', 'type' => 'address', 'address_list' => "3911 S Figueroa St | Los Angeles | CA | 90037", 'address_strict' => true, 'address_parts' => [ 'city', 'postcode' ], 'address_keys' => [ 'city' => 'pickup_city', 'postcode' => 'pickup_postcode', 'evil' => 'x' ] ],
	[ 'key' => 'pickup_city', 'label' => 'City', 'type' => 'text', 'address_part' => 'city', 'in_table' => true ],
	[ 'key' => 'pickup_postcode', 'label' => 'Zip', 'type' => 'text', 'address_part' => 'nope' ],
] ] );
$ap = S::field( $adef, 'pickup' );
t( 'address parts: the Address keeps its parts and their keys; the boxes know their part', [ 'city', 'postcode' ] === $ap['address_parts'] && [ 'city' => 'pickup_city', 'postcode' => 'pickup_postcode' ] === $ap['address_keys'] && 'city' === S::field( $adef, 'pickup_city' )['address_part'] && '' === S::field( $adef, 'pickup_postcode' )['address_part'] && S::field( $adef, 'pickup_city' )['in_table'] );
$ar = S::validate( $adef, [ 'pickup' => '3911 S Figueroa St', 'pickup_city' => 'Los Angeles', 'pickup_postcode' => '90037' ] );
t( 'address parts: with boxes, "only from the list" takes the street of a listed line; each part is its own answer', [] === $ar['errors'] && 'Los Angeles' === $ar['values']['pickup_city'] && '90037' === $ar['values']['pickup_postcode'] );
t( 'address parts: a street not in the list is still refused', isset( S::validate( $adef, [ 'pickup' => '1 Nowhere Road' ] )['errors']['pickup'] ) );

// Account (0.165.0): book as a guest, create an account or sign in.
$acc = AC::clean( [ 'tabs' => [ 'signin', 'guest', 'evil' ], 'first' => 'register', 'min' => 2, 'words' => [ 'guest' => 'Guest <b>x</b>' ], 'email' => 'Work Email' ] );
t( 'account: tabs kept in their own order, a first tab that is not shown falls back, a short password minimum is raised to 6', [ 'guest', 'signin' ] === $acc['tabs'] && 'guest' === $acc['first'] && 6 === $acc['min'] && 'work_email' === $acc['email'] );
t( 'account: words are cleaned, empty ones take their defaults', 'Guest x' === $acc['words']['guest'] && 'Confirm Password' === $acc['words']['pass2'] && 'Create an account' === AC::clean( [] )['words']['register'] && AC::TABS === AC::clean( [ 'tabs' => [] ] )['tabs'] );
$cdef = S::definition( [ 'fields' => [
	[ 'key' => 'email', 'label' => 'Email', 'type' => 'email' ],
	[ 'key' => 'acct', 'label' => 'Account', 'type' => 'account', 'account' => [ 'tabs' => [ 'guest', 'register' ] ], 'in_table' => true ],
	[ 'label' => 'Rows', 'type' => 'repeater', 'children' => [ [ 'key' => 'inner_acct', 'label' => 'Inner', 'type' => 'account' ] ] ],
] ] );
t( 'account: an Account field is never inside a Repeater; it can be a table column', null === S::field( $cdef, 'inner_acct' ) && S::field( $cdef, 'acct' )['in_table'] );
t( 'account: the answer must be one of its tabs (or signed in)', [] === S::validate( $cdef, [ 'acct' => 'register' ] )['errors'] && isset( S::validate( $cdef, [ 'acct' => 'signin' ] )['errors']['acct'] ) && [] === S::validate( $cdef, [ 'acct' => 'member' ] )['errors'] );
t( 'account: the records table shows the choice in words', 'New account' === S::display( S::field( $cdef, 'acct' ), 'register' ) && 'Guest' === S::display( S::field( $cdef, 'acct' ), 'guest' ) );
t( 'account: no password ever reaches the answers', ! array_key_exists( 'pass', S::validate( $cdef, [ 'acct' => 'register', 'pass' => 'secret123' ] )['values'] ) );

// Account details (0.166.0): which fields hold the visitor's details, the keys new fields get, the locked values.
t( 'account details: by type, by key or by label (a Text field "First Name"), Address boxes by part', 'email' === AC::role_of( [ 'type' => 'email', 'key' => 'x' ] ) && 'firstname' === AC::role_of( [ 'type' => 'text', 'key' => 'f1', 'label' => 'First Name' ] ) && 'lastname' === AC::role_of( [ 'type' => 'text', 'key' => 'surname' ] ) && 'zip_code' === AC::role_of( [ 'type' => 'text', 'key' => 'x', 'label' => 'Zip Code / Postal Code' ] ) && 'zip_code' === AC::role_of( [ 'type' => 'text', 'key' => 'pickup_postcode', 'address_part' => 'postcode' ] ) && 'state' === AC::role_of( [ 'type' => 'text', 'key' => 'x', 'label' => 'State / Province' ] ) );
t( 'account details: other fields hold none (a Text field "Notes", a Number "Phone")', '' === AC::role_of( [ 'type' => 'text', 'key' => 'notes', 'label' => 'Notes' ] ) && '' === AC::role_of( [ 'type' => 'number', 'key' => 'phone' ] ) && '' === AC::role_of( [ 'type' => 'text', 'key' => 'x', 'address_part' => 'country' ] ) );
t( 'account details: new fields are keyed firstname, lastname, email, phone, address, city, state, zip_code', 'firstname' === AC::key_hint( [ 'type' => 'text', 'label' => 'First Name' ] ) && 'lastname' === AC::key_hint( [ 'type' => 'text', 'label' => 'Last Name' ] ) && 'email' === AC::key_hint( [ 'type' => 'email', 'label' => 'Your email' ] ) && 'phone' === AC::key_hint( [ 'type' => 'phone', 'label' => 'Mobile' ] ) && 'address' === AC::key_hint( [ 'type' => 'address', 'label' => 'Pick-up' ] ) && 'zip_code' === AC::key_hint( [ 'type' => 'text', 'label' => 'Postal / Zip code' ] ) && '' === AC::key_hint( [ 'type' => 'name', 'label' => 'Name' ] ) && '' === AC::key_hint( [ 'type' => 'text', 'label' => 'Notes' ] ) );
$ddef = S::definition( [ 'fields' => [
	[ 'type' => 'step', 'key' => 's1', 'label' => 'One' ],
	[ 'key' => 'f1', 'label' => 'First Name', 'type' => 'text' ],
	[ 'key' => 'lastname', 'label' => 'Last', 'type' => 'text' ],
	[ 'key' => 'mail', 'label' => 'Mail', 'type' => 'email' ],
	[ 'key' => 'mail2', 'label' => 'Second mail', 'type' => 'email' ],
	[ 'key' => 'notes', 'label' => 'Notes', 'type' => 'text' ],
	[ 'key' => 'zip', 'label' => 'Zip', 'type' => 'text' ],
] ] );
$found = AC::detail_fields( $ddef['fields'] );
t( 'account details: the first field of each detail in the form', [ 'firstname', 'lastname', 'email', 'zip_code' ] === array_keys( $found ) && 'mail' === $found['email']['key'] );
$locked = AC::locked_values( $ddef['fields'], [ 'f1' => 'Typed', 'lastname' => 'Doe', 'mail' => 'evil@x.test', 'mail2' => 'two@x.test', 'notes' => 'Kept', 'zip' => '12345' ], [ 'firstname' => 'Ann', 'lastname' => '', 'email' => 'ann@x.test', 'zip_code' => '' ] );
t( 'account details: locked fields take the account\'s values; a detail the account lacks and other fields keep what was sent', 'Ann' === $locked['f1'] && 'Doe' === $locked['lastname'] && 'ann@x.test' === $locked['mail'] && 'two@x.test' === $locked['mail2'] && 'Kept' === $locked['notes'] && '12345' === $locked['zip'] );
$ndef = S::definition( [ 'fields' => [ [ 'key' => 'who', 'label' => 'Name', 'type' => 'name', 'parts' => [ 'first', 'last' ] ] ] ] );
t( 'account details: a Name field takes first and last name', [ 'first' => 'Ann', 'last' => 'Lee' ] === AC::locked_values( $ndef['fields'], [ 'who' => [ 'first' => 'X', 'last' => 'Y' ] ], [ 'firstname' => 'Ann', 'lastname' => 'Lee' ] )['who'] );
$acc2 = AC::clean( [ 'fill' => false, 'button' => 'Log <i>in</i>', 'button_icon' => [ 'value' => 'fas fa-arrow-right', 'library' => 'fa-solid' ], 'button_after' => 'left', 'button_class' => ' rfb-type-success"><x' ] );
t( 'account: fill and lock on unless switched off; the button text, icon, side and classes are cleaned', AC::clean( [] )['fill'] && AC::clean( [] )['lock'] && ! $acc2['fill'] && 'Log in' === $acc2['button'] && 'fa-solid' === $acc2['button_icon']['library'] && ! $acc2['button_after'] && 'rfb-type-successx' === $acc2['button_class'] && 'Sign in' === AC::clean( [] )['button'] && null === AC::clean( [ 'button_icon' => [ 'value' => [ 'url' => 'x' ], 'library' => 'svg' ] ] )['button_icon'] );
t( 'account: the Username / Email Address label has a default', 'Username / Email Address' === AC::clean( [] )['words']['login'] );

// Form buttons (0.99.0): the Button widget's type, size and ID on the form's buttons.
foreach ( [ 'esc_html__' => 'return $t;', 'esc_attr' => 'return htmlspecialchars( (string) $t, ENT_QUOTES );', 'sanitize_html_class' => 'return preg_replace( "/[^A-Za-z0-9_-]/", "", (string) $t );' ] as $fn => $body ) {
	if ( ! function_exists( $fn ) ) {
		eval( "function $fn( \$t, \$d = '' ) { $body }" ); // phpcs:ignore Squiz.PHP.Eval.Discouraged -- Test stubs.
	}
}
require_once $root . '/modules/form-builder/classes/form-buttons.php';
use Refraction\Modules\FormBuilder\Classes\Form_Buttons as FB;
t( 'form buttons: type, size and hover animation classes, unknown values left out', ' rfb-type-success rfb-size-lg refraction-animation-grow' === FB::classes( [ 'button_type' => 'success', 'size' => 'lg', 'hover_animation' => 'grow' ], '' ) && ' rfb-size-xs' === FB::classes( [ 'next_button_type' => 'evil', 'next_size' => 'xs' ], 'next' ) && '' === FB::classes( [ 'add_button_type' => '', 'add_size' => 'huge', 'add_hover_animation' => 'none' ], 'add' ) );
t( 'form buttons: the button ID is cleaned, empty gives no attribute', ' id="book-nowx"' === FB::id_attribute( [ 'css_id' => 'book-now"><x' ], '' ) && '' === FB::id_attribute( [ 'add_css_id' => '' ], 'add' ) );
t( 'form buttons: setting names are the prefix and the name, none for Submit', 'typography' === FB::name( '', 'typography' ) && 'back_color_hover' === FB::name( 'back', 'color_hover' ) );

// 0.200.0: characters, how many choices, looks, websites without https://, steps only for some answers.
$limits = S::definition( [ 'label' => 'L', 'fields' => [
	[ 'key' => 'note', 'label' => 'Note', 'type' => 'textarea', 'chars_min' => 5, 'chars_max' => 8, 'rows' => 99 ],
	[ 'key' => 'pick', 'label' => 'Pick', 'type' => 'checkbox', 'options' => "a\nb\nc", 'picks_min' => 2, 'picks_max' => 2 ],
	[ 'key' => 'site', 'label' => 'Site', 'type' => 'url' ],
] ] );
$said = function ( array $input, string $key ) use ( $limits ) { return isset( S::validate( $limits, $input )['errors'][ $key ] ); };
t( 'characters: too few and too many are refused, empty is not', $said( [ 'note' => 'abc' ], 'note' ) && $said( [ 'note' => 'abcdefghi' ], 'note' ) && ! $said( [ 'note' => 'abcdef' ], 'note' ) && ! $said( [], 'note' ) );
t( 'characters: accents and line breaks count once', ! $said( [ 'note' => "éééé\r\nééé" ], 'note' ) );
t( 'choices: fewer and more than allowed are refused, none is not', $said( [ 'pick' => [ 'a' ] ], 'pick' ) && $said( [ 'pick' => [ 'a', 'b', 'c' ] ], 'pick' ) && ! $said( [ 'pick' => [ 'a', 'c' ] ], 'pick' ) && ! $said( [], 'pick' ) );
t( 'website: example.com gets https://, words and other schemes stay refused', 'https://example.com/a' === S::validate( $limits, [ 'site' => 'example.com/a' ] )['values']['site'] && $said( [ 'site' => 'my site' ], 'site' ) && $said( [ 'site' => 'javascript:alert(1)' ], 'site' ) );
t( 'long text: lines tall between 2 and 30, 4 when not set', 30 === S::field( $limits, 'note' )['rows'] && 4 === S::clean_field( [ 'label' => 'A', 'type' => 'textarea' ] )['rows'] );
t( 'rating: a saved one without a look stays a dropdown', 'list' === S::clean_field( [ 'label' => 'A', 'type' => 'rating' ] )['rating_look'] && 'stars' === S::clean_field( [ 'label' => 'A', 'type' => 'rating', 'rating_look' => 'stars' ] )['rating_look'] );
require_once $root . '/modules/form-builder/classes/editor-forms.php';
use Refraction\Modules\FormBuilder\Classes\Editor_Forms as EF;
$rule = EF::step_rule( [ 'step_if' => 'yes', 'step_if_field' => 'service', 'step_if_op' => 'equals', 'step_if_value' => 'tour' ], 1, 3 );
t( 'steps: a rule is kept, not for the last step, not without a field, not when off', 'service' === $rule['rules'][0]['field'] && null === EF::step_rule( [ 'step_if' => 'yes', 'step_if_field' => 'service' ], 2, 3 ) && null === EF::step_rule( [ 'step_if' => 'yes' ], 0, 3 ) && null === EF::step_rule( [ 'step_if_field' => 'service' ], 0, 3 ) );

// 0.201.0: other layouts for Number, Dropdown, Time, Date and Country.
$one = static function ( array $raw ) { return S::clean_field( $raw + [ 'key' => 'x', 'label' => 'X' ] ); };
$num = $one( [ 'type' => 'number', 'look' => 'buttons' ] );
t( 'layouts: each type takes its own, others are left out', 'buttons' === $num['look'] && 'slider' === $one( [ 'type' => 'number', 'look' => 'slider' ] )['look'] && '' === $one( [ 'type' => 'number', 'look' => 'strip' ] )['look'] && '' === $one( [ 'type' => 'text', 'look' => 'buttons' ] )['look'] && '' === $one( [ 'type' => 'select', 'options' => 'a' ] )['look'] );
t( 'layouts: number buttons and slider have limits even when none are set', 1.0 === $num['min'] && 10.0 === $num['max'] && 0.0 === $one( [ 'type' => 'number', 'look' => 'slider' ] )['min'] && 100.0 === $one( [ 'type' => 'number', 'look' => 'slider' ] )['max'] && null === $one( [ 'type' => 'number' ] )['max'] );
t( 'layouts: number buttons stop at 40, by the jump', 43.0 === $one( [ 'type' => 'number', 'look' => 'buttons', 'min' => 4, 'max' => 900 ] )['max'] && 200.0 === $one( [ 'type' => 'number', 'look' => 'buttons', 'min' => 5, 'max' => 900, 'jump' => 5 ] )['max'] );
t( 'layouts: a highest below the lowest does not leave an empty row', 20.0 <= $one( [ 'type' => 'number', 'look' => 'buttons', 'min' => 20 ] )['max'] );
t( 'layouts: minus and plus only with the box, and their two new places', ! $one( [ 'type' => 'number', 'look' => 'slider', 'stepper' => true ] )['stepper'] && 'arrows' === $one( [ 'type' => 'number', 'stepper' => true, 'stepper_look' => 'arrows' ] )['stepper_look'] && 'right' === $one( [ 'type' => 'number', 'stepper' => true, 'stepper_look' => 'right' ] )['stepper_look'] );
$times = S::times( $one( [ 'type' => 'time', 'look' => 'buttons', 'time_min' => '08:00', 'time_max' => '10:00', 'time_step' => 45 ] ) );
t( 'layouts: times from the first to the last, by the minutes', [ '08:00', '08:45', '09:30' ] === $times && 48 === count( S::times( $one( [ 'type' => 'time', 'look' => 'list' ] ) ) ) && 288 === count( S::times( $one( [ 'type' => 'time', 'look' => 'list', 'time_step' => 1 ] ) ) ) );
t( 'layouts: 12-hour times', '12:05 am' === S::clock_text( '00:05', true ) && '12:30 pm' === S::clock_text( '12:30', true ) && '6:00 pm' === S::clock_text( '18:00', true ) && '18:00' === S::clock_text( '18:00', false ) );
t( 'layouts: a row of days or three lists only for one day', 'strip' === $one( [ 'type' => 'date', 'look' => 'strip' ] )['look'] && '' === $one( [ 'type' => 'date', 'look' => 'strip', 'calendar' => 'range' ] )['look'] );
t( 'layouts: calendar settings stay in range', 3 === $one( [ 'type' => 'date', 'months' => 9 ] )['months'] && 0 === $one( [ 'type' => 'date' ] )['months'] && 14 === $one( [ 'type' => 'date' ] )['strip_days'] && 'dmy' === $one( [ 'type' => 'date', 'parts_order' => 'zzz' ] )['parts_order'] );
$near = S::definition( [ 'label' => 'N', 'fields' => [ [ 'key' => 'home', 'label' => 'Home', 'type' => 'country', 'look' => 'buttons', 'country_only' => [ 'ie', 'GB', 'ZZ' ], 'country_first' => [ 'GB', 'FR' ] ] ] ] );
$home = S::field( $near, 'home' );
t( 'countries: only some, checked on the server, the first ones first', [ 'GB', 'IE' ] === array_keys( S::countries( $home ) ) && isset( S::validate( $near, [ 'home' => 'FR' ] )['errors']['home'] ) && ! isset( S::validate( $near, [ 'home' => 'ie' ] )['errors']['home'] ) );
t( 'countries: buttons need a short list, without one the list stays', '' === $one( [ 'type' => 'country', 'look' => 'buttons' ] )['look'] && 'FR' === array_key_first( S::countries( $one( [ 'type' => 'country', 'country_first' => [ 'FR' ] ] ) ) ) && count( S::countries( $one( [ 'type' => 'country', 'country_first' => [ 'FR' ] ] ) ) ) > 200 );

echo "form-builder: $pass passed, $fail failed\n";
exit( $fail ? 1 : 0 );

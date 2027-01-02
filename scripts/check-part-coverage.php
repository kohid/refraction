<?php
/**
 * Guard for the shared parts rule (0.192.1): a widget that reuses a core widget (Button, Heading, Text Editor, Icon
 * List...) through Part_Controls::add() must carry ALL of that core widget's settings. This lists, for every use, the
 * core sections taken, the core sections not taken, and every core setting left out (`exclude`), and FAILS when a
 * setting is left out without a reason below. Content Text once left out Icon List's Icon View, Shape and Icon
 * Animation; this is what catches that.
 *
 *   php -d memory_limit=2G /tmp/rsite-dl/wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/check-part-coverage.php [OUT.md]
 *
 * Writes docs/refraction/shared-parts-coverage.md (or OUT.md). Exits with status 1 on a failure.
 * Adding a reason here needs a real one: the host widget has its own setting that does the same job.
 */

use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Plugin;

wp_set_current_user( 1 );
set_current_screen( 'dashboard' );

$out = $args[0] ?? dirname( __DIR__ ) . '/docs/refraction/shared-parts-coverage.md';
$out = '/' === $out[0] ? $out : getcwd() . '/' . $out;

// Core settings a host may leave out, and why. Only settings the host widget does itself.
$reasons = [
	'text' => 'the host has its own words for the button (a slide\'s, a status\'s)',
	'link' => 'the host has its own link for it',
	'button_css_id' => 'the host element has its own CSS ID',
	'selected_icon' => 'the host draws its own fixed icons (Records Table toolbar, a status\'s icon)',
	'align' => 'the host widget\'s own Alignment places it',
	'icon_align' => 'the host widget\'s own Alignment places it',
	'icon_list' => 'the host\'s rows are the items (repeaters cannot nest)',
	'image' => 'the host supplies the picture',
	'editor' => 'the host\'s rows carry the text',
	'box_read_more_style' => 'the host\'s Read More button is the Button widget (Button Look, and the Button\'s Style settings)',
	'box_read_more_icon' => 'the host\'s Read More button is the Button widget (its Icon)',
];

// Core sections a host may not take, and why (a host that has a section of the same id, added by a shared module
// such as Highlight Words, passes by itself).
$section_reasons = [
	'button' => [
		'section_button' => 'the host takes the button\'s style only; its words and link are the host\'s',
		'section_style' => 'the host takes the button\'s content only, its style in another part',
		'section_style_icon' => 'the host takes the button\'s content only, its style in another part',
		'section_rfb_swap' => 'Form Builder answer swaps are for whole widgets',
		'section_rf_hl' => 'Highlight Words is for whole widgets',
		'section_rf_dual_style' => 'Highlighted Text is for whole widgets',
	],
	'heading' => [ 'section_rfb_swap' => 'Form Builder answer swaps are for whole widgets' ],
	'text-editor' => [ 'section_rfb_swap' => 'Form Builder answer swaps are for whole widgets' ],
	'icon-list' => [ 'section_icon' => 'each of the host\'s Icon List rows has Layout, Apply Link On, Icon View and Shape (the owner, 0.232.0)', 'section_rfb_swap' => 'Form Builder answer swaps are for whole widgets' ],
	'icon' => [ 'section_rfb_swap' => 'Form Builder answer swaps are for whole widgets' ],
	'image' => [ 'section_rfb_swap' => 'Form Builder answer swaps are for whole widgets' ],
];

// Known gaps, still to build: reported as PENDING (not a failure, never hidden). Empty this as they are built.
$pending = [
	'content-text' => [
		'heading' => [ 'section_title' => 'Size, Dual Heading (Highlighted Text, Text After, New Line) per heading', 'section_rf_pill' => 'Show As A Pill Label' ],
		'text-editor' => [
			'section_editor' => 'the Text Editor element: Columns, Drop Cap, Long Text, Tooltip (the Paragraph has Columns)', 'section_drop_cap' => 'Drop Cap style', 'section_style_read_more' => 'Show more toggle style', 'section_style_box_tooltip' => 'Tooltip style',
			'drop_cap' => 'Drop Cap', 'rfcat_drop_cap' => 'Drop Cap', 'box_description_display' => 'Long Text: cut to lines', 'rfcat_box_description_display' => 'Long Text',
			'box_description_lines' => 'Long Text: lines', 'box_read_more' => 'Show More Toggle', 'box_read_more_text' => 'Show More Text', 'box_read_less_text' => 'Show Less Text',
			'box_read_more_style' => 'Toggle Style', 'box_read_more_icon' => 'Toggle Icon', 'box_description_full_tooltip' => 'Full Text In A Tooltip', 'rfcat_box_description_full_tooltip' => 'Tooltip',
			'box_tooltip_trigger' => 'Tooltip Trigger Text', 'box_tooltip_trigger_icon' => 'Trigger Icon', 'box_tooltip_position' => 'Tooltip Position',
		],
	],
];

Part_Controls::$uses = [];

foreach ( Plugin::$instance->widgets_manager->get_widget_types() as $widget ) {
	$widget->get_controls();
}

// One row per part: a widget, the core widget and the prefix, with every add() for it together.
$parts = [];

foreach ( Part_Controls::$uses as $use ) {
	$key = $use['widget'] . '|' . $use['source'] . '|' . $use['prefix'];
	$parts[ $key ] = $parts[ $key ] ?? [ 'widget' => $use['widget'], 'source' => $use['source'], 'prefix' => $use['prefix'], 'sections' => [], 'exclude' => [] ];
	$parts[ $key ]['sections'] = array_values( array_unique( array_merge( $parts[ $key ]['sections'], $use['sections'] ) ) );
	$parts[ $key ]['exclude'][] = [ $use['sections'], $use['exclude'] ];
}

$failures = [];
$open = [];
$lines = [
	'# Shared parts coverage',
	'',
	'Generated by `scripts/check-part-coverage.php` (do not edit by hand). Every widget that reuses a core widget\'s',
	'settings through `Part_Controls::add()`, and what of the core widget it does not carry, with the reason. Anything',
	'left out without a reason fails the check; known gaps are listed as PENDING until built. A reused part carries ALL',
	'the core widget\'s settings, including the ones Refraction added (see `widget-features.md`).',
	'',
	'| Widget | Core widget (prefix) | Core sections taken | Not carried (reason) |',
	'|---|---|---|---|',
];

foreach ( $parts as $part ) {
	$source = Part_Controls::source( $part['source'] );
	$host = Plugin::$instance->widgets_manager->get_widget_types( $part['widget'] );
	$host_controls = $host ? $host->get_controls() : [];
	$gaps = $pending[ $part['widget'] ][ $part['source'] ] ?? [];
	$notes = [];
	$note = function ( string $name, string $what ) use ( &$notes, &$failures, &$open, $gaps, $part, $reasons, $section_reasons, $host_controls ) {
		// The host carries the very setting itself, once for the whole widget (Content Text's Read More, 0.203.0).
		if ( 'setting' === $what && isset( $host_controls[ $name ] ) ) {
			$notes[] = '`' . $name . '` (the widget has it, for all of its text)';

			return;
		}

		$reason = 'section' === $what ? ( $section_reasons[ $part['source'] ][ $name ] ?? null ) : ( $reasons[ $name ] ?? null );

		if ( null !== $reason ) {
			$notes[] = '`' . $name . '` (' . $reason . ')';
		} elseif ( isset( $gaps[ $name ] ) ) {
			$notes[] = '`' . $name . '` (**PENDING**: ' . $gaps[ $name ] . ')';
			$open[] = $part['widget'] . ' > ' . $part['source'] . ' (' . $part['prefix'] . ') > ' . $name . ': ' . $gaps[ $name ];
		} else {
			$notes[] = '`' . $name . '` (**NO REASON**)';
			$failures[] = $part['widget'] . ' does not carry ' . $part['source'] . ' > ' . $name;
		}
	};

	foreach ( $source as $id => $control ) {
		// A retired section only keeps older pages working; nothing new offers it.
		if ( 'section' === ( $control['type'] ?? '' ) && empty( $control['rf_retired'] ) && ! in_array( $id, $part['sections'], true ) ) {
			if ( isset( $host_controls[ $id ] ) ) {
				$notes[] = '`' . $id . '` (the widget has its own, from a shared module)';
			} else {
				$note( (string) $id, 'section' );
			}
		}
	}

	$left_out = [];

	foreach ( $part['exclude'] as list( $sections, $exclude ) ) {
		foreach ( $source as $id => $control ) {
			if ( 'section' === ( $control['type'] ?? '' ) || ! in_array( $control['section'] ?? '', $sections, true ) ) {
				continue;
			}

			foreach ( [ $id, (string) ( $control['parent'] ?? $id ) ] as $name ) {
				if ( in_array( $name, $exclude, true ) ) {
					$left_out[ $name ] = true;
				}
			}
		}
	}

	foreach ( array_keys( $left_out ) as $name ) {
		$note( (string) $name, 'setting' );
	}

	$lines[] = sprintf( '| %s | %s (`%s`) | %s | %s |', $part['widget'], $part['source'], $part['prefix'], implode( ', ', $part['sections'] ), $notes ? implode( '; ', $notes ) : 'nothing' );
}

if ( $open ) {
	$lines[] = '';
	$lines[] = '## PENDING (known gaps, to build)';
	$lines[] = '';

	foreach ( $open as $gap ) {
		$lines[] = '- ' . $gap;
	}
}

file_put_contents( $out, implode( "\n", $lines ) . "\n" );
WP_CLI::log( sprintf( '%d parts written to %s; %d pending gap(s)', count( $parts ), $out, count( $open ) ) );

if ( $failures ) {
	WP_CLI::error( "core settings left out without a reason:\n  " . implode( "\n  ", $failures ) );
}

WP_CLI::success( 'every reused core widget carries all its settings (or a reason is written)' );

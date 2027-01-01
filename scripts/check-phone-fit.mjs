#!/usr/bin/env node
/**
 * Widgets take the room their content needs (0.221.2), SQLite test site, Chromium.
 *
 * Containers used to wrap on phones in both directions. A column that wraps asks each widget for its height before it
 * knows its width, so a grid of shaped pictures inside Dynamic Tabs, Accordion, Timeline … was given too little room and
 * the next widget lay over it.
 * - site: every widget that holds containers, each with a 2 by 2 grid of shaped boxes, at 390, 820 and 1280: nothing
 *   reaches below the widget's own box, and what follows starts after it;
 * - a row still wraps on a phone, a column does not, and a Wrap chosen by hand is kept in both;
 * - Edit Mode, phone size: Dynamic Tabs the same, in every layout.
 *
 * Usage: node scripts/check-phone-fit.mjs [--site /tmp/site] [--port 8777] [--shots /tmp/phone-fit]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8777' ) }`;
const SHOTS = arg( 'shots', '/tmp/phone-fit' );
mkdirSync( SHOTS, { recursive: true } );

let failures = 0;
const check = ( name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass ? '' : ` -- ${ String( evidence ).slice( 0, 400 ) }` }` );
};

// Widgets that show their containers on the page itself (the others open over it, or belong to a form).
const php = `<?php
$id = fn() => substr( md5( uniqid( '', true ) . mt_rand() ), 0, 7 );
$w = fn( $t, $s = [], $k = [] ) => [ 'id' => $id(), 'elType' => 'widget', 'widgetType' => $t, 'settings' => $s ?: new stdClass(), 'elements' => $k ];
$c = fn( $k, $s = [] ) => [ 'id' => $id(), 'elType' => 'container', 'settings' => $s + [ 'content_width' => 'full' ], 'elements' => $k ];
$grid = '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">' . str_repeat( '<div style="aspect-ratio:4/5;background:#9bc"></div>', 4 ) . '</div>';
$save = function ( $title, $data ) {
	$p = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => $title ] );
	foreach ( [ '_refraction_edit_mode' => 'builder', '_refraction_template_type' => 'wp-page', '_wp_page_template' => 'refraction_canvas' ] as $k => $v ) { update_post_meta( $p, $k, $v ); }
	update_post_meta( $p, '_refraction_data', wp_slash( wp_json_encode( $data ) ) );
	return $p;
};
$list = [];
foreach ( [ 'tabs', 'strip', 'accordion', 'dropdown' ] as $l ) { $list[] = [ 'refraction-dynamic-tabs', [ 'layout' => $l, 'layout_tablet' => $l, 'layout_mobile' => $l ], $l ]; }
foreach ( \\Refraction\\Plugin::$instance->widgets_manager->get_widget_types() as $n => $o ) {
	if ( $o instanceof \\Refraction\\Modules\\NestedElements\\Base\\Widget_Nested_Base && ! preg_match( '/dynamic-tabs|steps$|off-canvas|mega-menu|sidebar-panel|choice|field/', $n ) ) { $list[] = [ $n, [], '' ]; }
}
$list[] = [ 'refraction-connector-steps', [], '' ];
$out = [];
foreach ( $list as [ $n, $s, $l ] ) {
	$o = \\Refraction\\Plugin::$instance->widgets_manager->get_widget_types( $n );
	if ( ! $o ) { continue; }
	$m = new ReflectionMethod( $o, 'get_default_children_elements' ); $m->setAccessible( true );
	$kids = array_map( fn() => $c( [ $w( 'html', [ 'html' => $grid ] ) ] ), (array) $m->invoke( $o ) );
	if ( ! $kids ) { continue; }
	$out[] = [ 'id' => $save( "Fit $n $l", [ $c( [ $w( 'heading', [ 'title' => 'Before' ] ), $w( $n, $s, $kids ), $w( 'heading', [ 'title' => 'After' ] ) ], [ 'content_width' => 'boxed' ] ) ] ), 'name' => $n, 'layout' => $l ];
}
$two = [ $w( 'heading', [ 'title' => 'One', '_element_width' => 'initial', '_element_custom_width' => [ 'unit' => 'px', 'size' => 250 ] ] ), $w( 'heading', [ 'title' => 'Two', '_element_width' => 'initial', '_element_custom_width' => [ 'unit' => 'px', 'size' => 250 ] ] ) ];
$flex = $save( 'Fit directions', [ $c( $two, [ '_element_id' => 'row', 'flex_direction' => 'row' ] ), $c( $two, [ '_element_id' => 'plain' ] ), $c( $two, [ '_element_id' => 'col', 'flex_direction' => 'column' ] ), $c( $two, [ '_element_id' => 'rowcol', 'flex_direction' => 'row', 'flex_direction_mobile' => 'column' ] ), $c( $two, [ '_element_id' => 'colrow', 'flex_direction' => 'column', 'flex_direction_mobile' => 'row' ] ), $c( $two, [ '_element_id' => 'chosen', 'flex_direction' => 'column', 'flex_wrap_mobile' => 'wrap' ] ), $c( $two, [ '_element_id' => 'still', 'flex_direction' => 'row', 'flex_wrap_mobile' => 'nowrap' ] ) ] );
echo 'JSON' . wp_json_encode( [ 'pages' => $out, 'flex' => $flex ] );`;
const file = join( SHOTS, 'pages.php' );
writeFileSync( file, php );
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', '/tmp/rsite-dl/wpcli.phar', '--allow-root', `--path=${ join( SITE, 'wordpress' ) }`, ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } );
const made = JSON.parse( wp( 'eval-file', file ).split( 'JSON' ).pop() );

/** How far the content reaches below the widget, and where the heading after it starts. Runs in the page. */
const fit = ( name ) => {
	const el = document.querySelector( `[data-widget_type^="${ name }."]` );
	if ( ! el ) {
		return null;
	}
	const top = el.getBoundingClientRect().top;
	let low = 0;
	el.querySelectorAll( '*' ).forEach( ( x ) => {
		const r = x.getBoundingClientRect();
		if ( r.width && r.height && 'hidden' !== getComputedStyle( x ).visibility ) {
			low = Math.max( low, r.bottom - top );
		}
	} );
	const after = [ ...document.querySelectorAll( '[data-widget_type^="heading."]' ) ].pop().getBoundingClientRect().top - top;
	return { box: el.offsetHeight, low: Math.round( low ), after: Math.round( after ), wide: document.documentElement.scrollWidth - innerWidth };
};

const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium' } );
const errors = [];
try {
	const todo = [ ...made.pages ];
	await Promise.all( [ 1, 2 ].map( async () => {
		const p = await browser.newPage( { reducedMotion: 'reduce' } );
		p.on( 'pageerror', ( e ) => errors.push( e.message ) );
		while ( todo.length ) {
			const { id, name, layout } = todo.shift();
			const bad = [];
			for ( const width of [ 390, 820, 1280 ] ) {
				await p.setViewportSize( { width, height: 844 } );
				await p.goto( `${ BASE }/?page_id=${ id }` );
				await p.waitForTimeout( 350 );
				const r = await p.evaluate( fit, name );
				if ( ! r || r.low > r.box + 3 || r.after < r.low - 3 || r.wide > 0 ) {
					bad.push( `${ width }: ${ JSON.stringify( r ) }` );
				}
				if ( 390 === width && 'refraction-dynamic-tabs' === name ) {
					await p.screenshot( { path: join( SHOTS, `phone-${ layout }.png` ), fullPage: true } );
				}
			}
			check( `${ name }${ layout ? ` (${ layout })` : '' } has room for what it holds, on a phone, a tablet and a computer`, ! bad.length, bad.join( ' ' ) );
		}
		await p.close();
	} ) );

	const p = await browser.newPage( { viewport: { width: 390, height: 844 } } );
	await p.goto( `${ BASE }/?page_id=${ made.flex }` );
	const wrap = await p.evaluate( () => Object.fromEntries( [ 'row', 'plain', 'col', 'rowcol', 'colrow', 'chosen', 'still' ].map( ( id ) => [ id, getComputedStyle( document.getElementById( id ) ).flexWrap ] ) ) );
	check( 'on a phone a row wraps, also one that is a row only there', 'wrap' === wrap.row && 'wrap' === wrap.colrow, JSON.stringify( wrap ) );
	check( 'a column does not, also one that is a column only there', 'nowrap' === wrap.plain && 'nowrap' === wrap.col && 'nowrap' === wrap.rowcol, JSON.stringify( wrap ) );
	check( 'the Wrap chosen by hand is kept', 'wrap' === wrap.chosen && 'nowrap' === wrap.still, JSON.stringify( wrap ) );
	await p.close();

	const ed = await browser.newPage( { viewport: { width: 1440, height: 900 } } );
	await ed.goto( `${ BASE }/wp-login.php` );
	await ed.fill( '#user_login', 'admin' );
	await ed.fill( '#user_pass', 'admin' );
	await Promise.all( [ ed.waitForURL( /wp-admin/ ), ed.click( '#wp-submit' ) ] );
	await ed.goto( `${ BASE }/wp-admin/post.php?post=${ made.pages[ 0 ].id }&action=refraction`, { waitUntil: 'domcontentloaded' } );
	await ed.waitForFunction( () => window.$e && window.refraction?.$preview?.[ 0 ]?.contentDocument?.querySelector( '.rf-dt__panel' ), null, { timeout: 60000 } );
	await ed.waitForFunction( () => refraction.documents?.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 60000 } );
	const pv = await ( await ed.$( '#refraction-preview-iframe' ) ).contentFrame();
	// "Mobile" opens at 768 px; a phone is phone_sm (393). The panel sets its own size when it opens, so ask until it is one.
	for ( let i = 0; i < 15 && await pv.evaluate( () => innerWidth ) > 500; i++ ) {
		await ed.evaluate( () => $e.run( 'panel/change-device-mode', { device: 'phone_sm' } ) );
		await ed.waitForTimeout( 1200 );
	}
	for ( const layout of [ 'tabs', 'strip', 'accordion', 'dropdown' ] ) {
		await ed.evaluate( ( value ) => {
			const view = refraction.getPreviewContainer().children[ 0 ].children[ 1 ];
			$e.run( 'document/elements/settings', { container: view, settings: { layout_mobile: value } } );
		}, layout );
		await ed.waitForTimeout( 1200 );
		const r = await pv.evaluate( fit, 'refraction-dynamic-tabs' );
		const wide = await pv.evaluate( () => innerWidth );
		check( `Edit Mode at phone size: Dynamic Tabs (${ layout }) has room for what it holds`, r && wide < 500 && r.low <= r.box + 3 && r.after >= r.low - 3, `${ wide } ${ JSON.stringify( r ) }` );
	}
	await ed.screenshot( { path: join( SHOTS, 'editor-phone.png' ) } );
	check( 'no script errors', ! errors.length, errors.join( ' | ' ) );
} catch ( e ) {
	check( `the check itself: ${ e.message.split( '\n' )[ 0 ] }`, false );
} finally {
	await browser.close();
	wp( 'post', 'delete', '--force', ...made.pages.map( ( x ) => String( x.id ) ), String( made.flex ) );
}
console.log( failures ? `${ failures } failed` : 'all passed' );
process.exit( failures ? 1 : 0 );

#!/usr/bin/env node
/**
 * Records Table styling (0.170.0, SQLite test site, Chromium).
 *
 * A Cleans collection whose Services field is a Choices (many) field with 7 picks on a record.
 * On the site, signed in:
 * - A "Choices" column as badges shows 3 picks and "+4 more"; the button shows all 7 (and "Show less") without
 *   choosing the row; a second Choices column shows a list (one per line); a third shows text with commas.
 * - Style settings reach their parts: choice badges (background, radius), header line, main and second lines,
 *   reference color, search / dropdown / date fields (background, radius), the toolbar and pager buttons (the Button
 *   widget's part: background and text color) and the Export CSV button (its own part), striped rows, table layout,
 *   a table height with a header that stays in view, the page bar.
 * - Phone (390 px): rows as cards, nothing wider than the screen, a tap on "+4 more" opens the rest.
 * In Edit Mode (a Dashboard template): the table shows the choices; a changed badge color and a column changed to
 * a list show at once.
 *
 * Usage: node scripts/check-records-table-style.mjs [--site /tmp/rf-rec-site] [--port 8982] [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-rec-site' );
const PORT = arg( 'port', '8982' );
const SHOTS = arg( 'shots', '/tmp/rt-style-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 700 ) }` }` );
};
const wp = ( args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8' } );
const php = ( code ) => wp( [ 'eval', code ] ).trim();
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

let uid = 0;
const id = () => 'rs' + ( ++uid ).toString( 16 ).padStart( 5, '0' );

const SERVICES = [ 'Laundry', 'Oven', 'Windows', 'Fridge', 'Carpets', 'Balcony', 'Ironing' ];

function seed() {
	php( `
		$c = new Refraction\\Modules\\FormBuilder\\Classes\\Collections();
		if ( ! $c->get( 'cleans' ) ) {
			$opts = array_map( function ( $l ) { return [ 'label' => $l, 'value' => strtolower( $l ) ]; }, json_decode( '${ JSON.stringify( SERVICES ) }', true ) );
			$c->save( [
				'label' => 'Cleans', 'slug' => 'cleans',
				'statuses' => [ [ 'key' => 'pending', 'label' => 'Pending', 'color' => 'warning' ] ],
				'default_status' => 'pending',
				'fields' => [
					[ 'type' => 'text', 'label' => 'Customer', 'key' => 'customer' ],
					[ 'type' => 'text', 'label' => 'Phone', 'key' => 'phone' ],
					[ 'type' => 'checkbox', 'label' => 'Services', 'key' => 'services', 'options' => $opts ],
				],
			] );
			$d = $c->get( 'cleans' );
			$r = new Refraction\\Modules\\FormBuilder\\Classes\\Records();
			$all = array_column( $opts, 'value' );
			foreach ( [ 'Aileen', 'Jamie', 'Morag', 'Calum' ] as $i => $n ) {
				$r->insert( $d, [ 'customer' => $n, 'phone' => '0770090000' . $i, 'services' => 0 === $i ? $all : array_slice( $all, 0, 2 ) ], 'pending' );
			}
		}
	` );
}

const COLUMNS = [
	{ _id: 'c1', col_label: 'Reference', col_type: 'reference', col_field: '' },
	{ _id: 'c2', col_label: 'Customer', col_type: 'text', col_field: 'customer', col_sub: 'phone' },
	{ _id: 'c3', col_label: 'Services', col_type: 'choices', col_field: 'services', col_look: 'badges', col_max: 3 },
	{ _id: 'c4', col_label: 'Services list', col_type: 'choices', col_field: 'services', col_look: 'list', col_max: 0 },
	{ _id: 'c5', col_label: 'Services text', col_type: 'choices', col_field: 'services', col_look: 'text', col_max: 0 },
];

const STYLE = {
	chip_bg: '#ffe8cc', chip_radius: { unit: 'px', size: 4 }, head_line: '#ff0000', head_line_width: { unit: 'px', size: 3 },
	main_color: '#112233', sub_color: '#778899', ref_color: '#aa00aa', input_bg: '#f0fff0', input_radius: { unit: 'px', size: 2 },
	tbtn_background_color: '#003366', tbtn_button_text_color: '#ffffff', xbtn_background_color: '#cc3300',
	row_stripe: '#fafafa', table_layout: 'fixed', head_sticky: 'yes', table_height: { unit: 'px', size: 220 }, foot_bg: '#eeeeee',
};

const table = ( settings = {} ) => ( {
	id: id(), elType: 'widget', widgetType: 'refraction-records-table',
	settings: { collection: 'cleans', access: 'admins', per_page: 10, title: 'Cleans', show_count: 'yes', columns: COLUMNS, orderby: '_created', order: 'asc',
		tool_search: 'yes', tool_status: 'yes', tool_dates: 'yes', tool_refresh: 'yes', tool_export: 'yes', reorder: '', cards_on_phone: 'yes', ...settings },
	elements: [],
} );

function page( title, elements ) {
	const pid = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] ).trim();
	wp( [ 'post', 'meta', 'update', pid, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', pid, '--page_template=refraction_canvas' ] );
	return { id: pid, url: `${ BASE }/?page_id=${ pid }` };
}

const look = ( p ) => p.evaluate( () => {
	const q = ( s ) => document.querySelector( s );
	const cs = ( s, prop ) => ( q( s ) ? getComputedStyle( q( s ) )[ prop ] : null );
	const first = q( '.rf-rt tbody tr.rf-rec-row' );
	const cell = ( i ) => first?.querySelector( `td[data-col="${ i }"]` );
	const visible = ( el ) => [ ...el.querySelectorAll( '.rf-rec-choice' ) ].filter( ( c ) => 'none' !== getComputedStyle( c ).display ).map( ( c ) => c.textContent.trim() );
	return {
		badges: cell( 2 ) ? visible( cell( 2 ) ) : null,
		listDir: cell( 3 ) ? getComputedStyle( cell( 3 ).querySelector( '.rf-rec-choices' ) ).flexDirection : null,
		list: cell( 3 ) ? visible( cell( 3 ) ) : null,
		text: cell( 4 )?.textContent.replace( /\s+/g, ' ' ).trim(),
		chipBg: cs( '.rf-rec-choices.is-badges .rf-rec-choice:not(.is-more)', 'backgroundColor' ),
		chipRadius: cs( '.rf-rec-choices.is-badges .rf-rec-choice:not(.is-more)', 'borderTopLeftRadius' ),
		headLine: cs( '.rf-rt__table th', 'borderBottomColor' ), headLineW: cs( '.rf-rt__table th', 'borderBottomWidth' ),
		main: cs( '.rf-rt__table td[data-col="1"] .rf-rec-main', 'color' ), sub: cs( '.rf-rt__table td[data-col="1"] .rf-rec-sub', 'color' ), ref: cs( '.rf-rt__table .rf-rec-ref .rf-rec-main', 'color' ),
		inputBg: cs( '.rf-rt__filters input[type="search"]', 'backgroundColor' ), selectBg: cs( '.rf-rt__filters select', 'backgroundColor' ), inputRadius: cs( '.rf-rt__filters input[type="date"]', 'borderTopLeftRadius' ),
		refreshBg: cs( '.rf-rt__refresh', 'backgroundColor' ), refreshColor: cs( '.rf-rt__refresh', 'color' ), nextBg: cs( '.rf-rt__next', 'backgroundColor' ), exportBg: cs( '.rf-rt__export', 'backgroundColor' ),
		stripe: cs( '.rf-rt tbody tr.rf-rec-row:nth-child(2) td', 'backgroundColor' ), layout: cs( '.rf-rt__table', 'tableLayout' ),
		scrollH: q( '.rf-rt__scroll' )?.getBoundingClientRect().height, sticky: cs( '.rf-rt__table thead th', 'position' ), footBg: cs( '.rf-rt__foot', 'backgroundColor' ),
		selected: !! q( '.rf-rec-row.is-selected' ), overflow: document.documentElement.scrollWidth - window.innerWidth,
	};
} );

async function login( ctx ) {
	const p = await ctx.newPage();
	await p.goto( `${ BASE }/wp-login.php` );
	await p.fill( '#user_login', 'admin' );
	await p.fill( '#user_pass', 'admin' );
	await Promise.all( [ p.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), p.click( '#wp-submit' ) ] );
	return p;
}

async function main() {
	mkdirSync( SHOTS, { recursive: true } );
	seed();
	const plain = page( 'Cleans table', [ { id: id(), elType: 'container', settings: { content_width: 'full' }, elements: [ table() ] } ] );
	const styled = page( 'Cleans table styled', [ { id: id(), elType: 'container', settings: { content_width: 'full' }, elements: [ table( STYLE ) ] } ] );

	const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
	const errors = [];
	try {
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 900 } } );
		const p = await login( ctx );
		p.on( 'pageerror', ( e ) => errors.push( e.message ) );

		await p.goto( plain.url );
		await p.waitForSelector( '.rf-rt tbody tr.rf-rec-row' );
		let s = await look( p );
		check( 'choices', 'badges: 3 picks and "+4 more"', 'Laundry/Oven/Windows/+4 more' === ( s.badges || [] ).join( '/' ), JSON.stringify( s.badges ) );
		check( 'choices', 'list: one per line, all 7', 'column' === s.listDir && 7 === s.list.length, JSON.stringify( s ) );
		check( 'choices', 'text: with commas', 'Laundry, Oven, Windows, Fridge, Carpets, Balcony, Ironing' === s.text, s.text );
		check( 'buttons', 'toolbar buttons keep their own look by default (white, the Export CSV in the accent)', 'rgb(255, 255, 255)' === s.refreshBg && 'rgb(255, 255, 255)' !== s.exportBg, JSON.stringify( s ) );
		await p.click( '.rf-rt tbody tr.rf-rec-row >> nth=0 >> .rf-rec-choice.is-more' );
		await sleep( 300 );
		s = await look( p );
		check( 'choices', '"+4 more" shows all 7 and "Show less", without choosing the row', 8 === s.badges.length && 'Show less' === s.badges[ 7 ] && ! s.selected, JSON.stringify( s ) );
		await p.screenshot( { path: join( SHOTS, 'plain.png' ) } );

		await p.goto( styled.url );
		await p.waitForSelector( '.rf-rt tbody tr.rf-rec-row' );
		s = await look( p );
		check( 'style', 'choice badges: background and radius', 'rgb(255, 232, 204)' === s.chipBg && '4px' === s.chipRadius, JSON.stringify( s ) );
		check( 'style', 'header line color and width', 'rgb(255, 0, 0)' === s.headLine && '3px' === s.headLineW, JSON.stringify( s ) );
		check( 'style', 'main line, second line and reference colors', 'rgb(17, 34, 51)' === s.main && 'rgb(119, 136, 153)' === s.sub && 'rgb(170, 0, 170)' === s.ref, JSON.stringify( s ) );
		check( 'style', 'search, dropdown and date fields: background and radius', 'rgb(240, 255, 240)' === s.inputBg && 'rgb(240, 255, 240)' === s.selectBg && '2px' === s.inputRadius, JSON.stringify( s ) );
		check( 'style', 'toolbar and pager buttons: the Button part\'s colors', 'rgb(0, 51, 102)' === s.refreshBg && 'rgb(255, 255, 255)' === s.refreshColor && 'rgb(0, 51, 102)' === s.nextBg, JSON.stringify( s ) );
		check( 'style', 'Export CSV: its own Button part', 'rgb(204, 51, 0)' === s.exportBg, JSON.stringify( s ) );
		check( 'style', 'striped rows, fixed layout', 'rgb(250, 250, 250)' === s.stripe && 'fixed' === s.layout, JSON.stringify( s ) );
		check( 'style', 'table height with a header that stays in view', Math.round( s.scrollH ) <= 221 && 'sticky' === s.sticky, JSON.stringify( s ) );
		check( 'style', 'page bar background', 'rgb(238, 238, 238)' === s.footBg, JSON.stringify( s ) );
		await p.screenshot( { path: join( SHOTS, 'styled.png' ) } );

		// ------------------------------------------------------------ phone
		const phone = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } );
		const m = await login( phone );
		m.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await m.goto( plain.url );
		await m.waitForSelector( '.rf-rt tbody tr.rf-rec-row' );
		s = await look( m );
		check( 'phone', 'nothing wider than the screen', s.overflow <= 0, JSON.stringify( s ) );
		await m.tap( '.rf-rt tbody tr.rf-rec-row >> nth=0 >> .rf-rec-choice.is-more' );
		await sleep( 300 );
		s = await look( m );
		check( 'phone', 'a tap on "+4 more" opens the rest', 8 === s.badges.length, JSON.stringify( s.badges ) );
		await m.screenshot( { path: join( SHOTS, 'phone.png' ), fullPage: true } );
		await phone.close();

		// ----------------------------------------------------------- editor
		const tpl = wp( [ 'post', 'create', '--post_type=refraction_library', '--post_status=publish', '--post_title=Table style editor', '--porcelain' ] ).trim();
		wp( [ 'post', 'meta', 'update', tpl, '_refraction_edit_mode', 'builder' ] );
		wp( [ 'post', 'meta', 'update', tpl, '_refraction_template_type', 'dashboard' ] );
		wp( [ 'post', 'meta', 'update', tpl, '_refraction_data', JSON.stringify( [ { id: id(), elType: 'container', settings: {}, elements: [ table() ] } ] ) ] );
		await p.goto( `${ BASE }/wp-admin/post.php?post=${ tpl }&action=refraction`, { timeout: 120000 } );
		await p.waitForFunction( () => window.refraction && window.$e && refraction.documents?.getCurrent() && document.querySelector( '.refraction-panel-category' ), null, { timeout: 120000 } );
		const frame = p.frame( { name: 'refraction-preview-iframe' } ) || p.frames().find( ( f ) => f.url().includes( 'refraction-preview' ) );
		await frame.waitForSelector( '.rf-rt tbody tr.rf-rec-row', { timeout: 30000 } );
		s = await look( frame );
		check( 'editor', 'the preview shows the choices as badges', 4 === ( s.badges || [] ).length, JSON.stringify( s.badges ) );
		const set = ( settings ) => p.evaluate( async ( v ) => {
			const el = refraction.getPreviewContainer().children[ 0 ].children[ 0 ];
			$e.run( 'document/elements/settings', { container: el, settings: v } );
			await new Promise( ( r ) => setTimeout( r, 2500 ) );
		}, settings );
		await set( { chip_bg: '#ccffcc', tbtn_background_color: '#550055' } );
		s = await look( frame );
		check( 'editor', 'badge background and button color show at once', 'rgb(204, 255, 204)' === s.chipBg && 'rgb(85, 0, 85)' === s.refreshBg, JSON.stringify( s ) );
		await p.evaluate( async () => {
			const el = refraction.getPreviewContainer().children[ 0 ].children[ 0 ];
			$e.run( 'document/elements/settings', { container: el.repeaters.columns.children[ 2 ], settings: { col_look: 'list' } } );
			await new Promise( ( r ) => setTimeout( r, 3000 ) );
		} );
		await frame.waitForSelector( '.rf-rt tbody tr.rf-rec-row' );
		const dir = await frame.evaluate( () => getComputedStyle( document.querySelector( '.rf-rt tbody tr.rf-rec-row td[data-col="2"] .rf-rec-choices' ) ).flexDirection );
		check( 'editor', 'a column changed to a list shows at once', 'column' === dir, dir );
		await p.screenshot( { path: join( SHOTS, 'editor.png' ) } );

		check( 'errors', 'no script errors', 0 === errors.length, errors.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall records table style checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

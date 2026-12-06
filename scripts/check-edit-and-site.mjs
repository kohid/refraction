#!/usr/bin/env node
/**
 * Edit Mode and site, from a SAVED page (0.171.0, SQLite test site, Chromium).
 *
 * The per-feature checks mostly build widgets live in the editor. That takes the editor's AJAX render path; a page
 * that is saved and opened later is drawn by the preview page instead, with every widget's CSS loaded at once. Bugs
 * that only show there (Record Details hidden by Ring Diagram's `.rf-rd__inner`) passed every check. This one:
 *
 * 1. Saves the preset's elements as a template of its type and as a normal page.
 * 2. Edit Mode: opens the saved template in the editor; every widget must have drawn something: no empty-widget icon
 *    (`refraction-widget-empty`), a height above 0, and its own markup present (the preset's `expect` selector).
 * 3. Site: opens the page at desktop (1280) and phone (390) width, does what a visitor does first (`siteReady`:
 *    the records preset clicks a table row); every widget must be there with a height above 0
 *    and its `expect` selector visible, nothing wider than the screen, no script errors.
 * 4. Screenshots of each view go to --shots, to look at before saying the work is done.
 *
 * Presets: `records` (Records Table, Record Details, Sidebar Panel, a Record field of each choice type and a Ring
 * Diagram on the same page, over a seeded Cleans collection). Add a preset for each widget family you change.
 *
 * Usage: node scripts/check-edit-and-site.mjs [--preset records] [--site /tmp/rf-rec-site] [--port 8982] [--shots DIR]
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
const PRESET = arg( 'preset', 'records' );
const SHOTS = arg( 'shots', `/tmp/edit-and-site-${ PRESET }` );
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

let uid = 0;
const id = () => 'es' + ( ++uid ).toString( 16 ).padStart( 5, '0' );
// `says`: words the widget must show (prices, totals), in Edit Mode and on the site.
const widget = ( widgetType, settings, expect, elements = [], says = [] ) => ( { id: id(), elType: 'widget', widgetType, settings, elements, expect, says } );

/* --------------------------------------------------------------- presets */

const PRESETS = {
	records: {
		type: 'dashboard',
		seed() {
			php( `
				$c = new Refraction\\Modules\\FormBuilder\\Classes\\Collections();
				if ( ! $c->get( 'esjobs2' ) ) {
					$c->save( [
						'label' => 'Edit and site jobs', 'slug' => 'esjobs2',
						'statuses' => [ [ 'key' => 'pending', 'label' => 'Pending', 'color' => 'warning' ], [ 'key' => 'done', 'label' => 'Done', 'color' => 'success' ] ],
						'default_status' => 'pending',
						'settings' => [ 'currency_symbol' => '$', 'reference_prefix' => 'LC', 'reference_format' => 'digits', 'reference_length' => 6 ],
						'fields' => [
							[ 'type' => 'text', 'label' => 'Customer', 'key' => 'customer' ],
							[ 'type' => 'select', 'label' => 'Size', 'key' => 'size', 'options' => [ [ 'label' => 'Small flat', 'value' => 'small', 'number' => 40 ], [ 'label' => 'Large house', 'value' => 'large', 'number' => 90 ] ] ],
							[ 'type' => 'radio', 'label' => 'Visit', 'key' => 'visit', 'options' => [ [ 'label' => 'Morning', 'value' => 'am' ], [ 'label' => 'Afternoon', 'value' => 'pm' ] ] ],
							[ 'type' => 'checkbox', 'label' => 'Extras', 'key' => 'extras', 'options' => [ [ 'label' => 'Laundry (per load)', 'value' => 'laundry', 'number' => 24 ], [ 'label' => 'Oven', 'value' => 'oven', 'number' => 30 ] ],
								'option_extras' => [ [ 'choice' => 'laundry', 'qty' => 5, 'text' => 'Washed and folded' ] ] ],
							[ 'type' => 'promo', 'label' => 'Promo', 'key' => 'promo', 'promo_codes' => [ [ 'code' => 'SAVE10', 'promo_kind' => 'percent', 'promo_value' => 10 ] ] ],
						],
					] );
					$d = $c->get( 'esjobs2' );
					( new Refraction\\Modules\\FormBuilder\\Classes\\Records() )->insert( $d, [ 'customer' => 'Isla', 'size' => 'large', 'visit' => 'am', 'extras' => [ 'laundry', 'laundry', 'laundry', 'oven' ], 'promo' => 'SAVE10' ], 'pending' );
				}
			` );
		},
		// On the site the record widgets wait for a row to be chosen: choose the first.
		async siteReady( page ) {
			await page.click( '.rf-rt tbody tr.rf-rec-row >> nth=0' );
			await page.waitForTimeout( 1500 );
		},
		elements: () => [
			widget( 'refraction-records-table', { collection: 'esjobs2', columns: [ { _id: 'c1', col_label: 'Customer', col_type: 'text', col_field: 'customer' }, { _id: 'c2', col_label: 'Extras', col_type: 'choices', col_field: 'extras' } ] }, '.rf-rt tbody tr.rf-rec-row' ),
			widget( 'refraction-record-details', { collection: 'esjobs2' }, '.rf-rdt-item.is-field' ),
			widget( 'refraction-record-field-select', { collection: 'esjobs2', field: 'size' }, '.rf-rf__inner' ),
			widget( 'refraction-record-field-radio', { collection: 'esjobs2', field: 'visit' }, '.rf-rf__inner' ),
			widget( 'refraction-record-field-checkbox', { collection: 'esjobs2', field: 'extras' }, '.rf-rf__inner', [], [ 'Laundry (per load) × 3', '$72.00', '$24.00 × 3' ] ),
			// 0.171.0: choices as receipt lines with their description; the record's reference, total and itemization.
			widget( 'refraction-record-field-checkbox', { collection: 'esjobs2', field: 'extras', look: 'lines', show_details: 'yes', show_sum: 'yes' }, '.rf-rf-items.is-lines .rf-rf-item__price', [], [ 'Washed and folded', '$102.00' ] ),
			widget( 'refraction-record-reference', { collection: 'esjobs2', look: 'code', copy: 'yes' }, '.rf-rf-ref.is-code', [], [ 'LC-' ] ),
			widget( 'refraction-record-total-amount', { collection: 'esjobs2' }, '.rf-rf-amount', [], [ '$172.80' ] ),
			widget( 'refraction-record-itemization', { collection: 'esjobs2' }, '.rf-ri .rf-rf-item', [], [ 'Large house', '$90.00', '$24.00 × 3', 'Subtotal', '$192.00', 'Discount (SAVE10)', '$19.20', '$172.80' ] ),
			widget( 'refraction-sidebar-panel', { look: 'inline', panel_label: 'Panel', collapse: 'none' }, '.rf-sbp__panel', [
				{ id: id(), elType: 'container', isInner: true, settings: { _title: 'Sidebar content', content_width: 'full' }, elements: [
					{ id: id(), elType: 'widget', widgetType: 'heading', settings: { title: 'Inside the panel' }, elements: [] },
				] },
			] ),
			// Another family's widget on the same page: its CSS must not reach the Records widgets.
			widget( 'refraction-ring-diagram', {}, '' ),
		],
	},
};

/* ------------------------------------------------------------------ run */

const strip = ( els ) => els.map( ( { expect, says, ...el } ) => el ); // eslint-disable-line no-unused-vars

function save( postType, templateType, elements ) {
	const pid = wp( [ 'post', 'create', `--post_type=${ postType }`, '--post_status=publish', `--post_title=Edit and site ${ PRESET } ${ templateType }`, '--porcelain' ] ).trim();
	wp( [ 'post', 'meta', 'update', pid, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_template_type', templateType ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_data', JSON.stringify( [ { id: id(), elType: 'container', settings: { content_width: 'full' }, elements: strip( elements ) } ] ) ] );

	if ( 'page' === postType ) {
		wp( [ 'post', 'update', pid, '--page_template=refraction_canvas' ] );
	}

	return pid;
}

/** Each listed widget's state in a document (the site page or the editor's preview frame). */
const states = ( target, list ) => target.evaluate( ( items ) => items.map( ( item ) => {
	const el = document.querySelector( `.refraction-element-${ item.id }` );

	if ( ! el ) {
		return { ...item, found: false };
	}

	const box = ( node ) => ( node ? Math.round( node.getBoundingClientRect().height ) : 0 );
	const seen = ( node ) => 'hidden' !== getComputedStyle( node ).visibility && 0 < box( node );
	// The first visible match counts: a widget can hold hidden copies (a record's other panels, templates).
	const all = item.expect ? [ ...el.querySelectorAll( item.expect ) ] : [];
	const own = all.find( seen ) || all[ 0 ] || null;

	return {
		...item,
		found: true,
		empty: el.classList.contains( 'refraction-widget-empty' ),
		height: box( el.querySelector( ':scope > .refraction-widget-container' ) || el ),
		ownHeight: item.expect ? box( own ) : null,
		ownVisible: item.expect ? !! own && seen( own ) : true,
		missing: ( item.says || [] ).filter( ( words ) => ! el.innerText.includes( words ) ),
		matches: all.length,
	};
} ), list );

const report = ( area, results ) => {
	for ( const r of results ) {
		const ok = r.found && ! r.empty && r.height > 0 && r.ownVisible && ! ( r.missing || [] ).length;
		check( area, `${ r.type } draws its content${ r.expect ? ` (${ r.expect })` : '' }`, ok, JSON.stringify( r ) );
	}
};

async function main() {
	const preset = PRESETS[ PRESET ];

	if ( ! preset ) {
		throw new Error( `No preset "${ PRESET }". Presets: ${ Object.keys( PRESETS ).join( ', ' ) }` );
	}

	mkdirSync( SHOTS, { recursive: true } );
	preset.seed?.();
	const elements = preset.elements();
	const list = elements.map( ( el ) => ( { id: el.id, type: el.widgetType, expect: el.expect, says: el.says } ) );
	const template = save( 'refraction_library', preset.type, elements );
	const pageId = save( 'page', 'wp-page', elements );

	const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
	const errors = [];

	try {
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 900 } } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( `site: ${ e.message }` ) );
		await p.goto( `${ BASE }/wp-login.php` );
		await p.fill( '#user_login', 'admin' );
		await p.fill( '#user_pass', 'admin' );
		await Promise.all( [ p.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), p.click( '#wp-submit' ) ] );

		// ---------------------------------------------------- Edit Mode
		await p.goto( `${ BASE }/wp-admin/post.php?post=${ template }&action=refraction`, { timeout: 120000 } );
		await p.waitForFunction( () => window.refraction && refraction.documents?.getCurrent() && document.querySelector( '.refraction-panel-category' ), null, { timeout: 120000 } );
		const frame = p.frame( { name: 'refraction-preview-iframe' } ) || p.frames().find( ( f ) => f.url().includes( 'refraction-preview' ) );
		frame.page().on( 'pageerror', () => {} );
		// The editor marks empty widgets 200 ms after their images load: wait past it.
		await frame.waitForFunction( () => document.querySelectorAll( '.refraction-widget' ).length > 0, null, { timeout: 60000 } );
		await p.waitForTimeout( 3500 );
		report( 'edit mode', await states( frame, list ) );
		await p.screenshot( { path: join( SHOTS, 'edit-mode.png' ), fullPage: false } );

		// ------------------------------------------------------- site
		for ( const [ label, viewport ] of [ [ 'site desktop', { width: 1280, height: 900 } ], [ 'site phone', { width: 390, height: 844 } ] ] ) {
			await p.setViewportSize( viewport );
			await p.goto( `${ BASE }/?page_id=${ pageId }` );
			await p.waitForLoadState( 'networkidle' );
			await p.waitForTimeout( 800 );
			await preset.siteReady?.( p );
			report( label, await states( p, list ) );
			const overflow = await p.evaluate( () => document.documentElement.scrollWidth - window.innerWidth );
			check( label, 'nothing wider than the screen', overflow <= 0, `${ overflow }px` );
			await p.screenshot( { path: join( SHOTS, `${ label.replace( ' ', '-' ) }.png` ), fullPage: true } );
		}

		check( 'errors', 'no script errors on the site', 0 === errors.length, errors.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
	}

	console.log( `\nscreenshots: ${ SHOTS }` );
	console.log( failures ? `${ failures } check(s) failed` : 'all edit-and-site checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

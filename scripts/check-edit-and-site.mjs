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
// `says`: words the widget must show (prices, totals), in Edit Mode and on the site; '!words' must not show.
const widget = ( widgetType, settings, expect, elements = [], says = [] ) => ( { id: id(), elType: 'widget', widgetType, settings, elements, expect, says } );

/* --------------------------------------------------------------- presets */

const PRESETS = {
	records: {
		type: 'dashboard',
		seed() {
			php( `
				$c = new Refraction\\Modules\\FormBuilder\\Classes\\Collections();
				// Saved every run, so a change to this definition reaches a site made by an earlier run.
				{
					$c->save( [
						'label' => 'Edit and site jobs', 'slug' => 'esjobs2',
						'statuses' => [ [ 'key' => 'pending', 'label' => 'Pending', 'color' => 'warning' ], [ 'key' => 'done', 'label' => 'Done', 'color' => 'success' ] ],
						'default_status' => 'pending',
						'settings' => [ 'currency_symbol' => '$', 'reference_prefix' => 'LC', 'reference_format' => 'digits', 'reference_length' => 6 ],
						'fields' => [
							[ 'type' => 'text', 'label' => 'Customer', 'key' => 'customer' ],
							// The form hides the dropdown's prices; the record widgets still show them (0.172.0).
							[ 'type' => 'select', 'label' => 'Size', 'key' => 'size', 'choice_prices' => '', 'options' => [ [ 'label' => 'Small flat', 'value' => 'small' ], [ 'label' => 'Large house', 'value' => 'large' ] ],
								'option_extras' => [ [ 'choice' => 'small', 'price' => 40 ], [ 'choice' => 'large', 'price' => 90, 'text' => 'Up to 4 bedrooms' ] ] ],
							[ 'type' => 'number', 'label' => 'Rooms', 'key' => 'rooms', 'unit_price' => 10 ],
							[ 'type' => 'radio', 'label' => 'Visit', 'key' => 'visit', 'options' => [ [ 'label' => 'Morning', 'value' => 'am' ], [ 'label' => 'Afternoon', 'value' => 'pm' ] ] ],
							[ 'type' => 'checkbox', 'label' => 'Extras', 'key' => 'extras', 'options' => [ [ 'label' => 'Laundry (per load)', 'value' => 'laundry', 'number' => 24 ], [ 'label' => 'Oven', 'value' => 'oven', 'number' => 30 ] ],
								'option_extras' => [ [ 'choice' => 'laundry', 'qty' => 5, 'text' => 'Washed and folded' ] ] ],
							[ 'type' => 'promo', 'label' => 'Promo', 'key' => 'promo', 'promo_codes' => [ [ 'code' => 'SAVE10', 'promo_kind' => 'percent', 'promo_value' => 10 ] ] ],
						],
					], $c->get( 'esjobs2' ) ? 'esjobs2' : '' );
					$d = $c->get( 'esjobs2' );
					$r = new Refraction\\Modules\\FormBuilder\\Classes\\Records();
					$r->delete_all( 'esjobs2' );
					$r->insert( $d, [ 'customer' => 'Isla', 'size' => 'large', 'rooms' => '2', 'visit' => 'am', 'extras' => [ 'laundry', 'laundry', 'laundry', 'oven' ], 'promo' => 'SAVE10' ], 'pending' );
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
			widget( 'refraction-record-field-select', { collection: 'esjobs2', field: 'size' }, '.rf-rf__inner', [], [ 'Large house', '$90.00' ] ),
			widget( 'refraction-record-field-select', { collection: 'esjobs2', field: 'size', look: 'lines', show_details: 'yes' }, '.rf-rf-items.is-lines', [], [ 'Large house', '$90.00', 'Up to 4 bedrooms' ] ),
			// A Number with a price per one (0.172.0).
			widget( 'refraction-record-field-number', { collection: 'esjobs2', field: 'rooms' }, '.rf-rf__inner', [], [ '2', '$20.00', '$10.00 × 2' ] ),
			// A promo code with what it takes off (0.172.0).
			widget( 'refraction-record-field-promo', { collection: 'esjobs2', field: 'promo', show_off: 'both' }, '.rf-rf__inner', [], [ 'SAVE10', '10% off', '$21.20' ] ),
			widget( 'refraction-record-sub-total', { collection: 'esjobs2' }, '.rf-rf-amount', [], [ '$212.00' ] ),
			widget( 'refraction-record-field-radio', { collection: 'esjobs2', field: 'visit' }, '.rf-rf__inner' ),
			// "× 3" once: in "$24.00 × 3" when the price of one shows, not again after the name (0.172.0).
			widget( 'refraction-record-field-checkbox', { collection: 'esjobs2', field: 'extras' }, '.rf-rf__inner', [], [ 'Laundry (per load)', '$72.00', '$24.00 × 3', '!Laundry (per load) × 3' ] ),
			// 0.171.0: choices as receipt lines with their description; the record's reference, total and itemization.
			widget( 'refraction-record-field-checkbox', { collection: 'esjobs2', field: 'extras', look: 'lines', show_details: 'yes', show_sum: 'yes' }, '.rf-rf-items.is-lines .rf-rf-item__price', [], [ 'Washed and folded', '$102.00', '!Laundry (per load) × 3' ] ),
			widget( 'refraction-record-reference', { collection: 'esjobs2', look: 'code', copy: 'yes' }, '.rf-rf-ref.is-code', [], [ 'LC-' ] ),
			widget( 'refraction-record-total-amount', { collection: 'esjobs2' }, '.rf-rf-amount', [], [ '$190.80' ] ),
			widget( 'refraction-record-itemization', { collection: 'esjobs2' }, '.rf-ri .rf-rf-item', [], [ 'Large house', '$90.00', 'Rooms', '$20.00', '$24.00 × 3', 'Subtotal', '$212.00', 'Discount (SAVE10)', '$21.20', '$190.80' ] ),
			widget( 'refraction-sidebar-panel', { look: 'inline', panel_label: 'Panel', collapse: 'none' }, '.rf-sbp__panel', [
				{ id: id(), elType: 'container', isInner: true, settings: { _title: 'Sidebar content', content_width: 'full' }, elements: [
					{ id: id(), elType: 'widget', widgetType: 'heading', settings: { title: 'Inside the panel' }, elements: [] },
				] },
			] ),
			// Another family's widget on the same page: its CSS must not reach the Records widgets.
			widget( 'refraction-ring-diagram', {}, '' ),
		],
	},
	// 0.171.0: Confirm Booking and Edit, and Record Status, on a saved page: the record's fields become inputs, are
	// saved (and checked with the form's rules), the booking is confirmed and its status changed.
	'record-edit': {
		type: 'dashboard',
		seed() {
			php( `
				$c = new Refraction\\Modules\\FormBuilder\\Classes\\Collections();
				// Saved every run, so a change to this definition always reaches the test site.
				{
					$c->save( [
						'label' => 'Edit jobs', 'slug' => 'esedit',
						'statuses' => [ [ 'key' => 'pending', 'label' => 'Pending', 'color' => 'warning' ], [ 'key' => 'confirmed', 'label' => 'Confirmed', 'color' => 'success' ], [ 'key' => 'cancelled', 'label' => 'Cancelled', 'color' => 'danger' ] ],
						'default_status' => 'pending',
						'settings' => [ 'currency_symbol' => '$' ],
						'fields' => [
							[ 'type' => 'text', 'label' => 'Customer', 'key' => 'customer', 'required' => true ],
							// The form hides the dropdown's prices; the record widgets still show them (0.172.0).
							[ 'type' => 'select', 'label' => 'Size', 'key' => 'size', 'choice_prices' => '', 'options' => [ [ 'label' => 'Small flat', 'value' => 'small' ], [ 'label' => 'Large house', 'value' => 'large' ] ],
								'option_extras' => [ [ 'choice' => 'small', 'price' => 40 ], [ 'choice' => 'large', 'price' => 90, 'text' => 'Up to 4 bedrooms' ] ] ],
							[ 'type' => 'number', 'label' => 'Rooms', 'key' => 'rooms', 'unit_price' => 10 ],
							[ 'type' => 'checkbox', 'label' => 'Extras', 'key' => 'extras', 'options' => [ [ 'label' => 'Laundry (per load)', 'value' => 'laundry', 'number' => 24 ], [ 'label' => 'Oven', 'value' => 'oven', 'number' => 30 ] ],
								'option_extras' => [ [ 'choice' => 'laundry', 'qty' => 5 ] ] ],
							[ 'type' => 'total', 'label' => 'Total', 'key' => 'total', 'sum_keys' => 'size, extras' ],
						],
					], $c->get( 'esedit' ) ? 'esedit' : '' );
				}
				$d = $c->get( 'esedit' );
				$r = new Refraction\\Modules\\FormBuilder\\Classes\\Records();
				$r->delete_all( 'esedit' );
				$v = Refraction\\Modules\\FormBuilder\\Classes\\Schema::validate( $d, [ 'customer' => 'Isla', 'size' => 'large', 'extras' => [ 'laundry', 'oven' ], 'extras__qty' => [ 'laundry' => 3 ] ] )['values'];
				echo $r->insert( $d, $v, 'pending' );
			` );
		},
		async siteReady( page ) {
			await page.click( '.rf-rt tbody tr.rf-rec-row >> nth=0' );
			await page.waitForTimeout( 1500 );
		},
		globes: [
			{ widget: 'refraction-record-actions', sections: [ 'section_style_actions', 'cbtn_section_style', 'ebtn_section_style' ] },
			{ widget: 'refraction-records-table', sections: [ 'tbtn_section_style', 'xbtn_section_style' ] },
			{ widget: 'refraction-record-status', sections: [ 'stbtn_section_style', 'section_style_statuses', 'section_style_badge' ] },
		],
		/** Saved in the editor: the new status named in Record Status is added to the collection. */
		async editor( p ) {
			await p.evaluate( () => $e.run( 'document/save/update', { force: true } ) );
			await p.waitForTimeout( 4000 );
			const keys = php( `echo implode( ',', array_column( ( new Refraction\\Modules\\FormBuilder\\Classes\\Collections() )->get( 'esedit' )['statuses'], 'key' ) );` );
			check( 'edit mode', 'saving adds the statuses named in Record Status and Booking Status to the collection', 'pending,confirmed,cancelled,in_progress,completed' === keys, keys );
		},
		elements: () => [
			// Its buttons too (0.172.0): the toolbar buttons' hover animation and the Export button's own icon.
			widget( 'refraction-records-table', { collection: 'esedit', columns: [ { _id: 'c1', col_label: 'Customer', col_type: 'text', col_field: 'customer' } ], tool_export: 'yes', tbtn_hover_animation: 'grow', xbtn_selected_icon: { value: 'fas fa-file-csv', library: 'fa-solid' } }, '.rf-rt tbody tr.rf-rec-row' ),
			// Its buttons are the Button widget's: an icon and a hover animation set here show (0.172.0).
			widget( 'refraction-record-actions', { collection: 'esedit', confirm_status: 'confirmed',
				cbtn_selected_icon: { value: 'fas fa-check', library: 'fa-solid' }, cbtn_hover_animation: 'grow', ebtn_selected_icon: { value: 'fas fa-pen', library: 'fa-solid' }, ebtn_icon_align: 'row-reverse',
			}, 'button.rf-ra__confirm.refraction-animation-grow .refraction-button-icon > *' ),
			// Its own statuses (0.172.0): a new one with a preset color and an icon (added to the collection on save), one
			// in a color of its own taken from the kit's globals; its buttons are Button parts (hover animation).
			widget( 'refraction-record-status', { collection: 'esedit', stbtn_hover_animation: 'grow', statuses: [
				{ _id: 'st1', status_label: 'Pending', status_color: 'warning' },
				{ _id: 'st2', status_label: 'confirmed', status_color: 'success' },
				{ _id: 'st3', status_label: 'In progress', status_color: 'info', status_icon: { value: 'fas fa-spinner', library: 'fa-solid' } },
				{ _id: 'st4', status_label: 'Cancelled', status_color: 'custom', status_custom: '', __globals__: { status_custom: 'globals/colors?id=primary' } },
			] }, 'button.rf-rs__btn.refraction-animation-grow[data-status="in_progress"] .refraction-button-icon > *', [], [ 'Pending', 'In progress', 'Confirmed' ] ),
			// Where the booking stands (0.172.0): a tracker, Cancelled only when the booking is cancelled.
			widget( 'refraction-record-booking-status', { collection: 'esedit', bs_after: 'Cancelled', statuses: [
				{ _id: 'bs1', status_label: 'Pending', status_color: 'warning' },
				{ _id: 'bs2', status_label: 'Confirmed', status_color: 'success', status_icon: { value: 'fas fa-check-double', library: 'fa-solid' } },
				{ _id: 'bs3', status_label: 'Completed', status_color: 'primary' },
				{ _id: 'bs4', status_label: 'Cancelled', status_color: 'danger' },
			] }, '.rf-bs__step.is-current[aria-current="step"]', [], [ 'Pending', 'Confirmed', 'Completed', '!Cancelled' ] ),
			widget( 'refraction-record-field-text', { collection: 'esedit', field: 'customer' }, '.rf-rf__inner', [], [ 'Isla' ] ),
			widget( 'refraction-record-field-select', { collection: 'esedit', field: 'size' }, '.rf-rf__inner' ),
			widget( 'refraction-record-field-checkbox', { collection: 'esedit', field: 'extras' }, '.rf-rf__inner' ),
			widget( 'refraction-record-itemization', { collection: 'esedit' }, '.rf-ri', [], [ '$192.00' ] ),
			widget( 'refraction-record-status', { collection: 'esedit', look: 'select', ask_first: 'yes', rs_sel_bg: '#fff7d6', rs_sel_radius: { unit: 'px', size: 14 } }, '.rf-rs__select' ),
		],
		/** What a manager does: edit, save, cancel, a required field left empty, confirm, change the status. */
		async flow( page, label = 'flow' ) {
			if ( 'flow phone' === label ) {
				// On a phone: Edit by tap, the inputs fit the screen and are big enough to touch.
				await page.locator( '.rf-ra__edit' ).tap();
				await page.waitForSelector( '.rf-rfi' );
				const sizes = await page.evaluate( () => ( {
					overflow: document.documentElement.scrollWidth - window.innerWidth,
					boxes: [ ...document.querySelectorAll( '.rf-rfi__box, .rf-rfi__qty, .rf-ra .refraction-button, .rf-rs__btn' ) ].filter( ( el ) => el.offsetParent ).map( ( el ) => Math.round( el.getBoundingClientRect().height ) ),
					widest: Math.max( ...[ ...document.querySelectorAll( '.rf-rfi' ) ].map( ( el ) => el.getBoundingClientRect().right ) ),
				} ) );
				const down = await page.evaluate( () => {
					const steps = [ ...document.querySelectorAll( '.rf-bs__step' ) ].map( ( li ) => li.getBoundingClientRect() );
					return { dir: getComputedStyle( document.querySelector( '.rf-bs' ) ).flexDirection, stacked: steps.every( ( r, i ) => ! i || r.top >= steps[ i - 1 ].bottom - 1 ) };
				} );
				check( label, 'Current Booking Status runs down on a phone', 'column' === down.dir && down.stacked, JSON.stringify( down ) );
				check( label, 'editing on a phone: nothing wider than the screen', sizes.overflow <= 0 && sizes.widest <= 390, JSON.stringify( sizes ) );
				check( label, 'inputs and buttons are at least 36 px high for touch', sizes.boxes.length > 0 && Math.min( ...sizes.boxes ) >= 36, JSON.stringify( sizes.boxes ) );
				await page.screenshot( { path: join( SHOTS, 'flow-phone-editing.png' ), fullPage: true } );
				await page.locator( '.rf-ra__cancel' ).tap();
				await page.waitForTimeout( 800 );
				check( label, 'Cancel by tap puts the answers back', 0 === await page.locator( '.rf-rfi' ).count() );
				return;
			}

			const text = ( sel ) => page.locator( sel ).first().innerText();
			const record = () => JSON.parse( php( `$d = ( new Refraction\\Modules\\FormBuilder\\Classes\\Collections() )->get( 'esedit' ); $q = ( new Refraction\\Modules\\FormBuilder\\Classes\\Records() )->query( $d, [] ); echo wp_json_encode( $q['items'][0] ?? $q[0] ?? null );` ) );
			const settle = () => page.waitForTimeout( 1500 );

			const iconAt = await page.evaluate( () => getComputedStyle( document.querySelector( '.rf-ra__edit .refraction-button-content-wrapper' ) ).flexDirection );
			check( 'flow', 'the Edit button\'s Icon Position (End) applies, though the part has no Text setting of its own', 'row-reverse' === iconAt, iconAt );
			const table = await page.evaluate( () => ( {
				grow: !! document.querySelector( 'button.rf-rt__refresh.refraction-animation-grow' ),
				csv: document.querySelector( '.rf-rt__export .refraction-button-icon' )?.innerHTML || '',
			} ) );
			const looks = await page.evaluate( () => {
				const cancel = document.querySelector( '.rf-rs__btn[data-status="cancelled"]' );
				const select = document.querySelector( '.rf-rs__select' );
				return {
					own: getComputedStyle( cancel ).getPropertyValue( '--rf-rec-badge' ).trim(),
					primary: getComputedStyle( cancel ).getPropertyValue( '--e-global-color-primary' ).trim(),
					border: getComputedStyle( cancel ).borderTopColor,
					info: getComputedStyle( document.querySelector( '.rf-rs__btn[data-status="in_progress"]' ) ).color,
					selBg: getComputedStyle( select ).backgroundColor,
					selRadius: getComputedStyle( select ).borderTopLeftRadius,
				};
			} );
			check( 'flow', 'Record Status: a status in its own color from the kit\'s globals takes it', !! looks.own && looks.own === looks.primary, JSON.stringify( looks ) );
			check( 'flow', 'Record Status: a preset color shows (In progress: light blue)', 'rgb(22, 121, 184)' === looks.info, JSON.stringify( looks ) );
			check( 'flow', 'Record Status dropdown: its Style > Dropdown settings apply', 'rgb(255, 247, 214)' === looks.selBg && '14px' === looks.selRadius, JSON.stringify( looks ) );
			check( 'flow', 'Records Table: toolbar buttons take the hover animation; Export CSV takes the icon chosen', table.grow && /file-csv/.test( table.csv ), JSON.stringify( table ) );
			check( 'flow', 'Confirm and Edit buttons show for the chosen booking', await page.locator( '.rf-ra__confirm' ).isVisible() && await page.locator( '.rf-ra__edit' ).isVisible() );
			check( 'flow', 'Save and Cancel wait until Edit is pressed', ! await page.locator( '.rf-ra__save' ).isVisible() );

			await page.click( '.rf-ra__edit' );
			await settle();
			const inputs = await page.locator( '.rf-rfi' ).count();
			check( 'flow', 'Edit turns the Record fields into inputs (customer, size, extras)', 3 === inputs, `${ inputs } inputs` );
			check( 'flow', 'while editing: Save and Cancel show, Edit and Confirm hide', await page.locator( '.rf-ra__save' ).isVisible() && await page.locator( '.rf-ra__cancel' ).isVisible() && ! await page.locator( '.rf-ra__edit' ).isVisible() );
			const qtyBox = await page.locator( '.rf-rfi__qty' ).first().boundingBox();
			check( 'flow', 'a choice with a number field gets a "how many" box (at least 36 px high for touch)', !! qtyBox && qtyBox.height >= 36, JSON.stringify( qtyBox ) );

			await page.fill( '.rf-rfi[data-key="customer"] input', 'Isla Ross' );
			await page.selectOption( '.rf-rfi[data-key="size"] select', 'small' );
			await page.fill( '.rf-rfi[data-key="extras"] .rf-rfi__qty', '2' );
			await page.click( '.rf-ra__save' );
			await settle();
			const saved = record();
			check( 'flow', 'Save stores the changes', 'Isla Ross' === saved?.values?.customer && 'small' === saved?.values?.size && 3 === ( saved?.values?.extras || [] ).length, JSON.stringify( saved?.values ) );
			check( 'flow', 'the form\'s Total is worked out again (40 + 48 + 30)', '118.00' === String( saved?.values?.total ), JSON.stringify( saved?.values?.total ) );
			check( 'flow', 'after saving the fields show the new answers', 0 === await page.locator( '.rf-rfi' ).count() && ( await page.locator( '.rf-rf--text' ).first().innerText() ).includes( 'Isla Ross' ) );
			check( 'flow', 'the Itemization follows the change', ( await text( '.rf-ri' ) ).includes( '$48.00' ) && ( await text( '.rf-ri' ) ).includes( '$118.00' ), await text( '.rf-ri' ) );

			await page.click( '.rf-ra__edit' );
			await settle();
			await page.fill( '.rf-rfi[data-key="customer"] input', 'Someone else' );
			await page.click( '.rf-ra__cancel' );
			await settle();
			check( 'flow', 'Cancel leaves the record as it was', 'Isla Ross' === record()?.values?.customer && ( await page.locator( '.rf-rf--text' ).first().innerText() ).includes( 'Isla Ross' ) );

			await page.click( '.rf-ra__edit' );
			await settle();
			await page.fill( '.rf-rfi[data-key="customer"] input', '' );
			await page.click( '.rf-ra__save' );
			await settle();
			check( 'flow', 'a required field left empty is refused, with the reason under it', await page.locator( '.rf-rfi[data-key="customer"] .rf-rfi__error' ).isVisible() && 'Isla Ross' === record()?.values?.customer );
			await page.click( '.rf-ra__cancel' );
			await settle();

			await page.click( '.rf-ra__confirm' );
			await settle();
			check( 'flow', 'Confirm booking sets the chosen status', 'confirmed' === record()?.status, record()?.status );
			check( 'flow', 'the Record Status widget shows it at once', ( await text( '.rf-rs__btn.is-current' ) ).includes( 'Confirmed' ) );
			check( 'flow', 'a confirmed booking shows no Confirm button', ! await page.locator( '.rf-ra__confirm' ).isVisible() );
			const track = await page.evaluate( () => [ ...document.querySelectorAll( '.rf-bs__step' ) ].map( ( li ) => `${ li.querySelector( '.rf-bs__label' ).textContent.trim() }:${ li.className.match( /is-(done|current|next|off)/ )[ 1 ] }` ).join( ' ' ) );
			check( 'flow', 'Current Booking Status follows: Pending done, Confirmed current', 'Pending:done Confirmed:current Completed:next' === track, track );

			await page.click( '.rf-rs__btn[data-status="cancelled"]' );
			await settle();
			check( 'flow', 'the Record Status widget changes the status', 'cancelled' === record()?.status, record()?.status );
			const ended = await page.evaluate( () => [ ...document.querySelectorAll( '.rf-bs__step' ) ].map( ( li ) => `${ li.querySelector( '.rf-bs__label' ).textContent.trim() }:${ li.className.match( /is-(done|current|next|off)/ )[ 1 ] }` ).join( ' ' ) );
			check( 'flow', 'Current Booking Status: a cancelled booking shows Cancelled, the others not reached (not ticked)', 'Pending:off Confirmed:off Completed:off Cancelled:current' === ended, ended );
			check( 'flow', 'and the Confirm button is back', await page.locator( '.rf-ra__confirm' ).isVisible() );

			// The dropdown look asks about the status picked, and shows the status again when the answer is no.
			const select = page.locator( '.rf-rs__select' );
			const before = await select.inputValue();
			let asked = '';
			page.once( 'dialog', ( dialog ) => {
				asked = dialog.message();
				dialog.dismiss();
			} );
			await select.selectOption( 'pending' === before ? 'confirmed' : 'pending' );
			await page.waitForTimeout( 500 );
			check( 'flow', 'the dropdown asks about the status picked', /^(Confirmed|Pending)\?$/.test( asked ), asked );
			check( 'flow', 'saying no puts the dropdown back', before === await select.inputValue(), await select.inputValue() );

			// A refused change says why.
			await page.route( /admin-ajax\.php/, ( route ) => ( /name="op"\r\n\r\nstatus/.test( route.request().postData() || '' ) ? route.fulfill( { status: 403, contentType: 'application/json', body: JSON.stringify( { success: false, data: { message: 'Not allowed here.' } } ) } ) : route.continue() ) );
			await page.locator( '.rf-rs__btn:not(.is-current)' ).first().click();
			await page.waitForTimeout( 800 );
			check( 'flow', 'a refused status change shows the reason', 'Not allowed here.' === ( await page.locator( '.rf-rs.is-buttons ~ .rf-rs__msg, .rf-rf:has(.rf-rs__btn) .rf-rs__msg' ).first().textContent().catch( () => '' ) ), '' );
			await page.unrouteAll();

			// Edit then Cancel before the inputs arrive: the fields stay as they were.
			await page.route( /admin-ajax\.php/, async ( route ) => {
				if ( /name="op"\r\n\r\ninput/.test( route.request().postData() || '' ) ) {
					await new Promise( ( done ) => setTimeout( done, 1200 ) );
				}
				await route.continue();
			} );
			await page.click( '.rf-ra__edit' );
			await page.click( '.rf-ra__cancel' );
			await page.waitForTimeout( 2000 );
			check( 'flow', 'Cancel before the inputs arrive leaves the fields as they were', 0 === await page.locator( '.rf-rfi' ).count() && await page.locator( '.rf-ra__edit' ).isVisible(), String( await page.locator( '.rf-rfi' ).count() ) );
			await page.unrouteAll();
		},
	},
	// 0.173.0: Dynamic Container as a row out to the screen's edges (dragged with the mouse) and as a grid, with a
	// family widget (Dynamic Tabs) and (0.175.0) a Floating Container on the same saved page.
	dynamic: {
		type: 'page',
		elements: () => {
			const card = ( n ) => ( { id: id(), elType: 'container', isInner: true, settings: { _title: `Item #${ n }`, content_width: 'full', min_height: { unit: 'px', size: 180 }, padding: { unit: 'px', top: '20', right: '20', bottom: '20', left: '20', isLinked: true }, border_border: 'solid', border_width: { unit: 'px', top: '1', right: '1', bottom: '1', left: '1', isLinked: true }, border_color: '#D5D8DC' }, elements: [
				{ id: id(), elType: 'widget', widgetType: 'heading', settings: { title: `Service ${ n }`, header_size: 'h3' }, elements: [] },
			] } );
			const items = ( n ) => Array.from( { length: n }, ( _, i ) => ( { _id: id(), item_title: `Item #${ i + 1 }` } ) );
			return [
				widget( 'refraction-dynamic-container', { items: items( 6 ), layout: 'scroll', show: 3.2, bleed: 'edges', bleed_mobile: 'edges' }, '.rf-dc > .e-con', Array.from( { length: 6 }, ( _, i ) => card( i + 1 ) ), [ 'Service 1' ] ),
				// 0.174.0: slide controls (inside, at the right; below on phones) and a header and footer in each item.
				widget( 'refraction-dynamic-container', { items: items( 5 ), layout: 'scroll', show: 2.5, sc_show: 'yes', use_header: 'yes', use_footer: 'yes' }, '.rf-dc-sc.is-on .rf-dc-sc__play', Array.from( { length: 5 }, ( _, i ) => ( { ...card( i + 1 ), elements: [
					{ id: id(), elType: 'container', isInner: true, settings: { _title: 'Header', content_width: 'full', css_classes: 'rf-dc-head' }, elements: [ { id: id(), elType: 'widget', widgetType: 'heading', settings: { title: `Top ${ i + 1 }` }, elements: [] } ] },
					{ id: id(), elType: 'container', isInner: true, settings: { _title: 'Body', content_width: 'full', css_classes: 'rf-dc-body' }, elements: [] },
					{ id: id(), elType: 'container', isInner: true, settings: { _title: 'Footer', content_width: 'full', css_classes: 'rf-dc-foot' }, elements: [ { id: id(), elType: 'widget', widgetType: 'heading', settings: { title: `Bottom ${ i + 1 }` }, elements: [] } ] },
				] } ) ), [ 'Top 1', 'Bottom 1', '01/05' ] ),
				// 0.191.0: Slide In From: Left (the first item at the right).
				widget( 'refraction-dynamic-container', { items: items( 4 ), layout: 'scroll', layout_mobile: 'scroll', show: 2.5, slide_from: 'left' }, '.rf-dc > .e-con', Array.from( { length: 4 }, ( _, i ) => card( i + 1 ) ), [ 'Service 1' ] ),
				widget( 'refraction-dynamic-container', { items: items( 3 ), layout: 'grid' }, '.rf-dc > .e-con', Array.from( { length: 3 }, ( _, i ) => card( i + 1 ) ), [ 'Service 3' ] ),
				widget( 'refraction-dynamic-tabs', {}, '' ),
				// 0.175.0: Floating Container, three placed white cards that float (one under another on phones).
				widget( 'refraction-floating-container', { items: items( 3 ) }, '.rf-fc > .e-con', [ [ 4, 8 ], [ 60, 4 ], [ 30, 56 ] ].map( ( [ x, y ], i ) => ( { id: id(), elType: 'container', isInner: true, settings: { _title: `Floating #${ i + 1 }`, content_width: 'full', width: { unit: '%', size: 34 }, min_height: { unit: 'px', size: 120 }, padding: { unit: 'px', top: '20', right: '20', bottom: '20', left: '20', isLinked: true }, background_background: 'classic', background_color: '#FFFFFF', position: 'absolute', _offset_x: { unit: '%', size: x }, _offset_y: { unit: '%', size: y } }, elements: [
					{ id: id(), elType: 'widget', widgetType: 'heading', settings: { title: `Float ${ i + 1 }`, header_size: 'h3' }, elements: [] },
				] } ) ), [ 'Float 1', 'Float 3' ] ),
				// 0.183.0: items as new ones are saved (no Width, no Min Height): each the size of its heading.
				widget( 'refraction-floating-container', { items: items( 2 ) }, '.rf-fc > .e-con', [ [ 6, 10 ], [ 55, 30 ] ].map( ( [ x, y ], i ) => ( { id: id(), elType: 'container', isInner: true, settings: { _title: `Floating #${ i + 1 }`, content_width: 'full', padding: { unit: 'px', top: '20', right: '20', bottom: '20', left: '20', isLinked: true }, background_background: 'classic', background_color: '#FFFFFF', position: 'absolute', _offset_x: { unit: '%', size: x }, _offset_y: { unit: '%', size: y } }, elements: [
					{ id: id(), elType: 'widget', widgetType: 'heading', settings: { title: `Sized ${ i + 1 }`, header_size: 'h3' }, elements: [] },
				] } ) ), [ 'Sized 1', 'Sized 2' ] ),
				// 0.197.0: Phone Showcase (texts bound for in-place editing): steps beside a phone, a card, a button.
				widget( 'refraction-phone-showcase', { label: 'Our app', heading: 'Book in\nthree taps', description: 'Day or night.', button_text: 'Get the app', button_link: { url: '#app' }, steps: [ 1, 2, 3 ].map( ( n ) => ( { _id: `psst${ n }`, title: `Phone step ${ n }`, text: `What happens at step ${ n }.` } ) ), cards: [ { _id: 'pscd1', title: '4.9', text: 'From 2,000 reviews', stars: 5 } ] }, '.rf-showcase__step.is-active .rf-showcase__title', [], [ 'Phone step 1', 'Book in' ] ),
				// 0.187.0: Device Showcase, a laptop on the left with two floating cards (stacked under it on phones).
				widget( 'refraction-device-showcase', { items: items( 2 ), device_type: 'laptop', device_side: 'left', device_width: { unit: 'px', size: 520 } }, '.rf-ds .rf-laptop__lid', [ [ 70, 10 ], [ 60, 60 ] ].map( ( [ x, y ], i ) => ( { id: id(), elType: 'container', isInner: true, settings: { _title: `Floating Card #${ i + 1 }`, content_width: 'full', padding: { unit: 'px', top: '18', right: '18', bottom: '18', left: '18', isLinked: true }, background_background: 'classic', background_color: '#FFFFFF', position: 'absolute', _offset_x: { unit: '%', size: x }, _offset_y: { unit: '%', size: y } }, elements: [
					{ id: id(), elType: 'widget', widgetType: 'heading', settings: { title: `Device card ${ i + 1 }`, header_size: 'h3' }, elements: [] },
				] } ) ), [ 'Device card 1', 'Device card 2' ] ),
				// 0.183.0: Timeline, the second entry pink with its own Pointer Color.
				widget( 'refraction-timeline', { items: [ 1, 2, 3 ].map( ( n ) => ( { _id: id(), item_title: `Entry #${ n }`, ...( 2 === n ? { item_pointer_color: '#FCE7F3' } : {} ) } ) ) }, '.rf-tl__item > .e-con', [ 1, 2, 3 ].map( ( n ) => ( { id: id(), elType: 'container', isInner: true, settings: { _title: `Entry #${ n }`, content_width: 'full', padding: { unit: 'px', top: '20', right: '20', bottom: '20', left: '20', isLinked: true }, background_background: 'classic', background_color: 2 === n ? '#FCE7F3' : '#FFFFFF' }, elements: [
					{ id: id(), elType: 'widget', widgetType: 'heading', settings: { title: `Step ${ n }`, header_size: 'h3' }, elements: [] },
				] } ) ), [ 'Step 1', 'Step 2' ] ),
			];
		},
	},

	// 0.182.0: Hotspot (saved before it had containers; a container tooltip, always shown) and Google Maps markers.
	markers: {
		type: 'page',
		elements: () => {
			const image = { url: `${ BASE }/wp-content/plugins/refraction/assets/images/placeholder.png`, id: '' };
			const spot = ( label, x, y, extra = {} ) => ( { _id: id(), label, marker_text: label.slice( -1 ), tooltip: `${ label } words`, x: { unit: '%', size: x }, y: { unit: '%', size: y }, ...extra } );
			return [
				widget( 'refraction-hotspot', { image, hotspots: [ spot( 'Spot 1', 30, 40 ), spot( 'Spot 2', 65, 60 ) ] }, '.refraction-hotspot__marker' ),
				widget( 'refraction-hotspot', { image, trigger: 'always', hotspots: [ spot( 'Text 1', 25, 40 ), spot( 'Box 2', 60, 50, { tip_container: 'yes' } ) ] }, '.refraction-hotspot__tip--box .e-con', [
					{ id: id(), elType: 'container', isInner: true, settings: { _title: 'Hotspot #1', content_width: 'full' }, elements: [] },
					{ id: id(), elType: 'container', isInner: true, settings: { _title: 'Hotspot #2', content_width: 'full', background_background: 'classic', background_color: '#FFFFFF', padding: { unit: 'px', top: '16', right: '16', bottom: '16', left: '16', isLinked: true } }, elements: [
						{ id: id(), elType: 'widget', widgetType: 'heading', settings: { title: 'Inside the box', header_size: 'h4' }, elements: [] },
					] },
				], [ 'Inside the box', 'Text 1 words' ] ),
				widget( 'google_maps', { address: 'Inverness', height: { unit: 'px', size: 420 }, markers_trigger: 'always', markers: [
					{ _id: id(), label: 'Café 1668', address: '86 Church Street', geo: '57.4799672, -4.2278145', geo_for: '86 Church Street' },
					{ _id: id(), label: 'Smithton Free Church', address: 'Murray Road, Smithton', geo: '57.4792355, -4.1473871', geo_for: 'Murray Road, Smithton' },
				] }, '.rf-gmap .refraction-hotspot__point .refraction-hotspot__marker', [], [ 'Café 1668', 'Murray Road, Smithton' ] ),
				widget( 'refraction-pin-board', {}, '' ),
			];
		},
	},

	// 0.212.0: Flip Book in its three looks, beside another widget whose pages are containers.
	books: {
		type: 'page',
		elements: () => {
			const book = ( settings, words ) => widget( 'refraction-flip-book', { pages: [ 1, 2, 3, 4 ].map( ( n ) => ( { _id: id(), page_title: `Page ${ n }` } ) ), ...settings }, '.rf-bk__page.is-on .refraction-heading-title', [ 1, 2, 3, 4 ].map( ( n ) => (
				{ id: id(), elType: 'container', isInner: true, settings: { _title: `Page ${ n }`, content_width: 'full' }, elements: [
					{ id: id(), elType: 'widget', widgetType: 'heading', settings: { title: `${ words } ${ n }`, header_size: 'h3' }, elements: [] },
				] }
			) ), [ `${ words } 1` ] );
			return [
				book( { look: 'hard' }, 'Atlas' ),
				book( { look: 'soft' }, 'Magazine' ),
				book( { look: 'ring' }, 'Notebook' ),
				widget( 'refraction-dynamic-tabs', {}, '' ),
			];
		},
	},

	// 0.210.0: Tabbed Menu always on the page and behind its button, beside a Nav Menu's family.
	menus: {
		type: 'page',
		elements: () => {
			const items = [ [ 'tab', 'Visitors' ], [ 'link', 'Events' ], [ 'link', 'The city' ], [ 'sub', 'About it' ], [ 'tab', 'Business' ], [ 'link', 'Gift card' ] ].map( ( [ kind, label ] ) => ( { _id: id(), kind, label, ...( 'tab' === kind ? {} : { link: { url: '#' } } ) } ) );
			return [
				widget( 'refraction-tabbed-menu', { items, display: 'page' }, '.rf-tm__panel', [], [ 'Visitors', 'The city' ] ),
				widget( 'refraction-tabbed-menu', { items, mark: 'uneven', preview: 'closed' }, '.rf-tm__button .rf-tm__mark' ),
				widget( 'refraction-dynamic-tabs', {}, '' ),
			];
		},
	},

	// 0.179.0: Icon (no space under it, Icon Animation), Icon List (Icon View, Icon Animation), Icon Box beside them.
	icons: {
		type: 'page',
		elements: () => {
			const items = [ 'Licensed drivers', 'Fixed fares', 'Open every hour' ].map( ( text, i ) => ( { _id: id(), text, selected_icon: { value: [ 'fas fa-check', 'fas fa-plane', 'fas fa-clock' ][ i ], library: 'fa-solid' } } ) );
			return [
				widget( 'icon', { icons_animation: 'pulse' }, '.refraction-icon-wrapper .refraction-icon' ),
				widget( 'icon-list', { icon_list: items }, '.refraction-icon-list-icon svg', [], [ 'Licensed drivers' ] ),
				widget( 'icon-list', { icon_list: items, icon_view: 'stacked', icons_animation: 'float' }, '.refraction-icon-list-icon svg', [], [ 'Fixed fares' ] ),
				widget( 'icon-list', { icon_list: items, icon_view: 'framed', icon_shape: 'rounded' }, '.refraction-icon-list-icon svg', [], [ 'Open every hour' ] ),
				widget( 'icon-box', { title_text: 'Safe transport', icons_animation: 'pulse' }, '.refraction-icon-box-icon .refraction-icon', [], [ 'Safe transport' ] ),
			];
		},
	},
	// 0.236.0: Search Form's layouts, a Hotspot of its own size, a Floating Container with an item's own motion.
	search: {
		type: 'page',
		elements: () => {
			const card = ( n ) => ( { id: id(), elType: 'container', isInner: true, settings: { _title: `Floating #${ n }`, content_width: 'full' }, elements: [
				{ id: id(), elType: 'widget', widgetType: 'heading', settings: { title: `Float ${ n }`, header_size: 'h3' }, elements: [] },
			] } );
			return [
				...[ 'classic', 'joined', 'inside', 'minimal', 'line', 'stacked' ].map( ( skin ) => widget( 'theme-search-form', { skin, field_icon: 'yes' }, '.refraction-theme-search__field' ) ),
				...[ 'expand', 'overlay' ].map( ( skin ) => widget( 'theme-search-form', { skin }, '.refraction-theme-search__button' ) ),
				widget( 'refraction-hotspot', { image_width: { unit: '%', size: 60 }, image_height: { unit: 'px', size: 240 }, image_align: 'center' }, '.refraction-hotspot__marker' ),
				widget( 'refraction-floating-container', { items: [ { _id: id(), item_title: 'One' }, { _id: id(), item_title: 'Two', item_float: 'none' } ] }, '.refraction-heading-title', [ card( 1 ), card( 2 ) ], [ 'Float 1', 'Float 2' ] ),
			];
		},
	},
	// 0.204.0: the User Profile widgets, two looks of those that have them.
	profile: {
		type: 'page',
		elements: () => [
			widget( 'refraction-profile-menu', {}, '.rf-pf-menu__button' ),
			widget( 'refraction-profile-menu', { look: 'side' }, '.rf-pf-menu.is-side a', [], [ 'My profile', 'Log out' ] ),
			widget( 'refraction-profile-header', {}, '.rf-pf-photo', [], [ 'Member since' ] ),
			widget( 'refraction-profile-header', { layout: 'center' }, '.rf-pf-head.is-center' ),
			widget( 'refraction-profile-completion', { look: 'ring', finished: 'keep' }, '.rf-pf-ring', [], [ 'Add a phone number' ] ),
			widget( 'refraction-profile-details', { look: 'lines' }, '.rf-pf-fields.is-lines dt', [], [ 'First name', 'Edit' ] ),
			widget( 'refraction-profile-details', { editing: 'open' }, '.rf-pf-form .rf-pf-input', [], [ 'Save changes' ] ),
			widget( 'refraction-profile-activity', { look: 'cards' }, '.rf-pf-act, .rf-pf-empty', [], [ 'My activity' ] ),
			widget( 'refraction-profile-security', {}, '.rf-pf-secret .rf-pf-input', [], [ 'Change password', 'Request my data' ] ),
			widget( 'refraction-profile-card', {}, '.rf-pf-card__code', [], [ 'M-0' ] ),
		],
	},
	// 0.204.0: Login And Registration, every layout. A signed-in visitor would see the greeting only.
	'login-register': {
		type: 'page',
		guest: true,
		elements: () => [ 'card', 'tabs', 'split', 'sliding', 'sides', 'fold', 'steps', 'cover' ].map( ( layout ) => widget( 'refraction-login-register', { layout }, `.rf-la.is-${ layout } .rf-la__screen`, [], [ 'Welcome back' ] ) ),
	},
	// 0.204.0: the User Details widgets, every one of them and every layout.
	'user-details': {
		type: 'page',
		elements: () => {
			const fact = ( name, look, has = [], more = {} ) => widget( `refraction-user-${ name }`, { look, ...more }, `.rf-uf.is-${ look }`, [], has );
			return [
				widget( 'refraction-user-cover', {}, '.rf-uc__button', [], [ 'Change cover' ] ),
				widget( 'refraction-user-photo', { shape: 'hexagon' }, '.rf-up.is-hexagon .rf-pf-photo' ),
				fact( 'name', 'plain' ),
				fact( 'first-name', 'stack', [ 'First name' ] ),
				fact( 'last-name', 'under', [ 'Last name' ] ),
				fact( 'username', 'line', [ 'Username' ] ),
				fact( 'email', 'icon', [ 'Email', '@' ], { copy: 'yes' } ),
				fact( 'phone', 'card', [ 'Phone' ], { editing: 'pencil' } ),
				fact( 'address', 'tab', [ 'Address' ] ),
				fact( 'city', 'bar', [ 'City' ] ),
				fact( 'state', 'frame', [ 'State' ] ),
				fact( 'zip', 'line', [ 'Zip / postal code' ] ),
				fact( 'website', 'icon', [ 'Website' ], { tone: 'solid' } ),
				fact( 'about', 'frame', [ 'About me' ] ),
				fact( 'birthday', 'bar', [ 'Date of birth' ] ),
				fact( 'company', 'tab', [ 'Company' ], { tone: 'solid' } ),
				fact( 'job-title', 'icon', [ 'Job title' ], { tone: 'outline' } ),
				fact( 'since', 'card', [ 'Member since' ], { tone: 'solid' } ),
				fact( 'role', 'pill', [ 'Administrator' ] ),
				fact( 'number', 'card', [ 'M-0' ], { tone: 'outline' } ),
				fact( 'stat', 'pill' ),
				fact( 'field', 'stack', [ 'Shoe size' ], { label: 'Shoe size', type: 'number' } ),
				widget( 'refraction-user-edit', {}, '.rf-uf-do__start .refraction-button', [], [ 'Edit profile' ] ),
				widget( 'refraction-user-logout', {}, '.rf-pf-quiet .refraction-button', [], [ 'Log out' ] ),
			];
		},
	},
	// 0.199.0: Animated Button (its texts bound for in-place editing) beside the core Button.
	buttons: {
		type: 'page',
		elements: () => [
			widget( 'button', { text: 'Core button', link: { url: '#core' } }, '.refraction-button', [], [ 'Core button' ] ),
			...[ 'soft-fill', 'outline-wipe', 'gradient-border', 'plane', 'nebula' ].map( ( design ) => widget( 'refraction-animated-button', { design, text: `Book ${ design }` }, `.rf-ab--${ design }`, [], 'plane' === design ? [] : [ [ 'outline-wipe', 'nebula' ].includes( design ) ? `BOOK ${ design.toUpperCase() }` : `Book ${ design }` ] ) ),
			widget( 'refraction-animated-button', { design: 'icon-cycle', text: '', aria_label: 'Pay' }, '.rf-ab__btn.is-bare .rf-ab__icon' ),
			...[ 'outline', 'slant', 'slide', 'ticket' ].map( ( look ) => widget( 'refraction-dual-button', { look, btn_text: `Go ${ look }`, btn2_text: 'Or not', between: 'text' }, `.rf-db--${ look } .is-2 .refraction-button`, [], [ `Go ${ look }`, 'Or not' ] ) ),
		],
	},
	// Live Background (0.204.0-foundation.6) with Texture, a background picture's overlay and an inner container on top.
	live: {
		type: 'page',
		elements: () => [
			{ id: id(), elType: 'container', isInner: false, settings: { rf_live: 'waves', rf_texture: 'grid', min_height: { unit: 'px', size: 260 } }, elements: [
				widget( 'heading', { title: 'Over the waves' }, '.refraction-heading-title', [], [ 'Over the waves' ] ),
				{ id: id(), elType: 'container', isInner: true, settings: { rf_live: 'soft', rf_live_palette: 'dusk' }, elements: [ widget( 'button', { text: 'Core button', link: { url: '#core' } }, '.refraction-button', [], [ 'Core button' ] ) ] },
			] },
		],
	},
	// Blog Posts and Blog Archive (0.204.0) beside the widgets whose loop, button and heading styles they share.
	// The 3D widgets beside the core widgets whose styles the card's button shares (0.204.0-foundation.5).
	threed: {
		type: 'page',
		elements: () => [
			widget( 'heading', { title: 'Core heading' }, '.refraction-heading-title', [], [ 'Core heading' ] ),
			widget( 'button', { text: 'Core button', link: { url: '#core' } }, '.refraction-button', [], [ 'Core button' ] ),
			widget( 'product-viewer', {}, '.rfpv-canvas' ),
			widget( 'build-scene', {}, '.rf3d-canvas' ),
		],
	},
	blog: {
		type: 'page',
		elements: () => [
			widget( 'heading', { title: 'Core heading' }, '.refraction-heading-title', [], [ 'Core heading' ] ),
			widget( 'button', { text: 'Core button', link: { url: '#core' } }, '.refraction-button', [], [ 'Core button' ] ),
			widget( 'posts', { query_posts_per_page: 2 }, '.refraction-post__title' ),
			...[ 'cards', 'lead', 'overlay', 'mosaic', 'list', 'index', 'timeline' ].map( ( layout ) => widget( 'blog-posts', { layout, query_posts_per_page: 5, show_read_more: 'yes' }, `.rf-blog--${ layout } .rf-blog-post__title` ) ),
			widget( 'blog-archive', { archive_posts_per_page: 3, ttl_title: 'From the notebook' }, '.rf-blog-head h1', [], [ 'From the notebook' ] ),
		],
	},
	// Content Text (0.186.0-ui.3) and Content (0.190.0) beside the core widgets whose styles they share.
	text: {
		type: 'page',
		elements: () => [
			widget( 'heading', { title: 'Core heading' }, '.refraction-heading-title', [], [ 'Core heading' ] ),
			widget( 'content-text', {
				blocks: [
					{ _id: id(), type: 'heading', title: 'Airport transfers' },
					{ _id: id(), type: 'subheading', title: 'Booked in a minute' },
					{ _id: id(), type: 'description', text: 'Fixed prices and local drivers.' },
					{ _id: id(), type: 'list', lines: 'Meet and greet\nFlight tracking', icon: { value: 'fas fa-check', library: 'fa-solid' } },
					{ _id: id(), type: 'text', editor: '<p>Longer text with a <a href="#">link</a>.</p>' },
				],
			}, '.rf-ctx-list .refraction-icon-list-icon svg', [], [ 'Airport transfers', 'Booked in a minute', 'Fixed prices', 'Flight tracking', 'Longer text' ] ),
			// 0.192.0: Icon List rows, each an item with its own icon and link, make one list.
			widget( 'content-text', {
				blocks: [
					{ _id: id(), type: 'heading', title: 'Hotel pickups' },
					{ _id: id(), type: 'list', lines: 'Door to door', icon: { value: 'fas fa-check', library: 'fa-solid' } },
					{ _id: id(), type: 'list', lines: '0800 083 1887', icon: { value: 'fas fa-phone', library: 'fa-solid' }, link: { url: 'tel:08000831887' } },
				],
			}, '.rf-ctx-list .refraction-icon-list-item a', [], [ 'Hotel pickups', 'Door to door', '0800 083 1887' ] ),
			widget( 'text-editor', { editor: '<p>Core text editor</p>' }, 'p', [], [ 'Core text editor' ] ),
			widget( 'icon-list', { icon_list: [ { _id: id(), text: 'Core list item', selected_icon: { value: 'fas fa-check', library: 'fa-solid' } } ] }, '.refraction-icon-list-icon svg', [], [ 'Core list item' ] ),
		],
	},
	// 0.220.0: Accordion's Item Box, Marquee with names and a pause button, Image Stack sized in %.
	boxes: {
		type: 'page',
		elements: () => {
			const kid = ( text ) => ( { id: id(), elType: 'container', isInner: true, settings: { content_width: 'full' }, elements: text ? [ { id: id(), elType: 'widget', widgetType: 'text-editor', settings: { editor: `<p>${ text }</p>` }, elements: [] } ] : [] } );
			const rows = ( ...names ) => names.map( ( name ) => ( { _id: id(), item_title: name } ) );
			const pic = `${ BASE }/wp-includes/images/w-logo-blue.png`;

			return [
				widget( 'nested-accordion', { items: rows( 'Card question', 'Second card' ), item_look: 'card', item_numbers: 'yes' }, '.e-n-accordion-item', [ kid( 'Card answer' ), kid( 'Hidden answer' ) ], [ 'Card question', 'Card answer', 'Second card' ] ),
				widget( 'nested-accordion', { items: rows( 'Panel question', 'Second line' ), item_look: 'panel' }, '.e-n-accordion-item', [ kid( 'Panel answer' ), kid( 'Hidden answer' ) ], [ 'Panel question', 'Panel answer' ] ),
				widget( 'refraction-marquee', { items: [ 1, 2, 3 ].map( ( n ) => ( { _id: id(), type: 'image', image: { url: pic }, label: `Moving ${ n }`, link: { url: `#m${ n }` } } ) ), image_names: 'yes', pause_button: 'yes', separator: 'none' }, '.rf-marquee__toggle', [], [ 'Moving 1' ] ),
				widget( 'refraction-image-stack', { items: rows( 'One', 'Two', 'Three' ).map( ( item ) => ( { ...item, image: { url: pic } } ) ), card_width: { unit: '%', size: 50 } }, '.rf-is__stage', [ kid(), kid(), kid() ], [] ),
				widget( 'refraction-accordion-panels', { look: 'chapters', items: rows( 'Arrive', 'Stay' ).map( ( item ) => ( { ...item, text: 'Panel words', image: { url: pic } } ) ) }, '.rf-ap__panel.is-open', [ kid( 'In the panel' ), kid( 'Hidden panel' ) ], [ 'Arrive', 'Panel words', 'In the panel' ] ),
				widget( 'refraction-scroll-gallery', { items: [ 1, 2, 3, 4 ].map( ( n ) => ( { _id: id(), image: { url: pic }, image_alt: `View ${ n }` } ) ) }, '.rf-sg__pic', [ kid( 'Words in the middle' ) ], [ 'Words in the middle' ] ),
				widget( 'refraction-scroll-container', { items: [ { _id: id(), item_title: 'Words', role: 'middle' }, ...rows( 'One', 'Two', 'Three' ) ] }, '.rf-sg__slot', [ kid( 'Words between' ), kid( 'First one' ), kid( 'Second one' ), kid( 'Third one' ) ], [ 'Words between', 'Second one' ] ),
				widget( 'refraction-text-effects', { hd_title: 'Words that feel', text: 'alive', effect: 'circle-it' }, '.rf-tfx__stage', [], [ 'Words that feel' ] ),
			];
		},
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
		missing: ( item.says || [] ).filter( ( words ) => ( words.startsWith( '!' ) ? el.innerText.includes( words.slice( 1 ) ) : ! el.innerText.includes( words ) ) ),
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

	const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist' ] } );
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

		// Panel sections that must offer the kit's global colors: every color control in them has its globe.
		await preset.editor?.( p );
		for ( const { widget: type, sections } of preset.globes || [] ) {
			const el = list.find( ( item ) => item.type === type );
			await p.evaluate( ( elId ) => {
				const c = refraction.getContainer( elId );
				$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
			}, el.id );
			await p.waitForTimeout( 600 );

			for ( const section of sections ) {
				await p.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' ).catch( () => {} );
				await p.locator( `.refraction-control-${ section }` ).first().click();
				await p.waitForTimeout( 500 );
				const colors = await p.evaluate( () => [ ...document.querySelectorAll( '#refraction-panel .refraction-control-type-color' ) ].map( ( c ) => ( {
					name: [ ...c.classList ].find( ( k ) => k.startsWith( 'refraction-control-' ) && ! k.startsWith( 'refraction-control-type' ) && ! /separator|responsive|hidden/.test( k ) ),
					globe: !! c.querySelector( '.e-global__popover-toggle' ),
				} ) ) );
				const missing = colors.filter( ( c ) => ! c.globe ).map( ( c ) => c.name );
				check( 'edit mode', `${ type } > ${ section }: every color has the global colors globe`, colors.length > 0 && 0 === missing.length, `${ colors.length } colors; no globe: ${ missing.join( ', ' ) }` );
			}
		}

		// ------------------------------------------------------- site
		if ( preset.guest ) {
			await ctx.clearCookies();
		}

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

		// What a manager does (it changes the record, so it runs once the views above were checked).
		if ( preset.flow ) {
			const phone = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, storageState: await ctx.storageState() } );

			for ( const [ label, page ] of [ [ 'flow', p ], [ 'flow phone', await phone.newPage() ] ] ) {
				page.on( 'pageerror', ( e ) => errors.push( e.message ) );
				await page.goto( `${ BASE }/?page_id=${ pageId }` );
				await page.waitForLoadState( 'networkidle' );
				await preset.siteReady?.( page );
				await preset.flow( page, label );
				await page.screenshot( { path: join( SHOTS, `${ label.replace( ' ', '-' ) }.png` ), fullPage: true } );
			}

			await phone.close();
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

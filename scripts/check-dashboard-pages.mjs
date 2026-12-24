#!/usr/bin/env node
/**
 * Dashboard and User Profile pages, and the Record field widgets (0.168.0; SQLite test site, Chromium).
 *
 * Admin: the New Template dialog and the Theme Builder offer Dashboard and User Profile; Settings > Reading has the
 * "Dashboard and User Profile" section and saves it; the Pages list marks the chosen pages. Site: a signed-out visitor
 * is sent to sign in; the Dashboard page shows its template (canvas), the User Profile page its template inside the
 * site's header and footer, with the visitor's details (Visitor Info tag); "Administrators only" sends a subscriber to
 * the User Profile page. Editor: the Records and Record Fields categories only while a Dashboard is edited; a Record
 * field shows the newest record in Edit Mode and a new setting (look, label) shows at once. Site: the Record fields
 * show a record's values in their looks and follow a Records Table row; phone 390 px, nothing wider than the screen.
 *
 * Usage: node scripts/check-dashboard-pages.mjs [--site /tmp/rf-dash-site] [--port 8981] [--shots /tmp/dashboard-shots]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-dash-site' );
const PORT = arg( 'port', '8981' );
const SHOTS = arg( 'shots', '/tmp/dashboard-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 500 ) }` }` );
};
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );
let n = 0;
const id = () => `d${ ( ++n ).toString( 16 ).padStart( 6, '0' ) }`;

function wp( args ) {
	try {
		return execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } );
	} catch ( e ) {
		throw new Error( `wp ${ args.join( ' ' ).slice( 0, 120 ) } failed: ${ String( e.stderr || e.message ).slice( 0, 600 ) }` );
	}
}
const php = ( code ) => wp( [ 'eval', code ] ).trim();
const logSize = () => ( existsSync( LOG ) ? statSync( LOG ).size : 0 );
const logTail = ( from ) => ( existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( from ) : '' );

function template( title, type, elements, settings = {} ) {
	const pid = wp( [ 'post', 'create', '--post_type=refraction_library', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] ).trim();
	wp( [ 'post', 'meta', 'update', pid, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_template_type', type ] );
	wp( [ 'post', 'meta', 'update', pid, '_refraction_data', JSON.stringify( elements ) ] );
	if ( Object.keys( settings ).length ) {
		wp( [ 'post', 'meta', 'update', pid, '_refraction_page_settings', JSON.stringify( settings ), '--format=json' ] );
	}
	return pid;
}

function page( title ) {
	return wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--post_content=The page\'s own words.', '--porcelain' ] ).trim();
}

/* ------------------------------------------------------------------ data */

function seed() {
	php( `
		$c = new Refraction\\Modules\\FormBuilder\\Classes\\Collections();
		if ( $c->get( 'jobs' ) ) { ( new Refraction\\Modules\\FormBuilder\\Classes\\Records() )->delete_all( 'jobs' ); }
		$c->save( [
			'label' => 'Jobs', 'slug' => 'jobs',
			'statuses' => [ [ 'key' => 'new', 'label' => 'New', 'color' => 'primary' ], [ 'key' => 'done', 'label' => 'Done', 'color' => 'success' ] ],
			'default_status' => 'new',
			'settings' => [ 'currency_symbol' => '£' ],
			'fields' => [
				[ 'type' => 'text', 'label' => 'Customer', 'key' => 'customer' ],
				[ 'type' => 'email', 'label' => 'Email', 'key' => 'email' ],
				[ 'type' => 'phone', 'label' => 'Phone', 'key' => 'phone' ],
				[ 'type' => 'url', 'label' => 'Website', 'key' => 'site' ],
				[ 'type' => 'number', 'label' => 'Rooms', 'key' => 'rooms' ],
				[ 'type' => 'currency', 'label' => 'Price', 'key' => 'price' ],
				[ 'type' => 'date', 'label' => 'Day', 'key' => 'day' ],
				[ 'type' => 'select', 'label' => 'Size', 'key' => 'size', 'options' => [ [ 'label' => 'Small flat', 'value' => 'small' ], [ 'label' => 'Large house', 'value' => 'large' ] ] ],
				[ 'type' => 'radio', 'label' => 'Visit', 'key' => 'visit', 'options' => [ [ 'label' => 'Morning', 'value' => 'am' ], [ 'label' => 'Afternoon', 'value' => 'pm' ] ] ],
				[ 'type' => 'checkbox', 'label' => 'Extras', 'key' => 'extras', 'options' => [ [ 'label' => 'Oven', 'value' => 'oven' ], [ 'label' => 'Windows', 'value' => 'windows' ], [ 'label' => 'Fridge', 'value' => 'fridge' ] ] ],
				[ 'type' => 'toggle', 'label' => 'Pets', 'key' => 'pets' ],
				[ 'type' => 'rating', 'label' => 'Score', 'key' => 'score' ],
				[ 'type' => 'textarea', 'label' => 'Notes', 'key' => 'notes' ],
			],
		] );
		$d = $c->get( 'jobs' );
		$r = new Refraction\\Modules\\FormBuilder\\Classes\\Records();
		$rows = [
			[ 'customer' => 'Aileen Fraser', 'email' => 'aileen@example.com', 'phone' => '+44 7700 900111', 'site' => 'https://fraser.example.com/', 'rooms' => '3', 'price' => '120', 'day' => '2026-07-14', 'size' => 'small', 'visit' => 'am', 'extras' => [ 'oven', 'windows' ], 'pets' => '1', 'score' => '4', 'notes' => "Key under the mat\\nRing twice" ],
			[ 'customer' => 'Jamie Smith', 'email' => 'jamie@example.com', 'phone' => '+44 7700 900222', 'site' => '', 'rooms' => '5', 'price' => '200', 'day' => '2026-07-20', 'size' => 'large', 'visit' => 'pm', 'extras' => [ 'fridge' ], 'pets' => '0', 'score' => '5', 'notes' => '' ],
		];
		foreach ( $rows as $i => $values ) {
			$rid = $r->insert( $d, $values, 'new' );
			wp_update_post( [ 'ID' => $rid, 'post_title' => $values['customer'], 'post_date' => sprintf( '2026-06-%02d 10:00:00', 10 + $i ), 'post_date_gmt' => sprintf( '2026-06-%02d 10:00:00', 10 + $i ) ] );
		}
		echo 'ok';
	` );
}

const FIELDS = [
	[ 'text', 'customer', {} ],
	[ 'email', 'email', { look: 'link' } ],
	[ 'phone', 'phone', { look: 'button', link_text: 'Call' } ],
	[ 'url', 'site', { look: 'link' } ],
	[ 'number', 'rooms', { after: 'rooms' } ],
	[ 'currency', 'price', {} ],
	[ 'date', 'day', { look: 'custom', date_format: 'j F Y' } ],
	[ 'select', 'size', { look: 'badge' } ],
	[ 'radio', 'visit', {} ],
	[ 'checkbox', 'extras', { look: 'badges' } ],
	[ 'toggle', 'pets', { yes_text: 'Has pets', no_text: 'No pets' } ],
	[ 'rating', 'score', {} ],
	[ 'textarea', 'notes', {} ],
];
const fieldWidget = ( type, key, settings = {} ) => ( {
	id: id(), elType: 'widget', widgetType: `refraction-record-field-${ type }`,
	settings: { collection: 'jobs', field: key, access: 'logged', empty_text: 'Not given', ...settings }, elements: [],
} );
const table = () => ( {
	id: id(), elType: 'widget', widgetType: 'refraction-records-table',
	settings: { collection: 'jobs', access: 'logged', per_page: 10, orderby: '_created', order: 'desc', columns: [ { _id: 'c1', col_label: 'Customer', col_type: 'text', col_field: 'customer' } ] },
	elements: [],
} );

/* -------------------------------------------------------------- browser */

async function signIn( browser, user, pass, viewport = { width: 1400, height: 950 } ) {
	const ctx = await browser.newContext( { viewport } );
	const p = await ctx.newPage();
	await p.goto( `${ BASE }/wp-login.php` );
	await p.fill( '#user_login', user );
	await p.fill( '#user_pass', pass );
	await Promise.all( [ p.waitForURL( ( u ) => ! /wp-login/.test( u.toString() ), { timeout: 120000, waitUntil: 'commit' } ), p.click( '#wp-submit' ) ] );
	return { ctx, p };
}

const values = ( p ) => p.evaluate( () => Object.fromEntries( [ ...document.querySelectorAll( '.refraction-widget-record-field' ) ].map( ( w ) => [
	w.dataset.widget_type.replace( 'refraction-record-field-', '' ).replace( '.default', '' ),
	{
		label: w.querySelector( '.rf-rf-label' )?.textContent.trim() || '',
		value: w.querySelector( '.rf-rf-value' )?.textContent.replace( /\s+/g, ' ' ).trim() || '',
		html: w.querySelector( '.rf-rf-value' )?.innerHTML || '',
	},
] ) ) );

async function main() {
	mkdirSync( SHOTS, { recursive: true } );
	const from = logSize();
	seed();
	const count = php( `echo ( new Refraction\\Modules\\FormBuilder\\Classes\\Records() )->count( 'jobs' );` );
	check( 'setup', 'a Jobs collection with 2 records', '2' === count, count );

	php( `if ( ! get_user_by( 'login', 'sub1' ) ) { $u = wp_create_user( 'sub1', 'sub1-pass-9', 'sub1@example.com' ); wp_update_user( [ 'ID' => $u, 'first_name' => 'Sam', 'last_name' => 'Sub' ] ); update_user_meta( $u, 'rfb_phone', '+44 7700 900999' ); update_user_meta( $u, 'rfb_city', 'Inverness' ); } echo 'ok';` );

	const dash = template( 'Jobs dashboard', 'dashboard', [
		{ id: id(), elType: 'container', settings: { flex_direction: 'column' }, elements: [
			{ id: id(), elType: 'widget', widgetType: 'heading', settings: { title: 'Jobs board' }, elements: [] },
			table(),
			...FIELDS.map( ( [ t, k, s ] ) => fieldWidget( t, k, s ) ),
		] },
	] );
	const profile = template( 'My profile', 'user-profile', [
		{ id: id(), elType: 'container', settings: {}, elements: [
			{ id: id(), elType: 'widget', widgetType: 'heading', settings: { title: 'Your details' }, elements: [] },
			{ id: id(), elType: 'widget', widgetType: 'text-editor', settings: { editor: 'City:', __dynamic__: { editor: '[refraction-tag id="aa11" name="user-info" settings="%7B%22field%22%3A%22city%22%7D"]' } }, elements: [] },
			{ id: id(), elType: 'widget', widgetType: 'heading', settings: { title: 'x', __dynamic__: { title: '[refraction-tag id="aa12" name="user-info" settings="%7B%22field%22%3A%22phone%22%7D"]' } }, elements: [] },
		] },
	] );
	const dashPage = page( 'Dashboard' );
	const profilePage = page( 'My account' );

	const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
	const admin = await signIn( browser, 'admin', 'admin' );
	const p = admin.p;

	// ------------------------------------------------------------ admin
	await p.goto( `${ BASE }/wp-admin/admin.php?page=refraction-theme-builder&tab=dashboard` );
	const tabs = await p.locator( '.rtb-tab-label' ).allInnerTexts();
	check( 'admin', 'Theme Builder has Dashboards and User Profiles tabs', tabs.includes( 'Dashboards' ) && tabs.includes( 'User Profiles' ), tabs.join( ',' ) );
	const rows = await p.locator( '.rtb-table .row-title' ).allInnerTexts();
	check( 'admin', 'the Dashboards tab lists the template, with no conditions column', rows.includes( 'Jobs dashboard' ) && 0 === await p.locator( '.column-conditions' ).count(), rows.join( ',' ) );
	await p.locator( '.page-title-action' ).first().click();
	await p.waitForSelector( '#refraction-new-template__form__template-type', { timeout: 15000 } );
	const types = await p.locator( '#refraction-new-template__form__template-type option' ).allInnerTexts();
	check( 'admin', 'the New Template dialog offers Dashboard and User Profile, Dashboard chosen from the tab', types.includes( 'Dashboard' ) && types.includes( 'User Profile' ) && 'dashboard' === await p.inputValue( '#refraction-new-template__form__template-type' ), types.join( ',' ) );
	await p.screenshot( { path: join( SHOTS, 'admin-new-template.png' ) } );

	await p.goto( `${ BASE }/wp-admin/options-reading.php` );
	const section = await p.evaluate( () => ( {
		heading: [ ...document.querySelectorAll( 'h2' ) ].some( ( h ) => 'Dashboard and User Profile' === h.textContent.trim() ),
		anchor: !! document.getElementById( 'refraction-site-pages' ),
		dashTemplates: [ ...document.querySelectorAll( '#refraction_dashboard_template option' ) ].map( ( o ) => o.textContent ),
		profileTemplates: [ ...document.querySelectorAll( '#refraction_profile_template option' ) ].map( ( o ) => o.textContent ),
		pages: !! document.querySelector( 'select#refraction_dashboard_page' ) && !! document.querySelector( 'select#refraction_profile_page' ),
	} ) );
	check( 'settings', 'Settings > Reading has the Dashboard and User Profile section with page and template choices', section.heading && section.anchor && section.pages && section.dashTemplates.includes( 'Jobs dashboard' ) && section.profileTemplates.includes( 'My profile' ), JSON.stringify( section ) );
	await p.selectOption( '#refraction_dashboard_page', dashPage );
	await p.selectOption( '#refraction_dashboard_template', dash );
	await p.selectOption( '#refraction_dashboard_access', 'admins' );
	await p.selectOption( '#refraction_profile_page', profilePage );
	await p.selectOption( '#refraction_profile_template', profile );
	await p.locator( '#refraction-site-pages' ).scrollIntoViewIfNeeded();
	await p.screenshot( { path: join( SHOTS, 'settings-reading.png' ), fullPage: true } );
	await Promise.all( [ p.waitForURL( /settings-updated/ ), p.click( '#submit' ) ] );
	const saved = php( `echo wp_json_encode( [ get_option( 'refraction_dashboard_page' ), get_option( 'refraction_dashboard_template' ), get_option( 'refraction_dashboard_access' ), get_option( 'refraction_profile_page' ), get_option( 'refraction_profile_template' ) ] );` );
	check( 'settings', 'the choices are saved', JSON.stringify( JSON.parse( saved ).map( ( x ) => String( x || 0 ) ) ) === JSON.stringify( [ dashPage, dash, 'admins', profilePage, profile ] ), saved );

	await p.goto( `${ BASE }/wp-admin/edit.php?post_type=page` );
	const states = await p.evaluate( () => [ ...document.querySelectorAll( '.post-state' ) ].map( ( s ) => s.textContent.trim() ) );
	check( 'settings', 'the Pages list marks the Dashboard Page and the User Profile Page', states.includes( 'Dashboard Page' ) && states.includes( 'User Profile Page' ), states.join( ',' ) );

	// ------------------------------------------------------------ site
	const anon = await browser.newContext();
	const ap = await anon.newPage();
	await ap.goto( `${ BASE }/?page_id=${ dashPage }` );
	check( 'site', 'a signed-out visitor is sent to sign in', /wp-login\.php/.test( ap.url() ) && /redirect_to/.test( ap.url() ), ap.url() );
	await anon.close();

	await p.goto( `${ BASE }/?page_id=${ dashPage }` );
	await p.waitForSelector( '.refraction-widget-record-field', { timeout: 30000, state: 'attached' } );
	const shell = await p.evaluate( () => ( {
		canvas: document.body.classList.contains( 'refraction-template-canvas' ),
		heading: document.querySelector( '.refraction-heading-title' )?.textContent,
		own: document.body.textContent.includes( 'The page\'s own words.' ),
		fields: document.querySelectorAll( '.refraction-widget-record-field' ).length,
		waiting: document.querySelectorAll( '.rf-rf-value' ).length,
	} ) );
	check( 'site', 'the Dashboard page shows its template, only that (canvas), not the page\'s own words', shell.canvas && 'Jobs board' === shell.heading && ! shell.own, JSON.stringify( shell ) );
	check( 'site', 'the Record fields wait for a record (no value before one is chosen)', 13 === shell.fields && 0 === shell.waiting, JSON.stringify( shell ) );

	await p.waitForSelector( '.rf-rt tbody tr.rf-rec-row', { timeout: 30000 } );
	const rowNames = await p.locator( '.rf-rt tbody tr.rf-rec-row' ).allInnerTexts();
	const aileen = rowNames.findIndex( ( t ) => /Aileen/.test( t ) );
	await p.locator( '.rf-rt tbody tr.rf-rec-row' ).nth( aileen ).click();
	await p.waitForFunction( () => document.querySelectorAll( '.rf-rf-value' ).length >= 13, null, { timeout: 20000 } );
	await sleep( 400 );
	let v = await values( p );
	check( 'fields', 'a table row fills the fields: Text with its own label', 'Customer' === v.text?.label && 'Aileen Fraser' === v.text.value, JSON.stringify( v.text ) );
	check( 'fields', 'Email as a mailto link', /href="mailto:aileen@example.com"/.test( v.email?.html ), v.email?.html );
	check( 'fields', 'Phone as the Button widget\'s button, "Call", tel: link', /refraction-button/.test( v.phone?.html ) && /href="tel:\+447700900111"/.test( v.phone.html ) && 'Call' === v.phone.value, v.phone?.html );
	check( 'fields', 'Website as a link without https://', /href="https:\/\/fraser.example.com\/"/.test( v.url?.html ) && 'fraser.example.com' === v.url.value, v.url?.html );
	check( 'fields', 'Number with words after, a space between', /^3\s*rooms$/.test( v.number?.value ) && /rf-rf-affix--after/.test( v.number.html ), v.number?.html );
	check( 'fields', 'Amount in the collection currency', '£120.00' === v.currency?.value, v.currency?.value );
	check( 'fields', 'Date in a custom format', '14 July 2026' === v.date?.value, v.date?.value );
	check( 'fields', 'Dropdown as a badge with the choice\'s label', /rf-rf-badge/.test( v.select?.html ) && 'Small flat' === v.select.value, v.select?.html );
	check( 'fields', 'Choice (one) as text', 'Morning' === v.radio?.value, v.radio?.value );
	check( 'fields', 'Choices (many) as badges', 2 === ( v.checkbox?.html.match( /rf-rf-badge"/g ) || [] ).length && /Oven/.test( v.checkbox.value ) && /Windows/.test( v.checkbox.value ), v.checkbox?.html );
	check( 'fields', 'Yes / No with its own words', 'Has pets' === v.toggle?.value, v.toggle?.value );
	check( 'fields', 'Rating as 4 of 5 stars', 4 === ( v.rating?.html.match( /is-on/g ) || [] ).length && /4 out of 5/.test( v.rating.html ), v.rating?.html );
	check( 'fields', 'Long text keeps its line breaks', /Key under the mat<br>\s*Ring twice/.test( v.textarea?.html ), v.textarea?.html );
	await p.screenshot( { path: join( SHOTS, 'site-dashboard.png' ), fullPage: true } );

	const jamie = rowNames.findIndex( ( t ) => /Jamie/.test( t ) );
	await p.locator( '.rf-rt tbody tr.rf-rec-row' ).nth( jamie ).click();
	await p.waitForFunction( () => /Jamie/.test( document.querySelector( '[data-widget_type="refraction-record-field-text.default"] .rf-rf-value' )?.textContent || '' ), null, { timeout: 20000 } );
	// Each Record field fetches its own answer, so they do not land together: wait until none is loading.
	await p.waitForFunction( () => ! document.querySelector( '.rf-rf.is-loading' ), null, { timeout: 20000 } );
	await sleep( 300 );
	v = await values( p );
	check( 'fields', 'another row: the fields follow (Jamie, No pets, Large house)', 'Jamie Smith' === v.text?.value && 'No pets' === v.toggle?.value && 'Large house' === v.select?.value, JSON.stringify( [ v.text, v.toggle, v.select ] ) );
	check( 'fields', 'an empty answer shows the empty words', 'Not given' === v.url?.value && 'Not given' === v.textarea?.value, JSON.stringify( [ v.url, v.textarea ] ) );

	// Two rows clicked one after the other, and the first one's answers come last: the second row's record stays.
	let held = true;
	await p.route( '**/*', async ( route ) => {
		if ( held && 'POST' === route.request().method() ) {
			await sleep( 2500 );
		}
		await route.continue().catch( () => {} );
	} );
	await p.locator( '.rf-rt tbody tr.rf-rec-row' ).nth( jamie ? 0 : 1 ).click();
	await sleep( 200 );
	held = false;
	await p.locator( '.rf-rt tbody tr.rf-rec-row' ).nth( jamie ).click();
	await sleep( 4500 );
	v = await values( p );
	check( 'fields', 'two rows clicked quickly: a late answer for the first does not replace the second', 'Jamie Smith' === v.text?.value && 'No pets' === v.toggle?.value && 'Large house' === v.select?.value, JSON.stringify( [ v.text?.value, v.toggle?.value, v.select?.value ] ) );
	await p.unroute( '**/*' );

	await p.goto( `${ BASE }/?page_id=${ dashPage }&record=${ php( "$r = ( new Refraction\\Modules\\FormBuilder\\Classes\\Records() )->query( ( new Refraction\\Modules\\FormBuilder\\Classes\\Collections() )->get( 'jobs' ), [ 'search' => 'Aileen' ] ); echo $r['items'][0]['id'];" ) }` );
	v = await values( p );
	check( 'fields', '?record=ID fills the fields when the page is drawn', 'Aileen Fraser' === v.text?.value && /refraction-button/.test( v.phone?.html ), JSON.stringify( v.text ) );

	// Phone width.
	const phone = await browser.newContext( { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, storageState: await admin.ctx.storageState() } );
	const pp = await phone.newPage();
	await pp.goto( `${ BASE }/?page_id=${ dashPage }` );
	await pp.waitForSelector( '.rf-rt tbody tr.rf-rec-row', { timeout: 30000 } );
	await pp.locator( '.rf-rt tbody tr.rf-rec-row' ).first().tap();
	await pp.waitForFunction( () => document.querySelectorAll( '.rf-rf-value' ).length >= 13, null, { timeout: 20000 } );
	await sleep( 300 );
	const fit = await pp.evaluate( () => ( {
		doc: document.documentElement.scrollWidth,
		wide: [ ...document.querySelectorAll( '.refraction-widget-record-field' ) ].filter( ( w ) => w.getBoundingClientRect().right > window.innerWidth + 1 ).length,
		dir: getComputedStyle( document.querySelector( '.rf-rf__inner' ) ).flexDirection,
	} ) );
	check( 'phone', '390 px: a tap on a row fills the fields, label above, nothing wider than the screen', fit.doc <= 390 && 0 === fit.wide && 'column' === fit.dir, JSON.stringify( fit ) );
	await pp.screenshot( { path: join( SHOTS, 'phone-dashboard.png' ), fullPage: true } );
	await phone.close();

	// Subscriber: no Dashboard ("Administrators only"), their own profile.
	const sub = await signIn( browser, 'sub1', 'sub1-pass-9' );
	await sub.p.goto( `${ BASE }/?page_id=${ dashPage }` );
	check( 'site', 'Administrators only: a subscriber is sent to the User Profile page', new RegExp( `page_id=${ profilePage }` ).test( sub.p.url() ), sub.p.url() );
	const prof = await sub.p.evaluate( () => ( {
		text: document.body.innerText,
		canvas: document.body.classList.contains( 'refraction-template-canvas' ),
		full: document.body.classList.contains( 'refraction-template-full-width' ),
	} ) );
	check( 'site', 'the User Profile page shows its template inside the site\'s header and footer', prof.full && ! prof.canvas && /Your details/.test( prof.text ), JSON.stringify( { full: prof.full, canvas: prof.canvas } ) );
	check( 'site', 'Visitor Info shows the visitor\'s own city and phone', /Inverness/.test( prof.text ) && /\+44 7700 900999/.test( prof.text ), prof.text.slice( 0, 300 ) );
	await sub.ctx.close();

	// ------------------------------------------------------------ editor
	const plain = page( 'Plain page' );
	wp( [ 'post', 'meta', 'update', plain, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', plain, '_refraction_data', JSON.stringify( [ { id: id(), elType: 'container', settings: {}, elements: [] } ] ) ] );
	await p.goto( `${ BASE }/wp-admin/post.php?post=${ plain }&action=refraction`, { timeout: 120000 } );
	await p.waitForFunction( () => window.refraction && window.$e && refraction.documents?.getCurrent() && document.querySelector( '.refraction-panel-category' ), null, { timeout: 120000 } );
	await sleep( 1500 );
	const plainCats = await p.evaluate( () => [ !! document.querySelector( '#refraction-panel-category-refraction-records .refraction-element' ), !! document.querySelector( '#refraction-panel-category-refraction-record-fields .refraction-element' ) ] );
	check( 'editor', 'a normal page offers neither the Records nor the Record Fields widgets', ! plainCats[ 0 ] && ! plainCats[ 1 ], JSON.stringify( plainCats ) );

	await p.goto( `${ BASE }/wp-admin/post.php?post=${ dash }&action=refraction`, { timeout: 120000 } );
	await p.waitForFunction( () => window.refraction && window.$e && refraction.documents?.getCurrent() && document.querySelector( '.refraction-panel-category' ), null, { timeout: 120000 } );
	await sleep( 2500 );
	const cats = await p.evaluate( () => ( {
		records: [ ...document.querySelectorAll( '#refraction-panel-category-refraction-records .refraction-element .title' ) ].map( ( t ) => t.textContent.trim() ),
		fields: [ ...document.querySelectorAll( '#refraction-panel-category-refraction-record-fields .refraction-element .title' ) ].map( ( t ) => t.textContent.trim() ),
	} ) );
	check( 'editor', 'a Dashboard offers the Records widgets', [ 'Sidebar Panel', 'Records Table', 'Record Details' ].every( ( t ) => cats.records.includes( t ) ), cats.records.join( ',' ) );
	check( 'editor', 'and a Record Fields category with a widget per field type', 30 <= cats.fields.length && [ 'Reference Number', 'Sub Total', 'Text', 'Choice (one)', 'Choices (many)', 'Dropdown', 'Number', 'Email', 'Phone' ].every( ( t ) => cats.fields.includes( t ) ), cats.fields.join( ',' ) );

	const frame = p.frame( { name: 'refraction-preview-iframe' } ) || p.frames().find( ( f ) => f.url().includes( 'refraction-preview' ) );
	await frame.waitForSelector( '.refraction-widget-record-field .rf-rf-value', { timeout: 30000 } );
	const edit = await values( frame );
	check( 'editor', 'Edit Mode shows the newest record in the fields', 'Jamie Smith' === edit.text?.value && 'Large house' === edit.select?.value, JSON.stringify( edit.text ) );

	const setField = ( type, settings ) => p.evaluate( async ( [ t, s ] ) => {
		const find = ( c ) => ( c.model.get( 'widgetType' ) === `refraction-record-field-${ t }` ? c : ( c.children || [] ).map( find ).find( Boolean ) );
		const el = find( refraction.getPreviewContainer() );
		$e.run( 'document/elements/settings', { container: el, settings: s } );
		await new Promise( ( r ) => setTimeout( r, 2500 ) );
	}, [ type, settings ] );
	await setField( 'select', { look: 'text', label_mode: 'custom', label_text: 'Home size' } );
	let after = await values( frame );
	check( 'editor', 'a new look and label show at once (Dropdown as text, "Home size")', 'Home size' === after.select?.label && ! /rf-rf-badge/.test( after.select.html ) && 'Large house' === after.select.value, JSON.stringify( after.select ) );
	await setField( 'rating', { look: 'text' } );
	after = await values( frame );
	check( 'editor', 'Rating as text shows at once', '5 / 5' === after.rating?.value, JSON.stringify( after.rating ) );
	await setField( 'phone', { look: 'button', btn_background_color: '#ff0000' } );
	const btnBg = await frame.evaluate( () => getComputedStyle( document.querySelector( '[data-widget_type="refraction-record-field-phone.default"] .refraction-button' ) ).backgroundColor );
	check( 'editor', 'the phone button takes the Button widget\'s style settings at once', 'rgb(255, 0, 0)' === btnBg, btnBg );
	const layoutDir = await ( async () => {
		await setField( 'text', { layout: 'row' } );
		return frame.evaluate( () => getComputedStyle( document.querySelector( '[data-widget_type="refraction-record-field-text.default"] .rf-rf__inner' ) ).flexDirection );
	} )();
	check( 'editor', 'Style > Label: Beside the value shows at once', 'row' === layoutDir, layoutDir );
	await p.screenshot( { path: join( SHOTS, 'editor-dashboard.png' ) } );

	const errors = logTail( from ).split( '\n' ).filter( ( l ) => /PHP (Fatal|Warning|Notice|Deprecated)/.test( l ) && /refraction/.test( l ) );
	check( 'log', 'no PHP errors from Refraction', 0 === errors.length, errors.slice( 0, 3 ).join( '\n' ) );

	await browser.close();
	console.log( failures ? `\n${ failures } check(s) failed` : '\nall checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

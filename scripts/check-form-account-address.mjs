#!/usr/bin/env node
/**
 * Address parts and Account field check (0.165.0, SQLite test site, Chromium).
 *
 * Address: City, State and Zip boxes under the address; picking a suggestion ("Street | City | State | Zip" line of the
 * owner's list) fills them and keeps the street in the address box; each is its own answer and records table column;
 * their style settings show in Edit Mode.
 * Account: Guest Booking / Create an account / Sign in tabs; Create an account checks the two passwords and makes a
 * WordPress user (signed in); Sign in refuses a wrong password and signs in with the right one; a taken email is told;
 * no password is saved; a signed-in visitor sees who they are. Panel, Edit Mode, the site and a 390 px touch phone.
 *
 * Usage: node scripts/check-form-account-address.mjs [--site /tmp/rf-acct-site] [--port 8973] [--shots /tmp/form-account-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { openGroup } from './lib/panel-groups.mjs';

const HERE = dirname( fileURLToPath( import.meta.url ) );
const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-acct-site' );
const PORT = arg( 'port', '8973' );
const SHOTS = arg( 'shots', '/tmp/form-account-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );
const SEED = join( HERE, 'fixtures/form-builder-seed.php' );
const BUILDER = `${ BASE }/wp-admin/admin.php?page=refraction-builder`;
const STAMP = Date.now().toString( 36 );
const EMAIL = `ann.${ STAMP }@example.com`;
const LINE = '3911 S Figueroa St | Los Angeles | CA | 90037';

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) { failures++; }
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 500 ) }` }` );
};
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

function findChromium() {
	if ( process.env.CHROMIUM ) { return process.env.CHROMIUM; }
	const root = '/opt/pw-browsers';
	if ( ! existsSync( root ) ) { return undefined; }
	for ( const d of readdirSync( root ).filter( ( x ) => /^chromium-\d+$/.test( x ) ).sort().reverse() ) {
		for ( const sub of [ 'chrome-linux64/chrome', 'chrome-linux/chrome' ] ) {
			if ( existsSync( join( root, d, sub ) ) ) { return join( root, d, sub ); }
		}
	}
	return undefined;
}

function wp( args, env = {} ) {
	try {
		return execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', env: { ...process.env, ...env }, stdio: [ 'ignore', 'pipe', 'pipe' ] } );
	} catch ( e ) {
		throw new Error( `wp ${ args.join( ' ' ).slice( 0, 120 ) } failed: ${ String( e.stderr || e.message ).slice( 0, 600 ) }` );
	}
}
const seed = ( action, spec = {} ) => {
	const out = wp( [ 'eval-file', SEED ], { FB_ACTION: action, FB_SPEC: JSON.stringify( spec ) } );
	return JSON.parse( out.slice( out.indexOf( '{' ) ) );
};
const logSize = () => ( existsSync( LOG ) ? statSync( LOG ).size : 0 );
const logTail = ( from ) => ( existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( from ) : '' );
const up = async () => { try { await fetch( `${ BASE }/wp-login.php` ); return true; } catch { return false; } };

async function login( browser ) {
	const ctx = await browser.newContext( { viewport: { width: 1500, height: 1000 } } );
	const page = await ctx.newPage();
	await page.goto( `${ BASE }/wp-login.php` );
	await page.fill( '#user_login', 'admin' );
	await page.fill( '#user_pass', 'admin' );
	await Promise.all( [ page.waitForURL( /wp-admin/, { timeout: 120000 } ), page.click( '#wp-submit' ) ] );
	return page;
}

async function main() {
	if ( ! existsSync( join( WPDIR, 'wp-config.php' ) ) ) { throw new Error( `no WordPress at ${ WPDIR }; run scripts/setup-menu-test-site.sh` ); }
	mkdirSync( SHOTS, { recursive: true } );

	let server;
	if ( ! ( await up() ) ) {
		server = spawn( 'php', [ '-S', `127.0.0.1:${ PORT }`, '-t', WPDIR ], { stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } } );
		for ( let i = 0; i < 50 && ! ( await up() ); i++ ) { await sleep( 200 ); }
	}

	const logStart = logSize();
	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];
	const watch = ( p, label ) => p.on( 'pageerror', ( e ) => errors.push( `[${ label }] ${ e.message }` ) );

	try {
		wp( [ 'rewrite', 'structure', '/%postname%/', '--hard' ] );
		wp( [ 'transient', 'delete', '--all' ] );
		const page = await login( browser );
		watch( page, 'editor' );
		await page.goto( BUILDER );
		const newHref = await page.locator( 'a:has-text("New form")' ).first().getAttribute( 'href' );
		await page.goto( newHref, { timeout: 120000 } );
		await page.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '.refraction-panel-category' ) && Object.keys( refraction.widgetsCache.heading?.controls || {} ).length, null, { timeout: 120000 } );
		await page.waitForTimeout( 2000 );

		await page.evaluate( ( line ) => {
			const add = ( container, model ) => $e.run( 'document/elements/create', { container, model, options: { edit: false } } );
			const root = refraction.getPreviewContainer();
			const box = add( root, { elType: 'container', settings: { flex_direction: 'column' } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-name', settings: { field_label: 'Your name', field_key: 'who' } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-email', settings: { field_label: 'Email', field_key: 'email', field_required: 'yes' } } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-address', settings: {
				field_label: 'Pickup address', field_key: 'pickup', address_list: line + '\nNairn, Highland, IV12 4AU',
				address_parts: [ 'city', 'state', 'postcode' ], address_postcode_label: 'Zip code', address_parts_text: '#ff0000',
				address_w_city: { unit: '%', size: 50 }, address_w_state: { unit: '%', size: 25 }, address_w_postcode: { unit: '%', size: 25 },
			} } );
			add( box, { elType: 'widget', widgetType: 'rfb-field-account', settings: { field_label: 'Your account', field_key: 'acct', hide_label: 'yes' } } );
			add( root, { elType: 'widget', widgetType: 'rfb-submit', settings: { text: 'Submit' } } );
		}, LINE );
		await page.waitForTimeout( 3000 );
		await page.evaluate( () => $e.run( 'navigator/close' ) ).catch( () => {} );

		const preview = page.frameLocator( '#refraction-preview-iframe' );
		const pf = ( key ) => preview.locator( `[data-rfb-key="${ key }"]` );
		const visible = ( id ) => page.locator( `.refraction-control-${ id }:visible` ).count().then( ( n ) => n >= 1 );
		const open = async ( n ) => {
			await page.evaluate( ( i ) => {
				const c = refraction.getPreviewContainer().children[ 0 ].children[ i ];
				$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
			}, n );
			await page.waitForTimeout( 900 );
		};
		const acc = async ( text ) => {
			await openGroup( page, text ).catch( () => {} );
			await page.waitForTimeout( 400 );
		};
		const setOn = ( i, settings ) => page.evaluate( ( [ n, s ] ) => {
			const el = refraction.getPreviewContainer().children[ 0 ].children[ n ];
			$e.run( 'document/elements/settings', { container: el, settings: s } );
		}, [ i, settings ] );

		// ------------------------------------------------------------ the panel
		await open( 2 );
		await acc( 'City, State and Zip boxes' );
		check( 'panel', 'Address > City, State and Zip boxes: which boxes, each label and placeholder, required, table', await visible( 'address_parts' ) && await visible( 'address_city_label' ) && await visible( 'address_postcode_placeholder' ) && await visible( 'address_parts_required' ) && await visible( 'address_parts_table' ) );
		await page.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
		await page.waitForTimeout( 600 );
		await page.locator( '.refraction-control-section_style_address_parts' ).click();
		await page.waitForTimeout( 600 );
		const ps = {};
		for ( const head of [ null, 'Labels', 'Boxes' ] ) {
			if ( head ) { await acc( head ); }
			for ( const id of [ 'address_w_city', 'address_w_postcode', 'address_parts_gap', 'address_parts_label_color', 'address_parts_height', 'address_parts_text', 'address_parts_bg', 'address_parts_border', 'address_parts_radius' ] ) { ps[ id ] = ps[ id ] || await visible( id ); }
		}
		check( 'panel', 'Style > City, State and Zip boxes: widths per box, spaces, label, height, text, background, border, corners', Object.values( ps ).every( Boolean ), JSON.stringify( ps ) );
		await page.screenshot( { path: join( SHOTS, 'panel-address-parts.png' ) } );

		await open( 3 );
		await acc( 'Ways to book' );
		check( 'panel', 'Account > Ways to book: tabs, open first, show in the editor, email key, shortest password', await visible( 'account_tabs' ) && await visible( 'account_first' ) && await visible( 'account_preview' ) && await visible( 'account_email' ) && await visible( 'account_min' ) );
		await page.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
		await page.waitForTimeout( 600 );
		await page.locator( '.refraction-control-section_style_account_tabs' ).click();
		await page.waitForTimeout( 600 );
		const as = {};
		for ( const id of [ 'account_tabs_stack', 'account_bar_bg', 'account_tab_height', 'account_tab_radius', 'account_tab_color_normal', 'account_tab_bg_normal' ] ) { as[ id ] = await visible( id ); }
		check( 'panel', 'Style > Account tabs: layout, bar, height, corners, Normal / Hover / Chosen colors', Object.values( as ).every( Boolean ), JSON.stringify( as ) );
		await page.screenshot( { path: join( SHOTS, 'panel-account.png' ) } );

		// ------------------------------------------------------------ Edit Mode
		const ed = await pf( 'pickup' ).evaluate( ( w ) => {
			const group = w.closest( '.rfb-addr-group' );
			const row = group.querySelector( '.rfb-addr-parts' );
			const boxes = Array.from( row.querySelectorAll( '.rfb-field' ) );
			return {
				labels: boxes.map( ( b ) => b.querySelector( 'label' ).textContent.trim() ),
				share: Math.round( boxes[ 0 ].getBoundingClientRect().width / row.getBoundingClientRect().width * 100 ),
				oneRow: new Set( boxes.map( ( b ) => Math.round( b.getBoundingClientRect().top ) ) ).size,
				color: getComputedStyle( row.querySelector( '.rfb-input' ) ).color,
			};
		} );
		check( 'edit mode', 'the boxes show under the address: City, State / Province, Zip code (own label)', 'City|State / Province|Zip code' === ed.labels.join( '|' ), JSON.stringify( ed ) );
		check( 'edit mode', 'side by side 50% / 25% / 25%, in the chosen text color', 1 === ed.oneRow && ed.share >= 46 && ed.share <= 50 && 'rgb(255, 0, 0)' === ed.color, JSON.stringify( ed ) );
		await pf( 'pickup' ).locator( 'input' ).first().evaluate( ( el ) => { el.focus(); el.value = 'figu'; el.dispatchEvent( new InputEvent( 'input', { bubbles: true } ) ); } );
		await page.waitForTimeout( 500 );
		// The editor's preview takes clicks for selecting: the option is clicked from the script, as a visitor's click would.
		await pf( 'pickup' ).locator( '.rfb-address-option' ).first().evaluate( ( el ) => el.click() );
		await page.waitForTimeout( 400 );
		const ef = await pf( 'pickup' ).evaluate( ( w ) => {
			const g = w.closest( '.rfb-addr-group' );
			return [ w.querySelector( 'input' ).value, ...[ 'city', 'state', 'postcode' ].map( ( p ) => g.querySelector( `[data-rfb-addr-part="${ p }"]` ).value ) ].join( '|' );
		} );
		check( 'edit mode', 'picking a suggestion fills the boxes there too', '3911 S Figueroa St|Los Angeles|CA|90037' === ef, ef );
		await setOn( 2, { address_parts_text: '#0000ff' } );
		await page.waitForTimeout( 2500 );
		const blue = await pf( 'pickup' ).evaluate( ( w ) => getComputedStyle( w.closest( '.rfb-addr-group' ).querySelector( '.rfb-addr-parts .rfb-input' ) ).color );
		check( 'edit mode', 'a new box text color shows at once', 'rgb(0, 0, 255)' === blue, blue );
		await pf( 'pickup' ).screenshot( { path: join( SHOTS, 'editor-address.png' ) } ).catch( () => {} );

		const ea = await pf( 'acct' ).evaluate( ( w ) => ( {
			tabs: Array.from( w.querySelectorAll( '.rfb-account-tab' ) ).map( ( t ) => t.textContent ),
			active: w.querySelector( '.rfb-account-tab.is-active' ).textContent,
			bar: getComputedStyle( w.querySelector( '.rfb-account-tabs' ) ).backgroundColor,
		} ) );
		check( 'edit mode', 'the Account shows its three tabs on a green bar, Guest Booking chosen', 'Guest Booking|Create an account|Sign in' === ea.tabs.join( '|' ) && 'Guest Booking' === ea.active && 'rgb(31, 77, 54)' === ea.bar, JSON.stringify( ea ) );
		await setOn( 3, { account_preview: 'register', account_tab_bg_active: '#ff00ff' } );
		await page.waitForTimeout( 2500 );
		const er = await pf( 'acct' ).evaluate( ( w ) => ( {
			active: w.querySelector( '.rfb-account-tab.is-active' ).textContent,
			bg: getComputedStyle( w.querySelector( '.rfb-account-tab.is-active' ) ).backgroundColor,
			boxes: Array.from( w.querySelectorAll( '.rfb-account-register .rfb-label' ) ).map( ( l ) => l.textContent ),
			shown: ! w.querySelector( '.rfb-account-register' ).hidden,
		} ) );
		check( 'edit mode', '"Show in the editor: Create an account" shows Password and Confirm Password; the chosen tab color shows at once', 'Create an account' === er.active && er.shown && 'Password|Confirm Password' === er.boxes.join( '|' ) && 'rgb(255, 0, 255)' === er.bg, JSON.stringify( er ) );
		await pf( 'acct' ).screenshot( { path: join( SHOTS, 'editor-account.png' ) } ).catch( () => {} );
		await setOn( 3, { account_preview: '', account_tab_bg_active: '' } );
		await page.waitForTimeout( 1500 );

		await page.evaluate( async () => {
			const container = refraction.settings.page.getEditedView().getContainer();
			await $e.run( 'document/elements/settings', { container, settings: { post_title: 'Book a ride', rfb_min_seconds: 0, rfb_hourly_limit: 0 } } );
		} );
		await page.evaluate( () => $e.run( 'document/save/publish' ) );
		await page.waitForTimeout( 3500 );
		const docId = await page.evaluate( () => refraction.config.document.id );
		const map = JSON.parse( wp( [ 'eval', 'echo wp_json_encode( get_option( "refraction_fb_editor_forms" ) );' ] ) || '{}' );
		const slug = Object.keys( map ).find( ( k ) => map[ k ] === docId );
		check( 'save', 'the form is saved as a collection', !! slug, JSON.stringify( map ) );

		// ------------------------------------------------------------ the site, desktop: address and Create an account
		const formPage = seed( 'page', { title: 'Book a ride', slug: `book-a-ride-${ STAMP }`, content: `[refraction_form collection="${ slug }"]` } );
		const vctx = await browser.newContext( { viewport: { width: 1100, height: 1400 }, reducedMotion: 'reduce' } );
		const v = await vctx.newPage();
		watch( v, 'visitor' );
		await v.goto( formPage.url );
		await v.waitForSelector( 'form[data-rfb-form]' );
		const f = ( key ) => v.locator( `form [data-rfb-key="${ key }"]` );
		await f( 'pickup' ).locator( 'input' ).pressSequentially( 'figu', { delay: 40 } );
		await v.waitForTimeout( 400 );
		const shown = await f( 'pickup' ).locator( '.rfb-address-option' ).allTextContents();
		check( 'site', 'the suggestion reads as an address (commas, no |)', 1 === shown.length && '3911 S Figueroa St, Los Angeles, CA, 90037' === shown[ 0 ], JSON.stringify( shown ) );
		await f( 'pickup' ).locator( '.rfb-address-option' ).first().click();
		const filled = await v.evaluate( () => [ 'pickup', 'pickup_city', 'pickup_state', 'pickup_postcode' ].map( ( k ) => document.querySelector( `form [data-rfb-key="${ k }"] input` ).value ).join( '|' ) );
		check( 'site', 'picking it: the street stays in the address box, City, State and Zip are filled', '3911 S Figueroa St|Los Angeles|CA|90037' === filled, filled );
		const auto = await f( 'pickup_postcode' ).locator( 'input' ).getAttribute( 'autocomplete' );
		check( 'site', 'the boxes tell the browser what they are (autocomplete postal-code)', 'postal-code' === auto, auto );

		await f( 'who' ).locator( 'input' ).nth( 0 ).fill( 'Ann' );
		await f( 'who' ).locator( 'input' ).nth( 1 ).fill( 'Lee' );
		await f( 'email' ).locator( 'input' ).fill( EMAIL );
		const acct = f( 'acct' );
		const guestOff = await acct.locator( '.rfb-account-register input' ).first().isDisabled();
		await acct.locator( '.rfb-account-tab', { hasText: 'Create an account' } ).click();
		const reg = await acct.evaluate( ( w ) => ( {
			value: w.querySelector( '[data-rfb-account-value]' ).value,
			shown: ! w.querySelector( '.rfb-account-register' ).hidden && w.querySelector( '.rfb-account-guest' ).hidden,
			on: ! w.querySelector( '[data-rfb-pass]' ).disabled,
			side: Math.abs( w.querySelector( '[data-rfb-pass]' ).getBoundingClientRect().top - w.querySelector( '[data-rfb-pass2]' ).getBoundingClientRect().top ) < 2,
		} ) );
		check( 'site', 'Create an account: its two password boxes show side by side and are sent; the guest tab\'s are not', guestOff && 'register' === reg.value && reg.shown && reg.on && reg.side, JSON.stringify( reg ) );
		await acct.locator( '[data-rfb-pass]' ).fill( 'correct-horse' );
		await acct.locator( '[data-rfb-pass2]' ).fill( 'correct-hors' );
		const mismatch = await acct.locator( '[data-rfb-pass2]' ).evaluate( ( el ) => el.validationMessage );
		check( 'site', 'different passwords are refused before sending', /do not match/.test( mismatch ), mismatch );
		await acct.locator( '[data-rfb-pass2]' ).fill( 'correct-horse' );
		await v.screenshot( { path: join( SHOTS, 'site-register.png' ), fullPage: true } );
		await Promise.all( [ v.waitForLoadState( 'load' ), v.click( 'button.rfb-submit' ) ] );
		await sleep( 800 );
		const rec = seed( 'latest', { collection: slug } ).record;
		const vals = ( rec && rec.values ) || {};
		check( 'submit', 'saved: the address, its City, State and Zip as their own answers, and the choice "register"', '3911 S Figueroa St' === vals.pickup && 'Los Angeles' === vals.pickup_city && 'CA' === vals.pickup_state && '90037' === vals.pickup_postcode && 'register' === vals.acct, JSON.stringify( vals ) );
		check( 'submit', 'no password is saved with the answers', ! JSON.stringify( rec || {} ).includes( 'correct-horse' ) );
		const user = JSON.parse( wp( [ 'eval', `$u = get_user_by( "email", "${ EMAIL }" ); echo wp_json_encode( $u ? [ "id" => $u->ID, "name" => $u->display_name, "roles" => $u->roles, "ok" => wp_check_password( "correct-horse", $u->user_pass, $u->ID ) ] : null );` ] ) || 'null' );
		check( 'submit', 'a WordPress user is made with the form\'s email, name and the chosen password, as a subscriber', user && 'Ann Lee' === user.name && user.ok && user.roles.includes( 'subscriber' ), JSON.stringify( user ) );
		await v.goto( formPage.url );
		await v.waitForSelector( 'form[data-rfb-form]' );
		const member = ( await f( 'acct' ).locator( '.rfb-account-member' ).textContent().catch( () => '' ) ).trim();
		check( 'site', 'the visitor is signed in: the form says who they are instead of the tabs', member.includes( 'Ann Lee' ) && 0 === await f( 'acct' ).locator( '.rfb-account-tab' ).count(), member );
		await vctx.close();

		// The records table: one column for each box.
		await page.goto( `${ BUILDER }&view=records&collection=${ slug }` );
		const heads = ( await page.locator( '.rfb-table thead th' ).allTextContents() ).map( ( t ) => t.trim() );
		check( 'records', 'the records table has City, State / Province and Zip code columns', heads.includes( 'City' ) && heads.includes( 'State / Province' ) && heads.includes( 'Zip code' ), heads.join( ' | ' ) );
		const cells = ( await page.locator( '.rfb-table tbody tr' ).first().locator( 'td' ).allTextContents() ).join( ' | ' );
		check( 'records', 'its row shows Los Angeles, CA, 90037', cells.includes( 'Los Angeles' ) && cells.includes( 'CA' ) && cells.includes( '90037' ), cells );
		await page.screenshot( { path: join( SHOTS, 'records.png' ) } );

		// ------------------------------------------------------------ Sign in, a taken email, a guest
		const sctx = await browser.newContext( { viewport: { width: 1100, height: 1400 } } );
		const s = await sctx.newPage();
		watch( s, 'second visitor' );
		const g = ( key ) => s.locator( `form [data-rfb-key="${ key }"]` );
		const fresh = async ( email ) => {
			await s.goto( formPage.url );
			await s.waitForSelector( 'form[data-rfb-form]' );
			await g( 'email' ).locator( 'input' ).fill( email );
		};
		const send = async () => {
			await Promise.all( [ s.waitForLoadState( 'load' ), s.click( 'button.rfb-submit' ) ] );
			await sleep( 600 );
		};
		const err = async () => ( await g( 'acct' ).locator( '.rfb-error' ).textContent().catch( () => '' ) ).trim();
		await fresh( EMAIL );
		await g( 'acct' ).locator( '.rfb-account-tab', { hasText: 'Create an account' } ).click();
		await g( 'acct' ).locator( '[data-rfb-pass]' ).fill( 'another-pass' );
		await g( 'acct' ).locator( '[data-rfb-pass2]' ).fill( 'another-pass' );
		await send();
		check( 'submit', 'creating an account with a taken email is refused on the field', /already an account/i.test( await err() ), await err() );
		await fresh( EMAIL );
		await g( 'acct' ).locator( '.rfb-account-tab', { hasText: 'Sign in' } ).click();
		await g( 'acct' ).locator( '.rfb-account-signin input[type=password]' ).fill( 'wrong-password' );
		await send();
		check( 'submit', 'a wrong password is refused: "The email or password is not right."', /not right/.test( await err() ), await err() );
		const before = seed( 'latest', { collection: slug } ).record.id;
		await fresh( EMAIL );
		await g( 'acct' ).locator( '.rfb-account-tab', { hasText: 'Sign in' } ).click();
		const forgot = await g( 'acct' ).locator( '.rfb-account-forgot' ).getAttribute( 'href' );
		await g( 'acct' ).locator( '.rfb-account-signin input[type=password]' ).fill( 'correct-horse' );
		await send();
		const signed = seed( 'latest', { collection: slug } ).record;
		check( 'submit', 'the right password: the booking is saved as "signin" and the visitor is signed in', signed.id !== before && 'signin' === signed.values.acct && /wp-login\.php\?action=lostpassword/.test( forgot || '' ), JSON.stringify( signed.values ) + ' ' + forgot );
		await s.goto( formPage.url );
		check( 'site', 'after signing in the form shows who they are', ( await g( 'acct' ).locator( '.rfb-account-member' ).count() ) === 1 );
		await sctx.close();

		const gctx = await browser.newContext( { viewport: { width: 1100, height: 1400 } } );
		const gp = await gctx.newPage();
		await gp.goto( formPage.url );
		await gp.waitForSelector( 'form[data-rfb-form]' );
		await gp.locator( 'form [data-rfb-key="email"] input' ).fill( `guest.${ STAMP }@example.com` );
		await Promise.all( [ gp.waitForLoadState( 'load' ), gp.click( 'button.rfb-submit' ) ] );
		await sleep( 600 );
		const guest = seed( 'latest', { collection: slug } ).record.values;
		const noUser = wp( [ 'eval', `echo get_user_by( "email", "guest.${ STAMP }@example.com" ) ? "user" : "none";` ] ).trim();
		check( 'submit', 'Guest Booking: saved as "guest", no user is made', 'guest' === guest.acct && 'none' === noUser, JSON.stringify( guest ) + ' ' + noUser );
		await gctx.close();

		// ------------------------------------------------------------ phone (touch)
		const pctx = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } );
		const ph = await pctx.newPage();
		watch( ph, 'phone' );
		await ph.goto( formPage.url );
		await ph.waitForSelector( 'form[data-rfb-form]' );
		const pa = ph.locator( 'form [data-rfb-key="acct"]' );
		await pa.locator( '.rfb-account-tab', { hasText: 'Create an account' } ).tap();
		await ph.waitForTimeout( 400 );
		const lay = await ph.evaluate( () => {
			const r = ( sel ) => document.querySelector( sel ).getBoundingClientRect();
			const city = r( 'form [data-rfb-key="pickup_city"]' );
			const state = r( 'form [data-rfb-key="pickup_state"]' );
			const zip = r( 'form [data-rfb-key="pickup_postcode"]' );
			const p1 = r( 'form [data-rfb-pass]' );
			const p2 = r( 'form [data-rfb-pass2]' );
			const tabs = Array.from( document.querySelectorAll( 'form .rfb-account-tab' ) ).map( ( t ) => t.getBoundingClientRect() );
			return {
				cityAlone: city.bottom <= state.top + 1,
				stateZip: Math.abs( state.top - zip.top ) < 2,
				stacked: p2.top >= p1.bottom,
				tabsFit: tabs.every( ( t ) => t.right <= window.innerWidth && t.height >= 40 ),
				chosen: document.querySelector( 'form .rfb-account-tab.is-active' ).textContent,
				wide: document.documentElement.scrollWidth <= window.innerWidth,
			};
		} );
		check( 'phone', 'City on its own line, State and Zip side by side; password boxes one under another', lay.cityAlone && lay.stateZip && lay.stacked, JSON.stringify( lay ) );
		check( 'phone', 'a tap chooses a tab; the tabs fit and are tall enough to tap; nothing wider than the screen', 'Create an account' === lay.chosen && lay.tabsFit && lay.wide, JSON.stringify( lay ) );
		await ph.screenshot( { path: join( SHOTS, 'phone.png' ), fullPage: true } );
		await pctx.close();
	} catch ( e ) {
		failures++;
		console.log( 'FAIL  script / ' + ( e.stack || e.message ).slice( 0, 900 ) );
	} finally {
		check( 'console', 'no JavaScript errors in the browser', errors.length === 0, errors.join( ' || ' ) );
		const log = logTail( logStart );
		check( 'php', 'nothing in the PHP error log', ! /(Fatal error|Parse error|Warning|Notice|Deprecated)/.test( log ), log.slice( 0, 800 ) );
		await browser.close();
		if ( server ) { server.kill(); }
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall account and address checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

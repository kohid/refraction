#!/usr/bin/env node
/**
 * Account: Sign in without leaving the form, and the visitor's details (0.166.0; SQLite test site, Chromium).
 *
 * A two-step form: Notes on step 1; First Name and Last Name (Text fields), Email, Phone, an Address with City, State
 * and Zip boxes and the Account field on step 2. New fields get the keys firstname, lastname, email, phone, address,
 * city, state, zip_code. Panel (Fill in / Lock, the Sign in button, Style > Sign in), Edit Mode (the Sign in box, button
 * and icon; a new text shows at once). On the site: a wrong password is told without leaving the page; the right one
 * signs in, keeps what was filled in on both steps, fills the details from the account and locks them; a detail the
 * account lacks stays open and is kept on the account after booking; a changed locked box is put back by the server.
 * A visitor who comes signed in gets the details at once. Phone: 390 px, tap, nothing wider than the screen.
 *
 * Usage: node scripts/check-form-account-signin.mjs [--site /tmp/rf-signin-site] [--port 8975] [--shots /tmp/form-signin-shots]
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
const SITE = arg( 'site', '/tmp/rf-signin-site' );
const PORT = arg( 'port', '8975' );
const SHOTS = arg( 'shots', '/tmp/form-signin-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );
const SEED = join( HERE, 'fixtures/form-builder-seed.php' );
const BUILDER = `${ BASE }/wp-admin/admin.php?page=refraction-builder`;
const STAMP = Date.now().toString( 36 );
const EMAIL = `ann.${ STAMP }@example.com`;
const PASS = 'correct-horse-9';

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
		// The account: names, email, a phone of ours and a city of WooCommerce's billing; no state.
		const uid = Number( wp( [ 'eval', `$id = wp_insert_user( [ "user_login" => "ann${ STAMP }", "user_email" => "${ EMAIL }", "user_pass" => "${ PASS }", "first_name" => "Ann", "last_name" => "Lee", "display_name" => "Ann Lee", "role" => "subscriber" ] ); update_user_meta( $id, "rfb_phone", "555-0100" ); update_user_meta( $id, "rfb_address", "1 Main St" ); update_user_meta( $id, "billing_city", "Springfield" ); update_user_meta( $id, "rfb_zip_code", "62701" ); echo (int) $id;` ] ).trim() );
		check( 'setup', 'a user with first and last name, email, phone, address, city and zip (no state)', uid > 0 );

		const page = await login( browser );
		watch( page, 'editor' );
		await page.goto( BUILDER );
		const newHref = await page.locator( 'a:has-text("New form")' ).first().getAttribute( 'href' );
		await page.goto( newHref, { timeout: 120000 } );
		await page.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '.refraction-panel-category' ) && Object.keys( refraction.widgetsCache.heading?.controls || {} ).length, null, { timeout: 120000 } );
		await page.waitForTimeout( 2000 );

		const stepsId = await page.evaluate( () => {
			const add = ( container, model ) => $e.run( 'document/elements/create', { container, model, options: { edit: false } } );
			const root = add( refraction.getPreviewContainer(), { elType: 'container', settings: { flex_direction: 'column' } } );
			const steps = add( root, { elType: 'widget', widgetType: 'rfb-steps', settings: { steps: [ { _id: 'sa1', step_title: 'Trip' }, { _id: 'sb2', step_title: 'User Info' } ] } } );
			add( steps.children[ 0 ], { elType: 'widget', widgetType: 'rfb-field-text', settings: { field_label: 'Notes for the driver', field_key: 'notes' } } );
			const two = steps.children[ 1 ];
			add( two, { elType: 'widget', widgetType: 'rfb-field-text', settings: { field_label: 'First Name' } } );
			add( two, { elType: 'widget', widgetType: 'rfb-field-text', settings: { field_label: 'Last Name' } } );
			add( two, { elType: 'widget', widgetType: 'rfb-field-email', settings: { field_label: 'Email Address', field_required: 'yes' } } );
			add( two, { elType: 'widget', widgetType: 'rfb-field-phone', settings: { field_label: 'Phone' } } );
			add( two, { elType: 'widget', widgetType: 'rfb-field-address', settings: { field_label: 'Address', address_list: '1 Main St\n9 Side Rd', address_parts: [ 'city', 'state', 'postcode' ], address_parts_required: '' } } );
			add( two, { elType: 'widget', widgetType: 'rfb-field-account', settings: { field_label: 'Account', field_key: 'acct', hide_label: 'yes', account_preview: 'signin' } } );
			add( root, { elType: 'widget', widgetType: 'rfb-submit', settings: { text: 'Submit' } } );
			return steps.id;
		} );
		await page.waitForTimeout( 3000 );
		await page.evaluate( () => $e.run( 'navigator/close' ) ).catch( () => {} );

		const preview = page.frameLocator( '#refraction-preview-iframe' );
		const visible = ( id ) => page.locator( `.refraction-control-${ id }:visible` ).count().then( ( n ) => n >= 1 );
		const account = () => page.evaluate( ( id ) => {
			const steps = refraction.getContainer( id );
			const two = steps.children[ 1 ];
			return two.children[ two.children.length - 1 ].id;
		}, stepsId );
		const accId = await account();
		const openAcc = async () => {
			await page.evaluate( ( id ) => { const c = refraction.getContainer( id ); $e.run( 'panel/editor/open', { model: c.model, view: c.view } ); }, accId );
			await page.waitForTimeout( 900 );
		};
		const setAcc = ( settings ) => page.evaluate( ( [ id, s ] ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( id ), settings: s } ), [ accId, settings ] );
		const acc = async ( text ) => {
			await openGroup( page, text ).catch( () => {} );
			await page.waitForTimeout( 400 );
		};

		// ------------------------------------------------------------ the panel
		await openAcc();
		const content = {};
		for ( const head of [ null, 'Ways to book', 'Signed-in visitors', 'Sign in button' ] ) {
			if ( head ) { await acc( head ); }
			for ( const id of [ 'account_fill', 'account_lock', 'account_signin_text', 'signin_icon', 'signin_icon_position', 'signin_button_type' ] ) { content[ id ] = content[ id ] || await visible( id ); }
		}
		check( 'panel', 'Account: Fill in their details, Lock the filled details, the Sign in button\'s text, icon, icon side and type', Object.values( content ).every( Boolean ), JSON.stringify( content ) );
		await page.screenshot( { path: join( SHOTS, 'panel-signin-content.png' ) } );
		await page.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
		await page.waitForTimeout( 600 );
		await page.locator( '.refraction-control-section_style_account_signin' ).click();
		await page.waitForTimeout( 600 );
		const style = {};
		for ( const head of [ null, 'Sign in button', 'Locked details' ] ) {
			if ( head ) { await acc( head ); }
			for ( const id of [ 'account_signin_width', 'account_signin_align', 'account_signin_gap', 'account_signin_button_width', 'signin_typography_typography', 'signin_color_normal', 'account_locked_bg' ] ) { style[ id ] = style[ id ] || await visible( id ); }
		}
		check( 'panel', 'Style > Sign in: width, alignment, spaces, button width, the button\'s typography and colors, locked boxes', Object.values( style ).every( Boolean ), JSON.stringify( style ) );
		await page.screenshot( { path: join( SHOTS, 'panel-signin-style.png' ) } );

		// ------------------------------------------------------------ Edit Mode
		const box = preview.locator( '[data-rfb-key="acct"]' );
		// The Account is on step 2: the editor's Steps box shows one step at a time.
		await preview.locator( '.rfb-steps-editor.rfb-ed-ready' ).waitFor( { timeout: 15000 } );
		await preview.locator( '.rfb-steps-editor' ).evaluate( ( el ) => el.rfbStep( 1 ) );
		await page.waitForTimeout( 600 );
		await box.locator( '.rfb-account-signin-box' ).waitFor( { timeout: 15000 } );
		const ed = await box.evaluate( ( w ) => {
			const b = w.querySelector( '.rfb-account-signin-box' );
			const btn = b.querySelector( '.rfb-account-signin-btn' );
			const r = b.getBoundingClientRect();
			const p = w.getBoundingClientRect();
			const icon = btn.querySelector( '.rfb-btn-icon' );
			return {
				labels: Array.from( b.querySelectorAll( '.rfb-label' ) ).map( ( l ) => l.textContent.trim() ),
				forgot: ( b.querySelector( '.rfb-account-forgot' ) || {} ).textContent,
				text: btn.textContent.trim(),
				iconRight: !! icon && icon.getBoundingClientRect().left > btn.querySelector( '.rfb-btn-text' ).getBoundingClientRect().left,
				width: Math.round( r.width ),
				centered: Math.abs( ( r.left - p.left ) - ( p.right - r.right ) ) < 3,
				full: Math.abs( btn.getBoundingClientRect().width - r.width ) < 2,
			};
		} );
		check( 'edit mode', 'Sign in shows Username / Email Address, Password, the link and a "Sign in" button with an arrow on the right', 'Username / Email Address|Password' === ed.labels.join( '|' ) && /Forgot/.test( ed.forgot ) && 'Sign in' === ed.text && ed.iconRight, JSON.stringify( ed ) );
		check( 'edit mode', 'the box is 440 px wide, centered, the button as wide as the box', ed.width === 440 && ed.centered && ed.full, JSON.stringify( ed ) );
		await box.screenshot( { path: join( SHOTS, 'editor-signin.png' ) } ).catch( () => {} );
		await setAcc( { account_signin_text: 'Log in now', account_signin_align: 'left', signin_color_normal: '#ff0000' } );
		await page.waitForTimeout( 2500 );
		const ed2 = await box.evaluate( ( w ) => {
			const b = w.querySelector( '.rfb-account-signin-box' );
			const btn = b.querySelector( '.rfb-account-signin-btn' );
			return { text: btn.textContent.trim(), left: Math.round( b.getBoundingClientRect().left - w.getBoundingClientRect().left ), color: getComputedStyle( btn ).color };
		} );
		check( 'edit mode', 'a new button text, alignment and text color show at once', 'Log in now' === ed2.text && ed2.left <= 2 && 'rgb(255, 0, 0)' === ed2.color, JSON.stringify( ed2 ) );
		await setAcc( { account_signin_text: 'Sign in', account_signin_align: 'center', signin_color_normal: '', account_preview: '' } );
		await page.waitForTimeout( 1500 );

		await page.evaluate( async () => {
			const container = refraction.settings.page.getEditedView().getContainer();
			await $e.run( 'document/elements/settings', { container, settings: { post_title: 'Book with an account', rfb_min_seconds: 0, rfb_hourly_limit: 0 } } );
		} );
		await page.evaluate( () => $e.run( 'document/save/publish' ) );
		await page.waitForTimeout( 3500 );
		const docId = await page.evaluate( () => refraction.config.document.id );
		const map = JSON.parse( wp( [ 'eval', 'echo wp_json_encode( get_option( "refraction_fb_editor_forms" ) );' ] ) || '{}' );
		const slug = Object.keys( map ).find( ( k ) => map[ k ] === docId );
		check( 'save', 'the form is saved as a collection', !! slug, JSON.stringify( map ) );
		const keys = JSON.parse( wp( [ 'eval', `echo wp_json_encode( array_column( \\Refraction\\Modules\\FormBuilder\\Classes\\Schema::flat( ( new \\Refraction\\Modules\\FormBuilder\\Classes\\Collections() )->get( "${ slug }" )["fields"] ), "key" ) );` ] ) || '[]' );
		const want = [ 'firstname', 'lastname', 'email', 'phone', 'address', 'city', 'state', 'zip_code' ];
		check( 'save', 'new fields are keyed firstname, lastname, email, phone, address, city, state, zip_code', want.every( ( k ) => keys.includes( k ) ), keys.join( ',' ) );

		// ------------------------------------------------------------ the site: sign in on step 2
		const formPage = seed( 'page', { title: 'Book with an account', slug: `book-account-${ STAMP }`, content: `[refraction_form collection="${ slug }"]` } );
		const vctx = await browser.newContext( { viewport: { width: 1100, height: 1400 }, reducedMotion: 'reduce' } );
		const v = await vctx.newPage();
		watch( v, 'visitor' );
		await v.goto( formPage.url );
		await v.waitForSelector( 'form[data-rfb-form]' );
		const f = ( key ) => v.locator( `form [data-rfb-key="${ key }"]` );
		await f( 'notes' ).locator( 'input' ).fill( 'Window seat please' );
		await v.locator( 'form .rfb-next' ).first().click();
		await v.waitForTimeout( 400 );
		await f( 'firstname' ).locator( 'input' ).fill( 'Typed' );
		await f( 'state' ).locator( 'input' ).fill( 'IL' );
		const a = f( 'acct' );
		await a.locator( '.rfb-account-tab', { hasText: 'Sign in' } ).click();
		await a.locator( '[data-rfb-login]' ).fill( EMAIL );
		await a.locator( '[data-rfb-signin-pass]' ).fill( 'wrong-password' );
		await a.locator( '[data-rfb-account-signin]' ).click();
		await a.locator( '.rfb-account-status.is-error' ).waitFor( { timeout: 10000 } );
		const wrong = ( await a.locator( '.rfb-account-status' ).textContent() ).trim();
		check( 'site', 'a wrong password is told under the button, without leaving the page', /not right/.test( wrong ) && v.url() === formPage.url, wrong );
		await a.locator( '[data-rfb-signin-pass]' ).fill( PASS );
		await a.locator( '[data-rfb-signin-pass]' ).press( 'Enter' );
		await a.locator( '.rfb-account-member' ).waitFor( { timeout: 10000 } );
		await v.waitForTimeout( 800 );
		const after = await v.evaluate( () => {
			const box = ( k ) => document.querySelector( `form [data-rfb-key="${ k }"] input:not([type=hidden])` );
			const out = {};
			[ 'notes', 'firstname', 'lastname', 'email', 'phone', 'address', 'city', 'state', 'zip_code' ].forEach( ( k ) => {
				const el = box( k );
				out[ k ] = el ? el.value + ( el.readOnly ? ' [locked]' : '' ) : null;
			} );
			out.dim = getComputedStyle( box( 'firstname' ) ).opacity < 1 && '1' === getComputedStyle( box( 'state' ) ).opacity;
			out.member = document.querySelector( 'form .rfb-account-member' ).textContent;
			out.answer = document.querySelector( 'form [data-rfb-account-value]' ).value;
			out.tabs = document.querySelectorAll( 'form .rfb-account-tab' ).length;
			out.url = location.href;
			return out;
		} );
		check( 'site', 'signed in: the tabs give way to "You are signed in as Ann Lee", the answer is member', after.member.includes( 'Ann Lee' ) && 'member' === after.answer && 0 === after.tabs, JSON.stringify( after ) );
		check( 'site', 'nothing filled in is lost: step 1\'s Notes are still there', 'Window seat please' === after.notes, JSON.stringify( after ) );
		check( 'site', 'the details are filled from the account, locked and dimmed (First Name replaces what was typed)', 'Ann [locked]' === after.firstname && 'Lee [locked]' === after.lastname && `${ EMAIL } [locked]` === after.email && /555-0100 \[locked\]$/.test( after.phone || '' ) && '1 Main St [locked]' === after.address && 'Springfield [locked]' === after.city && '62701 [locked]' === after.zip_code && after.dim, JSON.stringify( after ) );
		check( 'site', 'a detail the account lacks (State) keeps what was typed and stays open', 'IL' === after.state, JSON.stringify( after ) );
		await v.screenshot( { path: join( SHOTS, 'site-signed-in.png' ), fullPage: true } );
		// Someone changes a locked box by editing the page: the booking keeps the account's.
		await v.evaluate( () => { const el = document.querySelector( 'form [data-rfb-key="lastname"] input' ); el.readOnly = false; el.value = 'Hacker'; } );
		await Promise.all( [ v.waitForLoadState( 'load' ), v.click( 'button.rfb-submit' ) ] );
		await sleep( 800 );
		const rec = seed( 'latest', { collection: slug } ).record;
		const vals = ( rec && rec.values ) || {};
		check( 'submit', 'saved with the notes, the account\'s details (not the changed Last Name) and "member"', 'Window seat please' === vals.notes && 'Ann' === vals.firstname && 'Lee' === vals.lastname && EMAIL === vals.email && 'Springfield' === vals.city && 'IL' === vals.state && 'member' === vals.acct, JSON.stringify( vals ) );
		const kept = wp( [ 'eval', `echo get_user_meta( ${ uid }, "rfb_state", true );` ] ).trim();
		check( 'submit', 'the State typed in is kept on the account for next time', 'IL' === kept, kept );

		// Back again, signed in: the details are there at once.
		await v.goto( formPage.url );
		await v.waitForSelector( 'form[data-rfb-form]' );
		await v.waitForTimeout( 500 );
		const again = await v.evaluate( () => [ 'firstname', 'state', 'city' ].map( ( k ) => { const el = document.querySelector( `form [data-rfb-key="${ k }"] input` ); return el.value + ( el.readOnly ? '*' : '' ); } ).join( '|' ) + '|' + !! document.querySelector( 'form .rfb-account-member' ) );
		check( 'site', 'a visitor who comes signed in gets their details (now with State) filled and locked at once', 'Ann*|IL*|Springfield*|true' === again, again );
		await vctx.close();

		// ------------------------------------------------------------ phone (touch)
		const pctx = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } );
		const ph = await pctx.newPage();
		watch( ph, 'phone' );
		await ph.goto( formPage.url );
		await ph.waitForSelector( 'form[data-rfb-form]' );
		await ph.locator( 'form .rfb-next' ).first().tap();
		await ph.waitForTimeout( 400 );
		const pa = ph.locator( 'form [data-rfb-key="acct"]' );
		await pa.locator( '.rfb-account-tab', { hasText: 'Sign in' } ).tap();
		await ph.waitForTimeout( 400 );
		const lay = await ph.evaluate( () => {
			const b = document.querySelector( 'form .rfb-account-signin-box' ).getBoundingClientRect();
			const field = document.querySelector( 'form [data-rfb-key="acct"]' ).getBoundingClientRect();
			const btn = document.querySelector( 'form .rfb-account-signin-btn' ).getBoundingClientRect();
			return { full: Math.abs( b.width - field.width ) < 2, tall: btn.height >= 44, wide: document.documentElement.scrollWidth <= window.innerWidth };
		} );
		check( 'phone', 'the Sign in box takes the full width, the button is tall enough to tap, nothing wider than the screen', lay.full && lay.tall && lay.wide, JSON.stringify( lay ) );
		await pa.locator( '[data-rfb-login]' ).fill( `ann${ STAMP }` );
		await pa.locator( '[data-rfb-signin-pass]' ).fill( PASS );
		await pa.locator( '[data-rfb-account-signin]' ).tap();
		await pa.locator( '.rfb-account-member' ).waitFor( { timeout: 10000 } );
		const pf = await ph.evaluate( () => document.querySelector( 'form [data-rfb-key="firstname"] input' ).value );
		check( 'phone', 'a tap on Sign in with the username signs in and fills the details', 'Ann' === pf, pf );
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

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall sign-in checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

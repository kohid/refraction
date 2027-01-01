#!/usr/bin/env node
/**
 * Refraction > Claude (0.226.0): Ask Claude on a dashboard screen. Build (a new page, a page picked from the list, a
 * draft of it), Requests (every page's), Connect (Claude Code and the MCP address, a login made in one press) and
 * Settings (key, model, how closely designs follow Site Settings); and what the panel gained: starter ideas, a draft
 * that is kept, Ctrl+Enter, Use again, Undo.
 *
 * Usage: node scripts/check-claude-screen.mjs --site DIR --port N [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-claude-site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8961' ) }`;
const SHOTS = arg( 'shots', '/tmp/claude-screen-shots' );
let failures = 0;
let passes = 0;
const check = ( name, pass, evidence = '' ) => {
	passes += pass ? 1 : 0;
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass ? '' : ` -- ${ ( 'string' === typeof evidence ? evidence : JSON.stringify( evidence ) || '' ).slice( 0, 500 ) }` }` );
};
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', '/tmp/rsite-dl/wpcli.phar', `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const URL = `${ BASE }/wp-admin/admin.php?page=refraction-claude`;
const at = ( name ) => `[data-ask-claude="${ name }"]`;

mkdirSync( SHOTS, { recursive: true } );
// Application Passwords over plain http: a test site has no https.
const MU = join( SITE, 'wordpress/wp-content/mu-plugins' );
const HTTP = join( MU, 'rf-claude-screen-check.php' );
mkdirSync( MU, { recursive: true } );
writeFileSync( HTTP, "<?php add_filter( 'wp_is_application_passwords_available', '__return_true' );\n" );
// Two pages of an administrator, an editor, and nothing left of an earlier run.
const seeded = JSON.parse( wp( 'eval', `
	foreach ( get_posts( [ 'post_type' => [ 'page', 'refraction_ai_job' ], 'post_status' => 'any', 'posts_per_page' => -1, 'meta_key' => '_rf_claude_check' ] ) as $p ) { wp_delete_post( $p->ID, true ); }
	$ids = [];
	foreach ( [ 'Bakery start', 'Bakery prices' ] as $i => $title ) {
		$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => $title, 'post_author' => 1 ] );
		update_post_meta( $id, '_rf_claude_check', 1 );
		update_post_meta( $id, '_refraction_edit_mode', 'builder' );
		update_post_meta( $id, '_refraction_data', wp_slash( wp_json_encode( [ [ 'id' => 'aaaaaa' . $i, 'elType' => 'container', 'settings' => [], 'isInner' => false, 'elements' => [ [ 'id' => 'bbbbbb' . $i, 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => [ 'title' => 'First bread' ], 'elements' => [] ] ] ] ] ) ) );
		$ids[] = $id;
	}
	$old = get_user_by( 'login', 'claude-code' );
	if ( $old && in_array( 'refraction_claude_builder', $old->roles, true ) ) { require_once ABSPATH . 'wp-admin/includes/user.php'; wp_delete_user( $old->ID ); }
	$editor = get_user_by( 'login', 'rfce' ) ?: get_user_by( 'id', wp_insert_user( [ 'user_login' => 'rfce', 'user_pass' => 'rfce', 'role' => 'editor' ] ) );
	wp_set_password( 'rfce', $editor->ID );
	echo wp_json_encode( [ 'ids' => $ids, 'settings' => base64_encode( serialize( get_option( 'refraction_ask_claude' ) ) ) ] );
` ).split( '\n' ).pop() );
const [ home, prices ] = seeded.ids;
const titles = ( id ) => [ ...wp( 'post', 'meta', 'get', String( id ), '_refraction_data' ).matchAll( /"title":"([^"]*)"/g ) ].map( ( m ) => m[ 1 ] );
const browser = await chromium.launch( { executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
const made = [];

async function signIn( user, viewport = { width: 1440, height: 900 }, more = {} ) {
	const context = await browser.newContext( { viewport, ...more } );
	const page = await context.newPage();
	await page.goto( `${ BASE }/wp-login.php?redirect_to=${ encodeURIComponent( `${ BASE }/wp-admin/profile.php` ) }` );
	await page.fill( '#user_login', user );
	await page.fill( '#user_pass', user );
	await page.click( '#wp-submit' );
	await page.waitForURL( /wp-admin/ );
	return { context, page };
}

try {
	const { page } = await signIn( 'admin' );
	const errors = [];
	const rest = ( path, method = 'GET', data = undefined ) => page.evaluate( ( o ) => window.wp.apiFetch( o ).catch( ( e ) => ( { failed: e.message, code: e.data && e.data.status } ) ), { path: `/refraction/v1/ask-claude${ path }`, method, data } );

	// WordPress's own profile screen, where this signs in, throws when it is left before it has loaded.
page.on( 'pageerror', ( e ) => /user-profile/.test( e.stack ) || errors.push( `${ page.url() }: ${ e.stack }` ) );
	page.on( 'console', ( m ) => 'error' === m.type() && ! /Failed to load resource|ERR_/.test( m.text() ) && errors.push( m.text() ) );
	await page.goto( URL );
	check( 'the Refraction menu has Claude, and it is the current entry', 1 === await page.locator( '.rfws-nav a[href*="refraction-claude"][aria-current]' ).count(), await page.locator( '.rfws-nav a' ).allTextContents() );
	await page.waitForSelector( at( 'screen' ), { timeout: 15000 } );
	check( 'the screen has Build, Requests, Connect and Settings', [ 'Build', 'Requests', 'Connect', 'Settings' ].join() === ( await page.locator( '[role="tab"]' ).allTextContents() ).map( ( t ) => t.replace( /\d+/g, '' ).trim() ).join() );
	check( 'it shows the site\'s look that designs follow', await page.locator( `${ at( 'look' ) } .rf-ac-swatch` ).count() >= 1 );

	// ---------- Build: a page from the list
	await page.click( at( 'task-edit' ) );
	await page.fill( at( 'page-search' ), 'Bakery pri' );
	await page.waitForFunction( () => 1 === document.querySelectorAll( '[data-ask-claude="page-option"]' ).length, null, { timeout: 10000 } ).catch( () => null );
	check( 'pages are found by their title', 1 === await page.locator( at( 'page-option' ) ).count(), await page.locator( at( 'page-option' ) ).allTextContents() );
	await page.click( at( 'page-option' ) );
	await page.waitForSelector( at( 'working-on' ) );
	check( 'the picked page is the one worked on', String( prices ) === await page.getAttribute( at( 'working-on' ), 'data-page' ) );

	// ---------- the composer
	await page.click( at( 'source-code' ) );
	await page.fill( at( 'prompt' ), '' );
	await page.locator( at( 'starter' ) ).first().click();
	const idea = await page.inputValue( at( 'prompt' ) );
	check( 'a starter idea fills the description, and the ideas then make room', idea.length > 40 && 0 === await page.locator( at( 'starter' ) ).count(), idea );
	await page.click( at( 'mode-section' ) );
	await page.fill( at( 'prompt' ), 'A price list for the bakery. KEPTDRAFT' );
	await page.waitForTimeout( 500 );
	await page.reload();
	await page.waitForSelector( at( 'task-edit' ) );
	await page.click( at( 'task-edit' ) );
	await page.click( `${ at( 'page-option' ) }:has-text("Bakery prices")` );
	await page.waitForSelector( at( 'prompt' ) );
	check( 'what was written is still there after a reload', /KEPTDRAFT/.test( await page.inputValue( at( 'prompt' ) ) ) );
	await page.screenshot( { path: join( SHOTS, 'build.png' ) } );
	await page.click( at( 'mode-section' ) );
	await page.focus( at( 'prompt' ) );
	await page.keyboard.press( 'Control+Enter' );
	await page.waitForSelector( `${ at( 'job' ) }[data-state="queued"]`, { timeout: 10000 } ).catch( () => null );
	check( 'Ctrl+Enter sends it, and the description is free for the next one', 1 === await page.locator( `${ at( 'job' ) }[data-state="queued"]` ).count() && '' === await page.inputValue( at( 'prompt' ) ), await page.locator( at( 'error' ) ).allTextContents() );

	// ---------- the result, and Undo
	const mine = await rest( `/jobs?post_id=${ prices }` );
	const id = mine.jobs[ 0 ].id;
	wp( 'post', 'meta', 'update', String( id ), '_rf_claude_check', '1' );
	await rest( `/jobs/${ id }/start`, 'POST' );
	const answer = JSON.stringify( { elements: [ { elType: 'container', settings: {}, elements: [ { elType: 'widget', widgetType: 'heading', settings: { title: 'Bread prices' }, elements: [] } ] } ], summary: 'A price list.' } );
	const result = await rest( `/jobs/${ id }/result`, 'POST', { answer } );
	check( 'the answer goes on the page', result.applied && 'First bread,Bread prices' === titles( prices ).join(), [ result, titles( prices ) ] );
	await page.waitForSelector( `${ at( 'applied' ) } ${ at( 'undo' ) }`, { timeout: 15000 } ).catch( () => null );
	await page.screenshot( { path: join( SHOTS, 'result.png' ) } );
	await page.locator( at( 'undo' ) ).first().click();
	await page.waitForSelector( at( 'undone' ), { timeout: 10000 } ).catch( () => null );
	check( 'Undo brings the page back as it was', 'First bread' === titles( prices ).join() && await page.locator( at( 'undone' ) ).isVisible(), titles( prices ) );
	check( 'there is nothing more to undo', true !== ( await rest( `/page?post_id=${ prices }` ) ).undo );
	await rest( '/apply', 'POST', { post_id: prices, mode: 'section', target: '', elements: JSON.parse( answer ).elements } );
	wp( 'eval', `$d = json_decode( get_post_meta( ${ prices }, '_refraction_data', true ), true ); $d[0]['elements'][0]['settings']['title'] = 'Changed by hand'; update_post_meta( ${ prices }, '_refraction_data', wp_slash( wp_json_encode( $d ) ) );` );
	const late = await rest( '/undo', 'POST', { post_id: prices } );
	check( 'a page changed by hand since then is not undone', 409 === late.code && titles( prices ).includes( 'Changed by hand' ), late );
	const fresh = await rest( '/workspace', 'POST', { kind: 'new', title: 'Claude check new' } );
	made.push( fresh.id );
	await rest( '/apply', 'POST', { post_id: fresh.id, mode: 'page', elements: JSON.parse( answer ).elements, page_settings: { hide_title: 'yes' } } );
	const emptied = await rest( '/undo', 'POST', { post_id: fresh.id } );
	check( 'undoing the first build of a new page leaves it empty, still a page to build', true === emptied.empty && 'builder' === wp( 'post', 'meta', 'get', String( fresh.id ), '_refraction_edit_mode' ), emptied );

	// ---------- Requests
	await rest( '/jobs', 'POST', { post_id: home, mode: 'page', prompt: 'The start page of the bakery, calm and warm.' } );
	const second = ( await rest( `/jobs?post_id=${ home }` ) ).jobs[ 0 ].id;
	wp( 'post', 'meta', 'update', String( second ), '_rf_claude_check', '1' );
	await page.click( '[role="tab"]:has-text("Requests")' );
	const row = page.locator( `${ at( 'request' ) }[data-id="${ second }"]` );
	await row.waitFor( { timeout: 15000 } ).catch( () => null );
	const text = await page.locator( at( 'requests' ) ).innerText();
	check( 'Requests lists every page\'s, with the page and the state', /Bakery start/.test( text ) && /Bakery prices/.test( text ) && /Waiting/.test( text ), text );
	const same = await page.locator( '.rf-ac-screen a.MuiButton-contained' ).evaluateAll( ( all ) => all.filter( ( el ) => getComputedStyle( el ).color === getComputedStyle( el ).backgroundColor ).length );
	check( 'the words on a button can be read', 0 === same, same );
	await page.screenshot( { path: join( SHOTS, 'requests.png' ) } );
	await page.locator( `${ at( 'request' ) }[data-id="${ id }"] ${ at( 'again' ) }` ).click();
	await page.waitForFunction( () => /KEPTDRAFT/.test( ( document.querySelector( '[data-ask-claude="prompt"]' ) || {} ).value || '' ), null, { timeout: 10000 } ).catch( () => null );
	check( 'Use again opens that page with the same description', /KEPTDRAFT/.test( await page.inputValue( at( 'prompt' ) ) ) && String( prices ) === await page.getAttribute( at( 'working-on' ), 'data-page' ) );
	await page.click( '[role="tab"]:has-text("Requests")' );
	await row.locator( at( 'job-remove' ) ).click();
	await row.waitFor( { state: 'detached', timeout: 10000 } ).catch( () => null );
	check( 'a waiting request can be cancelled', 0 === await row.count() );

	// ---------- Connect
	await page.click( '[role="tab"]:has-text("Connect")' );
	check( 'Connect shows the MCP address of this site', /refraction\/v1\/mcp/.test( await page.locator( at( 'mcp-address' ) ).innerText() ) );
	await page.click( at( 'connect' ) );
	await page.waitForSelector( `${ at( 'connected' ) }, ${ at( 'connect-error' ) }`, { timeout: 15000 } );
	const line = await page.locator( at( 'mcp-command' ) ).innerText().catch( () => '' );
	const token = ( line.match( /Basic ([A-Za-z0-9+/=]+)/ ) || [] )[ 1 ] || '';
	const account = Buffer.from( token, 'base64' ).toString().split( ':' )[ 0 ];
	const roles = wp( 'eval', `echo implode( ',', get_user_by( 'login', '${ account.replace( /[^\w-]/g, '' ) || 'admin' }' )->roles );` );
	check( 'one press makes a login that can only build drafts', 'refraction_claude_builder' === roles && '' !== token, [ roles, line.replace( token, '***' ), await page.locator( at( 'connect-error' ) ).allTextContents() ] );
	const signed = await fetch( `${ BASE }/?rest_route=/refraction/v1/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Basic ${ token }` }, body: JSON.stringify( { jsonrpc: '2.0', id: 1, method: 'tools/list' } ) } );
	check( 'the command shown really signs Claude Code in', 200 === signed.status && /save_draft/.test( await signed.text() ), signed.status );
	// Never in a picture: the login of this test site only, but the habit holds.
	await page.reload();
	await page.waitForSelector( at( 'screen' ) );
	check( 'the tab is kept in the address, and the password is shown once only', await page.locator( at( 'mcp-address' ) ).isVisible() && ! ( await page.content() ).includes( token ) );
	await page.screenshot( { path: join( SHOTS, 'connect.png' ) } );

	// ---------- Settings
	await page.click( '[role="tab"]:has-text("Settings")' );
	await page.click( `${ at( 'follow-strict' ) }` );
	await page.waitForSelector( at( 'follow-saved' ), { timeout: 10000 } ).catch( () => null );
	check( 'how closely designs follow Site Settings is saved', 'strict' === JSON.parse( wp( 'option', 'get', 'refraction_ask_claude', '--format=json' ) || '{}' ).follow );
	check( 'the key and model are there, and no key is in the page', await page.locator( at( 'key' ) ).isVisible() && ! /sk-ant-[a-z0-9]{6}/i.test( await page.content() ) );
	await page.screenshot( { path: join( SHOTS, 'settings.png' ) } );
	check( 'no errors in the console', ! errors.length, errors );

	// ---------- an editor
	const editor = await signIn( 'rfce' );
	await editor.page.goto( URL );
	await editor.page.waitForSelector( at( 'screen' ), { timeout: 15000 } ).catch( () => null );
	check( 'an editor has Build and Requests, and no keys', await editor.page.locator( '[role="tab"]:has-text("Build")' ).isVisible().catch( () => false ) && 0 === await editor.page.locator( '[role="tab"]:has-text("Settings")' ).count() && 0 === await editor.page.locator( at( 'connect' ) ).count() );
	const refused = await editor.page.evaluate( () => window.wp.apiFetch( { path: '/refraction/v1/ask-claude/connect', method: 'POST' } ).then( () => 200 ).catch( ( e ) => e.data && e.data.status ) ).catch( String );
	check( 'an editor cannot make a login', 403 === refused, refused );
	const others = await editor.page.evaluate( () => window.wp.apiFetch( { path: '/refraction/v1/ask-claude/jobs/all' } ) ).catch( String );
	check( 'an editor sees only their own requests', others.jobs && ! others.jobs.some( ( j ) => j.id === id ), others );

	// ---------- a phone and a tablet
	for ( const [ name, width ] of [ [ 'phone', 390 ], [ 'tablet', 820 ] ] ) {
		const small = await signIn( 'admin', { width, height: 844 }, { hasTouch: true, deviceScaleFactor: 1 } );
		await small.page.goto( `${ URL }&post=${ home }` );
		await small.page.waitForSelector( at( 'working-on' ), { timeout: 15000 } ).catch( () => null );
		await small.page.waitForTimeout( 500 );
		const wide = await small.page.evaluate( () => document.documentElement.scrollWidth - window.innerWidth );
		const low = await small.page.evaluate( () => [ ...document.querySelectorAll( '[data-ask-claude="screen"] button' ) ].filter( ( b ) => b.offsetParent && b.getBoundingClientRect().height < 32 ).map( ( b ) => b.textContent ) );
		check( `${ name }: a link to the screen opens on its page, nothing wider than the screen, buttons big enough`, String( home ) === await small.page.getAttribute( at( 'working-on' ), 'data-page' ) && wide <= 0 && ! low.length, { wide, low } );
		await small.page.screenshot( { path: join( SHOTS, `${ name }.png` ), fullPage: true } );
		await small.context.close();
	}
} catch ( error ) {
	check( 'the check ran to its end', false, error.message );
} finally {
	await browser.close();
	rmSync( HTTP, { force: true } );
	wp( 'eval', `update_option( 'refraction_ask_claude', unserialize( base64_decode( '${ seeded.settings }' ) ) ?: [] ); foreach ( [ ${ [ home, prices, ...made ].filter( Boolean ).join() } ] as $id ) { wp_delete_post( $id, true ); } foreach ( get_posts( [ 'post_type' => 'refraction_ai_job', 'post_status' => 'any', 'posts_per_page' => -1, 'meta_key' => '_rf_claude_check' ] ) as $p ) { wp_delete_post( $p->ID, true ); }` );
}

console.log( `\n${ passes } ok, ${ failures } failed` );
process.exit( failures ? 1 : 0 );

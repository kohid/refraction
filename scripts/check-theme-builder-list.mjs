#!/usr/bin/env node
/**
 * Theme Builder list (0.148.0), SQLite test site, Chromium:
 * - a new Error 404 template starts on "Entire site" and shows on a broken link (a new header does not: it waits);
 * - Refraction > Theme Builder: each template has "Display conditions" (Set where it appears / Edit conditions): the
 *   editor's picker in a dialog; "Show on entire site", a narrower choice and Save store the rules, the row shows
 *   them, and the site uses them at once; Cancel changes nothing;
 * - a draft has Publish, and Loop Items have "Publish N drafts" (0.218.1); only for accounts that may publish;
 * - the editor's Display Conditions control (now the shared picker) still shows the rules saved from the list.
 *
 * Usage: node scripts/check-theme-builder-list.mjs [--site /tmp/rf-tbl-site] [--port 8961] [--shots /tmp/tb-list-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-tbl-site' );
const PORT = arg( 'port', '8961' );
const SHOTS = arg( 'shots', '/tmp/tb-list-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 600 ) }` }` );
};
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

function findChromium() {
	const root = '/opt/pw-browsers';
	if ( ! existsSync( root ) ) {
		return undefined;
	}
	for ( const d of readdirSync( root ).filter( ( x ) => /^chromium-\d+$/.test( x ) ).sort().reverse() ) {
		for ( const sub of [ 'chrome-linux64/chrome', 'chrome-linux/chrome' ] ) {
			if ( existsSync( join( root, d, sub ) ) ) {
				return join( root, d, sub );
			}
		}
	}
	return undefined;
}

const wp = ( args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const logSize = () => ( existsSync( LOG ) ? statSync( LOG ).size : 0 );
const logTail = ( from ) => ( existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( from ) : '' );
const up = async () => {
	try {
		await fetch( `${ BASE }/wp-login.php` );
		return true;
	} catch {
		return false;
	}
};

/** A template made like the Add New dialog makes it: created, then saved with content only. */
const template = ( type, title, text ) => Number( wp( [ 'eval', `
	wp_set_current_user( 1 );
	$doc = \\Refraction\\Plugin::$instance->documents->create( '${ type }', [ 'post_title' => '${ title }', 'post_status' => 'publish' ] );
	$doc->save( [ 'elements' => [ [ 'id' => 'tbl' . substr( md5( '${ title }' ), 0, 4 ), 'elType' => 'container', 'settings' => [], 'elements' => [ [ 'id' => 'tbh' . substr( md5( '${ title }' ), 0, 4 ), 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => [ 'title' => '${ text }' ], 'elements' => [] ] ] ] ], 'settings' => [ 'post_status' => 'publish' ] ] );
	echo $doc->get_main_id();
` ] ) );
const rules = ( id ) => JSON.parse( wp( [ 'eval', `echo wp_json_encode( ( new \\Refraction\\Modules\\ThemeBuilder\\Classes\\Conditions_Store() )->get_rules( ${ id } ) );` ] ) || '[]' );

async function main() {
	if ( ! existsSync( join( WPDIR, 'wp-config.php' ) ) ) {
		throw new Error( `no WordPress at ${ WPDIR }; run scripts/setup-menu-test-site.sh` );
	}
	mkdirSync( SHOTS, { recursive: true } );
	let server;
	if ( ! ( await up() ) ) {
		server = spawn( 'php', [ '-S', `127.0.0.1:${ PORT }`, '-t', WPDIR ], { stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } } );
		for ( let i = 0; i < 50 && ! ( await up() ); i++ ) {
			await sleep( 200 );
		}
	}

	const logStart = logSize();
	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];
	const made = [];

	try {
		wp( [ 'rewrite', 'structure', '/%postname%/', '--hard' ] );
		const about = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', '--post_title=About the glen', '--porcelain' ] );
		made.push( about );

		// ------------------------------------------------------------ a new 404 template is used at once
		const notFound = template( 'error-404', 'Lost page', 'Lost in the Highlands' );
		const header = template( 'header', 'Glen header', 'GLEN HEADER' );
		made.push( notFound, header );
		check( '404', 'a new Error 404 template starts on "Entire site"; a new header has no conditions', 'include/general' === rules( notFound ).join() && 0 === rules( header ).length, JSON.stringify( { notFound: rules( notFound ), header: rules( header ) } ) );

		const visitor = await ( await browser.newContext( { viewport: { width: 1200, height: 900 } } ) ).newPage();
		visitor.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
		const broken = await visitor.goto( `${ BASE }/no-such-glen/` );
		check( '404', 'a broken link shows the Error 404 template (and still answers 404)', 404 === broken.status() && /Lost in the Highlands/.test( await visitor.content() ), broken.status() );
		await visitor.goto( `${ BASE }/?page_id=${ about }` );
		check( '404', 'the 404 template does not replace a real page, and the new header is not shown yet', ! /Lost in the Highlands|GLEN HEADER/.test( await visitor.content() ) );

		// ------------------------------------------------------------ the list
		const ctx = await browser.newContext( { viewport: { width: 1400, height: 1000 } } );
		const admin = await ctx.newPage();
		admin.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'admin: ' + e.message ) );
		await admin.goto( `${ BASE }/wp-login.php` );
		await admin.fill( '#user_login', 'admin' );
		await admin.fill( '#user_pass', 'admin' );
		await Promise.all( [ admin.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), admin.click( '#wp-submit' ) ] );

		await admin.goto( `${ BASE }/wp-admin/admin.php?page=refraction-theme-builder&tab=error-404` );
		const row404 = await admin.locator( '.column-conditions' ).nth( 1 ).innerText();
		check( 'list', 'the 404 tab shows the template on "Entire site" with "Edit conditions"', /Entire site/.test( row404 ) && /Edit conditions/.test( row404 ) && ! /Not displayed/.test( row404 ), row404 );

		// 0.149.0: "404 page" can be picked (its name, 404, used to reach the picker as a number and never matched).
		await admin.locator( 'button.rtb-cond-edit' ).first().click();
		await admin.waitForSelector( 'dialog.rtb-dialog[open] .rtb-cond' );
		await admin.locator( 'dialog.rtb-dialog .rtb-cond__row select' ).first().selectOption( '404' );
		const picked = await admin.evaluate( () => ( { value: document.querySelector( 'dialog.rtb-dialog .rtb-cond__row select' ).value, notice: !! document.querySelector( 'dialog.rtb-dialog .rtb-cond__notice' ) } ) );
		check( 'dialog', '"404 page" can be picked in Where, and it counts as an Include', '404' === picked.value && ! picked.notice, JSON.stringify( picked ) );
		await admin.locator( 'dialog.rtb-dialog .rtb-dialog__foot button', { hasText: 'Save conditions' } ).click();
		await admin.waitForFunction( () => ! document.querySelector( 'dialog.rtb-dialog' ), null, { timeout: 15000 } );
		check( 'dialog', 'saved as include/404, and the row says "404 page"', 'include/404' === rules( notFound ).join() && /404 page/.test( await admin.locator( '.column-conditions' ).nth( 1 ).innerText() ), JSON.stringify( rules( notFound ) ) );
		await admin.locator( 'button.rtb-cond-edit' ).first().click();
		await admin.waitForSelector( 'dialog.rtb-dialog[open] .rtb-cond' );
		check( 'dialog', 'opened again, the row still shows "404 page"', '404' === await admin.locator( 'dialog.rtb-dialog .rtb-cond__row select' ).first().inputValue() );
		await admin.locator( 'dialog.rtb-dialog .rtb-dialog__foot button', { hasText: 'Cancel' } ).click();
		const lost = await visitor.goto( `${ BASE }/another-missing-page/` );
		check( '404', 'with "404 page" the broken link still shows the template', 404 === lost.status() && /Lost in the Highlands/.test( await visitor.content() ) );

		await admin.goto( `${ BASE }/wp-admin/admin.php?page=refraction-theme-builder&tab=header` );
		const cell = admin.locator( 'tr', { hasText: 'Glen header' } ).locator( '.column-conditions' );
		check( 'list', 'a header without rules says "Not displayed anywhere" and offers "Set where it appears"', /Not displayed anywhere/.test( await cell.innerText() ) && 1 === await cell.locator( 'button.rtb-cond-edit.is-primary', { hasText: 'Set where it appears' } ).count() );
		await admin.screenshot( { path: join( SHOTS, 'list-header.png' ) } );

		// Cancel changes nothing.
		await cell.locator( 'button.rtb-cond-edit' ).click();
		await admin.waitForSelector( 'dialog.rtb-dialog[open] .rtb-cond' );
		check( 'dialog', 'it opens the conditions picker for that template, in a dialog', /Glen header/.test( await admin.locator( 'dialog.rtb-dialog' ).innerText() ) && 1 === await admin.locator( 'dialog.rtb-dialog .rtb-cond__notice' ).count() );
		await admin.locator( 'dialog.rtb-dialog .rtb-cond__quick' ).click();
		await admin.locator( 'dialog.rtb-dialog .rtb-dialog__foot button', { hasText: 'Cancel' } ).click();
		check( 'dialog', 'Cancel closes it and saves nothing', 0 === await admin.locator( 'dialog.rtb-dialog' ).count() && 0 === rules( header ).length );

		// Entire site, except the About page (a search for it), then Save.
		await cell.locator( 'button.rtb-cond-edit' ).click();
		await admin.waitForSelector( 'dialog.rtb-dialog[open] .rtb-cond' );
		await admin.locator( 'dialog.rtb-dialog .rtb-cond__quick' ).click();
		await admin.locator( 'dialog.rtb-dialog .rtb-cond__add' ).click();
		const second = admin.locator( 'dialog.rtb-dialog .rtb-cond__row' ).nth( 1 );
		check( 'dialog', 'the second row is an Exclude row, as in the editor', /is-exclude/.test( await second.getAttribute( 'class' ) ) );
		await second.locator( 'select' ).nth( 1 ).selectOption( 'page' );
		await second.locator( 'input[type=search]' ).fill( 'About' );
		await admin.waitForSelector( 'dialog.rtb-dialog .rtb-cond__results li button', { timeout: 10000 } );
		await second.locator( '.rtb-cond__results li button', { hasText: 'About the glen' } ).click();
		await admin.locator( 'dialog.rtb-dialog' ).screenshot( { path: join( SHOTS, 'dialog.png' ) } );
		await admin.locator( 'dialog.rtb-dialog .rtb-dialog__foot button', { hasText: 'Save conditions' } ).click();
		await admin.waitForFunction( () => ! document.querySelector( 'dialog.rtb-dialog' ), null, { timeout: 15000 } );
		const saved = rules( header );
		check( 'dialog', 'Save stores the rules (entire site, except the About page)', JSON.stringify( saved ) === JSON.stringify( [ 'include/general', `exclude/singular/page/${ about }` ] ), JSON.stringify( saved ) );
		const after = await cell.innerText();
		check( 'list', 'the row shows the new conditions at once, with "Edit conditions"', /Entire site/.test( after ) && /About the glen/.test( after ) && ! /Not displayed/.test( after ) && /Edit conditions/.test( after ), after );
		await admin.screenshot( { path: join( SHOTS, 'list-header-saved.png' ) } );

		await visitor.goto( `${ BASE }/` );
		const onHome = /GLEN HEADER/.test( await visitor.content() );
		await visitor.goto( `${ BASE }/?page_id=${ about }` );
		const onAbout = /GLEN HEADER/.test( await visitor.content() );
		check( 'site', 'the site uses them at once: the header shows on the home page, not on the About page', onHome && ! onAbout, JSON.stringify( { onHome, onAbout } ) );

		// ------------------------------------------------------------ drafts are published from the list (0.218.1)
		const draft = ( type, title ) => { const id = template( type, title, title ); wp( [ 'post', 'update', String( id ), '--post_status=draft' ] ); return id; };
		const status = ( id ) => wp( [ 'post', 'get', String( id ), '--field=post_status' ] );
		const cards = [ draft( 'loop-item', 'Card one' ), draft( 'loop-item', 'Card two' ), draft( 'loop-item', 'Card three' ) ];
		const listed = `${ BASE }/wp-admin/admin.php?page=refraction-theme-builder&tab=loop-item`;
		await admin.goto( listed );
		await admin.screenshot( { path: join( SHOTS, 'list-drafts.png' ) } );
		const one = admin.locator( 'tr', { hasText: 'Card one' } ).locator( '.column-status .rtb-publish' );
		check( 'publish', 'a draft has "Publish" beside "Not shown until published"', 1 === await one.count() );
		if ( await one.count() ) {
			await one.click();
			await admin.waitForURL( /published=1/ );
			check( 'publish', 'it publishes that template only, and says so', 'publish draft draft' === cards.map( status ).join( ' ' ) && /1 template published/.test( await admin.locator( '.notice-success' ).innerText() ), cards.map( status ).join( ' ' ) );
			await admin.locator( '.rtb-publish-all', { hasText: 'Publish 2 drafts' } ).click();
			await admin.waitForURL( /published=2/ );
			check( 'publish', '"Publish 2 drafts" publishes the rest, and then it is gone', 'publish publish publish' === cards.map( status ).join( ' ' ) && 0 === await admin.locator( '.rtb-publish-all, .rtb-publish' ).count(), cards.map( status ).join( ' ' ) );
		}
		const wait = [ draft( 'header', 'Waiting header' ), draft( 'header', 'Other waiting header' ) ];
		await admin.goto( `${ BASE }/wp-admin/admin.php?page=refraction-theme-builder&tab=header` );
		check( 'publish', 'headers are published one at a time: no "Publish all" on types with conditions', 2 === await admin.locator( '.rtb-publish' ).count() && 0 === await admin.locator( '.rtb-publish-all' ).count(), await admin.locator( '.rtb-publish' ).count() );
		const forged = await admin.request.post( `${ BASE }/wp-admin/admin-post.php`, { form: { action: 'refraction_theme_builder_publish', tab: 'header', post: String( wait[ 0 ] ), _wpnonce: 'nope' }, maxRedirects: 0 } );
		check( 'publish', 'without a valid key nothing is published', 403 === forged.status() && 'draft' === status( wait[ 0 ] ), `${ forged.status() } ${ status( wait[ 0 ] ) }` );
		wp( [ 'user', 'create', 'glenwriter', 'glenwriter@example.test', '--role=contributor', '--user_pass=glenwriter' ] );
		const writer = await ( await browser.newContext() ).newPage();
		await writer.goto( `${ BASE }/wp-login.php` );
		await writer.fill( '#user_login', 'glenwriter' );
		await writer.fill( '#user_pass', 'glenwriter' );
		await Promise.all( [ writer.waitForURL( /wp-admin/, { waitUntil: 'commit' } ), writer.click( '#wp-submit' ) ] );
		await writer.goto( `${ BASE }/wp-admin/admin.php?page=refraction-theme-builder&tab=header` );
		check( 'publish', 'an account that may not publish does not see it', 0 === await writer.locator( '.rtb-publish' ).count() );
		wp( [ 'user', 'delete', 'glenwriter', '--yes' ] );
		wp( [ 'post', 'delete', ...[ ...cards, ...wait ].map( String ), '--force' ] );

		// The editor's control (the shared picker) shows what the list saved.
		await admin.goto( `${ BASE }/wp-admin/post.php?post=${ header }&action=refraction`, { timeout: 120000 } );
		await admin.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
		await sleep( 2500 );
		const inEditor = await admin.evaluate( () => refraction.documents.getCurrent().container.settings.get( 'refraction_display_conditions' ) );
		check( 'editor', 'the template\'s Display Conditions in the editor holds the rules saved from the list', JSON.stringify( inEditor ) === JSON.stringify( saved ), JSON.stringify( inEditor ) );

		check( 'site', 'no JavaScript errors', ! errors.length, errors.slice( 0, 4 ).join( ' | ' ) );
		const php = logTail( logStart ).split( '\n' ).filter( ( l ) => /PHP (Fatal|Warning|Parse|Deprecated)/.test( l ) );
		check( 'site', 'no PHP errors', ! php.length, php.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
		if ( made.length ) {
			wp( [ 'post', 'delete', ...made.map( String ), '--force' ] );
		}
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( err ) => {
	console.error( err );
	process.exit( 1 );
} );

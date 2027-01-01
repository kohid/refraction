#!/usr/bin/env node
/**
 * Ask Claude check (SQLite test site, Chromium, a fake Anthropic API on --api-port that costs nothing). Since 0.152.5
 * the panel opens from the WordPress admin bar (not the editor) and works on this page, a draft copy or a new page: the
 * key is saved encrypted and never reaches the browser; a whole page, a section after a chosen section and a change of a
 * chosen section are saved to the page from what the official SDK received, cleaned (unknown widgets and scripts
 * dropped, library images only, site colors kept), each after a revision of the page is saved; the requests
 * carry the model, effort, tools, cached instructions, fallback and echoed thinking; refusals, the hourly limit,
 * reference images and who may use it (editors yes, key settings administrators only, authors and visitors no); and the
 * Claude.ai chat mode (no key: the prompt is copied, the pasted answer is checked and inserted, the site calls nobody);
 * and the Claude Code queue (requests queued in the panel, answered by scripts/claude/ask-claude-queue.mjs with an
 * Application Password of the builder role, checked, and inserted from the panel); and the MCP server (tools, drafts
 * with secret preview links, proposals to a page).
 *
 * Usage: node scripts/check-ask-claude.mjs [--site /tmp/rf-claude-site] [--port 8970] [--api-port 8971] [--shots /tmp/ask-claude-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { fakeAnthropic } from './fixtures/fake-anthropic.mjs';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-claude-site' );
const PORT = arg( 'port', '8970' );
const SHOTS = arg( 'shots', '/tmp/ask-claude-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );
const API_PORT = Number( arg( 'api-port', String( Number( PORT ) + 1 ) ) );
const KEY = 'sk-ant-test-0123456789abcdefghijklmnop';
const MU = join( WPDIR, 'wp-content/mu-plugins/refraction-claude-test-api.php' );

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

function wp( args, { allowFail = false } = {} ) {
	try {
		return execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } );
	} catch ( e ) {
		if ( allowFail ) { return null; }
		throw new Error( `wp ${ args.join( ' ' ).slice( 0, 120 ) } failed: ${ String( e.stderr || e.message ).slice( 0, 600 ) }` );
	}
}
const logSize = () => ( existsSync( LOG ) ? statSync( LOG ).size : 0 );
const logTail = ( from ) => ( existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( from ) : '' );
const up = async () => { try { await fetch( `${ BASE }/wp-login.php` ); return true; } catch { return false; } };

/** A published page whose editor data is the given elements; returns its id and address. */
function page( title, elements ) {
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] ).trim();
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
	return { id, url: wp( [ 'post', 'list', '--post_type=page', `--post__in=${ id }`, '--field=url' ] ).trim() };
}
const container = ( id, widgets ) => ( { id, elType: 'container', settings: { content_width: 'full' }, elements: widgets, isInner: false } );
const spacer = ( id, text ) => ( { id, elType: 'widget', widgetType: 'heading', settings: { title: text, align: 'center' }, elements: [] } );

async function login( browser, user ) {
	const ctx = await browser.newContext( { viewport: { width: 1500, height: 950 } } );
	await ctx.grantPermissions( [ 'clipboard-read', 'clipboard-write' ], { origin: BASE } );
	const p = await ctx.newPage();
	// Straight to the profile: the dashboard waits on remote news feeds this test site can not reach.
	await p.goto( `${ BASE }/wp-login.php?redirect_to=${ encodeURIComponent( `${ BASE }/wp-admin/profile.php` ) }` );
	await p.fill( '#user_login', user );
	await p.fill( '#user_pass', user );
	await Promise.all( [ p.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), p.click( '#wp-submit' ) ] );
	return { ctx, p };
}

async function openEditor( p, id ) {
	await p.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction`, { timeout: 120000 } );
	await p.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '.refraction-panel-category' ), null, { timeout: 120000 } );
	await p.waitForTimeout( 1500 );
}

/** A page's saved sections, each as "widget:title,..." (what Ask Claude put on it). */
const pageData = ( id ) => JSON.parse( wp( [ 'post', 'meta', 'get', String( id ), '_refraction_data' ], { allowFail: true } ) || '[]' ) || [];
const topLevel = ( id ) => pageData( id ).map( ( c ) => ( c.elements || [] ).map( ( w ) => ( w.widgetType || w.elType ) + ':' + ( ( w.settings || {} ).title || '' ) ).join( ',' ) );
const revisions = ( id ) => Number( wp( [ 'post', 'list', '--post_type=revision', `--post_parent=${ id }`, '--post_status=inherit', '--format=count' ] ).trim() );
const askButton = ( p ) => p.locator( 'button[aria-label="Ask Claude"], [role="button"][aria-label="Ask Claude"]' ).first();

/** Opens a page on the site and the Ask Claude panel from the admin bar. */
async function openPanel( p, url ) {
	await p.goto( url, { waitUntil: 'load', timeout: 120000 } );
	await p.click( '#wp-admin-bar-refraction-ask-claude > .ab-item' );
	await p.waitForSelector( '[data-ask-claude="panel"]' );
	await p.waitForSelector( '[data-ask-claude="working-on"], [data-ask-claude="workspace-create"]', { timeout: 15000 } ).catch( () => null );
}

/** Picks a section in the panel's section picker by the start of its label. */
async function pickSection( p, label ) {
	await p.click( '[data-ask-claude="section-pick"]' );
	await p.locator( 'li[role="option"]', { hasText: label } ).first().click();
	await p.waitForTimeout( 200 );
}

async function generate( p, mode, prompt ) {
	await p.click( `[data-ask-claude="mode-${ mode }"]` );
	await p.fill( '[data-ask-claude="prompt"]', prompt );
	await p.click( '[data-ask-claude="generate"]' );

	if ( await p.locator( '[data-ask-claude="confirm"]' ).isVisible().catch( () => false ) ) {
		await p.click( '[data-ask-claude="generate"]' );
	}

	await p.waitForSelector( '[data-ask-claude="done"], [data-ask-claude="error"]', { timeout: 60000 } );
	await p.waitForTimeout( 800 );
}

async function main() {
	if ( ! existsSync( join( WPDIR, 'wp-config.php' ) ) ) { throw new Error( `no WordPress at ${ WPDIR }; run scripts/setup-menu-test-site.sh` ); }
	mkdirSync( SHOTS, { recursive: true } );

	let server;
	if ( ! ( await up() ) ) {
		server = spawn( 'php', [ '-S', `127.0.0.1:${ PORT }`, '-t', WPDIR ], { stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } } );
		for ( let i = 0; i < 50 && ! ( await up() ); i++ ) { await sleep( 200 ); }
	}

	const api = await fakeAnthropic( API_PORT );
	const logStart = logSize();
	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];
	const watch = ( p, label ) => {
		p.on( 'pageerror', ( e ) => errors.push( `[${ label }] ${ e.message }` ) );
	};

	try {
		mkdirSync( join( WPDIR, 'wp-content/mu-plugins' ), { recursive: true } );
		writeFileSync( MU, `<?php define( 'REFRACTION_CLAUDE_BASE_URL', 'http://127.0.0.1:${ API_PORT }' );\n` );
		wp( [ 'option', 'delete', 'refraction_ask_claude' ], { allowFail: true } );
		for ( const [ user, role ] of [ [ 'editor1', 'editor' ], [ 'author1', 'author' ], [ 'sub1', 'subscriber' ] ] ) {
			wp( [ 'user', 'create', user, `${ user }@example.test`, `--role=${ role }`, `--user_pass=${ user }` ], { allowFail: true } );
			// On a used test site another check may have made this user with its own password.
			wp( [ 'user', 'update', user, `--user_pass=${ user }`, `--role=${ role }` ] );
		}
		wp( [ 'user', 'update', 'admin', '--user_pass=admin' ] );
		const dir = join( tmpdir(), `rfclaude-${ PORT }` );
		mkdirSync( dir, { recursive: true } );
		execFileSync( 'ffmpeg', [ '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=800x500', '-frames:v', '1', join( dir, 'oak-house.jpg' ) ] );
		// Application Passwords over plain http (the test site has no https).
		writeFileSync( MU, `<?php define( 'REFRACTION_CLAUDE_BASE_URL', 'http://127.0.0.1:${ API_PORT }' );\nadd_filter( 'wp_is_application_passwords_available', '__return_true' );\n` );
		wp( [ 'user', 'create', 'claude-builder', 'claude-builder@example.test', '--role=refraction_claude_builder' ], { allowFail: true } );
		const appPass = wp( [ 'user', 'application-password', 'create', 'claude-builder', 'Claude Code', '--porcelain' ] ).trim();
		const queueEnv = { ...process.env, REFRACTION_REST_URL: BASE, REFRACTION_REST_USER: 'claude-builder', REFRACTION_REST_PASSWORD: appPass };
		const q = ( ...args ) => execFileSync( 'node', [ join( dirname( fileURLToPath( import.meta.url ) ), 'claude/ask-claude-queue.mjs' ), ...args.map( String ) ], { encoding: 'utf8', env: queueEnv, stdio: [ 'ignore', 'pipe', 'pipe' ] } );
		const qFails = ( ...args ) => {
			try {
				q( ...args );
				return '';
			} catch ( err ) {
				return String( err.stderr );
			}
		};
		const imageId = Number( wp( [ 'media', 'import', join( dir, 'oak-house.jpg' ), '--user=admin', '--porcelain', '--title=Oak house' ] ).trim() );
		const home = page( 'Home', [] );
		const other = page( 'About', [] );

		// ------------------------------------------------------------ the key
		const { ctx, p } = await login( browser, 'admin' );
		watch( p, 'admin' );
		await openEditor( p, home.id );
		check( 'editor', 'Ask Claude is no longer in the page editor', ! ( await askButton( p ).isVisible() ) && 0 === await p.locator( '#wp-admin-bar-refraction-ask-claude' ).count() );
		await p.goto( `${ BASE }/wp-admin/profile.php` );
		await p.click( '#wp-admin-bar-refraction-ask-claude > .ab-item' );
		await p.waitForSelector( '[data-ask-claude="panel"]' );
		check( 'admin bar', 'in wp-admin the admin bar\'s Ask Claude opens the panel, offering a new page only', await p.locator( '[data-ask-claude="task-new"]' ).isVisible() && 0 === await p.locator( '[data-ask-claude="task-edit"]' ).count() && await p.locator( '[data-ask-claude="workspace-create"]' ).isVisible() );
		await openPanel( p, home.url );
		check( 'admin bar', 'on a page of the site it opens on "Edit this page", working on that page', await p.locator( '[data-ask-claude="task-edit"][aria-pressed="true"]' ).isVisible() && String( home.id ) === await p.getAttribute( '[data-ask-claude="working-on"]', 'data-page' ) );
		await p.screenshot( { path: join( SHOTS, 'admin-bar-panel.png' ) } );

		// ------------------------------------------------------------ Claude.ai chat: no key, no call from the site
		// ------------------------------------------------------------ Claude Code queue: no key, the site calls nobody
		check( 'code', 'without a key the panel opens on Claude Code', await p.locator( '[data-ask-claude="source-code"][aria-pressed="true"]' ).isVisible() && await p.locator( '[data-ask-claude="code"]' ).isVisible() );
		check( 'code', 'nobody watches yet, and an administrator sees how to set it up', 'no' === await p.getAttribute( '[data-ask-claude="code-watching"]', 'data-watching' ) && await p.locator( '[data-ask-claude="code-setup"]' ).isVisible() );
		await p.click( '[data-ask-claude="mode-page"]' );
		await p.fill( '[data-ask-claude="prompt"]', 'A page for a bakery in Leith. CODEBRIEF' );
		await p.click( '[data-ask-claude="code-send"]' );
		await p.waitForSelector( '[data-ask-claude="job"][data-state="queued"]' );
		const announced = q( 'watch', '--max-runtime', '3' ).trim().split( '\n' ).filter( Boolean ).map( ( line ) => JSON.parse( line ) );
		const job = announced[ 0 ] || {};
		check( 'code', 'the watcher announces the waiting request', 1 === announced.length && 'page' === job.mode && /bakery/.test( job.title ), JSON.stringify( announced ) );
		await p.waitForSelector( '[data-ask-claude="code-watching"][data-watching="yes"]', { timeout: 15000 } ).catch( () => null );
		check( 'code', 'the panel then says Claude Code is watching', 'yes' === await p.getAttribute( '[data-ask-claude="code-watching"]', 'data-watching' ) );
		q( 'start', job.id );
		await p.waitForSelector( '[data-ask-claude="job"][data-state="building"]', { timeout: 15000 } ).catch( () => null );
		check( 'code', 'start shows "Claude is building"', await p.locator( '[data-ask-claude="job"][data-state="building"]' ).isVisible() );
		const briefFile = join( dir, 'brief.md' );
		q( 'brief', job.id, '--out', briefFile );
		const codeBrief = readFileSync( briefFile, 'utf8' );
		check( 'code', 'the brief holds the request, every setting and the answer format', codeBrief.includes( 'CODEBRIEF' ) && /\nheading: [^\n]*title:/.test( codeBrief ) && codeBrief.includes( 'ANSWER FORMAT' ) && codeBrief.includes( 'Oak house' ) );
		const badFile = join( dir, 'bad.json' );
		writeFileSync( badFile, JSON.stringify( { elements: [ { elType: 'widget', widgetType: 'html', settings: {}, elements: [] } ], summary: 'x' } ) );
		const refused = qFails( 'result', job.id, '--file', badFile );
		check( 'code', 'an answer with nothing usable is refused, and the request stays open', /No valid element/.test( refused ) && /widget "html"/.test( refused ), refused );
		check( 'design', 'the brief carries the design direction, signature features, recipes and review list', [ 'DESIGN DIRECTION', 'SIGNATURE FEATURES', 'SECTION RECIPES', 'REVIEW BEFORE ANSWERING', 'rf_reveal_text' ].every( ( part ) => codeBrief.includes( part ) ) );
		const recipes = JSON.parse( wp( [ "--exec=define( 'REST_REQUEST', true );", 'eval', "$s = new Refraction\\Modules\\AskClaude\\Classes\\Widget_Specs( 0 ); $o = []; foreach ( Refraction\\Modules\\AskClaude\\Classes\\Design_Guide::recipes() as $n => $e ) { $c = Refraction\\Modules\\AskClaude\\Classes\\Prompt_Builder::clean( $s, [ $e ], 'page' ); $o[ $n ] = array_merge( $c[1], $c[3] ); } echo wp_json_encode( $o );" ] ).trim().split( '\n' ).pop() );
		const imageLine = codeBrief.split( '\n' ).find( ( line ) => line.startsWith( 'image: ' ) ) || '';
		check( 'design', 'retired settings are not offered: the Image widget has no Card stack (now Image Stack); Image Stack and Ring Carousel are', !! imageLine && ! /rf_stack/.test( imageLine ) && /\nrefraction-image-stack: /.test( codeBrief ) && /\nrefraction-ring-diagram: /.test( codeBrief ), imageLine.slice( 0, 200 ) );
		check( 'design', 'every recipe of the design guide is valid: no setting or value is left out', Object.keys( recipes ).length >= 10 && Object.values( recipes ).every( ( left ) => 0 === left.length ), JSON.stringify( recipes ) );
		const previewFile = join( dir, 'preview.json' );
		writeFileSync( previewFile, JSON.stringify( { elements: [ { elType: 'container', settings: { flex_direction: 'column', shape_divider_top: 'curve' }, elements: [
			{ elType: 'widget', widgetType: 'heading', settings: { title: 'PREVIEWHEAD', title_colour: '#ff0000', header_size: 'h7' }, elements: [] },
		] } ], summary: 'x' } ) );
		const shotsDir = join( dir, 'shots' );
		const previewOut = q( 'preview', job.id, '--file', previewFile, '--shots', shotsDir );
		const previewUrl = ( previewOut.match( /preview: (\S+)/ ) || [] )[ 1 ] || '';
		check( 'preview', 'preview saves a hidden draft and names the settings that were left out', /rf_preview=/.test( previewUrl ) && /title_colour/.test( previewOut ) && /header_size \(value\)/.test( previewOut ), previewOut );
		const anonPreview = await ( await fetch( previewUrl ) ).text();
		check( 'preview', 'the preview link opens without logging in and shows the answer with its shape divider', anonPreview.includes( 'PREVIEWHEAD' ) && /refraction-shape-top/.test( anonPreview ) );
		check( 'preview', 'preview --shots saves desktop and phone screenshots', existsSync( join( shotsDir, 'desktop.png' ) ) && existsSync( join( shotsDir, 'phone.png' ) ), previewOut );
		const pageFile = join( dir, 'page-settings.json' );
		writeFileSync( pageFile, JSON.stringify( { elements: [
			{ elType: 'container', settings: { min_height: { unit: 'vh', size: 100 } }, elements: [ { elType: 'widget', widgetType: 'heading', settings: { title: 'PAGEONE' }, elements: [] } ] },
			{ elType: 'container', settings: { min_height: { unit: 'vh', size: 100 } }, elements: [ { elType: 'widget', widgetType: 'heading', settings: { title: 'PAGETWO' }, elements: [] } ] },
		], page_settings: { rf_hp: 'slide', rf_loader: 'yes', rf_loader_style: 'counter', rf_loader_exit: 'split', bogus_page: 1, rf_hp_counter: 'nope' }, summary: 'x' } ) );
		const pageOut = q( 'preview', job.id, '--file', pageFile );
		const pageUrl = ( pageOut.match( /preview: (\S+)/ ) || [] )[ 1 ] || '';
		check( 'page settings', 'a whole-page answer may set page settings; unknown ones and wrong values are named', /page: bogus_page/.test( pageOut ) && /page: rf_hp_counter \(value\)/.test( pageOut ), pageOut );
		const anonPage = await browser.newPage();
		await anonPage.goto( pageUrl );
		await anonPage.waitForTimeout( 2500 );
		const pageHtml = await ( await fetch( pageUrl ) ).text();
		check( 'page settings', 'the preview shows the pages side by side and the loading screen', await anonPage.evaluate( () => document.documentElement.classList.contains( 'rf-hp-on' ) ) && /id="rf-loader"/.test( pageHtml ) );
		await anonPage.close();
		check( 'preview', 'the person\'s page is unchanged by a preview', ! /PREVIEWHEAD/.test( wp( [ 'post', 'meta', 'get', home.id, '_refraction_data' ], { allowFail: true } ) || '' ) );
		const answerFile = join( dir, 'answer.json' );
		writeFileSync( answerFile, JSON.stringify( { page_settings: { rf_loader: 'yes' }, elements: [ { elType: 'container', settings: { flex_direction: 'column' }, elements: [
			{ elType: 'widget', widgetType: 'heading', settings: { title: 'Bread, early' }, elements: [] },
			{ elType: 'widget', widgetType: 'html', settings: { html: '<script>alert(1)</script>' }, elements: [] },
		] } ], summary: 'A warm bakery page.' } ) );
		const revisionsBefore = revisions( home.id );
		const drafts = () => JSON.parse( wp( [ 'post', 'list', '--post_type=page', '--post_status=draft', '--format=json', '--fields=ID' ] ) || '[]' ).length;
		const draftsBefore = drafts() - 1; // The preview draft, deleted with the result.
		const accepted = q( 'result', job.id, '--file', answerFile );
		check( 'code', 'a good answer is checked (unsafe widget left out) and put on the page for the person who asked', /is now applied/.test( accepted ) && /put on the page/.test( accepted ) && /html/.test( accepted ), accepted );
		check( 'preview', 'sending the result deletes the preview draft', ! ( await ( await fetch( previewUrl ) ).text() ).includes( 'PREVIEWHEAD' ) );
		await p.waitForSelector( '[data-ask-claude="job"][data-state="applied"]', { timeout: 15000 } ).catch( () => null );
		await p.waitForSelector( '[data-ask-claude="applied"]', { timeout: 15000 } ).catch( () => null );
		await p.screenshot( { path: join( SHOTS, 'panel-code.png' ) } );
		const codeTree = topLevel( home.id );
		check( 'code', 'the live page itself is edited (no draft): the panel says it is on the page, with a View link', 1 === codeTree.length && /heading:Bread, early/.test( codeTree[ 0 ] ) && ! /html/.test( codeTree[ 0 ] ) && 'publish' === wp( [ 'post', 'get', String( home.id ), '--field=post_status' ] ).trim() && /On the page/.test( await p.textContent( '[data-ask-claude="job"][data-state="applied"]' ).catch( () => '' ) ) && await p.locator( '[data-ask-claude="job-view"]' ).isVisible(), JSON.stringify( codeTree ) );
		check( 'code', 'no draft page was made for it', draftsBefore === drafts(), `${ draftsBefore } -> ${ drafts() }` );
		const pageSettings = JSON.parse( wp( [ 'post', 'meta', 'get', String( home.id ), '_refraction_page_settings', '--format=json' ], { allowFail: true } ) || '{}' ) || {};
		check( 'page settings', 'it also sets the page settings of a whole-page answer', 'yes' === pageSettings.rf_loader, JSON.stringify( pageSettings ) );
		check( 'code', 'a revision of the page is saved first, and on this page a Reload shows it', revisions( home.id ) > revisionsBefore && await p.locator( '[data-ask-claude="reload"]' ).isVisible(), `${ revisionsBefore } -> ${ revisions( home.id ) }` );
		check( 'code', 'a result that is on the page is not sent again', /Not possible/.test( qFails( 'result', job.id, '--file', answerFile ) ) );
		await p.click( '[data-ask-claude="job"][data-state="applied"] [data-ask-claude="job-remove"]' );
		await p.waitForFunction( () => ! document.querySelector( '[data-ask-claude="job"][data-state="applied"]' ), null, { timeout: 10000 } ).catch( () => null );
		check( 'code', 'Clear removes it from the panel', 0 === await p.locator( '[data-ask-claude="job"]' ).count() );
		const liveHtml = await ( await fetch( home.url ) ).text();
		check( 'code', 'the live page shows it', /Bread, early/.test( liveHtml ) );
		await p.evaluate( ( id ) => wp.apiFetch( { path: '/refraction/v1/ask-claude/jobs', method: 'POST', data: { post_id: id, prompt: 'A spinning globe made of HTML', mode: 'section' } } ), home.id );
		const declined = q( 'list' ).match( /#(\d+)/ );
		q( 'decline', declined ? declined[ 1 ] : 0, '--note', 'Raw HTML is not available; ask for a section with an image instead.' );
		await p.waitForSelector( '[data-ask-claude="job"][data-state="declined"]', { timeout: 15000 } ).catch( () => null );
		check( 'code', 'a declined request shows the note', /Raw HTML is not available/.test( await p.textContent( '[data-ask-claude="job"][data-state="declined"]' ).catch( () => '' ) ) );
		await p.click( '[data-ask-claude="job-remove"]' );
		// The MCP server, as Claude Code uses it (scripts/claude/refraction-mcp.mjs with the same account).
		const mcp = ( ...args ) => execFileSync( 'node', [ join( dirname( fileURLToPath( import.meta.url ) ), 'claude/refraction-mcp.mjs' ), ...args ], { encoding: 'utf8', env: queueEnv, stdio: [ 'ignore', 'pipe', 'pipe' ] } );
		const toolList = mcp( 'tools' );
		check( 'mcp', 'the MCP server lists its tools', [ 'get_widget_controls', 'save_draft', 'propose_to_page', 'answer_request', 'open_editor' ].every( ( t ) => toolList.includes( t ) ), toolList.slice( 0, 300 ) );
		const draft = JSON.parse( mcp( 'call', 'save_draft', JSON.stringify( { title: 'MCP draft', elements: [ { elType: 'container', settings: { padding_mobile: { unit: 'px', top: '12', right: '12', bottom: '12', left: '12' } }, elements: [ { elType: 'widget', widgetType: 'heading', settings: { title: 'Drafted over MCP' } }, { elType: 'widget', widgetType: 'html', settings: { html: '<script>x</script>' } } ] } ] } ) ) );
		const previewHtml = await ( await fetch( draft.preview ) ).text();
		const hiddenHtml = await ( await fetch( `${ BASE }/?page_id=${ draft.id }` ) ).text();
		const draftData = wp( [ 'post', 'meta', 'get', String( draft.id ), '_refraction_data' ] );
		check( 'mcp', 'save_draft makes a checked draft page with a secret preview link (unsafe widget left out, mobile settings kept)', /Drafted over MCP/.test( previewHtml ) && ! /Drafted over MCP/.test( hiddenHtml ) && /widget "html"/.test( draft.dropped.join() ) && /padding_mobile/.test( draftData ) && 'draft' === wp( [ 'post', 'get', String( draft.id ), '--field=post_status' ] ).trim(), JSON.stringify( draft ) );
		const permalinks = wp( [ 'option', 'get', 'permalink_structure' ], { allowFail: true } ).trim();
		wp( [ 'rewrite', 'structure', '/%postname%/' ] );
		const prettyHtml = await ( await fetch( draft.preview, { redirect: 'manual' } ).then( ( r ) => r.text() ) );
		wp( [ 'rewrite', 'structure', permalinks ] ); // As it was: the open panel's addresses depend on it.
		check( 'mcp', 'the preview link also works with pretty permalinks (no redirect away)', /Drafted over MCP/.test( prettyHtml ) );
		// 0.176.0: open_editor gives a single-use link that signs a fresh browser in and opens Edit Mode; a page the
		// account may not edit opens as a private draft copy, and the page itself stays as it was.
		const openByLink = async ( id ) => {
			const link = JSON.parse( mcp( 'call', 'open_editor', JSON.stringify( { id } ) ) );
			const ectx = await browser.newContext( { viewport: { width: 1400, height: 900 } } );
			const ep = await ectx.newPage();
			await ep.goto( link.url, { timeout: 120000 } );
			const loaded = await ep.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '.refraction-panel-category' ), null, { timeout: 120000 } ).then( () => true ).catch( () => false );
			await ep.waitForTimeout( 1500 );
			const text = loaded ? await ep.frameLocator( '#refraction-preview-iframe' ).locator( 'body' ).textContent( { timeout: 30000 } ).catch( () => '' ) : '';
			await ep.screenshot( { path: join( SHOTS, `open-editor-${ id }.png` ) } ).catch( () => null );
			const again = await ( await ectx.newPage() ).goto( link.url ).then( async ( r ) => [ r.status(), await r.text() ] );
			await ectx.close();
			return { link, loaded, text, again };
		};
		const own = await openByLink( draft.id );
		check( 'mcp', 'open_editor: the link opens the account\'s own draft in Edit Mode in a browser that was not signed in', own.loaded && /Drafted over MCP/.test( own.text ) && own.link.post === draft.id && ! own.link.study_copy_of, JSON.stringify( own.link ) );
		check( 'mcp', 'open_editor: the link works once only', 403 === own.again[ 0 ] && /expired or was already used/.test( own.again[ 1 ] ), own.again[ 0 ] );
		const homeBefore = wp( [ 'post', 'meta', 'get', String( home.id ), '_refraction_data' ] );
		const study = await openByLink( Number( home.id ) );
		const study2 = JSON.parse( mcp( 'call', 'open_editor', JSON.stringify( { id: Number( home.id ) } ) ) );
		check( 'mcp', 'open_editor: a page the account may not edit opens as a private draft copy with the same content, reused next time, and the page is untouched', study.loaded && study.link.study_copy_of === Number( home.id ) && study.link.post !== Number( home.id ) && /Bread, early/.test( study.text ) && study2.post === study.link.post && 'draft' === wp( [ 'post', 'get', String( study.link.post ), '--field=post_status' ] ).trim() && homeBefore === wp( [ 'post', 'meta', 'get', String( home.id ), '_refraction_data' ] ), JSON.stringify( study.link ) );
		const forged = await ( await fetch( `${ BASE }/?rf_editor_login=${ 'x'.repeat( 48 ) }`, { redirect: 'manual' } ) ).status;
		const forgedOld = await ( await fetch( `${ BASE }/wp-login.php?rf_editor_login=${ 'x'.repeat( 48 ) }`, { redirect: 'manual' } ) ).status;
		check( 'mcp', 'open_editor: a made-up token is refused (new and old link addresses)', 403 === forged && 403 === forgedOld, [ forged, forgedOld ] );
		// 0.194.1: a site moved from Elementor kept a plugin that sends wp-login.php to its own sign-in page, and the
		// link landed there signed out. The link no longer goes through wp-login.php.
		const muDir = join( SITE, 'wordpress', 'wp-content', 'mu-plugins' );
		mkdirSync( muDir, { recursive: true } );
		writeFileSync( join( muDir, 'rf-test-moved-login.php' ), "<?php\nadd_action( 'init', function () { if ( 'wp-login.php' === ( $GLOBALS['pagenow'] ?? '' ) && empty( $_REQUEST['action'] ) ) { wp_safe_redirect( home_url( '/?page_id=0&sign-in=1' ) ); exit; } }, 1 );\nadd_filter( 'login_url', function () { return home_url( '/?sign-in=1' ); } );\n" );
		try {
			const moved = await openByLink( draft.id );
			check( 'mcp', 'open_editor: still opens Edit Mode when another plugin moves the login page away from wp-login.php', moved.loaded && /Drafted over MCP/.test( moved.text ), JSON.stringify( moved.link ) );
		} finally {
			rmSync( join( muDir, 'rf-test-moved-login.php' ), { force: true } );
		}
		let replaceOther = '';
		try {
			mcp( 'call', 'save_draft', JSON.stringify( { id: Number( home.id ), title: 'x', elements: [ { elType: 'widget', widgetType: 'heading', settings: { title: 'y' } } ] } ) );
		} catch ( err ) {
			replaceOther = String( err.stdout );
		}
		check( 'mcp', 'it can not overwrite a page it did not make', /Only drafts made with save_draft/.test( replaceOther ), replaceOther );
		const proposal = JSON.parse( mcp( 'call', 'propose_to_page', JSON.stringify( { page_id: Number( home.id ), mode: 'section', summary: 'A proposed section.', elements: [ { elType: 'widget', widgetType: 'heading', settings: { title: 'Proposed over MCP' } } ] } ) ) );
		await p.waitForSelector( '[data-ask-claude="job"][data-state="ready"]', { timeout: 15000 } ).catch( () => null );
		check( 'mcp', 'propose_to_page shows up ready in the page\'s Ask Claude panel', 'ready' === proposal.state && /proposed section/i.test( await p.textContent( '[data-ask-claude="job"][data-state="ready"]' ).catch( () => '' ) ) );
		// 0.148.0: a newer proposal for the page replaces the older one nobody inserted; decline_request withdraws one.
		const newer = JSON.parse( mcp( 'call', 'propose_to_page', JSON.stringify( { page_id: Number( home.id ), mode: 'section', summary: 'A newer proposed section.', elements: [ { elType: 'widget', widgetType: 'heading', settings: { title: 'Proposed again' } } ] } ) ) );
		const waiting = () => JSON.parse( wp( [ 'eval', `echo wp_json_encode( array_map( function ( $j ) { return $j['id']; }, \\Refraction\\Modules\\AskClaude\\Classes\\Job_Queue::find( [ 'post_id' => ${ Number( home.id ) }, 'states' => [ 'ready' ] ] ) ) );` ] ) );
		const afterNewer = waiting();
		check( 'mcp', 'a newer proposal for the page replaces the one not inserted yet', ( newer.replaced || [] ).includes( proposal.request ) && afterNewer.includes( newer.request ) && ! afterNewer.includes( proposal.request ), JSON.stringify( { newer, afterNewer } ) );
		const withdrawn = JSON.parse( mcp( 'call', 'decline_request', JSON.stringify( { id: newer.request, note: 'Not needed.' } ) ) );
		check( 'mcp', 'decline_request withdraws a proposal not inserted yet', withdrawn.withdrawn === newer.request && ! waiting().includes( newer.request ), JSON.stringify( withdrawn ) );
		const builderAuth = { Authorization: 'Basic ' + Buffer.from( `claude-builder:${ appPass }` ).toString( 'base64' ), 'Content-Type': 'application/json' };
		const builderPage = ( await fetch( `${ BASE }/?rest_route=/wp/v2/pages`, { method: 'POST', headers: builderAuth, body: JSON.stringify( { title: 'x', status: 'publish' } ) } ) ).status;
		const builderSettings = ( await fetch( `${ BASE }/?rest_route=/refraction/v1/ask-claude/settings`, { method: 'POST', headers: builderAuth, body: JSON.stringify( { model: 'claude-haiku-5-5' } ) } ) ).status;
		const anonWatch = ( await fetch( `${ BASE }/?rest_route=/refraction/v1/ask-claude/jobs/watch`, { method: 'POST' } ) ).status;
		check( 'code', 'the Claude Code account can not publish pages or change the key, and visitors can not watch', 403 === builderPage && 403 === builderSettings && [ 401, 403 ].includes( anonWatch ), `${ builderPage } ${ builderSettings } ${ anonWatch }` );
		check( 'code', 'the site called nobody', 0 === api.requests.length, api.requests.length );

		// ------------------------------------------------------------ Claude.ai chat
		await p.click( '[data-ask-claude="source-chat"]' );
		check( 'chat', 'the Claude.ai chat is one switch away', await p.locator( '[data-ask-claude="chat"]' ).isVisible() );
		await p.click( '[data-ask-claude="mode-page"]' );
		await p.fill( '[data-ask-claude="prompt"]', 'A page for a ceramics studio in Porto. CHATBRIEF' );
		await p.click( '[data-ask-claude="chat-copy"]' );
		await p.waitForSelector( '[data-ask-claude="chat-copied"], [data-ask-claude="error"]' );
		const copied = await p.evaluate( () => navigator.clipboard.readText() );
		writeFileSync( join( SHOTS, 'chat-prompt.txt' ), copied );
		check( 'chat', 'the copied prompt holds the description, the catalog, every control, library images and the answer format', copied.includes( 'CHATBRIEF' ) && copied.includes( 'WIDGET CATALOG' ) && /\nheading: [^\n]*title:/.test( copied ) && /\ncontainer: [^\n]*flex_direction:/.test( copied ) && copied.includes( "\ntypography: " ) && copied.includes( 'shared by every widget' ) && copied.includes( '```json' ) && copied.includes( 'Oak house' ), copied.slice( 0, 300 ) || await p.textContent( '[data-ask-claude="error"]' ).catch( () => 'nothing copied' ) );
		check( 'chat', 'it offers no unsafe widget', ! /\n(html|shortcode): /.test( copied ) );
		check( 'chat', 'its size is shown', /tokens/.test( await p.textContent( '[data-ask-claude="chat-copied"]' ) ) );
		const contrast = await p.evaluate( () => {
			const lum = ( c ) => {
				const [ r, g, b ] = c.match( /\d+(\.\d+)?/g ).slice( 0, 3 ).map( ( v ) => {
					const x = Number( v ) / 255;
					return x <= 0.03928 ? x / 12.92 : ( ( x + 0.055 ) / 1.055 ) ** 2.4;
				} );
				return ( 0.2126 * r ) + ( 0.7152 * g ) + ( 0.0722 * b );
			};
			const ratio = ( el ) => {
				const a = lum( getComputedStyle( el ).color );
				const b = lum( getComputedStyle( el ).backgroundColor );
				return ( Math.max( a, b ) + 0.05 ) / ( Math.min( a, b ) + 0.05 );
			};
			return { alert: ratio( document.querySelector( '[data-ask-claude="chat-copied"]' ) ), field: ratio( document.querySelector( '[data-ask-claude="prompt"]' ).closest( '.MuiInputBase-root' ) ) };
		} );
		check( 'chat', 'text in the boxes and fields is readable in the default theme', contrast.alert >= 4.5 && contrast.field >= 4.5, JSON.stringify( contrast ) );
		const answer = 'Here is the page.\n\n```json\n' + JSON.stringify( { elements: [ { elType: 'container', settings: { flex_direction: 'column' }, elements: [
			{ elType: 'widget', widgetType: 'heading', settings: { title: 'Clay, slowly' }, elements: [] },
			{ elType: 'widget', widgetType: 'html', settings: { html: '<script>alert(1)</script>' }, elements: [] },
			{ elType: 'widget', widgetType: 'text-editor', settings: { editor: '<p>Hand-thrown pieces.</p><script>x()</script>' }, elements: [] },
		] } ], summary: 'A calm studio page.' }, null, 2 ) + '\n```\n\nWant any changes?';
		await p.fill( '[data-ask-claude="chat-answer"]', answer );
		await p.click( '[data-ask-claude="chat-insert"]' );
		// The page has the bakery section now: a whole page first asks before it replaces it.
		await p.waitForSelector( '[data-ask-claude="confirm"]', { timeout: 5000 } ).catch( () => null );
		const chatConfirm = await p.textContent( '[data-ask-claude="confirm"]' ).catch( () => '' );
		check( 'chat', 'a whole page over a page with content asks first, and says a revision is saved', /revision/.test( chatConfirm ), chatConfirm );
		await p.click( '[data-ask-claude="chat-insert"]' );
		await p.waitForSelector( '[data-ask-claude="done"], [data-ask-claude="error"]' );
		const chatTree = topLevel( home.id );
		const chatDone = await p.textContent( '[data-ask-claude="done"]' ).catch( () => '' );
		check( 'chat', 'the pasted answer is checked and saved to the page (unknown and unsafe widgets left out)', 1 === chatTree.length && /heading:Clay, slowly/.test( chatTree[ 0 ] ) && /text-editor/.test( chatTree[ 0 ] ) && ! /html/.test( chatTree[ 0 ] ) && /calm studio page/.test( chatDone ) && /html/.test( chatDone ), JSON.stringify( chatTree ) + ' ' + ( chatDone || await p.textContent( '[data-ask-claude="error"]' ).catch( () => '' ) ) );
		const chatText = ( ( pageData( home.id )[ 0 ].elements || [] ).find( ( w ) => 'text-editor' === w.widgetType ) || { settings: {} } ).settings.editor || '';
		check( 'chat', 'scripts in the text are removed', ! /script/.test( chatText ) && /Hand-thrown/.test( chatText ), chatText );
		await p.screenshot( { path: join( SHOTS, 'panel-chat.png' ) } );
		await p.click( '[data-ask-claude="mode-section"]' );
		await p.fill( '[data-ask-claude="chat-answer"]', '```json\n{"elements": [{"elType": "container", "settings": {' );
		await p.click( '[data-ask-claude="chat-insert"]' );
		await p.waitForSelector( '[data-ask-claude="error"]' );
		check( 'chat', 'an answer cut off halfway is explained, nothing is added', /continue/.test( await p.textContent( '[data-ask-claude="error"]' ) ) && 1 === topLevel( home.id ).length );
		check( 'chat', 'the site called nobody', 0 === api.requests.length, api.requests.length );

		// ------------------------------------------------------------ a document to build from (0.152.6)
		// A small Word file, made here (no library needed): a heading, a bold run and a picture with its description.
		const wordFile = join( dir, 'kitchens.docx' );
		execFileSync( 'python3', [ '-I', '-c', `
import sys, zipfile
W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"'
body = ('<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Spotless Kitchens DOCBRIEF</w:t></w:r></w:p>'
	'<w:p><w:r><w:t xml:space="preserve">We clean ovens, </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>every corner</w:t></w:r><w:r><w:t xml:space="preserve"> and cupboards.</w:t></w:r></w:p>'
	'<w:p><w:r><w:drawing><wp:inline><wp:docPr id="1" name="kitchen" descr="A clean kitchen"/><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rIdImg"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>')
z = zipfile.ZipFile(sys.argv[1], 'w')
z.writestr('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
z.writestr('_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
z.writestr('word/_rels/document.xml.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.jpeg"/></Relationships>')
z.writestr('word/document.xml', '<?xml version="1.0"?><w:document ' + W + '><w:body>' + body + '</w:body></w:document>')
z.write(sys.argv[2], 'word/media/image1.jpeg')
z.close()
`, wordFile, join( dir, 'oak-house.jpg' ) ] );
		await p.setInputFiles( '[data-ask-claude="doc-input"]', wordFile );
		await p.waitForSelector( '[data-ask-claude="doc"], [data-ask-claude="doc-error"]', { timeout: 30000 } );
		const docChip = await p.textContent( '[data-ask-claude="doc"]' ).catch( () => '' );
		check( 'document', 'a Word document is read: its name, its length and its picture added to the media library', /kitchens\.docx/.test( docChip ) && /1 picture added to the media library/.test( docChip ), docChip || await p.textContent( '[data-ask-claude="doc-error"]' ).catch( () => '' ) );
		await p.fill( '[data-ask-claude="prompt"]', '' );
		// The "Copied" notice of the first copy is still there: wait for this copy's own answer from the site.
		await Promise.all( [ p.waitForResponse( ( r ) => /chat-prompt/.test( r.url() ), { timeout: 60000 } ), p.click( '[data-ask-claude="chat-copy"]' ) ] );
		await p.waitForTimeout( 1000 );
		const docPrompt = await p.evaluate( () => navigator.clipboard.readText() );
		const pictureId = ( docPrompt.match( /\[Picture: media id (\d+) - A clean kitchen\]/ ) || [] )[ 1 ];
		check( 'document', 'Claude gets the document after the description: its headings, bold and the picture\'s library id in its place', /Build this from the attached document/.test( docPrompt ) && /CONTENT DOCUMENT "kitchens\.docx"/.test( docPrompt ) && /# Spotless Kitchens DOCBRIEF/.test( docPrompt ) && /\*\*every corner\*\*/.test( docPrompt ) && pictureId && 'attachment' === wp( [ 'post', 'get', pictureId, '--field=post_type' ] ).trim(), JSON.stringify( { len: docPrompt.length, start: docPrompt.slice( 0, 200 ), doc: docPrompt.slice( docPrompt.indexOf( 'CONTENT DOCUMENT' ), docPrompt.indexOf( 'CONTENT DOCUMENT' ) + 400 ), req: docPrompt.slice( docPrompt.indexOf( 'REQUEST:' ), docPrompt.indexOf( 'REQUEST:' ) + 300 ) } ) );
		const badDoc = join( dir, 'notes.pdf' );
		writeFileSync( badDoc, '%PDF-1.4 x' );
		await p.click( '[data-ask-claude="doc-remove"]' );
		await p.setInputFiles( '[data-ask-claude="doc-input"]', badDoc );
		await p.waitForSelector( '[data-ask-claude="doc-error"]', { timeout: 15000 } ).catch( () => null );
		check( 'document', 'another kind of file is refused with what to use instead', /Word document \(\.docx\)/.test( await p.textContent( '[data-ask-claude="doc-error"]' ).catch( () => '' ) ) );
		await p.screenshot( { path: join( SHOTS, 'panel-document.png' ) } );
		// The test picture goes again, so the library's newest image is the oak house the next checks expect.
		for ( const id of wp( [ 'post', 'list', '--post_type=attachment', '--s=A clean kitchen', '--field=ID' ] ).trim().split( /\s+/ ).filter( Boolean ) ) {
			wp( [ 'post', 'delete', id, '--force' ] );
		}

		// ------------------------------------------------------------ API key
		await p.click( '[data-ask-claude="source-api"]' );
		check( 'key', 'without a key an administrator is asked for one', await p.locator( '[data-ask-claude="settings"]' ).isVisible() );
		await p.fill( '[data-ask-claude="key"]', 'not-a-key' );
		await p.click( '[data-ask-claude="save-key"]' );
		await p.waitForTimeout( 800 );
		check( 'key', 'a value that is not an Anthropic key is refused', /does not look like/.test( await p.textContent( '[data-ask-claude="settings"]' ) ) );
		await p.fill( '[data-ask-claude="key"]', KEY );
		await p.click( '[data-ask-claude="save-key"]' );
		await p.waitForSelector( '[data-ask-claude="prompt"]' );
		const stored = wp( [ 'option', 'get', 'refraction_ask_claude', '--format=json' ] );
		check( 'key', 'the key is stored encrypted, never in plain text', ! stored.includes( KEY ) && ! stored.includes( 'abcdefghij' ) && /"key"/.test( stored ) );
		const html = await p.content();
		check( 'key', 'the page never contains the key', ! html.includes( KEY ) );

		// ------------------------------------------------------------ whole page
		await generate( p, 'page', 'A home page for a builder of timber and stone houses.' );
		const done = await p.textContent( '[data-ask-claude="done"]' ).catch( () => '' );
		check( 'page', 'Claude\'s page is saved and the summary shows', /hero for a home builder/.test( done ), done || await p.textContent( '[data-ask-claude="error"]' ).catch( () => '' ) );
		const built = topLevel( home.id );
		check( 'page', 'the elements arrive as editable widgets; the HTML widget is left out and said so', built.length === 2 && /heading:Houses that age well/.test( built[ 0 ] ) && /text-editor/.test( built[ 0 ] ) && /button/.test( built[ 0 ] ) && ! /html/.test( built[ 0 ] ) && /widget "html"/.test( done ), JSON.stringify( built ) );
		const heroData = pageData( home.id )[ 0 ] || { settings: {}, elements: [ {}, {} ] };
		const hero = { bg: heroData.settings.background_image, text: ( ( heroData.elements[ 1 ] || {} ).settings || {} ).editor, globals: ( ( heroData.elements[ 0 ] || {} ).settings || {} ).__globals__ };
		check( 'page', 'the image is the library image, the script is gone, the site color is used', hero.bg && hero.bg.id === imageId && /oak-house/.test( hero.bg.url ) && ! /script|steal/.test( hero.text ) && hero.globals && hero.globals.title_color === 'globals/colors?id=primary', JSON.stringify( hero ) );
		check( 'page', 'the live page shows it', /Houses that age well/.test( await ( await fetch( home.url ) ).text() ) );
		await p.screenshot( { path: join( SHOTS, 'page.png' ) } );

		// what the SDK sent
		const first = api.requests[ 0 ];
		const second = api.requests[ 1 ];
		check( 'request', 'the official SDK calls the beta Messages API with the site key', /\/v1\/messages/.test( first.url ) && ( first.headers[ 'x-api-key' ] === KEY || first.headers.authorization === `Bearer ${ KEY }` ) && /anthropic\/PHP/.test( first.headers[ 'user-agent' ] || '' ), JSON.stringify( first.headers ) );
		check( 'request', 'Opus 5.5 by default, high effort, automatic tool choice, server-side fallback on', first.body.model === 'claude-opus-5-5' && first.body.output_config.effort === 'high' && first.body.tool_choice.type === 'auto' && first.body.fallbacks === 'default' && /server-side-fallback-2026-07-01/.test( first.headers[ 'anthropic-beta' ] || '' ), JSON.stringify( { m: first.body.model, o: first.body.output_config, f: first.body.fallbacks, b: first.headers[ 'anthropic-beta' ] } ) );
		check( 'request', 'the instructions list the widgets and the site colors, and are cached', /build-scene - 3D Build Scene/.test( first.body.system[ 0 ].text ) && /globals\/colors/.test( first.body.system[ 0 ].text ) && first.body.system[ 0 ].cache_control.type === 'ephemeral' && first.body.tools.map( ( t ) => t.name ).join() === 'get_widget_controls,list_images,submit_elements' );
		const answers = second.body.messages[ 2 ].content;
		const echoed = second.body.messages[ 1 ].content;
		const controls = JSON.parse( answers.find( ( r ) => r.tool_use_id === 'toolu_1' ).content );
		check( 'request', 'the tools answer: real controls and library images', controls.container && controls.heading && controls.heading.header_size && controls.heading.header_size.options.includes( 'h1' ) && JSON.parse( answers.find( ( r ) => r.tool_use_id === 'toolu_2' ).content )[ 0 ].id === imageId );
		check( 'request', 'the thinking block is sent back unchanged with the tool calls', echoed[ 0 ].type === 'thinking' && echoed[ 0 ].signature === 'sig-turn-1' && echoed[ 1 ].id === 'toolu_1' );

		// ------------------------------------------------------------ a section after the selected element
		await p.click( '[data-ask-claude="mode-section"]' );
		await pickSection( p, 'After Section 1' );
		await generate( p, 'section', 'Three ways to start a project.' );
		const withSection = topLevel( home.id );
		check( 'section', 'a new section is added after the chosen one', withSection.length === 3 && /Three ways to start/.test( withSection[ 1 ] ) && /How we build/.test( withSection[ 2 ] ), JSON.stringify( withSection ) );
		check( 'section', 'Claude saw the page it adds to', /Houses that age well/.test( JSON.stringify( api.requests[ api.requests.length - 2 ].body.messages[ 0 ] ) ) );

		// ------------------------------------------------------------ change a section, chosen in the panel
		await p.click( '[data-ask-claude="mode-selected"]' );
		await p.click( '[data-ask-claude="section-pick"]' );
		const offered = await p.locator( 'li[role="option"]' ).allTextContents();
		await p.keyboard.press( 'Escape' );
		check( 'selected', '"Change a section" offers the page\'s sections by their first heading', offered.length === 4 && /Section 1: Houses that age well/.test( offered[ 1 ] ) && /Section 2: Three ways to start/.test( offered[ 2 ] ), JSON.stringify( offered ) );
		await pickSection( p, 'Section 1:' );
		await p.fill( '[data-ask-claude="prompt"]', 'Say homes instead of houses.' );
		await p.click( '[data-ask-claude="generate"]' );
		await p.waitForSelector( '[data-ask-claude="done"], [data-ask-claude="error"]', { timeout: 60000 } );
		await p.waitForTimeout( 600 );
		const changed = topLevel( home.id );
		check( 'selected', 'the chosen section is replaced in place (a widget answer goes into a section of its own)', 'heading:Homes that age well' === changed[ 0 ] && changed.length === 3 && /Three ways/.test( changed[ 1 ] ), JSON.stringify( changed ) );

		// ------------------------------------------------------------ a long brief
		const brief = '# Luxury villa\n\n' + Array.from( { length: 300 }, ( _, i ) => `## Section ${ i }\nHeadline: Architecture beyond imagination, part ${ i }.\n` ).join( '\n' );
		await p.click( '[data-ask-claude="mode-section"]' );
		await p.fill( '[data-ask-claude="prompt"]', brief );
		const typed = await p.inputValue( '[data-ask-claude="prompt"]' );
		const counter = await p.textContent( '[data-ask-claude="count"]' );
		check( 'long', 'a long brief is kept whole in the box, with a character count', typed.length === brief.length && brief.length > 15000 && counter.replace( /[^\d/]/g, '' ) === `${ brief.length }/60000` && counter.includes( '60,000' ), `${ typed.length } of ${ brief.length }, "${ counter }"` );
		await p.click( '[data-ask-claude="generate"]' );
		await p.waitForSelector( '[data-ask-claude="done"], [data-ask-claude="error"]', { timeout: 60000 } );
		const sentBrief = JSON.stringify( api.requests.filter( ( r ) => 1 === r.body.messages.length ).pop().body.messages[ 0 ] );
		check( 'long', 'the whole brief reaches Claude', sentBrief.includes( 'part 299.' ), sentBrief.length );
		const tooLong = await p.evaluate( ( id ) => wp.apiFetch( { path: '/refraction/v1/ask-claude/generate', method: 'POST', data: { post_id: id, prompt: 'x'.repeat( 60001 ), mode: 'section' } } ).then( () => 'ok', ( e ) => e.message ), home.id );
		check( 'long', 'more than 60,000 characters is refused with a clear message', /longer than 60,000 characters/.test( tooLong ), tooLong );

		// ------------------------------------------------------------ refusals and limits
		await generate( p, 'section', 'NOCREDIT please' );
		const credit = await p.textContent( '[data-ask-claude="error"]' );
		check( 'errors', 'an account without credit gets a plain message with what to do, not the raw response', /has no credit/.test( credit ) && /Claude Code or the Claude\.ai chat/.test( credit ) && /console\.anthropic\.com/.test( credit ) && ! /[{}]/.test( credit ), credit );
		await p.click( '[data-ask-claude="switch-code"]' );
		check( 'errors', 'with no credit, one click switches to Claude Code and keeps the description', await p.locator( '[data-ask-claude="code"]' ).isVisible() && 'NOCREDIT please' === await p.inputValue( '[data-ask-claude="prompt"]' ) && ! ( await p.locator( '[data-ask-claude="error"]' ).count() ) );
		await p.click( '[data-ask-claude="source-api"]' );
		const sectionsBefore = topLevel( home.id ).length;
		await generate( p, 'section', 'REFUSE this one' );
		check( 'errors', 'a refusal is explained, nothing is added', /declined/.test( await p.textContent( '[data-ask-claude="error"]' ) ) && topLevel( home.id ).length === sectionsBefore );
		await p.screenshot( { path: join( SHOTS, 'panel.png' ) } );
		const adminId = wp( [ 'user', 'get', 'admin', '--field=ID' ] ).trim();
		wp( [ 'transient', 'set', `rf_ask_claude_${ adminId }`, '40', '3600' ] );
		const limited = await p.evaluate( ( id ) => wp.apiFetch( { path: '/refraction/v1/ask-claude/generate', method: 'POST', data: { post_id: id, prompt: 'x', mode: 'section' } } ).then( () => 'ok', ( e ) => e.code + ' ' + e.message ), home.id );
		check( 'errors', 'after 40 requests in an hour a person is asked to wait', /limit of requests/.test( limited ), limited );
		wp( [ 'transient', 'delete', `rf_ask_claude_${ adminId }` ] );
		const imageSent = await p.evaluate( ( [ id, img ] ) => wp.apiFetch( { path: '/refraction/v1/ask-claude/generate', method: 'POST', data: { post_id: id, prompt: 'Like this picture', mode: 'section', images: [ img ] } } ).then( () => 'ok', ( e ) => e.message ), [ home.id, imageId ] );
		const withImage = api.requests.filter( ( r ) => 1 === r.body.messages.length ).pop();
		const imageBlock = withImage.body.messages[ 0 ].content.find( ( b ) => 'image' === b.type );
		check( 'images', 'reference images from the library are sent to Claude as JPEG', imageSent === 'ok' && imageBlock && imageBlock.source.type === 'base64' && imageBlock.source.media_type === 'image/jpeg' && imageBlock.source.data.length > 1000 );

		// ------------------------------------------------------------ a draft copy, and a new page
		const liveBefore = JSON.stringify( pageData( home.id ) );
		await openPanel( p, home.url );
		await p.click( '[data-ask-claude="task-draft"]' );
		await p.click( '[data-ask-claude="workspace-create"]' );
		await p.waitForSelector( '[data-ask-claude="working-on"]' );
		const draftId = Number( await p.getAttribute( '[data-ask-claude="working-on"]', 'data-page' ) );
		await p.click( '[data-ask-claude="source-api"]' );
		await generate( p, 'section', 'Three ways to start a project.' );
		const draftTree = topLevel( draftId );
		check( 'draft', '"Make a draft" copies the page as a draft and changes the copy; the live page stays as it was', draftId && draftId !== Number( home.id ) && 'draft' === wp( [ 'post', 'get', String( draftId ), '--field=post_status' ] ).trim() && draftTree.length === topLevel( home.id ).length + 1 && liveBefore === JSON.stringify( pageData( home.id ) ), JSON.stringify( { draftId, draftTree } ) );
		await p.click( '[data-ask-claude="task-new"]' );
		await p.fill( '[data-ask-claude="workspace-title"]', 'Built by Claude' );
		await p.click( '[data-ask-claude="workspace-create"]' );
		await p.waitForSelector( '[data-ask-claude="working-on"]' );
		const newId = Number( await p.getAttribute( '[data-ask-claude="working-on"]', 'data-page' ) );
		await generate( p, 'page', 'A home page for a builder of timber and stone houses.' );
		check( 'new page', '"Create a new page" makes a draft page with its title, and Claude builds it', newId && newId !== draftId && 'Built by Claude' === wp( [ 'post', 'get', String( newId ), '--field=post_title' ] ).trim() && 'draft' === wp( [ 'post', 'get', String( newId ), '--field=post_status' ] ).trim() && 2 === topLevel( newId ).length && await p.locator( '[data-ask-claude="applied"] a' ).isVisible(), JSON.stringify( { newId, tree: topLevel( newId ) } ) );
		await p.screenshot( { path: join( SHOTS, 'panel-new-page.png' ) } );
		await ctx.close();

		// ------------------------------------------------------------ the interface theme, over the site
		wp( [ 'user', 'meta', 'update', 'admin', 'refraction_ui_theme', 'blueprint' ] );
		const themed = await login( browser, 'admin' );
		watch( themed.p, 'themed' );
		await openPanel( themed.p, home.url );
		await themed.p.waitForSelector( '[data-ask-claude="prompt"]' );
		const look = await themed.p.evaluate( () => {
			const host = document.getElementById( 'refraction-ask-claude' );
			const panel = document.querySelector( '[data-ask-claude="panel"]' );
			const probe = document.createElement( 'div' );
			probe.style.background = 'var(--rf-bg)';
			host.appendChild( probe );
			const expected = getComputedStyle( probe ).backgroundColor;
			probe.remove();
			const rgb = getComputedStyle( panel ).backgroundColor.match( /\d+/g ).map( Number );
			const h3 = panel.querySelector( 'h3' );
			return { theme: host.getAttribute( 'data-refraction-theme' ), site: document.documentElement.getAttribute( 'data-refraction-theme' ), panel: getComputedStyle( panel ).backgroundColor, expected, dark: ( ( 0.2126 * rgb[ 0 ] ) + ( 0.7152 * rgb[ 1 ] ) + ( 0.0722 * rgb[ 2 ] ) ) < 80, h3: getComputedStyle( h3 ).fontSize, h3Font: getComputedStyle( h3 ).fontFamily, siteH: getComputedStyle( document.querySelector( 'h1, h2, h3' ) ).fontFamily };
		} );
		check( 'theme', 'the panel follows the person\'s interface theme on the site (Blueprint: dark), and the site itself is not themed', 'blueprint' === look.theme && ! look.site && look.panel === look.expected && look.dark, JSON.stringify( look ) );
		check( 'theme', 'the site\'s heading styles do not reach the panel (its own type, 14 px)', '14px' === look.h3 && /apple-system|Segoe UI|Roboto/.test( look.h3Font ), JSON.stringify( look ) );
		await themed.p.click( '[data-ask-claude="source-api"]' );
		await themed.p.click( '[data-ask-claude="panel"] [aria-label="Model"]' );
		await themed.p.waitForSelector( '.rf-ac-menu' );
		const menuBg = await themed.p.evaluate( () => getComputedStyle( document.querySelector( '.rf-ac-menu' ) ).backgroundColor );
		check( 'theme', 'its model menu too', menuBg === look.panel, `${ menuBg } vs ${ look.panel }` );
		await themed.p.keyboard.press( 'Escape' );
		await themed.p.screenshot( { path: join( SHOTS, 'panel-blueprint.png' ) } );
		await themed.ctx.close();
		wp( [ 'user', 'meta', 'delete', 'admin', 'refraction_ui_theme' ] );

		// ------------------------------------------------------------ who may use it
		const e = await login( browser, 'editor1' );
		watch( e.p, 'editor' );
		await openPanel( e.p, other.url );
		await e.p.waitForSelector( '[data-ask-claude="prompt"]' );
		check( 'roles', 'an editor can ask Claude but sees no key settings', ! ( await e.p.locator( '[aria-label="API key and model"]' ).count() ) && ! ( await e.p.content() ).includes( 'sk-ant-test' ) );
		const editorSettings = await e.p.evaluate( () => wp.apiFetch( { path: '/refraction/v1/ask-claude/settings', method: 'POST', data: { key: 'sk-ant-evil-0123456789abcdefghijklmnop' } } ).then( () => 'ok', ( err ) => String( err.data && err.data.status ) ) );
		check( 'roles', 'an editor can not change the key', '403' === editorSettings, editorSettings );
		await e.ctx.close();
		const a = await login( browser, 'author1' );
		await a.p.goto( `${ BASE }/wp-admin/profile.php` );
		const nonce = await a.p.evaluate( () => ( window.wpApiSettings && wpApiSettings.nonce ) || '' );
		const authorTry = await a.p.evaluate( ( [ id, n ] ) => fetch( '/?rest_route=/refraction/v1/ask-claude/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': n }, body: JSON.stringify( { post_id: id, prompt: 'x', mode: 'page' } ) } ).then( ( r ) => r.status ), [ home.id, nonce ] );
		check( 'roles', 'an author can not generate for a page they can not edit', 403 === authorTry || 401 === authorTry, authorTry );
		await a.ctx.close();
		const anon = await ( await fetch( `${ BASE }/?rest_route=/refraction/v1/ask-claude/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify( { post_id: home.id, prompt: 'x', mode: 'page' } ) } ) ).status;
		const anonChat = await ( await fetch( `${ BASE }/?rest_route=/refraction/v1/ask-claude/chat-prompt`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify( { post_id: home.id, prompt: 'x', mode: 'page' } ) } ) ).status;
		check( 'roles', 'visitors get nothing', [ 401, 403 ].includes( anon ) && [ 401, 403 ].includes( anonChat ), `${ anon } ${ anonChat }` );
	} catch ( err ) {
		failures++;
		console.log( 'FAIL  script / ' + ( err.stack || err.message ).slice( 0, 900 ) );
	} finally {
		check( 'console', 'no JavaScript errors in the browser', errors.length === 0, errors.join( ' || ' ) );
		const log = logTail( logStart );
		check( 'php', 'nothing in the PHP error log', ! /(Fatal error|Parse error|Warning|Notice|Deprecated)/.test( log.replace( /[^\n]*wpcli\.phar[^\n]*/g, '' ) ), log.slice( 0, 1500 ) );
		rmSync( MU, { force: true } );
		await browser.close();
		api.server.close();
		if ( server ) { server.kill(); }
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall ask claude checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

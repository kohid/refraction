#!/usr/bin/env node
/**
 * Content widget (content-blocks, 0.190.0, SQLite test site, Chromium).
 * - A new Content is empty: in Edit Mode a box says what to do; on the site nothing is printed, not even its wrapper.
 * - In the panel, Select (Heading, Paragraph, Icon List) and Add Content sit side by side; Add Content adds the chosen
 *   element at the end, again and again, and the preview shows it at once. The list has no Add button of its own.
 * - On a saved page: the elements are the widget's own children (h2, p, ul), the Heading and Paragraph colours
 *   (shared Heading and Text Editor parts) apply, few elements in all, and at 390 px nothing is wider than the screen.
 *
 * Usage: node scripts/check-content-blocks.mjs [--site /tmp/rf-ct-site] [--port 8953] [--shots /tmp/content-blocks-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-ct-site' );
const PORT = arg( 'port', '8953' );
const SHOTS = arg( 'shots', '/tmp/content-blocks-shots' );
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

function findChromium() {
	if ( process.env.CHROMIUM ) {
		return process.env.CHROMIUM;
	}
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

function wp( args, { allowFail = false } = {} ) {
	try {
		return execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } );
	} catch ( e ) {
		if ( allowFail ) {
			return null;
		}
		throw new Error( `wp ${ args.join( ' ' ).slice( 0, 120 ) } failed: ${ String( e.stderr || e.message ).slice( 0, 600 ) }` );
	}
}
const logSize = () => ( existsSync( LOG ) ? statSync( LOG ).size : 0 );
const logTail = ( from ) => ( existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( from ) : '' );
const up = async () => {
	try {
		await fetch( `${ BASE }/wp-login.php` ); return true;
	} catch {
		return false;
	}
};

/** A published page whose editor data is the given elements; returns its id and address. */
function page( title, elements ) {
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] ).trim();
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
	return { id, url: wp( [ 'post', 'list', '--post_type=page', `--post__in=${ id }`, '--field=url' ] ).trim() };
}
const box = ( id, settings, elements, isInner = false ) => ( { id, elType: 'container', settings: { content_width: 'full', ...settings }, elements, isInner } );

const widget = ( id, settings ) => ( { id, elType: 'widget', widgetType: 'content-blocks', settings, elements: [] } );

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
	const created = [];

	try {
		const full = widget( 'cb', {
			blocks: [
				{ _id: 'b1', type: 'heading', title: 'Airport transfers across the Highlands' },
				{ _id: 'b2', type: 'description', text: 'Fixed prices, local drivers, and a car waiting when you land.' },
				{ _id: 'b3', type: 'list', lines: 'Meet and greet at arrivals\nFlight tracking included\nChild seats on request', icon: { value: 'fas fa-check', library: 'fa-solid' } },
				{ _id: 'b4', type: 'description', text: 'Book online in a minute.' },
			],
			hd_title_color: '#0a7a5a',
			ds_text_color: '#7a3b00',
		} );
		const doc = page( 'Content check', [ box( 'c1', { padding: { unit: 'px', top: '24', right: '24', bottom: '24', left: '24', isLinked: false } }, [ full ] ), box( 'c2', {}, [ widget( 'fresh', {} ) ] ) ] );
		created.push( doc.id );

		const look = ( target ) => target.evaluate( () => {
			const own = ( el ) => ( el ? [ ...el.children ].filter( ( k ) => ! k.classList.contains( 'refraction-element-overlay' ) ) : [] );
			const w = document.querySelector( '[data-id="cb"]' );
			const fresh = document.querySelector( '[data-id="fresh"]' );
			const by = ( s ) => w?.querySelector( s );
			return {
				tags: own( w ).map( ( k ) => k.tagName.toLowerCase() ).join( ',' ),
				allBlocks: own( w ).length > 0 && own( w ).every( ( k ) => k.classList.contains( 'rf-ctx-b' ) ),
				elements: w ? w.querySelectorAll( '*' ).length : 0,
				h2Color: by( 'h2.rf-ctx-heading' ) ? getComputedStyle( by( 'h2.rf-ctx-heading' ) ).color : '',
				pColor: by( 'p.rf-ctx-description' ) ? getComputedStyle( by( 'p.rf-ctx-description' ) ).color : '',
				gap: by( 'p.rf-ctx-description' ) ? Math.round( by( 'p.rf-ctx-description' ).getBoundingClientRect().top - by( 'h2' ).getBoundingClientRect().bottom ) : -1,
				items: w ? w.querySelectorAll( '.rf-ctx-list li .rf-ctx-list__icon :is(svg, i)' ).length : 0,
				fresh: fresh ? own( fresh ).map( ( k ) => k.tagName.toLowerCase() + '.' + k.className ).join( ',' ) : 'missing',
				freshText: fresh ? fresh.textContent.trim() : '',
				overflow: document.documentElement.scrollWidth - window.innerWidth,
			};
		} );

		// ------------------------------------------------------------ on the site, desktop and phone
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await p.goto( doc.url, { waitUntil: 'load', timeout: 120000 } );
		await p.waitForTimeout( 800 );
		const site = await look( p );
		check( 'site', 'elements are the widget\'s own children, one each, in order (h2, p, ul, p)', 'h2,p,ul,p' === site.tags && site.allBlocks, JSON.stringify( site ) );
		check( 'site', 'Heading and Paragraph colours (shared parts) apply; the gap between elements holds', 'rgb(10, 122, 90)' === site.h2Color && 'rgb(122, 59, 0)' === site.pColor && site.gap >= 10 && site.gap <= 18, JSON.stringify( site ) );
		check( 'site', 'Icon List: an icon on each of its three lines', 3 === site.items, site.items );
		check( 'site', 'four elements in under 22 elements in all', site.elements < 22, site.elements );
		check( 'site', 'an empty Content prints nothing on the site (not even its wrapper)', 'missing' === site.fresh || ( '' === site.fresh && '' === site.freshText ), JSON.stringify( site.fresh ) );
		await p.locator( '[data-id="c1"]' ).screenshot( { path: join( SHOTS, 'site-desktop.png' ) } );

		const phone = await browser.newContext( { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } );
		const m = await phone.newPage();
		m.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await m.goto( doc.url, { waitUntil: 'load', timeout: 120000 } );
		await m.waitForTimeout( 800 );
		const mob = await look( m );
		check( 'phone', 'at 390 px nothing is wider than the screen and every element shows', mob.overflow <= 0 && 'h2,p,ul,p' === mob.tags, JSON.stringify( mob ) );
		await m.screenshot( { path: join( SHOTS, 'site-phone.png' ), fullPage: true } );

		// ------------------------------------------------------------ in the editor
		const a = await ctx.newPage();
		a.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await a.goto( `${ BASE }/wp-login.php` );
		await a.fill( '#user_login', 'admin' );
		await a.fill( '#user_pass', 'admin' );
		await Promise.all( [ a.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), a.click( '#wp-submit' ) ] );
		await a.goto( `${ BASE }/wp-admin/post.php?post=${ doc.id }&action=refraction`, { timeout: 120000 } );
		await a.waitForFunction( () => window.refraction && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '.refraction-panel-category' ), null, { timeout: 120000 } );
		await a.waitForTimeout( 2500 );
		const frame = a.frames().find( ( f ) => f !== a.mainFrame() && f.url().includes( 'refraction-preview' ) ) || a.frames()[ 1 ];
		const ed = await look( frame );
		check( 'edit mode', 'the saved page shows the same elements and colours in Edit Mode', 'h2,p,ul,p' === ed.tags && 'rgb(10, 122, 90)' === ed.h2Color && 3 === ed.items, JSON.stringify( ed ) );
		check( 'edit mode', 'an empty Content shows a box saying what to do', /^div\.rf-cb-empty/.test( ed.fresh ) && /Add Content/.test( ed.freshText ), JSON.stringify( ed.fresh ) );

		await a.evaluate( () => $e.run( 'panel/editor/open', { model: refraction.getContainer( 'fresh' ).model, view: refraction.getContainer( 'fresh' ).view } ) );
		await a.waitForTimeout( 1000 );
		const bar = await a.evaluate( () => {
			const r = ( s ) => document.querySelector( s )?.getBoundingClientRect();
			const sel = document.querySelector( '.rf-cb-pick select' );
			return {
				pick: r( '.rf-cb-pick select' ), add: r( '.rf-cb-add button' ),
				addText: document.querySelector( '.rf-cb-add button' )?.textContent.trim(),
				options: sel ? [ ...sel.options ].map( ( o ) => o.textContent.trim() ).join( '|' ) : '',
				repeaterAdd: !! document.querySelector( '.rf-cb-blocks .refraction-repeater-add' )?.offsetParent,
			};
		} );
		check( 'panel', 'Select (Select, Heading, Paragraph, Icon List) and Add Content side by side, the select first', bar.pick && bar.add && Math.abs( bar.pick.top - bar.add.top ) < 6 && bar.pick.right <= bar.add.left + 1 && 'Add Content' === bar.addText && 'Select|Heading|Paragraph|Icon List' === bar.options, JSON.stringify( bar ) );
		check( 'panel', 'the list has no Add button of its own', ! bar.repeaterAdd );
		await a.locator( '.refraction-control-section_blocks, .rf-cb-pick' ).first().screenshot( { path: join( SHOTS, 'panel-picker.png' ) } ).catch( () => {} );

		const count = () => a.evaluate( () => refraction.getContainer( 'fresh' ).settings.get( 'blocks' ).length );
		const freshTags = () => frame.evaluate( () => [ ...document.querySelector( '[data-id="fresh"]' ).children ].filter( ( k ) => ! k.classList.contains( 'refraction-element-overlay' ) ).map( ( k ) => k.tagName.toLowerCase() ).join( ',' ) );
		const addKind = async ( kind ) => {
			await a.selectOption( '.rf-cb-pick select', kind );
			await a.waitForTimeout( 300 );
			await a.click( '.rf-cb-add button' );
			await a.waitForTimeout( 1800 );
		};

		await a.click( '.rf-cb-add button' );
		await a.waitForTimeout( 800 );
		check( 'panel', 'Add Content with nothing selected adds nothing', 0 === ( await count() ) );

		await addKind( 'heading' );
		check( 'edit mode', 'Heading + Add Content: the preview shows a heading at once', 'h2' === ( await freshTags() ) && 1 === ( await count() ), await freshTags() );
		await addKind( 'description' );
		await a.click( '.rf-cb-add button' );
		await a.waitForTimeout( 1800 );
		check( 'edit mode', 'Paragraph, then Add Content again: two paragraphs (the choice stays)', 'h2,p,p' === ( await freshTags() ), await freshTags() );
		await addKind( 'list' );
		const items = await frame.evaluate( () => document.querySelectorAll( '[data-id="fresh"] .rf-ctx-list li' ).length );
		check( 'edit mode', 'Icon List + Add Content: a list of three items at the end', 'h2,p,p,ul' === ( await freshTags() ) && 3 === items, JSON.stringify( { tags: await freshTags(), items } ) );
		const rows = await a.evaluate( () => [ ...document.querySelectorAll( '.rf-cb-blocks .refraction-repeater-row-item-title' ) ].map( ( t ) => t.textContent.replace( /\s+/g, ' ' ).trim() ) );
		check( 'panel', 'the rows name their element: Heading, Paragraph, Paragraph, Icon List', 4 === rows.length && /^Heading/.test( rows[ 0 ] ) && /^Paragraph/.test( rows[ 1 ] ) && /^Paragraph/.test( rows[ 2 ] ) && /^Icon List/.test( rows[ 3 ] ), JSON.stringify( rows ) );
		await a.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'fresh' ), settings: { ds_text_color: '#3355ff' } } ) );
		await a.waitForTimeout( 1200 );
		const pc = await frame.evaluate( () => getComputedStyle( document.querySelector( '[data-id="fresh"] p' ) ).color );
		check( 'edit mode', 'Style > Paragraph colour shows at once', 'rgb(51, 85, 255)' === pc, pc );
		await a.screenshot( { path: join( SHOTS, 'editor.png' ) } );
		await frame.locator( '[data-id="fresh"]' ).screenshot( { path: join( SHOTS, 'editor-fresh.png' ) } );

		await a.locator( '.refraction-panel-navigation-tab:has-text("Style")' ).first().click();
		await a.waitForTimeout( 700 );
		const sections = await a.evaluate( () => [ ...document.querySelectorAll( '.refraction-control-type-section' ) ].filter( ( s ) => s.offsetParent ).map( ( s ) => s.textContent.trim() ) );
		check( 'panel', 'Style: Heading, Paragraph and Icon List (no Sub Heading or Text Editor)', [ 'Heading', 'Paragraph', 'Icon List' ].every( ( n ) => sections.some( ( s ) => s.startsWith( n ) ) ) && ! sections.some( ( s ) => /^(Sub Heading|Text Editor)/.test( s ) ), JSON.stringify( sections ) );

		check( 'errors', 'no script errors', 0 === errors.length, errors.join( ' | ' ) );
		const php = logTail( logStart ).split( '\n' ).filter( ( l ) => /PHP (Fatal|Warning|Parse)/.test( l ) );
		check( 'errors', 'no PHP warnings or errors', 0 === php.length, php.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
		created.forEach( ( id ) => wp( [ 'post', 'delete', id, '--force' ], { allowFail: true } ) );
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e ); process.exit( 1 );
} );

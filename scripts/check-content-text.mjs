#!/usr/bin/env node
/**
 * Content Text widget (0.186.0-ui.3, SQLite test site, Chromium).
 * - A new widget starts with a Heading and a Paragraph, printed straight into the widget (no wrapper per block).
 * - Add Content (0.192.0; "Add element" before) asks which element to add (Heading, Sub Heading, Paragraph, Text
 *   Editor, Icon List) and the preview shows it at once (Edit Mode).
 * - The Heading / Sub Heading / Paragraph / Text Editor styles are the core widgets' (shared parts): a colour set
 *   there colours that block only, in Edit Mode and on the site.
 * - On a saved page: every block, fewer elements than separate widgets, phone width with nothing wider than the screen.
 *
 * Usage: node scripts/check-content-text.mjs [--site /tmp/rf-ct-site] [--port 8953] [--shots /tmp/content-text-shots]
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
const SHOTS = arg( 'shots', '/tmp/content-text-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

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
const box = ( id, settings, elements, isInner = false ) => ( { id, elType: 'container', settings: { content_width: 'full', ...settings }, elements, isInner } );

const widget = ( id, settings ) => ( { id, elType: 'widget', widgetType: 'content-text', settings, elements: [] } );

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
	const created = [];

	try {
		const full = widget( 'ct', {
			blocks: [
				{ _id: 'b1', type: 'heading', title: 'Airport transfers across the Highlands' },
				{ _id: 'b2', type: 'subheading', title: 'Booked in a minute' },
				{ _id: 'b3', type: 'description', text: 'Fixed prices, local drivers, and a car waiting when you land.' },
				{ _id: 'b4', type: 'list', lines: 'Meet and greet at arrivals\nFlight tracking included\nChild seats on request', icon: { value: 'fas fa-check', library: 'fa-solid' } },
				{ _id: 'b5', type: 'text', editor: '<p>Longer text with <strong>bold words</strong> and a <a href="#">link</a>.</p>', space_above: { unit: 'px', size: 40 } },
			],
			hd_title_color: '#0a7a5a',
			ds_text_color: '#7a3b00',
			list_icon_color: '#c2185b',
		} );
		const doc = page( 'Content Text check', [ box( 'c1', { padding: { unit: 'px', top: '24', right: '24', bottom: '24', left: '24', isLinked: false } }, [ full ] ), box( 'c2', {}, [ widget( 'fresh', {} ) ] ) ] );
		created.push( doc.id );

		// ------------------------------------------------------------ on the site, desktop and phone
		const look = ( target ) => target.evaluate( () => {
			const w = document.querySelector( '[data-id="ct"]' );
			// The editor adds its own overlay to every element: not one of the widget's.
			const own = ( el ) => ( el ? [ ...el.children ].filter( ( k ) => ! k.classList.contains( 'refraction-element-overlay' ) ) : [] );
			const kids = own( w );
			const by = ( s ) => w?.querySelector( s );
			const fresh = document.querySelector( '[data-id="fresh"]' );
			const text = by( '.rf-ctx-text' );
			const prev = text?.previousElementSibling;
			return {
				tags: kids.map( ( k ) => k.tagName.toLowerCase() ).join( ',' ),
				allBlocks: kids.length > 0 && kids.every( ( k ) => k.classList.contains( 'rf-ctx-b' ) ),
				elements: w ? w.querySelectorAll( '*' ).length : 0,
				h2: by( 'h2.rf-ctx-heading' )?.textContent.trim(),
				h2Color: by( 'h2.rf-ctx-heading' ) ? getComputedStyle( by( 'h2.rf-ctx-heading' ) ).color : '',
				subColor: by( '.rf-ctx-subheading' ) ? getComputedStyle( by( '.rf-ctx-subheading' ) ).color : '',
				subTag: by( '.rf-ctx-subheading' )?.tagName.toLowerCase(),
				pColor: by( 'p.rf-ctx-description' ) ? getComputedStyle( by( 'p.rf-ctx-description' ) ).color : '',
				items: w ? w.querySelectorAll( '.rf-ctx-list li' ).length : 0,
				icons: w ? w.querySelectorAll( '.rf-ctx-list li .refraction-icon-list-icon :is(svg, i)' ).length : 0,
				// 0.192.0: the core Icon List's markup; an icon's colour is the svg's fill (or the i's colour).
				iconColor: by( '.refraction-icon-list-icon :is(svg, i)' ) ? getComputedStyle( by( '.refraction-icon-list-icon :is(svg, i)' ) )[ 'svg' === by( '.refraction-icon-list-icon :is(svg, i)' ).tagName.toLowerCase() ? 'fill' : 'color' ] : '',
				above: text && prev ? Math.round( text.getBoundingClientRect().top - prev.getBoundingClientRect().bottom ) : -1,
				freshTags: fresh ? own( fresh ).map( ( k ) => k.tagName.toLowerCase() + '.' + [ ...k.classList ].filter( ( c ) => c.startsWith( 'rf-ctx-' ) && 'rf-ctx-b' !== c ).join( '.' ) ).join( ',' ) : '',
				overflow: document.documentElement.scrollWidth - window.innerWidth,
			};
		} );
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await p.goto( doc.url, { waitUntil: 'load', timeout: 120000 } );
		await p.waitForTimeout( 800 );
		const site = await look( p );
		check( 'site', 'blocks are the widget\'s own children, one element each, in order (h2, h4, p, ul, div)', 'h2,h4,p,ul,div' === site.tags && site.allBlocks, JSON.stringify( site ) );
		check( 'site', 'a new widget starts with a Heading and a Paragraph', 'h2.rf-ctx-heading,p.rf-ctx-description' === site.freshTags, site.freshTags );
		check( 'site', 'Heading colour (shared Heading part) on the heading only, not the sub heading', 'rgb(10, 122, 90)' === site.h2Color && 'rgb(10, 122, 90)' !== site.subColor, JSON.stringify( site ) );
		check( 'site', 'Paragraph colour (shared Text Editor part) on the paragraph', 'rgb(122, 59, 0)' === site.pColor, site.pColor );
		check( 'site', 'Icon List: one item per line, each with the icon in its colour', 3 === site.items && 3 === site.icons && 'rgb(194, 24, 91)' === site.iconColor, JSON.stringify( site ) );
		check( 'site', 'a block\'s own Space above (40 px) replaces the gap', site.above >= 38 && site.above <= 42, site.above );
		check( 'site', 'five blocks in under 25 elements in all (separate widgets would need 15 wrappers alone)', site.elements < 25, site.elements );
		await p.locator( '[data-id="c1"]' ).screenshot( { path: join( SHOTS, 'site-desktop.png' ) } );

		const phone = await browser.newContext( { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } );
		const m = await phone.newPage();
		m.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await m.goto( doc.url, { waitUntil: 'load', timeout: 120000 } );
		await m.waitForTimeout( 800 );
		const mob = await look( m );
		check( 'phone', 'at 390 px nothing is wider than the screen and every block shows', mob.overflow <= 0 && 'h2,h4,p,ul,div' === mob.tags, JSON.stringify( mob ) );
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
		check( 'edit mode', 'the saved page shows the same blocks and colours in Edit Mode', 'h2,h4,p,ul,div' === ed.tags && 'rgb(10, 122, 90)' === ed.h2Color && 3 === ed.icons, JSON.stringify( ed ) );

		await a.evaluate( () => $e.run( 'panel/editor/open', { model: refraction.getContainer( 'fresh' ).model, view: refraction.getContainer( 'fresh' ).view } ) );
		await a.waitForTimeout( 1000 );
		const rows = await a.evaluate( () => [ ...document.querySelectorAll( '.refraction-control-blocks .refraction-repeater-row-item-title' ) ].map( ( t ) => t.textContent.replace( /\s+/g, ' ' ).trim() ) );
		check( 'panel', 'the rows name their element and words ("Heading Add your heading here")', 2 === rows.length && /^Heading\b/.test( rows[ 0 ] ) && /^Paragraph\b/.test( rows[ 1 ] ), JSON.stringify( rows ) );
		const addLabel = ( await a.locator( '.refraction-control-blocks .refraction-repeater-add' ).textContent() ).trim();
		check( 'panel', 'the repeater button says "Add Content"', /Add Content/.test( addLabel ), addLabel );
		await a.locator( '.refraction-control-blocks .refraction-repeater-add' ).click();
		await a.waitForTimeout( 300 );
		const choices = await a.evaluate( () => [ ...document.querySelectorAll( '.rf-ctx-add__item' ) ].map( ( b ) => b.textContent.trim() ) );
		check( 'panel', 'Add Content offers Heading, Sub Heading, Paragraph, Text Editor, Icon List, Image and Icon (no row added yet)', 'Heading|Sub Heading|Paragraph|Text Editor|Icon List|Image|Icon' === choices.join( '|' ) && 2 === ( await a.locator( '.refraction-control-blocks .refraction-repeater-fields-wrapper > .refraction-repeater-fields' ).count() ), JSON.stringify( choices ) );
		await a.locator( '.refraction-control-blocks' ).screenshot( { path: join( SHOTS, 'panel-add.png' ) } );
		await a.locator( '.rf-ctx-add__item[data-type="list"]' ).click();
		await a.waitForTimeout( 2500 );
		const afterList = await frame.evaluate( () => { const f = document.querySelector( '[data-id="fresh"]' ); return { tags: [ ...f.children ].filter( ( k ) => ! k.classList.contains( 'refraction-element-overlay' ) ).map( ( k ) => k.tagName.toLowerCase() ).join( ',' ), items: f.querySelectorAll( '.rf-ctx-list li' ).length }; } );
		const lastType = await a.evaluate( () => { const r = refraction.getContainer( 'fresh' ).settings.get( 'blocks' ); return r.at( r.length - 1 ).get( 'type' ); } );
		check( 'edit mode', 'choosing Icon List adds an Icon List row (one item, 0.192.0) and the preview shows it at once', 'list' === lastType && 'h2,p,ul' === afterList.tags && 1 === afterList.items, JSON.stringify( { lastType, afterList } ) );
		await a.locator( '.refraction-control-blocks .refraction-repeater-add' ).click();
		await a.waitForTimeout( 300 );
		await a.keyboard.press( 'Escape' );
		await a.waitForTimeout( 200 );
		check( 'panel', 'Escape closes the menu without adding a row', 0 === ( await a.locator( '.rf-ctx-add' ).count() ) && 3 === ( await a.evaluate( () => refraction.getContainer( 'fresh' ).settings.get( 'blocks' ).length ) ) );

		// A Sub Heading colour set in Edit Mode shows at once, on the sub heading only.
		await a.locator( '.refraction-control-blocks .refraction-repeater-add' ).click();
		await a.locator( '.rf-ctx-add__item[data-type="subheading"]' ).click();
		await a.waitForTimeout( 2000 );
		await a.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'fresh' ), settings: { sh_title_color: '#3355ff' } } ) );
		await a.waitForTimeout( 1200 );
		const sub = await frame.evaluate( () => { const f = document.querySelector( '[data-id="fresh"]' ); const s = f.querySelector( '.rf-ctx-subheading' ); const h = f.querySelector( '.rf-ctx-heading' ); return { sub: s ? getComputedStyle( s ).color : '', head: h ? getComputedStyle( h ).color : '' }; } );
		check( 'edit mode', 'Style > Sub Heading colour shows at once, on the sub heading and not the heading', 'rgb(51, 85, 255)' === sub.sub && 'rgb(51, 85, 255)' !== sub.head, JSON.stringify( sub ) );
		await frame.locator( '[data-id="fresh"]' ).screenshot( { path: join( SHOTS, 'editor-fresh.png' ) } );

		// The Style tab: Heading, Sub Heading, Paragraph, Text Editor, Icon List.
		await a.locator( '.refraction-panel-navigation-tab:has-text("Style")' ).first().click();
		await a.waitForTimeout( 700 );
		const sections = await a.evaluate( () => [ ...document.querySelectorAll( '.refraction-control-type-section' ) ].filter( ( s ) => s.offsetParent ).map( ( s ) => s.textContent.trim() ) );
		check( 'panel', 'Style: Heading, Sub Heading, Paragraph, Text Editor, Icon List sections', [ 'Heading', 'Sub Heading', 'Paragraph', 'Text Editor', 'Icon List' ].every( ( n ) => sections.some( ( s ) => s.startsWith( n ) ) ), JSON.stringify( sections ) );
		await a.screenshot( { path: join( SHOTS, 'panel-style.png' ), clip: { x: 0, y: 0, width: 1280, height: 900 } } );

		check( 'errors', 'no script errors', 0 === errors.length, errors.join( ' | ' ) );
		const php = logTail( logStart ).split( '\n' ).filter( ( l ) => /PHP (Fatal|Warning|Parse)/.test( l ) );
		check( 'errors', 'no PHP warnings or errors', 0 === php.length, php.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
		created.forEach( ( id ) => wp( [ 'post', 'delete', id, '--force' ], { allowFail: true } ) );
		if ( server ) { server.kill(); }
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => { console.error( e ); process.exit( 1 ); } );

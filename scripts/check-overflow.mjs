#!/usr/bin/env node
/**
 * Overflow (0.181.0), SQLite test site, Chromium.
 * - Page Settings > Overflow: Hidden unless something else is chosen (0.236.0), also for a page saved before it was so:
 *   a too-wide element does not scroll the page sideways (desktop and phone), and sticky still works. Not set leaves
 *   it to the theme; chosen in Edit Mode it applies to the preview at once.
 * - Dynamic Container > Layout > Overflow: Default cuts a badge sticking out above an item in the scrolling row;
 *   Visible shows it (the items do not move); Hidden cuts it in the grid too; changed in Edit Mode it shows at once.
 *
 * Usage: node scripts/check-overflow.mjs [--site /tmp/rf-ov-site] [--port 8967] [--shots /tmp/overflow-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-ov-site' );
const PORT = arg( 'port', '8967' );
const SHOTS = arg( 'shots', '/tmp/overflow-shots' );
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

function page( title, elements ) {
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
	return { id, url: `${ BASE }/?page_id=${ id }` };
}

function pageSettings( id, settings ) {
	wp( [ 'post', 'meta', 'update', id, '_refraction_page_settings', JSON.stringify( settings ), '--format=json' ] );
}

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
	let n = 0;
	const id = ( p ) => `${ p }${ String( ++n ).padStart( 7 - p.length, '0' ) }`;

	try {
		const wide = () => [ { id: id( 'ovw' ), elType: 'container', settings: { flex_wrap: 'nowrap' }, elements: [
			{ id: id( 'ovh' ), elType: 'widget', widgetType: 'html', settings: { html: '<div style="width:2200px;height:40px;background:#e5e7eb">Too wide</div>' }, elements: [] },
		] }, { id: id( 'ovs' ), elType: 'container', settings: { min_height: { unit: 'px', size: 1600 } }, elements: [
			{ id: 'ovstick', elType: 'widget', widgetType: 'heading', settings: { title: 'Sticky', rf_sticky: 'top', rf_sticky_on: [ 'desktop', 'tablet', 'mobile' ] }, elements: [] },
		] } ];
		const plain = page( 'Overflow default', wide() );
		pageSettings( plain.id, { rf_page_overflow_x: '' } );
		const hidden = page( 'Overflow never chosen', wide() );

		const item = ( k, badge ) => ( { id: id( 'ovi' ), elType: 'container', isInner: true, settings: { content_width: 'full', min_height: { unit: 'px', size: 160 }, padding: { unit: 'px', top: '20', right: '20', bottom: '20', left: '20', isLinked: true }, border_border: 'solid', border_width: { unit: 'px', top: '1', right: '1', bottom: '1', left: '1', isLinked: true }, border_color: '#D5D8DC' }, elements: [
			badge ? { id: 'ovbadge', elType: 'widget', widgetType: 'heading', settings: { title: 'Monday', _position: 'absolute', _offset_x: { unit: 'px', size: 20 }, _offset_y: { unit: 'px', size: -22 }, _background_background: 'classic', _background_color: '#29ABE1' }, elements: [] } : { id: id( 'ovt' ), elType: 'widget', widgetType: 'text-editor', settings: { editor: `<p>Item ${ k }</p>` }, elements: [] },
		] } );
		const dc = ( settings ) => [ { id: id( 'ovb' ), elType: 'container', settings: { padding: { unit: 'px', top: '80', right: '30', bottom: '80', left: '30', isLinked: false } }, elements: [
			{ id: 'ovdc', elType: 'widget', widgetType: 'refraction-dynamic-container', settings: { items: [ { _id: 'a1', item_title: 'One' }, { _id: 'a2', item_title: 'Two' }, { _id: 'a3', item_title: 'Three' } ], layout: 'scroll', layout_mobile: 'scroll', show: 2.2, ...settings }, elements: [ item( 1, true ), item( 2 ), item( 3 ) ] },
		] } ];
		const dcDefault = page( 'DC overflow default', dc( {} ) );
		const dcVisible = page( 'DC overflow visible', dc( { list_overflow: 'visible' } ) );
		const dcHidden = page( 'DC overflow hidden', dc( { list_overflow: 'hidden', layout: 'grid', layout_mobile: 'grid' } ) );

		const sideways = ( pg ) => pg.evaluate( () => document.documentElement.scrollWidth - document.documentElement.clientWidth );
		// The badge shows where its top part is the element found at that point (not cut away).
		const badge = ( pg ) => pg.evaluate( () => {
			const b = document.querySelector( '.refraction-element-ovbadge' );
			const r = b.getBoundingClientRect();
			const list = document.querySelector( '.rf-dc' ).getBoundingClientRect();
			const at = document.elementFromPoint( r.left + 10, r.top + 3 );
			return { shown: !! at && b.contains( at ), above: Math.round( list.top - r.top ), itemTop: Math.round( document.querySelector( '.rf-dc > .e-con' ).getBoundingClientRect().top + window.scrollY ) };
		} );

		for ( const [ label, vp ] of [ [ 'desktop', { width: 1280, height: 900 } ], [ 'phone', { width: 390, height: 844, isMobile: true, hasTouch: true } ] ] ) {
			const ctx = await browser.newContext( vp.isMobile ? { viewport: { width: vp.width, height: vp.height }, isMobile: true, hasTouch: true } : { viewport: vp } );
			const p = await ctx.newPage();
			p.on( 'pageerror', ( e ) => errors.push( `${ label }: ${ e.message }` ) );
			await p.goto( plain.url, { waitUntil: 'load' } );
			const before = await sideways( p );
			await p.goto( hidden.url, { waitUntil: 'load' } );
			const after = await sideways( p );
			await p.evaluate( () => window.scrollTo( 0, 700 ) );
			await sleep( 400 );
			const stickTop = await p.evaluate( () => Math.round( document.querySelector( '.refraction-element-ovstick' ).getBoundingClientRect().top ) );
			check( `page ${ label }`, 'Not set: a too-wide element scrolls the page sideways; never chosen: Hidden, it does not', before > 100 && after <= 0, JSON.stringify( { before, after } ) );
			check( `page ${ label }`, 'with Hidden, a sticky element still sticks', stickTop >= -1 && stickTop < 60, stickTop );
			if ( 'desktop' === label ) {
				await p.evaluate( () => window.scrollTo( 0, 0 ) );
				await p.screenshot( { path: join( SHOTS, 'page-hidden.png' ) } );
			}

			await p.goto( dcDefault.url, { waitUntil: 'load' } );
			await sleep( 500 );
			const cut = await badge( p );
			await p.goto( dcVisible.url, { waitUntil: 'load' } );
			await sleep( 500 );
			const vis = await badge( p );
			await p.locator( '.rf-dc' ).screenshot( { path: join( SHOTS, `dc-visible-${ label }.png` ) } );
			await p.goto( dcHidden.url, { waitUntil: 'load' } );
			await sleep( 500 );
			const hid = await badge( p );
			check( `dynamic ${ label }`, 'Default: the badge above the first item is cut by the scrolling row', ! cut.shown && cut.above > 0, JSON.stringify( cut ) );
			check( `dynamic ${ label }`, 'Visible: the badge shows, and the items stay where they were', vis.shown && Math.abs( vis.itemTop - cut.itemTop ) <= 1, JSON.stringify( { vis, cut } ) );
			check( `dynamic ${ label }`, 'Hidden: the badge is cut in the grid too', ! hid.shown, JSON.stringify( hid ) );
			check( `dynamic ${ label }`, 'nothing wider than the screen', ( await sideways( p ) ) <= 0 );
			await ctx.close();
		}

		// ---------------------------------------------------------------- Edit Mode
		const ed = await ( await browser.newContext( { viewport: { width: 1500, height: 1000 } } ) ).newPage();
		ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'editor: ' + e.message ) );
		await ed.goto( `${ BASE }/wp-login.php` );
		await ed.fill( '#user_login', 'admin' );
		await ed.fill( '#user_pass', 'admin' );
		await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
		const open = async ( pid ) => {
			await ed.goto( `${ BASE }/wp-admin/post.php?post=${ pid }&action=refraction`, { timeout: 120000 } );
			await ed.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0 && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
			await sleep( 2500 );
			return ed.frame( { name: 'refraction-preview-iframe' } ) || ed.frames().find( ( fr ) => fr.url().includes( 'refraction-preview' ) );
		};
		let fr = await open( plain.id );
		const edBefore = await sideways( fr );
		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.documents.getCurrent().container, settings: { rf_page_overflow_x: 'hidden' } } ) );
		await sleep( 1000 );
		const edAfter = await sideways( fr );
		check( 'edit mode', 'Page Settings > Overflow: Hidden applies to the preview at once', edBefore > 100 && edAfter <= 0, JSON.stringify( { edBefore, edAfter } ) );
		await ed.evaluate( () => $e.route( 'panel/page-settings/settings' ) );
		await sleep( 1200 );
		const pageCtl = await ed.evaluate( () => !! document.querySelector( '.refraction-control-rf_page_overflow_x' ) );
		check( 'edit mode', 'the Overflow setting is in Page Settings', pageCtl );
		await ed.screenshot( { path: join( SHOTS, 'editor-page-settings.png' ) } );

		fr = await open( dcVisible.id );
		const edVis = await badge( fr );
		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'ovdc' ), settings: { list_overflow: '' } } ) );
		await sleep( 1000 );
		const edCut = await badge( fr );
		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'ovdc' ), settings: { list_overflow: 'visible' } } ) );
		await sleep( 1000 );
		const edBack = await badge( fr );
		check( 'edit mode', 'Dynamic Container Overflow: Visible shows the badge in the preview, Default cuts it, at once', edVis.shown && ! edCut.shown && edBack.shown, JSON.stringify( { edVis, edCut, edBack } ) );
		await ed.evaluate( () => {
			const c = refraction.getContainer( 'ovdc' );
			$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
		} );
		await sleep( 1000 );
		await ed.locator( '.refraction-control-section_layout' ).click();
		await sleep( 600 );
		await ed.locator( '.refraction-control-list_overflow' ).scrollIntoViewIfNeeded();
		await ed.screenshot( { path: join( SHOTS, 'editor-dc.png' ) } );

		check( 'site', 'no JavaScript errors', ! errors.length, errors.slice( 0, 4 ).join( ' | ' ) );
		const php = logTail( logStart ).split( '\n' ).filter( ( l ) => /PHP (Fatal|Warning|Parse|Deprecated)/.test( l ) );
		check( 'site', 'no PHP errors', ! php.length, php.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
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

#!/usr/bin/env node
/**
 * Business Details (0.177.0), SQLite test site, Chromium:
 * - Site Settings has a Business Details tab with the business fields;
 * - a Heading showing Business Detail (phone) and a Button linking with Business Link (phone) show the kit's
 *   values on the site and in Edit Mode; the address keeps its lines; the WhatsApp and email links are right;
 * - while a detail is empty the tag's fallback shows; a new number in Site Settings reaches the page;
 * - phone width: nothing wider than the screen.
 *
 * Usage: node scripts/check-business-details.mjs [--site /tmp/rf-biz-site] [--port 8940] [--shots /tmp/business-details-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-biz-site' );
const PORT = arg( 'port', '8940' );
const SHOTS = arg( 'shots', '/tmp/business-details-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 700 ) }` }` );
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

function wp( args ) {
	try {
		return execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } );
	} catch ( e ) {
		throw new Error( `wp ${ args.join( ' ' ).slice( 0, 120 ) } failed: ${ String( e.stderr || e.message ).slice( 0, 600 ) }` );
	}
}
const php = ( code ) => wp( [ 'eval', code ] ).trim().split( '\n' ).pop();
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
const tag = ( name, settings ) => `[refraction-tag id="${ Math.random().toString( 16 ).slice( 2, 9 ) }" name="${ name }" settings="${ encodeURIComponent( JSON.stringify( settings ) ) }"]`;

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
	const watch = ( p ) => p.on( 'pageerror', ( e ) => ! /^Transition was (skipped|aborted)/.test( e.message ) && errors.push( `${ e.message } @ ${ p.url() }` ) );

	try {
		const kit = php( 'echo Refraction\\Plugin::$instance->kits_manager->get_active_id();' );
		const setKit = ( extra ) => {
			const file = join( SITE, 'kit-biz.php' );
			writeFileSync( file, `<?php $s = get_post_meta( ${ kit }, '_refraction_page_settings', true ); $s = is_array( $s ) ? $s : []; ${ extra } update_post_meta( ${ kit }, '_refraction_page_settings', $s ); Refraction\\Plugin::$instance->files_manager->clear_cache();` );
			wp( [ 'eval-file', file ] );
		};
		setKit( `$s['business_phone'] = '020 7946 0321'; $s['business_whatsapp'] = '+44 7700 900321'; $s['business_email'] = 'hello@example.co.uk'; $s['business_address'] = "1 Example Road\\nLondon"; $s['business_area'] = '';` );

		const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', '--post_title=Business', '--porcelain' ] ).trim().split( '\n' ).pop();
		const data = [ { id: 'c001', elType: 'container', isInner: false, settings: {}, elements: [
			{ id: 'h001', elType: 'widget', widgetType: 'heading', settings: { title: 'x', __dynamic__: { title: tag( 'business-detail', { detail: 'phone' } ) } }, elements: [] },
			{ id: 'h002', elType: 'widget', widgetType: 'heading', settings: { title: 'x', __dynamic__: { title: tag( 'business-detail', { detail: 'address' } ) } }, elements: [] },
			{ id: 'h003', elType: 'widget', widgetType: 'heading', settings: { title: 'x', __dynamic__: { title: tag( 'business-detail', { detail: 'area', fallback: 'Across the city' } ) } }, elements: [] },
			{ id: 'b001', elType: 'widget', widgetType: 'button', settings: { text: 'Call us', __dynamic__: { link: tag( 'business-link', { detail: 'phone' } ) } }, elements: [] },
			{ id: 'b002', elType: 'widget', widgetType: 'button', settings: { text: 'WhatsApp', __dynamic__: { link: tag( 'business-link', { detail: 'whatsapp' } ) } }, elements: [] },
			{ id: 'b003', elType: 'widget', widgetType: 'button', settings: { text: 'Email', __dynamic__: { link: tag( 'business-link', { detail: 'email' } ) } }, elements: [] },
		] } ];
		for ( const [ k, v ] of [ [ '_refraction_edit_mode', 'builder' ], [ '_refraction_template_type', 'wp-page' ], [ '_refraction_data', JSON.stringify( data ) ] ] ) {
			wp( [ 'post', 'meta', 'update', id, k, v ] );
		}

		const read = ( root ) => root.evaluate( () => {
			const t = ( sel ) => document.querySelector( sel )?.innerText.trim() ?? null;
			const h = ( sel ) => document.querySelector( sel )?.getAttribute( 'href' ) ?? null;
			return {
				phone: t( '[data-id="h001"] .refraction-heading-title' ),
				address: document.querySelector( '[data-id="h002"] .refraction-heading-title' )?.innerHTML ?? null,
				area: t( '[data-id="h003"] .refraction-heading-title' ),
				call: h( '[data-id="b001"] a' ),
				whatsapp: h( '[data-id="b002"] a' ),
				email: h( '[data-id="b003"] a' ),
			};
		} );

		const site = async ( w = 1200 ) => {
			const p = await ( await browser.newContext( { viewport: { width: w, height: 900 } } ) ).newPage();
			watch( p );
			await p.goto( `${ BASE }/?page_id=${ id }` );
			const out = await read( p );
			out.overflow = await p.evaluate( () => document.documentElement.scrollWidth - document.documentElement.clientWidth );
			await p.screenshot( { path: join( SHOTS, `site-${ w }.png` ), fullPage: true } );
			await p.context().close();
			return out;
		};

		const s1 = await site();
		check( 'site', 'Business Detail shows the phone from Site Settings', '020 7946 0321' === s1.phone, JSON.stringify( s1 ) );
		check( 'site', 'the address keeps its lines', /1 Example Road<br\s*\/?>\s*London/.test( s1.address || '' ), s1.address );
		check( 'site', 'an empty detail shows the tag\'s fallback', 'Across the city' === s1.area, s1.area );
		check( 'site', 'Business Link: call, WhatsApp and email links', 'tel:02079460321' === s1.call && 'https://wa.me/447700900321' === s1.whatsapp && 'mailto:hello@example.co.uk' === s1.email, JSON.stringify( s1 ) );

		setKit( "$s['business_phone'] = '+44 20 7946 0999'; $s['business_area'] = 'Greater London';" );
		const s2 = await site();
		check( 'site', 'a new number in Site Settings reaches the page', '+44 20 7946 0999' === s2.phone && 'tel:+442079460999' === s2.call, JSON.stringify( s2 ) );
		check( 'site', 'a filled detail replaces the fallback', 'Greater London' === s2.area, s2.area );
		const phone = await site( 375 );
		check( 'phone', 'nothing wider than a 375 px screen', 0 === phone.overflow, String( phone.overflow ) );

		// ------------------------------------------------------------ Edit Mode
		const ctx = await browser.newContext( { viewport: { width: 1400, height: 900 } } );
		const p = await ctx.newPage();
		watch( p );
		await p.goto( `${ BASE }/wp-login.php` );
		await p.fill( '#user_login', 'admin' );
		await p.fill( '#user_pass', 'admin' );
		await Promise.all( [ p.waitForURL( /wp-admin/, { timeout: 120000 } ), p.click( '#wp-submit' ) ] );
		await p.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction` );
		await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 120000 } );
		await sleep( 2500 );
		const frame = p.frameLocator( '#refraction-preview-iframe' ).locator( 'body' );
		const ed = await read( frame );
		check( 'editor', 'Edit Mode shows the same details and links', '+44 20 7946 0999' === ed.phone && 'Greater London' === ed.area && 'tel:+442079460999' === ed.call, JSON.stringify( ed ) );

		await p.evaluate( () => $e.run( 'panel/global/open' ) );
		await p.waitForFunction( () => Object.keys( $e.components.get( 'panel/global' )?.getTabs?.() || {} ).includes( 'settings-business-details' ), null, { timeout: 60000 } );
		const menu = await p.evaluate( () => [ ...document.querySelectorAll( '#refraction-panel .refraction-panel-menu-item-title' ) ].map( ( e ) => e.innerText.trim() ) );
		check( 'settings', 'the Site Settings menu lists Business Details', menu.includes( 'Business Details' ), JSON.stringify( menu ) );
		await p.evaluate( () => $e.route( 'panel/global/settings-business-details' ) );
		await sleep( 2000 );
		const panel = await p.evaluate( () => ( {
			title: document.querySelector( '#refraction-panel .refraction-panel-heading-title' )?.innerText.trim(),
			fields: [ ...document.querySelectorAll( '#refraction-panel .refraction-control' ) ].map( ( c ) => [ ...c.classList ].find( ( x ) => x.startsWith( 'refraction-control-business_' ) ) ).filter( Boolean ),
			phone: document.querySelector( '.refraction-control-business_phone input' )?.value,
		} ) );
		check( 'settings', 'Site Settings > Business Details lists the business fields with their values', /Business Details/.test( panel.title || '' ) && panel.fields.length >= 9 && '+44 20 7946 0999' === panel.phone, JSON.stringify( panel ) );
		await p.screenshot( { path: join( SHOTS, 'site-settings-business-details.png' ) } );
		await ctx.close();

		check( 'console', 'no JavaScript errors', 0 === errors.length, errors.slice( 0, 5 ).join( ' | ' ) );
		const phpLog = logTail( logStart ).trim();
		check( 'php', 'nothing in the PHP error log', '' === phpLog, phpLog.slice( 0, 700 ) );
		wp( [ 'post', 'delete', id, '--force' ] );
	} catch ( err ) {
		check( 'script', err.message.split( '\n' )[ 0 ], false );
		console.error( err );
	} finally {
		await browser.close();
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall business details checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

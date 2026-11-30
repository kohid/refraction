#!/usr/bin/env node
/**
 * Hover Motion (0.151.0), SQLite test site, Chromium: Advanced > Hover animation, played with animejs.
 * - the script loads only on pages that use it;
 * - Lift on a Button widget moves its button up while the pointer stays, and back after;
 * - Pop on an Icon List (Auto) grows each icon, one after another;
 * - Wobble on an Image (its picture) turns it and ends at rest;
 * - Pulse on a container (the whole element) keeps going while the pointer stays, and stops after;
 * - Tilt follows the pointer;
 * - a tap plays it on a touch screen; nothing plays with reduced motion;
 * - Edit Mode: hovering in the preview plays it, and a newly chosen animation plays once at once.
 *
 * Usage: node scripts/check-hover-motion.mjs [--site /tmp/rf-hm-site] [--port 8965] [--shots /tmp/hover-motion-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-hm-site' );
const PORT = arg( 'port', '8965' );
const SHOTS = arg( 'shots', '/tmp/hover-motion-shots' );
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

/** translateY, scale and rotation (degrees) of an element's computed transform. */
const motion = ( locator ) => locator.evaluate( ( n ) => {
	const t = getComputedStyle( n ).transform;
	if ( ! t || 'none' === t ) {
		return { y: 0, scale: 1, rot: 0, raw: t };
	}
	const m = new DOMMatrixReadOnly( t );
	return { y: Math.round( m.m42 * 10 ) / 10, scale: Math.round( Math.hypot( m.m11, m.m12 ) * 1000 ) / 1000, rot: Math.round( Math.atan2( m.m12, m.m11 ) * 1800 / Math.PI ) / 10, rx: Math.round( Math.asin( Math.max( -1, Math.min( 1, m.m23 ) ) ) * 1800 / Math.PI ) / 10, raw: t };
} );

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

	try {
		// Centred, so in the editor nothing sits under the panel.
		const box = ( id, settings, elements ) => ( { id, elType: 'container', settings: { flex_align_items: 'center', padding: { unit: 'px', top: '30', right: '30', bottom: '30', left: '30', isLinked: true }, ...settings }, elements } );
		const w = ( id, widgetType, settings ) => ( { id, elType: 'widget', widgetType, settings, elements: [] } );
		const demo = page( 'Hover motion', [
			box( 'hmb0001', {}, [ w( 'hmbtn01', 'button', { text: 'Book a tour', rf_hover_fx: 'lift' } ) ] ),
			box( 'hmb0002', {}, [ w( 'hmlst01', 'icon-list', { rf_hover_fx: 'pop', rf_hover_stagger: 120, rf_hover_duration: 600, icon_list: [ 1, 2, 3 ].map( ( n ) => ( { _id: 'hmi' + n, text: 'Item ' + n, selected_icon: { value: 'fas fa-check', library: 'fa-solid' } } ) ) } ) ] ),
			box( 'hmb0003', {}, [ w( 'hmimg01', 'image', { rf_hover_fx: 'wobble', rf_hover_target: 'image', rf_hover_duration: 600 } ) ] ),
			box( 'hmcard1', { rf_hover_fx: 'pulse', rf_hover_target: 'self', rf_hover_duration: 600, background_background: 'classic', background_color: '#F6F3EE', min_height: { unit: 'px', size: 160 } }, [ w( 'hmhd001', 'heading', { title: 'A card that pulses' } ) ] ),
			box( 'hmb0005', {}, [ w( 'hmtlt01', 'heading', { title: 'Tilt me', rf_hover_fx: 'tilt', rf_hover_target: 'self', rf_hover_strength: { unit: 'px', size: 1.5 } } ) ] ),
			box( 'hmb0006', {}, [ w( 'hmplain', 'heading', { title: 'No animation here' } ) ] ),
		] );
		const plain = page( 'No hover motion', [ box( 'hmp0001', {}, [ w( 'hmp0002', 'heading', { title: 'Plain' } ) ] ) ] );

		const ctx = await browser.newContext( { viewport: { width: 1200, height: 900 } } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
		const loaded = async ( url ) => {
			await p.goto( url, { waitUntil: 'load' } );
			return p.evaluate( () => !! document.querySelector( 'script[src*="hover-motion-frontend"]' ) );
		};
		check( 'loading', 'the script loads on a page that uses it, not on one that does not', ( await loaded( demo.url ) ) && ! ( await loaded( plain.url ) ) );
		await p.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 600 );

		// Lift on a button.
		const button = p.locator( '.refraction-element-hmbtn01 .refraction-button' );
		await button.hover();
		await sleep( 750 );
		const lifted = await motion( button );
		await p.mouse.move( 5, 5 );
		await sleep( 1600 );
		const rest = await motion( button );
		check( 'lift', 'Button: the button rises while the pointer stays, and comes back after', lifted.y <= -6 && lifted.scale > 1 && Math.abs( rest.y ) < 0.5 && Math.abs( rest.scale - 1 ) < 0.01, JSON.stringify( { lifted, rest } ) );

		// Pop on an icon list: every icon, one after another.
		const icons = p.locator( '.refraction-element-hmlst01 .refraction-icon-list-icon' );
		await p.locator( '.refraction-element-hmlst01' ).hover( { position: { x: 5, y: 5 } } );
		await sleep( 130 );
		const early = await Promise.all( [ 0, 2 ].map( ( i ) => motion( icons.nth( i ) ) ) );
		await sleep( 900 );
		const grown = await Promise.all( [ 0, 1, 2 ].map( ( i ) => motion( icons.nth( i ) ) ) );
		check( 'pop', 'Icon List (Auto): its icons grow, the first before the last', grown.every( ( g ) => g.scale > 1.04 ) && early[ 0 ].scale > early[ 1 ].scale, JSON.stringify( { early, grown } ) );
		await p.mouse.move( 5, 5 );
		await sleep( 900 );

		// Wobble on a picture: turns, then rests.
		const img = p.locator( '.refraction-element-hmimg01 img' );
		await img.scrollIntoViewIfNeeded();
		await img.hover();
		await sleep( 150 );
		const turning = await motion( img );
		await sleep( 800 );
		const still = await motion( img );
		check( 'wobble', 'Image (its picture): it turns, then ends at rest on its own', Math.abs( turning.rot ) > 0.5 && Math.abs( still.rot ) < 0.2, JSON.stringify( { turning, still } ) );
		await p.mouse.move( 5, 5 );

		// Pulse on a container: keeps going while the pointer stays.
		const card = p.locator( '.refraction-element-hmcard1' );
		await card.scrollIntoViewIfNeeded();
		await card.hover();
		const samples = [];
		for ( let i = 0; i < 6; i++ ) {
			await sleep( 140 );
			samples.push( ( await motion( card ) ).scale );
		}
		await p.mouse.move( 5, 5 );
		await sleep( 1600 );
		const after = ( await motion( card ) ).scale;
		check( 'pulse', 'container (the whole element): pulses while the pointer stays, at rest after', Math.max( ...samples ) > 1.03 && Math.min( ...samples ) < Math.max( ...samples ) - 0.01 && Math.abs( after - 1 ) < 0.01, JSON.stringify( { samples, after } ) );

		// Tilt follows the pointer.
		const tilt = p.locator( '.refraction-element-hmtlt01' );
		await tilt.scrollIntoViewIfNeeded();
		const tb = await tilt.boundingBox();
		await p.mouse.move( tb.x + tb.width * 0.5, tb.y + tb.height * 0.5 );
		await p.mouse.move( tb.x + tb.width * 0.95, tb.y + tb.height * 0.1, { steps: 4 } );
		await sleep( 500 );
		const tilted = await p.locator( '.refraction-element-hmtlt01 > *' ).first().evaluate( ( n ) => getComputedStyle( n ).transform );
		check( 'tilt', 'Tilt: turns toward the pointer (a 3D transform)', /matrix3d/.test( tilted ), tilted );
		await p.mouse.move( 5, 5 );
		await sleep( 300 );

		check( 'plain', 'an element without an animation does not move', 'none' === await p.locator( '.refraction-element-hmplain .refraction-heading-title' ).evaluate( ( n ) => getComputedStyle( n ).transform ) );
		await ctx.close();

		// A tap on a touch screen.
		const touch = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } );
		const t = await touch.newPage();
		await t.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 600 );
		const tb2 = t.locator( '.refraction-element-hmbtn01 .refraction-button' );
		await tb2.scrollIntoViewIfNeeded();
		await tb2.tap();
		await sleep( 350 );
		const tapped = await motion( tb2 );
		await sleep( 2000 );
		const settled = await motion( tb2 );
		check( 'touch', 'a tap plays it on a touch screen, then it settles back', tapped.y < -3 && Math.abs( settled.y ) < 0.5, JSON.stringify( { tapped, settled } ) );
		await touch.close();

		// Reduced motion.
		const calm = await browser.newContext( { viewport: { width: 1200, height: 900 }, reducedMotion: 'reduce' } );
		const q = await calm.newPage();
		await q.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 500 );
		await q.locator( '.refraction-element-hmbtn01 .refraction-button' ).hover();
		await sleep( 700 );
		check( 'reduced motion', 'nothing plays for visitors who ask for less motion', 'none' === await q.locator( '.refraction-element-hmbtn01 .refraction-button' ).evaluate( ( n ) => getComputedStyle( n ).transform ) );
		await calm.close();

		// ---------------------------------------------------------------- Edit Mode
		const ed = await ( await browser.newContext( { viewport: { width: 1500, height: 1000 } } ) ).newPage();
		ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'editor: ' + e.message ) );
		await ed.goto( `${ BASE }/wp-login.php` );
		await ed.fill( '#user_login', 'admin' );
		await ed.fill( '#user_pass', 'admin' );
		await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ demo.id }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
		await sleep( 3000 );
		const pv = ed.frameLocator( '#refraction-preview-iframe' );
		const edButton = pv.locator( '.refraction-element-hmbtn01 .refraction-button' );
		await edButton.hover();
		await sleep( 750 );
		const edLift = await motion( edButton );
		check( 'edit mode', 'hovering the button in the preview plays its animation', edLift.y <= -6, JSON.stringify( edLift ) );
		await ed.mouse.move( 5, 500 );
		await sleep( 900 );

		// A newly chosen animation on the plain heading plays once at once.
		const heading = pv.locator( '.refraction-element-hmplain > *' ).first();
		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'hmplain' ), settings: { rf_hover_fx: 'shake', rf_hover_target: 'self', rf_hover_duration: 900 } } ) );
		const moves = [];
		for ( let i = 0; i < 6; i++ ) {
			await sleep( 90 );
			moves.push( await heading.evaluate( ( n ) => getComputedStyle( n ).transform ) );
		}
		check( 'edit mode', 'choosing an animation in the panel plays it once on the element at once', moves.some( ( m ) => m && 'none' !== m && ! /matrix\(1, 0, 0, 1, 0, 0\)/.test( m ) ), moves.join( ' | ' ) );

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

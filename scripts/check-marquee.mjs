#!/usr/bin/env node
/**
 * Marquee: linked pictures with their names, two bands going opposite ways.
 * - the names show under the pictures;
 * - every copy can be pressed (a picture must not go dead when the band loops) but is not in the tab order or read out;
 * - a link that gets the keyboard focus is brought into view;
 * - the pause button stops the band and starts it again, with a finger too; it is not there without a movement;
 * - phone: nothing wider than the screen; Edit Mode: names and pause button show as soon as they are chosen.
 *
 * Usage: node scripts/check-marquee.mjs --site DIR --port N [--shots DIR]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-site' );
const PORT = arg( 'port', '9191' );
const SHOTS = arg( 'shots', '/tmp/marquee-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );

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

const wp = ( args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const up = async () => {
	try {
		await fetch( `${ BASE }/wp-login.php` );
		return true;
	} catch {
		return false;
	}
};

function page( title, elements ) {
	const id = wp( [ 'eval', `
		$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => '${ title }' ] );
		foreach ( [ '_refraction_edit_mode' => 'builder', '_refraction_template_type' => 'wp-page', '_wp_page_template' => 'refraction_canvas' ] as $k => $v ) { update_post_meta( $id, $k, $v ); }
		update_post_meta( $id, '_refraction_data', wp_slash( base64_decode( '${ Buffer.from( JSON.stringify( elements ) ).toString( 'base64' ) }' ) ) );
		echo $id;
	` ] );
	return { id, url: `${ BASE }/?page_id=${ id }` };
}
const px = ( size, unit = 'px' ) => ( { unit, size } );
const dim = ( t, r = t, b = t, l = r ) => ( { unit: 'px', top: String( t ), right: String( r ), bottom: String( b ), left: String( l ), isLinked: false } );

async function openEditor( browser, id, errors ) {
	const ed = await ( await browser.newContext( { viewport: { width: 1600, height: 1000 } } ) ).newPage();
	ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'editor: ' + e.message ) );
	await ed.goto( `${ BASE }/wp-login.php` );
	await ed.fill( '#user_login', 'admin' );
	await ed.fill( '#user_pass', 'admin' );
	await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
	await ed.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction`, { timeout: 120000 } );
	await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
	await sleep( 2500 );
	return ed;
}
const set = ( ed, id, settings ) => ed.evaluate( ( [ i, s ] ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( i ), settings: s } ), [ id, settings ] );

async function run( body ) {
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
	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];
	try {
		await body( browser, errors );
		check( 'errors', 'no script errors', 0 === errors.length, errors.join( ' | ' ) );
	} finally {
		await browser.close();
		server?.kill();
	}
	console.log( failures ? `\n${ failures } FAILED` : '\nAll passed' );
	process.exit( failures ? 1 : 0 );
}

run( async ( browser, errors ) => {
	wp( [ 'eval', `foreach ( [ 'c1' => [ 200, 60, 60 ], 'c2' => [ 60, 160, 90 ], 'c3' => [ 60, 90, 200 ], 'c4' => [ 220, 170, 40 ] ] as $n => $c ) { $i = imagecreatetruecolor( 320, 200 ); imagefill( $i, 0, 0, imagecolorallocate( $i, ...$c ) ); imagepng( $i, WP_CONTENT_DIR . "/uploads/rf-mq-$n.png" ); }` ] );
	const items = [ 1, 2, 3, 4 ].map( ( n ) => ( { _id: `mqitem${ n }`, type: 'image', image: { id: '', url: `${ BASE }/wp-content/uploads/rf-mq-c${ n }.png` }, label: `Picture ${ n }`, link: { url: `#pic-${ n }` } } ) );
	const mq = ( id, s = {} ) => ( { id, elType: 'widget', widgetType: 'refraction-marquee', settings: { items, separator: 'none', scroll: '', speed: px( 60 ), gap: px( 20 ), image_height: px( 180 ), image_radius: px( 12 ), ...s }, elements: [] } );
	const demo = page( 'Marquee pictures', [ { id: 'mqbx001', elType: 'container', settings: { content_width: 'full', padding: dim( 40, 0 ) }, elements: [ mq( 'mqa0001', { image_names: 'yes', pause_button: 'yes', name_color: '#112233' } ), mq( 'mqb0001', { direction: 'right', image_names: 'yes' } ), mq( 'mqc0001', { rows: '2' } ) ] } ] );
	const p = await ( await browser.newContext( { viewport: { width: 1200, height: 900 } } ) ).newPage();
	p.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
	await p.goto( demo.url, { waitUntil: 'load' } );
	await sleep( 900 );

	const s = await p.evaluate( () => {
		const a = document.querySelector( '.refraction-element-mqa0001' );
		const name = a.querySelector( '.rf-marquee__name' );
		const img = a.querySelector( '.rf-marquee__img' );
		const copies = [ ...document.querySelectorAll( '.rf-marquee__group[data-copy], .refraction-element-mqc0001 .rf-marquee__row + .rf-marquee__row .rf-marquee__group' ) ];
		return {
			name: name?.textContent, below: name && name.getBoundingClientRect().top >= img.getBoundingClientRect().bottom, color: name && getComputedStyle( name ).color, alt: img.alt,
			plain: !! document.querySelector( '.refraction-element-mqc0001 .rf-marquee__name' ),
			copies: copies.length, live: copies.every( ( c ) => ! c.closest( '[inert]' ) ), quiet: copies.every( ( c ) => c.closest( '[aria-hidden="true"]' ) && [ ...c.querySelectorAll( 'a' ) ].every( ( l ) => -1 === l.tabIndex ) ),
			dirs: [ 'mqa0001', 'mqb0001' ].map( ( id ) => getComputedStyle( document.querySelector( `.refraction-element-${ id } .rf-marquee__track` ) ).animationDirection ),
			side: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	} );
	check( 'names', 'the name shows under its picture, in its color, and is read once', 'Picture 1' === s.name && s.below && 'rgb(17, 34, 51)' === s.color && '' === s.alt && ! s.plain, JSON.stringify( s ) );
	check( 'links', 'copies can be pressed, but are hidden from screen readers and the Tab key', s.copies > 3 && s.live && s.quiet, JSON.stringify( s ) );
	check( 'directions', 'one band runs to the left, the other to the right', 'normal' === s.dirs[ 0 ] && 'reverse' === s.dirs[ 1 ], s.dirs.join( ' ' ) );
	await p.locator( '.refraction-element-mqbx001' ).screenshot( { path: join( SHOTS, 'desktop.png' ) } );

	// Press a picture of a copy with the mouse.
	// A picture that arrives after the band was measured: the loop must become as long as the pictures are, or it jumps.
	const slow = await ( await browser.newContext( { viewport: { width: 1200, height: 900 } } ) ).newPage();
	await slow.goto( demo.url, { waitUntil: 'load' } );
	await sleep( 500 );
	await slow.evaluate( () => document.querySelectorAll( '.rf-marquee__group:not([data-copy]) img' ).forEach( ( img ) => {
		img.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="200"/>';
	} ) );
	await sleep( 700 );
	const loop = await slow.evaluate( () => [ ...document.querySelectorAll( '.rf-marquee__track' ) ].map( ( t ) => [ Math.round( -parseFloat( t.style.getPropertyValue( '--rf-mq-shift' ) ) ), Math.round( t.firstElementChild.getBoundingClientRect().width ) ] ) );
	check( 'motion', 'the loop is as long as the pictures, also when they load late', loop.length > 3 && loop.every( ( [ a, b ] ) => b > 2000 && Math.abs( a - b ) <= 1 ), JSON.stringify( loop ) );
	await slow.close();

	const hit = await p.evaluate( () => {
		const moving = document.querySelector( '.refraction-element-mqa0001 .rf-marquee__track' ).getAnimations()[ 0 ];
		moving.currentTime = Number( moving.effect.getComputedTiming().duration ) * 0.6;
		const c = [ ...document.querySelectorAll( '.refraction-element-mqa0001 .rf-marquee__group[data-copy] a' ) ].map( ( l ) => l.getBoundingClientRect() ).find( ( r ) => r.left > 100 && r.right < 1100 );
		return c && [ c.left + 60, c.top + 60 ];
	} );
	if ( hit ) {
		await p.mouse.click( ...hit );
		await p.waitForURL( /#pic-/, { timeout: 3000 } ).catch( () => {} );
	}
	check( 'links', 'pressing a picture that came round again follows its link', /#pic-/.test( p.url() ), `${ hit } ${ p.url() }` );

	const focus = await p.evaluate( async () => {
		const out = [];
		for ( const id of [ 'mqa0001', 'mqb0001' ] ) {
			for ( const l of document.querySelectorAll( `.refraction-element-${ id } .rf-marquee__group:not([data-copy]) a` ) ) {
				l.focus();
				await new Promise( ( r ) => setTimeout( r, 80 ) );
				const r = l.getBoundingClientRect();
				out.push( [ Math.round( r.left ), Math.round( r.right ) ] );
				l.blur();
			}
		}
		return out;
	} );
	check( 'keyboard', 'a link that gets the focus is inside the screen', 8 === focus.length && focus.every( ( [ l, r ] ) => l >= 0 && r <= 1200 ), JSON.stringify( focus ) );

	const btn = p.locator( '.refraction-element-mqa0001 .rf-marquee__toggle' );
	// The buttons' style of Site Settings must not take it over (it once hid the icon: dark on dark).
	await p.addStyleTag( { content: 'body.refraction-kit-1 button, body button, .refraction-page button[type="button"] { background-color: rgb(1, 2, 3); color: rgb(1, 2, 3); padding: 30px; border-radius: 3px }' } );
	const own = await btn.evaluate( ( b ) => [ getComputedStyle( b ).backgroundColor, getComputedStyle( b ).width ] );
	check( 'pause button', 'keeps its own look when Site Settings style all buttons', ! own[ 0 ].includes( '1, 2, 3' ) && '44px' === own[ 1 ], own.join( ' ' ) );
	const play = () => p.evaluate( () => document.querySelector( '.refraction-element-mqa0001 .rf-marquee__track' ).getAnimations()[ 0 ].playState );
	const states = [];
	if ( await btn.count() ) {
		await p.mouse.move( 5, 890 );
		for ( let i = 0; i < 2; i++ ) {
			await btn.click();
			await p.mouse.move( 5, 890 );
			await btn.blur();
			await sleep( 150 );
			states.push( await play(), await btn.getAttribute( 'aria-label' ) );
		}
	}
	const size = await btn.count() ? await btn.boundingBox() : {};
	check( 'pause', 'the button stops the band, and starts it again, and says which', 'paused' === states[ 0 ] && 'running' === states[ 2 ] && states[ 1 ] !== states[ 3 ] && size.width >= 44 && size.height >= 44, JSON.stringify( [ states, size ] ) );

	const m = await ( await browser.newContext( { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } ) ).newPage();
	await m.goto( demo.url, { waitUntil: 'load' } );
	await sleep( 700 );
	check( 'phone', 'nothing is wider than the screen', 1 >= await m.evaluate( () => document.documentElement.scrollWidth - document.documentElement.clientWidth ) );
	await m.locator( '.refraction-element-mqbx001' ).screenshot( { path: join( SHOTS, 'phone.png' ) } );
	const r = await ( await browser.newContext( { viewport: { width: 1200, height: 900 }, reducedMotion: 'reduce' } ) ).newPage();
	await r.goto( demo.url, { waitUntil: 'load' } );
	await sleep( 500 );
	check( 'reduced motion', 'nothing moves, so there is no pause button', 0 === await r.locator( '.rf-marquee__toggle:visible' ).count() && 0 === await r.locator( '.rf-marquee.is-running' ).count() );

	const ed = await openEditor( browser, demo.id, errors );
	await set( ed, 'mqc0001', { image_names: 'yes', pause_button: 'yes' } );
	await sleep( 2500 );
	const pv = ed.frameLocator( '#refraction-preview-iframe' );
	check( 'edit mode', 'names and pause button show as soon as they are chosen', await pv.locator( '.refraction-element-mqc0001 .rf-marquee__name' ).count() > 3 && 1 === await pv.locator( '.refraction-element-mqc0001 .rf-marquee__toggle:visible' ).count() );
	await ed.screenshot( { path: join( SHOTS, 'editor.png' ) } );
} );

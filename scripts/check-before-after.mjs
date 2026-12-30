#!/usr/bin/env node
/**
 * Before and After (0.150.0), SQLite test site, Chromium. Two plain pictures (red Before, blue After) so screenshots
 * show exactly where the split is:
 * - horizontal: Before on the left of the divider, After on the right, at the starting position; dragging, the
 *   keyboard and "pointing" move it; labels fade when covered; the hint goes after the first move;
 * - vertical: Before above, After below, dragged up and down;
 * - per screen size: side by side on a computer and top and bottom on a phone, from one widget;
 * - the entrance (reveal) plays with animejs, and not with reduced motion;
 * - Edit Mode: Starting position, Direction and handle shape show at once in the preview.
 *
 * Usage: node scripts/check-before-after.mjs [--site /tmp/rf-ba-site] [--port 8963] [--shots /tmp/before-after-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-ba-site' );
const PORT = arg( 'port', '8963' );
const SHOTS = arg( 'shots', '/tmp/before-after-shots' );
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

/** A plain picture of one colour, 1200 x 800, made by PHP's GD and added to the media library. */
const picture = ( name, r, g, b ) => Number( wp( [ 'eval', `
	$im = imagecreatetruecolor( 1200, 800 );
	imagefill( $im, 0, 0, imagecolorallocate( $im, ${ r }, ${ g }, ${ b } ) );
	$file = sys_get_temp_dir() . '/${ name }.png';
	imagepng( $im, $file );
	require_once ABSPATH . 'wp-admin/includes/image.php';
	require_once ABSPATH . 'wp-admin/includes/file.php';
	require_once ABSPATH . 'wp-admin/includes/media.php';
	$id = media_handle_sideload( [ 'name' => '${ name }.png', 'tmp_name' => $file ], 0 );
	echo is_wp_error( $id ) ? 0 : $id;
` ] ) );

function page( title, elements ) {
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
	return { id, url: `${ BASE }/?page_id=${ id }` };
}

/** Is the colour at (x, y) of a PNG mostly red (Before) or blue (After)? Python reads the pixels. */
function colours( png, points ) {
	const file = join( SHOTS, '_probe.png' );
	writeFileSync( file, png );
	const out = execFileSync( 'python3', [ '-c', `
import json, sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
pts = json.loads(sys.argv[2])
res = []
for x, y in pts:
    r, g, b = im.getpixel((int(x), int(y)))
    res.append('red' if r > 150 and b < 100 else ('blue' if b > 150 and r < 100 else 'other'))
print(json.dumps(res))
`, file, JSON.stringify( points ) ], { encoding: 'utf8' } );
	return JSON.parse( out );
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

	try {
		const red = picture( 'rf-ba-before', 220, 30, 40 );
		const blue = picture( 'rf-ba-after', 30, 60, 220 );
		check( 'setup', 'the two test pictures are in the media library', red > 0 && blue > 0, `${ red } ${ blue }` );
		const img = ( id ) => ( { id, url: wp( [ 'eval', `echo wp_get_attachment_url( ${ id } );` ] ) } );
		const widget = ( id, settings ) => ( { id, elType: 'widget', widgetType: 'refraction-before-after', settings: { before_image: img( red ), after_image: img( blue ), ratio: '3 / 2', ...settings }, elements: [] } );
		const box = ( id, el ) => ( { id, elType: 'container', settings: { content_width: 'boxed', boxed_width: { unit: 'px', size: 900 }, padding: { unit: 'px', top: '30', right: '0', bottom: '30', left: '0', isLinked: false } }, elements: [ el ] } );
		const spacer = { id: 'basp001', elType: 'container', settings: { min_height: { unit: 'px', size: 1400 } }, elements: [] };
		const spacer2 = { id: 'basp002', elType: 'container', settings: { min_height: { unit: 'px', size: 1400 } }, elements: [] };

		const demo = page( 'Before and after', [
			box( 'babx001', widget( 'bah0001', { start: { unit: '%', size: 30 }, hint: 'Drag to compare' } ) ),
			box( 'babx002', widget( 'bav0001', { orientation: 'vertical', handle_shape: 'pill' } ) ),
			box( 'babx003', widget( 'bar0001', { orientation_mobile: 'vertical', start_mobile: { unit: '%', size: 70 } } ) ),
			box( 'babx007', widget( 'bat0001', { ratio: '1 / 2', orientation: 'vertical', start: { unit: '%', size: 5 } } ) ),
			box( 'babx008', widget( 'bat0002', { height: { unit: 'px', size: 900 }, orientation: 'vertical', start: { unit: '%', size: 5 } } ) ),
			box( 'babx004', widget( 'bao0001', { move: 'hover' } ) ),
			spacer,
			box( 'babx005', widget( 'bai0001', { intro: 'reveal', intro_duration: 1200, start: { unit: '%', size: 40 } } ) ),
			spacer2,
			box( 'babx006', widget( 'bai0002', { intro: 'reveal', intro_repeat: 'once', intro_duration: 1200, start: { unit: '%', size: 40 } } ) ),
		] );

		const ctx = await browser.newContext( { viewport: { width: 1200, height: 900 } } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
		await p.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 800 );

		const frame = ( id ) => p.locator( `.refraction-element-${ id } .rf-ba` );
		const shot = async ( id ) => ( { png: await frame( id ).screenshot(), box: await frame( id ).boundingBox() } );
		const valueOf = ( id ) => p.locator( `.refraction-element-${ id } .rf-ba__handle` ).getAttribute( 'aria-valuenow' );

		// ---------------------------------------------------------------- horizontal
		let s = await shot( 'bah0001' );
		let c = colours( s.png, [ [ s.box.width * 0.2, s.box.height * 0.5 ], [ s.box.width * 0.4, s.box.height * 0.5 ], [ s.box.width * 0.8, s.box.height * 0.8 ] ] );
		check( 'horizontal', 'Before on the left up to the starting position (30%), After on the right', 'red,blue,blue' === c.join() && '30' === await valueOf( 'bah0001' ), c.join() );
		await frame( 'bah0001' ).screenshot( { path: join( SHOTS, 'horizontal.png' ) } );
		const hint = p.locator( '.refraction-element-bah0001 .rf-ba__hint' );
		check( 'horizontal', 'the hint shows by the handle', '1' === await hint.evaluate( ( n ) => getComputedStyle( n ).opacity ) && /Drag to compare/.test( await hint.innerText() ) );

		// Drag the handle from 30% to 75%.
		const handle = p.locator( '.refraction-element-bah0001 .rf-ba__handle' );
		const hb = await handle.boundingBox();
		await p.mouse.move( hb.x + hb.width / 2, hb.y + hb.height / 2 );
		await p.mouse.down();
		await p.mouse.move( s.box.x + s.box.width * 0.75, hb.y + hb.height / 2, { steps: 8 } );
		check( 'horizontal', 'while dragging the frame says so (is-dragging)', await frame( 'bah0001' ).evaluate( ( n ) => n.classList.contains( 'is-dragging' ) ) );
		await p.mouse.up();
		s = await shot( 'bah0001' );
		c = colours( s.png, [ [ s.box.width * 0.7, s.box.height * 0.5 ], [ s.box.width * 0.8, s.box.height * 0.5 ] ] );
		const dragged = Number( await valueOf( 'bah0001' ) );
		check( 'horizontal', 'dragging the handle to 75% moves the split there', Math.abs( dragged - 75 ) <= 1 && 'red,blue' === c.join(), `${ dragged } ${ c.join() }` );
		const hintGone = await p.waitForFunction( () => '0' === getComputedStyle( document.querySelector( '.refraction-element-bah0001 .rf-ba__hint' ) ).opacity, null, { timeout: 3000 } ).then( () => true, () => false );
		check( 'horizontal', 'the hint is gone once it has been moved', hintGone );

		// A press anywhere on the picture jumps there (the default "drag anywhere").
		await p.mouse.click( s.box.x + s.box.width * 0.05, s.box.y + s.box.height * 0.9 );
		const jumped = Number( await valueOf( 'bah0001' ) );
		const covered = await p.locator( '.refraction-element-bah0001 .rf-ba__label--before' ).evaluate( ( n ) => n.classList.contains( 'is-covered' ) );
		check( 'horizontal', 'a press near the left edge moves it there, and the Before label fades (covered)', jumped <= 6 && covered, `${ jumped } ${ covered }` );

		// The keyboard.
		await handle.focus();
		for ( let i = 0; i < 5; i++ ) {
			await p.keyboard.press( 'ArrowRight' );
		}
		const keyed = Number( await valueOf( 'bah0001' ) );
		await p.keyboard.press( 'End' );
		const ended = await valueOf( 'bah0001' );
		check( 'horizontal', 'the handle is a slider: arrows move it by 2, End to 100', Math.abs( keyed - ( jumped + 10 ) ) <= 1 && '100' === ended && 'horizontal' === await handle.getAttribute( 'aria-orientation' ), `${ keyed } ${ ended }` );

		// ---------------------------------------------------------------- vertical
		s = await shot( 'bav0001' );
		c = colours( s.png, [ [ s.box.width * 0.5, s.box.height * 0.25 ], [ s.box.width * 0.5, s.box.height * 0.75 ] ] );
		const vHandle = p.locator( '.refraction-element-bav0001 .rf-ba__handle' );
		const pill = await vHandle.boundingBox();
		check( 'vertical', 'Before above, After below; the handle says vertical and the pill lies along the line (wider than tall)', 'red,blue' === c.join() && 'vertical' === await vHandle.getAttribute( 'aria-orientation' ) && pill.width > pill.height * 1.5, `${ c.join() } ${ pill.width }x${ pill.height }` );
		await frame( 'bav0001' ).screenshot( { path: join( SHOTS, 'vertical.png' ) } );
		await p.mouse.move( pill.x + pill.width / 2, pill.y + pill.height / 2 );
		await p.mouse.down();
		await p.mouse.move( pill.x + pill.width / 2, s.box.y + s.box.height * 0.2, { steps: 8 } );
		await p.mouse.up();
		const up20 = Number( await valueOf( 'bav0001' ) );
		await vHandle.focus();
		await p.keyboard.press( 'ArrowDown' );
		const down = Number( await valueOf( 'bav0001' ) );
		check( 'vertical', 'dragging up moves it up (20%), and Arrow Down moves it down', Math.abs( up20 - 20 ) <= 1 && down === up20 + 2, `${ up20 } ${ down }` );

		// ---------------------------------------------------------------- 0.217.0: a frame taller than the picture
		for ( const [ id, what ] of [ [ 'bat0001', 'Shape 1 / 2' ], [ 'bat0002', 'Height 900px' ] ] ) {
			await frame( id ).scrollIntoViewIfNeeded();
			await sleep( 300 );
			const fills = await frame( id ).evaluate( ( n ) => Math.abs( n.clientHeight - n.querySelector( '.rf-ba__after img, img.rf-ba__after' ).offsetHeight ) );
			check( 'tall frame', `${ what }: the After picture fills it to the bottom`, fills <= 1, `${ fills }px empty` );
		}

		// ---------------------------------------------------------------- pointing
		await frame( 'bao0001' ).scrollIntoViewIfNeeded();
		await sleep( 300 );
		const ob = await frame( 'bao0001' ).boundingBox();
		await p.mouse.move( ob.x + ob.width * 0.15, ob.y + ob.height / 2 );
		await p.mouse.move( ob.x + ob.width * 0.62, ob.y + ob.height / 2, { steps: 5 } );
		check( 'pointing', '"By pointing" follows the mouse without a press', Math.abs( Number( await valueOf( 'bao0001' ) ) - 62 ) <= 1, await valueOf( 'bao0001' ) );

		// ---------------------------------------------------------------- the entrance
		check( 'entrance', '"Reveal" waits out of view on all Before', '100' === await valueOf( 'bai0001' ), await valueOf( 'bai0001' ) );
		await frame( 'bai0001' ).scrollIntoViewIfNeeded();
		await sleep( 500 );
		const mid = Number( await valueOf( 'bai0001' ) );
		await sleep( 1200 );
		const settled = Number( await valueOf( 'bai0001' ) );
		check( 'entrance', 'in view it slides to the starting position (animejs): part way, then 40%', mid < 100 && mid > 40 && 40 === settled, `${ mid } ${ settled }` );

		// 0.151.0: it plays again every time it comes into view; "Only the first time" does not.
		const once = p.locator( '.refraction-element-bai0002 .rf-ba' );
		await once.scrollIntoViewIfNeeded();
		await sleep( 1700 );
		const onceFirst = await valueOf( 'bai0002' );
		await p.evaluate( () => window.scrollTo( 0, 0 ) );
		await sleep( 500 );
		const reset = await valueOf( 'bai0001' );
		check( 'entrance', 'out of view it goes back to its first frame (all Before), ready to play again', '100' === reset, reset );
		await frame( 'bai0001' ).scrollIntoViewIfNeeded();
		await sleep( 500 );
		const again = Number( await valueOf( 'bai0001' ) );
		await sleep( 1200 );
		check( 'entrance', 'back in view it plays again (part way, then 40%)', again < 100 && again > 40 && '40' === await valueOf( 'bai0001' ), `${ again } ${ await valueOf( 'bai0001' ) }` );
		await p.evaluate( () => window.scrollTo( 0, 0 ) );
		await sleep( 400 );
		await once.scrollIntoViewIfNeeded();
		await sleep( 400 );
		check( 'entrance', '"Play: Only the first time" stays where it ended', '40' === onceFirst && '40' === await valueOf( 'bai0002' ), `${ onceFirst } ${ await valueOf( 'bai0002' ) }` );
		await ctx.close();

		const calm = await browser.newContext( { viewport: { width: 1200, height: 900 }, reducedMotion: 'reduce' } );
		const q = await calm.newPage();
		await q.goto( demo.url, { waitUntil: 'load' } );
		await q.locator( '.refraction-element-bai0001 .rf-ba' ).scrollIntoViewIfNeeded();
		await sleep( 900 );
		check( 'entrance', 'with reduced motion it stays at the starting position', '40' === await q.locator( '.refraction-element-bai0001 .rf-ba__handle' ).getAttribute( 'aria-valuenow' ) );
		await calm.close();

		// ---------------------------------------------------------------- per screen size
		const phone = await browser.newContext( { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 } );
		const m = await phone.newPage();
		m.on( 'pageerror', ( e ) => errors.push( 'phone: ' + e.message ) );
		await m.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 800 );
		const rf = m.locator( '.refraction-element-bar0001 .rf-ba' );
		await rf.scrollIntoViewIfNeeded();
		const rb = await rf.boundingBox();
		const png = await rf.screenshot();
		c = colours( png, [ [ rb.width * 2 * 0.5, rb.height * 2 * 0.6 ], [ rb.width * 2 * 0.5, rb.height * 2 * 0.85 ] ] );
		const phoneValue = await m.locator( '.refraction-element-bar0001 .rf-ba__handle' ).getAttribute( 'aria-valuenow' );
		check( 'screen sizes', 'on a phone the same widget splits top and bottom at its phone starting position (70%)', 'red,blue' === c.join() && '70' === phoneValue, `${ c.join() } ${ phoneValue }` );
		await rf.screenshot( { path: join( SHOTS, 'phone-vertical.png' ) } );
		const overflow = await m.evaluate( () => document.documentElement.scrollWidth - document.documentElement.clientWidth );
		check( 'screen sizes', 'nothing is wider than a phone screen', overflow <= 1, String( overflow ) );
		await phone.close();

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
		const edValue = () => pv.locator( '.refraction-element-bah0001 .rf-ba__handle' ).getAttribute( 'aria-valuenow' );
		check( 'edit mode', 'the preview shows the widget at its starting position', '30' === await edValue(), await edValue() );
		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'bah0001' ), settings: { start: { unit: '%', size: 65 } } } ) );
		await sleep( 900 );
		check( 'edit mode', 'a new Starting position shows at once', '65' === await edValue(), await edValue() );
		await ed.evaluate( () => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'bah0001' ), settings: { orientation: 'vertical', handle_shape: 'diamond', line_color: '#FFD400' } } ) );
		await sleep( 1800 );
		const edState = await pv.locator( '.refraction-element-bah0001' ).evaluate( ( el ) => ( {
			v: getComputedStyle( el.querySelector( '.rf-ba' ) ).getPropertyValue( '--rf-ba-v' ).trim(),
			diamond: el.classList.contains( 'rf-ba-handle-diamond' ),
			line: getComputedStyle( el.querySelector( '.rf-ba__divider' ) ).backgroundColor,
		} ) );
		check( 'edit mode', 'Direction, the handle shape and the divider color show at once', '1' === edState.v && edState.diamond && 'rgb(255, 212, 0)' === edState.line, JSON.stringify( edState ) );
		await pv.locator( '.refraction-element-bah0001 .rf-ba' ).screenshot( { path: join( SHOTS, 'editor-vertical-diamond.png' ) } );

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

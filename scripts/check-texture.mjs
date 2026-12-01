#!/usr/bin/env node
/**
 * Texture on main containers (0.152.0-foundation.8), SQLite test site, Chromium.
 * - a main container with Lined, Grid or Dotted paper draws it over its background and under its content (the
 *   background color still shows between the lines, the heading stays on top and can be selected);
 * - an inner container with a texture pasted onto it draws none, and does not inherit its parent's;
 * - Placement over the content: the texture lies over the heading, which can still be clicked;
 * - Fade From and Fade Reach: the texture is there at the start of the fade and gone past its reach (pixels);
 * - every pattern (Honeycomb, Waves, Bricks...) draws, in the texture's color;
 * - phone: the phone spacing applies, nothing wider than the screen;
 * - Edit Mode: Style > Texture is in a main container's panel and not in an inner one's; a texture chosen there
 *   shows at once.
 *
 * Usage: node scripts/check-texture.mjs [--site /tmp/rf-tx-site] [--port 8983] [--shots /tmp/texture-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-tx-site' );
const PORT = arg( 'port', '8983' );
const SHOTS = arg( 'shots', '/tmp/texture-shots' );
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
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
	return { id, url: `${ BASE }/?page_id=${ id }` };
}

const PATTERNS = [ 'honeycomb', 'diagonal', 'crosshatch', 'waves', 'zigzag', 'triangles', 'diamonds', 'plus', 'rings', 'bricks', 'checker' ];

/** Share of dark pixels in a PNG between two fractions of its width (Python reads the pixels). */
function darkShare( png, from, to ) {
	const file = join( SHOTS, '_probe.png' );
	writeFileSync( file, png );
	return Number( execFileSync( 'python3', [ '-c', `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('L')
w, h = im.size
a, b = int(w * float(sys.argv[2])), int(w * float(sys.argv[3]))
px = [im.getpixel((x, y)) for x in range(a, b) for y in range(0, h, 2)]
print(sum(1 for v in px if v < 128) / max(1, len(px)))
`, file, String( from ), String( to ) ], { encoding: 'utf8' } ).trim() );
}

const HALF = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='100' viewBox='0 0 200 100' preserveAspectRatio='none'%3E%3Crect width='100' height='100' fill='%23ffcc00'/%3E%3C/svg%3E";
const heading = ( id, title ) => ( { id, elType: 'widget', widgetType: 'heading', settings: { title, header_size: 'h2' }, elements: [] } );
const con = ( id, settings, elements ) => ( { id, elType: 'container', settings: { content_width: 'boxed', min_height: { unit: 'px', size: 260 }, background_background: 'classic', background_color: '#FFF4D6', ...settings }, elements } );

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

	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];

	try {
		const demo = page( 'Texture', [
			con( 'txmain1', { rf_texture: 'lined', rf_texture_color: '#3366CC', rf_texture_gap: { unit: 'px', size: 40 }, rf_texture_gap_mobile: { unit: 'px', size: 20 } }, [
				heading( 'txhd001', 'On lined paper' ),
				{ id: 'txinner', elType: 'container', isInner: true, settings: { rf_texture: 'grid', min_height: { unit: 'px', size: 80 } }, elements: [ heading( 'txhd002', 'Inside' ) ] },
			] ),
			con( 'txmain2', { rf_texture: 'grid' }, [ heading( 'txhd003', 'Grid' ) ] ),
			con( 'txmain3', { rf_texture: 'dots' }, [ heading( 'txhd004', 'Dots' ) ] ),
			con( 'txmain4', {}, [ heading( 'txhd005', 'None' ) ] ),
			con( 'txover1', { rf_texture: 'diagonal', rf_texture_place: 'over', background_color: '#FFFFFF' }, [ { id: 'txbtn01', elType: 'widget', widgetType: 'button', settings: { text: 'Under the lines', link: { url: '#clicked' } }, elements: [] } ] ),
			// A picture whose left half is yellow and right half see-through, over a white background.
			con( 'txbehind', { rf_texture: 'grid', rf_texture_place: 'behind', rf_texture_color: '#000000', rf_texture_line: { size: 2 }, rf_texture_gap: { unit: 'px', size: 12 }, background_color: '#FFFFFF', background_image: { url: HALF, id: '' }, background_size: 'cover', background_position: 'center left' }, [] ),
			con( 'txundr1', { rf_texture: 'grid', rf_texture_place: 'under', rf_texture_color: '#000000', rf_texture_line: { size: 2 }, rf_texture_gap: { unit: 'px', size: 12 }, background_color: '#FFFFFF', background_image: { url: HALF, id: '' }, background_size: 'cover', background_position: 'center left' }, [] ),
			con( 'txshape1', { rf_texture: 'grid', rf_texture_fade: 'center left', rf_texture_fade_shape: 'radial' }, [] ),
			con( 'txshape2', { rf_texture: 'grid', rf_texture_fade: 'top left', rf_texture_fade_shape: 'linear' }, [] ),
			con( 'txshape3', { rf_texture: 'grid', rf_texture_fade: 'top left' }, [] ),
			// A gradient (black) with an Image over the gradient (yellow left half, see-through right half); inside it, a
			// container with a gradient of its own and no image (it must not get its parent's picture).
			con( 'txgrad1', { background_background: 'gradient', background_color: '#000000', background_color_b: '#000000', background_gradient_image: { url: HALF, id: '' }, background_gradient_image_position: 'center left', background_gradient_image_size: 'cover' }, [
				{ id: 'txgrad2', elType: 'container', isInner: true, settings: { background_background: 'gradient', background_color: '#000000', background_color_b: '#000000', min_height: { unit: 'px', size: 60 }, width: { unit: '%', size: 100 } }, elements: [] },
			] ),
			// The classic Image's options on the Image over the gradient: Custom position, Fixed, Repeat-x, Custom width.
			con( 'txgrad3', { background_background: 'gradient', background_color: '#000000', background_color_b: '#222222', background_gradient_image: { url: HALF, id: '' }, background_gradient_image_position: 'initial', background_gradient_image_xpos: { unit: '%', size: 30 }, background_gradient_image_ypos: { unit: 'px', size: 10 }, background_gradient_image_attachment: 'fixed', background_gradient_image_repeat: 'repeat-x', background_gradient_image_size: 'initial', background_gradient_image_bg_width: { unit: '%', size: 30 } }, [] ),
			con( 'txfade1', { rf_texture: 'grid', rf_texture_color: '#000000', rf_texture_line: { size: 2 }, rf_texture_gap: { unit: 'px', size: 12 }, rf_texture_fade: 'center left', rf_texture_reach: { size: 50 }, background_color: '#FFFFFF' }, [] ),
		].concat( PATTERNS.map( ( name, i ) => con( `txpat${ String( i ).padStart( 2, '0' ) }`, { rf_texture: name, rf_texture_color: '#1F4FB3', rf_texture_gap: { unit: 'px', size: 40 }, min_height: { unit: 'px', size: 140 }, background_color: '#FFFFFF' }, [ heading( `txph${ String( i ).padStart( 3, '0' ) }`, name ) ] ) ) ) );

		const ctx = await browser.newContext( { viewport: { width: 1300, height: 900 } } );
		const p = await ctx.newPage();
		p.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
		await p.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 800 );
		const layer = ( id ) => p.evaluate( ( el ) => {
			const n = document.querySelector( `.refraction-element-${ el }` );
			const s = getComputedStyle( n, '::after' );
			return { image: s.backgroundImage, z: s.zIndex, gap: getComputedStyle( n ).getPropertyValue( '--rf-texture-gap' ).trim(), parent: n.classList.contains( 'e-parent' ) };
		}, id );
		const lined = await layer( 'txmain1' );
		check( 'site', 'a main container draws Lined paper under its content', lined.parent && /repeating-linear-gradient/.test( lined.image ) && '-1' === lined.z, JSON.stringify( lined ) );
		check( 'site', 'Grid and Dotted paper draw too; no texture draws nothing', /linear-gradient/.test( ( await layer( 'txmain2' ) ).image ) && /radial-gradient/.test( ( await layer( 'txmain3' ) ).image ) && 'none' === ( await layer( 'txmain4' ) ).image );
		const inner = await layer( 'txinner' );
		check( 'site', 'an inner container with a texture pasted onto it draws none (and does not inherit its parent\'s)', ! inner.parent && 'none' === inner.image, JSON.stringify( inner ) );
		const top = await p.evaluate( () => {
			const h = document.querySelector( '.refraction-element-txhd001 .refraction-heading-title' );
			const r = h.getBoundingClientRect();
			const hit = document.elementFromPoint( r.left + 5, r.top + ( r.height / 2 ) );
			return !! hit && h.contains( hit );
		} );
		check( 'site', 'the content stays on top of the texture', top );
		await p.locator( '.refraction-element-txmain1' ).screenshot( { path: join( SHOTS, 'lined.png' ) } );
		const bg = await p.locator( '.refraction-element-txmain1' ).evaluate( ( n ) => getComputedStyle( n ).backgroundColor );
		check( 'site', 'the container\'s own background still shows under the lines', 'rgb(255, 244, 214)' === bg, bg );
		// Placement over the content.
		const over = await layer( 'txover1' );
		await p.locator( '.refraction-element-txbtn01' ).scrollIntoViewIfNeeded();
		await sleep( 200 );
		const clickable = await p.evaluate( () => {
			const b = document.querySelector( '.refraction-element-txbtn01 .refraction-button' );
			const r = b.getBoundingClientRect();
			const hit = document.elementFromPoint( r.left + ( r.width / 2 ), r.top + ( r.height / 2 ) );
			return !! hit && b.contains( hit );
		} );
		check( 'placement', 'Over the content: the texture lies over the button (above it), which can still be clicked', '3' === over.z && clickable, JSON.stringify( { over, clickable } ) );
		await p.locator( '.refraction-element-txover1' ).screenshot( { path: join( SHOTS, 'over.png' ) } );

		// Under the background picture: the grid shows only where the picture is see-through (right half).
		await p.locator( '.refraction-element-txbehind' ).scrollIntoViewIfNeeded();
		const behindPng = await p.locator( '.refraction-element-txbehind' ).screenshot( { path: join( SHOTS, 'behind.png' ) } );
		const underPng = await p.locator( '.refraction-element-txundr1' ).screenshot( { path: join( SHOTS, 'under-picture.png' ) } );
		const behind = { onPicture: darkShare( behindPng, 0.05, 0.45 ), seeThrough: darkShare( behindPng, 0.55, 0.95 ) };
		const under = { onPicture: darkShare( underPng, 0.05, 0.45 ) };
		const layers = await p.locator( '.refraction-element-txbehind' ).evaluate( ( n ) => ( { after: getComputedStyle( n, '::after' ).zIndex, before: getComputedStyle( n, '::before' ).zIndex, copy: getComputedStyle( n, '::before' ).backgroundImage.slice( 0, 30 ) } ) );
		check( 'placement', 'Under the background picture: no lines on the picture, lines where it is see-through (Under the content: lines on the picture too)', behind.onPicture < 0.005 && behind.seeThrough > 0.05 && under.onPicture > 0.05 && '-2' === layers.after && '-1' === layers.before && /url/.test( layers.copy ), JSON.stringify( { behind, under, layers } ) );

		// Background Gradient with an Image over the gradient.
		await p.locator( '.refraction-element-txgrad1' ).scrollIntoViewIfNeeded();
		const gradPng = await p.locator( '.refraction-element-txgrad1' ).screenshot( { path: join( SHOTS, 'gradient-image.png' ) } );
		const grad = { picture: darkShare( gradPng, 0.05, 0.4 ), gradient: darkShare( gradPng, 0.6, 0.95 ) };
		const gradCss = await p.evaluate( () => [ 'txgrad1', 'txgrad2' ].map( ( id ) => getComputedStyle( document.querySelector( `.refraction-element-${ id }` ) ).backgroundImage.slice( 0, 60 ) ) );
		check( 'background', 'Gradient with an Image over the gradient: the picture over it, the gradient through its see-through part; a child\'s own gradient does not get the picture', grad.picture < 0.5 && grad.gradient > 0.9 && /^url/.test( gradCss[ 0 ] ) && /^linear-gradient/.test( gradCss[ 1 ] ), JSON.stringify( { grad, gradCss } ) );

		const custom = await p.locator( '.refraction-element-txgrad3' ).evaluate( ( n ) => {
			const c = getComputedStyle( n );
			return [ c.backgroundPosition, c.backgroundAttachment, c.backgroundRepeat, c.backgroundSize ];
		} );
		check( 'background', 'the Image over the gradient has the classic options: Custom position (30% 10px), Fixed, Repeat-x, Custom width (30%); the gradient keeps its own', '30% 10px, 0% 0%' === custom[ 0 ] && 'fixed, scroll' === custom[ 1 ] && 'repeat-x, no-repeat' === custom[ 2 ] && '30% auto, auto' === custom[ 3 ], JSON.stringify( custom ) );

		// Fade shape.
		const masks = await p.evaluate( () => [ 'txshape1', 'txshape2', 'txshape3' ].map( ( id ) => {
			const s = getComputedStyle( document.querySelector( `.refraction-element-${ id }` ), '::after' );
			return ( s.maskImage || s.webkitMaskImage ).replace( /farthest-corner /g, '' );
		} ) );
		check( 'fade', 'Fade shape: Radial from Center Left, Linear from Top Left, Auto from Top Left (round)', /radial-gradient\(circle at 0(px|%)? 50%/.test( masks[ 0 ] ) && /linear-gradient\(to right bottom|linear-gradient\(to bottom right/.test( masks[ 1 ] ) && /radial-gradient\(circle at 0(px|%)? 0/.test( masks[ 2 ] ), JSON.stringify( masks ).slice( 0, 600 ) );

		// Fade From Center Left, reach 50 %: lines on the left, none past the middle.
		const fadePng = await p.locator( '.refraction-element-txfade1' ).screenshot( { path: join( SHOTS, 'fade-left.png' ) } );
		const left = darkShare( fadePng, 0.02, 0.15 );
		const right = darkShare( fadePng, 0.6, 0.98 );
		check( 'fade', 'Fade From Center Left with a 50 % reach: the grid shows on the left and is gone past the middle', left > 0.05 && right < 0.005, `${ left } ${ right }` );

		// Every pattern draws, in the texture's color.
		const patterns = await p.evaluate( ( names ) => names.map( ( name, i ) => {
			const n = document.querySelector( `.refraction-element-txpat${ String( i ).padStart( 2, '0' ) }` );
			const s = getComputedStyle( n, '::after' );
			return { name, mask: s.maskImage || s.webkitMaskImage, color: s.backgroundColor };
		} ), PATTERNS );
		const drawn = patterns.filter( ( x ) => /(data:image\/svg|conic-gradient)/.test( x.mask ) && 'rgb(31, 79, 179)' === x.color );
		check( 'patterns', `all ${ PATTERNS.length } patterns draw in the texture's color`, drawn.length === PATTERNS.length, JSON.stringify( patterns.filter( ( x ) => ! drawn.includes( x ) ) ).slice( 0, 400 ) );
		for ( let i = 0; i < PATTERNS.length; i++ ) {
			const shot = await p.locator( `.refraction-element-txpat${ String( i ).padStart( 2, '0' ) }` ).screenshot( { path: join( SHOTS, `pattern-${ PATTERNS[ i ] }.png` ) } );
			const share = darkShare( shot, 0.4, 0.98 );
			if ( share < 0.01 ) {
				check( 'patterns', `${ PATTERNS[ i ] } is visible`, false, String( share ) );
			}
		}
		await ctx.close();

		const phone = await browser.newContext( { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } );
		const ph = await phone.newPage();
		await ph.goto( demo.url, { waitUntil: 'load' } );
		await sleep( 800 );
		const pm = await ph.evaluate( () => ( { gap: getComputedStyle( document.querySelector( '.refraction-element-txmain1' ) ).getPropertyValue( '--rf-texture-gap' ).trim(), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth } ) );
		check( 'phone', 'the phone spacing applies (20 px); nothing wider than the screen', '20px' === pm.gap && pm.overflow <= 1, JSON.stringify( pm ) );
		await ph.locator( '.refraction-element-txmain1' ).screenshot( { path: join( SHOTS, 'phone-lined.png' ) } );
		await phone.close();

		// ---------------------------------------------------------------- Edit Mode
		const ed = await ( await browser.newContext( { viewport: { width: 1600, height: 1000 } } ) ).newPage();
		ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'editor: ' + e.message ) );
		await ed.goto( `${ BASE }/wp-login.php` );
		await ed.fill( '#user_login', 'admin' );
		await ed.fill( '#user_pass', 'admin' );
		await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ demo.id }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
		await sleep( 3000 );
		const pv = ed.frameLocator( '#refraction-preview-iframe' );
		const hasTexture = async ( id ) => {
			await ed.evaluate( ( el ) => $e.run( 'document/elements/select', { container: refraction.getContainer( el ) } ), id );
			await sleep( 800 );
			await ed.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
			await sleep( 500 );
			return ed.evaluate( () => [ ...document.querySelectorAll( '.refraction-control-section_rf_texture' ) ].some( ( x ) => x.offsetParent ) );
		};
		const mainHas = await hasTexture( 'txmain4' );
		const innerHas = await hasTexture( 'txinner' );
		check( 'edit mode', 'Style > Texture is in a main container\'s panel, not in an inner container\'s', mainHas && ! innerHas, `${ mainHas } ${ innerHas }` );
		await ed.evaluate( () => {
			$e.run( 'document/elements/settings', { container: refraction.getContainer( 'txmain4' ), settings: { rf_texture: 'dots' } } );
		} );
		await sleep( 1200 );
		const live = await pv.locator( '.refraction-element-txmain4' ).evaluate( ( n ) => getComputedStyle( n, '::after' ).backgroundImage );
		check( 'edit mode', 'a texture chosen in the panel shows at once', /radial-gradient/.test( live ), live );
		await ed.evaluate( () => {
			$e.run( 'document/elements/settings', { container: refraction.getContainer( 'txmain4' ), settings: { rf_texture: 'honeycomb', rf_texture_place: 'over', rf_texture_fade: 'top right' } } );
		} );
		await sleep( 1200 );
		const live2 = await pv.locator( '.refraction-element-txmain4' ).evaluate( ( n ) => {
			const s = getComputedStyle( n, '::after' ); return { z: s.zIndex, mask: s.maskImage || s.webkitMaskImage };
		} );
		await ed.evaluate( () => {
			$e.run( 'document/elements/settings', { container: refraction.getContainer( 'txshape3' ), settings: { rf_texture_place: 'behind', rf_texture_fade_shape: 'linear' } } );
		} );
		await sleep( 1200 );
		const live3 = await pv.locator( '.refraction-element-txshape3' ).evaluate( ( n ) => ( { after: getComputedStyle( n, '::after' ).zIndex, before: getComputedStyle( n, '::before' ).zIndex, mask: getComputedStyle( n, '::after' ).maskImage || getComputedStyle( n, '::after' ).webkitMaskImage } ) );
		await ed.evaluate( ( url ) => {
			$e.run( 'document/elements/settings', { container: refraction.getContainer( 'txshape2' ), settings: { background_background: 'gradient', background_color: '#000000', background_color_b: '#333333', background_gradient_image: { url, id: '' } } } );
		}, HALF );
		await sleep( 1200 );
		const live4 = await pv.locator( '.refraction-element-txshape2' ).evaluate( ( n ) => getComputedStyle( n ).backgroundImage.replace( /url\("data:[^"]*"\)/, 'url(picture)' ) );
		check( 'edit mode', 'an Image over the gradient shows at once', /^url\(.*\), linear-gradient/.test( live4 ), live4 );
		check( 'edit mode', 'Under the background picture and Fade shape Linear show at once', '-2' === live3.after && '-1' === live3.before && /linear-gradient\(to (right bottom|bottom right)/.test( live3.mask ), JSON.stringify( live3 ).slice( 0, 300 ) );
		check( 'edit mode', 'Honeycomb, Over the content and Fade From Top Right show at once', '3' === live2.z && /data:image\/svg/.test( live2.mask ) && /radial-gradient\(circle at 100% 0/.test( live2.mask.replace( 'farthest-corner ', '' ) ), JSON.stringify( live2 ).slice( 0, 300 ) );
		await ed.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'txmain4' ) } ) );
		await sleep( 600 );
		await ed.click( '.refraction-control-section_rf_texture' ).catch( () => {} );
		await sleep( 500 );
		await ed.screenshot( { path: join( SHOTS, 'editor-texture.png' ) } );

		check( 'errors', 'no script errors on the site or in the editor', 0 === errors.length, errors.join( ' || ' ) );
	} finally {
		await browser.close();
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

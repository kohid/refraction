#!/usr/bin/env node
/**
 * Content Text: an image or an icon with the text (0.223.0, SQLite test site, Chromium).
 * - None: the page is as before (no wrapper, no extra element).
 * - Icon / Image: Position, Vertical Alignment, Icon Spacing, Content Spacing and the Box (Normal and Hover), width and
 *   height, hover (the whole box or the picture alone), animation, Shape Mask and Deco Blob of the picture.
 * - On the site at 1280, 820 and 390 px, and every setting changed live in Edit Mode.
 *
 * Usage: node scripts/check-content-text-media.mjs [--site /tmp/rf-ct-site] [--port 8953] [--shots DIR]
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
const SHOTS = arg( 'shots', '/tmp/content-text-media-shots' );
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

const blocks = [
	{ _id: 'b1', type: 'heading', title: 'Airport transfers across the Highlands' },
	{ _id: 'b2', type: 'description', text: 'Fixed prices, local drivers, and a car waiting when you land.' },
];
const widget = ( id, settings ) => ( { id, elType: 'widget', widgetType: 'content-text', settings: { blocks, ...settings }, elements: [] } );
const px = ( size ) => ( { unit: 'px', size } );
const all = ( n ) => ( { unit: 'px', top: String( n ), right: String( n ), bottom: String( n ), left: String( n ), isLinked: true } );
const near = ( a, b, by = 2 ) => Math.abs( a - b ) <= by;

/** What one widget looks like. */
const look = ( target, id ) => target.evaluate( ( wid ) => {
	const w = document.querySelector( `[data-id="${ wid }"]` );
	const r = ( el ) => {
		if ( ! el ) {
			return null;
		} const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: el.offsetWidth ?? b.width, h: el.offsetHeight ?? b.height, r: b.right, b: b.bottom };
	}; // Offset*: the size without an animation's scale.
	const own = [ ...w.children ].filter( ( k ) => ! k.classList.contains( 'refraction-element-overlay' ) );
	const media = w.querySelector( ':scope > .rf-ctx-media' );
	const pic = media?.querySelector( 'img, .refraction-icon' );
	const cs = getComputedStyle( w );
	const ps = pic ? getComputedStyle( pic ) : {};
	return {
		tags: own.map( ( k ) => k.tagName.toLowerCase() + ( k.classList.contains( 'rf-ctx-media' ) ? '.media' : '' ) + ( k.classList.contains( 'rf-ctx-body' ) ? '.body' : '' ) ).join( ',' ),
		box: r( w ), media: r( media ), body: r( w.querySelector( ':scope > .rf-ctx-body' ) ), pic: r( pic ), glyph: r( media?.querySelector( '.refraction-icon :is(svg, i)' ) ),
		gap: w.querySelector( '.rf-ctx-description' ) ? r( w.querySelector( '.rf-ctx-description' ) ).y - r( w.querySelector( '.rf-ctx-heading' ) ).b : -1,
		bg: cs.backgroundColor, border: cs.borderTopWidth, radius: cs.borderTopLeftRadius, pad: cs.paddingTop, shadow: cs.boxShadow, transform: cs.transform, align: cs.textAlign,
		picBg: ps.backgroundColor, picColor: ps.color, picOpacity: ps.opacity, picFit: ps.objectFit, picAnim: ps.animationName, picMask: ps.maskImage || ps.webkitMaskImage || '',
		blob: media ? media.querySelectorAll( '.rf-ofx-blob' ).length : 0, link: media?.querySelector( 'a' )?.getAttribute( 'href' ) || '', alt: media?.querySelector( 'img' )?.getAttribute( 'alt' ),
		overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		wide: [ ...document.querySelectorAll( '.refraction *' ) ].filter( ( el ) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1 ).map( ( el ) => `${ el.closest( '[data-id]' )?.dataset.id } ${ el.tagName }.${ el.className.baseVal ?? el.className }` ).slice( 0, 5 ),
	};
}, id );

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
		// A real landscape picture, so natural size and proportions count.
		const shooter = await browser.newPage( { viewport: { width: 1200, height: 800 } } );
		await shooter.setContent( '<body style="margin:0;height:800px;background:linear-gradient(160deg,#9cc3d5 45%,#4d7358 45% 70%,#2c4536 70%)"></body>' );
		const file = join( SHOTS, 'hills.png' );
		await shooter.screenshot( { path: file } );
		await shooter.close();
		const imageId = Number( wp( [ 'media', 'import', file, '--porcelain' ] ).trim() );
		made.push( imageId );
		wp( [ 'post', 'meta', 'update', String( imageId ), '_wp_attachment_image_alt', 'Hills at dusk' ] );
		const image = { id: imageId, url: wp( [ 'post', 'get', String( imageId ), '--field=guid' ] ).trim() };

		const boxed = { ctx_box_bg_background: 'classic', ctx_box_bg_color: '#eef4f1', ctx_box_border_border: 'solid', ctx_box_border_width: all( 2 ), ctx_box_border_color: '#2f6f5e', ctx_box_radius: all( 18 ), ctx_box_padding: all( 24 ), ctx_box_hover_bg_background: 'classic', ctx_box_hover_bg_color: '#d5e8e0', ctx_box_hover_animation: 'grow' };
		const doc = page( 'Content Text media check', [
			box( 'c0', {}, [ widget( 'none', {} ) ] ),
			box( 'c1', { padding: all( 24 ) }, [ widget( 'icon', { ...boxed, media: 'icon', position: 'inline-start', vertical_align: 'middle', media_space: px( 30 ), gap: px( 20 ), ic_view: 'stacked', ic_shape: 'rounded', ic_primary_color: '#2f6f5e', ic_secondary_color: '#ffffff', ic_hover_primary_color: '#b3261e', ic_size: px( 32 ), media_icon_width: px( 90 ), media_icon_height: px( 70 ), ic_icons_animation: 'pulse', ic_link: { url: '#go' }, ic_link_name: 'Go' } ) ] ),
			box( 'c2', { padding: all( 24 ) }, [ widget( 'image', { media: 'image', im_image: image, position: 'inline-end', im_width: { unit: '%', size: 30 }, im_height: px( 220 ), 'im_object-fit': 'cover', im_opacity_hover: { size: 0.5 }, media_hover_on: 'box', icons_animation: 'float', im_link_to: 'custom', im_link: { url: '#photo' } } ) ] ),
			box( 'c3', { padding: all( 24 ) }, [ widget( 'plain', { media: 'image', im_image: image } ) ] ),
			box( 'c4', { padding: all( 24 ) }, [ widget( 'mask', { media: 'image', im_image: image, position: 'inline-start', im_rf_mask: 'blob-1', im_rf_blob: 'yes', im_rf_blob_shape: 'blob-2', im_rf_blob_x_mobile: { unit: '%', size: 4 }, align: 'center', media_hover_on: 'media', im_opacity_hover: { size: 0.4 }, max_width: px( 300 ) } ) ] ),
			box( 'c5', { padding: all( 24 ) }, [ widget( 'more', { media: 'icon', position: 'inline-start', box_description_display: 'clamp', box_clamp_by: 'lines', box_description_lines: 2, blocks: [ blocks[ 0 ], { _id: 'm1', type: 'description', text: 'A longer paragraph that is cut after two lines. '.repeat( 20 ) } ] } ) ] ),
		] );
		made.push( doc.id );

		const sizes = { desktop: [ 1280, 900 ], tablet: [ 820, 1100 ], phone: [ 390, 844 ] };
		const seen = {};
		let p;
		for ( const [ name, [ width, height ] ] of Object.entries( sizes ) ) {
			const c = await browser.newContext( { viewport: { width, height }, deviceScaleFactor: 1, hasTouch: 'desktop' !== name } );
			const t = await c.newPage();
			t.on( 'pageerror', ( e ) => errors.push( e.stack || e.message ) );
			await t.goto( doc.url, { waitUntil: 'load', timeout: 120000 } );
			await t.waitForTimeout( 900 );
			// Twenty Twenty-One writes its own height on every picture (the Image widget's too), over any Height setting.
			await t.evaluate( () => document.querySelectorAll( '.rf-ctx-media img[style*="height"]' ).forEach( ( i ) => i.style.removeProperty( 'height' ) ) );
			seen[ name ] = {};
			for ( const id of [ 'none', 'icon', 'image', 'plain', 'mask', 'more' ] ) {
				seen[ name ][ id ] = await look( t, id );
			}
			await t.screenshot( { path: join( SHOTS, `site-${ name }.png` ), fullPage: true } );
			if ( 'desktop' === name ) {
				p = t;
			} else {
				await c.close();
			}
		}

		const d = seen.desktop;
		const say = JSON.stringify;
		check( 'site', 'None: the text is printed as before, with no wrapper', 'h2,p' === d.none.tags, d.none.tags );
		check( 'site', 'with an icon: the icon, then the text in one box', 'div.media,div.body' === d.icon.tags, d.icon.tags );
		check( 'site', 'Position Start: the icon is beside the text, 30 px from it (Icon Spacing)', near( d.icon.body?.x - d.icon.media?.r, 30 ), say( d.icon ) );
		check( 'site', 'Vertical Alignment Middle', near( d.icon.media?.y + ( d.icon.media?.h / 2 ), d.icon.body?.y + ( d.icon.body?.h / 2 ) ), say( d.icon ) );
		check( 'site', 'Content Spacing: 20 px between the heading and the paragraph', near( d.icon.gap, 20 ), d.icon.gap );
		check( 'site', 'Box: background, border, corners and padding', 'rgb(238, 244, 241)' === d.icon.bg && '2px' === d.icon.border && '18px' === d.icon.radius && '24px' === d.icon.pad, say( d.icon ) );
		check( 'site', 'icon Width and Height: a 90 x 70 frame with the symbol in the middle at its own Size (32)', near( d.icon.pic?.w, 90 ) && near( d.icon.pic?.h, 70 ) && near( d.icon.glyph?.h, 32, 6 ) && near( d.icon.glyph?.x + ( d.icon.glyph?.w / 2 ), d.icon.pic?.x + ( d.icon.pic?.w / 2 ), 3 ), say( [ d.icon.pic, d.icon.glyph ] ) );
		check( 'site', 'icon colours, link and animation', 'rgb(47, 111, 94)' === d.icon.picBg && '#go' === d.icon.link && /rf-ib-pulse/.test( d.icon.picAnim ), say( d.icon ) );
		check( 'site', 'Position End: the picture after the text, 30% wide and 220 high, cropped', d.image.media?.x > d.image.body?.r - 1 && near( d.image.media?.w, d.image.box.w * 0.3 ) && near( d.image.pic?.w, d.image.media?.w ) && near( d.image.pic?.h, 220 ) && 'cover' === d.image.picFit, say( d.image ) );
		check( 'site', 'picture: its alt text, link and animation', 'Hills at dusk' === d.image.alt && '#photo' === d.image.link && /rf-ib-float/.test( d.image.picAnim ), say( d.image ) );
		check( 'site', 'without a Position the picture is above the text and no wider than it', d.plain.body?.y >= d.plain.media?.b && d.plain.pic?.r <= d.plain.box.r + 1, say( d.plain ) );
		check( 'site', 'Shape Mask and Deco Blob of the picture', /url|svg/.test( d.mask.picMask ) && 1 === d.mask.blob, say( d.mask ) );
		check( 'site', 'Read More still cuts the text beside an icon', d.more.body?.h < 260 && d.more.body?.x > d.more.media?.r, say( d.more ) );

		// Hover: the box, and the picture or icon with it.
		await p.locator( '[data-id="icon"] .rf-ctx-heading' ).hover();
		await p.waitForTimeout( 700 );
		const hi = await look( p, 'icon' );
		check( 'hover', 'Box Hover: background and Hover Animation', 'rgb(213, 232, 224)' === hi.bg && 'none' !== hi.transform, say( [ hi.bg, hi.transform ] ) );
		check( 'hover', 'the icon takes its hover colour when the box is pointed at', 'rgb(179, 38, 30)' === hi.picBg, hi.picBg );
		await p.locator( '[data-id="image"] .rf-ctx-heading' ).hover();
		await p.waitForTimeout( 700 );
		check( 'hover', 'the picture too', near( Number( ( await look( p, 'image' ) ).picOpacity ), 0.5, 0.02 ), ( await look( p, 'image' ) ).picOpacity );
		await p.locator( '[data-id="mask"] .rf-ctx-heading' ).hover();
		await p.waitForTimeout( 700 );
		const off = ( await look( p, 'mask' ) ).picOpacity;
		await p.locator( '[data-id="mask"] .rf-ctx-media img' ).hover();
		await p.waitForTimeout( 700 );
		check( 'hover', '"Only the image or icon": the text does not start it, the picture does', '1' === off && near( Number( ( await look( p, 'mask' ) ).picOpacity ), 0.4, 0.02 ), off );

		for ( const name of [ 'tablet', 'phone' ] ) {
			const s = seen[ name ];
			check( name, 'nothing is wider than the screen', s.icon.overflow <= 0 && Object.values( s ).every( ( w ) => ! w.pic || w.pic.r <= sizes[ name ][ 0 ] + 1 ), say( [ s.icon.overflow, s.icon.wide ] ) );
		}
		check( 'tablet', 'Position stays beside the text', seen.tablet.icon.body?.x > seen.tablet.icon.media?.r && seen.tablet.image.media?.x > seen.tablet.image.body?.r - 1, say( seen.tablet.image ) );
		check( 'phone', 'the image or icon goes above the text by itself', [ 'icon', 'image', 'mask' ].every( ( id ) => seen.phone[ id ].body?.y >= seen.phone[ id ].media?.b ), say( seen.phone.image ) );

		// ------------------------------------------------------------ Edit Mode
		const a = await p.context().newPage();
		a.on( 'pageerror', ( e ) => errors.push( e.stack || e.message ) );
		a.on( 'response', ( r ) => 404 === r.status() && /globals/.test( r.url() ) && errors.push( `404 ${ decodeURIComponent( r.url() ).slice( -90 ) }` ) );
		a.on( 'console', ( m ) => m.text().startsWith( 'REJECTED ' ) && errors.push( m.text().slice( 0, 400 ) ) );
		await a.addInitScript( () => window.addEventListener( 'unhandledrejection', ( e ) => console.log( 'REJECTED ' + JSON.stringify( e.reason ) ) ) );
		await a.goto( `${ BASE }/wp-login.php` );
		await a.fill( '#user_login', 'admin' );
		await a.fill( '#user_pass', 'admin' );
		await Promise.all( [ a.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), a.click( '#wp-submit' ) ] );
		await a.goto( `${ BASE }/wp-admin/post.php?post=${ doc.id }&action=refraction`, { timeout: 120000 } );
		await a.waitForFunction( () => window.refraction && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '.refraction-panel-category' ), null, { timeout: 120000 } );
		await a.waitForTimeout( 2500 );
		const frame = a.frames().find( ( f ) => f !== a.mainFrame() && f.url().includes( 'refraction-preview' ) ) || a.frames()[ 1 ];
		const e1 = { icon: await look( frame, 'icon' ), image: await look( frame, 'image' ), mask: await look( frame, 'mask' ) };
		check( 'edit mode', 'the saved page shows the same icon and picture', 'div.media,div.body' === e1.icon.tags && near( e1.icon.pic?.w, 90 ) && near( e1.image.pic?.h, 220 ) && /rf-ib-float/.test( e1.image.picAnim ), say( e1.image ) );
		check( 'edit mode', 'Shape Mask and Deco Blob too', /url|svg/.test( e1.mask.picMask ) && 1 === e1.mask.blob, say( e1.mask ) );

		await a.evaluate( () => $e.run( 'panel/editor/open', { model: refraction.getContainer( 'none' ).model, view: refraction.getContainer( 'none' ).view } ) );
		await a.waitForTimeout( 900 );
		await a.locator( '.refraction-control-blocks .refraction-repeater-add' ).click();
		const offered = await a.evaluate( () => [ ...document.querySelectorAll( '.rf-ctx-add__item' ) ].map( ( b ) => b.textContent.trim() ) );
		check( 'panel', 'Add Content offers Image and Icon', offered.includes( 'Image' ) && offered.includes( 'Icon' ), say( offered ) );
		if ( offered.includes( 'Icon' ) ) {
			await a.locator( '.rf-ctx-add__item[data-type="icon"]' ).click();
		}
		await a.waitForTimeout( 2200 );
		const added = await look( frame, 'none' );
		const open = await a.evaluate( () => [ ...document.querySelectorAll( '.refraction-control-type-section.refraction-open, .refraction-control-type-section.e-open' ) ].filter( ( s ) => s.offsetParent ).map( ( s ) => s.textContent.trim() ).join( '|' ) );
		check( 'edit mode', 'choosing Icon puts one in at once and opens its settings', 'div.media,div.body' === added.tags && /Icon/.test( open ), say( [ added.tags, open ] ) );
		await a.screenshot( { path: join( SHOTS, 'panel-icon.png' ) } );

		const set = async ( settings, wait = 500 ) => {
			await a.evaluate( ( s ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( 'none' ), settings: s, options: { external: true } } ), settings );
			await a.waitForTimeout( wait );
			return look( frame, 'none' );
		};
		let s = await set( { position: 'inline-end', media_space: px( 44 ) }, 900 );
		check( 'edit mode', 'Position and Icon Spacing show at once', near( s.media?.x - s.body?.r, 44 ), say( s ) );
		s = await set( { ctx_box_bg_background: 'classic', ctx_box_bg_color: '#ffeecc', ctx_box_padding: all( 30 ), ctx_box_radius: all( 12 ) }, 900 );
		check( 'edit mode', 'Box background, padding and corners show at once', 'rgb(255, 238, 204)' === s.bg && '30px' === s.pad && '12px' === s.radius, say( s ) );
		s = await set( { ic_view: 'framed', media_icon_width: px( 120 ), media_icon_height: px( 64 ) }, 1800 );
		check( 'edit mode', 'icon View, Width and Height show at once', near( s.pic?.w, 120 ) && near( s.pic?.h, 64 ), say( s.pic ) );
		s = await set( { media_icon_width: px( 130 ), ic_view: 'default' }, 1800 );
		check( 'edit mode', 'without a frame, Width and Height size the symbol', near( s.glyph?.w, 130 ) && near( s.glyph?.h, 64 ), say( s.glyph ) );
		s = await set( { ic_icons_animation: 'spin' }, 1800 );
		check( 'edit mode', 'Icon Animation plays at once', /rf-ib-spin/.test( s.picAnim ), s.picAnim );
		s = await set( { media: 'image', im_image: image, im_width: px( 240 ) }, 2200 );
		check( 'edit mode', 'changing to an Image: 240 px wide', near( s.pic?.w, 240 ) && ! s.glyph, say( s.pic ) );
		s = await set( { im_height: px( 100 ), im_image_border_radius: all( 20 ), icons_animation: 'pulse' }, 1800 );
		check( 'edit mode', 'picture Height and Image Animation show at once', near( s.pic?.h, 100, 14 ) && /rf-ib-pulse/.test( s.picAnim ), say( [ s.pic, s.picAnim ] ) );
		s = await set( { im_rf_mask: 'blob-3' }, 1800 );
		check( 'edit mode', 'Shape Mask shows at once', /url|svg/.test( s.picMask ), s.picMask.slice( 0, 60 ) );
		await frame.locator( '[data-id="none"]' ).screenshot( { path: join( SHOTS, 'editor-image.png' ) } );

		await a.locator( '.refraction-panel-navigation-tab:has-text("Style")' ).first().click();
		await a.waitForTimeout( 700 );
		const sections = await a.evaluate( () => [ ...document.querySelectorAll( '.refraction-control-type-section' ) ].filter( ( x ) => x.offsetParent ).map( ( x ) => x.textContent.trim() ) );
		check( 'panel', 'Style starts with Box and has the picture\'s own settings, not the icon\'s', [ 'Box', 'Image', 'Image Animation' ].every( ( n ) => sections.some( ( x ) => x.startsWith( n ) ) ) && ! sections.some( ( x ) => /^Icon$/.test( x ) ), say( sections ) );
		await a.screenshot( { path: join( SHOTS, 'panel-style.png' ) } );
		await a.locator( '.refraction-panel-navigation-tab:has-text("Advanced")' ).first().click();
		await a.waitForTimeout( 700 );
		const field = await a.evaluate( () => {
			const i = [ ...document.querySelectorAll( '.refraction-control-dimension input' ) ].find( ( x ) => x.offsetParent ); return i && getComputedStyle( i ).appearance;
		} );
		check( 'panel', 'padding fields keep no room for the browser\'s arrows, so "128" can be read', 'textfield' === field, field );
		s = await set( { media: 'none' }, 1800 );
		check( 'edit mode', 'None again: as before', 'h2,p' === s.tags, s.tags );

		check( 'errors', 'no script errors', 0 === errors.length, errors.join( ' | ' ) );
		const php = logTail( logStart ).split( '\n' ).filter( ( l ) => /PHP (Fatal|Warning|Parse|Deprecated)/.test( l ) );
		check( 'errors', 'no PHP warnings or errors', 0 === php.length, php.slice( 0, 3 ).join( ' | ' ) );
	} finally {
		await browser.close();
		made.forEach( ( id ) => wp( [ 'post', 'delete', String( id ), '--force' ], { allowFail: true } ) );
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

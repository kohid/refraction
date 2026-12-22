#!/usr/bin/env node
/**
 * The pictures of the Animated Button's designs in the panel (0.199.0): each design drawn by the widget itself, at rest
 * above and pointed at below, saved as assets/images/animated-button/<design>.webp. Run it after a design's look changes,
 * on a test site with the new build, then build again.
 *
 * Usage: node scripts/make-animated-button-pictures.mjs --site DIR --port N
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/dt-site' );
const PORT = arg( 'port', '8791' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const ROOT = join( dirname( fileURLToPath( import.meta.url ) ), '..' );
const OUT = join( ROOT, 'assets/images/animated-button' );
const wp = ( args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const php = readFileSync( join( ROOT, 'modules/animated-button/widgets/animated-button.php' ), 'utf8' );
const designs = [ ...php.slice( php.indexOf( 'const DESIGNS' ), php.indexOf( '];', php.indexOf( 'const DESIGNS' ) ) ).matchAll( /'([a-z-]+)' => \[/g ) ].map( ( m ) => m[ 1 ] );

const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', '--post_title=Pictures', '--porcelain' ] );
const elements = designs.map( ( design, i ) => ( { id: `pic${ String( i ).padStart( 4, '0' ) }`, elType: 'widget', widgetType: 'refraction-animated-button', settings: { design, text: 'Button', align: 'center', ...( 'outline-wipe' === design ? { typography_typography: 'custom', typography_font_size: { unit: 'px', size: 24 } } : {} ) }, elements: [] } ) );
wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' ] );
wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( [ { id: 'picbox1', elType: 'container', settings: { flex_gap: { unit: 'px', size: 60, column: '60', row: '60' }, padding: { unit: 'px', top: '60', right: '20', bottom: '60', left: '20', isLinked: false } }, elements } ] ) ] );
wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
mkdirSync( OUT, { recursive: true } );

const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
const p = await ( await browser.newContext( { viewport: { width: 800, height: 700 }, deviceScaleFactor: 2 } ) ).newPage();
const sheet = await browser.newPage();

await p.goto( `http://127.0.0.1:${ PORT }/?page_id=${ id }` );
await p.addStyleTag( { content: 'html, body { background: #f3f4f7 !important; }' } );
await p.waitForTimeout( 800 );

for ( let i = 0; i < designs.length; i++ ) {
	const button = p.locator( `.refraction-element-pic${ String( i ).padStart( 4, '0' ) } .rf-ab__btn` );
	const shots = [];

	await button.scrollIntoViewIfNeeded();

	for ( const pointed of [ false, true ] ) {
		await p.mouse.move( 2, 2 );
		await p.waitForTimeout( 100 );

		const box = await button.boundingBox();

		if ( pointed ) {
			await button.hover();
			await p.waitForTimeout( 'shine' === designs[ i ] ? 450 : 750 );
		}

		// The same middle and frame for both.
		const w = Math.max( 180, box.width + 24 );
		const h = 76;
		shots.push( ( await p.screenshot( { clip: { x: box.x + ( ( box.width - w ) / 2 ), y: box.y + ( ( box.height - h ) / 2 ), width: w, height: h } } ) ).toString( 'base64' ) );
	}

	const url = await sheet.evaluate( async ( pictures ) => {
		const [ W, H ] = [ 264, 224 ];
		const canvas = Object.assign( document.createElement( 'canvas' ), { width: W, height: H } );
		const c = canvas.getContext( '2d' );
		c.fillStyle = '#f3f4f7';
		c.fillRect( 0, 0, W, H );
		c.imageSmoothingQuality = 'high';
		for ( const [ n, data ] of pictures.entries() ) {
			const img = new Image();
			img.src = 'data:image/png;base64,' + data;
			await img.decode();
			const k = Math.min( W / img.width, ( H / 2 ) / img.height );
			c.drawImage( img, ( W - ( img.width * k ) ) / 2, ( n * H / 2 ) + ( ( ( H / 2 ) - ( img.height * k ) ) / 2 ), img.width * k, img.height * k );
		}
		return canvas.toDataURL( 'image/webp', 0.86 );
	}, shots );

	writeFileSync( join( OUT, `${ designs[ i ] }.webp` ), Buffer.from( url.split( ',' )[ 1 ], 'base64' ) );
}

await browser.close();
wp( [ 'post', 'delete', id, '--force' ] );
process.stdout.write( `${ designs.length } pictures in ${ OUT }\n` );

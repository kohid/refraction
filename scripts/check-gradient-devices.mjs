#!/usr/bin/env node
/**
 * A gradient with another angle or other places on a phone (SQLite test site with a running server, Chromium):
 * the phone's gradient shows on the site and in Edit Mode, with the desktop's colors when the phone has none of its own.
 *
 * Usage: node scripts/check-gradient-devices.mjs --site DIR --port N
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const BASE = `http://127.0.0.1:${ arg( 'port', '8986' ) }`;
const php = ( code ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' ), `--path=${ join( arg( 'site', '' ), 'wordpress' ) }`, '--allow-root', '--user=1', 'eval', code ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
let failures = 0;
const check = ( name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass ? '' : ` -- ${ JSON.stringify( evidence ).slice( 0, 400 ) }` }` );
};
const u = ( size, unit = '%' ) => ( { unit, size, sizes: [] } );
const gradient = ( p, more = {} ) => ( {
	min_height: u( 120, 'px' ),
	[ `${ p }_background` ]: 'gradient', [ `${ p }_color` ]: '#FF0000', [ `${ p }_color_stop` ]: u( 30 ), [ `${ p }_color_stop_mobile` ]: u( 40 ),
	[ `${ p }_color_b` ]: '#0000FF', [ `${ p }_color_b_stop` ]: u( 50 ), [ `${ p }_color_b_stop_mobile` ]: u( 60 ),
	[ `${ p }_gradient_angle` ]: u( 90, 'deg' ), [ `${ p }_gradient_angle_mobile` ]: u( 10, 'deg' ), ...more,
} );
const box = ( id, settings ) => ( { id, elType: 'container', settings, elements: [] } );
const elements = [
	box( 'grd0001', gradient( 'background' ) ),
	box( 'grd0002', gradient( 'background_overlay' ) ),
	box( 'grd0003', gradient( 'background', { background_color: '', __globals__: { background_color: 'globals/colors?id=primary' } } ) ),
	box( 'grd0004', gradient( 'background', { background_color_mobile: '#00FF00' } ) ),
	box( 'grd0005', gradient( 'background', { background_color_tablet: '#FFFF00' } ) ),
	// Only one thing changed for phones: as the panel saves it, the others hold a unit and no size (0.222.0).
	box( 'grd0006', gradient( 'background', { background_color_stop_mobile: u( '' ), background_color_b_stop_mobile: u( '' ) } ) ),
	box( 'grd0007', gradient( 'background', { background_gradient_angle_mobile: u( '', 'deg' ) } ) ),
	box( 'grd0008', gradient( 'background', { background_color_stop_tablet: u( 20 ), background_color_stop_mobile: u( '' ), background_color_b_stop_mobile: u( '' ) } ) ),
];
const id = php( `$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Gradient devices' ] ); update_post_meta( $id, '_refraction_edit_mode', 'builder' );
update_post_meta( $id, '_refraction_data', wp_slash( base64_decode( '${ Buffer.from( JSON.stringify( elements ) ).toString( 'base64' ) }' ) ) ); echo $id;` );
const look = () => [ 1, 2, 3, 4, 5, 6, 7, 8 ].map( ( n ) => {
	const e = document.querySelector( `.refraction-element-grd000${ n }` );

	return getComputedStyle( e, 2 === n ? '::before' : null ).backgroundImage;
} );
const test = ( where, wide, phone ) => {
	check( `${ where } / desktop: its own angle and places`, wide.every( ( g ) => /\(90deg, .* 30%, .* 50%\)/.test( g ) ), wide );
	check( `${ where } / phone: background with the phone's angle and places, the desktop's colors`, /\(10deg, rgb\(255, 0, 0\) 40%, rgb\(0, 0, 255\) 60%\)/.test( phone[ 0 ] ), phone[ 0 ] );
	check( `${ where } / phone: overlay the same`, /\(10deg, rgb\(255, 0, 0\) 40%, rgb\(0, 0, 255\) 60%\)/.test( phone[ 1 ] ), phone[ 1 ] );
	check( `${ where } / phone: a Global Color stays`, /\(10deg, rgb.* 40%, rgb\(0, 0, 255\) 60%\)/.test( phone[ 2 ] ) && phone[ 2 ].match( /rgb\([^)]*\)/ )[ 0 ] === wide[ 2 ].match( /rgb\([^)]*\)/ )?.[ 0 ], [ wide[ 2 ], phone[ 2 ] ] );
	check( `${ where } / phone: its own color wins`, /\(10deg, rgb\(0, 255, 0\) 40%/.test( phone[ 3 ] ), phone[ 3 ] );
	check( `${ where } / phone: the tablet's color comes before the desktop's`, /\(10deg, rgb\(255, 255, 0\) 40%/.test( phone[ 4 ] ), phone[ 4 ] );
	check( `${ where } / phone: only the angle changed, the desktop's places stay`, /\(10deg, rgb\(255, 0, 0\) 30%, rgb\(0, 0, 255\) 50%\)/.test( phone[ 5 ] ), phone[ 5 ] );
	check( `${ where } / phone: only the places changed, the desktop's angle stays`, /\(90deg, rgb\(255, 0, 0\) 40%, rgb\(0, 0, 255\) 60%\)/.test( phone[ 6 ] ), phone[ 6 ] );
	check( `${ where } / phone: the tablet's place comes before the desktop's`, /\(10deg, rgb\(255, 0, 0\) 20%, rgb\(0, 0, 255\) 50%\)/.test( phone[ 7 ] ), phone[ 7 ] );
};
const browser = await chromium.launch( { executablePath: arg( 'chromium', '/opt/pw-browsers/chromium' ) } );

try {
	const page = await browser.newPage( { viewport: { width: 1280, height: 900 } } );

	await page.goto( `${ BASE }/?page_id=${ id }` );

	// Pictures and gradients far down wait until they are seen.
	for ( let i = 0; i < 10; i++ ) {
		await page.mouse.wheel( 0, 400 );
		await page.waitForTimeout( 250 );
	}

	const wide = await page.evaluate( look );

	await page.setViewportSize( { width: 390, height: 844 } );
	test( 'Site', wide, await page.evaluate( look ) );

	await page.setViewportSize( { width: 1440, height: 900 } );
	await page.goto( `${ BASE }/wp-login.php` );
	await page.fill( '#user_login', 'admin' );
	await page.fill( '#user_pass', 'admin' );
	await page.click( '#wp-submit' );
	await page.waitForLoadState();
	await page.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction` );
	await page.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length >= 8, null, { timeout: 90000 } );

	const frame = page.frame( { name: 'refraction-preview-iframe' } ) || page.frames().find( ( f ) => f.url().includes( 'refraction-preview' ) );

	await frame.waitForSelector( '.refraction-element-grd0008' );
	await page.waitForTimeout( 2000 );

	// Drawn by the editor itself, not by the saved file.
	await page.evaluate( () => refraction.documents.getCurrent().container.children.forEach( ( c ) => c.render?.() ) );

	const wideEdit = await frame.evaluate( look );

	await page.evaluate( () => refraction.changeDeviceMode( 'mobile' ) );
	await page.waitForTimeout( 1500 );
	test( 'Edit Mode', wideEdit, await frame.evaluate( look ) );
} finally {
	await browser.close();
	php( `wp_delete_post( ${ id }, true );` );
}

console.log( failures ? `${ failures } failed` : 'All passed' );
process.exit( failures ? 1 : 0 );

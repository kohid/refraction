#!/usr/bin/env node
/**
 * Price Table > Box > Alignment (0.217.0): the price and the list follow it like the words, on the site and in Edit Mode
 * (the same CSS). Usage: node scripts/check-price-table-align.mjs --site DIR --port N
 */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const { chromium } = createRequire( import.meta.url )( 'playwright' );
const arg = ( name, or ) => ( process.argv.includes( `--${ name }` ) ? process.argv[ process.argv.indexOf( `--${ name }` ) + 1 ] : or );
const php = ( code ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', '/tmp/rsite-dl/wpcli.phar', `--path=${ join( arg( 'site' ), 'wordpress' ) }`, '--allow-root', 'eval', code ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ).trim();
let failures = 0;
const check = ( name, pass, evidence ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass ? '' : ` -- ${ JSON.stringify( evidence ) }` }` );
};
const table = ( id, align ) => ( { id, elType: 'widget', widgetType: 'refraction-price-table', elements: [], settings: { heading: 'Plan', price: '29', period: 'a month', features_list: [ { _id: 'a1', item_text: 'One', item_included: 'yes' } ], ...( align ? { box_align: align } : {} ) } } );
const data = [ { id: 'pta0000', elType: 'container', settings: {}, elements: [ table( 'pta0001', '' ), table( 'pta0002', 'left' ), table( 'pta0003', 'right' ) ] } ];
const id = php( `$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Price table align' ] ); update_post_meta( $id, '_refraction_edit_mode', 'builder' ); update_post_meta( $id, '_refraction_template_type', 'wp-page' ); update_post_meta( $id, '_wp_page_template', 'refraction_canvas' ); update_post_meta( $id, '_refraction_data', wp_slash( base64_decode( '${ Buffer.from( JSON.stringify( data ) ).toString( 'base64' ) }' ) ) ); echo $id;` );
const browser = await chromium.launch( existsSync( '/opt/pw-browsers/chromium' ) ? { executablePath: '/opt/pw-browsers/chromium' } : {} );
try {
	for ( const width of [ 1280, 390 ] ) {
		const p = await browser.newPage( { viewport: { width, height: 900 } } );
		await p.goto( `http://127.0.0.1:${ arg( 'port', '8777' ) }/?page_id=${ id }`, { waitUntil: 'load' } );
		// How far the first and last thing on each line is from the edges of that line.
		const room = await p.evaluate( () => Object.fromEntries( [ 'pta0001', 'pta0002', 'pta0003' ].map( ( w ) => [ w, [ '.refraction-price-table__price-wrap', '.refraction-price-table__feature' ].map( ( s ) => {
			const line = document.querySelector( `[data-id="${ w }"] ${ s }` );
			const css = getComputedStyle( line );
			const box = line.getBoundingClientRect();
			const range = document.createRange();
			range.selectNodeContents( line );
			if ( line.querySelector( '.refraction-price-table__price' ) ) {
				range.selectNode( line.querySelector( '.refraction-price-table__price' ) ); // The period has a line of its own.
			}
			const inside = range.getBoundingClientRect();
			return [ inside.left - box.left - parseFloat( css.paddingLeft ), box.right - inside.right - parseFloat( css.paddingRight ) ].map( Math.round );
		} ) ] ) ) );
		check( `${ width }: centered as before when nothing is chosen`, room.pta0001.every( ( [ l, r ] ) => Math.abs( l - r ) < 3 && l > 5 ), room.pta0001 );
		check( `${ width }: left: the price and the list start at the left`, room.pta0002.every( ( [ l, r ] ) => l < 2 && r > 5 ), room.pta0002 );
		check( `${ width }: right: they end at the right`, room.pta0003.every( ( [ l, r ] ) => r < 2 && l > 5 ), room.pta0003 );
	}
} finally {
	await browser.close();
	php( `wp_delete_post( ${ id }, true );` );
}
console.log( failures ? `\n${ failures } failed` : '\nAll passed' );
process.exit( failures ? 1 : 0 );

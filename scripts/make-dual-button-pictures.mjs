#!/usr/bin/env node
/**
 * The pictures of the Dual Button's looks in the panel (0.233.0): each look drawn by the widget itself, at rest above
 * and with the second button pointed at below, saved as assets/images/dual-button/<look>.webp. Run it after a look
 * changes, on a test site with the new build, then build again.
 *
 * Usage: node scripts/make-dual-button-pictures.mjs --site DIR --port N
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { kit, box, widget, sleep } from './lib/page-check.mjs';

const t = kit( 'dual-button-pictures' );
const OUT = new URL( '../assets/images/dual-button/', import.meta.url );
const php = readFileSync( new URL( '../modules/dual-button/classes/looks.php', import.meta.url ), 'utf8' );
const looks = [ ...php.matchAll( /^\t\t\t'([a-z-]+)' => \[/gm ) ].map( ( m ) => m[ 1 ] );
const [ W, H ] = [ 264, 224 ];

mkdirSync( OUT, { recursive: true } );

await t.run( async () => {
	const all = looks.map( ( look, i ) => widget( `pic${ String( i ).padStart( 4, '0' ) }`, 'refraction-dual-button', { look, main_color: '#2F5BEA', align: 'center', btn_text: 'Start', btn2_text: 'More', ...( 'store' === look ? { btn_note: 'Get it on', btn2_note: 'Find it on' } : {} ) } ) );
	const p = await t.site( t.page( [ box( 'picbox1', all, { flex_gap: { unit: 'px', size: 60, column: '60', row: '60' } } ) ] ), { viewport: { width: 700, height: 700 }, deviceScaleFactor: 2 } );
	const sheet = await t.tab();

	await p.addStyleTag( { content: 'html, body { background: #f3f4f7 !important; color: #1f2430; font-family: sans-serif; } .refraction-button { font-family: sans-serif !important; font-weight: 600 !important; }' } );
	await sleep( 800 );

	for ( const [ i, look ] of looks.entries() ) {
		const row = p.locator( `.refraction-element-pic${ String( i ).padStart( 4, '0' ) } .rf-db__row` );
		const shots = [];

		await row.scrollIntoViewIfNeeded();

		for ( const pointed of [ false, true ] ) {
			await p.mouse.move( 2, 2 );
			await sleep( 500 );
			const at = await row.boundingBox();

			if ( pointed ) {
				await row.locator( '.is-2 .refraction-button' ).hover();
				await sleep( 700 );
			}

			const w = Math.max( 200, at.width + 20 );
			const h = w * H / 2 / W;
			shots.push( ( await p.screenshot( { clip: { x: at.x + ( ( at.width - w ) / 2 ), y: at.y + ( ( at.height - h ) / 2 ), width: w, height: h } } ) ).toString( 'base64' ) );
		}

		const url = await sheet.evaluate( async ( [ pictures, width, height ] ) => {
			const canvas = Object.assign( document.createElement( 'canvas' ), { width, height } );
			const c = canvas.getContext( '2d' );
			c.imageSmoothingQuality = 'high';

			for ( const [ n, data ] of pictures.entries() ) {
				const img = new Image();
				img.src = 'data:image/png;base64,' + data;
				await img.decode();
				c.drawImage( img, 0, n * height / 2, width, height / 2 );
			}

			return canvas.toDataURL( 'image/webp', 0.86 );
		}, [ shots, W, H ] );

		writeFileSync( new URL( `${ look }.webp`, OUT ), Buffer.from( url.split( ',' )[ 1 ], 'base64' ) );
	}

	t.check( 'pictures', `${ looks.length } made`, true );
} );

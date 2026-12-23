#!/usr/bin/env node
/**
 * Draws the small pictures of the Live Background picker with the looks themselves (assets/images/live-background/*.webp).
 * Run it after a look was added or changed. Usage: node scripts/live-background-pictures.mjs
 */
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( import.meta.url )( 'playwright' );
const root = fileURLToPath( new URL( '../modules/live-background/assets/js/', import.meta.url ) );
const out = fileURLToPath( new URL( '../assets/images/live-background/', import.meta.url ) );
const server = createServer( ( q, r ) => {
	if ( '/' === q.url ) {
		r.setHeader( 'content-type', 'text/html' );
		r.end( '<!doctype html>' );
		return;
	}

	if ( /favicon/.test( q.url ) ) {
		r.statusCode = 404;
		r.end();
		return;
	}

	r.setHeader( 'content-type', 'text/javascript' );
	r.end( readFileSync( root + q.url.slice( 1 ).replace( /(\.js)?$/, '.js' ) ) );
} ).listen( 0 );
const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist' ] } );
const page = await browser.newPage();

mkdirSync( out, { recursive: true } );
await page.goto( `http://127.0.0.1:${ server.address().port }/` );

const pictures = await page.evaluate( async () => {
	// Served by the little server above.
	const load = ( file ) => import( file );
	const { Painter } = await load( '/painter.js' );
	const { LOOKS } = await load( '/looks.js' );
	const painter = new Painter( () => {} );
	const sets = {
		lagoon: [ '#0B3C5D', '#1B98A6', '#8FE3CF', '#F4F9E9' ],
		blossom: [ '#D24F7E', '#F08DAF', '#F9BDD1', '#FFE8F0' ],
		snow: [ '#8DB8DE', '#BBD7F0', '#E3F0FB', '#FFFFFF' ],
		dusk: [ '#1D1B4C', '#6B4FA0', '#E2789B', '#FFC9A3' ],
		ember: [ '#3B0A1E', '#C8344B', '#FF8A4C', '#FFD9A0' ],
	};
	// Look => its colors, what lies under it, size, how much, start.
	const how = {
		soft: [ 'dusk', '#fff', 0.42, 0.5, 41.7 ],
		silk: [ 'ember', '#fff', 0.5, 0.5, 12.3 ],
		fog: [ 'lagoon', '#0c2733', 0.4, 0.75, 41.7 ],
		waves: [ 'lagoon', '#fff', 0.4, 0.5, 12.3 ],
		particles: [ 'ember', '#160d1f', 1, 1, 12.3 ],
		petals: [ 'blossom', '#fdf3f6', 0.8, 0.9, 41.7 ],
		snow: [ 'snow', '#16324f', 0.7, 1, 23.4 ],
		lines: [ 'lagoon', '#0c2733', 0.42, 0.35, 12.3 ],
		lights: [ 'lagoon', '#07131f', 0.42, 0.5, 12.3 ],
		drops: [ 'dusk', '#f1edf7', 0.8, 0.45, 41.7 ],
	};
	const w = 240;
	const h = 150;

	return Object.fromEntries( Object.keys( LOOKS ).map( ( look ) => {
		const [ set, under, size, amount, seed ] = how[ look ];
		const drawn = Object.assign( document.createElement( 'canvas' ), { width: w, height: h } );
		const all = Object.assign( document.createElement( 'canvas' ), { width: w, height: h } );
		const colors = sets[ set ].map( ( c ) => [ 1, 3, 5 ].map( ( i ) => parseInt( c.slice( i, i + 2 ), 16 ) / 255 ) );

		painter.draw( { look, context: drawn.getContext( '2d' ), width: w, height: h, ratio: 1, box: { w, h }, pointer: { x: 0, y: 0, power: 0 }, angle: Math.PI / 2, time: LOOKS[ look ].moment, size, amount, seed, colors } );

		const c = all.getContext( '2d' );

		c.fillStyle = under;
		c.fillRect( 0, 0, w, h );
		c.drawImage( drawn, 0, 0 );

		return [ look, all.toDataURL( 'image/webp', 0.82 ).split( ',' )[ 1 ] ];
	} ) );
} );

for ( const [ look, data ] of Object.entries( pictures ) ) {
	writeFileSync( `${ out }${ look }.webp`, Buffer.from( data, 'base64' ) );
}

await browser.close();
server.close();
console.log( `${ Object.keys( pictures ).length } pictures written` );

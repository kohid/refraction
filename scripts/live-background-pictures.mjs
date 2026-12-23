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

// The looks' own colors, as the stylesheet has them.
const css = readFileSync( root + '../scss/frontend.scss', 'utf8' );
const own = Object.fromEntries( [ ...css.matchAll( /^\t(\w+): \((#\w+), (#\w+), (#\w+), (#\w+)\)/gm ) ].map( ( m ) => [ m[ 1 ], m.slice( 2, 6 ) ] ) );

const pictures = await page.evaluate( async ( theirs ) => {
	// Served by the little server above.
	const load = ( file ) => import( file );
	const { Painter } = await load( '/painter.js' );
	const { LOOKS } = await load( '/looks.js' );
	const painter = new Painter( () => {} );
	const sets = {
		lagoon: [ '#0B3C5D', '#1B98A6', '#8FE3CF', '#F4F9E9' ],
		...theirs,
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
		petals: [ 'petals', '#fdf3f6', 0.8, 0.9, 41.7 ],
		snow: [ 'snow', '#16324f', 0.7, 1, 23.4 ],
		lines: [ 'lagoon', '#0c2733', 0.42, 0.35, 12.3 ],
		lights: [ 'lagoon', '#07131f', 0.42, 0.5, 12.3 ],
		drops: [ 'dusk', '#f1edf7', 0.8, 0.45, 41.7 ],
		fluted: [ 'fluted', '', 0.5, 0.5, 41.7 ],
		riso: [ 'riso', '', 0.9, 0.5, 41.7 ],
		dots: [ 'dots', '', 0.5, 0.7, 23.4 ],
		halftone: [ 'halftone', '', 0.6, 0.42, 12.3 ],
		holo: [ 'holo', '', 0.5, 0.35, 41.7 ],
		caustics: [ 'caustics', '', 0.45, 0.5, 41.7 ],
		metal: [ 'metal', '', 0.55, 0.6, 12.3 ],
		stars: [ 'stars', '', 0.9, 0.9, 12.3 ],
		bokeh: [ 'bokeh', '', 0.4, 1, 23.4 ],
		ascii: [ 'ascii', '', 0.95, 0.6, 41.7 ],
		pixels: [ 'pixels', '', 0.45, 0.7, 41.7 ],
		topo: [ 'topo', '', 0.45, 0.4, 41.7 ],
	};
	const w = 240;
	const h = 150;

	return Object.fromEntries( Object.keys( LOOKS ).map( ( look ) => {
		const [ set, under, size, amount, seed ] = how[ look ] || [ look, '', 0.6, 0.5, 41.7 ];
		const drawn = Object.assign( document.createElement( 'canvas' ), { width: w, height: h } );
		const all = Object.assign( document.createElement( 'canvas' ), { width: w, height: h } );
		const colors = sets[ set ].map( ( c ) => [ 1, 3, 5 ].map( ( i ) => parseInt( c.slice( i, i + 2 ), 16 ) / 255 ) );

		painter.draw( { look, context: drawn.getContext( '2d' ), width: w, height: h, ratio: 1, box: { w, h }, pointer: { x: 0, y: 0, power: 0 }, angle: 'rays' === look ? -Math.PI / 2 : Math.PI / 2, ground: 1, time: LOOKS[ look ].moment, size, amount, seed, colors } );

		const c = all.getContext( '2d' );

		c.fillStyle = under || '#fff';
		c.fillRect( 0, 0, w, h );
		c.drawImage( drawn, 0, 0 );

		return [ look, all.toDataURL( 'image/webp', 0.82 ).split( ',' )[ 1 ] ];
	} ) );
}, own );

for ( const [ look, data ] of Object.entries( pictures ) ) {
	writeFileSync( `${ out }${ look }.webp`, Buffer.from( data, 'base64' ) );
}

await browser.close();
server.close();
console.log( `${ Object.keys( pictures ).length } pictures written` );

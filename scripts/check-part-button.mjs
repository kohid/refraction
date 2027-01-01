#!/usr/bin/env node
/**
 * A widget's button drawn as a real <button> (Part_Render) looks like the Button widget's link when the theme has no
 * style for buttons: no border of the browser, the page's font. A theme that styles buttons, and the widget's own
 * border settings, keep their say. Needs the built styles, no site.
 *
 * Usage: node scripts/check-part-button.mjs
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( import.meta.url )( 'playwright' );
const ROOT = join( dirname( fileURLToPath( import.meta.url ) ), '..' );
const css = readFileSync( join( ROOT, 'build/assets/css/frontend.min.css' ), 'utf8' );
const inside = '<span class="refraction-button-content-wrapper"><span class="refraction-button-text">Book a room</span></span>';
const look = ( id, extra = '' ) => page.evaluate( ( [ i, x ] ) => {
	document.querySelector( '#extra' ).textContent = x;
	const c = getComputedStyle( document.getElementById( i ) );
	return { border: c.borderTopWidth, font: c.fontFamily, height: document.getElementById( i ).getBoundingClientRect().height };
}, [ id, extra ] );
let failures = 0;
const check = ( name, pass, evidence ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass ? '' : ` -- ${ JSON.stringify( evidence ) }` }` );
};
const browser = await chromium.launch( { executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium' } );
const page = await browser.newPage();
await page.setContent( `<style>body{font-family:Georgia}${ css }*{transition:none!important}</style><style id="extra"></style><a id="a" class="refraction-button refraction-size-sm">${ inside }</a> <button id="b" type="button" class="refraction-button refraction-size-sm">${ inside }</button>` );
const link = await look( 'a' );
const button = await look( 'b' );
check( 'without a theme style the button has no border of the browser', '0px' === button.border, button );
check( 'and the font of the page', button.font === link.font, button );
check( 'it is as high as the same button drawn as a link', 1 > Math.abs( button.height - link.height ), { button, link } );
check( 'a theme that gives buttons a border keeps it', '3px' === ( await look( 'b', 'button{border:3px solid red}' ) ).border );
check( 'so does the widget\'s own border', '4px' === ( await look( 'b', '.x .refraction-button,.refraction-button{border-style:solid;border-width:4px}' ) ).border );
await browser.close();
console.log( failures ? `${ failures } failed` : 'All passed' );
process.exit( failures ? 1 : 0 );

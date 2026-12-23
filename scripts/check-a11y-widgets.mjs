#!/usr/bin/env node
/*
 * Accessibility of the widgets' own markup (0.204.0-foundation.11): the faults axe found in the whole-plugin QA stay fixed.
 * One saved page with the widgets that had them, read with axe at 1280 and 390 px, plus the arrow keys and roles of Tabs.
 *
 *   node scripts/check-a11y-widgets.mjs --site /tmp/s --port 8777 [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const { chromium } = createRequire( import.meta.url )( 'playwright' );
const arg = ( n, d ) => { const i = process.argv.indexOf( n ); return i > 0 ? process.argv[ i + 1 ] : d; };
const SITE = arg( '--site', '/tmp/refraction-menu-site' );
const BASE = `http://127.0.0.1:${ arg( '--port', '8777' ) }`;
const SHOTS = arg( '--shots', '/tmp/a11y-widgets' );
mkdirSync( SHOTS, { recursive: true } );

let failed = 0;
const check = ( where, name, ok, detail = '' ) => { if ( ! ok ) { failed++; } console.log( `${ ok ? 'ok   ' : 'FAIL ' } ${ where } / ${ name }${ ok || ! detail ? '' : ` -- ${ detail }` }` ); };
const wp = ( code ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', process.env.WPCLI || '/tmp/rsite-dl/wpcli.phar', `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', 'eval', code ], { encoding: 'utf8' } ).trim();

const el = ( id, widgetType, settings = {} ) => ( { id, elType: 'widget', widgetType, settings, elements: [] } );
const widgets = [
	el( 'a11ytab', 'tabs' ),
	el( 'a11yacc', 'accordion' ),
	el( 'a11ytog', 'toggle' ),
	el( 'a11ytbl', 'refraction-data-table' ),
	el( 'a11ysta', 'refraction-stat-card' ),
	el( 'a11ynav', 'refraction-nav-menu' ),
	el( 'a11ybar', 'floating-bars-var-1' ),
	el( 'a11ybld', 'build-scene' ),
];
const form = [ el( 'a11ysum', 'rfb-summary' ), el( 'a11yitm', 'rfb-itemization' ) ];
const page = ( title, els ) => Number( wp( `$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => '${ title }' ] );
	update_post_meta( $id, '_refraction_edit_mode', 'builder' ); update_post_meta( $id, '_refraction_template_type', 'wp-page' ); update_post_meta( $id, '_wp_page_template', 'refraction_canvas' );
	update_post_meta( $id, '_refraction_data', wp_slash( base64_decode( '${ Buffer.from( JSON.stringify( [ { id: 'a11yroot', elType: 'container', settings: {}, elements: els } ] ) ).toString( 'base64' ) }' ) ) ); echo $id;` ) );

const RULES = [ 'aria-allowed-attr', 'aria-required-children', 'aria-required-parent', 'aria-valid-attr-value', 'aria-prohibited-attr', 'aria-progressbar-name', 'definition-list', 'dlitem', 'button-name', 'frame-title', 'target-size' ];
const axe = readFileSync( new URL( '../node_modules/axe-core/axe.min.js', import.meta.url ), 'utf8' );
let browser;

try {
	const ids = { widgets: page( 'A11y widgets', widgets ), form: page( 'A11y form', form ) };

	// The words a sound player's frame is announced with (the oEmbed answer's title) survive our filter. No network needed.
	const frame = wp( `ob_start(); \\Refraction\\Utils::print_wp_kses_extended( '<iframe title="A song" src="https://example.com/x" onload="x()"></iframe>', [ 'iframe' ] ); echo ob_get_clean();` );
	check( 'site', 'Audio: the frame keeps its title, and nothing unsafe', /title="A song"/.test( frame ) && ! /onload/.test( frame ), frame );

	browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] } );
	for ( const [ name, id ] of Object.entries( ids ) ) {
		for ( const width of [ 1280, 390 ] ) {
			const p = await browser.newPage( { viewport: { width, height: 900 }, deviceScaleFactor: 1 } );
			await p.goto( `${ BASE }/?page_id=${ id }`, { waitUntil: 'load' } );
			await p.waitForTimeout( 2500 );
			await p.addScriptTag( { content: axe } );
			const found = await p.evaluate( ( rules ) => window.axe.run( '[data-id="a11yroot"]', { runOnly: { type: 'rule', values: rules } } ).then( ( r ) => r.violations.map( ( v ) => `${ v.id }: ${ v.nodes.map( ( n ) => n.html.slice( 0, 90 ) ).join( ' , ' ) }` ) ), RULES );
			for ( const rule of RULES ) {
				const hit = found.find( ( f ) => f.startsWith( rule + ':' ) );
				check( `${ name } ${ width }`, rule, ! hit, hit );
			}
			await p.screenshot( { path: join( SHOTS, `${ name }-${ width }.png` ), fullPage: true } );

			if ( 'widgets' === name ) {
				// Classic Tabs: side by side they are tabs, on a phone they open and close like buttons.
				const kind = 390 === width ? 'mobile' : 'desktop';
				const second = p.locator( `[data-id="a11ytab"] .refraction-tab-${ kind }-title[data-tab="2"]` );
				await p.locator( `[data-id="a11ytab"] .refraction-tab-${ kind }-title[data-tab="1"]` ).focus();
				await p.keyboard.press( 390 === width ? 'ArrowDown' : 'ArrowRight' );
				check( `widgets ${ width }`, 'Tabs: the arrow key goes to the next title', await second.evaluate( ( e ) => e === document.activeElement ) );
				await p.keyboard.press( 'Enter' );
				await p.waitForTimeout( 500 );
				const state = await second.evaluate( ( e ) => ( { role: e.getAttribute( 'role' ), selected: e.getAttribute( 'aria-selected' ), expanded: e.getAttribute( 'aria-expanded' ), shown: document.getElementById( e.getAttribute( 'aria-controls' ) ).offsetHeight > 0 } ) );
				check( `widgets ${ width }`, 'Tabs: Enter opens it and says so', state.shown && 'true' === state.expanded && ( 390 === width ? 'button' === state.role && null === state.selected : 'tab' === state.role && 'true' === state.selected ), JSON.stringify( state ) );
			}
			await p.close();
		}
	}
} catch ( e ) {
	check( 'script', e.message.split( '\n' )[ 0 ], false );
} finally {
	await browser?.close();
}
console.log( failed ? `\n${ failed } failed` : '\nAll passed' );
process.exit( failed ? 1 : 0 );

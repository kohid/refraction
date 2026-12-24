#!/usr/bin/env node
/**
 * Part styles (modules/part-styles): every setting on the list is there, is set on a page, and changes the part it
 * names, at rest and on hover, over the widget's own styles; the editor shows a change at once.
 *
 * Usage: node scripts/check-part-styles.mjs --site DIR --port N [--copy PAGE,PAGE] [--only widget] [--shots DIR]
 * --copy: pages with widgets that need a record (check-edit-and-site.mjs --preset records leaves one).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/refraction-test-site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8777' ) }`;
const SHOTS = arg( 'shots', '/tmp/part-styles' );
const OUT = `${ tmpdir() }/part-styles-${ arg( 'port', '8777' ) }.json`;
mkdirSync( SHOTS, { recursive: true } );

execFileSync( 'php', [ '-d', 'memory_limit=2G', '/tmp/rsite-dl/wpcli.phar', '--allow-root', `--path=${ SITE }/wordpress`, 'eval-file', fileURLToPath( new URL( 'audit-settings/styling-dump.php', import.meta.url ) ), OUT, '24', 'styled', arg( 'copy', '' ) ], { stdio: 'pipe' } );
const { parts, pages } = JSON.parse( readFileSync( OUT, 'utf8' ) );
let bad = 0;
const say = ( ok, name, extra = '' ) => {
	bad += ok ? 0 : 1;
	console.log( `${ ok ? 'ok   ' : 'FAIL ' } ${ name }${ ok || ! extra ? '' : ` -- ${ extra }` }` );
};

const REST = {
	font: [ [ 'fontSize', '23px' ] ],
	color: [ [ 'color', 'rgb(18, 0, 52)' ] ],
	background: [ [ 'backgroundColor', 'rgb(160, 254, 18)' ], [ 'backgroundImage', 'none' ] ],
	border: [ [ 'borderTopColor', 'rgb(204, 0, 204)' ], [ 'borderLeftWidth', '3px' ] ],
	corners: [ [ 'borderTopLeftRadius', '17px' ], [ 'borderBottomRightRadius', '17px' ] ],
	padding: [ [ 'paddingLeft', '11px' ], [ 'paddingTop', '11px' ] ],
	shadow: [ [ 'boxShadow', 'rgb(1, 2, 3) 7px 7px 0px 0px' ] ],
};
const HOVER = { color: [ [ 'color', 'rgb(52, 0, 18)' ] ], background: [ [ 'backgroundColor', 'rgb(18, 160, 254)' ] ], border: [ [ 'borderTopColor', 'rgb(0, 204, 204)' ] ] };

const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium' } );
const ctx = await browser.newContext( { viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' } );
// Signed in: the profile and records widgets show a person their own.
const login = await ctx.newPage();
await login.goto( `${ BASE }/wp-login.php` );
await login.fill( '#user_login', 'admin' );
await login.fill( '#user_pass', 'admin' );
await Promise.all( [ login.waitForURL( /wp-admin/, { timeout: 60000, waitUntil: 'commit' } ), login.click( '#wp-submit' ) ] );
await login.close();
// Drawn by the same code as another widget on the pages, with nothing of its own there to show.
const SAME = { 'refraction-record-field-choice-set': 'refraction-record-field-checkbox', 'refraction-record-field-radio': 'refraction-record-field-checkbox' };
const seen = {};
const errors = [];

const look = async ( id ) => {
	const page = await ctx.newPage();
	page.on( 'pageerror', ( e ) => errors.push( `${ id }: ${ e.message }` ) );
	await page.goto( `${ BASE }/?page_id=${ id }`, { waitUntil: 'load' } );
	// Handlers start when a widget is near the screen.
	await page.evaluate( async () => {
		for ( let y = 0; y < document.body.scrollHeight; y += 900 ) {
			window.scrollTo( 0, y );
			await new Promise( ( r ) => setTimeout( r, 40 ) );
		}
	} );
	await page.waitForTimeout( 800 );
	await page.evaluate( () => {
		document.querySelectorAll( '[data-widget_type]' ).forEach( ( w ) => {
			w.dataset.rfType = w.dataset.widget_type.split( '.' )[ 0 ];
			document.querySelectorAll( `.rfb-fp-holder.refraction-element-${ w.dataset.id }` ).forEach( ( h ) => ( h.dataset.rfType = w.dataset.rfType ) );
		} );
	} );
	// A record to show, and one switch of each kind on.
	await page.evaluate( () => {
		document.querySelector( '.rf-rt tbody tr.rf-rec-row' )?.click();
		// A day chosen in each calendar that opens, a stay in another.
		document.querySelectorAll( 'input[data-rfb-picker]' ).forEach( ( i ) => i._flatpickr && ! i._flatpickr.config.noCalendar && i._flatpickr.setDate( i._flatpickr.config.minDate || '2030-01-09' ) );
		const last = {};
		document.querySelectorAll( '.rfb-switch input' ).forEach( ( i ) => ( last[ i.closest( '[data-widget_type]' )?.dataset.widget_type ] = i ) );
		Object.values( last ).forEach( ( i ) => ( i.checked = true ) );
	} );
	await page.waitForTimeout( 900 );
	await page.addStyleTag( { content: '*,*::before,*::after{transition:none!important;animation-duration:0s!important}' } );
	const cdp = await page.context().newCDPSession( page );
	await cdp.send( 'DOM.enable' );
	await cdp.send( 'CSS.enable' );
	const root = ( await cdp.send( 'DOM.getDocument', { depth: 0 } ) ).root.nodeId;

	for ( const [ name, list ] of Object.entries( parts ) ) {
		for ( const part of list || [] ) {
			for ( const one of part.selector.split( ',' ) ) {
				const key = `${ name } / ${ part.id } ${ one.trim() }`;
				seen[ key ] ||= { drawn: false, wrong: new Set() };
				// A calendar opens at the end of the page, in a holder with its widget's classes.
				const all = `[data-rf-type="${ name }"] ${ one.trim() }`;
				const read = ( want ) => page.evaluate( ( [ sel, props ] ) => [ ...document.querySelectorAll( sel ) ].map( ( e ) => props.map( ( p ) => getComputedStyle( e )[ p ] ) ), [ all, want.map( ( w ) => w[ 0 ] ) ] );
				const check = async ( table, state ) => {
					const want = part.what.flatMap( ( w ) => table[ w ] || [] );
					const got = await read( want );
					got.forEach( ( values ) => values.forEach( ( v, i ) => v !== want[ i ][ 1 ] && seen[ key ].wrong.add( `${ state }${ want[ i ][ 0 ] } ${ v }` ) ) );
					return got.length;
				};

				if ( ! await check( REST, '' ) ) {
					continue;
				}

				seen[ key ].drawn = true;

				if ( part.hover ) {
					const { nodeIds } = await cdp.send( 'DOM.querySelectorAll', { nodeId: root, selector: all } );
					for ( const nodeId of nodeIds ) {
						await cdp.send( 'CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [ 'hover' ] } );
					}
					await check( HOVER, 'hover ' );
				}
			}
		}
	}

	await page.screenshot( { path: `${ SHOTS }/page-${ id }.png`, fullPage: true } );
	await page.close();
};

// Three pages at a time.
const queue = [ ...pages ];
await Promise.all( [ 1, 2, 3 ].map( async () => {
	while ( queue.length ) {
		await look( queue.shift() );
	}
} ) );

for ( const [ name, list ] of Object.entries( parts ) ) {
	if ( arg( 'only' ) && arg( 'only' ) !== name ) {
		continue;
	}

	if ( null === list ) {
		say( false, `${ name }: no such widget` );
		continue;
	}

	const missing = list.filter( ( p ) => ! p.there ).map( ( p ) => `${ p.section } > ${ p.id }` );
	const mine = Object.entries( seen ).filter( ( [ k ] ) => k.startsWith( `${ name } / ` ) );
	const notes = [
		...missing.map( ( m ) => `no such section: ${ m }` ),
		...mine.filter( ( [ k, v ] ) => ! v.drawn && ! /Range/.test( k ) && ! seen[ k.replace( name, SAME[ name ] ) ]?.drawn ).map( ( [ k ] ) => `not on the page: ${ k.slice( name.length + 3 ) }` ),
		...mine.filter( ( [ , v ] ) => v.wrong.size ).map( ( [ k, v ] ) => `${ k.slice( name.length + 3 ) }: ${ [ ...v.wrong ].join( ', ' ) }` ),
	];
	say( ! notes.length, `${ name }: ${ list.length } part(s) take every style`, `\n        ${ notes.join( '\n        ' ) }` );
}

// Edit Mode: a change shows at once, without drawing the widget again.
if ( ! arg( 'only' ) ) {
	const e = await ctx.newPage();
	e.on( 'pageerror', ( x ) => errors.push( `editor: ${ x.message }` ) );
	await e.goto( `${ BASE }/wp-admin/post.php?post=${ pages[ 1 ] }&action=refraction`, { timeout: 90000 } );
	await e.waitForFunction( () => window.refraction && window.$e && refraction.documents?.getCurrent?.() && refraction.getPreviewContainer?.()?.children?.length && Object.keys( refraction.widgetsCache.heading?.controls || {} ).length, null, { timeout: 90000 } );
	const frame = e.frames().find( ( x ) => x !== e.mainFrame() && x.url().includes( 'refraction-preview' ) );
	await frame.waitForSelector( '.refraction-tab-title', { timeout: 30000 } );
	const all = ( n ) => ( { unit: 'px', top: `${ n }`, right: `${ n }`, bottom: `${ n }`, left: `${ n }`, isLinked: true } );
	await e.evaluate( ( [ corners ] ) => {
		const of = ( type ) => refraction.getPreviewContainer().children.map( ( c ) => c.children[ 0 ] ).find( ( c ) => c.model.get( 'widgetType' ) === type );
		$e.run( 'document/elements/settings', { container: of( 'tabs' ), settings: { rfs_tab_corners: corners } } );
		$e.run( 'document/elements/settings', { container: of( 'alert' ), settings: { rfs_box_corners: corners } } );
	}, [ all( 29 ) ] );
	await e.waitForTimeout( 700 );
	const got = await frame.evaluate( () => [ '.refraction-tab-title', '.refraction-alert' ].map( ( x ) => getComputedStyle( document.querySelector( x ) ).borderTopLeftRadius ) );
	say( got.every( ( v ) => '29px' === v ), 'Edit Mode: new corners show at once', got.join( ' ' ) );
	await e.close();
}

say( ! errors.length, 'no script errors', [ ...new Set( errors ) ].join( ' | ' ) );
await browser.close();
console.log( bad ? `\n${ bad } check(s) failed` : '\nall part-styles checks passed' );
process.exit( bad ? 1 : 0 );

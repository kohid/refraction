#!/usr/bin/env node
/**
 * What can a designer not style? Draws every widget (scripts/audit-settings/styling-dump.php) and, for each part a
 * visitor sees, asks whether a setting of that widget reaches its corners, border, background, text color and font:
 * directly (a selector that matches it) or through a CSS variable its stylesheet reads. A part no setting reaches is
 * listed as a gap.
 *
 * Usage: node scripts/audit-widget-styling.mjs --dump FILE.json --port N [--pages 12,34] [--out FILE.json] [--only name]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const dump = JSON.parse( readFileSync( arg( 'dump' ), 'utf8' ) );
const BASE = `http://127.0.0.1:${ arg( 'port', '8777' ) }`;
const ONLY = arg( 'only', '' );
const pages = arg( 'pages', dump.pages.join( ',' ) ).split( ',' );

/** Runs in the page. */
const read = ( { types, only } ) => {
	const STATES = /::?(hover|focus-visible|focus-within|focus|active|checked|placeholder|before|after|marker|-webkit-[a-z-]+)(?![a-z-])/g;
	const WHAT = {
		corners: /(^|[;\s{])border-(radius|top-left-radius|start-start-radius)\s*:/,
		border: /(^|[;\s{])border(-(top|bottom|left|right|block|inline)(-(start|end))?)?(-(style|color|width))?\s*:|(^|[;\s])outline(-color)?\s*:/,
		background: /(^|[;\s{])background(-color|-image)?\s*:/,
		color: /(^|[;\s{])(color|fill|-webkit-text-fill-color)\s*:/,
		font: /(^|[;\s{])font(-size|-family|-weight)?\s*:/,
	};
	const props = { corners: [ 'border-top-left-radius' ], border: [ 'border-top-color', 'border-bottom-color', 'border-left-color' ], background: [ 'background-color', 'background-image' ], color: [ 'color', 'fill' ], font: [ 'font-size', 'font-family' ] };
	const matches = ( el, sel ) => {
		try {
			return el.matches( sel );
		} catch {
			return false;
		}
	};
	const vars = ( text ) => [ ...text.matchAll( /var\(\s*(--[\w-]+)/g ) ].map( ( m ) => m[ 1 ] );

	// Stylesheet rules that read or make variables.
	const rules = [];
	const walk = ( list ) => {
		for ( const r of list ) {
			if ( r.style && r.style.cssText.includes( 'var(' ) ) {
				const sel = r.selectorText.replace( STATES, '' );
				const reads = {};
				for ( const [ what, names ] of Object.entries( props ) ) {
					const css = r.style.cssText.split( ';' ).filter( ( d ) => WHAT[ what ].test( ` ${ d.trim() }` ) ).join( ';' );
					const v = vars( css );
					if ( v.length ) {
						reads[ what ] = v;
					}
					void names;
				}
				const makes = r.style.cssText.split( ';' ).map( ( d ) => d.trim() ).filter( ( d ) => d.startsWith( '--' ) && d.includes( 'var(' ) ).map( ( d ) => [ d.slice( 0, d.indexOf( ':' ) ).trim(), vars( d.slice( d.indexOf( ':' ) ) ) ] );
				if ( Object.keys( reads ).length || makes.length ) {
					rules.push( { sel, reads, makes } );
				}
			}
			if ( r.cssRules?.length ) {
				walk( r.cssRules );
			}
		}
	};
	for ( const sheet of document.styleSheets ) {
		try {
			walk( sheet.cssRules );
		} catch {}
	}
	const makers = {};
	rules.forEach( ( r ) => r.makes.forEach( ( [ name, from ] ) => ( makers[ name ] = [ ...( makers[ name ] || [] ), ...from ] ) ) );

	const out = [];
	for ( const root of document.querySelectorAll( '.refraction-widget[data-widget_type]' ) ) {
		const type = root.dataset.widget_type.split( '.' )[ 0 ];
		if ( ! types[ type ] || ( only && ! type.includes( only ) ) ) {
			continue;
		}
		const wrap = `.refraction-element-${ root.dataset.id }`;
		const set = { corners: [], border: [], background: [], color: [], font: [] };
		const known = {};
		for ( const [ id, sel, css, , , more ] of types[ type ].rows ) {
			const full = sel.replace( /\([a-z_+-]+\)(?=\{\{WRAPPER)/g, '' ).replaceAll( '{{WRAPPER}}', wrap ).replaceAll( '{{CURRENT_ITEM}}', '[class*="refraction-repeater-item"]' ).replaceAll( '{{ID}}', root.dataset.id ).replace( STATES, '' );
			for ( const what in WHAT ) {
				if ( WHAT[ what ].test( ` ${ css } ${ more }` ) ) {
					set[ what ].push( [ id, full ] );
				}
			}
			for ( const m of ` ${ css } ${ more }`.matchAll( /(--[\w-]+)\s*:/g ) ) {
				( known[ m[ 1 ] ] = known[ m[ 1 ] ] || [] ).push( id );
			}
		}
		const reach = ( name, seen = new Set() ) => {
			if ( seen.has( name ) ) {
				return false;
			}
			seen.add( name );
			return !! known[ name ] || ( makers[ name ] || [] ).some( ( n ) => reach( n, seen ) );
		};
		const styled = ( el, what, up ) => {
			for ( let e = el; e && root.contains( e ); e = e.parentElement ) {
				if ( set[ what ].some( ( [ , sel ] ) => matches( e, sel ) ) || rules.some( ( r ) => r.reads[ what ] && r.reads[ what ].some( ( n ) => reach( n ) ) && matches( e, r.sel ) ) ) {
					return true;
				}
				if ( ! up ) {
					return false;
				}
			}
			return false;
		};
		const own = [ ...root.querySelectorAll( '*' ) ].filter( ( el ) => el.closest( '.refraction-widget' ) === root && ! root.contains( el.closest( '.e-con' ) ) && ! el.closest( 'svg, script, style, template, .refraction-hidden, .refraction-screen-only, iframe' ) );
		const parts = new Map();
		for ( const el of own ) {
			const cs = getComputedStyle( el );
			const r = el.getBoundingClientRect();
			if ( r.width < 4 || r.height < 2 || 'hidden' === cs.visibility || 'refraction-widget-container' === el.className ) {
				continue;
			}
			const clear = ( c ) => ! c || 'transparent' === c || /, 0\)$/.test( c );
			const drawn = {
				background: ! clear( cs.backgroundColor ) || 'none' !== cs.backgroundImage,
				border: [ 'Top', 'Right', 'Bottom', 'Left' ].some( ( s ) => parseFloat( cs[ `border${ s }Width` ] ) > 0 && 'none' !== cs[ `border${ s }Style` ] && ! clear( cs[ `border${ s }Color` ] ) ),
			};
			const boxy = drawn.background || drawn.border || 'none' !== cs.boxShadow;
			const control = el.matches( 'button, input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden]), select, textarea, [role=button], a[class*=btn], a[class*=button]' );
			const text = [ ...el.childNodes ].some( ( n ) => 3 === n.nodeType && n.textContent.trim() ) || el.matches( 'input, select, textarea' );
			const pic = el.matches( 'img, video, picture' );
			const missing = [];
			if ( ( ( boxy && r.height >= 8 ) || pic ) && ! styled( el, 'corners' ) ) {
				missing.push( 'corners' );
			}
			if ( ( drawn.border || control ) && boxy && ! styled( el, 'border' ) ) {
				missing.push( 'border' );
			}
			if ( drawn.background && ! styled( el, 'background' ) ) {
				missing.push( 'background' );
			}
			if ( text && ! styled( el, 'color', true ) ) {
				missing.push( 'color' );
			}
			if ( text && ! styled( el, 'font', true ) ) {
				missing.push( 'font' );
			}
			const cls = [ ...el.classList ].filter( ( c ) => ! /^(is-|has-|refraction-repeater|swiper-slide-)/.test( c ) ).slice( 0, 2 ).join( '.' );
			const inside = el.parentElement ? ` in ${ el.parentElement.classList[ 0 ] || el.parentElement.tagName.toLowerCase() }` : '';
			const key = `${ el.tagName.toLowerCase() }${ cls ? '.' + cls : inside }`;
			const had = parts.get( key );
			parts.set( key, { missing: [ ...new Set( [ ...( had?.missing || [] ), ...missing ] ) ], text: had?.text || ( text ? el.textContent.trim().slice( 0, 24 ) : '' ) } );
		}
		out.push( { type, parts: [ ...parts ].map( ( [ key, p ] ) => ( { key, ...p } ) ) } );
	}
	return out;
};

const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist' ] } );
const ctx = await browser.newContext( { viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' } );
const login = await ctx.newPage();
await login.goto( `${ BASE }/wp-login.php` );
await login.fill( '#user_login', 'admin' );
await login.fill( '#user_pass', 'admin' );
await Promise.all( [ login.waitForURL( /wp-admin/, { timeout: 60000, waitUntil: 'commit' } ), login.click( '#wp-submit' ) ] );
const all = {};
const queue = [ ...pages ];
await Promise.all( [ 1, 2, 3 ].map( async () => {
	for ( let id = queue.shift(); id; id = queue.shift() ) {
		const p = await ctx.newPage();
		await p.goto( /^\//.test( id ) ? BASE + id : `${ BASE }/?page_id=${ id }`, { timeout: 90000, waitUntil: 'load' } );
		await p.waitForTimeout( 1500 );
		// What a visitor opens or picks first: a record's row, a booking form.
		await p.locator( '.rf-rt tbody tr.rf-rec-row' ).first().click( { timeout: 600 } ).then( () => p.waitForTimeout( 1200 ), () => {} );
		await p.evaluate( () => document.querySelectorAll( '.refraction-widget details' ).forEach( ( d ) => ( d.open = true ) ) );
		for ( const w of await p.evaluate( read, { types: dump.types, only: ONLY } ) ) {
			const to = ( all[ w.type ] = all[ w.type ] || {} );
			for ( const part of w.parts ) {
				to[ part.key ] = { text: part.text, missing: [ ...new Set( [ ...( to[ part.key ]?.missing || [] ), ...part.missing ] ) ] };
			}
		}
		await p.close();
	}
} ) );
await browser.close();

const quiet = [];
let gaps = 0;
for ( const [ type, info ] of Object.entries( dump.types ) ) {
	if ( ONLY && ! type.includes( ONLY ) ) {
		continue;
	}
	const parts = Object.entries( all[ type ] || {} );
	if ( ! parts.length ) {
		quiet.push( type );
		continue;
	}
	const bad = parts.filter( ( [ , p ] ) => p.missing.length );
	gaps += bad.length;
	if ( bad.length ) {
		console.log( `\n${ info.title } (${ type })` );
		bad.forEach( ( [ key, p ] ) => console.log( `  ${ key }${ p.text ? ` "${ p.text.replace( /\s+/g, ' ' ) }"` : '' }: ${ p.missing.join( ', ' ) }` ) );
	}
}
console.log( `\n${ gaps } parts with a gap; ${ quiet.length } widgets drew nothing here: ${ quiet.join( ' ' ) }` );
if ( arg( 'out' ) ) {
	writeFileSync( arg( 'out' ), JSON.stringify( all ) );
}

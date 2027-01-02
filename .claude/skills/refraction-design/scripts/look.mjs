#!/usr/bin/env node
/**
 * Looks at a page the way a visitor does: scrolls it at 1440, 1024, 768 and 390 wide, saves pictures, and measures what can
 * be measured. It changes nothing on the site.
 *
 *   node look.mjs <address> [--out folder] [--widths 1440,1024,768,390] [--only ".selector"]
 *
 * Saves <width>-NN.png (one screen after another) and, for each section that waits while the page scrolls,
 * <width>-pinned-N-start.png, -middle.png and -end.png. Exit code 1 when it lists a fault. Needs Playwright (npm i playwright).
 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice( 2 );
const option = ( name, fallback ) => ( args.includes( `--${ name }` ) ? args[ args.indexOf( `--${ name }` ) + 1 ] : fallback );
const address = args.find( ( a ) => /^https?:\/\//.test( a ) );

if ( ! address ) {
	console.error( 'Give the address of a page: node look.mjs https://... [--out folder]' );
	process.exit( 2 );
}

let chromium;

for ( const from of [ join( process.cwd(), 'x.js' ), import.meta.url ] ) {
	try {
		chromium ??= createRequire( from )( 'playwright' ).chromium;
	} catch {}
}

if ( ! chromium ) {
	console.error( 'Playwright is not here. Open the address in a browser tool at 1440, 1024, 768 and 390 wide instead.' );
	process.exit( 2 );
}

const out = resolve( option( 'out', 'refraction-look' ) );
const root = option( 'only', '' );
const proxy = process.env.HTTPS_PROXY && ! /\/\/(localhost|127\.)/.test( address ) ? { server: process.env.HTTPS_PROXY } : undefined;
mkdirSync( out, { recursive: true } );

// Runs in the page.
const measure = ( [ phone, scope, width ] ) => {
	const host = ( scope && document.querySelector( scope ) ) || document.body;
	const faults = [], notes = [];
	const shown = ( e ) => e.checkVisibility?.( { opacityProperty: true, visibilityProperty: true } ) !== false && e.getBoundingClientRect().width > 1 && e.getBoundingClientRect().height > 1;
	const all = ( s ) => [ ...host.querySelectorAll( s ) ].filter( shown );
	const words = ( e ) => ( e.innerText || e.getAttribute( 'aria-label' ) || e.tagName ).trim().replace( /\s+/g, ' ' ).slice( 0, 40 );
	const where = ( e ) => `"${ words( e ) }" in ${ e.closest( '[data-id]' )?.dataset.id ?? 'the theme' }`;
	const list = ( kind, label, items ) => items.length && kind.push( `${ label } (${ items.length }): ${ items.slice( 0, 4 ).join( '; ' ) }` );

	const over = Math.max( document.documentElement.scrollWidth, innerWidth ) - width; // A phone's innerWidth grows with what sticks out.

	if ( over > 1 ) {
		const clipped = ( e ) => { for ( let p = e.parentElement; p && p !== document.body; p = p.parentElement ) { if ( getComputedStyle( p ).overflowX !== 'visible' ) { return true; } } return false; };
		list( faults, `wider than the screen by ${ over }px`, all( '*' ).filter( ( e ) => e.getBoundingClientRect().right > width + 1 && ! clipped( e ) ).slice( -4 ).map( where ) );
	}

	const headings = all( 'h1,h2,h3,h4,h5,h6' ), level = ( h ) => +h.tagName[ 1 ];
	const h1 = headings.filter( ( h ) => 1 === level( h ) ).length;
	1 !== h1 && ! scope && faults.push( `${ h1 } h1 headings, should be 1` );
	list( faults, 'heading levels skipped before', headings.filter( ( h, i ) => i && level( h ) > level( headings[ i - 1 ] ) + 1 ).map( where ) );
	list( faults, 'pictures without an alt attribute', all( 'img:not([alt])' ).map( where ) );
	list( faults, 'pictures that did not load', all( 'img' ).filter( ( i ) => i.complete && ! i.naturalWidth ).map( where ) );
	list( faults, 'links and buttons without a name', all( 'a[href],button' ).filter( ( e ) => ! e.innerText.trim() && ! e.getAttribute( 'aria-label' ) && ! e.getAttribute( 'aria-labelledby' ) && ! e.title && ! e.querySelector( 'img[alt]:not([alt=""]),svg title' ) && 'true' !== e.getAttribute( 'aria-hidden' ) ).map( where ) );

	// Contrast, only where the background is a plain color; over a picture or gradient look at the screenshot.
	const ctx = Object.assign( document.createElement( 'canvas' ), { width: 1, height: 1 } ).getContext( '2d', { willReadFrequently: true } );
	const rgba = ( c ) => { ctx.clearRect( 0, 0, 1, 1 ); ctx.fillStyle = c; ctx.fillRect( 0, 0, 1, 1 ); return [ ...ctx.getImageData( 0, 0, 1, 1 ).data ]; };
	const light = ( c ) => { const [ r, g, b ] = c.map( ( v ) => ( v /= 255 ) <= 0.03928 ? v / 12.92 : ( ( v + 0.055 ) / 1.055 ) ** 2.4 ); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
	const behind = ( e ) => {
		const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
		// A layer of its own under the text (the pill that slides under a chosen tab).
		const layer = ( c ) => { const s = getComputedStyle( c ), b = c.getBoundingClientRect(); return ! c.contains( e ) && [ 'absolute', 'fixed' ].includes( s.position ) && b.left <= x && b.right >= x && b.top <= y && b.bottom >= y && ( 'none' !== s.backgroundImage || rgba( s.backgroundColor )[ 3 ] > 0 || c.childElementCount > 0 ); };
		for ( let p = e; p; p = p.parentElement ) {
			if ( p !== document.body && [ ...p.children ].some( layer ) ) { return null; }
			const s = getComputedStyle( p ), before = getComputedStyle( p, '::before' );
			if ( 'none' !== s.backgroundImage || ( 'none' !== before.content && ( 'none' !== before.backgroundImage || rgba( before.backgroundColor )[ 3 ] ) ) || p.querySelector( ':scope > video, :scope > canvas, :scope > [class*="background"]' ) || ( p !== e && [ 'absolute', 'fixed' ].includes( s.position ) && ! rgba( s.backgroundColor )[ 3 ] ) ) { return null; }
			const c = rgba( s.backgroundColor );
			if ( c[ 3 ] > 250 ) { return c; }
			if ( c[ 3 ] ) { return null; }
		}
		return [ 255, 255, 255, 255 ];
	};
	const weak = [], tiny = [];

	for ( const e of all( 'h1,h2,h3,h4,h5,h6,p,li,a,button,span,label,td,th,div' ) ) {
		if ( ! [ ...e.childNodes ].some( ( n ) => 3 === n.nodeType && n.data.trim() ) || e.closest( '[disabled],[aria-hidden="true"]' ) ) { continue; }
		const s = getComputedStyle( e ), size = parseFloat( s.fontSize ), back = behind( e ), ink = rgba( s.color );
		size < 13 && tiny.push( `${ where( e ) } ${ size }px` );
		if ( ! back || ink[ 3 ] < 250 || 'text' === s.webkitBackgroundClip ) { continue; }
		const [ a, b ] = [ light( ink.slice( 0, 3 ) ), light( back.slice( 0, 3 ) ) ].sort( ( x, y ) => y - x ), ratio = ( a + 0.05 ) / ( b + 0.05 );
		ratio < ( size >= 24 || ( size >= 18.6 && s.fontWeight >= 700 ) ? 3 : 4.5 ) && weak.push( `${ where( e ) } ${ ratio.toFixed( 1 ) }:1` );
	}

	list( faults, 'text too faint', weak );
	list( notes, 'text under 13px', tiny );

	if ( phone ) {
		const inline = ( e ) => 'inline' === getComputedStyle( e ).display && !! e.closest( 'p,li,td' );
		list( notes, 'small to tap (under 40px)', all( 'a[href],button,select,input:not([type=hidden])' ).filter( ( e ) => { const r = e.getBoundingClientRect(); return Math.min( r.width, r.height ) < 40 && ! inline( e ); } ).map( where ) );
	}

	list( notes, 'all capitals', all( 'h1,h2,h3,h4,p,span,a,button' ).filter( ( e ) => ! e.children.length && 'uppercase' === getComputedStyle( e ).textTransform && words( e ).length > 3 ).map( where ) );
	list( notes, 'arrow typed in a link or button', all( 'a,button' ).filter( ( e ) => /[→➔➜»]\s*$/.test( e.innerText ) ).map( where ) );
	// Also in closed answers and tabs, so not innerText.
	const texts = document.createTreeWalker( host, NodeFilter.SHOW_TEXT, ( n ) => ( n.parentElement.closest( 'script,style,noscript,template' ) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT ) );
	let content = '';
	while ( texts.nextNode() ) { content += texts.currentNode.data + '\n'; }
	list( notes, 'placeholders to fill', [ ...new Set( content.match( /\[[A-Z][^\]\n]{1,60}\]/g ) ?? [] ) ] );
	list( notes, 'sample text left', [ ...new Set( content.match( /lorem ipsum|add your heading here|click here/gi ) ?? [] ) ] );

	// Size. Lighthouse warns from about 800 elements and calls more than 1,400, or 32 levels, too much.
	if ( width > 1024 ) {
		const own = ( c ) => [ ...( c.querySelector( ':scope > .e-con-inner' ) ?? c ).children ].filter( ( e ) => e.matches( '.refraction-element' ) );
		const plain = ( c ) => { const s = getComputedStyle( c ); return 'none' === s.backgroundImage && 'rgba(0, 0, 0, 0)' === s.backgroundColor && [ 'borderTopWidth', 'paddingTop', 'paddingLeft' ].every( ( k ) => '0px' === s[ k ] ); };
		const all = host.querySelectorAll( '*' ).length, heavy = {};
		let deep = 0;
		host.querySelectorAll( '*' ).forEach( ( e ) => { let n = 0; for ( let p = e; p; p = p.parentElement ) { n++; } deep = Math.max( deep, n ); } );
		// What a widget holds inside another (a tab's own widgets) counts for the inner one.
		host.querySelectorAll( '.refraction-widget *' ).forEach( ( e ) => { const type = e.closest( '.refraction-widget' ).dataset.widget_type?.split( '.' )[ 0 ]; if ( type && ! e.matches( '.e-con, .e-con-inner' ) ) { heavy[ type ] = ( heavy[ type ] ?? 0 ) + 1; } } );
		const top = Object.entries( heavy ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 4 ).map( ( [ type, n ] ) => `${ type } ${ n }` ).join( ', ' );
		const wraps = [ ...host.querySelectorAll( '.e-con .e-con' ) ].filter( ( c ) => 1 === own( c ).length && plain( c ) ).map( ( c ) => c.dataset.id );
		const size = `${ all } elements, ${ host.querySelectorAll( '.e-con' ).length } containers, ${ host.querySelectorAll( '.refraction-widget' ).length } widgets, ${ deep } levels deep; most in ${ top }`;
		( all > 1400 || deep > 32 ) && notes.push( `heavy page (aim under 1,400 elements and 32 levels; see "Light pages" in craft.md)` );
		wraps.length && notes.push( `containers around one thing, maybe not needed (${ wraps.length }): ${ wraps.slice( 0, 8 ).join( ', ' ) }` );
		return { faults, notes, size };
	}

	return { faults, notes };
};

// The sections that wait while the page scrolls: where each begins and how far it goes on. Runs in the page.
const pinned = () => [ ...document.querySelectorAll( 'body *' ) ].filter( ( e ) => {
	if ( 'sticky' !== getComputedStyle( e ).position || e.offsetWidth < innerWidth * 0.6 || e.offsetHeight < innerHeight * 0.6 ) { return false; }
	return e.parentElement.offsetHeight - e.offsetHeight > innerHeight * 0.4;
} ).slice( 0, 8 ).map( ( e, i ) => {
	e.setAttribute( 'data-look-pinned', i );
	return { top: e.parentElement.getBoundingClientRect().top + scrollY, run: e.parentElement.offsetHeight - e.offsetHeight, id: e.closest( '[data-id]' )?.dataset.id ?? 'the theme' };
} );

// Its titles that something outside it (a fixed header) lies over. Runs in the page.
const covered = ( i ) => {
	const host = document.querySelector( `[data-look-pinned="${ i }"]` );
	return [ ...host.querySelectorAll( 'h1,h2,h3' ) ].filter( ( h ) => {
		const r = h.getBoundingClientRect();
		if ( ! r.width || r.top < 0 || r.bottom > innerHeight || h.checkVisibility?.( { opacityProperty: true, visibilityProperty: true } ) === false ) { return false; }
		// What lies above, also where presses pass through it.
		return [ 0.2, 0.5, 0.8 ].some( ( at ) => { const over = document.elementFromPoint( r.left + r.width / 2, r.top + r.height * at ); return over && ! host.contains( over ) && ! over.contains( host ); } );
	} ).map( ( h ) => h.innerText.trim().slice( 0, 40 ) );
};

// A project's Playwright may want another browser than the one installed: then take what is there.
let browser;

for ( const executablePath of [ undefined, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' ] ) {
	if ( ! browser && ( ! executablePath || existsSync( executablePath ) ) ) {
		browser = await chromium.launch( { proxy, executablePath } ).catch( () => null );
	}
}

if ( ! browser ) {
	console.error( 'No browser could be started. Run "npx playwright install chromium", or open the address in a browser tool at 1440, 1024, 768 and 390 wide.' );
	process.exit( 2 );
}

let failed = 0, before = Promise.resolve();

// Opened one after another: a small host answers 500 to several at once. Scrolling then goes side by side.
const open = ( page ) => {
	const mine = before.then( async () => {
		for ( let left = 2; ; left-- ) {
			const answer = await page.goto( address, { waitUntil: 'load', timeout: 60000 } );

			if ( ! answer || answer.status() < 400 ) { return; }
			if ( answer.status() < 500 || ! left ) { throw new Error( `the site answered ${ answer.status() }` ); }
			await new Promise( ( done ) => setTimeout( done, 5000 ) );
		}
	} );

	before = mine.catch( () => {} );

	return mine;
};

await Promise.all( option( 'widths', '1440,1024,768,390' ).split( ',' ).map( Number ).map( async ( width ) => {
	const phone = width < 600, height = phone ? 844 : width < 1100 ? 1024 : 900;
	const context = await browser.newContext( { viewport: { width, height }, hasTouch: phone, isMobile: phone, ignoreHTTPSErrors: !! proxy } );
	const page = await context.newPage(), errors = [];
	page.on( 'pageerror', ( e ) => errors.push( e.message.slice( 0, 120 ) ) );

	try {
		await open( page );
		await page.waitForTimeout( 1200 );

		let shot = 0;

		// One screen after another, so reveals and pinned sections are seen as a visitor sees them.
		let whole = false;

		for ( let y = 0; shot < 50; y += height * 0.9 ) {
			await page.evaluate( ( top ) => scrollTo( { top, behavior: 'instant' } ), y );
			await page.waitForTimeout( 650 );
			await page.screenshot( { path: join( out, `${ width }-${ String( ++shot ).padStart( 2, '0' ) }.png` ) } );
			if ( await page.evaluate( () => scrollY + innerHeight >= document.documentElement.scrollHeight - 2 ) ) { whole = true; break; }
		}

		const { faults, notes, size } = await page.evaluate( measure, [ phone, root, width ] );
		const waiting = await page.evaluate( pinned );

		for ( const [ i, { top, run, id } ] of waiting.entries() ) {
			const over = new Set();

			for ( const [ name, at ] of [ [ 'start', 0 ], [ 'middle', 0.5 ], [ 'end', 1 ] ] ) {
				await page.evaluate( ( y ) => scrollTo( { top: y, behavior: 'instant' } ), top + run * at );
				await page.waitForTimeout( 800 );
				await page.screenshot( { path: join( out, `${ width }-pinned-${ i + 1 }-${ name }.png` ) } );
				( await page.evaluate( covered, i ) ).forEach( ( title ) => over.add( title ) );
			}

			over.size && faults.push( `a title under the header in the section that waits, ${ id }: "${ [ ...over ].join( '"; "' ) }"` );
		}

		waiting.length && notes.push( `sections that wait while the page scrolls (${ waiting.length }): open their start, middle and end pictures` );
		errors.length && faults.push( `script errors (${ errors.length }): ${ errors.slice( 0, 2 ).join( '; ' ) }` );
		failed += faults.length;
		console.log( [ `\n${ width } wide, ${ shot } screens${ whole ? '' : ' (the page goes on: not all of it was seen)' }`, ...( size ? [ `  size  ${ size }` ] : [] ), ...faults.map( ( f ) => `  FAULT ${ f }` ), ...notes.map( ( n ) => `  look  ${ n }` ), ...( faults.length || notes.length ? [] : [ '  nothing measured is wrong' ] ) ].join( '\n' ) );
	} catch ( e ) {
		failed++;
		console.log( `\n${ width } wide\n  FAULT could not be opened: ${ e.message.split( '\n' )[ 0 ] }` );
	}

	await context.close();
} ) );

await browser.close();
console.log( `\nPictures: ${ out }\nOpen them: layout, hierarchy, pictures and text over pictures are not measured.` );
process.exit( failed ? 1 : 0 );

#!/usr/bin/env node
/**
 * Animated Button (0.199.0), SQLite test site, Chromium: what a visitor's page can do to it, and what 0.199.0 added.
 * - a theme that styles every button (and Site Settings > Buttons) does not change a design's colors: each design is the
 *   same as a button and as a link, at rest and pointed at;
 * - phone: a long text and a large Smallest width stay inside the screen; Paper plane never breaks a word;
 * - typography reaches Nebula glow and Space; no text: the icon is centered and the button has a name;
 * - Paper plane as Submit says "Sent" only when the form is really being sent; the other designs show they are busy;
 * - a link plays the click first, then opens; click effects; following the pointer; no hover move; own Icon cycle icons;
 * - Edit Mode: a text typed changes in place (no server call); the designs are pictures.
 *
 * Usage: node scripts/check-animated-button-more.mjs [--site /tmp/dt-site] [--port 8791] [--shots DIR]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/dt-site' );
const PORT = arg( 'port', '8791' );
const SHOTS = arg( 'shots', '/tmp/animated-button-more-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 700 ) }` }` );
};
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

function findChromium() {
	const root = '/opt/pw-browsers';
	if ( ! existsSync( root ) ) {
		return undefined;
	}
	for ( const d of readdirSync( root ).filter( ( x ) => /^chromium-\d+$/.test( x ) ).sort().reverse() ) {
		for ( const sub of [ 'chrome-linux64/chrome', 'chrome-linux/chrome' ] ) {
			if ( existsSync( join( root, d, sub ) ) ) {
				return join( root, d, sub );
			}
		}
	}
	return undefined;
}

const wp = ( args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const up = async () => {
	try {
		await fetch( `${ BASE }/wp-login.php` );
		return true;
	} catch {
		return false;
	}
};

function page( title, elements, type = 'page', template = 'wp-page' ) {
	const id = wp( [ 'post', 'create', `--post_type=${ type }`, '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', template ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	if ( 'page' === type ) {
		wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
	}
	return { id, url: `${ BASE }/?page_id=${ id }` };
}

const DESIGNS = [ 'soft-fill', 'angled', 'icon-cycle', 'bloom', 'invert-sweep', 'nebula', 'arrow-reveal', 'slide-fill', 'pill-grow', 'glow-orb', 'gradient-border', 'circle-arrow', 'rainbow', 'gradient-glow', 'plane', 'shine', 'gradient-ring', 'stack-shadow', 'space', 'gold', 'outline-wipe', 'underline-wipe' ];
const widget = ( id, settings ) => ( { id, elType: 'widget', widgetType: 'refraction-animated-button', settings, elements: [] } );

const box = ( elements ) => [ { id: 'abmbox1', elType: 'container', settings: { flex_direction: 'column' }, elements } ];
const all = ( prefix, settings ) => DESIGNS.map( ( design, i ) => widget( prefix + String( i ).padStart( 4, '0' ), { design, text: 'Get started', ...settings } ) );
const LONG = 'Book your free consultation with our team today';
// A stylesheet as strong as the ones some themes put on every button, and a kit's button hover color.
const THEME = 'button:not(:hover):not(:active):not(.x):not(.y) { color: rgb(1, 2, 3); background-color: rgb(4, 5, 6); border-color: rgb(7, 8, 9); } .refraction-kit-9 button:hover, button:hover, button:focus { color: rgb(1, 2, 3); background-color: rgb(4, 5, 6); }';

async function main() {
	mkdirSync( SHOTS, { recursive: true } );
	let server;
	if ( ! ( await up() ) ) {
		server = spawn( 'php', [ '-S', `127.0.0.1:${ PORT }`, '-t', WPDIR ], { stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } } );
		for ( let i = 0; i < 50 && ! ( await up() ); i++ ) {
			await sleep( 200 );
		}
	}

	const themed = page( 'AB themed', box( [ ...all( 'abt', {} ), ...all( 'abu', { link: { url: '#x' } } ) ] ) );
	const phone = page( 'AB phone', box( [ ...all( 'abl', { text: LONG } ), ...all( 'abw', { min_width: { unit: 'px', size: 500 } } ) ] ) );
	const target = page( 'AB target', [] );
	// Its address after WordPress's own redirect (plain or pretty permalinks).
	target.url = ( await fetch( target.url ) ).url;
	const star = { value: 'fas fa-star', library: 'fa-solid' };
	const extra = page( 'AB extra', box( [
		widget( 'abn0001', { design: 'nebula', typography_typography: 'custom', typography_text_transform: 'none', typography_letter_spacing: { unit: 'px', size: 3 } } ),
		widget( 'abn0002', { design: 'space', typography_typography: 'custom', typography_text_transform: 'none', typography_letter_spacing: { unit: 'px', size: 3 } } ),
		...all( 'abe', { text: '', icon_mode: 'custom', aria_label: 'Open the menu' } ),
		widget( 'abk0001', { design: 'plane', link: { url: target.url } } ),
		widget( 'abk0002', { design: 'plane', link: { url: target.url }, link_wait: '' } ),
		widget( 'abf0001', { design: 'soft-fill', click_fx: 'ripple', click_fx_color: '#ff0000' } ),
		widget( 'abf0002', { design: 'shine', click_fx: 'burst', click_fx_color: '#ff0000' } ),
		widget( 'abm0001', { design: 'gold', hover_move: 'magnet' } ),
		widget( 'abm0002', { design: 'space', hover_move: 'none' } ),
		widget( 'aby0001', { design: 'icon-cycle', cycle_icon_1: star, check_icon: star } ),
	] ) );
	const submits = [ 'plane', 'slide-fill', 'icon-cycle' ].map( ( design, i ) => widget( `abs000${ i + 1 }`, { design, text: 'Send', step_role: 'submit' } ) );
	const form = page( 'AB form', box( [ { id: 'abfhtml', elType: 'widget', widgetType: 'html', settings: { html: '<p id="abhold"></p>' }, elements: [] }, ...submits ] ) );

	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];

	const themeCheck = async () => {
		const p = await ( await browser.newContext( { viewport: { width: 1280, height: 900 } } ) ).newPage();
		p.on( 'pageerror', ( e ) => errors.push( 'themed: ' + e.message ) );
		await p.goto( themed.url );
		await p.addStyleTag( { content: THEME } );
		await p.evaluate( () => document.body.classList.add( 'refraction-kit-9' ) );
		await sleep( 900 );
		const read = ( prefix ) => p.$$eval( `[class*="refraction-element-${ prefix }"] .rf-ab__btn`, ( els ) => els.map( ( b ) => {
			const c = getComputedStyle( b );
			const t = getComputedStyle( b.querySelector( '.rf-ab__text, .rf-ab__word' ) );
			return [ c.color, c.backgroundColor, c.borderTopColor, c.borderTopWidth, c.fontSize, t.color ].join( ' ' );
		} ) );
		const [ asButton, asLink ] = [ await read( 'abt' ), await read( 'abu' ) ];
		const off = DESIGNS.filter( ( d, i ) => asButton[ i ] !== asLink[ i ] );
		check( 'theme', 'a theme that styles every button leaves all 22 designs their own colors', ! off.length && ! asButton.join().includes( 'rgb(1, 2, 3)' ), `${ off.length }: ${ off } ${ asButton[ 0 ] } / ${ asLink[ 0 ] }` );
		const hovered = [];
		for ( let i = 0; i < DESIGNS.length; i++ ) {
			const b = p.locator( `.refraction-element-abt${ String( i ).padStart( 4, '0' ) } .rf-ab__btn` );
			await b.hover();
			await sleep( 80 );
			const c = await b.evaluate( ( e ) => getComputedStyle( e ).color + getComputedStyle( e ).backgroundColor );
			if ( c.includes( 'rgb(1, 2, 3)' ) || c.includes( 'rgb(4, 5, 6)' ) ) {
				hovered.push( DESIGNS[ i ] );
			}
		}
		check( 'theme', 'nor do button hover colors of a theme or of Site Settings', ! hovered.length, hovered.join( ', ' ) );
		// Read from the pixels (blend modes and layers never show in a computed color): the text has to stand out from its
		// button when pointed at. Outline wipe fills with a bright green made for dark pages: not asked here.
		const faint = [];
		for ( let i = 0; i < DESIGNS.length; i++ ) {
			const b = p.locator( `.refraction-element-abu${ String( i ).padStart( 4, '0' ) } .rf-ab__btn` );
			await b.hover();
			await sleep( 650 );
			const clip = await b.evaluate( ( e ) => {
				const r = document.createRange();
				r.selectNodeContents( e.querySelector( '.rf-ab__text, .rf-ab__word' ) );
				const t = r.getBoundingClientRect();
				const q = e.getBoundingClientRect();
				// Where the text is seen: a design may roll it away and its copy in.
				return { x: t.x, y: q.y + ( ( q.height - t.height ) / 2 ), width: t.width, height: t.height };
			} );
			const shot = ( await p.screenshot( { clip } ) ).toString( 'base64' );
			const contrast = await p.evaluate( async ( data ) => {
				const img = new Image();
				img.src = 'data:image/png;base64,' + data;
				await img.decode();
				const c = Object.assign( document.createElement( 'canvas' ), { width: img.width, height: img.height } ).getContext( '2d' );
				c.drawImage( img, 0, 0 );
				const px = c.getImageData( 0, 0, img.width, img.height ).data;
				const lum = [];
				for ( let n = 0; n < px.length; n += 4 ) {
					const [ r, g, b2 ] = [ 0, 1, 2 ].map( ( k ) => ( px[ n + k ] / 255 ) ** 2.2 );
					lum.push( ( 0.2126 * r ) + ( 0.7152 * g ) + ( 0.0722 * b2 ) );
				}
				lum.sort( ( x, y ) => x - y );
				return ( lum[ Math.floor( lum.length * 0.97 ) ] + 0.05 ) / ( lum[ Math.floor( lum.length * 0.03 ) ] + 0.05 );
			}, shot );
			if ( contrast < 3 && 'outline-wipe' !== DESIGNS[ i ] ) {
				faint.push( `${ DESIGNS[ i ] } ${ contrast.toFixed( 1 ) }` );
			}
		}
		check( 'theme', 'pointed at, the text of every design can be read', ! faint.length, faint.join( ', ' ) );
		await p.mouse.move( 2, 2 );
		await sleep( 700 );
		await p.keyboard.press( 'Tab' );
		const ring = await p.evaluate( () => {
			const el = document.querySelector( ':focus' );
			const c = getComputedStyle( el );
			return { on: !! el.closest( '.rf-ab' ), color: c.outlineColor, w: c.outlineWidth };
		} );
		check( 'theme', 'the keyboard focus ring has a color of its own, not the text\'s', ring.on && '2px' === ring.w && 'rgb(37, 99, 235)' === ring.color, JSON.stringify( ring ) );
		await p.evaluate( () => document.querySelector( ':focus' ).blur() );
		await p.screenshot( { path: join( SHOTS, 'themed.png' ), fullPage: true } );
	};

	const phoneCheck = async () => {
		const p = await ( await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } ) ).newPage();
		p.on( 'pageerror', ( e ) => errors.push( 'phone: ' + e.message ) );
		await p.goto( phone.url );
		await sleep( 700 );
		const fit = await p.evaluate( () => ( {
			page: document.documentElement.scrollWidth,
			// The text's own lines, so a text that runs out of its button counts too.
			out: [ ...document.querySelectorAll( '.rf-ab__btn' ) ].filter( ( b ) => {
				const r = document.createRange();
				r.selectNodeContents( b.querySelector( '.rf-ab__text, .rf-ab__word' ) );
				const t = r.getBoundingClientRect();
				const q = b.getBoundingClientRect();
				return q.right > 391 || q.left < -1 || t.right > q.right + 1 || t.left < q.left - 1;
			} ).map( ( b ) => b.className.match( /rf-ab--(\S+)/ )[ 1 ] ),
		} ) );
		check( 'phone', 'a long text and a 500px Smallest width stay inside the screen, in every design', 390 === fit.page && ! fit.out.length, JSON.stringify( fit ) );
		const broken = await p.evaluate( () => [ ...document.querySelectorAll( '.rf-ab--plane' ) ].slice( 0, 1 ).flatMap( ( b ) => {
			const letters = [ ...b.querySelectorAll( '.is-default .rf-ab__letter' ) ];
			// Two letters side by side in the text on different lines, neither of them the space: a broken word.
			return letters.filter( ( l, i ) => i && l.textContent.trim() && letters[ i - 1 ].textContent.trim() && Math.abs( l.offsetTop - letters[ i - 1 ].offsetTop ) > 5 ).map( ( l ) => l.textContent );
		} ) );
		check( 'phone', 'Paper plane wraps between words, never inside one', ! broken.length, broken.join() );
		await p.screenshot( { path: join( SHOTS, 'phone.png' ), fullPage: true } );
		await p.locator( '.refraction-element-abl0020 .rf-ab__btn' ).tap();
		await sleep( 500 );
		const wipe = await p.locator( '.refraction-element-abl0020' ).evaluate( ( e ) => {
			const [ t, w ] = [ '.rf-ab__text', '.rf-ab__wipe' ].map( ( s ) => e.querySelector( s ).getBoundingClientRect() );
			return [ t.width - w.width, t.height - w.height, t.left - w.left ].map( Math.round );
		} );
		check( 'phone', 'Outline wipe on several lines: the filled letters lie on the outlined ones', wipe.every( ( n ) => Math.abs( n ) <= 1 ), wipe.join() );
		await p.locator( '.refraction-element-abl0020' ).screenshot( { path: join( SHOTS, 'phone-outline-wipe.png' ) } );
	};

	const extraCheck = async () => {
		const p = await ( await browser.newContext( { viewport: { width: 1280, height: 900 } } ) ).newPage();
		p.on( 'pageerror', ( e ) => errors.push( 'extra: ' + e.message ) );
		await p.goto( extra.url );
		await sleep( 900 );
		const type = await p.$$eval( '.refraction-element-abn0001 .rf-ab__text, .refraction-element-abn0002 .rf-ab__text', ( els ) => els.map( ( e ) => getComputedStyle( e ).textTransform + getComputedStyle( e ).letterSpacing ) );
		check( 'site', 'typography (letters, spacing) reaches Nebula glow and Space', type.every( ( t ) => 'none3px' === t ), type.join() );
		const bare = await p.$$eval( '[class*="refraction-element-abe"] .rf-ab__btn', ( els ) => els.map( ( b ) => {
			const i = [ ...b.querySelectorAll( '.rf-ab__icon' ) ].find( ( x ) => x.getBoundingClientRect().width );
			const [ r, q ] = [ b.getBoundingClientRect(), i.getBoundingClientRect() ];
			return { d: b.className.match( /rf-ab--(\S+)/ )[ 1 ], off: Math.round( ( ( q.left + q.right ) - r.left - r.right ) / 2 ), name: b.getAttribute( 'aria-label' ) };
		} ) );
		check( 'site', 'no text: the icon is in the middle, in every design', bare.every( ( b ) => Math.abs( b.off ) <= 1 || ( 'pill-grow' === b.d && Math.abs( b.off ) <= 6 ) ), JSON.stringify( bare.filter( ( b ) => Math.abs( b.off ) > 1 ) ) );
		check( 'site', 'and the button has the name set for screen readers', bare.every( ( b ) => 'Open the menu' === b.name ) );
		const star2 = await p.$eval( `.refraction-element-abe${ String( DESIGNS.indexOf( 'space' ) ).padStart( 4, '0' ) } .rf-ab__icon`, ( e ) => getComputedStyle( e ).color );
		check( 'site', 'an icon in Space is as light as its text', 'rgb(255, 255, 255)' === star2, star2 );
		await p.screenshot( { path: join( SHOTS, 'extra.png' ), fullPage: true } );

		// Click effects.
		const ripple = p.locator( '.refraction-element-abf0001 .rf-ab__btn' );
		await ripple.click( { position: { x: 20, y: 20 } } );
		await sleep( 60 );
		const wave = await ripple.evaluate( ( b ) => {
			const w = b.querySelector( '.rf-ab__ripple span' ); return w && { bg: getComputedStyle( w ).backgroundColor, x: Math.round( parseFloat( w.style.left ) ) };
		} );
		check( 'site', 'Click effect: a ripple in its color from where it was clicked', wave && 'rgb(255, 0, 0)' === wave.bg && 20 === wave.x, JSON.stringify( wave ) );
		const burst = p.locator( '.refraction-element-abf0002 .rf-ab__btn' );
		await burst.click();
		await sleep( 60 );
		const sparks = await p.locator( '.rf-ab-spark' ).count();
		await sleep( 1200 );
		check( 'site', 'Click effect: sparks fly, and both effects clean up after themselves', sparks > 5 && 0 === await p.locator( '.rf-ab-spark, .rf-ab__ripple' ).count(), String( sparks ) );

		// Button on hover.
		const at = ( id ) => p.locator( `.refraction-element-${ id } .rf-ab__wrap` ).evaluate( ( w ) => {
			const m = getComputedStyle( w ).transform; return 'none' === m ? 0 : new DOMMatrix( m ).m41;
		} );
		const magnet = await p.locator( '.refraction-element-abm0001 .rf-ab__btn' ).boundingBox();
		await p.mouse.move( magnet.x + magnet.width - 6, magnet.y + ( magnet.height / 2 ) );
		await p.mouse.move( magnet.x + magnet.width - 5, magnet.y + ( magnet.height / 2 ) );
		await sleep( 500 );
		const pulled = await at( 'abm0001' );
		await p.mouse.move( 2, 2 );
		await sleep( 1200 );
		check( 'site', 'Button on hover: Follows the pointer, then goes back', pulled > 3 && Math.abs( await at( 'abm0001' ) ) < 0.5, String( pulled ) );
		const still = p.locator( '.refraction-element-abm0002 .rf-ab__btn' );
		await still.hover();
		await sleep( 800 );
		const grown = await still.evaluate( ( b ) => getComputedStyle( b ).transform );
		check( 'site', 'Button on hover: Stays put stops the design\'s own move', 'none' === grown || 'matrix(1, 0, 0, 1, 0, 0)' === grown, grown );
		const own = await p.locator( '.refraction-element-aby0001' ).evaluate( ( e ) => ( { first: !! e.querySelector( '.rf-ab__cycle.is-1 .rf-ab__icon--own' ), check: !! e.querySelector( '.rf-ab__check .rf-ab__icon--own' ), second: 'svg' === e.querySelector( '.rf-ab__cycle.is-2' ).tagName.toLowerCase() } ) );
		check( 'site', 'Icon cycle: icons of one\'s own take turns, the others stay', own.first && own.check && own.second, JSON.stringify( own ) );

		// A link: the plane takes off, then the page opens.
		const fly = async ( id ) => {
			await p.goto( extra.url );
			await sleep( 500 );
			const t = Date.now();
			await p.locator( `.refraction-element-${ id } .rf-ab__btn` ).click( { noWaitAfter: true } );
			const flying = await p.locator( `.refraction-element-${ id } .rf-ab__btn` ).evaluate( ( b ) => b.classList.contains( 'is-sending' ) ).catch( () => false );
			await p.waitForURL( target.url, { timeout: 8000, waitUntil: 'commit' } );
			return { flying, ms: Date.now() - t };
		};
		const waits = await fly( 'abk0001' );
		check( 'site', 'Paper plane with a link: it takes off, then the link opens', waits.flying && waits.ms > 750, JSON.stringify( waits ) );
		const [ asked ] = await Promise.all( [ p.waitForRequest( target.url ), ( async () => {
			await p.goto( extra.url );
			await sleep( 500 );
			await p.evaluate( () => document.addEventListener( 'click', ( e ) => {
				window.held = e.defaultPrevented; e.preventDefault();
			} ) );
			await p.locator( '.refraction-element-abk0002 .rf-ab__btn' ).click();
			const held = await p.evaluate( () => window.held );
			check( 'site', 'the wait can be switched off: the link opens at once', false === held, String( held ) );
			await p.goto( target.url );
		} )() ] );
		void asked;
	};

	const formCheck = async () => {
		const p = await ( await browser.newContext( { viewport: { width: 1280, height: 900 } } ) ).newPage();
		p.on( 'pageerror', ( e ) => errors.push( 'form: ' + e.message ) );
		await p.goto( form.url );
		await sleep( 700 );
		// The three buttons in a form with a required field; the sending itself is held back.
		await p.evaluate( () => {
			const f = document.createElement( 'form' );
			f.method = 'post';
			f.action = '/slow';
			f.innerHTML = '<input name="who" required>';
			const inner = document.querySelector( '.refraction-element-abs0001' ).parentElement;
			inner.parentElement.insertBefore( f, inner );
			f.appendChild( inner );
		} );
		// Answered without a page, so the button can be looked at while the answer is awaited: its state is read by the page itself.
		await p.route( '**/slow', async ( r ) => {
			await sleep( 700 );
			await r.fulfill( { status: 204 } );
		} );
		await p.evaluate( () => document.addEventListener( 'click', ( e ) => setTimeout( () => {
			const b = e.target.closest( '.rf-ab__btn' );
			window.seen = { sent: b.classList.contains( 'is-sending' ), done: b.classList.contains( 'is-done' ), busy: b.getAttribute( 'aria-busy' ), ring: !! b.querySelector( '.rf-ab__spinner' ) };
		}, 250 ), true ) );
		const state = ( id ) => p.locator( `.refraction-element-${ id } .rf-ab__btn` ).evaluate( ( b ) => ( { sent: b.classList.contains( 'is-sending' ), done: b.classList.contains( 'is-done' ), busy: b.getAttribute( 'aria-busy' ), ring: !! b.querySelector( '.rf-ab__spinner' ) } ) );
		const press = async ( id ) => {
			await p.locator( `.refraction-element-${ id } .rf-ab__btn` ).click( { noWaitAfter: true } );
			await sleep( 1200 );
			return p.evaluate( () => window.seen );
		};
		const no = [ await press( 'abs0001' ), await press( 'abs0002' ), await press( 'abs0003' ) ];
		check( 'form', 'a form that refuses (a required field empty) never shows "Sent", a check or a busy button', no.every( ( s ) => ! s.sent && ! s.done && 'true' !== s.busy ), JSON.stringify( no ) );
		await p.fill( 'input[name=who]', 'Ann' );
		const busy = await press( 'abs0002' );
		check( 'form', 'sending: the button shows it is busy', 'true' === busy.busy && busy.ring, JSON.stringify( busy ) );
		await p.locator( '.refraction-element-abs0002' ).screenshot( { path: join( SHOTS, 'busy.png' ) } );
		await p.evaluate( () => window.dispatchEvent( new PageTransitionEvent( 'pageshow', { persisted: true } ) ) );
		check( 'form', 'back on the page it is ready again', 'true' !== ( await state( 'abs0002' ) ).busy );
		check( 'form', 'sending: Paper plane takes off', ( await press( 'abs0001' ) ).sent );
	};

	const editorCheck = async () => {
		const ed = await ( await browser.newContext( { viewport: { width: 1440, height: 950 } } ) ).newPage();
		ed.on( 'pageerror', ( e ) => errors.push( 'editor: ' + e.message ) );
		await ed.goto( `${ BASE }/wp-login.php` );
		await ed.fill( '#user_login', 'admin' );
		await ed.fill( '#user_pass', 'admin' );
		await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 60000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ themed.id }&action=refraction`, { timeout: 60000 } );
		await ed.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 60000 } );
		await sleep( 2500 );
		const pv = ed.frameLocator( '#refraction-preview-iframe' );
		let calls = 0;
		ed.on( 'request', ( r ) => /admin-ajax/.test( r.url() ) && /render_widget/.test( r.postData() || '' ) && calls++ );
		const set = ( id, settings ) => ed.evaluate( ( [ i, v ] ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( i ), settings: v } ), [ id, settings ] );
		const redrawn = [];
		const ids = DESIGNS.map( ( d, i ) => `abt${ String( i ).padStart( 4, '0' ) }` );
		await pv.locator( '.rf-ab' ).evaluateAll( ( els ) => els.forEach( ( e ) => {
			e.kept = true;
		} ) );
		for ( const id of ids ) {
			await set( id, { text: 'Go <b>now' } );
		}
		await sleep( 2500 );
		for ( let i = 0; i < ids.length; i++ ) {
			const s = await pv.locator( `.refraction-element-${ ids[ i ] } .rf-ab` ).evaluate( ( e ) => ( { kept: !! e.kept, texts: [ ...e.querySelectorAll( '.rf-ab__text, .rf-ab__copy, .rf-ab__wipe' ) ].map( ( t ) => t.textContent.trim() ) } ) );
			if ( 'plane' !== DESIGNS[ i ] && ( ! s.kept || ! s.texts.every( ( t ) => 'Go <b>now' === t ) ) ) {
				redrawn.push( DESIGNS[ i ] + JSON.stringify( s ) );
			}
		}
		check( 'edit mode', 'typing changes the text in place in 21 designs (Paper plane, letter by letter, is drawn again)', ! redrawn.length && calls <= 1, `${ calls } calls; ${ redrawn.slice( 0, 3 ) }` );
		await set( ids[ 0 ], { text: '' } );
		await sleep( 1500 );
		await set( ids[ 0 ], { text: 'Back' } );
		await sleep( 1500 );
		check( 'edit mode', 'an emptied text and a new one both show', 'Back' === ( await pv.locator( `.refraction-element-${ ids[ 0 ] } .rf-ab__text` ).innerText() ).trim() );
		await ed.evaluate( ( id ) => $e.run( 'document/elements/select', { container: refraction.getContainer( id ) } ), ids[ 0 ] );
		await sleep( 1500 );
		const pics = await ed.$$eval( '.refraction-control-design img', ( els ) => ( { n: els.length, ok: els.every( ( e ) => e.naturalWidth > 60 ), names: els.every( ( e ) => e.parentElement.querySelector( 'span' ).offsetHeight > 5 ), faded: els.filter( ( e ) => '1' !== getComputedStyle( e.parentElement ).opacity ).length } ) );
		check( 'panel', 'Design: 22 pictures in their real colors, with their names', 22 === pics.n && pics.ok && pics.names && ! pics.faded, JSON.stringify( pics ) );
		await ed.screenshot( { path: join( SHOTS, 'panel.png' ) } );
		const goldTile = ed.locator( '.refraction-control-design input[value="gold"] + label' );
		if ( await goldTile.count() ) {
			await goldTile.click();
			await sleep( 1800 );
		}
		check( 'panel', 'a click on a picture changes the design at once', 1 === await pv.locator( `.refraction-element-${ ids[ 0 ] } .rf-ab--gold` ).count() );
	};

	try {
		// Independent pages: side by side, in twos.
		await Promise.all( [ ( async () => {
			await themeCheck();
			await extraCheck();
		} )(), ( async () => {
			await phoneCheck();
			await formCheck();
			await editorCheck();
		} )() ].map( ( job ) => job.catch( ( e ) => check( 'run', 'finished', false, e.stack ) ) ) );
		check( 'errors', 'no script errors', ! errors.length, errors.join( ' || ' ) );
	} finally {
		await browser.close();
		server?.kill();
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall animated button (0.199.0) checks passed' );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 1 );
} );

#!/usr/bin/env node
/**
 * Skeleton loading (0.185.0), SQLite test site, Chromium: Site Settings > Skeleton Loading.
 * - a list that fetches new results (Posts with page numbers) turns its current cards into a skeleton, but only once
 *   the wait passes the delay (a quick answer never flashes it); text becomes bars, pictures blocks; nothing moves;
 *   aria-busy and inert while it shows; the new results replace it;
 * - Load More keeps the cards shown and adds skeleton cards after them, removed when the new cards arrive;
 * - a picture that has not arrived shimmers in its space until it loads;
 * - reduced motion: a still skeleton; phone (390 px): skeleton fits, nothing wider than the screen;
 * - Site Settings: lists and tables off gives the old fade; My color, the delay and the animation apply;
 * - Edit Mode: the Skeleton Loading tab lists its settings; "Show it in the editor preview" shows the skeleton at
 *   once, a changed animation applies live, off returns to normal.
 *
 * Usage: node scripts/check-skeleton.mjs [--site /tmp/rf-tl-site] [--port 8981] [--shots /tmp/skeleton-shots]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-tl-site' );
const PORT = arg( 'port', '8981' );
const SHOTS = arg( 'shots', '/tmp/skeleton-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 600 ) }` }` );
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
const logSize = () => ( existsSync( LOG ) ? statSync( LOG ).size : 0 );
const logTail = ( from ) => ( existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( from ) : '' );
const up = async () => {
	try {
		await fetch( `${ BASE }/wp-login.php` );
		return true;
	} catch {
		return false;
	}
};

function page( title, elements ) {
	const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' ] );
	wp( [ 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( elements ) ] );
	wp( [ 'post', 'update', id, '--page_template=refraction_canvas' ] );
	return { id, url: `${ BASE }/?page_id=${ id }` };
}

/** Site Settings: merge these into the active kit's settings (null removes one) and drop the cached CSS. */
const kitSet = ( values ) => {
	const code = `$kit = (int) get_option( 'refraction_active_kit' ); $s = get_post_meta( $kit, '_refraction_page_settings', true ); $s = is_array( $s ) ? $s : [];
		foreach ( json_decode( ${ JSON.stringify( JSON.stringify( values ) ) }, true ) as $k => $v ) { if ( null === $v ) { unset( $s[ $k ] ); } else { $s[ $k ] = $v; } }
		update_post_meta( $kit, '_refraction_page_settings', $s ); \\Refraction\\Plugin::$instance->files_manager->clear_cache();`;
	wp( [ 'eval', code ] );
};

/** Hold the loop's REST answers back by `ms` (0: answer at once). */
const slowLoops = async ( p, ms ) => {
	await p.unroute( ( u ) => u.href.includes( 'loop-page' ) ).catch( () => {} );
	await p.route( ( u ) => u.href.includes( 'loop-page' ), async ( route ) => {
		if ( ms ) {
			await sleep( ms );
		}
		await route.continue().catch( () => {} );
	} );
};

/** What the first loop card shows: its title text colour and fill, picture, and the items box state. */
const state = ( p, loopSel ) => p.evaluate( ( sel ) => {
	const loop = document.querySelector( sel );
	const box = loop.querySelector( '.refraction-loop-items' );
	const items = [ ...box.children ];
	const real = items.filter( ( n ) => ! n.classList.contains( 'rf-sk-ghost' ) );
	const title = real[ 0 ]?.querySelector( 'h1,h2,h3,h4,h5,h6' );
	const img = real[ 0 ]?.querySelector( 'img' );
	const cs = title ? getComputedStyle( title ) : null;
	return {
		on: box.classList.contains( 'rf-sk-on' ),
		busy: box.getAttribute( 'aria-busy' ),
		inert: box.inert,
		opacity: getComputedStyle( box ).opacity,
		height: Math.round( box.getBoundingClientRect().height ),
		count: real.length,
		ghosts: items.filter( ( n ) => n.classList.contains( 'rf-sk-ghost' ) ).length,
		ghostHidden: items.filter( ( n ) => n.classList.contains( 'rf-sk-ghost' ) ).every( ( n ) => 'true' === n.getAttribute( 'aria-hidden' ) && n.inert ),
		ghostTitle: ( () => {
			const g = items.find( ( n ) => n.classList.contains( 'rf-sk-ghost' ) )?.querySelector( 'h1,h2,h3,h4,h5,h6' );
			return g ? getComputedStyle( g ).color : null;
		} )(),
		titles: real.map( ( n ) => n.querySelector( 'h1,h2,h3,h4,h5,h6' )?.textContent.trim() ),
		color: cs?.color,
		fill: cs?.webkitTextFillColor,
		bg: cs?.backgroundImage || '',
		bgColor: cs?.backgroundColor,
		anim: cs?.animationName,
		animDur: cs?.animationDuration,
		imgPos: img ? getComputedStyle( img ).objectPosition : null,
		excerpt: real[ 0 ]?.querySelector( '.refraction-post__excerpt' ) ? getComputedStyle( real[ 0 ].querySelector( '.refraction-post__excerpt' ) ).color : null,
		more: real[ 0 ]?.querySelector( '.refraction-post__read-more' ) ? getComputedStyle( real[ 0 ].querySelector( '.refraction-post__read-more' ) ).color : null,
		moreBg: real[ 0 ]?.querySelector( '.refraction-post__read-more' ) ? getComputedStyle( real[ 0 ].querySelector( '.refraction-post__read-more' ) ).backgroundImage : null,
		imgBg: img ? getComputedStyle( img ).backgroundImage : null,
	};
}, loopSel );

const CLEAR = 'rgba(0, 0, 0, 0)';

async function main() {
	if ( ! existsSync( join( WPDIR, 'wp-config.php' ) ) ) {
		throw new Error( `no WordPress at ${ WPDIR }; run scripts/setup-menu-test-site.sh` );
	}
	mkdirSync( SHOTS, { recursive: true } );
	let server;
	if ( ! ( await up() ) ) {
		server = spawn( 'php', [ '-S', `127.0.0.1:${ PORT }`, '-t', WPDIR ], { stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } } );
		for ( let i = 0; i < 50 && ! ( await up() ); i++ ) {
			await sleep( 200 );
		}
	}

	const logStart = logSize();
	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];
	const made = [];
	const watch = ( p, label ) => p.on( 'pageerror', ( e ) => errors.push( `${ label }: ${ e.message }` ) );

	try {
		kitSet( { rf_sk_data: null, rf_sk_images: null, rf_sk_color_mode: null, rf_sk_color: null, rf_sk_delay: null, rf_sk_animation: null } );

		// Posts with pictures (one picture for all of them).
		const pic = join( SHOTS, 'pic.png' );
		const shot = await ( await browser.newContext( { viewport: { width: 800, height: 500 } } ) ).newPage();
		await shot.setContent( '<body style="margin:0;background:linear-gradient(135deg,#1e508c,#e86a3a)"></body>' );
		await shot.screenshot( { path: pic } );
		await shot.context().close();
		const img = wp( [ 'media', 'import', pic, '--porcelain' ] ).trim();
		const cat = wp( [ 'term', 'create', 'category', `Skeleton ${ Date.now() }`, '--porcelain' ] ).trim();
		for ( let i = 1; i <= 9; i++ ) {
			const id = wp( [ 'post', 'create', '--post_status=publish', `--post_title=Skeleton post ${ i }`, `--post_content=Words for post ${ i }. A second sentence so the excerpt has two lines on a phone.`, `--post_category=${ cat }`, `--post_date=2026-01-${ String( 10 + i ).padStart( 2, '0' ) } 10:00:00`, '--porcelain' ] );
			wp( [ 'post', 'meta', 'update', id, '_thumbnail_id', img ] );
			made.push( id );
		}
		const query = { query_include_term_ids: [ cat ], query_ignore_sticky_posts: 'yes', query_exclude_current: '', query_orderby: 'date', query_order: 'DESC' };
		const box = ( id, elements ) => ( { id, elType: 'container', settings: { padding: { unit: 'px', top: '30', right: '20', bottom: '30', left: '20', isLinked: false } }, elements } );
		const w = ( id, widgetType, settings ) => ( { id, elType: 'widget', widgetType, settings, elements: [] } );
		const demo = page( 'Skeleton', [
			box( 'skb0001', [ w( 'skpost1', 'posts', { skin: 'cards', query_posts_per_page: 3, pagination_type: 'numbers', ...query } ) ] ),
			box( 'skb0002', [ w( 'skmore1', 'posts', { skin: 'classic', query_posts_per_page: 3, pagination_type: 'load_more', load_more_label: 'Load more', ...query } ) ] ),
		] );
		made.push( demo.id );
		const NUM = '.refraction-element-skpost1 .refraction-loop';
		const MORE = '.refraction-element-skmore1 .refraction-loop';
		const pageTwo = `${ NUM } .refraction-pagination a[data-page="2"]`;

		// ---------------------------------------------------------------- site, desktop
		const ctx = await browser.newContext( { viewport: { width: 1280, height: 900 } } );
		const p = await ctx.newPage();
		watch( p, 'site' );
		await p.goto( demo.url );
		await p.waitForSelector( NUM );
		const loaded = await p.evaluate( () => ( { cfg: window.refractionSkeleton, css: !! document.querySelector( 'link[id^="refraction-skeleton"]' ) } ) );
		check( 'site', 'the skeleton script and styles load, both skeletons on by default', loaded.css && true === loaded.cfg?.data && true === loaded.cfg?.images, JSON.stringify( loaded ) );

		const before = await state( p, NUM );
		await slowLoops( p, 1600 );
		await p.click( pageTwo );
		await sleep( 90 );
		const early = await state( p, NUM );
		check( 'site', 'no skeleton before the delay (200 ms) passes', ! early.on, JSON.stringify( early ) );
		await sleep( 450 );
		const during = await state( p, NUM );
		check( 'site', 'then the cards turn into a skeleton: the part is busy and inert, not faded', during.on && 'true' === during.busy && true === during.inert && '1' === during.opacity, JSON.stringify( during ) );
		check( 'site', 'titles become bars: no letters, a shining fill you can see', CLEAR === during.color && CLEAR === during.fill && /linear-gradient/.test( during.bg ) && 'rf-sk-shine' === during.anim && CLEAR !== during.bgColor && ! /, 0\)$/.test( during.bgColor ), JSON.stringify( during ) );
		check( 'site', 'the excerpt and Read more become bars too', CLEAR === during.excerpt && CLEAR === during.more && /linear-gradient/.test( during.moreBg ), JSON.stringify( during ) );
		check( 'site', 'pictures become blocks', /linear-gradient/.test( during.imgBg || '' ) && /-99999px/.test( during.imgPos || '' ), JSON.stringify( during ) );
		check( 'site', 'nothing moves: same cards, same height', during.count === before.count && Math.abs( during.height - before.height ) <= 1, `${ before.height } -> ${ during.height }` );
		await p.screenshot( { path: join( SHOTS, 'site-skeleton.png' ) } );
		await p.waitForFunction( ( sel ) => ! document.querySelector( sel ).classList.contains( 'is-loading' ), NUM, { timeout: 10000 } );
		const after = await state( p, NUM );
		check( 'site', 'the new results replace it: page 2, readable, no busy state left', ! after.on && null === after.busy && ! after.inert && CLEAR !== after.color && after.titles.join() !== before.titles.join(), JSON.stringify( after ) );

		// A quick answer never shows it.
		await slowLoops( p, 0 );
		await p.evaluate( ( sel ) => {
			window.__skSeen = false;
			new MutationObserver( () => {
				if ( document.querySelector( `${ sel } .rf-sk-on` ) ) {
					window.__skSeen = true;
				}
			} ).observe( document.querySelector( sel ), { subtree: true, attributes: true } );
		}, NUM );
		await p.click( `${ NUM } .refraction-pagination a[data-page="1"]` );
		await p.waitForFunction( ( sel ) => ! document.querySelector( sel ).classList.contains( 'is-loading' ), NUM );
		await sleep( 400 );
		check( 'site', 'an answer quicker than the delay shows no skeleton at all', false === await p.evaluate( () => window.__skSeen ) );

		// Load More: skeleton cards after the shown ones.
		await slowLoops( p, 1600 );
		const moreBefore = await state( p, MORE );
		await p.click( `${ MORE } .refraction-loop-more` );
		await sleep( 550 );
		const moreDuring = await state( p, MORE );
		check( 'load more', 'the shown cards stay readable; skeleton cards wait after them', ! moreDuring.on && moreDuring.count === moreBefore.count && moreDuring.ghosts >= 1 && CLEAR !== moreDuring.color && CLEAR === moreDuring.ghostTitle, JSON.stringify( moreDuring ) );
		check( 'load more', 'skeleton cards are hidden from screen readers and cannot be focused', moreDuring.ghostHidden );
		await p.locator( `${ MORE } .refraction-loop-items` ).screenshot( { path: join( SHOTS, 'site-load-more.png' ) } );
		await p.waitForFunction( ( sel ) => ! document.querySelector( sel ).classList.contains( 'is-loading' ), MORE, { timeout: 10000 } );
		const moreAfter = await state( p, MORE );
		check( 'load more', 'the new cards arrive in their place, the skeleton cards are gone', 0 === moreAfter.ghosts && 6 === moreAfter.count, JSON.stringify( moreAfter ) );

		// Records Table and Event Calendar: the same, on their own parts (their class names, their is-loading).
		const others = await p.evaluate( async () => {
			const host = document.querySelector( '.refraction' );
			const wrap = document.createElement( 'div' );
			wrap.innerHTML = '<div class="rf-rt"><div class="rf-rt__top"><input type="search" value="x"></div><div class="rf-rt__scroll"><table><tbody><tr><td>Booking 12</td><td><span class="rf-badge">Paid</span></td></tr></tbody></table></div></div>' +
				'<div class="rf-cal"><div class="rf-cal-loader" hidden></div><div class="rf-cal-month"><div class="rf-cal-day"><span>14</span><a class="rf-cal-ev">Concert</a></div></div></div>';
			host.appendChild( wrap );
			const rt = wrap.querySelector( '.rf-rt' );
			const cal = wrap.querySelector( '.rf-cal' );
			rt.classList.add( 'is-loading' );
			cal.classList.add( 'is-loading' );
			await new Promise( ( r ) => setTimeout( r, 450 ) );
			const td = getComputedStyle( wrap.querySelector( 'td' ) );
			const day = getComputedStyle( wrap.querySelector( '.rf-cal-day span' ) );
			const out = {
				rt: wrap.querySelector( '.rf-rt__scroll' ).classList.contains( 'rf-sk-on' ),
				search: wrap.querySelector( '.rf-rt__top' ).classList.contains( 'rf-sk-on' ) || 'rgba(0, 0, 0, 0)' === getComputedStyle( wrap.querySelector( 'input' ) ).color,
				td: [ td.color, td.backgroundImage.slice( 0, 15 ) ],
				cal: wrap.querySelector( '.rf-cal-month' ).classList.contains( 'rf-sk-on' ),
				day: [ day.color, day.backgroundImage.slice( 0, 15 ) ],
			};
			rt.classList.remove( 'is-loading' );
			cal.classList.remove( 'is-loading' );
			await new Promise( ( r ) => setTimeout( r, 50 ) );
			out.cleared = ! wrap.querySelector( '.rf-sk-on' ) && ! wrap.querySelector( '.rf-sk-root' );
			wrap.remove();
			return out;
		} );
		check( 'other widgets', 'Records Table: its rows become bars, its search box stays usable', others.rt && ! others.search && CLEAR === others.td[ 0 ] && /gradient/.test( others.td[ 1 ] ), JSON.stringify( others ) );
		check( 'other widgets', 'Event Calendar: its month becomes a skeleton (day numbers as bars)', others.cal && CLEAR === others.day[ 0 ] && /gradient/.test( others.day[ 1 ] ), JSON.stringify( others ) );
		check( 'other widgets', 'both return to normal when they finish loading', others.cleared, JSON.stringify( others ) );

		// Pictures: shimmer until they arrive.
		let release;
		const held = new Promise( ( r ) => ( release = r ) );
		await p.route( ( u ) => /\/uploads\/.*\/pic[^/]*$/.test( u.pathname ), async ( route ) => {
			await held;
			await route.continue().catch( () => {} );
		} );
		await p.goto( demo.url, { waitUntil: 'domcontentloaded' } );
		await p.waitForSelector( `${ NUM } img` );
		await sleep( 500 );
		const waiting = await p.evaluate( ( sel ) => {
			const i = document.querySelector( `${ sel } img` );
			return { cls: i.classList.contains( 'rf-sk-wait' ), bg: getComputedStyle( i ).backgroundImage, src: i.currentSrc || i.src, complete: i.complete, mark: i.dataset.rfSk || '', cfg: window.refractionSkeleton, loading: i.loading };
		}, NUM );
		check( 'pictures', 'a picture still arriving shimmers in its space', waiting.cls && /linear-gradient/.test( waiting.bg ), JSON.stringify( waiting ) );
		release();
		await p.waitForFunction( ( sel ) => document.querySelector( `${ sel } img` ).complete, NUM, { timeout: 10000 } );
		await sleep( 200 );
		const arrived = await p.evaluate( ( sel ) => [ ...document.querySelectorAll( `${ sel } img` ) ].some( ( i ) => i.classList.contains( 'rf-sk-wait' ) ), NUM );
		check( 'pictures', 'the shimmer goes once the picture has arrived', ! arrived );

		// An Image with a link and a width in percent keeps its room while it is on its way: nothing below it jumps.
		const image = { url: wp( [ 'eval', `echo wp_get_attachment_url( ${ img } );` ] ), id: Number( img ) };
		const linked = page( 'Skeleton linked pictures', [ box( 'skb0009', [ 100, 50 ].map( ( size ) => w( `skimg${ size }`, 'image', { image, image_size: 'full', width: { unit: '%', size }, link_to: 'custom', link: { url: '#' }, caption_source: 'custom', caption: 'Words' } ) ) ) ] );
		made.push( linked.id );
		await p.unroute( ( u ) => /\/uploads\//.test( u.pathname ) ).catch( () => {} );
		for ( const width of [ 1280, 390 ] ) {
			const lp = await p.context().newPage();
			await lp.setViewportSize( { width, height: 844 } );
			let go;
			const wait = new Promise( ( r ) => ( go = r ) );
			await lp.route( ( u ) => /\/uploads\/.*\/pic[^/]*$/.test( u.pathname ), async ( route ) => {
				await wait;
				await route.continue().catch( () => {} );
			} );
			await lp.goto( linked.url, { waitUntil: 'domcontentloaded' } );
			await lp.waitForSelector( '.refraction-widget-image img.rf-sk-wait', { state: 'attached' } );
			await sleep( 400 );
			const room = () => lp.evaluate( () => [ ...document.querySelectorAll( '.refraction-widget-image' ) ].map( ( e ) => [ Math.round( e.offsetHeight ), Math.round( e.querySelector( 'img' ).offsetWidth ), Math.round( e.querySelector( 'img' ).getBoundingClientRect().left ) ] ) );
			const held1 = await room();
			go();
			await lp.waitForFunction( () => [ ...document.querySelectorAll( '.refraction-widget-image img' ) ].every( ( i ) => i.complete && i.naturalWidth && ! i.classList.contains( 'rf-sk-wait' ) ), null, { timeout: 10000 } );
			const held2 = await room();
			check( 'pictures', `a linked picture with a width in percent keeps its room while it arrives (${ width })`, held1.every( ( r, i ) => r.every( ( v, k ) => Math.abs( v - held2[ i ][ k ] ) <= 2 ) ), `${ JSON.stringify( held1 ) } -> ${ JSON.stringify( held2 ) }` );
			await lp.close();
		}

		// Videos, embeds and Lottie animations: a shimmer in their space until they have arrived.
		const media = page( 'Skeleton media', [
			box( 'skb0003', [
				w( 'skhtml1', 'html', { html: `<iframe class="sk-frame" src="${ BASE }/?sk-embed=1" width="400" height="225" title="Embed"></iframe><video class="sk-video" src="${ BASE }/sk-clip.mp4" preload="auto" width="400" height="225" muted></video>` } ),
				w( 'sklott1', 'refraction-lottie', { source: 'url', url: '/sk-anim.json', width: { unit: 'px', size: 200 } } ),
			] ),
		] );
		made.push( media.id );
		const gates = {};
		const gate = ( name ) => new Promise( ( r ) => ( gates[ name ] = r ) );
		const embedHeld = gate( 'embed' );
		const videoHeld = gate( 'video' );
		const lottieHeld = gate( 'lottie' );
		await p.route( ( u ) => u.search.includes( 'sk-embed=1' ), async ( route ) => {
			await embedHeld;
			await route.fulfill( { contentType: 'text/html', body: '<!doctype html><p>Embedded</p>' } ).catch( () => {} );
		} );
		await p.route( ( u ) => u.pathname.endsWith( '/sk-clip.mp4' ), async ( route ) => {
			await videoHeld;
			await route.abort().catch( () => {} );
		} );
		await p.route( ( u ) => u.pathname.endsWith( '/sk-anim.json' ), async ( route ) => {
			await lottieHeld;
			await route.fulfill( { contentType: 'application/json', body: JSON.stringify( { v: '5.7.4', fr: 30, ip: 0, op: 30, w: 100, h: 100, nm: 'sk', ddd: 0, assets: [], layers: [ { ddd: 0, ind: 1, ty: 4, nm: 'dot', sr: 1, ks: { o: { a: 0, k: 100 }, r: { a: 0, k: 0 }, p: { a: 0, k: [ 50, 50, 0 ] }, a: { a: 0, k: [ 0, 0, 0 ] }, s: { a: 0, k: [ 100, 100, 100 ] } }, ao: 0, shapes: [ { ty: 'el', p: { a: 0, k: [ 0, 0 ] }, s: { a: 0, k: [ 40, 40 ] }, nm: 'e' }, { ty: 'fl', c: { a: 0, k: [ 0.2, 0.4, 0.8, 1 ] }, o: { a: 0, k: 100 }, nm: 'f' } ], ip: 0, op: 30, st: 0, bm: 0 } ] } ) } ).catch( () => {} );
		} );
		await p.goto( media.url, { waitUntil: 'domcontentloaded' } );
		await p.waitForSelector( '.sk-frame' );
		await sleep( 700 );
		const mediaState = () => p.evaluate( () => {
			const look = ( el ) => el && { wait: el.classList.contains( 'rf-sk-wait' ), bg: getComputedStyle( el ).backgroundImage.slice( 0, 15 ), h: Math.round( el.getBoundingClientRect().height ), state: el.dataset.state || '' };
			return { frame: look( document.querySelector( '.sk-frame' ) ), video: look( document.querySelector( '.sk-video' ) ), lottie: look( document.querySelector( '.refraction-lottie' ) ) };
		} );
		const holding = await mediaState();
		check( 'media', 'an embed still loading shimmers in its space', holding.frame.wait && /gradient/.test( holding.frame.bg ), JSON.stringify( holding.frame ) );
		check( 'media', 'a video still loading shimmers in its space', holding.video.wait && /gradient/.test( holding.video.bg ), JSON.stringify( holding.video ) );
		check( 'media', 'a Lottie animation not ready yet: a shimmering square where it will play', /gradient/.test( holding.lottie.bg ) && holding.lottie.h >= 190 && ! holding.lottie.state, JSON.stringify( holding.lottie ) );
		gates.embed();
		gates.video();
		gates.lottie();
		await p.waitForFunction( () => document.querySelector( '.refraction-lottie' )?.dataset.state, null, { timeout: 15000 } );
		await sleep( 500 );
		const done = await mediaState();
		check( 'media', 'each shimmer goes once it has arrived (or failed)', ! done.frame.wait && ! done.video.wait && ! /gradient/.test( done.lottie.bg ) && 'ready' === done.lottie.state, JSON.stringify( done ) );
		await ctx.close();

		// ---------------------------------------------------------------- reduced motion
		const calm = await browser.newContext( { viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' } );
		const c = await calm.newPage();
		watch( c, 'reduced' );
		await c.goto( demo.url );
		await c.waitForSelector( NUM );
		await slowLoops( c, 1600 );
		await c.click( pageTwo );
		await sleep( 550 );
		const still = await state( c, NUM );
		check( 'reduced motion', 'the skeleton shows, still (no sweep)', still.on && '0s' === still.animDur, JSON.stringify( still ) );
		await calm.close();

		// ---------------------------------------------------------------- phone
		const phone = await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } );
		const m = await phone.newPage();
		watch( m, 'phone' );
		await m.goto( demo.url );
		await m.waitForSelector( NUM );
		await slowLoops( m, 1600 );
		const mBefore = await state( m, NUM );
		await m.locator( pageTwo ).tap();
		await sleep( 550 );
		const mDuring = await state( m, NUM );
		const overflow = await m.evaluate( () => document.documentElement.scrollWidth - window.innerWidth );
		check( 'phone', 'a tap on a page number shows the skeleton in the same space', mDuring.on && Math.abs( mDuring.height - mBefore.height ) <= 1, `${ mBefore.height } -> ${ mDuring.height } ${ JSON.stringify( mDuring ) }` );
		check( 'phone', 'nothing wider than the screen', overflow <= 0, String( overflow ) );
		await m.locator( NUM ).screenshot( { path: join( SHOTS, 'phone-skeleton.png' ) } );
		await phone.close();

		// ---------------------------------------------------------------- Site Settings
		kitSet( { rf_sk_data: '' } );
		const off = await ( await browser.newContext( { viewport: { width: 1280, height: 900 } } ) ).newPage();
		watch( off, 'off' );
		await off.goto( demo.url );
		await off.waitForSelector( NUM );
		await slowLoops( off, 1600 );
		await off.click( pageTwo );
		await sleep( 550 );
		const fade = await state( off, NUM );
		check( 'settings', 'lists and tables off: the old fade, no skeleton', ! fade.on && Number( fade.opacity ) < 0.7, JSON.stringify( fade ) );
		await off.context().close();

		kitSet( { rf_sk_data: 'yes', rf_sk_color_mode: 'custom', rf_sk_color: '#FF0000', rf_sk_delay: { unit: 'px', size: 700 }, rf_sk_animation: 'pulse' } );
		const own = await ( await browser.newContext( { viewport: { width: 1280, height: 900 } } ) ).newPage();
		watch( own, 'custom' );
		await own.goto( demo.url );
		await own.waitForSelector( NUM );
		await slowLoops( own, 2200 );
		await own.click( pageTwo );
		await sleep( 450 );
		const notYet = await state( own, NUM );
		check( 'settings', 'Wait Before Showing 700 ms: none at 450 ms', ! notYet.on, JSON.stringify( notYet ) );
		await sleep( 600 );
		const mine = await state( own, NUM );
		check( 'settings', 'then it shows in My color, with the Pulse animation', mine.on && 'rgb(255, 0, 0)' === mine.bgColor && 'rf-sk-pulse' === mine.anim, JSON.stringify( mine ) );
		await own.context().close();
		kitSet( { rf_sk_color_mode: null, rf_sk_color: null, rf_sk_delay: null, rf_sk_animation: null, rf_sk_data: null } );

		// ---------------------------------------------------------------- Edit Mode
		const ectx = await browser.newContext( { viewport: { width: 1500, height: 1000 } } );
		const ed = await ectx.newPage();
		ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'editor: ' + e.message ) );
		await ed.goto( `${ BASE }/wp-login.php` );
		await ed.fill( '#user_login', 'admin' );
		await ed.fill( '#user_pass', 'admin' );
		await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ demo.id }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 120000 } );
		await sleep( 2500 );
		const pv = ed.frameLocator( '#refraction-preview-iframe' );
		const pvState = () => pv.locator( 'body' ).evaluate( ( b ) => {
			const t = b.querySelector( '.refraction-element-skpost1 .refraction-loop-items h1, .refraction-element-skpost1 .refraction-loop-items h2, .refraction-element-skpost1 .refraction-loop-items h3' );
			const i = b.querySelector( '.refraction-element-skpost1 img' );
			const cs = getComputedStyle( t );
			let kit = 'n/a';
			try {
				const e = window.parent.refraction;
				kit = { id: e.config?.kit_id, doc: !! e.documents?.get?.( e.config?.kit_id ), v: e.documents?.get?.( e.config?.kit_id )?.container?.settings?.get?.( 'rf_sk_preview' ), active: b.classList.contains( 'refraction-editor-active' ), js: !! b.ownerDocument.querySelector( 'script[src*="skeleton-frontend"]' ) };
			} catch ( x ) {
				kit = String( x );
			}
			return { kit, cls: b.classList.contains( 'rf-sk-preview' ), color: cs.color, anim: cs.animationName, img: getComputedStyle( i ).objectPosition };
		} );
		const normal = await pvState();
		check( 'edit mode', 'the preview shows the page normally at first', ! normal.cls && CLEAR !== normal.color, JSON.stringify( normal ) );

		await ed.evaluate( () => $e.run( 'panel/global/open' ) );
		await ed.waitForFunction( () => Object.keys( $e.components.get( 'panel/global' )?.getTabs?.() || {} ).includes( 'settings-skeleton' ), null, { timeout: 60000 } );
		const menu = await ed.evaluate( () => [ ...document.querySelectorAll( '#refraction-panel .refraction-panel-menu-item-title' ) ].map( ( e ) => e.innerText.trim() ) );
		check( 'settings', 'the Site Settings menu lists Skeleton Loading', menu.includes( 'Skeleton Loading' ), JSON.stringify( menu ) );
		await ed.evaluate( () => $e.route( 'panel/global/settings-skeleton' ) );
		await sleep( 1500 );
		const fields = await ed.evaluate( () => [ ...document.querySelectorAll( '#refraction-panel .refraction-control' ) ].map( ( ctl ) => [ ...ctl.classList ].find( ( x ) => x.startsWith( 'refraction-control-rf_sk_' ) ) ).filter( Boolean ) );
		const want = [ 'rf_sk_data', 'rf_sk_images', 'rf_sk_preview', 'rf_sk_color_mode', 'rf_sk_animation', 'rf_sk_speed', 'rf_sk_radius', 'rf_sk_delay' ];
		check( 'settings', 'Skeleton Loading lists its settings', want.every( ( k ) => fields.includes( `refraction-control-${ k }` ) ), JSON.stringify( fields ) );

		const setKit = ( values ) => ed.evaluate( ( v ) => $e.run( 'document/elements/settings', { container: refraction.documents.get( refraction.config.kit_id ).container, settings: v } ), values );
		await setKit( { rf_sk_preview: 'yes' } );
		await sleep( 1200 );
		const shown = await pvState();
		check( 'edit mode', 'Show it in the editor preview: lists and pictures become a skeleton at once', shown.cls && CLEAR === shown.color && 'rf-sk-shine' === shown.anim && /-99999px/.test( shown.img ), JSON.stringify( shown ) );
		await ed.screenshot( { path: join( SHOTS, 'editor-preview.png' ) } );
		await setKit( { rf_sk_animation: 'pulse' } );
		await sleep( 1500 );
		const pulsed = await pvState();
		check( 'edit mode', 'a changed animation applies in the preview at once', 'rf-sk-pulse' === pulsed.anim, JSON.stringify( pulsed ) );
		await setKit( { rf_sk_preview: '', rf_sk_animation: 'shine' } );
		await sleep( 1200 );
		const back = await pvState();
		check( 'edit mode', 'switched off: the page shows normally again', ! back.cls && CLEAR !== back.color, JSON.stringify( back ) );
		await ectx.close();

		check( 'console', 'no JavaScript errors', 0 === errors.length, errors.slice( 0, 5 ).join( ' | ' ) );
		const phpLog = logTail( logStart ).trim();
		check( 'php', 'nothing in the PHP error log', '' === phpLog, phpLog.slice( 0, 700 ) );
	} catch ( err ) {
		check( 'script', err.message.split( '\n' )[ 0 ], false );
		console.error( err );
	} finally {
		for ( const id of made ) {
			try {
				wp( [ 'post', 'delete', id, '--force' ] );
			} catch {}
		}
		await browser.close();
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall skeleton checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

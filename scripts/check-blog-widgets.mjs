#!/usr/bin/env node
/**
 * Blog Posts and Blog Archive (0.204.0) on a real WordPress (SQLite test site, Chromium).
 * - Site: each of the seven layouts on a saved page at 1280, 820 and 390 px: the posts, their places, nothing wider than
 *   the screen, touch sizes, the row to swipe; the category label, details, Read more; Load more; what is hidden stays so.
 * - Archive: a category through a Theme Builder template: its name, description, tools, filter, search, order, the address
 *   that follows, a shared address, no scripts, and the REST endpoint's answers to what it does not know.
 * - Edit Mode: every layout and every visible setting shows at once in the preview.
 * - Motion: how posts arrive, and nothing hidden or moving with reduced motion.
 *
 * Usage: node scripts/check-blog-widgets.mjs [--site DIR] [--port N] [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );
const HERE = dirname( fileURLToPath( import.meta.url ) );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-cur-site' );
const PORT = arg( 'port', '8982' );
const SHOTS = arg( 'shots', '/tmp/blog-widgets-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ ( 'string' === typeof evidence ? evidence : JSON.stringify( evidence ) ).slice( 0, 2500 ) }` }` );
};

const LAYOUTS = [ 'cards', 'lead', 'overlay', 'mosaic', 'list', 'index', 'timeline' ];
const PAGES = Object.fromEntries( LAYOUTS.map( ( layout ) => [ layout, [ [ `bw${ layout }`, 'blog-posts', { layout, query_posts_per_page: 'mosaic' === layout ? 7 : 8, no_image: 'panel', ...( 'lead' === layout ? { column_gap: { unit: 'px', size: 44 } } : {} ), ...( 'cards' === layout ? { show_read_more: 'yes', meta_items: [ 'author', 'date', 'reading', 'comments' ], term_place: 'picture' } : {} ) } ] ] ] ) );
PAGES.more = [ [ 'bwmore', 'blog-posts', { layout: 'lead', query_posts_per_page: 5, pagination_type: 'load_more', lm_text: 'Show older posts', lm_background_color: '#c2185b', arrive: 'rise' } ] ];
PAGES.swipe = [ [ 'bwswipe', 'blog-posts', { layout: 'overlay', on_phones: 'swipe', query_posts_per_page: 4 } ] ];
PAGES.labels = [ 'overlay', 'list' ].map( ( layout ) => [ `bwl${ layout }`, 'blog-posts', { layout, term_place: 'picture', list_side: 'turns', picture_radius: { unit: 'px', top: '18', right: '18', bottom: '18', left: '18', isLinked: true }, query_posts_per_page: 3 } ] );
PAGES.months = [ [ 'bwmonths', 'blog-posts', { layout: 'timeline', query_posts_per_page: 2, pagination_type: 'load_more' } ] ];
PAGES.edit = [ [ 'bwedit', 'blog-posts', { query_posts_per_page: 6 } ], [ 'baedit', 'blog-archive', { archive_posts_per_page: 4 } ] ];

function seed( action ) {
	const out = execFileSync( 'php', [ '-d', 'memory_limit=1G', WPCLI, `--path=${ WPDIR }`, '--allow-root', 'eval-file', join( HERE, 'fixtures/blog-seed.php' ) ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ], env: { ...process.env, BLOG_ACTION: action, BLOG_PAGES: JSON.stringify( PAGES ) } } );

	return JSON.parse( out.slice( out.indexOf( '{' ) ) );
}

const logSize = () => ( existsSync( LOG ) ? statSync( LOG ).size : 0 );
const overflow = ( page ) => page.evaluate( () => document.documentElement.scrollWidth - document.documentElement.clientWidth );

/** What a blog widget shows: its posts with their place, size and texts. */
const read = ( target, id ) => target.evaluate( ( wid ) => {
	const root = document.querySelector( `[data-id="${ wid }"]` );
	const r = ( el ) => {
		const b = el.getBoundingClientRect();
		return { x: Math.round( b.left ), y: Math.round( b.top + window.scrollY ), w: Math.round( b.width ), h: Math.round( b.height ) };
	};
	return {
		cls: root.className + ' ' + root.querySelector( '.rf-blog' ).className,
		dates: [ ...root.querySelectorAll( '.rf-blog-date' ) ].map( ( d ) => d.dataset.date ),
		count: root.querySelector( '.rf-blog-count' )?.textContent || '',
		posts: [ ...root.querySelectorAll( '.rf-blog-post' ) ].map( ( p ) => {
			const pic = p.querySelector( '.rf-blog-post__pic' );
			const title = p.querySelector( '.rf-blog-post__title' );
			return {
				...r( p ),
				cls: p.className,
				title: title.textContent.trim(),
				size: Math.round( parseFloat( getComputedStyle( title ).fontSize ) ),
				pic: pic && { ...r( pic ), img: !! pic.querySelector( 'img' ), seen: getComputedStyle( pic ).opacity },
				term: p.querySelector( '.rf-blog-post__term' )?.textContent || '',
				termColor: p.querySelector( '.rf-blog-post__term' ) ? getComputedStyle( p.querySelector( '.rf-blog-post__term' ) ).color : '',
				meta: [ ...p.querySelectorAll( '.rf-blog-post__meta > *' ) ].map( ( m ) => m.textContent.trim() ),
				excerpt: p.querySelector( '.rf-blog-post__excerpt' )?.textContent || '',
				button: p.querySelector( '.refraction-button' )?.textContent.replace( /\s+/g, ' ' ).trim() || '',
				opacity: getComputedStyle( p ).opacity,
			};
		} ),
	};
}, id );

const titles = ( state ) => state.posts.map( ( p ) => p.title );
const sameRow = ( a, b ) => Math.abs( a.y - b.y ) < 4;

/** Whether two posts lie over each other. */
const overlaps = ( posts ) => posts.some( ( a, i ) => posts.slice( i + 1 ).some( ( b ) => a.x < b.x + b.w - 2 && b.x < a.x + a.w - 2 && a.y < b.y + b.h - 2 && b.y < a.y + a.h - 2 ) );

/* ------------------------------------------------------------------ the site */

async function siteLayouts( browser, S, errors ) {
	const widths = { desktop: 1280, tablet: 820, phone: 390 };

	await Promise.all( Object.entries( widths ).map( async ( [ name, width ] ) => {
		const context = await browser.newContext( 'phone' === name ? { viewport: { width, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width, height: 900 } } );
		const page = await context.newPage();
		page.on( 'pageerror', ( e ) => errors.push( `${ name }: ${ e.message }` ) );

		for ( const layout of LAYOUTS ) {
			await page.goto( S.pages[ layout ].url, { waitUntil: 'load' } );
			await page.evaluate( () => [ ...document.images ].forEach( ( i ) => ( i.loading = 'eager' ) ) );
			const loaded = await page.waitForFunction( () => [ ...document.querySelectorAll( '.rf-blog-post__pic img' ) ].every( ( i ) => i.complete && i.naturalWidth > 0 ), null, { timeout: 8000 } ).then( () => true, () => false );
			check( `${ name } ${ layout }`, 'every picture loads', loaded );
			// Pictures are decoded aside: a screenshot taken now would miss some.
			await page.evaluate( () => Promise.all( [ ...document.querySelectorAll( '.rf-blog-post__pic img' ) ].map( ( i ) => i.decode() ) ) );
			const s = await read( page, `bw${ layout }` );
			const [ a, b, c ] = s.posts;
			const want = 'mosaic' === layout ? 7 : 8;
			const area = `${ name } ${ layout }`;

			check( area, `${ want } posts, each with a title and a size, none over another, nothing wider than the screen`, want === s.posts.length && s.posts.every( ( p ) => p.title && p.h > 30 && p.w > 60 ) && ! overlaps( s.posts ) && await overflow( page ) <= 0, { n: s.posts.length, over: overlaps( s.posts ), wide: await overflow( page ), posts: s.posts.map( ( p ) => [ p.x, p.y, p.w, p.h ] ) } );

			if ( 'cards' === layout ) {
				check( area, `columns: ${ { desktop: 3, tablet: 2, phone: 1 }[ name ] }`, { desktop: sameRow( a, c ), tablet: sameRow( a, b ) && ! sameRow( a, c ), phone: ! sameRow( a, b ) }[ name ] );

				if ( 'desktop' === name ) {
					check( area, 'details in the chosen order: author, date, reading time, comments', 4 === a.meta.length && /admin/i.test( a.meta[ 0 ] ) && /2026/.test( a.meta[ 1 ] ) && /^\d+ min read$/.test( a.meta[ 2 ] ) && /comment/.test( a.meta[ 3 ] ), a.meta );
					check( area, 'reading time counts the words (420 words: 3 minutes)', '3 min read' === a.meta[ 2 ], a.meta[ 2 ] );
					check( area, 'the Read more button is the Button widget and names its post to screen readers', /^Read more .*Seven quiet lochs/.test( a.button ), a.button );
					check( area, 'a category label on the picture; above the title when there is no picture to put it on', 'Walks' === a.term && 'rgb(27, 31, 39)' === a.termColor, [ a.term, a.termColor ] );
					const none = s.posts.find( ( p ) => p.title.startsWith( 'Bothies' ) );
					check( area, 'a post without a picture gets a tinted panel as large as a picture', none.pic && ! none.pic.img && Math.abs( none.pic.h - a.pic.h ) < 3, [ none.pic, a.pic ] );
					const hit = await page.evaluate( () => {
						const p = document.querySelector( '.rf-blog-post' );
						const at = ( el ) => {
							const r = el.getBoundingClientRect(); return document.elementFromPoint( r.left + ( r.width / 2 ), r.top + ( r.height / 2 ) )?.closest( 'a' )?.href;
						};
						p.scrollIntoView( { block: 'center', behavior: 'instant' } );
						return { post: p.querySelector( '.rf-blog-post__title a' ).href, excerpt: at( p.querySelector( '.rf-blog-post__excerpt' ) ), term: at( p.querySelector( '.rf-blog-post__term' ) ), termHref: p.querySelector( '.rf-blog-post__term' ).href, button: at( p.querySelector( '.refraction-button' ) ) };
					} );
					check( area, 'a click anywhere on a post opens it; its category opens the category', hit.post === hit.excerpt && hit.post === hit.button && hit.term === hit.termHref && hit.term !== hit.post, hit );
				}
			}

			if ( 'lead' === layout ) {
				// 0.218.1: twelve columns with a wide gap were wider than a phone, and a container that hides what is over its edge kept the page from telling.
				const edge = await page.evaluate( () => { const g = document.querySelector( '.rf-blog--lead > .refraction-loop-items' ).getBoundingClientRect(); return Math.max( ...[ ...document.querySelectorAll( '.rf-blog--lead .rf-blog-post' ) ].map( ( e ) => e.getBoundingClientRect().right ) ) - g.right; } );
				check( area, 'with 44 px between columns the stories still end where their widget ends', edge < 1.5, edge );
				const side = s.posts.filter( ( p ) => /is-side/.test( p.cls ) );
				check( area, 'one large story, four small ones, the rest below', /is-lead/.test( a.cls ) && 4 === side.length && a.size > side[ 0 ].size, s.posts.map( ( p ) => p.cls ) );
				check( area, { desktop: 'the small ones stand beside the large one', tablet: 'the small ones stand two by two below it', phone: 'the small ones stand below it, picture beside the title' }[ name ],
					{ desktop: side.every( ( p ) => p.x > a.x + a.w && p.y < a.y + a.h ), tablet: a.w > 700 && sameRow( side[ 0 ], side[ 1 ] ), phone: side.every( ( p ) => p.y > a.y + a.h - 2 && p.pic.w < 140 && p.w > 300 ) }[ name ], side.map( ( p ) => [ p.x, p.y, p.w ] ) );
				check( area, 'no excerpt on the small ones', !! a.excerpt && side.every( ( p ) => ! p.excerpt ) );
			}

			if ( [ 'overlay', 'mosaic' ].includes( layout ) ) {
				check( area, 'the picture fills the tile and the text is white on it', s.posts.every( ( p ) => Math.abs( p.pic.w - p.w ) < 2 && Math.abs( p.pic.h - p.h ) < 2 && 'rgb(255, 255, 255)' === p.termColor ), s.posts.map( ( p ) => [ p.w, p.pic.w, p.h, p.pic.h, p.termColor ] )[ 0 ] );
			}

			if ( [ 'overlay', 'mosaic' ].includes( layout ) ) {
				const shade = await page.$$eval( '.rf-blog-post', ( els ) => els.map( ( p ) => {
					const body = p.querySelector( '.rf-blog-post__body' );
					return { above: Math.round( p.querySelector( '.rf-blog-post__term' ).getBoundingClientRect().top - body.getBoundingClientRect().top ), bg: getComputedStyle( body ).backgroundImage };
				} ) );
				check( area, 'the shade reaches above the first line of text in every tile, however small', shade.every( ( x ) => x.above >= 60 && /gradient/.test( x.bg ) ), shade );
			}

			if ( 'mosaic' === layout && 'phone' !== name ) {
				const box = { l: Math.min( ...s.posts.map( ( p ) => p.x ) ), r: Math.max( ...s.posts.map( ( p ) => p.x + p.w ) ), t: Math.min( ...s.posts.map( ( p ) => p.y ) ), b: Math.max( ...s.posts.map( ( p ) => p.y + p.h ) ) };
				const gap = 24;
				const filled = s.posts.reduce( ( sum, p ) => sum + ( ( p.w + 24 ) * ( p.h + gap ) ), 0 ) / ( ( box.r - box.l + 24 ) * ( box.b - box.t + gap ) );
				check( area, 'the tiles leave no hole', filled > 0.98 && filled < 1.02, filled );
			}

			if ( 'list' === layout ) {
				check( area, 'phone' === name ? 'the picture above the text, full width' : 'the picture beside the text', 'phone' === name ? a.pic.w > 330 && a.h > a.pic.h + 40 : a.pic.w < a.w / 2, [ a.w, a.h, a.pic ] );
			}

			if ( 'index' === layout ) {
				check( area, 'headlines: large titles, no excerpt', a.size >= ( 'phone' === name ? 20 : 26 ) && ! a.excerpt, a.size );

				if ( 'desktop' === name ) {
					const row = page.locator( '.rf-blog-post' ).nth( 1 );
					const at = async () => row.locator( '.rf-blog-post__pic' ).evaluate( ( el ) => ( { o: getComputedStyle( el ).opacity, x: Math.round( el.getBoundingClientRect().left ), w: el.offsetWidth } ) );
					const rest = await at();
					const bounds = await row.boundingBox();
					await page.mouse.move( bounds.x + 200, bounds.y + ( bounds.height / 2 ) );
					await page.waitForTimeout( 60 );
					await page.mouse.move( bounds.x + 220, bounds.y + ( bounds.height / 2 ) );
					await page.waitForTimeout( 600 );
					const first = await at();
					await page.screenshot( { path: join( SHOTS, 'index-hover.png' ) } );
					await page.mouse.move( bounds.x + 620, bounds.y + ( bounds.height / 2 ), { steps: 6 } );
					await page.waitForTimeout( 700 );
					const second = await at();
					check( area, 'the picture shows at the pointer, large, and follows it', first.w >= 200 && '0' === rest.o && '1' === first.o && Math.abs( second.x - first.x - 400 ) < 12, { rest, first, second } );
					await page.mouse.move( 2, 2 );
				} else if ( 'phone' === name ) {
					check( area, 'touch: a small picture beside the title, always there', '1' === a.pic.seen && a.pic.w < 100 && a.pic.x > a.x + 200, a.pic );
				}
			}

			if ( 'timeline' === layout ) {
				check( area, 'the months, each once, newest first', '2026-12,2026-11,2026-10' === s.dates.join(), s.dates );
				check( area, 'the day is not said twice', ! a.meta.some( ( m ) => /2026/.test( m ) ), a.meta );
			}

			await page.screenshot( { path: join( SHOTS, `${ layout }-${ name }.png` ), fullPage: true } );
		}

		if ( 'phone' === name ) {
			await page.goto( S.pages.swipe.url, { waitUntil: 'load' } );
			const s = await read( page, 'bwswipe' );
			const moved = await page.evaluate( async () => {
				const row = document.querySelector( '.refraction-loop-items' );
				row.scrollTo( { left: 260, behavior: 'instant' } );
				await new Promise( ( r ) => setTimeout( r, 500 ) );
				return row.scrollLeft;
			} );
			check( 'phone swipe', 'the posts stand in one row that swipes, the next one showing, the page not wider', sameRow( s.posts[ 0 ], s.posts[ 3 ] ) && s.posts[ 1 ].x < 390 && moved > 200 && await overflow( page ) <= 0, { xs: s.posts.map( ( p ) => p.x ), moved } );
			await page.screenshot( { path: join( SHOTS, 'swipe-phone.png' ) } );
		}

		await context.close();
	} ) );
}

async function siteMore( browser, S, errors ) {
	const page = await ( await browser.newContext( { viewport: { width: 1280, height: 900 } } ) ).newPage();

	await page.goto( S.pages.labels.url, { waitUntil: 'load' } );
	const labels = await page.evaluate( () => [ ...document.querySelectorAll( '.rf-blog-post' ) ].map( ( p ) => {
		p.scrollIntoView( { block: 'center', behavior: 'instant' } );
		const [ t, pic, body ] = [ '.rf-blog-post__term', '.rf-blog-post__pic', '.rf-blog-post__title' ].map( ( q ) => p.querySelector( q ).getBoundingClientRect() );
		const at = ( r ) => document.elementFromPoint( r.left + ( r.width / 2 ), r.top + ( r.height / 2 ) )?.closest( 'a' )?.href;

		return at( t ) === p.querySelector( '.rf-blog-post__term' ).href && at( body ) === p.querySelector( '.rf-blog-post__title a' ).href && t.left >= pic.left && t.right <= pic.right && t.top >= pic.top;
	} ) );
	check( 'rounded corners', 'a tile is rounded with its picture', '18px' === await page.locator( '.rf-blog--overlay .rf-blog-post' ).first().evaluate( ( p ) => getComputedStyle( p ).borderTopLeftRadius ) );
	check( 'category on the picture', 'Picture tiles and List (sides in turns): the label lies on its picture and opens the category; the title opens the post', 6 === labels.length && labels.every( Boolean ), labels );
	page.on( 'pageerror', ( e ) => errors.push( `more: ${ e.message }` ) );
	await page.goto( S.pages.more.url, { waitUntil: 'load' } );
	const button = page.locator( '.refraction-loop-more .refraction-button' );
	const look = await button.evaluate( ( b ) => ( { bg: getComputedStyle( b ).backgroundColor, text: b.textContent.trim(), href: b.getAttribute( 'href' ) } ) );
	check( 'load more', 'the button is the Button widget, with its words, color and a real address', 'rgb(194, 24, 91)' === look.bg && 'Show older posts' === look.text && /rpage-bwmore=2/.test( look.href ), look );
	await button.scrollIntoViewIfNeeded();
	await button.click();
	await page.waitForFunction( () => 10 === document.querySelectorAll( '.rf-blog-post:not(.rf-sk-ghost)' ).length, null, { timeout: 15000 } );
	await page.waitForTimeout( 1500 );
	const s = await read( page, 'bwmore' );
	check( 'load more', 'five more posts, as cards, with no second large story and none twice', 10 === new Set( titles( s ) ).size && 1 === s.posts.filter( ( p ) => /is-lead/.test( p.cls ) ).length && s.posts.slice( 5 ).every( ( p ) => /is-card/.test( p.cls ) ), s.posts.map( ( p ) => p.cls ) );
	check( 'load more', 'the posts that arrived are fully shown, with nothing left on them by the animation', s.posts.slice( 5 ).every( ( p ) => '1' === p.opacity ) && 0 === await page.locator( '.rf-blog-post[style*="transform"], .rf-blog-post[style*="opacity"]' ).count() );

	await page.goto( S.pages.months.url, { waitUntil: 'load' } );
	await page.locator( '.refraction-loop-more .refraction-button' ).click();
	await page.waitForFunction( () => 4 === document.querySelectorAll( '.rf-blog-post:not(.rf-sk-ghost)' ).length, null, { timeout: 15000 } );
	const m = await read( page, 'bwmonths' );
	check( 'load more', 'timeline: a month that goes on is not named again', m.dates.length === new Set( m.dates ).size, m.dates );
	await page.context().close();

	// Reduced motion: everything is there at once.
	const still = await ( await browser.newContext( { viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' } ) ).newPage();
	await still.goto( S.pages.more.url, { waitUntil: 'load' } );
	await still.waitForTimeout( 500 );
	const r = await read( still, 'bwmore' );
	check( 'reduced motion', 'no post waits hidden for an animation', r.posts.every( ( p ) => '1' === p.opacity ) );
	await still.context().close();

	const plain = await ( await browser.newContext( { javaScriptEnabled: false } ) ).newPage();
	await plain.goto( S.pages.more.url );
	check( 'no scripts', 'the posts and the way to the next page are there', 5 === await plain.locator( '.rf-blog-post' ).count() && /rpage-bwmore=2/.test( await plain.locator( '.refraction-loop-more a' ).getAttribute( 'href' ) ) );
	await plain.context().close();
}

/* --------------------------------------------------------------- the archive */

async function archive( browser, S, errors ) {
	const context = await browser.newContext( { viewport: { width: 1280, height: 900 } } );
	const page = await context.newPage();
	page.on( 'pageerror', ( e ) => errors.push( `archive: ${ e.message }` ) );
	const requests = [];
	page.on( 'request', ( q ) => q.url().includes( 'loop-page' ) && requests.push( q ) );
	const settled = async () => {
		await page.waitForTimeout( 450 );
		await page.waitForFunction( () => ! document.querySelector( '.rf-blog.is-loading' ), null, { timeout: 15000 } );
		await page.waitForTimeout( 350 );
	};

	// A category: its own name, description and posts.
	await page.goto( S.walks, { waitUntil: 'load' } );
	let s = await read( page, 'barch' );
	const head = await page.evaluate( () => ( { h1: document.querySelector( '.rf-blog-head h1' )?.textContent.trim(), about: document.querySelector( '.rf-blog-head__about' )?.textContent.trim(), chips: document.querySelectorAll( '.rf-blog-chip' ).length } ) );
	check( 'category', 'its name as the page\'s h1 and its description', 'Walks' === head.h1 && /^Routes we have walked/.test( head.about ), head );
	check( 'category', 'only its posts: 3 of 6 on the first page', 3 === s.posts.length && s.posts.every( ( p ) => 'Walks' === p.term ) && '6 posts' === s.count, { c: s.count, t: titles( s ) } );
	check( 'category', 'no filter when every post has the same category', 0 === head.chips, head );
	await page.screenshot( { path: join( SHOTS, 'archive-category.png' ), fullPage: true } );

	// The whole year: a filter that has something to choose.
	const year = new URL( S.walks ).origin + '/?m=2026';
	await page.goto( year, { waitUntil: 'load' } );
	s = await read( page, 'barch' );
	const chips = await page.$$eval( '.rf-blog-chip', ( els ) => els.map( ( e ) => e.textContent.trim() ) );
	check( 'archive', 'the filter lists what the archive has, most posts first', 'All,Walks,' === chips.slice( 0, 2 ).join() + ',' && chips.includes( 'Food and drink' ), chips );
	const all = s.count;
	await page.screenshot( { path: join( SHOTS, 'archive-desktop.png' ), fullPage: true } );

	await page.locator( '.rf-blog-chip', { hasText: 'Food and drink' } ).click();
	await settled();
	s = await read( page, 'barch' );
	check( 'archive', 'a filter shows its posts without leaving the page, and the count follows', '4 posts' === s.count && s.posts.every( ( p ) => 'Food and drink' === p.term ) && 1 === requests.length, { count: s.count, was: all, n: requests.length } );
	check( 'archive', 'the address follows the filter', new RegExp( `rcat-barch=${ S.terms[ 'food-and-drink' ] }` ).test( page.url() ), page.url() );
	const next = await page.locator( '.refraction-pagination a.next' ).getAttribute( 'href' );
	check( 'archive', 'the page links keep the filter', /rcat-barch=\d+/.test( next ) && /rpage-barch=2/.test( next ), next );
	await page.locator( '.refraction-pagination a.next' ).click();
	await settled();
	s = await read( page, 'barch' );
	check( 'archive', 'its second page has the fourth post', 1 === s.posts.length && 'Food and drink' === s.posts[ 0 ].term, titles( s ) );

	await page.selectOption( '.rf-blog-sort select', 'title' );
	await settled();
	s = await read( page, 'barch' );
	check( 'archive', 'A to Z orders the filtered posts', 'A bakery map for the long way north' === s.posts[ 0 ].title && titles( s ).join() === [ ...titles( s ) ].sort().join(), titles( s ) );

	await page.locator( '.rf-blog-chip' ).first().click();
	await settled();
	await page.fill( '.rf-blog-find input', 'bothies' );
	await settled();
	s = await read( page, 'barch' );
	check( 'archive', 'search as you type, with the words in the count', 1 === s.posts.length && /^Bothies/.test( s.posts[ 0 ].title ) && '1 post for "bothies"' === s.count, { t: titles( s ), c: s.count } );
	const shared = page.url();
	await page.fill( '.rf-blog-find input', 'zzzz nothing' );
	await settled();
	check( 'archive', 'nothing found says so', await page.locator( '.refraction-loop-empty, .rf-blog-count' ).allTextContents().then( ( t ) => /0 posts for/.test( t.join( ' ' ) ) ) && 0 === await page.locator( '.rf-blog-post' ).count(), await page.locator( '.rf-blog' ).innerText() );
	check( 'archive', 'and shows the message', await page.locator( '.refraction-loop-empty' ).isVisible().catch( () => false ) );

	// Two quick choices: the last one wins.
	await page.fill( '.rf-blog-find input', '' );
	await settled();
	await page.evaluate( () => [ ...document.querySelectorAll( '.rf-blog-chip' ) ].slice( 1, 4 ).forEach( ( c ) => c.click() ) );
	await settled();
	await settled();
	s = await read( page, 'barch' );
	const last = await page.locator( '.rf-blog-chip.is-active' ).innerText();
	check( 'archive', 'chosen quickly one after another, the last choice is what shows', s.posts.length > 0 && s.posts.every( ( p ) => p.term === last ), { last, terms: s.posts.map( ( p ) => p.term ) } );

	// A shared address, and without scripts.
	const plain = await ( await browser.newContext( { javaScriptEnabled: false, viewport: { width: 1280, height: 900 } } ) ).newPage();
	await plain.goto( shared );
	check( 'shared address', 'opens the same list, tools filled in, without scripts', 1 === await plain.locator( '.rf-blog-post' ).count() && 'bothies' === await plain.locator( '.rf-blog-find input' ).inputValue() );
	await plain.goto( year );
	await plain.fill( '.rf-blog-find input', 'winter light' );
	await plain.locator( '.rf-blog-find__go' ).click( { force: true } );
	await plain.waitForLoadState();
	check( 'no scripts', 'the search button searches this archive', 1 === await plain.locator( '.rf-blog-post' ).count() && /2026/.test( plain.url() ), plain.url() );
	await plain.goto( year + '&rfind-barch=' + encodeURIComponent( '"><script>window.bad=1</script>' ) + '&rcat-barch=999999&rsort-barch=drop' );
	check( 'safety', 'words from the address are printed as text', ! ( await plain.content() ).includes( '<script>window.bad' ) );
	await plain.context().close();

	// The endpoint: only what it knows.
	const token = await page.locator( '.rf-blog' ).getAttribute( 'data-token' );
	const ask = ( body ) => page.evaluate( async ( b ) => {
		const r = await fetch( window.refractionLoop.restUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Refraction-Nonce': window.refractionLoop.nonce }, body: JSON.stringify( b ) } );
		return { status: r.status, ...( await r.json() ) };
	}, { token, page: 1, ...body } );
	const odd = await ask( { sort: 'rand; DROP', filter: { taxonomy: 'user', term_id: 1 }, search: '' } );
	check( 'endpoint', 'an unknown order or taxonomy is ignored', 200 === odd.status && odd.summary === all, { s: odd.status, sum: odd.summary, all } );
	const draft = await ask( { search: 'Hidden draft' } );
	check( 'endpoint', 'a draft is never found', 0 === draft.found, draft.summary );
	check( 'endpoint', 'a changed token is refused', 400 === ( await ask( { token: token.slice( 0, -3 ) + 'abc' } ) ).status );
	await context.close();

	// Phone.
	const phone = await ( await browser.newContext( { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } ) ).newPage();
	await phone.goto( year, { waitUntil: 'load' } );
	const m = await phone.evaluate( () => {
		const b = ( q ) => [ ...document.querySelectorAll( q ) ].map( ( e ) => e.getBoundingClientRect() );
		return { chips: b( '.rf-blog-chip' ).map( ( r ) => [ Math.round( r.top ), Math.round( r.height ) ] ), fields: b( '.rf-blog-field' ).map( ( r ) => Math.round( r.height ) ), font: [ ...document.querySelectorAll( '.rf-blog-field' ) ].map( ( e ) => parseFloat( getComputedStyle( e ).fontSize ) ) };
	} );
	check( 'archive phone', 'categories in one row to swipe, all tools big enough to tap, no zoom on the fields', 1 === new Set( m.chips.map( ( c ) => c[ 0 ] ) ).size && m.chips.every( ( c ) => c[ 1 ] >= 40 ) && m.fields.every( ( h ) => h >= 44 ) && m.font.every( ( f ) => f >= 16 ) && await overflow( phone ) <= 0, m );
	await phone.locator( '.rf-blog-chip', { hasText: 'Places to stay' } ).tap();
	await phone.waitForTimeout( 1500 );
	const ps = await read( phone, 'barch' );
	check( 'archive phone', 'a tap filters', ps.posts.length > 0 && ps.posts.every( ( p ) => 'Places to stay' === p.term ), ps.posts.map( ( p ) => p.term ) );
	await phone.screenshot( { path: join( SHOTS, 'archive-phone.png' ), fullPage: true } );
	await phone.context().close();
}

/* -------------------------------------------------------------- Edit Mode */

async function editMode( browser, S, errors ) {
	const context = await browser.newContext( { viewport: { width: 1500, height: 950 } } );
	const page = await context.newPage();
	page.on( 'pageerror', ( e ) => errors.push( `editor: ${ e.message }` ) );
	await page.goto( `${ BASE }/wp-login.php` );
	await page.fill( '#user_login', 'admin' );
	await page.fill( '#user_pass', 'admin' );
	await Promise.all( [ page.waitForURL( /wp-admin/, { waitUntil: 'commit', timeout: 60000 } ), page.click( '#wp-submit' ) ] );
	await page.goto( `${ BASE }/wp-admin/post.php?post=${ S.pages.edit.id }&action=refraction`, { timeout: 120000, waitUntil: 'domcontentloaded' } );
	await page.waitForFunction( () => window.refraction?.documents?.getCurrent()?.container && !! document.querySelector( '#refraction-preview-iframe' )?.contentDocument?.querySelector( '[data-id="bwedit"] .rf-blog-post' ), null, { timeout: 120000 } );
	const frame = page.frame( { name: 'refraction-preview-iframe' } ) || page.frames().find( ( f ) => f.url().includes( 'refraction-preview' ) );
	await frame.waitForSelector( '[data-id="baedit"] .rf-blog-post', { timeout: 60000 } );

	const open = async ( id ) => {
		await page.evaluate( ( el ) => {
			const c = window.refraction.getContainer( el );
			window.$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
		}, id );
		await page.waitForTimeout( 500 );
	};
	const set = ( id, settings ) => page.evaluate( ( [ el, values ] ) => window.$e.run( 'document/elements/settings', { container: window.refraction.getContainer( el ), settings: values, options: { external: true } } ), [ id, settings ] );
	const until = async ( name, fn, param ) => {
		const ok = await frame.waitForFunction( fn, param, { timeout: 12000 } ).then( () => true, () => false );
		check( 'edit mode', name, ok, ok ? '' : await frame.evaluate( () => document.querySelector( '[data-id="bwedit"]' ).className + ' | ' + document.querySelector( '[data-id="bwedit"] .rf-blog' )?.outerHTML.slice( 0, 500 ) ) );
	};

	check( 'edit mode', 'both widgets show posts, neither is marked empty', 6 === await frame.locator( '[data-id="bwedit"] .rf-blog-post' ).count() && 0 === await frame.locator( '.refraction-widget-empty' ).count() );

	// The layout is chosen from pictures in the panel.
	await open( 'bwedit' );
	const pictures = await page.$$eval( '#refraction-panel .refraction-control-layout img', ( els ) => els.map( ( i ) => i.naturalWidth > 0 ) );
	check( 'edit mode', 'the panel shows a picture of each of the seven layouts', 7 === pictures.length && pictures.every( Boolean ), pictures );
	await page.screenshot( { path: join( SHOTS, 'edit-panel.png' ) } );

	for ( const layout of LAYOUTS.slice( 1 ).concat( 'cards' ) ) {
		await page.locator( `#refraction-panel .refraction-control-layout input[value="${ layout }"]` ).evaluate( ( i ) => i.click() );
		await until( `layout ${ layout } shows at once when its picture is clicked`, ( l ) => !! document.querySelector( `[data-id="bwedit"] .rf-blog--${ l } .rf-blog-post` ), layout );
	}

	const steps = [
		[ 'Read more', { show_read_more: 'yes', rm_text: 'Open it' }, () => /Open it/.test( document.querySelector( '[data-id="bwedit"] .refraction-button' )?.textContent || '' ) ],
		[ 'Read more: button color', { rm_background_color: '#00695c' }, () => 'rgb(0, 105, 92)' === getComputedStyle( document.querySelector( '[data-id="bwedit"] .refraction-button' ) ).backgroundColor ],
		[ 'category on the picture', { term_place: 'picture' }, () => !! document.querySelector( '[data-id="bwedit"] .rf-blog-post__pic .rf-blog-post__terms' ) ],
		[ 'details', { meta_items: [ 'comments' ] }, () => /comment/.test( document.querySelector( '[data-id="bwedit"] .rf-blog-post__meta' )?.textContent || '' ) ],
		[ 'words at most', { excerpt_length: 3 }, () => 3 === document.querySelector( '[data-id="bwedit"] .rf-blog-post__excerpt' )?.textContent.trim().split( ' ' ).length ],
		[ 'image ratio', { image_ratio: '1 / 1' }, () => {
			const r = document.querySelector( '[data-id="bwedit"] .rf-blog-post__pic' ).getBoundingClientRect(); return Math.abs( r.width - r.height ) < 2;
		} ],
		[ 'title color', { title_color: '#ad1457' }, () => 'rgb(173, 20, 87)' === getComputedStyle( document.querySelector( '[data-id="bwedit"] .rf-blog-post__title a' ) ).color ],
		[ 'box: background and padding', { post_bg_background: 'classic', post_bg_color: '#fff3e0', post_padding: { unit: 'px', top: '20', right: '20', bottom: '20', left: '20', isLinked: true } }, () => {
			const c = getComputedStyle( document.querySelector( '[data-id="bwedit"] .rf-blog-post' ) ); return 'rgb(255, 243, 224)' === c.backgroundColor && '20px' === c.paddingLeft;
		} ],
		[ 'the category label stays on the picture when the post has padding: it', {}, () => {
			const [ t, p ] = [ '.rf-blog-post__pic .rf-blog-post__term', '.rf-blog-post__pic' ].map( ( q ) => document.querySelector( `[data-id="bwedit"] ${ q }` ).getBoundingClientRect() ); return t.left > p.left + 6 && t.top > p.top + 6;
		} ],
		[ 'alignment', { text_align: 'center' }, () => 'center' === getComputedStyle( document.querySelector( '[data-id="bwedit"] .rf-blog-post' ) ).textAlign ],
		[ 'columns', { columns: '2' }, () => 2 === getComputedStyle( document.querySelector( '[data-id="bwedit"] .refraction-loop-items' ) ).gridTemplateColumns.split( ' ' ).length ],
		[ 'Load more', { pagination_type: 'load_more', lm_text: 'Older' }, () => 'Older' === document.querySelector( '[data-id="bwedit"] .refraction-loop-more' )?.textContent.trim() ],
	];

	for ( const [ name, settings, test ] of steps ) {
		await set( 'bwedit', settings );
		await until( `${ name } shows at once`, test );
	}

	await page.waitForTimeout( 800 );
	await set( 'bwedit', { arrive_duration: 1500 } );
	await open( 'bwedit' );
	await page.locator( '#refraction-panel .refraction-tab-control-style' ).click();
	await page.waitForTimeout( 400 );
	// The widget's own entrance stands first in the element's one Reveal animation section.
	await page.locator( '#refraction-panel .refraction-control-section_effects .refraction-panel-heading' ).click();
	await page.waitForTimeout( 400 );
	await page.screenshot( { path: join( SHOTS, 'edit-arrive.png' ) } );
	await page.locator( '#refraction-panel .refraction-control-arrive select' ).selectOption( 'rise', { timeout: 8000 } );
	const moved = await frame.waitForFunction( () => [ ...document.querySelectorAll( '[data-id="bwedit"] .rf-blog-post' ) ].some( ( p ) => 1 > parseFloat( getComputedStyle( p ).opacity ) ), null, { timeout: 4000, polling: 'raf' } ).then( () => true, () => false );
	check( 'edit mode', 'a chosen arrival plays at once', moved );
	await until( 'and leaves every post shown', () => [ ...document.querySelectorAll( '[data-id="bwedit"] .rf-blog-post' ) ].every( ( p ) => '1' === getComputedStyle( p ).opacity && ! p.style.transform ) );

	const archiveSteps = [
		[ 'archive title (the Heading\'s own words and tag)', { ttl_title: 'From the notebook', ttl_header_size: 'h2' }, () => 'From the notebook' === document.querySelector( '[data-id="baedit"] h2.refraction-heading-title' )?.textContent.trim() ],
		[ 'archive title color', { ttl_title_color: '#1565c0' }, () => 'rgb(21, 101, 192)' === getComputedStyle( document.querySelector( '[data-id="baedit"] .refraction-heading-title' ) ).color ],
		[ 'archive title as a pill, with its badge', { ttl_rf_pill: 'yes', ttl_rf_pill_badge: '9' }, () => '9' === document.querySelector( '[data-id="baedit"] .rf-pill__badge' )?.textContent.trim() && 'rgb(221, 247, 238)' === getComputedStyle( document.querySelector( '[data-id="baedit"] .refraction-heading-title' ) ).backgroundColor ],
		[ 'highlighted words in the title', { ttl_rf_pill: '', ttl_rf_dual: 'yes', ttl_rf_dual_text: 'of 2026', ttl_rf_dual_color: '#d84315' }, () => 'rgb(216, 67, 21)' === getComputedStyle( document.querySelector( '[data-id="baedit"] .refraction-heading-dual' ) || document.body ).color ],
		[ 'words highlighted in the title', { ttl_rf_dual: '', ttl_rf_hl_words: 'notebook' }, () => 'notebook' === document.querySelector( '[data-id="baedit"] .refraction-heading-title .refraction-heading-dual, [data-id="baedit"] .refraction-heading-title mark, [data-id="baedit"] .refraction-heading-title span' )?.textContent.trim() ],
		[ 'own description', { about: 'Notes from the road.' }, () => /Notes from the road/.test( document.querySelector( '[data-id="baedit"] .rf-blog-head__about' )?.textContent || '' ) ],
		[ 'filter look: underlined tabs', { filter_look: 'line' }, () => /inset/.test( getComputedStyle( document.querySelector( '[data-id="baedit"] .rf-blog-chip.is-active' ) ).boxShadow ) ],
		[ 'number of posts per category', { filter_count: 'yes' }, () => !! document.querySelector( '[data-id="baedit"] .rf-blog-chip__count' ) ],
		[ 'search box off', { show_search: '' }, () => ! document.querySelector( '[data-id="baedit"] .rf-blog-find' ) ],
		[ 'order menu off', { show_sort: '' }, () => ! document.querySelector( '[data-id="baedit"] .rf-blog-sort' ) ],
	];

	for ( const [ name, settings, test ] of archiveSteps ) {
		await set( 'baedit', settings );
		await until( `${ name } shows at once`, test );
	}

	await frame.locator( '[data-id="baedit"]' ).scrollIntoViewIfNeeded();
	await page.screenshot( { path: join( SHOTS, 'edit-archive.png' ) } );
	await context.close();
}

/* -------------------------------------------------------------------- run */

async function main() {
	mkdirSync( SHOTS, { recursive: true } );
	const from = logSize();
	const S = seed( 'content' );
	const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
	const errors = [];

	try {
		const parts = { siteLayouts, siteMore, archive, editMode };
		const only = arg( 'only', '' );
		const run = async ( name ) => parts[ name ]( browser, S, errors ).catch( ( e ) => check( name, 'runs to its end', false, e.message ) );

		// Side by side: they only read the seeded posts, and each has its own pages.
		await Promise.all( Object.keys( parts ).filter( ( name ) => ! only || only.split( ',' ).includes( name ) ).map( run ) );
	} finally {
		await browser.close();

		if ( ! process.argv.includes( '--keep' ) ) {
			seed( 'cleanup' );
		}
	}

	check( 'errors', 'no script errors', 0 === errors.length, errors );
	const log = existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( from ).split( '\n' ).filter( ( l ) => /PHP (Fatal|Warning|Notice|Deprecated)/.test( l ) ) : [];
	check( 'errors', 'nothing in the PHP log', 0 === log.length, log.slice( 0, 4 ).join( '\n' ) );
	console.log( `\nscreenshots: ${ SHOTS }\n${ failures ? `${ failures } check(s) failed` : 'all blog widget checks passed' }` );
	process.exit( failures ? 1 : 0 );
}

main().catch( ( e ) => {
	console.error( e );
	process.exit( 2 );
} );

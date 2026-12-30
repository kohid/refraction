#!/usr/bin/env node
/**
 * What the showcase audit found in the widgets (0.219.0), on a saved page at 390 px and 1280 px and in Edit Mode:
 * no word cut in a button, no arrow over a quote or a review, dots with room for a finger, a Focus Stack that can be used
 * with a keyboard and read aloud, a page with one main area and a skip link that works, a Dynamic Container row that
 * takes focus, linked icons with a name, a price list's marks beside their words, readable text on every Progress Bar,
 * small text that is not too faint, and the Copy Button on the element above.
 *
 * Usage: node scripts/check-readable-widgets.mjs --site DIR --port N [--shots DIR]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const WP = join( arg( 'site' ), 'wordpress' );
const BASE = `http://127.0.0.1:${ arg( 'port' ) }`;
const SHOTS = arg( 'shots', '/tmp/readable-widgets-shots' );
mkdirSync( SHOTS, { recursive: true } );
let failures = 0;
const check = ( name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass ? '' : ` -- ${ JSON.stringify( evidence )?.slice( 0, 600 ) }` }` );
};
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' ), `--path=${ WP }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();

let n = 0;
const id = () => `ra${ String( ++n ).padStart( 5, '0' ) }`;
const px = ( size, unit = 'px' ) => ( { unit, size, sizes: [] } );
const w = ( widgetType, settings = {}, elements = [] ) => ( { id: id(), elType: 'widget', widgetType, settings, elements } );
const box = ( settings, elements ) => ( { id: id(), elType: 'container', settings: { content_width: 'full', ...settings }, elements } );
const BUTTONS = Object.keys( JSON.parse( wp( 'eval', 'echo "<<<"; echo wp_json_encode( ( new \\ReflectionClassConstant( "Refraction\\Modules\\AnimatedButton\\Widgets\\Animated_Button", "DESIGNS" ) )->getValue() );' ).split( '<<<' ).pop() ) );
// Designs with a least width of their own (a setting): they do not fit in half a phone, whatever their word.
const WIDE = [ 'plane', 'space' ];
const words = 'The skipper turned off the engine and nobody spoke for ten minutes. Best part of the week.';
const slide = ( title, text ) => box( { _title: title }, [ box( {}, [ w( 'heading', { title } ) ] ), box( { min_height: px( 200 ) }, [ w( 'text-editor', { editor: text } ) ] ), box( {}, [ w( 'heading', { title: `${ text } at the end` } ) ] ) ] );
const reviews = [ 1, 2, 3, 4, 5 ].map( ( i ) => ( { _id: `rev000${ i }`, name: `Guest ${ i }`, content: words, date: 'May', source: 'Letter', rating: 5 } ) );
const stackOf = () => [ 'The gates', 'The path', 'The towers' ].map( ( t ) => slide( t, 'Start before seven' ) );
const stack = ( settings ) => w( 'refraction-focus-stack', { slides: [ 1, 2, 3 ].map( ( i ) => ( { _id: `fst000${ i }`, slide_title: `S${ i }` } ) ), ...settings }, stackOf() );

const elements = [
	box( { _element_id: 'top', html_tag: 'header' }, [ w( 'button', { text: 'In the header', link: { url: '#' } } ) ] ),
	box( { _element_id: 'buttons', flex_direction: 'row', flex_direction_mobile: 'row', flex_wrap: 'wrap', flex_wrap_mobile: 'wrap', flex_gap: { unit: 'px', column: '14', row: '20', isLinked: false, size: 14 } },
		BUTTONS.flatMap( ( design ) => [ 'Explore', 'Go upstairs' ].map( ( text ) => box( { width: px( 47, '%' ), width_mobile: px( WIDE.includes( design ) ? 100 : 47, '%' ) }, [ w( 'refraction-animated-button', { design, text, button_text: text } ) ] ) ) ) ),
	box( { _element_id: 'quotes' }, [
		w( 'refraction-testimonial-carousel', { testimonials: [ 1, 2, 3 ].map( ( i ) => ( { _id: `tes000${ i }`, content: words, name: `Guest ${ i }`, title: 'Sample words' } ) ), slides_per_view: '1' } ),
		w( 'refraction-testimonial-carousel', { navigation: 'arrows', testimonials: [ 1, 2, 3 ].map( ( i ) => ( { _id: `tet000${ i }`, content: words, name: `Guest ${ i }`, title: 'Sample words' } ) ), slides_per_view: '1' } ),
		w( 'refraction-reviews', { layout: 'carousel', reviews } ),
	] ),
	box( { _element_id: 'stacks' }, [ stack( {} ), stack( { orientation: 'horizontal', orientation_mobile: 'horizontal' } ), stack( { orientation: 'horizontal', orientation_mobile: 'horizontal', next_part: 'footer', prev_part: 'footer' } ) ] ),
	box( { _element_id: 'row' }, [ w( 'refraction-dynamic-container', { layout: 'scroll', layout_mobile: 'scroll' }, [ 1, 2, 3, 4, 5, 6, 7, 8 ].map( ( i ) => box( { width: px( 300 ) }, [ w( 'heading', { title: `Item ${ i }` } ) ] ) ) ) ] ),
	box( { _element_id: 'icons' }, [
		w( 'icon', { selected_icon: { value: 'fas fa-star', library: 'fa-solid' }, link: { url: 'https://www.example.com/x' }, link_name: 'Our photos' } ),
		w( 'icon', { selected_icon: { value: 'fas fa-star', library: 'fa-solid' }, link: { url: 'https://www.example.com/x' } } ),
		w( 'icon', { selected_icon: { value: 'fas fa-star', library: 'fa-solid' }, link: { url: 'tel:+123456' } } ),
	] ),
	box( { _element_id: 'prices', width: px( 300 ) }, [ w( 'refraction-price-table', { heading: 'Plan', price: '9', period: 'a month', features_list: [ { _id: 'pri0001', item_text: '99 widgets and 25 moving backgrounds in it', item_included: 'yes' }, { _id: 'pri0002', item_text: 'Not this', item_included: '' } ] } ) ] ),
	box( { _element_id: 'bars' }, [ [ '#FFD23F', '' ], [ '#0A0E2B', '' ], [ '#FFD23F', '#C00000' ] ].map( ( [ bar_color, bar_inline_color ] ) => w( 'progress', { title: 'Trips', inner_text: 'Done', percent: px( 80, '%' ), bar_color, bar_inline_color, __globals__: { bar_color: '' } } ) ) ),
	box( { _element_id: 'small' }, [ w( 'refraction-countdown', {} ), w( 'posts', { posts_per_page: 2, query_posts_per_page: 2, meta_items: [ 'date' ] } ), w( 'refraction-dynamic-tabs', { layout: 'tabs', layout_mobile: 'tabs', tabs: [ 1, 2 ].map( ( i ) => ( { _id: `dtb000${ i }`, tab_title: `Tab ${ i }`, tab_subtitle: 'What is behind it' } ) ) }, [ box( {}, [ w( 'heading', { title: 'One' } ) ] ), box( {}, [ w( 'heading', { title: 'Two' } ) ] ) ] ) ] ),
	box( { _element_id: 'caption', padding: { unit: 'px', top: '50', right: '0', bottom: '20', left: '0', isLinked: false } }, [ w( 'heading', { title: 'Name' } ) ] ),
	box( { _element_id: 'copied', overflow: 'hidden', rf_copy: 'yes', rf_copy_on: 'above', rf_copy_place: 'bottom-end' }, [ w( 'heading', { title: 'Copied section' } ) ] ),
];
const seed = ( title, list, template ) => {
	const post = wp( 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' );
	const file = join( SHOTS, 'seed.json' );
	writeFileSync( file, JSON.stringify( list ) );
	wp( 'eval', `update_post_meta( ${ post }, '_refraction_edit_mode', 'builder' ); update_post_meta( ${ post }, '_refraction_template_type', 'wp-page' ); update_post_meta( ${ post }, '_wp_page_template', '${ template }' ); update_post_meta( ${ post }, '_refraction_data', wp_slash( file_get_contents( '${ file }' ) ) );` );
	return post;
};
const page = seed( 'Readable widgets', elements, 'refraction_canvas' );
const full = seed( 'Readable full width', [ box( {}, [ w( 'refraction-table-of-contents', { headings: [ 'h2' ] } ), w( 'heading', { title: 'Full width' } ), w( 'blog-posts', { query_posts_per_page: 2 } ), w( 'heading', { title: 'After the posts' } ) ] ) ], 'refraction_header_footer' );
const own = seed( 'Readable own main', [ box( { html_tag: 'header' }, [ w( 'heading', { title: 'Top' } ) ] ), box( { html_tag: 'main' }, [ w( 'heading', { title: 'Own main' } ) ] ) ], 'refraction_canvas' );

const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
try {
	const errors = [];

	for ( const width of [ 390, 1280 ] ) {
		const p = await browser.newPage( { viewport: { width, height: 900 } } );
		p.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await p.goto( `${ BASE }/?page_id=${ page }`, { waitUntil: 'load' } );
		await p.evaluate( async () => {
			for ( let y = 0; y < document.body.scrollHeight; y += 700 ) {
				window.scrollTo( 0, y );
				await new Promise( ( r ) => setTimeout( r, 60 ) );
			}
		} );
		await p.waitForTimeout( 1800 );
		const at = `${ width }px`;

		const cut = await p.evaluate( () => [ ...document.querySelectorAll( '#buttons .rf-ab__btn' ) ].flatMap( ( b ) => {
			const out = [];
			const walk = document.createTreeWalker( b, NodeFilter.SHOW_TEXT );
			const edge = b.getBoundingClientRect();

			while ( walk.nextNode() ) {
				for ( const m of walk.currentNode.data.matchAll( /\S+/g ) ) {
					const r = document.createRange();
					r.setStart( walk.currentNode, m.index );
					r.setEnd( walk.currentNode, m.index + m[ 0 ].length );
					const lines = new Set( [ ...r.getClientRects() ].map( ( q ) => Math.round( q.top / 6 ) ) );
					const q = r.getBoundingClientRect();
					const seen = 0 !== Number( getComputedStyle( walk.currentNode.parentElement ).opacity ) && q.top < edge.bottom && q.bottom > edge.top;

					if ( lines.size > 1 || ( seen && ( q.left < edge.left - 1 || q.right > edge.right + 1 ) ) ) {
						out.push( `${ b.className.match( /rf-ab--\S+/ )?.[ 0 ] } ${ m[ 0 ] } ${ lines.size } ${ Math.round( edge.width ) }` );
					}
				}
			}

			return [ ...new Set( out ) ];
		} ) );
		check( `${ at }: Animated Button keeps every word whole and inside (${ BUTTONS.length } designs)`, 0 === cut.length, [ cut.length, cut ] );

		const over = await p.evaluate( () => [ ...document.querySelectorAll( '#quotes .refraction-pc' ) ].flatMap( ( c, i ) => {
			const view = c.getBoundingClientRect();
			const texts = [ ...c.querySelectorAll( '.swiper-slide *' ) ].filter( ( e ) => ! e.children.length && e.textContent.trim() ).flatMap( ( e ) => {
				const r = document.createRange();
				r.selectNodeContents( e );
				return [ ...r.getClientRects() ];
			} ).filter( ( r ) => r.right > view.left + 1 && r.left < view.right - 1 );
			const buttons = [ ...c.querySelectorAll( '.refraction-swiper-button' ) ].map( ( b ) => b.getBoundingClientRect() );
			const cards = [ ...c.querySelectorAll( '.refraction-review' ) ].map( ( e ) => e.getBoundingClientRect() ).filter( ( r ) => r.right > view.left + 1 && r.left < view.right - 1 );
			texts.push( ...cards );

			return buttons.flatMap( ( b, k ) => ( ! b.width ? [ `${ i }: no arrow` ] : [] ).concat( b.bottom > view.bottom + 1 ? [ `${ i }: arrow cut off` ] : [], texts.some( ( r ) => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top ) ? [ `${ i }: arrow ${ k } on the words` ] : [] ) );
		} ) );
		check( `${ at }: carousel arrows stay off the words`, 0 === over.length, over );

		const dots = await p.evaluate( () => [ ...document.querySelectorAll( '#quotes .swiper-pagination' ) ].filter( ( g ) => g.children.length > 1 ).map( ( g ) => {
			const d = g.children[ 1 ];
			d.scrollIntoView( { block: 'center', behavior: 'instant' } );
			const r = d.getBoundingClientRect();
			const x = r.left + ( r.width / 2 );
			const y = r.top + ( r.height / 2 );
			return [ [ 0, -11 ], [ 0, 11 ], [ -11, 0 ], [ 11, 0 ] ].map( ( [ a, b ] ) => document.elementFromPoint( x + a, y + b ) ).map( ( e ) => ( e === d ? '' : `${ e?.tagName } ${ e?.className }` ) ).join( '' );
		} ) );
		check( `${ at }: a carousel's dot can be pressed 24 px wide and high`, dots.length > 0 && dots.every( ( d ) => '' === d ), dots );

		const stacks = await p.evaluate( () => [ ...document.querySelectorAll( '#stacks .rf-fs' ) ].map( ( root ) => ( {
			hidden: [ ...root.querySelectorAll( '[aria-hidden="true"]' ) ].filter( ( e ) => e.tabIndex >= 0 || e.querySelector( 'a[href],[tabindex="0"]' ) ).length,
			waiting: [ ...root.querySelectorAll( '.is-waiting' ) ].map( ( e ) => [ e.tabIndex, e.getAttribute( 'role' ), ( e.getAttribute( 'aria-label' ) || '' ) ] ),
			cut: [ ...root.querySelectorAll( '.is-waiting .is-shown .refraction-heading-title' ) ].filter( ( e ) => {
				const a = e.getBoundingClientRect(), b = e.closest( '.is-waiting' ).getBoundingClientRect();
				return a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1;
			} ).length,
		} ) ) );
		check( `${ at }: Focus Stack: nothing focusable is hidden from a screen reader; a waiting slide is a named button`, stacks.length === 3 && stacks.every( ( s ) => 0 === s.hidden && s.waiting.length && s.waiting.every( ( [ t, r, l ] ) => 0 === t && 'button' === r && l.length > 3 ) ), stacks );
		check( `${ at }: Focus Stack: the words of a waiting slide are not cut`, stacks.every( ( s ) => 0 === s.cut ), stacks );

		const row = await p.evaluate( () => {
			const list = [ ...document.querySelectorAll( '#row *' ) ].find( ( e ) => [ 'auto', 'scroll' ].includes( getComputedStyle( e ).overflowX ) && e.scrollWidth > e.clientWidth + 1 );
			list?.focus();
			return [ !! list, document.activeElement === list ];
		} );
		check( `${ at }: a Dynamic Container row that scrolls takes the keyboard's focus`, row[ 0 ] && row[ 1 ], row );
		await p.keyboard.press( 'ArrowRight' );

		const icons = await p.evaluate( () => [ ...document.querySelectorAll( '#icons a.refraction-icon' ) ].map( ( a ) => a.getAttribute( 'aria-label' ) ) );
		check( `${ at }: a linked icon has a name (its own, else its address)`, 'Our photos|example.com|+123456' === icons.join( '|' ), icons );

		const marks = await p.evaluate( () => [ ...document.querySelectorAll( '#prices .refraction-price-table__feature' ) ].map( ( li ) => {
			const mark = li.querySelector( '.refraction-price-table__mark' );
			const walk = document.createTreeWalker( li, NodeFilter.SHOW_TEXT, ( t ) => ( t.data.trim() && ! mark.contains( t ) && ! t.parentElement.closest( '.refraction-visually-hidden' ) ? 1 : 2 ) );
			walk.nextNode();
			const r = document.createRange();
			r.selectNodeContents( walk.currentNode );
			return Math.round( [ ...r.getClientRects() ].find( ( q ) => q.width ).left - mark.getBoundingClientRect().right );
		} ) );
		check( `${ at }: Price Table: the mark stands beside its words, also when they wrap`, marks.length === 2 && marks.every( ( m ) => m >= 4 && m <= 16 ), marks );

		const bars = await p.evaluate( () => {
			const canvas = document.createElement( 'canvas' ).getContext( '2d', { willReadFrequently: true } );
			const lum = ( c ) => {
				canvas.fillStyle = c;
				canvas.fillRect( 0, 0, 1, 1 );
				const [ r, g, b ] = [ ...canvas.getImageData( 0, 0, 1, 1 ).data ].map( ( v ) => ( v / 255 <= 0.03928 ? v / 255 / 12.92 : ( ( ( v / 255 ) + 0.055 ) / 1.055 ) ** 2.4 ) );
				return ( 0.2126 * r ) + ( 0.7152 * g ) + ( 0.0722 * b );
			};
			return [ ...document.querySelectorAll( '#bars .refraction-progress-bar' ) ].map( ( b ) => {
				const [ x, y ] = [ lum( getComputedStyle( b ).color ), lum( getComputedStyle( b ).backgroundColor ) ].sort( ( q, r ) => r - q );
				return [ Number( ( ( x + 0.05 ) / ( y + 0.05 ) ).toFixed( 1 ) ), getComputedStyle( b ).color ];
			} );
		} );
		check( `${ at }: Progress Bar: the words can be read on any bar color; a chosen text color stays`, bars.length === 3 && bars[ 0 ][ 0 ] > 7 && bars[ 1 ][ 0 ] > 7 && 'rgb(192, 0, 0)' === bars[ 2 ][ 1 ], bars );

		const faint = await p.evaluate( () => [ '.refraction-countdown__label', '.refraction-price-table__period', '.refraction-tc__job', '.refraction-review__meta', '.refraction-price-table__feature--excluded', '.rf-dt__sub', '.refraction-post__meta' ].map( ( s ) => [ s, Number( getComputedStyle( document.querySelector( s ) ).opacity ) ] ) );
		check( `${ at }: small words are not faded below what can be read`, faint.every( ( [ , o ] ) => o >= 0.85 ), faint );

		const copy = await p.evaluate( () => {
			const b = document.querySelector( '.rf-dcopy' );
			const r = b?.getBoundingClientRect();
			const s = document.querySelector( '#copied' ).getBoundingClientRect();
			return [ b?.parentElement.id, r && r.bottom <= s.top, r && r.right <= innerWidth ];
		} );
		check( `${ at }: Copy Button on the element above`, 'caption' === copy[ 0 ] && copy[ 1 ] && copy[ 2 ], copy );
		check( `${ at }: nothing wider than the screen`, await p.evaluate( () => document.documentElement.scrollWidth <= innerWidth ), await p.evaluate( () => [ ...document.querySelectorAll( 'body *' ) ].filter( ( e ) => e.getBoundingClientRect().right > innerWidth + 1 && ! e.closest( '.swiper, .rf-dc' ) ).slice( 0, 6 ).map( ( e ) => `${ e.className } ${ Math.round( e.getBoundingClientRect().right ) }` ) ) );

		await p.screenshot( { path: join( SHOTS, `page-${ width }.png` ), fullPage: true } );
		await p.close();
	}

	const p = await browser.newPage( { viewport: { width: 1280, height: 700 } } );
	const mains = () => p.evaluate( () => {
		const skip = document.querySelector( 'a[href^="#"][class*="skip"]' );
		const target = skip && document.getElementById( skip.getAttribute( 'href' ).slice( 1 ) );
		return { mains: document.querySelectorAll( 'main,[role="main"]' ).length, skip: !! skip, target: !! target, inMain: !! target?.closest( 'main, [role="main"]' ), ids: target ? document.querySelectorAll( `[id="${ target.id }"]` ).length : 0, afterHeader: !! target && ! [ ...document.querySelectorAll( 'header' ) ].some( ( h ) => target.compareDocumentPosition( h ) & 4 ) };
	} );
	const good = ( m ) => 1 === m.mains && m.skip && m.target && m.inMain && 1 === m.ids;

	await p.goto( `${ BASE }/?page_id=${ page }`, { waitUntil: 'load' } );
	const m1 = await mains();
	check( 'Canvas: one main area, and the skip link goes past the header', good( m1 ) && m1.afterHeader, m1 );
	await p.keyboard.press( 'Tab' );
	const seen = await p.evaluate( () => {
		const r = document.activeElement.getBoundingClientRect();
		return [ document.activeElement.textContent.trim(), r.width > 60 && r.height > 24 && r.top >= 0 ];
	} );
	await p.screenshot( { path: join( SHOTS, 'skip.png' ) } );
	check( 'Canvas: the first Tab shows the skip link', /skip/i.test( seen[ 0 ] ) && seen[ 1 ], seen );
	await p.keyboard.press( 'Enter' );
	await p.keyboard.press( 'Tab' );
	check( 'Canvas: pressing it leaves the header behind', await p.evaluate( () => ! document.activeElement.closest( 'header' ) && document.activeElement !== document.body ), await p.evaluate( () => document.activeElement.outerHTML.slice( 0, 200 ) ) );
	await p.goto( `${ BASE }/?page_id=${ own }`, { waitUntil: 'load' } );
	const m2 = await mains();
	check( 'Canvas: a container that is the main area already is not put in a second one', good( m2 ), m2 );
	await p.goto( `${ BASE }/?page_id=${ full }`, { waitUntil: 'load' } );
	const m3 = await mains();
	check( 'Full Width: one main area, and the theme\'s skip link works', good( m3 ), m3 );
	await p.waitForTimeout( 800 );
	const toc = await p.evaluate( () => ( { cards: document.querySelectorAll( 'article' ).length, links: [ ...document.querySelectorAll( '.refraction-toc__link' ) ].map( ( a ) => a.textContent.trim() ) } ) );
	check( 'Table of Contents lists the page, not the first post card on it', toc.cards > 0 && toc.links.some( ( x ) => /Full width/.test( x ) ) && toc.links.some( ( x ) => /After the posts/.test( x ) ), toc );
	await p.close();

	// Edit Mode: the same saved page.
	const ctx = await browser.newContext( { viewport: { width: 1500, height: 950 } } );
	const e = await ctx.newPage();
	await e.goto( `${ BASE }/wp-login.php` );
	await e.fill( '#user_login', 'admin' );
	await e.fill( '#user_pass', 'admin' );
	await Promise.all( [ e.waitForNavigation(), e.click( '#wp-submit' ) ] );
	await e.goto( `${ BASE }/wp-admin/post.php?post=${ page }&action=refraction`, { waitUntil: 'domcontentloaded' } );
	await e.waitForFunction( () => window.refraction?.loaded, null, { timeout: 90000 } );
	await e.waitForTimeout( 3500 );
	const frame = e.frames().find( ( f ) => /refraction-preview/.test( f.url() ) );
	const live = await frame.evaluate( () => ( {
		copy: document.querySelector( '.rf-dcopy' )?.parentElement.id,
		icon: document.querySelector( '#icons a.refraction-icon' )?.getAttribute( 'aria-label' ),
		bar: getComputedStyle( document.querySelector( '#bars .refraction-progress-bar' ) ).color,
		skip: document.querySelectorAll( '.refraction-skip-link' ).length,
	} ) );
	check( 'Edit Mode: Copy Button above, the icon\'s name, readable bar, no skip link', 'caption' === live.copy && 'Our photos' === live.icon && 'rgb(255, 255, 255)' !== live.bar && 0 === live.skip, live );
	check( 'no script errors', 0 === errors.length, errors );
} finally {
	await browser.close();
	if ( process.argv.includes( '--keep' ) ) {
		console.log( `page ${ page }` );
	} else {
		wp( 'post', 'delete', page, full, own, '--force' );
	}
}

console.log( failures ? `\n${ failures } failed` : '\nAll passed' );
process.exit( failures ? 1 : 0 );

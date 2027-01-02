#!/usr/bin/env node
/**
 * Search Form (0.236.0): layouts, looks, results while typing. SQLite test site, Chromium.
 * - A form saved before 0.236.0 keeps its button colors, words, corners and field border.
 * - Each layout: on the screen, nothing wider than a phone, a field and a button people can press.
 * - Results: found while typing, marked words, the count and its limit, keys, Escape, outside, clear, the last typing
 *   wins, a broken site leaves a form that still searches, drafts / private / password posts never listed.
 * - Words to try, the icon that opens the field, the full screen.
 * - Edit Mode: drawn open with the newest content, and a setting shows at once.
 *
 * Usage: node scripts/check-search-form.mjs --site DIR --port N [--shots DIR]
 */
import { kit, box, widget, px, dim, sleep } from './lib/page-check.mjs';

const t = kit( 'search-form' );
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const form = ( id, settings = {} ) => widget( id, 'theme-search-form', { placeholder: 'Search…', ...settings } );
const LAYOUTS = [ 'classic', 'joined', 'inside', 'minimal', 'line', 'stacked', 'expand', 'overlay' ];
const LOOKS = [ 'pill', 'soft', 'raised', 'glass', 'dark' ];
const LIVE = { live: 'yes', clear: 'yes', field_icon: 'yes' };
const el = ( id, part = '' ) => `.refraction-element-${ id } .refraction-theme-search${ part }`;
const panel = ( p, id ) => p.evaluate( ( sel ) => {
	const root = document.querySelector( sel );
	const box2 = root.querySelector( '.refraction-theme-search__panel' );
	const r = box2.getBoundingClientRect();
	return {
		open: !! r.height, left: Math.round( r.left ), right: Math.round( innerWidth - r.right ),
		titles: [ ...root.querySelectorAll( '.refraction-theme-search__title' ) ].map( ( x ) => x.textContent ),
		marks: [ ...root.querySelectorAll( 'mark' ) ].map( ( x ) => x.textContent ),
		none: !! root.querySelector( '.refraction-theme-search__none' )?.offsetHeight,
		all: root.querySelector( '.refraction-theme-search__all' )?.offsetHeight ? root.querySelector( '.refraction-theme-search__all' ).textContent : '',
		on: root.querySelector( '.is-on .refraction-theme-search__title' )?.textContent || '',
		tries: !! root.querySelector( '.refraction-theme-search__try' )?.offsetHeight,
		expanded: root.querySelector( 'input[name=s]' ).getAttribute( 'aria-expanded' ),
		wide: document.documentElement.scrollWidth - innerWidth,
	};
}, el( id ) );
const waitOpen = ( p, id ) => p.waitForSelector( el( id, '__panel:not([hidden])' ), { timeout: 8000 } ).then( () => sleep( 350 ) );

await t.run( async () => {
	const posts = JSON.parse( t.php( `$out = [];
		$add = function( $title, $more = [] ) use ( &$out ) { $out[] = wp_insert_post( $more + [ 'post_type' => 'post', 'post_status' => 'publish', 'post_title' => $title, 'post_content' => 'Words about sailing & boats.' ] ); };
		foreach ( range( 1, 7 ) as $n ) { $add( "Zephyrboat guide $n" ); }
		$add( 'Zephyrboat <b>R&D</b> "day"', [ 'post_type' => 'page' ] );
		$add( 'Zephyrboat hidden draft', [ 'post_status' => 'draft' ] );
		$add( 'Zephyrboat hidden private', [ 'post_status' => 'private' ] );
		$add( 'Zephyrboat hidden locked', [ 'post_password' => 'x' ] );
		echo wp_json_encode( $out );` ) );

	try {
		const old = { button_text: 'Find', button_color: '#111111', button_background: '#FFCC00', button_hover_background: '#00AA55', rfs_button_corners: dim( 9 ), input_border_border: 'solid', input_border_width: dim( 3 ), input_border_color: '#AA0000', input_radius: dim( 7 ), input_background: '#FFFFEE', input_color: '#0000AA' };
		const pages = JSON.parse( JSON.stringify( {
			old: [ box( 'sftop', [ form( 'sfold', old ) ], { padding: dim( 30 ) } ) ],
			layouts: [ box( 'sftop', [ ...LAYOUTS.map( ( skin ) => form( `sf${ skin }`, { skin, ...LIVE } ) ), ...LOOKS.map( ( look ) => form( `sl${ look }`, { look, ...LIVE } ) ) ], { padding: dim( 12 ), flex_gap: { unit: 'px', size: 16, column: '16', row: '16' }, background_background: 'classic', background_color: '#8a94a8' } ) ],
			live: [ box( 'sftop', [ form( 'sflive', { ...LIVE, live_count: 4, try_words: 'Zephyrboat\nSailing' } ), form( 'sfgrid', { ...LIVE, live_layout: 'cards', live_group: 'yes' } ) ], { padding: dim( 24 ), min_height: px( 900 ) } ) ],
		} ) );
		const ids = Object.fromEntries( Object.entries( pages ).map( ( [ k, v ] ) => [ k, t.page( v ) ] ) );

		// ---- saved before
		const before = await t.site( ids.old );
		const was = await before.evaluate( () => {
			const b = document.querySelector( '.refraction-theme-search button[type=submit]' );
			const f = document.querySelector( '.refraction-theme-search__field' ) || document.querySelector( '.refraction-theme-search__input' );
			const bs = getComputedStyle( b );
			const fs = getComputedStyle( f );
			return { text: b.textContent.trim(), bg: bs.backgroundColor, ink: bs.color, corners: bs.borderTopLeftRadius, line: fs.borderTopWidth + ' ' + fs.borderTopColor, round: fs.borderTopLeftRadius, fill: fs.backgroundColor, typed: getComputedStyle( document.querySelector( 'input[name=s]' ) ).color };
		} );
		t.check( 'saved before', 'the button keeps its words, colors and corners', 'Find' === was.text && 'rgb(255, 204, 0)' === was.bg && 'rgb(17, 17, 17)' === was.ink && '9px' === was.corners, was );
		t.check( 'saved before', 'the field keeps its border, corners and colors', '3px rgb(170, 0, 0)' === was.line && '7px' === was.round && 'rgb(255, 255, 238)' === was.fill && 'rgb(0, 0, 170)' === was.typed, was );
		await before.hover( '.refraction-theme-search button[type=submit]' );
		await sleep( 500 );
		t.check( 'saved before', 'and its color under the mouse', 'rgb(0, 170, 85)' === await before.evaluate( () => getComputedStyle( document.querySelector( '.refraction-theme-search button[type=submit]' ) ).backgroundColor ) );

		// ---- layouts
		const [ desk, phone ] = await Promise.all( [ t.site( ids.layouts ), t.site( ids.layouts, PHONE ) ] );
		for ( const [ where, p ] of [ [ 'desktop', desk ], [ 'phone', phone ] ] ) {
			const seen = await p.evaluate( ( skins ) => skins.map( ( skin ) => {
				const root = document.querySelector( `.refraction-element-sf${ skin } .refraction-theme-search` );
				const b = root?.querySelector( '.refraction-theme-search__button' )?.getBoundingClientRect();
				const f = root?.querySelector( '.refraction-theme-search__field' )?.getBoundingClientRect();
				return { skin, b: b && [ b.left, b.top, b.width, b.height ].map( Math.round ), f: f && [ f.left, f.top, f.width, f.height ].map( Math.round ), wide: document.documentElement.scrollWidth - innerWidth };
			} ), LAYOUTS );
			const by = Object.fromEntries( seen.map( ( s ) => [ s.skin, s ] ) );
			t.check( where, 'every layout has a button big enough to press', seen.every( ( s ) => s.b && s.b[ 2 ] >= 32 && s.b[ 3 ] >= 32 ), seen );
			t.check( where, 'nothing wider than the screen', seen[ 0 ].wide <= 0, seen[ 0 ] );
			t.check( where, 'joined touch, classic stand apart', Math.abs( by.joined.f?.[ 0 ] + by.joined.f?.[ 2 ] - by.joined.b?.[ 0 ] ) <= 1 && by.classic.b?.[ 0 ] - by.classic.f?.[ 0 ] - by.classic.f?.[ 2 ] >= 6, by );
			t.check( where, 'inside: the button is in the field; stacked: under it, as wide', by.inside.b?.[ 0 ] + by.inside.b?.[ 2 ] <= by.inside.f?.[ 0 ] + by.inside.f?.[ 2 ] && by.stacked.b?.[ 1 ] >= by.stacked.f?.[ 1 ] + by.stacked.f?.[ 3 ] && by.stacked.b?.[ 2 ] === by.stacked.f?.[ 2 ], by );
			await t.shot( p, `layouts-${ where }` );
		}

		for ( const [ where, p ] of [ [ 'desktop', desk ], [ 'phone', phone ] ] ) {
			await p.click( el( 'sfexpand', '__button' ) );
			await sleep( 400 );
			const open = await p.evaluate( ( sel ) => {
				const r = document.querySelector( sel + '__field' ).getBoundingClientRect();
				return { left: r.left, right: innerWidth - r.right, w: r.width, seen: getComputedStyle( document.querySelector( sel + '__form' ) ).visibility, focus: document.activeElement.name };
			}, el( 'sfexpand' ) );
			t.check( where, 'the icon opens the field, on the screen, ready to type', 'visible' === open.seen && 's' === open.focus && open.left >= 0 && open.right >= 0 && open.w > 200, open );
			await p.keyboard.type( 'zephyrboat' );
			await waitOpen( p, 'sfexpand' );
			const s = await panel( p, 'sfexpand' );
			t.check( where, 'and shows results on the screen', s.titles.length > 2 && s.left >= 0 && s.right >= 0 && s.wide <= 0, s );
			await t.shot( p, `expand-${ where }` );
			await p.keyboard.press( 'Escape' );
			await p.keyboard.press( 'Escape' );
			t.check( where, 'Escape closes the results, then the field', 'hidden' === await p.evaluate( ( sel ) => getComputedStyle( document.querySelector( sel + '__form' ) ).visibility, el( 'sfexpand' ) ) );

			await p.click( el( 'sfoverlay', '__button' ) );
			await sleep( 400 );
			await p.keyboard.type( 'zephyrboat' );
			await waitOpen( p, 'sfoverlay' );
			const full = await p.evaluate( ( sel ) => {
				const r = document.querySelector( sel + '__screen' ).getBoundingClientRect();
				return { w: r.width - innerWidth, h: r.height - innerHeight, left: r.left, top: r.top };
			}, el( 'sfoverlay' ) );
			t.check( where, 'the full screen covers everything and shows results', Math.abs( full.w ) < 20 && Math.abs( full.h ) < 2 && ! full.left && ! full.top && ( await panel( p, 'sfoverlay' ) ).titles.length > 2, full );
			await t.shot( p, `overlay-${ where }` );
			await p.click( el( 'sfoverlay', '__close' ) );
			t.check( where, 'its cross closes it', await p.evaluate( ( sel ) => ! document.querySelector( sel + '__screen' ).open, el( 'sfoverlay' ) ) );
		}

		// ---- results
		const p = await t.site( ids.live );
		const m = await t.site( ids.live, PHONE );
		const input = el( 'sflive', '__input' );
		await p.click( input );
		await sleep( 300 );
		let s = await panel( p, 'sflive' );
		t.check( 'results', 'words to try before typing', s.open && s.tries && ! s.titles.length, s );
		await p.click( el( 'sflive', '__try-word' ) );
		await sleep( 1500 );
		s = await panel( p, 'sflive' );
		t.check( 'results', 'a word to try searches for it', 4 === s.titles.length && ! s.tries, s );
		t.check( 'results', 'the typed words are marked', s.marks.length >= 4 && s.marks.every( ( x ) => 'zephyrboat' === x.toLowerCase() ), s );
		t.check( 'results', 'the link says how many there are: only what is public', /\(8\)/.test( s.all ), s );
		await t.shot( p, 'results-desktop' );
		await p.keyboard.press( 'ArrowDown' );
		await p.keyboard.press( 'ArrowDown' );
		s = await panel( p, 'sflive' );
		t.check( 'results', 'the arrow keys choose a result, the typing stays in the field', s.on === s.titles[ 1 ] && 'true' === s.expanded && await p.evaluate( () => 's' === document.activeElement.name && !! document.getElementById( document.activeElement.getAttribute( 'aria-activedescendant' ) ) ), s );
		await p.keyboard.press( 'Escape' );
		s = await panel( p, 'sflive' );
		t.check( 'results', 'Escape closes them and keeps the words', ! s.open && 'Zephyrboat' === await p.inputValue( input ), s );
		await p.fill( input, 'qqzzxxnothing' );
		await waitOpen( p, 'sflive' );
		await sleep( 900 );
		s = await panel( p, 'sflive' );
		t.check( 'results', 'nothing found says so', s.none && ! s.titles.length && ! s.all, s );
		await p.click( el( 'sflive', '__clear' ) );
		t.check( 'results', 'the cross empties the field', '' === await p.inputValue( input ) );
		await p.fill( input, 'zephyrboat R&D' );
		await sleep( 1500 );
		s = await panel( p, 'sflive' );
		t.check( 'results', 'titles with signs are text, not code', s.titles.some( ( x ) => x.includes( 'R&D "day"' ) ) || s.titles.some( ( x ) => /R&D .day./.test( x ) ), s );
		await p.mouse.click( 20, 850 );
		t.check( 'results', 'a click elsewhere closes them', ! ( await panel( p, 'sflive' ) ).open );

		// The slow first answer must not replace the second.
		let slow = true;
		await p.route( '**/live-search*', async ( route ) => {
			const wait = slow;
			slow = false;
			await sleep( wait ? 1500 : 0 );
			await route.continue().catch( () => {} );
		} );
		await p.fill( input, 'zephyrboat guide' );
		await sleep( 400 );
		await p.fill( input, 'zephyrboat guide 3' );
		await sleep( 2600 );
		s = await panel( p, 'sflive' );
		t.check( 'results', 'the last typing wins', 1 === s.titles.length && /3/.test( s.titles[ 0 ] ), s );
		await p.unroute( '**/live-search*' );
		await p.route( '**/live-search*', ( route ) => route.fulfill( { status: 500, body: 'no' } ) );
		await p.fill( input, 'zephyrboat g' );
		await sleep( 900 );
		t.check( 'results', 'a site that does not answer: no dropdown, and Enter still searches', ! ( await panel( p, 'sflive' ) ).open );
		await Promise.all( [ p.waitForURL( /[?&]s=zephyrboat/ ), p.keyboard.press( 'Enter' ) ] );

		await m.tap( el( 'sfgrid', '__input' ) );
		await m.keyboard.type( 'zephyrboat' );
		await waitOpen( m, 'sfgrid' );
		s = await panel( m, 'sfgrid' );
		const cols = await m.evaluate( ( sel ) => getComputedStyle( document.querySelector( sel + '__group' ) ).gridTemplateColumns.split( ' ' ).length, el( 'sfgrid' ) );
		t.check( 'phone', 'cards in two columns, by kind, on the screen', s.titles.length && 2 === cols && s.left >= 0 && s.right >= 0 && s.wide <= 0, { s, cols } );
		await t.shot( m, 'cards-phone' );

		const ask = async ( q ) => ( await fetch( `${ t.base }/?rest_route=/refraction/v1/live-search&${ q }` ) );
		const answer = await ( await ask( 'q=zephyrboat&n=20&type=revision&show=image,kind,date,excerpt,price' ) ).json();
		t.check( 'server', 'drafts, private and locked posts are never listed, whatever kind is asked', 8 === answer.total && ! /boat hidden/i.test( answer.html.replace( /<[^>]+>/g, '' ) ), answer.total );
		t.check( 'server', 'refuses a list without end', 400 === ( await ask( 'q=a&n=500' ) ).status );
		const nasty = await ( await ask( `q=${ encodeURIComponent( 'zephyrboat "><script>x</script>' ) }&mark=1` ) ).json();
		t.check( 'server', 'typed code is never code', ! /<script/.test( nasty.html ), nasty );

		// ---- Edit Mode
		const e = await t.editor( ids.live );
		s = await panel( e.frame, 'sflive' );
		t.check( 'editor', 'drawn open with the newest content', s.open && 4 === s.titles.length, s );
		await e.set( 'sflive', { live_layout: 'cards', live_count: 3, look: 'dark', skin: 'joined' } );
		await sleep( 2500 );
		s = await panel( e.frame, 'sflive' );
		const look = await e.frame.evaluate( ( sel ) => [ getComputedStyle( document.querySelector( sel + '__field' ) ).backgroundColor, !! document.querySelector( sel + '__hits.is-cards' ) ], el( 'sflive' ) );
		t.check( 'editor', 'a layout, a look and a count show at once', 3 === s.titles.length && 'rgb(32, 36, 46)' === look[ 0 ] && look[ 1 ], { s, look } );
		await e.set( 'sflive', { skin: 'overlay' } );
		await sleep( 2500 );
		t.check( 'editor', 'the full screen is drawn in its place, open', await e.frame.evaluate( ( sel ) => {
			const r = document.querySelector( sel + '__screen' );
			return r.open && 'relative' === getComputedStyle( r ).position && r.offsetHeight > 150;
		}, el( 'sflive' ) ) );
		await e.open( 'sflive', 'style' );
		await t.shot( e.p, 'editor' );

		t.check( 'saved before', 'Site Settings > Form Fields still reach the field, and only its box', await ( async () => {
			t.siteSettings( `$s = (array) $s; $s['form_field_padding'] = [ 'unit' => 'px', 'top' => '21', 'right' => '21', 'bottom' => '21', 'left' => '21', 'isLinked' => true ]; $s['form_field_background_color'] = '#DDEEFF';` );
			const kitted = await t.site( ids.live );
			const k = await kitted.evaluate( () => [ '__field', '__input' ].map( ( part ) => {
				const c = getComputedStyle( document.querySelector( '.refraction-theme-search' + part ) );
				return c.paddingTop + ' ' + c.backgroundColor;
			} ) );
			return '21px rgb(221, 238, 255)' === k[ 0 ] && '0px rgba(0, 0, 0, 0)' === k[ 1 ];
		} )() );
	} finally {
		t.php( `foreach ( [ ${ posts.join( ',' ) } ] as $id ) { wp_delete_post( $id, true ); } echo 1;` );
	}
} );

#!/usr/bin/env node
/**
 * Scroll Container (0.234.0): Scroll Gallery's five movements with a container in place of each picture. On a desktop, a
 * tablet and a phone every container has a moment whole on the screen and off the words, in every movement; what does
 * not fit moves as chosen all the same; less motion, no script, the keyboard; the shared look and a container's own; and
 * Edit Mode: seven plain empty containers, add, copy, move, remove, picking one shows it, Play, every setting shows.
 *
 * Usage: node scripts/check-scroll-container.mjs --site DIR --port N [--shots DIR]
 */
import { kit, box, widget, sleep, dim } from './lib/page-check.mjs';

const t = kit( 'scroll-container' );
const TYPE = 'refraction-scroll-container';
const MOVES = [ 'gather', 'grid', 'orbit', 'diagonal', 'trio' ];
const NAMES = [ 'Plan', 'Draw', 'Build', 'Test', 'Open', 'Care' ];
const INK = '#14213D';
let made = 0;
const id = () => `c${ ( ++made ).toString( 16 ).padStart( 6, '0' ) }`;

const card = ( name, settings = {}, text = 'A short line.' ) => box( id(), [
	widget( id(), 'heading', { title: name, header_size: 'h3', typography_typography: 'custom', typography_font_size: { unit: 'px', size: 20 } } ),
	widget( id(), 'text-editor', { editor: `<p>${ text }</p>` } ),
	widget( id(), 'button', { text: 'Open', link: { url: `#${ name.toLowerCase() }` }, size: 'xs' } ),
], { content_width: 'full', ...settings } );
const words = () => box( id(), [ widget( id(), 'heading', { title: 'Six steps, one house', align: 'center' } ) ], { content_width: 'full' } );
const scroller = ( settings = {}, cards = NAMES.map( ( name ) => card( name ) ), middle = true ) => widget( id(), TYPE, {
	items: [ ...( middle ? [ { _id: id(), item_title: 'Words', role: 'middle' } ] : [] ), ...cards.map( ( unused, i ) => ( { _id: id(), item_title: `Container ${ i + 1 }` } ) ) ],
	box_background: 'classic',
	box_color: '#E9EDF7',
	...settings,
}, [ ...( middle ? [ words() ] : [] ), ...cards ] );
const around = ( ...inside ) => [ box( id(), [], { content_width: 'full', min_height: { unit: 'px', size: 300 } } ), box( id(), inside, { content_width: 'full', padding: dim( 0 ) } ), box( id(), [], { content_width: 'full', min_height: { unit: 'px', size: 700 } } ) ];

/** Walks the whole movement and keeps, for every container, whether it was ever whole, clear and readable. */
const walk = ( p ) => p.evaluate( async () => {
	const root = document.querySelector( '.rf-sg' );
	const items = [ ...root.querySelectorAll( '.rf-sg__item' ) ];
	const center = root.querySelector( '.rf-sg__center' );
	const top = root.getBoundingClientRect().top + window.scrollY;
	const far = root.offsetHeight - window.innerHeight;
	const seen = items.map( () => false );
	let held = true;
	let wide = 0;
	const moved = new Set();
	for ( let i = -12; i <= 40; i++ ) {
		window.scrollTo( { top: top + ( far * i / 40 ), behavior: 'instant' } );
		for ( let f = 0; f < 3; f++ ) {
			await new Promise( ( r ) => window.requestAnimationFrame( r ) );
		}
		if ( i >= 0 && i < 40 ) {
			held = held && Math.abs( root.querySelector( '.rf-sg__stage' ).getBoundingClientRect().top ) < 2;
		}
		wide = Math.max( wide, document.documentElement.scrollWidth - document.documentElement.clientWidth );
		const c = center?.getBoundingClientRect();
		const over = c && Number( window.getComputedStyle( center ).opacity ) > 0.5;
		items.forEach( ( el, k ) => {
			const r = el.getBoundingClientRect();
			const whole = r.left >= -2 && r.right <= window.innerWidth + 2 && r.top >= -2 && r.bottom <= window.innerHeight + 2;
			const clear = ! over || r.right <= c.left + 2 || r.left >= c.right - 2 || r.bottom <= c.top + 2 || r.top >= c.bottom - 2;
			const spills = el.querySelector( '.e-con' ).scrollHeight > el.offsetHeight + 2;
			seen[ k ] = seen[ k ] || ( whole && clear && ! spills && Number( window.getComputedStyle( el ).opacity ) > 0.95 );
			if ( 0 === k ) {
				moved.add( Math.round( r.left ) + ',' + Math.round( r.width ) );
			}
		} );
	}
	return { live: root.classList.contains( 'is-live' ), held, wide, seen, moved: moved.size, high: items.map( ( el ) => el.offsetHeight ), name: root.className, turned: [ 'is-full', 'is-instead' ].filter( ( n ) => root.classList.contains( n ) ).join() };
} );
const to = async ( p, share ) => {
	await p.evaluate( ( s ) => {
		const root = document.querySelector( '.rf-sg' );
		window.scrollTo( { top: root.getBoundingClientRect().top + window.scrollY + ( ( root.offsetHeight - window.innerHeight ) * s ), behavior: 'instant' } );
	}, share );
	await sleep( 700 );
};
const SCREENS = { desktop: { viewport: { width: 1440, height: 900 } }, tablet: { viewport: { width: 820, height: 1180 } }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } };

async function moves( list ) {
	for ( const move of list ) {
		const page = t.page( around( scroller( { move, soft: '' } ) ) );
		await Promise.all( Object.entries( SCREENS ).map( async ( [ name, screen ] ) => {
			const p = await t.site( page, screen );
			await p.waitForSelector( '.rf-sg.is-ready' );
			const now = await walk( p );
			t.check( move, `${ name }: moves, held on the screen`, now.live && now.held && now.moved > 4, now );
			// Six round the words do not fit on a phone: it is still the movement chosen (0.236.1).
			t.check( move, `${ name }: every container has a moment whole, off the words`, 6 === now.seen.length && ( now.seen.every( Boolean ) || ( 'gather' === move && 'phone' === name ) ), now );
			t.check( move, `${ name }: the movement chosen`, now.name.includes( `rf-sg--${ move } ` ) && ! now.turned, now );
			t.check( move, `${ name }: nothing wider than the screen`, now.wide <= 0, now.wide );
			for ( const [ at, share ] of [ [ 'start', 0.02 ], [ 'middle', 0.45 ], [ 'end', 1 ] ] ) {
				await to( p, share );
				await t.shot( p, `${ move }-${ name }-${ at }` );
			}
			if ( 'grid' === move ) {
				const big = await p.evaluate( () => [ ...document.querySelectorAll( '.rf-sg__item' ) ].map( ( el ) => el.getBoundingClientRect() ).map( ( r ) => [ Math.round( r.width ), Math.round( r.height ) ] )[ 0 ] );
				t.check( move, `${ name }: the first moving container fills the screen`, Math.abs( big[ 0 ] - screen.viewport.width ) < 3 && Math.abs( big[ 1 ] - screen.viewport.height ) < 3, big );
			}
			await p.close();
		} ) );
	}
}

/** Overflow: Default and Hidden cut at the widget's edges, Visible does not; the page never gets wider or longer. */
async function overflow() {
	const beside = ( settings ) => [
		box( id(), [], { content_width: 'full', min_height: { unit: 'px', size: 500 } } ),
		box( id(), [
			box( id(), [ widget( id(), 'button', { text: 'Beside', link: { url: '#beside' } } ) ], { content_width: 'full', width: { unit: '%', size: 20 }, width_mobile: { unit: '%', size: 15 }, padding: dim( 0 ) } ),
			box( id(), [ settings.gallery ? widget( id(), 'refraction-scroll-gallery', { soft: '', full_width: '', overflow: 'visible' } ) : scroller( { soft: '', full_width: '', ...settings } ) ], { content_width: 'full', width: { unit: '%', size: 60 }, width_mobile: { unit: '%', size: 70 }, padding: dim( 0 ) } ),
		], { content_width: 'full', flex_direction: 'row', flex_direction_mobile: 'row', flex_wrap_mobile: 'nowrap', flex_gap: { column: '0', row: '0', unit: 'px', isLinked: true }, padding: dim( 0 ) } ),
	];
	// Every place of the movement: what is drawn outside the widget (and can be pointed at there), and the page's size.
	const look = ( p ) => p.evaluate( async () => {
		const root = document.querySelector( '.rf-sg' );
		const stage = root.querySelector( '.rf-sg__stage' );
		const out = { sides: 0, above: 0, wide: 0, high: 0, held: true, at: [], left: Math.round( stage.getBoundingClientRect().left ), width: stage.clientWidth };
		const top = stage.getBoundingClientRect().top + window.scrollY;
		for ( let i = -16; i <= 20; i++ ) {
			window.scrollTo( { top: top + ( ( root.offsetHeight - window.innerHeight ) * i / 20 ), behavior: 'instant' } );
			for ( let f = 0; f < 3; f++ ) {
				await new Promise( ( r ) => window.requestAnimationFrame( r ) );
			}
			const s = stage.getBoundingClientRect();
			out.held = out.held && ( i < 0 || i > 19 || Math.abs( s.top ) < 2 );
			out.wide = Math.max( out.wide, document.documentElement.scrollWidth - window.innerWidth );
			out.high = Math.max( out.high, document.documentElement.scrollHeight );
			root.querySelectorAll( '.rf-sg__item' ).forEach( ( el ) => {
				const r = el.getBoundingClientRect();
				const hit = ( x, y ) => x > 1 && y > 1 && x < window.innerWidth - 1 && y < window.innerHeight - 1 && el.contains( document.elementFromPoint( x, y ) );
				out.sides += r.left < s.left - 8 && hit( s.left - 4, r.top + ( r.height / 2 ) ) ? 1 : 0;
				out.sides += r.right > s.right + 8 && hit( s.right + 4, r.top + ( r.height / 2 ) ) ? 1 : 0;
				out.above += r.top < s.top - 8 && hit( r.left + ( r.width / 2 ), s.top - 4 ) ? 1 : 0;
				out.at.push( Math.round( r.left ), Math.round( r.top ) );
			} );
		}
		return out;
	} );
	const seen = {};

	for ( const [ name, settings ] of Object.entries( { Default: {}, Hidden: { overflow: 'hidden' }, Visible: { overflow: 'visible' }, 'Visible, grid': { move: 'grid', overflow: 'visible' }, 'Default, grid': { move: 'grid' }, 'Visible, diagonal': { move: 'diagonal', overflow: 'visible' }, 'Scroll Gallery': { gallery: true }, 'Visible, full width': { full_width: 'yes', overflow: 'visible' }, 'Visible, hidden on phones': { overflow: 'visible', overflow_mobile: 'hidden' } } ) ) {
		const page = t.page( beside( settings ) );
		await Promise.all( [ 'desktop', 'phone' ].map( async ( screen ) => {
			const p = await t.site( page, SCREENS[ screen ] );
			await p.waitForSelector( '.rf-sg.is-ready' );
			const now = await look( p );
			seen[ `${ name } ${ screen }` ] = now;
			t.check( 'overflow', `${ name }, ${ screen }: held, and nothing wider than the screen`, now.held && now.wide <= 0, { ...now, at: 0 } );
			if ( 'Visible' === name && 'desktop' === screen ) {
				await p.evaluate( () => window.scrollTo( { top: document.querySelector( '.rf-sg' ).getBoundingClientRect().top + window.scrollY - 250, behavior: 'instant' } ) );
				await sleep( 400 );
				await t.shot( p, 'overflow-visible' );
				t.check( 'overflow', 'a button beside it can still be pressed', await p.evaluate( () => {
					const a = document.querySelector( 'a[href="#beside"]' );
					const r = a.getBoundingClientRect();
					return a.contains( document.elementFromPoint( r.left + ( r.width / 2 ), r.top + ( r.height / 2 ) ) );
				} ) );
			}
			await p.close();
		} ) );
	}
	const brief = ( key ) => ( { ...seen[ key ], at: 0 } );
	for ( const screen of [ 'desktop', 'phone' ] ) {
		const [ plain, hidden, open ] = [ seen[ `Default ${ screen }` ], seen[ `Hidden ${ screen }` ], seen[ `Visible ${ screen }` ] ];
		t.check( 'overflow', `${ screen }: Default and Hidden show nothing past the edges`, ! plain.sides && ! plain.above && ! hidden.sides && ! hidden.above, [ brief( `Default ${ screen }` ), brief( `Hidden ${ screen }` ) ] );
		t.check( 'overflow', `${ screen }: Visible shows what passes them`, open.sides + open.above > 0, brief( `Visible ${ screen }` ) );
		t.check( 'overflow', `${ screen }: Visible moves nothing`, plain.left === open.left && plain.width === open.width && plain.at.every( ( n, i ) => Math.abs( n - open.at[ i ] ) < 3 ), [ brief( `Default ${ screen }` ), brief( `Visible ${ screen }` ) ] );
		t.check( 'overflow', `${ screen }: the page does not get longer`, seen[ `Visible, grid ${ screen }` ].high <= seen[ `Default, grid ${ screen }` ].high + 1 && open.high <= plain.high + 1 && seen[ `Visible, diagonal ${ screen }` ].high <= plain.high + 1, [ brief( `Visible, grid ${ screen }` ), brief( `Default, grid ${ screen }` ), brief( `Visible, diagonal ${ screen }` ) ] );
	}
	t.check( 'overflow', 'Scroll Gallery has it too', seen[ 'Scroll Gallery desktop' ].sides + seen[ 'Scroll Gallery desktop' ].above > 0, brief( 'Scroll Gallery desktop' ) );
	t.check( 'overflow', 'another choice on phones', seen[ 'Visible, hidden on phones desktop' ].sides + seen[ 'Visible, hidden on phones desktop' ].above > 0 && ! seen[ 'Visible, hidden on phones phone' ].sides && ! seen[ 'Visible, hidden on phones phone' ].above, brief( 'Visible, hidden on phones phone' ) );
}

async function rules() {
	const tall = 'A long story that goes on. '.repeat( 70 );
	const pages = {
		bare: t.page( around( scroller( { move: 'diagonal', soft: '' }, NAMES.slice( 0, 5 ).map( ( n ) => card( n ) ), false ) ) ),
		looks: t.page( around( scroller( { move: 'gather', soft: '', box_hover_background: 'classic', box_hover_color: '#FFE08A', round: { unit: 'px', size: 30 }, box_padding: dim( 24 ), box_shadow_box_shadow_type: 'yes', box_border_border: 'solid', box_border_width: dim( 2 ), box_border_color: INK, ratio: 'auto' }, [ card( 'Plan' ), card( 'Draw', { background_background: 'classic', background_color: INK, padding: dim( 4 ), border_radius: dim( 6 ) } ), card( 'Build' ) ] ) ) ),
		wide: t.page( around( scroller( { move: 'diagonal', soft: '', ratio: '1.5', ratio_mobile: '0.6667', box_background: 'classic', box_color: '#FFE08A' } ) ) ),
		still: t.page( around( scroller( { move: 'orbit', still_on: [ 'mobile' ] } ) ) ),
	};

	// As tall as somebody likes, on every screen: what was chosen is what moves (0.236.1).
	await Promise.all( MOVES.map( async ( move ) => {
		const page = t.page( around( scroller( { move, soft: '' }, NAMES.slice( 0, 4 ).map( ( n ) => card( n, {}, tall ) ) ) ) );
		for ( const name of [ 'desktop', 'phone' ] ) {
			const q = await t.site( page, SCREENS[ name ] );
			await q.waitForSelector( '.rf-sg.is-ready' );
			const went = await walk( q );
			t.check( 'rules', `${ move }, taller than the ${ name }: still moves as chosen`, went.live && went.held && went.moved > 4 && went.name.includes( `rf-sg--${ move } ` ) && ! went.turned && went.wide <= 0, went );
			await to( q, 1 );
			const spill = await q.evaluate( () => [ ...document.querySelectorAll( '.rf-sg__item' ) ].map( ( el ) => el.querySelector( '.e-con' ).scrollHeight - el.offsetHeight ) );
			t.check( 'rules', `${ move }, taller than the ${ name }: each as tall as what is in it`, spill.every( ( n ) => n <= 2 ), spill );
			await t.shot( q, `tall-${ move }-${ name }` );
			await q.close();
		}
	} ) );
	let p = await t.site( t.page( around( scroller( { move: 'orbit' }, undefined, true ) ) ), { viewport: { width: 844, height: 50 } } );
	await p.waitForSelector( '.rf-sg.is-ready' );
	let now = await p.evaluate( () => ( { name: document.querySelector( '.rf-sg' ).className, words: document.querySelector( '.rf-sg__center' ).offsetHeight, why: document.querySelectorAll( '.rf-sg__why' ).length } ) );
	t.check( 'rules', 'words taller than the screen: it moves too', now.words > 50 && now.name.includes( 'is-live' ), now );
	t.check( 'rules', 'no note on the site', 0 === now.why, now );
	await p.close();

	p = await t.site( pages.bare );
	await p.waitForSelector( '.rf-sg.is-ready' );
	now = await walk( p );
	t.check( 'rules', 'works without words in the middle', now.live && now.seen.every( Boolean ), now );
	await to( p, 0 );
	await p.evaluate( () => document.querySelector( '.rf-sg' ).parentElement && window.scrollTo( 0, 0 ) );
	const links = p.locator( '.rf-sg__item a' );
	await p.keyboard.press( 'Tab' );
	for ( let i = 0; i < 12 && ! ( await links.last().evaluate( ( el ) => el.matches( ':focus' ) ) ); i++ ) {
		await p.keyboard.press( 'Tab' );
	}
	await sleep( 600 );
	const box4 = await links.last().boundingBox();
	t.check( 'rules', 'a button reached with Tab is on the screen', box4 && box4.x >= 0 && box4.x + box4.width <= 1440 && box4.y >= 0 && box4.y + box4.height <= 900, box4 );
	await p.close();

	p = await t.site( pages.looks );
	await p.waitForSelector( '.rf-sg.is-ready' );
	await to( p, 1 );
	const look = ( i ) => p.evaluate( ( k ) => {
		const slot = document.querySelectorAll( '.rf-sg__item .rf-sg__slot' )[ k ];
		const [ a, b ] = [ window.getComputedStyle( slot ), window.getComputedStyle( slot.querySelector( '.e-con' ) ) ];
		return { back: a.backgroundColor, round: a.borderRadius, shadow: a.boxShadow, border: a.borderTopWidth, own: b.backgroundColor, ownRound: b.borderRadius, pad: b.paddingTop, high: slot.offsetHeight };
	}, i );
	const [ shared, own ] = [ await look( 0 ), await look( 1 ) ];
	t.check( 'looks', 'one look for all: color, corners, border, shadow, space inside', 'rgb(233, 237, 247)' === shared.back && '30px' === shared.round && 'none' !== shared.shadow && '2px' === shared.border && '24px' === shared.pad, shared );
	t.check( 'looks', "a container's own color, corners and space win", 'rgb(20, 33, 61)' === own.own && '6px' === own.ownRound && '4px' === own.pad, own );
	t.check( 'looks', 'as tall as what is in it', shared.high < 260, shared );
	await p.hover( '.rf-sg__item >> nth=0' );
	await sleep( 600 );
	t.check( 'looks', 'hover has a look of its own', 'rgb(255, 224, 138)' === ( await look( 0 ) ).back, await look( 0 ) );
	await t.shot( p, 'looks' );
	await p.close();

	for ( const [ name, shape ] of [ [ 'desktop', 1.5 ], [ 'phone', 0.6667 ] ] ) {
		p = await t.site( pages.wide, SCREENS[ name ] );
		await p.waitForSelector( '.rf-sg.is-ready' );
		now = await p.evaluate( () => ( ( el ) => [ el.offsetWidth / el.offsetHeight, window.getComputedStyle( el.firstElementChild ).borderRadius ] )( document.querySelectorAll( '.rf-sg__item' )[ 1 ] ) );
		t.check( 'looks', `${ name }: Shape on the site, square corners until set`, Math.abs( now[ 0 ] - shape ) < 0.06 && '0px' === now[ 1 ], now );
		await p.close();
	}

	for ( const [ name, page, options ] of [ [ 'less motion', pages.still, { ...SCREENS.desktop, reducedMotion: 'reduce' } ], [ 'the simple grid on phones', pages.still, SCREENS.phone ], [ 'no script', pages.still, { ...SCREENS.desktop, javaScriptEnabled: false } ] ] ) {
		p = await t.site( page, options );
		await sleep( 500 );
		const shown = await p.locator( '.rf-sg__item' ).evaluateAll( ( all ) => all.map( ( el ) => [ el.getBoundingClientRect().width, window.getComputedStyle( el ).visibility, window.getComputedStyle( el ).transform ] ) ).catch( ( e ) => e.message );
		const top = await p.locator( '.rf-sg__center' ).boundingBox();
		const first = await p.locator( '.rf-sg__item' ).first().boundingBox();
		t.check( 'quiet', `${ name }: the words, then every container in a plain grid`, 6 === shown.length && shown.every( ( [ w, v, tr ] ) => w > 150 && 'visible' === v && 'none' === tr ) && top.y + top.height <= first.y + 1, [ shown, top, first ] );
		await p.locator( '.rf-sg' ).screenshot( { path: `${ process.argv.includes( '--shots' ) ? process.argv[ process.argv.indexOf( '--shots' ) + 1 ] : '/tmp/scroll-container-shots' }/quiet-${ name.replace( / /g, '-' ) }.png` } );
		await p.close();
	}
}

async function editor() {
	const host = id();
	const e = await t.editor( t.page( [ box( host, [ widget( id(), 'heading', { title: 'Above' } ) ], { content_width: 'full' } ) ] ) );
	const el = await e.p.evaluate( ( [ h, type ] ) => $e.run( 'document/elements/create', { container: refraction.getContainer( h ), model: { elType: 'widget', widgetType: type } } ).id, [ host, TYPE ] );
	await sleep( 2500 );
	const state = () => e.p.evaluate( ( i ) => {
		const c = refraction.getContainer( i );
		const root = c.view.el.querySelector( '.rf-sg' );
		const slots = [ ...root.querySelectorAll( '.rf-sg__slot' ) ];
		return {
			rows: c.settings.get( 'items' ).map( ( row ) => row.get( 'item_title' ) ),
			kids: c.children.map( ( k ) => k.settings.get( '_title' ) ),
			placed: slots.map( ( s ) => [ ...s.children ].map( ( k ) => k.dataset.id ).join() ).join( '|' ) === c.children.map( ( k ) => k.id ).join( '|' ),
			inside: c.children.map( ( k ) => k.children.length ),
			center: root.querySelectorAll( '.rf-sg__center' ).length,
			className: root.className,
			high: root.offsetHeight,
			boxes: [ ...root.querySelectorAll( '.rf-sg__item' ) ].map( ( n ) => n.getBoundingClientRect() ).map( ( r ) => [ r.left, r.top, r.width, r.height ].map( Math.round ) ),
			stage: ( ( r ) => [ r.top, r.bottom ].map( Math.round ) )( root.querySelector( '.rf-sg__stage' ).getBoundingClientRect() ),
			screen: [ root.ownerDocument.documentElement.clientWidth, root.ownerDocument.defaultView.innerHeight ],
			why: [ ...root.querySelectorAll( '.rf-sg__why' ) ].filter( ( n ) => n.offsetHeight ).length,
		};
	}, el );
	let now = await state();
	t.check( 'edit', 'a new one: words and six containers, each empty and in its place', 7 === now.rows.length && 7 === now.kids.length && now.inside.every( ( n ) => 0 === n ) && now.placed && 1 === now.center && 6 === now.boxes.length, now );
	t.check( 'edit', 'all six are on the screen, in reach', now.boxes.every( ( b ) => b[ 0 ] >= -2 && b[ 0 ] + b[ 2 ] <= now.screen[ 0 ] + 2 && b[ 2 ] > 90 ), now );
	await t.shot( e.p, 'edit-new' );

	const run = async ( command, args ) => {
		await e.p.evaluate( ( [ c, a, i ] ) => void $e.run( c, { container: refraction.getContainer( i ), name: 'items', ...a } ), [ command, args, el ] );
		await sleep( 1200 );
	};
	await run( 'document/repeater/insert', { model: { item_title: 'Container 7' } } );
	now = await state();
	t.check( 'edit', 'adding one adds its container', 8 === now.rows.length && 8 === now.kids.length && now.placed && 'Container 7' === now.rows[ 7 ], now );
	const at = ( index ) => e.p.evaluate( ( [ i, k ] ) => refraction.getContainer( i ).children[ k ].id, [ el, index ] );
	await e.p.evaluate( ( k ) => void $e.run( 'document/elements/create', { container: refraction.getContainer( k ), model: { elType: 'widget', widgetType: 'heading', settings: { title: 'Dropped here' } } } ), await at( 2 ) );
	await sleep( 900 );
	await run( 'document/repeater/duplicate', { index: 2 } );
	now = await state();
	t.check( 'edit', 'a copy carries what is in it', 9 === now.kids.length && 1 === now.inside[ 2 ] && 1 === now.inside[ 3 ] && now.placed, now );
	await run( 'document/repeater/move', { sourceIndex: 2, targetIndex: 5 } );
	now = await state();
	t.check( 'edit', 'moving one moves its container', 1 === now.inside[ 5 ] && now.placed, now );
	await run( 'document/repeater/remove', { index: 0 } );
	now = await state();
	t.check( 'edit', 'without the words row nothing is in the middle', 0 === now.center && 8 === now.boxes.length && now.placed, now );
	await e.p.evaluate( () => void $e.run( 'document/history/undo' ) );
	await sleep( 1500 );
	now = await state();
	t.check( 'edit', 'undo brings the words back', 1 === now.center && 9 === now.rows.length && now.placed, now );
	await run( 'document/repeater/remove', { index: 8 } );
	await run( 'document/repeater/remove', { index: 7 } );

	for ( const move of MOVES ) {
		await e.set( el, { move } );
		await sleep( 3600 );
		now = await state();
		t.check( 'edit', `${ move } shows, one screen high`, now.className.includes( `rf-sg--${ move }` ) && now.high <= now.screen[ 1 ] + 2 && now.className.includes( 'is-live' ), now );
		const missed = [];
		for ( let i = 1; i < now.rows.length; i++ ) {
			await e.p.evaluate( ( k ) => void $e.run( 'document/elements/select', { container: refraction.getContainer( k ) } ), await at( i ) );
			await sleep( 450 );
			const b = ( await state() ).boxes[ i - 1 ];
			const covered = 'grid' === move && await e.frame.evaluate( () => ! document.querySelector( '.rf-sg__center' ).classList.contains( 'is-away' ) );
			if ( covered || b[ 0 ] < -2 || b[ 0 ] + b[ 2 ] > now.screen[ 0 ] + 2 || b[ 2 ] < 90 ) {
				missed.push( [ i, b ] );
			}
		}
		t.check( 'edit', `${ move }: picking a container brings it on the screen`, ! missed.length, missed );
		await t.shot( e.p, `edit-${ move }` );
	}
	await e.set( el, { move: 'gather' } );
	await sleep( 3600 );

	const first = async () => JSON.stringify( ( await state() ).boxes );
	let was = await first();
	await e.open( el );
	await e.p.evaluate( ( i ) => refraction.channels.editor.trigger( 'refraction:scroll-gallery:play', refraction.getContainer( i ).view && { container: refraction.getContainer( i ) } ), el );
	await sleep( 1500 );
	t.check( 'edit', 'Play plays it', was !== await first() );
	await sleep( 2600 );
	for ( const [ name, settings ] of Object.entries( { 'Show It Here At': { preview: { unit: '%', size: 40 } }, Width: { preview: { unit: '%', size: '' }, size: { unit: '%', size: 12 } }, Shape: { ratio: '1.5' }, 'Space Between': { gap: { unit: 'px', size: 90 } }, 'Ring Width': { ring: { unit: '%', size: 55 } }, Tilt: { tilt: { unit: 'deg', size: 8 } } } ) ) {
		was = await first();
		await e.set( el, settings );
		await sleep( /Ring|Tilt/.test( name ) ? 3400 : 500 );
		t.check( 'edit', `${ name } shows`, was !== await first() );
	}
	await e.set( el, { box_background: 'classic', box_color: '#FFE08A', round: { unit: 'px', size: 22 } } );
	t.check( 'edit', 'the shared look shows', 'rgb(255, 224, 138)22px' === await e.frame.evaluate( () => ( ( s ) => s.backgroundColor + s.borderRadius )( window.getComputedStyle( document.querySelector( '.rf-sg__item .rf-sg__slot' ) ) ) ) );
	const row = await e.p.evaluate( ( i ) => refraction.getContainer( i ).repeaters.items.children[ 1 ].id, el );
	was = ( await state() ).boxes[ 0 ][ 2 ];
	await e.p.evaluate( ( [ i ] ) => void $e.run( 'document/elements/settings', { container: refraction.getContainer( i ).repeaters.items.children[ 1 ], settings: { own_size: { unit: '%', size: 150 } } } ), [ el, row ] );
	await sleep( 1200 );
	t.check( 'edit', 'a size next to the others shows', ( await state() ).boxes[ 0 ][ 2 ] > was * 1.3, [ was, ( await state() ).boxes[ 0 ] ] );

	await e.p.evaluate( ( [ k, text ] ) => void $e.run( 'document/elements/create', { container: refraction.getContainer( k ), model: { elType: 'widget', widgetType: 'text-editor', settings: { editor: text } } } ), [ await at( 1 ), '<p>' + 'A long story. '.repeat( 260 ) + '</p>' ] );
	await sleep( 1800 );
	now = await state();
	t.check( 'edit', 'too much in one: it still moves, and no note', now.className.includes( 'is-live' ) && ! now.why, now );
	t.check( 'edit', 'the others stay in their places beside a long one', 4 < new Set( now.boxes.slice( 1 ).map( ( b ) => b.slice( 0, 2 ).join() ) ).size && 5 === now.boxes.slice( 1 ).filter( ( b ) => b[ 1 ] >= now.stage[ 0 ] - 2 && b[ 1 ] + b[ 3 ] <= now.stage[ 1 ] + 2 ).length, now );
	await t.shot( e.p, 'edit-too-tall' );
	await e.p.evaluate( ( k ) => void $e.run( 'document/elements/delete', { container: refraction.getContainer( k ).children[ 0 ] } ), await at( 1 ) );
	await sleep( 1800 );
	now = await state();
	t.check( 'edit', 'it moves when that is gone too', now.className.includes( 'is-live' ) && ! now.why, now );

	const cut = () => e.frame.evaluate( () => window.getComputedStyle( document.querySelector( '.rf-sg__stage' ) ).overflowY );
	const cuts = [ await cut() ];
	for ( const value of [ 'visible', 'hidden', '' ] ) {
		await e.set( el, { overflow: value } );
		await sleep( 500 );
		cuts.push( await cut() );
		if ( 'visible' === value ) {
			await t.shot( e.p, 'edit-overflow' );
		}
	}
	t.check( 'edit', 'Overflow shows at once', 'clip visible clip clip' === cuts.join( ' ' ), cuts );

	await e.p.evaluate( () => refraction.changeDeviceMode( 'mobile' ) );
	await sleep( 2500 );
	now = await state();
	t.check( 'edit', 'phone size: tilted ones whole in the frame', /is-live/.test( now.className ) && ! now.why && now.boxes.every( ( b ) => b[ 0 ] >= -2 && b[ 0 ] + b[ 2 ] <= now.screen[ 0 ] + 2 ), now );
	await t.shot( e.p, 'edit-phone' );
}

await t.run( async () => {
	const only = process.argv.includes( '--only' ) ? process.argv[ process.argv.indexOf( '--only' ) + 1 ].split( ',' ) : [ 'moves', 'rules', 'overflow', 'editor' ];
	await Promise.all( [ ( async () => {
		if ( only.includes( 'moves' ) ) {
			await Promise.all( [ moves( MOVES.slice( 0, 2 ) ), moves( MOVES.slice( 2 ) ) ] );
		}
		if ( only.includes( 'rules' ) ) {
			await rules();
		}
		if ( only.includes( 'overflow' ) ) {
			await overflow();
		}
	} )(), only.includes( 'editor' ) ? editor() : null ] );
} );

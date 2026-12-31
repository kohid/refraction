#!/usr/bin/env node
/**
 * Accordion: the box around a title and its answer (the <details>). Five looks on one page.
 * - without a look nothing changes (title and answer keep their own boxes, the page of an older site);
 * - Card: one box per item, its background, border, corners, shadow and padding, per Normal, Hover and Active; the
 *   title's and the answer's own default borders go; Space Between Cards;
 * - Panel: one box around all items, a line between them;
 * - numbers before the titles, and a box behind the icon;
 * - opening and closing ends at the item's real height (no jump), also with padding and a border on the item;
 * - phone: nothing wider than the screen; reduced motion: opens at once;
 * - Edit Mode: every one of them shows as soon as it is chosen.
 *
 * Usage: node scripts/check-accordion-item.mjs --site DIR --port N [--shots DIR]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-site' );
const PORT = arg( 'port', '9190' );
const SHOTS = arg( 'shots', '/tmp/accordion-item-shots' );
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

function page( title, elements ) {
	const id = wp( [ 'eval', `
		$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => '${ title }' ] );
		foreach ( [ '_refraction_edit_mode' => 'builder', '_refraction_template_type' => 'wp-page', '_wp_page_template' => 'refraction_canvas' ] as $k => $v ) { update_post_meta( $id, $k, $v ); }
		update_post_meta( $id, '_refraction_data', wp_slash( base64_decode( '${ Buffer.from( JSON.stringify( elements ) ).toString( 'base64' ) }' ) ) );
		echo $id;
	` ] );
	return { id, url: `${ BASE }/?page_id=${ id }` };
}
const px = ( size, unit = 'px' ) => ( { unit, size } );
const dim = ( t, r = t, b = t, l = r ) => ( { unit: 'px', top: String( t ), right: String( r ), bottom: String( b ), left: String( l ), isLinked: false } );

async function openEditor( browser, id, errors ) {
	const ed = await ( await browser.newContext( { viewport: { width: 1600, height: 1000 } } ) ).newPage();
	ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'editor: ' + e.message ) );
	await ed.goto( `${ BASE }/wp-login.php` );
	await ed.fill( '#user_login', 'admin' );
	await ed.fill( '#user_pass', 'admin' );
	await Promise.all( [ ed.waitForURL( /wp-admin/, { timeout: 120000, waitUntil: 'commit' } ), ed.click( '#wp-submit' ) ] );
	await ed.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction`, { timeout: 120000 } );
	await ed.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '#refraction-panel' ), null, { timeout: 120000 } );
	await sleep( 2500 );
	return ed;
}
const set = ( ed, id, settings ) => ed.evaluate( ( [ i, s ] ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( i ), settings: s } ), [ id, settings ] );

async function run( body ) {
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
	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];
	try {
		await body( browser, errors );
		check( 'errors', 'no script errors', 0 === errors.length, errors.join( ' | ' ) );
	} finally {
		await browser.close();
		server?.kill();
	}
	console.log( failures ? `\n${ failures } FAILED` : '\nAll passed' );
	process.exit( failures ? 1 : 0 );
}

const acc = ( id, settings = {}, kids = 3 ) => ( {
	id, elType: 'widget', widgetType: 'nested-accordion',
	settings: {
		items: Array.from( { length: kids }, ( _, i ) => ( { _id: `${ id.slice( 0, 5 ) }${ i }`, item_title: `Question ${ i + 1 }` } ) ),
		accordion_item_title_position_horizontal: 'stretch', accordion_item_title_icon_position: 'end', ...settings,
	},
	elements: Array.from( { length: kids }, ( _, i ) => ( { id: `${ id.slice( 2 ) }t${ i }`, elType: 'container', settings: { content_width: 'full' }, elements: [ { id: `${ id.slice( 2 ) }w${ i }`, elType: 'widget', widgetType: 'text-editor', settings: { editor: '<p>An answer that is long enough to wrap on a phone, so that the height of the item is more than one line of text.</p>' }, elements: [] } ] } ) ),
} );
const box = ( id, color, elements ) => ( { id, elType: 'container', settings: { padding: dim( 30, 16 ), background_background: 'classic', background_color: color }, elements } );

const CARD = {
	item_look: 'card', item_gap: px( 16 ), item_radius: dim( 20 ), item_padding: dim( 8 ),
	item_background_normal_background: 'classic', item_background_normal_color: '#FFFFFF',
	item_background_hover_background: 'classic', item_background_hover_color: '#EEF2FF',
	item_background_active_background: 'classic', item_background_active_color: '#FFF4E5',
	item_border_normal_border: 'solid', item_border_normal_width: dim( 2 ), item_border_normal_color: '#112233',
	item_shadow_active_box_shadow_type: 'yes', item_shadow_active_box_shadow: { horizontal: 0, vertical: 8, blur: 20, spread: 0, color: 'rgba(0,0,0,0.3)' },
	content_background_background: 'classic', content_background_color: '#EEEEEE', content_border_radius: dim( 12 ),
};
const PANEL = {
	item_look: 'panel', item_numbers: 'yes', number_color: '#223344', number_width: px( 70 ),
	panel_background_background: 'classic', panel_background_color: '#F7F7FA', panel_radius: dim( 24 ), line_color: '#AABBCC', line_width: px( 2 ),
	icon_normal_background: '#222222', icon_active_background: '#884400', normal_icon_color: '#FFFFFF', active_icon_color: '#FFFFFF', icon_box_padding: px( 12 ), icon_box_radius: px( 50, '%' ),
};

const look = ( root ) => {
	const a = root.querySelector( '.e-n-accordion' );
	const items = [ ...a.children ].filter( ( x ) => x.matches( 'details' ) );
	const cs = ( n, p ) => getComputedStyle( n, p );
	const r = ( n ) => n.getBoundingClientRect();
	const title = items[ 0 ].querySelector( 'summary' );
	const content = [ ...items[ 0 ].children ].find( ( x ) => x.matches( '.e-con' ) );
	const icon = title.querySelector( '.e-n-accordion-item-title-icon' );
	return {
		bg: items.map( ( i ) => cs( i ).backgroundColor ), border: cs( items[ 1 ] ).borderTopWidth + ' ' + cs( items[ 1 ] ).borderTopColor, radius: cs( items[ 0 ] ).borderTopLeftRadius,
		shadow: items.map( ( i ) => cs( i ).boxShadow ), gap: Math.round( r( items[ 1 ] ).top - r( items[ 0 ] ).bottom ), padding: cs( items[ 0 ] ).paddingTop,
		titleBorder: cs( title ).borderTopWidth, contentBorder: content && cs( content ).borderTopWidth, contentBg: content && cs( content ).backgroundColor,
		inside: content && r( content ).left >= r( items[ 0 ] ).left && r( content ).bottom <= r( items[ 0 ] ).bottom + 0.5,
		panel: [ cs( a ).backgroundColor, cs( a ).borderTopLeftRadius ], first: cs( items[ 0 ] ).borderTopWidth,
		number: cs( title.querySelector( '.e-n-accordion-item-title-header' ), '::before' ).content, numberW: cs( title.querySelector( '.e-n-accordion-item-title-header' ), '::before' ).minWidth,
		icon: [ cs( icon ).backgroundColor, cs( icon ).borderTopLeftRadius, Math.round( r( icon ).width ), Math.round( r( icon ).height ) ], iconClosed: cs( items[ 1 ].querySelector( '.e-n-accordion-item-title-icon' ) ).backgroundColor,
		side: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
};

run( async ( browser, errors ) => {
	const demo = page( 'Accordion item', [ box( 'acbx001', '#DDE6F5', [ acc( 'acold01' ) ] ), box( 'acbx002', '#3B82F6', [ acc( 'accrd01', CARD ) ] ), box( 'acbx003', '#7FA8B5', [ acc( 'acpan01', PANEL, 5 ) ] ), box( 'acbx004', '#EFEFEF', [ acc( 'acdef01', { item_look: 'card' } ) ] ) ] );
	const at = ( pg, id ) => pg.locator( `.refraction-element-${ id }` ).first().evaluate( look );
	const p = await ( await browser.newContext( { viewport: { width: 1200, height: 1000 } } ) ).newPage();
	p.on( 'pageerror', ( e ) => errors.push( 'site: ' + e.message ) );
	await p.goto( demo.url, { waitUntil: 'load' } );
	await sleep( 800 );

	let s = await at( p, 'acold01' );
	check( 'plain', 'without a look the item has no box and the title and answer keep their borders', 'rgba(0, 0, 0, 0)' === s.bg[ 0 ] && '1px' === s.titleBorder && '1px' === s.contentBorder && 'none' === s.shadow[ 0 ] && 0 === s.gap, JSON.stringify( s ) );

	s = await at( p, 'accrd01' );
	check( 'card', 'one box holds the title and the answer: background, border, corners, padding', 'rgb(255, 244, 229)' === s.bg[ 0 ] && 'rgb(255, 255, 255)' === s.bg[ 1 ] && '2px rgb(17, 34, 51)' === s.border && '20px' === s.radius && '8px' === s.padding && s.inside, JSON.stringify( s ) );
	check( 'card', 'the open item has its own shadow, the others none', /20px/.test( s.shadow[ 0 ] ) && 'none' === s.shadow[ 1 ], s.shadow.join( '|' ) );
	check( 'card', 'the title and the answer lose their default borders; the answer can be a box inside the card', '0px' === s.titleBorder && '0px' === s.contentBorder && 'rgb(238, 238, 238)' === s.contentBg, JSON.stringify( s ) );
	check( 'card', 'Space Between Cards', 16 === s.gap, String( s.gap ) );
	await p.hover( '.refraction-element-accrd01 details:nth-child(3)' );
	await sleep( 500 );
	s = await at( p, 'accrd01' );
	check( 'card', 'hover changes the whole card', 'rgb(238, 242, 255)' === s.bg[ 2 ], s.bg.join( '|' ) );

	// Opening: the last frame of the movement and the resting height are the same.
	const jump = await p.evaluate( async () => {
		const items = document.querySelectorAll( '.refraction-element-accrd01 details' );
		items[ 1 ].querySelector( 'summary' ).click();
		await new Promise( ( r ) => setTimeout( r, 60 ) );
		const end = ( i ) => i.getAnimations().map( ( a ) => a.effect.getKeyframes().pop().height ).find( Boolean );
		const ends = [ parseFloat( end( items[ 0 ] ) ), parseFloat( end( items[ 1 ] ) ) ];
		await new Promise( ( r ) => setTimeout( r, 700 ) );
		return { ends, rest: [ items[ 0 ].offsetHeight, items[ 1 ].offsetHeight ], open: [ items[ 0 ].open, items[ 1 ].open ] };
	} );
	check( 'movement', 'opening and closing end at the real height (no jump)', ! jump.open[ 0 ] && jump.open[ 1 ] && jump.ends.every( ( h, i ) => Math.abs( h - jump.rest[ i ] ) <= 1 ), JSON.stringify( jump ) );

	s = await at( p, 'acpan01' );
	check( 'panel', 'one box around all items, a line between them and none above the first', 'rgb(247, 247, 250)' === s.panel[ 0 ] && '24px' === s.panel[ 1 ] && '2px rgb(170, 187, 204)' === s.border && '0px' === s.first && 0 === s.gap && '0px' === s.titleBorder, JSON.stringify( s ) );
	check( 'numbers', 'numbers before the titles, as wide as set', /counter/.test( s.number ) && '70px' === s.numberW, `${ s.number } ${ s.numberW }` );
	check( 'icon', 'a round box behind the icon, another color when open', 'rgb(136, 68, 0)' === s.icon[ 0 ] && 'rgb(34, 34, 34)' === s.iconClosed && '50%' === s.icon[ 1 ] && s.icon[ 2 ] === s.icon[ 3 ] && s.icon[ 2 ] >= 36, JSON.stringify( [ s.icon, s.iconClosed ] ) );

	s = await at( p, 'acdef01' );
	check( 'card', 'chosen with nothing else set it already looks like cards (background, corners, space)', 'rgb(255, 255, 255)' === s.bg[ 0 ] && parseFloat( s.radius ) > 0 && s.gap > 0, JSON.stringify( s ) );
	for ( const id of [ 'acold01', 'accrd01', 'acpan01', 'acdef01' ] ) {
		await p.locator( `.refraction-element-${ id }` ).first().screenshot( { path: join( SHOTS, `${ id }.png` ) } );
	}

	const m = await ( await browser.newContext( { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' } ) ).newPage();
	await m.goto( demo.url, { waitUntil: 'load' } );
	await sleep( 600 );
	await m.tap( '.refraction-element-accrd01 details:nth-child(2) summary' );
	await sleep( 120 );
	const still = await m.evaluate( () => {
		const i = document.querySelectorAll( '.refraction-element-accrd01 details' ); return [ i[ 0 ].open, i[ 1 ].open, i[ 1 ].getAnimations().filter( ( a ) => ! a.transitionProperty ).length ];
	} );
	check( 'phone', 'a tap opens an item, at once with reduced motion', ! still[ 0 ] && still[ 1 ] && 0 === still[ 2 ], still.join( ' ' ) );
	s = await at( m, 'acpan01' );
	check( 'phone', 'nothing is wider than the screen', s.side <= 1, String( s.side ) );
	await m.screenshot( { path: join( SHOTS, 'phone.png' ), fullPage: true } );

	const ed = await openEditor( browser, demo.id, errors );
	const pv = ed.frameLocator( '#refraction-preview-iframe' );
	const edLook = ( id ) => pv.locator( `.refraction-element-${ id }` ).first().evaluate( look );
	s = await edLook( 'accrd01' );
	check( 'edit mode', 'a saved card look shows', 'rgb(255, 244, 229)' === s.bg[ 0 ] && '20px' === s.radius && 16 === s.gap, JSON.stringify( s ) );
	await set( ed, 'acold01', { ...CARD, item_numbers: 'yes' } );
	await sleep( 1500 );
	s = await edLook( 'acold01' );
	check( 'edit mode', 'Card and numbers show as soon as they are chosen', 'rgb(255, 244, 229)' === s.bg[ 0 ] && '20px' === s.radius && 16 === s.gap && '0px' === s.contentBorder && /counter/.test( s.number ), JSON.stringify( s ) );
	await set( ed, 'acold01', { item_look: 'panel', panel_background_background: 'classic', panel_background_color: '#F7F7FA' } );
	await sleep( 1500 );
	s = await edLook( 'acold01' );
	check( 'edit mode', 'Panel shows at once, and the card settings let go', 'rgb(247, 247, 250)' === s.panel[ 0 ] && 0 === s.gap, JSON.stringify( s ) );
	await ed.evaluate( () => void $e.run( 'document/elements/select', { container: refraction.getContainer( 'accrd01' ) } ) );
	await sleep( 700 );
	await ed.evaluate( () => void refraction.getPanelView().getCurrentPageView().activateTab( 'style' ) );
	await sleep( 700 );
	await ed.screenshot( { path: join( SHOTS, 'editor.png' ) } );
	check( 'edit mode', 'the Item Box section is in the Style tab', await ed.locator( '.refraction-control-section_item_style' ).count() > 0 );
} );

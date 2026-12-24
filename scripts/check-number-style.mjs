#!/usr/bin/env node
/**
 * Styling a number field (0.204.0-foundation.17; SQLite test site, Chromium): the looks of the minus and plus buttons,
 * the corners of the whole box, of the number and of the buttons, borders, the box around them and the space between,
 * for Number, Ticket limit, Tickets per person, the number on a choice, and Tickets on an event's booking form; on the
 * site, on a phone, and in Edit Mode as each setting is changed. A field nobody styled looks as before.
 *
 * Usage: node scripts/check-number-style.mjs [--site DIR] [--port N] [--shots DIR]
 */
import { execFile } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const HERE = dirname( fileURLToPath( import.meta.url ) );
const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-cur-site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8982' ) }`;
const SHOTS = arg( 'shots', '/tmp/number-style-shots' );
mkdirSync( SHOTS, { recursive: true } );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || '' === evidence ? '' : ` -- ${ JSON.stringify( evidence ).slice( 0, 500 ) }` }` );
};
const run = promisify( execFile );
const wp = async ( args, env = {} ) => ( await run( 'php', [ '-d', 'memory_limit=512M', '/tmp/rsite-dl/wpcli.phar', `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', ...args ], { env: { ...process.env, ...env } } ) ).stdout;
const seed = async ( action, spec ) => {
	const out = await wp( [ 'eval-file', join( HERE, 'fixtures/form-builder-seed.php' ) ], { FB_ACTION: action, FB_SPEC: JSON.stringify( spec ) } );
	return JSON.parse( out.slice( out.indexOf( '{' ) ) );
};

let made = 0;
const id = () => 'ns' + Math.random().toString( 16 ).slice( 2, 5 ) + ( made++ ).toString( 16 ).padStart( 2, '0' );
const w = ( type, settings = {} ) => ( { id: id(), elType: 'widget', widgetType: type, settings, elements: [] } );
const px = ( n ) => ( { unit: 'px', size: n, sizes: [] } );
const four = ( a, b = a, c = a, d = a ) => ( { unit: 'px', top: String( a ), right: String( b ), bottom: String( c ), left: String( d ), isLinked: a === b && b === c && c === d } );
const box = ( ...elements ) => ( { id: id(), elType: 'container', settings: { content_width: 'full' }, elements } );
const stamp = Date.now().toString( 36 );
const IDS = {};
const count = { stepper: 'yes', default_value: '2' };
const LOOKS = [ '', 'boxed', 'right', 'arrows', 'split', 'round', 'pill', 'line' ];
const styled = {
	...count, input_radius: four( 20, 4, 20, 4 ), step_bg: '#123456', step_color: '#fefefe',
};
const own = {
	...count, stepper_look: 'split', step_corners: four( 14 ), step_corners_mobile: four( 6 ), step_gap: px( 18 ), step_border_border: 'solid', step_border_width: four( 3 ), step_border_color: '#aa0000', step_hover_border_color: '#00aa00',
	step_shadow_box_shadow_type: 'yes', step_shadow_box_shadow: { horizontal: 0, vertical: 4, blur: 9, spread: 0, color: 'rgba(0,0,0,.4)' },
	input_radius: four( 11 ), count_background: '#fff3c4', count_border_border: 'solid', count_border_width: four( 2 ), count_border_color: '#0000aa', count_corners: four( 24 ), count_padding: four( 10 ),
};
const qty = {
	field_options: 'a|One\nb|Two', choice_look: 'tiles', option_extras: [ { _id: 'e1', choice: 'a', qty: 'yes', qty_max: 9 }, { _id: 'e2', choice: 'b', qty: 'yes', qty_max: 9 } ],
};
const field = ( key ) => `.rfb-field[data-rfb-key="${ key }"]`;

/** Corners [tl,tr,br,bl], colors and places of minus, number and plus, and of the box around them. */
const measure = ( root, sel ) => root.evaluate( ( s ) => {
	const box1 = document.querySelector( s );
	if ( ! box1 ) {
		return null;
	}
	const read = ( el ) => {
		const c = getComputedStyle( el );
		const r = el.getBoundingClientRect();
		return { corners: [ c.borderTopLeftRadius, c.borderTopRightRadius, c.borderBottomRightRadius, c.borderBottomLeftRadius ].map( parseFloat ), bg: c.backgroundColor, line: c.borderTopColor, border: [ c.borderTopWidth, c.borderRightWidth, c.borderBottomWidth, c.borderLeftWidth ].map( parseFloat ), shadow: c.boxShadow, x: r.x, r: r.right, y: r.y, w: r.width, h: r.height, pad: parseFloat( c.paddingTop ) };
	};
	const [ minus, plus ] = box1.querySelectorAll( ':scope > button' );
	return { box: read( box1 ), minus: read( minus ), number: read( box1.querySelector( ':scope > .rfb-input, :scope > input' ) ), plus: read( plus ) };
}, sel );
const same = ( a, b ) => JSON.stringify( a ) === JSON.stringify( b );

const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
const errors = [];
const visit = async ( url, options = {} ) => {
	const p = await ( await browser.newContext( { viewport: { width: 1280, height: 1000 }, ...options } ) ).newPage();
	p.setDefaultTimeout( 8000 );
	p.on( 'pageerror', ( e ) => errors.push( e.message ) );
	await p.goto( url, { timeout: 60000 } );
	await p.waitForTimeout( 400 );
	return p;
};
const login = async ( p ) => {
	await p.goto( `${ BASE }/wp-login.php` );
	await p.fill( '#user_login', 'admin' );
	await p.fill( '#user_pass', 'admin' );
	await Promise.all( [ p.waitForURL( /wp-admin/, { timeout: 60000 } ), p.click( '#wp-submit' ) ] );
};

try {
	const looks = await seed( 'form', { title: `Number looks ${ stamp }`, slug: `number-looks-${ stamp }`, elements: [ box( ...LOOKS.map( ( look ) => w( 'rfb-field-number', { ...count, stepper_look: look, field_label: `Look ${ look || 'plain' }`, field_key: `n_${ look || 'plain' }` } ) ) ) ] } );
	const kinds = await seed( 'form', { title: `Number styles ${ stamp }`, slug: `number-styles-${ stamp }`, elements: [ box(
		...[ [ 'rfb-field-number', 'num' ], [ 'rfb-field-event-ticket-limit', 'limit' ], [ 'rfb-field-event-tickets-per-person', 'per' ] ].flatMap( ( [ type, key ] ) => [ [ 'round', styled ], [ 'own', own ] ].map( ( [ kind, set ] ) => {
			const el = w( type, { ...set, field_label: `${ key } ${ kind }`, field_key: `${ key }_${ kind }` } );
			// An event's field has the key of its job.
			IDS[ `${ key }_${ kind }` ] = `.refraction-element-${ el.id }`;
			return el;
		} ) ),
		w( 'rfb-field-checkbox', { ...qty, field_label: 'Plain', field_key: 'q_plain' } ),
		w( 'rfb-field-checkbox', { ...qty, field_label: 'Own', field_key: 'q_own', qty_look: 'split', qty_btn_corners: four( 9 ), qty_gap: px( 7 ), qty_radius: px( 5 ), qty_btn_border_border: 'solid', qty_btn_border_width: four( 2 ), qty_btn_border_color: '#aa0000' } ),
		w( 'rfb-field-checkbox', { ...qty, field_label: 'Pill', field_key: 'q_pill', qty_look: 'pill' } ),
	) ] } );

	// ---------------------------------------------------- looks
	const p = await visit( looks.url );
	const L = {};
	for ( const look of LOOKS ) {
		L[ look ] = await measure( p, `${ field( `n_${ look || 'plain' }` ) } .rfb-count` );
	}
	const plain = L[ '' ];
	check( 'looks', 'nobody styled it: one box with the form\'s corners, as before', same( plain.minus.corners, [ 8, 0, 0, 8 ] ) && same( plain.plus.corners, [ 0, 8, 8, 0 ] ) && same( plain.number.corners, [ 0, 0, 0, 0 ] ) && Math.abs( plain.minus.r - plain.number.x ) < 1, plain );
	check( 'looks', 'Separate buttons: a space between, every corner rounded', L.split.number.x - L.split.minus.r >= 4 && L.split.plus.x - L.split.number.r >= 4 && [ 'minus', 'number', 'plus' ].every( ( k ) => L.split[ k ].corners.every( ( c ) => c >= 8 ) ), L.split );
	check( 'looks', 'Round buttons: as wide as high, circles', [ 'minus', 'plus' ].every( ( k ) => Math.abs( L.round[ k ].w - L.round[ k ].h ) < 1 && L.round[ k ].corners.every( ( c ) => c >= L.round[ k ].h / 2 ) ), L.round );
	check( 'looks', 'Pill: one round box, the buttons inside it', L.pill.box.corners.every( ( c ) => c >= L.pill.box.h / 2 ) && L.pill.minus.x > L.pill.box.x && L.pill.plus.r < L.pill.box.r && 'rgba(0, 0, 0, 0)' !== L.pill.box.bg, L.pill );
	check( 'looks', 'Line: only a line under it', 0 === L.line.number.border[ 0 ] && 0 === L.line.minus.border[ 0 ] && L.line.box.border[ 2 ] >= 1 && 0 === L.line.box.border[ 0 ], L.line );
	await p.locator( `${ field( 'n_round' ) } .rfb-count-btn` ).last().click();
	await p.locator( `${ field( 'n_pill' ) } .rfb-count-btn` ).first().click();
	check( 'looks', 'the buttons still count', '3' === await p.inputValue( `${ field( 'n_round' ) } input` ) && '1' === await p.inputValue( `${ field( 'n_pill' ) } input` ) );
	// Off the buttons: a theme test compares them at rest.
	await p.mouse.move( 5, 5 );
	await p.waitForTimeout( 400 );
	const before = await p.evaluate( () => [ ...document.querySelectorAll( '.rfb-count-btn' ) ].map( ( b ) => getComputedStyle( b ).cssText || [ 'backgroundColor', 'color', 'borderTopWidth', 'paddingLeft', 'borderTopLeftRadius' ].map( ( k ) => getComputedStyle( b )[ k ] ).join() ) );
	await p.addStyleTag( { content: 'button:not(:hover):not(:active):not(.x){background:#111;color:#fefefe;border:3px solid red;padding:15px 30px;border-radius:0}' } );
	await p.waitForTimeout( 300 );
	const after = await p.evaluate( () => [ ...document.querySelectorAll( '.rfb-count-btn' ) ].map( ( b ) => getComputedStyle( b ).cssText || [ 'backgroundColor', 'color', 'borderTopWidth', 'paddingLeft', 'borderTopLeftRadius' ].map( ( k ) => getComputedStyle( b )[ k ] ).join() ) );
	check( 'looks', 'a theme\'s button style changes none of them', same( before, after ), before.map( ( b, i ) => b === after[ i ] ? '' : `${ LOOKS[ Math.floor( i / 2 ) ] }: ${ b } -> ${ after[ i ] }` ).filter( Boolean ) );
	await ( await visit( looks.url ) ).locator( '.rfb-front' ).first().screenshot( { path: join( SHOTS, 'looks.png' ) } );

	// ---------------------------------------------------- settings, for Form Builder and for events
	const s = await visit( kinds.url );
	for ( const key of [ 'num', 'limit', 'per' ] ) {
		const round = await measure( s, `${ IDS[ `${ key }_round` ] } .rfb-count` );
		check( key, 'Input > Border radius rounds the whole box, the buttons at its ends too', round && same( round.minus.corners, [ 20, 0, 0, 4 ] ) && same( round.plus.corners, [ 0, 4, 20, 0 ] ) && same( round.number.corners, [ 0, 0, 0, 0 ] ), round );
		const o = await measure( s, `${ IDS[ `${ key }_own` ] } .rfb-count` );
		check( key, 'the buttons have their own corners, border, shadow and space', o && same( o.minus.corners, [ 14, 14, 14, 14 ] ) && same( o.plus.border, [ 3, 3, 3, 3 ] ) && 'rgb(170, 0, 0)' === o.minus.line && 'none' !== o.plus.shadow && 18 === Math.round( o.number.x - o.minus.r ), o );
		check( key, 'the number has its own corners', o && same( o.number.corners, [ 11, 11, 11, 11 ] ), o?.number );
		check( key, 'the box around them has a background, border, corners and padding', o && 'rgb(255, 243, 196)' === o.box.bg && same( o.box.border, [ 2, 2, 2, 2 ] ) && 'rgb(0, 0, 170)' === o.box.line && same( o.box.corners, [ 24, 24, 24, 24 ] ) && 10 === o.box.pad, o?.box );
		await s.locator( `${ IDS[ `${ key }_own` ] } .rfb-count-btn` ).first().hover();
		await s.waitForTimeout( 350 );
		const hover = await measure( s, `${ IDS[ `${ key }_own` ] } .rfb-count` );
		check( key, 'a border color on hover', 'rgb(0, 170, 0)' === hover?.minus.line, hover?.minus.line );
	}

	// ---------------------------------------------------- the number on a choice
	const qp = await measure( s, `${ field( 'q_plain' ) } .rfb-opt-qty` );
	const qo = await measure( s, `${ field( 'q_own' ) } .rfb-opt-qty` );
	const ql = await measure( s, `${ field( 'q_pill' ) } .rfb-opt-qty` );
	check( 'choice', 'nobody styled it: as before', same( qp.minus.corners, [ 8, 0, 0, 8 ] ) && Math.abs( qp.minus.r - qp.number.x ) < 1, qp );
	check( 'choice', 'separate buttons with their own corners, border and space; the number\'s corners', same( qo.minus.corners, [ 9, 9, 9, 9 ] ) && same( qo.plus.border, [ 2, 2, 2, 2 ] ) && 7 === Math.round( qo.number.x - qo.minus.r ) && same( qo.number.corners, [ 5, 5, 5, 5 ] ), qo );
	check( 'choice', 'pill', ql.box.corners.every( ( c ) => c >= ql.box.h / 2 ) && ql.minus.x > ql.box.x, ql );
	await s.locator( `${ field( 'q_own' ) } .rfb-count-btn` ).nth( 1 ).click();
	check( 'choice', 'plus still counts and picks the choice', '1' === await s.locator( `${ field( 'q_own' ) } .rfb-qty-input` ).first().inputValue() && await s.locator( `${ field( 'q_own' ) } input[type=checkbox]` ).first().isChecked() );
	await s.locator( '.rfb-front' ).first().screenshot( { path: join( SHOTS, 'styles.png' ) } );

	// ---------------------------------------------------- phone
	for ( const [ name, url ] of [ [ 'looks', looks.url ], [ 'styles', kinds.url ] ] ) {
		const m = await visit( url, { viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true } );
		check( 'phone', `${ name }: nothing wider than the screen`, 0 >= await m.evaluate( () => document.documentElement.scrollWidth - window.innerWidth ) );
		const small = await m.evaluate( () => [ ...document.querySelectorAll( '.rfb-count:not(.rfb-opt-qty) > button' ) ].map( ( b ) => [ b.parentNode.className, Math.round( b.getBoundingClientRect().width ), Math.round( b.getBoundingClientRect().height ) ] ).filter( ( [ c, x, y ] ) => x < 36 || y < ( /arrows/.test( c ) ? 24 : 36 ) ) );
		check( 'phone', `${ name }: the buttons are big enough to tap`, ! small.length, small );
		if ( 'styles' === name ) {
			const o = await measure( m, `${ IDS.num_own } .rfb-count` );
			check( 'phone', 'the phone has its own corners', same( o.minus.corners, [ 6, 6, 6, 6 ] ), o.minus.corners );
		}
		await m.locator( '.rfb-front' ).first().screenshot( { path: join( SHOTS, `phone-${ name }.png` ) } );
	}

	// ---------------------------------------------------- Tickets on the booking form
	const event = ( await wp( [ 'eval', `
		$e = wp_insert_post( [ 'post_type' => 'refraction_event', 'post_status' => 'publish', 'post_title' => 'Number style night' ] );
		foreach ( [ 'start' => gmdate( 'Y-m-d H:i', time() + 9 * DAY_IN_SECONDS ), 'end' => gmdate( 'Y-m-d H:i', time() + 9 * DAY_IN_SECONDS + 7200 ), 'price' => '$20', 'booking' => 'yes', 'ticket_limit' => 40, 'tickets_per_person' => 3 ] as $k => $v ) { update_post_meta( $e, '_rfe_' . $k, $v ); }
		$book = [ 'book_form_background' => '#fff3c4', 'book_form_corners' => ${ `json_decode( '${ JSON.stringify( four( 22 ) ) }', true )` }, 'book_input_corners' => ${ `json_decode( '${ JSON.stringify( four( 17 ) ) }', true )` }, 'book_input_background' => '#eeeeff', 'book_send_corners' => ${ `json_decode( '${ JSON.stringify( four( 25 ) ) }', true )` }, 'book_send_background' => '#aa0000', 'book_label_color' => '#0000aa' ];
		$el = [ [ 'id' => 'nsev001', 'elType' => 'container', 'settings' => [], 'elements' => [
			[ 'id' => 'nsev002', 'elType' => 'widget', 'widgetType' => 'refraction-event-button', 'settings' => [ 'event' => (string) $e, 'action' => 'book', 'tickets_look' => 'round' ] + $book, 'elements' => [] ],
			[ 'id' => 'nsev003', 'elType' => 'widget', 'widgetType' => 'refraction-event-details', 'settings' => [ 'event' => (string) $e, 'tickets_look' => 'pill' ] + $book, 'elements' => [] ],
			[ 'id' => 'nsev004', 'elType' => 'widget', 'widgetType' => 'refraction-event-button', 'settings' => [ 'event' => (string) $e, 'action' => 'book' ], 'elements' => [] ],
		] ] ];
		$p = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Number style booking' ] );
		update_post_meta( $p, '_refraction_edit_mode', 'builder' ); update_post_meta( $p, '_refraction_template_type', 'wp-page' );
		update_post_meta( $p, '_refraction_data', wp_slash( wp_json_encode( $el ) ) );
		echo 'PAGE' . $p;` ] ) ).match( /PAGE(\d+)/ )[ 1 ];
	const b = await visit( `${ BASE }/?page_id=${ event }` );
	for ( const [ el, look ] of [ [ 'nsev002', 'round' ], [ 'nsev003', 'pill' ] ] ) {
		const root = `.refraction-element-${ el }`;
		await b.locator( `${ root } .rfe-book__details > summary` ).click();
		const t = await measure( b, `${ root } .rfe-book__count` );
		const css = await b.evaluate( ( r ) => {
			const c = ( q, k ) => getComputedStyle( document.querySelector( `${ r } ${ q }` ) )[ k ];
			return [ c( '.rfe-book__form', 'backgroundColor' ), c( '.rfe-book__form', 'borderTopLeftRadius' ), c( 'input[name=email]', 'borderTopLeftRadius' ), c( 'input[name=email]', 'backgroundColor' ), c( '.rfe-book__submit', 'borderTopLeftRadius' ), c( '.rfe-book__submit', 'backgroundColor' ), c( '.rfe-book__row label', 'color' ) ].join( ' ' );
		}, root );
		check( 'booking', `${ look }: the form, its boxes and its button take their own look`, 'rgb(255, 243, 196) 22px 17px rgb(238, 238, 255) 25px rgb(170, 0, 0) rgb(0, 0, 170)' === css, css );
		check( 'booking', `${ look }: Tickets has minus and plus in that look`, t && ( 'round' === look ? Math.abs( t.minus.w - t.minus.h ) < 1 && t.minus.corners[ 0 ] >= t.minus.h / 2 : t.box.corners[ 0 ] >= t.box.h / 2 && t.minus.x > t.box.x ), t );
		if ( t ) {
			const plus = b.locator( `${ root } .rfe-book__count > button` ).last();
			for ( let i = 0; i < 4; i++ ) {
				await plus.click();
			}
			check( 'booking', `${ look }: plus stops at the tickets per person`, '3' === await b.inputValue( `${ root } input[name=tickets]` ) );
			await b.locator( `${ root } .rfe-book__form` ).screenshot( { path: join( SHOTS, `booking-${ look }.png` ) } );
		}
		await b.locator( `${ root } .rfe-book__details > summary` ).click();
	}
	const bare = await b.evaluate( () => ( { buttons: [ ...document.querySelectorAll( '.refraction-element-nsev004 .rfe-book__count > button' ) ].filter( ( x ) => x.offsetWidth ).length, field: !! document.querySelector( '.refraction-element-nsev004 input[name=tickets]' ) } ) );
	check( 'booking', 'nobody chose a look: the plain number box, as before', bare.field && 0 === bare.buttons, bare );

	// ---------------------------------------------------- Edit Mode
	const e = await ( await browser.newContext( { viewport: { width: 1500, height: 1000 } } ) ).newPage();
	e.on( 'pageerror', ( x ) => errors.push( x.message ) );
	await login( e );
	await e.goto( `${ BASE }/wp-admin/post.php?post=${ looks.doc }&action=refraction`, { timeout: 90000 } );
	await e.waitForFunction( () => window.refraction && window.$e && refraction.documents?.getCurrent?.() && Object.keys( refraction.widgetsCache.heading?.controls || {} ).length, null, { timeout: 90000 } );
	const frame = e.frames().find( ( x ) => x !== e.mainFrame() && x.url().includes( 'refraction-preview' ) );
	await frame.waitForSelector( `${ field( 'n_plain' ) } .rfb-count`, { timeout: 30000 } );
	const set = async ( settings ) => {
		await e.evaluate( ( [ values ] ) => {
			const first = refraction.getPreviewContainer().children[ 0 ].children[ 0 ];
			$e.run( 'document/elements/settings', { container: first, settings: values } );
		}, [ settings ] );
		await e.waitForTimeout( 900 );
		return measure( frame, `${ field( 'n_plain' ) } .rfb-count` );
	};
	let m = await set( { input_radius: four( 20 ) } );
	check( 'edit mode', 'the border radius shows at once', same( m?.minus.corners, [ 20, 0, 0, 20 ] ), m?.minus );
	m = await set( { stepper_look: 'round' } );
	check( 'edit mode', 'a look shows at once', !! m && Math.abs( m.minus.w - m.minus.h ) < 1 && m.minus.corners[ 0 ] >= m.minus.h / 2, m?.minus );
	m = await set( { stepper_look: 'split', step_corners: four( 3 ), step_gap: px( 25 ), count_background: '#fff3c4' } );
	check( 'edit mode', 'the buttons\' corners, the space and the box show at once', same( m?.minus.corners, [ 3, 3, 3, 3 ] ) && 25 === Math.round( m.number.x - m.minus.r ) && 'rgb(255, 243, 196)' === m.box.bg, m );
	check( 'errors', 'no script errors', ! errors.length, errors );
} catch ( e ) {
	failures++;
	console.log( `FAIL  stopped: ${ e.stack.slice( 0, 900 ) }` );
} finally {
	await browser.close();
}
console.log( failures ? `\n${ failures } check(s) failed` : '\nall number-style checks passed' );
process.exit( failures ? 1 : 0 );

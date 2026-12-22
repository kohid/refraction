#!/usr/bin/env node
/**
 * The 0.200.0 review of the Steps widget and the Form Builder's fields (SQLite test site, Chromium), on forms built
 * in the page editor: what a visitor meets (Enter in a list, calendars, required switches, added rows, double sending,
 * messages under the fields, theme button colors, phones) and the new settings (a step only when, keep the answers,
 * go on by itself, title tag, stars, drop area, characters, how many choices), on the site and in Edit Mode.
 *
 * The parts run side by side, each on its own form. Usage:
 * node scripts/check-form-steps-fields.mjs [--site /tmp/rf-cur-site] [--port 8982] [--shots DIR] [--only a,b]
 */

import { execFile } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const HERE = dirname( fileURLToPath( import.meta.url ) );
const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-cur-site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8982' ) }`;
const SHOTS = arg( 'shots', '/tmp/form-steps-fields-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const ONLY = arg( 'only', '' ).split( ',' ).filter( Boolean );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || '' === evidence ? '' : ` -- ${ ( 'string' === typeof evidence ? evidence : JSON.stringify( evidence ) ).slice( 0, 400 ) }` }` );
};

const run = promisify( execFile );
const seed = async ( action, spec ) => {
	const { stdout } = await run( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', 'eval-file', join( HERE, 'fixtures/form-builder-seed.php' ) ], { env: { ...process.env, FB_ACTION: action, FB_SPEC: JSON.stringify( spec ) } } );
	return JSON.parse( stdout.slice( stdout.indexOf( '{' ) ) );
};

// ---- the forms
let made = 0;
const id = () => 'c' + Math.random().toString( 16 ).slice( 2, 6 ) + ( made++ ).toString( 16 ).padStart( 2, '0' );
const w = ( type, settings = {}, elements = [] ) => ( { id: id(), elType: 'widget', widgetType: type, settings, elements } );
const f = ( type, label, settings = {}, elements = [] ) => w( `rfb-field-${ type }`, { field_label: label, ...settings }, elements );
const box = ( ...elements ) => ( { id: id(), elType: 'container', settings: { content_width: 'full' }, elements } );
const req = { field_required: 'yes' };
const steps = ( settings, ...list ) => w( 'rfb-steps', { ...settings, steps: list.map( ( [ step ], i ) => ( { _id: 's' + i, ...step } ) ) }, list.map( ( [ , ...fields ] ) => box( ...fields ) ) );
const stamp = Date.now().toString( 36 );
// One at a time: saving a form writes the site's list of forms.
let turn = Promise.resolve();
const form = ( name, ...elements ) => ( turn = turn.catch( () => {} ).then( () => makeForm( name, elements ) ) );
const makeForm = ( name, elements ) => seed( 'form', { title: `Steps fields ${ name } ${ stamp }`, slug: `steps-fields-${ name }-${ stamp }`, elements: [ box( ...elements ) ] } );

// ---- reading a page
const step = ( p ) => p.evaluate( () => Array.from( document.querySelectorAll( 'section[data-rfb-step]' ) ).findIndex( ( s ) => ! s.hidden ) + 1 );
const field = ( key ) => `.rfb-field[data-rfb-key="${ key }"]`;
const shown = ( p, key ) => p.evaluate( ( s ) => Array.from( document.querySelectorAll( `${ s } .rfb-error` ) ).filter( ( e ) => e.offsetParent && e.textContent.trim() ).map( ( e ) => e.textContent.trim() ), field( key ) );
const next = async ( p ) => {
	await p.locator( '.rfb-next' ).click();
	await p.waitForTimeout( 350 );
};
const openCalendars = ( p ) => p.evaluate( () => document.querySelectorAll( '.flatpickr-calendar.open:not(.inline)' ).length );

let browser;
const errors = [];
const visit = async ( url, options = {} ) => {
	const ctx = await browser.newContext( { viewport: { width: 1280, height: 900 }, ...options } );
	const page = await ctx.newPage();
	page.setDefaultTimeout( 8000 );
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	await page.goto( url, { timeout: 60000 } );
	await page.waitForTimeout( 400 );
	return page;
};
const phone = { viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true };

const openEditor = async ( doc ) => {
	const p = await visit( `${ BASE }/wp-login.php`, { viewport: { width: 1500, height: 1000 } } );
	await p.fill( '#user_login', 'admin' );
	await p.fill( '#user_pass', 'admin' );
	await Promise.all( [ p.waitForURL( /wp-admin/, { timeout: 60000 } ), p.click( '#wp-submit' ) ] );
	await p.goto( `${ BASE }/wp-admin/post.php?post=${ doc }&action=refraction`, { timeout: 90000 } );
	await p.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '.refraction-panel-category' ) && Object.keys( refraction.widgetsCache.heading?.controls || {} ).length, null, { timeout: 60000 } );
	const frame = p.frames().find( ( x ) => x !== p.mainFrame() && x.url().includes( 'refraction-preview' ) );
	await frame.waitForSelector( '.rfb-steps-editor.rfb-ed-ready', { timeout: 30000 } );
	return { p, frame };
};

/** A theme that styles every button must not reach any of the form's own (0.200.0). */
async function plainButtons( p, where, least ) {
	const look = () => p.evaluate( () => Array.from( document.querySelectorAll( '.rfb-front button' ) ).map( ( el ) => {
		const c = getComputedStyle( el );
		return [ el.className, c.backgroundColor, c.color, c.borderTopWidth, c.paddingLeft, c.paddingTop, c.borderTopLeftRadius ].join( ' ' );
	} ) );
	const before = await look();
	await p.addStyleTag( { content: 'button:not(:hover):not(:active):not(.x){background:#111;color:#fefefe;border:3px solid red;padding:15px 30px;border-radius:0}' } );
	await p.waitForTimeout( 400 );
	const after = await look();
	const changed = before.map( ( was, i ) => was === after[ i ] ? '' : `${ was } -> ${ after[ i ] }` ).filter( Boolean );
	check( 'theme', `${ where }: a theme's button style reaches none of the form's ${ before.length } buttons`, least <= before.length && ! changed.length, changed );
}

const parts = {
	/** Enter in a list, calendars, what the browser checks, the message under the field, autofill. */
	async checks() {
		const { url, collection } = await form( 'checks', steps( {},
			[ { step_title: 'You' }, f( 'email', 'Email', { ...req, field_key: 'email' } ), f( 'phone', 'Phone', { field_key: 'phone' } ), f( 'url', 'Website', { field_key: 'site' } ), f( 'toggle', 'I agree', { ...req, field_key: 'agree' } ) ],
			[ { step_title: 'When' }, f( 'date', 'Day', { field_key: 'day' } ), f( 'country', 'Country', { field_key: 'country' } ), f( 'address', 'Pick up', { field_key: 'pickup', address_list: 'Loch Ness, Inverness\nFort William' } ) ],
			[ { step_title: 'Files' }, f( 'file', 'Photos', { field_key: 'photos', field_description: 'Pictures of the place' } ), f( 'repeater', 'Guests', { field_key: 'guests', min_rows: 1 }, [ box( f( 'text', 'Guest', { field_key: 'guest' } ) ) ] ) ]
		) );
		const p = await visit( url );
		const auto = await p.evaluate( ( keys ) => keys.map( ( s ) => document.querySelector( s + ' input' ).autocomplete ), [ field( 'email' ), field( 'phone' ), field( 'site' ) ] );
		check( 'autofill', 'email, phone and website say what they are', 'email,tel,url' === auto.join(), auto );
		check( 'labels', 'a required switch shows the required mark', await p.evaluate( ( s ) => /\*/.test( getComputedStyle( document.querySelector( s + ' .rfb-switch-text' ), '::after' ).content ), field( 'agree' ) ) );
		check( 'labels', 'an upload shows its description', await p.evaluate( ( s ) => ( document.querySelector( s ).textContent || '' ).includes( 'Pictures of the place' ), field( 'photos' ) ) );
		check( 'labels', 'every aria-describedby points at something', 0 === await p.evaluate( () => Array.from( document.querySelectorAll( '[aria-describedby]' ) ).flatMap( ( e ) => e.getAttribute( 'aria-describedby' ).split( /\s+/ ) ).filter( ( i ) => i && ! document.getElementById( i ) ).length ) );

		await next( p );
		check( 'messages', 'an empty required field says so under itself', 1 === ( await shown( p, 'email' ) ).length, await shown( p, 'email' ) );
		check( 'messages', 'the other wrong fields of the step say so too', 1 === ( await shown( p, 'agree' ) ).length, await shown( p, 'agree' ) );
		check( 'messages', 'the field is marked for screen readers', 'true' === await p.getAttribute( `${ field( 'email' ) } input`, 'aria-invalid' ) );
		await p.screenshot( { path: join( SHOTS, 'messages.png' ) } );
		await p.fill( `${ field( 'email' ) } input`, 'a@b.co' );
		check( 'messages', 'the message goes once the answer is right', 0 === ( await shown( p, 'email' ) ).length && null === await p.getAttribute( `${ field( 'email' ) } input`, 'aria-invalid' ) );
		await next( p );
		check( 'required switch', 'Next stops on a required switch that is off', 1 === await step( p ), await step( p ) );
		await p.locator( `${ field( 'agree' ) } .rfb-switch` ).click();
		await p.fill( `${ field( 'phone' ) } input`, 'not a phone' );
		await next( p );
		check( 'phone', 'Next stops on letters in a phone number', 1 === await step( p ) && 1 === ( await shown( p, 'phone' ) ).length );
		await p.fill( `${ field( 'phone' ) } input`, '+44 1463 000000' );
		await p.fill( `${ field( 'site' ) } input`, 'example.com' );
		await next( p );
		check( 'website', '"example.com" is taken as https://example.com', 2 === await step( p ) && 'https://example.com' === await p.inputValue( `${ field( 'site' ) } input` ), await p.inputValue( `${ field( 'site' ) } input` ) );

		check( 'calendar', 'arriving at a step does not open its calendar', 0 === await openCalendars( p ) );
		check( 'focus', 'arriving at a step puts the focus in it', await p.evaluate( () => !! document.activeElement.closest( 'section[data-rfb-step]:not([hidden])' ) ) );
		await p.locator( `${ field( 'country' ) } .rfb-cp-button` ).click();
		await p.keyboard.type( 'Fran' );
		await p.keyboard.press( 'Enter' );
		await p.waitForTimeout( 350 );
		check( 'enter key', 'Enter in the country list picks and stays on the step', 2 === await step( p ) && 'FR' === await p.inputValue( `${ field( 'country' ) } select` ), await step( p ) );
		await p.locator( `${ field( 'pickup' ) } input` ).click();
		await p.keyboard.type( 'Loch' );
		await p.waitForTimeout( 500 );
		await p.keyboard.press( 'ArrowDown' );
		await p.keyboard.press( 'Enter' );
		await p.waitForTimeout( 350 );
		check( 'enter key', 'Enter on an address suggestion picks and stays', 2 === await step( p ) && /Loch Ness/.test( await p.inputValue( `${ field( 'pickup' ) } input` ) ), await step( p ) );
		await p.keyboard.press( 'Enter' );
		await p.waitForTimeout( 350 );
		check( 'enter key', 'Enter in a plain box still goes on', 3 === await step( p ), await step( p ) );

		// The repeater's minimum, then one record however often Submit is pressed.
		const send = p.locator( '.rfb-submit:visible' );
		let posts = 0;
		p.on( 'request', ( r ) => ( posts += 'POST' === r.method() && /admin-post/.test( r.url() ) ? 1 : 0 ) );
		await send.click();
		await p.waitForTimeout( 400 );
		check( 'repeater', 'too few rows are said on the page, not after sending', 0 === posts && 1 === ( await shown( p, 'guests' ) ).length, [ posts, await shown( p, 'guests' ) ] );
		await p.locator( `${ field( 'guests' ) } input` ).first().fill( 'Ann' );
		await p.route( /admin-post/, async ( r ) => {
			await new Promise( ( z ) => setTimeout( z, 1500 ) );
			await r.continue().catch( () => {} );
		} );
		await send.dispatchEvent( 'click' );
		await p.waitForTimeout( 300 );
		await send.dispatchEvent( 'click', {}, { timeout: 500 } ).catch( () => {} );
		await p.waitForURL( /rfb_done/, { timeout: 30000 } ).catch( () => {} );
		const saved = await seed( 'count', { collection } );
		check( 'sending', 'pressing Submit twice sends once', 1 === posts && 1 === saved.count, [ posts, saved.count ] );
	},

	/** Rows added by the visitor work like the first one. */
	async rows() {
		const { url } = await form( 'rows', f( 'repeater', 'People', { field_key: 'people' }, [ box( f( 'date', 'Born' ), f( 'country', 'From' ), f( 'phone', 'Mobile', { phone_format: 'national' } ), f( 'number', 'Bags', { stepper: 'yes' } ), f( 'signature', 'Sign' ), f( 'address', 'Home', { address_list: 'Loch Ness' } ) ) ] ) );
		const p = await visit( url );
		await p.locator( '[data-rfb-add]' ).click();
		await p.waitForTimeout( 400 );
		const row = p.locator( '.rfb-rep-row' ).last();
		check( 'added row', 'its date has the calendar', await row.evaluate( ( r ) => !! r.querySelector( '.flatpickr-input' ) ) );
		check( 'added row', 'adding a row does not open its calendar', 0 === await openCalendars( p ) );
		check( 'added row', 'its country has the list with flags', 1 === await row.locator( '.rfb-cp-button' ).count() );
		await row.locator( '[data-rfb-type=phone] input' ).pressSequentially( '5551234567' );
		check( 'added row', 'its phone is written in the pattern', '(555) 123-4567' === await row.locator( '[data-rfb-type=phone] input' ).inputValue() );
		// From an empty box the first press gives 0 (or the lowest), the next one more.
		await row.locator( '[data-rfb-step="1"]' ).click();
		await row.locator( '[data-rfb-step="1"]' ).click();
		check( 'added row', 'its plus button counts by one', '1' === await row.locator( '[data-rfb-type=number] input' ).inputValue(), await row.locator( '[data-rfb-type=number] input' ).inputValue() );
		const pad = row.locator( 'canvas' );
		await pad.scrollIntoViewIfNeeded();
		const at = await pad.boundingBox();
		await p.mouse.move( at.x + 30, at.y + 40 );
		await p.mouse.down();
		await p.mouse.move( at.x + 120, at.y + 80, { steps: 5 } );
		await p.mouse.up();
		check( 'added row', 'its signature pad draws', await row.evaluate( ( r ) => r.querySelector( '[data-rfb-sig-value]' ).value.startsWith( 'data:image/png' ) ) );
	},

	/** The theme's button rules do not reach the country box, minus and plus; the number keeps its room. */
	async theme() {
		const { url } = await form( 'theme', f( 'country', 'Country', { field_key: 'country' } ), f( 'number', 'People', { stepper: 'yes', field_key: 'people' } ), f( 'number', 'Bags', { stepper: 'yes', stepper_look: 'boxed', field_key: 'bags' } ), f( 'text', 'Text', { field_key: 'text' } ), f( 'toggle', 'Yes', { field_key: 'yes' } ), f( 'name', 'Name', { field_key: 'who' } ) );
		const p = await visit( url );
		await p.addStyleTag( { content: 'button:not(:hover):not(:active):not(.x), button:hover:not(.x):not(.y){background:#111;color:#fff;border:3px solid red;padding:15px 30px;border-radius:0}' } );
		const css = ( s, pseudo ) => p.evaluate( ( [ a, b ] ) => {
			const c = getComputedStyle( document.querySelector( a ), b || null );
			return { bg: c.backgroundColor, color: c.color, pad: c.paddingLeft, size: c.fontSize };
		}, [ s, pseudo ] );
		const input = await css( `${ field( 'text' ) } input` );
		const country = await css( `${ field( 'country' ) } .rfb-cp-button` );
		check( 'theme', 'the country box looks like the other boxes', country.bg === input.bg && 'rgb(255, 255, 255)' !== country.color, [ country, input ] );
		const btn = await css( `${ field( 'people' ) } .rfb-count-btn` );
		check( 'theme', 'minus and plus keep the form\'s color and size', 'rgb(17, 17, 17)' !== btn.bg && '0px' === btn.pad, btn );
		await p.locator( `${ field( 'people' ) } .rfb-count-btn` ).first().hover();
		await p.waitForTimeout( 250 );
		check( 'theme', 'also when pointed at', 'rgb(17, 17, 17)' !== ( await css( `${ field( 'people' ) } .rfb-count-btn` ) ).bg );
		check( 'theme', 'the number between them has room', 60 <= await p.evaluate( ( s ) => document.querySelector( s ).offsetWidth, `${ field( 'people' ) } input` ), await p.evaluate( ( s ) => document.querySelector( s ).offsetWidth, `${ field( 'people' ) } input` ) );
		check( 'theme', 'a switch\'s words are the size of the labels', ( await css( `${ field( 'yes' ) } .rfb-switch-text` ) ).size === ( await css( `${ field( 'text' ) } .rfb-label` ) ).size );
		const gap = await p.evaluate( ( s ) => document.querySelector( s + ' .rfb-sublabel' ).getBoundingClientRect().top - document.querySelector( s + ' input' ).getBoundingClientRect().bottom, field( 'who' ) );
		check( 'theme', '"First name" sits right under its box', gap < 12, gap );
		await p.locator( 'form' ).first().screenshot( { path: join( SHOTS, 'theme.png' ) } );
	},

	/** A step shown only for some answers: skipped by Next, Back, the progress and the server. */
	async onlywhen() {
		const rule = { step_if: 'yes', step_if_field: 'service', step_if_op: 'equals', step_if_value: 'tour' };
		const list = [
			[ { step_title: 'Service' }, f( 'radio', 'Service', { field_key: 'service', field_options: 'tour|Tour\ntaxi|Taxi' } ) ],
			[ { step_title: 'Tour', ...rule }, f( 'text', 'Which tour', { ...req, field_key: 'which' } ) ],
			[ { step_title: 'You' }, f( 'text', 'Name', { field_key: 'who' } ) ],
		];
		const { url, collection } = await form( 'onlywhen', steps( { step_counter: 'yes' }, ...list ) );
		const p = await visit( url );
		const names = () => p.evaluate( () => Array.from( document.querySelectorAll( '.rfb-progress li' ) ).map( ( li ) => li.textContent.replace( /\s+/g, '' ) ).join() );
		check( 'only when', 'the progress leaves the step out until it is needed', '1Service,2You' === await names(), await names() );
		await p.locator( 'input[value=tour]' ).check();
		check( 'only when', 'the answer brings it in', '1Service,2Tour,3You' === await names(), await names() );
		await next( p );
		check( 'only when', 'Next goes to it, counted 2/3', 2 === await step( p ) && /2\/3/.test( await p.locator( 'section[data-rfb-step]:not([hidden]) .rfb-step-count' ).innerText() ) );
		await p.locator( '.rfb-back' ).click();
		await p.locator( 'input[value=taxi]' ).check();
		await next( p );
		check( 'only when', 'another answer skips it', 3 === await step( p ), await step( p ) );
		await p.locator( '.rfb-back' ).click();
		check( 'only when', 'Back skips it too', 1 === await step( p ) );
		await next( p );
		await p.fill( `${ field( 'who' ) } input`, 'Ann' );
		await p.locator( '.rfb-submit:visible' ).click();
		await p.waitForURL( /rfb_done|rfb_e=/, { timeout: 30000 } );
		const saved = await seed( 'count', { collection } );
		check( 'only when', 'the server does not ask for the skipped step\'s required field', 1 === saved.count && ! ( saved.values || {} ).which, saved );

		for ( const layout of [ 'sidebar', 'accordion' ] ) {
			const other = await visit( ( await form( 'onlywhen-' + layout, steps( { step_layout: layout }, ...list ) ) ).url );
			const heads = () => other.locator( '.rfb-side-step:visible, .rfb-acc-step:visible' ).count();
			const before = await heads();
			await other.locator( 'input[value=tour]' ).check();
			await other.waitForTimeout( 150 );
			check( 'only when', `${ layout }: two steps, then three`, 2 === before && 3 === await heads(), [ before, await heads() ] );
			await other.locator( '.rfb-next' ).click();
			await other.waitForTimeout( 300 );
			check( 'only when', `${ layout }: Next goes to it`, 2 === await step( other ), await step( other ) );
		}
	},

	/** Keep the answers, go on by itself, title tag. */
	async keep() {
		const { url } = await form( 'keep', steps( { keep_answers: 'yes', auto_next: 'yes', step_title_tag: 'h2' },
			[ { step_title: 'Service' }, f( 'radio', 'Service', { field_key: 'service', field_options: 'Tour\nTaxi', choice_look: 'cards' } ) ],
			[ { step_title: 'Details' }, f( 'text', 'Name', { field_key: 'who' } ), f( 'date', 'Day', { field_key: 'day' } ), f( 'country', 'Country', { field_key: 'country' } ), f( 'repeater', 'Guests', { field_key: 'guests' }, [ box( f( 'text', 'Guest', { field_key: 'guest' } ) ) ] ) ],
			[ { step_title: 'Send' }, f( 'textarea', 'Notes', { field_key: 'notes' } ) ]
		) );
		const p = await visit( url );
		check( 'title tag', 'the step title is an h2', 'H2' === await p.evaluate( () => document.querySelector( '.rfb-step-title' ).tagName ) );
		await p.locator( 'input[value=Tour]' ).focus();
		await p.keyboard.press( 'ArrowDown' );
		await p.waitForTimeout( 900 );
		check( 'by itself', 'moving through the choices with the keyboard stays', 1 === await step( p ), await step( p ) );
		await p.locator( '.rfb-check' ).first().click();
		await p.waitForTimeout( 900 );
		check( 'by itself', 'picking with the pointer goes on', 2 === await step( p ), await step( p ) );
		await p.fill( `${ field( 'who' ) } input`, 'Ann' );
		await p.evaluate( ( s ) => {
			const el = document.querySelector( s );
			( el._flatpickr || document.querySelector( '.flatpickr-input' )._flatpickr ).setDate( '2027-02-03', true );
		}, `${ field( 'day' ) } input` );
		await p.selectOption( `${ field( 'country' ) } select`, 'FR', { force: true } );
		await p.locator( '[data-rfb-add]' ).click();
		await p.locator( `${ field( 'guest' ) } input` ).nth( 0 ).fill( 'Bo' );
		await p.locator( `${ field( 'guest' ) } input` ).nth( 1 ).fill( 'Cy' );
		await p.waitForTimeout( 500 );
		await p.reload();
		await p.waitForTimeout( 600 );
		const back = await p.evaluate( ( keys ) => ( {
			who: document.querySelector( keys[ 0 ] + ' input' ).value,
			day: document.querySelector( '[name="values[day]"]' ).value,
			country: document.querySelector( keys[ 1 ] + ' .rfb-cp-button' ).textContent.trim(),
			service: document.querySelector( 'input[type=radio]:checked' )?.value,
			guests: Array.from( document.querySelectorAll( keys[ 2 ] + ' input' ) ).map( ( i ) => i.value ).join(),
		} ), [ field( 'who' ), field( 'country' ), field( 'guest' ) ] );
		check( 'keep the answers', 'a reload keeps the answers, rows included', 'Ann' === back.who && '2027-02-03' === back.day && /France/.test( back.country ) && 'Tour' === back.service && 'Bo,Cy' === back.guests, back );
		check( 'keep the answers', 'and the step', 2 === await step( p ), await step( p ) );
		await next( p );
		await p.locator( '.rfb-submit:visible' ).click();
		await p.waitForURL( /rfb_done/, { timeout: 30000 } );
		await p.goto( url );
		await p.waitForTimeout( 400 );
		check( 'keep the answers', 'a sent form starts empty', '' === await p.inputValue( `${ field( 'who' ) } input` ) && 1 === await step( p ) );
	},

	/** Stars, drop area, characters, how many choices, lines. */
	async fields() {
		const { url, collection } = await form( 'fields', f( 'rating', 'Rating', { ...req, field_key: 'rate' } ), f( 'file', 'Photos', { field_key: 'photos', file_look: 'drop', file_max_files: 3, file_accept: [ 'png', 'pdf' ] } ),
			f( 'textarea', 'Notes', { field_key: 'notes', chars_min: 5, chars_max: 20, chars_count: 'yes', text_rows: 7 } ), f( 'text', 'Code', { field_key: 'code', chars_max: 4 } ), f( 'checkbox', 'Extras', { field_key: 'extras', field_options: 'A\nB\nC\nD', picks_min: 2, picks_max: 3 } ) );
		const p = await visit( url );
		check( 'stars', 'a Rating is five stars', 5 === await p.locator( `${ field( 'rate' ) } .rfb-star` ).count() );
		await p.locator( '.rfb-submit' ).click();
		await p.waitForTimeout( 300 );
		check( 'stars', 'required: says so under the stars', 1 === ( await shown( p, 'rate' ) ).length );
		await p.locator( `${ field( 'rate' ) } .rfb-star` ).nth( 3 ).click();
		await p.waitForTimeout( 300 ); // the color fades in
		check( 'stars', 'the fourth star lights four', 4 === await p.evaluate( ( s ) => {
			const on = getComputedStyle( document.querySelectorAll( s + ' .rfb-star svg' )[ 0 ] ).color;
			return Array.from( document.querySelectorAll( s + ' .rfb-star svg' ) ).filter( ( x ) => getComputedStyle( x ).color === on ).length;
		}, field( 'rate' ) ) );

		const png = ( name, kb = 1 ) => ( { name, mimeType: 'image/png', buffer: Buffer.concat( [ Buffer.from( 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64' ), Buffer.alloc( kb * 1024 ) ] ) } );
		const file = p.locator( `${ field( 'photos' ) } input[type=file]` );
		await file.setInputFiles( [ png( 'one.png' ) ] );
		await file.setInputFiles( [ png( 'two.png' ) ] );
		const names = () => p.evaluate( ( s ) => [ Array.from( document.querySelectorAll( s + ' .rfb-drop-file' ) ).map( ( li ) => li.querySelector( '.rfb-drop-name' ).textContent ).join(), document.querySelector( s + ' input' ).files.length ].join( '/' ), field( 'photos' ) );
		check( 'drop area', 'files chosen one after another add up', 'one.png,two.png/2' === await names(), await names() );
		await file.setInputFiles( [ { name: 'bad.exe', mimeType: 'application/octet-stream', buffer: Buffer.from( 'x' ) } ] );
		check( 'drop area', 'a wrong type is refused and the others stay', 'one.png,two.png/2' === await names() && 1 === ( await shown( p, 'photos' ) ).length, [ await names(), await shown( p, 'photos' ) ] );
		await p.locator( `${ field( 'photos' ) } .rfb-drop-remove` ).first().click();
		check( 'drop area', 'one can be taken out', 'two.png/1' === await names(), await names() );
		await p.evaluate( ( s ) => {
			const data = new DataTransfer();
			data.items.add( new File( [ 'x' ], 'three.pdf', { type: 'application/pdf' } ) );
			document.querySelector( s + ' .rfb-drop' ).dispatchEvent( new DragEvent( 'drop', { dataTransfer: data, bubbles: true, cancelable: true } ) );
		}, field( 'photos' ) );
		check( 'drop area', 'a dropped file is added', 'two.png,three.pdf/2' === await names(), await names() );
		await p.locator( `${ field( 'photos' ) } .rfb-drop-remove` ).last().click();

		check( 'lines', 'the long text is seven lines tall', '7' === await p.getAttribute( `${ field( 'notes' ) } textarea`, 'rows' ) );
		await p.locator( `${ field( 'notes' ) } textarea` ).pressSequentially( 'abc' );
		check( 'characters', 'the count follows', '3 / 20' === ( await p.locator( `${ field( 'notes' ) } .rfb-chars` ).innerText() ).trim(), await p.locator( `${ field( 'notes' ) } .rfb-chars` ).innerText().catch( () => 'none' ) );
		await p.locator( '.rfb-submit' ).click();
		await p.waitForTimeout( 300 );
		check( 'characters', 'too short is said', 1 === ( await shown( p, 'notes' ) ).length );
		await p.fill( `${ field( 'notes' ) } textarea`, 'long enough' );
		await p.locator( `${ field( 'code' ) } input` ).pressSequentially( 'abcdefg' );
		check( 'characters', 'typing stops at the most', 'abcd' === await p.inputValue( `${ field( 'code' ) } input` ) );
		await p.locator( `${ field( 'extras' ) } input[value=A]` ).check();
		await p.locator( '.rfb-submit' ).click();
		await p.waitForTimeout( 300 );
		check( 'how many choices', 'one of at least two is said', 1 === ( await shown( p, 'extras' ) ).length, await shown( p, 'extras' ) );
		await p.locator( `${ field( 'extras' ) } input[value=B]` ).check();
		await p.locator( `${ field( 'extras' ) } input[value=C]` ).check();
		check( 'how many choices', 'at the most, the others can not be picked', await p.locator( `${ field( 'extras' ) } input[value=D]` ).isDisabled() );
		await p.locator( `${ field( 'extras' ) } input[value=C]` ).uncheck();
		check( 'how many choices', 'letting one go frees them', await p.locator( `${ field( 'extras' ) } input[value=D]` ).isEnabled() );
		await p.locator( 'form.rfb-form-editor' ).screenshot( { path: join( SHOTS, 'fields.png' ) } );
		await p.locator( '.rfb-submit' ).click();
		await p.waitForURL( /rfb_done|rfb_e=/, { timeout: 30000 } );
		const saved = await seed( 'count', { collection } );
		check( 'fields', 'what was answered is saved', 1 === saved.count && '4' === String( saved.values.rate ) && 'two.png' === ( saved.values.photos || [] ).map( ( x ) => x.name ).join() && 'A,B' === ( saved.values.extras || [] ).join(), saved );
	},

	/** A phone: no calendar over the step, the step's top in view, nothing wider than the screen, fingers fit. */
	async phone() {
		const { url } = await form( 'phone', steps( {},
			[ { step_title: 'Your details' }, ...[ 'One', 'Two', 'Three', 'Four', 'Five', 'Six' ].map( ( n ) => f( 'text', n ) ) ],
			[ { step_title: 'When and where' }, f( 'date', 'Day' ), f( 'rating', 'Rating', { field_key: 'rate' } ), f( 'file', 'Photos', { file_look: 'drop', field_key: 'photos', file_max_files: 2 } ), f( 'number', 'People', { stepper: 'yes' } ) ],
			[ { step_title: 'Last things' }, f( 'text', 'Name' ) ]
		) );
		const p = await visit( url, phone );
		await p.locator( '.rfb-next' ).scrollIntoViewIfNeeded();
		await p.locator( '.rfb-next' ).tap();
		await p.waitForTimeout( 900 );
		check( 'phone', 'no calendar opens over the new step', 0 === await openCalendars( p ) );
		const top = await p.evaluate( () => document.querySelector( '.rfb-progress' ).getBoundingClientRect().top );
		check( 'phone', 'the progress and the step\'s title are in view after Next', top >= 0 && top < 400, top );
		check( 'phone', 'no keyboard pops up (the step has the focus, not a box)', await p.evaluate( () => ! [ 'INPUT', 'TEXTAREA', 'SELECT' ].includes( document.activeElement.tagName ) && !! document.activeElement.closest( 'section[data-rfb-step]' ) ) );
		await p.locator( `${ field( 'photos' ) } input[type=file]` ).setInputFiles( { name: 'a-very-long-file-name-from-a-camera-that-goes-on-and-on-20261222.png', mimeType: 'image/png', buffer: Buffer.from( 'x' ) } );
		check( 'phone', 'nothing is wider than the screen', 390 >= await p.evaluate( () => document.documentElement.scrollWidth ) );
		check( 'phone', 'stars and buttons fit a finger', await p.evaluate( () => Array.from( document.querySelectorAll( '.rfb-star, .rfb-drop-remove, .rfb-count-btn' ) ).every( ( e ) => e.offsetWidth >= 36 && e.offsetHeight >= 36 ) ), await p.evaluate( () => Array.from( document.querySelectorAll( '.rfb-star, .rfb-drop-remove, .rfb-count-btn' ) ).map( ( e ) => e.className + e.offsetWidth + 'x' + e.offsetHeight ) ) );
		await p.locator( 'form.rfb-form-editor' ).screenshot( { path: join( SHOTS, 'phone.png' ) } );
	},

	/** Every kind of field in one saved form: drawn in Edit Mode when the page is opened again, on the site and a phone. */
	async saved() {
		const list = [ 'text', 'address', 'textarea', 'name', 'number', 'currency', 'email', 'phone', 'url', 'country', 'date', 'time', 'datetime', 'select', 'radio', 'checkbox', 'toggle', 'rating', 'total', 'promo', 'account', 'file', 'signature' ];
		const special = { select: { field_options: 'A\nB' }, radio: { field_options: 'A\nB' }, checkbox: { field_options: 'A\nB' }, file: { file_look: 'drop' } };
		const { doc, url } = await form( 'saved', steps( {},
			[ { step_title: 'All' }, ...list.map( ( t ) => f( t, 'My ' + t, { field_key: 'my_' + t, ...( special[ t ] || {} ) } ) ), f( 'group', 'My group', {}, [ box( f( 'text', 'In group' ) ) ] ), f( 'repeater', 'My rows', {}, [ box( f( 'text', 'In rows' ) ) ] ) ],
			[ { step_title: 'End' }, f( 'text', 'Last' ) ]
		) );
		const drawn = ( root ) => root.evaluate( ( types ) => types.filter( ( t ) => {
			const el = document.querySelector( `[data-rfb-key="my_${ t }"]` );
			return ! el || el.offsetHeight < 20;
		} ), list );

		for ( const [ name, options ] of [ [ 'desktop', {} ], [ 'phone', phone ] ] ) {
			const p = await visit( url, options );
			check( 'every field', `${ name }: each one is there`, 0 === ( await drawn( p ) ).length, await drawn( p ) );
			check( 'every field', `${ name }: nothing wider than the screen`, await p.evaluate( () => document.documentElement.scrollWidth <= document.documentElement.clientWidth ) );
			await p.locator( 'form.rfb-form-editor' ).screenshot( { path: join( SHOTS, `saved-${ name }.png` ) } );

			await plainButtons( p, `${ name }, every field`, 6 );
		}

		for ( const layout of [ 'sidebar', 'accordion' ] ) {
			const other = await form( 'layout-' + layout, steps( { step_layout: layout }, [ { step_title: 'One' }, f( 'text', 'First' ) ], [ { step_title: 'Two' }, f( 'text', 'Second' ) ], [ { step_title: 'Three' }, f( 'text', 'Last' ) ] ) );
			await plainButtons( await visit( other.url ), `the ${ layout } layout`, 4 );
		}

		const { frame } = await openEditor( doc );
		await frame.waitForSelector( '[data-rfb-key="my_signature"]', { timeout: 30000 } );
		check( 'every field', 'edit mode: each one is there after opening the saved form', 0 === ( await drawn( frame ) ).length, await drawn( frame ) );
		check( 'every field', 'edit mode: none shows the empty-widget icon', 0 === await frame.locator( '.refraction-widget-empty' ).count() );
		await frame.locator( '.rfb-steps-editor' ).screenshot( { path: join( SHOTS, 'saved-edit-mode.png' ) } );
	},

	/** Edit Mode: each new setting shows as soon as it is set. */
	async editor() {
		const { doc } = await form( 'editor', steps( {},
			[ { step_title: 'First' }, f( 'rating', 'Rating', { field_key: 'rate' } ), f( 'textarea', 'Notes', { field_key: 'notes' } ), f( 'file', 'Photos', { field_key: 'photos' } ), f( 'toggle', 'I agree', { field_key: 'agree' } ) ],
			[ { step_title: 'Second' }, f( 'text', 'Name' ) ], [ { step_title: 'Third' }, f( 'text', 'Mail' ) ] ) );
		const { p, frame } = await openEditor( doc );
		await frame.waitForSelector( `${ field( 'rate' ) }`, { timeout: 30000 } );
		const set = async ( type, settings ) => {
			await p.evaluate( ( [ t, s ] ) => {
				const find = ( c ) => ( t === c.model.get( 'widgetType' ) ? c : ( c.children || [] ).map( find ).find( Boolean ) );
				return $e.run( 'document/elements/settings', { container: find( refraction.getPreviewContainer() ), settings: s, options: { external: true } } );
			}, [ type, settings ] );
			await p.waitForTimeout( 1200 );
		};
		check( 'edit mode', 'a Rating shows stars', 5 === await frame.locator( `${ field( 'rate' ) } .rfb-star` ).count() );
		await set( 'rfb-field-rating', { rating_look: 'list' } );
		check( 'edit mode', 'Look: Dropdown shows the dropdown', 1 === await frame.locator( `${ field( 'rate' ) } select` ).count() );
		await set( 'rfb-field-textarea', { chars_max: 50, chars_count: 'yes', text_rows: 8 } );
		check( 'edit mode', 'lines and the count of characters show', '8' === await frame.locator( `${ field( 'notes' ) } textarea` ).getAttribute( 'rows' ) && /0 \/ 50/.test( await frame.locator( `${ field( 'notes' ) } .rfb-chars` ).innerText().catch( () => '' ) ) );
		await set( 'rfb-field-file', { file_look: 'drop' } );
		check( 'edit mode', 'the drop area shows', 1 === await frame.locator( `${ field( 'photos' ) } .rfb-drop` ).count() );
		await set( 'rfb-field-toggle', { field_required: 'yes' } );
		check( 'edit mode', 'the switch shows the required mark', await frame.evaluate( ( s ) => /\*/.test( getComputedStyle( document.querySelector( s + ' .rfb-switch-text' ), '::after' ).content ), field( 'agree' ) ) );
		await set( 'rfb-steps', { step_title_tag: 'h2', step_desc_color: '#ff0000' } );
		check( 'edit mode', 'the title tag changes', 'H2' === await frame.evaluate( () => document.querySelector( '.rfb-steps-editor .rfb-step-title' ).tagName ) );
		await p.evaluate( () => {
			const find = ( c ) => ( 'rfb-steps' === c.model.get( 'widgetType' ) ? c : ( c.children || [] ).map( find ).find( Boolean ) );
			const item = find( refraction.getPreviewContainer() ).repeaters.steps.children[ 1 ];
			return $e.run( 'document/elements/settings', { container: item, settings: { step_title: 'Second <img src=x onerror="window.top.__bad=1">', step_if: 'yes', step_if_field: 'service', step_if_op: 'equals', step_if_value: 'tour' }, options: { external: true } } );
		} );
		await p.waitForTimeout( 1200 );
		await frame.evaluate( () => document.querySelectorAll( '.rfb-steps-editor .rfb-progress li' )[ 1 ].click() );
		await p.waitForTimeout( 400 );
		check( 'edit mode', 'a step with a rule says when it shows, and stays editable', /service.*tour/i.test( await frame.locator( '.rfb-step-slot:not(.rfb-ed-hidden) .rfb-step-if-note' ).innerText().catch( () => '' ) ) && 1 === await frame.locator( '.rfb-step-slot:not(.rfb-ed-hidden) .rfb-field' ).count() );
		check( 'edit mode', 'a step title is words, not code', ! await p.evaluate( () => window.__bad ) && 0 === await frame.locator( '.rfb-steps-editor .rfb-step-title img' ).count() );
		await frame.locator( '.rfb-steps-editor' ).screenshot( { path: join( SHOTS, 'edit-mode.png' ) } );
	},
};

if ( ! existsSync( join( SITE, 'wordpress/wp-config.php' ) ) ) {
	throw new Error( `no WordPress at ${ SITE }; run scripts/setup-menu-test-site.sh` );
}

mkdirSync( SHOTS, { recursive: true } );
browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );

const names = Object.keys( parts ).filter( ( n ) => ! ONLY.length || ONLY.includes( n ) );

// Three at a time: the test server has four workers.
const queue = names.slice();
await Promise.all( [ 0, 1, 2 ].map( async () => {
	while ( queue.length ) {
		const name = queue.shift();

		try {
			await parts[ name ]();
		} catch ( e ) {
			check( name, 'the part ran to its end', false, e.message );
		}
	}
} ) );
check( 'page', 'no script errors', ! errors.length, errors );
await browser.close();
console.log( failures ? `\n${ failures } failed` : '\nAll passed' );
process.exit( failures ? 1 : 0 );

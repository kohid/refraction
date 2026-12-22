#!/usr/bin/env node
/**
 * The other layouts of Number, Dropdown, Time, Date and Country (0.201.0; SQLite test site, Chromium): Show as buttons,
 * slider, list with a search box, dropdown of times, row of days, day / month / year; the label beside the box; the
 * box's width and side; the calendar's months and first weekday. Answers by mouse, keys and touch, totals, required
 * messages, what the server saves, a theme's button style, phones, and every setting in Edit Mode.
 *
 * Usage: node scripts/check-form-layouts.mjs [--site /tmp/rf-cur-site] [--port 8982] [--shots DIR] [--only a,b]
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
const SHOTS = arg( 'shots', '/tmp/form-layouts-shots' );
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
const stamp = Date.now().toString( 36 );
// One at a time: saving a form writes the site's list of forms.
let turn = Promise.resolve();
const form = ( name, ...elements ) => ( turn = turn.catch( () => {} ).then( () => makeForm( name, elements ) ) );
const makeForm = ( name, elements ) => seed( 'form', { title: `Layouts ${ name } ${ stamp }`, slug: `layouts-${ name }-${ stamp }`, elements: [ box( ...elements ) ] } );

// ---- reading a page
const field = ( key ) => `.rfb-field[data-rfb-key="${ key }"]`;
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
	await frame.waitForSelector( '[data-rfb-type=number] input', { timeout: 30000 } );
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

const iso = ( days ) => {
	const d = new Date( Date.now() + ( days * 864e5 ) );
	return `${ d.getFullYear() }-${ String( d.getMonth() + 1 ).padStart( 2, '0' ) }-${ String( d.getDate() ).padStart( 2, '0' ) }`;
};
const value = ( p, key ) => p.evaluate( ( s ) => document.querySelector( `${ s } [name]` ).value, field( key ) );
const boxes = ( p, key, sel ) => p.evaluate( ( s ) => Array.from( document.querySelectorAll( s ) ).map( ( e ) => {
	const r = e.getBoundingClientRect();
	return { x: Math.round( r.x ), y: Math.round( r.y ), w: Math.round( r.width ), h: Math.round( r.height ) };
} ), `${ field( key ) } ${ sel }` );
const press = ( p, key, text ) => p.locator( `${ field( key ) } .rfb-pick-btn` ).filter( { hasText: new RegExp( `^${ text }` ) } ).first().click();
const wide = ( p ) => p.evaluate( () => document.documentElement.scrollWidth - document.documentElement.clientWidth );
const looks = () => [
	f( 'number', 'Guests', { field_look: 'buttons', field_max: 8, unit_price: 25, ...req } ),
	f( 'number', 'Budget', { field_look: 'slider', field_min: 100, field_max: 1000, number_jump: 50, default_value: '300', affix_text: 'GBP', slide_ends: 'yes' } ),
	f( 'number', 'Bags', { stepper: 'yes', stepper_look: 'arrows', number_jump: 5, field_min: 0 } ),
	f( 'number', 'Dogs', { stepper: 'yes', stepper_look: 'right' } ),
	f( 'select', 'Tour', { field_look: 'buttons', field_options: 'ness|Loch Ness|40\nskye|Isle of Skye|90\nglen|Glencoe' } ),
	f( 'select', 'Pickup', { field_look: 'search', field_options: 'Airport\nCity centre\nRail station\nHarbour' } ),
	f( 'time', 'Start', { field_look: 'buttons', time_min: '09:00', time_max: '18:00', time_step: 60, clock12: 'yes', group_times: 'yes' } ),
	f( 'time', 'Finish', { field_look: 'list', time_min: '10:00', time_max: '12:00' } ),
	f( 'date', 'Day', { field_look: 'strip', strip_days: 20, closed_days: [ String( new Date( iso( 2 ) + 'T12:00:00' ).getDay() ) ], no_past: 'yes' } ),
	f( 'date', 'Born', { field_look: 'parts', year_from: 1950, year_to: 2010 } ),
	f( 'country', 'Home', { field_look: 'buttons', country_only: [ 'GB', 'IE', 'FR' ] } ),
	f( 'country', 'Passport', { country_first: [ 'US', 'GB' ] } ),
	w( 'rfb-field-total', { field_label: 'Total', field_key: 'total' } ),
];

const parts = {
	/** Every layout answered with the mouse and the keys, then sent. */
	async answers() {
		const { url, collection } = await form( 'answers', ...looks(), w( 'rfb-submit' ) );
		const p = await visit( url );

		await p.locator( '.rfb-front button[type=submit]' ).click();
		await p.waitForTimeout( 300 );
		check( 'answers', 'a required row of buttons says so under itself and takes the focus', await p.evaluate( ( s ) => document.querySelector( s ).classList.contains( 'has-error' ) && !! document.activeElement.closest( s ), field( 'guests' ) ) );
		await press( p, 'guests', '3' );
		check( 'answers', 'a number button answers and its message goes', '3' === await value( p, 'guests' ) && ! await p.locator( `${ field( 'guests' ) } .rfb-error` ).count() );
		check( 'answers', 'buttons go from the lowest to the highest', 8 === await p.locator( `${ field( 'guests' ) } .rfb-pick-btn` ).count() );
		check( 'answers', 'the number is counted in the total (3 × 25)', /75/.test( await p.locator( '.rfb-total-amount' ).innerText() ), await p.locator( '.rfb-total-amount' ).innerText() );
		await p.keyboard.press( 'ArrowRight' );
		check( 'answers', 'the arrow keys go to the next button', '4' === await value( p, 'guests' ) && '4' === await p.evaluate( () => document.activeElement.textContent ) );

		const at = await p.evaluate( ( s ) => document.querySelector( s + ' .rfb-slide' ).style.getPropertyValue( '--rfb-at' ), field( 'budget' ) );
		await p.locator( `${ field( 'budget' ) } input` ).focus();
		await p.keyboard.press( 'ArrowRight' );
		check( 'answers', 'the slider starts at its default, jumps by 50 and shows the number and its words', /^22\.22/.test( at ) && '350' === await value( p, 'budget' ) && /350\s*GBP/.test( await p.locator( `${ field( 'budget' ) } output` ).innerText() ) );
		await p.locator( `${ field( 'bags' ) } .rfb-count-btn` ).last().click();
		await p.locator( `${ field( 'bags' ) } .rfb-count-btn` ).last().click();
		check( 'answers', 'the small arrows jump by 5 from the lowest', '5' === await value( p, 'bags' ), await value( p, 'bags' ) );

		await press( p, 'tour', 'Isle of Skye' );
		check( 'answers', 'a choice button answers with its saved value and shows its state', 'skye' === await value( p, 'tour' ) && 1 === await p.locator( `${ field( 'tour' ) } [aria-checked=true]` ).count() );
		await press( p, 'tour', 'Isle of Skye' );
		check( 'answers', 'pressing it again lets it go', '' === await value( p, 'tour' ) );
		await press( p, 'tour', 'Loch Ness' );

		await p.locator( `${ field( 'pickup' ) } .rfb-cp-button` ).click();
		await p.keyboard.type( 'rail' );
		check( 'answers', 'the search box finds a choice', 1 === await p.locator( `${ field( 'pickup' ) } .rfb-cp-option:visible` ).count() );
		await p.keyboard.press( 'Enter' );
		check( 'answers', 'Enter takes it', 'Rail station' === await p.locator( `${ field( 'pickup' ) } .rfb-cp-text` ).innerText() && 'Rail station' === await value( p, 'pickup' ) );

		const groups = await p.locator( `${ field( 'start' ) } .rfb-pick-group` ).allInnerTexts();
		await press( p, 'start', '2:00 pm' );
		check( 'answers', 'times under Morning, Afternoon and Evening, with the 12-hour clock', 'Morning,Afternoon,Evening' === groups.join() && '14:00' === await value( p, 'start' ), groups );
		await p.selectOption( `${ field( 'finish' ) } select`, '11:30' );

		const days = p.locator( `${ field( 'day' ) } .rfb-pick-btn` );
		check( 'answers', 'a row of 20 days from today, the closed weekday greyed out', 20 === await days.count() && iso( 0 ) === await days.first().getAttribute( 'data-value' ) && await days.nth( 2 ).isDisabled() && ! await days.nth( 1 ).isDisabled() );
		const arrow = p.locator( `${ field( 'day' ) } .is-on` );
		const row = `${ field( 'day' ) } .rfb-pick-list`;
		check( 'answers', 'only the arrow with more days shows', await arrow.isVisible() && ! await p.locator( `${ field( 'day' ) } .is-back` ).isVisible() );
		await arrow.click();
		await p.waitForFunction( ( s ) => document.querySelector( s ).scrollLeft > 100, row );
		check( 'answers', 'the arrow goes on to later days', await p.locator( `${ field( 'day' ) } .is-back` ).isVisible() );
		await days.nth( 1 ).click();
		check( 'answers', 'a day answers', iso( 1 ) === await value( p, 'day' ) );

		const part = ( name ) => p.locator( `${ field( 'born' ) } .rfb-part-${ name }` );
		await part( 'd' ).selectOption( '31' );
		await p.locator( '.rfb-front button[type=submit]' ).click();
		await p.waitForTimeout( 200 );
		check( 'answers', 'a date with only the day is not lost without a word', /day.*month.*year/i.test( await p.locator( `${ field( 'born' ) } .rfb-error` ).innerText().catch( () => '' ) ) );
		await part( 'm' ).selectOption( '02' );
		check( 'answers', '31 February turns into the last day of the month', '29' === await part( 'd' ).inputValue(), await part( 'd' ).inputValue() );
		await part( 'y' ).selectOption( '1987' );
		check( 'answers', 'the three lists make one date, and the message goes', '1987-02-28' === await value( p, 'born' ) && ! await p.locator( `${ field( 'born' ) } .rfb-error` ).count(), await value( p, 'born' ) );

		await press( p, 'home', 'Ireland' );
		check( 'answers', 'only the countries set, each with its flag', 3 === await p.locator( `${ field( 'home' ) } .rfb-pick-btn img` ).count() && 'IE' === await value( p, 'home' ) );
		await p.locator( `${ field( 'passport' ) } .rfb-cp-button` ).click();
		const first = await p.locator( `${ field( 'passport' ) } .rfb-cp-option` ).evaluateAll( ( all ) => all.slice( 0, 3 ).map( ( li ) => li.dataset.value ) );
		check( 'answers', 'the countries to show first are first', 'US,GB,AF' === first.join(), first );
		await p.keyboard.press( 'Escape' );
		await p.locator( '.rfb-front' ).first().screenshot( { path: join( SHOTS, 'desktop.png' ) } );

		await Promise.all( [ p.waitForLoadState( 'load' ), p.locator( '.rfb-front button[type=submit]' ).click() ] );
		await p.waitForTimeout( 1500 );
		const { values } = await seed( 'count', { collection } );
		const want = { guests: '4', budget: '350', bags: '5', tour: 'ness', pickup: 'Rail station', start: '14:00', finish: '11:30', day: iso( 1 ), born: '1987-02-28', home: 'IE' };
		check( 'answers', 'every answer is saved', !! values && Object.entries( want ).every( ( [ k, v ] ) => String( values[ k ] ) === v ), values );
	},

	/** On a phone: nothing wider than the screen, big enough to tap, the row swiped, the label above. */
	async phone() {
		const { url } = await form( 'phone', ...looks(), f( 'number', 'Side', { label_place: 'left' } ), f( 'number', 'Beside', { label_place: 'top', label_place_mobile: 'left' } ), f( 'date', 'Wide', { inline: 'yes', cal_months: '3', cal_full: 'full' } ) );
		const p = await visit( url, phone );

		check( 'phone', 'nothing is wider than the screen', await wide( p ) <= 0, await wide( p ) );
		const small = await p.evaluate( () => Array.from( document.querySelectorAll( '.rfb-pick-btn, .rfb-slide-input' ) ).filter( ( b ) => b.getBoundingClientRect().height < 40 || b.getBoundingClientRect().width < 40 ).length );
		check( 'phone', 'every button is big enough for a finger', 0 === small, small );
		await p.locator( `${ field( 'guests' ) } .rfb-pick-btn` ).nth( 4 ).tap();
		check( 'phone', 'a tap answers', '5' === await value( p, 'guests' ) );
		check( 'phone', 'the days are swiped: more than fit, no arrows', await p.evaluate( ( s ) => {
			const list = document.querySelector( s + ' .rfb-pick-list' );
			return list.scrollWidth > list.clientWidth + 200 && ! Array.from( document.querySelectorAll( s + ' .rfb-pick-arrow' ) ).some( ( a ) => a.offsetParent );
		}, field( 'day' ) ) );
		const [ label ] = await boxes( p, 'side', '> .rfb-label' );
		const [ box ] = await boxes( p, 'side', '.rfb-input' );
		check( 'phone', 'a label at the left goes above the box', label.y + label.h <= box.y && Math.abs( label.x - box.x ) < 3, [ label, box ] );
		check( 'phone', 'unless the phone has its own choice', ( await boxes( p, 'beside', '> .rfb-label' ) )[ 0 ].x + 60 < ( await boxes( p, 'beside', '.rfb-input' ) )[ 0 ].x );
		check( 'phone', 'three months become one', 1 === await p.locator( `${ field( 'wide' ) } .dayContainer` ).count() );
		await p.locator( '.rfb-front' ).first().screenshot( { path: join( SHOTS, 'phone.png' ) } );
	},

	/** Where the label and the box sit, the calendar's layout, and a theme that styles every button. */
	async places() {
		const narrow = { size: 200, unit: 'px' };
		const { url } = await form( 'places',
			f( 'number', 'Plain' ),
			f( 'number', 'Left', { label_place: 'left', label_width: { size: 30, unit: '%' }, label_gap: { size: 40, unit: 'px' }, field_help: 'Some help', field_description: 'Some words' } ),
			f( 'number', 'Top', { label_place: 'top' } ),
			f( 'select', 'Right', { label_place: 'right' } ),
			f( 'country', 'Middle', { box_width: narrow, box_side: 'center', box_text: 'center' } ),
			f( 'time', 'End', { box_width: narrow, box_side: 'right' } ),
			f( 'number', 'Grid', { field_look: 'buttons', pick_columns: '5', pick_gap: { size: 4, unit: 'px' } } ),
			f( 'number', 'Under', { field_look: 'slider', slide_value: 'bottom', slide_ends: 'yes' } ),
			f( 'date', 'Months', { inline: 'yes', cal_months: '2', cal_monday: 'yes' } ),
			f( 'date', 'Full', { inline: 'yes', cal_full: 'full' } ),
			f( 'time', 'Clock', { clock12: 'yes', default_value: '18:30' } ),
			f( 'number', 'Hidden', { label_place: 'left', cond_enabled: 'yes', cond_action: 'show', cond_match: 'all', cond_rules: [ { _id: 'r1', field: 'plain', operator: 'equals', value: '77', rule_field: 'plain' } ] } ),
			...looks() );
		const p = await visit( url );
		const one = async ( key, sel ) => ( await boxes( p, key, sel ) )[ 0 ];
		const plain = await one( 'plain', '.rfb-input' );
		const label = await one( 'left', '> .rfb-label' );
		const box = await one( 'left', '.rfb-input' );
		const help = await one( 'left', '.rfb-help' );
		check( 'places', 'without settings the box is as wide as the field, under its label', plain.w === ( await one( 'plain', '' ) ).w && ( await one( 'plain', '> .rfb-label' ) ).y < plain.y );
		check( 'places', 'label at the left: 30% wide, 40px from the box, description and help under the box', Math.abs( label.w - ( plain.w * 0.3 ) ) < 3 && Math.abs( box.x - label.x - label.w - 40 ) < 3 && Math.abs( help.x - box.x ) < 3 && help.y > box.y && label.y < box.y + box.h, { label, box, help } );
		check( 'places', 'label at the right', ( await one( 'right', '> .rfb-label' ) ).x > ( await one( 'right', '.rfb-input' ) ).x + 100 );
		const mid = await one( 'middle', '.rfb-cp-button' );
		const end = await one( 'end', '.rfb-lay' );
		check( 'places', 'a 200px box in the center and at the right', 200 === mid.w && Math.abs( ( mid.x + 100 ) - ( plain.x + ( plain.w / 2 ) ) ) < 3 && 200 === end.w && Math.abs( ( end.x + 200 ) - ( plain.x + plain.w ) ) < 3, { mid, end } );
		check( 'places', 'the text in the country box is centered', 'center' === await p.evaluate( ( s ) => getComputedStyle( document.querySelector( s + ' .rfb-cp-text' ) ).textAlign, field( 'middle' ) ) );
		const grid = await boxes( p, 'grid', '.rfb-pick-btn' );
		check( 'places', 'five buttons in a row, 4px apart', 2 === new Set( grid.map( ( b ) => b.y ) ).size && Math.abs( grid[ 1 ].x - grid[ 0 ].x - grid[ 0 ].w - 4 ) <= 1, grid.slice( 0, 6 ) );
		check( 'places', 'the slider\'s number below it', ( await one( 'under', 'output' ) ).y > ( await one( 'under', '.rfb-slide-ends' ) ).y );
		check( 'places', 'two months, weeks from Monday', 2 === await p.locator( `${ field( 'months' ) } .dayContainer` ).count() && ( await one( 'months', '.flatpickr-calendar' ) ).w <= plain.w && /^Mon/.test( ( await p.locator( `${ field( 'months' ) } .flatpickr-weekday` ).first().innerText() ).trim() ) );
		check( 'places', 'the calendar as wide as the field', Math.abs( ( await one( 'full', '.flatpickr-calendar' ) ).w - plain.w ) < 3, await one( 'full', '.flatpickr-calendar' ) );
		check( 'places', 'the clock box shows 6:30 PM and keeps 18:30', /^0?6:30 PM$/.test( await p.locator( `${ field( 'clock' ) } .rfb-input:visible` ).inputValue() ) && '18:30' === await value( p, 'clock' ) );
		check( 'places', 'nothing is wider than the page', await wide( p ) <= 0 );
		await p.locator( '.rfb-front' ).first().screenshot( { path: join( SHOTS, 'places.png' ) } );
		check( 'places', 'a field hidden by its rule stays hidden with its label at the side', ! await p.locator( field( 'hidden' ) ).isVisible() );
		await plainButtons( p, 'every layout', 60 );

		// A form with all its labels at the left: one field above, one at the right, the others follow the form.
		await p.evaluate( () => document.querySelector( '.rfb-front' ).classList.add( 'rfb-label-left' ) );
		const at = async ( key ) => [ await one( key, '> .rfb-label' ), await one( key, '.rfb-input' ) ];
		const [ topLabel, topBox ] = await at( 'top' );
		const [ rightLabel, rightBox ] = await at( 'right' );
		const [ plainLabel, plainBox ] = await at( 'plain' );
		check( 'places', 'a field\'s own position wins over the form\'s', topLabel.y + topLabel.h <= topBox.y && topLabel.x === topBox.x && rightLabel.x > rightBox.x + 100 && plainLabel.x + 100 < plainBox.x, { topLabel, topBox, rightLabel, rightBox, plainLabel, plainBox } );
	},

	/** A saved form with every layout, opened again in Edit Mode. */
	async saved() {
		const { doc } = await form( 'saved', ...looks() );
		const { p, frame } = await openEditor( doc );
		await frame.waitForSelector( `${ field( 'home' ) } .rfb-pick-btn`, { timeout: 15000 } );
		const got = await frame.evaluate( () => Object.fromEntries( [ '.rfb-pick-btn', '.rfb-slide-input', '.rfb-count--arrows', '.rfb-count--right', '[data-rfb-search] .rfb-cp-button', '.rfb-pick-day', '.rfb-pick-parts select', '.refraction-widget-empty' ].map( ( s ) => [ s, Array.from( document.querySelectorAll( s ) ).filter( ( e ) => e.getBoundingClientRect().height > 0 ).length ] ) ) );
		check( 'saved', 'a saved form shows every layout in Edit Mode, once', // 8 numbers, 3 tours, 10 times, 20 days, 3 countries.
			'44,1,1,1,1,20,3,0' === Object.values( got ).join(), got );
		await p.screenshot( { path: join( SHOTS, 'saved-edit-mode.png' ) } );
	},

	/** Edit Mode shows each setting as soon as it is chosen. */
	async editor() {
		const { doc } = await form( 'editor', f( 'number', 'Num' ), f( 'select', 'Sel' ), f( 'time', 'Tim' ), f( 'date', 'Dat' ), f( 'country', 'Cou' ) );
		const { p, frame } = await openEditor( doc );
		const set = async ( type, settings, sel ) => {
			await p.evaluate( ( [ t, s ] ) => {
				const find = ( c ) => ( t === c.model.get( 'widgetType' ) ? c : ( c.children || [] ).map( find ).find( Boolean ) );
				return $e.run( 'document/elements/settings', { container: find( refraction.getPreviewContainer() ), settings: s, options: { external: true } } );
			}, [ `rfb-field-${ type }`, settings ] );
			await frame.waitForSelector( `.refraction-widget-rfb-field-${ type } ${ sel }`, { timeout: 8000 } ).catch( () => {} );
		};
		const count = ( type, sel ) => frame.locator( `.refraction-widget-rfb-field-${ type } ${ sel }` ).count();

		for ( const [ type, settings, sel, least, name ] of [
			[ 'number', { field_look: 'buttons' }, '.rfb-pick-btn', 10, 'a Number as buttons' ],
			[ 'number', { field_look: 'slider' }, '.rfb-slide-input', 1, 'a Number as a slider' ],
			[ 'number', { field_look: '', stepper: 'yes', stepper_look: 'arrows' }, '.rfb-count--arrows', 1, 'small arrows' ],
			[ 'select', { field_look: 'buttons' }, '.rfb-pick-btn', 3, 'a Dropdown as buttons' ],
			[ 'select', { field_look: 'search' }, '.rfb-cp-button', 1, 'a Dropdown with a search box' ],
			[ 'time', { field_look: 'list' }, 'select option:not([value=""])', 48, 'a Time as a dropdown' ],
			[ 'time', { field_look: 'buttons', group_times: 'yes' }, '.rfb-pick-group', 3, 'times as buttons in three groups' ],
			[ 'date', { field_look: 'strip' }, '.rfb-pick-day', 14, 'a row of days' ],
			[ 'date', { field_look: 'parts' }, '.rfb-pick-parts select', 3, 'day, month and year' ],
			[ 'date', { field_look: '', inline: 'yes', cal_months: '2' }, '.flatpickr-calendar.multiMonth', 1, 'two months on the page' ],
			[ 'country', { field_look: 'buttons', country_only: [ 'GB', 'IE' ] }, '.rfb-pick-btn img', 2, 'countries as buttons' ],
		] ) {
			await set( type, settings, sel );
			check( 'edit mode', name, least === await count( type, sel ), await count( type, sel ) );
		}

		await set( 'select', { label_place: 'left', box_width: { size: 150, unit: 'px' }, box_side: 'right' }, '.rfb-lay' );
		await p.waitForTimeout( 600 );
		const [ lay, label, whole ] = await frame.evaluate( () => [ '.rfb-lay', '.rfb-label', '.rfb-field' ].map( ( s ) => {
			const r = document.querySelector( '.refraction-widget-rfb-field-select ' + s ).getBoundingClientRect();
			return { left: Math.round( r.left ), right: Math.round( r.right ), top: Math.round( r.top ), width: Math.round( r.width ) };
		} ) );
		check( 'edit mode', 'the label and the box move at once', 150 === lay.width && label.right <= lay.left && label.top < lay.top + 20 && Math.abs( lay.right - whole.right ) < 2, { lay, label, whole } );
		await set( 'country', { pick_bg_on: '#123456', pick_color: '#aa0000' }, '.rfb-pick-btn' );
		await frame.locator( '.refraction-widget-rfb-field-country .rfb-pick-btn' ).first().click();
		await p.waitForTimeout( 400 );
		check( 'edit mode', 'button colors, and the chosen one', await frame.evaluate( () => {
			const [ a, b ] = document.querySelectorAll( '.refraction-widget-rfb-field-country .rfb-pick-btn' );
			return 'rgb(18, 52, 86)' === getComputedStyle( a ).backgroundColor && 'rgb(170, 0, 0)' === getComputedStyle( b ).color;
		} ) );
		// The panel: Layout is a section of the Content tab, with Show as in it.
		await p.evaluate( () => {
			const find = ( c ) => ( 'rfb-field-number' === c.model.get( 'widgetType' ) ? c : ( c.children || [] ).map( find ).find( Boolean ) );
			$e.run( 'document/elements/select', { container: find( refraction.getPreviewContainer() ) } );
		} );
		await p.waitForSelector( '.refraction-control-section_layout' );
		await p.locator( '.refraction-control-section_layout' ).click();
		await p.waitForTimeout( 300 );
		check( 'edit mode', 'the panel has Layout with Show as, Position and Widest', 1 === await p.locator( '.refraction-control-field_look:visible' ).count() && 1 <= await p.locator( '.refraction-control-label_place:visible, .refraction-control-label_place_mobile:visible' ).count() && 1 <= await p.locator( '.refraction-control-box_width:visible' ).count() );
		await p.screenshot( { path: join( SHOTS, 'edit-mode.png' ) } );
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

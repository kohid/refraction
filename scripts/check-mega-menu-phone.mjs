#!/usr/bin/env node
/**
 * Mega Menu on a phone and a tablet (0.217.0): whatever the dropdown's Width and Align To Item, the open dropdown is as
 * wide as the menu's list, nothing is wider than the screen, and the theme does not paint the menu's buttons.
 * Beside a logo (0.218.0) the stacked list opens under the bar, as wide as the screen; the cross has its own color. Usage: node scripts/check-mega-menu-phone.mjs --site DIR --port N
 */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const { chromium } = createRequire( import.meta.url )( 'playwright' );
const arg = ( name, or ) => ( process.argv.includes( `--${ name }` ) ? process.argv[ process.argv.indexOf( `--${ name }` ) + 1 ] : or );
const php = ( code ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', '/tmp/rsite-dl/wpcli.phar', `--path=${ join( arg( 'site' ), 'wordpress' ) }`, '--allow-root', 'eval', code ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ).trim();
let failures = 0;
const check = ( name, pass, evidence ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass ? '' : ` -- ${ JSON.stringify( evidence ) }` }` );
};
let n = 0;
const uid = () => `mmp${ ( ++n ).toString( 16 ).padStart( 4, '0' ) }`;
const menu = ( id, dropdown_width, dropdown_position, mobile_layout ) => ( { id, elType: 'widget', widgetType: 'refraction-mega-menu', settings: { items: [ { _id: `${ id }a`, item_title: 'More', item_type: 'dropdown' }, { _id: `${ id }b`, item_title: 'Home', item_type: 'link', item_link: { url: '#' } } ], trigger: 'click', breakpoint: 'tablet', mobile_layout, dropdown_width, dropdown_position, dropdown_custom_width: { unit: 'px', size: 660, sizes: [] } },
	elements: [ 'More words', 'Home' ].map( ( title ) => ( { id: uid(), elType: 'container', isInner: true, settings: {}, elements: [ { id: uid(), elType: 'widget', widgetType: 'heading', settings: { title: `${ title } in the menu, long enough for two lines on a phone` }, elements: [] } ] } ) ) } );
const cases = [];
for ( const layout of [ 'accordion', 'offcanvas' ] ) {
	for ( const [ width, position ] of [ [ 'container', 'start' ], [ 'full', 'start' ], [ 'custom', 'start' ], [ 'custom', 'center' ], [ 'custom', 'end' ] ] ) {
		cases.push( { id: `mm${ cases.length }`.padEnd( 7, '0' ), layout, width, position } );
	}
}
const data = cases.map( ( c ) => ( { id: uid(), elType: 'container', settings: {}, elements: [ menu( c.id, c.width, c.position, c.layout ) ] } ) );
// A header bar: a logo and the menu in one row.
const bar = menu( 'mmbar00', 'full', 'start', 'accordion' );
data.push( { id: 'mmbarc0', elType: 'container', settings: { flex_direction: 'row', flex_direction_tablet: 'row', flex_direction_mobile: 'row', flex_wrap: 'nowrap', flex_justify_content: 'space-between', flex_align_items: 'center' }, elements: [ { id: 'mmlogo0', elType: 'widget', widgetType: 'heading', settings: { title: 'Fern', _element_width: 'auto' }, elements: [] }, { ...bar, settings: { ...bar.settings, _element_width: 'auto' } } ] } );
data[ 5 ].elements[ 0 ].settings.close_color = '#FF0000';
const id = php( `$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Mega menu phone' ] ); update_post_meta( $id, '_refraction_edit_mode', 'builder' ); update_post_meta( $id, '_refraction_template_type', 'wp-page' ); update_post_meta( $id, '_wp_page_template', 'refraction_canvas' ); update_post_meta( $id, '_refraction_data', wp_slash( base64_decode( '${ Buffer.from( JSON.stringify( data ) ).toString( 'base64' ) }' ) ) ); echo $id;` );
const browser = await chromium.launch( existsSync( '/opt/pw-browsers/chromium' ) ? { executablePath: '/opt/pw-browsers/chromium' } : {} );
try {
	for ( const width of [ 390, 820, 1280 ] ) {
		const p = await browser.newPage( { viewport: { width, height: 900 } } );
		p.setDefaultTimeout( 15000 );
		await p.goto( `http://127.0.0.1:${ arg( 'port', '8777' ) }/?page_id=${ id }`, { waitUntil: 'networkidle' } );
		// A theme's button colors (Twenty Twenty-One) must not paint the menu's own buttons.
		const painted = await p.evaluate( () => [ ...document.querySelectorAll( '.refraction-mm__trigger, .refraction-mm__toggle, .refraction-mm__close' ) ].map( ( b ) => getComputedStyle( b ).backgroundColor ).filter( ( bg ) => 'rgba(0, 0, 0, 0)' !== bg ) );
		check( `${ width }: the theme does not paint the menu's buttons`, ! painted.length, painted );
		const colors = await p.evaluate( ( red ) => [ ...document.querySelectorAll( '.refraction-mm__toggle, .refraction-mm__close' ) ].filter( ( b ) => ! b.closest( `[data-id="${ red }"]` ) && getComputedStyle( b ).color !== getComputedStyle( b.parentElement ).color ).length, cases[ 5 ].id );
		const cross = await p.locator( `[data-id="${ cases[ 5 ].id }"] .refraction-mm__close` ).evaluate( ( b ) => getComputedStyle( b ).color );
		check( `${ width }: Close button color colors the cross`, 'rgb(255, 0, 0)' === cross, cross );
		check( `${ width }: Menu and the cross have the menu's text color, not the theme's button color`, ! colors, colors );
		if ( width < 1025 ) {
			const m = p.locator( '[data-id="mmbar00"]' );
			const logo = () => p.locator( '[data-id="mmlogo0"]' ).evaluate( ( e ) => Math.round( e.getBoundingClientRect().top + scrollY ) );
			const before = await logo();
			await m.locator( '.refraction-mm__toggle' ).click();
			await m.locator( '.refraction-mm__trigger' ).click();
			await p.waitForTimeout( 300 );
			const at = await m.evaluate( ( el ) => {
				const [ list, button, panel ] = [ '.refraction-mm__list', '.refraction-mm__toggle', '.refraction-mm__panel.is-open' ].map( ( s ) => el.querySelector( s )?.getBoundingClientRect() );
				return { left: Math.round( list.left ), width: Math.round( list.width ), under: list.top >= button.bottom - 1, panel: Math.round( panel?.width || 0 ), page: document.documentElement.scrollWidth };
			} );
			check( `${ width }: beside a logo the list opens under the bar, as wide as the screen`, Math.abs( at.left ) < 2 && Math.abs( at.width - width ) < 2 && at.under && Math.abs( at.panel - width ) < 2 && at.page <= width, at );
			const after = await logo();
			check( `${ width }: the logo stays where it is`, before === after, [ before, after ] );
			await m.locator( '.refraction-mm__toggle' ).click();
		}
		for ( const c of cases ) {
			const w = p.locator( `[data-id="${ c.id }"]` );
			const phone = width < 1025;
			if ( phone ) {
				await w.locator( '.refraction-mm__toggle' ).click();
			}
			await w.locator( '.refraction-mm__trigger' ).click();
			await p.waitForTimeout( 450 );
			const at = await w.evaluate( ( el ) => {
				const [ panel, list ] = [ '.refraction-mm__panel.is-open', '.refraction-mm__list' ].map( ( s ) => el.querySelector( s )?.getBoundingClientRect() );
				return { panel: panel && [ panel.left, panel.right ].map( Math.round ), list: [ list.left, list.right ].map( Math.round ), page: document.documentElement.scrollWidth };
			} );
			const name = `${ width }: ${ c.layout }, ${ c.width } width, ${ c.position }`;
			if ( phone ) {
				check( `${ name }: the dropdown is as wide as the list and inside the screen`, at.panel && Math.abs( at.panel[ 0 ] - at.list[ 0 ] ) < 3 && Math.abs( at.panel[ 1 ] - at.list[ 1 ] ) < 3 && at.page <= width, at );
				await p.evaluate( () => document.querySelectorAll( '.refraction-mm.is-menu-open' ).forEach( ( m ) => ( m.querySelector( '.refraction-mm__close' ).offsetParent || 'offcanvas' === m.dataset.mobileLayout ? m.querySelector( '.refraction-mm__close' ) : m.querySelector( '.refraction-mm__toggle' ) ).click() ) );
				await p.waitForTimeout( 350 );
			} else if ( 'custom' === c.width ) {
				check( `${ name }: 660 px on a computer`, at.panel && Math.abs( at.panel[ 1 ] - at.panel[ 0 ] - 660 ) < 3, at );
			}
			if ( ! phone ) {
				await w.locator( '.refraction-mm__trigger' ).click(); // Closes it: it would lie over the next menu.
				await p.waitForTimeout( 250 );
			}
		}
	}
} finally {
	await browser.close();
	php( `wp_delete_post( ${ id }, true );` );
}
console.log( failures ? `\n${ failures } failed` : '\nAll passed' );
process.exit( failures ? 1 : 0 );

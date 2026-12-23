#!/usr/bin/env node
/**
 * What opens and closes in the settings panel (SQLite test site, Chromium), for EVERY widget: a group behind an arrow must
 * be tall enough to deserve one, small groups and small sections are always shown, a setting found with "Find a setting"
 * inside a closed group opens it, and settings changed in a small group stay in view.
 *
 * Usage: node scripts/check-panel-groups.mjs [--site DIR] [--port N] [--shots DIR] [--list FILE]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-cur-site' );
const BASE = `http://127.0.0.1:${ arg( 'port', '8982' ) }`;
const SHOTS = arg( 'shots', '/tmp/panel-groups-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );

// Less than this behind an arrow is not worth the click.
const WORTH_AN_ARROW = 200;

mkdirSync( SHOTS, { recursive: true } );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ ( 'string' === typeof evidence ? evidence : JSON.stringify( evidence ) ).slice( 0, 3000 ) }` }` );
};
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', WPCLI, `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const w = ( id, widgetType, settings = {} ) => ( { id, elType: 'widget', widgetType, settings, elements: [] } );

const id = wp( 'post', 'create', '--post_type=page', '--post_status=publish', '--post_title=Panel groups', '--porcelain' );
wp( 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' );
wp( 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' );
wp( 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( [ { id: 'pgbox01', elType: 'container', settings: {}, elements: [
	w( 'pgbtn01', 'button', { text: 'Book' } ), w( 'pgposts', 'posts' ), w( 'pgquote', 'testimonial' ), w( 'pgalert', 'alert' ), w( 'pgicon1', 'icon-box' ), w( 'pgstat1', 'refraction-stat-card' ), w( 'pgnav01', 'refraction-nav-menu' ),
] }, { id: 'pgfs001', elType: 'container', settings: {}, elements: [] } ] ) );

const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
const context = await browser.newContext( { viewport: { width: 1440, height: 950 } } );
const errors = [];

{
	const p = await context.newPage();
	await p.goto( `${ BASE }/wp-login.php` );
	await p.fill( '#user_login', 'admin' );
	await p.fill( '#user_pass', 'admin' );
	await Promise.all( [ p.waitForURL( /wp-admin/ ), p.click( '#wp-submit' ) ] );
	await p.close();
}

async function editor() {
	const p = await context.newPage();
	p.on( 'pageerror', ( e ) => errors.push( e.message ) );
	await p.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction`, { timeout: 90000 } );
	await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0 && ! document.body.classList.contains( 'refraction-panel-loading' ) && Object.values( window.refraction.widgetsCache.button?.controls || {} ).length, null, { timeout: 90000 } );
	await p.waitForTimeout( 1500 );
	return p;
}

/** Every section of a share of the widgets, opened in the real panel, without putting the widgets on the page. */
async function walk( p, part, parts ) {
	return p.evaluate( async ( { part, parts } ) => { // eslint-disable-line no-shadow
		const { refraction, $e, Backbone } = window;
		const host = refraction.getContainer( 'pgbtn01' );
		const out = [];
		const height = ( views ) => views.reduce( ( sum, view ) => sum + ( view.el.offsetParent ? view.el.offsetHeight : 0 ), 0 );
		const types = Object.keys( refraction.widgetsCache ).filter( ( t ) => Object.keys( refraction.widgetsCache[ t ].controls || {} ).length && ! /^common/.test( t ) ).filter( ( t, i ) => i % parts === part );

		await $e.run( 'panel/editor/open', { model: host.model, view: host.view } );

		const View = refraction.getPanelView().getCurrentPageView().constructor;
		const holder = document.querySelector( '#refraction-panel-content-wrapper' );

		// A section many widgets share (the same settings with the same defaults) is measured once.
		const seen = new Set();

		for ( const type of types ) {
			// Lists of items (repeaters) are left empty: their rows need a real element on the page.
			const lists = Object.values( refraction.widgetsCache[ type ].controls ).filter( ( c ) => c.fields || /repeater/.test( c.type ) ).map( ( c ) => [ c.name, [] ] );
			let model = new ( refraction.modules.elements.models.Element )( { id: 'walk' + part, elType: 'widget', widgetType: type, settings: Object.fromEntries( lists ) } );
			let settings = model.get( 'settings' );
			let edited = { getEditModel: () => model, getContainer: () => ( { ...host, model, settings, id: 'walk', type: 'widget', document: host.document, render() {}, isEditable: () => true } ), model, $el: window.jQuery( '<div>' ) };
			const tabs = [ ...new Set( Object.values( settings.controls ).filter( ( c ) => 'section' === c.type ).map( ( c ) => c.tab ) ) ].filter( ( t ) => 'advanced' !== t );

			const queue = [ ...tabs ];
			let real = null;

			while ( queue.length ) {
				const tab = queue.shift();
				let view;

				try {
					view = new View( { model, controls: settings.controls, editedElementView: edited, tab } );
					holder.append( view.render().el );

					const names = view.collection.filter( ( m ) => 'section' === m.get( 'type' ) && tab === m.get( 'tab' ) && view.isVisibleSectionControl( m ) ).map( ( m ) => m.get( 'name' ) );

					for ( const name of names ) {
						const key = name + JSON.stringify( view.collection.filter( ( m ) => name === m.get( 'section' ) ).map( ( m ) => [ m.get( 'name' ), m.get( 'type' ), m.get( 'default' ), m.get( 'condition' ) ] ) );

						if ( seen.has( key ) ) {
							continue;
						}

						view.activateSection( name );
						view._renderChildren();

						const tall = [ ...view.el.querySelectorAll( '.rf-grp' ) ].map( ( n ) => n.querySelector( '.rf-grp__label' ).textContent );

						if ( view.isOpenSection( name ) ) {
							out.push( { type, tab, section: name, small: true, height: height( view.children.filter( ( c ) => c.model.get( 'section' ) === name ) ) } );
						}

						for ( const label of tall ) {
							const find = () => [ ...view.el.querySelectorAll( '.rf-grp' ) ].find( ( n ) => n.querySelector( '.rf-grp__label' ).textContent === label );

							if ( ! find().classList.contains( 'is-open' ) ) {
								find().querySelector( 'button' ).click();
							}

							out.push( { type, tab, section: name, arrow: label, height: [ ...view.el.querySelectorAll( '.rf-group-in' ) ].reduce( ( sum, n ) => sum + ( n.offsetParent && ! n.parentElement.closest( '.rf-group-in' ) ? n.offsetHeight : 0 ), 0 ) } );
						}

						view.getGroupsOf( name ).slice( 1 ).filter( ( g ) => ! tall.includes( g.label ) ).forEach( ( g ) => out.push( { type, tab, section: name, plain: g.label, shown: !! g.heading.el.offsetParent, height: height( g.views ) } ) );
						seen.add( key );
					}
				} catch ( e ) {
					if ( null === real ) {
						// Some settings look up their element on the page (the templates of Posts, the loops): put it there.
						real = $e.run( 'document/elements/create', { container: host.parent, model: { elType: 'widget', widgetType: type } } ) || false;
					}

					if ( real && real.model !== model ) {
						model = real.model;
						settings = real.settings;
						edited = real.view;
						view?.el.remove();
						queue.unshift( tab );
						continue;
					}

					out.push( { type, tab, error: e.message + ' ' + ( e.stack || '' ).split( '\n' )[ 1 ] } );
				}

				try {
					view?.destroy();
				} catch {
					view?.el.remove();
				}
			}

			if ( real ) {
				$e.run( 'document/elements/delete', { container: real } );
			}

			await new Promise( ( r ) => setTimeout( r ) );
		}

		return { types: types.length, out, Backbone: !! Backbone };
	}, { part, parts } );
}

const pages = await Promise.all( [ editor(), editor(), editor(), editor() ] );
const walked = await Promise.all( pages.slice( 0, 3 ).map( ( p, i ) => walk( p, i, 3 ) ) );
const rows = walked.flatMap( ( r ) => r.out );
const total = walked.reduce( ( sum, r ) => sum + r.types, 0 );
const broken = rows.filter( ( r ) => r.error );
const arrows = rows.filter( ( r ) => r.arrow );
const plain = rows.filter( ( r ) => r.plain );
const small = rows.filter( ( r ) => r.small );

writeFileSync( arg( 'list', join( SHOTS, 'groups.json' ) ), JSON.stringify( rows, null, 1 ) );
console.log( `${ total } widgets: ${ arrows.length } groups open and close, ${ plain.length } are always shown, ${ small.length } small sections stay open` );
check( 'every widget', 'its settings open without an error', total > 200 && ! broken.length, broken.slice( 0, 12 ) );
check( 'every widget', `nothing less than ${ WORTH_AN_ARROW } px tall is behind an arrow`, arrows.length > 20 && ! arrows.some( ( r ) => r.height < WORTH_AN_ARROW ), arrows.filter( ( r ) => r.height < WORTH_AN_ARROW ) );
check( 'every widget', 'small groups are shown without a click', plain.length > 100 && ! plain.some( ( r ) => ! r.shown && r.height ), plain.filter( ( r ) => ! r.shown && r.height ).slice( 0, 12 ) );

/* ---------- As a person uses it ---------- */

const p = pages[ 3 ];
const open = async ( el, tab, section ) => {
	await p.evaluate( ( i ) => window.$e.run( 'panel/editor/open', { model: window.refraction.getContainer( i ).model, view: window.refraction.getContainer( i ).view } ), el );
	await p.waitForTimeout( 500 );
	await p.click( `.refraction-tab-control-${ tab }` );
	await p.waitForTimeout( 400 );

	if ( section && ! await p.locator( `.refraction-control-${ section }.e-open` ).count() ) {
		await p.click( `.refraction-control-${ section } .refraction-panel-heading` );
		await p.waitForTimeout( 400 );
	}
};
const shot = ( name ) => p.locator( '#refraction-panel' ).screenshot( { path: join( SHOTS, `${ name }.png` ) } );
const visible = ( ...names ) => p.evaluate( ( list ) => list.filter( ( n ) => ! document.querySelector( `.refraction-control-${ n }` )?.offsetParent ), names );

await open( 'pgbtn01', 'style', 'section_style' );
check( 'button', 'Duotone is there without an arrow, with the Button settings', ! ( await visible( 'typography_typography', 'rf_icon_duo_heading', 'rf_icon_duo_color', 'rf_icon_duo_opacity' ) ).length && 0 === await p.locator( '#refraction-panel .rf-grp' ).count(), await visible( 'rf_icon_duo_color' ) );
await shot( 'button' );

await open( 'pgposts', 'style' );
check( 'posts', 'Title, Meta, Excerpt and Read more are open together', ! ( await visible( 'title_color', 'meta_color', 'excerpt_color' ) ).length && 4 <= await p.locator( '.rf-section-small.e-open:visible' ).count(), await visible( 'title_color', 'meta_color', 'excerpt_color' ) );
await shot( 'posts' );
await p.locator( '.rf-section-small:visible .refraction-panel-heading' ).first().click();
await p.waitForTimeout( 300 );
check( 'posts', 'a small section does not close when its name is clicked', ! ( await visible( 'title_color' ) ).length );
await p.evaluate( () => window.$e.run( 'document/elements/settings', { container: window.refraction.getContainer( 'pgposts' ), settings: { title_color: '#ff0000' }, options: { external: true } } ) );
await p.waitForTimeout( 700 );
check( 'posts', 'a color set in a small section is kept and shown', '#ff0000' === await p.evaluate( () => window.refraction.getContainer( 'pgposts' ).settings.get( 'title_color' ) ) && ! ( await visible( 'title_color' ) ).length );

// Switched on, Floating Shapes has five short groups: one list, nothing to open.
await open( 'pgfs001', 'style', 'section_rf_fs' );
await p.evaluate( () => window.$e.run( 'document/elements/settings', { container: window.refraction.getContainer( 'pgfs001' ), settings: { rf_fs: 'yes' }, options: { external: true } } ) );
await p.waitForTimeout( 800 );
const shapes = await p.evaluate( () => ( { shown: [ ...document.querySelectorAll( '.rf-grp__label, .rf-group-title .refraction-control-title' ) ].filter( ( n ) => n.offsetParent ).map( ( n ) => ( n.closest( '.rf-grp' ) ? '>' : '' ) + n.textContent.trim() ), height: [ ...document.querySelectorAll( '.refraction-control:not(.refraction-control-type-section)' ) ].reduce( ( sum, n ) => sum + ( n.offsetParent ? n.offsetHeight : 0 ), 0 ) } ) );
check( 'floating shapes', 'switched on, its five short groups are one list with nothing to open', 'Shapes,Motion,Colors,Place' === shapes.shown.join() && shapes.height < 1100, shapes );
await shot( 'floating-shapes' );

// Changing a setting that adds settings to a small group does not fold it away.
await open( 'pgbtn01', 'style', 'section_style' );
await p.evaluate( () => window.$e.run( 'document/elements/settings', { container: window.refraction.getContainer( 'pgbtn01' ), settings: { border_border: 'solid', background_background: 'gradient' }, options: { external: true } } ) );
await p.waitForTimeout( 800 );
check( 'button', 'a border and a gradient add settings, and nothing folds away', ! ( await visible( 'typography_typography', 'border_width', 'rf_icon_duo_color' ) ).length && 0 === await p.locator( '#refraction-panel .rf-grp' ).count(), await visible( 'typography_typography', 'border_width', 'rf_icon_duo_color' ) );

for ( const [ el, tab, name ] of [ [ 'pgquote', 'style', 'testimonial' ], [ 'pgalert', 'style', 'alert' ], [ 'pgstat1', 'content', 'stat-card' ], [ 'pgicon1', 'content', 'icon-box' ], [ 'pgicon1', 'style', 'icon-box-style' ], [ 'pgnav01', 'style', 'nav-menu' ] ] ) {
	await open( el, tab );
	await shot( name );
}

// Find a setting that waits in a closed tall group.
await open( 'pgicon1', 'content' );
const hidden = await p.evaluate( () => {
	const view = window.refraction.getPanelView().getCurrentPageView();
	const control = view.children.find( ( c ) => c.$el.hasClass( 'rf-group-off' ) && c.model.get( 'label' ) && 'heading' !== c.model.get( 'type' ) );
	return control && { name: control.model.get( 'name' ), label: control.model.get( 'label' ) };
} );
if ( hidden ) {
	await p.fill( '.rf-er-find__input', hidden.label );
	await p.waitForTimeout( 300 );
	await p.locator( '.rf-er-find__item' ).first().click();
	await p.waitForTimeout( 700 );
}
check( 'find', 'a setting in a closed group is found, its group opened', !! hidden && 0 < await p.locator( '.rf-er-flash:visible' ).count(), hidden );

check( 'all', 'no script errors', ! errors.length, [ ...new Set( errors ) ] );
await browser.close();
wp( 'post', 'delete', id, '--force' );
console.log( failures ? `\n${ failures } FAILED` : '\nAll checks passed' );
process.exit( failures ? 1 : 0 );

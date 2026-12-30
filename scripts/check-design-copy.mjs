#!/usr/bin/env node
/**
 * Copy Button (0.217.0): a design copied on one site's page and pasted in another site's editor. Two SQLite test sites.
 * - the site: the button shows on what it is switched on for only; its corner, text, colors and "when pointed at"; on a
 *   phone it always shows, is big enough for a finger and makes nothing wider; pressing it puts the design on the
 *   clipboard, without the Copy Button's own settings and without a form's addresses and keys;
 * - who may read: nothing that is not switched on, drafts only with their preview key;
 * - the other site: Ctrl+V with nothing selected puts it on the page, its pictures are in that site's library; with
 *   something selected it comes after it; Paste from other site takes it too; a widget that site does not have is named
 *   and left out; what was copied in that editor itself still pastes;
 * - Edit Mode: the button follows the panel at once.
 *
 * Usage: node scripts/check-design-copy.mjs --site DIR --port N --to DIR --to-port N [--shots /tmp/design-copy-shots]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const FROM = { dir: join( arg( 'site' ), 'wordpress' ), url: `http://127.0.0.1:${ arg( 'port' ) }` };
const TO = { dir: join( arg( 'to' ), 'wordpress' ), url: `http://127.0.0.1:${ arg( 'to-port' ) }` };
const SHOTS = arg( 'shots', '/tmp/design-copy-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass ? '' : ` -- ${ String( evidence ).slice( 0, 700 ) }` }` );
};
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );
const wp = ( site, args ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ site.dir }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const seed = ( site, title, elements, status = 'publish' ) => {
	const id = wp( site, [ 'post', 'create', '--post_type=page', `--post_status=${ status }`, `--post_title=${ title }`, '--porcelain' ] );
	const file = join( SHOTS, 'seed.json' );
	writeFileSync( file, JSON.stringify( elements ) );
	wp( site, [ 'eval', `update_post_meta( ${ id }, '_refraction_edit_mode', 'builder' ); update_post_meta( ${ id }, '_refraction_template_type', 'wp-page' ); update_post_meta( ${ id }, '_wp_page_template', 'refraction_canvas' ); update_post_meta( ${ id }, '_refraction_data', wp_slash( file_get_contents( '${ file }' ) ) );` ] );
	return Number( id );
};
const all = ( list ) => list.flatMap( ( x ) => [ x, ...all( x.elements || [] ) ] );

mkdirSync( SHOTS, { recursive: true } );
// The test sites sit on 127.0.0.1, which WordPress does not fetch pictures from by itself.
const MU = join( TO.dir, 'wp-content/mu-plugins' );
mkdirSync( MU, { recursive: true } );
writeFileSync( join( MU, 'allow-local-pictures.php' ), `<?php
add_filter( 'http_request_host_is_external', '__return_true' );
add_filter( 'http_allowed_safe_ports', static function ( $p ) { $p[] = ${ arg( 'port' ) }; return $p; } );` );

const png = join( SHOTS, 'design-copy.png' );
execFileSync( 'python3', [ '-c', 'import sys; from PIL import Image; Image.new("RGB", (640, 420), (40, 110, 200)).save(sys.argv[1])', png ] );
const picture = Number( wp( FROM, [ 'media', 'import', png, '--porcelain' ] ) );
const media = { id: picture, url: wp( FROM, [ 'eval', `echo wp_get_attachment_url( ${ picture } );` ] ) };
const w = ( id, widgetType, settings ) => ( { id, elType: 'widget', widgetType, settings, elements: [] } );
const box = ( id, settings, elements ) => ( { id, elType: 'container', settings, elements } );
const on = { rf_copy: 'yes' };

const design = [
	box( 'dcsect1', { ...on, padding: { unit: 'px', top: '60', right: '24', bottom: '60', left: '24', isLinked: false }, background_background: 'classic', background_image: media }, [
		w( 'dchead1', 'heading', { title: 'Copied section' } ),
		w( 'dcpict1', 'image', { image: media } ),
		w( 'dcform1', 'refraction-form', { form_name: 'Ask', email_to: 'owner@example.com', webhook_url: 'https://example.com/hook', form_fields: [ { _id: 'aaaaaa1', field_type: 'text', field_label: 'Name' } ] } ),
	] ),
	box( 'dcrow01', { min_height: { unit: 'px', size: 160 } }, [
		w( 'dcbtn01', 'button', { ...on, text: 'Small one', rf_copy_on: 'parent', rf_copy_place: 'bottom-end', rf_copy_label: 'Take it', rf_copy_show: 'hover', rf_copy_background: '#B8328F' } ),
	] ),
	box( 'dcother', { ...on, rf_copy_what: 'other', rf_copy_design: JSON.stringify( { type: 'refraction', siteurl: 'x', elements: [ w( 'dcoth01', 'heading', { title: 'Instead &amp; else', rf_copy: 'yes' } ) ] } ) }, [ w( 'dcpict2', 'image', { image: media } ) ] ),
	box( 'dcplain', {}, [ w( 'dchead2', 'heading', { title: 'Not for copying' } ) ] ),
];
const page = seed( FROM, 'Design copy', design );
const draft = seed( FROM, 'Design copy draft', design, 'draft' );
wp( FROM, [ 'post', 'meta', 'update', String( draft ), '_refraction_mcp_draft', '1' ] );
wp( FROM, [ 'post', 'meta', 'update', String( draft ), '_refraction_preview_key', 'abcdefghijklmnopqrstuvwx' ] );
const target = seed( TO, 'Design paste', [ box( 'dtfirst', {}, [ w( 'dthead1', 'heading', { title: 'First' } ) ] ), box( 'dtlast1', {}, [ w( 'dthead2', 'heading', { title: 'Last' } ) ] ) ] );

const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
const errors = [];
try {
	const ctx = await browser.newContext( { viewport: { width: 1280, height: 900 } } );
	await ctx.grantPermissions( [ 'clipboard-read', 'clipboard-write' ] );
	const site = await ctx.newPage();
	site.on( 'pageerror', ( x ) => errors.push( `site: ${ x.message }` ) );
	await site.goto( `${ FROM.url }/?page_id=${ page }` );
	const buttons = site.locator( '.rf-dcopy' );
	check( 'site', 'a button on the three elements it is switched on for, and nowhere else', 3 === await buttons.count(), await buttons.count() );
	const section = site.locator( '[data-id="dcsect1"] > .rf-dcopy' );
	const small = site.locator( '[data-id="dcrow01"] > .rf-dcopy' );
	if ( ! await buttons.count() ) {
		throw new Error( 'no Copy Button on the site; the rest needs it' );
	}
	const near = async ( button, host, x, y ) => {
		const b = await button.boundingBox();
		const h = await site.locator( host ).boundingBox();
		return Math.abs( ( 'end' === x ? h.x + h.width - b.x - b.width : b.x - h.x ) - 10 ) < 2 && Math.abs( ( 'bottom' === y ? h.y + h.height - b.y - b.height : b.y - h.y ) - 10 ) < 2;
	};
	check( 'site', 'its corner: top right of the section, bottom right of the container around the small one', await near( section, '[data-id="dcsect1"]', 'end', 'top' ) && await near( small, '[data-id="dcrow01"]', 'end', 'bottom' ) );
	const look = await small.evaluate( ( n ) => [ n.textContent, getComputedStyle( n ).backgroundColor, getComputedStyle( n ).opacity ] );
	await site.hover( '[data-id="dcrow01"]' );
	await sleep( 400 );
	const pointed = await small.evaluate( ( n ) => getComputedStyle( n ).opacity );
	check( 'site', 'its text and color; hidden until pointed at', 'Take it,rgb(184, 50, 143),0' === look.join() && '1' === pointed, `${ look } ${ pointed }` );
	await site.screenshot( { path: join( SHOTS, 'site-desktop.png' ) } );

	const press = async ( button ) => {
		await button.click();
		await site.waitForFunction( ( n ) => n.classList.contains( 'is-done' ), await button.elementHandle(), { timeout: 15000 } );
		return site.evaluate( () => navigator.clipboard.readText() );
	};
	await site.evaluate( () => navigator.clipboard.writeText( 'before' ) );
	const text = await press( section );
	const copied = JSON.parse( text );
	const inside = all( copied.elements );
	check( 'copy', 'the design is on the clipboard with everything in it', 'refraction' === copied.type && 'container,heading,image,refraction-form' === inside.map( ( x ) => x.widgetType || x.elType ).join(), text );
	check( 'copy', 'without the Copy Button itself, the form\'s address and its webhook', ! /rf_copy|owner@example|example\.com\/hook/.test( text ) && /"Name"/.test( text ), text );
	check( 'copy', 'it says how to go on', /Ctrl\+V/.test( await site.locator( '.rf-dcopy-says' ).textContent() ) );

	const rest = ( id, el, more = '' ) => `${ FROM.url }/?rest_route=/refraction/v1/design-copy/${ id }/${ el }${ more }`;
	const codes = [];
	for ( const url of [ rest( page, 'dcplain' ), rest( page, 'dchead1' ), rest( draft, 'dcsect1' ), rest( draft, 'dcsect1', '&rf_preview=wrong' ), rest( draft, 'dcsect1', '&rf_preview=abcdefghijklmnopqrstuvwx' ), rest( page, 'dcsect1' ) ] ) {
		codes.push( ( await fetch( url ) ).status );
	}
	check( 'who may read', 'only what is switched on; a draft only with its key', '404,404,404,404,200,200' === codes.join(), codes );

	const other = await ( await fetch( rest( page, 'dcother' ) ) ).json();
	check( 'copy', 'a picture can hand out another design', 'heading' === other.elements?.[ 0 ]?.widgetType && 'Instead & else' === other.elements[ 0 ].settings.title && ! other.elements[ 0 ].settings.rf_copy, JSON.stringify( other ) );

	const phone = await browser.newContext( { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } );
	const p = await phone.newPage();
	await p.goto( `${ FROM.url }/?page_id=${ page }` );
	const onPhone = await p.evaluate( () => [ ...document.querySelectorAll( '.rf-dcopy' ) ].map( ( n ) => [ getComputedStyle( n ).opacity, n.offsetHeight >= 40 ] ).flat().concat( document.documentElement.scrollWidth <= innerWidth ) );
	check( 'phone', 'always there, 40 px high or more, nothing wider than the screen', '1,true,1,true,1,true,true' === onPhone.join(), onPhone );
	await p.screenshot( { path: join( SHOTS, 'site-phone.png' ) } );
	await phone.close();

	// ------------------------------------------------------------ the other site's editor
	const open = async ( where, id ) => {
		const e = await ctx.newPage();
		e.on( 'pageerror', ( x ) => errors.push( `editor: ${ x.message }` ) );
		await e.goto( `${ where.url }/wp-login.php` );
		await e.fill( '#user_login', 'admin' );
		await e.fill( '#user_pass', 'admin' );
		await Promise.all( [ e.waitForURL( /wp-admin/, { waitUntil: 'commit' } ), e.click( '#wp-submit' ) ] );
		await e.goto( `${ where.url }/wp-admin/post.php?post=${ id }&action=refraction`, { waitUntil: 'domcontentloaded', timeout: 120000 } );
		await e.waitForFunction( () => window.refraction?.loaded && refraction.documents.getCurrent()?.container?.children?.length > 0, null, { timeout: 120000 } );
		await sleep( 1500 );
		return e;
	};
	const e = await open( TO, target );
	const top = () => e.evaluate( () => refraction.documents.getCurrent().container.children.map( ( x ) => x.children[ 0 ]?.settings.get( 'title' ) || x.children[ 0 ]?.settings.get( 'text' ) || x.children[ 0 ]?.model.get( 'widgetType' ) || '' ) );
	const until = async ( n ) => {
		for ( let i = 0; i < 60 && ( await top() ).length < n; i++ ) {
			await sleep( 250 );
		}
		await sleep( 300 );
		return top();
	};
	const keyboard = async ( clip ) => {
		await e.bringToFront();
		await e.evaluate( ( t ) => navigator.clipboard.writeText( t ), clip );
		// A click on the page takes the focus out of the panel's fields, where Ctrl+V is the field's own.
		await e.evaluate( () => document.activeElement?.blur() );
		await e.keyboard.press( 'Control+v' );
	};

	await e.evaluate( () => $e.run( 'document/elements/deselect-all' ) );
	await e.evaluate( () => document.activeElement?.blur() );
	await keyboard( text );
	let now = await until( 3 );
	check( 'paste', 'Ctrl+V with nothing selected puts it at the end of the page', 'First,Last,Copied section' === now.join(), now );
	const pictures = await e.evaluate( () => {
		const made = refraction.documents.getCurrent().container.children[ 2 ];
		return made ? [ made.settings.get( 'background_image' ), made.children[ 1 ]?.settings.get( 'image' ) ] : [];
	} );
	check( 'paste', 'its pictures are in this site\'s library now', 2 === pictures.length && pictures.every( ( m ) => m?.id && m.url.startsWith( TO.url ) ), JSON.stringify( pictures ) );
	await e.screenshot( { path: join( SHOTS, 'pasted.png' ) } );

	await e.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'dthead1' ) } ) );
	const buttonText = await press( ( await site.bringToFront(), await site.hover( '[data-id="dcrow01"]' ), small ) );
	await keyboard( buttonText );
	await sleep( 2500 );
	const first = await e.evaluate( () => refraction.getContainer( 'dtfirst' ).children.map( ( x ) => x.model.get( 'widgetType' ) ) );
	check( 'paste', 'a widget comes after the widget that is selected', 'heading,button' === first.join(), first );

	const strange = JSON.parse( text );
	strange.names = { ...strange.names, 'refraction-not-here': 'Moon Phase' };
	strange.elements[ 0 ].elements.splice( 1, 0, w( 'dcmoon1', 'refraction-not-here', {} ) );
	await e.evaluate( () => $e.run( 'document/elements/deselect-all' ) );
	const says = e.evaluate( () => new Promise( ( done ) => {
		const seen = [];
		const show = refraction.notifications.showToast;
		refraction.notifications.showToast = function( options ) {
			seen.push( options.message );
			return show.apply( this, arguments );
		};
		setTimeout( () => {
			refraction.notifications.showToast = show;
			done( seen );
		}, 6000 );
	} ) );
	await keyboard( JSON.stringify( strange ) );
	const seen = await says;
	now = await until( 4 );
	const kinds = await e.evaluate( () => refraction.documents.getCurrent().container.children[ 3 ]?.children.map( ( x ) => x.model.get( 'widgetType' ) ) );
	check( 'paste', 'a widget this site does not have is named and left out; the rest comes', seen.some( ( m ) => /Moon Phase/.test( m ) ) && 'heading,image,refraction-form' === String( kinds ), JSON.stringify( { seen, kinds } ) );

	const area = await e.evaluate( ( t ) => $e.run( 'document/ui/paste', { container: refraction.getPreviewContainer(), storageType: 'rawdata', data: t, options: { rebuild: true, at: 0 } } ).then( Boolean ), text );
	now = await until( 5 );
	check( 'paste', 'Paste from other site takes it too, at its place', area && 'Copied section' === now[ 0 ], now );

	const before = ( await top() ).length;
	await e.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'dtlast1' ) } ) );
	await e.evaluate( () => $e.run( 'document/elements/copy', { container: refraction.getContainer( 'dthead2' ) } ) );
	await e.evaluate( () => $e.run( 'document/elements/select', { container: refraction.getContainer( 'dthead2' ) } ) );
	await e.evaluate( () => document.activeElement?.blur() );
	await e.keyboard.press( 'Control+v' );
	await sleep( 1200 );
	const last = await e.evaluate( () => refraction.getContainer( 'dtlast1' ).children.length );
	check( 'paste', 'what was copied in this editor pastes once, as before', 2 === last && before === ( await top() ).length, `${ last } ${ before }` );

	// A widget with containers saved without any (a phone without cards) stays without them, pasted or duplicated;
	// a new one still starts with its own.
	const bare = await e.evaluate( async ( t ) => {
		const made = ( await $e.run( 'document/ui/paste', { container: refraction.getPreviewContainer(), storageType: 'rawdata', data: t, options: { rebuild: true } } ) )?.flat?.()[ 0 ] || refraction.getPreviewContainer().children.slice( -1 )[ 0 ];
		const again = await $e.run( 'document/elements/duplicate', { container: made } );
		const fresh = $e.run( 'document/elements/create', { container: refraction.getContainer( 'dtlast1' ), model: { elType: 'widget', widgetType: 'refraction-device-showcase' } } );
		return [ made.children[ 0 ].children.length, ( again.flat?.()[ 0 ] || again ).children[ 0 ].children.length, fresh.children.length ];
	}, JSON.stringify( { type: 'refraction', siteurl: FROM.url, elements: [ box( 'dcphone', {}, [ w( 'dcphon1', 'refraction-device-showcase', { device_type: 'phone', items: [] } ) ] ) ] } ) );
	check( 'paste', 'a phone without cards stays without them, pasted and duplicated; a new one has its own', '0,0' === bare.slice( 0, 2 ).join() && 0 < bare[ 2 ], bare );
	await e.close();

	// ------------------------------------------------------------ Edit Mode
	const ed = await open( FROM, page );
	const frame = ed.frame( { name: 'refraction-preview-iframe' } );
	const set = async ( id, settings ) => {
		await ed.evaluate( ( [ i, s ] ) => $e.run( 'document/elements/settings', { container: refraction.getContainer( i ), settings: s } ), [ id, settings ] );
		await sleep( 900 );
	};
	await set( 'dcplain', { rf_copy: 'yes', rf_copy_label: 'Try it', rf_copy_place: 'bottom-start' } );
	const shown = await frame.locator( '[data-id="dcplain"] > .rf-dcopy' ).evaluateAll( ( n ) => n.map( ( x ) => [ x.textContent, x.dataset.place ].join() ) );
	await set( 'dcplain', { rf_copy: '' } );
	const gone = await frame.locator( '[data-id="dcplain"] > .rf-dcopy' ).count();
	check( 'Edit Mode', 'the button shows, changes and goes with the panel', 'Try it,bottom-start' === shown.join( ';' ) && 0 === gone, `${ shown } ${ gone }` );
	await ed.screenshot( { path: join( SHOTS, 'editor.png' ) } );
	check( 'errors', 'no page errors', ! errors.length, errors.join( ' | ' ) );
} catch ( x ) {
	check( 'run', 'the check ran to its end', false, x.stack );
} finally {
	await browser.close();
}
console.log( failures ? `\n${ failures } FAILED` : '\nAll passed' );
process.exit( failures ? 1 : 0 );

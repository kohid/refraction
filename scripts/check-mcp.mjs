#!/usr/bin/env node
/**
 * Refraction's MCP server over HTTP, as a client uses it (SQLite test site, Chromium): the current protocol and the
 * older handshake on one address, reading and changing pages and templates in parts, drafts of headers, popups and
 * loop items with a secret preview, copies of a page that lose nothing, the widgets that work on ordinary pages, and
 * what a phone may be set to. The Ask Claude panel's side of it is in check-ask-claude.mjs.
 *
 * Usage: node scripts/check-mcp.mjs --site DIR --port N [--shots /tmp/mcp-shots]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire( import.meta.url )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-claude-site' );
const PORT = arg( 'port', '8970' );
const SHOTS = arg( 'shots', '/tmp/mcp-shots' );
const BASE = `http://127.0.0.1:${ PORT }`;
const MU = join( SITE, 'wordpress/wp-content/mu-plugins/refraction-mcp-check.php' );
const URL_MCP = `${ BASE }/?rest_route=/refraction/v1/mcp`;
let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass ? '' : ` -- ${ ( 'string' === typeof evidence ? evidence : JSON.stringify( evidence ) || '' ).slice( 0, 500 ) }` }` );
};
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' ), `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const quiet = ( ...args ) => { try { return wp( ...args ); } catch { return ''; } };
const evaluate = ( code ) => wp( 'eval', code ).split( '\n' ).pop();

mkdirSync( SHOTS, { recursive: true } );
mkdirSync( join( SITE, 'wordpress/wp-content/mu-plugins' ), { recursive: true } );
writeFileSync( MU, "<?php add_filter( 'wp_is_application_passwords_available', '__return_true' );\n" );
quiet( 'user', 'create', 'mcp-check', 'mcp-check@example.test', '--role=refraction_claude_builder' );
const password = wp( 'user', 'application-password', 'create', 'mcp-check', 'check', '--porcelain' ).split( '\n' ).pop();
const auth = { Authorization: 'Basic ' + Buffer.from( `mcp-check:${ password }` ).toString( 'base64' ), 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
const made = [];
const post = async ( body, headers = {} ) => {
	const response = await fetch( URL_MCP, { method: 'POST', headers: { ...auth, ...headers }, body: JSON.stringify( body ) } );
	const text = await response.text();
	let json = null;
	try { json = JSON.parse( text ); } catch { json = null; }
	return { status: response.status, json, text };
};
const V = '2026-07-28';
const META = { 'io.modelcontextprotocol/protocolVersion': V, 'io.modelcontextprotocol/clientCapabilities': {}, 'io.modelcontextprotocol/clientInfo': { name: 'check', version: '1' } };
const modern = ( method, params = {}, headers = {} ) => post( { jsonrpc: '2.0', id: 1, method, params: { ...params, _meta: META } }, { 'MCP-Protocol-Version': V, 'Mcp-Method': method, ...( params.name ? { 'Mcp-Name': params.name } : {} ), ...headers } );
const legacy = ( method, params = {} ) => post( { jsonrpc: '2.0', id: 1, method, params }, { 'MCP-Protocol-Version': '2025-11-25' } );
const call = async ( name, args = {} ) => {
	const { json, text } = await legacy( 'tools/call', { name, arguments: args } );
	const out = json?.result?.content?.[ 0 ]?.text ?? text;
	let data = out;
	try { data = JSON.parse( out ); } catch { data = out; }
	if ( data && data.id && 'draft' !== data.status && data.preview && ! made.includes( data.id ) ) { made.push( data.id ); }
	return { error: !! json?.result?.isError, data, text: String( out ) };
};
const html = async ( url ) => ( await fetch( url, { redirect: 'manual' } ) ).text();
const heading = ( title, more = {} ) => ( { elType: 'widget', widgetType: 'heading', settings: { title, ...more } } );
const find = ( list, id ) => list.reduce( ( hit, el ) => hit || ( el.id === id ? el : find( el.elements || [], id ) ), null );

let browser;
try {
	// Both ways of speaking the protocol.
	const init = await post( { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'x', version: '1' } } } );
	check( 'protocol', 'an older client\'s handshake still works', '2025-11-25' === init.json?.result?.protocolVersion && ( await legacy( 'ping' ) ).json?.result, init.text );
	const found = await modern( 'server/discover' );
	check( 'protocol', 'a current client discovers the server without a handshake', 200 === found.status && found.json.result?.supportedVersions?.includes( V ) && found.json.result.capabilities?.tools && 'complete' === found.json.result.resultType && 'refraction' === found.json.result._meta?.[ 'io.modelcontextprotocol/serverInfo' ]?.name && /get_format/.test( found.json.result.instructions || '' ), found.text );
	const listed = await modern( 'tools/list' );
	const tools = listed.json?.result?.tools || [];
	check( 'protocol', 'tools carry titles, and say which only read', tools.length > 18 && listed.json.result.ttlMs > 0 && tools.every( ( t ) => t.title && 'boolean' === typeof t.annotations?.readOnlyHint ) && true === tools.find( ( t ) => 'get_page' === t.name ).annotations.readOnlyHint && false === tools.find( ( t ) => 'save_draft' === t.name ).annotations.readOnlyHint, tools[ 0 ] );
	const mixed = await modern( 'tools/call', { name: 'get_site', arguments: {} }, { 'Mcp-Name': 'save_draft' } );
	const unknown = await modern( 'nope/nope' );
	check( 'protocol', 'headers that do not match, and unknown methods, get the right refusals', 400 === mixed.status && -32020 === mixed.json?.error?.code && 404 === unknown.status && -32601 === unknown.json?.error?.code, [ mixed.status, mixed.json, unknown.status ] );
	const site = await modern( 'tools/call', { name: 'get_site', arguments: {} } );
	check( 'protocol', 'a tool runs for a current client', 'complete' === site.json?.result?.resultType && /"refraction"/.test( site.json.result.content[ 0 ].text ), site.text );
	const origin = await post( { jsonrpc: '2.0', id: 1, method: 'tools/list' }, { Origin: 'https://evil.example' } );
	check( 'protocol', 'a request sent from another website\'s page is refused', 403 === origin.status, origin.status );

	// What may be used where, and what a phone may be set to.
	const widgets = ( await call( 'list_widgets' ) ).text;
	check( 'widgets', 'an ordinary page is offered the widgets that work there, in groups', /refraction-flip-book - /.test( widgets ) && /theme-site-logo/.test( widgets ) && ! /refraction-record-field-|refraction-records-table|rfb-field-text/.test( widgets ) && /^Advanced$/m.test( widgets ), widgets.slice( 0, 400 ) );
	// A slider without units tells what its number runs between (0.228.3: 6 was read as "6% bigger", the item became 6%).
	const sizes = ( await call( 'get_widget_controls', { widgets: [ 'refraction-floating-container' ] } ) ).text;
	check( 'catalog', 'get_widget_controls gives the range of a slider without units', /hover_grow:slider\(90\.\.125\)/.test( sizes ), ( sizes.match( /hover_grow[^;]{0,60}/ ) || [ sizes.slice( 0, 200 ) ] )[ 0 ] );
	const controls = ( await call( 'get_widget_controls', { widgets: [ 'refraction-device-showcase' ] } ) ).text;
	check( 'widgets', 'the settings say what only a phone or tablet can be set to', /dots:switcher\*\[(tablet|mobile)[^\]]*no/.test( controls ), controls.match( /; dots:[^;]*/ )?.[ 0 ] );

	// Which widgets and effects fit what is being made (0.229.0).
	const forPage = ( await call( 'list_widgets', { for: 'page' } ) ).text;
	check( 'picks', 'list_widgets with for names the widgets by job and the effects, then all widgets', /^WIDGETS FOR THIS \(page\)/.test( forPage ) && /Offer three to eight things: refraction-accordion-panels/.test( forPage ) && /rf_live/.test( forPage ) && /rf_page_scroll/.test( forPage ) && /\nALL WIDGETS HERE\n/.test( forPage ), forPage.slice( 0, 500 ) );
	check( 'picks', 'a kind that is not there is refused with the kinds there are', /dashboard/.test( ( await call( 'list_widgets', { for: 'rocket' } ) ).text ) );
	const box3 = [ { elType: 'container', settings: {}, elements: [ 1, 2, 3 ].map( ( n ) => ( { elType: 'widget', widgetType: 'icon-box', settings: { title_text: `Service ${ n }` } } ) ) } ];
	const plainDraft = ( await call( 'save_draft', { title: 'MCP plain page', elements: box3 } ) ).data;
	check( 'picks', 'a saved draft says which of our widgets do the same, and which effects it has none of', /3 icon-box.*refraction-accordion-panels/.test( ( plainDraft.widget_use?.better || [] ).join() ) && plainDraft.widget_use.effects_unused?.background && 0 === plainDraft.widget_use.own.length, plainDraft );
	const richer = ( await call( 'edit_draft', { id: plainDraft.id, changes: [ { op: 'insert', elements: [ { elType: 'container', settings: { rf_live: 'soft', rf_reveal_children: 'fade-up' }, elements: [ { elType: 'widget', widgetType: 'refraction-marquee', settings: {} } ] } ] } ], page_settings: { rf_page_scroll: 'smooth' } } ) ).data;
	check( 'picks', 'and so does edit_draft, with the page settings counted', 'background,entrance,scroll' === richer.widget_use?.effects?.join() && richer.widget_use.own.includes( 'refraction-marquee' ), richer );
	// Every effect named in the advice is a setting that exists.
	const settable = [ ( await call( 'get_widget_controls', { widgets: [ 'container', 'heading' ] } ) ).text, ( await call( 'get_format', { id: plainDraft.id } ) ).text ].join( '\n' );
	const effects = [ ...new Set( [ forPage, ( await call( 'list_widgets', { for: 'form' } ) ).text ].flatMap( ( t ) => t.split( 'ALL WIDGETS HERE' )[ 0 ].match( /\b(rf_[a-z_]+|shape_divider_[a-z]+)/g ) || [] ) ) ];
	const strange = effects.filter( ( n ) => ! new RegExp( `\\b${ n }\\b` ).test( settable ) );
	check( 'picks', `every effect it names (${ effects.length }) is a setting of a container, a heading or a page`, effects.length > 20 && ! strange.length, strange );
	check( 'picks', 'get_site says which effects the whole site has', [ 'cursor', 'page_transition', 'skeleton_lists', 'skeleton_pictures' ].every( ( k ) => k in ( JSON.parse( site.json.result.content[ 0 ].text ).site_effects || {} ) ), site.text );

	// A page: read, copied, changed in parts.
	const elements = [ { id: 'aaaaaaa', elType: 'container', settings: { _title: 'Hero band', padding: { unit: 'px', top: '40', right: '20', bottom: '40', left: '20', isLinked: false } }, elements: [ { id: 'bbbbbbb', ...heading( 'Crown & City' ) }, { id: 'ccccccc', elType: 'container', settings: { _title: 'Buttons' }, elements: [ { id: 'ddddddd', elType: 'widget', widgetType: 'button', settings: { text: 'Book now', link: { url: 'www.example.test' } } } ] } ] } ];
	const draft = ( await call( 'save_draft', { title: 'MCP check page', elements, template: 'full-width', page_settings: { background_background: 'classic', background_color: '#FDF6E3', rf_page_scroll: 'smooth' } } ) ).data;
	const read = ( await call( 'get_page', { id: draft.id } ) ).data;
	check( 'pages', 'a saved draft reads back with its ids, names, link and page settings', 'Hero band' === find( read.elements, 'aaaaaaa' )?.settings._title && />\s*Crown &(amp;)? City\s*</.test( await html( draft.preview ) ) && 'https://www.example.test' === find( read.elements, 'ddddddd' )?.settings.link.url && '#FDF6E3' === read.page_settings?.background_color && 'smooth' === read.page_settings.rf_page_scroll && 'refraction_header_footer' === read.template, read );
	const outline = ( await call( 'get_page', { id: draft.id, view: 'outline' } ) );
	const single = ( await call( 'get_page', { id: draft.id, element: 'ddddddd' } ) ).data;
	check( 'pages', 'a page can be read as an outline, and one element at a time', 'Hero band' === outline.data.outline?.[ 0 ]?.name && ! /padding/.test( outline.text ) && 1 === single.elements?.length && 'button' === single.elements[ 0 ].widgetType, outline.text );
	const edited = await call( 'edit_draft', { id: draft.id, changes: [ { op: 'set', element: 'bbbbbbb', settings: { title: 'Changed in place', nonsense: 1 } }, { op: 'insert', parent: 'ccccccc', position: 0, elements: [ heading( 'Put in' ) ] }, { op: 'remove', element: 'ddddddd' } ] } );
	const after = ( await call( 'get_page', { id: draft.id } ) ).data;
	check( 'pages', 'edit_draft changes parts of a draft and keeps the rest, its page settings and template', ! edited.error && 'Changed in place' === find( after.elements, 'bbbbbbb' ).settings.title && 'Put in' === find( after.elements, 'ccccccc' ).elements[ 0 ].settings.title && ! find( after.elements, 'ddddddd' ) && '40' === find( after.elements, 'aaaaaaa' ).settings.padding.top && '#FDF6E3' === after.page_settings.background_color && 'refraction_header_footer' === after.template && edited.data.ignored_settings.includes( 'nonsense' ), [ edited, after.page_settings, after.template ] );
	// 0.226.0: what is saved follows Site Settings by itself.
	const look = ( await call( 'get_site' ) ).data;
	const brand = look.globals.colors[ 0 ];
	check( 'site settings', 'get_site tells the look in force and how results follow it', 'string' === typeof look.site_settings?.name && 'object' === typeof look.site_settings.look && [ 'link', 'strict', 'off' ].includes( look.site_settings.follow ), look.site_settings );
	const styled = ( await call( 'save_draft', { title: 'MCP site style', elements: [ { id: 'ab00001', elType: 'container', settings: {}, elements: [ { id: 'ab00002', ...heading( 'In the color of the site' ) }, { id: 'ab00003', ...heading( 'In another color' ) } ].map( ( h, i ) => ( { ...h, settings: { ...h.settings, title_color: i ? '#C71585' : brand.color } } ) ) } ] } ) ).data;
	const linked = ( await call( 'get_page', { id: styled.id } ) ).data;
	check( 'site settings', 'a color equal to a site color becomes a reference to it; another one is named', `globals/colors?id=${ brand.id }` === find( linked.elements, 'ab00002' ).settings.__globals__?.title_color && ! find( linked.elements, 'ab00003' ).settings.__globals__?.title_color && JSON.stringify( styled.site_style ).includes( '#C71585' ), [ styled.site_style, linked.elements ] );
	const restyled = ( await call( 'edit_draft', { id: styled.id, changes: [ { op: 'set', element: 'ab00003', settings: { title_color: brand.color } } ] } ) ).data;
	check( 'site settings', 'edit_draft does the same', `globals/colors?id=${ brand.id }` === find( ( await call( 'get_page', { id: styled.id } ) ).data.elements, 'ab00003' ).settings.__globals__?.title_color, restyled );
	const bad = await call( 'edit_draft', { id: draft.id, changes: [ { op: 'remove', element: 'bbbbbbb' }, { op: 'remove', element: 'zzzzzzz' } ] } );
	check( 'pages', 'a change that can not be made is explained, and nothing is changed', bad.error && /Change 2/.test( bad.text ) && !! find( ( await call( 'get_page', { id: draft.id } ) ).data.elements, 'bbbbbbb' ), bad.text );
	const resaved = await call( 'save_draft', { id: draft.id, title: 'MCP check page', elements: after.elements } );
	const kept = ( await call( 'get_page', { id: draft.id } ) ).data;
	check( 'pages', 'saving the elements again without a template or page settings keeps both', ! resaved.error && 'refraction_header_footer' === kept.template && '#FDF6E3' === kept.page_settings.background_color, [ kept.template, kept.page_settings ] );

	const live = evaluate( `$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'MCP live page' ] ); update_post_meta( $id, '_refraction_edit_mode', 'builder' ); update_post_meta( $id, '_refraction_template_type', 'wp-page' ); update_post_meta( $id, '_refraction_data', wp_slash( wp_json_encode( [ [ 'id' => 'eeeeeee', 'elType' => 'container', 'isInner' => false, 'settings' => [ 'unknown_addon' => 'kept' ], 'elements' => [ [ 'id' => 'fffffff', 'elType' => 'widget', 'widgetType' => 'heading', 'settings' => [ 'title' => 'Live words' ], 'elements' => [] ] ] ] ] ) ) ); echo $id;` );
	made.push( Number( live ) );
	const refused = await call( 'edit_draft', { id: Number( live ), changes: [ { op: 'set', element: 'fffffff', settings: { title: 'x' } } ] } );
	const copy = ( await call( 'copy_page', { id: Number( live ) } ) ).data;
	const copied = copy.id ? ( await call( 'get_page', { id: copy.id } ) ).data : {};
	check( 'pages', 'a live page is never changed; copy_page makes a draft of it that loses nothing', refused.error && copy.id && 'draft' === copied.status && 'kept' === copied.elements?.[ 0 ]?.settings.unknown_addon && 'eeeeeee' === copied.elements[ 0 ].id && /Live words/.test( await html( copy.preview ) ), [ refused.text, copy ] );
	if ( copy.id ) { await call( 'edit_draft', { id: copy.id, changes: [ { op: 'set', element: 'fffffff', settings: { title: 'Better words' } } ] } ); }
	const offer = await call( 'propose_to_page', { page_id: Number( live ), draft: copy.id, summary: 'Better words.' } );
	const stored = JSON.parse( evaluate( `$j = Refraction\\Modules\\AskClaude\\Classes\\Job_Queue::get( ${ Number( offer.data?.request ) || 0 } ); echo wp_json_encode( $j ? $j : [] );` ) || '{}' );
	check( 'pages', 'a draft can be offered to its page without sending it again; the page itself stays', ! offer.error && /Better words/.test( JSON.stringify( stored ) ) && /Live words/.test( await ( await fetch( `${ BASE }/?page_id=${ live }` ) ).text() ), offer.text );

	made.push( Number( offer.data?.request ) || 0 );

	// Templates.
	const header = ( await call( 'save_draft', { type: 'header', title: 'MCP header', elements: [ { elType: 'container', settings: { flex_direction: 'row' }, elements: [ { elType: 'widget', widgetType: 'theme-site-title', settings: {} }, heading( 'Fallback', { __dynamic__: { title: { tag: 'site-tagline' } } } ) ] } ] } ) ).data;
	const tagline = wp( 'option', 'get', 'blogdescription' ) || 'Test tagline';
	quiet( 'option', 'update', 'blogdescription', tagline );
	const headerHtml = await html( header.preview || BASE );
	const hidden = await html( `${ BASE }/?post_type=refraction_library&p=${ header.id }` );
	check( 'templates', 'a header can be drafted, with the site\'s own details, and previewed without signing in', header.id && 'header' === evaluate( `echo get_post_meta( ${ header.id || 0 }, '_refraction_template_type', true );` ) && 'draft' === wp( 'post', 'get', String( header.id ), '--field=post_status' ) && headerHtml.includes( tagline ) && ! /Fallback/.test( headerHtml ) && ! hidden.includes( 'refraction-widget-theme-site-title' ), header );
	const all = await call( 'list_templates', { type: 'header' } );
	check( 'templates', 'templates are listed with their kind and where they show', Array.isArray( all.data ) && all.data.some( ( t ) => t.id === header.id && 'header' === t.type && Array.isArray( t.conditions ) ), all.text );
	const settings = await call( 'get_format', { id: header.id } );
	check( 'templates', 'get_format lists a template\'s own settings', /rf_header_position:select/.test( settings.text ), settings.text.slice( -600 ) );
	const popup = ( await call( 'save_draft', { type: 'popup', title: 'MCP popup', elements: [ { elType: 'container', elements: [ heading( 'Hello from a popup' ) ] } ], page_settings: { rp_width: { unit: 'px', size: 420 } } } ) ).data;
	const popupRead = ( await call( 'get_page', { id: popup.id } ) ).data;
	const loop = ( await call( 'save_draft', { type: 'loop-item', title: 'MCP loop item', elements: [ { elType: 'container', elements: [ { elType: 'widget', widgetType: 'theme-post-title', settings: {} } ] } ] } ) ).data;
	check( 'templates', 'popups (with their own settings) and loop items too', 'popup' === popupRead.type && 420 === Number( popupRead.page_settings?.rp_width?.size ) && /Hello from a popup/.test( await html( popup.preview ) ) && loop.id && /theme-post-title/.test( await html( loop.preview ) ), [ popup, popupRead.page_settings, loop ] );
	// The widgets that only templates have (Post Content, Post Excerpt, Archive Title...) stay in the template they are for.
	const w = ( widgetType, settings = {} ) => ( { elType: 'widget', widgetType, settings } );
	const own = {
		'loop-item': [ 'theme-post-title', 'theme-post-excerpt', 'theme-post-info' ],
		single: [ 'theme-post-content', 'theme-post-navigation', 'theme-author-box', 'theme-post-comments' ],
		archive: [ 'theme-archive-title', 'blog-archive' ],
	};
	for ( const [ type, names ] of Object.entries( own ) ) {
		const saved = ( await call( 'save_draft', { type, title: `MCP ${ type } widgets`, elements: [ { elType: 'container', elements: names.map( ( name ) => w( name ) ) } ] } ) ).data;
		const kept = JSON.stringify( ( await call( 'get_page', { id: saved.id } ) ).data?.elements || '' );
		check( 'templates', `a ${ type } template keeps the widgets made for it`, saved.id && 0 === saved.dropped.length && names.every( ( name ) => kept.includes( name ) ), JSON.stringify( saved ) );
		const added = await call( 'edit_draft', { id: saved.id, changes: [ { op: 'insert', elements: [ { elType: 'container', elements: [ w( names[ 1 ] ) ] } ] } ] } );
		check( 'templates', `and takes one more in edit_draft (${ type })`, ! added.error && ! added.data?.dropped?.length, added.text );
	}
	const loopWidgets = ( await call( 'list_widgets', { id: loop.id } ) ).text;
	check( 'templates', 'a Loop Item is offered Post Excerpt, Post Info and Author Box, not Post Comments', [ 'excerpt', 'info' ].every( ( name ) => loopWidgets.includes( `theme-post-${ name } ` ) ) && loopWidgets.includes( 'theme-author-box ' ) && ! loopWidgets.includes( 'theme-post-comments ' ), loopWidgets.slice( -300 ) );
	const withDraftCard = ( await call( 'save_draft', { title: 'MCP page with a draft card', elements: [ { elType: 'container', elements: [ { ...w( 'loop-grid' ), settings: { template_id: String( loop.id ) } } ] } ] } ) ).data;
	check( 'templates', 'a page can use a Loop Item that is still a draft', withDraftCard?.id && ! JSON.stringify( withDraftCard.ignored_settings || '' ).includes( 'template_id' ), JSON.stringify( withDraftCard ) );
	const described = await call( 'get_widget_controls', { widgets: [ 'theme-post-excerpt', 'theme-archive-title' ] } );
	check( 'templates', 'their settings can be read', /\blength\b/.test( described.text ) && /\bhide_prefix\b/.test( described.text ), described.text );
	const onPage = ( await call( 'save_draft', { title: 'MCP page without post widgets', elements: [ { elType: 'container', elements: [ w( 'theme-post-content' ), heading( 'Stays' ) ] } ] } ) ).data;
	check( 'templates', 'an ordinary page still refuses them', /theme-post-content/.test( JSON.stringify( onPage.dropped ) ), JSON.stringify( onPage ) );
	const noOffer = await call( 'propose_to_page', { page_id: header.id, elements: [ heading( 'x' ) ], summary: 'x' } );
	check( 'templates', 'proposing to a template is refused with what to do instead', noOffer.error && /template/i.test( noOffer.text ), noOffer.text );

	// What the site holds, by name, and what of Refraction is on (0.222.0).
	const seeded = JSON.parse( evaluate( `$t = wp_insert_term( 'MCP check topic', 'category' ); $p = wp_insert_post( [ 'post_type' => 'post', 'post_status' => 'publish', 'post_title' => 'MCP check story' ] ); $d = wp_insert_post( [ 'post_type' => 'post', 'post_status' => 'draft', 'post_title' => 'MCP check secret', 'post_author' => 1 ] ); $m = wp_create_nav_menu( 'MCP check menu' ); echo wp_json_encode( [ 'term' => is_wp_error( $t ) ? (int) $t->get_error_data() : $t['term_id'], 'post' => $p, 'draft' => $d, 'menu' => is_wp_error( $m ) ? 0 : $m ] );` ) );
	made.push( seeded.post, seeded.draft );
	const kinds = await call( 'list_content' );
	const kindNames = ( kinds.data?.kinds || [] ).map( ( k ) => k.kind );
	check( 'content', 'list_content says what the site holds: posts, categories, menus', [ 'post', 'category', 'menu' ].every( ( k ) => kindNames.includes( k ) ), kinds.text );
	check( 'content', 'nothing private is among the kinds (answers, bookings, orders, attachments, templates)', kindNames.length && ! kindNames.some( ( k ) => /fb_record|booking|waiting|shop_order|shop_coupon|attachment|refraction_library|revision|nav_menu_item/.test( k ) ), kindNames );
	check( 'content', 'and only what a widget can show (no Floating Buttons templates, no post formats)', ! kindNames.some( ( k ) => [ 'e-floating-buttons', 'post_format' ].includes( k ) ), kindNames );
	const stories = await call( 'list_content', { kind: 'post', search: 'MCP check' } );
	check( 'content', 'posts are found by name, with the id a widget takes', stories.data?.items?.some( ( i ) => i.id === seeded.post && 'MCP check story' === i.title && i.url ), stories.text );
	check( 'content', 'another person\'s draft is not shown', ! stories.error && ! /MCP check secret/.test( stories.text ), stories.text );
	const topics = await call( 'list_content', { kind: 'category', search: 'MCP check' } );
	check( 'content', 'categories too', topics.data?.items?.some( ( i ) => i.id === seeded.term && 'MCP check topic' === i.title ), topics.text );
	const menus = await call( 'list_content', { kind: 'menu' } );
	check( 'content', 'and menus', menus.data?.items?.some( ( i ) => i.id === seeded.menu && 'MCP check menu' === i.title ), menus.text );
	for ( const kind of [ 'refraction_fb_record', 'refraction_booking', 'shop_order', 'user', 'nonsense' ] ) {
		const refusal = await call( 'list_content', { kind } );
		check( 'content', `"${ kind }" is refused, with the kinds there are`, refusal.error && /category/.test( refusal.text ) && ! /Unknown tool/.test( refusal.text ), refusal.text );
	}
	const gridControls = ( await call( 'get_widget_controls', { widgets: [ 'loop-grid', 'heading' ] } ) ).text;
	check( 'content', 'a choice made of ids says what each one is', gridControls.includes( `${ loop.id }=MCP loop item` ), gridControls.match( /template_id:[^;]*/ )?.[ 0 ] );
	check( 'content', 'choices that are plain words or numbers stay short', /header_size:select\(h1\|h2/.test( gridControls ) && ! /[|(](\d+)=\1[|)]/.test( gridControls ), gridControls.match( /header_size:[^;]*/ )?.[ 0 ] );
	const about = ( await call( 'get_site' ) ).data;
	check( 'content', 'get_site says which add-ons are on and which templates can be made', Array.isArray( about.addons ) && about.addons.every( ( a ) => a.title && 'boolean' === typeof a.on ) && about.template_types?.includes( 'header' ), JSON.stringify( [ about.addons, about.template_types ] ) );
	const shop = '1' === evaluate( `echo (int) class_exists( 'WooCommerce' );` );
	check( 'content', `store page templates are ${ shop ? 'offered with' : 'left out without' } WooCommerce`, shop === !! about.template_types?.includes( 'cart' ) && shop === about.woocommerce, JSON.stringify( about.template_types ) );
	if ( shop ) {
		const cart = ( await call( 'save_draft', { type: 'cart', title: 'MCP cart', elements: [ { elType: 'container', elements: [ heading( 'Your cart' ), { elType: 'widget', widgetType: 'woo-cart', settings: {} } ] } ] } ) );
		check( 'templates', 'a design for the cart page can be drafted, and previewed', ! cart.error && ! cart.data.dropped.length && /Your cart/.test( await html( cart.data.preview ) ), cart.text );
	}

	const lost = await call( 'save_draft', { title: 'MCP lost choice', elements: [ { elType: 'container', elements: [ { elType: 'widget', widgetType: 'posts', settings: { query_related_taxonomies: [ 'category', 'nonsense' ] } } ] } ] } );
	check( 'content', 'a choice that does not exist is named, not silently left out', /no such choice: nonsense/.test( JSON.stringify( lost.data?.ignored_settings ) ), lost.text );

	// The newest features are in the guide, and what it says is accepted.
	const guide = ( await call( 'get_format' ) ).text;
	check( 'guide', 'the guide says how to follow the site: global colors and fonts, its screen sizes, a light page', [ '__globals__', 'breakpoints', '_phone_lg', 'text in one Content Text' ].every( ( w ) => guide.includes( w ) ), [ '__globals__', 'breakpoints', '_phone_lg', 'text in one Content Text' ].filter( ( w ) => ! guide.includes( w ) ) );
	check( 'guide', 'the guide knows the newest features', [ 'rf_glass', 'item_look', 'image_names', 'pause_button', 'rf_copy', 'list_content' ].every( ( w ) => guide.includes( w ) ), [ 'rf_glass', 'item_look', 'image_names', 'pause_button', 'rf_copy', 'list_content' ].filter( ( w ) => ! guide.includes( w ) ) );
	const newest = await call( 'save_draft', { title: 'MCP newest features', elements: [
		{ elType: 'container', settings: { rf_glass: 'yes', rf_glass_tint: 'rgba(255,255,255,0.7)', rf_glass_blur: { unit: 'px', size: 20 }, rf_glass_solid: '#FFFFFF', rf_copy: 'yes', rf_copy_label: 'Copy this', background_background: 'gradient', background_color: '#FFEEDD', background_color_b: '#DDEEFF', background_gradient_angle: { unit: 'deg', size: 120 }, background_gradient_angle_mobile: { unit: 'deg', size: 180 } }, elements: [
			{ elType: 'widget', widgetType: 'nested-accordion', settings: { item_look: 'card', item_numbers: 'yes', items: [ { item_title: 'First' }, { item_title: 'Second' } ] }, elements: [ { elType: 'container', elements: [ heading( 'One' ) ] }, { elType: 'container', elements: [ heading( 'Two' ) ] } ] },
			{ elType: 'widget', widgetType: 'refraction-marquee', settings: { image_names: 'yes', pause_button: 'yes' } },
			{ elType: 'widget', widgetType: 'icon', settings: { link: { url: '#top' }, link_name: 'Back to top' } },
		] },
	] } );
	const newestHtml = newest.data?.preview ? await html( newest.data.preview ) : '';
	check( 'guide', 'every one of them is kept in a draft and reaches the page', ! newest.error && ! newest.data.ignored_settings.length && ! newest.data.dropped.length && /rf-glass-yes/.test( newestHtml ), newest.text );

	// What it looks like, on the site and in Edit Mode.
	browser = await chromium.launch( { executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
	for ( const [ name, width ] of [ [ 'desktop', 1280 ], [ 'phone', 390 ] ] ) {
		const p = await browser.newPage( { viewport: { width, height: 800 } } );
		await p.goto( resaved.data.preview );
		const wide = await p.evaluate( () => document.documentElement.scrollWidth - innerWidth );
		check( 'browser', `the changed draft shows at ${ name } width`, /Changed in place/.test( await p.textContent( 'body' ) ) && wide <= 0, wide );
		await p.screenshot( { path: join( SHOTS, `page-${ name }.png` ) } );
		await p.goto( header.preview );
		await p.screenshot( { path: join( SHOTS, `header-${ name }.png` ) } );
		await p.close();
	}
	const context = await browser.newContext( { viewport: { width: 1400, height: 900 } } );
	const editor = await context.newPage();
	const link = ( await call( 'open_editor', { id: header.id } ) ).data;
	await editor.goto( link.url, { timeout: 120000 } );
	await editor.waitForFunction( () => window.refraction?.documents?.getCurrent?.() && document.querySelector( '.refraction-panel-category' ), null, { timeout: 120000 } ).catch( () => null );
	const inEditor = await editor.frameLocator( '#refraction-preview-iframe' ).locator( '.refraction-widget-heading' ).first().textContent( { timeout: 30000 } ).catch( () => '' );
	check( 'browser', 'the drafted header opens in Edit Mode, its live detail shown', inEditor.includes( tagline ), inEditor );
	await editor.waitForTimeout( 1200 );
	await editor.screenshot( { path: join( SHOTS, 'header-editor.png' ) } );
} finally {
	await browser?.close();
	for ( const id of made.filter( Boolean ) ) { quiet( 'post', 'delete', String( id ), '--force' ); }
	quiet( 'eval', `foreach ( [ 'MCP check menu' ] as $m ) { wp_delete_nav_menu( $m ); } $t = get_term_by( 'name', 'MCP check topic', 'category' ); if ( $t ) { wp_delete_term( $t->term_id, 'category' ); }` );
	quiet( 'user', 'delete', 'mcp-check', '--yes', '--reassign=1' );
	rmSync( MU, { force: true } );
}
console.log( failures ? `\n${ failures } FAILED` : '\nAll MCP checks passed' );
process.exit( failures ? 1 : 0 );

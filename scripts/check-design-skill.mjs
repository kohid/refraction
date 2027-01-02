#!/usr/bin/env node
/**
 * Guards the one design skill (.claude/skills/refraction-design): its links open, and every tool, widget, setting and
 * template type it names is one the site's MCP server really has. Run after a tool, widget or setting is renamed.
 * Environment as scripts/claude/refraction-mcp.mjs, on a test site with Refraction Pro and WooCommerce. Changes
 * nothing except two drafts of its own (a header and a popup).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const skill = '.claude/skills/refraction-design';
const call = ( tool, args = {} ) => execFileSync( 'node', [ 'scripts/claude/refraction-mcp.mjs', 'call', tool, JSON.stringify( args ) ], { encoding: 'utf8', maxBuffer: 1e8 } );
let failures = 0;
const check = ( name, missing ) => {
	failures += missing.length ? 1 : 0;
	console.log( `${ missing.length ? 'FAIL' : 'ok  ' }  ${ name }${ missing.length ? `: ${ missing.join( ', ' ) }` : '' }` );
};

const main = readFileSync( join( skill, 'SKILL.md' ), 'utf8' );
const text = main + readdirSync( join( skill, 'references' ) ).map( ( f ) => readFileSync( join( skill, 'references', f ), 'utf8' ) ).join( '\n' );
const named = ( pattern ) => [ ...new Set( [ ...text.matchAll( pattern ) ].map( ( m ) => m[ 1 ] ) ) ];

const [ , name, description ] = main.match( /^---\nname: (.+)\ndescription: (.+)\n---\n/ ) ?? [];
check( 'name matches its folder, description starts with "Use when" and fits', 'refraction-design' === name && /^Use when /.test( description ) && description.length <= 1024 ? [] : [ 'front matter' ] );
check( 'every file it links to is there', [ ...text.matchAll( /\]\(([^)#]+)\)/g ) ].map( ( m ) => m[ 1 ] ).filter( ( f ) => ! /^https?:/.test( f ) && ! existsSync( join( skill, f ) ) ) );

const tools = execFileSync( 'node', [ 'scripts/claude/refraction-mcp.mjs', 'tools' ], { encoding: 'utf8' } );
check( 'tools', named( /`((?:get|list|save|edit|copy|open|answer|decline|propose|upload)_[a-z_]+)`/g ).filter( ( t ) => ! new RegExp( `\\b${ t }\\b` ).test( tools ) ) );

const types = JSON.parse( call( 'get_site' ) ).template_types;
const list = [ 'header', 'footer', 'section', 'popup', 'single', 'archive', 'search-results', 'error-404', 'loop-item', 'product-archive', 'product', 'cart', 'checkout', 'purchase-summary', 'my-account', 'rfb-form', 'dashboard', 'user-profile' ];
check( 'template types', list.filter( ( t ) => ! types.includes( t ) || ! text.includes( `\`${ t }\`` ) ) );

const draft = ( type ) => JSON.parse( call( 'save_draft', { type, title: `Design skill check: ${ type }`, elements: [ { elType: 'container', settings: {}, elements: [ { elType: 'widget', widgetType: 'heading', settings: { title: type } } ] } ] } ) ).id;
const [ header, popup ] = [ draft( 'header' ), draft( 'popup' ) ];
const widgets = [ call( 'list_widgets' ), call( 'list_widgets', { id: header } ) ].join( '\n' );
const wanted = [ ...named( /`((?:refraction|rfb|image|icon|blog|loop)-[a-z-]+[a-z])`/g ), ...named( /`(-(?:search|filters|categories|cart-button))`/g ).map( ( w ) => `refraction-store${ w }` ) ].filter( ( w ) => 'refraction-design' !== w && ! list.includes( w ) );
check( `widgets (${ wanted.length })`, wanted.filter( ( w ) => ! new RegExp( `(^|[^a-z-])${ w }([^a-z-]|$)`, 'm' ).test( widgets ) ) );

const settings = [ call( 'get_widget_controls', { widgets: [ 'container', 'heading', 'nested-accordion', 'icon', 'refraction-profile-card', 'refraction-user-name' ] } ), call( 'get_format' ), call( 'get_format', { id: header } ), call( 'get_format', { id: popup } ) ].join( '\n' );
const names = [ ...named( /`((?:rf|rp)_[a-z_]+\*?)[`"]/g ), ...named( /`((?:item|background|typography|border|grid|link|out)_[a-z_]+\*?)[`:]/g ) ];
// A group's fields are listed once, without the group's name: "typography: ...; font_family:font*".
const inGroup = ( n ) => { const [ , group, field ] = n.match( /^(typography|background|border)_([a-z_]+)$/ ) ?? []; return !! group && new RegExp( `^${ group }: (?:.*; )?${ field }:`, 'm' ).test( settings ); };
check( `settings (${ names.length })`, names.map( ( n ) => n.replace( '*', '' ) ).filter( ( n ) => ! settings.includes( n ) && ! inGroup( n ) ) );

console.log( failures ? `${ failures } failed` : 'All passed' );
process.exit( failures ? 1 : 0 );

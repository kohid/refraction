#!/usr/bin/env node
/**
 * CSS class collisions between widgets (0.171.0): every widget stylesheet in build/assets/css (widget-*.min.css, not the
 * -rtl copies) is read, and a class that two different widgets' stylesheets both style is reported. The
 * editor loads every widget's CSS at once, so a shared class name (Ring Diagram's and Record Details' `.rf-rd__inner`)
 * hides or restyles another widget in Edit Mode, and on any page that holds both.
 *
 * Classes every widget may share on purpose are allowed: the core `refraction-*` classes, the shared parts
 * (`rf-part*`) and the record pieces of the Records widgets (`rf-rec-*`), listed in ALLOWED.
 *
 * Usage: node scripts/check-css-collisions.mjs [--dir build/assets/css]
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const DIR = arg( 'dir', 'build/assets/css' );
const ALLOWED = [ /^refraction-/, /^e-/, /^rf-part/, /^rf-rec-/, /^rficon/, /^swiper/, /^is-/, /^has-/ ];

// Shared on purpose, and only between these files: Timed Slides is built on Card Motion's Timed cards look (`.rf-tco`,
// see timed-slides.php), and Organic FX's grain layer (`.rf-wgrain`) is placed by the widgets that use it.
const SHARED = [
	{ re: /^rf-tco/, files: [ 'card-motion', 'timed-slides' ] },
	{ re: /^rf-wgrain/, files: [ 'organic-fx', 'interactions', 'showcase-wheel' ] },
	// The layer behind a whole page: one partial (_page-back.scss) in both, as either can be there without the other.
	{ re: /^rf-page-back$/, files: [ 'live-background', 'organic-fx' ] },
	// Skeleton loading draws the loading part of these widgets as a skeleton (modules/skeleton).
	{ re: /^rf-(cal-(month|agenda|loader)|rt__scroll|rdt__inner|rf__inner)$/, files: [ 'events', 'records-dashboard', 'skeleton' ] },
];

const owners = new Map();

for ( const file of readdirSync( DIR ) ) {
	if ( ! /^widget-.+\.min\.css$/.test( file ) || /-rtl\.min\.css$/.test( file ) ) {
		continue;
	}

	// One stylesheet can serve several widgets (records-dashboard): the file is the owner.
	const owner = file.replace( /^widget-|\.min\.css$/g, '' );
	const css = readFileSync( join( DIR, file ), 'utf8' ).replace( /\/\*[\s\S]*?\*\//g, '' );

	for ( const [ , name ] of css.matchAll( /\.(-?[_a-zA-Z][\w-]*)/g ) ) {
		if ( ALLOWED.some( ( re ) => re.test( name ) ) ) {
			continue;
		}

		if ( ! owners.has( name ) ) {
			owners.set( name, new Set() );
		}

		owners.get( name ).add( owner );
	}
}

// A class styled by two files where one only refers to the other's (a module styling a core widget's inside) is
// still a clash for our own `rf-` names: those must belong to one widget.
const shared = ( name, files ) => SHARED.some( ( rule ) => rule.re.test( name ) && [ ...files ].every( ( f ) => rule.files.includes( f ) ) );
const clashes = [ ...owners ].filter( ( [ name, files ] ) => files.size > 1 && /^rf-/.test( name ) && ! shared( name, files ) );

for ( const [ name, files ] of clashes ) {
	console.log( `FAIL  .${ name } is styled by ${ [ ...files ].join( ', ' ) }` );
}

console.log( clashes.length ? `\n${ clashes.length } class collision(s)` : `ok    no rf- class is styled by two widget stylesheets (${ owners.size } classes)` );
process.exit( clashes.length ? 1 : 0 );

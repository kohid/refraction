#!/usr/bin/env node
/**
 * Which settings groups and sections open and close, and which are always shown (pure logic, no site needed).
 *
 * Usage: node scripts/test-section-size.mjs
 */
import { groupsOf, openSections, sized, tallGroups } from '../assets/dev/js/editor/regions/panel/pages/section-size.js';

let failures = 0;
const check = ( name, got, want ) => {
	const pass = JSON.stringify( got ) === JSON.stringify( want );
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass ? '' : ` -- got ${ JSON.stringify( got ) }, want ${ JSON.stringify( want ) }` }` );
};
const c = ( name, type = 'select', more = {} ) => ( { name, type, ...more } );
const many = ( n, prefix ) => Array.from( { length: n }, ( _, i ) => c( prefix + i ) );
const shown = ( control ) => ! control.off;
const tall = ( controls ) => tallGroups( controls, shown );

const duotone = [ c( 'duo', 'heading' ), c( 'second', 'color', { description: 'For duotone icons' } ), c( 'opacity', 'slider' ) ];
check( 'Duotone is three rows', groupsOf( duotone, shown )[ 1 ].rows, 3 );
check( 'a long section with one small group: nothing opens and closes', tall( [ ...many( 13, 'b' ), ...duotone ] ), [] );
check( 'only the tall groups get an arrow', tall( [ ...many( 3, 'a' ), c( 'big', 'heading' ), ...many( 9, 'b' ), ...duotone ] ), [ 'big' ] );
check( 'the settings before the first heading get one too when they are tall and another group is', tall( [ ...many( 10, 'a' ), c( 'big', 'heading' ), ...many( 9, 'b' ) ] ), [ '', 'big' ] );
check( 'six rows are small, seven are tall', [ tall( [ ...many( 6, 'a' ), c( 'h', 'heading' ), ...many( 6, 'b' ) ] ), tall( [ ...many( 6, 'a' ), c( 'h', 'heading' ), ...many( 7, 'b' ) ] ) ], [ [], [ 'h' ] ] );
check( 'an icon picker drawn as a row of buttons is one row, a large one four', sized( [ c( 'i', 'icons', { skin: 'inline' } ), c( 'j', 'icons' ) ], shown ).map( ( s ) => s.rows ), [ 1, 4 ] );
check( 'an empty list is one row, a filled one up to four', sized( [ c( 'l', 'repeater', { default: [] } ), c( 'm', 'repeater', { default: [ {}, {}, {}, {}, {} ] } ) ], shown ).map( ( s ) => s.rows ), [ 1, 4 ] );
check( 'a popover is one row: its button', sized( [ c( 'type', 'popover_toggle' ), c( 'x', 'slider', { popover: { start: true } } ), c( 'y' ), c( 'z', 'select', { popover: { end: true } } ), c( 'after' ) ], shown ).map( ( s ) => s.control.name ), [ 'type', 'after' ] );
check( 'other screen sizes and settings hidden by a condition take no room', sized( [ c( 'w', 'slider', { responsive: { max: 'desktop' } } ), c( 'w_mobile', 'slider', { responsive: { max: 'mobile' } } ), c( 'no', 'text', { off: true } ) ], shown ).map( ( s ) => s.control.name ), [ 'w' ] );
check( 'of Normal and Hover only the first is counted, and a heading inside does not split', groupsOf( [ c( 'tabs', 'tabs' ), c( 'n', 'tab', { tabs_wrapper: 'tabs' } ), c( 'h', 'heading', { tabs_wrapper: 'tabs', inner_tab: 'n' } ), c( 'color', 'color', { tabs_wrapper: 'tabs', inner_tab: 'n' } ), c( 'color2', 'color', { tabs_wrapper: 'tabs', inner_tab: 'o' } ) ], shown ).map( ( g ) => g.rows ), [ 3 ] );
check( 'small sections stay open, tall and empty ones do not', openSections( [ { name: 'item', rows: 8 }, { name: 'title', rows: 3 }, { name: 'none', rows: 0 }, { name: 'meta', rows: 4 } ] ), [ 'title', 'meta' ] );
check( 'a short section stays one list, whatever its groups', tall( [ c( 'a' ), c( 'h', 'heading' ), ...many( 9, 'b' ) ] ), [] );
check( 'extras that are off until wanted stay closed', openSections( [ { name: 'section_effects', rows: 4 }, { name: 'section_rf_float', rows: 2 }, { name: '_section_masking', rows: 1 }, { name: 'section_title', rows: 3 } ] ), [ 'section_title' ] );
check( 'a small section with a switch that makes it long opens and closes', openSections( [ { name: 'box', rows: 2, grown: 20 }, { name: 'title', rows: 3, grown: 6 } ] ), [ 'title' ] );
check( 'not without end: later small sections close again', openSections( Array.from( { length: 8 }, ( _, i ) => ( { name: 's' + i, rows: 4 } ) ) ).length, 4 );

console.log( failures ? `\n${ failures } FAILED` : '\nAll checks passed' );
process.exit( failures ? 1 : 0 );

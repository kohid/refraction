#!/usr/bin/env node
/**
 * What the plugin's package holds (run after a build: reads build/ and dist/refraction.zip):
 * - every editor package something in the plugin can load, with what it needs, and none of the others;
 * - scripts and styles once (minified), no old browser fonts, no icon data twice;
 * - nothing in PHP asks for a file that was left out; the zip stays under its limit.
 *
 * Usage: node scripts/test-package.mjs
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { globSync } from 'glob';

import { BUILD_DIR, ROOT } from './vite/shared/paths.mjs';
import { SHIPPED_PACKAGES } from './vite/shared/shipped-files.mjs';

const LIMIT_MB = 22;
let failures = 0;
const check = ( name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 900 ) }` }` );
};
const read = ( file ) => readFileSync( join( ROOT, file ), 'utf8' );
const quoted = ( text ) => [ ...text.matchAll( /'([a-z0-9-]+)'/g ) ].map( ( m ) => m[ 1 ] );

// The packages PHP names: always loaded, added by a module, or registered for wp-admin and the app.
const loader = read( 'core/editor/loader/editor-loader.php' );
const asked = new Set( quoted( loader.match( /const EXTENSIONS = \[([^\]]+)\]/ )[ 1 ] ) );
for ( const name of [ 'APP_PACKAGE', 'ENV_PACKAGE' ] ) {
	asked.add( loader.match( new RegExp( `const ${ name } = '([^']+)'` ) )[ 1 ] );
}
for ( const file of globSync( '{core,includes,modules,app}/**/*.php', { cwd: ROOT, ignore: '**/node_modules/**' } ) ) {
	const text = read( file );
	if ( /editor\/v[12]\/packages'/.test( text ) ) {
		const list = text.match( /PACKAGES = \[([^\]]+)\]/ );
		check( `${ file } lists the packages it adds`, !! list );
		quoted( list?.[ 1 ] || '' ).forEach( ( name ) => asked.add( name ) );
	}
	for ( const m of text.matchAll( /(?:Collection::make\(|foreach \() \[ ([^\]]+) \](?= as \$package| \)\s*->each\( function\( \$package)/g ) ) {
		quoted( m[ 1 ] ).forEach( ( name ) => asked.add( name ) );
	}
	for ( const m of text.matchAll( /'refraction-v2-([a-z0-9-]+)'/g ) ) {
		asked.add( m[ 1 ] );
	}
}
const missing = [ ...asked ].filter( ( name ) => ! SHIPPED_PACKAGES.includes( name ) );
check( 'every package PHP asks for is on the shipped list', 0 === missing.length, missing.join( ', ' ) );

const packagesDir = join( BUILD_DIR, 'assets/js/packages' );
const shipped = readdirSync( packagesDir );
const broken = [];
for ( const name of shipped ) {
	const deps = [ ...readFileSync( join( packagesDir, name, `${ name }.asset.php` ), 'utf8' ).matchAll( /'refraction-v2-([a-z0-9-]+)'/g ) ].map( ( m ) => m[ 1 ] );
	broken.push( ...deps.filter( ( dep ) => ! shipped.includes( dep ) ).map( ( dep ) => `${ name } needs ${ dep }` ) );
	if ( ! existsSync( join( packagesDir, name, `${ name }.min.js` ) ) ) {
		broken.push( `${ name } has no script` );
	}
}
check( 'every shipped package is whole and has what it needs', 0 === broken.length, broken.join( '; ' ) );
check( 'the listed packages are in the package', SHIPPED_PACKAGES.every( ( name ) => shipped.includes( name ) ), SHIPPED_PACKAGES.filter( ( name ) => ! shipped.includes( name ) ).join( ', ' ) );
const unused = [ 'twing', 'editor-mcp', 'refraction-mcp-common', 'editor-controls', 'editor-canvas' ].filter( ( name ) => shipped.includes( name ) );
check( 'libraries nothing loads stay out (Twing, MCP, rich text)', 0 === unused.length, unused.join( ', ' ) );

const files = globSync( '**', { cwd: BUILD_DIR, nodir: true, posix: true } );
const set = new Set( files );
const twice = files.filter( ( file ) => /^assets\/.*(?<!\.min)\.(js|css)$/.test( file ) && set.has( file.replace( /\.(js|css)$/, '.min.$1' ) ) );
check( 'scripts and styles are in once, minified', 0 === twice.length, `${ twice.length }: ${ twice.slice( 0, 5 ).join( ', ' ) }` );
const old = files.filter( ( file ) => /font-awesome\/(web)?fonts\/.*\.(eot|svg|otf)$/.test( file ) );
check( 'no fonts for browsers that are gone (eot, svg, otf)', 0 === old.length, old.join( ', ' ) );
const icons = files.filter( ( file ) => /^assets\/lib\/(solar|phosphor)\/.*\.php$/.test( file ) );
check( 'icon data is in once', 0 === icons.length, icons.join( ', ' ) );

// A path written in PHP with its extension must be in the package (but the file Utils::is_script_debug() looks for).
const gone = [];
for ( const file of files.filter( ( f ) => /^(core|includes|modules|app)\/.*\.php$/.test( f ) ) ) {
	const text = readFileSync( join( BUILD_DIR, file ), 'utf8' );
	for ( const m of text.matchAll( /REFRACTION_ASSETS_(?:URL|PATH) \. '([^'$]+\.(?:js|css|json|php|svg|woff2?))[?']/g ) ) {
		if ( ! set.has( `assets/${ m[ 1 ] }` ) && 'includes/utils.php: js/editor.js' !== `${ file }: ${ m[ 1 ] }` ) {
			gone.push( `${ file }: ${ m[ 1 ] }` );
		}
	}
}
check( 'no PHP asks for a file that is not in the package', 0 === gone.length, gone.join( '; ' ) );

const zip = join( ROOT, 'dist/refraction.zip' );
const mb = existsSync( zip ) ? statSync( zip ).size / 1048576 : 0;
check( `the zip is under ${ LIMIT_MB } MB`, mb > 5 && mb < LIMIT_MB, `${ mb.toFixed( 1 ) } MB` );
console.log( `\nzip ${ mb.toFixed( 1 ) } MB, ${ files.length } files, ${ shipped.length } editor packages; ${ failures ? `${ failures } failed` : 'all passed' }` );
process.exit( failures ? 1 : 0 );

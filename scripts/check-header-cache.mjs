#!/usr/bin/env node
/**
 * A header keeps its scripts for every visitor, not only the first one after it is saved.
 *
 * The header is drawn before anything has set up WordPress's script list. The header's saved cache once
 * noted "no scripts" then, so a Sticky container stuck for the first visitor and never again. Runs with a block theme
 * and with a classic one; the site's own theme is put back.
 *
 *   node scripts/check-header-cache.mjs --site DIR --port N
 */
import { execFileSync } from 'node:child_process';

const arg = ( name, fallback ) => {
	const at = process.argv.indexOf( '--' + name );

	return at > -1 ? process.argv[ at + 1 ] : fallback;
};
const SITE = arg( 'site', '/tmp/refraction-site' );
const BASE = 'http://127.0.0.1:' + arg( 'port', '8777' );
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', '/tmp/rsite-dl/wpcli.phar', `--path=${ SITE }/wordpress`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } );
const php = ( code ) => wp( 'eval', `wp_set_current_user( 1 ); echo '<<<'; ${ code }` ).split( '<<<' ).pop().trim();
let failed = 0;
const check = ( name, ok, got ) => {
	failed += ok ? 0 : 1;
	console.log( `${ ok ? 'ok  ' : 'FAIL' }  ${ name }${ ok ? '' : ' -- ' + JSON.stringify( got ) }` );
};

const elements = [ {
	id: 'hcrow01', elType: 'container', settings: { rf_sticky: 'top' }, elements: [
		{ id: 'hcword1', elType: 'widget', widgetType: 'heading', settings: { title: 'Kept header' }, elements: [] },
	],
} ];
const before = php( 'echo get_stylesheet();' );
let ids = [];

try {
	for ( const [ kind, theme ] of [ [ 'block theme', 'twentytwentyfive' ], [ 'classic theme', 'twentytwentyone' ] ] ) {
		if ( 'yes' !== php( `echo wp_get_theme( '${ theme }' )->exists() ? 'yes' : 'no';` ) ) {
			wp( 'theme', 'install', theme );
		}

		php( `switch_theme( '${ theme }' );` );
		ids = php( `$d = Refraction\\Plugin::$instance->documents->create( 'header', [ 'post_title' => 'Header cache', 'post_status' => 'publish' ] );
			$d->save( [ 'elements' => json_decode( base64_decode( '${ Buffer.from( JSON.stringify( elements ) ).toString( 'base64' ) }' ), true ), 'settings' => [ 'post_status' => 'publish', 'refraction_display_conditions' => [ 'include/general' ] ] ] );
			echo $d->get_main_id() . ' ' . wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Header cache page', 'post_content' => 'Words' ] );` ).split( ' ' );

		const visits = [];

		for ( let i = 0; i < 3; i++ ) {
			const html = await ( await fetch( `${ BASE }/?page_id=${ ids[ 1 ] }` ) ).text();

			visits.push( { header: html.includes( 'data-rf-sticky' ), script: /js\/sticky-frontend/.test( html ), style: /motion-effects\/frontend/.test( html ) } );
		}

		check( `${ kind }: the header is on the page`, visits.every( ( v ) => v.header ), visits );
		check( `${ kind }: every visitor gets the header's script`, visits.every( ( v ) => v.script ), visits );
		check( `${ kind }: every visitor gets the header's stylesheet`, visits.every( ( v ) => v.style ), visits );
		php( `foreach ( [ ${ ids.join( ', ' ) } ] as $id ) { wp_delete_post( $id, true ); }` );
		ids = [];
	}
} finally {
	if ( ids.length ) {
		php( `foreach ( [ ${ ids.join( ', ' ) } ] as $id ) { wp_delete_post( $id, true ); }` );
	}

	php( `switch_theme( '${ before }' );` );
}

console.log( failed ? `\n${ failed } failed` : '\nAll passed' );
process.exit( failed ? 1 : 0 );

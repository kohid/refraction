#!/usr/bin/env node
/**
 * Clearing the cache (also done by every plugin update) must never leave a page without its styles: a page opened just
 * before asks for its files just after, and a file that is noted but gone from the disk is made again.
 *
 * Usage: node scripts/check-css-after-clear.mjs --site DIR
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const SITE = process.argv[ process.argv.indexOf( '--site' ) + 1 ];
const php = ( code ) => JSON.parse( execFileSync( 'php', [ '-d', 'memory_limit=1G', '/tmp/rsite-dl/wpcli.phar', `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', 'eval', code ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ).match( /@@(.*)@@/s )[ 1 ] );
let failures = 0;
const check = ( name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass ? '' : ` -- ${ JSON.stringify( evidence ).slice( 0, 300 ) }` }` );
};
const P = 'use Refraction\\Plugin; use Refraction\\Core\\Files\\CSS\\Post; $front = fn() => Plugin::$instance->frontend->get_frontend_file( "frontend.min.css" ); $say = fn( $v ) => print "@@" . json_encode( $v ) . "@@"; ';

const { id } = php( `${ P } $id = wp_insert_post( [ "post_type" => "page", "post_status" => "publish", "post_title" => "CSS after clear" ] ); update_post_meta( $id, "_refraction_edit_mode", "builder" ); update_post_meta( $id, "_refraction_template_type", "wp-page" ); update_post_meta( $id, "_refraction_data", wp_slash( wp_json_encode( [ [ "id" => "css0001", "elType" => "container", "isInner" => false, "settings" => [ "background_background" => "classic", "background_color" => "#123456" ], "elements" => [] ] ] ) ) ); $say( [ "id" => $id ] );` );
const POST = `$post = Post::create( ${ id } ); `;
const state = `$say( [ "front" => is_file( $f->get_path() ) ? filesize( $f->get_path() ) : 0, "post" => is_file( $post->get_path() ) ? file_get_contents( $post->get_path() ) : "", "left" => count( glob( dirname( $post->get_path() ) . "/*.tmp*" ) ) ] );`;

try {
	let s = php( `${ P }${ POST } $f = $front(); $post->enqueue(); ${ state }` );
	check( 'the files are made', 50000 < s.front && /123456/.test( s.post ), s );

	s = php( `${ P }${ POST } $f = $front(); $post->enqueue(); Plugin::$instance->files_manager->clear_cache(); ${ state }` );
	check( 'after clearing, an open page still finds its files', 50000 < s.front && /123456/.test( s.post ), s );

	s = php( `${ P } $say( [ "noted" => (bool) $GLOBALS["wpdb"]->get_var( "SELECT COUNT(*) FROM {$GLOBALS["wpdb"]->postmeta} WHERE post_id = ${ id } AND meta_key = '_refraction_css'" ), "front" => (bool) get_option( "refraction-custom-breakpoints-files" ) ] );`.replace( `'_refraction_css'`, `'_refraction_css'` ) );
	check( 'and they are noted as old', ! s.noted && ! s.front, s );

	s = php( `${ P }${ POST } file_put_contents( $post->get_path(), "old" ); $f = $front(); $post->enqueue(); ${ state }` );
	check( 'the next visit writes them anew', /123456/.test( s.post ) && 0 === s.left, s );

	s = php( `${ P }${ POST } $f = $front(); unlink( $f->get_path() ); unlink( $post->get_path() ); ${ state }` );
	check( '(files taken away, still noted)', 0 === s.front && '' === s.post, s );
	s = php( `${ P }${ POST } $f = $front(); $post->enqueue(); ${ state }` );
	check( 'a noted file that is gone is made again', 50000 < s.front && /123456/.test( s.post ), { front: s.front, post: s.post } );

	s = php( `${ P }${ POST } $f = $front(); wp_delete_post( ${ id }, true ); ${ state }` );
	check( 'the file of a deleted page goes with it', '' === s.post, s );
} catch ( error ) {
	check( 'the check itself', false, error.message );
}
console.log( failures ? `${ failures } failed` : 'All passed' );
process.exit( failures ? 1 : 0 );

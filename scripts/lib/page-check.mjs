/**
 * What the browser checks share: a test page on a SQLite test site, signed-in Edit Mode, and the ok / FAIL lines.
 *
 *   const t = kit( 'content-text-rows' );  // reads --site, --port, --shots
 *   await t.run( async () => { const id = t.page( [ ... ] ); ... } );
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );

const CHROMIUM = '/opt/pw-browsers/chromium'; // The cloud container's own; elsewhere Playwright finds its browser.

export const px = ( size ) => ( { unit: 'px', size } );
export const dim = ( n ) => ( { unit: 'px', top: String( n ), right: String( n ), bottom: String( n ), left: String( n ), isLinked: true } );
export const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );
export const box = ( id, elements, settings = {} ) => ( { id, elType: 'container', settings, elements } );
export const widget = ( id, widgetType, settings = {}, elements = [] ) => ( { id, elType: 'widget', widgetType, settings, elements } );

export function kit( name ) {
	const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
	const base = `http://127.0.0.1:${ arg( 'port', '9190' ) }`;
	const shots = arg( 'shots', `/tmp/${ name }-shots` );
	const made = [];
	const ends = [];
	let failures = 0;
	let browser;

	mkdirSync( shots, { recursive: true } );

	const t = {
		base,
		errors: [],
		check( area, what, pass, evidence = '' ) {
			failures += pass ? 0 : 1;
			console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ what }${ pass ? '' : ` -- ${ ( 'string' === typeof evidence ? evidence : JSON.stringify( evidence ) ).slice( 0, 700 ) }` }` );
		},
		// The last line of what the PHP echoes (WordPress may print notices before it).
		php: ( code ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' ), `--path=${ join( arg( 'site', '/tmp/rf-site' ), 'wordpress' ) }`, '--allow-root', 'eval', code ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ).trim().split( '\n' ).pop(),
		page( elements ) {
			const id = t.php( `$id = wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Check ${ name }' ] );
				foreach ( [ '_refraction_edit_mode' => 'builder', '_refraction_template_type' => 'wp-page', '_wp_page_template' => 'refraction_canvas' ] as $k => $v ) { update_post_meta( $id, $k, $v ); }
				update_post_meta( $id, '_refraction_data', wp_slash( base64_decode( '${ Buffer.from( JSON.stringify( elements ) ).toString( 'base64' ) }' ) ) );
				echo $id;` );
			made.push( id );
			return id;
		},
		/** Site Settings for the time of the check; put back at the end, whatever happens. */
		siteSettings( code ) {
			const before = t.php( `$k = get_option( 'refraction_active_kit' ); $s = get_post_meta( $k, '_refraction_page_settings', true ); echo base64_encode( serialize( $s ) ); ${ code } update_post_meta( $k, '_refraction_page_settings', $s ); \\Refraction\\Plugin::$instance->files_manager->clear_cache();` );
			ends.push( () => t.php( `update_post_meta( get_option( 'refraction_active_kit' ), '_refraction_page_settings', unserialize( base64_decode( '${ before }' ) ) ); \\Refraction\\Plugin::$instance->files_manager->clear_cache(); echo 1;` ) );
		},
		shot: ( target, file ) => target.screenshot( { path: join( shots, file + '.png' ) } ),
		async tab( options = {} ) {
			const p = await ( await browser.newContext( { viewport: { width: 1440, height: 900 }, ...options } ) ).newPage();
			p.on( 'pageerror', ( e ) => t.errors.push( e.message ) );
			return p;
		},
		async site( id, options ) {
			const p = await t.tab( options );
			await p.goto( `${ base }/?page_id=${ id }`, { waitUntil: 'load' } );
			return p;
		},
		/** Edit Mode of a page: { p, frame, set( id, settings ), open( id, tab ) }. */
		async editor( id, options ) {
			const p = await t.tab( options );
			await p.goto( base + '/wp-login.php' );
			await p.fill( '#user_login', 'admin' );
			await p.fill( '#user_pass', 'admin' );
			await p.click( '#wp-submit' );
			await p.waitForLoadState( 'domcontentloaded' );
			await p.goto( `${ base }/wp-admin/post.php?post=${ id }&action=refraction`, { timeout: 90000, waitUntil: 'domcontentloaded' } );
			await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 90000 } );
			await sleep( 2500 );
			return {
				p,
				frame: p.frames().find( ( f ) => /refraction-preview/.test( f.url() ) ),
				async set( el, settings ) {
					await p.evaluate( ( [ i, s ] ) => {
						$e.run( 'document/elements/settings', { container: refraction.getContainer( i ), settings: s } );
					}, [ el, settings ] );
					await sleep( 900 );
				},
				async open( el, tab = 'content' ) {
					await p.evaluate( ( [ i, page ] ) => {
						const c = refraction.getContainer( i );
						$e.run( 'document/elements/select', { container: c } );
						$e.run( 'panel/editor/open', { model: c.model, view: c.view } );
						$e.route( 'panel/editor/' + page, { model: c.model, view: c.view } );
					}, [ el, tab ] );
					await sleep( 1000 );
				},
			};
		},
		async run( body ) {
			try {
				browser = await chromium.launch( { executablePath: existsSync( CHROMIUM ) ? CHROMIUM : undefined } );
				await body();
				t.check( 'page', 'no script errors', ! t.errors.length, t.errors );
			} catch ( e ) {
				t.check( 'check', 'ran to its end', false, e.message );
			} finally {
				await browser?.close();
				ends.forEach( ( end ) => end() );
				made.length && t.php( `foreach ( [ ${ made.join( ',' ) } ] as $id ) { wp_delete_post( $id, true ); } echo 1;` );
			}
			console.log( failures ? `${ failures } failed` : 'all passed' );
			process.exit( failures ? 1 : 0 );
		},
	};

	return t;
}

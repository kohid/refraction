#!/usr/bin/env node
/**
 * A linked title keeps the typeface set on its own widget when Site Settings > Typography > Link has a typeface
 * (0.218.0; found on a site whose links are set: the panel's choice did nothing on a Heading with a link; every widget's
 * titles and a heading in a text since 0.218.1).
 * Desktop and phone. The Site Settings of the test site are put back at the end.
 *
 * Usage: node scripts/check-linked-titles.mjs --site /tmp/some-site --port 8777   (the site's server is running)
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-links-site' );
const PORT = arg( 'port', '8777' );
const PHP = join( SITE, 'linked-titles.php' );
let failures = 0;
const check = ( name, pass, evidence = '' ) => {
	if ( ! pass ) { failures++; }
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ name }${ pass ? '' : ` -- ${ evidence }` }` );
};
const wp = ( code ) => {
	writeFileSync( PHP, `<?php\n${ code }` );
	return execFileSync( 'php', [ '-d', 'memory_limit=1G', arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' ), '--allow-root', `--path=${ join( SITE, 'wordpress' ) }`, 'eval-file', PHP ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } );
};

const type = ( p, font, extra = {} ) => ( { [ `${ p }_typography` ]: 'custom', [ `${ p }_font_family` ]: font, [ `${ p }_font_weight` ]: '900', [ `${ p }_letter_spacing` ]: { unit: 'px', size: 3 }, ...extra } );
const link = { url: '#' };
const widgets = [
	[ 'Heading', 'heading', { title: 'Linked heading', link, ...type( 'typography', 'Georgia' ) }, '.refraction-heading-title a' ],
	[ 'Content Text', 'content-text', { blocks: [ { _id: 'aaaaaa1', type: 'heading', title: 'Linked block', tag: 'h2', link } ], ...type( 'hd_typography', 'Georgia' ) }, '.rf-ctx-heading a' ],
	[ 'Icon Box', 'icon-box', { title_text: 'Linked box', link, ...type( 'title_typography', 'Georgia' ) }, '.refraction-icon-box-title a' ],
	[ 'Image Box', 'image-box', { title_text: 'Linked picture', link, ...type( 'title_typography', 'Georgia' ) }, '.refraction-image-box-title a' ],
	[ 'Blog Posts', 'blog-posts', { layout: 'cards', query_posts_per_page: 1, ...type( 'title_typography', 'Georgia' ) }, '.rf-blog--cards .rf-blog-post__title a' ],
	[ 'Blog Posts with a div as its title tag', 'blog-posts', { layout: 'list', title_tag: 'div', query_posts_per_page: 1, ...type( 'title_typography', 'Georgia' ) }, '.rf-blog--list .rf-blog-post__title a' ],
	[ 'Posts', 'posts', { query_posts_per_page: 1, ...type( 'title_typography', 'Georgia' ) }, '.refraction-post__title a' ],
	[ 'Author Box', 'theme-author-box', { show_name: 'yes', name_link: 'yes', name_tag: 'div', ...type( 'name_typography', 'Georgia' ) }, '.refraction-theme-author__name a' ],
	[ 'Text Editor', 'text-editor', { editor: '<h2 style="font:900 30px Georgia;letter-spacing:3px"><a href="#">Linked words</a></h2>' }, '.refraction-widget-text-editor h2 a' ],
];
const data = [ { id: 'c000001', elType: 'container', isInner: false, settings: {}, elements: widgets.map( ( [ , widgetType, settings ], i ) => ( { id: `w0000${ String( i ).padStart( 2, '0' ) }`, elType: 'widget', widgetType, settings, elements: [] } ) ) } ];

let browser;
let id = 0;
try {
	id = wp( `
		$kit = \\Refraction\\Plugin::$instance->kits_manager->get_active_id();
		update_option( 'rf_links_kit_before', get_post_meta( $kit, '_refraction_page_settings', true ) );
		$s = (array) get_post_meta( $kit, '_refraction_page_settings', true );
		update_post_meta( $kit, '_refraction_page_settings', [ 'link_normal_typography_typography' => 'custom', 'link_normal_typography_font_family' => 'Courier New', 'link_normal_typography_font_weight' => '400' ] + $s );
		$id = wp_insert_post( [ 'post_title' => 'Linked titles', 'post_type' => 'page', 'post_status' => 'publish', 'post_author' => 1 ] );
		foreach ( [ '_refraction_edit_mode' => 'builder', '_refraction_template_type' => 'wp-page', '_wp_page_template' => 'refraction_canvas', '_refraction_version' => REFRACTION_VERSION ] as $k => $v ) { update_post_meta( $id, $k, $v ); }
		update_post_meta( $id, '_refraction_data', wp_slash( '${ JSON.stringify( data ) }' ) );
		\\Refraction\\Plugin::$instance->files_manager->clear_cache();
		echo '@' . $id . '@';` ).match( /@(\d+)@/ )[ 1 ];
	browser = await chromium.launch( { executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium' } );
	for ( const width of [ 1280, 390 ] ) {
		const page = await browser.newPage( { viewport: { width, height: 900 } } );
		await page.goto( `http://127.0.0.1:${ PORT }/?page_id=${ id }`, { waitUntil: 'load' } );
		for ( const [ name, , , selector ] of widgets ) {
			const got = await page.evaluate( ( s ) => {
				const a = document.querySelector( s );
				const c = a && getComputedStyle( a );
				return c ? `${ c.fontFamily.split( ',' )[ 0 ] } ${ c.fontWeight } ${ c.letterSpacing }` : 'missing';
			}, selector );
			check( `${ width }: ${ name } with a link keeps its own typeface, weight and letter spacing`, 'Georgia 900 3px' === got, got );
		}
		await page.close();
	}
} finally {
	await browser?.close();
	wp( `${ id ? `wp_delete_post( ${ id }, true );` : '' }
		$kit = \\Refraction\\Plugin::$instance->kits_manager->get_active_id();
		update_post_meta( $kit, '_refraction_page_settings', get_option( 'rf_links_kit_before', [] ) ); delete_option( 'rf_links_kit_before' );
		\\Refraction\\Plugin::$instance->files_manager->clear_cache();` );
	unlinkSync( PHP );
}
console.log( failures ? `\n${ failures } check(s) failed` : '\nall checks passed' );
process.exit( failures ? 1 : 0 );

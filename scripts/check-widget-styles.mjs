/**
 * Style additions of 0.62.0 (a test site): Share Buttons hover color; Phone Showcase floating cards kept on a phone
 * screen with no sideways page scroll.
 *
 * Usage: node scripts/check-widget-styles.mjs PORT SITE_DIR
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
const require = createRequire( import.meta.url );
const { chromium } = require( 'playwright' );
const [ , , PORT, SITE ] = process.argv;
const wp = ( a ) => execFileSync( 'php', [ '-d', 'memory_limit=512M', '/tmp/rsite-dl/wpcli.phar', `--path=${ SITE }/wordpress`, '--allow-root', ...a ], { encoding: 'utf8' } );
const data = [ { id: 'cstyle1', elType: 'container', isInner: false, settings: {}, elements: [
	{ id: 'shstyle', elType: 'widget', widgetType: 'refraction-share-buttons', settings: { color_mode: 'custom', primary_color: '#222222', primary_color_hover: '#E20A17' }, elements: [] },
	{ id: 'psstyle', elType: 'widget', widgetType: 'refraction-phone-showcase', settings: { cards_phone: 'yes' }, elements: [] },
] } ];
const id = wp( [ 'post', 'create', '--post_type=page', '--post_status=publish', '--post_title=Style check', '--porcelain' ] ).trim();
for ( const [ k, v ] of [ [ '_refraction_edit_mode', 'builder' ], [ '_refraction_template_type', 'wp-page' ], [ '_refraction_data', JSON.stringify( data ) ], [ '_wp_page_template', 'refraction_header_footer' ] ] ) {
	wp( [ 'post', 'meta', 'update', id, k, v ] );
}
const b = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
const p = await b.newPage( { viewport: { width: 1280, height: 900 } } );
await p.goto( `http://127.0.0.1:${ PORT }/?page_id=${ id }` ); await p.waitForTimeout( 1800 );
await p.hover( '[data-id="shstyle"] .refraction-share__button' ); await p.waitForTimeout( 400 );
const share = await p.evaluate( () => getComputedStyle( document.querySelector( '[data-id="shstyle"] .refraction-share__button' ) ).backgroundColor );
const m = await b.newPage( { viewport: { width: 390, height: 844 } } );
await m.goto( `http://127.0.0.1:${ PORT }/?page_id=${ id }` ); await m.waitForTimeout( 1500 );
const phone = await m.evaluate( () => ( { page: document.documentElement.scrollWidth, cards: [ ...document.querySelectorAll( '[data-id="psstyle"] .rf-showcase__card' ) ].map( ( c ) => {
	const r = c.getBoundingClientRect(); return [ Math.round( r.left ), Math.round( r.right ) ];
} ) } ) );
console.log( JSON.stringify( { share, phone } ) );
const ok = 'rgb(226, 10, 23)' === share && phone.page <= 390 && phone.cards.every( ( [ l, r ] ) => l >= 0 && r <= 390 );
console.log( ok ? 'STYLE CHECKS OK' : 'STYLE CHECKS FAILED' );
await b.close();

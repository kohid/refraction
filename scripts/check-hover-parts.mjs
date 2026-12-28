#!/usr/bin/env node
/**
 * Hover Animation on the buttons widgets draw by themselves (modules/hover-motion/classes/hover-parts.php): every one
 * is there, grows on its own center under a real pointer (a CSS effect and an animejs one), and is back as it was when
 * the pointer leaves, also after a click. Then a phone (a tap plays it and lets go), the keyboard, visitors who ask for
 * less motion, and Edit Mode (listed under Style > Hover animation, plays without the widget being drawn again).
 *
 * Usage: node scripts/check-hover-parts.mjs --site DIR --port N [--part site|rest] [--effect grow|rf-pop] [--copy PAGE,PAGE] [--only widget] [--shots DIR]
 * --copy: pages with widgets that need a record (check-edit-and-site.mjs --preset records leaves one).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const { chromium } = createRequire( fileURLToPath( import.meta.url ) )( 'playwright' );
const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/refraction-test-site' );
const PORT = arg( 'port', '8777' );
const BASE = `http://127.0.0.1:${ PORT }`;
const SHOTS = arg( 'shots', '/tmp/hover-parts' );
const PART = arg( 'part', '' );
const ONLY = arg( 'only', '' );
mkdirSync( SHOTS, { recursive: true } );

const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=2G', '/tmp/rsite-dl/wpcli.phar', '--allow-root', `--path=${ SITE }/wordpress`, ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();
const dump = ( effect ) => {
	const out = `${ tmpdir() }/hover-parts-${ PORT }-${ effect }.json`;
	wp( 'eval-file', fileURLToPath( new URL( 'audit-settings/styling-dump.php', import.meta.url ) ), out, '12', `hover:${ effect }`, arg( 'copy', '' ) );
	return JSON.parse( readFileSync( out, 'utf8' ) );
};
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );
let bad = 0;
let good = 0;
const say = ( ok, name, extra = '' ) => {
	bad += ok ? 0 : 1;
	good += ok ? 1 : 0;
	console.log( `${ ok ? 'ok   ' : 'FAIL ' } ${ name }${ ok || ! extra ? '' : ` -- ${ extra }` }` );
};
const errors = [];
const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] } );
const signIn = async ( ctx ) => {
	const login = await ctx.newPage();
	await login.goto( `${ BASE }/wp-login.php` );
	await login.fill( '#user_login', 'admin' );
	await login.fill( '#user_pass', 'admin' );
	await Promise.all( [ login.waitForURL( /wp-admin/, { timeout: 60000, waitUntil: 'commit' } ), login.click( '#wp-submit' ) ] );
	await login.close();
};
/** Size and center of the marked button. */
const box = ( page ) => page.evaluate( () => {
	const e = document.querySelector( '[data-rf-check]' );
	const r = e.getBoundingClientRect();
	const under = document.elementFromPoint( r.x + ( r.width / 2 ), r.y + ( r.height / 2 ) );
	return { w: r.width, x: r.x + ( r.width / 2 ), y: r.y + ( r.height / 2 ), tf: getComputedStyle( e ).transform, under: `${ under?.tagName }.${ under?.getAttribute( 'class' ) }${ e.matches( ':hover' ) ? ' (hovered)' : '' } ${ e.className }` };
} );

/** Every part of the list, on pages holding every widget. */
async function site( effect, times, parts, pages, seen, how ) {
	const ctx = await browser.newContext( { viewport: { width: how.width, height: 900 } } );
	if ( ! how.guest ) {
		await signIn( ctx );
	}
	const queue = [ ...pages ];
	await Promise.all( [ 1, 2, 3, 4 ].map( async () => {
		while ( queue.length ) {
			const id = queue.shift();
			const page = await ctx.newPage();
			page.on( 'pageerror', ( e ) => errors.push( `${ id }: ${ e.message }` ) );
			await page.goto( `${ BASE }/?page_id=${ id }`, { waitUntil: 'load', timeout: 90000 } );
			await page.waitForTimeout( 900 );
			// A record to show; what opens is open; nothing moves by itself or smoothly scrolls away.
			await page.evaluate( ( all ) => {
				document.documentElement.style.scrollBehavior = 'auto';
				document.getElementById( 'wpadminbar' )?.remove(); // It lies over what is at the top of the page.
				document.querySelector( '.rf-rt tbody tr.rf-rec-row' )?.click();
				if ( all ) {
					document.querySelectorAll( '.refraction-widget details:not(.rf-ed-addcal)' ).forEach( ( d ) => ( d.open = true ) );
				}
				document.querySelectorAll( '.refraction-invisible' ).forEach( ( e ) => e.classList.remove( 'refraction-invisible' ) );
			}, ! how.force );
			await page.waitForTimeout( 600 );
			// A calendar comes after its space is picked.
			if ( how.force ) {
				await page.evaluate( () => document.querySelectorAll( '.refraction-widget-refraction-booking-calendar, .refraction-widget-rfb-field-space' ).forEach( ( w ) => w.querySelector( 'button.rfs__pick' )?.click() ) );
				await sleep( 500 );
			}
			const here = new Set( await page.evaluate( () => [ ...document.querySelectorAll( '[data-widget_type]' ) ].map( ( w ) => w.dataset.widget_type.split( '.' )[ 0 ] ) ) );
			for ( const [ name, list ] of Object.entries( parts ) ) {
				if ( ! here.has( name ) || ( list || [] ).every( ( part ) => seen[ `${ name } / ${ part.id }` ]?.drawn ) || ( ONLY && ONLY !== name ) ) {
					continue;
				}
				for ( const part of list || [] ) {
					const key = `${ name } / ${ part.id }`;
					if ( seen[ key ]?.drawn ) {
						continue;
					}
					seen[ key ] ||= { drawn: false, wrong: [] };
					await page.mouse.move( 1, 1 );
					const found = await page.evaluate( ( [ type, sel, force ] ) => {
						document.querySelector( '[data-rf-check]' )?.removeAttribute( 'data-rf-check' );
						const full = sel.split( ',' ).map( ( s ) => `[data-widget_type^="${ type }."] ${ s.trim() }` ).join( ',' );
						const has = ( e ) => ( getComputedStyle( e ).getPropertyValue( '--rf-hover-fx' ) ? 0 : 1 );
						// Those with the setting first: a widget set up otherwise has no such setting.
						for ( const e of [ ...document.querySelectorAll( full ) ].sort( ( x, y ) => has( x ) - has( y ) ) ) {
							// Later passes: what a visitor opens first (an editor, a panel) is opened.
							for ( let up = e; force && up && ! up.classList.contains( 'refraction-element' ); up = up.parentElement ) {
								up.hidden = false;
								up.removeAttribute( 'inert' );
								if ( up.matches( 'details' ) && ! e.matches( 'summary' ) ) {
									up.open = true;
								}
								if ( 'none' === getComputedStyle( up ).display ) {
									up.style.setProperty( 'display', 'block', 'important' );
								}
								if ( up !== e ) {
									for ( const [ prop, value ] of [ [ 'transform', 'none' ], [ 'translate', 'none' ], [ 'opacity', '1' ], [ 'pointer-events', 'auto' ], [ 'transition', 'none' ] ] ) {
										up.style.setProperty( prop, value, 'important' );
									}
								}
								if ( 'hidden' === getComputedStyle( up ).visibility ) {
									up.style.setProperty( 'visibility', 'visible', 'important' );
								}
							}
							e.scrollIntoView( { block: 'center', inline: 'center', behavior: 'instant' } );
							const r = e.getBoundingClientRect();
							const top = document.elementFromPoint( r.x + ( r.width / 2 ), r.y + ( r.height / 2 ) );
							if ( r.width > 3 && ! e.disabled && 'true' !== e.getAttribute( 'aria-disabled' ) && top && ( e === top || e.contains( top ) ) ) {
								e.setAttribute( 'data-rf-check', '' );
								return true;
							}
						}
						return false;
					}, [ name, part.selector, !! how.force ] );
					if ( ! found ) {
						continue;
					}
					seen[ key ].drawn = true;
					// Twice when needed: a late picture or a busy machine can move a page under the pointer.
					for ( const again of [ false, true ] ) {
						if ( again ) {
							await sleep( 1500 );
							await page.evaluate( () => document.querySelector( '[data-rf-check]' ).scrollIntoView( { block: 'center', inline: 'center', behavior: 'instant' } ) );
						}
						await sleep( 250 );
						const a = await box( page );
						await page.mouse.move( a.x, a.y );
						await sleep( 60 );
						const early = await box( page );
						// A slow machine paints late: wait for the size, not the clock.
						let b = await box( page );
						for ( let i = 0; i < 40 && b.w / a.w < times.grows + 0.015; i++ ) {
							await sleep( 50 );
							b = await box( page );
						}
						await page.mouse.move( 1, 1 );
						let c = await box( page );
						for ( let i = 0; i < 50 && ( Math.abs( c.w - a.w ) > 0.6 || Math.hypot( c.x - a.x, c.y - a.y ) > 1 ); i++ ) {
							await sleep( 60 );
							c = await box( page );
						}
						const wrong = [];
						if ( b.w / a.w < times.grows ) {
							wrong.push( `did not grow: ${ a.w.toFixed( 1 ) } to ${ b.w.toFixed( 1 ) } (${ b.tf }), ${ how.width } px, under the pointer: ${ b.under }` );
						}
						if ( early.w / a.w > 1.095 && 'grow' === effect ) {
							wrong.push( 'jumped instead of easing' );
						}
						if ( Math.hypot( b.x - a.x, b.y - a.y ) > 2 ) {
							wrong.push( `left its place by ${ ( b.x - a.x ).toFixed( 1 ) }, ${ ( b.y - a.y ).toFixed( 1 ) } (at rest ${ a.tf })` );
						}
						if ( Math.abs( c.w - a.w ) > 0.6 || Math.hypot( c.x - a.x, c.y - a.y ) > 1 ) {
							wrong.push( `did not come back: ${ a.w.toFixed( 1 ) } to ${ c.w.toFixed( 1 ) }, ${ ( c.x - a.x ).toFixed( 1 ) } ${ ( c.y - a.y ).toFixed( 1 ) }` );
						}
						seen[ key ].wrong = wrong;
						if ( ! wrong.length ) {
							break;
						}
					}
				}
			}
			await page.close();
		}
	} ) );
	await ctx.close();
}

function report( effect, parts, seen ) {
	const missing = [];
	for ( const [ name, list ] of Object.entries( parts ) ) {
		if ( ONLY && ONLY !== name ) {
			continue;
		}
		if ( null === list ) {
			missing.push( `${ name } (not on this site)` );
			continue;
		}
		for ( const part of list ) {
			const got = seen[ `${ name } / ${ part.id }` ];
			if ( ! part.there ) {
				say( false, `${ name }: ${ part.label } has the setting`, part.section ? 'not added' : 'no such section' );
			} else if ( ! got?.drawn ) {
				missing.push( `${ name } / ${ part.id }` );
			} else {
				say( ! got.wrong.length, `${ effect } / ${ name }: ${ part.label }`, got.wrong.join( '; ' ) );
			}
		}
	}
	console.log( `not drawn here (${ missing.length }): ${ missing.join( ', ' ) }` );
}

const widget = ( id, widgetType, settings ) => ( { id, elType: 'widget', widgetType, settings, elements: [] } );

/** Clicks, a phone, the keyboard, less motion, the page without any, and Edit Mode. */
async function rest() {
	const make = ( title, more ) => {
		const id = wp( 'post', 'create', '--post_type=page', '--post_status=publish', `--post_title=${ title }`, '--porcelain' );
		const data = [ { id: 'hpbox01', elType: 'container', settings: { padding: { unit: 'px', top: '60', right: '20', bottom: '60', left: '20', isLinked: false } }, elements: [
			widget( 'hpwheel', 'refraction-timed-slides', more ? { rfh_arrows_hover_animation: 'grow' } : {} ),
			widget( 'hpflip1', 'refraction-share-buttons', more ? { rfh_share_hover_animation: 'rf-pop' } : {} ),
			widget( 'hpform1', 'refraction-form', more ? { rfh_submit_hover_animation: 'grow' } : {} ),
		] } ];
		wp( 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' );
		wp( 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' );
		wp( 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( data ) );
		wp( 'post', 'update', id, '--page_template=refraction_canvas' );
		return id;
	};
	const [ id, plain ] = [ make( 'Hover parts', true ), make( 'Hover parts, none', false ) ];
	const ARROW = '.refraction-element-hpwheel button.rf-tco__next';
	const SHARE = '.refraction-element-hpflip1 a.refraction-share__button';
	const SEND = '.refraction-element-hpform1 button.refraction-form__submit';
	const mark = ( page, sel ) => page.evaluate( ( s ) => {
		document.documentElement.style.scrollBehavior = 'auto';
		document.querySelector( '[data-rf-check]' )?.removeAttribute( 'data-rf-check' );
		const e = document.querySelector( s );
		e.setAttribute( 'data-rf-check', '' );
		e.scrollIntoView( { block: 'center' } );
	}, sel );
	const open = async ( options, url = `${ BASE }/?page_id=${ id }` ) => {
		const page = await ( await browser.newContext( options ) ).newPage();
		page.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await page.goto( url, { waitUntil: 'load' } );
		await page.waitForTimeout( 900 );
		return page;
	};
	const desk = { viewport: { width: 1280, height: 900 } };

	const site1 = async () => {
		const p = await open( desk );
		await mark( p, ARROW );
		await sleep( 300 );
		const a = await box( p );
		await p.mouse.move( a.x, a.y );
		await p.mouse.down();
		await p.mouse.up();
		await sleep( 500 );
		const b = await box( p );
		await p.mouse.move( 2, 2 );
		await sleep( 700 );
		const c = await box( p );
		say( b.w > a.w * 1.08 && Math.abs( c.w - a.w ) < 0.6, 'click / an arrow clicked goes back to its size when the pointer leaves', `${ a.w } ${ b.w } ${ c.w }` );
		await p.mouse.move( a.x, a.y );
		await sleep( 500 );
		say( ( await box( p ) ).w > a.w * 1.08, 'click / and grows again the next time' );
		await p.mouse.move( 2, 2 );
		await mark( p, SEND );
		await p.evaluate( ( s ) => [ ...document.querySelectorAll( `${ s.split( ' ' )[ 0 ] } input, ${ s.split( ' ' )[ 0 ] } textarea` ) ].pop().focus(), SEND );
		await sleep( 400 );
		const d = await box( p );
		for ( let i = 0; i < 4 && ! await p.evaluate( () => document.querySelector( '[data-rf-check]' ).matches( ':focus' ) ); i++ ) {
			await p.keyboard.press( 'Tab' );
		}
		await sleep( 500 );
		say( ( await box( p ) ).w > d.w * 1.08, 'keyboard / the button grows when the Tab key comes to it', `${ d.w } ${ ( await box( p ) ).w }` );
		await p.context().close();
	};
	const less = async () => {
		const p = await open( { ...desk, reducedMotion: 'reduce' } );
		await mark( p, ARROW );
		await sleep( 300 );
		const a = await box( p );
		await p.mouse.move( a.x, a.y );
		await sleep( 500 );
		say( Math.abs( ( await box( p ) ).w - a.w ) < 0.6, 'less motion / nothing moves for visitors who ask for it' );
		await p.context().close();
		const q = await open( desk, `${ BASE }/?page_id=${ plain }` );
		say( 0 === await q.evaluate( () => [ ...document.scripts ].filter( ( s ) => /hover-motion/.test( s.src ) ).length ), 'site / a page without a hover animation does not load the script' );
		await q.context().close();
	};
	const phone = async () => {
		const p = await open( { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } );
		for ( const [ sel, name ] of [ [ ARROW, 'an arrow (CSS effect)' ], [ SHARE, 'a share button (smooth effect)' ] ] ) {
			await mark( p, sel );
			await p.evaluate( () => document.querySelector( '[data-rf-check]' ).addEventListener( 'click', ( e ) => e.preventDefault() ) );
			await sleep( 400 );
			const a = await box( p );
			await p.touchscreen.tap( a.x, a.y );
			let most = 0;
			for ( let i = 0; i < 10; i++ ) {
				most = Math.max( most, ( await box( p ) ).w );
				await sleep( 50 );
			}
			await sleep( 1500 );
			const c = await box( p );
			say( most > a.w * 1.05 && Math.abs( c.w - a.w ) < 0.6, `phone / a tap plays it on ${ name }, then lets go`, `${ a.w } ${ most } ${ c.w }` );
		}
		say( await p.evaluate( () => document.documentElement.scrollWidth - document.documentElement.clientWidth ) <= 1, 'phone / nothing is wider than the screen' );
		await p.screenshot( { path: `${ SHOTS }/phone.png` } );
		await p.context().close();
	};
	const editor = async () => {
		const ctx = await browser.newContext( { viewport: { width: 1600, height: 1000 } } );
		await signIn( ctx );
		const ed = await ctx.newPage();
		ed.on( 'pageerror', ( e ) => ! /Transition was (skipped|aborted because of invalid state)/.test( e.message ) && errors.push( 'editor: ' + e.message ) );
		await ed.goto( `${ BASE }/wp-admin/post.php?post=${ plain }&action=refraction`, { timeout: 120000 } );
		await ed.waitForFunction( () => window.refraction && window.$e && window.refraction.documents?.getCurrent() && window.refraction.getContainer( 'hpwheel' )?.view?.el, null, { timeout: 120000 } );
		await sleep( 2500 );
		await ed.evaluate( () => window.$e.run( 'document/elements/select', { container: window.refraction.getContainer( 'hpwheel' ) } ) );
		await sleep( 800 );
		await ed.click( '.refraction-panel-navigation-tab.refraction-tab-control-style' );
		await sleep( 500 );
		await ed.locator( '.refraction-control-section_rf_hover_motion' ).first().click();
		await sleep( 500 );
		const select = ed.locator( '.refraction-control-rfh_arrows_hover_animation select' );
		say( await select.isVisible(), 'editor / Arrows is listed in Style > Hover animation' );
		await ed.screenshot( { path: `${ SHOTS }/editor.png` } );
		const frame = ed.frames().find( ( f ) => /refraction-preview/.test( f.url() ) );
		const size = ( s ) => frame.evaluate( ( q ) => document.querySelector( q ).getBoundingClientRect().width, s );
		await frame.evaluate( ( s ) => {
			document.querySelector( s ).scrollIntoView( { block: 'center' } );
			document.querySelector( s ).rfSame = true;
		}, ARROW );
		await sleep( 500 );
		const a = await size( ARROW );
		const over = async () => {
			const r = await frame.locator( ARROW ).boundingBox();
			await ed.mouse.move( r.x + ( r.width / 2 ), r.y + ( r.height / 2 ), { steps: 3 } );
			await sleep( 600 );
			const w = await size( ARROW );
			await ed.mouse.move( 800, 5 );
			await sleep( 600 );
			return w;
		};
		await select.selectOption( 'grow' );
		await sleep( 700 );
		const grown = await over();
		say( grown > a * 1.08, 'editor / Grow works as soon as it is chosen', `${ a } ${ grown }` );
		say( await frame.evaluate( ( s ) => true === document.querySelector( s ).rfSame, ARROW ), 'editor / without drawing the widget again' );
		await select.selectOption( 'rf-pop' );
		let most = 0;
		for ( let i = 0; i < 30; i++ ) {
			most = Math.max( most, await size( ARROW ) );
			await sleep( 50 );
		}
		say( most > a * 1.04, 'editor / a smooth one plays once when chosen', `${ a } ${ most }` );
		await sleep( 1000 );
		await select.selectOption( '' );
		await sleep( 500 );
		const none = await over();
		say( Math.abs( none - a ) < 0.6, 'editor / None stops it', `${ a } ${ none }` );
		await ctx.close();
	};
	for ( const run of [ [ site1, less ], [ phone, editor ] ] ) {
		await Promise.all( run.map( ( f ) => f().catch( ( e ) => say( false, `${ f.name } ran to the end`, e.message.slice( 0, 300 ) ) ) ) );
	}
	wp( 'post', 'delete', id, plain, '--force' );
}

try {
	if ( 'rest' !== PART ) {
		const effects = arg( 'effect' ) ? [ arg( 'effect' ) ] : [ 'grow', 'rf-pop' ];
		for ( const effect of effects ) {
			const { parts, pages } = dump( effect );
			const seen = {};
			// As a member on a computer, then what is only on phones or opened first, then what only guests see.
			for ( const how of [ { width: 1280 }, { width: 390, force: true }, { width: 1280, guest: true, force: true } ] ) {
				await site( effect, { grows: 'grow' === effect ? 1.08 : 1.045 }, parts, pages, seen, how );
			}
			report( effect, parts, seen );
		}
	}
	if ( 'site' !== PART && ! ONLY ) {
		await rest();
	}
	say( ! errors.length, 'no script errors', [ ...new Set( errors ) ].slice( 0, 4 ).join( ' | ' ) );
} finally {
	await browser.close();
}
console.log( `${ good } ok, ${ bad } failed` );
process.exit( bad ? 1 : 0 );

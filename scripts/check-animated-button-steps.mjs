#!/usr/bin/env node
/**
 * Animated Buttons acting as the Steps widget's Back, Next and Submit (0.163.0, SQLite test site, Chromium).
 * A form built in the editor: a Steps widget with two steps (the first with a required field) and, after it, three
 * Animated Buttons set to "Acts as" Steps: Back, Steps: Next and Form: Submit.
 * - Edit Mode: the Steps widget's own Back, Next and Submit give way; each Animated Button shows on the steps where
 *   its own would (faded elsewhere, so it can still be edited); a click on the animated Next moves the preview on.
 * - site: on each step only the right animated buttons show and none of the Steps widget's own; Next keeps the
 *   step's checks (an empty required field stops it); Back goes back; Submit (the form's one submit) sends the form.
 * - phone (390, touch): the buttons fit, a tap on Next goes on.
 *
 * Usage: node scripts/check-animated-button-steps.mjs [--site /tmp/dt-site] [--port 8791] [--shots /tmp/ab-steps-shots]
 */

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = dirname( fileURLToPath( import.meta.url ) );
const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/dt-site' );
const PORT = arg( 'port', '8791' );
const SHOTS = arg( 'shots', '/tmp/ab-steps-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const WPDIR = join( SITE, 'wordpress' );
const LOG = join( SITE, 'php-error.log' );
const SEED = join( HERE, 'fixtures/form-builder-seed.php' );
const BUILDER = `${ BASE }/wp-admin/admin.php?page=refraction-builder`;

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	if ( ! pass ) {
		failures++;
	}
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ String( evidence ).slice( 0, 500 ) }` }` );
};
const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

function findChromium() {
	if ( process.env.CHROMIUM ) {
		return process.env.CHROMIUM;
	}
	const root = '/opt/pw-browsers';
	if ( ! existsSync( root ) ) {
		return undefined;
	}
	for ( const d of readdirSync( root ).filter( ( x ) => /^chromium-\d+$/.test( x ) ).sort().reverse() ) {
		for ( const sub of [ 'chrome-linux64/chrome', 'chrome-linux/chrome' ] ) {
			if ( existsSync( join( root, d, sub ) ) ) {
				return join( root, d, sub );
			}
		}
	}
	return undefined;
}

function wp( args, env = {} ) {
	try {
		return execFileSync( 'php', [ '-d', 'memory_limit=512M', WPCLI, `--path=${ WPDIR }`, '--allow-root', ...args ], { encoding: 'utf8', env: { ...process.env, ...env }, stdio: [ 'ignore', 'pipe', 'pipe' ] } );
	} catch ( e ) {
		throw new Error( `wp ${ args.join( ' ' ).slice( 0, 120 ) } failed: ${ String( e.stderr || e.message ).slice( 0, 600 ) }` );
	}
}
const seed = ( action, spec = {} ) => {
	const out = wp( [ 'eval-file', SEED ], { FB_ACTION: action, FB_SPEC: JSON.stringify( spec ) } );
	return JSON.parse( out.slice( out.indexOf( '{' ) ) );
};
const logSize = () => ( existsSync( LOG ) ? statSync( LOG ).size : 0 );
const logTail = ( from ) => ( existsSync( LOG ) ? readFileSync( LOG, 'utf8' ).slice( from ) : '' );
const up = async () => {
	try {
		await fetch( `${ BASE }/wp-login.php` ); return true;
	} catch {
		return false;
	}
};

async function login( browser ) {
	const ctx = await browser.newContext( { viewport: { width: 1500, height: 1000 } } );
	const page = await ctx.newPage();
	await page.goto( `${ BASE }/wp-login.php` );
	await page.fill( '#user_login', 'admin' );
	await page.fill( '#user_pass', 'admin' );
	await Promise.all( [ page.waitForURL( /wp-admin/, { timeout: 120000 } ), page.click( '#wp-submit' ) ] );
	return page;
}

async function main() {
	if ( ! existsSync( join( WPDIR, 'wp-config.php' ) ) ) {
		throw new Error( `no WordPress at ${ WPDIR }; run scripts/setup-menu-test-site.sh` );
	}
	mkdirSync( SHOTS, { recursive: true } );

	let server;
	if ( ! ( await up() ) ) {
		server = spawn( 'php', [ '-S', `127.0.0.1:${ PORT }`, '-t', WPDIR ], { stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } } );
		for ( let i = 0; i < 50 && ! ( await up() ); i++ ) {
			await sleep( 200 );
		}
	}

	const logStart = logSize();
	const browser = await chromium.launch( { executablePath: findChromium(), args: [ '--no-sandbox' ] } );
	const errors = [];
	const watch = ( p, label ) => p.on( 'pageerror', ( e ) => errors.push( `[${ label }] ${ e.message }` ) );

	try {
		wp( [ 'rewrite', 'structure', '/%postname%/', '--hard' ] );
		wp( [ 'transient', 'delete', '--all' ] );
		const page = await login( browser );
		watch( page, 'editor' );

		await page.goto( BUILDER );
		const href = await page.locator( 'a:has-text("New form")' ).first().getAttribute( 'href' );
		await page.goto( href, { timeout: 120000 } );
		await page.waitForFunction( () => window.refraction && window.$e && refraction.documents && refraction.documents.getCurrent() && document.querySelector( '.refraction-panel-category' ), null, { timeout: 120000 } );
		await page.waitForTimeout( 2500 );
		await page.evaluate( async () => {
			const add = ( container, model ) => $e.run( 'document/elements/create', { container, model, options: { edit: false } } );
			const root = add( refraction.getPreviewContainer(), { elType: 'container', settings: {} } );
			const steps = add( root, { elType: 'widget', widgetType: 'rfb-steps', settings: {
				step_progress: 'connected',
				steps: [ { _id: 'sa1', step_title: 'Your details' }, { _id: 'sb2', step_title: 'Contact' } ],
			} } );
			add( steps.children[ 0 ], { elType: 'widget', widgetType: 'rfb-field-text', settings: { field_label: 'Your name', field_key: 'name', field_required: 'yes' } } );
			add( steps.children[ 1 ], { elType: 'widget', widgetType: 'rfb-field-email', settings: { field_label: 'Email', field_key: 'email' } } );
			const row = root;
			add( row, { elType: 'widget', widgetType: 'refraction-animated-button', settings: { design: 'underline-wipe', text: 'Go back', step_role: 'back' } } );
			add( row, { elType: 'widget', widgetType: 'refraction-animated-button', settings: { design: 'soft-fill', text: 'Continue', step_role: 'next' } } );
			add( row, { elType: 'widget', widgetType: 'refraction-animated-button', settings: { design: 'gradient-ring', text: 'Book it', step_role: 'submit' } } );
			await new Promise( ( r ) => setTimeout( r, 400 ) );
			await $e.run( 'document/elements/settings', { container: refraction.settings.page.getEditedView().getContainer(), settings: { post_title: 'Animated steps', rfb_min_seconds: 0, rfb_hourly_limit: 0 } } );
		} );
		await page.waitForTimeout( 3500 );
		const frame = page.frame( { name: 'refraction-preview-iframe' } ) || page.frames().find( ( f ) => f !== page.mainFrame() && f.url().includes( 'refraction-preview' ) );
		await frame.waitForSelector( '.rfb-steps-editor.rfb-ed-ready', { timeout: 15000 } );
		await page.waitForTimeout( 1500 );

		const edState = () => frame.evaluate( () => {
			const role = ( r ) => {
				const b = document.querySelector( `[data-rf-step-role="${ r }"]` );
				const w = b && b.closest( '.refraction-element' );
				return b ? { off: w.classList.contains( 'rf-ab-step-off' ), opacity: getComputedStyle( w ).opacity, shown: !! b.offsetParent } : null;
			};
			const own = ( sel ) => [ ...document.querySelectorAll( `.rfb-steps-editor ${ sel }` ) ].filter( ( b ) => b.offsetParent ).length;
			const at = [ ...document.querySelectorAll( '.rfb-steps-editor .rfb-step-slot' ) ].findIndex( ( s ) => ! s.classList.contains( 'rfb-ed-hidden' ) );
			return { at, back: role( 'back' ), next: role( 'next' ), submit: role( 'submit' ), ownShown: own( '.rfb-back' ) + own( '.rfb-next' ) + own( '.rfb-steps-submit' ) };
		} );
		const e1 = await edState();
		check( 'edit mode', 'the Steps widget\'s own Back, Next and Submit give way to the animated ones', 0 === e1.ownShown, JSON.stringify( e1 ) );
		check( 'edit mode', 'step 1: animated Next shows; Back and Submit stay, faded (to be edited)', e1.next && ! e1.next.off && e1.back && e1.back.off && e1.back.shown && Number( e1.back.opacity ) < 0.5 && e1.submit && e1.submit.off, JSON.stringify( e1 ) );
		// The editor's floating panel covers the preview's left edge, where the buttons sit: click the button itself.
		await frame.locator( '[data-rf-step-role="next"]' ).dispatchEvent( 'click' );
		await page.waitForTimeout( 700 );
		const e3 = await edState();
		check( 'edit mode', 'a click on the animated Next moves the preview on; on the last step Back and Submit show, Next fades', 1 === e3.at && ! e3.back.off && ! e3.submit.off && e3.next.off, JSON.stringify( e3 ) );
		await page.screenshot( { path: join( SHOTS, 'edit-mode-last-step.png' ) } );

		// The Steps widget's panel says how.
		await page.evaluate( () => {
			const find = ( c ) => c.children.flatMap( ( x ) => [ x, ...find( x ) ] );
			const s = find( refraction.getPreviewContainer() ).find( ( c ) => 'rfb-steps' === c.model.get( 'widgetType' ) );
			$e.run( 'panel/editor/open', { model: s.model, view: s.view } );
		} );
		await page.waitForTimeout( 900 );
		await page.evaluate( () => {
			const s = document.querySelector( '.refraction-control-section_step_buttons' ); if ( s && ! s.classList.contains( 'e-open' ) ) {
				s.querySelector( '.refraction-panel-heading' ).click();
			}
		} );
		await page.waitForTimeout( 600 );
		check( 'panel', 'Steps > Back, Next and Submit buttons tells about "Acts as" in an Animated Button', /Acts as/.test( await page.locator( '.refraction-control-animated_buttons_note' ).innerText().catch( () => '' ) ) );

		// Publish and show it on a page.
		await page.evaluate( () => $e.run( 'document/save/publish' ) );
		await page.waitForTimeout( 3500 );
		const docId = await page.evaluate( () => refraction.config.document.id );
		const map = JSON.parse( wp( [ 'eval', 'echo wp_json_encode( get_option( "refraction_fb_editor_forms" ) );' ] ) || '{}' );
		const slug = Object.keys( map ).find( ( k ) => map[ k ] === docId );
		const formPage = seed( 'page', { title: 'Animated steps', slug: 'animated-steps', content: `[refraction_form collection="${ slug }"]` } );

		for ( const device of [ 'desktop', 'phone' ] ) {
			const ctx = await browser.newContext( 'phone' === device ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1100, height: 1000 } } );
			const v = await ctx.newPage();
			watch( v, device );
			await v.goto( formPage.url );
			await v.waitForSelector( 'form[data-rfb-form] .rfb-progress-connected' );
			await v.waitForTimeout( 600 );
			const state = () => v.evaluate( () => {
				const form = document.querySelector( 'form[data-rfb-form]' );
				const vis = ( b ) => !! b && !! b.offsetParent;
				return {
					at: [ ...form.querySelectorAll( '[data-rfb-step]' ) ].findIndex( ( s ) => ! s.hidden ),
					back: vis( form.querySelector( '[data-rf-step-role="back"]' ) ),
					next: vis( form.querySelector( '[data-rf-step-role="next"]' ) ),
					submit: vis( form.querySelector( '[data-rf-step-role="submit"]' ) ),
					own: [ ...form.querySelectorAll( '.rfb-back, .rfb-next, .rfb-steps-submit' ) ].filter( vis ).length,
					submits: form.querySelectorAll( 'button[type="submit"]' ).length,
					overflow: document.documentElement.scrollWidth - window.innerWidth,
				};
			} );
			const press = ( role ) => ( 'phone' === device ? v.locator( `[data-rf-step-role="${ role }"]` ).tap() : v.locator( `[data-rf-step-role="${ role }"]` ).click() );
			const s1 = await state();
			check( device, 'step 1: only the animated Next; none of the Steps widget\'s own; one submit button in the form', 0 === s1.at && s1.next && ! s1.back && ! s1.submit && 0 === s1.own && 1 === s1.submits, JSON.stringify( s1 ) );
			await press( 'next' );
			await v.waitForTimeout( 600 );
			check( device, 'Next keeps the step\'s checks: an empty required name stays on step 1', 0 === ( await state() ).at );
			await v.fill( '[data-rfb-key="name"] input', 'Ann' );
			await press( 'next' );
			await v.waitForTimeout( 700 );
			const s2 = await state();
			check( device, 'last step: animated Back and Submit, no Next', 1 === s2.at && s2.back && ! s2.next && s2.submit && 0 === s2.own, JSON.stringify( s2 ) );
			await press( 'back' );
			await v.waitForTimeout( 600 );
			check( device, 'Back goes back to step 1', 0 === ( await state() ).at );
			await press( 'next' );
			await v.waitForTimeout( 700 );
			const s3 = await state();
			check( device, 'Next again: on the last step; nothing wider than the screen', 1 === s3.at && s3.back && ! s3.next && s3.submit && 0 === s3.own && s3.overflow <= 0, JSON.stringify( s3 ) );
			await v.screenshot( { path: join( SHOTS, `${ device }-last-step.png` ), fullPage: true } );
			await v.fill( '[data-rfb-key="email"] input', 'ann@example.com' );
			await Promise.all( [ v.waitForLoadState( 'load' ), press( 'submit' ) ] );
			await v.waitForTimeout( 1800 );
			const sent = await v.locator( '.rfb-alert-success' ).innerText().catch( () => '' );
			check( device, 'the animated Submit sends the form', sent.length > 0, sent );
			await ctx.close();
		}
	} catch ( e ) {
		failures++;
		console.log( 'FAIL  script / ' + ( e.stack || e.message ).slice( 0, 900 ) );
	} finally {
		check( 'console', 'no JavaScript errors in the browser', 0 === errors.length, errors.join( ' || ' ) );
		const log = logTail( logStart );
		check( 'php', 'nothing in the PHP error log', ! /(Fatal error|Parse error|Warning|Notice|Deprecated)/.test( log ), log.slice( 0, 800 ) );
		await browser.close();
		if ( server ) {
			server.kill();
		}
	}

	console.log( failures ? `\n${ failures } check(s) failed` : '\nall animated button steps checks passed' );
	process.exit( failures ? 1 : 0 );
}

main();

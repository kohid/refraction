#!/usr/bin/env node
/**
 * The element settings panel in every UI theme (0.204.0), SQLite test site, Chromium, in the editor.
 *
 * Opens each kind of panel (an element's tabs and sections, popovers, Add, Site Settings, Page Settings, Structure,
 * the rail's menus, Ctrl K) and, for Automatic light and dark and the five Refraction themes, measures every word and
 * icon against what is really behind it: 4.5:1 for words, 3:1 for icons. Nothing hides because a theme changed.
 *
 * Usage: node scripts/check-panel-design.mjs --site DIR --port N [--shots DIR] [--only scene,scene] [--themes a,b] [--list]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire( fileURLToPath( import.meta.url ) );
const { chromium } = require( 'playwright' );

const arg = ( n, d ) => ( process.argv.includes( `--${ n }` ) ? process.argv[ process.argv.indexOf( `--${ n }` ) + 1 ] : d );
const SITE = arg( 'site', '/tmp/rf-cur-site' );
const PORT = arg( 'port', '8982' );
const SHOTS = arg( 'shots', '/tmp/panel-design-shots' );
const WPCLI = arg( 'wpcli', '/tmp/rsite-dl/wpcli.phar' );
const BASE = `http://127.0.0.1:${ PORT }`;
const ONLY = arg( 'only', '' ).split( ',' ).filter( Boolean );
const THEMES = arg( 'themes', 'auto-light,auto-dark,daylight,graphite,ember,blueprint,contrast' ).split( ',' );

mkdirSync( SHOTS, { recursive: true } );

let failures = 0;
const check = ( area, name, pass, evidence = '' ) => {
	failures += pass ? 0 : 1;
	console.log( `${ pass ? 'ok  ' : 'FAIL' }  ${ area } / ${ name }${ pass || ! evidence ? '' : ` -- ${ ( 'string' === typeof evidence ? evidence : JSON.stringify( evidence ) ).slice( 0, 6000 ) }` }` );
};
const wp = ( ...args ) => execFileSync( 'php', [ '-d', 'memory_limit=1G', WPCLI, `--path=${ join( SITE, 'wordpress' ) }`, '--allow-root', ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } ).trim();

const px = ( size ) => ( { unit: 'px', size, sizes: [] } );
const w = ( id, widgetType, settings ) => ( { id, elType: 'widget', widgetType, settings, elements: [] } );
const id = wp( 'post', 'create', '--post_type=page', '--post_status=publish', '--post_title=Panel design', '--porcelain' );
wp( 'post', 'meta', 'update', id, '_refraction_edit_mode', 'builder' );
wp( 'post', 'meta', 'update', id, '_refraction_template_type', 'wp-page' );
wp( 'post', 'meta', 'update', id, '_refraction_data', JSON.stringify( [ {
	id: 'pdbox01', elType: 'container', settings: { _title: 'Hero', background_background: 'classic', background_color: '#f4f6f9', border_border: 'solid', border_width: { unit: 'px', top: '1', right: '1', bottom: '1', left: '1', isLinked: true }, border_color: '#999999' },
	elements: [
		w( 'pdhead1', 'heading', { title: 'Cabins above the loch', align: 'center', typography_typography: 'custom', typography_font_size: px( 46 ), typography_font_weight: '600' } ),
		w( 'pdbtn01', 'button', { text: 'Book a cabin', link: { url: '#book' }, background_color: '#5b00ff', button_box_shadow_box_shadow_type: 'yes', button_box_shadow_box_shadow: { horizontal: 0, vertical: 17, blur: 34, spread: -17, color: 'rgba(91,0,255,0.24)' } } ),
		w( 'pdlist1', 'icon-list', {} ),
		w( 'pdform1', 'icon-box', {} ),
		w( 'pdtext1', 'text-editor', { editor: '<p>Three cabins, one loch.</p>' } ),
		w( 'pdhtml1', 'html', { html: '<p class="note">Open all year</p>' } ),
	],
} ] ) );

const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } );
const errors = [];
const context = await browser.newContext( { viewport: { width: 1440, height: 950 } } );
{
	const p = await context.newPage();
	// Both sides pinned open, so every part can be measured.
	await p.addInitScript( () => {
		localStorage.setItem( 'refraction-sides', '{"left":true,"right":true}' );
		localStorage.setItem( 'refraction-sides-seen', '1' );
	} );
	await p.goto( `${ BASE }/wp-login.php` );
	await p.fill( '#user_login', 'admin' );
	await p.fill( '#user_pass', 'admin' );
	await Promise.all( [ p.waitForURL( /wp-admin/, { timeout: 60000 } ), p.click( '#wp-submit' ) ] );
	await p.close();
}

async function editor() {
	const p = await context.newPage();
	p.setDefaultTimeout( 15000 );
	p.on( 'pageerror', ( e ) => ! /^Transition was (skipped|aborted)/.test( e.message ) && errors.push( e.message ) );
	await p.goto( `${ BASE }/wp-admin/post.php?post=${ id }&action=refraction`, { timeout: 90000 } );
	await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0 && ! document.querySelector( '#refraction-preview-loading' )?.offsetParent, null, { timeout: 90000 } );
	await p.waitForFunction( () => document.querySelector( '.rf-er-rail' ) && ! document.querySelector( '#refraction-panel.refraction-panel-loading, .refraction-panel-loading' ), null, { timeout: 60000 } );
	await p.waitForTimeout( 1500 );
	// A colour measured half way through its transition would be neither theme's.
	await p.addStyleTag( { content: '#refraction-editor-wrapper *, body > [class*="rf-er"], body > [class*="rf-er"] *, .pcr-app *, .dialog-widget * { transition: none !important; }' } );

	return p;
}

const paint = ( p, theme ) => p.evaluate( ( t ) => {
	const root = document.documentElement,
		dark = 'auto-dark' === t;
	if ( t.startsWith( 'auto' ) ) {
		root.removeAttribute( 'data-refraction-theme' );
	} else {
		root.setAttribute( 'data-refraction-theme', t );
	}
	[ [ '#e-theme-ui-light-css', ! dark ], [ '#e-theme-ui-dark-css', dark ] ].forEach( ( [ sel, on ] ) => {
		const link = document.querySelector( sel );
		if ( link ) {
			link.media = on ? 'all' : 'none';
		}
	} );
	return new Promise( ( r ) => setTimeout( r, 200 ) );
}, theme );

// Every visible word and icon in the given parts of the editor, with its contrast against what is behind it.
const measure = ( p, roots ) => p.evaluate( ( sels ) => {
	const canvas = document.createElement( 'canvas' ).getContext( '2d', { willReadFrequently: true } );
	const rgba = ( c ) => {
		canvas.clearRect( 0, 0, 1, 1 );
		canvas.fillStyle = '#000';
		canvas.fillStyle = c;
		canvas.fillRect( 0, 0, 1, 1 );
		const d = canvas.getImageData( 0, 0, 1, 1 ).data;
		return [ d[ 0 ], d[ 1 ], d[ 2 ], d[ 3 ] / 255 ];
	};
	const over = ( a, b ) => [ 0, 1, 2 ].map( ( i ) => ( a[ i ] * a[ 3 ] ) + ( b[ i ] * ( 1 - a[ 3 ] ) ) ).concat( 1 );
	const lum = ( c ) => c.slice( 0, 3 ).map( ( v ) => v / 255 ).map( ( v ) => ( v <= 0.03928 ? v / 12.92 : ( ( v + 0.055 ) / 1.055 ) ** 2.4 ) ).reduce( ( s, v, i ) => s + ( v * [ 0.2126, 0.7152, 0.0722 ][ i ] ), 0 );
	const ratio = ( a, b ) => {
		const [ x, y ] = [ lum( a ), lum( b ) ].sort( ( m, n ) => n - m );
		return ( x + 0.05 ) / ( y + 0.05 );
	};
	const behind = ( el ) => {
		const layers = [];
		for ( let n = el; n; n = n.parentElement ) {
			const cs = getComputedStyle( n );
			if ( /gradient|url/.test( cs.backgroundImage ) && n !== el ) {
				return null;
			}
			const c = rgba( cs.backgroundColor );
			if ( c[ 3 ] > 0 ) {
				layers.push( c );
			}
			if ( c[ 3 ] >= 0.99 ) {
				break;
			}
		}
		return layers.reverse().reduce( ( under, l ) => over( l, under ), [ 255, 255, 255, 1 ] );
	};
	const out = new Map();
	const seen = ( el ) => {
		const r = el.getBoundingClientRect();
		if ( r.width < 3 || r.height < 3 || r.bottom < 0 || r.top > innerHeight || r.right > innerWidth + 2 ) {
			return false;
		}
		const at = document.elementFromPoint( r.x + ( r.width / 2 ), r.y + ( r.height / 2 ) );
		return !! at && ( at === el || el.contains( at ) || at.contains( el ) );
	};
	const add = ( el, kind, words, color ) => {
		if ( ! el.checkVisibility( { checkOpacity: true, checkVisibilityCSS: true } ) || ! seen( el ) || el.closest( ':disabled, [aria-disabled="true"], .refraction-disabled' ) ) {
			return;
		}
		let faded = 1;
		for ( let n = el; n; n = n.parentElement ) {
			faded *= parseFloat( getComputedStyle( n ).opacity );
		}
		const bg = behind( el );
		if ( ! bg ) {
			return;
		}
		const ink = rgba( color );
		ink[ 3 ] *= faded;
		const c = ratio( over( ink, bg ), bg ),
			need = 'icon' === kind ? 3 : 4.5;
		if ( c < need ) {
			const cls = ( n ) => n ? n.tagName.toLowerCase() + ( n.getAttribute( 'class' ) ? '.' + n.getAttribute( 'class' ).trim().split( /\s+/ ).slice( 0, 3 ).join( '.' ) : '' ) : '';
			const key = `${ kind } ${ cls( el.parentElement ) } > ${ cls( el ) }`;
			if ( ! out.has( key ) ) {
				out.set( key, { key, words: words.slice( 0, 24 ), c: Math.round( c * 100 ) / 100, ink: ink.slice( 0, 3 ).join(), bg: bg.slice( 0, 3 ).map( Math.round ).join() } );
			}
		}
	};
	let total = 0;
	document.querySelectorAll( sels ).forEach( ( root ) => root.querySelectorAll( '*' ).forEach( ( el ) => {
		const words = [ ...el.childNodes ].filter( ( n ) => 3 === n.nodeType ).map( ( n ) => n.textContent.trim() ).join( ' ' ).trim();
		if ( words && ! /^(SCRIPT|STYLE|OPTION|TEXTAREA)$/.test( el.tagName ) ) {
			total++;
			add( el, 'text', words, getComputedStyle( el ).color );
		}
		if ( /^(INPUT|SELECT|TEXTAREA)$/.test( el.tagName ) && ! /^(checkbox|radio|range|hidden|color)$/.test( el.type ) ) {
			total++;
			add( el, 'text', el.value || '(empty)', getComputedStyle( el ).color );
			if ( el.placeholder && ! el.value ) {
				add( el, 'text', el.placeholder, getComputedStyle( el, '::placeholder' ).color );
			}
		}
		if ( /^I$/.test( el.tagName ) && 'none' !== getComputedStyle( el, '::before' ).content ) {
			total++;
			add( el, 'icon', '', getComputedStyle( el, '::before' ).color );
		}
	} ) );
	return { total, bad: [ ...out.values() ] };
}, roots );

const select = async ( p, elementId ) => {
	await p.evaluate( ( e ) => {
		const c = window.refraction.getContainer( e );
		window.$e.run( 'document/elements/deselect-all' );
		window.$e.run( 'document/elements/select', { container: c } );
	}, elementId );
	await p.waitForTimeout( 500 );
};
const section = async ( p, tab, name ) => {
	await p.evaluate( ( [ t ] ) => {
		document.querySelector( `.refraction-panel-navigation-tab[data-tab="${ t }"]` )?.click();
	}, [ tab, name ] );
	await p.waitForTimeout( 250 );
	await p.evaluate( ( n ) => {
		const view = window.refraction.getPanelView().getCurrentPageView();
		view.activateSection( n );
		view._renderChildren();
	}, name );
	await p.waitForTimeout( 500 );
};
const PANEL = '#refraction-panel, .rf-er-rail, .rf-er-tabs, .rf-er-bar, .rf-er-sizebar';

const scenes = {
	content: async ( p ) => {
		await select( p, 'pdhead1' );
		await section( p, 'content', 'section_title' );
	},
	style: async ( p ) => {
		await select( p, 'pdhead1' );
		await section( p, 'style', 'section_title_style' );
	},
	type: async ( p ) => {
		await scenes.style( p );
		await p.click( '.refraction-control-typography_typography .refraction-control-popover-toggle-toggle-label' );
		await p.waitForTimeout( 400 );
	},
	button: async ( p ) => {
		await select( p, 'pdbtn01' );
		await section( p, 'style', 'section_style' );
	},
	shadow: async ( p ) => {
		await scenes.button( p );
		const t = p.locator( '.refraction-control-button_box_shadow_box_shadow_type .refraction-control-popover-toggle-toggle-label' );
		await t.scrollIntoViewIfNeeded();
		await t.click();
		await p.waitForTimeout( 400 );
	},
	list: async ( p ) => {
		await select( p, 'pdlist1' );
		await section( p, 'content', 'section_icon' );
		await p.click( '.refraction-repeater-row-item-title >> nth=0' );
		await p.waitForTimeout( 500 );
	},
	text: async ( p ) => {
		await select( p, 'pdtext1' );
		await p.waitForSelector( '.refraction-control-type-wysiwyg .mce-toolbar-grp' );
		await p.waitForTimeout( 500 );
	},
	code: async ( p ) => {
		// Another first: the code box takes its colours when it is made.
		await select( p, 'pdhead1' );
		await select( p, 'pdhtml1' );
		await p.waitForSelector( '.refraction-code-editor .ace_line' );
		await p.waitForTimeout( 500 );
	},
	layout: async ( p ) => {
		await select( p, 'pdbox01' );
		await section( p, 'layout', 'section_layout_container' );
	},
	border: async ( p ) => {
		await select( p, 'pdbox01' );
		await section( p, 'style', 'section_border' );
	},
	background: async ( p ) => {
		await select( p, 'pdbox01' );
		await section( p, 'style', 'section_background' );
	},
	advanced: async ( p ) => {
		await select( p, 'pdhead1' );
		await section( p, 'advanced', '_section_style' );
	},
	add: async ( p ) => {
		await p.evaluate( () => window.$e.route( 'panel/elements/categories' ) );
		await p.waitForTimeout( 500 );
	},
	page: async ( p ) => {
		await p.evaluate( () => window.$e.route( 'panel/page-settings/settings' ) );
		await p.waitForTimeout( 700 );
	},
	preferences: async ( p ) => {
		await p.evaluate( () => window.$e.route( 'panel/editor-preferences' ) );
		await p.waitForTimeout( 700 );
	},
	dirty: async ( p ) => { // Something to publish: the button is live.
		await scenes.content( p );
		await p.evaluate( () => window.$e.run( 'document/elements/settings', { container: window.refraction.getContainer( 'pdhead1' ), settings: { title: `Cabins ${ Date.now() }` }, options: { external: true } } ) );
		await p.waitForSelector( '.rf-er-publish:not(:disabled)' );
	},
	search: async ( p ) => {
		await scenes.content( p );
		await p.keyboard.press( 'Control+k' );
		await p.waitForTimeout( 400 );
		await p.keyboard.type( 'butt' );
		await p.waitForTimeout( 500 );
	},
	menu: async ( p ) => {
		await p.click( '.rf-er-rail__logo' );
		await p.waitForTimeout( 400 );
	},
	structure: async ( p ) => {
		await p.evaluate( () => window.$e.run( 'navigator/open' ) );
		await p.waitForTimeout( 600 );
	},
	site: async ( p ) => {
		await p.evaluate( () => window.$e.run( 'panel/global/open' ) );
		await p.waitForTimeout( 3500 );
	},
};
const EXTRA = { search: '.rf-er-pal', menu: '.rf-er-menu', structure: '#refraction-navigator' };

const names = Object.keys( scenes ).filter( ( n ) => ! ONLY.length || ONLY.includes( n ) );
// Four editors side by side; the scenes that change the whole editor come last in their own.
const groups = [ [], [], [], [] ];
names.forEach( ( n, i ) => groups[ i % 4 ].push( n ) );

await Promise.all( groups.filter( ( g ) => g.length ).map( async ( group ) => {
	const p = await editor();
	const side = await p.evaluate( async () => {
		window.$e.route( 'panel/elements/categories' );
		await new Promise( ( r ) => setTimeout( r, 400 ) );
		return Math.round( innerWidth - document.querySelector( '#refraction-panel' ).getBoundingClientRect().right );
	} );
	check( 'all', 'the panel stands at the right edge', 0 === side, side );

	for ( const name of group ) {
		try {
			await scenes[ name ]( p );
			for ( const theme of THEMES ) {
				await paint( p, theme );
				if ( 'code' === name ) {
					await scenes.code( p );
				}
				if ( [ 'layout', 'type' ].includes( name ) ) {
					const cut = await p.evaluate( () => [ ...document.querySelectorAll( '#refraction-panel input[type="number"]' ) ].filter( ( i ) => i.offsetParent ).map( ( i ) => {
						const s = getComputedStyle( i );
						const pen = document.createElement( 'canvas' ).getContext( '2d' );
						pen.font = `${ s.fontWeight } ${ s.fontSize } ${ s.fontFamily }`;
						return { text: i.value || i.placeholder, needs: pen.measureText( i.value || i.placeholder ).width, has: i.offsetWidth - parseFloat( s.paddingLeft ) - parseFloat( s.paddingRight ) - parseFloat( s.borderLeftWidth ) - parseFloat( s.borderRightWidth ), arrows: 'textfield' !== s.appearance && i.matches( '.refraction-slider-input input' ) };
					} ).filter( ( i ) => i.needs > i.has || i.arrows ) );
					check( name, `${ theme }: no number is cut off`, ! cut.length, cut );
				}
				await p.evaluate( () => document.body.classList.add( 'rf-er-open-top', 'rf-er-open-bottom' ) ); // the two bars wait behind their edges
				const got = await measure( p, EXTRA[ name ] ? `${ EXTRA[ name ] }, .rf-er-rail` : PANEL );
				await p.screenshot( { path: join( SHOTS, `${ name }-${ theme }.png` ) } );
				if ( 'dirty' === name ) {
					const publish = await p.evaluate( () => {
						const probe = document.body.appendChild( document.createElement( 'i' ) );
						probe.style.background = 'var(--rf-p-accent)';
						const out = [ getComputedStyle( document.querySelector( '.rf-er-publish' ) ).backgroundColor, getComputedStyle( probe ).backgroundColor ];
						probe.remove();
						return out;
					} );
					check( name, `${ theme }: Publish wears the theme's own colour`, publish[ 0 ] === publish[ 1 ] && 'rgba(0, 0, 0, 0)' !== publish[ 0 ], publish );
				}
				check( name, `${ theme }: every word and icon can be read`, got.total > 5 && ! got.bad.length, { total: got.total, bad: got.bad } );
			}
			if ( [ 'search', 'menu' ].includes( name ) ) {
				await p.keyboard.press( 'Escape' );
				await p.waitForTimeout( 200 );
			}
		} catch ( e ) {
			check( name, 'opens', false, e.message );
		}
	}
	await p.close();
} ) );

check( 'all', 'no script errors', ! errors.length, [ ...new Set( errors ) ] );
await browser.close();
wp( 'post', 'delete', id, '--force' );
console.log( failures ? `\n${ failures } FAILED` : '\nAll checks passed' );
process.exit( failures ? 1 : 0 );

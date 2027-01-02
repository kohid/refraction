#!/usr/bin/env node
/**
 * The Text Editor's Insert/edit link in Edit Mode: its box opens under the words, inside the panel, in the panel's own
 * colors in every theme, also where the words are at the end of a line; the floating panel stays while it is used;
 * the link is made; Link options (the gear) opens a readable window.
 *
 * Usage: node scripts/check-text-link.mjs --site DIR --port N [--shots DIR]
 */
import { kit, box, widget, sleep } from './lib/page-check.mjs';

const t = kit( 'text-link' );
const THEMES = [ 'auto-light', 'auto-dark', 'blueprint', 'contrast' ];
const words = '<p>Read our guide to booking a table for your party here</p>';

const paint = ( p, theme ) => p.evaluate( ( name ) => {
	const dark = ! [ 'auto-light', 'daylight' ].includes( name );
	if ( name.startsWith( 'auto' ) ) {
		document.documentElement.removeAttribute( 'data-refraction-theme' );
	} else {
		document.documentElement.setAttribute( 'data-refraction-theme', name );
	}
	[ [ '#e-theme-ui-light-css', ! dark ], [ '#e-theme-ui-dark-css', dark ] ].forEach( ( [ sel, on ] ) => {
		const sheet = document.querySelector( sel );
		if ( sheet ) {
			sheet.media = on ? 'all' : 'not all';
		}
	} );
}, theme );

/** Words and icons of a box too faint for what is behind them (4.5:1, icons 3:1). */
const faint = ( p, selector ) => p.evaluate( ( sel ) => {
	const rgba = ( c ) => {
		const x = document.createElement( 'canvas' ).getContext( '2d' );
		x.fillStyle = c;
		x.fillRect( 0, 0, 1, 1 );
		return [ ...x.getImageData( 0, 0, 1, 1 ).data ];
	};
	const light = ( c ) => c.slice( 0, 3 ).map( ( v ) => ( v / 255 <= 0.03928 ? v / 255 / 12.92 : ( ( v / 255 + 0.055 ) / 1.055 ) ** 2.4 ) ).reduce( ( sum, v, i ) => sum + v * [ 0.2126, 0.7152, 0.0722 ][ i ], 0 );
	const behind = ( el ) => {
		for ( let e = el; e; e = e.parentElement ) {
			const c = rgba( getComputedStyle( e ).backgroundColor );
			if ( c[ 3 ] > 250 ) {
				return c;
			}
		}
		return [ 255, 255, 255, 255 ];
	};
	const bad = [];
	document.querySelectorAll( `${ sel } :is(input, button, i, span, label, p, h1, li)` ).forEach( ( el ) => {
		const isIcon = el.matches( 'i.mce-ico' );
		const own = el.matches( 'input' ) ? el.value || el.placeholder : [ ...el.childNodes ].filter( ( n ) => 3 === n.nodeType ).map( ( n ) => n.data.trim() ).join( '' );
		if ( ! el.offsetWidth || ( ! own && ! isIcon ) || el.closest( '.screen-reader-text' ) ) {
			return;
		}
		const style = getComputedStyle( el, el.matches( 'input' ) && ! el.value ? '::placeholder' : null );
		const [ a, b ] = [ light( rgba( style.color ) ), light( behind( el ) ) ].sort( ( m, n ) => n - m );
		const ratio = ( a + 0.05 ) / ( b + 0.05 );
		if ( ratio < ( isIcon ? 3 : 4.5 ) ) {
			bad.push( [ el.tagName, own.slice( 0, 20 ) || el.className, ratio.toFixed( 2 ) ] );
		}
	} );
	return bad;
}, selector );

await t.run( async () => {
	const id = t.page( [ box( 'wrapbox', [ widget( 'textone', 'text-editor', { editor: words } ) ] ) ] );
	const { p, open, frame } = await t.editor( id );
	await open( 'textone' );
	await sleep( 1200 );

	// Words of the paragraph, chosen; then the button.
	const press = async ( from, to ) => {
		await p.evaluate( ( [ a, b ] ) => {
			const ed = tinymce.editors[ 0 ];
			ed.getBody().querySelector( 'p' ).normalize(); // A box that was closed leaves the words in pieces.
			const node = ed.getBody().querySelector( 'p' ).firstChild;
			const range = ed.dom.createRng();
			range.setStart( node, node.data.indexOf( a ) );
			range.setEnd( node, node.data.indexOf( b ) + b.length );
			ed.focus();
			ed.selection.setRng( range );
		}, [ from, to ] );
		await p.click( '.refraction-control-type-wysiwyg .mce-btn:has(.mce-i-link)' );
		await sleep( 700 );
	};
	const close = async () => {
		await p.keyboard.press( 'Escape' );
		await sleep( 400 );
	};
	const where = () => p.evaluate( () => {
		const bar = [ ...document.querySelectorAll( '.mce-inline-toolbar-grp' ) ].find( ( b ) => b.offsetWidth );
		const frameBox = tinymce.editors[ 0 ].getContainer().querySelector( 'iframe' ).getBoundingClientRect();
		if ( ! bar ) {
			return null;
		}
		const r = bar.getBoundingClientRect();
		const panel = document.querySelector( '#refraction-panel' ).getBoundingClientRect();
		const marked = tinymce.editors[ 0 ].getBody().querySelector( 'a[data-wplink-edit]' )?.getBoundingClientRect();
		const field = bar.querySelector( 'input' ).getBoundingClientRect();
		const buttons = [ ...bar.querySelectorAll( '.mce-btn' ) ].filter( ( b ) => b.offsetWidth ).map( ( b ) => b.getBoundingClientRect() );
		return {
			inPanel: r.left >= panel.left && r.right <= panel.right,
			gap: marked ? Math.round( r.top - frameBox.top - marked.bottom ) : null,
			oneRow: buttons.every( ( b ) => Math.abs( b.top + b.height / 2 - field.top - field.height / 2 ) < 4 ),
			field: Math.round( field.width ),
			inside: buttons.every( ( b ) => b.right <= r.right && b.width >= 28 && b.height >= 28 ),
			typing: document.activeElement === bar.querySelector( 'input' ),
			bar: [ r.left, r.top, r.width, r.height ].map( Math.round ),
			panel: [ panel.left, panel.right ].map( Math.round ),
		};
	} );

	for ( const [ name, from, to ] of [ [ 'the whole text', 'Read', 'here' ], [ 'one word at the start', 'Read', 'Read' ], [ 'one word at the end of a line', 'guide', 'guide' ] ] ) {
		await press( from, to );
		const at = await where();
		t.check( 'link box', `${ name }: in the panel, right under the words, one row, ready to type`, at && at.inPanel && at.gap >= 0 && at.gap < 24 && at.oneRow && at.inside && at.field >= 150 && at.typing, at );
		await close();
		t.check( 'link box', 'Escape closes the box and not the widget\'s settings', await p.evaluate( () => ! [ ...document.querySelectorAll( '.mce-inline-toolbar-grp' ) ].some( ( b ) => b.offsetWidth ) && !! document.querySelector( '.refraction-control-type-wysiwyg' ) ) );
	}

	await press( 'booking', 'table' );

	for ( const theme of THEMES ) {
		await paint( p, theme );
		await sleep( 400 );
		const bad = await faint( p, '.mce-inline-toolbar-grp' );
		const same = await p.evaluate( () => {
			const bar = [ ...document.querySelectorAll( '.mce-inline-toolbar-grp' ) ].find( ( b ) => b.offsetWidth );
			const probe = document.createElement( 'i' );
			probe.style.background = 'var(--rf-p-bg)';
			document.body.append( probe );
			const want = getComputedStyle( probe ).backgroundColor;
			probe.remove();
			return [ getComputedStyle( bar ).backgroundColor, want ];
		} );
		t.check( theme, 'the link box wears the panel\'s colors and can be read', same[ 0 ] === same[ 1 ] && ! bad.length, { same, bad } );
		await t.shot( p, `box-${ theme }` );
	}

	// The gear: link options.
	await p.locator( '.mce-inline-toolbar-grp .mce-btn:visible' ).last().click();
	await p.locator( '#wp-link-wrap' ).waitFor( { state: 'visible' } );
	await sleep( 900 );

	for ( const theme of THEMES ) {
		await paint( p, theme );
		await sleep( 400 );
		const bad = await faint( p, '#wp-link-wrap' );
		t.check( theme, 'Link options can be read', ! bad.length, bad );
		await t.shot( p, `options-${ theme }` );
	}

	const tick = await p.evaluate( () => {
		const r = document.querySelector( '#wp-link-target' ).getBoundingClientRect();
		const l = document.querySelector( '#wp-link-target' ).closest( 'label' ).getBoundingClientRect();
		return [ r.width, r.height, Math.abs( r.top + r.height / 2 - l.top - l.height / 2 ) ];
	} );
	t.check( 'options', 'the new tab box is whole and in line with its words', tick[ 0 ] === tick[ 1 ] && tick[ 0 ] >= 14 && tick[ 2 ] < 4, tick );
	await p.fill( '#wp-link-url', 'https://example.com/book' );
	await p.check( '#wp-link-target' );
	await p.click( '#wp-link-submit' );
	await sleep( 1200 );
	const made = await frame.evaluate( () => {
		const a = document.querySelector( '[data-id="textone"] a' );
		return a ? [ a.textContent, a.getAttribute( 'href' ), a.target ] : [];
	} );
	t.check( 'edit mode', 'the link shows in the page', 'booking a table' === made[ 0 ] && 'https://example.com/book' === made[ 1 ] && '_blank' === made[ 2 ], made );

	// The side not pinned: it floats, and stays while the link box is used, though the pointer is outside the panel.
	await paint( p, 'auto-light' );
	await p.evaluate( () => {
		localStorage.setItem( 'refraction-sides', '{}' );
	} );
	await p.reload( { waitUntil: 'domcontentloaded' } );
	await p.waitForFunction( () => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 90000 } );
	await sleep( 2500 );
	await open( 'textone' );
	await sleep( 1200 );
	const pinned = await p.evaluate( () => JSON.parse( localStorage.getItem( 'refraction-sides' ) || '{}' ).right );
	await p.mouse.move( 1439, 450 ); // The edge: the side comes out.
	await sleep( 900 );
	await press( 'Read', 'Read' );
	await p.mouse.move( 500, 500 );
	await sleep( 1500 );
	const float = await where();
	t.check( 'floating panel', 'it stays while the link box is open', ! pinned && float && float.inPanel && float.panel[ 1 ] <= 1440, { pinned, float } );
	await t.shot( p, 'floating' );
	await close();
	await p.evaluate( () => document.activeElement?.blur() );
	await p.mouse.move( 480, 480 );
	await sleep( 3500 );
	t.check( 'floating panel', 'and goes again when it is closed', await p.evaluate( () => document.querySelector( '#refraction-panel' ).getBoundingClientRect().left >= innerWidth - 2 || ! document.querySelector( '#refraction-panel' ).checkVisibility( { visibilityProperty: true, opacityProperty: true } ) ) );
} );

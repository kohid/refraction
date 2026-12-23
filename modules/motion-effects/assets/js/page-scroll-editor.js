/**
 * Page Settings > Scrolling in the editor. The section dots and the progress line show as soon as they are chosen.
 * "Try It Here" lets the canvas scroll as on the site, with the containers' Scrolling Effects, until it is stopped
 * (the button again, the chip on the canvas, or Escape). The site's own scripts do the work (page-scroll.js, doors.js).
 */
( function() {
	const editor = () => window.parent && window.parent !== window && window.parent.refraction;
	const text = window.refractionPageScrollText || {};
	const root = document.documentElement;
	const wait = { timer: 0 };
	let shown = null; // Stops the dots and the line.
	let trial = null; // Stops a trial.

	const pageModel = () => editor()?.settings?.page?.model;

	/**
	 * The same limits as Pure_Page_Scroll_Settings::normalize().
	 *
	 * @param {Object} s The page's settings.
	 * @return {Object|null} The config, or null for a page that scrolls as usual.
	 */
	function fromSettings( s ) {
		const number = ( key, fallback, min, max ) => {
			const raw = s[ key ] && 'object' === typeof s[ key ] ? s[ key ].size : s[ key ];

			return Math.max( min, Math.min( max, '' === raw || null === raw || undefined === raw || isNaN( Number( raw ) ) ? fallback : Number( raw ) ) );
		};
		const pick = ( key, allowed ) => ( allowed.includes( s[ key ] ) ? s[ key ] : allowed[ 0 ] );
		const mode = pick( 'rf_page_scroll', [ '', 'sections', 'smooth', 'snap' ] );
		const line = pick( 'rf_page_scroll_line', [ '', 'top', 'bottom' ] );

		return mode || line ? {
			mode,
			line,
			speed: number( 'rf_page_scroll_speed', 900, 300, 2500 ),
			easing: pick( 'rf_page_scroll_easing', [ 'inout', 'out', 'linear' ] ),
			smoothness: number( 'rf_page_scroll_smoothness', 5, 1, 10 ),
			reach: number( 'rf_page_scroll_reach', 100, 50, 250 ),
			glide: 'yes' === ( s.rf_page_scroll_glide ?? 'yes' ),
			snap: pick( 'rf_page_scroll_snap', [ 'proximity', 'mandatory' ] ),
			dots: 'yes' === s[ { sections: 'rf_page_scroll_dots', snap: 'rf_page_scroll_snap_dots' }[ mode ] ],
			look: pick( 'rf_page_scroll_dots_look', [ 'dots', 'lines', 'numbers', 'names' ] ),
			side: pick( 'rf_page_scroll_dots_side', [ 'right', 'left' ] ),
			offset: number( 'rf_page_scroll_offset', 0, 0, 400 ),
			touch: true, // The canvas at phone size still has a mouse.
			labels: text,
		} : null;
	}

	const wrap = () => document.querySelector( '.refraction-edit-mode .refraction-section-wrap, .refraction-edit-area-active > .refraction-section-wrap, .refraction-section-wrap' );
	const sections = () => Array.from( wrap()?.children || [] ).filter( ( el ) => el.classList.contains( 'refraction-element' ) );

	function show() {
		shown?.();
		shown = null;

		const cfg = pageModel() && fromSettings( pageModel().toJSON() );

		if ( cfg && ! trial && window.refractionPageScroller ) {
			shown = window.refractionPageScroller.run( cfg, sections(), { show: true } );
		}
	}

	const showSoon = () => {
		window.clearTimeout( wait.timer );
		wait.timer = window.setTimeout( show, 200 );
	};

	function chip() {
		const box = document.createElement( 'div' );
		const button = document.createElement( 'button' );

		box.className = 'rf-page-trial';
		box.setAttribute( 'role', 'status' );
		box.append( text.trying || '' );
		button.type = 'button';
		button.textContent = text.stop || '';
		button.addEventListener( 'click', () => trial?.() );
		box.appendChild( button );
		document.body.appendChild( box );

		return () => box.remove();
	}

	function start() {
		if ( window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches ) {
			editor().notifications?.showToast( { message: text.reduced } );
			return;
		}

		const list = sections();
		const doors = window.refractionDoors;
		const data = window.refractionFrontend?.config?.elements?.data || {};
		const cfg = fromSettings( pageModel().toJSON() );
		const undo = [ chip() ];

		shown?.();
		shown = null;
		root.classList.add( 'rf-doors-playing' );
		undo.push( () => root.classList.remove( 'rf-doors-playing' ) );

		if ( doors && list.length ) {
			undo.push( doors.mount( wrap(), list.map( ( el ) => ( { el, cfg: doors.fromSettings( data[ el.getAttribute( 'data-model-cid' ) ]?.toJSON() ) } ) ) ) );
		}

		if ( cfg ) {
			undo.push( window.refractionPageScroller.run( cfg, list ) );
		}

		const escape = ( e ) => 'Escape' === e.key && trial?.();

		[ window, window.parent ].forEach( ( w ) => {
			w.addEventListener( 'keydown', escape );
			undo.push( () => w.removeEventListener( 'keydown', escape ) );
		} );

		trial = () => {
			trial = null;
			undo.splice( 0 ).reverse().forEach( ( fn ) => fn() );
			show();
		};
	}

	/**
	 * The preview builds `refractionFrontend` after this script runs: wait for it, then hook in.
	 * @param {number} tries
	 */
	function hook( tries ) {
		const fe = window.refractionFrontend;

		if ( ! fe?.config?.elements || ! fe.isEditMode?.() || ! pageModel() || ! wrap() || ! editor().channels ) {
			if ( tries < 300 ) {
				window.setTimeout( () => hook( tries + 1 ), 100 );
			}
			return;
		}

		const channel = editor().channels.editor;
		const model = pageModel();
		const onTry = () => ( trial ? trial() : start() );
		const onChange = ( changed ) => {
			if ( Object.keys( changed.changed || {} ).some( ( key ) => 0 === key.indexOf( 'rf_page_scroll' ) ) ) {
				if ( trial ) {
					trial();
					window.clearTimeout( wait.timer );
					wait.timer = window.setTimeout( start, 200 );
				} else {
					showSoon();
				}
			}
		};

		channel.on( 'refraction:pageScroll:try', onTry );
		model.on( 'change', onChange );
		window.addEventListener( 'pagehide', () => {
			channel.off( 'refraction:pageScroll:try', onTry );
			model.off( 'change', onChange );
		} );
		// A container added, moved or removed: its dot too. An edit ends a trial.
		new MutationObserver( () => ( trial ? trial() : showSoon() ) ).observe( wrap(), { childList: true } );
		show();
	}

	if ( /[?&]refraction-preview=/.test( window.location.search ) ) {
		hook( 0 );
	}
}() );

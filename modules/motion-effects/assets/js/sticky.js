/**
 * Refraction Sticky, front end and editor preview. No jQuery.
 *
 * The element switches to `position: fixed` when its natural position reaches the offset, and a hidden
 * placeholder with the same size keeps its place in the flow, so the page does not jump. Clearing happens
 * when the placeholder comes back into range. The WordPress admin bar height is added to a top offset only
 * when the bar is really fixed (it is not on small screens). "Stay in column" keeps the element inside its
 * parent. Past the effects offset the element gets `.rf-sticky--effects` (shrink / solid background styles
 * are CSS on that class).
 *
 * In a header that stays on the screen itself (Header Settings > Position) the container does not move: the header
 * holds it, and it takes its scrolled style together with the header (theme-builder's header/scroll.js).
 *
 * Config comes from `data-rf-sticky` (clamped by PHP); in the editor preview it is built from the element
 * settings with the same limits.
 */
( function () {
	'use strict';

	const entries = new Set();
	let frame = 0;
	let bound = false;
	let reserved = 0;

	const clamp = ( v, lo, hi ) => Math.max( lo, Math.min( hi, v ) );
	const num = ( v, def, lo, hi ) => {
		const n = parseFloat( v );
		return clamp( isFinite( n ) ? n : def, lo, hi );
	};

	function currentDevice() {
		const fe = window.refractionFrontend;

		if ( fe && fe.getCurrentDeviceMode ) {
			try {
				const mode = fe.getCurrentDeviceMode();

				if ( mode ) {
					return mode;
				}
			} catch ( e ) { /* fall through */ }
		}

		return document.body.getAttribute( 'data-refraction-device-mode' ) || ( window.innerWidth <= 767 ? 'mobile' : window.innerWidth <= 1024 ? 'tablet' : 'desktop' );
	}

	function validDevices() {
		const fe = window.refractionFrontend;

		try {
			if ( fe && fe.breakpoints && fe.breakpoints.getActiveBreakpointsList ) {
				return fe.breakpoints.getActiveBreakpointsList( { withDesktop: true } );
			}
		} catch ( e ) { /* fall through */ }

		return [ 'desktop', 'tablet', 'mobile' ];
	}


	// A list chosen before the phone views and Mobile Landscape existed keeps its meaning: "mobile" took in the phones
	// and "tablet" the 820px screens (Pure_Motion_Settings::with_newer_devices() in PHP).
	function withNewerDevices( list ) {
		const phones = [ 'phone_lg', 'phone_md', 'phone_sm', 'phone_xs' ];

		if ( list.some( ( d ) => 'mobile_extra' === d || phones.indexOf( d ) > -1 ) ) {
			return list;
		}

		return list.concat( list.indexOf( 'mobile' ) > -1 ? phones : [], list.indexOf( 'tablet' ) > -1 ? [ 'mobile_extra' ] : [] );
	}

	/** Same rules as Pure_Sticky_Settings::normalize() in PHP. */
	function fromSettings( s ) {
		if ( 'top' !== s.rf_sticky && 'bottom' !== s.rf_sticky ) {
			return null;
		}

		const valid = validDevices();

		return {
			side: s.rf_sticky,
			devices: Array.isArray( s.rf_sticky_on ) && s.rf_sticky_on.length ? valid.filter( ( d ) => withNewerDevices( s.rf_sticky_on ).indexOf( d ) > -1 ) : valid,
			offset: Math.round( num( s.rf_sticky_offset, 0, 0, 1000 ) ),
			effectsOffset: Math.round( num( s.rf_sticky_effects_offset, 0, 0, 5000 ) ),
			inParent: 'yes' === s.rf_sticky_parent,
		};
	}

	function adminBarHeight() {
		const bar = document.getElementById( 'wpadminbar' );

		if ( ! bar || 'fixed' !== window.getComputedStyle( bar ).position ) {
			return 0;
		}

		return bar.offsetHeight;
	}

	/**
	 * A header that scrolls away with only this container kept: its containers' own scrolled looks follow the container.
	 *
	 * @param {HTMLElement} el
	 * @param {boolean}     on
	 */
	function headerRows( el, on ) {
		const header = el.closest( '.refraction-location-header' );

		if ( header && ! isLed( el ) ) {
			header.classList.toggle( 'rf-rows-scrolled', on );
		}
	}

	function unstick( entry ) {
		if ( entry.placeholder && entry.placeholder.parentNode ) {
			entry.placeholder.parentNode.removeChild( entry.placeholder );
		}

		if ( entry.stuck ) {
			headerRows( entry.el, false );
		}

		entry.placeholder = null;
		entry.stuck = false;
		entry.el.classList.remove( 'rf-sticky--fixed', 'rf-sticky--effects' );
		[ 'position', 'top', 'bottom', 'left', 'width' ].forEach( ( p ) => {
			entry.el.style[ p ] = '';
		} );
	}

	const HEADER = '.refraction-location-header, .rf-header-tried';

	function isLed( el ) {
		const header = el.closest( HEADER );

		return !! header && [ 'fixed', 'sticky' ].includes( window.getComputedStyle( header ).position );
	}

	function stick( entry ) {
		const el = entry.el;
		const rect = el.getBoundingClientRect();
		const cs = window.getComputedStyle( el );
		const ph = document.createElement( 'div' );

		ph.className = 'rf-sticky-placeholder';
		ph.setAttribute( 'aria-hidden', 'true' );
		ph.style.cssText = 'width:' + rect.width + 'px;height:' + rect.height + 'px;margin:' + cs.margin + ';flex:' + cs.flex + ';align-self:' + cs.alignSelf + ';visibility:hidden;pointer-events:none;';
		// Out of the flow in the same step as the placeholder comes in, or the browser scrolls to make up for its height.
		el.style.position = 'fixed';
		el.parentNode.insertBefore( ph, el );

		entry.placeholder = ph;
		entry.stuck = true;
		el.classList.add( 'rf-sticky--fixed' );
	}

	function update( entry, device, vh, bar ) {
		const { el, cfg } = entry;

		if ( ! el.isConnected ) {
			entries.delete( entry );
			return;
		}

		if ( cfg.devices.indexOf( device ) < 0 ) {
			if ( entry.stuck || el.classList.contains( 'rf-sticky--led' ) ) {
				unstick( entry );
				el.classList.remove( 'rf-sticky--led' );
			}

			return;
		}

		const led = isLed( el );

		if ( led !== el.classList.contains( 'rf-sticky--led' ) ) {
			unstick( entry );
			el.classList.toggle( 'rf-sticky--led', led );
			el.classList.toggle( 'rf-sticky--effects', led && !! el.closest( '.rf-scrolled' ) );
		}

		if ( led ) {
			return;
		}

		const ref = ( entry.stuck ? entry.placeholder : el ).getBoundingClientRect();
		const top = cfg.offset + ( 'top' === cfg.side ? bar : 0 );
		const gap = cfg.offset;
		const shouldStick = 'top' === cfg.side ? ref.top < top : ref.bottom > vh - gap;

		if ( shouldStick && ! entry.stuck ) {
			stick( entry );
		} else if ( ! shouldStick && entry.stuck ) {
			unstick( entry );
		}

		if ( ! entry.stuck ) {
			return;
		}

		const ph = entry.placeholder.getBoundingClientRect();
		const height = el.offsetHeight;
		let y = 'top' === cfg.side ? top : vh - gap - height;

		if ( cfg.inParent && el.parentElement ) {
			const parent = ( entry.placeholder.parentElement || el.parentElement ).getBoundingClientRect();
			y = 'top' === cfg.side ? Math.min( y, parent.bottom - height ) : Math.max( y, parent.top );
		}

		el.style.position = 'fixed';
		el.style.left = ph.left + 'px';
		el.style.width = ph.width + 'px';
		el.style.bottom = 'auto';
		el.style.top = y + 'px';

		const past = window.pageYOffset > cfg.effectsOffset;

		el.classList.toggle( 'rf-sticky--effects', past );
		headerRows( el, past );
	}

	/**
	 * How much of the top of the screen the sticky bars cover, told to the browser: links to a place on the page and
	 * the Tab key then stop below them. Narrow boxes (a side menu) and those that stay in their column do not count,
	 * nor does a bar further down the page until it is stuck.
	 *
	 * @param {string} device
	 * @param {number} bar    Height of the fixed admin bar.
	 */
	function reserve( device, bar ) {
		const root = document.documentElement;
		let room = 0;

		entries.forEach( ( { el, cfg, stuck } ) => {
			if ( 'top' !== cfg.side || cfg.inParent || cfg.devices.indexOf( device ) < 0 || el.classList.contains( 'rf-sticky--led' ) ) {
				return;
			}

			const rect = el.getBoundingClientRect();

			if ( rect.width < window.innerWidth * 0.6 || rect.height > window.innerHeight * 0.5 || ( ! stuck && rect.top + window.pageYOffset > window.innerHeight ) ) {
				return;
			}

			room = Math.max( room, Math.ceil( cfg.offset + bar + rect.height ) );
		} );

		if ( room === reserved ) {
			return;
		}

		// Space set in Page Settings > Scrolling, or by the theme, is the person's own choice.
		if ( ! reserved && parseFloat( window.getComputedStyle( root ).scrollPaddingTop ) > 0 ) {
			return;
		}

		reserved = room;
		root.style.scrollPaddingTop = room ? room + 'px' : '';
	}

	function tick() {
		frame = 0;
		const device = currentDevice();
		const vh = window.innerHeight;
		const bar = adminBarHeight();

		entries.forEach( ( entry ) => update( entry, device, vh, bar ) );
		reserve( device, bar );
	}

	function request() {
		if ( ! frame ) {
			frame = window.requestAnimationFrame( tick );
		}
	}

	function bind() {
		if ( bound ) {
			return;
		}

		bound = true;
		window.addEventListener( 'scroll', request, { passive: true } );
		window.addEventListener( 'resize', request, { passive: true } );
		window.addEventListener( 'load', request );
	}

	function setup( el, cfg, model ) {
		entries.forEach( ( e ) => {
			if ( e.el === el || ! e.el.isConnected ) {
				unstick( e );
				entries.delete( e );
			}
		} );

		el.classList.remove( 'rf-sticky' );

		if ( ! cfg ) {
			return;
		}

		el.classList.add( 'rf-sticky' );
		entries.add( { el, cfg, stuck: false, placeholder: null } );
		bind();
		request();

		if ( model && model.on && ! model.__rfSticky ) {
			model.__rfSticky = true;
			model.on( 'change', () => {
				window.setTimeout( () => {
					const next = document.querySelector( '[data-model-cid="' + el.getAttribute( 'data-model-cid' ) + '"]' );

					if ( next ) {
						init( next );
					}
				}, 0 );
			} );
		}
	}

	function init( el ) {
		let cfg = null;
		let model = null;
		const attr = el.getAttribute( 'data-rf-sticky' );

		if ( attr ) {
			try {
				cfg = JSON.parse( attr );
			} catch ( e ) {
				cfg = null;
			}
		} else if ( el.getAttribute( 'data-model-cid' ) ) {
			const fe = window.refractionFrontend;
			const cid = el.getAttribute( 'data-model-cid' );

			if ( fe && fe.config && fe.config.elements.data[ cid ] ) {
				model = fe.config.elements.data[ cid ];
				const s = {};

				Object.keys( model.attributes ).forEach( ( k ) => {
					if ( 0 === k.indexOf( 'rf_sticky' ) ) {
						const v = model.attributes[ k ];
						s[ k ] = v && v.toJSON ? v.toJSON() : v;
					}
				} );

				cfg = fromSettings( s );
			}
		}

		setup( el, cfg, model );
	}

	/** The editor preview builds `refractionFrontend` after this script runs: wait for it, then hook in. */
	function hookIntoEditor( tries ) {
		const fe = window.refractionFrontend;

		if ( fe && fe.hooks && fe.config && fe.config.elements && fe.isEditMode && fe.isEditMode() ) {
			fe.hooks.addAction( 'frontend/element_ready/global', ( $scope ) => {
				const el = $scope && $scope[ 0 ];

				if ( el ) {
					init( el );
				}
			} );

			// Elements already rendered before the hook existed.
			Array.prototype.forEach.call( document.querySelectorAll( '.refraction-element[data-model-cid]' ), init );
			return;
		}

		if ( tries < 300 ) {
			window.setTimeout( () => hookIntoEditor( tries + 1 ), 100 );
		}
	}

	function boot() {
		Array.prototype.forEach.call( document.querySelectorAll( '[data-rf-sticky]' ), init );

		if ( /[?&]refraction-preview=/.test( window.location.search ) ) {
			hookIntoEditor( 0 );
		}
	}

	window.refractionSticky = { fromSettings };

	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', () => window.setTimeout( boot, 0 ) );
	} else {
		window.setTimeout( boot, 0 );
	}
}() );

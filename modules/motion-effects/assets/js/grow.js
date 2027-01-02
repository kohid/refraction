/**
 * Container > Style > Reveal animation > Grows with the scroll. The container starts as a smaller box and grows, with
 * its background, as the page scrolls: to the edges of the screen ("edges"), or until it fills it while the page holds
 * it in place ("fill": it sits in a taller .rf-grow-track printed by PHP; "edges" has one when it has a color around it). --rf-grow-p goes from 0 to 1 and the CSS
 * draws it (frontend.scss). Off for reduced motion and on the devices not chosen: then it is full from the start.
 *
 * In the editor nothing follows the scroll: grow-editor.js shows each setting and plays the move.
 */
( function() {
	const reduce = window.matchMedia( '(prefers-reduced-motion: reduce)' );
	const root = document.documentElement;
	const clamp = ( n, min, max ) => Math.max( min, Math.min( max, n ) );
	const items = new Set();
	let frame = 0;

	function device() {
		try {
			return window.refractionFrontend.getCurrentDeviceMode();
		} catch ( e ) { // Not ready yet: the width says it.
			return ( window.innerWidth <= 767 && 'mobile' ) || ( window.innerWidth <= 1024 ? 'tablet' : 'desktop' );
		}
	}

	function set( el, p ) {
		el.style.setProperty( '--rf-grow-p', p.toFixed( 4 ) );
		el.classList.toggle( 'is-grown', p >= 1 );
	}

	/**
	 * As wide as the screen: how far the box sits from the side it starts at. Offsets, not what is seen: a container on
	 * its way in (Scrolling Effect) is shifted for a moment.
	 *
	 * @param {Element} outer The container, or the taller box around it.
	 */
	function widen( outer ) {
		const width = root.clientWidth;
		let left = 0;

		outer.style.setProperty( '--rf-grow-x', '0px' );
		outer.style.setProperty( '--rf-grow-vw', `${ width }px` );

		for ( let el = outer; el; el = el.offsetParent ) {
			left += el.offsetLeft + ( el === outer ? 0 : el.clientLeft );
		}

		const rtl = 'rtl' === window.getComputedStyle( outer.parentElement ).direction;

		outer.style.setProperty( '--rf-grow-x', `${ rtl ? left + outer.offsetWidth - width : -left }px` );
	}

	/**
	 * Overflow Hidden on something around it would end the holding in place; "clip" hides the same and does not.
	 *
	 * @param {Element} track
	 */
	function letStick( track ) {
		for ( let el = track.parentElement; el && el !== root; el = el.parentElement ) {
			const { overflowX, overflowY } = window.getComputedStyle( el );
			const scrolls = /auto|scroll/.test( overflowY ) && el.scrollHeight > el.clientHeight + 1;

			// On the body it belongs to the whole page, unless the page's root has its own.
			if ( scrolls || ( el === document.body && 'visible' === window.getComputedStyle( root ).overflowX ) ) {
				continue;
			}

			if ( 'hidden' === overflowX || 'hidden' === overflowY ) {
				el.style.overflowX = 'hidden' === overflowX ? 'clip' : 'visible';
				el.style.overflowY = 'hidden' === overflowY ? 'clip' : 'visible';
			}
		}
	}

	function measure( item ) {
		const { el, track, outer, cfg } = item;
		const style = window.getComputedStyle( el );

		item.on = ! reduce.matches && cfg.devices.includes( device() ) && !! outer.offsetParent && ! el.closest( '.rf-hp-on' );
		el.classList.toggle( 'rf-grow-off', ! item.on );
		widen( outer );

		if ( track && 'fill' === cfg.mode ) {
			// Taller than the screen: it is held by its last screen.
			const over = Math.max( 0, el.offsetHeight - window.innerHeight );
			const own = window.getComputedStyle( track );
			const [ length, hold ] = [ '--rf-grow-length', '--rf-grow-hold' ].map( ( name, i ) => parseFloat( own.getPropertyValue( name ) || [ 100, 30 ][ i ] ) );

			el.style.setProperty( '--rf-grow-top', `${ -over }px` );
			item.start = over;
			item.span = ( track.offsetHeight - el.offsetHeight ) * ( length / Math.max( 1, length + hold ) );
		} else {
			item.start = -window.innerHeight;
			item.span = window.innerHeight * ( parseFloat( style.getPropertyValue( '--rf-grow-scroll' ) || 70 ) / 100 );
		}
	}

	function progress( { outer, cfg, start, span } ) {
		const y = window.scrollY;
		// Its place in the page's flow, also while a Scrolling Effect moves it.
		const top = outer.hasAttribute( 'data-rf-door-top' ) ? Number( outer.getAttribute( 'data-rf-door-top' ) ) : outer.getBoundingClientRect().top + y;
		let from = top + start;
		let to = from + span;

		if ( 'edges' === cfg.mode ) {
			// On the first screen it starts with the first turn of the wheel; at the end of the page it is full.
			if ( from < 0 ) {
				[ from, to ] = [ 0, span ];
			}

			const last = root.scrollHeight - window.innerHeight;

			if ( to > last && last > from ) {
				to = last;
			}
		}

		return clamp( ( y - from ) / Math.max( 1, to - from ), 0, 1 );
	}

	function draw() {
		frame = 0;

		const list = [ ...items ].filter( ( item ) => item.el.isConnected );
		const at = list.map( ( item ) => ( item.on ? progress( item ) : 1 ) );

		list.forEach( ( item, i ) => {
			if ( at[ i ] !== item.p ) {
				item.p = at[ i ];
				set( item.el, item.p );
			}

			item.el.classList.remove( 'rf-grow-wait' );
		} );
	}

	const request = () => {
		frame = frame || window.requestAnimationFrame( draw );
	};
	const again = () => {
		items.forEach( ( item ) => item.el.isConnected && measure( item ) );
		request();
	};

	function init() {
		document.querySelectorAll( '[data-rf-grow]' ).forEach( ( el ) => {
			const parent = el.parentElement;
			const track = parent.classList.contains( 'rf-grow-track' ) ? parent : null;

			if ( track ) {
				letStick( track );
			}

			items.add( { el, track, outer: track || el, cfg: JSON.parse( el.getAttribute( 'data-rf-grow' ) ), p: null } );
		} );

		if ( ! items.size ) {
			return;
		}

		again();
		window.addEventListener( 'scroll', request, { passive: true, capture: true } );
		window.addEventListener( 'resize', again );
		window.addEventListener( 'load', again );
		document.addEventListener( 'refraction:doors:measured', request );
		reduce.addEventListener?.( 'change', again );

		if ( 'ResizeObserver' in window ) {
			// A picture that loads, a tab that opens: places and widths change.
			const watch = new ResizeObserver( () => window.requestAnimationFrame( again ) );

			items.forEach( ( { outer } ) => watch.observe( outer.parentElement ) );
		}
	}

	window.refractionGrow = { set, widen };

	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
}() );

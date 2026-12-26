/**
 * A header that stays on the screen (Header Settings > Position: Fixed or Sticky), used by the site and by the
 * editor's Try It Here. The position is CSS; this adds `rf-scrolled` past the effects offset (the scrolled look is CSS
 * under that class; `rf-rows-scrolled` is the same for the containers' own looks), animates the logo to its scrolled size and hides the header while the page goes down.
 */
import { animate } from 'animejs';

const AWAY = {
	slide: ( far ) => ( { translateY: -far } ),
	fade: () => ( { opacity: 0 } ),
	scale: () => ( { opacity: 0, scale: 0.9 } ),
	flip: () => ( { opacity: 0, rotateX: -90 } ),
	blur: () => ( { opacity: 0, filter: 'blur(14px)' } ),
};
const HERE = {
	slide: { translateY: 0 },
	fade: { opacity: 1 },
	scale: { opacity: 1, scale: 1 },
	flip: { opacity: 1, rotateX: 0 },
	blur: { opacity: 1, filter: 'blur(0px)' },
};
const TURN = 6; // How far the page turns back before the header follows: a shaky finger does not count.

/**
 * @param {Object}      options
 * @param {HTMLElement} options.header The element with the position.
 * @param {HTMLElement} options.inner  The element with the background (the same one in the editor).
 * @param {HTMLElement} options.scope  Gets `rf-scrolled`: an ancestor of `inner`.
 * @param {Object}      options.cfg    Header_Scroll::config().
 * @return {Function} Puts everything back.
 */
export function run( { header, inner, scope, cfg } ) {
	const calm = window.matchMedia( '(prefers-reduced-motion: reduce)' );
	const logos = new Map();
	let scrolled = false;
	let hidden = false;
	let moving = null; // The hide or show animation.
	let last = window.scrollY;
	let turned = last; // Where the page last changed its direction.
	let down = true;
	let base = 0; // The header's height at the top of the page, which a sticky one keeps free.
	let settle = 0;
	let frame = 0;
	let width = window.innerWidth;

	const speed = () => ( calm.matches ? 0 : parseFloat( getComputedStyle( header ).getPropertyValue( '--rf-header-speed' ) ) || 300 );
	const position = () => getComputedStyle( header ).position;
	const until = cfg.until ?? cfg.at; // A page kept by a cache since before 0.209.0 has no `until`.
	const near = Math.max( cfg.hideAt, cfg.at ); // "Only near the top": where the page is still, or again, at its start.
	const pinned = () => [ 'fixed', 'sticky' ].includes( position() );

	/** A sticky header that gets smaller leaves its room free, so the page under it does not move. */
	function hold() {
		const room = 'sticky' === position() && base ? base - inner.offsetHeight : 0;
		const apart = header !== inner;

		header.style.paddingBottom = apart && room > 0 ? `${ room }px` : '';
		header.style.marginBottom = room && ( ! apart || room < 0 ) ? `${ room }px` : '';
	}

	/**
	 * One state for the whole header: containers with a Sticky of their own follow it (sticky.js marks them).
	 *
	 * @param {boolean} on
	 */
	function mark( on ) {
		scope.classList.toggle( 'rf-scrolled', on );
		scope.classList.toggle( 'rf-rows-scrolled', on );
		inner.querySelectorAll( '.rf-sticky--led' ).forEach( ( row ) => row.classList.toggle( 'rf-sticky--effects', on ) );
	}

	/** The height at the top of the page, also when it is opened halfway down. */
	function measure() {
		const was = scrolled;

		scope.classList.add( 'rf-header-measuring' );
		mark( false );
		logos.forEach( stopLogo );
		base = inner.offsetHeight;
		mark( was );
		void inner.offsetHeight;
		scope.classList.remove( 'rf-header-measuring' );
		hold();
	}

	function stopLogo( animation, img ) {
		animation.cancel();
		img.style.width = '';
		img.style.height = '';
		logos.delete( img );
	}

	const size = ( img ) => [ img.offsetWidth, img.offsetHeight ];

	function setScrolled( on, plays = true ) {
		if ( on === scrolled ) {
			return;
		}

		const images = Array.from( inner.querySelectorAll( '.refraction-theme-logo img' ) );
		const from = images.map( size );

		scrolled = on;
		logos.forEach( stopLogo );
		mark( on );

		if ( plays && speed() ) {
			images.forEach( ( img, i ) => {
				const [ w, h ] = size( img );

				if ( w === from[ i ][ 0 ] && h === from[ i ][ 1 ] ) {
					return;
				}

				const own = parseFloat( getComputedStyle( img ).getPropertyValue( '--rf-logo-speed' ) );

				// From size to size in pixels: `auto` can not be animated.
				logos.set( img, animate( img, {
					width: [ `${ from[ i ][ 0 ] }px`, `${ w }px` ],
					height: [ `${ from[ i ][ 1 ] }px`, `${ h }px` ],
					duration: own || speed(),
					ease: 'inOutQuad',
					onComplete: () => logos.has( img ) && stopLogo( logos.get( img ), img ),
				} ) );
			} );
		}

		window.clearTimeout( settle );
		settle = window.setTimeout( () => {
			settle = 0;
			hold();
		}, 1200 );
		hold();
	}

	/** Clean styles once it is back: a transform left on the header would trap an opened phone menu inside it. */
	function clean() {
		[ 'transform', 'opacity', 'filter' ].forEach( ( key ) => {
			header.style[ key ] = '';
		} );
	}

	function setHidden( on, done ) {
		if ( on === hidden ) {
			return;
		}

		hidden = on;
		moving?.cancel();
		header.classList.toggle( 'rf-header-away', on );
		// Its shadow too: a little further than its own height.
		moving = animate( header, {
			...( on ? AWAY[ cfg.hide ]( inner.offsetHeight + ( parseFloat( getComputedStyle( header ).top ) || 0 ) + 30 ) : HERE[ cfg.hide ] ),
			duration: Math.max( 1, speed() ),
			ease: on ? 'inQuad' : 'outQuad',
			onComplete: () => {
				moving = null;
				if ( ! on ) {
					clean();
				}
				done?.();
			},
		} );
	}

	/** Someone is using it: an open menu, or a link reached with the keyboard. */
	const inUse = () => !! inner.querySelector( '[aria-expanded="true"], :focus-visible' );

	function tick() {
		frame = 0;

		const bar = document.getElementById( 'wpadminbar' );
		const y = Math.max( 0, Math.min( window.scrollY, document.documentElement.scrollHeight - window.innerHeight ) );

		if ( bar ) {
			header.style.setProperty( '--rf-header-bar', `${ Math.max( 0, bar.getBoundingClientRect().bottom ) }px` );
		}

		if ( ! pinned() ) {
			setScrolled( false, false );
			hold();
			if ( hidden ) {
				setHidden( false );
			}
			last = y;
			return;
		}

		if ( 'drop' === cfg.back && cfg.hide ) {
			const past = y > ( scrolled ? Math.min( until, near ) : near );

			if ( ! past ) {
				setHidden( false );
				setScrolled( false );
			} else if ( ! scrolled && ! hidden ) {
				setHidden( true, () => {
					setScrolled( true, false );
					setHidden( false );
				} );
			}
			last = y;
			return;
		}

		setScrolled( y > ( scrolled ? until : cfg.at ) );

		if ( cfg.hide ) {
			if ( y !== last && down !== ( y > last ) ) {
				down = y > last;
				turned = last;
			}

			if ( y <= cfg.hideAt || inUse() ) {
				setHidden( false );
			} else if ( 'top' === cfg.back && y > near ) {
				setHidden( true );
			} else if ( Math.abs( y - turned ) > TURN ) {
				setHidden( down );
			}
		}

		last = y;
	}

	const ask = () => {
		frame = frame || window.requestAnimationFrame( tick );
	};
	const resized = () => {
		if ( width !== window.innerWidth ) {
			width = window.innerWidth;
			measure();
		}
		ask();
	};
	const loaded = () => {
		measure();
		ask();
	};
	const focused = () => inUse() && setHidden( false );
	const watch = new ResizeObserver( () => {
		// At the top and at rest its height is whatever it holds (a menu that opened, a logo that loaded).
		if ( ! scrolled && ! settle ) {
			base = inner.offsetHeight;
		}
		hold();
	} );

	if ( 'flip' === cfg.hide ) {
		header.style.transformOrigin = 'top';
	}

	header.classList.add( 'rf-header-live' );
	measure();
	setScrolled( pinned() && window.scrollY > cfg.at, false );
	tick();
	watch.observe( inner );
	window.addEventListener( 'scroll', ask, { passive: true } );
	window.addEventListener( 'resize', resized, { passive: true } );
	window.addEventListener( 'load', loaded );
	header.addEventListener( 'focusin', focused );

	return () => {
		watch.disconnect();
		window.cancelAnimationFrame( frame );
		window.clearTimeout( settle );
		window.removeEventListener( 'scroll', ask );
		window.removeEventListener( 'resize', resized );
		window.removeEventListener( 'load', loaded );
		header.removeEventListener( 'focusin', focused );
		moving?.cancel();
		logos.forEach( stopLogo );
		clean();
		[ 'paddingBottom', 'marginBottom', 'transformOrigin' ].forEach( ( key ) => {
			header.style[ key ] = '';
		} );
		header.style.removeProperty( '--rf-header-bar' );
		header.classList.remove( 'rf-header-live', 'rf-header-away' );
		mark( false );
	};
}

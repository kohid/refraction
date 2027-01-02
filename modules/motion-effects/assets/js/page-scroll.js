/**
 * Refraction page scrolling (Page Settings > Scrolling).
 *
 * - sections: each wheel turn, Page Down / Space / arrow key moves to the next or previous section (the page's
 *   top-level containers) with an eased animation. A section taller than the screen (a pinned scroll scene) scrolls
 *   through normally first and moves on at its end.
 * - smooth: the wheel scrolls with easing (no jump per notch); links on the page and the keys glide too.
 * - snap: the browser's own CSS scroll snapping to the sections.
 * - with any of them, or alone: a line that fills as the page is read. Section dots with sections and snap.
 *
 * Off for reduced motion (the line stays); on touch screens only when asked for (sections then use CSS snapping, smooth
 * stays native). Elements that scroll by themselves (a map, a code box) keep the wheel. Containers with a Scrolling
 * Effect (doors.js) stick and move: their place in the page is read from `data-rf-door-top`, never from the screen.
 *
 * On the site it runs once with window.refractionPageScroll. `window.refractionPageScroller.run( cfg )` returns a
 * function that stops it: the editor uses it (page-scroll-editor.js).
 */
( function() {
	'use strict';

	const root = document.documentElement;
	const query = ( q ) => window.matchMedia && window.matchMedia( q ).matches;
	const EASE = {
		inout: ( t ) => ( t < 0.5 ? 4 * t * t * t : 1 - ( Math.pow( ( -2 * t ) + 2, 3 ) / 2 ) ),
		out: ( t ) => 1 - Math.pow( 1 - t, 3 ),
		linear: ( t ) => t,
	};

	const maxScroll = () => root.scrollHeight - window.innerHeight;
	const jump = ( y ) => window.scrollTo( { top: y, behavior: 'instant' } );
	// A popup or a menu that locks the page: nothing behind it moves.
	const locked = () => [ root, document.body ].some( ( el ) => 'hidden' === window.getComputedStyle( el ).overflowY );
	// Where a section starts in the page's flow, also while it sticks or moves.
	const flowTop = ( el ) => ( el.hasAttribute( 'data-rf-door-top' ) ? Number( el.getAttribute( 'data-rf-door-top' ) ) : Math.round( el.getBoundingClientRect().top + window.scrollY ) );

	// An element under the pointer that can still scroll this way keeps the wheel.
	function scrollsItself( target, dy ) {
		for ( let el = target; el && el !== document.body && el !== root; el = el.parentElement ) {
			const style = window.getComputedStyle( el );

			if ( /(auto|scroll)/.test( style.overflowY ) && el.scrollHeight > el.clientHeight + 1 ) {
				if ( ( dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1 ) || ( dy < 0 && el.scrollTop > 0 ) ) {
					return true;
				}
			}
		}

		return false;
	}

	function pixels( e ) {
		if ( 1 === e.deltaMode ) {
			return e.deltaY * 16;
		}

		return 2 === e.deltaMode ? e.deltaY * window.innerHeight : e.deltaY;
	}

	// Keys that belong to a field or a button stay with it.
	function typing( e ) {
		const tag = ( e.target && e.target.tagName ) || '';

		return e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|VIDEO|AUDIO)$/.test( tag ) || !! ( e.target && e.target.isContentEditable );
	}

	/**
	 * @param {Object}    cfg        Pure_Page_Scroll_Settings::normalize().
	 * @param {Element[]} sections   The page's main containers.
	 * @param {Object}    [opt]
	 * @param {boolean}   [opt.show] Only what is seen (the dots and the line): the page scrolls as usual.
	 * @return {Function} Stops it and takes everything away.
	 */
	function run( cfg, sections, opt = {} ) {
		const off = new AbortController();
		const undo = [ () => off.abort() ];
		const labels = cfg.labels || {};
		const touch = query( '(pointer: coarse)' );
		const moves = cfg.mode && ! query( '(prefers-reduced-motion: reduce)' ) && ( ! touch || cfg.touch );
		const on = ( target, type, fn, options = {} ) => target.addEventListener( type, fn, { ...options, signal: off.signal } );
		const flag = ( value ) => {
			root.dataset.rfPageScroll = value;
			undo.push( () => delete root.dataset.rfPageScroll );
		};
		const topOf = ( el ) => flowTop( el ) - cfg.offset;
		// Goes to a place in the page; each way of scrolling has its own.
		let glideTo = ( y ) => window.scrollTo( { top: y, behavior: 'smooth' } );

		if ( cfg.line ) {
			line();
		}

		if ( ! moves ) {
			return stop;
		}

		if ( opt.show ) {
			dots();
			return stop;
		}

		if ( 'smooth' === cfg.mode ) {
			if ( ! touch ) {
				smooth();
			}
		} else if ( sections.length > 1 ) {
			if ( 'snap' === cfg.mode || touch ) {
				snap();
			} else {
				oneByOne();
			}

			dots();
		}

		return stop;

		function stop() {
			undo.splice( 0 ).reverse().forEach( ( fn ) => fn() );
		}

		// ---------------------------------------------------------------- snap

		function snap() {
			const names = [ 'rf-page-snap', 'rf-page-snap--' + ( 'sections' === cfg.mode ? 'proximity' : cfg.snap ) ];
			let marks = null;

			root.classList.add( ...names );
			root.style.setProperty( '--rf-page-offset', cfg.offset + 'px' );
			sections.forEach( ( el ) => el.classList.add( 'rf-page-section' ) );
			undo.push( () => {
				root.classList.remove( ...names );
				root.style.removeProperty( '--rf-page-offset' );
				sections.forEach( ( el ) => el.classList.remove( 'rf-page-section' ) );
				marks?.remove();
			} );

			// Containers that stick have no place to snap to: marks at their places in the page's flow stand in for them.
			const mark = () => {
				if ( ! sections.some( ( el ) => el.hasAttribute( 'data-rf-door-top' ) ) ) {
					return;
				}

				sections.forEach( ( el ) => el.classList.remove( 'rf-page-section' ) );

				if ( ! marks ) {
					marks = document.createElement( 'div' );
					marks.className = 'rf-page-marks';
					marks.setAttribute( 'aria-hidden', 'true' );
					sections.forEach( () => marks.appendChild( document.createElement( 'i' ) ) );
					document.body.appendChild( marks );
				}

				const base = marks.getBoundingClientRect().top + window.scrollY;

				sections.forEach( ( el, i ) => {
					marks.children[ i ].style.top = `${ flowTop( el ) - base }px`;
					marks.children[ i ].style.height = `${ el.offsetHeight }px`;
				} );
			};

			mark();
			on( document, 'refraction:doors:measured', mark );
		}

		// -------------------------------------------------------------- smooth

		function smooth() {
			let target = window.scrollY;
			let current = window.scrollY;
			let frame = 0;
			let last = 0;
			const rate = 24 - ( cfg.smoothness * 2 ); // Smoothness 1 (quick) to 10 (slow).
			const far = Math.min( rate, 6 ); // A link, Home and End: slow enough to see where the page goes.
			let pace = rate;

			const step = ( now ) => {
				const dt = last ? Math.min( 0.05, ( now - last ) / 1000 ) : 1 / 60;
				last = now;
				current += ( target - current ) * ( 1 - Math.exp( -dt * pace ) );

				if ( Math.abs( target - current ) < 0.5 ) {
					current = target;
				}

				jump( current );
				frame = current === target ? 0 : window.requestAnimationFrame( step );

				if ( ! frame ) {
					last = 0;
				}
			};
			const go = ( to, speed = rate ) => {
				pace = speed;

				if ( ! frame ) {
					current = window.scrollY;
				}

				target = Math.max( 0, Math.min( maxScroll(), to ) );

				if ( ! frame ) {
					frame = window.requestAnimationFrame( step );
				}
			};

			glideTo = ( to ) => go( to, far );
			undo.push( () => window.cancelAnimationFrame( frame ) );
			on( window, 'wheel', ( e ) => {
				if ( e.ctrlKey || e.shiftKey || e.defaultPrevented || Math.abs( e.deltaX ) > Math.abs( e.deltaY ) || scrollsItself( e.target, e.deltaY ) || locked() ) {
					return;
				}

				e.preventDefault();
				go( ( frame ? target : window.scrollY ) + ( pixels( e ) * cfg.reach / 100 ) );
			}, { passive: false } );

			// The scrollbar, a finger or "find" moved the page: follow from there.
			on( window, 'scroll', () => {
				if ( ! frame ) {
					current = target = window.scrollY;
				}
			}, { passive: true } );
			on( window, 'pointerdown', () => {
				window.cancelAnimationFrame( frame );
				frame = last = 0;
			}, { passive: true } );

			if ( cfg.glide ) {
				links();
				on( document, 'keydown', ( e ) => {
					const page = ( window.innerHeight - cfg.offset ) * 0.9;
					const from = frame ? target : window.scrollY;
					const to = {
						ArrowDown: from + 100, ArrowUp: from - 100, PageDown: from + page, PageUp: from - page,
						' ': from + ( e.shiftKey ? -page : page ), Home: 0, End: maxScroll(),
					}[ e.key ];

					if ( undefined !== to && ! typing( e ) && ! scrollsItself( e.target, to - from ) && ! locked() ) {
						e.preventDefault();
						go( to, [ 'Home', 'End' ].includes( e.key ) ? far : rate );
					}
				} );
			}

			flag( 'smooth' );
		}

		// ------------------------------------------------------------ sections

		function oneByOne() {
			let animating = false;
			let quietUntil = 0;
			let lastWheel = 0;

			function animateTo( to ) {
				const from = window.scrollY;
				const end = Math.max( 0, Math.min( maxScroll(), to ) );

				if ( Math.abs( end - from ) < 2 ) {
					return;
				}

				const ease = EASE[ cfg.easing ] || EASE.inout;
				const start = window.performance.now();

				animating = true;
				root.dataset.rfPageScrolling = '1';

				const step = ( now ) => {
					const t = Math.min( 1, ( now - start ) / cfg.speed );
					jump( from + ( ( end - from ) * ease( t ) ) );

					if ( t < 1 && ! off.signal.aborted ) {
						window.requestAnimationFrame( step );
						return;
					}

					animating = false;
					delete root.dataset.rfPageScrolling;
					// A trackpad keeps sending wheel events after the swipe: wait for a quiet moment before the next move.
					quietUntil = window.performance.now() + 120;
				};

				window.requestAnimationFrame( step );
			}

			/**
			 * Where to go for a move in direction `dir`, or null to let the page scroll by itself (inside a tall section, above
			 * the first section, or below the last one).
			 *
			 * @param {number} dir 1 down, -1 up.
			 * @return {number|null} The scroll position to move to.
			 */
			function nextStop( dir ) {
				const y = window.scrollY;
				const tops = sections.map( topOf );

				if ( y + 2 < tops[ 0 ] ) {
					return dir > 0 ? tops[ 0 ] : null; // Above the first section (a header): down goes to it.
				}

				const vh = window.innerHeight - cfg.offset;
				const heights = sections.map( ( el ) => el.offsetHeight );
				let i = tops.length - 1;

				while ( i > 0 && tops[ i ] > y + 2 ) {
					i--;
				}

				const bottom = tops[ i ] + heights[ i ];
				const tall = heights[ i ] > vh + 2;

				if ( dir > 0 ) {
					if ( tall && y + vh < bottom - 2 ) {
						return null; // Still inside a tall section: scroll through it.
					}

					return i + 1 < tops.length ? tops[ i + 1 ] : null; // After the last one: the footer scrolls normally.
				}

				if ( y > tops[ i ] + 2 ) {
					// Inside a section (or below the last one, in the footer).
					if ( y > bottom - 2 && i === tops.length - 1 ) {
						return tall ? bottom - vh : tops[ i ];
					}

					return tall ? null : tops[ i ];
				}

				if ( 0 === i ) {
					return null;
				}

				// To the previous section: a tall one is entered at its end, to scroll back up through it.
				return tops[ i - 1 ] + Math.max( 0, heights[ i - 1 ] - vh );
			}

			function move( dir, e ) {
				if ( animating ) {
					e.preventDefault();
					return;
				}

				const to = nextStop( dir );

				if ( null === to ) {
					return;
				}

				e.preventDefault();
				animateTo( to );
			}

			on( window, 'wheel', ( e ) => {
				const now = window.performance.now();
				const gap = now - lastWheel;
				lastWheel = now;

				if ( e.ctrlKey || Math.abs( e.deltaY ) < 2 || Math.abs( e.deltaX ) > Math.abs( e.deltaY ) || scrollsItself( e.target, e.deltaY ) || locked() ) {
					return;
				}

				// The tail of the last swipe: swallow it until the wheel goes quiet.
				if ( animating || ( now < quietUntil + 400 && gap < 120 ) ) {
					e.preventDefault();
					return;
				}

				move( e.deltaY > 0 ? 1 : -1, e );
			}, { passive: false } );

			on( document, 'keydown', ( e ) => {
				if ( typing( e ) || locked() ) {
					return;
				}

				const down = [ 'PageDown', 'ArrowDown' ].indexOf( e.key ) > -1 || ( ' ' === e.key && ! e.shiftKey );
				const up = [ 'PageUp', 'ArrowUp' ].indexOf( e.key ) > -1 || ( ' ' === e.key && e.shiftKey );

				if ( down || up ) {
					move( down ? 1 : -1, e );
				}
			} );

			glideTo = animateTo;

			if ( cfg.glide ) {
				links();
			}

			flag( 'sections' );
		}

		// --------------------------------------------------- links on the page

		function links() {
			on( document, 'click', ( e ) => {
				const link = e.target.closest?.( 'a[href*="#"]' );

				if ( ! link || e.defaultPrevented || 0 !== e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || ( link.target && '_self' !== link.target ) || link.pathname !== window.location.pathname || link.search !== window.location.search || link.hash.length < 2 ) {
					return;
				}

				let id = link.hash.slice( 1 );

				try {
					id = decodeURIComponent( id );
				} catch ( error ) {
					return;
				}

				const place = document.getElementById( id );

				if ( ! place ) {
					return; // An action (a popup) or a place that is not here.
				}

				const section = place.closest( '[data-rf-door-top]' );
				const inside = section ? flowTop( section ) + place.getBoundingClientRect().top - section.getBoundingClientRect().top : place.getBoundingClientRect().top + window.scrollY;

				e.preventDefault();
				glideTo( Math.round( inside - Math.max( cfg.offset, parseFloat( window.getComputedStyle( place ).scrollMarginTop ) || 0, parseFloat( window.getComputedStyle( root ).scrollPaddingTop ) || 0 ) ) );
				window.history.pushState( null, '', link.hash );

				// The keyboard goes on from there, as after a usual jump.
				if ( ! place.matches( 'a[href], button, input, select, textarea, [tabindex]' ) ) {
					place.setAttribute( 'tabindex', '-1' );
				}
				place.focus( { preventScroll: true } );
			} );
		}

		// ------------------------------------------------- the line and the dots

		function onMove( fn ) {
			let ticking = false;
			const ask = () => {
				if ( ! ticking ) {
					ticking = true;
					window.requestAnimationFrame( () => {
						ticking = false;

						if ( ! off.signal.aborted ) {
							fn();
						}
					} );
				}
			};

			on( window, 'scroll', ask, { passive: true } );
			on( window, 'resize', ask );
			on( window, 'load', ask );
			fn();
		}

		function line() {
			const bar = document.createElement( 'div' );

			bar.className = 'rf-page-line rf-page-line--' + cfg.line;
			bar.setAttribute( 'aria-hidden', 'true' );
			bar.appendChild( document.createElement( 'i' ) );
			document.body.appendChild( bar );
			undo.push( () => bar.remove() );
			onMove( () => bar.style.setProperty( '--rf-line-p', ( maxScroll() > 0 ? Math.min( 1, Math.max( 0, window.scrollY / maxScroll() ) ) : 0 ).toFixed( 4 ) ) );
		}

		function dots() {
			if ( ! cfg.dots || sections.length < 2 ) {
				return;
			}

			const nav = document.createElement( 'nav' );

			nav.className = `rf-page-dots rf-page-dots--${ cfg.look } rf-page-dots--${ cfg.side }`;
			nav.setAttribute( 'aria-label', labels.sections || 'Sections' );
			sections.forEach( ( el, i ) => {
				const name = el.querySelector( 'h1, h2, h3' )?.textContent.trim().slice( 0, 60 ) || ( labels.section || 'Section %s' ).replace( '%s', i + 1 );
				const button = document.createElement( 'button' );

				button.type = 'button';
				button.setAttribute( 'aria-label', name );

				if ( 'numbers' === cfg.look ) {
					button.textContent = String( i + 1 );
				}

				if ( 'names' === cfg.look ) {
					button.appendChild( document.createElement( 'span' ) ).textContent = name;
				} else {
					button.title = name;
				}

				button.addEventListener( 'click', () => glideTo( topOf( el ) ) );
				nav.appendChild( button );
			} );
			document.body.appendChild( nav );
			undo.push( () => nav.remove() );
			onMove( () => {
				const middle = window.scrollY + ( window.innerHeight / 2 );
				const active = Math.max( 0, sections.reduce( ( found, el, i ) => ( flowTop( el ) <= middle ? i : found ), 0 ) );

				Array.from( nav.children ).forEach( ( b, i ) => b.setAttribute( 'aria-current', i === active ? 'true' : 'false' ) );
			} );
		}
	}

	window.refractionPageScroller = { run };

	const site = window.refractionPageScroll;

	if ( site && ! /[?&]refraction-preview=/.test( window.location.search ) ) {
		const page = document.querySelector( '.refraction-' + site.id + '[data-refraction-type]' ) || document.querySelector( '[data-refraction-id="' + site.id + '"]' );

		run( site, page ? Array.from( page.children ).filter( ( el ) => el.matches( '.refraction-element, .rf-grow-track' ) ) : [] );
	}
}() );

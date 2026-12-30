import Base from 'refraction-frontend/handlers/base';
import { animate } from 'animejs';
import { easing } from 'refraction-frontend/utils/motion-easings';

/**
 * Dynamic Container's Entrance (0.121.0): when the list comes into view its items appear one after another, in sync,
 * and (as chosen) the widgets inside each one after the item. Each part gets its own delay (--rf-dc-d); the CSS moves
 * it from the chosen place (assets/scss/frontend.scss). Once all have appeared the classes go, so hover animations and
 * the widgets' own effects work as before. "Every time": armed again (hidden) once the list has left the screen.
 * In Edit Mode it plays when the widget is drawn and when an Entrance setting changes.
 */
const FROM = {
	'fade-up': ( d ) => [ `translate3d(0, ${ d }px, 0)`, '' ],
	'fade-down': ( d ) => [ `translate3d(0, ${ -d }px, 0)`, '' ],
	'fade-left': ( d ) => [ `translate3d(${ d }px, 0, 0)`, '' ],
	'fade-right': ( d ) => [ `translate3d(${ -d }px, 0, 0)`, '' ],
	fade: () => [ 'none', '' ],
	'zoom-in': () => [ 'scale(0.86)', '' ],
	'zoom-out': () => [ 'scale(1.12)', '' ],
	blur: () => [ 'none', 'blur(12px)' ],
	'flip-up': ( d ) => [ `perspective(900px) translate3d(0, ${ d / 2 }px, 0) rotateX(32deg)`, '' ],
	rise: ( d ) => [ `translate3d(0, ${ d }px, 0) rotate(3deg)`, '' ],
};

const reduced = () => !! ( window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches );

export default class DynamicContainer extends Base {
	getDefaultSettings() {
		return { selectors: { list: '.rf-dc' } };
	}

	getDefaultElements() {
		return { $list: this.findElement( this.getSettings( 'selectors' ).list ) };
	}

	options() {
		const s = this.getElementSettings();
		const num = ( v, d, lo, hi ) => Math.max( lo, Math.min( hi, Number.isFinite( Number( v ) ) && '' !== v && null !== v && undefined !== v ? Number( v ) : d ) );

		return {
			effect: FROM[ s.entrance ] ? s.entrance : '',
			parts: [ 'cascade', 'items', 'widgets' ].includes( s.entrance_parts ) ? s.entrance_parts : 'cascade',
			itemGap: num( s.entrance_item_gap, 120, 0, 2000 ),
			innerGap: num( s.entrance_inner_gap, 80, 0, 2000 ),
			duration: num( s.entrance_duration, 700, 100, 3000 ),
			distance: num( s.entrance_distance, 40, 0, 300 ),
			easing: easing( s.entrance_easing || 'glide' ),
			repeat: 'yes' === s.entrance_repeat,
		};
	}

	/** This list's own items (never those of a list inside an item). */
	items() {
		const list = this.elements.$list[ 0 ];

		return list ? Array.from( list.children ).filter( ( el ) => el.classList.contains( 'e-con' ) ) : [];
	}

	/**
	 * The widgets inside an item, in order (not those of a list inside it, nor those with their own entrance).
	 * @param {HTMLElement} item
	 */
	widgetsOf( item ) {
		const list = this.elements.$list[ 0 ];

		return Array.from( item.querySelectorAll( '.refraction-widget' ) ).filter( ( w ) => w.closest( '.rf-dc' ) === list && ! w.hasAttribute( 'data-rf-reveal' ) && ! w.classList.contains( 'refraction-invisible' ) && ! w.closest( '.refraction-invisible' ) );
	}

	/** Marks the parts that appear and gives each its delay; returns how long the whole entrance takes. */
	arm() {
		const o = this.opts;
		const list = this.elements.$list[ 0 ];
		const [ transform, blur ] = FROM[ o.effect ]( o.distance );
		let last = 0;

		list.style.setProperty( '--rf-dc-from', transform );
		list.style.setProperty( '--rf-dc-blur', blur || 'none' );
		list.style.setProperty( '--rf-dc-dur', o.duration + 'ms' );
		list.style.setProperty( '--rf-dc-ease', o.easing );

		const mark = ( el, delay ) => {
			el.classList.add( 'rf-dc-a' );
			el.style.setProperty( '--rf-dc-d', delay + 'ms' );
			this.parts.push( el );
			last = Math.max( last, delay );
		};

		this.items().forEach( ( item, i ) => {
			const start = i * o.itemGap;

			if ( 'widgets' !== o.parts ) {
				mark( item, start );
			}

			if ( 'items' !== o.parts ) {
				const first = 'cascade' === o.parts ? 1 : 0;
				this.widgetsOf( item ).forEach( ( w, k ) => mark( w, start + ( ( k + first ) * o.innerGap ) ) );
			}
		} );

		// Drawn hidden before the transitions apply.
		list.classList.add( 'is-armed' );
		list.classList.remove( 'is-in' );
		void list.offsetWidth; // eslint-disable-line no-void

		return last + o.duration;
	}

	/** Every part back to normal: no entrance classes or delays. */
	disarm() {
		const list = this.elements.$list[ 0 ];

		window.clearTimeout( this.doneTimer );
		( this.parts || [] ).forEach( ( el ) => {
			el.classList.remove( 'rf-dc-a' );
			el.style.removeProperty( '--rf-dc-d' );
		} );
		this.parts = [];

		if ( list ) {
			list.classList.remove( 'is-armed', 'is-in' );
		}
	}

	play() {
		const list = this.elements.$list[ 0 ];
		const total = this.total;

		list.classList.add( 'is-in' );
		this.shown = true;
		window.clearTimeout( this.doneTimer );
		// Played: everything back to normal (hover animations, the widgets' own effects).
		this.doneTimer = window.setTimeout( () => this.disarm(), total + 100 );
	}

	build() {
		this.unbuild();

		const list = this.elements.$list[ 0 ];
		this.opts = this.options();

		if ( ! list || ! this.opts.effect || ( window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches ) ) {
			return;
		}

		// Settings > Performance > Animations On The First Screen (0.146.0): on screen when the page opens, the items
		// show at once (no entrance to wait for).
		const first = ! this.built;
		this.built = true;

		if ( first && ! this.isEdit && document.body.classList.contains( 'rf-first-screen' ) ) {
			const r = list.getBoundingClientRect();

			if ( r.height > 0 && r.top < window.innerHeight && r.bottom > 0 ) {
				return;
			}
		}

		this.parts = [];
		this.total = this.arm();
		this.shown = false;

		if ( ! window.IntersectionObserver ) {
			this.play();
			return;
		}

		this.observer = new IntersectionObserver( ( entries ) => {
			entries.forEach( ( entry ) => {
				if ( entry.isIntersecting && ! this.shown ) {
					this.play();

					if ( ! this.opts.repeat ) {
						this.observer.disconnect();
					}
				} else if ( ! entry.isIntersecting && this.shown && this.opts.repeat && 0 === entry.intersectionRatio ) {
					// Left the screen completely: hidden again (out of sight), ready to play.
					this.disarm();
					this.parts = [];
					this.total = this.arm();
					this.shown = false;
				}
			} );
		}, { threshold: [ 0, 0.15 ] } );
		this.observer.observe( list );
	}

	unbuild() {
		if ( this.observer ) {
			this.observer.disconnect();
			this.observer = null;
		}

		this.disarm();
	}

	// ------------------------------------------------ the row to the screen's edges (0.173.0)

	/**
	 * How far the widget is from the window's left and right edges: "Run to the screen's edges" widens the scrolling
	 * row by these (CSS: --rf-dc-bl / --rf-dc-br), so it starts where the box starts and scrolls out to the edges.
	 */
	measureEdges() {
		const list = this.elements.$list[ 0 ];
		const host = this.$element[ 0 ];

		if ( ! list || ! host ) {
			return;
		}

		const r = host.getBoundingClientRect();
		const width = host.ownerDocument.documentElement.clientWidth;

		list.style.setProperty( '--rf-dc-bl', Math.max( 0, Math.round( r.left ) ) + 'px' );
		list.style.setProperty( '--rf-dc-br', Math.max( 0, Math.round( width - r.right ) ) + 'px' );
		this.updateDraggable();
		this.updateControls();
	}

	watchEdges() {
		this.onResize = () => this.measureEdges();
		window.addEventListener( 'resize', this.onResize );

		if ( window.ResizeObserver ) {
			this.resizeObserver = new ResizeObserver( this.onResize );
			this.resizeObserver.observe( this.$element[ 0 ] );
		}

		this.measureEdges();
	}

	unwatchEdges() {
		window.removeEventListener( 'resize', this.onResize );

		if ( this.resizeObserver ) {
			this.resizeObserver.disconnect();
			this.resizeObserver = null;
		}
	}

	// ------------------------------------------------ dragging the row with the mouse (0.173.0)

	/** The row scrolls (the Layout is "Row scrolling sideways" on this screen size, and there is more to see). */
	scrolls() {
		const list = this.elements.$list[ 0 ];

		return !! list && [ 'auto', 'scroll' ].includes( getComputedStyle( list ).overflowX ) && list.scrollWidth > list.clientWidth + 1;
	}

	dragOn() {
		return 'yes' === this.getElementSettings( 'drag' );
	}

	/** The grab hand shows where the row can be dragged. */
	updateDraggable() {
		const list = this.elements.$list[ 0 ];

		if ( list ) {
			const scrolls = this.scrolls();

			list.classList.toggle( 'is-draggable', this.dragOn() && scrolls );

			// A row without a link or button in it can only be scrolled with a keyboard when it takes the focus itself.
			if ( scrolls && ! this.isEdit && ! list.querySelector( 'a[href], button, input, select, textarea' ) ) {
				list.tabIndex = 0;
			} else {
				list.removeAttribute( 'tabindex' );
			}
		}
	}

	/**
	 * The row turned round (Slide In From: Left, 0.191.0): it starts at the right; the browser's scrollLeft is then 0 at
	 * the start and goes below 0 towards the end.
	 *
	 * @param {HTMLElement} list
	 */
	rtl( list ) {
		return 'rtl' === getComputedStyle( list ).direction;
	}

	/**
	 * How far the row has scrolled from its start, 0 to the end (whichever way it runs).
	 *
	 * @param {HTMLElement} list
	 */
	pos( list ) {
		return this.rtl( list ) ? -list.scrollLeft : list.scrollLeft;
	}

	/**
	 * Scroll the row to a place counted from its start.
	 *
	 * @param {HTMLElement} list
	 * @param {number}      at
	 */
	setPos( list, at ) {
		list.scrollLeft = this.rtl( list ) ? -at : at;
	}

	/**
	 * Where the row can stop: each item lined up at the start (after the padding), as the browser's snap does.
	 *
	 * @param {HTMLElement} list
	 */
	stops( list ) {
		const box = list.getBoundingClientRect();
		const rtl = this.rtl( list );
		const style = getComputedStyle( list );
		const pad = parseFloat( rtl ? style.scrollPaddingRight : style.scrollPaddingLeft ) || 0;
		const max = list.scrollWidth - list.clientWidth;
		const now = this.pos( list );

		return this.items().map( ( item ) => {
			const r = item.getBoundingClientRect();
			const from = rtl ? box.right - pad - r.right : r.left - box.left - pad;

			return Math.min( max, Math.max( 0, now + from ) );
		} );
	}

	stopGlide() {
		if ( this.glide ) {
			this.glide.pause();
			this.glide = null;
		}

		this.elements.$list[ 0 ]?.classList.remove( 'is-gliding' );
	}

	/**
	 * Let go: the row carries on a little the way it was thrown, then (with "Stop at each item") settles on an item.
	 *
	 * @param {HTMLElement} list
	 * @param {number}      speed px per ms, + towards the end.
	 */
	release( list, speed ) {
		const max = list.scrollWidth - list.clientWidth;
		const from = this.pos( list );
		let to = Math.min( max, Math.max( 0, from + ( speed * 260 ) ) );

		if ( this.snapped ) {
			const stops = this.stops( list );

			if ( stops.length ) {
				to = stops.reduce( ( best, at ) => ( Math.abs( at - to ) < Math.abs( best - to ) ? at : best ), stops[ 0 ] );
			}
		}

		list.classList.remove( 'is-dragging' );
		this.glideTo( to );
	}

	/**
	 * Moves the row to a place, gliding (animejs), or at once for reduced motion.
	 *
	 * @param {number} to From the row's start (pos()).
	 */
	glideTo( to ) {
		const list = this.elements.$list[ 0 ];
		const from = this.pos( list );

		this.stopGlide();

		if ( Math.abs( to - from ) < 1 || reduced() ) {
			this.setPos( list, to );
			this.updateCount();
			return;
		}

		const at = { x: from };

		list.classList.add( 'is-gliding' );
		this.glide = animate( at, {
			x: to,
			duration: Math.min( 750, Math.max( 320, Math.abs( to - from ) * 1.2 ) ),
			ease: 'outCubic',
			onUpdate: () => {
				this.setPos( list, at.x );
			},
			onComplete: () => {
				this.glide = null;
				list.classList.remove( 'is-gliding' );
				this.updateCount();
			},
		} );
	}

	// ------------------------------------------------ slide controls (0.174.0)

	scOpts() {
		const s = this.getElementSettings();
		const interval = Number( s.sc_interval );

		return {
			on: 'yes' === s.sc_show,
			autoplay: 'yes' === s.sc_autoplay,
			interval: Number.isFinite( interval ) && interval >= 1000 ? Math.min( interval, 20000 ) : 4000,
			pauseHover: 'yes' === s.sc_pause_hover,
			loop: 'yes' === s.sc_loop,
			pad: 'yes' === s.sc_pad,
		};
	}

	/** The places the row stops at, in order, each once (the last items all stop at the end). */
	distinctStops() {
		const list = this.elements.$list[ 0 ];

		return [ ...new Set( this.stops( list ).map( ( at ) => Math.round( at ) ) ) ].sort( ( a, b ) => a - b );
	}

	/**
	 * One step on (+1) or back (-1). At the end (or the start) it goes round when looping (always while playing).
	 *
	 * @param {number}  dir
	 * @param {boolean} round
	 */
	step( dir, round = this.scOpts().loop ) {
		const list = this.elements.$list[ 0 ];
		const stops = this.distinctStops();

		if ( ! stops.length ) {
			return;
		}

		const now = this.pos( list );
		const max = list.scrollWidth - list.clientWidth;
		let to = dir > 0 ? stops.find( ( at ) => at > now + 2 ) : [ ...stops ].reverse().find( ( at ) => at < now - 2 );

		if ( undefined === to ) {
			if ( ! round ) {
				return;
			}

			to = dir > 0 ? 0 : max;
		}

		this.glideTo( to );
	}

	/** Which item is at the start ("02/10"; at the end of the row, the last). */
	current() {
		const list = this.elements.$list[ 0 ];
		const count = this.items().length;
		const max = list.scrollWidth - list.clientWidth;

		if ( count && this.pos( list ) >= max - 2 && max > 0 ) {
			return count;
		}

		const stops = this.stops( list );
		let best = 0;

		stops.forEach( ( at, i ) => {
			if ( Math.abs( at - this.pos( list ) ) < Math.abs( stops[ best ] - this.pos( list ) ) ) {
				best = i;
			}
		} );

		return best + 1;
	}

	updateCount() {
		const sc = this.sc;
		const list = this.elements.$list[ 0 ];

		if ( ! sc || ! list ) {
			return;
		}

		const o = this.scOpts();
		const pad = ( n ) => ( o.pad ? String( n ).padStart( 2, '0' ) : String( n ) );
		const now = sc.querySelector( '.rf-dc-sc__now' );
		const all = sc.querySelector( '.rf-dc-sc__all' );
		const max = list.scrollWidth - list.clientWidth;

		if ( now ) {
			now.textContent = pad( this.current() );
		}

		if ( all ) {
			all.textContent = pad( this.items().length );
		}

		// Nowhere to go (no looping): Previous at the start, Next at the end.
		const prev = sc.querySelector( '.rf-dc-sc__prev' );
		const next = sc.querySelector( '.rf-dc-sc__next' );

		if ( prev ) {
			prev.setAttribute( 'aria-disabled', String( ! o.loop && this.pos( list ) <= 2 ) );
		}

		if ( next ) {
			next.setAttribute( 'aria-disabled', String( ! o.loop && this.pos( list ) >= max - 2 ) );
		}
	}

	/** Shown where the row scrolls and there is more to see; else hidden, and not playing. */
	updateControls() {
		if ( ! this.sc ) {
			return;
		}

		const o = this.scOpts();
		const on = o.on && this.scrolls();

		this.sc.classList.toggle( 'is-on', on );

		if ( ! on ) {
			this.pauseSlides();
		} else if ( o.autoplay && ! this.userPaused && ! this.playing && ! reduced() ) {
			// Play when the page opens: whenever the row scrolls, also when it only does later (the items drawn just
			// after the widget in Edit Mode, pictures or fonts arriving, a narrower window), and in Edit Mode too.
			this.playSlides();
		} else if ( ! o.autoplay && this.playing && ! this.userPlayed ) {
			// Turned off in the panel: it stops, unless the visitor pressed Play.
			this.pauseSlides();
		}

		this.updateCount();
	}

	playSlides() {
		const button = this.sc?.querySelector( '.rf-dc-sc__play' );

		window.clearInterval( this.playTimer );
		this.playing = true;
		this.lastTouch = 0;
		this.playTimer = window.setInterval( () => {
			// Waits while the mouse is over it, while it is being dragged, a moment after a visitor's own move, and
			// while the tab is hidden.
			const o = this.scOpts();

			if ( document.hidden || this.dragging || ( o.pauseHover && this.hovered ) || Date.now() - this.lastTouch < o.interval ) {
				return;
			}

			this.step( 1, true );
		}, this.scOpts().interval );

		if ( button ) {
			button.setAttribute( 'aria-pressed', 'true' );
			button.setAttribute( 'aria-label', button.dataset.pause || 'Pause' );
		}
	}

	pauseSlides() {
		const button = this.sc?.querySelector( '.rf-dc-sc__play' );

		window.clearInterval( this.playTimer );
		this.playTimer = null;
		this.playing = false;

		if ( button ) {
			button.setAttribute( 'aria-pressed', 'false' );
			button.setAttribute( 'aria-label', button.dataset.play || 'Play' );
		}
	}

	bindControls() {
		const root = this.$element[ 0 ];
		const list = this.elements.$list[ 0 ];

		// This widget's own controls (never those of a Dynamic Container inside one of its items).
		this.sc = [ ...root.querySelectorAll( '.rf-dc-sc' ) ].find( ( el ) => el.closest( '.refraction-widget-dynamic-container' ) === root ) || null;

		if ( ! this.sc || ! list ) {
			return;
		}

		this.onControl = ( event ) => {
			const button = event.target.closest( '.rf-dc-sc__btn' );

			if ( ! button || ! this.sc.contains( button ) ) {
				return;
			}

			event.preventDefault();

			if ( button.classList.contains( 'rf-dc-sc__play' ) ) {
				// A visitor's own Pause holds until they press Play again.
				this.userPaused = this.playing;
				this.userPlayed = ! this.playing;
				( this.playing ? this.pauseSlides : this.playSlides ).call( this );
				return;
			}

			if ( 'true' === button.getAttribute( 'aria-disabled' ) ) {
				return;
			}

			this.lastTouch = Date.now();
			this.step( button.classList.contains( 'rf-dc-sc__next' ) ? 1 : -1 );
		};

		let frame = 0;

		this.onRowScroll = () => {
			window.cancelAnimationFrame( frame );
			frame = window.requestAnimationFrame( () => this.updateCount() );
		};

		const box = root.querySelector( '.rf-dc-frame' ) || list;

		this.onHover = ( event ) => {
			if ( 'mouse' === event.pointerType ) {
				this.hovered = 'pointerenter' === event.type;
			}
		};

		this.sc.addEventListener( 'click', this.onControl );
		list.addEventListener( 'scroll', this.onRowScroll, { passive: true } );
		box.addEventListener( 'pointerenter', this.onHover );
		box.addEventListener( 'pointerleave', this.onHover );

		this.unbindControls = () => {
			this.pauseSlides();
			this.sc.removeEventListener( 'click', this.onControl );
			list.removeEventListener( 'scroll', this.onRowScroll );
			box.removeEventListener( 'pointerenter', this.onHover );
			box.removeEventListener( 'pointerleave', this.onHover );
		};

		// Starts playing too, when Play when the page opens is on (not for visitors who asked for less motion).
		this.updateControls();
	}

	bindDrag() {
		const list = this.elements.$list[ 0 ];

		if ( ! list ) {
			return;
		}

		let press = null;

		const end = ( event ) => {
			if ( ! press ) {
				return;
			}

			const { moved, samples } = press;
			press = null;
			this.dragging = false;
			this.lastTouch = Date.now();
			document.removeEventListener( 'pointermove', move );
			document.removeEventListener( 'pointerup', end );
			document.removeEventListener( 'pointercancel', end );

			if ( ! moved ) {
				return;
			}

			// A drag is not a click: the link or button it started on is not followed.
			this.swallowClick = true;
			window.setTimeout( () => {
				this.swallowClick = false;
			}, 0 );

			// How fast it was moving over the last tenth of a second.
			const last = samples[ samples.length - 1 ];
			const first = samples.find( ( s ) => last.t - s.t <= 100 ) || last;
			// + towards the end: leftwards for the usual row, rightwards for one turned round.
			const speed = 'pointercancel' === event.type || last.t === first.t ? 0 : ( this.rtl( list ) ? 1 : -1 ) * ( last.x - first.x ) / ( last.t - first.t );

			this.release( list, speed );
		};

		const move = ( event ) => {
			if ( ! press ) {
				return;
			}

			const dx = event.clientX - press.x;

			if ( ! press.moved ) {
				if ( Math.abs( dx ) < 6 ) {
					return;
				}

				press.moved = true;
				this.dragging = true;
				list.classList.add( 'is-dragging' );
			}

			event.preventDefault();
			list.scrollLeft = press.scroll - dx;
			press.samples.push( { x: event.clientX, t: event.timeStamp } );

			if ( press.samples.length > 12 ) {
				press.samples.shift();
			}
		};

		this.onPress = ( event ) => {
			// The mouse only: a finger or a pen already scrolls the row.
			if ( 'mouse' !== event.pointerType || 0 !== event.button || ! this.dragOn() || ! this.scrolls() ) {
				return;
			}

			if ( event.target.closest( 'input, textarea, select, [contenteditable="true"], .rf-dc-nodrag' ) ) {
				return;
			}

			this.stopGlide();
			this.snapped = 'none' !== getComputedStyle( list ).scrollSnapType.split( ' ' )[ 0 ];
			press = { x: event.clientX, scroll: list.scrollLeft, moved: false, samples: [ { x: event.clientX, t: event.timeStamp } ] };
			document.addEventListener( 'pointermove', move, { passive: false } );
			document.addEventListener( 'pointerup', end );
			document.addEventListener( 'pointercancel', end );
		};

		this.onClick = ( event ) => {
			if ( this.swallowClick ) {
				event.preventDefault();
				event.stopPropagation();
				this.swallowClick = false;
			}
		};

		// On the site a picture or a link would be dragged out of the page instead (in Edit Mode the editor's own
		// dragging of widgets stays as it is).
		this.onNativeDrag = ( event ) => {
			if ( ! this.isEdit && this.dragOn() && this.scrolls() ) {
				event.preventDefault();
			}
		};

		// The grab hand follows the layout of the screen size and the number of items (both change without a resize).
		this.onEnter = () => this.updateDraggable();

		list.addEventListener( 'pointerdown', this.onPress );
		list.addEventListener( 'pointerenter', this.onEnter );
		list.addEventListener( 'click', this.onClick, true );
		list.addEventListener( 'dragstart', this.onNativeDrag );
		this.unbindDrag = () => {
			press = null;
			document.removeEventListener( 'pointermove', move );
			document.removeEventListener( 'pointerup', end );
			document.removeEventListener( 'pointercancel', end );
			list.removeEventListener( 'pointerdown', this.onPress );
			list.removeEventListener( 'pointerenter', this.onEnter );
			list.removeEventListener( 'click', this.onClick, true );
			list.removeEventListener( 'dragstart', this.onNativeDrag );
		};
	}

	/**
	 * Edit Mode: onElementChange hears only the panel's controls; undo, redo and scripts change the settings model
	 * alone. The slide controls (shown, playing, time) follow that too.
	 */
	watchSettings() {
		if ( ! this.isEdit ) {
			return;
		}

		try {
			const ed = ( window.parent && window.parent.refraction ) || window.refraction;

			this.settingsModel = ed.getContainer( this.getID() ).settings;
			this.onSettings = ( model ) => {
				const changed = Object.keys( model.changed || {} );

				if ( ! changed.some( ( key ) => 0 === key.indexOf( 'sc_' ) ) ) {
					return;
				}

				if ( changed.includes( 'sc_interval' ) && this.playing ) {
					this.playSlides();
				}

				window.clearTimeout( this.settingsTimer );
				this.settingsTimer = window.setTimeout( () => this.updateControls(), 50 );
			};
			this.settingsModel.on( 'change', this.onSettings );
		} catch ( e ) {}
	}

	onInit( ...args ) {
		super.onInit( ...args );
		this.bindDrag();
		this.bindControls();
		this.watchSettings();
		this.watchEdges();
		// In Edit Mode the items are drawn just after the widget: wait for them.
		this.buildTimer = window.setTimeout( () => {
			this.measureEdges();
			this.build();
		}, this.isEdit ? 300 : 0 );
	}

	onDestroy() {
		window.clearTimeout( this.buildTimer );
		window.clearTimeout( this.settingsTimer );
		this.settingsModel?.off( 'change', this.onSettings );
		this.unbuild();
		this.stopGlide();
		this.unwatchEdges();

		if ( this.unbindDrag ) {
			this.unbindDrag();
		}

		if ( this.unbindControls ) {
			this.unbindControls();
		}

		super.onDestroy();
	}

	onElementChange( propertyName ) {
		if ( 0 === propertyName.indexOf( 'entrance' ) ) {
			this.build();
		}

		if ( 'drag' === propertyName ) {
			this.updateDraggable();
		}

		// The layout, the items in view or a slide control setting: the controls follow (shown, count, ends).
		if ( 0 === propertyName.indexOf( 'sc_' ) || [ 'layout', 'show', 'column_gap', 'bleed', 'list_padding', 'slide_from' ].includes( propertyName.replace( /_(tablet|mobile|mobile_extra|tablet_extra|laptop|widescreen)$/, '' ) ) ) {
			if ( 'sc_interval' === propertyName && this.playing ) {
				this.playSlides();
			}

			window.setTimeout( () => this.updateControls(), 50 );
		}
	}
}

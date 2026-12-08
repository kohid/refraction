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
			list.classList.toggle( 'is-draggable', this.dragOn() && this.scrolls() );
		}
	}

	/**
	 * Where the row can stop: each item lined up at the start (after the padding), as the browser's snap does.
	 *
	 * @param {HTMLElement} list
	 */
	stops( list ) {
		const box = list.getBoundingClientRect();
		const pad = parseFloat( getComputedStyle( list ).scrollPaddingLeft ) || 0;
		const max = list.scrollWidth - list.clientWidth;

		return this.items().map( ( item ) => Math.min( max, Math.max( 0, list.scrollLeft + item.getBoundingClientRect().left - box.left - pad ) ) );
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
		const from = list.scrollLeft;
		let to = Math.min( max, Math.max( 0, from + ( speed * 260 ) ) );

		if ( this.snapped ) {
			const stops = this.stops( list );

			if ( stops.length ) {
				to = stops.reduce( ( best, at ) => ( Math.abs( at - to ) < Math.abs( best - to ) ? at : best ), stops[ 0 ] );
			}
		}

		list.classList.remove( 'is-dragging' );

		if ( Math.abs( to - from ) < 1 || ( window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches ) ) {
			list.scrollLeft = to;
			return;
		}

		const at = { x: from };

		list.classList.add( 'is-gliding' );
		this.glide = animate( at, {
			x: to,
			duration: Math.min( 750, Math.max( 320, Math.abs( to - from ) * 1.2 ) ),
			ease: 'outCubic',
			onUpdate: () => {
				list.scrollLeft = at.x;
			},
			onComplete: () => {
				this.glide = null;
				list.classList.remove( 'is-gliding' );
			},
		} );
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
			const speed = 'pointercancel' === event.type || last.t === first.t ? 0 : -( last.x - first.x ) / ( last.t - first.t );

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

	onInit( ...args ) {
		super.onInit( ...args );
		this.bindDrag();
		this.watchEdges();
		// In Edit Mode the items are drawn just after the widget: wait for them.
		this.buildTimer = window.setTimeout( () => {
			this.measureEdges();
			this.build();
		}, this.isEdit ? 300 : 0 );
	}

	onDestroy() {
		window.clearTimeout( this.buildTimer );
		this.unbuild();
		this.stopGlide();
		this.unwatchEdges();

		if ( this.unbindDrag ) {
			this.unbindDrag();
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
	}
}

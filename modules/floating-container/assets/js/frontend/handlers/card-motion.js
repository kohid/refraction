import { animate } from 'animejs';

/**
 * Device Showcase > Card Motion (0.189.0): the cards move together, on top of each card's own Floating.
 *
 * - circle: round a ring about the device's centre (an oval of the device's shape, or a circle), evenly spaced or each
 *   at its own distance, upright. Cards of another slide give up their place: the others close up, smoothly.
 * - orbit: the same ring seen from a little above; cards at the back go behind the device, each end with its own size
 *   (Size At The Front, Size At The Back).
 * - parallax: each card at its own depth moves away from the mouse (nothing on touch screens).
 * - wave / breathe: the cards rise / grow one after another.
 * - flyin: the cards come out from behind the device, one after another, the first time the section is seen.
 *
 * Written to --rf-ds-mx / --rf-ds-my (px) and --rf-ds-ms (a scale), which the CSS adds to the floating's translate
 * and scale; the card's own place (Advanced > Position) is where it starts. One animejs loop is the clock; each frame
 * first reads every place, then writes, so the browser lays out once. Only while the cards are free (not one under
 * another, on phones by default), on screen, and never for visitors who ask for less motion.
 */

const VARS = [ '--rf-ds-mx', '--rf-ds-my', '--rf-ds-ms' ];
const TAU = Math.PI * 2;
// A fixed spread from 0 to 1 for the card at index i (the same on every load).
const spread = ( i, k ) => ( ( i + 1 ) * k ) % 1;
// The shortest way from angle a to angle b, in turns (-0.5 to 0.5).
const turnDiff = ( a, b ) => ( ( ( ( b - a ) % 1 ) + 1.5 ) % 1 ) - 0.5;

export default class CardMotion {
	/**
	 * @param {Object} host The Device Showcase handler: root(), canvas(), items(), isOff(), deviceSettings().
	 */
	constructor( host ) {
		this.host = host;
		this.cards = new Map();
		this.flown = false;
	}

	options() {
		// For the screen size shown.
		const s = this.host.deviceSettings( [ 'card_motion', 'motion_ring', 'motion_ring_size', 'motion_shape', 'motion_tilt', 'motion_front_size', 'motion_back_size', 'motion_turn', 'motion_direction', 'motion_pause_hover', 'motion_depth', 'motion_rise', 'motion_grow', 'motion_beat', 'motion_fly_time' ] );
		const num = ( v, d, lo, hi ) => {
			const n = parseFloat( v );

			return Math.max( lo, Math.min( hi, Number.isFinite( n ) ? n : d ) );
		};

		return {
			motion: [ 'circle', 'orbit', 'parallax', 'wave', 'breathe', 'flyin' ].includes( s.card_motion ) ? s.card_motion : '',
			even: 'own' !== s.motion_ring,
			size: num( s.motion_ring_size, 125, 40, 250 ) / 100,
			circle: 'circle' === s.motion_shape,
			tilt: num( s.motion_tilt, 30, 0, 100 ) / 100,
			front: num( s.motion_front_size, 100, 10, 200 ) / 100,
			back: num( s.motion_back_size, 65, 10, 200 ) / 100,
			turn: num( s.motion_turn, 30, 4, 120 ) * 1000,
			dir: 'ccw' === s.motion_direction ? -1 : 1,
			pauseHover: 'yes' === s.motion_pause_hover,
			depth: num( s.motion_depth, 36, 4, 120 ),
			rise: num( s.motion_rise, 14, 2, 80 ),
			grow: num( s.motion_grow, 8, 1, 40 ) / 100,
			beat: num( s.motion_beat, 4, 1, 20 ) * 1000,
			fly: num( s.motion_fly_time, 1, 0.2, 4 ) * 1000,
		};
	}

	reduced() {
		return !! ( window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches );
	}

	/** The cards are around the device (Layout > Floating Cards for this screen size), not one under another. */
	free() {
		const root = this.host.root();

		return !! root && 'static' !== window.getComputedStyle( root ).getPropertyValue( '--rf-fc-pos' ).trim();
	}

	/**
	 * Start (again) with the current settings.
	 *
	 * @param {boolean} fresh A setting changed: the fly-in plays again.
	 */
	start( fresh = false ) {
		this.stop();

		if ( fresh ) {
			this.flown = false;
		}

		const root = this.host.root();

		this.o = this.options();

		if ( ! root || ! this.o.motion || this.reduced() || ! this.free() ) {
			return;
		}

		this.root = root;
		this.clock = 0;
		this.last = 0;
		this.pointer = { x: 0, y: 0 };
		root.classList.add( 'rf-ds--motion', 'rf-ds--motion-' + this.o.motion );

		if ( 'parallax' === this.o.motion ) {
			this.onMove = ( e ) => {
				if ( 'mouse' !== e.pointerType ) {
					return;
				}

				const r = root.getBoundingClientRect();
				const clamp = ( n ) => Math.max( -1, Math.min( 1, n ) );

				this.pointer = {
					x: clamp( ( e.clientX - ( r.left + ( r.width / 2 ) ) ) / ( ( r.width / 2 ) || 1 ) ),
					y: clamp( ( e.clientY - ( r.top + ( r.height / 2 ) ) ) / ( ( r.height / 2 ) || 1 ) ),
				};
			};
			this.onOut = ( e ) => {
				if ( ! e.relatedTarget ) {
					this.pointer = { x: 0, y: 0 };
				}
			};
			document.addEventListener( 'pointermove', this.onMove, { passive: true } );
			document.addEventListener( 'pointerout', this.onOut );
		}

		if ( 'flyin' === this.o.motion ) {
			this.startFlyIn();
			return;
		}

		const state = { t: 0 };

		this.anim = animate( state, { t: 1, duration: 1000, ease: 'linear', loop: true, onUpdate: () => this.frame() } );
		this.frame();
		this.watchView();
	}

	stop() {
		this.anim?.pause();
		this.anim = null;
		( this.flights || [] ).forEach( ( a ) => a.pause() );
		this.flights = [];
		this.io?.disconnect();
		this.io = null;

		if ( this.onMove ) {
			document.removeEventListener( 'pointermove', this.onMove );
			document.removeEventListener( 'pointerout', this.onOut );
			this.onMove = null;
		}

		if ( this.root ) {
			this.root.className = this.root.className.replace( /\s*rf-ds--motion(-\w+)?/g, '' );
		}

		this.host.items().forEach( ( el ) => this.clear( el ) );
		this.cards.clear();
		this.root = null;
	}

	clear( el ) {
		VARS.forEach( ( v ) => el.style.removeProperty( v ) );
		el.style.removeProperty( 'z-index' );
	}

	/** Off screen, the clock stops. */
	watchView() {
		if ( ! window.IntersectionObserver ) {
			return;
		}

		this.io = new IntersectionObserver( ( entries ) => {
			const on = entries[ entries.length - 1 ].isIntersecting;

			if ( on ) {
				this.last = 0;
				this.anim?.play();
			} else {
				this.anim?.pause();
			}
		}, { rootMargin: '120px' } );
		this.io.observe( this.root );
	}

	/**
	 * The device's centre and size, and each card's own centre, in the canvas's px (layout places: the floating,
	 * the motion and the device's own float and tilt do not move them).
	 */
	measure() {
		const canvas = this.host.canvas();
		const device = this.root.querySelector( '.rf-ds__device' );

		if ( ! canvas || ! device ) {
			return null;
		}

		return {
			cx: device.offsetLeft - canvas.offsetLeft + ( device.offsetWidth / 2 ),
			cy: device.offsetTop - canvas.offsetTop + ( device.offsetHeight / 2 ),
			w: device.offsetWidth,
			h: device.offsetHeight,
			cards: this.host.items().map( ( el ) => ( {
				el,
				x: el.offsetLeft + ( el.offsetWidth / 2 ),
				y: el.offsetTop + ( el.offsetHeight / 2 ),
				off: this.host.isOff( el ),
				dragged: el.classList.contains( 'is-dragged' ),
			} ) ),
		};
	}

	paused() {
		return this.o.pauseHover && [ 'circle', 'orbit' ].includes( this.o.motion ) &&
			!! ( window.matchMedia && window.matchMedia( '(hover: hover)' ).matches ) &&
			!! this.host.canvas()?.querySelector( ':scope > .e-con:hover' );
	}

	frame() {
		const now = window.performance.now();
		const dt = this.last ? Math.min( 100, now - this.last ) : 0;

		this.last = now;

		if ( ! this.paused() ) {
			this.clock += dt;
		}

		const m = this.measure();

		if ( ! m ) {
			return;
		}

		const o = this.o;
		const n = m.cards.length || 1;
		const shown = m.cards.filter( ( c ) => ! c.off );
		const writes = m.cards.map( ( c, i ) => {
			if ( c.dragged ) {
				return { el: c.el, x: 0, y: 0, s: 1, z: '' };
			}

			if ( 'circle' === o.motion || 'orbit' === o.motion ) {
				return { el: c.el, ...this.ring( c, i, shown, m ) };
			}

			if ( 'parallax' === o.motion ) {
				const card = this.card( c.el );
				const depth = 0.35 + ( 0.65 * spread( i, 0.618034 ) );
				const ease = Math.min( 1, dt / 120 );

				card.px += ( ( -this.pointer.x * o.depth * depth ) - card.px ) * ease;
				card.py += ( ( -this.pointer.y * o.depth * depth ) - card.py ) * ease;

				return { el: c.el, x: card.px, y: card.py, s: 1, z: '' };
			}

			// Wave, breathe: one after another round the cards.
			const wave = ( 1 - Math.cos( ( TAU * this.clock / o.beat ) - ( TAU * i / n ) ) ) / 2;

			return 'wave' === o.motion
				? { el: c.el, x: 0, y: -o.rise * wave, s: 1, z: '' }
				: { el: c.el, x: 0, y: 0, s: 1 + ( o.grow * wave ), z: '' };
		} );

		writes.forEach( ( w ) => this.write( w ) );
	}

	card( el ) {
		if ( ! this.cards.has( el ) ) {
			this.cards.set( el, { slot: null, px: 0, py: 0 } );
		}

		return this.cards.get( el );
	}

	/**
	 * A card's place on the ring, as a move from its own place.
	 *
	 * @param {Object} c     The card's measure.
	 * @param {number} i     Its index.
	 * @param {Array}  shown The cards shown on this slide.
	 * @param {Object} m     The measure.
	 */
	ring( c, i, shown, m ) {
		const o = this.o;
		const orbit = 'orbit' === o.motion;
		const card = this.card( c.el );
		let rx;
		let ry;
		let slot;

		if ( o.even ) {
			const half = Math.max( m.w, m.h ) / 2;

			rx = ( orbit || ! o.circle ? m.w / 2 : half ) * o.size;
			ry = orbit ? rx * o.tilt : ( o.circle ? half : m.h / 2 ) * o.size;

			const k = shown.indexOf( c );
			const target = k >= 0 ? k / shown.length : card.slot ?? ( i / ( m.cards.length || 1 ) );

			// Closing up when a slide changes which cards show: a smooth move to the new place.
			card.slot = null === card.slot ? target : card.slot + ( turnDiff( card.slot, target ) * 0.06 );
			slot = card.slot;
			card.base = -0.25;
		} else {
			// Each keeps its own distance and starts where it was put.
			const dx = c.x - m.cx;
			const dy = c.y - m.cy;

			if ( orbit ) {
				rx = Math.hypot( dx, dy / ( o.tilt || 1 ) ) || 1;
				ry = rx * o.tilt;
			} else if ( o.circle ) {
				rx = ry = Math.hypot( dx, dy ) || 1;
			} else {
				const u = dx / ( ( m.w / 2 ) || 1 );
				const v = dy / ( ( m.h / 2 ) || 1 );
				const r = Math.hypot( u, v ) || 1;

				rx = r * m.w / 2;
				ry = r * m.h / 2;
			}

			if ( undefined === card.own ) {
				card.own = Math.atan2( dy / ( ry || 1 ), dx / ( rx || 1 ) ) / TAU;
			}

			slot = card.own;
			card.base = 0;
		}

		const a = TAU * ( card.base + slot + ( o.dir * this.clock / o.turn ) );
		const x = m.cx + ( Math.cos( a ) * rx );
		const y = m.cy + ( Math.sin( a ) * ry );

		if ( ! orbit ) {
			return { x: x - c.x, y: y - c.y, s: 1, z: '' };
		}

		// In front (the lower half of the ring) over the device, behind it at the back.
		const near = ( Math.sin( a ) + 1 ) / 2;

		return { x: x - c.x, y: y - c.y, s: o.back + ( ( o.front - o.back ) * near ), z: Math.sin( a ) >= 0 ? '2' : '0' };
	}

	write( { el, x, y, s, z } ) {
		el.style.setProperty( '--rf-ds-mx', x.toFixed( 2 ) + 'px' );
		el.style.setProperty( '--rf-ds-my', y.toFixed( 2 ) + 'px' );
		el.style.setProperty( '--rf-ds-ms', s.toFixed( 4 ) );

		if ( z ) {
			el.style.setProperty( 'z-index', z );
		} else {
			el.style.removeProperty( 'z-index' );
		}
	}

	// ---------------------------------------------------------------- fly in

	startFlyIn() {
		const m = this.measure();

		if ( ! m || this.flown ) {
			if ( this.root ) {
				this.root.classList.remove( 'rf-ds--motion-flyin' );
			}

			return;
		}

		// Waiting behind the device (the root's class lifts the device over the cards), small.
		const home = m.cards.map( ( c ) => ( { el: c.el, dx: m.cx - c.x, dy: m.cy - c.y } ) );

		home.forEach( ( h ) => this.write( { el: h.el, x: h.dx, y: h.dy, s: 0.2, z: '0' } ) );

		const go = () => {
			this.flown = true;
			this.io?.disconnect();

			let left = home.length;
			const done = () => {
				left -= 1;

				if ( left <= 0 && this.root ) {
					this.root.classList.remove( 'rf-ds--motion-flyin' );
				}
			};

			this.flights = home.map( ( h, i ) => {
				const state = { p: 0 };

				return animate( state, {
					p: 1,
					duration: this.o.fly,
					delay: i * Math.min( 160, this.o.fly / 5 ),
					ease: 'outBack',
					onUpdate: () => this.write( { el: h.el, x: h.dx * ( 1 - state.p ), y: h.dy * ( 1 - state.p ), s: 0.2 + ( 0.8 * state.p ), z: state.p > 0.55 ? '' : '0' } ),
					onComplete: () => {
						this.clear( h.el );
						done();
					},
				} );
			} );

			if ( ! home.length ) {
				done();
			}
		};

		if ( ! window.IntersectionObserver ) {
			go();
			return;
		}

		this.io = new IntersectionObserver( ( entries ) => {
			if ( entries.some( ( e ) => e.isIntersecting ) ) {
				go();
			}
		}, { threshold: 0.3 } );
		this.io.observe( this.root );
	}
}

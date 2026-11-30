import Base from 'refraction-frontend/handlers/base';
// The shared animejs (window.refractionVendors.anime, the `refraction-anime` script the widget depends on).
import { animate, utils } from 'animejs';

const STYLES = [ 'fan', 'carousel', 'deck', 'shuffle' ];
const SHAPE_KEYS = [ 'stack', 'sides', 'behind', 'spread', 'tilt', 'turn', 'shrink' ];

/**
 * A number setting, plain or from a slider ({ size }), kept within min and max.
 * @param {*}      value
 * @param {number} fallback
 * @param {number} min
 * @param {number} max
 */
const num = ( value, fallback, min, max ) => {
	const raw = value && 'object' === typeof value ? value.size : value;
	const n = Number( raw );

	return Math.max( min, Math.min( max, Number.isFinite( n ) && '' !== raw && null !== raw ? n : fallback ) );
};

/**
 * Image Stack: places the cards for the picture in front (animejs), moves them when a card, a dot or an arrow key
 * is pressed (or by itself), and shows the front picture's container. In the editor it follows the picture picked in
 * the panel, never plays by itself, and redraws the stack as soon as a setting changes.
 */
export default class ImageStack extends Base {
	getDefaultSettings() {
		return { selectors: { root: '.rf-is' } };
	}

	getDefaultElements() {
		return { root: this.$element[ 0 ].querySelector( this.getSettings( 'selectors.root' ) ) };
	}

	/**
	 * This widget's own parts (never those of an Image Stack placed inside one of its containers).
	 * @param {string} selector
	 */
	own( selector ) {
		const root = this.elements.root;

		return root ? Array.from( root.querySelectorAll( selector ) ).filter( ( el ) => el.closest( '.rf-is' ) === root ) : [];
	}

	reduced() {
		return !! ( window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches );
	}

	options() {
		const s = this.getElementSettings();

		return {
			stack: STYLES.includes( s.stack ) ? s.stack : 'fan',
			sides: num( s.sides, 2, 1, 4 ),
			behind: num( s.behind, 3, 1, 5 ),
			spread: num( s.spread, 34, 0, 90 ) / 100,
			tilt: num( s.tilt, 4, 0, 30 ),
			turn: num( s.turn, 18, 0, 60 ),
			shrink: num( s.shrink, 10, 0, 30 ) / 100,
			speed: num( s.speed, 700, 200, 2000 ),
			press: 'none' === s.press ? 'none' : 'next',
			ripple: 'yes' === s.ripple,
			autoplay: 'yes' === s.autoplay,
			interval: num( s.interval, 3200, 1200, 15000 ),
			intro: [ 'spread', 'deal' ].includes( s.intro ) ? s.intro : 'none',
			repeat: 'every' === s.intro_repeat,
		};
	}

	onInit() {
		super.onInit();

		if ( ! this.elements.root ) {
			return;
		}

		this.active = 0;
		this.collect();
		this.bind();

		if ( this.isEdit ) {
			this.active = Math.max( 0, Math.min( this.cards.length - 1, ( this.getEditSettings( 'activeItemIndex' ) || 1 ) - 1 ) );
		}

		this.showContent( this.active, false );
		this.layout( false );
		this.intro();
		this.play();

		if ( this.isEdit ) {
			this.watchEditor();
		}
	}

	collect() {
		this.cards = this.own( '.rf-is__card' );
		this.dots = this.own( '.rf-is__dot' );
		this.stage = this.own( '.rf-is__stage' )[ 0 ];
		this.box = this.own( '.rf-is__cards' )[ 0 ];
		this.content = this.own( '.rf-is__content' )[ 0 ];
	}

	/** The containers, one per picture, in order. */
	items() {
		return this.content ? Array.from( this.content.children ).filter( ( el ) => el.classList.contains( 'e-con' ) ) : [];
	}

	// ------------------------------------------------------------------ places

	/**
	 * Where card `i` goes when `front` is in front: { x, y, scale, rotate, rotateY, opacity, z }.
	 *
	 * @param {number} i     The card.
	 * @param {number} front The card in front.
	 * @param {Object} o     The options.
	 * @param {number} fit   How much of the spacing fits in the stage (0 to 1).
	 */
	pose( i, front, o, fit ) {
		const n = this.cards.length;
		const w = this.box ? this.box.offsetWidth : 300;
		let d = ( i - front + n ) % n;

		if ( 'fan' === o.stack || 'carousel' === o.stack ) {
			if ( d > n / 2 ) {
				d -= n;
			}

			const k = Math.abs( d );
			const sign = Math.sign( d );
			const shown = Math.min( k, o.sides + 1 );

			if ( 'fan' === o.stack ) {
				// Each card further out sticks out a little less, as in a hand of cards.
				let reach = 0;

				for ( let j = 1; j <= shown; j++ ) {
					reach += w * o.spread * Math.max( 0.35, 1 - ( 0.18 * ( j - 1 ) ) );
				}

				return {
					x: sign * reach * fit,
					y: shown * 5,
					scale: Math.max( 0.4, 1 - ( o.shrink * shown ) ),
					rotate: sign * o.tilt * Math.min( shown, 3 ) * 0.6,
					rotateY: sign * o.turn * Math.min( shown, 1.6 ),
					opacity: k > o.sides ? 0 : 1,
					z: 50 - k,
				};
			}

			return {
				x: sign * this.carouselReach( shown, w, o ) * fit,
				y: 0,
				scale: Math.max( 0.35, 1 - ( o.shrink * 1.8 * shown ) ),
				rotate: sign * o.tilt * Math.min( shown, 1 ) * 0.5,
				rotateY: sign * o.turn * Math.min( shown, 1 ),
				opacity: k > o.sides ? 0 : Math.max( 0.35, 1 - ( 0.18 * ( k - 1 ) ) ),
				z: 50 - k,
			};
		}

		const shown = Math.min( d, o.behind + 1 );

		if ( 'deck' === o.stack ) {
			return {
				x: shown * w * o.spread * 0.16 * fit,
				y: -shown * w * 0.035,
				scale: Math.max( 0.5, 1 - ( o.shrink * 0.55 * shown ) ),
				rotate: shown * o.tilt * 0.7,
				rotateY: 0,
				opacity: d > o.behind ? 0 : 1,
				z: 50 - d,
			};
		}

		// Shuffle: a pile leaning back, every other card turned the other way.
		return {
			x: 0,
			y: -shown * w * o.spread * 0.09,
			scale: Math.max( 0.5, 1 - ( o.shrink * 0.7 * shown ) ),
			rotate: shown ? ( shown % 2 ? -1 : 1 ) * o.tilt * ( 0.6 + ( 0.25 * shown ) ) : 0,
			rotateY: 0,
			opacity: d > o.behind ? 0 : 1,
			z: 50 - d,
		};
	}

	/**
	 * How far the carousel's card `k` places out sits from the middle: each further (smaller) card a little closer.
	 *
	 * @param {number} k The place out from the front.
	 * @param {number} w The card width.
	 * @param {Object} o The options.
	 */
	carouselReach( k, w, o ) {
		let reach = 0;

		for ( let j = 1; j <= k; j++ ) {
			reach += w * ( 0.42 + o.spread ) * Math.max( 0.3, 1 - ( 0.35 * ( j - 1 ) ) );
		}

		return reach;
	}

	/**
	 * Narrows the spread where the stage has no room for it (phones, a narrow column).
	 * @param {Object} o
	 */
	fit( o ) {
		if ( ! this.stage || ! this.box ) {
			return 1;
		}

		const free = ( this.stage.clientWidth - this.box.offsetWidth ) / 2;

		if ( 'deck' === o.stack || 'shuffle' === o.stack ) {
			return 1;
		}

		const w = this.box.offsetWidth;
		let need = 0;

		for ( let j = 1; j <= Math.min( o.sides, this.cards.length - 1 ); j++ ) {
			need += 'fan' === o.stack ? w * o.spread * Math.max( 0.35, 1 - ( 0.18 * ( j - 1 ) ) ) : this.carouselReach( j, w, o ) - this.carouselReach( j - 1, w, o );
		}

		// A card's far edge reaches past its centre by half its (smaller) width.
		need += w * 0.5 * Math.max( 0.4, 1 - ( o.shrink * o.sides ) );

		return need > 0 ? Math.max( 0.12, Math.min( 1, ( free + ( w * 0.5 ) ) / need ) ) : 1;
	}

	/**
	 * The transform animejs writes, as a plain object of its own property names.
	 * @param {Object} p
	 */
	static props( p ) {
		return { x: p.x, y: p.y, scale: p.scale, rotate: p.rotate, rotateY: p.rotateY, opacity: p.opacity };
	}

	/**
	 * Puts every card in its place for the card in front, moving there or at once.
	 *
	 * @param {boolean} moving     Animate.
	 * @param {number}  [previous] The card that was in front (for the deck and shuffle throw, and wrap-arounds).
	 */
	layout( moving = true, previous = null ) {
		if ( ! this.cards.length ) {
			return;
		}

		const o = this.options();
		const fit = this.fit( o );
		const animated = moving && ! this.reduced();
		const n = this.cards.length;
		const w = this.box ? this.box.offsetWidth : 300;
		const forward = null !== previous && ( previous + 1 ) % n === this.active;

		this.stopMotion();
		this.motion = [];

		this.cards.forEach( ( card, i ) => {
			const to = this.pose( i, this.active, o, fit );
			const front = i === this.active;

			card.classList.toggle( 'is-front', front );
			card.setAttribute( 'aria-current', front ? 'true' : 'false' );
			card.tabIndex = to.opacity > 0 ? 0 : -1;

			if ( ! animated ) {
				card.style.zIndex = String( to.z );
				utils.set( card, ImageStack.props( to ) );
				return;
			}

			const from = null !== previous ? this.pose( i, previous, o, fit ) : null;
			const delay = Math.round( o.speed * 0.32 );

			// The new front card comes on top straight away; the others change places part of the way through.
			if ( front ) {
				card.style.zIndex = '60';
				window.setTimeout( () => {
					card.style.zIndex = String( to.z );
				}, o.speed );
			} else {
				this.later( () => {
					card.style.zIndex = String( to.z );
				}, delay );
			}

			// Deck and shuffle: the card that was in front is thrown off (deck) or lifted (shuffle), then goes to the back.
			if ( forward && i === previous && ( 'deck' === o.stack || 'shuffle' === o.stack ) ) {
				const away = 'deck' === o.stack
					? { x: -w * 1.15, y: w * 0.06, rotate: ( -o.tilt * 3 ) - 8, scale: 1, rotateY: 0 }
					: { x: 0, y: -w * 0.9, rotate: -o.tilt, scale: 1.02, rotateY: 0 };

				card.style.zIndex = '70';
				this.later( () => {
					card.style.zIndex = String( to.z );
				}, o.speed * 0.5 );

				this.motion.push( animate( card, {
					x: [ { to: away.x, duration: o.speed * 0.5, ease: 'outQuad' }, { to: to.x, duration: o.speed * 0.5, ease: 'inOutQuad' } ],
					y: [ { to: away.y, duration: o.speed * 0.5, ease: 'outQuad' }, { to: to.y, duration: o.speed * 0.5, ease: 'inOutQuad' } ],
					rotate: [ { to: away.rotate, duration: o.speed * 0.5 }, { to: to.rotate, duration: o.speed * 0.5 } ],
					scale: [ { to: away.scale, duration: o.speed * 0.5 }, { to: to.scale, duration: o.speed * 0.5 } ],
					rotateY: 0,
					opacity: to.opacity,
				} ) );
				return;
			}

			// A card going round from one end to the other comes in from beyond the far end instead of crossing.
			if ( from && ( 'fan' === o.stack || 'carousel' === o.stack ) ) {
				const dFrom = this.side( i, previous );
				const dTo = this.side( i, this.active );

				if ( Math.abs( dFrom - dTo ) > 1 ) {
					utils.set( card, { ...ImageStack.props( to ), x: to.x + ( Math.sign( dTo || 1 ) * w * 0.4 ), opacity: 0 } );
				}
			}

			this.motion.push( animate( card, {
				...ImageStack.props( to ),
				duration: o.speed,
				ease: 'outQuint',
			} ) );
		} );

		this.dots.forEach( ( dot, i ) => {
			dot.classList.toggle( 'is-active', i === this.active );
			dot.setAttribute( 'aria-current', i === this.active ? 'true' : 'false' );
		} );
	}

	/**
	 * Signed distance of card `i` from `front` (fan and carousel).
	 * @param {number} i
	 * @param {number} front
	 */
	side( i, front ) {
		const n = this.cards.length;
		let d = ( i - front + n ) % n;

		if ( d > n / 2 ) {
			d -= n;
		}

		return d;
	}

	later( fn, ms ) {
		this.timers = this.timers || [];
		this.timers.push( window.setTimeout( fn, ms ) );
	}

	stopMotion() {
		( this.motion || [] ).forEach( ( a ) => a && a.pause && a.pause() );
		( this.timers || [] ).forEach( ( t ) => window.clearTimeout( t ) );
		this.motion = [];
		this.timers = [];
	}

	// ------------------------------------------------------------------ moving

	go( index, moving = true ) {
		const n = this.cards.length;

		if ( ! n ) {
			return;
		}

		const next = ( ( index % n ) + n ) % n;

		if ( next === this.active ) {
			return;
		}

		const previous = this.active;

		this.active = next;
		this.layout( moving, previous );
		this.showContent( next, moving );
		this.play();
	}

	/**
	 * Shows the container of picture `index`; the new one rises in.
	 * @param {number}  index
	 * @param {boolean} moving
	 */
	showContent( index, moving ) {
		const items = this.items();

		items.forEach( ( el, i ) => {
			el.classList.add( 'rf-is__item' );
			el.classList.toggle( 'is-active', i === index );
		} );

		const shown = items[ index ];

		if ( this.contentMotion ) {
			this.contentMotion.pause();
			this.contentMotion = null;
		}

		if ( shown && moving && ! this.reduced() ) {
			this.contentMotion = animate( shown, {
				opacity: [ 0, 1 ],
				y: [ 12, 0 ],
				duration: 420,
				ease: 'outCubic',
				onComplete: () => {
					shown.style.removeProperty( 'opacity' );
					shown.style.removeProperty( 'transform' );
				},
			} );
		}
	}

	ripple( card, event ) {
		if ( this.reduced() ) {
			return;
		}

		const box = card.getBoundingClientRect();
		const dot = document.createElement( 'span' );
		const scale = box.width / card.offsetWidth || 1;

		dot.className = 'rf-is__ripple';
		dot.style.left = ( ( event.clientX - box.left ) / scale ) + 'px';
		dot.style.top = ( ( event.clientY - box.top ) / scale ) + 'px';
		card.appendChild( dot );

		animate( dot, {
			scale: [ 0.2, 5 ],
			opacity: [ 0.6, 0 ],
			duration: 700,
			ease: 'outCubic',
			onComplete: () => dot.remove(),
		} );
	}

	bind() {
		const root = this.elements.root;

		this.onClick = ( event ) => {
			const card = event.target.closest( '.rf-is__card' );
			const dot = event.target.closest( '.rf-is__dot' );

			if ( card && card.closest( '.rf-is' ) === root ) {
				const index = this.cards.indexOf( card );

				if ( index === this.active ) {
					if ( 'next' === this.options().press ) {
						this.go( this.active + 1 );
					}
				} else if ( index >= 0 ) {
					this.go( index );
				}
			} else if ( dot && dot.closest( '.rf-is' ) === root ) {
				this.go( this.dots.indexOf( dot ) );
			}
		};

		this.onDown = ( event ) => {
			const card = event.target.closest( '.rf-is__card' );

			if ( card && card.closest( '.rf-is' ) === root && card.classList.contains( 'is-front' ) && this.options().ripple ) {
				this.ripple( card, event );
			}
		};

		this.onKey = ( event ) => {
			if ( event.target.closest( '.rf-is' ) !== root || event.target.closest( '.rf-is__content' ) ) {
				return;
			}

			const step = { ArrowRight: 1, ArrowLeft: -1 }[ event.key ];

			if ( step ) {
				event.preventDefault();
				this.go( this.active + step );
			} else if ( 'Home' === event.key || 'End' === event.key ) {
				event.preventDefault();
				this.go( 'Home' === event.key ? 0 : this.cards.length - 1 );
			}
		};

		this.onEnter = () => {
			this.hovered = true;
			this.play();
		};
		this.onLeave = () => {
			this.hovered = false;
			this.play();
		};
		this.onVisibility = () => this.play();

		root.addEventListener( 'click', this.onClick );
		root.addEventListener( 'pointerdown', this.onDown );
		root.addEventListener( 'keydown', this.onKey );
		root.addEventListener( 'pointerenter', this.onEnter );
		root.addEventListener( 'pointerleave', this.onLeave );
		root.addEventListener( 'focusin', this.onEnter );
		root.addEventListener( 'focusout', this.onLeave );
		document.addEventListener( 'visibilitychange', this.onVisibility );

		// A new card width (a setting, a screen size) changes how far the cards may spread.
		if ( window.ResizeObserver && this.stage ) {
			this.resized = new ResizeObserver( () => {
				if ( ! this.introPending ) {
					this.layout( false );
				}
			} );
			this.resized.observe( this.stage );
		}

		if ( 'IntersectionObserver' in window ) {
			this.seen = new IntersectionObserver( ( entries ) => {
				const entry = entries[ entries.length - 1 ];

				this.inView = entry.isIntersecting;
				this.onSeen( entry );
				this.play();
			}, { threshold: [ 0, 0.35 ] } );
			this.seen.observe( this.stage || root );
		} else {
			this.inView = true;
		}
	}

	// ------------------------------------------------------------------ by itself

	play() {
		window.clearTimeout( this.autoTimer );

		const o = this.options();

		if ( ! o.autoplay || this.isEdit || this.reduced() || this.hovered || ! this.inView || document.hidden || this.cards.length < 2 || this.introPending ) {
			return;
		}

		this.autoTimer = window.setTimeout( () => this.go( this.active + 1 ), o.interval );
	}

	// ------------------------------------------------------------------ entrance

	/**
	 * Sets the cards where the entrance starts (a pile, or out of the picture for "dealt in").
	 * @param {string} kind
	 */
	introStart( kind ) {
		const o = this.options();
		const w = this.box ? this.box.offsetWidth : 300;

		this.stopMotion();
		this.cards.forEach( ( card, i ) => {
			const k = Math.abs( this.side( i, this.active ) );

			utils.set( card, 'deal' === kind
				? { x: 0, y: w * 0.5, rotate: ( -o.tilt * 2 ) - 6, rotateY: 0, scale: 0.9, opacity: 0 }
				: { x: 0, y: k * 3, rotate: 0, rotateY: 0, scale: 1 - ( Math.min( k, 4 ) * 0.02 ), opacity: i === this.active || k <= o.sides ? 1 : 0 } );
		} );
	}

	/**
	 * Plays the entrance: from the pile (or dealt) to their places, the cards nearest the front first.
	 * @param {string} kind
	 */
	introPlay( kind ) {
		const o = this.options();
		const fit = this.fit( o );
		const order = this.cards.map( ( card, i ) => i ).sort( ( a, b ) => Math.abs( this.side( a, this.active ) ) - Math.abs( this.side( b, this.active ) ) );

		this.introPending = false;
		this.stopMotion();
		order.forEach( ( i, rank ) => {
			const to = this.pose( i, this.active, o, fit );

			this.cards[ i ].style.zIndex = String( to.z );
			this.motion.push( animate( this.cards[ i ], {
				...ImageStack.props( to ),
				delay: 'deal' === kind ? rank * 110 : 120 + ( rank * 40 ),
				duration: 'deal' === kind ? Math.max( 500, o.speed ) : Math.max( 700, o.speed * 1.3 ),
				ease: 'deal' === kind ? 'outBack(1.2)' : 'outQuint',
			} ) );
		} );
		this.play();
	}

	intro() {
		const o = this.options();

		this.introKind = o.intro;
		this.introArmed = 'none' !== o.intro && ! this.reduced() && 'IntersectionObserver' in window && this.cards.length > 1;

		if ( this.introArmed ) {
			this.introPending = true;
			this.introStart( o.intro );
		}
	}

	onSeen( entry ) {
		if ( ! this.introKind || 'none' === this.introKind ) {
			return;
		}

		if ( entry.isIntersecting && entry.intersectionRatio >= 0.35 && this.introArmed ) {
			this.introArmed = false;
			this.introPlay( this.introKind );
		} else if ( ! entry.isIntersecting && ! this.introArmed && this.options().repeat && ! this.reduced() ) {
			// Out of view: back to the start, ready to play again.
			this.introArmed = true;
			this.introPending = true;
			this.introStart( this.introKind );
		}
	}

	// ------------------------------------------------------------------ editor

	/**
	 * Edit Mode: a new stack, spacing, tilt or speed redraws the stack at once (they are not drawn by PHP); a new
	 * entrance plays once; containers added, moved or removed are picked up.
	 */
	watchEditor() {
		try {
			const ed = ( window.parent && window.parent.refraction ) || window.refraction;

			this.settingsModel = ed.getContainer( this.getID() ).settings;
			this.onSettings = ( model ) => {
				const changed = Object.keys( model.changed || {} );

				if ( changed.some( ( key ) => SHAPE_KEYS.includes( key ) || 'speed' === key ) ) {
					this.layout( true );
				}

				if ( changed.some( ( key ) => 'intro' === key || 'intro_repeat' === key ) ) {
					const kind = this.options().intro;

					if ( 'none' !== kind && ! this.reduced() ) {
						this.introStart( kind );
						window.setTimeout( () => this.introPlay( kind ), 250 );
					} else {
						this.layout( true );
					}
				}
			};
			this.settingsModel.on( 'change', this.onSettings );
		} catch ( e ) {}

		if ( window.MutationObserver && this.content ) {
			this.mutations = new MutationObserver( () => {
				window.clearTimeout( this.rebuildTimer );
				this.rebuildTimer = window.setTimeout( () => this.showContent( this.active, false ), 60 );
			} );
			this.mutations.observe( this.content, { childList: true } );
		}
	}

	onEditSettingsChange( propertyName ) {
		if ( 'activeItemIndex' === propertyName ) {
			this.go( ( this.getEditSettings( 'activeItemIndex' ) || 1 ) - 1 );
		}
	}

	onDestroy() {
		this.stopMotion();
		window.clearTimeout( this.autoTimer );
		window.clearTimeout( this.rebuildTimer );

		const root = this.elements.root;

		if ( root && this.onClick ) {
			root.removeEventListener( 'click', this.onClick );
			root.removeEventListener( 'pointerdown', this.onDown );
			root.removeEventListener( 'keydown', this.onKey );
			root.removeEventListener( 'pointerenter', this.onEnter );
			root.removeEventListener( 'pointerleave', this.onLeave );
			root.removeEventListener( 'focusin', this.onEnter );
			root.removeEventListener( 'focusout', this.onLeave );
			document.removeEventListener( 'visibilitychange', this.onVisibility );
		}

		[ this.resized, this.seen, this.mutations ].forEach( ( observer ) => observer && observer.disconnect() );

		if ( this.settingsModel && this.onSettings ) {
			this.settingsModel.off( 'change', this.onSettings );
		}

		super.onDestroy();
	}
}

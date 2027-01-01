import Base from 'refraction-frontend/handlers/base';
// The shared animejs (window.refractionVendors.anime, the `refraction-anime` script the widget depends on).
import { animate, createTimer } from 'animejs';
import effects from '../effects';
import { clamp, pieces, readable } from '../sums';

const SVG = 'http://www.w3.org/2000/svg';
const STILL = { x: 0, y: 0, on: 0, past: () => ( { x: 0, y: 0 } ) };

const number = ( value, fallback ) => {
	const n = Number( value && 'object' === typeof value ? value.size : value );

	return Number.isFinite( n ) && '' !== value && null !== value && '' !== value?.size ? n : fallback;
};

/**
 * Text Effects: cuts the living words into pieces and plays the chosen effect (../effects.js) on them with animejs.
 * The words stay in the page once, unseen, for screen readers; what moves is hidden from them. It plays only while it
 * is on the screen. With reduced motion the text stands in its readable state.
 */
export default class TextEffects extends Base {
	getDefaultSettings() {
		return { selectors: { live: '.rf-tfx' } };
	}

	getDefaultElements() {
		return { live: this.$element[ 0 ].querySelector( this.getSettings( 'selectors.live' ) ) };
	}

	onInit() {
		super.onInit();

		const live = this.elements.live;

		if ( ! live ) {
			return;
		}

		this.options = this.getElementSettings();
		this.effect = effects[ this.options.effect ];
		this.off = [];
		this.seen = false;

		const text = ( live.querySelector( '.rf-tfx__sr' ) ? live.rfText || '' : live.textContent ).trim();

		if ( ! this.effect || ! text ) {
			return;
		}

		live.rfText = text;
		this.reduced = !! window.matchMedia?.( '(prefers-reduced-motion: reduce)' ).matches;
		this.speed = clamp( number( this.options.speed, 100 ) / 100, 0.25, 3 );
		this.create( text );
		this.place();
		this.watch();

		if ( this.reduced ) {
			this.show( this.effect.rest );
		} else {
			this.start();
		}

		if ( 'copied' === this.options.effect ) {
			this.copies();
		}
	}

	onDestroy() {
		super.onDestroy();

		clearTimeout( this.waiting );
		clearInterval( this.looking );
		cancelAnimationFrame( this.frame );
		this.run?.pause();
		this.timer?.pause();
		this.observers?.forEach( ( observer ) => observer.disconnect() );
		this.off?.forEach( ( remove ) => remove() );
	}

	listen( target, names, callback, options ) {
		names.split( ' ' ).forEach( ( name ) => {
			target.addEventListener( name, callback, options );
			this.off.push( () => target.removeEventListener( name, callback, options ) );
		} );
	}

	/* ---------------------------------------------------------------- the stage */

	create( text ) {
		const live = this.elements.live,
			stage = document.createElement( 'span' ),
			sr = document.createElement( 'span' ),
			list = String( this.options.words || '' ).split( '\n' ).map( ( line ) => line.trim() ).filter( Boolean );

		const c = this.c = {
			stage,
			text,
			list,
			dim: clamp( number( this.options.dim, 0.25 ), 0.05, 0.9 ),
			power: clamp( number( this.options.strength, 100 ) / 100, 0.2, 2 ),
			option: ( name ) => String( this.options[ name ] || '' ).trim(),
			add( name, parent = stage, first = false ) {
				const el = document.createElement( 'span' );

				el.className = name.split( ' ' ).map( ( one ) => ( one.startsWith( 'is-' ) ? one : `rf-tfx__${ one }` ) ).join( ' ' );
				parent[ first ? 'prepend' : 'append' ]( el );

				return el;
			},
			svg() {
				const svg = stage.appendChild( document.createElementNS( SVG, 'svg' ) );

				svg.setAttribute( 'class', 'rf-tfx__svg' );

				return svg.appendChild( document.createElementNS( SVG, 'path' ) );
			},
			// Words of pieces into an element; spaces stay real, so lines break between words.
			cut( words, parent ) {
				return pieces( words ).flatMap( ( word, i ) => {
					if ( i ) {
						parent.append( ' ' );
					}

					const holder = c.add( 'w', parent );

					return word.map( ( piece ) => Object.assign( c.add( 'l', holder ), { textContent: piece } ) );
				} );
			},
			measure: ( el ) => ( { el, x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } ),
		};

		sr.className = 'rf-tfx__sr';
		// What a reader hears: every word the effect shows in turn; of a correction, the word it ends with.
		sr.textContent = this.spoken( text, list );
		stage.className = 'rf-tfx__stage';
		stage.setAttribute( 'aria-hidden', 'true' );
		// Arabic and Hebrew words stand from right to left, also on an English page.
		stage.dir = 'auto';
		c.text_el = c.add( 'text' );
		c.words = pieces( text );
		c.letters = this.effect.whole ? [] : c.cut( text, c.text_el ).map( ( el, i ) => ( { el, i } ) );
		live.replaceChildren( sr, stage );
		live.classList.add( 'is-ready' );

		if ( this.effect.around || live.rfAfter ) {
			this.join();
		}

		this.effect.build?.( c );
	}

	/**
	 * Takes the punctuation that follows into the last word: inside a drawn circle, and so that a comma never stands
	 * alone on the next line after words that wrapped.
	 */
	join() {
		const { live } = this.elements,
			next = live.nextSibling,
			found = live.rfAfter || ( next && 3 === next.nodeType && next.data.match( /^[^\s\p{L}\p{N}]+/u )?.[ 0 ] ),
			words = this.c.text_el.querySelectorAll( '.rf-tfx__w' );

		if ( ! found || ! words.length || this.joined ) {
			return false;
		}

		if ( ! live.rfAfter ) {
			next.data = next.data.slice( found.length );
			live.rfAfter = found;
		}

		words[ words.length - 1 ].append( found );
		live.querySelector( '.rf-tfx__sr' ).append( found );
		this.joined = true;

		return true;
	}

	spoken( text, list ) {
		if ( 'edits' === this.options.effect ) {
			return list[ 0 ] || text;
		}

		return [ 'word-wheel', 'tab-slide' ].includes( this.options.effect ) ? [ text, ...list ].join( ', ' ) : text;
	}

	/** Measures everything standing still, then lets the effect place its parts. */
	place() {
		const { c, effect } = this,
			{ stage } = c,
			still = [ c.text_el, stage, ...c.letters.map( ( l ) => l.el ), ...stage.querySelectorAll( '.rf-tfx__w' ) ];

		// In a closed tab or popup nothing has a size: placed when it opens (the ResizeObserver in watch()).
		this.ready = !! stage.getClientRects().length && this.$element[ 0 ].clientWidth > 0;

		if ( ! this.ready ) {
			this.width = 0;

			return;
		}

		still.forEach( ( el ) => {
			el.style.transform = '';
			el.style.filter = '';
		} );
		stage.style.fontSize = '';
		stage.style.width = '';
		c.room = Math.max( 40, ( this.elements.live.closest( '.refraction-heading-title' ) || this.$element[ 0 ] ).clientWidth );
		effect.size?.( c );

		// A word wider than the screen gets smaller instead of running out of it. Its room around it is in em too.
		const around = getComputedStyle( stage ),
			extra = [ 'paddingLeft', 'paddingRight', 'marginLeft', 'marginRight' ].reduce( ( sum, side ) => sum + ( parseFloat( around[ side ] ) || 0 ), 0 ),
			widest = Math.max( effect.size ? 0 : Math.max( c.text_el.scrollWidth, c.text_el.offsetWidth ), ...[ ...c.text_el.querySelectorAll( '.rf-tfx__w' ) ].map( ( el ) => el.offsetWidth ) );

		if ( ! effect.size && widest + extra > c.room + 1 ) {
			stage.style.fontSize = `${ ( c.room / ( widest + extra ) * 0.98 ).toFixed( 3 ) }em`;
		}

		c.em = parseFloat( getComputedStyle( stage ).fontSize ) || 16;
		this.colors();
		c.letters.forEach( ( l ) => Object.assign( l, c.measure( l.el ) ) );
		c.w = stage.offsetWidth;
		c.h = stage.offsetHeight;

		let first = 0;

		c.ends = [];
		c.spots = effect.whole ? [] : [ ...c.text_el.querySelectorAll( '.rf-tfx__w' ) ].map( ( el, i ) => {
			const spot = { ...c.measure( el ), first, last: first + c.words[ i ].length - 1 };

			first = spot.last + 1;
			c.ends[ spot.last ] = first < c.letters.length;

			return spot;
		} );
		c.row = c.letters.reduce( ( sum, l, i ) => sum + l.w + ( c.ends[ i ] ? c.em * 0.28 : 0 ), 0 );
		c.lines = [];
		c.letters.forEach( ( l ) => {
			const line = c.lines[ c.lines.length - 1 ];

			if ( line && Math.abs( line.y - l.y ) < l.h / 2 ) {
				line.letters.push( l );
			} else {
				c.lines.push( { y: l.y, h: l.h, letters: [ l ] } );
			}
		} );
		c.lines.forEach( ( line ) => {
			// From left to right, whatever way they are read.
			line.letters.sort( ( a, b ) => a.x - b.x );

			const last = line.letters[ line.letters.length - 1 ];

			line.x = line.letters[ 0 ].x;
			line.w = last.x + last.w - line.x;
		} );

		if ( c.lines.length > 1 && this.join() ) {
			this.place();

			return;
		}

		effect.layout?.( c );
		this.width = c.room;
	}

	/** Words on the effect color and on the text's own color: black or white, unless a color is set. */
	colors() {
		const { stage } = this.c,
			probe = stage.appendChild( document.createElement( 'i' ) ),
			canvas = document.createElement( 'canvas' ).getContext( '2d', { willReadFrequently: true } ),
			on = ( color ) => {
				probe.style.color = color;
				canvas.clearRect( 0, 0, 1, 1 );
				canvas.fillStyle = getComputedStyle( probe ).color;
				canvas.fillRect( 0, 0, 1, 1 );

				return readable( [ ...canvas.getImageData( 0, 0, 1, 1 ).data ].slice( 0, 3 ) );
			};

		if ( canvas ) {
			stage.style.setProperty( '--rf-tfx-on', on( 'var(--rf-tfx-accent)' ) );
			stage.style.setProperty( '--rf-tfx-on-text', on( 'currentcolor' ) );
			stage.style.setProperty( '--rf-tfx-ink', getComputedStyle( stage ).color );
		}

		probe.remove();
	}

	watch() {
		const again = () => {
			cancelAnimationFrame( this.frame );
			this.frame = requestAnimationFrame( () => {
				this.place();
				this.show( this.at ?? 0 );
			} );
		};

		this.observers = [
			new ResizeObserver( () => {
				const room = Math.max( 40, ( this.elements.live.closest( '.refraction-heading-title' ) || this.$element[ 0 ] ).clientWidth );

				if ( this.$element[ 0 ].clientWidth && Math.abs( room - this.width ) > 1 ) {
					again();
				}
			} ),
			new IntersectionObserver( ( entries ) => this.onSeen( entries[ entries.length - 1 ].isIntersecting ), { rootMargin: '0px 0px -8% 0px' } ),
		];
		this.observers[ 0 ].observe( this.$element[ 0 ] );
		this.observers[ 1 ].observe( this.elements.live );

		// A web font that arrives late changes every width.
		if ( document.fonts && 'loaded' !== document.fonts.status ) {
			document.fonts.ready.then( () => this.elements.live.isConnected && again() );
		}

		// In Edit Mode a new color or line changes the styles only: the readable colors and the places are worked out again.
		if ( this.isEdit ) {
			const styles = () => {
				const { color, fontSize } = getComputedStyle( this.c.stage );

				return [ color, fontSize, ...[ '--rf-tfx-accent', '--rf-tfx-line', '--rf-tfx-on-set' ].map( ( name ) => getComputedStyle( this.c.stage ).getPropertyValue( name ) ) ].join();
			};
			let was = styles();

			this.looking = setInterval( () => {
				if ( this.elements.live.isConnected && was !== styles() ) {
					again();
					was = styles();
				}
			}, 300 );
		}
	}

	show( t, p = this.pointer || STILL ) {
		this.at = t;

		if ( ! this.ready ) {
			return;
		}

		this.effect.draw( this.c, t, p );
	}

	/* ---------------------------------------------------------------- playing */

	start() {
		const { effect } = this;

		if ( effect.path ) {
			this.follow();
		} else if ( effect.scroll ) {
			this.scrolled();
		} else if ( 'copied' === this.options.effect ) {
			this.show( 1 );
		} else if ( 'hover' === this.options.play ) {
			this.show( effect.rest );
			this.listen( this.elements.live, 'pointerenter', () => this.once() );
			this.listen( this.$element[ 0 ], 'focusin', () => this.once() );
		} else {
			this.show( 0 );
		}

		if ( effect.press ) {
			this.listen( this.elements.live, 'pointerdown', ( event ) => {
				this.c.from = this.point( event );
				this.once();
			} );
		}
	}

	onSeen( seen ) {
		if ( seen === this.seen ) {
			return;
		}

		this.seen = seen;

		if ( this.reduced || this.effect.scroll ) {
			return;
		}

		if ( this.effect.path ) {
			this.timer[ seen ? 'resume' : 'pause' ]();
		} else if ( ! seen ) {
			clearTimeout( this.waiting );
			this.run?.pause();
		} else if ( this.run && this.run.paused && ! this.run.completed ) {
			this.run.resume();
		} else if ( 'copied' === this.options.effect ) {
			// Edit Mode shows once what a press does.
			if ( this.isEdit && ! this.run ) {
				this.play( 0, 1 );
			}
		} else if ( 'hover' === this.options.play ) {
			if ( this.isEdit && ! this.run ) {
				this.once();
			}
		} else if ( 'view' !== this.options.play ) {
			this.loop();
		} else if ( ! this.run ) {
			this.once();
		}
	}

	play( from, to, then ) {
		const { effect, c } = this,
			ms = ( 'function' === typeof effect.ms ? effect.ms( c ) : effect.ms ) / this.speed,
			state = { t: from };

		clearTimeout( this.waiting );
		this.run?.pause();
		this.run = animate( state, {
			t: to,
			duration: Math.max( 1, ms * ( to - from ) ),
			ease: 'linear',
			onUpdate: () => this.show( state.t ),
			onComplete: () => {
				this.show( to );
				then?.();
			},
		} );
	}

	once() {
		this.play( 0, this.effect.rest, () => 'loop' === ( this.options.play || 'loop' ) && this.rest() );
	}

	/** From where it is to its rest, a pause, out again, and from the start. */
	loop() {
		const { rest } = this.effect,
			at = this.at ?? 0;

		if ( at < rest ) {
			this.play( at, rest, () => this.rest() );
		} else {
			this.rest( 0 );
		}
	}

	rest( wait = Math.max( 0, number( this.options.pause, 1.5 ) ) * 1000 ) {
		const { rest } = this.effect;

		clearTimeout( this.waiting );
		this.waiting = setTimeout( () => {
			if ( ! this.seen ) {
				return;
			}

			const from = () => this.play( 0, rest, () => this.rest() );

			if ( rest < 1 ) {
				this.play( rest, 1, from );
			} else {
				from();
			}
		}, wait );
	}

	/* ---------------------------------------------------------------- the pointer */

	/**
	 * A pointer's place on the stage, in the stage's own px (the page may show it scaled).
	 * @param {PointerEvent} event
	 */
	point( event ) {
		const { stage, w } = this.c,
			r = stage.getBoundingClientRect(),
			scale = r.width / w || 1;

		return { x: ( event.clientX - r.left ) / scale, y: ( event.clientY - r.top ) / scale };
	}

	follow() {
		const { effect, c } = this,
			ms = effect.ms / this.speed,
			alone = 'yes' === this.options.auto_pointer,
			real = { x: 0, y: 0, on: 0, to: null, from: null, trail: [] },
			arrow = alone && 'yes' === this.options.show_pointer ? c.add( 'pointer' ) : null;
		let began = 0;

		const inside = ( at ) => at.x > -c.em * 0.9 && at.x < c.w + ( c.em * 0.9 ) && at.y > -c.em * 0.9 && at.y < c.h + ( c.em * 0.9 );

		this.listen( this.$element[ 0 ], 'pointermove pointerdown', ( event ) => {
			const at = this.point( event );

			if ( ! inside( at ) ) {
				real.to = null;

				return;
			}

			if ( ! real.to && real.on < 0.05 ) {
				Object.assign( real, at, { from: at } );
				real.trail = [];
			}

			real.to = at;
		}, { passive: true } );
		this.listen( this.$element[ 0 ], 'pointerleave pointercancel', () => {
			real.to = null;
		} );
		// A finger that lifts has left; a mouse stays where it is.
		this.listen( this.$element[ 0 ], 'pointerup', ( event ) => {
			if ( 'mouse' !== event.pointerType ) {
				real.to = null;
			}
		} );

		const tick = ( now, delta ) => {
			const step = Math.min( 1, delta / 1000 * 12 );

			real.on += ( ( real.to ? 1 : 0 ) - real.on ) * Math.min( 1, step * 0.7 );

			if ( real.to ) {
				real.x += ( real.to.x - real.x ) * step;
				real.y += ( real.to.y - real.y ) * step;
			}

			if ( real.to || real.on > 0.004 ) {
				real.trail.push( { now, x: real.x, y: real.y } );
				real.trail = real.trail.slice( -240 );
				began = now + 900;
				this.pointer = { x: real.x, y: real.y, on: real.on, from: real.from, past: ( ago ) => real.trail.findLast?.( ( at ) => at.now <= now - ago ) || real.trail[ 0 ] };
			} else if ( alone && now >= began ) {
				const t = ( ( now - began ) % ms ) / ms;

				this.pointer = { ...effect.path( t, c ), past: ( ago ) => effect.path( Math.max( 0, t - ( ago / ms ) ), c ) };
			} else {
				this.pointer = { ...STILL, x: c.w / 2, y: c.h / 2, past: () => ( { x: c.w / 2, y: c.h / 2 } ) };
			}

			if ( arrow ) {
				const { x, y, on } = this.pointer;

				arrow.style.transform = `translate(${ x.toFixed( 1 ) }px,${ y.toFixed( 1 ) }px)`;
				arrow.style.opacity = real.to ? 0 : on.toFixed( 2 );
			}

			this.show( 0 );
		};

		this.show( 0, { ...STILL, x: c.w } );
		this.timer = createTimer( { autoplay: false, onUpdate: ( timer ) => tick( timer.currentTime, timer.deltaTime ) } );
	}

	/* ---------------------------------------------------------------- the scroll */

	/** Filled while the text goes from the lower part of the screen to above its middle, or as far as the page lets it. */
	scrolled() {
		const draw = () => {
			const high = window.innerHeight,
				page = document.scrollingElement || document.documentElement,
				{ top } = this.c.stage.getBoundingClientRect(),
				from = Math.min( high * 0.88, top + page.scrollTop ),
				to = Math.max( high * 0.4, top - Math.max( 0, page.scrollHeight - high - page.scrollTop ) );

			// A page with nothing to scroll: all of it, at once.
			this.show( from - to < 40 ? 1 : clamp( ( from - top ) / ( from - to ) ) );
		};

		this.listen( window, 'scroll resize', () => {
			cancelAnimationFrame( this.scroll );
			this.scroll = requestAnimationFrame( draw );
		}, { passive: true, capture: true } );
		draw();
	}

	/* ---------------------------------------------------------------- the copy button */

	copies() {
		const { live } = this.elements,
			status = Object.assign( document.createElement( 'span' ), { className: 'rf-tfx__sr' } );

		status.setAttribute( 'role', 'status' );
		live.after( status );
		this.off.push( () => status.remove() );

		this.listen( live, 'click', async () => {
			if ( ! await this.copy( this.c.option( 'copy_text' ) || this.c.text ) ) {
				return;
			}

			status.textContent = this.c.option( 'copied_text' ) || this.c.text;
			clearTimeout( this.told );
			this.told = setTimeout( () => {
				status.textContent = '';

				if ( this.reduced ) {
					this.show( 1 );
				}
			}, 2200 );

			if ( this.reduced ) {
				this.show( 0.5 );
			} else {
				this.play( 0, 1 );
			}
		} );
	}

	async copy( text ) {
		try {
			await navigator.clipboard.writeText( text );

			return true;
		} catch {
			// A page without https has no clipboard: the old way, through a field.
			const field = Object.assign( document.createElement( 'textarea' ), { value: text } ),
				had = this.elements.live.ownerDocument.activeElement;

			field.style.cssText = 'position:fixed;top:0;opacity:0';
			document.body.append( field );
			field.select();

			const done = document.execCommand( 'copy' );

			field.remove();
			had?.focus?.( { preventScroll: true } );

			return done;
		}
	}
}

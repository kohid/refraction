import Base from 'refraction-frontend/handlers/base';
// The shared animejs (window.refractionVendors.anime, the `refraction-anime` script the widget depends on).
import { animate, createTimeline, stagger, utils, cubicBezier, spring } from 'animejs';

/**
 * Dynamic Tabs (0.160.0): opens a tab and plays the change, all with animejs.
 *
 * - Layout per screen size (--rf-dt-mode, written by the panel's "Tabs show as"): tabs, a strip that scrolls sideways,
 *   an accordion (CSS order puts each panel under its tab) or a dropdown. Read again when the widget's size changes.
 * - The indicator slides (or stretches, springs, fades) from tab to tab; the open tab's icon pops, bounces or spins.
 * - The content changes with the chosen transition; the height follows; the widgets inside can come in one by one.
 * - Autoplay with a timer line on the open tab; swipe on touch screens; arrow keys; a link to #name opens a tab.
 * - The tabs come in one after another when they come into view (Style > Reveal animation).
 * Edit Mode: follows the tab opened in the panel, never plays by itself, and plays a motion setting when it changes.
 */

const EASE = {
	smooth: cubicBezier( 0.65, 0, 0.35, 1 ),
	snappy: cubicBezier( 0.2, 0.9, 0.1, 1 ),
	gentle: cubicBezier( 0.4, 0, 0.2, 1 ),
	soft: cubicBezier( 0.37, 0, 0.63, 1 ),
	glide: cubicBezier( 0.16, 1, 0.3, 1 ),
	'speed-up': cubicBezier( 0.7, 0, 0.84, 0 ),
	sharp: cubicBezier( 0.85, 0, 0.15, 1 ),
	spring: 'outBack(1.6)',
	anticipate: 'inOutBack(1.7)',
	bounce: 'outBounce',
	elastic: 'outElastic(1, .55)',
	linear: 'linear',
};

const MODES = [ 'tabs', 'strip', 'accordion', 'dropdown' ];
const TRANSITIONS = [ 'none', 'fade', 'slide', 'slide-up', 'push', 'zoom-in', 'zoom-out', 'blur', 'soft-zoom', 'flip', 'cube', 'stack', 'wipe', 'circle' ];
// Inline styles a transition may leave on a panel; cleared when it ends.
const MOVED = [ 'transform', 'opacity', 'filter', 'clip-path', 'position', 'top', 'left', 'width', 'z-index', 'transform-origin', 'height', 'overflow', 'pointer-events' ];

/**
 * A number setting, plain or from a slider ({ size }), kept within min and max.
 *
 * @param {*}      value    The setting.
 * @param {number} fallback When empty.
 * @param {number} min      Lowest.
 * @param {number} max      Highest.
 * @return {number} The number.
 */
const num = ( value, fallback, min, max ) => {
	const raw = value && 'object' === typeof value ? value.size : value;
	const n = Number( raw );

	return Math.max( min, Math.min( max, Number.isFinite( n ) && '' !== raw && null !== raw && undefined !== raw ? n : fallback ) );
};

/**
 * How each transition moves the panel that leaves (out) and the one that comes (enter). dir is 1 for a tab on the
 * right of the open one, -1 on its left.
 */
const EFFECTS = {
	fade: () => ( { out: { opacity: [ 1, 0 ] }, enter: { opacity: [ 0, 1 ] } } ),
	slide: ( dir ) => ( { out: { x: [ 0, -dir * 60 ], opacity: [ 1, 0 ] }, enter: { x: [ dir * 60, 0 ], opacity: [ 0, 1 ] } } ),
	'slide-up': () => ( { out: { y: [ 0, -24 ], opacity: [ 1, 0 ] }, enter: { y: [ 40, 0 ], opacity: [ 0, 1 ] } } ),
	push: ( dir ) => ( { out: { x: [ '0%', `${ -dir * 100 }%` ] }, enter: { x: [ `${ dir * 100 }%`, '0%' ] }, clip: true } ),
	'zoom-in': () => ( { out: { scale: [ 1, 1.08 ], opacity: [ 1, 0 ] }, enter: { scale: [ 0.86, 1 ], opacity: [ 0, 1 ] } } ),
	'zoom-out': () => ( { out: { scale: [ 1, 0.9 ], opacity: [ 1, 0 ] }, enter: { scale: [ 1.14, 1 ], opacity: [ 0, 1 ] } } ),
	blur: () => ( { out: { filter: [ 'blur(0px)', 'blur(14px)' ], opacity: [ 1, 0 ] }, enter: { filter: [ 'blur(14px)', 'blur(0px)' ], opacity: [ 0, 1 ] } } ),
	'soft-zoom': () => ( { out: { scale: [ 1, 0.98 ], opacity: [ 1, 0 ] }, enter: { scale: [ 0.95, 1 ], filter: [ 'blur(4px)', 'blur(0px)' ], opacity: [ 0, 1 ] } } ),
	flip: ( dir ) => ( { out: { rotateY: [ 0, -dir * 90 ], opacity: [ 1, 0.4 ] }, enter: { rotateY: [ dir * 90, 0 ], opacity: [ 0.4, 1 ] }, sequence: true, depth: true } ),
	cube: ( dir ) => ( {
		out: { rotateY: [ 0, -dir * 90 ], x: [ '0%', `${ -dir * 50 }%` ], opacity: [ 1, 0.5 ] },
		enter: { rotateY: [ dir * 90, 0 ], x: [ `${ dir * 50 }%`, '0%' ], opacity: [ 0.5, 1 ] },
		origin: dir > 0 ? [ '100% 50%', '0% 50%' ] : [ '0% 50%', '100% 50%' ],
		depth: true,
		clip: true,
	} ),
	stack: ( dir ) => ( { out: { scale: [ 1, 0.9 ], y: [ 0, 18 ], opacity: [ 1, 0 ] }, enter: { x: [ `${ dir * 35 }%`, '0%' ], rotate: [ dir * 4, 0 ], opacity: [ 0, 1 ] }, enterOnTop: true } ),
	wipe: ( dir ) => ( { enter: { clipPath: dir > 0 ? [ 'inset(0% 0% 0% 100%)', 'inset(0% 0% 0% 0%)' ] : [ 'inset(0% 100% 0% 0%)', 'inset(0% 0% 0% 0%)' ] }, enterOnTop: true } ),
	circle: ( dir, at ) => ( { enter: { clipPath: [ `circle(0% at ${ at })`, `circle(150% at ${ at })` ] }, enterOnTop: true } ),
};

export default class DynamicTabs extends Base {
	getDefaultSettings() {
		return { selectors: { root: '.rf-dt' } };
	}

	getDefaultElements() {
		return { root: this.$element[ 0 ].querySelector( this.getSettings( 'selectors.root' ) ) };
	}

	reduced() {
		return !! ( window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches );
	}

	options() {
		const s = this.getElementSettings();

		return {
			openFirst: num( s.open_first, 1, 0, 50 ),
			openOn: 'hover' === s.open_on ? 'hover' : 'click',
			swipe: 'yes' === s.swipe,
			accordionClose: 'yes' === s.accordion_close,
			hash: 'yes' === s.hash,
			transition: TRANSITIONS.includes( s.transition ) ? s.transition : 'slide',
			duration: num( s.transition_duration, 550, 100, 3000 ),
			ease: EASE[ s.transition_easing ] || EASE.glide,
			// A height never bounces or overshoots (the page below would jump): those easings glide there instead.
			heightEase: [ 'spring', 'anticipate', 'bounce', 'elastic' ].includes( s.transition_easing ) ? EASE.glide : ( EASE[ s.transition_easing ] || EASE.glide ),
			inner: 'yes' === s.transition_inner,
			innerGap: num( s.transition_inner_gap, 70, 0, 1000 ),
			height: 'yes' === s.smooth_height,
			autoplay: 'yes' === s.autoplay,
			autoTime: num( s.autoplay_time, 5000, 1500, 30000 ),
			timer: [ 'bottom', 'fill', 'none' ].includes( s.autoplay_timer ) ? s.autoplay_timer : 'bottom',
			autoKeep: 'yes' === s.autoplay_keep,
			indicator: [ 'line', 'line-top', 'pill', 'box', 'dot', 'none' ].includes( s.indicator ) ? s.indicator : 'line',
			indMotion: [ 'stretch', 'slide', 'spring', 'fade', 'jump' ].includes( s.indicator_motion ) ? s.indicator_motion : 'stretch',
			indDuration: num( s.indicator_duration, 450, 100, 2000 ),
			indWidth: this.responsive( s, 'indicator_width' ),
			iconMotion: [ 'pop', 'bounce', 'spin', 'wiggle' ].includes( s.tab_icon_motion ) ? s.tab_icon_motion : '',
			intro: [ 'rise', 'slide', 'pop', 'drop', 'flip' ].includes( s.intro ) ? s.intro : '',
			introGap: num( s.intro_gap, 80, 0, 1000 ),
			introDuration: num( s.intro_duration, 600, 100, 3000 ),
			introRepeat: 'yes' === s.intro_repeat,
		};
	}

	/**
	 * A responsive slider's value for the screen size in use ({ size, unit } or null).
	 *
	 * @param {Object} s    The settings.
	 * @param {string} name The setting.
	 * @return {Object|null} The value.
	 */
	responsive( s, name ) {
		const device = window.refractionFrontend && window.refractionFrontend.getCurrentDeviceMode ? window.refractionFrontend.getCurrentDeviceMode() : 'desktop';
		const pick = ( key ) => ( s[ key ] && '' !== s[ key ].size && null !== s[ key ].size && undefined !== s[ key ].size ? s[ key ] : null );

		return ( 'desktop' !== device && pick( name + '_' + device ) ) || ( 'mobile' === device && pick( name + '_tablet' ) ) || pick( name );
	}

	// ------------------------------------------------------------------ setup

	onInit() {
		super.onInit();

		const root = this.elements.root;

		if ( ! root || root.hasAttribute( 'data-remote' ) ) {
			return;
		}

		this.opts = this.options();
		this.active = -1;
		this.motion = [];
		this.collect();
		this.mode = '';
		this.applyMode();
		this.bind();

		let first = this.opts.openFirst - 1;

		if ( this.isEdit && 'manual' === root.dataset.source ) {
			first = ( this.getEditSettings( 'activeItemIndex' ) || this.opts.openFirst || 1 ) - 1;
		}

		const fromHash = this.fromHash();

		if ( fromHash > -1 ) {
			first = fromHash;
			// The browser could not go to it: its tab was closed. After the pictures, which move it.
			const go = () => this.goToHash( true );

			if ( 'complete' === document.readyState ) {
				requestAnimationFrame( go );
			} else {
				window.addEventListener( 'load', go, { once: true } );
			}
		}

		if ( first < 0 && 'accordion' !== this.mode ) {
			first = 0;
		}

		this.open( Math.min( first, this.count() - 1 ), { quiet: true } );
		// From now on a tab opened is the one to keep (the openings above, while starting, are not).
		this.started = true;
		root.classList.add( 'is-ready' );
		this.intro();
		this.autoplay();

		if ( this.isEdit ) {
			this.watchEditor();
		}
	}

	// This widget's own parts (never those of a Dynamic Tabs inside one of its tabs).
	own( selector, within ) {
		const root = this.elements.root;

		return Array.from( ( within || root ).querySelectorAll( selector ) ).filter( ( el ) => el.closest( '.rf-dt' ) === root );
	}

	collect() {
		const root = this.elements.root;
		const base = root.dataset.base || 'rf-dt-' + this.getID();

		this.track = this.own( '.rf-dt__track' )[ 0 ];
		this.indicator = this.own( '.rf-dt__indicator' )[ 0 ];
		this.select = this.own( '.rf-dt__select' )[ 0 ];
		this.box = this.own( '.rf-dt__panels' )[ 0 ];
		this.tabs = this.own( '.rf-dt__tab' );
		this.panels = this.box ? Array.from( this.box.children ).filter( ( el ) => el.classList.contains( 'rf-dt__panel' ) || el.classList.contains( 'e-con' ) ) : [];

		// Ids and roles by order (Edit Mode adds, moves and removes containers).
		this.panels.forEach( ( panel, i ) => {
			panel.classList.add( 'rf-dt__panel' );
			panel.setAttribute( 'role', 'tabpanel' );
			panel.id = base + '-panel-' + i;
			panel.setAttribute( 'aria-labelledby', base + '-tab-' + i );
			panel.dataset.index = String( i );
		} );
		this.tabs.forEach( ( tab, i ) => {
			tab.id = base + '-tab-' + i;
			tab.setAttribute( 'aria-controls', base + '-panel-' + i );
			tab.dataset.index = String( i );
		} );
	}

	count() {
		return Math.max( this.tabs.length, this.panels.length ? Math.min( this.tabs.length, this.panels.length ) : 0 );
	}

	/** The layout for the screen size in use, from --rf-dt-mode; the accordion puts each panel under its tab. */
	applyMode() {
		const root = this.elements.root;
		const wanted = getComputedStyle( root ).getPropertyValue( '--rf-dt-mode' ).trim();
		const mode = MODES.includes( wanted ) ? wanted : 'tabs';
		const changed = mode !== this.mode;

		this.mode = mode;
		MODES.forEach( ( m ) => root.classList.toggle( 'rf-dt--' + m, m === mode ) );
		const style = getComputedStyle( root );

		root.classList.toggle( 'is-side', 'tabs' === mode && '1' === style.getPropertyValue( '--rf-dt-side' ).trim() );
		// Tabs under the content (or on the right): the rail and the line go on the content's side.
		root.classList.toggle( 'is-flip', 'tabs' === mode && /reverse/.test( style.getPropertyValue( '--rf-dt-dir' ) ) );
		this.tabs.forEach( ( tab, i ) => {
			tab.style.order = 'accordion' === mode ? String( i * 2 ) : '';
		} );
		this.panels.forEach( ( panel, i ) => {
			panel.style.order = 'accordion' === mode ? String( ( i * 2 ) + 1 ) : '';
		} );

		// Out of the accordion with every tab closed: the first opens.
		if ( changed && 'accordion' !== mode && this.active < 0 && this.count() && undefined !== this.opts ) {
			this.open( 0, { quiet: true } );
		}

		return changed;
	}

	bind() {
		const root = this.elements.root;

		this.onClick = ( event ) => {
			const tab = event.target.closest( '.rf-dt__tab' );

			if ( ! tab || tab.closest( '.rf-dt' ) !== root ) {
				return;
			}

			this.pick( Number( tab.dataset.index ) );
		};
		this.onOver = ( event ) => {
			const tab = event.target.closest( '.rf-dt__tab' );

			if ( 'hover' === this.opts.openOn && 'mouse' === event.pointerType && tab && tab.closest( '.rf-dt' ) === root && 'accordion' !== this.mode ) {
				this.pick( Number( tab.dataset.index ) );
			}
		};
		this.onKey = ( event ) => {
			const tab = event.target.closest( '.rf-dt__tab' );

			if ( ! tab || tab.closest( '.rf-dt' ) !== root ) {
				return;
			}

			const vertical = 'accordion' === this.mode || root.classList.contains( 'is-side' );
			const keys = { ArrowRight: 1, ArrowLeft: -1, Home: 'first', End: 'last' };

			keys[ vertical ? 'ArrowDown' : 'ArrowRight' ] = 1;
			keys[ vertical ? 'ArrowUp' : 'ArrowLeft' ] = -1;

			const move = keys[ event.key ];

			if ( undefined === move ) {
				return;
			}

			event.preventDefault();

			const n = this.count();
			const at = Number( tab.dataset.index );
			let to = 'first' === move ? 0 : n - 1;

			if ( 'number' === typeof move ) {
				to = ( at + move + n ) % n;
			}

			this.tabs[ to ].focus();

			if ( 'accordion' !== this.mode ) {
				this.pick( to );
			}
		};
		this.onSelect = () => this.pick( Number( this.select.value ) );
		this.onScroll = () => this.edges();
		this.onHash = () => {
			const i = this.fromHash();

			if ( i > -1 ) {
				this.pick( i );
				this.goToHash();
			}
		};

		root.addEventListener( 'click', this.onClick );
		root.addEventListener( 'pointerover', this.onOver );
		root.addEventListener( 'keydown', this.onKey );

		if ( this.select ) {
			this.select.addEventListener( 'change', this.onSelect );
		}

		if ( this.track ) {
			this.track.addEventListener( 'scroll', this.onScroll, { passive: true } );
		}

		window.addEventListener( 'hashchange', this.onHash );

		this.bindSwipe();
		this.bindPause();

		if ( window.ResizeObserver ) {
			// Only a new width, or tabs of a new size, place the tabs and the indicator again. The content's height
			// changes on every frame of a tab change (smooth height): reacting to it stopped the indicator's motion
			// and snapped it to the end.
			// A tab's own width counts too: a title typed in the editor (changed in place) can widen one tab
			// without changing the row's size.
			const sizes = () => [ root.offsetWidth, this.track ? this.track.offsetWidth : 0, this.track ? this.track.offsetHeight : 0, ...( this.tabs || [] ).map( ( tab ) => tab.offsetWidth ) ].join();

			this.sizes = sizes();
			this.resized = new ResizeObserver( () => {
				const now = sizes();

				if ( now === this.sizes ) {
					return;
				}

				this.sizes = now;
				window.cancelAnimationFrame( this.resizeFrame );
				this.resizeFrame = window.requestAnimationFrame( () => this.refresh() );
			} );
			this.resized.observe( root );

			if ( this.track ) {
				this.resized.observe( this.track );
			}

			( this.tabs || [] ).forEach( ( tab ) => this.resized.observe( tab ) );
		}
	}

	/** The layout read again and the indicator put in place at once (a new size, a changed setting). */
	refresh() {
		if ( ! this.elements.root.isConnected ) {
			return;
		}

		this.applyMode();
		this.placeIndicator( false );
		this.edges();
	}

	/** The strip fades at an end with more tabs past it. */
	edges() {
		const t = this.track;

		if ( ! t ) {
			return;
		}

		const strip = 'strip' === this.mode || ( 'tabs' === this.mode && t.scrollWidth > t.clientWidth + 1 );

		t.classList.toggle( 'has-more-start', strip && t.scrollLeft > 2 );
		t.classList.toggle( 'has-more-end', strip && t.scrollLeft + t.clientWidth < t.scrollWidth - 2 );
	}

	hashName() {
		const name = window.location.hash.slice( 1 );

		try {
			return decodeURIComponent( name );
		} catch ( e ) {
			return name; // A stray % in an address.
		}
	}

	/** The tab the page's address asks for: by its own anchor, or because something named so is inside it. */
	fromHash() {
		const name = this.hashName();

		if ( ! name ) {
			return -1;
		}

		const own = this.opts.hash ? this.tabs.findIndex( ( tab ) => tab.dataset.anchor && tab.dataset.anchor.toLowerCase() === name.toLowerCase() ) : -1;

		if ( own > -1 ) {
			return own;
		}

		// A form inside a tab sends people back to #its-form: a closed tab would hide its answer.
		const inside = document.getElementById( name );

		return inside ? this.panels.findIndex( ( panel ) => panel !== inside && panel.contains( inside ) ) : -1;
	}

	/** Goes to what the address names inside the open tab, or to the tabs for a tab's own anchor. */
	goToHash( quiet = false ) {
		const inside = document.getElementById( this.hashName() );
		const target = inside && this.box.contains( inside ) && ! this.panels.includes( inside ) ? inside : null;

		if ( target || ! quiet ) {
			( target || this.box.closest( '.rf-dt' ) ).scrollIntoView( { behavior: quiet || this.reduced() ? 'auto' : 'smooth', block: 'start' } );
		}
	}

	// ------------------------------------------------------------------ opening a tab

	// A tab picked by the visitor: autoplay stops (unless it keeps going).
	pick( index ) {
		if ( ! this.opts.autoKeep ) {
			this.stopAutoplay();
		}

		this.open( index );

		if ( this.opts.autoKeep ) {
			this.autoplay();
		}
	}

	/**
	 * Opens a tab (-1: none, in the accordion).
	 *
	 * @param {number}  index      The tab.
	 * @param {Object}  how        Options.
	 * @param {boolean} how.quiet  No motion (the first draw).
	 * @param {boolean} how.replay Play the change into the open tab again (Edit Mode).
	 */
	open( index, how = {} ) {
		const n = this.count();

		if ( ! n ) {
			return;
		}

		let to = Math.max( -1, Math.min( n - 1, index ) );
		const from = this.active;

		if ( to === from && ! how.replay ) {
			if ( 'accordion' === this.mode && this.opts.accordionClose && ! how.quiet ) {
				to = -1;
			} else {
				return;
			}
		}

		this.finish();

		// Where the open panel is and how tall the content is, measured while it still shows.
		const leaving = from > -1 && from !== to ? this.panels[ from ] : null;
		const before = {
			h: this.box ? this.box.offsetHeight : 0,
			at: leaving ? { top: leaving.offsetTop, left: leaving.offsetLeft, width: leaving.offsetWidth } : null,
		};

		this.active = to;
		this.remember( to );

		this.tabs.forEach( ( tab, i ) => {
			const on = i === to;

			tab.classList.toggle( 'is-active', on );
			tab.setAttribute( 'aria-selected', on ? 'true' : 'false' );
			tab.setAttribute( 'aria-expanded', on ? 'true' : 'false' );
			tab.tabIndex = on || ( to < 0 && 0 === i ) ? 0 : -1;
		} );

		if ( this.select && to > -1 ) {
			this.select.value = String( to );
		}

		const prev = from > -1 && from !== to ? this.panels[ from ] : null;
		const next = to > -1 ? this.panels[ to ] : null;

		this.panels.forEach( ( panel ) => panel.classList.toggle( 'is-active', panel === next ) );

		const still = !! how.quiet;

		if ( 'accordion' === this.mode ) {
			if ( ! still ) {
				this.accordion( prev, next );
			}
		} else if ( ! still && next ) {
			this.change( prev, next, to >= from ? 1 : -1, before );
		}

		this.placeIndicator( ! how.quiet );

		if ( ! how.quiet ) {
			this.iconMotion( this.tabs[ to ] );
		}

		if ( this.isEdit && this.opts.autoplay ) {
			this.autoplay();
		}

		this.reveal( this.tabs[ to ] );
	}

	/** Every running motion jumps to its end, and the panels lose what it set. */
	finish() {
		this.motion.forEach( ( m ) => {
			try {
				m.pause();
			} catch ( e ) {}
		} );
		this.motion = [];
		this.run = ( this.run || 0 ) + 1;
		this.panels.forEach( ( p ) => this.clean( p ) );

		if ( this.box ) {
			this.clean( this.box );
			this.box.classList.remove( 'is-moving', 'is-3d', 'is-clipped' );
		}
	}

	clean( el ) {
		MOVED.forEach( ( prop ) => el.style.removeProperty( prop ) );
	}

	// Keeps the open tab in view in the strip (and in a row too wide for the screen).
	reveal( tab ) {
		const t = this.track;

		if ( ! tab || ! t || t.scrollWidth <= t.clientWidth + 1 ) {
			return;
		}

		t.scrollTo( { left: tab.offsetLeft - ( ( t.clientWidth - tab.offsetWidth ) / 2 ), behavior: this.reduced() ? 'auto' : 'smooth' } );
	}

	/**
	 * The content changes: the panel leaving is laid over the one coming (absolute, at its place) while both move;
	 * the height of the box goes from one to the other.
	 *
	 * @param {HTMLElement|null} prev   The panel leaving.
	 * @param {HTMLElement}      next   The panel coming.
	 * @param {number}           dir    1: to the right, -1: to the left.
	 * @param {Object}           before The box's height and the leaving panel's place, measured before the change.
	 */
	change( prev, next, dir, before ) {
		const o = this.opts;
		const box = this.box;
		const kind = this.reduced() ? 'fade' : o.transition;
		const duration = this.reduced() ? Math.min( 200, o.duration ) : o.duration;
		const h0 = before.h;

		if ( 'none' === kind ) {
			this.innerIn( next );
			return;
		}

		// The leaving panel stays shown, over the coming one, at its own place.
		if ( prev && before.at ) {
			prev.classList.add( 'is-active' );
			Object.assign( prev.style, { position: 'absolute', top: before.at.top + 'px', left: before.at.left + 'px', width: before.at.width + 'px', zIndex: '1', pointerEvents: 'none' } );
		}

		const at = this.circleFrom( this.tabs[ this.active ], next );
		const fx = EFFECTS[ kind ]( dir, at );
		const h1 = box.offsetHeight;

		box.classList.add( 'is-moving' );
		box.classList.toggle( 'is-3d', !! fx.depth );
		box.classList.toggle( 'is-clipped', !! fx.clip );

		if ( fx.enterOnTop ) {
			next.style.position = 'relative';
			next.style.zIndex = '2';
		}

		if ( fx.origin ) {
			if ( prev ) {
				prev.style.transformOrigin = fx.origin[ 0 ];
			}

			next.style.transformOrigin = fx.origin[ 1 ];
		}

		const half = fx.sequence ? duration / 2 : duration;

		if ( prev && fx.out ) {
			this.motion.push( animate( prev, { ...fx.out, duration: half, ease: fx.sequence ? 'inQuad' : o.ease } ) );
		}

		if ( fx.enter ) {
			if ( fx.sequence ) {
				utils.set( next, { opacity: 0 } );
			}

			this.motion.push( animate( next, { ...fx.enter, duration: half, delay: fx.sequence && prev ? half : 0, ease: o.ease } ) );
		}

		if ( o.height && Math.abs( h1 - h0 ) > 1 ) {
			box.style.overflow = 'clip';
			this.motion.push( animate( box, { height: [ h0, h1 ], duration: Math.max( 250, duration * 0.8 ), ease: o.heightEase } ) );
		}

		this.innerIn( next, fx.sequence && prev ? half : duration * 0.25 );

		// Done: the leaving panel hidden and every inline style gone.
		// Done when every motion has ended (not on a timer: a late frame would set a transform after the clean up):
		// the leaving panel hidden and every inline style gone. A newer change (finish()) makes this one stale.
		const run = this.run = ( this.run || 0 ) + 1;
		const ended = this.motion.map( ( m ) => new Promise( ( resolve ) => ( m && m.then ? m.then( resolve ) : resolve() ) ) );

		Promise.all( ended ).then( () => {
			if ( run !== this.run ) {
				return;
			}

			if ( prev ) {
				prev.classList.remove( 'is-active' );
				this.clean( prev );
			}

			this.clean( next );
			this.clean( box );
			box.classList.remove( 'is-moving', 'is-3d', 'is-clipped' );
			this.motion = [];
		} );
	}

	// Where the circle reveal starts: under the tab that was picked, over the coming panel.
	circleFrom( tab, panel ) {
		if ( ! tab || ! panel ) {
			return '50% 0%';
		}

		const t = tab.getBoundingClientRect();
		const p = panel.getBoundingClientRect();
		const x = p.width ? ( ( ( t.left + ( t.width / 2 ) ) - p.left ) / p.width ) * 100 : 50;
		const y = p.height ? ( ( ( t.top + ( t.height / 2 ) ) - p.top ) / p.height ) * 100 : 0;

		return `${ Math.round( x ) }% ${ Math.round( Math.max( -50, Math.min( 150, y ) ) ) }%`;
	}

	// The widgets in the coming panel, one after another (when chosen).
	innerIn( panel, start = 0 ) {
		const o = this.opts;

		if ( ! o.inner || this.reduced() || ! panel ) {
			return;
		}

		const widgets = Array.from( panel.querySelectorAll( '.refraction-widget, .refraction-loop-item' ) ).filter( ( w ) => w.closest( '.rf-dt__panel' ) === panel && ! w.parentElement.closest( '.refraction-widget' ) );

		if ( widgets.length ) {
			utils.set( widgets, { opacity: 0, y: 18 } );
			this.motion.push( animate( widgets, { opacity: [ 0, 1 ], y: [ 18, 0 ], duration: Math.max( 300, o.duration * 0.8 ), delay: stagger( o.innerGap, { start } ), ease: o.ease, onComplete: () => widgets.forEach( ( w ) => this.clean( w ) ) } ) );
		}
	}

	// The accordion: the closing panel folds up, the opening one unfolds under its title.
	accordion( prev, next ) {
		const d = this.reduced() ? 0 : Math.max( 250, this.opts.duration * 0.7 );

		if ( prev ) {
			prev.classList.add( 'is-active' );
			const h = prev.offsetHeight;

			prev.style.overflow = 'clip';
			this.motion.push( animate( prev, { height: [ h, 0 ], opacity: [ 1, 0 ], duration: d, ease: this.opts.heightEase, onComplete: () => {
				prev.classList.remove( 'is-active' );
				this.clean( prev );
			} } ) );
		}

		if ( next ) {
			const h = next.offsetHeight;

			next.style.overflow = 'clip';
			this.motion.push( animate( next, { height: [ 0, h ], opacity: [ 0, 1 ], duration: d, ease: this.opts.heightEase, onComplete: () => this.clean( next ) } ) );
			this.innerIn( next, d * 0.3 );
		}
	}

	// ------------------------------------------------------------------ the indicator

	// Where the indicator sits for a tab: its box in the track, by look.
	indicatorBox( tab ) {
		const o = this.opts;
		const side = this.elements.root.classList.contains( 'is-side' );
		const flip = this.elements.root.classList.contains( 'is-flip' );
		const right = side && flip;
		const box = { x: tab.offsetLeft, y: tab.offsetTop, w: tab.offsetWidth, h: tab.offsetHeight };
		const thick = parseFloat( getComputedStyle( this.indicator ).getPropertyValue( '--rf-dt-ind-h' ) ) || ( 'dot' === o.indicator ? 6 : 3 );

		if ( 'pill' === o.indicator || 'box' === o.indicator ) {
			return box;
		}

		if ( 'dot' === o.indicator ) {
			return { x: box.x + ( box.w / 2 ) - ( thick / 2 ), y: box.y + box.h - thick - 4, w: thick, h: thick };
		}

		if ( side ) {
			// A line on the content's side of a tab column.
			return { x: right ? box.x : box.x + box.w - thick, y: box.y, w: thick, h: box.h };
		}

		let w = box.w;

		if ( o.indWidth ) {
			w = '%' === o.indWidth.unit ? box.w * o.indWidth.size / 100 : Math.min( box.w, o.indWidth.size );
		}

		return { x: box.x + ( ( box.w - w ) / 2 ), y: ( 'line-top' === o.indicator ) !== flip ? box.y : box.y + box.h - thick, w, h: thick };
	}

	/**
	 * Moves the indicator to the open tab.
	 *
	 * @param {boolean} moving Played (false: put there at once).
	 */
	placeIndicator( moving ) {
		const ind = this.indicator;
		const tab = this.tabs[ this.active ];
		const o = this.opts;

		if ( ! ind || 'none' === o.indicator ) {
			return;
		}

		if ( this.indMotion ) {
			this.indMotion.pause();
		}

		if ( ! tab || ( 'tabs' !== this.mode && 'strip' !== this.mode ) ) {
			ind.classList.remove( 'is-on' );
			ind.style.removeProperty( 'opacity' );
			return;
		}

		const to = this.indicatorBox( tab );
		// Where it is now: at the tab it was on, or part way when a tab is picked while it still moves.
		const old = ind.classList.contains( 'is-on' ) ? this.indicatorNow() : null;

		ind.classList.add( 'is-on' );

		if ( ! moving || ! old || 'jump' === o.indMotion || this.reduced() ) {
			utils.set( ind, { x: to.x, y: to.y, width: to.w, height: to.h } );

			// A fade stopped part way must not leave it half shown (the entrance keeps it hidden until it plays).
			if ( ! this.introArmed ) {
				ind.style.removeProperty( 'opacity' );
			}

			return;
		}

		const d = o.indDuration;

		if ( 'fade' === o.indMotion ) {
			this.indMotion = createTimeline()
				.add( ind, { opacity: [ Number( getComputedStyle( ind ).opacity ), 0 ], duration: d / 2, ease: 'outQuad' } )
				.add( ind, { x: to.x, y: to.y, width: to.w, height: to.h, duration: 0 } )
				.add( ind, { opacity: 1, duration: d / 2, ease: 'inQuad' } );
			return;
		}

		if ( 'stretch' === o.indMotion ) {
			// The leading edge runs ahead to the new tab, then the trailing edge catches up.
			const across = Math.abs( to.x - old.x ) >= Math.abs( to.y - old.y );
			const [ pos, size, a, b ] = across ? [ 'x', 'width', old.x, to.x ] : [ 'y', 'height', old.y, to.y ];
			const oldSize = across ? old.w : old.h;
			const newSize = across ? to.w : to.h;
			const forward = b >= a;
			const reach = forward ? { [ size ]: ( b + newSize ) - a } : { [ pos ]: b, [ size ]: ( a + oldSize ) - b };

			this.indMotion = createTimeline()
				.add( ind, { ...reach, [ across ? 'y' : 'x' ]: across ? to.y : to.x, [ across ? 'height' : 'width' ]: across ? to.h : to.w, duration: d * 0.45, ease: 'inQuad' } )
				.add( ind, { [ pos ]: b, [ size ]: newSize, duration: d * 0.55, ease: 'outBack(1.4)' } );
			return;
		}

		// Spring: a real spring that goes past and settles over about the chosen time (an elastic curve got there in a
		// few frames and only wobbled, which looked like a jump).
		this.indMotion = animate( ind, { x: to.x, y: to.y, width: to.w, height: to.h, duration: d, ease: 'spring' === o.indMotion ? spring( { bounce: 0.45, duration: d } ) : 'outQuart' } );
	}

	/**
	 * The indicator's box as drawn now (its translate and size).
	 *
	 * @return {Object} x, y, w, h.
	 */
	indicatorNow() {
		const ind = this.indicator;
		const m = new DOMMatrix( getComputedStyle( ind ).transform );

		return { x: m.m41, y: m.m42, w: ind.offsetWidth, h: ind.offsetHeight };
	}

	// The open tab's icon (or picture) moves once.
	iconMotion( tab ) {
		const icon = tab && tab.querySelector( '.rf-dt__icon' );
		const kind = this.opts.iconMotion;

		if ( ! icon || ! kind || this.reduced() ) {
			return;
		}

		const moves = {
			pop: { scale: [ 1, 1.35, 1 ], duration: 450, ease: 'outQuad' },
			bounce: { y: [ 0, -9, 0, -4, 0 ], duration: 650, ease: 'outQuad' },
			spin: { rotate: [ 0, 360 ], duration: 650, ease: 'inOutCubic' },
			wiggle: { rotate: [ 0, -14, 12, -8, 5, 0 ], duration: 600, ease: 'inOutSine' },
		};

		animate( icon, { ...moves[ kind ], onComplete: () => this.clean( icon ) } );
	}

	// ------------------------------------------------------------------ autoplay

	/**
	 * Autoplay: the open tab's timer (a line or a fill) grows by clipping, so its round corners stay round, then the
	 * next tab opens. In Edit Mode the timer shows still, part way, so its look can be set; no tab changes by itself.
	 */
	autoplay() {
		const o = this.opts;
		const root = this.elements.root;

		this.stopAutoplay( true );
		root.classList.toggle( 'rf-dt--timer-fill', 'fill' === o.timer );
		root.classList.toggle( 'rf-dt--timer-none', 'none' === o.timer );

		if ( ! o.autoplay || this.count() < 2 || 'accordion' === this.mode ) {
			return;
		}

		const tab = this.tabs[ Math.max( 0, this.active ) ];
		const timer = tab && tab.querySelector( '.rf-dt__timer' );

		if ( ! timer ) {
			return;
		}

		if ( this.isEdit ) {
			timer.style.clipPath = 'inset(0% 40% 0% 0%)';
			return;
		}

		if ( this.reduced() ) {
			return;
		}

		this.autoMotion = animate( timer, {
			clipPath: [ 'inset(0% 100% 0% 0%)', 'inset(0% 0% 0% 0%)' ],
			duration: o.autoTime,
			ease: 'linear',
			onComplete: () => {
				timer.style.removeProperty( 'clip-path' );
				this.open( ( this.active + 1 ) % this.count() );
				this.autoplay();
			},
		} );

		if ( this.held ) {
			this.autoMotion.pause();
		}
	}

	stopAutoplay( keepOn ) {
		if ( this.autoMotion ) {
			this.autoMotion.pause();
			this.autoMotion = null;
		}

		this.tabs.forEach( ( tab ) => {
			const timer = tab.querySelector( '.rf-dt__timer' );

			if ( timer ) {
				timer.style.removeProperty( 'clip-path' );
			}
		} );

		// Edit Mode never turns it off: a click on a tab there is not a visitor's choice.
		if ( ! keepOn && ! this.isEdit ) {
			this.opts.autoplay = this.opts.autoKeep && this.opts.autoplay;
		}
	}

	/** Pointing at or touching the tabs, the page hidden or the tabs off screen: the timer waits. */
	bindPause() {
		const root = this.elements.root;
		const hold = () => {
			this.held = true;

			if ( this.autoMotion ) {
				this.autoMotion.pause();
			}
		};
		const go = () => {
			this.held = this.hidden || this.away;

			if ( this.autoMotion && ! this.held ) {
				this.autoMotion.resume();
			}
		};

		this.onEnter = hold;
		this.onLeave = () => {
			this.held = false;
			go();
		};
		this.onVisibility = () => {
			this.hidden = document.hidden;

			if ( this.hidden ) {
				hold();
			} else {
				go();
			}
		};

		root.addEventListener( 'pointerenter', this.onEnter );
		root.addEventListener( 'pointerleave', this.onLeave );
		root.addEventListener( 'focusin', this.onEnter );
		root.addEventListener( 'focusout', this.onLeave );
		document.addEventListener( 'visibilitychange', this.onVisibility );

		if ( window.IntersectionObserver ) {
			this.seen = new IntersectionObserver( ( entries ) => {
				entries.forEach( ( entry ) => {
					this.away = ! entry.isIntersecting;

					if ( this.away ) {
						hold();
					} else {
						go();
					}

					this.onSeen( entry.isIntersecting );
				} );
			}, { threshold: 0.15 } );
			this.seen.observe( this.track || root );
		}
	}

	// ------------------------------------------------------------------ swipe

	/** A sideways swipe on the content opens the next or the previous tab (touch screens, tabs or strip). */
	bindSwipe() {
		const box = this.box;

		if ( ! box ) {
			return;
		}

		let start = null;

		this.onDown = ( event ) => {
			if ( ! this.opts.swipe || 'mouse' === event.pointerType || ( 'tabs' !== this.mode && 'strip' !== this.mode ) || this.count() < 2 ) {
				start = null;
				return;
			}

			start = { x: event.clientX, y: event.clientY, panel: this.panels[ this.active ] };
		};
		this.onMove = ( event ) => {
			if ( ! start || ! start.panel ) {
				return;
			}

			const dx = event.clientX - start.x;

			if ( Math.abs( dx ) > Math.abs( event.clientY - start.y ) && ! this.reduced() ) {
				utils.set( start.panel, { x: dx * 0.25 } );
			}
		};
		this.onUp = ( event ) => {
			if ( ! start ) {
				return;
			}

			const dx = event.clientX - start.x;
			const dy = event.clientY - start.y;
			const panel = start.panel;

			start = null;

			if ( Math.abs( dx ) > 50 && Math.abs( dx ) > Math.abs( dy ) * 1.3 ) {
				const n = this.count();

				if ( panel ) {
					this.clean( panel );
				}

				this.pick( ( this.active + ( dx < 0 ? 1 : -1 ) + n ) % n );
			} else if ( panel ) {
				animate( panel, { x: 0, duration: 250, ease: 'outQuad', onComplete: () => this.clean( panel ) } );
			}
		};

		box.addEventListener( 'pointerdown', this.onDown, { passive: true } );
		box.addEventListener( 'pointermove', this.onMove, { passive: true } );
		box.addEventListener( 'pointerup', this.onUp );
		box.addEventListener( 'pointercancel', this.onUp );
	}

	// ------------------------------------------------------------------ the tabs coming in

	intro( force ) {
		const o = this.opts;

		if ( ! o.intro || this.reduced() || ( this.isEdit && ! force ) || ! this.tabs.length ) {
			return;
		}

		// Settings > Performance > Animations On The First Screen: on screen at load, the tabs show at once.
		if ( ! force && ! this.isEdit && document.body.classList.contains( 'rf-first-screen' ) ) {
			const r = this.elements.root.getBoundingClientRect();

			if ( r.top < window.innerHeight && r.bottom > 0 ) {
				return;
			}
		}

		this.introArmed = true;
		utils.set( this.tabs, { opacity: 0 } );

		if ( this.indicator ) {
			utils.set( this.indicator, { opacity: 0 } );
		}

		if ( force ) {
			window.setTimeout( () => this.introPlay(), 200 );
		}
	}

	onSeen( inView ) {
		if ( inView && this.introArmed ) {
			this.introPlay();
		} else if ( ! inView && this.introDone && this.opts.introRepeat && ! this.isEdit ) {
			this.introDone = false;
			this.intro();
		}
	}

	introPlay() {
		const o = this.opts;
		const from = {
			rise: { y: [ 26, 0 ] },
			slide: { x: [ -34, 0 ] },
			pop: { scale: [ 0.6, 1 ] },
			drop: { y: [ -30, 0 ] },
			flip: { rotateX: [ 90, 0 ] },
		}[ o.intro ];
		const ease = { pop: 'outBack(2)', drop: 'outBounce' }[ o.intro ] || 'outCubic';

		this.introArmed = false;
		this.introDone = true;

		if ( 'flip' === o.intro && this.track ) {
			this.track.style.perspective = '800px';
		}

		animate( this.tabs, {
			...from,
			opacity: [ 0, 1 ],
			duration: o.introDuration,
			delay: stagger( o.introGap ),
			ease,
			onComplete: () => {
				this.tabs.forEach( ( tab ) => this.clean( tab ) );

				if ( this.track ) {
					this.track.style.removeProperty( 'perspective' );
				}
			},
		} );

		if ( this.indicator ) {
			animate( this.indicator, { opacity: [ 0, 1 ], duration: 350, delay: ( o.introGap * Math.max( 0, this.tabs.length - 1 ) ) + ( o.introDuration * 0.6 ), ease: 'outQuad' } );
		}
	}

	// ------------------------------------------------------------------ editor

	/**
	 * Edit Mode: a motion setting plays as soon as it is chosen; the layout, sizes and look are read again on any
	 * change; containers added, moved or removed are picked up.
	 */
	watchEditor() {
		try {
			const ed = ( window.parent && window.parent.refraction ) || window.refraction;

			this.settingsModel = ed.getContainer( this.getID() ).settings;
			this.onSettings = ( model ) => {
				const changed = Object.keys( model.changed || {} );

				window.setTimeout( () => {
					if ( ! this.elements.root.isConnected ) {
						return;
					}

					this.opts = this.options();
					this.refresh();

					const has = ( prefix ) => changed.some( ( key ) => 0 === key.indexOf( prefix ) );

					// The still timer (on or off, a line or a fill).
					if ( has( 'autoplay' ) ) {
						this.autoplay();
					}

					if ( has( 'transition' ) || has( 'smooth_height' ) ) {
						this.open( this.active < 0 ? 0 : this.active, { replay: true } );
					} else if ( has( 'indicator' ) && this.tabs.length > 1 ) {
						// The indicator comes from the next tab, to show how it moves.
						const other = this.active > 0 ? 0 : 1;
						const keep = this.active;

						this.active = other;
						this.placeIndicator( false );
						this.active = keep;
						this.placeIndicator( true );
					} else if ( has( 'tab_icon_motion' ) ) {
						this.iconMotion( this.tabs[ this.active ] );
					} else if ( has( 'intro' ) ) {
						this.intro( true );
					}
				}, 60 );
			};
			this.settingsModel.on( 'change', this.onSettings );
		} catch ( e ) {}

		if ( window.MutationObserver && this.box ) {
			this.mutations = new MutationObserver( () => {
				window.clearTimeout( this.rebuildTimer );
				this.rebuildTimer = window.setTimeout( () => {
					const keep = this.active;

					this.collect();
					this.applyMode();
					this.active = -1;
					this.open( Math.min( Math.max( 0, keep ), this.count() - 1 ), { quiet: true } );
				}, 60 );
			} );
			this.mutations.observe( this.box, { childList: true } );
		}
	}

	/**
	 * In the editor, the tab opened in the preview is kept as the editor's open item (quietly), so a setting that draws
	 * the widget again (a new subtitle, an icon, a style) opens the same tab, not the first one.
	 *
	 * @param {number} index The open tab (-1: none, in the accordion).
	 */
	remember( index ) {
		if ( ! this.isEdit || ! this.started || index < 0 || 'manual' !== this.elements.root?.dataset.source ) {
			return;
		}

		const editSettings = refractionFrontend.config.elements.editSettings?.[ this.getModelCID() ];

		if ( editSettings && editSettings.get( 'activeItemIndex' ) !== index + 1 ) {
			editSettings.set( 'activeItemIndex', index + 1, { silent: true } );
		}
	}

	onEditSettingsChange( propertyName ) {
		if ( 'activeItemIndex' === propertyName && this.elements.root && 'manual' === this.elements.root.dataset.source ) {
			const index = ( this.getEditSettings( 'activeItemIndex' ) || 1 ) - 1;

			// The editor shows the tab a selected widget is in. Asking for the open tab is not a second tap on its
			// title: in the accordion that closed it ("tap the open title to close it"), so the widget just picked to
			// edit disappeared with its tab.
			if ( index !== this.active ) {
				this.open( index );
			}
		}
	}

	onDestroy() {
		// Never started (the editor's empty frame for posts, before its HTML came).
		if ( ! this.opts ) {
			super.onDestroy();
			return;
		}

		this.finish();
		this.stopAutoplay( true );
		window.clearTimeout( this.rebuildTimer );

		const root = this.elements.root;

		if ( root && this.onClick ) {
			root.removeEventListener( 'click', this.onClick );
			root.removeEventListener( 'pointerover', this.onOver );
			root.removeEventListener( 'keydown', this.onKey );
			root.removeEventListener( 'pointerenter', this.onEnter );
			root.removeEventListener( 'pointerleave', this.onLeave );
			root.removeEventListener( 'focusin', this.onEnter );
			root.removeEventListener( 'focusout', this.onLeave );
			document.removeEventListener( 'visibilitychange', this.onVisibility );
			window.removeEventListener( 'hashchange', this.onHash );

			if ( this.select ) {
				this.select.removeEventListener( 'change', this.onSelect );
			}

			if ( this.track ) {
				this.track.removeEventListener( 'scroll', this.onScroll );
			}

			if ( this.box && this.onDown ) {
				this.box.removeEventListener( 'pointerdown', this.onDown );
				this.box.removeEventListener( 'pointermove', this.onMove );
				this.box.removeEventListener( 'pointerup', this.onUp );
				this.box.removeEventListener( 'pointercancel', this.onUp );
			}
		}

		[ this.resized, this.seen, this.mutations ].forEach( ( observer ) => observer && observer.disconnect() );

		if ( this.settingsModel && this.onSettings ) {
			this.settingsModel.off( 'change', this.onSettings );
		}

		super.onDestroy();
	}
}

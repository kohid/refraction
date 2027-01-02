import Base from 'refraction-frontend/handlers/base';
// The shared animejs (window.refractionVendors.anime, the `refraction-anime` script the widget depends on).
import { animate } from 'animejs';
import { letStick, widen } from 'refraction/modules/motion-effects/assets/js/full-width';
import { MOVES, fitting, place, whereOf } from '../poses';

/** What was shown in Edit Mode, by widget, so that a redraw knows what changed. */
const remembered = {};
const clamp = ( v, min = 0, max = 1 ) => Math.min( max, Math.max( min, v ) );
/** The smallest height of the words that counts as something in the middle. */
const WORDS = 8;
/** The settings that change how the pictures move: a change plays the movement once in Edit Mode. */
const MOVING = /^(move|turn|direction|diagonal|ring|leave|text_show|tilt)(_|$)/;

/**
 * Scroll Gallery: the gallery is held on the screen while the page scrolls past it, and every picture goes to the place
 * poses.js gives it. With less motion, and on the screens chosen, it is a plain grid under the text (.is-still).
 *
 * Scroll Container (.rf-sg--boxes) is the same with a container in place of each picture. What is in them must be read:
 * every one gets a moment whole on the screen, drawn a little smaller when that is enough. Where they are too big for
 * that they move all the same, as big as they are: the movement chosen is never changed for another one.
 *
 * In Edit Mode nothing follows the scroll: it shows the place set in "Show it here at" (empty: the place that shows the
 * most), and plays the movement when one of its settings changes or Play is pressed.
 */
export default class ScrollGallery extends Base {
	getDefaultSettings() {
		return { selectors: { root: '.rf-sg' } };
	}

	getDefaultElements() {
		return { root: this.$element[ 0 ].querySelector( this.getSettings( 'selectors.root' ) ) };
	}

	onInit() {
		super.onInit();
		this.root = this.elements.root;

		if ( ! this.root ) {
			return;
		}

		this.stage = this.root.querySelector( '.rf-sg__stage' );
		this.layer = this.root.querySelector( '.rf-sg__items' );
		this.boxes = this.root.classList.contains( 'rf-sg--boxes' );
		// Scroll Container's words are one of its rows, and it can do without.
		this.center = Array.from( ( this.boxes ? this.layer : this.stage ).children ).find( ( el ) => el.classList.contains( 'rf-sg__center' ) );
		this.pictures = Array.from( this.layer.children ).filter( ( el ) => el !== this.center );
		this.quiet = window.matchMedia( '(prefers-reduced-motion: reduce)' );
		this.stops = [];

		this.fit();
		this.listen();
		this.videos();

		if ( this.isEdit ) {
			this.edit();
		}
	}

	onDestroy() {
		this.playing?.pause();
		window.cancelAnimationFrame( this.frame );
		window.clearTimeout( this.timer );
		( this.stops || [] ).forEach( ( stop ) => stop() );
		super.onDestroy();
	}

	// ------------------------------------------------------------------ small answers

	hear( target, name, run, options ) {
		target.addEventListener( name, run, options );
		this.stops.push( () => target.removeEventListener( name, run, options ) );
	}

	// A setting for the screen size shown; for a slider its number. An empty slider of a smaller screen takes the next
	// bigger one's (getCurrentDeviceSetting stops at it: an empty slider is an object too).
	value( name, otherwise ) {
		const settings = this.getElementSettings();
		const part = settings[ name ] && 'object' === typeof settings[ name ] ? 'size' : '';
		const value = refractionFrontend.utils.controls.getResponsiveControlValue( settings, name, part );

		return '' === value || null === value || undefined === value ? otherwise : value;
	}

	number( name, otherwise ) {
		const value = Number( this.value( name, otherwise ) );

		return Number.isFinite( value ) ? value : otherwise;
	}

	move() {
		const move = this.getElementSettings( 'move' );

		return MOVES[ move ] ? move : 'gather';
	}

	// A site can have more screen sizes than these three (phone_lg, mobile_extra, laptop...).
	kind() {
		const [ , kind ] = refractionFrontend.getCurrentDeviceMode().match( /^(mobile|phone|tablet)/ ) || [];

		return 'phone' === kind ? 'mobile' : kind || 'desktop';
	}

	still() {
		const on = [].concat( this.getElementSettings( 'still_on' ) || [] );

		// A text taller than the screen could not be read while the gallery is held. In Scroll Container it is theirs to decide.
		return ( ! this.isEdit && this.quiet.matches ) || ( ! this.boxes && ( this.center?.offsetHeight || 0 ) > window.innerHeight ) || on.includes( this.kind() ) || !! this.root.closest( '.rf-hp-on' );
	}

	// ------------------------------------------------------------------ sizes

	/** Measures everything again, then draws. */
	fit() {
		const { root } = this;

		// Redrawn in the editor while this was waiting: the new one has its own.
		if ( ! root.isConnected ) {
			return;
		}

		const wasStill = root.classList.contains( 'is-still' );
		const show = this.number( 'show', 0 );

		this.pictures.forEach( ( el, i ) => {
			el.classList.toggle( 'is-out', show > 0 && i >= show );
			el.classList.toggle( 'is-big', 0 === i );
		} );
		this.shown = this.pictures.filter( ( el ) => ! el.classList.contains( 'is-out' ) );

		this.open = 'visible' === this.value( 'overflow' );
		root.classList.toggle( 'is-open', this.open );
		this.stand( this.still() );
		this.wide();

		if ( this.isStill ) {
			if ( ! wasStill || ! root.classList.contains( 'is-ready' ) || this.boxes ) {
				this.pictures.forEach( ( el ) => {
					el.removeAttribute( 'style' );
					el.classList.remove( 'is-sized' );
				} );
				this.say( 1, 0 );
			}
			root.classList.add( 'is-ready' );
			return;
		}

		if ( ! this.isEdit ) {
			letStick( root );
		}

		this.measure();

		const { H } = this.options;
		const length = Math.max( 1, this.number( 'length', 200 ) );
		const hold = Math.max( 0, this.number( 'hold', 30 ) );

		this.lead = H * MOVES[ this.move() ].lead;
		// Done a moment before the last pixel: a page scrolls in whole pixels.
		this.span = Math.max( 1, ( ( root.offsetHeight - H ) * length / ( length + hold ) ) - 3 );
		this.draw( this.isEdit ? this.at ?? this.rest() : this.target() );
		root.classList.add( 'is-ready' );
	}

	// How wide the root is: as set, the screen, or the screen with the width set between two paddings (Overflow Visible).
	wide() {
		const { root } = this;
		const full = 'yes' === this.getElementSettings( 'full_width' );

		[ '-x', '-vw', '-before', '-after' ].forEach( ( name ) => root.style.removeProperty( `--rf-sg${ name }` ) );

		if ( full || ( this.open && ! this.isStill ) ) {
			const own = root.offsetWidth;

			widen( root, '--rf-sg' );

			if ( ! full ) {
				const before = -parseFloat( root.style.getPropertyValue( '--rf-sg-x' ) );

				root.style.setProperty( '--rf-sg-before', `${ Math.max( 0, before ) }px` );
				root.style.setProperty( '--rf-sg-after', `${ Math.max( 0, parseFloat( root.style.getPropertyValue( '--rf-sg-vw' ) ) - own - before ) }px` );
			}
		}
	}

	/**
	 * In the plain grid, or moving.
	 *
	 * @param {boolean} still
	 */
	stand( still ) {
		const { root } = this;
		const move = this.move();

		this.isStill = still;
		root.classList.toggle( 'is-still', still );
		root.classList.toggle( 'is-live', ! still );
		Object.keys( MOVES ).forEach( ( name ) => root.classList.toggle( `rf-sg--${ name }`, name === move ) );
		root.dataset.place = this.value( 'text_place', '' ) || { diagonal: 'bottom-left', trio: 'top' }[ move ] || 'center';
	}

	/** The sizes the sums work with. */
	measure() {
		const move = this.move();

		// The size set, not the one drawn.
		this.pictures.forEach( ( el ) => {
			el.classList.remove( 'is-sized' );
			el.style.width = '';
			el.style.height = '';
		} );
		this.sizes = this.shown.map( ( el ) => [ el.offsetWidth, el.offsetHeight ] );

		const W = this.stage.clientWidth;
		const H = this.stage.clientHeight;
		const text = ( this.center?.offsetHeight || 0 ) > WORDS ? this.textBox( W, H ) : { w: 0, h: 0, x: 0, y: 0 };
		const turn = this.value( 'turn' );

		this.options = {
			n: this.shown.length,
			W,
			H,
			w: Math.max( 1, ...this.sizes.map( ( size ) => size[ 0 ] ) ),
			h: Math.max( 1, ...this.sizes.map( ( size ) => size[ 1 ] ) ),
			gap: this.number( 'gap', 24 ),
			ring: Math.max( 0.2, this.number( 'ring', 80 ) / 100 ),
			turn: undefined === turn ? undefined : Number( turn ),
			dir: ( 'diagonal' === move ? 'up' === this.getElementSettings( 'diagonal' ) : 'left' === this.getElementSettings( 'direction' ) ) ? -1 : 1,
			leave: 'stay' !== this.getElementSettings( 'leave' ),
			all: this.boxes,
			box: Math.abs( text.y ) < 1 ? { ...text, y: 0 } : text,
		};

		// The room a tilted one takes.
		const lean = this.boxes && 'grid' !== move ? Math.abs( this.number( 'tilt', 0 ) ) * Math.PI / 180 : 0;

		if ( lean ) {
			const { w, h } = this.options;

			this.options.w = ( w * Math.cos( lean ) ) + ( h * Math.sin( lean ) );
			this.options.h = ( h * Math.cos( lean ) ) + ( w * Math.sin( lean ) );
		}

		// Too big for a moment whole on the screen: as they are.
		this.scale = this.shown.length ? fitting( move, this.options ) : 1;

		if ( ! this.scale ) {
			// Too long: each by its own height, and the places are those of a usual one.
			const widest = Math.max( 1, ...this.sizes.map( ( size ) => size[ 0 ] ) );
			const usual = Math.max( 1, this.sizes.map( ( size ) => size[ 1 ] ).sort( ( a, b ) => a - b )[ Math.floor( ( this.sizes.length - 1 ) / 2 ) ] );
			const high = ( w, h ) => ( h * Math.cos( lean ) ) + ( w * Math.sin( lean ) );

			this.scale = 1;
			this.options.own = this.sizes.map( ( [ w, h ] ) => high( w, h ) );
			this.options.w = ( widest * Math.cos( lean ) ) + ( usual * Math.sin( lean ) );

			if ( [ 'gather', 'orbit' ].includes( move ) ) {
				this.options.h = high( widest, usual );
			}
		}

		this.options.w *= this.scale;
		this.options.h *= this.scale;
		// The one that fills the screen: the screen, or what is in it when that is taller.
		this.options.full = this.boxes && 'grid' === move ? Math.max( H, this.fullHeight( W ) ) : H;
	}

	// How tall the container that fills the screen needs to be there.
	fullHeight( W ) {
		const [ big ] = this.shown;
		const { style } = big || {};

		if ( ! big ) {
			return 0;
		}

		big.classList.add( 'is-sized' );
		style.width = `${ W }px`;

		const height = big.offsetHeight;

		big.classList.remove( 'is-sized' );
		style.width = '';

		return height;
	}

	// The text's size, and its middle from the middle of the screen.
	textBox( W, H ) {
		const box = this.center.getBoundingClientRect();
		const stage = this.stage.getBoundingClientRect();

		return { w: box.width, h: box.height, x: box.left + ( box.width / 2 ) - stage.left - ( W / 2 ), y: box.top + ( box.height / 2 ) - stage.top - ( H / 2 ) };
	}

	// ------------------------------------------------------------------ drawing

	/** Between which two places of the page the pictures move. */
	range() {
		// Its place in the page, also while a Scrolling Effect moves the container it is in.
		const moved = this.root.closest( '[data-rf-door-top]' );
		const at = this.root.getBoundingClientRect().top;
		const top = moved ? Number( moved.dataset.rfDoorTop ) + at - moved.getBoundingClientRect().top : at + window.scrollY;

		return [ Math.max( 0, top - this.lead ), top + this.span ];
	}

	target() {
		const [ from, to ] = this.range();

		return clamp( ( window.scrollY - from ) / Math.max( 1, to - from ) );
	}

	/**
	 * How much the text shows.
	 *
	 * @param {number} p
	 */
	text( p ) {
		const show = this.getElementSettings( 'text_show' ) || MOVES[ this.move() ].text;

		// Somebody is working on it: it is always there to be picked, unless a place was asked for.
		if ( 'always' === show || ( this.isEdit && ! this.playing && ! this.asked() ) ) {
			// Not over the container that was picked.
			return this.boxes && 'always' !== show && this.picked >= 0 ? 0 : 1;
		}

		return 'end' === show ? clamp( ( p - 0.72 ) / 0.22 ) : 1 - clamp( p / 0.35 );
	}

	say( text, grown ) {
		this.root.style.setProperty( '--rf-sg-text', text.toFixed( 3 ) );
		this.root.style.setProperty( '--rf-sg-grown', grown.toFixed( 3 ) );
		this.center?.classList.toggle( 'is-away', text < 0.05 );
	}

	draw( p ) {
		this.p = p;

		if ( this.isStill || ! this.options.n ) {
			return;
		}

		const tilt = this.number( 'tilt', 0 );
		let grown = 0;

		place( this.move(), { ...this.options, p } ).forEach( ( at, i ) => {
			const { style } = this.shown[ i ];
			const [ w, h ] = this.sizes[ i ];
			const turned = tilt * ( i % 2 ? 1 : -1 ) * ( 1 - ( at.e || 0 ) );

			if ( undefined !== at.e ) {
				grown = at.e;
				this.shown[ i ].classList.add( 'is-sized' );
				style.width = `${ w + ( ( this.options.W - w ) * at.e ) }px`;
				style.height = `${ h + ( ( this.options.full - h ) * at.e ) }px`;
			} else if ( this.open && grown ) {
				// Flown out of the grid, and nothing cuts it there: it fades, and does not make the page longer.
				at.o *= 1 - clamp( ( grown - 0.7 ) / 0.25 );
			}

			const [ x, y ] = at.o < 0.01 ? [ 0, 0 ] : [ at.x, at.y ];

			style.transform = `translate(-50%, -50%) translate3d(${ x.toFixed( 1 ) }px, ${ y.toFixed( 1 ) }px, 0) rotate(${ turned.toFixed( 2 ) }deg) scale(${ ( at.s * this.scale ).toFixed( 4 ) })`;
			style.opacity = at.o.toFixed( 3 );
			style.visibility = at.o < 0.01 ? 'hidden' : '';
			style.setProperty( '--rf-sg-inner', ( at.inner || 1 ).toFixed( 4 ) );
		} );

		this.say( this.text( p ), grown );
	}

	/** Goes to where the scroll is, softly when asked. */
	follow() {
		if ( this.frame || this.isStill ) {
			return;
		}

		let last = 0;
		const step = ( time ) => {
			const goal = this.target();
			const away = goal - this.p;
			const soft = 'yes' === this.getElementSettings( 'soft' ) && Math.abs( away ) > 0.0008;

			this.frame = 0;
			this.draw( soft ? this.p + ( away * ( 1 - Math.exp( -( last ? Math.min( 200, time - last ) : 16 ) / 90 ) ) ) : goal );
			last = time;

			if ( soft ) {
				this.frame = window.requestAnimationFrame( step );
			}
		};

		this.frame = window.requestAnimationFrame( step );
	}

	listen() {
		const again = () => {
			window.clearTimeout( this.timer );
			this.timer = window.setTimeout( () => this.fit(), 60 );
		};

		this.again = again;
		this.hear( window, 'resize', again );
		this.hear( window, 'load', again );
		this.hear( this.quiet, 'change', again );
		this.hear( document, 'refraction:doors:measured', again );

		// Words that change, a font that arrives, a tab that opens.
		const sizes = new ResizeObserver( again );

		[ this.center, this.stage, this.root.parentElement ].filter( Boolean ).forEach( ( el ) => sizes.observe( el ) );
		this.stops.push( () => sizes.disconnect() );

		if ( this.boxes ) {
			// What is in them grows too. Not when it is the grid that makes the first one bigger.
			const inside = new ResizeObserver( ( entries ) => ( 'grid' !== this.move() || this.isStill || entries.some( ( { target } ) => target !== this.pictures[ 0 ] ) ) && again() );

			this.pictures.forEach( ( el ) => inside.observe( el ) );
			this.stops.push( () => inside.disconnect() );
		}

		if ( this.isEdit ) {
			return;
		}

		this.hear( window, 'scroll', () => this.follow(), { passive: true, capture: true } );
		this.hear( this.root, 'focusin', ( event ) => this.reach( event.target ) );
	}

	/**
	 * A link reached with the keyboard while it is off the screen: the page goes to where it shows.
	 *
	 * @param {Element} link
	 */
	reach( link ) {
		if ( this.isStill || ! link.matches( ':focus-visible' ) ) {
			return;
		}

		const i = this.shown.indexOf( link.closest( '.rf-sg__item' ) );
		const show = this.getElementSettings( 'text_show' ) || MOVES[ this.move() ].text;
		const at = i < 0 ? { end: 1, start: 0 }[ show ] : whereOf( this.move(), i, this.options );

		if ( undefined === at ) {
			return;
		}

		window.requestAnimationFrame( () => {
			const [ from, to ] = this.range();

			window.scrollTo( { top: from + ( ( to - from ) * at ), behavior: 'instant' } );
		} );
	}

	/** Videos play while the gallery is on the screen, never with less motion. */
	videos() {
		const videos = Array.from( this.layer.querySelectorAll( 'video' ) );

		if ( ! videos.length || this.quiet.matches ) {
			return;
		}

		const seen = new IntersectionObserver( ( [ entry ] ) => videos.forEach( ( video ) => {
			if ( entry.isIntersecting ) {
				video.play()?.catch( () => {} );
			} else {
				video.pause();
			}
		} ) );

		seen.observe( this.stage );
		this.stops.push( () => seen.disconnect() );
	}

	// ------------------------------------------------------------------ Edit Mode

	/** The place asked for in "Show it here at", if any. */
	asked() {
		const size = this.getElementSettings( 'preview' )?.size;

		return '' !== size && null !== size && undefined !== size;
	}

	rest() {
		return this.asked() ? clamp( Number( this.getElementSettings( 'preview' ).size ) / 100 ) : MOVES[ this.move() ].rest;
	}

	/**
	 * The row somebody works on, in the panel or on the page: its container is brought on the screen.
	 *
	 * @param {string} property
	 */
	onEditSettingsChange( property ) {
		if ( 'activeItemIndex' !== property || ! this.boxes || ! this.root ) {
			return;
		}

		const row = this.layer.children[ ( this.getEditSettings( 'activeItemIndex' ) || 0 ) - 1 ];

		this.picked = this.pictures.indexOf( row );

		if ( this.playing || this.isStill || this.asked() || ! this.options ) {
			return;
		}

		const i = this.shown.indexOf( row );

		this.at = i < 0 ? undefined : whereOf( this.move(), i, this.options );
		this.draw( this.at ?? this.rest() );
	}

	play() {
		this.playing?.pause();
		this.playing = null;
		this.at = undefined;

		if ( this.isStill || window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches ) {
			this.fit();
			return;
		}

		const now = { p: 0 };

		this.at = 0;
		this.playing = animate( now, {
			p: 1,
			delay: 500,
			duration: 2600,
			ease: 'inOutSine',
			onUpdate: () => {
				this.at = now.p;
				this.draw( now.p );
			},
			onComplete: () => {
				this.playing = null;
				this.at = undefined;
				this.onEditSettingsChange( 'activeItemIndex' );
				this.draw( this.at ?? this.rest() );
			},
		} );
		this.fit();
	}

	edit() {
		const editor = window.parent?.refraction;
		const id = this.getID();
		const model = editor?.getContainer?.( id )?.settings;
		const seen = JSON.stringify( ( model?.get( 'items' )?.toJSON?.() || [] ).map( ( item ) => [ item.image?.url, item.video?.url ] ) );
		const before = remembered[ id ];

		remembered[ id ] = seen;

		// The exploding grid rests on one picture: pictures that were added or changed are shown by playing it.
		if ( undefined !== before && before !== seen && 'grid' === this.move() && ! this.boxes ) {
			this.play();
		}

		if ( model?.on ) {
			const changed = ( settings ) => {
				const keys = Object.keys( settings.changed || {} );

				if ( keys.includes( 'preview' ) ) {
					this.at = undefined;
				}

				const moving = keys.some( ( key ) => MOVING.test( key ) ) || ( 'grid' === this.move() && keys.some( ( key ) => /^(size|gap|ratio|show)(_|$)/.test( key ) ) );

				// After the editor has written the new sizes.
				window.clearTimeout( this.timer );
				this.timer = window.setTimeout( () => ( moving ? this.play() : this.fit() ), 80 );
			};

			model.on( 'change', changed );
			this.stops.push( () => model.off( 'change', changed ) );
		}

		const channel = editor?.channels?.editor;
		const onPlay = ( view ) => view?.container?.id === id && this.play();

		channel?.on( 'refraction:scroll-gallery:play', onPlay );
		this.stops.push( () => channel?.off( 'refraction:scroll-gallery:play', onPlay ) );
	}
}

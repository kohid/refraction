/**
 * Live Background (Style > Live Background on containers): finds the containers that have one, gives each a canvas under its
 * content and keeps it moving while it is on the screen. All settings are read from the container's CSS, so sizes per
 * screen, global colors, undo and paste need nothing more, and Edit Mode shows a change as soon as it is made.
 */
import { animate, createTimer } from 'animejs';
import { LOOKS } from './looks';
import { Painter } from './painter';
import { PAGE_BACK, pageBack } from './page-back';
import { Sections } from './sections';
import { readValues, canvasSize, seedOf, eased, Pace, MOVES, HIDDEN } from './sums';

const PREFIX = 'rf-live--';
const WANTED = `:is( .e-con, .${ PAGE_BACK } )[class*="${ PREFIX }"]`;
const calm = window.matchMedia( '(prefers-reduced-motion: reduce)' );
const editing = () => /[?&]refraction-preview=/.test( window.location.search );

const layers = new Map(); // Container => its background.
const pointer = { x: 0, y: 0, there: false };

let painter = null;
let pace = null;
let timer = null;
let last = 0;
let look = 0; // Time since the settings were read.

/* ---------- Colors ---------- */

const known = {};
let probe = null;

// Any CSS color as three numbers from 0 to 1.
function rgb( value ) {
	const text = value.trim();

	if ( ! known[ text ] ) {
		if ( ! probe ) {
			const canvas = document.createElement( 'canvas' );

			canvas.width = 1;
			canvas.height = 1;
			probe = canvas.getContext( '2d', { willReadFrequently: true } );
		}

		probe.fillStyle = '#7a8a99'; // Stays when the text is no color.
		probe.fillStyle = text;
		probe.fillRect( 0, 0, 1, 1 );
		known[ text ] = [ ...probe.getImageData( 0, 0, 1, 1 ).data ].slice( 0, 3 ).map( ( n ) => n / 255 );
	}

	return known[ text ];
}

/* ---------- One container's background ---------- */

const lookOf = ( el ) => [ ...el.classList ].find( ( c ) => c.startsWith( PREFIX ) && LOOKS[ c.slice( PREFIX.length ) ] )?.slice( PREFIX.length );

// Inside a shape that cuts only the background (Shape Mask), else in the container itself.
const hostOf = ( el ) => el.querySelector( ':scope > .rf-ofx-fill' ) || el;

class Layer {
	constructor( el ) {
		this.el = el;
		this.node = document.createElement( 'div' );
		this.node.className = 'rf-live-layer';
		this.node.setAttribute( 'aria-hidden', 'true' );
		this.canvas = document.createElement( 'canvas' );
		this.context = this.canvas.getContext( '2d' );
		this.node.append( this.canvas );
		this.node.rfLive = this;
		this.seed = seedOf( el.dataset.id || '' );
		this.pointer = { x: 0, y: 0, power: 0 };
		this.box = { w: 0, h: 0 };
		this.now = null; // The values it is drawn with, on their way to the settings.
		this.seen = false;
		this.frames = 0;
		this.sections = el.classList.contains( PAGE_BACK ) ? new Sections( this, calm.matches || editing() ) : null;
		this.place();
		this.read();
		this.sections?.update();
		this.resizing = new ResizeObserver( () => this.measure() );
		this.resizing.observe( this.node );
		this.watching = new IntersectionObserver( ( entries ) => {
			this.seen = entries[ entries.length - 1 ].isIntersecting;

			if ( this.seen ) {
				this.draw();
			}

			run();
		}, { rootMargin: '80px' } );
		this.watching.observe( this.node );
	}

	place() {
		const host = hostOf( this.el );

		if ( this.node.parentNode !== host ) {
			this.node.classList.toggle( 'is-in-shape', host !== this.el );
			host.prepend( this.node );
		}
	}

	/** The settings as they are now. Gives whether something changed. */
	read() {
		const name = lookOf( this.el );

		if ( ! name ) { // Just taken off: scan() removes this layer in a moment.
			return false;
		}

		const css = getComputedStyle( this.el );
		const get = ( key ) => css.getPropertyValue( key );
		const values = readValues( get );

		values.colors = [ 1, 2, 3, 4 ].map( ( n ) => rgb( get( `--rf-live-c${ n }` ) ) );

		const mark = JSON.stringify( [ name, values ] );

		if ( mark === this.mark ) {
			return false;
		}

		if ( name !== this.look ) {
			this.look = name;
			this.time = LOOKS[ name ].moment;
			this.now = null;
			this.shown = false;
			this.node.dataset.look = name;
			this.measure( true );
		}

		this.mark = mark;
		this.goal = values;
		this.node.hidden = HIDDEN === values.move;

		if ( ! this.now ) {
			this.now = { ...values, colors: values.colors.map( ( c ) => [ ...c ] ) };
		}

		return true;
	}

	get painter() {
		return painter;
	}

	get moves() {
		return MOVES === this.goal.move && ( this.goal.speed || this.goal.pointer ) && ! calm.matches && ! pace.still && ! this.failed;
	}

	measure( quiet = false ) {
		const w = this.node.offsetWidth;
		const h = this.node.offsetHeight;

		this.box = { w, h };
		this.fit();

		if ( ! quiet && this.seen ) {
			this.draw();
		}
	}

	fit() {
		const size = canvasSize( this.box.w, this.box.h, window.devicePixelRatio, LOOKS[ this.look ].detail, pace.quality );

		this.ratio = size.ratio;

		if ( this.canvas.width !== size.width || this.canvas.height !== size.height ) {
			this.canvas.width = size.width; // Empties it: draw() follows.
			this.canvas.height = size.height;
		}
	}

	// One step in time, towards the settings and the pointer.
	step( ms ) {
		const now = this.now;
		const goal = this.goal;

		[ 'speed', 'size', 'amount', 'angle' ].forEach( ( key ) => {
			now[ key ] = eased( now[ key ], goal[ key ], ms, 180 );
		} );
		now.colors.forEach( ( c, i ) => c.forEach( ( v, k ) => {
			c[ k ] = eased( v, goal.colors[ i ][ k ], ms, 180 );
		} ) );
		this.time += ms / 1000 * now.speed;

		const p = this.pointer;
		let power = 0;

		if ( pointer.there && goal.pointer ) {
			const r = this.node.getBoundingClientRect();
			const x = pointer.x - r.left;
			const y = pointer.y - r.top;

			if ( x >= 0 && y >= 0 && x <= r.width && y <= r.height ) {
				const scale = r.width ? this.box.w / r.width : 1; // A container that is scaled or zoomed.

				power = goal.pointer * 1.4;

				if ( p.power < 0.02 ) { // It comes in: do not glide over from where it left.
					p.x = x * scale;
					p.y = y * scale;
				}

				p.x = eased( p.x, x * scale, ms, 140 );
				p.y = eased( p.y, y * scale, ms, 140 );
			}
		}

		p.power = eased( p.power, power, ms, 320 );
	}

	draw() {
		if ( this.box.w < 1 || this.box.h < 1 || this.node.hidden ) {
			return;
		}

		const drawn = painter.draw( {
			look: this.look,
			context: this.context,
			width: this.canvas.width,
			height: this.canvas.height,
			ratio: this.ratio,
			box: this.box,
			pointer: this.pointer,
			angle: this.now.angle,
			time: this.time,
			size: this.now.size,
			amount: this.now.amount,
			seed: this.seed,
			ground: this.goal.ground,
			colors: this.now.colors,
		} );

		// No WebGL: the colors as a plain gradient (frontend.scss). A lost connection comes back by itself.
		this.failed = ! drawn && ! painter.lost;
		this.node.classList.toggle( 'is-plain', this.failed );

		if ( ! drawn && ! this.failed ) {
			return;
		}

		this.frames++;
		this.sections?.paint();

		if ( ! this.shown ) {
			this.shown = true;

			if ( calm.matches || editing() ) {
				this.canvas.style.opacity = '';
			} else {
				animate( this.canvas, { opacity: [ 0, 1 ], duration: 900, ease: 'out(2)', onComplete: () => ( this.canvas.style.opacity = '' ) } );
			}
		}
	}

	/** Straight to the settings: what does not move has no way there. */
	settle() {
		this.now = { ...this.goal, colors: this.goal.colors.map( ( c ) => [ ...c ] ) };
		this.pointer.power = 0;
	}

	remove() {
		this.resizing.disconnect();
		this.watching.disconnect();
		this.sections?.remove();
		this.node.remove();
	}
}

/* ---------- All of them ---------- */

function tick() {
	const time = performance.now();
	const ms = time - last;

	last = time;
	look += ms;
	pace.frame( ms );

	const read = look > 250;

	if ( read ) {
		look = 0;
	}

	layers.forEach( ( layer ) => {
		if ( ! layer.seen ) {
			return;
		}

		if ( read ) {
			layer.place();
			layer.read();
			layer.sections?.update();
		}

		if ( ! layer.moves ) {
			return;
		}

		layer.fit();
		layer.step( Math.min( ms, 100 ) );
		layer.draw();
	} );

	if ( read ) {
		run();
	}
}

/** The clock goes only while something moves on the screen. */
function run() {
	const needed = [ ...layers.values() ].some( ( layer ) => layer.seen && layer.moves );

	if ( needed && ! timer ) {
		last = performance.now();
		timer = createTimer( { onUpdate: tick } );
	} else if ( ! needed && timer ) {
		timer.cancel();
		timer = null;
	}
}

/** Page Settings: the look is a value on the page; the page's layer gets it as a class, as containers have it. */
function page() {
	const name = getComputedStyle( document.body ).getPropertyValue( '--rf-page-live' ).trim();
	const layer = pageBack( false, !! LOOKS[ name ] );
	const old = layer && lookOf( layer );

	if ( layer && old !== ( LOOKS[ name ] ? name : undefined ) ) {
		layer.classList.remove( PREFIX + old );

		if ( LOOKS[ name ] ) {
			layer.classList.add( PREFIX + name );
		}
	}
}

/** Backgrounds for the containers that want one, none for those that do not any more. */
function scan() {
	page();

	const wanted = [ ...document.querySelectorAll( WANTED ) ].filter( lookOf );

	layers.forEach( ( layer, el ) => {
		if ( ! wanted.includes( el ) ) {
			layer.remove();
			layers.delete( el );
		}
	} );

	if ( wanted.length && ! painter ) {
		pace = new Pace( editing() );
		painter = new Painter( () => layers.forEach( ( layer ) => layer.draw() ) );
		listen();
	}

	wanted.forEach( ( el ) => {
		if ( ! layers.has( el ) ) {
			layers.set( el, new Layer( el ) );
		}
	} );

	run();
}

/** What stands still is read again when it may have changed. */
function refresh() {
	layers.forEach( ( layer ) => {
		layer.place();

		if ( layer.read() && ! layer.moves ) {
			layer.settle();

			if ( layer.seen ) {
				layer.draw();
			}
		}

		layer.sections?.update();
	} );
	run();
}

function listen() {
	const move = ( e ) => {
		pointer.x = e.clientX;
		pointer.y = e.clientY;
		pointer.there = true;
	};
	const leave = ( e ) => {
		if ( 'mouse' !== e.pointerType ) {
			pointer.there = false;
		}
	};

	window.addEventListener( 'pointermove', move, { passive: true } );
	window.addEventListener( 'pointerdown', move, { passive: true } );
	window.addEventListener( 'pointerup', leave, { passive: true } );
	window.addEventListener( 'pointercancel', leave, { passive: true } );
	document.documentElement.addEventListener( 'pointerleave', () => ( pointer.there = false ) );
	window.addEventListener( 'resize', refresh );
	window.addEventListener( 'load', refresh );
	calm.addEventListener?.( 'change', () => {
		layers.forEach( ( layer ) => layer.settle() );
		refresh();
	} );
}

function start() {
	scan();

	if ( editing() ) {
		// Every way a page changes there (a setting, undo, paste, another size, a new page) without a hook for each.
		setInterval( () => {
			scan();
			refresh();
		}, 200 );
		return;
	}

	// Containers that come later: popups, more posts, filtered lists.
	let waiting = false;
	const later = () => {
		if ( ! waiting ) {
			waiting = true;
			requestAnimationFrame( () => {
				waiting = false;
				scan();
			} );
		}
	};
	const hook = () => window.refractionFrontend.hooks.addAction( 'frontend/element_ready/container', later );

	if ( window.refractionFrontend?.hooks ) {
		hook();
	} else {
		window.addEventListener( 'refraction/frontend/init', hook );
	}
}

if ( 'loading' === document.readyState ) {
	document.addEventListener( 'DOMContentLoaded', start );
} else {
	start();
}

/** Live Background: the sums that need no browser (tested by scripts/test-live-background.mjs). */

export const HIDDEN = -1;
export const STILL = 0;
export const MOVES = 1;

/** The most pixels one background is drawn with; larger ones are drawn smaller and stretched. */
const MOST_PIXELS = 1.2e6;
const DENSEST = 1.5;

const clamp = ( v, min, max ) => Math.min( max, Math.max( min, v ) );

/**
 * The settings, from the container's CSS (so sizes per screen and global values need nothing here).
 *
 * @param {Function} css Name of a custom property => its value.
 */
export function readValues( css ) {
	const number = ( name, or, min, max ) => {
		const value = parseFloat( css( `--rf-live-${ name }` ) );

		return clamp( Number.isFinite( value ) ? value : or, min, max );
	};

	return {
		speed: number( 'speed', 100, 0, 400 ) / 100,
		size: number( 'size', 100, 25, 400 ) / 100,
		amount: number( 'amount', 50, 0, 100 ) / 100,
		angle: number( 'angle', 0, -360, 360 ) * Math.PI / 180,
		pointer: number( 'pointer', 50, 0, 100 ) / 100,
		ground: number( 'ground', 1, 0, 1 ),
		sections: number( 'sections', 1, 0, 1 ),
		move: Math.round( number( 'move', MOVES, HIDDEN, MOVES ) ),
	};
}

const SEE_THROUGH = [ 'fog', 'waves', 'particles', 'petals', 'snow', 'lines', 'lights', 'drops' ];

/**
 * Whether the page's look is drawn over a section's own background. Something see-through falls over everything; a look that
 * fills the screen takes the place of a color, not of a picture or video.
 *
 * @param {Object}  section         What it is about.
 * @param {string}  section.look    The look.
 * @param {number}  section.ground  0: see-through.
 * @param {boolean} section.picture The section has a picture, video or slideshow.
 * @param {boolean} section.color   It has a color, gradient or picture.
 */
export function overSection( { look, ground, picture, color } ) {
	if ( picture ) {
		return SEE_THROUGH.includes( look ) || ! ground;
	}

	return color;
}

/**
 * How large the canvas is for a box of `w` by `h` CSS pixels.
 *
 * @param {number} w       Width.
 * @param {number} h       Height.
 * @param {number} dpr     The screen's pixels per CSS pixel.
 * @param {number} detail  What the look needs: 1 for thin lines, less for soft colors.
 * @param {number} quality What the device manages (Pace).
 */
export function canvasSize( w, h, dpr, detail, quality ) {
	let ratio = Math.min( dpr || 1, DENSEST ) * detail * quality;

	ratio = Math.min( ratio, Math.sqrt( MOST_PIXELS / Math.max( 1, w * h ) ) );

	return { width: Math.max( 1, Math.round( w * ratio ) ), height: Math.max( 1, Math.round( h * ratio ) ), ratio };
}

/**
 * A number from 0 to 100 from the element's id: where its movement starts.
 *
 * @param {string} id The element's id.
 */
export function seedOf( id ) {
	let n = 7;

	for ( const c of String( id ) ) {
		n = ( ( n * 31 ) + c.charCodeAt( 0 ) ) % 9973;
	}

	return n / 100;
}

/**
 * `from` on its way to `to`, the same on every frame rate.
 *
 * @param {number} from Now.
 * @param {number} to   The goal.
 * @param {number} ms   Time since the last step.
 * @param {number} tau  How slow (ms).
 */
export const eased = ( from, to, ms, tau ) => to + ( ( from - to ) * Math.exp( -ms / tau ) );

/** Watches how long the frames take: fewer pixels on a slow device, a still picture on a very slow one. */
export class Pace {
	constructor( neverStop = false ) {
		this.neverStop = neverStop;
		this.quality = 1;
		this.still = false;
		this.verySlow = 0;
		this.wait = 60; // The page is still busy starting.
		this.reset();
	}

	reset() {
		this.sum = 0;
		this.count = 0;
	}

	frame( ms ) {
		if ( ms > 500 ) { // Another tab, a dialog: not a slow frame.
			return;
		}

		if ( this.wait > 0 ) {
			this.wait--;
			return;
		}

		this.sum += ms;

		if ( ++this.count < 45 ) {
			return;
		}

		const mean = this.sum / this.count;

		this.reset();

		if ( mean > 25 && this.quality > 0.5 ) {
			this.quality = Math.max( 0.5, this.quality - 0.25 );
			this.wait = 10;
		} else if ( mean > 70 && ++this.verySlow > 1 ) {
			this.still = ! this.neverStop;
		} else if ( mean <= 70 ) {
			this.verySlow = 0;
		}
	}
}

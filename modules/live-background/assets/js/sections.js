/**
 * The page's Live Background in the page's sections. A section with a background of its own would cover the page's layer, so it
 * gets a window on it: a copy of the page's picture that stays fixed on the screen, cut to the section, over the section's
 * background and under its content (page-back.js, _sections.scss). The picture itself is drawn once.
 */
import { animate } from 'animejs';
import { overSection } from './sums';

const OWN = '[class*="rf-live--"]'; // Its own Live Background.
const MEDIA = [ 'video-container', 'slideshow' ].flatMap( ( n ) => [ `:scope > .refraction-background-${ n }`, `:scope > .e-con-inner > .refraction-background-${ n }` ] ).join();
// What belongs to a section's background: the window comes after the last of these.
const BACKGROUND = `${ MEDIA }, :scope > .refraction-motion-effects-container, :scope > .refraction-background-overlay`;

const clear = ( color ) => /^rgba\(.*,\s*0\)$|\/\s*0\)$/.test( color );

// The outermost containers of the page itself: not its header or footer, whose menus open over what follows.
const sectionsOf = ( id ) => [ ...document.querySelectorAll( `.refraction-${ id } .e-con, .refraction-${ id } .refraction-top-section` ) ]
	.filter( ( el ) => ! el.parentElement.closest( '.e-con, .refraction-section' ) && el.closest( '.refraction' ).classList.contains( `refraction-${ id }` ) );

class Window {
	constructor( el, sections ) {
		this.el = el;
		this.node = document.createElement( 'div' );
		this.node.className = 'rf-live-section';
		this.node.setAttribute( 'aria-hidden', 'true' );
		this.canvas = document.createElement( 'canvas' );
		this.context = this.canvas.getContext( '2d' );
		this.node.append( this.canvas );
		this.seen = false;
		this.watching = new IntersectionObserver( ( entries ) => {
			this.seen = entries[ entries.length - 1 ].isIntersecting;

			if ( this.seen ) {
				sections.show( this );
			}
		}, { rootMargin: '80px' } );
		this.place();
		this.watching.observe( this.node );
	}

	place() {
		const fill = this.el.querySelector( ':scope > .rf-ofx-fill' ); // Shape Mask > Clip background only.
		const last = fill ? null : [ ...this.el.querySelectorAll( BACKGROUND ) ].pop();

		if ( last ) {
			if ( this.node.previousElementSibling !== last ) {
				last.after( this.node );
			}
		} else if ( this.node.parentNode !== ( fill || this.el ) ) {
			( fill || this.el ).prepend( this.node );
		}
	}

	remove() {
		this.watching.disconnect();
		this.node.remove();
	}
}

export class Sections {
	/**
	 * @param {Object}  layer The page's Layer.
	 * @param {boolean} calm  No fading in.
	 */
	constructor( layer, calm ) {
		this.layer = layer;
		this.calm = calm;
		this.windows = new Map(); // Section => its window.
	}

	/** Which sections need one, and how it looks now. */
	update() {
		const { goal, look, node } = this.layer;
		const wanted = goal.sections && ! node.hidden ? sectionsOf( this.layer.el.dataset.id ).filter( ( el ) => this.wants( el, look, goal.ground ) ) : [];

		this.windows.forEach( ( one, el ) => {
			if ( ! wanted.includes( el ) ) {
				one.remove();
				this.windows.delete( el );
			}
		} );

		wanted.forEach( ( el ) => {
			if ( ! this.windows.has( el ) ) {
				const one = new Window( el, this );

				this.windows.set( el, one );

				if ( ! this.calm ) {
					animate( one.node, { opacity: [ 0, 1 ], duration: 900, ease: 'out(2)', onComplete: () => ( one.node.style.opacity = '' ) } );
				}
			}
		} );

		this.windows.forEach( ( one ) => one.seen && this.fit( one ) );
	}

	wants( el, look, ground ) {
		if ( el.matches( OWN ) ) {
			return false;
		}

		const css = getComputedStyle( el.querySelector( ':scope > .rf-ofx-fill' ) || el );
		const picture = css.backgroundImage.includes( 'url(' ) || !! el.querySelector( MEDIA );

		return overSection( { look, ground, picture, color: ! clear( css.backgroundColor ) || 'none' !== css.backgroundImage } );
	}

	// The same place, opacity and fade as the page's layer.
	fit( one ) {
		const { box, node } = this.layer;
		const css = getComputedStyle( node );
		const style = one.canvas.style;

		one.place();
		style.width = `${ box.w }px`;
		style.height = `${ box.h }px`;
		style.opacity = css.opacity;
		style.maskImage = css.maskImage;
		style.background = this.layer.failed ? css.background : '';

		// Inside something that moves by a transform, fixed means fixed to that: it sticks to the screen instead.
		if ( ! one.node.classList.contains( 'is-moved' ) ) {
			const at = one.canvas.getBoundingClientRect();

			one.node.classList.toggle( 'is-moved', Math.abs( at.top ) > 2 || Math.abs( at.left ) > 2 );
		}
	}

	show( one ) {
		this.fit( one );
		this.paint( one );
		// A background that is loaded late.
		setTimeout( () => this.layer.node.isConnected && this.update(), 600 );
	}

	/** @param {Window} [only] One window; else all that are on the screen. */
	paint( only ) {
		const from = this.layer.canvas;

		( only ? [ only ] : [ ...this.windows.values() ] ).forEach( ( one ) => {
			if ( ! one.seen || this.layer.failed || ! this.layer.frames ) {
				return;
			}

			if ( one.canvas.width !== from.width || one.canvas.height !== from.height ) {
				one.canvas.width = from.width;
				one.canvas.height = from.height;
			}

			one.context.globalCompositeOperation = 'copy';
			one.context.drawImage( from, 0, 0 );
		} );
	}

	remove() {
		this.windows.forEach( ( one ) => one.remove() );
		this.windows.clear();
	}
}

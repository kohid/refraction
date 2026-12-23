import Base from 'refraction-frontend/handlers/base';
// The shared animejs (window.refractionVendors.anime, the `refraction-anime` script the widget depends on).
import { animate, createAnimatable, stagger } from 'animejs';

// What each arrival starts from; the element comes to rest at its own place.
const ARRIVALS = {
	fade: { opacity: [ 0, 1 ] },
	rise: { opacity: [ 0, 1 ], translateY: [ 28, 0 ] },
	settle: { opacity: [ 0, 1 ], scale: [ 1.05, 1 ] },
};

// The arrival last played for each widget: Edit Mode draws the widget again at every change, and plays only a new one.
const played = new Map();

const reduced = () => !! ( window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches );

/**
 * Blog Posts and Blog Archive: how the posts arrive (when they come into view, and when a page, a filter or Load more
 * brings new ones), and the picture that follows the pointer in Headlines. The lists themselves are loaded by
 * assets/js/frontend.js, which says so with a `refraction:loop:loaded` event.
 */
export default class Blog extends Base {
	getDefaultElements() {
		return { loop: this.$element[ 0 ].querySelector( '.rf-blog' ) };
	}

	bindEvents() {
		const { loop } = this.elements;

		if ( ! loop ) {
			return;
		}

		this.onLoaded = ( event ) => this.loaded( event.detail );
		loop.addEventListener( 'refraction:loop:loaded', this.onLoaded );

		if ( loop.classList.contains( 'rf-blog--picture-follow' ) && window.matchMedia( '(hover: hover)' ).matches ) {
			this.onPointer = ( event ) => this.follow( event );
			loop.addEventListener( 'pointermove', this.onPointer, { passive: true } );
		}
	}

	unbindEvents() {
		const { loop } = this.elements;

		this.seen?.disconnect();

		if ( loop ) {
			loop.removeEventListener( 'refraction:loop:loaded', this.onLoaded );
			loop.removeEventListener( 'pointermove', this.onPointer );
		}
	}

	onInit( ...args ) {
		super.onInit( ...args );

		const arrive = this.getElementSettings( 'arrive' );
		const id = this.getID();

		if ( ! this.isEdit || ( played.has( id ) && played.get( id ) !== arrive ) ) {
			this.arriveInView();
		}

		played.set( id, arrive );
	}

	/**
	 * Edit Mode: a change of the arrival plays it at once (these settings do not draw the widget again).
	 * @param {string} name
	 */
	onElementChange( name ) {
		if ( [ 'arrive', 'arrive_duration', 'arrive_between' ].includes( name ) ) {
			played.set( this.getID(), this.getElementSettings( 'arrive' ) );
			this.play( this.posts() );
		}
	}

	posts() {
		return this.elements.loop ? Array.from( this.elements.loop.querySelectorAll( '.refraction-loop-items > *' ) ) : [];
	}

	arriveInView() {
		if ( reduced() || ! this.arrives() || ! window.IntersectionObserver ) {
			return;
		}

		const waiting = this.posts();

		waiting.forEach( ( post ) => {
			post.style.opacity = '0';
		} );

		// Those that come into view together arrive one after another.
		this.seen = new IntersectionObserver( ( entries ) => {
			const now = entries.filter( ( entry ) => entry.isIntersecting ).map( ( entry ) => entry.target );

			now.forEach( ( post ) => this.seen.unobserve( post ) );
			this.play( now );
		}, { rootMargin: '0px 0px -8% 0px' } );

		waiting.forEach( ( post ) => this.seen.observe( post ) );
	}

	arrives() {
		return [ ...Object.keys( ARRIVALS ), 'uncover' ].includes( this.getElementSettings( 'arrive' ) );
	}

	/**
	 * @param {Element[]} posts
	 */
	play( posts ) {
		if ( ! posts.length || ! this.arrives() || reduced() ) {
			return;
		}

		const arrive = this.getElementSettings( 'arrive' );
		const duration = Number( this.getElementSettings( 'arrive_duration' ) ) || 700;
		const between = Number( this.getElementSettings( 'arrive_between' ) );
		const delay = stagger( Number.isFinite( between ) ? between : 80 );

		// The styles animejs wrote go once it is done: a post keeps its own look and its hover.
		const clear = ( list ) => list.forEach( ( el ) => [ 'opacity', 'transform', 'clip-path' ].forEach( ( name ) => el.style.removeProperty( name ) ) );

		if ( 'uncover' === arrive ) {
			animate( posts, { opacity: [ 0, 1 ], duration: duration * 0.5, delay, ease: 'out(2)', onComplete: () => clear( posts ) } );

			const pictures = posts.map( ( post ) => post.querySelector( '.rf-blog-post__pic' ) ).filter( Boolean );

			if ( pictures.length ) {
				animate( pictures, { clipPath: [ 'inset(0% 0% 100% 0%)', 'inset(0% 0% 0% 0%)' ], duration, delay, ease: 'inOut(3)', onComplete: () => clear( pictures ) } );
			}

			return;
		}

		animate( posts, { ...ARRIVALS[ arrive ], duration, delay, ease: 'out(4)', onComplete: () => clear( posts ) } );
	}

	/**
	 * New posts are on the page: Load more, a page number, or the tools of Blog Archive.
	 * @param {Object}    detail
	 * @param {Element[]} detail.nodes  What was added.
	 * @param {boolean}   detail.append Whether it was added below the posts already there.
	 */
	loaded( { nodes, append } ) {
		// Load more goes on in the same month: its name is already there.
		if ( append && nodes[ 0 ]?.classList.contains( 'rf-blog-date' ) ) {
			const dates = Array.from( this.elements.loop.querySelectorAll( '.rf-blog-date' ) );
			const before = dates[ dates.indexOf( nodes[ 0 ] ) - 1 ];

			if ( before && before.dataset.date === nodes[ 0 ].dataset.date ) {
				nodes.shift().remove();
			}
		}

		if ( reduced() || ! nodes.length ) {
			return;
		}

		if ( this.arrives() ) {
			this.play( nodes );
		} else {
			animate( nodes, { opacity: [ 0, 1 ], duration: 260, ease: 'out(2)', onComplete: () => nodes.forEach( ( node ) => node.style.removeProperty( 'opacity' ) ) } );
		}
	}

	/**
	 * Headlines: the picture of the row under the pointer eases after it.
	 * @param {PointerEvent} event
	 */
	follow( event ) {
		const post = event.target.closest( '.rf-blog-post' );
		const picture = post?.querySelector( '.rf-blog-post__pic' );

		if ( ! picture || 'touch' === event.pointerType || reduced() ) {
			return;
		}

		const row = post.getBoundingClientRect();
		const width = picture.offsetWidth;
		// From where the stylesheet puts it to beside the pointer, never outside the row.
		const x = Math.max( 0, Math.min( row.width - width, event.clientX - row.left + 24 ) ) - picture.offsetLeft;
		const y = event.clientY - row.top - ( row.height / 2 );

		if ( this.row !== post ) {
			this.row = post;
			this.mover = createAnimatable( picture, { x: 0, y: 0, ease: 'out(3)' } );
			this.mover.x( x, 0 );
			this.mover.y( y, 0 );

			return;
		}

		this.mover.x( x, 420 );
		this.mover.y( y, 420 );
	}
}

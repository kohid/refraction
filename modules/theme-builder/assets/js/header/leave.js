/** How the header, or one container of it, leaves and comes back (Header Settings and a container's On Scroll). */
import { animate } from 'animejs';

export const AWAY = {
	slide: ( far ) => ( { translateY: -far } ),
	fade: () => ( { opacity: 0 } ),
	scale: () => ( { opacity: 0, scale: 0.9 } ),
	flip: () => ( { opacity: 0, rotateX: -90 } ),
	blur: () => ( { opacity: 0, filter: 'blur(14px)' } ),
};
export const HERE = {
	slide: { translateY: 0 },
	fade: { opacity: 1 },
	scale: { opacity: 1, scale: 1 },
	flip: { opacity: 1, rotateX: 0 },
	blur: { opacity: 1, filter: 'blur(0px)' },
};
const calm = window.matchMedia( '(prefers-reduced-motion: reduce)' );
const STYLES = [ 'transform', 'transformOrigin', 'opacity', 'filter', 'clipPath', 'marginBottom' ];

export const speedOf = ( el ) => ( calm.matches ? 0 : parseFloat( getComputedStyle( el ).getPropertyValue( '--rf-header-speed' ) ) || 300 );

/**
 * A container that leaves and closes the room it took, so what is under it moves up.
 *
 * @param {HTMLElement} el
 * @param {string}      kind One of AWAY.
 */
export function leaver( el, kind ) {
	const holder = el.parentElement;
	let away = false;
	let moving = null;

	/** The room it takes. In a holder that puts things side by side there is none to close. */
	function room() {
		const s = getComputedStyle( holder );
		const flex = s.display.includes( 'flex' );

		if ( flex && ! s.flexDirection.startsWith( 'column' ) ) {
			return 0;
		}

		return el.offsetHeight + ( flex && holder.childElementCount > 1 ? parseFloat( s.rowGap ) || 0 : 0 );
	}

	/** Its own space under it, without what was written here. */
	function own() {
		const now = el.style.marginBottom;

		el.style.marginBottom = '';
		const margin = parseFloat( getComputedStyle( el ).marginBottom ) || 0;
		el.style.marginBottom = now;

		return margin;
	}

	function clean() {
		STYLES.forEach( ( key ) => {
			el.style[ key ] = '';
		} );
		if ( ! el.getAttribute( 'style' ) ) {
			el.removeAttribute( 'style' );
		}
		el.classList.remove( 'rf-row-moving', 'rf-row-away' );
	}

	/** Its height can change while it is away: another width, the smaller scrolled look. */
	const fit = () => {
		if ( away && ! moving ) {
			el.style.marginBottom = `${ own() - room() }px`;
		}
	};

	function set( on, done ) {
		if ( on === away ) {
			return;
		}

		const far = room();
		const margin = own();
		const start = parseFloat( getComputedStyle( el ).marginBottom ) || 0;

		away = on;
		moving?.cancel();
		el.classList.add( 'rf-row-moving' );
		el.classList.toggle( 'rf-row-away', on );
		if ( 'flip' === kind ) {
			el.style.transformOrigin = 'top';
		}

		const how = {
			...( on ? AWAY[ kind ]( far || el.offsetHeight ) : HERE[ kind ] ),
			marginBottom: [ `${ start }px`, `${ on ? margin - far : margin }px` ],
		};

		if ( 'slide' === kind ) {
			// It goes under the edge above it, not over the row that is there.
			const cut = ( px ) => `inset(${ px }px 0px 0px 0px)`;
			how.clipPath = [ el.style.clipPath || cut( 0 ), cut( on ? far || el.offsetHeight : 0 ) ];
		}

		moving = animate( el, {
			...how,
			duration: Math.max( 1, speedOf( el ) ),
			ease: on ? 'inOutQuad' : 'outQuad',
			onComplete: () => {
				moving = null;
				if ( on ) {
					fit();
				} else {
					clean();
				}
				done?.();
			},
		} );
	}

	const watch = new ResizeObserver( fit );

	watch.observe( el );

	return {
		set,
		busy: () => away || !! moving,
		/** @return {Function} Puts it back: for a moment it takes its room, to measure the whole header. */
		lift() {
			const margin = el.style.marginBottom;

			el.style.marginBottom = '';
			return () => {
				el.style.marginBottom = margin;
			};
		},
		stop() {
			watch.disconnect();
			moving?.cancel();
			moving = null;
			away = false;
			clean();
		},
	};
}

/**
 * Shows once how a container leaves and comes back, when it is chosen in the editor.
 *
 * @param {HTMLElement} el
 * @param {string}      kind
 * @return {Function} Ends it.
 */
export function peek( el, kind ) {
	const it = leaver( el, kind );
	let wait = 0;
	const stop = () => {
		window.clearTimeout( wait );
		it.stop();
	};

	it.set( true, () => {
		wait = window.setTimeout( () => it.set( false, stop ), 500 );
	} );

	return stop;
}

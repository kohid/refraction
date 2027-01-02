/** Shared by what fills the screen while the page scrolls: "Grows with the scroll" and Scroll Gallery. */
const root = document.documentElement;

/**
 * As wide as the screen: how far the box sits from the side it starts at, as `<name>-x` and `<name>-vw`. Offsets, not
 * what is seen: a container on its way in (Scrolling Effect) is shifted for a moment.
 *
 * @param {HTMLElement} outer The box.
 * @param {string}      name  The start of the variables' names.
 */
export function widen( outer, name ) {
	const width = root.clientWidth;
	let left = 0;

	outer.style.setProperty( `${ name }-x`, '0px' );
	outer.style.setProperty( `${ name }-vw`, `${ width }px` );

	for ( let el = outer; el; el = el.offsetParent ) {
		left += el.offsetLeft + ( el === outer ? 0 : el.clientLeft );
	}

	const rtl = 'rtl' === window.getComputedStyle( outer.parentElement ).direction;

	outer.style.setProperty( `${ name }-x`, `${ rtl ? left + outer.offsetWidth - width : -left }px` );
}

/**
 * Overflow Hidden on something around it would end the holding in place; "clip" hides the same and does not.
 *
 * @param {Element} track The tall box something is held in.
 */
export function letStick( track ) {
	for ( let el = track.parentElement; el && el !== root; el = el.parentElement ) {
		const { overflowX, overflowY } = window.getComputedStyle( el );
		const scrolls = /auto|scroll/.test( overflowY ) && el.scrollHeight > el.clientHeight + 1;

		// On the body it belongs to the whole page, unless the page's root has its own.
		if ( scrolls || ( el === document.body && 'visible' === window.getComputedStyle( root ).overflowX ) ) {
			continue;
		}

		if ( 'hidden' === overflowX || 'hidden' === overflowY ) {
			el.style.overflowX = 'hidden' === overflowX ? 'clip' : 'visible';
			el.style.overflowY = 'hidden' === overflowY ? 'clip' : 'visible';
		}
	}
}

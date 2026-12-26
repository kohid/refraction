/**
 * Containers of the header with an On Scroll of their own (Style > On Scroll): their own place to take the
 * scrolled look (`rf-row-scrolled` / `rf-row-top`, stronger than the header's `rf-rows-scrolled`), and leaving and
 * coming back apart from the header. What is empty follows the header.
 */
import { AWAY, leaver } from './leave';

const TURN = 6; // As in scroll.js.

/**
 * @param {Array<{el: HTMLElement, cfg: Object}>} list Header_Scroll::row().
 * @param {Object}                                head Header_Scroll::config().
 */
export function rows( list, head ) {
	const all = list.map( ( { el, cfg } ) => {
		const own = null !== cfg.at || null !== cfg.until;
		const at = cfg.at ?? head.at;
		let until = cfg.until ?? ( null === cfg.at ? head.until ?? head.at : at );
		until = Math.min( at, until );

		const row = { el, cfg, own, at, until, near: Math.max( at, cfg.hideAt ), on: false, leave: AWAY[ cfg.hide ] ? leaver( el, cfg.hide ) : null };
		row.inUse = () => !! el.querySelector( '[aria-expanded="true"], :focus-visible' );
		row.focused = () => row.leave && row.inUse() && row.leave.set( false );
		el.addEventListener( 'focusin', row.focused );

		return row;
	} );

	/**
	 * The row and the containers in it, but not one that has its own place.
	 *
	 * @param {Object} row
	 */
	const parts = ( row ) => [ row.el, ...row.el.querySelectorAll( '.e-con' ) ].filter( ( el ) => ! all.some( ( other ) => other !== row && other.own && row.el.contains( other.el ) && other.el.contains( el ) ) );

	function look( row, on ) {
		row.on = on;
		parts( row ).forEach( ( el ) => {
			el.classList.toggle( 'rf-row-scrolled', on );
			el.classList.toggle( 'rf-row-top', ! on );
			if ( el.classList.contains( 'rf-sticky--led' ) ) {
				el.classList.toggle( 'rf-sticky--effects', on );
			}
		} );
	}

	all.filter( ( row ) => row.own ).forEach( ( row ) => look( row, false ) );

	return {
		/** @return {boolean} Whether the height of the header is not the one at the top because of a row. */
		busy: () => all.some( ( row ) => row.on || row.leave?.busy() ),
		/**
		 * @param {Element} el
		 * @return {boolean} Whether a container takes its scrolled look by itself.
		 */
		owns: ( el ) => all.some( ( row ) => row.own && parts( row ).includes( el ) ),
		tick( y, down, turned ) {
			all.forEach( ( row ) => {
				if ( row.own ) {
					const on = y > ( row.on ? row.until : row.at );
					if ( on !== row.on ) {
						look( row, on );
					}
				}

				if ( ! row.leave ) {
					return;
				}

				if ( y <= row.cfg.hideAt || row.inUse() ) {
					row.leave.set( false );
				} else if ( 'top' === row.cfg.back ) {
					row.leave.set( y > row.near );
				} else if ( Math.abs( y - turned ) > TURN ) {
					row.leave.set( down );
				}
			} );
		},
		/** The header does not stay on the screen here: everything as at the top. */
		rest() {
			all.forEach( ( row ) => {
				if ( row.own && row.on ) {
					look( row, false );
				}
				row.leave?.set( false );
			} );
		},
		/** @return {Function} Puts the state back after measuring the header as it is at the top. */
		lift() {
			const back = all.map( ( row ) => {
				const was = row.on;
				const room = row.leave?.lift();

				if ( row.own ) {
					look( row, false );
				}

				return () => {
					if ( row.own ) {
						look( row, was );
					}
					room?.();
				};
			} );

			return () => back.forEach( ( put ) => put() );
		},
		stop() {
			all.forEach( ( row ) => {
				row.el.removeEventListener( 'focusin', row.focused );
				row.leave?.stop();
				parts( row ).forEach( ( el ) => el.classList.remove( 'rf-row-scrolled', 'rf-row-top' ) );
			} );
		},
	};
}

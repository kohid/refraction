/**
 * Container > Style > Reveal animation > Grows with the scroll, in the editor. The container is shown fully grown, or at
 * the place set in "Show it here at". Choosing it, changing one of its settings or pressing Play plays the move
 * once where it is, so each setting is seen at once. The looks are the site's own (frontend.scss).
 */
import { animate } from 'animejs';

( function() {
	const editor = () => window.parent && window.parent !== window && window.parent.refraction;
	const reduce = window.matchMedia( '(prefers-reduced-motion: reduce)' );
	const timers = {};
	const playing = {};
	const MODES = [ 'edges', 'fill' ];

	const elementOf = ( id ) => document.querySelector( `.refraction-element[data-id="${ id }"]` );
	const settingsOf = ( el ) => window.refractionFrontend?.config?.elements?.data?.[ el.getAttribute( 'data-model-cid' ) ]?.toJSON() || {};
	const pick = ( value, allowed ) => ( allowed.includes( value ) ? value : allowed[ 0 ] );

	/**
	 * The same as Pure_Grow_Settings::normalize() and ::classes().
	 *
	 * @param {Object} s The container's settings.
	 * @return {string[]} The classes, none when it does not grow.
	 */
	function classes( s ) {
		if ( ! MODES.includes( s.rf_grow ) ) {
			return [];
		}

		const bare = ! s.background_background;

		return [
			'rf-grow',
			'rf-grow--preview',
			`rf-grow--${ s.rf_grow }`,
			`rf-grow--${ 'fill' === s.rf_grow ? pick( s.rf_grow_look, [ 'scale', 'window' ] ) : 'window' }`,
			`rf-grow--text-${ bare ? 'always' : pick( s.rf_grow_text, [ 'end', 'always', 'start' ] ) }`,
		].concat( bare ? [ 'rf-grow--bare' ] : [] );
	}

	// The place it is shown at while nothing plays.
	function rest( s ) {
		const size = s.rf_grow_preview?.size;

		return '' === size || null === size || undefined === size || isNaN( Number( size ) ) ? 1 : Math.max( 0, Math.min( 100, Number( size ) ) ) / 100;
	}

	/**
	 * The color around it: a box behind it, with the class its color is written for (on the site that is the box it is in).
	 *
	 * @param {Element} el
	 */
	function around( el ) {
		const name = `rf-grow-track-${ el.dataset.id }`;
		const box = document.querySelector( `.${ name }` ) || document.createElement( 'div' );

		if ( ! el.classList.contains( 'rf-grow' ) ) {
			box.remove();
			return;
		}

		if ( box.nextElementSibling !== el ) {
			box.className = `rf-grow-around ${ name }`;
			el.before( box );
		}

		Object.assign( box.style, { top: `${ el.offsetTop }px`, left: `${ el.offsetLeft }px`, width: `${ el.offsetWidth }px`, height: `${ el.offsetHeight }px` } );
	}

	const sizes = new window.ResizeObserver( ( entries ) => window.requestAnimationFrame( () => entries.forEach( ( { target } ) => target.querySelectorAll( ':scope > .rf-grow' ).forEach( around ) ) ) );

	function draw( el ) {
		const s = settingsOf( el );
		const names = classes( s );

		playing[ el.dataset.id ]?.pause();
		delete playing[ el.dataset.id ];
		el.classList.remove( ...Array.from( el.classList ).filter( ( name ) => 0 === name.indexOf( 'rf-grow' ) ), 'is-grown' );

		if ( ! names.length ) {
			[ '--rf-grow-p', '--rf-grow-x', '--rf-grow-vw' ].forEach( ( name ) => el.style.removeProperty( name ) );
			around( el );
			return false;
		}

		el.classList.add( ...names );
		window.refractionGrow.widen( el );
		window.refractionGrow.set( el, rest( s ) );
		around( el );
		sizes.observe( el.parentElement );

		return true;
	}

	function play( el ) {
		if ( ! el || ! draw( el ) || reduce.matches ) {
			return;
		}

		const at = { p: 0 };
		const id = el.dataset.id;

		window.refractionGrow.set( el, 0 );
		playing[ id ] = animate( at, {
			p: 1,
			delay: 350,
			duration: 1500,
			ease: 'inOutSine',
			onUpdate: () => window.refractionGrow.set( el, at.p ),
			onComplete: () => {
				delete playing[ id ];
				window.refractionGrow.set( el, rest( settingsOf( el ) ) );
			},
		} );
	}

	function watch( el ) {
		const model = window.refractionFrontend.config.elements?.data?.[ el.getAttribute( 'data-model-cid' ) ];

		draw( el );

		if ( ! model || model.__rfGrow ) {
			return;
		}

		const id = el.dataset.id;

		model.__rfGrow = true;
		model.on( 'change', ( changed ) => {
			const keys = Object.keys( changed.changed || {} );
			const own = keys.filter( ( key ) => 0 === key.indexOf( 'rf_grow' ) );

			if ( ! own.length && ! keys.includes( 'background_background' ) ) {
				return;
			}

			// After the editor has written the new sizes.
			window.clearTimeout( timers[ id ] );
			timers[ id ] = window.setTimeout( () => {
				const now = elementOf( id );

				if ( now ) {
					( own.some( ( key ) => ! /^rf_grow_(preview|devices|scroll|length|hold)/.test( key ) ) ? play : draw )( now );
				}
			}, 120 );
		} );
	}

	const all = () => document.querySelectorAll( '.refraction-element.e-con[data-model-cid]' );

	/**
	 * The preview builds `refractionFrontend` after this script runs: wait for it, then hook in.
	 *
	 * @param {number} tries
	 */
	function hook( tries ) {
		const fe = window.refractionFrontend;

		if ( ! fe?.hooks || ! fe.config?.elements || ! fe.isEditMode?.() || ! editor()?.channels ) {
			if ( tries < 300 ) {
				window.setTimeout( () => hook( tries + 1 ), 100 );
			}
			return;
		}

		fe.hooks.addAction( 'frontend/element_ready/container', ( $scope ) => $scope?.[ 0 ] && watch( $scope[ 0 ] ) );
		all().forEach( watch );

		// Another screen size: the canvas has another width.
		window.addEventListener( 'resize', () => {
			window.clearTimeout( timers.resize );
			timers.resize = window.setTimeout( () => all().forEach( ( el ) => el.classList.contains( 'rf-grow' ) && draw( el ) ), 200 );
		} );

		const { editor: channel } = editor().channels;
		const onPlay = ( view ) => play( elementOf( view.container.id ) );

		channel.on( 'refraction:grow:play', onPlay );
		window.addEventListener( 'pagehide', () => channel.off( 'refraction:grow:play', onPlay ) );
	}

	if ( /[?&]refraction-preview=/.test( window.location.search ) ) {
		hook( 0 );
	}
}() );

/**
 * Container > Layout > Scrolling Effect in the editor: choosing an effect (or changing one of its settings, or pressing
 * Play) shows it at once. The canvas scrolls past the container and back, with the site's own script (doors.js) running
 * for that time only. A turn of the wheel, a click or a key stops it.
 */
import { createTimeline } from 'animejs';

( function() {
	const editor = () => window.parent && window.parent !== window && window.parent.refraction;
	const say = ( message ) => editor()?.notifications?.showToast( { message } );
	const text = window.refractionDoorsText || {};
	const root = document.documentElement;
	let stop = null;
	let timer = 0;

	function settingsOf( el ) {
		const model = window.refractionFrontend?.config?.elements?.data?.[ el.getAttribute( 'data-model-cid' ) ];

		return model ? model.toJSON() : {};
	}

	function play( el, asked ) {
		stop?.();

		const doors = window.refractionDoors;
		const stage = el && el.parentElement;
		const cfg = doors && el ? doors.fromSettings( settingsOf( el ) ) : null;

		// A main container of the page (in the editor these are in the section wrap).
		if ( ! cfg || ! stage.classList.contains( 'refraction-section-wrap' ) ) {
			return;
		}

		const list = Array.from( stage.children ).filter( ( child ) => child.classList.contains( 'refraction-element' ) );
		const next = list[ list.indexOf( el ) + 1 ];

		if ( ! next ) {
			if ( asked ) {
				say( text.last );
			}
			return;
		}

		if ( window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches ) {
			if ( asked ) {
				say( text.reduced );
			}
			return;
		}

		const home = window.scrollY;
		// Room below, so that the next container can come all the way up.
		const room = document.body.style.paddingBottom;

		document.body.style.paddingBottom = '100vh';
		root.classList.add( 'rf-doors-playing' );

		const unmount = doors.mount( stage, list.map( ( item ) => ( { el: item, cfg: item === el ? { ...cfg, phones: true } : null } ) ) );
		const start = Number( el.getAttribute( 'data-rf-door-start' ) );
		const end = Number( next.getAttribute( 'data-rf-door-top' ) );
		const at = { y: home };
		const go = () => window.scrollTo( { top: at.y, behavior: 'instant' } );
		const near = Math.max( 0, start - Math.round( window.innerHeight * 0.15 ) );
		const events = [ 'wheel', 'pointerdown', 'keydown', 'touchstart' ];
		let done = false;
		let timeline = null;

		const finish = ( back ) => {
			if ( done ) {
				return;
			}

			done = true;
			stop = null;
			timeline?.pause();
			events.forEach( ( type ) => window.removeEventListener( type, interrupt, true ) );
			unmount();
			document.body.style.paddingBottom = room;
			root.classList.remove( 'rf-doors-playing' );

			if ( back ) {
				window.scrollTo( { top: home, behavior: 'instant' } );
			}
		};

		function interrupt() {
			finish( false );
		}

		stop = () => finish( true );
		events.forEach( ( type ) => window.addEventListener( type, interrupt, true ) );
		timeline = createTimeline( { onUpdate: () => ! done && go(), onComplete: () => finish( true ) } )
			.add( at, { y: near, duration: Math.abs( home - near ) > 4 ? 350 : 1, ease: 'inOutQuad' } )
			.add( at, { y: start, duration: 350, ease: 'linear' } )
			.add( at, { y: end, duration: 1300 * cfg.length, ease: 'linear' } )
			.add( at, { y: end, duration: 500 } )
			.add( at, { y: start, duration: 800, ease: 'inOutQuad' } )
			.add( at, { y: home, duration: 350, ease: 'inOutQuad' } );
	}

	const elementOf = ( id ) => document.querySelector( `.refraction-element[data-id="${ id }"]` );

	function watch( el ) {
		const model = window.refractionFrontend.config.elements?.data?.[ el.getAttribute( 'data-model-cid' ) ];

		if ( ! model || model.__rfDoor ) {
			return;
		}

		model.__rfDoor = true;
		model.on( 'change', ( changed ) => {
			if ( Object.keys( changed.changed || {} ).some( ( key ) => 0 === key.indexOf( 'rf_door' ) ) ) {
				window.clearTimeout( timer );
				timer = window.setTimeout( () => {
					const now = elementOf( el.getAttribute( 'data-id' ) );

					if ( now ) {
						play( now, false );
					}
				}, 350 );
			}
		} );
	}

	/**
	 * The preview builds `refractionFrontend` after this script runs: wait for it, then hook in.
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
		document.querySelectorAll( '.refraction-element.e-con[data-model-cid]' ).forEach( watch );

		const { editor: channel } = editor().channels;
		const onPlay = ( view ) => play( elementOf( view.container.id ), true );

		channel.on( 'refraction:scrollEffect:play', onPlay );
		window.addEventListener( 'pagehide', () => channel.off( 'refraction:scrollEffect:play', onPlay ) );
	}

	if ( /[?&]refraction-preview=/.test( window.location.search ) ) {
		hook( 0 );
	}
}() );

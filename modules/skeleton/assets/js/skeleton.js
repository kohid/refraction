/**
 * Skeleton loading (0.185.0). See modules/skeleton/module.php for the idea.
 *
 * The widgets that fetch new results put `is-loading` on themselves while they wait. This script watches that class
 * on those widgets only (one observer for the page) and, once the wait passes the Site Settings delay (200 ms by
 * default, so a quick answer never flashes), turns the part that will change into a skeleton: `rf-sk-on`,
 * `aria-busy` and `inert` on it, `rf-sk-root` on the widget. The stylesheet draws it from the content already there,
 * so the skeleton has the exact shape of the page and nothing moves when the results arrive. Load More (and infinite
 * scroll) keeps the cards already shown and adds skeleton copies of the first row after them instead.
 *
 * Pictures: each one not loaded yet gets `rf-sk-wait` (a shimmer in its space, behind the picture as it draws) until
 * it arrives or fails.
 *
 * Editor preview: Site Settings > Skeleton Loading > Show It In The Editor Preview shows every list and picture as a
 * skeleton (`rf-sk-preview` on the preview's body), read live from the editor's unsaved settings.
 */
( () => {
	const config = Object.assign( { data: true, images: true }, window.refractionSkeleton || {} );
	const doc = document;

	// Widget → the part of it whose content is replaced while it loads.
	const ZONES = {
		'.refraction-loop': '.refraction-loop-items',
		'.rf-rt': '.rf-rt__scroll',
		'.rf-rdt': '.rf-rdt__inner',
		'.rf-rf': '.rf-rf__inner',
		'.rf-cal': '.rf-cal-month, .rf-cal-agenda',
	};
	const ROOTS = Object.keys( ZONES ).join( ', ' );
	const timers = new WeakMap();

	const delay = () => {
		const value = parseFloat( getComputedStyle( doc.body ).getPropertyValue( '--rf-sk-delay' ) );

		return Number.isFinite( value ) && value >= 0 ? value : 200;
	};

	const zonesOf = ( root ) => {
		const key = Object.keys( ZONES ).find( ( selector ) => root.matches( selector ) );

		return key ? Array.from( root.querySelectorAll( ZONES[ key ] ) ).filter( ( zone ) => zone.closest( ROOTS ) === root ) : [];
	};

	// The skeleton's colour comes from the part's text colour, written as a value: inside the skeleton the text itself
	// is transparent, so currentColor there would be too.
	const tone = ( el ) => el.style.setProperty( '--rf-sk-tone', getComputedStyle( el ).color );
	const untone = ( el ) => el.style.removeProperty( '--rf-sk-tone' );

	// Load More: skeleton copies of the first row of cards, after the last card.
	const addGhosts = ( root ) => {
		const box = root.querySelector( '.refraction-loop-items' );
		const items = box ? Array.from( box.children ).filter( ( item ) => ! item.classList.contains( 'rf-sk-ghost' ) ) : [];

		if ( ! items.length || box.closest( '.swiper' ) ) {
			return;
		}

		const top = items[ 0 ].offsetTop;
		const row = items.filter( ( item ) => item.offsetTop === top ).slice( 0, 6 );

		tone( box );

		row.forEach( ( item ) => {
			const ghost = item.cloneNode( true );

			ghost.classList.add( 'rf-sk-ghost' );
			ghost.setAttribute( 'aria-hidden', 'true' );
			ghost.inert = true;
			ghost.removeAttribute( 'id' );
			ghost.querySelectorAll( '[id]' ).forEach( ( node ) => node.removeAttribute( 'id' ) );
			box.appendChild( ghost );
		} );
	};

	const removeGhosts = ( root ) => {
		root.querySelectorAll( '.rf-sk-ghost' ).forEach( ( ghost ) => ghost.remove() );
		root.querySelectorAll( '.refraction-loop-items' ).forEach( untone );
	};

	const start = ( root ) => {
		clearTimeout( timers.get( root ) );
		timers.set( root, setTimeout( () => {
			if ( ! root.classList.contains( 'is-loading' ) ) {
				return;
			}

			root.classList.add( 'rf-sk-root' );

			if ( root.classList.contains( 'is-appending' ) ) {
				addGhosts( root );

				return;
			}

			zonesOf( root ).forEach( ( zone ) => {
				tone( zone );
				zone.classList.add( 'rf-sk-on' );
				zone.setAttribute( 'aria-busy', 'true' );
				zone.inert = true;
			} );
		}, delay() ) );
	};

	const stop = ( root ) => {
		clearTimeout( timers.get( root ) );
		timers.delete( root );
		removeGhosts( root );

		if ( ! root.classList.contains( 'rf-sk-root' ) ) {
			return;
		}

		root.classList.remove( 'rf-sk-root' );
		root.querySelectorAll( '.rf-sk-on' ).forEach( ( zone ) => {
			zone.classList.remove( 'rf-sk-on' );
			untone( zone );
			zone.removeAttribute( 'aria-busy' );
			zone.inert = false;
		} );
	};

	// Pictures, videos and embeds (Video, Google Maps, iframes) that have not arrived yet shimmer in their space.
	const settle = ( event ) => {
		event.target.classList.remove( 'rf-sk-wait' );
		event.target.parentElement?.classList.remove( 'rf-sk-room' );
	};
	const MEDIA = '.refraction img, img.refraction-image, .refraction iframe, .refraction video';

	const waiting = ( el ) => {
		if ( 'IMG' === el.tagName ) {
			return ! el.complete;
		}

		if ( 'VIDEO' === el.tagName ) {
			// A video set not to load until played has nothing to wait for.
			return el.readyState < 2 && 'none' !== el.preload && !! ( el.currentSrc || el.src || el.querySelector( 'source' ) );
		}

		// An iframe gives no sign it has loaded: wait only while the page itself is still loading, or when it is new.
		return !! el.getAttribute( 'src' ) && ( 'complete' !== doc.readyState || 'lazy' === el.loading || el.dataset.rfSkNew );
	};

	const watchImages = ( scope ) => {
		if ( ! config.images ) {
			return;
		}

		const list = scope.matches?.( MEDIA ) ? [ scope ] : [];

		list.concat( Array.from( scope.querySelectorAll( MEDIA ) ) ).forEach( ( el ) => {
			if ( el.dataset.rfSk || el.closest( '.rf-sk-ghost' ) || ! waiting( el ) ) {
				return;
			}

			el.dataset.rfSk = '1';
			el.classList.add( 'rf-sk-wait' );

			// A link is as wide as its picture, and a picture in percent as wide as its link: without the file, both are
			// nothing. Until it is here, the link takes the width the file says it has.
			if ( 'IMG' === el.tagName && Number( el.getAttribute( 'width' ) ) && el.parentElement.matches( '.refraction-widget-image a' ) ) {
				el.parentElement.style.setProperty( '--rf-sk-room', `${ el.getAttribute( 'width' ) }px` );
				el.parentElement.classList.add( 'rf-sk-room' );
			}

			el.addEventListener( 'VIDEO' === el.tagName ? 'loadeddata' : 'load', settle, { once: true } );
			el.addEventListener( 'error', settle, { once: true } );
		} );
	};

	const observe = () => {
		const observer = new MutationObserver( ( records ) => {
			records.forEach( ( record ) => {
				if ( 'childList' === record.type ) {
					record.addedNodes.forEach( ( node ) => {
						if ( node.querySelectorAll ) {
							node.querySelectorAll( 'iframe' ).forEach( ( frame ) => ( frame.dataset.rfSkNew = '1' ) );
							if ( 'IFRAME' === node.tagName ) {
								node.dataset.rfSkNew = '1';
							}
							watchImages( node );
						}
					} );

					return;
				}

				const root = record.target;

				if ( ! config.data || ! root.matches( ROOTS ) ) {
					return;
				}

				const loading = root.classList.contains( 'is-loading' );
				const was = /(^|\s)is-loading(\s|$)/.test( record.oldValue || '' );

				if ( loading && ! was ) {
					start( root );
				} else if ( ! loading && was ) {
					stop( root );
				}
			} );
		} );

		observer.observe( doc.body, {
			subtree: true,
			attributes: true,
			attributeFilter: [ 'class' ],
			attributeOldValue: true,
			childList: config.images,
		} );
	};

	// Editor preview: follow the unsaved "Show it in the editor preview" switch of Site Settings.
	const followEditor = () => {
		let editor;

		try {
			editor = window.parent !== window ? window.parent.refraction : null;
		} catch ( e ) {
			editor = null;
		}

		if ( ! editor?.documents || ! editor?.config ) {
			return;
		}

		const zones = Object.values( ZONES ).join( ', ' );
		const idle = ( zone ) => ! zone.classList.contains( 'rf-sk-on' );

		setInterval( () => {
			const kit = editor.documents?.get?.( editor.config?.kit_id );
			const on = 'yes' === kit?.container?.settings?.get?.( 'rf_sk_preview' );

			if ( on === doc.body.classList.contains( 'rf-sk-preview' ) ) {
				return;
			}

			// Read the colours while the text still shows, then switch.
			doc.querySelectorAll( zones ).forEach( ( zone ) => idle( zone ) && ( on ? tone( zone ) : untone( zone ) ) );
			doc.body.classList.toggle( 'rf-sk-preview', on );
		}, 400 );
	};

	const init = () => {
		// Lottie animations wait in a square space with a shimmer until they are ready (the stylesheet, by data-state).
		doc.body.classList.toggle( 'rf-sk-media', !! config.images );
		watchImages( doc );
		// Iframes on the page are loaded once the page is: clear those still waiting (a lazy one clears on its own load).
		window.addEventListener( 'load', () => doc.querySelectorAll( 'iframe.rf-sk-wait:not([loading="lazy"])' ).forEach( ( frame ) => frame.classList.remove( 'rf-sk-wait' ) ), { once: true } );
		observe();
		followEditor();
	};

	if ( 'loading' === doc.readyState ) {
		doc.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();

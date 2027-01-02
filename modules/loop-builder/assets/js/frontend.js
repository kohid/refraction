/**
 * Front end of the Loop Builder widgets: pagination links, load more, infinite load, the Taxonomy Filter,
 * the Portfolio filter and masonry layout, the Loop Carousel, and Blog Archive's filter, search and order. Server work goes through the REST endpoint
 * whose URL and nonce the page prints in `window.refractionLoop`; the context token on each `.refraction-loop`
 * tells the server which widget to rebuild. Without JavaScript the pagination links still work as links.
 *
 * @param {Function} $ jQuery.
 */
( function( $ ) {
	const config = window.refractionLoop || {};
	const i18n = config.i18n || {};
	const state = new WeakMap();

	const stateOf = ( loop ) => {
		if ( ! state.has( loop ) ) {
			state.set( loop, { filter: null, sort: '', search: '', busy: false, next: null, observer: null } );
		}

		return state.get( loop );
	};

	const announce = ( loop, text ) => {
		const status = loop.querySelector( '.refraction-loop-status' );

		if ( status ) {
			status.textContent = text;
		}
	};

	const refreshHandlers = ( container, nodes ) => {
		const frontend = window.refractionFrontend;

		if ( ! frontend || ! frontend.elementsHandler ) {
			return;
		}

		nodes.forEach( ( node ) => {
			if ( 1 !== node.nodeType ) {
				return;
			}

			[ node, ...node.querySelectorAll( '[data-element_type]' ) ].forEach( ( element ) => {
				if ( element.getAttribute && element.getAttribute( 'data-element_type' ) ) {
					frontend.elementsHandler.runReadyTrigger( element );
				}
			} );
		} );
	};

	// --- Masonry ---------------------------------------------------------------------------------------
	const layoutMasonry = ( loop ) => {
		if ( ! loop.classList.contains( 'refraction-portfolio--masonry' ) ) {
			return;
		}

		const items = loop.querySelector( '.refraction-loop-items' );

		if ( ! items ) {
			return;
		}

		items.style.rowGap = '';

		const rowGap = parseFloat( getComputedStyle( items ).rowGap ) || 0;

		// Rows of one pixel: the space between two tiles is part of a tile's span. A gap left on the grid as well would
		// come back between every one of those rows and pull the tiles apart (0.218.0).
		items.style.gridAutoRows = '1px';
		items.style.rowGap = '0px';

		items.querySelectorAll( '.refraction-portfolio-item' ).forEach( ( item ) => {
			item.style.gridRowEnd = '';

			if ( item.hidden ) {
				return;
			}

			item.style.gridRowEnd = 'span ' + Math.ceil( item.getBoundingClientRect().height + rowGap );
		} );
	};

	const watchMasonry = ( loop ) => {
		if ( ! loop.classList.contains( 'refraction-portfolio--masonry' ) ) {
			return;
		}

		const run = () => layoutMasonry( loop );

		loop.querySelectorAll( 'img' ).forEach( ( img ) => {
			if ( ! img.complete ) {
				img.addEventListener( 'load', run, { once: true } );
			}
		} );

		if ( window.ResizeObserver ) {
			const observer = new ResizeObserver( run );
			observer.observe( loop.querySelector( '.refraction-loop-items' ) );
		}

		window.addEventListener( 'resize', run );
		run();
	};

	// --- Portfolio filter (client side) --------------------------------------------------------------
	const initPortfolioFilter = ( loop ) => {
		const bar = loop.querySelector( '.refraction-portfolio-filter' );

		if ( ! bar ) {
			return;
		}

		const filterTiles = () => {
			const term = bar.querySelector( '.is-active' )?.getAttribute( 'data-filter-term' );

			loop.querySelectorAll( '.refraction-portfolio-item' ).forEach( ( item ) => {
				const terms = ( item.getAttribute( 'data-terms' ) || '' ).split( ' ' );

				item.hidden = !! term && ! terms.includes( term );
			} );

			layoutMasonry( loop );
		};

		bar.addEventListener( 'click', ( event ) => {
			const button = event.target.closest( '.refraction-portfolio-filter__item' );

			if ( ! button ) {
				return;
			}

			bar.querySelectorAll( '.refraction-portfolio-filter__item' ).forEach( ( item ) => {
				const active = item === button;

				item.classList.toggle( 'is-active', active );
				item.setAttribute( 'aria-pressed', active ? 'true' : 'false' );
			} );

			filterTiles();
		} );

		// Load More brings tiles of every term: the chosen one still counts.
		loop.addEventListener( 'refraction:loop:loaded', filterTiles );
	};

	// --- Server driven lists -------------------------------------------------------------------------
	const WAIT = 12000;

	const ask = ( loop, page, nonce ) => {
		const current = stateOf( loop );
		const stop = new AbortController();
		const timer = setTimeout( () => stop.abort(), WAIT );
		const headers = { 'Content-Type': 'application/json' };

		if ( nonce ) {
			headers[ 'X-WP-Nonce' ] = nonce;
		}

		return fetch( config.restUrl, {
			method: 'POST',
			credentials: 'same-origin',
			signal: stop.signal,
			headers,
			body: JSON.stringify( { token: loop.getAttribute( 'data-token' ), page, filter: current.filter, sort: current.sort, search: current.search } ),
		} ).then( ( response ) => {
			if ( ! response.ok ) {
				throw Object.assign( new Error( 'http ' + response.status ), { status: response.status } );
			}

			return response.json();
		} ).finally( () => clearTimeout( timer ) );
	};

	/**
	 * Asks for a page of the list, and once more when the host stumbled or did not answer. A sign-in key that ran out
	 * (a page left open, or kept by a cache) is refused: the list's own token is enough, so the second time goes without.
	 *
	 * @param {HTMLElement} loop The list.
	 * @param {number}      page Page to load.
	 */
	const request = ( loop, page ) => ask( loop, page, config.userNonce ).catch( ( error ) => {
		const refused = 403 === error.status && config.userNonce;

		if ( refused ) {
			config.userNonce = '';
		} else if ( error.status && error.status < 500 ) {
			throw error;
		}

		return new Promise( ( resolve ) => setTimeout( resolve, refused ? 0 : 500 ) ).then( () => ask( loop, page, config.userNonce ) );
	} );

	const toNodes = ( html ) => {
		const template = document.createElement( 'template' );

		template.innerHTML = html;

		return Array.from( template.content.childNodes );
	};

	const apply = ( loop, result, append ) => {
		const itemsBox = loop.querySelector( '.refraction-loop-items' );
		const pagination = loop.querySelector( '.refraction-loop-pagination' );
		const empty = loop.querySelector( '.refraction-loop-empty' );
		const nodes = toNodes( result.items );

		// Skeleton loading's Load More cards (modules/skeleton) go before the real ones arrive.
		itemsBox.querySelectorAll( ':scope > .rf-sk-ghost' ).forEach( ( ghost ) => ghost.remove() );

		if ( ! append ) {
			itemsBox.replaceChildren();
		}

		nodes.forEach( ( node ) => itemsBox.appendChild( node ) );
		itemsBox.hidden = 0 === itemsBox.children.length;

		if ( empty ) {
			empty.hidden = 0 !== itemsBox.children.length;
		}

		if ( pagination ) {
			pagination.innerHTML = result.pagination;
		}

		loop.setAttribute( 'data-page', String( result.page ) );
		loop.setAttribute( 'data-total', String( result.total ) );
		refreshHandlers( itemsBox, nodes );
		watchInfinite( loop );

		// For widgets that do something with new posts (Blog Posts and Blog Archive animate them).
		loop.dispatchEvent( new CustomEvent( 'refraction:loop:loaded', { detail: { nodes: nodes.filter( ( node ) => 1 === node.nodeType ), append, result } } ) );
	};

	const showError = ( loop, text ) => {
		loop.querySelector( '.refraction-loop-error' )?.remove();

		if ( text ) {
			const error = document.createElement( 'p' );

			error.className = 'refraction-loop-error';
			error.setAttribute( 'role', 'alert' );
			error.textContent = text;
			loop.querySelector( '.refraction-loop-pagination' )?.before( error );
		}
	};

	/**
	 * Loads a page of the list. When the server can not be asked, `fallback` is the address that shows the same: a press
	 * always does something. Without one (the Taxonomy Filter, infinite load) the list says that it failed.
	 *
	 * @param {HTMLElement} loop     The list.
	 * @param {number}      page     Page to load.
	 * @param {boolean}     append   Add the posts, or put them in place of the ones shown.
	 * @param {string}      fallback Address to open instead.
	 */
	const load = ( loop, page, append, fallback = '' ) => {
		const current = stateOf( loop );

		if ( current.busy ) {
			// A filter chosen while the last one still loads is the one the visitor wants: it runs next.
			if ( ! append ) {
				current.next = { page, fallback };
			}

			return Promise.resolve();
		}

		current.busy = true;
		// Load More / infinite scroll keep the cards shown: Skeleton loading adds cards after them, not over them.
		loop.classList.toggle( 'is-appending', !! append );
		loop.classList.add( 'is-loading' );
		showError( loop, '' );
		loop.setAttribute( 'aria-busy', 'true' );

		return request( loop, page )
			.then( ( result ) => {
				apply( loop, result, append );
				announce( loop, append ? i18n.loaded : i18n.filtered );
			} )
			.catch( () => {
				loop.querySelectorAll( '.rf-sk-ghost' ).forEach( ( ghost ) => ghost.remove() );

				// Something newer was asked for while this failed: that one answers.
				if ( current.next ) {
					return;
				}

				if ( fallback ) {
					// The same address, perhaps with a #: only a reload opens it again.
					if ( fallback.split( '#' )[ 0 ] === window.location.href.split( '#' )[ 0 ] ) {
						window.location.reload();
					} else {
						window.location.assign( fallback );
					}
				} else {
					showError( loop, i18n.error );
				}
			} )
			.finally( () => {
				current.busy = false;
				loop.classList.remove( 'is-loading', 'is-appending' );
				loop.removeAttribute( 'aria-busy' );

				if ( current.next ) {
					const next = current.next;

					current.next = null;
					load( loop, next.page, false, next.fallback );
				}
			} );
	};

	function watchInfinite( loop ) {
		const current = stateOf( loop );

		if ( current.observer ) {
			current.observer.disconnect();
			current.observer = null;
		}

		const more = loop.querySelector( '.refraction-loop-more' );

		if ( 'infinite' !== loop.getAttribute( 'data-pagination' ) || ! more || ! window.IntersectionObserver ) {
			return;
		}

		current.observer = new IntersectionObserver( ( entries ) => {
			if ( entries.some( ( entry ) => entry.isIntersecting ) ) {
				load( loop, parseInt( more.getAttribute( 'data-page' ), 10 ), true );
			}
		}, { rootMargin: '200px' } );
		current.observer.observe( more );
	}

	const initServerList = ( loop ) => {
		if ( ! loop.getAttribute( 'data-token' ) || ! config.restUrl ) {
			return;
		}

		loop.addEventListener( 'click', ( event ) => {
			const more = event.target.closest( '.refraction-loop-more' );
			const link = event.target.closest( '.refraction-pagination a[data-page]' );

			if ( more ) {
				event.preventDefault();
				load( loop, parseInt( more.getAttribute( 'data-page' ), 10 ), true, more.href );
			} else if ( link ) {
				event.preventDefault();
				load( loop, parseInt( link.getAttribute( 'data-page' ), 10 ), false, link.href ).then( () => {
					const top = loop.getBoundingClientRect().top;

					if ( top < 0 ) {
						loop.scrollIntoView( { behavior: 'smooth', block: 'start' } );
					}
				} );
			}
		} );

		loop.addEventListener( 'keydown', ( event ) => {
			if ( ( 'Enter' === event.key || ' ' === event.key ) && event.target.matches( '.refraction-loop-more' ) ) {
				event.preventDefault();
				event.target.click();
			}
		} );

		watchInfinite( loop );
	};

	// --- Taxonomy Filter -----------------------------------------------------------------------------
	const findTarget = ( bar ) => {
		const id = bar.getAttribute( 'data-target' );

		if ( id ) {
			const wrapper = document.getElementById( id );

			if ( ! wrapper ) {
				return null;
			}

			return wrapper.matches( '.refraction-loop' ) ? wrapper : wrapper.querySelector( '.refraction-loop' );
		}

		return document.querySelector( '.refraction-loop[data-filterable="1"]' );
	};

	const initTaxonomyFilter = ( bar ) => {
		bar.addEventListener( 'click', ( event ) => {
			const button = event.target.closest( '.refraction-taxonomy-filter__item' );
			const loop = findTarget( bar );

			if ( ! button || ! loop ) {
				return;
			}

			const termId = parseInt( button.getAttribute( 'data-term-id' ), 10 ) || 0;

			bar.querySelectorAll( '.refraction-taxonomy-filter__item' ).forEach( ( item ) => {
				const active = item === button;

				item.classList.toggle( 'is-active', active );
				item.setAttribute( 'aria-pressed', active ? 'true' : 'false' );
			} );

			stateOf( loop ).filter = termId ? { taxonomy: bar.getAttribute( 'data-taxonomy' ), term_id: termId } : null;
			load( loop, 1, false );
		} );
	};

	// --- Blog Archive: filter, search and order ------------------------------------------------------
	const initBlogTools = ( loop ) => {
		const tools = loop.querySelector( '.rf-blog-tools' );

		if ( ! tools || ! loop.getAttribute( 'data-token' ) || ! config.restUrl ) {
			return;
		}

		const current = stateOf( loop );
		const id = tools.dataset.loop;
		const chips = Array.from( tools.querySelectorAll( '.rf-blog-chip' ) );
		const search = tools.querySelector( 'input[type="search"]' );
		const sort = tools.querySelector( 'select' );
		let timer = 0;

		// The page may open already filtered (a shared address): Load more goes on from there.
		const read = () => {
			const chip = chips.find( ( item ) => item.classList.contains( 'is-active' ) );
			const term = chip ? parseInt( chip.dataset.termId, 10 ) || 0 : 0;

			current.filter = term ? { taxonomy: tools.dataset.taxonomy, term_id: term } : null;
			current.sort = sort ? sort.value : '';
			current.search = search ? search.value.trim() : '';
		};

		// The address follows, so a reload, a bookmark or the way back from a post finds the same list.
		const remember = () => {
			const url = new URL( window.location.href );
			const values = { rcat: current.filter ? String( current.filter.term_id ) : '', rsort: current.sort, rfind: current.search, rpage: '' };

			Object.entries( values ).forEach( ( [ name, value ] ) => {
				if ( value ) {
					url.searchParams.set( `${ name }-${ id }`, value );
				} else {
					url.searchParams.delete( `${ name }-${ id }` );
				}
			} );
			window.history.replaceState( window.history.state, '', url );
		};

		const update = () => {
			const before = JSON.stringify( [ current.filter, current.sort, current.search ] );

			clearTimeout( timer );
			read();

			if ( before === JSON.stringify( [ current.filter, current.sort, current.search ] ) ) {
				return;
			}

			remember();
			load( loop, 1, false, window.location.href );
		};

		read();

		// Words typed or an order chosen before this script was there: the list does not show them yet.
		if ( sort ) {
			current.sort = ( sort.querySelector( 'option[selected]' ) || sort.options[ 0 ] )?.value || '';
		}

		if ( search ) {
			current.search = search.defaultValue.trim();
		}

		update();

		tools.addEventListener( 'click', ( event ) => {
			const chip = event.target.closest( '.rf-blog-chip' );

			// Ctrl, middle click: the link opens as links do.
			if ( ! chip || event.ctrlKey || event.metaKey || event.shiftKey ) {
				return;
			}

			event.preventDefault();
			chips.forEach( ( item ) => {
				item.classList.toggle( 'is-active', item === chip );

				if ( item === chip ) {
					item.setAttribute( 'aria-current', 'true' );
				} else {
					item.removeAttribute( 'aria-current' );
				}
			} );
			chip.scrollIntoView( { block: 'nearest', inline: 'center', behavior: 'smooth' } );
			update();
		} );
		tools.addEventListener( 'submit', ( event ) => {
			event.preventDefault();
			update();
		} );
		sort?.addEventListener( 'change', update );
		search?.addEventListener( 'input', () => {
			clearTimeout( timer );
			timer = setTimeout( update, 350 );
		} );

		loop.addEventListener( 'refraction:loop:loaded', ( event ) => {
			const count = tools.querySelector( '.rf-blog-count' );

			if ( count && event.detail.result.summary ) {
				count.textContent = event.detail.result.summary;
			}
		} );
	};

	// A press made before this script was there (Early_Press prints what keeps it): made again once the page's lists and
	// filters are all wired.
	let answering = 0;
	const answerEarly = () => {
		if ( window.rfLoopEarly && ! answering ) {
			answering = setTimeout( () => window.rfLoopEarly.answer(), 0 );
		}
	};

	// --- Wiring ----------------------------------------------------------------------------------------
	const register = () => {
		const frontend = window.refractionFrontend;
		const hooks = frontend.hooks;

		[ 'posts', 'archive-posts', 'loop-grid', 'portfolio', 'blog-posts', 'blog-archive' ].forEach( ( name ) => {
			hooks.addAction( `frontend/element_ready/${ name }.default`, ( $scope ) => {
				const loop = $scope[ 0 ].querySelector( '.refraction-loop' );

				if ( ! loop ) {
					return;
				}

				initBlogTools( loop );
				initServerList( loop );
				initPortfolioFilter( loop );
				watchMasonry( loop );
				answerEarly();
			} );
		} );

		hooks.addAction( 'frontend/element_ready/taxonomy-filter.default', ( $scope ) => {
			const bar = $scope[ 0 ].querySelector( '.refraction-taxonomy-filter' );

			if ( bar ) {
				initTaxonomyFilter( bar );
				answerEarly();
			}
		} );

		const Base = window.refractionModules && window.refractionModules.frontend.handlers.CarouselBase;

		if ( Base ) {
			class LoopCarousel extends Base {
				getDefaultSettings() {
					const settings = super.getDefaultSettings();

					settings.selectors.carousel = '.refraction-loop-carousel-wrapper';

					return settings;
				}
			}

			hooks.addAction( 'frontend/element_ready/loop-carousel.default', ( $element ) => {
				frontend.elementsHandler.addHandler( LoopCarousel, { $element, elementName: 'loop-carousel.default' } );
			} );
		}
	};

	if ( window.refractionFrontend && window.refractionFrontend.hooks ) {
		register();
	} else {
		$( window ).on( 'refraction/frontend/init', register );
	}
}( window.jQuery ) );

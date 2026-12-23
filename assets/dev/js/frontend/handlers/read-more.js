/**
 * The Read more / Read less button under text that is cut (Text_Display_Trait). It opens and closes the text
 * (is-text-expanded on the widget) and hides itself while the text is short enough not to be cut (is-text-short).
 * Runs for every element through the global handler, on the page and in the editor's preview.
 *
 * 0.203.0: the text can open in steps (The Text Opens: sliding, fading in, paragraph by paragraph, with a spring;
 * animejs, not for visitors who ask for less motion), Icon List items count as lines, and focus or a page search that
 * lands in the hidden part opens it. All the choices are classes on the widget (refraction-more-*).
 */
const observers = new WeakMap();
const moving = new WeakMap();

const LISTS = '.refraction-icon-list-items';
const PIECES = 'p, li, h1, h2, h3, h4, h5, h6, blockquote, figure, table, pre';

const anime = () => window.refractionVendors?.anime;
const choice = ( element, name ) => [ ...element.classList ].find( ( c ) => c.startsWith( `refraction-more-${ name }-` ) )?.slice( name.length + 17 ) || '';

/**
 * The browser's cut counts the lines of text only, and an Icon List's items are not: with a list in the text, the
 * place of the last line is measured (--rf-more-measured).
 *
 * @param {HTMLElement} element The widget.
 * @param {HTMLElement} text    The text that is cut.
 */
function measureLines( element, text ) {
	text.classList.remove( 'is-cut-measured' );

	if ( choice( element, 'by' ) || ! text.querySelector( LISTS ) ) {
		return;
	}

	const wanted = parseInt( getComputedStyle( text ).getPropertyValue( '--rf-box-lines' ), 10 ) || 3;

	text.classList.add( 'is-measuring' );

	const walker = document.createTreeWalker( text, NodeFilter.SHOW_TEXT );
	const range = document.createRange();
	const rects = [];

	while ( walker.nextNode() ) {
		if ( walker.currentNode.textContent.trim() ) {
			// The line's own box, not only its letters: half of the space between lines above and under them.
			const line = parseFloat( getComputedStyle( walker.currentNode.parentElement ).lineHeight ) || 0;

			range.selectNodeContents( walker.currentNode );
			rects.push( ...[ ...range.getClientRects() ].map( ( { top, bottom, height } ) => {
				const space = Math.max( 0, ( line - height ) / 2 );

				return { top: top - space, bottom: bottom + space, height: height + ( 2 * space ) };
			} ) );
		}
	}

	const top = text.getBoundingClientRect().top;
	let count = 0,
		bottom = -Infinity,
		cut = 0;

	rects.sort( ( a, b ) => a.top - b.top ).forEach( ( rect ) => {
		// A new line starts under the middle of the line before it.
		if ( rect.top + ( rect.height / 2 ) > bottom ) {
			count++;
			cut = count <= wanted ? rect.bottom : cut;
		} else if ( count <= wanted ) {
			cut = Math.max( cut, rect.bottom );
		}

		bottom = Math.max( bottom, rect.bottom );
	} );

	text.classList.remove( 'is-measuring' );
	text.style.setProperty( '--rf-more-measured', count > wanted ? `${ Math.ceil( cut - top ) }px` : 'none' );
	text.classList.add( 'is-cut-measured' );
}

// The pieces of the text that come into view when it opens: paragraphs, headings, list items.
function newPieces( text, from ) {
	const top = text.getBoundingClientRect().top;

	return [ ...text.querySelectorAll( PIECES ) ].filter( ( piece ) => ! piece.querySelector( PIECES ) && piece.getBoundingClientRect().top - top >= from - 4 );
}

/**
 * Moves the text between its two heights; the widget already carries the state it goes to.
 *
 * @param {HTMLElement} element The widget.
 * @param {HTMLElement} text    The text.
 * @param {number}      from    Its height before.
 * @param {number}      to      Its height after.
 * @param {string}      motion  The Text Opens.
 */
function move( element, text, from, to, motion ) {
	const opening = to > from;
	const duration = parseFloat( getComputedStyle( element ).getPropertyValue( '--rf-more-speed' ) ) || 450;
	const band = Math.min( 120, Math.abs( to - from ) );
	const before = text.style.cssText;
	const at = { t: 0 };
	const paint = () => {
		text.style.height = `${ from + ( ( to - from ) * at.t ) }px`;

		if ( 'soft' === motion ) {
			const end = ( opening ? at.t : 1 - at.t ) * band;

			text.style.maskImage = `linear-gradient(#000 calc(100% + ${ end - band }px), rgba(0, 0, 0, ${ end / band }))`;
		}
	};
	const pieces = opening && 'cascade' === motion ? newPieces( text, from ).map( ( piece ) => [ piece, piece.style.cssText ] ) : [];
	const runs = [];
	const done = () => {
		runs.forEach( ( run ) => run.pause() );
		moving.delete( element );
		element.classList.remove( 'is-text-moving' );
		text.style.cssText = before;
		pieces.forEach( ( [ piece, style ] ) => {
			piece.style.cssText = style;

			if ( ! style ) {
				piece.removeAttribute( 'style' );
			}
		} );
	};

	moving.set( element, done );
	element.classList.add( 'is-text-moving' );
	paint();

	if ( pieces.length ) {
		const each = duration / ( pieces.length + 2 );

		runs.push( anime().animate( pieces.map( ( [ piece ] ) => piece ), {
			opacity: [ 0, 1 ],
			translateY: [ 18, 0 ],
			duration: each * 3,
			delay: anime().stagger( each ),
			ease: 'outQuad',
		} ) );
	}

	runs.push( anime().animate( at, {
		t: 1,
		duration,
		ease: 'spring' === motion ? 'outBack(1.6)' : 'inOutQuad',
		onUpdate: paint,
		onComplete: done,
	} ) );
}

export default function readMore( $scope ) {
	const element = $scope?.[ 0 ];

	if ( ! element ) {
		return;
	}

	moving.get( element )?.();

	if ( ! element.classList.contains( 'refraction-box-desc-clamp' ) ) {
		observers.get( element )?.disconnect();
		element.classList.remove( 'is-text-expanded', 'is-text-short' );
		return;
	}

	const wrap = element.querySelector( '.refraction-read-more-wrap' );
	const button = wrap?.querySelector( '[aria-expanded]' );
	const text = element.querySelector( '.refraction-box-description' );

	observers.get( element )?.disconnect();

	// Open or closed is kept on the widget element, which outlives a new render of its content (the editor renders a
	// widget again when it is selected or changed). On the page it starts closed.
	const open = '1' === element.dataset.rfTextOpen && !! button;

	element.classList.toggle( 'is-text-expanded', open );
	element.classList.remove( 'is-text-short' );

	if ( ! text ) {
		return;
	}

	const isOpen = () => element.classList.contains( 'is-text-expanded' );
	const measure = () => {
		if ( isOpen() || moving.has( element ) ) {
			return;
		}

		measureLines( element, text );

		if ( ! button ) {
			return;
		}

		wrap.style.setProperty( '--rf-more-w', `${ button.offsetWidth }px` );
		text.style.setProperty( '--rf-more-w', `${ button.offsetWidth }px` );
		// The last line's height, for the button at its end.
		const line = parseFloat( getComputedStyle( text.querySelector( PIECES ) || text ).lineHeight );

		if ( line ) {
			text.style.setProperty( '--rf-more-line-h', `${ line }px` );
		}

		const short = text.scrollHeight <= text.clientHeight + 1 && ! text.querySelector( '.rf-ctx-rest' );

		element.classList.toggle( 'is-text-short', short );

		// In Edit Mode the button stays, faint, so the setting is seen to work.
		if ( window.refractionFrontend?.isEditMode?.() ) {
			wrap.title = short ? window.wp?.i18n?.__( 'Not on the site: the whole text already fits.', 'refraction' ) || 'Not on the site: the whole text already fits.' : '';
		}
	};

	if ( button ) {
		button.setAttribute( 'aria-expanded', open ? 'true' : 'false' );

		if ( ! text.id ) {
			text.id = 'rf-text-' + ( element.dataset.id || Math.random().toString( 36 ).slice( 2 ) );
		}

		button.setAttribute( 'aria-controls', text.id );
	}

	const toggle = () => {
		// Pressed again on the way: it is there at once, and goes back.
		moving.get( element )?.();

		const opening = ! isOpen();
		const motion = choice( element, 'motion' );
		const moves = motion && anime() && ! window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
		const from = text.getBoundingClientRect().height;

		element.classList.toggle( 'is-text-expanded', opening );
		element.dataset.rfTextOpen = opening ? '1' : '';
		button.setAttribute( 'aria-expanded', opening ? 'true' : 'false' );
		text.scrollTop = 0;

		if ( ! opening ) {
			measure();

			const top = element.getBoundingClientRect().top;

			if ( element.classList.contains( 'refraction-more-back-yes' ) && top < 0 ) {
				window.scrollTo( { top: window.scrollY + top - 80, behavior: moves ? 'smooth' : 'auto' } );
			}
		}

		if ( moves ) {
			const to = text.getBoundingClientRect().height;

			if ( Math.abs( to - from ) > 1 ) {
				move( element, text, from, to, motion );
			}
		}
	};

	if ( button && ! button.dataset.rfReadMore ) {
		button.dataset.rfReadMore = '1';
		button.addEventListener( 'click', ( event ) => {
			event.preventDefault();
			toggle();
		} );

		// The Button widget's button is an <a>: the keyboard's own keys for a button.
		if ( 'BUTTON' !== button.tagName ) {
			button.addEventListener( 'keydown', ( event ) => {
				if ( 'Enter' === event.key || ' ' === event.key ) {
					event.preventDefault();
					toggle();
				}
			} );
		}

		// Focus on a link in the hidden part, or the browser's page search, scrolls the cut box: show it all instead.
		text.addEventListener( 'scroll', () => {
			if ( ! isOpen() && ! moving.has( element ) && text.scrollTop > 0 ) {
				toggle();
			}
		} );
	}

	measure();

	if ( 'ResizeObserver' in window ) {
		const observer = new ResizeObserver( measure );

		observer.observe( text );
		// Its paragraphs too: with a set height, larger words change them and not the text's own box.
		[ ...text.children ].forEach( ( child ) => observer.observe( child ) );

		if ( button ) {
			observer.observe( button );
		}

		observers.set( element, observer );
	}
}

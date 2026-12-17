/**
 * Highlight Words and the Heading's Pill Label in the editor's preview, where most widgets are drawn by their JS
 * templates (the site gets the same markup from the server, modules/highlight-words/classes/pure-highlight.php).
 * Same rules: one phrase per line, longest first, whole words, text only (never inside script, style, textarea or a
 * part already highlighted).
 */
( function() {
	const SKIP = [ 'SCRIPT', 'STYLE', 'TEXTAREA' ];

	function phrases( words ) {
		const list = [ ...new Set( String( words || '' ).split( /[\r\n]+/ ).map( ( w ) => w.trim() ).filter( Boolean ) ) ].slice( 0, 30 );

		return list.sort( ( a, b ) => b.length - a.length );
	}

	const escape = ( s ) => s.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' );

	const TITLE = [ 'title', 'heading', 'headline', 'name' ];
	const DESC = [ 'description', 'desc', 'content', 'text', 'subtitle', 'subheading', 'excerpt', 'caption', 'quote', 'editor' ];

	/**
	 * 'title', 'desc' or '' for an element, from the parts of its class names (split at - and _).
	 *
	 * @param {Element} el
	 */
	function kind( el ) {
		let desc = false;

		for ( const name of el.classList ) {
			const parts = name.toLowerCase().split( /[-_]+/ );

			if ( parts.some( ( p ) => TITLE.includes( p ) ) ) {
				return 'title';
			}

			desc = desc || parts.some( ( p ) => DESC.includes( p ) );
		}

		return desc ? 'desc' : '';
	}

	/**
	 * The part a text node is in: its innermost ancestor (inside root) whose class says title or description.
	 *
	 * @param {Node}    node A text node.
	 * @param {Element} root The widget.
	 */
	function partOf( node, root ) {
		for ( let el = node.parentElement; el && el !== root; el = el.parentElement ) {
			const k = kind( el );

			if ( k ) {
				return k;
			}
		}

		return '';
	}

	// Characters a page can show another way (curly quotes, dashes): each finds the others. Same as SAME in PHP.
	const SAME = [ "'\u2019\u2018\u2032", '"\u201C\u201D\u2033', '-\u2013\u2014\u2010\u2011' ];
	const WORD = /^[\p{L}\p{N}]$/u;

	/**
	 * One phrase as a pattern: any run of spaces matches any other, a character of SAME any of its group, and an end
	 * that is a letter or a number must not touch another letter or number (an end like "@" or "!" may).
	 */
	function phrasePattern( phrase ) {
		const chars = [ ...phrase ];
		let body = '';
		let space = false;

		chars.forEach( ( char ) => {
			if ( /[\s\u00a0]/u.test( char ) ) {
				body += space ? '' : '[\\s\\u00a0]+';
				space = true;
				return;
			}

			space = false;
			const group = SAME.find( ( same ) => same.includes( char ) );
			body += group ? `[${ group.replace( /[-\]\\^]/g, '\\$&' ) }]` : escape( char );
		} );

		return ( WORD.test( chars[ 0 ] ) ? '(?<![\\p{L}\\p{N}])' : '' ) + body + ( WORD.test( chars[ chars.length - 1 ] ) ? '(?![\\p{L}\\p{N}])' : '' );
	}

	const regex = ( list, flags ) => ( list.length ? new RegExp( `(${ list.map( phrasePattern ).join( '|' ) })`, flags ) : null );

	/**
	 * @param {Element}     root      The widget.
	 * @param {string}      words     Words for the title (or everywhere, without descWords).
	 * @param {string|null} descWords Words for the description, or null when the widget has one list.
	 * @param {boolean}     matchCase
	 */
	function wrap( root, words, descWords, matchCase ) {
		const flags = matchCase ? 'u' : 'iu';
		const title = phrases( words );
		const desc = null === descWords ? [] : phrases( descWords );
		const lists = null === descWords ? { '': title, title, desc: title } : { title, desc, '': phrases( [ ...title, ...desc ].join( '\n' ) ) };
		const tests = Object.fromEntries( Object.entries( lists ).map( ( [ k, l ] ) => [ k, regex( l, flags ) ] ) );
		const nodes = [];
		const walker = document.createTreeWalker( root, NodeFilter.SHOW_TEXT );

		for ( let node = walker.nextNode(); node; node = walker.nextNode() ) {
			const parent = node.parentElement;

			if ( ! parent || parent.closest( '.refraction-heading-dual' ) || SKIP.includes( parent.tagName ) ) {
				continue;
			}

			const part = null === descWords ? '' : partOf( node, root );

			if ( tests[ part ] && tests[ part ].test( node.nodeValue ) ) {
				nodes.push( [ node, lists[ part ] ] );
			}
		}

		nodes.forEach( ( [ node, list ] ) => {
			const source = regex( list, flags ).source;
			const fragment = document.createDocumentFragment();
			const parts = node.nodeValue.split( new RegExp( source, `g${ flags }` ) );

			parts.forEach( ( part, i ) => {
				if ( i % 2 ) {
					const span = document.createElement( 'span' );
					span.className = 'refraction-heading-dual rf-hl is-drawn';
					span.textContent = part;
					fragment.appendChild( span );
				} else if ( part ) {
					fragment.appendChild( document.createTextNode( part ) );
				}
			} );

			node.parentNode.replaceChild( fragment, node );
		} );
	}

	/**
	 * Widgets with parts: each list only inside the elements with its class (the innermost listed one decides).
	 *
	 * @param {Element} root      The widget.
	 * @param {Object}  lists     { class name: words }.
	 * @param {boolean} matchCase
	 */
	function wrapClasses( root, lists, matchCase ) {
		const flags = matchCase ? 'u' : 'iu';
		const names = Object.keys( lists );
		const tests = {};
		const nodes = [];

		names.forEach( ( n ) => {
			tests[ n ] = regex( phrases( lists[ n ] ), flags );
		} );

		const walker = document.createTreeWalker( root, NodeFilter.SHOW_TEXT );

		for ( let node = walker.nextNode(); node; node = walker.nextNode() ) {
			const parent = node.parentElement;

			if ( ! parent || parent.closest( '.refraction-heading-dual' ) || SKIP.includes( parent.tagName ) ) {
				continue;
			}

			let part = '';

			for ( let el = parent; el && el !== root.parentElement && ! part; el = el.parentElement ) {
				part = names.find( ( n ) => el.classList.contains( n ) ) || '';
			}

			if ( part && tests[ part ] && tests[ part ].test( node.nodeValue ) ) {
				nodes.push( [ node, part ] );
			}
		}

		nodes.forEach( ( [ node, part ] ) => {
			const fragment = document.createDocumentFragment();

			node.nodeValue.split( new RegExp( tests[ part ].source, `g${ flags }` ) ).forEach( ( piece, i ) => {
				if ( i % 2 ) {
					const span = document.createElement( 'span' );
					span.className = 'refraction-heading-dual rf-hl is-drawn';
					span.textContent = piece;
					fragment.appendChild( span );
				} else if ( piece ) {
					fragment.appendChild( document.createTextNode( piece ) );
				}
			} );

			node.parentNode.replaceChild( fragment, node );
		} );
	}

	function pill( root, settings ) {
		const title = root.querySelector( '.refraction-heading-title' );

		if ( ! title || 'yes' !== settings.rf_pill || title.querySelector( '.rf-pill__badge' ) ) {
			return;
		}

		const text = String( settings.rf_pill_badge || '' ).trim();
		const icon = settings.rf_pill_icon && settings.rf_pill_icon.value;

		if ( ! text && ! icon ) {
			return;
		}

		const badge = document.createElement( 'span' );
		badge.className = 'rf-pill__badge' + ( text ? '' : ' rf-pill__badge--icon' );

		if ( text ) {
			badge.textContent = text;
		} else if ( 'string' === typeof icon ) {
			const i = document.createElement( 'i' );
			i.className = icon;
			i.setAttribute( 'aria-hidden', 'true' );
			badge.appendChild( i );
		}

		title.insertBefore( badge, title.firstChild );
	}

	function apply( $scope ) {
		const element = $scope && $scope[ 0 ];
		const editor = window.parent && window.parent !== window ? window.parent.refraction : null;
		const container = element && editor && editor.getContainer ? editor.getContainer( element.getAttribute( 'data-id' ) ) : null;

		if ( ! container || ! container.settings ) {
			return;
		}

		const settings = container.settings.attributes || {};

		const parts = ( window.refractionHighlightParts || {} )[ String( element.getAttribute( 'data-widget_type' ) || '' ).split( '.' )[ 0 ] ];
		const lists = {};

		Object.keys( parts || {} ).forEach( ( key ) => {
			const words = settings[ 'rf_hl_part_' + key ];

			if ( words && String( words ).trim() ) {
				lists[ parts[ key ] ] = words;
			}
		} );

		const two = Object.prototype.hasOwnProperty.call( settings, 'rf_hl_desc' );

		if ( Object.keys( lists ).length ) {
			wrapClasses( element, lists, 'yes' === settings.rf_hl_case );
		} else if ( settings.rf_hl_words || ( two && settings.rf_hl_desc ) ) {
			wrap( element, settings.rf_hl_words, two ? settings.rf_hl_desc || '' : null, 'yes' === settings.rf_hl_case );
		}

		pill( element, settings );
	}

	function start( tries ) {
		const fe = window.refractionFrontend;

		if ( fe && fe.hooks ) {
			fe.hooks.addAction( 'frontend/element_ready/widget', apply );
		} else if ( tries < 100 ) {
			setTimeout( () => start( tries + 1 ), 100 );
		}
	}

	start( 0 );
}() );

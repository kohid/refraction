/**
 * The pages of a PDF, drawn with PDF.js (assets/lib/pdfjs, on this site; loaded only where a book shows a PDF). Every
 * page is an empty sheet until the book comes near it, and is let go of again when it is far away, so a long PDF does
 * not fill a phone's memory. On top of the picture: the PDF's own links, and its words for screen readers.
 */

// More drawn pages than this are let go of, the longest unused first.
const KEEP = 10;
// The most dots of one picture; iPhones draw nothing above some 16.7 million.
const MOST = 12e6;
// A page this close to the shape of the paper fills it, so no line of paper shows beside it.
const CLOSE = 0.04;

const files = new Map();
let library;

const folder = () => `${ refractionFrontendConfig.urls.assets }lib/pdfjs/`;

function engine() {
	// A module script, not import(): the build makes require() of that, which no browser has. Named .js: many servers
	// send .mjs as plain text, and a browser refuses that as a script.
	library = library || new Promise( ( resolve, reject ) => {
		const script = document.createElement( 'script' );
		script.type = 'module';
		script.src = `${ folder() }pdf.min.js`;
		script.onload = () => {
			const pdf = window.pdfjsLib;

			if ( pdf ) {
				pdf.GlobalWorkerOptions.workerSrc = `${ folder() }pdf.worker.min.js`;
				resolve( pdf );
			} else {
				script.onerror();
			}
		};
		script.onerror = () => {
			library = null;
			script.remove();
			reject( new Error( 'PDF.js did not load.' ) );
		};
		document.head.append( script );
	} );

	return library;
}

// A file is read once, for every book that shows it and every time the editor draws the widget again.
function read( url ) {
	if ( ! files.has( url ) ) {
		const file = engine().then( ( pdf ) => pdf.getDocument( {
			url,
			cMapUrl: `${ folder() }cmaps/`,
			cMapPacked: true,
			standardFontDataUrl: `${ folder() }standard_fonts/`,
			wasmUrl: `${ folder() }wasm/`,
			iccUrl: `${ folder() }iccs/`,
			isEvalSupported: false,
		} ).promise );

		file.catch( () => files.delete( url ) );
		files.set( url, file );
	}

	return files.get( url );
}

export default class PdfPages {
	/**
	 * @param {HTMLElement} box   Where the sheets go.
	 * @param {string}      url   The PDF.
	 * @param {string}      label A sheet's name for screen readers, {a} is its number.
	 */
	constructor( box, url, label ) {
		this.box = box;
		this.url = url;
		this.label = label;
		this.drawn = new Map();
		this.closed = false;
	}

	/** Makes the sheets. Gives the shape (width for each height of 1) of the first page. */
	async open() {
		this.file = await read( this.url );

		const first = await this.file.getPage( 1 );
		const { width, height } = first.getViewport( { scale: 1 } );

		if ( ! this.closed ) {
			this.box.replaceChildren( ...Array.from( { length: this.file.numPages }, ( _, i ) => {
				const sheet = document.createElement( 'div' );
				sheet.className = 'rf-bk__page rf-bk__sheet';
				sheet.setAttribute( 'role', 'group' );
				sheet.setAttribute( 'aria-label', String( this.label || '' ).replace( '{a}', i + 1 ) );

				return sheet;
			} ) );
		}

		return width / height;
	}

	/**
	 * Draws these pages, the first ones first, and forgets those not needed for longest.
	 *
	 * @param {number[]} wanted Pages from 0.
	 */
	show( wanted ) {
		wanted.forEach( ( index ) => {
			const was = this.drawn.get( index );

			// Last in the list is last used.
			this.drawn.delete( index );
			this.drawn.set( index, was || {} );
		} );

		[ ...this.drawn.keys() ].slice( 0, Math.max( 0, this.drawn.size - Math.max( KEEP, wanted.length ) ) ).forEach( ( index ) => this.drop( index ) );

		// One after another: the page being read comes first.
		this.queue = wanted;
		this.work();
	}

	async work() {
		if ( this.busy ) {
			return;
		}

		this.busy = true;

		while ( this.queue?.length && ! this.closed ) {
			const [ index, ...rest ] = this.queue;

			this.queue = rest;

			try {
				await this.draw( index );
			} catch ( error ) {
				// One broken page stays empty paper; the others go on.
				if ( ! this.closed && 'RenderingCancelledException' !== error?.name ) {
					window.console.warn( `Flip Book: page ${ index + 1 } of the PDF could not be drawn.`, error );
				}
			}
		}

		this.busy = false;
	}

	async draw( index ) {
		const sheet = this.box.children[ index ];
		const state = this.drawn.get( index );

		if ( ! sheet || ! state ) {
			return;
		}

		const page = await this.file.getPage( index + 1 );
		const room = { w: sheet.clientWidth, h: sheet.clientHeight };

		if ( ! room.w || ! room.h || this.closed ) {
			return;
		}

		const flat = page.getViewport( { scale: 1 } );
		const shape = flat.width / flat.height;
		const paper = room.w / room.h;
		const fills = Math.abs( ( shape / paper ) - 1 ) < CLOSE;
		const share = {
			w: fills || shape > paper ? 1 : shape / paper,
			h: fills || shape < paper ? 1 : paper / shape,
		};
		const dots = Math.min( 2.5, Math.max( 1, window.devicePixelRatio || 1 ) );
		let scale = room.w * share.w * dots / flat.width;

		scale = Math.min( scale, Math.sqrt( MOST / ( flat.width * flat.height ) ) );

		// Its place on the paper follows at once; the picture is only drawn again when it would look soft.
		if ( state.print ) {
			state.print.style.width = `${ 100 * share.w }%`;
			state.print.style.height = `${ 100 * share.h }%`;

			if ( scale <= state.scale * 1.08 && scale > state.scale * 0.4 ) {
				return;
			}
		}

		const viewport = page.getViewport( { scale } );
		const canvas = document.createElement( 'canvas' );
		canvas.width = Math.max( 1, Math.round( viewport.width ) );
		canvas.height = Math.max( 1, Math.round( viewport.height ) );
		canvas.setAttribute( 'aria-hidden', 'true' );

		this.task = page.render( { canvas, viewport } );
		await this.task.promise;
		this.task = null;

		if ( this.closed || this.drawn.get( index ) !== state ) {
			return;
		}

		if ( state.print ) {
			state.print.querySelector( 'canvas' ).replaceWith( canvas );
		} else {
			const print = document.createElement( 'div' );
			print.className = 'rf-bk__print';
			print.style.width = `${ 100 * share.w }%`;
			print.style.height = `${ 100 * share.h }%`;
			print.append( canvas );
			sheet.replaceChildren( print );
			state.print = print;
			// Without them the page is still there to read.
			this.words( page, print ).catch( () => {} );
			this.links( page, flat, print ).catch( () => {} );
		}

		state.scale = scale;
		sheet.classList.add( 'is-drawn' );
	}

	// What is written on the page, for screen readers.
	async words( page, print ) {
		const { items } = await page.getTextContent();
		const text = items.map( ( item ) => ( item.str || '' ) + ( item.hasEOL ? ' ' : '' ) ).join( '' ).trim();

		if ( text ) {
			const words = document.createElement( 'p' );
			words.className = 'refraction-screen-only';
			words.textContent = text;
			print.append( words );
		}
	}

	// The PDF's links: addresses open in a new tab, places in the PDF turn to their page (#page-3, as on any page).
	async links( page, flat, print ) {
		const found = ( await page.getAnnotations( { intent: 'display' } ) ).filter( ( one ) => 'Link' === one.subtype );

		for ( const one of found ) {
			const inside = one.url ? 0 : await this.pageOf( one.dest );

			if ( ! one.url && ! inside ) {
				continue;
			}

			const [ x1, y1 ] = flat.convertToViewportPoint( one.rect[ 0 ], one.rect[ 1 ] );
			const [ x2, y2 ] = flat.convertToViewportPoint( one.rect[ 2 ], one.rect[ 3 ] );
			const link = document.createElement( 'a' );
			link.className = 'rf-bk__link';
			link.href = one.url || `#page-${ inside }`;
			link.setAttribute( 'aria-label', one.contentsObj?.str || one.url || String( this.label || '' ).replace( '{a}', inside ) );
			link.style.cssText = `left:${ 100 * Math.min( x1, x2 ) / flat.width }%;top:${ 100 * Math.min( y1, y2 ) / flat.height }%;width:${ 100 * Math.abs( x2 - x1 ) / flat.width }%;height:${ 100 * Math.abs( y2 - y1 ) / flat.height }%`;

			if ( one.url ) {
				link.target = '_blank';
				link.rel = 'noopener noreferrer';
			}

			print.append( link );
		}
	}

	// The page number (from 1) a place in the PDF is on, or 0.
	async pageOf( dest ) {
		try {
			const [ place ] = ( 'string' === typeof dest ? await this.file.getDestination( dest ) : dest ) || [];

			if ( Number.isInteger( place ) ) {
				return place + 1;
			}

			return place ? await this.file.getPageIndex( place ) + 1 : 0;
		} catch ( error ) {
			return 0;
		}
	}

	drop( index ) {
		const sheet = this.box.children[ index ];

		this.drawn.delete( index );

		if ( sheet ) {
			// Safari frees a picture's memory once it has no size.
			sheet.querySelectorAll( 'canvas' ).forEach( ( canvas ) => {
				canvas.width = canvas.height = 0;
			} );
			sheet.replaceChildren();
			sheet.classList.remove( 'is-drawn' );
		}
	}

	close() {
		this.closed = true;
		this.queue = null;
		this.task?.cancel();
		[ ...this.drawn.keys() ].forEach( ( index ) => this.drop( index ) );
	}
}

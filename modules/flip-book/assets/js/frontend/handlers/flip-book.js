import Base from 'refraction-frontend/handlers/base';
import { animate } from 'animejs';
import { facesOf, stopsOf, stopOf, seenAt, isStiff, isBoard, foldOf, askedPage, dragShare } from '../book-sums';
import { paperSound } from '../paper-sound';
import PdfPages from '../pdf-pages';

const RINGS = 13;
// A turn longer than this many leaves starts nearer to where it ends.
const LONGEST = 5;
// Narrower than this and the steps of the page bar cannot be hit: it becomes a slider.
const STEP_WIDTH = 9;
const NO_DRAG = 'input, textarea, select, option, label, iframe, [contenteditable], .swiper, [data-no-turn]';
const PRESSABLE = 'a, button, summary, [role="button"]';
const DARK = '20, 16, 8';

const px = ( n ) => `${ n.toFixed( 2 ) }px`;
const polygon = ( points ) => `polygon(${ points.length ? points.map( ( p ) => `${ px( p[ 0 ] ) } ${ px( p[ 1 ] ) }` ).join( ', ' ) : '0 0' })`;

/**
 * Flip Book (0.212.0). One state draws everything: `at`, the stop the book lies open at, and `turn`, the leaf on its way
 * ({ leaf, x, y, corner }: x goes from the page's width, not turned, to minus that, turned). A finger, the buttons, the
 * keys and the lifted corner all only move `turn` and draw() it.
 *
 * In Edit Mode the book follows the page chosen in the panel and does not turn under the mouse, so widgets on it can be
 * picked and moved.
 */
export default class FlipBook extends Base {
	getDefaultSettings() {
		return { selectors: { root: '.rf-bk' } };
	}

	getDefaultElements() {
		const root = this.$element[ 0 ].querySelector( this.getSettings( 'selectors' ).root );
		const find = ( name ) => root?.querySelector( `.rf-bk__${ name }` );

		return {
			root,
			stage: find( 'stage' ),
			size: find( 'size' ),
			book: find( 'book' ),
			pages: find( 'pages' ),
			sheets: find( 'sheets' ),
			note: find( 'note' ),
			blank: find( 'blank' ),
			over: find( 'over' ),
			say: find( 'say' ),
			// Beside the stage, so never the ones of a book on a page.
			...Object.fromEntries( [ 'prev', 'next', 'bar' ].map( ( name ) => [ name, root?.querySelector( `:scope > .rf-bk__${ name }` ) ] ) ),
			...Object.fromEntries( [ 'number', 'play', 'full' ].map( ( name ) => [ name, root?.querySelector( `:scope > .rf-bk__tools > .rf-bk__${ name }` ) ] ) ),
		};
	}

	readOptions() {
		const s = this.getElementSettings();
		const on = ( key ) => 'yes' === s[ key ];
		const live = ! this.isEdit;

		return {
			look: [ 'hard', 'soft', 'ring' ].includes( s.look ) ? s.look : 'hard',
			time: 1000 * Math.min( 5, Math.max( 0.1, Number( s.speed?.size ) || 0.9 ) ),
			drag: live && on( 'drag' ),
			peek: live && on( 'peek' ) && 'ring' !== s.look,
			hint: live && on( 'hint' ),
			sound: on( 'sound' ),
			autoplay: live && on( 'autoplay' ),
			interval: 1000 * Math.max( 1, Number( s.interval ) || 5 ),
			loop: on( 'loop' ),
			bar: s.bar || 'steps',
			number: s.number || 'words',
			start: Math.max( 0, ( Number( s.start_page ) || 1 ) - 1 ),
			name: String( s.link_name || '' ).trim().replace( /^#/, '' ),
		};
	}

	onInit( ...args ) {
		super.onInit( ...args );

		const { root, over } = this.elements;

		if ( ! root ) {
			return;
		}

		this.opts = this.readOptions();
		this.isPdf = 'pdf' in root.dataset;
		this.calm = window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
		this.words = JSON.parse( root.dataset.words || '{}' );
		this.at = 0;
		this.turn = null;
		this.target = null;
		this.cleanups = [];
		this.veils = new Map();

		// Drawn here, so the page's HTML holds only the pages.
		over.innerHTML = `<div class="rf-bk__ground"></div><div class="rf-bk__board is-left"></div><div class="rf-bk__board"></div><div class="rf-bk__edge"></div><div class="rf-bk__edge"></div><div class="rf-bk__flap" hidden></div><div class="rf-bk__rings">${ '<b></b>'.repeat( RINGS ) }</div>`;
		[ this.ground, this.boardLeft, this.boardRight, this.edgeLeft, this.edgeRight, this.flap ] = over.children;

		this.watch();

		if ( ! this.isPdf ) {
			this.begin();
			return;
		}

		// Edit Mode, no file chosen yet: the note in the book says what to do.
		if ( ! root.dataset.pdf ) {
			return;
		}

		// A PDF is not fetched before the book is near, or a link asks for a page of it.
		if ( this.isEdit || askedPage( window.location.hash, this.opts.name, false ) >= 0 ) {
			this.openPdf( root.dataset.pdf );
			return;
		}

		const near = new IntersectionObserver( ( [ entry ] ) => {
			if ( entry.isIntersecting ) {
				near.disconnect();
				this.openPdf( root.dataset.pdf );
			}
		}, { rootMargin: '800px 0px' } );
		near.observe( root );
		this.cleanups.push( () => near.disconnect() );
	}

	async openPdf( url ) {
		if ( this.pdf ) {
			return;
		}

		const { root, note, sheets } = this.elements;
		const pdf = new PdfPages( sheets, url, this.words.page );

		this.pdf = pdf;
		this.cleanups.push( () => pdf.close() );

		try {
			const shape = await pdf.open();

			if ( pdf.closed ) {
				return;
			}

			this.fitShape( shape );
			note.hidden = true;
			this.begin();
			this.welcome();
		} catch ( error ) {
			if ( ! pdf.closed ) {
				root.classList.add( 'is-failed' );
				note.querySelector( '.rf-bk__note-words' ).textContent = this.words[ 'PasswordException' === error?.name ? 'locked' : 'failed' ];
			}
		}
	}

	/**
	 * The book takes the shape of the PDF's first page. Edit Mode keeps it with the widget, so on the site the book has
	 * its shape before the PDF is there and nothing moves.
	 *
	 * @param {number} shape
	 */
	fitShape( shape ) {
		const kept = this.getElementSettings();

		if ( 'yes' !== kept.pdf_shape || Math.abs( ( Number( kept.pdf_ratio ) || 0 ) - shape ) < 0.002 ) {
			return;
		}

		const ratio = shape.toFixed( 4 );

		this.elements.root.style.setProperty( '--rf-bk-ratio', ratio );

		if ( ! this.isEdit ) {
			return;
		}

		const editor = window.parent;
		const container = editor.refraction?.getContainer?.( this.getID() );

		if ( container ) {
			editor.$e.internal( 'document/elements/set-settings', { container, settings: { pdf_ratio: ratio }, options: { external: true } } );
			editor.$e.internal( 'document/save/set-is-modified', { status: true } );
		}
	}

	// The pages are there: the book opens.
	begin() {
		this.collect();

		const remembered = this.isEdit ? this.getEditSettings( 'activeItemIndex' ) : 0;
		this.page = remembered ? remembered - 1 : this.opts.start;

		this.measure();

		if ( ! this.isEdit ) {
			const asked = this.asked ?? this.pageOf( window.location.hash, false );

			if ( asked >= 0 && this.stops ) {
				this.page = asked;
				this.measure();
				this.elements.stage.scrollIntoView( { block: 'center' } );
			}
		}
	}

	// The page containers, or the PDF's sheets, as they are now.
	collect() {
		this.pages = this.isPdf ? Array.from( this.elements.sheets.children ) : Array.from( this.elements.pages.children ).filter( ( el ) => el.classList.contains( 'refraction-element' ) );
		this.pages.forEach( ( page, i ) => {
			page.classList.add( 'rf-bk__page' );
			page.classList.toggle( 'is-cover', 0 === i || i === this.pages.length - 1 );
		} );
		this.veils.forEach( ( veil, page ) => {
			if ( ! page.isConnected ) {
				veil.remove();
				this.veils.delete( page );
			}
		} );
	}

	// An event listener that goes with the widget.
	hear( target, names, run, options ) {
		names.split( ' ' ).forEach( ( name ) => {
			target.addEventListener( name, run, options );
			this.cleanups.push( () => target.removeEventListener( name, run, options ) );
		} );
	}

	watch() {
		const { root, stage, size, pages, prev, next, bar, play, full } = this.elements;

		const resized = new ResizeObserver( () => this.measure() );
		resized.observe( size );
		this.cleanups.push( () => resized.disconnect() );

		if ( bar ) {
			const barResized = new ResizeObserver( () => this.drawBar() );
			barResized.observe( bar );
			this.cleanups.push( () => barResized.disconnect() );
		}

		if ( prev ) {
			this.hear( prev, 'click', () => this.step( -1 ) );
			this.hear( next, 'click', () => this.step( 1 ) );
		}

		if ( bar ) {
			this.hear( bar, 'click', ( e ) => {
				const button = e.target.closest( '.rf-bk__step' );

				if ( button ) {
					this.goTo( Number( button.dataset.at ) );
				}
			} );
			this.hear( bar, 'input', ( e ) => this.goTo( Number( e.target.value ) ) );
		}

		this.hear( root, 'keydown', ( e ) => this.onKey( e ) );
		this.hear( document, 'click', ( e ) => this.onLink( e ) );

		if ( full ) {
			this.hear( full, 'click', () => this.toggleFull() );
			this.hear( document, 'fullscreenchange', () => this.showFull( document.fullscreenElement === root ) );
		}

		if ( this.isEdit ) {
			const changed = new MutationObserver( () => {
				clearTimeout( this.rebuild );
				this.rebuild = setTimeout( () => {
					this.stopTurn();
					this.collect();
					this.measure();
				}, 40 );
			} );
			changed.observe( pages, { childList: true } );
			this.hearSettings();
			this.cleanups.push( () => changed.disconnect() );

			return;
		}

		this.hear( window, 'hashchange', () => this.openAddress( window.location.hash, null ) );

		if ( this.opts.drag ) {
			stage.classList.add( 'is-drag' );
			this.hear( stage, 'pointerdown', ( e ) => this.onDown( e ) );
			this.hear( window, 'pointermove', ( e ) => this.onMove( e ) );
			this.hear( window, 'pointerup', ( e ) => this.onUp( e ) );
			this.hear( window, 'pointercancel', ( e ) => this.onUp( e, true ) );
			this.hear( stage, 'dragstart', ( e ) => {
				if ( ! e.target.closest?.( '[draggable="true"]' ) ) {
					e.preventDefault();
				}
			} );
		}

		if ( this.opts.peek ) {
			this.hear( stage, 'pointermove', ( e ) => 'mouse' === e.pointerType && ! this.grip && this.peek( this.local( e ) ) );
			this.hear( stage, 'pointerleave', () => this.unpeek() );
		}

		if ( this.opts.autoplay && play ) {
			this.playing = ! this.calm;
			this.hear( play, 'click', () => {
				this.playing = ! this.playing;
				this.showPlay();
				this.schedule();
			} );
			this.hear( root, 'pointerenter pointerleave', ( e ) => {
				this.held = 'pointerenter' === e.type && 'mouse' === e.pointerType;
				this.schedule();
			} );
			this.hear( root, 'focusin focusout', ( e ) => {
				this.used = 'focusin' === e.type && ! e.target.closest( '.rf-bk__play' );
				this.schedule();
			} );
			this.showPlay();
		}

		const seen = new IntersectionObserver( ( [ entry ] ) => {
			this.inView = entry.isIntersecting;
			this.schedule();
			this.welcome();
		}, { threshold: 0.45 } );
		seen.observe( stage );
		this.cleanups.push( () => seen.disconnect() );
	}

	// Shows once that pages turn: the first time the book is seen, with its pages in it.
	welcome() {
		if ( this.inView && this.stops && this.opts.hint && ! this.hinted ) {
			this.hinted = true;
			this.hintTimer = setTimeout( () => this.hint(), 700 );
		}
	}

	// ---------------------------------------------------------------- sizes

	get last() {
		return Math.max( 0, this.stops - 1 );
	}

	measure() {
		const { root, size, book } = this.elements;
		const width = size.clientWidth;
		const height = size.clientHeight;

		// In a closed tab or popup, or while a PDF is on its way: again once there is something to lay out.
		if ( ! width || ! height || ( this.isPdf && ! this.pages?.length ) ) {
			return;
		}

		const style = getComputedStyle( size );

		// Measured while turning: it is where it was going.
		if ( null !== ( this.target ?? null ) ) {
			this.page = seenAt( this.faces, this.target, this.one )[ 0 ] ?? this.page;
		}

		this.stopTurn();
		this.one = 1 === Number( style.getPropertyValue( '--rf-bk-n' ) );
		this.width = this.one ? width : width / 2;
		this.height = height;
		this.faces = facesOf( this.pages.length, this.one );
		this.stops = stopsOf( this.faces, this.one );
		this.at = stopOf( this.faces, Math.min( this.page, this.pages.length - 1 ), this.one );

		const rim = parseFloat( getComputedStyle( root ).getPropertyValue( '--rf-bk-rim' ) );
		this.rim = 'hard' === this.opts.look && ! this.one ? Math.min( this.width / 4, rim >= 0 ? rim : 9 ) : 0;

		[ 'hard', 'soft', 'ring' ].forEach( ( look ) => root.classList.toggle( `rf-bk--${ look }`, look === this.opts.look ) );
		this.pages.forEach( ( page, i ) => {
			const box = this.boxOf( this.faces.indexOf( i ) );
			page.style.width = px( box.w );
			page.style.height = px( box.h );
		} );
		book.style.width = '0';
		root.classList.add( 'is-ready' );

		this.drawBar();
		this.arrived();
	}

	// The size of a face: inside pages are smaller than the boards they are bound in.
	boxOf( face ) {
		const whole = this.one || ! this.rim || face < 0 || isBoard( this.opts.look, face, this.faces.length, this.one );

		return whole ? { w: this.width, h: this.height, y: 0 } : { w: this.width - this.rim, h: this.height - ( 2 * this.rim ), y: this.rim };
	}

	stiff( leaf ) {
		return isStiff( this.opts.look, leaf, this.stops, this.one );
	}

	// ---------------------------------------------------------------- drawing

	// The part of the book drawn over a page, moved and cut exactly like it.
	veilOf( page ) {
		if ( ! this.veils.has( page ) ) {
			const veil = document.createElement( 'div' );
			veil.className = 'rf-bk__veil';
			veil.innerHTML = '<i class="rf-bk__bind"></i><i class="rf-bk__shade"></i>';
			this.elements.over.append( veil );
			this.veils.set( page, veil );
		}

		return this.veils.get( page );
	}

	/**
	 * Lays a face down on its side of the spine; the caller may then lift it with place().
	 *
	 * @param {number}  face  Which one; -1 is the plain back of a page shown one at a time.
	 * @param {boolean} left  On the left of the spine.
	 * @param {number}  level Over or under the others.
	 */
	lay( face, left, level ) {
		const page = this.pages[ this.faces[ face ] ] || this.elements.blank;
		const box = this.boxOf( face );
		const veil = this.veilOf( page );
		const sheet = { ...box, page, veil, shade: veil.lastElementChild, left };

		this.drawn.add( page );
		page.classList.add( 'is-on' );
		veil.hidden = false;
		veil.classList.toggle( 'is-board', 0 === face || face === this.faces.length - 1 );
		// Paper glued on the inside of a cover leaves the cover's edge free.
		page.classList.toggle( 'is-lining', !! this.rim && ( 1 === face || face === this.faces.length - 2 ) );
		sheet.shade.style.cssText = '';
		[ page, veil ].forEach( ( el, i ) => {
			el.classList.toggle( 'is-left', left );
			el.style.width = px( box.w );
			el.style.height = px( box.h );
			el.style.zIndex = level + i;
		} );
		this.place( sheet, `translate(${ px( left ? -box.w : 0 ) }, ${ px( box.y ) })` );

		return sheet;
	}

	place( sheet, transform, { clip = '', origin = '' } = {} ) {
		[ sheet.page, sheet.veil ].forEach( ( el ) => {
			el.style.transform = transform;
			el.style.transformOrigin = origin;
			el.style.clipPath = clip;
		} );
	}

	// An even shade over a whole face.
	dim( sheet, background, strength ) {
		sheet.shade.style.cssText = `background:${ background };--rf-bk-k:${ strength.toFixed( 3 ) }`;
	}

	// A shade along a fold, from the fold into the page.
	strip( sheet, from, normal, width, stops ) {
		const h = this.height;
		sheet.shade.style.cssText = `inset:auto;left:0;top:0;width:${ px( width ) };height:${ px( h * 4 ) };transform-origin:0 50%;transform:translate(${ px( from[ 0 ] ) }, ${ px( from[ 1 ] - ( h * 2 ) ) }) rotate(${ Math.atan2( normal[ 1 ], normal[ 0 ] ) }rad);background:linear-gradient(90deg, ${ stops });--rf-bk-k:1`;
	}

	draw() {
		if ( ! this.stops ) {
			return;
		}

		const { book, blank } = this.elements;
		const { one, turn, width: w } = this;
		const faces = this.faces.length;
		const leaf = turn ? turn.leaf : this.at;
		const front = one ? leaf : 2 * leaf;
		const under = one ? leaf + 1 : front + 2;
		const left = one ? -1 : front - 1;
		const right = turn ? under : front;
		const before = this.drawn || new Set();

		this.drawn = new Set();
		this.flap.hidden = true;

		const onLeft = left >= 0 && this.lay( left, true, 5 );
		const onRight = right < faces && this.lay( right, false, 5 );

		if ( turn ) {
			const sides = { front, back: one ? -1 : front + 1, under: onRight };

			if ( this.stiff( leaf ) ) {
				this.drawBoard( sides );
			} else {
				this.drawFold( sides );
			}
		}

		before.forEach( ( page ) => {
			if ( ! this.drawn.has( page ) ) {
				page.classList.remove( 'is-on' );
				page.style.transform = page.style.clipPath = page.style.zIndex = '';
				this.veils.get( page ).hidden = true;
			}
		} );

		this.drawStack( leaf, onLeft, onRight );

		// A closed book is one page wide: it lies in the middle and moves over as it opens.
		const turned = turn ? ( 1 - ( turn.x / w ) ) / 2 : 0;
		let shift = 0;

		if ( one || ( ! turn && 0 === this.at ) ) {
			shift = -w / 2;
		} else if ( ! turn ) {
			shift = this.at === this.last ? w / 2 : 0;
		} else {
			shift = ( 0 === leaf ? -w / 2 * ( 1 - turned ) : 0 ) + ( leaf === this.last - 1 ? w / 2 * turned : 0 );
		}

		book.style.transform = `translateX(${ px( shift ) })`;
		book.classList.toggle( 'is-turning', !! turn );
		blank.classList.toggle( 'is-on', this.drawn.has( blank ) );
	}

	// A stiff sheet swings around the spine.
	drawBoard( { front, back, under } ) {
		const angle = Math.acos( Math.max( -1, Math.min( 1, this.turn.x / this.width ) ) );
		const swing = ( sheet, turn, origin ) => this.place( sheet, `translate(${ px( sheet.left ? -sheet.w : 0 ) }, ${ px( sheet.y ) }) perspective(2400px) rotateY(${ turn }rad)`, { origin } );

		if ( angle < Math.PI / 2 ) {
			const sheet = this.lay( front, false, 20 );
			swing( sheet, -angle, '0 50%' );
			this.dim( sheet, `rgb(${ DARK })`, Math.sin( angle ) * 0.35 );
		} else {
			const sheet = this.lay( back, true, 20 );
			swing( sheet, Math.PI - angle, '100% 50%' );
			this.dim( sheet, '#fff', Math.sin( angle ) * 0.25 );
		}

		if ( under ) {
			this.dim( under, `linear-gradient(90deg, rgb(${ DARK }), rgba(${ DARK }, .33))`, Math.max( 0, Math.cos( angle ) ) * 0.4 );
		}
	}

	// Paper folds back along a line that follows the finger.
	drawFold( { front, back, under } ) {
		const sheet = this.lay( front, false, 10 );
		const { w, h, y } = sheet;
		const fold = foldOf( { w, h, x: this.turn.x * w / this.width, y: this.turn.y * h / this.height, corner: this.turn.corner } );

		if ( ! fold ) {
			return;
		}

		const { normal: n, middle, length, matrix: m } = fold;
		const moved = ( dx, dy ) => `matrix(${ [ ...m.slice( 0, 4 ), m[ 4 ] + dx, m[ 5 ] + y + dy ].map( ( v ) => v.toFixed( 5 ) ).join( ', ' ) })`;
		const clip = polygon( fold.flap );

		this.place( sheet, `translate(0px, ${ px( y ) })`, { clip: polygon( fold.front ) } );

		const over = this.lay( back, true, 20 );
		[ over.page, over.veil ].forEach( ( el ) => {
			el.style.width = px( w );
			el.style.height = px( h );
		} );
		this.place( over, moved( 0, 0 ), { clip } );
		this.strip( over, [ w - middle[ 0 ], middle[ 1 ] ], [ -n[ 0 ], n[ 1 ] ], Math.min( w * 0.55, ( length / 2 ) + 8 ), `rgba(${ DARK }, .33), rgba(255, 255, 255, .44) 22%, rgba(${ DARK }, .15) 55%, rgba(${ DARK }, 0)` );

		this.flap.hidden = false;
		this.flap.style.cssText = `width:${ px( w ) };height:${ px( h ) };transform:${ moved( -7 * n[ 0 ], 7 ) };clip-path:${ clip }`;

		if ( under ) {
			this.strip( under, middle, n, Math.min( w * 0.3, length * 0.35 ), `rgba(${ DARK }, .5), rgba(${ DARK }, 0)` );
		}
	}

	// The shadow under the book and the edges of the paper still to read and already read.
	drawStack( leaf, onLeft, onRight ) {
		const { width: w, height: h, rim } = this;
		const from = onLeft ? -w : 0;
		const to = onRight ? w : 0;
		const inside = Math.max( 1, this.last - 2 );
		const most = `min(var(--rf-bk-edges, 12px), ${ ( inside * 1.6 ).toFixed( 1 ) }px)`;

		// Inside pages lie on the cover, wider than they are by its edge.
		[ [ this.boardLeft, rim && onLeft, -w ], [ this.boardRight, rim && onRight, 0 ] ].forEach( ( [ board, on, x ] ) => {
			board.hidden = ! on;
			board.style.cssText = `width:${ px( w ) };height:${ px( h ) };transform:translateX(${ px( x ) })`;
		} );

		this.ground.style.cssText = `width:${ px( to - from ) };height:${ px( h ) };transform:translateX(${ px( from ) })`;

		[ [ this.edgeLeft, leaf - 1, -1 ], [ this.edgeRight, this.last - leaf - 1, 1 ] ].forEach( ( [ edge, leaves, side ] ) => {
			const share = Math.min( 1, Math.max( 0, leaves ) / inside );
			edge.hidden = this.one || 'ring' === this.opts.look || ! share;
			edge.style.cssText = edge.hidden ? '' : `width:calc(${ most } * ${ share.toFixed( 3 ) });height:${ px( h - ( 2 * rim ) ) };top:${ px( rim ) };${ side < 0 ? `left:auto;right:${ px( w - rim ) }` : `left:${ px( w - rim ) }` }`;
		} );
	}

	// Once the book lies still: what can be reached, and what is said.
	arrived() {
		const { stage, prev, next, bar, number, say } = this.elements;
		const seen = this.stops ? seenAt( this.faces, this.at, this.one ) : [];

		this.draw();

		if ( ! this.isEdit ) {
			const focused = this.pages.find( ( page, i ) => ! seen.includes( i ) && page.contains( stage.ownerDocument.activeElement ) );

			if ( focused ) {
				stage.focus( { preventScroll: true } );
			}

			this.pages.forEach( ( page, i ) => {
				page.inert = ! seen.includes( i );
			} );
		}

		// Not `disabled`: that would drop the focus of somebody turning pages with the keyboard.
		prev?.setAttribute( 'aria-disabled', String( 0 === this.at ) );
		next?.setAttribute( 'aria-disabled', String( this.at >= this.last ) );

		// The page asked for, else the first of the two.
		if ( seen.includes( this.wanted ) ) {
			this.page = this.wanted;
		} else if ( ! seen.includes( this.page ) && seen.length ) {
			this.page = seen[ 0 ];
		}

		const sentence = this.sentence( seen, 'Of' );

		if ( say && this.stops ) {
			say.setAttribute( 'aria-live', this.playing ? 'off' : 'polite' );
			if ( say.textContent !== sentence ) {
				say.textContent = sentence;
			}
		}

		if ( number ) {
			number.textContent = 'short' === this.opts.number ? `${ seen.map( ( i ) => i + 1 ).join( '-' ) } / ${ this.pages.length }` : sentence;
		}

		if ( bar ) {
			bar.querySelectorAll( '.rf-bk__step' ).forEach( ( step, i ) => {
				if ( i === this.at ) {
					step.setAttribute( 'aria-current', 'page' );
				} else {
					step.removeAttribute( 'aria-current' );
				}
			} );

			const slider = bar.querySelector( '.rf-bk__slider' );

			if ( slider ) {
				slider.value = this.at;
				slider.setAttribute( 'aria-valuetext', sentence );
				slider.style.setProperty( '--rf-bk-at', `${ 100 * this.at / Math.max( 1, this.last ) }%` );
			}
		}

		this.remember();
		this.schedule();
		this.print();
	}

	// The PDF's pages in view and those next to them, where the book is and where it is going.
	print() {
		if ( ! this.pdf || ! this.stops ) {
			return;
		}

		const goal = this.target ?? this.at;
		const near = [ goal, goal + 1, goal - 1, this.at, this.at + 1, this.at - 1 ].filter( ( stop ) => stop >= 0 && stop <= this.last );

		this.pdf.show( [ ...new Set( near.flatMap( ( stop ) => seenAt( this.faces, stop, this.one ) ) ) ] );
	}

	/**
	 * What the pages at a stop are called.
	 *
	 * @param {number[]} seen
	 * @param {string}   form 'Of' with the number of pages, '' without.
	 */
	sentence( seen, form = '' ) {
		const [ a, b ] = seen;
		const count = this.pages.length;

		if ( undefined === a ) {
			return '';
		}

		let words = this.words[ `${ undefined === b ? 'page' : 'pages' }${ form }` ];

		if ( undefined === b && count > 2 && ( 0 === a || a === count - 1 ) ) {
			words = this.words[ a ? 'back' : 'front' ];
		}

		return String( words || '' ).replace( '{a}', a + 1 ).replace( '{b}', b + 1 ).replace( '{n}', count );
	}

	drawBar() {
		const { bar } = this.elements;

		if ( ! bar || ! this.stops ) {
			return;
		}

		const room = bar.clientWidth / this.stops;
		const kind = 'slider' === this.opts.bar || room < STEP_WIDTH ? 'slider' : 'steps';
		const key = `${ kind } ${ this.stops } ${ this.one }`;

		if ( key === this.barKey ) {
			return;
		}

		this.barKey = key;

		if ( 'slider' === kind ) {
			bar.innerHTML = `<input class="rf-bk__slider" type="range" min="0" max="${ this.last }" step="1" value="${ this.at }">`;
			bar.firstChild.setAttribute( 'aria-label', this.words.choose || '' );
		} else {
			const steps = document.createElement( 'div' );
			steps.className = 'rf-bk__steps';

			for ( let i = 0; i < this.stops; i++ ) {
				const step = document.createElement( 'button' );
				step.type = 'button';
				step.className = 'rf-bk__step';
				step.dataset.at = i;
				step.setAttribute( 'aria-label', this.sentence( seenAt( this.faces, i, this.one ) ) );
				steps.append( step );
			}

			bar.replaceChildren( steps );
		}
	}

	// ---------------------------------------------------------------- turning

	// Ends a turn where it stands (the book is measured or taken away).
	stopTurn() {
		this.motion?.pause();
		this.motion = null;
		this.turn = null;
		this.grip = null;
		this.target = null;
		clearTimeout( this.hintTimer );
	}

	/**
	 * Moves the turning leaf.
	 *
	 * @param {number}   x
	 * @param {number}   y
	 * @param {number}   time Milliseconds.
	 * @param {number}   lift How high the corner rises on its way, as a share of the page's height.
	 * @param {Function} end
	 */
	glide( x, y, time, lift, end ) {
		const { turn } = this;
		const from = { x: turn.x, y: turn.y };
		const way = { done: 0 };
		const draw = () => {
			turn.x = from.x + ( ( x - from.x ) * way.done );
			turn.y = from.y + ( ( y - from.y ) * way.done ) + ( ( turn.corner ? -1 : 1 ) * lift * Math.sin( Math.PI * way.done ) * this.height );
			this.draw();
		};

		this.motion?.pause();

		if ( this.calm || time <= 0 ) {
			this.motion = null;
			way.done = 1;
			draw();
			end();
			return;
		}

		this.motion = animate( way, {
			done: 1,
			duration: time,
			ease: 'inOutCubic',
			onUpdate: draw,
			onComplete: () => {
				this.motion = null;
				end();
			},
		} );
	}

	// Lets the leaf fall on one side: turned or back where it was.
	settle( turned, time, lift ) {
		const { leaf, corner } = this.turn;

		if ( this.opts.sound && this.touched && turned !== ( this.at > leaf ) ) {
			paperSound( time );
		}

		this.glide( turned ? -this.width : this.width, corner * this.height, time, this.stiff( leaf ) ? 0 : lift, () => {
			const to = turned ? leaf + 1 : leaf;

			if ( to !== this.at ) {
				this.at = to;
				this.page = -1;
			}

			this.turn = null;
			this.arrived();
			this.carryOn();
		} );
	}

	// One stop further; pressing again while a page turns adds to where it is going.
	step( way ) {
		this.touched = true;
		this.goTo( ( this.target ?? this.at ) + way );
	}

	goTo( stop ) {
		if ( ! this.stops ) {
			return;
		}

		this.target = Math.max( 0, Math.min( this.last, stop ) );
		this.print();

		if ( this.turn?.peek ) {
			this.motion?.pause();
			this.motion = null;
			this.turn = null;
		}

		if ( ! this.turn ) {
			this.carryOn();
		}
	}

	carryOn() {
		if ( null === this.target || this.target === this.at ) {
			this.target = null;
			return;
		}

		const way = Math.sign( this.target - this.at );
		let left = Math.abs( this.target - this.at );

		if ( left > LONGEST ) {
			left = LONGEST;
			this.at = this.target - ( way * LONGEST );
		}

		this.turn = { leaf: way > 0 ? this.at : this.at - 1, x: way * this.width, y: this.height, corner: 1 };
		this.settle( way > 0, left > 1 ? Math.max( 200, this.opts.time * 0.42 ) : this.opts.time, 0.2 );
	}

	// ---------------------------------------------------------------- the pointer

	// Where a pointer is, from the top of the spine.
	local( e ) {
		const box = this.elements.book.getBoundingClientRect();

		return [ e.clientX - box.left, e.clientY - box.top ];
	}

	onDown( e ) {
		if ( e.button || this.grip || ! this.stops || e.target.closest( NO_DRAG ) || ( this.turn && ! this.turn.peek ) ) {
			return;
		}

		const [ x, y ] = this.local( e );

		if ( y > -10 && y < this.height + 10 && x < this.width + 10 && x > ( this.one ? -10 : -this.width - 10 ) ) {
			this.grip = { id: e.pointerId, x, y, screenX: e.clientX, screenY: e.clientY, trail: [ [ e.timeStamp, e.clientX ] ], touch: 'mouse' !== e.pointerType, pressable: !! e.target.closest( PRESSABLE ) };
		}
	}

	onMove( e ) {
		const { grip } = this;

		if ( ! grip || e.pointerId !== grip.id ) {
			return;
		}

		// The last tenth of a second, for how fast it is let go.
		grip.trail = [ ...grip.trail.filter( ( [ time ] ) => e.timeStamp - time < 100 ), [ e.timeStamp, e.clientX ] ];

		const dx = e.clientX - grip.screenX;
		const dy = e.clientY - grip.screenY;

		if ( ! grip.way ) {
			if ( Math.abs( dx ) < 7 || Math.abs( dx ) < Math.abs( dy ) ) {
				return;
			}

			const way = dx < 0 ? 1 : -1;

			if ( this.at + way < 0 || this.at + way > this.last ) {
				this.grip = null;
				return;
			}

			const corner = grip.y > this.height / 2 ? 1 : 0;

			this.motion?.pause();
			this.motion = null;
			this.touched = true;
			this.turn = { leaf: way > 0 ? this.at : this.at - 1, corner, x: way * this.width, y: corner * this.height };
			grip.way = way;
			// Pulled 1:1 where there is room for it, faster near the screen's side.
			grip.room = Math.max( this.width * 0.6, way > 0 ? ( this.width * ( this.one ? 1.2 : 1 ) ) + grip.x : this.width - ( this.one ? 0 : grip.x ) );
			this.elements.stage.classList.add( 'is-dragging' );
		}

		const { turn } = this;
		const share = dragShare( grip.way, dx, grip.room );

		turn.x = share * this.width;
		turn.y = ( turn.corner * this.height ) + ( dy * 0.9 ) + ( ( turn.corner ? -1 : 1 ) * this.height * 0.05 * Math.sin( Math.PI * ( 1 - share ) / 2 ) );
		this.draw();
	}

	onUp( e, cancelled = false ) {
		const { grip } = this;

		if ( ! grip || e.pointerId !== grip.id ) {
			return;
		}

		this.grip = null;
		this.elements.stage.classList.remove( 'is-dragging' );

		if ( grip.way ) {
			const [ time, x ] = grip.trail.find( ( [ when ] ) => e.timeStamp - when < 100 ) || [ e.timeStamp, e.clientX ];
			const speed = ( e.clientX - x ) / Math.max( 1, e.timeStamp - time );
			const gone = -grip.way * ( e.clientX - grip.screenX );
			// A flick decides; else how far it is: half way with the mouse, a sixth of the page with a finger.
			const over = grip.touch ? ( gone > this.width / 6 ) === ( grip.way > 0 ) : this.turn.x < 0;
			const turned = Math.abs( speed ) > 0.3 ? speed < 0 : over;
			const left = Math.abs( ( turned ? -1 : 1 ) - ( this.turn.x / this.width ) ) / 2;

			this.dropClick();
			this.settle( cancelled ? this.turn.leaf < this.at : turned, Math.max( 200, ( this.opts.time * 0.6 * left ) + 140 ), 0.04 );
			return;
		}

		if ( cancelled || grip.pressable || this.elements.stage.ownerDocument.defaultView.getSelection()?.toString() ) {
			return;
		}

		// A tap on the outer edge of a page.
		if ( grip.x > this.width * 0.8 ) {
			this.step( 1 );
		} else if ( grip.x < ( this.one ? this.width * 0.2 : -this.width * 0.8 ) ) {
			this.step( -1 );
		}
	}

	// Letting go of a page over a link does not follow the link.
	dropClick() {
		const drop = ( e ) => {
			e.preventDefault();
			e.stopPropagation();
		};

		this.elements.stage.addEventListener( 'click', drop, { capture: true, once: true } );
		setTimeout( () => this.elements.stage.removeEventListener( 'click', drop, { capture: true } ), 60 );
	}

	// The corner under the mouse lifts a little.
	peek( [ x, y ] ) {
		const { width: w, height: h, turn } = this;

		if ( ! this.stops || ( turn && ! turn.peek ) ) {
			return;
		}

		const near = w * 0.2;
		const top = y > -6 && y < near * 1.3;
		const bottom = y < h + 6 && y > h - ( near * 1.3 );
		let way = 0;

		if ( top || bottom ) {
			if ( x > w - near && x < w + 6 ) {
				way = 1;
			} else if ( ! this.one && x < near - w && x > -w - 6 ) {
				way = -1;
			}
		}

		const leaf = way > 0 ? this.at : this.at - 1;

		if ( ! way || leaf < 0 || leaf >= this.last || this.stiff( leaf ) ) {
			this.unpeek();
		} else if ( ! turn ) {
			this.lift( way, bottom ? 1 : 0, 0.16, 260 );
		}
	}

	unpeek( time = 220 ) {
		const { turn } = this;

		if ( turn?.peek && ! turn.leaving && ! this.grip ) {
			turn.leaving = true;
			this.glide( turn.peek * this.width, turn.corner * this.height, time, 0, () => {
				this.turn = null;
				this.draw();
			} );
		}
	}

	lift( way, corner, share, time, end = () => {} ) {
		this.turn = { peek: way, leaf: way > 0 ? this.at : this.at - 1, corner, x: way * this.width, y: corner * this.height };
		this.glide( way * this.width * ( 1 - share ), ( corner * this.height ) + ( ( corner ? -1 : 1 ) * this.width * share * 0.6 ), time, 0, end );
	}

	// Lifts the page a little and lets it down again.
	hint() {
		if ( this.calm || this.turn || this.grip || this.touched || this.at >= this.last ) {
			return;
		}

		this.lift( 1, 1, this.stiff( this.at ) ? 0.14 : 0.42, 650, () => this.unpeek( 650 ) );
	}

	// ---------------------------------------------------------------- keys, links, playing, full screen

	onKey( e ) {
		if ( 'Escape' === e.key && this.elements.root.classList.contains( 'is-full' ) && ! document.fullscreenElement ) {
			this.showFull( false );
			return;
		}

		const inside = e.target.closest( '.rf-bk' ) === this.elements.root;
		const typing = e.target.closest( 'input, textarea, select, [contenteditable], [role="slider"], [role="tablist"], [role="menu"]' );

		if ( ! inside || typing || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ) {
			return;
		}

		const ways = { ArrowRight: 1, ArrowLeft: -1 };

		if ( ways[ e.key ] ) {
			e.preventDefault();
			this.step( ways[ e.key ] );
		} else if ( 'Home' === e.key || 'End' === e.key ) {
			e.preventDefault();
			this.touched = true;
			this.goTo( 'Home' === e.key ? 0 : this.last );
		}
	}

	onLink( e ) {
		const link = e.target.closest?.( 'a[href*="#"]' );

		if ( ! link || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || link.pathname !== window.location.pathname || link.host !== window.location.host ) {
			return;
		}

		if ( this.openAddress( link.hash, link ) ) {
			e.preventDefault();
		}
	}

	// The page an address is about, or -1.
	pageOf( hash, inside ) {
		let word = hash || '';

		try {
			word = decodeURIComponent( word );
		} catch ( e ) {
			// Not written as an address: taken as it is.
		}

		const page = askedPage( word, this.opts.name, inside );

		if ( page >= 0 || word.length < 2 ) {
			return page;
		}

		const goal = document.getElementById( word.slice( 1 ) );

		return goal ? this.pages.findIndex( ( one ) => one.contains( goal ) ) : -1;
	}

	/**
	 * Opens the page an address asks for: #page-3 on a page of this book, #name-3 from anywhere, or the #id of something
	 * that is on a page.
	 *
	 * @param {string}           hash
	 * @param {HTMLElement|null} link
	 * @return {boolean} Whether it was for this book.
	 */
	openAddress( hash, link ) {
		const { root, stage } = this.elements;
		const inside = !! link && link.closest( '.rf-bk' ) === root;

		// Its PDF is not fetched yet: now it is, and opens at that page.
		if ( root.dataset.pdf && ! this.stops && ! root.classList.contains( 'is-failed' ) ) {
			const asked = askedPage( hash, this.opts.name, inside );

			if ( asked < 0 ) {
				return false;
			}

			this.asked = asked;
			this.openPdf( root.dataset.pdf );
			stage.scrollIntoView( { behavior: this.calm ? 'auto' : 'smooth', block: 'center' } );

			return true;
		}

		const page = this.pageOf( hash, inside );

		if ( page < 0 || ! this.stops ) {
			return false;
		}

		this.touched = !! link;
		this.goTo( stopOf( this.faces, page, this.one ) );

		if ( ! inside ) {
			stage.scrollIntoView( { behavior: this.calm ? 'auto' : 'smooth', block: 'center' } );
		}

		return true;
	}

	showPlay() {
		const { play } = this.elements;

		play.classList.toggle( 'is-on', this.playing );
		play.setAttribute( 'aria-label', this.playing ? play.dataset.pause : play.dataset.play );
	}

	// The next turn of a book that plays by itself, once nobody is using it.
	schedule() {
		clearTimeout( this.playTimer );

		if ( ! this.playing || this.held || this.used || ! this.inView || this.turn || this.stops < 2 ) {
			return;
		}

		this.playTimer = setTimeout( () => {
			if ( this.turn ) {
				return;
			}

			this.touched = false;

			if ( this.at < this.last ) {
				this.goTo( this.at + 1 );
			} else if ( this.opts.loop ) {
				this.goTo( 0 );
			} else {
				this.playing = false;
				this.showPlay();
			}
		}, this.opts.interval );
	}

	toggleFull() {
		const { root } = this.elements;

		if ( document.fullscreenElement === root ) {
			document.exitFullscreen();
		} else if ( root.classList.contains( 'is-full' ) ) {
			this.showFull( false );
		} else if ( root.requestFullscreen ) {
			root.requestFullscreen().catch( () => this.showFull( true ) );
		} else {
			// Phones without it for a part of the page (iPhone): over the page instead.
			this.showFull( true );
		}
	}

	showFull( on ) {
		const { root, full } = this.elements;

		root.classList.toggle( 'is-full', on );
		full.classList.toggle( 'is-on', on );
		full.setAttribute( 'aria-label', on ? full.dataset.close : full.dataset.open );
	}

	// ---------------------------------------------------------------- Edit Mode

	// The open page stays the chosen one, so a setting that draws the widget again opens the same page.
	remember() {
		if ( ! this.isEdit || this.trying || this.page < 0 ) {
			return;
		}

		const editSettings = refractionFrontend.config.elements.editSettings?.[ this.getModelCID() ];

		if ( editSettings && editSettings.get( 'activeItemIndex' ) !== this.page + 1 ) {
			editSettings.set( 'activeItemIndex', this.page + 1, { silent: true } );
		}
	}

	onEditSettingsChange( name ) {
		if ( 'activeItemIndex' !== name || ! this.stops ) {
			return;
		}

		const page = ( this.getEditSettings( 'activeItemIndex' ) || 1 ) - 1;

		this.trying = false;
		clearTimeout( this.tryTimer );
		this.page = page;

		this.wanted = page;

		if ( ! seenAt( this.faces, this.target ?? this.at, this.one ).includes( page ) ) {
			this.goTo( stopOf( this.faces, page, this.one ) );
		}
	}

	// Every change of a setting, from the panel, Undo, a paste or a site-wide color alike.
	hearSettings() {
		const settings = window.parent.refraction?.getContainer?.( this.getID() )?.settings;

		if ( ! settings ) {
			return;
		}

		const changed = ( model ) => Object.keys( model.changed ).forEach( ( name ) => this.onSetting( name ) );

		settings.on( 'change', changed );
		this.cleanups.push( () => settings.off( 'change', changed ) );
	}

	onSetting( name ) {
		this.opts = this.readOptions();

		if ( 'start_page' === name && this.stops ) {
			this.goTo( stopOf( this.faces, this.opts.start, this.one ) );
			return;
		}

		// The rest of the settings are sizes and colors, already in the page's CSS.
		clearTimeout( this.settingTimer );
		this.settingTimer = setTimeout( () => {
			this.measure();

			if ( [ 'look', 'speed', 'sound' ].includes( name ) ) {
				this.tryTurn();
			} else if ( [ 'peek', 'hint', 'drag' ].includes( name ) && 'yes' === this.getElementSettings( name ) ) {
				this.touched = false;
				this.hint();
			}
		}, 60 );
	}

	// Turns a page and back, to show what was just set.
	tryTurn() {
		if ( ! this.stops || this.stops < 2 || this.turn ) {
			return;
		}

		const back = this.at;

		this.trying = true;
		this.touched = true;
		this.goTo( back < this.last ? back + 1 : back - 1 );
		clearTimeout( this.tryTimer );
		this.tryTimer = setTimeout( () => {
			this.goTo( back );
			this.tryTimer = setTimeout( () => {
				this.trying = false;
			}, this.opts.time + 200 );
		}, this.opts.time + 350 );
	}

	onDestroy() {
		if ( this.cleanups ) {
			this.stopTurn();
			this.playing = false;
			[ this.playTimer, this.rebuild, this.settingTimer, this.tryTimer ].forEach( clearTimeout );
			this.cleanups.forEach( ( clean ) => clean() );
		}

		super.onDestroy();
	}
}

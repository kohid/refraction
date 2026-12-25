import Base from 'refraction-frontend/handlers/base';
import { animate } from 'animejs';

const calm = () => window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
const EASE = 'out(3)';

/** Which way the next screen comes from: further along the list comes from the end. */
const ORDER = [ 'login', 'register', 'lost', 'reset', 'finish', 'signed' ];

/** How a screen leaves (`out`) and the next one arrives (`into`); `way` is 1 or -1. */
const MOVES = {
	slide: ( way ) => ( { out: { translateX: [ '0%', `${ -60 * way }%` ], opacity: [ 1, 0 ] }, into: { translateX: [ `${ 60 * way }%`, '0%' ], opacity: [ 0, 1 ] } } ),
	rise: () => ( { out: { translateY: [ 0, -28 ], opacity: [ 1, 0 ] }, into: { translateY: [ 44, 0 ], opacity: [ 0, 1 ] } } ),
	fade: () => ( { out: { opacity: [ 1, 0 ] }, into: { opacity: [ 0, 1 ] } } ),
	zoom: () => ( { out: { scale: [ 1, 1.08 ], opacity: [ 1, 0 ] }, into: { scale: [ 0.86, 1 ], opacity: [ 0, 1 ] } } ),
	blur: () => ( { out: { filter: [ 'blur(0px)', 'blur(14px)' ], opacity: [ 1, 0 ] }, into: { filter: [ 'blur(14px)', 'blur(0px)' ], opacity: [ 0, 1 ] } } ),
	deck: () => ( { out: { scale: [ 1, 0.92 ], opacity: [ 1, 0 ] }, into: { translateY: [ '100%', '0%' ], opacity: [ 0.4, 1 ] } } ),
	wipe: ( way ) => ( { out: { opacity: [ 1, 0 ] }, into: { clipPath: [ 1 === way ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)', 'inset(0% 0% 0% 0%)' ] } } ),
	circle: ( way, at, far ) => ( { out: { opacity: [ 1, 0 ] }, into: { clipPath: [ `circle(0px at ${ at.x }px ${ at.y }px)`, `circle(${ far }px at ${ at.x }px ${ at.y }px)` ] } } ),
};

// 0 (nothing) to 4 (strong): how long it would take to guess, not which signs it has.
export const strength = ( word, least ) => {
	if ( ! word ) {
		return 0;
	}

	const different = new Set( word ).size;

	if ( word.length < least || different < 5 || /^(pass(word)?|qwerty|azerty|letmein|welcome|admin|1234)/i.test( word ) ) {
		return 1;
	}

	const signs = ( /[a-z]/.test( word ) ? 26 : 0 ) + ( /[A-Z]/.test( word ) ? 26 : 0 ) + ( /\d/.test( word ) ? 10 : 0 ) + ( /[^a-zA-Z\d]/.test( word ) ? 24 : 0 );
	const size = Math.min( word.length, different * 1.5 ) * Math.log2( signs );

	return size < 50 ? 2 : size < 75 ? 3 : 4; // eslint-disable-line no-nested-ternary
};

/**
 * Login And Registration (modules/login-register): changes between the screens, sends the forms without leaving the
 * page, and opens the popup or drawer. In Edit Mode the screens open too, and nothing is sent.
 */
export default class LoginRegister extends Base {
	getDefaultSettings() {
		return { selectors: { root: '.rf-la' } };
	}

	getDefaultElements() {
		return { $root: this.$element.find( this.getSettings( 'selectors.root' ) ) };
	}

	onInit( ...args ) {
		super.onInit( ...args );
		this.root = this.elements.$root[ 0 ];

		if ( ! this.root ) {
			return;
		}

		this.words = JSON.parse( this.root.dataset.words );
		this.shell = this.root.querySelector( '.rf-la__shell' );
		this.stop = new AbortController();
		const signal = this.stop.signal;

		this.root.addEventListener( 'click', ( e ) => this.onClick( e ), { signal } );
		this.root.addEventListener( 'keydown', ( e ) => this.onKey( e ), { signal } );
		this.root.addEventListener( 'submit', ( e ) => this.onSubmit( e ), { signal } );
		this.root.addEventListener( 'input', ( e ) => this.onInput( e ), { signal } );
		this.root.querySelectorAll( '.rf-la__show' ).forEach( ( button ) => {
			button.hidden = false;
		} );
		this.root.querySelectorAll( '.rf-la__form' ).forEach( ( form ) => {
			form.noValidate = true;

			if ( form.dataset.steps ) {
				this.step( form, 0, false );
			}
		} );

		if ( this.isEdit ) {
			return;
		}

		document.addEventListener( 'click', ( e ) => this.onLink( e ), { signal } );
		window.addEventListener( 'hashchange', () => this.fromHash(), { signal } );
		window.addEventListener( 'pageshow', () => this.returned(), { signal } );
		this.shell?.addEventListener( 'cancel', ( e ) => {
			e.preventDefault();
			this.close();
		}, { signal } );
		this.arrive();
	}

	onDestroy( ...args ) {
		this.stop?.abort();
		this.tidy?.();
		super.onDestroy( ...args );
	}

	get isDialog() {
		return 'DIALOG' === this.shell?.tagName;
	}

	/** What the address asked for: an answer to show, a screen, a link's key that should not stay in the address bar. */
	arrive() {
		const url = new URL( window.location.href );
		const ours = [ 'rfla', 'rfla_key', 'rfla_login', 'rfla_confirmed', 'rfla_said' ].filter( ( name ) => url.searchParams.has( name ) );

		if ( ours.length ) {
			ours.forEach( ( name ) => url.searchParams.delete( name ) );
			window.history.replaceState( window.history.state, '', url );
		}

		// A cached page does not know where this visitor came from.
		this.root.querySelectorAll( '[name="rfla_back"]' ).forEach( ( box ) => {
			const asked = url.searchParams.get( 'redirect_to' );
			const from = document.referrer.startsWith( window.location.origin ) && document.referrer !== window.location.href ? document.referrer : '';

			box.value = asked || from || box.value;
		} );

		if ( this.root.dataset.answered && this.isDialog ) {
			this.open( this.root.dataset.now, false );
		}

		this.fromHash();
	}

	/* ---------- opening */

	static asked( hash ) {
		return { '#rf-login': 'login', '#rf-register': 'register', '#rf-lost-password': 'lost' }[ hash ];
	}

	/** Only the first widget of the page answers a link, one in a popup before one on the page. */
	answers() {
		const all = [ ...document.querySelectorAll( '.rf-la' ) ].filter( ( el ) => el.querySelector( '.rf-la__stage' ) );

		return this.root === ( all.find( ( el ) => el.querySelector( 'dialog.rf-la__shell' ) ) || all[ 0 ] );
	}

	fromHash() {
		const screen = LoginRegister.asked( window.location.hash );

		if ( screen && this.answers() ) {
			this.show( screen );
		}
	}

	onLink( e ) {
		const link = e.target.closest?.( 'a[href*="#rf-"]' );
		const screen = link && LoginRegister.asked( link.hash );

		// A link to another page goes there, and that page opens it.
		if ( ! screen || e.defaultPrevented || link.pathname !== window.location.pathname || ! this.answers() ) {
			return;
		}

		e.preventDefault();
		this.show( screen, link );
	}

	show( screen, from ) {
		if ( ! this.screen( screen ) ) {
			return;
		}

		if ( this.isDialog ) {
			this.open( screen, true, from );
			return;
		}

		this.go( screen );
		this.root.scrollIntoView( { block: 'center', behavior: calm() ? 'auto' : 'smooth' } );
	}

	open( screen, move = true, from = null ) {
		this.from = from || this.root.querySelector( '.rf-la__opener' );

		if ( screen ) {
			this.go( screen, { move: false, focus: false } );
		}

		if ( ! this.shell.open ) {
			this.shell.showModal();
		}

		this.focus( this.root.dataset.now );

		if ( move && ! calm() ) {
			const drawer = this.root.classList.contains( 'is-drawer' );
			const side = this.shell.getBoundingClientRect().left > 1 ? 1 : -1;
			const card = this.shell.querySelector( '.rf-la__card' );

			animate( card, {
				...( drawer ? { translateX: [ `${ 100 * side }%`, '0%' ] } : { translateY: [ 34, 0 ], scale: [ 0.96, 1 ], opacity: [ 0, 1 ] } ),
				duration: 340,
				ease: EASE,
				onComplete: () => card.removeAttribute( 'style' ),
			} );
		}
	}

	close() {
		if ( ! this.shell.open || this.leaving ) {
			return;
		}

		const card = this.shell.querySelector( '.rf-la__card' );
		const done = () => {
			clearTimeout( this.leaving );
			this.leaving = 0;
			this.shell.classList.remove( 'is-leaving' );
			this.shell.close();
			card.removeAttribute( 'style' );
			this.from?.focus();
		};

		if ( calm() ) {
			done();
			return;
		}

		const side = this.shell.getBoundingClientRect().left > 1 ? 1 : -1;

		this.shell.classList.add( 'is-leaving' );
		animate( card, { ...( this.root.classList.contains( 'is-drawer' ) ? { translateX: [ '0%', `${ 100 * side }%` ] } : { translateY: [ 0, 24 ], opacity: [ 1, 0 ] } ), duration: 240, ease: 'in(2)' } );
		this.leaving = setTimeout( done, 260 );
	}

	/* ---------- from one screen to another */

	screen( name ) {
		return this.root.querySelector( `.rf-la__screen[data-screen="${ name }"]` );
	}

	focus( name ) {
		const screen = this.screen( name );

		// On a phone the keyboard would cover the form before it was seen: only the reading place moves there.
		if ( screen && window.matchMedia( '(pointer: coarse)' ).matches ) {
			screen.tabIndex = -1;
			screen.focus( { preventScroll: true } );
			return;
		}

		const first = [ ...( screen?.querySelectorAll( '.rf-la__input, .rf-la__check' ) || [] ) ].find( ( el ) => el.offsetParent && ! el.value );

		first?.focus( { preventScroll: true } );
	}

	go( name, { move = true, focus = true, at = null } = {} ) {
		// Still moving: that one ends now, before looking at which screen shows.
		this.tidy?.();

		const next = this.screen( name );
		const stage = next?.closest( '.rf-la__stage' );
		const last = stage && [ ...stage.querySelectorAll( ':scope > .rf-la__screen' ) ].find( ( el ) => ! el.hidden );

		if ( ! next ) {
			return;
		}

		if ( last === next || ! next.hidden ) {
			if ( focus && ! this.isEdit ) {
				this.focus( name );
			}

			return;
		}

		const settings = this.getElementSettings();
		const kind = move && ! calm() ? settings.transition || 'slide' : 'none';
		const time = Math.max( 150, Math.min( 1200, parseInt( settings.duration?.size, 10 ) || 450 ) );
		const card = this.root.querySelector( '.rf-la__card' );
		const panel = this.root.querySelector( '.rf-la__panel' );
		const main = this.root.querySelector( '.rf-la__main' );
		const sliding = this.root.classList.contains( 'is-sliding' ) && 'none' !== kind;
		const before = sliding ? [ panel, main ].map( ( el ) => el.getBoundingClientRect() ) : [];
		const from = stage.offsetHeight;
		const way = ORDER.indexOf( name ) >= ORDER.indexOf( last?.dataset.screen ) ? 1 : -1;
		const touched = new Set( [ stage, last, next ] );
		const running = [];
		const play = ( el, what ) => {
			touched.add( el );
			running.push( animate( el, { duration: time, ease: EASE, ...what } ) );
		};

		next.querySelectorAll( '.rf-la__form.is-done' ).forEach( ( form ) => {
			form.classList.remove( 'is-done' );
			this.say( form, '' );
		} );
		next.hidden = false;
		this.mark( name );

		const end = () => {
			clearTimeout( this.timer );
			this.tidy = null;
			running.forEach( ( one ) => one.cancel() );
			touched.forEach( ( el ) => el?.removeAttribute( 'style' ) );
			stage.classList.remove( 'is-moving' );

			if ( last ) {
				last.hidden = true;
			}
		};

		if ( 'none' === kind || ! last ) {
			end();
		} else {
			this.tidy = end;
			let total = time;

			if ( this.root.classList.contains( 'is-fold' ) ) {
				[ [ last, last.offsetHeight, 0 ], [ next, 0, next.offsetHeight ] ].forEach( ( [ el, a, b ] ) => {
					el.style.overflow = 'clip';
					play( el, { height: [ `${ a }px`, `${ b }px` ], paddingTop: 0 === b ? 0 : undefined, paddingBottom: 0 === b ? 0 : undefined, opacity: [ a ? 1 : 0, b ? 1 : 0 ] } );
				} );
			} else {
				last.style.cssText = 'position:absolute;inset:0 0 auto;width:100%';
				const to = next.offsetHeight;

				if ( from !== to ) {
					play( stage, { height: [ `${ from }px`, `${ to }px` ] } );
				}

				if ( 'flip' === kind ) {
					// The card itself turns; where a panel stands beside the form, only the form's side does.
					const turned = panel ? stage : card;

					next.style.opacity = '0';
					play( turned, { transform: [ `perspective(1400px) rotateY(0deg)`, `perspective(1400px) rotateY(${ 90 * way }deg)` ], duration: time / 2, ease: 'in(2)' } );
					this.half = setTimeout( () => {
						if ( this.tidy !== end ) {
							return;
						}

						next.style.opacity = '';
						last.style.opacity = '0';
						play( turned, { transform: [ `perspective(1400px) rotateY(${ -90 * way }deg)`, `perspective(1400px) rotateY(0deg)` ], duration: time / 2, ease: 'out(2)' } );
					}, time / 2 );
				} else {
					const box = stage.getBoundingClientRect();
					const point = at ? { x: Math.round( at.x - box.left ), y: Math.round( at.y - box.top ) } : { x: Math.round( box.width / 2 ), y: Math.round( from ) };
					const far = Math.ceil( Math.hypot( Math.max( point.x, box.width - point.x ), Math.max( Math.abs( point.y ), Math.abs( to - point.y ) ) ) );
					const looks = ( MOVES[ kind ] || MOVES.slide )( way, point, far );

					stage.classList.add( 'is-moving' );
					next.style.position = 'relative';
					next.style.zIndex = '1';
					play( last, { ...looks.out, duration: time * 0.7 } );
					play( next, looks.into );
				}
			}

			if ( sliding ) {
				[ panel, main ].forEach( ( el, i ) => {
					const x = before[ i ].left - el.getBoundingClientRect().left;

					if ( x ) {
						play( el, { translateX: [ `${ x }px`, '0px' ], duration: time * 1.25, ease: 'inOut(3)' } );
						total = time * 1.25;
					}
				} );
			}

			if ( 'yes' === settings.stagger && ! this.root.classList.contains( 'is-fold' ) ) {
				[ ...next.querySelectorAll( '.rf-la__field, .rf-la__line, .rf-la__send, .rf-la__walk, .rf-la__switch' ) ].filter( ( el ) => el.offsetParent ).slice( 0, 10 ).forEach( ( el, i ) => {
					play( el, { translateY: [ 14, 0 ], opacity: [ 0, 1 ], duration: time * 0.7, delay: i * 35 } );
					total = Math.max( total, ( time * 0.7 ) + ( i * 35 ) );
				} );
			}

			const face = panel?.querySelector( '.rf-la__face:not([hidden])' );

			if ( face && this.faced ) {
				play( face, { opacity: [ 0, 1 ], translateY: [ 12, 0 ] } );
			}

			// By the clock, so it also ends in a tab nobody looks at.
			this.timer = setTimeout( end, total + 60 );
		}

		if ( focus && ! this.isEdit ) {
			this.focus( name );
		}
	}

	// Everything beside the screens that follows them: tabs, rows, the panel's words.
	mark( name ) {
		const second = 'register' === name;

		if ( ! this.root.classList.contains( 'is-sides' ) || ! second ) {
			this.root.dataset.now = name;
		}

		this.root.querySelectorAll( '.rf-la__tab' ).forEach( ( tab ) => {
			const on = second === ( 'register' === tab.dataset.go );

			tab.setAttribute( 'aria-selected', String( on ) );
			tab.tabIndex = on ? 0 : -1;
		} );
		this.root.querySelectorAll( '.rf-la__fold' ).forEach( ( row ) => row.setAttribute( 'aria-expanded', String( name === row.dataset.go ) ) );
		this.faced = false;
		this.root.querySelectorAll( '.rf-la__face' ).forEach( ( face ) => {
			const off = second !== ( 'register' === face.dataset.face );

			this.faced = this.faced || ( face.hidden && ! off );
			face.hidden = off;
		} );
	}

	/* ---------- what people do */

	onClick( e ) {
		const on = ( selector ) => e.target.closest( selector );
		const go = on( '[data-go]' );

		if ( go ) {
			e.preventDefault();

			// A tab or a row keeps the focus of who walks through them with the keyboard.
			const stays = go.matches( '.rf-la__tab, .rf-la__fold' ) && 0 === e.detail;

			this.go( go.dataset.go, { focus: ! stays, at: e.detail ? { x: e.clientX, y: e.clientY } : null } );
		} else if ( on( '.rf-la__show' ) ) {
			const button = on( '.rf-la__show' );
			const box = button.parentElement.querySelector( '.rf-la__input' );
			const show = 'password' === box.type;

			box.type = show ? 'text' : 'password';
			button.setAttribute( 'aria-pressed', String( show ) );
			button.setAttribute( 'aria-label', show ? this.words.hide : this.words.show );
		} else if ( on( '.rf-la__next' ) ) {
			this.next( on( '.rf-la__form' ) );
		} else if ( on( '.rf-la__prev' ) ) {
			this.step( on( '.rf-la__form' ), this.at( on( '.rf-la__form' ) ) - 1 );
		} else if ( this.isEdit ) {
			if ( on( 'a' ) ) {
				e.preventDefault();
			}
		} else if ( on( '.rf-la__opener' ) ) {
			this.open( this.root.dataset.now );
		} else if ( on( '.rf-la__close' ) || e.target === this.shell ) {
			this.close();
		}
	}

	onKey( e ) {
		const tab = e.target.closest( '.rf-la__tab' );

		if ( tab && [ 'ArrowLeft', 'ArrowRight' ].includes( e.key ) ) {
			const other = [ ...this.root.querySelectorAll( '.rf-la__tab' ) ].find( ( el ) => el !== tab );

			e.preventDefault();
			this.go( other.dataset.go, { focus: false } );
			other.focus();
		} else if ( ' ' === e.key && e.target.closest( '.rf-la__tab, .rf-la__fold' ) ) {
			e.preventDefault();
			e.target.closest( '[data-go]' ).click();
		}
	}

	onInput( e ) {
		const field = e.target.closest( '.rf-la__field' );
		const meter = field?.querySelector( '.rf-la__meter' );

		if ( field && 'true' === e.target.getAttribute( 'aria-invalid' ) ) {
			this.wrong( field, '' );
		}

		if ( meter ) {
			const level = strength( e.target.value, this.words.least );

			meter.dataset.level = level;
			meter.querySelector( 'span' ).textContent = this.words.levels[ level ];
		}
	}

	/* ---------- a few boxes at a time */

	fields( form ) {
		return [ ...form.querySelectorAll( '.rf-la__field' ) ];
	}

	at( form ) {
		return parseInt( form.dataset.at || 0, 10 );
	}

	step( form, to, move = true ) {
		const size = parseInt( form.dataset.steps, 10 );
		const fields = this.fields( form );
		const count = Math.ceil( fields.length / size );
		const at = Math.max( 0, Math.min( count - 1, to ) );
		const last = at === count - 1;
		const back = at < this.at( form );
		const progress = form.querySelector( '.rf-la__progress' );
		const walk = form.querySelector( '.rf-la__walk' );

		form.dataset.at = at;
		fields.forEach( ( field, i ) => {
			field.hidden = Math.floor( i / size ) !== at;
		} );
		form.querySelectorAll( '.rf-la__send, .rf-la__others, .rf-la__captcha' ).forEach( ( el ) => {
			el.hidden = ! last;
		} );
		walk.hidden = count < 2 || ( last && 0 === at );
		walk.querySelector( '.rf-la__next' ).closest( '.rf-part' ).hidden = last;
		walk.querySelector( '.rf-la__prev' ).hidden = 0 === at;
		progress.hidden = count < 2;
		progress.style.setProperty( '--rf-la-done', `${ ( ( at + 1 ) / count ) * 100 }%` );
		progress.querySelector( 'span' ).textContent = this.words.step.replace( '%1$s', at + 1 ).replace( '%2$s', count );

		if ( ! move ) {
			return;
		}

		const shown = fields.filter( ( field ) => ! field.hidden );

		if ( ! this.isEdit ) {
			shown[ 0 ].querySelector( '.rf-la__input, .rf-la__check' ).focus( { preventScroll: true } );
		}

		if ( ! calm() ) {
			shown.forEach( ( field, i ) => animate( field, { translateX: [ back ? -36 : 36, 0 ], opacity: [ 0, 1 ], duration: 320, delay: i * 40, ease: EASE, onComplete: () => field.removeAttribute( 'style' ) } ) );
		}
	}

	next( form ) {
		if ( this.isEdit || this.check( form, this.fields( form ).filter( ( field ) => ! field.hidden ) ) ) {
			this.step( form, this.at( form ) + 1 );
		}
	}

	/* ---------- wrong and right */

	wrong( field, message ) {
		const line = field.querySelector( '.rf-la__error' );
		const box = field.querySelector( '.rf-la__input, .rf-la__check' );

		line.textContent = message;
		line.hidden = ! message;

		if ( message ) {
			box.setAttribute( 'aria-invalid', 'true' );
		} else {
			box.removeAttribute( 'aria-invalid' );
		}
	}

	problem( form, field ) {
		const box = field.querySelector( '.rf-la__input, .rf-la__check' );
		const name = field.dataset.name;
		const op = form.dataset.op;

		if ( 'checkbox' === box.type ) {
			return box.required && ! box.checked ? this.words.tick : '';
		}

		// A date half filled in has no value yet.
		if ( ! box.value.trim() && ! box.validity.badInput ) {
			return box.required ? ( 'SELECT' === box.tagName ? this.words.choose : this.words.need ) : ''; // eslint-disable-line no-nested-ternary
		}

		if ( 'email' === box.type && ! box.validity.valid ) {
			return this.words.email;
		}

		if ( 'pass' === name && 'login' !== op && [ ...box.value ].length < this.words.least ) {
			return this.words.short;
		}

		if ( 'pass_again' === name && box.value !== form.querySelector( '[name="pass"]' ).value ) {
			return this.words.same;
		}

		return 'url' === box.type || box.validity.valid ? '' : box.validationMessage;
	}

	// Marks what is wrong and takes them to the first.
	check( form, fields = this.fields( form ) ) {
		const found = {};

		fields.forEach( ( field ) => {
			found[ field.dataset.name ] = this.problem( form, field );
		} );

		return this.mistakes( form, found, fields );
	}

	mistakes( form, found, fields = this.fields( form ) ) {
		fields.forEach( ( field ) => this.wrong( field, found[ field.dataset.name ] || '' ) );
		const first = fields.find( ( field ) => found[ field.dataset.name ] );

		if ( ! first ) {
			return true;
		}

		if ( form.dataset.steps && first.hidden ) {
			this.step( form, Math.floor( this.fields( form ).indexOf( first ) / parseInt( form.dataset.steps, 10 ) ) );
		}

		first.querySelector( '.rf-la__input, .rf-la__check' ).focus();
		this.shake( form );

		return false;
	}

	shake( form ) {
		if ( 'yes' !== this.getElementSettings( 'shake' ) || calm() ) {
			return;
		}

		animate( form, { translateX: [ 0, -9, 8, -6, 4, 0 ], duration: 380, ease: 'linear', onComplete: () => form.removeAttribute( 'style' ) } );
	}

	say( form, message, good = false ) {
		const line = form.parentElement.querySelector( '.rf-la__status' );

		line.className = `rf-la__status${ message ? ( good ? ' is-good' : ' is-bad' ) : '' }`; // eslint-disable-line no-nested-ternary
		line.textContent = message || '';
	}

	/* ---------- sending */

	onSubmit( e ) {
		if ( e.target.matches( '.rf-la__social' ) ) {
			this.leaveFor( e );
			return;
		}

		const form = e.target.closest( '.rf-la__form' );

		if ( ! form || form.dataset.plain ) {
			return;
		}

		e.preventDefault();

		if ( this.isEdit || form.classList.contains( 'is-busy' ) ) {
			return;
		}

		// Enter in one of the first boxes goes on, as the button there does.
		if ( form.dataset.steps && form.querySelector( '.rf-la__send' ).hidden ) {
			this.next( form );
			return;
		}

		this.say( form, '' );

		if ( this.check( form ) ) {
			this.send( form );
		}
	}

	// To Google or Facebook, as a page of its own: the button only shows that it is on its way.
	leaveFor( e ) {
		if ( this.isEdit || e.target.classList.contains( 'is-left' ) ) {
			e.preventDefault();
			return;
		}

		e.target.classList.add( 'is-left' );
		e.submitter?.classList.add( 'is-busy' );
	}

	// Back with the browser's own button: a page it kept still says it is on its way.
	returned() {
		this.root.querySelectorAll( '.rf-la__social' ).forEach( ( form ) => {
			form.classList.remove( 'is-left' );
			form.querySelectorAll( '.is-busy' ).forEach( ( button ) => button.classList.remove( 'is-busy' ) );
		} );
	}

	async token( form ) {
		const robot = form.querySelector( '.rf-la__captcha' );
		const script = document.querySelector( 'script[src*="recaptcha/api.js?render="]' );

		if ( robot || ! script || ! window.grecaptcha?.execute ) {
			return;
		}

		const key = new URL( script.src ).searchParams.get( 'render' );
		await new Promise( ( done ) => window.grecaptcha.ready( done ) );
		const value = await window.grecaptcha.execute( key, { action: 'submit' } );
		let box = form.querySelector( '[name="g-recaptcha-response"]' );

		if ( ! box ) {
			box = document.createElement( 'input' );
			box.type = 'hidden';
			box.name = 'g-recaptcha-response';
			form.append( box );
		}

		box.value = value;
	}

	async send( form ) {
		const button = form.querySelector( '.rf-la__submit' );

		form.classList.add( 'is-busy' );
		button.setAttribute( 'aria-busy', 'true' );
		let answer;

		try {
			await this.token( form );
			answer = await this.ask( form );

			// The page was kept too long (or by a cache): once more with a new key.
			if ( ! answer.ok && answer.nonce ) {
				this.root.querySelectorAll( '[name="rfla_nonce"]' ).forEach( ( box ) => {
					box.value = answer.nonce;
				} );
				answer = await this.ask( form );
			}
		} catch ( error ) {
			if ( 'plain' === error.message ) {
				// Another plugin has a page of its own to show (a second step): sent the ordinary way.
				form.dataset.plain = 'yes';
				form.submit();
				return;
			}

			answer = { ok: false, message: this.words.failed };
		}

		if ( ! ( answer.ok && answer.go ) ) {
			form.classList.remove( 'is-busy' );
			button.removeAttribute( 'aria-busy' );
		}

		this.answered( form, answer );
	}

	async ask( form ) {
		const response = await fetch( form.action, { method: 'POST', body: new FormData( form ), credentials: 'same-origin', headers: { 'X-Refraction-Account': '1', Accept: 'application/json' } } );
		const text = await response.text();

		try {
			return JSON.parse( text );
		} catch ( e ) {
			throw new Error( response.ok ? 'plain' : 'failed' );
		}
	}

	answered( form, answer ) {
		if ( ! answer.ok ) {
			[ 'turnstile', 'hcaptcha', 'grecaptcha' ].forEach( ( robot ) => {
				try {
					window[ robot ]?.reset?.();
				} catch ( e ) {
					// Not one that can be asked again.
				}
			} );

			if ( answer.screen ) {
				this.go( answer.screen );
				this.say( this.screen( answer.screen ).querySelector( '.rf-la__form' ), answer.message );
				return;
			}

			this.say( form, answer.message );

			if ( this.mistakes( form, answer.errors || {} ) ) {
				this.shake( form );
			}

			return;
		}

		if ( answer.go ) {
			const to = new URL( answer.go, window.location.href );
			const here = new URL( window.location.href );

			if ( to.hash && to.pathname === here.pathname && to.search === here.search ) {
				window.history.replaceState( window.history.state, '', to );
				window.location.reload();
			} else {
				to.hash = to.hash || '';
				window.location.assign( to );
			}

			return;
		}

		form.reset();

		if ( answer.screen && this.screen( answer.screen ) ) {
			this.go( answer.screen );
			this.say( this.screen( answer.screen ).querySelector( '.rf-la__form' ), answer.message, true );
			return;
		}

		form.classList.add( 'is-done' );
		this.say( form, answer.message, true );
	}
}

import Base from 'refraction-frontend/handlers/base';
import { animate } from 'animejs';

/**
 * Floating Container (0.175.0).
 *
 * The floating: each item runs its own endless animejs loop of one turn (t from 0 to 1), drawn as a path (up and down,
 * side to side, a figure of eight, a small circle) and written to --rf-fc-x, --rf-fc-y and --rf-fc-r, which the CSS
 * puts into `translate` and `rotate` (so the item's own Transform still applies). Out of step: each item starts at
 * another point of its turn; its own speed: each turn takes a little more or less time. An item holds still under the
 * mouse (as chosen) and while dragged; all of them while the canvas is off screen; none floats for visitors who ask
 * for less motion.
 *
 * The editor's preview: each free item gets a grip (a layer next to the canvas, never inside it, where the editor
 * puts the items). Dragging it (or its arrow keys) writes the item's Advanced > Position offsets for the screen size
 * shown, through $e, so it can be undone, in the unit the offset already has (% of the canvas to start).
 */

const PATHS = {
	bob: ( a ) => [ 0, Math.sin( a ) ],
	sway: ( a ) => [ Math.sin( a ), 0 ],
	drift: ( a ) => [ Math.sin( a ), Math.sin( 2 * a ) * 0.5 ],
	orbit: ( a ) => [ Math.cos( a ) * 0.8, Math.sin( a ) * 0.8 ],
};

const MIXED = [ 'bob', 'drift', 'sway', 'orbit' ];

// What an item can have of its own (its settings are named `item_float`, `item_float_distance`...).
const OWN = [ 'float', 'float_distance', 'float_tilt', 'float_duration', 'float_pause_hover' ];

const GRIP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3 9 6m3-3 3 3m-3 15-3-3m3 3 3-3M3 12l3-3m-3 3 3 3m15-3-3-3m3 3-3 3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const reduced = () => !! ( window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches );

// A fixed spread from 0 to 1 for the item at index i (no randomness: the same on every load and in the editor).
const spread = ( i, k ) => ( ( i + 1 ) * k ) % 1;

export default class FloatingContainer extends Base {
	getDefaultSettings() {
		return { selectors: { canvas: '.rf-fc' } };
	}

	getDefaultElements() {
		return { $canvas: this.findElement( this.getSettings( 'selectors' ).canvas ) };
	}

	canvas() {
		return this.elements.$canvas[ 0 ] || null;
	}

	/** This canvas's own items (never those of a Floating Container inside an item). */
	items() {
		const canvas = this.canvas();

		return canvas ? Array.from( canvas.children ).filter( ( el ) => el.classList.contains( 'e-con' ) ) : [];
	}

	/**
	 * The settings for the screen size shown: each one's own value there, or the next larger size's ('none' and 'no'
	 * are a choice's None and a switch turned off on a smaller screen, see Per_Device in PHP).
	 *
	 * @param {string[]} names The settings to read.
	 * @param {Object}   all   Where to read them: the widget's settings, or an item's own.
	 * @return {Object} Their values (a slider's: its number).
	 */
	deviceSettings( names, all = this.getElementSettings() ) {
		const read = refractionFrontend.utils.controls;

		return Object.fromEntries( names.map( ( name ) => [ name, read.getResponsiveControlValue( all, name, 'size' ) ] ) );
	}

	options() {
		return this.optionsOf( this.deviceSettings( [ ...OWN, 'float_out_of_step', 'float_own_speed' ] ) );
	}

	/**
	 * The items' own Floating settings (0.236.0), by place in the list: from the page on the site, from the panel's
	 * settings in the editor, so a change shows at once.
	 *
	 * @return {Object} An item's place => its settings.
	 */
	ownSettings() {
		const rows = this.isEdit && this.editor()?.refraction.getContainer( this.getID() )?.settings.get( 'items' );

		if ( ! rows ) {
			return JSON.parse( this.canvas()?.dataset.ownFloats || '{}' );
		}

		return Object.fromEntries( ( rows.toJSON ? rows.toJSON() : rows ).map( ( row ) => {
			// A size is { size, unit } here, its number on the site.
			return Object.entries( row ).filter( ( [ key ] ) => 0 === key.indexOf( 'item_float' ) ).map( ( [ key, value ] ) => [ key, value?.sizes || value?.unit ? value.size : value ] );
		} ).map( ( pairs, i ) => [ i, Object.fromEntries( pairs ) ] ) );
	}

	/**
	 * How one item floats: its own way, or as all of them.
	 *
	 * @param {Object}           all How the widget's items float.
	 * @param {Object|undefined} own The item's own settings.
	 * @return {Object} The same kind of options.
	 */
	optionsFor( all, own ) {
		if ( ! own ) {
			return all;
		}

		const read = refractionFrontend.utils.controls;
		const s = Object.fromEntries( OWN.map( ( name ) => [ name, read.getResponsiveControlValue( own, 'item_' + name ) ] ) );

		// Its own time is its own speed; where it starts stays with the others.
		return s.float ? { ...this.optionsOf( s ), outOfStep: all.outOfStep, ownSpeed: false } : all;
	}

	optionsOf( s ) {
		const num = ( v, d, lo, hi ) => {
			const n = parseFloat( v );

			return Math.max( lo, Math.min( hi, Number.isFinite( n ) ? n : d ) );
		};

		return {
			motion: PATHS[ s.float ] || 'mixed' === s.float ? s.float : '',
			distance: num( s.float_distance, 12, 0, 200 ),
			tilt: num( s.float_tilt, 1.5, 0, 45 ),
			duration: num( s.float_duration, 6, 0.5, 60 ) * 1000,
			outOfStep: 'yes' === s.float_out_of_step,
			ownSpeed: 'yes' === s.float_own_speed,
			pauseHover: 'yes' === s.float_pause_hover,
		};
	}

	// ---------------------------------------------------------------- floating

	startFloat() {
		this.stopFloat();

		if ( reduced() ) {
			return;
		}

		const all = this.options();
		const own = this.ownSettings();

		this.floats = this.items().map( ( el, i ) => {
			const o = this.optionsFor( all, own[ i ] );

			if ( ! o.motion ) {
				return null;
			}

			const path = PATHS[ 'mixed' === o.motion ? MIXED[ i % MIXED.length ] : o.motion ];
			const phase = o.outOfStep ? spread( i, 0.381966 ) : 0;
			const duration = o.ownSpeed ? o.duration * ( 0.82 + ( 0.36 * spread( i, 0.618034 ) ) ) : o.duration;
			const state = { t: 0 };
			const draw = () => {
				const a = 2 * Math.PI * ( state.t + phase );
				const [ x, y ] = path( a );

				el.style.setProperty( '--rf-fc-x', ( x * o.distance ).toFixed( 2 ) + 'px' );
				el.style.setProperty( '--rf-fc-y', ( y * o.distance ).toFixed( 2 ) + 'px' );
				el.style.setProperty( '--rf-fc-r', ( Math.cos( a ) * o.tilt ).toFixed( 3 ) + 'deg' );
			};

			draw();

			const anim = animate( state, { t: 1, duration, ease: 'linear', loop: true, onUpdate: draw } );
			const float = { el, anim, held: new Set() };

			float.hold = ( why ) => {
				float.held.add( why );
				anim.pause();
			};
			float.release = ( why ) => {
				float.held.delete( why );

				if ( ! float.held.size && ! this.offScreen ) {
					anim.play();
				}
			};

			if ( o.pauseHover ) {
				float.enter = ( e ) => 'mouse' === e.pointerType && float.hold( 'hover' );
				float.leave = () => float.release( 'hover' );
				el.addEventListener( 'pointerenter', float.enter );
				el.addEventListener( 'pointerleave', float.leave );
			}

			return float;
		} ).filter( Boolean );

		if ( this.offScreen ) {
			this.floats.forEach( ( f ) => f.anim.pause() );
		}
	}

	stopFloat() {
		( this.floats || [] ).forEach( ( { el, anim, enter, leave } ) => {
			if ( anim.revert ) {
				anim.revert();
			} else {
				anim.pause();
			}

			if ( enter ) {
				el.removeEventListener( 'pointerenter', enter );
				el.removeEventListener( 'pointerleave', leave );
			}

			[ '--rf-fc-x', '--rf-fc-y', '--rf-fc-r' ].forEach( ( v ) => el.style.removeProperty( v ) );
		} );

		this.floats = [];
	}

	floatOf( el ) {
		return ( this.floats || [] ).find( ( f ) => f.el === el ) || null;
	}

	/** Off screen, nothing runs. */
	watchView() {
		const canvas = this.canvas();

		if ( ! canvas || ! window.IntersectionObserver ) {
			return;
		}

		this.io = new IntersectionObserver( ( entries ) => {
			this.offScreen = ! entries[ entries.length - 1 ].isIntersecting;
			( this.floats || [] ).forEach( ( f ) => ( this.offScreen || f.held.size ? f.anim.pause() : f.anim.play() ) );
		}, { rootMargin: '120px' } );
		this.io.observe( canvas );
	}

	// ---------------------------------------------------------------- the editor's grips

	editor() {
		const editor = window.parent;

		return editor && editor !== window && editor.$e && editor.refraction ? editor : null;
	}

	buildGrips() {
		const editor = this.editor();
		const canvas = this.canvas();

		if ( ! this.isEdit || ! editor || ! canvas || this.grips ) {
			return;
		}

		const layer = document.createElement( 'div' );

		layer.className = 'rf-fc-grips';
		canvas.insertAdjacentElement( 'afterend', layer );

		if ( 'static' === window.getComputedStyle( canvas.parentElement ).position ) {
			canvas.parentElement.style.position = 'relative';
		}

		this.grips = { layer, map: new Map() };

		const tick = () => {
			this.placeGrips();
			this.gripFrame = window.requestAnimationFrame( tick );
		};

		this.gripFrame = window.requestAnimationFrame( tick );
	}

	removeGrips() {
		window.cancelAnimationFrame( this.gripFrame );

		if ( this.grips ) {
			this.grips.layer.remove();
			this.grips = null;
		}
	}

	/** One grip per free item, kept at its top left corner (where the item floats to). */
	placeGrips() {
		if ( ! this.grips ) {
			return;
		}

		const { layer, map } = this.grips;
		const items = this.items();
		const base = layer.getBoundingClientRect();

		map.forEach( ( grip, el ) => {
			if ( ! items.includes( el ) ) {
				grip.remove();
				map.delete( el );
			}
		} );

		items.forEach( ( el, i ) => {
			let grip = map.get( el );

			if ( ! grip ) {
				grip = this.makeGrip( el );
				map.set( el, grip );
				layer.appendChild( grip );
			}

			const free = 'absolute' === window.getComputedStyle( el ).position;

			grip.hidden = ! free || this.isOff( el );

			if ( free ) {
				const r = el.getBoundingClientRect();

				grip.style.translate = `${ ( r.left - base.left ).toFixed( 1 ) }px ${ ( r.top - base.top ).toFixed( 1 ) }px`;
				grip.setAttribute( 'aria-label', ( this.canvas().dataset.moveLabel || 'Move item %d' ).replace( '%d', i + 1 ) );
			}
		} );
	}

	/** An item not shown just now (Device Showcase: a card of another slide) has no grip. */
	isOff() {
		return false;
	}

	makeGrip( el ) {
		const grip = document.createElement( 'button' );

		grip.type = 'button';
		grip.className = 'rf-fc-grip';
		grip.innerHTML = GRIP_ICON;
		grip.addEventListener( 'pointerdown', ( e ) => this.dragStart( e, el, grip ) );
		grip.addEventListener( 'click', ( e ) => {
			e.preventDefault();
			e.stopPropagation();
		} );
		grip.addEventListener( 'keydown', ( e ) => this.nudge( e, el ) );

		return grip;
	}

	containerOf( el ) {
		const editor = this.editor();

		return editor && el.dataset.id ? editor.refraction.getContainer( el.dataset.id ) : null;
	}

	/** The canvas may be scaled (a Transform on the widget): pointer distances are divided by that. */
	ratio() {
		const canvas = this.canvas();

		return ( canvas.getBoundingClientRect().width / canvas.offsetWidth ) || 1;
	}

	/**
	 * While moved by hand: an inline place from the top left.
	 *
	 * @param {HTMLElement} el   The item.
	 * @param {number}      left From the canvas's left, px.
	 * @param {number}      top  From the canvas's top, px.
	 */
	placeInline( el, left, top ) {
		Object.assign( el.style, { left: left + 'px', top: top + 'px', right: 'auto', bottom: 'auto' } );
	}

	dragStart( event, el, grip ) {
		if ( 0 !== event.button ) {
			return;
		}

		event.preventDefault();
		event.stopPropagation();

		const ratio = this.ratio();
		const x0 = event.clientX;
		const y0 = event.clientY;
		const left0 = el.offsetLeft;
		const top0 = el.offsetTop;
		const float = this.floatOf( el );
		let left = left0;
		let top = top0;
		let moved = false;

		const move = ( e ) => {
			if ( ! moved && Math.hypot( e.clientX - x0, e.clientY - y0 ) < 3 ) {
				return;
			}

			if ( ! moved ) {
				moved = true;
				float?.hold( 'drag' );
				el.classList.add( 'is-dragged' );
				grip.classList.add( 'is-dragging' );
			}

			left = left0 + ( ( e.clientX - x0 ) / ratio );
			top = top0 + ( ( e.clientY - y0 ) / ratio );
			this.placeInline( el, left, top );
		};

		const up = () => {
			window.removeEventListener( 'pointermove', move );
			window.removeEventListener( 'pointerup', up );
			window.removeEventListener( 'pointercancel', up );
			grip.classList.remove( 'is-dragging' );

			if ( moved ) {
				this.commit( el, left, top );
				float?.release( 'drag' );
			} else {
				// A click on the grip selects the item, for its settings.
				const container = this.containerOf( el );

				if ( container ) {
					this.editor().$e.run( 'document/elements/select', { container } );
				}
			}
		};

		window.addEventListener( 'pointermove', move );
		window.addEventListener( 'pointerup', up );
		window.addEventListener( 'pointercancel', up );
	}

	/**
	 * Arrow keys on a grip: 1px, with Shift 10px.
	 *
	 * @param {KeyboardEvent} e  The key.
	 * @param {HTMLElement}   el The item.
	 */
	nudge( e, el ) {
		const step = e.shiftKey ? 10 : 1;
		const d = { ArrowLeft: [ -step, 0 ], ArrowRight: [ step, 0 ], ArrowUp: [ 0, -step ], ArrowDown: [ 0, step ] }[ e.key ];

		if ( ! d ) {
			return;
		}

		e.preventDefault();
		e.stopPropagation();
		this.commit( el, el.offsetLeft + d[ 0 ], el.offsetTop + d[ 1 ] );
	}

	/**
	 * Writes the place (left, top in px of the canvas) as the item's offsets for the screen size shown: from the side
	 * its Horizontal and Vertical Orientation say, in the unit that offset has (px stays px, any other becomes %).
	 *
	 * @param {HTMLElement} el   The item.
	 * @param {number}      left From the canvas's left, px.
	 * @param {number}      top  From the canvas's top, px.
	 */
	commit( el, left, top ) {
		const editor = this.editor();
		const container = this.containerOf( el );
		const canvas = this.canvas();

		if ( ! editor || ! container || ! canvas ) {
			return;
		}

		const w = canvas.offsetWidth || 1;
		const h = canvas.offsetHeight || 1;
		const rtl = document.body.classList.contains( 'rtl' );
		const fromRight = ( 'end' === container.settings.get( '_offset_orientation_h' ) ) !== rtl;
		const fromBottom = 'end' === container.settings.get( '_offset_orientation_v' );
		const mode = editor.refraction.channels.deviceMode.request( 'currentMode' ) || 'desktop';
		const suffix = 'desktop' === mode ? '' : '_' + mode;
		const keyX = ( 'end' === container.settings.get( '_offset_orientation_h' ) ? '_offset_x_end' : '_offset_x' ) + suffix;
		const keyY = ( fromBottom ? '_offset_y_end' : '_offset_y' ) + suffix;
		const px = {
			x: fromRight ? w - ( left + el.offsetWidth ) : left,
			y: fromBottom ? h - ( top + el.offsetHeight ) : top,
		};
		const unitOf = ( key ) => {
			const own = container.settings.get( key );
			const desktop = container.settings.get( key.replace( suffix, '' ) );
			const unit = ( own && '' !== own.size && own.unit ) || desktop?.unit || '%';

			return 'px' === unit ? 'px' : '%';
		};
		const value = ( n, unit, size ) => ( { unit, size: Math.round( ( '%' === unit ? n / size * 100 : n ) * 10 ) / 10, sizes: [] } );
		const settings = {
			[ keyX ]: value( px.x, unitOf( keyX ), w ),
			[ keyY ]: value( px.y, unitOf( keyY ), h ),
		};

		if ( ! container.settings.get( 'position' ) ) {
			settings.position = 'absolute';
		}

		editor.$e.run( 'document/elements/settings', { container, settings, options: { external: true } } );

		// The printed CSS takes over from the inline place.
		window.requestAnimationFrame( () => window.requestAnimationFrame( () => {
			[ 'left', 'top', 'right', 'bottom' ].forEach( ( p ) => el.style.removeProperty( p ) );
			el.classList.remove( 'is-dragged' );
		} ) );
	}

	// ---------------------------------------------------------------- life

	/** The editor adds, removes and moves items without drawing the widget again: the floating follows. */
	watchItems() {
		const canvas = this.canvas();

		if ( ! this.isEdit || ! canvas || ! window.MutationObserver ) {
			return;
		}

		this.mo = new MutationObserver( () => this.restartSoon() );
		this.mo.observe( canvas, { childList: true } );
	}

	/** A Floating setting changed: start again with it (once, however many arrive together). */
	restartSoon() {
		window.clearTimeout( this.restartTimer );
		this.restartTimer = window.setTimeout( () => this.startFloat(), 30 );
	}

	/**
	 * In the editor, any change of a Floating setting restarts the floating: from the panel, and also from undo, redo
	 * or a script (onElementChange only hears the panel's controls).
	 */
	watchSettings() {
		const container = this.isEdit && this.editor()?.refraction.getContainer( this.getID() );

		if ( ! container?.settings ) {
			return;
		}

		this.settingsModel = container.settings;
		this.onSettings = ( model ) => {
			if ( Object.keys( model.changed || {} ).some( ( key ) => 0 === key.indexOf( 'float' ) ) ) {
				this.restartSoon();
			}
		};
		this.settingsModel.on( 'change', this.onSettings );

		// An item's own Floating: the list hears its rows.
		this.rows = this.settingsModel.get( 'items' );
		this.onRows = () => this.restartSoon();
		this.rows?.on?.( 'change add remove', this.onRows );
	}

	/** Another screen size (a phone turned, a window resized, the editor's switcher): its own settings apply. */
	watchDevice() {
		this.device = refractionFrontend.getCurrentDeviceMode();
		this.onResize = () => {
			const device = refractionFrontend.getCurrentDeviceMode();

			if ( device !== this.device ) {
				this.device = device;
				this.onDevice();
			}
		};
		window.addEventListener( 'resize', this.onResize );
	}

	onDevice() {
		this.restartSoon();
	}

	onInit( ...args ) {
		super.onInit( ...args );
		this.watchView();
		this.watchSettings();
		this.watchDevice();
		// In Edit Mode the items are drawn just after the widget: wait for them.
		this.startTimer = window.setTimeout( () => {
			this.startFloat();
			this.buildGrips();
			this.watchItems();
		}, this.isEdit ? 300 : 0 );
	}

	onDestroy() {
		window.clearTimeout( this.startTimer );
		window.clearTimeout( this.restartTimer );
		this.stopFloat();
		this.removeGrips();
		this.io?.disconnect();
		this.mo?.disconnect();
		window.removeEventListener( 'resize', this.onResize );
		this.settingsModel?.off( 'change', this.onSettings );
		this.rows?.off?.( 'change add remove', this.onRows );
		super.onDestroy();
	}

	onElementChange( propertyName ) {
		if ( 0 === propertyName.indexOf( 'float' ) ) {
			this.restartSoon();
		}
	}
}

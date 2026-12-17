/**
 * Hotspot: opens and closes the tooltips (click, hover/focus or always visible) and keeps them inside the image box.
 *
 * Edit Mode (0.182.0): a marker is dragged into place and its Horizontal / Vertical Position saved for the screen size
 * shown; a click without moving opens its tooltip (any trigger), and the tooltips left open stay open when the widget
 * is drawn again after a change, so a marker's container can be worked on.
 */
const openInEditor = new Map();

export default class Hotspot extends refractionModules.frontend.handlers.Base {
	getDefaultSettings() {
		return {
			selectors: {
				wrapper: '.refraction-hotspot',
				point: '.refraction-hotspot__point',
				marker: '.refraction-hotspot__marker',
				tip: '.refraction-hotspot__tip',
			},
		};
	}

	getDefaultElements() {
		const selectors = this.getSettings( 'selectors' );

		return {
			$wrapper: this.$element.find( selectors.wrapper ),
			$points: this.$element.find( selectors.point ),
		};
	}

	getTrigger() {
		return this.elements.$wrapper.attr( 'data-trigger' ) || 'click';
	}

	setOpen( point, open ) {
		const marker = point.querySelector( '.refraction-hotspot__marker' ),
			tip = point.querySelector( '.refraction-hotspot__tip' );

		if ( ! marker || ! tip ) {
			return;
		}

		point.classList.toggle( 'is-open', open );
		marker.setAttribute( 'aria-expanded', open ? 'true' : 'false' );
		tip.hidden = ! open;

		if ( this.isEdit ) {
			const opened = openInEditor.get( this.getID() ) || new Set();
			const item = this.itemId( point );

			if ( open ) {
				opened.add( item );
			} else {
				opened.delete( item );
			}

			openInEditor.set( this.getID(), opened );
		}

		if ( open ) {
			this.keepInside( point, tip );
		}
	}

	// Shift the tooltip sideways when it would stick out of the widget.
	keepInside( point, tip ) {
		tip.style.setProperty( '--refraction-hs-shift', '0px' );

		const box = this.elements.$wrapper[ 0 ].getBoundingClientRect(),
			rect = tip.getBoundingClientRect();
		let shift = 0;

		if ( rect.left < box.left ) {
			shift = box.left - rect.left;
		} else if ( rect.right > box.right ) {
			shift = box.right - rect.right;
		}

		tip.style.setProperty( '--refraction-hs-shift', `${ Math.round( shift ) }px` );
	}

	closeAll( except ) {
		this.elements.$points.each( ( i, point ) => {
			if ( point !== except ) {
				this.setOpen( point, false );
			}
		} );
	}

	/**
	 * The repeater item's id, from the point's class (refraction-repeater-item-{id}).
	 *
	 * @param {Element} point
	 * @return {string} The id.
	 */
	itemId( point ) {
		const match = /refraction-repeater-item-([\w-]+)/.exec( point.className );

		return match ? match[ 1 ] : '';
	}

	editor() {
		const win = window.parent && window.parent !== window ? window.parent : window;

		return { ed: win.refraction || window.refraction, run: win.$e || window.$e };
	}

	/**
	 * Edit Mode: press a marker and move it; on release its place (in % of the image) is saved for the screen size
	 * shown, in one history step.
	 *
	 * @param {PointerEvent} event
	 */
	onDragStart( event ) {
		const marker = event.target.closest( '.refraction-hotspot__marker' );
		const point = marker && marker.closest( '.refraction-hotspot__point' );
		const box = this.elements.$wrapper[ 0 ];

		if ( ! point || 0 !== event.button || event.rfHsTaken || point.parentElement !== box ) {
			return;
		}

		event.rfHsTaken = true;
		// The editor's own drag of the whole widget would take over (and cancel this one) after a few pixels.
		event.preventDefault();
		event.stopPropagation();

		const rect = box.getBoundingClientRect();
		const start = { x: event.clientX, y: event.clientY, left: point.offsetLeft, top: point.offsetTop };
		let moved = false;
		let place = null;

		marker.setPointerCapture( event.pointerId );

		const move = ( e ) => {
			const dx = e.clientX - start.x;
			const dy = e.clientY - start.y;

			if ( ! moved && Math.abs( dx ) + Math.abs( dy ) < 4 ) {
				return;
			}

			moved = true;
			point.classList.add( 'is-dragging' );

			const clamp = ( v ) => Math.max( 0, Math.min( 100, Math.round( v * 10 ) / 10 ) );
			place = {
				x: clamp( ( start.left + dx ) / rect.width * 100 ),
				y: clamp( ( start.top + dy ) / rect.height * 100 ),
			};
			point.style.left = place.x + '%';
			point.style.top = place.y + '%';
		};
		const up = () => {
			marker.removeEventListener( 'pointermove', move );
			marker.removeEventListener( 'pointerup', up );
			marker.removeEventListener( 'pointercancel', up );
			point.classList.remove( 'is-dragging' );

			if ( ! moved || ! place ) {
				return;
			}

			// The click that ends a drag opens nothing (only that click: dropped if none comes).
			const swallow = ( e ) => {
				e.stopPropagation();
				e.preventDefault();
			};

			window.addEventListener( 'click', swallow, { capture: true, once: true } );
			window.setTimeout( () => window.removeEventListener( 'click', swallow, { capture: true } ), 300 );

			this.savePlace( point, place );
		};

		marker.addEventListener( 'pointermove', move );
		marker.addEventListener( 'pointerup', up );
		marker.addEventListener( 'pointercancel', up );
	}

	savePlace( point, place ) {
		const { ed, run } = this.editor();

		try {
			const widget = ed.getContainer( this.getID() );
			const row = ( widget?.repeaters?.hotspots?.children || [] ).find( ( r ) => r.id === this.itemId( point ) );
			const mode = ed.channels?.deviceMode?.request( 'currentMode' ) || 'desktop';
			const key = ( name ) => ( 'desktop' === mode ? name : `${ name }_${ mode }` );

			if ( ! row ) {
				return;
			}

			run.run( 'document/elements/settings', {
				container: row,
				settings: {
					[ key( 'x' ) ]: { unit: '%', size: place.x },
					[ key( 'y' ) ]: { unit: '%', size: place.y },
				},
			} );
		} catch ( e ) {
			// Not in the editor after all: the marker stays where it was dropped until the page is reloaded.
		}

		// The saved setting places it from now on.
		window.setTimeout( () => {
			point.style.removeProperty( 'left' );
			point.style.removeProperty( 'top' );
		}, 50 );
	}

	bindEvents() {
		const trigger = this.getTrigger();

		this.isEdit = this.isEdit || !! refractionFrontend.isEditMode();

		if ( this.isEdit ) {
			this.elements.$wrapper.addClass( 'refraction-hotspot--editing' );
			this.onPointerDownEdit = ( event ) => this.onDragStart( event );
			this.elements.$wrapper[ 0 ]?.addEventListener( 'pointerdown', this.onPointerDownEdit );

			// Tooltips open before the widget was drawn again stay open.
			if ( 'always' !== trigger ) {
				const opened = openInEditor.get( this.getID() );

				this.elements.$points.each( ( i, point ) => {
					if ( opened && opened.has( this.itemId( point ) ) ) {
						this.setOpen( point, true );
					}
				} );
			}
		}

		if ( 'always' === trigger ) {
			this.elements.$points.each( ( i, point ) => this.keepInside( point, point.querySelector( '.refraction-hotspot__tip' ) ) );
			return;
		}

		this.pointerType = 'mouse';

		this.elements.$points.on( 'pointerdown', ( event ) => {
			this.pointerType = event.originalEvent.pointerType || 'mouse';
		} );

		this.elements.$points.on( 'click', '.refraction-hotspot__marker', ( event ) => {
			// In hover mode a mouse click only confirms what hovering already showed; touch has no hover. In Edit Mode a
			// click opens and closes the tooltip whatever the trigger, to work on its container.
			if ( 'hover' === trigger && 'touch' !== this.pointerType && ! this.isEdit ) {
				return;
			}

			const point = event.currentTarget.closest( '.refraction-hotspot__point' );
			const open = ! point.classList.contains( 'is-open' );

			this.closeAll( point );
			this.setOpen( point, open );
		} );

		if ( 'hover' === trigger && ! this.isEdit ) {
			this.elements.$points.on( 'mouseenter focusin', ( event ) => {
				this.closeAll( event.currentTarget );
				this.setOpen( event.currentTarget, true );
			} );

			this.elements.$points.on( 'mouseleave', ( event ) => this.setOpen( event.currentTarget, false ) );
			this.elements.$points.on( 'focusout', ( event ) => {
				if ( ! event.currentTarget.contains( event.relatedTarget ) ) {
					this.setOpen( event.currentTarget, false );
				}
			} );
		}

		this.onKeydown = ( event ) => {
			if ( 'Escape' === event.key ) {
				this.closeAll( null );
			}
		};
		this.onOutside = ( event ) => {
			// Edit Mode: clicking elsewhere in the page (another widget, the panel) leaves the tooltips open to work on.
			if ( this.isEdit ) {
				return;
			}

			if ( ! event.target.closest( '.refraction-hotspot__point' ) || ! this.elements.$wrapper[ 0 ].contains( event.target ) ) {
				this.closeAll( null );
			}
		};

		document.addEventListener( 'keydown', this.onKeydown );
		document.addEventListener( 'pointerdown', this.onOutside );
	}

	unbindEvents() {
		this.elements.$points.off();
		this.elements.$wrapper[ 0 ]?.removeEventListener( 'pointerdown', this.onPointerDownEdit );
		document.removeEventListener( 'keydown', this.onKeydown );
		document.removeEventListener( 'pointerdown', this.onOutside );
	}
}

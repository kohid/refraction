import Hotspot from 'refraction/modules/pro-widgets/assets/js/frontend/handlers/hotspot';

/**
 * Google Maps markers (0.182.0). The map is Google's embed; the markers are a layer over it, drawn and opened like the
 * Hotspot widget's (this extends its script). The view (centre and zoom) is worked out for the box's real size, either
 * to show every marker or the Location at the Zoom, and each marker placed with the Web Mercator sums Google's map
 * uses (a 256 px world at zoom 0, doubling with each step). The layer keeps the map from being moved, so markers stay
 * on their places; when the box changes size the view is worked out again.
 *
 * Edit Mode: an address typed in a marker (or the map's Location) is looked up (refraction/v1/map-geocode, a moment
 * after typing stops) and its point saved in the marker's Map Point; a marker dragged on the map saves the point it
 * was dropped on. A marker not found waits at the bottom middle of the map, to be dragged to its place.
 */
const timers = new Map();
let queue = Promise.resolve();

const world = ( lat, lng ) => {
	const sin = Math.sin( lat * Math.PI / 180 );

	return [ ( ( lng + 180 ) / 360 ) * 256, ( 0.5 - ( Math.log( ( 1 + sin ) / ( 1 - sin ) ) / ( 4 * Math.PI ) ) ) * 256 ];
};
const unworld = ( x, y ) => [
	( Math.atan( Math.sinh( Math.PI * ( 1 - ( ( 2 * y ) / 256 ) ) ) ) * 180 ) / Math.PI,
	( ( x / 256 ) * 360 ) - 180,
];
const round6 = ( v ) => Math.round( v * 1e6 ) / 1e6;
const pointOf = ( text ) => {
	const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec( text || '' );

	return m && Math.abs( +m[ 1 ] ) <= 85 && Math.abs( +m[ 2 ] ) <= 180 ? [ +m[ 1 ], +m[ 2 ] ] : null;
};

export default class MapMarkers extends Hotspot {
	getDefaultSettings() {
		const settings = super.getDefaultSettings();

		settings.selectors.wrapper = '.rf-gmap__layer';

		return settings;
	}

	getDefaultElements() {
		const elements = super.getDefaultElements();

		elements.$map = this.$element.find( '.rf-gmap' );

		return elements;
	}

	onInit( ...args ) {
		super.onInit( ...args );

		const map = this.elements.$map[ 0 ];

		if ( ! map ) {
			return;
		}

		try {
			this.config = JSON.parse( map.getAttribute( 'data-rf-gmap' ) || '{}' );
		} catch ( e ) {
			this.config = {};
		}

		this.place();

		if ( window.ResizeObserver ) {
			let frame = 0;

			this.resizer = new ResizeObserver( () => {
				cancelAnimationFrame( frame );
				frame = requestAnimationFrame( () => this.place() );
			} );
			this.resizer.observe( map );
		}

		if ( this.isEdit ) {
			this.scheduleLookups();
		}
	}

	onDestroy( ...args ) {
		this.resizer?.disconnect();
		super.onDestroy( ...args );
	}

	/**
	 * The centre and zoom that show every point in a W × H box, a margin left for the markers.
	 *
	 * @param {Array}  points [ lat, lng ] each.
	 * @param {number} W      Width (px).
	 * @param {number} H      Height (px).
	 * @return {Object} { lat, lng, zoom }.
	 */
	fit( points, W, H ) {
		const xy = points.map( ( p ) => world( p[ 0 ], p[ 1 ] ) );
		const xs = xy.map( ( p ) => p[ 0 ] );
		const ys = xy.map( ( p ) => p[ 1 ] );
		const spanX = Math.max( ...xs ) - Math.min( ...xs );
		const spanY = Math.max( ...ys ) - Math.min( ...ys );
		const max = this.config.maxZoom || 16;
		let zoom = max;

		if ( spanX > 0 || spanY > 0 ) {
			const fits = Math.min(
				spanX > 0 ? Math.max( 40, W - 120 ) / spanX : Infinity,
				spanY > 0 ? Math.max( 40, H - 120 ) / spanY : Infinity,
			);

			zoom = Math.max( 1, Math.min( max, Math.floor( Math.log2( fits ) ) ) );
		}

		const [ lat, lng ] = unworld( ( Math.max( ...xs ) + Math.min( ...xs ) ) / 2, ( Math.max( ...ys ) + Math.min( ...ys ) ) / 2 );

		return { lat: round6( lat ), lng: round6( lng ), zoom };
	}

	viewUrl( view ) {
		if ( this.config.apiKey ) {
			return `https://www.google.com/maps/embed/v1/view?key=${ encodeURIComponent( this.config.apiKey ) }&center=${ view.lat },${ view.lng }&zoom=${ view.zoom }`;
		}

		return `https://maps.google.com/maps?ll=${ view.lat },${ view.lng }&z=${ view.zoom }&t=m&output=embed`;
	}

	/** Works out the view for the box's size, points the map at it and puts each marker on its place. */
	place() {
		const map = this.elements.$map[ 0 ];
		const iframe = map?.querySelector( 'iframe' );
		const W = map?.clientWidth;
		const H = map?.clientHeight;

		if ( ! iframe || ! W || ! H ) {
			return;
		}

		const placed = [];
		const unplaced = [];

		this.elements.$points.each( ( i, point ) => {
			const lat = parseFloat( point.dataset.lat );
			const lng = parseFloat( point.dataset.lng );

			if ( Number.isFinite( lat ) && Number.isFinite( lng ) ) {
				placed.push( [ point, [ lat, lng ] ] );
			} else {
				unplaced.push( point );
			}
		} );

		const center = Array.isArray( this.config.center ) ? this.config.center : null;
		let view = null;

		if ( 'location' === this.config.view && center ) {
			view = { lat: center[ 0 ], lng: center[ 1 ], zoom: this.config.zoom || 10 };
		} else if ( placed.length ) {
			view = this.fit( placed.map( ( p ) => p[ 1 ] ), W, H );
		} else if ( center ) {
			view = { lat: center[ 0 ], lng: center[ 1 ], zoom: this.config.zoom || 10 };
		}

		if ( ! view ) {
			return;
		}

		const src = this.viewUrl( view );

		if ( iframe.getAttribute( 'src' ) !== src ) {
			iframe.setAttribute( 'src', src );
		}

		const scale = 2 ** view.zoom;
		const [ cx, cy ] = world( view.lat, view.lng );

		this.view = { ...view, W, H, cx, cy, scale };

		placed.forEach( ( [ point, [ lat, lng ] ] ) => {
			const [ x, y ] = world( lat, lng );
			const left = ( W / 2 ) + ( ( x - cx ) * scale );
			const top = ( H / 2 ) + ( ( y - cy ) * scale );

			point.style.left = left + 'px';
			point.style.top = top + 'px';
			point.classList.toggle( 'is-outside', left < 0 || top < 0 || left > W || top > H );
		} );

		// Edit Mode: markers not found yet wait in a row at the bottom middle (clear of the editor's panel), to be
		// dragged to their places.
		unplaced.forEach( ( point, i ) => {
			point.style.left = ( ( W / 2 ) + ( ( i - ( ( unplaced.length - 1 ) / 2 ) ) * 40 ) ) + 'px';
			point.style.top = ( H - 40 ) + 'px';
		} );

		// Open tooltips (always visible ones too) kept inside the map from where their markers now are.
		this.elements.$points.each( ( i, point ) => {
			const tip = point.querySelector( '.refraction-hotspot__tip' );

			if ( tip && ! tip.hidden ) {
				this.keepInside( point, tip );
			}
		} );
	}

	/**
	 * A marker dropped on the map: the point under it saved as its Map Point.
	 *
	 * @param {Element} point The marker's point.
	 * @param {Object}  place { x, y } in % of the map.
	 */
	savePlace( point, place ) {
		const v = this.view;

		if ( ! v ) {
			return;
		}

		const x = v.cx + ( ( ( ( place.x / 100 ) * v.W ) - ( v.W / 2 ) ) / v.scale );
		const y = v.cy + ( ( ( ( place.y / 100 ) * v.H ) - ( v.H / 2 ) ) / v.scale );
		const [ lat, lng ] = unworld( x, y );
		const { ed, run } = this.editor();

		try {
			const widget = ed.getContainer( this.getID() );
			const row = ( widget?.repeaters?.markers?.children || [] ).find( ( r ) => r.id === this.itemId( point ) );

			if ( row ) {
				run.run( 'document/elements/settings', {
					container: row,
					settings: {
						geo: `${ round6( lat ) }, ${ round6( lng ) }`,
						// Kept for this address: it is not looked up again over the dropped place.
						geo_for: row.settings.get( 'address' ) || '',
					},
				} );
			}
		} catch ( e ) {
			// Not in the editor.
		}
	}

	status( text ) {
		const el = this.$element[ 0 ].querySelector( '.rf-gmap__status' );

		if ( el ) {
			el.textContent = text;
			el.hidden = ! text;
		}
	}

	/** Edit Mode: what needs looking up (an address with no point found for it), a moment after typing stops. */
	scheduleLookups() {
		const id = this.getID();

		this.showMissing();
		clearTimeout( timers.get( id ) );
		timers.set( id, setTimeout( () => {
			timers.delete( id );
			queue = queue.then( () => this.lookUpAll() ).catch( () => {} );
		}, 1200 ) );
	}

	jobs() {
		const { ed } = this.editor();
		const widget = ed?.getContainer?.( this.getID() );

		if ( ! widget ) {
			return [];
		}

		const location = String( widget.settings.get( 'address' ) || '' ).trim();
		const jobs = [];

		if ( location && widget.settings.get( 'address_geo_for' ) !== location ) {
			jobs.push( { target: widget, q: location, context: '', geo: 'address_geo', geoFor: 'address_geo_for' } );
		}

		( widget.repeaters?.markers?.children || [] ).forEach( ( row ) => {
			const address = String( row.settings.get( 'address' ) || '' ).trim();

			if ( address && row.settings.get( 'geo_for' ) !== address ) {
				jobs.push( { target: row, q: address, context: location, geo: 'geo', geoFor: 'geo_for' } );
			}
		} );

		return jobs;
	}

	/** Names the markers whose address was not found, so they can be placed by hand. */
	showMissing() {
		const { ed } = this.editor();
		const widget = ed?.getContainer?.( this.getID() );
		const missing = ( widget?.repeaters?.markers?.children || [] ).filter( ( row ) => {
			const address = String( row.settings.get( 'address' ) || '' ).trim();

			return address && row.settings.get( 'geo_for' ) === address && ! pointOf( row.settings.get( 'geo' ) );
		} ).map( ( row ) => row.settings.get( 'label' ) || row.settings.get( 'address' ) );

		this.status( missing.length ? `Not found on the map: ${ missing.join( ', ' ) }. Drag its marker from the bottom of the map to its place, or type its Map Point.` : '' );
	}

	async lookUpAll() {
		const win = window.parent && window.parent !== window ? window.parent : window;
		const api = win.refraction?.config?.mapGeocode;
		const jobs = this.jobs();

		if ( ! api || ! jobs.length ) {
			return;
		}

		const { run } = this.editor();

		let near = '';

		for ( let i = 0; i < jobs.length; i++ ) {
			const job = jobs[ i ];

			this.status( `Finding ${ jobs.length - i } address${ jobs.length - i > 1 ? 'es' : '' } on the map…` );

			const url = new URL( api.url, win.location.href );

			url.searchParams.set( 'q', job.q );
			url.searchParams.set( 'context', job.context );

			const center = pointOf( job.target.settings.get( 'geo' ) ) || this.config.center;

			near = near || ( Array.isArray( center ) ? center.join( ',' ) : '' );
			url.searchParams.set( 'near', near );

			let answer = null;

			try {
				const response = await win.fetch( url.toString(), { credentials: 'same-origin', headers: { 'X-WP-Nonce': api.nonce } } );

				answer = response.ok ? await response.json() : null;
			} catch ( e ) {
				answer = null;
			}

			// Typed on since: this answer is for an old address.
			if ( String( job.target.settings.get( 'address' ) || '' ).trim() !== job.q ) {
				continue;
			}

			if ( ! answer ) {
				continue; // The lookup failed (no connection): tried again the next time the widget is drawn.
			}

			// Not found: a marker loses its old point; the map's Location keeps its own.
			let found = answer.found ? `${ answer.lat }, ${ answer.lng }` : '';

			if ( ! answer.found && 'geo' !== job.geo ) {
				found = job.target.settings.get( job.geo );
			}

			run.run( 'document/elements/settings', {
				container: job.target,
				settings: {
					[ job.geo ]: found,
					[ job.geoFor ]: job.q,
				},
			} );
		}

		this.showMissing();
	}
}

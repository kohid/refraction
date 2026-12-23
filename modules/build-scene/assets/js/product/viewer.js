import {
	ACESFilmicToneMapping,
	Box3,
	DirectionalLight,
	HemisphereLight,
	Matrix3,
	Mesh,
	PCFShadowMap,
	PerspectiveCamera,
	PlaneGeometry,
	PMREMGenerator,
	Raycaster,
	Scene,
	ShadowMaterial,
	SRGBColorSpace,
	Vector2,
	Vector3,
	WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LIGHTS } from '../lights.js';
import { loadModel } from '../load-model.js';
import { sampleChair } from './sample-chair.js';
import { cardPlace, clamp, facing, fitDistance, formatPlace, FOV, nearestTurn, parsePlace, readSettings } from './view.js';

const RAD = Math.PI / 180;
const REST = 3500; // After a visitor let go, it starts turning by itself again.

/**
 * One product in 3D: visitors turn it, come closer and open the points on it. It draws only when something changed and
 * only while it is on the screen. In the editor it stays alive while the widget is drawn again (adopt()), so changing a
 * setting never loads the model again.
 */
export class ProductViewer {
	/**
	 * @param {HTMLElement} root The widget's `.rfpv`.
	 * @param {Object}      kit  `animate` (animejs), `draco` (decoder folder), `texts`, `editor` (in the editor's preview).
	 */
	constructor( root, kit ) {
		this.kit = kit;
		this.reduced = window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
		this.listeners = [];
		this.canvas = root.querySelector( '.rfpv-canvas' );
		this.open = null;
		this.visible = true;
		this.touched = 0;
		this.hovering = false;
		this.behind = new Map();
		this.checked = 0;
		// Where the view is: turn and tilt in degrees, how close, and what is in its middle (from the model's middle).
		this.view = { yaw: 0, pitch: 0, zoom: 1, x: 0, y: 0, z: 0, lift: 0 };
		this.ready = new Promise( ( resolve, reject ) => {
			this.settled = { resolve, reject };
		} );
		this.ready.catch( () => {} );
		this.attach( root );
		this.start();
	}

	// ---------------------------------------------------------------- markup

	/**
	 * Takes the widget's markup: finds its pieces and listens to them.
	 *
	 * @param {HTMLElement} root The widget's `.rfpv`.
	 */
	attach( root ) {
		this.listeners.forEach( ( off ) => off() );
		this.listeners = [];
		this.root = root;
		this.hovering = false;
		this.held = false;
		this.dragged = null;
		root.rfProductViewer = this;
		const data = JSON.parse( root.dataset.rfpv || '{}' );
		this.source = data.source;
		this.model = data.model;
		this.cfg = readSettings( data.settings || {} );
		this.stage = root.querySelector( '.rfpv-stage' );
		this.bar = root.querySelector( '.rfpv-load' );
		this.status = root.querySelector( '.rfpv-status' );
		this.tools = root.querySelector( '.rfpv-tools' );
		this.points = [ ...root.querySelectorAll( '.rfpv-item' ) ].map( ( item ) => ( {
			item,
			id: item.dataset.row,
			marker: item.querySelector( '.rfpv-point' ),
			card: item.querySelector( '.rfpv-card' ),
			place: parsePlace( item.dataset.place ),
			turn: '1' === item.dataset.turn,
			zoom: Number( item.dataset.zoom ) || 1,
		} ) );
		this.bind();
	}

	/**
	 * The editor drew the widget again: the running canvas moves into the new markup and takes its settings.
	 *
	 * @param {HTMLElement} root The new `.rfpv`.
	 */
	adopt( root ) {
		const open = this.open ? this.open.id : this.wanted;
		root.querySelector( '.rfpv-canvas' ).replaceWith( this.canvas );
		this.open = null;
		this.attach( root );

		if ( this.product ) {
			this.root.classList.add( 'is-ready' );
			this.placePoints();
			this.resize();
			this.applyLight();
			// Where the points are now, before one of them opens beside its marker.
			this.aim();
			this.markers( performance.now(), true );
			const again = this.points.find( ( p ) => open && p.id === open );
			this.wanted = again ? '' : open;

			if ( again ) {
				this.openPoint( again, { still: true } );
			}

			this.markSpin();
			this.kick();
		} else if ( this.failed ) {
			this.fail( this.failed );
		}
	}

	/**
	 * Settings that only change the view (editor): no new markup needed.
	 *
	 * @param {Object} settings The panel's settings.
	 */
	update( settings ) {
		const before = this.cfg;
		this.cfg = readSettings( settings );

		if ( ! this.product ) {
			return;
		}

		if ( [ 'angle', 'tilt', 'size' ].some( ( k ) => before[ k ] !== this.cfg[ k ] ) ) {
			this.close();
			this.goHome( 250 );
		}

		this.resize();
		this.applyLight();
		this.markSpin();
		this.touched = 0;
		this.kick();
	}

	on( target, type, fn, options ) {
		if ( target ) {
			target.addEventListener( type, fn, options );
			this.listeners.push( () => target.removeEventListener( type, fn, options ) );
		}
	}

	say( text ) {
		if ( this.status ) {
			this.status.textContent = text;
		}
	}

	fail( message ) {
		this.failed = message;
		this.root.classList.remove( 'is-loading', 'is-ready' );
		this.root.classList.add( 'is-failed' );
		this.say( message );
	}

	// ---------------------------------------------------------------- scene

	async start() {
		const { texts } = this.kit;

		try {
			this.renderer = new WebGLRenderer( { canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' } );
		} catch ( e ) {
			this.fail( texts.noWebgl );
			this.settled.reject( e );

			return;
		}

		const small = window.matchMedia( '(max-width: 767px)' ).matches;
		this.renderer.setPixelRatio( Math.min( window.devicePixelRatio || 1, 2 ) );
		this.renderer.outputColorSpace = SRGBColorSpace;
		this.renderer.toneMapping = ACESFilmicToneMapping;
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = PCFShadowMap;
		// The light and the product stand still, only the camera moves: the shadow is drawn once.
		this.renderer.shadowMap.autoUpdate = false;
		this.scene = new Scene();
		this.camera = new PerspectiveCamera( FOV, 1, 0.01, 100 );
		this.ray = new Raycaster();
		const pmrem = new PMREMGenerator( this.renderer );
		this.scene.environment = pmrem.fromScene( new RoomEnvironment(), 0.04 ).texture;
		pmrem.dispose();
		this.hemi = new HemisphereLight();
		this.sun = new DirectionalLight();
		this.sun.castShadow = true;
		this.sun.shadow.mapSize.set( small ? 1024 : 2048, small ? 1024 : 2048 );
		this.sun.shadow.bias = -0.0004;
		this.sun.shadow.radius = 5;
		this.scene.add( this.hemi, this.sun, this.sun.target );
		this.root.classList.add( 'is-loading' );

		try {
			const model = 'sample' === this.source ? sampleChair() : ( await loadModel( this.model, this.kit.draco, ( share ) => {
				this.bar.style.setProperty( '--rfpv-loaded', share.toFixed( 3 ) );
			} ) ).scene;

			if ( this.disposed ) {
				return;
			}

			this.prepare( model );
		} catch ( e ) {
			if ( ! this.disposed ) {
				this.fail( texts.failed );
				this.settled.reject( e );
			}

			return;
		}

		this.root.classList.remove( 'is-loading' );
		this.root.classList.add( 'is-ready' );
		this.settled.resolve( this );
		this.kick();
	}

	/**
	 * Measures the model, and gives it its floor and shadow.
	 *
	 * @param {Object3D} model The product.
	 */
	prepare( model ) {
		model.updateMatrixWorld( true );
		const box = new Box3().setFromObject( model );

		if ( box.isEmpty() ) {
			throw new Error( 'The model has nothing to show.' );
		}

		const size = box.getSize( new Vector3() );
		this.product = model;
		this.scene.add( model );
		this.center = box.getCenter( new Vector3() );
		this.radius = Math.max( 1e-6, size.length() / 2 );
		this.size = size.toArray();
		let triangles = 0;
		model.traverse( ( o ) => {
			if ( o.isMesh ) {
				o.castShadow = true;
				o.receiveShadow = true;
				triangles += ( o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position?.count || 0 ) / 3;
			}
		} );
		// Looking whether a point is behind the product takes longer on a heavy model: only when the view stands still.
		this.heavy = triangles > 150000;
		this.floor = new Mesh( new PlaneGeometry( this.radius * 14, this.radius * 14 ), new ShadowMaterial() );
		this.floor.rotation.x = -Math.PI / 2;
		this.floor.position.set( this.center.x, box.min.y - ( this.radius * 0.002 ), this.center.z );
		this.floor.receiveShadow = true;
		this.scene.add( this.floor );
		const cam = this.sun.shadow.camera;
		cam.left = cam.bottom = -this.radius * 1.9;
		cam.right = cam.top = this.radius * 1.9;
		cam.near = this.radius * 0.1;
		cam.far = this.radius * 6;
		cam.updateProjectionMatrix();
		this.sun.shadow.normalBias = this.radius * 0.015;
		this.sun.target.position.copy( this.center );
		this.placePoints();
		this.view = { ...this.home(), lift: 0 };
		this.applyLight();
		this.resize();
		this.markSpin();
	}

	applyLight() {
		const preset = LIGHTS[ this.cfg.light ];
		this.hemi.color.set( preset.sky );
		this.hemi.groundColor.set( preset.ground );
		this.hemi.intensity = preset.hemi;
		this.sun.color.set( preset.sun );
		this.sun.intensity = preset.power;
		this.sun.position.copy( this.center ).addScaledVector( new Vector3( ...preset.dir ).normalize(), this.radius * 3 );
		this.scene.environmentIntensity = preset.env;
		this.renderer.toneMappingExposure = this.cfg.strength / 100;
		this.floor.visible = this.cfg.shadow;
		this.floor.material.opacity = 'dusk' === this.cfg.light ? 0.36 : 0.24;
		this.renderer.shadowMap.needsUpdate = true;
	}

	/** A point with no place yet (added with the list's own button) starts in the middle of the front. */
	placePoints() {
		for ( const p of this.points ) {
			if ( ! p.place ) {
				p.place = this.frontPlace();
			}
		}
	}

	frontPlace() {
		if ( ! this.front ) {
			const from = new Vector3( 0, this.radius * 0.6, this.radius * 4 ).add( this.center );
			this.ray.set( from, this.center.clone().sub( from ).normalize() );
			const hit = this.hit();
			this.front = hit ? parsePlace( hit ) : { at: [ 0, 0, 0 ], out: [ 0, 0, 1 ] };
		}

		return this.front;
	}

	resize() {
		const w = this.stage.clientWidth;
		const h = this.stage.clientHeight;

		if ( ! this.product || ! w || ! h ) {
			return;
		}

		this.w = w;
		this.h = h;
		this.renderer.setSize( w, h, false );
		this.camera.aspect = w / h;
		this.distance = fitDistance( this.size, FOV, w / h ) / ( this.cfg.size / 100 );
	}

	// ---------------------------------------------------------------- the view

	home() {
		return { yaw: this.cfg.angle, pitch: this.cfg.tilt, zoom: 1, x: 0, y: 0, z: 0 };
	}

	/**
	 * Moves the view, with animejs; at once for visitors who ask for less motion.
	 *
	 * @param {Object} to       Parts of the view.
	 * @param {number} duration Milliseconds.
	 * @param {string} ease     An animejs ease.
	 */
	move( to, duration = 900, ease = 'inOut(3)' ) {
		this.moving?.pause();
		this.moving = null;

		if ( undefined !== to.yaw ) {
			to = { ...to, yaw: nearestTurn( this.view.yaw, to.yaw ) };
		}

		if ( this.reduced || ! duration ) {
			Object.assign( this.view, to );
			this.kick();

			return;
		}

		this.moving = this.kit.animate( this.view, {
			...to,
			duration,
			ease,
			onUpdate: () => this.kick(),
			onComplete: () => {
				this.moving = null;
				this.kick();
			},
		} );
	}

	goHome( duration ) {
		this.move( { ...this.home(), lift: 0 }, duration );
	}

	zoomTo( zoom, duration = 350 ) {
		const next = clamp( zoom, 0.6, this.cfg.maxZoom );
		// Coming back out, the middle of the product comes back to the middle of the stage.
		this.move( next <= 1 && ! this.open ? { zoom: next, x: 0, y: 0, z: 0 } : { zoom: next }, duration, 'out(3)' );
	}

	kick() {
		if ( ! this.raf && this.product && this.visible && ! this.disposed ) {
			this.raf = window.requestAnimationFrame( ( now ) => this.frame( now ) );
		}
	}

	spinning( now = performance.now() ) {
		return this.cfg.spin && ! this.stopped && ! this.reduced && ! this.open && ! this.moving && ! this.held && ! this.hovering && ! this.picking && now - this.touched > REST;
	}

	frame( now ) {
		this.raf = 0;

		if ( this.disposed || ! this.visible || ! this.w ) {
			return;
		}

		const turning = this.spinning( now );

		if ( turning ) {
			this.view.yaw += this.cfg.speed * Math.min( 0.1, ( now - ( this.last || now ) ) / 1000 );
		}

		this.last = turning ? now : 0;
		this.aim();
		this.renderer.render( this.scene, this.camera );
		this.markers( now, turning || !! this.moving || !! this.held );
		this.frames = ( this.frames || 0 ) + 1;
		window.clearTimeout( this.waiting );

		if ( turning ) {
			this.kick();
		} else if ( this.cfg.spin && ! this.stopped && ! this.reduced && ! this.open && ! this.held && ! this.hovering ) {
			this.waiting = window.setTimeout( () => this.kick(), Math.max( 50, REST - ( now - this.touched ) + 20 ) );
		}
	}

	aim() {
		const { yaw, pitch, zoom, x, y, z, lift } = this.view;
		const far = this.distance / zoom;
		const middle = new Vector3( x, y, z ).multiplyScalar( this.radius ).add( this.center );
		const flat = Math.cos( pitch * RAD ) * far;
		this.camera.position.set( middle.x + ( Math.sin( yaw * RAD ) * flat ), middle.y + ( Math.sin( pitch * RAD ) * far ), middle.z + ( Math.cos( yaw * RAD ) * flat ) );
		this.camera.near = Math.max( far - ( this.radius * 3 ), far / 100 );
		this.camera.far = far + ( this.radius * 12 );
		this.camera.lookAt( middle );

		if ( lift ) {
			this.camera.setViewOffset( this.w, this.h, 0, this.h * lift, this.w, this.h );
		} else {
			this.camera.clearViewOffset();
		}

		this.camera.updateProjectionMatrix();
		this.camera.updateMatrixWorld();
	}

	// ---------------------------------------------------------------- points

	worldOf( place ) {
		return new Vector3( ...place.at ).multiplyScalar( this.radius ).add( this.center );
	}

	/**
	 * Puts the markers on their places; those behind the product step back.
	 *
	 * @param {number}  now    The frame's time.
	 * @param {boolean} moving The view is still moving.
	 */
	markers( now, moving ) {
		const look = ! moving || ( ! this.heavy && now - this.checked > 120 );

		if ( look ) {
			this.checked = now;
		} else {
			window.clearTimeout( this.later );
			this.later = window.setTimeout( () => this.kick(), 160 );
		}

		for ( const p of this.points ) {
			const world = this.worldOf( p.place );
			const away = world.clone().sub( this.camera.position );
			const far = away.length();
			const turned = away.normalize().dot( new Vector3( ...p.place.out ) ) > 0.15;

			if ( turned ) {
				this.behind.set( p.id, true );
			} else if ( look ) {
				this.ray.set( this.camera.position, away );
				const hit = this.ray.intersectObject( this.product, true )[ 0 ];
				this.behind.set( p.id, !! hit && hit.distance < far - ( this.radius * 0.03 ) );
			}

			const at = world.project( this.camera );
			p.x = ( at.x + 1 ) / 2 * this.w;
			p.y = ( 1 - at.y ) / 2 * this.h;
			p.item.style.setProperty( '--rfpv-x', `${ p.x.toFixed( 1 ) }px` );
			p.item.style.setProperty( '--rfpv-y', `${ p.y.toFixed( 1 ) }px` );
			p.item.classList.toggle( 'is-behind', !! this.behind.get( p.id ) && p !== this.open && p !== this.dragged );
		}

		this.placeCard();
	}

	placeCard() {
		if ( ! this.open?.card ) {
			return;
		}

		const { card, x, y } = this.open;

		// Its own width, not the full width it has along the bottom.
		if ( ! this.open.width ) {
			delete card.dataset.mode;
			this.open.width = card.offsetWidth;
		}

		const to = cardPlace( [ x, y ], [ this.open.width, card.offsetHeight ], [ this.w, this.h ] );

		if ( card.dataset.mode !== to.mode ) {
			card.dataset.mode = to.mode;
			this.root.classList.toggle( 'has-sheet', 'sheet' === to.mode );
		}

		card.style.setProperty( '--rfpv-cx', `${ to.x.toFixed( 1 ) }px` );
		card.style.setProperty( '--rfpv-cy', `${ to.y.toFixed( 1 ) }px` );
	}

	/**
	 * Opens a point's card and turns the product to it.
	 *
	 * @param {Object}  p
	 * @param {Object}  how
	 * @param {boolean} how.still The view stays (the editor drew the widget again).
	 * @param {boolean} how.focus Move the keyboard into the card.
	 */
	openPoint( p, { still = false, focus = false } = {} ) {
		if ( this.open === p ) {
			return;
		}

		this.close( { stay: true } );
		this.open = p;
		p.marker.setAttribute( 'aria-expanded', 'true' );
		p.item.classList.add( 'is-open' );
		this.root.classList.add( 'has-open' );

		if ( p.card ) {
			p.card.hidden = false;
			p.width = 0;
			this.placeCard();
		}

		const sheet = p.card && 'sheet' === p.card.dataset.mode;
		// A sheet covers the bottom of the stage: what is shown moves up into the part that stays free.
		const lift = sheet ? Math.min( 0.3, ( p.card.offsetHeight + 12 ) / this.h / 2 ) : 0;

		if ( still ) {
			this.view.lift = lift;
		} else {
			const side = facing( p.place.out, p.place.at );
			const zoom = clamp( p.zoom, 0.6, 6 );
			const share = zoom > 1 ? 0.5 : 0;
			this.move( { ...( p.turn ? side : {} ), zoom, x: p.place.at[ 0 ] * share, y: p.place.at[ 1 ] * share, z: p.place.at[ 2 ] * share, lift } );

			if ( p.card && ! this.reduced ) {
				this.kit.animate( p.card, { opacity: [ 0, 1 ], translateY: [ 10, 0 ], duration: 320, ease: 'out(3)' } );
			}
		}

		if ( focus && p.card ) {
			p.card.focus( { preventScroll: true } );
		}

		this.kick();
	}

	/**
	 * Closes the open card.
	 *
	 * @param {Object}  how
	 * @param {boolean} how.stay  The view stays (another point opens).
	 * @param {boolean} how.focus The keyboard goes back to the marker.
	 */
	close( { stay = false, focus = false } = {} ) {
		const p = this.open;
		this.wanted = '';

		if ( ! p ) {
			return;
		}

		this.open = null;
		p.marker.setAttribute( 'aria-expanded', 'false' );
		p.item.classList.remove( 'is-open' );
		this.root.classList.remove( 'has-open', 'has-sheet' );

		if ( p.card ) {
			p.card.hidden = true;
			delete p.card.dataset.mode;
		}

		if ( focus ) {
			p.marker.focus( { preventScroll: true } );
		}

		if ( ! stay ) {
			this.touched = performance.now();
			this.move( { zoom: 1, x: 0, y: 0, z: 0, lift: 0 }, 700 );
		}

		this.kick();
	}

	// ---------------------------------------------------------------- visitors

	bind() {
		const { stage, canvas } = this;
		const touchHint = () => {
			this.touched = performance.now();
			this.root.classList.add( 'is-touched' );
		};
		const fingers = new Map();
		let spread = 0;
		let press = null;
		const apart = () => {
			const [ a, b ] = [ ...fingers.values() ];

			return Math.hypot( a.x - b.x, a.y - b.y ) || 1;
		};

		this.on( canvas, 'pointerdown', ( e ) => {
			if ( ! this.product || ( 'mouse' === e.pointerType && 0 !== e.button ) ) {
				return;
			}

			fingers.set( e.pointerId, { x: e.clientX, y: e.clientY } );
			canvas.setPointerCapture( e.pointerId );
			this.held = true;
			this.moving?.pause();
			this.moving = null;
			touchHint();
			press = 1 === fingers.size ? { x: e.clientX, y: e.clientY, moved: false, speed: 0, at: e.timeStamp } : null;
			spread = 2 === fingers.size ? apart() : 0;
			this.root.classList.add( 'is-held' );
		} );

		this.on( canvas, 'pointermove', ( e ) => {
			const was = fingers.get( e.pointerId );

			if ( ! was ) {
				return;
			}

			const dx = e.clientX - was.x;
			const dy = e.clientY - was.y;
			fingers.set( e.pointerId, { x: e.clientX, y: e.clientY } );

			if ( 2 === fingers.size ) {
				const now = apart();

				if ( this.cfg.zoomable && spread ) {
					this.view.zoom = clamp( this.view.zoom * ( now / spread ), 0.6, this.cfg.maxZoom );
				}

				spread = now;
			} else if ( press ) {
				press.moved = press.moved || Math.hypot( e.clientX - press.x, e.clientY - press.y ) > 5;
				// A drag across the stage is about half a turn.
				const turn = -dx * ( 200 / Math.max( 320, this.w ) );
				this.view.yaw += turn;
				press.speed = turn / Math.max( 1, e.timeStamp - press.at );
				press.at = e.timeStamp;

				// On a touch screen up and down scrolls the page, except in the full window.
				if ( this.cfg.tiltable && ( 'touch' !== e.pointerType || this.full ) ) {
					this.view.pitch = clamp( this.view.pitch + ( dy * 0.35 ), 0, 85 );
				}
			}

			this.kick();
		} );

		const release = ( e ) => {
			if ( ! fingers.delete( e.pointerId ) ) {
				return;
			}

			this.touched = performance.now();

			if ( fingers.size ) {
				spread = 0;

				return;
			}

			this.held = false;
			this.root.classList.remove( 'is-held' );

			if ( press && ! press.moved && 'pointerup' === e.type ) {
				if ( this.picking ) {
					this.pickAt( e.clientX, e.clientY );
				} else {
					this.close();
				}
			} else if ( press && press.moved && ! this.reduced && e.timeStamp - press.at < 60 && Math.abs( press.speed ) > 0.03 ) {
				// It turns on a little after it was let go.
				this.move( { yaw: this.view.yaw + clamp( press.speed * 260, -90, 90 ) }, 900, 'out(3)' );
			}

			press = null;
			this.kick();
		};
		this.on( canvas, 'pointerup', release );
		this.on( canvas, 'pointercancel', release );

		// A pinch on a trackpad comes as a wheel with Ctrl. A plain wheel scrolls the page, except in the full window.
		this.on( stage, 'wheel', ( e ) => {
			if ( this.product && this.cfg.zoomable && ( e.ctrlKey || this.full ) ) {
				e.preventDefault();
				touchHint();
				this.moving?.pause();
				this.moving = null;
				this.view.zoom = clamp( this.view.zoom * Math.exp( -clamp( e.deltaY, -60, 60 ) * ( e.ctrlKey ? 0.01 : 0.004 ) ), 0.6, this.cfg.maxZoom );
				this.kick();
			}
		}, { passive: false } );

		this.on( canvas, 'keydown', ( e ) => {
			const step = { ArrowLeft: [ 'yaw', -15 ], ArrowRight: [ 'yaw', 15 ], ArrowUp: [ 'pitch', 10 ], ArrowDown: [ 'pitch', -10 ] }[ e.key ];

			if ( ! this.product || e.altKey || e.ctrlKey || e.metaKey ) {
				return;
			}

			if ( step && ( 'yaw' === step[ 0 ] || this.cfg.tiltable ) ) {
				e.preventDefault();
				touchHint();
				const value = this.view[ step[ 0 ] ] + step[ 1 ];
				this.move( { [ step[ 0 ] ]: 'pitch' === step[ 0 ] ? clamp( value, 0, 85 ) : value }, 250, 'out(3)' );
			} else if ( this.cfg.zoomable && [ '+', '=', '-' ].includes( e.key ) ) {
				e.preventDefault();
				touchHint();
				this.zoomTo( this.view.zoom * ( '-' === e.key ? 1 / 1.35 : 1.35 ) );
			}
		} );

		this.on( stage, 'keydown', ( e ) => {
			if ( 'Escape' === e.key && ( this.picking || this.open || this.full ) ) {
				e.stopPropagation();

				if ( this.picking ) {
					this.stopPicking();
				} else if ( this.open ) {
					this.close( { focus: true } );
				} else {
					this.setFull( false );
				}
			} else if ( 'Tab' === e.key && this.full ) {
				this.keepInside( e );
			}
		} );

		// A press on the stage never starts another drag: the browser's of a picture, or the editor's of the whole widget
		// (it begins on the widget around the stage, so it is caught on the way down).
		this.on( stage, 'pointerdown', () => ( this.pressed = true ) );
		this.on( window, 'pointerup', () => ( this.pressed = false ), true );
		this.on( window, 'pointercancel', () => ( this.pressed = false ), true );
		this.on( window, 'dragstart', ( e ) => {
			if ( this.pressed ) {
				e.preventDefault();
				e.stopImmediatePropagation();
			}
		}, true );

		for ( const p of this.points ) {
			this.on( p.marker, 'click', ( e ) => {
				if ( this.dropped ) {
					this.dropped = false;

					return;
				}

				if ( ! this.product || this.picking ) {
					return;
				}

				touchHint();

				if ( this.open === p ) {
					this.close();
				} else {
					// A keyboard press has no detail: it goes on to the card.
					this.openPoint( p, { focus: 0 === e.detail } );
					this.kit.editor?.opened( this, p );
				}
			} );
			this.on( p.marker, 'pointerenter', () => ( this.hovering = true ) );
			this.on( p.marker, 'pointerleave', () => {
				this.hovering = false;
				this.touched = Math.max( this.touched, performance.now() - REST + 600 );
				this.kick();
			} );
			this.on( p.marker, 'focus', () => ( this.touched = performance.now() ) );
			this.on( p.card?.querySelector( '.rfpv-close' ), 'click', () => this.close( { focus: true } ) );

			if ( this.kit.editor ) {
				this.bindDrag( p );
			}
		}

		this.on( this.tools, 'click', ( e ) => this.tool( e.target.closest( 'button' )?.dataset.tool ) );
		this.on( canvas, 'webglcontextlost', ( e ) => e.preventDefault() );
		this.on( canvas, 'webglcontextrestored', () => {
			this.renderer.shadowMap.needsUpdate = true;
			this.kick();
		} );

		const io = new IntersectionObserver( ( entries ) => {
			this.visible = entries[ entries.length - 1 ].isIntersecting;
			this.kick();
		}, { rootMargin: '80px 0px' } );
		io.observe( stage );
		const ro = new ResizeObserver( () => {
			if ( this.w !== stage.clientWidth || this.h !== stage.clientHeight ) {
				this.resize();

				if ( this.open ) {
					this.open.width = 0;
				}
			}

			// Also when an open card grew (its words are being written in the editor).
			this.kick();
		} );
		ro.observe( stage );
		this.points.forEach( ( p ) => p.card && ro.observe( p.card ) );
		this.listeners.push( () => io.disconnect(), () => ro.disconnect() );
	}

	tool( name ) {
		if ( ! name || ! this.product ) {
			return;
		}

		this.touched = performance.now();
		this.root.classList.add( 'is-touched' );

		if ( 'in' === name || 'out' === name ) {
			this.zoomTo( this.view.zoom * ( 'in' === name ? 1.4 : 1 / 1.4 ) );
		} else if ( 'reset' === name ) {
			this.close( { stay: true } );
			this.goHome();
		} else if ( 'spin' === name ) {
			this.stopped = ! this.stopped;
			this.touched = 0;
			this.markSpin();

			if ( ! this.stopped ) {
				this.close();
			}

			this.kick();
		} else if ( 'full' === name ) {
			this.setFull( ! this.full );
		}
	}

	markSpin() {
		const button = this.tools?.querySelector( '[data-tool="spin"]' );

		if ( button ) {
			button.hidden = ! this.cfg.spin || this.reduced;
			button.classList.toggle( 'is-stopped', !! this.stopped );
			button.setAttribute( 'aria-label', this.stopped ? button.dataset.play : button.dataset.pause );
			button.title = button.getAttribute( 'aria-label' );
		}

		const full = this.tools?.querySelector( '[data-tool="full"]' );

		if ( full ) {
			full.hidden = ! this.stage.showPopover || !! this.kit.editor;
		}
	}

	/**
	 * The stage over the whole window. A popover: it is above everything on every phone, also where a video is the only
	 * thing allowed to be full screen, and it stays where it is in the page, so it keeps the widget's styles.
	 *
	 * @param {boolean} on Open or close.
	 */
	setFull( on ) {
		if ( on === !! this.full || ! this.stage.showPopover ) {
			return;
		}

		const button = this.tools?.querySelector( '[data-tool="full"]' );
		const page = document.documentElement;
		this.full = on;

		if ( on ) {
			this.root.style.height = `${ this.root.offsetHeight }px`;
			this.stage.popover = 'manual';
			this.stage.showPopover();
			this.overflow = page.style.overflow;
			page.style.overflow = 'hidden';
		} else {
			this.stage.hidePopover();
			this.stage.removeAttribute( 'popover' );
			this.root.style.height = '';
			page.style.overflow = this.overflow;
		}

		this.root.classList.toggle( 'is-full', on );

		if ( button ) {
			button.setAttribute( 'aria-label', on ? button.dataset.close : button.dataset.open );
			button.title = button.getAttribute( 'aria-label' );
			button.focus( { preventScroll: true } );
		}

		this.resize();
		this.kick();
	}

	keepInside( e ) {
		const stops = [ ...this.stage.querySelectorAll( 'canvas, button, a[href], [tabindex="0"]' ) ].filter( ( el ) => el.getClientRects().length && 'hidden' !== window.getComputedStyle( el ).visibility );
		const [ first, last ] = [ stops[ 0 ], stops[ stops.length - 1 ] ];
		const now = this.stage.ownerDocument.activeElement;

		if ( e.shiftKey ? now === first : now === last ) {
			e.preventDefault();
			( e.shiftKey ? last : first ).focus();
		}
	}

	// ---------------------------------------------------------------- the editor

	/** Where the ray meets the product, as a place, or ''. */
	hit() {
		const found = this.ray.intersectObject( this.product, true )[ 0 ];

		if ( ! found || ! found.face ) {
			return '';
		}

		const out = found.face.normal.clone().applyMatrix3( new Matrix3().getNormalMatrix( found.object.matrixWorld ) ).normalize();

		if ( out.dot( this.ray.ray.direction ) > 0 ) {
			out.negate();
		}

		return formatPlace( found.point.clone().sub( this.center ).divideScalar( this.radius ).toArray(), out.toArray() );
	}

	placeAt( clientX, clientY ) {
		const box = this.stage.getBoundingClientRect();
		this.ray.setFromCamera( new Vector2( ( ( clientX - box.left ) / box.width * 2 ) - 1, 1 - ( ( clientY - box.top ) / box.height * 2 ) ), this.camera );

		return this.hit();
	}

	/**
	 * Asks for a click on the product.
	 *
	 * @param {Function} done Gets the place.
	 */
	pick( done ) {
		this.close();
		this.picking = done;
		this.root.classList.add( 'is-picking' );
		this.say( this.kit.texts.pick );
		this.canvas.focus( { preventScroll: true } );
	}

	stopPicking() {
		this.picking = null;
		this.root.classList.remove( 'is-picking' );
		this.say( '' );
		this.kick();
	}

	pickAt( x, y ) {
		const place = this.placeAt( x, y );

		if ( ! place ) {
			this.say( this.kit.texts.missed );

			return;
		}

		const done = this.picking;
		this.stopPicking();
		done( place );
	}

	/**
	 * A marker is dragged over the product to its new place.
	 *
	 * @param {Object} p The point.
	 */
	bindDrag( p ) {
		let from = null;

		this.on( p.marker, 'pointerdown', ( e ) => {
			if ( this.product && 0 === e.button ) {
				from = { x: e.clientX, y: e.clientY };
				this.dropped = false;
				p.marker.setPointerCapture( e.pointerId );
			}
		} );
		this.on( p.marker, 'pointermove', ( e ) => {
			if ( ! from || ( ! this.dragged && Math.hypot( e.clientX - from.x, e.clientY - from.y ) < 5 ) ) {
				return;
			}

			if ( ! this.dragged ) {
				this.moving?.pause();
				this.moving = null;
				this.held = true;
				this.dragged = p;
				p.item.classList.add( 'is-dragged' );
			}

			const place = this.placeAt( e.clientX, e.clientY );

			if ( place ) {
				p.place = parsePlace( place );
				p.item.dataset.place = place;
				this.kick();
			}
		} );
		const drop = () => {
			from = null;

			if ( this.dragged ) {
				this.dragged = null;
				this.held = false;
				// The click that ends the drag opens nothing (only that one).
				this.dropped = true;
				window.setTimeout( () => ( this.dropped = false ), 50 );
				this.touched = performance.now();
				p.item.classList.remove( 'is-dragged' );
				this.kit.editor.moved( this, p, p.item.dataset.place );
				this.kick();
			}
		};
		this.on( p.marker, 'pointerup', drop );
		this.on( p.marker, 'pointercancel', drop );
	}

	// ---------------------------------------------------------------- the end

	dispose() {
		this.disposed = true;
		window.cancelAnimationFrame( this.raf );
		window.clearTimeout( this.waiting );
		window.clearTimeout( this.later );
		this.moving?.pause();

		if ( this.full ) {
			document.documentElement.style.overflow = this.overflow;
		}

		this.listeners.forEach( ( off ) => off() );
		this.listeners = [];
		this.scene?.traverse( ( o ) => {
			o.geometry?.dispose();
			[ o.material ].flat().filter( Boolean ).forEach( ( m ) => {
				Object.values( m ).forEach( ( v ) => v?.isTexture && v.dispose() );
				m.dispose();
			} );
		} );
		this.scene?.environment?.dispose();
		this.renderer?.dispose();
		this.renderer?.forceContextLoss();
	}
}

import { animate } from 'animejs';

/**
 * The small script a page with a 3D Product Viewer starts with. The 3D library is fetched only when a viewer comes near
 * the screen (or its button is pressed). In the editor it hands the running viewer over to the markup drawn again.
 */
const setup = window.refractionProductViewer || {};
const texts = setup.texts || {};
const preview = /[?&]refraction-preview=/.test( window.location.search );
const live = new Set();
let engine = null;

// A 3D Build Scene on the same page brings the library itself, at the end of the page: wait for that before asking for it.
const pageReady = () => new Promise( ( resolve ) => {
	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', resolve, { once: true } );
	} else {
		resolve();
	}
} );

const loadEngine = () => {
	engine = engine || pageReady().then( () => new Promise( ( resolve, reject ) => {
		const have = () => window.refraction3d?.ProductViewer;

		if ( have() ) {
			resolve( have() );

			return;
		}

		const script = document.createElement( 'script' );
		script.src = setup.engine;
		script.onload = () => ( have() ? resolve( have() ) : reject( new Error( 'no engine' ) ) );
		script.onerror = () => reject( new Error( 'engine not loaded' ) );
		document.head.appendChild( script );
	} ) );
	engine.catch( () => ( engine = null ) );

	return engine;
};

/** One widget on the page, from its still picture to its running viewer. */
class Entry {
	constructor( root ) {
		this.id = root.closest( '.refraction-element' )?.dataset.id || '';
		this.attach( root );
	}

	attach( root ) {
		const data = JSON.parse( root.dataset.rfpv || '{}' );
		this.root = root;
		this.key = `${ data.source }|${ data.model }`;
		root.rfProductEntry = this;

		if ( this.viewer ) {
			this.viewer.adopt( root );

			return;
		}

		if ( 'media' === data.source && ! data.model ) {
			root.classList.add( 'is-empty' );

			if ( preview ) {
				root.querySelector( '.rfpv-status' ).textContent = texts.noModel;
			}

			return;
		}

		// In the editor it is there at once: there is something to set.
		if ( 'click' === data.load && ! preview ) {
			root.querySelector( '.rfpv-start' )?.addEventListener( 'click', ( e ) => {
				e.preventDefault();
				this.start().then( () => this.viewer?.ready ).then( () => this.viewer.canvas.focus( { preventScroll: true } ) ).catch( () => {} );
			} );

			return;
		}

		this.io?.disconnect();
		this.io = new IntersectionObserver( ( entries ) => {
			if ( entries.some( ( e ) => e.isIntersecting ) ) {
				this.io.disconnect();
				this.start();
			}
		}, { rootMargin: '400px 0px' } );
		this.io.observe( root );
	}

	start() {
		this.starting = this.starting || ( async () => {
			this.root.classList.add( 'is-loading' );

			try {
				const Viewer = await loadEngine();

				if ( ! this.gone ) {
					this.viewer = new Viewer( this.root, { animate, draco: setup.draco, texts, editor: preview ? editorSide( this ) : null } );
				}
			} catch ( e ) {
				this.starting = null;
				this.root.classList.remove( 'is-loading' );
				this.root.classList.add( 'is-failed' );
				this.root.querySelector( '.rfpv-status' ).textContent = texts.failed;
			}
		} )();

		return this.starting;
	}

	dispose() {
		this.gone = true;
		this.io?.disconnect();
		this.viewer?.dispose();
	}
}

/**
 * What the editor's script (product/editor.js, in the window around the preview) is told.
 *
 * @param {Entry} entry The widget.
 */
const editorSide = ( entry ) => ( {
	moved: ( viewer, point, place ) => window.parent.refractionProductViewerEditor?.moved( entry.id, point.id, place ),
	opened: ( viewer, point ) => window.parent.refractionProductViewerEditor?.opened( entry.id, point.id ),
} );

function scan( scope = document ) {
	const lost = [ ...live ].filter( ( entry ) => ! entry.root.isConnected );

	scope.querySelectorAll( '.rfpv[data-rfpv]' ).forEach( ( root ) => {
		if ( root.rfProductEntry ) {
			return;
		}

		const id = root.closest( '.refraction-element' )?.dataset.id || '';
		const data = JSON.parse( root.dataset.rfpv || '{}' );
		const before = preview && lost.findIndex( ( entry ) => entry.id === id && entry.key === `${ data.source }|${ data.model }` );

		if ( preview && before > -1 ) {
			lost.splice( before, 1 )[ 0 ].attach( root );
		} else {
			live.add( new Entry( root ) );
		}
	} );

	lost.forEach( ( entry ) => {
		entry.dispose();
		live.delete( entry );
	} );
}

/**
 * Editor: settings of the view (render_type none) reach the running viewer at once, while a slider moves.
 *
 * @param {HTMLElement} el The widget's element.
 */
function follow( el ) {
	const model = window.refractionFrontend.config.elements?.data?.[ el.getAttribute( 'data-model-cid' ) ];

	if ( ! model || model.__rfProduct ) {
		return;
	}

	model.__rfProduct = true;
	model.on( 'change', ( changed ) => {
		if ( Object.keys( changed.changed || {} ).some( ( key ) => ( setup.live || [] ).includes( key ) ) ) {
			[ ...live ].filter( ( entry ) => entry.id === el.dataset.id ).forEach( ( entry ) => entry.viewer?.update( model.attributes ) );
		}
	} );
}

let hooked = false;

function hook() {
	const hooks = window.refractionFrontend?.hooks;

	if ( hooks && ! hooked ) {
		hooked = true;
		hooks.addAction( 'frontend/element_ready/product-viewer.default', ( $scope ) => {
			scan( $scope[ 0 ] );

			if ( preview ) {
				follow( $scope[ 0 ] );
			}
		} );
	}
}

if ( 'loading' === document.readyState ) {
	document.addEventListener( 'DOMContentLoaded', () => scan() );
} else {
	scan();
}

hook();
window.addEventListener( 'refraction/frontend/init', hook );

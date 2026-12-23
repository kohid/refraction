/**
 * Draws every live background of the page with one WebGL canvas that is never shown: each background is drawn on it in turn
 * and copied to that container's own canvas. Browsers allow about 16 WebGL canvases a page; this way it needs one.
 */
import { source } from './looks';

const UNIFORMS = [ 'R', 'M', 'D', 'T', 'S', 'A', 'Q', 'K', 'U', 'G', 'C1', 'C2', 'C3', 'C4' ];

export class Painter {
	constructor( onRestored ) {
		this.canvas = document.createElement( 'canvas' );
		this.gl = this.canvas.getContext( 'webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false } );
		this.programs = {};

		if ( ! this.gl ) {
			return;
		}

		this.canvas.addEventListener( 'webglcontextlost', ( e ) => {
			e.preventDefault(); // Lets the browser give it back.
		} );
		this.canvas.addEventListener( 'webglcontextrestored', () => {
			this.programs = {};
			this.triangle();
			onRestored();
		} );
		this.triangle();
	}

	/** Taken away by the browser for now (it gives it back). */
	get lost() {
		return !! this.gl && this.gl.isContextLost();
	}

	/** One triangle that covers the canvas. */
	triangle() {
		const gl = this.gl;

		gl.bindBuffer( gl.ARRAY_BUFFER, gl.createBuffer() );
		gl.bufferData( gl.ARRAY_BUFFER, new Float32Array( [ -1, -1, 3, -1, -1, 3 ] ), gl.STATIC_DRAW );
		gl.enableVertexAttribArray( 0 );
		gl.vertexAttribPointer( 0, 2, gl.FLOAT, false, 0, 0 );
		gl.disable( gl.BLEND );
	}

	program( look ) {
		if ( look in this.programs ) {
			return this.programs[ look ];
		}

		const gl = this.gl;
		const program = gl.createProgram();
		const add = ( type, code ) => {
			const shader = gl.createShader( type );

			gl.shaderSource( shader, code );
			gl.compileShader( shader );
			gl.attachShader( program, shader );
			return shader;
		};

		add( gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4( a, 0.0, 1.0 ); }' );

		const drawn = add( gl.FRAGMENT_SHADER, source( look ) );

		gl.bindAttribLocation( program, 0, 'a' );
		gl.linkProgram( program );

		if ( ! gl.getProgramParameter( program, gl.LINK_STATUS ) ) {
			if ( ! gl.isContextLost() ) {
				// eslint-disable-next-line no-console
				console.warn( `Live Background "${ look }":`, gl.getShaderInfoLog( drawn ) || gl.getProgramInfoLog( program ) );
				this.programs[ look ] = null;
			}

			return null;
		}

		const at = {};

		UNIFORMS.forEach( ( name ) => {
			at[ name ] = gl.getUniformLocation( program, name );
		} );
		this.programs[ look ] = { program, at };

		return this.programs[ look ];
	}

	/**
	 * @param {Object} o What to draw: `look`, `context` (the container's 2D context), `width`, `height` and `ratio` of its canvas,
	 *                   `box` in CSS pixels, and the look's values.
	 * @return {boolean} Whether it was drawn.
	 */
	draw( o ) {
		const gl = this.gl;
		const p = gl && ! gl.isContextLost() ? this.program( o.look ) : null;

		if ( ! p ) {
			return false;
		}

		if ( this.canvas.width < o.width || this.canvas.height < o.height ) { // Only ever larger: making it anew is slow.
			this.canvas.width = Math.max( this.canvas.width, o.width );
			this.canvas.height = Math.max( this.canvas.height, o.height );
		}

		gl.viewport( 0, 0, o.width, o.height );
		gl.useProgram( p.program );
		gl.uniform2f( p.at.R, o.box.w, o.box.h );
		gl.uniform2f( p.at.M, o.pointer.x, o.box.h - o.pointer.y );
		gl.uniform2f( p.at.D, Math.cos( o.angle ), Math.sin( o.angle ) );
		gl.uniform1f( p.at.T, o.time );
		gl.uniform1f( p.at.S, o.size );
		gl.uniform1f( p.at.A, o.amount );
		gl.uniform1f( p.at.Q, o.pointer.power );
		gl.uniform1f( p.at.K, o.seed );
		gl.uniform1f( p.at.U, o.ratio );
		gl.uniform1f( p.at.G, o.ground );
		o.colors.forEach( ( c, i ) => gl.uniform3f( p.at[ `C${ i + 1 }` ], c[ 0 ], c[ 1 ], c[ 2 ] ) );
		gl.drawArrays( gl.TRIANGLES, 0, 3 );

		// Straight away: the drawing is gone after this task.
		o.context.clearRect( 0, 0, o.width, o.height );
		o.context.drawImage( this.canvas, 0, this.canvas.height - o.height, o.width, o.height, 0, 0, o.width, o.height );

		return true;
	}
}

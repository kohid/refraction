/** Starts the page's header when it stays on the screen (Header Settings > Position). */
import { run } from './scroll';

document.querySelectorAll( '[data-rf-header]' ).forEach( ( header ) => {
	const inner = header.querySelector( ':scope > .refraction' );

	if ( ! inner ) {
		return;
	}

	try {
		run( { header, inner, scope: header, cfg: JSON.parse( header.dataset.rfHeader ) } );
	} catch ( e ) {} // A header without its effects is still a header.
} );

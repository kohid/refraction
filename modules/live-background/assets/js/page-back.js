/**
 * The page's own layers (Page Settings > Style: Live Background, Floating Shapes, Floating Text): as large as the screen,
 * fixed, behind everything on the page or over it. Used by live-background.js and organic-fx.js; styles: _page-back.scss.
 */
export const PAGE_BACK = 'rf-page-back';

/**
 * @param {boolean} over Over the content instead of behind it.
 * @param {boolean} make Makes it when it is not there yet.
 * @return {HTMLElement|null} The layer.
 */
export function pageBack( over, make ) {
	const found = document.querySelector( `body > .${ PAGE_BACK }${ over ? '.is-over' : ':not(.is-over)' }` );

	if ( found || ! make ) {
		return found;
	}

	const node = document.createElement( 'div' );

	node.className = PAGE_BACK + ( over ? ' is-over' : '' );
	node.setAttribute( 'aria-hidden', 'true' );
	node.dataset.id = ( document.body.className.match( /refraction-page-(\d+)/ ) || [ '', 'page' ] )[ 1 ];
	document.body.prepend( node );

	return node;
}

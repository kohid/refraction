// A small element builder: el( 'button', { class, text, onclick, ...attributes }, ...children ).
export function el( tag, attrs = {}, ...children ) {
	const node = document.createElement( tag );

	Object.entries( attrs ).forEach( ( [ k, v ] ) => {
		if ( 'class' === k ) {
			node.className = v;
		} else if ( 'text' === k ) {
			node.textContent = v;
		} else if ( k.startsWith( 'on' ) ) {
			node.addEventListener( k.slice( 2 ), v );
		} else if ( null !== v && undefined !== v ) {
			node.setAttribute( k, v );
		}
	} );
	children.flat().filter( Boolean ).forEach( ( c ) => node.append( c ) );

	return node;
}

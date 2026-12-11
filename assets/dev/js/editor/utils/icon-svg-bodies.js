/**
 * Icon libraries drawn as inline SVG (Solar, Phosphor: a library config with `svgJson`, the { bodies: { name: inner
 * markup } } of one style, and `viewBox` when it is not 0 0 24 24). Each style's file is fetched once, when an icon of it is first drawn in the picker, the preview or a
 * control.
 */
const bodies = {},
	pending = {};

export function svgLibrary( libraryName ) {
	const library = ( refraction.config.icons?.libraries || [] ).find( ( item ) => item.name === libraryName );

	return library?.svgJson ? library : null;
}

/**
 * The icon's name in a value such as "rf-solar rf-solar-home-smile".
 * @param {Object} library
 * @param {string} value
 */
export function svgIconName( library, value ) {
	const last = String( value || '' ).trim().split( /\s+/ ).pop();

	return last.startsWith( library.prefix ) ? last.slice( library.prefix.length ) : '';
}

/**
 * The inline SVG of an icon, or null while its library is being fetched (then `onLoad` is called).
 * @param {Object}   library
 * @param {string}   name
 * @param {Function} onLoad
 */
export function svgMarkup( library, name, onLoad ) {
	const loaded = bodies[ library.name ];

	if ( ! loaded ) {
		loadBodies( library ).then( () => onLoad && onLoad() );

		return null;
	}

	let body = loaded[ name ];
	let fill = '';

	if ( ! body ) {
		return '';
	}

	// A body wrapped in <g fill="currentColor"> (Phosphor): the fill goes on the <svg>, as the PHP drawing does.
	const open = '<g fill="currentColor">';

	if ( body.startsWith( open ) && body.endsWith( '</g>' ) && -1 === body.indexOf( '<g', 1 ) ) {
		body = body.slice( open.length, -4 );
		fill = ' fill="currentColor"';
	}

	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${ library.viewBox || '0 0 24 24' }" width="1em" height="1em"${ fill }>${ body }</svg>`;
}

export function loadBodies( library ) {
	if ( bodies[ library.name ] ) {
		return Promise.resolve( bodies[ library.name ] );
	}

	if ( ! pending[ library.name ] ) {
		pending[ library.name ] = fetch( library.svgJson )
			.then( ( response ) => response.json() )
			.then( ( json ) => {
				bodies[ library.name ] = json.bodies || {};

				return bodies[ library.name ];
			} )
			.catch( () => {
				delete pending[ library.name ];

				return {};
			} );
	}

	return pending[ library.name ];
}

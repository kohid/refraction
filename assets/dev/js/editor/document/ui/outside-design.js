/**
 * Whether this text is a design from somewhere else: another site's editor, or the Copy Button of a website (0.217.0;
 * also this site's own, which gives only what is saved).
 *
 * @param {string} text What is on the clipboard.
 */
export function isOutsideDesign( text ) {
	if ( ! text || '{' !== String( text ).trim()[ 0 ] ) {
		return false;
	}

	try {
		const data = JSON.parse( text );

		return 'refraction' === data?.type && Array.isArray( data.elements ) && data.elements.length > 0 &&
			( 'page' === data.from || data.siteurl !== refractionCommon.config.urls.rest );
	} catch ( e ) {
		return false;
	}
}

// "refraction-stat-card" reads "Stat Card" when the design does not say the widget's name.
const readable = ( type ) => String( type ).replace( /^(refraction|rf)-/, '' ).split( /[-_]/ )
	.map( ( word ) => word.charAt( 0 ).toUpperCase() + word.slice( 1 ) ).join( ' ' );

/**
 * @param {Object}   design
 * @param {Object[]} design.elements
 * @param {Object}   design.names    The widgets' names by type, when the design has them.
 * @return {{elements: Object[], missing: string[]}} The elements this site can show, and the names of those it cannot.
 */
export function onlyKnownWidgets( { elements, names = {} } ) {
	const missing = new Set();

	const known = ( list ) => ( list || [] ).filter( ( element ) => {
		if ( 'widget' !== element.elType || refraction.widgetsCache[ element.widgetType ] ) {
			return true;
		}

		missing.add( names?.[ element.widgetType ] || readable( element.widgetType ) );

		return false;
		// Pages that were not made in the editor may leave isInner out; without it nothing goes next to a selected widget.
	} ).map( ( element ) => ( { ...element, isInner: !! element.isInner, elements: known( element.elements ) } ) );

	return { elements: known( elements ), missing: [ ...missing ] };
}

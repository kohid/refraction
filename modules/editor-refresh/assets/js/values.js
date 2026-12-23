// Settings as words: is a setting changed from its default, and how to say its value in a few characters
// ("46 px", "Bottom 24 px", "Primary", "On").
const { __, sprintf } = wp.i18n;

// Controls that hold no value of their own.
const NO_VALUE = [ 'section', 'tab', 'tabs', 'heading', 'raw_html', 'divider', 'button', 'deprecated_notice', 'alert', 'notice', 'hidden' ];

export function plain( value ) {
	return value && value.toJSON ? value.toJSON() : value;
}

export function hasValue( value ) {
	const v = plain( value );

	if ( Array.isArray( v ) ) {
		return v.length > 0;
	}

	if ( v && 'object' === typeof v ) {
		return Object.entries( v ).some( ( [ key, part ] ) => ! [ 'unit', 'isLinked', 'sizes' ].includes( key ) && '' !== part && null !== part && undefined !== part && ! ( Array.isArray( part ) && ! part.length ) );
	}

	return '' !== v && null !== v && undefined !== v;
}

function canon( value ) {
	const v = plain( value );

	if ( ! hasValue( v ) ) {
		return '';
	}

	if ( v && 'object' === typeof v && ! Array.isArray( v ) ) {
		const keep = {};

		Object.keys( v ).sort().forEach( ( k ) => {
			if ( 'isLinked' !== k && '' !== v[ k ] && null !== v[ k ] && ! ( Array.isArray( v[ k ] ) && ! v[ k ].length ) ) {
				keep[ k ] = String( v[ k ] );
			}
		} );

		return JSON.stringify( keep );
	}

	return JSON.stringify( Array.isArray( v ) ? v : String( v ) );
}

// The global (Site Settings colour or font) a setting uses, if any.
export function globalOf( settings, name ) {
	const globals = plain( settings.get( '__globals__' ) ) || {};

	return globals[ name ] || '';
}

// A setting differs from its default (or uses a global).
export function isChanged( settings, control ) {
	if ( ! control || NO_VALUE.includes( control.type ) ) {
		return false;
	}

	if ( globalOf( settings, control.name ) ) {
		return true;
	}

	if ( 'repeater' === control.type ) {
		const items = plain( settings.get( control.name ) ) || [];

		return items.length !== ( control.default || [] ).length;
	}

	return canon( settings.get( control.name ) ) !== canon( control.default );
}

// The site's colours and fonts by name, asked for once and again when a new one is met; `redraw` runs when they come.
let siteStyles = null;
let asking = false;
let redraw = () => {};

export function onSiteStyles( fn ) {
	redraw = fn;
}

function siteStyle( id ) {
	const found = siteStyles?.colors?.[ id ] || siteStyles?.typography?.[ id ];

	if ( ! found && ! asking ) {
		asking = true;
		Promise.resolve( $e.data.get( 'globals/index', {}, { refresh: !! siteStyles } ) ).then( ( result ) => {
			siteStyles = result?.data || {};
			redraw();
		}, () => {} );
		// One that is really gone is not asked for again on every redraw.
		setTimeout( () => {
			asking = false;
		}, 30000 );
	}

	return found;
}

// A Site Settings colour or font by its id ("globals/colors?id=primary" => "Primary").
export function globalTitle( ref ) {
	const id = ( String( ref ).split( 'id=' )[ 1 ] || '' );
	const kit = refraction.documents.get( refraction.config.kit_id );
	const settings = kit?.container?.settings;

	// The site's own settings are only loaded once Site Settings has been opened.
	if ( ! settings ) {
		return siteStyle( id )?.title || __( 'Site setting', 'refraction' );
	}

	const lists = [ 'system_colors', 'custom_colors', 'system_typography', 'custom_typography' ];

	for ( const list of lists ) {
		const found = ( plain( settings.get( list ) ) || [] ).find( ( item ) => item._id === id );

		if ( found ) {
			return found.title;
		}
	}

	return __( 'Site setting', 'refraction' );
}

function optionTitle( control, value ) {
	const option = control.options?.[ value ];

	if ( option && 'object' === typeof option ) {
		return option.title || option.label || value;
	}

	return option || value;
}

function cut( text, length = 22 ) {
	const t = String( text ).replace( /<[^>]*>/g, ' ' ).replace( /\s+/g, ' ' ).trim();

	return t.length > length ? t.slice( 0, length - 1 ) + '…' : t;
}

const SIDES = () => ( { top: __( 'Top', 'refraction' ), right: __( 'Right', 'refraction' ), bottom: __( 'Bottom', 'refraction' ), left: __( 'Left', 'refraction' ) } );

// A setting's value in a few words.
export function format( settings, control, value = settings.get( control.name ) ) {
	const global = globalOf( settings, control.name );

	if ( global ) {
		return globalTitle( global );
	}

	const v = plain( value );

	if ( ! hasValue( v ) ) {
		return '';
	}

	switch ( control.type ) {
		case 'slider':
			return null === v.size || '' === v.size || undefined === v.size ? '' : v.size + ( v.unit && 'custom' !== v.unit ? ' ' + v.unit : '' );

		case 'dimensions':
		case 'image_dimensions': {
			const sides = [ 'top', 'right', 'bottom', 'left' ].filter( ( s ) => '' !== v[ s ] && undefined !== v[ s ] );
			const unit = v.unit && 'custom' !== v.unit ? ' ' + v.unit : '';

			if ( ! sides.length ) {
				return v.width || v.height ? [ v.width, v.height ].filter( Boolean ).join( ' × ' ) : '';
			}

			const values = sides.map( ( s ) => v[ s ] );

			if ( 4 === sides.length && values.every( ( x ) => x === values[ 0 ] ) ) {
				return sprintf( /* Translators: %s: a size such as 24 px. */ __( '%s all sides', 'refraction' ), values[ 0 ] + unit );
			}

			const nonZero = sides.filter( ( s ) => '0' !== String( v[ s ] ) );

			if ( 1 === nonZero.length ) {
				return SIDES()[ nonZero[ 0 ] ] + ' ' + v[ nonZero[ 0 ] ] + unit;
			}

			return [ 'top', 'right', 'bottom', 'left' ].map( ( s ) => v[ s ] || 0 ).join( ' ' ) + unit;
		}

		case 'choose':
		case 'select':
		case 'visual_choice':
			return cut( optionTitle( control, v ) );

		case 'select2':
			return cut( ( Array.isArray( v ) ? v : [ v ] ).map( ( x ) => optionTitle( control, x ) ).join( ', ' ) );

		case 'switcher':
			return v === ( control.return_value || 'yes' ) ? __( 'On', 'refraction' ) : __( 'Off', 'refraction' );

		case 'color':
			return String( v ).toUpperCase();

		case 'media':
			return v.url ? cut( v.url.split( '/' ).pop() ) : __( 'Picture', 'refraction' );

		case 'icons':
			return v.value ? __( 'Icon', 'refraction' ) : '';

		case 'repeater':
			return sprintf( /* Translators: %d: number of items. */ __( '%d items', 'refraction' ), v.length );

		case 'popover_toggle':
			return __( 'Custom', 'refraction' );

		case 'url':
			return cut( v.url || '' );

		case 'box_shadow':
		case 'text_shadow':
			return __( 'Custom', 'refraction' );

		default:
			if ( v && 'object' === typeof v ) {
				return __( 'Custom', 'refraction' );
			}

			return cut( v );
	}
}

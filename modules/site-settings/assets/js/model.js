/* eslint-disable react/prop-types, jsdoc/require-param, jsx-a11y/label-has-associated-control -- Parts of this one screen, used nowhere else; the labels hold their fields. */
/**
 * The settings of Site Settings as the screen works with them: what a setting is worth now, whether it shows, and how
 * a section's list of controls falls into groups. No React, no WordPress.
 */

const isObject = ( v ) => v && 'object' === typeof v && ! Array.isArray( v );

export const same = ( a, b ) => JSON.stringify( a ?? '' ) === JSON.stringify( b ?? '' );

/**
 * True when a value says nothing: '', or sizes and pictures with nothing in them.
 */
export function isBlank( value ) {
	if ( isObject( value ) ) {
		return ! Object.entries( value ).some( ( [ key, part ] ) => ! [ 'unit', 'isLinked', 'sizes' ].includes( key ) && '' !== part && null !== part && undefined !== part );
	}

	return '' === value || null === value || undefined === value || ( Array.isArray( value ) && ! value.length );
}

/**
 * @param {Object} fields Every field by name.
 * @param {Object} saved  Saved values.
 * @param {Object} work   { changes, globals } not saved yet.
 */
export function reader( fields, saved, work ) {
	const savedGlobals = saved.__globals__ || {};

	return {
		value( name ) {
			if ( name in work.changes ) {
				return null === work.changes[ name ] ? fields[ name ]?.default ?? '' : work.changes[ name ];
			}

			return saved[ name ] ?? fields[ name ]?.default ?? '';
		},
		global( name ) {
			return ( name in work.globals ? work.globals[ name ] : savedGlobals[ name ] ) || '';
		},
		isChanged: ( name ) => name in work.changes || name in work.globals,
		/**
		 * Set to something of its own, saved or not.
		 */
		isSet( name ) {
			return !! this.global( name ) || ( name in work.changes ? null !== work.changes[ name ] : name in saved && ! same( saved[ name ], fields[ name ]?.default ) && ! isBlank( saved[ name ] ) );
		},
	};
}

/**
 * A control's `condition` and `conditions`, as the editor reads them.
 */
export function isShown( field, value, skip = '' ) {
	const read = ( key ) => {
		const [ , name, sub ] = key.match( /^([\w-]+)(?:\[([\w-]+)])?/ ) || [];
		const found = value( name );

		return sub ? found?.[ sub ] : found;
	};
	const simple = Object.entries( field.condition || {} ).every( ( [ key, wanted ] ) => {
		const not = key.endsWith( '!' );
		const name = not ? key.slice( 0, -1 ) : key;

		if ( skip && name === skip ) {
			return true;
		}

		const now = read( name );
		const list = Array.isArray( wanted ) ? wanted : [ wanted ];
		const hit = Array.isArray( now ) ? list.some( ( one ) => now.includes( one ) ) : list.some( ( one ) => String( one ?? '' ) === String( now ?? '' ) );

		return not ? ! hit : hit;
	} );
	const term = ( one ) => {
		if ( one.terms ) {
			return 'or' === one.relation ? one.terms.some( term ) : one.terms.every( term );
		}

		const now = read( one.name );

		switch ( one.operator ) {
			case '!=':
			case '!==':
				return String( now ) !== String( one.value );
			case 'in':
				return one.value.includes( now );
			case '!in':
				return ! one.value.includes( now );
			case '<':
				return Number( now ) < Number( one.value );
			case '>':
				return Number( now ) > Number( one.value );
			case '<=':
				return Number( now ) <= Number( one.value );
			case '>=':
				return Number( now ) >= Number( one.value );
			default:
				return String( now ) === String( one.value );
		}
	};

	return simple && ( ! field.conditions || term( field.conditions ) );
}

/**
 * A section's controls as they are drawn: single fields, groups that open (typography, shadow, border...) and sets with
 * states (Normal / Hover).
 */
export function nodes( fields ) {
	const out = [];
	let group = null;

	for ( const field of fields ) {
		if ( 'tabs' === field.type ) {
			out.push( { kind: 'states', name: field.name, tabs: [], fields: {} } );
			continue;
		}

		const states = field.tabs_wrapper && out.find( ( node ) => 'states' === node.kind && node.name === field.tabs_wrapper );

		if ( states ) {
			if ( 'tab' === field.type ) {
				states.tabs.push( field );
				states.fields[ field.name ] = [];
			} else {
				states.fields[ field.inner_tab ]?.push( field );
			}

			continue;
		}

		if ( 'popover_toggle' === field.type ) {
			group = { kind: 'group', toggle: field, fields: [] };
			out.push( group );
		} else if ( group && ( group.open || field.popover?.start ) ) {
			group.open = ! field.popover?.end;
			group.fields.push( field );

			if ( ! group.open ) {
				group = null;
			}
		} else {
			group = null;
			out.push( { kind: 'field', field } );
		}
	}

	return out;
}

/**
 * The name of a setting on one screen size.
 */
export const onDevice = ( field, device ) => ( field.responsive && 'desktop' !== device ? `${ field.name }_${ device }` : field.name );

/**
 * Colors: #rgb, #rrggbb(aa) or rgb(a) as [ '#rrggbb', opacity in % ]; null for anything else.
 */
export function readColor( text ) {
	const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec( ( text || '' ).trim() );

	if ( hex ) {
		const full = hex[ 1 ].length < 5 ? [ ...hex[ 1 ] ].map( ( c ) => c + c ).join( '' ) : hex[ 1 ];

		return [ `#${ full.slice( 0, 6 ) }`.toUpperCase(), full[ 6 ] ? Math.round( parseInt( full.slice( 6 ), 16 ) / 2.55 ) : 100 ];
	}

	const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+)(%?))?\s*\)$/i.exec( ( text || '' ).trim() );

	return rgb ? [ `#${ rgb.slice( 1, 4 ).map( ( n ) => Math.min( 255, n ).toString( 16 ).padStart( 2, '0' ) ).join( '' ) }`.toUpperCase(), undefined === rgb[ 4 ] ? 100 : Math.round( rgb[ 4 ] * ( rgb[ 5 ] ? 1 : 100 ) ) ] : null;
}

export const writeColor = ( hex, opacity ) => ( opacity >= 100 ? hex : hex + Math.round( Math.max( 0, opacity ) * 2.55 ).toString( 16 ).padStart( 2, '0' ).toUpperCase() );

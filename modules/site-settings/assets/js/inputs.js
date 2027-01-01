/* eslint-disable react/prop-types, jsdoc/require-param, jsx-a11y/label-has-associated-control -- Parts of this one screen, used nowhere else; the labels hold their fields. */
import * as React from 'react';
import { __, sprintf } from '@wordpress/i18n';
import { isBlank, readColor, writeColor } from './model';

/**
 * One input per kind of Site Settings control. Each gets `field`, `id` (for its label), `value` and `onChange`, and
 * `placeholder`: the value a wider screen has, when this one has none.
 */

const plain = ( html ) => new DOMParser().parseFromString( html || '', 'text/html' ).body.textContent;
const FONTS = 'rfss-fonts';

function Choice( { field, id, value, onChange } ) {
	return <select id={ id } value={ value ?? '' } onChange={ ( e ) => onChange( e.target.value ) }>
		{ ! field.options.some( ( [ v ] ) => '' === v ) && <option value="">{ __( 'Default', 'refraction' ) }</option> }
		{ field.options.map( ( [ v, label ] ) => <option key={ v } value={ v }>{ label }</option> ) }
	</select>;
}

/**
 * Few choices: all in sight. Pressing the chosen one again takes it off.
 */
function Segments( { field, value, onChange, labelId } ) {
	return <div className="rfss-segments" role="group" aria-labelledby={ labelId }>
		{ field.options.map( ( [ v, label ] ) => <button key={ v } type="button" aria-pressed={ v === value } onClick={ () => onChange( v === value ? '' : v ) }>{ label }</button> ) }
	</div>;
}

function Several( { field, value, onChange, labelId } ) {
	const now = Array.isArray( value ) ? value : [];
	const locked = field.lockedOptions || [];

	return <div className="rfss-several" role="group" aria-labelledby={ labelId }>
		{ field.options.map( ( [ v, label ] ) => <label key={ v }>
			<input type="checkbox" checked={ now.includes( v ) } disabled={ locked.includes( v ) } onChange={ ( e ) => onChange( e.target.checked ? [ ...now, v ] : now.filter( ( one ) => one !== v ) ) } />
			{ label }
		</label> ) }
	</div>;
}

function Switch( { field, id, value, onChange } ) {
	const on = field.return_value || 'yes';

	return <input id={ id } className="rfss-switch" type="checkbox" role="switch" checked={ on === value } onChange={ ( e ) => onChange( e.target.checked ? on : '' ) } />;
}

export function Color( { id, value, onChange, label, placeholder } ) {
	const read = readColor( value );
	const [ text, setText ] = React.useState( value || '' );

	React.useEffect( () => setText( value || '' ), [ value ] );

	const commit = ( next ) => {
		if ( '' === next.trim() || readColor( next ) ) {
			onChange( next.trim() );
		}
	};

	return <div className="rfss-color">
		<span className="rfss-swatch" style={ { '--c': value || ( 'string' === typeof placeholder && placeholder ) || 'transparent' } }>
			<input type="color" aria-label={ sprintf( /* Translators: %s: setting. */ __( '%s: pick a color', 'refraction' ), label ) } value={ ( read || [ '#000000' ] )[ 0 ].toLowerCase() } onChange={ ( e ) => onChange( writeColor( e.target.value.toUpperCase(), read ? read[ 1 ] : 100 ) ) } />
		</span>
		<input id={ id } type="text" spellCheck="false" value={ text } placeholder={ ( 'string' === typeof placeholder && placeholder ) || __( 'None', 'refraction' ) } aria-invalid={ !! text && ! readColor( text ) } onChange={ ( e ) => {
			setText( e.target.value );
			commit( e.target.value );
		} } />
		{ read && <span className="rfss-opacity"><input type="number" min="0" max="100" aria-label={ sprintf( /* Translators: %s: setting. */ __( '%s: opacity in percent', 'refraction' ), label ) } value={ read[ 1 ] } onChange={ ( e ) => onChange( writeColor( read[ 0 ], Math.min( 100, Number( e.target.value ) ) ) ) } />%</span> }
	</div>;
}

function Units( { field, unit, onChange, label } ) {
	const units = field.size_units || [ 'px' ];

	if ( units.length < 2 ) {
		return <span className="rfss-unit">{ unit }</span>;
	}

	return <select className="rfss-unit" aria-label={ sprintf( /* Translators: %s: setting. */ __( '%s: unit', 'refraction' ), label ) } value={ unit } onChange={ ( e ) => onChange( e.target.value ) }>
		{ units.map( ( one ) => <option key={ one } value={ one }>{ 'custom' === one ? __( 'custom', 'refraction' ) : one }</option> ) }
	</select>;
}

const unitOf = ( field, value, placeholder ) => value?.unit || placeholder?.unit || field.default?.unit || ( field.size_units || [ 'px' ] )[ 0 ];

function Slider( { field, id, value, onChange, label, placeholder } ) {
	const unit = unitOf( field, value, placeholder );
	const size = value?.size ?? '';
	const range = ( field.range || {} )[ unit ];
	const set = ( next, nextUnit = unit ) => onChange( { unit: nextUnit, size: 'custom' === nextUnit || '' === next ? next : Number( next ), sizes: [] } );

	return <div className="rfss-slider">
		{ range && <input type="range" aria-label={ label } min={ range.min ?? 0 } max={ range.max ?? 100 } step={ range.step ?? 1 } value={ '' === size ? placeholder?.size || range.min || 0 : size } onChange={ ( e ) => set( e.target.value ) } /> }
		<input id={ id } type={ 'custom' === unit ? 'text' : 'number' } step="any" value={ size } placeholder={ placeholder?.size ?? '' } onChange={ ( e ) => set( e.target.value ) } />
		<Units field={ field } unit={ unit } label={ label } onChange={ ( next ) => set( 'custom' === next || isNaN( Number( size ) ) ? '' : size, next ) } />
	</div>;
}

const SIDES = {
	dimensions: [ [ 'top', __( 'Top', 'refraction' ) ], [ 'right', __( 'Right', 'refraction' ) ], [ 'bottom', __( 'Bottom', 'refraction' ) ], [ 'left', __( 'Left', 'refraction' ) ] ],
	gaps: [ [ 'column', __( 'Columns', 'refraction' ) ], [ 'row', __( 'Rows', 'refraction' ) ] ],
};

function Sides( { field, value, onChange, label, labelId, placeholder } ) {
	const sides = SIDES[ field.type ];
	const unit = unitOf( field, value, placeholder );
	const linked = value?.isLinked ?? true;
	const now = { unit, isLinked: linked, ...Object.fromEntries( sides.map( ( [ key ] ) => [ key, value?.[ key ] ?? '' ] ) ) };

	return <div className="rfss-sides" role="group" aria-labelledby={ labelId }>
		{ sides.map( ( [ key, name ] ) => <label key={ key }>
			<input type={ 'custom' === unit ? 'text' : 'number' } step="any" value={ now[ key ] } placeholder={ placeholder?.[ key ] ?? '' } onChange={ ( e ) => onChange( { ...now, ...( linked ? Object.fromEntries( sides.map( ( [ k ] ) => [ k, e.target.value ] ) ) : { [ key ]: e.target.value } ) } ) } />
			{ name }
		</label> ) }
		<button type="button" className="rfss-link" aria-pressed={ linked } title={ __( 'Same value on every side', 'refraction' ) } aria-label={ __( 'Same value on every side', 'refraction' ) } onClick={ () => onChange( { ...now, isLinked: ! linked } ) }><i className="rficon-link" aria-hidden="true" /></button>
		<Units field={ field } unit={ unit } label={ label } onChange={ ( next ) => onChange( { ...now, unit: next } ) } />
	</div>;
}

const SHADOW = { horizontal: __( 'Across', 'refraction' ), vertical: __( 'Down', 'refraction' ), blur: __( 'Blur', 'refraction' ), spread: __( 'Spread', 'refraction' ) };

function Shadow( { field, value, onChange, label } ) {
	const parts = Object.keys( SHADOW ).filter( ( key ) => 'spread' !== key || 'box_shadow' === field.type );
	const now = { ...( field.default || {} ), ...( value || {} ) };

	return <div className="rfss-shadow">
		<Color label={ label } value={ now.color } onChange={ ( color ) => onChange( { ...now, color } ) } />
		<div className="rfss-sides">
			{ parts.map( ( key ) => <label key={ key }><input type="number" value={ now[ key ] ?? 0 } onChange={ ( e ) => onChange( { ...now, [ key ]: Number( e.target.value ) } ) } />{ SHADOW[ key ] }</label> ) }
		</div>
	</div>;
}

const choosePictures = ( options, onPick ) => {
	const frame = window.wp.media( { library: { type: 'image' }, button: { text: __( 'Use this picture', 'refraction' ) }, title: __( 'Choose a picture', 'refraction' ), ...options } );

	frame.on( 'select', () => onPick( frame.state().get( 'selection' ).toJSON() ) );
	frame.open();
};

function Media( { value, onChange, label } ) {
	const url = value?.url;

	return <div className="rfss-media">
		{ url && <img src={ url } alt="" /> }
		<button type="button" className="button" onClick={ () => choosePictures( {}, ( [ picture ] ) => onChange( { id: picture.id, url: picture.url } ) ) } aria-label={ `${ label }: ${ url ? __( 'Change picture', 'refraction' ) : __( 'Choose picture', 'refraction' ) }` }>{ url ? __( 'Change picture', 'refraction' ) : __( 'Choose picture', 'refraction' ) }</button>
		{ url && <button type="button" className="rfss-quiet" onClick={ () => onChange( { id: '', url: '' } ) }>{ __( 'Remove', 'refraction' ) }</button> }
	</div>;
}

function Gallery( { value, onChange } ) {
	const now = Array.isArray( value ) ? value : [];

	return <div className="rfss-media">
		{ now.map( ( picture ) => <img key={ picture.id } src={ picture.url } alt="" /> ) }
		<button type="button" className="button" onClick={ () => choosePictures( { multiple: 'add' }, ( list ) => onChange( [ ...now, ...list.map( ( { id, url } ) => ( { id, url } ) ) ] ) ) }>{ __( 'Add pictures', 'refraction' ) }</button>
		{ now.length > 0 && <button type="button" className="rfss-quiet" onClick={ () => onChange( [] ) }>{ __( 'Remove all', 'refraction' ) }</button> }
	</div>;
}

function Text( { field, id, value, onChange, placeholder } ) {
	return <input id={ id } type={ 'number' === field.type ? 'number' : 'text' } min={ field.min || undefined } max={ field.max || undefined } step={ field.step || undefined } value={ value ?? '' } placeholder={ isBlank( placeholder ) ? field.placeholder || '' : placeholder } onChange={ ( e ) => onChange( 'number' === field.type && '' !== e.target.value ? Number( e.target.value ) : e.target.value ) } />;
}

function Area( { field, id, value, onChange } ) {
	return <textarea id={ id } className={ 'code' === field.type ? 'rfss-code' : '' } spellCheck={ 'code' !== field.type } rows={ 'code' === field.type ? 16 : field.rows || 4 } placeholder={ field.placeholder || '' } value={ value ?? '' } onChange={ ( e ) => onChange( e.target.value ) } />;
}

function Font( { id, value, onChange, placeholder } ) {
	return <input id={ id } type="text" list={ FONTS } value={ value ?? '' } placeholder={ placeholder || __( 'Theme font', 'refraction' ) } onChange={ ( e ) => onChange( e.target.value ) } />;
}

export const FontList = React.memo( ( { fonts } ) => <datalist id={ FONTS }>{ fonts.map( ( font ) => <option key={ font } value={ font } /> ) }</datalist> );

const INPUTS = {
	text: Text,
	number: Text,
	textarea: Area,
	wysiwyg: Area,
	code: Area,
	color: Color,
	font: Font,
	slider: Slider,
	dimensions: Sides,
	gaps: Sides,
	box_shadow: Shadow,
	text_shadow: Shadow,
	media: Media,
	gallery: Gallery,
	switcher: Switch,
	'global-style-switcher': Switch,
	popover_toggle: Switch,
	select: Choice,
};

/**
 * Kinds that are one control for a <label>; the others are a group named by it.
 */
export const isSingle = ( field ) => [ Text, Area, Color, Font, Slider, Switch, Choice ].includes( inputFor( field ) );

export function inputFor( field ) {
	if ( field.multiple ) {
		return Several;
	}

	if ( 'choose' === field.type || ( 'select2' === field.type ) ) {
		return field.options?.length <= 5 && 'choose' === field.type ? Segments : Choice;
	}

	return INPUTS[ field.type ];
}

/**
 * Words between settings.
 */
export function Note( { field } ) {
	return <p className={ `rfss-note is-${ field.alert_type || 'info' }` }>{ plain( field.content || field.raw || field.description || '' ) }</p>;
}

export const plainText = plain;

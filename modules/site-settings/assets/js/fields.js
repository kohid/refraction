/* eslint-disable react/prop-types, jsdoc/require-param, jsx-a11y/label-has-associated-control -- Parts of this one screen, used nowhere else; the labels hold their fields. */
import * as React from 'react';
import { __, sprintf } from '@wordpress/i18n';
import { Color, inputFor, isSingle, Note, plainText } from './inputs';
import { isBlank, isShown, nodes, onDevice } from './model';

/** What every field needs of the screen: the reader, what to do with a change, the screen size and the global styles. */
export const Work = React.createContext( null );

const GROUP_NAMES = {
	typography: __( 'Typography', 'refraction' ),
	'box-shadow': __( 'Shadow', 'refraction' ),
	'text-shadow': __( 'Text shadow', 'refraction' ),
	'css-filter': __( 'Picture filters', 'refraction' ),
	'text-stroke': __( 'Text outline', 'refraction' ),
};

/**
 * The value the next wider screen has, shown where this one has none.
 */
function inherited( field, { device, devices, read } ) {
	if ( ! field.responsive || 'desktop' === device ) {
		return undefined;
	}

	const order = devices.map( ( one ) => one.id );
	const at = order.indexOf( device );
	const desktop = order.indexOf( 'desktop' );
	// Wider than Desktop takes Desktop's; the smaller ones take the nearest wider one.
	const wider = at < desktop ? [ 'desktop' ] : order.slice( desktop, at ).reverse();

	for ( const one of wider ) {
		const value = read.value( onDevice( field, one ) );

		if ( ! isBlank( value ) ) {
			return value;
		}
	}

	return undefined;
}

function Reset( { label, onClick } ) {
	return <button type="button" className="rfss-reset" title={ __( 'Back to default', 'refraction' ) } aria-label={ sprintf( /* Translators: %s: setting. */ __( '%s: back to default', 'refraction' ), label ) } onClick={ onClick }><i className="rficon-undo" aria-hidden="true" /></button>;
}

/**
 * Follow one of the site's own colors or fonts, or not.
 */
function Follow( { name, kind, label } ) {
	const { read, setGlobal, colors, fonts } = React.useContext( Work );
	const list = 'colors' === kind ? colors : fonts;

	return <select className="rfss-follow" aria-label={ sprintf( /* Translators: %s: setting. */ __( '%s: follow a site style', 'refraction' ), label ) } value={ read.global( name ) } onChange={ ( e ) => setGlobal( name, e.target.value || null ) }>
		<option value="">{ 'colors' === kind ? __( 'Own color', 'refraction' ) : __( 'Own style', 'refraction' ) }</option>
		{ list.map( ( one ) => <option key={ one._id } value={ `globals/${ kind }?id=${ one._id }` }>{ one.title }</option> ) }
	</select>;
}

export function Field( { field, context = '', onTouch, skip } ) {
	const work = React.useContext( Work );
	const { read, set, setGlobal, device, devices, colors } = work;

	if ( ! isShown( field, read.value, skip ) ) {
		return null;
	}

	if ( 'heading' === field.type ) {
		return <h3 className="rfss-heading">{ plainText( field.label ) }</h3>;
	}

	const labelId = `l-${ field.name }`;

	if ( [ 'alert', 'raw_html', 'notice' ].includes( field.type ) ) {
		return <Note field={ field } />;
	}

	if ( 'global-style-repeater' === field.type ) {
		return <Rows field={ field } />;
	}

	const Input = inputFor( field );

	if ( ! Input ) {
		return null;
	}

	const name = onDevice( field, device );
	const label = plainText( field.label || field.title || '' );
	const spoken = [ context, label ].filter( Boolean ).join( ', ' );
	const ref = 'color' === field.type ? read.global( name ) : '';
	const followed = ref && colors.find( ( one ) => ref.endsWith( `=${ one._id }` ) );
	const change = ( value ) => {
		set( name, value );
		onTouch?.();
	};
	const Label = isSingle( field ) ? 'label' : 'span';
	const inline = [ 'switcher', 'global-style-switcher', 'popover_toggle' ].includes( field.type );

	return <div className={ `rfss-field is-${ field.type }${ inline ? ' is-inline' : '' }${ read.isChanged( name ) ? ' is-changed' : '' }` } data-setting={ name }>
		<div className="rfss-label">
			{ ( label || context ) && <Label id={ labelId } htmlFor={ isSingle( field ) ? `f-${ name }` : undefined }>{ label || context }</Label> }
			{ 'color' === field.type && field.global && <Follow name={ name } kind="colors" label={ spoken } /> }
			{ field.responsive && <span className="rfss-size">{ devices.find( ( one ) => one.id === device )?.label }</span> }
			{ read.isSet( name ) && <Reset label={ spoken } onClick={ () => {
				set( name, null );

				if ( ref ) {
					setGlobal( name, null );
				}
			} } /> }
		</div>
		{ followed
			? <div className="rfss-followed"><span className="rfss-swatch" style={ { '--c': followed.color } } />{ sprintf( /* Translators: %s: color of the site. */ __( 'Changes with %s', 'refraction' ), followed.title ) }</div>
			: <Input field={ field } id={ `f-${ name }` } labelId={ labelId } label={ spoken } value={ read.value( name ) } placeholder={ inherited( field, work ) } onChange={ change } /> }
		{ field.description && <p className="rfss-help">{ plainText( field.description ) }</p> }
	</div>;
}

/**
 * Typography, shadow and the like: one line that opens.
 */
function Group( { node, context } ) {
	const { read, set, setGlobal, fonts } = React.useContext( Work );
	const [ open, setOpen ] = React.useState( false );
	const { toggle, fields } = node;
	const id = React.useId();
	const label = plainText( toggle.label ) || GROUP_NAMES[ toggle.groupType ] || __( 'Style', 'refraction' );
	const spoken = [ context, label ].filter( Boolean ).join( ', ' );
	const ref = read.global( toggle.name );
	const followed = ref && fonts.find( ( one ) => ref.endsWith( `=${ one._id }` ) );
	const on = !! read.value( toggle.name );
	const names = [ toggle.name, ...fields.map( ( field ) => field.name ) ];
	const family = 'typography' === toggle.groupType && on && read.value( fields[ 0 ]?.name );
	let state = on ? family || __( 'Set', 'refraction' ) : __( 'Default', 'refraction' );

	if ( followed ) {
		state = followed.title;
	}

	return <div className={ `rfss-group${ open ? ' is-open' : '' }${ names.some( read.isChanged ) ? ' is-changed' : '' }` } data-setting={ toggle.name }>
		<div className="rfss-group__head">
			<button type="button" aria-expanded={ open } aria-controls={ id } aria-label={ `${ spoken }: ${ state }` } onClick={ () => setOpen( ! open ) }>
				<i className="rficon-chevron-right" aria-hidden="true" /><span>{ label }</span><em>{ state }</em>
			</button>
			{ ( on || ref ) && <Reset label={ spoken } onClick={ () => {
				names.forEach( ( name ) => set( name, null ) );

				if ( ref ) {
					setGlobal( toggle.name, null );
				}
			} } /> }
		</div>
		{ open && <div className="rfss-group__body" id={ id }>
			{ toggle.global && <div className="rfss-field"><div className="rfss-label"><span>{ __( 'Site font', 'refraction' ) }</span></div><Follow name={ toggle.name } kind="typography" label={ spoken } /></div> }
			{ ! followed && fields.map( ( field ) => <Field key={ field.name } field={ field } context={ spoken } skip={ toggle.name } onTouch={ () => on || set( toggle.name, toggle.return_value || 'yes' ) } /> ) }
		</div> }
	</div>;
}

/**
 * Normal / Hover.
 */
function States( { node, context } ) {
	const [ active, setActive ] = React.useState( node.tabs[ 0 ]?.name );
	const { read } = React.useContext( Work );

	return <div className="rfss-states">
		<div className="rfss-segments" role="group" aria-label={ sprintf( /* Translators: %s: what the settings are for. */ __( '%s: state', 'refraction' ), context ) }>
			{ node.tabs.filter( ( tab ) => isShown( tab, read.value ) ).map( ( tab ) => <button key={ tab.name } type="button" aria-pressed={ tab.name === active } onClick={ () => setActive( tab.name ) }>{ plainText( tab.label ) }</button> ) }
		</div>
		<Fields fields={ node.fields[ active ] || [] } context={ [ context, plainText( node.tabs.find( ( tab ) => tab.name === active )?.label ) ].filter( Boolean ).join( ', ' ) } />
	</div>;
}

export function Fields( { fields, context = '' } ) {
	const { read } = React.useContext( Work );
	const list = React.useMemo( () => nodes( fields ), [ fields ] );
	let under = context;

	return list.map( ( node ) => {
		if ( 'field' === node.kind ) {
			under = 'heading' === node.field.type ? plainText( node.field.label ) : under;

			return <Field key={ node.field.name } field={ node.field } context={ under } />;
		}

		if ( 'group' === node.kind ) {
			return isShown( node.toggle, read.value ) && <Group key={ node.toggle.name } node={ node } context={ under } />;
		}

		return <States key={ node.name } node={ node } context={ under } />;
	} );
}

/* ---------- the site's colors and fonts ---------- */

const newId = () => Math.random().toString( 16 ).slice( 2, 9 ).padEnd( 7, '0' );

function Row( { row, field, onChange, onRemove } ) {
	const parent = React.useContext( Work );
	const [ sure, setSure ] = React.useState( false );
	const parts = field.fields.filter( ( part ) => 'title' !== part.name );
	const color = parts.find( ( part ) => 'color' === part.type );
	const name = row.title || __( 'Without a name', 'refraction' );
	// The row's own settings, read and changed as if they were the screen's.
	const own = {
		...parent,
		read: { value: ( key ) => row[ key ] ?? parts.find( ( part ) => part.name === key )?.default ?? '', global: () => '', isChanged: () => false, isSet: () => false },
		set: ( key, value ) => onChange( ( now ) => {
			const next = { ...now, [ key ]: value };

			if ( null === value ) {
				delete next[ key ];
			}

			return next;
		} ),
	};

	return <li className="rfss-row" data-row={ row._id }>
		<input type="text" className="rfss-row__name" aria-label={ __( 'Name', 'refraction' ) } value={ row.title || '' } onChange={ ( e ) => onChange( ( now ) => ( { ...now, title: e.target.value } ) ) } />
		<Work.Provider value={ own }>
			{ color && <Color label={ name } value={ row.color } onChange={ ( value ) => own.set( 'color', value ) } /> }
			{ ! color && <>
				<p className="rfss-row__sample" style={ { fontFamily: row.typography_font_family, fontWeight: row.typography_font_weight, fontStyle: row.typography_font_style, textTransform: row.typography_text_transform } }>{ __( 'The quick brown fox', 'refraction' ) }</p>
				<Fields fields={ parts } context={ name } />
			</> }
		</Work.Provider>
		{ onRemove && ( sure
			? <div className="rfss-sure" role="alert"><span>{ __( 'Pages that use it lose it.', 'refraction' ) }</span><button type="button" className="rfss-quiet is-danger" onClick={ onRemove }>{ __( 'Remove', 'refraction' ) }</button><button type="button" className="rfss-quiet" onClick={ () => setSure( false ) }>{ __( 'Keep', 'refraction' ) }</button></div>
			: <button type="button" className="rfss-reset" aria-label={ sprintf( /* Translators: %s: color or font. */ __( 'Remove %s', 'refraction' ), name ) } onClick={ () => setSure( true ) }><i className="rficon-trash-o" aria-hidden="true" /></button> ) }
	</li>;
}

function Rows( { field } ) {
	const { read, set } = React.useContext( Work );
	const rows = Array.isArray( read.value( field.name ) ) ? read.value( field.name ) : [];
	const fixed = false === field.item_actions?.add;
	const isColor = field.fields.some( ( part ) => 'color' === part.name );
	const update = ( id, change ) => set( field.name, ( now ) => now.map( ( row ) => ( row._id === id ? change( row ) : row ) ) );

	return <div className={ `rfss-rows${ read.isChanged( field.name ) ? ' is-changed' : '' }` } data-setting={ field.name }>
		{ ! fixed && ! rows.length && <p className="rfss-help">{ isColor ? __( 'No colors of your own yet. Add the ones your brand uses, and every widget offers them.', 'refraction' ) : __( 'No fonts of your own yet. Add a style, and every widget offers it.', 'refraction' ) }</p> }
		<ul>{ rows.map( ( row ) => <Row key={ row._id } row={ row } field={ field } onChange={ ( change ) => update( row._id, change ) } onRemove={ fixed ? null : () => set( field.name, rows.filter( ( one ) => one._id !== row._id ) ) } /> ) }</ul>
		{ ! fixed && <button type="button" className="button" onClick={ () => set( field.name, [ ...rows, { _id: newId(), title: `${ isColor ? __( 'Color', 'refraction' ) : __( 'Font', 'refraction' ) } ${ rows.length + 1 }`, ...( isColor ? { color: '#FFFFFF' } : { typography_typography: 'custom' } ) } ] ) }>{ isColor ? __( 'Add color', 'refraction' ) : __( 'Add font', 'refraction' ) }</button> }
	</div>;
}

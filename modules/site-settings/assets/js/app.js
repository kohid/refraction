/* eslint-disable react/prop-types, jsdoc/require-param, jsx-a11y/label-has-associated-control -- Parts of this one screen, used nowhere else; the labels hold their fields. */
import * as React from 'react';
import * as ReactDOM from 'react-dom';
import apiFetch from '@wordpress/api-fetch';
import { __, _n, sprintf } from '@wordpress/i18n';
import { Fields, Work } from './fields';
import { FontList, plainText } from './inputs';
import { isShown, reader, same } from './model';
import { Preview } from './preview';

/**
 * Refraction > Site Settings (0.226.0). The server sends the Site Settings' own controls; this draws them, keeps what
 * is changed until Save, and shows the site beside them. See docs/refraction/site-settings-screen.md.
 */
const data = window.refractionSiteSettings || {};
const MORE = 'more';
const NOTHING = { changes: {}, globals: {} };
const GROUPS = [
	[ 'global', __( 'Site styles', 'refraction' ) ],
	[ 'theme-style', __( 'Default look', 'refraction' ) ],
	[ 'settings', __( 'Site', 'refraction' ) ],
];
const count = ( work ) => new Set( [ ...Object.keys( work.changes ), ...Object.keys( work.globals ) ] ).size;
const errorText = ( error ) => error?.message || __( 'The site did not answer. Check your connection and try again.', 'refraction' );

/**
 * Fields whose name, heading or state has all the words. Groups and states come whole.
 */
function find( tabs, query ) {
	const words = query.toLowerCase().split( /\s+/ ).filter( Boolean );

	return tabs.map( ( tab ) => ( { ...tab, sections: tab.sections.map( ( section ) => {
		let heading = '';
		const hits = new Set();

		section.fields.forEach( ( field ) => {
			heading = 'heading' === field.type ? plainText( field.label ) : heading;

			const text = [ tab.title, section.label, heading, field.label, field.description ].map( plainText ).join( ' ' ).toLowerCase();

			if ( ! [ 'tabs', 'tab' ].includes( field.type ) && words.every( ( word ) => text.includes( word ) ) ) {
				hits.add( field.groupPrefix && ! field.popover ? field.groupPrefix : field.name );
				hits.add( field.tabs_wrapper );
			}
		} );

		const fields = section.fields.filter( ( field, at ) => {
			if ( hits.has( field.name ) || ( field.tabs_wrapper && hits.has( field.tabs_wrapper ) ) ) {
				return true;
			}

			// The heading of what was found, and the rest of a group that opens.
			if ( 'heading' === field.type ) {
				const next = section.fields.findIndex( ( one, i ) => i > at && 'heading' === one.type );

				return section.fields.slice( at + 1, next < 0 ? undefined : next ).some( ( one ) => hits.has( one.name ) || ( one.tabs_wrapper && hits.has( one.tabs_wrapper ) ) );
			}

			return false;
		} );

		return { ...section, fields: whole( section.fields, fields ) };
	} ).filter( ( section ) => section.fields.length ) } ) ).filter( ( tab ) => tab.sections.length );
}

/**
 * A group is found by its line or by anything in it: then all of it is there.
 */
function whole( all, found ) {
	const keep = new Set( found );
	let group = [];
	const close = () => {
		if ( group.some( ( field ) => keep.has( field ) ) ) {
			group.forEach( ( field ) => keep.add( field ) );
		}

		group = [];
	};

	all.forEach( ( field ) => {
		if ( 'popover_toggle' === field.type ) {
			close();
			group = [ field ];
		} else if ( group.length ) {
			group.push( field );

			if ( field.popover?.end ) {
				close();
			}
		}
	} );
	close();

	return all.filter( ( field ) => keep.has( field ) );
}

function Side( { tabs, current, onGo, changed } ) {
	return <nav className="rfss-tabs" aria-label={ __( 'Parts of Site Settings', 'refraction' ) }>
		<select className="rfss-tabs__pick" aria-label={ __( 'Part of Site Settings', 'refraction' ) } value={ current } onChange={ ( e ) => onGo( e.target.value ) }>
			{ tabs.map( ( tab ) => <option key={ tab.id } value={ tab.id }>{ tab.title }</option> ) }
			<option value={ MORE }>{ __( 'More settings', 'refraction' ) }</option>
		</select>
		{ GROUPS.map( ( [ group, title ] ) => <div key={ group } className="rfss-tabs__group">
			<p className="rfss-tabs__title">{ title }</p>
			{ tabs.filter( ( tab ) => tab.group === group || ( 'settings' === group && ! GROUPS.some( ( [ id ] ) => id === tab.group ) ) ).map( ( tab ) => <button key={ tab.id } type="button" aria-current={ tab.id === current ? 'true' : undefined } onClick={ () => onGo( tab.id ) }>
				<i className={ tab.icon } aria-hidden="true" />{ tab.title }{ changed.has( tab.id ) && <span className="rfss-dot" title={ __( 'Changes not saved', 'refraction' ) } /> }
			</button> ) }
			{ 'settings' === group && <button type="button" aria-current={ MORE === current ? 'true' : undefined } onClick={ () => onGo( MORE ) }><i className="rficon-apps" aria-hidden="true" />{ __( 'More settings', 'refraction' ) }</button> }
		</div> ) }
	</nav>;
}

function App() {
	const [ all, setAll ] = React.useState( null );
	const [ work, setWork ] = React.useState( NOTHING );
	const [ tab, setTab ] = React.useState( window.location.hash.slice( 1 ) );
	const [ query, setQuery ] = React.useState( '' );
	const [ device, setDevice ] = React.useState( 'desktop' );
	const [ state, setState ] = React.useState( { busy: false, error: '', note: '' } );
	const [ saves, setSaves ] = React.useState( 0 );
	const [ showing, setShowing ] = React.useState( false );
	const dirty = count( work );

	const load = () => {
		setState( { busy: false, error: '', note: '' } );
		apiFetch( { path: '/refraction/v1/site-settings' } ).then( setAll, ( error ) => setState( { busy: false, error: errorText( error ), note: '' } ) );
	};

	React.useEffect( load, [] );

	React.useEffect( () => {
		const ask = ( event ) => dirty && event.preventDefault();

		window.addEventListener( 'beforeunload', ask );

		return () => window.removeEventListener( 'beforeunload', ask );
	}, [ dirty ] );

	const fields = React.useMemo( () => Object.fromEntries( ( all?.tabs || [] ).flatMap( ( one ) => one.sections.flatMap( ( section ) => section.fields.map( ( field ) => [ field.name, { ...field, tab: one.id } ] ) ) ) ), [ all ] );

	if ( ! all ) {
		return state.error
			? <div className="notice notice-error" role="alert"><p>{ state.error } <button type="button" className="button" onClick={ load }>{ __( 'Try again', 'refraction' ) }</button></p></div>
			: <p role="status">{ __( 'Loading the settings...', 'refraction' ) }</p>;
	}

	const read = reader( fields, all.values, work );
	const put = ( part, name, value, saved ) => {
		setState( ( now ) => ( now.note || now.error ? { busy: false, error: '', note: '' } : now ) );
		setWork( ( now ) => {
			// A list's row is changed over what the list is at that moment.
			const wanted = 'function' === typeof value ? value( reader( fields, all.values, now ).value( name ) ) : value;
			const next = { ...now[ part ], [ name ]: wanted };

			// Back to what is saved: no change any more.
			if ( same( saved, wanted ) ) {
				delete next[ name ];
			}

			return { ...now, [ part ]: next };
		} );
	};
	const list = ( ...names ) => names.flatMap( ( name ) => read.value( name ) || [] );
	const colors = list( 'system_colors', 'custom_colors' );
	const context = {
		read,
		device,
		devices: all.devices,
		colors,
		fonts: list( 'system_typography', 'custom_typography' ),
		set: ( name, value ) => put( 'changes', name, value, all.values[ name ] ?? null ),
		setGlobal: ( name, value ) => put( 'globals', name, value, all.values.__globals__?.[ name ] ?? null ),
	};
	const current = MORE === tab || all.tabs.some( ( one ) => one.id === tab ) ? tab : all.tabs[ 0 ].id;
	const go = ( id ) => {
		setTab( id );
		setQuery( '' );
		window.history.replaceState( null, '', `#${ id }` );
	};
	const tabOf = ( name ) => ( fields[ name ] || fields[ Object.keys( fields ).find( ( key ) => name.startsWith( `${ key }_` ) && fields[ key ].responsive ) ] )?.tab;
	const changed = new Set( [ ...Object.keys( work.changes ), ...Object.keys( work.globals ) ].map( tabOf ) );
	const shown = query.trim() ? find( all.tabs, query ) : all.tabs.filter( ( one ) => one.id === current );

	const save = () => {
		setState( { busy: true, error: '', note: '' } );
		apiFetch( { path: '/refraction/v1/site-settings', method: 'POST', data: work } ).then( ( answer ) => {
			setAll( { ...all, values: answer.values, devices: answer.devices } );
			setWork( NOTHING );
			setSaves( saves + 1 );
			setState( { busy: false, error: '', note: answer.refused.length
				? sprintf( /* Translators: %s: settings. */ __( 'Saved, except: %s. Their values are not possible here.', 'refraction' ), answer.refused.map( ( name ) => plainText( fields[ name ]?.label ) || name ).join( ', ' ) )
				: __( 'Saved. Every page shows it now.', 'refraction' ) } );
		}, ( error ) => setState( { busy: false, error: errorText( error ), note: '' } ) );
	};

	return <Work.Provider value={ context }>
		<FontList fonts={ all.fonts } />
		<div className="rfss-tools">
			<input type="search" value={ query } placeholder={ __( 'Find a setting', 'refraction' ) } aria-label={ __( 'Find a setting', 'refraction' ) } onChange={ ( e ) => setQuery( e.target.value ) } />
			<label>{ __( 'Screen size', 'refraction' ) } <select value={ device } onChange={ ( e ) => setDevice( e.target.value ) }>{ all.devices.map( ( one ) => <option key={ one.id } value={ one.id }>{ one.label }</option> ) }</select></label>
			<button type="button" className="button rfss-show" aria-pressed={ showing } onClick={ () => setShowing( ! showing ) }>{ showing ? __( 'Back to settings', 'refraction' ) : __( 'Show preview', 'refraction' ) }</button>
			{ data.editor && <a className="button" href={ data.editor }>{ __( 'Open in the editor', 'refraction' ) }</a> }
		</div>
		<div className={ `rfss${ showing ? ' is-showing' : '' }` }>
			<Side tabs={ all.tabs } current={ query.trim() ? '' : current } onGo={ go } changed={ changed } />
			<div className="rfss-settings">
				{ MORE === current && ! query.trim() && <ul className="rfss-more">{ data.more.map( ( link ) => <li key={ link.url }><a href={ link.url }>{ link.title }</a><p>{ link.text }</p></li> ) }</ul> }
				{ query.trim() && ! shown.length && <p className="rfss-help">{ sprintf( /* Translators: %s: words looked for. */ __( 'No setting called "%s". Try one word, such as link, width or logo.', 'refraction' ), query.trim() ) }</p> }
				{ shown.map( ( one ) => one.sections.filter( ( section ) => isShown( section, read.value ) ).map( ( section ) => <section key={ `${ section.name }${ query }` } className="rfss-section" data-section={ section.name }>
					<h2>{ query.trim() && one.sections.length > 1 ? `${ one.title }: ${ plainText( section.label ) }` : plainText( section.label ) || one.title }</h2>
					<Fields fields={ section.fields } />
				</section> ) ) }
			</div>
			<Preview work={ work } device={ device } devices={ all.devices } colors={ colors } data={ data } saves={ saves } />
		</div>
		<div className={ `rfss-save${ dirty || state.error || state.note ? ' is-on' : '' }` }>
			<span role="status" className={ state.error ? 'is-error' : '' }>{ state.error || state.note || ( dirty > 0 && sprintf( /* Translators: %d: number. */ _n( '%d change not saved', '%d changes not saved', dirty, 'refraction' ), dirty ) ) }</span>
			{ dirty > 0 && <>
				<button type="button" className="button" disabled={ state.busy } onClick={ () => setWork( NOTHING ) }>{ __( 'Discard', 'refraction' ) }</button>
				<button type="button" className="button button-primary" disabled={ state.busy } onClick={ save }>{ state.busy ? __( 'Saving...', 'refraction' ) : __( 'Save changes', 'refraction' ) }</button>
			</> }
		</div>
	</Work.Provider>;
}

const host = document.getElementById( 'refraction-site-settings' );

if ( host ) {
	ReactDOM.createRoot( host ).render( <App /> );
}

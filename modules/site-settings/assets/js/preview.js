/* eslint-disable react/prop-types, jsdoc/require-param, jsx-a11y/label-has-associated-control -- Parts of this one screen, used nowhere else; the labels hold their fields. */
import * as React from 'react';
import apiFetch from '@wordpress/api-fetch';
import { __ } from '@wordpress/i18n';

const STYLE = 'rfss-preview';

/**
 * Puts the CSS of the unsaved settings into the page shown, in place of the saved one.
 */
function paint( frame, kit, result, colors ) {
	const doc = frame?.contentDocument;

	if ( ! doc?.head ) {
		return;
	}

	// The saved Site Settings, as a file or inline.
	doc.querySelectorAll( `#refraction-post-${ kit }-css, #refraction-post-${ kit }-inline-css` ).forEach( ( node ) => {
		if ( node.sheet ) {
			node.sheet.disabled = !! result;
		}
	} );

	doc.getElementById( STYLE )?.remove();
	doc.getElementById( `${ STYLE }-fonts` )?.remove();

	if ( result ) {
		const style = Object.assign( doc.createElement( 'style' ), { id: STYLE, textContent: result.css } );

		doc.head.appendChild( style );
		doc.body.classList.toggle( 'rf-theme-buttons', result.bodyClass );

		if ( result.fonts ) {
			doc.head.appendChild( Object.assign( doc.createElement( 'link' ), { id: `${ STYLE }-fonts`, rel: 'stylesheet', href: result.fonts } ) );
		}
	}

	// The samples' row of site colors, with the ones just added.
	const list = doc.querySelector( '.rf-samples-colors' );

	if ( list ) {
		list.replaceChildren( ...colors.map( ( color ) => {
			const item = doc.createElement( 'li' );
			const chip = doc.createElement( 'i' );

			chip.style.background = color.color;
			item.append( chip, color.title || '' );

			return item;
		} ) );
	}
}

export function Preview( { work, device, devices, colors, data, saves } ) {
	const frame = React.useRef( null );
	const box = React.useRef( null );
	const result = React.useRef( null );
	const [ page, setPage ] = React.useState( 'samples' );
	const [ room, setRoom ] = React.useState( { width: 600, height: 600 } );
	const [ failed, setFailed ] = React.useState( false );
	const width = 'desktop' === device ? 1280 : devices.find( ( one ) => one.id === device )?.width || 1280;
	const scale = Math.min( 1, room.width / width );
	const dirty = Object.keys( work.changes ).length + Object.keys( work.globals ).length > 0;
	const repaint = () => paint( frame.current, data.kit, result.current, colors );

	React.useEffect( () => {
		const watch = new ResizeObserver( ( [ entry ] ) => setRoom( entry.contentRect ) );

		watch.observe( box.current );

		return () => watch.disconnect();
	}, [] );

	React.useEffect( () => {
		if ( ! dirty ) {
			result.current = null;
			repaint();

			return undefined;
		}

		let old = false;
		const wait = setTimeout( () => apiFetch( { path: '/refraction/v1/site-settings/preview', method: 'POST', data: work } ).then( ( answer ) => {
			if ( ! old ) {
				result.current = answer;
				setFailed( false );
				repaint();
			}
		}, () => ! old && setFailed( true ) ), 250 );

		return () => {
			old = true;
			clearTimeout( wait );
		};
	}, [ work ] ); // eslint-disable-line react-hooks/exhaustive-deps

	return <section className="rfss-preview" aria-label={ __( 'Preview', 'refraction' ) }>
		<div className="rfss-preview__bar">
			<select aria-label={ __( 'What the preview shows', 'refraction' ) } value={ page } onChange={ ( e ) => setPage( e.target.value ) }>
				<option value="samples">{ __( 'Style samples', 'refraction' ) }</option>
				<option value="home">{ __( 'Home page', 'refraction' ) }</option>
			</select>
			<span role="status">{ failed ? __( 'The preview could not be updated. Your changes are still here.', 'refraction' ) : `${ width } px` }</span>
		</div>
		<div className="rfss-preview__box" ref={ box }>
			<iframe key={ `${ page }-${ saves }` } ref={ frame } title={ __( 'Your site with these settings', 'refraction' ) } src={ data[ page ] } onLoad={ repaint } style={ { width, height: room.height / scale, transform: `scale(${ scale })` } } />
		</div>
	</section>;
}

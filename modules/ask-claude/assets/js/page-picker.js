import * as React from 'react';
import PropTypes from 'prop-types';
import { __ } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';
import { Alert, Box, Stack, TextField, Typography } from '@elementor/ui';

/**
 * A page to work on, by its title: the ones changed last, until something is typed.
 *
 * @param {Object}   props
 * @param {Function} props.onPick Gets the page (id, title).
 */
export function PagePicker( { onPick } ) {
	const [ search, setSearch ] = React.useState( '' );
	const [ pages, setPages ] = React.useState( null );
	const [ error, setError ] = React.useState( '' );

	React.useEffect( () => {
		let old = false;
		const timer = setTimeout( async () => {
			try {
				const found = await apiFetch( { path: `/${ window.refractionAskClaude.route }/pages?search=${ encodeURIComponent( search ) }` } );

				if ( ! old ) {
					setPages( found.pages );
					setError( '' );
				}
			} catch ( e ) {
				if ( ! old ) {
					setError( e.message );
				}
			}
		}, search ? 250 : 0 );

		return () => {
			old = true;
			clearTimeout( timer );
		};
	}, [ search ] );

	return (
		<Stack gap={ 1 }>
			<TextField size="small" type="search" label={ __( 'Find a page by its title', 'refraction' ) } value={ search } onChange={ ( e ) => setSearch( e.target.value ) } inputProps={ { 'data-ask-claude': 'page-search' } } />
			{ error && <Alert severity="error">{ error }</Alert> }
			<Box className="rf-ac-pages" aria-busy={ ! pages }>
				{ ( pages || [] ).map( ( page ) => (
					<button type="button" key={ page.id } onClick={ () => onPick( page ) } data-ask-claude="page-option">
						<span>{ page.title }</span>
						<small>{ 'publish' === page.status ? page.type : `${ page.type }, ${ __( 'not published', 'refraction' ) }` }</small>
					</button>
				) ) }
				{ pages && ! pages.length && <Typography variant="body2" className="rf-ac-muted" sx={ { p: 1 } }>{ search ? __( 'No page with these words in its title.', 'refraction' ) : __( 'There is no page to edit yet. Create a new one.', 'refraction' ) }</Typography> }
			</Box>
		</Stack>
	);
}

PagePicker.propTypes = {
	onPick: PropTypes.func.isRequired,
};

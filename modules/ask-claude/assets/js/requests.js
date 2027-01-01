import * as React from 'react';
import PropTypes from 'prop-types';
import { __ } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';
import { Alert, Box, Button, Chip, Stack, Typography } from '@elementor/ui';
import { MODE_LABELS, STATES } from './code';
import { loadPage, askAgain } from './insert';

const path = ( suffix ) => `/${ window.refractionAskClaude.route }/jobs${ suffix }`;

/**
 * The requests of every page, newest first.
 *
 * @param {Object}   props
 * @param {boolean}  props.active  Whether the tab is shown (it is read again every few seconds then).
 * @param {Function} props.onBuild Opens the Build tab.
 */
export function Requests( { active, onBuild } ) {
	const [ jobs, setJobs ] = React.useState( null );
	const [ error, setError ] = React.useState( '' );

	const load = React.useCallback( async () => {
		try {
			setJobs( ( await apiFetch( { path: path( '/all' ) } ) ).jobs );
		} catch ( e ) {
			setError( e.message );
		}
	}, [] );

	React.useEffect( () => {
		if ( ! active ) {
			return undefined;
		}

		load();
		const timer = setInterval( load, 8000 );

		return () => clearInterval( timer );
	}, [ active, load ] );

	const act = async ( work ) => {
		setError( '' );

		try {
			await work();
		} catch ( e ) {
			setError( e.message || __( 'Something went wrong. Try again.', 'refraction' ) );
		}
	};

	const open = ( job ) => act( async () => {
		await loadPage( job.page.id );
		onBuild();
	} );
	const again = ( job ) => act( async () => {
		await askAgain( job.id );
		onBuild();
	} );
	const remove = ( job ) => act( async () => {
		await apiFetch( { path: path( `/${ job.id }` ), method: 'DELETE' } );
		setJobs( ( list ) => list.filter( ( j ) => j.id !== job.id ) );
	} );

	return (
		<Stack gap={ 1.5 } data-ask-claude="requests" aria-busy={ ! jobs }>
			{ error && <Alert severity="error">{ error }</Alert> }
			{ jobs && ! jobs.length && (
				<Box className="rf-ac-empty">
					<Typography variant="body1">{ __( 'No requests yet.', 'refraction' ) }</Typography>
					<Typography variant="body2" className="rf-ac-muted">{ __( 'What you send to Claude Code waits here, and its results are listed per page.', 'refraction' ) }</Typography>
					<Button variant="contained" sx={ { mt: 1.5 } } onClick={ onBuild }>{ __( 'Write the first one', 'refraction' ) }</Button>
				</Box>
			) }
			{ ( jobs || [] ).map( ( job ) => (
				<Box key={ job.id } className="rf-ac-job rf-ac-request" data-ask-claude="request" data-id={ job.id } data-state={ job.state }>
					<Box className="rf-ac-request-text">
						<Stack direction="row" gap={ 1 } alignItems="center" flexWrap="wrap">
							<Typography variant="body2" component="h3">{ job.page ? job.page.title : __( 'A page that was deleted', 'refraction' ) }</Typography>
							<Chip size="small" label={ STATES[ job.state ] } className={ `rf-ac-state is-${ job.state }` } />
						</Stack>
						<Typography variant="body2" className="rf-ac-job-title">{ job.title }</Typography>
						{ ( job.summary || job.note ) && <Typography variant="body2" className="rf-ac-muted">{ job.summary || job.note }</Typography> }
						<Typography variant="caption" className="rf-ac-muted">{ [ MODE_LABELS[ job.mode ], job.when, job.by, job.proposal ? __( 'suggested over MCP', 'refraction' ) : '' ].filter( Boolean ).join( ', ' ) }</Typography>
					</Box>
					<Stack direction="row" gap={ 1 } flexWrap="wrap">
						{ 'ready' === job.state && job.page && job.page.editable && <Button size="small" variant="contained" onClick={ () => open( job ) } data-ask-claude="open-request">{ __( 'Look and put it on', 'refraction' ) }</Button> }
						{ 'applied' === job.state && job.view && <Button size="small" variant="contained" href={ job.view } target="_blank" rel="noopener noreferrer">{ __( 'View the page', 'refraction' ) }</Button> }
						{ job.page && job.page.editable && ! job.proposal && <Button size="small" variant="outlined" onClick={ () => again( job ) } data-ask-claude="again">{ __( 'Use again', 'refraction' ) }</Button> }
						<Button size="small" onClick={ () => remove( job ) } data-ask-claude="job-remove">{ { ready: __( 'Discard', 'refraction' ), declined: __( 'Clear', 'refraction' ), applied: __( 'Clear', 'refraction' ) }[ job.state ] || __( 'Cancel', 'refraction' ) }</Button>
					</Stack>
				</Box>
			) ) }
		</Stack>
	);
}

Requests.propTypes = {
	active: PropTypes.bool.isRequired,
	onBuild: PropTypes.func.isRequired,
};

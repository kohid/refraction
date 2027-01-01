import * as React from 'react';
import PropTypes from 'prop-types';
import { __ } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';
import { Alert, Box, Button, Chip, Link, Stack, Typography } from '@elementor/ui';
import { context, insert, loadPage, pageIsEmpty, selected, setWork, askAgain, useWork, workId } from './insert';

const cfg = () => window.refractionAskClaude || {};
const path = ( suffix = '' ) => `/${ cfg().route }/jobs${ suffix }`;
const postId = () => workId();

export const STATES = {
	queued: __( 'Waiting for Claude Code', 'refraction' ),
	building: __( 'Claude is building', 'refraction' ),
	ready: __( 'Ready', 'refraction' ),
	applied: __( 'On the page', 'refraction' ),
	declined: __( 'Declined', 'refraction' ),
};

export const MODE_LABELS = {
	page: __( 'Whole page', 'refraction' ),
	section: __( 'Section', 'refraction' ),
	selected: __( 'Change a section', 'refraction' ),
};

/** For administrators: where a Claude Code session is connected to this site. */
function Setup() {
	return (
		<Typography variant="body2" className="rf-ac-muted" data-ask-claude="code-setup">
			{ __( 'First time here?', 'refraction' ) } <Link href={ `${ cfg().screen }#connect` }>{ __( 'Connect Claude Code', 'refraction' ) }</Link>
		</Typography>
	);
}

/**
 * The Claude Code mode: the request waits in a queue on the site; a Claude Code session (on the person's Claude plan,
 * no API credit) builds it and sends it back, and the site puts it on the page for the person who asked (0.152.7; a
 * revision first). A result that could not go on the page waits here as Ready. The site never calls Claude.
 *
 * @param {Object}   props
 * @param {boolean}  props.active    Whether the panel is open (polling stops when it is closed).
 * @param {string}   props.mode      page, section or selected.
 * @param {string}   props.prompt    The description.
 * @param {boolean}  props.useStyles Use the site's colors and fonts.
 * @param {Object}   props.sendRef   Gets the send action, for Ctrl+Enter.
 * @param {Function} props.onSent    Called when the request waits.
 */
export function CodeFlow( { active, mode, prompt, useStyles, sendRef, onSent } ) {
	const [ jobs, setJobs ] = React.useState( [] );
	const [ watching, setWatching ] = React.useState( !! cfg().watching );
	const [ busy, setBusy ] = React.useState( false );
	const [ error, setError ] = React.useState( '' );
	const [ done, setDone ] = React.useState( '' );
	const [ confirm, setConfirm ] = React.useState( null );
	// Requests are per page: a new page to work on (a draft, a new page) lists its own.
	const work = useWork();
	const pageId = work.page ? work.page.id : 0;

	const load = React.useCallback( async () => {
		try {
			const data = await apiFetch( { path: `${ path() }?post_id=${ pageId }` } );
			setJobs( ( before ) => {
				// A result Claude Code just put on the page: read the page again, and offer to reload it.
				const known = new Set( before.filter( ( j ) => 'applied' === j.state ).map( ( j ) => j.id ) );

				if ( before.length && data.jobs.some( ( j ) => 'applied' === j.state && ! known.has( j.id ) ) ) {
					loadPage( pageId ).then( ( page ) => setWork( { page, applied: Date.now(), undone: 0 } ) ).catch( () => null );
				}

				return data.jobs;
			} );
			setWatching( data.watching );
		} catch ( e ) {
			// The next poll tries again.
		}
	}, [ pageId ] );

	React.useEffect( () => {
		if ( ! active || ! pageId ) {
			return undefined;
		}

		load();
		const timer = setInterval( load, 5000 );

		return () => clearInterval( timer );
	}, [ active, load, pageId ] );

	const send = async () => {
		const target = selected();

		if ( 'selected' === mode && ! target ) {
			setError( __( 'Choose the section to change first.', 'refraction' ) );

			return;
		}

		setBusy( true );
		setError( '' );
		setDone( '' );

		try {
			const data = await apiFetch( { path: path(), method: 'POST', data: { post_id: postId(), prompt, mode, use_styles: useStyles, context: context( mode ), target: 'selected' === mode ? target.id : '' } } );
			setJobs( [ ...jobs, data.job ] );
			setWatching( data.watching );
			onSent();
		} catch ( e ) {
			setError( e.message || __( 'Something went wrong. Try again.', 'refraction' ) );
		} finally {
			setBusy( false );
		}
	};

	const canSend = ! busy && !! prompt.trim();
	sendRef.current = canSend ? send : null;

	const remove = async ( job ) => {
		await apiFetch( { path: path( `/${ job.id }` ), method: 'DELETE' } ).catch( () => null );
		setJobs( ( list ) => list.filter( ( j ) => j.id !== job.id ) );
	};

	const add = async ( job ) => {
		setError( '' );
		let target = null;

		if ( 'selected' === job.mode ) {
			target = work.page && work.page.sections.some( ( s ) => s.id === job.target ) ? { id: job.target } : null;

			if ( ! target ) {
				setError( __( 'The section this change was for is no longer on the page.', 'refraction' ) );

				return;
			}
		}

		if ( 'page' === job.mode && ! pageIsEmpty() && confirm !== job.id ) {
			setConfirm( job.id );

			return;
		}

		setConfirm( null );

		try {
			await insert( job.mode, job.elements, target, job.page_settings );
			setDone( job.summary || __( 'Done.', 'refraction' ) );
			await remove( job );
		} catch ( e ) {
			setError( e.message || __( 'Something went wrong. Try again.', 'refraction' ) );
		}
	};

	return (
		<Stack gap={ 1.5 } data-ask-claude="code">
			<Stack direction="row" gap={ 1 } alignItems="center" data-ask-claude="code-watching" data-watching={ watching ? 'yes' : 'no' }>
				<Box component="span" className={ `rf-ac-dot${ watching ? ' is-on' : '' }` } />
				<Typography variant="body2">{ watching ? __( 'Claude Code is watching', 'refraction' ) : __( 'Claude Code is not watching right now: requests wait until a session runs /ask-claude-watch.', 'refraction' ) }</Typography>
			</Stack>
			{ cfg().canManage && ! watching && <Setup /> }
			<Button variant="contained" size="large" disabled={ ! canSend } onClick={ send } data-ask-claude="code-send">{ __( 'Send to Claude Code', 'refraction' ) }</Button>
			{ error && <Alert severity="error" data-ask-claude="error">{ error }</Alert> }
			{ done && <Alert severity="success" data-ask-claude="done"><Typography variant="body2">{ done }</Typography></Alert> }
			{ jobs.map( ( job ) => (
				<Box key={ job.id } className="rf-ac-job" data-ask-claude="job" data-state={ job.state }>
					<Stack direction="row" gap={ 1 } alignItems="center" justifyContent="space-between">
						<Typography variant="caption" className="rf-ac-muted">{ MODE_LABELS[ job.mode ] }</Typography>
						<Chip size="small" label={ STATES[ job.state ] } className={ `rf-ac-state is-${ job.state }` } />
					</Stack>
					<Typography variant="body2" className="rf-ac-job-title">{ job.title }</Typography>
					{ 'ready' === job.state && (
						<>
							{ job.summary && <Typography variant="body2" sx={ { mt: 0.5 } }>{ job.summary }</Typography> }
							{ job.dropped && job.dropped.length > 0 && <Typography variant="caption" display="block" className="rf-ac-muted">{ __( 'Left out (not available here):', 'refraction' ) } { job.dropped.join( ', ' ) }</Typography> }
							{ confirm === job.id && <Alert severity="warning" data-ask-claude="confirm" sx={ { mt: 1 } }>{ __( 'This replaces everything on the page. A revision of the page is saved first: WordPress Revisions bring it back. Press Put it on the page again to continue.', 'refraction' ) }</Alert> }
						</>
					) }
					{ 'applied' === job.state && (
						<>
							{ job.summary && <Typography variant="body2" sx={ { mt: 0.5 } }>{ job.summary }</Typography> }
							<Typography variant="caption" display="block" className="rf-ac-muted">{ __( 'Claude put this on the page. A revision was saved first: WordPress Revisions bring the old version back.', 'refraction' ) }</Typography>
						</>
					) }
					{ 'declined' === job.state && job.note && <Typography variant="body2" sx={ { mt: 0.5 } }>{ job.note }</Typography> }
					<Stack direction="row" gap={ 1 } sx={ { mt: 1 } }>
						{ 'ready' === job.state && <Button size="small" variant="contained" onClick={ () => add( job ) } data-ask-claude="job-insert">{ __( 'Put it on the page', 'refraction' ) }</Button> }
						{ 'applied' === job.state && job.view && <Button size="small" variant="contained" href={ job.view } target="_blank" rel="noopener noreferrer" data-ask-claude="job-view">{ __( 'View the page', 'refraction' ) }</Button> }
						<Button size="small" variant="outlined" onClick={ () => askAgain( job.id ).catch( ( e ) => setError( e.message ) ) } data-ask-claude="again">{ __( 'Use again', 'refraction' ) }</Button>
						<Button size="small" onClick={ () => remove( job ) } data-ask-claude="job-remove">{ { ready: __( 'Discard', 'refraction' ), declined: __( 'Discard', 'refraction' ), applied: __( 'Clear', 'refraction' ) }[ job.state ] || __( 'Cancel', 'refraction' ) }</Button>
					</Stack>
				</Box>
			) ) }
			<Typography variant="caption" className="rf-ac-muted">
				{ __( 'Uses Claude Code on your Claude Pro or Max plan; this site never calls Claude.', 'refraction' ) }
				{ ' ' }
				<Link href="https://claude.ai/code" target="_blank" rel="noopener noreferrer">claude.ai/code</Link>
			</Typography>
		</Stack>
	);
}

CodeFlow.propTypes = {
	active: PropTypes.bool.isRequired,
	mode: PropTypes.string.isRequired,
	prompt: PropTypes.string.isRequired,
	useStyles: PropTypes.bool.isRequired,
	sendRef: PropTypes.object.isRequired,
	onSent: PropTypes.func.isRequired,
};

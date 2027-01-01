import * as React from 'react';
import PropTypes from 'prop-types';
import { __ } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';
import { Alert, Box, Button, Link, Stack, Typography } from '@elementor/ui';

const cfg = () => window.refractionAskClaude || {};

/**
 * A line to copy.
 *
 * @param {Object} props
 * @param {string} props.text The line.
 * @param {string} props.name What it is, for the button.
 * @param {string} props.id   Its data-ask-claude name.
 */
function Copy( { text, name, id } ) {
	const [ copied, setCopied ] = React.useState( false );
	const line = React.useRef( null );

	const copy = async () => {
		try {
			await window.navigator.clipboard.writeText( text );
			setCopied( true );
			setTimeout( () => setCopied( false ), 2000 );
		} catch ( e ) {
			// No clipboard without https: the line is selected, ready for Ctrl+C.
			line.current.ownerDocument.defaultView.getSelection().selectAllChildren( line.current );
		}
	};

	return (
		<Box className="rf-ac-copy">
			<code ref={ line } data-ask-claude={ id }>{ text }</code>
			<Button size="small" variant="outlined" onClick={ copy } aria-label={ `${ __( 'Copy', 'refraction' ) } ${ name }` }>{ copied ? __( 'Copied', 'refraction' ) : __( 'Copy', 'refraction' ) }</Button>
		</Box>
	);
}

Copy.propTypes = {
	text: PropTypes.string.isRequired,
	name: PropTypes.string.isRequired,
	id: PropTypes.string.isRequired,
};

/**
 * How Claude Code reaches this site: a login, the MCP address and the queue.
 */
export function Connect() {
	const [ accounts, setAccounts ] = React.useState( cfg().accounts || [] );
	const [ login, setLogin ] = React.useState( null );
	const [ busy, setBusy ] = React.useState( false );
	const [ error, setError ] = React.useState( '' );

	const connect = async () => {
		setBusy( true );
		setError( '' );

		try {
			const made = await apiFetch( { path: `/${ cfg().route }/connect`, method: 'POST' } );
			setLogin( made );
			setAccounts( made.accounts );
		} catch ( e ) {
			setError( e.message || __( 'Something went wrong. Try again.', 'refraction' ) );
		} finally {
			setBusy( false );
		}
	};

	return (
		<Stack gap={ 3 }>
			<Stack component="section" gap={ 1.5 } className="rf-ac-part">
				<Typography component="h3" variant="subtitle2">{ __( '1. A login for Claude Code', 'refraction' ) }</Typography>
				<Typography variant="body2" className="rf-ac-muted">{ __( 'It has its own account on this site. It can make drafts, upload files and answer requests. It cannot publish or change other people\'s pages.', 'refraction' ) }</Typography>
				{ accounts.map( ( account ) => (
					<Box key={ account.name } className="rf-ac-job">
						<Typography variant="body2"><strong>{ account.name }</strong>, { account.used }</Typography>
						<Link href={ account.profile } variant="body2">{ __( 'See or remove its passwords', 'refraction' ) }</Link>
					</Box>
				) ) }
				{ cfg().canConnect
					? <Box><Button variant="contained" disabled={ busy } onClick={ connect } data-ask-claude="connect">{ accounts.length ? __( 'Make a new password', 'refraction' ) : __( 'Make a login', 'refraction' ) }</Button></Box>
					: <Alert severity="info">{ __( 'An administrator can make the login on this screen.', 'refraction' ) }</Alert> }
				{ error && <Alert severity="error" data-ask-claude="connect-error">{ error }</Alert> }
				{ login && (
					<Alert severity="success" data-ask-claude="connected">
						<Typography variant="body2">{ __( 'The login is ready. Its password is shown only now, so copy what you need below before you leave. Never paste it in a chat.', 'refraction' ) }</Typography>
					</Alert>
				) }
			</Stack>

			<Stack component="section" gap={ 1.5 } className="rf-ac-part">
				<Typography component="h3" variant="subtitle2">{ __( '2. Design with Claude Code (MCP)', 'refraction' ) }</Typography>
				<Typography variant="body2" className="rf-ac-muted">{ __( 'Claude Code reads your pages, widgets and Site Settings, and saves drafts for you to look at. This is the address:', 'refraction' ) }</Typography>
				<Copy text={ cfg().mcp } name={ __( 'the address', 'refraction' ) } id="mcp-address" />
				{ login
					? (
						<>
							<Typography variant="body2">{ __( 'Run this line once in a terminal, then start Claude Code:', 'refraction' ) }</Typography>
							<Copy text={ `claude mcp add --transport http refraction "${ cfg().mcp }" --header "Authorization: Basic ${ login.basic }"` } name={ __( 'the command', 'refraction' ) } id="mcp-command" />
						</>
					)
					: <Typography variant="body2" className="rf-ac-muted">{ __( 'Make a login above, and the full command to run appears here.', 'refraction' ) }</Typography> }
			</Stack>

			<Stack component="section" gap={ 1.5 } className="rf-ac-part">
				<Typography component="h3" variant="subtitle2">{ __( '3. Answer the requests of this site', 'refraction' ) }</Typography>
				<Typography variant="body2" className="rf-ac-muted">{ __( 'Requests sent with "Claude Code" wait on this site. Open the Refraction repository in Claude Code with these three settings as environment variables, then type /ask-claude-watch. While it runs, requests are built within a few minutes.', 'refraction' ) }</Typography>
				<Copy text={ `REFRACTION_REST_URL=${ cfg().home }` } name="REFRACTION_REST_URL" id="env-url" />
				<Copy text={ `REFRACTION_REST_USER=${ login ? login.user : ( accounts[ 0 ] || { name: 'claude-code' } ).name }` } name="REFRACTION_REST_USER" id="env-user" />
				{ login
					? <Copy text={ `REFRACTION_REST_PASSWORD="${ login.password }"` } name="REFRACTION_REST_PASSWORD" id="env-password" />
					: <Typography variant="body2" className="rf-ac-muted">{ __( 'REFRACTION_REST_PASSWORD: the password from step 1.', 'refraction' ) }</Typography> }
			</Stack>
		</Stack>
	);
}

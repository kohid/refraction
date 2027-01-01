import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { __ } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';
import { Alert, Box, FormControlLabel, Link, Radio, RadioGroup, Stack, Tab, Tabs, Typography } from '@elementor/ui';
import { Composer, KeySettings } from './composer';
import { Connect } from './connect';
import { Requests } from './requests';

/** Refraction > Claude (0.226.0): all of Ask Claude on one screen. See classes/screen.php. */
const cfg = () => window.refractionAskClaude || {};

const TABS = {
	build: __( 'Build', 'refraction' ),
	requests: __( 'Requests', 'refraction' ),
	connect: __( 'Connect', 'refraction' ),
	settings: __( 'Settings', 'refraction' ),
};

const FOLLOW = {
	link: [ __( 'Match what is the same', 'refraction' ), __( 'A color or font equal to one in Site Settings is tied to it, so it changes with the site. Other colors stay as designed.', 'refraction' ) ],
	strict: [ __( 'Only the site\'s own', 'refraction' ), __( 'Close colors become the site\'s color, and fonts the site does not have are left out.', 'refraction' ) ],
	off: [ __( 'Leave designs as they come', 'refraction' ), __( 'Colors and fonts are saved as plain values.', 'refraction' ) ],
};

/** The colors and fonts a design starts from. */
function Look() {
	const { colors = [], fonts = [], settings } = cfg().look || {};

	return (
		<Stack component="aside" gap={ 1.5 } className="rf-ac-part rf-ac-look" data-ask-claude="look">
			<Typography component="h3" variant="subtitle2">{ __( 'The look Claude starts from', 'refraction' ) }</Typography>
			<Box className="rf-ac-swatches">
				{ colors.map( ( color ) => (
					<span key={ color.id } className="rf-ac-swatch"><i style={ { '--c': color.color } } />{ color.title }</span>
				) ) }
			</Box>
			{ fonts.filter( ( font ) => font.family ).map( ( font ) => (
				<Typography key={ font.id } variant="body2"><span className="rf-ac-muted">{ font.title }</span> { font.family }</Typography>
			) ) }
			<Typography variant="caption" className="rf-ac-muted">{ FOLLOW[ cfg().follow ] ? `${ __( 'How closely:', 'refraction' ) } ${ FOLLOW[ cfg().follow ][ 0 ] }` : '' }</Typography>
			{ settings && <Link href={ settings } variant="body2">{ __( 'Change it in Site Settings', 'refraction' ) }</Link> }
		</Stack>
	);
}

/** For administrators: the key, the model, and how closely designs follow Site Settings. */
function Settings() {
	const [ state, setState ] = React.useState( { hasKey: cfg().hasKey, masked: cfg().masked, model: cfg().model } );
	const [ follow, setFollow ] = React.useState( cfg().follow );
	const [ saved, setSaved ] = React.useState( '' );
	const [ error, setError ] = React.useState( '' );

	const save = async ( value ) => {
		const before = follow;
		setFollow( value );
		setSaved( '' );
		setError( '' );

		try {
			await apiFetch( { path: `/${ cfg().route }/settings`, method: 'POST', data: { follow: value } } );
			window.refractionAskClaude.follow = value;
			setSaved( value );
		} catch ( e ) {
			setFollow( before );
			setError( e.message );
		}
	};

	return (
		<Stack gap={ 3 }>
			<Stack component="section" gap={ 1 } className="rf-ac-part">
				<Typography component="h3" variant="subtitle2" id="rf-ac-follow">{ __( 'How closely designs follow Site Settings', 'refraction' ) }</Typography>
				<Typography variant="body2" className="rf-ac-muted">{ __( 'For everything Claude saves here: this screen, Claude Code and MCP.', 'refraction' ) }</Typography>
				<RadioGroup aria-labelledby="rf-ac-follow" value={ follow } onChange={ ( e ) => save( e.target.value ) }>
					{ Object.entries( FOLLOW ).map( ( [ id, [ name, text ] ] ) => (
						<FormControlLabel key={ id } value={ id } className="rf-ac-choice" data-ask-claude={ `follow-${ id }` } control={ <Radio size="small" /> } label={ <><span>{ name }</span><small className="rf-ac-muted">{ text }</small></> } />
					) ) }
				</RadioGroup>
				{ saved && <Typography variant="body2" role="status" data-ask-claude="follow-saved">{ __( 'Saved.', 'refraction' ) }</Typography> }
				{ error && <Alert severity="error">{ error }</Alert> }
			</Stack>
			<Box component="section" className="rf-ac-part">
				{ cfg().phpOk
					? <KeySettings state={ state } setState={ setState } onDone={ () => null } />
					: <Alert severity="info">{ __( 'Building with an API key needs PHP 8.1 or newer on your server (with the sodium extension). Claude Code and the Claude.ai chat work without it.', 'refraction' ) }</Alert> }
			</Box>
		</Stack>
	);
}

function Screen() {
	const tabs = Object.entries( TABS ).filter( ( [ id ] ) => 'settings' !== id || cfg().canManage );
	const named = () => window.location.hash.slice( 1 );
	const [ tab, setTab ] = React.useState( () => ( tabs.some( ( [ id ] ) => id === named() ) ? named() : 'build' ) );

	const show = ( id ) => {
		setTab( id );
		window.history.replaceState( null, '', `#${ id }` );
	};

	React.useEffect( () => {
		const follow = () => tabs.some( ( [ id ] ) => id === named() ) && setTab( named() );
		window.addEventListener( 'hashchange', follow );

		return () => window.removeEventListener( 'hashchange', follow );
	}, [] ); // eslint-disable-line react-hooks/exhaustive-deps

	// Every tab stays in the page: a request being built goes on while another tab is looked at.
	const part = ( id, content ) => (
		<Box role="tabpanel" id={ `rf-ac-tab-${ id }` } aria-labelledby={ `rf-ac-to-${ id }` } hidden={ tab !== id } className={ `rf-ac-page is-${ id }` }>{ content }</Box>
	);

	return (
		<Box className="rf-ac-panel is-screen" data-ask-claude="screen">
			<Tabs value={ tab } onChange={ ( e, id ) => show( id ) } variant="scrollable" scrollButtons={ false } aria-label={ __( 'Claude', 'refraction' ) }>
				{ tabs.map( ( [ id, name ] ) => <Tab key={ id } value={ id } label={ name } id={ `rf-ac-to-${ id }` } aria-controls={ `rf-ac-tab-${ id }` } /> ) }
			</Tabs>
			{ part( 'build', <><Composer open={ 'build' === tab } picker /><Look /></> ) }
			{ part( 'requests', <Requests active={ 'requests' === tab } onBuild={ () => show( 'build' ) } /> ) }
			{ part( 'connect', <Connect /> ) }
			{ cfg().canManage && part( 'settings', <Settings /> ) }
		</Box>
	);
}

const host = document.getElementById( 'refraction-ask-claude' );

if ( host ) {
	ReactDOM.createRoot( host ).render( <Screen /> );
}

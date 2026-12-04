import * as React from 'react';
import PropTypes from 'prop-types';
import { __ } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';
import {
	Alert,
	Box,
	Button,
	Checkbox,
	Chip,
	Divider,
	Drawer,
	FormControlLabel,
	IconButton,
	LinearProgress,
	Link,
	MenuItem,
	Select,
	Stack,
	TextField,
	ToggleButton,
	ToggleButtonGroup,
	Typography,
} from '@elementor/ui';
import { AttachIcon, FileTextIcon, PhotoIcon, SettingsIcon, XIcon } from '@elementor/icons';
import { context, insert, loadPage, makeWorkspace, pageIsEmpty, selected, setWork, useWork, workId } from './insert';
import { ChatFlow } from './chat';
import { CodeFlow } from './code';

const cfg = () => window.refractionAskClaude || {};

// The model menus open outside the panel: they get the panel's themed look through this class.
// Over the site's own page now (a sticky theme header can sit high): above the panel, under the admin bar's menus.
const MENU = { PaperProps: { className: 'rf-ac-menu' }, sx: { zIndex: 99999 }, container: () => document.getElementById( 'refraction-ask-claude' ) || document.body };

// Where Claude runs: Claude Code or a Claude.ai chat on the person's own Claude plan, or the site's API key (API credit).
const SOURCES = {
	code: __( 'Claude Code', 'refraction' ),
	chat: __( 'Claude.ai chat', 'refraction' ),
	api: __( 'API key', 'refraction' ),
};

const SOURCE_HELP = {
	code: __( 'Uses your Claude Pro or Max plan: the request waits here, Claude Code builds it and puts it on the page (a revision is saved first). No API key or credit.', 'refraction' ),
	chat: __( 'Uses your Claude Pro or Max plan: copy a prompt into a Claude.ai chat and paste the answer back. No API key or credit.', 'refraction' ),
	api: __( 'Builds here in one step with an Anthropic API key, billed per use to that key. A Claude Pro or Max plan does not cover this.', 'refraction' ),
};
const SOURCE_KEY = 'refraction-ask-claude-source';

function storedSource() {
	try {
		return window.localStorage.getItem( SOURCE_KEY );
	} catch ( e ) {
		return null;
	}
}

const MODES = {
	page: __( 'Whole page', 'refraction' ),
	section: __( 'Add a section', 'refraction' ),
	selected: __( 'Change a section', 'refraction' ),
};

// What Claude works on (0.152.5, from the admin bar): the page itself, a draft copy of it, or a new page.
const TASKS = {
	edit: __( 'Edit this page', 'refraction' ),
	draft: __( 'Make a draft', 'refraction' ),
	new: __( 'Create a new page', 'refraction' ),
};

const TASK_HELP = {
	edit: __( 'Changes the live page. A revision is saved first, so WordPress Revisions can bring the old version back.', 'refraction' ),
	draft: __( 'Copies this page as a draft and changes the copy; the live page stays as it is.', 'refraction' ),
	new: __( 'Makes a new draft page for Claude to build.', 'refraction' ),
};

// The document travels with the request, after the person's own words (0.152.6), in every way of asking. It is
// written for Claude, so it stays in English.
const DOC_HEAD = 'CONTENT DOCUMENT "%s": the person\'s own copy and pictures. Build from it: keep its wording, its sections and their order, and do not invent other copy. Where it says [Picture: media id N], use that media library image ({"id": N}) in that place.';

/**
 * The description Claude gets: the person's words, then the attached document.
 *
 * @param {string}      prompt The description.
 * @param {Object|null} doc    The attached document (name, text), or null.
 * @return {string} The whole description.
 */
export function compose( prompt, doc ) {
	if ( ! doc ) {
		return prompt;
	}

	const ask = prompt.trim() || __( 'Build this from the attached document.', 'refraction' );

	return `${ ask }\n\n${ DOC_HEAD.replace( '%s', doc.name ) }\n\n${ doc.text }`;
}

/**
 * A document to build from (Word, Markdown or text): its copy, and its pictures (added to the media library).
 * Picked with the button or dropped on the box.
 *
 * @param {Object}      props
 * @param {Object|null} props.doc    The attached document.
 * @param {Function}    props.setDoc Attaches or removes it.
 */
function DocumentAttach( { doc, setDoc } ) {
	const input = React.useRef( null );
	const [ busy, setBusy ] = React.useState( false );
	const [ error, setError ] = React.useState( '' );
	const [ over, setOver ] = React.useState( false );

	const upload = async ( file ) => {
		if ( ! file ) {
			return;
		}

		const body = new window.FormData();
		body.append( 'file', file );
		setBusy( true );
		setError( '' );

		try {
			setDoc( await apiFetch( { path: `/${ cfg().route }/document`, method: 'POST', body } ) );
		} catch ( e ) {
			setError( e.message || __( 'The document could not be read. Try again.', 'refraction' ) );
		} finally {
			setBusy( false );

			if ( input.current ) {
				input.current.value = '';
			}
		}
	};

	const drop = ( event ) => {
		event.preventDefault();
		setOver( false );
		upload( event.dataTransfer.files && event.dataTransfer.files[ 0 ] );
	};

	return (
		<Box
			className={ `rf-ac-drop${ over ? ' is-over' : '' }` }
			onDragOver={ ( event ) => {
				event.preventDefault();
				setOver( true );
			} }
			onDragLeave={ () => setOver( false ) }
			onDrop={ drop }
			data-ask-claude="doc-drop"
		>
			<input ref={ input } type="file" hidden accept=".docx,.md,.markdown,.txt" onChange={ ( event ) => upload( event.target.files[ 0 ] ) } data-ask-claude="doc-input" />
			{ doc ? (
				<Stack direction="row" alignItems="center" gap={ 1 } data-ask-claude="doc">
					<FileTextIcon fontSize="small" />
					<Box sx={ { flex: 1, minWidth: 0 } }>
						<Typography variant="body2" noWrap>{ doc.name }</Typography>
						<Typography variant="caption" className="rf-ac-muted" display="block">
							{ doc.chars.toLocaleString() } { __( 'characters', 'refraction' ) }
							{ doc.pictures.length > 0 && `, ${ doc.pictures.length } ${ 1 === doc.pictures.length ? __( 'picture added to the media library', 'refraction' ) : __( 'pictures added to the media library', 'refraction' ) }` }
						</Typography>
					</Box>
					<IconButton size="small" onClick={ () => setDoc( null ) } aria-label={ __( 'Remove the document', 'refraction' ) } data-ask-claude="doc-remove"><XIcon fontSize="small" /></IconButton>
				</Stack>
			) : (
				<Stack gap={ 0.5 } alignItems="flex-start">
					<Button size="small" variant="outlined" startIcon={ <AttachIcon /> } disabled={ busy } onClick={ () => input.current && input.current.click() } data-ask-claude="doc-attach">
						{ busy ? __( 'Reading the document…', 'refraction' ) : __( 'Attach a document', 'refraction' ) }
					</Button>
					<Typography variant="caption" className="rf-ac-muted">
						{ __( 'Word (.docx), Markdown or text, or drop it here: Claude builds from its copy and pictures, in its order.', 'refraction' ) }
					</Typography>
				</Stack>
			) }
			{ error && <Alert severity="error" sx={ { mt: 1 } } data-ask-claude="doc-error">{ error }</Alert> }
		</Box>
	);
}

DocumentAttach.propTypes = {
	doc: PropTypes.object,
	setDoc: PropTypes.func.isRequired,
};

/** After a result is on the page: where to see it (this very page: reload it). */
function Done() {
	const work = useWork();

	if ( ! work.applied || ! work.page ) {
		return null;
	}

	const here = Number( cfg().viewing ) === work.page.id;

	return (
		<Alert severity="success" sx={ { mt: 2 } } data-ask-claude="applied">
			<Typography variant="body2">{ __( 'It is on the page now.', 'refraction' ) }</Typography>
			{ here
				? <Button size="small" variant="contained" sx={ { mt: 1 } } onClick={ () => window.location.reload() } data-ask-claude="reload">{ __( 'Reload to see it', 'refraction' ) }</Button>
				: <Link href={ work.page.view } target="_blank" rel="noopener noreferrer" variant="body2">{ 'publish' === work.page.status ? __( 'View the page', 'refraction' ) : __( 'Preview the draft', 'refraction' ) }</Link> }
		</Alert>
	);
}

/**
 * Which page Claude works on: this page, a draft copy of it, or a new page; and where that page is.
 *
 * @param {Object}  props
 * @param {boolean} props.open Whether the panel is open.
 */
function Workspace( { open } ) {
	const work = useWork();
	const current = Number( cfg().postId ) || 0;
	const [ task, setTask ] = React.useState( current ? 'edit' : 'new' );
	const [ title, setTitle ] = React.useState( '' );
	const [ busy, setBusy ] = React.useState( false );
	const [ error, setError ] = React.useState( '' );

	const load = React.useCallback( () => {
		setError( '' );
		loadPage( current ).catch( ( e ) => setError( e.message || __( 'This page could not be read.', 'refraction' ) ) );
	}, [ current ] );

	React.useEffect( () => {
		if ( open && 'edit' === task && current && ( ! work.page || work.page.id !== current ) ) {
			load();
		}
	}, [ open, task ] ); // eslint-disable-line react-hooks/exhaustive-deps

	const choose = ( value ) => {
		setTask( value );
		setError( '' );

		if ( 'edit' !== value ) {
			setWork( { page: null, section: '' } );
		}
	};

	const create = async () => {
		setBusy( true );
		setError( '' );

		try {
			await makeWorkspace( 'draft' === task ? 'draft' : 'new', current, title );
			setTitle( '' );
		} catch ( e ) {
			setError( e.message || __( 'Something went wrong. Try again.', 'refraction' ) );
		} finally {
			setBusy( false );
		}
	};

	const tasks = Object.entries( TASKS ).filter( ( [ id ] ) => current || 'new' === id );

	return (
		<Stack gap={ 1 } data-ask-claude="workspace">
			<Typography variant="subtitle2" component="h3">{ __( 'What should Claude do?', 'refraction' ) }</Typography>
			<ToggleButtonGroup size="small" exclusive fullWidth value={ task } onChange={ ( e, value ) => value && choose( value ) } aria-label={ __( 'What should Claude do?', 'refraction' ) }>
				{ tasks.map( ( [ id, label ] ) => <ToggleButton key={ id } value={ id } data-ask-claude={ `task-${ id }` }>{ label }</ToggleButton> ) }
			</ToggleButtonGroup>
			<Typography variant="caption" className="rf-ac-muted">{ TASK_HELP[ task ] }</Typography>
			{ 'edit' !== task && ! work.page && (
				<Stack gap={ 1 }>
					<TextField size="small" label={ __( 'Title (optional)', 'refraction' ) } value={ title } onChange={ ( e ) => setTitle( e.target.value ) } inputProps={ { 'data-ask-claude': 'workspace-title' } } />
					<Button variant="contained" disabled={ busy } onClick={ create } data-ask-claude="workspace-create">{ 'draft' === task ? __( 'Make the draft', 'refraction' ) : __( 'Create the page', 'refraction' ) }</Button>
				</Stack>
			) }
			{ work.page && (
				<Box className="rf-ac-job" data-ask-claude="working-on" data-page={ work.page.id }>
					<Typography variant="caption" className="rf-ac-muted">{ 'publish' === work.page.status ? __( 'Working on the live page', 'refraction' ) : __( 'Working on a draft', 'refraction' ) }</Typography>
					<Typography variant="body2" className="rf-ac-job-title">{ work.page.title }</Typography>
					<Stack direction="row" gap={ 1.5 } sx={ { mt: 0.5 } }>
						<Link href={ work.page.view } target="_blank" rel="noopener noreferrer" variant="body2" data-ask-claude="work-view">{ 'publish' === work.page.status ? __( 'View', 'refraction' ) : __( 'Preview', 'refraction' ) }</Link>
						<Link href={ work.page.edit } target="_blank" rel="noopener noreferrer" variant="body2">{ __( 'Edit with Refraction', 'refraction' ) }</Link>
					</Stack>
				</Box>
			) }
			{ error && <Alert severity="error" data-ask-claude="error">{ error }</Alert> }
		</Stack>
	);
}

Workspace.propTypes = {
	open: PropTypes.bool.isRequired,
};

/**
 * The section a change is for ("Change a section"), or the one a new section goes after ("Add a section").
 *
 * @param {Object} props
 * @param {string} props.mode section or selected.
 */
function SectionPicker( { mode } ) {
	const work = useWork();
	const sections = work.page ? work.page.sections : [];

	if ( ! sections.length ) {
		return 'selected' === mode ? <Alert severity="info">{ __( 'This page has no sections yet: build the whole page or add a section first.', 'refraction' ) }</Alert> : null;
	}

	return (
		<Select
			size="small"
			displayEmpty
			value={ work.section }
			onChange={ ( e ) => setWork( { section: e.target.value } ) }
			inputProps={ { 'aria-label': 'selected' === mode ? __( 'Section to change', 'refraction' ) : __( 'Add it after', 'refraction' ), 'data-ask-claude': 'section' } }
			SelectDisplayProps={ { 'data-ask-claude': 'section-pick', 'aria-label': 'selected' === mode ? __( 'Section to change', 'refraction' ) : __( 'Add it after', 'refraction' ) } }
			MenuProps={ MENU }
		>
			<MenuItem value="">{ 'selected' === mode ? __( 'Choose the section to change', 'refraction' ) : __( 'At the end of the page', 'refraction' ) }</MenuItem>
			{ sections.map( ( section ) => <MenuItem key={ section.id } value={ section.id }>{ 'selected' === mode ? section.label : `${ __( 'After', 'refraction' ) } ${ section.label }` }</MenuItem> ) }
		</Select>
	);
}

SectionPicker.propTypes = {
	mode: PropTypes.string.isRequired,
};

/**
 * The administrator's key and default model; shown when there is no key yet, or from the settings button.
 *
 * @param {Object}   props
 * @param {Object}   props.state    hasKey, masked and model.
 * @param {Function} props.setState Updates them after a save.
 * @param {Function} props.onDone   Closes the settings.
 */
function KeySettings( { state, setState, onDone } ) {
	const [ key, setKey ] = React.useState( '' );
	const [ error, setError ] = React.useState( '' );
	const [ busy, setBusy ] = React.useState( false );

	const save = async ( data ) => {
		setBusy( true );
		setError( '' );

		try {
			const result = await apiFetch( { path: `/${ cfg().route }/settings`, method: 'POST', data } );
			setState( { ...state, ...result } );
			setKey( '' );
			onDone();
		} catch ( e ) {
			setError( e.message );
		} finally {
			setBusy( false );
		}
	};

	const remove = async () => {
		const result = await apiFetch( { path: `/${ cfg().route }/settings`, method: 'DELETE' } );
		setState( { ...state, ...result } );
	};

	return (
		<Stack gap={ 1.5 } data-ask-claude="settings">
			<Typography variant="subtitle2">{ __( 'Anthropic API key', 'refraction' ) }</Typography>
			<Typography variant="body2" className="rf-ac-muted">
				{ __( 'Requests are paid with this key. It is stored encrypted on your site and never sent to the browser. Your site calls Claude only when someone presses Generate.', 'refraction' ) }
			</Typography>
			{ state.hasKey && <Typography variant="body2">{ __( 'Current key:', 'refraction' ) } <code>{ state.masked }</code></Typography> }
			<TextField size="small" type="password" autoComplete="off" label={ state.hasKey ? __( 'Replace the key', 'refraction' ) : __( 'Paste the key (sk-ant-…)', 'refraction' ) } value={ key } onChange={ ( e ) => setKey( e.target.value ) } inputProps={ { 'data-ask-claude': 'key' } } />
			<Select size="small" value={ state.model } onChange={ ( e ) => save( { model: e.target.value } ) } inputProps={ { 'aria-label': __( 'Default model', 'refraction' ) } } MenuProps={ MENU }>
				{ Object.entries( cfg().models || {} ).map( ( [ id, label ] ) => <MenuItem key={ id } value={ id }>{ label }</MenuItem> ) }
			</Select>
			{ error && <Alert severity="error">{ error }</Alert> }
			<Stack direction="row" gap={ 1 }>
				<Button variant="contained" size="small" disabled={ busy || ! key } onClick={ () => save( { key } ) } data-ask-claude="save-key">{ __( 'Save key', 'refraction' ) }</Button>
				{ state.hasKey && <Button size="small" color="error" onClick={ remove }>{ __( 'Remove key', 'refraction' ) }</Button> }
			</Stack>
		</Stack>
	);
}

KeySettings.propTypes = {
	state: PropTypes.shape( { hasKey: PropTypes.bool, masked: PropTypes.string, model: PropTypes.string } ).isRequired,
	setState: PropTypes.func.isRequired,
	onDone: PropTypes.func.isRequired,
};

/**
 * The Ask Claude panel.
 *
 * @param {Object}   props
 * @param {boolean}  props.open        Whether it is shown.
 * @param {Function} props.onClose     Closes it.
 * @param {string}   props.initialMode The mode to open on (page, section or selected), or null.
 */
export function Panel( { open, onClose, initialMode } ) {
	const [ state, setState ] = React.useState( { hasKey: cfg().hasKey, masked: cfg().masked, model: cfg().model } );
	const [ mode, setMode ] = React.useState( initialMode || 'page' );
	const [ prompt, setPrompt ] = React.useState( '' );
	const [ doc, setDoc ] = React.useState( null );
	const [ model, setModel ] = React.useState( cfg().model );
	const [ useStyles, setUseStyles ] = React.useState( true );
	const [ images, setImages ] = React.useState( [] );
	const [ busy, setBusy ] = React.useState( false );
	const [ seconds, setSeconds ] = React.useState( 0 );
	const [ error, setError ] = React.useState( '' );
	const [ noCredit, setNoCredit ] = React.useState( false );
	const [ result, setResult ] = React.useState( null );
	const [ settings, setSettings ] = React.useState( false );
	const [ confirmReplace, setConfirmReplace ] = React.useState( false );
	const max = Number( cfg().maxPrompt ) || 60000;
	// What Claude gets: the description and the attached document.
	const full = compose( prompt, doc );
	const tooLong = full.length > max;
	const ready = full.trim() && ! tooLong ? full : '';
	const work = useWork();
	const [ source, setSourceState ] = React.useState( () => ( SOURCES[ storedSource() ] && storedSource() ) || ( cfg().phpOk && cfg().hasKey ? 'api' : 'code' ) );

	const setSource = ( value ) => {
		setSourceState( value );
		setSettings( false );
		setError( '' );
		setNoCredit( false );

		try {
			window.localStorage.setItem( SOURCE_KEY, value );
		} catch ( e ) {}
	};

	React.useEffect( () => {
		if ( initialMode ) {
			setMode( initialMode );
		}
	}, [ initialMode, open ] );

	React.useEffect( () => {
		if ( ! busy ) {
			return undefined;
		}

		const started = Date.now();
		const timer = setInterval( () => setSeconds( Math.round( ( Date.now() - started ) / 1000 ) ), 1000 );

		return () => clearInterval( timer );
	}, [ busy ] );

	const pickImages = () => {
		const frame = window.wp.media( { title: __( 'Reference images for Claude', 'refraction' ), multiple: true, library: { type: 'image' }, button: { text: __( 'Use these images', 'refraction' ) } } );
		frame.on( 'select', () => {
			const picked = frame.state().get( 'selection' ).toJSON().slice( 0, 4 ).map( ( a ) => ( { id: a.id, url: ( a.sizes && a.sizes.thumbnail ? a.sizes.thumbnail.url : a.url ), title: a.title } ) );
			setImages( picked );
		} );
		frame.open();
	};

	const run = async () => {
		if ( 'selected' === mode && ! selected() ) {
			setError( __( 'Choose the section to change first.', 'refraction' ) );
			return;
		}

		if ( 'page' === mode && ! pageIsEmpty() && ! confirmReplace ) {
			setConfirmReplace( true );
			return;
		}

		setConfirmReplace( false );
		setBusy( true );
		setSeconds( 0 );
		setError( '' );
		setResult( null );

		try {
			const data = await apiFetch( {
				path: `/${ cfg().route }/generate`,
				method: 'POST',
				data: {
					post_id: workId(),
					prompt: full,
					mode,
					model,
					use_styles: useStyles,
					images: images.map( ( i ) => i.id ),
					context: context( mode ),
				},
			} );
			await insert( mode, data.elements );
			setResult( data );
		} catch ( e ) {
			setError( e.message || __( 'Something went wrong. Try again.', 'refraction' ) );
			setNoCredit( 'refraction_ask_claude_no_credit' === e.code );
		} finally {
			setBusy( false );
		}
	};

	const body = () => {
		const sourcePicker = (
			<Stack gap={ 0.5 }>
				<ToggleButtonGroup size="small" exclusive fullWidth value={ source } onChange={ ( e, value ) => value && setSource( value ) } aria-label={ __( 'How to reach Claude', 'refraction' ) }>
					{ Object.entries( SOURCES ).map( ( [ id, label ] ) => <ToggleButton key={ id } value={ id } data-ask-claude={ `source-${ id }` }>{ label }</ToggleButton> ) }
				</ToggleButtonGroup>
				<Typography variant="caption" className="rf-ac-muted">
					{ SOURCE_HELP[ source ] }
				</Typography>
			</Stack>
		);

		if ( 'api' === source && ! cfg().phpOk ) {
			return <Stack gap={ 2 }>{ sourcePicker }<Alert severity="info">{ __( 'Building with an API key needs PHP 8.1 or newer on your server (with the sodium extension). Ask your host to update PHP, or use Claude Code or the Claude.ai chat.', 'refraction' ) }</Alert></Stack>;
		}

		if ( 'api' === source && ( settings || ! state.hasKey ) ) {
			return (
				<Stack gap={ 2 }>
					{ sourcePicker }
					{ cfg().canManage
						? <KeySettings state={ state } setState={ setState } onDone={ () => setSettings( false ) } />
						: <Alert severity="info">{ __( 'An administrator needs to add an Anthropic API key before it can be used. You can use Claude Code or the Claude.ai chat meanwhile.', 'refraction' ) }</Alert> }
				</Stack>
			);
		}

		// Claude Code and the chat run on the person's Claude plan: no model choice or image upload here.
		const viaPlan = 'api' !== source;

		if ( ! work.page ) {
			return <Stack gap={ 2 }>{ sourcePicker }</Stack>;
		}

		return (
			<Stack gap={ 2 }>
				{ sourcePicker }
				<ToggleButtonGroup size="small" exclusive fullWidth value={ mode } onChange={ ( e, value ) => value && setMode( value ) } aria-label={ __( 'What to build', 'refraction' ) }>
					{ Object.entries( MODES ).map( ( [ id, label ] ) => <ToggleButton key={ id } value={ id } data-ask-claude={ `mode-${ id }` }>{ label }</ToggleButton> ) }
				</ToggleButtonGroup>
				{ 'page' !== mode && <SectionPicker mode={ mode } /> }
				<TextField
					multiline
					minRows={ 8 }
					maxRows={ 24 }
					helperText={ `${ prompt.length.toLocaleString() } / ${ max.toLocaleString() }` }
					FormHelperTextProps={ { className: 'rf-ac-count', 'data-ask-claude': 'count', 'aria-live': 'polite' } }
					label={ { page: __( 'Describe the page', 'refraction' ), section: __( 'Describe the section', 'refraction' ), selected: __( 'What should change?', 'refraction' ) }[ mode ] }
					placeholder={ { page: __( 'A home page for a small architecture studio in Lisbon: a calm hero with our tagline, three services, recent projects and a contact form.', 'refraction' ), section: __( 'A pricing section with three plans, the middle one highlighted.', 'refraction' ), selected: __( 'Make it two columns and the headline shorter.', 'refraction' ) }[ mode ] }
					value={ prompt }
					onChange={ ( e ) => setPrompt( e.target.value ) }
					inputProps={ { maxLength: max, 'data-ask-claude': 'prompt' } }
				/>
				<DocumentAttach doc={ doc } setDoc={ setDoc } />
				{ tooLong && <Alert severity="warning" data-ask-claude="doc-too-long">{ __( 'The description and the document together are longer than the limit. Shorten the document, or build the page in parts with "Add a section".', 'refraction' ) } ({ full.length.toLocaleString() } / { max.toLocaleString() })</Alert> }
				{ ! viaPlan && (
					<Stack direction="row" gap={ 1 } alignItems="center" flexWrap="wrap">
						<Button size="small" variant="outlined" startIcon={ <PhotoIcon /> } onClick={ pickImages }>{ __( 'Reference images', 'refraction' ) }</Button>
						{ images.map( ( image ) => <Chip key={ image.id } size="small" label={ image.title } onDelete={ () => setImages( images.filter( ( i ) => i.id !== image.id ) ) } /> ) }
					</Stack>
				) }
				<FormControlLabel control={ <Checkbox size="small" checked={ useStyles } onChange={ ( e ) => setUseStyles( e.target.checked ) } /> } label={ __( "Use the site's colors and fonts", 'refraction' ) } />
				{ 'code' === source && <CodeFlow active={ open } mode={ mode } prompt={ ready } useStyles={ useStyles } /> }
				{ 'chat' === source && <ChatFlow mode={ mode } prompt={ ready } useStyles={ useStyles } /> }
				{ ! viaPlan && (
					<>
						<Select size="small" value={ model } onChange={ ( e ) => setModel( e.target.value ) } inputProps={ { 'aria-label': __( 'Model', 'refraction' ) } } MenuProps={ MENU }>
							{ Object.entries( cfg().models || {} ).map( ( [ id, label ] ) => <MenuItem key={ id } value={ id }>{ label }</MenuItem> ) }
						</Select>
						{ confirmReplace && <Alert severity="warning" data-ask-claude="confirm">{ __( 'This replaces everything on the page. A revision of the page is saved first: WordPress Revisions bring it back. Press Generate again to continue.', 'refraction' ) }</Alert> }
						<Button variant="contained" disabled={ busy || ! ready } onClick={ run } data-ask-claude="generate">{ busy ? __( 'Building…', 'refraction' ) : __( 'Generate', 'refraction' ) }</Button>
						{ busy && (
							<Box>
								<LinearProgress />
								<Typography variant="caption" className="rf-ac-muted">{ __( 'Claude is building. A whole page can take a few minutes.', 'refraction' ) } { seconds }s</Typography>
							</Box>
						) }
						{ error && (
							<Alert severity="error" data-ask-claude="error">
								{ error }
								{ noCredit && (
									<Stack direction="row" gap={ 1 } flexWrap="wrap" sx={ { mt: 1 } }>
										<Button size="small" variant="contained" onClick={ () => setSource( 'code' ) } data-ask-claude="switch-code">{ __( 'Use Claude Code', 'refraction' ) }</Button>
										<Button size="small" variant="outlined" onClick={ () => setSource( 'chat' ) } data-ask-claude="switch-chat">{ __( 'Use Claude.ai chat', 'refraction' ) }</Button>
									</Stack>
								) }
							</Alert>
						) }
						{ result && (
							<Alert severity="success" data-ask-claude="done">
								<Typography variant="body2">{ result.summary || __( 'Done.', 'refraction' ) }</Typography>
								{ result.dropped && result.dropped.length > 0 && <Typography variant="caption" display="block">{ __( 'Left out (not available here):', 'refraction' ) } { result.dropped.join( ', ' ) }</Typography> }
								<Typography variant="caption" display="block" className="rf-ac-muted">{ result.usage.input + result.usage.output } { __( 'tokens', 'refraction' ) } · { result.usage.model }</Typography>
							</Alert>
						) }
					</>
				) }
			</Stack>
		);
	};

	return (
		<Drawer anchor="right" open={ open } onClose={ onClose } variant="persistent" sx={ { zIndex: 99998 } } PaperProps={ { className: 'rf-ac-panel', sx: { width: 400, maxWidth: '100vw', top: 'var(--wp-admin--admin-bar--height, 32px)', height: 'calc(100% - var(--wp-admin--admin-bar--height, 32px))' }, 'data-ask-claude': 'panel' } }>
			<Stack direction="row" alignItems="center" justifyContent="space-between" sx={ { px: 2, py: 1.5 } }>
				<Typography variant="subtitle1" component="h2">{ __( 'Ask Claude', 'refraction' ) }</Typography>
				<Stack direction="row">
					{ cfg().canManage && cfg().phpOk && state.hasKey && 'api' === source && <IconButton size="small" onClick={ () => setSettings( ! settings ) } aria-label={ __( 'API key and model', 'refraction' ) }><SettingsIcon fontSize="small" /></IconButton> }
					<IconButton size="small" onClick={ onClose } aria-label={ __( 'Close', 'refraction' ) }><XIcon fontSize="small" /></IconButton>
				</Stack>
			</Stack>
			<Divider />
			<Box sx={ { p: 2, overflowY: 'auto' } }>
				<Workspace open={ open } />
				<Divider sx={ { my: 2 } } />
				{ body() }
				<Done />
			</Box>
		</Drawer>
	);
}

Panel.propTypes = {
	open: PropTypes.bool.isRequired,
	onClose: PropTypes.func.isRequired,
	initialMode: PropTypes.string,
};

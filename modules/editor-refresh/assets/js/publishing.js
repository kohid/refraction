/**
 * What Publish shows while the page is being saved (0.198.0). The thin line at the top of the window was the only sign.
 *
 * - Saving: a line runs around the button, its arrow keeps leaving upwards, and a note at the foot of the screen says "Publishing…".
 * - Done: the button turns green, a tick is drawn, the note says "Published"; both go by themselves.
 * - Refused: the button turns red, the note says "Not saved" (the editor's own message gives the reason).
 *
 * It follows the save command itself, so Ctrl + S, the save options and Site Settings show it as well. The timed
 * autosave stays quiet. Animations use animejs; with reduced motion the colours, the icons and the note tell it alone.
 */
import { animate, createTimeline } from 'animejs';
import { el } from './dom';

const { __ } = wp.i18n;

// A save that is over at once would only flash.
const MIN_SAVING = 700;
const SHOW_DONE = 2400;
const SHOW_FAILED = 5000;

const calm = () => window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

const TEXTS = () => ( {
	publish: [ __( 'Publishing…', 'refraction' ), __( 'Published', 'refraction' ) ],
	pending: [ __( 'Submitting…', 'refraction' ), __( 'Submitted', 'refraction' ) ],
	draft: [ __( 'Saving draft…', 'refraction' ), __( 'Draft saved', 'refraction' ) ],
} );

// The icon in its parts (a tray, an arrow, a tick, a cross), so each can move, and the line around the button.
const ART = `
	<svg class="rf-er-publish__art" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
		<path class="rf-er-publish__tray" d="M3 13v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3"/>
		<g class="rf-er-publish__arrow"><path d="M10 13V4M6 7.5 10 3.5l4 4"/></g>
		<path class="rf-er-publish__tick" pathLength="1" d="M4 10.5 8.3 15 16 5.5"/>
		<path class="rf-er-publish__cross" d="M5.5 5.5l9 9M14.5 5.5l-9 9"/>
	</svg>
	<svg class="rf-er-publish__ring" aria-hidden="true" focusable="false"><rect pathLength="100"/></svg>`;

let button = null;
let note = null;
let onRest = null;
let moves = [];
let timer = 0;
let startedAt = 0;
let texts = [ '', '' ];
// The arguments of the save being shown, so another one (the timed autosave) ending does not end it.
let shown = null;

const part = ( name ) => button.querySelector( `.rf-er-publish__${ name }` );

function stop() {
	window.clearTimeout( timer );
	moves.forEach( ( move ) => move.revert() );
	moves = [];
}

function show( state, text ) {
	stop();

	if ( state ) {
		button.dataset.state = state;
	} else {
		delete button.dataset.state;
	}

	button.setAttribute( 'aria-busy', 'saving' === state ? 'true' : 'false' );
	note.classList.toggle( 'is-shown', !! state );

	// The words stay while the note fades out.
	if ( text ) {
		note.textContent = text;
		note.dataset.state = state;
	}
}

function rest() {
	show( '' );
	onRest();
}

function saving( status ) {
	const all = TEXTS();

	texts = all[ 'autosave' === status ? 'draft' : status ] || all.publish;
	startedAt = Date.now();
	show( 'saving', texts[ 0 ] );

	if ( calm() ) {
		return;
	}

	moves.push(
		animate( part( 'ring' ).firstElementChild, { strokeDashoffset: [ 0, -100 ], duration: 1300, ease: 'linear', loop: true } ),
		// The arrow leaves over the top and comes back out of the tray.
		createTimeline( { loop: true, loopDelay: 120 } )
			.add( part( 'arrow' ), { translateY: [ 0, -7 ], opacity: [ 1, 0 ], duration: 420, ease: 'in(2)' } )
			.add( part( 'arrow' ), { translateY: [ 7, 0 ], opacity: [ 0, 1 ], duration: 480, ease: 'out(3)' } ),
	);
}

function finish( ok ) {
	if ( 'saving' !== button.dataset.state ) {
		return;
	}

	window.clearTimeout( timer );
	timer = window.setTimeout( () => {
		if ( ok ) {
			show( 'done', texts[ 1 ] );
		} else {
			show( 'failed', __( 'Not saved', 'refraction' ) );
		}

		if ( ! calm() ) {
			moves.push( ok
				? animate( part( 'tick' ), { strokeDashoffset: [ 1, 0 ], duration: 380, ease: 'out(3)' } )
				: animate( button, { translateX: [ 0, -4, 4, -3, 3, 0 ], duration: 380, ease: 'inOut(2)' } ),
			);
		}

		timer = window.setTimeout( rest, ok ? SHOW_DONE : SHOW_FAILED );
	}, Math.max( 0, MIN_SAVING - ( Date.now() - startedAt ) ) );
}

export const isSaving = () => 'saving' === button?.dataset.state;
export const isShowing = () => !! button?.dataset.state;

function follow() {
	const { Before, After, Catch } = $e.modules.hookUI;
	let draftAsked = false;

	const hook = ( Type, id, command, run ) => new ( class extends Type {
		getCommand() {
			return command;
		}

		getId() {
			return id;
		}

		apply( ...args ) {
			run( ...args );
		}
	} )().register();

	// "Save draft" on a published page is an autosave too; only the one someone asked for is shown.
	hook( Before, 'rf-er-publish-draft', 'document/save/draft', () => {
		draftAsked = true;
		window.setTimeout( () => {
			draftAsked = false;
		} );
	} );

	hook( Before, 'rf-er-publish-saving', 'document/save/save', ( args ) => {
		const { status = 'draft', force, document = refraction.documents.getCurrent() } = args;

		// A second save during the first is turned away: the first is still the one shown.
		if ( ( document.editor.isSaving && ! force ) || ( 'autosave' === status && ! draftAsked ) ) {
			return;
		}

		shown = args;
		saving( status );
	} );

	hook( After, 'rf-er-publish-done', 'document/save/save', ( args ) => args === shown && finish( true ) );
	hook( Catch, 'rf-er-publish-failed', 'document/save/save', ( args ) => args === shown && finish( false ) );
}

/**
 * Adds the moving parts to the Publish button and follows the saves.
 *
 * @param {HTMLElement} publish The button.
 * @param {Function}    synced  Called when the button is back at rest (its label and state may have changed meanwhile).
 * @return {HTMLElement} The button with its note.
 */
export function withProgress( publish, synced ) {
	button = publish;
	onRest = synced;
	button.insertAdjacentHTML( 'afterbegin', ART );
	note = el( 'span', { class: 'rf-er-publish-note', role: 'status' } );
	follow();

	// On the screen itself: Ctrl S saves while the button's side is closed.
	document.body.append( note );

	return el( 'div', { class: 'rf-er-publish-wrap' }, button );
}

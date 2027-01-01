import * as React from 'react';
import apiFetch from '@wordpress/api-fetch';

/**
 * The page Ask Claude works on, outside the editor (0.152.5: the panel opens from the WordPress admin bar). There is no
 * open document to insert into, so the page is read from the site and every result is put into it on the server
 * (refraction/v1/ask-claude/apply, which saves a revision first). The functions keep the names the panel's flows used
 * in the editor: selected(), pageIsEmpty(), context() and insert().
 *
 * The work: { page } is the page described by the server (id, title, status, empty, sections, elements, view, edit);
 * { section } is the id of the section chosen for "Change a section" (a top-level element of the page).
 */
const route = () => `/${ ( window.refractionAskClaude || {} ).route }`;

let work = { page: null, section: '', applied: 0, undone: 0, reuse: null };
const listeners = new Set();

export function getWork() {
	return work;
}

export function setWork( next ) {
	work = { ...work, ...next };

	// A section that is no longer on the page is no longer chosen.
	if ( work.section && work.page && ! work.page.sections.some( ( s ) => s.id === work.section ) ) {
		work = { ...work, section: '' };
	}

	listeners.forEach( ( listener ) => listener( work ) );
}

/** The work, kept up to date in a component. */
export function useWork() {
	const [ state, setState ] = React.useState( work );

	React.useEffect( () => {
		listeners.add( setState );

		return () => listeners.delete( setState );
	}, [] );

	return state;
}

/** The id of the page being worked on (0: none yet). */
export const workId = () => ( work.page ? work.page.id : 0 );

/**
 * Reads a page from the site and works on it.
 *
 * @param {number} postId The page.
 * @return {Promise<Object>} The page.
 */
export async function loadPage( postId ) {
	const page = await apiFetch( { path: `${ route() }/page?post_id=${ postId }` } );
	setWork( { page, applied: 0, undone: 0 } );

	return page;
}

/**
 * Makes a page to work on: a draft copy of a page, or a new draft page.
 *
 * @param {string} kind   draft or new.
 * @param {number} postId The page to copy (draft).
 * @param {string} title  Its title (optional).
 * @return {Promise<Object>} The new page.
 */
export async function makeWorkspace( kind, postId, title ) {
	const page = await apiFetch( { path: `${ route() }/workspace`, method: 'POST', data: { kind, post_id: postId, title } } );
	setWork( { page, section: '', applied: 0, undone: 0 } );

	return page;
}

/** The chosen section, as { id } (what the flows send as the target), or null. */
export function selected() {
	return work.section ? { id: work.section } : null;
}

export function pageIsEmpty() {
	return ! work.page || work.page.empty;
}

/**
 * The page (or the chosen section) as JSON, for Claude to match.
 *
 * @param {string} mode page, section or selected.
 * @return {string} JSON, or '' for a whole new page.
 */
export function context( mode ) {
	const elements = work.page ? work.page.elements : [];

	if ( 'selected' === mode ) {
		const target = elements.find( ( element ) => element.id === work.section );

		return target ? JSON.stringify( target ) : '';
	}

	return 'section' === mode ? JSON.stringify( elements ) : '';
}

/**
 * Puts a result into the page on the server (a revision of the page is saved first).
 *
 * @param {string} mode           page, section (added after the chosen section, else at the end) or selected.
 * @param {Array}  elements       The elements.
 * @param {Object} [target]       For "selected": { id } of the section to replace (default: the chosen one).
 * @param {Object} [pageSettings] For "page": page settings to set too.
 * @return {Promise<Object>} The page as it is now.
 */
export async function insert( mode, elements, target = null, pageSettings = null ) {
	const page = await apiFetch( {
		path: `${ route() }/apply`,
		method: 'POST',
		data: { post_id: workId(), mode, target: target ? target.id : work.section, elements, page_settings: pageSettings || {} },
	} );
	setWork( { page, applied: Date.now(), undone: 0 } );

	return page;
}

/**
 * The page as it was before Claude's last result (the revision saved then).
 *
 * @return {Promise<Object>} The page as it is now.
 */
export async function undo() {
	const page = await apiFetch( { path: `${ route() }/undo`, method: 'POST', data: { post_id: workId() } } );
	setWork( { page, applied: 0, undone: Date.now() } );

	return page;
}

/**
 * A request made before, put back into the description to change it or send it again.
 *
 * @param {number} id The request.
 * @return {Promise<Object>} prompt, mode and post_id.
 */
export async function askAgain( id ) {
	const reuse = await apiFetch( { path: `${ route() }/jobs/${ id }/again` } );
	setWork( { reuse } );

	return reuse;
}

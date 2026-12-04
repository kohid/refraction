import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { Panel } from './panel';

/**
 * Ask Claude from the WordPress admin bar (0.152.5; it was in the editor before): the "Ask Claude" item opens the panel
 * over the site or wp-admin. The panel works on this page, a draft copy of it or a new page, and puts every result
 * into that page on the server (see insert.js).
 */
let root = null;
let open = false;

function render() {
	if ( ! root ) {
		const host = document.createElement( 'div' );
		host.id = 'refraction-ask-claude';
		// The person's Refraction interface theme (Settings > Theme) paints the panel and its menus, not the site.
		const theme = ( window.refractionAskClaude || {} ).uiTheme;

		if ( theme && 'auto' !== theme ) {
			host.setAttribute( 'data-refraction-theme', theme );
		}

		document.body.appendChild( host );
		root = ReactDOM.createRoot( host );
	}

	root.render( <Panel open={ open } onClose={ () => {
		open = false;
		render();
	} } /> );
}

function toggle( event ) {
	event.preventDefault();
	open = ! open;
	render();
}

function bind() {
	const link = document.querySelector( '#wp-admin-bar-refraction-ask-claude > .ab-item' );

	if ( link ) {
		link.addEventListener( 'click', toggle );
		link.setAttribute( 'role', 'button' );
		link.setAttribute( 'aria-haspopup', 'dialog' );
	}
}

if ( 'loading' === document.readyState ) {
	document.addEventListener( 'DOMContentLoaded', bind );
} else {
	bind();
}

window.refractionAskClaudeOpen = () => {
	open = true;
	render();
};

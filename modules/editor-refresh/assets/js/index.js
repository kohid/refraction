/**
 * Edit Mode refresh: see modules/editor-refresh/module.php.
 */
import { paint } from './devices';
import { initPanel, schedule } from './panel';
import { drawRail, updateRail, drawPageName, drawSiteMenu, fitCanvas } from './chrome';
import { initPalette } from './palette';
import { initSides, onSidesChange, updateEdges } from './sides';
import { drawTabs, updateTabs } from './tabs';

function start() {
	document.body.classList.add( 'rf-er' );

	paint();
	drawRail();
	drawTabs();
	drawPageName();
	fitCanvas();
	initSides();
	initPanel();
	initPalette();

	let pending = 0;
	const refresh = () => {
		if ( pending ) {
			return;
		}

		pending = requestAnimationFrame( () => {
			pending = 0;
			updateRail();
			updateTabs();
			updateEdges();
			drawPageName();
			drawSiteMenu();
			schedule();
		} );
	};

	onSidesChange( refresh );
	refresh();
	$e.commands.on( 'run:after', refresh );
	$e.routes.on( 'run:after', refresh );

	refraction.channels.deviceMode.on( 'change', () => {
		paint();
		fitCanvas();
		refresh();
	} );

	// Site Settings menu items are drawn after the route runs.
	const panel = document.getElementById( 'refraction-panel' );

	if ( panel ) {
		new MutationObserver( () => drawSiteMenu() ).observe( panel, { childList: true, subtree: true } );
	}
}

if ( window.refraction?.config && document.getElementById( 'refraction-panel' ) && window.$e ) {
	start();
} else {
	window.addEventListener( 'refraction/init', () => setTimeout( start, 0 ), { once: true } );
}
